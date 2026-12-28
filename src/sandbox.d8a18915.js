import {
  HitStopController,
  TraumaShake,
  SquashStretch,
  PixelModularPoseRig,
  MODULAR_WARDROBE_PRESETS,
  WEAPON_ACTION_SETS,
  BOSS_ACTION_SETS,
  buildModularHeroWardrobe,
  buildModularEnemyWardrobe,
} from '../engine/index.12c00f05.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// ==================== LIGHTWEIGHT PROCEDURAL SFX ====================
class SandboxSfx {
  constructor() {
    this.ctx = null;
  }
  _ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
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

// ==================== WEAPON LOADOUTS (10 PLAYABLE KITS) ====================
const WEAPON_LOADOUTS = [
  {
    key: '1', id: 'spirit_sword', name: '青云灵剑', tag: '近战·5招',
    kind: 'melee', color: '#38BDF8', dmg: 34, reach: 120, cd: 0.2,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.xianxia_immortal }, pixelScale: 2 }),
  },
  {
    key: '2', id: 'crimson_blade', name: '玄冥魔刀', tag: '重刃·5招',
    kind: 'melee', color: '#F43F5E', dmg: 44, reach: 132, cd: 0.24,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.crimson_demon }, pixelScale: 2 }),
  },
  {
    key: '3', id: 'palm', name: '龙王掌法', tag: '拳脚·5招',
    kind: 'melee', color: '#FACC15', dmg: 36, reach: 112, cd: 0.19,
    buildRig: () => {
      const cfg = buildModularHeroWardrobe(null, 'dragon_slap');
      return new PixelModularPoseRig({ wardrobe: cfg.wardrobe, ribbons: cfg.ribbons, pixelScale: 2 });
    },
  },
  {
    key: '4', id: 'spirit_bow', name: '逐风灵弓', tag: '弓箭·4招',
    kind: 'bow', color: '#34D399', dmg: 32, reach: 420, cd: 0.24,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.archer_ranger }, pixelScale: 2 }),
  },
  {
    key: '5', id: 'dual_pistol', name: '暗夜双枪', tag: '双枪·4招',
    kind: 'pistol', color: '#F97316', dmg: 22, reach: 440, cd: 0.16,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.gunslinger_noir }, pixelScale: 2 }),
  },
  {
    key: '6', id: 'rifle', name: '战术步枪', tag: '步枪·4招',
    kind: 'rifle', color: '#38BDF8', dmg: 26, reach: 520, cd: 0.17,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.tactical_rifleman }, pixelScale: 2 }),
  },
  {
    key: '7', id: 'shotgun', name: '重装霰弹', tag: '霰弹·4招',
    kind: 'shotgun', color: '#EF4444', dmg: 16, reach: 310, cd: 0.34,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.heavy_shotgunner }, pixelScale: 2 }),
  },
  {
    key: '8', id: 'flashlight', name: '驱魔手电', tag: '异能·4招',
    kind: 'exorcist', color: '#22D3EE', dmg: 30, reach: 240, cd: 0.23,
    buildRig: () => {
      const cfg = buildModularHeroWardrobe(null, 'horror_exorcist');
      return new PixelModularPoseRig({ wardrobe: cfg.wardrobe, ribbons: cfg.ribbons, pixelScale: 2 });
    },
  },
  {
    key: '9', id: 'crowbar', name: '战术撬棍', tag: '钝器·4招',
    kind: 'melee', color: '#F59E0B', dmg: 40, reach: 118, cd: 0.23,
    buildRig: () => {
      const cfg = buildModularHeroWardrobe(null, 'bunker_tactical');
      return new PixelModularPoseRig({ wardrobe: cfg.wardrobe, ribbons: cfg.ribbons, pixelScale: 2 });
    },
  },
  {
    key: '0', id: 'boss_cannon', name: 'BOSS 机甲炮', tag: 'Boss·3招',
    kind: 'boss', color: '#A855F7', dmg: 52, reach: 460, cd: 0.32,
    buildRig: () => {
      const cfg = buildModularEnemyWardrobe('boss_young_master', { isBoss: true });
      return new PixelModularPoseRig({ wardrobe: cfg.wardrobe, ribbons: cfg.ribbons, pixelScale: 2 });
    },
  },
];

// ==================== SANDBOX ENGINE ====================
const canvas = document.getElementById('sandboxCanvas');
const ctx = canvas.getContext('2d');
const sfx = new SandboxSfx();
const hitStop = new HitStopController({ defaultScale: 0.1, maxDuration: 0.22 });
const shake = new TraumaShake({ decayRate: 2.8, maxOffset: 14, maxRoll: 0.012 });

const WORLD_W = 1440;
const WORLD_H = 820;

