import React from 'react';
import Link from 'next/link';
import { ArrowRight, Check, ShieldCheck, Zap, Clock } from 'lucide-react';
import {
  ZioCharacter,
  VoiceNoteBuddy,
  MenuDocBuddy,
  OrderTicketBuddy,
  ShieldMetaBuddy,
  RocketTimerBuddy,
} from '@/components/landing/characters';
import { HeroProcessShowcase } from '@/components/landing/hero-process-showcase';
import { IndustryShowcase } from '@/components/landing/industry-showcase';
import { RoiCalculator } from '@/components/landing/roi-calculator';
import { FaqAccordion } from '@/components/landing/faq-accordion';

interface PricingPlan {
  id: 'starter' | 'pro' | 'enterprise';
  name: string;
  priceCop: string;
  usdRef: string;
  limit: string;
  description: string;
  highlighted?: boolean;
  badge?: string;
  features: string[];
}

const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    priceCop: '$190.000',
    usdRef: '~$49 USD',
    limit: '1.000 conversaciones / mes',
    description:
      'Para negocios de 1 sede que quieren automatizar WhatsApp en 5 minutos sin comisiones.',
    features: [
      '1 línea oficial de WhatsApp Cloud API (WABA)',
      'Motor Gemini 4 Hydrogen (texto, audios e imágenes)',
      'Catálogo oficial con control de agotados y enlace público',
      'Bandeja en vivo con Handoff humano en 1 clic',
      'Simulador ilimitado con tu catálogo real',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceCop: '$290.000',
    usdRef: '~$79 USD',
    limit: '3.000 conversaciones / mes',
    description:
      'Para restaurantes, clínicas y tiendas con alto volumen diario de pedidos y citas.',
    highlighted: true,
    badge: 'MÁS ELEGIDO',
    features: [
      'Todo lo de Starter + 3.000 conversaciones/mes',
      'Coexistencia con tu celular (WhatsApp Business App)',
      'Base de conocimiento RAG híbrido (documentos y políticas)',
      'Tablero de Pedidos y Agenda en tiempo real + alertas',
      'Mini-CRM por cliente con etiquetas y notas operativas',
      'Guardián de Reseñas asistido con IA',
    ],
  },
  {
    id: 'enterprise',
    name: 'Agencia / Multi-Sede',
    priceCop: '$490.000',
    usdRef: '~$129 USD',
    limit: 'Hasta 10.000 conversaciones / mes',
    description:
      'Para marcas multi-sede o equipos que requieren analítica avanzada y acompañamiento directo.',
    features: [
      'Múltiples operadores simultáneos y roles',
      'Analítica avanzada por hora, herramienta y costo IA',
      'Límites personalizados de tokens y conversaciones',
      'Acompañamiento directo de implementación con ingeniería',
      'Integración directa a Meta sin sobrecargos por mensaje',
    ],
  },
];

