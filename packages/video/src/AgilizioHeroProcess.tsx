import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { VIDEO_THEME } from './theme';
import { Scene1Inbound } from './scenes/Scene1Inbound';
import { Scene2BrainRag } from './scenes/Scene2BrainRag';
import { Scene3OrderConfirm } from './scenes/Scene3OrderConfirm';
import { Scene4CoexistenceOutro } from './scenes/Scene4CoexistenceOutro';

const CHAPTERS = [
  { id: 1, label: '01 · Audio y texto', start: 0, end: 180 },
  { id: 2, label: '02 · Catálogo y RAG', start: 180, end: 360 },
  { id: 3, label: '03 · Pedido y cita', start: 360, end: 540 },
  { id: 4, label: '04 · Control 1-clic', start: 540, end: 720 },
];

export const AgilizioHeroProcess: React.FC = () => {
  const frame = useCurrentFrame();
  const isDarkScene = frame >= 180 && frame < 360;
  const isFinalOutro = frame >= 635;

  return (
    <AbsoluteFill style={{ backgroundColor: VIDEO_THEME.colors.canvas }}>
      <Sequence from={0} durationInFrames={180}>
        <Scene1Inbound />
      </Sequence>
      <Sequence from={180} durationInFrames={180}>
        <Scene2BrainRag />
      </Sequence>
      <Sequence from={360} durationInFrames={180}>
        <Scene3OrderConfirm />
      </Sequence>
      <Sequence from={540} durationInFrames={180}>
        <Scene4CoexistenceOutro />
      </Sequence>

      {/* Top Subtle Chapter Progress Indicator (hidden during final brand lockup) */}
      {!isFinalOutro && (
        <div
          style={{
            position: 'absolute',
            top: 24,
            left: 56,
            right: 56,
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 12,
            fontFamily: VIDEO_THEME.fonts.mono,
            zIndex: 50,
          }}
        >
          {CHAPTERS.map(ch => {
            const pct =
              frame < ch.start
                ? 0
                : frame >= ch.end
                  ? 100
                  : ((frame - ch.start) / (ch.end - ch.start)) * 100;
            const active = frame >= ch.start && frame < ch.end;

            return (
              <div key={ch.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div
                  style={{
                    height: 5,
                    borderRadius: 99,
                    backgroundColor: isDarkScene
                      ? 'rgba(255,255,255,0.18)'
                      : 'rgba(17,19,21,0.12)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${pct}%`,
                      backgroundColor: isDarkScene
                        ? VIDEO_THEME.colors.yellow
                        : VIDEO_THEME.colors.ink,
                    }}
                  />
                </div>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: active ? 800 : 600,
                    color: isDarkScene
                      ? active
                        ? VIDEO_THEME.colors.yellow
                        : 'rgba(255,255,255,0.5)'
                      : active
                        ? VIDEO_THEME.colors.ink
                        : 'rgba(17,19,21,0.45)',
                  }}
                >
                  {ch.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};
