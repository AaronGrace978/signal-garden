import type { PaletteId } from './palettes';
import type { ArtParams, Layout } from './params';
import { DEFAULT_PARAMS } from './params';

/** A preset defines everything about a look except the seed and output format. */
export type PresetSettings = Omit<ArtParams, 'seed' | 'format'>;

export interface Preset {
  id: string;
  name: string;
  description: string;
  settings: PresetSettings;
}

const preset = (
  id: string,
  name: string,
  description: string,
  palette: PaletteId,
  layout: Layout,
  [density, complexity, growth, bloom, glow, grain]: [number, number, number, number, number, number],
): Preset => ({
  id,
  name,
  description,
  settings: { palette, layout, density, complexity, growth, bloom, glow, grain },
});

export const PRESETS: readonly Preset[] = [
  preset('aurora-meadow', 'Aurora Meadow', 'Luminous stems rising under a polar sky.', 'aurora', 'meadow', [60, 45, 70, 55, 60, 25]),
  preset('ember-radio', 'Ember Radio', 'A warm transmission blooming from the centre.', 'ember', 'radial', [70, 55, 65, 40, 70, 30]),
  preset('deep-signal', 'Deep Signal', 'Bioluminescent currents drifting in dark water.', 'abyss', 'drift', [80, 65, 50, 25, 75, 20]),
  preset('citrus-static', 'Citrus Static', 'Zesty, turbulent interference patterns.', 'citrus', 'drift', [55, 85, 40, 60, 40, 45]),
  preset('orchid-bloom', 'Orchid Bloom', 'A dense radial flower of violet signals.', 'orchid', 'radial', [45, 35, 75, 85, 55, 20]),
  preset('moon-orchard', 'Moon Orchard', 'Quiet silver growth, like a long exposure.', 'moonlight', 'meadow', [40, 30, 85, 70, 35, 50]),
  preset('coral-reef', 'Coral Reef', 'Swaying warm fronds on a teal tide.', 'coral', 'meadow', [85, 70, 55, 45, 50, 30]),
];

export const DEFAULT_PRESET_ID = 'aurora-meadow';

export function getPreset(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}

/** Applies a preset's look while keeping the current seed and format. */
export function applyPreset(params: ArtParams, presetId: string): ArtParams {
  const found = getPreset(presetId);
  if (!found) return { ...params };
  return { ...params, ...found.settings };
}

/** Returns the preset whose settings exactly match, or `undefined` for custom looks. */
export function findMatchingPreset(params: ArtParams): Preset | undefined {
  return PRESETS.find((p) =>
    (Object.keys(p.settings) as (keyof PresetSettings)[]).every(
      (key) => p.settings[key] === params[key],
    ),
  );
}

/** The studio's starting state: default seed and format with the default preset applied. */
export function defaultParams(): ArtParams {
  return applyPreset({ ...DEFAULT_PARAMS }, DEFAULT_PRESET_ID);
}
