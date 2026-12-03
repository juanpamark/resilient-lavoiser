import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { VIDEO_THEME } from '../theme';
import { Camera } from '../components/MotionPrimitives';
import { ZioMascot } from '../components/ZioMascot';

const WAVE_BARS = [14, 26, 38, 22, 42, 30, 18, 36, 44, 24, 32, 20, 34, 28, 16];

export const Scene1Inbound: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerIn = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const msg1In = spring({ frame: frame - 14, fps, config: { damping: 14, stiffness: 120 } });
  const msg2In = spring({ frame: frame - 42, fps, config: { damping: 14, stiffness: 120 } });
  const zioIn = spring({ frame: frame - 24, fps, config: { damping: 13, stiffness: 110 } });
  const pillIn = spring({ frame: frame - 78, fps, config: { damping: 15, stiffness: 120 } });

  return (
    <Camera fromScale={1} toScale={1.03} durationInFrames={180}>
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: VIDEO_THEME.colors.canvas,
          backgroundImage:
            'radial-gradient(#E7E2D4 1.2px, transparent 1.2px)',
          backgroundSize: '28px 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '84px 72px 56px 72px',
          fontFamily: VIDEO_THEME.fonts.sans,
          boxSizing: 'border-box',
          gap: 56,
        }}
      >
        {/* Left: Yellow WhatsApp Phone Mockup */}
        <div
          style={{
            width: 560,
            backgroundColor: VIDEO_THEME.colors.surface,
            borderRadius: 28,
            border: `3px solid ${VIDEO_THEME.colors.ink}`,
            boxShadow: '0 22px 48px rgba(17,19,21,0.12)',
            overflow: 'hidden',
            transform: `translateY(${interpolate(headerIn, [0, 1], [28, 0])}px)`,
            opacity: headerIn,
          }}
        >
          {/* Yellow WhatsApp Header */}
          <div
            style={{
              backgroundColor: VIDEO_THEME.colors.yellow,
              borderBottom: `2.5px solid ${VIDEO_THEME.colors.ink}`,
              padding: '18px 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: VIDEO_THEME.colors.ink,
                  color: VIDEO_THEME.colors.yellow,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: 20,
                }}
              >
                A
              </div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 800, color: VIDEO_THEME.colors.ink }}>
                  Tu Negocio · WhatsApp
                </div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: VIDEO_THEME.colors.ink,
                    opacity: 0.78,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      backgroundColor: VIDEO_THEME.colors.whatsappGreen,
                      display: 'inline-block',
                    }}
                  />
                  Agente Agilizio en línea 24/7
                </div>
              </div>
            </div>
            <span
              style={{
                fontFamily: VIDEO_THEME.fonts.mono,
                fontSize: 12,
                fontWeight: 700,
                backgroundColor: VIDEO_THEME.colors.ink,
                color: VIDEO_THEME.colors.yellow,
                padding: '5px 10px',
                borderRadius: 999,
              }}
            >
              19:42 · HORA PICO
            </span>
          </div>

          {/* Chat Bubbles */}
          <div
            style={{
              padding: '24px 22px',
              backgroundColor: '#FAF7EE',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              minHeight: 370,
            }}
          >
            {/* Customer Text Bubble */}
            <div
              style={{
                alignSelf: 'flex-start',
                maxWidth: '86%',
                backgroundColor: '#FFFFFF',
                border: `2px solid ${VIDEO_THEME.colors.border}`,
                borderRadius: '18px 18px 18px 4px',
                padding: '14px 18px',
                transform: `translateY(${interpolate(msg1In, [0, 1], [18, 0])}px) scale(${interpolate(msg1In, [0, 1], [0.95, 1])})`,
                opacity: msg1In,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: VIDEO_THEME.colors.inkLight, marginBottom: 4 }}>
                Camila · Cliente
              </div>
              <div style={{ fontSize: 17, lineHeight: 1.4, color: VIDEO_THEME.colors.ink, fontWeight: 500 }}>
                ¡Hola! ¿Tienen disponibilidad hoy a las 7:30 PM y me envían 2 combos especiales?
              </div>
            </div>

            {/* Customer Voice Note Bubble */}
            <div
              style={{
                alignSelf: 'flex-start',
                width: '84%',
                backgroundColor: '#FFFFFF',
                border: `2px solid ${VIDEO_THEME.colors.ink}`,
                borderRadius: '18px 18px 18px 4px',
                padding: '14px 18px',
                boxShadow: '0 8px 20px rgba(17,19,21,0.06)',
                transform: `translateY(${interpolate(msg2In, [0, 1], [18, 0])}px) scale(${interpolate(msg2In, [0, 1], [0.95, 1])})`,
                opacity: msg2In,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 10,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700, color: VIDEO_THEME.colors.ink }}>
                  Nota de voz recibida
                </span>
                <span
                  style={{
                    fontFamily: VIDEO_THEME.fonts.mono,
                    fontSize: 12,
                    fontWeight: 700,
                    color: VIDEO_THEME.colors.inkMuted,
                  }}
                >
                  0:08
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    backgroundColor: VIDEO_THEME.colors.yellow,
                    border: `2px solid ${VIDEO_THEME.colors.ink}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <svg width="14" height="16" viewBox="0 0 14 16" fill="none">
                    <path d="M2 1.5L12.5 8L2 14.5V1.5Z" fill={VIDEO_THEME.colors.ink} />
                  </svg>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, height: 42, flex: 1 }}>
                  {WAVE_BARS.map((h, i) => {
                    const dynamicH = Math.max(
                      8,
                      h * (0.65 + 0.35 * Math.sin(frame / 3.5 + i * 0.6))
                    );
                    const active = i < ((frame - 45) / 5) % WAVE_BARS.length;
                    return (
                      <div
                        key={i}
                        style={{
                          width: 5,
                          height: dynamicH,
                          borderRadius: 99,
                          backgroundColor: active
                            ? VIDEO_THEME.colors.ink
                            : '#D8D3C4',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Listening Pill */}
            <div
              style={{
                alignSelf: 'flex-end',
                backgroundColor: VIDEO_THEME.colors.yellow,
                border: `2px solid ${VIDEO_THEME.colors.ink}`,
                borderRadius: 999,
                padding: '8px 16px',
                fontSize: 14,
                fontWeight: 800,
                color: VIDEO_THEME.colors.ink,
                transform: `translateY(${interpolate(pillIn, [0, 1], [14, 0])}px)`,
                opacity: pillIn,
              }}
            >
              Zio entendió el audio en 0.6s
            </div>
          </div>
        </div>

        {/* Right: Mascot Zio + Clear Narrative */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 20,
            transform: `translateY(${interpolate(zioIn, [0, 1], [24, 0])}px)`,
            opacity: zioIn,
          }}
        >
          <ZioMascot size={172} mood="listening" accessory="bolt" />
          <div
            style={{
              fontSize: 42,
              fontWeight: 900,
              lineHeight: 1.08,
              letterSpacing: '-0.03em',
              color: VIDEO_THEME.colors.ink,
            }}
          >
            Entiende texto, notas de voz y fotos al instante.
          </div>
          <div
            style={{
              fontSize: 20,
              lineHeight: 1.45,
              color: VIDEO_THEME.colors.inkMuted,
              fontWeight: 500,
            }}
          >
            Aunque entren 20 chats a la vez, ningún cliente espera ni se pierde una venta.
          </div>
        </div>
      </div>
    </Camera>
  );
};
