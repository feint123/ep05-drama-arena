/**
 * VoxelBuildingFracture3D — V4 全世界零帧纯微体素化 + ~3.4cm 稀疏分块体素破坏引擎
 * (Frame-0 Archetype Cache + Sparse 16^3 Brickmap + Incremental Dirty-Brick Greedy Mesher + GPU Micro-Bevel Shader)
 *
 * 核心升级：
 * 1. 全岛 72 栋建筑从【第 0 帧】起即为 100% 纯正 ~3.4cm 超高精 3D 微体素建筑（零平滑假壳过渡、零切换闪烁）：
 *    - 利用环岛 18 种建筑原型共享预烘焙静态 BufferGeometry（72 栋总显存仅 ~7.5MB），未受击时每栋仅 1 DrawCall；
 *    - 建筑一楼内部同步内置 ~3.4cm 可破坏微体素室内地板、收银吧台、餐桌炉灶、书架街机或银行金库柜台，轰穿门窗即可将室内家具一并炸成微体素碎屑！
 * 2. 受击瞬间 < 0.25ms 克隆原型稀疏 16^3 分块图（连同已缓存的 7 字节紧凑四边形描述符），无缝接管至 12 槽位动态局部重传池；
 *    若超过 12 栋半毁建筑同时存在，被轮换出的半毁建筑自动凝固为真实残损快照网格（绝不回血复原！）。
 * 3. 动态 3.5~5.8cm 飞溅微体素碎块实时感知可破坏体素地面弹坑深度，真实滚落至街道炸开的深坑底部！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { createMicroVoxelBevelMaterial } from './VoxelMicroShader3D.c9d0ca2e.js';
import { getActiveVoxelGroundElevationPxAt } from './VoxelWorldTerrain3D.ea8d4b64.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

// ==================== 8-BIT ARCHITECTURAL MICRO-VOXEL PALETTE IDs (1 BYTE / VOXEL) ====================
const MAT_AIR = 0;
const MAT_WALL_A = 1;         // Primary masonry brick face A
const MAT_WALL_B = 2;         // Masonry brick face B
const MAT_WALL_C = 3;         // Recessed 3.4cm mortar joint / dark brick accent
const MAT_STONE_TRIM = 4;     // Granite plinth, stepped cornices, window sills, roof coping
const MAT_QUOIN_PIER = 5;     // Corner quoins & fluted vertical pilasters
const MAT_INTERIOR_WALL = 6;  // Warm cream interior room plaster & tiled floor
const MAT_CONCRETE = 7;       // Inner structural concrete backing, columns & floor slabs
const MAT_REBAR = 8;          // 3.4cm high-strength orange-rust steel rebar cage (protrudes in craters!)
const MAT_DARK_FRAME = 9;     // Dark wood / wrought-iron window frames, 3.4cm muntins, furniture wood
const MAT_GLASS_WARM = 10;    // Warm glowing interior window pane A
const MAT_GLASS_GOLD = 11;    // Bright golden lit window pane B
const MAT_GLASS_COOL = 12;    // Sky-reflective upper / curtain-wall glass
const MAT_AWNING_COLOR = 13;  // Striped 3D sloped awning primary color
const MAT_AWNING_CREAM = 14;  // Striped 3D sloped awning cream-white stripe
const MAT_SIGN_FRAME = 15;    // Projecting shop signboard iron casing & brackets
const MAT_SIGN_BG = 16;       // Shop signboard lacquer backing
const MAT_SIGN_TEXT = 17;     // High-res 3.4cm 3D relief Chinese calligraphy strokes!
const MAT_ROOF_TILE_A = 18;   // Pitched clay roof tile (`青瓦`) valley pan
const MAT_ROOF_TILE_B = 19;   // Pitched clay roof tile (`青瓦瓦垄`) raised ridge flute
const MAT_ROOF_FLAT = 20;     // Waterproof slate-grey flat roof membrane
const MAT_AC_METAL = 21;      // Split-AC condenser white metal housing & rooftop water tank
const MAT_PLANTER_BOX = 22;   // Terracotta window planter box & warm wood furniture tabletops
const MAT_FOLIAGE = 23;       // Planter lush green leaves
const MAT_BLOSSOM_LANT = 24;  // Planter red/gold flowers & hanging shop lanterns
const MAT_CRATER_RIM = 25;    // Scorched/chipped fracture masonry lip around carved holes
const MAT_GOLD_VAULT = 26;    // Hidden 24K Gold Bullion Vault Core inside building heart!
const PALETTE_SIZE = 27;

const MAT_RESISTANCE = new Float32Array(PALETTE_SIZE);
MAT_RESISTANCE[MAT_AIR] = 0.0;
MAT_RESISTANCE[MAT_WALL_A] = 0.92;
MAT_RESISTANCE[MAT_WALL_B] = 0.92;
MAT_RESISTANCE[MAT_WALL_C] = 0.88;
MAT_RESISTANCE[MAT_STONE_TRIM] = 1.08;
MAT_RESISTANCE[MAT_QUOIN_PIER] = 1.12;
MAT_RESISTANCE[MAT_INTERIOR_WALL] = 0.88;
MAT_RESISTANCE[MAT_CONCRETE] = 1.28;
MAT_RESISTANCE[MAT_REBAR] = 1.64;
MAT_RESISTANCE[MAT_DARK_FRAME] = 0.84;
MAT_RESISTANCE[MAT_GLASS_WARM] = 0.46;
MAT_RESISTANCE[MAT_GLASS_GOLD] = 0.46;
MAT_RESISTANCE[MAT_GLASS_COOL] = 0.48;
MAT_RESISTANCE[MAT_AWNING_COLOR] = 0.65;
MAT_RESISTANCE[MAT_AWNING_CREAM] = 0.65;
MAT_RESISTANCE[MAT_SIGN_FRAME] = 0.95;
MAT_RESISTANCE[MAT_SIGN_BG] = 0.84;
MAT_RESISTANCE[MAT_SIGN_TEXT] = 0.88;
MAT_RESISTANCE[MAT_ROOF_TILE_A] = 0.96;
MAT_RESISTANCE[MAT_ROOF_TILE_B] = 0.98;
MAT_RESISTANCE[MAT_ROOF_FLAT] = 1.04;
MAT_RESISTANCE[MAT_AC_METAL] = 0.95;
MAT_RESISTANCE[MAT_PLANTER_BOX] = 0.72;
MAT_RESISTANCE[MAT_FOLIAGE] = 0.54;
MAT_RESISTANCE[MAT_BLOSSOM_LANT] = 0.54;
MAT_RESISTANCE[MAT_CRATER_RIM] = 1.02;
MAT_RESISTANCE[MAT_GOLD_VAULT] = 1.16;

// Lean, VRAM-safe pools with partial-range bufferSubData uploads (zero WebGL context loss!)
const MAX_ACTIVE_VOXEL_BUILDINGS = 12;
const MAX_BUILDING_QUADS = 44000;
const MAX_FALLING_CLUSTERS = 8;
const MAX_CLUSTER_QUADS = 9000;
const MAX_CLUSTER_DEBRIS_SAMPLES = 280;
const MAX_DYNAMIC_BRICKS = 2000;
const MAX_VOXEL_DUST = 220;

const BRICK_VOL = 4096;

// 4x4x4 Hierarchical Macro-Connectivity Graph Buffers
const MACRO_CAP = 192000;
const _mVisited = new Uint8Array(MACRO_CAP);
const _mCompVisited = new Uint8Array(MACRO_CAP);
const _mQueue = new Int32Array(MACRO_CAP);
const _mDetachedList = new Int32Array(MACRO_CAP);
const _mCompNodes = new Int32Array(MACRO_CAP);

// Fast L1-Cache Scratch Buffers for 16x16 Brick Greedy Meshing
const _mask16 = new Uint16Array(256);
const _brickQuadScratch = new Uint8Array(4096 * 8);
const BLDG_AO_CURVE = [0.46, 0.68, 0.86, 1.0];

function calcBldgAO(s1, s2, c) {
  return (s1 && s2) ? 0 : (3 - (s1 + s2 + c));
}

function writeMat4Direct(arr, offset, x, y, z, rx, ry, rz, sx, sy, sz) {
  const cx = Math.cos(rx), sxr = Math.sin(rx);
  const cy = Math.cos(ry), syr = Math.sin(ry);
  const cz = Math.cos(rz), szr = Math.sin(rz);
  const ae = cx * cz, af = cx * szr, be = sxr * cz, bf = sxr * szr;
  arr[offset]      = (cy * cz) * sx;
  arr[offset + 1]  = (af + be * syr) * sx;
  arr[offset + 2]  = (bf - ae * syr) * sx;
  arr[offset + 3]  = 0;
  arr[offset + 4]  = (-cy * szr) * sy;
  arr[offset + 5]  = (ae - bf * syr) * sy;
  arr[offset + 6]  = (be + af * syr) * sy;
  arr[offset + 7]  = 0;
  arr[offset + 8]  = syr * sz;
  arr[offset + 9]  = (-sxr * cy) * sz;
  arr[offset + 10] = (cx * cy) * sz;
  arr[offset + 11] = 0;
  arr[offset + 12] = x;
  arr[offset + 13] = y;
  arr[offset + 14] = z;
  arr[offset + 15] = 1;
}

// Shared VBO Assembly Scratch Buffers (+ Per-Voxel PBR channels [roughness, metalness, emissive])
const _scratchPos = new Float32Array(MAX_BUILDING_QUADS * 4 * 3);
const _scratchNorm = new Float32Array(MAX_BUILDING_QUADS * 4 * 3);
const _scratchCol = new Float32Array(MAX_BUILDING_QUADS * 4 * 3);
const _scratchPbr = new Float32Array(MAX_BUILDING_QUADS * 4 * 3);

const BLDG_PBR_TABLE = new Float32Array(PALETTE_SIZE * 3);
for (let i = 0; i < PALETTE_SIZE; i++) {
  BLDG_PBR_TABLE[i * 3] = 0.84;
  BLDG_PBR_TABLE[i * 3 + 1] = 0.04;
  BLDG_PBR_TABLE[i * 3 + 2] = 0.0;
}
const setBldgPbr = (id, r, m, e = 0.0) => {
  BLDG_PBR_TABLE[id * 3] = r;
  BLDG_PBR_TABLE[id * 3 + 1] = m;
  BLDG_PBR_TABLE[id * 3 + 2] = e;
};
setBldgPbr(MAT_GLASS_WARM, 0.10, 0.18, 0.65);     // Glowing glossy warm shop window
setBldgPbr(MAT_GLASS_GOLD, 0.10, 0.18, 0.82);     // Bright HDR golden interior pane
setBldgPbr(MAT_GLASS_COOL, 0.08, 0.25, 0.12);     // Sky-reflective curtain wall glass
setBldgPbr(MAT_GOLD_VAULT, 0.18, 0.92, 0.10);     // 24K solid gold bullion vault
setBldgPbr(MAT_REBAR, 0.42, 0.72, 0.0);           // Industrial steel rebar
setBldgPbr(MAT_AC_METAL, 0.36, 0.68, 0.0);        // Brushed metal AC & rooftop tank
setBldgPbr(MAT_SIGN_FRAME, 0.34, 0.72, 0.0);      // Wrought-iron signboard frame
setBldgPbr(MAT_SIGN_TEXT, 0.28, 0.45, 0.42);      // Illuminated relief calligraphy
setBldgPbr(MAT_BLOSSOM_LANT, 0.32, 0.08, 0.55);   // Glowing hanging lanterns
setBldgPbr(MAT_ROOF_TILE_A, 0.64, 0.08, 0.0);     // Glazed clay roof tile
setBldgPbr(MAT_ROOF_TILE_B, 0.58, 0.10, 0.0);

const DIR_NX = [0, 0, 1, -1, 0, 0];
const DIR_NY = [0, 0, 0, 0, 1, -1];
const DIR_NZ = [1, -1, 0, 0, 0, 0];
const DIR_SHADE = [0.98, 0.88, 0.94, 0.90, 1.02, 0.76];

const _tmpColor = new THREE.Color();
const _colorConcrete = new THREE.Color('#525B68');
const _colorRebar = new THREE.Color('#D97706');
const _colorGlassWarm = new THREE.Color('#FEF08A');
const _colorGlassCool = new THREE.Color('#7DD3FC');
const _colorGold = new THREE.Color('#FACC15');
const _colorDustLight = new THREE.Color('#E2E8F0');
const _colorDustWarm = new THREE.Color('#CBD5E1');
const _colorDustGold = new THREE.Color('#FEF08A');

let _signRasterCanvas = null;
let _signRasterCtx = null;

// Cache of the 18 unique island building archetypes (`key -> archetype`)
const _staticArchetypeCache = new Map();

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function hashStr32(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}

function fastHash(x, y, z, seed = 1337) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647) + (seed | 0)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function isGlassMat(m) {
  return m === MAT_GLASS_WARM || m === MAT_GLASS_GOLD || m === MAT_GLASS_COOL;
}

function inferStyleKey(spec = {}) {
  if (spec.shStyle) return spec.shStyle;
  const s = `${spec.sign || ''} ${spec.id || ''}`;
  if (/绯云|古巷|青云坊|锦绣里|老宅/.test(s)) return 'shikumen';
  if (/朱雀|古坊|小笼|灌汤|茶楼|南苑/.test(s)) return 'yuyuan';
  if (/黄金堤|公馆|婚宴|大饭店|爵士|霓裳|海事/.test(s)) return 'bund_classic';
  if (/天穹|星穹|重工|金融|海景|天际/.test(s)) return 'pudong_modern';
  if (/百货|万象|角楼/.test(s)) return 'nanjing_corner';
  return 'nanjing_artdeco';
}

export function getSharedBuildingMicroVoxelMaterial() {
  return createMicroVoxelBevelMaterial({
    subDiv: 2.0,
    brickBond: true,
    roughness: 0.84,
    metalness: 0.06,
    envMapIntensity: 0.96,
    useVertexPbr: true,
    bevelStrength: 0.22,
    cacheKey: 'ep05_ultrafine_microvoxel_pbr_v5',
  });
}

function buildArchitecturalPaletteFromSpec(spec = {}, styleKey = 'nanjing_artdeco', seed = 1337) {
  let wallHex = spec.wallTint || spec.wall || '#DDD2BE';
  let quoinHex = '#C8BCA8';
  let plinthHex = '#666E77';
  let frameHex = '#322823';
  let roofHex = '#2E3744';
  let awningHex = spec.awning || '#9E3E3B';

  if (styleKey === 'shikumen') {
    wallHex = spec.wallTint || '#946B5F';
    quoinHex = '#6B7178';
    plinthHex = '#5B616A';
    frameHex = '#2B221D';
    roofHex = '#2A3340';
    awningHex = spec.awning || '#965429';
  } else if (styleKey === 'yuyuan') {
    wallHex = spec.wallTint || '#E3DBD0';
    quoinHex = '#563D32';
    plinthHex = '#696F76';
    frameHex = '#562B23';
    roofHex = '#262F3B';
    awningHex = '#8C3832';
  } else if (styleKey === 'bund_classic') {
    wallHex = spec.wallTint || '#DFD6C5';
    quoinHex = '#C9BDA7';
    plinthHex = '#5E646C';
    frameHex = '#2B333E';
    roofHex = '#3C5E56';
    awningHex = '#324B74';
  } else if (styleKey === 'pudong_modern') {
    wallHex = spec.wallTint || '#3C647D';
    quoinHex = '#6A7C8E';
    plinthHex = '#2E3744';
    frameHex = '#222C3B';
    roofHex = '#434F5E';
    awningHex = '#2F6E96';
  } else {
    const artAwningPool = ['#9E3D3A', '#2F6D66', '#A86A28', '#334C7A'];
    wallHex = spec.wallTint || '#E2D7C0';
    quoinHex = '#CBBBA0';
    plinthHex = '#5B636D';
    frameHex = '#342820';
    roofHex = '#303A48';
    awningHex = spec.awning || artAwningPool[(seed >>> 0) % artAwningPool.length];
  }

  const rgb = new Float32Array(PALETTE_SIZE * 3);
  const setCol = (id, hex, lShift = 0, sShift = 0) => {
    _tmpColor.set(hex);
    if (lShift !== 0 || sShift !== 0) _tmpColor.offsetHSL(0, sShift, lShift);
    rgb[id * 3] = _tmpColor.r;
    rgb[id * 3 + 1] = _tmpColor.g;
    rgb[id * 3 + 2] = _tmpColor.b;
  };

  setCol(MAT_WALL_A, wallHex, 0.0, -0.04);
  setCol(MAT_WALL_B, wallHex, -0.045, -0.02);
  setCol(MAT_WALL_C, wallHex, -0.105, -0.04);
  setCol(MAT_STONE_TRIM, plinthHex, 0.12, -0.04);
  setCol(MAT_QUOIN_PIER, quoinHex, -0.02, -0.04);
  setCol(MAT_INTERIOR_WALL, '#E5DCCB', 0.0);
  setCol(MAT_CONCRETE, '#57606B', 0.0);
  setCol(MAT_REBAR, '#B86A28', 0.0);
  setCol(MAT_DARK_FRAME, frameHex, 0.0);
  setCol(MAT_GLASS_WARM, '#F5DF98', 0.0);
  setCol(MAT_GLASS_GOLD, '#EED178', 0.0);
  setCol(MAT_GLASS_COOL, '#7FA9C4', 0.0);
  setCol(MAT_AWNING_COLOR, awningHex, -0.02, -0.14);
  setCol(MAT_AWNING_CREAM, '#ECE6D8', 0.0);
  setCol(MAT_SIGN_FRAME, '#242E3D', -0.02);
  setCol(MAT_SIGN_BG, spec.signBg || '#3D1E0C', 0.0, -0.08);
  setCol(MAT_SIGN_TEXT, spec.signFg || '#F2DF95', 0.02, -0.06);
  setCol(MAT_ROOF_TILE_A, roofHex, -0.03);
  setCol(MAT_ROOF_TILE_B, roofHex, 0.06);
  setCol(MAT_ROOF_FLAT, '#515A66', 0.0);
  setCol(MAT_AC_METAL, '#CFD6DE', 0.0);
  setCol(MAT_PLANTER_BOX, '#8A4B38', 0.0);
  setCol(MAT_FOLIAGE, '#46663B', 0.0);
  setCol(MAT_BLOSSOM_LANT, '#B8463C', 0.0);
  setCol(MAT_CRATER_RIM, wallHex, -0.24, -0.08);
  setCol(MAT_GOLD_VAULT, '#E5BA3A', 0.0);

  return rgb;
}

function rasterizeHighResSignBitmap(text, w, h) {
  const clean = String(text || '').replace(/\s+/g, '').slice(0, 7);
  if (!clean || typeof document === 'undefined' || w < 16 || h < 8) return null;
  const chars = Array.from(clean);
  if (!_signRasterCanvas) {
    _signRasterCanvas = document.createElement('canvas');
    _signRasterCtx = _signRasterCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!_signRasterCtx) return null;

  const scale = 2;
  const cw = w * scale;
  const ch = h * scale;
  _signRasterCanvas.width = cw;
  _signRasterCanvas.height = ch;
  const ctx = _signRasterCtx;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = '#FFFFFF';

  const slotW = Math.floor(w / chars.length);
  const padLeft = Math.floor((w - slotW * chars.length) * 0.5);
  const glyphVoxW = Math.max(6, slotW - 2);
  const fontPx = Math.round(Math.min(glyphVoxW * 0.94, h * 0.86) * scale);
  ctx.font = `800 ${fontPx}px "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let c = 0; c < chars.length; c++) {
    const cx = (padLeft + c * slotW + glyphVoxW * 0.5) * scale;
    ctx.fillText(chars[c], cx, ch * 0.52, glyphVoxW * scale);
  }

  try {
    const img = ctx.getImageData(0, 0, cw, ch).data;
    const mask = new Uint8Array(w * h);
    for (let vy = 0; vy < h; vy++) {
      for (let vx = 0; vx < w; vx++) {
        let sum = 0;
        for (let sy = 0; sy < scale; sy++) {
          const py = vy * scale + sy;
          for (let sx = 0; sx < scale; sx++) {
            sum += img[(py * cw + vx * scale + sx) * 4];
          }
        }
        mask[vy * w + vx] = (sum / (scale * scale)) > 108 ? 1 : 0;
      }
    }
    return mask;
  } catch {
    return null;
  }
}

let _sharedQuadIndex120k = null;
function getSharedBuildingIndexAttr() {
  if (_sharedQuadIndex120k) return _sharedQuadIndex120k;
  const maxVerts = MAX_BUILDING_QUADS * 4;
  const maxIndices = MAX_BUILDING_QUADS * 6;
  const indexArr = maxVerts > 65535 ? new Uint32Array(maxIndices) : new Uint16Array(maxIndices);
  for (let q = 0; q < MAX_BUILDING_QUADS; q++) {
    const v = q * 4;
    const idx = q * 6;
    indexArr[idx] = v;
    indexArr[idx + 1] = v + 1;
    indexArr[idx + 2] = v + 2;
    indexArr[idx + 3] = v;
    indexArr[idx + 4] = v + 2;
    indexArr[idx + 5] = v + 3;
  }
  _sharedQuadIndex120k = new THREE.BufferAttribute(indexArr, 1);
  return _sharedQuadIndex120k;
}

function createPreallocatedQuadGeometry(maxQuads) {
  const maxVerts = maxQuads * 4;
  const geo = new THREE.BufferGeometry();

  const posAttr = new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const normAttr = new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3);
  normAttr.setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  const pbrAttr = new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3);
  pbrAttr.setUsage(THREE.DynamicDrawUsage);

  if (maxQuads === MAX_BUILDING_QUADS) {
    geo.setIndex(getSharedBuildingIndexAttr());
  } else {
    const maxIndices = maxQuads * 6;
    const indexArr = maxVerts > 65535 ? new Uint32Array(maxIndices) : new Uint16Array(maxIndices);
    for (let q = 0; q < maxQuads; q++) {
      const v = q * 4;
      const idx = q * 6;
      indexArr[idx] = v;
      indexArr[idx + 1] = v + 1;
      indexArr[idx + 2] = v + 2;
      indexArr[idx + 3] = v;
      indexArr[idx + 4] = v + 2;
      indexArr[idx + 5] = v + 3;
    }
    geo.setIndex(new THREE.BufferAttribute(indexArr, 1));
  }

  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', normAttr);
  geo.setAttribute('color', colAttr);
  geo.setAttribute('aPbr', pbrAttr);
  geo.setDrawRange(0, 0);
  geo.userData.sharedGeo = true;
  return geo;
}

function uploadQuadScratchToGeometry(targetGeo, quadCount) {
  const floatCount = quadCount * 12;
  const posAttr = targetGeo.attributes.position;
  const normAttr = targetGeo.attributes.normal;
  const colAttr = targetGeo.attributes.color;
  const pbrAttr = targetGeo.attributes.aPbr;

  if (floatCount > 0) {
    posAttr.array.set(_scratchPos.subarray(0, floatCount), 0);
    normAttr.array.set(_scratchNorm.subarray(0, floatCount), 0);
    colAttr.array.set(_scratchCol.subarray(0, floatCount), 0);
    if (pbrAttr) pbrAttr.array.set(_scratchPbr.subarray(0, floatCount), 0);

    posAttr.clearUpdateRanges?.();
    posAttr.addUpdateRange?.(0, floatCount);
    posAttr.needsUpdate = true;

    normAttr.clearUpdateRanges?.();
    normAttr.addUpdateRange?.(0, floatCount);
    normAttr.needsUpdate = true;

    colAttr.clearUpdateRanges?.();
    colAttr.addUpdateRange?.(0, floatCount);
    colAttr.needsUpdate = true;

    if (pbrAttr) {
      pbrAttr.clearUpdateRanges?.();
      pbrAttr.addUpdateRange?.(0, floatCount);
      pbrAttr.needsUpdate = true;
    }
  }
  targetGeo.setDrawRange(0, quadCount * 6);
}

function emitPackedBrickQuad(quadIdx, baseVoxX, baseVoxY, baseVoxZ, dir, slice, u, v, w, h, matId, aoByte, palette) {
  const vOff = quadIdx * 12;
  const shade = DIR_SHADE[dir];
  const cBase = matId * 3;
  const r = clamp(palette[cBase] * shade, 0, 1);
  const g = clamp(palette[cBase + 1] * shade, 0, 1);
  const b = clamp(palette[cBase + 2] * shade, 0, 1);
  const nxF = DIR_NX[dir];
  const nyF = DIR_NY[dir];
  const nzF = DIR_NZ[dir];

  const ao0 = aoByte & 3;
  const ao1 = (aoByte >> 2) & 3;
  const ao2 = (aoByte >> 4) & 3;
  const ao3 = (aoByte >> 6) & 3;
  const flipDiag = (ao0 + ao2) < (ao1 + ao3);

  let x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3;
  if (dir === 0) {
    const zP = baseVoxZ + slice + 1;
    const xa = baseVoxX + u, xb = xa + w;
    const ya = baseVoxY + v, yb = ya + h;
    x0 = xa; y0 = ya; z0 = zP;
    x1 = xb; y1 = ya; z1 = zP;
    x2 = xb; y2 = yb; z2 = zP;
    x3 = xa; y3 = yb; z3 = zP;
  } else if (dir === 1) {
    const zP = baseVoxZ + slice;
    const xa = baseVoxX + u, xb = xa + w;
    const ya = baseVoxY + v, yb = ya + h;
    x0 = xb; y0 = ya; z0 = zP;
    x1 = xa; y1 = ya; z1 = zP;
    x2 = xa; y2 = yb; z2 = zP;
    x3 = xb; y3 = yb; z3 = zP;
  } else if (dir === 2) {
    const xP = baseVoxX + slice + 1;
    const za = baseVoxZ + u, zb = za + w;
    const ya = baseVoxY + v, yb = ya + h;
    x0 = xP; y0 = ya; z0 = zb;
    x1 = xP; y1 = ya; z1 = za;
    x2 = xP; y2 = yb; z2 = za;
    x3 = xP; y3 = yb; z3 = zb;
  } else if (dir === 3) {
    const xP = baseVoxX + slice;
    const za = baseVoxZ + u, zb = za + w;
    const ya = baseVoxY + v, yb = ya + h;
    x0 = xP; y0 = ya; z0 = za;
    x1 = xP; y1 = ya; z1 = zb;
    x2 = xP; y2 = yb; z2 = zb;
    x3 = xP; y3 = yb; z3 = za;
  } else if (dir === 4) {
    const yP = baseVoxY + slice + 1;
    const xa = baseVoxX + u, xb = xa + w;
    const za = baseVoxZ + v, zb = za + h;
    x0 = xa; y0 = yP; z0 = zb;
    x1 = xb; y1 = yP; z1 = zb;
    x2 = xb; y2 = yP; z2 = za;
    x3 = xa; y3 = yP; z3 = za;
  } else {
    const yP = baseVoxY + slice;
    const xa = baseVoxX + u, xb = xa + w;
    const za = baseVoxZ + v, zb = za + h;
    x0 = xa; y0 = yP; z0 = za;
    x1 = xb; y1 = yP; z1 = za;
    x2 = xb; y2 = yP; z2 = zb;
    x3 = xa; y3 = yP; z3 = zb;
  }

  let m0 = BLDG_AO_CURVE[ao0];
  let m1 = BLDG_AO_CURVE[ao1];
  let m2 = BLDG_AO_CURVE[ao2];
  let m3 = BLDG_AO_CURVE[ao3];

  if (flipDiag) {
    _scratchPos[vOff] = x1;     _scratchPos[vOff + 1] = y1;     _scratchPos[vOff + 2] = z1;
    _scratchPos[vOff + 3] = x2; _scratchPos[vOff + 4] = y2;     _scratchPos[vOff + 5] = z2;
    _scratchPos[vOff + 6] = x3; _scratchPos[vOff + 7] = y3;     _scratchPos[vOff + 8] = z3;
    _scratchPos[vOff + 9] = x0; _scratchPos[vOff + 10] = y0;    _scratchPos[vOff + 11] = z0;
    const t = m0; m0 = m1; m1 = m2; m2 = m3; m3 = t;
  } else {
    _scratchPos[vOff] = x0;     _scratchPos[vOff + 1] = y0;     _scratchPos[vOff + 2] = z0;
    _scratchPos[vOff + 3] = x1; _scratchPos[vOff + 4] = y1;     _scratchPos[vOff + 5] = z1;
    _scratchPos[vOff + 6] = x2; _scratchPos[vOff + 7] = y2;     _scratchPos[vOff + 8] = z2;
    _scratchPos[vOff + 9] = x3; _scratchPos[vOff + 10] = y3;    _scratchPos[vOff + 11] = z3;
  }

  _scratchCol[vOff] = r * m0;     _scratchCol[vOff + 1] = g * m0;     _scratchCol[vOff + 2] = b * m0;
  _scratchCol[vOff + 3] = r * m1; _scratchCol[vOff + 4] = g * m1;     _scratchCol[vOff + 5] = b * m1;
  _scratchCol[vOff + 6] = r * m2; _scratchCol[vOff + 7] = g * m2;     _scratchCol[vOff + 8] = b * m2;
  _scratchCol[vOff + 9] = r * m3; _scratchCol[vOff + 10] = g * m3;    _scratchCol[vOff + 11] = b * m3;

  const pBase = matId * 3;
  const pR = BLDG_PBR_TABLE[pBase];
  const pM = BLDG_PBR_TABLE[pBase + 1];
  const pE = BLDG_PBR_TABLE[pBase + 2];
  for (let k = 0; k < 12; k += 3) {
    _scratchNorm[vOff + k] = nxF;
    _scratchNorm[vOff + k + 1] = nyF;
    _scratchNorm[vOff + k + 2] = nzF;
    _scratchPbr[vOff + k] = pR;
    _scratchPbr[vOff + k + 1] = pM;
    _scratchPbr[vOff + k + 2] = pE;
  }
}

function greedySweep16x16(dir, slice, outByteOffset) {
  let ptr = outByteOffset;
  for (let v = 0; v < 16; v++) {
    const rowOff = v << 4;
    for (let u = 0; u < 16;) {
      const packed = _mask16[rowOff | u];
      if (packed === 0) {
        u += 1;
        continue;
      }
      let w = 1;
      while (u + w < 16 && _mask16[rowOff | (u + w)] === packed) w += 1;
      let h = 1;
      outerH: while (v + h < 16) {
        const nextRow = ((v + h) << 4) | u;
        for (let k = 0; k < w; k++) {
          if (_mask16[nextRow + k] !== packed) break outerH;
        }
        h += 1;
      }
      _brickQuadScratch[ptr] = dir;
      _brickQuadScratch[ptr + 1] = slice;
      _brickQuadScratch[ptr + 2] = u;
      _brickQuadScratch[ptr + 3] = v;
      _brickQuadScratch[ptr + 4] = w;
      _brickQuadScratch[ptr + 5] = h;
      _brickQuadScratch[ptr + 6] = packed & 0xFF;
      _brickQuadScratch[ptr + 7] = (packed >>> 8) & 0xFF;
      ptr += 8;

      for (let dv = 0; dv < h; dv++) {
        const clrRow = ((v + dv) << 4) | u;
        for (let du = 0; du < w; du++) _mask16[clrRow + du] = 0;
      }
      u += w;
    }
  }
  return ptr;
}

/**
 * Standalone L1-cache 16x16x16 brick greedy mesher shared by both static Frame-0 archetype baking & live dynamic carving!
 */
