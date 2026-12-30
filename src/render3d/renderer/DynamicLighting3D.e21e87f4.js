/**
 * DynamicLighting3D — V38 三大剧本差异化氛围全局光照与 6 路动态 3D 点光源优先级调度器
 *
 * 严格对标 3 张 Nano Banana 场景氛围参考图（同时死守 DYNAMIC_3D_LIGHT_COUNT = 6 零 Shader 重编译卡顿！）：
 * 1. 都市（ep01_dragon_king）：清透暖阳晴空金辉（Fresh Golden-Hour Daylight）+ 街巷暖黄灯火烟火气；
 * 2. 仙侠（ep02_cultivation_sys）：世外桃源晨曦金光穿云 + 青玉碧霭仙气氤氲（Shangri-La Celadon Mist）；
 * 3. 怪谈（ep03_rule_horror）：深渊午夜高反差幽闭暗调（Chiaroscuro Midnight Fog）+ 病态冷青手电/地铁幽光与猩红血字警灯碰撞。
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { PX_PER_UNIT, to3DX, to3DZ } from '../HD2DWorldBuilder3D.d013ea61.js';
import { INTERIOR_CENTER_X, INTERIOR_CENTER_Y } from '../MultiFloorInterior3D.077999d7.js';

export const DYNAMIC_3D_LIGHT_COUNT = 6;

export function configureLightingForScene(sceneId) {
  if (sceneId === 'ep02_cultivation_sys') {
    this.scene.background = new THREE.Color('#84D6D2');
    this.scene.fog = new THREE.FogExp2('#8EDCD6', 0.0030);
    this.ambientLight.color.set('#84C8C6');
    this.ambientLight.intensity = 0.48;
    this.hemiLight.color.set('#EEFFFD');
    this.hemiLight.groundColor.set('#23564E');
    this.hemiLight.intensity = 0.72;
    this.keyLight.color.set('#FFF3C4');
    this.keyLight.intensity = 1.56;
  } else if (sceneId === 'ep03_rule_horror') {
    this.scene.background = new THREE.Color('#060A14');
    this.scene.fog = new THREE.FogExp2('#080D1B', 0.0056);
    this.ambientLight.color.set('#3A4C6E');
    this.ambientLight.intensity = 0.36;
    this.hemiLight.color.set('#516D94');
    this.hemiLight.groundColor.set('#0B101C');
    this.hemiLight.intensity = 0.46;
    this.keyLight.color.set('#8FAFD4');
    this.keyLight.intensity = 0.86;
  } else {
    // Rich Golden-Hour Miniature Diorama Lighting (low warm amber sun vs deep twilight-blue sky shadows)
    this.scene.background = new THREE.Color('#6E90B4');
    this.scene.fog = new THREE.FogExp2('#CFAF8C', 0.0017);
    this.ambientLight.color.set('#4D668E');
    this.ambientLight.intensity = 0.10;
    this.hemiLight.color.set('#7EA9DF');
    this.hemiLight.groundColor.set('#6E4B32');
    this.hemiLight.intensity = 0.52;
    this.keyLight.color.set('#FFC478');
    this.keyLight.intensity = 3.45;
    if (this.fillLight) {
      this.fillLight.color.set('#6392CA');
      this.fillLight.intensity = 0.18;
    }
  }
}

export function syncDynamic3DLights(engine, insideBuilding = null, inPocketInterior = false) {
  const reqs = [];

  if (inPocketInterior) {
    const cx = to3DX(INTERIOR_CENTER_X);
    const cz = to3DZ(INTERIOR_CENTER_Y);
    const col1F = this.sceneId === 'ep03_rule_horror' ? '#67E8F9'
      : this.sceneId === 'ep02_cultivation_sys' ? '#99F6E4' : '#FFE0A3';
    const col2F = this.sceneId === 'ep03_rule_horror' ? '#FB7185'
      : this.sceneId === 'ep02_cultivation_sys' ? '#FDE047' : '#38BDF8';
    reqs.push(
      { x: cx - 1.8, y: 2.3, z: cz + 1.4, color: col1F, intensity: 1.55, distance: 13.5, score: 90 },
      { x: cx + 0.6, y: 4.6, z: cz - 1.8, color: col2F, intensity: 1.35, distance: 12.5, score: 88 }
    );
  }

  const finaleSpot = engine.finaleDirector?.getSpotlight?.();
  if (finaleSpot && !inPocketInterior) {
    reqs.push({
      x: to3DX(finaleSpot.x),
      y: 2.3,
      z: to3DZ(finaleSpot.y) + 0.4,
      color: finaleSpot.color,
      intensity: finaleSpot.intensity,
      distance: finaleSpot.distance || 14.0,
      score: 98,
    });
  }

  const choiceAura = engine.choiceDirector?.getAuraLight?.();
  if (choiceAura && engine.player) {
    reqs.push({
      x: to3DX(engine.player.x),
      y: 2.1,
      z: to3DZ(engine.player.y) + 0.5,
      color: choiceAura.color,
      intensity: choiceAura.intensity,
      distance: 12.0,
      score: 95,
    });
  }

  if (engine.player) {
    const isHorror = this.sceneId === 'ep03_rule_horror';
    const flashlightOff = Boolean(engine.gameplayState?.horror?.flashlightOff);
    const col = this.sceneId === 'ep02_cultivation_sys' ? '#5EEAD4' : (isHorror ? '#A5F3FC' : '#FDE68A');
    reqs.push({
      x: to3DX(engine.player.x),
      y: 1.85,
      z: to3DZ(engine.player.y) + 0.35,
      color: col,
      intensity: isHorror ? (flashlightOff ? 0.22 : 0.86) : 0.68,
      distance: isHorror ? (flashlightOff ? 4.5 : 8.2) : 8.2,
      score: isHorror ? 18 : 12,
    });
  }

  for (const ex of (engine.explosions3D || [])) {
    const ratio = Math.max(0, 1 - ex.age / Math.max(0.1, ex.maxAge));
    reqs.push({
      x: to3DX(ex.x),
      y: ((ex.z || 0) / PX_PER_UNIT) + 1.45,
      z: to3DZ(ex.y),
      color: ex.fireColor || '#FF9E44',
      intensity: 2.35 * ratio,
      distance: 10.5,
      score: 72 * ratio,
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
        color: fx.color || '#38BDF8', intensity: 3.0 * ratio, distance: 12.0, score: 30,
      });
    } else if (fx.kind === 'crescent_slash' || fx.kind === 'shockwave' || fx.kind === 'gold_boom' || fx.kind === 'flame_cone') {
      reqs.push({
        x: to3DX(fx.x), y: 1.15, z: to3DZ(fx.y),
        color: fx.color || '#FB923C', intensity: 1.9 * ratio, distance: 7.5, score: 22 * ratio,
      });
    } else if (fx.kind === 'hit_spark') {
      reqs.push({
        x: to3DX(fx.x), y: 1.0, z: to3DZ(fx.y),
        color: fx.color || '#FACC15', intensity: 1.3 * ratio, distance: 5.5, score: 14 * ratio,
      });
    }
  }

  for (let i = 0; i < Math.min(3, engine.projectiles.length); i++) {
    const pr = engine.projectiles[i];
    reqs.push({
      x: to3DX(pr.x), y: 0.95, z: to3DZ(pr.y),
      color: pr.color || '#38BDF8', intensity: 1.30, distance: 6.0, score: 12,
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
          x: to3DX(v.x) + Math.cos(yaw) * 2.2,
          y: 0.78,
          z: to3DZ(v.y) - Math.sin(yaw) * 2.2,
          color: '#FEF08A', intensity: 1.10, distance: 7.5, score: 8,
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
