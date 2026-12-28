// ============================================================================
// TOY-ENGINE - Universal Game Feel / Juice Toolkit (2D Canvas & 3D Three.js)
// Modules: HitStopController, TraumaShake, SquashStretch, ComboFeverMeter,
//          ScreenFlashOverlay
// ============================================================================

/**
 * Micro Hit-Stop (顿帧 / time-dilation) controller.
 * Slows simulation dt briefly on heavy impacts while keeping render/camera at 60fps.
 */
export class HitStopController {
  constructor({ defaultScale = 0.14, maxDuration = 0.085 } = {}) {
    this.defaultScale = defaultScale;
    this.maxDuration = maxDuration;
    this.timer = 0;
    this.scale = 1.0;
  }

  trigger(duration = 0.05, timeScale = this.defaultScale) {
    this.timer = Math.min(this.maxDuration, Math.max(this.timer, duration));
    this.scale = Math.min(this.scale, timeScale);
  }

  step(rawDt) {
    if (this.timer > 0) {
      this.timer = Math.max(0, this.timer - rawDt);
      return this.scale;
    }
    this.scale = 1.0;
    return 1.0;
  }

  reset() {
    this.timer = 0;
    this.scale = 1.0;
  }
}

/**
 * Trauma-based quadratic screen shake (trauma^2) + kinetic camera punch.
 * Outputs { x, y, z, roll, punch } usable by both 3D Three.js and 2D Canvas cameras.
 */
export class TraumaShake {
  constructor({
    decayRate = 2.15,
    maxOffset = 0.72,
    maxRoll = 0.035,
    punchDecay = 8.5,
  } = {}) {
    this.decayRate = decayRate;
    this.maxOffset = maxOffset;
    this.maxRoll = maxRoll;
    this.punchDecay = punchDecay;
    this.trauma = 0;
    this.punchValue = 0;
  }

  add(amp = 0.35, { autoPunchThreshold = 0.42 } = {}) {
    this.trauma = Math.min(1.0, this.trauma + Math.min(0.85, amp * 1.45));
    if (amp >= autoPunchThreshold) {
      this.punch(Math.min(1.1, amp * 1.4));
    }
  }

  punch(amount = 1.0) {
    this.punchValue = Math.max(this.punchValue, amount);
  }

  update(dt, elapsed = 0) {
    let x = 0;
    let y = 0;
    let z = 0;
    let roll = 0;

    if (this.trauma > 0.002) {
      this.trauma = Math.max(0, this.trauma - dt * this.decayRate);
      const shake = this.trauma * this.trauma;
      const mag = this.maxOffset * shake;
      x = (Math.sin(elapsed * 57.3) * 0.65 + (Math.random() - 0.5) * 0.7) * mag;
      y = (Math.cos(elapsed * 63.7) * 0.65 + (Math.random() - 0.5) * 0.7) * mag;
      z = Math.sin(elapsed * 49.1) * mag * 0.45;
      roll = Math.sin(elapsed * 71.9) * this.maxRoll * shake;
    } else {
      this.trauma = 0;
    }

    if (this.punchValue > 0.004) {
      this.punchValue *= Math.exp(-dt * this.punchDecay);
    } else {
      this.punchValue = 0;
    }

    return { x, y, z, roll, punch: this.punchValue };
  }

  reset() {
    this.trauma = 0;
    this.punchValue = 0;
  }
}

/**
 * Stateless Squash & Stretch impact deformation helpers (3D & 2D sprites/meshes).
 */
export const SquashStretch = {
  computeHitScale(hitFlash, baseScale = 1.0, { maxFlash = 0.11, expandXZ = 0.26, compressY = 0.22 } = {}) {
    if (!hitFlash || hitFlash <= 0) {
      return { sx: baseScale, sy: baseScale, sz: baseScale };
    }
    const sq = Math.min(1, hitFlash / maxFlash);
    return {
      sx: baseScale * (1 + sq * expandXZ),
      sy: baseScale * (1 - sq * compressY),
      sz: baseScale * (1 + sq * expandXZ),
    };
  },

  hitFlashRGB: [2.45, 2.38, 2.2],
};

/**
 * Reusable Killstreak Combo + Overdrive/Fever charge state machine.
 */
