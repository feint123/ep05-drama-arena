import { ImpactAudio } from '../../engine/index.bac09bba.js';

/**
 * DramaAudio — V32 音游级节拍量化（Beat-Quantized Groove）武器音效、母带压缩与电影级片场拟音系统
 *
 * V32 核心升级：
 * 1. 音游级自动连招节拍网格（Hi-Fi RUSH / NecroDancer 式 Beat-Quantized Groove）：
 *    - 统一 BGM 节拍时钟与武器自动连招冷却（Urban 132 BPM / Xianxia 126 BPM / Horror 122 BPM，8 分音符与 16 分音符律动切分）；
 *    - 11 把神兵各自拥有独立的 4 拍音游律动型（如快枪 [0.75, 0.75, 0.75, 1.75]、刀剑掌法 [1, 1, 1.25, 2.25]、重兵巨剑 [1.5, 1.5, 2.0, 3.0]）；
 *    - 出手自动叠加与当前短剧调式严丝合缝的【音游打击鼓点（Kick / Rim-Snare / Hi-Hat / Crash-Taiko）+ 五声/多利亚旋律音阶推进】，
 *      命中反派瞬间触发【Call-and-Response 完美命中和弦泛音（随连击数逐级升调绽放）】，光走位自动攻击就能打出打碟/音游般的成瘾节奏爽感！
 * 2. 新增物理割草清脆刀锋切叶拟音 `playGrassCut()`、GTA5 切换主角式卫星三级拉升/俯冲快门轰鸣 `playGtaSwitchStep()`、
 *    关底 Boss 慢镜绝杀三段式处决配乐 `playBossKillCinemaBeat()` 与主角阵亡 NG 喊卡慢镜心跳弦乐 `playPlayerDeathCinemaBeat()`。
 */

const MODE_BPM = {
  lobby: 118,
  urban: 132,
  xianxia: 126,
  horror: 122,
};

// Musical scales (Hz) tuned in D so all weapons harmonize cleanly with the active BGM!
const MODE_SCALES = {
  // D Dorian / Minor Funk Pentatonic (D4, F4, G4, A4, C5, D5, F5, A5)
  urban: [293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 880.00],
  // D Chinese Guqin/Sword Pentatonic 宫商角徵羽 (D4, E4, F#4, A4, B4, D5, E5, A5)
  xianxia: [293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 659.25, 880.00],
  // D Dark Phrygian / Exorcism Bell (D4, Eb4, G4, A4, Bb4, D5, Eb5, A5)
  horror: [293.66, 311.13, 392.00, 440.00, 466.16, 587.33, 622.25, 880.00],
  lobby: [261.63, 329.63, 392.00, 493.88, 523.25, 659.25, 783.99, 1046.50],
};

// Signature 4-step rhythmic groove subdivisions (in 8th-note units of active BPM!)
// Notice how each 4-hit bar forms an infectious syncopated musical phrase with a punchy accented Beat-4 finisher & micro-breath!
const WEAPON_GROOVE_EIGHTHS = {
  smg_dual: [0.75, 0.75, 0.75, 1.75],        // 哒-哒-哒-砰! (4.0 eighths = 2 beats exact bar!)
  gatling_gold: [0.66, 0.66, 0.68, 1.50],    // 疾速机枪扫射切分律动
  crimson_chainsaw: [0.80, 0.80, 0.90, 1.50],// 电锯高频切分重拍
  palm: [1.0, 1.0, 1.0, 2.0],                // 咚 - 啪 - 咚·啪 - 轰!! (经典音游五拍律动)
  spirit_sword: [1.0, 1.0, 1.0, 2.0],        // 铮 - 吟 - 破 - 万剑归宗!!
  peach_wood_sword: [1.0, 0.75, 1.25, 2.0],  // 附点道铃切分剑舞
  flashlight: [1.0, 1.0, 1.0, 2.0],          // 咔 - 唰 - 咔 - 镇压印章!!
  dragon_blade: [1.0, 1.0, 1.25, 2.25],      // 金刀重拍斩击
  thunder_halberd: [1.25, 1.0, 1.25, 2.50],  // 长戟雷鸣大开大合切分
  greatsword_heavy: [1.5, 1.5, 1.5, 2.5],    // 重剑无锋沉稳重锤节拍
  grenade_launcher: [2.0, 2.0, 1.5, 2.5],    // 嗵! — 嗵! — 连环齐射!!
};

// Melodic scale-index phrase per 4-step combo (creates catchy ascending/resolving musical motifs!)
const WEAPON_MELODY_MOTIFS = {
  palm: [0, 2, 3, 5],
  dragon_blade: [0, 3, 4, 5],
  smg_dual: [2, 3, 4, 6],
  gatling_gold: [0, 2, 4, 7],
  grenade_launcher: [0, 0, 3, 5],
  spirit_sword: [2, 3, 5, 7],
  greatsword_heavy: [0, 1, 3, 5],
  thunder_halberd: [1, 3, 4, 6],
  flashlight: [0, 2, 4, 5],
  peach_wood_sword: [2, 4, 5, 7],
  crimson_chainsaw: [0, 1, 2, 5],
};

export class DramaAudio {
  constructor() {
    this.ctx = null;
    this.masterOut = null;
    this.compressor = null;
    this.saturator = null;
    this.noiseBuffers = null;
    this.enabled = true;
    this.impact = new ImpactAudio();
    this.bgmMode = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.voiceEnabled = true;
    this._lastHitSfxAt = 0;
    this._lastGrassSfxAt = 0;
    this._lastSubBeatAt = 0;
    this._eighthSec = 60 / (132 * 2);
    this._barPhraseCount = 0;
  }

