# AI Agent Guide for `video-engine`

This repository is designed for an AI-assisted animated video creation workflow using **Remotion**.

## Standard Workflow When the User Adds a Reference Video & Voiceover

1. **Inspect Reference Video(s)** in `references/videos/`:
   - Run `npm run analyze:ref -- references/videos/<file> <style-name>`.
   - Visually inspect the extracted PNG keyframes in `references/styles/<style-name>/frames/` and `analysis-report.md`.
   - Refine `references/styles/<style-name>/style-profile.json` (fonts, palette, motion physics, background kind, caption styling) to match the reference video's visual aesthetic closely.
   - If the reference video uses unique visual motifs (e.g., hand-drawn sketches, isometric cards, character motion, split-screen kinetic typography), create dedicated custom scene components in `src/scenes/` and add them to the `SceneSchema` union in `src/types/storyboard.ts` and `src/scenes/SceneRenderer.tsx`.

2. **Sync the Uploaded Voiceover** in `assets/voiceovers/` or `public/audio/<project>/`:
   - Run `npm run sync:audio -- <audio-file> --project <project-id>` (passing `--transcript`, `--script`, or `--whisper` as available).
   - Inspect `projects/<project-id>/transcript.json` to get exact millisecond timestamps for every segment and word.

3. **Author the Synced Storyboard**:
   - Edit `projects/<project-id>/storyboard.json`.
   - Anchor every scene to the voiceover via `segmentId`, `startCueText`, or explicit `startMs`/`endMs`.
   - Anchor sub-elements (bullets, diagram nodes) via `cueText` so visual reveals hit right as the narrator says the matching phrase.
   - Remember: `src/lib/audio-sync.ts` automatically compensates for `TransitionSeries` overlaps so scene cuts never drift from the voiceover.

4. **Verify & Render**:
   - Run `npm run typecheck`.
   - Render key test frames with `npm run render:project -- <project-id> --still <frame>` and visually inspect them.
   - Render the final MP4 with `npm run render:project -- <project-id>`.

## Animation Rules for Remotion

- **100% deterministic**: Drive all animations from `useCurrentFrame()` + `spring()` / `interpolate()` / `@remotion/paths` / `@remotion/noise`. Never use CSS `transition`, CSS `@keyframes`, `setTimeout`, or `Math.random()`.
- **Static assets**: Place all audio, images, and Lottie JSON files under `public/` and reference them via `staticFile()`.
- **Keep Remotion versions pinned**: All `remotion` and `@remotion/*` packages in `package.json` must share the exact same version (`npx remotion versions`).
