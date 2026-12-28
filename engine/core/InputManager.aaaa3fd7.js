/**
 * Unified Pointer (mouse + touch) manager tracking swipe path & velocity.
 */
export class InputManager {
  constructor(canvas, { onDown, onMove, onUp } = {}) {
    this.canvas = canvas;
    this.onDown = onDown;
    this.onMove = onMove;
    this.onUp = onUp;

    this.isDown = false;
    this.activeId = null;
    this.x = 0;
    this.y = 0;
    this.prevX = 0;
    this.prevY = 0;
    this.vx = 0;
    this.vy = 0;
    this.trail = [];

    this._handleDown = this._handleDown.bind(this);
    this._handleMove = this._handleMove.bind(this);
    this._handleUp = this._handleUp.bind(this);

    canvas.addEventListener('pointerdown', this._handleDown);
    window.addEventListener('pointermove', this._handleMove, { passive: false });
    window.addEventListener('pointerup', this._handleUp);
    window.addEventListener('pointercancel', this._handleUp);
  }

  _toLocal(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  _handleDown(e) {
    if (this.isDown && this.activeId !== e.pointerId) return;
    const p = this._toLocal(e);
    this.isDown = true;
    this.activeId = e.pointerId;
    this.x = this.prevX = p.x;
    this.y = this.prevY = p.y;
    this.vx = 0;
    this.vy = 0;
    this.trail = [{ x: p.x, y: p.y, life: 1 }];
    this.onDown?.(p, e);
  }

  _handleMove(e) {
    if (!this.isDown || e.pointerId !== this.activeId) return;
    if (e.cancelable) e.preventDefault();
    const p = this._toLocal(e);
    this.prevX = this.x;
    this.prevY = this.y;
    this.x = p.x;
    this.y = p.y;
    this.vx = this.x - this.prevX;
    this.vy = this.y - this.prevY;
    this.trail.push({ x: p.x, y: p.y, life: 1 });
    if (this.trail.length > 18) this.trail.shift();
    this.onMove?.(p, { vx: this.vx, vy: this.vy, prevX: this.prevX, prevY: this.prevY }, e);
  }

  _handleUp(e) {
    if (!this.isDown || e.pointerId !== this.activeId) return;
    const p = this._toLocal(e);
    this.isDown = false;
    this.activeId = null;
    this.onUp?.(p, e);
  }

  update(dt) {
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt * 6.5;
      if (this.trail[i].life <= 0) this.trail.splice(i, 1);
    }
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this._handleDown);
    window.removeEventListener('pointermove', this._handleMove);
    window.removeEventListener('pointerup', this._handleUp);
    window.removeEventListener('pointercancel', this._handleUp);
  }
}
