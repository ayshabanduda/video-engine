import type { TranscriptData, WordCaption } from '../types/audio';
import type { Scene, VideoStoryboard } from '../types/storyboard';

export interface ResolvedSceneTiming {
  scene: Scene;
  /** Exact timeline start frame aligned to the voiceover (0-indexed) */
  startFrame: number;
  /** Exact timeline end frame aligned to the voiceover */
  endFrame: number;
  /** Exact start time in ms */
  startMs: number;
  /** Exact end time in ms */
  endMs: number;
  /** Transition frames going out to the next scene (0 for the last scene or 'none') */
  transitionOutFrames: number;
  /**
   * Sequence duration passed to <TransitionSeries.Sequence>.
   * Includes outgoing transition overlap compensation so the NEXT scene starts
   * at its exact audio-synced frame with zero cumulative drift.
   */
  sequenceDurationFrames: number;
}

export interface AspectDimensions {
  width: number;
  height: number;
}

export function getDimensionsForAspectRatio(aspectRatio: '16:9' | '9:16' | '1:1'): AspectDimensions {
  switch (aspectRatio) {
    case '9:16':
      return { width: 1080, height: 1920 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '16:9':
    default:
      return { width: 1920, height: 1080 };
  }
}

export function msToFrame(ms: number, fps: number): number {
  return Math.max(0, Math.round((ms / 1000) * fps));
}

export function frameToMs(frame: number, fps: number): number {
  return (frame / fps) * 1000;
}

/**
 * Finds the startMs of the first occurrence of `cueText` in the transcript words or segments.
 */
export function findCueMsInTranscript(
  transcript: TranscriptData | undefined,
  cueText: string | undefined,
  searchAfterMs = 0,
): number | null {
  if (!transcript || !cueText) return null;
  const target = cueText.trim().toLowerCase();
  if (!target) return null;

  const targetWords = target.split(/\s+/);
  const words = transcript.words;

  if (words.length > 0) {
    for (let i = 0; i <= words.length - targetWords.length; i++) {
      if (words[i].startMs < searchAfterMs - 150) continue;
      let matched = true;
      for (let j = 0; j < targetWords.length; j++) {
        const w = words[i + j].text.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const t = targetWords[j].replace(/[^a-z0-9]/g, '');
        if (!w.includes(t)) {
          matched = false;
          break;
        }
      }
      if (matched) {
        return words[i].startMs;
      }
    }
  }

  for (const seg of transcript.segments) {
    if (seg.endMs < searchAfterMs) continue;
    if (seg.text.toLowerCase().includes(target)) {
      return seg.startMs;
    }
  }

  return null;
}

/**
 * Computes total video duration in ms from transcript, explicit scene ends, or fallback duration.
 */
export function resolveTotalDurationMs(storyboard: VideoStoryboard): number {
  const transcriptDuration = storyboard.transcript?.durationMs ?? 0;
  const maxExplicitEnd = storyboard.scenes.reduce((max, s) => Math.max(max, s.endMs ?? 0), 0);
  const fallbackMs = Math.round(storyboard.defaultDurationSec * 1000);
  return Math.max(transcriptDuration, maxExplicitEnd, fallbackMs, 1000);
}

/**
 * Resolves exact frame-accurate scene timings synced to voiceover timestamps, segment IDs,
 * or cue phrases, with TransitionSeries overlap compensation so audio never drifts.
 */
export function resolveStoryboardTimeline(storyboard: VideoStoryboard): {
  totalDurationMs: number;
  totalDurationFrames: number;
  scenes: ResolvedSceneTiming[];
} {
  const fps = storyboard.style.fps;
  const totalDurationMs = resolveTotalDurationMs(storyboard);
  const totalDurationFrames = Math.max(1, Math.ceil((totalDurationMs / 1000) * fps));
  const transcript = storyboard.transcript;
  const scenes = storyboard.scenes;
  const defaultTransition = storyboard.style.motion.defaultTransition;
  const defaultTransitionFrames = storyboard.style.motion.transitionDurationFrames;

  // Step 1: Determine raw [startMs, endMs] anchors for each scene
  const rawSpans: Array<{ startMs?: number; endMs?: number }> = scenes.map((scene) => {
    let startMs = scene.startMs;
    let endMs = scene.endMs;

    if (scene.segmentId && transcript) {
      const seg = transcript.segments.find((s) => s.id === scene.segmentId);
      if (seg) {
        startMs = startMs ?? seg.startMs;
        endMs = endMs ?? seg.endMs;
      }
    }

    if (startMs === undefined && scene.startCueText && transcript) {
      const cueMs = findCueMsInTranscript(transcript, scene.startCueText);
      if (cueMs !== null) {
        startMs = cueMs;
      }
    }

    return { startMs, endMs };
  });

  // Step 2: Fill contiguous start/end times for any unanchored scenes using weights
  const resolvedMs: Array<{ startMs: number; endMs: number }> = [];
  const totalWeight = scenes.reduce((sum, s) => sum + (s.weight ?? 1), 0);

  let cursorMs = 0;
  for (let i = 0; i < scenes.length; i++) {
    const raw = rawSpans[i];
    const startMs = i === 0 ? 0 : raw.startMs !== undefined ? Math.max(cursorMs, raw.startMs) : cursorMs;

    let endMs: number;
    if (i === scenes.length - 1) {
      endMs = totalDurationMs;
    } else if (raw.endMs !== undefined) {
      endMs = Math.max(startMs + 400, Math.min(totalDurationMs, raw.endMs));
    } else if (rawSpans[i + 1]?.startMs !== undefined) {
      endMs = Math.max(startMs + 400, rawSpans[i + 1].startMs!);
    } else {
      const remainingWeight = scenes.slice(i).reduce((sum, s) => sum + (s.weight ?? 1), 0);
      const remainingMs = Math.max(400, totalDurationMs - startMs);
      const share = ((scenes[i].weight ?? 1) / Math.max(0.001, remainingWeight || totalWeight)) * remainingMs;
      endMs = Math.round(startMs + share);
    }

    resolvedMs.push({ startMs, endMs });
    cursorMs = endMs;
  }

  // Ensure scene boundaries are strictly contiguous without gaps
  for (let i = 0; i < resolvedMs.length - 1; i++) {
    resolvedMs[i].endMs = resolvedMs[i + 1].startMs;
  }
  if (resolvedMs.length > 0) {
    resolvedMs[resolvedMs.length - 1].endMs = totalDurationMs;
  }

  // Step 3: Convert to frames & apply TransitionSeries overlap compensation
  const resolved: ResolvedSceneTiming[] = [];
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const startFrame = i === 0 ? 0 : resolved[i - 1].endFrame;
    const endFrame =
      i === scenes.length - 1
        ? totalDurationFrames
        : Math.max(startFrame + 15, Math.min(totalDurationFrames - (scenes.length - 1 - i) * 15, msToFrame(resolvedMs[i].endMs, fps)));

    const rawDurationFrames = Math.max(15, endFrame - startFrame);
    const isLast = i === scenes.length - 1;
    const transitionType = scene.transitionOut ?? defaultTransition;
    const maxAllowedTransition = Math.floor(rawDurationFrames / 3);
    const transitionOutFrames =
      isLast || transitionType === 'none'
        ? 0
        : Math.min(defaultTransitionFrames, maxAllowedTransition);

    resolved.push({
      scene,
      startFrame,
      endFrame,
      startMs: resolvedMs[i].startMs,
      endMs: resolvedMs[i].endMs,
      transitionOutFrames,
      // Adding transitionOutFrames compensates for TransitionSeries overlap so scene i+1 begins at exact endFrame!
      sequenceDurationFrames: rawDurationFrames + transitionOutFrames,
    });
  }

  return {
    totalDurationMs,
    totalDurationFrames,
    scenes: resolved,
  };
}

