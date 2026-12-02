import { mixHex } from './color';
import { clamp, createNoise2D, fbm, lerp } from './noise';
import { getPalette } from './palettes';
import type { ArtParams, Layout } from './params';
import { FORMATS, normalizeParams } from './params';
import { Random } from './rng';
import type { Bloom, Orb, Scene, Spore, Stem } from './scene';
import { seedToNumber } from './seed';

const TAU = Math.PI * 2;
const STEP = 0.0055;

/** Stem count for a density value (0–100). Exported for tests and UI copy. */
export function stemCount(density: number): number {
  return Math.round(lerp(24, 360, density / 100));
}

interface GrowContext {
  layout: Layout;
  height: number;
  field: (x: number, y: number) => number;
  turbulence: number;
  growth: number;
  complexity: number;
}

interface Sprout {
  x: number;
  y: number;
  heading: number;
  length: number;
  /** Per-stem bias added to the steering target, giving each stem character. */
  lean: number;
}

function sprout(ctx: GrowContext, rng: Random): Sprout {
  const { layout, height, growth } = ctx;
  const minDim = Math.min(1, height);
  switch (layout) {
    case 'meadow':
      return {
        x: rng.range(-0.03, 1.03),
        y: height + 0.02,
        heading: -Math.PI / 2 + rng.range(-0.2, 0.2),
        length: height * lerp(0.28, 1.0, growth) * rng.range(0.35, 1),
        lean: rng.range(-0.25, 0.25),
      };
    case 'radial': {
      const angle = rng.range(0, TAU);
      const r0 = minDim * rng.range(0.015, 0.07);
      return {
        x: 0.5 + Math.cos(angle) * r0,
        y: height / 2 + Math.sin(angle) * r0,
        heading: angle,
        length: minDim * lerp(0.16, 0.6, growth) * rng.range(0.4, 1),
        lean: rng.range(0.1, 0.45) * (ctx.complexity > 0.5 ? -1 : 1),
      };
    }
    case 'drift':
      return {
        x: rng.range(-0.05, 1.05),
        y: rng.range(-0.05, height + 0.05),
        heading: 0,
        length: lerp(0.08, 0.5, growth) * rng.range(0.4, 1),
        lean: rng.range(-0.3, 0.3),
      };
  }
}

function steeringTarget(ctx: GrowContext, s: Sprout, x: number, y: number): number {
  const n = ctx.field(x, y);
  switch (ctx.layout) {
    case 'meadow':
      return -Math.PI / 2 + n * ctx.turbulence + s.lean * 0.6;
    case 'radial':
      return Math.atan2(y - ctx.height / 2, x - 0.5) + n * ctx.turbulence + s.lean;
    case 'drift':
      return n * Math.PI * lerp(1.1, 2.4, ctx.complexity) + s.lean;
  }
}

/** Grows one stem through the flow field, returning its flat point list. */
function growStem(ctx: GrowContext, s: Sprout): number[] {
  const steps = Math.max(3, Math.ceil(s.length / STEP));
  const steer = ctx.layout === 'drift' ? 0.32 : 0.16;
  const points: number[] = [s.x, s.y];
  let { x, y } = s;
  let heading = ctx.layout === 'drift' ? steeringTarget(ctx, s, x, y) : s.heading;
  const margin = 0.08;
  for (let i = 0; i < steps; i++) {
    const target = steeringTarget(ctx, s, x, y);
    // Shortest signed angle difference keeps turning smooth.
    const diff = Math.atan2(Math.sin(target - heading), Math.cos(target - heading));
    heading += diff * steer;
    x += Math.cos(heading) * STEP;
    y += Math.sin(heading) * STEP;
    if (x < -margin || x > 1 + margin || y < -margin || y > ctx.height + margin) break;
    points.push(x, y);
  }
  return points;
}

/**
 * Generates a complete, deterministic scene. Identical params always produce an
 * identical scene: all randomness derives from the seed via labelled RNG forks.
 */
