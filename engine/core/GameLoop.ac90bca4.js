/**
 * High-precision 60fps+ game loop with built-in Hitstop (freeze frames)
 * and TimeScale (slow-motion layer break moments).
 */
export class GameLoop {
  constructor({ onUpdate, onRender }) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;
    this.running = false;
    this.rafId = 0;
    this.lastTs = 0;
    this.hitstopTimer = 0;
    this.timeScale = 1.0;
    this.timeScaleTarget = 1.0;
    this.elapsed = 0;
    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  /** Freeze simulation briefly on critical hits or layer shatters */
  hitstop(seconds = 0.045) {
    this.hitstopTimer = Math.max(this.hitstopTimer, seconds);
  }

  /** Smooth slow-motion burst (e.g. 0.25x on layer break) */
  pulseSlowMo(scale = 0.28, recoverSpeed = 4.5) {
    this.timeScale = scale;
    this.timeScaleTarget = 1.0;
    this._recoverSpeed = recoverSpeed;
  }

  _tick(now) {
    if (!this.running) return;
    const rawDt = Math.min((now - this.lastTs) / 1000, 0.05);
    this.lastTs = now;

    // Recover timeScale smoothly
    if (Math.abs(this.timeScale - this.timeScaleTarget) > 0.005) {
      const rate = this._recoverSpeed || 5.0;
      this.timeScale += (this.timeScaleTarget - this.timeScale) * Math.min(1, rawDt * rate);
    } else {
      this.timeScale = this.timeScaleTarget;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      // Still render so camera shake / flash stays alive during hitstop
      this.onRender?.(0, rawDt);
    } else {
      const dt = rawDt * this.timeScale;
      this.elapsed += dt;
      this.onUpdate?.(dt, rawDt);
      this.onRender?.(dt, rawDt);
    }

    this.rafId = requestAnimationFrame(this._tick);
  }
}
