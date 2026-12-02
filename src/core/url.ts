import type { ArtParams } from './params';
import { NUMERIC_KEYS, normalizeParams } from './params';
import { defaultParams } from './presets';

/** Bumped if the URL schema ever changes incompatibly. */
export const URL_SCHEMA_VERSION = '1';

const FIELD_ORDER: readonly (keyof ArtParams)[] = [
  'seed',
  'palette',
  'layout',
  'format',
  ...NUMERIC_KEYS,
];

/** Serialises parameters to a stable, human-readable query string (no leading `?`). */
export function serializeParams(params: ArtParams): string {
  const query = new URLSearchParams();
  query.set('v', URL_SCHEMA_VERSION);
  for (const key of FIELD_ORDER) query.set(key, String(params[key]));
  return query.toString();
}

/**
 * Parses a query string (with or without `?`) into a complete parameter set.
 * Missing or invalid values fall back to the studio defaults, so any URL is safe to open.
 */
export function parseParams(search: string): ArtParams {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const raw: Partial<Record<keyof ArtParams, unknown>> = {};
  for (const key of FIELD_ORDER) {
    const value = query.get(key);
    if (value !== null) raw[key] = value;
  }
  return normalizeParams(raw, defaultParams());
}

/** True when the query string carries any artwork parameter. */
export function hasParams(search: string): boolean {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  return FIELD_ORDER.some((key) => query.has(key));
}

/** Builds an absolute share URL for `params`, preserving origin and path but dropping any hash. */
export function buildShareUrl(currentHref: string, params: ArtParams): string {
  const url = new URL(currentHref);
  url.search = serializeParams(params);
  url.hash = '';
  return url.toString();
}
