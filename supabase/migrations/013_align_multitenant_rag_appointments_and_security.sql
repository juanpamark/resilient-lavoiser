-- ==============================================================================
-- Migration 013: Multi-Industry Core Alignment, Hybrid RAG (pgvector),
-- Appointments, Reviews & Full RLS / Advisor Security Hardening
-- ==============================================================================

-- 1. Extensions in dedicated `extensions` schema
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "unaccent" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA extensions;

-- 2. Harden handle_updated_at() (fixes 0011_function_search_path_mutable)
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 3. Private schema & cached RLS helper functions
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_platform_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_jwt jsonb;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  v_jwt := auth.jwt();
  IF COALESCE((v_jwt ->> 'is_platform_admin')::boolean, false)
     OR COALESCE((v_jwt -> 'app_metadata' ->> 'is_platform_admin')::boolean, false) THEN
    RETURN true;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.platform_admins pa
    WHERE pa.user_id = v_uid
  );
END;
$$;

CREATE OR REPLACE FUNCTION private.get_my_business_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_jwt jsonb;
  v_claim text;
  v_business_id uuid;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  v_jwt := auth.jwt();
  v_claim := COALESCE(
    NULLIF(v_jwt ->> 'business_id', ''),
    NULLIF(v_jwt -> 'app_metadata' ->> 'business_id', '')
  );

  IF v_claim IS NOT NULL THEN
    BEGIN
      RETURN v_claim::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      NULL;
    END;
  END IF;

  SELECT m.business_id
  INTO v_business_id
  FROM public.memberships m
  WHERE m.user_id = v_uid
    AND m.is_active = true
  ORDER BY m.created_at ASC
  LIMIT 1;

  RETURN v_business_id;
END;
$$;

CREATE OR REPLACE FUNCTION private.get_my_role()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_jwt jsonb;
  v_role text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  v_jwt := auth.jwt();
  v_role := COALESCE(
    NULLIF(v_jwt ->> 'user_role', ''),
    NULLIF(v_jwt -> 'app_metadata' ->> 'user_role', '')
  );

  IF v_role IS NOT NULL THEN
    RETURN v_role;
  END IF;

  SELECT m.role
  INTO v_role
  FROM public.memberships m
  WHERE m.user_id = v_uid
    AND m.is_active = true
  ORDER BY m.created_at ASC
  LIMIT 1;

  RETURN v_role;
END;
$$;

GRANT EXECUTE ON FUNCTION private.is_platform_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.get_my_business_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.get_my_role() TO authenticated, service_role;

UPDATE auth.users u
SET raw_app_meta_data = COALESCE(u.raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object(
    'is_platform_admin', EXISTS (SELECT 1 FROM public.platform_admins pa WHERE pa.user_id = u.id)
  )
  || COALESCE(
    (
      SELECT jsonb_build_object('business_id', m.business_id::text, 'user_role', m.role)
      FROM public.memberships m
      WHERE m.user_id = u.id AND m.is_active = true
      ORDER BY m.created_at ASC
      LIMIT 1
    ),
    '{}'::jsonb
  );

-- 4. Align `public.businesses`
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS slug VARCHAR(120),
  ADD COLUMN IF NOT EXISTS industry VARCHAR(50) NOT NULL DEFAULT 'food_and_beverage',
  ADD COLUMN IF NOT EXISTS plan_tier VARCHAR(50) NOT NULL DEFAULT 'trial',
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
  ADD COLUMN IF NOT EXISTS monthly_conversation_limit INTEGER NOT NULL DEFAULT 1000,
  ADD COLUMN IF NOT EXISTS monthly_token_limit BIGINT NOT NULL DEFAULT 1000000,
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'businesses_industry_check'
  ) THEN
    ALTER TABLE public.businesses
      ADD CONSTRAINT businesses_industry_check
      CHECK (industry IN ('food_and_beverage', 'health_and_wellness', 'retail_and_ecommerce', 'professional_services', 'general'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'businesses_plan_tier_check'
  ) THEN
    ALTER TABLE public.businesses
      ADD CONSTRAINT businesses_plan_tier_check
      CHECK (plan_tier IN ('trial', 'starter', 'growth', 'pro', 'enterprise'));
  END IF;
END $$;

UPDATE public.businesses
SET
  slug = COALESCE(
    slug,
    NULLIF(regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g'), ''),
    'tenant-' || substr(id::text, 1, 8)
  ),
  onboarding_completed = true
WHERE slug IS NULL;

UPDATE public.businesses
SET
  industry = 'food_and_beverage',
  plan_tier = 'pro',
  monthly_conversation_limit = 3000,
  monthly_token_limit = 5000000,
  onboarding_completed = true
WHERE slug = 'restaurante-santa-cruz';

ALTER TABLE public.businesses
  ALTER COLUMN slug SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_businesses_slug ON public.businesses(slug);

-- 5. Align `public.agent_configs` & fix duplicate active versions
ALTER TABLE public.agent_configs
  ADD COLUMN IF NOT EXISTS industry VARCHAR(50) NOT NULL DEFAULT 'food_and_beverage';

ALTER TABLE public.agent_configs
  ALTER COLUMN model_config SET DEFAULT '{"provider": "gemini", "model": "gemini-4-hydrogen", "thinkingLevel": "low", "maxOutputTokens": 32768}'::jsonb;

WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY agent_id ORDER BY version DESC, created_at DESC) AS rn
  FROM public.agent_configs
  WHERE is_active = true
)
UPDATE public.agent_configs ac
SET is_active = false
FROM ranked r
WHERE ac.id = r.id
  AND r.rn > 1;

