/**
 * LivingWorldSystem — 【云海天穹 · 黄金环岛】360° 同心环形大道动态车流与闪送骑士轨道系统
 *
 * 所有出租车、私家车、单车与云海闪送电驴骑手均沿 4 条同心环形大道极坐标顺/逆时针双车道平滑巡航，
 * 100% 贴合圆形海岛环形沥青路网，绝不驶入沙滩或外海！
 */

import { drawPixelWheel } from './VehicleRenderer25D.08f52b7d.js';
import { createCitizenRig } from './CitizenRigFactory.8d2b3d80.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_COASTAL_PROMENADE,
  R_RING_ROAD_OUTER,
  R_RING_ROAD_MID,
  R_RING_ROAD_INNER,
} from '../data/circularIslandGeography.ed83dbb1.js';

function snap2(v) {
  return Math.round(v / 2) * 2;
}

const DELIVERY_QUIPS = ['黄金环岛加急单!', '万层金库百亿单!', '云海单王绕岛冲!', '生煎趁热送!', '别碰我保温箱!'];

export class LivingWorldSystem {
  constructor(worldW = 7680, worldH = 7680) {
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

    this._spawnCircularIslandTraffic();
  }

  _spawnCircularIslandTraffic() {
    // 12 Cars & Taxis orbiting the 4 Concentric Ring Boulevards (CW outer lane, CCW inner lane!)
    const ringCarSpecs = [
      { r: R_COASTAL_PROMENADE + 28, dir: 1, speed: 148, angle: 0.25, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
      { r: R_COASTAL_PROMENADE + 28, dir: 1, speed: 152, angle: 2.35, body: '#14B8A6', roof: '#CCFBF1', isTaxi: true },
      { r: R_COASTAL_PROMENADE - 28, dir: -1, speed: 146, angle: 4.10, body: '#E2E8F0', roof: '#FFFFFF', isTaxi: false },
      { r: R_COASTAL_PROMENADE - 28, dir: -1, speed: 150, angle: 1.15, body: '#DC2626', roof: '#FCA5A5', isTaxi: false },

      { r: R_RING_ROAD_OUTER + 28, dir: 1, speed: 156, angle: 0.85, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
      { r: R_RING_ROAD_OUTER + 28, dir: 1, speed: 158, angle: 3.95, body: '#1E293B', roof: '#475569', isTaxi: false },
      { r: R_RING_ROAD_OUTER - 28, dir: -1, speed: 152, angle: 2.15, body: '#3B82F6', roof: '#93C5FD', isTaxi: false },
      { r: R_RING_ROAD_OUTER - 28, dir: -1, speed: 154, angle: 5.25, body: '#14B8A6', roof: '#CCFBF1', isTaxi: true },

      { r: R_RING_ROAD_MID + 26, dir: 1, speed: 150, angle: 1.55, body: '#0F172A', roof: '#334155', isTaxi: false },
      { r: R_RING_ROAD_MID - 26, dir: -1, speed: 152, angle: 4.65, body: '#FACC15', roof: '#FEF08A', isTaxi: true },

      { r: R_RING_ROAD_INNER + 24, dir: 1, speed: 144, angle: 0.45, body: '#FACC15', roof: '#FEF08A', isTaxi: true },
      { r: R_RING_ROAD_INNER - 24, dir: -1, speed: 146, angle: 3.55, body: '#0F172A', roof: '#334155', isTaxi: false },
    ];

    ringCarSpecs.forEach((cfg, i) => {
      const x = ISLAND_CENTER_X + Math.cos(cfg.angle) * cfg.r;
      const y = ISLAND_CENTER_Y + Math.sin(cfg.angle) * cfg.r;
      const tx = -Math.sin(cfg.angle) * cfg.dir;
      const ty = Math.cos(cfg.angle) * cfg.dir;
      this.traffic.push({
        id: `tcar_${i}`,
        kind: 'traffic_car',
        circular: true,
        orbitRadius: cfg.r,
        orbitAngle: cfg.angle,
        dir: cfg.dir,
        x,
        y,
        vx: tx * cfg.speed,
        vy: ty * cfg.speed,
        yaw: Math.atan2(ty, tx),
        speed: cfg.speed,
        baseSpeed: cfg.speed,
        body: cfg.body,
        roof: cfg.roof,
        isTaxi: cfg.isTaxi,
        halfLen: 54,
        halfWid: 26,
        skidVx: 0,
        skidVy: 0,
        hitTimer: 0,
      });
    });

    // 6 Coastal Cyclists orbiting the Outer Promenade Bike Strip
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const orbitR = dir > 0 ? (R_COASTAL_PROMENADE + 52) : (R_RING_ROAD_OUTER + 52);
      const angle = (i / 6) * Math.PI * 2 + 0.4;
      const spd = 88 + (i % 3) * 10;
      const citizen = createCitizenRig(i + 41, { sceneId: this.sceneId, role: 'cyclist' });
      citizen.rig.setMountedMode?.('scooter_upright');
      const tx = -Math.sin(angle) * dir;
      const ty = Math.cos(angle) * dir;
      this.traffic.push({
        id: `bike_${i}`,
        kind: 'cyclist',
        circular: true,
        orbitRadius: orbitR,
        orbitAngle: angle,
        dir,
        x: ISLAND_CENTER_X + Math.cos(angle) * orbitR,
        y: ISLAND_CENTER_Y + Math.sin(angle) * orbitR,
        vx: tx * spd,
        vy: ty * spd,
        yaw: Math.atan2(ty, tx),
        speed: spd,
        baseSpeed: spd,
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

    // 8 Yunhai Flash-Delivery Riders on 3D E-Scooters orbiting Outer & Mid Ring Roads
    for (let i = 0; i < 8; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const orbitR = i < 4 ? (R_RING_ROAD_OUTER - 48 * dir) : (R_RING_ROAD_MID + 46 * dir);
      const angle = (i / 8) * Math.PI * 2 + 0.18;
      const spd = 158 + (i % 3) * 14;
      const uniform = i % 2 === 0 ? '#FACC15' : '#38BDF8';
      const citizen = createCitizenRig(i + 73, { sceneId: this.sceneId, role: 'delivery_rider', uniformColor: uniform });
      citizen.rig.setMountedMode?.('scooter_upright');
      const tx = -Math.sin(angle) * dir;
      const ty = Math.cos(angle) * dir;
      this.traffic.push({
        id: `rider_${i}`,
        kind: 'delivery_rider',
        circular: true,
        orbitRadius: orbitR,
        orbitAngle: angle,
        dir,
        x: ISLAND_CENTER_X + Math.cos(angle) * orbitR,
        y: ISLAND_CENTER_Y + Math.sin(angle) * orbitR,
        vx: tx * spd,
        vy: ty * spd,
        yaw: Math.atan2(ty, tx),
        speed: spd,
        baseSpeed: spd,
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

      const tx = -Math.sin(v.orbitAngle) * v.dir;
      const ty = Math.cos(v.orbitAngle) * v.dir;
      let spdMult = 1.0;

      if (player) {
        const pdx = player.x - v.x;
        const pdy = player.y - v.y;
        const ahead = pdx * tx + pdy * ty;
        const lat = Math.abs(-pdx * ty + pdy * tx);
        if (ahead > 12 && ahead < 175 && lat < (v.halfWid || 24) + 28) {
          spdMult = ahead < 80 ? 0.0 : 0.20;
        }
      }

      const omega = (v.baseSpeed * spdMult * v.dir) / Math.max(300, v.orbitRadius);
      v.orbitAngle = (v.orbitAngle + omega * dt) % (Math.PI * 2);

      const targetX = ISLAND_CENTER_X + Math.cos(v.orbitAngle) * v.orbitRadius;
      const targetY = ISLAND_CENTER_Y + Math.sin(v.orbitAngle) * v.orbitRadius;
      v.x = targetX + v.skidVx * 0.08;
      v.y = targetY + v.skidVy * 0.08;

      const ntx = -Math.sin(v.orbitAngle) * v.dir;
      const nty = Math.cos(v.orbitAngle) * v.dir;
      v.vx = ntx * v.baseSpeed * spdMult;
      v.vy = nty * v.baseSpeed * spdMult;
      v.yaw = Math.atan2(nty, ntx);

      const hw = v.halfLen || 44;
      const hh = v.halfWid || 24;
      const resolveActorVsVehicle = (actor) => {
        if (!actor || (actor.hp !== undefined && actor.hp <= 0)) return;
        if ((actor.canFlyOverWater || actor.isCloudSurfing) && (actor.zLiftPx || 0) > 20) return;
        const ar = actor.radius || 14;
        const dx = actor.x - v.x;
        const dy = actor.y - v.y;
        const distSq = dx * dx + dy * dy;
        const minR = Math.max(hw, hh) * 0.65 + ar;
        if (distSq < minR * minR && distSq > 1e-3) {
          const d = Math.sqrt(distSq);
          const push = minR - d;
          actor.x += (dx / d) * push;
          actor.y += (dy / d) * push;
        }
      };
      resolveActorVsVehicle(player);
      for (let ei = 0; ei < enemies.length; ei++) {
        resolveActorVsVehicle(enemies[ei]);
      }

      v.skidVx *= Math.pow(0.05, dt);
      v.skidVy *= Math.pow(0.05, dt);

      if (v.rig) {
        v.rig.update(dt, {
          vx: v.vx,
          vy: v.vy,
          facing: v.vx >= 0 ? 1 : -1,
          windX: -v.vx * 0.12,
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
