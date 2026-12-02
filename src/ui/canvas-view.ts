import { renderScene, type Scene } from '../core';

const GROW_DURATION_MS = 1500;
const MAX_BACKING_WIDTH = 3200;
const MOBILE_QUERY = '(max-width: 899px)';

/**
 * Owns the on-screen canvas: fits it to the available space at the device pixel
 * ratio, coalesces redraws into animation frames and plays the grow-in animation.
 */
export class CanvasView {
  private scene: Scene | null = null;
  private progress = 1;
  private animationStart = 0;
  private animating = false;
  private frameRequest = 0;
  private aspect = 0;

  constructor(
    private readonly wrap: HTMLElement,
    private readonly frame: HTMLElement,
    private readonly canvas: HTMLCanvasElement,
    private readonly allowMotion: () => boolean,
  ) {
    const observer = new ResizeObserver(() => this.layout());
    observer.observe(wrap);
    window.addEventListener('resize', () => this.layout());
  }

  show(scene: Scene, animate: boolean): void {
    this.scene = scene;
    if (scene.height !== this.aspect) {
      this.aspect = scene.height;
      this.layout();
    }
    if (animate && this.allowMotion()) {
      this.progress = 0;
      this.animationStart = performance.now();
      this.animating = true;
    } else {
      this.animating = false;
      this.progress = 1;
    }
    this.requestDraw();
  }

  /** Sizes the frame to fit its container while preserving the artwork's aspect. */
  private layout(): void {
    if (!this.aspect) return;
    const style = getComputedStyle(this.wrap);
    const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const availableWidth = Math.max(120, this.wrap.clientWidth - padX);
    const isMobile = window.matchMedia(MOBILE_QUERY).matches;
    const availableHeight = isMobile
      ? Math.max(200, window.innerHeight * 0.72)
      : Math.max(120, this.wrap.clientHeight - padY);

    let cssWidth = availableWidth;
    let cssHeight = cssWidth * this.aspect;
    if (cssHeight > availableHeight) {
      cssHeight = availableHeight;
      cssWidth = cssHeight / this.aspect;
    }
    cssWidth = Math.floor(cssWidth);
    cssHeight = Math.floor(cssWidth * this.aspect);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const backingWidth = Math.min(MAX_BACKING_WIDTH, Math.round(cssWidth * dpr));
    const backingHeight = Math.round(backingWidth * this.aspect);

    const widthPx = `${cssWidth}px`;
    const heightPx = `${cssHeight}px`;
    if (this.frame.style.width !== widthPx) this.frame.style.width = widthPx;
    if (this.frame.style.height !== heightPx) this.frame.style.height = heightPx;
    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
      this.requestDraw();
    }
  }

  private requestDraw(): void {
    if (this.frameRequest) return;
    this.frameRequest = requestAnimationFrame((now) => {
      this.frameRequest = 0;
      this.draw(now);
    });
  }

  private draw(now: number): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx || !this.scene) return;
    if (this.animating) {
      this.progress = Math.min(1, (now - this.animationStart) / GROW_DURATION_MS);
      if (this.progress >= 1) this.animating = false;
    }
    renderScene(ctx, this.scene, this.canvas.width, { progress: this.progress });
    if (this.animating) this.requestDraw();
  }
}
