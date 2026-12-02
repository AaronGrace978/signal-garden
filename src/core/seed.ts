import { hashString } from './rng';

export const MAX_SEED_LENGTH = 48;

/**
 * Normalises user-entered seed text. Seeds are case-insensitive, trimmed, have
 * internal whitespace collapsed to single dashes, and drop control characters.
 * Returns `null` when nothing usable remains.
 */
export function parseSeed(input: unknown): string | null {
  if (typeof input === 'number' && Number.isFinite(input)) input = String(Math.trunc(input));
  if (typeof input !== 'string') return null;
  const cleaned = input
    .normalize('NFKC')
    // Whitespace (including tabs and newlines) becomes a separator before control chars are dropped.
    .replace(/\s+/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .slice(0, MAX_SEED_LENGTH)
    .replace(/^-+|-+$/g, '');
  return cleaned.length > 0 ? cleaned : null;
}

/** Converts a (normalised) seed string into the 32-bit number that drives the PRNG. */
export function seedToNumber(seed: string): number {
  return hashString(`signal-garden:${seed}`);
}

const ADJECTIVES = [
  'amber', 'astral', 'velvet', 'electric', 'hushed', 'lunar', 'silver', 'quiet',
  'radiant', 'drifting', 'neon', 'wild', 'gentle', 'cosmic', 'golden', 'midnight',
  'prism', 'tidal', 'sunlit', 'misty', 'ember', 'crystal', 'feral', 'solar',
] as const;

const NOUNS = [
  'fern', 'signal', 'echo', 'meadow', 'orchid', 'pulse', 'lantern', 'bloom',
  'static', 'willow', 'comet', 'moss', 'harbor', 'thistle', 'orbit', 'canopy',
  'sprout', 'beacon', 'lotus', 'reed', 'aurora', 'circuit', 'petal', 'tide',
] as const;

/**
 * Creates a friendly, memorable seed like `velvet-comet-482`.
 * Pass a deterministic `random` function in tests.
 */
export function randomSeed(random: () => number = Math.random): string {
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
  const number = Math.floor(random() * 900) + 100;
  return `${pick(ADJECTIVES)}-${pick(NOUNS)}-${number}`;
}
