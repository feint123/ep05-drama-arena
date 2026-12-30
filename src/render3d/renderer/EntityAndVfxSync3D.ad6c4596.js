/**
 * EntityAndVfxSync3D — 主角/敌人/真3D坐骑/交通载具与 16px/m 紧凑锋利 3D 像素战斗特效帧同步器
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  PX_PER_UNIT,
  to3DX,
  to3DZ,
} from '../HD2DWorldBuilder3D.a2f370f5.js';
import { getElevationPxAt } from '../MountainPeaks3D.8798b606.js';
import { buildMount3DGroup, animateMount3DGroup } from '../../game/MountSystem.24876805.js';
import { buildAuspiciousCloudMesh3D } from '../world/BespokeHeroLandmarks3D.4f9d97f7.js';
import * as MountBeastRigModule from '../../render/ProceduralPixelMountBeastRig.131dc4b4.js';

const _riderSaddleVec = new THREE.Vector3();

function drawCultivationOrbitSwords(ctx, cx, cy, elapsed, count = 2) {
  for (let s = 0; s < count; s++) {
    const a = elapsed * (count > 2 ? 4.4 : 3.8) + (s * Math.PI * 2) / count;
    const rx = count > 2 ? 32 : 28;
    const sx = Math.round(cx + Math.cos(a) * rx);
    const sy = Math.round(cy - 20 + Math.sin(a) * 11);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a + 1.57);
    ctx.fillStyle = count > 2 && s % 2 === 1 ? '#5EEAD4' : '#38BDF8';
    ctx.fillRect(-2, -9, 4, 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-1, -9, 2, 10);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-3, 3, 6, 2);
    ctx.restore();
  }
}

export function syncPlayerAndEnemies(engine, elapsed, inPocketInterior = false) {
  const bp = engine.scene?.activeBlueprint;
  const p = engine.player;
  const pElevM = (p.elevationPx ?? getElevationPxAt(bp, p.x, p.y)) / PX_PER_UNIT;
  const pLiftM = Math.round(((p.zLiftPx || 0) / PX_PER_UNIT) * 16) / 16;
  const inVictoryCinema = engine.finaleDirector?.mode === 'boss_victory';
  const isFever = p.rage >= 100 || p.ultActiveTimer > 0 || Boolean(engine.choiceDirector?.isActive?.()) || inVictoryCinema;
  const orbitSwordCnt = p.cultivationOrbitSwords > 0
    ? p.cultivationOrbitSwords
    : (engine.episode?.weaponKit === 'cultivation_sword' ? 2 : 0);

  if (this.activePlayerCloudMesh && (!p.isCloudSurfing || p.activeMount || inPocketInterior)) {
    this.activePlayerCloudMesh.visible = false;
  }

  if (p.activeMount && !inPocketInterior) {
    const mountId = p.activeMount.id;
    const initYaw = p.mountFacingYaw ?? ((p.facing || 1) < 0 ? Math.PI : 0);
    if (!this.activePlayerMountMesh || this.activePlayerMountKind !== mountId) {
      if (this.activePlayerMountMesh) {
        this.mountGroup.remove(this.activePlayerMountMesh);
      }
      this.activePlayerMountMesh = buildMount3DGroup(mountId, {
        scale: 1.0,
        initialYaw: initYaw,
        showPromptRing: false,
      });
      this.activePlayerMountKind = mountId;
      this.mountGroup.add(this.activePlayerMountMesh);
    }

    const mountMesh = this.activePlayerMountMesh;
    mountMesh.visible = true;
    const hopArcM = p.mountHopTimer > 0
      ? Math.sin((p.mountHopTimer / 0.28) * Math.PI) * 0.20
      : 0;
    const pSpd = Math.hypot(p.vx || 0, p.vy || 0);
    const sprinting = Boolean(p.mountSprinting) || pSpd > 375;

    const swimSinkM = p.isSwimming ? -0.18 : 0;
    const waveBobM = p.waterWaveBobM || 0;
    mountMesh.position.set(to3DX(p.x), pElevM + hopArcM + swimSinkM + waveBobM, to3DZ(p.y) + 0.14);
    animateMount3DGroup(mountMesh, {
      vx: p.vx || 0,
      vy: p.vy || 0,
      yaw: initYaw,
      sprinting,
      isSwimming: Boolean(p.isSwimming),
    }, elapsed);
    MountBeastRigModule.setBlenderMountHitFlash(mountMesh, p.hitFlash > 0);

    // Query live animated 3D SaddleSocket world coords & anchor the standard 2.05m hero billboard (0.0% size jump!)
    const saddle = MountBeastRigModule.getMountSaddleWorldPosition(mountMesh, _riderSaddleVec);
    const dirInfo = MountBeastRigModule.resolveMount8Dir(0, 0, saddle.yaw);
    const riderLiftM = (saddle.pos.y - pElevM) - saddle.hipToAnchorM;

    this._drawBillboard('player', p.x, p.y, 2.05, 2.05, (ctx, cx, cy) => {
      p.rig?.render(ctx, cx, cy, {
        facing: dirInfo.riderFacing,
        viewDir: dirInfo.riderViewDir,
        hitFlash: p.hitFlash > 0,
        isFever,
      });
      if (orbitSwordCnt > 0) {
        drawCultivationOrbitSwords(ctx, cx, cy, elapsed, orbitSwordCnt);
      }
    }, { elevM: pElevM, zLiftM: riderLiftM, mode: 'live', forceRedraw: true, castShadow: true });

    const uEntry = this.billboards.entries.get('player');
    if (uEntry) {
      // Camera-ray bias (+0.11m Y, +0.15m Z along the 40° view ray): 0.0px screen shift, zero 3D saddle/spine clipping!
      uEntry.group.position.set(saddle.pos.x, pElevM + 0.11, saddle.pos.z + 0.15);
      uEntry.mesh.position.y = 2.05 * 0.42 + riderLiftM;
      uEntry.mesh.scale.set(2.05, 2.05, 1);
      uEntry.mesh.rotation.z = 0;
      if (uEntry.xrayMesh) {
        uEntry.xrayMesh.position.y = uEntry.mesh.position.y;
        uEntry.xrayMesh.scale.set(2.05, 2.05, 1);
      }
      uEntry.shadow.visible = false;
    }
  } else {
    if (this.activePlayerMountMesh) {
      this.activePlayerMountMesh.visible = false;
    }
    if (p.isCloudSurfing && !inPocketInterior) {
      if (!this.activePlayerCloudMesh || this.activePlayerCloudMesh.parent !== this.mountGroup) {
        this.activePlayerCloudMesh = buildAuspiciousCloudMesh3D(1.16, '#FEF08A');
        this.mountGroup.add(this.activePlayerCloudMesh);
      }
      this.activePlayerCloudMesh.visible = true;
      this.activePlayerCloudMesh.position.set(to3DX(p.x), pElevM + Math.max(0.18, pLiftM - 0.18), to3DZ(p.y) + 0.10);
      this.activePlayerCloudMesh.rotation.y = Math.sin(elapsed * 1.4) * 0.18;
      this.activePlayerCloudMesh.rotation.z = THREE.MathUtils.clamp(-(p.vx || 0) * 0.0005, -0.18, 0.18);
    }
    const waveBobM = p.waterWaveBobM || 0;
    this._drawBillboard('player', p.x, p.y, 2.05, 2.05, (ctx, cx, cy) => {
      p.rig?.render(ctx, cx, cy, {
        facing: p.facing,
        hitFlash: p.hitFlash > 0,
        isFever,
      });
      if (orbitSwordCnt > 0) {
        drawCultivationOrbitSwords(ctx, cx, cy, elapsed, orbitSwordCnt);
      }
    }, { elevM: pElevM, zLiftM: pLiftM + waveBobM, mode: 'live', forceRedraw: true, castShadow: true });
    const uEntry = this.billboards.entries.get('player');
    if (uEntry) {
      uEntry.mesh.scale.set(2.05, 2.05, 1);
      uEntry.mesh.rotation.z = 0;
      uEntry.shadow.visible = !p.isSwimming && !p.isCloudSurfing;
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

  // High-Speed 16-Bit Pixel Afterimage Ghost Trail (`engine.afterimages` -> palette-tinted 3D pixel ghosts!)
  const ghosts = engine.afterimages || [];
  for (let gi = 0; gi < ghosts.length && gi < 8; gi++) {
    const gh = ghosts[gi];
    const lifeFrac = Math.max(0.12, Math.min(1, (gh.life || 0.05) / Math.max(0.05, gh.maxLife || 0.22)));
    const steppedAlpha = lifeFrac > 0.66 ? 0.62 : lifeFrac > 0.33 ? 0.42 : 0.24;
    const gElevM = (gh.elevationPx ?? getElevationPxAt(bp, gh.x, gh.y)) / PX_PER_UNIT;
    const gLiftM = (gh.zLiftPx || 0) / PX_PER_UNIT;
    const tintCol = gh.color || '#38BDF8';
    const ghostKey = `afterimage_${gi}`;
    this._drawBillboard(ghostKey, gh.x, gh.y, 2.02, 2.02, (ctx, cx, cy) => {
      p.rig?.render(ctx, cx, cy, {
        facing: gh.facing ?? p.facing,
        viewDir: gh.viewDir || null,
        hitFlash: false,
        isFever: false,
        waterSubmergeRatio: 0,
      });
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = tintCol;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(0, 0, 160, 160);
      ctx.restore();
    }, { elevM: gElevM, zLiftM: gLiftM, mode: 'live', forceRedraw: true, castShadow: false });
    const gEntry = this.billboards.entries.get(ghostKey);
    if (gEntry) {
      gEntry.group.position.z -= 0.08;
      gEntry.mesh.material.opacity = steppedAlpha;
      gEntry.shadow.visible = false;
    }
  }

  const bldgMgr = !inPocketInterior ? this.builder?.buildingManager : null;
  const pOccluded = Boolean(bldgMgr?.isPointOccludedByBuilding?.(p.x, p.y));
  const pEntryCheck = this.billboards.entries.get('player');
  if (pEntryCheck?.xrayMesh) {
    pEntryCheck.xrayMesh.visible = pOccluded;
  }

  for (const e of engine.enemies) {
    if (e.hp <= 0) continue;
    const eElevM = (e.elevationPx ?? getElevationPxAt(bp, e.x, e.y)) / PX_PER_UNIT;
    const sz = e.isBoss ? 2.85 : e.isElite ? 2.35 : 1.95;
    const eKey = `enemy_${e.id}`;
    this._drawBillboard(eKey, e.x, e.y, sz, sz, (ctx, cx, cy) => {
      e.rig?.render(ctx, cx, cy, {
        facing: e.facing,
        hitFlash: e.hitFlash > 0 || ((e.staggerTimer || 0) > 0 && Math.floor(elapsed * 12) % 2 === 0),
        isFever: e.isBoss && e.bossPhase >= 3,
      });
    }, { elevM: eElevM, mode: e.isBoss ? 'live' : 'stepped', forceRedraw: e.hitFlash > 0, castShadow: !e.isSwimming });
    const eEntry = this.billboards.entries.get(eKey);
    if (eEntry?.xrayMesh) {
      eEntry.xrayMesh.visible = Boolean(bldgMgr?.isPointOccludedByBuilding?.(e.x, e.y));
    }
  }
}

export function syncMounts3D(engine, elapsed) {
  const activeWorldMountIds = new Set();
  for (const wm of (engine.worldMounts || [])) {
    activeWorldMountIds.add(wm.id);
    let mesh = this.worldMountMeshes.get(wm.id);
    if (!mesh) {
      mesh = buildMount3DGroup(wm.kind, {
        scale: 1.0,
        initialYaw: wm.yaw ?? (wm.facing < 0 ? Math.PI - 0.35 : 0.35),
        showPromptRing: true,
      });
      this.mountGroup.add(mesh);
      this.worldMountMeshes.set(wm.id, mesh);
    }
    const vis = this._isVisibleInFrustum(wm.x, wm.y);
    mesh.visible = vis;
    if (!vis) continue;
    mesh.position.set(to3DX(wm.x), (wm.z || 0) / PX_PER_UNIT, to3DZ(wm.y) + 0.14);
    const yaw = wm.yaw ?? (wm.facing < 0 ? Math.PI - 0.35 : 0.35);
    animateMount3DGroup(mesh, { vx: 0, vy: 0, yaw, phase: (wm.x * 0.01) % 6.28 }, elapsed);
  }
  for (const [id, m] of this.worldMountMeshes.entries()) {
    if (!activeWorldMountIds.has(id)) m.visible = false;
  }
}

export function syncTrafficAndRiders3D(engine, elapsed) {
  const lw = engine.scene?.livingWorld;
  if (!lw) return;
  const bp = engine.scene?.activeBlueprint;

  const activeIds = new Set();
  for (const v of lw.traffic) {
    const vis = this._isVisibleInFrustum(v.x, v.y);
    const vx = v.vx !== undefined ? v.vx : (v.axis === 'v' ? 0 : (v.dir * v.baseSpeed));
    const vy = v.vy !== undefined ? v.vy : (v.axis === 'v' ? (v.dir * v.baseSpeed) : 0);
    const yaw = v.yaw !== undefined ? v.yaw : (v.axis === 'v'
      ? (v.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5)
      : (v.dir < 0 ? Math.PI : 0));
    const vElevM = getElevationPxAt(bp, v.x, v.y) / PX_PER_UNIT;

    if (v.kind === 'traffic_car') {
      activeIds.add(v.id);
      let vm = this.trafficVehicleMeshes.get(v.id);
      if (!vm) {
        const mountId = v.isTaxi ? 'urban_taxi' : 'urban_sedan';
        vm = MountBeastRigModule.buildPixelMountOrBeastGroup(THREE, mountId, {
          scale: 1.0,
          initialYaw: yaw,
          customColors: v.isTaxi
            ? { primary: v.body || '#FACC15', secondary: '#1E293B', accent: '#38BDF8', trim: '#FEF08A', isTaxi: true }
            : { primary: v.body || '#1E293B', secondary: v.roof || '#475569', accent: '#38BDF8', trim: '#E2E8F0', isTaxi: false },
        });
        this.trafficGroup.add(vm);
        this.trafficVehicleMeshes.set(v.id, vm);
      }
      vm.visible = vis;
      if (!vis) continue;

      const shk = v.hitTimer > 0 ? Math.round(Math.sin(elapsed * 45) * 2) * 0.0625 : 0;
      vm.position.set(to3DX(v.x) + shk, vElevM, to3DZ(v.y) + 0.12);
      MountBeastRigModule.animatePixelMountOrBeastGroup(vm, elapsed + (v.x * 0.005), {
        moving: true,
        speed: v.baseSpeed || 130,
        vx,
        vy,
        yaw,
      });
      MountBeastRigModule.setBlenderMountHitFlash(vm, v.hitTimer > 0.45);
      continue;
    }

    const isDelivery = v.kind === 'delivery_rider';
    const vehKey = `rider_veh_${v.id}`;
    activeIds.add(vehKey);
    let vm = this.trafficVehicleMeshes.get(vehKey);
    if (!vm) {
      vm = MountBeastRigModule.buildPixelMountOrBeastGroup(
        THREE,
        isDelivery ? 'flash_scooter' : 'urban_bicycle',
        {
          scale: 1.0,
          initialYaw: yaw,
          showPromptRing: false,
          customColors: isDelivery
            ? {
                primary: v.color || '#FACC15',
                secondary: '#1E293B',
                accent: '#38BDF8',
                trim: v.color === '#38BDF8' ? '#0284C7' : '#D97706',
                hasBox: true,
              }
            : {
                primary: v.bikeCol || '#38BDF8',
                secondary: '#1E293B',
                accent: '#FACC15',
                trim: '#CBD5E1',
              },
        }
      );
      this.trafficGroup.add(vm);
      this.trafficVehicleMeshes.set(vehKey, vm);
    }
    vm.visible = vis;
    if (!vis) continue;

    const shkX = v.hitTimer > 0 ? Math.round(Math.sin(elapsed * 45) * 2) * 0.0625 : 0;
    vm.position.set(to3DX(v.x) + shkX, vElevM, to3DZ(v.y) + 0.12);
    MountBeastRigModule.animatePixelMountOrBeastGroup(vm, elapsed + (v.phase || 0), {
      moving: true,
      speed: v.baseSpeed || 120,
      vx,
      vy,
      yaw,
    });
    MountBeastRigModule.setBlenderMountHitFlash(vm, v.hitTimer > 0.45);

    if (v.rig) {
      const saddle = MountBeastRigModule.getMountSaddleWorldPosition(vm, _riderSaddleVec);
      const dirInfo = MountBeastRigModule.resolveMount8Dir(vx, vy, saddle.yaw);
      const riderLiftM = (saddle.pos.y - vElevM) - saddle.hipToAnchorM;
      const bKey = `traffic_rider_${v.id}`;
      this._drawBillboard(bKey, v.x, v.y, 2.05, 2.05, (ctx, cx, cy) => {
        v.rig.render(ctx, cx, cy, {
          facing: dirInfo.riderFacing,
          viewDir: dirInfo.riderViewDir,
          hitFlash: v.hitTimer > 0.45,
          isFever: false,
        });
      }, { elevM: vElevM, zLiftM: riderLiftM, mode: 'stepped', forceRedraw: v.hitTimer > 0, castShadow: true });

      const rEntry = this.billboards.entries.get(bKey);
      if (rEntry) {
        rEntry.group.position.set(saddle.pos.x, vElevM + 0.11, saddle.pos.z + 0.15);
        rEntry.mesh.position.y = 2.05 * 0.42 + riderLiftM;
        rEntry.mesh.scale.set(2.05, 2.05, 1);
        rEntry.shadow.visible = false;
      }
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

  // 0a. Compact 3D Pixel Target-Lock Indicator under Auto-Locked Enemy (`p.lockedTarget`)!
  const locked = engine.player?.lockedTarget;
  if (locked && locked.hp > 0 && (engine.player?.attackLockTimer || 0) > 0) {
    const lx = to3DX(locked.x);
    const lz = to3DZ(locked.y);
    const ly = ((locked.elevationPx ?? getElevationPxAt(bp, locked.x, locked.y)) / PX_PER_UNIT) + 0.06;
    const lockCol = engine.episode?.themeColor || '#38BDF8';
    const lockRing = this.vfxPool.spawnPixelFlat('pixel_reticle', Math.floor(stepT * 10) % 2, lockCol, 0.92, true);
    lockRing.position.set(lx, ly, lz);
    lockRing.rotation.y = -elapsed * 2.2;
    const lDiam = locked.isBoss ? 1.72 : (locked.isElite ? 1.38 : 1.14);
    lockRing.scale.set(lDiam, 1, lDiam);
  }

  // 0a-2. Series-Specific Story Gameplay 3D Beacons (Shanghai Flash-Delivery, Xianxia Herbs/Pagoda, Horror Seals/Elevator!)
  for (const bc of (engine.seriesGameplay?.getActive3DBeacons?.() || [])) {
    if (!this._isVisibleInFrustum(bc.x, bc.y)) continue;
    const bx = to3DX(bc.x);
    const bz = to3DZ(bc.y);
    const by = ((bc.elevPx || 0) / PX_PER_UNIT) + 0.06;
    const ring = this.vfxPool.spawnPixelFlat('sword_rune', Math.floor(stepT * 6) % 3, bc.color || '#FACC15', 0.86, true);
    ring.position.set(bx, by, bz);
    ring.rotation.y = stepT * 1.1;
    const diam = (bc.radiusM || 1.65) + Math.sin(elapsed * 4.0) * 0.12;
    ring.scale.set(diam, 1, diam);
    if (bc.pillar) {
      const colBeam = this.vfxPool.spawnSolid('cyl', bc.color || '#FACC15', 0.24, true);
      colBeam.position.set(bx, by + 1.85, bz);
      colBeam.scale.set(0.42, 0.34, 0.42);
    }
  }

  // 0b. Active Emergent Random World Event Beacon Ring
  const activeEvt = engine.randomEventState?.activeEvent;
  if (activeEvt && this._isVisibleInFrustum(activeEvt.x, activeEvt.y)) {
    const ex = to3DX(activeEvt.x);
    const ez = to3DZ(activeEvt.y);
    const ey = (getElevationPxAt(bp, activeEvt.x, activeEvt.y) / PX_PER_UNIT) + 0.05;
    const evtRing = this.vfxPool.spawnPixelFlat('sword_rune', Math.floor(stepT * 6) % 3, activeEvt.bannerColor || '#FACC15', 0.72, true);
    evtRing.position.set(ex, ey, ez);
    evtRing.rotation.y = stepT * 0.8;
    evtRing.scale.set(2.35, 1, 2.35);
  }

  // 0. Bullet-Time Choice Director Live 3D Hero Aura Star-Compass (compact 2.6m ring!)
  const choiceAura = engine.choiceDirector?.getAuraLight?.();
  if (choiceAura && engine.player) {
    const hx = to3DX(engine.player.x);
    const hz = to3DZ(engine.player.y);
    const hy = ((engine.player.elevationPx ?? getElevationPxAt(bp, engine.player.x, engine.player.y)) / PX_PER_UNIT) + 0.05;
    const rune = this.vfxPool.spawnPixelFlat('sword_rune', Math.floor(elapsed * 6) % 3, choiceAura.color, 0.88, true);
    rune.position.set(hx, hy, hz);
    rune.rotation.y = elapsed * 0.85;
    const sc = 2.45 + Math.sin(elapsed * 4.5) * 0.16;
    rune.scale.set(sc, 1, sc);
  }

  // 1. Stepped Pixel Boss Hazard Reticles — true 3D ground circles matching exact gameplay hazard radius!
  for (const hz of engine.bossHazards) {
    const r = hz.radius / PX_PER_UNIT;
    const hx = to3DX(hz.x);
    const hzZ = to3DZ(hz.y);
    const glow = this.vfxPool.spawnPixelFlat('glow', 0, '#F43F5E', 0.26, true);
    glow.position.set(hx, 0.04, hzZ);
    glow.scale.set(r * 2.0, 1, r * 2.0);

    const ret = this.vfxPool.spawnPixelFlat('pixel_reticle', Math.floor(stepT * 8) % 2, '#F43F5E', 0.92, true);
    ret.position.set(hx, 0.07, hzZ);
    ret.rotation.y = stepT * 0.9;
    ret.scale.set(r * 2.08, 1, r * 2.08);

    for (let k = 0; k < 8; k++) {
      const a = stepT * 1.8 + (k * Math.PI * 2) / 8;
      const tick = this.vfxPool.spawnSolid('box', k % 2 === 0 ? '#FFFFFF' : '#FB7185', 0.9, false);
      tick.position.set(hx + Math.cos(a) * r, 0.14 + (k % 2) * 0.08, hzZ + Math.sin(a) * r);
      tick.scale.set(0.14, 0.14, 0.14);
    }
  }

  // 2. Nano Banana V38 Compact Razor-Sharp 16px/m Pixel-Art Weapon Slashes, Thrusts, Cross-Cuts & Seals!
  //    Proportional 1.3x~1.75x hero body scale (1.58m ~ 2.22m), ZERO oversized 6.5m~9.4m flat semicircles!
  for (const fx of engine.effects) {
    const ratio = Math.max(0.05, Math.min(1, (fx.life || 0.1) / Math.max(0.01, fx.maxLife || 0.3)));
    const progress = 1.0 - ratio;
    const col = fx.color || '#FB923C';
    const fxX = to3DX(fx.x);
    const fxZ = to3DZ(fx.y);
    const baseY = ((fx.zPx || 0) / PX_PER_UNIT);

    if (fx.kind === 'crescent_slash') {
      const rawR = (fx.radius || 88) / PX_PER_UNIT;
      const yaw = fx.angle || 0;
      const style = fx.slashStyle || 'slash_arc';

      if (style === 'thrust_beam') {
        // 02 | DIRECTIONAL THRUST BEAM (~1.6x hero = 1.95m~2.35m needle lance!)
        const fIdx = Math.min(2, Math.floor(progress * 3));
        const lenM = THREE.MathUtils.clamp(1.65 + rawR * 0.16, 1.80, 2.38);
        const widM = THREE.MathUtils.clamp(lenM * 0.44, 0.78, 1.06);
        const lance = this.vfxPool.spawnPixelFlat('thrust_beam', fIdx, col, Math.min(1, ratio * 1.3), false);
        lance.position.set(
          fxX + Math.cos(yaw) * (lenM * 0.46),
          baseY + 0.84,
          fxZ + Math.sin(yaw) * (lenM * 0.46)
        );
        lance.rotation.y = -yaw;
        lance.scale.set(lenM, 1, widM);
      } else if (style === 'twin_cross_slash') {
        // 03 | TWIN-BLADE CROSS SLASH (~1.4x hero = 1.72m~2.08m sharp intersecting X-cut!)
        const fIdx = Math.min(2, Math.floor(progress * 3));
        const crossSpan = THREE.MathUtils.clamp(1.42 + rawR * 0.15, 1.65, 2.12);
        const cross = this.vfxPool.spawnPixelFlat('twin_cross_slash', fIdx, col, Math.min(1, ratio * 1.3), false);
        cross.position.set(
          fxX + Math.cos(yaw) * 0.56,
          baseY + 0.85,
          fxZ + Math.sin(yaw) * 0.56
        );
        cross.rotation.y = -yaw;
        cross.scale.set(crossSpan, 1, crossSpan);
      } else {
        // 01 | TIGHT CRESCENT SLASH (~1.35x~1.72x hero = 1.58m~2.18m razor-thin tapered crescent!)
        const seqName = (style === 'heavy_cleave' || style === 'flame_cone') ? style : 'slash_arc';
        const frameCount = seqName === 'flame_cone' ? 3 : 4;
        const fIdx = Math.min(frameCount - 1, Math.floor(progress * frameCount));
        const arcSpanScale = THREE.MathUtils.clamp(
          1.34 + rawR * (seqName === 'heavy_cleave' ? 0.21 : 0.17),
          1.56,
          seqName === 'heavy_cleave' ? 2.24 : 2.04
        );
        const fwdBias = 0.34 + progress * 0.14;

        const outerArc = this.vfxPool.spawnPixelFlat(seqName, fIdx, col, Math.min(1, ratio * 1.28), false);
        outerArc.position.set(
          fxX + Math.cos(yaw) * fwdBias,
          baseY + 0.82,
          fxZ + Math.sin(yaw) * fwdBias
        );
        outerArc.rotation.y = -yaw;
        outerArc.scale.set(arcSpanScale, 1, fx.flip ? -arcSpanScale : arcSpanScale);
      }

      if (style === 'palm_seal' || style === 'red_cross' || style === 'sword_rune') {
        const ef = Math.min(2, Math.floor(progress * 3));
        const stamp = this.vfxPool.spawnPixelFlat(style, ef, col, Math.min(1, ratio * 1.15), false);
        stamp.position.set(
          fxX + Math.cos(yaw) * 0.72,
          baseY + 0.88,
          fxZ + Math.sin(yaw) * 0.72
        );
        stamp.rotation.y = -yaw;
        const ss = THREE.MathUtils.clamp(1.25 + progress * 0.25, 1.25, 1.65);
        stamp.scale.set(ss, 1, ss);
      }

      // Crisp detached 2px pixel sparks around the compact blade edge
      for (let d = 0; d < 4; d++) {
        const a = yaw - 0.72 + (d / 3) * 1.44;
        const radOff = 0.92 + progress * 0.42;
        const spark = this.vfxPool.spawnSolid('box', d % 2 === 0 ? '#FFFBEB' : col, ratio, false);
        spark.position.set(
          Math.round((fxX + Math.cos(a) * radOff) * 16) / 16,
          baseY + 0.76 + ((d % 2) * 0.12),
          Math.round((fxZ + Math.sin(a) * radOff) * 16) / 16
        );
        spark.scale.set(0.11, 0.11, 0.11);
      }
    } else if (fx.kind === 'thrust_beam') {
      const yaw = fx.angle || 0;
      const fIdx = Math.min(2, Math.floor(progress * 3));
      const lenM = THREE.MathUtils.clamp(((fx.radius || 112) / PX_PER_UNIT) * 0.56, 1.75, 2.45);
      const lance = this.vfxPool.spawnPixelFlat('thrust_beam', fIdx, col, Math.min(1, ratio * 1.28), false);
      lance.position.set(
        fxX + Math.cos(yaw) * (lenM * 0.46),
        baseY + 0.84,
        fxZ + Math.sin(yaw) * (lenM * 0.46)
      );
      lance.rotation.y = -yaw;
      lance.scale.set(lenM, 1, lenM * 0.44);
    } else if (fx.kind === 'flame_cone' || fx.kind === 'flashlight_blast') {
      const rawR = Math.max(0.8, (fx.radius || 96) / PX_PER_UNIT);
      const yaw = fx.angle || 0;
      const fIdx = Math.min(2, Math.floor(progress * 3));
      const seq = fx.kind === 'flashlight_blast' ? 'thrust_beam' : 'flame_cone';
      const lenM = fx.kind === 'flashlight_blast'
        ? THREE.MathUtils.clamp(1.75 + rawR * 0.12, 1.90, 2.55)
        : THREE.MathUtils.clamp(1.18 + rawR * 0.22, 1.35, 2.05);
      const widM = fx.kind === 'flashlight_blast' ? lenM * 0.48 : lenM * 0.62;
      const cone = this.vfxPool.spawnPixelFlat(seq, fIdx, col, Math.min(1, ratio * 1.2), fx.kind === 'flashlight_blast');
      cone.position.set(
        fxX + Math.cos(yaw) * (lenM * 0.44),
        baseY + 0.86,
        fxZ + Math.sin(yaw) * (lenM * 0.44)
      );
      cone.rotation.y = -yaw;
      cone.scale.set(lenM, 1, widM);
    } else if (fx.kind === 'palm_stamp' || fx.kind === 'red_cross' || fx.kind === 'sword_rune') {
      // 04 | COMPACT PALM QI BURST & 05 | VERMILION TALISMAN POP (~1.3x~1.45x hero = 1.45m~1.88m!)
      const seq = fx.kind === 'palm_stamp' ? 'palm_seal' : fx.kind;
      const rawSz = (fx.size || fx.radius || 68) / PX_PER_UNIT;
      const szM = THREE.MathUtils.clamp(1.12 + rawSz * 0.22 + progress * 0.20, 1.32, fx.kind === 'sword_rune' ? 2.15 : 1.82);
      const fIdx = Math.min(2, Math.floor(progress * 3));
      const stamp = this.vfxPool.spawnPixelFlat(seq, fIdx, col, Math.min(1, ratio * 1.25), fx.kind === 'sword_rune');
      stamp.position.set(fxX, baseY + (fx.kind === 'sword_rune' ? 0.10 : 0.88), fxZ);
      stamp.rotation.y = fx.kind === 'sword_rune' ? stepT * 1.4 : -(fx.angle || 0);
      stamp.scale.set(szM, 1, szM);
    } else if (fx.kind === 'shockwave' || fx.kind === 'gold_boom') {
      const rawRM = (fx.radius || 96) / PX_PER_UNIT;
      // Compact 1.65m~2.55m shock ring for normal finishers; capped at 3.4m even for Ultimate/Parry so it stays crisp!
      const targetDiam = THREE.MathUtils.clamp(
        (1.25 + rawRM * 0.28) * (0.72 + progress * 0.36),
        1.45,
        rawRM > 8.0 ? 3.45 : 2.55
      );
      const fIdx = Math.min(3, Math.floor(progress * 4));

      const ring = this.vfxPool.spawnPixelFlat('shockwave_ring', fIdx, col, Math.min(1, ratio * 1.25), false);
      ring.position.set(fxX, baseY + 0.14, fxZ);
      ring.scale.set(targetDiam, 1, targetDiam);

      if (fx.kind === 'gold_boom' && fIdx <= 2) {
        const seal = this.vfxPool.spawnPixelFlat('palm_seal', Math.min(2, fIdx), col, ratio, false);
        seal.position.set(fxX, baseY + 0.18, fxZ);
        seal.rotation.y = stepT * 1.5;
        const sDiam = targetDiam * 0.72;
        seal.scale.set(sDiam, 1, sDiam);
      }

      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI * 2) / 6;
        const radK = targetDiam * 0.48;
        const hop = Math.abs(Math.sin(progress * Math.PI + k)) * 0.42;
        const ember = this.vfxPool.spawnSolid('box', k % 2 === 0 ? '#FFFBEB' : col, ratio, false);
        ember.position.set(
          Math.round((fxX + Math.cos(a) * radK) * 16) / 16,
          baseY + 0.16 + hop,
          Math.round((fxZ + Math.sin(a) * radK) * 16) / 16
        );
        ember.scale.set(0.11, 0.11, 0.11);
      }
    } else if (fx.kind === 'lightning') {
      const fIdx = Math.floor(elapsed * 24 + fx.x) % 3;
      const pool = this.vfxPool.spawnPixelFlat('glow', 0, col, ratio * 0.28, true);
      pool.position.set(fxX, baseY + 0.06, fxZ);
      pool.scale.set(2.2, 1, 2.2);

      const impactRing = this.vfxPool.spawnPixelFlat('shockwave_ring', Math.min(3, Math.floor(progress * 4)), col, Math.min(1, ratio * 1.25), false);
      impactRing.position.set(fxX, baseY + 0.12, fxZ);
      impactRing.scale.set(1.95, 1, 1.95);

      const bolt = this.vfxPool.spawnPixelBillboard('lightning_bolt', fIdx, col, Math.min(1, ratio * 1.25), false);
      bolt.position.set(fxX, baseY + 3.8, fxZ);
      bolt.scale.set(1.35, 7.6, 1);
    } else if (fx.kind === 'hit_spark') {
      const fIdx = Math.min(3, Math.floor(progress * 4));
      const sc = THREE.MathUtils.clamp(((fx.size || 28) / 28) * (0.95 + progress * 0.30), 0.85, 1.65);
      const spark = this.vfxPool.spawnPixelBillboard('hit_spark', fIdx, col, Math.min(1, ratio * 1.25), false);
      spark.position.set(fxX, baseY + 0.92, fxZ);
      spark.scale.set(sc, sc, 1);
    }
  }

  // 3. Compact Razor-Sharp Pixel-Art Player Projectiles!
  for (const pr of engine.projectiles) {
    const px = to3DX(pr.x);
    const pz = to3DZ(pr.y);
    const ang = pr.angle || Math.atan2(pr.vy || 0, pr.vx || 1);
    const col = pr.color || '#FACC15';

    if (pr.kind === 'sword_crescent') {
      const wave = this.vfxPool.spawnPixelFlat('slash_arc', 1, col, 0.96, false);
      wave.position.set(px, 0.88, pz);
      wave.rotation.y = -ang;
      wave.scale.set(1.36, 1, 1.36);
    } else if (pr.kind === 'flying_sword') {
      const sw = this.vfxPool.spawnPixelFlat('proj_flying_sword', 0, '#FFFFFF', 1.0, false);
      sw.position.set(px, 0.92, pz);
      sw.rotation.y = -ang;
      sw.scale.set(1.68, 1, 0.84);
    } else if (pr.kind === 'talisman') {
      const tl = this.vfxPool.spawnPixelFlat('proj_talisman', 0, '#FFFFFF', 1.0, false);
      tl.position.set(px, 0.92, pz);
      tl.rotation.y = -ang + stepT * 6.0;
      tl.scale.set(1.12, 1, 0.84);
    } else if (pr.kind === 'black_card') {
      const bc = this.vfxPool.spawnPixelFlat('proj_black_card', 0, '#FFFFFF', 1.0, false);
      bc.position.set(px, 0.92, pz);
      bc.rotation.y = stepT * 9.0;
      bc.scale.set(1.06, 1, 0.78);
    } else {
      const m = this.vfxPool.spawnSolid('box', '#FFFBEB', 1.0, true);
      m.position.set(px, 0.88, pz);
      m.scale.set(0.56, 0.14, 0.18);
      m.rotation.y = -ang;
    }

    const gPool = this.vfxPool.spawnPixelFlat('glow', 0, col, 0.24, true);
    gPool.position.set(px, 0.06, pz);
    gPool.scale.set(1.35, 1, 1.35);

    for (let t = 1; t <= 2; t++) {
      const tr = this.vfxPool.spawnSolid('box', t === 1 ? '#FFFBEB' : col, 0.80 - t * 0.22, true);
      tr.position.set(
        Math.round((px - Math.cos(ang) * t * 0.36) * 16) / 16,
        0.88,
        Math.round((pz - Math.sin(ang) * t * 0.36) * 16) / 16
      );
      const sz = 0.13 - t * 0.025;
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
    orb.scale.set(0.36, 0.36, 0.36);
  }

  for (const db of engine.propDebris) {
    const c = this.vfxPool.spawnSolid('box', db.color || '#FACC15', 1.0, false);
    c.position.set(to3DX(db.x), Math.max(0.12, (db.z || 0) / PX_PER_UNIT), to3DZ(db.y));
    c.rotation.set(stepT * 6, stepT * 4, 0);
    c.scale.set(0.16, 0.16, 0.16);
  }
  for (const pt of engine.particles) {
    const p = this.vfxPool.spawnSolid('box', pt.color || '#FFFFFF', 0.9, true);
    p.position.set(to3DX(pt.x), 0.68, to3DZ(pt.y));
    p.scale.set(0.11, 0.11, 0.11);
  }

  // 6. 3D Glowing Weapon Loot Drops (compact 0.86m ground halo!)
  for (const wd of (engine.weaponDrops || [])) {
    if (!this._isVisibleInFrustum(wd.x, wd.y)) continue;
    const wx = to3DX(wd.x);
    const wz = to3DZ(wd.y);
    const wy = ((wd.z || 0) / PX_PER_UNIT) + 0.36 + Math.sin(stepT * 3.4 + wd.x) * 0.12;
    const col = wd.spec?.color || '#FACC15';

    const halo = this.vfxPool.spawnPixelFlat('shockwave_ring', 1, col, 0.88, true);
    halo.position.set(wx, ((wd.floorZ || 0) / PX_PER_UNIT) + 0.06, wz);
    halo.rotation.y = stepT * 1.4;
    halo.scale.set(0.86, 1, 0.86);

    const beam = this.vfxPool.spawnSolid('cyl', col, 0.24, true);
    beam.position.set(wx, ((wd.floorZ || 0) / PX_PER_UNIT) + 1.5, wz);
    beam.scale.set(0.32, 0.26, 0.32);

    const isGun = wd.spec?.mode === 'rapid_gun' || wd.spec?.mode === 'gatling' || wd.spec?.mode === 'launcher';
    const body = this.vfxPool.spawnSolid('box', col, 1.0, false);
    body.position.set(wx, wy, wz);
    body.rotation.y = wd.spin;
    body.rotation.z = isGun ? 0.15 : 0.62;
    body.scale.set(isGun ? 0.80 : 1.08, isGun ? 0.30 : 0.15, isGun ? 0.20 : 0.12);

    const core = this.vfxPool.spawnSolid('box', '#FFFFFF', 1.0, true);
    core.position.set(wx, wy + 0.05, wz);
    core.rotation.y = wd.spin;
    core.rotation.z = isGun ? 0.15 : 0.62;
    core.scale.set(isGun ? 0.40 : 0.80, 0.10, 0.13);
  }

  // 7. 3D Parabolic Thrown Ordnances + Compact Crisp Target Reticles (1.32m~1.98m instead of huge 7.5m rings!)
  for (const ord of (engine.ordnances || [])) {
    const tx = to3DX(ord.targetX);
    const tz = to3DZ(ord.targetY);
    const ty = ((ord.endZ || 0) / PX_PER_UNIT) + 0.06;
    const rM = (ord.blastRadius || 120) / PX_PER_UNIT;
    const ringCol = ord.fromPlayer ? '#FACC15' : '#F43F5E';
    const u = Math.min(1, ord.elapsed / Math.max(0.15, ord.flightDur || 0.9));
    const compactReticleDiam = THREE.MathUtils.clamp(rM * 0.46, 1.32, 1.98);

    const outer = this.vfxPool.spawnPixelFlat('pixel_reticle', Math.floor(stepT * 10) % 2, ringCol, 0.86, true);
    outer.position.set(tx, ty, tz);
    outer.rotation.y = stepT * 1.1;
    outer.scale.set(compactReticleDiam, 1, compactReticleDiam);

    const inner = this.vfxPool.spawnPixelFlat('shockwave_ring', 1, '#FFFFFF', 0.90, true);
    inner.position.set(tx, ty + 0.02, tz);
    const sInner = Math.max(0.28, compactReticleDiam * 0.92 * (1 - u * 0.78));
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
      tv.scale.set(0.48, 0.40, 0.40);
      const scr = this.vfxPool.spawnSolid('box', blinkWhite ? '#F43F5E' : '#22D3EE', 1.0, true);
      scr.position.set(ox, oy + 0.02, oz + 0.05);
      scr.rotation.set(ord.spin * 0.6, ord.spin, 0.3);
      scr.scale.set(0.34, 0.26, 0.36);
    } else if (ord.spec?.meshStyle === 'pill_orb') {
      const pill = this.vfxPool.spawnSolid('oct', shellCol, 1.0, true);
      pill.position.set(ox, oy, oz);
      pill.rotation.set(ord.spin, ord.spin * 1.3, 0);
      pill.scale.set(0.46, 0.46, 0.46);
    } else {
      const casing = this.vfxPool.spawnSolid('box', '#3F6212', 1.0, false);
      casing.position.set(ox, oy, oz);
      casing.rotation.set(ord.spin, ord.spin * 0.8, 0.4);
      casing.scale.set(0.40, 0.24, 0.24);
      const warhead = this.vfxPool.spawnSolid('oct', shellCol, 1.0, true);
      warhead.position.set(ox, oy + 0.04, oz);
      warhead.scale.set(0.32, 0.32, 0.32);
    }
  }

  // 8. Authentic Metal-Slug Style 5-Frame Dithered Pixel Fireball Explosions (compact & crisp!)
  for (const ex of (engine.explosions3D || [])) {
    const pFrac = Math.min(1, ex.age / Math.max(0.1, ex.maxAge));
    const lifeRatio = 1 - pFrac;
    const exX = to3DX(ex.x);
    const exZ = to3DZ(ex.y);
    const exY = (ex.z || 0) / PX_PER_UNIT;
    const maxRM = Math.min(2.6, (ex.radius || 110) / PX_PER_UNIT);
    const fIdx = Math.min(4, Math.floor(pFrac * 5));

    const groundWave = this.vfxPool.spawnPixelFlat('shockwave_ring', Math.min(3, fIdx), ex.fireColor || '#F97316', Math.min(1, lifeRatio * 1.2), false);
    groundWave.position.set(exX, exY + 0.12, exZ);
    const gwS = maxRM * (0.72 + pFrac * 0.95);
    groundWave.scale.set(gwS, 1, gwS);

    const mainFire = this.vfxPool.spawnPixelBillboard(
      'explosion_fireball',
      fIdx,
      '#FFFFFF',
      Math.min(1, lifeRatio * 1.3),
      false
    );
    mainFire.position.set(exX, exY + 0.92 + pFrac * 0.75, exZ);
    const mfS = maxRM * (0.88 + pFrac * 0.56);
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
      const sc = (sm.scaleM + pFrac * 0.72) * 0.92;
      puff.scale.set(sc, sc, 1);
    }

    for (const sh of ex.shrapnel) {
      const cube = this.vfxPool.spawnSolid('box', sh.color, Math.min(1, lifeRatio * 1.3), false);
      cube.position.set(to3DX(sh.x), Math.max(0.08, sh.z / PX_PER_UNIT), to3DZ(sh.y));
      cube.rotation.set(ex.age * 11, ex.age * 8, 0);
      cube.scale.setScalar(sh.sizeM * 0.9);
    }
  }

  this.vfxPool.endFrame();
}
