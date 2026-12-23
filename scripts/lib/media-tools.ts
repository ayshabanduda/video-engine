import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { TranscriptSegment, WordCaption } from '../../src/types/audio';

export interface MediaProbeInfo {
  durationSec: number;
  durationMs: number;
  width?: number;
  height?: number;
  fps?: number;
  hasAudio: boolean;
  hasVideo: boolean;
  audioSampleRate?: number;
  codecVideo?: string;
  codecAudio?: string;
}

export interface SilenceInterval {
  startSec: number;
  endSec: number;
  durationSec: number;
}

function getRemotionBin(): string {
  const localBin = path.resolve(
    process.cwd(),
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'remotion.cmd' : 'remotion',
  );
  return fs.existsSync(localBin) ? localBin : 'npx';
}

function runMediaTool(
  tool: 'ffmpeg' | 'ffprobe',
  args: string[],
  options?: { encoding?: 'utf8' | 'buffer'; allowNonZero?: boolean },
): { stdout: string | Buffer; stderr: string; status: number } {
  const remotionBin = getRemotionBin();
  const isNpx = remotionBin === 'npx';
  const cmdArgs = isNpx ? ['remotion', tool, ...args] : [tool, ...args];

  const result = spawnSync(remotionBin, cmdArgs, {
    encoding: options?.encoding === 'buffer' ? undefined : 'utf8',
    maxBuffer: 1024 * 1024 * 64,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const status = result.status ?? 1;
  const stderr =
    typeof result.stderr === 'string'
      ? result.stderr
      : result.stderr
        ? result.stderr.toString('utf8')
        : '';

  if (status !== 0 && !options?.allowNonZero) {
    throw new Error(`${tool} exited with code ${status}:\n${stderr.slice(-1200)}`);
  }

  return {
    stdout: result.stdout ?? (options?.encoding === 'buffer' ? Buffer.alloc(0) : ''),
    stderr,
    status,
  };
}

export function runFfmpeg(args: string[], allowNonZero = false) {
  return runMediaTool('ffmpeg', args, { encoding: 'utf8', allowNonZero });
}

export function runFfmpegBuffer(args: string[]) {
  return runMediaTool('ffmpeg', args, { encoding: 'buffer' });
}

export function probeMedia(filePath: string): MediaProbeInfo {
  const absPath = path.resolve(filePath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Media file not found: ${absPath}`);
  }

  const { stdout } = runMediaTool('ffprobe', [
    '-v',
    'error',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    absPath,
  ]);

  const parsed = JSON.parse(String(stdout)) as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      avg_frame_rate?: string;
      r_frame_rate?: string;
      sample_rate?: string;
      duration?: string;
    }>;
  };

  const streams = parsed.streams ?? [];
  const videoStream = streams.find((s) => s.codec_type === 'video');
  const audioStream = streams.find((s) => s.codec_type === 'audio');

  const rawDuration =
    Number(parsed.format?.duration) ||
    Number(audioStream?.duration) ||
    Number(videoStream?.duration) ||
    0;

  let fps: number | undefined;
  const rawRate = videoStream?.avg_frame_rate || videoStream?.r_frame_rate;
  if (rawRate && rawRate.includes('/')) {
    const [num, den] = rawRate.split('/').map(Number);
    if (num > 0 && den > 0) {
      fps = Math.round((num / den) * 100) / 100;
    }
  }

  return {
    durationSec: rawDuration,
    durationMs: Math.round(rawDuration * 1000),
    width: videoStream?.width,
    height: videoStream?.height,
    fps,
    hasAudio: Boolean(audioStream),
    hasVideo: Boolean(videoStream),
    audioSampleRate: audioStream?.sample_rate ? Number(audioStream.sample_rate) : undefined,
    codecVideo: videoStream?.codec_name,
    codecAudio: audioStream?.codec_name,
  };
}

export function detectSilences(
  audioPath: string,
  noiseDb = -32,
  minSilenceSec = 0.32,
): SilenceInterval[] {
  const { stderr } = runFfmpeg(
    [
      '-i',
      path.resolve(audioPath),
      '-af',
      `silencedetect=noise=${noiseDb}dB:d=${minSilenceSec}`,
      '-f',
      'null',
      '-',
    ],
    true,
  );

  const silences: SilenceInterval[] = [];
  let currentStart: number | null = null;

  for (const line of stderr.split(/\r?\n/)) {
    const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
    if (startMatch) {
      currentStart = Number(startMatch[1]);
      continue;
    }
    const endMatch = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (endMatch) {
      const endSec = Number(endMatch[1]);
      const durationSec = Number(endMatch[2]);
      const startSec = currentStart ?? Math.max(0, endSec - durationSec);
      silences.push({ startSec, endSec, durationSec });
      currentStart = null;
    }
  }

  return silences;
}

export function buildSpeechSegmentsFromSilences(
  durationSec: number,
  silences: SilenceInterval[],
  minSegmentSec = 0.35,
): Array<{ startMs: number; endMs: number }> {
  const segments: Array<{ startMs: number; endMs: number }> = [];
  let cursor = 0;

  for (const silence of silences) {
    if (silence.startSec - cursor >= minSegmentSec) {
      segments.push({
        startMs: Math.round(cursor * 1000),
        endMs: Math.round(silence.startSec * 1000),
      });
    }
    cursor = Math.max(cursor, silence.endSec);
  }

  if (durationSec - cursor >= minSegmentSec) {
    segments.push({
      startMs: Math.round(cursor * 1000),
      endMs: Math.round(durationSec * 1000),
    });
  }

  if (segments.length === 0 && durationSec > 0) {
    segments.push({ startMs: 0, endMs: Math.round(durationSec * 1000) });
  }

  return segments;
}

function extractWavPcmData(wavBuffer: Buffer): Buffer {
  // Locate the "data" subchunk in a standard RIFF WAVE stream
  let offset = 12;
  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      const start = offset + 8;
      const end = chunkSize === 0xffffffff ? wavBuffer.length : Math.min(wavBuffer.length, start + chunkSize);
      return wavBuffer.subarray(start, end);
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return wavBuffer.subarray(44);
}

export function extractWaveformPeaks(audioPath: string, bucketCount = 240): number[] {
  const { stdout } = runFfmpegBuffer([
    '-v',
    'error',
    '-i',
    path.resolve(audioPath),
    '-ac',
    '1',
    '-ar',
    '8000',
    '-c:a',
    'pcm_s16le',
    '-f',
    'wav',
    'pipe:1',
  ]);

  const wav = Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
  const pcm = extractWavPcmData(wav);
  const sampleCount = Math.floor(pcm.length / 2);
  if (sampleCount === 0) {
    return Array.from({ length: bucketCount }, () => 0);
  }

  const samplesPerBucket = Math.max(1, Math.floor(sampleCount / bucketCount));
  const rawPeaks: number[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const start = i * samplesPerBucket;
    const end = Math.min(sampleCount, start + samplesPerBucket);
    let sumSq = 0;
    let count = 0;
    for (let s = start; s < end; s++) {
      const sample = pcm.readInt16LE(s * 2) / 32768;
      sumSq += sample * sample;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    rawPeaks.push(rms);
  }

  const maxPeak = Math.max(...rawPeaks, 0.0001);
  return rawPeaks.map((v) => Math.round(Math.min(1, v / maxPeak) * 1000) / 1000);
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function luminance({ r, g, b }: RGB): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export function saturation({ r, g, b }: RGB): number {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  return max === 0 ? 0 : (max - min) / max;
}

function decodeRgb24FromPng(pngBuf: Buffer): RGB[] {
  if (pngBuf.length < 33 || pngBuf.readUInt32BE(0) !== 0x89504e47) {
    return [];
  }

  let width = 0;
  let height = 0;
  let colorType = 2;
  const idatChunks: Buffer[] = [];

  let offset = 8;
  while (offset + 12 <= pngBuf.length) {
    const length = pngBuf.readUInt32BE(offset);
    const type = pngBuf.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd > pngBuf.length) break;

    if (type === 'IHDR') {
      width = pngBuf.readUInt32BE(dataStart);
      height = pngBuf.readUInt32BE(dataStart + 4);
      colorType = pngBuf[dataStart + 9];
    } else if (type === 'IDAT') {
      idatChunks.push(pngBuf.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4;
  }

  if (width === 0 || height === 0 || idatChunks.length === 0) return [];
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  if (bpp === 0) return [];

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * bpp;
  const recon = Buffer.alloc(height * stride);

  const paeth = (a: number, b: number, c: number) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const rowOut = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowIn + x];
      const a = x >= bpp ? recon[rowOut + x - bpp] : 0;
      const b = y > 0 ? recon[rowOut - stride + x] : 0;
      const c = x >= bpp && y > 0 ? recon[rowOut - stride + x - bpp] : 0;

      let out = val;
      if (filter === 1) out = (val + a) & 0xff;
      else if (filter === 2) out = (val + b) & 0xff;
      else if (filter === 3) out = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) out = (val + paeth(a, b, c)) & 0xff;
      recon[rowOut + x] = out;
    }
  }

  const pixels: RGB[] = [];
  for (let i = 0; i + bpp - 1 < recon.length; i += bpp) {
    pixels.push({ r: recon[i], g: recon[i + 1], b: recon[i + 2] });
  }
  return pixels;
}

export function extractDominantColorsFromVideo(
  videoPath: string,
  timestampsSec: number[],
): {
  isDarkTheme: boolean;
  backgroundHex: string;
  secondaryBgHex: string;
  surfaceHex: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  sampledHexes: string[];
} {
  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();

  for (const ts of timestampsSec) {
    const { stdout } = runFfmpegBuffer([
      '-v',
      'error',
      '-ss',
      ts.toFixed(3),
      '-i',
      path.resolve(videoPath),
      '-frames:v',
      '1',
      '-vf',
      'scale=32:18',
      '-pix_fmt',
      'rgb24',
      '-c:v',
      'png',
      '-f',
      'image2pipe',
      'pipe:1',
    ]);

    const buf = Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
    const pixels = decodeRgb24FromPng(buf);
    for (const { r, g, b } of pixels) {
      // Quantize to 24-step color bins to cluster visually similar hues
      const qr = Math.round(r / 24) * 24;
      const qg = Math.round(g / 24) * 24;
      const qb = Math.round(b / 24) * 24;
      const key = `${qr},${qg},${qb}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.r += r;
        existing.g += g;
        existing.b += b;
        existing.count += 1;
      } else {
        buckets.set(key, { r, g, b, count: 1 });
      }
    }
  }

  const clusters = Array.from(buckets.values())
    .map((c) => ({
      rgb: { r: c.r / c.count, g: c.g / c.count, b: c.b / c.count },
      count: c.count,
    }))
    .sort((a, b) => b.count - a.count);

  const dominant = clusters[0]?.rgb ?? { r: 15, g: 23, b: 42 };
  const isDarkTheme = luminance(dominant) < 0.45;

  const vividClusters = clusters
    .filter((c) => saturation(c.rgb) > 0.4 && luminance(c.rgb) > 0.26 && luminance(c.rgb) < 0.88)
    .sort(
      (a, b) =>
        saturation(b.rgb) * luminance(b.rgb) * Math.log2(b.count + 2) -
        saturation(a.rgb) * luminance(a.rgb) * Math.log2(a.count + 2),
    )
    .slice(0, 6);

  const shiftRgb = (rgb: RGB, delta: number): RGB => ({
    r: Math.max(0, Math.min(255, rgb.r + delta)),
    g: Math.max(0, Math.min(255, rgb.g + delta)),
    b: Math.max(0, Math.min(255, rgb.b + delta)),
  });

  const bgRgb = dominant;
  const secondaryBgRgb = isDarkTheme ? shiftRgb(bgRgb, 14) : shiftRgb(bgRgb, -10);
  const surfaceRgb = isDarkTheme ? shiftRgb(bgRgb, 26) : shiftRgb(bgRgb, -18);

  const primaryRgb = vividClusters[0]?.rgb ?? { r: 99, g: 102, b: 241 };
  const secondaryRgb = vividClusters[1]?.rgb ?? { r: 34, g: 211, b: 238 };
  const accentRgb = vividClusters[2]?.rgb ?? { r: 245, g: 158, b: 11 };

  return {
    isDarkTheme,
    backgroundHex: rgbToHex(bgRgb),
    secondaryBgHex: rgbToHex(secondaryBgRgb),
    surfaceHex: rgbToHex(surfaceRgb),
    primaryHex: rgbToHex(primaryRgb),
    secondaryHex: rgbToHex(secondaryRgb),
    accentHex: rgbToHex(accentRgb),
    sampledHexes: clusters.slice(0, 8).map((c) => rgbToHex(c.rgb)),
  };
}

