/**
 * Gemini AI Provider implementation using official @google/genai SDK (v3.6+)
 *
 * Uses the GA Interactions API (`client.interactions.create`) for Gemini 4 Hydrogen
 * and Gemini 3.5 Flash-Lite, and `gemini-embedding-2` (768-dim) for Hybrid RAG.
 */

import { GoogleGenAI } from '@google/genai';
import type {
  AIProvider,
  GenerateRequest,
  GenerateResponse,
  ThinkingLevel,
} from '../ai-provider.interface.js';
import { GeminiTurnAdapter } from './gemini-turn-adapter.js';
import { ModelSelector } from '../../orchestrator/model-selector.js';

export interface GeminiProviderOptions {
  apiKey?: string;
  defaultModel?: string;
  embeddingModel?: string;
}

export class GeminiProvider implements AIProvider {
  readonly name = 'gemini';
  private client: GoogleGenAI;
  private defaultModel: string;
  private embeddingModel: string;

  constructor(options: GeminiProviderOptions = {}) {
    const apiKey = options.apiKey || process.env.GEMINI_API_KEY || '';
    this.client = new GoogleGenAI({ apiKey });
    this.defaultModel = ModelSelector.normalizeGeminiModel(
      options.defaultModel || process.env.GEMINI_MODEL || 'gemini-4-hydrogen'
    );
    this.embeddingModel = options.embeddingModel || 'gemini-embedding-2';
  }

  private clampThinkingLevel(model: string, requested?: ThinkingLevel): ThinkingLevel {
    const level: ThinkingLevel = requested || 'low';
    // Gemini 4 models support 'low' | 'medium' | 'high' | 'xhigh' (not 'minimal')
    if (model.startsWith('gemini-4-') && level === 'minimal') {
      return 'low';
    }
    // Gemini 3.5 Flash-Lite supports 'minimal' | 'low' | 'medium' | 'high' (not 'xhigh')
    if (model.startsWith('gemini-3.5-flash-lite') && level === 'xhigh') {
      return 'high';
    }
    return level;
  }

  async generate(request: GenerateRequest): Promise<GenerateResponse> {
    const primaryModel = ModelSelector.normalizeGeminiModel(request.model || this.defaultModel);
    const fastFallback = process.env.GEMINI_FAST_MODEL || 'gemini-3.5-flash-lite';

    // 1. Adapt full message history and optional delta turn for stateful chaining
    const fullAdapted = GeminiTurnAdapter.toInteractionInput(
      request.messages,
      request.systemInstruction
    );
    const deltaAdapted =
      request.previousInteractionId && request.latestTurnOnly && request.latestTurnOnly.length > 0
        ? GeminiTurnAdapter.toInteractionInput(request.latestTurnOnly)
        : null;

    // 2. Prepare Interactions API function declarations (`type: 'function'`)
    const interactionTools =
      request.tools && request.tools.length > 0
        ? request.tools.map(t => ({
            type: 'function' as const,
            name: t.name,
            description: t.description,
            parameters: t.parameters,
          }))
        : undefined;

    // Ensure max_output_tokens is generous enough for thinking + tool calls + response
    const requestedMaxTokens = request.config?.maxOutputTokens ?? 32768;
    const effectiveMaxTokens = requestedMaxTokens < 4096 ? 32768 : requestedMaxTokens;

    const candidateModels = Array.from(new Set([primaryModel, fastFallback]));
    let interactionResponse: any = null;
    let actualModelUsed = primaryModel;
    let lastError: unknown = null;

    for (let idx = 0; idx < candidateModels.length; idx++) {
      const candidateModel = candidateModels[idx]!;
      const canUsePreviousId = idx === 0 && Boolean(request.previousInteractionId);
      const inputSteps =
        canUsePreviousId && deltaAdapted && deltaAdapted.steps.length > 0
          ? deltaAdapted.steps
          : fullAdapted.steps;

      const thinkingLevel = this.clampThinkingLevel(
        candidateModel,
        request.config?.thinkingLevel
      );

      try {
        interactionResponse = await this.client.interactions.create({
          model: candidateModel as any,
          input: inputSteps as any,
          ...(canUsePreviousId
            ? { previous_interaction_id: request.previousInteractionId }
            : {}),
          ...(fullAdapted.systemInstruction
            ? { system_instruction: fullAdapted.systemInstruction }
            : {}),
          ...(interactionTools ? { tools: interactionTools as any } : {}),
          generation_config: {
            thinking_level: thinkingLevel as any,
            max_output_tokens: effectiveMaxTokens,
          },
        });
        actualModelUsed = candidateModel;
        break;
      } catch (err: any) {
        lastError = err;
        const errStr = String(err?.message || '');
        const isRecoverableError =
          err?.status === 503 ||
          err?.code === 503 ||
          err?.status === 429 ||
          err?.code === 429 ||
          err?.status === 404 ||
          err?.code === 404 ||
          errStr.includes('high demand') ||
          errStr.includes('UNAVAILABLE') ||
          errStr.includes('RESOURCE_EXHAUSTED') ||
          errStr.includes('quota') ||
          errStr.includes('Quota exceeded') ||
          errStr.includes('not found') ||
          errStr.includes('no longer available');

        if (!isRecoverableError || idx === candidateModels.length - 1) {
          throw err;
        }
        console.warn(
          `[GeminiProvider]: Model ${candidateModel} unavailable (${err?.status || err?.code || 'transient'}). Falling back to ${candidateModels[idx + 1]}...`
        );
      }
    }

    if (!interactionResponse) {
      throw lastError ?? new Error('Gemini interaction returned empty response');
    }

    const parsed = GeminiTurnAdapter.parseInteraction(interactionResponse);

    return {
      text: parsed.text,
      toolCalls: parsed.toolCalls.length > 0 ? parsed.toolCalls : undefined,
      thoughts: parsed.thoughts.length > 0 ? parsed.thoughts : undefined,
      interactionId: parsed.interactionId,
      usage: parsed.usage,
      modelUsed: actualModelUsed,
      finishReason: parsed.finishReason,
    };
  }

  /**
   * Generates a 768-dimensional semantic query embedding using `gemini-embedding-2`
   * formatted with the official retrieval query prefix.
   */
  async embedQuery(query: string): Promise<number[]> {
    const formatted = `task: search result | query: ${query.trim()}`;
    const res = await this.client.models.embedContent({
      model: this.embeddingModel,
      contents: [formatted],
      config: {
        outputDimensionality: 768,
      },
    });
    const values = res.embeddings?.[0]?.values;
    if (!values || values.length === 0) {
      throw new Error('Failed to generate query embedding from gemini-embedding-2');
    }
    return values;
  }

  /**
   * Generates a 768-dimensional document chunk embedding using `gemini-embedding-2`
   * formatted with the official document title/text prefix.
   */
  async embedDocument(title: string, content: string): Promise<number[]> {
    const cleanTitle = title?.trim() || 'none';
    const formatted = `title: ${cleanTitle} | text: ${content.trim()}`;
    const res = await this.client.models.embedContent({
      model: this.embeddingModel,
      contents: [formatted],
      config: {
        outputDimensionality: 768,
      },
    });
    const values = res.embeddings?.[0]?.values;
    if (!values || values.length === 0) {
      throw new Error('Failed to generate document embedding from gemini-embedding-2');
    }
    return values;
  }
}
