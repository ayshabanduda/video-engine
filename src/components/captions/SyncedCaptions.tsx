import React, { useMemo } from 'react';
import { createTikTokStyleCaptions } from '@remotion/captions';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { frameToMs } from '../../lib/audio-sync';
import { hexToRgba } from '../../lib/motion';
import type { WordCaption } from '../../types/audio';
import type { StyleProfile } from '../../types/style';

interface SyncedCaptionsProps {
  words: WordCaption[];
  styleProfile: StyleProfile;
  fontFamily: string;
}

/**
 * Word-level voiceover-synced animated caption overlay powered by @remotion/captions.
 * Automatically groups spoken words into crisp pages and highlights the active spoken word
 * on the exact millisecond it is uttered in the voiceover.
 */
export const SyncedCaptions: React.FC<SyncedCaptionsProps> = ({
  words,
  styleProfile,
  fontFamily,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { captions: captionCfg, palette } = styleProfile;

  const pages = useMemo(() => {
    if (!words || words.length === 0) return [];
    const combineMs = Math.max(550, captionCfg.maxWordsPerLine * 220);
    return createTikTokStyleCaptions({
      captions: words,
      combineTokensWithinMilliseconds: combineMs,
    }).pages;
  }, [words, captionCfg.maxWordsPerLine]);

  if (!captionCfg.enabled || pages.length === 0) {
    return null;
  }

  const currentMs = frameToMs(frame, fps);
  const activePage = pages.find(
    (page, idx) =>
      currentMs >= page.startMs &&
      currentMs < (pages[idx + 1]?.startMs ?? page.startMs + page.durationMs + 450) &&
      currentMs <= page.startMs + page.durationMs + 350,
  );

  if (!activePage) {
    return null;
  }

  const pageEnterFrame = Math.max(0, Math.round(((currentMs - activePage.startMs) / 1000) * fps));
  const enterSpring = spring({
    frame: pageEnterFrame,
    fps,
    config: { damping: 16, stiffness: 220, mass: 0.7 },
  });

  const highlightColor = captionCfg.highlightColor ?? palette.primary;
  const isPortrait = height > width;
  const verticalStyle: React.CSSProperties =
    captionCfg.position === 'top'
      ? { top: isPortrait ? 140 : 64 }
      : captionCfg.position === 'center'
        ? { top: '50%', transform: 'translateY(-50%)' }
        : { bottom: isPortrait ? 180 : 62 };

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        padding: `0 ${isPortrait ? 56 : 120}px`,
        pointerEvents: 'none',
        zIndex: 50,
        ...verticalStyle,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '4px 10px',
          padding:
            captionCfg.style === 'bold-pop' ? '14px 26px' : '14px 28px',
          borderRadius: captionCfg.style === 'minimal-bar' ? 16 : 999,
          backgroundColor:
            captionCfg.style === 'bold-pop'
              ? 'rgba(5, 8, 18, 0.78)'
              : hexToRgba(palette.surface, 0.88),
          border: `1.5px solid ${palette.border}`,
          boxShadow: '0 18px 42px rgba(0, 0, 0, 0.34)',
          backdropFilter: 'blur(14px)',
          transform: `translateY(${interpolate(enterSpring, [0, 1], [16, 0])}px) scale(${interpolate(enterSpring, [0, 1], [0.95, 1])})`,
          opacity: interpolate(enterSpring, [0, 0.6], [0, 1], { extrapolateRight: 'clamp' }),
        }}
      >
        {activePage.tokens.map((token, idx) => {
          const isActive = currentMs >= token.fromMs && currentMs <= token.toMs;
          const isSpoken = currentMs > token.toMs;

          return (
            <span
              key={`${token.fromMs}-${idx}`}
              style={{
                fontFamily,
                fontSize: captionCfg.fontSize,
                fontWeight: isActive ? 800 : 600,
                lineHeight: 1.2,
                padding: isActive && captionCfg.style === 'karaoke-pill' ? '2px 12px' : '2px 4px',
                borderRadius: 12,
                backgroundColor:
                  isActive && captionCfg.style === 'karaoke-pill'
                    ? highlightColor
                    : 'transparent',
                color: isActive
                  ? captionCfg.style === 'karaoke-pill'
                    ? '#FFFFFF'
                    : highlightColor
                  : isSpoken
                    ? palette.text
                    : palette.textMuted,
                transform: isActive ? 'scale(1.07)' : 'scale(1)',
                textShadow:
                  captionCfg.style === 'bold-pop' ? '0 3px 14px rgba(0,0,0,0.6)' : undefined,
              }}
            >
              {token.text.trim()}
            </span>
          );
        })}
      </div>
    </div>
  );
};
