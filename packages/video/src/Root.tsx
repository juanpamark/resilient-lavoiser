import React from 'react';
import { Composition } from 'remotion';
import { AgilizioHeroProcess } from './AgilizioHeroProcess';
import { VIDEO_THEME } from './theme';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="AgilizioHeroProcess"
      component={AgilizioHeroProcess}
      durationInFrames={VIDEO_THEME.durationInFrames}
      fps={VIDEO_THEME.fps}
      width={VIDEO_THEME.width}
      height={VIDEO_THEME.height}
    />
  );
};
