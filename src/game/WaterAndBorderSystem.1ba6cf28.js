/**
 * WaterAndBorderSystem — 水深地形场 (Bathymetry)、浅滩涉水 / 深水游泳状态机与自然生态地图边缘系统
 *
 * 核心机制：
 * 1. 连续水深采样 (sampleWaterStateAt)：
 *    - 自动识别 3D 拱桥桥面与高台悬崖（桥上与高台 100% 干爽通行，绝不误判落水）；
 *    - 将所有 3D 水池 / 灵泉河道 (waterPools3D) 与地图四周环绕的【滨海浅滩 / 沧海灵河 / 404 雾海暗潮】统一建模为连续水深场：
 *      * 0.05m ~ 0.48m：浅滩涉水区 (Wading) —— 移速阻尼 0.82x、脚踝水花涟漪与像素水线泡沫环；
 *      * >= 0.50m（退出迟滞阈值 0.43m）：深水浮力游泳区 (Swimming) —— 切换人形蛙泳/自由泳划水动作、四足神兽划水泳姿与动物戏水姿态！
 * 2. 载具差异化涉水交互：
 *    - 御剑 / 灵鹤 (canFlyOverWater)：凌空掠水激起尾流波纹，零减速；
 *    - 麒麟 / 银鬃白狮（四足神兽）：深水自动切换四肢水中划水浮游步态 (Aquatic Paddle Gait)；
 *    - 电驴 / 重机摩托（轮式载具）：浅水激起水花正常涉水，驶入深水区自动将爱车停回浅滩岸边并翻身入水游泳！
 * 3. 自然友好的地图边缘地带 (Diegetic World Borders)：
 *    - 取代生硬死板的空气墙，在 160m×112m 主城外围衔接滨海浪涌、沧海灵河与 404 灯塔迷雾暗流，越过远海航标线时以柔和潮汐推力与沉浸式提示自然回推。
 */

import { getElevationPxAt, isPointOnArchedBridge } from '../render3d/MountainPeaks3D.5eb08efc.js';
import {
  sampleShanghaiRiverAt,
  sampleShanghaiCoastAt,
  sampleOceanWaveHeight,
  sampleCoastalSwashM,
} from '../data/shanghaiGeography.3c838d1e.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_CITY_APRON_EDGE,
  R_SHORE_BASE,
  toIslandPolar,
} from '../data/circularIslandGeography.ed83dbb1.js';

const PX_PER_UNIT = 32;
const SWIM_ENTER_DEPTH_M = 0.50;
const SWIM_EXIT_DEPTH_M = 0.43;
const WADE_MIN_DEPTH_M = 0.05;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Samples bathymetric water depth (in meters) and surface height at `(worldX, worldY)`.
 */
