/**
 * CombatSystem — V32 音游级节拍量化（Beat-Quantized Groove）11 大神兵 4 段连招 + 全场景物理挥剑割草 + 弹反榴弹与必杀系统
 */

import { clamp, dist, ARENA_W, ARENA_H, HALF_W, HALF_H } from './PhysicsCollision.0f992049.js';
import { damageProp } from './PropDestructionSystem.f0889427.js';
import {
  WEAPON_CATALOG,
  getDefaultWeaponIdForSeries,
  executeWeaponSpecialAttackEffects,
} from './WeaponsLootAndEvents.ed335bff.js';
import {
  tryDeflectNearbyOrdnance,
  triggerPixelExplosion,
} from './ExplosionAndRangedSystem.05e39c29.js';
import { getActiveVoxelProps } from '../render3d/world/VoxelWorldProps3D.5aafc494.js';

export function executePlayerAttack(engine, opts = {}) {
  if (
    !engine.running ||
    engine.paused ||
    engine.modalPaused ||
    engine.finaleTimer > 0 ||
    engine.skitTimer > 0 ||
    engine.cutscene ||
    engine.director?.isActive?.() ||
    engine.choiceDirector?.isActive?.() ||
    engine.finaleDirector?.isActive?.()
  ) {
    return;
  }
  const p = engine.player;
  if (p.attackCd > 0) return;

  if (engine.activeRule?.checkKind === 'forbid_attack') {
    engine._triggerRuleViolation('违背血字规则：红雾期禁止普攻！');
  }

  const wepId = p.activeWeaponId || getDefaultWeaponIdForSeries(engine.scene?.sceneId);
  const spec = WEAPON_CATALOG[wepId] || WEAPON_CATALOG.palm;
  const isAuto = Boolean(opts.isAuto);

  const step = p.comboStep || 0;
  const isFinisher = step >= 3;
  p.comboStep = (step + 1) % 4;
  p.comboResetTimer = 1.42;

  // V32 Beat-Quantized Rhythm Groove Schedule: locks auto-attack cadence onto the musical 8th/16th beat grid!
  const fallbackCd = spec.atkCooldown || 0.24;
  const schedule = engine.audio?.getRhythmicAttackSchedule?.(wepId, step, isAuto, fallbackCd);
  p.attackCd = schedule?.cooldownSec ?? (fallbackCd * (isFinisher ? 1.32 : 1.0));
  p.attackRecoil = isFinisher ? 0.44 : 0.26;
  p.rig?.triggerWeaponCombo(step, isFinisher ? 0.46 : 0.32);

  // Tactical Soft Auto-Lock Target Scoring (Proximity + Input Cone + Boss/Elite Priority + Target Stickiness)
  let aimAngle = p.aimAngle ?? (p.facing >= 0 ? 0 : Math.PI);
  const lockRange = spec.mode === 'rapid_gun' || spec.mode === 'gatling' || spec.mode === 'launcher' ? 450 : 365;
  let bestScore = -1e9;
  let bestTarget = null;
  for (const e of engine.enemies) {
    if (e.hp <= 0) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d > lockRange + (e.radius || 16)) continue;
    const toEnemyA = Math.atan2(e.y - p.y, e.x - p.x);
    const align = 0.5 + 0.5 * Math.cos(toEnemyA - aimAngle);
    const prox = 1.0 - Math.min(1.0, d / (lockRange + 24));
    const threatBonus = (e.isBoss ? 0.30 : e.isElite ? 0.16 : 0) + (e.windup > 0 ? 0.15 : 0);
    const stickyBonus = (p.lockedTarget && p.lockedTarget.id === e.id) ? 0.14 : 0;
    const score = prox * 0.62 + align * 0.26 + threatBonus + stickyBonus;
    if (score > bestScore) {
      bestScore = score;
      bestTarget = e;
    }
  }
  if (bestTarget) {
    aimAngle = Math.atan2(bestTarget.y - p.y, bestTarget.x - p.x);
    p.facing = Math.cos(aimAngle) >= 0 ? 1 : -1;
    p.lockedTarget = bestTarget;
    p.attackLockTimer = isFinisher ? 0.46 : 0.36;
    if (p.activeMount) {
      p.mountFacingYaw = aimAngle;
    }
  } else if (engine.buildingDestruction) {
    const nearBldg = engine.buildingDestruction.findNearestBuildingForAttack(p.x, p.y, aimAngle, 128);
    if (nearBldg) {
      const bx = clamp(p.x, nearBldg.minX, nearBldg.maxX);
      const by = clamp(p.y, nearBldg.minY, nearBldg.maxY);
      if (Math.hypot(bx - p.x, by - p.y) > 4) {
        aimAngle = Math.atan2(by - p.y, bx - p.x);
      } else {
        aimAngle = Math.atan2(nearBldg.cy - p.y, nearBldg.cx - p.x);
      }
      p.facing = Math.cos(aimAngle) >= 0 ? 1 : -1;
      if (p.activeMount) p.mountFacingYaw = aimAngle;
    } else {
      const nearVoxProp = getActiveVoxelProps()?.findNearestAliveProp(p.x, p.y, 92) || null;
      if (nearVoxProp) {
        aimAngle = Math.atan2(nearVoxProp.yPx - p.y, nearVoxProp.xPx - p.x);
        p.facing = Math.cos(aimAngle) >= 0 ? 1 : -1;
        if (p.activeMount) p.mountFacingYaw = aimAngle;
      }
    }
  }
  p.aimAngle = aimAngle;

  if (spec.mode !== 'rapid_gun' && spec.mode !== 'gatling' && spec.mode !== 'launcher') {
    tryDeflectNearbyOrdnance(engine, p.x + Math.cos(aimAngle) * 34, p.y + Math.sin(aimAngle) * 34, 88);
  }

  const isRangedFirearm = spec.mode === 'rapid_gun' || spec.mode === 'gatling' || spec.mode === 'launcher';
  const lungeDist = isRangedFirearm
    ? (spec.mode === 'launcher' ? -8 : -3)
    : (p.isSwimming ? 8 : (p.activeMount ? 22 : (isFinisher ? 26 : (spec.mode === 'chainsaw' ? 18 : 13))));

  const startX = p.x;
  const startY = p.y;
  p.x += Math.cos(aimAngle) * lungeDist;
  p.y += Math.sin(aimAngle) * lungeDist;
  engine._resolveObstacleCollisions(p);

  if (Math.abs(lungeDist) >= 10) {
    const ghostCount = isFinisher ? 2 : 1;
    for (let g = 0; g < ghostCount; g++) {
      const frac = g / Math.max(1, ghostCount);
      if (engine.afterimages.length >= 8) engine.afterimages.shift();
      engine.afterimages.push({
        x: startX + (p.x - startX) * frac,
        y: startY + (p.y - startY) * frac,
        elevationPx: p.elevationPx || 0,
        zLiftPx: p.zLiftPx || 0,
        facing: p.facing,
        viewDir: p.rig?.viewDir || 'down_side',
        pose: p.rig?.curPose || 'atk1_slash',
        color: g % 2 === 0 ? (spec.color || '#38BDF8') : '#A855F7',
        life: 0.18 + g * 0.04,
        maxLife: 0.22,
      });
    }
  }
  engine.effects.push({
    kind: 'dust_puff',
    x: startX,
    y: startY + 8,
    zPx: p.elevationPx || 0,
    angle: aimAngle + Math.PI,
    size: isFinisher ? 28 : 16,
    color: spec.color || '#CBD5E1',
    life: 0.24,
    maxLife: 0.24,
  });

  engine.scene.applyFoliageImpulse(
    p.x + Math.cos(aimAngle) * 48,
    p.y + Math.sin(aimAngle) * 48,
    isFinisher ? 165 : 115,
    isFinisher ? 1.45 : 0.9,
    engine.props
  );
  engine.scene.onCombatImpulse(
    p.x + Math.cos(aimAngle) * 56,
    p.y + Math.sin(aimAngle) * 56,
    isFinisher ? 230 : 155,
    Math.cos(aimAngle) * (isFinisher ? 250 : 125),
    Math.sin(aimAngle) * (isFinisher ? 190 : 95)
  );
  engine.hd2d?.waterRaytracer?.triggerRipple?.(
    p.x + Math.cos(aimAngle) * 46,
    p.y + Math.sin(aimAngle) * 46,
    isFinisher ? 1.15 : 0.65,
    { spawnSplash: isFinisher, dropletCount: 5 }
  );

  executeWeaponSpecialAttackEffects(engine, spec, aimAngle, isFinisher, step);

  if (isRangedFirearm) {
    executeFirearmVisualsAndPointBlank(engine, spec, step, isFinisher, aimAngle, isAuto);
  } else if (spec.id === 'greatsword_heavy' || spec.id === 'thunder_halberd' || spec.id === 'dragon_blade') {
    executeHeavyOrPolearmSlash(engine, spec, step, isFinisher, aimAngle, isAuto);
  } else if (spec.id === 'crimson_chainsaw' || spec.id === 'peach_wood_sword') {
    executeChainsawOrRitualBlade(engine, spec, step, isFinisher, aimAngle, isAuto);
  } else if (spec.id === 'spirit_sword') {
    attackCultivationSword(engine, spec, step, isFinisher, aimAngle, isAuto);
  } else if (spec.id === 'flashlight') {
    attackHorrorExorcist(engine, spec, step, isFinisher, aimAngle, isAuto);
  } else {
    attackDragonSlap(engine, spec, step, isFinisher, aimAngle, isAuto);
  }
}

