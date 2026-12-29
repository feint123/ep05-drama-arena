/**
 * HD2DWorldBuilder3D — V38 三大剧本 160m×112m 实景大地图 + 320m×260m 无缝全景延展构建器
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import {
  canvasToPixelTexture,
} from './HD2DTextures.8b95352e.js';
import { pixelMat } from './PixelArtMaterial3D.d8230da1.js';
import { createShanghaiGroundPbrMaps } from './textures/ShanghaiPbrMaps3D.1e9357be.js';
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
} from './PropsAndBeasts3D.4863b0f5.js';
import { EnterableBuildingManager3D } from './EnterableBuildings3D.8b752afd.js';
import { InteractiveLitGrass3D } from './InteractiveGrassAndCrowd3D.10724a45.js';
import { WaterPixelRaytracer3D } from './WaterPixelRaytracer3D.22e8f1d6.js';
import { MountainPeaks3D, getElevationPxAt } from './MountainPeaks3D.5eb08efc.js';
import { CritterEcologyManager3D } from './Critters3D.6605381e.js';
import {
  synthesizeProceduralBuildingsForBlueprint,
  buildProcedural3DCurbs,
  buildUtilityPolesAndPowerLines3D,
} from './ProceduralWorldPCG.1e0901ed.js';
import { MultiFloorInteriorManager3D } from './MultiFloorInterior3D.0fc8c2cc.js';
import { batchStaticMeshesInGroup } from './StaticGeometryBatcher3D.a0273846.js';
import { buildRealistic3DFloorCanvas } from './world/WorldFloorCanvas3D.aa6fe055.js';
import {
  buildUrbanParkFountain3D,
  buildXianxiaCentralBaguaAltar3D,
  buildHorrorCentralClockMonument3D,
  buildUrbanHorizon3D,
  buildXianxiaHorizon3D,
  buildHorrorHorizon3D,
  buildSecondaryPixelAmbience,
} from './world/WorldLandmarksAndHorizons3D.6fbf9303.js';
import { buildAllModularLandmarksAndInfra3D } from './world/ModularLandmarksAndInfra3D.073a3705.js';
import { buildBespokeHeroLandmarksAndBorders3D } from './world/BespokeHeroLandmarks3D.1dbb762a.js';
import { buildShanghaiMultiMaterialSurfaces3D } from './world/ShanghaiRoadAndSurfaceBuilder3D.9ff360c8.js';
import { ShanghaiCoastalOcean3D } from './world/ShanghaiCoastalOcean3D.eedcc777.js';
import { WorldChunkStreamer3D } from './world/WorldChunkStreamer3D.777964e1.js';
import {
  invalidateShanghaiHydrations,
  updateCruiseLedVisuals,
} from './models/BlenderShanghaiLandmarks3D.a09c58e2.js';
import { sampleHuangpuCruisePose, sampleShanghaiCoastAt } from '../data/shanghaiGeography.3c838d1e.js';
import { getYunhaiMegaLandmarkSpecs } from './world/ProceduralLandmarkAssembler3D.e9f6d86e.js';

export const PX_PER_UNIT = 32;

export function to3DX(px) { return px / PX_PER_UNIT; }
export function to3DZ(py) { return py / PX_PER_UNIT; }
export function isIndoorEpisode() { return false; }
export function toonMat(opts = {}) { return pixelMat(opts); }

export {
  build3DCarGroup,
  build3DScooterGroup,
  build3DBicycleGroup,
};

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
    this.chunkStreamer = new WorldChunkStreamer3D();
    this.waterRaytracer = null;
    this.coastalOcean = null;
    this.mountainPeaks = null;
    this.blueprint = null;
    this.worldW_M = 160;
    this.worldH_M = 112;
  }

  disposeGroup(root) {
    invalidateShanghaiHydrations();
    this.buildingManager.clear();
    this.chunkStreamer.clear();
    this.multiFloorInterior.exitBuilding();
    this.interactiveGrass.dispose();
    this.critterManager.clear();
    if (this.waterRaytracer) {
      this.waterRaytracer.dispose();
      this.waterRaytracer = null;
    }
    if (this.coastalOcean) {
      this.coastalOcean.dispose();
      this.coastalOcean = null;
    }
    if (this.mountainPeaks) {
      this.mountainPeaks.dispose();
      this.mountainPeaks = null;
    }
    for (const tex of this.ownedTextures) {
      const img = tex?.image;
      tex?.dispose?.();
      if (img && typeof img === 'object' && 'width' in img && 'getContext' in img) {
        img.width = 0;
        img.height = 0;
      }
    }
    this.ownedTextures = [];
    if (!root) return;
    root.traverse((obj) => {
      if (obj.geometry && !obj.geometry.userData?.sharedGeo) {
        obj.geometry.dispose();
      }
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

    const W = worldW / PX_PER_UNIT;
    const H = worldH / PX_PER_UNIT;
    this.worldW_M = W;
    this.worldH_M = H;
    this.blueprint = blueprint;

    // 1. Clean Realistic Terrain & Road Network Plane (True Stylized PBR Ground for Modern HD-2D Mini Shanghai!)
    const cleanFloor = buildRealistic3DFloorCanvas(groundCanvas, sceneId, blueprint, worldW, worldH);
    let groundTex;
    let groundMat;
    if (sceneId === 'ep01_dragon_king') {
      groundTex = new THREE.CanvasTexture(cleanFloor);
      groundTex.generateMipmaps = true;
      groundTex.minFilter = THREE.LinearMipmapLinearFilter;
      groundTex.magFilter = THREE.LinearFilter;
      groundTex.anisotropy = 4;
      if ('colorSpace' in groundTex && THREE.SRGBColorSpace) groundTex.colorSpace = THREE.SRGBColorSpace;
      this.ownedTextures.push(groundTex);

      groundMat = new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.90,
        metalness: 0.04,
        envMapIntensity: 0.35,
      });
    } else {
      groundTex = canvasToPixelTexture(cleanFloor);
      this.ownedTextures.push(groundTex);
      groundMat = toonMat({ map: groundTex, isGround: true, unique: true });
    }
    const groundGeo = new THREE.PlaneGeometry(W, H, sceneId === 'ep01_dragon_king' ? 72 : 32, sceneId === 'ep01_dragon_king' ? 54 : 24);
    groundGeo.rotateX(-Math.PI * 0.5);
    if (sceneId === 'ep01_dragon_king') {
      // Recess base floor strictly below sculpted seabed (-1.55m) and beach dunes so zero flat rectangle pokes through!
      const gPos = groundGeo.attributes.position;
      for (let i = 0; i < gPos.count; i++) {
        const wxPx = (W * 0.5 + gPos.getX(i)) * PX_PER_UNIT;
        const wzPx = (H * 0.5 + gPos.getZ(i)) * PX_PER_UNIT;
        const c = sampleShanghaiCoastAt(wxPx, wzPx);
        if (c.zone !== 'city') {
          gPos.setY(i, -1.95);
        }
      }
      groundGeo.computeVertexNormals();
    }
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.userData.skipNormalPass = true;
    groundMesh.position.set(W * 0.5, 0, H * 0.5);
    groundMesh.receiveShadow = true;
    worldGroup.add(groundMesh);

    // 1b. Dedicated Multi-Material 3D PBR Roads, Raised Sidewalks, Blind Paths, Lawns & Sports Courts!
    if (sceneId === 'ep01_dragon_king') {
      buildShanghaiMultiMaterialSurfaces3D(worldGroup);
    }

    // 2. Procedural CGA Compact Modular 3D Buildings + 3D Curbs + Utility Poles & Power Lines
    const pcgBuildings = synthesizeProceduralBuildingsForBlueprint(blueprint, sceneId);
    this.buildingManager.buildAll(worldGroup, pcgBuildings, sceneId);
    const curbsAndPolesGroup = new THREE.Group();
    curbsAndPolesGroup.name = 'CurbsAndUtilityPoles3D';
    buildProcedural3DCurbs(curbsAndPolesGroup, sceneId);
    const { powerLinePerches } = buildUtilityPolesAndPowerLines3D(curbsAndPolesGroup, sceneId, pcgBuildings);
    batchStaticMeshesInGroup(curbsAndPolesGroup);
    worldGroup.add(curbsAndPolesGroup);

    // 2b. V38 High-Performance InstancedMesh World Systems (Fences, Railings, Railways, Metro/Subway, Sports Court,
    //     Night-Market Stalls, Craggy Mountains, Grotto Portals, Waterwheels, Peach Groves, Haunted Zoo & 340m Outer Skirt!)
    const modularRoot = buildAllModularLandmarksAndInfra3D(worldGroup, {
      sceneId,
      blueprint,
      W,
      H,
      animatedNodes: this.animatedNodes,
      ownedTextures: this.ownedTextures,
      waterfallTextures: this.waterfallTextures,
      staticLightNodes: this.staticLightNodes,
    });
    if (modularRoot) {
      const animExclude = new Set(this.animatedNodes.map((n) => n.mesh).filter(Boolean));
      batchStaticMeshesInGroup(modularRoot, animExclude);
    }

    // 2c. Bespoke Non-Standard Hero Landmarks (Little Shanghai / Xianxia 7-Tier Pagoda & Cloud Docks / Horror 404 Apartment & 4 Dungeons)
    buildBespokeHeroLandmarksAndBorders3D(worldGroup, {
      sceneId,
      blueprint,
      W,
      H,
      animatedNodes: this.animatedNodes,
      staticLightNodes: this.staticLightNodes,
      ownedTextures: this.ownedTextures,
    });

    // Register tall Circular Island Landmark & 10,000-Floor Spire occluders so X-Ray silhouette works seamlessly!
    if (sceneId === 'ep01_dragon_king') {
      const specs = getYunhaiMegaLandmarkSpecs();
      this.buildingManager.registerLandmarkOccluders(
        specs.map((sp) => ({
          minX: sp.x - sp.colW * 0.72,
          maxX: sp.x + sp.colW * 0.72,
          minY: sp.y - (sp.isCentralTenThousandSpire ? 980 : 620),
          maxY: sp.y + sp.colH * 0.52,
        }))
      );
    }

    // 3. Central 3D Peak Arena + Distant 3D Horizons
    if (sceneId === 'ep02_cultivation_sys') {
      this._buildXianxiaCentralBaguaAltar3D(worldGroup, blueprint);
      this._buildXianxiaHorizon3D(worldGroup, W);
    } else if (sceneId === 'ep03_rule_horror') {
      this._buildHorrorHorizon3D(worldGroup, W);
    } else {
      this._buildUrbanHorizon3D(worldGroup, W);
    }

    // 4. 3D Urban & Sect Infrastructure (supports elevated Peak-to-Peak Rainbow Cloud Bridges!)
    for (const inf of blueprint?.infrastructure3D || []) {
      if (inf.visualHandledByGlb) continue;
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
        const infElevPx = inf.elevationPx !== undefined
          ? inf.elevationPx
          : (inf.kind === 'arched_bridge' ? 0 : getElevationPxAt(blueprint, inf.x, inf.y));
        node.position.set(to3DX(inf.x), infElevPx / PX_PER_UNIT, to3DZ(inf.y));
        worldGroup.add(node);
      }
    }

    // 4b. 3D Elevated Mountain Peaks & Walk-In Cave Grottoes
    this.mountainPeaks = new MountainPeaks3D({ blueprint, sceneId });
    worldGroup.add(this.mountainPeaks.group);

    // 4c. 16px/m 3D Pixel Ray-Traced Water Pools & 16-Wave Ripple Physics
    this.waterRaytracer = new WaterPixelRaytracer3D({ blueprint, sceneId });
    worldGroup.add(this.waterRaytracer.group);

    // 4d. Coastal Golden Sand Beaches & Endless Animated Physics Ocean (`ep01_dragon_king` only!)
    if (sceneId === 'ep01_dragon_king') {
      this.coastalOcean = new ShanghaiCoastalOcean3D(worldGroup, {
        sharedWaterUniforms: this.waterRaytracer.sharedUniforms,
      });
    }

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

    // 6. Xianxia Mythical Beasts & Floating Immortal Treasures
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

    // 6b. 8-Way Procedural 2D Pixel Critters
    this.critterManager.build(worldGroup, sceneId, blueprint, {
      catElevatedPaths: this.buildingManager.catElevatedPaths,
      eaveBirdPerches: this.buildingManager.eaveBirdPerches,
      powerLinePerches,
    });

    // 7. Interactive, Lit, Physics-Driven 3D Pixel Grass Field
    this.interactiveGrass.build(worldGroup, blueprint, theme);

    // 8. Register District & Cave Light Descriptors into Dynamic Pool (NUM_POINT_LIGHTS fixed at 6 -> ZERO shader recompilations!)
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

    // 10. Spatial Hysteresis Chunk Streamer + Dynamic Procedural Outer City Modules (locked >= 60 FPS!)
    this.chunkStreamer.build(worldGroup, {
      sceneId,
      W,
      H,
      buildingEntries: this.buildingManager.buildings,
      propMeshes: this.propMeshes,
      beastNodes: this.beastNodes,
      treasureNodes: this.treasureNodes,
    });
  }

  _buildUrbanParkFountain3D(worldGroup) {
    return buildUrbanParkFountain3D.call(this, worldGroup);
  }

  _buildXianxiaCentralBaguaAltar3D(worldGroup, blueprint) {
    return buildXianxiaCentralBaguaAltar3D.call(this, worldGroup, blueprint);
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

    updateCruiseLedVisuals(Boolean(engine?.seriesDirector?.urban?.cruiseHijacked), elapsed);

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
        if (node.dir > 0 && node.mesh.position.x > maxX) node.mesh.position.x = -24;
        if (node.dir < 0 && node.mesh.position.x < -24) node.mesh.position.x = maxX;
      } else if (node.kind === 'pingpong_x') {
        node.mesh.position.x += node.dir * node.speed * dt;
        if (node.dir > 0 && node.mesh.position.x > node.maxX) {
          node.mesh.position.x = node.maxX;
          node.dir = -1;
          if (node.flipYaw) node.mesh.rotation.y = Math.PI;
        } else if (node.dir < 0 && node.mesh.position.x < node.minX) {
          node.mesh.position.x = node.minX;
          node.dir = 1;
          if (node.flipYaw) node.mesh.rotation.y = 0;
        }
      } else if (node.kind === 'pingpong_z') {
        node.mesh.position.z += node.dir * node.speed * dt;
        node.mesh.position.y = (node.baseY || 0.05) + Math.sin(steppedT * 1.8) * 0.04;
        if (node.dir > 0 && node.mesh.position.z > node.maxZ) {
          node.mesh.position.z = node.maxZ;
          node.dir = -1;
          if (node.flipYaw) node.mesh.rotation.y = Math.PI;
        } else if (node.dir < 0 && node.mesh.position.z < node.minZ) {
          node.mesh.position.z = node.minZ;
          node.dir = 1;
          if (node.flipYaw) node.mesh.rotation.y = 0;
        }
      } else if (node.kind === 'circular_ocean_cruise') {
        node.angle = (node.angle + node.omega * dt) % (Math.PI * 2);
        const cxM = node.centerXM + Math.cos(node.angle) * node.radiusM;
        const czM = node.centerZM + Math.sin(node.angle) * node.radiusM;
        const dirSign = node.omega >= 0 ? 1 : -1;
        const tx = -Math.sin(node.angle) * dirSign;
        const tz = Math.cos(node.angle) * dirSign;
        node.mesh.position.set(cxM, (node.baseY || 0.05) + Math.sin(steppedT * 1.9 + node.angle) * 0.045, czM);
        node.mesh.rotation.y = Math.atan2(tx, tz);
      } else if (node.kind === 'huangpu_cruise_spline') {
        node.u += node.dir * node.speed * dt;
        if (node.u >= 1.0) { node.u = 1.0; node.dir = -1; }
        else if (node.u <= 0.0) { node.u = 0.0; node.dir = 1; }
        const pose = sampleHuangpuCruisePose(node.u, node.spanMin ?? 0.20, node.spanMax ?? 0.50);
        node.mesh.position.set(to3DX(pose.x), (node.baseY || 0.06) + Math.sin(steppedT * 1.8) * 0.04, to3DZ(pose.y));
        node.mesh.rotation.y = node.dir > 0 ? pose.yaw : (pose.yaw + Math.PI);
      } else if (node.kind === 'float_island') {
        node.mesh.position.y = node.baseY + Math.sin(steppedT * 1.1 + node.phase) * 0.45;
      } else if (node.kind === 'spin_float') {
        node.mesh.rotation.y = steppedT * 2.2 + node.phase;
        node.mesh.position.y = node.baseY + Math.sin(steppedT * 3.0 + node.phase) * 0.24;
      } else if (node.kind === 'sway') {
        node.mesh.rotation.z = Math.sin(steppedT * 2.4 + node.phase) * 0.07;
      } else if (node.kind === 'ferris') {
        node.mesh.rotation.z = steppedT * 0.16;
      } else if (node.kind === 'clock_hand') {
        node.mesh.rotation.z = steppedT * (node.speed || -0.45);
      } else if (node.kind === 'spin_y') {
        node.mesh.rotation.y = steppedT * (node.speed || 0.68) + (node.phase || 0);
      } else if (node.kind === 'turret_sweep') {
        node.mesh.rotation.y = (node.baseYaw || 0) + Math.sin(steppedT * (node.speed || 0.55) + (node.phase || 0)) * (node.amp || 0.5);
      } else if (node.kind === 'tram_wheels') {
        node.mesh.rotation.z -= dt * (node.speed || 4.0);
      } else if (node.kind === 'spin_x') {
        node.mesh.rotation.x = steppedT * (node.speed || 0.65);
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
    this.coastalOcean?.update?.(dt, elapsed, engine);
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
      m.userData._propDead = !pr.alive;
      const chunkLoaded = !m.userData._chunkRef || m.userData._chunkRef.loaded;
      m.visible = Boolean(pr.alive) && chunkLoaded;
      if (m.visible) {
        const shk = pr.hitShake > 0 ? Math.sin(elapsed * 55) * 0.12 : 0;
        const elevM = m.userData.baseElevM || 0;
        m.position.set(to3DX(pr.x) + shk, elevM, to3DZ(pr.y));
        m.rotation.z = pr.hitShake > 0 ? shk * 1.2 : 0;
      }
    }
  }
}
