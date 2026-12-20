import React from 'react';
import {
  AbsoluteFill,
  Composition,
  Easing,
  Ellipse,
  Image,
  Layer,
  Rect,
  Text,
  blur,
  chromaticAberration,
  dropShadow,
  glow,
  grain,
  interpolate,
  linearGradient,
  motionBlur,
  radialGradient,
  random,
  registerRoot,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from '@kinetographdev/core';
import { VOX_FONTS, registerVoxFonts } from './lib/voxTheme';

registerVoxFonts();

const W = 1080;
const H = 1920;
const FPS = 90;
const SCENE_FRAMES = 540; // 6.0s per scene
const TRANSITION_FRAMES = 45; // 0.5s whip-zoom golden bloom
const TOTAL_FRAMES = SCENE_FRAMES * 2 - TRANSITION_FRAMES; // 1035 frames = 11.5s

const CLAMP = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

interface ParticleSpec {
  id: string;
  baseX: number;
  baseY: number;
  size: number;
  speedX: number;
  speedY: number;
  phase: number;
  opacity: number;
  color: string;
  blurRadius: number;
}

function buildParticles(prefix: string, count: number, seedOffset: number, tier: 'far' | 'mid' | 'near'): ParticleSpec[] {
  const out: ParticleSpec[] = [];
  for (let i = 0; i < count; i++) {
    const s = seedOffset + i * 17.31;
    const baseX = random(s + 1) * W;
    const baseY = random(s + 2) * H;
    const size =
      tier === 'far' ? 3 + random(s + 3) * 4 : tier === 'mid' ? 5 + random(s + 3) * 8 : 14 + random(s + 3) * 24;
    const speedX =
      tier === 'far'
        ? (random(s + 4) - 0.3) * 28
        : tier === 'mid'
          ? (random(s + 4) - 0.25) * 62
          : (random(s + 4) - 0.2) * 140;
    const speedY =
      tier === 'far'
        ? -14 - random(s + 5) * 24
        : tier === 'mid'
          ? -28 - random(s + 5) * 48
          : -45 - random(s + 5) * 85;
    const phase = random(s + 6) * Math.PI * 2;
    const opacity =
      tier === 'far'
        ? 0.22 + random(s + 7) * 0.25
        : tier === 'mid'
          ? 0.38 + random(s + 7) * 0.42
          : 0.16 + random(s + 7) * 0.22;
    const color = random(s + 8) > 0.35 ? '#FFD479' : '#FFF1C9';
    const blurRadius = tier === 'far' ? 0 : tier === 'mid' ? 1.5 : 8;
    out.push({ id: `${prefix}-${tier}-${i}`, baseX, baseY, size, speedX, speedY, phase, opacity, color, blurRadius });
  }
  return out;
}

const ParticleTier: React.FC<{
  tierId: string;
  particles: ParticleSpec[];
  localFrame: number;
  parallaxX: number;
  parallaxY: number;
  sceneOpacity: number;
}> = ({ tierId, particles, localFrame, parallaxX, parallaxY, sceneOpacity }) => {
  const tSec = localFrame / FPS;
  return (
    <Layer id={tierId} x={0} y={0} opacity={sceneOpacity}>
      {particles.map((p) => {
        const px = ((p.baseX + p.speedX * tSec + parallaxX) % (W + 120) + (W + 120)) % (W + 120) - 60;
        const py = ((p.baseY + p.speedY * tSec + parallaxY) % (H + 120) + (H + 120)) % (H + 120) - 60;
        const twinkle = 0.62 + 0.38 * Math.sin(tSec * 3.1 + p.phase);
        return (
          <Ellipse
            key={p.id}
            id={p.id}
            x={px}
            y={py}
            width={p.size}
            height={p.size}
            fill={p.color}
            opacity={p.opacity * twinkle}
            blendMode="screen"
            effects={p.blurRadius > 0 ? [blur({ radius: p.blurRadius })] : undefined}
          />
        );
      })}
    </Layer>
  );
};

interface SceneSpec {
  id: string;
  folder: string;
  mode: 'dolly_zoom' | 'push_in';
  headlineLines: Array<{ text: string; size: number; y: number; color?: string }>;
  headlineX: number;
  headlineMaxWidth: number;
  caption: string;
  seedOffset: number;
  exitWhip: boolean;
  enterWhip: boolean;
}

const SCENE_1: SceneSpec = {
  id: 'scene1-knight',
  folder: 'images/parallax-poc/scene1',
  mode: 'dolly_zoom',
  headlineLines: [
    { text: 'ĐỪNG BAO GIỜ', size: 146, y: 192 },
    { text: 'MẤT', size: 204, y: 332, color: '#FFE6B0' },
    { text: 'HY VỌNG', size: 194, y: 516 },
  ],
  headlineX: 64,
  headlineMaxWidth: 920,
  caption: 'Sức mạnh nằm ở nơi con người tin nó tồn tại.',
  seedOffset: 100,
  exitWhip: true,
  enterWhip: false,
};

const SCENE_2: SceneSpec = {
  id: 'scene2-traveler',
  folder: 'images/parallax-poc/scene2',
  mode: 'push_in',
  headlineLines: [
    { text: 'ÁNH SÁNG', size: 176, y: 195 },
    { text: 'Ở CUỐI', size: 172, y: 356, color: '#FFE6B0' },
    { text: 'CHÂN TRỜI', size: 164, y: 512 },
  ],
  headlineX: 68,
  headlineMaxWidth: 920,
  caption: 'Đêm tối nhất chỉ để thử lòng người bước tiếp.',
  seedOffset: 500,
  exitWhip: false,
  enterWhip: true,
};

const ParallaxLiteraryScene: React.FC<{ spec: SceneSpec; localFrame: number }> = ({ spec, localFrame }) => {
  const { fps } = useVideoConfig();
  const t = Math.max(0, Math.min(1, localFrame / Math.max(1, SCENE_FRAMES - 1)));
  const e = Easing.inOut(Easing.cubic)(t);
  const tSec = localFrame / fps;

  // Rack Focus (0.0s -> 1.15s): foreground starts sharp, pulls smoothly onto hero + depth headline
  const focusProgress = interpolate(localFrame, [0, Math.round(1.15 * fps)], [0, 1], {
    ...CLAMP,
    easing: Easing.inOut(Easing.cubic),
  });
  const heroBlur = (1 - focusProgress) * 4.2;
  const fgFocusBlur = 0.4 + focusProgress * 3.0;

  // High-intensity overscan-safe parallax camera math (ZERO black borders / ZERO seams)
  const swayX = Math.sin(t * Math.PI * 1.15) * 28;
  const swayY = Math.sin(t * Math.PI * 0.9) * 10;

  const isDollyZoom = spec.mode === 'dolly_zoom';
  // Scene 1: classic Hitchcock Vertigo — castle L1 explodes huge behind locked hero L3
  // Scene 2: sweeping forward push_in — traveler & valley expand cinematically toward horizon
  const bgScaleBase = isDollyZoom ? interpolate(e, [0, 1], [1.14, 1.48], CLAMP) : interpolate(e, [0, 1], [1.14, 1.38], CLAMP);
  const bgX = isDollyZoom ? -swayX * 0.55 - e * 18 : -swayX * 0.65 - e * 22;
  const bgY = isDollyZoom ? -swayY * 0.5 - e * 12 : -swayY * 0.4 - e * 18;

  const birdsScale = isDollyZoom ? interpolate(e, [0, 1], [1.12, 1.36], CLAMP) : interpolate(e, [0, 1], [1.12, 1.32], CLAMP);
  const birdsX = interpolate(t, [0, 1], [-18, 48], CLAMP) - swayX * 0.8;
  const birdsY = interpolate(t, [0, 1], [12, -28], CLAMP) + Math.sin(tSec * 2.2) * 5;

  // Text plane sits strictly between L1/L2 and L3 — drifts between background & hero speed
  const textScale = isDollyZoom ? interpolate(e, [0, 1], [1.0, 1.09], CLAMP) : interpolate(e, [0, 1], [1.0, 1.07], CLAMP);
  const textX = isDollyZoom ? swayX * 0.25 + e * 6 : -swayX * 0.18 + e * 10;
  const textY = isDollyZoom ? -e * 18 : -e * 24;

  // Hero plane L3
  const heroScaleBase = isDollyZoom ? interpolate(e, [0, 1], [1.14, 1.19], CLAMP) : interpolate(e, [0, 1], [1.14, 1.44], CLAMP);
  const heroBobY = isDollyZoom ? Math.sin(tSec * 9.2) * 6.5 : Math.sin(tSec * 2.1) * 2.5;
  const heroRot = isDollyZoom ? Math.sin(tSec * 4.6) * 0.85 : Math.sin(tSec * 1.4) * 0.3;
  const heroX = isDollyZoom ? swayX * 0.95 + e * 18 : swayX * 0.55;
  const heroY = isDollyZoom ? heroBobY + swayY * 0.65 : heroBobY + e * 22;

  // Foreground plane L4 (fastest parallax drift, strictly anchored >= bottom edge so ZERO hairline seam!)
  const fgScaleBase = isDollyZoom ? interpolate(e, [0, 1], [1.18, 1.38], CLAMP) : interpolate(e, [0, 1], [1.18, 1.54], CLAMP);
  const fgX = isDollyZoom ? swayX * 1.55 - e * 28 : swayX * 1.35 + Math.sin(tSec * 2.4) * 10;
  // Push slightly downward (+18..+28px) while overscan scale >= 1.18 guarantees bottom coverage at all times
  const fgY = 20 + Math.abs(swayY) * 0.8 + e * 22;

  // Whip-zoom transition envelope (Scene 1 exit / Scene 2 enter)
  const exitT = spec.exitWhip
    ? interpolate(localFrame, [SCENE_FRAMES - TRANSITION_FRAMES, SCENE_FRAMES], [0, 1], {
        ...CLAMP,
        easing: Easing.in(Easing.cubic),
      })
    : 0;
  const enterT = spec.enterWhip
    ? interpolate(localFrame, [0, TRANSITION_FRAMES], [0, 1], {
        ...CLAMP,
        easing: Easing.out(Easing.cubic),
      })
    : 1;

  const sceneScale = (1 + exitT * 0.24) * (1 + (1 - enterT) * 0.18);
  const sceneOpacity = spec.enterWhip ? interpolate(enterT, [0, 0.55, 1], [0, 0.9, 1], CLAMP) : 1 - exitT * 0.92;
  const transitionBlur = exitT * 10 + (1 - enterT) * 9;
  const transitionChroma = exitT * 9 + (1 - enterT) * 7;

  // Light sweep diagonal god-ray across behind hero
  const sweepX = interpolate(t, [0, 1], [-460, W + 260], CLAMP);
  const sweepOpacity = interpolate(t, [0, 0.18, 0.82, 1], [0.08, 0.28, 0.22, 0.06], CLAMP);

  // Caption entrance & settle
  const captionEnter = spring({
    frame: Math.max(0, localFrame - Math.round(0.45 * fps)),
    fps,
    config: { damping: 16, stiffness: 120, mass: 0.9 },
  });
  const captionFade = interpolate(localFrame, [SCENE_FRAMES - 48, SCENE_FRAMES - 10], [1, 0], CLAMP);

  const farParticles = buildParticles(`${spec.id}`, 24, spec.seedOffset, 'far');
  const midParticles = buildParticles(`${spec.id}`, 26, spec.seedOffset + 100, 'mid');
  const nearParticles = buildParticles(`${spec.id}`, 10, spec.seedOffset + 200, 'near');

  // Strict overscan guard for full-bleed layers
  const safeBgScale = Math.max(bgScaleBase, 1.12 + Math.abs(bgX) / (W * 0.5) + Math.abs(bgY) / (H * 0.5));
  const safeHeroScale = Math.max(heroScaleBase, 1.12 + Math.abs(heroX) / (W * 0.5) + Math.abs(heroY) / (H * 0.5));
  const safeFgScale = Math.max(fgScaleBase, 1.18 + Math.abs(fgX) / (W * 0.45));

  const sceneEffects = [
    ...(transitionBlur > 0.8 ? [blur({ radius: transitionBlur })] : []),
    ...(transitionChroma > 0.5 ? [chromaticAberration({ amount: transitionChroma, angle: 0.12 })] : []),
    ...(transitionBlur > 1.2 ? [motionBlur({ samples: 6, shutter: 0.7 })] : []),
  ];

  return (
    <Layer
      id={spec.id}
      x={0}
      y={0}
      scale={sceneScale}
      origin="center"
      opacity={sceneOpacity}
      effects={sceneEffects.length > 0 ? sceneEffects : undefined}
    >
      {/* 1. L1 Background Plate */}
      <Image
        id={`${spec.id}-L1`}
        src={staticFile(`${spec.folder}/L1.png`)}
        x={bgX}
        y={bgY}
        width={W}
        height={H}
        scale={safeBgScale}
        origin="center"
        fit="cover"
        effects={[blur({ radius: 1.5 + (1 - focusProgress) * 1.4 })]}
      />

      {/* 2. L2 Flying Birds */}
      <Image
        id={`${spec.id}-L2`}
        src={staticFile(`${spec.folder}/L2.png`)}
        x={birdsX}
        y={birdsY}
        width={W}
        height={H}
        scale={birdsScale}
        origin="center"
        fit="cover"
        opacity={0.94}
      />

      {/* 3. Light Sweep / God Rays (screen blend behind hero) */}
      <Layer
        id={`${spec.id}-godrays`}
        x={sweepX}
        y={-180}
        rotation={22}
        origin="center"
        opacity={sweepOpacity}
        blendMode="screen"
      >
        <Rect
          id={`${spec.id}-godray-beam`}
          x={0}
          y={0}
          width={480}
          height={H + 420}
          fill={linearGradient(['rgba(255,222,140,0)', 'rgba(255,230,165,0.85)', 'rgba(255,198,98,0.28)', 'rgba(255,222,140,0)'], { angle: 90 })}
          effects={[blur({ radius: 34 })]}
        />
      </Layer>

      {/* 4. Far Atmospheric Dust */}
      <ParticleTier
        tierId={`${spec.id}-particles-far`}
        particles={farParticles}
        localFrame={localFrame}
        parallaxX={-swayX * 0.45}
        parallaxY={-e * 18}
        sceneOpacity={0.9}
      />

      {/* 5. DEPTH TYPOGRAPHY (strictly between L1/L2 and L3 Hero!) */}
      <Layer
        id={`${spec.id}-depth-text`}
        x={textX}
        y={textY}
        scale={textScale}
        origin="center"
        effects={heroBlur > 0.8 ? [blur({ radius: heroBlur * 0.75 })] : undefined}
      >
        {spec.headlineLines.map((line, idx) => {
          const delay = Math.round((0.08 + idx * 0.14) * fps);
          const enter = spring({
            frame: Math.max(0, localFrame - delay),
            fps,
            config: { damping: 14, stiffness: 155, mass: 0.82 },
          });
          const slideY = (1 - enter) * 44;
          return (
            <Text
              key={`${spec.id}-hl-${idx}`}
              id={`${spec.id}-hl-${idx}`}
              x={spec.headlineX}
              y={line.y + slideY}
              font={VOX_FONTS.headline}
              weight={800}
              size={line.size}
              color={line.color ?? '#FFF8EA'}
              maxWidth={spec.headlineMaxWidth}
              lineHeight={0.92}
              opacity={enter * 0.96}
              effects={[
                dropShadow({ x: 0, y: 10, blur: 24, color: 'rgba(20, 12, 4, 0.55)' }),
                glow({ radius: 18, color: '#FFD27A', intensity: 0.35 }),
              ]}
            >
              {line.text}
            </Text>
          );
        })}
      </Layer>

      {/* 6. Mid Embers */}
      <ParticleTier
        tierId={`${spec.id}-particles-mid`}
        particles={midParticles}
        localFrame={localFrame}
        parallaxX={swayX * 0.7}
        parallaxY={-e * 40}
        sceneOpacity={0.95}
      />

      {/* 7. L3 Hero Subject (Knight / Traveler+Cliff) — physically occludes the typography! */}
      <Image
        id={`${spec.id}-L3`}
        src={staticFile(`${spec.folder}/L3.png`)}
        x={heroX}
        y={heroY}
        width={W}
        height={H}
        scale={safeHeroScale}
        rotation={heroRot}
        origin="center"
        fit="cover"
        effects={[
          dropShadow({ x: 0, y: 14, blur: 28, color: 'rgba(12, 8, 4, 0.42)' }),
          ...(heroBlur > 0.8 ? [blur({ radius: heroBlur })] : []),
        ]}
      />

      {/* 8. L4 Foreground Wildflowers (fastest parallax + Rack Focus + zero bottom seam) */}
      <Image
        id={`${spec.id}-L4`}
        src={staticFile(`${spec.folder}/L4.png`)}
        x={fgX}
        y={fgY}
        width={W}
        height={H}
        scale={safeFgScale}
        origin="center"
        fit="cover"
        effects={fgFocusBlur > 0.8 ? [blur({ radius: fgFocusBlur })] : undefined}
      />

      {/* 9. Near-Camera Bokeh Embers */}
      <ParticleTier
        tierId={`${spec.id}-particles-near`}
        particles={nearParticles}
        localFrame={localFrame}
        parallaxX={swayX * 1.9}
        parallaxY={-e * 85}
        sceneOpacity={0.85}
      />

      {/* 10. Bottom Scrim & Poetic Vietnamese Caption */}
      <Rect
        id={`${spec.id}-bottom-scrim`}
        x={0}
        y={H - 360}
        width={W}
        height={360}
        fill={linearGradient(['rgba(10, 7, 3, 0)', 'rgba(10, 7, 3, 0.56)', 'rgba(10, 7, 3, 0.84)'], { angle: 180 })}
      />
      <Layer
        id={`${spec.id}-caption-layer`}
        x={70}
        y={H - 185 + (1 - captionEnter) * 18}
        opacity={captionEnter * captionFade}
      >
        <Rect
          id={`${spec.id}-caption-rule`}
          x={(W - 140) / 2 - 44}
          y={0}
          width={88}
          height={2}
          fill="#FFE09C"
          opacity={0.78}
        />
        <Text
          id={`${spec.id}-caption`}
          x={0}
          y={20}
          font={VOX_FONTS.body}
          weight={600}
          size={32}
          color="#FFF3DB"
          maxWidth={W - 140}
          align="center"
          lineHeight={1.35}
          effects={[dropShadow({ x: 0, y: 3, blur: 10, color: 'rgba(0, 0, 0, 0.85)' })]}
        >
          {spec.caption}
        </Text>
      </Layer>
    </Layer>
  );
};

const ParallaxPocReel: React.FC = () => {
  const frame = useCurrentFrame();
  const s1Active = frame < SCENE_FRAMES;
  const s2Start = SCENE_FRAMES - TRANSITION_FRAMES;
  const s2Active = frame >= s2Start;

  // Warm golden sunlight flash peaking at the exact center of the transition
  const flashOpacity = interpolate(
    frame,
    [s2Start, s2Start + Math.floor(TRANSITION_FRAMES * 0.45), SCENE_FRAMES],
    [0, 0.62, 0],
    CLAMP,
  );

  return (
    <AbsoluteFill style={{ backgroundColor: '#120C06' }}>
      <Layer id="film-master" x={0} y={0} effects={[grain(0.032, { seed: 7 })]}>
        {s1Active && <ParallaxLiteraryScene spec={SCENE_1} localFrame={frame} />}
        {s2Active && <ParallaxLiteraryScene spec={SCENE_2} localFrame={frame - s2Start} />}

        {/* Golden Bloom Flash during Whip Transition */}
        {flashOpacity > 0.01 && (
          <Rect
            id="transition-golden-flash"
            x={0}
            y={0}
            width={W}
            height={H}
            fill={radialGradient(['rgba(255,232,168,0.95)', 'rgba(255,180,82,0.55)', 'rgba(255,150,40,0)'])}
            blendMode="screen"
            opacity={flashOpacity}
          />
        )}

        {/* Cinematic Vignette */}
        <Rect
          id="cinema-vignette"
          x={0}
          y={0}
          width={W}
          height={H}
          fill={radialGradient(['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(10,6,2,0.48)'])}
          opacity={0.78}
        />
      </Layer>
    </AbsoluteFill>
  );
};

registerRoot(() => (
  <Composition
    id="ParallaxPoc90fps"
    component={ParallaxPocReel}
    durationInFrames={TOTAL_FRAMES}
    fps={FPS}
    width={W}
    height={H}
  />
));
