import {
  FORMAT_IDS,
  FORMAT_LABELS,
  LAYOUTS,
  LAYOUT_LABELS,
  MAX_SEED_LENGTH,
  NUMERIC_KEYS,
  NUMERIC_META,
  PALETTES,
  PARAM_MAX,
  PARAM_MIN,
  PRESETS,
  findMatchingPreset,
  getPalette,
  parseSeed,
  type ArtParams,
  type NumericKey,
} from '../core';
import { h } from './dom';
import { EXPORT_SIZES, type ExportSizeId } from './exporter';

export interface ControlHandlers {
  /** A parameter changed. `animate` is true for discrete changes worth a grow-in. */
  onChange(patch: Partial<ArtParams>, animate: boolean): void;
  onPreset(id: string): void;
  onNewSeed(): void;
  onReset(): void;
}

export interface Controls {
  sync(params: ArtParams): void;
  exportSize(): ExportSizeId;
}

const gradientFor = (colors: readonly string[]): string =>
  `linear-gradient(135deg, ${colors.map((c, i) => `${c} ${Math.round((i / (colors.length - 1)) * 100)}%`).join(', ')})`;

function radioGroup<T extends string>(
  name: string,
  legend: string,
  options: readonly { value: T; label: string; extra?: Node }[],
  onSelect: (value: T) => void,
  className = 'segmented',
): { fieldset: HTMLFieldSetElement; inputs: Map<T, HTMLInputElement> } {
  const inputs = new Map<T, HTMLInputElement>();
  const list = h('div', { class: className });
  for (const option of options) {
    const input = h('input', {
      type: 'radio',
      name,
      value: option.value,
      class: 'visually-hidden',
      id: `${name}-${option.value}`,
    });
    input.addEventListener('change', () => {
      if (input.checked) onSelect(option.value);
    });
    inputs.set(option.value, input);
    list.append(
      h('label', { for: input.id, class: `${className}-option` }, input, option.extra ?? null, h('span', { class: `${className}-label` }, option.label)),
    );
  }
  const fieldset = h('fieldset', { class: 'group' }, h('legend', { class: 'group-title' }, legend), list);
  return { fieldset, inputs };
}

