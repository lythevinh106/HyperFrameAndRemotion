import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Composition,
  Easing,
  Ellipse,
  Image,
  Layer,
  Path,
  Rect,
  blur,
  glow,
  grain,
  interpolate,
  linearGradient,
  radialGradient,
  random,
  registerRoot,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from '@kinetographdev/core';
import { PRAY_CONTOUR_INNER, PRAY_CONTOUR_OUTER, type Pt } from './lib/prayContours';

const W = 1080;
const H = 1920;
const FPS = 60;
const TOTAL_FRAMES = 302; // 5.033s matching reference audio

const CLAMP = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

function wrapIdx(i: number, n: number): number {
  return ((i % n) + n) % n;
}

/** Build a smooth open quadratic-Bezier SVG path spanning [startFrac, endFrac] around a closed contour. */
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
  if (sampled.length < 2) return '';
  let d = `M ${sampled[0][0].toFixed(1)} ${sampled[0][1].toFixed(1)}`;
  for (let i = 1; i < sampled.length - 1; i++) {
    const mx = (sampled[i][0] + sampled[i + 1][0]) * 0.5;
    const my = (sampled[i][1] + sampled[i + 1][1]) * 0.5;
    d += ` Q ${sampled[i][0].toFixed(1)} ${sampled[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = sampled[sampled.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

/** Build a progressive hand-drawn wing-swoosh curve (t=0..1 reveals from start toward tip). */
function buildPartialCurve(pts: readonly Pt[], startFrac: number, endFrac: number): string {
  const n = pts.length;
  const clampedStart = Math.max(0, Math.min(1, startFrac));
  const clampedEnd = Math.max(clampedStart + 0.005, Math.min(1, endFrac));
  const steps = 16;
  const sampleAt = (u: number): Pt => {
    const scaled = u * (n - 1);
    const i0 = Math.min(n - 2, Math.max(0, Math.floor(scaled)));
    const f = scaled - i0;
    return [
      pts[i0][0] + (pts[i0 + 1][0] - pts[i0][0]) * f,
      pts[i0][1] + (pts[i0 + 1][1] - pts[i0][1]) * f,
    ];
  };
  const arr: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    arr.push(sampleAt(clampedStart + ((clampedEnd - clampedStart) * i) / steps));
  }
  let d = `M ${arr[0][0].toFixed(1)} ${arr[0][1].toFixed(1)}`;
  for (let i = 1; i < arr.length - 1; i++) {
    const mx = (arr[i][0] + arr[i + 1][0]) * 0.5;
    const my = (arr[i][1] + arr[i + 1][1]) * 0.5;
    d += ` Q ${arr[i][0].toFixed(1)} ${arr[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = arr[arr.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

const LEFT_SWOOSH: readonly Pt[] = [
  [308, 498],
  [255, 480],
  [212, 468],
  [162, 465],
  [118, 478],
];
const RIGHT_SWOOSH: readonly Pt[] = [
  [735, 498],
  [788, 478],
  [838, 462],
  [884, 465],
  [922, 482],
];

interface SparkSpec {
  id: string;
  x: number;
  y: number;
  size: number;
  startSec: number;
  durSec: number;
  seed: number;
}

const CLIMAX_SPARKS: SparkSpec[] = [
  { id: 'sp-0', x: 240, y: 425, size: 11, startSec: 2.95, durSec: 0.65, seed: 11 },
  { id: 'sp-1', x: 350, y: 382, size: 9, startSec: 3.05, durSec: 0.55, seed: 22 },
  { id: 'sp-2', x: 540, y: 355, size: 12, startSec: 3.12, durSec: 0.60, seed: 33 },
  { id: 'sp-3', x: 745, y: 392, size: 10, startSec: 3.00, durSec: 0.58, seed: 44 },
  { id: 'sp-4', x: 842, y: 472, size: 11, startSec: 3.18, durSec: 0.55, seed: 55 },
  { id: 'sp-5', x: 185, y: 545, size: 8, startSec: 3.22, durSec: 0.52, seed: 66 },
  { id: 'sp-6', x: 882, y: 565, size: 8, startSec: 3.08, durSec: 0.62, seed: 77 },
];

const PrayCloudsReel: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = Math.max(0, Math.min(1, frame / Math.max(1, TOTAL_FRAMES - 1)));
  const e = Easing.inOut(Easing.sin)(t);
  const eCloud = Easing.inOut(Easing.cubic)(t);
  const tSec = frame / fps;

  // 1. L1 Deep Blue Sky: calm ultra-slow push-in
  const skyScale = interpolate(e, [0, 1], [1.06, 1.13], CLAMP);

  // 2. L2 Hero Rising Cumulus Clouds (dramatic volumetric rise up behind PRAY MORE WORRY LESS!)
  const cloudX = interpolate(eCloud, [0, 1], [65, -175], CLAMP);
  const cloudY = interpolate(eCloud, [0, 1], [35, -410], CLAMP);
  const cloudScale = interpolate(eCloud, [0, 1], [1.20, 1.66], CLAMP);

  // Secondary volumetric distant cloud echo (slower, softer blurred screen layer behind L2)
  const backCloudX = interpolate(eCloud, [0, 1], [-85, 58], CLAMP);
  const backCloudY = interpolate(eCloud, [0, 1], [120, -455], CLAMP);
  const backCloudScale = interpolate(eCloud, [0, 1], [1.28, 1.78], CLAMP);
  const backCloudOpacity = interpolate(t, [0, 0.35, 1], [0.18, 0.38, 0.46], CLAMP);

  // 3. L3 Floating Cloud-Brush Typography + Locked Contour Ribbons
  const textY = Math.sin(t * Math.PI) * 24 - e * 10;
  const textX = Math.sin(t * Math.PI * 0.85) * 6;
  const textScale = interpolate(e, [0, 1], [1.0, 1.04], CLAMP);
  // Subtle atmospheric vapor blend as the towering bright clouds rise behind the letters
  const textOpacity = interpolate(t, [0, 0.45, 0.85, 1], [0.98, 0.96, 0.88, 0.90], CLAMP);

  // Ribbon 1 (Primary Inner White Liquid Contour — races smoothly around perimeter!)
  // Start at 0.84 (left of WORRY/MORE), crown PRAY (~1.1s), cascade right (~2.0s), wrap LESS (~3.5s), crown PRAY again (~4.7s)
  const r1Head = interpolate(t, [0, 0.24, 0.48, 0.72, 0.92, 1.0], [0.84, 1.19, 1.48, 1.74, 2.02, 2.22], {
    ...CLAMP,
    easing: Easing.inOut(Easing.sin),
  });
  const r1Len = 0.22 + Math.sin(t * Math.PI * 2.5) * 0.04;
  const r1InnerPath = buildArcPath(PRAY_CONTOUR_INNER, r1Head - r1Len, r1Head);
  const r1TipPath = buildArcPath(PRAY_CONTOUR_INNER, r1Head - r1Len * 0.42, r1Head);

  // Ribbon 2 (Outer Double-Line Echo — creates the signature double liquid outline!)
  const r2Head = r1Head - 0.018;
  const r2Len = r1Len * 0.84;
  const r2OuterPath = buildArcPath(PRAY_CONTOUR_OUTER, r2Head - r2Len, r2Head);

  // Ribbon 3 (Opposite-side counter-balanced secondary trace so both flanks feel alive!)
  const r3Head = r1Head + 0.50;
  const r3Len = 0.12;
  const r3InnerPath = buildArcPath(PRAY_CONTOUR_INNER, r3Head - r3Len, r3Head);
  const r3Opacity = interpolate(t, [0, 0.12, 0.88, 1], [0.0, 0.76, 0.72, 0.48], CLAMP);

  // Subtle ambient rim-glow shimmer peaking around climax (f28/f112 feel)
  const ribbonGlowIntensity = 0.55 + 0.35 * Math.sin(t * Math.PI * 3.0);

  // Climax Wing-Swoosh Trails (2.70s -> 3.35s, matching f70 of reference video!)
  const swooshP = interpolate(tSec, [2.70, 3.02, 3.38], [0, 0.55, 1.0], CLAMP);
  const swooshOpacity = interpolate(tSec, [2.68, 2.82, 3.16, 3.40], [0, 0.92, 0.82, 0], CLAMP);
  const swooshStart = interpolate(swooshP, [0, 0.5, 1], [0, 0.05, 0.65], CLAMP);
  const swooshEnd = interpolate(swooshP, [0, 0.42, 1], [0.08, 0.98, 1.0], CLAMP);
  const leftSwooshD = swooshOpacity > 0.02 ? buildPartialCurve(LEFT_SWOOSH, swooshStart, swooshEnd) : '';
  const rightSwooshD = swooshOpacity > 0.02 ? buildPartialCurve(RIGHT_SWOOSH, swooshStart, swooshEnd) : '';

  // Atmospheric soft mist veils drifting across the lower letters
  const mist1X = interpolate(t, [0, 1], [W * 0.62, -W * 0.30], CLAMP);
  const mist1Y = interpolate(t, [0, 1], [H * 0.56, H * 0.34], CLAMP);
  const mist1Opacity = interpolate(t, [0, 0.36, 0.85, 1], [0.02, 0.28, 0.28, 0.20], CLAMP);

  const mist2X = interpolate(t, [0, 1], [-W * 0.25, W * 0.42], CLAMP);
  const mist2Y = interpolate(t, [0, 1], [H * 0.48, H * 0.26], CLAMP);
  const mist2Opacity = interpolate(t, [0, 0.42, 0.9, 1], [0.0, 0.20, 0.24, 0.16], CLAMP);

  // 4. L4 Grassy Hilltop + Wooden Cross (anchored solid in front of clouds, 0 bottom seam!)
  const hillScale = interpolate(e, [0, 1], [1.08, 1.15], CLAMP);
  const hillY = 18 + e * 28;

  // Warm sunlight graze sweeping across sky & hill
  const sunX = interpolate(t, [0, 1], [-480, W + 240], CLAMP);
  const sunOpacity = interpolate(t, [0, 0.25, 0.78, 1], [0.04, 0.15, 0.12, 0.05], CLAMP);

  return (
    <AbsoluteFill style={{ backgroundColor: '#13314A' }}>
      <Audio src={staticFile('audio/pray_clouds_ref.wav')} volume={1} />

      <Layer id="pray-master" x={0} y={0} effects={[grain(0.022, { seed: 19 })]}>
        {/* 1. L1 Deep Blue Sky Background */}
        <Image
          id="pray-L1-sky"
          src={staticFile('images/parallax-poc/pray-clouds/L1.png')}
          x={0}
          y={0}
          width={W}
          height={H}
          scale={skyScale}
          origin="center"
          fit="cover"
        />

        {/* Soft glowing horizon warmth brightening as clouds rise */}
        <Rect
          id="pray-horizon-glow"
          x={0}
          y={H * 0.30}
          width={W}
          height={H * 0.70}
          fill={radialGradient(['rgba(255,232,188,0.52)', 'rgba(255,220,165,0.20)', 'rgba(255,220,165,0)'])}
          blendMode="screen"
          opacity={interpolate(t, [0, 1], [0.18, 0.46], CLAMP)}
        />

        {/* 2A. Secondary Volumetric Distant Cumulus Echo */}
        <Image
          id="pray-L2-clouds-echo"
          src={staticFile('images/parallax-poc/pray-clouds/L2.png')}
          x={backCloudX}
          y={backCloudY}
          width={W}
          height={H}
          scale={backCloudScale}
          origin="center"
          fit="cover"
          opacity={backCloudOpacity}
          blendMode="screen"
          effects={[blur({ radius: 14 })]}
        />

        {/* 2B. Hero Rising Cumulus Cloud Bank */}
        <Image
          id="pray-L2-clouds-hero"
          src={staticFile('images/parallax-poc/pray-clouds/L2.png')}
          x={cloudX}
          y={cloudY}
          width={W}
          height={H}
          scale={cloudScale}
          origin="center"
          fit="cover"
          opacity={0.98}
        />

        {/* 3. Locked Typography + Animated Double-Contour White Ribbons + Swooshes + Sparks */}
        <Layer id="pray-text-group" x={textX} y={textY} scale={textScale} origin="center">
          {/* 3A. Main Cloud-Brush Text L3 */}
          <Image
            id="pray-L3-text"
            src={staticFile('images/parallax-poc/pray-clouds/L3.png')}
            x={0}
            y={0}
            width={W}
            height={H}
            fit="cover"
            opacity={textOpacity}
            effects={[glow({ radius: 14, color: '#FFF6E0', intensity: 0.22 })]}
          />

          {/* 3B. Animated Outer Double-Line Echo Ribbon */}
          <Path
            id="pray-ribbon-outer"
            d={r2OuterPath}
            stroke={{ color: '#FFFFFF', width: 2.8, cap: 'round', join: 'round' }}
            opacity={0.78}
            blendMode="screen"
            effects={[glow({ radius: 10, color: '#E8F6FF', intensity: ribbonGlowIntensity * 0.75 })]}
          />

          {/* 3C. Animated Primary Inner Contour Ribbon + Bright Liquid Tip */}
          <Path
            id="pray-ribbon-inner"
            d={r1InnerPath}
            stroke={{ color: '#FFFFFF', width: 4.6, cap: 'round', join: 'round' }}
            opacity={0.92}
            blendMode="screen"
            effects={[glow({ radius: 14, color: '#FFFFFF', intensity: ribbonGlowIntensity })]}
          />
          <Path
            id="pray-ribbon-tip"
            d={r1TipPath}
            stroke={{ color: '#FFFFFF', width: 6.4, cap: 'round', join: 'round' }}
            opacity={0.98}
            blendMode="screen"
            effects={[glow({ radius: 16, color: '#FFF9E8', intensity: ribbonGlowIntensity + 0.25 })]}
          />

          {/* 3D. Secondary Counter-Balanced Accent Trace on Opposite Flank */}
          <Path
            id="pray-ribbon-counter"
            d={r3InnerPath}
            stroke={{ color: '#FFFDF5', width: 3.4, cap: 'round', join: 'round' }}
            opacity={r3Opacity}
            blendMode="screen"
            effects={[glow({ radius: 10, color: '#E8F4FF', intensity: 0.45 })]}
          />

          {/* 3E. Climax Wing-Swoosh Trails (2.70s - 3.38s) */}
          {leftSwooshD && (
            <Path
              id="pray-swoosh-left"
              d={leftSwooshD}
              stroke={{ color: '#FFFFFF', width: 5.2, cap: 'round', join: 'round' }}
              opacity={swooshOpacity}
              blendMode="screen"
              effects={[glow({ radius: 14, color: '#FFFFFF', intensity: 0.7 })]}
            />
          )}
          {rightSwooshD && (
            <Path
              id="pray-swoosh-right"
              d={rightSwooshD}
              stroke={{ color: '#FFFFFF', width: 5.2, cap: 'round', join: 'round' }}
              opacity={swooshOpacity}
              blendMode="screen"
              effects={[glow({ radius: 14, color: '#FFFFFF', intensity: 0.7 })]}
            />
          )}

          {/* 3F. Climax Star-Sparks around Upper Perimeter */}
          {CLIMAX_SPARKS.map((sp) => {
            const loc = tSec - sp.startSec;
            if (loc < 0 || loc > sp.durSec) return null;
            const p = loc / sp.durSec;
            const o = Math.sin(p * Math.PI);
            const sz = sp.size * (0.65 + 0.6 * o) * (0.85 + 0.3 * random(sp.seed));
            return (
              <Ellipse
                key={sp.id}
                id={sp.id}
                x={sp.x - sz / 2}
                y={sp.y - sz / 2 - p * 18}
                width={sz}
                height={sz}
                fill="#FFFFFF"
                opacity={o * 0.95}
                blendMode="screen"
                effects={[glow({ radius: 10, color: '#FFF6D8', intensity: 0.9 })]}
              />
            );
          })}
        </Layer>

        {/* 4. Whisper-Soft Cloud Mist Veils drifting across lower letter strokes */}
        <Rect
          id="pray-mist-veil-1"
          x={mist1X}
          y={mist1Y}
          width={760}
          height={390}
          fill={radialGradient(['rgba(255,248,232,0.88)', 'rgba(255,242,216,0.38)', 'rgba(255,242,216,0)'])}
          blendMode="screen"
          opacity={mist1Opacity}
          effects={[blur({ radius: 52 })]}
        />
        <Rect
          id="pray-mist-veil-2"
          x={mist2X}
          y={mist2Y}
          width={620}
          height={320}
          fill={radialGradient(['rgba(255,246,228,0.80)', 'rgba(255,236,205,0.28)', 'rgba(255,236,205,0)'])}
          blendMode="screen"
          opacity={mist2Opacity}
          effects={[blur({ radius: 46 })]}
        />

        {/* 5. L4 Grassy Hilltop + Wooden Cross (rock-steady foreground IN FRONT OF clouds!) */}
        <Image
          id="pray-L4-hill-cross"
          src={staticFile('images/parallax-poc/pray-clouds/L4.png')}
          x={0}
          y={hillY}
          width={W}
          height={H}
          scale={hillScale}
          origin="center"
          fit="cover"
        />

        {/* Subtle warm sunlight sweep grazing across hill and sky */}
        <Layer
          id="pray-sun-sweep"
          x={sunX}
          y={-220}
          rotation={20}
          origin="center"
          opacity={sunOpacity}
          blendMode="screen"
        >
          <Rect
            id="pray-sun-beam"
            x={0}
            y={0}
            width={420}
            height={H + 460}
            fill={linearGradient(
              ['rgba(255,240,200,0)', 'rgba(255,235,185,0.72)', 'rgba(255,212,138,0.22)', 'rgba(255,240,200,0)'],
              { angle: 90 },
            )}
            effects={[blur({ radius: 48 })]}
          />
        </Layer>

        {/* Soft Cinema Vignette */}
        <Rect
          id="pray-vignette"
          x={0}
          y={0}
          width={W}
          height={H}
          fill={radialGradient(['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(8,18,28,0.42)'])}
          opacity={0.75}
        />
      </Layer>
    </AbsoluteFill>
  );
};

registerRoot(() => (
  <Composition
    id="ParallaxPrayClouds60fps"
    component={PrayCloudsReel}
    durationInFrames={TOTAL_FRAMES}
    fps={FPS}
    width={W}
    height={H}
  />
));
