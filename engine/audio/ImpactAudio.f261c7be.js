// ============================================================================
// TOY-ENGINE - Procedural Impact & Combo Game-Feel SFX (Zero External Assets)
// ============================================================================

const PENTATONIC_SCALE = [
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98,
];

function playTone(ctx, type, f1, f2, dur, vol = 0.12, delaySec = 0) {
  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f1, start);
  if (f2 !== f1) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), start + dur);
  }
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

/**
 * Reusable Web Audio procedural Game Feel SFX suite.
 * Works with any existing AudioContext (e.g. game BGM/SFX engine) or standalone.
 */
export class ImpactAudio {
  constructor(ctx = null) {
    this.ctx = ctx;
    this._lastKillChime = 0;
  }

  attachContext(ctx) {
    this.ctx = ctx;
  }

  _ready(ctxOverride) {
    const ctx = ctxOverride || this.ctx;
    if (!ctx || ctx.state === 'closed') return null;
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      if (typeof navigator === 'undefined' || !navigator.userActivation || navigator.userActivation.hasBeenActive) {
        ctx.resume().catch(() => {});
      }
      if (ctx.state !== 'running') return null;
    }
    return ctx;
  }

  /** Layered sub-bass punch + metallic snap + crystalline ping for crits & boss kills */
  playCritBoom(ctxOverride = null, gainScale = 1.0) {
    const ctx = this._ready(ctxOverride);
    if (!ctx) return;
    playTone(ctx, 'triangle', 105, 32, 0.22, 0.22 * gainScale);
    playTone(ctx, 'sawtooth', 1520, 380, 0.12, 0.085 * gainScale);
    playTone(ctx, 'sine', 1240, 1860, 0.14, 0.09 * gainScale);
  }

  /** Ascending triumphant triad arpeggio for Fever / Overdrive activation */
  playFeverChord(ctxOverride = null, gainScale = 1.0) {
    const ctx = this._ready(ctxOverride);
    if (!ctx) return;
    playTone(ctx, 'triangle', 392, 523, 0.22, 0.16 * gainScale, 0);
    playTone(ctx, 'sine', 587, 784, 0.26, 0.15 * gainScale, 0.075);
    playTone(ctx, 'sine', 784, 1046, 0.34, 0.14 * gainScale, 0.155);
  }

  /** Ultra-short crisp micro hit-confirm tick */
  playMicroHit(ctxOverride = null, gainScale = 1.0) {
    const ctx = this._ready(ctxOverride);
    if (!ctx) return;
    playTone(ctx, 'triangle', 640, 280, 0.045, 0.035 * gainScale);
  }

  /** Pentatonic pitch-escalating killstreak chime with anti-clipping throttle */
  playKillChime(combo = 1, { ctxOverride = null, minIntervalMs = 48, gainScale = 1.0 } = {}) {
    const ctx = this._ready(ctxOverride);
    if (!ctx) return;
    const now = performance.now();
    if (now - this._lastKillChime < minIntervalMs) return;
    this._lastKillChime = now;

    const idx = Math.min(PENTATONIC_SCALE.length - 1, Math.max(0, Math.floor((combo - 1) / 2)));
    const freq = PENTATONIC_SCALE[idx];
    playTone(ctx, 'sine', freq, freq * 1.12, 0.1, 0.085 * gainScale);
  }
}
