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
  dropShadow,
  glow,
  grain,
  interpolate,
  linearGradient,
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
const H = 1440;
const FPS = 90;
const TOTAL_FRAMES = 540; // 6.0s

const CLAMP = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

interface WordSpec {
  id: string;
  file: string;
  startSec: number;
  cx: number;
  cy: number;
  isAccent?: boolean;
}

const WORDS: WordSpec[] = [
  { id: 'w1-khong', file: 'word_1_khong.png', startSec: 0.35, cx: 0.3964, cy: 0.2734 },
  { id: 'w2-he', file: 'word_2_he.png', startSec: 1.00, cx: 0.2674, cy: 0.4180 },
  { id: 'w3-co', file: 'word_3_co.png', startSec: 1.60, cx: 0.6343, cy: 0.3793, isAccent: true },
  { id: 'w4-cong', file: 'word_4_cong.png', startSec: 2.25, cx: 0.2980, cy: 0.5938 },
  { id: 'w5-thuc', file: 'word_5_thuc.png', startSec: 2.80, cx: 0.7355, cy: 0.5187 },
  { id: 'w6-bimat', file: 'word_6_bimat.png', startSec: 3.50, cx: 0.5868, cy: 0.7205 },
];

interface MoteSpec {
  id: string;
  baseX: number;
  baseY: number;
  size: number;
  speedX: number;
  speedY: number;
  phase: number;
  opacity: number;
  color: string;
}

function buildMotes(count: number, seedOffset: number): MoteSpec[] {
  const out: MoteSpec[] = [];
  for (let i = 0; i < count; i++) {
    const s = seedOffset + i * 29.3;
    out.push({
      id: `grass-mote-${i}`,
      baseX: random(s + 1) * W,
      baseY: random(s + 2) * H,
      size: 4 + random(s + 3) * 7,
      speedX: (random(s + 4) - 0.35) * 18,
      speedY: -10 - random(s + 5) * 20,
      phase: random(s + 6) * Math.PI * 2,
      opacity: 0.16 + random(s + 7) * 0.22,
      color: random(s + 8) > 0.3 ? '#FFF7C2' : '#D9FF85',
    });
  }
  return out;
}

const MOTES = buildMotes(18, 70);

