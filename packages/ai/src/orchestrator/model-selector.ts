/**
 * Model Selector & Complexity Router
 *
 * Routes requests across Gemini 4 Hydrogen (primary quality/cost workhorse)
 * and Gemini 3.5 Flash-Lite (high-throughput lightweight classification/routing),
 * automatically upgrading any legacy Gemini 1.5/2.x/3.x model identifiers.
 */

import type { ModelConfig } from '@platform/core';
import type { ThinkingLevel } from '../providers/ai-provider.interface.js';

export type TaskComplexity = 'fast' | 'standard' | 'complex';

export interface ResolvedModelRoute {
  provider: string;
  model: string;
  thinkingLevel: ThinkingLevel;
}

const LEGACY_GEMINI_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-2.5-flash',
  'models/gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-3.8-flash',
  'gemini-flash-latest',
  'gemini-pro-latest',
]);

export class ModelSelector {
  static normalizeGeminiModel(rawModel?: string): string {
    const primaryDefault = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
    if (!rawModel || rawModel.trim() === '') {
      return primaryDefault;
    }
    const clean = rawModel.trim();
    if (LEGACY_GEMINI_MODELS.has(clean)) {
      return primaryDefault;
    }
    return clean;
  }

  static resolve(
    config?: Partial<ModelConfig>,
    complexity: TaskComplexity = 'standard'
  ): ResolvedModelRoute {
    const provider = config?.provider || 'gemini';

    if (provider === 'gemini') {
      const fastModel = process.env.GEMINI_FAST_MODEL || 'gemini-3.5-flash-lite';
      const standardModel = this.normalizeGeminiModel(config?.model);

      if (complexity === 'fast') {
        return {
          provider: 'gemini',
          model: fastModel,
          thinkingLevel: 'minimal',
        };
      }

      if (complexity === 'complex') {
        const complexModel =
          standardModel === 'gemini-4-argon' || standardModel === 'gemini-4-carbon'
            ? standardModel
            : standardModel;
        return {
          provider: 'gemini',
          model: complexModel,
          thinkingLevel: 'high',
        };
      }

      return {
        provider: 'gemini',
        model: standardModel,
        thinkingLevel: (config?.thinkingLevel as ThinkingLevel | undefined) || 'low',
      };
    }

    return {
      provider,
      model: config?.model || process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
      thinkingLevel: (config?.thinkingLevel as ThinkingLevel | undefined) || 'low',
    };
  }
}
