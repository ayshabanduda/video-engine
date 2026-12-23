import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { TranscriptData, TranscriptSegment, WordCaption } from '../src/types/audio';
import {
  buildSpeechSegmentsFromSilences,
  detectSilences,
  distributeWordsAcrossRange,
  extractWaveformPeaks,
  parseSubtitleFile,
  probeMedia,
} from './lib/media-tools';

function usage(): never {
  console.error(
    [
      'Usage: npm run sync:audio -- <audio-file> --project <project-id> [options]',
      '',
      'Options:',
      '  --project <id>         Target project folder under projects/<id>/',
      '  --transcript <file>    Import timestamps from .srt, .vtt, or Whisper JSON',
      '  --script <file>        Plain text script (one line/sentence per beat) aligned to detected speech pauses',
      '  --whisper              Attempt local transcription via `npx remotion whisper`',
      '  --noise-db <number>    Silence threshold in dB (default: -32)',
      '  --min-silence <sec>    Minimum pause duration in seconds (default: 0.32)',
      '',
      'Example:',
      '  npm run sync:audio -- public/audio/my-video/voiceover.mp3 --project my-video --script script.txt',
    ].join('\n'),
  );
  process.exit(1);
}

function loadJsonTranscript(filePath: string): { segments: TranscriptSegment[]; words: WordCaption[] } {
  const raw = JSON.parse(fs.readFileSync(path.resolve(filePath), 'utf8'));

  // Format 1: Already our TranscriptData shape
  if (Array.isArray(raw.words) && raw.words.length > 0 && 'startMs' in raw.words[0]) {
    return {
      segments: Array.isArray(raw.segments) ? raw.segments : [],
      words: raw.words,
    };
  }

  // Format 2: @remotion/captions Caption[] array
  if (Array.isArray(raw) && raw.length > 0 && 'startMs' in raw[0]) {
    const words: WordCaption[] = raw.map((item: WordCaption) => ({
      text: item.text,
      startMs: item.startMs,
      endMs: item.endMs,
      timestampMs: item.timestampMs ?? Math.round((item.startMs + item.endMs) / 2),
      confidence: item.confidence ?? 1,
    }));
    const fullText = words.map((w) => w.text).join('').trim();
    const segments: TranscriptSegment[] =
      words.length > 0
        ? [
            {
              id: 'seg-1',
              text: fullText,
              startMs: words[0].startMs,
              endMs: words[words.length - 1].endMs,
              emphasisWords: [],
            },
          ]
        : [];
    return { segments, words };
  }

  // Format 3: OpenAI / Whisper verbose_json (seconds-based segments/words)
  if (Array.isArray(raw.segments)) {
    const segments: TranscriptSegment[] = raw.segments.map(
      (s: { text?: string; start?: number; end?: number }, idx: number) => ({
        id: `seg-${idx + 1}`,
        text: (s.text ?? '').trim(),
        startMs: Math.round((s.start ?? 0) * 1000),
        endMs: Math.round((s.end ?? 0) * 1000),
        emphasisWords: [],
      }),
    );
    const words: WordCaption[] = Array.isArray(raw.words)
      ? raw.words.map((w: { word?: string; text?: string; start?: number; end?: number }, idx: number) => {
          const token = (w.word ?? w.text ?? '').trim();
          const startMs = Math.round((w.start ?? 0) * 1000);
          const endMs = Math.round((w.end ?? 0) * 1000);
          return {
            text: idx === 0 ? token : ` ${token}`,
            startMs,
            endMs,
            timestampMs: Math.round((startMs + endMs) / 2),
            confidence: 0.95,
          };
        })
      : segments.flatMap((seg, idx) =>
          distributeWordsAcrossRange(seg.text, seg.startMs, seg.endMs, idx > 0),
        );

    return { segments, words };
  }

  throw new Error(`Unsupported JSON transcript format in ${filePath}`);
}

