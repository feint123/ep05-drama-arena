/**
 * VoxelRubbleLoot3D — 100% 3D 微体素刚体断裂倾覆物理 + 全微体素重工破拆军团 + 超爽 3D 体素金砖磁暴漩涡系统
 *
 * 严格遵循「除水体、人物外全部由体素组成，拆迁做到极致」：
 * 1. 全套重工拆迁军团与战利品 100% 切换为 3D 贪心网格微体素几何体 (`VoxelSkyscraperModules3D.js`)：
 *    - `Armada_GoldBullion`（720 块 3D 阶梯微体素 999.9 足金砖）+ `Armada_MegaGoldCrate`（48 口微体素重装金库宝箱）；
 *    - `Armada_Chunk_WallSlab`（带外露橙色钢筋的微体素混凝土断板）、`Armada_Chunk_SteelGirder`（微体素工字钢梁）、`Armada_Chunk_GlassPane`（微体素幕墙玻璃片）；
 *    - 6 架 3D 微体素四旋翼重工破拆无人机 (`Drone_Body` + 4 组高速旋转 `Drone_Rotor`)；
 *    - 4 台 3D 微体素履带式黄金液压挖掘机 (`Excavator_Chassis` + `Excavator_Boom` + 往复冲击 `Excavator_Hammer`)；
 *    - 2 颗 3D 微体素黑金尖刺破拆流星铁球 (`Armada_SpikedWreckingBall` + 5 节 `Armada_ChainLink`)！
 * 2. 摩天巨塔与 10,000 层通天塔抽层坠落：
 *    - 整层 3D 微体素塔身模块 (`mountVoxelSkyscraperModule`) 横向剪切飞出翻滚坠落，砸击地面瞬间在街道炸出真实 3D 体素深坑 (`onImpact`)！
 * 3. 动态弹坑高程贴合：
 *    - 所有弹跳金砖、金库箱与钢筋断块实时采样 `getActiveVoxelGroundElevationPxAt`，会真实滚落并弹跳在刚炸出的地下弹坑与金脉坑底！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { VoxelBuildingFracture3D } from './VoxelBuildingFracture3D.b3aaf020.js';
import {
  flushDirtySkyscraperSlices,
  getArmadaVoxelMaterial,
  getVoxelArmadaGeometry,
  mountVoxelSkyscraperModule,
} from './VoxelSkyscraperModules3D.b831ef00.js';
import { getActiveVoxelGroundElevationPxAt } from './VoxelWorldTerrain3D.ea8d4b64.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

const MAX_WALL_SLABS = 260;
const MAX_STEEL_GIRDERS = 180;
const MAX_GLASS_SHARDS = 260;
const MAX_GOLD_BARS = 720;
const MAX_GOLD_TRAILS = 180;
const GOLD_MERGE_SOFT_CAP = 240;
const MAX_GOLD_CRATES = 48;
const MAX_DRONES = 6;
const MAX_EXCAVATORS = 4;
const MAX_WRECKING_BALLS = 2;
const MAX_TOPPLING_CHUNKS = 18;
const MAX_DUST_RINGS = 24;
const MAX_ABSORB_RINGS = 16;

/**
 * Zero-allocation XYZ-Euler TRS matrix writer directly into InstancedMesh Float32Array.
 * Eliminates per-instance Object3D/Quaternion/Matrix4 work across 1,000+ dynamic debris & gold instances.
 */
function writeMatrixDirect(arr, o, x, y, z, rx, ry, rz, sx, sy, sz) {
  const cx = Math.cos(rx), sinx = Math.sin(rx);
  const cy = Math.cos(ry), siny = Math.sin(ry);
  const cz = Math.cos(rz), sinz = Math.sin(rz);
  const ae = cx * cz, af = cx * sinz, be = sinx * cz, bf = sinx * sinz;
  arr[o] = (cy * cz) * sx;
  arr[o + 1] = (af + be * siny) * sx;
  arr[o + 2] = (bf - ae * siny) * sx;
  arr[o + 3] = 0;
  arr[o + 4] = (-cy * sinz) * sy;
  arr[o + 5] = (ae - bf * siny) * sy;
  arr[o + 6] = (be + af * siny) * sy;
  arr[o + 7] = 0;
  arr[o + 8] = siny * sz;
  arr[o + 9] = (-sinx * cy) * sz;
  arr[o + 10] = (cx * cy) * sz;
  arr[o + 11] = 0;
  arr[o + 12] = x;
  arr[o + 13] = y;
  arr[o + 14] = z;
  arr[o + 15] = 1;
}

