/**
 * A Scene is a pure, resolution-independent description of an artwork.
 * Coordinates use a unit space where width = 1 and height = the format's aspect
 * (height / width), so the same scene renders identically at any pixel size.
 */

export interface Orb {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
}

export interface Stem {
  /** Flat list of points: [x0, y0, x1, y1, ...]. */
  points: number[];
  width: number;
  color: string;
  alpha: number;
  /** Background stems are thinner, dimmer and drawn first. */
  layer: 'back' | 'front';
  /** Animation start, 0–1 of the overall grow-in. */
  delay: number;
}

export interface Bloom {
  x: number;
  y: number;
  radius: number;
  petals: number;
  rotation: number;
  petalColor: string;
  coreColor: string;
  alpha: number;
  /** Number of concentric "signal" rings radiating from the bloom. */
  rings: number;
  delay: number;
}

export interface Spore {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
  delay: number;
}

export interface Scene {
  width: number;
  height: number;
  background: readonly [string, string];
  orbs: Orb[];
  stems: Stem[];
  blooms: Bloom[];
  spores: Spore[];
  /** 0–1 intensity of the additive glow pass. */
  glow: number;
  /** 0–1 intensity of the film-grain overlay. */
  grain: number;
  /** Seed for render-time texture (grain), derived from the artwork seed. */
  textureSeed: number;
}
