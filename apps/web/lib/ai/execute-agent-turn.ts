import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AIOrchestrator,
  AIProviderFactory,
  GeminiProvider,
  type MediaPart,
  type OrchestratorResult,
  type TaskComplexity,
} from '@platform/ai';
import {
  ToolExecutor,
  ToolRegistry,
  registerDefaultTools,
} from '@platform/tools';
import {
  DEFAULT_AGENT_NAME,
  type AgentConfig,
  type Business,
  type Customer,
  type IndustryType,
  type Message,
} from '@platform/core';

let providerInitialized = false;

function ensureGeminiProviderRegistered(): void {
  const factory = AIProviderFactory.getInstance();
  if (!providerInitialized || !factory.has('gemini')) {
    factory.register(
      'gemini',
      new GeminiProvider({
        apiKey: process.env.GEMINI_API_KEY,
        defaultModel: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
      })
    );
    providerInitialized = true;
  }
}

export function estimateTurnCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
  thoughtTokens = 0,
  cachedTokens = 0
): number {
  const nonCachedInput = Math.max(0, inputTokens - cachedTokens);
  const billableOutput = outputTokens + thoughtTokens;

  if (model.includes('flash-lite')) {
    return Number(
      (
        (nonCachedInput / 1_000_000) * 0.1 +
        (cachedTokens / 1_000_000) * 0.01 +
        (billableOutput / 1_000_000) * 0.4
      ).toFixed(6)
    );
  }

  if (model.includes('argon') || model.includes('carbon')) {
    return Number(
      (
        (nonCachedInput / 1_000_000) * 2.0 +
        (cachedTokens / 1_000_000) * 0.2 +
        (billableOutput / 1_000_000) * 12.0
      ).toFixed(6)
    );
  }

  // Default: gemini-4-hydrogen ($0.50 / 1M input, $0.05 / 1M cached, $3.00 / 1M output+thinking)
  return Number(
    (
      (nonCachedInput / 1_000_000) * 0.5 +
      (cachedTokens / 1_000_000) * 0.05 +
      (billableOutput / 1_000_000) * 3.0
    ).toFixed(6)
  );
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ExecuteAgentTurnParams {
  db: SupabaseClient;
  businessId: string;
  conversationId: string;
  incomingText: string;
  incomingMedia?: MediaPart[];
  history?: Message[];
  customer?: Customer;
  complexity?: TaskComplexity;
  dryRun?: boolean;
  persistObservability?: boolean;
  assistantMessageId?: string | null;
  draftOverrides?: {
    agentName?: string;
    industry?: IndustryType;
    systemInstructions?: string;
    agentConfig?: Partial<AgentConfig>;
  };
}

export interface ExecuteAgentTurnOutput extends OrchestratorResult {
  agentId: string | null;
  agentName: string;
  estimatedCostUsd: number;
}

export async function executeAgentTurn(
  params: ExecuteAgentTurnParams
): Promise<ExecuteAgentTurnOutput> {
  ensureGeminiProviderRegistered();

  // 1. Load Business record from Supabase
  const { data: bizRow, error: bizErr } = await params.db
    .from('businesses')
    .select(
      'id, name, slug, industry, plan_tier, description, status, timezone, business_hours, location, settings, created_at, updated_at'
    )
    .eq('id', params.businessId)
    .single();

  if (bizErr || !bizRow) {
    throw new Error(`No se encontró el negocio activo (${params.businessId}).`);
  }

  const business: Business = {
    id: bizRow.id,
    name: bizRow.name,
    slug: bizRow.slug,
    industry: (params.draftOverrides?.industry || bizRow.industry || 'food_and_beverage') as IndustryType,
    plan_tier: bizRow.plan_tier,
    description: bizRow.description,
    status: bizRow.status,
    timezone: bizRow.timezone || 'America/Bogota',
    business_hours: bizRow.business_hours,
    location: bizRow.location,
    settings: bizRow.settings || {},
    created_at: bizRow.created_at,
    updated_at: bizRow.updated_at,
  };

  // 2. Load active Agent and active AgentConfig
  const { data: agentRow } = await params.db
    .from('agents')
    .select('id, name, status')
    .eq('business_id', params.businessId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  let dbConfigRow: any = null;
  if (agentRow?.id) {
    const { data: cfg } = await params.db
      .from('agent_configs')
      .select('*')
      .eq('agent_id', agentRow.id)
      .eq('is_active', true)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle();
    dbConfigRow = cfg;
  }

  const draftCfg = params.draftOverrides?.agentConfig;
  const effectiveAgentName =
    params.draftOverrides?.agentName || agentRow?.name || DEFAULT_AGENT_NAME;

  const baseEnabledTools: string[] = Array.isArray(draftCfg?.enabled_tools)
    ? draftCfg.enabled_tools
    : Array.isArray(dbConfigRow?.enabled_tools) && dbConfigRow.enabled_tools.length > 0
      ? dbConfigRow.enabled_tools
      : [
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

  // Always ensure core informational & RAG tools are available alongside configured tools
  const enabledToolNames = Array.from(
    new Set([...baseEnabledTools, 'get_business_information', 'search_knowledge', 'transfer_to_human'])
  );

  const effectiveConfig: AgentConfig = {
    id: dbConfigRow?.id || 'draft-config',
    agent_id: agentRow?.id || 'draft-agent',
    version: dbConfigRow?.version || 1,
    industry:
      params.draftOverrides?.industry ||
      draftCfg?.industry ||
      dbConfigRow?.industry ||
      business.industry ||
      'food_and_beverage',
    system_instructions:
      params.draftOverrides?.systemInstructions ??
      draftCfg?.system_instructions ??
      dbConfigRow?.system_instructions ??
      `Atiende a los clientes de ${business.name} con amabilidad, precisión y enfoque resolutivo.`,
    personality: {
      tone:
        draftCfg?.personality?.tone ||
        dbConfigRow?.personality?.tone ||
        'Amable, claro y profesional',
      language:
        draftCfg?.personality?.language ||
        dbConfigRow?.personality?.language ||
        'es-CO',
    },
    business_context: {
      overview:
        draftCfg?.business_context?.overview ??
        dbConfigRow?.business_context?.overview ??
        business.description ??
        '',
      faq:
        draftCfg?.business_context?.faq ??
        dbConfigRow?.business_context?.faq ??
        [],
      few_shots:
        draftCfg?.business_context?.few_shots ??
        dbConfigRow?.business_context?.few_shots ??
        [],
    },
    policies: {
      ...(dbConfigRow?.policies || {}),
      ...(draftCfg?.policies || {}),
    },
    few_shot_examples:
      draftCfg?.few_shot_examples ?? dbConfigRow?.few_shot_examples ?? undefined,
    enabled_tools: enabledToolNames,
    model_config: {
      provider: 'gemini',
      model:
        draftCfg?.model_config?.model ||
        dbConfigRow?.model_config?.model ||
        process.env.GEMINI_MODEL ||
        'gemini-4-hydrogen',
      thinkingLevel:
        draftCfg?.model_config?.thinkingLevel ||
        dbConfigRow?.model_config?.thinkingLevel ||
        'low',
      maxOutputTokens:
        draftCfg?.model_config?.maxOutputTokens ||
        dbConfigRow?.model_config?.maxOutputTokens ||
        32768,
    },
    out_of_hours_behavior:
      draftCfg?.out_of_hours_behavior ||
      dbConfigRow?.out_of_hours_behavior ||
      'bot_responds',
    human_handoff_trigger:
      draftCfg?.human_handoff_trigger ||
      dbConfigRow?.human_handoff_trigger ||
      'Solicitud explícita de asesor humano o reclamo crítico',
    is_active: true,
    created_at: dbConfigRow?.created_at || new Date().toISOString(),
  };

  // 3. Build ToolRegistry + ToolExecutor bound to real Supabase client
  const registry = registerDefaultTools(new ToolRegistry());
  const declarations = registry.exportDeclarations(enabledToolNames);
  const executor = new ToolExecutor(registry);

  // 4. Execute AIOrchestrator
  const orchestrator = new AIOrchestrator();
  const result = await orchestrator.processMessage({
    business,
    agentConfig: effectiveConfig,
    agentName: effectiveAgentName,
    customer: params.customer,
    conversationId: params.conversationId,
    history: params.history || [],
    incomingUserText: params.incomingText,
    incomingMedia: params.incomingMedia,
    availableTools: declarations,
    toolExecutor: executor,
    complexity: params.complexity ?? 'standard',
    dbClient: params.db,
    dryRun: params.dryRun,
  });

  const estimatedCostUsd = estimateTurnCostUsd(
    result.modelUsed,
    result.usage.inputTokens,
    result.usage.outputTokens,
    result.usage.thoughtTokens ?? 0,
    result.usage.cachedTokens ?? 0
  );

  // 5. Persist granular AI & Tool observability logs when bound to a real conversation UUID
  if (params.persistObservability && UUID_REGEX.test(params.conversationId)) {
    const validMsgId =
      params.assistantMessageId && UUID_REGEX.test(params.assistantMessageId)
        ? params.assistantMessageId
        : null;

    await params.db.from('ai_usage_logs').insert({
      business_id: params.businessId,
      conversation_id: params.conversationId,
      message_id: validMsgId,
      provider: 'gemini',
      model: result.modelUsed,
      input_tokens: result.usage.inputTokens,
      output_tokens: result.usage.outputTokens + (result.usage.thoughtTokens ?? 0),
      estimated_cost_usd: estimatedCostUsd,
      tool_calls_count: result.toolCallsExecuted.length,
      latency_ms: result.latencyMs,
    });

    if (result.toolCallsExecuted.length > 0) {
      const toolRows = result.toolCallsExecuted.map(tc => ({
        business_id: params.businessId,
        conversation_id: params.conversationId,
        message_id: validMsgId,
        tool_name: tc.name,
        input_params: tc.args || {},
        result_success: !tc.isError,
        result_data: tc.result || {},
        execution_time_ms: tc.durationMs,
        error_message: tc.isError ? String(tc.result?.error || 'Tool error') : null,
      }));
      await params.db.from('tool_execution_logs').insert(toolRows);
    }
  }

  return {
    ...result,
    agentId: agentRow?.id || null,
    agentName: effectiveAgentName,
    estimatedCostUsd,
  };
}