function sampleLiveFloorYM(worldXPx, worldYPx, fallbackZM = 0.105) {
  const elevPx = getActiveVoxelGroundElevationPxAt(worldXPx, worldYPx);
  if (elevPx !== null) {
    return 0.105 + elevPx / PX_PER_UNIT;
  }
  return fallbackZM;
}

function buildVoxelDroneRig3D(slotIdx = 0) {
  const root = new THREE.Group();
  root.name = `VoxelHeavyDrone3D_${slotIdx}`;
  root.visible = false;

  const tiltGroup = new THREE.Group();
  root.add(tiltGroup);

  const mat = getArmadaVoxelMaterial();
  const bodyMesh = new THREE.Mesh(getVoxelArmadaGeometry('Drone_Body'), mat);
  bodyMesh.castShadow = true;
  tiltGroup.add(bodyMesh);

  const rotorGeo = getVoxelArmadaGeometry('Drone_Rotor');
  const rotors = [];
  for (const [rx, rz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
    const rMesh = new THREE.Mesh(rotorGeo, mat);
    rMesh.position.set(rx, 0.18, rz);
    tiltGroup.add(rMesh);
    rotors.push(rMesh);
  }

  // Twin Voxel-Square Plasma Cutting Laser Beam + Golden Sheath
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  const coreGeo = new THREE.BoxGeometry(0.09, 0.09, 1.0);
  const sheathGeo = new THREE.BoxGeometry(0.22, 0.22, 1.0);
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
    new THREE.BoxGeometry(0.38, 0.38, 0.38),
    new THREE.MeshBasicMaterial({ color: '#FEF08A' })
  );
  hitFlare.visible = false;
  hitFlare.userData.skipNormalPass = true;

  return {
    root,
    tiltGroup,
    rotors,
    beamMesh: beamGroup,
    hitFlare,
  };
}

function buildVoxelGoldenExcavatorRig3D(slotIdx = 0) {
  const root = new THREE.Group();
  root.name = `VoxelGoldenExcavator3D_${slotIdx}`;
  root.visible = false;

  const mat = getArmadaVoxelMaterial();
  const chassis = new THREE.Mesh(getVoxelArmadaGeometry('Excavator_Chassis'), mat);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  root.add(chassis);

  const boomPivot = new THREE.Group();
  boomPivot.position.set(0, 0.90, 0.22);
  const boomMesh = new THREE.Mesh(getVoxelArmadaGeometry('Excavator_Boom'), mat);
  boomMesh.castShadow = true;
  boomPivot.add(boomMesh);
  root.add(boomPivot);

  const baseHammerPos = new THREE.Vector3(0, 0.22, 1.08);
  const hammerSlide = new THREE.Mesh(getVoxelArmadaGeometry('Excavator_Hammer'), mat);
  hammerSlide.position.copy(baseHammerPos);
  hammerSlide.castShadow = true;
  boomPivot.add(hammerSlide);

  return {
    root,
    getBoom: () => boomPivot,
    getHammer: () => hammerSlide,
    getBaseHammerPos: () => baseHammerPos,
  };
}

function buildVoxelWreckingBallRig3D(slotIdx = 0) {
  const root = new THREE.Group();
  root.name = `VoxelWreckingBall3D_${slotIdx}`;
  root.visible = false;

  const mat = getArmadaVoxelMaterial();
  const ballHead = new THREE.Group();
  const ballMesh = new THREE.Mesh(getVoxelArmadaGeometry('Armada_SpikedWreckingBall'), mat);
  ballMesh.castShadow = true;
  ballHead.add(ballMesh);
  root.add(ballHead);

  const linkGeo = getVoxelArmadaGeometry('Armada_ChainLink');
  const chainLinks = [];
  for (let c = 0; c < 5; c++) {
    const lkMesh = new THREE.Mesh(linkGeo, mat);
    root.add(lkMesh);
    chainLinks.push(lkMesh);
  }

  return { root, ballHead, chainLinks };
}

