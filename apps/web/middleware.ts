import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from './lib/supabase/middleware';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const { supabaseResponse, user, claims } = await updateSession(request);

  const isPlatformRoute = pathname.startsWith('/platform');
  const isAdminRoute = pathname.startsWith('/admin');
  const isBusinessRoute = pathname.startsWith('/business');
  const isAuthRoute =
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/register');

  // Strictly trust verified claims / app_metadata / DB checks resolved in updateSession (NEVER user_metadata)
  const appMeta = (user?.app_metadata || {}) as Record<string, unknown>;
  const isPlatformAdmin =
    Boolean(claims?.is_platform_admin) || Boolean(appMeta.is_platform_admin);

  const hasBusiness =
    Boolean(claims?.business_id) ||
    Boolean(appMeta.business_id) ||
    isPlatformAdmin;

  // 1. Strict Unauthenticated Redirection for Protected Routes
  if (!user && (isBusinessRoute || isPlatformRoute || isAdminRoute)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/login';
    redirectUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // 2. Admin Route Alias (/admin/* -> /platform/*)
  if (isAdminRoute && user) {
    const redirectUrl = request.nextUrl.clone();
    if (isPlatformAdmin) {
      redirectUrl.pathname = '/platform/dashboard';
    } else if (hasBusiness) {
      redirectUrl.pathname = '/business/dashboard';
    } else {
      redirectUrl.pathname = '/login';
      redirectUrl.searchParams.set('error', 'unauthorized_platform_admin');
    }
    return NextResponse.redirect(redirectUrl);
  }

  // 3. Platform Admin Route Protection (/platform/*)
  if (isPlatformRoute && user && !isPlatformAdmin) {
    const redirectUrl = request.nextUrl.clone();
    if (hasBusiness) {
      redirectUrl.pathname = '/business/dashboard';
    } else {
      redirectUrl.pathname = '/login';
      redirectUrl.searchParams.set('error', 'unauthorized_platform_admin');
    }
    return NextResponse.redirect(redirectUrl);
  }

  // 4. Business Tenant Route Protection (/business/*)
  if (isBusinessRoute && user && !hasBusiness) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/login';
    redirectUrl.searchParams.set('error', 'no_active_business');
    return NextResponse.redirect(redirectUrl);
  }

  // 5. Authenticated Users Visiting Auth Routes (/login)
  if (isAuthRoute && user) {
    const redirectUrl = request.nextUrl.clone();
    if (isPlatformAdmin) {
      redirectUrl.pathname = '/platform/dashboard';
      return NextResponse.redirect(redirectUrl);
    }
    if (hasBusiness) {
      redirectUrl.pathname = '/business/dashboard';
      return NextResponse.redirect(redirectUrl);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/business/:path*',
    '/platform/:path*',
    '/admin/:path*',
    '/login',
    '/signup',
  ],
};
