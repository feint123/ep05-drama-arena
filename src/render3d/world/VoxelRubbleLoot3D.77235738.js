/**
 * VoxelRubbleLoot3D — 真 3D 刚体建筑断裂倾覆物理 + Blender 5.3.1 UV 贴图重工破拆军团 + 超爽金砖磁暴漩涡系统
 *
 * 核心升级（V2 物理破坏与打击感全面重制）：
 * 1. 真正的 3D 刚体建筑断裂倾覆与摩天抽层坠落物理 (`topplingChunks`)：
 *    - 街区洋楼/商铺轰塌时，上半栋楼体沿受力反方向铰接支点真实倾斜翻倒 (`0° -> 84°` 重力力矩加速 + 自由落体 `-26 m/s²`)，
 *      砸击地面瞬间炸开 3D 体积烟尘冲击环 (`dustRings`)，并二次粉碎为带钢筋混凝土残片、工字钢梁与蓝宝石玻璃碎片四散弹跳滑行！
 *    - 摩天巨塔与岛心 10,000 层通天巨塔被轰穿楼层时，整层 3D 建筑模块 (`Mod_Mega_Shaft_*` / `GoldVault`) 被横向剪切打飞出塔身，
 *      在空中翻滚坠落砸向街道并轰然解体爆金！
 * 2. Blender 5.3.1 高精 UV 贴图资产驱动 (`yunhai_demolition_armada.glb.data`)：
 *    - 3 类独立材质物理碎片池 (`InstancedMesh`)：`Armada_Chunk_WallSlab`（带弯曲钢筋的混凝土断墙）、`Armada_Chunk_SteelGirder`（工业黄铆钉工字钢）、`Armada_Chunk_GlassPane`（高反光幕墙碎玻璃）；
 *    - 高密度 3D 金砖与重型金库箱池：`Armada_GoldBullion`（上限 `720` 块 999.9 钢印足金砖！）+ `Armada_MegaGoldCrate`（上限 `48` 口装甲金库宝箱！）；
 *    - 重工自动拆迁军团：`Armada_HeavyDrone`（四旋翼独立高速旋转 + 底部双联激光炮塔瞄准）、`Armada_GoldenExcavator`（履带底盘 + 液压大臂 + 往复式破拆钢钎冲击）、`Armada_SpikedWreckingBall` + `Armada_ChainLink`！
 * 3. 极致吸金反馈：
 *    - 磁吸金砖拉出金色彗星流光尾迹 (`goldTrailMesh`) 呈螺旋漩涡汇入主角胸口，每次吸收迸发 3D 黄金脉冲光环 (`absorbRings`)！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  mountShanghaiGlbAsset,
  findSubNodeByPrefix,
  getShanghaiHydrationGeneration,
  whenGlbTemplateReady,
} from '../models/BlenderShanghaiLandmarks3D.a09c58e2.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

const MAX_WALL_SLABS = 260;
const MAX_STEEL_GIRDERS = 180;
const MAX_GLASS_SHARDS = 260;
const MAX_GOLD_BARS = 720;
const MAX_GOLD_CRATES = 48;
const MAX_DRONES = 6;
const MAX_EXCAVATORS = 4;
const MAX_WRECKING_BALLS = 2;
const MAX_TOPPLING_CHUNKS = 18;
const MAX_DUST_RINGS = 24;
const MAX_ABSORB_RINGS = 16;

const WHITE_COLOR = new THREE.Color('#FFFFFF');

function extractFirstMeshFromTemplate(tpl) {
  let found = null;
  tpl?.traverse?.((node) => {
    if (!found && node.isMesh && node.geometry) {
      found = node;
    }
  });
  return found;
}

function hydrateInstancedMeshFromGlb(instMesh, assetName) {
  whenGlbTemplateReady(assetName, (tpl) => {
    const srcMesh = extractFirstMeshFromTemplate(tpl);
    if (!srcMesh) return;
    const clonedGeo = srcMesh.geometry.clone();
    clonedGeo.userData.sharedGeo = true;
    const srcMat = Array.isArray(srcMesh.material) ? srcMesh.material[0] : srcMesh.material;
    const clonedMat = srcMat ? srcMat.clone() : instMesh.material;
    instMesh.geometry = clonedGeo;
    instMesh.material = clonedMat;
    if (instMesh.instanceColor) {
      for (let i = 0; i < instMesh.instanceMatrix.count; i++) {
        instMesh.setColorAt(i, WHITE_COLOR);
      }
      instMesh.instanceColor.needsUpdate = true;
    }
  });
}

function buildFallbackGoldBullionGeo() {
  const geo = new THREE.CylinderGeometry(0.14, 0.21, 0.13, 4, 1);
  geo.rotateY(Math.PI * 0.25);
  geo.scale(1.68, 1.0, 0.90);
  geo.computeVertexNormals();
  geo.userData.sharedGeo = true;
  return geo;
}

function buildDroneRig3D(slotIdx = 0) {
  const root = new THREE.Group();
  root.name = `BlenderHeavyDrone3D_${slotIdx}`;
  root.visible = false;

  const tiltGroup = new THREE.Group();
  root.add(tiltGroup);

  const rotors = [];
  let cutterTurret = null;

  // Fallback silhouette until GLB finishes decoding
  const fallback = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.26, 0.75),
    new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.3, metalness: 0.8 })
  );
  tiltGroup.add(fallback);

  mountShanghaiGlbAsset(tiltGroup, 'Armada_HeavyDrone', {
    x: 0,
    y: 0,
    z: 0,
    scale: 1.08,
    generationId: getShanghaiHydrationGeneration(),
    castShadow: true,
    receiveShadow: false,
    onHydrated: (inst) => {
      fallback.visible = false;
      rotors.length = 0;
      for (const rName of ['Rotor_FL', 'Rotor_FR', 'Rotor_RL', 'Rotor_RR']) {
        const rn = findSubNodeByPrefix(inst, rName);
        if (rn) rotors.push(rn);
      }
      cutterTurret = findSubNodeByPrefix(inst, 'Cutter_Turret');
    },
  });

  // High-contrast twin plasma cutting laser beam + golden sheath
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  const coreGeo = new THREE.CylinderGeometry(0.045, 0.065, 1.0, 6);
  coreGeo.rotateX(Math.PI * 0.5);
  const sheathGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.0, 6);
  sheathGeo.rotateX(Math.PI * 0.5);
  const coreMesh = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
  const sheathMesh = new THREE.Mesh(
    sheathGeo,
    new THREE.MeshBasicMaterial({
      color: slotIdx % 2 === 0 ? '#FACC15' : '#38BDF8',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  coreMesh.userData.skipNormalPass = true;
  sheathMesh.userData.skipNormalPass = true;
  beamGroup.add(coreMesh, sheathMesh);

  const hitFlare = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshBasicMaterial({ color: '#FEF08A' })
  );
  hitFlare.visible = false;
  hitFlare.userData.skipNormalPass = true;

  return {
    root,
    tiltGroup,
    rotors,
    getCutterTurret: () => cutterTurret,
    beamMesh: beamGroup,
    hitFlare,
  };
}

function buildGoldenExcavatorRig3D(slotIdx = 0) {
  const root = new THREE.Group();
  root.name = `BlenderGoldenExcavator3D_${slotIdx}`;
  root.visible = false;

  const fallback = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.9, 1.4),
    new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.35, metalness: 0.8 })
  );
  fallback.position.y = 0.45;
  root.add(fallback);

  let turretPivot = null;
  let boomPivot = null;
  let hammerSlide = null;
  let baseHammerPos = null;

  mountShanghaiGlbAsset(root, 'Armada_GoldenExcavator', {
    x: 0,
    y: 0,
    z: 0,
    scale: 1.06,
    generationId: getShanghaiHydrationGeneration(),
    castShadow: true,
    receiveShadow: true,
    onHydrated: (inst) => {
      fallback.visible = false;
      turretPivot = findSubNodeByPrefix(inst, 'Turret_Pivot');
      boomPivot = findSubNodeByPrefix(inst, 'Boom_Pivot');
      hammerSlide = findSubNodeByPrefix(inst, 'Hammer_Slide');
      if (hammerSlide) baseHammerPos = hammerSlide.position.clone();
    },
  });

  return {
    root,
    getTurret: () => turretPivot,
    getBoom: () => boomPivot,
    getHammer: () => hammerSlide,
    getBaseHammerPos: () => baseHammerPos,
  };
}

function buildWreckingBallRig3D(slotIdx = 0) {
  const root = new THREE.Group();
  root.name = `BlenderWreckingBall3D_${slotIdx}`;
  root.visible = false;

  const ballHead = new THREE.Group();
  const fallbackBall = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.48, 1),
    new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.3, metalness: 0.88 })
  );
  ballHead.add(fallbackBall);

  mountShanghaiGlbAsset(ballHead, 'Armada_SpikedWreckingBall', {
    x: 0,
    y: 0,
    z: 0,
    scale: 1.12,
    generationId: getShanghaiHydrationGeneration(),
    castShadow: true,
    onHydrated: () => {
      fallbackBall.visible = false;
    },
  });
  root.add(ballHead);

  const chainLinks = [];
  for (let c = 0; c < 5; c++) {
    const lkGroup = new THREE.Group();
    const fb = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.10, 0.22),
      new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.32, metalness: 0.85 })
    );
    lkGroup.add(fb);
    mountShanghaiGlbAsset(lkGroup, 'Armada_ChainLink', {
      x: 0,
      y: 0,
      z: 0,
      scale: 1.05,
      generationId: getShanghaiHydrationGeneration(),
      castShadow: false,
      onHydrated: () => {
        fb.visible = false;
      },
    });
    root.add(lkGroup);
    chainLinks.push(lkGroup);
  }

  return { root, ballHead, chainLinks };
}

function buildOrbitalDragonLaser3D() {
  const root = new THREE.Group();
  root.name = 'OrbitalDragonLaserPillar3D';
  root.visible = false;

  const coreMat = new THREE.MeshBasicMaterial({ color: '#FFFBEB', transparent: true, opacity: 0.96 });
  const sheathMat = new THREE.MeshBasicMaterial({
    color: '#FACC15',
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cyanHaloMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const coreCol = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.64, 34.0, 10), coreMat);
  coreCol.position.y = 17.0;
  coreCol.userData.skipNormalPass = true;
  root.add(coreCol);

  const outerCol = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.62, 34.0, 12), sheathMat);
  outerCol.position.y = 17.0;
  outerCol.userData.skipNormalPass = true;
  root.add(outerCol);

  const groundRing = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.55, 20), sheathMat);
  groundRing.rotation.x = -Math.PI * 0.5;
  groundRing.position.y = 0.09;
  groundRing.userData.skipNormalPass = true;
  root.add(groundRing);

  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.70, 1.22, 14), cyanHaloMat);
  innerRing.rotation.x = -Math.PI * 0.5;
  innerRing.position.y = 0.12;
  innerRing.userData.skipNormalPass = true;
  root.add(innerRing);

  return { root, coreCol, outerCol, groundRing, innerRing };
}

/**
 * Shared architectural fracture block builder for upper stories physically hinging & toppling off a smashed building!
 */