function meshSingleBrick16(vol, bx, by, bz, brick) {
  brick.dirty = false;
  if (brick.solidCount <= 0) {
    brick.quadCount = 0;
    return;
  }

  const { bxCount, byCount, bzCount, bStrideY, bricks } = vol;
  const bIdx = bx + bxCount * bz + bStrideY * by;
  const cells = brick.cells;

  const cellsXP = bx + 1 < bxCount ? (bricks[bIdx + 1]?.cells || null) : null;
  const cellsXN = bx > 0 ? (bricks[bIdx - 1]?.cells || null) : null;
  const cellsZP = bz + 1 < bzCount ? (bricks[bIdx + bxCount]?.cells || null) : null;
  const cellsZN = bz > 0 ? (bricks[bIdx - bxCount]?.cells || null) : null;
  const cellsYP = by + 1 < byCount ? (bricks[bIdx + bStrideY]?.cells || null) : null;
  const cellsYN = by > 0 ? (bricks[bIdx - bStrideY]?.cells || null) : null;

  const isSolidLoc = (tx, ty, tz) => {
    if ((tx | ty | tz) >= 0 && tx < 16 && ty < 16 && tz < 16) {
      return cells[(ty << 8) | (tz << 4) | tx] !== 0 ? 1 : 0;
    }
    const nbx = bx + (tx < 0 ? -1 : (tx >= 16 ? 1 : 0));
    const nby = by + (ty < 0 ? -1 : (ty >= 16 ? 1 : 0));
    const nbz = bz + (tz < 0 ? -1 : (tz >= 16 ? 1 : 0));
    if (nbx < 0 || nbx >= bxCount || nby < 0 || nby >= byCount || nbz < 0 || nbz >= bzCount) return 0;
    const nbr = bricks[nbx + bxCount * nbz + bStrideY * nby];
    if (!nbr || nbr.solidCount === 0) return 0;
    return nbr.cells[((ty & 15) << 8) | ((tz & 15) << 4) | (tx & 15)] !== 0 ? 1 : 0;
  };

  let bytePtr = 0;

  // 1. +Z (dir 0) & -Z (dir 1)
  for (let lz = 0; lz < 16; lz++) {
    let anyP = false, anyN = false;
    const zBits = lz << 4;
    const nzP = lz + 1;
    for (let ly = 0; ly < 16; ly++) {
      const yBits = ly << 8, mRow = ly << 4, base = yBits | zBits;
      for (let lx = 0; lx < 16; lx++) {
        const m = cells[base | lx];
        let exposed = false;
        if (m !== 0) {
          if (lz < 15) exposed = cells[(base + 16) | lx] === 0;
          else exposed = (cellsZP === null || cellsZP[yBits | lx] === 0);
        }
        if (exposed) {
          const sXM = isSolidLoc(lx - 1, ly, nzP), sXP = isSolidLoc(lx + 1, ly, nzP);
          const sYM = isSolidLoc(lx, ly - 1, nzP), sYP = isSolidLoc(lx, ly + 1, nzP);
          const a0 = calcBldgAO(sXM, sYM, isSolidLoc(lx - 1, ly - 1, nzP));
          const a1 = calcBldgAO(sXP, sYM, isSolidLoc(lx + 1, ly - 1, nzP));
          const a2 = calcBldgAO(sXP, sYP, isSolidLoc(lx + 1, ly + 1, nzP));
          const a3 = calcBldgAO(sXM, sYP, isSolidLoc(lx - 1, ly + 1, nzP));
          _mask16[mRow | lx] = m | (a0 << 8) | (a1 << 10) | (a2 << 12) | (a3 << 14);
          anyP = true;
        } else {
          _mask16[mRow | lx] = 0;
        }
      }
    }
    if (anyP) bytePtr = greedySweep16x16(0, lz, bytePtr);

    const nzN = lz - 1;
    for (let ly = 0; ly < 16; ly++) {
      const yBits = ly << 8, mRow = ly << 4, base = yBits | zBits;
      for (let lx = 0; lx < 16; lx++) {
        const m = cells[base | lx];
        let exposed = false;
        if (m !== 0) {
          if (lz > 0) exposed = cells[(base - 16) | lx] === 0;
          else exposed = (cellsZN === null || cellsZN[yBits | 0xF0 | lx] === 0);
        }
        if (exposed) {
          const sXM = isSolidLoc(lx - 1, ly, nzN), sXP = isSolidLoc(lx + 1, ly, nzN);
          const sYM = isSolidLoc(lx, ly - 1, nzN), sYP = isSolidLoc(lx, ly + 1, nzN);
          const a0 = calcBldgAO(sXP, sYM, isSolidLoc(lx + 1, ly - 1, nzN));
          const a1 = calcBldgAO(sXM, sYM, isSolidLoc(lx - 1, ly - 1, nzN));
          const a2 = calcBldgAO(sXM, sYP, isSolidLoc(lx - 1, ly + 1, nzN));
          const a3 = calcBldgAO(sXP, sYP, isSolidLoc(lx + 1, ly + 1, nzN));
          _mask16[mRow | lx] = m | (a0 << 8) | (a1 << 10) | (a2 << 12) | (a3 << 14);
          anyN = true;
        } else {
          _mask16[mRow | lx] = 0;
        }
      }
    }
    if (anyN) bytePtr = greedySweep16x16(1, lz, bytePtr);
  }

  // 2. +X (dir 2) & -X (dir 3)
  for (let lx = 0; lx < 16; lx++) {
    let anyP = false, anyN = false;
    const nxP = lx + 1;
    for (let ly = 0; ly < 16; ly++) {
      const yBits = ly << 8, mRow = ly << 4;
      for (let lz = 0; lz < 16; lz++) {
        const yz = yBits | (lz << 4);
        const idx = yz | lx;
        const m = cells[idx];
        let exposed = false;
        if (m !== 0) {
          if (lx < 15) exposed = cells[idx + 1] === 0;
          else exposed = (cellsXP === null || cellsXP[yz] === 0);
        }
        if (exposed) {
          const sZM = isSolidLoc(nxP, ly, lz - 1), sZP = isSolidLoc(nxP, ly, lz + 1);
          const sYM = isSolidLoc(nxP, ly - 1, lz), sYP = isSolidLoc(nxP, ly + 1, lz);
          const a0 = calcBldgAO(sZP, sYM, isSolidLoc(nxP, ly - 1, lz + 1));
          const a1 = calcBldgAO(sZM, sYM, isSolidLoc(nxP, ly - 1, lz - 1));
          const a2 = calcBldgAO(sZM, sYP, isSolidLoc(nxP, ly + 1, lz - 1));
          const a3 = calcBldgAO(sZP, sYP, isSolidLoc(nxP, ly + 1, lz + 1));
          _mask16[mRow | lz] = m | (a0 << 8) | (a1 << 10) | (a2 << 12) | (a3 << 14);
          anyP = true;
        } else {
          _mask16[mRow | lz] = 0;
        }
      }
    }
    if (anyP) bytePtr = greedySweep16x16(2, lx, bytePtr);

    const nxN = lx - 1;
    for (let ly = 0; ly < 16; ly++) {
      const yBits = ly << 8, mRow = ly << 4;
      for (let lz = 0; lz < 16; lz++) {
        const yz = yBits | (lz << 4);
        const idx = yz | lx;
        const m = cells[idx];
        let exposed = false;
        if (m !== 0) {
          if (lx > 0) exposed = cells[idx - 1] === 0;
          else exposed = (cellsXN === null || cellsXN[yz | 15] === 0);
        }
        if (exposed) {
          const sZM = isSolidLoc(nxN, ly, lz - 1), sZP = isSolidLoc(nxN, ly, lz + 1);
          const sYM = isSolidLoc(nxN, ly - 1, lz), sYP = isSolidLoc(nxN, ly + 1, lz);
          const a0 = calcBldgAO(sZM, sYM, isSolidLoc(nxN, ly - 1, lz - 1));
          const a1 = calcBldgAO(sZP, sYM, isSolidLoc(nxN, ly - 1, lz + 1));
          const a2 = calcBldgAO(sZP, sYP, isSolidLoc(nxN, ly + 1, lz + 1));
          const a3 = calcBldgAO(sZM, sYP, isSolidLoc(nxN, ly + 1, lz - 1));
          _mask16[mRow | lz] = m | (a0 << 8) | (a1 << 10) | (a2 << 12) | (a3 << 14);
          anyN = true;
        } else {
          _mask16[mRow | lz] = 0;
        }
      }
    }
    if (anyN) bytePtr = greedySweep16x16(3, lx, bytePtr);
  }

  // 3. +Y (dir 4) & -Y (dir 5)
  for (let ly = 0; ly < 16; ly++) {
    let anyP = false, anyN = false;
    const yBits = ly << 8;
    const nyP = ly + 1;
    for (let lz = 0; lz < 16; lz++) {
      const zBits = lz << 4, base = yBits | zBits;
      for (let lx = 0; lx < 16; lx++) {
        const m = cells[base | lx];
        let exposed = false;
        if (m !== 0) {
          if (ly < 15) exposed = cells[(base + 256) | lx] === 0;
          else exposed = (cellsYP === null || cellsYP[zBits | lx] === 0);
        }
        if (exposed) {
          const sXM = isSolidLoc(lx - 1, nyP, lz), sXP = isSolidLoc(lx + 1, nyP, lz);
          const sZM = isSolidLoc(lx, nyP, lz - 1), sZP = isSolidLoc(lx, nyP, lz + 1);
          const a0 = calcBldgAO(sXM, sZP, isSolidLoc(lx - 1, nyP, lz + 1));
          const a1 = calcBldgAO(sXP, sZP, isSolidLoc(lx + 1, nyP, lz + 1));
          const a2 = calcBldgAO(sXP, sZM, isSolidLoc(lx + 1, nyP, lz - 1));
          const a3 = calcBldgAO(sXM, sZM, isSolidLoc(lx - 1, nyP, lz - 1));
          _mask16[zBits | lx] = m | (a0 << 8) | (a1 << 10) | (a2 << 12) | (a3 << 14);
          anyP = true;
        } else {
          _mask16[zBits | lx] = 0;
        }
      }
    }
    if (anyP) bytePtr = greedySweep16x16(4, ly, bytePtr);

    const nyN = ly - 1;
    for (let lz = 0; lz < 16; lz++) {
      const zBits = lz << 4, base = yBits | zBits;
      for (let lx = 0; lx < 16; lx++) {
        const m = cells[base | lx];
        let exposed = false;
        if (m !== 0) {
          if (ly > 0) exposed = cells[(base - 256) | lx] === 0;
          else exposed = (cellsYN === null || cellsYN[0xF00 | zBits | lx] === 0);
        }
        if (exposed) {
          const sXM = isSolidLoc(lx - 1, nyN, lz), sXP = isSolidLoc(lx + 1, nyN, lz);
          const sZM = isSolidLoc(lx, nyN, lz - 1), sZP = isSolidLoc(lx, nyN, lz + 1);
          const a0 = calcBldgAO(sXM, sZM, isSolidLoc(lx - 1, nyN, lz - 1));
          const a1 = calcBldgAO(sXP, sZM, isSolidLoc(lx + 1, nyN, lz - 1));
          const a2 = calcBldgAO(sXP, sZP, isSolidLoc(lx + 1, nyN, lz + 1));
          const a3 = calcBldgAO(sXM, sZP, isSolidLoc(lx - 1, nyN, lz + 1));
          _mask16[zBits | lx] = m | (a0 << 8) | (a1 << 10) | (a2 << 12) | (a3 << 14);
          anyN = true;
        } else {
          _mask16[zBits | lx] = 0;
        }
      }
    }
    if (anyN) bytePtr = greedySweep16x16(5, ly, bytePtr);
  }

  const qCount = bytePtr >> 3;
  brick.quadCount = qCount;
  if (qCount > 0) {
    if (!brick.quads || brick.quads.length < bytePtr) {
      brick.quads = new Uint8Array(Math.max(bytePtr, 256));
    }
    brick.quads.set(_brickQuadScratch.subarray(0, bytePtr), 0);
  }
}

function setArchetypeVox(arch, ix, iy, iz, mat) {
  if (ix < 0 || ix >= arch.nx || iy < 0 || iy >= arch.ny || iz < 0 || iz >= arch.nz) return;
  const bIdx = (ix >> 4) + arch.bxCount * (iz >> 4) + arch.bStrideY * (iy >> 4);
  let brick = arch.bricks[bIdx];
  if (!brick) {
    if (mat === MAT_AIR) return;
    brick = { cells: new Uint8Array(BRICK_VOL), solidCount: 0, dirty: true, quads: null, quadCount: 0 };
    arch.bricks[bIdx] = brick;
    arch.allocatedBrickCount += 1;
  }
  const cIdx = (ix & 15) | ((iz & 15) << 4) | ((iy & 15) << 8);
  const prev = brick.cells[cIdx];
  if (prev === mat) return;
  brick.cells[cIdx] = mat;
  brick.dirty = true;

  const mIdx = (ix >> 2) + arch.mNx * (iz >> 2) + arch.mStrideY * (iy >> 2);
  if (prev === MAT_AIR) {
    brick.solidCount += 1;
    arch.initialCount += 1;
    arch.macroCount[mIdx] += 1;
    if (iy <= 6) arch.initialGroundSupport += 1;
  } else if (mat === MAT_AIR) {
    brick.solidCount -= 1;
    arch.initialCount -= 1;
    if (arch.macroCount[mIdx] > 0) arch.macroCount[mIdx] -= 1;
    if (iy <= 6 && arch.initialGroundSupport > 0) arch.initialGroundSupport -= 1;
  }
}

function fillArchetypeBox(arch, xA, yA, zA, xB, yB, zB, mat) {
  const x0 = Math.max(0, xA | 0), x1 = Math.min(arch.nx - 1, xB | 0);
  const y0 = Math.max(0, yA | 0), y1 = Math.min(arch.ny - 1, yB | 0);
  const z0 = Math.max(0, zA | 0), z1 = Math.min(arch.nz - 1, zB | 0);
  if (x0 > x1 || y0 > y1 || z0 > z1) return;
  for (let iy = y0; iy <= y1; iy++) {
    for (let iz = z0; iz <= z1; iz++) {
      for (let ix = x0; ix <= x1; ix++) {
        setArchetypeVox(arch, ix, iy, iz, mat);
      }
    }
  }
}

/**
 * Populates 100% destructible ~3.4cm micro-voxel 1F room floor & interior shop furniture
 * (cashier counter, dining tables/BBQ grill, arcade machines, or bank gold vault desk)!
 */