UPDATE public.agent_configs
SET
  model_config = jsonb_build_object(
    'provider', 'gemini',
    'model', 'gemini-4-hydrogen',
    'thinkingLevel', 'low',
    'maxOutputTokens', 32768
  ),
  business_context = CASE
    WHEN jsonb_typeof(business_context -> 'faq') = 'array' THEN
      jsonb_set(
        business_context,
        '{faq}',
        COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'question', COALESCE(elem ->> 'question', elem ->> 'q', ''),
                'answer', COALESCE(elem ->> 'answer', elem ->> 'a', '')
              )
            )
            FROM jsonb_array_elements(business_context -> 'faq') AS elem
          ),
          '[]'::jsonb
        )
      )
    ELSE business_context
  END
WHERE is_active = true;

CREATE UNIQUE INDEX IF NOT EXISTS uq_agent_configs_one_active
  ON public.agent_configs(agent_id)
  WHERE is_active = true;

-- 6. Atomic idempotency index on `public.messages`
CREATE UNIQUE INDEX IF NOT EXISTS uq_messages_business_external_id
  ON public.messages(business_id, external_message_id)
  WHERE external_message_id IS NOT NULL;

-- 7. Safe view for `channel_connections`
CREATE OR REPLACE VIEW public.v_channel_connections_safe
WITH (security_invoker = true) AS
SELECT
  id,
  business_id,
  channel_type,
  channel_account_id,
  waba_id,
  phone_number,
  webhook_verify_token,
  is_active,
  onboarding_status,
  billing_type,
  config,
  connected_at,
  created_at,
  updated_at
FROM public.channel_connections;

GRANT SELECT ON public.v_channel_connections_safe TO authenticated, service_role;

-- 8. New Multi-Industry Table: `public.appointments`
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  service_or_reason VARCHAR(255) NOT NULL,
  staff_or_resource VARCHAR(255),
  party_size INTEGER NOT NULL DEFAULT 1 CHECK (party_size > 0),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')),
  customer_name VARCHAR(255) NOT NULL,
  customer_phone VARCHAR(50) NOT NULL,
  notes TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE TRIGGER set_appointments_updated_at