function executeFirearmVisualsAndPointBlank(engine, spec, step, isFinisher, aimAngle, isAuto) {
  const p = engine.player;
  engine.audio?.playWeaponAttack?.(spec.id, step, isFinisher, { combo: engine.combo || 0, isAuto });
  const mx = p.x + Math.cos(aimAngle) * 32;
  const my = p.y - 16 + Math.sin(aimAngle) * 24;

  engine.effects.push({
    kind: 'hit_spark',
    x: mx,
    y: my,
    zPx: p.elevationPx || 0,
    angle: aimAngle,
    size: spec.mode === 'launcher' ? 56 : (spec.mode === 'gatling' ? 44 : 32),
    color: spec.color,
    life: 0.16,
    maxLife: 0.16,
  });
  engine.effects.push({
    kind: 'flame_cone',
    x: mx,
    y: my,
    zPx: p.elevationPx || 0,
    angle: aimAngle,
    radius: spec.mode === 'gatling' ? 116 : (spec.mode === 'launcher' ? 92 : 78),
    color: spec.color,
    life: 0.18,
    maxLife: 0.18,
  });
  engine._spawnBurstParticles(mx, my, spec.color, spec.mode === 'gatling' ? 12 : 7);

  applyMeleeCone(engine, aimAngle, 86, 1.15, Math.round(18 * p.atkMult), 190, false, {
    poiseMult: spec.poiseMult,
    weaponWords: spec.words,
    weaponId: spec.id,
    step,
  });
}