function alignPlainScriptToSpeechRanges(
  scriptText: string,
  speechRanges: Array<{ startMs: number; endMs: number }>,
  durationMs: number,
): { segments: TranscriptSegment[]; words: WordCaption[] } {
  const lines = scriptText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { segments: [], words: [] };
  }

  // If speech ranges count matches script lines closely, map 1-to-1; otherwise distribute by character weight across active speech
  const segments: TranscriptSegment[] = [];
  const words: WordCaption[] = [];

  if (speechRanges.length === lines.length) {
    lines.forEach((line, idx) => {
      const range = speechRanges[idx];
      segments.push({
        id: `seg-${idx + 1}`,
        text: line,
        startMs: range.startMs,
        endMs: range.endMs,
        emphasisWords: [],
      });
      words.push(...distributeWordsAcrossRange(line, range.startMs, range.endMs, idx > 0));
    });
    return { segments, words };
  }

  const totalStart = speechRanges[0]?.startMs ?? 0;
  const totalEnd = speechRanges[speechRanges.length - 1]?.endMs ?? durationMs;
  const activeSpan = Math.max(500, totalEnd - totalStart);
  const weights = lines.map((l) => Math.max(4, l.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cursor = totalStart;
  lines.forEach((line, idx) => {
    const span = (weights[idx] / totalWeight) * activeSpan;
    const startMs = Math.round(cursor);
    const endMs = idx === lines.length - 1 ? totalEnd : Math.round(cursor + span);
    cursor += span;

    segments.push({
      id: `seg-${idx + 1}`,
      text: line,
      startMs,
      endMs,
      emphasisWords: [],
    });
    words.push(...distributeWordsAcrossRange(line, startMs, endMs, idx > 0));
  });

  return { segments, words };
}

function tryRemotionWhisper(audioPath: string, outJsonPath: string): boolean {
  console.log('Attempting transcription via `npx remotion whisper`...');
  const res = spawnSync(
    'npx',
    ['remotion', 'whisper', 'transcribe', audioPath, '--output', outJsonPath],
    { stdio: 'inherit' },
  );
  return res.status === 0 && fs.existsSync(outJsonPath);
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    usage();
  }

  const audioArg = args[0];
  let projectId = '';
  let transcriptFile = '';
  let scriptFile = '';
  let useWhisper = false;
  let noiseDb = -32;
  let minSilenceSec = 0.32;

  for (let i = 1; i < args.length; i++) {
    const flag = args[i];
    if (flag === '--project' && args[i + 1]) {
      projectId = args[++i];
    } else if (flag === '--transcript' && args[i + 1]) {
      transcriptFile = args[++i];
    } else if (flag === '--script' && args[i + 1]) {
      scriptFile = args[++i];
    } else if (flag === '--whisper') {
      useWhisper = true;
    } else if (flag === '--noise-db' && args[i + 1]) {
      noiseDb = Number(args[++i]) || -32;
    } else if (flag === '--min-silence' && args[i + 1]) {
      minSilenceSec = Number(args[++i]) || 0.32;
    }
  }

  const absAudioPath = path.resolve(audioArg);
  if (!fs.existsSync(absAudioPath)) {
    throw new Error(`Audio file not found: ${absAudioPath}`);
  }

  if (!projectId) {
    projectId = path.basename(path.dirname(absAudioPath));
    if (projectId === 'audio' || projectId === 'voiceovers' || !projectId) {
      projectId = path.basename(absAudioPath, path.extname(absAudioPath));
    }
  }

  const projectDir = path.resolve(process.cwd(), 'projects', projectId);
  fs.mkdirSync(projectDir, { recursive: true });

  // Ensure audio is available inside public/audio/<projectId>/ for Remotion staticFile()
  const publicAudioDir = path.resolve(process.cwd(), 'public', 'audio', projectId);
  fs.mkdirSync(publicAudioDir, { recursive: true });
  const targetAudioFile = path.join(publicAudioDir, path.basename(absAudioPath));
  if (path.resolve(targetAudioFile) !== absAudioPath) {
    fs.copyFileSync(absAudioPath, targetAudioFile);
    console.log(`Copied voiceover into ${path.relative(process.cwd(), targetAudioFile)}`);
  }
  const voiceoverPublicRel = `audio/${projectId}/${path.basename(absAudioPath)}`.replace(/\\/g, '/');

  console.log(`Probing voiceover: ${absAudioPath}`);
  const probe = probeMedia(absAudioPath);
  if (probe.durationMs <= 0) {
    throw new Error('Could not determine audio duration.');
  }

  console.log(`Duration: ${(probe.durationMs / 1000).toFixed(2)}s (${probe.durationMs}ms)`);
  console.log('Extracting normalized waveform peaks...');
  const waveformPeaks = extractWaveformPeaks(absAudioPath, 240);

  console.log(`Detecting pauses/speech segments (noise=${noiseDb}dB, minSilence=${minSilenceSec}s)...`);
  const silences = detectSilences(absAudioPath, noiseDb, minSilenceSec);
  const speechRanges = buildSpeechSegmentsFromSilences(probe.durationSec, silences);

  let segments: TranscriptSegment[] = [];
  let words: WordCaption[] = [];

  if (transcriptFile) {
    const ext = path.extname(transcriptFile).toLowerCase();
    if (ext === '.srt' || ext === '.vtt') {
      ({ segments, words } = parseSubtitleFile(transcriptFile));
    } else if (ext === '.json') {
      ({ segments, words } = loadJsonTranscript(transcriptFile));
    } else {
      throw new Error(`Unsupported transcript file extension: ${ext}`);
    }
  } else if (useWhisper) {
    const whisperOut = path.join(projectDir, 'whisper-raw.json');
    if (tryRemotionWhisper(absAudioPath, whisperOut)) {
      ({ segments, words } = loadJsonTranscript(whisperOut));
    } else {
      console.warn('Whisper transcription unavailable; falling back to silence-based segments.');
    }
  }

  if (segments.length === 0 && scriptFile) {
    const scriptText = fs.readFileSync(path.resolve(scriptFile), 'utf8');
    ({ segments, words } = alignPlainScriptToSpeechRanges(scriptText, speechRanges, probe.durationMs));
  }

  if (segments.length === 0) {
    segments = speechRanges.map((r, idx) => ({
      id: `seg-${idx + 1}`,
      text: `Voiceover beat ${idx + 1}`,
      startMs: r.startMs,
      endMs: r.endMs,
      emphasisWords: [],
    }));
  }

  const transcript: TranscriptData = {
    language: 'en',
    durationMs: probe.durationMs,
    sourceAudio: voiceoverPublicRel,
    segments,
    words,
    waveformPeaks,
  };

  const transcriptPath = path.join(projectDir, 'transcript.json');
  fs.writeFileSync(transcriptPath, `${JSON.stringify(transcript, null, 2)}\n`, 'utf8');

  // If storyboard.json exists, sync its voiceoverSrc & transcript automatically
  const storyboardPath = path.join(projectDir, 'storyboard.json');
  if (fs.existsSync(storyboardPath)) {
    const storyboard = JSON.parse(fs.readFileSync(storyboardPath, 'utf8'));
    storyboard.audio = {
      ...(storyboard.audio ?? {}),
      voiceoverSrc: voiceoverPublicRel,
    };
    storyboard.transcript = transcript;
    storyboard.defaultDurationSec = Math.ceil((probe.durationMs / 1000) * 10) / 10;
    fs.writeFileSync(storyboardPath, `${JSON.stringify(storyboard, null, 2)}\n`, 'utf8');
    console.log(`Updated storyboard audio & transcript in ${path.relative(process.cwd(), storyboardPath)}`);
  }

  console.log('\nVoiceover sync complete:');
  console.log(`  Transcript: ${path.relative(process.cwd(), transcriptPath)}`);
  console.log(`  Segments:   ${segments.length}`);
  console.log(`  Words:      ${words.length}`);
  console.log(`  Peaks:      ${waveformPeaks.length} buckets`);
  console.log(`  Audio path: public/${voiceoverPublicRel}`);
}

main();
