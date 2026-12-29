/**
 * PhysicsCollision — V30 2.5D 超大世界常量（5120×3584 = 160m×112m 多街区无缝大地图）、
 * 双遍迭代防穿模圆-AABB 物理推离（含倾斜角色立牌北墙防穿头补偿、御剑渡水豁免、室内3D家具与山头悬崖碰撞）、
 * 弹道遮挡检测与敌人软分离力
 */

import { applyDiegeticWorldBorderForces } from './WaterAndBorderSystem.1ba6cf28.js';

export const ARENA_W = 7680;
export const ARENA_H = 7680;
export const HALF_W = ARENA_W * 0.5;
export const HALF_H = ARENA_H * 0.5;

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/**
 * 实体圆形碰撞体 vs 静态建筑墙体/室内家具/山头悬崖/设施柱体 + 存活实体 3D 道具的双遍迭代物理推离。
 * - 水池与河流 (water_pool)：对主角、坐骑与战斗敌人完全开放步入涉水与深水游泳（仅限制普通散步行人留在干燥步道）！
 * - 边缘自然缓冲 (applyDiegeticWorldBorderForces)：允许走入四周滨海浅滩 / 沧海灵河 / 404 迷雾岸线并以潮汐/云雾柔性回推！
 */
export function resolveObstacleCollisions(ent, obstacles, props, worldW = ARENA_W, worldH = ARENA_H) {
  const r = ent.radius || 14;
  const canFlyWater = Boolean(ent.canFlyOverWater) || Boolean(ent.isCloudSurfing);
  const canFlyPeak = Boolean(ent.isCloudSurfing) || Boolean(ent.canFlyOverWater && ent.activeMount);

  // Run 2 solver iterations so corner intersections & high-speed mount/knockback impulses never tunnel!
  for (let pass = 0; pass < 2; pass++) {
    // 1. Static architectural, cliff, furniture, water (pedestrians only) & infrastructure colliders
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.noCollide || obs.disabled) continue;
      if (obs.allowFlyingMount && canFlyPeak && !ent.isPedestrian) continue;
      if (obs.kind === 'water_pool') {
        if (canFlyWater || !ent.isPedestrian) continue;
      }

      const hw = obs.w * 0.5;
      const northPad = (!ent.isPedestrian && obs.billboardNorthPad) ? obs.billboardNorthPad : 0;
      const minX = obs.x - hw;
      const maxX = obs.x + hw;
      const minY = obs.y - obs.h * 0.5;
      const maxY = obs.y + obs.h * 0.5 + northPad;

      if (ent.x < minX - r - 2 || ent.x > maxX + r + 2 || ent.y < minY - r - 2 || ent.y > maxY + r + 2) {
        continue;
      }

      const closestX = clamp(ent.x, minX, maxX);
      const closestY = clamp(ent.y, minY, maxY);
      const dx = ent.x - closestX;
      const dy = ent.y - closestY;
      const d2 = dx * dx + dy * dy;
      if (d2 < r * r) {
        const d = Math.sqrt(d2);
        if (d > 0.001) {
          const push = r - d;
          const nx = dx / d;
          const ny = dy / d;
          ent.x += nx * push;
          ent.y += ny * push;
          if (pass === 0 && (ent.vx || ent.vy) && Math.abs(nx) > 0.15 && Math.abs(ny) > 0.15) {
            const tx = -ny;
            const ty = nx;
            const tangDot = (ent.vx || 0) * tx + (ent.vy || 0) * ty;
            const spd = Math.hypot(ent.vx || 0, ent.vy || 0) || 1;
            const slide = (tangDot / spd) * Math.min(2.4, push * 0.42);
            ent.x += tx * slide;
            ent.y += ty * slide;
          }
        } else {
          const cx = (minX + maxX) * 0.5;
          const cy = (minY + maxY) * 0.5;
          const effHW = (maxX - minX) * 0.5;
          const effHH = (maxY - minY) * 0.5;
          const penX = effHW + r - Math.abs(ent.x - cx);
          const penY = effHH + r - Math.abs(ent.y - cy);
          if (penX < penY) ent.x += ent.x < cx ? -penX : penX;
          else ent.y += ent.y < cy ? -penY : penY;
        }
      }
    }

    // 2. Living solid 3D props (cars, banquets, cauldrons, vending machines, trees, cages)
    for (let i = 0; i < props.length; i++) {
      const pr = props[i];
      if (!pr.alive || !pr.solid || !(pr.colW > 0) || !(pr.colH > 0)) continue;
      const px = pr.x;
      const py = pr.y + (pr.colOffY || 0);
      const hw = pr.colW * 0.5;
      const hh = pr.colH * 0.5;
      const minY = py - hh;
      const maxY = py + hh + (!ent.isPedestrian && pr.blocksProjectiles ? 8 : 0);

      if (ent.x < px - hw - r - 2 || ent.x > px + hw + r + 2 || ent.y < minY - r - 2 || ent.y > maxY + r + 2) {
        continue;
      }

      const closestX = clamp(ent.x, px - hw, px + hw);
      const closestY = clamp(ent.y, minY, maxY);
      const dx = ent.x - closestX;
      const dy = ent.y - closestY;
      const d2 = dx * dx + dy * dy;
      if (d2 < r * r) {
        const d = Math.sqrt(d2);
        if (d > 0.001) {
          const push = r - d;
          const nx = dx / d;
          const ny = dy / d;
          ent.x += nx * push;
          ent.y += ny * push;
          if (pass === 0 && (ent.vx || ent.vy) && Math.abs(nx) > 0.15 && Math.abs(ny) > 0.15) {
            const tx = -ny;
            const ty = nx;
            const tangDot = (ent.vx || 0) * tx + (ent.vy || 0) * ty;
            const spd = Math.hypot(ent.vx || 0, ent.vy || 0) || 1;
            const slide = (tangDot / spd) * Math.min(2.2, push * 0.38);
            ent.x += tx * slide;
            ent.y += ty * slide;
          }
        } else {
          const cy = (minY + maxY) * 0.5;
          const effHH = (maxY - minY) * 0.5;
          const penX = hw + r - Math.abs(ent.x - px);
          const penY = effHH + r - Math.abs(ent.y - cy);
          if (penX < penY) ent.x += ent.x < px ? -penX : penX;
          else ent.y += ent.y < cy ? -penY : penY;
        }
      }
    }
  }

  applyDiegeticWorldBorderForces(ent, 0.016, {
    worldW,
    worldH,
    sceneId: ent._sceneId || 'ep01_dragon_king',
    isPlayer: false,
  });
}

