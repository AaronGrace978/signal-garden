import type { Random } from './rng';

export type Noise2D = (x: number, y: number) => number;

const GRADIENTS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [Math.SQRT1_2, Math.SQRT1_2],
  [-Math.SQRT1_2, Math.SQRT1_2],
  [Math.SQRT1_2, -Math.SQRT1_2],
  [-Math.SQRT1_2, -Math.SQRT1_2],
];

const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

/** Seeded 2D gradient (Perlin-style) noise. Output is roughly in [-1, 1]. */
export function createNoise2D(random: Random): Noise2D {
  const perm = new Uint8Array(512);
  const base = new Uint8Array(256);
  for (let i = 0; i < 256; i++) base[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random.next() * (i + 1));
    const tmp = base[i]!;
    base[i] = base[j]!;
    base[j] = tmp;
  }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255]!;

  const dot = (hash: number, x: number, y: number): number => {
    const g = GRADIENTS[hash & 7]!;
    return g[0] * x + g[1] * y;
  };

  return (x: number, y: number): number => {
    const xf = Math.floor(x);
    const yf = Math.floor(y);
    const xi = xf & 255;
    const yi = yf & 255;
    const dx = x - xf;
    const dy = y - yf;
    const u = fade(dx);
    const v = fade(dy);
    const aa = perm[perm[xi]! + yi]!;
    const ab = perm[perm[xi]! + yi + 1]!;
    const ba = perm[perm[xi + 1]! + yi]!;
    const bb = perm[perm[xi + 1]! + yi + 1]!;
    const x1 = lerp(dot(aa, dx, dy), dot(ba, dx - 1, dy), u);
    const x2 = lerp(dot(ab, dx, dy - 1), dot(bb, dx - 1, dy - 1), u);
    // Scale so typical output spans most of [-1, 1].
    return lerp(x1, x2, v) * 1.414;
  };
}

/** Fractal Brownian motion: layered octaves of noise for richer, organic fields. */
export function fbm(noise: Noise2D, x: number, y: number, octaves: number): number {
  let amplitude = 1;
  let frequency = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x * frequency + i * 17.31, y * frequency - i * 9.77) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return sum / norm;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}
