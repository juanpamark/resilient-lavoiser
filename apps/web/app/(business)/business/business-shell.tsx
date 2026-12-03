'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  MessageSquare,
  ClipboardList,
  BookOpen,
  Bot,
  Star,
  Smartphone,
  BarChart3,
  LogOut,
  Menu,
  X,
  ArrowLeft,
  ExternalLink,
} from 'lucide-react';
import type { BusinessShellData } from '@/lib/actions/dashboard.actions';
import { getIndustryProfile } from '@/lib/industry-dictionary';
import { logout } from '@/app/(auth)/actions';
import { stopImpersonationAction } from '@/lib/actions/platform.actions';

interface BusinessShellProps {
  shell: BusinessShellData;
  children: React.ReactNode;
}

const PLAN_LABELS: Record<string, string> = {
  trial: 'Prueba gratuita',
  starter: 'Plan Starter',
  growth: 'Plan Growth',
  pro: 'Plan Pro',
  enterprise: 'Plan Enterprise',
};

export default function BusinessShell({ shell, children }: BusinessShellProps) {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const industryProfile = getIndustryProfile(shell.industry);
  const totalPendingOps = shell.pendingOrdersCount + shell.pendingAppointmentsCount;

  const usagePercentage = Math.min(
    100,
    shell.conversationsLimit > 0
      ? Math.round((shell.conversationsUsed / shell.conversationsLimit) * 100)
      : 0
  );

  // Full-height split-pane pages manage their own internal scroll containers
  const isSplitPaneRoute =
    pathname?.startsWith('/business/inbox') || pathname?.startsWith('/business/agent');

  const navItems = [
    {
      label: 'Resumen Operativo',
      href: '/business/dashboard',
      icon: LayoutDashboard,
    },
    {
      label: 'Bandeja en Vivo',
      href: '/business/inbox',
      icon: MessageSquare,
      badge:
        shell.waitingHandoffCount > 0 ? `${shell.waitingHandoffCount} Handoff` : undefined,
      badgeTone: 'amber' as const,
    },
    {
      label: industryProfile.operationsNavLabel,
      href: '/business/orders',
      icon: ClipboardList,
      badge: totalPendingOps > 0 ? String(totalPendingOps) : undefined,
      badgeTone: 'emerald' as const,
    },
    {
      label: industryProfile.catalogNavLabel,
      href: '/business/catalog',
      icon: BookOpen,
    },
    {
      label: 'Agente y Conocimiento',
      href: '/business/agent',
      icon: Bot,
    },
    {
      label: 'Reseñas y Reputación',
      href: '/business/reviews',
      icon: Star,
    },
    {
      label: 'Canales WhatsApp',
      href: '/business/channels',
      icon: Smartphone,
      badge: !shell.whatsappConnected ? 'Pendiente' : undefined,
      badgeTone: 'neutral' as const,
    },
    {
      label: 'Analítica',
      href: '/business/analytics',
      icon: BarChart3,
    },
  ];

  const userInitials = (shell.userEmail || 'US')
    .split('@')[0]!
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#FAF8F5] text-[#141413] antialiased">
      {/* Mobile Backdrop */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Dark Forest Sidebar */}
      <aside
        className={[
          'fixed lg:static inset-y-0 left-0 z-50 w-60 shrink-0 bg-[#0C1F17] text-[#E6E4DD] border-r border-white/[0.08] flex flex-col justify-between select-none transition-transform duration-150',
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        ].join(' ')}
      >
        <div className="p-3.5 space-y-3 overflow-y-auto">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-1.5">
            <Link href="/business/dashboard" className="flex items-center gap-2.5">
              <div className="h-6 w-6 rounded-md bg-[#10B981] text-[#0C1F17] flex items-center justify-center font-bold text-xs tracking-tight">
                A
              </div>
              <span className="font-semibold text-sm tracking-[-0.02em] text-white">
                agilizio
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              className="lg:hidden h-6 w-6 rounded flex items-center justify-center text-white/70 hover:text-white cursor-pointer"
              aria-label="Cerrar menú"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Active Tenant Status Card */}
          <div className="rounded-lg bg-white/[0.04] border border-white/[0.08] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-semibold text-white truncate"
                title={shell.businessName}
              >
                {shell.businessName}
              </span>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/[0.08] text-[#A7F3D0] shrink-0">
                {industryProfile.shortLabel}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[#E6E4DD]/80">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={[
                    'h-2 w-2 rounded-full',
                    shell.whatsappConnected ? 'bg-emerald-400' : 'bg-amber-400',
                  ].join(' ')}
                />
                <span
                  className={
                    shell.whatsappConnected
                      ? 'text-emerald-300 font-medium'
                      : 'text-amber-300 font-medium'
                  }
                >
                  {shell.whatsappConnected ? 'WhatsApp activo' : 'Canal sin conectar'}
                </span>
              </span>
              {shell.avgLatencyMs !== null && (
                <span className="font-mono metric-mono text-[10px] text-[#E6E4DD]/60">
                  {shell.avgLatencyMs}ms
                </span>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav className="space-y-0.5 pt-1" aria-label="Navegación del negocio">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                (item.href !== '/business/dashboard' && pathname?.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={[
                    'group relative flex items-center justify-between h-9 px-2.5 rounded-md text-[13px] transition-colors duration-150',
                    isActive
                      ? 'bg-white/[0.1] text-white font-medium'
                      : 'text-[#E6E4DD]/75 hover:text-white hover:bg-white/[0.05]',
                  ].join(' ')}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={[
                        'w-4 h-4 shrink-0',
                        isActive
                          ? 'text-emerald-400'
                          : 'text-[#E6E4DD]/55 group-hover:text-[#E6E4DD]/90',
                      ].join(' ')}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {item.badge && (
                    <span
                      className={[
                        'px-1.5 py-0.5 text-[10px] font-mono metric-mono rounded font-medium shrink-0',
                        item.badgeTone === 'amber'
                          ? 'bg-amber-500/20 text-amber-300'
                          : item.badgeTone === 'emerald'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/10 text-[#E6E4DD]/75',
                      ].join(' ')}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* Public Catalog Shortcut */}
            <div className="pt-2 mt-2 border-t border-white/[0.08]">
              <Link
                href={`/menu/${shell.businessSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between h-8 px-2.5 rounded-md text-xs text-[#E6E4DD]/65 hover:text-white hover:bg-white/[0.04] transition-colors"
              >
                <span className="truncate">{industryProfile.publicCatalogLabel}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
              </Link>
            </div>
          </nav>
        </div>

        {/* Footer: Monthly Quota + User + Logout */}
        <div className="p-3.5 space-y-3 border-t border-white/[0.08] bg-[#091711]">
          <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#E6E4DD]/75 font-medium">Conversaciones mes</span>
              <span className="font-mono metric-mono text-white font-semibold">
                {shell.conversationsUsed.toLocaleString('es-CO')} /{' '}
                {shell.conversationsLimit.toLocaleString('es-CO')}
              </span>
            </div>

            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className={[
                  'h-full rounded-full transition-all duration-300',
                  usagePercentage >= 90 ? 'bg-amber-400' : 'bg-emerald-400',
                ].join(' ')}
                style={{ width: `${usagePercentage}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] text-[#E6E4DD]/60">
              <span>{PLAN_LABELS[shell.planTier] || shell.planTier}</span>
              <span className="font-mono metric-mono">{usagePercentage}%</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-7 w-7 rounded-full bg-emerald-950 border border-emerald-500/40 flex items-center justify-center text-[11px] font-semibold text-emerald-300 shrink-0">
                {userInitials}
              </div>
              <div className="min-w-0">
                <p
                  className="text-xs font-medium text-white leading-none truncate"
                  title={shell.userEmail}
                >
                  {shell.userEmail}
                </p>
                <p className="text-[10px] text-[#E6E4DD]/55 mt-0.5 capitalize truncate">
                  {shell.isPlatformAdmin ? 'Superadmin' : shell.role}
                </p>
              </div>
            </div>

            <form action={logout}>
              <button
                type="submit"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="h-7 w-7 rounded-md flex items-center justify-center text-[#E6E4DD]/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Mobile Top Bar */}
        <div className="lg:hidden h-12 bg-[#0C1F17] text-white px-4 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="h-8 w-8 rounded-md bg-white/10 flex items-center justify-center text-white cursor-pointer"
              aria-label="Abrir menú"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="font-semibold text-sm tracking-tight truncate">
              {shell.businessName}
            </span>
          </div>
          <span className="text-[11px] text-[#A7F3D0]">
            {industryProfile.shortLabel}
          </span>
        </div>

        {/* Superadmin Impersonation / Agency Switch Bar */}
        {shell.isPlatformAdmin && (
          <div className="h-9 shrink-0 bg-[#0F291E] text-[#FAF8F5] px-4 flex items-center justify-between text-xs border-b border-white/10">
            <span className="truncate">
              Vista de agencia · Administrando <strong>{shell.businessName}</strong>
            </span>
            <form action={stopImpersonationAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                Volver al panel de agencia
              </button>
            </form>
          </div>
        )}

        {/* Real Trial Notice (only rendered when tenant is actually on trial plan) */}
        {shell.planTier === 'trial' && shell.trialDaysLeft !== null && (
          <header className="h-9 shrink-0 bg-[#F3F1EC] border-b border-[#E8E6DF] px-4 flex items-center justify-between text-xs">
            <span className="text-[#141413]">
              Periodo de prueba activo ·{' '}
              <strong className="font-mono metric-mono">
                {shell.trialDaysLeft} días restantes
              </strong>
            </span>
            <Link
              href="/business/channels"
              className="text-xs font-medium text-[#0F291E] hover:underline"
            >
              Configurar operación
            </Link>
          </header>
        )}

        <main
          className={[
            'flex-1 min-h-0',
            isSplitPaneRoute ? 'overflow-hidden' : 'overflow-y-auto',
          ].join(' ')}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
