import { cookies } from 'next/headers';
import { createClient } from './server';
import { createAdminClient } from './admin';
import type { BusinessRole, CustomJwtPayload, IndustryType, PlanTier } from '@platform/core';

export const IMPERSONATE_BUSINESS_COOKIE = 'agilizio_impersonated_business_id';

export interface AuthenticatedTenantContext {
  userId: string;
  email: string;
  businessId: string;
  businessName: string;
  businessSlug: string;
  industry: IndustryType;
  planTier: PlanTier;
  role: BusinessRole;
  isPlatformAdmin: boolean;
  isImpersonating: boolean;
  supabase: Awaited<ReturnType<typeof createClient>>;
  db: ReturnType<typeof createAdminClient> | Awaited<ReturnType<typeof createClient>>;
}

function decodeJwtClaims(accessToken?: string): CustomJwtPayload | null {
  if (!accessToken) return null;
  try {
    const payloadBase64 = accessToken.split('.')[1];
    if (!payloadBase64) return null;
    const json = Buffer.from(payloadBase64, 'base64url').toString('utf-8');
    return JSON.parse(json) as CustomJwtPayload;
  } catch {
    return null;
  }
}

/**
 * Resolves the authenticated user and verifies their tenant membership or Superadmin impersonation.
 * NEVER reads user_metadata (which is client-editable) and NEVER falls back to a demo UUID when unauthenticated.
 */
export async function requireTenantContext(): Promise<AuthenticatedTenantContext> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('UNAUTHORIZED: Debes iniciar sesión para realizar esta operación.');
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const claims = decodeJwtClaims(sessionData.session?.access_token);

  // Check platform_admin strictly via app_metadata, signed JWT claim, or DB table (NEVER user_metadata)
  let isPlatformAdmin =
    Boolean(claims?.is_platform_admin) ||
    Boolean((user.app_metadata as Record<string, unknown> | undefined)?.is_platform_admin);

  if (!isPlatformAdmin) {
    const { data: adminRow } = await supabase
      .from('platform_admins')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle();
    isPlatformAdmin = Boolean(adminRow?.user_id);
  }

  const cookieStore = await cookies();
  const impersonatedId = cookieStore.get(IMPERSONATE_BUSINESS_COOKIE)?.value;

  let businessId: string | null = null;
  let role: BusinessRole = 'staff';
  let isImpersonating = false;

  if (isPlatformAdmin && impersonatedId && /^[0-9a-f-]{36}$/i.test(impersonatedId)) {
    businessId = impersonatedId;
    role = 'owner';
    isImpersonating = true;
  }

  if (!businessId) {
    const { data: membership } = await supabase
      .from('memberships')
      .select('business_id, role')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (membership?.business_id) {
      businessId = membership.business_id;
      role = (membership.role as BusinessRole) || 'staff';
    } else if (claims?.business_id) {
      businessId = claims.business_id;
      role = claims.user_role || 'staff';
    }
  }

  // If platform admin has no direct membership and hasn't picked a tenant yet, select first active tenant
  if (!businessId && isPlatformAdmin) {
    const admin = createAdminClient();
    const { data: firstBiz } = await admin
      .from('businesses')
      .select('id')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (firstBiz?.id) {
      businessId = firstBiz.id;
      role = 'owner';
      isImpersonating = true;
    }
  }

  if (!businessId) {
    throw new Error('FORBIDDEN: Tu cuenta no tiene un negocio activo asignado.');
  }

  const queryClient = isPlatformAdmin ? createAdminClient() : supabase;
  const { data: biz } = await queryClient
    .from('businesses')
    .select('id, name, slug, industry, plan_tier')
    .eq('id', businessId)
    .maybeSingle();

  if (!biz) {
    throw new Error('NOT_FOUND: El negocio seleccionado no existe o fue desactivado.');
  }

  return {
    userId: user.id,
    email: user.email || '',
    businessId: biz.id,
    businessName: biz.name,
    businessSlug: biz.slug || 'negocio',
    industry: (biz.industry as IndustryType) || 'food_and_beverage',
    planTier: (biz.plan_tier as PlanTier) || 'trial',
    role,
    isPlatformAdmin,
    isImpersonating,
    supabase,
    db: queryClient,
  };
}

/**
 * Verifies that the caller is an authenticated Platform Superadmin.
 */
export async function requirePlatformAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error('UNAUTHORIZED: Sesión requerida.');
  }

  const admin = createAdminClient();
  const { data: adminRow } = await admin
    .from('platform_admins')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!adminRow) {
    throw new Error('FORBIDDEN: Se requieren permisos de Superadministrador de Agencia.');
  }

  return {
    userId: user.id,
    email: user.email || '',
    admin,
  };
}
