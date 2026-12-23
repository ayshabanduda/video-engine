import React from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import { IconBadge } from '../components/motion/IconBadge';
import { KineticText } from '../components/motion/KineticText';
import { SpringReveal } from '../components/motion/SpringReveal';
import { resolveItemEntranceFrame } from '../lib/audio-sync';
import { hexToRgba } from '../lib/motion';
import type { TranscriptData } from '../types/audio';
import type { BulletPointsSceneData } from '../types/storyboard';
import type { StyleProfile } from '../types/style';

interface BulletPointsSceneProps {
  scene: BulletPointsSceneData;
  styleProfile: StyleProfile;
  fonts: { heading: string; body: string; mono: string };
  transcript?: TranscriptData;
  sceneStartMs: number;
  sceneDurationFrames: number;
}

export const BulletPointsScene: React.FC<BulletPointsSceneProps> = ({
  scene,
  styleProfile,
  fonts,
  transcript,
  sceneStartMs,
  sceneDurationFrames,
}) => {
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;
  const { palette, motion, borderRadius } = styleProfile;
  const accent = scene.accentColor ?? palette.primary;

  const accentCycle = [accent, palette.secondary, palette.accent];

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: isPortrait ? '130px 64px 250px' : '80px 130px 160px',
        gap: isPortrait ? 38 : 34,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {scene.eyebrow && (
          <SpringReveal motion={motion} delay={2} variant="fade">
            <span
              style={{
                fontFamily: fonts.mono,
                fontSize: isPortrait ? 22 : 19,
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
        <KineticText
          text={scene.headline}
          styleProfile={styleProfile}
          fontFamily={fonts.heading}
          accentColor={accent}
          delay={4}
          fontSize={isPortrait ? 64 : 68}
          maxWidth={isPortrait ? '100%' : 1380}
        />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            isPortrait || scene.items.length <= 3
              ? '1fr'
              : 'repeat(2, minmax(0, 1fr))',
          gap: isPortrait ? 24 : 22,
        }}
      >
        {scene.items.map((item, idx) => {
          const itemColor = accentCycle[idx % accentCycle.length];
          const delay = resolveItemEntranceFrame({
            sceneStartMs,
            sceneDurationFrames,
            itemIndex: idx,
            itemCount: scene.items.length,
            fps,
            transcript,
            cueText: item.cueText,
            enterOffsetMs: item.enterOffsetMs,
            baseDelayFrames: 10,
            staggerFrames: motion.staggerFrames * 2,
          });

          return (
            <SpringReveal key={`${item.title}-${idx}`} motion={motion} delay={delay} variant="slide-up" distance={34}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 24,
                  padding: isPortrait ? '28px 30px' : '24px 30px',
                  borderRadius,
                  backgroundColor: hexToRgba(palette.surface, 0.86),
                  border: `1.5px solid ${palette.border}`,
                  boxShadow: '0 16px 40px rgba(0, 0, 0, 0.22)',
                  backdropFilter: 'blur(12px)',
                }}
              >
                <IconBadge name={item.icon} color={itemColor} size={30} boxSize={64} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                  <div
                    style={{
                      fontFamily: fonts.heading,
                      fontSize: isPortrait ? 34 : 32,
                      fontWeight: 700,
                      color: palette.text,
                      lineHeight: 1.2,
                    }}
                  >
                    {item.title}
                  </div>
                  {item.description && (
                    <div
                      style={{
                        fontFamily: fonts.body,
                        fontSize: isPortrait ? 25 : 23,
                        fontWeight: 400,
                        color: palette.textMuted,
                        lineHeight: 1.38,
                      }}
                    >
                      {item.description}
                    </div>
                  )}
                </div>
              </div>
            </SpringReveal>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
