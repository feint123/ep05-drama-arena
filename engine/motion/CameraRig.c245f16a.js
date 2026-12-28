import { Spring1D } from './Spring.a4d02527.js';

/**
 * Kinetic CameraRig featuring squared trauma shake, spring zoom punch,
 * and impact flash overlay.
 */
export class CameraRig {
  constructor() {
    this.trauma = 0;
    this.maxShakePx = 16;
    this.maxRotRad = 0.018;
    this.zoomSpring = new Spring1D(1.0, { stiffness: 360, damping: 20 });
    this.flashAlpha = 0;
    this.flashColor = '#FFFFFF';
    this.offsetX = 0;
    this.offsetY = 0;
    this.rotation = 0;
    this.zoom = 1;
  }

  addTrauma(amount = 0.25) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  punchZoom(delta = 0.04) {
    this.zoomSpring.impulse(delta * 18);
  }

  flash(color = '#FFFFFF', alpha = 0.35) {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  update(dt) {
    this.trauma = Math.max(0, this.trauma - dt * 2.1);
    const shake = this.trauma * this.trauma;
    this.offsetX = (Math.random() * 2 - 1) * this.maxShakePx * shake;
    this.offsetY = (Math.random() * 2 - 1) * this.maxShakePx * shake;
    this.rotation = (Math.random() * 2 - 1) * this.maxRotRad * shake;
    this.zoom = this.zoomSpring.update(dt);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.6);
  }

  applyTransform(ctx, width, height) {
    ctx.translate(width * 0.5 + this.offsetX, height * 0.5 + this.offsetY);
    if (this.rotation !== 0) ctx.rotate(this.rotation);
    if (Math.abs(this.zoom - 1) > 0.0005) ctx.scale(this.zoom, this.zoom);
    ctx.translate(-width * 0.5, -height * 0.5);
  }

  renderFlash(ctx, width, height) {
    if (this.flashAlpha <= 0.005) return;
    ctx.save();
    ctx.globalAlpha = this.flashAlpha;
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
