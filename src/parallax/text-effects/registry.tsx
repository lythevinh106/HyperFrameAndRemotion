import React from 'react';
import { Layer } from '@kinetographdev/core';
import type { ParallaxSlots, RenderPhase, TextEffectSpec } from '../types';
import { AiSliceTextEffect } from './aiSliceEffects';
import { FontTextEffect } from './fontEffects';

export interface ParallaxTextLayerProps {
  effects: readonly TextEffectSpec[];
  slots: ParallaxSlots;
  width: number;
  height: number;
  fps: number;
  frame: number;
  totalFrames: number;
  phase: RenderPhase;
  revealEndSec: number;
}

export const ParallaxTextLayer: React.FC<ParallaxTextLayerProps> = ({
  effects,
  slots,
  width,
  height,
  fps,
  frame,
  totalFrames,
  phase,
  revealEndSec,
}) => {
  if (!effects.length) return null;
  return (
    <Layer id="plx-text-effects-stack">
      {effects.map((fx, i) => (
        <Layer key={`${fx.id}-${i}`} id={`plx-fx-${fx.id}-${i}`}>
          {fx.source === 'ai_slice' ? (
            <AiSliceTextEffect
              spec={fx}
              slots={slots}
              width={width}
              height={height}
              fps={fps}
              frame={frame}
              totalFrames={totalFrames}
              phase={phase}
              revealEndSec={revealEndSec}
            />
          ) : (
            <FontTextEffect
              spec={fx}
              width={width}
              height={height}
              fps={fps}
              frame={frame}
              totalFrames={totalFrames}
              phase={phase}
            />
          )}
        </Layer>
      ))}
    </Layer>
  );
};