export function sampleWaterStateAt(blueprint, sceneId, worldX, worldY, prevSwimming = false) {
  // 1. Characters standing on an elevated 3D Arched Bridge or Mountain Plateau are DRY above the water!
  if (isPointOnArchedBridge(blueprint, worldX, worldY)) {
    return {
      inWater: false,
      depthM: 0,
      surfaceYM: 0,
      submergeRatio: 0,
      mode: 'dry',
      isCoastalSea: false,
    };
  }
  const elevPx = getElevationPxAt(blueprint, worldX, worldY);

  let bestDepthM = 0;
  let surfaceYM = 0.045;
  let isCoastalSea = false;
  let shoreNormal = null;
  const foamColor = sceneId === 'ep03_rule_horror'
    ? '#22D3EE'
    : sceneId === 'ep02_cultivation_sys'
      ? '#A7F3D0'
      : '#E0F2FE';

  // 2. Curved Shanghai river network (Huangpu Lujiazui U-bend + Suzhou Creek + organic Yuyuan Pond) + Coastal Sea!
  if (sceneId === 'ep01_dragon_king') {
    const shHit = sampleShanghaiRiverAt(worldX, worldY, 0);
    if (shHit.inWater) {
      bestDepthM = shHit.depthM;
      surfaceYM = 0.045;
    }
    const coast = sampleShanghaiCoastAt(worldX, worldY);
    if (coast.isOcean && coast.waterDepthM > bestDepthM) {
      bestDepthM = coast.waterDepthM;
      surfaceYM = 0.035;
      isCoastalSea = true;
      shoreNormal = coast.shoreNormal;
    }
  } else {
    // STRICT 1:1 Visual Water Bodies (`blueprint.waterPools3D` inset +16px inside stone curbs/grass banks!)
    const CURB_INSET_PX = 16;
    for (const wp of blueprint?.waterPools3D || []) {
      const poolElevPx = wp.elevationPx || 0;
      if (elevPx > poolElevPx + 5) continue;
      const x0 = wp.x + CURB_INSET_PX;
      const x1 = wp.x + wp.w - CURB_INSET_PX;
      const y0 = wp.y + CURB_INSET_PX;
      const y1 = wp.y + wp.h - CURB_INSET_PX;
      if (x1 <= x0 || y1 <= y0) continue;

      if (
        worldX >= x0 &&
        worldX <= x1 &&
        worldY >= y0 &&
        worldY <= y1
      ) {
        const dLeft = worldX - x0;
        const dRight = x1 - worldX;
        const dTop = worldY - y0;
        const dBot = y1 - worldY;
        const edgeDistM = Math.min(dLeft, dRight, dTop, dBot) / PX_PER_UNIT;
        const maxDepthM = wp.depthM || 1.15;

        let dM = 0;
        if (edgeDistM < 0.78) {
          dM = 0.08 + smoothstep(0.0, 0.78, edgeDistM) * 0.37;
        } else {
          dM = 0.45 + smoothstep(0.78, 1.70, edgeDistM) * Math.max(0.15, maxDepthM - 0.45);
        }
        if (dM > bestDepthM) {
          bestDepthM = dM;
          surfaceYM = poolElevPx / PX_PER_UNIT + 0.045;
        }
      }
    }
  }

  if (bestDepthM < WADE_MIN_DEPTH_M) {
    return {
      inWater: false,
      depthM: 0,
      surfaceYM: 0,
      submergeRatio: 0,
      mode: 'dry',
      isCoastalSea: false,
      foamColor,
    };
  }

  const swimThreshold = prevSwimming ? SWIM_EXIT_DEPTH_M : SWIM_ENTER_DEPTH_M;
  const isSwimming = bestDepthM >= swimThreshold;
  const submergeRatio = isSwimming
    ? clamp(0.46 + (bestDepthM - 0.50) * 0.22, 0.46, 0.64)
    : clamp(bestDepthM * 0.72, 0.08, 0.38);

  return {
    inWater: true,
    depthM: bestDepthM,
    surfaceYM,
    submergeRatio,
    mode: isSwimming ? 'swim' : 'wade',
    isCoastalSea,
    shoreNormal,
    foamColor,
  };
}

/**
 * Applies natural soft tidal current / volumetric mist pushback at outer diegetic map boundaries,
 * replacing abrupt invisible wall clamping while keeping characters safely inside the rendered world.
 */
