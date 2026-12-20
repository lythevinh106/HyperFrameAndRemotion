import type { MotionFrameState, MotionSpec, RenderPhase } from '../types';
import { dollyBreath } from './dollyBreath';
import { organicFloat3d } from './organicFloat3d';
import { slowPullBack } from './slowPullBack';
import { volumetricCloudRise } from './volumetricCloud';

type MotionFn = (phase: RenderPhase, frame: number, totalFrames: number, intensity: number) => MotionFrameState;

const MOTION_REGISTRY: Record<string, MotionFn> = {
  'dolly-breath': dollyBreath,
  'slow-pull-back': slowPullBack,
  'volumetric-cloud-rise': volumetricCloudRise,
  'organic-float-3d': organicFloat3d,
};

export function computeMotionState(
  spec: MotionSpec,
  phase: RenderPhase,
  frame: number,
  totalFrames: number,
): MotionFrameState {
  const fn = MOTION_REGISTRY[spec.id] ?? dollyBreath;
  return fn(phase, frame, totalFrames, spec.intensity ?? 1.0);
}
