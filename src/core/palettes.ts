export interface Palette {
  id: string;
  name: string;
  /** Background gradient, top to bottom. */
  background: readonly [string, string];
  /** Vivid colours used for stems, blooms and spores. */
  accents: readonly string[];
  /** Bright highlight used for bloom cores and sparks. */
  ink: string;
}

export const PALETTES = [
  {
    id: 'aurora',
    name: 'Aurora',
    background: ['#050913', '#0c1c2e'],
    accents: ['#3cf2c3', '#2fb4ff', '#8a7dff', '#f05bd6', '#c6ff7a'],
    ink: '#eafff8',
  },
  {
    id: 'ember',
    name: 'Ember',
    background: ['#0e0507', '#2a1018'],
    accents: ['#ff6b3d', '#ffb547', '#ff3d7f', '#ffd9a0', '#c03dff'],
    ink: '#fff3e0',
  },
  {
    id: 'abyss',
    name: 'Abyss',
    background: ['#02060c', '#05253d'],
    accents: ['#00e0ff', '#00ffa3', '#4a7dff', '#9df3ff', '#ff4fa3'],
    ink: '#e6fdff',
  },
  {
    id: 'citrus',
    name: 'Citrus',
    background: ['#090b05', '#1b2611'],
    accents: ['#d4ff3a', '#ffe14d', '#ff8a3d', '#3dffb0', '#f4fff0'],
    ink: '#fbffe8',
  },
  {
    id: 'orchid',
    name: 'Orchid',
    background: ['#0c0614', '#26123d'],
    accents: ['#c77dff', '#ff7ad9', '#7af0ff', '#ffd6f5', '#6b5bff'],
    ink: '#fff0fb',
  },
  {
    id: 'moonlight',
    name: 'Moonlight',
    background: ['#07080d', '#171b28'],
    accents: ['#e8ecf5', '#a9b6d9', '#7f8fb8', '#f3d8a7', '#d0e4ff'],
    ink: '#ffffff',
  },
  {
    id: 'coral',
    name: 'Coral',
    background: ['#06090f', '#102b36'],
    accents: ['#ff7f6b', '#ffc1a6', '#2ee6c7', '#ffe9a8', '#ff4d6d'],
    ink: '#fff6ee',
  },
] as const satisfies readonly Palette[];

export type PaletteId = (typeof PALETTES)[number]['id'];

export const PALETTE_IDS: readonly PaletteId[] = PALETTES.map((p) => p.id);

export function isPaletteId(value: unknown): value is PaletteId {
  return typeof value === 'string' && (PALETTE_IDS as readonly string[]).includes(value);
}

export function getPalette(id: PaletteId): Palette {
  const palette = PALETTES.find((p) => p.id === id);
  if (!palette) throw new Error(`Unknown palette: ${id}`);
  return palette;
}
