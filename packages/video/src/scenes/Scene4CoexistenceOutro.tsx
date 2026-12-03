import React from 'react';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { VIDEO_THEME } from '../theme';
import { ArcCursor, Camera } from '../components/MotionPrimitives';
import { ZioMascot } from '../components/ZioMascot';

export const Scene4CoexistenceOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // First half (frames 0-92): Coexistence / 1-click Human Handoff
  // Second half (frames 92-180): Bold Solar Yellow Logo & 5-minute Payoff
  const clickFrame = 46;
  const isHumanActive = frame >= clickFrame + 4;
  const switchKnobX = interpolate(
    frame,
    [clickFrame, clickFrame + 10],
    [0, 32],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  const outroProgress = spring({
    frame: frame - 92,
    fps,
    config: { damping: 14, stiffness: 110 },
  });

  const panelIn = spring({ frame, fps, config: { damping: 15, stiffness: 120 } });

  return (
    <Camera fromScale={1} toScale={1.03} durationInFrames={180}>
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: VIDEO_THEME.colors.canvas,
          position: 'relative',
          fontFamily: VIDEO_THEME.fonts.sans,
          overflow: 'hidden',
        }}
      >
        {/* Part A: Coexistence / Human Handoff Card */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '84px 72px 54px 72px',
            gap: 28,
            opacity: interpolate(outroProgress, [0, 0.5], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
            transform: `scale(${interpolate(outroProgress, [0, 1], [1, 0.94])})`,
          }}
        >
          <div
            style={{
              width: 860,
              backgroundColor: '#FFFFFF',
              border: `3px solid ${VIDEO_THEME.colors.ink}`,
              borderRadius: 28,
              padding: '34px 40px',
              boxShadow: '0 22px 48px rgba(17,19,21,0.1)',
              display: 'flex',
              flexDirection: 'column',
              gap: 26,
              transform: `translateY(${interpolate(panelIn, [0, 1], [24, 0])}px)`,
              opacity: panelIn,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <ZioMascot size={92} mood="happy" accessory="shield" />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: VIDEO_THEME.colors.whatsappGreen }}>
                    COEXISTENCIA OFICIAL META CLOUD API
                  </div>
                  <div style={{ fontSize: 30, fontWeight: 900, color: VIDEO_THEME.colors.ink, marginTop: 2 }}>
                    Toma el control humano en 1 clic
                  </div>
                </div>
              </div>

              {/* Interactive Toggle */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  backgroundColor: isHumanActive ? VIDEO_THEME.colors.yellow : '#F3F1EC',
                  border: `2.5px solid ${VIDEO_THEME.colors.ink}`,
                  padding: '10px 18px',
                  borderRadius: 999,
                }}
              >
                <span style={{ fontSize: 15, fontWeight: 800, color: VIDEO_THEME.colors.ink }}>
                  {isHumanActive ? 'Humano activo' : 'IA activa'}
                </span>
                <div
                  style={{
                    width: 64,
                    height: 32,
                    borderRadius: 999,
                    backgroundColor: isHumanActive
                      ? VIDEO_THEME.colors.ink
                      : VIDEO_THEME.colors.whatsappGreen,
                    padding: 4,
                    boxSizing: 'border-box',
                  }}
                >
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      backgroundColor: '#FFFFFF',
                      transform: `translateX(${switchKnobX}px)`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#FAF7EE',
                border: `2px solid ${VIDEO_THEME.colors.border}`,
                borderRadius: 18,
                padding: '20px 24px',
                fontSize: 18,
                color: VIDEO_THEME.colors.inkMuted,
                lineHeight: 1.5,
              }}
            >
              {isHumanActive ? (
                <strong style={{ color: VIDEO_THEME.colors.ink }}>
                  IA silenciada automáticamente. Puedes escribir desde tu celular o desde la bandeja compartida sin pisarte con el bot.
                </strong>
              ) : (
                <span>
                  Usa tu mismo número de WhatsApp Business sin riesgo de baneo. Si intervienes en un chat, Zio se pausa al instante.
                </span>
              )}
            </div>
          </div>

          <ArcCursor
            from={{ x: 460, y: 560 }}
            to={{ x: 960, y: 315 }}
            startFrame={16}
            moveFrames={26}
            clickFrame={clickFrame}
          />
        </div>

        {/* Part B: Bold Solar Yellow Payoff & Brand Lockup */}
        {frame >= 88 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: VIDEO_THEME.colors.yellow,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 20,
              padding: '64px 72px',
              opacity: outroProgress,
              transform: `scale(${interpolate(outroProgress, [0, 1], [0.95, 1])})`,
            }}
          >
            <ZioMascot size={178} mood="celebrate" accessory="bolt" />
            <div
              style={{
                fontSize: 56,
                fontWeight: 900,
                letterSpacing: '-0.04em',
                color: VIDEO_THEME.colors.ink,
                textAlign: 'center',
                lineHeight: 1.05,
              }}
            >
              agilizio
            </div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 800,
                color: VIDEO_THEME.colors.ink,
                textAlign: 'center',
                maxWidth: 760,
              }}
            >
              Tu agente de WhatsApp vendiendo en 5 minutos.
            </div>
            <div
              style={{
                marginTop: 8,
                backgroundColor: VIDEO_THEME.colors.ink,
                color: VIDEO_THEME.colors.yellow,
                padding: '12px 26px',
                borderRadius: 999,
                fontSize: 16,
                fontWeight: 800,
                fontFamily: VIDEO_THEME.fonts.mono,
              }}
            >
              PRUEBA GRATIS 14 DÍAS · SIN TARJETA
            </div>
          </div>
        )}
      </div>
    </Camera>
  );
};