function executeHeavyOrPolearmSlash(engine, spec, step, isFinisher, aimAngle, isAuto) {
  const p = engine.player;
  engine.audio?.playWeaponAttack?.(spec.id, step, isFinisher, { combo: engine.combo || 0, isAuto });
  const reach = (spec.reach || 165) * (isFinisher ? p.finisherRadiusMult * 1.12 : 1.0);
  const baseDmg = (isFinisher ? 56 : (step === 2 ? 42 : 34)) * p.atkMult * (spec.dmgMult || 1.3);
  const arcSpan = spec.id === 'thunder_halberd' ? (isFinisher ? 2.5 : 2.1) : (isFinisher ? 2.3 : 1.9);

  // Varied compact 4-step choreography (Slash -> Twin Cross -> Piercing Thrust -> Heavy Cleave) — zero overlapping fat semicircles!
  const slashStyle = step === 2 && spec.id !== 'greatsword_heavy'
    ? 'thrust_beam'
    : (isFinisher && spec.id === 'dragon_blade'
      ? 'twin_cross_slash'
      : (spec.id === 'greatsword_heavy' ? 'heavy_cleave' : 'slash_arc'));

  engine.effects.push({
    kind: 'crescent_slash',
    slashStyle,
    x: p.x + Math.cos(aimAngle) * 18,
    y: p.y - 18 + Math.sin(aimAngle) * 14,
    zPx: p.elevationPx || 0,
    angle: aimAngle,
    radius: isFinisher ? 78 : 64,
    arcSpan,
    thickness: spec.id === 'greatsword_heavy' ? 16 : 12,
    flip: step % 2 === 1,
    color: spec.color,
    coreColor: spec.bladeCore || '#FFFFFF',
    life: isFinisher ? 0.28 : 0.21,
    maxLife: isFinisher ? 0.28 : 0.21,
  });

  const impactX = p.x + Math.cos(aimAngle) * (reach * 0.56);
  const impactY = p.y + Math.sin(aimAngle) * (reach * 0.56);
  engine._spawnBurstParticles(impactX, impactY - 14, spec.color, isFinisher ? 16 : 9);

  if (isFinisher && spec.id === 'dragon_blade') {
    for (const off of [-0.18, 0, 0.18]) {
      const a = aimAngle + off;
      engine.projectiles.push({
        kind: 'sword_crescent',
        weaponId: spec.id,
        x: p.x + Math.cos(a) * 26,
        y: p.y + Math.sin(a) * 26,
        vx: Math.cos(a) * 620,
        vy: Math.sin(a) * 620,
        angle: a,
        dmg: Math.round(36 * p.atkMult),
        radius: 24,
        color: '#FACC15',
        life: 0.82,
        pierce: 4,
        hitIds: new Set(),
      });
    }
  }

  applyMeleeCone(
    engine,
    aimAngle,
    reach,
    spec.id === 'thunder_halberd' ? 1.85 : 1.55,
    baseDmg,
    isFinisher ? 490 : 260,
    isFinisher,
    { poiseMult: spec.poiseMult, weaponWords: spec.words, weaponId: spec.id, step }
  );
}

function executeChainsawOrRitualBlade(engine, spec, step, isFinisher, aimAngle, isAuto) {
  const p = engine.player;
  engine.audio?.playWeaponAttack?.(spec.id, step, isFinisher, { combo: engine.combo || 0, isAuto });
  const reach = (spec.reach || 145) * (isFinisher ? p.finisherRadiusMult : 1.0);

  if (spec.id === 'crimson_chainsaw') {
    const sx = p.x + Math.cos(aimAngle) * 52;
    const sy = p.y + Math.sin(aimAngle) * 52;
    engine.effects.push({
      kind: 'flame_cone',
      x: p.x + Math.cos(aimAngle) * 16,
      y: p.y - 16 + Math.sin(aimAngle) * 12,
      zPx: p.elevationPx || 0,
      angle: aimAngle,
      radius: 76,
      color: '#EF4444',
      life: 0.20,
      maxLife: 0.20,
    });
    engine.effects.push({
      kind: 'hit_spark',
      x: sx,
      y: sy - 14,
      zPx: p.elevationPx || 0,
      size: isFinisher ? 42 : 30,
      color: '#FACC15',
      life: 0.19,
      maxLife: 0.19,
    });
    engine._spawnBurstParticles(sx, sy - 12, '#FACC15', isFinisher ? 18 : 10);
    if (isFinisher) {
      engine.scene.stampDecal('blood_ink', sx, sy, '#DC2626');
    }
    const baseDmg = (isFinisher ? 58 : 34) * p.atkMult * spec.dmgMult;
    applyMeleeCone(engine, aimAngle, reach, 1.25, baseDmg, isFinisher ? 420 : 140, isFinisher, {
      poiseMult: spec.poiseMult,
      weaponWords: spec.words,
      weaponId: spec.id,
      step,
    });
    return;
  }

  engine.effects.push({
    kind: 'crescent_slash',
    slashStyle: step === 2 ? 'thrust_beam' : (isFinisher ? 'twin_cross_slash' : 'slash_arc'),
    x: p.x + Math.cos(aimAngle) * 16,
    y: p.y - 18 + Math.sin(aimAngle) * 12,
    zPx: p.elevationPx || 0,
    angle: aimAngle,
    radius: isFinisher ? 74 : 58,
    arcSpan: isFinisher ? 2.2 : 1.85,
    thickness: 12,
    flip: step % 2 === 1,
    color: '#F43F5E',
    coreColor: '#FEF08A',
    life: 0.22,
    maxLife: 0.22,
  });
  if (isFinisher) {
    const cx = p.x + Math.cos(aimAngle) * 64;
    const cy = p.y + Math.sin(aimAngle) * 64;
    engine.effects.push({
      kind: 'red_cross',
      x: cx,
      y: cy - 12,
      zPx: p.elevationPx || 0,
      size: 62,
      color: '#F43F5E',
      life: 0.34,
      maxLife: 0.34,
    });
  }
  applyMeleeCone(
    engine,
    aimAngle,
    reach,
    1.45,
    (isFinisher ? 50 : 31) * p.atkMult * spec.dmgMult,
    isFinisher ? 380 : 185,
    isFinisher,
    { poiseMult: spec.poiseMult, weaponWords: spec.words, weaponId: spec.id, step }
  );
}

