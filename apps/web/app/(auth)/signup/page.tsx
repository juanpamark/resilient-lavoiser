import React from 'react';
import Link from 'next/link';
import { ArrowLeft, AlertCircle, CheckCircle2, ShieldCheck, ArrowRight } from 'lucide-react';
import { signupBusiness } from '../actions';
import { ZioCharacter } from '../../../components/landing/characters';

interface SignupPageProps {
  searchParams: Promise<{
    error?: string;
    industry?: string;
    plan?: string;
  }>;
}

const ERROR_MESSAGES: Record<string, string> = {
  missing_fields: 'Completa el nombre de tu negocio, correo y contraseña para crear tu cuenta.',
  weak_password: 'La contraseña debe tener al menos 8 caracteres.',
  email_exists:
    'Ya existe una cuenta registrada con este correo. Inicia sesión o utiliza otro correo.',
  business_creation_failed: 'No pudimos crear el espacio de tu negocio. Intenta de nuevo.',
  membership_failed: 'Ocurrió un error al asignar tu acceso propietario. Intenta de nuevo.',
  signup_failed: 'No pudimos completar el registro. Verifica tus datos e intenta de nuevo.',
};

const INDUSTRY_OPTIONS = [
  {
    value: 'food_and_beverage',
    label: 'Restaurante, café o comida a domicilio',
    hint: 'Pedidos, menú en vivo, combos y reservas de mesa.',
  },
  {
    value: 'health_and_wellness',
    label: 'Clínica, consultorio o centro de bienestar',
    hint: 'Agendamiento de citas, recordatorios y preguntas frecuentes.',
  },
  {
    value: 'retail_and_ecommerce',
    label: 'Tienda física, retail o e-commerce',
    hint: 'Catálogo, tallas, envíos y validación de comprobantes.',
  },
  {
    value: 'professional_services',
    label: 'Servicios profesionales o agencia',
    hint: 'Calificación de clientes, cotizaciones y agenda sin cruces.',
  },
  {
    value: 'general',
    label: 'Otro tipo de negocio',
    hint: 'Plantilla flexible lista para adaptar a tu operación.',
  },
] as const;

