/**
 * Business (Tenant) definitions
 */

import type { IndustryType } from './agent.js';

export type BusinessStatus = 'active' | 'suspended' | 'trial' | 'archived';

export type PlanTier = 'trial' | 'starter' | 'growth' | 'pro' | 'enterprise';

export interface BusinessHours {
  timezone: string;
  days: {
    [day in 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday']?: {
      open: string; // "09:00"
      close: string; // "18:00"
      closed: boolean;
    };
  };
}

export interface BusinessLocation {
  address?: string;
  city?: string;
  country?: string;
  phone?: string;
  latitude?: number;
  longitude?: number;
}

export interface Business {
  id: string;
  slug?: string;
  name: string;
  description: string | null;
  industry?: IndustryType;
  status: BusinessStatus;
  plan_tier?: PlanTier;
  trial_ends_at?: string | null;
  monthly_conversation_limit?: number;
  monthly_token_limit?: number;
  onboarding_completed?: boolean;
  timezone: string;
  business_hours: BusinessHours | null;
  location: BusinessLocation | null;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Membership {
  id: string;
  user_id: string;
  business_id: string;
  role: 'owner' | 'admin' | 'staff';
  is_active: boolean;
  created_at: string;
}
