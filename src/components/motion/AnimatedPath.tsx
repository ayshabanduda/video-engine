import React from 'react';
import { evolvePath } from '@remotion/paths';
import { interpolate, useCurrentFrame } from 'remotion';

interface AnimatedPathProps {
  d: string;
  stroke: string;
  strokeWidth?: number;
  startFrame?: number;
  durationFrames?: number;
  fill?: string;
  strokeLinecap?: 'round' | 'butt' | 'square';
  strokeDasharrayOverride?: string;
}

export const AnimatedPath: React.FC<AnimatedPathProps> = ({
  d,
  stroke,
  strokeWidth = 4,
  startFrame = 0,
  durationFrames = 24,
  fill = 'none',
  strokeLinecap = 'round',
}) => {
  const frame = useCurrentFrame();
  const progress = interpolate(
    frame,
    [startFrame, startFrame + Math.max(1, durationFrames)],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    },
  );

  const evolved = evolvePath(progress, d);

  return (
    <path
      d={d}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap={strokeLinecap}
      strokeDasharray={evolved.strokeDasharray}
      strokeDashoffset={evolved.strokeDashoffset}
    />
  );
};
