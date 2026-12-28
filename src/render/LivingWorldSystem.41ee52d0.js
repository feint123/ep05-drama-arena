/**
 * LivingWorldSystem — V30 160m×112m（5120×3584）大世界立体车流与零穿模骑行生态调度器
 *
 * V30 防穿模与大地图升级：
 * 1. 全面对齐 5120×3584 东西向双向四车道商业大道 (y = 896..1536) 与南北十字大道 (x = 1664..2176)；
 * 2. 同车道跟车安全距离自动减速（防止车辆/骑手相互追尾重叠穿模）+ 十字路口互斥礼让锁；
 * 3. 车辆对主角与敌人的双向防穿模：车头前方紧急制动，侧面接触时柔和物理推离，彻底杜绝人车穿模！
 */

import { drawPixelWheel } from './VehicleRenderer25D.08f52b7d.js';
import { createCitizenRig } from './CitizenRigFactory.e1b67093.js';

function snap2(v) {
  return Math.round(v / 2) * 2;
}

const DELIVERY_QUIPS = ['超时了让一让!', '同行牛逼!', '单王来了!', '这单加急!', '别砸我餐箱!'];

export class LivingWorldSystem {
  constructor(worldW = 5120, worldH = 3584) {
    this.worldW = worldW;
    this.worldH = worldH;
    this.sceneId = 'ep01_dragon_king';
    this.episodeId = 'urban_ep01';
    this.traffic = [];
    this.crowds = [];
    this.creatures = [];
    this.treasures = [];
    this.horrorNodes = [];
  }

  buildForEpisode(sceneId, episodeId, blueprint = null) {
    this.sceneId = sceneId;
    this.episodeId = episodeId;
    if (blueprint?.worldW) this.worldW = blueprint.worldW;
    if (blueprint?.worldH) this.worldH = blueprint.worldH;
    this.traffic = [];
    this.crowds = [];
    this.creatures = [];
    this.treasures = [];
    this.horrorNodes = [];

    if (sceneId === 'ep01_dragon_king') {
      this._spawnUrbanBigWorldTraffic();
    } else if (sceneId === 'ep03_rule_horror') {
      // Eerie driverless midnight 404 taxi cruising slowly along the midnight crossway (rows 40..54 => y ~ 1520)!
      this.traffic.push({
        id: 'ghost_taxi_0',
        kind: 'traffic_car',
        axis: 'h',
        x: 680,
        y: 1520,
        laneCoord: 1520,
        dir: 1,
        speed: 86,
        baseSpeed: 86,
        halfLen: 56,
        halfWid: 26,
        body: '#EAB308',
        roof: '#FEF08A',
        isTaxi: true,
        skidVx: 0,
        skidVy: 0,
        hitTimer: 0,
      });
    }
  }

