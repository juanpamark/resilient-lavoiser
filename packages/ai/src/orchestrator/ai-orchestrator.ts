/**
 * AI Orchestrator
 *
 * Coordinates PromptInjectionGuard screening, modular prompt construction,
 * multimodal input assembly (text + WhatsApp voice notes / images),
 * Gemini 4 Hydrogen / 3.5 Flash-Lite routing, stateful Interactions API chaining,
 * and controlled multi-step tool execution.
 */

import type { Business, AgentConfig, Customer, Message } from '@platform/core';
import type {
  AIProvider,
  CanonicalMessage,
  CanonicalPart,
  FunctionResponsePart,
  MediaPart,
  TokenUsage,
  ToolDeclaration,
} from '../providers/ai-provider.interface.js';
import { AIProviderFactory } from '../providers/provider-factory.js';
import { PromptBuilder } from './prompt-builder.js';
import { ContextManager } from './context-manager.js';
import { ModelSelector, type TaskComplexity } from './model-selector.js';
import { PromptInjectionGuard } from '../security/prompt-guard.js';

import type { ToolExecutor } from '@platform/tools';

export interface ToolExecutorCallback {
  (
    name: string,
    args: Record<string, unknown>,
    context: {
      businessId: string;
      conversationId: string;
      customerId?: string;
      dbClient?: unknown;
      dryRun?: boolean;
    }
  ): Promise<Record<string, unknown>>;
}

export interface OrchestrateOptions {
  business: Business;
  agentConfig: AgentConfig;
  agentName: string;
  customer?: Customer;
  conversationId: string;
  history: Message[];
  incomingUserText: string;
  /** Optional multimodal attachments (e.g. WhatsApp audio voice notes or payment receipt images) */
  incomingMedia?: MediaPart[];
  availableTools?: ToolDeclaration[];
  toolExecutor?: ToolExecutor | ToolExecutorCallback;
  maxToolIterations?: number;
  complexity?: TaskComplexity;
  previousInteractionId?: string;
  dbClient?: unknown;
  /** When true (e.g. Simulator), write tools validate against real catalog/DB but do not persist mutations */
  dryRun?: boolean;
}

export interface ToolCallAudit {
  callId?: string;
  name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  isError?: boolean;
  durationMs: number;
}

export interface OrchestratorResult {
  text: string;
  toolCallsExecuted: ToolCallAudit[];
  usage: TokenUsage;
  modelUsed: string;
  interactionId?: string;
  blockedByGuard?: boolean;
  guardReason?: string;
  latencyMs: number;
}

export class AIOrchestrator {
  private providerFactory: AIProviderFactory;
  private contextManager: ContextManager;

  constructor(factory?: AIProviderFactory) {
    this.providerFactory = factory || AIProviderFactory.getInstance();
    this.contextManager = new ContextManager({ maxHistoryMessages: 20 });
  }

