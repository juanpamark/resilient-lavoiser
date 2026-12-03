import React from 'react';
import Link from 'next/link';
import { login } from '../actions';
import { ShieldCheck, ArrowLeft, AlertCircle } from 'lucide-react';

interface LoginPageProps {
  searchParams: Promise<{ error?: string; redirect?: string }>;
}

const ERROR_MESSAGES: Record<string, string> = {
  missing_credentials: 'Ingresa tu correo electrónico y contraseña.',
  invalid_credentials: 'Correo o contraseña incorrectos. Verifica tus datos e intenta nuevamente.',
  no_active_business: 'Tu cuenta aún no tiene un negocio asignado. Contacta al administrador de tu agencia.',
  account_created_please_login: 'Tu cuenta se creó correctamente. Inicia sesión para entrar a tu panel.',
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawError = params.error;
  const redirectTarget = params.redirect || '';
  const errorText = rawError
    ? ERROR_MESSAGES[rawError] || decodeURIComponent(rawError)
    : null;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141413] flex flex-col justify-between p-6">
      <div className="max-w-md w-full mx-auto pt-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#575653] hover:text-[#141413] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver al inicio
        </Link>
      </div>

      <div className="max-w-md w-full mx-auto my-auto py-8">
        <div className="bg-white border border-[#E8E6DF] rounded-xl p-7 shadow-[0_2px_12px_rgba(12,31,23,0.04)]">
          <div className="flex items-center gap-2.5 mb-6">
            <div className="h-8 w-8 rounded-lg bg-[#FFD233] border border-[#111315] text-[#111315] flex items-center justify-center font-extrabold text-sm">
              A
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-[#111315] block leading-none">
                agilizio
              </span>
              <span className="text-[11px] text-[#5C6066]">
                Panel operativo multi-negocio
              </span>
            </div>
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-[#141413]">
            Iniciar sesión
          </h1>
          <p className="text-xs text-[#575653] mt-1 mb-6">
            Accede a tu bandeja de WhatsApp, catálogo y agente de inteligencia artificial.
          </p>

          {errorText && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorText}</span>
            </div>
          )}

          <form action={login} className="space-y-4">
            {redirectTarget && (
              <input type="hidden" name="redirect" value={redirectTarget} />
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-xs font-medium text-[#141413]"
              >
                Correo electrónico
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="nombre@negocio.com"
                className="w-full h-9 px-3 text-sm bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413] placeholder:text-[#8A8884] focus:outline-none focus:bg-white focus:border-[#0F291E] focus:ring-2 focus:ring-[#0F291E]/15 transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="block text-xs font-medium text-[#141413]"
              >
                Contraseña
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full h-9 px-3 text-sm bg-[#FAF8F5] border border-[#D5D2C8] rounded-md text-[#141413] placeholder:text-[#8A8884] focus:outline-none focus:bg-white focus:border-[#0F291E] focus:ring-2 focus:ring-[#0F291E]/15 transition-all"
              />
            </div>

            <button
              type="submit"
              className="w-full h-10 rounded-lg bg-[#FFD233] hover:bg-[#F5B800] active:translate-y-[1px] text-[#111315] border border-[#111315] text-sm font-bold transition-all cursor-pointer"
            >
              Ingresar al panel
            </button>
          </form>

          <div className="mt-5 rounded-lg bg-[#FFF7D6] border border-[#F5B800]/50 px-3.5 py-2.5 text-center text-xs text-[#111315]">
            ¿Nuevo en Agilizio?{' '}
            <Link href="/signup" className="font-bold underline underline-offset-2 hover:text-[#111315]">
              Crea tu cuenta gratis en 5 minutos →
            </Link>
          </div>

          <div className="mt-5 pt-4 border-t border-[#E8E6DF] flex items-center gap-2 text-[11px] text-[#8A8884]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
            <span>Aislamiento multi-tenant y cifrado de credenciales por negocio.</span>
          </div>
        </div>
      </div>

      <footer className="text-center text-[11px] text-[#8A8884]">
        © {new Date().getFullYear()} Agilizio · Infraestructura conversacional con IA
      </footer>
    </div>
  );
}
