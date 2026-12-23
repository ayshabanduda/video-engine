import React from 'react';
import type { TranscriptData } from '../types/audio';
import type { Scene } from '../types/storyboard';
import type { StyleProfile } from '../types/style';
import { BulletPointsScene } from './BulletPointsScene';
import { DiagramFlowScene } from './DiagramFlowScene';
import { OutroScene } from './OutroScene';
import { QuoteCalloutScene } from './QuoteCalloutScene';
import { SplitShowcaseScene } from './SplitShowcaseScene';
import { StatHighlightScene } from './StatHighlightScene';
import { TitleScene } from './TitleScene';

interface SceneRendererProps {
  scene: Scene;
  styleProfile: StyleProfile;
  fonts: { heading: string; body: string; mono: string };
  transcript?: TranscriptData;
  sceneStartMs: number;
  sceneDurationFrames: number;
}

export const SceneRenderer: React.FC<SceneRendererProps> = ({
  scene,
  styleProfile,
  fonts,
  transcript,
  sceneStartMs,
  sceneDurationFrames,
}) => {
  switch (scene.type) {
    case 'title':
      return <TitleScene scene={scene} styleProfile={styleProfile} fonts={fonts} />;
    case 'bullets':
      return (
        <BulletPointsScene
          scene={scene}
          styleProfile={styleProfile}
          fonts={fonts}
          transcript={transcript}
          sceneStartMs={sceneStartMs}
          sceneDurationFrames={sceneDurationFrames}
        />
      );
    case 'split-showcase':
      return (
        <SplitShowcaseScene
          scene={scene}
          styleProfile={styleProfile}
          fonts={fonts}
          transcript={transcript}
        />
      );
    case 'stat-highlight':
      return <StatHighlightScene scene={scene} styleProfile={styleProfile} fonts={fonts} />;
    case 'diagram-flow':
      return (
        <DiagramFlowScene
          scene={scene}
          styleProfile={styleProfile}
          fonts={fonts}
          transcript={transcript}
          sceneStartMs={sceneStartMs}
          sceneDurationFrames={sceneDurationFrames}
        />
      );
    case 'quote-callout':
      return <QuoteCalloutScene scene={scene} styleProfile={styleProfile} fonts={fonts} />;
    case 'outro':
      return <OutroScene scene={scene} styleProfile={styleProfile} fonts={fonts} />;
    default:
      return null;
  }
};
