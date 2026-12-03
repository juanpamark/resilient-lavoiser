'use server';

import { revalidatePath } from 'next/cache';
import { requireTenantContext } from '../supabase/auth-context';
import type { BusinessRole, IndustryType, PlanTier } from '@platform/core';

export interface BusinessShellData {
  businessId: string;
  businessName: string;
  businessSlug: string;
  industry: IndustryType;
  planTier: PlanTier;
  trialDaysLeft: number | null;
  userEmail: string;
  role: BusinessRole;
  isPlatformAdmin: boolean;
  isImpersonating: boolean;
  whatsappConnected: boolean;
  whatsappPhone: string | null;
  waitingHandoffCount: number;
  pendingOrdersCount: number;
  pendingAppointmentsCount: number;
  conversationsUsed: number;
  conversationsLimit: number;
  tokensUsed: number;
  tokensLimit: number;
  avgLatencyMs: number | null;
}

export interface DashboardOverviewData {
  shell: BusinessShellData;
  kpis: {
    conversationsToday: number;
    waitingHandoff: number;
    ordersToday: number;
    revenueTodayCop: number;
    upcomingAppointments: number;
    automationRatePct: number;
    avgLatencyMs: number | null;
  };
  onboarding: {
    hasProducts: boolean;
    productsCount: number;
    hasActiveAgent: boolean;
    hasKnowledgeOrFaq: boolean;
    hasWhatsAppConnected: boolean;
    completedSteps: number;
    totalSteps: number;
  };
  switches: {
    acceptingOrders: boolean;
    acceptingReservations: boolean;
    autoAiReply: boolean;
  };
  recentConversations: Array<{
    id: string;
    customerName: string;
    phone: string;
    status: string;
    lastMessageAt: string;
  }>;
  recentOrders: Array<{
    id: string;
    code: string;
    customerName: string;
    total: number;
    status: string;
    createdAt: string;
  }>;
}

export interface BusinessAnalyticsData {
  businessName: string;
  industry: IndustryType;
  summary: {
    totalConversations: number;
    activeAiConversations: number;
    humanHandledConversations: number;
    automationRatePct: number;
    totalOrdersConfirmed: number;
    totalSalesRevenueCop: number;
    totalAppointments: number;
    monthlyTokensUsed: number;
    monthlyAiCostUsd: number;
    avgLatencyMs: number;
  };
  hourlyTraffic: Array<{
    hour: string;
    customerMessages: number;
    aiMessages: number;
    humanMessages: number;
  }>;
  toolUsage: Array<{
    toolName: string;
    executions: number;
    avgDurationMs: number;
    successRatePct: number;
  }>;
  modelBreakdown: Array<{
    model: string;
    requests: number;
    tokens: number;
    costUsd: number;
  }>;
}

