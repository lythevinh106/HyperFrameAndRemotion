import {
  AbsoluteFill,
  Layer,
  Rect,
  Text,
  dropShadow,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from '@kinetographdev/core';
import { VOX_COLORS, VOX_FONTS, stepped } from '../lib/voxTheme';

export interface VoxTimelineTestProps extends Record<string, unknown> {
  title?: string;
  subtitle?: string;
  years?: string[];
  transparent?: boolean;
}

const DEFAULT_YEARS = ['1986', '1988', '2016'];

export const VoxTimelineTest = ({
  title = 'HỒ SƠ MẬT CHERNOBYL',
  subtitle = 'Năm cuộn băng mật phơi bày sự thật tại phiên tòa',
  years = DEFAULT_YEARS,
  transparent = false,
}: VoxTimelineTestProps) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const qf = stepped(frame, 3);
  const isVertical = height > width;

  const padX = isVertical ? 84 : 140;
  const contentW = width - padX * 2;
  const headerY = isVertical ? 320 : 190;
  const lineY = isVertical ? 940 : 620;

  const slideX = interpolate(qf, [0, 18], [-48, 0], { extrapolateRight: 'clamp' });
  const cardOpacity = interpolate(qf, [0, 15], [0, 1], { extrapolateRight: 'clamp' });
  const progressW = interpolate(qf, [12, Math.max(24, durationInFrames - 30)], [0, contentW], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const nodes = years.length > 0 ? years : DEFAULT_YEARS;
  const count = Math.max(2, nodes.length);
  const cardShadow = [dropShadow({ x: 0, y: 12, blur: 20, color: 'rgba(26, 24, 21, 0.25)' })];

  return (
    <AbsoluteFill style={transparent ? undefined : { backgroundColor: VOX_COLORS.paper }}>
      {!transparent && (
        <Layer>
          <Rect x={40} y={40} width={width - 80} height={height - 80} stroke={{ color: VOX_COLORS.muted, width: 2 }} />
          <Rect x={padX} y={headerY - 76} width={250} height={44} radius={4} fill={VOX_COLORS.mustard} />
          <Text x={padX + 16} y={headerY - 68} font={VOX_FONTS.mono} weight={400} size={22} color={VOX_COLORS.ink}>
            VOX ARCHIVE // 001
          </Text>
        </Layer>
      )}

      <Layer x={padX + slideX} y={headerY} opacity={cardOpacity} effects={cardShadow}>
        <Rect width={contentW} height={isVertical ? 320 : 250} radius={6} fill={VOX_COLORS.cream} stroke={{ color: VOX_COLORS.ink, width: 3 }} />
        <Rect x={0} y={0} width={14} height={isVertical ? 320 : 250} fill={VOX_COLORS.red} />
        <Text
          x={40}
          y={34}
          maxWidth={contentW - 80}
          font={VOX_FONTS.headline}
          weight={800}
          size={isVertical ? 72 : 82}
          color={VOX_COLORS.ink}
        >
          {title}
        </Text>
        <Text
          x={40}
          y={isVertical ? 148 : 138}
          maxWidth={contentW - 80}
          font={VOX_FONTS.body}
          weight={600}
          size={isVertical ? 34 : 36}
          lineHeight={1.3}
          color={VOX_COLORS.muted}
        >
          {subtitle}
        </Text>
      </Layer>

      <Layer x={padX} y={lineY} effects={transparent ? cardShadow : undefined}>
        <Rect x={0} y={0} width={contentW} height={10} radius={5} fill="rgba(26, 24, 21, 0.22)" />
        <Rect x={0} y={0} width={progressW} height={10} radius={5} fill={VOX_COLORS.red} />

        {nodes.map((year, idx) => {
          const tStart = 18 + idx * 24;
          const dotOpacity = interpolate(qf, [tStart, tStart + 12], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const dotScale = interpolate(qf, [tStart, tStart + 12], [0.75, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const xPos = nodes.length === 1 ? contentW / 2 : (contentW * idx) / (count - 1);
          const badgeW = 148;
          const badgeX = Math.max(0, Math.min(contentW - badgeW, xPos - badgeW / 2));

          return (
            <Layer key={`${year}-${idx}`} opacity={dotOpacity}>
              <Layer x={xPos} y={5} scale={dotScale} origin="center">
                <Rect x={-14} y={-14} width={28} height={28} radius={14} fill={VOX_COLORS.red} stroke={{ color: VOX_COLORS.cream, width: 4 }} />
              </Layer>
              <Rect x={badgeX} y={36} width={badgeW} height={58} radius={4} fill={VOX_COLORS.ink} />
              <Text
                x={badgeX}
                y={46}
                maxWidth={badgeW}
                align="center"
                font={VOX_FONTS.mono}
                weight={400}
                size={32}
                color={VOX_COLORS.cream}
              >
                {year}
              </Text>
            </Layer>
          );
        })}
      </Layer>
    </AbsoluteFill>
  );
};