export function applyDiegeticWorldBorderForces(ent, dt, {
  worldW = 5120,
  worldH = 3584,
  sceneId = 'ep01_dragon_king',
  engine = null,
  isPlayer = false,
} = {}) {
  if (!ent) return;

  const isCoastSh = sceneId === 'ep01_dragon_king';

  // Pedestrians stay neatly on the dry circular granite island promenades
  if (ent.isPedestrian) {
    if (isCoastSh) {
      const { dx, dy, r } = toIslandPolar(ent.x, ent.y);
      const maxPedR = R_CITY_APRON_EDGE - 32;
      if (r > maxPedR && r > 1e-3) {
        const s = maxPedR / r;
        ent.x = ISLAND_CENTER_X + dx * s;
        ent.y = ISLAND_CENTER_Y + dy * s;
      }
      return;
    }
    ent.x = clamp(ent.x, 96, worldW - 96);
    ent.y = clamp(ent.y, 128, worldH - 116);
    return;
  }

  let pushX = 0;
  let pushY = 0;

  if (isCoastSh) {
    // 360° Radial Ocean Current Pushback beyond the offshore buoy ring (R > R_SHORE_BASE + 280)
    const { dx, dy, r } = toIslandPolar(ent.x, ent.y);
    const maxSwimR = R_SHORE_BASE + 280;
    if (r > maxSwimR && r > 1e-3) {
      const over = r - maxSwimR;
      pushX = -(dx / r) * over * 7.8;
      pushY = -(dy / r) * over * 7.8;
    }
  } else {
    const westSoft = 48;
    const eastSoft = worldW - 48;
    const northSoft = 76;
    const southSoft = worldH - 48;
    if (ent.x < westSoft) pushX = (westSoft - ent.x) * 9.0;
    else if (ent.x > eastSoft) pushX = -(ent.x - eastSoft) * 9.0;
    if (ent.y < northSoft) pushY = (northSoft - ent.y) * 9.5;
    else if (ent.y > southSoft) pushY = -(ent.y - southSoft) * 9.0;
  }

  if (pushX !== 0 || pushY !== 0) {
    ent.x += pushX * Math.min(0.05, dt);
    ent.y += pushY * Math.min(0.05, dt);
    if (isPlayer && engine) {
      ent._borderHintCd = Math.max(0, (ent._borderHintCd || 0) - dt);
      if (ent._borderHintCd <= 0) {
        ent._borderHintCd = 3.2;
        const msg = sceneId === 'ep02_cultivation_sys'
          ? '九霄护山云海结界涌动，仙风将你轻推回六大仙峰！'
          : sceneId === 'ep03_rule_horror'
            ? '404 禁区虚空浓雾翻涌，规则斥力将你推回建筑内！'
            : '海浪暗涌较大，已被浪花推回浅滩！';
        const col = sceneId === 'ep03_rule_horror' ? '#22D3EE' : sceneId === 'ep02_cultivation_sys' ? '#5EEAD4' : '#38BDF8';
        engine.floatTexts?.push({
          x: ent.x,
          y: ent.y - 46,
          text: msg,
          color: col,
          scale: 0.96,
          life: 1.25,
          maxLife: 1.25,
        });
      }
      if (isCoastSh && Math.random() < 0.35) {
        engine.particles?.push({
          x: ent.x + (Math.random() - 0.5) * 18,
          y: ent.y + (Math.random() - 0.5) * 12,
          vx: Math.sign(pushX) * 45 + (Math.random() - 0.5) * 30,
          vy: -20 - Math.random() * 25,
          size: 3,
          color: '#E0F7FF',
          life: 0.32,
          maxLife: 0.32,
        });
      }
    }
  }

  // Ultimate outer safety clamp (Mini Shanghai allows shallow offshore swim past buoys!)
  if (isCoastSh) {
    ent.x = clamp(ent.x, -40, worldW + 40);
    ent.y = clamp(ent.y, -32, worldH + 40);
  } else {
    ent.x = clamp(ent.x, 28, worldW - 28);
    ent.y = clamp(ent.y, 52, worldH - 28);
  }
}

/**
 * Updates water wading/swimming state, buoyancy, speed damping, wheeled-mount deep-water safety dismount,
 * and interactive pixel water ripples/splashes for an entity (Player, Enemy, or Companion).
 */
