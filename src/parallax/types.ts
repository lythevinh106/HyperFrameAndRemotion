export type ParallaxTier = 'hero' | 'fast' | 'flat';
export type TextSource = 'font' | 'ai_slice';
export type TextDepth = 'behind_subject' | 'front';
export type TextTrigger = 'intro' | 'after_reveal' | 'loop';
export type RenderPhase = 'linear' | 'intro' | 'loop' | 'intro_then_loop';
export type CaptionRevealMode = 'phrase' | 'word';

export interface CaptionWordTiming {
  text: string;
  start_sec: number;
  end_sec: number;
}

export interface CaptionCue {
  start_sec: number;
  end_sec: number;
  text: string;
  reveal?: CaptionRevealMode;
  words?: CaptionWordTiming[];
}

export interface CaptionSlotSpec {
  text?: string | null;
  cues?: CaptionCue[];
  reveal?: CaptionRevealMode;
  font?: string;
  color?: string;
  y_ratio?: number;
  size?: number;
  uppercase?: boolean;
  wide_tracking_short?: boolean;
  anchor?: 'below_headline' | 'fixed';
}

export type Pt = readonly [number, number];

export interface ContourData {
  outer: readonly Pt[];
  inner?: readonly Pt[];
  left_swoosh?: readonly Pt[];
  right_swoosh?: readonly Pt[];
}

export interface TextCueAsset {
  start_sec: number;
  end_sec: number;
  full_png?: string | null;
  words?: string[];
  word_starts?: number[];
  contours_json?: string | null;
  contours?: ContourData | null;
  text_bottom_ratio?: number | null;
}

export interface ParallaxSlots {
  bg: string;
  mid_back?: string | null;
  subject?: string | null;
  fg?: string | null;
  text_assets?: {
    full_png?: string | null;
    words?: string[];
    word_starts?: number[];
    contours_json?: string | null;
    contours?: ContourData | null;
    text_bottom_ratio?: number | null;
    text_cues?: TextCueAsset[];
  } | null;
}

export interface MotionSpec {
  id: string;
  atmosphere?: string[];
  intensity?: number;
}

export interface TextEffectSpec {
  id: string;
  source: TextSource;
  depth?: TextDepth;
  trigger?: TextTrigger;
  headline?: string;
  caption?: string;
  color?: string;
  font?: string;
  exit_blur?: boolean;
}

export interface ParallaxSceneProps {
  [key: string]: unknown;
  mode?: RenderPhase;
  width?: number;
  height?: number;
  fps?: number;
  durationSec?: number;
  durationInFrames?: number;
  slots: ParallaxSlots;
  motion: MotionSpec;
  text_effects: TextEffectSpec[];
  caption_slot?: CaptionSlotSpec | null;
  intro_sec?: number;
  loop_sec?: number;
  occlusion_front?: boolean;
  revealEndSec?: number;
  seed?: number;
}

export interface SlotTransform {
  x: number;
  y: number;
  scale: number;
  rotation?: number;
  blur?: number;
  opacity?: number;
}

export interface MotionFrameState {
  bg: SlotTransform;
  midBack: SlotTransform;
  midEcho?: SlotTransform;
  text: SlotTransform;
  subject: SlotTransform;
  fg: SlotTransform;
  camera3d?: {
    z: number;
    rotateX: number;
    rotateY: number;
  };
}

export const CLAMP = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

export const DEFAULT_PARALLAX_PROPS: ParallaxSceneProps = {
  mode: 'linear',
  width: 1080,
  height: 1920,
  fps: 60,
  durationSec: 4.0,
  slots: {
    bg: 'images/parallax-poc/scene1/L1.png',
    mid_back: 'images/parallax-poc/scene1/L2.png',
    subject: 'images/parallax-poc/scene1/L3.png',
    fg: 'images/parallax-poc/scene1/L4.png',
  },
  motion: {
    id: 'dolly-breath',
    atmosphere: ['sun-rays', 'gold-dust', 'film-grain'],
    intensity: 1.0,
  },
  text_effects: [
    {
      id: 'depth-serif',
      source: 'font',
      depth: 'behind_subject',
      trigger: 'intro',
      headline: 'ĐỪNG MẤT HY VỌNG',
      caption: 'CHIÊM NGHIỆM',
      color: '#F7E8C8',
      font: 'Playfair Display',
    },
  ],
  occlusion_front: false,
  seed: 101,
};
