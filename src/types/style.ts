import { z } from 'zod';

export const SpringPresetSchema = z.object({
  damping: z.number().min(1).max(200).default(14),
  stiffness: z.number().min(10).max(500).default(140),
  mass: z.number().min(0.1).max(5).default(1),
});

export const PaletteSchema = z.object({
  background: z.string().default('#0B0F1A'),
  backgroundSecondary: z.string().default('#131B2E'),
  surface: z.string().default('#1A233A'),
  text: z.string().default('#F8FAFC'),
  textMuted: z.string().default('#94A3B8'),
  primary: z.string().default('#6366F1'),
  secondary: z.string().default('#22D3EE'),
  accent: z.string().default('#F59E0B'),
  border: z.string().default('rgba(255, 255, 255, 0.12)'),
});

export const TypographySchema = z.object({
  headingFont: z
    .enum(['Space Grotesk', 'Plus Jakarta Sans', 'Outfit', 'Inter', 'Sora', 'Playfair Display'])
    .default('Space Grotesk'),
  bodyFont: z
    .enum(['Inter', 'Plus Jakarta Sans', 'Outfit', 'DM Sans', 'Space Grotesk'])
    .default('Inter'),
  monoFont: z.enum(['JetBrains Mono', 'Fira Code']).default('JetBrains Mono'),
  headingWeight: z.number().min(400).max(900).default(700),
  letterSpacing: z.string().default('-0.03em'),
});

export const MotionStyleSchema = z.object({
  pace: z.enum(['calm', 'balanced', 'snappy', 'energetic']).default('snappy'),
  spring: SpringPresetSchema.default({ damping: 14, stiffness: 140, mass: 1 }),
  defaultEntrance: z
    .enum(['slide-up', 'pop', 'fade', 'scale-blur', 'wipe'])
    .default('slide-up'),
  defaultTransition: z
    .enum(['fade', 'slide-left', 'slide-up', 'wipe', 'none'])
    .default('slide-left'),
  transitionDurationFrames: z.number().int().min(0).max(45).default(14),
  staggerFrames: z.number().int().min(1).max(20).default(5),
  ambientMotion: z.boolean().default(true),
  motionBlur: z.boolean().default(false),
});

export const BackgroundStyleSchema = z.object({
  kind: z.enum(['gradient-mesh', 'dot-grid', 'cyber-grid', 'solid-clean', 'aurora']).default('gradient-mesh'),
  showFloatingShapes: z.boolean().default(true),
  vignetteOpacity: z.number().min(0).max(1).default(0.35),
  gridOpacity: z.number().min(0).max(1).default(0.14),
});

export const CaptionStyleSchema = z.object({
  enabled: z.boolean().default(true),
  position: z.enum(['bottom', 'center', 'top']).default('bottom'),
  style: z.enum(['karaoke-pill', 'bold-pop', 'minimal-bar']).default('karaoke-pill'),
  maxWordsPerLine: z.number().int().min(2).max(10).default(5),
  fontSize: z.number().min(24).max(96).default(44),
  highlightColor: z.string().optional(),
});

export const ReferenceAnalysisMetaSchema = z.object({
  sourceVideo: z.string().optional(),
  analyzedAt: z.string().optional(),
  detectedFps: z.number().optional(),
  detectedWidth: z.number().optional(),
  detectedHeight: z.number().optional(),
  detectedDurationSec: z.number().optional(),
  estimatedCutIntervalSec: z.number().optional(),
  keyframesDir: z.string().optional(),
  notes: z.array(z.string()).default([]),
});

export const StyleProfileSchema = z.object({
  id: z.string().default('kinetic-explainer'),
  name: z.string().default('Kinetic Explainer'),
  description: z.string().default('Modern animated motion-graphics explainer style'),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).default('16:9'),
  fps: z.number().int().min(24).max(60).default(30),
  palette: PaletteSchema.prefault({}),
  typography: TypographySchema.prefault({}),
  motion: MotionStyleSchema.prefault({}),
  background: BackgroundStyleSchema.prefault({}),
  captions: CaptionStyleSchema.prefault({}),
  showAudioVisualizer: z.boolean().default(true),
  borderRadius: z.number().min(0).max(48).default(24),
  referenceMeta: ReferenceAnalysisMetaSchema.optional(),
});

export type StyleProfile = z.infer<typeof StyleProfileSchema>;
export type Palette = z.infer<typeof PaletteSchema>;
export type MotionStyle = z.infer<typeof MotionStyleSchema>;
export type CaptionStyle = z.infer<typeof CaptionStyleSchema>;
