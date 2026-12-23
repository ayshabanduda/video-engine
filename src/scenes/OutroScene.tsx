import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { KineticText } from '../components/motion/KineticText';
import { SpringReveal } from '../components/motion/SpringReveal';
import { hexToRgba, motionSpring } from '../lib/motion';
import type { OutroSceneData } from '../types/storyboard';
import type { StyleProfile } from '../types/style';

interface OutroSceneProps {
  scene: OutroSceneData;
  styleProfile: StyleProfile;
  fonts: { heading: string; body: string; mono: string };
}

export const OutroScene: React.FC<OutroSceneProps> = ({ scene, styleProfile, fonts }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;
  const { palette, motion } = styleProfile;
  const accent = scene.accentColor ?? palette.primary;

  const pulse = 1 + 0.03 * Math.sin(frame * 0.22);
  const ringSpring = motionSpring({ frame, fps, delay: 4, motion });

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isPortrait ? '140px 64px 250px' : '90px 140px 160px',
        textAlign: 'center',
        gap: 28,
      }}
    >
      {/* Animated expanding concentric burst behind CTA */}
      <svg
        width={520}
        height={520}
        viewBox="0 0 520 520"
        style={{
          position: 'absolute',
          opacity: 0.28,
          transform: `scale(${interpolate(ringSpring, [0, 1], [0.5, 1.05])})`,
          pointerEvents: 'none',
        }}
      >
        <circle cx={260} cy={260} r={160} fill="none" stroke={accent} strokeWidth={2} strokeDasharray="10 10" />
        <circle cx={260} cy={260} r={230} fill="none" stroke={palette.secondary} strokeWidth={1.5} />
      </svg>

      {scene.eyebrow && (
        <SpringReveal motion={motion} delay={2} variant="fade">
          <span
            style={{
              fontFamily: fonts.mono,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: palette.secondary,
            }}
          >
            {scene.eyebrow}
          </span>
        </SpringReveal>
      )}

      <KineticText
        text={scene.headline}
        styleProfile={styleProfile}
        fontFamily={fonts.heading}
        accentColor={accent}
        delay={5}
        fontSize={isPortrait ? 78 : 88}
        align="center"
        maxWidth={1280}
      />

      {scene.ctaText && (
        <SpringReveal motion={motion} delay={14} variant="pop">
          <div
            style={{
              marginTop: 8,
              padding: '20px 42px',
              borderRadius: 999,
              background: `linear-gradient(135deg, ${accent}, ${palette.secondary})`,
              color: '#FFFFFF',
              fontFamily: fonts.heading,
              fontSize: isPortrait ? 30 : 28,
              fontWeight: 700,
              boxShadow: `0 16px 42px ${hexToRgba(accent, 0.4)}`,
              transform: `scale(${pulse})`,
            }}
          >
            {scene.ctaText}
          </div>
        </SpringReveal>
      )}

      {scene.handle && (
        <SpringReveal motion={motion} delay={20} variant="fade">
          <div
            style={{
              fontFamily: fonts.mono,
              fontSize: 24,
              color: palette.textMuted,
              letterSpacing: '0.04em',
            }}
          >
            {scene.handle}
          </div>
        </SpringReveal>
      )}
    </AbsoluteFill>
  );
};
