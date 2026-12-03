'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '../../lib/supabase/server';
import { createAdminClient } from '../../lib/supabase/admin';
import { IMPERSONATE_BUSINESS_COOKIE } from '../../lib/supabase/auth-context';
import { getIndustryProfile } from '../../lib/industry-dictionary';
import {
  DEFAULT_AGENT_NAME,
  type CustomJwtPayload,
  type IndustryType,
} from '@platform/core';

const VALID_INDUSTRIES = new Set<IndustryType>([
  'food_and_beverage',
  'health_and_wellness',
  'retail_and_ecommerce',
  'professional_services',
  'general',
]);

function slugifyBusinessName(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `negocio-${Date.now().toString(36)}`;
}

export async function login(formData: FormData) {
  const email = (formData.get('email') as string | null)?.trim() || '';
  const password = (formData.get('password') as string | null) || '';
  const redirectTo = ((formData.get('redirect') as string | null) || '').trim();

  if (!email || !password) {
    redirect('/login?error=missing_credentials');
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session || !data.user) {
    redirect(`/login?error=${encodeURIComponent(error?.message || 'invalid_credentials')}`);
  }

  let destination = '/business/dashboard';
  let isPlatformAdmin = Boolean(
    (data.user.app_metadata as Record<string, unknown> | undefined)?.is_platform_admin
  );
  let businessId =
    typeof (data.user.app_metadata as Record<string, unknown> | undefined)?.business_id === 'string'
      ? ((data.user.app_metadata as Record<string, unknown>).business_id as string)
      : undefined;

  try {
    const payloadBase64 = data.session.access_token.split('.')[1];
    if (payloadBase64) {
      const decodedJson = Buffer.from(payloadBase64, 'base64url').toString('utf-8');
      const claims = JSON.parse(decodedJson) as CustomJwtPayload;
      if (claims.is_platform_admin) {
        isPlatformAdmin = true;
      }
      if (claims.business_id) {
        businessId = claims.business_id;
      }
    }

    if (!isPlatformAdmin) {
      const { data: pa } = await supabase
        .from('platform_admins')
        .select('user_id')
        .eq('user_id', data.user.id)
        .maybeSingle();
      if (pa?.user_id) {
        isPlatformAdmin = true;
      }
    }

    if (!businessId) {
      const { data: member } = await supabase
        .from('memberships')
        .select('business_id')
        .eq('user_id', data.user.id)
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();

      if (member?.business_id) {
        businessId = member.business_id;
      }
    }

    if (isPlatformAdmin) {
      destination = '/platform/dashboard';
    } else if (businessId) {
      destination = '/business/dashboard';
    } else {
      await supabase.auth.signOut();
      redirect('/login?error=no_active_business');
    }
  } catch {
    if (isPlatformAdmin) {
      destination = '/platform/dashboard';
    }
  }

  // Prevent open-redirect (e.g. "//evil.com")
  if (redirectTo.startsWith('/') && !redirectTo.startsWith('//')) {
    if (redirectTo.startsWith('/platform') && !isPlatformAdmin) {
      destination = '/business/dashboard';
    } else {
      destination = redirectTo;
    }
  }

  redirect(destination);
}

export async function logout() {
  const supabase = await createClient();
  const cookieStore = await cookies();
  cookieStore.delete(IMPERSONATE_BUSINESS_COOKIE);
  await supabase.auth.signOut();
  redirect('/login');
}

