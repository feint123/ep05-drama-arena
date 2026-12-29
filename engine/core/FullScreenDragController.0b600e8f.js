/**
 * FullScreenDragController — Reusable anywhere-on-screen drag movement joystick
 * Extracted from EP04 / EP05 so any B站 Toy top-down / 2.5D action game gets
 * effortless single-finger full-screen touch & mouse drag movement + crisp
 * 16-bit pixel-art dynamic joystick rendering.
 */
export class FullScreenDragController {
  constructor(targetEl, options = {}) {
    this.targetEl = targetEl;
    this.maxRadius = options.maxRadius ?? 58;
    this.deadzone = options.deadzone ?? 5;
    this.responseExponent = options.responseExponent ?? 1.75;
    this.dynamicAnchor = options.dynamicAnchor ?? true;
    this.followSlack = options.followSlack ?? 8;
    this.ignoreSelector =
      options.ignoreSelector ??
      'button, a, input, select, textarea, [data-no-drag], .action-pad, .hud-top';
    this.isEnabled = options.isEnabled ?? (() => true);
    this.onChange = options.onChange ?? (() => {});
    this.onStart = options.onStart ?? null;
    this.onEnd = options.onEnd ?? null;

    this.state = {
      active: false,
      pointerId: null,
      startX: 0,
      startY: 0,
      curX: 0,
      curY: 0,
      x: 0,
      y: 0,
      mag: 0,
    };

    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);

    if (this.targetEl) {
      this.targetEl.style.touchAction = 'none';
      this.targetEl.addEventListener('pointerdown', this._onPointerDown);
    }
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  _shouldIgnoreTarget(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (!this.ignoreSelector) return false;
    return Boolean(target.closest(this.ignoreSelector));
  }

  _toLocal(clientX, clientY) {
    if (!this.targetEl || typeof this.targetEl.getBoundingClientRect !== 'function') {
      return { x: clientX, y: clientY };
    }
    const rect = this.targetEl.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  _handlePointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    if (!this.isEnabled()) return;
    if (this._shouldIgnoreTarget(e.target)) return;
    if (this.state.pointerId !== null) return;

    const pt = this._toLocal(e.clientX, e.clientY);
    this.state.active = true;
    this.state.pointerId = e.pointerId;
    this.state.startX = pt.x;
    this.state.startY = pt.y;
    this.state.curX = pt.x;
    this.state.curY = pt.y;
    this.state.x = 0;
    this.state.y = 0;
    this.state.mag = 0;

    try {
      this.targetEl.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore synthetic events
    }

    this.onStart?.(this.state);
    this.onChange(this.state);
  }

  _handlePointerMove(e) {
    if (!this.state.active || e.pointerId !== this.state.pointerId) return;
    if (!this.isEnabled()) {
      this.reset();
      return;
    }

    const pt = this._toLocal(e.clientX, e.clientY);
    let dx = pt.x - this.state.startX;
    let dy = pt.y - this.state.startY;
    let dist = Math.hypot(dx, dy);

    if (this.dynamicAnchor && dist > this.maxRadius + this.followSlack && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      const tether = this.maxRadius + 3;
      this.state.startX = pt.x - nx * tether;
      this.state.startY = pt.y - ny * tether;
      dx = pt.x - this.state.startX;
      dy = pt.y - this.state.startY;
      dist = tether;
    }

    const clamped = Math.min(this.maxRadius, dist);

    if (dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      this.state.curX = this.state.startX + nx * clamped;
      this.state.curY = this.state.startY + ny * clamped;
      if (dist > this.deadzone) {
        const strength = this._evalCurve(dist);
        this.state.x = nx * strength;
        this.state.y = ny * strength;
        this.state.mag = strength;
      } else {
        this.state.x = 0;
        this.state.y = 0;
        this.state.mag = 0;
      }
    } else {
      this.state.curX = this.state.startX;
      this.state.curY = this.state.startY;
      this.state.x = 0;
      this.state.y = 0;
      this.state.mag = 0;
    }

    this.onChange(this.state);
  }

  _evalCurve(dist) {
    if (dist <= this.deadzone) return 0;
    const raw = Math.min(1, (dist - this.deadzone) / Math.max(1, this.maxRadius - this.deadzone));
    if (!this.responseExponent || this.responseExponent === 1) return raw;
    const t = Math.min(1, raw / 0.93);
    return t >= 1 ? 1 : 0.14 * t + 0.86 * Math.pow(t, this.responseExponent);
  }

  _handlePointerUp(e) {
    if (!this.state.active || e.pointerId !== this.state.pointerId) return;
    this.reset();
  }

