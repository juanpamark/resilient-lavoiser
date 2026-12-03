import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import type { BusinessRole, CustomJwtPayload } from '@platform/core';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return { supabaseResponse, user: null, claims: null };
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options as CookieOptions)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let claims: CustomJwtPayload | null = null;
  if (user) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.access_token) {
      try {
        const payloadBase64 = sessionData.session.access_token.split('.')[1];
        if (payloadBase64) {
          const decodedJson = Buffer.from(payloadBase64, 'base64url').toString('utf-8');
          claims = JSON.parse(decodedJson) as CustomJwtPayload;
        }
      } catch {
        claims = null;
      }
    }

    // SECURITY: Never read user.user_metadata for authorization (it is client-editable).
    const appMeta = (user.app_metadata || {}) as Record<string, unknown>;
    let isPlatformAdmin =
      Boolean(claims?.is_platform_admin) || Boolean(appMeta.is_platform_admin);

    if (!isPlatformAdmin) {
      try {
        const { data: pa } = await supabase
          .from('platform_admins')
          .select('user_id')
          .eq('user_id', user.id)
          .maybeSingle();
        if (pa?.user_id) {
          isPlatformAdmin = true;
        }
      } catch {
        // Ignore network error
      }
    }

    let businessId =
      claims?.business_id ||
      (typeof appMeta.business_id === 'string' ? appMeta.business_id : undefined);
    let userRole: BusinessRole =
      claims?.user_role ||
      (typeof appMeta.user_role === 'string' ? (appMeta.user_role as BusinessRole) : isPlatformAdmin ? 'owner' : 'staff');

    if (!businessId) {
      try {
        const { data: member } = await supabase
          .from('memberships')
          .select('business_id, role')
          .eq('user_id', user.id)
          .eq('is_active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();

        if (member?.business_id) {
          businessId = member.business_id;
          userRole = member.role as BusinessRole;
        }
      } catch {
        // Ignore network error
      }
    }

    claims = {
      ...(claims || {}),
      sub: user.id,
      email: user.email,
      is_platform_admin: isPlatformAdmin,
      business_id: businessId,
      user_role: userRole,
    };
  }

  return { supabaseResponse, user, claims };
}
