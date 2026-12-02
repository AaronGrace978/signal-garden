import { describe, expect, it } from 'vitest';
import { generateScene, sceneFingerprint, stemCount } from '../src/core/generate';
import { FORMATS, LAYOUTS, type ArtParams } from '../src/core/params';
import { PRESETS, applyPreset, defaultParams } from '../src/core/presets';

const base = (overrides: Partial<ArtParams> = {}): ArtParams => ({ ...defaultParams(), ...overrides });

describe('generateScene determinism', () => {
  it('produces identical scenes for identical params', () => {
    for (const preset of PRESETS) {
      const params = applyPreset(base({ seed: 'determinism' }), preset.id);
      expect(generateScene(params)).toEqual(generateScene({ ...params }));
    }
  });

  it('locks in the default artwork (update intentionally if the algorithm changes)', () => {
    expect(sceneFingerprint(generateScene(defaultParams()))).toMatchInlineSnapshot(`"stems:226|points:15189|blooms:75|spores:208|orbs:5|sum:59666.8343"`);
  });

  it('produces different scenes for different seeds', () => {
    const a = sceneFingerprint(generateScene(base({ seed: 'alpha' })));
    const b = sceneFingerprint(generateScene(base({ seed: 'beta' })));
    expect(a).not.toBe(b);
  });

  it('treats equivalent seed spellings as the same seed', () => {
    expect(generateScene(base({ seed: '  Quiet Fern ' }))).toEqual(generateScene(base({ seed: 'quiet-fern' })));
  });

  it('does not depend on Math.random', () => {
    const original = Math.random;
    try {
      Math.random = () => 0.5;
      const a = generateScene(base());
      Math.random = () => 0.123;
      const b = generateScene(base());
      expect(a).toEqual(b);
    } finally {
      Math.random = original;
    }
  });
});

describe('generateScene parameters', () => {
  it('more density means more stems and spores', () => {
    const sparse = generateScene(base({ density: 5 }));
    const dense = generateScene(base({ density: 95 }));
    expect(dense.stems.length).toBeGreaterThan(sparse.stems.length * 3);
    expect(dense.spores.length).toBeGreaterThan(sparse.spores.length);
    expect(stemCount(100)).toBeGreaterThan(stemCount(0));
  });

  it('raising density keeps existing stems in place (stable per-stem streams)', () => {
    const low = generateScene(base({ density: 20 }));
    const high = generateScene(base({ density: 80 }));
    const firstLow = low.stems[0]!;
    const match = high.stems.find((s) => s.points[0] === firstLow.points[0] && s.points[1] === firstLow.points[1]);
    expect(match).toBeDefined();
  });

  it('more bloom means more flowers', () => {
    const few = generateScene(base({ bloom: 0 }));
    const many = generateScene(base({ bloom: 100 }));
    expect(many.blooms.length).toBeGreaterThan(few.blooms.length * 2);
  });

  it('more growth means longer stems', () => {
    const avg = (p: ArtParams): number => {
      const s = generateScene(p).stems;
      return s.reduce((sum, stem) => sum + stem.points.length, 0) / s.length;
    };
    expect(avg(base({ growth: 95 }))).toBeGreaterThan(avg(base({ growth: 5 })));
  });

  it('matches the requested format aspect', () => {
    for (const [format, aspect] of Object.entries(FORMATS)) {
      const scene = generateScene(base({ format: format as ArtParams['format'] }));
      expect(scene.width).toBe(1);
      expect(scene.height).toBeCloseTo(aspect);
    }
  });

  it('keeps all geometry finite and near the canvas for every layout', () => {
    for (const layout of LAYOUTS) {
      for (const format of Object.keys(FORMATS) as ArtParams['format'][]) {
        const scene = generateScene(base({ layout, format, density: 70, complexity: 90 }));
        expect(scene.stems.length).toBeGreaterThan(0);
        for (const stem of scene.stems) {
          expect(stem.points.length % 2).toBe(0);
          for (let i = 0; i < stem.points.length; i += 2) {
            const x = stem.points[i]!;
            const y = stem.points[i + 1]!;
            expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
            expect(x).toBeGreaterThan(-0.1);
            expect(x).toBeLessThan(1.1);
            expect(y).toBeGreaterThan(-0.1);
            expect(y).toBeLessThan(scene.height + 0.1);
          }
        }
        for (const bloom of scene.blooms) expect(bloom.radius).toBeGreaterThan(0);
      }
    }
  });

  it('gives every preset a distinct look for the same seed', () => {
    const prints = PRESETS.map((p) => sceneFingerprint(generateScene(applyPreset(base({ seed: 'shared' }), p.id))));
    expect(new Set(prints).size).toBe(PRESETS.length);
  });
});