function attackDragonSlap(engine, spec, step, isFinisher, aimAngle, isAuto) {
  const p = engine.player;
  const reach = (isFinisher ? 156 : (step === 2 ? 126 : 110)) * (isFinisher ? p.finisherRadiusMult : 1);
  const baseDmg = (isFinisher ? 54 : (step === 2 ? 36 : 29)) * p.atkMult;
  engine.audio?.playWeaponAttack?.(spec.id || 'palm', step, isFinisher, { combo: engine.combo || 0, isAuto });

  const px = p.x + Math.cos(aimAngle) * (isFinisher ? 64 : 48);
  const py = p.y + Math.sin(aimAngle) * (isFinisher ? 64 : 48);

  engine.effects.push({
    kind: 'crescent_slash',
    slashStyle: step === 2 ? 'twin_cross_slash' : 'slash_arc',
    x: p.x + Math.cos(aimAngle) * 14,
    y: p.y - 16 + Math.sin(aimAngle) * 10,
    zPx: p.elevationPx || 0,
    angle: aimAngle,
    radius: isFinisher ? 72 : 56,
    arcSpan: isFinisher ? 2.1 : 1.75,
    thickness: 12,
    flip: step % 2 === 1,
    color: isFinisher ? '#FACC15' : step === 0 ? '#FB7299' : '#F59E0B',
    coreColor: '#FEF08A',
    life: isFinisher ? 0.26 : 0.20,
    maxLife: isFinisher ? 0.26 : 0.20,
  });
  engine.effects.push({
    kind: 'palm_stamp',
    x: px,
    y: py - 12,
    zPx: p.elevationPx || 0,
    angle: aimAngle,
    size: isFinisher ? 58 : 42,
    color: isFinisher ? '#FACC15' : '#FB7299',
    life: 0.26,
    maxLife: 0.26,
  });
  engine._spawnBurstParticles(px, py - 12, '#FACC15', isFinisher ? 15 : 8);

  if (isFinisher) {
    engine.effects.push({ kind: 'gold_boom', x: px, y: py, zPx: p.elevationPx || 0, radius: 92, color: '#FACC15', life: 0.30, maxLife: 0.30 });
    engine.effects.push({ kind: 'hit_spark', x: px, y: py - 14, zPx: p.elevationPx || 0, size: 42, color: '#FACC15', life: 0.22, maxLife: 0.22 });
    engine.scene.stampDecal('crater', px, py);
    engine.weatherSurface.applyThermalImpact(px - HALF_W, py - HALF_H, 120);
    for (let i = -2; i <= 2; i++) {
      const a = aimAngle + i * 0.2;
      engine.projectiles.push({
        kind: 'black_card',
        weaponId: 'palm',
        x: p.x + Math.cos(a) * 24,
        y: p.y + Math.sin(a) * 24,
        vx: Math.cos(a) * 540,
        vy: Math.sin(a) * 540,
        angle: a,
        dmg: Math.round(25 * p.atkMult),
        radius: 12,
        color: '#FACC15',
        life: 0.85,
        pierce: 2,
        hitIds: new Set(),
      });
    }
  }
  applyMeleeCone(engine, aimAngle, reach, isFinisher ? 1.72 : 1.32, baseDmg, isFinisher ? 480 : 210, isFinisher, {
    poiseMult: spec.poiseMult,
    weaponWords: spec.words,
    weaponId: spec.id || 'palm',
    step,
  });
}

