import { describe, expect, it } from 'vitest';
import { DEFAULT_PARAMS, FORMATS, normalizeParams, paramsEqual, parseNumeric } from '../src/core/params';

describe('parseNumeric', () => {
  it('clamps and rounds into 0–100', () => {
    expect(parseNumeric(55.4)).toBe(55);
    expect(parseNumeric('72')).toBe(72);
    expect(parseNumeric(-10)).toBe(0);
    expect(parseNumeric(1e9)).toBe(100);
  });

  it('rejects non-numeric values', () => {
    expect(parseNumeric('abc')).toBeNull();
    expect(parseNumeric('')).toBeNull();
    expect(parseNumeric(Number.POSITIVE_INFINITY)).toBeNull();
    expect(parseNumeric(undefined)).toBeNull();
  });
});

describe('normalizeParams', () => {
  it('returns defaults for empty input', () => {
    expect(normalizeParams({})).toEqual(DEFAULT_PARAMS);
  });

  it('replaces invalid enum values with fallbacks', () => {
    const p = normalizeParams({ palette: 'nope', layout: 'spiral', format: 'tall' });
    expect(p.palette).toBe(DEFAULT_PARAMS.palette);
    expect(p.layout).toBe(DEFAULT_PARAMS.layout);
    expect(p.format).toBe(DEFAULT_PARAMS.format);
  });

  it('keeps valid values and normalises the seed', () => {
    const p = normalizeParams({ seed: ' Moss Light ', palette: 'ember', layout: 'radial', format: 'square', density: '12' });
    expect(p).toMatchObject({ seed: 'moss-light', palette: 'ember', layout: 'radial', format: 'square', density: 12 });
  });

  it('every format has a sensible aspect ratio', () => {
    for (const aspect of Object.values(FORMATS)) {
      expect(aspect).toBeGreaterThan(0.4);
      expect(aspect).toBeLessThan(2);
    }
  });

  it('paramsEqual compares every field', () => {
    expect(paramsEqual(DEFAULT_PARAMS, { ...DEFAULT_PARAMS })).toBe(true);
    expect(paramsEqual(DEFAULT_PARAMS, { ...DEFAULT_PARAMS, grain: 26 })).toBe(false);
  });
});
