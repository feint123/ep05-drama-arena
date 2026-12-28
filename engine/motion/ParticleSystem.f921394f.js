import { Easing } from './Easing.578d7b26.js';

/**
 * Pooled 2D particle, shockwave ring, and electric arc system
 * designed for 60fps mobile WebViews with minimal GC pressure.
 */
export class ParticleSystem {
  constructor(maxParticles = 320) {
    this.maxParticles = maxParticles;
    this.particles = Array.from({ length: maxParticles }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 6,
      rot: 0,
      vrot: 0,
      life: 0,
      maxLife: 0.5,
      color: '#1D4ED8',
      gravity: 620,
      shape: 'square', // 'square' | 'circle'
    }));
    this.rings = [];
    this.arcs = [];
    this._cursor = 0;
  }

  burst(x, y, {
    count = 8,
    color = '#1D4ED8',
    speedMin = 90,
    speedMax = 280,
    sizeMin = 4,
    sizeMax = 10,
    lifeMin = 0.28,
    lifeMax = 0.58,
    gravity = 640,
    shape = 'square',
  } = {}) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this._cursor];
      this._cursor = (this._cursor + 1) % this.maxParticles;

      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 70;
      p.size = sizeMin + Math.random() * (sizeMax - sizeMin);
      p.rot = Math.random() * Math.PI;
      p.vrot = (Math.random() - 0.5) * 14;
      p.life = 0;
      p.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
      p.color = color;
      p.gravity = gravity;
      p.shape = shape;
    }
  }

  ring(x, y, { maxRadius = 110, color = '#FACC15', duration = 0.36, lineWidth = 4 } = {}) {
    this.rings.push({ x, y, maxRadius, color, duration, lineWidth, t: 0 });
  }

  arc(x1, y1, x2, y2, { color = '#38BDF8', duration = 0.18 } = {}) {
    this.arcs.push({ x1, y1, x2, y2, color, duration, t: 0 });
  }

  update(dt) {
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].t += dt;
      if (this.rings[i].t >= this.rings[i].duration) this.rings.splice(i, 1);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].t += dt;
      if (this.arcs[i].t >= this.arcs[i].duration) this.arcs.splice(i, 1);
    }
  }

  render(ctx) {
    // Rings
    for (const r of this.rings) {
      const p = Easing.clamp(r.t / r.duration);
      const radius = Easing.outExpo(p) * r.maxRadius;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.lineWidth * (1 - p));
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Electric arcs
    for (const a of this.arcs) {
      const p = Easing.clamp(a.t / a.duration);
      const mx = (a.x1 + a.x2) * 0.5 + (Math.random() - 0.5) * 18;
      const my = (a.y1 + a.y2) * 0.5 + (Math.random() - 0.5) * 18;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = a.color;
      ctx.lineWidth = 3 * (1 - p * 0.6);
      ctx.beginPath();
      ctx.moveTo(a.x1, a.y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(a.x2, a.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Debris particles
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const ratio = p.life / p.maxLife;
      const scale = 1 - Easing.outQuart(ratio);
      if (scale <= 0.02) continue;

      ctx.save();
      ctx.globalAlpha = 1 - ratio * ratio;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      const s = p.size * scale;
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
      }
      ctx.restore();
    }
  }
}
