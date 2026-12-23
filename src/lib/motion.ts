import { Easing, interpolate, spring } from 'remotion';
import type { MotionStyle } from '../types/style';

export function motionSpring(params: {
  frame: number;
  fps: number;
  delay?: number;
  motion: MotionStyle;
  durationInFrames?: number;
}): number {
  const { frame, fps, delay = 0, motion, durationInFrames } = params;
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: motion.spring,
    durationInFrames,
  });
}

export function smoothProgress(frame: number, startFrame: number, durationFrames: number): number {
  return interpolate(frame, [startFrame, startFrame + Math.max(1, durationFrames)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return hex;
}
