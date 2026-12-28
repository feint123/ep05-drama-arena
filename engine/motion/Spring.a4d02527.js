/**
 * Second-order damped spring physics (semi-implicit Euler).
 * Ported from high-craft motion graphics workflows for tactile UI & object recoil.
 */
export class Spring1D {
  constructor(initial = 0, { stiffness = 320, damping = 24, mass = 1 } = {}) {
    this.value = initial;
    this.target = initial;
    this.velocity = 0;
    this.stiffness = stiffness;
    this.damping = damping;
    this.mass = mass;
  }

  setTarget(target) {
    this.target = target;
  }

  impulse(vel) {
    this.velocity += vel;
  }

  snap(val) {
    this.value = val;
    this.target = val;
    this.velocity = 0;
  }

  update(dt) {
    const clampedDt = Math.min(dt, 0.05);
    const force = -this.stiffness * (this.value - this.target);
    const damper = -this.damping * this.velocity;
    const accel = (force + damper) / this.mass;
    this.velocity += accel * clampedDt;
    this.value += this.velocity * clampedDt;
    return this.value;
  }
}

export class Spring2D {
  constructor(x = 0, y = 0, opts = {}) {
    this.x = new Spring1D(x, opts);
    this.y = new Spring1D(y, opts);
  }

  setTarget(tx, ty) {
    this.x.setTarget(tx);
    this.y.setTarget(ty);
  }

  impulse(vx, vy) {
    this.x.impulse(vx);
    this.y.impulse(vy);
  }

  update(dt) {
    return { x: this.x.update(dt), y: this.y.update(dt) };
  }
}
