'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import {
  IMPERSONATE_BUSINESS_COOKIE,
  requirePlatformAdmin,
} from '../supabase/auth-context';
import { getIndustryProfile } from '../industry-dictionary';
import { DEFAULT_AGENT_NAME, type IndustryType, type PlanTier } from '@platform/core';

export interface PlatformBusinessSummary {
  id: string;
  name: string;
  slug: string;
  industry: IndustryType;
  status: string;
  planTier: PlanTier;
  trialEndsAt: string | null;
  monthlyConversationLimit: number;
  monthlyTokenLimit: number;
  createdAt: string;
  whatsappConnected: boolean;
  whatsappPhone: string | null;
  totalConversations: number;
  automationRatePct: number;
  totalOrdersConfirmed: number;
  totalSalesRevenueCop: number;
  monthlyTokensUsed: number;
  monthlyAiCostUsd: number;
  productsCount: number;
}

export interface PlatformOverviewData {
  adminEmail: string;
  kpis: {
    totalBusinesses: number;
    activeBusinesses: number;
    connectedWhatsAppCount: number;
    totalConversations: number;
    totalOrdersConfirmed: number;
    totalGmvCop: number;
    monthlyTokensUsed: number;
    monthlyAiCostUsd: number;
    avgAutomationRatePct: number;
  };
  businesses: PlatformBusinessSummary[];
  usageByModel: Array<{
    model: string;
    requests: number;
    tokens: number;
    costUsd: number;
    avgLatencyMs: number;
  }>;
  recentAuditLogs: Array<{
    id: string;
    businessId: string | null;
    businessName: string;
    action: string;
    resourceType: string;
    createdAt: string;
  }>;
}

function slugifyBusinessName(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `negocio-${Date.now().toString(36)}`;
}

