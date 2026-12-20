import React from 'react';
import {
  AbsoluteFill,
  Composition,
  Image,
  Layer,
  Rect,
  blur,
  grain,
  radialGradient,
  registerFont,
  registerRoot,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from '@kinetographdev/core';
import { registerVoxFonts } from '../lib/voxTheme';
import { AtmosphereLayer } from './motions/atmosphere';
import { computeMotionState } from './motions/registry';
import { resolveSrc } from './text-effects/aiSliceEffects';
import { CaptionSlotLayer } from './text-effects/captionSlot';
import { ParallaxTextLayer } from './text-effects/registry';
import { DEFAULT_PARALLAX_PROPS, type ParallaxSceneProps, type RenderPhase } from './types';

registerVoxFonts();
registerFont({ family: 'Trapeze', path: staticFile('fonts/Trapeze.ttf') });
registerFont({ family: 'EB Garamond', path: staticFile('fonts/EBGaramond-Regular.ttf'), weight: 400 });
registerFont({ family: 'EB Garamond', path: staticFile('fonts/EBGaramond-Medium.ttf'), weight: 500 });

function renderScene(props: ParallaxSceneProps, phaseOverride?: RenderPhase): React.ReactElement {
  const frame = useCurrentFrame();
  const { width, height, fps, durationInFrames } = useVideoConfig();
  const globalPhase: RenderPhase = phaseOverride ?? props.mode ?? 'linear';
  const slots = props.slots;

  let motionPhase: 'linear' | 'intro' | 'loop';
  let motionFrame = frame;
  let motionTotal = durationInFrames;
  if (globalPhase === 'intro_then_loop') {
    const introFrames = Math.max(12, Math.round((props.intro_sec ?? 3.0) * fps));
    const loopFrames = Math.max(12, Math.round((props.loop_sec ?? 4.0) * fps));
    if (frame < introFrames) {
      motionPhase = 'intro';
      motionFrame = frame;
      motionTotal = introFrames;
    } else {
      motionPhase = 'loop';
      motionFrame = (frame - introFrames) % loopFrames;
      motionTotal = loopFrames;
    }
  } else {
    motionPhase = globalPhase;
  }

  const motion = computeMotionState(props.motion, motionPhase, motionFrame, motionTotal);
  const atmo = props.motion.atmosphere ?? [];
  const hasGrain = atmo.includes('film-grain');
  const grainSeed =
    motionPhase === 'loop'
      ? 400 + (motionFrame % Math.max(1, motionTotal))
      : (props.seed ?? 101) + motionFrame;

  const textEffects = props.text_effects ?? [];
  const hasCaptionSlot = Boolean(props.caption_slot);
  const hasMultiTextCues = (slots.text_assets?.text_cues?.length ?? 0) >= 2;
  const textPhase: RenderPhase = globalPhase === 'intro_then_loop' && hasMultiTextCues ? 'linear' : motionPhase;
  const textFrame = globalPhase === 'intro_then_loop' && hasMultiTextCues ? frame : motionFrame;
  const textTotal = globalPhase === 'intro_then_loop' && hasMultiTextCues ? durationInFrames : motionTotal;
  const isFrontText =
    Boolean(props.occlusion_front) || textEffects.some((fx) => fx.depth === 'front');
  const revealEndSec =
    props.revealEndSec ?? Math.min(2.45, Math.max(0.8, (textTotal / Math.max(1, fps)) * 0.8));

  const renderText = () =>
    textEffects.length > 0 ? (
      <Layer
        id={`plx-text-slot-${isFrontText ? 'front' : 'mid'}`}
        x={motion.text.x}
        y={motion.text.y}
        scale={motion.text.scale}
        origin="center"
      >
        <ParallaxTextLayer
          effects={textEffects}
          slots={slots}
          width={width}
          height={height}
          fps={fps}
          frame={textFrame}
          totalFrames={textTotal}
          phase={textPhase}
          revealEndSec={revealEndSec}
        />
      </Layer>
    ) : null;

  const renderCaptionSlot = () =>
    hasCaptionSlot ? (
      <Layer id="plx-caption-slot-front">
        <CaptionSlotLayer
          spec={props.caption_slot}
          textAssets={slots.text_assets}
          width={width}
          height={height}
          fps={fps}
          frame={frame}
          totalFrames={durationInFrames}
          phase={globalPhase}
        />
      </Layer>
    ) : null;

  const sceneBody = (
    <Layer
      id="plx-grain-wrap"
      effects={hasGrain ? [grain(0.025, { seed: grainSeed })] : undefined}
    >
      <Layer
        id="plx-scene-root"
        preserve3d={Boolean(motion.camera3d)}
        z={motion.camera3d?.z}
        rotateX={motion.camera3d?.rotateX}
        rotateY={motion.camera3d?.rotateY}
      >
      {/* z=10 bg (required) */}
      <Image
        id="plx-slot-bg"
        src={resolveSrc(slots.bg)}
        x={motion.bg.x}
        y={motion.bg.y}
        width={width}
        height={height}
        scale={motion.bg.scale}
        origin="center"
        fit="cover"
      />

      {/* z=20 mid_back (optional + soft volumetric echo) */}
      {slots.mid_back && motion.midEcho && (
        <Image
          id="plx-slot-mid-echo"
          src={resolveSrc(slots.mid_back)}
          x={motion.midEcho.x}
          y={motion.midEcho.y}
          width={width}
          height={height}
          scale={motion.midEcho.scale}
          origin="center"
          fit="cover"
          opacity={motion.midEcho.opacity ?? 0.3}
          blendMode="screen"
          effects={[blur({ radius: motion.midEcho.blur ?? 14 })]}
        />
      )}
      {slots.mid_back && (
        <Image
          id="plx-slot-mid-back"
          src={resolveSrc(slots.mid_back)}
          x={motion.midBack.x}
          y={motion.midBack.y}
          width={width}
          height={height}
          scale={motion.midBack.scale}
          origin="center"
          fit="cover"
          opacity={motion.midBack.opacity ?? 1}
        />
      )}

      {/* z=30 text_slot (behind_subject) */}
      {!isFrontText && renderText()}

      {/* z=40 subject (optional) */}
      {slots.subject && (
        <Image
          id="plx-slot-subject"
          src={resolveSrc(slots.subject)}
          x={motion.subject.x}
          y={motion.subject.y}
          width={width}
          height={height}
          scale={motion.subject.scale}
          origin="center"
          fit="cover"
          effects={motion.subject.blur && motion.subject.blur > 0.15 ? [blur({ radius: motion.subject.blur })] : undefined}
        />
      )}

      {/* z=50 fg (optional) */}
      {slots.fg && (
        <Image
          id="plx-slot-fg"
          src={resolveSrc(slots.fg)}
          x={motion.fg.x}
          y={motion.fg.y}
          width={width}
          height={height}
          scale={motion.fg.scale}
          origin="center"
          fit="cover"
          effects={motion.fg.blur && motion.fg.blur > 0.15 ? [blur({ radius: motion.fg.blur })] : undefined}
        />
      )}

      {/* Atmosphere overlays */}
      <AtmosphereLayer
        ids={atmo}
        width={width}
        height={height}
        frame={motionFrame}
        totalFrames={motionTotal}
        phase={motionPhase}
        seed={props.seed}
      />

      {/* z=55 text_slot (front / Auto Occlusion Guard) */}
      {isFrontText && renderText()}

      {/* Soft cinema vignette */}
      <Rect
        id="plx-vignette"
        x={0}
        y={0}
        width={width}
        height={height}
        fill={radialGradient(['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(8,14,22,0.40)'])}
        opacity={0.72}
      />

      {/* z=60 caption_slot (always crisp above clouds/fg/vignette) */}
      {renderCaptionSlot()}
      </Layer>
    </Layer>
  );

  return (
    <AbsoluteFill style={{ backgroundColor: '#0e131b' }}>
      {sceneBody}
    </AbsoluteFill>
  );
}

const ParallaxLinear: React.FC<ParallaxSceneProps> = (props) => renderScene(props, 'linear');
const ParallaxIntro: React.FC<ParallaxSceneProps> = (props) => renderScene(props, 'intro');
const ParallaxLoop: React.FC<ParallaxSceneProps> = (props) => renderScene(props, 'loop');
const ParallaxSeamlessCaption: React.FC<ParallaxSceneProps> = (props) => renderScene(props, 'intro_then_loop');

function computeMeta(props: ParallaxSceneProps, fallbackSec: number) {
  const fps = props.fps ?? 60;
  const width = props.width ?? 1080;
  const height = props.height ?? 1920;
  const durationInFrames =
    props.durationInFrames && props.durationInFrames > 0
      ? Math.round(props.durationInFrames)
      : Math.max(12, Math.round((props.durationSec ?? fallbackSec) * fps));
  return { fps, width, height, durationInFrames };
}

registerRoot(() => (
  <>
    <Composition<ParallaxSceneProps>
      id="ParallaxLinear"
      component={ParallaxLinear}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={240}
      defaultProps={DEFAULT_PARALLAX_PROPS}
      calculateMetadata={({ props }) => computeMeta(props, 4.0)}
    />
    <Composition<ParallaxSceneProps>
      id="ParallaxIntro"
      component={ParallaxIntro}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={180}
      defaultProps={{ ...DEFAULT_PARALLAX_PROPS, mode: 'intro', durationSec: 3.0 }}
      calculateMetadata={({ props }) => computeMeta(props, 3.0)}
    />
    <Composition<ParallaxSceneProps>
      id="ParallaxLoop"
      component={ParallaxLoop}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={240}
      defaultProps={{ ...DEFAULT_PARALLAX_PROPS, mode: 'loop', durationSec: 4.0 }}
      calculateMetadata={({ props }) => computeMeta(props, 4.0)}
    />
    <Composition<ParallaxSceneProps>
      id="ParallaxSeamlessCaption"
      component={ParallaxSeamlessCaption}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={660}
      defaultProps={{
        ...DEFAULT_PARALLAX_PROPS,
        mode: 'intro_then_loop',
        durationSec: 11.0,
        intro_sec: 3.0,
        loop_sec: 4.0,
      }}
      calculateMetadata={({ props }) => computeMeta(props, 11.0)}
    />
  </>
));
