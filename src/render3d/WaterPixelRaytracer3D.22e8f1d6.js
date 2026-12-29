/**
 * WaterPixelRaytracer3D — V32 16px/m 纹素空间 3D 像素光追水池 + 物理光追多级飞瀑 + 水花飞溅系统
 */
import * as THREE from '../../vendor/three.module.76dea815.js';
import { WORLD_TEXEL_DENSITY } from './PixelArtMaterial3D.d8230da1.js';
import {
  PX_PER_UNIT,
  MAX_RIPPLES,
  MAX_REFLECT_BOXES,
  MAX_POINT_LIGHTS,
  MAX_SPLASH_PARTICLES,
  to3DX,
  to3DZ,
  createPoolShaderMaterial,
  createWaterfallShaderMaterial,
} from './water/WaterShaders3D.83d787ae.js';
import {
  initReflectorBoxes,
  buildWaterPools,
  buildPhysicalWaterfalls,
} from './water/WaterGeometryBuilder3D.c7f31fe9.js';
import { sampleShanghaiRiverAt, sampleShanghaiCoastAt } from '../data/shanghaiGeography.3c838d1e.js';

export class WaterPixelRaytracer3D {
  constructor({ blueprint, sceneId = 'ep01_dragon_king' } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'WaterPixelRaytracer3D';
    this.sceneId = sceneId;
    this.pools = [];
    this.materials = [];
    this.ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i++) {
      this.ripples.push({ x: -9999, z: -9999, age: 99, amp: 0 });
    }
    this.rippleCursor = 0;
    this.waterfallSources = [];
    this.waterfallEmitters = [];
    this.mistNodes = [];
    this.ownedMistTextures = [];
    this.waterfallTimer = 0;
    this.sprayTimer = 0;
    this.heroWakeTimer = 0;
    this.lotusNodes = [];