const GrassVietnameseReel: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = Math.max(0, Math.min(1, frame / Math.max(1, TOTAL_FRAMES - 1)));
  // Calm, authoritative 1-way overhead drone pull-back (ZERO wobble, ZERO rotation!)
  const e = Easing.out(Easing.cubic)(t);
  const tSec = frame / fps;

  const grassScale = interpolate(e, [0, 1], [1.18, 1.03], CLAMP);
  const wordPlaneScale = interpolate(e, [0, 1], [1.15, 1.015], CLAMP);
  const breathe = 1 + Math.sin(tSec * 2.0) * 0.004;
  const heroScale = interpolate(e, [0, 1], [1.12, 1.0], CLAMP) * breathe;

  // Gentle diagonal sunlight sweep passing calmly across the lawn once
  const sweepX = interpolate(t, [0, 1], [-520, W + 260], CLAMP);
  const sweepOpacity = interpolate(t, [0, 0.18, 0.82, 1], [0.04, 0.14, 0.12, 0.04], CLAMP);

  // Editorial Vietnamese magazine footer fades in softly right after "BÍ MẬT." lands
  const footerEnter = interpolate(frame, [Math.round(3.95 * fps), Math.round(4.45 * fps)], [0, 1], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill style={{ backgroundColor: '#0E1408' }}>
      <Layer id="grass-master" x={0} y={0} effects={[grain(0.024, { seed: 11 })]}>
        {/* 1. L1 Sunlit Grass Field (calm 1-way pull-back, 0 wobble, 0 rotation) */}
        <Image
          id="grass-L1"
          src={staticFile('images/parallax-poc/grass-vi/L1.png')}
          x={0}
          y={0}
          width={W}
          height={H}
          scale={grassScale}
          origin="center"
          fit="cover"
          effects={[blur({ radius: 0.7 })]}
        />

        {/* 2. L2 Sequential Word-by-Word Stamp Snap (strictly behind L3 person!) */}
        <Layer id="grass-words-plane" x={0} y={0} scale={wordPlaneScale} origin="center">
          {WORDS.map((w) => {
            const startF = Math.round(w.startSec * fps);
            if (frame < startF) return null;
            const local = frame - startF;
            const snapDur = Math.round(0.18 * fps); // 16 frames @ 90fps
            const p = interpolate(local, [0, snapDur], [0, 1], {
              ...CLAMP,
              easing: Easing.out(Easing.cubic),
            });
            const s = interpolate(p, [0, 1], [1.08, 1.0], CLAMP);
            const opacity = interpolate(local, [0, Math.round(0.10 * fps)], [0, 1], CLAMP);
            // Scale cleanly around this word's exact pixel center (cx * W, cy * H)
            const ox = (w.cx * W - W / 2) * (1 - s);
            const oy = (w.cy * H - H / 2) * (1 - s);
            // Accent lime pulse for "CÓ" right as it lands
            const accentPulse = w.isAccent
              ? interpolate(local, [0, Math.round(0.12 * fps), Math.round(0.60 * fps)], [0.0, 0.78, 0.16], CLAMP)
              : 0;
            const effects = [
              dropShadow({ x: 2, y: 7, blur: 12, color: 'rgba(10, 18, 4, 0.42)' }),
              ...(w.isAccent && accentPulse > 0.02
                ? [glow({ radius: 18, color: '#D8FF5A', intensity: accentPulse })]
                : []),
            ];

            return (
              <Image
                key={w.id}
                id={w.id}
                src={staticFile(`images/parallax-poc/grass-vi/words/${w.file}`)}
                x={ox}
                y={oy}
                width={W}
                height={H}
                scale={s}
                origin="center"
                fit="cover"
                opacity={opacity}
                effects={effects}
              />
            );
          })}
        </Layer>

        {/* 3. Subtle Sunlit Meadow Light Sweep */}
        <Layer
          id="grass-sun-sweep"
          x={sweepX}
          y={-220}
          rotation={24}
          origin="center"
          opacity={sweepOpacity}
          blendMode="screen"
        >
          <Rect
            id="grass-sun-beam"
            x={0}
            y={0}
            width={420}
            height={H + 480}
            fill={linearGradient(
              ['rgba(255,248,196,0)', 'rgba(255,245,180,0.70)', 'rgba(218,255,140,0.18)', 'rgba(255,248,196,0)'],
              { angle: 90 },
            )}
            effects={[blur({ radius: 44 })]}
          />
        </Layer>

        {/* 4. Minimal Calm Meadow Motes */}
        <Layer id="grass-motes-tier" x={0} y={0}>
          {MOTES.map((m) => {
            const px = ((m.baseX + m.speedX * tSec) % (W + 80) + (W + 80)) % (W + 80) - 40;
            const py = ((m.baseY + m.speedY * tSec) % (H + 80) + (H + 80)) % (H + 80) - 40;
            const twinkle = 0.65 + 0.35 * Math.sin(tSec * 2.2 + m.phase);
            return (
              <Ellipse
                key={m.id}
                id={m.id}
                x={px}
                y={py}
                width={m.size}
                height={m.size}
                fill={m.color}
                opacity={m.opacity * twinkle}
                blendMode="screen"
                effects={[blur({ radius: 1.5 })]}
              />
            );
          })}
        </Layer>

        {/* 5. L3 Person + Red Book Hero (stays ON TOP of HỀ & CÔNG THỨC, casts realistic shadow!) */}
        <Image
          id="grass-L3-person"
          src={staticFile('images/parallax-poc/grass-vi/L3.png')}
          x={0}
          y={0}
          width={W}
          height={H}
          scale={heroScale}
          origin="center"
          fit="cover"
          effects={[dropShadow({ x: 10, y: 20, blur: 22, color: 'rgba(8, 16, 4, 0.48)' })]}
        />

        {/* 6. Soft Bottom Scrim & Vietnamese Editorial Footer */}
        <Rect
          id="grass-bottom-scrim"
          x={0}
          y={H - 180}
          width={W}
          height={180}
          fill={linearGradient(['rgba(8, 14, 4, 0)', 'rgba(8, 14, 4, 0.58)'], { angle: 180 })}
          opacity={footerEnter}
        />
        <Layer id="grass-footer" x={0} y={H - 72 + (1 - footerEnter) * 10} opacity={footerEnter * 0.94}>
          <Text
            id="grass-footer-left"
            x={46}
            y={8}
            font={VOX_FONTS.body}
            weight={700}
            size={18}
            color="#FFFFFF"
            effects={[dropShadow({ x: 0, y: 2, blur: 6, color: 'rgba(0,0,0,0.8)' })]}
          >
            ẤN PHẨM · 2026
          </Text>
          <Text
            id="grass-footer-center"
            x={260}
            y={0}
            font="Playfair Display"
            weight={700}
            size={28}
            color="#FFF7DC"
            maxWidth={560}
            align="center"
            effects={[dropShadow({ x: 0, y: 2, blur: 8, color: 'rgba(0,0,0,0.85)' })]}
          >
            Từ người sáng tạo cho người sáng tạo
          </Text>
          <Text
            id="grass-footer-right"
            x={W - 150}
            y={8}
            font={VOX_FONTS.body}
            weight={700}
            size={18}
            color="#FFFFFF"
            align="right"
            maxWidth={104}
            effects={[dropShadow({ x: 0, y: 2, blur: 6, color: 'rgba(0,0,0,0.8)' })]}
          >
            LƯU LẠI
          </Text>
        </Layer>

        {/* 7. Soft Cinema Vignette */}
        <Rect
          id="grass-vignette"
          x={0}
          y={0}
          width={W}
          height={H}
          fill={radialGradient(['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(8,14,4,0.42)'])}
          opacity={0.78}
        />
      </Layer>
    </AbsoluteFill>
  );
};

registerRoot(() => (
  <Composition
    id="ParallaxGrassVi90fps"
    component={GrassVietnameseReel}
    durationInFrames={TOTAL_FRAMES}
    fps={FPS}
    width={W}
    height={H}
  />
));