export class ComboFeverMeter {
  constructor({
    comboWindow = 3.6,
    maxComboMultBonus = 2.0,
    comboMultStep = 0.05,
    feverDuration = 7.0,
    onFeverStart = null,
    onFeverEnd = null,
  } = {}) {
    this.comboWindow = comboWindow;
    this.maxComboMultBonus = maxComboMultBonus;
    this.comboMultStep = comboMultStep;
    this.baseFeverDuration = feverDuration;
    this.onFeverStart = onFeverStart;
    this.onFeverEnd = onFeverEnd;
    this.reset();
  }

  reset() {
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.feverCharge = 0;
    this.feverTimer = 0;
    this.feverCount = 0;
    this._wasFever = false;
  }

  get isFever() {
    return this.feverTimer > 0;
  }

  get comboScoreMult() {
    return 1 + Math.min(this.maxComboMultBonus, this.combo * this.comboMultStep);
  }

  registerKill({
    chargeGain = 5,
    chargeMult = 1.0,
    feverDurBonus = 0,
  } = {}) {
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboTimer = this.comboWindow;

    let triggeredFever = false;
    if (this.feverTimer <= 0) {
      this.feverCharge = Math.min(100, this.feverCharge + chargeGain * chargeMult);
      if (this.feverCharge >= 100) {
        this.feverCharge = 0;
        this.feverTimer = this.baseFeverDuration + feverDurBonus;
        this.feverCount += 1;
        this._wasFever = true;
        triggeredFever = true;
        if (typeof this.onFeverStart === 'function') {
          this.onFeverStart({ duration: this.feverTimer, count: this.feverCount });
        }
      }
    }

    return {
      combo: this.combo,
      comboMult: this.comboScoreMult,
      triggeredFever,
    };
  }

  update(dt) {
    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      if (this.feverTimer <= 0 && this._wasFever) {
        this._wasFever = false;
        if (typeof this.onFeverEnd === 'function') this.onFeverEnd();
      }
    }
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0) this.combo = 0;
    }
  }
}

/**
 * Fullscreen edge-vignette flash overlay for tactile crit / fever / damage feedback.
 * Auto-injects default CSS if the game did not provide custom .fx-* styles.
 */
export class ScreenFlashOverlay {
  constructor(element = null) {
    this.el = element;
    if (typeof document !== 'undefined') {
      if (!this.el) {
        this.el = document.createElement('div');
        this.el.className = 'toy-screen-fx screen-fx';
        document.body.appendChild(this.el);
      }
      this._ensureStyle();
    }
  }

  _ensureStyle() {
    if (document.getElementById('toy-screen-fx-style')) return;
    const style = document.createElement('style');
    style.id = 'toy-screen-fx-style';
    style.textContent = `
      .toy-screen-fx { position: fixed; inset: 0; z-index: 16; pointer-events: none; opacity: 0; }
      .toy-screen-fx.fx-crit { background: radial-gradient(circle at 50% 50%, rgba(92,235,255,0) 56%, rgba(92,235,255,0.34) 100%); animation: toyFxFlashOut 0.28s ease-out forwards; }
      .toy-screen-fx.fx-fever { background: radial-gradient(circle at 50% 50%, rgba(255,224,102,0) 48%, rgba(255,212,102,0.42) 100%); animation: toyFxFlashOut 0.55s ease-out forwards; }
      .toy-screen-fx.fx-damage { background: radial-gradient(circle at 50% 50%, rgba(255,59,78,0) 45%, rgba(255,59,78,0.5) 100%); animation: toyFxFlashOut 0.42s ease-out forwards; }
      .toy-screen-fx.fx-heal { background: radial-gradient(circle at 50% 50%, rgba(125,255,176,0) 55%, rgba(125,255,176,0.34) 100%); animation: toyFxFlashOut 0.36s ease-out forwards; }
      @keyframes toyFxFlashOut { 0% { opacity: 1; } 100% { opacity: 0; } }
    `;
    document.head.appendChild(style);
  }

  trigger(kind = 'crit') {
    if (!this.el) return;
    const map = {
      crit: 'fx-crit',
      fever: 'fx-fever',
      damage: 'fx-damage',
      heal: 'fx-heal',
    };
    const cls = map[kind] || 'fx-crit';
    this.el.classList.remove('fx-crit', 'fx-fever', 'fx-damage', 'fx-heal');
    void this.el.offsetWidth;
    this.el.classList.add(cls);
  }
}