export async function getBusinessShellAction(): Promise<{
  success: boolean;
  data?: BusinessShellData;
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();

    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const startOfMonthIso = startOfMonth.toISOString();

    const [
      { data: bizRow },
      { data: waConn },
      { count: handoffCount },
      { count: pendingOrdersCount },
      { count: pendingAptsCount },
      { count: monthlyConvsCount },
      { data: usageRows },
    ] = await Promise.all([
      ctx.db
        .from('businesses')
        .select('trial_ends_at, monthly_conversation_limit, monthly_token_limit')
        .eq('id', ctx.businessId)
        .maybeSingle(),
      ctx.db
        .from('v_channel_connections_safe')
        .select('is_active, phone_number')
        .eq('business_id', ctx.businessId)
        .eq('channel_type', 'whatsapp')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle(),
      ctx.db
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', ctx.businessId)
        .eq('status', 'waiting_for_human'),
      ctx.db
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', ctx.businessId)
        .in('status', ['pending', 'confirmed', 'in_preparation']),
      ctx.db
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', ctx.businessId)
        .in('status', ['pending', 'confirmed'])
        .gte('starts_at', new Date().toISOString()),
      ctx.db
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', ctx.businessId)
        .gte('started_at', startOfMonthIso),
      ctx.db
        .from('ai_usage_logs')
        .select('input_tokens, output_tokens, latency_ms')
        .eq('business_id', ctx.businessId)
        .gte('created_at', startOfMonthIso),
    ]);

    const tokensUsed = (usageRows || []).reduce(
      (sum, r) => sum + Number(r.input_tokens || 0) + Number(r.output_tokens || 0),
      0
    );
    const avgLatencyMs =
      usageRows && usageRows.length > 0
        ? Math.round(
            usageRows.reduce((acc, r) => acc + Number(r.latency_ms || 0), 0) /
              usageRows.length
          )
        : null;

    let trialDaysLeft: number | null = null;
    if (ctx.planTier === 'trial' && bizRow?.trial_ends_at) {
      const diffMs = new Date(bizRow.trial_ends_at).getTime() - Date.now();
      trialDaysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    }

    return {
      success: true,
      data: {
        businessId: ctx.businessId,
        businessName: ctx.businessName,
        businessSlug: ctx.businessSlug,
        industry: ctx.industry,
        planTier: ctx.planTier,
        trialDaysLeft,
        userEmail: ctx.email,
        role: ctx.role,
        isPlatformAdmin: ctx.isPlatformAdmin,
        isImpersonating: ctx.isImpersonating,
        whatsappConnected: Boolean(waConn?.is_active),
        whatsappPhone: waConn?.phone_number || null,
        waitingHandoffCount: handoffCount ?? 0,
        pendingOrdersCount: pendingOrdersCount ?? 0,
        pendingAppointmentsCount: pendingAptsCount ?? 0,
        conversationsUsed: monthlyConvsCount ?? 0,
        conversationsLimit: Number(bizRow?.monthly_conversation_limit || 1000),
        tokensUsed,
        tokensLimit: Number(bizRow?.monthly_token_limit || 1_000_000),
        avgLatencyMs,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error cargando sesión operativa',
    };
  }
}