function buildOrbitalDragonLaser3D() {
  const root = new THREE.Group();
  root.name = 'VoxelOrbitalDragonLaserPillar3D';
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

  // Stepped square voxel beam columns!
  const coreCol = new THREE.Mesh(new THREE.BoxGeometry(0.95, 34.0, 0.95), coreMat);
  coreCol.position.y = 17.0;
  coreCol.userData.skipNormalPass = true;
  root.add(coreCol);

  const outerCol = new THREE.Mesh(new THREE.BoxGeometry(2.35, 34.0, 2.35), sheathMat);
  outerCol.position.y = 17.0;
  outerCol.userData.skipNormalPass = true;
  root.add(outerCol);

  const groundRing = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.55, 8), sheathMat);
  groundRing.rotation.x = -Math.PI * 0.5;
  groundRing.position.y = 0.09;
  groundRing.userData.skipNormalPass = true;
  root.add(groundRing);

  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.70, 1.22, 8), cyanHaloMat);
  innerRing.rotation.x = -Math.PI * 0.5;
  innerRing.position.y = 0.12;
  innerRing.userData.skipNormalPass = true;
  root.add(innerRing);

  return { root, coreCol, outerCol, groundRing, innerRing };
}

function buildVoxelFractureBlock3D(wM = 6.2, hM = 3.4, dM = 4.8) {
  const pivot = new THREE.Group();
  const mat = getArmadaVoxelMaterial();
  const body = new THREE.Mesh(getVoxelArmadaGeometry('Armada_Chunk_WallSlab'), mat);
  body.scale.set(wM / 0.64, hM / 0.16, dM / 0.50);
  body.position.y = hM * 0.5;
  body.castShadow = true;
  pivot.add(body);
  return pivot;
}

export class VoxelRubbleLoot3D {
  constructor(parentGroup = null) {
    this.group = new THREE.Group();
    this.group.name = 'VoxelPhysicsDestructionAndArmada3D';
    if (parentGroup) parentGroup.add(this.group);

    this._dummy = new THREE.Object3D();
    this._vecA = new THREE.Vector3();
    this._vecB = new THREE.Vector3();

    const armadaMat = getArmadaVoxelMaterial();

    // ==================== 1. THREE 3D MICRO-VOXEL DEBRIS POOLS (WALL SLABS / GIRDERS / GLASS) ====================
    this.wallSlabMesh = new THREE.InstancedMesh(
      getVoxelArmadaGeometry('Armada_Chunk_WallSlab'),
      armadaMat,
      MAX_WALL_SLABS
    );
    this.wallSlabMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.wallSlabMesh.castShadow = false;
    this.wallSlabMesh.receiveShadow = false;
    this.wallSlabMesh.frustumCulled = false;
    this.wallSlabMesh.count = 0;
    this.wallSlabMesh.visible = false;
    this.group.add(this.wallSlabMesh);

    this.girderMesh = new THREE.InstancedMesh(
      getVoxelArmadaGeometry('Armada_Chunk_SteelGirder'),
      armadaMat,
      MAX_STEEL_GIRDERS
    );
    this.girderMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.girderMesh.castShadow = false;
    this.girderMesh.receiveShadow = false;
    this.girderMesh.frustumCulled = false;
    this.girderMesh.count = 0;
    this.girderMesh.visible = false;
    this.group.add(this.girderMesh);

    this.glassMesh = new THREE.InstancedMesh(
      getVoxelArmadaGeometry('Armada_Chunk_GlassPane'),
      armadaMat,
      MAX_GLASS_SHARDS
    );
    this.glassMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.glassMesh.castShadow = false;
    this.glassMesh.receiveShadow = false;
    this.glassMesh.frustumCulled = false;
    this.glassMesh.count = 0;
    this.glassMesh.visible = false;
    this.group.add(this.glassMesh);

    this.slabItems = [];
    this.girderItems = [];
    this.glassItems = [];

    // ==================== 2. 100% 3D LOW-POLY GOLD BULLION + MEGA VAULT CRATES (48) ====================
    this.goldMesh = new THREE.InstancedMesh(
      getVoxelArmadaGeometry('Armada_GoldBullion'),
      armadaMat,
      MAX_GOLD_BARS
    );
    this.goldMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.goldMesh.castShadow = false;
    this.goldMesh.receiveShadow = false;
    this.goldMesh.frustumCulled = false;
    this.goldMesh.count = 0;
    this.goldMesh.visible = false;
    this.group.add(this.goldMesh);

    this.goldCrateMesh = new THREE.InstancedMesh(
      getVoxelArmadaGeometry('Armada_MegaGoldCrate'),
      armadaMat,
      MAX_GOLD_CRATES
    );
    this.goldCrateMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.goldCrateMesh.castShadow = false;
    this.goldCrateMesh.receiveShadow = false;
    this.goldCrateMesh.frustumCulled = false;
    this.goldCrateMesh.count = 0;
    this.goldCrateMesh.visible = false;
    this.group.add(this.goldCrateMesh);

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
      MAX_GOLD_TRAILS
    );
    this.goldTrailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.goldTrailMesh.frustumCulled = false;
    this.goldTrailMesh.userData.skipNormalPass = true;
    this.goldTrailMesh.count = 0;
    this.goldTrailMesh.visible = false;
    this.group.add(this.goldTrailMesh);

