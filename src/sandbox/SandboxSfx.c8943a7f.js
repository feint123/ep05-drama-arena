import { AudioSessionGuard } from '../../engine/index.cd099254.js';

// ==================== LIGHTWEIGHT PROCEDURAL SFX ====================
export class SandboxSfx {
  constructor() {
    this.ctx = null;
    this.session = new AudioSessionGuard({
      onCreate: (ctx) => {
        this.ctx = ctx;
      },
      onResume: (ctx) => {
        this.ctx = ctx;
      },
    });
  }

  _ensure() {
    const ctx = this.session.getReadyContext({ allowSuspended: false });
    if (ctx) this.ctx = ctx;
    return ctx;
  }

  play(kind = 'slash', pitch = 1.0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'gun' || kind === 'shotgun') {
      const dur = kind === 'shotgun' ? 0.16 : 0.08;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.6);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(kind === 'shotgun' ? 950 : 2200, now);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(kind === 'shotgun' ? 0.28 : 0.18, now);
      g2.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(flt);
      flt.connect(g2);
      g2.connect(ctx.destination);
      src.start(now);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((kind === 'shotgun' ? 110 : 180) * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + dur);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.start(now);
      osc.stop(now + dur);
      return;
    }

    if (kind === 'bow') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.11);
      return;
    }

    if (kind === 'hit') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(190 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.07);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.07);
      return;
    }

    if (kind === 'parry') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1760, now + 0.18);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.22);
      return;
    }

    // Default melee slash / palm whoosh
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.1);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}