BEFORE UPDATE ON public.appointments
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_appointments_business_starts ON public.appointments(business_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_appointments_customer_id ON public.appointments(customer_id);
CREATE INDEX IF NOT EXISTS idx_appointments_conversation_id ON public.appointments(conversation_id);

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointments TO authenticated, service_role;

-- 9. Hybrid RAG Tables: `public.knowledge_documents` & `public.knowledge_chunks`
CREATE TABLE IF NOT EXISTS public.knowledge_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  source_type VARCHAR(50) NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual', 'faq', 'policy', 'catalog_sync', 'file')),
  raw_content TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE TRIGGER set_knowledge_documents_updated_at
BEFORE UPDATE ON public.knowledge_documents
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  embedding extensions.vector(768),
  fts tsvector GENERATED ALWAYS AS (to_tsvector('spanish', COALESCE(content, ''))) STORED,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_docs_business_id ON public.knowledge_documents(business_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_document_id ON public.knowledge_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_business_id ON public.knowledge_chunks(business_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_embedding ON public.knowledge_chunks USING hnsw (embedding extensions.vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_fts ON public.knowledge_chunks USING gin (fts);

ALTER TABLE public.knowledge_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_documents FORCE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_chunks FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_documents TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_chunks TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.match_knowledge_hybrid(
  p_business_id uuid,
  p_query_text text,
  p_query_embedding extensions.vector(768) DEFAULT NULL,
  p_match_count integer DEFAULT 6
)
RETURNS TABLE (
  chunk_id uuid,
  document_id uuid,
  document_title varchar,
  source_type varchar,
  content text,
  score double precision,
  metadata jsonb
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH semantic AS (
    SELECT
      kc.id,
      ROW_NUMBER() OVER (ORDER BY kc.embedding <=> p_query_embedding) AS rank_ix
    FROM public.knowledge_chunks kc
    JOIN public.knowledge_documents kd ON kd.id = kc.document_id
    WHERE kc.business_id = p_business_id
      AND kd.is_active = true
      AND p_query_embedding IS NOT NULL
      AND kc.embedding IS NOT NULL
    ORDER BY kc.embedding <=> p_query_embedding
    LIMIT GREATEST(p_match_count * 3, 15)
  ),
  lexical AS (
    SELECT
      kc.id,
      ROW_NUMBER() OVER (
        ORDER BY ts_rank_cd(kc.fts, websearch_to_tsquery('spanish', p_query_text)) DESC
      ) AS rank_ix
    FROM public.knowledge_chunks kc
    JOIN public.knowledge_documents kd ON kd.id = kc.document_id
    WHERE kc.business_id = p_business_id
      AND kd.is_active = true
      AND COALESCE(trim(p_query_text), '') <> ''
      AND kc.fts @@ websearch_to_tsquery('spanish', p_query_text)
    ORDER BY ts_rank_cd(kc.fts, websearch_to_tsquery('spanish', p_query_text)) DESC
    LIMIT GREATEST(p_match_count * 3, 15)
  ),
  fused AS (
    SELECT
      COALESCE(s.id, l.id) AS id,
      (COALESCE(1.0 / (60 + s.rank_ix), 0.0) + COALESCE(1.0 / (60 + l.rank_ix), 0.0))::double precision AS rrf_score
    FROM semantic s
    FULL OUTER JOIN lexical l ON s.id = l.id
  )
  SELECT
    kc.id AS chunk_id,
    kd.id AS document_id,
    kd.title AS document_title,
    kd.source_type,
    kc.content,
    f.rrf_score AS score,
    kc.metadata
  FROM fused f
  JOIN public.knowledge_chunks kc ON kc.id = f.id
  JOIN public.knowledge_documents kd ON kd.id = kc.document_id
  ORDER BY f.rrf_score DESC
  LIMIT p_match_count;
$$;

GRANT EXECUTE ON FUNCTION public.match_knowledge_hybrid(uuid, text, extensions.vector, integer) TO authenticated, service_role;

-- 10. Multi-Tenant Reviews Table (`public.reviews`)
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  external_review_id VARCHAR(255),
  source VARCHAR(50) NOT NULL DEFAULT 'google_maps' CHECK (source IN ('google_maps', 'manual')),
  author_name VARCHAR(255) NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text TEXT NOT NULL,
  sentiment VARCHAR(20) NOT NULL DEFAULT 'positive' CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  ai_draft_reply TEXT,
  published_reply TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'draft', 'published')),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE TRIGGER set_reviews_updated_at
BEFORE UPDATE ON public.reviews
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_reviews_business_status ON public.reviews(business_id, status, created_at DESC);

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated, service_role;

-- 11. Covering Indexes for Unindexed Foreign Keys
CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_conversation_id ON public.ai_usage_logs(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_message_id ON public.ai_usage_logs(message_id);
CREATE INDEX IF NOT EXISTS idx_conversations_agent_id ON public.conversations(agent_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_conversation_id ON public.orders(conversation_id);
CREATE INDEX IF NOT EXISTS idx_tool_exec_logs_conversation_id ON public.tool_execution_logs(conversation_id);
CREATE INDEX IF NOT EXISTS idx_tool_exec_logs_message_id ON public.tool_execution_logs(message_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_business_id ON public.webhook_events(business_id);

-- 12. Update existing RLS policies in-place via ALTER POLICY (zero InitPlan warnings, zero duplicate policies)
ALTER POLICY "businesses_select_own_or_admin" ON public.businesses
  USING (id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "businesses_update_owner_or_admin" ON public.businesses
  USING (
    (id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  )
  WITH CHECK (
    (id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

CREATE POLICY "businesses_insert_admin" ON public.businesses
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_platform_admin()));

ALTER POLICY "platform_admins_select" ON public.platform_admins
  USING ((SELECT private.is_platform_admin()));

ALTER POLICY "memberships_select_tenant_or_self" ON public.memberships
  USING (
    business_id = (SELECT private.get_my_business_id())
    OR user_id = (SELECT auth.uid())
    OR (SELECT private.is_platform_admin())
  );

ALTER POLICY "memberships_insert_tenant_owner_admin" ON public.memberships
  WITH CHECK (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

ALTER POLICY "memberships_update_tenant_owner_admin" ON public.memberships
  USING (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  )
  WITH CHECK (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

ALTER POLICY "agents_select" ON public.agents
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "agents_insert" ON public.agents
  WITH CHECK (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

ALTER POLICY "agents_update" ON public.agents
  USING (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  )
  WITH CHECK (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

ALTER POLICY "agent_configs_select" ON public.agent_configs
  USING (
    EXISTS (
      SELECT 1 FROM public.agents a
      WHERE a.id = agent_id
        AND (a.business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()))
    )
  );

ALTER POLICY "agent_configs_insert" ON public.agent_configs
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.agents a
      WHERE a.id = agent_id
        AND (
          (a.business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
          OR (SELECT private.is_platform_admin())
        )
    )
  );

CREATE POLICY "agent_configs_update" ON public.agent_configs
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.agents a
      WHERE a.id = agent_id
        AND (
          (a.business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
          OR (SELECT private.is_platform_admin())
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.agents a
      WHERE a.id = agent_id
        AND (
          (a.business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
          OR (SELECT private.is_platform_admin())
        )
    )
  );

ALTER POLICY "channel_connections_select" ON public.channel_connections TO service_role
  USING (true);

ALTER POLICY "channel_connections_modify" ON public.channel_connections
  USING (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  )
  WITH CHECK (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

ALTER POLICY "customers_select" ON public.customers
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "customers_insert" ON public.customers
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "customers_update" ON public.customers
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()))
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "conversations_select" ON public.conversations
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

CREATE POLICY "conversations_insert" ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "conversations_update" ON public.conversations
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()))
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "messages_select" ON public.messages
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "messages_insert" ON public.messages
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "products_select" ON public.products
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "products_insert" ON public.products
  WITH CHECK (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

ALTER POLICY "products_update" ON public.products
  USING (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  )
  WITH CHECK (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

ALTER POLICY "products_delete" ON public.products
  USING (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

ALTER POLICY "orders_select" ON public.orders
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

CREATE POLICY "orders_insert" ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "orders_update" ON public.orders
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()))
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "order_items_select" ON public.order_items
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()))
    )
  );

CREATE POLICY "order_items_insert" ON public.order_items
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()))
    )
  );

CREATE POLICY "appointments_select" ON public.appointments
  FOR SELECT TO authenticated
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

CREATE POLICY "appointments_insert" ON public.appointments
  FOR INSERT TO authenticated
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

CREATE POLICY "appointments_update" ON public.appointments
  FOR UPDATE TO authenticated
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()))
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