    this.goldItems = [];
    this.crateItems = [];

    // ==================== 3. RIGID-BODY TOPPLING VOXEL SKYSCRAPER SLICES & SHOCK RINGS ====================
    this.topplingRoot = new THREE.Group();
    this.topplingRoot.name = 'RigidBodyTopplingVoxelStructures3D';
    this.group.add(this.topplingRoot);
    this.topplingChunks = [];

    this.dustRings = [];
    const ringGeo = new THREE.RingGeometry(0.58, 1.0, 16);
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
    const absorbGeo = new THREE.RingGeometry(0.52, 0.68, 12);
    absorbGeo.rotateX(-Math.PI * 0.5);
    absorbGeo.userData.sharedGeo = true;
    for (let i = 0; i < MAX_ABSORB_RINGS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#FDE047',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(absorbGeo, mat);
      mesh.visible = false;
      mesh.userData.skipNormalPass = true;
      this.group.add(mesh);
      this.absorbRings.push({ mesh, mat, active: false, age: 0, maxAge: 0.28, baseScale: 1.0 });
    }
    this._absorbPulseCd = 0;

    // ==================== 4. 100% 3D MICRO-VOXEL AUTONOMOUS DEMOLITION ARMADA ====================
    this.droneRigs = [];
    for (let d = 0; d < MAX_DRONES; d++) {
      const rig = buildVoxelDroneRig3D(d);
      this.group.add(rig.root, rig.beamMesh, rig.hitFlare);
      this.droneRigs.push(rig);
    }

    this.excavatorRigs = [];
    for (let e = 0; e < MAX_EXCAVATORS; e++) {
      const ex = buildVoxelGoldenExcavatorRig3D(e);
      this.group.add(ex.root);
      this.excavatorRigs.push(ex);
    }

    this.wreckingRigs = [];
    for (let w = 0; w < MAX_WRECKING_BALLS; w++) {
      const wb = buildVoxelWreckingBallRig3D(w);
      this.group.add(wb.root);
      this.wreckingRigs.push(wb);
    }

    this.orbitalLaser = buildOrbitalDragonLaser3D();
    this.group.add(this.orbitalLaser.root);

