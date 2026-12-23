import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getStylePreset } from '../src/styles/presets';
import type { VideoStoryboard } from '../src/types/storyboard';
import type { StyleProfile } from '../src/types/style';
import { slugify } from './lib/media-tools';

function usage(): never {
  console.error(
    [
      'Usage: npm run new:project -- <project-name> [options]',
      '',
      'Options:',
      '  --style <id>          Built-in preset (kinetic-explainer | neon-tech | minimal-editorial | shorts-pop)',
      '                        OR an extracted reference style folder name under references/styles/<id>/',
      '  --audio <file>        Optional voiceover audio file to copy and sync immediately',
      '  --script <file>       Optional plain-text script file to align with the voiceover',
      '  --transcript <file>   Optional .srt / .vtt / .json transcript to import',
      '',
      'Example:',
      '  npm run new:project -- product-launch --style neon-tech --audio my-voiceover.mp3',
    ].join('\n'),
  );
  process.exit(1);
}

function loadStyleProfile(styleId: string): StyleProfile {
  const refProfilePath = path.resolve(
    process.cwd(),
    'references',
    'styles',
    styleId,
    'style-profile.json',
  );
  if (fs.existsSync(refProfilePath)) {
    console.log(`Loaded extracted reference style: ${path.relative(process.cwd(), refProfilePath)}`);
    return JSON.parse(fs.readFileSync(refProfilePath, 'utf8')) as StyleProfile;
  }
  const preset = getStylePreset(styleId);
  console.log(`Using built-in style preset: ${preset.id}`);
  return preset;
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    usage();
  }

  const rawName = args[0];
  let styleId = 'kinetic-explainer';
  let audioFile = '';
  let scriptFile = '';
  let transcriptFile = '';

  for (let i = 1; i < args.length; i++) {
    const flag = args[i];
    if (flag === '--style' && args[i + 1]) {
      styleId = args[++i];
    } else if (flag === '--audio' && args[i + 1]) {
      audioFile = args[++i];
    } else if (flag === '--script' && args[i + 1]) {
      scriptFile = args[++i];
    } else if (flag === '--transcript' && args[i + 1]) {
      transcriptFile = args[++i];
    }
  }

  const projectId = slugify(rawName);
  const projectDir = path.resolve(process.cwd(), 'projects', projectId);
  const publicAudioDir = path.resolve(process.cwd(), 'public', 'audio', projectId);

  fs.mkdirSync(projectDir, { recursive: true });
  fs.mkdirSync(publicAudioDir, { recursive: true });

  const style = loadStyleProfile(styleId);
  const prettyTitle = projectId
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  const storyboard: VideoStoryboard = {
    projectId,
    title: prettyTitle,
    description: `Animated video project styled with ${style.name}`,
    defaultDurationSec: 12,
    style,
    audio: {
      voiceoverVolume: 1,
      voiceoverStartOffsetMs: 0,
      bgmVolume: 0.14,
      bgmFadeInSec: 1.2,
      bgmFadeOutSec: 2,
      duckBgmDuringVoiceover: true,
    },
    scenes: [
      {
        id: 'scene-1-intro',
        type: 'title',
        eyebrow: 'INTRO',
        headline: prettyTitle,
        highlightWord: prettyTitle.split(' ')[0],
        subtitle: 'Drop your voiceover and update scenes in storyboard.json',
        icon: 'sparkles',
        weight: 1,
      },
      {
        id: 'scene-2-points',
        type: 'bullets',
        eyebrow: 'KEY IDEAS',
        headline: 'Synced to Every Beat',
        items: [
          { title: 'Reference-Guided Style', description: 'Matches your palette and motion feel', icon: 'palette' },
          { title: 'Voiceover-Synced Cuts', description: 'Zero drift across transitions and captions', icon: 'audio-waveform' },
          { title: 'Crisp Vector Animations', description: 'Powered by Remotion springs and SVG paths', icon: 'zap' },
        ],
        weight: 1.5,
      },
      {
        id: 'scene-3-outro',
        type: 'outro',
        eyebrow: 'READY TO RENDER',
        headline: 'Build Your Story',
        ctaText: 'Render with npm run render:project',
        weight: 1,
      },
    ],
  };

  const storyboardPath = path.join(projectDir, 'storyboard.json');
  fs.writeFileSync(storyboardPath, `${JSON.stringify(storyboard, null, 2)}\n`, 'utf8');

  const stylePath = path.join(projectDir, 'style-profile.json');
  fs.writeFileSync(stylePath, `${JSON.stringify(style, null, 2)}\n`, 'utf8');

  console.log(`\nCreated project: ${path.relative(process.cwd(), projectDir)}`);
  console.log(`  Storyboard: ${path.relative(process.cwd(), storyboardPath)}`);
  console.log(`  Audio dir:  ${path.relative(process.cwd(), publicAudioDir)}`);

  if (audioFile) {
    const syncArgs = ['tsx', 'scripts/sync-voiceover.ts', audioFile, '--project', projectId];
    if (scriptFile) syncArgs.push('--script', scriptFile);
    if (transcriptFile) syncArgs.push('--transcript', transcriptFile);
    const res = spawnSync('npx', syncArgs, { stdio: 'inherit' });
    if (res.status !== 0) {
      process.exit(res.status ?? 1);
    }
  } else {
    console.log('\nNext steps:');
    console.log(`  1. Put your voiceover in public/audio/${projectId}/voiceover.mp3`);
    console.log(`  2. Sync it: npm run sync:audio -- public/audio/${projectId}/voiceover.mp3 --project ${projectId}`);
    console.log(`  3. Preview: npm run studio`);
    console.log(`  4. Render:  npm run render:project -- ${projectId}`);
  }
}

main();
