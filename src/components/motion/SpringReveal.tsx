import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { motionSpring } from '../../lib/motion';
import type { MotionStyle } from '../../types/style';

interface SpringRevealProps {
  children: React.ReactNode;
  motion: MotionStyle;
  delay?: number;
  variant?: MotionStyle['defaultEntrance'];
  distance?: number;
  style?: React.CSSProperties;
}

export const SpringReveal: React.FC<SpringRevealProps> = ({
  children,
  motion,
  delay = 0,
  variant,
  distance = 40,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const activeVariant = variant ?? motion.defaultEntrance;
  const progress = motionSpring({ frame, fps, delay, motion });

  let transform = 'none';
  let opacity = interpolate(progress, [0, 0.7], [0, 1], { extrapolateRight: 'clamp' });
  let filter: string | undefined;
  let clipPath: string | undefined;

  switch (activeVariant) {
    case 'pop': {
      const scale = interpolate(progress, [0, 1], [0.78, 1]);
      transform = `scale(${scale})`;
      break;
    }
    case 'fade': {
      opacity = interpolate(progress, [0, 1], [0, 1], { extrapolateRight: 'clamp' });
      break;
    }
    case 'scale-blur': {
      const scale = interpolate(progress, [0, 1], [0.92, 1]);
      const blur = interpolate(progress, [0, 1], [10, 0], { extrapolateRight: 'clamp' });
      transform = `scale(${scale})`;
      filter = `blur(${blur}px)`;
      break;
    }
    case 'wipe': {
      const rightInset = interpolate(progress, [0, 1], [100, 0], { extrapolateRight: 'clamp' });
      clipPath = `inset(0 ${rightInset}% 0 0)`;
      opacity = 1;
      break;
    }
    case 'slide-up':
    default: {
      const y = interpolate(progress, [0, 1], [distance, 0]);
      transform = `translateY(${y}px)`;
      break;
    }
  }

  return (
    <div
      style={{
        opacity,
        transform,
        filter,
        clipPath,
        willChange: 'transform, opacity',
        ...style,
      }}
    >
      {children}
    </div>
  );
};
