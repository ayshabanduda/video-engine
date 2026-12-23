import React from 'react';
import { Composition, type CalculateMetadataFunction } from 'remotion';
import { z } from 'zod';
import demoStoryboardJson from '../projects/demo-explainer/storyboard.json';
import {
  VideoEngineComposition,
  type VideoEngineCompositionProps,
} from './compositions/VideoEngineComposition';
import { getDimensionsForAspectRatio, resolveStoryboardTimeline } from './lib/audio-sync';
import { STYLE_PRESETS } from './styles/presets';
import { VideoStoryboardSchema, type VideoStoryboard } from './types/storyboard';

const CompositionPropsSchema = z.object({
  storyboard: VideoStoryboardSchema,
});

const defaultLandscapeStoryboard = demoStoryboardJson as VideoStoryboard;

const defaultPortraitStoryboard: VideoStoryboard = {
  ...defaultLandscapeStoryboard,
  projectId: 'demo-shorts-portrait',
  style: {
    ...STYLE_PRESETS['shorts-pop'],
    fps: defaultLandscapeStoryboard.style.fps,
  },
};

const defaultSquareStoryboard: VideoStoryboard = {
  ...defaultLandscapeStoryboard,
  projectId: 'demo-square',
  style: {
    ...STYLE_PRESETS['minimal-editorial'],
    aspectRatio: '1:1',
    fps: defaultLandscapeStoryboard.style.fps,
  },
};

const calculateVideoMetadata: CalculateMetadataFunction<VideoEngineCompositionProps> = ({
  props,
}) => {
  const storyboard = VideoStoryboardSchema.parse(props.storyboard);
  const fps = storyboard.style.fps || 30;
  const { width, height } = getDimensionsForAspectRatio(storyboard.style.aspectRatio);
  const { totalDurationFrames } = resolveStoryboardTimeline(storyboard);

  return {
    durationInFrames: totalDurationFrames,
    fps,
    width,
    height,
    props,
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="VideoEngine-Landscape"
        component={VideoEngineComposition}
        durationInFrames={465}
        fps={30}
        width={1920}
        height={1080}
        schema={CompositionPropsSchema}
        defaultProps={{ storyboard: defaultLandscapeStoryboard }}
        calculateMetadata={calculateVideoMetadata}
      />

      <Composition
        id="VideoEngine-Portrait"
        component={VideoEngineComposition}
        durationInFrames={465}
        fps={30}
        width={1080}
        height={1920}
        schema={CompositionPropsSchema}
        defaultProps={{ storyboard: defaultPortraitStoryboard }}
        calculateMetadata={calculateVideoMetadata}
      />

      <Composition
        id="VideoEngine-Square"
        component={VideoEngineComposition}
        durationInFrames={465}
        fps={30}
        width={1080}
        height={1080}
        schema={CompositionPropsSchema}
        defaultProps={{ storyboard: defaultSquareStoryboard }}
        calculateMetadata={calculateVideoMetadata}
      />
    </>
  );
};
