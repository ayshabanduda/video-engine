import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { AudioReactiveWave } from '../components/motion/AudioReactiveWave';
import { KineticText } from '../components/motion/KineticText';
import { SpringReveal } from '../components/motion/SpringReveal';
import { hexToRgba, motionSpring } from '../lib/motion';
import type { TranscriptData } from '../types/audio';
import type { SplitShowcaseSceneData } from '../types/storyboard';
import type { StyleProfile } from '../types/style';

interface SplitShowcaseSceneProps {
  scene: SplitShowcaseSceneData;
  styleProfile: StyleProfile;
  fonts: { heading: string; body: string; mono: string };
  transcript?: TranscriptData;
}

export const SplitShowcaseScene: React.FC<SplitShowcaseSceneProps> = ({
  scene,
  styleProfile,
  fonts,
  transcript,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isPortrait = height > width;
  const { palette, motion, borderRadius } = styleProfile;
  const accent = scene.accentColor ?? palette.primary;

  const cardSpring = motionSpring({ frame, fps, delay: 10, motion });

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isPortrait ? 44 : 68,
        padding: isPortrait ? '140px 64px 250px' : '90px 120px 160px',
      }}
    >
      {/* Left: Editorial Copy */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          width: '100%',
        }}
      >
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
          delay={5}
          fontSize={isPortrait ? 58 : 64}
        />

        <SpringReveal motion={motion} delay={14} variant="slide-up" distance={24}>
          <p
            style={{
              margin: 0,
              fontFamily: fonts.body,
              fontSize: isPortrait ? 28 : 26,
              lineHeight: 1.5,
              color: palette.textMuted,
            }}
          >
            {scene.body}
          </p>
        </SpringReveal>

        {scene.badgeText && (
          <SpringReveal motion={motion} delay={20} variant="pop">
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px 22px',
                borderRadius: 999,
                backgroundColor: hexToRgba(accent, 0.16),
                border: `1.5px solid ${hexToRgba(accent, 0.45)}`,
                color: palette.text,
                fontFamily: fonts.mono,
                fontSize: 20,
                fontWeight: 600,
              }}
            >
              {scene.badgeText}
            </div>
          </SpringReveal>
        )}
      </div>

      {/* Right: Animated Visual Stage */}
      <div
        style={{
          flex: 1,
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `translateY(${interpolate(cardSpring, [0, 1], [40, 0])}px) scale(${interpolate(cardSpring, [0, 1], [0.92, 1])})`,
          opacity: interpolate(cardSpring, [0, 0.7], [0, 1], { extrapolateRight: 'clamp' }),
        }}
      >
        <div
          style={{
            width: '100%',
            minHeight: isPortrait ? 460 : 490,
            borderRadius: borderRadius + 4,
            backgroundColor: hexToRgba(palette.surface, 0.88),
            border: `1.5px solid ${palette.border}`,
            boxShadow: `0 28px 64px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255,255,255,0.08)`,
            padding: 36,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {scene.visualLabel && (
            <div
              style={{
                fontFamily: fonts.mono,
                fontSize: 18,
                fontWeight: 700,
                color: palette.secondary,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
              }}
            >
              {scene.visualLabel}
            </div>
          )}

          {scene.imageSrc ? (
            <Img
              src={staticFile(scene.imageSrc)}
              style={{
                width: '100%',
                height: 360,
                objectFit: 'contain',
                borderRadius: 16,
              }}
            />
          ) : scene.visualKind === 'waveform-card' ? (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 28,
              }}
            >
              <AudioReactiveWave
                styleProfile={styleProfile}
                waveformPeaks={transcript?.waveformPeaks}
                barCount={28}
                width={520}
                height={110}
                color={accent}
              />
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center' }}>
                {(scene.visualItems.length > 0
                  ? scene.visualItems
                  : ['Frame-Accurate Cuts', 'Word-Level Sync', 'Auto BGM Ducking']
                ).map((chip, idx) => (
                  <div
                    key={chip}
                    style={{
                      padding: '10px 18px',
                      borderRadius: 12,
                      backgroundColor: hexToRgba(idx % 2 === 0 ? accent : palette.secondary, 0.16),
                      border: `1px solid ${hexToRgba(idx % 2 === 0 ? accent : palette.secondary, 0.4)}`,
                      fontFamily: fonts.body,
                      fontSize: 20,
                      fontWeight: 600,
                      color: palette.text,
                    }}
                  >
                    {chip}
                  </div>
                ))}
              </div>
            </div>
          ) : scene.visualKind === 'orbit-diagram' ? (
            <OrbitVisual styleProfile={styleProfile} items={scene.visualItems} fontFamily={fonts.mono} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 24, flex: 1, justifyContent: 'center' }}>
              {(scene.visualItems.length > 0
                ? scene.visualItems
                : ['Reference Style Profile', 'Audio Sync Timeline', 'Animated Remotion Layers']
              ).map((layer, idx) => {
                const layerProg = motionSpring({ frame, fps, delay: 16 + idx * 8, motion });
                const layerColor = idx === 0 ? accent : idx === 1 ? palette.secondary : palette.accent;
                return (
                  <div
                    key={layer}
                    style={{
                      padding: '22px 26px',
                      borderRadius: 16,
                      backgroundColor: hexToRgba(palette.background, 0.72),
                      border: `1.5px solid ${hexToRgba(layerColor, 0.45)}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transform: `translateX(${interpolate(layerProg, [0, 1], [36, 0])}px)`,
                      opacity: interpolate(layerProg, [0, 0.6], [0, 1], { extrapolateRight: 'clamp' }),
                    }}
                  >
                    <span
                      style={{
                        fontFamily: scene.visualKind === 'code-card' ? fonts.mono : fonts.heading,
                        fontSize: 24,
                        fontWeight: 700,
                        color: palette.text,
                      }}
                    >
                      {layer}
                    </span>
                    <span
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: '50%',
                        backgroundColor: layerColor,
                        boxShadow: `0 0 16px ${layerColor}`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const OrbitVisual: React.FC<{
  styleProfile: StyleProfile;
  items: string[];
  fontFamily: string;
}> = ({ styleProfile, items, fontFamily }) => {
  const frame = useCurrentFrame();
  const { palette } = styleProfile;
  const labels = items.length > 0 ? items : ['Style', 'Audio', 'Motion', 'Render'];

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        minHeight: 360,
      }}
    >
      <svg width={380} height={380} viewBox="0 0 380 380">
        <circle cx={190} cy={190} r={130} fill="none" stroke={palette.border} strokeWidth={2} strokeDasharray="8 8" />
        <circle cx={190} cy={190} r={68} fill={hexToRgba(palette.primary, 0.16)} stroke={palette.primary} strokeWidth={2.5} />
        <text
          x={190}
          y={197}
          textAnchor="middle"
          fill={palette.text}
          fontFamily={fontFamily}
          fontSize={20}
          fontWeight={700}
        >
          ENGINE
        </text>
        {labels.map((label, idx) => {
          const angle = (idx / labels.length) * Math.PI * 2 + frame * 0.018;
          const cx = 190 + Math.cos(angle) * 130;
          const cy = 190 + Math.sin(angle) * 130;
          const color = idx % 2 === 0 ? palette.secondary : palette.accent;
          return (
            <g key={label} transform={`translate(${cx}, ${cy})`}>
              <circle r={34} fill={palette.surface} stroke={color} strokeWidth={2.5} />
              <text
                y={6}
                textAnchor="middle"
                fill={palette.text}
                fontFamily={fontFamily}
                fontSize={13}
                fontWeight={700}
              >
                {label.slice(0, 8)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
