import React from 'react';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { VIDEO_THEME } from '../theme';

export const Camera: React.FC<{
  children: React.ReactNode;
  fromScale?: number;
  toScale?: number;
  fromX?: number;
  toX?: number;
  durationInFrames?: number;
}> = ({
  children,
  fromScale = 1,
  toScale = 1.035,
  fromX = 0,
  toX = 0,
  durationInFrames = 180,
}) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, durationInFrames], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = interpolate(progress, [0, 1], [fromScale, toScale]);
  const tx = interpolate(progress, [0, 1], [fromX, toX]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        transform: `translate3d(${tx}px, 0, 0) scale(${scale})`,
        transformOrigin: 'center center',
      }}
    >
      {children}
    </div>
  );
};

export const AnimatedCounter: React.FC<{
  from: number;
  to: number;
  startFrame: number;
  durationFrames?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}> = ({
  from,
  to,
  startFrame,
  durationFrames = 30,
  prefix = '',
  suffix = '',
  decimals = 0,
}) => {
  const frame = useCurrentFrame();
  const progress = interpolate(
    frame,
    [startFrame, startFrame + durationFrames],
    [0, 1],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );
  const val = from + (to - from) * progress;
  const formatted =
    decimals > 0
      ? val.toFixed(decimals)
      : Math.round(val).toLocaleString('es-CO');

  return (
    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

/**
 * Curved-arc cursor following quadratic bezier path + click micro-press
 */
export const ArcCursor: React.FC<{
  from: { x: number; y: number };
  to: { x: number; y: number };
  startFrame: number;
  moveFrames?: number;
  clickFrame?: number;
}> = ({ from, to, startFrame, moveFrames = 26, clickFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (frame < startFrame - 2) return null;

  const t = interpolate(frame, [startFrame, startFrame + moveFrames], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Quadratic bezier control point offset by 15% perpendicular arc
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2 - Math.abs(to.x - from.x) * 0.16 - 24;

  const x = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * midX + t * t * to.x;
  const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * midY + t * t * to.y;

  let clickScale = 1;
  if (clickFrame !== undefined && frame >= clickFrame && frame <= clickFrame + 10) {
    clickScale = interpolate(
      frame,
      [clickFrame, clickFrame + 4, clickFrame + 10],
      [1, 0.88, 1],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
    );
  }

  const appear = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 16, stiffness: 180 },
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        transform: `translate3d(${x}px, ${y}px, 0) scale(${clickScale * Math.min(1, appear + 0.1)})`,
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
        <path
          d="M7 4L27 16L17.5 18.5L14 28L7 4Z"
          fill={VIDEO_THEME.colors.ink}
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