const state = {
  viewW: window.innerWidth,
  viewH: window.innerHeight,
  zoom: 1.4,
  windSpeed: 20,
  robeOverride: 'auto',
  hemTorn: false,
  dummyAttackOn: false,
  elapsed: 0,
  combo: 0,
  comboTimer: 0,
  loadoutIdx: 0,
  keys: new Set(),
  mouseMoved: false,
  mouseX: window.innerWidth * 0.65,
  mouseY: window.innerHeight * 0.5,
  mouseWorldX: WORLD_W * 0.56,
  mouseWorldY: WORLD_H * 0.54,
  player: {
    x: WORLD_W * 0.38,
    y: WORLD_H * 0.54,
    vx: 0,
    vy: 0,
    facing: 1,
    aimAngle: 0,
    comboStep: 0,
    comboReset: 0,
    attackCd: 0,
    dashCd: 0,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    hitFlash: 0,
    rig: null,
  },
  dummies: [],
  projectiles: [],
  effects: [],
  particles: [],
  afterimages: [],
  floatTexts: [],
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  state.viewW = window.innerWidth;
  state.viewH = window.innerHeight;
  canvas.width = Math.round(state.viewW * dpr);
  canvas.height = Math.round(state.viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function spawnDummies() {
  const specs = [
    { type: 'security_guard', label: '壮硕木桩', x: WORLD_W * 0.49, y: WORLD_H * 0.44, hp: 320, isElite: false },
    { type: 'sect_disciple', label: '敏捷剑修桩', x: WORLD_W * 0.54, y: WORLD_H * 0.55, hp: 280, isElite: false },
    { type: 'taser_merc', label: '重甲精英桩', x: WORLD_W * 0.48, y: WORLD_H * 0.66, hp: 460, isElite: true },
    { type: 'boss_sect_master', label: '魔尊 BOSS 桩', x: WORLD_W * 0.61, y: WORLD_H * 0.52, hp: 850, isBoss: true },
  ];
  state.dummies = specs.map((s, idx) => {
    const built = buildModularEnemyWardrobe(s.type, { isBoss: Boolean(s.isBoss), isElite: Boolean(s.isElite) });
    return {
      id: `dummy_${idx}`,
      label: s.label,
      isBoss: Boolean(s.isBoss),
      isElite: Boolean(s.isElite),
      x: s.x,
      y: s.y,
      homeX: s.x,
      homeY: s.y,
      hp: s.hp,
      maxHp: s.hp,
      radius: s.isBoss ? 28 : s.isElite ? 22 : 18,
      facing: -1,
      knockX: 0,
      knockY: 0,
      hitFlash: 0,
      windup: 0,
      attackCd: 1.8 + idx * 0.7,
      rig: new PixelModularPoseRig({ wardrobe: built.wardrobe, ribbons: built.ribbons, pixelScale: 2 }),
    };
  });
}

function getCurrentLoadout() {
  return WEAPON_LOADOUTS[state.loadoutIdx] || WEAPON_LOADOUTS[0];
}

function selectWeapon(idx) {
  state.loadoutIdx = clamp(idx, 0, WEAPON_LOADOUTS.length - 1);
  const lo = getCurrentLoadout();
  const rig = lo.buildRig();
  if (state.robeOverride !== 'auto') {
    rig.setWardrobe({ robeStyle: state.robeOverride });
  }
  if (state.hemTorn) {
    rig.setDamageState({ hemTorn: true, leftSleeveTorn: true });
  }
  state.player.rig = rig;
  state.player.comboStep = 0;
  state.effects.push({ kind: 'ring', x: state.player.x, y: state.player.y, r: 78, color: lo.color, life: 0.28, maxLife: 0.28 });
  state.floatTexts.push({ x: state.player.x, y: state.player.y - 76, text: `切换: ${lo.name}`, color: lo.color, scale: 1.15, life: 0.85, maxLife: 0.85 });
  sfx.play('parry', 0.85);
  syncUI();
}

function getMovesForLoadout(lo) {
  if (lo.kind === 'boss') return BOSS_ACTION_SETS.boss_young_master;
  return WEAPON_ACTION_SETS[lo.id]?.all || ['attack1', 'attack2', 'attack3'];
}

function fireAttack(forcedClip = null) {
  const p = state.player;
  const lo = getCurrentLoadout();
  if (!forcedClip && p.attackCd > 0) return;

  const step = p.comboStep;
  const isFinisher = step >= 2;
  p.comboStep = (step + 1) % 3;
  p.comboReset = 1.15;
  p.attackCd = forcedClip ? 0.16 : lo.cd;

  // Aim toward mouse cursor if moved, otherwise auto-lock nearest dummy for keyboard-only play
  let aimX = state.mouseWorldX;
  let aimY = state.mouseWorldY;
  if (!state.mouseMoved && state.dummies.length > 0) {
    let nearest = state.dummies[0];
    let bestD = Infinity;
    for (const d of state.dummies) {
      const dd = Math.hypot(d.x - p.x, d.y - p.y);
      if (dd < bestD) { bestD = dd; nearest = d; }
    }
    aimX = nearest.x;
    aimY = nearest.y;
  }
  const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);
  p.aimAngle = aimAngle;
  if (Math.abs(Math.cos(aimAngle)) > 0.12) p.facing = Math.cos(aimAngle) >= 0 ? 1 : -1;

  let clipPlayed = forcedClip;
  if (forcedClip) {
    p.rig.triggerAction(forcedClip);
  } else if (lo.kind === 'boss') {
    clipPlayed = p.rig.triggerBossAttack(1, step);
  } else {
    clipPlayed = p.rig.triggerWeaponCombo(step);
  }

  // Forward kinetic lunge (or backward recoil for shotgun/cannon!)
  const lunge = (lo.kind === 'shotgun' || lo.kind === 'boss') ? -14 : (lo.kind === 'melee' ? (isFinisher ? 24 : 14) : 4);
  const sx = p.x;
  const sy = p.y;
  p.x = clamp(p.x + Math.cos(aimAngle) * lunge, 60, WORLD_W - 60);
  p.y = clamp(p.y + Math.sin(aimAngle) * lunge, 100, WORLD_H - 60);
  if (Math.abs(lunge) >= 12) {
    state.afterimages.push({ x: sx, y: sy, facing: p.facing, life: 0.18, maxLife: 0.18 });
  }

  // Spawn Weapon-Specific Projectiles or Melee Hitbox
  const muzzleX = p.x + Math.cos(aimAngle) * 32;
  const muzzleY = p.y - 24 + Math.sin(aimAngle) * 18;

  if (lo.kind === 'bow') {
    sfx.play('bow', isFinisher ? 0.85 : 1.1);
    const isVolley = clipPlayed === 'bow_jump_volley';
    const isSlide = clipPlayed === 'bow_slide_shot';
    const isPower = clipPlayed === 'bow_power_draw';
    const count = isVolley ? 3 : isSlide ? 2 : 1;
    const spread = isVolley ? 0.16 : 0.09;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) * 0.5) * spread;
      const a = aimAngle + off;
      state.projectiles.push({
        kind: isPower ? 'power_arrow' : 'arrow',
        x: muzzleX, y: muzzleY,
        vx: Math.cos(a) * (isPower ? 860 : 680),
        vy: Math.sin(a) * (isPower ? 860 : 680),
        angle: a,
        dmg: isPower ? lo.dmg * 1.9 : lo.dmg,
        radius: isPower ? 18 : 11,
        pierce: isPower ? 5 : 1,
        color: isPower ? '#FEF08A' : '#34D399',
        life: 0.9,
        hitIds: new Set(),
      });
    }
    shake.add(isPower ? 0.42 : 0.16);
  } else if (lo.kind === 'pistol' || lo.kind === 'rifle') {
    sfx.play('gun', lo.kind === 'rifle' ? 0.88 : 1.15);
    const isSpin = clipPlayed === 'gun_gunfu_spin';
    const isDouble = clipPlayed === 'gun_double_tap' || clipPlayed === 'gun_fan_hammer' || clipPlayed === 'rifle_hip_spray';
    const isSnipe = clipPlayed === 'rifle_tactical_kneel';
    const shots = isSpin ? 8 : isDouble ? 2 : 1;
    for (let i = 0; i < shots; i++) {
      const a = isSpin ? (aimAngle + (i / shots) * Math.PI * 2) : (aimAngle + (Math.random() - 0.5) * (isSnipe ? 0.01 : 0.1));
      state.projectiles.push({
        kind: isSnipe ? 'snipe_bolt' : 'bullet',
        x: muzzleX + (i % 2) * 4,
        y: muzzleY + (i % 2 === 0 ? -3 : 3),
        vx: Math.cos(a) * (isSnipe ? 1050 : 840),
        vy: Math.sin(a) * (isSnipe ? 1050 : 840),
        angle: a,
        dmg: isSnipe ? lo.dmg * 2.2 : lo.dmg,
        radius: isSnipe ? 14 : 9,
        pierce: isSnipe ? 4 : 1,
        color: isSnipe ? '#38BDF8' : '#FEF08A',
        life: 0.72,
        hitIds: new Set(),
      });
    }
    shake.add(isSnipe ? 0.35 : 0.15);
  } else if (lo.kind === 'shotgun') {
    sfx.play('shotgun', 0.95);
    for (let i = 0; i < 6; i++) {
      const off = ((i / 5) - 0.5) * 0.42 + (Math.random() - 0.5) * 0.04;
      const a = aimAngle + off;
      state.projectiles.push({
        kind: 'pellet',
        x: muzzleX, y: muzzleY,
        vx: Math.cos(a) * (660 + Math.random() * 90),
        vy: Math.sin(a) * (660 + Math.random() * 90),
        angle: a,
        dmg: lo.dmg,
        radius: 10,
        pierce: 1,
        color: '#F97316',
        life: 0.38,
        hitIds: new Set(),
      });
    }
    shake.add(0.48);
  } else if (lo.kind === 'boss') {
    sfx.play('shotgun', 0.72);
    for (let i = -1; i <= 1; i++) {
      const a = aimAngle + i * 0.18;
      state.projectiles.push({
        kind: 'cannon_orb',
        x: muzzleX, y: muzzleY,
        vx: Math.cos(a) * 560,
        vy: Math.sin(a) * 560,
        angle: a,
        dmg: lo.dmg,
        radius: 18,
        pierce: 3,
        color: '#FACC15',
        life: 0.9,
        hitIds: new Set(),
      });
    }
    shake.add(0.5);
  } else {
    // Melee / Exorcist cone + crescent smear
    sfx.play('slash', isFinisher ? 0.8 : 1.05 + step * 0.1);
    state.effects.push({
      kind: 'slash',
      x: p.x + Math.cos(aimAngle) * 18,
      y: p.y - 20 + Math.sin(aimAngle) * 12,
      angle: aimAngle,
      r: isFinisher ? lo.reach : lo.reach * 0.82,
      color: lo.color,
      flip: step === 1,
      life: 0.24,
      maxLife: 0.24,
    });
    if (lo.id === 'spirit_sword' || lo.id === 'crimson_blade' || lo.kind === 'exorcist') {
      state.projectiles.push({
        kind: 'wave',
        x: muzzleX, y: muzzleY,
        vx: Math.cos(aimAngle) * 560,
        vy: Math.sin(aimAngle) * 560,
        angle: aimAngle,
        dmg: Math.round(lo.dmg * 0.65),
        radius: 22,
        pierce: 3,
        color: lo.color,
        life: 0.55,
        hitIds: new Set(),
      });
    }
    let hits = 0;
    for (const d of state.dummies) {
      const dx = d.x - p.x;
      const dy = d.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= lo.reach + d.radius) {
        let diff = Math.abs(Math.atan2(dy, dx) - aimAngle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff <= 1.35 || dist < 52) {
          damageDummy(d, Math.round(lo.dmg * (isFinisher ? 1.55 : 1.0)), isFinisher, p.x, p.y, isFinisher ? 340 : 175, lo.color);
          hits++;
        }
      }
    }
    if (hits > 0) {
      if (isFinisher) hitStop.trigger(0.065, 0.1);
      shake.add(isFinisher ? 0.42 : 0.18);
    }
  }

  syncMoveHighlight(clipPlayed);
}

