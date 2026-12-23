import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { VideoStoryboard } from '../src/types/storyboard';

function usage(): never {
  console.error(
    [
      'Usage: npm run render:project -- <project-id> [options]',
      '',
      'Options:',
      '  --out <path>           Output MP4 path (default: out/<project-id>.mp4)',
      '  --still <frame>        Render a single PNG still at <frame> instead of full video',
      '  --codec <codec>        h264 | h265 | vp8 | vp9 | prores (default: h264)',
      '  --concurrency <n>      Render concurrency override',
      '',
      'Example:',
      '  npm run render:project -- demo-explainer',
    ].join('\n'),
  );
  process.exit(1);
}

function getCompositionId(aspectRatio: string): string {
  switch (aspectRatio) {
    case '9:16':
      return 'VideoEngine-Portrait';
    case '1:1':
      return 'VideoEngine-Square';
    case '16:9':
    default:
      return 'VideoEngine-Landscape';
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    usage();
  }

  const projectId = args[0];
  let outPath = '';
  let stillFrame: string | null = null;
  let codec = 'h264';
  let concurrency = '';

  for (let i = 1; i < args.length; i++) {
    const flag = args[i];
    if (flag === '--out' && args[i + 1]) {
      outPath = args[++i];
    } else if (flag === '--still' && args[i + 1]) {
      stillFrame = args[++i];
    } else if (flag === '--codec' && args[i + 1]) {
      codec = args[++i];
    } else if (flag === '--concurrency' && args[i + 1]) {
      concurrency = args[++i];
    }
  }

  const projectDir = path.resolve(process.cwd(), 'projects', projectId);
  const storyboardPath = path.join(projectDir, 'storyboard.json');
  if (!fs.existsSync(storyboardPath)) {
    throw new Error(`Storyboard not found: ${storyboardPath}`);
  }

  const storyboard = JSON.parse(fs.readFileSync(storyboardPath, 'utf8')) as VideoStoryboard;

  // Merge sibling style-profile.json or transcript.json if present and newer/external
  const externalStylePath = path.join(projectDir, 'style-profile.json');
  if (!storyboard.style && fs.existsSync(externalStylePath)) {
    storyboard.style = JSON.parse(fs.readFileSync(externalStylePath, 'utf8'));
  }

  const externalTranscriptPath = path.join(projectDir, 'transcript.json');
  if (!storyboard.transcript && fs.existsSync(externalTranscriptPath)) {
    storyboard.transcript = JSON.parse(fs.readFileSync(externalTranscriptPath, 'utf8'));
  }

  const outDir = path.resolve(process.cwd(), 'out');
  fs.mkdirSync(outDir, { recursive: true });

  const resolvedPropsPath = path.join(outDir, `.props-${projectId}.json`);
  fs.writeFileSync(resolvedPropsPath, JSON.stringify({ storyboard }, null, 2), 'utf8');

  const compositionId = getCompositionId(storyboard.style.aspectRatio);
  const targetOut = outPath
    ? path.resolve(outPath)
    : path.join(outDir, stillFrame !== null ? `${projectId}-frame-${stillFrame}.png` : `${projectId}.mp4`);

  const localBin = path.resolve(
    process.cwd(),
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'remotion.cmd' : 'remotion',
  );
  const bin = fs.existsSync(localBin) ? localBin : 'npx';

  const cmdArgs = bin === 'npx' ? ['remotion'] : [];
  if (stillFrame !== null) {
    cmdArgs.push('still', 'src/index.ts', compositionId, targetOut, '--frame', stillFrame, '--props', resolvedPropsPath);
  } else {
    cmdArgs.push(
      'render',
      'src/index.ts',
      compositionId,
      targetOut,
      '--codec',
      codec,
      '--props',
      resolvedPropsPath,
    );
    if (concurrency) {
      cmdArgs.push('--concurrency', concurrency);
    }
  }

  console.log(`Rendering project "${projectId}" (${compositionId}) -> ${path.relative(process.cwd(), targetOut)}`);
  const result = spawnSync(bin, cmdArgs, { stdio: 'inherit' });

  // Clean up temporary resolved props file
  try {
    fs.unlinkSync(resolvedPropsPath);
  } catch {
    // ignore
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  console.log(`\nRender complete: ${path.relative(process.cwd(), targetOut)}`);
}

main();
