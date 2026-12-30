import { ImpactAudio, AudioSessionGuard } from '../../engine/index.cd099254.js';

/**
 * DramaAudio — V34 外部无缝 Stem BGM + 菜单低通 Ducking + 严格多音上限与材质体素拟音引擎
 *
 * V34 核心升级：
 * 1. 外部无缝循环 Stem 播放器（支持 Lyria 生成的 `assets/audio/bgm_base.mp3` / `bgm_fever.mp3` / `bgm_menu.mp3`，
 *    基于 AudioBufferSourceNode `loopStart`/`loopEnd` 无缝衔接，支持 Base/Fever/Menu 增益平滑 Crossfade；
 *    若外部音轨尚未放入则自动回退到高保真节奏程序化 BGM）。
 * 2. 弹窗低通滤波闪避（`setMenuDucking(active)`：`BiquadFilterNode` lowpass `20000Hz → 700Hz` + 增益闪避，丝滑无突兀）。
 * 3. 严格并发上限（最多 14 并发 SFX 声部）+ 按类别冷却节流（35–60ms）+ 节点 `onended` 强制 disconnect，
 *    彻底杜绝密集拆楼破音与 iOS/Safari WebView 内存泄漏。
 * 4. 材质区分体素碎裂拟音 `playVoxelBreak(material, count)`（`glass`/`concrete`/`steel`/`gold`）、
 *    五声阶封顶 +12 半音吸金音效、以及 6 种新工具与悬赏完成专属拟音。
 */

const MODE_BPM = {
  lobby: 118,
  urban: 132,
  xianxia: 126,
  horror: 122,
};

const MODE_SCALES = {
  urban: [293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 880.00],
  xianxia: [293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 659.25, 880.00],
  horror: [293.66, 311.13, 392.00, 440.00, 466.16, 587.33, 622.25, 880.00],
  lobby: [261.63, 329.63, 392.00, 493.88, 523.25, 659.25, 783.99, 1046.50],
};

// D-Major Pentatonic semitone offsets capped cleanly at +12 semitones (1 octave)
const GOLD_PENTATONIC_SEMITONES = [0, 2, 4, 7, 9, 12];

const WEAPON_GROOVE_EIGHTHS = {
  smg_dual: [0.75, 0.75, 0.75, 1.75],
  gatling_gold: [0.66, 0.66, 0.68, 1.50],
  crimson_chainsaw: [0.80, 0.80, 0.90, 1.50],
  palm: [1.0, 1.0, 1.0, 2.0],
  spirit_sword: [1.0, 1.0, 1.0, 2.0],
  peach_wood_sword: [1.0, 0.75, 1.25, 2.0],
  flashlight: [1.0, 1.0, 1.0, 2.0],
  dragon_blade: [1.0, 1.0, 1.25, 2.25],
  thunder_halberd: [1.25, 1.0, 1.25, 2.50],
  greatsword_heavy: [1.5, 1.5, 1.5, 2.5],
  grenade_launcher: [2.0, 2.0, 1.5, 2.5],
};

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

const MAX_SFX_VOICES = 14;

export class DramaAudio {
  constructor() {
    this.ctx = null;
    this.masterOut = null;
    this.bgmBus = null;
    this.bgmLowpass = null;
    this.compressor = null;
    this.saturator = null;
    this.noiseBuffers = null;
    this.enabled = true;
    this.impact = new ImpactAudio();
    this.bgmMode = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.voiceEnabled = true;

    // Polyphony & per-category throttling
    this._activeVoices = 0;
    this._catCooldowns = new Map();
    this._lastHitSfxAt = 0;
    this._lastGrassSfxAt = 0;
    this._lastSubBeatAt = 0;
    this._eighthSec = 60 / (132 * 2);
    this._barPhraseCount = 0;

    // External seamless BGM stem system
    this._menuDucked = false;
    this._bgmIntensity = 0; // 0 = base, 1 = fever
    this._externalStems = { base: null, fever: null, menu: null };
    this._activeStemNodes = { base: null, fever: null, menu: null };
    this._stemLoadAttempted = false;
    this._usingExternalStems = false;

    this.session = new AudioSessionGuard({
      isEnabled: () => this.enabled,
      onCreate: (ctx) => {
        this.ctx = ctx;
        this._configureMobileAudioSession();
        this._setupMasterChain();
        this._bakeNoiseBuffers();
        this.impact.attachContext(ctx);
        this._probeDefaultExternalStems();
      },
      onResume: (ctx) => {
        this.ctx = ctx;
        if (this.enabled && this.bgmMode && !this.bgmTimer && !this._usingExternalStems) {
          this.startBgm(this.bgmMode);
        }
      },
    });
  }

  _configureMobileAudioSession() {
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch {
      // Ignore browsers without AudioSession API
    }
  }

  unlock() {
    if (!this.enabled) return null;
    this._configureMobileAudioSession();
    this.ctx = this.session.unlock();
    return this.ctx;
  }

  _setupMasterChain() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    this.masterOut = ctx.createGain();
    this.masterOut.gain.value = 0.90;

