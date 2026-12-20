import { Easing, interpolate } from '@kinetographdev/core';
import { CLAMP, type MotionFrameState, type RenderPhase } from '../types';

const SEAM = {
  bgScale: 1.12,
  midScale: 1.15,
  subScale: 1.08,
  fgScale: 1.16,
  camZ: 28,
  rotX: 0.8,
  rotY: -1.1,
};

/** Subtle 3D perspective camera float + multi-harmonic organic drift. */
export function organicFloat3d(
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
    const s2 = Math.sin(4 * Math.PI * u);
    return {
      bg: { x: 6 * k * s, y: 4 * k * c, scale: SEAM.bgScale + 0.01 * k * c },
      midBack: { x: 12 * k * s, y: 7 * k * c + 3 * k * s2, scale: SEAM.midScale + 0.015 * k * c },
      text: { x: -4 * k * s, y: 6 * k * c, scale: 1.01 + 0.01 * k * c },
      subject: { x: -8 * k * s, y: -5 * k * c + 2.5 * k * s2, scale: SEAM.subScale + 0.016 * k * c },
      fg: { x: -16 * k * s, y: 9 * k * c, scale: SEAM.fgScale + 0.025 * k * c, blur: 1.6 + 0.8 * c },
      camera3d: {
        z: SEAM.camZ + 18 * k * c,
        rotateX: SEAM.rotX + 1.2 * k * s,
        rotateY: SEAM.rotY + 1.8 * k * c,
      },
    };
  }

  const denom = Math.max(1, phase === 'intro' ? totalFrames : totalFrames - 1);
  const e = Easing.inOut(Easing.sin)(Math.max(0, Math.min(1, frame / denom)));
  return {
    bg: { x: interpolate(e, [0, 1], [-8 * k, 0], CLAMP), y: 0, scale: interpolate(e, [0, 1], [1.08, SEAM.bgScale], CLAMP) },
    midBack: { x: interpolate(e, [0, 1], [-14 * k, 0], CLAMP), y: 0, scale: interpolate(e, [0, 1], [1.10, SEAM.midScale], CLAMP) },
    text: { x: 0, y: interpolate(e, [0, 1], [10 * k, 0], CLAMP), scale: interpolate(e, [0, 1], [0.99, 1.01], CLAMP) },
    subject: { x: interpolate(e, [0, 1], [10 * k, 0], CLAMP), y: interpolate(e, [0, 1], [6 * k, 0], CLAMP), scale: interpolate(e, [0, 1], [1.04, SEAM.subScale], CLAMP) },
    fg: { x: interpolate(e, [0, 1], [18 * k, 0], CLAMP), y: 0, scale: interpolate(e, [0, 1], [1.10, SEAM.fgScale], CLAMP), blur: 1.6 },
    camera3d: {
      z: interpolate(e, [0, 1], [0, SEAM.camZ], CLAMP),
      rotateX: interpolate(e, [0, 1], [-1.2 * k, SEAM.rotX], CLAMP),
      rotateY: interpolate(e, [0, 1], [1.6 * k, SEAM.rotY], CLAMP),
    },
  };
}