export async function getPlatformOverviewAction(): Promise<{
  success: boolean;
  data?: PlatformOverviewData;
  error?: string;
}> {
  try {
    const { email, admin } = await requirePlatformAdmin();

    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const startOfMonthIso = startOfMonth.toISOString();

    const [
      { data: businesses, error: bizErr },
      { data: channels },
      { data: convRows },
      { data: orderRows },
      { data: usageRows },
      { data: productRows },
      { data: auditRows },
    ] = await Promise.all([
      admin
        .from('businesses')
        .select(
          'id, name, slug, industry, status, plan_tier, trial_ends_at, monthly_conversation_limit, monthly_token_limit, created_at'
        )
        .order('created_at', { ascending: false }),
      admin
        .from('channel_connections')
        .select('business_id, phone_number, is_active')
        .eq('channel_type', 'whatsapp')
        .eq('is_active', true),
      admin.from('conversations').select('id, business_id, status, assigned_to'),
      admin.from('orders').select('id, business_id, status, total'),
      admin
        .from('ai_usage_logs')
        .select('business_id, model, input_tokens, output_tokens, estimated_cost_usd, latency_ms, created_at')
        .gte('created_at', startOfMonthIso),
      admin.from('products').select('id, business_id').eq('is_active', true),
      admin
        .from('audit_logs')
        .select('id, business_id, action, resource_type, created_at')
        .order('created_at', { ascending: false })
        .limit(15),
    ]);

    if (bizErr) {
      return { success: false, error: bizErr.message };
    }

    const bizList = businesses || [];
    const bizNameMap = new Map<string, string>();
    for (const b of bizList) {
      bizNameMap.set(b.id, b.name);
    }

    const channelByBiz = new Map<string, { phone: string | null }>();
    for (const ch of channels || []) {
      channelByBiz.set(ch.business_id, { phone: ch.phone_number || null });
    }

    const convStatsByBiz = new Map<string, { total: number; human: number }>();
    for (const c of convRows || []) {
      const entry = convStatsByBiz.get(c.business_id) || { total: 0, human: 0 };
      entry.total += 1;
      if (c.status === 'waiting_for_human' || c.status === 'human_active' || c.assigned_to) {
        entry.human += 1;
      }
      convStatsByBiz.set(c.business_id, entry);
    }

    const orderStatsByBiz = new Map<string, { count: number; revenue: number }>();
    for (const o of orderRows || []) {
      if (o.status === 'cancelled') continue;
      const entry = orderStatsByBiz.get(o.business_id) || { count: 0, revenue: 0 };
      entry.count += 1;
      entry.revenue += Number(o.total || 0);
      orderStatsByBiz.set(o.business_id, entry);
    }

    const usageStatsByBiz = new Map<string, { tokens: number; cost: number }>();
    const modelMap = new Map<
      string,
      { requests: number; tokens: number; cost: number; latencyTotal: number }
    >();

    for (const u of usageRows || []) {
      const tok = Number(u.input_tokens || 0) + Number(u.output_tokens || 0);
      const cost = Number(u.estimated_cost_usd || 0);
      const lat = Number(u.latency_ms || 0);

      const bizEntry = usageStatsByBiz.get(u.business_id) || { tokens: 0, cost: 0 };
      bizEntry.tokens += tok;
      bizEntry.cost += cost;
      usageStatsByBiz.set(u.business_id, bizEntry);

      const mEntry = modelMap.get(u.model) || {
        requests: 0,
        tokens: 0,
        cost: 0,
        latencyTotal: 0,
      };
      mEntry.requests += 1;
      mEntry.tokens += tok;
      mEntry.cost += cost;
      mEntry.latencyTotal += lat;
      modelMap.set(u.model, mEntry);
    }

    const productCountByBiz = new Map<string, number>();
    for (const p of productRows || []) {
      productCountByBiz.set(p.business_id, (productCountByBiz.get(p.business_id) || 0) + 1);
    }

    const summaries: PlatformBusinessSummary[] = bizList.map(b => {
      const convStat = convStatsByBiz.get(b.id) || { total: 0, human: 0 };
      const orderStat = orderStatsByBiz.get(b.id) || { count: 0, revenue: 0 };
      const usageStat = usageStatsByBiz.get(b.id) || { tokens: 0, cost: 0 };
      const ch = channelByBiz.get(b.id);
      const automationRatePct =
        convStat.total > 0
          ? Number((((convStat.total - convStat.human) / convStat.total) * 100).toFixed(1))
          : 100;

      return {
        id: b.id,
        name: b.name,
        slug: b.slug,
        industry: (b.industry as IndustryType) || 'food_and_beverage',
        status: b.status,
        planTier: (b.plan_tier as PlanTier) || 'trial',
        trialEndsAt: b.trial_ends_at,
        monthlyConversationLimit: Number(b.monthly_conversation_limit || 1000),
        monthlyTokenLimit: Number(b.monthly_token_limit || 1_000_000),
        createdAt: b.created_at,
        whatsappConnected: Boolean(ch),
        whatsappPhone: ch?.phone || null,
        totalConversations: convStat.total,
        automationRatePct,
        totalOrdersConfirmed: orderStat.count,
        totalSalesRevenueCop: orderStat.revenue,
        monthlyTokensUsed: usageStat.tokens,
        monthlyAiCostUsd: Number(usageStat.cost.toFixed(4)),
        productsCount: productCountByBiz.get(b.id) || 0,
      };
    });

    const totalConversations = summaries.reduce((acc, s) => acc + s.totalConversations, 0);
    const totalOrdersConfirmed = summaries.reduce((acc, s) => acc + s.totalOrdersConfirmed, 0);
    const totalGmvCop = summaries.reduce((acc, s) => acc + s.totalSalesRevenueCop, 0);
    const monthlyTokensUsed = summaries.reduce((acc, s) => acc + s.monthlyTokensUsed, 0);
    const monthlyAiCostUsd = Number(
      summaries.reduce((acc, s) => acc + s.monthlyAiCostUsd, 0).toFixed(4)
    );
    const avgAutomationRatePct =
      summaries.length > 0
        ? Number(
            (
              summaries.reduce((acc, s) => acc + s.automationRatePct, 0) / summaries.length
            ).toFixed(1)
          )
        : 100;

    const usageByModel = Array.from(modelMap.entries())
      .map(([model, stat]) => ({
        model,
        requests: stat.requests,
        tokens: stat.tokens,
        costUsd: Number(stat.cost.toFixed(4)),
        avgLatencyMs: stat.requests > 0 ? Math.round(stat.latencyTotal / stat.requests) : 0,
      }))
      .sort((a, b) => b.tokens - a.tokens);

    const recentAuditLogs = (auditRows || []).map(a => ({
      id: a.id,
      businessId: a.business_id,
      businessName: a.business_id ? bizNameMap.get(a.business_id) || 'Tenant' : 'Plataforma',
      action: a.action,
      resourceType: a.resource_type,
      createdAt: a.created_at,
    }));

    return {
      success: true,
      data: {
        adminEmail: email,
        kpis: {
          totalBusinesses: summaries.length,
          activeBusinesses: summaries.filter(s => s.status === 'active').length,
          connectedWhatsAppCount: summaries.filter(s => s.whatsappConnected).length,
          totalConversations,
          totalOrdersConfirmed,
          totalGmvCop,
          monthlyTokensUsed,
          monthlyAiCostUsd,
          avgAutomationRatePct,
        },
        businesses: summaries,
        usageByModel,
        recentAuditLogs,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error cargando consola de agencia',
    };
  }
}

export async function provisionTenantAction(input: {
  businessName: string;
  slug?: string;
  industry: IndustryType;
  planTier: PlanTier;
  ownerEmail: string;
  ownerPassword: string;
  city?: string;
  description?: string;
}): Promise<{
  success: boolean;
  businessId?: string;
  slug?: string;
  error?: string;
}> {
  try {
    const { userId, admin } = await requirePlatformAdmin();

    const name = input.businessName.trim();
    const ownerEmail = input.ownerEmail.trim().toLowerCase();
    const ownerPassword = input.ownerPassword.trim();

    if (!name || !ownerEmail || ownerPassword.length < 8) {
      return {
        success: false,
        error: 'Nombre del negocio, correo del propietario y contraseña (mín. 8 caracteres) son obligatorios.',
      };
    }

    const baseSlug = slugifyBusinessName(input.slug?.trim() || name);
    const { data: existingSlug } = await admin
      .from('businesses')
      .select('id')
      .eq('slug', baseSlug)
      .maybeSingle();

    const finalSlug = existingSlug
      ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
      : baseSlug;

    const planLimits: Record<PlanTier, { convs: number; tokens: number }> = {
      trial: { convs: 500, tokens: 500_000 },
      starter: { convs: 1000, tokens: 1_500_000 },
      growth: { convs: 2500, tokens: 3_500_000 },
      pro: { convs: 5000, tokens: 8_000_000 },
      enterprise: { convs: 20000, tokens: 30_000_000 },
    };
    const limits = planLimits[input.planTier] || planLimits.trial;

    // 1. Create Business row
    const { data: createdBiz, error: bizErr } = await admin
      .from('businesses')
      .insert({
        name,
        slug: finalSlug,
        industry: input.industry,
        plan_tier: input.planTier,
        status: 'active',
        description: input.description?.trim() || null,
        timezone: 'America/Bogota',
        location: input.city?.trim() ? { city: input.city.trim(), country: 'Colombia' } : {},
        monthly_conversation_limit: limits.convs,
        monthly_token_limit: limits.tokens,
        onboarding_completed: false,
      })
      .select('id, slug')
      .single();

    if (bizErr || !createdBiz) {
      return { success: false, error: bizErr?.message || 'Error creando negocio en Supabase.' };
    }

    // 2. Create or resolve Auth User for tenant owner with signed app_metadata
    let ownerUserId: string | null = null;
    const { data: createdUser, error: authErr } = await admin.auth.admin.createUser({
      email: ownerEmail,
      password: ownerPassword,
      email_confirm: true,
      app_metadata: {
        business_id: createdBiz.id,
        user_role: 'owner',
        is_platform_admin: false,
      },
    });

    if (createdUser?.user?.id) {
      ownerUserId = createdUser.user.id;
    } else if (authErr?.message?.toLowerCase().includes('already')) {
      const { data: listed } = await admin.auth.admin.listUsers({ perPage: 200 });
      const existing = listed?.users?.find(u => u.email?.toLowerCase() === ownerEmail);
      if (existing?.id) {
        ownerUserId = existing.id;
      }
    } else if (authErr) {
      return {
        success: false,
        error: `Negocio creado, pero error creando usuario propietario: ${authErr.message}`,
      };
    }

    if (ownerUserId) {
      await admin.from('memberships').upsert(
        {
          user_id: ownerUserId,
          business_id: createdBiz.id,
          role: 'owner',
          is_active: true,
        },
        { onConflict: 'user_id,business_id' }
      );
    }

    // 3. Provision default AI Agent + Gemini 4 Hydrogen config tailored to industry
    const profile = getIndustryProfile(input.industry);
    const { data: agent } = await admin
      .from('agents')
      .insert({
        business_id: createdBiz.id,
        name: `${DEFAULT_AGENT_NAME} · ${name}`,
        status: 'active',
      })
      .select('id')
      .single();

    if (agent?.id) {
      await admin.from('agent_configs').insert({
        agent_id: agent.id,
        version: 1,
        industry: input.industry,
        system_instructions: profile.defaultSystemInstructions(name),
        personality: {
          tone: profile.defaultTone,
          language: 'es-CO',
        },
        business_context: {
          overview: input.description?.trim() || '',
          faq: [],
          few_shots: [],
        },
        policies: {},
        enabled_tools: [
          'get_business_information',
          'search_products',
          'get_product_details',
          'calculate_order',
          'create_order',
          'check_availability',
          'book_appointment',
          'search_knowledge',
          'transfer_to_human',
        ],
        model_config: {
          provider: 'gemini',
          model: 'gemini-4-hydrogen',
          thinkingLevel: 'low',
          maxOutputTokens: 32768,
        },
        out_of_hours_behavior: 'bot_responds',
        human_handoff_trigger: 'Solicitud explícita de asesor humano',
        is_active: true,
      });
    }

    await admin.from('audit_logs').insert({
      business_id: createdBiz.id,
      user_id: userId,
      action: 'TENANT_PROVISIONED',
      resource_type: 'business',
      resource_id: createdBiz.id,
      changes: { name, slug: finalSlug, industry: input.industry, plan_tier: input.planTier, ownerEmail },
    });

    revalidatePath('/platform/businesses');
    revalidatePath('/platform/dashboard');
    return { success: true, businessId: createdBiz.id, slug: finalSlug };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error aprovisionando tenant',
    };
  }
}

export async function updateTenantStatusAction(
  businessId: string,
  status: 'active' | 'suspended'
): Promise<{ success: boolean; error?: string }> {
  try {
    const { userId, admin } = await requirePlatformAdmin();
    const { error } = await admin
      .from('businesses')
      .update({ status })
      .eq('id', businessId);

    if (error) return { success: false, error: error.message };

    await admin.from('audit_logs').insert({
      business_id: businessId,
      user_id: userId,
      action: status === 'suspended' ? 'TENANT_SUSPENDED' : 'TENANT_ACTIVATED',
      resource_type: 'business',
      resource_id: businessId,
      changes: { status },
    });

    revalidatePath('/platform/businesses');
    revalidatePath('/platform/dashboard');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error actualizando estado del negocio',
    };
  }
}

export async function impersonateBusinessAction(businessId: string) {
  await requirePlatformAdmin();
  const cookieStore = await cookies();
  cookieStore.set(IMPERSONATE_BUSINESS_COOKIE, businessId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  });
  redirect('/business/dashboard');
}

export async function stopImpersonationAction() {
  const cookieStore = await cookies();
  cookieStore.delete(IMPERSONATE_BUSINESS_COOKIE);
  redirect('/platform/businesses');
}