function triggerDash() {
  const p = state.player;
  if (p.dashCd > 0) return;

  // Check for parry on any winding-up dummy!
  const parryTarget = state.dummies.find((d) => d.windup > 0 && Math.hypot(d.x - p.x, d.y - p.y) < 190);
  if (parryTarget) {
    p.dashCd = 0.28;
    p.rig.triggerAction('parry', 0.34);
    sfx.play('parry', 1.1);
    hitStop.trigger(0.18, 0.08);
    shake.add(0.65);
    state.effects.push({ kind: 'ring', x: p.x, y: p.y, r: 160, color: '#FACC15', life: 0.34, maxLife: 0.34 });
    state.floatTexts.push({ x: p.x, y: p.y - 72, text: '完美防反!!', color: '#FACC15', scale: 1.45, life: 0.95, maxLife: 0.95 });
    parryTarget.windup = 0;
    parryTarget.attackCd = 2.0;
    damageDummy(parryTarget, 110, true, p.x, p.y, 440, '#FACC15');
    return;
  }

  let dx = 0, dy = 0;
  if (state.keys.has('KeyA') || state.keys.has('ArrowLeft')) dx -= 1;
  if (state.keys.has('KeyD') || state.keys.has('ArrowRight')) dx += 1;
  if (state.keys.has('KeyW') || state.keys.has('ArrowUp')) dy -= 1;
  if (state.keys.has('KeyS') || state.keys.has('ArrowDown')) dy += 1;
  const len = Math.hypot(dx, dy);
  p.dashDirX = len > 0.01 ? dx / len : p.facing;
  p.dashDirY = len > 0.01 ? dy / len : 0;
  p.dashTimer = 0.17;
  p.dashCd = 0.45;
  p.rig.triggerAction('dash', 0.2);
  sfx.play('slash', 1.5);
}

