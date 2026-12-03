import { describe, it, expect } from 'vitest';
import { GeminiTurnAdapter } from '../providers/gemini/gemini-turn-adapter.js';
import { ModelSelector } from '../orchestrator/model-selector.js';
import type { CanonicalMessage } from '../providers/ai-provider.interface.js';

describe('GeminiTurnAdapter & ModelSelector (Gemini 4 Interactions API)', () => {
  it('should normalize legacy Gemini models to gemini-4-hydrogen and fast tasks to gemini-3.5-flash-lite', () => {
    const prevEnv = process.env.GEMINI_MODEL;
    delete process.env.GEMINI_MODEL;

    const standardRoute = ModelSelector.resolve({ provider: 'gemini', model: 'gemini-2.5-flash' }, 'standard');
    expect(standardRoute.model).toBe('gemini-4-hydrogen');
    expect(standardRoute.thinkingLevel).toBe('low');

    const fastRoute = ModelSelector.resolve({ provider: 'gemini' }, 'fast');
    expect(fastRoute.model).toBe('gemini-3.5-flash-lite');
    expect(fastRoute.thinkingLevel).toBe('minimal');

    const complexRoute = ModelSelector.resolve({ provider: 'gemini' }, 'complex');
    expect(complexRoute.model).toBe('gemini-4-hydrogen');
    expect(complexRoute.thinkingLevel).toBe('high');

    if (prevEnv) process.env.GEMINI_MODEL = prevEnv;
  });

  it('should convert multimodal CanonicalMessages (audio/image), thoughts, and tool calls into Interactions API steps', () => {
    const messages: CanonicalMessage[] = [
      {
        role: 'system',
        parts: [{ type: 'text', text: 'Eres el agente oficial.' }],
      },
      {
        role: 'user',
        parts: [
          { type: 'audio', data: 'UklGRg==', mimeType: 'audio/ogg' },
          { type: 'text', text: '¿Tienen churrasco disponible?' },
        ],
      },
      {
        role: 'assistant',
        parts: [
          { type: 'thought', signature: 'sig-abc-123', summary: 'Consultar catálogo.' },
          {
            type: 'function_call',
            id: 'call_99',
            name: 'search_products',
            args: { query: 'churrasco' },
            thoughtSignature: 'sig-abc-123',
          },
        ],
      },
      {
        role: 'tool_result',
        parts: [
          {
            type: 'function_response',
            callId: 'call_99',
            name: 'search_products',
            response: { products: [{ name: 'Churrasco', price: 48000 }] },
          },
        ],
      },
    ];

    const adapted = GeminiTurnAdapter.toInteractionInput(messages);

    expect(adapted.systemInstruction).toBe('Eres el agente oficial.');
    expect(adapted.steps).toHaveLength(4);
    expect(adapted.steps[0]).toEqual({
      type: 'user_input',
      content: [
        { type: 'audio', data: 'UklGRg==', mime_type: 'audio/ogg' },
        { type: 'text', text: '¿Tienen churrasco disponible?' },
      ],
    });
    expect(adapted.steps[1]).toMatchObject({
      type: 'thought',
      signature: 'sig-abc-123',
    });
    expect(adapted.steps[2]).toEqual({
      type: 'function_call',
      id: 'call_99',
      name: 'search_products',
      arguments: { query: 'churrasco' },
    });
    expect(adapted.steps[3]).toEqual({
      type: 'function_result',
      call_id: 'call_99',
      name: 'search_products',
      result: [
        {
          type: 'text',
          text: JSON.stringify({ products: [{ name: 'Churrasco', price: 48000 }] }),
        },
      ],
    });
  });

  it('should parse Interactions API response steps, thought signatures, and token usage', () => {
    const parsed = GeminiTurnAdapter.parseInteraction({
      id: 'inter_01HXYZ',
      status: 'requires_action',
      steps: [
        {
          type: 'thought',
          signature: 'sig-xyz-789',
          summary: [{ type: 'text', text: 'Verificando menú...' }],
        },
        {
          type: 'function_call',
          id: 'call_01',
          name: 'search_products',
          arguments: { query: 'limonada' },
        },
      ],
      usage: {
        total_input_tokens: 420,
        total_output_tokens: 35,
        total_thought_tokens: 45,
        total_cached_tokens: 300,
        total_tokens: 500,
      },
    });

    expect(parsed.interactionId).toBe('inter_01HXYZ');
    expect(parsed.finishReason).toBe('TOOL_CALLS');
    expect(parsed.thoughts).toHaveLength(1);
    expect(parsed.thoughts[0]?.signature).toBe('sig-xyz-789');
    expect(parsed.toolCalls).toHaveLength(1);
    expect(parsed.toolCalls[0]?.id).toBe('call_01');
    expect(parsed.toolCalls[0]?.thoughtSignature).toBe('sig-xyz-789');
    expect(parsed.usage).toEqual({
      inputTokens: 420,
      outputTokens: 35,
      thoughtTokens: 45,
      cachedTokens: 300,
      totalTokens: 500,
    });
  });

  it('should preserve legacy adapt() behavior for alternating user/model turns', () => {
    const canonicalMessages: CanonicalMessage[] = [
      {
        role: 'system',
        parts: [{ type: 'text', text: 'Eres un asistente amable.' }],
      },
      {
        role: 'user',
        parts: [{ type: 'text', text: 'Hola' }],
      },
      {
        role: 'assistant',
        parts: [{ type: 'text', text: '¡Hola! ¿En qué puedo ayudarte?' }],
      },
    ];

    const result = GeminiTurnAdapter.adapt(canonicalMessages);
    expect(result.systemInstruction).toBe('Eres un asistente amable.');
    expect(result.contents).toHaveLength(2);
    expect(result.contents[0]?.role).toBe('user');
    expect(result.contents[1]?.role).toBe('model');
  });
});
