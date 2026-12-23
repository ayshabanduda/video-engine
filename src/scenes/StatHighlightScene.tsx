import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { SpringReveal } from '../components/motion/SpringReveal';
import { hexToRgba, motionSpring } from '../lib/motion';
import type { StatHighlightSceneData } from '../types/storyboard';
import type { StyleProfile } from '../types/style';

interface StatHighlightSceneProps {
  scene: StatHighlightSceneData;
  styleProfile: StyleProfile;
  fonts: { heading: string; body: string; mono: string };
}

export const StatHighlightScene: React.FC<StatHighlightSceneProps> = ({
  scene,
  styleProfile,
  fonts,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;
  const { palette, motion, borderRadius } = styleProfile;
  const accent = scene.accentColor ?? palette.primary;

  const countProgress = interpolate(frame, [6, 42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const displayValue = Number.isInteger(scene.value)
    ? Math.round(scene.value * countProgress)
    : (scene.value * countProgress).toFixed(1);

  const ringRadius = 118;
  const circumference = 2 * Math.PI * ringRadius;
  const targetOffset = circumference * (1 - (scene.gaugePercent / 100) * countProgress);

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isPortrait ? 48 : 80,
        padding: isPortrait ? '130px 72px 240px' : '90px 140px 160px',
      }}
    >
      {/* Left: Animated Gauge & Counter */}
      <SpringReveal motion={motion} delay={2} variant="pop">
        <div
          style={{
            position: 'relative',
            width: 300,
            height: 300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg width={300} height={300} viewBox="0 0 300 300" style={{ transform: 'rotate(-90deg)' }}>
            <circle
              cx={150}
              cy={150}
              r={ringRadius}
              fill="none"
              stroke={hexToRgba(palette.text, 0.1)}
              strokeWidth={18}
            />
            <circle
              cx={150}
              cy={150}
              r={ringRadius}
              fill="none"
              stroke={accent}
              strokeWidth={18}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={targetOffset}
            />
          </svg>
          <div
            style={{
              position: 'absolute',
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'center',
              fontFamily: fonts.heading,
              fontSize: 78,
              fontWeight: 800,
              color: palette.text,
              letterSpacing: '-0.04em',
            }}
          >
            <span style={{ color: palette.secondary, fontSize: 54 }}>{scene.prefix}</span>
            <span>{displayValue}</span>
            <span style={{ color: palette.secondary, fontSize: 54 }}>{scene.suffix}</span>
          </div>
        </div>
      </SpringReveal>

      {/* Right: Label & Optional Animated Bars */}
      <div
        style={{
          flex: 1,
          maxWidth: 780,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          textAlign: isPortrait ? 'center' : 'left',
          alignItems: isPortrait ? 'center' : 'flex-start',
        }}
      >
        {scene.eyebrow && (
          <SpringReveal motion={motion} delay={4} variant="fade">
            <span
              style={{
                fontFamily: fonts.mono,
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: palette.secondary,
              }}
            >
              {scene.eyebrow}
            </span>
          </SpringReveal>
        )}

        <SpringReveal motion={motion} delay={8} variant="slide-up" distance={28}>
          <h2
            style={{
              margin: 0,
              fontFamily: fonts.heading,
              fontSize: isPortrait ? 56 : 62,
              fontWeight: 700,
              lineHeight: 1.12,
              color: palette.text,
            }}
          >
            {scene.label}
          </h2>
        </SpringReveal>

        {scene.sublabel && (
          <SpringReveal motion={motion} delay={13} variant="slide-up" distance={20}>
            <p
              style={{
                margin: 0,
                fontFamily: fonts.body,
                fontSize: 26,
                lineHeight: 1.45,
                color: palette.textMuted,
              }}
            >
              {scene.sublabel}
            </p>
          </SpringReveal>
        )}

        {scene.bars.length > 0 && (
          <div
            style={{
              width: '100%',
              marginTop: 14,
              padding: 26,
              borderRadius,
              backgroundColor: hexToRgba(palette.surface, 0.8),
              border: `1.5px solid ${palette.border}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {scene.bars.map((bar, idx) => {
              const barProg = motionSpring({ frame, fps, delay: 16 + idx * 6, motion });
              const barColor = idx % 2 === 0 ? accent : palette.secondary;
              return (
                <div key={bar.label} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontFamily: fonts.body,
                      fontSize: 20,
                      fontWeight: 600,
                      color: palette.text,
                    }}
                  >
                    <span>{bar.label}</span>
                    <span style={{ fontFamily: fonts.mono, color: barColor }}>
                      {Math.round(bar.value * barProg)}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: 12,
                      width: '100%',
                      borderRadius: 999,
                      backgroundColor: hexToRgba(palette.text, 0.1),
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${bar.value * barProg}%`,
                        borderRadius: 999,
                        background: `linear-gradient(90deg, ${barColor}, ${palette.accent})`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
