import {
  DEFAULT_PRESET_ID,
  FORMAT_LABELS,
  LAYOUT_LABELS,
  PRESETS,
  applyPreset,
  buildShareUrl,
  defaultParams,
  findMatchingPreset,
  generateScene,
  getPalette,
  getPreset,
  hasParams,
  paramsEqual,
  parseParams,
  remixParams,
  serializeParams,
  withNewSeed,
  type ArtParams,
} from '../core';
import { CanvasView } from './canvas-view';
import { createControls } from './controls';
import { byId, prefersReducedMotion, storage } from './dom';
import { EXPORT_SIZES, exportPng } from './exporter';
import { announce, toast } from './feedback';
import { copyText } from './share';

const ONBOARDING_KEY = 'signal-garden:onboarded';

/** Wires the pure engine (src/core) to the DOM. All app state lives here. */
export function startApp(): void {
  let params: ArtParams = hasParams(window.location.search)
    ? parseParams(window.location.search)
    : defaultParams();
  let basePresetId = findMatchingPreset(params)?.id ?? DEFAULT_PRESET_ID;
  let urlTimer: number | undefined;
  let exporting = false;

  const canvas = byId<HTMLCanvasElement>('art');
  const view = new CanvasView(byId('canvas-wrap'), byId('frame'), canvas, () => !prefersReducedMotion());
  const caption = byId('caption');
  const exportButton = byId<HTMLButtonElement>('action-export');

  const controls = createControls(byId('controls'), {
    onChange: (patch, animate) => update({ ...params, ...patch }, animate),
    onPreset: (id) => {
      basePresetId = id;
      update(applyPreset(params, id), true);
      announce(`Preset: ${getPreset(id)?.name ?? id}`);
    },
    onNewSeed: newSeed,
    onReset: reset,
  });

  function update(next: ArtParams, animate: boolean, force = false): void {
    if (!force && paramsEqual(next, params)) return;
    params = next;
    view.show(generateScene(params), animate);
    controls.sync(params);
    refreshChrome();
    scheduleUrlUpdate();
  }

  function refreshChrome(): void {
    const preset = findMatchingPreset(params);
    const palette = getPalette(params.palette);
    const look = preset ? preset.name : 'Custom';
    caption.replaceChildren(
      Object.assign(document.createElement('span'), { className: 'caption-seed', textContent: params.seed }),
      Object.assign(document.createElement('span'), {
        className: 'caption-meta',
        textContent: `${look} · ${palette.name} · ${LAYOUT_LABELS[params.layout]} · ${FORMAT_LABELS[params.format]}`,
      }),
    );
    canvas.setAttribute(
      'aria-label',
      `Generative artwork grown from seed “${params.seed}”: ${look} look, ${palette.name} palette, ${LAYOUT_LABELS[params.layout].toLowerCase()} layout.`,
    );
    // Let the interface pick up the artwork's colours.
    const root = document.documentElement.style;
    palette.accents.slice(0, 3).forEach((color, i) => root.setProperty(`--accent-${i + 1}`, color));
  }

  function scheduleUrlUpdate(): void {
    window.clearTimeout(urlTimer);
    urlTimer = window.setTimeout(() => {
      const query = `?${serializeParams(params)}`;
      if (window.location.search !== query) {
        window.history.replaceState(null, '', `${window.location.pathname}${query}`);
      }
    }, 150);
  }

  function newSeed(): void {
    update(withNewSeed(params), true);
    announce(`New seed: ${params.seed}`);
  }

  function remix(): void {
    update(remixParams(params), true);
    announce(`Remixed. Seed ${params.seed}, ${getPalette(params.palette).name} palette.`);
  }

  function reset(): void {
    const restored = applyPreset(params, basePresetId);
    update(restored, true);
    toast(`Settings reset to ${getPreset(basePresetId)?.name ?? 'defaults'}`);
  }

  async function copyLink(): Promise<void> {
    const url = buildShareUrl(window.location.href, params);
    const ok = await copyText(url);
    if (ok) toast('Link copied — it reproduces this exact artwork');
    else toast('Could not copy automatically. The address bar has the share link.', 'error');
  }

  async function exportImage(): Promise<void> {
    if (exporting) return;
    exporting = true;
    const label = exportButton.querySelector('span');
    const original = label?.textContent ?? 'Export PNG';
    exportButton.disabled = true;
    exportButton.setAttribute('aria-busy', 'true');
    if (label) label.textContent = 'Exporting…';
    try {
      const size = EXPORT_SIZES.find((s) => s.id === controls.exportSize()) ?? EXPORT_SIZES[0];
      const { width, height } = await exportPng(params, size.longEdge);
      toast(`Exported ${width} × ${height} PNG`);
    } catch (error) {
      console.error(error);
      toast(error instanceof Error ? error.message : 'Export failed', 'error');
    } finally {
      exporting = false;
      exportButton.disabled = false;
      exportButton.removeAttribute('aria-busy');
      if (label) label.textContent = original;
    }
  }

  // --- Toolbar ---------------------------------------------------------------
  byId('action-seed').addEventListener('click', newSeed);
  byId('action-remix').addEventListener('click', remix);
  byId('action-link').addEventListener('click', () => void copyLink());
  exportButton.addEventListener('click', () => void exportImage());

  // --- About dialog ----------------------------------------------------------
  const about = byId<HTMLDialogElement>('about');
  const aboutOpen = byId('about-open');
  byId('app-version').textContent = __APP_VERSION__;
  const openAbout = (): void => {
    if (!about.open) about.showModal();
  };
  aboutOpen.addEventListener('click', openAbout);
  byId('about-close').addEventListener('click', () => about.close());
  about.addEventListener('click', (event) => {
    // Clicking the backdrop (the dialog element itself) closes it.
    if (event.target === about) about.close();
  });
  about.addEventListener('close', () => aboutOpen.focus());

  // --- Onboarding ------------------------------------------------------------
  const hint = byId('onboarding');
  if (!storage.get(ONBOARDING_KEY)) hint.hidden = false;
  byId('onboarding-dismiss').addEventListener('click', () => {
    hint.hidden = true;
    storage.set(ONBOARDING_KEY, '1');
    canvas.closest<HTMLElement>('.stage')?.querySelector<HTMLElement>('#action-seed')?.focus();
  });

  // --- Keyboard shortcuts ----------------------------------------------------
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (about.open) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input[type="text"], input:not([type]), textarea, select, [contenteditable="true"]')) return;

    const key = event.key.toLowerCase();
    const presetIndex = Number.parseInt(event.key, 10);
    if (key === 'r') newSeed();
    else if (key === 'm') remix();
    else if (key === 'e' && !event.repeat) void exportImage();
    else if (key === 'l' && !event.repeat) void copyLink();
    else if (event.key === '?') openAbout();
    else if (presetIndex >= 1 && presetIndex <= PRESETS.length) {
      const preset = PRESETS[presetIndex - 1]!;
      basePresetId = preset.id;
      update(applyPreset(params, preset.id), true);
      announce(`Preset: ${preset.name}`);
    } else return;
    event.preventDefault();
  });

  // --- First paint -----------------------------------------------------------
  controls.sync(params);
  refreshChrome();
  view.show(generateScene(params), true);
  if (hasParams(window.location.search)) scheduleUrlUpdate(); // normalise any hand-edited URL
}