  unlock() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this._setupMasterChain();
        this._bakeNoiseBuffers();
        this.impact.attachContext(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _setupMasterChain() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    this.masterOut = ctx.createGain();
    this.masterOut.gain.value = 0.92;

    this.saturator = ctx.createWaveShaper();
    const n = 512;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * 1.45) / Math.tanh(1.45);
    }
    this.saturator.curve = curve;
    this.saturator.oversample = '2x';

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 4.5;
    this.compressor.attack.value = 0.002;
    this.compressor.release.value = 0.14;

    this.masterOut.connect(this.saturator);
    this.saturator.connect(this.compressor);
    this.compressor.connect(ctx.destination);
  }

  _bakeNoiseBuffers() {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;
    const makeBuf = (durSec, generator) => {
      const len = Math.max(64, Math.floor(sr * durSec));
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = generator(i, len);
      }
      return buf;
    };

    let brown = 0;
    this.noiseBuffers = {
      white: makeBuf(0.75, () => Math.random() * 2 - 1),
      snap: makeBuf(0.18, (i, len) => (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4)),
      rumble: makeBuf(0.95, (i, len) => {
        const w = Math.random() * 2 - 1;
        brown = (brown + 0.045 * w) / 1.045;
        return brown * 3.1 * Math.pow(1 - i / len, 0.85);
      }),
    };
  }

  _dest() {
    return this.masterOut || this.ctx?.destination;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stopBgm();
      this.stopVoice();
    } else if (this.bgmMode) {
      const mode = this.bgmMode;
      this.bgmMode = null;
      this.startBgm(mode);
    }
    return this.enabled;
  }

  _tone(type, f1, f2, dur, vol = 0.12, delay = 0, attack = 0.002) {
    if (!this.enabled || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(18, f1), t);
    if (Math.abs(f2 - f1) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(18, f2), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(dur * 0.35, attack));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g);
    g.connect(this._dest());
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _fmRing(carrierFreq, modRatio, modIndex, dur, vol = 0.11, delay = 0, carrierType = 'sine') {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const car = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const outGain = this.ctx.createGain();

    car.type = carrierType;
    car.frequency.setValueAtTime(carrierFreq, t);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(carrierFreq * modRatio, t);

    modGain.gain.setValueAtTime(carrierFreq * modIndex, t);
    modGain.gain.exponentialRampToValueAtTime(1.0, t + dur * 0.85);

    outGain.gain.setValueAtTime(0.0001, t);
    outGain.gain.linearRampToValueAtTime(vol, t + 0.002);
    outGain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    mod.connect(modGain);
    modGain.connect(car.frequency);
    car.connect(outGain);
    outGain.connect(this._dest());

    mod.start(t);
    car.start(t);
    mod.stop(t + dur + 0.02);
    car.stop(t + dur + 0.02);
  }

  _noiseSweep({
    kind = 'white',
    dur = 0.12,
    vol = 0.16,
    filterType = 'bandpass',
    f1 = 1600,
    f2 = null,
    q = 1.4,
    delay = 0,
  } = {}) {
    if (!this.enabled || !this.ctx || !this.noiseBuffers) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffers[kind] || this.noiseBuffers.white;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, t);
    filter.frequency.setValueAtTime(Math.max(30, f1), t);
    if (f2 !== null && Math.abs(f2 - f1) > 1) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
    }

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this._dest());
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  _noise(dur = 0.08, vol = 0.12, freq = 1400, delay = 0) {
    this._noiseSweep({ kind: 'snap', dur, vol, filterType: 'bandpass', f1: freq, f2: freq * 0.65, q: 1.3, delay });
  }

  // ==================== RHYTHM-GAME BEAT CLOCK & GROOVE QUANTIZER ====================

  /**
   * Computes a beat-quantized cooldown for auto-attack so consecutive swings lock onto
   * the BGM's musical 8th/16th-note pulse and perform a signature 4-hit rhythmic groove!
   */
  getRhythmicAttackSchedule(weaponId = 'palm', step = 0, isAutoAttack = true, fallbackCd = 0.24) {
    const mode = this.bgmMode || 'urban';
    const bpm = MODE_BPM[mode] || 132;
    const eighthSec = 60 / (bpm * 2); // ~0.227s @ 132 BPM
    this._eighthSec = eighthSec;

    if (!isAutoAttack) {
      return {
        cooldownSec: fallbackCd * (step >= 3 ? 1.30 : 1.0),
        beatPhaseOffset: 0,
        isOnBeat: true,
      };
    }

    const pattern = WEAPON_GROOVE_EIGHTHS[weaponId] || WEAPON_GROOVE_EIGHTHS.palm;
    const units = pattern[step % pattern.length] || 1.0;
    let cd = units * eighthSec;

    // Gentle phase-lock toward the live BGM eighth-note grid (±28ms pull) so attacks lock onto the groove!
    if (this.ctx && this._lastSubBeatAt > 0) {
      const sinceBeat = Math.max(0, this.ctx.currentTime - this._lastSubBeatAt);
      const nextGrid = Math.ceil((sinceBeat + cd - 0.03) / (eighthSec * 0.5)) * (eighthSec * 0.5);
      const targetCd = nextGrid - sinceBeat;
      if (Math.abs(targetCd - cd) <= 0.042 && targetCd >= 0.11) {
        cd = targetCd;
      }
    }

    return {
      cooldownSec: cd,
      beatUnits: units,
      isOnBeat: true,
    };
  }

  _getScaleFreq(degreeIdx = 0, octaveShift = 0) {
    const scale = MODE_SCALES[this.bgmMode] || MODE_SCALES.urban;
    const safeIdx = ((degreeIdx % scale.length) + scale.length) % scale.length;
    return scale[safeIdx] * Math.pow(2, octaveShift);
  }

  /**
   * Layers a crisp Rhythm-Game Percussion & Melodic Motif underneath the weapon's physical foley
   * so continuous auto-attacking plays an addictive musical beat & lead hook!
   */
  _playRhythmGrooveLayer(weaponId = 'palm', step = 0, isFinisher = false, combo = 0) {
    if (!this.enabled || !this.ctx) return;
    const motif = WEAPON_MELODY_MOTIFS[weaponId] || WEAPON_MELODY_MOTIFS.palm;
    if (step === 0) this._barPhraseCount = (this._barPhraseCount + 1) % 4;
    // Slight musical call-and-response variation on every 2nd/4th bar so it never sounds repetitive!
    const phraseShift = (this._barPhraseCount === 1 ? 1 : this._barPhraseCount === 3 ? 2 : 0);
    const noteFreq = this._getScaleFreq(motif[step % 4] + phraseShift, 0);
    const mode = this.bgmMode || 'urban';
    const feverBoost = Math.min(1.28, 1.0 + Math.min(30, combo) * 0.009);

    // 1. Rhythm-Game Drum Groove Transient per Beat Step (1: Kick, 2: Snare/Clap, 3: Syncopated Hat/Tom, 4: Crash + Sub Drop!)
    if (step === 0) {
      // Beat 1: Tight punchy rhythm-game kick pulse
      this._tone('sine', 136, 42, 0.11, 0.15 * feverBoost, 0, 0.001);
      this._noiseSweep({ kind: 'snap', dur: 0.025, vol: 0.06, filterType: 'highpass', f1: 4600, f2: 2800, q: 1.2 });
    } else if (step === 1) {
      // Beat 2: Crisp snare / woodblock / clap backbeat
      this._noiseSweep({
        kind: 'snap',
        dur: 0.062,
        vol: 0.11 * feverBoost,
        filterType: 'bandpass',
        f1: mode === 'xianxia' ? 2450 : 1950,
        f2: 1180,
        q: 2.1,
      });
      this._tone('triangle', mode === 'xianxia' ? 620 : 285, 145, 0.048, 0.085);
    } else if (step === 2) {
      // Beat 3: Open 16th-groove hi-hat shimmer + tom bounce
      this._noiseSweep({ kind: 'white', dur: 0.055, vol: 0.075 * feverBoost, filterType: 'highpass', f1: 5800, f2: 3900, q: 1.5 });
      this._tone('sine', 176, 68, 0.075, 0.10);
    } else {
      // Beat 4 (Bar Finisher!): Heavy downbeat crash + octave power chord accent!
      this._tone('sine', 152, 34, 0.20, 0.21 * feverBoost, 0, 0.001);
      this._noiseSweep({ kind: 'white', dur: 0.18, vol: 0.095 * feverBoost, filterType: 'highpass', f1: 5200, f2: 2400, q: 1.3 });
    }

    // 2. Genre-Matched Melodic Hook Pluck / Chime synced to the weapon swing!
    if (mode === 'xianxia') {
      // Immortal Guqin / Jade Bell harmonic pluck
      this._fmRing(noteFreq * 2.0, 1.5, isFinisher ? 1.65 : 1.05, isFinisher ? 0.26 : 0.14, (isFinisher ? 0.088 : 0.058) * feverBoost);
      if (isFinisher) {
        this._fmRing(noteFreq * 3.0, 2.0, 1.1, 0.24, 0.062 * feverBoost, 0.022);
      }
    } else if (mode === 'horror') {
      // Dark Phrygian industrial synth pluck + eerie bell overtone
      this._tone('sawtooth', noteFreq * 0.5, noteFreq * 0.495, isFinisher ? 0.19 : 0.11, 0.062 * feverBoost);
      this._fmRing(noteFreq * 2.0, 2.02, 1.4, isFinisher ? 0.22 : 0.12, 0.056 * feverBoost);
    } else {
      // Urban Hi-Fi Funk Synth Brass / Slap-Bass Lead Groove!
      this._tone('triangle', noteFreq, noteFreq * 1.003, isFinisher ? 0.19 : 0.11, (isFinisher ? 0.085 : 0.058) * feverBoost);
      this._tone('sawtooth', noteFreq * 0.5, noteFreq * 0.5, isFinisher ? 0.16 : 0.09, 0.046 * feverBoost);
      if (isFinisher) {
        // 5th + Octave Power Chord Stab!
        this._tone('triangle', noteFreq * 1.498, noteFreq * 1.5, 0.21, 0.068 * feverBoost, 0.012);
        this._fmRing(noteFreq * 2.0, 1.5, 1.15, 0.22, 0.062 * feverBoost, 0.018);
      }
    }
  }

  // ==================== DYNAMIC GENRE BGM SEQUENCER ====================
  startBgm(mode = 'lobby') {
    this.bgmMode = mode;
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    if (this.bgmTimer) clearInterval(this.bgmTimer);
    this.bgmStep = 0;

    const bpm = MODE_BPM[mode] || 128;
    const eighthMs = Math.round((60 / (bpm * 2)) * 1000);
    this._eighthSec = eighthMs / 1000;

    const tick = () => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      this._lastSubBeatAt = this.ctx.currentTime;
      const s = this.bgmStep++;
      if (mode === 'lobby') {
        const bass = [130.8, 130.8, 146.8, 164.8, 174.6, 164.8, 146.8, 110.0];
        const lead = [523.2, 0, 659.2, 587.3, 523.2, 0, 392.0, 440.0];
        if (s % 2 === 0) this._tone('triangle', bass[(s >> 1) % bass.length], bass[(s >> 1) % bass.length], 0.34, 0.042);
        const ln = lead[s % lead.length];
        if (ln > 0) this._tone('sine', ln, ln * 1.004, 0.24, 0.028);
        if (s % 4 === 2) this._noise(0.03, 0.015, 3400);
      } else if (mode === 'urban') {
        const bass = [73.42, 73.42, 0, 87.31, 98.00, 0, 110.00, 87.31];
        const lead = [293.66, 349.23, 440.00, 0, 523.25, 440.00, 392.00, 349.23];
        const bn = bass[s % bass.length];
        if (bn > 0) this._tone('sawtooth', bn, bn * 0.98, 0.17, 0.046);
        const ln = lead[s % lead.length];
        if (ln > 0 && s % 2 === 0) this._tone('triangle', ln, ln, 0.14, 0.024);
        if (s % 4 === 0) this._tone('sine', 118, 40, 0.10, 0.078);
        if (s % 2 === 1) this._noise(0.024, 0.014, 5200);
        if (s % 4 === 2) this._noise(0.042, 0.028, 2500);
      } else if (mode === 'xianxia') {
        const penta = [293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 659.25, 587.33, 493.88, 440.00, 369.99, 329.63];
        const bass = [146.83, 0, 146.83, 0, 164.81, 0, 220.00, 0];
        const n = penta[s % penta.length];
        this._tone('triangle', n, n * 0.998, 0.26, 0.034);
        const bn = bass[s % bass.length];
        if (bn > 0) this._tone('sine', bn, bn, 0.38, 0.046);
        if (s % 4 === 0) this._tone('sine', 112, 46, 0.09, 0.052);
        if (s % 8 === 0) this._fmRing(880, 1.5, 0.8, 0.26, 0.018);
      } else if (mode === 'horror') {
        if (s % 4 === 0) this._tone('sine', 78, 36, 0.14, 0.080);
        if (s % 4 === 2) this._noise(0.035, 0.020, 2900);
        const eerie = [293.66, 0, 0, 311.13, 0, 0, 392.00, 0];
        const en = eerie[s % eerie.length];
        if (en > 0) this._tone('sawtooth', en * 0.5, en * 0.49, 0.28, 0.024);
        if (s % 16 === 14) this._noise(0.09, 0.024, 4200);
      }
    };
    tick();
    this.bgmTimer = setInterval(tick, eighthMs);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  // ==================== VOICEOVER (WEB SPEECH + 16-BIT BLIP) ====================
  speakLine(text, role = 'hero') {
    if (!this.enabled || !this.voiceEnabled || !text) return;
    this.stopVoice();
    const clean = String(text).replace(/[【】\[\]「」]/g, '').trim();
    if (!clean) return;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const u = new SpeechSynthesisUtterance(clean);
        u.lang = 'zh-CN';
        if (role === 'villain') { u.pitch = 1.28; u.rate = 1.2; }
        else if (role === 'crowd') { u.pitch = 1.38; u.rate = 1.28; }
        else if (role === 'system') { u.pitch = 1.12; u.rate = 1.28; }
        else if (role === 'horror') { u.pitch = 0.62; u.rate = 0.88; }
        else { u.pitch = 0.88; u.rate = 1.15; }
        u.volume = 0.85;
        window.speechSynthesis.speak(u);
      } catch {}
    }
    this.playVoiceBlip(role);
  }

  stopVoice() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  playVoiceBlip(role = 'hero') {
    if (!this.enabled || !this.ctx) return;
    const base = role === 'villain' ? 440 : role === 'crowd' ? 520 : role === 'system' ? 660 : role === 'horror' ? 165 : 285;
    const type = role === 'system' ? 'square' : role === 'horror' ? 'sawtooth' : 'triangle';
    for (let i = 0; i < 3; i++) {
      const f = base * (0.95 + Math.random() * 0.14);
      this._tone(type, f, f * 1.04, 0.042, 0.048, i * 0.052);
    }
  }

  // ==================== 11 BESPOKE RHYTHM-SYNCED WEAPON ATTACK & HIT SFX ====================

  playWeaponAttack(weaponId = 'palm', step = 0, isFinisher = false, opts = {}) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;

    // 1. Musical Rhythm-Game Beat Percussion & Melodic Motif Layer!
    this._playRhythmGrooveLayer(weaponId, step, isFinisher, opts.combo || 0);

    // Musical interval pitch ratios (Root, Major 2nd/Minor 3rd, 4th, 5th) instead of unmusical linear drift!
    const musicalRatios = [1.0, 1.122, 1.26, 1.498];
    const pitchVar = musicalRatios[step % 4];

    switch (weaponId) {
      case 'palm': {
        this._noiseSweep({ kind: 'snap', dur: isFinisher ? 0.14 : 0.075, vol: isFinisher ? 0.32 : 0.23, filterType: 'bandpass', f1: 2500 * pitchVar, f2: 1100, q: 1.8 });
        this._noiseSweep({ kind: 'white', dur: isFinisher ? 0.18 : 0.10, vol: 0.14, filterType: 'lowpass', f1: 950, f2: 260, q: 0.9 });
        this._tone('sine', (isFinisher ? 175 : 210) * (step === 3 ? 0.85 : 1.0), isFinisher ? 34 : 58, isFinisher ? 0.22 : 0.10, isFinisher ? 0.28 : 0.18);
        if (isFinisher) {
          this._tone('sawtooth', 110, 36, 0.24, 0.16, 0.02);
          this._fmRing(587.33, 1.5, 1.8, 0.22, 0.11, 0.01);
        }
        break;
      }

      case 'dragon_blade': {
        this._noiseSweep({ kind: 'white', dur: isFinisher ? 0.20 : 0.12, vol: 0.20, filterType: 'bandpass', f1: 2150 * pitchVar, f2: 480, q: 1.6 });
        this._fmRing(587.33 * pitchVar, 2.0, 2.1, isFinisher ? 0.26 : 0.15, 0.13);
        this._tone('triangle', 240 * pitchVar, 72, isFinisher ? 0.19 : 0.11, 0.19);
        if (isFinisher) {
          this._noiseSweep({ kind: 'rumble', dur: 0.26, vol: 0.25, filterType: 'lowpass', f1: 420, f2: 75, q: 1.2, delay: 0.03 });
        }
        break;
      }

      case 'smg_dual': {
        // Sub-beat rhythmic 16th-triplet burst locked to musical intervals!
        const bursts = isFinisher ? 4 : 3;
        const subStep = Math.min(0.044, this._eighthSec * 0.22);
        for (let b = 0; b < bursts; b++) {
          const d = b * subStep;
          this._noiseSweep({ kind: 'snap', dur: 0.052, vol: 0.22, filterType: 'highpass', f1: 1680 + b * 140, f2: 740, q: 1.1, delay: d });
          this._tone('sine', 235 + b * 18, 56, 0.054, 0.20, d);
          this._tone('square', this._getScaleFreq(step + b, 1), 320, 0.024, 0.058, d);
        }
        this._fmRing(3520, 1.5, 1.1, 0.065, 0.042, bursts * subStep);
        break;
      }

      case 'gatling_gold': {
        this._tone('sawtooth', 146.83 * pitchVar, 220 * pitchVar, 0.14, 0.075);
        const rounds = isFinisher ? 5 : 4;
        const subStep = Math.min(0.034, this._eighthSec * 0.18);
        for (let r = 0; r < rounds; r++) {
          const d = r * subStep;
          this._noiseSweep({ kind: 'snap', dur: 0.062, vol: 0.24, filterType: 'bandpass', f1: 1950 + r * 120, f2: 540, q: 1.0, delay: d });
          this._tone('triangle', 196, 46, 0.068, 0.22, d);
        }
        this._fmRing(2936, 1.5, 1.3, 0.08, 0.052, 0.08);
        break;
      }

      case 'grenade_launcher': {
        this._tone('sine', 255, 62, 0.19, 0.32, 0, 0.003);
        this._tone('triangle', 146.83 * pitchVar, 44, 0.22, 0.22, 0.008);
        this._noiseSweep({ kind: 'white', dur: 0.14, vol: 0.19, filterType: 'bandpass', f1: 680, f2: 190, q: 3.2 });
        this._fmRing(1468, 2.0, 1.4, 0.045, 0.08, 0.11, 'triangle');
        break;
      }

      case 'spirit_sword': {
        const swordNote = this._getScaleFreq(step * 2, 1);
        this._noiseSweep({ kind: 'white', dur: 0.12, vol: 0.16, filterType: 'bandpass', f1: 3500 * pitchVar, f2: 1380, q: 2.2 });
        this._fmRing(swordNote, 1.5, 1.8, isFinisher ? 0.30 : 0.18, 0.125);
        this._tone('sine', swordNote * 1.5, swordNote * 2.0, 0.13, 0.065, 0.015);
        if (isFinisher) {
          // Ascending Pentatonic Immortal Sword Chime Arpeggio!
          [0, 2, 3, 5].forEach((deg, idx) => {
            this._fmRing(this._getScaleFreq(deg, 2), 2.0, 1.15, 0.22, 0.072, idx * 0.026);
          });
        }
        break;
      }

      case 'greatsword_heavy': {
        this._noiseSweep({ kind: 'rumble', dur: isFinisher ? 0.30 : 0.21, vol: 0.30, filterType: 'lowpass', f1: 620, f2: 95, q: 1.4 });
        this._tone('sine', 146.83 * (isFinisher ? 0.85 : 1.0), 30, isFinisher ? 0.28 : 0.19, 0.32);
        this._fmRing(293.66 * pitchVar, 2.5, 2.8, isFinisher ? 0.32 : 0.20, 0.15, 0.02, 'triangle');
        if (isFinisher) {
          this.playExplosion(0.62, 'heavy_slam');
        }
        break;
      }

      case 'thunder_halberd': {
        this._noiseSweep({ kind: 'white', dur: 0.15, vol: 0.19, filterType: 'bandpass', f1: 1850 * pitchVar, f2: 420, q: 1.5 });
        this._noiseSweep({ kind: 'snap', dur: 0.10, vol: 0.21, filterType: 'highpass', f1: 3400, f2: 1800, q: 2.8, delay: 0.02 });
        this._fmRing(this._getScaleFreq(step + 2, 1), 3.0, 3.2, 0.17, 0.13, 0.01, 'sawtooth');
        this._tone('sawtooth', 196, 48, 0.17, 0.16);
        break;
      }

      case 'flashlight': {
        if (isFinisher) {
          this.playStampSlam();
          this._fmRing(this._getScaleFreq(5, 0), 2.0, 2.2, 0.24, 0.14, 0.02);
        } else if (step === 1) {
          for (let i = 0; i < 3; i++) {
            const f = this._getScaleFreq(2 + i, 1);
            this._noiseSweep({ kind: 'snap', dur: 0.055, vol: 0.15, filterType: 'bandpass', f1: 2900, f2: 1400, q: 2.0, delay: i * 0.032 });
            this._fmRing(f, 1.5, 1.2, 0.12, 0.072, i * 0.032);
          }
        } else {
          this._fmRing(1760, 1.5, 1.1, 0.035, 0.085);
          this._tone('sine', 587.33, 2349.3, 0.10, 0.11, 0.01);
          this._noiseSweep({ kind: 'snap', dur: 0.085, vol: 0.14, filterType: 'highpass', f1: 3200, f2: 1200, q: 1.5 });
        }
        break;
      }

      case 'peach_wood_sword': {
        this._noiseSweep({ kind: 'snap', dur: 0.10, vol: 0.20, filterType: 'bandpass', f1: 2450 * pitchVar, f2: 880, q: 2.1 });
        this._tone('triangle', 349.23 * pitchVar, 118, 0.10, 0.16);
        this._fmRing(this._getScaleFreq(step + 3, 1), 2.0, 1.5, 0.21, 0.10, 0.018);
        break;
      }

      case 'crimson_chainsaw': {
        const baseSaw = 146.83 * (isFinisher ? 1.33 : (1.0 + (step % 3) * 0.12));
        this._tone('sawtooth', baseSaw * 0.75, baseSaw * 1.5, isFinisher ? 0.24 : 0.15, 0.22);
        this._tone('square', baseSaw * 1.5, baseSaw * 3.0, isFinisher ? 0.22 : 0.14, 0.12, 0.01);
        this._noiseSweep({ kind: 'white', dur: isFinisher ? 0.22 : 0.14, vol: 0.20, filterType: 'bandpass', f1: 3800, f2: 2100, q: 2.4 });
        break;
      }

      default:
        this.playSlap(step);
        break;
    }
  }

  /**
   * Plays meaty physical hit + Rhythm-Game "PERFECT!" Harmonic Call-and-Response Chime!
   */
  playWeaponHit(weaponId = 'palm', { isCrit = false, isFinisher = false, step = 0, combo = 0 } = {}) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this._lastHitSfxAt < 0.032) return;
    this._lastHitSfxAt = now;

    // 1. Sub-impact thud
    this._tone('sine', isCrit ? 156 : 132, 36, isCrit ? 0.14 : 0.09, isCrit ? 0.26 : 0.18);

    // 2. Rhythm-Game Musical Hit-Confirm Harmonic Interval (5th / Octave bright crystal answer!)
    const hitDeg = (step % 4) + (Math.min(16, combo) >> 2);
    const ansFreq = this._getScaleFreq(hitDeg + 2, 1);
    this._fmRing(ansFreq, 2.0, isCrit ? 1.45 : 0.9, isFinisher ? 0.19 : 0.11, isCrit ? 0.095 : 0.064, 0.008);
    if (isFinisher || (combo > 0 && combo % 8 === 0)) {
      this._fmRing(ansFreq * 1.5, 1.5, 1.1, 0.20, 0.072, 0.024);
    }

    // 3. Weapon-specific meaty impact transient
    if (weaponId === 'dragon_blade' || weaponId === 'spirit_sword' || weaponId === 'peach_wood_sword') {
      this._noiseSweep({ kind: 'snap', dur: 0.078, vol: isCrit ? 0.26 : 0.19, filterType: 'highpass', f1: 2450, f2: 960, q: 1.6 });
    } else if (weaponId === 'greatsword_heavy') {
      this._noiseSweep({ kind: 'rumble', dur: 0.16, vol: 0.28, filterType: 'lowpass', f1: 720, f2: 110, q: 1.3 });
      this._fmRing(440, 2.5, 2.6, 0.15, 0.14, 0, 'triangle');
    } else if (weaponId === 'thunder_halberd') {
      this._noiseSweep({ kind: 'snap', dur: 0.10, vol: 0.24, filterType: 'bandpass', f1: 3600, f2: 1200, q: 2.2 });
    } else if (weaponId === 'crimson_chainsaw') {
      for (let k = 0; k < 3; k++) {
        this._noiseSweep({ kind: 'snap', dur: 0.038, vol: 0.20, filterType: 'bandpass', f1: 2900 + k * 400, f2: 1500, q: 2.0, delay: k * 0.022 });
      }
    } else if (weaponId === 'smg_dual' || weaponId === 'gatling_gold') {
      this._noiseSweep({ kind: 'snap', dur: 0.052, vol: 0.20, filterType: 'bandpass', f1: 2150, f2: 860, q: 1.7 });
    } else {
      this._noiseSweep({ kind: 'snap', dur: 0.082, vol: isCrit ? 0.28 : 0.20, filterType: 'bandpass', f1: 1950, f2: 780, q: 1.9 });
    }

    if (isFinisher) {
      this.impact.playCritBoom(this.ctx, 0.72);
    }
  }

  /**
   * Crisp Zelda-style grass blade snip + leafy rustle when mowing 3D physical grass!
   */
  playGrassCut(cutCount = 1) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this._lastGrassSfxAt < 0.065) return;
    this._lastGrassSfxAt = now;
    const gain = Math.min(0.18, 0.085 + Math.min(18, cutCount) * 0.005);
    this._noiseSweep({ kind: 'snap', dur: 0.075, vol: gain, filterType: 'bandpass', f1: 4200, f2: 1950, q: 2.4 });
    this._noiseSweep({ kind: 'white', dur: 0.11, vol: gain * 0.65, filterType: 'highpass', f1: 2800, f2: 1400, q: 1.2, delay: 0.015 });
  }

  // ==================== GTA5 SATELLITE SWITCH & BOSS/DEATH FINALE CINEMA SFX ====================

  /**
   * Iconic GTA V Character-Switch heavy camera shutter + low radar sub-boom!
   */
  playGtaSwitchStep(stepIdx = 0, isDescent = false, isTouchdown = false) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;

    if (isTouchdown) {
      // Final street-level landing slam + harmonic lock-in!
      this._tone('sine', 165, 34, 0.26, 0.34, 0, 0.002);
      this._noiseSweep({ kind: 'snap', dur: 0.11, vol: 0.26, filterType: 'bandpass', f1: 2100, f2: 680, q: 1.6 });
      this._fmRing(this._getScaleFreq(5, 1), 1.5, 1.4, 0.28, 0.14, 0.02);
      return;
    }

    // Mechanical satellite shutter + deep low-end air pressure boom (`KA-THOOM!`)
    const pitchBase = isDescent ? (125 + stepIdx * 24) : (165 - stepIdx * 22);
    this._noiseSweep({ kind: 'snap', dur: 0.048, vol: 0.24, filterType: 'highpass', f1: 2800, f2: 1200, q: 1.9 });
    this._tone('sine', pitchBase, 32, 0.22, 0.32, 0.006, 0.002);
    this._noiseSweep({ kind: 'rumble', dur: 0.19, vol: 0.22, filterType: 'lowpass', f1: 540, f2: 90, q: 1.5, delay: 0.01 });
    // Subtle tactical GPS telemetry ping
    const pingFreq = isDescent ? (980 - stepIdx * 140) : (640 + stepIdx * 150);
    this._tone('sine', pingFreq, pingFreq * 1.02, 0.055, 0.055, 0.03);
  }

  /**
   * 3-Act Boss Defeat Execution Cinema Audio (`0`: Lethal Freeze, `1`: Supernova Shatter, `2`: Victory Fanfare)
   */
  playBossKillCinemaBeat(beat = 0) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (beat === 0) {
      // Lethal slow-mo freeze: razor blade ring + time-drop sub-bass
      this._fmRing(1174.66, 2.0, 2.6, 0.45, 0.20);
      this._tone('sine', 420, 34, 0.48, 0.36, 0, 0.004);
      this._noiseSweep({ kind: 'snap', dur: 0.14, vol: 0.32, filterType: 'highpass', f1: 3200, f2: 880, q: 2.0 });
    } else if (beat === 1) {
      // Boss shatter supernova explosion + crystal armor burst
      this.playExplosion(1.32, 'grenade');
      [880, 1174.66, 1479.98, 1760].forEach((f, idx) => {
        this._fmRing(f, 2.1, 2.2, 0.32, 0.12, idx * 0.03);
      });
    } else {
      // Triumphant Hero Spotlight Fanfare Chord!
      const notes = [293.66, 369.99, 440.00, 587.33, 880.00];
      notes.forEach((f, idx) => {
        this._tone('triangle', f, f * 1.002, 0.52, 0.11, idx * 0.045);
        this._fmRing(f * 2, 1.5, 1.0, 0.42, 0.06, idx * 0.045);
      });
    }
  }

  /**
   * Player Defeat / Director "NG! CUT!" Slow-Mo Noir Cinema Audio (`0`: Fatal Hit, `1`: Clapperboard NG Cut)
   */
  playPlayerDeathCinemaBeat(beat = 0) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (beat === 0) {
      // Fatal blow time-stop + heavy double-heartbeat + downward minor slide
      this._tone('sawtooth', 240, 42, 0.52, 0.26);
      this._noiseSweep({ kind: 'rumble', dur: 0.45, vol: 0.30, filterType: 'lowpass', f1: 680, f2: 65, q: 1.4 });
      this._tone('sine', 76, 34, 0.18, 0.30, 0.32);
      this._tone('sine', 68, 30, 0.22, 0.24, 0.50);
    } else {
      // Sharp studio clapperboard "NG! CUT!" snap + noir minor chord
      this.playClapperSlam();
      [293.66, 349.23, 440.00, 554.37].forEach((f, idx) => {
        this._tone('sine', f * 0.5, f * 0.495, 0.55, 0.085, 0.06 + idx * 0.03);
      });
    }
  }

  // ==================== EXPLOSION, BREAK & UI SFX ====================

  playExplosion(scale = 1.0, style = 'grenade') {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    const g = Math.min(1.35, Math.max(0.45, scale));

    this._noiseSweep({ kind: 'snap', dur: 0.075, vol: 0.34 * g, filterType: 'highpass', f1: 1800, f2: 420, q: 1.2 });
    this._tone('sine', 128, 24, 0.34 * g, 0.42 * g, 0.005, 0.004);
    this._tone('sawtooth', 86, 22, 0.28 * g, 0.24 * g, 0.012, 0.006);
    this._noiseSweep({ kind: 'rumble', dur: 0.52 * g, vol: 0.36 * g, filterType: 'lowpass', f1: 920, f2: 68, q: 1.35, delay: 0.018 });

    if (style === 'alchemy_pill_bomb') {
      this._fmRing(840, 2.4, 2.2, 0.28, 0.11 * g, 0.02);
    } else if (style === 'cursed_crt_bomb') {
      this._fmRing(2480, 2.87, 3.2, 0.18, 0.13 * g, 0.015);
    }
  }

  playBossBreak() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this._noiseSweep({ kind: 'snap', dur: 0.16, vol: 0.36, filterType: 'highpass', f1: 2600, f2: 900, q: 2.0 });
    this._tone('sine', 160, 28, 0.38, 0.40);
    [1180, 1760, 2480].forEach((f, idx) => {
      this._fmRing(f, 2.37, 2.8, 0.28, 0.14, idx * 0.028);
    });
    this.impact.playCritBoom(this.ctx, 1.0);
  }

  playBulletTimeEnter() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this._tone('sine', 520, 72, 0.38, 0.24, 0, 0.01);
    this._noiseSweep({ kind: 'white', dur: 0.34, vol: 0.18, filterType: 'bandpass', f1: 2800, f2: 240, q: 2.4 });
    this._tone('sine', 78, 38, 0.16, 0.24, 0.24);
  }

  playBulletTimeConfirm() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this._tone('triangle', 120, 880, 0.16, 0.22);
    this._fmRing(1046, 1.5, 1.8, 0.28, 0.18, 0.04);
    this._noiseSweep({ kind: 'snap', dur: 0.11, vol: 0.26, filterType: 'bandpass', f1: 2200, f2: 900, q: 1.8, delay: 0.03 });
    this._tone('sine', 145, 38, 0.20, 0.28, 0.04);
  }

  playUiHover() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    this._tone('triangle', 840, 1120, 0.028, 0.045);
  }

  playClapperSlam() {
    this.unlock();
    if (!this.enabled) return;
    this._noiseSweep({ kind: 'snap', dur: 0.085, vol: 0.32, filterType: 'bandpass', f1: 2400, f2: 1100, q: 2.0 });
    this._tone('triangle', 320, 78, 0.11, 0.24);
  }

  playShelfSlide() {
    this.unlock();
    if (!this.enabled) return;
    this._noiseSweep({ kind: 'white', dur: 0.11, vol: 0.16, filterType: 'bandpass', f1: 720, f2: 1450, q: 1.8 });
    this._tone('triangle', 260, 440, 0.09, 0.11);
  }

  playCrtStatic() {
    this.unlock();
    if (!this.enabled) return;
    this._noise(0.11, 0.13, 3600);
    this._tone('square', 880, 160, 0.06, 0.06);
  }

  playDiscInsert() {
    this.unlock();
    if (!this.enabled) return;
    this.playClapperSlam();
    this._tone('sine', 260, 780, 0.18, 0.13, 0.05);
    this._fmRing(1046, 1.5, 1.2, 0.22, 0.11, 0.12);
  }

  playStampSlam() {
    this.unlock();
    if (!this.enabled) return;
    this._noiseSweep({ kind: 'snap', dur: 0.12, vol: 0.28, filterType: 'bandpass', f1: 1100, f2: 420, q: 1.5 });
    this._tone('sine', 180, 42, 0.18, 0.28);
  }

  playSlap(step = 0) {
    this.playWeaponAttack('palm', step, step >= 2);
  }

  playDash() {
    this.unlock();
    if (!this.enabled) return;
    this._noiseSweep({ kind: 'white', dur: 0.09, vol: 0.14, filterType: 'bandpass', f1: 1600, f2: 3400, q: 1.8 });
    this._tone('sine', 380, 860, 0.09, 0.10);
  }

  playPerfectParry() {
    this.unlock();
    if (!this.enabled) return;
    this._fmRing(1174, 2.0, 2.4, 0.28, 0.20);
    this._fmRing(1760, 1.5, 1.8, 0.34, 0.16, 0.03);
    this._noiseSweep({ kind: 'snap', dur: 0.10, vol: 0.28, filterType: 'highpass', f1: 2800, f2: 1200, q: 2.0 });
    this.impact.playCritBoom(this.ctx, 1.0);
  }

  playUltimate() {
    this.unlock();
    if (!this.enabled) return;
    this.impact.playFeverChord(this.ctx, 1.2);
    this._tone('sine', 150, 30, 0.48, 0.34, 0.04);
    this._noiseSweep({ kind: 'rumble', dur: 0.42, vol: 0.28, filterType: 'lowpass', f1: 880, f2: 85, q: 1.3 });
  }

  playKill(combo = 1) {
    if (!this.enabled || !this.ctx) return;
    this.impact.playKillChime(combo, { ctxOverride: this.ctx, gainScale: 1.0 });
  }

  playHurt() {
    this.unlock();
    if (!this.enabled) return;
    this._tone('sawtooth', 180, 54, 0.16, 0.20);
    this._noiseSweep({ kind: 'snap', dur: 0.09, vol: 0.18, filterType: 'lowpass', f1: 680, f2: 180, q: 1.2 });
  }

  playRuleViolation() {
    this.unlock();
    if (!this.enabled) return;
    this._tone('sawtooth', 110, 82, 0.3, 0.22);
    this._tone('square', 660, 220, 0.22, 0.13, 0.05);
    this._noise(0.18, 0.18, 900);
  }

  playUiClick() {
    this.unlock();
    if (!this.enabled) return;
    this._tone('triangle', 680, 1020, 0.042, 0.09);
    this._noiseSweep({ kind: 'snap', dur: 0.022, vol: 0.06, filterType: 'highpass', f1: 3200, f2: 1800, q: 1.2 });
  }

  playChoiceConfirm() {
    this.unlock();
    if (!this.enabled) return;
    this._tone('triangle', 523, 784, 0.09, 0.13);
    this._fmRing(1046, 1.5, 1.1, 0.18, 0.12, 0.05);
  }

  // ==================== INCREMENTAL BUILDING DEMOLITION & GOLD MAGNET FOLEY ====================

  playBuildingHit(tier = 1, isCrush = false) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - (this._lastBldgHitAt || 0) < 0.045) return;
    this._lastBldgHitAt = now;

    const gain = isCrush ? 0.28 : 0.20;
    this._tone('sine', isCrush ? 142 : 118, 32, isCrush ? 0.16 : 0.11, gain);
    this._noiseSweep({
      kind: 'snap',
      dur: isCrush ? 0.11 : 0.075,
      vol: gain * 0.92,
      filterType: 'bandpass',
      f1: 1650 + tier * 140,
      f2: 520,
      q: 1.5,
    });
    if (isCrush) {
      this._fmRing(this._getScaleFreq(tier % 6, 1), 1.5, 1.2, 0.12, 0.075, 0.01);
    }
  }

  playArmorDeflect() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - (this._lastDeflectAt || 0) < 0.08) return;
    this._lastDeflectAt = now;
    this._fmRing(1960, 2.41, 2.6, 0.11, 0.11);
    this._tone('square', 520, 280, 0.06, 0.07);
  }

  playSliceCollapse(isGoldVault = false) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this._tone('sine', 148, 26, 0.34, 0.36, 0, 0.003);
    this._noiseSweep({ kind: 'rumble', dur: 0.38, vol: 0.32, filterType: 'lowpass', f1: 780, f2: 72, q: 1.35 });
    this._noiseSweep({ kind: 'snap', dur: 0.14, vol: 0.26, filterType: 'highpass', f1: 2600, f2: 760, q: 1.6, delay: 0.02 });
    if (isGoldVault) {
      [587.33, 880.0, 1174.66, 1760.0].forEach((f, idx) => {
        this._fmRing(f, 1.5, 1.25, 0.24, 0.10, 0.03 + idx * 0.028);
      });
    }
  }

  playBuildingCollapse(scale = 1.0) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    const g = Math.min(1.35, Math.max(0.6, scale));
    this._tone('sine', 132, 22, 0.46 * g, 0.40 * g, 0, 0.003);
    this._tone('sawtooth', 82, 24, 0.36 * g, 0.22 * g, 0.02, 0.005);
    this._noiseSweep({ kind: 'rumble', dur: 0.58 * g, vol: 0.38 * g, filterType: 'lowpass', f1: 860, f2: 58, q: 1.4, delay: 0.015 });
    this._noiseSweep({ kind: 'snap', dur: 0.16, vol: 0.28 * g, filterType: 'bandpass', f1: 2200, f2: 640, q: 1.4 });
  }

  playGoldPickup(streak = 0) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - (this._lastGoldSfxAt || 0) < 0.036) return;
    this._lastGoldSfxAt = now;
    const deg = streak % 8;
    const freq = this._getScaleFreq(deg, 1 + (streak >= 8 ? 1 : 0));
    this._fmRing(freq, 2.0, 0.85, 0.11, 0.078);
    this._tone('triangle', freq * 1.5, freq * 1.52, 0.065, 0.048, 0.008);
  }

  playUpgradeBuy(level = 1) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    const baseShift = Math.min(4, Math.floor(level / 3));
    [0, 2, 4, 5].forEach((deg, idx) => {
      const f = this._getScaleFreq(deg + baseShift, 1);
      this._tone('triangle', f, f * 1.004, 0.14, 0.095, idx * 0.032);
      if (idx === 3) {
        this._fmRing(f * 2, 1.5, 1.2, 0.22, 0.09, idx * 0.032);
      }
    });
  }

  playDroneLaser() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - (this._lastDroneSfxAt || 0) < 0.14) return;
    this._lastDroneSfxAt = now;
    this._tone('sine', 1180, 340, 0.065, 0.042);
    this._noiseSweep({ kind: 'snap', dur: 0.038, vol: 0.036, filterType: 'highpass', f1: 3600, f2: 1600, q: 1.8 });
  }

  // ==================== STEP 4: ORBITAL DRAGON LASER, DOMINO, WRECKING BALL & BLITZ SFX ====================

  playOrbitalLaser() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    // Satellite charge lock whine -> thunderous vertical plasma column drop!
    this._tone('sine', 640, 2180, 0.14, 0.14);
    this._fmRing(1320, 1.5, 2.2, 0.34, 0.16, 0.10);
    this._tone('sine', 180, 24, 0.56, 0.42, 0.11, 0.003);
    this._tone('sawtooth', 110, 28, 0.48, 0.24, 0.12, 0.005);
    this._noiseSweep({ kind: 'rumble', dur: 0.62, vol: 0.38, filterType: 'lowpass', f1: 1250, f2: 62, q: 1.5, delay: 0.11 });
    this._noiseSweep({ kind: 'white', dur: 0.24, vol: 0.22, filterType: 'bandpass', f1: 3400, f2: 880, q: 1.8, delay: 0.11 });
  }

  playDominoTiltCrash() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this._tone('sawtooth', 96, 38, 0.32, 0.20);
    this._noiseSweep({ kind: 'rumble', dur: 0.48, vol: 0.34, filterType: 'lowpass', f1: 680, f2: 65, q: 1.4, delay: 0.06 });
    this._tone('sine', 138, 26, 0.36, 0.36, 0.08);
  }

  playWreckingBallClang() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - (this._lastWreckClangAt || 0) < 0.09) return;
    this._lastWreckClangAt = now;
    this._fmRing(420, 2.38, 2.1, 0.14, 0.12, 0, 'triangle');
    this._tone('sine', 142, 40, 0.11, 0.20);
    this._noiseSweep({ kind: 'snap', dur: 0.075, vol: 0.16, filterType: 'bandpass', f1: 2100, f2: 720, q: 1.6 });
  }

  playTimeExtendTick(isBig = false) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (!isBig && now - (this._lastExtendSfxAt || 0) < 0.12) return;
    this._lastExtendSfxAt = now;
    const notes = isBig ? [587.33, 739.99, 880.0, 1174.66] : [587.33, 880.0];
    notes.forEach((f, idx) => {
      this._tone('triangle', f, f * 1.01, 0.10, isBig ? 0.11 : 0.075, idx * 0.036);
      if (isBig && idx === notes.length - 1) {
        this._fmRing(f * 2, 1.5, 1.1, 0.22, 0.09, idx * 0.036);
      }
    });
  }

  playBlueprintStamp() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this.playStampSlam();
    [293.66, 440.0, 587.33, 880.0].forEach((f, idx) => {
      this._fmRing(f * 2, 1.5, 1.2, 0.28, 0.095, 0.04 + idx * 0.034);
    });
  }
}
