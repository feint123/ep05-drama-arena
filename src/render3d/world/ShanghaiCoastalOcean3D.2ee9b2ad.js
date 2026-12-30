/**
 * ShanghaiCoastalOcean3D — 【云海天穹 · 黄金环岛】双层 Gerstner 像素物理海洋 + 碎浪浪花 + 360° 可破坏体素椰林遮阳伞与南岸体素木栈桥
 *
 * 严格遵循「除水体、人物外全部由体素组成且可被破坏」：
 *   - 保留水体系统：双层 360° 极坐标 Gerstner 动画海洋环 (`oceanNearMesh`, `oceanFarMesh`) + 碎浪飞沫 (`sprayInst`) + 海雾 (`mistPuffs`)；
 *   - 沙滩地面：当 `VoxelWorldTerrain3D` 激活时，黄金沙滩与湿沙海岸 100% 由多层可破坏体素地形承载（支持在沙滩炸坑、挖出金脉与海水渗流）；
 *   - 南岸木栈桥 (`WoodenPierSection` × 7 段)、360° 环岛椰子树、遮阳伞、躺椅、救生塔、礁石簇 100% 注册为可破坏 3D 微体素实例 (`VoxelWorldProps3D`)；
 *   - 远海航标浮筒、帆船与物理滚动沙滩球 100% 采用贪心网格 3D 体素模型 (`buildVoxelVesselGroup`)！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_CITY_APRON_EDGE,
  R_SHORE_BASE,
  getCircularShoreRadiusPx,
} from '../../data/circularIslandGeography.b73d6b15.js';
import {
  SH_WORLD_W,
  SH_WORLD_H,
  sampleShanghaiCoastAt,
  sampleBeachHeightM,
  sampleBeachSlope,
  sampleCoastalSwashM,
  sampleOceanWaveHeight,
  sampleOceanWaveSlope,
} from '../../data/shanghaiGeography.deb83313.js';
import { WORLD_TEXEL_DENSITY } from '../PixelArtMaterial3D.d8230da1.js';
import {
  createPixelOceanShaderMaterial,
  createPhysicalBeachSandMaterial,
  createCoastalMistPuffMaterial,
} from '../water/CoastalOceanShaders3D.d232c24e.js';
import {
  getShanghaiHydrationGeneration,
} from '../models/BlenderShanghaiLandmarks3D.75f71b85.js';
import { getActiveVoxelTerrain } from './VoxelWorldTerrain3D.ea8d4b64.js';
import {
  getActiveVoxelProps,
  buildVoxelVesselGroup,
} from './VoxelWorldProps3D.b9cb3150.js';

const PX = 32;
const to3D = (px) => px / PX;
const MAX_FOOTPRINTS = 128;
const MAX_SURF_SPRAY = 360;

function sampleLiveSandHeightM(worldXPx, worldYPx) {
  const vt = getActiveVoxelTerrain();
  if (vt) {
    return vt.getGroundHeightMAt(worldXPx, worldYPx);
  }
  return sampleBeachHeightM(worldXPx, worldYPx);
}

/**
 * Builds a seamless 360° polar annular ring BufferGeometry around `(cxM, czM)` with upward (+Y) normals.
 */