const PLAN_LABELS: Record<string, string> = {
  starter: 'Plan Emprendedor · Prueba gratis 14 días',
  growth: 'Plan Negocio en Crecimiento · Prueba gratis 14 días',
  pro: 'Plan Multi-Sede · Prueba gratis 14 días',
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const rawError = params.error;
  const errorText = rawError
    ? ERROR_MESSAGES[rawError] || decodeURIComponent(rawError)
    : null;

  const selectedIndustry = INDUSTRY_OPTIONS.some(opt => opt.value === params.industry)
    ? (params.industry as string)
    : 'food_and_beverage';

  const selectedPlan = params.plan || '';
  const planBanner = selectedPlan ? PLAN_LABELS[selectedPlan] : null;

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#111315] flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto pt-2 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6066] hover:text-[#111315] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver a Agilizio
        </Link>
        <Link
          href="/login"
          className="text-xs font-semibold text-[#5C6066] hover:text-[#111315] transition-colors"
        >
          ¿Ya tienes cuenta? <span className="underline underline-offset-4 text-[#111315]">Ingresar</span>
        </Link>
      </div>

      <div className="max-w-5xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left value column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="inline-flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-[#FFD233] border-2 border-[#111315] flex items-center justify-center shadow-[0_3px_0_#111315]">
              <ZioCharacter variant="default" size={32} />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-[#111315] block leading-none">
                agilizio
              </span>
              <span className="text-xs text-[#5C6066]">
                Tu WhatsApp Amarillo con IA en 5 minutos
              </span>
            </div>
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#111315] leading-[1.08]">
              Crea tu cuenta y entra directo a tu panel.
            </h1>
            <p className="text-sm text-[#5C6066] mt-3 leading-relaxed">
              Preparamos tu agente entrenado para tu industria con catálogo, bandeja en vivo y
              conexión oficial a WhatsApp Business en un solo paso.
            </p>
          </div>

          <ul className="space-y-3 text-sm text-[#111315]">
            {[
              '14 días gratis sin tarjeta de crédito ni permanencia.',
              'Mantén tu mismo número de WhatsApp Business (Coexistencia Meta).',
              'Toma el control de cualquier chat con 1 clic cuando quieras.',
            ].map(item => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span className="font-medium leading-snug">{item}</span>
              </li>
            ))}
          </ul>

          <div className="rounded-xl bg-[#FFF7D6] border border-[#F5B800]/60 p-4 flex items-center gap-3.5">
            <ZioCharacter variant="chef" size={44} className="shrink-0" />
            <p className="text-xs text-[#111315] leading-relaxed">
              <strong className="font-bold">Sin esperar demos:</strong> al terminar este formulario
              ingresas de inmediato a tu panel administrativo con Zio listo para probar.
            </p>
          </div>
        </div>

        {/* Right form card */}
        <div className="lg:col-span-7">
          <div className="bg-white border-2 border-[#111315] rounded-2xl p-6 sm:p-8 shadow-[0_6px_0_#111315]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-[#111315]">
                  Configura tu espacio de negocio
                </h2>
                <p className="text-xs text-[#5C6066] mt-0.5">
                  Toma menos de 60 segundos. Podrás cambiar todo luego desde tu panel.
                </p>
              </div>
              {planBanner && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#FFD233] text-[#111315] text-[11px] font-bold border border-[#111315]">
                  {planBanner}
                </span>
              )}
            </div>

            {errorText && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorText}</span>
              </div>
            )}

            <form action={signupBusiness} className="space-y-4">
              {selectedPlan && <input type="hidden" name="plan" value={selectedPlan} />}

              <div className="space-y-1.5">
                <label
                  htmlFor="businessName"
                  className="block text-xs font-bold text-[#111315]"
                >
                  Nombre de tu negocio
                </label>
                <input
                  id="businessName"
                  name="businessName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Ej. Parrilla El Roble, Clínica Sonrisa o Tienda Brisa"
                  className="w-full h-11 px-3.5 text-sm bg-[#FFFDF7] border border-[#D8D3C4] rounded-xl text-[#111315] placeholder:text-[#8E939B] focus:outline-none focus:bg-white focus:border-[#111315] focus:ring-2 focus:ring-[#FFD233] transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="industry"
                  className="block text-xs font-bold text-[#111315]"
                >
                  Sector o industria
                </label>
                <select
                  id="industry"
                  name="industry"
                  defaultValue={selectedIndustry}
                  className="w-full h-11 px-3.5 text-sm bg-[#FFFDF7] border border-[#D8D3C4] rounded-xl text-[#111315] focus:outline-none focus:bg-white focus:border-[#111315] focus:ring-2 focus:ring-[#FFD233] transition-all"
                >
                  {INDUSTRY_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#5C6066]">
                  Preconfiguramos el tono, las herramientas y las respuestas base de Zio según tu
                  sector.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="email"
                    className="block text-xs font-bold text-[#111315]"
                  >
                    Correo electrónico
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="tu@negocio.com"
                    className="w-full h-11 px-3.5 text-sm bg-[#FFFDF7] border border-[#D8D3C4] rounded-xl text-[#111315] placeholder:text-[#8E939B] focus:outline-none focus:bg-white focus:border-[#111315] focus:ring-2 focus:ring-[#FFD233] transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="password"
                    className="block text-xs font-bold text-[#111315]"
                  >
                    Contraseña (mín. 8 caracteres)
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Mínimo 8 caracteres"
                    className="w-full h-11 px-3.5 text-sm bg-[#FFFDF7] border border-[#D8D3C4] rounded-xl text-[#111315] placeholder:text-[#8E939B] focus:outline-none focus:bg-white focus:border-[#111315] focus:ring-2 focus:ring-[#FFD233] transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-12 mt-2 rounded-xl bg-[#FFD233] hover:bg-[#F5B800] active:translate-y-[1px] text-[#111315] border-2 border-[#111315] shadow-[0_3px_0_#111315] text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                Crear cuenta y entrar al panel
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-[#ECE7D9] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C6066]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                Aislamiento multi-tenant y cifrado AES-256 por negocio.
              </span>
              <Link href="/login" className="font-semibold text-[#111315] hover:underline">
                Ya tengo cuenta →
              </Link>
            </div>
          </div>
        </div>
      </div>

      <footer className="text-center text-[11px] text-[#5C6066]">
        © {new Date().getFullYear()} Agilizio · Infraestructura conversacional con IA para LATAM
      </footer>
    </div>
  );
}
