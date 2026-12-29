/**
 * MountSystem — V35 全 8 向 2D 模块化像素坐骑 / 载具与自适应骑乘系统
 *
 * 七大可骑乘 8 向 2D 像素坐骑 + 5 套人物-载具自适应骑乘姿态匹配（`poseMode`）：
 * 1. flash_scooter（都市【闪送战神电驴】） -> `scooter_upright`（端坐踏板、屈膝 90°、双手握窄车把）
 * 2. flame_chopper（都市【烈焰重机摩托】） -> `chopper_low_lean`（美式巡航后仰坐姿、前蹬脚踏、高举握羊角把）
 * 3. flying_sword（修仙【青云御风巨剑】） -> `sword_immortal_surf`（仙侠侧身御剑乘风、单手背负、右手掐剑诀）
 * 4. jade_qilin（修仙【踏云瑞兽玉麒麟】） -> `beast_noble_straddle`（跨鞍策骑姿、左手控缰、右手挥兵、四拍奔袭起伏）
 * 5. spirit_crane_mount（修仙【九霄丹顶灵鹤】） -> `crane_kneel_glide`（轻灵栖羽姿、双膝微屈、广袖迎风舒展）
 * 6. night_patrol_bike（怪谈【404巡夜重骑】） -> `scooter_upright`（端坐跨骑姿、猩红探照灯撕裂迷雾）
 * 7. ghost_white_lion（怪谈【破笼银鬃白狮】） -> `beast_noble_straddle`（跨鞍狂飙姿、怒吼冲刺震慑诡异黑影）
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { dist, resolveObstacleCollisions } from './PhysicsCollision.87aab21e.js';
import { getAlphaCutoutDepthMaterial } from '../render3d/PixelArtMaterial3D.d8230da1.js';
import { getElevationPxAt } from '../render3d/MountainPeaks3D.5eb08efc.js';
import {
  buildPixelMountOrBeastGroup,
  animatePixelMountOrBeastGroup,
  markMountBeastTexturesNeedsUpdate,
} from '../render/ProceduralPixelMountBeastRig.32e41a14.js';

export const MOUNT_CATALOG = {
  flash_scooter: {
    id: 'flash_scooter',
    name: '闪送战神电驴',
    poseMode: 'scooter_upright',
    speed: 316,
    sprintSpeed: 395,
    riderLiftPx: 6,
    mountElevationPx: 0,
    canFlyOverWater: false,
    ramDamage: 44,
    ramKnock: 320,
    color: '#FACC15',
    accent: '#38BDF8',
    badge: '单王座驾',
  },
  flame_chopper: {
    id: 'flame_chopper',
    name: '烈焰重机摩托',
    poseMode: 'chopper_low_lean',
    speed: 352,
    sprintSpeed: 442,
    riderLiftPx: 7,
    mountElevationPx: 0,
    canFlyOverWater: false,
    ramDamage: 66,
    ramKnock: 410,
    color: '#F97316',
    accent: '#FEF08A',
    badge: '重机狂飙',
  },
  flying_sword: {
    id: 'flying_sword',
    name: '青云御风巨剑',
    poseMode: 'sword_immortal_surf',
    speed: 346,
    sprintSpeed: 436,
    riderLiftPx: 14,
    mountElevationPx: 16,
    canFlyOverWater: true,
    ramDamage: 58,
    ramKnock: 360,
    color: '#38BDF8',
    accent: '#E0F2FE',
    badge: '御剑渡水',
  },
  jade_qilin: {
    id: 'jade_qilin',
    name: '踏云瑞兽玉麒麟',
    poseMode: 'beast_noble_straddle',
    speed: 334,
    sprintSpeed: 418,
    riderLiftPx: 10,
    mountElevationPx: 0,
    canFlyOverWater: false,
    ramDamage: 70,
    ramKnock: 430,
    color: '#5EEAD4',
    accent: '#FDE047',
    badge: '祥瑞神兽',
  },
  spirit_crane_mount: {
    id: 'spirit_crane_mount',
    name: '九霄丹顶灵鹤',
    poseMode: 'crane_kneel_glide',
    speed: 338,
    sprintSpeed: 424,
    riderLiftPx: 15,
    mountElevationPx: 18,
    canFlyOverWater: true,
    ramDamage: 54,
    ramKnock: 340,
    color: '#E0F2FE',
    accent: '#5EEAD4',
    badge: '乘鹤凌波',
  },
  night_patrol_bike: {
    id: 'night_patrol_bike',
    name: '404巡夜重骑',
    poseMode: 'scooter_upright',
    speed: 328,
    sprintSpeed: 412,
    riderLiftPx: 7,
    mountElevationPx: 0,
    canFlyOverWater: false,
    ramDamage: 60,
    ramKnock: 380,
    color: '#22D3EE',
    accent: '#FB7185',
    badge: '午夜铁骑',
  },
  ghost_white_lion: {
    id: 'ghost_white_lion',
    name: '破笼银鬃白狮',
    poseMode: 'beast_noble_straddle',
    speed: 342,
    sprintSpeed: 428,
    riderLiftPx: 10,
    mountElevationPx: 0,
    canFlyOverWater: false,
    ramDamage: 72,
    ramKnock: 440,
    color: '#F43F5E',
    accent: '#E2E8F0',
    badge: '百兽诡王',
  },
};

export function getDefaultMountForSeries(sceneId = 'ep01_dragon_king') {
  if (sceneId === 'ep02_cultivation_sys') return 'flying_sword';
  if (sceneId === 'ep03_rule_horror') return 'night_patrol_bike';
  return 'flash_scooter';
}

export function initWorldMounts(engine, sceneId = 'ep01_dragon_king') {
  const p = engine.player;
  if (p) {
    p.activeMount = null;
    p.zLiftPx = 0;
    p.canFlyOverWater = false;
    p.mountSprinting = false;
    p.mountHopTimer = 0;
    p.rig?.setMountedMode?.(null);
  }
  engine.worldMounts = [];
  const list = engine.scene?.activeBlueprint?.initialMounts || [];
  list.forEach((m, idx) => {
    const spec = MOUNT_CATALOG[m.kind] || MOUNT_CATALOG.flash_scooter;
    const floorZ = getElevationPxAt(engine.scene?.activeBlueprint, m.x, m.y);
    const facing = idx % 2 === 0 ? 1 : -1;
    engine.worldMounts.push({
      id: `mount_${m.kind}_${idx}`,
      kind: spec.id,
      spec,
      x: m.x,
      y: m.y,
      z: floorZ + spec.mountElevationPx,
      facing,
      yaw: facing < 0 ? Math.PI - 0.35 : 0.35,
      animTime: idx * 0.9,
    });
  });

  if (p) {
    const hasNearby = engine.worldMounts.some((m) => dist(p.x, p.y, m.x, m.y) < 340);
    if (!hasNearby) {
      const defKind = getDefaultMountForSeries(sceneId);
      const spec = MOUNT_CATALOG[defKind];
      const mx = p.x - 110;
      const my = p.y + 38;
      const floorZ = getElevationPxAt(engine.scene?.activeBlueprint, mx, my);
      engine.worldMounts.push({
        id: `mount_near_${defKind}`,
        kind: defKind,
        spec,
        x: mx,
        y: my,
        z: floorZ + spec.mountElevationPx,
        facing: 1,
        yaw: 0.32,
        animTime: 0,
      });
    }
  }
}

export function togglePlayerMount(engine) {
  const p = engine.player;
  if (!p || p.hp <= 0 || engine.director?.isActive?.() || engine.choiceDirector?.isActive?.()) return false;
  if (engine.hd2d?.builder?.multiFloorInterior?.isActive?.() && !p.activeMount) return false;

  if (p.activeMount) {
    const oldSpec = p.activeMount;
    const inWater = engine.hd2d?.waterRaytracer?.findPoolAt?.(p.x, p.y, -6);
    const onBridge = (engine.scene?.activeBlueprint?.infrastructure3D || []).some(
      (inf) => inf.kind === 'arched_bridge' && dist(p.x, p.y, inf.x, inf.y) < 130
    );
    if (oldSpec.canFlyOverWater && inWater && !onBridge) {
      engine.floatTexts?.push({
        x: p.x,
        y: p.y - 54,
        text: '深水上方无法下骑！请先飞回岸边或玉桥！',
        color: '#38BDF8',
        scale: 1.08,
        life: 0.95,
        maxLife: 0.95,
      });
      return false;
    }

    const parkYaw = p.mountFacingYaw ?? ((p.facing || 1) < 0 ? Math.PI : 0);
    p.activeMount = null;
    p.reMountCooldown = 2.6;
    p.zLiftPx = 0;
    p.canFlyOverWater = false;
    p.mountSprinting = false;
    p.mountHopTimer = 0.22;
    p.rig?.setMountedMode?.(null);

    const parkX = p.x - (p.facing || 1) * 52;
    const parkY = p.y + 18;
    const floorZ = getElevationPxAt(engine.scene?.activeBlueprint, parkX, parkY);
    engine.worldMounts.push({
      id: `mount_parked_${Date.now()}`,
      kind: oldSpec.id,
      spec: oldSpec,
      x: parkX,
      y: parkY,
      z: floorZ + oldSpec.mountElevationPx,
      facing: p.facing || 1,
      yaw: parkYaw,
      animTime: 0,
    });
    resolveObstacleCollisions(p, engine.obstacles || [], engine.props || [], engine.scene?.worldW, engine.scene?.worldH);

    engine.floatTexts?.push({
      x: p.x,
      y: p.y - 48,
      text: `下车【${oldSpec.name}】`,
      color: '#E2E8F0',
      scale: 1.08,
      life: 0.75,
      maxLife: 0.75,
    });
    engine._emitHud?.();
    return true;
  }

  let bestIdx = -1;
  let bestD = 115;
  for (let i = 0; i < (engine.worldMounts?.length || 0); i++) {
    const wm = engine.worldMounts[i];
    const d = dist(p.x, p.y, wm.x, wm.y);
    if (d <= bestD) {
      bestD = d;
      bestIdx = i;
    }
  }

  let mountSpec = null;
  let summoned = false;
  let initYaw = (p.facing || 1) < 0 ? Math.PI : 0;
  if (bestIdx >= 0) {
    const picked = engine.worldMounts.splice(bestIdx, 1)[0];
    mountSpec = picked.spec;
    p.x = picked.x;
    p.y = picked.y;
    initYaw = picked.yaw ?? initYaw;
  } else {
    const defKind = getDefaultMountForSeries(engine.scene?.sceneId);
    mountSpec = MOUNT_CATALOG[defKind] || MOUNT_CATALOG.flash_scooter;
    summoned = true;
  }

  p.activeMount = mountSpec;
  p.reMountCooldown = 0;
  p.mountFacingYaw = initYaw;
  p.mountHopTimer = 0.28; // Elastic mount-up squash & bounce!
  p.mountSprinting = false;
  p.zLiftPx = mountSpec.riderLiftPx;
  p.canFlyOverWater = Boolean(mountSpec.canFlyOverWater);
  p.ramHitTimers = new Map();
  p.rig?.setMountedMode?.(mountSpec.poseMode);

  engine.audio?.playChoiceConfirm?.();
  engine.shake?.add?.(0.2);
  engine.effects?.push({
    kind: 'shockwave',
    x: p.x,
    y: p.y - 6,
    zPx: p.elevationPx || 0,
    radius: 68,
    color: mountSpec.color,
    life: 0.28,
    maxLife: 0.28,
  });
  engine.floatTexts?.push({
    x: p.x,
    y: p.y - 58,
    text: `${summoned ? '召唤座驾' : '驾驶'}【${mountSpec.name}】!`,
    color: mountSpec.color,
    scale: 1.28,
    life: 1.0,
    maxLife: 1.0,
  });
  engine._emitHud?.();
  return true;
}

export function updateMountSystem(engine, dt) {
  const p = engine.player;
  const bp = engine.scene?.activeBlueprint;

  for (const wm of engine.worldMounts || []) {
    wm.animTime += dt;
    const baseZ = getElevationPxAt(bp, wm.x, wm.y);
    wm.z = baseZ + wm.spec.mountElevationPx + (wm.spec.canFlyOverWater ? Math.sin(wm.animTime * 3.0) * 4 : 0);
  }

  if (!p) return;
  if ((p.reMountCooldown || 0) > 0) {
    p.reMountCooldown = Math.max(0, p.reMountCooldown - dt);
  }
  if (p.mountHopTimer > 0) {
    p.mountHopTimer = Math.max(0, p.mountHopTimer - dt);
  }
  p.elevationPx = getElevationPxAt(bp, p.x, p.y);

  // One-Finger Auto-Mount: walking right onto any parked vehicle automatically hops on!
  if (!p.activeMount) {
    p.zLiftPx = 0;
    p.canFlyOverWater = false;
    p.mountSprinting = false;
    if ((p.reMountCooldown || 0) <= 0 && !p.isSwimming && (engine.worldMounts?.length || 0) > 0) {
      for (let i = 0; i < engine.worldMounts.length; i++) {
        const wm = engine.worldMounts[i];
        if (dist(p.x, p.y, wm.x, wm.y) <= 52) {
          togglePlayerMount(engine);
          break;
        }
      }
    }
    return;
  }

  const m = p.activeMount;
  p.mountAnimTime = (p.mountAnimTime || 0) + dt;
  const speed = Math.hypot(p.vx || 0, p.vy || 0);
  if (speed > 16 && !((p.attackLockTimer || 0) > 0 && p.lockedTarget && p.lockedTarget.hp > 0)) {
    p.mountFacingYaw = Math.atan2(p.vy || 0, p.vx || 0);
  }

  const shiftHeld = Boolean(engine.keys?.has?.('ShiftLeft') || engine.keys?.has?.('ShiftRight') || p.dashTimer > 0);
  // One-Finger Full-Stick Drag automatically triggers turbo bulldozer sprint!
  p.mountSprinting = (shiftHeld && speed > 115) || speed >= 245;

  // Quantize vertical hop/lift to integer pixels so pixel-grid alignment stays crisp without floaty sine drift
  const hopArc = p.mountHopTimer > 0 ? Math.round(Math.sin((p.mountHopTimer / 0.28) * Math.PI) * 10) : 0;
  const stepPhase = Math.floor(p.mountAnimTime * (p.mountSprinting ? 10 : 7)) % 4;
  const discreteLift = m.canFlyOverWater
    ? ([0, 2, 3, 1][stepPhase])
    : (speed > 36 ? ([0, 2, 0, 1][stepPhase]) : 0);
  p.zLiftPx = m.riderLiftPx + discreteLift + hopArc;
  p.canFlyOverWater = Boolean(m.canFlyOverWater);

  p.mountTrailTimer = (p.mountTrailTimer || 0) - dt;
  if (speed > 105 && p.mountTrailTimer <= 0) {
    p.mountTrailTimer = p.mountSprinting ? 0.038 : 0.062;
    const yaw = p.mountFacingYaw ?? ((p.facing || 1) < 0 ? Math.PI : 0);
    engine.particles?.push({
      x: p.x - Math.cos(yaw) * 22 + (Math.random() - 0.5) * 8,
      y: p.y - Math.sin(yaw) * 14 - (p.zLiftPx * 0.35) + (Math.random() - 0.5) * 6,
      vx: -(p.vx || 0) * 0.28,
      vy: -14 - Math.random() * 14,
      size: p.mountSprinting ? 5 : (m.canFlyOverWater ? 4 : 3),
      color: p.mountSprinting ? (m.accent || '#FEF08A') : m.color,
      life: p.mountSprinting ? 0.34 : 0.26,
      maxLife: p.mountSprinting ? 0.34 : 0.26,
    });
  }

  // Pixel sprint afterimages for high-impact speed sensation!
  p.mountAfterimageTimer = (p.mountAfterimageTimer || 0) - dt;
  if (p.mountSprinting && p.mountAfterimageTimer <= 0) {
    p.mountAfterimageTimer = 0.075;
    engine.afterimages?.push({
      x: p.x,
      y: p.y,
      facing: p.facing || 1,
      color: m.color,
      life: 0.18,
      maxLife: 0.18,
    });
  }

  if (!p.ramHitTimers) p.ramHitTimers = new Map();
  for (const [eid, cd] of p.ramHitTimers.entries()) {
    if (cd - dt <= 0) p.ramHitTimers.delete(eid);
    else p.ramHitTimers.set(eid, cd - dt);
  }

  if (speed >= 205) {
    const sprintBonus = p.mountSprinting ? 1.28 : 1.0;
    for (const e of engine.enemies || []) {
      if (e.hp <= 0 || p.ramHitTimers.has(e.id)) continue;
      if (dist(p.x, p.y, e.x, e.y) <= (p.radius || 14) + (e.radius || 16) + 20) {
        p.ramHitTimers.set(e.id, 0.50);
        const ramDmg = Math.round(m.ramDamage * sprintBonus * (p.atkMult || 1));
        engine._damageEnemy?.(e, ramDmg, {
          isCrit: true,
          knockForce: m.ramKnock * sprintBonus,
          fromX: p.x - (p.vx || 0) * 0.05,
          fromY: p.y - (p.vy || 0) * 0.05,
          word: p.mountSprinting ? '极速冲撞!!' : '铁骑撞飞!!',
          poiseDmg: 32,
        });
        engine.audio?.playWeaponHit?.('greatsword_heavy', { isCrit: true, isFinisher: false });
        engine.shake?.add?.(0.24);
      }
    }
  }
}

// ==================== BLENDER 3D PIXEL-SHADED MOUNT BUILDER & BIOMECH ANIMATOR ====================

export function buildMount3DGroup(mountId = 'flash_scooter', opts = {}) {
  const spec = MOUNT_CATALOG[mountId] || MOUNT_CATALOG.flash_scooter;
  const accentHex = parseInt((spec.color || '#38BDF8').replace('#', ''), 16);
  const group = buildPixelMountOrBeastGroup(THREE, spec.id, {
    accentHex,
    scale: opts.scale ?? 1.0,
    initialYaw: opts.initialYaw ?? 0.35,
    showPromptRing: opts.showPromptRing ?? true,
    customColors: opts.customColors || null,
  });
  if (group.userData?.billboard && group.userData?.mat?.map) {
    group.userData.billboard.customDepthMaterial = getAlphaCutoutDepthMaterial(group.userData.mat.map, 0.3);
  }
  return group;
}

export function animateMount3DGroup(group, state = {}, time = 0) {
  if (!group) return;
  const vx = state.vx || 0;
  const vy = state.vy || 0;
  const spd = Math.hypot(vx, vy);
  animatePixelMountOrBeastGroup(group, time + (state.phase || 0), {
    moving: spd > 15,
    speed: spd,
    vx,
    vy,
    yaw: typeof state.yaw === 'number' ? state.yaw : null,
    sprinting: Boolean(state.sprinting) || spd > 335,
    isSwimming: Boolean(state.isSwimming),
  });
  if (group.userData?.billboard && group.userData?.mat?.map) {
    group.userData.billboard.customDepthMaterial = getAlphaCutoutDepthMaterial(group.userData.mat.map, 0.3);
  }
}

export { markMountBeastTexturesNeedsUpdate };