const _chunkFacadeMats = new Map();
function getChunkFacadeMat(hex = '#CBD5E1') {
  if (!_chunkFacadeMats.has(hex)) {
    _chunkFacadeMats.set(hex, new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.64,
      metalness: 0.18,
    }));
  }
  return _chunkFacadeMats.get(hex);
}
const _chunkConcreteMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85, metalness: 0.15 });
const _chunkRebarMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.45, metalness: 0.78 });
const _chunkWindowGlowMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });

function buildArchitecturalFractureBlock3D(wM = 6.2, hM = 3.4, dM = 4.8, wallColor = '#CBD5E1', signColor = '#FACC15') {
  const pivot = new THREE.Group();
  // Pivot is at bottom-center of the fractured upper block so hinging tilts naturally!
  const body = new THREE.Mesh(new THREE.BoxGeometry(wM, hM, dM), getChunkFacadeMat(wallColor));
  body.position.y = hM * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  pivot.add(body);

  // Roof cornice & broken fracture slab at bottom
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(wM + 0.24, 0.22, dM + 0.24), _chunkConcreteMat);
  roofTrim.position.y = hM + 0.08;
  pivot.add(roofTrim);

  const fractureSlab = new THREE.Mesh(new THREE.BoxGeometry(wM * 0.94, 0.24, dM * 0.94), _chunkConcreteMat);
  fractureSlab.position.y = 0.04;
  pivot.add(fractureSlab);

  // Protruding bent steel rebar rods sticking out of the fractured underside!
  for (let r = -2; r <= 2; r++) {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), _chunkRebarMat);
    rod.position.set(r * (wM * 0.18), -0.16, (r % 2 === 0 ? 1 : -1) * (dM * 0.24));
    rod.rotation.z = r * 0.16;
    pivot.add(rod);
  }

  // Glowing window strip & neon accent bar so it visually reads as the real upper floor tearing off!
  const winCols = Math.max(2, Math.min(4, Math.round(wM / 1.8)));
  for (let c = 0; c < winCols; c++) {
    const u = winCols === 1 ? 0.5 : (c / (winCols - 1)) - 0.5;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.82), _chunkWindowGlowMat);
    win.position.set(u * (wM * 0.64), hM * 0.56, dM * 0.5 + 0.03);
    win.userData.skipNormalPass = true;
    pivot.add(win);
  }

  const signBand = new THREE.Mesh(
    new THREE.BoxGeometry(wM * 0.72, 0.34, 0.12),
    new THREE.MeshBasicMaterial({ color: signColor })
  );
  signBand.position.set(0, 0.48, dM * 0.5 + 0.07);
  signBand.userData.skipNormalPass = true;
  pivot.add(signBand);

  return pivot;
}

