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
} from './HD2DTextures.d1173898.js';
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
} from './PropsAndBeasts3D.b5126f13.js';
import { EnterableBuildingManager3D } from './EnterableBuildings3D.83c3d87e.js';
import { InteractiveLitGrass3D } from './InteractiveGrassAndCrowd3D.fae34213.js';
import { WaterPixelRaytracer3D } from './WaterPixelRaytracer3D.23df1c59.js';
import { MountainPeaks3D, getElevationPxAt } from './MountainPeaks3D.f542cc07.js';
import { CritterEcologyManager3D } from './Critters3D.c5b1d8e7.js';
import {
  synthesizeProceduralBuildingsForBlueprint,
  paintProceduralAutotiledTerrain,
  buildProcedural3DCurbs,
  buildUtilityPolesAndPowerLines3D,
} from './ProceduralWorldPCG.c214c44b.js';
import { MultiFloorInteriorManager3D } from './MultiFloorInterior3D.61789da0.js';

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

function buildRealistic3DFloorCanvas(srcCanvas, sceneId, blueprint, worldW = 5120, worldH = 3584) {
  // Native 16px/m texel resolution: 160m x 16 = 2560, 112m x 16 = 1792 (18.35MB instead of 73.4MB, <= 2560px)
  const w = worldW;
  const h = worldH;
  const scale = 0.5;
  const out = document.createElement('canvas');
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  const ctx = out.getContext('2d', { willReadFrequently: true }) || out.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  if (srcCanvas && srcCanvas.width > 0 && srcCanvas.height > 0) {
    ctx.drawImage(srcCanvas, 0, 0, out.width, out.height);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  if (sceneId === 'ep01_dragon_king') {
    const ix0 = 1664;
    const ix1 = 2176;
    const iy0 = 896;
    const iy1 = 1536;

    ctx.fillStyle = 'rgba(16, 122, 87, 0.34)';
    ctx.fillRect(0, iy0 + 6, ix0 - 36, 54);
    ctx.fillRect(ix1 + 36, iy0 + 6, w - ix1 - 36, 54);
    ctx.fillRect(0, iy1 - 60, ix0 - 36, 54);
    ctx.fillRect(ix1 + 36, iy1 - 60, w - ix1 - 36, 54);

    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(0, iy0 + 60, ix0 - 36, 4);
    ctx.fillRect(ix1 + 36, iy0 + 60, w - ix1 - 36, 4);
    ctx.fillRect(0, iy1 - 64, ix0 - 36, 4);
    ctx.fillRect(ix1 + 36, iy1 - 64, w - ix1 - 36, 4);

    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, iy0 - 6, ix0, 6);
    ctx.fillRect(ix1, iy0 - 6, w - ix1, 6);
    ctx.fillRect(0, iy1, ix0, 6);
    ctx.fillRect(ix1, iy1, w - ix1, 6);

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 6;
    ctx.strokeRect(96, 1184, 1408, 64);
    ctx.strokeRect(2336, 1184, 1344, 64);
    ctx.strokeRect(3904, 1184, 1088, 64);

    ctx.fillStyle = '#F1F5F9';
    for (let x = 48; x < w - 48; x += 72) {
      if (x > ix0 - 80 && x < ix1 + 40) continue;
      ctx.fillRect(x, 1066, 40, 4);
      ctx.fillRect(x, 1362, 40, 4);
    }

    for (let y = 32; y < h - 32; y += 68) {
      if (y > iy0 - 80 && y < iy1 + 40) continue;
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(1790, y, 4, 38);
      ctx.fillRect(2046, y, 4, 38);
    }
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(1914, 0, 4, iy0 - 88);
    ctx.fillRect(1922, 0, 4, iy0 - 88);
    ctx.fillRect(1914, iy1 + 88, 4, h - iy1 - 88);
    ctx.fillRect(1922, iy1 + 88, 4, h - iy1 - 88);

    ctx.fillStyle = '#F8FAFC';
    for (let y = iy0 + 16; y < iy1 - 16; y += 28) {
      ctx.fillRect(ix0 - 76, y, 56, 14);
      ctx.fillRect(ix1 + 20, y, 56, 14);
    }
    ctx.fillRect(ix0 - 90, iy1 - 310, 8, 298);
    ctx.fillRect(ix1 + 82, iy0 + 12, 8, 298);

    for (let x = ix0 + 16; x < ix1 - 16; x += 28) {
      ctx.fillRect(x, iy0 - 76, 14, 56);
      ctx.fillRect(x, iy1 + 20, 14, 56);
    }
    ctx.fillRect(ix0 + 12, iy0 - 90, 240, 8);
    ctx.fillRect(1928, iy1 + 82, 236, 8);

    const drawHArrow = (ax, ay, dir) => {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
      ctx.fillRect(ax - 24, ay - 3, 44, 6);
      for (let k = 0; k < 5; k++) {
        const px = dir > 0 ? ax + 16 + k * 3 : ax - 24 - k * 3;
        ctx.fillRect(px, ay - (11 - k * 2), 3, (11 - k * 2) * 2);
      }
    };
    for (const ax of [1380, 920]) {
      drawHArrow(ax, 1312, 1);
      drawHArrow(ax, 1416, 1);
    }
    for (const ax of [2460, 2960, 4120]) {
      drawHArrow(ax, 1016, -1);
      drawHArrow(ax, 1120, -1);
    }

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 4;
    ctx.strokeRect(1010, iy0 + 8, 220, 50);
    ctx.strokeRect(2650, iy1 - 58, 220, 50);
    ctx.font = '900 20px monospace';
    ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BUS 公交专用', 1120, iy0 + 34);
    ctx.fillText('BUS 公交专用', 2760, iy1 - 32);

    ctx.fillStyle = 'rgba(9, 13, 24, 0.34)';
    ctx.fillRect(0, iy0, ix0, 6);
    ctx.fillRect(ix1, iy0, w - ix1, 6);
    ctx.fillRect(0, iy1 - 6, ix0, 6);
    ctx.fillRect(ix1, iy1 - 6, w - ix1, 6);

    ctx.fillStyle = '#EAB308';
    ctx.fillRect(40, iy0 - 34, ix0 - 60, 10);
    ctx.fillRect(ix1 + 20, iy0 - 34, w - ix1 - 60, 10);
    ctx.fillRect(40, iy1 + 26, ix0 - 60, 10);
    ctx.fillRect(ix1 + 20, iy1 + 26, w - ix1 - 60, 10);
    ctx.fillRect(ix0 - 34, 40, 10, iy0 - 74);
    ctx.fillRect(ix1 + 24, 40, 10, iy0 - 74);
    ctx.fillRect(ix0 - 34, iy1 + 34, 10, h - iy1 - 74);
    ctx.fillRect(ix1 + 24, iy1 + 34, 10, h - iy1 - 74);

    for (let gx = 180; gx < w - 120; gx += 260) {
      if (gx > ix0 - 80 && gx < ix1 + 80) continue;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(gx, iy0 + 2, 26, 12);
      ctx.fillRect(gx + 80, iy1 - 14, 26, 12);
      ctx.fillStyle = '#475569';
      for (let s = 3; s < 24; s += 5) {
        ctx.fillRect(gx + s, iy0 + 4, 2, 8);
        ctx.fillRect(gx + 80 + s, iy1 - 12, 2, 8);
      }
      if ((gx / 260) % 2 === 0) {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(gx + 40, 934, 20, 20);
        ctx.fillStyle = '#475569';
        ctx.fillRect(gx + 43, 937, 14, 14);
      }
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    for (const ty of [1004, 1026, 1108, 1130, 1300, 1322, 1404, 1426]) {
      for (let tx = 0; tx < w; tx += 10) {
        if (((tx * 7 + ty) % 5) !== 0) ctx.fillRect(tx, ty, 7, 3);
      }
    }

    for (const [cx, cy, cw, ch] of [[2440, 304, 80, 260], [2952, 304, 80, 280], [3192, 1936, 80, 210], [4376, 1856, 88, 260]]) {
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.strokeRect(cx + 4, cy + 4, cw - 8, ch - 8);
    }
  } else if (sceneId === 'ep02_cultivation_sys') {
    // Crisp Flush Jade Inlaid Formation Socket on the Central Sect Square (2064, 1560)
    const fcx = 2064;
    const fcy = 1560;
    ctx.fillStyle = '#0B1727';
    ctx.beginPath();
    ctx.arc(fcx, fcy, 208, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.strokeRect(fcx - 172, fcy - 172, 344, 344);

    ctx.strokeStyle = 'rgba(94, 234, 212, 0.42)';
    ctx.lineWidth = 6;
    ctx.strokeRect(1664, 120, 800, 3320);

    for (const r of blueprint?.rects || []) {
      if (r.t !== 'water_canal' && r.t !== 'spirit_pond') continue;
      const rx = r.c * 32;
      const ry = r.r * 32;
      const rw = r.w * 32;
      const rh = r.h * 32;
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 4;
      ctx.strokeRect(rx, ry, rw, rh);
      for (let k = 0; k < 18; k++) {
        const lx = rx + 24 + ((k * 137) % Math.max(32, rw - 48));
        const ly = ry + 24 + ((k * 251) % Math.max(32, rh - 48));
        ctx.fillStyle = '#15803D';
        ctx.fillRect(lx, ly, 16, 12);
        if (k % 3 === 0) {
          ctx.fillStyle = '#F472B6';
          ctx.fillRect(lx + 5, ly + 2, 6, 6);
        }
      }
    }
  } else if (sceneId === 'ep03_rule_horror') {
    for (let x = 2304; x < 3760; x += 24) {
      ctx.fillStyle = ((x / 24) % 2 === 0) ? '#EAB308' : '#090D16';
      ctx.fillRect(x, 2264, 24, 10);
      ctx.fillRect(x, 2432, 24, 10);
    }
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.38)';
    ctx.lineWidth = 6;
    ctx.strokeRect(1856, 1180, 608, 640);
  }

  // V32 Lush 16px/m Pixel Turf Micro-Detail across all Grass Terrain Cells (clover clusters, mossy dapple, wildflower dots & border dithering)
  {
    const cols = Math.round(w / 32) || 160;
    const rows = Math.round(h / 32) || 112;
    const grassGrid = Array.from({ length: rows }, () => new Uint8Array(cols));
    if ((blueprint?.base || 'asphalt') === 'grass') {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) grassGrid[r][c] = 1;
      }
    }
    for (const rect of blueprint?.rects || []) {
      const c0 = Math.max(0, Math.floor(rect.c));
      const r0 = Math.max(0, Math.floor(rect.r));
      const c1 = Math.min(cols, Math.ceil(rect.c + rect.w));
      const r1 = Math.min(rows, Math.ceil(rect.r + rect.h));
      const val = rect.t === 'grass' ? 1 : 0;
      for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) grassGrid[r][c] = val;
      }
    }
    for (const gz of blueprint?.grassZones || []) {
      const c0 = Math.max(0, Math.floor(gz.c));
      const r0 = Math.max(0, Math.floor(gz.r));
      const c1 = Math.min(cols, Math.ceil(gz.c + gz.w));
      const r1 = Math.min(rows, Math.ceil(gz.r + gz.h));
      for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) grassGrid[r][c] = 2;
      }
    }

    const turfPal = sceneId === 'ep02_cultivation_sys'
      ? { dark: '#134E3A', mid: '#1D6B4F', hi: '#349B74', flower: '#A7F3D0' }
      : sceneId === 'ep03_rule_horror'
        ? { dark: '#132A24', mid: '#1D3E35', hi: '#2C5B4C', flower: '#FB7185' }
        : { dark: '#1A4D24', mid: '#296E32', hi: '#469C4E', flower: '#FEF08A' };

    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        const gVal = grassGrid[r][c];
        if (!gVal) continue;
        const bx = c * 32;
        const by = r * 32;
        const hSeed = (c * 73 + r * 139) & 255;

        ctx.fillStyle = (hSeed & 1) === 0 ? turfPal.dark : turfPal.mid;
        ctx.globalAlpha = gVal === 2 ? 0.52 : 0.38;
        ctx.fillRect(bx + ((hSeed * 3) % 22), by + ((hSeed * 7) % 22), 8, 6);
        ctx.fillStyle = turfPal.hi;
        ctx.fillRect(bx + ((hSeed * 11 + 6) % 24), by + ((hSeed * 5 + 4) % 24), 6, 4);
        ctx.fillRect(bx + 6 + (hSeed % 16), by + 8 + ((hSeed >> 2) % 14), 2, 4);
        ctx.fillRect(bx + 4 + (hSeed % 16), by + 10 + ((hSeed >> 2) % 14), 6, 2);

        if ((hSeed % 11) === 0) {
          ctx.globalAlpha = 0.78;
          ctx.fillStyle = turfPal.flower;
          ctx.fillRect(bx + 10 + (hSeed % 12), by + 10 + ((hSeed >> 3) % 12), 2, 2);
        }

        ctx.globalAlpha = 0.55;
        ctx.fillStyle = turfPal.dark;
        if (!grassGrid[r - 1][c]) {
          for (let ox = 2; ox < 30; ox += 6) ctx.fillRect(bx + ox, by, 4, 2);
        }
        if (!grassGrid[r + 1][c]) {
          for (let ox = 4; ox < 30; ox += 6) ctx.fillRect(bx + ox, by + 30, 4, 2);
        }
        if (!grassGrid[r][c - 1]) {
          for (let oy = 2; oy < 30; oy += 6) ctx.fillRect(bx, by + oy, 2, 4);
        }
        if (!grassGrid[r][c + 1]) {
          for (let oy = 4; oy < 30; oy += 6) ctx.fillRect(bx + 30, by + oy, 2, 4);
        }
      }
    }
    ctx.globalAlpha = 1.0;
  }

  const specks = sceneId === 'ep02_cultivation_sys'
    ? ['#94A3B8', '#E2E8F0', '#5EEAD4', '#F9A8D4']
    : sceneId === 'ep03_rule_horror'
      ? ['#334155', '#1E293B', '#475569', '#881337']
      : ['#475569', '#64748B', '#94A3B8', '#D97706'];
  for (let i = 0; i < 1600; i++) {
    const sx = ((i * 233 + 29) % (w - 12)) & ~1;
    const sy = ((i * 389 + 53) % (h - 12)) & ~1;
    ctx.fillStyle = specks[i % specks.length];
    ctx.globalAlpha = (i % 5 === 0) ? 0.50 : 0.28;
    ctx.fillRect(sx, sy, (i % 3 === 0) ? 4 : 2, 2);
  }
  ctx.globalAlpha = 1.0;

  // V34 47-Tile 8-Neighbor Blob & Corner-Wang Procedural Terrain Autotiling!
  paintProceduralAutotiledTerrain(ctx, blueprint, sceneId, w, h);

  ctx.fillStyle = 'rgba(9, 13, 24, 0.24)';
  const pcgBuildings = synthesizeProceduralBuildingsForBlueprint(blueprint, sceneId);
  for (const b of pcgBuildings) {
    ctx.fillRect(b.x - 6, (b.y || 96) + (b.d || 156) - 4, (b.w || 184) + 12, 16);
  }

  return out;
}