/** 弹道/点碰撞检测：命中静态高墙或具备弹道掩体属性的实体 3D 道具时返回目标（低矮栏杆与水面不阻挡远程弹道！）。 */
export function pointHitsObstacle(x, y, r, obstacles, props) {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.noCollide || obs.disabled || obs.lowBarrier || obs.kind === 'water_pool') continue;
    if (
      x + r > obs.x - obs.w * 0.5 &&
      x - r < obs.x + obs.w * 0.5 &&
      y + r > obs.y - obs.h * 0.5 &&
      y - r < obs.y + obs.h * 0.5
    ) {
      return obs;
    }
  }
  for (let i = 0; i < props.length; i++) {
    const pr = props[i];
    if (!pr.alive || !pr.solid || !pr.blocksProjectiles || !(pr.colW > 0)) continue;
    const px = pr.x;
    const py = pr.y + (pr.colOffY || 0);
    if (
      x + r > px - pr.colW * 0.5 &&
      x - r < px + pr.colW * 0.5 &&
      y + r > py - pr.colH * 0.5 &&
      y - r < py + pr.colH * 0.5
    ) {
      return pr;
    }
  }
  return null;
}

/** 敌人间软分离力，避免敌群重叠穿模。 */
export function computeEnemySeparation(e, ei, enemies) {
  let sepX = 0;
  let sepY = 0;
  for (let oi = 0; oi < enemies.length; oi++) {
    if (oi === ei) continue;
    const other = enemies[oi];
    if (other.hp <= 0) continue;
    const sdx = e.x - other.x;
    const sdy = e.y - other.y;
    const sd = Math.hypot(sdx, sdy);
    const minSep = (e.radius + other.radius) * 1.52;
    if (sd > 0.01 && sd < minSep) {
      const force = ((minSep - sd) / minSep) * 180;
      sepX += (sdx / sd) * force;
      sepY += (sdy / sd) * force;
    } else if (sd <= 0.01) {
      sepX += (ei % 2 === 0 ? 1 : -1) * 48;
      sepY += (ei % 3 === 0 ? 1 : -1) * 48;
    }
  }
  return { sepX, sepY };
}
