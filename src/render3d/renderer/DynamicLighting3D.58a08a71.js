/**
 * DynamicLighting3D — 场景全局光照配置与 6 路动态 3D 点光源优先级调度器
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { PX_PER_UNIT, to3DX, to3DZ } from '../HD2DWorldBuilder3D.425d797b.js';
import { INTERIOR_CENTER_X, INTERIOR_CENTER_Y } from '../MultiFloorInterior3D.bc568b5e.js';

export const DYNAMIC_3D_LIGHT_COUNT = 6;

export function configureLightingForScene(sceneId) {
  if (sceneId === 'ep02_cultivation_sys') {
    this.scene.fog = new THREE.FogExp2('#4EA8BA', 0.0036);
    this.ambientLight.color.set('#6CA9C8');
    this.ambientLight.intensity = 0.42;
    this.hemiLight.color.set('#E0F9FA');
    this.hemiLight.groundColor.set('#244B5A');
    this.hemiLight.intensity = 0.60;
    this.keyLight.color.set('#FFF3D1');
    this.keyLight.intensity = 1.46;
  } else if (sceneId === 'ep03_rule_horror') {
    this.scene.fog = new THREE.FogExp2('#0F1426', 0.0048);
    this.ambientLight.color.set('#5B6E94');
    this.ambientLight.intensity = 0.42;
    this.hemiLight.color.set('#8BA4CE');
    this.hemiLight.groundColor.set('#1A2236');
    this.hemiLight.intensity = 0.54;
    this.keyLight.color.set('#FDA4AF');
    this.keyLight.intensity = 1.16;
  } else {
    this.scene.fog = new THREE.FogExp2('#2C2142', 0.0040);
    this.ambientLight.color.set('#7A82BD');
    this.ambientLight.intensity = 0.40;
    this.hemiLight.color.set('#FFD7A8');
    this.hemiLight.groundColor.set('#2B3052');
    this.hemiLight.intensity = 0.58;
    this.keyLight.color.set('#FFD9A0');
    this.keyLight.intensity = 1.48;
  }
}


export function syncDynamic3DLights(engine, insideBuilding = null, inPocketInterior = false) {
  const reqs = [];

  if (inPocketInterior) {
    const cx = to3DX(INTERIOR_CENTER_X);
    const cz = to3DZ(INTERIOR_CENTER_Y);
    const col1F = this.sceneId === 'ep03_rule_horror' ? '#38BDF8'
      : this.sceneId === 'ep02_cultivation_sys' ? '#99F6E4' : '#FFE0A3';
    const col2F = this.sceneId === 'ep03_rule_horror' ? '#FB7185'
      : this.sceneId === 'ep02_cultivation_sys' ? '#FDE047' : '#38BDF8';
    reqs.push(
      { x: cx - 1.8, y: 2.3, z: cz + 1.4, color: col1F, intensity: 2.25, distance: 16.5, score: 90 },
      { x: cx + 0.6, y: 4.6, z: cz - 1.8, color: col2F, intensity: 1.95, distance: 15.0, score: 88 }
    );
  }

  // 0a) Boss Victory / Player Defeat / GTA5 Spotlight from FinaleCinematicDirector!
  const finaleSpot = engine.finaleDirector?.getSpotlight?.();
  if (finaleSpot && !inPocketInterior) {
    reqs.push({
      x: to3DX(finaleSpot.x),
      y: 2.3,
      z: to3DZ(finaleSpot.y) + 0.4,
      color: finaleSpot.color,
      intensity: finaleSpot.intensity,
      distance: finaleSpot.distance || 15.0,
      score: 98,
    });
  }

  // 0b) Bullet-Time Choice Director Spotlight on Hero!
  const choiceAura = engine.choiceDirector?.getAuraLight?.();
  if (choiceAura && engine.player) {
    reqs.push({
      x: to3DX(engine.player.x),
      y: 2.1,
      z: to3DZ(engine.player.y) + 0.5,
      color: choiceAura.color,
      intensity: choiceAura.intensity,
      distance: 14.0,
      score: 95,
    });
  }

  if (engine.player) {
    const isHorror = this.sceneId === 'ep03_rule_horror';
    const col = this.sceneId === 'ep02_cultivation_sys' ? '#5EEAD4' : (isHorror ? '#BAE6FD' : '#FDE68A');
    reqs.push({
      x: to3DX(engine.player.x),
      y: 1.65,
      z: to3DZ(engine.player.y) + 0.35,
      color: col,
      intensity: isHorror ? 1.55 : 0.65,
      distance: isHorror ? 11.5 : 7.5,
      score: 10,
    });
  }

  for (const ex of (engine.explosions3D || [])) {
    const ratio = Math.max(0, 1 - ex.age / Math.max(0.1, ex.maxAge));
    reqs.push({
      x: to3DX(ex.x),
      y: ((ex.z || 0) / PX_PER_UNIT) + 1.4,
      z: to3DZ(ex.y),
      color: ex.fireColor || '#F97316',
      intensity: 4.2 * ratio,
      distance: 15.0,
      score: 65 * ratio,
    });
  }
  for (const wd of (engine.weaponDrops || [])) {
    if (this._isVisibleInFrustum(wd.x, wd.y)) {
      reqs.push({
        x: to3DX(wd.x),
        y: ((wd.z || 0) / PX_PER_UNIT) + 1.1,
        z: to3DZ(wd.y),
        color: wd.spec?.color || '#FACC15',
        intensity: 1.45,
        distance: 7.0,
        score: 15,
      });
    }
  }

  for (const fx of engine.effects) {
    const ratio = Math.max(0.1, Math.min(1, (fx.life || 0.1) / Math.max(0.01, fx.maxLife || 0.3)));
    if (fx.kind === 'lightning') {
      reqs.push({
        x: to3DX(fx.x), y: 2.2, z: to3DZ(fx.y),
        color: fx.color || '#38BDF8', intensity: 3.2 * ratio, distance: 13.0, score: 30,
      });
    } else if (fx.kind === 'crescent_slash' || fx.kind === 'shockwave' || fx.kind === 'gold_boom' || fx.kind === 'flame_cone') {
      reqs.push({
        x: to3DX(fx.x), y: 1.15, z: to3DZ(fx.y),
        color: fx.color || '#FB923C', intensity: 2.2 * ratio, distance: 9.5, score: 22 * ratio,
      });
    } else if (fx.kind === 'hit_spark') {
      reqs.push({
        x: to3DX(fx.x), y: 1.0, z: to3DZ(fx.y),
        color: fx.color || '#FACC15', intensity: 1.4 * ratio, distance: 6.5, score: 14 * ratio,
      });
    }
  }

  for (let i = 0; i < Math.min(3, engine.projectiles.length); i++) {
    const pr = engine.projectiles[i];
    reqs.push({
      x: to3DX(pr.x), y: 0.95, z: to3DZ(pr.y),
      color: pr.color || '#38BDF8', intensity: 1.35, distance: 6.5, score: 12,
    });
  }

  for (const sl of (this.builder.staticLightNodes || [])) {
    if (this._isVisibleInFrustum(sl.worldX, sl.worldY)) {
      reqs.push(sl);
    }
  }

  for (const tr of this.builder.treasureNodes) {
    if (this._isVisibleInFrustum(tr.spec.x, tr.spec.y)) {
      reqs.push({
        x: to3DX(tr.spec.x), y: 1.6, z: to3DZ(tr.spec.y),
        color: tr.spec.color || '#5EEAD4', intensity: 1.15, distance: 7.5, score: 9,
      });
    }
  }

  const lw = engine.scene?.livingWorld;
  if (lw?.traffic) {
    for (const v of lw.traffic) {
      if (v.kind === 'traffic_car' && this._isVisibleInFrustum(v.x, v.y)) {
        const yaw = v.axis === 'v' ? (v.dir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) : (v.dir < 0 ? Math.PI : 0);
        reqs.push({
          x: to3DX(v.x) + Math.cos(yaw) * 2.6,
          y: 0.85,
          z: to3DZ(v.y) - Math.sin(yaw) * 2.6,
          color: '#FEF08A', intensity: 1.15, distance: 8.0, score: 8,
        });
      }
    }
  }

  reqs.sort((a, b) => b.score - a.score);
  for (let i = 0; i < DYNAMIC_3D_LIGHT_COUNT; i++) {
    const pl = this.dynamicLights[i];
    const r = reqs[i];
    if (r) {
      pl.position.set(r.x, r.y, r.z);
      pl.color.set(r.color);
      pl.intensity = r.intensity;
      pl.distance = r.distance;
    } else {
      pl.intensity = 0.0;
    }
  }
}

