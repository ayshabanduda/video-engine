import { z } from 'zod';
import { AudioTrackConfigSchema, TranscriptDataSchema } from './audio';
import { StyleProfileSchema } from './style';

const BaseSceneTimingSchema = z.object({
  id: z.string(),
  /** Explicit start time in milliseconds (takes precedence if provided) */
  startMs: z.number().nonnegative().optional(),
  /** Explicit end time in milliseconds (takes precedence if provided) */
  endMs: z.number().positive().optional(),
  /** Link to a transcript segment ID for automatic voiceover sync */
  segmentId: z.string().optional(),
  /** Anchor scene start to the first matching word/phrase in transcript */
  startCueText: z.string().optional(),
  /** Relative weight used when explicit timestamps aren't specified */
  weight: z.number().positive().default(1),
  /** Per-scene transition override going OUT of this scene */
  transitionOut: z.enum(['fade', 'slide-left', 'slide-up', 'wipe', 'none']).optional(),
  /** Per-scene accent color override */
  accentColor: z.string().optional(),
});

export const TitleSceneSchema = BaseSceneTimingSchema.extend({
  type: z.literal('title'),
  eyebrow: z.string().optional(),
  headline: z.string(),
  highlightWord: z.string().optional(),
  subtitle: z.string().optional(),
  icon: z.string().optional(),
});

export const BulletPointItemSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  icon: z.string().default('sparkles'),
  /** Optional relative offset (ms from scene start) when this bullet enters */
  enterOffsetMs: z.number().nonnegative().optional(),
  /** Optional transcript phrase that triggers this bullet's entrance */
  cueText: z.string().optional(),
});

export const BulletPointsSceneSchema = BaseSceneTimingSchema.extend({
  type: z.literal('bullets'),
  eyebrow: z.string().optional(),
  headline: z.string(),
  items: z.array(BulletPointItemSchema).min(1).max(6),
});

export const SplitShowcaseSceneSchema = BaseSceneTimingSchema.extend({
  type: z.literal('split-showcase'),
  eyebrow: z.string().optional(),
  headline: z.string(),
  body: z.string(),
  badgeText: z.string().optional(),
  visualKind: z.enum(['waveform-card', 'layers-stack', 'code-card', 'orbit-diagram']).default('layers-stack'),
  visualLabel: z.string().optional(),
  visualItems: z.array(z.string()).default([]),
  imageSrc: z.string().optional(),
});

export const StatHighlightSceneSchema = BaseSceneTimingSchema.extend({
  type: z.literal('stat-highlight'),
  eyebrow: z.string().optional(),
  value: z.number(),
  prefix: z.string().default(''),
  suffix: z.string().default(''),
  label: z.string(),
  sublabel: z.string().optional(),
  gaugePercent: z.number().min(0).max(100).default(85),
  bars: z
    .array(
      z.object({
        label: z.string(),
        value: z.number().min(0).max(100),
      }),
    )
    .default([]),
});

export const DiagramNodeSchema = z.object({
  id: z.string(),
  label: z.string(),
  sublabel: z.string().optional(),
  icon: z.string().default('circle'),
  cueText: z.string().optional(),
});

export const DiagramFlowSceneSchema = BaseSceneTimingSchema.extend({
  type: z.literal('diagram-flow'),
  eyebrow: z.string().optional(),
  headline: z.string(),
  nodes: z.array(DiagramNodeSchema).min(2).max(5),
});

export const QuoteCalloutSceneSchema = BaseSceneTimingSchema.extend({
  type: z.literal('quote-callout'),
  quote: z.string(),
  highlightPhrase: z.string().optional(),
  attribution: z.string().optional(),
});

export const OutroSceneSchema = BaseSceneTimingSchema.extend({
  type: z.literal('outro'),
  eyebrow: z.string().optional(),
  headline: z.string(),
  ctaText: z.string().optional(),
  handle: z.string().optional(),
});

export const SceneSchema = z.discriminatedUnion('type', [
  TitleSceneSchema,
  BulletPointsSceneSchema,
  SplitShowcaseSceneSchema,
  StatHighlightSceneSchema,
  DiagramFlowSceneSchema,
  QuoteCalloutSceneSchema,
  OutroSceneSchema,
]);

export const VideoStoryboardSchema = z.object({
  projectId: z.string(),
  title: z.string(),
  description: z.string().optional(),
  /** Fallback total duration if no audio/transcript is provided */
  defaultDurationSec: z.number().positive().default(15),
  style: StyleProfileSchema,
  audio: AudioTrackConfigSchema.prefault({}),
  transcript: TranscriptDataSchema.optional(),
  scenes: z.array(SceneSchema).min(1),
});

export type Scene = z.infer<typeof SceneSchema>;
export type TitleSceneData = z.infer<typeof TitleSceneSchema>;
export type BulletPointsSceneData = z.infer<typeof BulletPointsSceneSchema>;
export type SplitShowcaseSceneData = z.infer<typeof SplitShowcaseSceneSchema>;
export type StatHighlightSceneData = z.infer<typeof StatHighlightSceneSchema>;
export type DiagramFlowSceneData = z.infer<typeof DiagramFlowSceneSchema>;
export type QuoteCalloutSceneData = z.infer<typeof QuoteCalloutSceneSchema>;
export type OutroSceneData = z.infer<typeof OutroSceneSchema>;
export type VideoStoryboard = z.infer<typeof VideoStoryboardSchema>;