/** Builds the studio control panel and returns a handle to keep it in sync with state. */
export function createControls(root: HTMLElement, handlers: ControlHandlers): Controls {
  // --- Seed -----------------------------------------------------------------
  const seedInput = h('input', {
    id: 'seed-input',
    type: 'text',
    class: 'seed-input',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    maxlength: MAX_SEED_LENGTH,
    'aria-describedby': 'seed-help',
  });
  let seedTimer: number | undefined;
  const commitSeed = (normalizeField: boolean): void => {
    window.clearTimeout(seedTimer);
    const seed = parseSeed(seedInput.value);
    if (seed) handlers.onChange({ seed }, false);
    if (normalizeField && seed) seedInput.value = seed;
  };
  seedInput.addEventListener('input', () => {
    window.clearTimeout(seedTimer);
    seedTimer = window.setTimeout(() => commitSeed(false), 220);
  });
  seedInput.addEventListener('change', () => commitSeed(true));
  seedInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') commitSeed(true);
  });

  const seedSection = h(
    'section',
    { class: 'group', 'aria-labelledby': 'seed-title' },
    h('h2', { class: 'group-title', id: 'seed-title' }, h('label', { for: 'seed-input' }, 'Seed')),
    h(
      'div',
      { class: 'seed-row' },
      seedInput,
      h(
        'button',
        { type: 'button', class: 'icon-btn', 'aria-label': 'Grow a new random seed', title: 'New seed (R)', onclick: () => handlers.onNewSeed() },
        diceIcon(),
      ),
    ),
    h('p', { class: 'help', id: 'seed-help' }, 'Any word or phrase. Same seed + settings = same artwork.'),
  );

  // --- Presets --------------------------------------------------------------
  const presets = radioGroup(
    'preset',
    'Presets',
    PRESETS.map((p, i) => ({
      value: p.id,
      label: p.name,
      extra: h(
        'span',
        { class: 'preset-visual', 'aria-hidden': 'true' },
        h('span', { class: 'preset-chip', style: `background:${gradientFor(getPalette(p.settings.palette).accents)}` }),
        h('span', { class: 'preset-key' }, String(i + 1)),
      ),
    })),
    (id) => handlers.onPreset(id),
    'presets',
  );
  // Descriptions for screen readers and hover.
  PRESETS.forEach((p) => {
    const input = presets.inputs.get(p.id);
    const label = input?.parentElement;
    if (input && label) {
      const descId = `preset-desc-${p.id}`;
      label.append(h('span', { class: 'presets-desc', id: descId }, p.description));
      input.setAttribute('aria-describedby', descId);
    }
  });

  // --- Palette ----------------------------------------------------------------
  const palettes = radioGroup(
    'palette',
    'Palette',
    PALETTES.map((p) => ({
      value: p.id,
      label: p.name,
      extra: h('span', { class: 'swatch-chip', 'aria-hidden': 'true', style: `background:${gradientFor(p.accents)}` }),
    })),
    (palette) => handlers.onChange({ palette }, true),
    'swatches',
  );

  // --- Layout & format ----------------------------------------------------------
  const layouts = radioGroup(
    'layout',
    'Layout',
    LAYOUTS.map((value) => ({ value, label: LAYOUT_LABELS[value] })),
    (layout) => handlers.onChange({ layout }, true),
  );
  const formats = radioGroup(
    'format',
    'Format',
    FORMAT_IDS.map((value) => ({ value, label: FORMAT_LABELS[value] })),
    (format) => handlers.onChange({ format }, true),
    'segmented',
  );
  formats.fieldset.classList.add('group--formats');

  // --- Sliders ------------------------------------------------------------------
  const sliders = new Map<NumericKey, { input: HTMLInputElement; output: HTMLOutputElement }>();
  const sliderSection = h('fieldset', { class: 'group' }, h('legend', { class: 'group-title' }, 'Shape'));
  for (const key of NUMERIC_KEYS) {
    const meta = NUMERIC_META[key];
    const id = `param-${key}`;
    const input = h('input', {
      id,
      type: 'range',
      min: PARAM_MIN,
      max: PARAM_MAX,
      step: 1,
      class: 'range',
      'aria-describedby': `${id}-hint`,
    });
    const output = h('output', { for: id, class: 'range-value', 'aria-hidden': 'true' });
    input.addEventListener('input', () => {
      const value = Number(input.value);
      output.textContent = String(value);
      input.style.setProperty('--fill', `${value}%`);
      handlers.onChange({ [key]: value }, false);
    });
    sliders.set(key, { input, output });
    sliderSection.append(
      h(
        'div',
        { class: 'slider' },
        h('div', { class: 'slider-head' }, h('label', { for: id }, meta.label), output),
        input,
        h('span', { class: 'visually-hidden', id: `${id}-hint` }, meta.hint),
      ),
    );
  }

  // --- Export size -------------------------------------------------------------
  let exportSize: ExportSizeId = '4k';
  const exportGroup = radioGroup(
    'export-size',
    'Export resolution',
    EXPORT_SIZES.map((s) => ({ value: s.id, label: `${s.label} · ${s.longEdge}px` })),
    (value) => {
      exportSize = value;
    },
  );
  exportGroup.inputs.get(exportSize)!.checked = true;

  const resetButton = h(
    'button',
    { type: 'button', class: 'btn btn--ghost btn--block', onclick: () => handlers.onReset() },
    'Reset settings',
  );

  root.append(
    h('div', { class: 'panel-scroll' },
      seedSection,
      presets.fieldset,
      palettes.fieldset,
      layouts.fieldset,
      formats.fieldset,
      sliderSection,
      exportGroup.fieldset,
      h('div', { class: 'group group--footer' }, resetButton,
        h('p', { class: 'help' }, 'Reset restores the last preset you chose and keeps your seed.')),
    ),
  );

  return {
    sync(params) {
      if (document.activeElement !== seedInput) seedInput.value = params.seed;
      const preset = findMatchingPreset(params);
      for (const [id, input] of presets.inputs) input.checked = id === preset?.id;
      for (const [id, input] of palettes.inputs) input.checked = id === params.palette;
      for (const [id, input] of layouts.inputs) input.checked = id === params.layout;
      for (const [id, input] of formats.inputs) input.checked = id === params.format;
      for (const [key, { input, output }] of sliders) {
        const value = String(params[key]);
        if (input.value !== value) input.value = value;
        output.textContent = value;
        input.style.setProperty('--fill', `${params[key]}%`);
      }
    },
    exportSize: () => exportSize,
  };
}

function diceIcon(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML =
    '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.3"/><circle cx="15.5" cy="15.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/>';
  return svg;
}
