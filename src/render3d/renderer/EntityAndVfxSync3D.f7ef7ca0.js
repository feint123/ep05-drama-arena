/**
 * EntityAndVfxSync3D — 主角/敌人/坐骑/交通载具与 16px/m 3D 像素战斗特效帧同步器
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  PX_PER_UNIT,
  to3DX,
  to3DZ,
} from '../HD2DWorldBuilder3D.1f144b9b.js';
import { getAlphaCutoutDepthMaterial } from '../PixelArtMaterial3D.18ff8549.js';
import { getElevationPxAt } from '../MountainPeaks3D.b1438b47.js';
import { buildMount3DGroup, animateMount3DGroup } from '../../game/MountSystem.76630a6d.js';
import * as MountBeastRigModule from '../../render/ProceduralPixelMountBeastRig.f09f883d.js';

export function syncPlayerAndEnemies(engine, elapsed, inPocketInterior = false) {
  const bp = engine.scene?.activeBlueprint;
  const p = engine.player;
  const pElevM = (p.elevationPx ?? getElevationPxAt(bp, p.x, p.y)) / PX_PER_UNIT;
  const pLiftM = Math.round(((p.zLiftPx || 0) / PX_PER_UNIT) * 16) / 16;
  const inVictoryCinema = engine.finaleDirector?.mode === 'boss_victory';
  const isFever = p.rage >= 100 || p.ultActiveTimer > 0 || Boolean(engine.choiceDirector?.isActive?.()) || inVictoryCinema;

  if (p.activeMount && !inPocketInterior) {
    const mEntry = this.billboards.acquire('player_mounted', 2.96, 2.96, true, 176);
    const pSpd = Math.hypot(p.vx || 0, p.vy || 0);
    const sprinting = Boolean(p.mountSprinting) || pSpd > 375;
    mEntry.group.position.set(to3DX(p.x), pElevM, to3DZ(p.y) + 0.16);
    // Strict 1:1 unrotated, unstretched square pixel grid (zero 2D skeletal tilt or mixel squash!)
    mEntry.mesh.scale.set(2.96, 2.96, 1);
    mEntry.mesh.position.y = 2.96 * 0.42 + pLiftM * 0.5;
    mEntry.mesh.rotation.z = 0;
    mEntry.shadow.scale.set(1.04, 1, 0.62);
    MountBeastRigModule.renderMountedCompositeToCanvas(mEntry.ctx, 176, p.activeMount.id, p.rig, {
      vx: p.vx || 0,
      vy: p.vy || 0,
      facingAngle: p.mountFacingYaw ?? ((p.facing || 1) < 0 ? Math.PI : 0),
      time: elapsed,
      sprinting,
      hitFlash: p.hitFlash > 0,
      isFever,
    });
    mEntry.tex.needsUpdate = true;
    mEntry.hasDrawn = true;
  } else {
    this._drawBillboard('player', p.x, p.y, 2.05, 2.05, (ctx, cx, cy) => {
      p.rig?.render(ctx, cx, cy, {
        facing: p.facing,
        hitFlash: p.hitFlash > 0,
        isFever,
      });
      if (engine.episode?.weaponKit === 'cultivation_sword') {
        for (let s = 0; s < 2; s++) {
          const a = elapsed * 3.8 + s * Math.PI;
          const sx = Math.round(cx + Math.cos(a) * 32);
          const sy = Math.round(cy - 20 + Math.sin(a) * 12);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(a + 1.57);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(-2, -10, 4, 16);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-1, -10, 2, 12);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-4, 4, 8, 2);
          ctx.restore();
        }
      }
    }, { elevM: pElevM, zLiftM: pLiftM, mode: 'live', forceRedraw: true, castShadow: true });
    const uEntry = this.billboards.entries.get('player');
    if (uEntry) {
      uEntry.mesh.scale.set(2.05, 2.05, 1);
      uEntry.mesh.rotation.z = 0;
    }
  }

  if (inPocketInterior) return;
  const cutActor = engine.director?.isActive?.() ? engine.director.cutsceneActor : null;
  if (cutActor?.rig) {
    const cElevM = (cutActor.elevationPx ?? getElevationPxAt(bp, cutActor.x, cutActor.y)) / PX_PER_UNIT;
    const cSz = cutActor.isBoss ? 2.75 : 2.25;
    this._drawBillboard('cutscene_partner_3d', cutActor.x, cutActor.y, cSz, cSz, (ctx, cx, cy) => {
      cutActor.rig.render(ctx, cx, cy, {
        facing: cutActor.facing || -1,
        hitFlash: false,
        isFever: cutActor.isBoss,
      });
    }, { elevM: cElevM, mode: 'live', forceRedraw: true, castShadow: true });
  }

  // Keep dying Boss rendered in slow-mo stagger during Boss Victory Execution Cinema until supernova shatter!
  const dyingBoss = engine.finaleDirector?.dyingBoss;
  if (dyingBoss && !dyingBoss.shattered && dyingBoss.rig) {
    const bElevM = (dyingBoss.elevationPx ?? getElevationPxAt(bp, dyingBoss.x, dyingBoss.y)) / PX_PER_UNIT;
    const jitterX = Math.sin(engine.finaleDirector.elapsed * 55) * 4.5;
    this._drawBillboard('dying_boss_cinema', dyingBoss.x + jitterX, dyingBoss.y, 2.95, 2.95, (ctx, cx, cy) => {
      dyingBoss.rig.render(ctx, cx, cy, {
        facing: dyingBoss.facing || -1,
        hitFlash: dyingBoss.hitFlash > 0,
        isFever: true,
      });
    }, { elevM: bElevM, mode: 'live', forceRedraw: true, castShadow: true });
  }

  for (const e of engine.enemies) {
    if (e.hp <= 0) continue;
    const eElevM = (e.elevationPx ?? getElevationPxAt(bp, e.x, e.y)) / PX_PER_UNIT;
    const sz = e.isBoss ? 2.85 : e.isElite ? 2.35 : 1.95;
    this._drawBillboard(`enemy_${e.id}`, e.x, e.y, sz, sz, (ctx, cx, cy) => {
      e.rig?.render(ctx, cx, cy, {
        facing: e.facing,
        hitFlash: e.hitFlash > 0 || ((e.staggerTimer || 0) > 0 && Math.floor(elapsed * 12) % 2 === 0),
        isFever: e.isBoss && e.bossPhase >= 3,
      });
    }, { elevM: eElevM, mode: e.isBoss ? 'live' : 'stepped', forceRedraw: e.hitFlash > 0, castShadow: true });
  }
}


export function syncMounts3D(engine, elapsed) {
  const steppedT = Math.floor(elapsed * 10.0) / 10.0;

  const activeWorldMountIds = new Set();
  for (const wm of (engine.worldMounts || [])) {
    activeWorldMountIds.add(wm.id);
    let mesh = this.worldMountMeshes.get(wm.id);
    if (!mesh) {
      mesh = buildMount3DGroup(wm.kind);
      this.mountGroup.add(mesh);
      this.worldMountMeshes.set(wm.id, mesh);
    }
    const vis = this._isVisibleInFrustum(wm.x, wm.y);
    mesh.visible = vis;
    if (!vis) continue;
    mesh.position.set(to3DX(wm.x), (wm.z || 0) / PX_PER_UNIT, to3DZ(wm.y) + 0.14);
    const yaw = wm.yaw ?? (wm.facing < 0 ? Math.PI - 0.35 : 0.35);
    animateMount3DGroup(mesh, { vx: 0, vy: 0, yaw, phase: (wm.x * 0.01) % 6.28 }, steppedT);
  }
  for (const [id, m] of this.worldMountMeshes.entries()) {
    if (!activeWorldMountIds.has(id)) m.visible = false;
  }

  // Active player mount is composited onto `player_mounted` 176x176 2-layer pixel billboard with zero Z-fighting!
  if (this.activePlayerMountMesh) {
    this.activePlayerMountMesh.visible = false;
  }
}


export function syncTrafficAndRiders3D(engine, elapsed) {
  const lw = engine.scene?.livingWorld;
  if (!lw) return;
  const steppedT = Math.floor(elapsed * 10.0) / 10.0;

  const activeIds = new Set();
  for (const v of lw.traffic) {
    const vis = this._isVisibleInFrustum(v.x, v.y);
    const vx = v.axis === 'v' ? 0 : (v.dir * v.baseSpeed);
    const vy = v.axis === 'v' ? (v.dir * v.baseSpeed) : 0;
    const yaw = v.axis === 'v'
      ? (v.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5)
      : (v.dir < 0 ? Math.PI : 0);

    if (v.kind === 'traffic_car') {
      activeIds.add(v.id);
      let vm = this.trafficVehicleMeshes.get(v.id);
      if (!vm) {
        const mountId = v.isTaxi ? 'urban_taxi' : 'urban_sedan';
        vm = MountBeastRigModule.buildPixelMountOrBeastGroup(THREE, mountId, {
          scale: 1.0,
          initialYaw: yaw,
          customColors: v.isTaxi
            ? { primary: v.body || '#FACC15', secondary: '#B45309', accent: '#38BDF8', trim: '#FEF08A', isTaxi: true }
            : { primary: v.body || '#1E293B', secondary: v.roof || '#475569', accent: '#38BDF8', trim: '#E2E8F0', isTaxi: false },
        });
        if (vm.userData?.billboard && vm.userData?.mat?.map) {
          vm.userData.billboard.customDepthMaterial = getAlphaCutoutDepthMaterial(vm.userData.mat.map, 0.3);
        }
        this.trafficGroup.add(vm);
        this.trafficVehicleMeshes.set(v.id, vm);
      }
      vm.visible = vis;
      if (!vis) continue;

      const shk = v.hitTimer > 0 ? Math.round(Math.sin(elapsed * 45) * 2) * 0.0625 : 0;
      vm.position.set(to3DX(v.x) + shk, 0, to3DZ(v.y) + 0.12);
      MountBeastRigModule.animatePixelMountOrBeastGroup(vm, steppedT + (v.x * 0.005), {
        moving: true,
        speed: v.baseSpeed || 130,
        vx,
        vy,
        yaw,
      });
      if (vm.userData?.billboard && vm.userData?.mat?.map) {
        vm.userData.billboard.customDepthMaterial = getAlphaCutoutDepthMaterial(vm.userData.mat.map, 0.3);
      }
      continue;
    }

    // Delivery scooter riders & urban cyclists: unified 8-way 2-layer pixel composite (underlay + citizen rig + overlay)!
    if (!vis) continue;
    const isDelivery = v.kind === 'delivery_rider';
    const mountSpec = isDelivery
      ? {
          id: 'flash_scooter',
          colors: {
            primary: v.color || '#FACC15',
            secondary: v.color === '#38BDF8' ? '#0284C7' : '#D97706',
            accent: '#38BDF8',
            trim: '#1E293B',
          },
        }
      : {
          id: 'urban_bicycle',
          colors: {
            primary: v.bikeCol || '#38BDF8',
            secondary: '#1E293B',
            accent: '#FACC15',
            trim: '#CBD5E1',
          },
        };
    const bKey = `traffic_composite_${v.id}`;
    const rEntry = this.billboards.acquire(bKey, 2.72, 2.72, true, 176);
    const shkX = v.hitTimer > 0 ? Math.round(Math.sin(elapsed * 45) * 2) * 0.0625 : 0;
    rEntry.group.position.set(to3DX(v.x) + shkX, 0, to3DZ(v.y) + 0.12);
    rEntry.mesh.scale.set(2.72, 2.72, 1);
    rEntry.mesh.position.y = 2.72 * 0.42;
    rEntry.mesh.rotation.z = 0;
    rEntry.shadow.scale.set(0.86, 1, 0.52);

    const stepBucket = Math.floor((elapsed + (v.phase || 0)) * 10);
    if (rEntry.lastStepBucket !== stepBucket || v.hitTimer > 0) {
      rEntry.lastStepBucket = stepBucket;
      MountBeastRigModule.renderMountedCompositeToCanvas(rEntry.ctx, 176, mountSpec, v.rig, {
        vx,
        vy,
        facingAngle: yaw,
        time: steppedT + (v.phase || 0),
        sprinting: false,
        hitFlash: v.hitTimer > 0.45,
        isFever: false,
      });
      rEntry.tex.needsUpdate = true;
      rEntry.hasDrawn = true;
    }
  }

  for (const [id, m] of this.trafficVehicleMeshes.entries()) {
    if (!activeIds.has(id)) m.visible = false;
  }
}


export function syncVfx3D(engine, elapsed = 0) {
  this.vfxPool.beginFrame();
  const stepT = Math.floor(elapsed * 12.0) / 12.0;
  const bp = engine.scene?.activeBlueprint;

  // 0. Bullet-Time Choice Director Live 3D Hero Aura Star-Compass (X-Z circular scale!)
  const choiceAura = engine.choiceDirector?.getAuraLight?.();
  if (choiceAura && engine.player) {
    const hx = to3DX(engine.player.x);
    const hz = to3DZ(engine.player.y);
    const hy = ((engine.player.elevationPx ?? getElevationPxAt(bp, engine.player.x, engine.player.y)) / PX_PER_UNIT) + 0.05;
    const rune = this.vfxPool.spawnPixelFlat('sword_rune', Math.floor(elapsed * 6) % 3, choiceAura.color, 0.88, true);
    rune.position.set(hx, hy, hz);
    rune.rotation.y = elapsed * 0.85;
    const sc = 3.8 + Math.sin(elapsed * 4.5) * 0.22;
    rune.scale.set(sc, 1, sc);
  }

  // 1. Stepped Pixel Boss Hazard Reticles — true 3D ground circles (scale X & Z equally!)
  for (const hz of engine.bossHazards) {
    const r = hz.radius / PX_PER_UNIT;
    const hx = to3DX(hz.x);
    const hzZ = to3DZ(hz.y);
    const glow = this.vfxPool.spawnPixelFlat('glow', 0, '#F43F5E', 0.32, true);
    glow.position.set(hx, 0.04, hzZ);
    glow.scale.set(r * 2.1, 1, r * 2.1);

    const ret = this.vfxPool.spawnPixelFlat('pixel_reticle', Math.floor(stepT * 8) % 2, '#F43F5E', 0.92, true);
    ret.position.set(hx, 0.07, hzZ);
    ret.rotation.y = stepT * 0.9;
    ret.scale.set(r * 2.15, 1, r * 2.15);

    for (let k = 0; k < 8; k++) {
      const a = stepT * 1.8 + (k * Math.PI * 2) / 8;
      const tick = this.vfxPool.spawnSolid('box', k % 2 === 0 ? '#FFFFFF' : '#FB7185', 0.9, false);
      tick.position.set(hx + Math.cos(a) * r, 0.14 + (k % 2) * 0.08, hzZ + Math.sin(a) * r);
      tick.scale.set(0.16, 0.16, 0.16);
    }
  }

  // 2. Authentic 16px/m Frame-by-Frame Pixel-Art Weapon Slashes, Seals, Shockwaves & Thunder!
  for (const fx of engine.effects) {
    const ratio = Math.max(0.05, Math.min(1, (fx.life || 0.1) / Math.max(0.01, fx.maxLife || 0.3)));
    const progress = 1.0 - ratio;
    const col = fx.color || '#FB923C';
    const fxX = to3DX(fx.x);
    const fxZ = to3DZ(fx.y);
    const baseY = ((fx.zPx || 0) / PX_PER_UNIT);

    if (fx.kind === 'crescent_slash') {
      const r = (fx.radius || 96) / PX_PER_UNIT;
      const yaw = fx.angle || 0;
      const style = fx.slashStyle || 'slash_arc';

      const pool = this.vfxPool.spawnPixelFlat('glow', 0, col, ratio * 0.22, true);
      pool.position.set(fxX, baseY + 0.05, fxZ);
      pool.scale.set(r * 1.85, 1, r * 1.85);

      const seqName = (style === 'heavy_cleave' || style === 'flame_cone') ? style : 'slash_arc';
      const frameCount = seqName === 'flame_cone' ? 3 : 4;
      const fIdx = Math.min(frameCount - 1, Math.floor(progress * frameCount));

      const outerArc = this.vfxPool.spawnPixelFlat(seqName, fIdx, col, Math.min(1, ratio * 1.25), false);
      outerArc.position.set(fxX, baseY + 0.82, fxZ);
      outerArc.rotation.y = -yaw;
      const arcSpanScale = r * 2.15;
      // Scale X AND Z (flipping Z when `fx.flip` is true so forehand/backhand sweeps mirror cleanly in 3D!)
      outerArc.scale.set(arcSpanScale, 1, fx.flip ? -arcSpanScale : arcSpanScale);

      if (style === 'palm_seal' || style === 'red_cross' || style === 'sword_rune') {
        const ef = Math.min(2, Math.floor(progress * 3));
        const stamp = this.vfxPool.spawnPixelFlat(style, ef, col, Math.min(1, ratio * 1.15), false);
        stamp.position.set(
          fxX + Math.cos(yaw) * r * 0.55,
          baseY + 0.89,
          fxZ + Math.sin(yaw) * r * 0.55
        );
        stamp.rotation.y = -yaw;
        const ss = r * (1.2 + progress * 0.35);
        stamp.scale.set(ss, 1, ss);
      }

      for (let d = 0; d < 5; d++) {
        const a = yaw - 0.95 + (d / 4) * 1.9;
        const radOff = r * (0.85 + progress * 0.42);
        const spark = this.vfxPool.spawnSolid('box', d % 2 === 0 ? '#FFFBEB' : col, ratio, false);
        spark.position.set(
          Math.round((fxX + Math.cos(a) * radOff) * 16) / 16,
          baseY + 0.72 + ((d % 2) * 0.14),
          Math.round((fxZ + Math.sin(a) * radOff) * 16) / 16
        );
        spark.scale.set(0.125, 0.125, 0.125);
      }
    } else if (fx.kind === 'flame_cone' || fx.kind === 'flashlight_blast') {
      const r = Math.max(0.8, (fx.radius || 110) / PX_PER_UNIT);
      const yaw = fx.angle || 0;
      const fIdx = Math.min(2, Math.floor(progress * 3));
      const cone = this.vfxPool.spawnPixelFlat('flame_cone', fIdx, col, Math.min(1, ratio * 1.2), fx.kind === 'flashlight_blast');
      cone.position.set(
        fxX + Math.cos(yaw) * r * 0.38,
        baseY + 0.86,
        fxZ + Math.sin(yaw) * r * 0.38
      );
      cone.rotation.y = -yaw;
      cone.scale.set(r * 1.55, 1, r * (fx.kind === 'flashlight_blast' ? 0.95 : 1.35));
    } else if (fx.kind === 'palm_stamp' || fx.kind === 'red_cross' || fx.kind === 'sword_rune') {
      const seq = fx.kind === 'palm_stamp' ? 'palm_seal' : fx.kind;
      const szM = Math.max(1.1, ((fx.size || fx.radius || 76) / PX_PER_UNIT) * (1.35 + progress * 0.25));
      const fIdx = Math.min(2, Math.floor(progress * 3));
      const stamp = this.vfxPool.spawnPixelFlat(seq, fIdx, col, Math.min(1, ratio * 1.25), fx.kind === 'sword_rune');
      stamp.position.set(fxX, baseY + (fx.kind === 'sword_rune' ? 0.10 : 0.88), fxZ);
      stamp.rotation.y = fx.kind === 'sword_rune' ? stepT * 1.4 : -(fx.angle || 0);
      stamp.scale.set(szM, 1, szM);
    } else if (fx.kind === 'shockwave' || fx.kind === 'gold_boom') {
      const r = Math.max(0.4, ((fx.radius || 110) * (1.08 - ratio * 0.55)) / PX_PER_UNIT);
      const fIdx = Math.min(3, Math.floor(progress * 4));

      const pool = this.vfxPool.spawnPixelFlat('glow', 0, col, ratio * 0.24, true);
      pool.position.set(fxX, baseY + 0.05, fxZ);
      pool.scale.set(r * 1.95, 1, r * 1.95);

      const ring = this.vfxPool.spawnPixelFlat('shockwave_ring', fIdx, col, Math.min(1, ratio * 1.25), false);
      ring.position.set(fxX, baseY + 0.14, fxZ);
      ring.scale.set(r * 2.05, 1, r * 2.05);

      if (fx.kind === 'gold_boom' && fIdx <= 2) {
        const seal = this.vfxPool.spawnPixelFlat('sword_rune', Math.min(2, fIdx), col, ratio, false);
        seal.position.set(fxX, baseY + 0.18, fxZ);
        seal.rotation.y = stepT * 1.5;
        seal.scale.set(r * 1.5, 1, r * 1.5);
      }

      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI * 2) / 8;
        const radK = r * (0.94 + (k % 2) * 0.12);
        const hop = Math.abs(Math.sin(progress * Math.PI + k)) * 0.55;
        const ember = this.vfxPool.spawnSolid('box', k % 2 === 0 ? '#FFFBEB' : col, ratio, false);
        ember.position.set(
          Math.round((fxX + Math.cos(a) * radK) * 16) / 16,
          baseY + 0.18 + hop,
          Math.round((fxZ + Math.sin(a) * radK) * 16) / 16
        );
        ember.scale.set(0.14, 0.14, 0.14);
      }
    } else if (fx.kind === 'lightning') {
      const fIdx = Math.floor(elapsed * 24 + fx.x) % 3;
      const pool = this.vfxPool.spawnPixelFlat('glow', 0, col, ratio * 0.34, true);
      pool.position.set(fxX, baseY + 0.06, fxZ);
      pool.scale.set(3.6, 1, 3.6);

      const impactRing = this.vfxPool.spawnPixelFlat('shockwave_ring', Math.min(3, Math.floor(progress * 4)), col, Math.min(1, ratio * 1.25), false);
      impactRing.position.set(fxX, baseY + 0.12, fxZ);
      impactRing.scale.set(2.8, 1, 2.8);

      const bolt = this.vfxPool.spawnPixelBillboard('lightning_bolt', fIdx, col, Math.min(1, ratio * 1.25), false);
      bolt.position.set(fxX, baseY + 4.1, fxZ);
      bolt.scale.set(1.75, 8.4, 1);
    } else if (fx.kind === 'hit_spark') {
      const fIdx = Math.min(3, Math.floor(progress * 4));
      const sc = ((fx.size || 28) / 28) * (1.25 + progress * 0.4);
      const spark = this.vfxPool.spawnPixelBillboard('hit_spark', fIdx, col, Math.min(1, ratio * 1.25), false);
      spark.position.set(fxX, baseY + 0.92, fxZ);
      spark.scale.set(sc, sc, 1);
    }
  }

  // 3. Authentic Pixel-Art Player Projectiles (Sword Crescents, Flying Swords, Vermilion Talismans, Black Cards & Bullets!)
  for (const pr of engine.projectiles) {
    const px = to3DX(pr.x);
    const pz = to3DZ(pr.y);
    const ang = pr.angle || Math.atan2(pr.vy || 0, pr.vx || 1);
    const col = pr.color || '#FACC15';

    if (pr.kind === 'sword_crescent') {
      const wave = this.vfxPool.spawnPixelFlat('slash_arc', 1, col, 0.96, false);
      wave.position.set(px, 0.88, pz);
      wave.rotation.y = -ang;
      wave.scale.set(2.35, 1, 2.35);
    } else if (pr.kind === 'flying_sword') {
      const sw = this.vfxPool.spawnPixelFlat('proj_flying_sword', 0, '#FFFFFF', 1.0, false);
      sw.position.set(px, 0.92, pz);
      sw.rotation.y = -ang;
      sw.scale.set(2.1, 1, 1.05);
    } else if (pr.kind === 'talisman') {
      const tl = this.vfxPool.spawnPixelFlat('proj_talisman', 0, '#FFFFFF', 1.0, false);
      tl.position.set(px, 0.92, pz);
      tl.rotation.y = -ang + stepT * 6.0;
      tl.scale.set(1.35, 1, 1.0);
    } else if (pr.kind === 'black_card') {
      const bc = this.vfxPool.spawnPixelFlat('proj_black_card', 0, '#FFFFFF', 1.0, false);
      bc.position.set(px, 0.92, pz);
      bc.rotation.y = stepT * 9.0;
      bc.scale.set(1.25, 1, 0.92);
    } else {
      const m = this.vfxPool.spawnSolid('box', '#FFFBEB', 1.0, true);
      m.position.set(px, 0.88, pz);
      m.scale.set(0.62, 0.16, 0.22);
      m.rotation.y = -ang;
    }

    const gPool = this.vfxPool.spawnPixelFlat('glow', 0, col, 0.36, true);
    gPool.position.set(px, 0.06, pz);
    gPool.scale.set(2.1, 1, 2.1);

    for (let t = 1; t <= 2; t++) {
      const tr = this.vfxPool.spawnSolid('box', t === 1 ? '#FFFBEB' : col, 0.82 - t * 0.22, true);
      tr.position.set(
        Math.round((px - Math.cos(ang) * t * 0.42) * 16) / 16,
        0.88,
        Math.round((pz - Math.sin(ang) * t * 0.42) * 16) / 16
      );
      const sz = 0.16 - t * 0.03;
      tr.scale.set(sz, sz, sz);
    }
  }

  for (const b of engine.enemyProjectiles) {
    const bx = to3DX(b.x);
    const bz = to3DZ(b.y);
    const col = b.color || '#F43F5E';
    const orb = this.vfxPool.spawnSolid('oct', col, 1.0, true);
    orb.position.set(bx, 0.82, bz);
    orb.rotation.y = stepT * 5.0;
    orb.scale.set(0.38, 0.38, 0.38);
  }

  for (const db of engine.propDebris) {
    const c = this.vfxPool.spawnSolid('box', db.color || '#FACC15', 1.0, false);
    c.position.set(to3DX(db.x), Math.max(0.12, (db.z || 0) / PX_PER_UNIT), to3DZ(db.y));
    c.rotation.set(stepT * 6, stepT * 4, 0);
    c.scale.set(0.18, 0.18, 0.18);
  }
  for (const pt of engine.particles) {
    const p = this.vfxPool.spawnSolid('box', pt.color || '#FFFFFF', 0.9, true);
    p.position.set(to3DX(pt.x), 0.68, to3DZ(pt.y));
    p.scale.set(0.125, 0.125, 0.125);
  }

  // 6. 3D Glowing Weapon Loot Drops (Pixel Star Halo + Rarity Pillar + 3D Weapon)
  for (const wd of (engine.weaponDrops || [])) {
    if (!this._isVisibleInFrustum(wd.x, wd.y)) continue;
    const wx = to3DX(wd.x);
    const wz = to3DZ(wd.y);
    const wy = ((wd.z || 0) / PX_PER_UNIT) + 0.36 + Math.sin(stepT * 3.4 + wd.x) * 0.12;
    const col = wd.spec?.color || '#FACC15';

    const halo = this.vfxPool.spawnPixelFlat('shockwave_ring', 1, col, 0.88, true);
    halo.position.set(wx, ((wd.floorZ || 0) / PX_PER_UNIT) + 0.06, wz);
    halo.rotation.y = stepT * 1.4;
    halo.scale.set(1.55, 1, 1.55);

    const beam = this.vfxPool.spawnSolid('cyl', col, 0.30, true);
    beam.position.set(wx, ((wd.floorZ || 0) / PX_PER_UNIT) + 2.1, wz);
    beam.scale.set(0.52, 0.38, 0.52);

    const isGun = wd.spec?.mode === 'rapid_gun' || wd.spec?.mode === 'gatling' || wd.spec?.mode === 'launcher';
    const body = this.vfxPool.spawnSolid('box', col, 1.0, false);
    body.position.set(wx, wy, wz);
    body.rotation.y = wd.spin;
    body.rotation.z = isGun ? 0.15 : 0.62;
    body.scale.set(isGun ? 0.84 : 1.15, isGun ? 0.32 : 0.16, isGun ? 0.22 : 0.12);

    const core = this.vfxPool.spawnSolid('box', '#FFFFFF', 1.0, true);
    core.position.set(wx, wy + 0.05, wz);
    core.rotation.y = wd.spin;
    core.rotation.z = isGun ? 0.15 : 0.62;
    core.scale.set(isGun ? 0.42 : 0.86, 0.11, 0.14);
  }

  // 7. 3D Parabolic Ordnances + True 3D Ground Circular Stepped Pixel Target Reticles!
  for (const ord of (engine.ordnances || [])) {
    const tx = to3DX(ord.targetX);
    const tz = to3DZ(ord.targetY);
    const ty = ((ord.endZ || 0) / PX_PER_UNIT) + 0.06;
    const rM = (ord.blastRadius || 120) / PX_PER_UNIT;
    const ringCol = ord.fromPlayer ? '#FACC15' : '#F43F5E';
    const u = Math.min(1, ord.elapsed / Math.max(0.15, ord.flightDur || 0.9));

    const outer = this.vfxPool.spawnPixelFlat('pixel_reticle', Math.floor(stepT * 10) % 2, ringCol, 0.86, true);
    outer.position.set(tx, ty, tz);
    outer.scale.set(rM * 2.1, 1, rM * 2.1);

    const inner = this.vfxPool.spawnPixelFlat('shockwave_ring', 1, '#FFFFFF', 0.90, true);
    inner.position.set(tx, ty + 0.02, tz);
    const sInner = Math.max(0.35, rM * 2.0 * (1 - u * 0.82));
    inner.scale.set(sInner, 1, sInner);

    const ox = to3DX(ord.x);
    const oz = to3DZ(ord.y);
    const oy = Math.max(0.18, (ord.z || 12) / PX_PER_UNIT);
    const blinkWhite = ord.bounced && (Math.floor(elapsed * 22) % 2 === 0);
    const shellCol = blinkWhite ? '#FFFFFF' : (ord.spec?.fireColor || '#F97316');

    if (ord.spec?.meshStyle === 'crt_tv') {
      const tv = this.vfxPool.spawnSolid('box', '#1E293B', 1.0, false);
      tv.position.set(ox, oy, oz);
      tv.rotation.set(ord.spin * 0.6, ord.spin, 0.3);
      tv.scale.set(0.50, 0.42, 0.42);
      const scr = this.vfxPool.spawnSolid('box', blinkWhite ? '#F43F5E' : '#22D3EE', 1.0, true);
      scr.position.set(ox, oy + 0.02, oz + 0.05);
      scr.rotation.set(ord.spin * 0.6, ord.spin, 0.3);
      scr.scale.set(0.36, 0.28, 0.38);
    } else if (ord.spec?.meshStyle === 'pill_orb') {
      const pill = this.vfxPool.spawnSolid('oct', shellCol, 1.0, true);
      pill.position.set(ox, oy, oz);
      pill.rotation.set(ord.spin, ord.spin * 1.3, 0);
      pill.scale.set(0.50, 0.50, 0.50);
    } else {
      const casing = this.vfxPool.spawnSolid('box', '#3F6212', 1.0, false);
      casing.position.set(ox, oy, oz);
      casing.rotation.set(ord.spin, ord.spin * 0.8, 0.4);
      casing.scale.set(0.42, 0.26, 0.26);
      const warhead = this.vfxPool.spawnSolid('oct', shellCol, 1.0, true);
      warhead.position.set(ox, oy + 0.04, oz);
      warhead.scale.set(0.34, 0.34, 0.34);
    }
  }

  // 8. Authentic Metal-Slug Style 5-Frame Dithered Pixel Fireball Explosions + 3D Voxel Shrapnel!
  for (const ex of (engine.explosions3D || [])) {
    const pFrac = Math.min(1, ex.age / Math.max(0.1, ex.maxAge));
    const lifeRatio = 1 - pFrac;
    const exX = to3DX(ex.x);
    const exZ = to3DZ(ex.y);
    const exY = (ex.z || 0) / PX_PER_UNIT;
    const maxRM = (ex.radius || 120) / PX_PER_UNIT;
    const fIdx = Math.min(4, Math.floor(pFrac * 5));

    const groundWave = this.vfxPool.spawnPixelFlat('shockwave_ring', Math.min(3, fIdx), ex.fireColor || '#F97316', Math.min(1, lifeRatio * 1.2), false);
    groundWave.position.set(exX, exY + 0.12, exZ);
    const gwS = maxRM * (0.85 + pFrac * 1.25);
    groundWave.scale.set(gwS, 1, gwS);

    const mainFire = this.vfxPool.spawnPixelBillboard(
      'explosion_fireball',
      fIdx,
      '#FFFFFF',
      Math.min(1, lifeRatio * 1.3),
      false
    );
    mainFire.position.set(exX, exY + 1.05 + pFrac * 0.95, exZ);
    const mfS = maxRM * (1.1 + pFrac * 0.75);
    mainFire.scale.set(mfS, mfS, 1);

    for (const sm of ex.smokePuffs) {
      const sx = exX + sm.ox / PX_PER_UNIT;
      const sz = exZ + sm.oy / PX_PER_UNIT;
      const sy = exY + (sm.oz + ex.age * sm.riseSpd) / PX_PER_UNIT;
      const subIdx = Math.min(4, Math.max(1, fIdx + (sm.ox > 0 ? 1 : 0)));
      const puff = this.vfxPool.spawnPixelBillboard(
        'explosion_fireball',
        subIdx,
        '#FFFFFF',
        Math.min(1, lifeRatio * 1.15),
        false
      );
      puff.position.set(sx, sy, sz);
      const sc = (sm.scaleM + pFrac * 0.95) * 1.15;
      puff.scale.set(sc, sc, 1);
    }

    for (const sh of ex.shrapnel) {
      const cube = this.vfxPool.spawnSolid('box', sh.color, Math.min(1, lifeRatio * 1.3), false);
      cube.position.set(to3DX(sh.x), Math.max(0.08, sh.z / PX_PER_UNIT), to3DZ(sh.y));
      cube.rotation.set(ex.age * 11, ex.age * 8, 0);
      cube.scale.setScalar(sh.sizeM);
    }
  }

  this.vfxPool.endFrame();
}