/**
 * Samples the precomputed voiceover amplitude (0..1) at a given frame for audio-reactive animation.
 */
export function sampleVoiceoverEnergy(
  waveformPeaks: number[] | undefined,
  frame: number,
  totalFrames: number,
): number {
  if (!waveformPeaks || waveformPeaks.length === 0 || totalFrames <= 0) {
    return 0.25;
  }
  const progress = Math.max(0, Math.min(0.9999, frame / totalFrames));
  const exactIndex = progress * (waveformPeaks.length - 1);
  const low = Math.floor(exactIndex);
  const high = Math.min(waveformPeaks.length - 1, low + 1);
  const frac = exactIndex - low;
  return waveformPeaks[low] * (1 - frac) + waveformPeaks[high] * frac;
}

/**
 * Resolves a sub-element entrance frame inside a scene using optional cueText, explicit enterOffsetMs, or fallback stagger.
 */
export function resolveItemEntranceFrame(params: {
  sceneStartMs: number;
  sceneDurationFrames: number;
  itemIndex: number;
  itemCount: number;
  fps: number;
  transcript?: TranscriptData;
  cueText?: string;
  enterOffsetMs?: number;
  baseDelayFrames?: number;
  staggerFrames?: number;
}): number {
  const {
    sceneStartMs,
    sceneDurationFrames,
    itemIndex,
    itemCount,
    fps,
    transcript,
    cueText,
    enterOffsetMs,
    baseDelayFrames = 10,
    staggerFrames = 12,
  } = params;

  if (cueText && transcript) {
    const cueMs = findCueMsInTranscript(transcript, cueText, sceneStartMs);
    if (cueMs !== null && cueMs >= sceneStartMs - 100) {
      return Math.max(0, Math.min(sceneDurationFrames - 12, msToFrame(cueMs - sceneStartMs, fps)));
    }
  }

  if (enterOffsetMs !== undefined) {
    return Math.max(0, Math.min(sceneDurationFrames - 12, msToFrame(enterOffsetMs, fps)));
  }

  const spreadStep = Math.min(
    staggerFrames * 2,
    Math.max(staggerFrames, Math.floor((sceneDurationFrames * 0.55) / Math.max(1, itemCount))),
  );
  return Math.min(sceneDurationFrames - 12, baseDelayFrames + itemIndex * spreadStep);
}

/**
 * Returns whether the voiceover is actively speaking at the given timestamp (for BGM ducking).
 */
export function isVoiceoverActiveAtMs(
  words: WordCaption[] | undefined,
  waveformPeaks: number[] | undefined,
  currentMs: number,
  totalMs: number,
): boolean {
  if (words && words.length > 0) {
    return words.some((w) => currentMs >= w.startMs - 120 && currentMs <= w.endMs + 220);
  }
  if (waveformPeaks && waveformPeaks.length > 0 && totalMs > 0) {
    const idx = Math.min(
      waveformPeaks.length - 1,
      Math.max(0, Math.floor((currentMs / totalMs) * waveformPeaks.length)),
    );
    return waveformPeaks[idx] > 0.12;
  }
  return true;
}