function attackCultivationSword(engine, spec, step, isFinisher, aimAngle, isAuto) {
  const p = engine.player;
  engine.audio?.playWeaponAttack?.('spirit_sword', step, isFinisher, { combo: engine.combo || 0, isAuto });

  engine.effects.push({
    kind: 'crescent_slash',
    slashStyle: step === 2 ? 'thrust_beam' : (step === 1 ? 'twin_cross_slash' : 'slash_arc'),
    x: p.x + Math.cos(aimAngle) * 16,
    y: p.y - 18 + Math.sin(aimAngle) * 12,
    zPx: p.elevationPx || 0,
    angle: aimAngle,
    radius: isFinisher ? 76 : 60,
    arcSpan: isFinisher ? 2.2 : 1.85,
    thickness: 12,
    flip: step % 2 === 1,
    color: step % 2 === 1 ? '#A855F7' : '#38BDF8',
    coreColor: '#E0F2FE',
    life: isFinisher ? 0.26 : 0.21,
    maxLife: isFinisher ? 0.26 : 0.21,
  });
  engine._spawnBurstParticles(p.x + Math.cos(aimAngle) * 52, p.y - 16 + Math.sin(aimAngle) * 38, step % 2 === 1 ? '#C084FC' : '#38BDF8', isFinisher ? 15 : 8);

  if (step === 0 || step === 1) {
    const offsets = step === 0 ? [0] : [-0.15, 0.15];
    for (const off of offsets) {
      const a = aimAngle + off;
      engine.projectiles.push({
        kind: 'sword_crescent',
        weaponId: 'spirit_sword',
        x: p.x + Math.cos(a) * 26,
        y: p.y + Math.sin(a) * 26,
        vx: Math.cos(a) * 590,
        vy: Math.sin(a) * 590,
        angle: a,
        dmg: Math.round((step === 0 ? 30 : 24) * p.atkMult),
        radius: 24,
        color: off < 0 ? '#A855F7' : '#38BDF8',
        life: 0.85,
        pierce: 3,
        hitIds: new Set(),
      });
    }
  } else if (step === 2) {
    engine.effects.push({ kind: 'sword_rune', x: p.x, y: p.y + 4, zPx: p.elevationPx || 0, radius: 64, color: '#38BDF8', life: 0.30, maxLife: 0.30 });
  } else {
    engine.effects.push({ kind: 'sword_rune', x: p.x, y: p.y + 4, zPx: p.elevationPx || 0, radius: 78, color: '#38BDF8', life: 0.42, maxLife: 0.42 });
    const count = 5 + (p.extraSwords || 0);
    for (let i = 0; i < count; i++) {
      const spread = ((i - (count - 1) * 0.5) / Math.max(1, count - 1)) * 0.9;
      const a = aimAngle + spread;
      engine.projectiles.push({
        kind: 'flying_sword',
        weaponId: 'spirit_sword',
        x: p.x - Math.cos(aimAngle) * 14 + Math.cos(a + 1.57) * (i - 2) * 10,
        y: p.y - Math.sin(aimAngle) * 14 + Math.sin(a + 1.57) * (i - 2) * 10,
        vx: Math.cos(a) * 650,
        vy: Math.sin(a) * 650,
        angle: a,
        dmg: Math.round(34 * p.atkMult),
        radius: 15,
        color: i % 2 === 0 ? '#38BDF8' : '#FACC15',
        life: 1.0,
        pierce: 2,
        homing: true,
        hitIds: new Set(),
      });
    }
    engine.effects.push({ kind: 'shockwave', x: p.x, y: p.y, zPx: p.elevationPx || 0, radius: 88, color: '#38BDF8', life: 0.28, maxLife: 0.28 });
    engine.scene.stampDecal('scorch', p.x + Math.cos(aimAngle) * 44, p.y + Math.sin(aimAngle) * 44, '#38BDF8');
    engine.shake.add(0.36);
  }
  applyMeleeCone(engine, aimAngle, isFinisher ? 142 : 112, 1.45, Math.round((isFinisher ? 38 : 26) * p.atkMult), isFinisher ? 310 : 150, isFinisher, {
    poiseMult: spec.poiseMult,
    weaponWords: spec.words,
    weaponId: 'spirit_sword',
    step,
  });
}

function attackHorrorExorcist(engine, spec, step, isFinisher, aimAngle, isAuto) {
  const p = engine.player;
  engine.audio?.playWeaponAttack?.('flashlight', step, isFinisher, { combo: engine.combo || 0, isAuto });

  if (step === 0 || step === 2) {
    engine.effects.push({
      kind: 'flashlight_blast',
      x: p.x + Math.cos(aimAngle) * 12,
      y: p.y - 18 + Math.sin(aimAngle) * 12,
      zPx: p.elevationPx || 0,
      angle: aimAngle,
      radius: 118,
      color: '#E0F2FE',
      life: 0.24,
      maxLife: 0.24,
    });
    applyMeleeCone(engine, aimAngle, 228, 0.72, Math.round(29 * p.atkMult), 240, false, {
      slow: 2.0,
      poiseMult: spec.poiseMult,
      weaponWords: spec.words,
      weaponId: 'flashlight',
      step,
    });
  } else if (step === 1) {
    engine.cutGrass?.(p.x, p.y, 118, { aimAngle, arcHalf: 1.05 });
    for (const off of [-0.28, 0, 0.28]) {
      const a = aimAngle + off;
      engine.projectiles.push({
        kind: 'talisman',
        weaponId: 'flashlight',
        x: p.x + Math.cos(a) * 22,
        y: p.y + Math.sin(a) * 22,
        vx: Math.cos(a) * 490,
        vy: Math.sin(a) * 490,
        angle: a,
        dmg: Math.round(29 * p.atkMult),
        radius: 15,
        color: '#FACC15',
        life: 1.1,
        pierce: 1,
        homing: true,
        hitIds: new Set(),
      });
    }
  } else {
    const cx = p.x + Math.cos(aimAngle) * 68;
    const cy = p.y + Math.sin(aimAngle) * 68;
    engine.effects.push({
      kind: 'crescent_slash',
      slashStyle: 'twin_cross_slash',
      x: p.x + Math.cos(aimAngle) * 16,
      y: p.y - 18 + Math.sin(aimAngle) * 14,
      zPx: p.elevationPx || 0,
      angle: aimAngle,
      radius: 72,
      arcSpan: 2.2,
      thickness: 12,
      flip: false,
      color: '#F43F5E',
      coreColor: '#FFE4E6',
      life: 0.26,
      maxLife: 0.26,
    });
    engine.effects.push({
      kind: 'red_cross',
      x: cx,
      y: cy - 12,
      zPx: p.elevationPx || 0,
      size: 64,
      color: '#F43F5E',
      life: 0.34,
      maxLife: 0.34,
    });
    engine._spawnBurstParticles(cx, cy - 12, '#F43F5E', 14);
    engine.scene.stampDecal('blood_ink', cx, cy, '#F43F5E');
    for (let i = engine.enemyProjectiles.length - 1; i >= 0; i--) {
      if (dist(cx, cy, engine.enemyProjectiles[i].x, engine.enemyProjectiles[i].y) <= 160) {
        engine.enemyProjectiles.splice(i, 1);
      }
    }
    applyMeleeCone(engine, aimAngle, 170 * p.finisherRadiusMult, 1.6, Math.round(56 * p.atkMult), 420, true, {
      poiseMult: spec.poiseMult,
      weaponWords: spec.words,
      weaponId: 'flashlight',
      step,
    });
  }
}