function populateMicroVoxelInterior1F(arch, spec, x0, x1, yPlinthTop, z0, z1, midX) {
  const floorY = 2;
  // Checkered 1F tiled interior floor (`y = 0..floorY`)
  fillArchetypeBox(arch, x0 + 3, 0, z0 + 3, x1 - 3, floorY, z1 - 3, MAT_INTERIOR_WALL);

  const fTop = floorY + 1;
  const intType = spec.interiorType || 'convenience';

  // Rear North Cashier / Reception Counter + Glowing Register Screen + Gold Safe (`visible right through open South doorway!`)
  fillArchetypeBox(arch, midX - 24, fTop, z0 + 10, midX + 24, fTop + 21, z0 + 21, MAT_PLANTER_BOX);
  fillArchetypeBox(arch, midX - 25, fTop + 22, z0 + 9, midX + 25, fTop + 23, z0 + 22, MAT_STONE_TRIM);
  // Register terminal + stacked gold ingots on rear counter
  fillArchetypeBox(arch, midX - 16, fTop + 24, z0 + 13, midX - 8, fTop + 31, z0 + 18, MAT_DARK_FRAME);
  fillArchetypeBox(arch, midX - 15, fTop + 25, z0 + 18, midX - 9, fTop + 30, z0 + 18, MAT_GLASS_COOL);
  fillArchetypeBox(arch, midX + 6, fTop + 24, z0 + 12, midX + 18, fTop + 28, z0 + 19, MAT_GOLD_VAULT);

  if (intType === 'bank_auction' || intType === 'mecha_lab') {
    // Flanking armored vault display pedestals with 24K Gold Bullion Bars!
    for (const sx of [-1, 1]) {
      const px = midX + sx * 36;
      if (px - 10 > x0 + 6 && px + 10 < x1 - 6) {
        fillArchetypeBox(arch, px - 9, fTop, z0 + 32, px + 9, fTop + 18, z0 + 50, MAT_STONE_TRIM);
        fillArchetypeBox(arch, px - 6, fTop + 19, z0 + 35, px + 6, fTop + 25, z0 + 47, MAT_GOLD_VAULT);
      }
    }
  } else if (intType === 'bbq_restaurant' || intType === 'cafe_florist' || intType === 'hotel_banquet') {
    // Left & Right 3D Micro-Voxel Dining Tables + Stools + Table Lanterns!
    for (const sx of [-1, 1]) {
      const tx = midX + sx * 36;
      const tz = ((z0 + z1) >> 1) + 6;
      if (tx - 12 > x0 + 6 && tx + 12 < x1 - 6) {
        fillArchetypeBox(arch, tx - 2, fTop, tz - 2, tx + 2, fTop + 17, tz + 2, MAT_DARK_FRAME);
        fillArchetypeBox(arch, tx - 11, fTop + 18, tz - 11, tx + 11, fTop + 20, tz + 11, MAT_PLANTER_BOX);
        fillArchetypeBox(arch, tx - 2, fTop + 21, tz - 2, tx + 2, fTop + 25, tz + 2, MAT_BLOSSOM_LANT);
        // 2 stools per table
        fillArchetypeBox(arch, tx - 6, fTop, tz - 18, tx + 6, fTop + 11, tz - 13, MAT_DARK_FRAME);
        fillArchetypeBox(arch, tx - 6, fTop, tz + 13, tx + 6, fTop + 11, tz + 18, MAT_DARK_FRAME);
      }
    }
  } else {
    // Convenience / Arcade / Bookstore: Side Shelving Racks / Glowing Arcade Cabinets!
    for (const sx of [-1, 1]) {
      const rx = sx < 0 ? (x0 + 8) : (x1 - 16);
      fillArchetypeBox(arch, rx, fTop, z0 + 18, rx + 8, fTop + 42, z1 - 22, MAT_DARK_FRAME);
      for (const sy of [fTop + 10, fTop + 22, fTop + 33]) {
        fillArchetypeBox(arch, rx + 1, sy, z0 + 20, rx + 7, sy + 5, z1 - 24, sx < 0 ? MAT_GLASS_COOL : MAT_GLASS_GOLD);
      }
    }
  }
}

/**
 * Synthesizes (or retrieves from 18-archetype cache) a complete ~3.4cm Sparse-Brickmap Micro-Voxel Building Archetype,
 * including its static shared `THREE.BufferGeometry` for Frame-0 zero-pop 100% voxel world rendering!
 */