    // 5. Real-Time Teardown-Style 3.48cm 3D Micro-Voxel Building Fracture & 6-Neighbor Flood-Fill Collapse Engine!
    this.voxelFracture = new VoxelBuildingFracture3D(this.group, this);
  }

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
    this.wallSlabMesh.visible = false;
    this.girderMesh.count = 0;
    this.girderMesh.visible = false;
    this.glassMesh.count = 0;
    this.glassMesh.visible = false;
    this.goldMesh.count = 0;
    this.goldMesh.visible = false;
    this.goldCrateMesh.count = 0;
    this.goldCrateMesh.visible = false;
    this.goldTrailMesh.count = 0;
    this.goldTrailMesh.visible = false;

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
    this.voxelFracture?.clear();
  }

  spawnDustShockRing({ x, y, floorZM = 0.08, maxRadiusM = 5.2, color = '#E2E8F0', maxAge = 0.55 } = {}) {
    let slot = this.dustRings.find((r) => !r.active);
    if (!slot) slot = this.dustRings[0];
    const liveFloor = sampleLiveFloorYM(x, y, floorZM);
    slot.active = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.maxRadiusM = maxRadiusM;
    slot.mat.color.set(color);
    slot.mat.opacity = 0.78;
    slot.mesh.position.set(to3D(x), liveFloor + 0.09, to3D(y));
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

  spawnTopplingStructureChunk({
    kind = 'building_upper',
    x,
    y,
    startYM = 2.2,
    floorZM = 0.10,
    wM = 6.2,
    hM = 3.2,
    dM = 4.8,
    scale = 1.0,
    assetName = null,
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
      mountVoxelSkyscraperModule(meshGroup, assetName, {
        x: 0,
        y: 0,
        z: 0,
        scale,
        castShadow: true,
        receiveShadow: true,
      });
    } else {
      meshGroup = buildVoxelFractureBlock3D(wM, hM, dM);
    }

    meshGroup.position.set(to3D(x), startYM, to3D(y));
    this.topplingRoot.add(meshGroup);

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

      const roll = i % 6;
      const isGlass = (preferGlass && roll <= 2) || roll === 5;
      const isGirder = !isGlass && (roll === 2 || (preferGold && roll === 3));

      const targetPool = isGlass ? this.glassItems : (isGirder ? this.girderItems : this.slabItems);
      const cap = isGlass ? MAX_GLASS_SHARDS : (isGirder ? MAX_STEEL_GIRDERS : MAX_WALL_SLABS);
      const sx = x + (Math.random() - 0.5) * spreadPx;
      const sy = y + (Math.random() - 0.5) * spreadPx;
      const liveFloor = sampleLiveFloorYM(sx, sy, floorZM);

      const debrisItem = {
        x: sx,
        y: sy,
        zM: Math.max(liveFloor + 0.16, zM + (Math.random() - 0.25) * 1.1),
        floorZM: liveFloor,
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
    const curBars = this.goldItems.length;
    const numBars = curBars >= GOLD_MERGE_SOFT_CAP
      ? Math.min(rawBars, curBars > 360 ? 6 : 12)
      : rawBars;

    const crateShareTotal = numCrates > 0 ? Math.floor(totalValue * 0.42) : 0;
    const barShareTotal = Math.max(1, Math.round(totalValue) - crateShareTotal);

    if (numCrates > 0) {
      const eachCrateVal = Math.max(5, Math.floor(crateShareTotal / numCrates));
      for (let c = 0; c < numCrates; c++) {
        if (this.crateItems.length >= MAX_GOLD_CRATES) {
          this.crateItems[c % MAX_GOLD_CRATES].value += eachCrateVal;
          continue;
        }
        const a = (Math.PI * 2 * c) / numCrates + Math.random() * 0.4;
        const cSpd = (95 + Math.random() * 140) * fountainBoost;
        const cx = x + Math.cos(a) * 14;
        const cy = y + Math.sin(a) * 14;
        const liveFloor = sampleLiveFloorYM(cx, cy, floorZM);
        this.crateItems.push({
          x: cx,
          y: cy,
          zM: Math.max(liveFloor + 0.35, zM + 0.4),
          floorZM: liveFloor,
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

    const baseVal = Math.max(1, Math.floor(barShareTotal / numBars));
    let remainder = Math.max(0, barShareTotal - baseVal * numBars);

    for (let i = 0; i < numBars; i++) {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      const bonusOverflow = (i === numBars - 1 && remainder > 0) ? remainder : 0;
      if (bonusOverflow > 0) remainder = 0;
      const barVal = baseVal + extra + bonusOverflow;

      if (this.goldItems.length >= GOLD_MERGE_SOFT_CAP && (this.goldItems.length >= MAX_GOLD_BARS || (i & 1) === 1)) {
        const poolLen = this.goldItems.length;
        this._goldFoldCursor = ((this._goldFoldCursor || 0) + 1) % poolLen;
        const targetBar = this.goldItems[this._goldFoldCursor];
        targetBar.value += barVal;
        targetBar.scale = targetBar.value >= 250 ? 1.42 : (targetBar.value >= 80 ? 1.28 : (targetBar.value >= 25 ? 1.18 : 1.0));
        continue;
      }

      const ang = (Math.PI * 2 * i) / numBars + (Math.random() - 0.5) * 0.52;
      const spd = (78 + Math.random() * 195) * fountainBoost;
      const gx = x + Math.cos(ang) * (Math.random() * spreadPx * 0.5);
      const gy = y + Math.sin(ang) * (Math.random() * spreadPx * 0.5);
      const liveFloor = sampleLiveFloorYM(gx, gy, floorZM);

      this.goldItems.push({
        x: gx,
        y: gy,
        zM: Math.max(liveFloor + 0.25, zM + Math.random() * 0.85),
        floorZM: liveFloor,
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
    const decay95 = Math.exp(-dt * 9.5);
    const decay12 = Math.exp(-dt * 12);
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

      rb.floorZM = sampleLiveFloorYM(rb.x, rb.y, rb.floorZM);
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
          rb.vx *= decay95;
          rb.vy *= decay95;
          rb.vRotX = 0;
          rb.vRotZ = 0;
          rb.rotX *= decay12;
          rb.rotZ *= decay12;
        }
      }
    }

    const count = items.length;
    instMesh.count = count;
    instMesh.visible = count > 0;
    if (count > 0) {
      const arr = instMesh.instanceMatrix.array;
      for (let i = 0; i < count; i++) {
        const rb = items[i];
        const s = rb.scale * (rb.life < 0.30 ? (rb.life / 0.30) : 1.0);
        writeMatrixDirect(arr, i * 16, rb.x / PX_PER_UNIT, rb.zM, rb.y / PX_PER_UNIT, rb.rotX, rb.rotY, rb.rotZ, s, s, s);
      }
      instMesh.instanceMatrix.clearUpdateRanges?.();
      instMesh.instanceMatrix.addUpdateRange?.(0, count * 16);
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

    // ==================== 1. STEP RIGID-BODY TOPPLING VOXEL SKYSCRAPER SLICES ====================
    for (let i = this.topplingChunks.length - 1; i >= 0; i--) {
      const ch = this.topplingChunks[i];
      if (!ch.shattered) {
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
        ch.mesh.rotation.set(ch.ny * ch.tiltAngle, ch.mesh.rotation.y + ch.spinY * dt, -ch.nx * ch.tiltAngle);

        ch.floorZM = sampleLiveFloorYM(ch.x, ch.y, ch.floorZM);
        const impactThreshold = ch.floorZM + (ch.kind === 'building_upper' ? 0.32 : 0.42);
        if (ch.yM <= impactThreshold && (ch.vyM < 0 || ch.tiltAngle >= 1.05)) {
          ch.yM = impactThreshold;
          ch.shattered = true;
          ch.settleTimer = 0.24;

          const impactX = ch.x + ch.nx * (ch.wM * 0.38) * PX_PER_UNIT;
          const impactY = ch.y + ch.ny * (ch.dM * 0.38) * PX_PER_UNIT;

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

    // ==================== 3. UPDATE VOXEL FRACTURE, DIRTY SKYSCRAPER SLICES & 3 DEBRIS POOLS ====================
    flushDirtySkyscraperSlices(1);
    this.voxelFracture?.update(dt, elapsed);
    this._stepDebrisPool(this.slabItems, this.wallSlabMesh, dt);
    this._stepDebrisPool(this.girderItems, this.girderMesh, dt);
    this._stepDebrisPool(this.glassItems, this.glassMesh, dt);

    // ==================== 4. UPDATE 3D MICRO-VOXEL GOLD BULLION + CRATES + VORTEX TRAILS ====================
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

        if (!gb.magneted && player && gb.age >= 0.18 && (d2D <= magnetRadiusPx || gb.age >= 1.35)) {
          gb.magneted = true;
        }

        if (gb.magneted && player) {
          const pullSpeed = Math.min(2150, 560 + gb.age * 780 + Math.max(0, magnetRadiusPx - d2D) * 1.9);
          const invD = 1 / Math.max(1, d2D);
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

          gb.floorZM = sampleLiveFloorYM(gb.x, gb.y, gb.floorZM);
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
    this.goldMesh.visible = gCount > 0;
    const goldArr = this.goldMesh.instanceMatrix.array;
    const trailArr = this.goldTrailMesh.instanceMatrix.array;
    let trailIdx = 0;
    for (let i = 0; i < gCount; i++) {
      const gb = this.goldItems[i];
      const pop = gb.age < 0.12 ? (0.42 + (gb.age / 0.12) * 0.72) : 1.0;
      const sc = gb.scale * pop;
      const gxM = gb.x / PX_PER_UNIT;
      const gzM = gb.y / PX_PER_UNIT;
      writeMatrixDirect(goldArr, i * 16, gxM, gb.zM, gzM, gb.rotX, gb.rotY, 0, sc, sc, sc);

      if (gb.magneted && trailIdx < MAX_GOLD_TRAILS) {
        const spd = Math.hypot(gb.vx, gb.vy) || 1;
        const yaw = -Math.atan2(gb.vy, gb.vx) + Math.PI * 0.5;
        const spdNorm = clamp01(spd / 1600);
        writeMatrixDirect(
          trailArr,
          (trailIdx++) * 16,
          gxM - (gb.vx / spd) * 0.34,
          gb.zM,
          gzM - (gb.vy / spd) * 0.34,
          0,
          yaw,
          0,
          0.85,
          0.85,
          0.65 + spdNorm * 1.45
        );
      }
    }
    this.goldTrailMesh.count = trailIdx;
    this.goldTrailMesh.visible = trailIdx > 0;
    if (gCount > 0) {
      this.goldMesh.instanceMatrix.clearUpdateRanges?.();
      this.goldMesh.instanceMatrix.addUpdateRange?.(0, gCount * 16);
      this.goldMesh.instanceMatrix.needsUpdate = true;
    }
    if (trailIdx > 0) {
      this.goldTrailMesh.instanceMatrix.clearUpdateRanges?.();
      this.goldTrailMesh.instanceMatrix.addUpdateRange?.(0, trailIdx * 16);
      this.goldTrailMesh.instanceMatrix.needsUpdate = true;
    }

    const cCount = this.crateItems.length;
    this.goldCrateMesh.count = cCount;
    this.goldCrateMesh.visible = cCount > 0;
    if (cCount > 0) {
      const crateArr = this.goldCrateMesh.instanceMatrix.array;
      for (let i = 0; i < cCount; i++) {
        const cr = this.crateItems[i];
        writeMatrixDirect(crateArr, i * 16, cr.x / PX_PER_UNIT, cr.zM, cr.y / PX_PER_UNIT, cr.rotX, cr.rotY, 0, cr.scale, cr.scale, cr.scale);
      }
      this.goldCrateMesh.instanceMatrix.clearUpdateRanges?.();
      this.goldCrateMesh.instanceMatrix.addUpdateRange?.(0, cCount * 16);
      this.goldCrateMesh.instanceMatrix.needsUpdate = true;
    }

    // ==================== 5. SYNC 3D MICRO-VOXEL HEAVY DEMOLITION DRONES ====================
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

    // ==================== 6. SYNC 3D MICRO-VOXEL GOLDEN HYDRAULIC EXCAVATORS ====================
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

    // ==================== 7. SYNC 3D MICRO-VOXEL SPIKED WRECKING BALLS + CHAIN LINKS ====================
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

    // ==================== 8. SYNC 34m VOXEL ORBITAL DRAGON LASER PILLAR ====================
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