function triggerUlt() {
  const p = state.player;
  const lo = getCurrentLoadout();
  p.rig.triggerAction('ult', 0.85);
  sfx.play('parry', 0.7);
  hitStop.trigger(0.14, 0.12);
  shake.add(0.75);
  state.effects.push({ kind: 'ring', x: p.x, y: p.y, r: 280, color: lo.color, life: 0.5, maxLife: 0.5 });
  state.floatTexts.push({ x: p.x, y: p.y - 82, text: `奥义 · ${lo.name}!!`, color: '#FACC15', scale: 1.5, life: 1.1, maxLife: 1.1 });
  for (const d of state.dummies) {
    if (Math.hypot(d.x - p.x, d.y - p.y) <= 320) {
      damageDummy(d, 135, true, p.x, p.y, 420, lo.color);
    }
  }
}

function damageDummy(d, dmg, isCrit, fromX, fromY, knock, color) {
  d.hp -= dmg;
  d.hitFlash = 0.12;
  const dx = d.x - fromX;
  const dy = d.y - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  const resist = d.isBoss ? 0.25 : d.isElite ? 0.5 : 1.0;
  d.knockX += (dx / dist) * knock * resist;
  d.knockY += (dy / dist) * knock * resist;
  d.rig.triggerAction('hurt', 0.2);
  sfx.play('hit', isCrit ? 0.8 : 1.15);

  // Trigger 5-zone battle damage on dummy!
  const debris = d.rig.applyBattleDamage(Math.max(0, d.hp) / d.maxHp, { fromDir: dx >= 0 ? 1 : -1 });
  for (const item of debris) {
    if (item.label) {
      state.floatTexts.push({ x: d.x, y: d.y - 78, text: item.label, color: '#38BDF8', scale: 1.1, life: 0.9, maxLife: 0.9 });
    }
  }

  // Pixel spark burst
  for (let i = 0; i < (isCrit ? 12 : 6); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 80 + Math.random() * 190;
    state.particles.push({
      x: d.x, y: d.y - 26,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      size: isCrit ? 4 : 3, color: isCrit ? '#FACC15' : color,
      life: 0.25 + Math.random() * 0.2, maxLife: 0.45,
    });
  }

  state.combo += 1;
  state.comboTimer = 3.5;
  state.floatTexts.push({
    x: d.x + (Math.random() - 0.5) * 20,
    y: d.y - (d.isBoss ? 88 : 66),
    text: isCrit ? `CRIT ${dmg}!` : `${dmg}`,
    color: isCrit ? '#FACC15' : '#FFFFFF',
    scale: isCrit ? 1.3 : 1.0,
    life: 0.72, maxLife: 0.72,
  });

  // Auto-revive dummy on defeat so user can keep testing endlessly!
  if (d.hp <= 0) {
    d.hp = d.maxHp;
    d.rig.setDamageState({ headgearLost: false, leftSleeveTorn: false, rightSleeveTorn: false, hemTorn: false, chestScorched: false });
    state.effects.push({ kind: 'ring', x: d.x, y: d.y, r: 90, color: '#34D399', life: 0.35, maxLife: 0.35 });
    state.floatTexts.push({ x: d.x, y: d.y - 90, text: '木桩满血复活!', color: '#34D399', scale: 1.15, life: 0.95, maxLife: 0.95 });
  }
}

