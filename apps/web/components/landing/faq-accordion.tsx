'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';

const FAQ_ITEMS = [
  {
    q: '¿Pierdo mi WhatsApp Business del celular al conectar Agilizio?',
    a: 'No. Agilizio soporta Coexistencia oficial con Meta Cloud API: conservas tu mismo número y puedes seguir usando WhatsApp Business desde tu celular. Cuando respondes manualmente un chat desde tu teléfono, Agilizio detecta el evento y pausa la IA en esa conversación automáticamente.',
  },
  {
    q: '¿Existe riesgo de que WhatsApp bloquee mi número?',
    a: 'Cero riesgo de baneo por herramientas no oficiales. A diferencia de bots piratas por escaneo QR, Agilizio se conecta directamente a la API Oficial de WhatsApp Cloud de Meta con tus credenciales cifradas en AES-256-GCM.',
  },
  {
    q: '¿Realmente puedo dejarlo listo en 5 minutos sin un programador?',
    a: 'Sí. Creas tu cuenta, eliges tu industria, cargas tu catálogo (o importas un CSV) y pegas tus políticas o preguntas frecuentes. Desde el primer minuto puedes probar tu agente en el simulador en vivo con tu información real.',
  },
  {
    q: '¿Qué pasa si un cliente manda una nota de voz o un comprobante de pago?',
    a: 'El motor Gemini 4 Hydrogen de Agilizio escucha notas de voz y analiza imágenes o PDFs de forma nativa dentro del mismo chat, respondiendo con contexto o escalando el comprobante a tu equipo humano.',
  },
  {
    q: '¿Cómo tomo el control si un cliente quiere hablar con una persona real?',
    a: 'Desde la Bandeja en Vivo haces clic en "Tomar control" para silenciar al agente al instante. Además, el propio agente transfiere automáticamente a un asesor cuando el cliente lo pide o surge un reclamo sensible.',
  },
];

export function FaqAccordion() {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  return (
    <section id="faq" className="py-20 px-6 lg:px-12 bg-white border-t border-[#E7E2D4]">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#111315]">
            Preguntas frecuentes antes de empezar
          </h2>
          <p className="text-sm text-[#4B4E52]">
            Respuestas claras sobre Meta Cloud API, Coexistencia y tu prueba gratuita.
          </p>
        </div>

        <div className="divide-y divide-[#E7E2D4] border-y border-[#E7E2D4]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer group"
                >
                  <span className="text-sm sm:text-base font-bold text-[#111315] group-hover:text-[#111315]/80">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={[
                      'w-4 h-4 text-[#111315] shrink-0 transition-transform duration-200',
                      isOpen ? 'rotate-180' : '',
                    ].join(' ')}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-sm text-[#4B4E52] leading-relaxed pr-6">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
