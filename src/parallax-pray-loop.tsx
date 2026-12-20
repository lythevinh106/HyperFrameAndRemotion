import React from 'react';
import {
  AbsoluteFill,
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
const INTRO_FRAMES = 180; // 3.0s
const LOOP_FRAMES = 240; // 4.0s (stitched 15x => 60.0s loop)

const CLAMP = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

function wrapIdx(i: number, n: number): number {
  return ((i % n) + n) % n;
}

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

interface WordSpec {
  id: string;
  src: string;
  startSec: number;
  endSec: number;
}

const WORDS: WordSpec[] = [
  { id: 'word-pray', src: 'images/parallax-poc/pray-clouds/words/word_01_pray.png', startSec: 0.10, endSec: 0.65 },
  { id: 'word-more', src: 'images/parallax-poc/pray-clouds/words/word_02_more.png', startSec: 0.52, endSec: 1.07 },
  { id: 'word-worry', src: 'images/parallax-poc/pray-clouds/words/word_03_worry.png', startSec: 0.94, endSec: 1.49 },
  { id: 'word-less', src: 'images/parallax-poc/pray-clouds/words/word_04_less.png', startSec: 1.36, endSec: 1.91 },
  { id: 'word-matthew', src: 'images/parallax-poc/pray-clouds/words/word_05_matthew.png', startSec: 1.82, endSec: 2.32 },
];

interface SparkSpec {
  id: string;
  x: number;
  y: number;
  size: number;
  uStart: number;
  uDur: number;
  seed: number;
}

const LOOP_SPARKS: SparkSpec[] = [
  { id: 'lsp-0', x: 240, y: 425, size: 11, uStart: 0.36, uDur: 0.22, seed: 11 },
  { id: 'lsp-1', x: 350, y: 382, size: 9, uStart: 0.42, uDur: 0.20, seed: 22 },
  { id: 'lsp-2', x: 540, y: 355, size: 12, uStart: 0.48, uDur: 0.22, seed: 33 },
  { id: 'lsp-3', x: 745, y: 392, size: 10, uStart: 0.40, uDur: 0.20, seed: 44 },
  { id: 'lsp-4', x: 842, y: 472, size: 11, uStart: 0.52, uDur: 0.20, seed: 55 },
  { id: 'lsp-5', x: 185, y: 545, size: 8, uStart: 0.58, uDur: 0.18, seed: 66 },
  { id: 'lsp-6', x: 882, y: 565, size: 8, uStart: 0.46, uDur: 0.22, seed: 77 },
];

// Shared exact seam state matching loop u = 0
const SEAM = {
  skyScale: 1.09,
  cloudX: -20,
  cloudY: -170,
  cloudScale: 1.40,
  backCloudX: 10,
  backCloudY: -210,
  backCloudScale: 1.46,
  backCloudOpacity: 0.34,
  textX: 0,
  textY: -10,
  textScale: 1.02,
  hillX: 0,
  hillY: 16,
  hillScale: 1.08,
  outerHead: 0.72,
  innerHead: 0.22,
};

const PrayLoopScene: React.FC<{ mode: 'intro' | 'loop' }> = ({ mode }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isLoop = mode === 'loop';

  const t = frame / INTRO_FRAMES;
  const eIntro = Easing.inOut(Easing.cubic)(Math.max(0, Math.min(1, t)));
  const tSec = frame / fps;

  const u = frame / LOOP_FRAMES;
  const cWave = (1 - Math.cos(2 * Math.PI * u)) * 0.5;
  const sWave = Math.sin(2 * Math.PI * u);

  // Camera & layer transforms (seam-exact at intro end == loop u=0)
  const skyScale = isLoop
    ? SEAM.skyScale + 0.02 * cWave
    : interpolate(eIntro, [0, 1], [1.05, SEAM.skyScale], CLAMP);

  const cloudX = isLoop
    ? SEAM.cloudX - 35 * sWave
    : interpolate(eIntro, [0, 1], [55, SEAM.cloudX], CLAMP);
  const cloudY = isLoop
    ? SEAM.cloudY - 32 * cWave
    : interpolate(eIntro, [0, 1], [25, SEAM.cloudY], CLAMP);
  const cloudScale = isLoop
    ? SEAM.cloudScale + 0.04 * cWave
    : interpolate(eIntro, [0, 1], [1.22, SEAM.cloudScale], CLAMP);

  const backCloudX = isLoop
    ? SEAM.backCloudX + 42 * sWave
    : interpolate(eIntro, [0, 1], [-65, SEAM.backCloudX], CLAMP);
  const backCloudY = isLoop
    ? SEAM.backCloudY - 38 * cWave
    : interpolate(eIntro, [0, 1], [85, SEAM.backCloudY], CLAMP);
  const backCloudScale = isLoop
    ? SEAM.backCloudScale + 0.05 * cWave
    : interpolate(eIntro, [0, 1], [1.28, SEAM.backCloudScale], CLAMP);
  const backCloudOpacity = isLoop
    ? SEAM.backCloudOpacity + 0.08 * cWave
    : interpolate(eIntro, [0, 1], [0.18, SEAM.backCloudOpacity], CLAMP);

  const textX = isLoop
    ? SEAM.textX + 5 * cWave
    : interpolate(eIntro, [0, 1], [0, SEAM.textX], CLAMP);
  const textY = isLoop
    ? SEAM.textY + 12 * sWave
    : interpolate(eIntro, [0, 1], [10, SEAM.textY], CLAMP);
  const textScale = isLoop
    ? SEAM.textScale + 0.015 * cWave
    : interpolate(eIntro, [0, 1], [0.99, SEAM.textScale], CLAMP);

  const hillX = isLoop ? SEAM.hillX - 8 * sWave : 0;
  const hillY = isLoop
    ? SEAM.hillY + 10 * cWave
    : interpolate(eIntro, [0, 1], [4, SEAM.hillY], CLAMP);
  const hillScale = isLoop
    ? SEAM.hillScale + 0.02 * cWave
    : interpolate(eIntro, [0, 1], [1.04, SEAM.hillScale], CLAMP);

  // Full L3 opacity: hidden during word-by-word reveal, crossfaded in by 2.55s
  const fullL3Opacity = isLoop ? 1 : interpolate(tSec, [2.32, 2.55], [0, 1], CLAMP);
  const wordsGroupOpacity = isLoop ? 0 : interpolate(tSec, [2.32, 2.55], [1, 0], CLAMP);

  // Ribbons: in intro, ignite strictly AFTER all 5 words finish (2.48s -> 3.00s)
  // Speed = (0.72 - 0.59) / 0.52 = 0.25 rev/s == loop speed 1 / 4.0s
  const introRibbonP = Math.max(0, Math.min(1, (tSec - 2.48) / 0.52));
  const outerOpacity = isLoop ? 0.92 : introRibbonP * 0.92;
  const innerOpacity = isLoop ? 0.85 : introRibbonP * 0.85;
  const outerHead = isLoop
    ? (SEAM.outerHead + u) % 1
    : (0.59 + introRibbonP * 0.13) % 1;
  const innerHead = isLoop
    ? (SEAM.innerHead + u) % 1
    : (0.09 + introRibbonP * 0.13) % 1;

  const outerSpan = 0.34;
  const innerSpan = 0.28;
  const outerD = outerOpacity > 0.01 ? buildArcPath(PRAY_CONTOUR_OUTER, outerHead - outerSpan, outerHead) : '';
  const innerD = innerOpacity > 0.01 ? buildArcPath(PRAY_CONTOUR_INNER, innerHead - innerSpan, innerHead) : '';
  const tipD = outerOpacity > 0.01 ? buildArcPath(PRAY_CONTOUR_OUTER, outerHead - 0.055, outerHead) : '';
  const innerTipD = innerOpacity > 0.01 ? buildArcPath(PRAY_CONTOUR_INNER, innerHead - 0.045, innerHead) : '';

  const ribbonGlow = isLoop ? 0.72 + 0.22 * cWave : 0.72 * introRibbonP;

  // Periodic wing swooshes strictly inside u in [0.35, 0.85] (0 at seam!)
  let swooshOpacity = 0;
  let leftSwooshD = '';
  let rightSwooshD = '';
  if (isLoop && u >= 0.35 && u <= 0.85) {
    const swP = (u - 0.35) / 0.5;
    swooshOpacity = Math.sin(swP * Math.PI) * 0.82;
    const swStart = Math.max(0, swP * 1.15 - 0.45);
    const swEnd = Math.min(1, swP * 1.35);
    if (swEnd > swStart + 0.02) {
      leftSwooshD = buildPartialCurve(LEFT_SWOOSH, swStart, swEnd);
      rightSwooshD = buildPartialCurve(RIGHT_SWOOSH, swStart, swEnd);
    }
  }

  // Periodic mist veils (zero-derivative wave in loop, smooth ease in intro)
  const mist1X = isLoop ? 80 + 130 * sWave : interpolate(eIntro, [0, 1], [-100, 80], CLAMP);
  const mist1Y = isLoop ? 770 + 28 * cWave : interpolate(eIntro, [0, 1], [860, 770], CLAMP);
  const mist1Op = isLoop ? 0.22 + 0.10 * cWave : interpolate(eIntro, [0, 1], [0.10, 0.22], CLAMP);

  const mist2X = isLoop ? 360 - 110 * sWave : interpolate(eIntro, [0, 1], [520, 360], CLAMP);
  const mist2Y = isLoop ? 660 - 24 * cWave : interpolate(eIntro, [0, 1], [760, 660], CLAMP);
  const mist2Op = isLoop ? 0.18 + 0.08 * cWave : interpolate(eIntro, [0, 1], [0.06, 0.18], CLAMP);

  // Subtle sunlight sweep in loop strictly inside u in [0.12, 0.82] (0 at seam!)
  let sunOp = 0;
  let sunX = -460;
  if (isLoop && u >= 0.12 && u <= 0.82) {
    const sp = (u - 0.12) / 0.70;
    sunOp = Math.sin(sp * Math.PI) * 0.20;
    sunX = interpolate(sp, [0, 1], [-460, W + 180], CLAMP);
  }

  const grainSeed = isLoop ? 400 + (frame % LOOP_FRAMES) : 100 + frame;

  return (
    <AbsoluteFill style={{ backgroundColor: '#133E63' }}>
      <Layer id={`pray-root-${mode}`} effects={[grain(0.025, { seed: grainSeed })]}>
        {/* 1. L1 Deep Blue Sky */}
        <Image
          id={`pray-sky-${mode}`}
          src={staticFile('images/parallax-poc/pray-clouds/L1.png')}
          x={0}
          y={0}
          width={W}
          height={H}
          scale={skyScale}
          origin="center"
          fit="cover"
        />

        {/* 2A. Distant Soft Volumetric Cloud Echo */}
        <Image
          id={`pray-cloud-back-${mode}`}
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

        {/* 2B. Hero Rising Cumulus Clouds */}
        <Image
          id={`pray-cloud-hero-${mode}`}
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

        {/* 3. Locked Typography + Word Reveal + Glowing Double Contour Ribbons */}
        <Layer id={`pray-text-group-${mode}`} x={textX} y={textY} scale={textScale} origin="center">
          {/* 3A. Intro word-by-word cloud-vapor reveal */}
          {!isLoop && wordsGroupOpacity > 0.005 && (
            <Layer id="pray-words-reveal" opacity={wordsGroupOpacity}>
              {WORDS.map((wd) => {
                const rawP = (tSec - wd.startSec) / (wd.endSec - wd.startSec);
                const p = Math.max(0, Math.min(1, rawP));
                const ep = Easing.out(Easing.cubic)(p);
                if (p <= 0.001) return null;
                const wBlur = (1 - ep) * 16;
                const wScale = 0.90 + 0.10 * ep;
                const wY = (1 - ep) * 22;
                return (
                  <Image
                    key={wd.id}
                    id={wd.id}
                    src={staticFile(wd.src)}
                    x={0}
                    y={wY}
                    width={W}
                    height={H}
                    scale={wScale}
                    origin="center"
                    fit="cover"
                    opacity={ep}
                    effects={
                      wBlur > 0.25
                        ? [blur({ radius: wBlur }), glow({ radius: 14, color: '#FFF6E0', intensity: 0.24 * ep })]
                        : [glow({ radius: 14, color: '#FFF6E0', intensity: 0.22 })]
                    }
                  />
                );
              })}
            </Layer>
          )}

          {/* 3B. Full L3 Cloud-Brush Text (crossfaded in seamlessly at 2.32s-2.55s) */}
          {fullL3Opacity > 0.005 && (
            <Image
              id={`pray-L3-full-${mode}`}
              src={staticFile('images/parallax-poc/pray-clouds/L3.png')}
              x={0}
              y={0}
              width={W}
              height={H}
              fit="cover"
              opacity={fullL3Opacity}
              effects={[glow({ radius: 14, color: '#FFF6E0', intensity: isLoop ? 0.22 + 0.08 * cWave : 0.22 })]}
            />
          )}

          {/* 3C. Glowing Outer Ribbon (starts AFTER all words appear!) */}
          {outerD && (
            <Path
              id={`pray-ribbon-outer-glow-${mode}`}
              d={outerD}
              stroke={{ color: '#DDF4FF', width: 8.5, cap: 'round', join: 'round' }}
              opacity={outerOpacity * 0.42}
              blendMode="screen"
              effects={[blur({ radius: 5 })]}
            />
          )}
          {outerD && (
            <Path
              id={`pray-ribbon-outer-core-${mode}`}
              d={outerD}
              stroke={{ color: '#FFFFFF', width: 3.2, cap: 'round', join: 'round' }}
              opacity={outerOpacity}
              blendMode="screen"
              effects={[glow({ radius: 10, color: '#E8F6FF', intensity: ribbonGlow * 0.85 })]}
            />
          )}
          {tipD && (
            <Path
              id={`pray-ribbon-outer-tip-${mode}`}
              d={tipD}
              stroke={{ color: '#FFFDF5', width: 4.8, cap: 'round', join: 'round' }}
              opacity={Math.min(1, outerOpacity * 1.08)}
              blendMode="screen"
              effects={[glow({ radius: 14, color: '#FFF8E2', intensity: ribbonGlow + 0.2 })]}
            />
          )}

          {/* 3D. Glowing Inner Counter Ribbon */}
          {innerD && (
            <Path
              id={`pray-ribbon-inner-core-${mode}`}
              d={innerD}
              stroke={{ color: '#FFFFFF', width: 3.6, cap: 'round', join: 'round' }}
              opacity={innerOpacity}
              blendMode="screen"
              effects={[glow({ radius: 12, color: '#FFFFFF', intensity: ribbonGlow })]}
            />
          )}
          {innerTipD && (
            <Path
              id={`pray-ribbon-inner-tip-${mode}`}
              d={innerTipD}
              stroke={{ color: '#FFFFFF', width: 5.2, cap: 'round', join: 'round' }}
              opacity={Math.min(1, innerOpacity * 1.1)}
              blendMode="screen"
              effects={[glow({ radius: 15, color: '#FFF8E6', intensity: ribbonGlow + 0.15 })]}
            />
          )}

          {/* 3E. Periodic Wing-Swoosh Trails (loop u in [0.35, 0.85]) */}
          {leftSwooshD && swooshOpacity > 0.01 && (
            <Path
              id={`pray-swoosh-left-${mode}`}
              d={leftSwooshD}
              stroke={{ color: '#FFFFFF', width: 4.6, cap: 'round', join: 'round' }}
              opacity={swooshOpacity}
              blendMode="screen"
              effects={[glow({ radius: 14, color: '#FFFFFF', intensity: 0.65 })]}
            />
          )}
          {rightSwooshD && swooshOpacity > 0.01 && (
            <Path
              id={`pray-swoosh-right-${mode}`}
              d={rightSwooshD}
              stroke={{ color: '#FFFFFF', width: 4.6, cap: 'round', join: 'round' }}
              opacity={swooshOpacity}
              blendMode="screen"
              effects={[glow({ radius: 14, color: '#FFFFFF', intensity: 0.65 })]}
            />
          )}

          {/* 3F. Periodic Star-Sparks (strictly inside loop u in [0.36, 0.76]) */}
          {isLoop &&
            LOOP_SPARKS.map((sp) => {
              const loc = u - sp.uStart;
              if (loc < 0 || loc > sp.uDur) return null;
              const p = loc / sp.uDur;
              const o = Math.sin(p * Math.PI);
              const sz = sp.size * (0.65 + 0.6 * o) * (0.85 + 0.3 * random(sp.seed));
              return (
                <Ellipse
                  key={sp.id}
                  id={sp.id}
                  x={sp.x - sz / 2}
                  y={sp.y - sz / 2 - p * 20}
                  width={sz}
                  height={sz}
                  fill="#FFFFFF"
                  opacity={o * 0.92}
                  blendMode="screen"
                  effects={[glow({ radius: 10, color: '#FFF6D8', intensity: 0.88 })]}
                />
              );
            })}
        </Layer>

        {/* 4. Whisper-Soft Mist Veils */}
        <Rect
          id={`pray-mist-1-${mode}`}
          x={mist1X}
          y={mist1Y}
          width={760}
          height={390}
          fill={radialGradient(['rgba(255,248,232,0.88)', 'rgba(255,242,216,0.38)', 'rgba(255,242,216,0)'])}
          blendMode="screen"
          opacity={mist1Op}
          effects={[blur({ radius: 52 })]}
        />
        <Rect
          id={`pray-mist-2-${mode}`}
          x={mist2X}
          y={mist2Y}
          width={620}
          height={320}
          fill={radialGradient(['rgba(255,246,228,0.80)', 'rgba(255,236,205,0.28)', 'rgba(255,236,205,0)'])}
          blendMode="screen"
          opacity={mist2Op}
          effects={[blur({ radius: 46 })]}
        />

        {/* 5. L4 Grassy Hilltop + Wooden Cross */}
        <Image
          id={`pray-hill-${mode}`}
          src={staticFile('images/parallax-poc/pray-clouds/L4.png')}
          x={hillX}
          y={hillY}
          width={W}
          height={H}
          scale={hillScale}
          origin="center"
          fit="cover"
        />

        {/* 6. Subtle Sunlight Sweep (loop only, 0 at seam) */}
        {sunOp > 0.005 && (
          <Layer
            id={`pray-sun-${mode}`}
            x={sunX}
            y={-220}
            rotation={20}
            origin="center"
            opacity={sunOp}
            blendMode="screen"
          >
            <Rect
              id={`pray-sun-beam-${mode}`}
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
        )}

        {/* 7. Soft Cinema Vignette */}
        <Rect
          id={`pray-vignette-${mode}`}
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

const PrayLoopIntro: React.FC = () => <PrayLoopScene mode="intro" />;
const PrayLoopUnit: React.FC = () => <PrayLoopScene mode="loop" />;

registerRoot(() => (
  <>
    <Composition
      id="PrayLoopIntro"
      component={PrayLoopIntro}
      durationInFrames={INTRO_FRAMES}
      fps={FPS}
      width={W}
      height={H}
    />
    <Composition
      id="PrayLoopUnit"
      component={PrayLoopUnit}
      durationInFrames={LOOP_FRAMES}
      fps={FPS}
      width={W}
      height={H}
    />
  </>
));