function createGradientBackdrop(stops, ownedTextures, centerX = 60, w = 320, h = 96) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const ctx = c.getContext('2d', { willReadFrequently: true }) || c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 128);
  const tex = canvasToPixelTexture(c, { linear: true });
  if (ownedTextures) ownedTextures.push(tex);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, fog: false, depthWrite: false })
  );
  mesh.userData.skipNormalPass = true;
  mesh.position.set(centerX, 26, -48);
  mesh.renderOrder = -10;
  return mesh;
}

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

    // 6. Xianxia 3D Skeletal Mythical Beasts & 3D Floating Immortal Treasures
    for (const bst of blueprint?.beasts3D || []) {
      const mesh = buildXianxiaBeast3D(bst.kind, bst);
      const bstElevM = getElevationPxAt(blueprint, bst.x, bst.y) / PX_PER_UNIT;
      mesh.position.set(to3DX(bst.x), bstElevM, to3DZ(bst.y));
      if (bst.facing < 0) mesh.rotation.y = Math.PI;
      worldGroup.add(mesh);
      this.beastNodes.push({
        spec: bst,
        mesh,
        x: bst.x,
        y: bst.y,
        homeX: bst.x,
        homeY: bst.y,
        vx: bst.patrol ? (bst.facing >= 0 ? (bst.patrolSpeed || 24) : -(bst.patrolSpeed || 24)) : 0,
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

  // ==================== DISTRICT 3D LANDMARKS ====================

  _buildUrbanParkFountain3D(worldGroup) {
    const g = new THREE.Group();
    const stoneMat = toonMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
    const waterMat = new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.75 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.55, 0.48, 12), stoneMat);
    rim.position.y = 0.24;
    rim.castShadow = true;
    rim.receiveShadow = true;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.42, 12), waterMat);
    pool.userData.skipNormalPass = true;
    pool.position.y = 0.30;
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.45, 8), stoneMat);
    tier.position.y = 0.85;
    tier.castShadow = true;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.55, 0.32, 10), stoneMat);
    bowl.position.y = 1.52;
    const jet = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), new THREE.MeshBasicMaterial({ color: '#E0F2FE' }));
    jet.position.y = 2.05;
    g.add(rim, pool, tier, bowl, jet);
    g.position.set(to3DX(2928), 0, to3DZ(490));
    worldGroup.add(g);
    this.animatedNodes.push({ kind: 'spin_float', mesh: jet, baseY: 2.05, phase: 1.2 });
  }

  /**
   * V31 Redesigned Xianxia Central Formation: 【九霄太极星盘剑阵】
   * - Flush ground-inlaid triple counter-rotating 16px/m pixel-art celestial rune discs (y = 0.015..0.036m, ZERO leg clipping!)
   * - 4 Corner Sword-Steles at exact physical collider positions (2064 ± 160, 1560 ± 160 => cx ± 5.0m, cz ± 5.0m)
   * - 8 High-Altitude Orbiting Spirit Swords (y = 4.35m) circling above the square without ever clipping characters!
   */
  _buildXianxiaCentralBaguaAltar3D(worldGroup) {
    const cx = to3DX(2064);
    const cz = to3DZ(1560);
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    // 1. Flush Carved White-Jade Outer Rim (only 0.025m proud of ground so feet never sink!)
    const jadeMat = toonMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
    const bronzeMat = toonMat({ map: createMetalPixelTexture('#D97706', '#FEF08A', '#78350F') });
    const darkJadeMat = toonMat({ map: createCarvedStoneTexture('#0F766E', '#115E59', '#5EEAD4') });

    const rimGeo = new THREE.RingGeometry(6.15, 6.62, 16);
    rimGeo.rotateX(-Math.PI * 0.5);
    const rimMesh = new THREE.Mesh(rimGeo, jadeMat);
    rimMesh.position.y = 0.012;
    rimMesh.userData.skipNormalPass = true;
    g.add(rimMesh);

    // 2. Three Counter-Rotating 16px/m Pixel-Art Star-Compass & Bagua Rune Layers!
    const layerSpecs = [
      { layer: 'outer', size: 12.3, y: 0.018, speed: 0.18, opacity: 0.92 },
      { layer: 'middle', size: 11.4, y: 0.026, speed: -0.32, opacity: 0.95 },
      { layer: 'core', size: 10.6, y: 0.034, speed: 0.48, opacity: 0.96 },
    ];
    for (const sp of layerSpecs) {
      const tex = createCelestialFormationRingTexture(sp.layer);
      const planeGeo = new THREE.PlaneGeometry(sp.size, sp.size);
      planeGeo.rotateX(-Math.PI * 0.5);
      const ringMesh = new THREE.Mesh(
        planeGeo,
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: sp.opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      ringMesh.userData.skipNormalPass = true;
      ringMesh.position.y = sp.y;
      g.add(ringMesh);
      this.animatedNodes.push({ kind: 'formation_ring', mesh: ringMesh, speed: sp.speed });
    }

    // 3. Four Corner Physical Sword-Steles (四象镇阵剑碑) aligned 1:1 with SceneRenderer colliders (cx ± 5.0m, cz ± 5.0m)!
    const runeMat = new THREE.MeshBasicMaterial({ color: '#5EEAD4' });
    const goldGlowMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });
    const corners = [[-5.0, -5.0], [5.0, -5.0], [-5.0, 5.0], [5.0, 5.0]];
    corners.forEach(([ox, oz], idx) => {
      const stele = new THREE.Group();
      stele.position.set(ox, 0, oz);

      // Stepped Jade Pedestal (1.15m x 1.05m footprint matching w:40, h:36 collider!)
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 1.06), jadeMat);
      p1.position.y = 0.12;
      p1.castShadow = true;
      p1.receiveShadow = true;
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.84), darkJadeMat);
      p2.position.y = 0.36;
      p2.castShadow = true;

      // Carved Jade Tablet Body + Glowing Vertical Pixel Rune Inscription
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.35, 0.38), jadeMat);
      body.position.y = 1.65;
      body.castShadow = true;
      const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.72, 0.42), runeMat);
      runeStrip.position.y = 1.68;
      runeStrip.userData.skipNormalPass = true;

      // Bronze Sword-Guard Cap + Giant Ancient Sword Embedded Downward in Crown!
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.52), bronzeMat);
      cap.position.y = 2.88;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.20), bronzeMat);
      guard.position.y = 3.24;
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.14), bronzeMat);
      hilt.position.y = 3.52;
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldGlowMat);
      pommel.position.y = 3.84;
      pommel.userData.skipNormalPass = true;

      // Floating Spirit Crystal hovering above each Sword-Stele
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), runeMat);
      orb.position.y = 4.38;
      orb.userData.skipNormalPass = true;

      stele.add(p1, p2, body, runeStrip, cap, guard, hilt, pommel, orb);
      // Slight inward yaw toward formation center
      stele.lookAt(0, 0, 0);
      g.add(stele);
      this.animatedNodes.push({ kind: 'spin_float', mesh: orb, baseY: 4.38, phase: idx * 1.57 });
    });

    // 4. Eight High-Altitude Orbiting Spirit Swords (九霄环阵飞剑 at y = 4.25m — overhead & majestic!)
    const bladeMat = new THREE.MeshBasicMaterial({ color: '#BAE6FD' });
    const coreBladeMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    for (let s = 0; s < 8; s++) {
      const sw = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.32, 0.05), bladeMat);
      const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.18, 0.07), coreBladeMat);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.10), bronzeMat);
      guard.position.y = 0.52;
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.09), bronzeMat);
      grip.position.y = 0.72;
      for (const part of [blade, bladeCore, guard, grip]) part.userData.skipNormalPass = true;
      sw.add(blade, bladeCore, guard, grip);
      sw.rotation.z = 0.22;
      g.add(sw);
      this.animatedNodes.push({
        kind: 'orbit_sword',
        mesh: sw,
        radius: 5.15,
        baseY: 4.25,
        angleOffset: (s / 8) * Math.PI * 2,
        speed: 0.62,
      });
    }

    worldGroup.add(g);
  }

  _buildHorrorCentralClockMonument3D(worldGroup) {
    const g = new THREE.Group();
    const stoneMat = toonMat({ map: createCarvedStoneTexture('#64748B', '#334155', '#CBD5E1', 2, 2) });
    const trimMat = toonMat({ map: createMetalPixelTexture('#881337', '#FB7185', '#334155') });
    const faceTex = createNeonSignTexture('04:04 禁行', '#4C0519', '#FB7185', false);

    const base1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 3.2), stoneMat);
    base1.position.y = 0.18;
    base1.castShadow = true;
    const base2 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 2.3), trimMat);
    base2.position.y = 0.56;
    base2.castShadow = true;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.58, 4.3, 1.58), stoneMat);
    shaft.position.y = 2.85;
    shaft.castShadow = true;
    const pendWin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.85, 0.08), new THREE.MeshBasicMaterial({ color: '#FACC15' }));
    pendWin.position.set(0, 2.75, 0.80);
    const clockBox = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.18, 1.96), trimMat);
    clockBox.position.y = 5.32;
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 0.92), new THREE.MeshBasicMaterial({ map: faceTex }));
    dial.position.set(0, 5.36, 1.02);
    dial.rotation.x = -0.16;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.55, 4), trimMat);
    spire.rotation.y = Math.PI * 0.25;
    spire.position.y = 6.68;
    g.add(base1, base2, shaft, pendWin, clockBox, dial, spire);
    g.position.set(to3DX(2160), 0, to3DZ(1560));
    worldGroup.add(g);
  }

  // ==================== DISTANT 3D HORIZONS ====================

  _buildUrbanHorizon3D(worldGroup, W) {
    worldGroup.add(createGradientBackdrop([
      [0.0, '#141230'],
      [0.35, '#4A255E'],
      [0.68, '#B84B4E'],
      [1.0, '#F59E56'],
    ], this.ownedTextures, W * 0.5, 340, 96));

    const winCols = ['#38BDF8', '#FDE047', '#F472B6', '#FDBA74', '#22D3EE'];
    const wallCols = ['#242246', '#1D1E3C', '#2E2954', '#1A1C36'];
    for (let i = 0; i < 40; i++) {
      const tw = 3.4 + (i % 4) * 1.1;
      const th = 13 + ((i * 7) % 16);
      const td = 3.4 + (i % 3) * 0.9;
      const tx = -12 + i * 4.6;
      const tz = -12 - (i % 4) * 4.2;
      const { map, emissiveMap } = createSkyscraperTexture(
        wallCols[i % wallCols.length],
        winCols[i % winCols.length],
        false
      );
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(tw, th, td),
        toonMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.9 })
      );
      tower.position.set(tx, th * 0.5 - 1, tz);
      worldGroup.add(tower);
    }

    const viaMat = toonMat({ map: createMetalPixelTexture('#27293D', '#475569', '#141625') });
    const viaDeck = new THREE.Mesh(new THREE.BoxGeometry(210, 0.55, 3.2), viaMat);
    viaDeck.position.set(W * 0.5, 4.2, -6.8);
    worldGroup.add(viaDeck);
    for (let px = -10; px <= 135; px += 10) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.4, 1.4), viaMat);
      pier.position.set(px, 2.0, -6.8);
      worldGroup.add(pier);
    }
    for (let c = 0; c < 14; c++) {
      const east = c % 2 === 0;
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.48, 0.65),
        new THREE.MeshBasicMaterial({ color: east ? '#FEF08A' : '#FB7185' })
      );
      car.position.set(-12 + c * 10.5, 4.75, east ? -6.1 : -7.5);
      worldGroup.add(car);
      this.animatedNodes.push({ kind: 'highway_car', mesh: car, dir: east ? 1 : -1, speed: 7.5 + (c % 3) * 2.2, maxX: 178 });
    }
  }

  _buildXianxiaHorizon3D(worldGroup, W) {
    worldGroup.add(createGradientBackdrop([
      [0.0, '#0B2438'],
      [0.36, '#1E5B70'],
      [0.72, '#7DD3FC'],
      [1.0, '#F0F9FF'],
    ], this.ownedTextures, W * 0.5, 340, 96));

    const wfTex = createWaterfallTexture();
    this.waterfallTextures.push(wfTex);
    this.ownedTextures.push(wfTex);
    const roofMat = toonMat({ map: createPagodaRoofTexture('#0D9488', '#5EEAD4') });
    const rockMat = toonMat({ map: createCarvedStoneTexture('#475569', '#1E293B', '#94A3B8') });
    const grassMat = toonMat({ map: createCarvedStoneTexture('#16A34A', '#14532D', '#4ADE80') });
    const wallMat = toonMat({ map: createCarvedStoneTexture('#F5EFE0', '#C5BCAB', '#FFFFFF') });

    for (let i = 0; i < 13; i++) {
      const ig = new THREE.Group();
      const ix = 2 + i * 13.0;
      const iy = 6.2 + (i % 3) * 2.8;
      const iz = -10.5 - (i % 3) * 5.2;
      const rad = 3.5 + (i % 3) * 1.15;

      const rock = new THREE.Mesh(new THREE.ConeGeometry(rad, rad * 2.1, 6), rockMat);
      rock.rotation.x = Math.PI;
      rock.position.y = -rad * 1.05;
      ig.add(rock);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.04, rad * 0.96, 0.55, 6), grassMat);
      cap.position.y = 0.25;
      ig.add(cap);

      const tiers = i % 2 === 0 ? 3 : 2;
      for (let t = 0; t < tiers; t++) {
        const s = 1 - t * 0.24;
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.4 * s, 1.1, 2.0 * s), wallMat);
        body.position.y = 1.0 + t * 1.45;
        ig.add(body);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1 * s, 0.75, 4), roofMat);
        roof.rotation.y = Math.PI * 0.25;
        roof.position.y = 1.85 + t * 1.45;
        ig.add(roof);
      }
      const wf = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 12.0),
        new THREE.MeshBasicMaterial({ map: wfTex, transparent: true, opacity: 0.86, side: THREE.DoubleSide })
      );
      wf.userData.skipNormalPass = true;
      wf.position.set(rad * 0.42, -5.4, rad * 0.45);
      ig.add(wf);

      ig.position.set(ix, iy, iz);
      worldGroup.add(ig);
      this.animatedNodes.push({ kind: 'float_island', mesh: ig, baseY: iy, phase: i * 1.3 });
    }
  }

  _buildHorrorHorizon3D(worldGroup, W) {
    worldGroup.add(createGradientBackdrop([
      [0.0, '#03050A'],
      [0.5, '#0F172A'],
      [1.0, '#1E1B2E'],
    ], this.ownedTextures, W * 0.5, 340, 96));

    const moonGroup = new THREE.Group();
    const moonCore = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#E11D48', fog: false })
    );
    moonGroup.add(moonCore);
    moonGroup.position.set(36, 13.0, -24);
    worldGroup.add(moonGroup);

    for (let i = 0; i < 24; i++) {
      const bx = -8 + i * 5.8;
      if (Math.abs(bx - 36) < 5.5) continue;
      const bw = 4.6 + (i % 3) * 1.2;
      const bh = 7.8 + ((i * 5) % 5.0);
      const { map, emissiveMap } = createSkyscraperTexture('#111827', '#E11D48', true);
      const blk = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 4.2),
        toonMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 1.0 })
      );
      blk.position.set(bx, bh * 0.5 - 0.5, -11.5 - (i % 3) * 3.8);
      worldGroup.add(blk);
    }

    const wheel = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.20, 6, 16), new THREE.MeshBasicMaterial({ color: '#475569' }));
    wheel.add(rim);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const pod = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.82, 0.72),
        new THREE.MeshBasicMaterial({ color: k === 2 ? '#F43F5E' : k === 6 ? '#22D3EE' : '#1E293B' })
      );
      pod.position.set(Math.cos(a) * 5.6, Math.sin(a) * 5.6, 0);
      wheel.add(pod);
    }
    wheel.position.set(78, 9.5, -15);
    worldGroup.add(wheel);
    this.animatedNodes.push({ kind: 'ferris', mesh: wheel });
  }

  _buildSecondaryPixelAmbience(worldGroup, sceneId, W, H) {
    const mistCol = sceneId === 'ep02_cultivation_sys'
      ? '#CCFBF1'
      : sceneId === 'ep03_rule_horror'
        ? '#9F1239'
        : '#FDE68A';
    const mistTexA = createVolumetricCloudMistTexture();
    this.ownedTextures.push(mistTexA);
    const mistPlaneLow = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 24, H + 16, 16, 12),
      new THREE.MeshBasicMaterial({
        map: mistTexA,
        color: mistCol,
        transparent: true,
        opacity: sceneId === 'ep02_cultivation_sys' ? 0.22 : 0.14,
        depthWrite: false,
      })
    );
    mistPlaneLow.userData.skipNormalPass = true;
    mistPlaneLow.rotation.x = -Math.PI * 0.5;
    mistPlaneLow.position.set(W * 0.5, 0.42, H * 0.5);
    worldGroup.add(mistPlaneLow);
    this.animatedNodes.push({ kind: 'volumetric_mist', tex: mistTexA, speedX: 0.015, speedY: 0.006 });

    const shaftTex = createTyndallShaftTexture();
    const shaftCol = sceneId === 'ep02_cultivation_sys'
      ? '#99F6E4'
      : sceneId === 'ep03_rule_horror'
        ? '#FB7185'
        : '#FCD34D';
    const shaftMat = new THREE.MeshBasicMaterial({
      map: shaftTex,
      color: shaftCol,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shaftSpots = [
      [18, 16], [42, 24], [62, 18], [88, 22], [106, 17],
      [24, 58], [58, 44], [92, 60], [108, 56],
    ];
    for (let s = 0; s < shaftSpots.length; s++) {
      const [sx, sz] = shaftSpots[s];
      const sw = 4.5 + (s % 3) * 1.2;
      const sh = 14.0;
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), shaftMat);
      shaft.userData.skipNormalPass = true;
      shaft.position.set(sx, sh * 0.44, sz);
      shaft.rotation.z = -0.38;
      shaft.rotation.x = -0.22;
      worldGroup.add(shaft);
      this.animatedNodes.push({ kind: 'tyndall_shaft', mesh: shaft, baseX: sx, phase: s * 1.3 });
    }

    const puffTex = createPixelSmokePuffTexture();
    const steamMat = new THREE.MeshBasicMaterial({
      map: puffTex,
      color: sceneId === 'ep02_cultivation_sys' ? '#CCFBF1' : '#E2E8F0',
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const steamGeo = new THREE.PlaneGeometry(1.15, 1.15);
    const ventSpots = sceneId === 'ep02_cultivation_sys'
      ? [[11.2, 16.8], [23.1, 16.8], [53.8, 30.6], [66.2, 30.6], [101.8, 26.8]]
      : [[19.5, 9.2], [29.5, 9.2], [86.0, 9.2], [103.0, 9.2]];
    for (let v = 0; v < ventSpots.length; v++) {
      const [vx, vz] = ventSpots[v];
      for (let k = 0; k < 3; k++) {
        const puff = new THREE.Mesh(steamGeo, steamMat);
        puff.userData.skipNormalPass = true;
        puff.rotation.x = -0.45;
        puff.position.set(vx, 1.6 + k * 0.85, vz);
        worldGroup.add(puff);
        this.animatedNodes.push({ kind: 'pixel_steam', mesh: puff, baseX: vx, baseY: 1.6, baseZ: vz, phase: v * 1.7 + k * 2.1 });
      }
    }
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
        const pSpd = b.spec.patrolSpeed || 24;
        if (b.flying) {
          b.x += b.vx * dt;
          b.z += b.vz * dt;
          b.vz -= 34 * dt;
          if (b.z <= 0) {
            b.z = 0;
            b.flying = false;
            b.vx = b.facing * pSpd;
          }
        } else {
          b.x += b.vx * dt;
          if (Math.abs(b.x - b.homeX) > (b.spec.patrolRange || 110)) {
            b.vx *= -1;
            b.facing = b.vx >= 0 ? 1 : -1;
          }
        }
        b.mesh.position.set(to3DX(b.x), (getElevationPxAt(this.blueprint, b.x, b.y) + b.z) / PX_PER_UNIT, to3DZ(b.y));
        b.mesh.rotation.y = b.facing < 0 ? Math.PI : 0;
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
