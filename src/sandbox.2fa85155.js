import {
  HitStopController,
  TraumaShake,
  PixelModularPoseRig,
  buildModularEnemyWardrobe,
} from '../engine/index.cd099254.js';
import { SandboxSfx } from './sandbox/SandboxSfx.c8943a7f.js';
import { WEAPON_LOADOUTS, getMovesForLoadout } from './sandbox/SandboxLoadouts.7d662f83.js';
import { renderSandboxFrame } from './sandbox/SandboxRenderer.7d45e9a5.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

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

function fireAttack(forcedClip = null) {
  const p = state.player;
  const lo = getCurrentLoadout();
  if (!forcedClip && p.attackCd > 0) return;

  const step = p.comboStep;
  const isFinisher = step >= 2;
  p.comboStep = (step + 1) % 3;
  p.comboReset = 1.15;
  p.attackCd = forcedClip ? 0.16 : lo.cd;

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

  const lunge = (lo.kind === 'shotgun' || lo.kind === 'boss') ? -14 : (lo.kind === 'melee' ? (isFinisher ? 24 : 14) : 4);
  const sx = p.x;
  const sy = p.y;
  p.x = clamp(p.x + Math.cos(aimAngle) * lunge, 60, WORLD_W - 60);
  p.y = clamp(p.y + Math.sin(aimAngle) * lunge, 100, WORLD_H - 60);
  if (Math.abs(lunge) >= 12) {
    state.afterimages.push({ x: sx, y: sy, facing: p.facing, life: 0.18, maxLife: 0.18 });
  }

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

  const debris = d.rig.applyBattleDamage(Math.max(0, d.hp) / d.maxHp, { fromDir: dx >= 0 ? 1 : -1 });
  for (const item of debris) {
    if (item.label) {
      state.floatTexts.push({ x: d.x, y: d.y - 78, text: item.label, color: '#38BDF8', scale: 1.1, life: 0.9, maxLife: 0.9 });
    }
  }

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

  for (const d of state.dummies) {
    if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt);
    d.x = clamp(d.x + d.knockX * dt, 80, WORLD_W - 80);
    d.y = clamp(d.y + d.knockY * dt, 120, WORLD_H - 80);
    d.knockX *= Math.exp(-dt * 9);
    d.knockY *= Math.exp(-dt * 9);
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

function loop(ts) {
  const rawDt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;
  const scale = hitStop.step(rawDt);
  update(rawDt * scale);
  renderSandboxFrame(ctx, state, shake, { worldW: WORLD_W, worldH: WORLD_H, rawDt });
  requestAnimationFrame(loop);
}

spawnDummies();
selectWeapon(0);
requestAnimationFrame(loop);
