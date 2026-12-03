export const VIDEO_THEME = {
  fps: 30,
  width: 1280,
  height: 800,
  durationInFrames: 720, // 24.0 seconds exact (4 scenes x 6s)
  colors: {
    yellow: '#FFD233',
    yellowDeep: '#F5B800',
    yellowSoft: '#FFF7D6',
    canvas: '#FFFDF7',
    surface: '#FFFFFF',
    subtle: '#F5F2E9',
    ink: '#111315',
    inkMuted: '#4B4E52',
    inkLight: '#7C8086',
    border: '#E7E2D4',
    whatsappGreen: '#16A34A',
    whatsappGreenBg: '#DCFCE7',
    dangerBg: '#FEE2E2',
    dangerText: '#B91C1C',
  },
  fonts: {
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
} as const;