export async function signupBusiness(formData: FormData) {
  const businessName = ((formData.get('businessName') as string | null) || '').trim();
  const rawIndustry = ((formData.get('industry') as string | null) || '').trim() as IndustryType;
  const requestedPlan = ((formData.get('plan') as string | null) || '').trim();
  const email = ((formData.get('email') as string | null) || '').trim().toLowerCase();
  const password = (formData.get('password') as string | null) || '';

  const industry: IndustryType = VALID_INDUSTRIES.has(rawIndustry)
    ? rawIndustry
    : 'food_and_beverage';

  const querySuffix = `&industry=${encodeURIComponent(industry)}${
    requestedPlan ? `&plan=${encodeURIComponent(requestedPlan)}` : ''
  }`;

  if (!businessName || !email || !password) {
    redirect(`/signup?error=missing_fields${querySuffix}`);
  }

  if (password.length < 8) {
    redirect(`/signup?error=weak_password${querySuffix}`);
  }

  const admin = createAdminClient();

  const baseSlug = slugifyBusinessName(businessName);
  const { data: existingSlug } = await admin
    .from('businesses')
    .select('id')
    .eq('slug', baseSlug)
    .maybeSingle();

  const finalSlug = existingSlug
    ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
    : baseSlug;

  const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  // 1. Create Business row (14-day self-serve trial)
  const { data: createdBiz, error: bizErr } = await admin
    .from('businesses')
    .insert({
      name: businessName,
      slug: finalSlug,
      industry,
      plan_tier: 'trial',
      trial_ends_at: trialEndsAt,
      status: 'active',
      timezone: 'America/Bogota',
      location: { country: 'Colombia' },
      monthly_conversation_limit: 500,
      monthly_token_limit: 500_000,
      onboarding_completed: false,
    })
    .select('id, slug')
    .single();

  if (bizErr || !createdBiz) {
    redirect(
      `/signup?error=${encodeURIComponent(bizErr?.message || 'business_creation_failed')}${querySuffix}`
    );
  }

  // 2. Create Auth user with signed app_metadata (never user_metadata)
  const { data: createdUser, error: authErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: {
      business_id: createdBiz.id,
      user_role: 'owner',
      is_platform_admin: false,
    },
  });

  if (authErr || !createdUser?.user?.id) {
    // Rollback orphan business row cleanly
    await admin.from('businesses').delete().eq('id', createdBiz.id);
    const isDuplicate = authErr?.message?.toLowerCase().includes('already');
    redirect(
      `/signup?error=${isDuplicate ? 'email_exists' : encodeURIComponent(authErr?.message || 'signup_failed')}${querySuffix}`
    );
  }

  const ownerUserId = createdUser.user.id;

  // 3. Create owner membership
  const { error: memberErr } = await admin.from('memberships').insert({
    user_id: ownerUserId,
    business_id: createdBiz.id,
    role: 'owner',
    is_active: true,
  });

  if (memberErr) {
    await admin.auth.admin.deleteUser(ownerUserId);
    await admin.from('businesses').delete().eq('id', createdBiz.id);
    redirect(`/signup?error=membership_failed${querySuffix}`);
  }

  // 4. Provision default AI Agent + Gemini 4 Hydrogen config tailored to selected vertical
  const profile = getIndustryProfile(industry);
  const { data: agent } = await admin
    .from('agents')
    .insert({
      business_id: createdBiz.id,
      name: `${DEFAULT_AGENT_NAME} · ${businessName}`,
      status: 'active',
    })
    .select('id')
    .single();

  if (agent?.id) {
    await admin.from('agent_configs').insert({
      agent_id: agent.id,
      version: 1,
      industry,
      system_instructions: profile.defaultSystemInstructions(businessName),
      personality: {
        tone: profile.defaultTone,
        language: 'es-CO',
      },
      business_context: {
        overview: '',
        faq: [],
        few_shots: [],
      },
      policies: {},
      enabled_tools: [
        'get_business_information',
        'search_products',
        'get_product_details',
        'calculate_order',
        'create_order',
        'check_availability',
        'book_appointment',
        'search_knowledge',
        'transfer_to_human',
      ],
      model_config: {
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        thinkingLevel: 'low',
        maxOutputTokens: 32768,
      },
      out_of_hours_behavior: 'bot_responds',
      human_handoff_trigger: 'Solicitud explícita de asesor humano',
      is_active: true,
    });
  }

  // 5. Record self-signup event in audit logs
  await admin.from('audit_logs').insert({
    business_id: createdBiz.id,
    user_id: ownerUserId,
    action: 'TENANT_SELF_SIGNUP',
    resource_type: 'businesses',
    resource_id: createdBiz.id,
    details: {
      industry,
      requested_plan: requestedPlan || 'trial',
      slug: createdBiz.slug,
    },
  });

  // 6. Establish authenticated SSR session immediately and enter the panel
  const supabase = await createClient();
  const { error: signInErr } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInErr) {
    redirect('/login?error=account_created_please_login');
  }

  redirect('/business/dashboard');
}
