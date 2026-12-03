'use client';

import * as React from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';

interface Chapter {
  id: number;
  label: string;
  startSec: number;
  endSec: number;
}

const VIDEO_CHAPTERS: Chapter[] = [
  { id: 1, label: '01 · Audio y texto', startSec: 0, endSec: 6 },
  { id: 2, label: '02 · Catálogo y RAG', startSec: 6, endSec: 12 },
  { id: 3, label: '03 · Pedido y cita', startSec: 12, endSec: 18 },
  { id: 4, label: '04 · Control 1-clic', startSec: 18, endSec: 24 },
];

export function HeroProcessShowcase() {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(true);
  const [activeChapterId, setActiveChapterId] = React.useState(1);

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const t = vid.currentTime;
    const current =
      VIDEO_CHAPTERS.find(c => t >= c.startSec && t < c.endSec) ||
      VIDEO_CHAPTERS[VIDEO_CHAPTERS.length - 1]!;
    setActiveChapterId(current.id);
  };

  const handleSeekChapter = (chapter: Chapter) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = chapter.startSec + 0.05;
    setActiveChapterId(chapter.id);
    if (vid.paused) {
      vid.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleTogglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const handleRestart = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = 0;
    vid.play().catch(() => {});
    setIsPlaying(true);
    setActiveChapterId(1);
  };

  return (
    <div className="rounded-2xl border-2 border-[#111315] bg-[#111315] shadow-[0_22px_50px_rgba(17,19,21,0.16)] overflow-hidden">
      {/* Solar Studio Window Bar */}
      <div className="bg-[#FFD233] border-b-2 border-[#111315] px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#111315]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#111315]/30" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#111315]/30" />
          <span className="ml-1.5 text-xs font-bold tracking-tight text-[#111315]">
            Cómo vende Agilizio en 24 segundos
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pausar demostración' : 'Reproducir demostración'}
            className="h-7 px-2.5 rounded-md bg-[#111315] text-[#FFD233] text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#23272B] transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? 'Pausar' : 'Ver'}</span>
          </button>
          <button
            type="button"
            onClick={handleRestart}
            aria-label="Reiniciar demostración"
            className="h-7 w-7 rounded-md bg-[#111315]/10 hover:bg-[#111315]/20 text-[#111315] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Rendered Remotion MP4 Process Video */}
      <div className="relative aspect-[16/10] w-full bg-[#FFFDF7] overflow-hidden">
        <video
          ref={videoRef}
          src="/videos/agilizio-process.mp4"
          poster="/videos/agilizio-process-poster.png"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onTimeUpdate={handleTimeUpdate}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="w-full h-full object-cover block"
        />
      </div>

      {/* Interactive Chapter Selector */}
      <div className="bg-[#111315] px-3 py-2.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {VIDEO_CHAPTERS.map(ch => {
          const active = ch.id === activeChapterId;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleSeekChapter(ch)}
              className={[
                'px-2.5 py-1.5 rounded-lg text-[11px] font-mono metric-mono font-semibold text-left transition-colors cursor-pointer truncate',
                active
                  ? 'bg-[#FFD233] text-[#111315]'
                  : 'bg-white/[0.06] text-white/70 hover:bg-white/[0.12] hover:text-white',
              ].join(' ')}
            >
              {ch.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
