import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { hexToRgba, motionSpring } from '../../lib/motion';
import type { StyleProfile } from '../../types/style';

interface KineticTextProps {
  text: string;
  styleProfile: StyleProfile;
  fontFamily: string;
  highlightWord?: string;
  accentColor?: string;
  delay?: number;
  fontSize?: number;
  align?: 'left' | 'center' | 'right';
  maxWidth?: number | string;
}

export const KineticText: React.FC<KineticTextProps> = ({
  text,
  styleProfile,
  fontFamily,
  highlightWord,
  accentColor,
  delay = 0,
  fontSize = 76,
  align = 'left',
  maxWidth = '100%',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { palette, motion, typography } = styleProfile;
  const resolvedAccent = accentColor ?? palette.primary;

  const words = text.trim().split(/\s+/);
  const highlightNorm = highlightWord?.trim().toLowerCase();

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent:
          align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
        gap: `${Math.round(fontSize * 0.22)}px ${Math.round(fontSize * 0.28)}px`,
        maxWidth,
        fontFamily,
        fontSize,
        fontWeight: typography.headingWeight,
        letterSpacing: typography.letterSpacing,
        lineHeight: 1.08,
        color: palette.text,
      }}
    >
      {words.map((word, index) => {
        const wordDelay = delay + index * motion.staggerFrames;
        const progress = motionSpring({ frame, fps, delay: wordDelay, motion });
        const y = interpolate(progress, [0, 1], [34, 0]);
        const scale = interpolate(progress, [0, 1], [0.92, 1]);
        const opacity = interpolate(progress, [0, 0.65], [0, 1], { extrapolateRight: 'clamp' });

        const cleanWord = word.toLowerCase().replace(/[^a-z0-9]/g, '');
        const isHighlighted =
          Boolean(highlightNorm) &&
          (cleanWord === highlightNorm?.replace(/[^a-z0-9]/g, '') ||
            word.toLowerCase().includes(highlightNorm!));

        const highlightSweep = isHighlighted
          ? motionSpring({ frame, fps, delay: wordDelay + 5, motion })
          : 0;

        return (
          <span
            key={`${word}-${index}`}
            style={{
              position: 'relative',
              display: 'inline-block',
              transform: `translateY(${y}px) scale(${scale})`,
              opacity,
              padding: isHighlighted ? '0 0.16em' : undefined,
              color: isHighlighted ? '#FFFFFF' : palette.text,
            }}
          >
            {isHighlighted && (
              <span
                style={{
                  position: 'absolute',
                  inset: '-0.04em -0.02em',
                  borderRadius: Math.round(fontSize * 0.18),
                  background: `linear-gradient(135deg, ${resolvedAccent}, ${palette.secondary})`,
                  boxShadow: `0 10px 32px ${hexToRgba(resolvedAccent, 0.35)}`,
                  transform: `scaleX(${highlightSweep})`,
                  transformOrigin: 'left center',
                  zIndex: -1,
                }}
              />
            )}
            {word}
          </span>
        );
      })}
    </div>
  );
};
