import React from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import { AnimatedPath } from '../components/motion/AnimatedPath';
import { IconBadge } from '../components/motion/IconBadge';
import { KineticText } from '../components/motion/KineticText';
import { SpringReveal } from '../components/motion/SpringReveal';
import { resolveItemEntranceFrame } from '../lib/audio-sync';
import { hexToRgba } from '../lib/motion';
import type { TranscriptData } from '../types/audio';
import type { DiagramFlowSceneData } from '../types/storyboard';
import type { StyleProfile } from '../types/style';

interface DiagramFlowSceneProps {
  scene: DiagramFlowSceneData;
  styleProfile: StyleProfile;
  fonts: { heading: string; body: string; mono: string };
  transcript?: TranscriptData;
  sceneStartMs: number;
  sceneDurationFrames: number;
}

export const DiagramFlowScene: React.FC<DiagramFlowSceneProps> = ({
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
  const colors = [accent, palette.secondary, palette.accent, palette.primary];

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isPortrait ? '130px 64px 250px' : '85px 110px 165px',
        gap: isPortrait ? 38 : 48,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
        {scene.eyebrow && (
          <SpringReveal motion={motion} delay={2} variant="fade">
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
        <KineticText
          text={scene.headline}
          styleProfile={styleProfile}
          fontFamily={fonts.heading}
          accentColor={accent}
          delay={4}
          fontSize={isPortrait ? 58 : 66}
          align="center"
        />
      </div>

      {/* Connected animated pipeline nodes */}
      <div
        style={{
          display: 'flex',
          flexDirection: isPortrait ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          maxWidth: 1620,
          gap: isPortrait ? 10 : 0,
        }}
      >
        {scene.nodes.map((node, idx) => {
          const nodeColor = colors[idx % colors.length];
          const delay = resolveItemEntranceFrame({
            sceneStartMs,
            sceneDurationFrames,
            itemIndex: idx,
            itemCount: scene.nodes.length,
            fps,
            transcript,
            cueText: node.cueText,
            baseDelayFrames: 10,
            staggerFrames: 12,
          });

          const isLast = idx === scene.nodes.length - 1;

          return (
            <React.Fragment key={node.id}>
              <SpringReveal
                motion={motion}
                delay={delay}
                variant="pop"
                style={{ flex: isPortrait ? undefined : 1, width: isPortrait ? '100%' : undefined }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexDirection: isPortrait ? 'row' : 'column',
                    alignItems: 'center',
                    textAlign: isPortrait ? 'left' : 'center',
                    gap: 18,
                    padding: isPortrait ? '24px 28px' : '32px 24px',
                    borderRadius,
                    backgroundColor: hexToRgba(palette.surface, 0.88),
                    border: `1.5px solid ${hexToRgba(nodeColor, 0.45)}`,
                    boxShadow: `0 18px 42px rgba(0, 0, 0, 0.24)`,
                    backdropFilter: 'blur(12px)',
                  }}
                >
                  <div style={{ position: 'relative' }}>
                    <IconBadge name={node.icon} color={nodeColor} size={30} boxSize={68} />
                    <div
                      style={{
                        position: 'absolute',
                        top: -8,
                        right: -8,
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        backgroundColor: nodeColor,
                        color: '#FFFFFF',
                        fontFamily: fonts.mono,
                        fontSize: 13,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {idx + 1}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div
                      style={{
                        fontFamily: fonts.heading,
                        fontSize: isPortrait ? 30 : 28,
                        fontWeight: 700,
                        color: palette.text,
                        lineHeight: 1.2,
                      }}
                    >
                      {node.label}
                    </div>
                    {node.sublabel && (
                      <div
                        style={{
                          fontFamily: fonts.body,
                          fontSize: isPortrait ? 22 : 20,
                          color: palette.textMuted,
                          lineHeight: 1.35,
                        }}
                      >
                        {node.sublabel}
                      </div>
                    )}
                  </div>
                </div>
              </SpringReveal>

              {!isLast && (
                <svg
                  width={isPortrait ? 40 : 68}
                  height={isPortrait ? 48 : 40}
                  viewBox={isPortrait ? '0 0 40 48' : '0 0 68 40'}
                  style={{ flexShrink: 0 }}
                >
                  <AnimatedPath
                    d={isPortrait ? 'M 20 4 L 20 42' : 'M 4 20 L 62 20'}
                    stroke={nodeColor}
                    strokeWidth={3.5}
                    startFrame={delay + 8}
                    durationFrames={14}
                  />
                  <AnimatedPath
                    d={isPortrait ? 'M 12 34 L 20 44 L 28 34' : 'M 52 12 L 64 20 L 52 28'}
                    stroke={nodeColor}
                    strokeWidth={3.5}
                    startFrame={delay + 18}
                    durationFrames={8}
                  />
                </svg>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
