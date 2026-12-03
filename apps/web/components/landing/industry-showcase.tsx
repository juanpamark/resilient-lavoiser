'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { ZioCharacter, type ZioVariant } from './characters';

interface VerticalShowcaseItem {
  id: 'food_and_beverage' | 'health_and_wellness' | 'retail_and_ecommerce' | 'professional_services';
  label: string;
  tag?: string;
  zioVariant: ZioVariant;
  headline: string;
  summary: string;
  customerMsg: string;
  agentReply: string;
  toolTag: string;
  bullets: string[];
}

const VERTICALS: VerticalShowcaseItem[] = [
  {
    id: 'food_and_beverage',
    label: 'Restaurantes y Gastronomía',
    tag: 'Más popular',
    zioVariant: 'chef',
    headline: 'Toma pedidos, reservas de mesa y respeta tus agotados (86) al instante.',
    summary:
      'Atiende domicilios y reservas en hora pico sin que tu caja colapse ni pagues comisiones por pedido.',
    customerMsg:
      'Hola, quiero pedir 2 combos especiales para domicilio y saber si tienen mesa para 4 hoy a las 7:30 PM.',
    agentReply:
      '¡Hola! Los 2 Combos Especiales suman $108.000 + $6.000 de domicilio ($114.000 COP). También tenemos mesa libre a las 7:30 PM. ¿A qué dirección enviamos y a nombre de quién reservo?',
    toolTag: 'search_products + check_availability',
    bullets: [
      'Consulta tu menú oficial y bloquea platos agotados en 1 clic',
      'Calcula totales exactos y registra el pedido directo en tu tablero',
      'Agenda reservas de mesa sin cruces de horario',
    ],
  },
  {
    id: 'health_and_wellness',
    label: 'Clínicas, Salud y Estética',
    zioVariant: 'clinic',
    headline: 'Agenda valoraciones y resuelve dudas de preparación 24/7 con empatía.',
    summary:
      'Reduce ausentismo y libera a recepción respondiendo tarifas, requisitos y disponibilidad real en segundos.',
    customerMsg:
      'Buenas tardes, ¿qué cuesta la valoración de ortodoncia y tienen cita mañana en la mañana?',
    agentReply:
      '¡Buenas tardes! La valoración inicial con especialista cuesta $60.000 COP (abono aplicable al tratamiento). Mañana tenemos cupo a las 9:00 AM y 11:00 AM. ¿Cuál prefieres separar?',
    toolTag: 'search_knowledge + book_appointment',
    bullets: [
      'Verifica huecos libres reales según el horario de tu consultorio',
      'Explica preparaciones previas leyendo tus guías y PDFs (RAG)',
      'Deriva urgencias o casos sensibles a recepción en 1 clic',
    ],
  },
  {
    id: 'retail_and_ecommerce',
    label: 'Tiendas y Retail',
    zioVariant: 'retail',
    headline: 'Cotiza productos, confirma existencias y cierra ventas por WhatsApp.',
    summary:
      'Convierte consultas de Instagram y anuncios en pedidos confirmados con precios oficiales de tu catálogo.',
    customerMsg:
      'Hola, ¿tienen disponible la chaqueta impermeable negra en talla M y cuánto demora el envío?',
    agentReply:
      '¡Hola! Sí tenemos la Chaqueta Impermeable Negra disponible ($189.000 COP). El despacho tarda 24–48 horas en ciudad principal. ¿Te la reservo con pago por transferencia o contraentrega?',
    toolTag: 'get_product_details + create_order',
    bullets: [
      'Responde especificaciones, colores, envíos y garantías sin errores',
      'Valida precios reales desde tu base de datos (cero descuentos inventados)',
      'Genera enlace a tu catálogo público sincronizado en vivo',
    ],
  },
  {
    id: 'professional_services',
    label: 'Servicios y Consultoría',
    zioVariant: 'pro',
    headline: 'Califica prospectos y agenda reuniones diagnósticas mientras trabajas.',
    summary:
      'Responde alcances de planes, filtra clientes ideales y llena tu calendario con citas confirmadas.',
    customerMsg:
      'Hola, manejan planes mensuales de contabilidad para SAS y cómo podemos agendar una reunión?',
    agentReply:
      '¡Hola! Sí, contamos con planes mensuales desde $480.000 COP según volumen de facturación. Tengo espacio para un diagnóstico de 30 min mañana a las 3:00 PM o 4:30 PM. ¿Cuál te sirve mejor?',
    toolTag: 'search_knowledge + check_availability',
    bullets: [
      'Responde con base en tus documentos comerciales y tarifas oficiales',
      'Captura nombre, teléfono y necesidad antes de confirmar la cita',
      'Escala negociaciones corporativas directo a tu equipo humano',
    ],
  },
];

