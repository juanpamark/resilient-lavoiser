/**
 * Gemini Turn & Interactions Adapter
 *
 * Bridges Agilizio's vendor-agnostic CanonicalMessage[] representation with:
 * 1. Google GenAI Interactions API (`interactions.create` Step[] / multimodal Content blocks / Thought signatures).
 * 2. Legacy Gemini Content turn structures (preserved for backward compatibility & unit tests).
 */

import type {
  CanonicalMessage,
  FinishReason,
  FunctionCallPart,
  ThoughtPart,
  TokenUsage,
} from '../ai-provider.interface.js';

export interface GeminiPart {
  text?: string;
  thoughtSignature?: string;
  thought_signature?: string;
  inlineData?: {
    data: string;
    mimeType: string;
  };
  functionCall?: {
    id?: string;
    name?: string;
    args?: Record<string, unknown>;
  };
  functionResponse?: {
    id?: string;
    name: string;
    response: Record<string, unknown>;
  };
}

export interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

export interface GeminiAdapterOutput {
  systemInstruction?: string;
  contents: GeminiContent[];
}

export interface GeminiInteractionAdapterOutput {
  systemInstruction?: string;
  steps: Array<Record<string, unknown>>;
}

export class GeminiTurnAdapter {
  /**
   * Converts CanonicalMessage[] into Interactions API `Step[]` (`user_input`, `model_output`,
   * `thought`, `function_call`, `function_result`) with full multimodal and thought-signature support.
   */
  static toInteractionInput(
    messages: CanonicalMessage[],
    systemInstructionOverride?: string
  ): GeminiInteractionAdapterOutput {
    let systemInstruction = systemInstructionOverride || '';
    const steps: Array<Record<string, unknown>> = [];
    let syntheticCallCounter = 0;

    for (const msg of messages) {
      if (msg.role === 'system') {
        const systemText = msg.parts
          .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
          .map(p => p.text)
          .join('\n');
        if (systemText) {
          systemInstruction = systemInstruction
            ? `${systemInstruction}\n\n${systemText}`
            : systemText;
        }
        continue;
      }

      if (msg.role === 'user') {
        const contentBlocks: Array<Record<string, unknown>> = [];
        for (const p of msg.parts) {
          if (p.type === 'text' && p.text.trim().length > 0) {
            contentBlocks.push({ type: 'text', text: p.text });
          } else if (p.type === 'image') {
            contentBlocks.push({
              type: 'image',
              data: p.data,
              mime_type: p.mimeType,
            });
          } else if (p.type === 'audio') {
            contentBlocks.push({
              type: 'audio',
              data: p.data,
              mime_type: p.mimeType,
            });
          } else if (p.type === 'document') {
            contentBlocks.push({
              type: 'document',
              data: p.data,
              mime_type: p.mimeType,
            });
          }
        }
        if (contentBlocks.length > 0) {
          steps.push({
            type: 'user_input',
            content: contentBlocks,
          });
        }
        continue;
      }

      if (msg.role === 'assistant') {
        const emittedSignatures = new Set<string>();
        const textBlocks: Array<{ type: 'text'; text: string }> = [];

        for (const p of msg.parts) {
          if (p.type === 'thought') {
            if (p.signature) emittedSignatures.add(p.signature);
            steps.push({
              type: 'thought',
              ...(p.signature ? { signature: p.signature } : {}),
              ...(p.summary ? { summary: [{ type: 'text', text: p.summary }] } : {}),
            });
          } else if (p.type === 'text' && p.text.trim().length > 0) {
            textBlocks.push({ type: 'text', text: p.text });
          } else if (p.type === 'function_call') {
            // Flush any preceding text blocks before emitting function_call
            if (textBlocks.length > 0) {
              steps.push({
                type: 'model_output',
                content: [...textBlocks],
              });
              textBlocks.length = 0;
            }
            if (p.thoughtSignature && !emittedSignatures.has(p.thoughtSignature)) {
              emittedSignatures.add(p.thoughtSignature);
              steps.push({
                type: 'thought',
                signature: p.thoughtSignature,
              });
            }
            syntheticCallCounter += 1;
            steps.push({
              type: 'function_call',
              id: p.id || `call_${syntheticCallCounter}`,
              name: p.name,
              arguments: p.args || {},
            });
          }
        }

        if (textBlocks.length > 0) {
          steps.push({
            type: 'model_output',
            content: textBlocks,
          });
        }
        continue;
      }

      if (msg.role === 'tool_result') {
        for (const p of msg.parts) {
          if (p.type === 'function_response') {
            syntheticCallCounter += 1;
            steps.push({
              type: 'function_result',
              call_id: p.callId || `call_${syntheticCallCounter}`,
              name: p.name,
              ...(p.isError ? { is_error: true } : {}),
              result: [
                {
                  type: 'text',
                  text: JSON.stringify(p.response ?? {}),
                },
              ],
            });
          }
        }
        continue;
      }
    }

    return {
      systemInstruction: systemInstruction.trim() || undefined,
      steps,
    };
  }

