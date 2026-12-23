import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { hexToRgba } from '../../lib/motion';
import type { StyleProfile } from '../../types/style';

interface AudioReactiveWaveProps {
  styleProfile: StyleProfile;
  waveformPeaks?: number[];
  barCount?: number;
  height?: number;
  width?: number;
  color?: string;
}

/**
 * Deterministic voiceover-synced animated equalizer bar strip.
 * Samples surrounding buckets of the precomputed voiceover amplitude envelope so bars dance
 * in exact synchronization with spoken words and settle cleanly during pauses.
 */
export const AudioReactiveWave: React.FC<AudioReactiveWaveProps> = ({
  styleProfile,
  waveformPeaks,
  barCount = 24,
  height = 46,
  width = 220,
  color,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const { palette } = styleProfile;
  const barColor = color ?? palette.secondary;

  const progress = durationInFrames > 0 ? frame / durationInFrames : 0;
  const peaks = waveformPeaks && waveformPeaks.length > 0 ? waveformPeaks : null;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Math.max(3, Math.floor((width / barCount) * 0.34)),
        width,
        height,
        padding: '6px 14px',
        borderRadius: 999,
        backgroundColor: hexToRgba(palette.surface, 0.72),
        border: `1px solid ${palette.border}`,
        backdropFilter: 'blur(10px)',
      }}
    >
      {Array.from({ length: barCount }).map((_, i) => {
        const centerDist = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
        const envelopeBias = 1 - centerDist * 0.45;

        let energy = 0.16;
        if (peaks) {
          const centerIdx = Math.floor(progress * (peaks.length - 1));
          const offset = Math.round((i - barCount / 2) * 0.65);
          const sampleIdx = Math.max(0, Math.min(peaks.length - 1, centerIdx + offset));
          const baseEnergy = peaks[sampleIdx];
          const shimmer = 0.8 + 0.2 * Math.sin(frame * 0.45 + i * 0.9);
          energy = baseEnergy * shimmer * envelopeBias;
        } else {
          energy = (0.25 + 0.45 * Math.abs(Math.sin(frame * 0.22 + i * 0.55))) * envelopeBias;
        }

        const barHeight = Math.max(6, Math.round((height - 14) * Math.min(1, Math.max(0.1, energy))));

        return (
          <div
            key={i}
            style={{
              flex: 1,
              height: barHeight,
              borderRadius: 999,
              background: `linear-gradient(180deg, ${barColor}, ${palette.primary})`,
              opacity: 0.45 + Math.min(0.55, energy * 0.7),
            }}
          />
        );
      })}
    </div>
  );
};