  async processMessage(options: OrchestrateOptions): Promise<OrchestratorResult> {
    const startTime = Date.now();
    const maxIterations = options.maxToolIterations ?? 5;
    const toolCallsExecuted: ToolCallAudit[] = [];

    const totalUsage: TokenUsage = {
      inputTokens: 0,
      outputTokens: 0,
      thoughtTokens: 0,
      cachedTokens: 0,
      totalTokens: 0,
    };

    // 0. Prompt Injection & Exfiltration Defense BEFORE LLM invocation
    const guardEvaluation = PromptInjectionGuard.evaluate(options.incomingUserText || '');
    if (!guardEvaluation.isSafe) {
      return {
        text: guardEvaluation.neutralFallbackResponse,
        toolCallsExecuted: [],
        usage: totalUsage,
        modelUsed: 'prompt-injection-guard',
        blockedByGuard: true,
        guardReason: guardEvaluation.reason,
        latencyMs: Date.now() - startTime,
      };
    }

    // 1. Build modular system instruction
    const systemInstruction = PromptBuilder.build({
      agentName: options.agentName,
      config: options.agentConfig,
      business: options.business,
      customer: options.customer,
    });

    // 2. Format past conversation history
    const conversationMessages: CanonicalMessage[] = this.contextManager.formatHistory(
      options.history
    );

    // 3. Assemble incoming user message (sanitized text + optional WhatsApp audio/image parts)
    const userParts: CanonicalPart[] = [];
    const mediaParts = options.incomingMedia || [];
    for (const media of mediaParts) {
      userParts.push(media);
    }

    const cleanUserText = guardEvaluation.sanitizedText;
    if (cleanUserText.length > 0) {
      userParts.push({ type: 'text', text: cleanUserText });
    } else if (mediaParts.some(m => m.type === 'audio')) {
      userParts.push({
        type: 'text',
        text: '[El cliente envió una nota de voz. Escucha el audio atentamente y responde directamente a su solicitud en español.]',
      });
    } else if (mediaParts.some(m => m.type === 'image')) {
      userParts.push({
        type: 'text',
        text: '[El cliente envió una imagen. Analízala en el contexto del negocio (ej. comprobante de pago, producto o consulta) y responde con claridad.]',
      });
    } else {
      userParts.push({ type: 'text', text: 'Hola' });
    }

    const latestUserTurn: CanonicalMessage = {
      role: 'user',
      parts: userParts,
    };
    conversationMessages.push(latestUserTurn);

    // 4. Resolve provider, model, and thinking level
    const {
      provider: providerName,
      model: targetModel,
      thinkingLevel,
    } = ModelSelector.resolve(options.agentConfig.model_config, options.complexity ?? 'standard');
    const provider: AIProvider = this.providerFactory.get(providerName);

    let iterations = 0;
    let finalText = '';
    let actualModelUsed = targetModel;
    let currentInteractionId = options.previousInteractionId;
    let latestTurnOnly: CanonicalMessage[] | undefined = currentInteractionId
      ? [latestUserTurn]
      : undefined;

    // 5. Controlled Multi-Turn Function Calling Loop
    while (iterations < maxIterations) {
      iterations++;

      const response = await provider.generate({
        model: targetModel,
        systemInstruction,
        messages: conversationMessages,
        latestTurnOnly,
        previousInteractionId: currentInteractionId,
        tools: options.availableTools,
        config: {
          thinkingLevel,
          maxOutputTokens: options.agentConfig.model_config?.maxOutputTokens ?? 32768,
        },
      });

      actualModelUsed = response.modelUsed || actualModelUsed;
      if (response.interactionId) {
        currentInteractionId = response.interactionId;
      }

      // Accumulate token usage across hops
      totalUsage.inputTokens += response.usage.inputTokens;
      totalUsage.outputTokens += response.usage.outputTokens;
      totalUsage.thoughtTokens =
        (totalUsage.thoughtTokens ?? 0) + (response.usage.thoughtTokens ?? 0);
      totalUsage.cachedTokens =
        (totalUsage.cachedTokens ?? 0) + (response.usage.cachedTokens ?? 0);
      totalUsage.totalTokens += response.usage.totalTokens;

      // Check if model issued tool calls
      if (response.toolCalls && response.toolCalls.length > 0) {
        const assistantParts: CanonicalPart[] = [];
        if (response.thoughts && response.thoughts.length > 0) {
          assistantParts.push(...response.thoughts);
        }
        assistantParts.push(...response.toolCalls);

        conversationMessages.push({
          role: 'assistant',
          parts: assistantParts,
        });

        const functionResponses: FunctionResponsePart[] = [];

        for (let idx = 0; idx < response.toolCalls.length; idx++) {
          const tc = response.toolCalls[idx]!;
          const callId = tc.id || `call_${iterations}_${idx + 1}`;
          const toolStart = Date.now();
          let result: Record<string, unknown> = {};
          let isError = false;

          if (options.toolExecutor) {
            try {
              if (typeof options.toolExecutor === 'function') {
                result = await options.toolExecutor(tc.name, tc.args, {
                  businessId: options.business.id,
                  conversationId: options.conversationId,
                  customerId: options.customer?.id,
                  dbClient: options.dbClient,
                  dryRun: options.dryRun,
                });
              } else if ('execute' in options.toolExecutor) {
                const execResult = await options.toolExecutor.execute(tc.name, tc.args, {
                  businessId: options.business.id,
                  conversationId: options.conversationId,
                  customerId: options.customer?.id,
                  dbClient: options.dbClient,
                  dryRun: options.dryRun,
                  embedQuery: provider.embedQuery
                    ? (q: string) => provider.embedQuery!(q)
                    : undefined,
                });
                if (execResult.success) {
                  result = (execResult.result as Record<string, unknown>) ?? {};
                } else {
                  isError = true;
                  result = { error: execResult.error || 'Tool execution failed' };
                }
              }
            } catch (err: unknown) {
              isError = true;
              const errorMsg = err instanceof Error ? err.message : 'Unknown tool error';
              result = { error: errorMsg };
            }
          } else {
            isError = true;
            result = { error: `Tool executor not configured for tool "${tc.name}"` };
          }

          const toolDuration = Date.now() - toolStart;
          toolCallsExecuted.push({
            callId,
            name: tc.name,
            args: tc.args,
            result,
            isError,
            durationMs: toolDuration,
          });

          functionResponses.push({
            type: 'function_response',
            callId,
            name: tc.name,
            response: result,
            isError,
          });
        }

        const toolResultTurn: CanonicalMessage = {
          role: 'tool_result',
          parts: functionResponses,
        };
        conversationMessages.push(toolResultTurn);
        latestTurnOnly = currentInteractionId ? [toolResultTurn] : undefined;

        continue;
      }

      // No tool calls: final answer generated
      finalText = response.text || '';
      break;
    }

    if (!finalText && iterations >= maxIterations) {
      finalText =
        'He procesado tu solicitud, pero se superó el límite de pasos operativos. En breve un asesor humano continuará tu atención si es necesario.';
    }

    return {
      text: finalText,
      toolCallsExecuted,
      usage: totalUsage,
      modelUsed: actualModelUsed,
      interactionId: currentInteractionId,
      blockedByGuard: false,
      latencyMs: Date.now() - startTime,
    };
  }
}
