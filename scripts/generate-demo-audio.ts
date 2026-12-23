import fs from 'node:fs';
import path from 'node:path';

/**
 * Synthesizes a clean, pleasant, speech-cadence demo voiceover WAV (15.5s, 44.1kHz, 16-bit mono)
 * with distinct phrasing bursts and natural pauses aligned to the 5 scenes of `demo-explainer`.
 * This lets you verify real audio sync, audio-reactive waveforms, and MP4 audio muxing immediately.
 */

const SAMPLE_RATE = 44100;
const DURATION_SEC = 15.5;
const TOTAL_SAMPLES = Math.floor(SAMPLE_RATE * DURATION_SEC);

interface PhraseBurst {
  startSec: number;
  endSec: number;
  baseFreq: number;
  syllablesPerSec: number;
}

const PHRASES: PhraseBurst[] = [
  // Scene 1: Title (0.2s - 2.9s)
  { startSec: 0.25, endSec: 2.85, baseFreq: 220, syllablesPerSec: 3.8 },
  // Scene 2: Diagram flow (3.25s - 6.7s)
  { startSec: 3.3, endSec: 6.65, baseFreq: 246.94, syllablesPerSec: 4.1 },
  // Scene 3: Bullets (7.05s - 10.6s)
  { startSec: 7.1, endSec: 10.55, baseFreq: 261.63, syllablesPerSec: 4.3 },
  // Scene 4: Stat highlight (10.95s - 13.15s)
  { startSec: 11.0, endSec: 13.1, baseFreq: 293.66, syllablesPerSec: 3.9 },
  // Scene 5: Outro (13.45s - 15.1s)
  { startSec: 13.5, endSec: 15.1, baseFreq: 329.63, syllablesPerSec: 3.4 },
];

function writeWavFile(filePath: string, samples: Int16Array, sampleRate: number) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i++) {
    buffer.writeInt16LE(samples[i], 44 + i * 2);
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buffer);
}

function main() {
  const samples = new Int16Array(TOTAL_SAMPLES);

  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    let signal = 0;

    for (const phrase of PHRASES) {
      if (t < phrase.startSec || t > phrase.endSec) continue;

      const localT = t - phrase.startSec;
      const phraseLen = phrase.endSec - phrase.startSec;

      // Smooth fade in/out on each phrase
      const envIn = Math.min(1, localT / 0.08);
      const envOut = Math.min(1, (phraseLen - localT) / 0.12);
      const phraseEnv = Math.max(0, Math.min(envIn, envOut));

      // Speech-like syllable amplitude modulation so waveform bars animate rhythmically
      const syllableWave = 0.55 + 0.45 * Math.sin(2 * Math.PI * phrase.syllablesPerSec * localT);
      const syllableEnv = Math.pow(Math.max(0, syllableWave), 1.35);

      // Gentle pitch inflection across phrase
      const pitchMod = 1 + 0.06 * Math.sin(2 * Math.PI * 0.9 * localT);
      const f0 = phrase.baseFreq * pitchMod;

      // Warm harmonic pad (fundamental + 5th + octave)
      const tone =
        0.55 * Math.sin(2 * Math.PI * f0 * t) +
        0.28 * Math.sin(2 * Math.PI * f0 * 1.5 * t) +
        0.17 * Math.sin(2 * Math.PI * f0 * 2.0 * t);

      signal += tone * phraseEnv * syllableEnv * 0.42;
    }

    const clamped = Math.max(-0.95, Math.min(0.95, signal));
    samples[i] = Math.round(clamped * 32767);
  }

  const outPath = path.resolve(process.cwd(), 'public', 'audio', 'demo-explainer', 'voiceover.wav');
  writeWavFile(outPath, samples, SAMPLE_RATE);
  console.log(`Generated demo audio (${DURATION_SEC}s) -> ${path.relative(process.cwd(), outPath)}`);
}

main();
