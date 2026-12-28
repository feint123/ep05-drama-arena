import { Easing } from './Easing.578d7b26.js';

/**
 * Kinetic floating combat/reward text with Disney overshoot scale.
 */
export class FloatingText {
  constructor() {
    this.items = [];
  }

  spawn(x, y, text, {
    color = '#0F172A',
    stroke = '#F7F6F2',
    size = 18,
    duration = 0.65,
    vx = (Math.random() - 0.5) * 44,
    vy = -110,
    bold = true,
  } = {}) {
    this.items.push({ x, y, text, color, stroke, size, duration, vx, vy, bold, t: 0 });
    if (this.items.length > 60) this.items.shift();
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (it.t >= it.duration) {
        this.items.splice(i, 1);
        continue;
      }
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.vy += 240 * dt;
    }
  }

  render(ctx) {
    for (const it of this.items) {
      const p = Easing.clamp(it.t / it.duration);
      const pop = p < 0.25 ? Easing.overshoot(p / 0.25, 2.2) : 1;
      const alpha = p > 0.65 ? 1 - (p - 0.65) / 0.35 : 1;

      ctx.save();
      ctx.globalAlpha = Easing.clamp(alpha);
      ctx.translate(it.x, it.y);
      ctx.scale(pop, pop);
      ctx.font = `${it.bold ? '800' : '600'} ${it.size}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (it.stroke) {
        ctx.lineWidth = 4;
        ctx.strokeStyle = it.stroke;
        ctx.strokeText(it.text, 0, 0);
      }
      ctx.fillStyle = it.color;
      ctx.fillText(it.text, 0, 0);
      ctx.restore();
    }
  }
}
