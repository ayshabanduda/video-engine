import React from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import { AnimatedPath } from '../components/motion/AnimatedPath';
import { KineticText } from '../components/motion/KineticText';
import { SpringReveal } from '../components/motion/SpringReveal';
import { hexToRgba } from '../lib/motion';
import type { QuoteCalloutSceneData } from '../types/storyboard';
import type { StyleProfile } from '../types/style';

interface QuoteCalloutSceneProps {
  scene: QuoteCalloutSceneData;
  styleProfile: StyleProfile;
  fonts: { heading: string; body: string; mono: string };
}

export const QuoteCalloutScene: React.FC<QuoteCalloutSceneProps> = ({
  scene,
  styleProfile,
  fonts,
}) => {
  const { width, height } = useVideoConfig();
  const isPortrait = height > width;
  const { palette, motion, borderRadius } = styleProfile;
  const accent = scene.accentColor ?? palette.accent;

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isPortrait ? '140px 64px 250px' : '90px 150px 160px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 1420,
          padding: isPortrait ? '56px 42px' : '64px 72px',
          borderRadius: borderRadius + 8,
          backgroundColor: hexToRgba(palette.surface, 0.85),
          border: `1.5px solid ${hexToRgba(accent, 0.35)}`,
          boxShadow: '0 26px 64px rgba(0, 0, 0, 0.28)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 30,
        }}
      >
        <div
          style={{
            fontFamily: fonts.heading,
            fontSize: 96,
            lineHeight: 0.6,
            color: accent,
            opacity: 0.8,
          }}
        >
          “
        </div>

        <KineticText
          text={scene.quote}
          styleProfile={styleProfile}
          fontFamily={fonts.heading}
          highlightWord={scene.highlightPhrase}
          accentColor={accent}
          delay={5}
          fontSize={isPortrait ? 52 : 58}
          align="center"
        />

        <svg width={240} height={18} viewBox="0 0 240 18">
          <AnimatedPath d="M 10 9 L 230 9" stroke={accent} strokeWidth={4} startFrame={16} durationFrames={20} />
        </svg>

        {scene.attribution && (
          <SpringReveal motion={motion} delay={22} variant="fade">
            <div
              style={{
                fontFamily: fonts.mono,
                fontSize: 22,
                fontWeight: 600,
                color: palette.textMuted,
                letterSpacing: '0.06em',
              }}
            >
              — {scene.attribution}
            </div>
          </SpringReveal>
        )}
      </div>
    </AbsoluteFill>
  );
};
