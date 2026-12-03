import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { VIDEO_THEME } from '../theme';

interface ZioMascotProps {
  size?: number;
  mood?: 'happy' | 'listening' | 'thinking' | 'celebrate';
  accessory?: 'bolt' | 'chef' | 'shield';
}

/**
 * "Zio" — Agilizio's signature Yellow WhatsApp Bubble mascot (KlientBoost-inspired vector character)
 */
export const ZioMascot: React.FC<ZioMascotProps> = ({
  size = 140,
  mood = 'happy',
  accessory = 'bolt',
}) => {
  const frame = useCurrentFrame();
  const floatY = Math.sin(frame / 12) * 5;
  const blinkPhase = frame % 90;
  const eyeScaleY = blinkPhase > 84 && blinkPhase < 89 ? 0.15 : 1;
  const wavePulse = interpolate(Math.sin(frame / 5), [-1, 1], [0.85, 1.15]);

  return (
    <div
      style={{
        width: size,
        height: size,
        transform: `translateY(${floatY}px)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 160 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft drop shadow */}
        <ellipse cx="80" cy="146" rx="42" ry="8" fill="#111315" fillOpacity="0.1" />

        {/* Listening sound rings */}
        {mood === 'listening' && (
          <g style={{ transformOrigin: '80px 82px', transform: `scale(${wavePulse})` }}>
            <circle
              cx="80"
              cy="82"
              r="68"
              stroke={VIDEO_THEME.colors.yellowDeep}
              strokeWidth="3"
              strokeDasharray="8 8"
              opacity="0.55"
            />
          </g>
        )}

        {/* Accessory: Chef hat or Meta shield */}
        {accessory === 'chef' && (
          <g transform="translate(46, 4)">
            <path
              d="M14 34C6 34 2 27 4 20C5 15 10 12 15 13C18 6 26 2 34 2C42 2 50 6 53 13C58 12 63 15 64 20C66 27 62 34 54 34H14Z"
              fill="#FFFFFF"
              stroke={VIDEO_THEME.colors.ink}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <rect
              x="14"
              y="32"
              width="40"
              height="10"
              rx="3"
              fill={VIDEO_THEME.colors.yellowSoft}
              stroke={VIDEO_THEME.colors.ink}
              strokeWidth="3.5"
            />
          </g>
        )}

        {/* Main Yellow WhatsApp Speech Bubble Body */}
        <path
          d="M80 28C49.07 28 24 50.83 24 79C24 91.2 28.7 102.4 36.6 111.1L29 135L55.2 126.2C62.8 128.7 71.2 130 80 130C110.93 130 136 107.17 136 79C136 50.83 110.93 28 80 28Z"
          fill={VIDEO_THEME.colors.yellow}
          stroke={VIDEO_THEME.colors.ink}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />

        {/* Highlight sheen */}
        <path
          d="M44 52C52 42 66 37 80 37"
          stroke="#FFFDF7"
          strokeWidth="4.5"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* Rosy cheeks */}
        <ellipse cx="52" cy="87" rx="7" ry="4.5" fill="#FF9F43" opacity="0.55" />
        <ellipse cx="108" cy="87" rx="7" ry="4.5" fill="#FF9F43" opacity="0.55" />

        {/* Expressive Eyes */}
        <g style={{ transformOrigin: '62px 74px', transform: `scaleY(${eyeScaleY})` }}>
          <ellipse cx="62" cy="74" rx="6.5" ry="8" fill={VIDEO_THEME.colors.ink} />
          <circle cx="64.5" cy="71" r="2.2" fill="#FFFFFF" />
        </g>
        <g style={{ transformOrigin: '98px 74px', transform: `scaleY(${eyeScaleY})` }}>
          <ellipse cx="98" cy="74" rx="6.5" ry="8" fill={VIDEO_THEME.colors.ink} />
          <circle cx="100.5" cy="71" r="2.2" fill="#FFFFFF" />
        </g>

        {/* Mouth by Mood */}
        {mood === 'celebrate' ? (
          <path
            d="M66 89C69 101 91 101 94 89H66Z"
            fill={VIDEO_THEME.colors.ink}
            stroke={VIDEO_THEME.colors.ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ) : mood === 'thinking' ? (
          <path
            d="M70 93C75 90 85 90 90 93"
            stroke={VIDEO_THEME.colors.ink}
            strokeWidth="4"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M67 89C71 98 89 98 93 89"
            stroke={VIDEO_THEME.colors.ink}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
        )}

        {/* Signature Speed Bolt Badge */}
        {accessory === 'bolt' && (
          <g transform="translate(106, 20)">
            <circle
              cx="18"
              cy="18"
              r="18"
              fill={VIDEO_THEME.colors.ink}
              stroke="#FFFDF7"
              strokeWidth="3"
            />
            <path
              d="M20 7L10 20H18L16 29L26 16H18L20 7Z"
              fill={VIDEO_THEME.colors.yellow}
            />
          </g>
        )}

        {/* Official Shield Badge */}
        {accessory === 'shield' && (
          <g transform="translate(104, 18)">
            <circle
              cx="19"
              cy="19"
              r="19"
              fill={VIDEO_THEME.colors.whatsappGreen}
              stroke="#FFFDF7"
              strokeWidth="3"
            />
            <path
              d="M12 19.5L17 24.5L27 14"
              stroke="#FFFFFF"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}
      </svg>
    </div>
  );
};