function buildPolarRingGeometry(cxM, czM, rInM, rOutM, segTheta, segRadial, vertexFn) {
  const positions = [];
  const uvs = [];
  const extraAttrs = {};
  const indices = [];

  const ensureAttr = (name, itemSize) => {
    if (!extraAttrs[name]) extraAttrs[name] = { itemSize, data: [] };
    return extraAttrs[name].data;
  };

  for (let ir = 0; ir <= segRadial; ir++) {
    const vr = ir / segRadial;
    const r = rInM + (rOutM - rInM) * vr;
    for (let it = 0; it <= segTheta; it++) {
      const ut = it / segTheta;
      const theta = ut * Math.PI * 2.0;
      const x = cxM + Math.cos(theta) * r;
      const z = czM + Math.sin(theta) * r;
      const res = vertexFn(x, z, theta, vr);
      positions.push(x, res.y, z);
      uvs.push(x / 4.0, z / 4.0);
      if (res.attrs) {
        for (const key of Object.keys(res.attrs)) {
          const val = res.attrs[key];
          if (Array.isArray(val)) {
            const arr = ensureAttr(key, val.length);
            for (let k = 0; k < val.length; k++) arr.push(val[k]);
          } else {
            ensureAttr(key, 1).push(val);
          }
        }
      }
    }
  }

  const row = segTheta + 1;
  for (let ir = 0; ir < segRadial; ir++) {
    for (let it = 0; it < segTheta; it++) {
      const i00 = ir * row + it;
      const i10 = i00 + 1;
      const i01 = i00 + row;
      const i11 = i01 + 1;
      const ax = positions[i10 * 3] - positions[i00 * 3];
      const az = positions[i10 * 3 + 2] - positions[i00 * 3 + 2];
      const bx = positions[i01 * 3] - positions[i00 * 3];
      const bz = positions[i01 * 3 + 2] - positions[i00 * 3 + 2];
      const crossY = az * bx - ax * bz;
      if (crossY >= 0) {
        indices.push(i00, i10, i11, i00, i11, i01);
      } else {
        indices.push(i00, i11, i10, i00, i01, i11);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  for (const key of Object.keys(extraAttrs)) {
    const a = extraAttrs[key];
    geo.setAttribute(key, new THREE.Float32BufferAttribute(a.data, a.itemSize));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSandFootprintTexture() {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 48, 64);
  ctx.fillStyle = 'rgba(255, 240, 200, 0.36)';
  ctx.beginPath();
  ctx.ellipse(27, 25, 13, 18, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(26, 48, 9, 10, 0.05, 0, Math.PI * 2);
  ctx.fill();

  const sole = ctx.createRadialGradient(22, 22, 2, 23, 24, 15);
  sole.addColorStop(0.0, 'rgba(62, 42, 20, 0.85)');
  sole.addColorStop(0.68, 'rgba(82, 58, 30, 0.58)');
  sole.addColorStop(1.0, 'rgba(82, 58, 30, 0.0)');
  ctx.fillStyle = sole;
  ctx.beginPath();
  ctx.ellipse(23, 24, 12, 16, 0.06, 0, Math.PI * 2);
  ctx.fill();

  const heel = ctx.createRadialGradient(22, 46, 1, 23, 47, 10);
  heel.addColorStop(0.0, 'rgba(58, 38, 18, 0.82)');
  heel.addColorStop(0.7, 'rgba(82, 58, 30, 0.52)');
  heel.addColorStop(1.0, 'rgba(82, 58, 30, 0.0)');
  ctx.fillStyle = heel;
  ctx.beginPath();
  ctx.ellipse(23, 47, 8, 9, 0.04, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class ShanghaiCoastalOcean3D {
  constructor(worldGroup, {
    sharedWaterUniforms = null,
    genId = getShanghaiHydrationGeneration(),
    voxelTerrain = null,
    voxelProps = null,
  } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'CircularIslandCoastalOcean3D';
    this.genId = genId;
    this.sharedWaterUniforms = sharedWaterUniforms;
    this.voxelTerrain = voxelTerrain || getActiveVoxelTerrain();
    this.voxelProps = voxelProps || getActiveVoxelProps();
    this.floatingProps = [];
    this.beachBalls = [];
    this.footprints = [];
    this.fpCursor = 0;
    this._fpDummy = new THREE.Object3D();
    this._fpColor = new THREE.Color();

    this.sprayEmitters = [];
    this.surfSpray = [];
    this._sprayTimer = 0;
    this._sprayDummy = new THREE.Object3D();
    this._sprayColor = new THREE.Color();

    this.mistPuffs = [];
    this.ownedTextures = [];

    this.sandMat = this.voxelTerrain ? null : createPhysicalBeachSandMaterial(sharedWaterUniforms);
    this.oceanMat = createPixelOceanShaderMaterial(sharedWaterUniforms);

    if (!this.voxelTerrain) {
      this._buildCircularBeachTerrain();
    } else {
      // Submerged outer voxel-toned seabed apron (`R = 104m .. 145m` strictly below ocean waves at `-1.25m`)
      const cxM = to3D(ISLAND_CENTER_X);
      const czM = to3D(ISLAND_CENTER_Y);
      const seabedGeo = buildPolarRingGeometry(cxM, czM, to3D(R_SHORE_BASE + 120), 148.0, 96, 8, (_wx, _wz, _th, vr) => ({
        y: -0.92 - vr * 0.95,
      }));
      this.seabedMesh = new THREE.Mesh(
        seabedGeo,
        new THREE.MeshStandardMaterial({ color: '#8A6F48', roughness: 0.95, metalness: 0.0 })
      );
      this.seabedMesh.userData.skipNormalPass = true;
      this.group.add(this.seabedMesh);
    }

    this._buildCircularOceanMesh();
    this._buildSouthPier();
    this._build360BeachPropsAndVessels();
    this._buildBeachBalls();
    this._initFootprintRing();
    this._initSurfSprayParticles();
    this._buildCircularSeaMist();

    worldGroup.add(this.group);
  }

  _buildCircularBeachTerrain() {
    const cxM = to3D(ISLAND_CENTER_X);
    const czM = to3D(ISLAND_CENTER_Y);
    const rInM = to3D(R_CITY_APRON_EDGE - 18);
    const rOutM = to3D(R_SHORE_BASE + 560);

    const geo = buildPolarRingGeometry(cxM, czM, rInM, rOutM, 192, 34, (wx, wz) => {
      const px = wx * PX;
      const py = wz * PX;
      const c = sampleShanghaiCoastAt(px, py);
      return {
        y: sampleBeachHeightM(px, py),
        attrs: {
          aShoreDistM: c.distFromShorePx / PX,
          aShoreNormal: [c.shoreNormal.nx, c.shoreNormal.ny],
        },
      };
    });

    this.beachMesh = new THREE.Mesh(geo, this.sandMat);
    this.beachMesh.name = 'CircularPhysicalBeachTerrain';
    this.beachMesh.receiveShadow = true;
    this.beachMesh.castShadow = false;
    this.beachMesh.userData.skipNormalPass = true;
    this.group.add(this.beachMesh);
  }

  _buildCircularOceanMesh() {
    const cxM = to3D(ISLAND_CENTER_X);
    const czM = to3D(ISLAND_CENTER_Y);
    const rInM = to3D(R_CITY_APRON_EDGE + 32);
    const rMidM = to3D(R_SHORE_BASE + 920);
    const rFarM = 365.0;

    const oceanVertFn = (wx, wz) => {
      const px = wx * PX;
      const py = wz * PX;
      const c = sampleShanghaiCoastAt(px, py);
      let dM = -c.distFromShorePx / PX;
      if (c.zone === 'city') dM = -4.0;
      return {
        y: 0.04,
        attrs: {
          aCoastDepth: dM,
          aShoreNormal: [c.shoreNormal.nx, c.shoreNormal.ny],
          aRiverMask: 0.0,
        },
      };
    };

    const nearGeo = buildPolarRingGeometry(cxM, czM, rInM, rMidM, 216, 40, oceanVertFn);
    this.oceanNearMesh = new THREE.Mesh(nearGeo, this.oceanMat);
    this.oceanNearMesh.name = 'CircularOceanNearSurf';
    this.oceanNearMesh.userData.skipNormalPass = true;
    this.oceanNearMesh.renderOrder = 3;
    this.group.add(this.oceanNearMesh);

    const farGeo = buildPolarRingGeometry(cxM, czM, rMidM, rFarM, 180, 18, oceanVertFn);
    this.oceanFarMesh = new THREE.Mesh(farGeo, this.oceanMat);
    this.oceanFarMesh.name = 'CircularOceanHorizon';
    this.oceanFarMesh.userData.skipNormalPass = true;
    this.oceanFarMesh.renderOrder = 3;
    this.group.add(this.oceanFarMesh);
  }

  _buildSouthPier() {
    // 7 Destructible 3D Micro-Voxel Wooden Pier Sections extending into the surf along Grand South Axis (x = 3840)
    const yStartPx = ISLAND_CENTER_Y + R_SHORE_BASE - 110;
    const lenPx = 340;
    const segCount = 6;
    const stepPx = lenPx / segCount;
    const vp = this.voxelProps || getActiveVoxelProps();

    for (let i = 0; i < segCount; i++) {
      const py = yStartPx + (i + 0.5) * stepPx;
      if (vp) {
        vp.addProp('WoodenPierSection', ISLAND_CENTER_X, py, {
          yM: -0.78,
          scale: 1.0,
        });
      }
      const c = sampleShanghaiCoastAt(ISLAND_CENTER_X, py);
      if (c.isOcean || c.distFromShorePx < 24) {
        for (const side of [-1, 1]) {
          this.sprayEmitters.push({
            x: to3D(ISLAND_CENTER_X) + side * 1.9,
            z: to3D(py),
            nx: c.shoreNormal.nx,
            nz: c.shoreNormal.ny,
            radius: 0.35,
            intensity: 0.85,
            phase: i * 1.3 + side * 0.7,
          });
        }
      }
    }
    if (vp) {
      vp.addProp('Prop_BeachUmbrella', ISLAND_CENTER_X - 36, yStartPx + lenPx * 0.82, {
        yM: 0.48,
        scale: 0.94,
      });
      // Waterfront harbor bollard & cargo crate clusters along pier edges + coastal plaza info board at entry
      for (const segIdx of [1, 3, 5]) {
        const side = segIdx % 2 === 0 ? -1 : 1;
        vp.addProp('Prop_PierBollardCrates', ISLAND_CENTER_X + side * 44, yStartPx + (segIdx + 0.45) * stepPx, {
          yM: 0.48,
          rotationY: side > 0 ? Math.PI : 0,
          scale: 0.92,
        });
      }
      vp.addProp('Prop_PlazaInfoBoard', ISLAND_CENTER_X + 54, yStartPx - 18, {
        rotationY: 0,
        scale: 0.98,
      });
    }
  }

  _build360BeachPropsAndVessels() {
    const vp = this.voxelProps || getActiveVoxelProps();

    const placeBeach = (asset, px, py, { ry = 0, scale = 1.0, isRock = false } = {}) => {
      const c = sampleShanghaiCoastAt(px, py);
      if (c.isOcean) return;
      const y = sampleLiveSandHeightM(px, py);
      if (vp) {
        vp.addProp(asset, px, py, {
          yM: y - 0.02,
          rotationY: ry,
          scale,
        });
      }
      if (isRock) {
        this.sprayEmitters.push({
          x: to3D(px), z: to3D(py), nx: c.shoreNormal.nx, nz: c.shoreNormal.ny,
          radius: 1.2, intensity: 1.35, phase: (px * 0.013 + py * 0.017) % 6.28,
        });
      }
    };

    // 360° Ring of Destructible Voxel Tropical Palm Trees, Umbrellas, Loungers, Lifeguard Towers & Surf Rocks!
    const beachSlots = 36;
    for (let i = 0; i < beachSlots; i++) {
      const theta = (i / beachSlots) * Math.PI * 2.0 + 0.07;
      if (Math.abs(theta - Math.PI * 0.5) < 0.09) continue;

      const shoreR = getCircularShoreRadiusPx(theta);
      const midBeachR = (R_CITY_APRON_EDGE + shoreR) * 0.5;
      const bx = ISLAND_CENTER_X + Math.cos(theta) * midBeachR;
      const by = ISLAND_CENTER_Y + Math.sin(theta) * midBeachR;
      const faceOutYaw = -theta + Math.PI * 0.5;

      if (i % 4 === 0) {
        placeBeach('Prop_BeachUmbrella', bx, by, { ry: i * 0.9, scale: 1.02 });
        const tx = -Math.sin(theta) * 48;
        const ty = Math.cos(theta) * 48;
        placeBeach('Prop_BeachLounger', bx - tx, by - ty, { ry: faceOutYaw + 0.12, scale: 1.0 });
        placeBeach('Prop_BeachLounger', bx + tx, by + ty, { ry: faceOutYaw - 0.12, scale: 1.0 });
        if (i % 8 === 0) {
          placeBeach('Prop_SortingTrashBin', bx + tx * 1.45, by + ty * 1.45, { ry: faceOutYaw, scale: 0.96 });
        }
        const px2 = ISLAND_CENTER_X + Math.cos(theta + 0.03) * (R_CITY_APRON_EDGE + 110);
        const py2 = ISLAND_CENTER_Y + Math.sin(theta + 0.03) * (R_CITY_APRON_EDGE + 110);
        placeBeach('Prop_PalmTree', px2, py2, { ry: i * 1.4, scale: 1.04 });
      } else if (i % 4 === 2) {
        placeBeach('Prop_PalmTree', bx, by, { ry: i * 1.7, scale: 1.08 });
        const px2 = ISLAND_CENTER_X + Math.cos(theta - 0.025) * (midBeachR - 86);
        const py2 = ISLAND_CENTER_Y + Math.sin(theta - 0.025) * (midBeachR - 86);
        placeBeach('Prop_PalmTree', px2, py2, { ry: i * 2.1 + 0.6, scale: 0.92 });
      } else if (i % 6 === 1) {
        const rx = ISLAND_CENTER_X + Math.cos(theta) * (shoreR - 26);
        const ry = ISLAND_CENTER_Y + Math.sin(theta) * (shoreR - 26);
        placeBeach('Prop_CoastalRockCluster', rx, ry, { ry: i * 1.1, scale: 1.14, isRock: true });
      } else if (i % 9 === 3) {
        placeBeach('Prop_LifeguardTower', bx, by, { ry: faceOutYaw, scale: 0.98 });
      }
    }

    // 48 Active 360° Shoreline Breaking-Surf Spray Emitters around the circular coast
    for (let k = 0; k < 48; k++) {
      const theta = (k / 48) * Math.PI * 2.0;
      const shoreR = getCircularShoreRadiusPx(theta) + 42;
      const sx = ISLAND_CENTER_X + Math.cos(theta) * shoreR;
      const sy = ISLAND_CENTER_Y + Math.sin(theta) * shoreR;
      this.sprayEmitters.push({
        x: to3D(sx),
        z: to3D(sy),
        nx: -Math.cos(theta),
        nz: -Math.sin(theta),
        radius: 2.5,
        intensity: 0.95,
        phase: (k * 0.67) % 6.28,
      });
    }

    // 14 Offshore Bobbing Voxel Ocean Buoys & 10 Voxel Sailboats encircling the 360° ocean!
    for (let i = 0; i < 14; i++) {
      const theta = (i / 14) * Math.PI * 2.0 + 0.12;
      const r = R_SHORE_BASE + 220 + (i % 2) * 70;
      const bx = ISLAND_CENTER_X + Math.cos(theta) * r;
      const by = ISLAND_CENTER_Y + Math.sin(theta) * r;
      const h = buildVoxelVesselGroup('Prop_OceanBuoy', { scale: 1.0 });
      h.position.set(to3D(bx), 0.02, to3D(by));
      h.rotation.y = i * 0.9;
      this.group.add(h);
      const depthM = Math.max(0.7, -sampleShanghaiCoastAt(bx, by).distFromShorePx / PX);
      this.floatingProps.push({ holder: h, baseX: to3D(bx), baseZ: to3D(by), baseY: -0.02, baseYaw: i * 0.9, phase: i * 1.1, isBoat: false, depthM });
    }

    for (let i = 0; i < 10; i++) {
      const theta = (i / 10) * Math.PI * 2.0 + 0.28;
      const r = R_SHORE_BASE + 440 + (i % 3) * 110;
      const sx = ISLAND_CENTER_X + Math.cos(theta) * r;
      const sy = ISLAND_CENTER_Y + Math.sin(theta) * r;
      const yaw = -theta;
      const h = buildVoxelVesselGroup('Prop_Sailboat', { scale: 1.18 });
      h.position.set(to3D(sx), 0.02, to3D(sy));
      h.rotation.y = yaw;
      this.group.add(h);
      const depthM = Math.max(1.4, -sampleShanghaiCoastAt(sx, sy).distFromShorePx / PX);
      this.floatingProps.push({ holder: h, baseX: to3D(sx), baseZ: to3D(sy), baseY: 0.02, baseYaw: yaw, phase: i * 1.7, isBoat: true, depthM });
    }
  }

  _buildBeachBalls() {
    for (let i = 0; i < 8; i++) {
      const theta = (i / 8) * Math.PI * 2.0 + 0.35;
      const r = R_CITY_APRON_EDGE + 190;
      const bx = ISLAND_CENTER_X + Math.cos(theta) * r;
      const by = ISLAND_CENTER_Y + Math.sin(theta) * r;
      const radiusM = 0.41;
      const startY = sampleLiveSandHeightM(bx, by) + radiusM;
      const holder = buildVoxelVesselGroup('Prop_BeachBall', { scale: 1.0 });
      holder.position.set(to3D(bx), startY, to3D(by));
      holder.rotation.y = i * 0.7;
      this.group.add(holder);
      this.beachBalls.push({
        holder, x: to3D(bx), z: to3D(by), y: startY,
        vx: 0, vz: 0, vy: 0, radiusM,
        spinAxis: new THREE.Vector3(1, 0, 0), wasInWater: false,
      });
    }
  }

  _initFootprintRing() {
    const fpTex = createSandFootprintTexture();
    this.ownedTextures.push(fpTex);
    const geo = new THREE.PlaneGeometry(0.32, 0.44);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      map: fpTex, transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    });
    this.fpInst = new THREE.InstancedMesh(geo, mat, MAX_FOOTPRINTS);
    this.fpInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fpInst.userData.skipNormalPass = true;
    this.fpInst.frustumCulled = false;

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_FOOTPRINTS; i++) {
      this.fpInst.setMatrixAt(i, zero);
      this.fpInst.setColorAt(i, new THREE.Color('#C8A870'));
      this.footprints.push({ x: 0, z: 0, y: 0.12, yaw: 0, age: 99, maxAge: 6, isWet: false });
    }
    this.fpInst.instanceMatrix.needsUpdate = true;
    if (this.fpInst.instanceColor) this.fpInst.instanceColor.needsUpdate = true;
    this.group.add(this.fpInst);
  }

  _initSurfSprayParticles() {
    const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    const mat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF', transparent: true, opacity: 0.92, depthWrite: false,
    });
    this.sprayInst = new THREE.InstancedMesh(geo, mat, MAX_SURF_SPRAY);
    this.sprayInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sprayInst.userData.skipNormalPass = true;
    this.sprayInst.frustumCulled = false;
    this.sprayInst.renderOrder = 6;

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const col = new THREE.Color('#E8FBFF');
    for (let i = 0; i < MAX_SURF_SPRAY; i++) {
      this.sprayInst.setMatrixAt(i, zero);
      this.sprayInst.setColorAt(i, col);
    }
    this.sprayInst.instanceMatrix.needsUpdate = true;
    if (this.sprayInst.instanceColor) this.sprayInst.instanceColor.needsUpdate = true;
    this.group.add(this.sprayInst);
  }

  _spawnSprayDroplet(x, y, z, vx, vy, vz, colorHex, scale = 1.0) {
    if (this.surfSpray.length >= MAX_SURF_SPRAY) this.surfSpray.shift();
    this.surfSpray.push({
      x, y, z, vx, vy, vz,
      life: 0.45 + Math.random() * 0.42, maxLife: 0.87, scale, color: colorHex,
    });
  }

  _buildCircularSeaMist() {
    const puffBaseMat = createCoastalMistPuffMaterial(this.sharedWaterUniforms);
    const puffGeo = new THREE.PlaneGeometry(7.6, 5.8);
    for (let i = 0; i < 28; i++) {
      const theta = (i / 28) * Math.PI * 2.0;
      const r = getCircularShoreRadiusPx(theta) + 140 + (i % 3) * 85;
      const bx = to3D(ISLAND_CENTER_X + Math.cos(theta) * r);
      const bz = to3D(ISLAND_CENTER_Y + Math.sin(theta) * r);
      const pMat = puffBaseMat.clone();
      pMat.uniforms.uTime = this.sharedWaterUniforms?.uTime || { value: 0 };
      pMat.uniforms.uSunDir = this.sharedWaterUniforms?.uSunDir || { value: new THREE.Vector3(-0.42, 0.72, 0.5).normalize() };
      pMat.uniforms.uPhase.value = i * 0.73;
      pMat.uniforms.uOpacity.value = 0.0;
      const mesh = new THREE.Mesh(puffGeo, pMat);
      mesh.position.set(bx, 0.95, bz);
      mesh.rotation.x = -0.45;
      mesh.userData.skipNormalPass = true;
      mesh.renderOrder = 8;
      this.group.add(mesh);
      this.mistPuffs.push({
        mesh, mat: pMat, baseX: bx, baseY: 0.45, baseZ: bz,
        nx: -Math.cos(theta), nz: -Math.sin(theta), phase: i * 0.73,
      });
    }
    puffBaseMat.dispose();
  }

  stampSandFootprint(worldX, worldY, yaw = 0, isWet = false) {
    if (!this.fpInst) return;
    const xM = to3D(worldX);
    const zM = to3D(worldY);
    const stepSide = (this.fpCursor % 2 === 0 ? 1 : -1) * 0.17;
    const ox = -Math.sin(yaw) * stepSide;
    const oz = Math.cos(yaw) * stepSide;

    const slot = this.footprints[this.fpCursor];
    this.fpCursor = (this.fpCursor + 1) % MAX_FOOTPRINTS;
    slot.x = xM + ox;
    slot.z = zM + oz;
    slot.y = sampleLiveSandHeightM(worldX + ox * PX, worldY + oz * PX) + 0.018;
    slot.yaw = yaw;
    slot.age = 0;
    slot.maxAge = isWet ? 4.5 : 10.5;
    slot.isWet = isWet;
  }

  update(dt, elapsed, engine) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    if (this.oceanMat?.uniforms?.uTime) {
      this.oceanMat.uniforms.uTime.value = elapsed;
    }

    for (let i = 0; i < this.floatingProps.length; i++) {
      const f = this.floatingProps[i];
      if (!f.holder) continue;
      const wh = sampleOceanWaveHeight(f.baseX, f.baseZ, elapsed, f.depthM);
      const { dhdx, dhdz } = sampleOceanWaveSlope(f.baseX, f.baseZ, elapsed, f.depthM);
      f.holder.position.y = f.baseY + wh + 0.04;
      const tiltScale = f.isBoat ? 0.78 : 1.15;
      f.holder.rotation.x = Math.max(-0.28, Math.min(0.28, dhdz * tiltScale));
      f.holder.rotation.z = Math.max(-0.28, Math.min(0.28, -dhdx * tiltScale));
      if (f.isBoat) {
        f.holder.rotation.y = f.baseYaw + Math.sin(elapsed * 0.35 + f.phase) * 0.08;
      }
    }

    const p = engine?.player;
    const focusX = engine?.hd2d?.debugCameraOverride
      ? engine.hd2d.debugCameraOverride.targetX
      : (p ? to3D(p.x) : 120);
    const focusZ = engine?.hd2d?.debugCameraOverride
      ? engine.hd2d.debugCameraOverride.targetZ
      : (p ? to3D(p.y) : 210);

    this._sprayTimer -= safeDt;
    if (this._sprayTimer <= 0 && this.sprayEmitters.length > 0) {
      this._sprayTimer = 0.05;
      for (let i = 0; i < this.sprayEmitters.length; i++) {
        const em = this.sprayEmitters[i];
        if (Math.hypot(em.x - focusX, em.z - focusZ) > 78) continue;
        const burst = Math.pow(Math.max(0, Math.sin(elapsed * 2.15 + em.phase)), 3.0);
        if (burst < 0.22) continue;
        const count = em.intensity > 1.1 ? 3 : (burst > 0.65 ? 2 : 1);
        for (let k = 0; k < count; k++) {
          const sx = em.x + (Math.random() - 0.5) * em.radius * 1.4;
          const sz = em.z + (Math.random() - 0.5) * em.radius * 0.55;
          const col = k === 0 ? '#FFFFFF' : (k === 1 ? '#D8F5FF' : '#9CE2F8');
          this._spawnSprayDroplet(
            sx, 0.14 + burst * 0.26, sz,
            em.nx * (0.7 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.3,
            (1.6 + Math.random() * 2.1) * (0.75 + burst * 0.55) * em.intensity,
            em.nz * (0.7 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.3,
            col, 0.9 + burst * 0.55
          );
        }
      }
    }

    let activeSpray = 0;
    for (let i = this.surfSpray.length - 1; i >= 0; i--) {
      const sp = this.surfSpray[i];
      sp.life -= safeDt;
      if (sp.life <= 0) {
        this.surfSpray.splice(i, 1);
        continue;
      }
      sp.vy -= 7.8 * safeDt;
      sp.x += sp.vx * safeDt;
      sp.y += sp.vy * safeDt;
      sp.z += sp.vz * safeDt;
      if (sp.y < 0.02) {
        this.surfSpray.splice(i, 1);
        continue;
      }
      const s = sp.scale * Math.max(0.32, sp.life / sp.maxLife);
      this._sprayDummy.position.set(
        Math.round(sp.x * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY,
        Math.round(sp.y * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY,
        Math.round(sp.z * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY
      );
      this._sprayDummy.scale.setScalar(s);
      this._sprayDummy.updateMatrix();
      this.sprayInst.setMatrixAt(activeSpray, this._sprayDummy.matrix);
      this._sprayColor.set(sp.color);
      this.sprayInst.setColorAt(activeSpray, this._sprayColor);
      activeSpray++;
    }
    this._sprayDummy.scale.setScalar(0);
    this._sprayDummy.updateMatrix();
    for (let i = activeSpray; i < MAX_SURF_SPRAY; i++) {
      this.sprayInst.setMatrixAt(i, this._sprayDummy.matrix);
    }
    this.sprayInst.instanceMatrix.needsUpdate = true;
    if (this.sprayInst.instanceColor) this.sprayInst.instanceColor.needsUpdate = true;

    const steppedT = Math.floor(elapsed * 10) / 10;
    for (let i = 0; i < this.mistPuffs.length; i++) {
      const mp = this.mistPuffs[i];
      const cyc = (steppedT * 0.22 + mp.phase * 0.17) % 1;
      mp.mesh.position.set(
        mp.baseX + Math.sin(steppedT * 0.9 + mp.phase) * 0.95 + mp.nx * cyc * 1.8,
        mp.baseY + cyc * 1.55,
        mp.baseZ + Math.cos(steppedT * 0.7 + mp.phase) * 0.55 + mp.nz * cyc * 1.8
      );
      const sc = 0.85 + cyc * 1.15;
      mp.mesh.scale.set(sc, sc * 0.82, 1);
      if (mp.mat.uniforms?.uOpacity) {
        mp.mat.uniforms.uOpacity.value = Math.sin(cyc * Math.PI) * 0.34;
      }
    }

    const pxM = p ? to3D(p.x) : -9999;
    const pzM = p ? to3D(p.y) : -9999;
    const pSpd = p ? Math.hypot(p.vx || 0, p.vy || 0) / PX : 0;
    const waterRT = engine?.hd2d?.waterRaytracer || engine?.hd2d?.builder?.waterRaytracer;

    for (let i = 0; i < this.beachBalls.length; i++) {
      const b = this.beachBalls[i];
      if (!b.holder) continue;
      const dx = b.x - pxM;
      const dz = b.z - pzM;
      const d = Math.hypot(dx, dz);
      const kickDist = b.radiusM + (p?.activeMount ? 1.15 : 0.78);
      if (d < kickDist && d > 0.001) {
        const nx = dx / d;
        const nz = dz / d;
        const kickPower = Math.max(3.6, Math.min(9.5, pSpd * 0.9 + 3.2));
        b.vx = nx * kickPower + ((p?.vx || 0) / PX) * 0.35;
        b.vz = nz * kickPower + ((p?.vy || 0) / PX) * 0.35;
        b.vy = Math.max(b.vy, 2.2 + Math.min(2.6, kickPower * 0.25));
      }

      b.x += b.vx * safeDt;
      b.z += b.vz * safeDt;

      if (b.x < -3) { b.x = -3; b.vx = Math.abs(b.vx) * 0.65; }
      if (b.x > to3D(SH_WORLD_W) + 3) { b.x = to3D(SH_WORLD_W) + 3; b.vx = -Math.abs(b.vx) * 0.65; }
      if (b.z < -3) { b.z = -3; b.vz = Math.abs(b.vz) * 0.65; }
      if (b.z > to3D(SH_WORLD_H) + 3) { b.z = to3D(SH_WORLD_H) + 3; b.vz = -Math.abs(b.vz) * 0.65; }

      const c = sampleShanghaiCoastAt(b.x * PX, b.z * PX);
      const swashM = sampleCoastalSwashM(b.x, b.z, elapsed);
      const inSwash = c.distFromShorePx / PX <= swashM;
      const inSea = c.isOcean || inSwash;
      if (c.isOcean) {
        const depthM = Math.max(0.25, -c.distFromShorePx / PX);
        const wh = sampleOceanWaveHeight(b.x, b.z, elapsed, depthM);
        const targetY = 0.04 + wh + b.radiusM * 0.42;
        if (!b.wasInWater && b.vy < -0.5) {
          waterRT?.triggerRipple?.(b.x * PX, b.z * PX, 0.85, { spawnSplash: true, dropletCount: 5 });
        }
        b.vy += (targetY - b.y) * 18.0 * safeDt;
        b.vy *= Math.exp(-3.6 * safeDt);
        b.y += b.vy * safeDt;
        b.vx += c.shoreNormal.nx * 0.62 * safeDt;
        b.vz += c.shoreNormal.ny * 0.62 * safeDt;
        b.vx *= Math.exp(-1.4 * safeDt);
        b.vz *= Math.exp(-1.4 * safeDt);
      } else {
        const beachY = sampleLiveSandHeightM(b.x * PX, b.z * PX);
        const floorY = beachY + b.radiusM;
        const slope = sampleBeachSlope(b.x * PX, b.z * PX);
        b.vx -= slope.dhdx * 9.8 * safeDt;
        b.vz -= slope.dhdz * 9.8 * safeDt;
        b.vy -= 14.5 * safeDt;
        b.y += b.vy * safeDt;
        const bounce = c.isSand ? (inSwash || c.isWetSand ? 0.62 : 0.44) : 0.66;
        if (b.y < floorY) {
          b.y = floorY;
          b.vy = Math.abs(b.vy) > 0.8 ? -b.vy * bounce : 0;
          if (!b.wasInWater && inSwash) {
            waterRT?.triggerRipple?.(b.x * PX, b.z * PX, 0.48, { spawnSplash: true, dropletCount: 3 });
          }
        }
        const damp = c.isSand ? (inSwash || c.isWetSand ? 1.9 : 3.2) : 1.5;
        b.vx *= Math.exp(-damp * safeDt);
        b.vz *= Math.exp(-damp * safeDt);
      }
      b.wasInWater = inSea;
      b.holder.position.set(b.x, b.y, b.z);
      const spd = Math.hypot(b.vx, b.vz);
      if (spd > 0.04) {
        b.spinAxis.set(b.vz / spd, 0, -b.vx / spd);
        b.holder.rotateOnWorldAxis(b.spinAxis, (spd * safeDt) / b.radiusM);
      }
    }

    if (this.fpInst) {
      let dirty = false;
      for (let i = 0; i < MAX_FOOTPRINTS; i++) {
        const fp = this.footprints[i];
        if (fp.age >= fp.maxAge) continue;
        dirty = true;
        const c = sampleShanghaiCoastAt(fp.x * PX, fp.z * PX);
        const swashM = sampleCoastalSwashM(fp.x, fp.z, elapsed);
        const washed = (c.distFromShorePx / PX) <= swashM + 0.12;
        fp.age += safeDt * (washed ? 4.5 : 1.0);
        const fade = Math.max(0, 1 - fp.age / fp.maxAge);
        if (fade <= 0.01) {
          this._fpDummy.scale.set(0, 0, 0);
        } else {
          this._fpDummy.position.set(fp.x, fp.y, fp.z);
          this._fpDummy.rotation.set(0, -fp.yaw, 0);
          this._fpDummy.scale.set(1, 1, 1);
          this._fpColor.set(fp.isWet || washed ? '#634729' : '#B8955B').multiplyScalar(0.55 + fade * 0.45);
          this.fpInst.setColorAt(i, this._fpColor);
        }
        this._fpDummy.updateMatrix();
        this.fpInst.setMatrixAt(i, this._fpDummy.matrix);
      }
      if (dirty) {
        this.fpInst.instanceMatrix.needsUpdate = true;
        if (this.fpInst.instanceColor) this.fpInst.instanceColor.needsUpdate = true;
      }
    }
  }

  dispose() {
    if (this.beachMesh?.geometry) this.beachMesh.geometry.dispose();
    if (this.seabedMesh?.geometry) this.seabedMesh.geometry.dispose();
    if (this.seabedMesh?.material) this.seabedMesh.material.dispose();
    if (this.oceanNearMesh?.geometry) this.oceanNearMesh.geometry.dispose();
    if (this.oceanFarMesh?.geometry) this.oceanFarMesh.geometry.dispose();
    if (this.sandMat) this.sandMat.dispose();
    if (this.oceanMat) this.oceanMat.dispose();
    for (const t of this.ownedTextures || []) t?.dispose?.();
    this.ownedTextures = [];
    for (const mp of this.mistPuffs || []) mp.mat?.dispose?.();
    if (this.fpInst) {
      this.fpInst.geometry?.dispose?.();
      this.fpInst.material?.dispose?.();
    }
    if (this.sprayInst) {
      this.sprayInst.geometry?.dispose?.();
      this.sprayInst.material?.dispose?.();
    }
    this.floatingProps = [];
    this.beachBalls = [];
    this.sprayEmitters = [];
    this.surfSpray = [];
  }
}