export function getOrBakeStaticVoxelBuildingArchetype(spec = {}) {
  const styleKey = inferStyleKey(spec);
  const wPx = spec.w || 210;
  const dPx = spec.d || 168;
  const floors = clamp(spec.cga?.floors || spec.floors || 2, 2, 6);
  const archType = spec.archType || (
    styleKey === 'pudong_modern' ? 'setback_glass_tower'
      : styleKey === 'bund_classic' ? 'artdeco_bank_tower'
      : styleKey === 'nanjing_corner' ? 'corner_dept_store'
      : floors >= 4 ? 'east_asian_apartment'
      : 'coastal_shophouse'
  );
  const cacheKey = `${wPx}_${dPx}_${floors}_${archType}_${styleKey}_${spec.sign || ''}_${spec.signBg || ''}_${spec.signFg || ''}_${spec.interiorType || ''}`;
  if (_staticArchetypeCache.has(cacheKey)) {
    return _staticArchetypeCache.get(cacheKey);
  }

  const isApartment = archType === 'east_asian_apartment';
  const isShophouse = archType === 'coastal_shophouse';
  const isChamferCorner = archType === 'corner_cafe' || archType === 'corner_dept_store';
  const isSetbackGlass = archType === 'setback_glass_tower';
  const isArtDecoBank = archType === 'artdeco_bank_tower';
  const isSetbackTower = isSetbackGlass || isArtDecoBank;
  const isPitchedRoof = isShophouse && (styleKey === 'shikumen' || styleKey === 'yuyuan');
  const isModernGlass = isSetbackGlass || styleKey === 'pudong_modern';

  const bwM = Math.max(4.8, to3D(wPx));
  const bdM = Math.max(4.0, to3D(dPx));
  const floor1HM = isSetbackTower ? 2.55 : 2.38;
  const upperHM = isApartment ? 1.86 : 1.98;
  const corniceTopM = floor1HM + (floors - 1) * upperHM;
  const roofExtraM = isPitchedRoof ? 1.28 : (isSetbackTower ? 1.55 : 1.15);
  const totalHM = corniceTopM + roofExtraM;

  const padSideVox = 14;
  const padBackVox = 6;
  const padFrontVox = 22;
  const cellM = clamp(Math.max(bwM / 196, bdM / 150, totalHM / 210), 0.029, 0.056);

  const coreNx = clamp(Math.round((bwM / cellM) * 0.5) * 2, 128, 196);
  const coreNz = clamp(Math.round((bdM / cellM) * 0.5) * 2, 100, 150);
  const rawNx = coreNx + padSideVox * 2;
  const rawNz = coreNz + padBackVox + padFrontVox;
  const rawNy = clamp(Math.round(totalHM / cellM), 136, 232);

  const bxCount = (rawNx + 15) >> 4;
  const byCount = (rawNy + 15) >> 4;
  const bzCount = (rawNz + 15) >> 4;
  const nx = bxCount << 4;
  const ny = byCount << 4;
  const nz = bzCount << 4;

  const mNx = nx >> 2;
  const mNy = ny >> 2;
  const mNz = nz >> 2;
  const seed = hashStr32(cacheKey);
  const palette = buildArchitecturalPaletteFromSpec(spec, styleKey, seed);

  const x0 = padSideVox;
  const x1 = padSideVox + coreNx - 1;
  const z0 = padBackVox;
  const z1 = padBackVox + coreNz - 1;
  const centerVoxX = x0 + (coreNx >> 1);
  const centerVoxZ = z0 + (coreNz >> 1);

  const arch = {
    cacheKey,
    bwM,
    bdM,
    totalHM,
    nx,
    ny,
    nz,
    bxCount,
    byCount,
    bzCount,
    bStrideY: bxCount * bzCount,
    mNx,
    mNy,
    mNz,
    mStrideY: mNx * mNz,
    x0,
    x1,
    z0,
    z1,
    centerVoxX,
    centerVoxZ,
    voxOffX: -centerVoxX,
    voxOffY: 0,
    voxOffZ: -centerVoxZ,
    cellM,
    bricks: new Array(bxCount * byCount * bzCount).fill(null),
    allocatedBrickCount: 0,
    macroCount: new Uint8Array(mNx * mNy * mNz),
    palette,
    seed,
    initialCount: 0,
    initialGroundSupport: 0,
    staticGeo: null,
  };

  const yPlinthTop = Math.max(5, Math.round(0.24 / cellM));
  const yF1Top = clamp(Math.round(floor1HM / cellM), 42, 74);
  const upperStepY = clamp(Math.round(upperHM / cellM), 30, 62);
  const yRoofBase = Math.min(ny - 24, yF1Top + (floors - 1) * upperStepY);
  const ySetback1 = yF1Top + upperStepY; // Top of 2F podium
  const ySetback2 = yF1Top + upperStepY * Math.max(2, floors - 3); // Upper tower crown setback

  // Architectural footprint bounds at any elevation `iy` (gives setback towers genuine wedding-cake / stepped massing!)
  const getBoundsAtY = (iy) => {
    if (isSetbackTower && floors >= 5) {
      if (iy > ySetback2 + 1) {
        const ix = Math.min(20, Math.floor(coreNx * 0.14));
        const iz = Math.min(16, Math.floor(coreNz * 0.14));
        return { bx0: x0 + ix, bx1: x1 - ix, bz0: z0 + iz, bz1: z1 - iz, tier: 2 };
      }
      if (iy > ySetback1 + 1) {
        const ix = Math.min(10, Math.floor(coreNx * 0.07));
        const iz = Math.min(8, Math.floor(coreNz * 0.07));
        return { bx0: x0 + ix, bx1: x1 - ix, bz0: z0 + iz, bz1: z1 - iz, tier: 1 };
      }
    }
    return { bx0: x0, bx1: x1, bz0: z0, bz1: z1, tier: 0 };
  };
  const topBounds = getBoundsAtY(yRoofBase);

  const doorWPx = spec.doorW || 84;
  const doorHalfVox = clamp(Math.round((to3D(doorWPx) * 0.5) / cellM), 15, 28);
  const midX = (x0 + x1) >> 1;
  const midZ = (z0 + z1) >> 1;
  const doorYTop = Math.max(yPlinthTop + 20, yF1Top - 9);
  const zFront1F = isShophouse ? (z1 - 12) : z1;

  const brickMatAt = (ix, iy) => {
    if (isModernGlass) {
      const mullion = (ix % 12 <= 1) || (iy % 14 <= 1);
      if (mullion) return MAT_DARK_FRAME;
      return (((ix >> 4) + (iy >> 4) + seed) % 5 === 0) ? MAT_GLASS_GOLD : MAT_GLASS_COOL;
    }
    if (isArtDecoBank && (ix % 10 <= 2)) return MAT_QUOIN_PIER;
    if (styleKey === 'shikumen' && (((iy / 9) | 0) % 3 === 0)) return MAT_QUOIN_PIER;
    // Subtle weathered masonry / plaster variation so upper facades never look like a flat white box
    const rowIdx = (iy / 4) | 0;
    const courseOff = (rowIdx & 1) ? 4 : 0;
    const blockIdx = ((ix + courseOff) / 8) | 0;
    const h = fastHash(blockIdx, rowIdx, 7, seed);
    if (h < 0.08) return MAT_WALL_C;
    if (h < 0.34) return MAT_WALL_B;
    return MAT_WALL_A;
  };

  // 1. Stepped Granite Plinth & 3-Layer Composite Brick + Rebar Walls
  fillArchetypeBox(arch, x0 - 3, 0, z0 - 3, x1 + 3, 2, z0 + 2, MAT_STONE_TRIM);
  fillArchetypeBox(arch, x0 - 3, 0, z1 - 2, x1 + 3, 2, z1 + 3, MAT_STONE_TRIM);
  fillArchetypeBox(arch, x0 - 3, 0, z0 + 3, x0 + 2, 2, z1 - 3, MAT_STONE_TRIM);
  fillArchetypeBox(arch, x1 - 2, 0, z0 + 3, x1 + 3, 2, z1 - 3, MAT_STONE_TRIM);

  fillArchetypeBox(arch, x0 - 2, 3, z0 - 2, x1 + 2, yPlinthTop, z0 + 2, MAT_STONE_TRIM);
  fillArchetypeBox(arch, x0 - 2, 3, zFront1F - 2, x1 + 2, yPlinthTop, z1 + 2, MAT_STONE_TRIM);
  fillArchetypeBox(arch, x0 - 2, 3, z0 + 3, x0 + 2, yPlinthTop, z1 - 3, MAT_STONE_TRIM);
  fillArchetypeBox(arch, x1 - 2, 3, z0 + 3, x1 + 2, yPlinthTop, z1 - 3, MAT_STONE_TRIM);
  fillArchetypeBox(arch, midX - doorHalfVox - 6, 0, z1 + 3, midX + doorHalfVox + 6, 2, z1 + 7, MAT_STONE_TRIM);

  // 1b. Destructible Micro-Voxel 1F Room Floor & Interior Furniture!
  populateMicroVoxelInterior1F(arch, spec, x0, x1, yPlinthTop, z0, zFront1F, midX);

  for (let iy = yPlinthTop + 1; iy <= yRoofBase; iy++) {
    const bnd = getBoundsAtY(iy);
    const bx0 = bnd.bx0, bx1 = bnd.bx1, bz0 = bnd.bz0;
    const bz1 = (isShophouse && iy < yF1Top - 2) ? zFront1F : bnd.bz1;
    const isBelt = (Math.abs(iy - yF1Top) <= 2)
      || (iy > yF1Top + 4 && ((iy - yF1Top) % upperStepY <= 2) && iy <= yRoofBase)
      || (iy >= yRoofBase - 2);
    const quoinBlock = (((iy / 6) | 0) & 1) === 0;
    const quoinSpan = quoinBlock ? 8 : 5;
    const rebarY = (iy % 6) === 0;

    for (let ix = bx0; ix <= bx1; ix++) {
      const nearCornerX = (ix - bx0 < quoinSpan) || (bx1 - ix < quoinSpan);
      const outerMat = isBelt ? MAT_STONE_TRIM : (nearCornerX ? MAT_QUOIN_PIER : brickMatAt(ix, iy));
      const coreMat = (rebarY || ((ix % 6) === 0)) ? MAT_REBAR : MAT_CONCRETE;
      const inMat = (ix - bx0 < 7 || bx1 - ix < 7) ? coreMat : (iy < yF1Top ? MAT_INTERIOR_WALL : MAT_CONCRETE);

      setArchetypeVox(arch, ix, iy, bz0, outerMat);
      setArchetypeVox(arch, ix, iy, bz0 + 1, coreMat);
      setArchetypeVox(arch, ix, iy, bz0 + 2, inMat);

      setArchetypeVox(arch, ix, iy, bz1, outerMat);
      setArchetypeVox(arch, ix, iy, bz1 - 1, coreMat);
      setArchetypeVox(arch, ix, iy, bz1 - 2, inMat);
    }

    for (let iz = bz0 + 1; iz <= bz1 - 1; iz++) {
      const nearCornerZ = (iz - bz0 < quoinSpan) || (bz1 - iz < quoinSpan);
      const outerMat = isBelt ? MAT_STONE_TRIM : (nearCornerZ ? MAT_QUOIN_PIER : brickMatAt(iz, iy));
      const coreMat = (rebarY || ((iz % 6) === 0)) ? MAT_REBAR : MAT_CONCRETE;
      const inMat = (iz - bz0 < 7 || bz1 - iz < 7) ? coreMat : (iy < yF1Top ? MAT_INTERIOR_WALL : MAT_CONCRETE);

      setArchetypeVox(arch, bx0, iy, iz, outerMat);
      setArchetypeVox(arch, bx0 + 1, iy, iz, coreMat);
      setArchetypeVox(arch, bx0 + 2, iy, iz, inMat);

      setArchetypeVox(arch, bx1, iy, iz, outerMat);
      setArchetypeVox(arch, bx1 - 1, iy, iz, coreMat);
      setArchetypeVox(arch, bx1 - 2, iy, iz, inMat);
    }
  }

  // 1c. Coastal Shophouse Recessed 1F Colonnade Arcade (4 freestanding stone piers + arched lintel + covered walkway!)
  if (isShophouse) {
    // Arcade ceiling soffit supporting 2F overhang
    fillArchetypeBox(arch, x0, yF1Top - 3, zFront1F + 1, x1, yF1Top, z1, MAT_STONE_TRIM);
    // 4 Freestanding Colonnade Pillars along `z1`
    const pierXs = [
      x0 + 2,
      x0 + Math.round(coreNx * 0.32),
      x0 + Math.round(coreNx * 0.68),
      x1 - 2,
    ];
    for (const px of pierXs) {
      fillArchetypeBox(arch, px - 3, yPlinthTop + 1, z1 - 3, px + 3, yF1Top - 3, z1, MAT_QUOIN_PIER);
      fillArchetypeBox(arch, px - 4, yPlinthTop + 1, z1 - 4, px + 4, yPlinthTop + 5, z1 + 1, MAT_STONE_TRIM);
      fillArchetypeBox(arch, px - 4, yF1Top - 6, z1 - 4, px + 4, yF1Top - 3, z1 + 1, MAT_STONE_TRIM);
    }
    // Decorative arched spandrels between arcade columns
    for (let i = 0; i < pierXs.length - 1; i++) {
      const ax0 = pierXs[i] + 4;
      const ax1 = pierXs[i + 1] - 4;
      const amid = (ax0 + ax1) * 0.5;
      const ahalf = Math.max(4, (ax1 - ax0) * 0.5);
      for (let ix = ax0; ix <= ax1; ix++) {
        const norm = (ix - amid) / ahalf;
        const archCut = Math.round(Math.sqrt(Math.max(0, 1 - norm * norm)) * 8);
        const spandrelBottom = Math.max(yPlinthTop + 12, yF1Top - 11 + archCut);
        fillArchetypeBox(arch, ix, spandrelBottom, z1 - 2, ix, yF1Top - 3, z1, MAT_STONE_TRIM);
      }
    }
  }

  // 1d. True 45° Chamfered Front Corners for `corner_cafe` & `corner_dept_store` (breaks the 90° box silhouette!)
  if (isChamferCorner) {
    const ch = Math.min(18, Math.floor(coreNx * 0.11));
    for (let iy = yPlinthTop + 1; iy <= yRoofBase + 2; iy++) {
      const isBeltY = (Math.abs(iy - yF1Top) <= 2) || (iy >= yRoofBase - 2) || (iy > yF1Top && ((iy - yF1Top) % upperStepY <= 2));
      for (let d = 0; d < ch; d++) {
        for (let e = 0; e < ch - d; e++) {
          const distDiag = (ch - 1) - (d + e);
          const onDiagWall = distDiag <= 2;
          const isCornerWin = distDiag === 0 && !isBeltY && (iy > yPlinthTop + 6) && (iy < yRoofBase - 6) && (d >= 3 && e >= 3);
          const fillM = !onDiagWall ? MAT_AIR : (isBeltY ? MAT_STONE_TRIM : (isCornerWin ? MAT_GLASS_WARM : MAT_QUOIN_PIER));
          // Front-left 45° chamfer
          setArchetypeVox(arch, x0 + d, iy, z1 - e, fillM);
          // Front-right 45° chamfer
          setArchetypeVox(arch, x1 - d, iy, z1 - e, fillM);
        }
      }
    }
  }

  // Cornice bands respecting setback footprint
  for (const cy of [yF1Top, yRoofBase]) {
    const bnd = getBoundsAtY(cy);
    const padCh = isChamferCorner ? 16 : 0;
    fillArchetypeBox(arch, bnd.bx0 - 2 + padCh, cy - 1, bnd.bz1 + 1, bnd.bx1 + 2 - padCh, cy + 1, bnd.bz1 + 2, MAT_STONE_TRIM);
    fillArchetypeBox(arch, bnd.bx0 - 2, cy - 1, bnd.bz0 - 2, bnd.bx1 + 2, cy + 1, bnd.bz0 - 1, MAT_STONE_TRIM);
    fillArchetypeBox(arch, bnd.bx0 - 2, cy - 1, bnd.bz0 - 1, bnd.bx0 - 1, cy + 1, bnd.bz1 + 1 - padCh, MAT_STONE_TRIM);
    fillArchetypeBox(arch, bnd.bx1 + 1, cy - 1, bnd.bz0 - 1, bnd.bx1 + 2, cy + 1, bnd.bz1 + 1 - padCh, MAT_STONE_TRIM);
  }

  // 2. Upper Floor Reinforced Slabs, Landscaped Setback Sky-Terraces & 24K Gold Vault Safe
  for (let f = 1; f < floors; f++) {
    const slabY = yF1Top + (f - 1) * upperStepY;
    const bnd = getBoundsAtY(slabY - 1);
    for (let iz = bnd.bz0 + 2; iz <= bnd.bz1 - 2; iz++) {
      const zRebar = (iz % 8) === 0;
      for (let ix = bnd.bx0 + 2; ix <= bnd.bx1 - 2; ix++) {
        setArchetypeVox(arch, ix, slabY, iz, (zRebar || (ix % 8) === 0) ? MAT_REBAR : MAT_CONCRETE);
      }
    }
  }

  // Setback Landscaped Sky-Terrace Planters & Railings on Setback Towers!
  if (isSetbackTower && floors >= 5) {
    for (const ty of [ySetback1, ySetback2]) {
      if (ty >= yRoofBase - 8) continue;
      const outer = getBoundsAtY(ty);
      const inner = getBoundsAtY(ty + 3);
      if (inner.bx0 <= outer.bx0) continue;
      // Terrace parapet rail + perimeter stone coping
      for (let ix = outer.bx0; ix <= outer.bx1; ix++) {
        const railM = (ix % 6 === 0) ? MAT_DARK_FRAME : MAT_GLASS_COOL;
        fillArchetypeBox(arch, ix, ty + 1, outer.bz1, ix, ty + 5, outer.bz1, railM);
        fillArchetypeBox(arch, ix, ty + 1, outer.bz0, ix, ty + 5, outer.bz0, railM);
      }
      for (let iz = outer.bz0; iz <= outer.bz1; iz++) {
        const railM = (iz % 6 === 0) ? MAT_DARK_FRAME : MAT_GLASS_COOL;
        fillArchetypeBox(arch, outer.bx0, ty + 1, iz, outer.bx0, ty + 5, iz, railM);
        fillArchetypeBox(arch, outer.bx1, ty + 1, iz, outer.bx1, ty + 5, iz, railM);
      }
      // Lush greenery planter strips & miniature trees on the front & corner setback ledges!
      fillArchetypeBox(arch, outer.bx0 + 2, ty + 1, inner.bz1 + 2, outer.bx1 - 2, ty + 3, outer.bz1 - 2, MAT_PLANTER_BOX);
      for (let ix = outer.bx0 + 4; ix <= outer.bx1 - 4; ix += 2) {
        const bh = 3 + ((ix * 7 + seed) % 4);
        fillArchetypeBox(arch, ix, ty + 4, inner.bz1 + 3, ix + 1, ty + 3 + bh, outer.bz1 - 3, MAT_FOLIAGE);
      }
      for (const [tx, tz] of [
        [outer.bx0 + 4, outer.bz1 - 4],
        [outer.bx1 - 4, outer.bz1 - 4],
        [outer.bx0 + 4, outer.bz0 + 4],
        [outer.bx1 - 4, outer.bz0 + 4],
      ]) {
        fillArchetypeBox(arch, tx, ty + 3, tz, tx + 1, ty + 8, tz + 1, MAT_DARK_FRAME);
        fillArchetypeBox(arch, tx - 3, ty + 8, tz - 3, tx + 4, ty + 13, tz + 4, MAT_FOLIAGE);
      }
    }
  }

  const vY0 = Math.min(yRoofBase - 14, yF1Top + 2);
  fillArchetypeBox(arch, midX - 7, vY0, midZ - 6, midX + 7, vY0 + 10, midZ + 5, MAT_GOLD_VAULT);

  // 3. 1F Grand Doorway, Pediment, Shop Windows & Sloped Awning (respecting recessed shophouse arcade!)
  const zDoor = zFront1F;
  fillArchetypeBox(arch, midX - doorHalfVox, 3, zDoor - 4, midX + doorHalfVox, doorYTop, zDoor + 3, MAT_AIR);
  fillArchetypeBox(arch, midX - doorHalfVox - 3, yPlinthTop + 1, zDoor - 2, midX - doorHalfVox - 1, doorYTop + 3, zDoor + 2, MAT_DARK_FRAME);
  fillArchetypeBox(arch, midX + doorHalfVox + 1, yPlinthTop + 1, zDoor - 2, midX + doorHalfVox + 3, doorYTop + 3, zDoor + 2, MAT_DARK_FRAME);
  fillArchetypeBox(arch, midX - doorHalfVox - 3, doorYTop + 1, zDoor - 2, midX + doorHalfVox + 3, doorYTop + 3, zDoor + 2, MAT_DARK_FRAME);

  // Setback tower cantilevered modern glass lobby canopy!
  if (isSetbackTower) {
    fillArchetypeBox(arch, midX - doorHalfVox - 12, doorYTop + 2, z1 + 1, midX + doorHalfVox + 12, doorYTop + 4, z1 + 14, MAT_DARK_FRAME);
    fillArchetypeBox(arch, midX - doorHalfVox - 10, doorYTop + 3, z1 + 2, midX + doorHalfVox + 10, doorYTop + 4, z1 + 12, MAT_GLASS_COOL);
  } else if (styleKey === 'shikumen' || styleKey === 'bund_classic' || styleKey === 'nanjing_artdeco') {
    const archR = doorHalfVox + 4;
    for (let dx = -archR; dx <= archR; dx++) {
      const rise = Math.round(Math.sqrt(Math.max(0, 1 - (dx * dx) / (archR * archR))) * 7);
      for (let dy = 0; dy <= rise; dy++) {
        const ay = doorYTop + 4 + dy;
        if (ay < yF1Top - 1) {
          const isRim = dy >= rise - 1 || Math.abs(dx) <= 1;
          setArchetypeVox(arch, midX + dx, ay, zDoor + 1, isRim ? MAT_STONE_TRIM : MAT_QUOIN_PIER);
          setArchetypeVox(arch, midX + dx, ay, zDoor + 2, isRim ? MAT_STONE_TRIM : MAT_QUOIN_PIER);
        }
      }
    }
  }

  const cornerPadX = isChamferCorner ? 20 : 10;
  const leftWingSpan = (midX - doorHalfVox - 7) - (x0 + cornerPadX);
  if (leftWingSpan >= 14) {
    const winY0 = yPlinthTop + 7;
    const winY1 = Math.min(doorYTop - 1, yPlinthTop + 34);
    for (const side of [-1, 1]) {
      const wxA = side < 0 ? (x0 + cornerPadX) : (midX + doorHalfVox + 7);
      const wxB = side < 0 ? (midX - doorHalfVox - 7) : (x1 - cornerPadX);
      if (wxB - wxA < 12) continue;
      const wSpan = wxB - wxA;
      const m1 = wxA + Math.round(wSpan * 0.33);
      const m2 = wxA + Math.round(wSpan * 0.67);
      const my = (winY0 + winY1) >> 1;

      fillArchetypeBox(arch, wxA, winY0, zDoor - 1, wxB, winY1, zDoor, MAT_AIR);
      fillArchetypeBox(arch, wxA, winY0, zDoor - 3, wxB, winY1, zDoor - 3, MAT_AIR);
      for (let iy = winY0; iy <= winY1; iy++) {
        for (let ix = wxA; ix <= wxB; ix++) {
          const onOuterFrame = ix <= wxA + 1 || ix >= wxB - 1 || iy <= winY0 + 1 || iy >= winY1 - 1;
          const onMuntin = ix === m1 || ix === m2 || iy === my;
          setArchetypeVox(arch, ix, iy, zDoor - 2, (onOuterFrame || onMuntin) ? MAT_DARK_FRAME : MAT_GLASS_WARM);
        }
      }
      fillArchetypeBox(arch, wxA - 2, winY0 - 3, zDoor + 1, wxB + 2, winY0 - 1, zDoor + 3, MAT_STONE_TRIM);

      if (!isModernGlass && !isSetbackTower) {
        const awnZ0 = z1;
        const awnTopY = Math.min(yF1Top - 3, winY1 + 5);
        for (let dz = 1; dz <= 12; dz++) {
          const ay = awnTopY - Math.floor((dz - 1) * 0.62);
          for (let ix = wxA - 2; ix <= wxB + 2; ix++) {
            const stripe = ((((ix - wxA) / 5) | 0) & 1) === 0 ? MAT_AWNING_COLOR : MAT_AWNING_CREAM;
            setArchetypeVox(arch, ix, ay, awnZ0 + dz, stripe);
            setArchetypeVox(arch, ix, ay + 1, awnZ0 + dz, stripe);
          }
        }
      }
    }
  }

  if (styleKey === 'shikumen' || styleKey === 'yuyuan' || styleKey === 'nanjing_artdeco') {
    for (const s of [-1, 1]) {
      const lx = clamp(midX + s * (doorHalfVox + 5), x0 + 8, x1 - 8);
      const ly = Math.min(yF1Top - 6, doorYTop + 1);
      fillArchetypeBox(arch, lx, ly + 4, z1 + 1, lx, ly + 5, z1 + 6, MAT_DARK_FRAME);
      fillArchetypeBox(arch, lx - 1, ly + 3, z1 + 5, lx + 1, ly + 3, z1 + 7, MAT_GOLD_VAULT);
      fillArchetypeBox(arch, lx - 2, ly - 2, z1 + 4, lx + 2, ly + 2, z1 + 8, MAT_BLOSSOM_LANT);
      fillArchetypeBox(arch, lx - 1, ly - 3, z1 + 5, lx + 1, ly - 3, z1 + 7, MAT_GOLD_VAULT);
    }
  }

  // 4. Print-Grade ~112x24 3D Chinese Calligraphy Shop Signboard
  if (spec.sign) {
    const signW = clamp(Math.min(coreNx - 24, 118), 56, 120);
    const signH = 24;
    const sx0 = midX - (signW >> 1);
    const sy0 = clamp(yF1Top - 6, 42, yRoofBase - 28);
    const sz = z1 + 6;
    const bmp = rasterizeHighResSignBitmap(spec.sign, signW - 6, signH - 6);

    for (const bxOff of [6, signW >> 1, signW - 7]) {
      fillArchetypeBox(arch, sx0 + bxOff - 1, sy0 + 3, z1 + 1, sx0 + bxOff + 1, sy0 + 5, sz - 1, MAT_SIGN_FRAME);
      fillArchetypeBox(arch, sx0 + bxOff - 1, sy0 + signH - 6, z1 + 1, sx0 + bxOff + 1, sy0 + signH - 4, sz - 1, MAT_SIGN_FRAME);
    }
    fillArchetypeBox(arch, sx0, sy0, sz - 1, sx0 + signW - 1, sy0 + signH - 1, sz + 1, MAT_SIGN_FRAME);
    fillArchetypeBox(arch, sx0 + 3, sy0 + 3, sz, sx0 + signW - 4, sy0 + signH - 4, sz + 1, MAT_SIGN_BG);

    const innerW = signW - 6;
    const innerH = signH - 6;
    if (bmp) {
      for (let dy = 0; dy < innerH; dy++) {
        const by = (innerH - 1) - dy;
        const rowOff = by * innerW;
        for (let dx = 0; dx < innerW; dx++) {
          if (bmp[rowOff + dx] === 1) {
            const ix = sx0 + 3 + dx;
            const iy = sy0 + 3 + dy;
            setArchetypeVox(arch, ix, iy, sz + 1, MAT_SIGN_TEXT);
            setArchetypeVox(arch, ix, iy, sz + 2, MAT_SIGN_TEXT);
            setArchetypeVox(arch, ix, iy, sz + 3, MAT_SIGN_TEXT);
          }
        }
      }
    }
  }

  // 5. Upper Facade 24x30 Casement Windows, Pilasters, Flowerboxes, Balconies & AC
  const winBaysX = clamp(Math.round(coreNx / 44), 3, 4);
  const winBaysZ = clamp(Math.round(coreNz / 44), 2, 3);
  const winW = 25;
  const winH = 30;

  const carveFineWindow = (cxVox, baseFloorY, wallPlaneCoord, axis, dirSign, withPlanter, withBalcony) => {
    const wy0 = baseFloorY + 11;
    const wy1 = Math.min(yRoofBase - 7, wy0 + winH - 1);
    if (wy1 - wy0 < 16) return;
    const halfW = winW >> 1;
    const midWY = wy0 + Math.round((wy1 - wy0) * 0.56);

    for (let iy = wy0; iy <= wy1; iy++) {
      const onOuterY = iy <= wy0 + 1 || iy >= wy1 - 1;
      const onTransom = iy === midWY;
      for (let du = -halfW; du <= halfW; du++) {
        const onOuterU = du <= -halfW + 1 || du >= halfW - 1;
        const onCenterMullion = du === 0;
        const onSubPane = (Math.abs(du) === Math.round(halfW * 0.5)) && (iy > midWY);
        const glassMat = isModernGlass ? MAT_GLASS_COOL : (((cxVox + baseFloorY) & 2) === 0 ? MAT_GLASS_WARM : MAT_GLASS_GOLD);
        const paneMat = (onOuterY || onOuterU || onTransom || onCenterMullion || onSubPane) ? MAT_DARK_FRAME : glassMat;
        const isReveal = du === -halfW || du === halfW || iy === wy0 || iy === wy1;

        if (axis === 'z') {
          setArchetypeVox(arch, cxVox + du, iy, wallPlaneCoord, isReveal ? MAT_STONE_TRIM : MAT_AIR);
          setArchetypeVox(arch, cxVox + du, iy, wallPlaneCoord - dirSign, isReveal ? MAT_STONE_TRIM : MAT_AIR);
          setArchetypeVox(arch, cxVox + du, iy, wallPlaneCoord - dirSign * 2, paneMat);
        } else {
          setArchetypeVox(arch, wallPlaneCoord, iy, cxVox + du, isReveal ? MAT_STONE_TRIM : MAT_AIR);
          setArchetypeVox(arch, wallPlaneCoord - dirSign, iy, cxVox + du, isReveal ? MAT_STONE_TRIM : MAT_AIR);
          setArchetypeVox(arch, wallPlaneCoord - dirSign * 2, iy, cxVox + du, paneMat);
        }
      }
    }

    if (axis === 'z') {
      const zA = dirSign > 0 ? (wallPlaneCoord + 1) : (wallPlaneCoord - 3);
      const zB = dirSign > 0 ? (wallPlaneCoord + 3) : (wallPlaneCoord - 1);
      fillArchetypeBox(arch, cxVox - halfW - 2, wy0 - 3, zA, cxVox + halfW + 2, wy0 - 1, zB, MAT_STONE_TRIM);
      fillArchetypeBox(arch, cxVox - halfW - 2, wy1 + 1, zA, cxVox + halfW + 2, wy1 + 3, zB, MAT_QUOIN_PIER);
      fillArchetypeBox(arch, cxVox - 2, wy1 + 1, zA, cxVox + 2, wy1 + 5, zB + (dirSign > 0 ? 1 : 0), MAT_STONE_TRIM);

      // 2F+ miniature rainhood eave above front windows for stronger sunlit shadow relief
      if (!isModernGlass && dirSign > 0) {
        for (let dz = 1; dz <= 6; dz++) {
          const ey = wy1 + 4 - Math.floor((dz - 1) * 0.45);
          const eMat = (dz === 6) ? MAT_DARK_FRAME : ((dz & 1) ? MAT_ROOF_TILE_A : MAT_ROOF_TILE_B);
          fillArchetypeBox(arch, cxVox - halfW - 3, ey, wallPlaneCoord + dz, cxVox + halfW + 3, ey + 1, wallPlaneCoord + dz, eMat);
        }
        // Small iron eave brackets
        fillArchetypeBox(arch, cxVox - halfW - 2, wy1, wallPlaneCoord + 1, cxVox - halfW - 2, wy1 + 2, wallPlaneCoord + 4, MAT_DARK_FRAME);
        fillArchetypeBox(arch, cxVox + halfW + 2, wy1, wallPlaneCoord + 1, cxVox + halfW + 2, wy1 + 2, wallPlaneCoord + 4, MAT_DARK_FRAME);
      }

      if (withBalcony && dirSign > 0) {
        const bY = baseFloorY + 3;
        fillArchetypeBox(arch, cxVox - halfW - 4, bY, wallPlaneCoord + 1, cxVox + halfW + 4, bY + 2, wallPlaneCoord + 11, MAT_STONE_TRIM);
        for (const cbOff of [-halfW - 1, 0, halfW + 1]) {
          fillArchetypeBox(arch, cxVox + cbOff - 1, bY - 4, wallPlaneCoord + 1, cxVox + cbOff + 1, bY - 1, wallPlaneCoord + 7, MAT_STONE_TRIM);
        }
        const railTop = bY + 13;
        for (let du = -halfW - 4; du <= halfW + 4; du++) {
          if (du === -halfW - 4 || du === halfW + 4 || (du % 3) === 0) {
            fillArchetypeBox(arch, cxVox + du, bY + 3, wallPlaneCoord + 11, cxVox + du, railTop - 1, wallPlaneCoord + 11, MAT_DARK_FRAME);
          }
        }
        fillArchetypeBox(arch, cxVox - halfW - 4, railTop, wallPlaneCoord + 10, cxVox + halfW + 4, railTop + 1, wallPlaneCoord + 11, MAT_DARK_FRAME);
        fillArchetypeBox(arch, cxVox - halfW - 4, railTop, wallPlaneCoord + 1, cxVox - halfW - 3, railTop + 1, wallPlaneCoord + 11, MAT_DARK_FRAME);
        fillArchetypeBox(arch, cxVox + halfW + 3, railTop, wallPlaneCoord + 1, cxVox + halfW + 4, railTop + 1, wallPlaneCoord + 11, MAT_DARK_FRAME);
        for (let dz = 3; dz <= 9; dz += 3) {
          fillArchetypeBox(arch, cxVox - halfW - 4, bY + 3, wallPlaneCoord + dz, cxVox - halfW - 4, railTop - 1, wallPlaneCoord + dz, MAT_DARK_FRAME);
          fillArchetypeBox(arch, cxVox + halfW + 4, bY + 3, wallPlaneCoord + dz, cxVox + halfW + 4, railTop - 1, wallPlaneCoord + dz, MAT_DARK_FRAME);
        }
      } else if (withPlanter && dirSign > 0) {
        fillArchetypeBox(arch, cxVox - halfW, wy0 - 2, wallPlaneCoord + 3, cxVox + halfW, wy0 + 1, wallPlaneCoord + 6, MAT_PLANTER_BOX);
        for (let du = -halfW + 1; du <= halfW - 1; du++) {
          const bushH = 2 + (Math.abs(du * 3 + seed) % 3);
          fillArchetypeBox(arch, cxVox + du, wy0 + 2, wallPlaneCoord + 3, cxVox + du, wy0 + 1 + bushH, wallPlaneCoord + 6, MAT_FOLIAGE);
          if ((du + seed) % 5 === 0) setArchetypeVox(arch, cxVox + du, wy0 + 2 + bushH, wallPlaneCoord + 5, MAT_BLOSSOM_LANT);
        }
      }
    } else {
      const xA = dirSign > 0 ? (wallPlaneCoord + 1) : (wallPlaneCoord - 3);
      const xB = dirSign > 0 ? (wallPlaneCoord + 3) : (wallPlaneCoord - 1);
      fillArchetypeBox(arch, xA, wy0 - 3, cxVox - halfW - 2, xB, wy0 - 1, cxVox + halfW + 2, MAT_STONE_TRIM);
      if (!isModernGlass) {
        fillArchetypeBox(arch, xA, wy1 + 1, cxVox - halfW - 2, xB, wy1 + 3, cxVox + halfW + 2, MAT_QUOIN_PIER);
      }
    }
  };

  for (let f = 1; f < floors; f++) {
    const fBaseY = yF1Top + (f - 1) * upperStepY;
    if (fBaseY >= yRoofBase - 12) break;
    const bnd = getBoundsAtY(fBaseY + 6);
    const fx0 = bnd.bx0, fx1 = bnd.bx1, fz0 = bnd.bz0, fz1 = bnd.bz1;
    const fSpanX = fx1 - fx0;
    const fSpanZ = fz1 - fz0;
    const fTopY = Math.min(yRoofBase - 2, fBaseY + upperStepY - 2);

    if (isApartment) {
      // East Asian Residential Apartment: Deep Recessed Horizontal Balconies on EVERY upper floor!
      const balcDepth = 9;
      const balcX0 = fx0 + 10;
      const balcX1 = fx1 - 10;
      const balcZBack = fz1 - balcDepth;
      const railH = Math.min(11, Math.max(7, Math.round(upperStepY * 0.28)));

      // Carve deep recessed balcony gallery + balcony concrete floor slab
      fillArchetypeBox(arch, balcX0, fBaseY + 2, balcZBack + 1, balcX1, fTopY - 1, fz1, MAT_AIR);
      fillArchetypeBox(arch, balcX0, fBaseY + 1, balcZBack, balcX1, fBaseY + 2, fz1 + 1, MAT_STONE_TRIM);

      // Recessed sliding glass apartment doors & partition walls at `balcZBack`
      const unitCount = 3;
      for (let uIdx = 0; uIdx < unitCount; uIdx++) {
        const ux0 = balcX0 + Math.round((uIdx / unitCount) * (balcX1 - balcX0));
        const ux1 = balcX0 + Math.round(((uIdx + 1) / unitCount) * (balcX1 - balcX0));
        if (uIdx > 0) {
          // Vertical concrete party wall dividing apartment balconies
          fillArchetypeBox(arch, ux0 - 1, fBaseY + 2, balcZBack, ux0 + 1, fTopY, fz1, MAT_WALL_B);
        }
        // Recessed sliding glass door + warm/cool apartment room lighting
        const doorX0 = ux0 + 5, doorX1 = ux1 - 5;
        const doorH = Math.min(fTopY - 3, fBaseY + Math.round(upperStepY * 0.72));
        const glassM = ((f + uIdx + seed) % 3 === 0) ? MAT_GLASS_WARM : MAT_GLASS_COOL;
        if (doorX1 > doorX0 + 6 && doorH > fBaseY + 10) {
          fillArchetypeBox(arch, doorX0, fBaseY + 3, balcZBack - 1, doorX1, doorH, balcZBack, glassM);
          // Dark aluminum sliding door frame & center mullion
          const midU = (doorX0 + doorX1) >> 1;
          fillArchetypeBox(arch, doorX0, fBaseY + 3, balcZBack, doorX0, doorH, balcZBack, MAT_DARK_FRAME);
          fillArchetypeBox(arch, doorX1, fBaseY + 3, balcZBack, doorX1, doorH, balcZBack, MAT_DARK_FRAME);
          fillArchetypeBox(arch, midU, fBaseY + 3, balcZBack, midU, doorH, balcZBack, MAT_DARK_FRAME);
          fillArchetypeBox(arch, doorX0, doorH, balcZBack, doorX1, doorH, balcZBack, MAT_DARK_FRAME);
        }
        // Lived-in balcony details: AC condenser box + potted plant + colorful hanging laundry!
        if (((f * 5 + uIdx + seed) % 2) === 0 && ux1 - ux0 > 20) {
          fillArchetypeBox(arch, ux0 + 2, fBaseY + 3, balcZBack + 2, ux0 + 8, fBaseY + 8, balcZBack + 6, MAT_AC_METAL);
        }
        if (((f * 3 + uIdx + seed) % 3) !== 0 && ux1 - ux0 > 22) {
          const lx = ux0 + Math.round((ux1 - ux0) * 0.55);
          const clothM = ((f + uIdx) & 1) ? MAT_AWNING_COLOR : MAT_AWNING_CREAM;
          fillArchetypeBox(arch, lx - 3, fTopY - 8, fz1 - 4, lx + 3, fTopY - 3, fz1 - 4, clothM);
          if (((f + uIdx) % 3) === 0) {
            fillArchetypeBox(arch, lx + 5, fTopY - 9, fz1 - 4, lx + 9, fTopY - 4, fz1 - 4, MAT_BLOSSOM_LANT);
          }
        }
        if (((f + uIdx) % 2) === 1 && ux1 - ux0 > 18) {
          fillArchetypeBox(arch, ux1 - 7, fBaseY + 3, fz1 - 4, ux1 - 3, fBaseY + 5, fz1 - 2, MAT_PLANTER_BOX);
          fillArchetypeBox(arch, ux1 - 7, fBaseY + 6, fz1 - 4, ux1 - 3, fBaseY + 9, fz1 - 2, MAT_FOLIAGE);
        }
      }

      // Open vertical wrought-iron balcony balustrade along `fz1`
      const railTopY = fBaseY + 2 + railH;
      fillArchetypeBox(arch, balcX0, railTopY, fz1, balcX1, railTopY + 1, fz1 + 1, MAT_DARK_FRAME);
      for (let ix = balcX0; ix <= balcX1; ix += 3) {
        fillArchetypeBox(arch, ix, fBaseY + 3, fz1, ix, railTopY, fz1, MAT_DARK_FRAME);
      }
    } else if (!isModernGlass) {
      const bayInset = isChamferCorner ? 20 : 12;
      const usableX = Math.max(24, fSpanX - bayInset * 2);
      const localBaysX = clamp(Math.round(usableX / 42), 2, winBaysX);
      for (let b = 0; b < localBaysX; b++) {
        const u = (b + 0.5) / localBaysX;
        const wx = Math.round(fx0 + bayInset + u * usableX);
        const hasBalc = isShophouse && f === 1 && (b === 0 || b === localBaysX - 1) && ((seed & 1) === 0);
        const hasPlant = !hasBalc && !isSetbackTower;
        carveFineWindow(wx, fBaseY, fz1, 'z', 1, hasPlant, hasBalc);
        carveFineWindow(wx, fBaseY, fz0, 'z', -1, false, false);
      }
      for (let b = 1; b < localBaysX; b++) {
        const px = Math.round(fx0 + bayInset + (b / localBaysX) * usableX);
        fillArchetypeBox(arch, px - 2, fBaseY + 3, fz1 + 1, px + 2, fTopY, fz1 + 2, MAT_QUOIN_PIER);
        fillArchetypeBox(arch, px, fBaseY + 5, fz1 + 2, px, Math.max(fBaseY + 5, fTopY - 2), fz1 + 2, MAT_AIR);
      }
    }

    // Side windows (skip on right wall of East Asian apartments where exterior fire-escape staircase runs)
    if (!isModernGlass) {
      const bayInsetZ = isChamferCorner ? 20 : 12;
      const usableZ = Math.max(24, fSpanZ - bayInsetZ * 2);
      const localBaysZ = clamp(Math.round(usableZ / 42), 2, winBaysZ);
      for (let b = 0; b < localBaysZ; b++) {
        const u = (b + 0.5) / localBaysZ;
        const wz = Math.round(fz0 + bayInsetZ + u * usableZ);
        carveFineWindow(wz, fBaseY, fx0, 'x', -1, false, false);
        if (!isApartment) carveFineWindow(wz, fBaseY, fx1, 'x', 1, false, false);
      }
    }
  }

  // 5a. East Asian Apartment Exterior Zig-Zag Metal Fire-Escape Staircase (mounted on East side wall `x1 + 1 .. x1 + 9`!)
  if (isApartment) {
    const stX0 = x1 + 1, stX1 = x1 + 8;
    const stZ0 = midZ - 16, stZ1 = midZ + 16;
    // Vertical corner steel support stanchions
    fillArchetypeBox(arch, stX1, yPlinthTop + 1, stZ0, stX1, yRoofBase, stZ0 + 1, MAT_DARK_FRAME);
    fillArchetypeBox(arch, stX1, yPlinthTop + 1, stZ1 - 1, stX1, yRoofBase, stZ1, MAT_DARK_FRAME);
    for (let f = 1; f < floors; f++) {
      const ly = yF1Top + (f - 1) * upperStepY;
      if (ly >= yRoofBase - 4) break;
      // Cantilevered steel floor landing platform + railing
      fillArchetypeBox(arch, stX0, ly, stZ0, stX1, ly + 1, stZ1, MAT_DARK_FRAME);
      fillArchetypeBox(arch, stX1, ly + 7, stZ0, stX1, ly + 8, stZ1, MAT_DARK_FRAME);
      for (let iz = stZ0; iz <= stZ1; iz += 4) {
        fillArchetypeBox(arch, stX1, ly + 2, iz, stX1, ly + 7, iz, MAT_DARK_FRAME);
      }
      // Diagonal zig-zag stair flight climbing up to the next floor
      const nextY = Math.min(yRoofBase, ly + upperStepY);
      const dySpan = Math.max(8, nextY - ly);
      const goNorth = (f & 1) === 0;
      for (let step = 0; step <= dySpan; step += 2) {
        const frac = step / dySpan;
        const sz = Math.round(goNorth ? (stZ1 - 3 - frac * (stZ1 - stZ0 - 6)) : (stZ0 + 3 + frac * (stZ1 - stZ0 - 6)));
        fillArchetypeBox(arch, stX0 + 1, ly + step, sz - 1, stX1 - 1, ly + step + 1, sz + 1, MAT_DARK_FRAME);
      }
    }
  }

  // 5b. Projecting Vertical Blade Signboard for Shophouses & Corner Commercial Buildings!
  if ((isShophouse || isChamferCorner) && spec.blade) {
    const bsY0 = Math.max(yF1Top - 4, yPlinthTop + 18);
    const bsY1 = Math.min(yRoofBase - 4, bsY0 + 44);
    const bsX0 = x1 + 3, bsX1 = x1 + 11;
    const bsZ = z1 - (isChamferCorner ? 22 : 6);
    if (bsY1 > bsY0 + 20) {
      fillArchetypeBox(arch, x1 + 1, bsY0 + 5, bsZ, bsX0, bsY0 + 6, bsZ + 1, MAT_DARK_FRAME);
      fillArchetypeBox(arch, x1 + 1, bsY1 - 6, bsZ, bsX0, bsY1 - 5, bsZ + 1, MAT_DARK_FRAME);
      fillArchetypeBox(arch, bsX0, bsY0, bsZ - 1, bsX1, bsY1, bsZ + 2, MAT_SIGN_FRAME);
      fillArchetypeBox(arch, bsX0 + 1, bsY0 + 2, bsZ, bsX1 - 1, bsY1 - 2, bsZ + 1, MAT_SIGN_BG);
      // Stylized vertical glowing lettering blocks on front & back of blade sign
      for (let sy = bsY0 + 5; sy <= bsY1 - 6; sy += 9) {
        fillArchetypeBox(arch, bsX0 + 2, sy, bsZ - 1, bsX1 - 2, sy + 5, bsZ + 2, MAT_SIGN_TEXT);
      }
    }
  }

  // 5c. Lived-in Facade Props: Corner Rainwater Drainpipes + Split-AC Units!
  if (!isModernGlass && !isSetbackTower && !isChamferCorner) {
    for (const pipeX of [x0 + 3, x1 - 4]) {
      fillArchetypeBox(arch, pipeX, 3, z1 + 1, pipeX + 1, yRoofBase - 1, z1 + 2, MAT_DARK_FRAME);
      for (let py = yPlinthTop + 12; py < yRoofBase - 6; py += 18) {
        fillArchetypeBox(arch, pipeX - 1, py, z1 + 1, pipeX + 2, py + 1, z1 + 3, MAT_STONE_TRIM);
      }
      fillArchetypeBox(arch, pipeX, 3, z1 + 2, pipeX + 1, 5, z1 + 4, MAT_DARK_FRAME);
    }

    // Side-wall 2F split-AC outdoor condenser unit (on West wall if apartment fire-escape is on East)
    const eastSide = !isApartment && (seed & 2) === 0;
    const acX0 = eastSide ? (x1 + 1) : (x0 - 8);
    const acX1 = eastSide ? (x1 + 8) : (x0 - 1);
    const faceX = eastSide ? acX1 : acX0;
    const acY = Math.min(yRoofBase - 18, yF1Top + 10);
    const acZ = midZ + 8;
    fillArchetypeBox(arch, acX0, acY - 2, acZ - 7, acX1, acY - 1, acZ - 6, MAT_DARK_FRAME);
    fillArchetypeBox(arch, acX0, acY - 2, acZ + 6, acX1, acY - 1, acZ + 7, MAT_DARK_FRAME);
    fillArchetypeBox(arch, acX0, acY, acZ - 8, acX1, acY + 11, acZ + 8, MAT_AC_METAL);
    for (let dy = 2; dy <= 9; dy++) {
      for (let dz = -6; dz <= 2; dz++) {
        if ((dy - 5.5) * (dy - 5.5) + (dz + 2) * (dz + 2) <= 14) {
          setArchetypeVox(arch, faceX, acY + dy, acZ + dz, ((dy + dz) & 1) ? MAT_DARK_FRAME : MAT_CONCRETE);
        }
      }
    }
    fillArchetypeBox(arch, eastSide ? x1 + 1 : x0 - 2, acY + 4, acZ + 8, eastSide ? x1 + 2 : x0 - 1, acY + 14, acZ + 9, MAT_CONCRETE);
  }

  // 6. Archetype-Specific Roof Architecture (respecting `topBounds` for Setback Towers!)
  const rx0 = topBounds.bx0, rx1 = topBounds.bx1, rz0 = topBounds.bz0, rz1 = topBounds.bz1;
  const rSpanX = rx1 - rx0;
  const rSpanZ = rz1 - rz0;
  if (isPitchedRoof) {
    const halfSpanZ = Math.max(16, (rSpanZ + 8) >> 1);
    const maxRise = Math.min(ny - 4 - yRoofBase, Math.max(18, Math.round(halfSpanZ * 0.42)));
    for (let iz = rz0 - 4; iz <= rz1 + 4; iz++) {
      const distRidge = Math.abs(iz - midZ);
      const rise = clamp(Math.round((1 - distRidge / Math.max(1, halfSpanZ)) * maxRise), 0, maxRise);
      const tileY = yRoofBase + 2 + rise;
      for (let ix = rx0 - 4; ix <= rx1 + 4; ix++) {
        const isFluteRidge = (ix % 5) <= 1;
        if (distRidge <= 2) {
          setArchetypeVox(arch, ix, tileY, iz, MAT_STONE_TRIM);
          setArchetypeVox(arch, ix, tileY + 1, iz, MAT_STONE_TRIM);
        } else {
          setArchetypeVox(arch, ix, tileY, iz, MAT_ROOF_TILE_A);
          if (isFluteRidge) setArchetypeVox(arch, ix, tileY + 1, iz, MAT_ROOF_TILE_B);
        }
        setArchetypeVox(arch, ix, tileY - 1, iz, MAT_ROOF_TILE_A);
        setArchetypeVox(arch, ix, tileY - 2, iz, MAT_CONCRETE);
      }
      if (iz >= rz0 && iz <= rz1 && tileY > yRoofBase + 2) {
        fillArchetypeBox(arch, rx0, yRoofBase + 1, iz, rx0 + 2, tileY - 1, iz, MAT_WALL_A);
        fillArchetypeBox(arch, rx1 - 2, yRoofBase + 1, iz, rx1, tileY - 1, iz, MAT_WALL_A);
      }
    }
  } else {
    fillArchetypeBox(arch, rx0 + 1, yRoofBase + 1, rz0 + 1, rx1 - 1, yRoofBase + 2, rz1 - 1, MAT_ROOF_FLAT);
    const parapetH = Math.min(ny - 2, yRoofBase + (isApartment ? 9 : 12));
    const chPad = isChamferCorner ? 16 : 0;
    for (let iy = yRoofBase + 1; iy <= parapetH; iy++) {
      const inCrenel = !isApartment && iy >= parapetH - 3;
      const isCoping = iy >= parapetH - 1;
      for (let ix = rx0; ix <= rx1; ix++) {
        const centerPediment = Math.abs(ix - midX) <= 16;
        if (!inCrenel || centerPediment || (((ix / 7) | 0) & 1) === 0) {
          const pMat = isModernGlass && isCoping ? MAT_GLASS_COOL : (isCoping ? MAT_STONE_TRIM : MAT_QUOIN_PIER);
          fillArchetypeBox(arch, ix, iy, rz0, ix, iy, rz0 + 2, pMat);
          if (ix >= rx0 + chPad && ix <= rx1 - chPad) {
            fillArchetypeBox(arch, ix, iy, rz1 - 2, ix, iy, rz1, pMat);
          }
        }
      }
      for (let iz = rz0; iz <= rz1 - chPad; iz++) {
        if (!inCrenel || (((iz / 7) | 0) & 1) === 0) {
          const pMat = isCoping ? MAT_STONE_TRIM : MAT_QUOIN_PIER;
          fillArchetypeBox(arch, rx0, iy, iz, rx0 + 2, iy, iz, pMat);
          fillArchetypeBox(arch, rx1 - 2, iy, iz, rx1, iy, iz, pMat);
        }
      }
    }

    if (isArtDecoBank) {
      // Art-Deco Tiered Crown + Twin Miniature Limestone & Gold Spires!
      const crY1 = Math.min(ny - 2, yRoofBase + 22);
      const cw = Math.min(28, rSpanX >> 2);
      const cd = Math.min(22, rSpanZ >> 2);
      fillArchetypeBox(arch, midX - cw, yRoofBase + 3, midZ - cd, midX + cw, Math.min(crY1, yRoofBase + 13), midZ + cd, MAT_STONE_TRIM);
      fillArchetypeBox(arch, midX - (cw >> 1), yRoofBase + 12, midZ - (cd >> 1), midX + (cw >> 1), Math.min(crY1, yRoofBase + 18), midZ + (cd >> 1), MAT_QUOIN_PIER);
      for (const sx of [midX - 10, midX + 10]) {
        fillArchetypeBox(arch, sx - 2, yRoofBase + 14, midZ - 2, sx + 2, Math.min(ny - 2, yRoofBase + 22), midZ + 2, MAT_GOLD_VAULT);
        fillArchetypeBox(arch, sx, yRoofBase + 18, midZ, sx, Math.min(ny - 2, yRoofBase + 28), midZ, MAT_GOLD_VAULT);
      }
    } else if (isSetbackGlass) {
      // Modern Office Tower Rooftop: Dual HVAC Chiller Bank + Rooftop Helipad Pad!
      const hvY1 = Math.min(ny - 3, yRoofBase + 14);
      fillArchetypeBox(arch, rx0 + 8, yRoofBase + 3, rz0 + 8, rx0 + 28, hvY1, rz0 + 24, MAT_AC_METAL);
      fillArchetypeBox(arch, rx0 + 10, hvY1, rz0 + 10, rx0 + 26, hvY1, rz0 + 22, MAT_DARK_FRAME);
      // Helipad deck with crisp white 'H' stencil
      const hpR = Math.min(18, Math.min(rSpanX, rSpanZ) >> 2);
      for (let dz = -hpR; dz <= hpR; dz++) {
        for (let dx = -hpR; dx <= hpR; dx++) {
          const d2 = dx * dx + dz * dz;
          if (d2 <= hpR * hpR) {
            const ring = d2 >= (hpR - 2) * (hpR - 2);
            setArchetypeVox(arch, midX + dx, yRoofBase + 3, midZ + dz, ring ? MAT_GOLD_VAULT : MAT_CONCRETE);
          }
        }
      }
      fillArchetypeBox(arch, midX - 6, yRoofBase + 4, midZ - 7, midX - 4, yRoofBase + 4, midZ + 7, MAT_AWNING_CREAM);
      fillArchetypeBox(arch, midX + 4, yRoofBase + 4, midZ - 7, midX + 6, yRoofBase + 4, midZ + 7, MAT_AWNING_CREAM);
      fillArchetypeBox(arch, midX - 4, yRoofBase + 4, midZ - 1, midX + 4, yRoofBase + 4, midZ + 1, MAT_AWNING_CREAM);
    } else {
      // Stairwell Bulkhead Penthouse + Cylindrical Stainless-Steel Water Tank
      const phY1 = Math.min(ny - 3, yRoofBase + 20);
      const phX0 = rx0 + 14, phX1 = Math.min(midX - 4, rx0 + 44);
      const phZ0 = rz0 + 12, phZ1 = Math.min(midZ + 8, rz0 + 38);
      if (phX1 > phX0 + 12 && phZ1 > phZ0 + 12 && phY1 > yRoofBase + 6) {
        fillArchetypeBox(arch, phX0, yRoofBase + 3, phZ0, phX1, phY1 - 2, phZ0 + 1, MAT_WALL_B);
        fillArchetypeBox(arch, phX0, yRoofBase + 3, phZ1 - 1, phX1, phY1 - 2, phZ1, MAT_WALL_B);
        fillArchetypeBox(arch, phX0, yRoofBase + 3, phZ0, phX0 + 1, phY1 - 2, phZ1, MAT_WALL_B);
        fillArchetypeBox(arch, phX1 - 1, yRoofBase + 3, phZ0, phX1, phY1 - 2, phZ1, MAT_WALL_B);
        fillArchetypeBox(arch, phX0 - 1, phY1 - 1, phZ0 - 1, phX1 + 1, phY1, phZ1 + 1, MAT_STONE_TRIM);
        // Stairwell penthouse iron access door
        fillArchetypeBox(arch, phX0 + 6, yRoofBase + 3, phZ1, phX0 + 12, Math.min(phY1 - 4, yRoofBase + 13), phZ1, MAT_DARK_FRAME);
      }

      if (isChamferCorner) {
        // Rooftop Timber Pergola Terrace + Lush Foliage on Chamfered Corner Commercial Buildings!
        const pgX0 = midX - 2, pgX1 = Math.min(rx1 - 18, midX + 36);
        const pgZ0 = midZ - 14, pgZ1 = Math.min(rz1 - 18, midZ + 22);
        const pgY = Math.min(ny - 4, yRoofBase + 16);
        if (pgX1 > pgX0 + 14 && pgZ1 > pgZ0 + 12) {
          for (const [px, pz] of [[pgX0, pgZ0], [pgX1, pgZ0], [pgX0, pgZ1], [pgX1, pgZ1]]) {
            fillArchetypeBox(arch, px, yRoofBase + 3, pz, px + 1, pgY, pz + 1, MAT_PLANTER_BOX);
          }
          for (let ix = pgX0; ix <= pgX1; ix += 5) {
            fillArchetypeBox(arch, ix, pgY, pgZ0, ix + 1, pgY + 1, pgZ1, MAT_PLANTER_BOX);
          }
          fillArchetypeBox(arch, pgX0, pgY, pgZ0, pgX1, pgY + 1, pgZ0 + 1, MAT_PLANTER_BOX);
          fillArchetypeBox(arch, pgX0, pgY, pgZ1 - 1, pgX1, pgY + 1, pgZ1, MAT_PLANTER_BOX);
          // Trailing greenery & planters under pergola
          fillArchetypeBox(arch, pgX0 + 2, yRoofBase + 3, pgZ1 - 4, pgX1 - 2, yRoofBase + 6, pgZ1 - 1, MAT_PLANTER_BOX);
          fillArchetypeBox(arch, pgX0 + 3, yRoofBase + 7, pgZ1 - 4, pgX1 - 3, yRoofBase + 10, pgZ1 - 1, MAT_FOLIAGE);
          fillArchetypeBox(arch, pgX0 + 4, pgY + 2, pgZ0 + 2, pgX1 - 4, pgY + 3, pgZ0 + 10, MAT_FOLIAGE);
        }
      } else {
        // Cylindrical Stainless-Steel Water Tank on 4-leg steel tripod frame
        const tkCX = Math.min(rx1 - 20, midX + 24);
        const tkCZ = Math.max(rz0 + 20, midZ - 10);
        const tkY1 = Math.min(ny - 2, yRoofBase + 22);
        const tkR = 8;
        if (tkY1 > yRoofBase + 8) {
          for (const [lx, lz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
            fillArchetypeBox(arch, tkCX + lx, yRoofBase + 3, tkCZ + lz, tkCX + lx + 1, yRoofBase + 7, tkCZ + lz + 1, MAT_DARK_FRAME);
          }
          for (let iy = yRoofBase + 8; iy <= tkY1; iy++) {
            const isBand = (iy === yRoofBase + 12) || (iy === tkY1 - 3);
            for (let dz = -tkR; dz <= tkR; dz++) {
              for (let dx = -tkR; dx <= tkR; dx++) {
                if (dx * dx + dz * dz <= tkR * tkR) {
                  setArchetypeVox(arch, tkCX + dx, iy, tkCZ + dz, iy >= tkY1 - 1 ? MAT_STONE_TRIM : (isBand ? MAT_DARK_FRAME : MAT_AC_METAL));
                }
              }
            }
          }
        }
        // East Asian Rooftop TV Antenna Mast
        if (isApartment) {
          const antX = rx1 - 14, antZ = rz0 + 14;
          const antTop = Math.min(ny - 2, yRoofBase + 24);
          fillArchetypeBox(arch, antX, yRoofBase + 3, antZ, antX, antTop, antZ, MAT_DARK_FRAME);
          fillArchetypeBox(arch, antX - 5, antTop - 3, antZ, antX + 5, antTop - 3, antZ, MAT_DARK_FRAME);
          fillArchetypeBox(arch, antX - 3, antTop - 6, antZ, antX + 3, antTop - 6, antZ, MAT_DARK_FRAME);
        }
      }
    }
  }

  // Greedy-mesh all allocated bricks in the archetype & bake compact shared static BufferGeometry!
  let totalQuads = 0;
  for (let by = 0; by < byCount; by++) {
    const yOff = by * arch.bStrideY;
    for (let bz = 0; bz < bzCount; bz++) {
      const zOff = yOff + bz * bxCount;
      for (let bx = 0; bx < bxCount; bx++) {
        const br = arch.bricks[zOff + bx];
        if (!br || br.solidCount === 0) continue;
        meshSingleBrick16(arch, bx, by, bz, br);
        const qArr = br.quads;
        const qLen = br.quadCount * 8;
        const baseVoxX = arch.voxOffX + (bx << 4);
        const baseVoxY = arch.voxOffY + (by << 4);
        const baseVoxZ = arch.voxOffZ + (bz << 4);
        for (let p = 0; p < qLen; p += 8) {
          if (totalQuads >= MAX_BUILDING_QUADS) break;
          emitPackedBrickQuad(totalQuads, baseVoxX, baseVoxY, baseVoxZ, qArr[p], qArr[p + 1], qArr[p + 2], qArr[p + 3], qArr[p + 4], qArr[p + 5], qArr[p + 6], qArr[p + 7], palette);
          totalQuads += 1;
        }
      }
    }
  }

  const floatCount = totalQuads * 12;
  const vertCount = totalQuads * 4;
  const idxArr = vertCount > 65535 ? new Uint32Array(totalQuads * 6) : new Uint16Array(totalQuads * 6);
  for (let q = 0; q < totalQuads; q++) {
    const v = q * 4, i = q * 6;
    idxArr[i] = v; idxArr[i + 1] = v + 1; idxArr[i + 2] = v + 2;
    idxArr[i + 3] = v; idxArr[i + 4] = v + 2; idxArr[i + 5] = v + 3;
  }

  const staticGeo = new THREE.BufferGeometry();
  staticGeo.setAttribute('position', new THREE.BufferAttribute(_scratchPos.slice(0, floatCount), 3));
  staticGeo.setAttribute('normal', new THREE.BufferAttribute(_scratchNorm.slice(0, floatCount), 3));
  staticGeo.setAttribute('color', new THREE.BufferAttribute(_scratchCol.slice(0, floatCount), 3));
  staticGeo.setAttribute('aPbr', new THREE.BufferAttribute(_scratchPbr.slice(0, floatCount), 3));
  staticGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));
  staticGeo.computeBoundingSphere();
  staticGeo.userData.sharedGeo = true;
  staticGeo.userData.quadCount = totalQuads;

  arch.staticGeo = staticGeo;
  arch.initialCount = Math.max(1, arch.initialCount);
  arch.initialGroundSupport = Math.max(1, arch.initialGroundSupport);
  arch.archType = archType;
  arch.isPitchedRoof = isPitchedRoof;
  arch.roofDeckLocalYM = 0.02 + (yRoofBase + 3) * cellM;
  arch.roofInnerBoundsM = {
    minX: (topBounds.bx0 + 5 - centerVoxX) * cellM,
    maxX: (topBounds.bx1 - 5 - centerVoxX) * cellM,
    minZ: (topBounds.bz0 + 5 - centerVoxZ) * cellM,
    maxZ: (topBounds.bz1 - 5 - centerVoxZ) * cellM,
  };
  _staticArchetypeCache.set(cacheKey, arch);
  return arch;
}

