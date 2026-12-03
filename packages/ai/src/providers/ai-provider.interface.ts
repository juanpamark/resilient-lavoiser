/**
 * Canonical, vendor-agnostic interfaces for AI Providers
 * Supports text, multimodal inputs (audio/image/document), thinking signatures,
 * stateful Interactions API chaining, and hybrid RAG embeddings.
 */

export type CanonicalRole = 'system' | 'user' | 'assistant' | 'tool_result';

export interface TextPart {
  type: 'text';
  text: string;
}

export interface ImagePart {
  type: 'image';
  /** Base64-encoded image bytes */
  data: string;
  mimeType: string;
}

export interface AudioPart {
  type: 'audio';
  /** Base64-encoded audio bytes (e.g. WhatsApp voice note audio/ogg) */
  data: string;
  mimeType: string;
}

export interface DocumentPart {
  type: 'document';
  /** Base64-encoded document bytes (e.g. application/pdf) */
  data: string;
  mimeType: string;
}

export interface ThoughtPart {
  type: 'thought';
  signature?: string;
  summary?: string;
}

export interface FunctionCallPart {
  type: 'function_call';
  id?: string;
  name: string;
  args: Record<string, unknown>;
  thoughtSignature?: string;
}

export interface FunctionResponsePart {
  type: 'function_response';
  callId?: string;
  name: string;
  response: Record<string, unknown>;
  isError?: boolean;
}

export type MediaPart = ImagePart | AudioPart | DocumentPart;

export type CanonicalPart =
  | TextPart
  | ImagePart
  | AudioPart
  | DocumentPart
  | ThoughtPart
  | FunctionCallPart
  | FunctionResponsePart;

export interface CanonicalMessage {
  role: CanonicalRole;
  parts: CanonicalPart[];
}

export interface ToolDeclaration {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema
}

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';

export interface GenerationConfig {
  thinkingLevel?: ThinkingLevel;
  maxOutputTokens?: number;
  /** @deprecated Ignored by Gemini 3/4 Interactions API models */
  temperature?: number;
  /** @deprecated Ignored by Gemini 3/4 Interactions API models */
  topP?: number;
}

export interface GenerateRequest {
  model: string;
  systemInstruction?: string;
  messages: CanonicalMessage[];
  /**
   * Optional delta turns when chaining with `previousInteractionId`
   * (e.g. delivering `tool_result` turns inside a function-calling loop).
   */
  latestTurnOnly?: CanonicalMessage[];
  previousInteractionId?: string;
  tools?: ToolDeclaration[];
  config?: GenerationConfig;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  thoughtTokens?: number;
  cachedTokens?: number;
  totalTokens: number;
}

export type FinishReason = 'STOP' | 'MAX_TOKENS' | 'SAFETY' | 'TOOL_CALLS' | 'OTHER';

export interface GenerateResponse {
  text: string | null;
  toolCalls?: FunctionCallPart[];
  thoughts?: ThoughtPart[];
  interactionId?: string;
  usage: TokenUsage;
  modelUsed: string;
  finishReason: FinishReason;
}

export interface StreamChunk {
  type: 'text' | 'tool_call' | 'usage';
  textDelta?: string;
  toolCallDelta?: FunctionCallPart;
  usage?: TokenUsage;
}

export interface AIProvider {
  readonly name: string;
  generate(request: GenerateRequest): Promise<GenerateResponse>;
  generateStream?(request: GenerateRequest): AsyncIterable<StreamChunk>;
  embedQuery?(query: string): Promise<number[]>;
  embedDocument?(title: string, content: string): Promise<number[]>;
}
