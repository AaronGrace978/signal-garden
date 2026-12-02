/**
 * Small, fast, fully deterministic pseudo-random utilities.
 *
 * Every piece of randomness in the artwork flows from a `Random` instance seeded
 * from the user's seed string, so identical inputs always produce identical art.
 */

/** Hashes an arbitrary string to an unsigned 32-bit integer (FNV-1a + murmur3 finalizer). */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return fmix32(h);
}

/** Murmur3 32-bit avalanche finalizer: spreads bits so nearby inputs diverge. */
export function fmix32(value: number): number {
  let h = value >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Seeded PRNG based on mulberry32. Period 2^32, plenty for artwork. */
export class Random {
  private state: number;
  readonly seed: number;

  constructor(seed: number) {
    this.seed = seed >>> 0;
    this.state = this.seed;
  }

  /** Uniform float in [0, 1). */
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Uniform float in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Uniform integer in [min, max] (inclusive). */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** True with the given probability. */
  chance(probability: number): boolean {
    return this.next() < probability;
  }

  /** Picks one element of a non-empty array. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Random.pick called with an empty array');
    return items[Math.floor(this.next() * items.length)] as T;
  }

  /** Approximately normal value (Irwin–Hall, n=4) with the given mean and spread. */
  gaussian(mean = 0, deviation = 1): number {
    const sum = this.next() + this.next() + this.next() + this.next();
    return mean + (sum - 2) * deviation * Math.sqrt(3);
  }

  /**
   * Derives an independent stream keyed by a label. Subsystems use their own forks,
   * so tweaking one parameter never reshuffles unrelated parts of the artwork.
   */
  fork(label: string): Random {
    return new Random(fmix32(this.seed ^ hashString(label)));
  }
}