  _spawnUrbanBigWorldTraffic() {
    // East-West 4-Lane Main Boulevard: rows 28..48 => y = 896..1536 (median at rows 37..39 => y = 1184..1248)
    // Westbound motor lanes: y = 1016, 1120 (dir = -1)
    // Eastbound motor lanes: y = 1312, 1416 (dir = +1)
    // Dedicated Green Non-Motorized Bike/Delivery Lanes: y = 932 (dir = -1) & y = 1496 (dir = +1)
    // North-South Cross Avenue: cols 52..68 => x = 1664..2176 (Southbound x = 1790, Northbound x = 2046)
    const carConfigs = [
      { axis: 'h', x: 420, y: 1312, dir: 1, speed: 146, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
      { axis: 'h', x: 1840, y: 1416, dir: 1, speed: 158, body: '#E2E8F0', roof: '#FFFFFF', isTaxi: false },
      { axis: 'h', x: 3180, y: 1312, dir: 1, speed: 140, body: '#38BDF8', roof: '#BAE6FD', isTaxi: false },
      { axis: 'h', x: 4480, y: 1416, dir: 1, speed: 152, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
      { axis: 'h', x: 4520, y: 1016, dir: -1, speed: 150, body: '#EF4444', roof: '#FCA5A5', isTaxi: false },
      { axis: 'h', x: 2960, y: 1120, dir: -1, speed: 136, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
      { axis: 'h', x: 1160, y: 1016, dir: -1, speed: 144, body: '#1E293B', roof: '#475569', isTaxi: false },
      { axis: 'v', x: 1790, y: 460, dir: 1, speed: 132, body: '#F8FAFC', roof: '#CBD5E1', isTaxi: false },
      { axis: 'v', x: 2046, y: 2680, dir: -1, speed: 136, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
    ];
    carConfigs.forEach((cfg, i) => {
      this.traffic.push({
        id: `tcar_${i}`,
        kind: 'traffic_car',
        ...cfg,
        laneCoord: cfg.axis === 'v' ? cfg.x : cfg.y,
        halfLen: 56,
        halfWid: 26,
        baseSpeed: cfg.speed,
        skidVx: 0,
        skidVy: 0,
        hitTimer: 0,
        honkTimer: 0,
      });
    });

    // 10 Citizens Riding 3D Bicycles along Dedicated Non-Motorized Bike Lanes (y = 932 & y = 1496)
    for (let i = 0; i < 10; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const laneY = dir > 0 ? 1496 : 932;
      const citizen = createCitizenRig(i + 41, { sceneId: this.sceneId, role: 'cyclist' });
      // Use dedicated mounted saddle posture for cyclists!
      citizen.rig.setMountedMode?.('saddle');
      this.traffic.push({
        id: `bike_${i}`,
        kind: 'cyclist',
        axis: 'h',
        x: 240 + i * 480,
        y: laneY,
        laneCoord: laneY,
        dir,
        speed: 84 + (i % 3) * 12,
        baseSpeed: 84 + (i % 3) * 12,
        halfLen: 26,
        halfWid: 14,
        bikeCol: ['#FACC15', '#38BDF8', '#22C55E', '#FB923C'][i % 4],
        rig: citizen.rig,
        billboardMeters: citizen.billboardMeters,
        phase: i * 1.4,
        skidVx: 0,
        skidVy: 0,
        hitTimer: 0,
      });
    }

    // 10 Helmeted Delivery Riders on 3D E-Scooters with Thermal Boxes (y = 954 & y = 1474)
    for (let i = 0; i < 10; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const laneY = dir > 0 ? 1474 : 954;
      const isYellow = i % 2 === 0;
      const uniform = isYellow ? '#FACC15' : '#38BDF8';
      const citizen = createCitizenRig(i + 73, { sceneId: this.sceneId, role: 'delivery_rider', uniformColor: uniform });
      citizen.rig.setMountedMode?.('saddle');
      this.traffic.push({
        id: `rider_${i}`,
        kind: 'delivery_rider',
        axis: 'h',
        x: 400 + i * 470,
        y: laneY,
        laneCoord: laneY,
        dir,
        speed: 158 + (i % 3) * 16,
        baseSpeed: 158 + (i % 3) * 16,
        halfLen: 30,
        halfWid: 15,
        color: uniform,
        rig: citizen.rig,
        billboardMeters: citizen.billboardMeters,
        phase: i * 2.1,
        bubble: '',
        bubbleTimer: 0,
        skidVx: 0,
        skidVy: 0,
        hitTimer: 0,
      });
    }
  }

  onCombatImpulse(x, y, radius, knockX = 0, knockY = 0) {
    for (const v of this.traffic) {
      const dx = v.x - x;
      const dy = v.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius + 56) {
        v.hitTimer = 0.65;
        v.skidVx = (knockX || (dx >= 0 ? 1 : -1)) * 150;
        v.skidVy = (knockY || (dy >= 0 ? 0.4 : -0.4)) * 70;
        if (v.kind === 'delivery_rider') {
          v.bubble = DELIVERY_QUIPS[Math.floor(Math.random() * DELIVERY_QUIPS.length)];
          v.bubbleTimer = 1.6;
        }
      }
    }
  }

  /**
   * Updates all moving vehicles with:
   * 1. Same-lane following distance control (zero rear-end vehicle overlap);
   * 2. Central crossroad (1920, 1216) mutual-exclusion yield;
   * 3. Actor brake + soft hull push-out so characters & moving cars NEVER clip into each other!
   */
  update(dt, player, _elapsed = 0, enemies = []) {
    for (let idx = 0; idx < this.traffic.length; idx++) {
      const v = this.traffic[idx];
      if (v.hitTimer > 0) v.hitTimer = Math.max(0, v.hitTimer - dt);
      if (v.bubbleTimer > 0) v.bubbleTimer = Math.max(0, v.bubbleTimer - dt);

      let spdMult = 1.0;

      // 1. Brake for Player ahead in lane
      if (player) {
        if (v.axis === 'v') {
          const ahead = (player.y - v.y) * v.dir;
          if (ahead > 12 && ahead < 190 && Math.abs(player.x - v.x) < v.halfWid + 28) {
            spdMult = ahead < 84 ? 0.0 : 0.16;
          }
        } else {
          const ahead = (player.x - v.x) * v.dir;
          if (ahead > 12 && ahead < 190 && Math.abs(player.y - v.y) < v.halfWid + 28) {
            spdMult = ahead < 84 ? 0.0 : 0.16;
          }
        }
      }

      // 2. Same-lane vehicle-to-vehicle following gap (zero overlap!)
      const minGap = (v.halfLen || 40) * 2 + 54;
      for (let j = 0; j < this.traffic.length; j++) {
        if (j === idx) continue;
        const other = this.traffic[j];
        if (other.axis === v.axis && other.dir === v.dir) {
          const lateral = v.axis === 'v' ? Math.abs(other.x - v.x) : Math.abs(other.y - v.y);
          if (lateral < 24) {
            const gap = ((v.axis === 'v' ? other.y - v.y : other.x - v.x)) * v.dir;
            if (gap > 0 && gap < minGap) {
              spdMult = Math.min(spdMult, gap < minGap * 0.62 ? 0.0 : 0.25);
            }
          }
        }
      }

      // 3. Central Crossroads (1920, 1216) Intersection Yield Lock
      if (v.axis === 'v') {
        const distToCross = Math.abs(v.y - 1216);
        if (distToCross < 420 && distToCross > 250 && (v.y - 1216) * v.dir < 0) {
          for (const other of this.traffic) {
            if (other.axis === 'h' && Math.abs(other.x - 1920) < 340) {
              spdMult = 0.0;
              break;
            }
          }
        }
        v.y += (v.dir * v.baseSpeed * spdMult + v.skidVy) * dt;
        v.x += v.skidVx * dt;
        // Gently recenter onto lane after combat skid
        if (v.laneCoord !== undefined && Math.abs(v.skidVx) < 4) {
          v.x += (v.laneCoord - v.x) * Math.min(1, dt * 3.5);
        }
        if (v.dir > 0 && v.y > this.worldH + 160) v.y = -140;
        if (v.dir < 0 && v.y < -160) v.y = this.worldH + 140;
      } else {
        v.x += (v.dir * v.baseSpeed * spdMult + v.skidVx) * dt;
        v.y += v.skidVy * dt;
        if (v.laneCoord !== undefined && Math.abs(v.skidVy) < 4) {
          v.y += (v.laneCoord - v.y) * Math.min(1, dt * 3.5);
        }
        if (v.dir > 0 && v.x > this.worldW + 160) v.x = -140;
        if (v.dir < 0 && v.x < -160) v.x = this.worldW + 140;
      }

      // 4. Soft hull separation against player & enemies so nobody stands inside a 3D car!
      const hw = v.axis === 'v' ? (v.halfWid || 24) : (v.halfLen || 48);
      const hh = v.axis === 'v' ? (v.halfLen || 48) : (v.halfWid || 24);
      const resolveActorVsVehicle = (actor) => {
        if (!actor || (actor.hp !== undefined && actor.hp <= 0)) return;
        if (actor.canFlyOverWater && (actor.zLiftPx || 0) > 20) return;
        const ar = actor.radius || 14;
        const dx = actor.x - v.x;
        const dy = actor.y - v.y;
        if (Math.abs(dx) < hw + ar && Math.abs(dy) < hh + ar) {
          const penX = hw + ar - Math.abs(dx);
          const penY = hh + ar - Math.abs(dy);
          if (penX < penY) {
            actor.x += (dx >= 0 ? 1 : -1) * penX;
          } else {
            actor.y += (dy >= 0 ? 1 : -1) * penY;
          }
        }
      };
      resolveActorVsVehicle(player);
      for (let ei = 0; ei < enemies.length; ei++) {
        resolveActorVsVehicle(enemies[ei]);
      }

      v.skidVx *= Math.pow(0.06, dt);
      v.skidVy *= Math.pow(0.06, dt);

      if (v.rig) {
        const animVx = spdMult < 0.05 ? 0 : (v.kind === 'cyclist' ? v.dir * 120 : v.dir * 80);
        v.rig.update(dt, {
          vx: animVx,
          vy: 0,
          facing: v.dir,
          windX: -v.dir * 18 * spdMult,
          windY: 2,
          mountedMode: 'saddle',
        });
      }
    }
  }

  pushRenderables(renderables) {
    for (const v of this.traffic) {
      renderables.push({ kind: 'living', y: v.y + 4, ref: v });
    }
  }

  renderGroundAndWallOverlay() {}

  renderTrafficItem(ctx, v) {
    const x = snap2(v.x);
    const y = snap2(v.y);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x, y);
    drawPixelWheel(ctx, -16, -8, 8, '#CBD5E1', '#EF4444');
    drawPixelWheel(ctx, 16, -8, 8, '#CBD5E1', '#EF4444');
    ctx.restore();
  }

  renderCrowdMember() {}
  renderCreature() {}
  renderTreasure() {}
}
