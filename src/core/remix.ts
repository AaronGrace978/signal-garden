import { PALETTE_IDS } from './palettes';
import type { ArtParams } from './params';
import { NUMERIC_KEYS, normalizeParams } from './params';
import { randomSeed } from './seed';

/** Keeps every setting but grows a brand-new seed. */
export function withNewSeed(params: ArtParams, random: () => number = Math.random): ArtParams {
  let seed = randomSeed(random);
  // Guarantee a visible change even in the (rare) event of a collision.
  for (let i = 0; seed === params.seed && i < 8; i++) seed = randomSeed(random);
  return { ...params, seed };
}

/**
 * A playful variation: new seed, every slider nudged by up to ±`spread`,
 * and an occasional palette swap. Layout and format are preserved.
 */
export function remixParams(
  params: ArtParams,
  random: () => number = Math.random,
  spread = 18,
): ArtParams {
  const next: Record<string, unknown> = { ...withNewSeed(params, random) };
  for (const key of NUMERIC_KEYS) {
    const delta = Math.round((random() * 2 - 1) * spread);
    // Keep values out of the extremes so remixes stay pleasant.
    next[key] = Math.min(95, Math.max(5, params[key] + delta));
  }
  if (random() < 0.35) {
    const others = PALETTE_IDS.filter((id) => id !== params.palette);
    next.palette = others[Math.floor(random() * others.length)];
  }
  return normalizeParams(next, params);
}
