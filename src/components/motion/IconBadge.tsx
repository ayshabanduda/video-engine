import React from 'react';
import {
  AudioWaveform,
  Bolt,
  CheckCircle2,
  Circle,
  Cpu,
  Film,
  Flame,
  Layers,
  Palette,
  Play,
  Rocket,
  Sparkles,
  Target,
  TrendingUp,
  Wand2,
  Zap,
} from 'lucide-react';
import { hexToRgba } from '../../lib/motion';

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>> = {
  sparkles: Sparkles,
  palette: Palette,
  'audio-waveform': AudioWaveform,
  waveform: AudioWaveform,
  zap: Zap,
  bolt: Bolt,
  film: Film,
  layers: Layers,
  rocket: Rocket,
  cpu: Cpu,
  target: Target,
  'trending-up': TrendingUp,
  wand: Wand2,
  play: Play,
  flame: Flame,
  check: CheckCircle2,
  circle: Circle,
};

interface IconBadgeProps {
  name?: string;
  color: string;
  size?: number;
  boxSize?: number;
}

export const IconBadge: React.FC<IconBadgeProps> = ({
  name = 'sparkles',
  color,
  size = 28,
  boxSize = 58,
}) => {
  const Icon = ICON_MAP[name.toLowerCase()] ?? Sparkles;

  return (
    <div
      style={{
        width: boxSize,
        height: boxSize,
        borderRadius: Math.round(boxSize * 0.3),
        backgroundColor: hexToRgba(color, 0.16),
        border: `1.5px solid ${hexToRgba(color, 0.45)}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        boxShadow: `0 8px 24px ${hexToRgba(color, 0.2)}`,
      }}
    >
      <Icon size={size} color={color} strokeWidth={2.2} />
    </div>
  );
};
