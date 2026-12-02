import { rgba } from './color';
import { clamp } from './noise';
import { Random } from './rng';
import type { Bloom, Scene, Stem } from './scene';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface RenderOptions {
  /** Grow-in progress from 0 to 1. Defaults to 1 (finished artwork). */
  progress?: number;
}

const easeOut = (t: number): number => 1 - Math.pow(1 - t, 3);

/** Local 0–1 progress for an element that starts at `start` and lasts `duration`. */
export function phase(progress: number, start: number, duration: number): number {
  return easeOut(clamp((progress - start) / duration, 0, 1));
}

/**
 * Draws a scene into a 2D context of `pixelWidth` x (pixelWidth * scene.height) pixels.
 * Pure with respect to its inputs: the same scene, size and progress always issue
 * the same drawing commands.
 */
export function renderScene(ctx: Ctx, scene: Scene, pixelWidth: number, options: RenderOptions = {}): void {
  const progress = clamp(options.progress ?? 1, 0, 1);
  const pixelHeight = Math.round(pixelWidth * scene.height);
  const scale = pixelWidth / scene.width;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // Background gradient.
  const bg = ctx.createLinearGradient(0, 0, 0, pixelHeight);
  bg.addColorStop(0, scene.background[0]);
  bg.addColorStop(1, scene.background[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, pixelWidth, pixelHeight);

  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  // Orbs: large soft light sources, additive.
  ctx.globalCompositeOperation = 'lighter';
  const orbFade = phase(progress, 0, 0.35);
  for (const orb of scene.orbs) {
    const g = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.radius);
    g.addColorStop(0, rgba(orb.color, orb.alpha * orbFade));
    g.addColorStop(1, rgba(orb.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(orb.x - orb.radius, orb.y - orb.radius, orb.radius * 2, orb.radius * 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  const back = scene.stems.filter((s) => s.layer === 'back');
  const front = scene.stems.filter((s) => s.layer === 'front');

  for (const stem of back) drawStem(ctx, stem, progress);

  // Glow pass: wide, faint strokes added on top of the back layer.
  if (scene.glow > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stem of front) {
      const count = visiblePoints(stem, progress);
      if (count < 2) continue;
      ctx.strokeStyle = rgba(stem.color, 0.05 * scene.glow);
      ctx.lineWidth = stem.width * 6;
      strokePolyline(ctx, stem.points, count);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  for (const stem of front) drawStem(ctx, stem, progress);

  for (const bloom of scene.blooms) drawBloom(ctx, bloom, progress, scene.glow);

  // Spores: tiny drifting sparks.
  ctx.globalCompositeOperation = 'lighter';
  for (const spore of scene.spores) {
    const t = phase(progress, spore.delay, 0.15);
    if (t <= 0) continue;
    ctx.fillStyle = rgba(spore.color, spore.alpha * t);
    ctx.beginPath();
    ctx.arc(spore.x, spore.y, spore.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Vignette focuses the eye toward the centre.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cx = pixelWidth / 2;
  const cy = pixelHeight / 2;
  const outer = Math.hypot(cx, cy);
  const vignette = ctx.createRadialGradient(cx, cy, outer * 0.45, cx, cy, outer);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, pixelWidth, pixelHeight);

  if (scene.grain > 0) drawGrain(ctx, scene, pixelWidth, pixelHeight);

  ctx.restore();
}

function visiblePoints(stem: Stem, progress: number): number {
  const t = phase(progress, stem.delay, 0.5);
  const total = stem.points.length / 2;
  return t >= 1 ? total : Math.floor(total * t);
}

function strokePolyline(ctx: Ctx, points: number[], count: number): void {
  ctx.beginPath();
  ctx.moveTo(points[0]!, points[1]!);
  for (let i = 1; i < count; i++) ctx.lineTo(points[i * 2]!, points[i * 2 + 1]!);
  ctx.stroke();
}

/**
 * Builds a tapered ribbon polygon around a polyline. Returns a flat list of
 * outline points: the left edge forward, then the right edge backward.
 */
export function buildRibbon(points: number[], count: number, width: number): number[] {
  const left: number[] = [];
  const right: number[] = [];
  for (let i = 0; i < count; i++) {
    const x = points[i * 2]!;
    const y = points[i * 2 + 1]!;
    const prev = Math.max(0, i - 1);
    const next = Math.min(count - 1, i + 1);
    let dx = points[next * 2]! - points[prev * 2]!;
    let dy = points[next * 2 + 1]! - points[prev * 2 + 1]!;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    // Taper from full width at the root to a fine point at the tip.
    const t = count > 1 ? i / (count - 1) : 0;
    const half = (width * (1 - 0.8 * t)) / 2;
    left.push(x - dy * half, y + dx * half);
    right.push(x + dy * half, y - dx * half);
  }
  const outline = left;
  for (let i = right.length - 2; i >= 0; i -= 2) outline.push(right[i]!, right[i + 1]!);
  return outline;
}

function drawStem(ctx: Ctx, stem: Stem, progress: number): void {
  const count = visiblePoints(stem, progress);
  if (count < 2) return;
  const outline = buildRibbon(stem.points, count, stem.width);
  ctx.fillStyle = rgba(stem.color, stem.alpha);
  ctx.beginPath();
  ctx.moveTo(outline[0]!, outline[1]!);
  for (let i = 2; i < outline.length; i += 2) ctx.lineTo(outline[i]!, outline[i + 1]!);
  ctx.closePath();
  ctx.fill();
}

function drawBloom(ctx: Ctx, bloom: Bloom, progress: number, glow: number): void {
  const t = phase(progress, bloom.delay, 0.2);
  if (t <= 0) return;
  const r = bloom.radius * t;

  // Halo.
  if (glow > 0) {
    ctx.globalCompositeOperation = 'lighter';
    const haloR = r * (3 + glow * 3);
    const halo = ctx.createRadialGradient(bloom.x, bloom.y, 0, bloom.x, bloom.y, haloR);
    halo.addColorStop(0, rgba(bloom.petalColor, 0.35 * glow * bloom.alpha));
    halo.addColorStop(1, rgba(bloom.petalColor, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(bloom.x - haloR, bloom.y - haloR, haloR * 2, haloR * 2);
    ctx.globalCompositeOperation = 'source-over';
  }

  // Signal rings.
  if (bloom.rings > 0) {
    ctx.lineWidth = Math.max(0.0006, bloom.radius * 0.08);
    for (let i = 1; i <= bloom.rings; i++) {
      ctx.strokeStyle = rgba(bloom.petalColor, (0.55 / i) * bloom.alpha * t);
      ctx.beginPath();
      ctx.arc(bloom.x, bloom.y, r * (1.5 + i * 0.9), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Petals.
  ctx.fillStyle = rgba(bloom.petalColor, 0.78 * bloom.alpha);
  const step = (Math.PI * 2) / bloom.petals;
  for (let i = 0; i < bloom.petals; i++) {
    const a = bloom.rotation + i * step;
    ctx.beginPath();
    ctx.ellipse(
      bloom.x + Math.cos(a) * r * 0.55,
      bloom.y + Math.sin(a) * r * 0.55,
      r * 0.6,
      r * 0.22,
      a,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Core.
  ctx.fillStyle = rgba(bloom.coreColor, 0.95 * bloom.alpha);
  ctx.beginPath();
  ctx.arc(bloom.x, bloom.y, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------------------
// Grain: a deterministic noise tile, cached per seed, repeated across the image.

const GRAIN_TILE = 192;
const grainCache = new Map<number, CanvasImageSource>();

function createTileCanvas(size: number): OffscreenCanvas | HTMLCanvasElement | null {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(size, size);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    return canvas;
  }
  return null;
}

function grainTile(seed: number): CanvasImageSource | null {
  const cached = grainCache.get(seed);
  if (cached) return cached;
  const canvas = createTileCanvas(GRAIN_TILE);
  const tileCtx = canvas?.getContext('2d') as Ctx | null | undefined;
  if (!canvas || !tileCtx) return null;
  const image = tileCtx.createImageData(GRAIN_TILE, GRAIN_TILE);
  const rng = new Random(seed);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = Math.floor(rng.next() * 256);
    image.data[i] = v;
    image.data[i + 1] = v;
    image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  tileCtx.putImageData(image, 0, 0);
  if (grainCache.size > 16) grainCache.clear();
  grainCache.set(seed, canvas);
  return canvas;
}

function drawGrain(ctx: Ctx, scene: Scene, width: number, height: number): void {
  const tile = grainTile(scene.textureSeed);
  if (!tile) return;
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.28 * scene.grain;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