CREATE POLICY "appointments_delete" ON public.appointments
  FOR DELETE TO authenticated
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

CREATE POLICY "knowledge_documents_select" ON public.knowledge_documents
  FOR SELECT TO authenticated
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

CREATE POLICY "knowledge_documents_insert" ON public.knowledge_documents
  FOR INSERT TO authenticated
  WITH CHECK (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

CREATE POLICY "knowledge_documents_update" ON public.knowledge_documents
  FOR UPDATE TO authenticated
  USING (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  )
  WITH CHECK (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

CREATE POLICY "knowledge_documents_delete" ON public.knowledge_documents
  FOR DELETE TO authenticated
  USING (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

CREATE POLICY "knowledge_chunks_select" ON public.knowledge_chunks
  FOR SELECT TO authenticated
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

CREATE POLICY "knowledge_chunks_insert" ON public.knowledge_chunks
  FOR INSERT TO authenticated
  WITH CHECK (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

CREATE POLICY "knowledge_chunks_delete" ON public.knowledge_chunks
  FOR DELETE TO authenticated
  USING (
    (business_id = (SELECT private.get_my_business_id()) AND (SELECT private.get_my_role()) IN ('owner', 'admin'))
    OR (SELECT private.is_platform_admin())
  );

CREATE POLICY "reviews_select" ON public.reviews
  FOR SELECT TO authenticated
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

CREATE POLICY "reviews_insert" ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

CREATE POLICY "reviews_update" ON public.reviews
  FOR UPDATE TO authenticated
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()))
  WITH CHECK (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "ai_usage_logs_select" ON public.ai_usage_logs
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "tool_execution_logs_select" ON public.tool_execution_logs
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "webhook_events_select" ON public.webhook_events
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

ALTER POLICY "audit_logs_select" ON public.audit_logs
  USING (business_id = (SELECT private.get_my_business_id()) OR (SELECT private.is_platform_admin()));

-- 13. Add `orders` and `appointments` to `supabase_realtime` publication
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'appointments'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;
    END IF;
  END IF;
END $$;
