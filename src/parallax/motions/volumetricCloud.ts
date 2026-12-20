import { Easing, interpolate } from '@kinetographdev/core';
import { CLAMP, type MotionFrameState, type RenderPhase } from '../types';

const SEAM = {
  skyScale: 1.09,
  cloudX: -20,
  cloudY: -170,
  cloudScale: 1.40,
  echoX: 10,
  echoY: -210,
  echoScale: 1.46,
  echoOpacity: 0.34,
  textX: 0,
  textY: -10,
  textScale: 1.02,
  fgX: 0,
  fgY: 16,
  fgScale: 1.08,
};

/** Volumetric billowing mid_back rise with exact periodic seam in loop mode. */
export function volumetricCloudRise(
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
      bg: { x: 0, y: 0, scale: SEAM.skyScale + 0.02 * k * c },
      midBack: {
        x: SEAM.cloudX - 35 * k * s,
        y: SEAM.cloudY - 32 * k * c,
        scale: SEAM.cloudScale + 0.04 * k * c,
        opacity: 0.98,
      },
      midEcho: {
        x: SEAM.echoX + 42 * k * s,
        y: SEAM.echoY - 38 * k * c,
        scale: SEAM.echoScale + 0.05 * k * c,
        opacity: SEAM.echoOpacity + 0.08 * c,
        blur: 14,
      },
      text: {
        x: SEAM.textX + 5 * k * c,
        y: SEAM.textY + 12 * k * s,
        scale: SEAM.textScale + 0.015 * k * c,
      },
      subject: { x: -4 * k * s, y: 6 * k * c, scale: 1.04 + 0.015 * k * c },
      fg: {
        x: SEAM.fgX - 8 * k * s,
        y: SEAM.fgY + 10 * k * c,
        scale: SEAM.fgScale + 0.02 * k * c,
      },
    };
  }

  const denom = Math.max(1, phase === 'intro' ? totalFrames : totalFrames - 1);
  const e = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, frame / denom)));
  return {
    bg: { x: 0, y: 0, scale: interpolate(e, [0, 1], [1.05, SEAM.skyScale], CLAMP) },
    midBack: {
      x: interpolate(e, [0, 1], [55, SEAM.cloudX], CLAMP),
      y: interpolate(e, [0, 1], [25, SEAM.cloudY], CLAMP),
      scale: interpolate(e, [0, 1], [1.22, SEAM.cloudScale], CLAMP),
      opacity: 0.98,
    },
    midEcho: {
      x: interpolate(e, [0, 1], [-65, SEAM.echoX], CLAMP),
      y: interpolate(e, [0, 1], [85, SEAM.echoY], CLAMP),
      scale: interpolate(e, [0, 1], [1.28, SEAM.echoScale], CLAMP),
      opacity: interpolate(e, [0, 1], [0.18, SEAM.echoOpacity], CLAMP),
      blur: 14,
    },
    text: {
      x: 0,
      y: interpolate(e, [0, 1], [10, SEAM.textY], CLAMP),
      scale: interpolate(e, [0, 1], [0.99, SEAM.textScale], CLAMP),
    },
    subject: { x: 0, y: interpolate(e, [0, 1], [4, 0], CLAMP), scale: interpolate(e, [0, 1], [1.01, 1.04], CLAMP) },
    fg: {
      x: 0,
      y: interpolate(e, [0, 1], [4, SEAM.fgY], CLAMP),
      scale: interpolate(e, [0, 1], [1.04, SEAM.fgScale], CLAMP),
    },
  };
}
