import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Building2,
  LayoutDashboard,
  Cpu,
  LineChart,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { requirePlatformAdmin } from '@/lib/supabase/auth-context';
import { logout } from '@/app/(auth)/actions';

export const dynamic = 'force-dynamic';

export default async function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let adminEmail = '';
  try {
    const auth = await requirePlatformAdmin();
    adminEmail = auth.email;
  } catch {
    redirect('/login');
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#FAF8F5] text-[#141413]">
      <aside className="w-60 shrink-0 bg-[#0C1F17] text-[#E6E4DD] border-r border-white/[0.08] flex flex-col justify-between">
        <div className="p-3.5 space-y-4">
          <div className="flex items-center gap-2.5 px-1.5">
            <div className="h-7 w-7 rounded-md bg-[#10B981] text-[#0C1F17] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <p className="font-semibold text-sm text-white leading-none">
                agilizio
              </p>
              <p className="text-[11px] text-[#A7F3D0]/80 mt-0.5">
                Consola de Agencia
              </p>
            </div>
          </div>

          <nav className="space-y-0.5" aria-label="Navegación de agencia">
            <Link
              href="/platform/dashboard"
              className="flex items-center gap-2.5 h-9 px-2.5 rounded-md text-[13px] text-[#E6E4DD]/80 hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <LayoutDashboard className="w-4 h-4 text-emerald-400" />
              Resumen Global
            </Link>
            <Link
              href="/platform/businesses"
              className="flex items-center gap-2.5 h-9 px-2.5 rounded-md text-[13px] text-[#E6E4DD]/80 hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <Building2 className="w-4 h-4 text-emerald-400" />
              Negocios (Tenants)
            </Link>
            <Link
              href="/platform/usage"
              className="flex items-center gap-2.5 h-9 px-2.5 rounded-md text-[13px] text-[#E6E4DD]/80 hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <Cpu className="w-4 h-4 text-emerald-400" />
              Consumo IA y Tokens
            </Link>
            <Link
              href="/platform/analytics"
              className="flex items-center gap-2.5 h-9 px-2.5 rounded-md text-[13px] text-[#E6E4DD]/80 hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <LineChart className="w-4 h-4 text-emerald-400" />
              Métricas por Vertical
            </Link>
          </nav>
        </div>

        <div className="p-3.5 border-t border-white/[0.08] bg-[#091711] space-y-2.5">
          <div className="px-1">
            <p className="text-xs font-medium text-white truncate">{adminEmail}</p>
            <p className="text-[10px] text-[#A7F3D0]/70">Superadmin Agencia</p>
          </div>

          <form action={logout}>
            <button
              type="submit"
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-[#E6E4DD]/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <main className="flex-1 min-w-0 overflow-y-auto">{children}</main>
    </div>
  );
}
