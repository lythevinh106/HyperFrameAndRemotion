import React from 'react';
import {
  Easing,
  Ellipse,
  Image,
  Layer,
  Path,
  blur,
  glow,
  interpolate,
  motionBlur,
  random,
  staticFile,
} from '@kinetographdev/core';
import { CLAMP, type ContourData, type ParallaxSlots, type Pt, type RenderPhase, type TextCueAsset, type TextEffectSpec } from '../types';

export function resolveSrc(raw: string): string {
  const s = raw.trim().replace(/\\/g, '/');
  if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('file://') || /^[A-Za-z]:\//.test(s)) {
    return s;
  }
  return staticFile(s);
}

function wrapIdx(i: number, n: number): number {
  return ((i % n) + n) % n;
}

function buildArcPath(pts: readonly Pt[], startFrac: number, endFrac: number): string {
  const n = pts.length;
  if (n < 4) return '';
  const span = Math.max(0.005, Math.min(0.95, endFrac - startFrac));
  const steps = Math.max(6, Math.round(span * n));
  const sampled: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = (startFrac + (span * i) / steps) % 1;
    const pos = ((f < 0 ? f + 1 : f) * n) % n;
    const i0 = Math.floor(pos);
    const i1 = wrapIdx(i0 + 1, n);
    const frac = pos - i0;
    const p0 = pts[i0];
    const p1 = pts[i1];
    sampled.push([p0[0] + (p1[0] - p0[0]) * frac, p0[1] + (p1[1] - p0[1]) * frac]);
  }
  let d = `M ${sampled[0][0].toFixed(1)} ${sampled[0][1].toFixed(1)}`;
  for (let i = 1; i < sampled.length - 1; i++) {
    const mx = (sampled[i][0] + sampled[i + 1][0]) * 0.5;
    const my = (sampled[i][1] + sampled[i + 1][1]) * 0.5;
    d += ` Q ${sampled[i][0].toFixed(1)} ${sampled[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = sampled[sampled.length - 1];
  return `${d} L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
}

function buildPartialCurve(pts: readonly Pt[], startFrac: number, endFrac: number): string {
  const n = pts.length;
  if (n < 2) return '';
  const s0 = Math.max(0, Math.min(1, startFrac));
  const s1 = Math.max(s0 + 0.005, Math.min(1, endFrac));
  const steps = 14;
  const arr: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = s0 + ((s1 - s0) * i) / steps;
    const sc = u * (n - 1);
    const i0 = Math.min(n - 2, Math.max(0, Math.floor(sc)));
    const f = sc - i0;
    arr.push([pts[i0][0] + (pts[i0 + 1][0] - pts[i0][0]) * f, pts[i0][1] + (pts[i0 + 1][1] - pts[i0][1]) * f]);
  }
  let d = `M ${arr[0][0].toFixed(1)} ${arr[0][1].toFixed(1)}`;
  for (let i = 1; i < arr.length - 1; i++) {
    const mx = (arr[i][0] + arr[i + 1][0]) * 0.5;
    const my = (arr[i][1] + arr[i + 1][1]) * 0.5;
    d += ` Q ${arr[i][0].toFixed(1)} ${arr[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = arr[arr.length - 1];
  return `${d} L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
}

function resolveWordStart(idx: number, count: number, startSec: number, endSec: number, wordDur: number, customStarts?: number[]): number {
  if (customStarts && idx < customStarts.length && Number.isFinite(customStarts[idx])) {
    return customStarts[idx];
  }
  if (count <= 1) return startSec + 0.06;
  const avail = Math.max(0.25, endSec - startSec - wordDur - 0.12);
  const step = Math.max(0.14, avail / (count - 1));
  return startSec + 0.06 + idx * step;
}