export function applyMeleeCone(engine, aimAngle, reach, arcHalf, baseDmg, knockForce, isFinisher, extra = {}) {
  const p = engine.player;
  let hitCount = 0;
  let firstHit = null;
  const words = extra.weaponWords || engine.episode?.attackWords || ['暴击!!'];
  const basePoise = (isFinisher ? 34 : 16) * (extra.poiseMult || 1.0);

  // V32 Interactive Physical 3D Grass Cutting (`割草` + 3D flying pixel grass blade clippings)!
  engine.cutGrass?.(p.x, p.y, reach * 1.08, {
    aimAngle,
    arcHalf: Math.min(Math.PI, arcHalf + 0.18),
  });

  for (const e of engine.enemies) {
    if (e.hp <= 0) continue;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > reach + e.radius) continue;
    const ang = Math.atan2(dy, dx);
    let diff = Math.abs(ang - aimAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff <= arcHalf || d < 52) {
      if (extra.slow) e.slowTimer = Math.max(e.slowTimer || 0, extra.slow);
      const isCrit = isFinisher || (e.staggerTimer > 0) || Math.random() < p.critChance;
      const dmg = Math.round(baseDmg * (isCrit ? 1.54 : 1.0));
      engine._damageEnemy(e, dmg, {
        isCrit,
        knockForce,
        fromX: p.x,
        fromY: p.y,
        word: isFinisher ? words[Math.floor(Math.random() * words.length)] : null,
        poiseDmg: basePoise,
      });
      hitCount += 1;
      if (!firstHit) firstHit = e;
    }
  }

  for (const pr of engine.props) {
    if (!pr.alive) continue;
    if (dist(p.x, p.y, pr.x, pr.y) <= reach + pr.radius) {
      damageProp(engine, pr, baseDmg, p.x, p.y);
    }
  }

  const hitBldgs = engine.buildingDestruction?.applyMeleeDemolition?.(aimAngle, reach, arcHalf, baseDmg, isFinisher) || 0;

  if (hitCount > 0) {
    engine.audio?.playWeaponHit?.(extra.weaponId || p.activeWeaponId || 'palm', {
      isCrit: isFinisher,
      isFinisher,
      step: extra.step || 0,
      combo: engine.combo || 0,
    });
    if (isFinisher) {
      engine.hitStop.trigger(0.085, 0.08);
      engine.shake.add(0.55);
      engine.screenFx.trigger('crit');
      if (p.chainArcs > 0 && firstHit) {
        triggerChainArcs(engine, firstHit, p.chainArcs, Math.round(baseDmg * 0.72));
      }
    } else {
      engine.hitStop.trigger(0.032, 0.22);
      engine.shake.add(0.2);
    }
  } else if (hitBldgs > 0) {
    engine.hitStop.trigger(isFinisher ? 0.048 : 0.022, 0.24);
    engine.shake.add(isFinisher ? 0.34 : 0.14);
  }
}

