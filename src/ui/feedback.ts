import { byId } from './dom';

let toastTimer: number | undefined;

/** Shows a short, polite status message (also announced to screen readers). */
export function toast(message: string, tone: 'info' | 'error' = 'info'): void {
  const el = byId('toast');
  window.clearTimeout(toastTimer);
  el.textContent = message;
  el.dataset.tone = tone;
  el.classList.add('is-visible');
  toastTimer = window.setTimeout(() => el.classList.remove('is-visible'), 2600);
}

/** Announces a message to assistive technology without showing a toast. */
export function announce(message: string): void {
  const el = byId('announcer');
  el.textContent = '';
  // A fresh text node on the next frame makes repeated messages announce reliably.
  window.requestAnimationFrame(() => {
    el.textContent = message;
  });
}
