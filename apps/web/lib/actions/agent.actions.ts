'use server';

import { revalidatePath } from 'next/cache';
import { requireTenantContext } from '../supabase/auth-context';
import { getIndustryProfile } from '../industry-dictionary';
import { DEFAULT_AGENT_NAME, type IndustryType } from '@platform/core';

export interface AgentFaqEntry {
  question: string;
  answer: string;
}

export interface AgentConfigPayload {
  agentName: string;
  selectedIndustry: IndustryType;
  tone: string;
  language: string;
  systemInstructions: string;
  overview: string;
  faqs: AgentFaqEntry[];
  fewShots: Array<{ user: string; assistant: string }>;
  returnPolicy: string;
  cancellationPolicy: string;
  deliveryWindow?: string;
  deliveryFee?: number;
  minimumOrder?: number;
  humanHandoffTrigger: string;
  outOfHoursBehavior: 'bot_responds' | 'collect_info' | 'silent';
  enabledTools: string[];
  model: string;
  thinkingLevel: 'low' | 'medium' | 'high';
}

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

const DEFAULT_ENABLED_TOOLS = [
  'get_business_information',
  'search_products',
  'get_product_details',
  'calculate_order',
  'create_order',
  'check_availability',
  'book_appointment',
  'search_knowledge',
  'transfer_to_human',
];

export async function getAgentConfigAction(): Promise<
  ActionResult<{
    businessId: string;
    businessName: string;
    businessSlug: string;
    agentId: string;
    version: number;
    config: AgentConfigPayload;
  }>
