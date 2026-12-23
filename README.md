# Video Engine

A **reference-guided, voiceover-synced animated video engine** built with [Remotion](https://www.remotion.dev/), designed for turning reference video styles and uploaded voiceovers into crisp, frame-accurate animated videos (16:9 landscape, 9:16 vertical shorts/reels, and 1:1 square).

## Features

- **Reference Style Extraction (`analyze:ref`)**: Drop any reference video into `references/videos/`. The engine extracts keyframes, dominant color palette (dark/light polarity + accent swatches), aspect ratio, FPS, and cut cadence into a reusable `style-profile.json` and `analysis-report.md`.
- **Voiceover Audio Sync (`sync:audio`)**: Upload a voiceover (`.mp3`, `.wav`, `.m4a`). The engine probes exact duration, detects speech pauses via FFmpeg `silencedetect`, extracts normalized waveform amplitude peaks, imports `.srt`/`.vtt`/Whisper JSON transcripts (or aligns a plain text script / runs `remotion whisper`), and locks the video timeline to the voiceover with **zero cumulative transition drift**.
- **Rich Animated Visuals**: Built with `@remotion/transitions`, `@remotion/captions`, `@remotion/paths`, `@remotion/shapes`, `@remotion/noise`, `@remotion/lottie`, `@remotion/google-fonts`, `@remotion/media-utils`, and `lucide-react`.
- **Multi-Format Support**: Renders `16:9` (`VideoEngine-Landscape`), `9:16` (`VideoEngine-Portrait`), and `1:1` (`VideoEngine-Square`) automatically from your storyboard's `style.aspectRatio`.
- **Zero External FFmpeg Setup Required**: All media probing, silence detection, keyframe extraction, and waveform analysis use Remotion's bundled FFmpeg & FFprobe automatically.

---

## Project Structure

```text
video-engine/
├── references/
│   ├── videos/                 # 1. Drop your reference videos here (.mp4/.mov)
│   └── styles/<style-name>/    # Extracted style-profile.json, keyframes, and report
├── assets/
│   └── voiceovers/             # 2. Drop uploaded voiceover files here (.mp3/.wav/.m4a)
├── public/
│   ├── audio/<project>/        # Audio served to Remotion via staticFile()
│   └── assets/                 # Custom illustrations, SVGs, Lottie JSONs, logos
├── projects/
│   └── <project-name>/         # Per-video storyboard.json, transcript.json, script.txt
├── src/
│   ├── types/                  # Zod schemas for StyleProfile, TranscriptData, VideoStoryboard
│   ├── styles/                 # Built-in animated presets + Google Fonts loader
│   ├── lib/                    # Zero-drift audio-sync engine & spring motion helpers
│   ├── components/
│   │   ├── motion/             # BackgroundLayer, SpringReveal, KineticText, AnimatedPath, AudioReactiveWave
│   │   └── captions/           # SyncedCaptions (@remotion/captions word-level karaoke)
│   ├── scenes/                 # Title, Bullets, SplitShowcase, StatHighlight, DiagramFlow, Quote, Outro
│   └── compositions/           # Main VideoEngineComposition (audio + ducked BGM + TransitionSeries)
├── scripts/                    # CLI automation (analyze:ref, sync:audio, new:project, render:project)
└── out/                        # Rendered MP4 outputs (gitignored)
```

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Preview the Built-in Demo in Remotion Studio

```bash
npm run studio
```

### 3. Render the Synced Demo Video

```bash
npm run render:demo
# Output: out/demo-explainer.mp4
```

---

## End-to-End Workflow (Reference Video + Voiceover → Animated Video)

### Step 1: Add a Reference Video & Extract Its Style

1. Place your reference video in `references/videos/` (for example, `references/videos/my-style.mp4`).
2. Run the style analyzer:

```bash
npm run analyze:ref -- references/videos/my-style.mp4 my-style
```

This creates:
- `references/styles/my-style/style-profile.json` (palette, motion springs, caption style, FPS, aspect ratio)
- `references/styles/my-style/frames/frame-01.png` ... `frame-08.png` (keyframes for visual inspection)
- `references/styles/my-style/analysis-report.md`

> You can also start from a built-in preset: `kinetic-explainer`, `neon-tech`, `minimal-editorial`, or `shorts-pop`.

### Step 2: Create a Project & Upload Your Voiceover

1. Put your voiceover file in `assets/voiceovers/` (e.g., `assets/voiceovers/episode-1.mp3`).
2. Scaffold the project using your extracted style and sync the voiceover:

```bash
npm run new:project -- episode-1 --style my-style --audio assets/voiceovers/episode-1.mp3
```

Or sync with an existing `.srt`/`.vtt`/Whisper JSON transcript, a plain-text script, or local Whisper:

```bash
# With a plain script (one sentence/beat per line):
npm run sync:audio -- assets/voiceovers/episode-1.mp3 --project episode-1 --script projects/episode-1/script.txt

# With an SRT/VTT subtitle file:
npm run sync:audio -- assets/voiceovers/episode-1.mp3 --project episode-1 --transcript episode-1.srt

# With local Remotion Whisper:
npm run sync:audio -- assets/voiceovers/episode-1.mp3 --project episode-1 --whisper
```

### Step 3: Customize Scenes & Sync Visual Beats

Edit `projects/<project-name>/storyboard.json` (or ask your AI coding agent to build/customize scenes based on the extracted keyframes and transcript).

Every scene supports three ways to lock timing to your voiceover:
- `"segmentId": "seg-2"` — aligns scene start/end directly to a transcript segment.
- `"startCueText": "keyword"` — starts the scene on the exact millisecond that word/phrase is spoken.
- `"startMs": 3200, "endMs": 6800` — explicit millisecond boundaries.

Individual bullet points and diagram nodes also support `"cueText"` so each item animates in on the exact word you speak it!

### Step 4: Render Your Final Video

```bash
# Render full MP4 with synced audio
npm run render:project -- episode-1

# Or render a single preview frame PNG
npm run render:project -- episode-1 --still 90
```

---

## Available Scene Types

| Scene `type` | Best Used For |
| --- | --- |
| `title` | Animated hook/intro with eyebrow pill, kinetic headline, highlight sweep, and SVG path underline |
| `diagram-flow` | Step-by-step animated pipeline with numbered nodes and self-drawing SVG arrows (`@remotion/paths`) |
| `bullets` | Staggered animated feature/point cards synced to voiceover `cueText` beats |
| `split-showcase` | Editorial copy paired with animated layers stack, orbit diagram, waveform card, or custom image |
| `stat-highlight` | Animated SVG circular gauge, rolling counter, and spring-animated progress bars |
| `quote-callout` | High-impact callout/takeaway card with animated underline and highlighted phrase |
| `outro` | Closing CTA card with pulsing button and concentric motion rings |

You can also add custom animated Remotion scenes (including `@remotion/lottie` animations or custom SVG character/diagram choreography) under `src/scenes/` and register them in `src/scenes/SceneRenderer.tsx`.
