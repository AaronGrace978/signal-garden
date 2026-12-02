import { describe, expect, it } from 'vitest';
import { generateScene } from '../src/core/generate';
import { defaultParams } from '../src/core/presets';
import { buildRibbon, phase, renderScene } from '../src/core/render';
import { exportDimensions, exportFilename } from '../src/ui/exporter';

/** A recording stand-in for CanvasRenderingContext2D. */
function recordingContext(): { ctx: CanvasRenderingContext2D; log: string[] } {
  const log: string[] = [];
  const fmt = (v: unknown): string => (typeof v === 'number' ? v.toFixed(5) : typeof v === 'object' ? '{obj}' : String(v));
  const gradient = { addColorStop: (o: number, c: string) => log.push(`stop ${fmt(o)} ${c}`) };
  const target: Record<string, unknown> = {
    createLinearGradient: (...args: unknown[]) => (log.push(`linear ${args.map(fmt).join(',')}`), gradient),
    createRadialGradient: (...args: unknown[]) => (log.push(`radial ${args.map(fmt).join(',')}`), gradient),
    createPattern: () => null,
  };
  const ctx = new Proxy(target, {
    get(t, prop: string) {
      if (prop in t) return t[prop];
      return (...args: unknown[]) => {
        log.push(`${prop}(${args.map(fmt).join(',')})`);
      };
    },
    set(t, prop: string, value: unknown) {
      log.push(`${prop}=${fmt(value)}`);
      t[`_${prop}`] = value;
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
}

describe('renderScene', () => {
  it('issues identical drawing commands for identical scenes', () => {
    const a = recordingContext();
    const b = recordingContext();
    renderScene(a.ctx, generateScene(defaultParams()), 640);
    renderScene(b.ctx, generateScene(defaultParams()), 640);
    expect(a.log.length).toBeGreaterThan(1000);
    expect(a.log).toEqual(b.log);
  });

  it('draws less while the grow-in animation is early', () => {
    const early = recordingContext();
    const done = recordingContext();
    const scene = generateScene(defaultParams());
    renderScene(early.ctx, scene, 320, { progress: 0.1 });
    renderScene(done.ctx, scene, 320, { progress: 1 });
    expect(early.log.length).toBeLessThan(done.log.length);
  });
});

describe('render helpers', () => {
  it('phase eases from 0 to 1 within its window', () => {
    expect(phase(0, 0.2, 0.5)).toBe(0);
    expect(phase(0.7, 0.2, 0.5)).toBe(1);
    const mid = phase(0.45, 0.2, 0.5);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });

  it('buildRibbon outlines both sides of the stem', () => {
    const points = [0, 0, 1, 0, 2, 0];
    const outline = buildRibbon(points, 3, 0.2);
    expect(outline).toHaveLength(12);
    // Root is full width (±0.1), tip tapers to 20%.
    expect(outline[1]).toBeCloseTo(0.1);
    expect(outline[5]).toBeCloseTo(0.02);
  });
});

describe('export helpers', () => {
  it('fixes the long edge for every orientation', () => {
    expect(exportDimensions(2 / 3, 4096)).toEqual({ width: 4096, height: 2731 });
    expect(exportDimensions(1, 2048)).toEqual({ width: 2048, height: 2048 });
    expect(exportDimensions(5 / 4, 4096)).toEqual({ width: 3277, height: 4096 });
  });

  it('builds safe, descriptive filenames', () => {
    const name = exportFilename({ ...defaultParams(), seed: 'a/b ✿ c' }, 10, 20);
    expect(name).toBe('signal-garden_a-b-c_aurora-meadow_10x20.png');
  });
});
