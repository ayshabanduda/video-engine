import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  TransitionSeries,
  linearTiming,
  springTiming,
  type TransitionPresentation,
} from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import type { z } from 'zod';
import { SyncedCaptions } from '../components/captions/SyncedCaptions';
import { AudioReactiveWave } from '../components/motion/AudioReactiveWave';
import { BackgroundLayer } from '../components/motion/BackgroundLayer';
import {
  frameToMs,
  isVoiceoverActiveAtMs,
  msToFrame,
  resolveStoryboardTimeline,
  sampleVoiceoverEnergy,
} from '../lib/audio-sync';
import { SceneRenderer } from '../scenes/SceneRenderer';
import { resolveFontFamilies } from '../styles/fonts';
import { VideoStoryboardSchema } from '../types/storyboard';
import type { MotionStyle } from '../types/style';

export type VideoEngineCompositionProps = {
  storyboard: z.input<typeof VideoStoryboardSchema>;
};

function getTransitionPresentation(
  kind: MotionStyle['defaultTransition'],
): TransitionPresentation<Record<string, unknown>> {
  switch (kind) {
    case 'slide-left':
      return slide({ direction: 'from-right' }) as unknown as TransitionPresentation<
        Record<string, unknown>
      >;
    case 'slide-up':
      return slide({ direction: 'from-bottom' }) as unknown as TransitionPresentation<
        Record<string, unknown>
      >;
    case 'wipe':
      return wipe({ direction: 'from-left' }) as unknown as TransitionPresentation<
        Record<string, unknown>
      >;
    case 'fade':
    default:
      return fade() as unknown as TransitionPresentation<Record<string, unknown>>;
  }
}

export const VideoEngineComposition: React.FC<VideoEngineCompositionProps> = ({
  storyboard: rawStoryboard,
}) => {
  const storyboard = useMemo(
    () => VideoStoryboardSchema.parse(rawStoryboard),
    [rawStoryboard],
  );
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const isPortrait = height > width;

  const styleProfile = storyboard.style;
  const fonts = useMemo(
    () => resolveFontFamilies(styleProfile.typography),
    [styleProfile.typography],
  );

  const timeline = useMemo(() => resolveStoryboardTimeline(storyboard), [storyboard]);
  const voiceEnergy = sampleVoiceoverEnergy(
    storyboard.transcript?.waveformPeaks,
    frame,
    durationInFrames,
  );

  const voiceoverOffsetFrames = msToFrame(storyboard.audio.voiceoverStartOffsetMs ?? 0, fps);

  return (
    <AbsoluteFill style={{ backgroundColor: styleProfile.palette.background }}>
      {/* Dynamic Style-Driven Animated Background */}
      <BackgroundLayer styleProfile={styleProfile} voiceEnergy={voiceEnergy} />

      {/* Synced Voiceover Audio Track */}
      {storyboard.audio.voiceoverSrc && (
        <Sequence from={voiceoverOffsetFrames} name="Voiceover">
          <Audio
            src={staticFile(storyboard.audio.voiceoverSrc)}
            volume={storyboard.audio.voiceoverVolume ?? 1}
          />
        </Sequence>
      )}

      {/* Optional Background Music Track with Automatic Voiceover Ducking */}
      {storyboard.audio.bgmSrc && (
        <Audio
          src={staticFile(storyboard.audio.bgmSrc)}
          loop
          volume={(f) => {
            const baseVol = storyboard.audio.bgmVolume ?? 0.14;
            const fadeInFrames = Math.max(1, Math.round((storyboard.audio.bgmFadeInSec ?? 1.2) * fps));
            const fadeOutFrames = Math.max(1, Math.round((storyboard.audio.bgmFadeOutSec ?? 2.0) * fps));

            const fadeIn = interpolate(f, [0, fadeInFrames], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const fadeOut = interpolate(
              f,
              [Math.max(0, durationInFrames - fadeOutFrames), durationInFrames],
              [1, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
            );

            let duckMultiplier = 1;
            if (storyboard.audio.duckBgmDuringVoiceover && storyboard.audio.voiceoverSrc) {
              const currentMs = frameToMs(f, fps);
              const speaking = isVoiceoverActiveAtMs(
                storyboard.transcript?.words,
                storyboard.transcript?.waveformPeaks,
                currentMs,
                timeline.totalDurationMs,
              );
              duckMultiplier = speaking ? 0.45 : 1;
            }

            return baseVol * fadeIn * fadeOut * duckMultiplier;
          }}
        />
      )}

      {/* Zero-Drift TransitionSeries Synced to Voiceover Cues */}
      <TransitionSeries>
        {timeline.scenes.map((item, idx) => {
          const isLast = idx === timeline.scenes.length - 1;
          const transitionKind = item.scene.transitionOut ?? styleProfile.motion.defaultTransition;

          return (
            <React.Fragment key={item.scene.id}>
              <TransitionSeries.Sequence
                durationInFrames={item.sequenceDurationFrames}
                name={item.scene.id}
              >
                <SceneRenderer
                  scene={item.scene}
                  styleProfile={styleProfile}
                  fonts={fonts}
                  transcript={storyboard.transcript}
                  sceneStartMs={item.startMs}
                  sceneDurationFrames={item.endFrame - item.startFrame}
                />
              </TransitionSeries.Sequence>

              {!isLast && item.transitionOutFrames > 0 && transitionKind !== 'none' && (
                <TransitionSeries.Transition
                  presentation={getTransitionPresentation(transitionKind)}
                  timing={
                    transitionKind === 'fade'
                      ? linearTiming({ durationInFrames: item.transitionOutFrames })
                      : springTiming({
                          config: { damping: 200 },
                          durationInFrames: item.transitionOutFrames,
                        })
                  }
                />
              )}
            </React.Fragment>
          );
        })}
      </TransitionSeries>

      {/* Subtle Top Playback Progress Bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 5,
          backgroundColor: 'rgba(255, 255, 255, 0.08)',
          zIndex: 60,
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.min(100, (frame / Math.max(1, durationInFrames - 1)) * 100)}%`,
            background: `linear-gradient(90deg, ${styleProfile.palette.primary}, ${styleProfile.palette.secondary})`,
          }}
        />
      </div>

      {/* Live Voiceover Audio Visualizer Pill */}
      {styleProfile.showAudioVisualizer && (
        <div
          style={{
            position: 'absolute',
            top: isPortrait ? 52 : 28,
            right: isPortrait ? 44 : 40,
            zIndex: 55,
          }}
        >
          <AudioReactiveWave
            styleProfile={styleProfile}
            waveformPeaks={storyboard.transcript?.waveformPeaks}
            barCount={18}
            width={176}
            height={42}
          />
        </div>
      )}

      {/* Word-Level Synced Kinetic Captions */}
      {storyboard.transcript && storyboard.transcript.words.length > 0 && (
        <SyncedCaptions
          words={storyboard.transcript.words}
          styleProfile={styleProfile}
          fontFamily={fonts.heading}
        />
      )}
    </AbsoluteFill>
  );
};
