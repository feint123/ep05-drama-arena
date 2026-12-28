/**
 * SceneTransition — Reusable Canvas Transition Controller for Bilibili Toy Games.
 * Adapted from botChatVideo/engine/core/transitions.js:
 * - blockWipe (C-WIPE geometric pixel-block wave with deterministic jitter)
 * - iris (#188 Dual-Ring Kinetic Iris Aperture reveal)
 * - blinds (#138 Venetian slats reveal with neon accent edge)
 * - diagonalSlash (#046 18-degree smash-cut slash flash)
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function norm(t, start, end) {
  return clamp((t - start) / Math.max(1e-6, end - start), 0, 1);
}

function seeded(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function easeOutExpo(x) {
  const u = clamp(x, 0, 1);
  return u === 1 ? 1 : 1 - Math.pow(2, -10 * u);
}

function easeInOutExpo(x) {
  const u = clamp(x, 0, 1);
  if (u === 0 || u === 1) return u;
  return u < 0.5 ? Math.pow(2, 20 * u - 10) / 2 : (2 - Math.pow(2, -20 * u + 10)) / 2;
}

export class SceneTransition {
  constructor() {
    this._active = null;
  }

  get isActive() {
    return Boolean(this._active);
  }

  /**
   * Play a transition overlay.
   * @param {'blockWipe'|'iris'|'blinds'|'diagonalSlash'} type
   */
  play(type = 'iris', {
    duration = 0.55,
    color = '#0B0E17',
    accent = '#FACC15',
    accent2 = '#22D3EE',
    direction = 'right',
    blockSize = 64,
    slats = 8,
    onMidpoint = null,
    onComplete = null,
  } = {}) {
    this._active = {
      type,
      t: 0,
      duration: Math.max(0.12, duration),
      color,
      accent,
      accent2,
      direction,
      blockSize,
      slats,
      midFired: false,
      onMidpoint,
      onComplete,
    };
  }

  update(dt) {
    if (!this._active) return;
    const a = this._active;
    a.t += dt;
    if (!a.midFired && a.t >= a.duration * 0.5) {
      a.midFired = true;
      a.onMidpoint?.();
    }
    if (a.t >= a.duration) {
      const done = a.onComplete;
      this._active = null;
      done?.();
    }
  }

  render(ctx, W, H) {
    if (!this._active) return;
    const a = this._active;
    const p = clamp(a.t / a.duration, 0, 1);

    if (a.type === 'iris') {
      // #188 Dual-Ring Kinetic Iris Reveal (opens from center to full screen)
      const tr = easeInOutExpo(p);
      const maxR = Math.hypot(W, H) * 0.65;
      const rad = 16 + maxR * Math.pow(tr, 1.45);
      ctx.save();
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(W * 0.5, H * 0.5, rad, 0, Math.PI * 2, true);
      ctx.fill('evenodd');

      ctx.strokeStyle = a.accent;
      ctx.lineWidth = Math.max(2, 14 * (1 - tr));
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.5, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = a.accent2;
      ctx.lineWidth = Math.max(1, 6 * (1 - tr));
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.5, rad * 0.94, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (a.type === 'blockWipe') {
      // C-WIPE: geometric pixel block wave wipe
      const bs = a.blockSize;
      const cols = Math.ceil(W / bs);
      const rows = Math.ceil(H / bs);
      ctx.save();
      ctx.fillStyle = a.color;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          let order = c / Math.max(1, cols);
          if (a.direction === 'left') order = 1 - order;
          else if (a.direction === 'up') order = 1 - r / Math.max(1, rows);
          else if (a.direction === 'down') order = r / Math.max(1, rows);
          const jitter = seeded(r * 31 + c * 17) * 0.14;
          const start = order * 0.36 + jitter;
          const local = norm(p, start, start + 0.48);
          const sc = local < 0.5
            ? easeOutExpo(local * 2)
            : 1 - easeInOutExpo((local - 0.5) * 2);
          if (sc <= 0.01) continue;
          const s = bs * sc + 1;
          const ox = c * bs + (bs - s) * 0.5;
          const oy = r * bs + (bs - s) * 0.5;
          ctx.fillRect(ox, oy, s, s);
          if (sc > 0.3 && sc < 0.85) {
            ctx.strokeStyle = a.accent;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(ox, oy, s, s);
          }
        }
      }
      ctx.restore();
    } else if (a.type === 'blinds') {
      // #138 Blinds slats reveal
      const tr = easeInOutExpo(p);
      const slatW = W / a.slats;
      ctx.save();
      for (let i = 0; i < a.slats; i++) {
        const sp = easeInOutExpo(norm(tr, i * 0.05, i * 0.05 + 0.6));
        const remain = slatW * (1 - sp);
        if (remain <= 0.5) continue;
        ctx.fillStyle = a.color;
        ctx.fillRect(i * slatW, 0, remain + 1, H);
        ctx.fillStyle = a.accent;
        ctx.fillRect(i * slatW + remain - 2, 0, 2, H);
      }
      ctx.restore();
    } else if (a.type === 'diagonalSlash') {
      const tr = easeOutExpo(p);
      const alpha = p < 0.5 ? 0.95 : Math.max(0, 1 - (p - 0.5) * 2);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = a.accent;
      ctx.lineWidth = 36 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.moveTo(-100, H * 0.8);
      ctx.lineTo(-100 + (W + 200) * tr, H * 0.8 - H * 0.6 * tr);
      ctx.stroke();
      ctx.restore();
    }
  }
}