function renderCueBlock(
  cue: TextCueAsset,
  cueIdx: number,
  isLastCue: boolean,
  isVapor: boolean,
  exitBlurEnabled: boolean,
  width: number,
  height: number,
  tSec: number,
): React.ReactElement | null {
  const cueDur = Math.max(0.4, cue.end_sec - cue.start_sec);
  const exitDur = exitBlurEnabled && !isLastCue ? Math.min(0.38, cueDur * 0.25) : 0;
  if (tSec < cue.start_sec - 0.01 || tSec > cue.end_sec + 0.02) return null;

  const words = cue.words ?? [];
  const fullPng = cue.full_png;
  if (!words.length && !fullPng) return null;

  // Exit blur dissolve for seamless cue-to-cue handoff
  let exitOp = 1;
  let exitBlurPx = 0;
  let exitY = 0;
  if (exitDur > 0 && tSec > cue.end_sec - exitDur) {
    const ep = Math.max(0, Math.min(1, (tSec - (cue.end_sec - exitDur)) / exitDur));
    const ee = Easing.in(Easing.cubic)(ep);
    exitOp = 1 - ee;
    exitBlurPx = ee * 18;
    exitY = -ee * 14;
  }

  const cueEffects = exitBlurPx > 0.25 ? [blur({ radius: exitBlurPx })] : undefined;

  // Whole-phrase reveal when no word slices are provided (Q2: A)
  if (words.length === 0 && fullPng) {
    const enterDur = Math.min(isVapor ? 0.62 : 0.30, cueDur * 0.45);
    const p = Math.max(0, Math.min(1, (tSec - cue.start_sec) / Math.max(0.1, enterDur)));
    const ep = Easing.out(Easing.cubic)(p);
    const inBlur = isVapor ? (1 - ep) * 16 : (1 - ep) * 8;
    const inScale = isVapor ? 0.92 + 0.08 * ep : 1.07 - 0.07 * ep;
    const inY = isVapor ? (1 - ep) * 20 : 0;
    const mb = p < 0.92 ? [motionBlur({ samples: 6 })] : [];
    const fx = [...(inBlur > 0.25 ? [blur({ radius: inBlur })] : []), ...mb, glow({ radius: 14, color: '#FFF6E0', intensity: 0.22 })];
    return (
      <Layer key={`cue-${cueIdx}`} id={`plx-cue-${cueIdx}`} y={exitY} opacity={ep * exitOp} effects={cueEffects}>
        <Image
          id={`plx-cue-full-${cueIdx}`}
          src={resolveSrc(fullPng)}
          x={0}
          y={inY}
          width={width}
          height={height}
          scale={inScale}
          origin="center"
          fit="cover"
          effects={fx}
        />
      </Layer>
    );
  }

  // Word-by-word reveal respecting word_starts[]
  const wordDur = isVapor ? 0.50 : 0.18;
  const revealWindowEnd = cue.end_sec - exitDur;
  const fullOp = fullPng ? interpolate(tSec, [revealWindowEnd - 0.22, revealWindowEnd - 0.02], [0, 1], CLAMP) : 0;
  const wordsOp = fullPng ? 1 - fullOp : 1;

  return (
    <Layer key={`cue-${cueIdx}`} id={`plx-cue-${cueIdx}`} y={exitY} opacity={exitOp} effects={cueEffects}>
      {wordsOp > 0.005 && (
        <Layer id={`plx-cue-words-${cueIdx}`} opacity={wordsOp}>
          {words.map((src, idx) => {
            const st = resolveWordStart(idx, words.length, cue.start_sec, revealWindowEnd, wordDur, cue.word_starts);
            const p = Math.max(0, Math.min(1, (tSec - st) / wordDur));
            if (p <= 0.001) return null;
            const ep = Easing.out(Easing.cubic)(p);
            const wScale = isVapor ? 0.9 + 0.1 * ep : 1.08 - 0.08 * ep;
            const wY = isVapor ? (1 - ep) * 22 : 0;
            const wBlur = isVapor ? (1 - ep) * 16 : 0;
            const fx = [
              ...(wBlur > 0.25 ? [blur({ radius: wBlur })] : []),
              ...(p < 0.85 ? [motionBlur({ samples: 6 })] : []),
            ];
            return (
              <Image
                key={`cue-${cueIdx}-wd-${idx}`}
                id={`plx-cue-${cueIdx}-wd-${idx}`}
                src={resolveSrc(src)}
                x={0}
                y={wY}
                width={width}
                height={height}
                scale={wScale}
                origin="center"
                fit="cover"
                opacity={ep}
                effects={fx.length > 0 ? fx : undefined}
              />
            );
          })}
        </Layer>
      )}
      {fullPng && fullOp > 0.005 && (
        <Image
          id={`plx-cue-full-${cueIdx}`}
          src={resolveSrc(fullPng)}
          x={0}
          y={0}
          width={width}
          height={height}
          fit="cover"
          opacity={fullOp}
          effects={[glow({ radius: 14, color: '#FFF6E0', intensity: 0.22 })]}
        />
      )}
    </Layer>
  );
}

