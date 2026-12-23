import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { AnimatedPath } from '../components/motion/AnimatedPath';
import { IconBadge } from '../components/motion/IconBadge';
import { KineticText } from '../components/motion/KineticText';
import { SpringReveal } from '../components/motion/SpringReveal';
import { hexToRgba, motionSpring } from '../lib/motion';
import type { TitleSceneData } from '../types/storyboard';
import type { StyleProfile } from '../types/style';

interface TitleSceneProps {
  scene: TitleSceneData;
  styleProfile: StyleProfile;
  fonts: { heading: string; body: string; mono: string };
}

export const TitleScene: React.FC<TitleSceneProps> = ({ scene, styleProfile, fonts }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;
  const { palette, motion } = styleProfile;
  const accent = scene.accentColor ?? palette.primary;

  const badgeScale = motionSpring({ frame, fps, delay: 2, motion });
  const glowPulse = 0.85 + 0.15 * Math.sin(frame * 0.1);

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isPortrait ? '140px 72px 240px' : '90px 150px 150px',
        textAlign: 'center',
      }}
    >
      {/* Top emblem & eyebrow */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 22,
          marginBottom: 28,
        }}
      >
        {scene.icon && (
          <div style={{ transform: `scale(${interpolate(badgeScale, [0, 1], [0.5, 1])})` }}>
            <IconBadge name={scene.icon} color={accent} size={34} boxSize={74} />
          </div>
        )}

        {scene.eyebrow && (
          <SpringReveal motion={motion} delay={4} variant="pop">
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 22px',
                borderRadius: 999,
                backgroundColor: hexToRgba(accent, 0.15),
                border: `1.5px solid ${hexToRgba(accent, 0.42)}`,
                color: palette.secondary,
                fontFamily: fonts.mono,
                fontSize: isPortrait ? 24 : 20,
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
              }}
            >
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  backgroundColor: palette.secondary,
                  boxShadow: `0 0 12px ${palette.secondary}`,
                  opacity: glowPulse,
                }}
              />
              {scene.eyebrow}
            </div>
          </SpringReveal>
        )}
      </div>

      {/* Main kinetic headline */}
      <KineticText
        text={scene.headline}
        styleProfile={styleProfile}
        fontFamily={fonts.heading}
        highlightWord={scene.highlightWord}
        accentColor={accent}
        delay={8}
        fontSize={isPortrait ? 84 : 96}
        align="center"
        maxWidth={isPortrait ? 920 : 1420}
      />

      {/* Animated vector underline accent */}
      <svg
        width={isPortrait ? 320 : 420}
        height={28}
        viewBox="0 0 420 28"
        style={{ marginTop: 22, marginBottom: 22 }}
      >
        <AnimatedPath
          d="M 14 18 Q 210 2 406 16"
          stroke={palette.secondary}
          strokeWidth={5}
          startFrame={16}
          durationFrames={22}
        />
      </svg>

      {/* Subtitle */}
      {scene.subtitle && (
        <SpringReveal motion={motion} delay={20} variant="slide-up" distance={26}>
          <p
            style={{
              margin: 0,
              maxWidth: isPortrait ? 820 : 1080,
              fontFamily: fonts.body,
              fontSize: isPortrait ? 34 : 32,
              fontWeight: 500,
              lineHeight: 1.45,
              color: palette.textMuted,
            }}
          >
            {scene.subtitle}
          </p>
        </SpringReveal>
      )}
    </AbsoluteFill>
  );
};