  /**
   * Parses a Google GenAI `Interaction` response into canonical text, toolCalls,
   * thought signatures, finishReason, and token usage.
   */
  static parseInteraction(interaction: {
    id?: string;
    status?: string;
    output_text?: string;
    steps?: Array<Record<string, any>>;
    usage?: {
      total_input_tokens?: number;
      total_output_tokens?: number;
      total_thought_tokens?: number;
      total_cached_tokens?: number;
      total_tokens?: number;
    };
  }): {
    interactionId?: string;
    text: string | null;
    toolCalls: FunctionCallPart[];
    thoughts: ThoughtPart[];
    usage: TokenUsage;
    finishReason: FinishReason;
  } {
    const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
    const toolCalls: FunctionCallPart[] = [];
    const thoughts: ThoughtPart[] = [];
    const outputTexts: string[] = [];
    let latestThoughtSignature: string | undefined;

    for (const step of steps) {
      if (!step || typeof step !== 'object') continue;

      if (step.type === 'thought') {
        const sig = typeof step.signature === 'string' ? step.signature : undefined;
        if (sig) {
          latestThoughtSignature = sig;
        }
        const summaryText = Array.isArray(step.summary)
          ? step.summary
              .filter((s: any) => s?.type === 'text' && typeof s.text === 'string')
              .map((s: any) => s.text)
              .join('\n')
          : undefined;
        thoughts.push({
          type: 'thought',
          signature: sig,
          summary: summaryText || undefined,
        });
      } else if (step.type === 'function_call' && typeof step.name === 'string') {
        toolCalls.push({
          type: 'function_call',
          id: typeof step.id === 'string' ? step.id : undefined,
          name: step.name,
          args:
            step.arguments && typeof step.arguments === 'object'
              ? (step.arguments as Record<string, unknown>)
              : {},
          thoughtSignature: latestThoughtSignature,
        });
      } else if (step.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === 'text' && typeof block.text === 'string' && block.text.length > 0) {
            outputTexts.push(block.text);
          }
        }
      }
    }

    const joinedStepText = outputTexts.join('\n').trim();
    const fallbackOutputText =
      typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
    const text = joinedStepText || fallbackOutputText || null;

    let finishReason: FinishReason = 'STOP';
    if (toolCalls.length > 0 || interaction.status === 'requires_action') {
      finishReason = 'TOOL_CALLS';
    } else if (interaction.status === 'incomplete') {
      finishReason = 'MAX_TOKENS';
    } else if (interaction.status === 'failed') {
      finishReason = 'OTHER';
    }

    const inputTokens = interaction.usage?.total_input_tokens ?? 0;
    const outputTokens = interaction.usage?.total_output_tokens ?? 0;
    const thoughtTokens = interaction.usage?.total_thought_tokens ?? 0;
    const cachedTokens = interaction.usage?.total_cached_tokens ?? 0;
    const totalTokens =
      interaction.usage?.total_tokens ?? inputTokens + outputTokens + thoughtTokens;

    return {
      interactionId: interaction.id,
      text,
      toolCalls,
      thoughts,
      usage: {
        inputTokens,
        outputTokens,
        thoughtTokens,
        cachedTokens,
        totalTokens,
      },
      finishReason,
    };
  }

  /**
   * Legacy turn normalizer (kept for backward compatibility & unit tests).
   */
  static adapt(
    messages: CanonicalMessage[],
    systemInstructionOverride?: string
  ): GeminiAdapterOutput {
    let systemInstruction = systemInstructionOverride || '';
    const intermediateContents: GeminiContent[] = [];

    for (const msg of messages) {
      if (msg.role === 'system') {
        const systemText = msg.parts
          .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
          .map(p => p.text)
          .join('\n');
        systemInstruction = systemInstruction
          ? `${systemInstruction}\n\n${systemText}`
          : systemText;
        continue;
      }

      if (msg.role === 'assistant') {
        const parts: GeminiPart[] = [];
        for (const p of msg.parts) {
          if (p.type === 'text') {
            parts.push({ text: p.text });
          } else if (p.type === 'function_call') {
            const partObj: GeminiPart = {
              functionCall: {
                name: p.name,
                args: p.args,
                ...(p.id ? { id: p.id } : {}),
              },
            };
            if (p.thoughtSignature) {
              partObj.thoughtSignature = p.thoughtSignature;
            }
            parts.push(partObj);
          }
        }
        if (parts.length > 0) {
          intermediateContents.push({ role: 'model', parts });
        }
        continue;
      }

      if (msg.role === 'tool_result') {
        const parts: GeminiPart[] = [];
        for (const p of msg.parts) {
          if (p.type === 'function_response') {
            parts.push({
              functionResponse: {
                ...(p.callId ? { id: p.callId } : {}),
                name: p.name,
                response: p.response,
              },
            });
          }
        }
        if (parts.length > 0) {
          intermediateContents.push({ role: 'user', parts });
        }
        continue;
      }

      if (msg.role === 'user') {
        const parts: GeminiPart[] = [];
        for (const p of msg.parts) {
          if (p.type === 'text') {
            parts.push({ text: p.text });
          } else if (p.type === 'image' || p.type === 'audio' || p.type === 'document') {
            parts.push({
              inlineData: {
                data: p.data,
                mimeType: p.mimeType,
              },
            });
          }
        }
        if (parts.length > 0) {
          intermediateContents.push({ role: 'user', parts });
        }
        continue;
      }
    }

    const normalizedContents: GeminiContent[] = [];
    for (const turn of intermediateContents) {
      const prev = normalizedContents[normalizedContents.length - 1];
      if (prev && prev.role === turn.role) {
        prev.parts.push(...turn.parts);
      } else {
        normalizedContents.push({
          role: turn.role,
          parts: [...turn.parts],
        });
      }
    }

    return {
      systemInstruction: systemInstruction.trim() || undefined,
      contents: normalizedContents,
    };
  }

  static parseGeminiCandidate(candidate: {
    content?: { parts?: Array<{ text?: string; functionCall?: { name?: string; args?: Record<string, unknown> } }> };
    finishReason?: string;
  }): {
    text: string | null;
    toolCalls: FunctionCallPart[];
  } {
    const parts = candidate.content?.parts || [];
    let text: string | null = null;
    const toolCalls: FunctionCallPart[] = [];

    for (const part of parts) {
      if (part.text) {
        text = text ? `${text}\n${part.text}` : part.text;
      }
      if (part.functionCall && part.functionCall.name) {
        toolCalls.push({
          type: 'function_call',
          name: part.functionCall.name,
          args: (part.functionCall.args as Record<string, unknown>) || {},
          thoughtSignature: (part as any).thoughtSignature || (part as any).thought_signature,
          id: (part.functionCall as any).id || (part as any).id,
        });
      }
    }

    return { text, toolCalls };
  }
}
