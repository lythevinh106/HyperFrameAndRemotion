import { Easing, interpolate } from '@kinetographdev/core';
import { CLAMP, type MotionFrameState, type RenderPhase } from '../types';

const SEAM = {
  bgScale: 1.08,
  bgX: -8,
  bgY: -4,
  midScale: 1.12,
  midX: -14,
  midY: -10,
  textScale: 1.03,
  textY: -6,
  subScale: 1.06,
  subY: 2,
  fgScale: 1.14,
  fgX: 16,
  fgY: 6,
};

export function dollyBreath(
  phase: RenderPhase,
  frame: number,
  totalFrames: number,
  intensity = 1.0,
): MotionFrameState {
  const k = Math.max(0.2, Math.min(2.0, intensity));
  if (phase === 'loop') {
    const u = frame / Math.max(1, totalFrames);
    const c = (1 - Math.cos(2 * Math.PI * u)) * 0.5;
    const s = Math.sin(2 * Math.PI * u);
    return {
      bg: { x: SEAM.bgX + 5 * k * s, y: SEAM.bgY - 4 * k * c, scale: SEAM.bgScale + 0.015 * k * c },
      midBack: { x: SEAM.midX + 10 * k * s, y: SEAM.midY - 8 * k * c, scale: SEAM.midScale + 0.025 * k * c },
      text: { x: 4 * k * s, y: SEAM.textY + 6 * k * c, scale: SEAM.textScale + 0.012 * k * c },
      subject: { x: -6 * k * s, y: SEAM.subY - 5 * k * c, scale: SEAM.subScale + 0.02 * k * c, blur: 0 },
      fg: { x: SEAM.fgX - 18 * k * s, y: SEAM.fgY + 8 * k * c, scale: SEAM.fgScale + 0.03 * k * c, blur: 1.8 + 1.2 * c },
    };
  }

  const denom = Math.max(1, phase === 'intro' ? totalFrames : totalFrames - 1);
  const t = Math.max(0, Math.min(1, frame / denom));
  const e = Easing.inOut(Easing.cubic)(t);
  const fgBlur = interpolate(t, [0, 0.45, 1], [0.4, 2.2, 1.8], CLAMP);
  const subBlur = interpolate(t, [0, 0.38, 1], [3.2, 0.2, 0], CLAMP);
  return {
    bg: { x: interpolate(e, [0, 1], [6 * k, SEAM.bgX], CLAMP), y: interpolate(e, [0, 1], [4 * k, SEAM.bgY], CLAMP), scale: interpolate(e, [0, 1], [1.03, SEAM.bgScale], CLAMP) },
    midBack: { x: interpolate(e, [0, 1], [14 * k, SEAM.midX], CLAMP), y: interpolate(e, [0, 1], [8 * k, SEAM.midY], CLAMP), scale: interpolate(e, [0, 1], [1.05, SEAM.midScale], CLAMP) },
    text: { x: 0, y: interpolate(e, [0, 1], [12 * k, SEAM.textY], CLAMP), scale: interpolate(e, [0, 1], [0.98, SEAM.textScale], CLAMP) },
    subject: { x: interpolate(e, [0, 1], [-8 * k, 0], CLAMP), y: interpolate(e, [0, 1], [10 * k, SEAM.subY], CLAMP), scale: interpolate(e, [0, 1], [1.01, SEAM.subScale], CLAMP), blur: subBlur },
    fg: { x: interpolate(e, [0, 1], [-14 * k, SEAM.fgX], CLAMP), y: interpolate(e, [0, 1], [16 * k, SEAM.fgY], CLAMP), scale: interpolate(e, [0, 1], [1.06, SEAM.fgScale], CLAMP), blur: fgBlur },
  };
}