export function updateEntityWaterInteraction(ent, dt, {
  blueprint = null,
  sceneId = 'ep01_dragon_king',
  engine = null,
  isPlayer = false,
} = {}) {
  if (!ent || !blueprint) return;

  // Cloud-surfing (`腾云驾雾`) or Flying mounts (Flying Sword / Spirit Crane) glide effortlessly over water & cloud abyss!
  if (ent.isCloudSurfing || (ent.canFlyOverWater && ent.activeMount)) {
    const underWater = sampleWaterStateAt(blueprint, sceneId, ent.x, ent.y, false);
    ent.inWater = false;
    ent.isSwimming = false;
    ent.waterDepthM = 0;
    ent.waterSubmergeRatio = 0;
    ent.waterSpeedMult = 1.0;
    if (underWater.inWater && Math.hypot(ent.vx || 0, ent.vy || 0) > 65) {
      ent._flyWakeCd = (ent._flyWakeCd || 0) - dt;
      if (ent._flyWakeCd <= 0) {
        ent._flyWakeCd = 0.14;
        engine?.hd2d?.waterRaytracer?.triggerRipple?.(ent.x, ent.y, 0.52, {
          spawnSplash: false,
          dropletCount: 2,
        });
      }
    }
    return;
  }

  const prevSwim = Boolean(ent.isSwimming);
  const prevInWater = Boolean(ent.inWater);
  const ws = sampleWaterStateAt(blueprint, sceneId, ent.x, ent.y, prevSwim);

  if (!ws.inWater) {
    if (prevInWater && engine?.hd2d?.waterRaytracer) {
      engine.hd2d.waterRaytracer.triggerRipple?.(ent.x, ent.y, 0.45, { spawnSplash: true, dropletCount: 3 });
    }
    ent.inWater = false;
    ent.isSwimming = false;
    ent.waterDepthM = 0;
    ent.waterSubmergeRatio = 0;
    ent.waterSpeedMult = 1.0;
    ent.waterWaveBobM = 0;

    // Soft beach sand physics (dynamic swash wetness, sculpted footprints, speed damping & spray/dust!)
    if (sceneId === 'ep01_dragon_king') {
      const coast = sampleShanghaiCoastAt(ent.x, ent.y);
      const swashM = sampleCoastalSwashM(ent.x / PX_PER_UNIT, ent.y / PX_PER_UNIT, engine?.elapsed || 0);
      const isDynWet = coast.isSand && (coast.distFromShorePx / PX_PER_UNIT <= swashM + 1.4);
      const inSwashSheet = coast.isSand && (coast.distFromShorePx / PX_PER_UNIT <= swashM + 0.12);
      const isWheeled = ent.activeMount && (
        ent.activeMount.id === 'flash_scooter' ||
        ent.activeMount.id === 'flame_chopper' ||
        ent.activeMount.id === 'night_patrol_bike'
      );
      ent.onBeachSand = Boolean(coast.isSand);
      ent.onWetSand = Boolean(isDynWet);
      ent.sandSpeedMult = coast.isSand
        ? (isWheeled ? 0.72 : (isDynWet ? 0.94 : 0.83))
        : 1.0;

      const spd = Math.hypot(ent.vx || 0, ent.vy || 0);
      if (coast.isSand && spd > 28) {
        ent._sandStepDist = (ent._sandStepDist || 0) + spd * dt;
        if (ent._sandStepDist >= 18) {
          ent._sandStepDist = 0;
          const moveYaw = Math.atan2(ent.vy || 0, ent.vx || 1);
          engine?.hd2d?.builder?.coastalOcean?.stampSandFootprint?.(ent.x, ent.y, moveYaw, isDynWet);
          if (engine && (!isPlayer ? Math.abs((engine.player?.x || 0) - ent.x) < 900 : true)) {
            if (inSwashSheet) {
              engine.hd2d?.waterRaytracer?.triggerRipple?.(ent.x, ent.y, 0.34, { spawnSplash: true, dropletCount: 2 });
            }
            engine.particles?.push({
              x: ent.x + (Math.random() - 0.5) * 10,
              y: ent.y + 4,
              vx: -(ent.vx || 0) * 0.14 + (Math.random() - 0.5) * 18,
              vy: -12 - Math.random() * 14,
              size: inSwashSheet ? 2.8 : 2.5,
              color: inSwashSheet ? '#E0F7FF' : (isDynWet ? '#9C7B48' : '#E6C78A'),
              life: 0.24,
              maxLife: 0.24,
            });
          }
        }
      }
    } else {
      ent.onBeachSand = false;
      ent.onWetSand = false;
      ent.sandSpeedMult = 1.0;
    }
    return;
  }

  // In water: clear sand flags & apply coastal Gerstner shoaling wave bobbing + shoreline surf surge!
  ent.onBeachSand = false;
  ent.onWetSand = false;
  ent.sandSpeedMult = 1.0;
  if (ws.isCoastalSea) {
    const elapsed = engine?.elapsed || 0;
    const coastDepthM = Math.max(0.2, ws.depthM * 2.5);
    const waveH = sampleOceanWaveHeight(ent.x / PX_PER_UNIT, ent.y / PX_PER_UNIT, elapsed, coastDepthM);
    ent.waterWaveBobM = waveH * clamp(ws.depthM * 1.15, 0.25, 1.0);
    if (ws.shoreNormal && !ent.isPedestrian) {
      const surge = Math.sin(elapsed * 2.15 - ws.depthM * 2.4) * 26 * Math.min(0.05, dt);
      ent.x += ws.shoreNormal.nx * surge;
      ent.y += ws.shoreNormal.ny * surge;
    }
  } else {
    ent.waterWaveBobM = 0;
  }

  // Track last shallow/shore safe spot for wheeled-vehicle deep-water auto-park
  if (ws.depthM < 0.42) {
    ent._lastShallowX = ent.x;
    ent._lastShallowY = ent.y;
  }

  // Wheeled motorcycles / scooters cannot swim in deep water (>= 0.56m): park bike at shore & swim!
  if (isPlayer && ent.activeMount && ws.depthM >= 0.56) {
    const mId = ent.activeMount.id;
    const isWheeled = mId === 'flash_scooter' || mId === 'flame_chopper' || mId === 'night_patrol_bike';
    if (isWheeled && engine) {
      const oldMount = ent.activeMount;
      const parkX = ent._lastShallowX ?? (ent.x - (ent.vx || 0) * 0.18);
      const parkY = ent._lastShallowY ?? (ent.y - (ent.vy || 0) * 0.18);
      ent.activeMount = null;
      ent.zLiftPx = 0;
      ent.canFlyOverWater = false;
      ent.mountSprinting = false;
      ent.rig?.setMountedMode?.(null);
      engine.worldMounts?.push({
        id: `mount_shore_${Date.now()}`,
        kind: oldMount.id,
        spec: oldMount,
        x: parkX,
        y: parkY,
        z: getElevationPxAt(blueprint, parkX, parkY),
        facing: ent.facing || 1,
        yaw: ent.mountFacingYaw ?? 0,
        animTime: 0,
      });
      engine.floatTexts?.push({
        x: ent.x,
        y: ent.y - 52,
        text: `进入深水区！${oldMount.name}已停靠浅滩，切换游泳姿态！`,
        color: '#38BDF8',
        scale: 1.05,
        life: 1.15,
        maxLife: 1.15,
      });
      engine._emitHud?.();
    }
  }

  ent.inWater = true;
  ent.isSwimming = ws.mode === 'swim';
  ent.waterDepthM = ws.depthM;
  ent.waterSurfaceYM = ws.surfaceYM;
  ent.waterFoamColor = ws.foamColor;

  // Quadruped beast mounts (Jade Qilin / Ghost White Lion) swim buoyantly while keeping the rider dry on saddle!
  if (isPlayer && ent.activeMount) {
    ent.waterSubmergeRatio = ent.isSwimming ? 0.14 : 0.04;
    ent.waterSpeedMult = ent.isSwimming ? 0.80 : 0.88;
  } else {
    ent.waterSubmergeRatio = ws.submergeRatio;
    ent.waterSpeedMult = ent.isSwimming ? 0.74 : 0.84;
  }

  // Entry splash & continuous wading/swimming wake ripples + pixel foam droplets
  const spd = Math.hypot(ent.vx || 0, ent.vy || 0);
  if ((!prevInWater || (!prevSwim && ent.isSwimming)) && engine) {
    engine.hd2d?.waterRaytracer?.triggerRipple?.(ent.x, ent.y, ent.isSwimming ? 0.95 : 0.62, {
      spawnSplash: true,
      dropletCount: ent.isSwimming ? 7 : 4,
    });
    for (let k = 0; k < (ent.isSwimming ? 5 : 3); k++) {
      const a = (k / 5) * Math.PI * 2 + Math.random() * 0.6;
      engine.particles?.push({
        x: ent.x + Math.cos(a) * 10,
        y: ent.y + Math.sin(a) * 6,
        vx: Math.cos(a) * (32 + Math.random() * 34),
        vy: -18 - Math.random() * 24,
        size: 3,
        color: ws.foamColor,
        life: 0.28,
        maxLife: 0.28,
      });
    }
  }

  ent._waterWakeCd = (ent._waterWakeCd || 0) - dt;
  const wakeInterval = spd > 28 ? (ent.isSwimming ? 0.16 : 0.20) : 0.55;
  if (ent._waterWakeCd <= 0 && (spd > 18 || ent.isSwimming)) {
    ent._waterWakeCd = wakeInterval;
    if (engine && (!isPlayer ? Math.abs((engine.player?.x || 0) - ent.x) < 960 : true)) {
      engine.hd2d?.waterRaytracer?.triggerRipple?.(
        ent.x,
        ent.y,
        spd > 28 ? (ent.isSwimming ? 0.68 : 0.48) : 0.26,
        { spawnSplash: spd > 90, dropletCount: spd > 90 ? 3 : 0 }
      );
      if (spd > 32) {
        engine.particles?.push({
          x: ent.x - ((ent.vx || 0) / Math.max(1, spd)) * 10 + (Math.random() - 0.5) * 8,
          y: ent.y + 3,
          vx: -(ent.vx || 0) * 0.18,
          vy: -10 - Math.random() * 12,
          size: 2.5,
          color: ws.foamColor,
          life: 0.22,
          maxLife: 0.22,
        });
      }
    }
  }
}