export function executeDashOrParry(engine) {
  if (
    !engine.running ||
    engine.paused ||
    engine.modalPaused ||
    engine.finaleTimer > 0 ||
    engine.skitTimer > 0 ||
    engine.cutscene ||
    engine.director?.isActive?.() ||
    engine.choiceDirector?.isActive?.() ||
    engine.finaleDirector?.isActive?.()
  ) {
    return;
  }
  const p = engine.player;
  if (p.dashCd > 0) return;

  const deflectedOrdnances = tryDeflectNearbyOrdnance(engine, p.x, p.y, 128 * p.parryWindowMult);

  const parryRange = 215 * p.parryWindowMult;
  let parryTarget = null;
  for (const e of engine.enemies) {
    if (e.hp > 0 && e.windup > 0 && dist(p.x, p.y, e.x, e.y) <= parryRange + e.radius) {
      parryTarget = e;
      break;
    }
  }
  let parriedBullet = false;
  for (let i = engine.enemyProjectiles.length - 1; i >= 0; i--) {
    const b = engine.enemyProjectiles[i];
    if (dist(p.x, p.y, b.x, b.y) <= 122 * p.parryWindowMult) {
      engine.enemyProjectiles.splice(i, 1);
      parriedBullet = true;
    }
  }

  if (parryTarget || parriedBullet || deflectedOrdnances > 0) {
    engine.stats.parries += 1;
    p.invuln = 0.8;
    p.dashCd = 0.3 * p.dashCdMult;
    p.rage = Math.min(100, p.rage + (32 + p.parryRageBonus) * p.rageGainMult);
    p.hype += Math.round(260 * p.hypeMult);
    if (!p.activeMount) p.rig?.triggerAction('parry', 0.36);
    engine.hitStop.trigger(0.22, 0.06);
    engine.shake.add(0.88);
    engine.screenFx.trigger('fever');
    engine.audio?.playPerfectParry();
    engine.cutGrass?.(p.x, p.y, 215);

    const kit = engine.episode?.weaponKit || 'dragon_slap';
    const parryLabel = deflectedOrdnances > 0
      ? '【本垒打弹反高爆弹!!】'
      : kit === 'cultivation_sword'
        ? '【叮！十倍弹反破防!!】'
        : kit === 'horror_exorcist'
          ? '【违章封条·破妄反杀!!】'
          : '【瞬步反抽大逼兜!!】';

    engine.floatTexts.push({ x: p.x, y: p.y - 48, text: parryLabel, color: '#FACC15', scale: 1.52, life: 1.15, maxLife: 1.15 });
    engine.effects.push({ kind: 'shockwave', x: p.x, y: p.y, zPx: p.elevationPx || 0, radius: 220, color: engine.episode.themeColor, life: 0.38, maxLife: 0.38 });
    engine.scene.applyFoliageImpulse(p.x, p.y, 230, 1.55, engine.props);
    engine.scene.onCombatImpulse(p.x, p.y, 260, p.facing * 210, -60);

    const counterDmg = Math.round(104 * p.atkMult * p.parryDmgMult * (p.tenfoldThorns ? 1.85 : 1.0));
    for (const e of engine.enemies) {
      if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= 235 + e.radius) {
        e.windup = 0;
        e.attackCd = 1.65;
        if (kit === 'cultivation_sword' || p.tenfoldThorns) {
          engine.effects.push({ kind: 'lightning', x: e.x, y: e.y, zPx: e.elevationPx || 0, radius: 105, color: '#38BDF8', life: 0.42, maxLife: 0.42 });
        } else if (kit === 'horror_exorcist') {
          engine.effects.push({ kind: 'red_cross', x: e.x, y: e.y, zPx: e.elevationPx || 0, size: 60, color: '#F43F5E', life: 0.36, maxLife: 0.36 });
        }
        engine._damageEnemy(e, counterDmg, {
          isCrit: true,
          knockForce: 500,
          fromX: p.x,
          fromY: p.y,
          word: kit === 'cultivation_sword' ? '十倍天雷!' : kit === 'horror_exorcist' ? '封条镇压!' : '弹反破防!',
          poiseDmg: 62,
        });
      }
    }
    if (p.chainArcs > 0 && parryTarget) {
      triggerChainArcs(engine, parryTarget, p.chainArcs + 1, Math.round(counterDmg * 0.65));
    }
    return;
  }

  let dx = 0;
  let dy = 0;
  const drag = engine.dragCtrl.getVector();
  if (drag.active && (Math.abs(drag.x) > 0.1 || Math.abs(drag.y) > 0.1)) {
    dx = drag.x;
    dy = drag.y;
  } else if (engine.joyVec.active && (Math.abs(engine.joyVec.x) > 0.1 || Math.abs(engine.joyVec.y) > 0.1)) {
    dx = engine.joyVec.x;
    dy = engine.joyVec.y;
  } else {
    if (engine.keys.has('KeyA') || engine.keys.has('ArrowLeft')) dx -= 1;
    if (engine.keys.has('KeyD') || engine.keys.has('ArrowRight')) dx += 1;
    if (engine.keys.has('KeyW') || engine.keys.has('ArrowUp')) dy -= 1;
    if (engine.keys.has('KeyS') || engine.keys.has('ArrowDown')) dy += 1;
  }
  const len = Math.hypot(dx, dy);
  p.dashDirX = len > 0.01 ? dx / len : p.facing;
  p.dashDirY = len > 0.01 ? dy / len : 0;
  p.dashTimer = p.activeMount ? 0.22 : 0.18;
  p.invuln = 0.35;
  p.dashCd = 0.54 * p.dashCdMult;
  p._afterimageCd = 0;
  if (engine.afterimages.length >= 8) engine.afterimages.shift();
  engine.afterimages.push({
    x: p.x,
    y: p.y,
    elevationPx: p.elevationPx || 0,
    zLiftPx: p.zLiftPx || 0,
    facing: p.facing,
    viewDir: p.rig?.viewDir || 'down_side',
    pose: p.activeMount ? (p.rig?.curPose || 'idle_0') : 'dash',
    color: p.activeMount?.color || '#38BDF8',
    life: 0.22,
    maxLife: 0.22,
  });
  if (!p.activeMount && !p.isSwimming) p.rig?.triggerAction('dash', 0.22);
  engine.scene.applyFoliageImpulse(p.x, p.y, 115, 1.0, engine.props);
  engine.hd2d?.waterRaytracer?.triggerRipple?.(p.x, p.y, 0.9, { spawnSplash: true, dropletCount: 5 });
  engine.cutGrass?.(p.x, p.y, 76);
  engine.audio?.playDash();

  if (engine.activeRule?.checkKind === 'reward_dash') {
    p.rage = Math.min(100, p.rage + (p.ruleMaster ? 24 : 15));
    p.hype += Math.round((p.ruleMaster ? 105 : 65) * p.hypeMult);
    engine.stats.rulesObeyed += 1;
    engine.floatTexts.push({ x: p.x, y: p.y - 34, text: '守规净化!', color: '#22D3EE', scale: 1.15, life: 0.75, maxLife: 0.75 });
  }
}