// ==================== INPUT BINDINGS ====================
window.addEventListener('keydown', (e) => {
  state.keys.add(e.code);
  if (e.code === 'KeyJ') { e.preventDefault(); fireAttack(); }
  else if (e.code === 'KeyK' || e.code === 'Space') { e.preventDefault(); triggerDash(); }
  else if (e.code === 'KeyL' || e.code === 'KeyQ') { e.preventDefault(); triggerUlt(); }
  else if (e.code.startsWith('Digit')) {
    const n = parseInt(e.code.replace('Digit', ''), 10);
    const idx = n === 0 ? 9 : n - 1;
    if (idx >= 0 && idx < WEAPON_LOADOUTS.length) selectWeapon(idx);
  }
});
window.addEventListener('keyup', (e) => state.keys.delete(e.code));

canvas.addEventListener('mousemove', (e) => {
  state.mouseMoved = true;
  state.mouseX = e.clientX;
  state.mouseY = e.clientY;
});
canvas.addEventListener('mousedown', (e) => {
  if (e.button === 0) fireAttack();
});

// ==================== UI WIRING ====================
const weaponBar = document.getElementById('weaponBar');
const movesBar = document.getElementById('movesBar');

WEAPON_LOADOUTS.forEach((lo, idx) => {
  const btn = document.createElement('button');
  btn.className = 'wep-btn';
  btn.dataset.idx = String(idx);
  btn.innerHTML = `<span class="wep-key">${lo.key}</span><span class="wep-name">${lo.name}</span><span class="wep-tag">${lo.tag}</span>`;
  btn.addEventListener('click', () => selectWeapon(idx));
  weaponBar.appendChild(btn);
});

function syncMoveHighlight(activeClip = null) {
  for (const el of movesBar.querySelectorAll('.move-chip')) {
    el.classList.toggle('playing', el.dataset.clip === activeClip);
  }
}

function syncUI() {
  const lo = getCurrentLoadout();
  document.getElementById('statWeapon').textContent = lo.name;
  for (const btn of weaponBar.querySelectorAll('.wep-btn')) {
    btn.classList.toggle('active', Number(btn.dataset.idx) === state.loadoutIdx);
  }
  movesBar.innerHTML = '';
  for (const clip of getMovesForLoadout(lo)) {
    const chip = document.createElement('button');
    chip.className = 'move-chip';
    chip.dataset.clip = clip;
    chip.textContent = `▶ ${clip}`;
    chip.addEventListener('click', () => fireAttack(clip));
    movesBar.appendChild(chip);
  }
}

