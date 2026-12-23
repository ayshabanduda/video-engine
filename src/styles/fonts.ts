import { loadFont as loadDMSans } from '@remotion/google-fonts/DMSans';
import { loadFont as loadFiraCode } from '@remotion/google-fonts/FiraCode';
import { loadFont as loadInter } from '@remotion/google-fonts/Inter';
import { loadFont as loadJetBrainsMono } from '@remotion/google-fonts/JetBrainsMono';
import { loadFont as loadOutfit } from '@remotion/google-fonts/Outfit';
import { loadFont as loadPlayfairDisplay } from '@remotion/google-fonts/PlayfairDisplay';
import { loadFont as loadPlusJakartaSans } from '@remotion/google-fonts/PlusJakartaSans';
import { loadFont as loadSora } from '@remotion/google-fonts/Sora';
import { loadFont as loadSpaceGrotesk } from '@remotion/google-fonts/SpaceGrotesk';
import type { StyleProfile } from '../types/style';

const loadedFonts = new Map<string, string>();

const FONT_LOADERS: Record<string, () => { fontFamily: string }> = {
  'Space Grotesk': () => loadSpaceGrotesk('normal', { weights: ['500', '700'], subsets: ['latin'] }),
  'Plus Jakarta Sans': () =>
    loadPlusJakartaSans('normal', { weights: ['500', '700', '800'], subsets: ['latin'] }),
  Outfit: () => loadOutfit('normal', { weights: ['500', '700', '800'], subsets: ['latin'] }),
  Inter: () => loadInter('normal', { weights: ['400', '500', '600', '700'], subsets: ['latin'] }),
  Sora: () => loadSora('normal', { weights: ['500', '700', '800'], subsets: ['latin'] }),
  'Playfair Display': () =>
    loadPlayfairDisplay('normal', { weights: ['600', '700'], subsets: ['latin'] }),
  'DM Sans': () => loadDMSans('normal', { weights: ['400', '500', '700'], subsets: ['latin'] }),
  'JetBrains Mono': () =>
    loadJetBrainsMono('normal', { weights: ['500', '700'], subsets: ['latin'] }),
  'Fira Code': () => loadFiraCode('normal', { weights: ['500', '700'], subsets: ['latin'] }),
};

function ensureFont(name: string): string {
  const cached = loadedFonts.get(name);
  if (cached) return cached;
  const loader = FONT_LOADERS[name];
  if (!loader) {
    return 'system-ui, -apple-system, sans-serif';
  }
  const { fontFamily } = loader();
  loadedFonts.set(name, fontFamily);
  return fontFamily;
}

export function resolveFontFamilies(typography: StyleProfile['typography']) {
  return {
    heading: ensureFont(typography.headingFont),
    body: ensureFont(typography.bodyFont),
    mono: ensureFont(typography.monoFont),
  };
}
