import { z } from 'zod';

/**
 * Compatible with @remotion/captions Caption type (text, startMs, endMs, timestampMs, confidence).
 */
export const WordCaptionSchema = z.object({
  text: z.string(),
  startMs: z.number().nonnegative(),
  endMs: z.number().nonnegative(),
  timestampMs: z.number().nullable().default(null),
  confidence: z.number().min(0).max(1).nullable().default(1),
});

export const TranscriptSegmentSchema = z.object({
  id: z.string(),
  text: z.string(),
  startMs: z.number().nonnegative(),
  endMs: z.number().nonnegative(),
  emphasisWords: z.array(z.string()).default([]),
});

export const TranscriptDataSchema = z.object({
  language: z.string().default('en'),
  durationMs: z.number().positive(),
  sourceAudio: z.string().optional(),
  segments: z.array(TranscriptSegmentSchema).default([]),
  words: z.array(WordCaptionSchema).default([]),
  /**
   * Optional precomputed normalized amplitude envelope (0..1) sampled evenly across durationMs.
   * Used as a fast fallback or enhancement alongside @remotion/media-utils useAudioData().
   */
  waveformPeaks: z.array(z.number().min(0).max(1)).default([]),
});

export const AudioTrackConfigSchema = z.object({
  /** Path relative to /public (e.g., "audio/demo-explainer/voiceover.wav") */
  voiceoverSrc: z.string().optional(),
  voiceoverVolume: z.number().min(0).max(2).default(1),
  voiceoverStartOffsetMs: z.number().nonnegative().default(0),
  /** Optional background music path relative to /public */
  bgmSrc: z.string().optional(),
  bgmVolume: z.number().min(0).max(1).default(0.14),
  bgmFadeInSec: z.number().min(0).max(10).default(1.2),
  bgmFadeOutSec: z.number().min(0).max(10).default(2.0),
  /** Automatically lower BGM volume while voiceover is speaking */
  duckBgmDuringVoiceover: z.boolean().default(true),
});

export type WordCaption = z.infer<typeof WordCaptionSchema>;
export type TranscriptSegment = z.infer<typeof TranscriptSegmentSchema>;
export type TranscriptData = z.infer<typeof TranscriptDataSchema>;
export type AudioTrackConfig = z.infer<typeof AudioTrackConfigSchema>;
