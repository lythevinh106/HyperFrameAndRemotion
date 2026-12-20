import React from 'react';
import { Easing, Layer, Text, blur, glow } from '@kinetographdev/core';
import type { CaptionSlotSpec, ParallaxSlots, RenderPhase } from '../types';

export interface CaptionSlotLayerProps {
  spec?: CaptionSlotSpec | null;
  textAssets?: ParallaxSlots['text_assets'];
  width: number;
  height: number;
  fps: number;
  frame: number;
  totalFrames: number;
  phase: RenderPhase;
}

function resolveDynamicYRatio(
  spec: CaptionSlotSpec,
  textAssets: ParallaxSlots['text_assets'],
  tSec: number,
): number {
  if (spec.anchor === 'fixed') {
    return spec.y_ratio ?? 0.62;
  }
  const activeCue = (textAssets?.text_cues ?? []).find(
    (tc) => tSec >= tc.start_sec - 0.05 && tSec <= tc.end_sec + 0.05,
  );
  const bottom = activeCue?.text_bottom_ratio ?? textAssets?.text_bottom_ratio;
  if (typeof bottom === 'number' && Number.isFinite(bottom) && bottom > 0.15 && bottom < 0.8) {
    return Math.min(0.68, Math.max(0.42, bottom + 0.032));
  }
  return spec.y_ratio ?? 0.62;
}

function formatCaptionText(
  raw: string,
  uppercase: boolean,
  wideShort: boolean,
  isStaticShort: boolean,
): string {
  const normalized = raw.normalize('NFC');
  const cased = uppercase ? normalized.toUpperCase() : normalized;
  if (!wideShort || !isStaticShort) {
    return cased;
  }
  const words = cased.split(/\s+/).filter(Boolean);
  if (words.length <= 4 && cased.length <= 24) {
    return words.map((w) => [...w.normalize('NFC')].join('\u2009')).join('   ');
  }
  return cased;
}

export const CaptionSlotLayer: React.FC<CaptionSlotLayerProps> = ({
  spec,
  textAssets,
  width,
  height,
  fps,
  frame,
  phase,
}) => {
  if (!spec) return null;
  const safeFps = Math.max(1, fps);
  const tSec = frame / safeFps;
  const scaleU = Math.min(width, height) / 1080;
  const font = spec.font ?? 'EB Garamond';
  const color = spec.color ?? 'rgba(226, 239, 248, 0.86)';
  const size = Math.round((spec.size ?? 30) * scaleU);
  const uppercase = spec.uppercase ?? true;
  const wideShort = spec.wide_tracking_short !== false;
  const yBase = height * resolveDynamicYRatio(spec, textAssets, tSec);
  const x = width * 0.09;
  const maxWidth = width * 0.82;
  const textShadowGlow = glow({ radius: 14, color: 'rgba(8, 22, 40, 0.72)', intensity: 0.78 });

  const cues = spec.cues ?? [];

  // Static caption mode (e.g. author name)
  if (cues.length === 0) {
    const rawText = String(spec.text ?? '').trim();
    if (!rawText) return null;
    const formatted = formatCaptionText(rawText, uppercase, wideShort, true);
    if (phase === 'loop') {
      return (
        <Layer id="plx-caption-slot-static">
          <Text
            id="plx-caption-text-static"
            font={font}
            weight={400}
            size={size}
            color={color}
            x={x}
            y={yBase}
            maxWidth={maxWidth}
            align="center"
            effects={[textShadowGlow]}
          >
            {formatted}
          </Text>
        </Layer>
      );
    }

    const p = Math.max(0, Math.min(1, (tSec - 1.55) / (2.2 - 1.55)));
    if (p <= 0.001) return null;
    const ep = Easing.out(Easing.cubic)(p);
    const bPx = (1 - ep) * 6;
    const fx = [...(bPx > 0.25 ? [blur({ radius: bPx })] : []), textShadowGlow];
    return (
      <Layer id="plx-caption-slot-static" opacity={ep}>
        <Text
          id="plx-caption-text-static"
          font={font}
          weight={400}
          size={size}
          color={color}
          x={x}
          y={yBase + (1 - ep) * 10 * scaleU}
          maxWidth={maxWidth}
          align="center"
          effects={fx}
        >
          {formatted}
        </Text>
      </Layer>
    );
  }

  // Dynamic beat-synced cues mode
  const activeIdx = cues.findIndex((c) => tSec >= c.start_sec - 0.01 && tSec <= c.end_sec + 0.02);
  if (activeIdx < 0) return null;
  const cue = cues[activeIdx];
  const fullText = String(cue.text ?? '').trim();
  if (!fullText) return null;

  const isLastCue = activeIdx === cues.length - 1;
  const cueDur = Math.max(0.35, cue.end_sec - cue.start_sec);
  const enterDur = Math.min(0.3, cueDur * 0.28);
  const skipExit = isLastCue && phase === 'loop';
  const exitDur = skipExit ? 0 : Math.min(0.26, cueDur * 0.24);

  const inP = Math.max(0, Math.min(1, (tSec - cue.start_sec) / Math.max(0.08, enterDur)));
  const inEase = Easing.out(Easing.cubic)(inP);

  let outEase = 0;
  if (exitDur > 0 && tSec > cue.end_sec - exitDur) {
    const outP = Math.max(0, Math.min(1, (tSec - (cue.end_sec - exitDur)) / Math.max(0.08, exitDur)));
    outEase = Easing.in(Easing.cubic)(outP);
  }

  const opacity = inEase * (1 - outEase);
  if (opacity <= 0.005) return null;

  const blurPx = (1 - inEase) * 8 + outEase * 10;
  const yOffset = ((1 - inEase) * 8 - outEase * 8) * scaleU;
  const reveal = cue.reveal ?? spec.reveal ?? 'phrase';

  let displayText = fullText;
  if (reveal === 'word') {
    if (cue.words && cue.words.length > 0) {
      const visible = cue.words.filter((w) => tSec >= w.start_sec - 0.03);
      displayText = (visible.length > 0 ? visible : cue.words.slice(0, 1))
        .map((w) => w.text)
        .join(' ');
    } else {
      const words = fullText.split(/\s+/).filter(Boolean);
      if (words.length > 1) {
        const revealEnd = Math.max(cue.start_sec + 0.15, cue.end_sec - exitDur - 0.15);
        const wp = Math.max(0, Math.min(1, (tSec - cue.start_sec) / Math.max(0.15, revealEnd - cue.start_sec)));
        const visibleCount = Math.max(1, Math.min(words.length, Math.ceil(wp * words.length)));
        displayText = words.slice(0, visibleCount).join(' ');
      }
    }
  }

  const formattedDisplay = formatCaptionText(displayText, uppercase, wideShort, false);
  const fx = [...(blurPx > 0.25 ? [blur({ radius: blurPx })] : []), textShadowGlow];

  return (
    <Layer id={`plx-caption-slot-cue-${activeIdx}`} opacity={opacity}>
      <Text
        id={`plx-caption-text-cue-${activeIdx}`}
        font={font}
        weight={400}
        size={size}
        color={color}
        x={x}
        y={yBase + yOffset}
        maxWidth={maxWidth}
        align="center"
        effects={fx}
      >
        {formattedDisplay}
      </Text>
    </Layer>
  );
};
