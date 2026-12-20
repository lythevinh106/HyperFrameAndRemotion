import React from 'react';
import {
  Easing,
  Layer,
  Rect,
  Text,
  glow,
  interpolate,
} from '@kinetographdev/core';
import { CLAMP, type RenderPhase, type TextEffectSpec } from '../types';

export interface FontTextProps {
  spec: TextEffectSpec;
  width: number;
  height: number;
  fps: number;
  frame: number;
  totalFrames: number;
  phase: RenderPhase;
}

export const FontTextEffect: React.FC<FontTextProps> = ({
  spec,
  width,
  height,
  fps,
  frame,
  totalFrames,
  phase,
}) => {
  const isLoop = phase === 'loop';
  const tSec = frame / Math.max(1, fps);
  const headline = String(spec.headline ?? '').trim();
  const caption = String(spec.caption ?? '').trim();
  if (!headline && !caption) return null;

  const color = spec.color ?? '#F7E8C8';
  const scaleU = Math.min(width, height) / 1080;

  if (spec.id === 'chapter-pill') {
    const p = isLoop ? 1 : Easing.out(Easing.cubic)(Math.max(0, Math.min(1, tSec / 0.65)));
    const pillW = Math.min(width * 0.82, Math.max(360, (headline.length * 24 + 90) * scaleU));
    const pillH = caption ? 116 * scaleU : 78 * scaleU;
    const x = (width - pillW) * 0.5;
    const y = height * 0.11 + (1 - p) * -18 * scaleU;
    return (
      <Layer id={`plx-txt-pill-${spec.id}`} opacity={p}>
        <Rect
          id="plx-pill-bg"
          x={x}
          y={y}
          width={pillW}
          height={pillH}
          radius={22 * scaleU}
          fill="rgba(16,18,22,0.72)"
          stroke={{ color: 'rgba(247,232,200,0.42)', width: 2 }}
        />
        {headline && (
          <Text
            id="plx-pill-head"
            font={spec.font ?? 'Be Vietnam Pro'}
            weight={700}
            size={36 * scaleU}
            color={color}
            x={x + 28 * scaleU}
            y={y + (caption ? 20 : 18) * scaleU}
            maxWidth={pillW - 56 * scaleU}
            align="center"
          >
            {headline}
          </Text>
        )}
        {caption && (
          <Text
            id="plx-pill-cap"
            font="Be Vietnam Pro"
            weight={400}
            size={22 * scaleU}
            color="rgba(245,240,228,0.82)"
            x={x + 28 * scaleU}
            y={y + 68 * scaleU}
            maxWidth={pillW - 56 * scaleU}
            align="center"
          >
            {caption}
          </Text>
        )}
      </Layer>
    );
  }

  if (spec.id === 'fade-rise-quote') {
    const lines = headline.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const fontFamily = spec.font ?? 'Merriweather';
    const baseY = height * 0.28;
    const lineH = 74 * scaleU;
    const capStart = 0.25 + lines.length * 0.35;
    const capP = isLoop ? 1 : Easing.out(Easing.cubic)(Math.max(0, Math.min(1, (tSec - capStart) / 0.55)));

    return (
      <Layer id={`plx-txt-quote-${spec.id}`}>
        {lines.map((line, i) => {
          const p = isLoop ? 1 : Easing.out(Easing.cubic)(Math.max(0, Math.min(1, (tSec - 0.12 - i * 0.34) / 0.6)));
          return (
            <Text
              key={`ql-${i}`}
              id={`plx-ql-${i}`}
              font={fontFamily}
              weight={700}
              size={50 * scaleU}
              color={color}
              x={width * 0.1}
              y={baseY + i * lineH + (1 - p) * 20 * scaleU}
              maxWidth={width * 0.8}
              align="center"
              opacity={p}
              effects={[glow({ radius: 10, color: 'rgba(0,0,0,0.5)', intensity: 0.4 })]}
            >
              {line}
            </Text>
          );
        })}
        {caption && (
          <Text
            id="plx-quote-cap"
            font="Be Vietnam Pro"
            weight={400}
            size={28 * scaleU}
            color="rgba(245,240,228,0.82)"
            x={width * 0.14}
            y={baseY + lines.length * lineH + 22 * scaleU + (1 - capP) * 14 * scaleU}
            maxWidth={width * 0.72}
            align="center"
            opacity={capP}
          >
            {caption}
          </Text>
        )}
      </Layer>
    );
  }

  // Default: depth-serif (editorial hero headline behind subject)
  const p = isLoop ? 1 : Easing.out(Easing.cubic)(Math.max(0, Math.min(1, tSec / 0.7)));
  const fadeOut =
    phase === 'linear' && totalFrames > fps * 2
      ? interpolate(frame, [totalFrames - 20, totalFrames - 1], [1, 0.92], CLAMP)
      : 1;
  const fontSize = Math.round((headline.length > 18 ? 92 : 118) * scaleU);
  const yBase = height * 0.21 + (1 - p) * 26 * scaleU;

  return (
    <Layer id={`plx-txt-depth-${spec.id}`} opacity={p * fadeOut}>
      {caption && (
        <Text
          id="plx-depth-cap"
          font="Be Vietnam Pro"
          weight={600}
          size={26 * scaleU}
          color="rgba(247,232,200,0.88)"
          x={width * 0.08}
          y={yBase - 42 * scaleU}
          maxWidth={width * 0.84}
          align="center"
        >
          {caption.toUpperCase()}
        </Text>
      )}
      {headline && (
        <Text
          id="plx-depth-head"
          font={spec.font ?? 'Playfair Display'}
          weight={700}
          size={fontSize}
          color={color}
          x={width * 0.06}
          y={yBase}
          maxWidth={width * 0.88}
          align="center"
          effects={[glow({ radius: 18, color: 'rgba(255,232,185,0.45)', intensity: 0.45 })]}
        >
          {headline}
        </Text>
      )}
    </Layer>
  );
};