/**
 * Builds a Frame-0 100% ~3.4cm Micro-Voxel Building Entry for `EnterableBuildingManager3D` (`ep01_dragon_king`),
 * completely replacing the old non-voxel smooth box/GLB building facade!
 */
export function buildFrame0VoxelBuildingEntry(rawSpec) {
  const arch = getOrBakeStaticVoxelBuildingArchetype(rawSpec);
  const x0 = rawSpec.x || 0;
  const y0 = rawSpec.y || 96;
  const wPx = rawSpec.w || 210;
  const dPx = rawSpec.d || 168;
  const cxPx = x0 + wPx * 0.5;
  const cyPx = y0 + dPx * 0.5;

  const baseRootX = to3D(cxPx);
  const baseRootZ = to3D(cyPx);
  // Sit squarely on top of the raised +0.21m voxel sidewalk/lot platform (`0.19m` slight 2cm embed so zero seam!)
  const elevPx = getActiveVoxelGroundElevationPxAt(cxPx, cyPx);
  const baseRootY = elevPx !== null ? (0.105 + elevPx / PX_PER_UNIT - 0.015) : 0.19;

  const root = new THREE.Group();
  root.name = `Frame0MicroVoxelBuilding_${rawSpec.id || 'lot'}`;
  root.position.set(baseRootX, baseRootY, baseRootZ);

  const staticVoxelMesh = new THREE.Mesh(arch.staticGeo, getSharedBuildingMicroVoxelMaterial());
  staticVoxelMesh.position.y = 0.02;
  staticVoxelMesh.scale.setScalar(arch.cellM);
  staticVoxelMesh.castShadow = true;
  staticVoxelMesh.receiveShadow = true;
  root.add(staticVoxelMesh);

  const rearShadowPx = Math.round((arch.totalHM + 1.1) * 32);

  return {
    spec: rawSpec,
    archetype: arch,
    bwM: arch.bwM,
    bdM: arch.bdM,
    baseRootX,
    baseRootY,
    baseRootZ,
    root,
    staticVoxelMesh,
    damagedSnapshotMesh: null,
    lowerBase: staticVoxelMesh,
    southFrontWall: null,
    upperCutaway: null,
    interiorDetailGroup: null,
    rubbleGroup: null,
    isCutawayActive: false,
    isVoxelized: false,
    isCollapsed: false,
    occluderRect: {
      minX: x0 - 20,
      maxX: x0 + wPx + 20,
      minY: y0 - rearShadowPx,
      maxY: y0 + dPx - 18,
    },
    doorTrigger: null,
  };
}