export function generateScene(input: ArtParams): Scene {
  const params = normalizeParams(input);
  const palette = getPalette(params.palette);
  const height = FORMATS[params.format];
  const density = params.density / 100;
  const complexity = params.complexity / 100;
  const growth = params.growth / 100;
  const bloom = params.bloom / 100;
  const glow = params.glow / 100;

  const root = new Random(seedToNumber(params.seed));
  const fieldNoise = createNoise2D(root.fork('field'));
  const colorNoise = createNoise2D(root.fork('color'));
  const frequency = lerp(1.1, 5.2, complexity);
  const octaves = 1 + Math.round(complexity * 3);

  const ctx: GrowContext = {
    layout: params.layout,
    height,
    field: (x, y) => fbm(fieldNoise, x * frequency, y * frequency, octaves),
    turbulence: lerp(0.35, 1.35, complexity),
    growth,
    complexity,
  };

  const accents = palette.accents;
  const colorAt = (x: number, y: number, rng: Random): string => {
    if (rng.chance(0.1)) return rng.pick(accents);
    const t = clamp((colorNoise(x * 1.3, y * 1.3) + 1) / 2, 0, 0.9999);
    return accents[Math.floor(t * accents.length)]!;
  };

  // Soft background light sources.
  const orbRng = root.fork('orbs');
  const orbs: Orb[] = [];
  const orbCount = orbRng.int(3, 5);
  for (let i = 0; i < orbCount; i++) {
    orbs.push({
      x: orbRng.range(0, 1),
      y: orbRng.range(0, height),
      radius: orbRng.range(0.3, 0.75),
      color: orbRng.pick(accents),
      alpha: lerp(0.04, 0.2, glow) * orbRng.range(0.6, 1),
    });
  }

  const stems: Stem[] = [];
  const blooms: Bloom[] = [];
  const count = stemCount(params.density);
  const baseWidth = lerp(0.0042, 0.0019, density);

  for (let i = 0; i < count; i++) {
    // Each stem has its own stream, so raising density adds stems without moving existing ones.
    const rng = root.fork(`stem:${i}`);
    const s = sprout(ctx, rng);
    const layer: Stem['layer'] = rng.chance(0.35) ? 'back' : 'front';
    const points = growStem(ctx, s);
    if (points.length < 6) continue;

    const accent = colorAt(s.x, s.y, rng);
    const color = layer === 'back' ? mixHex(accent, palette.background[1], 0.45) : accent;
    const delay = rng.range(0, 0.35);
    stems.push({
      points,
      width: baseWidth * rng.range(0.6, 1.35) * (layer === 'back' ? 0.6 : 1),
      color,
      alpha: layer === 'back' ? rng.range(0.25, 0.45) : rng.range(0.65, 0.95),
      layer,
      delay,
    });

    const bloomChance = lerp(0.06, 0.85, bloom) * (layer === 'back' ? 0.35 : 1);
    if (rng.chance(bloomChance)) {
      const tipX = points[points.length - 2]!;
      const tipY = points[points.length - 1]!;
      const petalColor = rng.chance(0.7) ? accent : rng.pick(accents);
      blooms.push({
        x: tipX,
        y: tipY,
        radius: lerp(0.004, 0.022, bloom) * rng.range(0.55, 1.4) * (layer === 'back' ? 0.6 : 1),
        petals: rng.int(5, 11),
        rotation: rng.range(0, TAU),
        petalColor: layer === 'back' ? mixHex(petalColor, palette.background[1], 0.4) : petalColor,
        coreColor: palette.ink,
        alpha: layer === 'back' ? 0.55 : rng.range(0.8, 1),
        rings: rng.chance(lerp(0.08, 0.35, complexity)) ? rng.int(2, 4) : 0,
        delay: Math.min(0.8, delay + 0.45),
      });
    }
  }

  const sporeRng = root.fork('spores');
  const spores: Spore[] = [];
  const sporeCount = Math.round(lerp(40, 320, density));
  for (let i = 0; i < sporeCount; i++) {
    const x = sporeRng.range(0, 1);
    const y = sporeRng.range(0, height);
    spores.push({
      x,
      y,
      radius: sporeRng.range(0.0006, 0.0026),
      color: sporeRng.chance(0.3) ? palette.ink : colorAt(x, y, sporeRng),
      alpha: sporeRng.range(0.25, 0.9),
      delay: sporeRng.range(0.55, 0.85),
    });
  }

  return {
    width: 1,
    height,
    background: palette.background,
    orbs,
    stems,
    blooms,
    spores,
    glow,
    grain: params.grain / 100,
    textureSeed: root.fork('grain').seed,
  };
}

/**
 * Compact, stable fingerprint of a scene (counts plus rounded coordinate sums).
 * Used by tests to lock in deterministic output.
 */
export function sceneFingerprint(scene: Scene): string {
  let sum = 0;
  let points = 0;
  for (const stem of scene.stems) {
    points += stem.points.length / 2;
    for (let i = 0; i < stem.points.length; i++) sum += stem.points[i]! * ((i % 7) + 1);
  }
  for (const b of scene.blooms) sum += b.x * 3 + b.y * 5 + b.radius * 11;
  for (const s of scene.spores) sum += s.x + s.y * 2;
  return [
    `stems:${scene.stems.length}`,
    `points:${points}`,
    `blooms:${scene.blooms.length}`,
    `spores:${scene.spores.length}`,
    `orbs:${scene.orbs.length}`,
    `sum:${sum.toFixed(4)}`,
  ].join('|');
}