document.getElementById('zoomBtns').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-zoom]');
  if (!btn) return;
  state.zoom = parseFloat(btn.dataset.zoom);
  for (const b of document.querySelectorAll('#zoomBtns button')) b.classList.toggle('active', b === btn);
});

document.getElementById('windBtns').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-wind]');
  if (!btn) return;
  state.windSpeed = parseFloat(btn.dataset.wind);
  for (const b of document.querySelectorAll('#windBtns button')) b.classList.toggle('active', b === btn);
});

document.getElementById('robeBtns').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-robe]');
  if (!btn) return;
  state.robeOverride = btn.dataset.robe;
  for (const b of document.querySelectorAll('#robeBtns button')) b.classList.toggle('active', b === btn);
  selectWeapon(state.loadoutIdx);
});

document.getElementById('btnToggleDamage').addEventListener('click', (e) => {
  state.hemTorn = !state.hemTorn;
  e.target.classList.toggle('active', state.hemTorn);
  e.target.textContent = `衣摆破损: ${state.hemTorn ? '开' : '关'}`;
  state.player.rig?.setDamageState({ hemTorn: state.hemTorn, leftSleeveTorn: state.hemTorn });
});

document.getElementById('btnDummyAttack').addEventListener('click', (e) => {
  state.dummyAttackOn = !state.dummyAttackOn;
  e.target.classList.toggle('active', state.dummyAttackOn);
  e.target.textContent = `木桩反击: ${state.dummyAttackOn ? '开' : '关'}`;
});

document.getElementById('btnResetDummies').addEventListener('click', () => {
  spawnDummies();
  state.combo = 0;
  sfx.play('parry', 1.2);
});

// ==================== UPDATE & RENDER LOOP ====================
let lastTs = performance.now();

function update(dt) {
  state.elapsed += dt;
  const p = state.player;
  const windX = -state.windSpeed + Math.sin(state.elapsed * 2.2) * (state.windSpeed * 0.25);
  const windY = Math.cos(state.elapsed * 1.7) * 5;

  if (p.attackCd > 0) p.attackCd = Math.max(0, p.attackCd - dt);
  if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
  if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
  if (p.comboReset > 0) {
    p.comboReset -= dt;
    if (p.comboReset <= 0) p.comboStep = 0;
  }
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.vx = p.dashDirX * 660;
    p.vy = p.dashDirY * 660;
    state.afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.16, maxLife: 0.16 });
  } else {
    let mx = 0, my = 0;
    if (state.keys.has('KeyA') || state.keys.has('ArrowLeft')) mx -= 1;
    if (state.keys.has('KeyD') || state.keys.has('ArrowRight')) mx += 1;
    if (state.keys.has('KeyW') || state.keys.has('ArrowUp')) my -= 1;
    if (state.keys.has('KeyS') || state.keys.has('ArrowDown')) my += 1;
    const len = Math.hypot(mx, my);
    const isSprint = state.keys.has('ShiftLeft') || state.keys.has('ShiftRight');
    const moveSpd = isSprint ? 275 : 135;
    if (len > 0.01) {
      p.vx = (mx / len) * moveSpd;
      p.vy = (my / len) * moveSpd;
      p.aimAngle = Math.atan2(p.vy, p.vx);
      if (Math.abs(p.vx) > 8) p.facing = p.vx > 0 ? 1 : -1;
    } else {
      p.vx = 0;
      p.vy = 0;
    }
  }

  p.x = clamp(p.x + p.vx * dt, 60, WORLD_W - 60);
  p.y = clamp(p.y + p.vy * dt, 100, WORLD_H - 60);

  p.rig?.update(dt, {
    vx: p.vx, vy: p.vy, aimAngle: p.aimAngle, facing: p.facing,
    windX, windY, dashing: p.dashTimer > 0, hurt: p.hitFlash > 0,
  });

  // Update Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    for (const d of state.dummies) {
      if (!pr.hitIds.has(d.id) && Math.hypot(pr.x - d.x, pr.y - (d.y - 24)) <= pr.radius + d.radius + 8) {
        pr.hitIds.add(d.id);
        const isCrit = pr.kind === 'power_arrow' || pr.kind === 'snipe_bolt' || pr.kind === 'cannon_orb';
        damageDummy(d, Math.round(pr.dmg), isCrit, pr.x - pr.vx * 0.02, pr.y - pr.vy * 0.02, isCrit ? 290 : 120, pr.color);
        pr.pierce -= 1;
        if (pr.pierce <= 0) { pr.life = 0; break; }
      }
    }
    if (pr.life <= 0) state.projectiles.splice(i, 1);
  }

  // Update Dummies
  for (const d of state.dummies) {
    if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt);
    d.x = clamp(d.x + d.knockX * dt, 80, WORLD_W - 80);
    d.y = clamp(d.y + d.knockY * dt, 120, WORLD_H - 80);
    d.knockX *= Math.exp(-dt * 9);
    d.knockY *= Math.exp(-dt * 9);
    // Gently drift back toward home spot if knocked far
    const hdx = d.homeX - d.x;
    const hdy = d.homeY - d.y;
    const hdist = Math.hypot(hdx, hdy);
    let dvx = 0, dvy = 0;
    if (hdist > 36 && Math.hypot(d.knockX, d.knockY) < 40) {
      dvx = (hdx / hdist) * 85;
      dvy = (hdy / hdist) * 85;
      d.x += dvx * dt;
      d.y += dvy * dt;
    }
    d.facing = p.x >= d.x ? 1 : -1;

    if (state.dummyAttackOn) {
      if (d.windup > 0) {
        d.windup -= dt;
        if (d.windup <= 0) {
          d.rig.triggerWeaponCombo(0, 0.38);
          d.attackCd = 2.4;
          if (Math.hypot(p.x - d.x, p.y - d.y) < 110 && p.dashTimer <= 0) {
            p.hitFlash = 0.14;
            p.rig.triggerAction('hurt', 0.24);
            shake.add(0.35);
            sfx.play('hit', 0.7);
          }
        }
      } else {
        d.attackCd -= dt;
        if (d.attackCd <= 0 && Math.hypot(p.x - d.x, p.y - d.y) < 220) {
          d.windup = 0.65;
        }
      }
    } else {
      d.windup = 0;
    }

    d.rig.update(dt, {
      vx: dvx + d.knockX, vy: dvy + d.knockY,
      aimAngle: Math.atan2(p.y - d.y, p.x - d.x),
      facing: d.facing, windX, windY, windup: d.windup, hurt: d.hitFlash > 0,
    });
  }

  for (let i = state.effects.length - 1; i >= 0; i--) {
    state.effects[i].life -= dt;
    if (state.effects[i].life <= 0) state.effects.splice(i, 1);
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= 0.92; pt.vy *= 0.92;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.afterimages.length - 1; i >= 0; i--) {
    state.afterimages[i].life -= dt;
    if (state.afterimages[i].life <= 0) state.afterimages.splice(i, 1);
  }
  for (let i = state.floatTexts.length - 1; i >= 0; i--) {
    const ft = state.floatTexts[i];
    ft.y -= 36 * dt; ft.life -= dt;
    if (ft.life <= 0) state.floatTexts.splice(i, 1);
  }
}