function parseTimestampToMs(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) {
    const [h, m, s] = parts;
    return Math.round((Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1000);
  }
  if (parts.length === 2) {
    const [m, s] = parts;
    return Math.round((Number(m) * 60 + Number(s)) * 1000);
  }
  return Math.round(Number(clean) * 1000);
}

/**
 * Parses .srt or .vtt files into segments and interpolated word-level captions.
 */
export function parseSubtitleFile(filePath: string): {
  segments: TranscriptSegment[];
  words: WordCaption[];
} {
  const raw = fs.readFileSync(path.resolve(filePath), 'utf8').replace(/\r\n/g, '\n');
  const blocks = raw
    .replace(/^WEBVTT[^\n]*\n+/i, '')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const segments: TranscriptSegment[] = [];
  const words: WordCaption[] = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const timeLineIndex = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIndex === -1) continue;

    const [startRaw, endRaw] = lines[timeLineIndex].split('-->').map((s) => s.trim().split(/\s+/)[0]);
    const startMs = parseTimestampToMs(startRaw);
    const endMs = parseTimestampToMs(endRaw);
    const text = lines
      .slice(timeLineIndex + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (!text || endMs <= startMs) continue;

    const segId = `seg-${segments.length + 1}`;
    segments.push({
      id: segId,
      text,
      startMs,
      endMs,
      emphasisWords: [],
    });

    words.push(...distributeWordsAcrossRange(text, startMs, endMs));
  }

  return { segments, words };
}

/**
 * Distributes words proportionally by character weight across a [startMs, endMs] span.
 * Follows @remotion/captions convention where non-initial words carry a leading space.
 */
export function distributeWordsAcrossRange(
  text: string,
  startMs: number,
  endMs: number,
  leadingSpaceOnFirst = false,
): WordCaption[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const weights = tokens.map((t) => Math.max(2, t.replace(/[^a-zA-Z0-9]/g, '').length));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  const totalDuration = Math.max(50, endMs - startMs);

  let cursor = startMs;
  return tokens.map((token, idx) => {
    const share = (weights[idx] / totalWeight) * totalDuration;
    const wordStart = Math.round(cursor);
    const wordEnd = idx === tokens.length - 1 ? endMs : Math.round(cursor + share);
    cursor += share;

    return {
      text: idx === 0 && !leadingSpaceOnFirst ? token : ` ${token}`,
      startMs: wordStart,
      endMs: Math.max(wordStart + 40, wordEnd),
      timestampMs: Math.round((wordStart + wordEnd) / 2),
      confidence: 0.9,
    };
  });
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled';
}

export function hasCommand(cmd: string): boolean {
  try {
    execFileSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}