export class VoxelRubbleLoot3D {
  constructor(parentGroup = null) {
    this.group = new THREE.Group();
    this.group.name = 'PhysicsDestructionAndArmada3D';
    if (parentGroup) parentGroup.add(this.group);

    this._dummy = new THREE.Object3D();
    this._vecA = new THREE.Vector3();
    this._vecB = new THREE.Vector3();

    // ==================== 1. THREE BLENDER-HYDRATED 3D DEBRIS POOLS (WALL SLABS / GIRDERS / GLASS) ====================
    const slabFbGeo = new THREE.BoxGeometry(0.56, 0.18, 0.44);
    slabFbGeo.userData.sharedGeo = true;
    this.wallSlabMesh = new THREE.InstancedMesh(
      slabFbGeo,
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.78, metalness: 0.16 }),
      MAX_WALL_SLABS
    );
    this.wallSlabMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.wallSlabMesh.castShadow = true;
    this.wallSlabMesh.receiveShadow = true;
    this.wallSlabMesh.frustumCulled = false;
    this.wallSlabMesh.count = 0;
    this.group.add(this.wallSlabMesh);
    hydrateInstancedMeshFromGlb(this.wallSlabMesh, 'Armada_Chunk_WallSlab');

    const girderFbGeo = new THREE.BoxGeometry(0.82, 0.18, 0.20);
    girderFbGeo.userData.sharedGeo = true;
    this.girderMesh = new THREE.InstancedMesh(
      girderFbGeo,
      new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.42, metalness: 0.78 }),
      MAX_STEEL_GIRDERS
    );
    this.girderMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.girderMesh.castShadow = true;
    this.girderMesh.frustumCulled = false;
    this.girderMesh.count = 0;
    this.group.add(this.girderMesh);
    hydrateInstancedMeshFromGlb(this.girderMesh, 'Armada_Chunk_SteelGirder');

    const glassFbGeo = new THREE.BoxGeometry(0.42, 0.05, 0.36);
    glassFbGeo.userData.sharedGeo = true;
    this.glassMesh = new THREE.InstancedMesh(
      glassFbGeo,
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: new THREE.Color('#0284C7'),
        emissiveIntensity: 0.35,
        roughness: 0.15,
        metalness: 0.85,
      }),
      MAX_GLASS_SHARDS
    );
    this.glassMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.glassMesh.castShadow = false;
    this.glassMesh.frustumCulled = false;
    this.glassMesh.count = 0;
    this.group.add(this.glassMesh);
    hydrateInstancedMeshFromGlb(this.glassMesh, 'Armada_Chunk_GlassPane');

    this.slabItems = [];
    this.girderItems = [];
    this.glassItems = [];

    // ==================== 2. HIGH-VOLUME 3D GOLD BULLION (720) + MEGA VAULT CRATE (48) + VORTEX TRAILS ====================
    this.goldMesh = new THREE.InstancedMesh(
      buildFallbackGoldBullionGeo(),
      new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: new THREE.Color('#D97706'),
        emissiveIntensity: 0.50,
        roughness: 0.20,
        metalness: 0.90,
      }),
      MAX_GOLD_BARS
    );
    this.goldMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.goldMesh.castShadow = true;
    this.goldMesh.frustumCulled = false;
    this.goldMesh.count = 0;
    this.group.add(this.goldMesh);
    hydrateInstancedMeshFromGlb(this.goldMesh, 'Armada_GoldBullion');

    const crateFbGeo = new THREE.BoxGeometry(0.58, 0.44, 0.46);
    crateFbGeo.userData.sharedGeo = true;
    this.goldCrateMesh = new THREE.InstancedMesh(
      crateFbGeo,
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: new THREE.Color('#B45309'),
        emissiveIntensity: 0.45,
        roughness: 0.26,
        metalness: 0.88,
      }),
      MAX_GOLD_CRATES
    );
    this.goldCrateMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.goldCrateMesh.castShadow = true;
    this.goldCrateMesh.frustumCulled = false;
    this.goldCrateMesh.count = 0;
    this.group.add(this.goldCrateMesh);
    hydrateInstancedMeshFromGlb(this.goldCrateMesh, 'Armada_MegaGoldCrate');

    // Comet ribbon trails behind magnetized gold bars!
    const trailGeo = new THREE.BoxGeometry(0.08, 0.06, 0.72);
    trailGeo.userData.sharedGeo = true;
    this.goldTrailMesh = new THREE.InstancedMesh(
      trailGeo,
      new THREE.MeshBasicMaterial({
        color: '#FEF08A',
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      MAX_GOLD_BARS
    );
    this.goldTrailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.goldTrailMesh.frustumCulled = false;
    this.goldTrailMesh.userData.skipNormalPass = true;
    this.goldTrailMesh.count = 0;
    this.group.add(this.goldTrailMesh);

    this.goldItems = [];
    this.crateItems = [];

    // ==================== 3. RIGID-BODY TOPPLING STRUCTURE CHUNKS, DUST SHOCK RINGS & ABSORB PULSES ====================
    this.topplingRoot = new THREE.Group();
    this.topplingRoot.name = 'RigidBodyTopplingStructures3D';
    this.group.add(this.topplingRoot);
    this.topplingChunks = [];

    this.dustRings = [];
    const ringGeo = new THREE.RingGeometry(0.58, 1.0, 20);
    ringGeo.rotateX(-Math.PI * 0.5);
    ringGeo.userData.sharedGeo = true;
    for (let i = 0; i < MAX_DUST_RINGS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#E2E8F0',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      mesh.userData.skipNormalPass = true;
      this.group.add(mesh);
      this.dustRings.push({ mesh, mat, active: false, age: 0, maxAge: 0.55, maxRadiusM: 4.0 });
    }

    this.absorbRings = [];
    const absorbGeo = new THREE.TorusGeometry(0.65, 0.07, 6, 18);
    absorbGeo.rotateX(Math.PI * 0.5);
    absorbGeo.userData.sharedGeo = true;
    for (let i = 0; i < MAX_ABSORB_RINGS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#FDE047',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(absorbGeo, mat);
      mesh.visible = false;
      mesh.userData.skipNormalPass = true;
      this.group.add(mesh);
      this.absorbRings.push({ mesh, mat, active: false, age: 0, maxAge: 0.28, baseScale: 1.0 });
    }
    this._absorbPulseCd = 0;

    // ==================== 4. BLENDER 5.3.1 AUTONOMOUS DEMOLITION ARMADA ====================
    this.droneRigs = [];
    for (let d = 0; d < MAX_DRONES; d++) {
      const rig = buildDroneRig3D(d);
      this.group.add(rig.root, rig.beamMesh, rig.hitFlare);
      this.droneRigs.push(rig);
    }

    this.excavatorRigs = [];
    for (let e = 0; e < MAX_EXCAVATORS; e++) {
      const ex = buildGoldenExcavatorRig3D(e);
      this.group.add(ex.root);
      this.excavatorRigs.push(ex);
    }

    this.wreckingRigs = [];
    for (let w = 0; w < MAX_WRECKING_BALLS; w++) {
      const wb = buildWreckingBallRig3D(w);
      this.group.add(wb.root);
      this.wreckingRigs.push(wb);
    }

    this.orbitalLaser = buildOrbitalDragonLaser3D();
    this.group.add(this.orbitalLaser.root);
  }

  // Backward-compatible alias for unit tests checking `rubbleItems`
  get rubbleItems() {
    return this.slabItems;
  }

  attachTo(parentGroup) {
    if (parentGroup && this.group.parent !== parentGroup) {
      parentGroup.add(this.group);
    }
  }

  clear() {
    this.slabItems.length = 0;
    this.girderItems.length = 0;
    this.glassItems.length = 0;
    this.goldItems.length = 0;
    this.crateItems.length = 0;
    this.wallSlabMesh.count = 0;
    this.girderMesh.count = 0;
    this.glassMesh.count = 0;
    this.goldMesh.count = 0;
    this.goldCrateMesh.count = 0;
    this.goldTrailMesh.count = 0;

    for (const ch of this.topplingChunks) {
      if (ch.mesh?.parent) ch.mesh.parent.remove(ch.mesh);
    }
    this.topplingChunks.length = 0;

    for (const dr of this.dustRings) {
      dr.active = false;
      dr.mesh.visible = false;
    }
    for (const ar of this.absorbRings) {
      ar.active = false;
      ar.mesh.visible = false;
    }
    for (const dr of this.droneRigs) {
      dr.root.visible = false;
      dr.beamMesh.visible = false;
      dr.hitFlare.visible = false;
    }
    for (const ex of this.excavatorRigs) ex.root.visible = false;
    for (const wb of this.wreckingRigs) wb.root.visible = false;
    this.orbitalLaser.root.visible = false;
  }

  spawnDustShockRing({ x, y, floorZM = 0.08, maxRadiusM = 5.2, color = '#E2E8F0', maxAge = 0.55 } = {}) {
    let slot = this.dustRings.find((r) => !r.active);
    if (!slot) slot = this.dustRings[0];
    slot.active = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.maxRadiusM = maxRadiusM;
    slot.mat.color.set(color);
    slot.mat.opacity = 0.78;
    slot.mesh.position.set(to3D(x), floorZM + 0.09, to3D(y));
    slot.mesh.scale.setScalar(0.45);
    slot.mesh.visible = true;
  }

  spawnPlayerAbsorbPulse(x, y, zM = 0.9, isBig = false) {
    if (this._absorbPulseCd > 0 && !isBig) return;
    this._absorbPulseCd = 0.045;
    let slot = this.absorbRings.find((r) => !r.active);
    if (!slot) slot = this.absorbRings[0];
    slot.active = true;
    slot.age = 0;
    slot.maxAge = isBig ? 0.36 : 0.24;
    slot.baseScale = isBig ? 1.45 : 0.92;
    slot.mat.color.set(isBig ? '#FEF08A' : '#FACC15');
    slot.mat.opacity = 0.92;
    slot.mesh.position.set(to3D(x), zM, to3D(y));
    slot.mesh.scale.setScalar(slot.baseScale * 0.45);
    slot.mesh.visible = true;
  }

  /**
   * Spawns a Real 3D Rigid-Body Hinged Toppling Building Section OR Sheared Falling Skyscraper Floor!
   * When it slams into `floorZM`, it triggers a massive 3D dust shockwave ring & shatters into concrete rebar slabs,
   * steel I-beams, and glass panes!
   */
  spawnTopplingStructureChunk({
    kind = 'building_upper', // 'building_upper' | 'skyscraper_slice'
    x,
    y,
    startYM = 2.2,
    floorZM = 0.08,
    wM = 6.2,
    hM = 3.2,
    dM = 4.8,
    scale = 1.0,
    assetName = null,
    wallColor = '#CBD5E1',
    signColor = '#FACC15',
    pushDirX = 0.7,
    pushDirY = -0.7,
    isVault = false,
    onImpact = null,
  } = {}) {
    if (this.topplingChunks.length >= MAX_TOPPLING_CHUNKS) {
      const oldest = this.topplingChunks.shift();
      if (oldest?.mesh?.parent) oldest.mesh.parent.remove(oldest.mesh);
    }

    const dirLen = Math.hypot(pushDirX, pushDirY) || 1;
    const nx = pushDirX / dirLen;
    const ny = pushDirY / dirLen;

    let meshGroup;
    if (kind === 'skyscraper_slice' && assetName) {
      meshGroup = new THREE.Group();
      meshGroup.scale.setScalar(scale);
      mountShanghaiGlbAsset(meshGroup, assetName, {
        x: 0,
        y: 0,
        z: 0,
        scale: 1.0,
        generationId: getShanghaiHydrationGeneration(),
        castShadow: true,
        receiveShadow: true,
      });
    } else {
      meshGroup = buildArchitecturalFractureBlock3D(wM, hM, dM, wallColor, signColor);
    }

    meshGroup.position.set(to3D(x), startYM, to3D(y));
    this.topplingRoot.add(meshGroup);

    // Axis perpendicular to `(nx, ny)` in Three.js `(X, Z)` plane so the building tilts in direction `(nx, ny)`!
    const isSlice = kind === 'skyscraper_slice';
    this.topplingChunks.push({
      kind,
      mesh: meshGroup,
      x,
      y,
      yM: startYM,
      floorZM,
      vx: nx * (isSlice ? (150 + Math.random() * 90) : (68 + Math.random() * 36)),
      vy: ny * (isSlice ? (150 + Math.random() * 90) : (68 + Math.random() * 36)),
      vyM: isSlice ? (2.4 + Math.random() * 2.0) : 0.85,
      nx,
      ny,
      tiltAngle: 0.06,
      tiltOmega: isSlice ? (2.4 + Math.random() * 2.2) : 1.35,
      spinY: (Math.random() - 0.5) * (isSlice ? 2.6 : 0.9),
      wM: wM * scale,
      dM: dM * scale,
      isVault,
      shattered: false,
      settleTimer: 0,
      onImpact,
    });
  }

  /**
   * Spawns multi-material 3D physicalized structural debris (Concrete-Rebar Wall Slabs + Steel I-Beams + Sapphire Glass Shards).
   */
  spawnRubbleBurst({
    x,
    y,
    zM = 1.4,
    floorZM = 0.08,
    count = 16,
    spreadPx = 48,
    speedMult = 1.0,
    preferGlass = false,
    preferGold = false,
    dirX = 0,
    dirY = 0,
  } = {}) {
    const n = Math.min(count, 84);
    const pushBias = Math.hypot(dirX, dirY) > 0.05;

    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (85 + Math.random() * 235) * speedMult;
      const vx = Math.cos(ang) * spd + (pushBias ? dirX * 115 * speedMult : 0);
      const vy = Math.sin(ang) * spd + (pushBias ? dirY * 115 * speedMult : 0);

      // Route each fragment into Concrete Wall Slab, Steel I-Beam Girder, or Glass Pane!
      const roll = i % 6;
      const isGlass = (preferGlass && roll <= 2) || roll === 5;
      const isGirder = !isGlass && (roll === 2 || (preferGold && roll === 3));

      const targetPool = isGlass ? this.glassItems : (isGirder ? this.girderItems : this.slabItems);
      const cap = isGlass ? MAX_GLASS_SHARDS : (isGirder ? MAX_STEEL_GIRDERS : MAX_WALL_SLABS);
      const debrisItem = {
        x: x + (Math.random() - 0.5) * spreadPx,
        y: y + (Math.random() - 0.5) * spreadPx,
        zM: Math.max(floorZM + 0.16, zM + (Math.random() - 0.25) * 1.1),
        floorZM,
        vx,
        vy,
        vzM: (3.8 + Math.random() * 6.8) * speedMult,
        rotX: Math.random() * 6.28,
        rotY: Math.random() * 6.28,
        rotZ: Math.random() * 6.28,
        vRotX: (Math.random() - 0.5) * (isGlass ? 16 : 10),
        vRotY: (Math.random() - 0.5) * (isGlass ? 16 : 10),
        vRotZ: (Math.random() - 0.5) * 9,
        scale: (isGirder ? 0.88 : 0.78) + Math.random() * 0.62,
        restitution: isGlass ? 0.34 : (isGirder ? 0.48 : 0.38),
        bounces: 0,
        life: (isGlass ? 1.25 : 1.75) + Math.random() * 0.85,
      };
      if (targetPool.length >= cap) {
        this._debrisRingCursor = ((this._debrisRingCursor || 0) + 1) % cap;
        targetPool[this._debrisRingCursor] = debrisItem;
      } else {
        targetPool.push(debrisItem);
      }
    }
  }

  /**
   * High-volume 3D Gold Bullion Fountain (`Armada_GoldBullion` + optional `Armada_MegaGoldCrate` heavy vault chests!).
   */
  spawnGoldFountain({
    x,
    y,
    zM = 1.2,
    floorZM = 0.08,
    barCount = 12,
    crateCount = 0,
    totalValue = 30,
    spreadPx = 42,
    fountainBoost = 1.0,
  } = {}) {
    const numCrates = Math.max(0, Math.min(8, Math.round(crateCount)));
    const rawBars = Math.max(1, Math.min(96, Math.round(barCount)));
    const numBars = this.goldItems.length > 520
      ? Math.min(rawBars, 8)
      : (this.goldItems.length > 320 ? Math.min(rawBars, 18) : rawBars);

    const crateShareTotal = numCrates > 0 ? Math.floor(totalValue * 0.42) : 0;
    const barShareTotal = Math.max(1, Math.round(totalValue) - crateShareTotal);

    // 1. Spawn Heavy Armored Mega Gold Crates for Jackpots / Bosses / Vault Floors!
    if (numCrates > 0) {
      const eachCrateVal = Math.max(5, Math.floor(crateShareTotal / numCrates));
      for (let c = 0; c < numCrates; c++) {
        if (this.crateItems.length >= MAX_GOLD_CRATES) {
          this.crateItems[c % MAX_GOLD_CRATES].value += eachCrateVal;
          continue;
        }
        const a = (Math.PI * 2 * c) / numCrates + Math.random() * 0.4;
        const cSpd = (95 + Math.random() * 140) * fountainBoost;
        this.crateItems.push({
          x: x + Math.cos(a) * 14,
          y: y + Math.sin(a) * 14,
          zM: Math.max(floorZM + 0.35, zM + 0.4),
          floorZM,
          vx: Math.cos(a) * cSpd,
          vy: Math.sin(a) * cSpd,
          vzM: (5.6 + Math.random() * 4.2) * fountainBoost,
          rotY: Math.random() * 6.28,
          rotX: (Math.random() - 0.5) * 0.4,
          vRotY: 3.2 + Math.random() * 3.0,
          scale: 1.06,
          value: eachCrateVal,
          age: 0,
          magneted: false,
        });
      }
    }

    // 2. Spawn High-Density 999.9 Stamped 3D Gold Bullion Bars!
    const baseVal = Math.max(1, Math.floor(barShareTotal / numBars));
    let remainder = Math.max(0, barShareTotal - baseVal * numBars);

    for (let i = 0; i < numBars; i++) {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      const bonusOverflow = (i === numBars - 1 && remainder > 0) ? remainder : 0;
      if (bonusOverflow > 0) remainder = 0;
      const barVal = baseVal + extra + bonusOverflow;

      if (this.goldItems.length >= MAX_GOLD_BARS) {
        this._goldFoldCursor = ((this._goldFoldCursor || 0) + 1) % MAX_GOLD_BARS;
        const targetBar = this.goldItems[this._goldFoldCursor];
        targetBar.value += barVal;
        targetBar.scale = targetBar.value >= 100 ? 1.34 : targetBar.value >= 25 ? 1.16 : 1.0;
        continue;
      }

      const ang = (Math.PI * 2 * i) / numBars + (Math.random() - 0.5) * 0.52;
      const spd = (78 + Math.random() * 195) * fountainBoost;

      this.goldItems.push({
        x: x + Math.cos(ang) * (Math.random() * spreadPx * 0.5),
        y: y + Math.sin(ang) * (Math.random() * spreadPx * 0.5),
        zM: Math.max(floorZM + 0.25, zM + Math.random() * 0.85),
        floorZM,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vzM: (4.8 + Math.random() * 6.0) * fountainBoost,
        rotY: Math.random() * Math.PI * 2,
        rotX: (Math.random() - 0.5) * 0.65,
        vRotY: 4.5 + Math.random() * 5.5,
        scale: barVal >= 100 ? 1.34 : barVal >= 25 ? 1.16 : 1.0,
        value: barVal,
        age: 0,
        magneted: false,
      });
    }
  }

  _stepDebrisPool(items, instMesh, dt) {
    const dummy = this._dummy;
    for (let i = items.length - 1; i >= 0; i--) {
      const rb = items[i];
      rb.life -= dt;
      if (rb.life <= 0) {
        const last = items.pop();
        if (i < items.length) items[i] = last;
        continue;
      }
      rb.vzM -= 25.0 * dt;
      rb.x += rb.vx * dt;
      rb.y += rb.vy * dt;
      rb.zM += rb.vzM * dt;
      rb.rotX += rb.vRotX * dt;
      rb.rotY += rb.vRotY * dt;
      rb.rotZ += rb.vRotZ * dt;

      if (rb.zM <= rb.floorZM + 0.10) {
        rb.zM = rb.floorZM + 0.10;
        if (rb.bounces < 2 && Math.abs(rb.vzM) > 1.35) {
          rb.vzM = Math.abs(rb.vzM) * (rb.restitution || 0.40);
          rb.vx *= 0.66;
          rb.vy *= 0.66;
          rb.vRotX *= 0.55;
          rb.vRotY *= 0.55;
          rb.vRotZ *= 0.55;
          rb.bounces += 1;
        } else {
          rb.vzM = 0;
          rb.vx *= Math.exp(-dt * 9.5);
          rb.vy *= Math.exp(-dt * 9.5);
          rb.vRotX = 0;
          rb.vRotZ = 0;
          rb.rotX *= Math.exp(-dt * 12);
          rb.rotZ *= Math.exp(-dt * 12);
        }
      }
    }

    const count = items.length;
    instMesh.count = count;
    for (let i = 0; i < count; i++) {
      const rb = items[i];
      const shrink = rb.life < 0.30 ? (rb.life / 0.30) : 1.0;
      dummy.position.set(to3D(rb.x), rb.zM, to3D(rb.y));
      dummy.rotation.set(rb.rotX, rb.rotY, rb.rotZ);
      dummy.scale.setScalar(rb.scale * shrink);
      dummy.updateMatrix();
      instMesh.setMatrixAt(i, dummy.matrix);
    }
    if (count > 0) {
      instMesh.instanceMatrix.needsUpdate = true;
    }
  }

  updateAndSync({
    dt = 0.016,
    elapsed = 0,
    player = null,
    magnetRadiusPx = 220,
    drones = [],
    excavators = [],
    wreckingBalls = [],
    orbitalStrike = null,
    onCollectGold = null,
  } = {}) {
    const dummy = this._dummy;
    if (this._absorbPulseCd > 0) this._absorbPulseCd = Math.max(0, this._absorbPulseCd - dt);

    // ==================== 1. STEP RIGID-BODY TOPPLING BUILDING CHUNKS & SHEARED SKYSCRAPER FLOORS ====================
    for (let i = this.topplingChunks.length - 1; i >= 0; i--) {
      const ch = this.topplingChunks[i];
      if (!ch.shattered) {
        // Gravity torque accelerates tilt just like a real falling chimney / hinged upper building!
        const torqueAcc = ch.kind === 'building_upper'
          ? (9.5 + Math.sin(Math.min(1.5, Math.max(0.12, ch.tiltAngle))) * 22.0)
          : 4.5;
        ch.tiltOmega += torqueAcc * dt;
        ch.tiltAngle = Math.min(ch.kind === 'building_upper' ? 1.48 : 12.0, ch.tiltAngle + ch.tiltOmega * dt);

        ch.vyM -= 26.5 * dt;
        ch.x += ch.vx * dt;
        ch.y += ch.vy * dt;
        ch.yM += ch.vyM * dt;

        ch.mesh.position.set(to3D(ch.x), ch.yM, to3D(ch.y));
        // Tilt around horizontal axis perpendicular to `(nx, ny)`!
        ch.mesh.rotation.set(ch.ny * ch.tiltAngle, ch.mesh.rotation.y + ch.spinY * dt, -ch.nx * ch.tiltAngle);

        const impactThreshold = ch.floorZM + (ch.kind === 'building_upper' ? 0.32 : 0.42);
        if (ch.yM <= impactThreshold && (ch.vyM < 0 || ch.tiltAngle >= 1.05)) {
          ch.yM = impactThreshold;
          ch.shattered = true;
          ch.settleTimer = 0.24;

          const impactX = ch.x + ch.nx * (ch.wM * 0.38) * PX_PER_UNIT;
          const impactY = ch.y + ch.ny * (ch.dM * 0.38) * PX_PER_UNIT;

          // Massive ground-slam 3D Dust Shockwave Ring + Secondary Multi-Material Shatter!
          this.spawnDustShockRing({
            x: impactX,
            y: impactY,
            floorZM: ch.floorZM,
            maxRadiusM: Math.max(4.4, Math.max(ch.wM, ch.dM) * 1.12),
            color: ch.isVault ? '#FDE047' : '#E2E8F0',
            maxAge: 0.62,
          });
          this.spawnRubbleBurst({
            x: impactX,
            y: impactY,
            zM: ch.floorZM + 0.9,
            floorZM: ch.floorZM,
            count: ch.kind === 'skyscraper_slice' ? 32 : 24,
            spreadPx: Math.max(ch.wM, ch.dM) * PX_PER_UNIT * 0.72,
            speedMult: 1.34,
            preferGlass: ch.kind === 'skyscraper_slice',
            preferGold: ch.isVault,
            dirX: ch.nx,
            dirY: ch.ny,
          });
          ch.onImpact?.(impactX, impactY);
        }
      } else {
        // Brief squash/sink into rubble pile before removing heavy chunk
        ch.settleTimer -= dt;
        const s = Math.max(0.05, ch.settleTimer / 0.24);
        ch.mesh.scale.multiplyScalar(Math.pow(0.25, dt * 3.5));
        ch.mesh.position.y -= dt * 2.2;
        if (ch.settleTimer <= 0 || s <= 0.08) {
          if (ch.mesh?.parent) ch.mesh.parent.remove(ch.mesh);
          const last = this.topplingChunks.pop();
          if (i < this.topplingChunks.length) this.topplingChunks[i] = last;
        }
      }
    }

    // ==================== 2. STEP 3D DUST SHOCKWAVE RINGS & GOLD ABSORB RINGS ====================
    for (let i = 0; i < this.dustRings.length; i++) {
      const dr = this.dustRings[i];
      if (!dr.active) continue;
      dr.age += dt;
      if (dr.age >= dr.maxAge) {
        dr.active = false;
        dr.mesh.visible = false;
        continue;
      }
      const u = dr.age / dr.maxAge;
      const ease = 1 - Math.pow(1 - u, 2.4);
      dr.mesh.scale.setScalar(0.5 + ease * dr.maxRadiusM);
      dr.mat.opacity = (1 - u) * 0.76;
    }

    for (let i = 0; i < this.absorbRings.length; i++) {
      const ar = this.absorbRings[i];
      if (!ar.active) continue;
      ar.age += dt;
      if (ar.age >= ar.maxAge) {
        ar.active = false;
        ar.mesh.visible = false;
        continue;
      }
      const u = ar.age / ar.maxAge;
      if (player) {
        const pYM = ((player.elevationPx || 0) + (player.zLiftPx || 0)) / PX_PER_UNIT + 0.85 + u * 0.45;
        ar.mesh.position.set(to3D(player.x), pYM, to3D(player.y));
      }
      ar.mesh.scale.setScalar(ar.baseScale * (0.45 + u * 1.35));
      ar.mat.opacity = (1 - u) * 0.92;
    }

    // ==================== 3. UPDATE 3 BLENDER DEBRIS POOLS (WALL SLABS, GIRDERS, GLASS) ====================
    this._stepDebrisPool(this.slabItems, this.wallSlabMesh, dt);
    this._stepDebrisPool(this.girderItems, this.girderMesh, dt);
    this._stepDebrisPool(this.glassItems, this.glassMesh, dt);

    // ==================== 4. UPDATE 3D GOLD BULLION + MEGA GOLD CRATES + GOLDEN VORTEX TRAILS ====================
    const px = player?.x ?? 0;
    const py = player?.y ?? 0;
    const playerZM = ((player?.elevationPx || 0) + (player?.zLiftPx || 0)) / PX_PER_UNIT + 0.86;

    const stepLootArray = (arr, isCrate = false) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        const gb = arr[i];
        gb.age += dt;
        const dx = px - gb.x;
        const dy = py - gb.y;
        const d2D = Math.hypot(dx, dy);

        // Seamless 1-finger auto-magnet: pulls within magnetRadius OR auto-vacuums after 1.35s so zero gold is ever left behind!
        if (!gb.magneted && player && gb.age >= 0.18 && (d2D <= magnetRadiusPx || gb.age >= 1.35)) {
          gb.magneted = true;
        }

        if (gb.magneted && player) {
          const pullSpeed = Math.min(2150, 560 + gb.age * 780 + Math.max(0, magnetRadiusPx - d2D) * 1.9);
          const invD = 1 / Math.max(1, d2D);
          // Juicy golden vortex spiral into the player!
          const swirl = d2D > 46 ? 0.34 : 0.0;
          const dirX = dx * invD - (dy * invD) * swirl;
          const dirY = dy * invD + (dx * invD) * swirl;
          gb.vx = dirX * pullSpeed;
          gb.vy = dirY * pullSpeed;
          gb.x += gb.vx * dt;
          gb.y += gb.vy * dt;
          const arcLift = d2D > 60 ? Math.sin(Math.min(1, d2D / 240) * Math.PI) * 0.14 : 0;
          gb.zM += ((playerZM + arcLift) - gb.zM) * Math.min(1, dt * 13.5);
          gb.rotY += dt * 16.0;
          gb.rotX *= Math.exp(-dt * 8);

          if (Math.hypot(px - gb.x, py - gb.y) <= 32) {
            this.spawnPlayerAbsorbPulse(px, py, playerZM, isCrate || gb.value >= 50);
            onCollectGold?.(gb.value, gb.x, gb.y, isCrate);
            const last = arr.pop();
            if (i < arr.length) arr[i] = last;
            continue;
          }
        } else {
          gb.vzM -= 21.0 * dt;
          gb.x += gb.vx * dt;
          gb.y += gb.vy * dt;
          gb.zM += gb.vzM * dt;
          gb.rotY += gb.vRotY * dt;

          if (gb.zM <= gb.floorZM + 0.11) {
            gb.zM = gb.floorZM + 0.11;
            if (Math.abs(gb.vzM) > 1.2) {
              gb.vzM = Math.abs(gb.vzM) * 0.50;
              gb.vx *= 0.66;
              gb.vy *= 0.66;
            } else {
              gb.vzM = 0;
              gb.vx *= Math.exp(-dt * 9);
              gb.vy *= Math.exp(-dt * 9);
              gb.rotX = 0;
              gb.zM = gb.floorZM + 0.15 + Math.sin(elapsed * 5.6 + i) * 0.045;
            }
          }
        }
      }
    };

    stepLootArray(this.goldItems, false);
    stepLootArray(this.crateItems, true);

    const gCount = this.goldItems.length;
    this.goldMesh.count = gCount;
    let trailIdx = 0;
    for (let i = 0; i < gCount; i++) {
      const gb = this.goldItems[i];
      const pop = gb.age < 0.12 ? (0.42 + (gb.age / 0.12) * 0.72) : 1.0;
      const sc = gb.scale * pop;
      const gxM = to3D(gb.x);
      const gzM = to3D(gb.y);
      dummy.position.set(gxM, gb.zM, gzM);
      dummy.rotation.set(gb.rotX, gb.rotY, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      this.goldMesh.setMatrixAt(i, dummy.matrix);

      if (gb.magneted) {
        const yaw = -Math.atan2(gb.vy, gb.vx) + Math.PI * 0.5;
        const spdNorm = clamp01(Math.hypot(gb.vx, gb.vy) / 1600);
        dummy.position.set(
          gxM - (gb.vx / Math.max(1, Math.hypot(gb.vx, gb.vy))) * 0.34,
          gb.zM,
          gzM - (gb.vy / Math.max(1, Math.hypot(gb.vx, gb.vy))) * 0.34
        );
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(0.85, 0.85, 0.65 + spdNorm * 1.45);
        dummy.updateMatrix();
        this.goldTrailMesh.setMatrixAt(trailIdx++, dummy.matrix);
      }
    }
    this.goldTrailMesh.count = trailIdx;
    if (gCount > 0) this.goldMesh.instanceMatrix.needsUpdate = true;
    if (trailIdx > 0) this.goldTrailMesh.instanceMatrix.needsUpdate = true;

    const cCount = this.crateItems.length;
    this.goldCrateMesh.count = cCount;
    for (let i = 0; i < cCount; i++) {
      const cr = this.crateItems[i];
      dummy.position.set(to3D(cr.x), cr.zM, to3D(cr.y));
      dummy.rotation.set(cr.rotX, cr.rotY, 0);
      dummy.scale.setScalar(cr.scale);
      dummy.updateMatrix();
      this.goldCrateMesh.setMatrixAt(i, dummy.matrix);
    }
    if (cCount > 0) this.goldCrateMesh.instanceMatrix.needsUpdate = true;

    // ==================== 5. SYNC BLENDER 5.3.1 HEAVY DEMOLITION DRONES ====================
    for (let i = 0; i < MAX_DRONES; i++) {
      const rig = this.droneRigs[i];
      const st = drones[i];
      if (!st) {
        rig.root.visible = false;
        rig.beamMesh.visible = false;
        rig.hitFlare.visible = false;
        continue;
      }

      rig.root.visible = true;
      const dxM = to3D(st.x);
      const dyM = st.zM || 2.9;
      const dzM = to3D(st.y);
      rig.root.position.set(dxM, dyM + Math.sin(elapsed * 4.8 + i * 1.3) * 0.12, dzM);
      rig.root.rotation.y = -(st.yaw || 0) + Math.PI * 0.5;
      rig.tiltGroup.rotation.x = Math.min(0.28, Math.hypot(st.vx || 0, st.vy || 0) * 0.0009);
      rig.tiltGroup.rotation.z = Math.sin(elapsed * 3.4 + i) * 0.08;

      for (let r = 0; r < rig.rotors.length; r++) {
        rig.rotors[r].rotation.y = elapsed * (34 + r * 3) * (r % 2 === 0 ? 1 : -1);
      }

      if (st.laserTimer > 0 && st.laserTarget) {
        const startV = this._vecA.set(dxM, rig.root.position.y - 0.14, dzM);
        const endV = this._vecB.set(
          to3D(st.laserTarget.x),
          st.laserTarget.zM ?? 1.8,
          to3D(st.laserTarget.y)
        );
        const beamLen = startV.distanceTo(endV);
        if (beamLen > 0.15) {
          rig.beamMesh.visible = true;
          rig.beamMesh.position.copy(startV).lerp(endV, 0.5);
          rig.beamMesh.lookAt(endV);
          const pulse = Math.max(0.35, st.laserTimer / 0.18);
          rig.beamMesh.scale.set(pulse, pulse, beamLen);

          rig.hitFlare.visible = true;
          rig.hitFlare.position.copy(endV);
          rig.hitFlare.rotation.y = elapsed * 16;
          rig.hitFlare.scale.setScalar(0.75 + pulse * 0.85);
        } else {
          rig.beamMesh.visible = false;
          rig.hitFlare.visible = false;
        }
      } else {
        rig.beamMesh.visible = false;
        rig.hitFlare.visible = false;
      }
    }

    // ==================== 6. SYNC BLENDER 5.3.1 GOLDEN HYDRAULIC EXCAVATORS ====================
    for (let i = 0; i < MAX_EXCAVATORS; i++) {
      const exRig = this.excavatorRigs[i];
      const st = excavators[i];
      if (!st) {
        exRig.root.visible = false;
        continue;
      }
      exRig.root.visible = true;
      exRig.root.position.set(to3D(st.x), st.elevM || 0.095, to3D(st.y));
      exRig.root.rotation.y = -(st.yaw || 0) + Math.PI * 0.5;

      const thrust = st.strikeAnim > 0 ? Math.sin((st.strikeAnim / 0.24) * Math.PI) : 0;
      const boom = exRig.getBoom();
      if (boom) boom.rotation.x = thrust * 0.34;
      const hammer = exRig.getHammer();
      const basePos = exRig.getBaseHammerPos();
      if (hammer && basePos) {
        hammer.position.y = basePos.y - thrust * 0.22;
        hammer.position.z = basePos.z + thrust * 0.32;
      }
    }

    // ==================== 7. SYNC BLENDER 5.3.1 SPIKED WRECKING BALLS + CHAIN LINKS ====================
    for (let i = 0; i < MAX_WRECKING_BALLS; i++) {
      const wbRig = this.wreckingRigs[i];
      const st = wreckingBalls[i];
      if (!st || !player) {
        wbRig.root.visible = false;
        continue;
      }
      wbRig.root.visible = true;
      const pXM = to3D(px);
      const pZM = to3D(py);
      const bXM = to3D(st.x);
      const bZM = to3D(st.y);
      const bYM = (st.elevM || 0.095) + 0.68;
      wbRig.ballHead.position.set(bXM, bYM, bZM);
      wbRig.ballHead.scale.setScalar(st.scale || 1.08);
      wbRig.ballHead.rotation.y = elapsed * 9.0;
      wbRig.ballHead.rotation.x = elapsed * 5.6;

      for (let c = 0; c < wbRig.chainLinks.length; c++) {
        const u = (c + 1) / (wbRig.chainLinks.length + 1);
        const lk = wbRig.chainLinks[c];
        lk.position.set(
          pXM + (bXM - pXM) * u,
          playerZM * (1 - u) + bYM * u - Math.sin(u * Math.PI) * 0.14,
          pZM + (bZM - pZM) * u
        );
        lk.rotation.y = -(st.angle || 0) + Math.PI * 0.5;
        lk.rotation.z = (c % 2 === 0 ? 0 : Math.PI * 0.5);
      }
    }

    // ==================== 8. SYNC 34m ORBITAL DRAGON LASER PILLAR ====================
    if (orbitalStrike && orbitalStrike.timer > 0) {
      const ol = this.orbitalLaser;
      ol.root.visible = true;
      ol.root.position.set(to3D(orbitalStrike.x), orbitalStrike.elevM || 0.095, to3D(orbitalStrike.y));
      const frac = clamp01(orbitalStrike.timer / Math.max(0.1, orbitalStrike.maxTimer || 0.68));
      const beamScale = Math.sin(frac * Math.PI);
      const wScale = Math.max(0.18, beamScale * (orbitalStrike.scale || 1.2));
      ol.coreCol.scale.set(wScale, 1.0, wScale);
      ol.outerCol.scale.set(wScale * 1.28, 1.0, wScale * 1.28);
      const ringExpand = 1.0 + (1.0 - frac) * 2.1;
      ol.groundRing.scale.setScalar(ringExpand);
      ol.groundRing.rotation.z = elapsed * 6.5;
      ol.innerRing.scale.setScalar(0.85 + beamScale * 0.9);
      ol.innerRing.rotation.z = -elapsed * 9.5;
    } else {
      this.orbitalLaser.root.visible = false;
    }
  }
}

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}