> {
  try {
    const ctx = await requireTenantContext();
    const profile = getIndustryProfile(ctx.industry);

    // 1. Fetch or create primary agent for this tenant
    let { data: agent } = await ctx.db
      .from('agents')
      .select('id, name, status')
      .eq('business_id', ctx.businessId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!agent) {
      const { data: createdAgent, error: createErr } = await ctx.db
        .from('agents')
        .insert({
          business_id: ctx.businessId,
          name: `${DEFAULT_AGENT_NAME} · ${ctx.businessName}`,
          status: 'active',
        })
        .select('id, name, status')
        .single();

      if (createErr || !createdAgent) {
        return {
          success: false,
          error: createErr?.message || 'No fue posible inicializar el agente del negocio.',
        };
      }
      agent = createdAgent;
    }

    // 2. Fetch active agent_configs row
    const { data: configRow } = await ctx.db
      .from('agent_configs')
      .select('*')
      .eq('agent_id', agent.id)
      .eq('is_active', true)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (configRow) {
      const personality = configRow.personality || {};
      const bContext = configRow.business_context || {};
      const policies = configRow.policies || {};
      const modelCfg = configRow.model_config || {};

      const normalizedFaqs: AgentFaqEntry[] = Array.isArray(bContext.faq)
        ? bContext.faq
            .map((f: any) => ({
              question: String(f?.question ?? f?.q ?? '').trim(),
              answer: String(f?.answer ?? f?.a ?? '').trim(),
            }))
            .filter((f: AgentFaqEntry) => f.question.length > 0 || f.answer.length > 0)
        : [];

      const normalizedFewShots = Array.isArray(configRow.few_shot_examples)
        ? configRow.few_shot_examples
        : Array.isArray(bContext.few_shots)
          ? bContext.few_shots
          : [];

      const rawModel = String(modelCfg.model || 'gemini-4-hydrogen');
      const resolvedModel =
        rawModel === 'gemini-3.5-flash-lite' || rawModel === 'gemini-4-hydrogen'
          ? rawModel
          : 'gemini-4-hydrogen';

      return {
        success: true,
        data: {
          businessId: ctx.businessId,
          businessName: ctx.businessName,
          businessSlug: ctx.businessSlug,
          agentId: agent.id,
          version: configRow.version || 1,
          config: {
            agentName: agent.name || DEFAULT_AGENT_NAME,
            selectedIndustry:
              (configRow.industry as IndustryType) || ctx.industry || 'food_and_beverage',
            tone: personality.tone || profile.defaultTone,
            language: personality.language || 'es-CO',
            systemInstructions:
              configRow.system_instructions ||
              profile.defaultSystemInstructions(ctx.businessName),
            overview: bContext.overview || '',
            faqs: normalizedFaqs,
            fewShots: normalizedFewShots,
            returnPolicy: policies.return_policy || '',
            cancellationPolicy: policies.cancellation_policy || '',
            deliveryWindow: policies.delivery_window || '',
            deliveryFee:
              policies.delivery_fee !== undefined ? Number(policies.delivery_fee) : undefined,
            minimumOrder:
              policies.minimum_order !== undefined ? Number(policies.minimum_order) : undefined,
            humanHandoffTrigger:
              configRow.human_handoff_trigger ||
              'Solicitud explícita de asesor humano o caso fuera de políticas',
            outOfHoursBehavior: configRow.out_of_hours_behavior || 'bot_responds',
            enabledTools:
              Array.isArray(configRow.enabled_tools) && configRow.enabled_tools.length > 0
                ? configRow.enabled_tools
                : DEFAULT_ENABLED_TOOLS,
            model: resolvedModel,
            thinkingLevel:
              modelCfg.thinkingLevel === 'medium' || modelCfg.thinkingLevel === 'high'
                ? modelCfg.thinkingLevel
                : 'low',
          },
        },
      };
    }

    // Fresh default configuration for a newly provisioned tenant (zero hardcoded Santa Cruz text)
    return {
      success: true,
      data: {
        businessId: ctx.businessId,
        businessName: ctx.businessName,
        businessSlug: ctx.businessSlug,
        agentId: agent.id,
        version: 1,
        config: {
          agentName: agent.name || `${DEFAULT_AGENT_NAME} · ${ctx.businessName}`,
          selectedIndustry: ctx.industry,
          tone: profile.defaultTone,
          language: 'es-CO',
          systemInstructions: profile.defaultSystemInstructions(ctx.businessName),
          overview: '',
          faqs: [],
          fewShots: [],
          returnPolicy: '',
          cancellationPolicy: '',
          deliveryWindow: '',
          humanHandoffTrigger:
            'Solicitud explícita de hablar con una persona o reclamo sensible',
          outOfHoursBehavior: 'bot_responds',
          enabledTools: DEFAULT_ENABLED_TOOLS,
          model: 'gemini-4-hydrogen',
          thinkingLevel: 'low',
        },
      },
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Error al obtener configuración del agente';
    return { success: false, error: message };
  }
}

export async function saveAgentConfigAction(
  payload: AgentConfigPayload
): Promise<ActionResult<{ version: number }>> {
  try {
    const ctx = await requireTenantContext();

    // Update tenant's industry if changed by owner/admin
    if (payload.selectedIndustry && payload.selectedIndustry !== ctx.industry) {
      await ctx.db
        .from('businesses')
        .update({ industry: payload.selectedIndustry })
        .eq('id', ctx.businessId);
    }

    let { data: agent } = await ctx.db
      .from('agents')
      .select('id, name')
      .eq('business_id', ctx.businessId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!agent) {
      const { data: created, error: agentErr } = await ctx.db
        .from('agents')
        .insert({
          business_id: ctx.businessId,
          name: payload.agentName?.trim() || `${DEFAULT_AGENT_NAME} · ${ctx.businessName}`,
          status: 'active',
        })
        .select('id, name')
        .single();

      if (agentErr || !created) {
        return { success: false, error: agentErr?.message || 'Error creando el agente.' };
      }
      agent = created;
    } else if (payload.agentName && payload.agentName.trim() !== agent.name) {
      await ctx.db
        .from('agents')
        .update({ name: payload.agentName.trim() })
        .eq('id', agent.id)
        .eq('business_id', ctx.businessId);
    }

    const { data: latestConfig } = await ctx.db
      .from('agent_configs')
      .select('version')
      .eq('agent_id', agent.id)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVersion = (latestConfig?.version || 0) + 1;

    // Deactivate previous active config before inserting new version (satisfies uq_agent_configs_one_active)
    await ctx.db
      .from('agent_configs')
      .update({ is_active: false })
      .eq('agent_id', agent.id)
      .eq('is_active', true);

    const cleanFaqs = (payload.faqs || [])
      .map(f => ({
        question: (f.question || '').trim(),
        answer: (f.answer || '').trim(),
      }))
      .filter(f => f.question.length > 0 && f.answer.length > 0);

    const cleanFewShots = (payload.fewShots || [])
      .map(ex => ({
        user: (ex.user || '').trim(),
        assistant: (ex.assistant || '').trim(),
      }))
      .filter(ex => ex.user.length > 0 && ex.assistant.length > 0);

    const { error: insertError } = await ctx.db.from('agent_configs').insert({
      agent_id: agent.id,
      version: nextVersion,
      industry: payload.selectedIndustry || ctx.industry,
      system_instructions: payload.systemInstructions.trim(),
      personality: {
        tone: payload.tone.trim(),
        language: payload.language.trim() || 'es-CO',
      },
      business_context: {
        overview: payload.overview?.trim() || '',
        faq: cleanFaqs,
        few_shots: cleanFewShots,
      },
      policies: {
        return_policy: payload.returnPolicy?.trim() || '',
        cancellation_policy: payload.cancellationPolicy?.trim() || '',
        ...(payload.deliveryWindow ? { delivery_window: payload.deliveryWindow.trim() } : {}),
        ...(payload.deliveryFee !== undefined && !Number.isNaN(Number(payload.deliveryFee))
          ? { delivery_fee: Number(payload.deliveryFee) }
          : {}),
        ...(payload.minimumOrder !== undefined && !Number.isNaN(Number(payload.minimumOrder))
          ? { minimum_order: Number(payload.minimumOrder) }
          : {}),
      },
      enabled_tools: payload.enabledTools,
      model_config: {
        provider: 'gemini',
        model: payload.model || 'gemini-4-hydrogen',
        thinkingLevel: payload.thinkingLevel || 'low',
        maxOutputTokens: 32768,
      },
      out_of_hours_behavior: payload.outOfHoursBehavior || 'bot_responds',
      human_handoff_trigger:
        payload.humanHandoffTrigger?.trim() ||
        'Solicitud explícita de hablar con un asesor humano',
      is_active: true,
    });

    if (insertError) {
      return { success: false, error: insertError.message };
    }

    revalidatePath('/business/agent');
    revalidatePath('/business/dashboard');
    revalidatePath('/business', 'layout');
    return { success: true, data: { version: nextVersion } };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Error al guardar la configuración del agente';
    return { success: false, error: message };
  }
}
