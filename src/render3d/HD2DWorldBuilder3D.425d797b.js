/**
 * HD2DWorldBuilder3D — V31 三大剧本 160m×112m 无缝多街区大地图构建器
 *
 * V31 核心升级：
 * 1. 彻底根治 WebGL Context Lost 显存泄漏：追踪并精确释放每张大地图动态生成的非缓存大纹理（如 5120×3584 地面贴图与天际线贴图），
 *    同时绝不误删 HD2DTextures 共享缓存池贴图，确保无限次切图/进出自由漫游显存零增长。
 * 2. 重新设计修仙中央【九霄太极星盘剑阵】：
 *    - 彻底取消原 0.42m 凸起八角台（消除角色腿部没入台面的穿模）与无碰撞浮空细柱；
 *    - 采用齐平嵌地式白玉星盘阵基 + 三层逆向旋转 16px/m 像素发光星轨符环（外环二十四星宿、中环先天八卦、内环阴阳太极阵眼）；
 *    - 四角立起带真实物理碰撞体（与 SceneRenderer 障碍物严格对齐）的【四象镇阵剑碑】与高空环绕御剑阵（y=4.3m），恢弘且零穿模。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import {
  canvasToPixelTexture,
  createPagodaRoofTexture,
  createSkyscraperTexture,
  createWaterfallTexture,
  createCelestialFormationRingTexture,
  createCarvedStoneTexture,
  createMetalPixelTexture,
  createNeonSignTexture,
  createVolumetricCloudMistTexture,
  createTyndallShaftTexture,
  createPixelSmokePuffTexture,
} from './HD2DTextures.e67b1d15.js';
import { pixelMat } from './PixelArtMaterial3D.18ff8549.js';
import {
  build3DCarGroup,
  build3DScooterGroup,
  build3DBicycleGroup,
  buildInteractiveProp3D,
  buildTrafficSignalGantry3D,
  buildBusShelter3D,
  buildArchedBridge3D,
  buildGrandArchway3D,
  buildBenchAndBin3D,
  buildXianxiaBeast3D,
  animateXianxiaBeast3D,
  animateCagedCreature3D,
  buildXianxiaTreasure3D,
} from './PropsAndBeasts3D.3202214a.js';
import { EnterableBuildingManager3D } from './EnterableBuildings3D.d8edfa86.js';
import { InteractiveLitGrass3D } from './InteractiveGrassAndCrowd3D.ff54384c.js';
import { WaterPixelRaytracer3D } from './WaterPixelRaytracer3D.a0c38a42.js';
import { MountainPeaks3D, getElevationPxAt } from './MountainPeaks3D.b1438b47.js';
import { CritterEcologyManager3D } from './Critters3D.55ea5e8e.js';
import {
  synthesizeProceduralBuildingsForBlueprint,
  paintProceduralAutotiledTerrain,
  buildProcedural3DCurbs,
  buildUtilityPolesAndPowerLines3D,
} from './ProceduralWorldPCG.94387579.js';
import { MultiFloorInteriorManager3D } from './MultiFloorInterior3D.bc568b5e.js';

export const PX_PER_UNIT = 32; // 32 world px = 1.0 Three.js meter (5120x3584 => 160m x 112m)

export function to3DX(px) { return px / PX_PER_UNIT; }
export function to3DZ(py) { return py / PX_PER_UNIT; }
export function isIndoorEpisode() { return false; }
export function toonMat(opts = {}) { return pixelMat(opts); }

export {
  build3DCarGroup,
  build3DScooterGroup,
  build3DBicycleGroup,
};


import { buildRealistic3DFloorCanvas } from './world/WorldFloorCanvas3D.46f0a16a.js';
import {
  buildUrbanParkFountain3D,
  buildXianxiaCentralBaguaAltar3D,
  buildHorrorCentralClockMonument3D,
  buildUrbanHorizon3D,
  buildXianxiaHorizon3D,
  buildHorrorHorizon3D,
  buildSecondaryPixelAmbience,
} from './world/WorldLandmarksAndHorizons3D.934e0fcd.js';

export class HD2DWorldBuilder3D {
  constructor() {
    this.animatedNodes = [];
    this.propMeshes = new Map();
    this.beastNodes = [];
    this.treasureNodes = [];
    this.staticLightNodes = [];
    this.waterfallTextures = [];
    this.ownedTextures = [];
    this.buildingManager = new EnterableBuildingManager3D();
    this.multiFloorInterior = new MultiFloorInteriorManager3D();
    this.interactiveGrass = new InteractiveLitGrass3D();
    this.critterManager = new CritterEcologyManager3D();
    this.waterRaytracer = null;
    this.mountainPeaks = null;
    this.blueprint = null;
    this.worldW_M = 160;
    this.worldH_M = 112;
  }

  disposeGroup(root) {
    this.buildingManager.clear();
    this.multiFloorInterior.exitBuilding();
    this.interactiveGrass.dispose();
    this.critterManager.clear();
    if (this.waterRaytracer) {
      this.waterRaytracer.dispose();
      this.waterRaytracer = null;
    }
    if (this.mountainPeaks) {
      this.mountainPeaks.dispose();
      this.mountainPeaks = null;
    }
    for (const tex of this.ownedTextures) {
      tex?.dispose?.();
    }
    this.ownedTextures = [];
    if (!root) return;
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !m.userData?.sharedPixelMat) m.dispose();
        }
      }
    });
    while (root.children.length) root.remove(root.children[0]);
    this.animatedNodes = [];
    this.propMeshes.clear();
    this.beastNodes = [];
    this.treasureNodes = [];
    this.staticLightNodes = [];
    this.waterfallTextures = [];
  }

  build(worldGroup, {
    sceneId,
    blueprint,
    theme,
    groundCanvas,
    worldW = 5120,
    worldH = 3584,
    props = [],
    lights = [],
  }) {
    this.disposeGroup(worldGroup);

    const W = worldW / PX_PER_UNIT; // 160m
    const H = worldH / PX_PER_UNIT; // 112m
    this.worldW_M = W;
    this.worldH_M = H;
    this.blueprint = blueprint;

    // 1. Clean Realistic 16px/m (2560x1792 = 18.3MB DataTexture) Terrain & Road Network Plane
    const cleanFloor = buildRealistic3DFloorCanvas(groundCanvas, sceneId, blueprint, worldW, worldH);
    const groundTex = canvasToPixelTexture(cleanFloor);
    this.ownedTextures.push(groundTex);
    const groundGeo = new THREE.PlaneGeometry(W, H, 32, 24);
    groundGeo.rotateX(-Math.PI * 0.5);
    const groundMesh = new THREE.Mesh(groundGeo, toonMat({ map: groundTex, isGround: true, unique: true }));
    groundMesh.userData.skipNormalPass = true;
    groundMesh.position.set(W * 0.5, 0, H * 0.5);
    groundMesh.receiveShadow = true;
    worldGroup.add(groundMesh);

    // 2. Procedural CGA Compact 3D Buildings + 3D Stepped Curbs + 3D Utility Poles & Catenary Power Lines!
    const pcgBuildings = synthesizeProceduralBuildingsForBlueprint(blueprint, sceneId);
    this.buildingManager.buildAll(worldGroup, pcgBuildings, sceneId);
    buildProcedural3DCurbs(worldGroup, sceneId);
    const { powerLinePerches } = buildUtilityPolesAndPowerLines3D(worldGroup, sceneId, pcgBuildings);

    // 3. Central 3D District Landmarks + Distant 3D Horizons
    if (sceneId === 'ep02_cultivation_sys') {
      this._buildXianxiaCentralBaguaAltar3D(worldGroup);
      this._buildXianxiaHorizon3D(worldGroup, W);
    } else if (sceneId === 'ep03_rule_horror') {
      this._buildHorrorCentralClockMonument3D(worldGroup);
      this._buildHorrorHorizon3D(worldGroup, W);
    } else {
      this._buildUrbanParkFountain3D(worldGroup);
      this._buildUrbanHorizon3D(worldGroup, W);
    }

    // 4. 3D Urban & Sect Infrastructure
    for (const inf of blueprint?.infrastructure3D || []) {
      let node = null;
      if (inf.kind === 'traffic_gantry') {
        node = buildTrafficSignalGantry3D(inf.yaw || 0);
      } else if (inf.kind === 'bus_shelter') {
        node = buildBusShelter3D();
      } else if (inf.kind === 'arched_bridge') {
        node = buildArchedBridge3D(inf.wM || 6.0, inf.dM || 4.2, inf.style || 'jade');
        if (inf.rotate90) node.rotation.y = Math.PI * 0.5;
      } else if (inf.kind === 'grand_archway') {
        node = buildGrandArchway3D(inf.spanM || 7.6, sceneId, inf.label || '', inf.yaw || 0);
      } else if (inf.kind === 'bench_bin') {
        node = buildBenchAndBin3D();
      }
      if (node) {
        node.position.set(to3DX(inf.x), 0, to3DZ(inf.y));
        worldGroup.add(node);
      }
    }

    // 4b. 3D Elevated Mountain Peaks & Walk-In Cave Grottoes
    this.mountainPeaks = new MountainPeaks3D({ blueprint, sceneId });
    worldGroup.add(this.mountainPeaks.group);

    // 4c. 16px/m 3D Pixel Ray-Traced Water Pools & 16-Wave Ripple Physics
    this.waterRaytracer = new WaterPixelRaytracer3D({ blueprint, sceneId });
    worldGroup.add(this.waterRaytracer.group);

    // 5. Destructible/Interactive 3D Props
    for (const pr of props) {
      const node = buildInteractiveProp3D(pr, sceneId, this.animatedNodes);
      if (node) {
        const elevM = getElevationPxAt(blueprint, pr.x, pr.y) / PX_PER_UNIT;
        node.userData.baseElevM = elevM;
        node.position.set(to3DX(pr.x), elevM, to3DZ(pr.y));
        worldGroup.add(node);
        this.propMeshes.set(pr.id, node);
      }
    }

    // 6. Xianxia 8-Way Discrete Pixel Mythical Beasts & 3D Floating Immortal Treasures
    for (const bst of blueprint?.beasts3D || []) {
      const mesh = buildXianxiaBeast3D(bst.kind, bst);
      const bstElevM = getElevationPxAt(blueprint, bst.x, bst.y) / PX_PER_UNIT;
      mesh.position.set(to3DX(bst.x), bstElevM, to3DZ(bst.y));
      worldGroup.add(mesh);
      this.beastNodes.push({
        spec: bst,
        mesh,
        x: bst.x,
        y: bst.y,
        homeX: bst.x,
        homeY: bst.y,
        roamAngle: ((bst.x * 0.017 + bst.y * 0.011) % (Math.PI * 2)),
        vx: bst.patrol ? (bst.facing >= 0 ? (bst.patrolSpeed || 24) : -(bst.patrolSpeed || 24)) : 0,
        vy: 0,
        z: 0,
        vz: 0,
        flying: false,
        excitedTimer: 0,
        facing: bst.facing || 1,
        phase: (bst.x * 0.01) % 6.28,
      });
    }

    for (const tr of blueprint?.treasures3D || []) {
      const mesh = buildXianxiaTreasure3D(tr.style, tr.color);
      const trElevM = getElevationPxAt(blueprint, tr.x, tr.y) / PX_PER_UNIT;
      mesh.position.set(to3DX(tr.x), trElevM, to3DZ(tr.y));
      worldGroup.add(mesh);
      this.treasureNodes.push({
        spec: tr,
        mesh,
        relic: mesh.userData.relic,
        phase: (tr.x * 0.013) % 6.28,
      });
    }

    // 6b. V34 N-Directional (8-Way) Procedural 2D Pixel Critters across Ground, Water, Roof Eaves/AC Units & Power Lines!
    this.critterManager.build(worldGroup, sceneId, blueprint, {
      catElevatedPaths: this.buildingManager.catElevatedPaths,
      eaveBirdPerches: this.buildingManager.eaveBirdPerches,
      powerLinePerches,
    });

    // 7. Interactive, Lit, Physics-Driven 3D Pixel Grass Field
    this.interactiveGrass.build(worldGroup, blueprint, theme);

    // 8. Register District & Cave Light Descriptors into Dynamic Pool (keeps NUM_POINT_LIGHTS strictly fixed -> ZERO Metal shader recompilation stalls!)
    for (const l of (lights || [])) {
      this.staticLightNodes.push({
        worldX: l.x,
        worldY: l.y,
        x: to3DX(l.x),
        y: 3.0,
        z: to3DZ(l.y),
        color: l.color || '#FACC15',
        intensity: (l.intensity || 0.8) * 0.85,
        distance: Math.max(8, ((l.r || 260) / PX_PER_UNIT) * 1.15),
        score: 11,
      });
    }
    for (const cl of (this.mountainPeaks?.caveLightSpecs || [])) {
      this.staticLightNodes.push(cl);
    }

    // 9. World-Space 3D Volumetric Mist, Tyndall God-Rays & Rising Pixel Steam/Incense
    this._buildSecondaryPixelAmbience(worldGroup, sceneId, W, H);
  }


  _buildUrbanParkFountain3D(worldGroup) {
    return buildUrbanParkFountain3D.call(this, worldGroup);
  }

  _buildXianxiaCentralBaguaAltar3D(worldGroup) {
    return buildXianxiaCentralBaguaAltar3D.call(this, worldGroup);
  }

  _buildHorrorCentralClockMonument3D(worldGroup) {
    return buildHorrorCentralClockMonument3D.call(this, worldGroup);
  }

  _buildUrbanHorizon3D(worldGroup, W) {
    return buildUrbanHorizon3D.call(this, worldGroup, W);
  }

  _buildXianxiaHorizon3D(worldGroup, W) {
    return buildXianxiaHorizon3D.call(this, worldGroup, W);
  }

  _buildHorrorHorizon3D(worldGroup, W) {
    return buildHorrorHorizon3D.call(this, worldGroup, W);
  }

  _buildSecondaryPixelAmbience(worldGroup, sceneId, W, H) {
    return buildSecondaryPixelAmbience.call(this, worldGroup, sceneId, W, H);
  }

  cutGrass(worldX, worldY, radiusPx = 128, opts = {}) {
    return this.interactiveGrass?.cutGrass?.(worldX, worldY, radiusPx, opts) || 0;
  }

  onCombatImpulse3D(x, y, radius) {
    for (const b of this.beastNodes) {
      if (b.spec.kind === 'spirit_crane' && !b.flying && Math.hypot(b.x - x, b.y - y) < radius + 160) {
        b.flying = true;
        b.vz = 85;
        b.vx = (b.x >= x ? 1 : -1) * 110;
        b.facing = b.vx >= 0 ? 1 : -1;
      }
    }
  }

  updateAnimations(dt, elapsed, engine, crowdAgents = []) {
    const steppedT = Math.floor(elapsed * 9.0) / 9.0;
    const props = engine?.props || [];

    this.interactiveGrass.update(dt, elapsed, engine, crowdAgents);

    for (const tex of this.waterfallTextures) {
      tex.offset.y = (steppedT * 1.4) % 1;
    }
    for (const node of this.animatedNodes) {
      if (node.kind === 'volumetric_mist') {
        node.tex.offset.x = (elapsed * node.speedX) % 1;
        node.tex.offset.y = (elapsed * node.speedY) % 1;
      } else if (node.kind === 'formation_ring') {
        node.mesh.rotation.y = steppedT * node.speed;
      } else if (node.kind === 'orbit_sword') {
        const a = steppedT * node.speed + node.angleOffset;
        node.mesh.position.set(
          Math.cos(a) * node.radius,
          node.baseY + Math.sin(steppedT * 2.6 + node.angleOffset) * 0.22,
          Math.sin(a) * node.radius
        );
        node.mesh.rotation.y = -a + Math.PI * 0.5;
      } else if (node.kind === 'tyndall_shaft') {
        node.mesh.position.x = node.baseX + Math.sin(elapsed * 0.45 + node.phase) * 0.35;
      } else if (node.kind === 'highway_car') {
        const maxX = node.maxX || 138;
        node.mesh.position.x += node.dir * node.speed * dt;
        if (node.dir > 0 && node.mesh.position.x > maxX) node.mesh.position.x = -14;
        if (node.dir < 0 && node.mesh.position.x < -14) node.mesh.position.x = maxX;
      } else if (node.kind === 'float_island') {
        node.mesh.position.y = node.baseY + Math.sin(steppedT * 1.1 + node.phase) * 0.45;
      } else if (node.kind === 'spin_float') {
        node.mesh.rotation.y = steppedT * 2.2 + node.phase;
        node.mesh.position.y = node.baseY + Math.sin(steppedT * 3.0 + node.phase) * 0.24;
      } else if (node.kind === 'sway') {
        node.mesh.rotation.z = Math.sin(steppedT * 2.4 + node.phase) * 0.07;
      } else if (node.kind === 'ferris') {
        node.mesh.rotation.z = steppedT * 0.16;
      } else if (node.kind === 'pixel_steam') {
        const cyc = ((steppedT * 0.48 + node.phase) % 1);
        node.mesh.position.set(
          node.baseX + Math.sin(steppedT * 2.2 + node.phase) * 0.42,
          node.baseY + cyc * 2.6,
          node.baseZ
        );
        const sc = 0.55 + cyc * 0.95;
        node.mesh.scale.set(sc, sc, 1);
      } else if (node.kind === 'caged_beast' || node.kind === 'caged_rabbit') {
        animateCagedCreature3D(node, steppedT, engine?.player);
      }
    }

    this.buildingManager.updateLivingBuildings(dt, elapsed, engine);
    this.critterManager.update(dt, steppedT, engine, this.blueprint, this.waterRaytracer);

    for (const b of this.beastNodes) {
      if (b.excitedTimer > 0) b.excitedTimer = Math.max(0, b.excitedTimer - dt);
      if (b.spec.patrol) {
        const pSpd = b.spec.patrolSpeed || 26;
        const rx = b.spec.patrolRange || 78;
        const ry = Math.round(rx * 0.48);
        if (b.flying) {
          b.x += b.vx * dt;
          b.y += (b.vy || 0) * dt;
          b.z += b.vz * dt;
          b.vz -= 34 * dt;
          if (b.z <= 0) {
            b.z = 0;
            b.flying = false;
          }
        } else {
          const omega = (pSpd / Math.max(36, rx)) * (b.spec.facing < 0 ? -1 : 1);
          b.roamAngle = (b.roamAngle || 0) + omega * dt;
          const nextX = b.homeX + Math.cos(b.roamAngle) * rx;
          const nextY = b.homeY + Math.sin(b.roamAngle) * ry;
          b.vx = (nextX - b.x) / Math.max(0.008, dt);
          b.vy = (nextY - b.y) / Math.max(0.008, dt);
          b.x = nextX;
          b.y = nextY;
          b.facing = b.vx >= 0 ? 1 : -1;
        }
        b.mesh.position.set(to3DX(b.x), (getElevationPxAt(this.blueprint, b.x, b.y) + b.z) / PX_PER_UNIT, to3DZ(b.y));
        b.mesh.rotation.y = 0;
      }
      animateXianxiaBeast3D(b.mesh, b, steppedT);
    }

    for (const tr of this.treasureNodes) {
      if (tr.relic) {
        tr.relic.rotation.y = steppedT * 1.9 + tr.phase;
        tr.relic.position.y = 1.85 + Math.sin(steppedT * 2.8 + tr.phase) * 0.22;
      }
    }

    if (this.mountainPeaks) {
      this.mountainPeaks.update(dt, elapsed);
      if (engine?.player) {
        this.mountainPeaks.updateCutaway(engine.player.x, engine.player.y);
      }
    }

    for (const pr of props) {
      const m = this.propMeshes.get(pr.id);
      if (!m) continue;
      m.visible = Boolean(pr.alive);
      if (pr.alive) {
        const shk = pr.hitShake > 0 ? Math.sin(elapsed * 55) * 0.12 : 0;
        const elevM = m.userData.baseElevM || 0;
        m.position.set(to3DX(pr.x) + shk, elevM, to3DZ(pr.y));
        m.rotation.z = pr.hitShake > 0 ? shk * 1.2 : 0;
      }
    }
  }
}