function render(rawDt) {
  const w = state.viewW;
  const h = state.viewH;
  const p = state.player;
  const z = state.zoom;
  const shk = shake.update(rawDt, state.elapsed);

  const viewWorldW = w / z;
  const viewWorldH = h / z;
  const rawCamX = p.x - viewWorldW * 0.44;
  const rawCamY = p.y - viewWorldH * 0.5;
  const maxCamX = Math.max(0, WORLD_W - viewWorldW);
  const maxCamY = Math.max(0, WORLD_H - viewWorldH);
  const camX = (viewWorldW >= WORLD_W ? (WORLD_W - viewWorldW) * 0.5 : clamp(rawCamX, 0, maxCamX)) + shk.x;
  const camY = (viewWorldH >= WORLD_H ? (WORLD_H - viewWorldH) * 0.5 : clamp(rawCamY, 0, maxCamY)) + shk.y;
  state.mouseWorldX = camX + state.mouseX / z;
  state.mouseWorldY = camY + state.mouseY / z;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#070B14';
  ctx.fillRect(0, 0, w, h);

  ctx.scale(z, z);
  ctx.translate(-Math.round(camX), -Math.round(camY));

  // Arena Floor Grid (Clean 16-bit Training Dojo Tiles)
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(40, 80, WORLD_W - 80, WORLD_H - 120);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1;
  for (let gx = 40; gx <= WORLD_W - 40; gx += 48) {
    ctx.beginPath(); ctx.moveTo(gx, 80); ctx.lineTo(gx, WORLD_H - 40); ctx.stroke();
  }
  for (let gy = 80; gy <= WORLD_H - 40; gy += 48) {
    ctx.beginPath(); ctx.moveTo(40, gy); ctx.lineTo(WORLD_W - 40, gy); ctx.stroke();
  }
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(40, 80, WORLD_W - 80, WORLD_H - 120);

  // Wind indicator lines on floor
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const wx = ((WORLD_W - (state.elapsed * (state.windSpeed * 2.4) + i * 173)) % (WORLD_W - 120) + (WORLD_W - 120)) % (WORLD_W - 120) + 60;
    const wy = 130 + (i * 57) % (WORLD_H - 220);
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx - 16 - state.windSpeed * 0.25, wy); ctx.stroke();
  }

  // Dash Afterimages
  for (const ai of state.afterimages) {
    ctx.save();
    ctx.globalAlpha = (ai.life / ai.maxLife) * 0.32;
    p.rig?.render(ctx, ai.x, ai.y, { facing: ai.facing, hitFlash: true });
    ctx.restore();
  }

  // Y-Sorted Entities
  const actors = [
    ...state.dummies.map((d) => ({ kind: 'dummy', y: d.y, ref: d })),
    { kind: 'player', y: p.y, ref: p },
  ].sort((a, b) => a.y - b.y);

  for (const act of actors) {
    if (act.kind === 'player') {
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      p.rig?.render(ctx, p.x, p.y, { facing: p.facing, hitFlash: p.hitFlash > 0, isFever: state.combo >= 10 });
    } else {
      const d = act.ref;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(d.x, d.y + 2, d.radius + 6, 7, 0, 0, Math.PI * 2); ctx.fill();
      const sq = SquashStretch.computeHitScale(d.hitFlash, 1.0);
      d.rig.render(ctx, d.x, d.y, { facing: d.facing, hitFlash: d.hitFlash > 0, scaleMult: (sq.sx + sq.sy) * 0.5 });

      const topY = d.y - (d.isBoss ? 116 : 84);
      if (d.windup > 0) {
        ctx.fillStyle = '#F43F5E';
        ctx.fillRect(Math.round(d.x - 10), Math.round(topY - 26), 20, 20);
        ctx.fillStyle = '#FEF08A';
        ctx.font = '900 15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('!', Math.round(d.x), Math.round(topY - 11));
      }
      // HP bar + label
      const bw = d.isBoss ? 64 : 44;
      ctx.fillStyle = '#090D16';
      ctx.fillRect(Math.round(d.x - bw * 0.5 - 1), Math.round(topY - 5), bw + 2, 6);
      ctx.fillStyle = d.isBoss ? '#A855F7' : d.isElite ? '#FACC15' : '#F43F5E';
      ctx.fillRect(Math.round(d.x - bw * 0.5), Math.round(topY - 4), Math.round(bw * (d.hp / d.maxHp)), 4);
      ctx.font = '700 10px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(d.label, Math.round(d.x), Math.round(topY - 9));
    }
  }

  // Projectiles
  for (const pr of state.projectiles) {
    ctx.save();
    ctx.translate(Math.round(pr.x), Math.round(pr.y));
    ctx.rotate(pr.angle);
    if (pr.kind === 'arrow' || pr.kind === 'power_arrow') {
      const len = pr.kind === 'power_arrow' ? 28 : 20;
      ctx.fillStyle = pr.color;
      ctx.fillRect(-len * 0.5, -2, len, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-len * 0.2, -1, len * 0.7, 2);
    } else if (pr.kind === 'bullet' || pr.kind === 'snipe_bolt' || pr.kind === 'pellet') {
      const len = pr.kind === 'snipe_bolt' ? 34 : pr.kind === 'pellet' ? 10 : 18;
      ctx.fillStyle = pr.color;
      ctx.fillRect(-len * 0.5, -1.5, len, 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, -1, len * 0.5, 2);
    } else if (pr.kind === 'cannon_orb') {
      ctx.fillStyle = '#F97316';
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(-6, 0, 20, -0.9, 0.9); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-4, 0, 18, -0.7, 0.7); ctx.stroke();
    }
    ctx.restore();
  }

  // Effects
  for (const fx of state.effects) {
    const t = Math.max(0, fx.life / fx.maxLife);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (fx.kind === 'ring') {
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 5 * t;
      ctx.globalAlpha = t;
      ctx.beginPath(); ctx.arc(fx.x, fx.y, fx.r * (1.15 - t * 0.75), 0, Math.PI * 2); ctx.stroke();
    } else if (fx.kind === 'slash') {
      ctx.translate(fx.x, fx.y);
      ctx.rotate(fx.angle);
      if (fx.flip) ctx.scale(1, -1);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 14 * t;
      ctx.globalAlpha = t;
      ctx.beginPath(); ctx.arc(0, 0, fx.r * 0.75, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4 * t;
      ctx.beginPath(); ctx.arc(0, 0, fx.r * 0.78, -0.9, 0.9); ctx.stroke();
    }
    ctx.restore();
  }

  // Particles & Floating Numbers
  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  for (const ft of state.floatTexts) {
    ctx.save();
    ctx.globalAlpha = clamp((ft.life / ft.maxLife) * 1.4, 0, 1);
    ctx.font = `900 ${Math.round(14 * ft.scale)}px "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#090D16';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, Math.round(ft.x), Math.round(ft.y));
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    ctx.restore();
  }

  ctx.restore();

  // Telemetry update
  document.getElementById('statClip').textContent = `${p.rig?.action || 'idle'} (${p.rig?.curPose || ''})`;
  document.getElementById('statCombo').textContent = `${state.combo} HIT · ${p.rig?.viewDir || 'down_side'}`;
  const windName = state.windSpeed >= 100 ? '狂风' : state.windSpeed >= 50 ? '强风' : '微风';
  document.getElementById('statEnv').textContent = `${state.zoom.toFixed(1)}x · ${windName}`;
}

function loop(ts) {
  const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;
  const scale = hitStop.step(rawDt);
  update(rawDt * scale);
  render(rawDt);
  requestAnimationFrame(loop);
}

spawnDummies();
selectWeapon(0);
requestAnimationFrame(loop);
