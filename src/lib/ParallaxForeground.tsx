import React from 'react';
import {
  Image,
  Layer,
  dropShadow,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from '@kinetographdev/core';

import type { StandardMotionStyleProps } from './motionContract';

export interface ParallaxForegroundProps {
  foregroundPath?: string;
  enableParallax?: boolean;
}

const CLAMP = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

/** Optional 2.5D floating RGBA foreground/logo overlay positioned cleanly above lower-mid typography. */
export const ParallaxForeground: React.FC<ParallaxForegroundProps> = ({
  foregroundPath,
  enableParallax = true,
}) => {
  const src = String(foregroundPath ?? '').trim();
  if (!src) return null;

  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const totalFrames = Math.max(1, durationInFrames);
  const isPortrait = height > width;
  const u = Math.min(width, height) / 1080;

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 135, mass: 0.85 } });
  const driftX = enableParallax ? interpolate(frame, [0, totalFrames], [-22 * u, 24 * u], CLAMP) : 0;
  const bobY = enableParallax ? Math.sin((frame / Math.max(1, fps)) * 2.1) * 10 * u : 0;
  const popScale = (0.86 + 0.14 * enter) * (enableParallax ? interpolate(frame, [0, totalFrames], [0.98, 1.05], CLAMP) : 1);

  const boxW = Math.round(isPortrait ? width * 0.44 : width * 0.24);
  const boxH = Math.round(isPortrait ? height * 0.14 : height * 0.16);
  const x = Math.round((width - boxW) / 2 + driftX);
  const y = Math.round((isPortrait ? height * 0.12 : height * 0.08) + bobY + (1 - enter) * -28 * u);

  return (
    <Layer
      id="parallax-fg-layer"
      x={x}
      y={y}
      scale={popScale}
      origin="center"
      opacity={enter}
      effects={[dropShadow({ x: 0, y: 14 * u, blur: 28 * u, color: 'rgba(0, 0, 0, 0.36)' })]}
    >
      <Image id="parallax-fg-image" src={src} x={0} y={0} width={boxW} height={boxH} fit="contain" />
    </Layer>
  );
};

/** Wrap any StandardMotionStyleProps composition to add opt-in 2.5D RGBA foreground parallax cleanly. */
export function withParallax<P extends StandardMotionStyleProps>(Component: React.FC<P>): React.FC<P> {
  return function ParallaxWrappedScene(props: P) {
    return (
      <Layer id="parallax-host" x={0} y={0}>
        <Component {...props} />
        <ParallaxForeground foregroundPath={props.foregroundPath} enableParallax={props.enableParallax} />
      </Layer>
    );
  };
}