    // Dedicated BGM Bus with lowpass menu ducking filter
    this.bgmBus = ctx.createGain();
    this.bgmBus.gain.value = 0.86;
    this.bgmLowpass = ctx.createBiquadFilter();
    this.bgmLowpass.type = 'lowpass';
    this.bgmLowpass.frequency.value = this._menuDucked ? 700 : 20000;
    this.bgmLowpass.Q.value = 0.8;
    this.bgmBus.connect(this.bgmLowpass);
    this.bgmLowpass.connect(this.masterOut);

    this.saturator = ctx.createWaveShaper();
    const n = 512;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * 1.38) / Math.tanh(1.38);
    }
    this.saturator.curve = curve;
    this.saturator.oversample = '2x';

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -13;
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

  _dest(isBgm = false) {
    if (isBgm && this.bgmBus) return this.bgmBus;
    return this.masterOut || this.ctx?.destination;
  }

  _canSpawnCategory(cat, minIntervalSec = 0.042) {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime;
    const last = this._catCooldowns.get(cat) || -99;
    if (now - last < minIntervalSec) return false;
    this._catCooldowns.set(cat, now);
    return true;
  }

  _canAllocateVoice(priority = false) {
    if (priority) return this._activeVoices < MAX_SFX_VOICES + 6;
    return this._activeVoices < MAX_SFX_VOICES;
  }

  _trackVoice(node, nodesToDisconnect = []) {
    this._activeVoices += 1;
    let cleaned = false;
    node.onended = () => {
      if (cleaned) return;
      cleaned = true;
      this._activeVoices = Math.max(0, this._activeVoices - 1);
      try { node.disconnect(); } catch {}
      for (let i = 0; i < nodesToDisconnect.length; i++) {
        try { nodesToDisconnect[i].disconnect(); } catch {}
      }
    };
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

  // ==================== MENU LOWPASS DUCKING & EXTERNAL SEAMLESS STEM BGM ====================

  setMenuDucking(active) {
    this._menuDucked = Boolean(active);
    if (!this.ctx || !this.bgmLowpass || !this.bgmBus) return;
    const now = this.ctx.currentTime;
    const targetFreq = this._menuDucked ? 700 : 20000;
    const targetGain = this._menuDucked ? 0.56 : 0.86;
    this.bgmLowpass.frequency.cancelScheduledValues(now);
    this.bgmLowpass.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setTargetAtTime(targetGain, now, 0.08);
    this._syncExternalStemMix();
  }

  setBgmIntensity(fever01 = 0) {
    this._bgmIntensity = Math.max(0, Math.min(1, Number(fever01) || 0));
    this._syncExternalStemMix();
  }

  async _probeDefaultExternalStems() {
    if (this._stemLoadAttempted || typeof fetch === 'undefined') return;
    this._stemLoadAttempted = true;
    await this.loadExternalBgmTracks({
      base: './assets/audio/bgm_base.mp3',
      fever: './assets/audio/bgm_fever.mp3',
      menu: './assets/audio/bgm_menu.mp3',
    });
  }

  async loadExternalBgmTracks(urls = {}) {
    if (!this.ctx || typeof fetch === 'undefined') return false;
    let loadedAny = false;
    const entries = Object.entries(urls);
    for (let i = 0; i < entries.length; i++) {
      const [key, url] = entries[i];
      if (!url) continue;
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        const buf = await this.ctx.decodeAudioData(arr);
        if (buf && buf.duration > 1.0) {
          this._externalStems[key] = buf;
          loadedAny = true;
        }
      } catch {
        // Silently fall back to procedural groove if stem file is not yet placed
      }
    }
    if (loadedAny && this.enabled && this.bgmMode) {
      this._startExternalStemsIfReady();
    }
    return loadedAny;
  }

  _stopExternalStems() {
    ['base', 'fever', 'menu'].forEach((k) => {
      const slot = this._activeStemNodes[k];
      if (slot) {
        try { slot.src.stop(); } catch {}
        try { slot.src.disconnect(); } catch {}
        try { slot.gain.disconnect(); } catch {}
        this._activeStemNodes[k] = null;
      }
    });
    this._usingExternalStems = false;
  }

  _startExternalStemsIfReady() {
    if (!this.ctx || !this.bgmBus) return false;
    const hasMain = Boolean(this._externalStems.base || this._externalStems.menu);
    if (!hasMain) return false;

    this._stopExternalStems();
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }

    const startAt = this.ctx.currentTime + 0.04;
    ['base', 'fever', 'menu'].forEach((k) => {
      const buf = this._externalStems[k];
      if (!buf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = Math.max(0.5, buf.duration - 0.02);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startAt);
      src.connect(gain);
      gain.connect(this.bgmBus);
      src.start(startAt);
      this._activeStemNodes[k] = { src, gain };
    });

    this._usingExternalStems = true;
    this._syncExternalStemMix();
    return true;
  }

  _syncExternalStemMix() {
    if (!this._usingExternalStems || !this.ctx) return;
    const now = this.ctx.currentTime;
    const isMenu = this.bgmMode === 'lobby' || this._menuDucked;
    const hasMenu = Boolean(this._activeStemNodes.menu);
    const hasFever = Boolean(this._activeStemNodes.fever);

    const menuVol = (isMenu && hasMenu) ? 0.85 : 0.0001;
    const baseVol = (isMenu && hasMenu) ? 0.0001 : (hasFever ? Math.max(0.28, 0.85 * (1 - this._bgmIntensity * 0.55)) : 0.85);
    const feverVol = (isMenu || !hasFever) ? 0.0001 : Math.max(0.0001, this._bgmIntensity * 0.85);

    const targets = { base: baseVol, fever: feverVol, menu: menuVol };
    ['base', 'fever', 'menu'].forEach((k) => {
      const slot = this._activeStemNodes[k];
      if (!slot) return;
      slot.gain.gain.cancelScheduledValues(now);
      slot.gain.gain.setTargetAtTime(targets[k], now, 0.18);
    });
  }

  // ==================== LOW-LEVEL SYNTHESIS PRIMITIVES (VOICE-CAPPED & LEAK-FREE) ====================

  _tone(type, f1, f2, dur, vol = 0.12, delay = 0, attack = 0.002, { isBgm = false, priority = false } = {}) {
    if (!this.enabled || !this.ctx) return;
    if (!isBgm && !this._canAllocateVoice(priority)) return;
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
    g.connect(this._dest(isBgm));
    if (!isBgm) this._trackVoice(osc, [g]);
    else osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch {} };
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _fmRing(carrierFreq, modRatio, modIndex, dur, vol = 0.11, delay = 0, carrierType = 'sine', { isBgm = false, priority = false } = {}) {
    if (!this.enabled || !this.ctx) return;
    if (!isBgm && !this._canAllocateVoice(priority)) return;
    const t = this.ctx.currentTime + delay;
    const car = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const outGain = this.ctx.createGain();

    car.type = carrierType;
    car.frequency.setValueAtTime(Math.max(20, carrierFreq), t);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(Math.max(20, carrierFreq * modRatio), t);

    modGain.gain.setValueAtTime(carrierFreq * modIndex, t);
    modGain.gain.exponentialRampToValueAtTime(1.0, t + dur * 0.85);

    outGain.gain.setValueAtTime(0.0001, t);
    outGain.gain.linearRampToValueAtTime(vol, t + 0.002);
    outGain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    mod.connect(modGain);
    modGain.connect(car.frequency);
    car.connect(outGain);
    outGain.connect(this._dest(isBgm));

    if (!isBgm) this._trackVoice(car, [mod, modGain, outGain]);
    else car.onended = () => { try { car.disconnect(); mod.disconnect(); modGain.disconnect(); outGain.disconnect(); } catch {} };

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
    isBgm = false,
    priority = false,
  } = {}) {
    if (!this.enabled || !this.ctx || !this.noiseBuffers) return;
    if (!isBgm && !this._canAllocateVoice(priority)) return;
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
    g.connect(this._dest(isBgm));
    if (!isBgm) this._trackVoice(src, [filter, g]);
    else src.onended = () => { try { src.disconnect(); filter.disconnect(); g.disconnect(); } catch {} };
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  _noise(dur = 0.08, vol = 0.12, freq = 1400, delay = 0, isBgm = false) {
    this._noiseSweep({ kind: 'snap', dur, vol, filterType: 'bandpass', f1: freq, f2: freq * 0.65, q: 1.3, delay, isBgm });
  }

  // ==================== RHYTHM-GAME BEAT CLOCK & GROOVE QUANTIZER ====================

  getRhythmicAttackSchedule(weaponId = 'palm', step = 0, isAutoAttack = true, fallbackCd = 0.24) {
    const mode = this.bgmMode || 'urban';
    const bpm = MODE_BPM[mode] || 132;
    const eighthSec = 60 / (bpm * 2);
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

    if (this.ctx && this._lastSubBeatAt > 0) {
      const sinceBeat = Math.max(0, this.ctx.currentTime - this._lastSubBeatAt);
      const nextGrid = Math.ceil((sinceBeat + cd - 0.03) / (eighthSec * 0.5)) * (eighthSec * 0.5);
      const targetCd = nextGrid - sinceBeat;
      if (Math.abs(targetCd - cd) <= 0.042 && targetCd >= 0.11) {
        cd = targetCd;
      }
    }

    return { cooldownSec: cd, beatUnits: units, isOnBeat: true };
  }

  _getScaleFreq(degreeIdx = 0, octaveShift = 0) {
    const scale = MODE_SCALES[this.bgmMode] || MODE_SCALES.urban;
    const safeIdx = ((degreeIdx % scale.length) + scale.length) % scale.length;
    return scale[safeIdx] * Math.pow(2, octaveShift);
  }

  _playRhythmGrooveLayer(weaponId = 'palm', step = 0, isFinisher = false, combo = 0) {
    if (!this.enabled || !this.ctx) return;
    const motif = WEAPON_MELODY_MOTIFS[weaponId] || WEAPON_MELODY_MOTIFS.palm;
    if (step === 0) this._barPhraseCount = (this._barPhraseCount + 1) % 4;
    const phraseShift = (this._barPhraseCount === 1 ? 1 : this._barPhraseCount === 3 ? 2 : 0);
    const noteFreq = this._getScaleFreq(motif[step % 4] + phraseShift, 0);
    const feverBoost = Math.min(1.22, 1.0 + Math.min(30, combo) * 0.007);

    if (step === 0) {
      this._tone('sine', 136, 42, 0.11, 0.14 * feverBoost, 0, 0.001);
    } else if (step === 1) {
      this._noiseSweep({ kind: 'snap', dur: 0.06, vol: 0.10 * feverBoost, filterType: 'bandpass', f1: 1950, f2: 1180, q: 2.1 });
    } else if (step === 2) {
      this._noiseSweep({ kind: 'white', dur: 0.05, vol: 0.07 * feverBoost, filterType: 'highpass', f1: 5800, f2: 3900, q: 1.5 });
    } else {
      this._tone('sine', 152, 34, 0.18, 0.19 * feverBoost, 0, 0.001);
    }

    this._tone('triangle', noteFreq, noteFreq * 1.003, isFinisher ? 0.17 : 0.10, (isFinisher ? 0.075 : 0.05) * feverBoost);
  }

  // ==================== DYNAMIC GENRE BGM SEQUENCER (ROUTED VIA bgmBus + bgmLowpass) ====================

  startBgm(mode = 'lobby') {
    this.bgmMode = mode;
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    if (this._usingExternalStems || this._startExternalStemsIfReady()) {
      this._syncExternalStemMix();
      return;
    }

    if (this.bgmTimer) clearInterval(this.bgmTimer);
    this.bgmStep = 0;

    const bpm = MODE_BPM[mode] || 132;
    const eighthMs = Math.round((60 / (bpm * 2)) * 1000);
    this._eighthSec = eighthMs / 1000;

    const tick = () => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      this._lastSubBeatAt = this.ctx.currentTime;
      const s = this.bgmStep++;
      const bgmOpt = { isBgm: true };

      if (mode === 'lobby') {
        const bass = [146.83, 146.83, 174.61, 196.00, 220.00, 196.00, 174.61, 130.81];
        const lead = [587.33, 0, 698.46, 659.25, 587.33, 0, 440.00, 523.25];
        if (s % 2 === 0) {
          const bf = bass[(s >> 1) % bass.length];
          this._tone('triangle', bf, bf, 0.34, 0.044, 0, 0.008, bgmOpt);
        }
        const ln = lead[s % lead.length];
        if (ln > 0) this._tone('sine', ln, ln * 1.003, 0.24, 0.026, 0, 0.006, bgmOpt);
        if (s % 4 === 2) this._noise(0.028, 0.014, 3600, 0, true);
      } else {
        // Upgraded Funk/Nu-Disco Demolition Groove in D Dorian (132 BPM)
        const bass = [73.42, 73.42, 0, 87.31, 98.00, 0, 110.00, 87.31, 73.42, 0, 98.00, 110.00, 130.81, 0, 110.00, 98.00];
        const lead = [293.66, 0, 349.23, 440.00, 0, 523.25, 440.00, 392.00, 293.66, 0, 392.00, 440.00, 587.33, 0, 523.25, 440.00];
        const bn = bass[s % bass.length];
        if (bn > 0) this._tone('sawtooth', bn, bn * 0.99, 0.16, 0.042, 0, 0.004, bgmOpt);
        const ln = lead[s % lead.length];
        if (ln > 0) this._tone('triangle', ln, ln, 0.13, 0.024, 0, 0.005, bgmOpt);
        if (s % 4 === 0) this._tone('sine', 124, 38, 0.10, 0.075, 0, 0.002, bgmOpt);
        if (s % 2 === 1) this._noise(0.022, 0.015, 5600, 0, true);
        if (s % 4 === 2) this._noise(0.040, 0.026, 2400, 0, true);
        if (s % 8 === 0) {
          // Warm electric piano chord stab
          this._tone('sine', 293.66, 293.66, 0.36, 0.018, 0, 0.01, bgmOpt);
          this._tone('sine', 349.23, 349.23, 0.36, 0.016, 0, 0.01, bgmOpt);
          this._tone('sine', 440.00, 440.00, 0.36, 0.015, 0, 0.01, bgmOpt);
        }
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
    this._stopExternalStems();
  }

  // ==================== VOICEOVER ====================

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
      this._tone(type, f, f * 1.04, 0.042, 0.045, i * 0.052);
    }
  }

  // ==================== WEAPON ATTACK & HIT SFX ====================

  playWeaponAttack(weaponId = 'palm', step = 0, isFinisher = false, opts = {}) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('weapon_atk', 0.045)) return;

    this._playRhythmGrooveLayer(weaponId, step, isFinisher, opts.combo || 0);
    const musicalRatios = [1.0, 1.122, 1.26, 1.498];
    const pitchVar = musicalRatios[step % 4];

    switch (weaponId) {
      case 'palm':
        this._noiseSweep({ kind: 'snap', dur: isFinisher ? 0.13 : 0.07, vol: isFinisher ? 0.28 : 0.20, filterType: 'bandpass', f1: 2500 * pitchVar, f2: 1100, q: 1.8 });
        this._tone('sine', (isFinisher ? 175 : 210) * (step === 3 ? 0.85 : 1.0), isFinisher ? 34 : 58, isFinisher ? 0.20 : 0.10, isFinisher ? 0.25 : 0.16);
        break;
      case 'dragon_blade':
        this._noiseSweep({ kind: 'white', dur: isFinisher ? 0.18 : 0.11, vol: 0.18, filterType: 'bandpass', f1: 2150 * pitchVar, f2: 480, q: 1.6 });
        this._fmRing(587.33 * pitchVar, 2.0, 2.0, isFinisher ? 0.22 : 0.14, 0.12);
        break;
      case 'smg_dual':
      case 'gatling_gold':
        this._noiseSweep({ kind: 'snap', dur: 0.05, vol: 0.20, filterType: 'highpass', f1: 1800, f2: 740, q: 1.1 });
        this._tone('sine', 235, 54, 0.055, 0.18);
        break;
      case 'grenade_launcher':
        this._tone('sine', 255, 62, 0.18, 0.28, 0, 0.003);
        this._noiseSweep({ kind: 'white', dur: 0.13, vol: 0.18, filterType: 'bandpass', f1: 680, f2: 190, q: 3.0 });
        break;
      default:
        this._noiseSweep({ kind: 'snap', dur: 0.09, vol: 0.20, filterType: 'bandpass', f1: 2200 * pitchVar, f2: 780, q: 1.7 });
        this._tone('triangle', 220 * pitchVar, 68, 0.11, 0.16);
        break;
    }
  }

  playWeaponHit(weaponId = 'palm', { isCrit = false, isFinisher = false, step = 0, combo = 0 } = {}) {
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('weapon_hit', 0.042)) return;

    this._tone('sine', isCrit ? 156 : 132, 36, isCrit ? 0.13 : 0.085, isCrit ? 0.24 : 0.16);
    const hitDeg = (step % 4) + (Math.min(12, combo) >> 2);
    const ansFreq = this._getScaleFreq(hitDeg + 2, 1);
    this._fmRing(ansFreq, 2.0, isCrit ? 1.4 : 0.85, isFinisher ? 0.17 : 0.10, isCrit ? 0.085 : 0.056, 0.008);
    this._noiseSweep({ kind: 'snap', dur: 0.075, vol: isCrit ? 0.24 : 0.17, filterType: 'bandpass', f1: 2050, f2: 820, q: 1.8 });

    if (isFinisher) {
      this.impact.playCritBoom(this.ctx, 0.68);
    }
  }

  playGrassCut(cutCount = 1) {
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('grass', 0.065)) return;
    const gain = Math.min(0.16, 0.08 + Math.min(16, cutCount) * 0.004);
    this._noiseSweep({ kind: 'snap', dur: 0.07, vol: gain, filterType: 'bandpass', f1: 4200, f2: 1950, q: 2.4 });
  }

  // ==================== MATERIAL-SPECIFIC VOXEL BREAK FOLEY ====================

  playVoxelBreak(material = 'concrete', count = 1) {
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory(`voxel_${material}`, 0.052)) return;
    const scale = Math.min(1.3, 0.82 + Math.min(10, count) * 0.05);

    if (material === 'glass') {
      this._fmRing(2640 + Math.random() * 520, 2.75, 1.8, 0.11, 0.075 * scale);
      this._noiseSweep({ kind: 'snap', dur: 0.075, vol: 0.14 * scale, filterType: 'highpass', f1: 4200, f2: 2400, q: 1.8 });
    } else if (material === 'steel') {
      this._fmRing(680 + Math.random() * 120, 2.41, 2.3, 0.15, 0.10 * scale, 0, 'triangle');
      this._noiseSweep({ kind: 'snap', dur: 0.065, vol: 0.15 * scale, filterType: 'bandpass', f1: 2400, f2: 960, q: 2.2 });
    } else if (material === 'gold') {
      this._fmRing(1174.66, 2.0, 1.0, 0.14, 0.085 * scale);
      this._tone('triangle', 1760, 1780, 0.09, 0.05 * scale, 0.012);
    } else {
      // concrete / brick
      this._tone('sine', 116, 42, 0.09, 0.16 * scale);
      this._noiseSweep({ kind: 'snap', dur: 0.09, vol: 0.17 * scale, filterType: 'bandpass', f1: 1120, f2: 380, q: 1.4 });
    }
  }

  // ==================== GTA5 SWITCH, EXPLOSION & UI SFX ====================

  playGtaSwitchStep(stepIdx = 0, isDescent = false, isTouchdown = false) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (isTouchdown) {
      this._tone('sine', 165, 34, 0.25, 0.32, 0, 0.002, { priority: true });
      this._noiseSweep({ kind: 'snap', dur: 0.10, vol: 0.24, filterType: 'bandpass', f1: 2100, f2: 680, q: 1.6, priority: true });
      this._fmRing(this._getScaleFreq(5, 1), 1.5, 1.3, 0.26, 0.12, 0.02, 'sine', { priority: true });
      return;
    }
    const pitchBase = isDescent ? (125 + stepIdx * 24) : (165 - stepIdx * 22);
    this._noiseSweep({ kind: 'snap', dur: 0.048, vol: 0.22, filterType: 'highpass', f1: 2800, f2: 1200, q: 1.9, priority: true });
    this._tone('sine', pitchBase, 32, 0.21, 0.28, 0.006, 0.002, { priority: true });
  }

  playBossKillCinemaBeat(beat = 0) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (beat === 0) {
      this._fmRing(1174.66, 2.0, 2.4, 0.42, 0.18, 0, 'sine', { priority: true });
      this._tone('sine', 420, 34, 0.45, 0.32, 0, 0.004, { priority: true });
    } else if (beat === 1) {
      this.playExplosion(1.25, 'grenade');
    } else {
      [293.66, 369.99, 440.00, 587.33].forEach((f, idx) => {
        this._tone('triangle', f, f * 1.002, 0.46, 0.10, idx * 0.045, 0.004, { priority: true });
      });
    }
  }

  playPlayerDeathCinemaBeat(beat = 0) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (beat === 0) {
      this._tone('sawtooth', 240, 42, 0.48, 0.24, 0, 0.004, { priority: true });
      this._tone('sine', 76, 34, 0.18, 0.28, 0.30, 0.002, { priority: true });
    } else {
      this.playClapperSlam();
    }
  }

  playExplosion(scale = 1.0, style = 'grenade') {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('explosion', 0.055)) return;
    const g = Math.min(1.28, Math.max(0.45, scale));
    this._noiseSweep({ kind: 'snap', dur: 0.075, vol: 0.30 * g, filterType: 'highpass', f1: 1800, f2: 420, q: 1.2, priority: true });
    this._tone('sine', 128, 24, 0.32 * g, 0.38 * g, 0.005, 0.004, { priority: true });
    this._noiseSweep({ kind: 'rumble', dur: 0.48 * g, vol: 0.32 * g, filterType: 'lowpass', f1: 900, f2: 68, q: 1.35, delay: 0.018, priority: true });
    if (style === 'alchemy_pill_bomb') {
      this._fmRing(840, 2.4, 2.0, 0.26, 0.10 * g, 0.02);
    }
  }

  playBossBreak() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this._noiseSweep({ kind: 'snap', dur: 0.15, vol: 0.32, filterType: 'highpass', f1: 2600, f2: 900, q: 2.0, priority: true });
    this._tone('sine', 160, 28, 0.36, 0.36, 0, 0.002, { priority: true });
    this.impact.playCritBoom(this.ctx, 0.95);
  }

  playBulletTimeEnter() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this._tone('sine', 520, 72, 0.35, 0.22);
    this._noiseSweep({ kind: 'white', dur: 0.30, vol: 0.16, filterType: 'bandpass', f1: 2800, f2: 240, q: 2.4 });
  }

  playBulletTimeConfirm() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this._tone('triangle', 120, 880, 0.15, 0.20);
    this._fmRing(1046, 1.5, 1.6, 0.25, 0.16, 0.04);
  }

  playUiHover() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    if (!this._canSpawnCategory('ui_hover', 0.04)) return;
    this._tone('triangle', 840, 1120, 0.026, 0.04);
  }

  playClapperSlam() {
    this.unlock();
    if (!this.enabled) return;
    this._noiseSweep({ kind: 'snap', dur: 0.085, vol: 0.28, filterType: 'bandpass', f1: 2400, f2: 1100, q: 2.0, priority: true });
    this._tone('triangle', 320, 78, 0.11, 0.22, 0, 0.002, { priority: true });
  }

  playShelfSlide() {
    this.unlock();
    if (!this.enabled) return;
    this._noiseSweep({ kind: 'white', dur: 0.10, vol: 0.14, filterType: 'bandpass', f1: 720, f2: 1450, q: 1.8 });
  }

  playCrtStatic() {
    this.unlock();
    if (!this.enabled) return;
    this._noise(0.10, 0.12, 3600);
  }

  playDiscInsert() {
    this.unlock();
    if (!this.enabled) return;
    this.playClapperSlam();
    this._fmRing(1046, 1.5, 1.2, 0.20, 0.10, 0.10);
  }

  playStampSlam() {
    this.unlock();
    if (!this.enabled) return;
    this._noiseSweep({ kind: 'snap', dur: 0.11, vol: 0.26, filterType: 'bandpass', f1: 1100, f2: 420, q: 1.5, priority: true });
    this._tone('sine', 180, 42, 0.17, 0.26, 0, 0.002, { priority: true });
  }

  playSlap(step = 0) {
    this.playWeaponAttack('palm', step, step >= 2);
  }

  playDash() {
    this.unlock();
    if (!this.enabled) return;
    this._noiseSweep({ kind: 'white', dur: 0.085, vol: 0.13, filterType: 'bandpass', f1: 1600, f2: 3400, q: 1.8 });
    this._tone('sine', 380, 860, 0.085, 0.09);
  }

  playPerfectParry() {
    this.unlock();
    if (!this.enabled) return;
    this._fmRing(1174, 2.0, 2.2, 0.26, 0.18, 0, 'sine', { priority: true });
    this._fmRing(1760, 1.5, 1.6, 0.30, 0.14, 0.03, 'sine', { priority: true });
    this.impact.playCritBoom(this.ctx, 0.95);
  }

  playUltimate() {
    this.unlock();
    if (!this.enabled) return;
    this.impact.playFeverChord(this.ctx, 1.15);
    this._tone('sine', 150, 30, 0.46, 0.32, 0.04, 0.002, { priority: true });
    this._noiseSweep({ kind: 'rumble', dur: 0.40, vol: 0.26, filterType: 'lowpass', f1: 880, f2: 85, q: 1.3, priority: true });
  }

  playKill(combo = 1) {
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('kill', 0.05)) return;
    this.impact.playKillChime(combo, { ctxOverride: this.ctx, gainScale: 0.95 });
  }

  playHurt() {
    this.unlock();
    if (!this.enabled) return;
    this._tone('sawtooth', 180, 54, 0.15, 0.18);
    this._noiseSweep({ kind: 'snap', dur: 0.08, vol: 0.16, filterType: 'lowpass', f1: 680, f2: 180, q: 1.2 });
  }

  playRuleViolation() {
    this.unlock();
    if (!this.enabled) return;
    if (!this._canSpawnCategory('reject', 0.08)) return;
    this._tone('sawtooth', 110, 82, 0.24, 0.18);
    this._tone('square', 660, 220, 0.18, 0.10, 0.04);
  }

  playUiClick() {
    this.unlock();
    if (!this.enabled) return;
    this._tone('triangle', 680, 1020, 0.040, 0.085, 0, 0.002, { priority: true });
    this._noiseSweep({ kind: 'snap', dur: 0.020, vol: 0.055, filterType: 'highpass', f1: 3200, f2: 1800, q: 1.2, priority: true });
  }

  playChoiceConfirm() {
    this.unlock();
    if (!this.enabled) return;
    this._tone('triangle', 523, 784, 0.09, 0.12, 0, 0.002, { priority: true });
    this._fmRing(1046, 1.5, 1.1, 0.17, 0.11, 0.05, 'sine', { priority: true });
  }

  // ==================== INCREMENTAL BUILDING DEMOLITION & GOLD MAGNET FOLEY ====================

  playBuildingHit(tier = 1, isCrush = false) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('bldg_hit', 0.05)) return;

    const mat = tier >= 4 ? 'glass' : tier === 3 ? 'steel' : 'concrete';
    this.playVoxelBreak(mat, isCrush ? 4 : 2);
    if (isCrush) {
      this._tone('sine', 142, 34, 0.14, 0.22);
    }
  }

  playArmorDeflect() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('deflect', 0.09)) return;
    this._fmRing(1960, 2.41, 2.4, 0.10, 0.10);
    this._tone('square', 520, 280, 0.055, 0.06);
  }

  playSliceCollapse(isGoldVault = false) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('slice_collapse', 0.06)) return;
    this._tone('sine', 148, 26, 0.32, 0.34, 0, 0.003, { priority: true });
    this._noiseSweep({ kind: 'rumble', dur: 0.36, vol: 0.30, filterType: 'lowpass', f1: 780, f2: 72, q: 1.35, priority: true });
    if (isGoldVault) {
      [587.33, 880.0, 1174.66].forEach((f, idx) => {
        this._fmRing(f, 1.5, 1.15, 0.22, 0.09, 0.03 + idx * 0.03, 'sine', { priority: true });
      });
    }
  }

  playBuildingCollapse(scale = 1.0) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('bldg_collapse', 0.06)) return;
    const g = Math.min(1.30, Math.max(0.6, scale));
    this._tone('sine', 132, 22, 0.42 * g, 0.38 * g, 0, 0.003, { priority: true });
    this._noiseSweep({ kind: 'rumble', dur: 0.54 * g, vol: 0.35 * g, filterType: 'lowpass', f1: 860, f2: 58, q: 1.4, delay: 0.015, priority: true });
    this._noiseSweep({ kind: 'snap', dur: 0.15, vol: 0.25 * g, filterType: 'bandpass', f1: 2200, f2: 640, q: 1.4, priority: true });
  }

  playGoldPickup(streak = 0) {
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('gold_pickup', 0.044)) return;
    // Pentatonic chime strictly capped at +12 semitones (1 octave above D5 = 587.33Hz -> D6 = 1174.66Hz)
    const idx = Math.min(GOLD_PENTATONIC_SEMITONES.length - 1, Math.max(0, Math.floor(streak / 2)));
    const semitones = GOLD_PENTATONIC_SEMITONES[idx];
    const freq = 587.33 * Math.pow(2, semitones / 12);
    this._fmRing(freq, 2.0, 0.78, 0.10, 0.072);
    this._tone('triangle', freq * 1.5, freq * 1.51, 0.06, 0.042, 0.008);
  }

  playUpgradeBuy(level = 1) {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    const baseShift = Math.min(3, Math.floor(level / 4));
    [0, 2, 4, 5].forEach((deg, idx) => {
      const f = this._getScaleFreq(deg + baseShift, 1);
      this._tone('triangle', f, f * 1.004, 0.13, 0.09, idx * 0.032, 0.002, { priority: true });
    });
  }

  playDroneLaser() {
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('drone_laser', 0.14)) return;
    this._tone('sine', 1180, 340, 0.06, 0.040);
  }

  // ==================== 12-TOOL DEMOLITION ARSENAL & BOUNTY SFX ====================

  playOrbitalLaser() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this._tone('sine', 640, 2180, 0.13, 0.13, 0, 0.002, { priority: true });
    this._fmRing(1320, 1.5, 2.0, 0.32, 0.14, 0.09, 'sine', { priority: true });
    this._tone('sine', 180, 24, 0.52, 0.38, 0.10, 0.003, { priority: true });
    this._noiseSweep({ kind: 'rumble', dur: 0.56, vol: 0.34, filterType: 'lowpass', f1: 1250, f2: 62, q: 1.5, delay: 0.10, priority: true });
  }

  playDominoTiltCrash() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('domino', 0.08)) return;
    this._tone('sawtooth', 96, 38, 0.30, 0.18);
    this._noiseSweep({ kind: 'rumble', dur: 0.44, vol: 0.30, filterType: 'lowpass', f1: 680, f2: 65, q: 1.4, delay: 0.05 });
  }

  playWreckingBallClang() {
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('wreck_ball', 0.09)) return;
    this._fmRing(420, 2.38, 2.0, 0.13, 0.11, 0, 'triangle');
    this._tone('sine', 142, 40, 0.10, 0.18);
  }

  playPlasmaCutter() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('plasma', 0.09)) return;
    this._tone('sawtooth', 920, 280, 0.24, 0.13);
    this._noiseSweep({ kind: 'white', dur: 0.26, vol: 0.18, filterType: 'bandpass', f1: 3800, f2: 1100, q: 3.2 });
    this._fmRing(740, 1.5, 1.9, 0.20, 0.09, 0.02);
  }

  playRailDriver() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('rail_driver', 0.10)) return;
    this._tone('sine', 240, 28, 0.24, 0.34, 0, 0.001, { priority: true });
    this._noiseSweep({ kind: 'snap', dur: 0.11, vol: 0.28, filterType: 'highpass', f1: 3200, f2: 900, q: 1.8, priority: true });
    this._fmRing(1480, 2.41, 2.4, 0.22, 0.12, 0.01, 'triangle', { priority: true });
  }

  playSingularityVortex() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('singularity', 0.12)) return;
    this._tone('sine', 340, 44, 0.36, 0.30, 0, 0.02, { priority: true });
    this._noiseSweep({ kind: 'white', dur: 0.34, vol: 0.18, filterType: 'bandpass', f1: 2400, f2: 180, q: 3.5, priority: true });
    this._fmRing(293.66, 1.5, 2.2, 0.32, 0.12, 0.06, 'sine', { priority: true });
  }

  playChainArc() {
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('chain_arc', 0.075)) return;
    [880, 1174.66, 1567.98].forEach((f, idx) => {
      this._tone('sawtooth', f, f * 0.72, 0.045, 0.065, idx * 0.022);
    });
    this._noiseSweep({ kind: 'snap', dur: 0.075, vol: 0.14, filterType: 'highpass', f1: 4200, f2: 2200, q: 2.2 });
  }

  playC4Detonate() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    if (!this._canSpawnCategory('c4', 0.08)) return;
    // Two armed beeps -> massive detonation boom
    this._tone('square', 1760, 1760, 0.032, 0.07, 0, 0.001, { priority: true });
    this._tone('square', 2200, 2200, 0.032, 0.08, 0.045, 0.001, { priority: true });
    this._tone('sine', 142, 22, 0.38, 0.40, 0.08, 0.002, { priority: true });
    this._noiseSweep({ kind: 'rumble', dur: 0.48, vol: 0.34, filterType: 'lowpass', f1: 980, f2: 64, q: 1.4, delay: 0.08, priority: true });
  }

  playBountyComplete() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    [587.33, 739.99, 880.0, 1174.66].forEach((f, idx) => {
      this._tone('triangle', f, f * 1.003, 0.18, 0.11, idx * 0.048, 0.002, { priority: true });
      if (idx === 3) {
        this._fmRing(f * 2, 1.5, 1.1, 0.30, 0.09, idx * 0.048, 'sine', { priority: true });
      }
    });
  }

  playTimeExtendTick(isBig = false) {
    if (!this.enabled || !this.ctx) return;
    if (!isBig && !this._canSpawnCategory('extend_tick', 0.12)) return;
    const notes = isBig ? [587.33, 739.99, 880.0, 1174.66] : [587.33, 880.0];
    notes.forEach((f, idx) => {
      this._tone('triangle', f, f * 1.01, 0.10, isBig ? 0.10 : 0.07, idx * 0.036);
    });
  }

  playBlueprintStamp() {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    this.playStampSlam();
    [293.66, 440.0, 587.33, 880.0].forEach((f, idx) => {
      this._fmRing(f * 2, 1.5, 1.2, 0.26, 0.09, 0.04 + idx * 0.034, 'sine', { priority: true });
    });
  }
}
