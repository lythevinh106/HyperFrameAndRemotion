export type MotionSceneType = 'hook' | 'visual-motion' | 'callout-stat' | 'outro' | (string & {});

export type MotionTextOrientation = 'horizontal' | 'vertical-left' | 'vertical-right';

export type MotionBackdropMode = 'paper' | 'video';

export interface MotionClusterScene {
  mediaPath?: string;
  foregroundPath?: string;
  durationSec: number;
  lead?: string;
  power: string;
  accentWord?: string;
  accentStartFrac?: number;
  echoStack?: boolean;
  panDir?: 'right' | 'left' | 'down' | 'up';
}

export interface MotionBeatItem {
  lead?: string;
  power: string;
  startFrac: number;
  endFrac: number;
  role?: 'accent' | 'white' | 'punch' | 'stat' | 'caption';
}

export interface MotionStyleOverrides {
  leadFont?: string;
  powerFont?: string;
  bodyFont?: string;
  leadColor?: string;
  powerColor?: string;
  accentColor?: string;
  punchColor?: string;
  bgColor?: string;
  leadSize?: number;
  powerSize?: number;
  punchSize?: number;
  bold?: boolean;
  scrimOpacity?: number;
  exitWhip?: boolean;
  statStartFrac?: number;
  captionStartFrac?: number;
  accentStartFrac?: number;
  textOrientation?: MotionTextOrientation;
  backdropMode?: MotionBackdropMode;
  theme?: 'light' | 'dark';
  keepColor?: boolean;
  mediaLayout?: 'auto' | 'fullbleed' | 'framed';
  fps?: number;
  width?: number;
  height?: number;
}

export interface StandardMotionStyleProps extends Record<string, unknown> {
  mediaPath: string;
  foregroundPath?: string;
  enableParallax?: boolean;
  foregroundCutoutPath?: string;
  foregroundMatteVideoPath?: string;
  cutoutAppearSec?: number;
  sideCallout?: string;
  sideCalloutSide?: 'left' | 'right';
  sceneType?: MotionSceneType;
  durationSec?: number;
  fps?: number;
  width?: number;
  height?: number;
  headline?: string;
  subtext?: string;
  statValue?: string;
  statLabel?: string;
  beats?: MotionBeatItem[];
  clusterScenes?: MotionClusterScene[];
  overrides?: MotionStyleOverrides;
}

export const REGISTERED_VIETNAMESE_FONTS = [
  'Trapeze',
  'Be Vietnam Pro',
  'Playfair Display',
  'Barlow Condensed',
  'Merriweather',
  'JetBrains Mono',
  'SegoeUI',
  'SegoeUIBold',
  'RobotoCondensedBlack',
] as const;

const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.avif', '.bmp', '.svg'];

/** Return true when mediaPath points to a static raster image rather than a video file. */
export function isImageMedia(mediaPath: string): boolean {
  const clean = mediaPath.split('?')[0].split('#')[0].trim().toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => clean.endsWith(ext));
}

export interface MotionMetadataDefaults {
  durationSec?: number;
  fps?: number;
  width?: number;
  height?: number;
}

export interface ComputedMotionMetadata {
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
}

/** Resolve composition dimensions, 60fps default, and frame count from props + defaults. */
export function computeMotionMetadata(
  props: Pick<StandardMotionStyleProps, 'durationSec' | 'fps' | 'width' | 'height' | 'overrides' | 'clusterScenes'>,
  defaults: MotionMetadataDefaults = {},
): ComputedMotionMetadata {
  const fps = props.overrides?.fps ?? props.fps ?? defaults.fps ?? 60;
  const width = props.overrides?.width ?? props.width ?? defaults.width ?? 1080;
  const height = props.overrides?.height ?? props.height ?? defaults.height ?? 1920;
  const clusterSum =
    props.clusterScenes && props.clusterScenes.length > 0
      ? props.clusterScenes.reduce((acc, s) => acc + Math.max(0.5, s.durationSec ?? 0), 0)
      : undefined;
  const rawDuration = props.durationSec ?? clusterSum ?? defaults.durationSec ?? 5.0;
  const durationSec = Math.max(1.0, rawDuration);
  return {
    fps,
    width,
    height,
    durationInFrames: Math.round(durationSec * fps),
  };
}
