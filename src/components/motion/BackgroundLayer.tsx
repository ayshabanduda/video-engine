import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { noise2D } from '@remotion/noise';
import { makeCircle, makePolygon, makeRect, makeStar } from '@remotion/shapes';
import { hexToRgba } from '../../lib/motion';
import type { StyleProfile } from '../../types/style';

interface BackgroundLayerProps {
  styleProfile: StyleProfile;
  voiceEnergy?: number;
}

export const BackgroundLayer: React.FC<BackgroundLayerProps> = ({
  styleProfile,
  voiceEnergy = 0.2,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;
  const { palette, background, motion } = styleProfile;

  const driftX1 = motion.ambientMotion ? noise2D('orb-x1', t * 0.14, 0) * 140 : 0;
  const driftY1 = motion.ambientMotion ? noise2D('orb-y1', 0, t * 0.14) * 110 : 0;
  const driftX2 = motion.ambientMotion ? noise2D('orb-x2', t * 0.11, 3.1) * 160 : 0;
  const driftY2 = motion.ambientMotion ? noise2D('orb-y2', 4.2, t * 0.11) * 120 : 0;

  const pulseScale = 1 + voiceEnergy * 0.12;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: palette.background,
        overflow: 'hidden',
      }}
    >
      {/* Base directional gradient */}
      <AbsoluteFill
        style={{
          background:
            background.kind === 'solid-clean'
              ? palette.background
              : `radial-gradient(120% 100% at 15% 15%, ${palette.backgroundSecondary} 0%, ${palette.background} 70%)`,
        }}
      />

      {/* Ambient gradient orbs */}
      {background.kind !== 'solid-clean' && (
        <>
          <div
            style={{
              position: 'absolute',
              width: width * 0.55,
              height: width * 0.55,
              borderRadius: '50%',
              left: -width * 0.12 + driftX1,
              top: -height * 0.18 + driftY1,
              transform: `scale(${pulseScale})`,
              background: `radial-gradient(circle, ${hexToRgba(palette.primary, background.kind === 'aurora' ? 0.36 : 0.24)} 0%, transparent 68%)`,
              filter: 'blur(36px)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              width: width * 0.5,
              height: width * 0.5,
              borderRadius: '50%',
              right: -width * 0.1 + driftX2,
              bottom: -height * 0.2 + driftY2,
              transform: `scale(${1 + voiceEnergy * 0.09})`,
              background: `radial-gradient(circle, ${hexToRgba(palette.secondary, background.kind === 'aurora' ? 0.32 : 0.2)} 0%, transparent 68%)`,
              filter: 'blur(42px)',
            }}
          />
          {background.kind === 'aurora' && (
            <div
              style={{
                position: 'absolute',
                width: width * 0.45,
                height: width * 0.45,
                borderRadius: '50%',
                left: width * 0.32 - driftX1 * 0.6,
                top: height * 0.25 + driftY2 * 0.5,
                background: `radial-gradient(circle, ${hexToRgba(palette.accent, 0.22)} 0%, transparent 70%)`,
                filter: 'blur(52px)',
              }}
            />
          )}
        </>
      )}

      {/* Subtle architectural dot or cyber grid */}
      {(background.kind === 'dot-grid' || background.kind === 'gradient-mesh') && (
        <AbsoluteFill
          style={{
            opacity: background.gridOpacity,
            backgroundImage: `radial-gradient(${palette.textMuted} 1.3px, transparent 1.3px)`,
            backgroundSize: '38px 38px',
          }}
        />
      )}

      {background.kind === 'cyber-grid' && (
        <AbsoluteFill
          style={{
            opacity: background.gridOpacity,
            backgroundImage: `linear-gradient(${hexToRgba(palette.primary, 0.35)} 1px, transparent 1px), linear-gradient(90deg, ${hexToRgba(palette.primary, 0.35)} 1px, transparent 1px)`,
            backgroundSize: '64px 64px',
            backgroundPosition: `${(frame * 0.4) % 64}px ${(frame * 0.4) % 64}px`,
          }}
        />
      )}

      {/* Procedural floating geometric vector shapes via @remotion/shapes + @remotion/noise */}
      {background.showFloatingShapes && (
        <FloatingGeometricShapes styleProfile={styleProfile} voiceEnergy={voiceEnergy} />
      )}

      {/* Soft cinematic vignette */}
      {background.vignetteOpacity > 0 && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 50%, transparent 55%, rgba(0, 0, 0, ${background.vignetteOpacity}) 100%)`,
            pointerEvents: 'none',
          }}
        />
      )}
    </AbsoluteFill>
  );
};

const FloatingGeometricShapes: React.FC<{ styleProfile: StyleProfile; voiceEnergy: number }> = ({
  styleProfile,
  voiceEnergy,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const t = frame / fps;
  const { palette, motion } = styleProfile;

  const circle = makeCircle({ radius: 22 });
  const hex = makePolygon({ points: 6, radius: 26 });
  const star = makeStar({ points: 4, innerRadius: 10, outerRadius: 24 });
  const rect = makeRect({ width: 34, height: 34, cornerRadius: 8 });

  const items = [
    { path: hex.path, x: 0.08, y: 0.16, color: palette.primary, speed: 0.25, seed: 's1' },
    { path: star.path, x: 0.91, y: 0.2, color: palette.accent, speed: 0.3, seed: 's2' },
    { path: circle.path, x: 0.87, y: 0.78, color: palette.secondary, speed: 0.2, seed: 's3' },
    { path: rect.path, x: 0.11, y: 0.81, color: palette.secondary, speed: 0.22, seed: 's4' },
    { path: star.path, x: 0.52, y: 0.1, color: palette.primary, speed: 0.18, seed: 's5' },
  ];

  return (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.28 }}
    >
      {items.map((item, idx) => {
        const dx = motion.ambientMotion ? noise2D(item.seed, t * item.speed, idx) * 28 : 0;
        const dy = motion.ambientMotion ? noise2D(`${item.seed}-y`, idx, t * item.speed) * 28 : 0;
        const rot = motion.ambientMotion ? (t * 14 * (idx % 2 === 0 ? 1 : -1)) % 360 : 0;
        const scale = 1 + voiceEnergy * 0.18;

        return (
          <g
            key={item.seed}
            transform={`translate(${item.x * width + dx}, ${item.y * height + dy}) rotate(${rot}) scale(${scale})`}
          >
            <path
              d={item.path}
              fill="none"
              stroke={item.color}
              strokeWidth={2.2}
              strokeLinejoin="round"
            />
          </g>
        );
      })}
    </svg>
  );
};
