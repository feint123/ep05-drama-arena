/**
 * Reusable 2D arcade physics ball pool with wall bounce, velocity cap,
 * and kinetic motion trails. Shared across Pinball / Brick / PeelLab games.
 */
export class PhysicsBallPool {
  constructor(maxBalls = 32) {
    this.maxBalls = maxBalls;
    this.balls = Array.from({ length: maxBalls }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 7,
      damage: 2,
      life: 0,
      maxLife: 4.5,
      color: '#1D4ED8',
      bounces: 0,
      trail: [],
    }));
    this._cursor = 0;
  }

  get activeCount() {
    let n = 0;
    for (const b of this.balls) if (b.active) n++;
    return n;
  }

  spawn(x, y, {
    speed = 360,
    angle = Math.random() * Math.PI * 2,
    radius = 7,
    damage = 2,
    maxLife = 4.5,
    color = '#1D4ED8',
  } = {}) {
    // Prefer an inactive slot; otherwise recycle oldest cursor
    let slot = this.balls.find((b) => !b.active);
    if (!slot) {
      slot = this.balls[this._cursor];
      this._cursor = (this._cursor + 1) % this.maxBalls;
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.radius = radius;
    slot.damage = damage;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.color = color;
    slot.bounces = 0;
    slot.trail = [{ x, y }];
    return slot;
  }

  clear() {
    for (const b of this.balls) {
      b.active = false;
      b.trail.length = 0;
    }
  }

  /**
   * Updates ball motion inside a rectangular arena and invokes onCheckHit(ball)
   * so each game can resolve custom grid/brick/peg collisions cleanly.
   */
  update(dt, bounds, { onWallBounce, onCheckHit } = {}) {
    for (const b of this.balls) {
      if (!b.active) continue;
      b.life += dt;
      if (b.life >= b.maxLife) {
        b.active = false;
        continue;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let bounced = false;
      if (b.x - b.radius < bounds.x) {
        b.x = bounds.x + b.radius;
        b.vx = Math.abs(b.vx);
        bounced = true;
      } else if (b.x + b.radius > bounds.x + bounds.size) {
        b.x = bounds.x + bounds.size - b.radius;
        b.vx = -Math.abs(b.vx);
        bounced = true;
      }

      if (b.y - b.radius < bounds.y) {
        b.y = bounds.y + b.radius;
        b.vy = Math.abs(b.vy);
        bounced = true;
      } else if (b.y + b.radius > bounds.y + bounds.size) {
        b.y = bounds.y + bounds.size - b.radius;
        b.vy = -Math.abs(b.vy);
        bounced = true;
      }

      if (bounced) {
        b.bounces += 1;
        onWallBounce?.(b);
      }

      onCheckHit?.(b);

      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 7) b.trail.shift();
    }
  }

  render(ctx) {
    for (const b of this.balls) {
      if (!b.active) continue;
      const fade = b.life > b.maxLife - 0.6 ? Math.max(0, (b.maxLife - b.life) / 0.6) : 1;

      ctx.save();
      ctx.globalAlpha = fade;

      // Trail
      if (b.trail.length > 1) {
        ctx.lineCap = 'round';
        for (let i = 1; i < b.trail.length; i++) {
          ctx.strokeStyle = b.color;
          ctx.globalAlpha = fade * (i / b.trail.length) * 0.4;
          ctx.lineWidth = b.radius * 1.4 * (i / b.trail.length);
          ctx.beginPath();
          ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
          ctx.lineTo(b.trail[i].x, b.trail[i].y);
          ctx.stroke();
        }
      }

      // Metallic steel sphere body
      ctx.globalAlpha = fade;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Specular highlight dot
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(b.x - b.radius * 0.3, b.y - b.radius * 0.3, b.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
