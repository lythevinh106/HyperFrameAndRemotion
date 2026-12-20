import { Easing, interpolate } from '@kinetographdev/core';
import { CLAMP, type MotionFrameState, type RenderPhase } from '../types';

const SEAM = {
  bgScale: 1.04,
  subScale: 1.02,
  fgScale: 1.05,
};

/** Calm 1-way drone pull-back (zero sway, zero rotation). */
export function slowPullBack(
  phase: RenderPhase,
  frame: number,
  totalFrames: number,
  intensity = 1.0,
): MotionFrameState {
  const k = Math.max(0.2, Math.min(2.0, intensity));
  if (phase === 'loop') {
    const u = frame / Math.max(1, totalFrames);
    const c = (1 - Math.cos(2 * Math.PI * u)) * 0.5;
    return {
      bg: { x: 0, y: -4 * k * c, scale: SEAM.bgScale + 0.015 * k * c },
      midBack: { x: 0, y: -6 * k * c, scale: SEAM.bgScale + 0.02 * k * c },
      text: { x: 0, y: 0, scale: 1.0 + 0.01 * k * c },
      subject: { x: 0, y: -3 * k * c, scale: SEAM.subScale + 0.012 * k * c },
      fg: { x: 0, y: 5 * k * c, scale: SEAM.fgScale + 0.022 * k * c },
    };
  }

  const denom = Math.max(1, phase === 'intro' ? totalFrames : totalFrames - 1);
  const e = Easing.out(Easing.cubic)(Math.max(0, Math.min(1, frame / denom)));
  return {
    bg: { x: 0, y: 0, scale: interpolate(e, [0, 1], [1.04 + 0.11 * k, SEAM.bgScale], CLAMP) },
    midBack: { x: 0, y: 0, scale: interpolate(e, [0, 1], [1.04 + 0.13 * k, SEAM.bgScale], CLAMP) },
    text: { x: 0, y: 0, scale: interpolate(e, [0, 1], [1.0 + 0.09 * k, 1.0], CLAMP) },
    subject: { x: 0, y: 0, scale: interpolate(e, [0, 1], [1.02 + 0.14 * k, SEAM.subScale], CLAMP) },
    fg: { x: 0, y: 0, scale: interpolate(e, [0, 1], [1.05 + 0.16 * k, SEAM.fgScale], CLAMP) },
  };
}
