import fs from 'node:fs';
import path from 'node:path';
import type { StyleProfile } from '../src/types/style';
import {
  detectSilences,
  extractDominantColorsFromVideo,
  probeMedia,
  runFfmpeg,
  slugify,
} from './lib/media-tools';

function usage(): never {
  console.error(
    [
      'Usage: npm run analyze:ref -- <path-to-reference-video> [style-name] [--frames <count>]',
      '',
      'Example:',
      '  npm run analyze:ref -- references/videos/sample-ref.mp4 my-brand-style --frames 8',
    ].join('\n'),
  );
  process.exit(1);
}

function inferAspectRatio(width?: number, height?: number): '16:9' | '9:16' | '1:1' {
  if (!width || !height) return '16:9';
  const ratio = width / height;
  if (ratio > 1.25) return '16:9';
  if (ratio < 0.85) return '9:16';
  return '1:1';
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    usage();
  }

  const videoArg = args[0];
  let styleName = '';
  let frameCount = 8;

  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--frames' && args[i + 1]) {
      frameCount = Math.max(3, Math.min(24, Number(args[i + 1]) || 8));
      i++;
    } else if (!args[i].startsWith('--') && !styleName) {
      styleName = args[i];
    }
  }

  const videoPath = path.resolve(videoArg);
  if (!fs.existsSync(videoPath)) {
    throw new Error(`Reference video not found: ${videoPath}`);
  }

  const styleId = slugify(styleName || path.basename(videoPath, path.extname(videoPath)));
  const outDir = path.resolve(process.cwd(), 'references', 'styles', styleId);
  const framesDir = path.join(outDir, 'frames');
  fs.mkdirSync(framesDir, { recursive: true });

  console.log(`Analyzing reference video: ${videoPath}`);
  const probe = probeMedia(videoPath);
  const aspectRatio = inferAspectRatio(probe.width, probe.height);
  const fps = probe.fps && probe.fps >= 45 ? 60 : probe.fps && probe.fps <= 26 ? 24 : 30;

  // Compute evenly distributed timestamps across the video (avoiding very first/last black frames)
  const duration = Math.max(probe.durationSec, 1);
  const timestamps: number[] = [];
  for (let i = 0; i < frameCount; i++) {
    const fraction = (i + 0.5) / frameCount;
    timestamps.push(Math.max(0.05, Math.min(duration - 0.05, duration * fraction)));
  }

  console.log(`Extracting ${timestamps.length} keyframes to ${path.relative(process.cwd(), framesDir)}...`);
  const frameFiles: string[] = [];
  timestamps.forEach((ts, idx) => {
    const outFile = path.join(framesDir, `frame-${String(idx + 1).padStart(2, '0')}.png`);
    runFfmpeg([
      '-y',
      '-v',
      'error',
      '-ss',
      ts.toFixed(3),
      '-i',
      videoPath,
      '-frames:v',
      '1',
      '-vf',
      'scale=720:-2',
      outFile,
    ]);
    frameFiles.push(path.relative(process.cwd(), outFile));
  });

  console.log('Sampling dominant color palette...');
  const colors = extractDominantColorsFromVideo(videoPath, timestamps);

  let estimatedCutIntervalSec = 3.2;
  if (probe.hasAudio) {
    const silences = detectSilences(videoPath, -34, 0.25);
    if (silences.length > 0) {
      estimatedCutIntervalSec = Math.round((duration / (silences.length + 1)) * 10) / 10;
    }
  }

  const pace: StyleProfile['motion']['pace'] =
    estimatedCutIntervalSec <= 2.2
      ? 'energetic'
      : estimatedCutIntervalSec <= 3.8
        ? 'snappy'
        : estimatedCutIntervalSec <= 6
          ? 'balanced'
          : 'calm';

  const springByPace = {
    energetic: { damping: 12, stiffness: 210, mass: 0.8 },
    snappy: { damping: 14, stiffness: 150, mass: 0.95 },
    balanced: { damping: 18, stiffness: 115, mass: 1.05 },
    calm: { damping: 24, stiffness: 85, mass: 1.2 },
  }[pace];

  const profile: StyleProfile = {
    id: styleId,
    name: styleId
      .split('-')
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(' '),
    description: `Extracted style profile from ${path.basename(videoPath)} (${aspectRatio}, ${fps}fps, ${colors.isDarkTheme ? 'dark' : 'light'} palette).`,
    aspectRatio,
    fps,
    palette: {
      background: colors.backgroundHex,
      backgroundSecondary: colors.secondaryBgHex,
      surface: colors.surfaceHex,
      text: colors.isDarkTheme ? '#F8FAFC' : '#0F172A',
      textMuted: colors.isDarkTheme ? '#94A3B8' : '#475569',
      primary: colors.primaryHex,
      secondary: colors.secondaryHex,
      accent: colors.accentHex,
      border: colors.isDarkTheme ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.12)',
    },
    typography: {
      headingFont: colors.isDarkTheme ? 'Space Grotesk' : 'Plus Jakarta Sans',
      bodyFont: 'Inter',
      monoFont: 'JetBrains Mono',
      headingWeight: 700,
      letterSpacing: '-0.03em',
    },
    motion: {
      pace,
      spring: springByPace,
      defaultEntrance: pace === 'energetic' ? 'pop' : 'slide-up',
      defaultTransition: pace === 'calm' ? 'fade' : 'slide-left',
      transitionDurationFrames: pace === 'energetic' ? 10 : 14,
      staggerFrames: pace === 'energetic' ? 4 : 6,
      ambientMotion: true,
      motionBlur: pace === 'energetic',
    },
    background: {
      kind: colors.isDarkTheme ? 'gradient-mesh' : 'dot-grid',
      showFloatingShapes: true,
      vignetteOpacity: colors.isDarkTheme ? 0.35 : 0.08,
      gridOpacity: colors.isDarkTheme ? 0.14 : 0.18,
    },
    captions: {
      enabled: true,
      position: aspectRatio === '9:16' ? 'center' : 'bottom',
      style: pace === 'energetic' ? 'bold-pop' : 'karaoke-pill',
      maxWordsPerLine: aspectRatio === '9:16' ? 3 : 5,
      fontSize: aspectRatio === '9:16' ? 54 : 44,
      highlightColor: colors.primaryHex,
    },
    showAudioVisualizer: true,
    borderRadius: 24,
    referenceMeta: {
      sourceVideo: path.relative(process.cwd(), videoPath),
      analyzedAt: new Date().toISOString(),
      detectedFps: probe.fps,
      detectedWidth: probe.width,
      detectedHeight: probe.height,
      detectedDurationSec: Math.round(probe.durationSec * 100) / 100,
      estimatedCutIntervalSec,
      keyframesDir: path.relative(process.cwd(), framesDir),
      notes: [
        `Theme polarity detected: ${colors.isDarkTheme ? 'Dark' : 'Light'}`,
        `Top sampled colors: ${colors.sampledHexes.join(', ')}`,
        'Inspect the extracted keyframes in frames/ to fine-tune typography, layout motifs, or custom animations.',
      ],
    },
  };

  const profilePath = path.join(outDir, 'style-profile.json');
  fs.writeFileSync(profilePath, `${JSON.stringify(profile, null, 2)}\n`, 'utf8');

  const reportPath = path.join(outDir, 'analysis-report.md');
  const report = [
    `# Reference Style Analysis: ${profile.name}`,
    '',
    `- **Source Video:** \`${profile.referenceMeta?.sourceVideo}\``,
    `- **Dimensions:** ${probe.width ?? '?'}x${probe.height ?? '?'} (${aspectRatio})`,
    `- **Detected FPS:** ${probe.fps ?? '?'} → target \`${fps} fps\``,
    `- **Duration:** ${probe.durationSec.toFixed(2)}s`,
    `- **Estimated Pacing:** \`${pace}\` (~${estimatedCutIntervalSec}s cadence)`,
    `- **Theme Polarity:** ${colors.isDarkTheme ? 'Dark' : 'Light'}`,
    '',
    '## Extracted Palette',
    '',
    `- Background: \`${profile.palette.background}\``,
    `- Surface: \`${profile.palette.surface}\``,
    `- Primary: \`${profile.palette.primary}\``,
    `- Secondary: \`${profile.palette.secondary}\``,
    `- Accent: \`${profile.palette.accent}\``,
    `- All sampled swatches: ${colors.sampledHexes.map((h) => `\`${h}\``).join(', ')}`,
    '',
    '## Keyframes',
    '',
    ...frameFiles.map((f, i) => `- Frame ${i + 1} (${timestamps[i].toFixed(2)}s): \`${f}\``),
    '',
    '## Next Step',
    '',
    `Create a new project using this extracted style:`,
    '```bash',
    `npm run new:project -- my-video --style ${styleId}`,
    '```',
  ].join('\n');

  fs.writeFileSync(reportPath, `${report}\n`, 'utf8');

  console.log(`\nDone! Generated style profile:`);
  console.log(`  Profile: ${path.relative(process.cwd(), profilePath)}`);
  console.log(`  Report:  ${path.relative(process.cwd(), reportPath)}`);
  console.log(`  Frames:  ${frameFiles.length} PNGs in ${path.relative(process.cwd(), framesDir)}`);
}

main();
