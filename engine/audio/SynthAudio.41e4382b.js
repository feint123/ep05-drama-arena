import { AudioSessionGuard } from './AudioSessionGuard.69e7e389.js';

/**
 * Zero-asset procedural WebAudio foley synthesizer.
 * Automatically unlocks on first user gesture and recovers from iOS interruptions.
 */
export class SynthAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    this.session = new AudioSessionGuard({
      isEnabled: () => !this.muted,
      onCreate: (ctx) => {
        this.ctx = ctx;
      },
      onResume: (ctx) => {
        this.ctx = ctx;
      },
    });
  }

  unlock() {
    if (this.muted) return null;
    this.ctx = this.session.unlock();
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    this.session.setManualSuspended(this.muted);
    return this.muted;
  }

  playCrack(combo = 0, isCrit = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const idx = Math.min(this.pentatonic.length - 1, Math.floor(combo / 3));
    const baseFreq = this.pentatonic[idx] * (isCrit ? 1.5 : 1.0);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isCrit ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.12, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, now + 0.07);

    gain.gain.setValueAtTime(isCrit ? 0.16 : 0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.11 : 0.075));

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playBounce(combo = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freq = this.pentatonic[Math.min(this.pentatonic.length - 1, (combo % 7) + 3)];
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playExplosion(big = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(big ? 160 : 120, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + (big ? 0.34 : 0.22));
    subGain.gain.setValueAtTime(big ? 0.3 : 0.22, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + (big ? 0.36 : 0.24));
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.38);

    const len = Math.floor(this.ctx.sampleRate * (big ? 0.22 : 0.14));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(big ? 1400 : 950, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(big ? 0.18 : 0.12, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + (big ? 0.22 : 0.14));
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(now);
  }

  playRelic() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      gain.gain.setValueAtTime(0.13, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.26);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.28);
    });
  }

  playHazard() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(95, now + 0.18);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playUpgrade() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [440, 587.33, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      gain.gain.setValueAtTime(0.12, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.14);
    });
  }

  playLayerBreak() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.36);
    subGain.gain.setValueAtTime(0.28, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.42);

    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.05 + i * 0.05);
      gain.gain.setValueAtTime(0.1, now + 0.05 + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42 + i * 0.05);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + 0.05 + i * 0.05);
      osc.stop(now + 0.45 + i * 0.05);
    });
  }

  /** Rubbery jelly squish / boing */
  playSquish(intensity = 1) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const f0 = 165 + Math.random() * 65;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 2.1, now + 0.065);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.85, now + 0.16);
    gain.gain.setValueAtTime(Math.min(0.18, 0.08 * intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Crisp cascading porcelain / glass shatter */
  playCeramicShatter() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.022 + Math.random() * 0.012;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const f = 1400 + Math.random() * 2400;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, t + 0.06);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    }
  }

  /** Metallic steel or ceramic clink */
  playClink(speed = 300) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const f = 920 + Math.random() * 480;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.05);
    const vol = Math.min(0.13, Math.max(0.03, speed / 4200));
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }
}
