import { describe, expect, it } from 'vitest';
import { MAX_SEED_LENGTH, parseSeed, randomSeed, seedToNumber } from '../src/core/seed';

describe('parseSeed', () => {
  it('normalises case and surrounding whitespace', () => {
    expect(parseSeed('  Velvet-Comet  ')).toBe('velvet-comet');
  });

  it('collapses internal whitespace into single dashes', () => {
    expect(parseSeed('hello   quiet\tworld')).toBe('hello-quiet-world');
  });

  it('strips control characters', () => {
    expect(parseSeed('fern\u0000\u0007moss')).toBe('fernmoss');
  });

  it('accepts unicode and punctuation', () => {
    expect(parseSeed('Ünïcode ✿ garden!')).toBe('ünïcode-✿-garden!');
  });

  it('accepts finite numbers', () => {
    expect(parseSeed(42)).toBe('42');
    expect(parseSeed(3.9)).toBe('3');
    expect(parseSeed(Number.NaN)).toBeNull();
  });

  it('truncates to the maximum length', () => {
    const seed = parseSeed('x'.repeat(200));
    expect(seed).toHaveLength(MAX_SEED_LENGTH);
  });

  it('rejects empty and non-string input', () => {
    expect(parseSeed('')).toBeNull();
    expect(parseSeed('   ')).toBeNull();
    expect(parseSeed('---')).toBeNull();
    expect(parseSeed(null)).toBeNull();
    expect(parseSeed(undefined)).toBeNull();
    expect(parseSeed({})).toBeNull();
  });

  it('is idempotent', () => {
    for (const raw of ['A b C', 'velvet-comet-482', '  ✿  ', 'MiXeD_case']) {
      const once = parseSeed(raw);
      expect(parseSeed(once)).toBe(once);
    }
  });
});

describe('seedToNumber', () => {
  it('maps seeds to stable 32-bit numbers', () => {
    expect(seedToNumber('first-light')).toBe(seedToNumber('first-light'));
    expect(seedToNumber('first-light')).not.toBe(seedToNumber('first-light-2'));
    expect(seedToNumber('abc')).toBeLessThan(2 ** 32);
  });
});

describe('randomSeed', () => {
  it('creates friendly adjective-noun-number seeds', () => {
    for (let i = 0; i < 50; i++) {
      expect(randomSeed()).toMatch(/^[a-z]+-[a-z]+-\d{3}$/);
    }
  });

  it('is deterministic with an injected random source', () => {
    const fixed = (): (() => number) => {
      let i = 0;
      const values = [0.1, 0.5, 0.25];
      return () => values[i++ % values.length]!;
    };
    expect(randomSeed(fixed())).toBe(randomSeed(fixed()));
  });

  it('always produces seeds that survive parsing unchanged', () => {
    for (let i = 0; i < 50; i++) {
      const seed = randomSeed();
      expect(parseSeed(seed)).toBe(seed);
    }
  });
});
