import { generateScene, renderScene, type ArtParams } from '../core';

export const EXPORT_SIZES = [
  { id: '2k', label: '2K', longEdge: 2048 },
  { id: '4k', label: '4K', longEdge: 4096 },
] as const;
export type ExportSizeId = (typeof EXPORT_SIZES)[number]['id'];

/** Pixel dimensions for an export: the long edge is fixed, the other follows the format. */
export function exportDimensions(aspect: number, longEdge: number): { width: number; height: number } {
  const width = aspect <= 1 ? longEdge : Math.round(longEdge / aspect);
  return { width, height: Math.round(width * aspect) };
}

export function exportFilename(params: ArtParams, width: number, height: number): string {
  const safeSeed = params.seed.replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '') || 'seed';
  return `signal-garden_${safeSeed}_${params.palette}-${params.layout}_${width}x${height}.png`;
}

/** Renders the artwork at high resolution off-screen and downloads it as a PNG. */
export async function exportPng(params: ArtParams, longEdge: number): Promise<{ width: number; height: number }> {
  const scene = generateScene(params);
  const { width, height } = exportDimensions(scene.height, longEdge);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available in this browser.');

  // Yield a frame so the "Exporting…" state can paint before the heavy render.
  await new Promise((resolve) => requestAnimationFrame(resolve));
  renderScene(ctx, scene, width);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The browser could not encode the PNG (it may be too large).');

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = exportFilename(params, width, height);
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  // Release the large backing store promptly.
  canvas.width = canvas.height = 0;
  return { width, height };
}
