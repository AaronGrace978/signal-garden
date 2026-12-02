import { describe, expect, it } from 'vitest';
import { PALETTE_IDS, PALETTES } from '../src/core/palettes';
import { LAYOUTS, NUMERIC_KEYS, normalizeParams } from '../src/core/params';
import {
  DEFAULT_PRESET_ID,
  PRESETS,
  applyPreset,
  defaultParams,
  findMatchingPreset,
  getPreset,
} from '../src/core/presets';
import { remixParams, withNewSeed } from '../src/core/remix';
import { Random } from '../src/core/rng';

describe('palettes', () => {
  it('have unique ids and valid hex colours', () => {
    expect(new Set(PALETTE_IDS).size).toBe(PALETTES.length);
    for (const p of PALETTES) {
      for (const c of [...p.background, ...p.accents, p.ink]) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
      expect(p.accents.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('presets', () => {
  it('offer several distinct curated looks', () => {
    expect(PRESETS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    expect(new Set(PRESETS.map((p) => p.name)).size).toBe(PRESETS.length);
    const signatures = PRESETS.map((p) => JSON.stringify(p.settings));
    expect(new Set(signatures).size).toBe(PRESETS.length);
  });

  it('cover every layout and use known palettes', () => {
    const layouts = new Set(PRESETS.map((p) => p.settings.layout));
    for (const layout of LAYOUTS) expect(layouts.has(layout)).toBe(true);
    for (const p of PRESETS) expect(PALETTE_IDS).toContain(p.settings.palette);
  });

  it('contain only valid, already-normalised values', () => {
    for (const p of PRESETS) {
      const params = { ...defaultParams(), ...p.settings };
      expect(normalizeParams(params)).toEqual(params);
      for (const key of NUMERIC_KEYS) expect(Number.isInteger(p.settings[key])).toBe(true);
    }
  });

  it('applyPreset keeps seed and format but replaces the look', () => {
    const start = { ...defaultParams(), seed: 'keep-me', format: 'square' as const };
    for (const p of PRESETS) {
      const applied = applyPreset(start, p.id);
      expect(applied.seed).toBe('keep-me');
      expect(applied.format).toBe('square');
      expect(findMatchingPreset(applied)?.id).toBe(p.id);
    }
  });

  it('applyPreset ignores unknown ids', () => {
    const start = defaultParams();
    expect(applyPreset(start, 'missing')).toEqual(start);
    expect(getPreset('missing')).toBeUndefined();
  });

  it('defaultParams matches the default preset', () => {
    expect(findMatchingPreset(defaultParams())?.id).toBe(DEFAULT_PRESET_ID);
  });

  it('findMatchingPreset returns undefined for custom tweaks', () => {
    expect(findMatchingPreset({ ...defaultParams(), density: 1 })).toBeUndefined();
  });
});

describe('remix helpers', () => {
  const seeded = (n: number): (() => number) => {
    const rng = new Random(n);
    return () => rng.next();
  };

  it('withNewSeed only changes the seed', () => {
    const start = defaultParams();
    const next = withNewSeed(start, seeded(1));
    expect(next.seed).not.toBe(start.seed);
    expect({ ...next, seed: start.seed }).toEqual(start);
  });

  it('remixParams is reproducible with the same random source', () => {
    const start = defaultParams();
    expect(remixParams(start, seeded(9))).toEqual(remixParams(start, seeded(9)));
  });

  it('remixParams keeps layout and format and stays in range', () => {
    const start = { ...defaultParams(), layout: 'drift' as const, format: 'portrait' as const };
    for (let i = 0; i < 40; i++) {
      const next = remixParams(start, seeded(i));
      expect(next.layout).toBe('drift');
      expect(next.format).toBe('portrait');
      expect(next.seed).not.toBe(start.seed);
      for (const key of NUMERIC_KEYS) {
        expect(next[key]).toBeGreaterThanOrEqual(5);
        expect(next[key]).toBeLessThanOrEqual(95);
        expect(Math.abs(next[key] - start[key])).toBeLessThanOrEqual(18);
      }
    }
  });
});
