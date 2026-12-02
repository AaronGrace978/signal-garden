import { describe, expect, it } from 'vitest';
import { Random, hashString } from '../src/core/rng';
import { createNoise2D, fbm } from '../src/core/noise';

describe('hashString', () => {
  it('is stable and returns unsigned 32-bit integers', () => {
    expect(hashString('signal')).toBe(hashString('signal'));
    const h = hashString('garden');
    expect(Number.isInteger(h)).toBe(true);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(2 ** 32);
  });

  it('spreads similar inputs apart', () => {
    expect(hashString('seed-1')).not.toBe(hashString('seed-2'));
    expect(hashString('')).not.toBe(hashString(' '));
  });
});

describe('Random', () => {
  it('produces identical sequences for identical seeds', () => {
    const a = new Random(42);
    const b = new Random(42);
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('produces different sequences for different seeds', () => {
    const a = Array.from({ length: 10 }, (_, i, r = new Random(1)) => r.next() + i);
    const b = Array.from({ length: 10 }, (_, i, r = new Random(2)) => r.next() + i);
    expect(a).not.toEqual(b);
  });

  it('keeps values within requested bounds', () => {
    const rng = new Random(7);
    for (let i = 0; i < 2000; i++) {
      const f = rng.next();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const r = rng.range(-3, 5);
      expect(r).toBeGreaterThanOrEqual(-3);
      expect(r).toBeLessThan(5);
      const n = rng.int(2, 4);
      expect([2, 3, 4]).toContain(n);
    }
  });

  it('covers the full integer range roughly uniformly', () => {
    const rng = new Random(99);
    const counts = [0, 0, 0, 0, 0];
    for (let i = 0; i < 5000; i++) counts[rng.int(0, 4)]!++;
    for (const c of counts) expect(c).toBeGreaterThan(850);
  });

  it('forks independent but reproducible streams', () => {
    const root = new Random(123);
    const x1 = root.fork('stems').next();
    const x2 = new Random(123).fork('stems').next();
    expect(x1).toBe(x2);
    expect(root.fork('stems').next()).not.toBe(root.fork('blooms').next());
    // Forking does not advance the parent stream.
    const parent = new Random(5);
    parent.fork('a');
    expect(parent.next()).toBe(new Random(5).next());
  });

  it('rejects picking from an empty list', () => {
    expect(() => new Random(1).pick([])).toThrow();
  });
});

describe('noise', () => {
  it('is deterministic for the same RNG seed and bounded', () => {
    const n1 = createNoise2D(new Random(10));
    const n2 = createNoise2D(new Random(10));
    for (let i = 0; i < 200; i++) {
      const x = i * 0.137;
      const y = i * 0.291;
      expect(n1(x, y)).toBe(n2(x, y));
      expect(Math.abs(fbm(n1, x, y, 4))).toBeLessThanOrEqual(1.5);
    }
  });
});
