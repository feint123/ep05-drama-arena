/**
 * Manages responsive DPR-aware Canvas sizing and Bilibili Toy safe-area insets.
 */
export class StageViewport {
  constructor(canvas, { maxDpr = 2 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.maxDpr = maxDpr;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.safeTop = 0;
    this.safeBottom = 0;
    this._listeners = new Set();

    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    canvas.style.webkitUserSelect = 'none';

    this._onResize = this.resize.bind(this);
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  setSafeArea({ top = 0, bottom = 0 } = {}) {
    this.safeTop = Math.max(0, top);
    this.safeBottom = Math.max(0, bottom);
    this._emit();
  }

  resize() {
    const rect = this.canvas.parentElement
      ? this.canvas.parentElement.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };

    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(480, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this._emit();
  }

  onResize(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _emit() {
    for (const fn of this._listeners) {
      fn({
        width: this.width,
        height: this.height,
        safeTop: this.safeTop,
        safeBottom: this.safeBottom,
      });
    }
  }

  destroy() {
    window.removeEventListener('resize', this._onResize);
  }
}
