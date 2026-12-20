import React from 'react';
import {
  Ellipse,
  Layer,
  Rect,
  blur,
  glow,
  interpolate,
  linearGradient,
  radialGradient,
  random,
} from '@kinetographdev/core';
import { CLAMP, type RenderPhase } from '../types';

export interface AtmosphereProps {
  ids: readonly string[];
  width: number;
  height: number;
  frame: number;
  totalFrames: number;
  phase: RenderPhase;
  seed?: number;
}

export const AtmosphereLayer: React.FC<AtmosphereProps> = ({
  ids,
  width,
  height,
  frame,
  totalFrames,
  phase,
  seed = 101,
}) => {
  if (!ids.length) return null;
  const set = new Set(ids);
  const isLoop = phase === 'loop';
  const denom = Math.max(1, isLoop ? totalFrames : totalFrames - 1);
  const u = frame / denom;
  const c = (1 - Math.cos(2 * Math.PI * u)) * 0.5;
  const s = Math.sin(2 * Math.PI * u);

  // Sun sweep: fades cleanly to 0 at u=0 and u=1 when looping
  let sunOp = 0;
  let sunX = -width * 0.45;
  if (set.has('sun-rays')) {
    if (isLoop) {
      if (u >= 0.12 && u <= 0.84) {
        const sp = (u - 0.12) / 0.72;
        sunOp = Math.sin(sp * Math.PI) * 0.22;
        sunX = interpolate(sp, [0, 1], [-width * 0.45, width * 1.15], CLAMP);
      }
    } else {
      sunOp = Math.sin(u * Math.PI) * 0.24;
      sunX = interpolate(u, [0, 1], [-width * 0.42, width * 1.1], CLAMP);
    }
  }

  return (
    <Layer id="plx-atmosphere">
      {set.has('mist-veils') && (
        <>
          <Rect
            id="plx-mist-1"
            x={(isLoop ? 80 + 130 * s : interpolate(u, [0, 1], [-90, 80], CLAMP)) * (width / 1080)}
            y={(isLoop ? 770 + 28 * c : interpolate(u, [0, 1], [860, 770], CLAMP)) * (height / 1920)}
            width={width * 0.7}
            height={height * 0.2}
            fill={radialGradient(['rgba(255,248,232,0.85)', 'rgba(255,242,216,0.34)', 'rgba(255,242,216,0)'])}
            blendMode="screen"
            opacity={isLoop ? 0.2 + 0.09 * c : interpolate(u, [0, 1], [0.12, 0.2], CLAMP)}
            effects={[blur({ radius: 48 })]}
          />
          <Rect
            id="plx-mist-2"
            x={(isLoop ? 360 - 110 * s : interpolate(u, [0, 1], [500, 360], CLAMP)) * (width / 1080)}
            y={(isLoop ? 660 - 24 * c : interpolate(u, [0, 1], [750, 660], CLAMP)) * (height / 1920)}
            width={width * 0.58}
            height={height * 0.17}
            fill={radialGradient(['rgba(255,246,228,0.78)', 'rgba(255,236,205,0.25)', 'rgba(255,236,205,0)'])}
            blendMode="screen"
            opacity={isLoop ? 0.16 + 0.07 * c : interpolate(u, [0, 1], [0.08, 0.16], CLAMP)}
            effects={[blur({ radius: 44 })]}
          />
        </>
      )}

      {set.has('sun-rays') && sunOp > 0.004 && (
        <Layer
          id="plx-sun-sweep"
          x={sunX}
          y={-height * 0.12}
          rotation={20}
          origin="center"
          opacity={sunOp}
          blendMode="screen"
        >
          <Rect
            id="plx-sun-beam"
            x={0}
            y={0}
            width={width * 0.38}
            height={height * 1.25}
            fill={linearGradient(
              ['rgba(255,240,200,0)', 'rgba(255,235,185,0.72)', 'rgba(255,212,138,0.22)', 'rgba(255,240,200,0)'],
              { angle: 90 },
            )}
            effects={[blur({ radius: 46 })]}
          />
        </Layer>
      )}

      {set.has('gold-dust') && (
        <Layer id="plx-gold-dust">
          {Array.from({ length: 18 }).map((_, i) => {
            const tier = i % 3; // 0 far, 1 mid, 2 near bokeh
            const r = seed + i * 37;
            const bx = random(r) * width;
            const by = random(r + 1) * height;
            const sz = tier === 2 ? 12 + random(r + 2) * 10 : tier === 1 ? 5 + random(r + 2) * 4 : 2.5 + random(r + 2) * 2;
            const driftX = (tier + 1) * 18 * Math.sin(2 * Math.PI * u + random(r + 3) * Math.PI * 2);
            const driftY = isLoop
              ? -(tier + 1) * 22 * Math.sin(2 * Math.PI * u + random(r + 4) * Math.PI * 2)
              : -u * (tier + 1) * 65;
            const op = (tier === 2 ? 0.28 : 0.55) * (0.55 + 0.45 * Math.sin(2 * Math.PI * u + i));
            return (
              <Ellipse
                key={`gd-${i}`}
                id={`plx-gd-${i}`}
                x={bx + driftX}
                y={((by + driftY) % height + height) % height}
                width={sz}
                height={sz}
                fill="#FFE9B5"
                opacity={op}
                blendMode="screen"
                effects={tier === 2 ? [blur({ radius: 5 })] : [glow({ radius: 6, color: '#FFD98A', intensity: 0.5 })]}
              />
            );
          })}
        </Layer>
      )}

      {set.has('rain-drift') && (
        <Layer id="plx-rain-drift" opacity={0.32}>
          {Array.from({ length: 28 }).map((_, i) => {
            const r = seed + 900 + i * 19;
            const rx = random(r) * width;
            const speed = 1 + (i % 3); // integer cycles for seamless loop!
            const baseY = random(r + 1) * height;
            const y = ((baseY + u * speed * height) % (height + 80)) - 40;
            const len = 34 + (i % 4) * 16;
            return (
              <Rect
                key={`rn-${i}`}
                id={`plx-rn-${i}`}
                x={rx - y * 0.06}
                y={y}
                width={1.6}
                height={len}
                rotation={6}
                fill="rgba(220,235,255,0.68)"
                opacity={0.35 + (i % 3) * 0.2}
              />
            );
          })}
        </Layer>
      )}
    </Layer>
  );
};
