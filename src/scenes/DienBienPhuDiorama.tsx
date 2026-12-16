import type { ReactNode } from 'react';
import {
  AbsoluteFill,
  Camera,
  Canvas,
  Ellipse,
  Image,
  Layer,
  Rect,
  Text,
  brightness,
  contrast,
  dropShadow,
  glow,
  hueRotate,
  interpolate,
  linearGradient,
  radialGradient,
  random,
  sepia,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from '@kinetographdev/core';
import { VOX_COLORS, VOX_FONTS } from '../lib/voxTheme';

const ASSET_BASE = 'images/dien-bien-phu-1954';
const asset = (name: string) => staticFile(`${ASSET_BASE}/${name}`);

const PAPER_SHADOW = [dropShadow({ x: 3, y: 10, blur: 16, color: 'rgba(14, 10, 6, 0.44)' })];
const SOFT_SHADOW = [dropShadow({ x: 0, y: 6, blur: 12, color: 'rgba(14, 10, 6, 0.30)' })];
const FIRE_GLOW = [glow({ radius: 18, color: '#ff7b24', intensity: 1.25 })];

interface ChapterMeta {
  id: string;
  start: number;
  end: number;
  code: string;
  title: string;
  subtitle: string;
  badgeWidth: number;
}

const CHAPTERS: ChapterMeta[] = [
  {
    id: 'act1',
    start: 0,
    end: 255,
    code: '1954',
    title: 'ĐIỆN BIÊN PHỦ · 13/3/1954',
    subtitle: 'Lòng chảo Mường Thanh giữa mùa hoa ban',
    badgeWidth: 515,
  },
  {
    id: 'act2',
    start: 255,
    end: 510,
    code: 'I',
    title: 'DÂN CÔNG HỎA TUYẾN',
    subtitle: 'Xe đạp thồ vượt rừng đêm Tây Bắc',
    badgeWidth: 450,
  },
  {
    id: 'act3',
    start: 510,
    end: 765,
    code: 'II',
    title: 'HÒ KÉO PHÁO VÀO TRẬN ĐỊA',
    subtitle: 'Lựu pháo 105mm vượt dốc núi hiểm trở',
    badgeWidth: 495,
  },
  {
    id: 'act4',
    start: 765,
    end: 1020,
    code: 'III',
    title: '56 NGÀY ĐÊM',
    subtitle: 'Khoét núi, ngủ hầm, giao thông hào chữ chi',
    badgeWidth: 520,
  },
  {
    id: 'act5',
    start: 1020,
    end: 1290,
    code: 'IV',
    title: 'SIẾT CHẶT VÒNG VÂY',
    subtitle: 'Khép kín trận địa lòng chảo Mường Thanh',
    badgeWidth: 505,
  },
  {
    id: 'act6',
    start: 1290,
    end: 1530,
    code: '6/5',
    title: 'ĐỒI A1 · ĐÊM 6/5/1954',
    subtitle: 'Quả bộc phá 960kg rung chuyển lòng chảo',
    badgeWidth: 505,
  },
  {
    id: 'act7',
    start: 1530,
    end: 1800,
    code: '7/5',
    title: 'TỔNG CÔNG KÍCH · HẦM ĐỜ CÁT',
    subtitle: 'Cờ Quyết chiến Quyết thắng tung bay',
    badgeWidth: 520,
  },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function actOpacity(frame: number, start: number, end: number): number {
  const fadeIn = start === 0 ? 1 : clamp01((frame - (start - 7)) / 14);
  const fadeOut = end === 1800 ? 1 : clamp01((end + 7 - frame) / 14);
  return Math.min(fadeIn, fadeOut);
}

function isActVisible(frame: number, start: number, end: number): boolean {
  const lo = start === 0 ? 0 : start - 7;
  const hi = end === 1800 ? 1800 : end + 7;
  return frame >= lo && frame <= hi;
}

function actSlideX(frame: number, start: number, end: number): number {
  const inX = start === 0 ? 0 : interpolate(clamp01((frame - (start - 7)) / 14), [0, 1], [36, 0]);
  const outX = end === 1800 ? 0 : interpolate(clamp01((frame - (end - 7)) / 14), [0, 1], [0, -36]);
  return inX + outX;
}

function walkBob(localFrame: number, speed = 0.32, amp = 9): number {
  return -Math.abs(Math.sin(localFrame * speed)) * amp;
}

interface EmberLayerProps {
  seedPrefix: string;
  count: number;
  localFrame: number;
  baseY?: number;
  spreadX?: number;
  colorHot?: string;
}

const EmberParticles = ({
  seedPrefix,
  count,
  localFrame,
  baseY = 980,
  spreadX = 1600,
  colorHot = '#ffd166',
}: EmberLayerProps) => {
  const items: ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const sx = random(`${seedPrefix}-x-${i}`);
    const sp = random(`${seedPrefix}-sp-${i}`);
    const sz = 4 + random(`${seedPrefix}-sz-${i}`) * 7;
    const phase = random(`${seedPrefix}-ph-${i}`) * 120;
    const cycle = (localFrame * (1.7 + sp * 1.4) + phase) % 140;
    const progress = cycle / 140;
    const x = 160 + sx * spreadX + Math.sin(progress * Math.PI * 3 + i) * 32;
    const y = baseY - progress * 680;
    const op = Math.sin(progress * Math.PI) * 0.88;
    if (op > 0.02 && y > 40 && y < 1060) {
      items.push(
        <Rect
          key={`${seedPrefix}-${i}`}
          x={x}
          y={y}
          width={sz}
          height={sz}
          radius={sz / 2}
          fill={i % 2 === 0 ? colorHot : '#ff6b35'}
          opacity={op}
        />,
      );
    }
  }
  return <Layer id={`${seedPrefix}-embers`}>{items}</Layer>;
};

interface ForegroundStripProps {
  id: string;
  src: string;
  imgH: number;
  z: number;
  y: number;
  scrollX: number;
  scale?: number;
  effects?: ReturnType<typeof dropShadow | typeof brightness | typeof contrast | typeof sepia>[];
}

const ForegroundStrip = ({
  id,
  src,
  imgH,
  z,
  y,
  scrollX,
  scale = 0.58,
  effects = PAPER_SHADOW,
}: ForegroundStripProps) => {
  const tileW = Math.round(1920 * scale);
  const tileH = Math.round(imgH * scale);
  const overlap = 80;
  return (
    <Layer id={id} z={z} y={y} effects={effects}>
      <Image src={asset(src)} x={scrollX} y={0} width={tileW} height={tileH} />
      <Image src={asset(src)} x={scrollX + tileW - overlap} y={0} width={tileW} height={tileH} />
    </Layer>
  );
};

interface BgBackdropProps {
  id: string;
  src: string;
  z?: number;
  xOffset?: number;
  yOffset?: number;
  scale?: number;
  rotation?: number;
  effects?: ReturnType<typeof brightness | typeof contrast | typeof sepia>[];
}

const BgBackdrop = ({
  id,
  src,
  z = -240,
  xOffset = 0,
  yOffset = 0,
  scale = 1.56,
  rotation = 0,
  effects,
}: BgBackdropProps) => (
  <Layer id={id} x={960 + xOffset} y={540 + yOffset} z={z} scale={scale} rotation={rotation} effects={effects}>
    <Image src={asset(src)} x={-960} y={-540} width={1920} height={1080} />
  </Layer>
);

const ChapterBadge = ({ chapter, opacity }: { chapter: ChapterMeta; opacity: number }) => {
  if (opacity <= 0.01) return null;
  const badgeH = 78;
  const boxW = chapter.badgeWidth;
  return (
    <Layer id="chapter-badge" x={52} y={38} opacity={opacity} effects={SOFT_SHADOW}>
      <Rect
        x={0}
        y={0}
        width={boxW}
        height={badgeH}
        radius={6}
        fill="#f6efe2"
        stroke={{ color: '#c4b496', width: 2 }}
      />
      <Rect
        x={14}
        y={13}
        width={56}
        height={52}
        radius={5}
        fill="#f6ded8"
        stroke={{ color: '#d79e96', width: 1.5 }}
      />
      <Text
        id="badge-code"
        x={14}
        y={24}
        maxWidth={56}
        align="center"
        font={VOX_FONTS.headline}
        weight={800}
        size={26}
        color={VOX_COLORS.red}
      >
        {chapter.code}
      </Text>
      <Text
        id="badge-title"
        x={84}
        y={12}
        maxWidth={boxW - 102}
        font={VOX_FONTS.headline}
        weight={800}
        size={30}
        color={VOX_COLORS.ink}
      >
        {chapter.title}
      </Text>
      <Text
        id="badge-subtitle"
        x={84}
        y={47}
        maxWidth={boxW - 102}
        font={VOX_FONTS.editorial}
        weight={400}
        size={17}
        color={VOX_COLORS.muted}
      >
        {chapter.subtitle}
      </Text>
    </Layer>
  );
};

const EndCard = ({ frame }: { frame: number }) => {
  if (frame < 1688) return null;
  const cardProgress = clamp01((frame - 1690) / 20);
  const slideY = interpolate(cardProgress, [0, 1], [-18, 0]);
  const cardW = 540;
  const cardH = 228;
  return (
    <Layer id="end-card" x={52} y={38 + slideY} opacity={cardProgress} effects={PAPER_SHADOW}>
      <Rect
        x={0}
        y={0}
        width={cardW}
        height={cardH}
        radius={8}
        fill="#f6efe2"
        stroke={{ color: '#c4b496', width: 2 }}
      />
      <Text
        id="end-kicker"
        x={28}
        y={22}
        maxWidth={cardW - 56}
        font={VOX_FONTS.body}
        weight={700}
        size={18}
        color={VOX_COLORS.red}
      >
        CHIẾN DỊCH LỊCH SỬ · 13/3 – 7/5/1954
      </Text>
      <Text
        id="end-title"
        x={28}
        y={50}
        maxWidth={cardW - 56}
        font={VOX_FONTS.headline}
        weight={800}
        size={58}
        lineHeight={1.1}
        color={VOX_COLORS.ink}
      >
        {'CHIẾN THẮNG\nĐIỆN BIÊN PHỦ'}
      </Text>
      <Text
        id="end-sub"
        x={28}
        y={184}
        maxWidth={cardW - 56}
        font={VOX_FONTS.editorial}
        weight={400}
        size={19}
        color={VOX_COLORS.muted}
      >
        Lừng lẫy năm châu, chấn động địa cầu
      </Text>
    </Layer>
  );
};

export const DienBienPhuDiorama = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Camera shake: subtle rumble in Act 4, violent shockwave decay at Act 6 boom
  let shakeX = 0;
  let shakeY = 0;
  if (frame >= 765 && frame <= 1020) {
    shakeX = Math.sin(frame * 0.45) * 3;
    shakeY = Math.cos(frame * 0.62) * 2.5;
  } else if (frame >= 1355 && frame <= 1435) {
    const decay = clamp01(1 - (frame - 1355) / 80);
    shakeX = Math.sin(frame * 2.2) * 24 * decay;
    shakeY = Math.cos(frame * 2.8) * 18 * decay;
  }

  const camX = shakeX + Math.sin(frame * 0.02) * 9;
  const camY = shakeY + Math.cos(frame * 0.015) * 5;

  const currentChapter =
    CHAPTERS.find((c) => frame >= c.start && frame < c.end) ?? CHAPTERS[CHAPTERS.length - 1];
  const badgeFadeOutBeforeEnd = frame >= 1682 ? clamp01(1 - (frame - 1682) / 8) : 1;

  const f1 = frame;
  const f2 = frame - 255;
  const f3 = frame - 510;
  const f4 = frame - 765;
  const f5 = frame - 1020;
  const f6 = frame - 1290;
  const f7 = frame - 1530;

  // Act 5 tactical encirclement + strong Dolly-in
  const t5 = clamp01(f5 / 260);
  const ringShrink = interpolate(t5, [0, 1], [1.0, 0.72]);
  const dashOffset = -(f5 * 2.4);
  const dolly5Progress = clamp01((f5 - 85) / 145);
  const dolly5Eased = dolly5Progress * dolly5Progress * (3 - 2 * dolly5Progress);
  const dolly5Scale = interpolate(dolly5Eased, [0, 1], [1.0, 1.54]);
  const dolly5YShift = interpolate(dolly5Eased, [0, 1], [0, -70]);

  // Act 6 detonation at local frame 65 (global 1355)
  const boomFrame = f6 - 65;
  const isBoom = boomFrame >= 0;
  const flashOp = isBoom ? clamp01(1 - boomFrame / 18) * 0.72 : 0;
  const shockScale = isBoom ? interpolate(clamp01(boomFrame / 36), [0, 1], [0.15, 2.8]) : 0.1;
  const shockOp = isBoom ? clamp01(1 - boomFrame / 36) * 0.85 : 0;
  const fireBoomScale = isBoom
    ? interpolate(clamp01(boomFrame / 20), [0, 1], [0.35, 1.38])
    : 0.25;

  // Act 7 flag bearer spring rise
  const flagSpring = spring({
    frame: Math.max(0, f7 - 10),
    fps,
    config: { damping: 14, stiffness: 88 },
  });

  // Climax cloud wipe ONLY between Act 6 and Act 7 (cut at 1530)
  const wipeActive = frame >= 1506 && frame <= 1554;
  const wipeT = wipeActive ? (frame - 1506) / 48 : 0;
  const wipeOp = wipeActive ? Math.sin(wipeT * Math.PI) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#120f0c' }}>
      <Camera perspective={1250} x={camX} y={camY} />

      {/* HỒI 1 (0–255): ĐIỆN BIÊN PHỦ · 13/3/1954 */}
      {isActVisible(frame, 0, 255) && (
        <Layer id="scene-act1" opacity={actOpacity(frame, 0, 255)}>
          <BgBackdrop
            id="act1-bg"
            src="bg_muong_thanh.png"
            z={-240}
            xOffset={interpolate(f1, [0, 255], [-24, 24])}
            scale={interpolate(f1, [0, 255], [1.54, 1.62])}
          />
          <Layer
            id="act1-mountains"
            z={-95}
            x={interpolate(f1, [0, 255], [-20, 16])}
            y={465}
            effects={PAPER_SHADOW}
          >
            <Image src={asset('sprite_mountains.png')} x={-40} y={0} width={2000} height={742} />
          </Layer>

          {/* 3 dù tiếp tế nằm thoáng phía bên phải Chapter Badge */}
          <Layer
            id="act1-chute-1"
            z={-25}
            x={760 + Math.sin(f1 * 0.045) * 18}
            y={interpolate(f1, [0, 255], [85, 340])}
            rotation={Math.sin(f1 * 0.05) * 6}
            scale={0.34}
            effects={SOFT_SHADOW}
          >
            <Image src={asset('sprite_parachute.png')} x={-324} y={-452} width={648} height={904} />
          </Layer>
          <Layer
            id="act1-chute-2"
            z={-5}
            x={1190 + Math.sin(f1 * 0.04 + 1.4) * 20}
            y={interpolate(f1, [0, 255], [30, 295])}
            rotation={Math.cos(f1 * 0.045) * 5}
            scale={0.40}
            effects={[hueRotate(205), ...SOFT_SHADOW]}
          >
            <Image src={asset('sprite_parachute.png')} x={-324} y={-452} width={648} height={904} />
          </Layer>
          <Layer
            id="act1-chute-3"
            z={15}
            x={1600 + Math.sin(f1 * 0.05 + 2.6) * 16}
            y={interpolate(f1, [0, 255], [65, 320])}
            rotation={Math.sin(f1 * 0.055 + 1) * 7}
            scale={0.31}
            effects={[hueRotate(38), ...SOFT_SHADOW]}
          >
            <Image src={asset('sprite_parachute.png')} x={-324} y={-452} width={648} height={904} />
          </Layer>

          {/* Hoa ban thưa thoáng trắng tinh sát đáy */}
          <ForegroundStrip
            id="act1-fg-hoaban"
            src="fg_hoaban.png"
            imgH={691}
            z={95}
            y={715}
            scrollX={interpolate(f1, [0, 255], [-20, -140])}
            scale={0.56}
          />
        </Layer>
      )}

      {/* HỒI 2 (255–510): DÂN CÔNG HỎA TUYẾN — ĐÊM XANH CHÀM SÂU */}
      {isActVisible(frame, 255, 510) && (
        <Layer
          id="scene-act2"
          opacity={actOpacity(frame, 255, 510)}
          x={actSlideX(frame, 255, 510) * 0.3}
        >
          <BgBackdrop
            id="act2-bg"
            src="bg_night_pass.png"
            z={-240}
            xOffset={interpolate(f2, [0, 255], [26, -26])}
            scale={1.56}
          />
          {/* Mặt sàn đêm chàm gradient để xe đạp thồ nổi bật */}
          <Rect
            id="act2-stage-floor"
            x={-80}
            y={710}
            width={2080}
            height={420}
            fill={linearGradient(['rgba(11, 20, 36, 0.0)', 'rgba(13, 22, 38, 0.88)', '#080e1a'])}
          />

          {/* Ánh lửa ấm rọi xuống sàn */}
          <Ellipse
            id="act2-glow-l"
            x={160}
            y={730}
            width={420}
            height={160}
            fill={radialGradient(['rgba(255, 130, 38, 0.28)', 'rgba(255, 130, 38, 0.0)'])}
          />
          <Ellipse
            id="act2-glow-r"
            x={1360}
            y={730}
            width={420}
            height={160}
            fill={radialGradient(['rgba(255, 130, 38, 0.26)', 'rgba(255, 130, 38, 0.0)'])}
          />

          {/* Đuốc lửa KHÔNG VIỀN TRẮNG */}
          <Layer
            id="act2-fire-left"
            x={365}
            y={725}
            z={10}
            scale={0.38 + Math.sin(f2 * 0.36) * 0.025}
            effects={FIRE_GLOW}
          >
            <Image src={asset('fire.png')} x={-263} y={-364} width={526} height={728} />
          </Layer>
          <Layer
            id="act2-fire-right"
            x={1575}
            y={720}
            z={10}
            scale={0.36 + Math.cos(f2 * 0.42) * 0.025}
            effects={FIRE_GLOW}
          >
            <Image src={asset('fire.png')} x={-263} y={-364} width={526} height={728} />
          </Layer>

          {/* Bóng tiếp đất dưới xe đạp thồ */}
          <Ellipse
            id="act2-ground-shadow"
            x={interpolate(f2, [0, 255], [560, 1280]) - 420}
            y={825}
            width={840}
            height={74}
            fill="rgba(4, 6, 12, 0.62)"
          />

          {/* Dân công xe đạp thồ nhún bước tiến sang phải */}
          <Layer
            id="act2-xedap"
            z={28}
            x={interpolate(f2, [0, 255], [560, 1280])}
            y={640 + walkBob(f2, 0.34, 8)}
            rotation={Math.sin(f2 * 0.16) * 1.2}
            scale={0.78}
            effects={PAPER_SHADOW}
          >
            <Image src={asset('sprite_xe_dap_tho.png')} x={-650} y={-340} width={1300} height={680} />
          </Layer>

          <EmberParticles seedPrefix="act2" count={14} localFrame={Math.max(0, f2)} />

          {/* Hoa ban nhuộm đêm sát mép đáy, không che xe đạp */}
          <ForegroundStrip
            id="act2-fg-hoaban"
            src="fg_hoaban.png"
            imgH={691}
            z={95}
            y={775}
            scrollX={interpolate(f2, [0, 255], [-20, -150])}
            scale={0.56}
            effects={[brightness(0.45), contrast(1.16), ...PAPER_SHADOW]}
          />
        </Layer>
      )}

      {/* HỒI 3 (510–765): HÒ KÉO PHÁO — HẺM NÚI SEPIA RIÊNG */}
      {isActVisible(frame, 510, 765) && (
        <Layer
          id="scene-act3"
          opacity={actOpacity(frame, 510, 765)}
          x={actSlideX(frame, 510, 765) * 0.3}
        >
          <BgBackdrop
            id="act3-bg"
            src="bg_canyon_slope.png"
            z={-240}
            xOffset={interpolate(f3, [0, 255], [22, -24])}
            scale={1.58}
            effects={[brightness(0.84), contrast(1.06)]}
          />
          <Rect
            id="act3-stage-floor"
            x={-80}
            y={730}
            width={2080}
            height={400}
            fill={linearGradient(['rgba(42, 28, 16, 0.0)', 'rgba(38, 25, 14, 0.72)', '#1e140b'])}
          />

          <Ellipse
            id="act3-ground-shadow"
            x={interpolate(f3, [0, 255], [700, 1200]) - 440}
            y={825}
            width={880}
            height={78}
            fill="rgba(16, 10, 4, 0.55)"
          />

          {/* Kéo pháo 105mm nhích từng nhịp lên dốc */}
          <Layer
            id="act3-keophao"
            z={25}
            x={interpolate(f3, [0, 255], [700, 1200]) + Math.sin(f3 * 0.22) * 9}
            y={interpolate(f3, [0, 255], [670, 595]) + walkBob(f3, 0.22, 8)}
            rotation={-6.5 + Math.sin(f3 * 0.22) * 1.4}
            scale={0.85}
            effects={PAPER_SHADOW}
          >
            <Image src={asset('sprite_keo_phao.png')} x={-652} y={-317} width={1305} height={634} />
          </Layer>

          <ForegroundStrip
            id="act3-fg-hoaban"
            src="fg_hoaban.png"
            imgH={691}
            z={95}
            y={765}
            scrollX={interpolate(f3, [0, 255], [-20, -155])}
            scale={0.56}
            effects={[sepia(0.32), brightness(0.78), ...PAPER_SHADOW]}
          />
        </Layer>
      )}

      {/* HỒI 4 (765–1020): 56 NGÀY ĐÊM — SÀN ĐỎ RỰC LỬA + KHÓI CUỘN */}
      {isActVisible(frame, 765, 1020) && (
        <Layer
          id="scene-act4"
          opacity={actOpacity(frame, 765, 1020)}
          x={actSlideX(frame, 765, 1020) * 0.3}
        >
          <BgBackdrop
            id="act4-bg"
            src="bg_trenches_battle.png"
            z={-220}
            xOffset={interpolate(f4, [0, 255], [-20, 20])}
            scale={1.56}
            effects={[brightness(0.74), contrast(1.14)]}
          />

          {/* Mặt sàn chiến hào đỏ rực cháy */}
          <Rect
            id="act4-red-floor"
            x={-80}
            y={640}
            width={2080}
            height={480}
            fill={linearGradient(['rgba(94, 20, 10, 0.0)', '#8c2412', '#64170b'])}
          />

          {/* Cuộn khói đất trôi sau lưng lính */}
          <Layer
            id="act4-smoke-left"
            z={-18}
            x={interpolate(f4, [0, 255], [520, 620])}
            y={565}
            scale={0.78}
            opacity={0.86}
            effects={SOFT_SHADOW}
          >
            <Image src={asset('sprite_smoke.png')} x={-631} y={-258} width={1263} height={517} />
          </Layer>
          <Layer
            id="act4-smoke-right"
            z={-14}
            x={interpolate(f4, [0, 255], [1420, 1300])}
            y={575}
            scaleX={-0.72}
            scaleY={0.72}
            opacity={0.82}
            effects={SOFT_SHADOW}
          >
            <Image src={asset('sprite_smoke.png')} x={-631} y={-258} width={1263} height={517} />
          </Layer>

          {/* Bóng chân lính trên sàn đỏ */}
          <Ellipse
            id="act4-ground-shadow"
            x={interpolate(f4, [0, 255], [640, 1280]) - 440}
            y={825}
            width={880}
            height={76}
            fill="rgba(32, 6, 3, 0.56)"
          />

          {/* Trung đội xung phong 4 người sắc nét */}
          <Layer
            id="act4-soldiers-front"
            z={28}
            x={interpolate(f4, [0, 255], [640, 1280])}
            y={625 + walkBob(f4, 0.44, 12)}
            rotation={Math.sin(f4 * 0.22) * 1.6}
            scale={0.82}
            effects={PAPER_SHADOW}
          >
            <Image
              src={asset('sprite_soldiers_charge.png')}
              x={-672}
              y={-325}
              width={1344}
              height={650}
            />
          </Layer>

          {/* Hai ngọn lửa phát sáng KHÔNG VIỀN TRẮNG ở 2 góc trước */}
          <Layer
            id="act4-fire-left"
            x={215}
            y={790}
            z={65}
            scale={0.70 + Math.sin(f4 * 0.42) * 0.04}
            effects={FIRE_GLOW}
          >
            <Image src={asset('fire.png')} x={-263} y={-364} width={526} height={728} />
          </Layer>
          <Layer
            id="act4-fire-right"
            x={1695}
            y={790}
            z={65}
            scale={0.66 + Math.cos(f4 * 0.39) * 0.04}
            effects={FIRE_GLOW}
          >
            <Image src={asset('fire.png')} x={-263} y={-364} width={526} height={728} />
          </Layer>

          <EmberParticles seedPrefix="act4" count={22} localFrame={Math.max(0, f4)} />
        </Layer>
      )}

      {/* HỒI 5 (1020–1290): SIẾT CHẶT VÒNG VÂY — BẢN ĐỒ CÁT TRƠN 3D + DOLLY-IN MẠNH */}
      {isActVisible(frame, 1020, 1290) && (
        <Layer id="scene-act5" opacity={actOpacity(frame, 1020, 1290)}>
          <BgBackdrop
            id="act5-bg"
            src="bg_muong_thanh.png"
            z={-260}
            yOffset={-205}
            scale={1.62}
            effects={[sepia(0.22), brightness(0.90)]}
          />
          <Layer
            id="act5-chute-far"
            z={-120}
            x={1560}
            y={interpolate(f5, [0, 270], [85, 225])}
            scale={0.22}
            effects={SOFT_SHADOW}
          >
            <Image src={asset('sprite_parachute.png')} x={-324} y={-452} width={648} height={904} />
          </Layer>

          {/* Sàn bản đồ vàng cát trơn KHÔNG KẺ LƯỚI Ô VUÔNG */}
          <Rect
            id="act5-horizon-ground"
            x={0}
            y={235}
            width={1920}
            height={845}
            fill={linearGradient(['#b9a47a', '#d7c59e', '#c6b084'])}
          />
          <Rect id="act5-horizon-edge" x={0} y={235} width={1920} height={3} fill="#7e6a4b" />

          {/* Vòng tròn đồng tâm nét đứt nghiêng 3D + phóng lớn theo cú Dolly-in */}
          <Layer
            id="act5-tactical-plane"
            x={960}
            y={715 + dolly5YShift}
            z={0}
            scale={dolly5Scale}
            rotateX={58}
            preserve3d
          >
            <Canvas
              id="act5-map-canvas"
              x={-750}
              y={-680}
              width={1500}
              height={1360}
              draw={(ctx) => {
                const cx = 750;
                const cy = 680;

                // Bóng nền nhẹ tại tâm hầm Đờ Cát
                ctx.fillStyle = 'rgba(26, 24, 21, 0.15)';
                ctx.beginPath();
                ctx.ellipse(cx, cy + 12, 185, 105, 0, 0, Math.PI * 2);
                ctx.fill();

                // Vạch chia độ ngoại vi
                ctx.save();
                ctx.strokeStyle = 'rgba(26, 24, 21, 0.35)';
                ctx.lineWidth = 2;
                for (let a = 0; a < 24; a++) {
                  const ang = (a * Math.PI) / 12;
                  const r0 = 545 * ringShrink;
                  const r1 = 568 * ringShrink;
                  ctx.beginPath();
                  ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
                  ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
                  ctx.stroke();
                }
                ctx.restore();

                // 3 vòng tròn đồng tâm nét đứt đen & đỏ sắc nét
                const rings = [
                  { r: 540 * ringShrink, color: '#1a1815', width: 4, dash: [24, 18], offset: dashOffset * 0.7 },
                  { r: 385 * ringShrink, color: '#c0392b', width: 8, dash: [32, 18], offset: -dashOffset * 1.1 },
                  { r: 240 * ringShrink, color: '#c0392b', width: 4, dash: [], offset: 0 },
                ];

                for (const ring of rings) {
                  ctx.save();
                  ctx.strokeStyle = ring.color;
                  ctx.lineWidth = ring.width;
                  if (ring.dash.length > 0) {
                    ctx.setLineDash(ring.dash);
                    ctx.lineDashOffset = ring.offset;
                  }
                  ctx.beginPath();
                  ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
                  ctx.stroke();
                  ctx.restore();
                }

                // 8 mũi tên đỏ xoay chỉ hướng vào tâm
                const arrowCount = 8;
                const rotBase = f5 * 0.012;
                const arrowR = 465 * ringShrink;
                for (let i = 0; i < arrowCount; i++) {
                  const ang = rotBase + (i * Math.PI * 2) / arrowCount;
                  const ax = cx + Math.cos(ang) * arrowR;
                  const ay = cy + Math.sin(ang) * arrowR;
                  ctx.save();
                  ctx.translate(ax, ay);
                  ctx.rotate(ang + Math.PI);
                  ctx.fillStyle = '#c0392b';
                  ctx.strokeStyle = '#f6efe2';
                  ctx.lineWidth = 2;
                  ctx.beginPath();
                  ctx.moveTo(30, 0);
                  ctx.lineTo(-20, -17);
                  ctx.lineTo(-10, 0);
                  ctx.lineTo(-20, 17);
                  ctx.closePath();
                  ctx.fill();
                  ctx.stroke();
                  ctx.restore();
                }
              }}
            />
          </Layer>

          {/* Hầm Đờ Cát + 2 cánh quân dolly-in mạnh vào cận cảnh */}
          <Layer
            id="act5-bunker-center"
            z={25}
            x={960}
            y={575 + dolly5YShift * 0.5}
            scale={0.44 * dolly5Scale}
            effects={PAPER_SHADOW}
          >
            <Image src={asset('sprite_bunker.png')} x={-673} y={-330} width={1347} height={660} />
          </Layer>

          <Layer
            id="act5-wing-left"
            z={45}
            x={960 - interpolate(t5, [0, 1], [620, 340]) * dolly5Scale}
            y={640 + dolly5YShift * 0.4 + walkBob(f5, 0.35, 8)}
            scale={0.48 * dolly5Scale}
            effects={PAPER_SHADOW}
          >
            <Image
              src={asset('sprite_soldiers_charge.png')}
              x={-672}
              y={-325}
              width={1344}
              height={650}
            />
          </Layer>

          <Layer
            id="act5-wing-right"
            z={45}
            x={960 + interpolate(t5, [0, 1], [620, 340]) * dolly5Scale}
            y={640 + dolly5YShift * 0.4 + walkBob(f5 + 8, 0.35, 8)}
            scaleX={-0.48 * dolly5Scale}
            scaleY={0.48 * dolly5Scale}
            effects={PAPER_SHADOW}
          >
            <Image
              src={asset('sprite_soldiers_charge.png')}
              x={-672}
              y={-325}
              width={1344}
              height={650}
            />
          </Layer>
        </Layer>
      )}

      {/* HỒI 6 (1290–1530): ĐỒI A1 · ĐÊM 6/5/1954 — ĐEN & ĐỎ THẪM */}
      {isActVisible(frame, 1290, 1530) && (
        <Layer
          id="scene-act6"
          opacity={actOpacity(frame, 1290, 1530)}
          x={actSlideX(frame, 1290, 1530) * 0.3}
        >
          <BgBackdrop
            id="act6-bg"
            src="bg_trenches_battle.png"
            z={-230}
            xOffset={interpolate(f6, [0, 240], [-16, 16])}
            scale={1.58}
            effects={
              isBoom
                ? [brightness(0.55 + flashOp * 0.7), contrast(1.26)]
                : [brightness(0.52), contrast(1.24)]
            }
          />
          <Rect
            id="act6-dark-floor"
            x={-80}
            y={660}
            width={2080}
            height={460}
            fill={linearGradient(['rgba(38, 10, 13, 0.0)', '#340f12', '#1c0608'])}
          />

          {/* Mỏm đá nhỏ phía sau hầm */}
          <Layer id="act6-rock-ridge" z={5} x={1520} y={565} scale={0.34} effects={[brightness(0.58), ...SOFT_SHADOW]}>
            <Image src={asset('sprite_mountains.png')} x={-960} y={-356} width={1920} height={713} />
          </Layer>

          <Layer id="act6-bunker" z={16} x={1350} y={675} scale={0.58} effects={PAPER_SHADOW}>
            <Image src={asset('sprite_bunker.png')} x={-673} y={-330} width={1347} height={660} />
          </Layer>

          {/* Cuộn khói nổ */}
          {isBoom && (
            <Layer
              id="act6-smoke-burst"
              z={22}
              x={1290}
              y={570 - clamp01(boomFrame / 45) * 90}
              scale={0.6 + clamp01(boomFrame / 28) * 0.55}
              opacity={clamp01(1 - Math.max(0, boomFrame - 40) / 80) * 0.88}
            >
              <Image src={asset('sprite_smoke.png')} x={-631} y={-258} width={1263} height={517} />
            </Layer>
          )}

          {/* Sóng xung kích bộc phá 960kg */}
          {isBoom && shockOp > 0.02 && (
            <Layer id="act6-shockwave" x={1310} y={625} z={26} scale={shockScale} opacity={shockOp}>
              <Ellipse
                x={-260}
                y={-260}
                width={520}
                height={520}
                stroke={{ color: '#ffd166', width: 14 }}
                fill="rgba(255, 118, 40, 0.16)"
              />
            </Layer>
          )}

          {/* Lửa bộc phá KHÔNG VIỀN TRẮNG phát sáng rực */}
          <Layer
            id="act6-explosion-fire"
            x={1620}
            y={735 - (isBoom ? clamp01(boomFrame / 28) * 110 : 0)}
            z={32}
            scale={fireBoomScale + Math.sin(f6 * 0.5) * 0.04}
            effects={FIRE_GLOW}
          >
            <Image src={asset('fire.png')} x={-263} y={-364} width={526} height={728} />
          </Layer>

          {/* Bộ đội xung phong từ trái sang */}
          <Layer
            id="act6-soldiers"
            z={45}
            x={interpolate(f6, [0, 240], [450, 880])}
            y={685 + walkBob(f6, 0.42, 10)}
            scale={0.76}
            effects={PAPER_SHADOW}
          >
            <Image
              src={asset('sprite_soldiers_charge.png')}
              x={-672}
              y={-325}
              width={1344}
              height={650}
            />
          </Layer>

          {isBoom && <EmberParticles seedPrefix="act6" count={26} localFrame={Math.max(0, boomFrame)} />}

          {flashOp > 0.02 && (
            <Rect
              id="act6-flash"
              x={0}
              y={0}
              width={1920}
              height={1080}
              fill={`rgba(255, 224, 165, ${flashOp.toFixed(3)})`}
            />
          )}
        </Layer>
      )}

      {/* HỒI 7 (1530–1800): TỔNG CÔNG KÍCH · HẦM ĐỜ CÁT — BÌNH MINH VÀNG MẬT ONG */}
      {isActVisible(frame, 1530, 1800) && (
        <Layer id="scene-act7" opacity={actOpacity(frame, 1530, 1800)}>
          <BgBackdrop
            id="act7-bg"
            src="bg_victory_sunrise.png"
            z={-240}
            scale={interpolate(f7, [0, 270], [1.58, 1.48])}
            yOffset={interpolate(f7, [0, 270], [-14, 10])}
          />

          {/* Quầng nắng bình minh ấm rọi sau nóc hầm */}
          <Ellipse
            id="act7-sun-halo"
            x={960 - 460}
            y={-120}
            width={920}
            height={640}
            fill={radialGradient(['rgba(255, 224, 130, 0.34)', 'rgba(255, 224, 130, 0.0)'])}
          />

          {/* 2 cánh bộ đội nhỏ đứng đối xứng hai bên chân hầm, lộ cầu Mường Thanh */}
          <Layer id="act7-flank-left" z={22} x={595} y={760} scale={0.33} effects={PAPER_SHADOW}>
            <Image
              src={asset('sprite_soldiers_charge.png')}
              x={-672}
              y={-325}
              width={1344}
              height={650}
            />
          </Layer>
          <Layer
            id="act7-flank-right"
            z={22}
            x={1325}
            y={760}
            scaleX={-0.33}
            scaleY={0.33}
            effects={PAPER_SHADOW}
          >
            <Image
              src={asset('sprite_soldiers_charge.png')}
              x={-672}
              y={-325}
              width={1344}
              height={650}
            />
          </Layer>

          {/* 1 chiến sĩ cầm cờ Quyết chiến Quyết thắng đứng hiên ngang trên nóc hầm */}
          <Layer
            id="act7-flag-bearer"
            z={26}
            x={955}
            y={interpolate(flagSpring, [0, 1], [625, 495])}
            scale={interpolate(flagSpring, [0, 1], [0.28, 0.40])}
            rotation={Math.sin(f7 * 0.08) * 1.6}
            effects={PAPER_SHADOW}
          >
            <Image
              src={asset('sprite_flag_bearer.png')}
              x={-176}
              y={-456}
              width={353}
              height={913}
            />
          </Layer>

          {/* Hầm Đờ Cát ở trung tâm */}
          <Layer id="act7-bunker" z={38} x={960} y={725} scale={0.54} effects={PAPER_SHADOW}>
            <Image src={asset('sprite_bunker.png')} x={-673} y={-330} width={1347} height={660} />
          </Layer>

          {/* Hoa ban trắng thưa thoáng viền đáy bình minh */}
          <ForegroundStrip
            id="act7-fg-hoaban"
            src="fg_hoaban.png"
            imgH={691}
            z={95}
            y={740}
            scrollX={interpolate(f7, [0, 270], [-20, -100])}
            scale={0.55}
          />
        </Layer>
      )}

      {/* CHUYỂN CẢNH MÂY KHÓI ĐẶC TẢ DUY NHẤT Ở CAO TRÀO HỒI 6 → HỒI 7 (FRAME 1530) */}
      {wipeActive && wipeOp > 0.02 && (
        <Layer id="climax-cloud-wipe" z={160} opacity={Math.min(1, wipeOp * 1.45)}>
          <Image
            src={asset('cloud_wipe.png')}
            x={interpolate(wipeT, [0, 1], [-1850, 1550])}
            y={-90}
            width={2200}
            height={1240}
          />
          <Image
            src={asset('cloud_wipe.png')}
            x={interpolate(wipeT, [0, 1], [1550, -1850])}
            y={-50}
            width={2200}
            height={1240}
          />
        </Layer>
      )}

      {/* CHAPTER BADGE & END CARD (KHÔNG CHỒNG NHAU) */}
      <ChapterBadge chapter={currentChapter} opacity={badgeFadeOutBeforeEnd} />
      <EndCard frame={frame} />
    </AbsoluteFill>
  );
};
