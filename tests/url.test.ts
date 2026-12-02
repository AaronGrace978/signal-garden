import { describe, expect, it } from 'vitest';
import type { ArtParams } from '../src/core/params';
import { defaultParams } from '../src/core/presets';
import { buildShareUrl, hasParams, parseParams, serializeParams } from '../src/core/url';

const sample: ArtParams = {
  seed: 'velvet-comet-482',
  palette: 'orchid',
  layout: 'radial',
  format: 'portrait',
  density: 12,
  complexity: 88,
  growth: 0,
  bloom: 100,
  glow: 47,
  grain: 3,
};

describe('serializeParams / parseParams', () => {
  it('round-trips every field', () => {
    expect(parseParams(serializeParams(sample))).toEqual(sample);
    expect(parseParams(`?${serializeParams(sample)}`)).toEqual(sample);
  });

  it('produces a stable, readable query string', () => {
    expect(serializeParams(sample)).toBe(
      'v=1&seed=velvet-comet-482&palette=orchid&layout=radial&format=portrait&density=12&complexity=88&growth=0&bloom=100&glow=47&grain=3',
    );
  });

  it('safely encodes unusual seeds', () => {
    const tricky = { ...sample, seed: 'a&b=c?#✿ 100%' };
    const query = serializeParams(tricky);
    expect(query).not.toContain('#');
    expect(parseParams(query).seed).toBe('a&b=c?#✿-100%');
  });

  it('fills missing fields with defaults', () => {
    const parsed = parseParams('?seed=only-a-seed');
    expect(parsed).toEqual({ ...defaultParams(), seed: 'only-a-seed' });
  });

  it('ignores garbage and clamps out-of-range numbers', () => {
    const parsed = parseParams('palette=nope&layout=<script>&density=9999&glow=-4&grain=abc&format=');
    const defaults = defaultParams();
    expect(parsed.palette).toBe(defaults.palette);
    expect(parsed.layout).toBe(defaults.layout);
    expect(parsed.format).toBe(defaults.format);
    expect(parsed.density).toBe(100);
    expect(parsed.glow).toBe(0);
    expect(parsed.grain).toBe(defaults.grain);
  });

  it('treats an empty query as the default artwork', () => {
    expect(parseParams('')).toEqual(defaultParams());
    expect(hasParams('')).toBe(false);
    expect(hasParams('?utm_source=linkedin')).toBe(false);
    expect(hasParams('?seed=x')).toBe(true);
  });
});

describe('buildShareUrl', () => {
  it('keeps origin and path, replaces the query and drops the hash', () => {
    const url = buildShareUrl('https://example.com/garden/?old=1#about', sample);
    expect(url).toBe(`https://example.com/garden/?${serializeParams(sample)}`);
  });

  it('creates URLs that parse back to the same artwork', () => {
    const url = new URL(buildShareUrl('http://localhost:5173/', sample));
    expect(parseParams(url.search)).toEqual(sample);
  });
});
