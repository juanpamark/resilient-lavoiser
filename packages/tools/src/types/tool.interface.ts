import { z } from 'zod';

export interface ToolExecutionContext {
  businessId: string;
  conversationId: string;
  customerId?: string;
  channelType?: string;
  /** Supabase admin/tenant client injected by server runtime */
  dbClient?: unknown;
  /** When true (e.g. Simulator), read from real DB but skip mutating orders/appointments/conversations */
  dryRun?: boolean;
  /** Semantic query embedder (`gemini-embedding-2` 768d) injected by AIOrchestrator */
  embedQuery?: (query: string) => Promise<number[]>;
}

export interface ToolExecutionResult<T = unknown> {
  success: boolean;
  result?: T;
  error?: string;
  durationMs: number;
}

export interface ToolDefinition<TArgs = any, TResult = any> {
  name: string;
  description: string;
  schema: z.ZodType<TArgs, any, any>;
  execute: (args: TArgs, context: ToolExecutionContext) => Promise<TResult>;
  category?: 'business' | 'catalog' | 'order' | 'support' | 'appointment' | 'knowledge';
}
