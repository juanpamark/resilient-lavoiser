import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { VIDEO_THEME } from '../theme';
import { AnimatedCounter, Camera } from '../components/MotionPrimitives';
import { ZioMascot } from '../components/ZioMascot';

export const Scene3OrderConfirm: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const leftIn = spring({ frame: frame - 6, fps, config: { damping: 14, stiffness: 120 } });
  const rightIn = spring({ frame: frame - 18, fps, config: { damping: 14, stiffness: 120 } });
  const aptIn = spring({ frame: frame - 42, fps, config: { damping: 14, stiffness: 120 } });
  const badgePop = spring({ frame: frame - 68, fps, config: { damping: 12, stiffness: 160 } });

  return (
    <Camera fromScale={1} toScale={1.03} durationInFrames={180}>
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: VIDEO_THEME.colors.canvas,
          backgroundImage: 'radial-gradient(#E7E2D4 1.2px, transparent 1.2px)',
          backgroundSize: '28px 28px',
          display: 'grid',
          gridTemplateColumns: '1fr 1.12fr',
          alignItems: 'center',
          gap: 44,
          padding: '84px 72px 54px 72px',
          fontFamily: VIDEO_THEME.fonts.sans,
          boxSizing: 'border-box',
        }}
      >
        {/* Left: Yellow WhatsApp Reply Confirmed */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 26,
            border: `3px solid ${VIDEO_THEME.colors.ink}`,
            boxShadow: '0 18px 40px rgba(17,19,21,0.1)',
            overflow: 'hidden',
            transform: `translateY(${interpolate(leftIn, [0, 1], [24, 0])}px)`,
            opacity: leftIn,
          }}
        >
          <div
            style={{
              backgroundColor: VIDEO_THEME.colors.yellow,
              borderBottom: `2.5px solid ${VIDEO_THEME.colors.ink}`,
              padding: '15px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ fontWeight: 800, fontSize: 16, color: VIDEO_THEME.colors.ink }}>
              Respuesta automática · WhatsApp
            </span>
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                backgroundColor: VIDEO_THEME.colors.whatsappGreen,
                color: '#FFFFFF',
                padding: '4px 10px',
                borderRadius: 999,
              }}
            >
              Enviado ✓✓
            </span>
          </div>

          <div style={{ padding: 22, backgroundColor: '#FAF7EE', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                backgroundColor: VIDEO_THEME.colors.yellowSoft,
                border: `2px solid ${VIDEO_THEME.colors.ink}`,
                borderRadius: '18px 18px 4px 18px',
                padding: '18px 20px',
                fontSize: 16,
                lineHeight: 1.5,
                color: VIDEO_THEME.colors.ink,
                fontWeight: 500,
              }}
            >
              <strong>¡Listo Camila!</strong> Confirmé tu pedido{' '}
              <span style={{ fontFamily: VIDEO_THEME.fonts.mono, fontWeight: 800 }}>#ORD-408</span>{' '}
              (2x Combo Especial · <strong>$114.000 COP</strong>) y tu reserva para hoy a las{' '}
              <strong>7:30 PM</strong>.
              <div
                style={{
                  marginTop: 12,
                  fontSize: 13,
                  color: VIDEO_THEME.colors.inkMuted,
                  fontWeight: 600,
                }}
              >
                Tu equipo ya recibió la notificación en tiempo real.
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <ZioMascot size={104} mood="celebrate" accessory="chef" />
              <div>
                <div style={{ fontSize: 22, fontWeight: 900, color: VIDEO_THEME.colors.ink }}>
                  Venta cerrada 24/7
                </div>
                <div style={{ fontSize: 14, color: VIDEO_THEME.colors.inkMuted, marginTop: 4 }}>
                  Sin comisiones por pedido ni intermediarios.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Operations Board (Orders + Appointments) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            transform: `translateY(${interpolate(rightIn, [0, 1], [28, 0])}px)`,
            opacity: rightIn,
          }}
        >
          {/* Revenue Counter Banner */}
          <div
            style={{
              backgroundColor: VIDEO_THEME.colors.ink,
              borderRadius: 22,
              padding: '22px 26px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              color: '#FFFFFF',
            }}
          >
            <div>
              <div style={{ fontSize: 13, color: VIDEO_THEME.colors.yellow, fontWeight: 800 }}>
                VENTA REGISTRADA EN SUPABASE
              </div>
              <div
                style={{
                  fontSize: 40,
                  fontWeight: 900,
                  fontFamily: VIDEO_THEME.fonts.mono,
                  marginTop: 4,
                }}
              >
                <AnimatedCounter
                  from={0}
                  to={114000}
                  startFrame={24}
                  durationFrames={36}
                  prefix="$"
                  suffix=" COP"
                />
              </div>
            </div>
            <div
              style={{
                backgroundColor: VIDEO_THEME.colors.whatsappGreen,
                color: '#FFFFFF',
                fontWeight: 800,
                fontSize: 14,
                padding: '10px 16px',
                borderRadius: 12,
                transform: `scale(${badgePop})`,
              }}
            >
              Confirmado
            </div>
          </div>

          {/* Order Card */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              border: `2.5px solid ${VIDEO_THEME.colors.ink}`,
              padding: '20px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: VIDEO_THEME.colors.inkLight }}>
                PEDIDO #ORD-408 · DOMICILIO
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, color: VIDEO_THEME.colors.ink, marginTop: 4 }}>
                Camila Mendoza · 2x Combo Especial
              </div>
              <div style={{ fontSize: 14, color: VIDEO_THEME.colors.inkMuted, marginTop: 3 }}>
                Pago acordado: Transferencia Nequi · En preparación
              </div>
            </div>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                backgroundColor: VIDEO_THEME.colors.yellow,
                border: `2px solid ${VIDEO_THEME.colors.ink}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                fontSize: 20,
              }}
            >
              ✓
            </div>
          </div>

          {/* Appointment Card */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              border: `2px solid ${VIDEO_THEME.colors.border}`,
              padding: '18px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              transform: `translateY(${interpolate(aptIn, [0, 1], [18, 0])}px)`,
              opacity: aptIn,
            }}
          >
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: VIDEO_THEME.colors.whatsappGreen }}>
                AGENDA / RESERVA SIN CRUCES
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, color: VIDEO_THEME.colors.ink, marginTop: 4 }}>
                Hoy · 7:30 PM · 4 personas
              </div>
            </div>
            <span
              style={{
                fontFamily: VIDEO_THEME.fonts.mono,
                fontWeight: 800,
                fontSize: 14,
                backgroundColor: VIDEO_THEME.colors.whatsappGreenBg,
                color: '#166534',
                padding: '6px 12px',
                borderRadius: 999,
              }}
            >
              APT-902
            </span>
          </div>
        </div>
      </div>
    </Camera>
  );
};