export function executeUltimate(engine) {
  if (
    !engine.running ||
    engine.paused ||
    engine.modalPaused ||
    engine.finaleTimer > 0 ||
    engine.skitTimer > 0 ||
    engine.cutscene ||
    engine.director?.isActive?.() ||
    engine.choiceDirector?.isActive?.() ||
    engine.finaleDirector?.isActive?.()
  ) {
    return;
  }
  const p = engine.player;
  if (p.rage < 100) return;

  p.rage = 0;
  p.invuln = 1.7;
  p.ultActiveTimer = 1.35;
  if (!p.activeMount) p.rig?.triggerAction('ult', 0.9);
  engine.stats.ultsUsed += 1;
  p.hype += Math.round(420 * p.hypeMult);

  engine.audio?.playUltimate();
  engine.hitStop.trigger(0.22, 0.1);
  engine.shake.add(1.0);
  engine.screenFx.trigger('fever');
  engine.scene.applyFoliageImpulse(p.x, p.y, 340, 1.9, engine.props);
  engine.scene.onCombatImpulse(p.x, p.y, 440, p.facing * 320, -90);
  engine.cutGrass?.(p.x, p.y, 320);
  engine.enemyProjectiles = [];
  engine.ordnances = [];

  const ep = engine.episode || {};
  const worldW = engine.scene?.worldW || ARENA_W;
  const worldH = engine.scene?.worldH || ARENA_H;
  const ultDmg = Math.round(195 * p.atkMult * p.ultDmgMult);
  engine.floatTexts?.push({
    x: p.x,
    y: p.y - 64,
    text: '狂暴破拆轰炸!!',
    color: '#FEF08A',
    scale: 1.48,
    life: 1.1,
    maxLife: 1.1,
  });
  engine.buildingDestruction?.applyExplosionDemolition?.(p.x, p.y, 410, ultDmg * 1.15);

  if (ep.ultType === 'heaven_thunder') {
    for (const e of engine.enemies) {
      if (e.hp <= 0) continue;
      engine.effects.push({ kind: 'lightning', x: e.x, y: e.y, zPx: e.elevationPx || 0, radius: 130, color: '#38BDF8', life: 0.65, maxLife: 0.65 });
      triggerPixelExplosion(engine, {
        x: e.x, y: e.y, radius: 110, damage: 0, fromPlayer: true, fromEnemy: false,
        coreColor: '#E0F2FE', fireColor: '#38BDF8', smokeColor: '#312E81', label: null,
      });
      engine._damageEnemy(e, ultDmg, { isCrit: true, knockForce: 360, fromX: p.x, fromY: p.y, word: '九霄神雷!!', poiseDmg: 120 });
    }
    engine.effects.push({ kind: 'shockwave', x: p.x, y: p.y, zPx: p.elevationPx || 0, radius: 520, color: '#A855F7', life: 0.6, maxLife: 0.6 });
  } else if (ep.ultType === 'tear_rules') {
    for (let i = 0; i < 28; i++) {
      engine.skitPapers.push({
        x: p.x,
        y: p.y,
        vx: (Math.random() - 0.5) * 520,
        vy: (Math.random() - 0.5) * 420,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 16,
        life: 1.2 + Math.random() * 0.5,
        isRed: true,
      });
    }
    triggerPixelExplosion(engine, {
      x: p.x, y: p.y, radius: 185, damage: 0, fromPlayer: true, fromEnemy: false,
      coreColor: '#FFE4E6', fireColor: '#F43F5E', smokeColor: '#1E1B4B', label: '规则粉碎!!',
    });
    for (const e of engine.enemies) {
      if (e.hp <= 0) continue;
      engine.effects.push({ kind: 'red_cross', x: e.x, y: e.y, zPx: e.elevationPx || 0, size: 72, color: '#F43F5E', life: 0.5, maxLife: 0.5 });
      engine._damageEnemy(e, ultDmg, { isCrit: true, knockForce: 410, fromX: p.x, fromY: p.y, word: '撕毁规则!!', poiseDmg: 120 });
    }
    if (ep.hasLiveRules) {
      engine.ruleTimer = 14;
      engine.standStillTimer = 0;
    }
  } else {
    for (let i = 0; i < 4; i++) {
      engine.helicopters.push({
        x: engine.camX - 120 - i * 130,
        y: clamp(p.y - 220 + i * 145, 220, worldH - 120),
        vx: 560,
        life: 3.0,
      });
    }
    for (let i = 0; i < 5; i++) {
      const bx = clamp(p.x - 240 + i * 120, 120, worldW - 120);
      const by = clamp(p.y + ((i % 2) * 2 - 1) * 110, 220, worldH - 120);
      triggerPixelExplosion(engine, {
        x: bx, y: by, radius: 138, damage: 0, fromPlayer: true, fromEnemy: false,
        coreColor: '#FEF08A', fireColor: '#F97316', smokeColor: '#1E293B', label: i === 2 ? '十机齐射!!' : null,
      });
    }
    for (const e of engine.enemies) {
      if (e.hp <= 0) continue;
      engine._damageEnemy(e, ultDmg, { isCrit: true, knockForce: 450, fromX: p.x, fromY: p.y, word: '龙王归位!!', poiseDmg: 120 });
    }
  }
}

export function triggerChainArcs(engine, originEnemy, count, dmg) {
  const pts = [{ x: originEnemy.x, y: originEnemy.y }];
  const visited = new Set([originEnemy.id]);
  let cur = originEnemy;
  for (let i = 0; i < count; i++) {
    let best = null;
    let bestD = 320;
    for (const e of engine.enemies) {
      if (e.hp <= 0 || visited.has(e.id)) continue;
      const d = dist(cur.x, cur.y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) break;
    visited.add(best.id);
    pts.push({ x: best.x, y: best.y });
    engine._damageEnemy(best, dmg, { isCrit: false, knockForce: 115, fromX: cur.x, fromY: cur.y, poiseDmg: 12 });
    cur = best;
  }
  if (pts.length >= 2) {
    engine.effects.push({ kind: 'volt_chain', points: pts, color: '#22D3EE', life: 0.3, maxLife: 0.3 });
  }
}
