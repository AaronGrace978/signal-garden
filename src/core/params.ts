import { isPaletteId, type PaletteId } from './palettes';
import { parseSeed } from './seed';

export const LAYOUTS = ['meadow', 'radial', 'drift'] as const;
export type Layout = (typeof LAYOUTS)[number];

export const LAYOUT_LABELS: Record<Layout, string> = {
  meadow: 'Meadow',
  radial: 'Radial',
  drift: 'Drift',
};

/** Output formats, expressed as height / width. */
export const FORMATS = {
  square: 1,
  portrait: 5 / 4,
  landscape: 2 / 3,
  wide: 9 / 16,
} as const;
export type Format = keyof typeof FORMATS;
export const FORMAT_IDS = Object.keys(FORMATS) as Format[];

export const FORMAT_LABELS: Record<Format, string> = {
  square: 'Square 1:1',
  portrait: 'Portrait 4:5',
  landscape: 'Landscape 3:2',
  wide: 'Wide 16:9',
};

/** Numeric parameters: all integers 0–100 so they read nicely in share URLs. */
export const NUMERIC_KEYS = ['density', 'complexity', 'growth', 'bloom', 'glow', 'grain'] as const;
export type NumericKey = (typeof NUMERIC_KEYS)[number];

export const NUMERIC_META: Record<NumericKey, { label: string; hint: string }> = {
  density: { label: 'Density', hint: 'How many stems grow in the garden' },
  complexity: { label: 'Complexity', hint: 'Turbulence and detail of the flow field' },
  growth: { label: 'Growth', hint: 'How far each stem reaches' },
  bloom: { label: 'Bloom', hint: 'Frequency and size of flowers' },
  glow: { label: 'Glow', hint: 'Luminous haze and light bleed' },
  grain: { label: 'Grain', hint: 'Film-like texture over the image' },
};

export const PARAM_MIN = 0;
export const PARAM_MAX = 100;

export interface ArtParams {
  seed: string;
  palette: PaletteId;
  layout: Layout;
  format: Format;
  density: number;
  complexity: number;
  growth: number;
  bloom: number;
  glow: number;
  grain: number;
}

export const DEFAULT_SEED = 'first-light';

export const DEFAULT_PARAMS: Readonly<ArtParams> = Object.freeze({
  seed: DEFAULT_SEED,
  palette: 'aurora',
  layout: 'meadow',
  format: 'landscape',
  density: 60,
  complexity: 45,
  growth: 70,
  bloom: 55,
  glow: 60,
  grain: 25,
});

export function isLayout(value: unknown): value is Layout {
  return typeof value === 'string' && (LAYOUTS as readonly string[]).includes(value);
}

export function isFormat(value: unknown): value is Format {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(FORMATS, value);
}

/** Coerces anything number-like into an integer in [0, 100], or `null` if impossible. */
export function parseNumeric(value: unknown): number | null {
  if (typeof value === 'string') {
    if (value.trim() === '') return null;
    value = Number(value);
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(PARAM_MAX, Math.max(PARAM_MIN, Math.round(value)));
}

/**
 * Produces a complete, valid parameter set from partial or untrusted input.
 * Invalid fields fall back to `fallback` (defaults unless specified).
 */
export function normalizeParams(
  input: Partial<Record<keyof ArtParams, unknown>>,
  fallback: Readonly<ArtParams> = DEFAULT_PARAMS,
): ArtParams {
  const result: ArtParams = {
    seed: parseSeed(input.seed) ?? fallback.seed,
    palette: isPaletteId(input.palette) ? input.palette : fallback.palette,
    layout: isLayout(input.layout) ? input.layout : fallback.layout,
    format: isFormat(input.format) ? input.format : fallback.format,
    density: fallback.density,
    complexity: fallback.complexity,
    growth: fallback.growth,
    bloom: fallback.bloom,
    glow: fallback.glow,
    grain: fallback.grain,
  };
  for (const key of NUMERIC_KEYS) {
    result[key] = parseNumeric(input[key]) ?? fallback[key];
  }
  return result;
}

export function paramsEqual(a: ArtParams, b: ArtParams): boolean {
  return (Object.keys(a) as (keyof ArtParams)[]).every((key) => a[key] === b[key]);
}