export async function getDashboardOverviewAction(): Promise<{
  success: boolean;
  data?: DashboardOverviewData;
  error?: string;
}> {
  try {
    const shellRes = await getBusinessShellAction();
    if (!shellRes.success || !shellRes.data) {
      return { success: false, error: shellRes.error };
    }
    const shell = shellRes.data;
    const ctx = await requireTenantContext();

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayIso = startOfToday.toISOString();

    const [
      { data: bizSettingsRow },
      { count: productsCount },
      { data: agentRow },
      { count: knowledgeDocsCount },
      { count: convsTodayCount },
      { data: ordersTodayRows },
      { data: perfView },
      { data: recentConvs },
      { data: recentOrders },
    ] = await Promise.all([
      ctx.db.from('businesses').select('settings').eq('id', ctx.businessId).maybeSingle(),
      ctx.db
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', ctx.businessId)
        .eq('is_active', true),
      ctx.db
        .from('agents')
        .select('id, status')
        .eq('business_id', ctx.businessId)
        .limit(1)
        .maybeSingle(),
      ctx.db
        .from('knowledge_documents')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', ctx.businessId)
        .eq('is_active', true),
      ctx.db
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', ctx.businessId)
        .gte('last_message_at', todayIso),
      ctx.db
        .from('orders')
        .select('id, total, status')
        .eq('business_id', ctx.businessId)
        .neq('status', 'cancelled')
        .gte('created_at', todayIso),
      ctx.supabase
        .from('v_agent_performance_metrics')
        .select('automation_rate_pct')
        .eq('business_id', ctx.businessId)
        .maybeSingle(),
      ctx.db
        .from('conversations')
        .select('id, status, last_message_at, customers(display_name, phone)')
        .eq('business_id', ctx.businessId)
        .order('last_message_at', { ascending: false })
        .limit(5),
      ctx.db
        .from('orders')
        .select('id, total, status, created_at, delivery_info, customers(display_name)')
        .eq('business_id', ctx.businessId)
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    let hasFaqInConfig = false;
    let outOfHoursBehavior = 'bot_responds';
    if (agentRow?.id) {
      const { data: cfg } = await ctx.db
        .from('agent_configs')
        .select('business_context, out_of_hours_behavior')
        .eq('agent_id', agentRow.id)
        .eq('is_active', true)
        .maybeSingle();
      hasFaqInConfig = Array.isArray(cfg?.business_context?.faq) && cfg.business_context.faq.length > 0;
      outOfHoursBehavior = cfg?.out_of_hours_behavior || 'bot_responds';
    }

    const hasProducts = (productsCount ?? 0) > 0;
    const hasActiveAgent = Boolean(agentRow?.status === 'active');
    const hasKnowledgeOrFaq = (knowledgeDocsCount ?? 0) > 0 || hasFaqInConfig;
    const hasWhatsAppConnected = shell.whatsappConnected;

    const completedSteps = [
      hasProducts,
      hasActiveAgent,
      hasKnowledgeOrFaq,
      hasWhatsAppConnected,
    ].filter(Boolean).length;

    const settings = (bizSettingsRow?.settings as Record<string, any>) || {};
    const ordersToday = (ordersTodayRows || []).length;
    const revenueTodayCop = (ordersTodayRows || []).reduce(
      (sum, o) => sum + Number(o.total || 0),
      0
    );

    return {
      success: true,
      data: {
        shell,
        kpis: {
          conversationsToday: convsTodayCount ?? 0,
          waitingHandoff: shell.waitingHandoffCount,
          ordersToday,
          revenueTodayCop,
          upcomingAppointments: shell.pendingAppointmentsCount,
          automationRatePct: Number(perfView?.automation_rate_pct ?? 100),
          avgLatencyMs: shell.avgLatencyMs,
        },
        onboarding: {
          hasProducts,
          productsCount: productsCount ?? 0,
          hasActiveAgent,
          hasKnowledgeOrFaq,
          hasWhatsAppConnected,
          completedSteps,
          totalSteps: 4,
        },
        switches: {
          acceptingOrders: settings.accepting_orders !== false,
          acceptingReservations: settings.accepting_reservations !== false,
          autoAiReply: outOfHoursBehavior !== 'silent',
        },
        recentConversations: (recentConvs || []).map((c: any) => ({
          id: c.id,
          customerName: c.customers?.display_name || 'Cliente WhatsApp',
          phone: c.customers?.phone || '',
          status: c.status,
          lastMessageAt: c.last_message_at,
        })),
        recentOrders: (recentOrders || []).map((o: any) => ({
          id: o.id,
          code: `#${o.id.slice(0, 6).toUpperCase()}`,
          customerName:
            o.customers?.display_name ||
            (o.delivery_info as any)?.customer_name ||
            'Cliente WhatsApp',
          total: Number(o.total || 0),
          status: o.status,
          createdAt: o.created_at,
        })),
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error cargando resumen operativo',
    };
  }
}

export async function updateBusinessOperationalSettingsAction(input: {
  acceptingOrders?: boolean;
  acceptingReservations?: boolean;
  autoAiReply?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();

    const { data: biz } = await ctx.db
      .from('businesses')
      .select('settings')
      .eq('id', ctx.businessId)
      .maybeSingle();

    const nextSettings = {
      ...((biz?.settings as Record<string, unknown>) || {}),
      ...(input.acceptingOrders !== undefined
        ? { accepting_orders: input.acceptingOrders }
        : {}),
      ...(input.acceptingReservations !== undefined
        ? { accepting_reservations: input.acceptingReservations }
        : {}),
    };

    await ctx.db
      .from('businesses')
      .update({ settings: nextSettings })
      .eq('id', ctx.businessId);

    if (input.autoAiReply !== undefined) {
      const { data: agent } = await ctx.db
        .from('agents')
        .select('id')
        .eq('business_id', ctx.businessId)
        .limit(1)
        .maybeSingle();

      if (agent?.id) {
        await ctx.db
          .from('agent_configs')
          .update({
            out_of_hours_behavior: input.autoAiReply ? 'bot_responds' : 'silent',
          })
          .eq('agent_id', agent.id)
          .eq('is_active', true);
      }
    }

    revalidatePath('/business/dashboard');
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error actualizando controles operativos',
    };
  }
}

export async function getBusinessAnalyticsAction(): Promise<{
  success: boolean;
  data?: BusinessAnalyticsData;
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();

    const [
      { data: perfRow },
      { data: hourlyRows },
      { data: monthlyRows },
      { data: toolLogs },
      { count: appointmentsCount },
    ] = await Promise.all([
      ctx.supabase
        .from('v_agent_performance_metrics')
        .select('*')
        .eq('business_id', ctx.businessId)
        .maybeSingle(),
      ctx.supabase
        .from('v_hourly_message_distribution')
        .select('*')
        .eq('business_id', ctx.businessId)
        .order('hour_of_day', { ascending: true }),
      ctx.supabase
        .from('v_monthly_ai_usage')
        .select('*')
        .eq('business_id', ctx.businessId)
        .order('month', { ascending: false }),
      ctx.db
        .from('tool_execution_logs')
        .select('tool_name, result_success, execution_time_ms')
        .eq('business_id', ctx.businessId)
        .limit(500),
      ctx.db
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', ctx.businessId)
        .neq('status', 'cancelled'),
    ]);

    const currentMonthRows = monthlyRows || [];
    const monthlyTokensUsed = currentMonthRows.reduce(
      (sum: number, r: any) => sum + Number(r.total_tokens || 0),
      0
    );
    const monthlyAiCostUsd = Number(
      currentMonthRows
        .reduce((sum: number, r: any) => sum + Number(r.total_cost_usd || 0), 0)
        .toFixed(4)
    );
    const avgLatencyMs =
      currentMonthRows.length > 0
        ? Math.round(
            currentMonthRows.reduce(
              (sum: number, r: any) => sum + Number(r.avg_latency_ms || 0),
              0
            ) / currentMonthRows.length
          )
        : 0;

    // Build 24h traffic distribution
    const hourlyMap = new Map<number, any>();
    for (const h of hourlyRows || []) {
      hourlyMap.set(Number(h.hour_of_day), h);
    }
    const hourlyTraffic = Array.from({ length: 24 }, (_, hour) => {
      const row = hourlyMap.get(hour);
      return {
        hour: `${String(hour).padStart(2, '0')}:00`,
        customerMessages: Number(row?.customer_messages || 0),
        aiMessages: Number(row?.ai_messages || 0),
        humanMessages: Number(row?.human_agent_messages || 0),
      };
    });

    // Aggregate tool executions
    const toolMap = new Map<
      string,
      { count: number; successCount: number; totalDuration: number }
    >();
    for (const t of toolLogs || []) {
      const entry = toolMap.get(t.tool_name) || {
        count: 0,
        successCount: 0,
        totalDuration: 0,
      };
      entry.count += 1;
      if (t.result_success) entry.successCount += 1;
      entry.totalDuration += Number(t.execution_time_ms || 0);
      toolMap.set(t.tool_name, entry);
    }

    const toolUsage = Array.from(toolMap.entries())
      .map(([toolName, stat]) => ({
        toolName,
        executions: stat.count,
        avgDurationMs: Math.round(stat.totalDuration / stat.count),
        successRatePct: Number(((stat.successCount / stat.count) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.executions - a.executions);

    const modelBreakdown = currentMonthRows.map((r: any) => ({
      model: r.model,
      requests: Number(r.total_requests || 0),
      tokens: Number(r.total_tokens || 0),
      costUsd: Number(Number(r.total_cost_usd || 0).toFixed(4)),
    }));

    return {
      success: true,
      data: {
        businessName: ctx.businessName,
        industry: ctx.industry,
        summary: {
          totalConversations: Number(perfRow?.total_conversations || 0),
          activeAiConversations: Number(perfRow?.active_ai_conversations || 0),
          humanHandledConversations: Number(perfRow?.human_handled_conversations || 0),
          automationRatePct: Number(perfRow?.automation_rate_pct ?? 100),
          totalOrdersConfirmed: Number(perfRow?.total_orders_confirmed || 0),
          totalSalesRevenueCop: Number(perfRow?.total_sales_revenue || 0),
          totalAppointments: appointmentsCount ?? 0,
          monthlyTokensUsed,
          monthlyAiCostUsd,
          avgLatencyMs,
        },
        hourlyTraffic,
        toolUsage,
        modelBreakdown,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error cargando analítica del negocio',
    };
  }
}
