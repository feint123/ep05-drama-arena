/**
 * MountSystem — V33 Nano Banana 三视图驱动 · 七大剧集专属精细 3D 像素坐骑系统
 *
 * 七大可骑乘 3D 坐骑（全员对照 Nano Banana Blockbench 三视图精雕细琢）：
 * 1. flash_scooter：都市【闪送战神电驴】（转向车把整流罩 + 护腿前围板 + 防滑踏板 + 绑带加固闪送保温箱）
 * 2. flame_chopper：都市【烈焰重机摩托】（可转向双筒镀铬前叉 + 60° V型双缸散热片引擎 + 火焰水滴油箱 + 阶梯皮座靠背 + 双排气管）
 * 3. flying_sword：修仙【青云御风巨剑】（符文发光血槽 + 鎏金凤翼剑格 + 灵玉剑首 + 随风飘舞双红剑穗）
 * 4. jade_qilin：修仙【踏云瑞兽玉麒麟】（26骨骼 U型金甲护肩 + 珊瑚龙角 + 卷云踏瑞垫 + 华贵鞍具）
 * 5. spirit_crane_mount：修仙【九霄丹顶灵鹤】（21骨骼 S 颈 + 双关节五飞羽宽翼振翅凌波）
 * 6. night_patrol_bike：怪谈【404巡夜重骑】（赛博青红条纹油箱 + V缸引擎 + 车尾红蓝爆闪警灯）
 * 7. ghost_white_lion：怪谈【破笼银鬃白狮】（24骨骼多层冰银鬃冠 + 皮质马鞍行囊 + 利爪四足狂飙）
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { dist, resolveObstacleCollisions } from './PhysicsCollision.6ec3d253.js';
import { pixelMat } from '../render3d/PixelArtMaterial3D.18ff8549.js';
import {
  createMetalPixelTexture,
  createFabricPixelTexture,
  createVehicleDecalTexture,
} from '../render3d/HD2DTextures.d1173898.js';
import {
  build3DScooterGroup,
} from '../render3d/PropsAndBeasts3D.540c92f0.js';
import {
  buildSkeletalQilin3D,
  buildSkeletalCrane3D,
  buildSkeletalWhiteLion3D,
  animateSkeletalBeast3D,
} from '../render3d/SkeletalBeasts3D.16320f38.js';
import { getElevationPxAt } from '../render3d/MountainPeaks3D.f542cc07.js';

export const MOUNT_CATALOG = {
  flash_scooter: {
    id: 'flash_scooter',
    name: '闪送战神电驴',
    poseMode: 'saddle',
    speed: 355,
    riderLiftPx: 8,
    mountElevationPx: 0,
    canFlyOverWater: false,
    ramDamage: 42,
    ramKnock: 310,
    color: '#FACC15',
    badge: '单王座驾',
  },
  flame_chopper: {
    id: 'flame_chopper',
    name: '烈焰重机摩托',
    poseMode: 'saddle',
    speed: 405,
    riderLiftPx: 9,
    mountElevationPx: 0,
    canFlyOverWater: false,
    ramDamage: 62,
    ramKnock: 390,
    color: '#F97316',
    badge: '重机狂飙',
  },
  flying_sword: {
    id: 'flying_sword',
    name: '青云御风巨剑',
    poseMode: 'sword',
    speed: 400,
    riderLiftPx: 18,
    mountElevationPx: 18,
    canFlyOverWater: true,
    ramDamage: 56,
    ramKnock: 350,
    color: '#38BDF8',
    badge: '御剑渡水',
  },
  jade_qilin: {
    id: 'jade_qilin',
    name: '踏云瑞兽玉麒麟',
    poseMode: 'saddle',
    speed: 388,
    riderLiftPx: 15,
    mountElevationPx: 0,
    canFlyOverWater: false,
    ramDamage: 66,
    ramKnock: 410,
    color: '#5EEAD4',
    badge: '祥瑞神兽',
  },
  spirit_crane_mount: {
    id: 'spirit_crane_mount',
    name: '九霄丹顶灵鹤',
    poseMode: 'sword',
    speed: 395,
    riderLiftPx: 19,
    mountElevationPx: 20,
    canFlyOverWater: true,
    ramDamage: 52,
    ramKnock: 330,
    color: '#E0F2FE',
    badge: '乘鹤凌波',
  },
  night_patrol_bike: {
    id: 'night_patrol_bike',
    name: '404巡夜重骑',
    poseMode: 'saddle',
    speed: 385,
    riderLiftPx: 9,
    mountElevationPx: 0,
    canFlyOverWater: false,
    ramDamage: 58,
    ramKnock: 370,
    color: '#22D3EE',
    badge: '午夜铁骑',
  },
  ghost_white_lion: {
    id: 'ghost_white_lion',
    name: '破笼银鬃白狮',
    poseMode: 'saddle',
    speed: 396,
    riderLiftPx: 14,
    mountElevationPx: 0,
    canFlyOverWater: false,
    ramDamage: 68,
    ramKnock: 420,
    color: '#F43F5E',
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
    p.rig?.setMountedMode?.(null);
  }
  engine.worldMounts = [];
  const list = engine.scene?.activeBlueprint?.initialMounts || [];
  list.forEach((m, idx) => {
    const spec = MOUNT_CATALOG[m.kind] || MOUNT_CATALOG.flash_scooter;
    const floorZ = getElevationPxAt(engine.scene?.activeBlueprint, m.x, m.y);
    engine.worldMounts.push({
      id: `mount_${m.kind}_${idx}`,
      kind: m.kind,
      spec,
      x: m.x,
      y: m.y,
      z: floorZ + spec.mountElevationPx,
      facing: idx % 2 === 0 ? 1 : -1,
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
        animTime: 0,
      });
    }
  }
}

export function togglePlayerMount(engine) {
  const p = engine.player;
  if (!p || p.hp <= 0 || engine.director?.isActive?.() || engine.choiceDirector?.isActive?.()) return false;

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
        text: '深水上方无法下剑！请先飞回岸边或玉桥！',
        color: '#38BDF8',
        scale: 1.08,
        life: 0.95,
        maxLife: 0.95,
      });
      return false;
    }

    p.activeMount = null;
    p.zLiftPx = 0;
    p.canFlyOverWater = false;
    p.rig?.setMountedMode?.(null);

    const parkX = p.x - (p.facing || 1) * 34;
    const parkY = p.y + 12;
    const floorZ = getElevationPxAt(engine.scene?.activeBlueprint, parkX, parkY);
    engine.worldMounts.push({
      id: `mount_parked_${Date.now()}`,
      kind: oldSpec.id,
      spec: oldSpec,
      x: parkX,
      y: parkY,
      z: floorZ + oldSpec.mountElevationPx,
      facing: p.facing || 1,
      animTime: 0,
    });
    resolveObstacleCollisions(p, engine.obstacles || [], engine.props || [], engine.scene?.worldW, engine.scene?.worldH);

    engine.floatTexts?.push({
      x: p.x,
      y: p.y - 48,
      text: `翻身下骑【${oldSpec.name}】`,
      color: '#E2E8F0',
      scale: 1.1,
      life: 0.8,
      maxLife: 0.8,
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
  if (bestIdx >= 0) {
    const picked = engine.worldMounts.splice(bestIdx, 1)[0];
    mountSpec = picked.spec;
    p.x = picked.x;
    p.y = picked.y;
  } else {
    const defKind = getDefaultMountForSeries(engine.scene?.sceneId);
    mountSpec = MOUNT_CATALOG[defKind] || MOUNT_CATALOG.flash_scooter;
    summoned = true;
  }

  p.activeMount = mountSpec;
  p.zLiftPx = mountSpec.riderLiftPx;
  p.canFlyOverWater = Boolean(mountSpec.canFlyOverWater);
  p.ramHitTimers = new Map();
  p.rig?.setMountedMode?.(mountSpec.poseMode);

  engine.audio?.playChoiceConfirm?.();
  engine.shake?.add(0.2);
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
    text: `${summoned ? '吹哨召唤' : '翻身骑乘'}【${mountSpec.name}】!`,
    color: mountSpec.color,
    scale: 1.32,
    life: 1.1,
    maxLife: 1.1,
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
  p.elevationPx = getElevationPxAt(bp, p.x, p.y);

  if (!p.activeMount) {
    p.zLiftPx = 0;
    p.canFlyOverWater = false;
    return;
  }

  const m = p.activeMount;
  p.mountAnimTime = (p.mountAnimTime || 0) + dt;
  const speed = Math.hypot(p.vx || 0, p.vy || 0);
  const hoverBob = m.canFlyOverWater
    ? Math.sin(p.mountAnimTime * 4.2) * 4.0
    : (speed > 40 ? Math.abs(Math.sin(p.mountAnimTime * 14)) * 2.0 : 0);
  p.zLiftPx = m.riderLiftPx + hoverBob;
  p.canFlyOverWater = Boolean(m.canFlyOverWater);

  p.mountTrailTimer = (p.mountTrailTimer || 0) - dt;
  if (speed > 130 && p.mountTrailTimer <= 0) {
    p.mountTrailTimer = 0.055;
    engine.particles?.push({
      x: p.x - (p.facing || 1) * 20 + (Math.random() - 0.5) * 8,
      y: p.y - (p.zLiftPx * 0.4) + (Math.random() - 0.5) * 6,
      vx: -(p.vx || 0) * 0.25,
      vy: -14 - Math.random() * 14,
      size: m.canFlyOverWater ? 4 : 3,
      color: m.color,
      life: 0.28,
      maxLife: 0.28,
    });
  }

  if (!p.ramHitTimers) p.ramHitTimers = new Map();
  for (const [eid, cd] of p.ramHitTimers.entries()) {
    if (cd - dt <= 0) p.ramHitTimers.delete(eid);
    else p.ramHitTimers.set(eid, cd - dt);
  }

  if (speed >= 230) {
    for (const e of engine.enemies || []) {
      if (e.hp <= 0 || p.ramHitTimers.has(e.id)) continue;
      if (dist(p.x, p.y, e.x, e.y) <= (p.radius || 14) + (e.radius || 16) + 18) {
        p.ramHitTimers.set(e.id, 0.55);
        const ramDmg = Math.round(m.ramDamage * (p.atkMult || 1));
        engine._damageEnemy?.(e, ramDmg, {
          isCrit: true,
          knockForce: m.ramKnock,
          fromX: p.x - (p.vx || 0) * 0.05,
          fromY: p.y - (p.vy || 0) * 0.05,
          word: '铁骑撞飞!!',
          poiseDmg: 28,
        });
        engine.audio?.playWeaponHit?.('greatsword_heavy', { isCrit: true, isFinisher: false });
        engine.shake?.add(0.22);
      }
    }
  }
}

// ==================== 3D PIXEL MOUNT MESH BUILDER & SKELETAL DRIVER (16px/m) ====================

function addShadowPart(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildMount3DGroup(kind = 'flash_scooter') {
  if (kind === 'flash_scooter') {
    return build3DScooterGroup('#FACC15', true);
  }

  if (kind === 'jade_qilin') {
    const g = buildSkeletalQilin3D({ isMount: true });
    g.scale.setScalar(0.78);
    return g;
  }

  if (kind === 'spirit_crane_mount') {
    const g = buildSkeletalCrane3D({ isMount: true });
    g.scale.setScalar(0.86);
    return g;
  }

  if (kind === 'flying_sword') {
    // Rebuilt directly from Nano Banana Sheet 3 [04] Xianxia Celestial Flying Sword!
    const g = new THREE.Group();
    const bladeMat = pixelMat({
      map: createMetalPixelTexture('#BAE6FD', '#FFFFFF', '#0284C7', false),
      emissive: new THREE.Color('#0284C7'),
      emissiveIntensity: 0.36,
    });
    const { map: fullerMap, emissiveMap: fullerEm } = createVehicleDecalTexture('rune_fuller');
    const fullerMat = pixelMat({
      map: fullerMap,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveMap: fullerEm,
      emissiveIntensity: 0.92,
    });
    const goldWingMat = pixelMat({
      map: createMetalPixelTexture('#EAB308', '#FEF08A', '#78350F', false),
      emissive: new THREE.Color('#CA8A04'),
      emissiveIntensity: 0.32,
    });
    const gripMat = pixelMat({
      map: createFabricPixelTexture('#451A03', '#D97706', '#1C0A02'),
    });
    const gemMat = new THREE.MeshBasicMaterial({ color: '#5EEAD4' });
    const tasselMat = pixelMat({
      color: '#E11D48',
      emissive: new THREE.Color('#9F1239'),
      emissiveIntensity: 0.35,
    });

    // Beveled jade-steel broadsword blade + engraved cyan rune fuller + diamond spear tip
    addShadowPart(g, new THREE.BoxGeometry(2.38, 0.08, 0.56), bladeMat, 0.20, 0.08, 0);
    addShadowPart(g, new THREE.BoxGeometry(2.04, 0.105, 0.26), fullerMat, 0.24, 0.085, 0);
    addShadowPart(g, new THREE.ConeGeometry(0.32, 0.68, 4), bladeMat, 1.72, 0.08, 0, Math.PI * 0.25, 0, -Math.PI * 0.5);

    // Ornate Golden Phoenix-Wing Spread Crossguard + Central Jade Gem!
    addShadowPart(g, new THREE.BoxGeometry(0.32, 0.18, 0.42), goldWingMat, -1.04, 0.10, 0);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gemMat);
    gem.position.set(-1.02, 0.21, 0);
    g.add(gem);
    for (const side of [-1, 1]) {
      for (let f = 0; f < 3; f++) {
        addShadowPart(
          g,
          new THREE.BoxGeometry(0.42 - f * 0.07, 0.11 - f * 0.015, 0.16),
          goldWingMat,
          -0.96 - f * 0.08,
          0.11 + f * 0.01,
          side * (0.34 + f * 0.17),
          0,
          side * (0.42 + f * 0.12),
          0
        );
      }
    }

    // Wrapped Hilt + Faceted Golden Pommel + Twin Articulated Crimson Silk Tassels!
    addShadowPart(g, new THREE.BoxGeometry(0.54, 0.13, 0.16), gripMat, -1.42, 0.10, 0);
    addShadowPart(g, new THREE.BoxGeometry(0.18, 0.20, 0.24), goldWingMat, -1.74, 0.10, 0);

    const tassels = [];
    for (const side of [-1, 1]) {
      const tPivot = new THREE.Group();
      tPivot.position.set(-1.82, 0.08, side * 0.08);
      addShadowPart(tPivot, new THREE.BoxGeometry(0.32, 0.05, 0.05), tasselMat, -0.15, -0.06, side * 0.03, 0, side * 0.2, 0.35);
      addShadowPart(tPivot, new THREE.BoxGeometry(0.24, 0.08, 0.08), tasselMat, -0.34, -0.14, side * 0.05, 0, side * 0.25, 0.45);
      g.add(tPivot);
      tassels.push({ bone: tPivot, side });
    }
    g.userData.tassels = tassels;

    g.scale.setScalar(0.66);
    return g;
  }

  if (kind === 'flame_chopper' || kind === 'night_patrol_bike') {
    // Rebuilt directly from Nano Banana Sheet 3 [02] Custom Flame Chopper Motorcycle!
    const isHorror = kind === 'night_patrol_bike';
    const g = new THREE.Group();
    g.userData.wheels = [];

    const { map: tankMap, emissiveMap: tankEm } = createVehicleDecalTexture(isHorror ? 'patrol_tank' : 'flame_tank');
    const tankMat = pixelMat({
      map: tankMap,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveMap: tankEm,
      emissiveIntensity: 0.75,
    });
    const fenderMat = pixelMat({
      map: createMetalPixelTexture(isHorror ? '#0F172A' : '#EA580C', isHorror ? '#22D3EE' : '#FACC15', '#090D16', false),
    });
    const frameMat = pixelMat({ map: createMetalPixelTexture('#1E293B', '#475569', '#090D16', false) });
    const chromeMat = pixelMat({ map: createMetalPixelTexture('#CBD5E1', '#FFFFFF', '#475569', false) });
    const tireMat = pixelMat({ map: createMetalPixelTexture('#111827', '#334155', '#020617', false) });
    const seatMat = pixelMat({ map: createFabricPixelTexture('#27272A', isHorror ? '#22D3EE' : '#B45309', '#090D16') });
    const lampMat = pixelMat({
      color: isHorror ? '#22D3EE' : '#FEF08A',
      emissive: new THREE.Color(isHorror ? '#0891B2' : '#F59E0B'),
      emissiveIntensity: 0.95,
    });

    // Rear wheel + Bobbed Rear Fender
    const rearWheel = new THREE.Group();
    rearWheel.position.set(-0.84, 0.36, 0);
    addShadowPart(rearWheel, new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12), tireMat, 0, 0, 0, Math.PI * 0.5, 0, 0);
    addShadowPart(rearWheel, new THREE.CylinderGeometry(0.21, 0.21, 0.28, 8), chromeMat, 0, 0, 0, Math.PI * 0.5, 0, 0);
    addShadowPart(rearWheel, new THREE.BoxGeometry(0.40, 0.05, 0.29), chromeMat, 0, 0, 0);
    addShadowPart(rearWheel, new THREE.BoxGeometry(0.05, 0.40, 0.29), chromeMat, 0, 0, 0);
    g.add(rearWheel);
    g.userData.wheels.push(rearWheel);
    addShadowPart(g, new THREE.BoxGeometry(0.56, 0.14, 0.32), fenderMat, -0.88, 0.72, 0, 0, 0, 0.28);

    // Lower Cradle Frame + 60-Degree V-Twin Finned Cylinder Engine + Chrome Crankcase!
    const engineGroup = new THREE.Group();
    addShadowPart(engineGroup, new THREE.BoxGeometry(1.12, 0.12, 0.34), frameMat, -0.10, 0.24, 0);
    addShadowPart(engineGroup, new THREE.BoxGeometry(0.52, 0.26, 0.44), chromeMat, -0.02, 0.38, 0); // primary crankcase
    addShadowPart(engineGroup, new THREE.CylinderGeometry(0.16, 0.15, 0.36, 8), chromeMat, 0.14, 0.58, 0, 0, 0, -0.46); // front V cylinder
    addShadowPart(engineGroup, new THREE.CylinderGeometry(0.16, 0.15, 0.36, 8), chromeMat, -0.14, 0.58, 0, 0, 0, 0.46);  // rear V cylinder
    addShadowPart(engineGroup, new THREE.CylinderGeometry(0.13, 0.13, 0.10, 8), chromeMat, 0.02, 0.54, 0.24, Math.PI * 0.5, 0, 0); // air cleaner
    g.add(engineGroup);
    g.userData.engineGroup = engineGroup;

    // Teardrop Flame Gas Tank + Stepped 2-Up Leather Saddle + Chrome Sissy-Bar Backrest!
    addShadowPart(g, new THREE.BoxGeometry(0.76, 0.34, 0.46), tankMat, 0.26, 0.86, 0, 0, 0, -0.20);
    addShadowPart(g, new THREE.BoxGeometry(0.10, 0.06, 0.10), chromeMat, 0.34, 1.05, 0); // chrome gas cap
    addShadowPart(g, new THREE.BoxGeometry(0.56, 0.15, 0.42), seatMat, -0.30, 0.68, 0, 0, 0, 0.08);
    addShadowPart(g, new THREE.BoxGeometry(0.38, 0.16, 0.38), seatMat, -0.68, 0.79, 0);
    addShadowPart(g, new THREE.BoxGeometry(0.09, 0.46, 0.36), chromeMat, -0.90, 0.98, 0, 0, 0, 0.18); // sissy bar
    addShadowPart(g, new THREE.BoxGeometry(0.11, 0.22, 0.32), seatMat, -0.88, 1.08, 0, 0, 0, 0.18);

    // Twin Staggered Chrome Exhaust Pipes!
    for (const [ez, ey, len] of [[0.25, 0.36, 1.24], [0.25, 0.24, 1.12], [-0.24, 0.30, 1.18]]) {
      addShadowPart(g, new THREE.BoxGeometry(len, 0.09, 0.09), chromeMat, -0.38, ey, ez);
    }

    // Steerable Raked Chrome Front Fork Assembly + Handlebars + Mirrors + Headlight + Front Wheel!
    const steeringPivot = new THREE.Group();
    steeringPivot.position.set(0.56, 0.94, 0);
    for (const fz of [-0.15, 0.15]) {
      addShadowPart(steeringPivot, new THREE.CylinderGeometry(0.045, 0.045, 1.02, 6), chromeMat, 0.20, -0.22, fz, 0, 0, 0.46);
    }
    // Triple tree + chrome round headlight + riser handlebars + grips + mirrors
    addShadowPart(steeringPivot, new THREE.BoxGeometry(0.14, 0.12, 0.38), chromeMat, 0.04, 0.04, 0);
    addShadowPart(steeringPivot, new THREE.CylinderGeometry(0.14, 0.16, 0.20, 8), chromeMat, 0.20, 0.06, 0, 0, 0, Math.PI * 0.5);
    addShadowPart(steeringPivot, new THREE.CylinderGeometry(0.12, 0.12, 0.06, 8), lampMat, 0.30, 0.06, 0, 0, 0, Math.PI * 0.5);
    addShadowPart(steeringPivot, new THREE.BoxGeometry(0.10, 0.24, 0.78), chromeMat, -0.06, 0.24, 0, 0, 0, 0.20);
    for (const side of [-1, 1]) {
      addShadowPart(steeringPivot, new THREE.BoxGeometry(0.09, 0.09, 0.18), frameMat, -0.10, 0.33, side * 0.42);
      addShadowPart(steeringPivot, new THREE.BoxGeometry(0.04, 0.16, 0.04), chromeMat, -0.08, 0.44, side * 0.38);
      addShadowPart(steeringPivot, new THREE.BoxGeometry(0.06, 0.09, 0.13), chromeMat, -0.10, 0.52, side * 0.42);
    }
    // Front fender + front wheel inside steeringPivot!
    addShadowPart(steeringPivot, new THREE.BoxGeometry(0.46, 0.10, 0.26), fenderMat, 0.34, -0.26, 0, 0, 0, -0.22);
    const frontWheel = new THREE.Group();
    frontWheel.position.set(0.38, -0.58, 0);
    addShadowPart(frontWheel, new THREE.CylinderGeometry(0.36, 0.36, 0.22, 12), tireMat, 0, 0, 0, Math.PI * 0.5, 0, 0);
    addShadowPart(frontWheel, new THREE.CylinderGeometry(0.21, 0.21, 0.24, 8), chromeMat, 0, 0, 0, Math.PI * 0.5, 0, 0);
    addShadowPart(frontWheel, new THREE.BoxGeometry(0.40, 0.05, 0.25), chromeMat, 0, 0, 0);
    addShadowPart(frontWheel, new THREE.BoxGeometry(0.05, 0.40, 0.25), chromeMat, 0, 0, 0);
    steeringPivot.add(frontWheel);
    g.add(steeringPivot);
    g.userData.wheels.push(frontWheel);
    g.userData.steeringPivot = steeringPivot;

    if (isHorror) {
      const strobe = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.22, 0.16),
        pixelMat({ color: '#F43F5E', emissive: new THREE.Color('#E11D48'), emissiveIntensity: 0.95 })
      );
      strobe.position.set(-0.98, 1.28, 0);
      g.add(strobe);
    }

    g.scale.setScalar(0.62);
    return g;
  }

  const lion = buildSkeletalWhiteLion3D({ isMount: true });
  lion.scale.setScalar(0.78);
  return lion;
}

export function animateMount3DGroup(mesh, state = {}, steppedT = 0) {
  if (!mesh) return;
  if (animateSkeletalBeast3D(mesh, state, steppedT)) return;

  const spd = Math.hypot(state.vx || 0, state.vy || 0);
  if (mesh.userData?.wheels?.length) {
    if (spd > 8) {
      for (const w of mesh.userData.wheels) {
        w.rotation.z = -steppedT * (spd * 0.048);
      }
    }
    if (mesh.userData.steeringPivot) {
      const steer = spd > 20 ? Math.sin(steppedT * 3.5) * 0.06 + ((state.vy || 0) / Math.max(120, spd)) * -0.18 : 0.14;
      mesh.userData.steeringPivot.rotation.y = steer;
    }
    if (mesh.userData.engineGroup) {
      mesh.userData.engineGroup.position.y = Math.sin(steppedT * 28.0) * (spd > 20 ? 0.012 : 0.006);
    }
  }
  if (mesh.userData?.tassels?.length) {
    for (const ts of mesh.userData.tassels) {
      ts.bone.rotation.z = (spd > 30 ? 0.42 : 0.05) + Math.sin(steppedT * 7.5 + ts.side) * 0.18;
      ts.bone.rotation.y = Math.cos(steppedT * 5.5 + ts.side) * 0.16;
    }
  }
}