export class VoxelBuildingFracture3D {
  constructor(parentGroup, lootSystem = null) {
    this.parentGroup = parentGroup;
    this.lootSystem = lootSystem;
    this.root = new THREE.Group();
    this.root.name = 'UltraFine3cmMicroVoxelEngine3D';
    if (parentGroup) parentGroup.add(this.root);

    this._dummy = new THREE.Object3D();
    this._dirtyVolumes = new Set();
    this._greedyVoxelMat = getSharedBuildingMicroVoxelMaterial();

    this._unitVoxelGeo = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    this._unitVoxelGeo.userData.sharedGeo = true;

    this._brickMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.62,
      metalness: 0.18,
      envMapIntensity: 0.55,
    });
    this._brickMat.userData.sharedPixelMat = true;

    this._dustMat = new THREE.MeshLambertMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this._dustMat.userData.sharedPixelMat = true;

    // 1. Pool of 12 Greedy-Meshed Active Carving 3.4cm Micro-Voxel Building Meshes
    this._meshPool = [];
    for (let i = 0; i < MAX_ACTIVE_VOXEL_BUILDINGS; i++) {
      const geo = createPreallocatedQuadGeometry(MAX_BUILDING_QUADS);
      const mesh = new THREE.Mesh(geo, this._greedyVoxelMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.root.add(mesh);
      this._meshPool.push({ mesh, geo, inUse: false, ownerUid: null });
    }

    // 2. Pool of 8 Greedy-Meshed Falling Detached Architectural Overhang Clusters
    this._clusterPool = [];
    for (let i = 0; i < MAX_FALLING_CLUSTERS; i++) {
      const pivot = new THREE.Group();
      pivot.visible = false;
      const geo = createPreallocatedQuadGeometry(MAX_CLUSTER_QUADS);
      const mesh = new THREE.Mesh(geo, this._greedyVoxelMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      pivot.add(mesh);
      this.root.add(pivot);
      this._clusterPool.push({
        active: false,
        pivot,
        mesh,
        geo,
        sampleVoxels: [],
        cellM: 0.035,
        xM: 0,
        yM: 0,
        zM: 0,
        floorYM: 0.08,
        vxM: 0,
        vyM: 0,
        vzM: 0,
        nx: 1,
        nz: 0,
        tiltAngle: 0,
        tiltOmega: 0,
        spinY: 0,
        groanDelay: 0,
        onImpact: null,
      });
    }

    // 3. Global 1-Draw-Call Ultra-Fine 3.5~6.0cm Dynamic Micro-Voxel Particle Pool (2,000 particles)
    this.dynamicBrickMesh = new THREE.InstancedMesh(this._unitVoxelGeo, this._brickMat, MAX_DYNAMIC_BRICKS);
    this.dynamicBrickMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dynamicBrickMesh.castShadow = false;
    this.dynamicBrickMesh.receiveShadow = true;
    this.dynamicBrickMesh.frustumCulled = false;
    this.dynamicBrickMesh.count = 0;
    this.dynamicBrickMesh.visible = false;
    for (let k = 0; k < MAX_DYNAMIC_BRICKS; k++) {
      this.dynamicBrickMesh.setColorAt(k, _colorConcrete);
    }
    this.root.add(this.dynamicBrickMesh);
    this.dynamicBricks = [];
    this._brickRingCursor = 0;

    // 4. Global 1-Draw-Call Volumetric 3D Voxel Dust Plume Pool
    this.voxelDustMesh = new THREE.InstancedMesh(this._unitVoxelGeo, this._dustMat, MAX_VOXEL_DUST);
    this.voxelDustMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.voxelDustMesh.castShadow = false;
    this.voxelDustMesh.receiveShadow = false;
    this.voxelDustMesh.frustumCulled = false;
    this.voxelDustMesh.userData.skipNormalPass = true;
    this.voxelDustMesh.count = 0;
    this.voxelDustMesh.visible = false;
    for (let k = 0; k < MAX_VOXEL_DUST; k++) {
      this.voxelDustMesh.setColorAt(k, _colorDustLight);
    }
    this.root.add(this.voxelDustMesh);
    this.dustPuffs = [];
    this._dustRingCursor = 0;

    this.volumes = new Map();
  }

  get fallingClusters() {
    return this._clusterPool.filter((c) => c.active);
  }

  clear() {
    for (const vol of this.volumes.values()) {
      this._disposeDamagedSnapshot(vol.target?.entry);
      this._releaseVolumeMesh(vol);
    }
    this.volumes.clear();
    this._dirtyVolumes.clear();
    this.dynamicBricks.length = 0;
    this.dynamicBrickMesh.count = 0;
    this.dynamicBrickMesh.visible = false;
    this.dustPuffs.length = 0;
    this.voxelDustMesh.count = 0;
    this.voxelDustMesh.visible = false;
    for (const cl of this._clusterPool) {
      cl.active = false;
      cl.pivot.visible = false;
      cl.geo.setDrawRange(0, 0);
      cl.sampleVoxels.length = 0;
    }
  }

  _disposeDamagedSnapshot(entry) {
    if (entry?.damagedSnapshotMesh) {
      if (entry.damagedSnapshotMesh.parent) entry.damagedSnapshotMesh.parent.remove(entry.damagedSnapshotMesh);
      entry.damagedSnapshotMesh.geometry?.dispose?.();
      entry.damagedSnapshotMesh = null;
    }
  }

  releaseTargetVolume(target) {
    if (!target) return;
    if (target.entry) {
      target.entry.isVoxelized = false;
      this._disposeDamagedSnapshot(target.entry);
    }
    const vol = this.volumes.get(target.uid);
    if (vol) {
      this._dirtyVolumes.delete(vol);
      this._releaseVolumeMesh(vol);
      this.volumes.delete(target.uid);
    }
  }

  /**
   * Preserves a partially carved building's exact damaged voxel geometry if its dynamic pool slot is recycled!
   */
  _snapshotEvictedDamagedVolume(vol) {
    const entry = vol?.target?.entry;
    const slot = vol?.meshSlot;
    if (!entry || vol.target?.isCollapsed || !slot || vol.quadCount <= 0) {
      this._restoreStaticEntryVisibility(vol?.target);
      return;
    }

    this._disposeDamagedSnapshot(entry);
    const floatCount = vol.quadCount * 12;
    const vertCount = vol.quadCount * 4;
    const snapGeo = new THREE.BufferGeometry();
    snapGeo.setAttribute('position', new THREE.BufferAttribute(slot.geo.attributes.position.array.slice(0, floatCount), 3));
    snapGeo.setAttribute('normal', new THREE.BufferAttribute(slot.geo.attributes.normal.array.slice(0, floatCount), 3));
    snapGeo.setAttribute('color', new THREE.BufferAttribute(slot.geo.attributes.color.array.slice(0, floatCount), 3));
    if (slot.geo.attributes.aPbr) snapGeo.setAttribute('aPbr', new THREE.BufferAttribute(slot.geo.attributes.aPbr.array.slice(0, floatCount), 3));
    const idxArr = vertCount > 65535 ? new Uint32Array(vol.quadCount * 6) : new Uint16Array(vol.quadCount * 6);
    for (let q = 0; q < vol.quadCount; q++) {
      const v = q * 4, i = q * 6;
      idxArr[i] = v; idxArr[i + 1] = v + 1; idxArr[i + 2] = v + 2;
      idxArr[i + 3] = v; idxArr[i + 4] = v + 2; idxArr[i + 5] = v + 3;
    }
    snapGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));
    snapGeo.computeBoundingSphere();

    const snapMesh = new THREE.Mesh(snapGeo, this._greedyVoxelMat);
    snapMesh.position.y = 0.02;
    snapMesh.scale.setScalar(vol.cellM);
    snapMesh.rotation.set(vol.leanAngleX, 0, vol.leanAngleZ);
    snapMesh.castShadow = true;
    snapMesh.receiveShadow = true;
    entry.root.add(snapMesh);
    entry.damagedSnapshotMesh = snapMesh;
    entry.isVoxelized = false;
    if (entry.staticVoxelMesh) entry.staticVoxelMesh.visible = false;
  }

  _acquireVolumeMesh(ownerUid) {
    let slot = this._meshPool.find((s) => !s.inUse);
    if (!slot) {
      const oldestKey = this.volumes.keys().next().value;
      if (oldestKey) {
        const oldVol = this.volumes.get(oldestKey);
        if (oldVol) {
          this._snapshotEvictedDamagedVolume(oldVol);
          this._releaseVolumeMesh(oldVol);
        }
        this.volumes.delete(oldestKey);
      }
      slot = this._meshPool.find((s) => !s.inUse) || this._meshPool[0];
    }
    slot.inUse = true;
    slot.ownerUid = ownerUid;
    slot.mesh.visible = true;
    slot.mesh.scale.setScalar(1);
    return slot;
  }

  _releaseVolumeMesh(vol) {
    if (vol?.meshSlot) {
      vol.meshSlot.inUse = false;
      vol.meshSlot.ownerUid = null;
      vol.meshSlot.mesh.visible = false;
      vol.meshSlot.geo.setDrawRange(0, 0);
      vol.meshSlot = null;
    }
  }

  _restoreStaticEntryVisibility(target) {
    const entry = target?.entry;
    if (entry) entry.isVoxelized = false;
    if (!entry || target.isCollapsed) return;
    this._disposeDamagedSnapshot(entry);
    if (entry.staticVoxelMesh) {
      entry.staticVoxelMesh.visible = true;
      return;
    }
    if (entry.lowerBase) entry.lowerBase.visible = true;
    if (entry.southFrontWall) entry.southFrontWall.visible = true;
    if (entry.upperCutaway) entry.upperCutaway.visible = !entry.isCutawayActive;
  }

  _readPaletteColor(rgbTable, matId, outColor, shade = 1.0) {
    const base = matId * 3;
    outColor.setRGB(
      clamp(rgbTable[base] * shade, 0, 1),
      clamp(rgbTable[base + 1] * shade, 0, 1),
      clamp(rgbTable[base + 2] * shade, 0, 1)
    );
    return outColor;
  }

  _markBrickAndBorderDirty(vol, ix, iy, iz) {
    const { bxCount, byCount, bzCount, bricks } = vol;
    const bStrideY = bxCount * bzCount;
    const bx = ix >> 4, by = iy >> 4, bz = iz >> 4;
    const bIdx = bx + bxCount * bz + bStrideY * by;
    if (bricks[bIdx]) bricks[bIdx].dirty = true;

    const lx = ix & 15, ly = iy & 15, lz = iz & 15;
    if (lx === 0 && bx > 0 && bricks[bIdx - 1]) bricks[bIdx - 1].dirty = true;
    else if (lx === 15 && bx + 1 < bxCount && bricks[bIdx + 1]) bricks[bIdx + 1].dirty = true;
    if (lz === 0 && bz > 0 && bricks[bIdx - bxCount]) bricks[bIdx - bxCount].dirty = true;
    else if (lz === 15 && bz + 1 < bzCount && bricks[bIdx + bxCount]) bricks[bIdx + bxCount].dirty = true;
    if (ly === 0 && by > 0 && bricks[bIdx - bStrideY]) bricks[bIdx - bStrideY].dirty = true;
    else if (ly === 15 && by + 1 < byCount && bricks[bIdx + bStrideY]) bricks[bIdx + bStrideY].dirty = true;
  }

  _setVox(vol, ix, iy, iz, mat, markNeighbors = false) {
    if (ix < 0 || ix >= vol.nx || iy < 0 || iy >= vol.ny || iz < 0 || iz >= vol.nz) return;
    const bx = ix >> 4, by = iy >> 4, bz = iz >> 4;
    const bIdx = bx + vol.bxCount * bz + vol.bStrideY * by;
    let brick = vol.bricks[bIdx];
    if (!brick) {
      if (mat === MAT_AIR) return;
      brick = { cells: new Uint8Array(BRICK_VOL), solidCount: 0, dirty: true, quads: null, quadCount: 0 };
      vol.bricks[bIdx] = brick;
      vol.allocatedBrickCount += 1;
    }
    const cIdx = (ix & 15) | ((iz & 15) << 4) | ((iy & 15) << 8);
    const prev = brick.cells[cIdx];
    if (prev === mat) return;
    brick.cells[cIdx] = mat;
    brick.dirty = true;

    const mIdx = (ix >> 2) + vol.mNx * (iz >> 2) + vol.mStrideY * (iy >> 2);
    if (prev === MAT_AIR) {
      brick.solidCount += 1;
      vol.remainingCount += 1;
      vol.macroCount[mIdx] += 1;
      if (iy <= 6) vol.remainingGroundSupport += 1;
    } else if (mat === MAT_AIR) {
      brick.solidCount -= 1;
      vol.remainingCount -= 1;
      if (vol.macroCount[mIdx] > 0) vol.macroCount[mIdx] -= 1;
      if (iy <= 6 && vol.remainingGroundSupport > 0) vol.remainingGroundSupport -= 1;
    }

    if (markNeighbors) {
      this._markBrickAndBorderDirty(vol, ix, iy, iz);
    }
  }

  _getVox(vol, ix, iy, iz) {
    if (ix < 0 || ix >= vol.nx || iy < 0 || iy >= vol.ny || iz < 0 || iz >= vol.nz) return MAT_AIR;
    const brick = vol.bricks[(ix >> 4) + vol.bxCount * (iz >> 4) + vol.bStrideY * (iy >> 4)];
    if (!brick) return MAT_AIR;
    return brick.cells[(ix & 15) | ((iz & 15) << 4) | ((iy & 15) << 8)];
  }

  /**
   * Clones the pre-baked Frame-0 ~3.4cm Sparse-Brickmap Archetype in < 0.25ms on first hit!
   * Bit-for-bit identical to the standing Frame-0 voxel mesh -> ZERO visual pop!
   */
  ensureVoxelized(target) {
    if (!target || target.kind !== 'building' || target.isCollapsed) return null;
    const existing = this.volumes.get(target.uid);
    if (existing) return existing;

    const entry = target.entry;
    const spec = entry?.spec || { w: target.w, d: target.d, floors: target.floors, sign: target.title };
    const arch = entry?.archetype || getOrBakeStaticVoxelBuildingArchetype(spec);

    const baseXM = entry?.baseRootX ?? to3D(target.cx);
    const baseYM = entry ? entry.root.position.y : 0.19;
    const baseZM = entry?.baseRootZ ?? to3D(target.cy);

    // Deep-clone only non-null sparse 16^3 bricks & already-baked 7-byte quad buffers (< 0.25ms!)
    const clonedBricks = new Array(arch.bricks.length).fill(null);
    for (let i = 0; i < arch.bricks.length; i++) {
      const srcBr = arch.bricks[i];
      if (!srcBr) continue;
      clonedBricks[i] = {
        cells: new Uint8Array(srcBr.cells),
        solidCount: srcBr.solidCount,
        dirty: false,
        quads: srcBr.quads ? new Uint8Array(srcBr.quads) : null,
        quadCount: srcBr.quadCount,
      };
    }

    const meshSlot = this._acquireVolumeMesh(target.uid);
    meshSlot.mesh.scale.setScalar(arch.cellM);

    const seed = (((target.cx | 0) * 31 + (target.cy | 0) * 17) ^ arch.seed) | 0;
    const vol = {
      uid: target.uid,
      target,
      nx: arch.nx,
      ny: arch.ny,
      nz: arch.nz,
      bxCount: arch.bxCount,
      byCount: arch.byCount,
      bzCount: arch.bzCount,
      bStrideY: arch.bStrideY,
      mNx: arch.mNx,
      mNy: arch.mNy,
      mNz: arch.mNz,
      mStrideY: arch.mStrideY,
      x0: arch.x0,
      x1: arch.x1,
      z0: arch.z0,
      z1: arch.z1,
      cellM: arch.cellM,
      baseXM,
      baseYM,
      baseZM,
      voxOffX: arch.voxOffX,
      voxOffY: arch.voxOffY,
      voxOffZ: arch.voxOffZ,
      originXM: baseXM - arch.centerVoxX * arch.cellM + arch.cellM * 0.5,
      originYM: baseYM + 0.02 + arch.cellM * 0.5,
      originZM: baseZM - arch.centerVoxZ * arch.cellM + arch.cellM * 0.5,
      bricks: clonedBricks,
      allocatedBrickCount: arch.allocatedBrickCount,
      macroCount: new Uint8Array(arch.macroCount),
      palette: arch.palette,
      seed,
      meshSlot,
      initialCount: arch.initialCount,
      remainingCount: arch.initialCount,
      initialGroundSupport: arch.initialGroundSupport,
      remainingGroundSupport: arch.initialGroundSupport,
      quadCount: 0,
      leanAngleX: 0,
      leanAngleZ: 0,
      targetLeanX: 0,
      targetLeanZ: 0,
      shakeTimer: 0,
      _bfsCooldown: 0,
      _bfsPending: false,
      _bfsDirX: 0,
      _bfsDirZ: 0,
      _bfsOnImpact: null,
      _needsRemesh: false,
    };

    if (entry) {
      entry.isVoxelized = true;
      this._disposeDamagedSnapshot(entry);
      if (entry.staticVoxelMesh) entry.staticVoxelMesh.visible = false;
      if (entry.lowerBase) entry.lowerBase.visible = false;
      if (entry.southFrontWall) entry.southFrontWall.visible = false;
      if (entry.upperCutaway) entry.upperCutaway.visible = false;
    }

    this.volumes.set(target.uid, vol);
    this._rebuildDirtyBricksAndUpload(vol);
    return vol;
  }

  _voxelWorldPos(vol, ix, iy, iz, out) {
    out.x = vol.originXM + ix * vol.cellM;
    out.y = vol.originYM + iy * vol.cellM;
    out.z = vol.originZM + iz * vol.cellM;
    return out;
  }

  _rebuildDirtyBricksAndUpload(vol) {
    const slot = vol.meshSlot;
    if (!slot) return;

    const { bxCount, byCount, bzCount, bStrideY, bricks, palette, voxOffX, voxOffY, voxOffZ } = vol;

    for (let by = 0; by < byCount; by++) {
      const yOff = by * bStrideY;
      for (let bz = 0; bz < bzCount; bz++) {
        const zOff = yOff + bz * bxCount;
        for (let bx = 0; bx < bxCount; bx++) {
          const br = bricks[zOff + bx];
          if (br && br.dirty) {
            meshSingleBrick16(vol, bx, by, bz, br);
          }
        }
      }
    }

    let totalQuads = 0;
    outerAssemble: for (let by = 0; by < byCount; by++) {
      const baseVoxY = voxOffY + (by << 4);
      const yOff = by * bStrideY;
      for (let bz = 0; bz < bzCount; bz++) {
        const baseVoxZ = voxOffZ + (bz << 4);
        const zOff = yOff + bz * bxCount;
        for (let bx = 0; bx < bxCount; bx++) {
          const br = bricks[zOff + bx];
          if (!br || br.quadCount === 0) continue;
          const baseVoxX = voxOffX + (bx << 4);
          const qArr = br.quads;
          const qLen = br.quadCount * 8;
          for (let p = 0; p < qLen; p += 8) {
            if (totalQuads >= MAX_BUILDING_QUADS) break outerAssemble;
            emitPackedBrickQuad(totalQuads, baseVoxX, baseVoxY, baseVoxZ, qArr[p], qArr[p + 1], qArr[p + 2], qArr[p + 3], qArr[p + 4], qArr[p + 5], qArr[p + 6], qArr[p + 7], palette);
            totalQuads += 1;
          }
        }
      }
    }

    vol.quadCount = totalQuads;
    slot.mesh.scale.setScalar(vol.cellM);
    slot.mesh.position.set(vol.baseXM, vol.baseYM + 0.02, vol.baseZM);
    slot.mesh.rotation.set(vol.leanAngleX, 0, vol.leanAngleZ);
    uploadQuadScratchToGeometry(slot.geo, totalQuads);
    slot.mesh.visible = totalQuads > 0;
  }

  spawnDynamicVoxelBrick({
    xM,
    yM,
    zM,
    floorYM = 0.08,
    vxM = 0,
    vyM = 3.2,
    vzM = 0,
    sizeM = 0.044,
    color = _colorConcrete,
    isGlass = false,
    isGold = false,
    settleLife = null,
  }) {
    if (!Number.isFinite(xM) || !Number.isFinite(yM) || !Number.isFinite(zM)) return;
    const safeSize = clamp(sizeM || 0.044, 0.026, 0.095);
    const brick = {
      xM,
      yM: Math.max(floorYM + safeSize * 0.48, yM),
      zM,
      floorYM,
      vxM: Number.isFinite(vxM) ? vxM : 0,
      vyM: Number.isFinite(vyM) ? vyM : 2.8,
      vzM: Number.isFinite(vzM) ? vzM : 0,
      rotX: Math.random() * 6.28,
      rotY: Math.random() * 6.28,
      rotZ: Math.random() * 6.28,
      vRotX: (Math.random() - 0.5) * (isGlass ? 22 : 14),
      vRotY: (Math.random() - 0.5) * (isGlass ? 22 : 14),
      vRotZ: (Math.random() - 0.5) * 13,
      sizeM: safeSize,
      restitution: isGlass ? 0.42 : (isGold ? 0.48 : 0.34),
      bounces: 0,
      settled: false,
      life: settleLife ?? (isGlass ? (1.35 + Math.random() * 0.85) : (3.0 + Math.random() * 2.0)),
      r: color.r,
      g: color.g,
      b: color.b,
    };

    if (this.dynamicBricks.length >= MAX_DYNAMIC_BRICKS) {
      this._brickRingCursor = (this._brickRingCursor + 1) % MAX_DYNAMIC_BRICKS;
      this.dynamicBricks[this._brickRingCursor] = brick;
    } else {
      this.dynamicBricks.push(brick);
    }
  }

  spawnVoxelDustCloud({ xM, yM, zM, count = 8, spreadM = 0.9, golden = false, scaleMult = 1.0 }) {
    if (!Number.isFinite(xM) || !Number.isFinite(yM) || !Number.isFinite(zM)) return;
    const n = Math.min(20, count);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.7 + Math.random() * 2.5) * scaleMult;
      const col = golden && (i % 3 === 0)
        ? _colorDustGold
        : ((i & 1) === 0 ? _colorDustLight : _colorDustWarm);
      const puff = {
        xM: xM + (Math.random() - 0.5) * spreadM,
        yM: Math.max(0.10, yM + (Math.random() - 0.3) * spreadM * 0.7),
        zM: zM + (Math.random() - 0.5) * spreadM,
        vxM: Math.cos(a) * spd,
        vyM: (0.9 + Math.random() * 1.8) * scaleMult,
        vzM: Math.sin(a) * spd,
        rotX: Math.random() * 6.28,
        rotY: Math.random() * 6.28,
        vRot: (Math.random() - 0.5) * 3.0,
        baseSizeM: (0.22 + Math.random() * 0.28) * scaleMult,
        age: 0,
        maxAge: 0.46 + Math.random() * 0.40,
        r: col.r,
        g: col.g,
        b: col.b,
      };
      if (this.dustPuffs.length >= MAX_VOXEL_DUST) {
        this._dustRingCursor = (this._dustRingCursor + 1) % MAX_VOXEL_DUST;
        this.dustPuffs[this._dustRingCursor] = puff;
      } else {
        this.dustPuffs.push(puff);
      }
    }
  }

  spawnSkyscraperVoxelShearBurst({
    xPx,
    yPx,
    zM = 3.6,
    spreadM = 2.8,
    count = 48,
    isVault = false,
    pushDirX = 0,
    pushDirY = 0,
  }) {
    const cxM = to3D(xPx);
    const czM = to3D(yPx);
    const dLen = Math.hypot(pushDirX, pushDirY) || 1;
    const nx = pushDirX / dLen;
    const nz = pushDirY / dLen;

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = (0.28 + Math.random() * 0.72) * spreadM;
      const bxM = cxM + Math.cos(ang) * rad;
      const bzM = czM + Math.sin(ang) * rad;
      const byM = zM + (Math.random() - 0.35) * 1.4;

      const outSpd = 3.0 + Math.random() * 6.8;
      const roll = i % 6;
      const isGold = isVault && roll <= 2;
      const isGlass = !isGold && (roll === 0 || roll === 3 || roll === 5);
      const col = isGold
        ? _colorGold
        : (isGlass ? ((i & 1) ? _colorGlassCool : _colorGlassWarm) : (roll === 4 ? _colorRebar : _colorConcrete));

      this.spawnDynamicVoxelBrick({
        xM: bxM,
        yM: byM,
        zM: bzM,
        floorYM: 0.09,
        vxM: Math.cos(ang) * outSpd + nx * 3.0,
        vyM: 2.6 + Math.random() * 5.2,
        vzM: Math.sin(ang) * outSpd + nz * 3.0,
        sizeM: isGold ? 0.068 : (isGlass ? 0.048 : 0.058),
        color: col,
        isGlass,
        isGold,
      });
    }

    this.spawnVoxelDustCloud({
      xM: cxM,
      yM: Math.max(0.8, zM * 0.75),
      zM: czM,
      count: Math.min(16, Math.round(count * 0.30)),
      spreadM: spreadM * 0.95,
      golden: isVault,
      scaleMult: 1.15,
    });
  }

  carveBuildingImpact(target, {
    hitXPx,
    hitYPx,
    hitHeightM = null,
    carveRadiusM = 0.85,
    pushDirX = 0,
    pushDirY = 0,
    powerRatio = 1.0,
    onClusterGroundImpact = null,
  } = {}) {
    const vol = this.ensureVoxelized(target);
    if (!vol) {
      return { carvedCount: 0, detachedCount: 0, goldVoxelsHit: 0, structuralBuckled: false, remainingFrac: 1 };
    }

    const { nx, ny, nz, cellM, palette, seed } = vol;
    vol.shakeTimer = 0.18;

    const rawHitXM = to3D(hitXPx);
    const rawHitZM = to3D(hitYPx);
    const dLen = Math.hypot(pushDirX, pushDirY) || 1;
    const dirX = pushDirX / dLen;
    const dirZ = pushDirY / dLen;

    const targetYM = hitHeightM ?? (
      vol.baseYM + clamp(1.15 + ((this._hitCycle = ((this._hitCycle || 0) + 1) % 4) * 0.42), 0.55, (ny - 12) * cellM)
    );

    const estMx = clamp(Math.round((rawHitXM - vol.originXM) / cellM) >> 2, 0, vol.mNx - 1);
    const estMy = clamp(Math.round((targetYM - vol.originYM) / cellM) >> 2, 1, vol.mNy - 1);
    const estMz = clamp(Math.round((rawHitZM - vol.originZM) / cellM) >> 2, 0, vol.mNz - 1);

    let bestMx = -1, bestMy = -1, bestMz = -1;
    let bestMacroDistSq = 1e9;
    const searchMacro = (rM) => {
      const mx0 = Math.max(0, estMx - rM), mx1 = Math.min(vol.mNx - 1, estMx + rM);
      const my0 = Math.max(1, estMy - rM), my1 = Math.min(vol.mNy - 1, estMy + rM);
      const mz0 = Math.max(0, estMz - rM), mz1 = Math.min(vol.mNz - 1, estMz + rM);
      for (let my = my0; my <= my1; my++) {
        const yOff = my * vol.mStrideY;
        const dy = ((vol.originYM + ((my << 2) + 2) * cellM) - targetYM) * 0.85;
        const dySq = dy * dy;
        if (dySq >= bestMacroDistSq) continue;
        for (let mz = mz0; mz <= mz1; mz++) {
          const zOff = yOff + mz * vol.mNx;
          const dz = (vol.originZM + ((mz << 2) + 2) * cellM) - rawHitZM;
          const dyzSq = dySq + dz * dz;
          if (dyzSq >= bestMacroDistSq) continue;
          for (let mx = mx0; mx <= mx1; mx++) {
            if (vol.macroCount[zOff + mx] === 0) continue;
            const dx = (vol.originXM + ((mx << 2) + 2) * cellM) - rawHitXM;
            const dSq = dyzSq + dx * dx;
            if (dSq < bestMacroDistSq) {
              bestMacroDistSq = dSq;
              bestMx = mx;
              bestMy = my;
              bestMz = mz;
            }
          }
        }
      }
    };
    searchMacro(12);
    if (bestMx < 0) searchMacro(64);
    if (bestMx < 0) {
      return { carvedCount: 0, detachedCount: 0, goldVoxelsHit: 0, structuralBuckled: true, remainingFrac: 0 };
    }

    let cIx = (bestMx << 2) + 2;
    let cIy = (bestMy << 2) + 2;
    let cIz = (bestMz << 2) + 2;
    let bestVoxSq = 1e9;
    for (let iy = Math.max(1, (bestMy << 2) - 2); iy <= Math.min(ny - 1, (bestMy << 2) + 5); iy++) {
      const py = vol.originYM + iy * cellM;
      const dy = (py - targetYM) * 0.85;
      for (let iz = Math.max(0, (bestMz << 2) - 2); iz <= Math.min(nz - 1, (bestMz << 2) + 5); iz++) {
        const pz = vol.originZM + iz * cellM;
        const dz = pz - rawHitZM;
        for (let ix = Math.max(0, (bestMx << 2) - 2); ix <= Math.min(nx - 1, (bestMx << 2) + 5); ix++) {
          if (this._getVox(vol, ix, iy, iz) === MAT_AIR) continue;
          const dx = (vol.originXM + ix * cellM) - rawHitXM;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq < bestVoxSq) {
            bestVoxSq = dSq;
            cIx = ix;
            cIy = iy;
            cIz = iz;
          }
        }
      }
    }

    const centerPos = this._voxelWorldPos(vol, cIx, cIy, cIz, { x: 0, y: 0, z: 0 });
    const rCore = clamp(carveRadiusM, 0.36, 1.85);
    const rGlass = rCore * 1.48;
    const rRim = rCore * 1.12;
    const searchVox = Math.ceil((rGlass + 0.14) / cellM);

    const minIx = Math.max(0, cIx - searchVox);
    const maxIx = Math.min(nx - 1, cIx + searchVox);
    const minIy = Math.max(0, cIy - searchVox);
    const maxIy = Math.min(ny - 1, cIy + searchVox);
    const minIz = Math.max(0, cIz - searchVox);
    const maxIz = Math.min(nz - 1, cIz + searchVox);

    let carvedCount = 0;
    let goldVoxelsHit = 0;
    let spawnedBricks = 0;
    const maxSpawnThisHit = 150;
    const powerScale = clamp(0.90 + powerRatio * 0.14, 0.80, 1.18);

    const bMinX = minIx >> 4, bMaxX = maxIx >> 4;
    const bMinY = minIy >> 4, bMaxY = maxIy >> 4;
    const bMinZ = minIz >> 4, bMaxZ = maxIz >> 4;

    for (let by = bMinY; by <= bMaxY; by++) {
      const yBase = by << 4;
      const ly0 = Math.max(0, minIy - yBase), ly1 = Math.min(15, maxIy - yBase);
      for (let bz = bMinZ; bz <= bMaxZ; bz++) {
        const zBase = bz << 4;
        const lz0 = Math.max(0, minIz - zBase), lz1 = Math.min(15, maxIz - zBase);
        for (let bx = bMinX; bx <= bMaxX; bx++) {
          const bIdx = bx + vol.bxCount * bz + vol.bStrideY * by;
          const brick = vol.bricks[bIdx];
          if (!brick || brick.solidCount === 0) continue;

          const xBase = bx << 4;
          const lx0 = Math.max(0, minIx - xBase), lx1 = Math.min(15, maxIx - xBase);
          const cells = brick.cells;
          let brickChanged = false;
          let touchX0 = false, touchX15 = false;
          let touchY0 = false, touchY15 = false;
          let touchZ0 = false, touchZ15 = false;

          for (let ly = ly0; ly <= ly1; ly++) {
            const iy = yBase + ly;
            const py = vol.originYM + iy * cellM;
            const dy = (py - centerPos.y) * 0.90;
            const yBits = ly << 8;

            for (let lz = lz0; lz <= lz1; lz++) {
              const iz = zBase + lz;
              const pz = vol.originZM + iz * cellM;
              const dz = pz - centerPos.z;
              const dyzSq = dy * dy + dz * dz;
              if (dyzSq > rGlass * rGlass * 1.45) continue;
              const yzBits = yBits | (lz << 4);

              for (let lx = lx0; lx <= lx1; lx++) {
                const cIdx = yzBits | lx;
                const mat = cells[cIdx];
                if (mat === MAT_AIR) continue;

                const ix = xBase + lx;
                const px = vol.originXM + ix * cellM;
                const dx = px - centerPos.x;
                const d = Math.sqrt(dyzSq + dx * dx);

                const resist = MAT_RESISTANCE[mat] || 1.0;
                const glass = isGlassMat(mat);
                const effLimit = glass ? rGlass : (rCore * powerScale) / resist;

                const coarseTooth = fastHash(ix >> 2, iy >> 1, iz >> 2, seed ^ 0x5A5A);
                const microTooth = fastHash(ix, iy, iz, seed ^ 0x9E37);
                const brickNoise = 0.76 + coarseTooth * 0.30 + microTooth * 0.14;

                if (d <= effLimit * brickNoise) {
                  cells[cIdx] = MAT_AIR;
                  brick.solidCount -= 1;
                  vol.remainingCount -= 1;
                  const mIdx = (ix >> 2) + vol.mNx * (iz >> 2) + vol.mStrideY * (iy >> 2);
                  if (vol.macroCount[mIdx] > 0) vol.macroCount[mIdx] -= 1;
                  if (iy <= 6 && vol.remainingGroundSupport > 0) vol.remainingGroundSupport -= 1;

                  brickChanged = true;
                  if (lx === 0) touchX0 = true; else if (lx === 15) touchX15 = true;
                  if (ly === 0) touchY0 = true; else if (ly === 15) touchY15 = true;
                  if (lz === 0) touchZ0 = true; else if (lz === 15) touchZ15 = true;

                  carvedCount += 1;
                  if (mat === MAT_GOLD_VAULT) goldVoxelsHit += 1;

                  const shouldEmit = mat === MAT_GOLD_VAULT
                    ? ((carvedCount & 3) === 0)
                    : (glass ? ((carvedCount % 9) === 0) : ((carvedCount % 16) === 1));
                  if (shouldEmit && spawnedBricks < maxSpawnThisHit) {
                    spawnedBricks += 1;
                    const outLen = Math.hypot(dx, dz) || 1;
                    const rx = dx / outLen;
                    const rz = dz / outLen;
                    const spd = (glass ? 5.8 : 3.5) + Math.random() * 5.0;
                    this._readPaletteColor(palette, mat, _tmpColor, 1.0);
                    this.spawnDynamicVoxelBrick({
                      xM: px,
                      yM: py,
                      zM: pz,
                      floorYM: vol.baseYM + 0.02,
                      vxM: rx * spd * 0.62 + dirX * spd * 0.55,
                      vyM: 2.0 + Math.random() * 4.8,
                      vzM: rz * spd * 0.62 + dirZ * spd * 0.55,
                      sizeM: cellM * (glass ? 1.05 : 1.28),
                      color: _tmpColor,
                      isGlass: glass,
                      isGold: mat === MAT_GOLD_VAULT,
                    });
                  }
                } else if (
                  d <= rRim * brickNoise &&
                  (mat === MAT_WALL_A || mat === MAT_WALL_B || mat === MAT_WALL_C || mat === MAT_INTERIOR_WALL)
                ) {
                  cells[cIdx] = MAT_CRATER_RIM;
                  brickChanged = true;
                  if (lx === 0) touchX0 = true; else if (lx === 15) touchX15 = true;
                  if (ly === 0) touchY0 = true; else if (ly === 15) touchY15 = true;
                  if (lz === 0) touchZ0 = true; else if (lz === 15) touchZ15 = true;
                }
              }
            }
          }

          if (brickChanged) {
            brick.dirty = true;
            if (touchX0 && bx > 0 && vol.bricks[bIdx - 1]) vol.bricks[bIdx - 1].dirty = true;
            if (touchX15 && bx + 1 < vol.bxCount && vol.bricks[bIdx + 1]) vol.bricks[bIdx + 1].dirty = true;
            if (touchZ0 && bz > 0 && vol.bricks[bIdx - vol.bxCount]) vol.bricks[bIdx - vol.bxCount].dirty = true;
            if (touchZ15 && bz + 1 < vol.bzCount && vol.bricks[bIdx + vol.bxCount]) vol.bricks[bIdx + vol.bxCount].dirty = true;
            if (touchY0 && by > 0 && vol.bricks[bIdx - vol.bStrideY]) vol.bricks[bIdx - vol.bStrideY].dirty = true;
            if (touchY15 && by + 1 < vol.byCount && vol.bricks[bIdx + vol.bStrideY]) vol.bricks[bIdx + vol.bStrideY].dirty = true;
          }
        }
      }
    }

    if (carvedCount > 0) {
      this.spawnVoxelDustCloud({
        xM: centerPos.x,
        yM: centerPos.y,
        zM: centerPos.z,
        count: clamp(Math.round(4 + spawnedBricks * 0.08), 4, 14),
        spreadM: rCore * 0.95,
        golden: goldVoxelsHit > 0,
      });
    }

    let detachedCount = 0;
    const preSupportFrac = vol.remainingGroundSupport / vol.initialGroundSupport;
    if (preSupportFrac < 0.50 || (vol._bfsCooldown || 0) <= 0) {
      detachedCount = this._detachUnsupportedOverhangsMacroBFS(vol, dirX, dirZ, onClusterGroundImpact);
      vol._bfsCooldown = 0.08;
      vol._bfsPending = false;
    } else {
      vol._bfsPending = true;
      vol._bfsDirX = dirX;
      vol._bfsDirZ = dirZ;
      vol._bfsOnImpact = onClusterGroundImpact;
    }
    vol._needsRemesh = true;
    this._dirtyVolumes.add(vol);

    const supportFrac = vol.remainingGroundSupport / vol.initialGroundSupport;
    const remainingFrac = vol.remainingCount / vol.initialCount;
    if (supportFrac < 0.76) {
      const tiltMag = clamp((0.76 - supportFrac) * 0.14, 0, 0.08);
      vol.targetLeanX = dirZ * tiltMag;
      vol.targetLeanZ = -dirX * tiltMag;
    }

    const structuralBuckled = (supportFrac <= 0.42) || (remainingFrac <= 0.30);

    return {
      carvedCount,
      detachedCount,
      goldVoxelsHit: Math.ceil(goldVoxelsHit / 32),
      structuralBuckled,
      remainingFrac,
      supportFrac,
    };
  }

  _detachUnsupportedOverhangsMacroBFS(vol, pushDirX, pushDirZ, onClusterGroundImpact) {
    const { mNx, mNy, mNz, mStrideY, macroCount } = vol;
    const totalMacro = mNx * mNy * mNz;
    if (totalMacro > MACRO_CAP) return 0;

    _mVisited.fill(0, 0, totalMacro);
    let qHead = 0, qTail = 0;

    for (let i = 0; i < mStrideY; i++) {
      if (macroCount[i] > 0) {
        _mVisited[i] = 1;
        _mQueue[qTail++] = i;
      }
    }

    while (qHead < qTail) {
      const cur = _mQueue[qHead++];
      const my = (cur / mStrideY) | 0;
      const rem = cur - my * mStrideY;
      const mz = (rem / mNx) | 0;
      const mx = rem - mz * mNx;

      if (mx + 1 < mNx) { const nb = cur + 1; if (!_mVisited[nb] && macroCount[nb] > 0) { _mVisited[nb] = 1; _mQueue[qTail++] = nb; } }
      if (mx > 0) { const nb = cur - 1; if (!_mVisited[nb] && macroCount[nb] > 0) { _mVisited[nb] = 1; _mQueue[qTail++] = nb; } }
      if (mz + 1 < mNz) { const nb = cur + mNx; if (!_mVisited[nb] && macroCount[nb] > 0) { _mVisited[nb] = 1; _mQueue[qTail++] = nb; } }
      if (mz > 0) { const nb = cur - mNx; if (!_mVisited[nb] && macroCount[nb] > 0) { _mVisited[nb] = 1; _mQueue[qTail++] = nb; } }
      if (my + 1 < mNy) { const nb = cur + mStrideY; if (!_mVisited[nb] && macroCount[nb] > 0) { _mVisited[nb] = 1; _mQueue[qTail++] = nb; } }
      if (my > 0) { const nb = cur - mStrideY; if (!_mVisited[nb] && macroCount[nb] > 0) { _mVisited[nb] = 1; _mQueue[qTail++] = nb; } }
    }

    let detachedMacroCount = 0;
    for (let i = 0; i < totalMacro; i++) {
      if (macroCount[i] > 0 && !_mVisited[i]) _mDetachedList[detachedMacroCount++] = i;
    }
    if (detachedMacroCount === 0) return 0;

    _mCompVisited.fill(0, 0, totalMacro);
    let detachedMicroTotal = 0;

    for (let d = 0; d < detachedMacroCount; d++) {
      const rootM = _mDetachedList[d];
      if (_mCompVisited[rootM] || macroCount[rootM] === 0) continue;

      let cHead = 0, cTail = 0;
      _mCompVisited[rootM] = 1;
      _mCompNodes[cTail++] = rootM;

      while (cHead < cTail) {
        const cur = _mCompNodes[cHead++];
        const my = (cur / mStrideY) | 0;
        const rem = cur - my * mStrideY;
        const mz = (rem / mNx) | 0;
        const mx = rem - mz * mNx;

        const tryPush = (nb) => {
          if (!_mCompVisited[nb] && !_mVisited[nb] && macroCount[nb] > 0) {
            _mCompVisited[nb] = 1;
            _mCompNodes[cTail++] = nb;
          }
        };
        if (mx + 1 < mNx) tryPush(cur + 1);
        if (mx > 0) tryPush(cur - 1);
        if (mz + 1 < mNz) tryPush(cur + mNx);
        if (mz > 0) tryPush(cur - mNx);
        if (my + 1 < mNy) tryPush(cur + mStrideY);
        if (my > 0) tryPush(cur - mStrideY);
      }

      if (cTail <= 12) {
        detachedMicroTotal += this._dissolveMacroNodesToParticles(vol, _mCompNodes, cTail, pushDirX, pushDirZ);
      } else {
        detachedMicroTotal += this._spawnFallingClusterFromMacroNodes(vol, _mCompNodes, cTail, pushDirX, pushDirZ, 0.04, onClusterGroundImpact);
      }
    }

    return detachedMicroTotal;
  }

  _dissolveMacroNodesToParticles(vol, macroNodes, nodeCount, pushDirX, pushDirZ) {
    const { mNx, mStrideY, cellM, palette } = vol;
    let removed = 0, emitted = 0;

    for (let n = 0; n < nodeCount; n++) {
      const mIdx = macroNodes[n];
      vol.macroCount[mIdx] = 0;
      const my = (mIdx / mStrideY) | 0;
      const rem = mIdx - my * mStrideY;
      const mz = (rem / mNx) | 0;
      const mx = rem - mz * mNx;

      const xBase = mx << 2, yBase = my << 2, zBase = mz << 2;
      for (let dy = 0; dy < 4; dy++) {
        const iy = yBase + dy;
        for (let dz = 0; dz < 4; dz++) {
          const iz = zBase + dz;
          for (let dx = 0; dx < 4; dx++) {
            const ix = xBase + dx;
            const mat = this._getVox(vol, ix, iy, iz);
            if (mat === MAT_AIR) continue;
            this._setVox(vol, ix, iy, iz, MAT_AIR, true);
            removed += 1;
            if ((removed % 7 === 1) && emitted < 96) {
              emitted += 1;
              this._readPaletteColor(palette, mat, _tmpColor, 1.0);
              this.spawnDynamicVoxelBrick({
                xM: vol.originXM + ix * cellM,
                yM: vol.originYM + iy * cellM,
                zM: vol.originZM + iz * cellM,
                floorYM: vol.baseYM + 0.02,
                vxM: pushDirX * 2.1 + (Math.random() - 0.5) * 3.0,
                vyM: 0.6 + Math.random() * 1.8,
                vzM: pushDirZ * 2.1 + (Math.random() - 0.5) * 3.0,
                sizeM: cellM * 1.25,
                color: _tmpColor,
                isGlass: isGlassMat(mat),
                isGold: mat === MAT_GOLD_VAULT,
              });
            }
          }
        }
      }
    }
    return removed;
  }

  _spawnFallingClusterFromMacroNodes(vol, macroNodes, nodeCount, pushDirX, pushDirZ, groanDelay = 0.035, onImpact = null) {
    let slot = this._clusterPool.find((c) => !c.active);
    if (!slot) slot = this._clusterPool[0];

    const { mNx, mStrideY, cellM, palette } = vol;
    let minMx = 1e9, maxMx = -1e9, minMy = 1e9, maxMy = -1e9, minMz = 1e9, maxMz = -1e9;

    for (let i = 0; i < nodeCount; i++) {
      const mIdx = macroNodes[i];
      const my = (mIdx / mStrideY) | 0;
      const rem = mIdx - my * mStrideY;
      const mz = (rem / mNx) | 0;
      const mx = rem - mz * mNx;
      if (mx < minMx) minMx = mx; if (mx > maxMx) maxMx = mx;
      if (my < minMy) minMy = my; if (my > maxMy) maxMy = my;
      if (mz < minMz) minMz = mz; if (mz > maxMz) maxMz = mz;
    }
    if (minMx > maxMx) return 0;

    const spanVoxX = (maxMx - minMx + 1) << 2;
    const spanVoxY = (maxMy - minMy + 1) << 2;
    const spanVoxZ = (maxMz - minMz + 1) << 2;
    const step = (spanVoxX > 80 || spanVoxY > 80 || spanVoxZ > 80) ? 2 : 1;
    const clCellM = cellM * step;

    const subBxCount = (((Math.ceil(spanVoxX / step)) + 15) >> 4);
    const subByCount = (((Math.ceil(spanVoxY / step)) + 15) >> 4);
    const subBzCount = (((Math.ceil(spanVoxZ / step)) + 15) >> 4);
    const subBStrideY = subBxCount * subBzCount;
    const subBricks = new Array(subBxCount * subByCount * subBzCount).fill(null);

    const baseIx0 = minMx << 2, baseIy0 = minMy << 2, baseIz0 = minMz << 2;
    let sumX = 0, sumZ = 0, minYM = 1e9, removedTotal = 0;
    const sampleRate = Math.max(1, Math.ceil((nodeCount * 24) / MAX_CLUSTER_DEBRIS_SAMPLES));
    slot.sampleVoxels.length = 0;

    for (let i = 0; i < nodeCount; i++) {
      const mIdx = macroNodes[i];
      const my = (mIdx / mStrideY) | 0;
      const rem = mIdx - my * mStrideY;
      const mz = (rem / mNx) | 0;
      const mx = rem - mz * mNx;
      const xBase = mx << 2, yBase = my << 2, zBase = mz << 2;

      for (let dy = 0; dy < 4; dy++) {
        const iy = yBase + dy;
        for (let dz = 0; dz < 4; dz++) {
          const iz = zBase + dz;
          for (let dx = 0; dx < 4; dx++) {
            const ix = xBase + dx;
            const mat = this._getVox(vol, ix, iy, iz);
            if (mat === MAT_AIR) continue;
            this._setVox(vol, ix, iy, iz, MAT_AIR, true);
            removedTotal += 1;

            const wx = vol.originXM + ix * cellM;
            const wy = vol.originYM + iy * cellM;
            const wz = vol.originZM + iz * cellM;
            sumX += wx; sumZ += wz;
            if (wy < minYM) minYM = wy;

            const sx = ((ix - baseIx0) / step) | 0;
            const sy = ((iy - baseIy0) / step) | 0;
            const sz = ((iz - baseIz0) / step) | 0;
            const sbx = sx >> 4, sby = sy >> 4, sbz = sz >> 4;
            const sbIdx = sbx + subBxCount * sbz + subBStrideY * sby;
            let sBrick = subBricks[sbIdx];
            if (!sBrick) {
              sBrick = { cells: new Uint8Array(BRICK_VOL), solidCount: 0, dirty: true, quads: null, quadCount: 0 };
              subBricks[sbIdx] = sBrick;
            }
            const scIdx = (sx & 15) | ((sz & 15) << 4) | ((sy & 15) << 8);
            if (sBrick.cells[scIdx] === 0) {
              sBrick.cells[scIdx] = mat;
              sBrick.solidCount += 1;
            }

            if ((removedTotal % sampleRate === 0) && slot.sampleVoxels.length < MAX_CLUSTER_DEBRIS_SAMPLES) {
              this._readPaletteColor(palette, mat, _tmpColor, 1.0);
              slot.sampleVoxels.push({ wx, wy, wz, mat, r: _tmpColor.r, g: _tmpColor.g, b: _tmpColor.b });
            }
          }
        }
      }
      vol.macroCount[mIdx] = 0;
    }

    if (removedTotal === 0) return 0;

    const pivotXM = sumX / removedTotal;
    const pivotYM = minYM - cellM * 0.5;
    const pivotZM = sumZ / removedTotal;

    for (let i = 0; i < slot.sampleVoxels.length; i++) {
      const sv = slot.sampleVoxels[i];
      sv.lx = sv.wx - pivotXM;
      sv.ly = sv.wy - pivotYM;
      sv.lz = sv.wz - pivotZM;
    }

    const subMinWorldX = (vol.originXM - cellM * 0.5) + baseIx0 * cellM;
    const subMinWorldY = (vol.originYM - cellM * 0.5) + baseIy0 * cellM;
    const subMinWorldZ = (vol.originZM - cellM * 0.5) + baseIz0 * cellM;

    const subVol = { bxCount: subBxCount, byCount: subByCount, bzCount: subBzCount, bStrideY: subBStrideY, bricks: subBricks };
    let clusterQuads = 0;
    outerCl: for (let sby = 0; sby < subByCount; sby++) {
      const yOff = sby * subBStrideY;
      for (let sbz = 0; sbz < subBzCount; sbz++) {
        const zOff = yOff + sbz * subBxCount;
        for (let sbx = 0; sbx < subBxCount; sbx++) {
          const sbr = subBricks[zOff + sbx];
          if (!sbr || sbr.solidCount === 0) continue;
          meshSingleBrick16(subVol, sbx, sby, sbz, sbr);
          const qArr = sbr.quads;
          const qLen = sbr.quadCount * 8;
          const bVx = sbx << 4, bVy = sby << 4, bVz = sbz << 4;
          for (let p = 0; p < qLen; p += 8) {
            if (clusterQuads >= MAX_CLUSTER_QUADS) break outerCl;
            emitPackedBrickQuad(clusterQuads, bVx, bVy, bVz, qArr[p], qArr[p + 1], qArr[p + 2], qArr[p + 3], qArr[p + 4], qArr[p + 5], qArr[p + 6], qArr[p + 7], palette);
            clusterQuads += 1;
          }
        }
      }
    }

    if (clusterQuads === 0) return removedTotal;

    uploadQuadScratchToGeometry(slot.geo, clusterQuads);
    slot.mesh.scale.setScalar(clCellM);
    slot.mesh.position.set(subMinWorldX - pivotXM, subMinWorldY - pivotYM, subMinWorldZ - pivotZM);

    let outX = (pivotXM - vol.baseXM) + pushDirX * 0.85;
    let outZ = (pivotZM - vol.baseZM) + pushDirZ * 0.85;
    const outLen = Math.hypot(outX, outZ) || 1;
    outX /= outLen; outZ /= outLen;

    slot.active = true;
    slot.cellM = cellM;
    slot.xM = pivotXM;
    slot.yM = pivotYM;
    slot.zM = pivotZM;
    slot.floorYM = vol.baseYM + 0.02;
    slot.vxM = outX * (1.4 + Math.random() * 1.3);
    slot.vyM = 0.25;
    slot.vzM = outZ * (1.4 + Math.random() * 1.3);
    slot.nx = outX;
    slot.nz = outZ;
    slot.tiltAngle = 0.025;
    slot.tiltOmega = 1.4 + Math.random() * 0.85;
    slot.spinY = (Math.random() - 0.5) * 0.65;
    slot.groanDelay = groanDelay;
    slot.onImpact = onImpact;

    slot.pivot.position.set(pivotXM, pivotYM, pivotZM);
    slot.pivot.rotation.set(0, 0, 0);
    slot.pivot.visible = true;

    this.spawnVoxelDustCloud({ xM: pivotXM, yM: pivotYM + 0.22, zM: pivotZM, count: 6, spreadM: 1.0 });
    return removedTotal;
  }

  collapseRemainingBuildingVoxels(target, { pushDirX = 0.7, pushDirY = -0.6, onImpact = null } = {}) {
    const vol = this.ensureVoxelized(target);
    if (!vol) return;

    const { mNx, mNy, mNz, mStrideY, macroCount, cellM } = vol;
    const dLen = Math.hypot(pushDirX, pushDirY) || 1;
    const dirX = pushDirX / dLen;
    const dirZ = pushDirY / dLen;

    const baseNodes = [];
    const buckets = [[], [], []];
    const midMy = Math.max(3, Math.floor(mNy * 0.46));
    const midMx = Math.floor(mNx * 0.5);

    for (let my = 0; my < mNy; my++) {
      const yOff = my * mStrideY;
      for (let mz = 0; mz < mNz; mz++) {
        const zOff = yOff + mz * mNx;
        for (let mx = 0; mx < mNx; mx++) {
          const mIdx = zOff + mx;
          if (macroCount[mIdx] === 0) continue;
          if (my <= 1) baseNodes.push(mIdx);
          else if (my < midMy) buckets[0].push(mIdx);
          else if (mx < midMx) buckets[1].push(mIdx);
          else buckets[2].push(mIdx);
        }
      }
    }

    if (baseNodes.length > 0) {
      for (let i = 0; i < baseNodes.length; i++) _mCompNodes[i] = baseNodes[i];
      this._dissolveMacroNodesToParticles(vol, _mCompNodes, baseNodes.length, dirX, dirZ);
    }

    buckets.forEach((nodes, bIdx) => {
      if (nodes.length === 0) return;
      const cap = Math.min(nodes.length, MACRO_CAP);
      for (let i = 0; i < cap; i++) _mCompNodes[i] = nodes[i];
      const spreadAng = Math.atan2(dirZ, dirX) + (bIdx - 1) * 0.52;
      this._spawnFallingClusterFromMacroNodes(vol, _mCompNodes, cap, Math.cos(spreadAng), Math.sin(spreadAng), bIdx * 0.045, bIdx === 0 ? onImpact : null);
    });

    this.spawnVoxelDustCloud({
      xM: vol.baseXM,
      yM: vol.baseYM + 0.8,
      zM: vol.baseZM,
      count: 18,
      spreadM: Math.max(vol.nx, vol.nz) * cellM * 0.68,
      golden: true,
      scaleMult: 1.25,
    });

    if (target?.entry) {
      target.entry.isVoxelized = false;
      this._disposeDamagedSnapshot(target.entry);
    }
    this._dirtyVolumes.delete(vol);
    this._releaseVolumeMesh(vol);
    this.volumes.delete(target.uid);
  }

  flushDirtyVolumes(maxPerFrame = 2) {
    if (this._dirtyVolumes.size === 0) return;
    let processed = 0;
    for (const vol of this._dirtyVolumes) {
      if (processed >= maxPerFrame) break;
      this._dirtyVolumes.delete(vol);
      vol._needsRemesh = false;
      if (vol.meshSlot && this.volumes.has(vol.target?.uid)) {
        this._rebuildDirtyBricksAndUpload(vol);
        processed += 1;
      }
    }
  }

  update(dt = 0.016, elapsed = 0) {
    const safeDt = Number.isFinite(dt) ? Math.min(0.05, Math.max(0.001, dt)) : 0.016;
    const safeElapsed = Number.isFinite(elapsed) ? elapsed : 0;
    const dummy = this._dummy;

    // 1. Step active damaged standing 3.4cm micro-voxel buildings & throttled BFS
    for (const vol of this.volumes.values()) {
      if (vol._bfsCooldown > 0) {
        vol._bfsCooldown = Math.max(0, vol._bfsCooldown - safeDt);
      }
      if (vol._bfsPending && vol._bfsCooldown <= 0) {
        vol._bfsPending = false;
        vol._bfsCooldown = 0.08;
        this._detachUnsupportedOverhangsMacroBFS(vol, vol._bfsDirX, vol._bfsDirZ, vol._bfsOnImpact);
        vol._needsRemesh = true;
        this._dirtyVolumes.add(vol);
      }
      const mesh = vol.meshSlot?.mesh;
      if (!mesh) continue;
      if (vol.target?.entry) {
        mesh.visible = Boolean(vol.quadCount > 0 && vol.target.entry.root.visible && !vol.target.isCollapsed);
      }
      vol.leanAngleX += (vol.targetLeanX - vol.leanAngleX) * Math.min(1, safeDt * 8.0);
      vol.leanAngleZ += (vol.targetLeanZ - vol.leanAngleZ) * Math.min(1, safeDt * 8.0);
      mesh.rotation.set(vol.leanAngleX, 0, vol.leanAngleZ);

      if (vol.shakeTimer > 0) {
        vol.shakeTimer = Math.max(0, vol.shakeTimer - safeDt);
        const amp = (vol.shakeTimer / 0.18) * 0.068;
        mesh.position.set(
          vol.baseXM + Math.sin(safeElapsed * 68 + vol.seed) * amp,
          vol.baseYM + 0.02,
          vol.baseZM + Math.cos(safeElapsed * 54 + vol.seed) * amp * 0.7
        );
      } else {
        mesh.position.set(vol.baseXM, vol.baseYM + 0.02, vol.baseZM);
      }
    }
    this.flushDirtyVolumes(2);

    // 2. Step Falling Detached Architectural Overhangs -> Slam, Crater the Voxel Street & Burst into 3.5cm Particles!
    for (let i = 0; i < this._clusterPool.length; i++) {
      const cl = this._clusterPool[i];
      if (!cl.active) continue;

      if (cl.groanDelay > 0) {
        cl.groanDelay -= safeDt;
        cl.pivot.position.x = cl.xM + (Math.random() - 0.5) * 0.035;
        cl.pivot.position.z = cl.zM + (Math.random() - 0.5) * 0.035;
        continue;
      }

      const torqueAcc = 10.5 + Math.sin(Math.min(1.5, Math.max(0.08, cl.tiltAngle))) * 24.0;
      cl.tiltOmega += torqueAcc * safeDt;
      cl.tiltAngle = Math.min(1.52, cl.tiltAngle + cl.tiltOmega * safeDt);

      cl.vyM -= 26.5 * safeDt;
      cl.xM += cl.vxM * safeDt;
      cl.yM += cl.vyM * safeDt;
      cl.zM += cl.vzM * safeDt;

      cl.pivot.position.set(cl.xM, cl.yM, cl.zM);
      cl.pivot.rotation.set(cl.nz * cl.tiltAngle, cl.pivot.rotation.y + cl.spinY * safeDt, -cl.nx * cl.tiltAngle);

      if (cl.yM <= cl.floorYM + 0.14 || cl.tiltAngle >= 1.26) {
        const impactXM = cl.xM + cl.nx * 1.2;
        const impactZM = cl.zM + cl.nz * 1.2;

        // First fire onImpact so any ground crater is excavated BEFORE sampling floor height for bouncing particles!
        cl.onImpact?.(impactXM * PX_PER_UNIT, impactZM * PX_PER_UNIT);

        const euler = cl.pivot.rotation;
        const quat = this._tmpQuat || (this._tmpQuat = new THREE.Quaternion());
        const vec = this._tmpVec || (this._tmpVec = new THREE.Vector3());
        quat.setFromEuler(euler);

        for (let k = 0; k < cl.sampleVoxels.length; k++) {
          const v = cl.sampleVoxels[k];
          vec.set(v.lx, v.ly, v.lz).applyQuaternion(quat);
          const wx = cl.xM + vec.x;
          const wz = cl.zM + vec.z;
          const liveElevPx = getActiveVoxelGroundElevationPxAt(wx * PX_PER_UNIT, wz * PX_PER_UNIT);
          const liveFloorM = liveElevPx !== null ? (0.105 + liveElevPx / PX_PER_UNIT) : cl.floorYM;
          const wy = Math.max(liveFloorM + 0.08, cl.yM + vec.y);
          _tmpColor.setRGB(v.r, v.g, v.b);

          const outSpd = 2.2 + Math.random() * 5.6;
          const ang = Math.atan2(vec.z, vec.x) + (Math.random() - 0.5) * 0.7;
          this.spawnDynamicVoxelBrick({
            xM: wx,
            yM: wy,
            zM: wz,
            floorYM: liveFloorM,
            vxM: cl.vxM * 0.65 + Math.cos(ang) * outSpd + cl.nx * 2.0,
            vyM: 1.5 + Math.random() * 4.4,
            vzM: cl.vzM * 0.65 + Math.sin(ang) * outSpd + cl.nz * 2.0,
            sizeM: cl.cellM * (1.15 + Math.random() * 0.35),
            color: _tmpColor,
            isGlass: isGlassMat(v.mat),
            isGold: v.mat === MAT_GOLD_VAULT,
            settleLife: 4.0 + Math.random() * 2.4,
          });
        }

        this.spawnVoxelDustCloud({
          xM: impactXM,
          yM: cl.floorYM + 0.35,
          zM: impactZM,
          count: 14,
          spreadM: 2.8,
          scaleMult: 1.15,
        });
        this.lootSystem?.spawnDustShockRing?.({
          x: impactXM * PX_PER_UNIT,
          y: impactZM * PX_PER_UNIT,
          floorZM: cl.floorYM,
          maxRadiusM: 4.4,
          color: '#E2E8F0',
          maxAge: 0.54,
        });

        cl.active = false;
        cl.pivot.visible = false;
        cl.geo.setDrawRange(0, 0);
        cl.sampleVoxels.length = 0;
      }
    }

    // 3. Step 2,000 Ultra-Fine 3.5~5.8cm Dynamic Bouncing Micro-Voxel Particles (aware of excavated street craters!)
    let brickColorDirty = false;
    for (let i = this.dynamicBricks.length - 1; i >= 0; i--) {
      const b = this.dynamicBricks[i];
      b.life -= safeDt;
      if (b.life <= 0) {
        const last = this.dynamicBricks.pop();
        if (i < this.dynamicBricks.length) this.dynamicBricks[i] = last;
        brickColorDirty = true;
        continue;
      }

      if (!b.settled) {
        b.vyM -= 25.5 * safeDt;
        b.xM += b.vxM * safeDt;
        b.yM += b.vyM * safeDt;
        b.zM += b.vzM * safeDt;
        b.rotX += b.vRotX * safeDt;
        b.rotY += b.vRotY * safeDt;
        b.rotZ += b.vRotZ * safeDt;

        // Track live voxel terrain craters so flying debris tumbles down into newly blasted trenches!
        const liveElevPx = getActiveVoxelGroundElevationPxAt(b.xM * PX_PER_UNIT, b.zM * PX_PER_UNIT);
        const effFloorYM = liveElevPx !== null ? (0.105 + liveElevPx / PX_PER_UNIT) : b.floorYM;
        const minYM = effFloorYM + b.sizeM * 0.48;

        if (b.yM <= minYM) {
          b.yM = minYM;
          b.floorYM = effFloorYM;
          if (b.bounces < 3 && Math.abs(b.vyM) > 1.15) {
            b.vyM = Math.abs(b.vyM) * b.restitution;
            b.vxM *= 0.68;
            b.vzM *= 0.68;
            b.vRotX *= 0.58;
            b.vRotY *= 0.58;
            b.vRotZ *= 0.58;
            b.bounces += 1;
          } else {
            b.vyM = 0;
            const drag = Math.exp(-safeDt * 11.5);
            b.vxM *= drag;
            b.vzM *= drag;
            b.rotX *= Math.exp(-safeDt * 14.0);
            b.rotZ *= Math.exp(-safeDt * 14.0);
            if (Math.hypot(b.vxM, b.vzM) < 0.10 && Math.abs(b.rotX) < 0.04) {
              b.rotX = 0;
              b.rotZ = 0;
              b.settled = true;
            }
          }
        }
      }
    }

    const bCount = this.dynamicBricks.length;
    this.dynamicBrickMesh.count = bCount;
    this.dynamicBrickMesh.visible = bCount > 0;
    const bMatArr = this.dynamicBrickMesh.instanceMatrix.array;
    const bColArr = this.dynamicBrickMesh.instanceColor?.array;
    for (let i = 0; i < bCount; i++) {
      const b = this.dynamicBricks[i];
      const shrink = b.life < 0.35 ? Math.max(0.05, b.life / 0.35) : 1.0;
      const sc = b.sizeM * shrink;
      writeMat4Direct(bMatArr, i * 16, b.xM, b.yM, b.zM, b.rotX, b.rotY, b.rotZ, sc, sc, sc);
      if (bColArr) {
        const cOff = i * 3;
        bColArr[cOff] = b.r;
        bColArr[cOff + 1] = b.g;
        bColArr[cOff + 2] = b.b;
      }
    }
    if (bCount > 0) {
      this.dynamicBrickMesh.instanceMatrix.clearUpdateRanges?.();
      this.dynamicBrickMesh.instanceMatrix.addUpdateRange?.(0, bCount * 16);
      this.dynamicBrickMesh.instanceMatrix.needsUpdate = true;
      if (this.dynamicBrickMesh.instanceColor) {
        this.dynamicBrickMesh.instanceColor.clearUpdateRanges?.();
        this.dynamicBrickMesh.instanceColor.addUpdateRange?.(0, bCount * 3);
        this.dynamicBrickMesh.instanceColor.needsUpdate = true;
      }
    } else if (brickColorDirty && this.dynamicBrickMesh.instanceColor) {
      this.dynamicBrickMesh.instanceColor.needsUpdate = true;
    }

    // 4. Step Volumetric 3D Voxel Dust Plumes
    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const p = this.dustPuffs[i];
      p.age += safeDt;
      if (p.age >= p.maxAge) {
        const last = this.dustPuffs.pop();
        if (i < this.dustPuffs.length) this.dustPuffs[i] = last;
        continue;
      }
      const drag = Math.exp(-safeDt * 3.2);
      p.vxM *= drag;
      p.vzM *= drag;
      p.vyM *= Math.exp(-safeDt * 1.4);
      p.xM += p.vxM * safeDt;
      p.yM += p.vyM * safeDt;
      p.zM += p.vzM * safeDt;
      p.rotX += p.vRot * safeDt;
      p.rotY -= p.vRot * 0.8 * safeDt;
    }

    const dCount = this.dustPuffs.length;
    this.voxelDustMesh.count = dCount;
    this.voxelDustMesh.visible = dCount > 0;
    const dMatArr = this.voxelDustMesh.instanceMatrix.array;
    const dColArr = this.voxelDustMesh.instanceColor?.array;
    for (let i = 0; i < dCount; i++) {
      const p = this.dustPuffs[i];
      const u = p.age / p.maxAge;
      const grow = u < 0.25 ? (0.45 + (u / 0.25) * 0.85) : (1.30 * (1 - (u - 0.25) / 0.75));
      const sc = Math.max(0.02, p.baseSizeM * grow);
      writeMat4Direct(dMatArr, i * 16, p.xM, p.yM, p.zM, p.rotX, p.rotY, 0, sc, sc, sc);
      if (dColArr) {
        const cOff = i * 3;
        dColArr[cOff] = p.r;
        dColArr[cOff + 1] = p.g;
        dColArr[cOff + 2] = p.b;
      }
    }
    if (dCount > 0) {
      this.voxelDustMesh.instanceMatrix.clearUpdateRanges?.();
      this.voxelDustMesh.instanceMatrix.addUpdateRange?.(0, dCount * 16);
      this.voxelDustMesh.instanceMatrix.needsUpdate = true;
      if (this.voxelDustMesh.instanceColor) {
        this.voxelDustMesh.instanceColor.clearUpdateRanges?.();
        this.voxelDustMesh.instanceColor.addUpdateRange?.(0, dCount * 3);
        this.voxelDustMesh.instanceColor.needsUpdate = true;
      }
    }
  }
}