    this.sharedUniforms = {
      uTime: { value: 0 },
      uTexelDensity: { value: WORLD_TEXEL_DENSITY },
      uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
      uSunColor: { value: new THREE.Color('#FFF4D6') },
      uRipples: {
        value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(-9999, -9999, 99, 0)),
      },
      uReflectBoxMin: {
        value: Array.from({ length: MAX_REFLECT_BOXES }, () => new THREE.Vector4(0, -999, 0, 0)),
      },
      uReflectBoxMax: {
        value: Array.from({ length: MAX_REFLECT_BOXES }, () => new THREE.Vector4(0, -998, 0, 0)),
      },
      uReflectBoxCol: {
        value: Array.from({ length: MAX_REFLECT_BOXES }, () => new THREE.Vector4(0.3, 0.35, 0.45, 0.0)),
      },
      uReflectBoxCount: { value: 0 },
      uPointLightPos: {
        value: Array.from({ length: MAX_POINT_LIGHTS }, () => new THREE.Vector4(0, -999, 0, 1)),
      },
      uPointLightCol: {
        value: Array.from({ length: MAX_POINT_LIGHTS }, () => new THREE.Vector3(0, 0, 0)),
      },
      uHeroPos: { value: new THREE.Vector4(-9999, 0, -9999, 1.55) },
      uHeroCol: { value: new THREE.Color('#38BDF8') },
    };

    this._initReflectorBoxes(blueprint, sceneId);
    this._buildWaterPools(blueprint, sceneId);
    this._buildPhysicalWaterfalls(blueprint, sceneId);
    this._initSplashParticles();
  }


  _initReflectorBoxes(blueprint, sceneId) {
    return initReflectorBoxes.call(this, blueprint, sceneId);
  }

  _createPoolShaderMaterial(preset, poolBoundsVec4, depthM, useVertexEdgeDist = false, useEstuaryBlend = false) {
    return createPoolShaderMaterial.call(this, preset, poolBoundsVec4, depthM, useVertexEdgeDist, useEstuaryBlend);
  }

  _createWaterfallShaderMaterial(preset, widthM, heightM, splitterNormX = 0.46) {
    return createWaterfallShaderMaterial.call(this, preset, widthM, heightM, splitterNormX);
  }

  _buildWaterPools(blueprint, sceneId) {
    return buildWaterPools.call(this, blueprint, sceneId);
  }

  _buildPhysicalWaterfalls(blueprint, sceneId) {
    return buildPhysicalWaterfalls.call(this, blueprint, sceneId);
  }

  _initSplashParticles() {
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    this.splashInst = new THREE.InstancedMesh(geo, mat, MAX_SPLASH_PARTICLES);
    this.splashInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.splashInst.userData.skipNormalPass = true;
    this.splashInst.frustumCulled = false;

    const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
    const white = new THREE.Color('#E0F7FF');
    for (let i = 0; i < MAX_SPLASH_PARTICLES; i++) {
      this.splashInst.setMatrixAt(i, zeroM);
      this.splashInst.setColorAt(i, white);
    }
    this.splashInst.instanceMatrix.needsUpdate = true;
    if (this.splashInst.instanceColor) this.splashInst.instanceColor.needsUpdate = true;
    this.group.add(this.splashInst);

    this.splashes = [];
    this._dummy = new THREE.Object3D();
    this._tmpColor = new THREE.Color();
  }

  _spawnDroplet3D(x, y, z, vx, vy, vz, floorY, colorHex, scale = 1.0) {
    if (this.splashes.length >= MAX_SPLASH_PARTICLES) this.splashes.shift();
    this.splashes.push({
      x,
      y,
      z,
      vx,
      vy,
      vz,
      floorY,
      life: (0.42 + Math.random() * 0.30) * scale,
      maxLife: 0.72 * scale,
      color: colorHex,
    });
  }

  findPoolAt(worldX, worldY, marginPx = 12) {
    if (this.sceneId === 'ep01_dragon_king') {
      const hit = sampleShanghaiRiverAt(worldX, worldY, marginPx);
      if (hit.inWater) {
        return this.pools.find((p) => p.id === hit.bodyId) || this.pools[0] || null;
      }
      const coast = sampleShanghaiCoastAt(worldX, worldY);
      if (coast.isOcean || coast.distFromShorePx <= marginPx) {
        return { id: 'shanghai_ocean', x0: -200, z0: -180, wM: 640, dM: 520, surfaceY: 0.035, foamHex: '#E0F7FF' };
      }
      return null;
    }
    for (const p of this.pools) {
      if (
        worldX >= p.x - marginPx &&
        worldX <= p.x + p.w + marginPx &&
        worldY >= p.y - marginPx &&
        worldY <= p.y + p.h + marginPx
      ) {
        return p;
      }
    }
    return null;
  }

  triggerRipple(worldX, worldY, strength = 1.0, { spawnSplash = true, dropletCount = 6 } = {}) {
    const pool = this.findPoolAt(worldX, worldY, 64);
    if (!pool) return false;

    const x3D = THREE.MathUtils.clamp(to3DX(worldX), pool.x0 + 0.15, pool.x0 + pool.wM - 0.15);
    const z3D = THREE.MathUtils.clamp(to3DZ(worldY), pool.z0 + 0.15, pool.z0 + pool.dM - 0.15);

    const slot = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % MAX_RIPPLES;
    slot.x = x3D;
    slot.z = z3D;
    slot.age = 0.01;
    slot.amp = Math.min(2.2, Math.max(0.2, strength));

    if (spawnSplash && dropletCount > 0) {
      const colHex = pool.foamHex || '#E0F7FF';
      for (let i = 0; i < dropletCount; i++) {
        const ang = (Math.PI * 2 * i) / dropletCount + Math.random() * 0.5;
        const spd = (0.9 + Math.random() * 1.9) * Math.sqrt(strength);
        this._spawnDroplet3D(
          x3D + (Math.random() - 0.5) * 0.25,
          pool.surfaceY + 0.08,
          z3D + (Math.random() - 0.5) * 0.25,
          Math.cos(ang) * spd,
          (2.1 + Math.random() * 2.4) * Math.min(1.8, 0.7 + strength * 0.5),
          Math.sin(ang) * spd,
          pool.surfaceY,
          colHex,
          1.0
        );
      }
    }
    return true;
  }

  triggerExplosionWave(worldX, worldY, radiusPx = 180, strength = 1.65) {
    for (const pool of this.pools) {
      const clampedX = Math.max(pool.x, Math.min(pool.x + pool.w, worldX));
      const clampedY = Math.max(pool.y, Math.min(pool.y + pool.h, worldY));
      const d = Math.hypot(worldX - clampedX, worldY - clampedY);
      if (d <= radiusPx + 42) {
        const falloff = Math.max(0.35, 1 - d / (radiusPx + 60));
        this.triggerRipple(clampedX, clampedY, strength * falloff, {
          spawnSplash: true,
          dropletCount: Math.round(10 * falloff) + 4,
        });
      }
    }
  }

  update(dt, {
    time = 0,
    sunDir = null,
    sunColor = null,
    pointLights = [],
    hero = null,
  } = {}) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.sharedUniforms.uTime.value = time;
    if (sunDir) this.sharedUniforms.uSunDir.value.copy(sunDir).normalize();
    if (sunColor) this.sharedUniforms.uSunColor.value.copy(sunColor);

    for (let i = 0; i < MAX_POINT_LIGHTS; i++) {
      const pl = pointLights[i];
      if (pl && pl.visible && pl.intensity > 0.02) {
        this.sharedUniforms.uPointLightPos.value[i].set(
          pl.position.x,
          pl.position.y,
          pl.position.z,
          Math.max(2.5, pl.distance || 8.0)
        );
        this.sharedUniforms.uPointLightCol.value[i].set(
          pl.color.r * Math.min(2.2, pl.intensity * 0.45),
          pl.color.g * Math.min(2.2, pl.intensity * 0.45),
          pl.color.b * Math.min(2.2, pl.intensity * 0.45)
        );
      } else {
        this.sharedUniforms.uPointLightPos.value[i].set(0, -999, 0, 1);
        this.sharedUniforms.uPointLightCol.value[i].set(0, 0, 0);
      }
    }

    if (hero) {
      const hx3 = to3DX(hero.x);
      const hz3 = to3DZ(hero.y);
      const hy3 = ((hero.zLiftPx || 0) + (hero.elevationPx || 0)) / PX_PER_UNIT;
      this.sharedUniforms.uHeroPos.value.set(hx3, hy3, hz3, hero.activeMount ? 2.1 : 1.65);

      this.heroWakeTimer -= safeDt;
      if (this.heroWakeTimer <= 0) {
        const speed = Math.hypot(hero.vx || 0, hero.vy || 0);
        if (speed > 28 && this.findPoolAt(hero.x, hero.y, 18)) {
          this.triggerRipple(hero.x, hero.y, hero.activeMount ? 0.85 : 0.55, {
            spawnSplash: true,
            dropletCount: hero.activeMount ? 5 : 3,
          });
          this.heroWakeTimer = hero.activeMount ? 0.11 : 0.2;
        }
      }
    }

    // 1. Continuous Waterfall Plunge Ripples into Physical Water Pools
    if (this.waterfallSources.length > 0 || this.waterfallEmitters.length > 0) {
      this.waterfallTimer -= safeDt;
      if (this.waterfallTimer <= 0) {
        this.waterfallTimer = 0.22;
        for (const wf of this.waterfallSources) {
          this.triggerRipple(
            wf.worldX + (Math.random() - 0.5) * 44,
            wf.worldY + (Math.random() - 0.5) * 24,
            1.12,
            { spawnSplash: true, dropletCount: 5 }
          );
        }
      }

      // 2. High-Frequency Two-Tier 3D Pixel Waterfall Splash Droplet Spray!
      this.sprayTimer -= safeDt;
      if (this.sprayTimer <= 0) {
        this.sprayTimer = 0.055;
        for (const em of this.waterfallEmitters) {
          // Only emit high-rate droplets if hero/camera is within ~55m to keep 60FPS!
          if (hero && Math.abs(to3DX(hero.x) - em.cx) > 58) continue;

          // Tier A: Base plunge fountain spray leaping out across the pool
          for (let k = 0; k < 3; k++) {
            const sx = em.cx + (Math.random() - 0.5) * em.widthM * 1.15;
            const sz = em.zImpact + (Math.random() - 0.3) * 0.45;
            const col = k === 0 ? '#FFFFFF' : (k === 1 ? em.foamHex : em.causticHex);
            this._spawnDroplet3D(
              sx,
              0.14 + Math.random() * 0.18,
              sz,
              (Math.random() - 0.5) * 2.4,
              2.6 + Math.random() * 2.9,
              em.dirZ * (0.8 + Math.random() * 2.2),
              0.05,
              col,
              1.05
            );
          }

          // Tier B: Mid-cliff wet boulder splitter spray arcing outward!
          this._spawnDroplet3D(
            em.splitX + (Math.random() - 0.5) * 0.4,
            em.splitY + 0.1,
            em.splitZ,
            (Math.random() > 0.5 ? 1 : -1) * (1.1 + Math.random() * 1.5),
            1.2 + Math.random() * 1.6,
            em.dirZ * (0.9 + Math.random() * 1.4),
            0.05,
            '#FFFFFF',
            0.95
          );
        }
      }
    }

    // 3. Animate Billowing 3D Pixel Volumetric Waterfall Mist & Tyndall Light Shafts!
    const steppedT = Math.floor(time * 12) / 12;
    for (const mn of this.mistNodes) {
      if (mn.kind === 'carpet') {
        mn.tex.offset.y = -(time * 0.18) % 1;
        mn.tex.offset.x = Math.sin(time * 0.35 + mn.phase) * 0.08;
      } else if (mn.kind === 'puff') {
        const cyc = (steppedT * 0.52 + mn.phase) % 1;
        mn.mesh.position.set(
          mn.baseX + Math.sin(steppedT * 2.1 + mn.phase) * 0.38,
          mn.baseY + cyc * 1.65,
          mn.baseZ + mn.dirZ * cyc * 1.45
        );
        const sc = 0.72 + cyc * 1.15;
        mn.mesh.scale.set(sc, sc * 0.88, 1);
        mn.mat.opacity = Math.sin(cyc * Math.PI) * 0.56;
      } else if (mn.kind === 'shaft') {
        mn.mesh.position.x = mn.baseX + Math.sin(time * 0.65 + mn.phase) * 0.28;
      }
    }

    // 4. Advance 16 physical wave ripples
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = this.ripples[i];
      if (r.amp > 0.005) {
        r.age += safeDt;
        if (r.age > 3.6) r.amp = 0;
      }
      this.sharedUniforms.uRipples.value[i].set(r.x, r.z, r.age, r.amp);
    }

    const lotusT = Math.floor(time * 10) / 10;
    for (const item of this.lotusNodes) {
      item.node.position.y = item.baseY + Math.sin(lotusT * 2.4 + item.phase) * 0.025;
    }

    // 5. Update 3D pixel water splash droplets
    let activeCount = 0;
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.life -= safeDt;
      if (sp.life <= 0) {
        this.splashes.splice(i, 1);
        continue;
      }
      sp.vy -= 10.5 * safeDt;
      sp.x += sp.vx * safeDt;
      sp.y += sp.vy * safeDt;
      sp.z += sp.vz * safeDt;
      if (sp.y < sp.floorY) {
        this.splashes.splice(i, 1);
        continue;
      }

      const s = Math.max(0.35, sp.life / sp.maxLife);
      this._dummy.position.set(
        Math.round(sp.x * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY,
        Math.round(sp.y * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY,
        Math.round(sp.z * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY
      );
      this._dummy.scale.setScalar(s);
      this._dummy.updateMatrix();
      this.splashInst.setMatrixAt(activeCount, this._dummy.matrix);
      this._tmpColor.set(sp.color);
      this.splashInst.setColorAt(activeCount, this._tmpColor);
      activeCount++;
    }

    this._dummy.scale.setScalar(0);
    this._dummy.updateMatrix();
    for (let i = activeCount; i < MAX_SPLASH_PARTICLES; i++) {
      this.splashInst.setMatrixAt(i, this._dummy.matrix);
    }
    this.splashInst.instanceMatrix.needsUpdate = true;
    if (this.splashInst.instanceColor) this.splashInst.instanceColor.needsUpdate = true;
  }

  dispose() {
    for (const tex of this.ownedMistTextures) {
      tex?.dispose?.();
    }
    this.ownedMistTextures = [];
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !m.userData?.sharedPixelMat) m.dispose();
        }
      }
    });
  }
}