  /** Programmatically simulate or clear drag state (useful for tutorials / automated tests). */
  setSimulatedDrag(startX, startY, curX, curY, active = true) {
    if (!active) {
      this.reset();
      return;
    }
    const dx = curX - startX;
    const dy = curY - startY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(this.maxRadius, dist);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;
    this.state.active = true;
    this.state.pointerId = -999;
    this.state.startX = startX;
    this.state.startY = startY;
    this.state.curX = startX + nx * clamped;
    this.state.curY = startY + ny * clamped;
    this.state.mag = this._evalCurve(dist);
    this.state.x = nx * this.state.mag;
    this.state.y = ny * this.state.mag;
    this.onChange(this.state);
  }

  getVector() {
    return {
      x: this.state.x,
      y: this.state.y,
      mag: this.state.mag,
      active: this.state.active,
    };
  }

  reset() {
    const wasActive = this.state.active;
    this.state.active = false;
    this.state.pointerId = null;
    this.state.x = 0;
    this.state.y = 0;
    this.state.mag = 0;
    if (wasActive) {
      this.onEnd?.(this.state);
      this.onChange(this.state);
    }
  }

  /**
   * Renders a crisp 16-bit integer-snapped pixel-art floating joystick directly
   * on the game canvas in CSS-pixel coordinates.
   */
  renderPixelJoystick(ctx, opts = {}) {
    if (!this.state.active) return;
    const px = opts.pixelSize ?? 3;
    const ringColor = opts.ringColor ?? 'rgba(250, 204, 21, 0.72)';
    const fillColor = opts.fillColor ?? 'rgba(15, 23, 42, 0.34)';
    const knobColor = opts.knobColor ?? '#FACC15';
    const knobHi = opts.knobHighlight ?? '#FEF9C3';
    const knobOutline = opts.knobOutline ?? '#0F172A';

    const sx = Math.round(this.state.startX / px) * px;
    const sy = Math.round(this.state.startY / px) * px;
    const kx = Math.round(this.state.curX / px) * px;
    const ky = Math.round(this.state.curY / px) * px;
    const r = Math.round(this.maxRadius / px);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Stepped pixel circle helper (midpoint rasterized)
    const drawPixelDisc = (cx, cy, radCells, color) => {
      ctx.fillStyle = color;
      for (let gy = -radCells; gy <= radCells; gy++) {
        const span = Math.floor(Math.sqrt(radCells * radCells - gy * gy));
        ctx.fillRect(cx - span * px, cy + gy * px, (span * 2 + 1) * px, px);
      }
    };

    const drawPixelRing = (cx, cy, radCells, color) => {
      ctx.fillStyle = color;
      let x = radCells;
      let y = 0;
      let err = 1 - x;
      while (x >= y) {
        const pts = [
          [x, y], [y, x], [-y, x], [-x, y],
          [-x, -y], [-y, -x], [y, -x], [x, -y],
        ];
        for (const [ox, oy] of pts) {
          ctx.fillRect(cx + ox * px, cy + oy * px, px, px);
        }
        y++;
        if (err < 0) {
          err += 2 * y + 1;
        } else {
          x--;
          err += 2 * (y - x) + 1;
        }
      }
    };

    // Base translucent disc + stepped ring
    drawPixelDisc(sx, sy, r - 1, fillColor);
    drawPixelRing(sx, sy, r, ringColor);

    // 4 directional pixel cardinal pips
    ctx.fillStyle = ringColor;
    const pipDist = (r - 3) * px;
    ctx.fillRect(sx - px, sy - pipDist, px * 2, px);
    ctx.fillRect(sx - px, sy + pipDist - px, px * 2, px);
    ctx.fillRect(sx - pipDist, sy - px, px, px * 2);
    ctx.fillRect(sx + pipDist - px, sy - px, px, px * 2);

    // Dotted pixel tether from anchor to knob
    const steps = 5;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
    for (let i = 1; i < steps; i++) {
      const tx = Math.round((sx + ((kx - sx) * i) / steps) / px) * px;
      const ty = Math.round((sy + ((ky - sy) * i) / steps) / px) * px;
      ctx.fillRect(tx, ty, px, px);
    }

    // Pixel thumbstick knob (outline + fill + top-left specular pixel)
    const kr = 6;
    drawPixelDisc(kx, ky, kr + 1, knobOutline);
    drawPixelDisc(kx, ky, kr, knobColor);
    ctx.fillStyle = knobHi;
    ctx.fillRect(kx - 3 * px, ky - 3 * px, 3 * px, px);
    ctx.fillRect(kx - 3 * px, ky - 2 * px, px, 2 * px);

    ctx.restore();
  }

  destroy() {
    if (this.targetEl) {
      this.targetEl.removeEventListener('pointerdown', this._onPointerDown);
    }
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    this.reset();
  }
}
