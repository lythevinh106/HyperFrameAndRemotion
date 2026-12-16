import React from 'react';
import {
  Easing,
  Image,
  Layer,
  OffthreadVideo,
  Rect,
  Text,
  dropShadow,
  interpolate,
  motionBlur,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from '@kinetographdev/core';

const CLAMP = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

export interface ForegroundCutoutLayerProps {
  cutoutPath?: string;
  appearSec?: number;
  width: number;
  height: number;
  scale?: number;
  rotation?: number;
  fastMove?: boolean;
}

/** Pixel-locked separated RGBA subject rendered in front of behind-object typography. */
export const ForegroundCutoutLayer: React.FC<ForegroundCutoutLayerProps> = ({
  cutoutPath,
  appearSec = 0,
  width,
  height,
  scale = 1.0,
  rotation = 0,
  fastMove = false,
}) => {
  const src = String(cutoutPath ?? '').trim();
  if (!src) return null;

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const appearFrame = Math.max(0, Math.round(appearSec * fps));
  if (frame < appearFrame) return null;

  const opacity = appearFrame === 0 ? 1 : interpolate(frame, [appearFrame, appearFrame + 4], [0.2, 1], CLAMP);

  return (
    <Image
      id="depth25d-fg-rgba"
      src={src}
      x={0}
      y={0}
      width={width}
      height={height}
      scale={scale}
      rotation={rotation}
      opacity={opacity}
      origin="center"
      fit="cover"
      effects={[
        dropShadow({ x: 0, y: 10, blur: 28, color: 'rgba(0, 0, 0, 0.55)' }),
        ...(fastMove ? [motionBlur({ samples: 6, shutter: 0.65 })] : []),
      ]}
    />
  );
};

export interface ForegroundVideoMatteLayerProps {
  mediaPath: string;
  matteVideoPath: string;
  width: number;
  height: number;
  scale?: number;
  rotation?: number;
  fastMove?: boolean;
  extraEffects?: React.ComponentProps<typeof OffthreadVideo>['effects'];
}

/** Pixel-locked moving video foreground masked frame-by-frame via Kinetograph native luma matte. */
export const ForegroundVideoMatteLayer: React.FC<ForegroundVideoMatteLayerProps> = ({
  mediaPath,
  matteVideoPath,
  width,
  height,
  scale = 1.0,
  rotation = 0,
  fastMove = false,
  extraEffects = [],
}) => {
  const mPath = String(matteVideoPath ?? '').trim();
  const sPath = String(mediaPath ?? '').trim();
  if (!mPath || !sPath) return null;

  return (
    <>
      <OffthreadVideo
        id="depth25d-fg-luma-matte"
        src={mPath}
        x={0}
        y={0}
        width={width}
        height={height}
        scale={scale}
        rotation={rotation}
        origin="center"
        fit="cover"
        muted
      />
      <OffthreadVideo
        id="depth25d-fg-subject-video"
        src={sPath}
        x={0}
        y={0}
        width={width}
        height={height}
        scale={scale}
        rotation={rotation}
        origin="center"
        fit="cover"
        muted
        matte={{ layer: 'depth25d-fg-luma-matte', mode: 'luminance' }}
        effects={[
          ...(extraEffects ?? []),
          dropShadow({ x: 0, y: 10, blur: 28, color: 'rgba(0, 0, 0, 0.55)' }),
          ...(fastMove ? [motionBlur({ samples: 6, shutter: 0.65 })] : []),
        ]}
      />
    </>
  );
};

export interface SideCalloutPillProps {
  idPrefix: string;
  label?: string;
  side?: 'left' | 'right';
  yFrac?: number;
  startFrame: number;
  endFrame: number;
  accentColor?: string;
  textColor?: string;
  fontFamily?: string;
}

/** Sliding 2.5D highlighter side-callout badge with progressive typewriter reveal. */
export const SideCalloutPill: React.FC<SideCalloutPillProps> = ({
  idPrefix,
  label,
  side = 'right',
  yFrac = 0.48,
  startFrame,
  endFrame,
  accentColor = '#F3DB1E',
  textColor = '#120E08',
  fontFamily = 'Barlow Condensed',
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const clean = String(label ?? '').trim().toUpperCase();
  if (!clean || frame < startFrame || frame >= endFrame) return null;

  const u = Math.min(width, height) / 1080;
  const localF = frame - startFrame;
  const delay = Math.round(0.08 * fps);
  if (localF < delay) return null;

  const f = localF - delay;
  const slideSpring = spring({ frame: f, fps, config: { damping: 14, stiffness: 210, mass: 0.78 } });
  const wipe = interpolate(f, [0, Math.round(0.3 * fps)], [0.08, 1], { ...CLAMP, easing: Easing.out(Easing.cubic) });
  const typeFrac = interpolate(f, [Math.round(0.04 * fps), Math.round(0.38 * fps)], [0.18, 1], CLAMP);
  const shown = clean.slice(0, Math.max(1, Math.ceil(clean.length * typeFrac)));
  const exitOpacity = interpolate(frame, [Math.max(startFrame + 4, endFrame - 6), endFrame], [1, 0], CLAMP);

  const famLower = fontFamily.trim().toLowerCase();
  const isTrapeze = famLower === 'trapeze';
  const isCondensed = famLower.includes('condensed');
  const charWidthFactor = isTrapeze ? 0.68 : isCondensed ? 0.56 : 0.84;
  const fontSize = Math.round(32 * u);
  const padH = Math.round(22 * u);
  const pillH = Math.round(58 * u);
  const pillW = Math.min(
    Math.round(width * 0.68),
    Math.round(clean.length * fontSize * charWidthFactor + padH * 2),
  );
  const targetX = side === 'left' ? Math.round(width * 0.05) : Math.round(width * 0.95 - pillW);
  const slideOffset = (1 - slideSpring) * (side === 'left' ? -54 : 54) * u;
  const y = Math.round(height * yFrac);

  return (
    <Layer
      id={`${idPrefix}-callout`}
      x={Math.round(targetX + slideOffset)}
      y={y}
      opacity={slideSpring * exitOpacity}
      effects={[
        dropShadow({ x: 4, y: 10, blur: 20, color: 'rgba(8, 6, 4, 0.78)' }),
        motionBlur({ samples: 6, shutter: 0.65 }),
      ]}
    >
      <Rect
        id={`${idPrefix}-callout-bg`}
        x={0}
        y={0}
        width={Math.max(24, Math.round(pillW * wipe))}
        height={pillH}
        radius={Math.round(6 * u)}
        fill={accentColor}
        stroke={{ color: textColor, width: 2.5 }}
      />
      <Text
        id={`${idPrefix}-callout-txt`}
        x={Math.round(padH * 0.85)}
        y={Math.round(11 * u)}
        font={fontFamily}
        weight={isTrapeze ? 400 : 800}
        size={fontSize}
        color={textColor}
        maxWidth={Math.max(40, pillW - Math.round(padH * 1.3))}
        effects={isTrapeze ? [dropShadow({ x: 0, y: 0, blur: 0.25, spread: 0.4, color: textColor })] : undefined}
      >
        {shown}
      </Text>
    </Layer>
  );
};