export default function AgilizioLandingPage() {
  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#111315] antialiased">
      {/* =====================================================================
          NAVBAR SOLAR STUDIO
      ===================================================================== */}
      <header className="sticky top-0 z-40 h-16 bg-[#FFFDF7]/92 backdrop-blur-md border-b border-[#E7E2D4] px-6 lg:px-12">
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-[#FFD233] border-2 border-[#111315] flex items-center justify-center font-black text-sm text-[#111315]">
                A
              </div>
              <span className="font-extrabold text-lg tracking-[-0.03em] text-[#111315]">
                agilizio
              </span>
            </Link>

            <nav
              className="hidden md:flex items-center gap-6 text-xs font-semibold text-[#4B4E52]"
              aria-label="Navegación principal"
            >
              <a href="#como-funciona" className="hover:text-[#111315] transition-colors">
                En 5 minutos
              </a>
              <a href="#industrias" className="hover:text-[#111315] transition-colors">
                Industrias
              </a>
              <a href="#calculadora" className="hover:text-[#111315] transition-colors">
                Calculadora ROI
              </a>
              <a href="#planes" className="hover:text-[#111315] transition-colors">
                Planes
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-lg text-xs font-bold text-[#111315] hover:bg-[#F5F2E9] transition-colors"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFD233] hover:bg-[#F5B800] border-2 border-[#111315] text-[#111315] text-xs font-extrabold transition-colors"
            >
              Empezar gratis
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* =====================================================================
          HERO SECTION: PROMESA EN 5 MINUTOS + MINI VIDEO REMOTION DEL PROCESO
      ===================================================================== */}
      <section className="px-6 lg:px-12 pt-12 pb-16 lg:pt-16 lg:pb-24 bg-[#FFFDF7] border-b border-[#E7E2D4]">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-10 lg:gap-12 items-center">
          {/* Left Copy Column */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#FFF7D6] border border-[#111315]/20 text-xs font-bold text-[#111315]">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
              <span>Listo en 5 minutos · Tu mismo WhatsApp · 14 días gratis</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-black tracking-[-0.04em] text-[#111315] leading-[1.06]">
              El agente de WhatsApp que atiende, vende y agenda{' '}
              <span className="inline-block bg-[#FFD233] px-2.5 py-0.5 rounded-lg border-2 border-[#111315]">
                en 5 minutos.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#4B4E52] leading-relaxed max-w-xl">
              Agilizio escucha notas de voz, consulta tu catálogo y stock real, registra pedidos o citas en tu panel y te devuelve el control humano en 1 clic — sin programación ni riesgo de bloqueo.
            </p>

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#111315] hover:bg-[#23272B] text-[#FFD233] font-extrabold text-sm transition-colors"
              >
                Crear cuenta gratis en 5 min
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-[#F5F2E9] border-2 border-[#111315] text-[#111315] font-bold text-sm transition-colors"
              >
                Ingresar a mi panel
              </Link>
            </div>

            {/* Trust Strip */}
            <div className="pt-4 border-t border-[#E7E2D4] grid grid-cols-3 gap-4 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-extrabold text-[#111315]">
                  <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>Meta Oficial</span>
                </div>
                <p className="text-[#4B4E52] leading-snug">
                  Coexistencia con tu celular sin riesgo de baneo.
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-extrabold text-[#111315]">
                  <Zap className="w-4 h-4 text-[#111315] shrink-0" />
                  <span>0% Comisión</span>
                </div>
                <p className="text-[#4B4E52] leading-snug">
                  Todo el dinero entra directo a tus cuentas.
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-extrabold text-[#111315]">
                  <Clock className="w-4 h-4 text-[#111315] shrink-0" />
                  <span>Sin tarjeta</span>
                </div>
                <p className="text-[#4B4E52] leading-snug">
                  Prueba 14 días reales y entra al panel hoy.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Remotion Rendered Process Video Showcase */}
          <div className="relative">
            <HeroProcessShowcase />
          </div>
        </div>
      </section>

      {/* =====================================================================
          PONLO A FUNCIONAR EN 5 MINUTOS (ESTILO ATENDIO + MINI PERSONAJES)
      ===================================================================== */}
      <section
        id="como-funciona"
        className="py-20 px-6 lg:px-12 bg-[#FFD233] border-b-2 border-[#111315]"
      >
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.03em] text-[#111315] leading-tight">
                Ponlo a funcionar en 5 minutos, sin ayuda técnica.
              </h2>
              <p className="text-sm sm:text-base text-[#111315]/80 font-medium">
                Creas tu usuario, entras a tu panel organizado y en 3 pasos tu agente ya responde con tus propios precios y horarios.
              </p>
            </div>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#111315] text-[#FFD233] font-extrabold text-sm hover:bg-[#23272B] transition-colors shrink-0 self-start md:self-auto"
            >
              Empezar paso 1 ahora
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <article className="rounded-2xl bg-[#FFFDF7] border-2 border-[#111315] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <RocketTimerBuddy size={60} />
                <span className="font-mono metric-mono text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#FFD233] border border-[#111315] text-[#111315]">
                  Minuto 1
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-[#111315]">
                Crea tu cuenta y elige tu sector
              </h3>
              <p className="text-sm text-[#4B4E52] leading-relaxed">
                Registra el nombre de tu negocio y entra de inmediato a tu panel administrativo con el agente pre-entrenado para tu industria.
              </p>
            </article>

            <article className="rounded-2xl bg-[#FFFDF7] border-2 border-[#111315] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <MenuDocBuddy size={60} />
                <span className="font-mono metric-mono text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#FFD233] border border-[#111315] text-[#111315]">
                  Minuto 3
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-[#111315]">
                Sube tu catálogo y políticas
              </h3>
              <p className="text-sm text-[#4B4E52] leading-relaxed">
                Agrega tus productos o impórtalos por CSV, pega tus reglas de envíos o citas y pruébalo al instante en el simulador en vivo.
              </p>
            </article>

            <article className="rounded-2xl bg-[#FFFDF7] border-2 border-[#111315] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <ShieldMetaBuddy size={60} />
                <span className="font-mono metric-mono text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#FFD233] border border-[#111315] text-[#111315]">
                  Minuto 5
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-[#111315]">
                Conecta tu WhatsApp y vende 24/7
              </h3>
              <p className="text-sm text-[#4B4E52] leading-relaxed">
                Vincula tu línea oficial de Meta Cloud API con Coexistencia activa. Si respondes desde tu celular, la IA se pausa sola.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SELECTOR MULTI-INDUSTRIA CON PERSONAJES ZIO
      ===================================================================== */}
      <IndustryShowcase />

      {/* =====================================================================
          CAPACIDADES REALES CON MINI PERSONAJES DIDÁCTICOS (KLIENTBOOST STYLE)
      ===================================================================== */}
      <section className="py-20 px-6 lg:px-12 bg-white border-b border-[#E7E2D4]">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#111315]">
              Diseñado para resolver trabajo real, no solo saludar.
            </h2>
            <p className="text-sm sm:text-base text-[#4B4E52]">
              Cada pieza de Agilizio está conectada a tu operación diaria: audio, stock, pedidos, agenda y equipo humano.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <article className="rounded-2xl border border-[#E7E2D4] bg-[#FFFDF7] p-6 flex items-start gap-5">
              <VoiceNoteBuddy size={68} className="shrink-0" />
              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold text-[#111315]">
                  Escucha notas de voz y lee imágenes
                </h3>
                <p className="text-sm text-[#4B4E52] leading-relaxed">
                  En LATAM tus clientes envían audios y capturas de transferencias. Nuestro motor Gemini 4 Hydrogen entiende audios e imágenes de forma nativa sin fricción.
                </p>
              </div>
            </article>

            <article className="rounded-2xl border border-[#E7E2D4] bg-[#FFFDF7] p-6 flex items-start gap-5">
              <MenuDocBuddy size={68} className="shrink-0" />
              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold text-[#111315]">
                  Precios blindados y control de agotados
                </h3>
                <p className="text-sm text-[#4B4E52] leading-relaxed">
                  Tu agente siempre consulta tu base de datos oficial antes de cotizar. Si marcas un producto como agotado, deja de ofrecerlo en el mismo segundo.
                </p>
              </div>
            </article>

            <article className="rounded-2xl border border-[#E7E2D4] bg-[#FFFDF7] p-6 flex items-start gap-5">
              <OrderTicketBuddy size={68} className="shrink-0" />
              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold text-[#111315]">
                  Pedidos y agenda sincronizados en vivo
                </h3>
                <p className="text-sm text-[#4B4E52] leading-relaxed">
                  Cada compra o cita confirmada entra directo a tu tablero en tiempo real y puede avisar automáticamente al cliente por WhatsApp al cambiar de estado.
                </p>
              </div>
            </article>

            <article className="rounded-2xl border border-[#E7E2D4] bg-[#FFFDF7] p-6 flex items-start gap-5">
              <ShieldMetaBuddy size={68} className="shrink-0" />
              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold text-[#111315]">
                  Coexistencia Meta + Handoff en 1 clic
                </h3>
                <p className="text-sm text-[#4B4E52] leading-relaxed">
                  Usa tu mismo número oficial sin bloqueos. Cuando un cliente VIP pide hablar con una persona o tú escribes desde el celular, la IA cede el paso automáticamente.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* =====================================================================
          CALCULADORA DE ROI MULTI-INDUSTRIA
      ===================================================================== */}
      <RoiCalculator />

      {/* =====================================================================
          PLANES TRANSPARENTES EN COP
      ===================================================================== */}
      <section
        id="planes"
        className="py-20 px-6 lg:px-12 bg-[#FAF7EE] border-t border-[#E7E2D4]"
      >
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#111315]">
              Empieza 14 días gratis. Paga solo cuando veas resultados reales.
            </h2>
            <p className="text-sm text-[#4B4E52]">
              Sin costo de instalación, sin comisiones por venta y conexión directa a tu cuenta de Meta Cloud API.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {PRICING_PLANS.map(plan => (
              <article
                key={plan.id}
                className={[
                  'rounded-2xl p-7 flex flex-col justify-between bg-white relative',
                  plan.highlighted
                    ? 'border-2 border-[#111315] shadow-[0_14px_32px_rgba(17,19,21,0.1)]'
                    : 'border border-[#E7E2D4]',
                ].join(' ')}
              >
                {plan.badge && (
                  <span className="absolute -top-3.5 left-6 px-3 py-1 rounded-full bg-[#FFD233] border-2 border-[#111315] font-mono metric-mono text-[10px] font-extrabold text-[#111315]">
                    {plan.badge}
                  </span>
                )}

                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-extrabold text-[#111315]">
                        {plan.name}
                      </h3>
                      <span className="text-xs font-mono metric-mono text-[#4B4E52] bg-[#FAF7EE] px-2 py-0.5 rounded">
                        {plan.usdRef}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B4E52] leading-relaxed">
                      {plan.description}
                    </p>
                  </div>

                  <div className="pb-4 border-b border-[#E7E2D4]">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-black font-mono metric-mono text-[#111315]">
                        {plan.priceCop}
                      </span>
                      <span className="text-xs font-semibold text-[#4B4E52]">
                        COP / mes
                      </span>
                    </div>
                    <span className="mt-2 inline-block text-xs font-mono metric-mono font-bold text-[#111315] bg-[#FFF7D6] px-2.5 py-0.5 rounded">
                      {plan.limit}
                    </span>
                  </div>

                  <ul className="space-y-2.5 text-xs sm:text-sm text-[#111315]">
                    {plan.features.map(feat => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5 stroke-[2.75]" />
                        <span className="leading-snug">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-[#E7E2D4]">
                  <Link
                    href={`/signup?plan=${plan.id}`}
                    className={[
                      'w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-extrabold text-sm transition-colors',
                      plan.highlighted
                        ? 'bg-[#FFD233] hover:bg-[#F5B800] border-2 border-[#111315] text-[#111315]'
                        : 'bg-[#111315] hover:bg-[#23272B] text-white',
                    ].join(' ')}
                  >
                    Probar 14 días gratis
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          FAQ DE OBJECIONES
      ===================================================================== */}
      <FaqAccordion />

      {/* =====================================================================
          CTA FINAL SOLAR YELLOW CON MASCOTA ZIO
      ===================================================================== */}
      <section className="py-16 px-6 lg:px-12 bg-[#FFD233] border-t-2 border-[#111315]">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8 text-center md:text-left">
          <div className="flex flex-col md:flex-row items-center gap-5">
            <ZioCharacter size={108} variant="default" />
            <div className="space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-black tracking-[-0.03em] text-[#111315]">
                Activa tu agente de WhatsApp hoy mismo.
              </h2>
              <p className="text-sm font-medium text-[#111315]/80">
                Crea tu cuenta en menos de 1 minuto, prueba con tu catálogo real y empieza a vender 24/7.
              </p>
            </div>
          </div>

          <Link
            href="/signup"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#111315] hover:bg-[#23272B] text-[#FFD233] font-extrabold text-sm transition-colors shrink-0"
          >
            Crear mi cuenta gratis
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* =====================================================================
          FOOTER LIMPIO
      ===================================================================== */}
      <footer className="bg-[#111315] text-white/80 py-10 px-6 lg:px-12">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="h-6 w-6 rounded-md bg-[#FFD233] text-[#111315] font-black text-xs flex items-center justify-center">
              A
            </div>
            <span className="font-bold text-white">agilizio</span>
            <span className="text-white/50">
              · Agentes de IA operativos para WhatsApp
            </span>
          </div>

          <div className="flex items-center gap-5">
            <Link href="/signup" className="hover:text-[#FFD233] transition-colors">
              Crear cuenta
            </Link>
            <Link href="/login" className="hover:text-[#FFD233] transition-colors">
              Iniciar sesión
            </Link>
            <a href="#como-funciona" className="hover:text-[#FFD233] transition-colors">
              Cómo funciona
            </a>
            <a href="#planes" className="hover:text-[#FFD233] transition-colors">
              Planes
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