export function IndustryShowcase() {
  const [selectedId, setSelectedId] =
    React.useState<VerticalShowcaseItem['id']>('food_and_beverage');

  const active =
    VERTICALS.find(v => v.id === selectedId) ?? VERTICALS[0]!;

  return (
    <section
      id="industrias"
      className="py-20 px-6 lg:px-12 bg-[#FFFDF7] border-b border-[#E7E2D4]"
    >
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="max-w-2xl space-y-2.5">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#111315] leading-tight">
            Un solo motor. Entrenado para la operación de tu industria.
          </h2>
          <p className="text-sm sm:text-base text-[#4B4E52] leading-relaxed">
            Al crear tu cuenta eliges tu sector y Agilizio precarga automáticamente las instrucciones, categorías y herramientas exactas de tu negocio.
          </p>
        </div>

        {/* Vertical Selector Pills */}
        <div className="flex flex-wrap gap-2.5">
          {VERTICALS.map(v => {
            const isSelected = v.id === active.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedId(v.id)}
                className={[
                  'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border-2 transition-colors inline-flex items-center gap-2 cursor-pointer',
                  isSelected
                    ? 'bg-[#FFD233] text-[#111315] border-[#111315]'
                    : 'bg-white text-[#4B4E52] border-[#E7E2D4] hover:border-[#111315] hover:text-[#111315]',
                ].join(' ')}
              >
                <span>{v.label}</span>
                {v.tag && (
                  <span
                    className={[
                      'text-[10px] px-1.5 py-0.5 rounded font-mono',
                      isSelected
                        ? 'bg-[#111315] text-[#FFD233]'
                        : 'bg-[#FFF7D6] text-[#111315]',
                    ].join(' ')}
                  >
                    {v.tag}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Interactive Split Showcase */}
        <div className="rounded-2xl border-2 border-[#111315] bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Left: Character + Benefits */}
          <div className="p-7 sm:p-9 flex flex-col justify-between gap-6 border-b-2 lg:border-b-0 lg:border-r-2 border-[#111315]">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <ZioCharacter size={84} variant={active.zioVariant} />
                <div>
                  <span className="inline-block text-[11px] font-mono metric-mono font-bold px-2 py-0.5 rounded bg-[#FFF7D6] border border-[#E7E2D4] text-[#111315]">
                    {active.label}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#111315] mt-1.5 leading-snug">
                    {active.headline}
                  </h3>
                </div>
              </div>

              <p className="text-sm text-[#4B4E52] leading-relaxed">
                {active.summary}
              </p>

              <ul className="space-y-2.5 pt-2">
                {active.bullets.map(bullet => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2.5 text-sm text-[#111315]"
                  >
                    <span className="h-5 w-5 rounded-full bg-[#FFD233] border border-[#111315] flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-[#111315] stroke-[3]" />
                    </span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2">
              <Link
                href={`/signup?industry=${active.id}`}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#111315] hover:bg-[#23272B] text-[#FFD233] font-bold text-sm transition-colors"
              >
                Activar plantilla de {active.label.split(' ')[0]} gratis
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Right: Yellow WhatsApp Preview for Selected Industry */}
          <div className="p-7 sm:p-9 bg-[#FAF7EE] flex flex-col justify-center gap-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#111315]">
                Ejemplo real en WhatsApp
              </span>
              <span className="font-mono metric-mono text-[11px] px-2 py-0.5 rounded bg-[#111315] text-[#FFD233]">
                {active.toolTag}
              </span>
            </div>

            <div className="space-y-3.5">
              <div className="max-w-[88%] bg-white border border-[#E7E2D4] rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-[#111315] shadow-2xs">
                <span className="block text-[11px] font-bold text-[#7C8086] mb-1">
                  Cliente
                </span>
                {active.customerMsg}
              </div>

              <div className="ml-auto max-w-[90%] bg-[#FFD233] border-2 border-[#111315] rounded-2xl rounded-tr-sm px-4 py-3 text-sm text-[#111315] font-medium">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#111315]/75 mb-1">
                  <span>Zio · Agente Agilizio</span>
                  <span className="font-mono metric-mono">1.1s ✓✓</span>
                </div>
                {active.agentReply}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
