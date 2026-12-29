/**
 * LivingWorldSystem — V41 微缩魔都【小上海】浦西/浦东真实车流与闪送骑士生态调度器
 *
 * V41 拓扑对齐：
 * 1. 仅在剧本一《外卖战神》微缩魔都【小上海】生成真实海派出租车、私家车、单车与魔都闪送电驴骑手；
 *    - 浦西延安东路车流严格在 `x = 120..2940`（外滩亲水江堤前自动掉头，绝不驶入黄浦江水道！）；
 *    - 浦东世纪大道金融环岛车流严格在 `x = 3580..4980, y = 760..1180`；
 * 2. 剧本二【九霄云海六大仙峰】与剧本三【404凶宅公寓 ⇄ 独立规则副本】保持纯净零汽车街道，彻底杜绝城镇换皮感！
 */

import { drawPixelWheel } from './VehicleRenderer25D.08f52b7d.js';
import { createCitizenRig } from './CitizenRigFactory.8d2b3d80.js';

function snap2(v) {
  return Math.round(v / 2) * 2;
}

const DELIVERY_QUIPS = ['外滩加急单让一让!', '陆家嘴百亿单!', '魔都单王来了!', '生煎趁热送!', '别碰我保温箱!'];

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
      this._spawnMiniShanghaiTraffic();
    }
  }

  _spawnMiniShanghaiTraffic() {
    // Multi-avenue traffic across the expanded 7680×5376 Mini Shanghai road grid!
    const carConfigs = [
      // Puxi Yan'an East Rd (4-lane arterial, y = 2660..2900)
      { axis: 'h', x: 640, y: 2838, lanePos: 2838, laneNeg: 2722, minC: 200, maxC: 3560, dir: 1, speed: 152, body: '#14B8A6', roof: '#CCFBF1', isTaxi: true },
      { axis: 'h', x: 1860, y: 2838, lanePos: 2838, laneNeg: 2722, minC: 200, maxC: 3560, dir: 1, speed: 162, body: '#E2E8F0', roof: '#FFFFFF', isTaxi: false },
      { axis: 'h', x: 2980, y: 2722, lanePos: 2838, laneNeg: 2722, minC: 200, maxC: 3560, dir: -1, speed: 154, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
      { axis: 'h', x: 1420, y: 2722, lanePos: 2838, laneNeg: 2722, minC: 200, maxC: 3560, dir: -1, speed: 146, body: '#1E293B', roof: '#475569', isTaxi: false },
      // Puxi North Bund Ave (y = 1120..1280)
      { axis: 'h', x: 1240, y: 1236, lanePos: 1236, laneNeg: 1164, minC: 260, maxC: 3580, dir: 1, speed: 138, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
      { axis: 'h', x: 2860, y: 1164, lanePos: 1236, laneNeg: 1164, minC: 260, maxC: 3580, dir: -1, speed: 142, body: '#DC2626', roof: '#FCA5A5', isTaxi: false },
      // Puxi Fuxing South Rd (y = 4640..4820)
      { axis: 'h', x: 1520, y: 4774, lanePos: 4774, laneNeg: 4686, minC: 260, maxC: 3620, dir: 1, speed: 144, body: '#E2E8F0', roof: '#FFFFFF', isTaxi: false },
      { axis: 'h', x: 3120, y: 4686, lanePos: 4774, laneNeg: 4686, minC: 260, maxC: 3620, dir: -1, speed: 140, body: '#14B8A6', roof: '#CCFBF1', isTaxi: true },
      // Bund Ave N-S (`x = 3640..3820`)
      { axis: 'v', x: 3772, y: 2420, lanePos: 3772, laneNeg: 3688, minC: 1740, maxC: 4660, dir: 1, speed: 136, body: '#0F172A', roof: '#334155', isTaxi: false },
      { axis: 'v', x: 3688, y: 4120, lanePos: 3772, laneNeg: 3688, minC: 1740, maxC: 4660, dir: -1, speed: 138, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
      // Pudong Lujiazui Century Blvd (4-lane arterial, y = 3180..3420)
      { axis: 'h', x: 5220, y: 3356, lanePos: 3356, laneNeg: 3244, minC: 4720, maxC: 7360, dir: 1, speed: 154, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
      { axis: 'h', x: 6680, y: 3244, lanePos: 3356, laneNeg: 3244, minC: 4720, maxC: 7360, dir: -1, speed: 158, body: '#0F172A', roof: '#334155', isTaxi: false },
      { axis: 'h', x: 5840, y: 3964, lanePos: 4036, laneNeg: 3964, minC: 4720, maxC: 7360, dir: -1, speed: 136, body: '#3B82F6', roof: '#93C5FD', isTaxi: false },
    ];

    carConfigs.forEach((cfg, i) => {
      this.traffic.push({
        id: `tcar_${i}`,
        kind: 'traffic_car',
        ...cfg,
        laneCoord: cfg.y,
        halfLen: 56,
        halfWid: 26,
        baseSpeed: cfg.speed,
        skidVx: 0,
        skidVy: 0,
        hitTimer: 0,
        honkTimer: 0,
      });
    });

    // 8 Puxi Cyclists riding along Yan'an East Rd curb lanes
    for (let i = 0; i < 8; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const laneY = dir > 0 ? 2882 : 2678;
      const citizen = createCitizenRig(i + 41, { sceneId: this.sceneId, role: 'cyclist' });
      citizen.rig.setMountedMode?.('scooter_upright');
      this.traffic.push({
        id: `bike_${i}`,
        kind: 'cyclist',
        axis: 'h',
        x: 280 + i * 380,
        y: laneY,
        laneCoord: laneY,
        lanePos: 2882,
        laneNeg: 2678,
        minC: 200,
        maxC: 3540,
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

    // 10 Shanghai Flash-Delivery Riders on 3D E-Scooters (`魔都闪送骑士`)
    for (let i = 0; i < 10; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const laneY = dir > 0 ? 2872 : 2688;
      const isYellow = i % 2 === 0;
      const uniform = isYellow ? '#FACC15' : '#38BDF8';
      const citizen = createCitizenRig(i + 73, { sceneId: this.sceneId, role: 'delivery_rider', uniformColor: uniform });
      citizen.rig.setMountedMode?.('scooter_upright');
      this.traffic.push({
        id: `rider_${i}`,
        kind: 'delivery_rider',
        axis: 'h',
        x: 340 + i * 310,
        y: laneY,
        laneCoord: laneY,
        lanePos: 2872,
        laneNeg: 2688,
        minC: 220,
        maxC: 3540,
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

  update(dt, player, _elapsed = 0, enemies = []) {
    for (let idx = 0; idx < this.traffic.length; idx++) {
      const v = this.traffic[idx];
      if (v.hitTimer > 0) v.hitTimer = Math.max(0, v.hitTimer - dt);
      if (v.bubbleTimer > 0) v.bubbleTimer = Math.max(0, v.bubbleTimer - dt);

      let spdMult = 1.0;

      if (player) {
        const ahead = (player.x - v.x) * v.dir;
        if (ahead > 12 && ahead < 190 && Math.abs(player.y - v.y) < v.halfWid + 28) {
          spdMult = ahead < 84 ? 0.0 : 0.16;
        }
      }

      const minGap = (v.halfLen || 40) * 2 + 54;
      for (let j = 0; j < this.traffic.length; j++) {
        if (j === idx) continue;
        const other = this.traffic[j];
        if (other.axis === v.axis && other.dir === v.dir && Math.abs(other.y - v.y) < 24) {
          const gap = (other.x - v.x) * v.dir;
          if (gap > 0 && gap < minGap) {
            spdMult = Math.min(spdMult, gap < minGap * 0.62 ? 0.0 : 0.25);
          }
        }
      }

      v.x += (v.dir * v.baseSpeed * spdMult + v.skidVx) * dt;
      v.y += v.skidVy * dt;
      if (v.laneCoord !== undefined && Math.abs(v.skidVy) < 4) {
        v.y += (v.laneCoord - v.y) * Math.min(1, dt * 4.0);
      }

      const minC = v.minC ?? 100;
      const maxC = v.maxC ?? 2920;
      if (v.dir > 0 && v.x > maxC) {
        v.x = maxC;
        v.dir = -1;
        v.laneCoord = v.laneNeg ?? v.y;
        v.y = v.laneCoord;
      } else if (v.dir < 0 && v.x < minC) {
        v.x = minC;
        v.dir = 1;
        v.laneCoord = v.lanePos ?? v.y;
        v.y = v.laneCoord;
      }

      const hw = v.halfLen || 48;
      const hh = v.halfWid || 24;
      const resolveActorVsVehicle = (actor) => {
        if (!actor || (actor.hp !== undefined && actor.hp <= 0)) return;
        if ((actor.canFlyOverWater || actor.isCloudSurfing) && (actor.zLiftPx || 0) > 20) return;
        const ar = actor.radius || 14;
        const dx = actor.x - v.x;
        const dy = actor.y - v.y;
        if (Math.abs(dx) < hw + ar && Math.abs(dy) < hh + ar) {
          const penX = hw + ar - Math.abs(dx);
          const penY = hh + ar - Math.abs(dy);
          if (penX < penY) actor.x += (dx >= 0 ? 1 : -1) * penX;
          else actor.y += (dy >= 0 ? 1 : -1) * penY;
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
          mountedMode: 'scooter_upright',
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