export interface AiSliceProps {
  spec: TextEffectSpec;
  slots: ParallaxSlots;
  width: number;
  height: number;
  fps: number;
  frame: number;
  totalFrames: number;
  phase: RenderPhase;
  revealEndSec: number;
}

export const AiSliceTextEffect: React.FC<AiSliceProps> = ({
  spec,
  slots,
  width,
  height,
  fps,
  frame,
  totalFrames,
  phase,
  revealEndSec,
}) => {
  const assets = slots.text_assets;
  if (!assets) return null;
  const isLoop = phase === 'loop';
  const tSec = frame / Math.max(1, fps);
  const durSec = totalFrames / Math.max(1, fps);
  const u = frame / Math.max(1, totalFrames);
  const cWave = (1 - Math.cos(2 * Math.PI * u)) * 0.5;
  const cues = assets.text_cues ?? [];

  if (spec.id === 'contour-ribbon-loop') {
    let contours: ContourData | null | undefined = assets.contours;
    let activeCue: TextCueAsset | undefined;
    if (cues.length > 0 && !isLoop) {
      activeCue = cues.find((c) => tSec >= c.start_sec - 0.01 && tSec <= c.end_sec + 0.02 && c.contours);
      if (activeCue?.contours) contours = activeCue.contours;
      else return null;
    }
    if (!contours || !contours.outer || contours.outer.length < 4) return null;
    const innerPts = contours.inner && contours.inner.length >= 4 ? contours.inner : contours.outer;

    let introP = 1;
    let startSec = 0;
    let exitOp = 1;
    if (activeCue) {
      const cueDur = Math.max(0.4, activeCue.end_sec - activeCue.start_sec);
      const cueStart = activeCue.start_sec + Math.min(0.65, cueDur * 0.30);
      startSec = cueStart;
      if (tSec < cueStart) return null;
      introP = Math.max(0, Math.min(1, (tSec - cueStart) / 0.35));
      const exitDur = Math.min(0.32, cueDur * 0.20);
      if (tSec > activeCue.end_sec - exitDur) {
        const ep = Math.max(0, Math.min(1, (tSec - (activeCue.end_sec - exitDur)) / Math.max(0.08, exitDur)));
        exitOp = 1 - Easing.in(Easing.cubic)(ep);
      }
    } else if (!isLoop) {
      const afterReveal = spec.trigger === 'after_reveal';
      startSec = afterReveal ? Math.max(0, Math.min(durSec - 0.1, revealEndSec)) : 0;
      const spanSec = Math.max(0.1, durSec - startSec);
      introP =
        phase === 'linear'
          ? Math.max(0, Math.min(1, (tSec - startSec) / 0.5))
          : Math.max(0, Math.min(1, (tSec - startSec) / spanSec));
    }

    const outerOp = (isLoop ? 0.92 : introP * 0.92) * exitOp;
    const innerOp = (isLoop ? 0.85 : introP * 0.85) * exitOp;
    if (outerOp < 0.01) return null;

    const linTurn = Math.max(0, tSec - startSec) * 0.25;
    const useLinearTurn = phase === 'linear' || Boolean(activeCue);
    const outerHead = isLoop
      ? (0.72 + u) % 1
      : useLinearTurn
        ? (0.59 + linTurn) % 1
        : (0.59 + introP * 0.13) % 1;
    const innerHead = isLoop
      ? (0.22 + u) % 1
      : useLinearTurn
        ? (0.09 + linTurn) % 1
        : (0.09 + introP * 0.13) % 1;
    const outerD = buildArcPath(contours.outer, outerHead - 0.34, outerHead);
    const innerD = buildArcPath(innerPts, innerHead - 0.28, innerHead);
    const tipD = buildArcPath(contours.outer, outerHead - 0.055, outerHead);
    const ribbonGlow = isLoop ? 0.72 + 0.22 * cWave : 0.72 * introP;

    let swOp = 0;
    let leftD = '';
    let rightD = '';
    if (isLoop && u >= 0.35 && u <= 0.85) {
      const p = (u - 0.35) / 0.5;
      swOp = Math.sin(p * Math.PI) * 0.8;
      const a = Math.max(0, p * 1.15 - 0.45);
      const b = Math.min(1, p * 1.35);
      if (b > a + 0.02 && contours.left_swoosh) leftD = buildPartialCurve(contours.left_swoosh, a, b);
      if (b > a + 0.02 && contours.right_swoosh) rightD = buildPartialCurve(contours.right_swoosh, a, b);
    }

    return (
      <Layer id="plx-contour-ribbon">
        {outerD && (
          <Path
            id="plx-rib-outer-glow"
            d={outerD}
            stroke={{ color: '#DDF4FF', width: 8.5, cap: 'round', join: 'round' }}
            opacity={outerOp * 0.4}
            blendMode="screen"
            effects={[blur({ radius: 5 })]}
          />
        )}
        {outerD && (
          <Path
            id="plx-rib-outer"
            d={outerD}
            stroke={{ color: spec.color ?? '#FFFFFF', width: 3.2, cap: 'round', join: 'round' }}
            opacity={outerOp}
            blendMode="screen"
            effects={[glow({ radius: 10, color: '#E8F6FF', intensity: ribbonGlow * 0.85 })]}
          />
        )}
        {tipD && (
          <Path
            id="plx-rib-tip"
            d={tipD}
            stroke={{ color: '#FFFDF5', width: 4.8, cap: 'round', join: 'round' }}
            opacity={Math.min(1, outerOp * 1.08)}
            blendMode="screen"
            effects={[glow({ radius: 14, color: '#FFF8E2', intensity: ribbonGlow + 0.2 })]}
          />
        )}
        {innerD && (
          <Path
            id="plx-rib-inner"
            d={innerD}
            stroke={{ color: '#FFFFFF', width: 3.4, cap: 'round', join: 'round' }}
            opacity={innerOp}
            blendMode="screen"
            effects={[glow({ radius: 12, color: '#FFFFFF', intensity: ribbonGlow })]}
          />
        )}
        {leftD && swOp > 0.01 && (
          <Path
            id="plx-sw-left"
            d={leftD}
            stroke={{ color: '#FFFFFF', width: 4.4, cap: 'round', join: 'round' }}
            opacity={swOp}
            blendMode="screen"
            effects={[glow({ radius: 14, color: '#FFFFFF', intensity: 0.65 })]}
          />
        )}
        {rightD && swOp > 0.01 && (
          <Path
            id="plx-sw-right"
            d={rightD}
            stroke={{ color: '#FFFFFF', width: 4.4, cap: 'round', join: 'round' }}
            opacity={swOp}
            blendMode="screen"
            effects={[glow({ radius: 14, color: '#FFFFFF', intensity: 0.65 })]}
          />
        )}
        {isLoop &&
          [0, 1, 2, 3, 4].map((i) => {
            const uStart = 0.36 + i * 0.05;
            const loc = u - uStart;
            if (loc < 0 || loc > 0.2) return null;
            const p = loc / 0.2;
            const o = Math.sin(p * Math.PI);
            const pt = contours.outer[Math.floor(((0.15 + i * 0.17) % 1) * contours.outer.length)];
            const sz = 8 + random(i + 17) * 5;
            return (
              <Ellipse
                key={`sp-${i}`}
                id={`plx-sp-${i}`}
                x={pt[0] - sz * 0.5}
                y={pt[1] - sz * 0.5 - p * 18}
                width={sz}
                height={sz}
                fill="#FFFFFF"
                opacity={o * 0.9}
                blendMode="screen"
                effects={[glow({ radius: 10, color: '#FFF6D8', intensity: 0.85 })]}
              />
            );
          })}
      </Layer>
    );
  }

  const isVapor = spec.id === 'vapor-condense-words';
  const exitBlurEnabled = spec.exit_blur !== false;

  // Kiểu B — Hướng 1: multiple sequential PNG RGBA cues on one continuous 2.5D background
  if (cues.length > 0 && !isLoop) {
    return (
      <Layer id={`plx-text-cues-${spec.id}`}>
        {cues.map((cue, idx) =>
          renderCueBlock(cue, idx, idx === cues.length - 1, isVapor, exitBlurEnabled, width, height, tSec),
        )}
      </Layer>
    );
  }

  // Single-cue / loop fallback
  const words = assets.words ?? [];
  const fullPng = assets.full_png ?? (cues.length > 0 ? cues[cues.length - 1].full_png : null);

  if (isLoop || words.length === 0) {
    if (!fullPng) return null;
    return (
      <Image
        id="plx-ai-full-loop"
        src={resolveSrc(fullPng)}
        x={0}
        y={0}
        width={width}
        height={height}
        fit="cover"
        effects={[glow({ radius: 14, color: '#FFF6E0', intensity: isLoop ? 0.22 + 0.08 * cWave : 0.2 })]}
      />
    );
  }

  const endWindow = Math.max(0.6, Math.min(revealEndSec, durSec - 0.15));
  const wordDur = isVapor ? 0.52 : 0.18;
  const fullOp = fullPng ? interpolate(tSec, [endWindow - 0.12, endWindow + 0.08], [0, 1], CLAMP) : 0;
  const wordsOp = fullPng ? 1 - fullOp : 1;

  return (
    <Layer id={`plx-ai-words-${spec.id}`}>
      {wordsOp > 0.005 && (
        <Layer id="plx-ai-words-grp" opacity={wordsOp}>
          {words.map((src, idx) => {
            const st = resolveWordStart(idx, words.length, 0.02, endWindow, wordDur, assets.word_starts);
            const p = Math.max(0, Math.min(1, (tSec - st) / wordDur));
            if (p <= 0.001) return null;
            const ep = Easing.out(Easing.cubic)(p);
            const wScale = isVapor ? 0.9 + 0.1 * ep : 1.08 - 0.08 * ep;
            const wY = isVapor ? (1 - ep) * 22 : 0;
            const wBlur = isVapor ? (1 - ep) * 16 : 0;
            return (
              <Image
                key={`wd-${idx}`}
                id={`plx-wd-${idx}`}
                src={resolveSrc(src)}
                x={0}
                y={wY}
                width={width}
                height={height}
                scale={wScale}
                origin="center"
                fit="cover"
                opacity={ep}
                effects={wBlur > 0.25 ? [blur({ radius: wBlur })] : undefined}
              />
            );
          })}
        </Layer>
      )}
      {fullPng && fullOp > 0.005 && (
        <Image
          id="plx-ai-full-in"
          src={resolveSrc(fullPng)}
          x={0}
          y={0}
          width={width}
          height={height}
          fit="cover"
          opacity={fullOp}
          effects={[glow({ radius: 14, color: '#FFF6E0', intensity: 0.22 })]}
        />
      )}
    </Layer>
  );
};
