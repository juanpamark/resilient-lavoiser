import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { VIDEO_THEME } from '../theme';
import { AnimatedCounter, ArcCursor, Camera } from '../components/MotionPrimitives';
import { ZioMascot } from '../components/ZioMascot';

const TOOL_CARDS = [
  {
    tool: 'search_products()',
    title: 'Catálogo y disponibilidad real',
    detail: '2x Combo Especial ($54.000 c/u) · Disponible',
    sub: 'Ítem agotado (86) bloqueado automáticamente',
    badge: 'PRECIO OFICIAL',
  },
  {
    tool: 'search_knowledge()',
    title: 'Base de conocimiento (RAG)',
    detail: 'Cobertura domicilio verificada · 35 min',
    sub: 'Medios de pago: Nequi, tarjeta y efectivo',
    badge: 'POLÍTICA REAL',
  },
  {
    tool: 'calculate_order()',
    title: 'Cálculo exacto sin errores',
    detail: 'Subtotal $108.000 + Envío $6.000 = $114.000',
    sub: 'Validado contra base de datos Supabase',
    badge: '0% ALUCINACIÓN',
  },
];

export const Scene2BrainRag: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleIn = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const btnPress =
    frame >= 96 && frame <= 106
      ? interpolate(frame, [96, 100, 106], [1, 0.96, 1])
      : 1;

  return (
    <Camera fromScale={1} toScale={1.03} fromX={-10} toX={10} durationInFrames={180}>
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: VIDEO_THEME.colors.ink,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '84px 72px 54px 72px',
          fontFamily: VIDEO_THEME.fonts.sans,
          boxSizing: 'border-box',
          position: 'relative',
          gap: 32,
        }}
      >
        {/* Top Row: Zio + Headline + Latency Counter */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 28,
            transform: `translateY(${interpolate(titleIn, [0, 1], [20, 0])}px)`,
            opacity: titleIn,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
            <ZioMascot size={126} mood="thinking" accessory="bolt" />
            <div>
              <div
                style={{
                  fontSize: 38,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  letterSpacing: '-0.03em',
                  lineHeight: 1.1,
                }}
              >
                Consulta tus precios y políticas reales.
              </div>
              <div
                style={{
                  fontSize: 18,
                  color: '#D1D5DB',
                  marginTop: 8,
                  fontWeight: 500,
                }}
              >
                Nunca inventa precios ni promete productos agotados.
              </div>
            </div>
          </div>

          <div
            style={{
              backgroundColor: VIDEO_THEME.colors.yellow,
              borderRadius: 20,
              padding: '16px 24px',
              textAlign: 'right',
              minWidth: 195,
              transform: `scale(${btnPress})`,
            }}
          >
            <div
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: VIDEO_THEME.colors.ink,
                opacity: 0.72,
              }}
            >
              TIEMPO DE RESPUESTA
            </div>
            <div
              style={{
                fontSize: 36,
                fontWeight: 900,
                fontFamily: VIDEO_THEME.fonts.mono,
                color: VIDEO_THEME.colors.ink,
              }}
            >
              <AnimatedCounter
                from={0}
                to={1.1}
                startFrame={20}
                durationFrames={34}
                decimals={1}
                suffix="s"
              />
            </div>
          </div>
        </div>

        {/* 3 Staggered Tool Execution Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 22 }}>
          {TOOL_CARDS.map((card, index) => {
            const cardSpring = spring({
              frame: frame - (16 + index * 14),
              fps,
              config: { damping: 14, stiffness: 130 },
            });
            const checkSpring = spring({
              frame: frame - (54 + index * 14),
              fps,
              config: { damping: 13, stiffness: 150 },
            });

            return (
              <div
                key={card.tool}
                style={{
                  backgroundColor: '#1B1E22',
                  border: `2px solid ${checkSpring > 0.5 ? VIDEO_THEME.colors.yellow : '#2E333A'}`,
                  borderRadius: 22,
                  padding: '24px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 18,
                  minHeight: 270,
                  transform: `translateY(${interpolate(cardSpring, [0, 1], [32, 0])}px) scale(${interpolate(cardSpring, [0, 1], [0.95, 1])})`,
                  opacity: cardSpring,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: VIDEO_THEME.fonts.mono,
                        fontSize: 13,
                        fontWeight: 700,
                        color: VIDEO_THEME.colors.yellow,
                        backgroundColor: 'rgba(255, 210, 51, 0.14)',
                        padding: '5px 10px',
                        borderRadius: 8,
                      }}
                    >
                      {card.tool}
                    </span>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        backgroundColor: VIDEO_THEME.colors.whatsappGreen,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transform: `scale(${checkSpring})`,
                        opacity: checkSpring,
                      }}
                    >
                      <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                        <path
                          d="M3 8.5L6.5 12L13 4.5"
                          stroke="#FFFFFF"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </div>

                  <div style={{ fontSize: 20, fontWeight: 800, color: '#FFFFFF', lineHeight: 1.2 }}>
                    {card.title}
                  </div>
                  <div style={{ fontSize: 15, color: '#E5E7EB', lineHeight: 1.45 }}>
                    {card.detail}
                  </div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid #2E333A',
                    paddingTop: 12,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: 12, color: '#9CA3AF' }}>{card.sub}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Arc Cursor clicking validation badge */}
        <ArcCursor
          from={{ x: 420, y: 540 }}
          to={{ x: 1080, y: 185 }}
          startFrame={68}
          moveFrames={26}
          clickFrame={96}
        />
      </div>
    </Camera>
  );
};
