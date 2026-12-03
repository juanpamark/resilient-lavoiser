/**
 * AI Agent definitions
 */

export const DEFAULT_AGENT_NAME = 'agilizio';

export type IndustryType =
  | 'food_and_beverage'
  | 'health_and_wellness'
  | 'retail_and_ecommerce'
  | 'professional_services'
  | 'general';

export type AgentStatus = 'active' | 'inactive' | 'training';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';

export interface ModelConfig {
  provider: 'gemini' | 'openai' | 'anthropic';
  model: string;
  thinkingLevel?: ThinkingLevel;
  temperature?: number;
  maxOutputTokens?: number;
  topP?: number;
}

export interface AgentFaqItem {
  question?: string;
  answer?: string;
  q?: string;
  a?: string;
}

export interface AgentConfig {
  id: string;
  agent_id: string;
  version: number;
  industry?: IndustryType;

  // Modular prompt sections
  system_instructions: string;
  personality: {
    tone: string;
    language: string;
  };
  business_context: {
    overview?: string;
    faq?: AgentFaqItem[];
    few_shots?: Array<{ user: string; assistant: string }>;
  };
  policies: {
    return_policy?: string;
    cancellation_policy?: string;
    special_notes?: string;
    delivery_window?: string;
    delivery_fee?: number;
    minimum_order?: number;
  };

  few_shot_examples?: Array<{ user: string; assistant: string }>;

  // Behavioral and tool controls
  enabled_tools: string[];
  model_config: ModelConfig;
  out_of_hours_behavior: 'auto_reply' | 'bot_responds' | 'silent';
  human_handoff_trigger: string;

  is_active: boolean;
  created_at: string;
}

export interface Agent {
  id: string;
  business_id: string;
  name: string;
  status: AgentStatus;
  current_config?: AgentConfig;
  created_at: string;
  updated_at: string;
}
