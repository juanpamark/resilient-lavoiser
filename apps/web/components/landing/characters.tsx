'use client';

import * as React from 'react';

export type ZioVariant =
  | 'default'
  | 'chef'
  | 'clinic'
  | 'retail'
  | 'pro'
  | 'shield'
  | 'audio';

interface CharacterProps {
  size?: number;
  className?: string;
}

/**
 * "Zio" — Agilizio's signature Yellow WhatsApp Bubble mascot (KlientBoost-inspired vector character)
 */
export function ZioCharacter({
  size = 72,
  variant = 'default',
  className = '',
  floating = true,
}: CharacterProps & { variant?: ZioVariant; floating?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={[floating ? 'animate-zio-float' : '', className].join(' ')}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <ellipse cx="80" cy="146" rx="38" ry="7" fill="#111315" fillOpacity="0.1" />

      {/* Top role accessory */}
      {variant === 'chef' && (
        <g transform="translate(46, 4)">
          <path
            d="M14 34C6 34 2 27 4 20C5 15 10 12 15 13C18 6 26 2 34 2C42 2 50 6 53 13C58 12 63 15 64 20C66 27 62 34 54 34H14Z"
            fill="#FFFFFF"
            stroke="#111315"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <rect
            x="14"
            y="32"
            width="40"
            height="10"
            rx="3"
            fill="#FFF7D6"
            stroke="#111315"
            strokeWidth="4"
          />
        </g>
      )}

      {variant === 'clinic' && (
        <g transform="translate(56, 8)">
          <rect
            x="2"
            y="4"
            width="44"
            height="28"
            rx="8"
            fill="#FFFFFF"
            stroke="#111315"
            strokeWidth="4"
          />
          <path
            d="M24 11V25M17 18H31"
            stroke="#16A34A"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {variant === 'retail' && (
        <g transform="translate(55, 6)">
          <path
            d="M14 14V11C14 6 18 2 25 2C32 2 36 6 36 11V14"
            stroke="#111315"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <rect
            x="6"
            y="14"
            width="38"
            height="24"
            rx="6"
            fill="#FFFFFF"
            stroke="#111315"
            strokeWidth="4"
          />
          <circle cx="19" cy="24" r="2.5" fill="#111315" />
          <circle cx="31" cy="24" r="2.5" fill="#111315" />
        </g>
      )}

      {variant === 'pro' && (
        <g transform="translate(52, 10)">
          <rect
            x="4"
            y="10"
            width="48"
            height="26"
            rx="6"
            fill="#111315"
            stroke="#111315"
            strokeWidth="3.5"
          />
          <path
            d="M20 10V6C20 4 22 3 24 3H32C34 3 36 4 36 6V10"
            stroke="#111315"
            strokeWidth="4"
          />
          <rect x="23" y="20" width="10" height="5" rx="1.5" fill="#FFD233" />
        </g>
      )}

      {/* Main Yellow WhatsApp Speech Bubble Body */}
      <path
        d="M80 30C49.07 30 24 52.39 24 80C24 91.9 28.7 102.9 36.6 111.5L29 135L55.2 126.4C62.8 128.8 71.2 130 80 130C110.93 130 136 107.61 136 80C136 52.39 110.93 30 80 30Z"
        fill="#FFD233"
        stroke="#111315"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />

      {/* Gloss Highlight */}
      <path
        d="M44 53C52 43 66 38 80 38"
        stroke="#FFFDF7"
        strokeWidth="4.5"
        strokeLinecap="round"
        opacity="0.75"
      />

      {/* Cheeks */}
      <ellipse cx="52" cy="88" rx="7" ry="4.5" fill="#F97316" opacity="0.38" />
      <ellipse cx="108" cy="88" rx="7" ry="4.5" fill="#F97316" opacity="0.38" />

      {/* Eyes */}
      <ellipse cx="62" cy="75" rx="6.5" ry="8" fill="#111315" />
      <circle cx="64.5" cy="72" r="2.2" fill="#FFFFFF" />
      <ellipse cx="98" cy="75" rx="6.5" ry="8" fill="#111315" />
      <circle cx="100.5" cy="72" r="2.2" fill="#FFFFFF" />

      {/* Happy Smile */}
      <path
        d="M67 90C71 99 89 99 93 90"
        stroke="#111315"
        strokeWidth="4.5"
        strokeLinecap="round"
      />

      {/* Side Badge */}
      {variant === 'shield' ? (
        <g transform="translate(106, 20)">
          <circle cx="18" cy="18" r="18" fill="#16A34A" stroke="#FFFDF7" strokeWidth="3" />
          <path
            d="M11 18.5L16 23.5L26 13"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : variant === 'audio' ? (
        <g transform="translate(106, 20)">
          <circle cx="18" cy="18" r="18" fill="#111315" stroke="#FFFDF7" strokeWidth="3" />
          <path
            d="M12 18V18M16 13V23M20 10V26M24 15V21"
            stroke="#FFD233"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g transform="translate(106, 20)">
          <circle cx="18" cy="18" r="18" fill="#111315" stroke="#FFFDF7" strokeWidth="3" />
          <path d="M20 7L10 20H18L16 29L26 16H18L20 7Z" fill="#FFD233" />
        </g>
      )}
    </svg>
  );
}

/**
 * KlientBoost-style anthropomorphic Mini Character: Smiling Voice Note
 */
export function VoiceNoteBuddy({ size = 56, className = '' }: CharacterProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="10"
        y="22"
        width="76"
        height="52"
        rx="26"
        fill="#FFD233"
        stroke="#111315"
        strokeWidth="3.5"
      />
      <circle cx="33" cy="44" r="3.5" fill="#111315" />
      <circle cx="51" cy="44" r="3.5" fill="#111315" />
      <path
        d="M36 54C39 58 45 58 48 54"
        stroke="#111315"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M64 38V58M71 42V54M77 45V51"
        stroke="#111315"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * KlientBoost-style Mini Character: Smiling Menu / Knowledge Document
 */
export function MenuDocBuddy({ size = 56, className = '' }: CharacterProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="18"
        y="12"
        width="56"
        height="72"
        rx="14"
        fill="#FFF7D6"
        stroke="#111315"
        strokeWidth="3.5"
      />
      <path d="M30 30H54" stroke="#111315" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="38" cy="48" r="3.5" fill="#111315" />
      <circle cx="54" cy="48" r="3.5" fill="#111315" />
      <path
        d="M40 58C43 62 49 62 52 58"
        stroke="#111315"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="70" cy="70" r="14" fill="#FFD233" stroke="#111315" strokeWidth="3.5" />
      <path
        d="M64 70.5L68 74.5L76 66"
        stroke="#111315"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * KlientBoost-style Mini Character: Happy Order & Calendar Buddy
 */
export function OrderTicketBuddy({ size = 56, className = '' }: CharacterProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="14"
        y="18"
        width="68"
        height="62"
        rx="14"
        fill="#FFFFFF"
        stroke="#111315"
        strokeWidth="3.5"
      />
      <path
        d="M14 32C14 24.27 20.27 18 28 18H68C75.73 18 82 24.27 82 32V36H14V32Z"
        fill="#FFD233"
        stroke="#111315"
        strokeWidth="3.5"
      />
      <path d="M32 12V24M64 12V24" stroke="#111315" strokeWidth="4" strokeLinecap="round" />
      <circle cx="38" cy="54" r="3.5" fill="#111315" />
      <circle cx="58" cy="54" r="3.5" fill="#111315" />
      <path
        d="M41 64C44.5 68 51.5 68 55 64"
        stroke="#111315"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * KlientBoost-style Mini Character: Friendly Meta Official Shield Buddy
 */
export function ShieldMetaBuddy({ size = 56, className = '' }: CharacterProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M48 10L78 22V48C78 66 64.5 79.5 48 86C31.5 79.5 18 66 18 48V22L48 10Z"
        fill="#FFD233"
        stroke="#111315"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="39" cy="44" r="3.5" fill="#111315" />
      <circle cx="57" cy="44" r="3.5" fill="#111315" />
      <path
        d="M41 55C44.5 59.5 51.5 59.5 55 55"
        stroke="#111315"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="72" cy="70" r="13" fill="#16A34A" stroke="#111315" strokeWidth="3" />
      <path
        d="M66.5 70.5L70.2 74.2L77.5 66.5"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * KlientBoost-style Mini Character: 5-Minute Stopwatch Buddy
 */
export function RocketTimerBuddy({ size = 56, className = '' }: CharacterProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M40 12H56M48 12V22" stroke="#111315" strokeWidth="4" strokeLinecap="round" />
      <circle
        cx="48"
        cy="54"
        r="30"
        fill="#FFD233"
        stroke="#111315"
        strokeWidth="3.5"
      />
      <circle cx="38" cy="50" r="3.5" fill="#111315" />
      <circle cx="58" cy="50" r="3.5" fill="#111315" />
      <path
        d="M41 61C44.5 65 51.5 65 55 61"
        stroke="#111315"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M74 26L82 34"
        stroke="#111315"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
