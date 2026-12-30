/**
 * VoxelWorldTerrain3D — 【云海天穹 · 黄金环岛】216m×216m 全岛 10 层地质可破坏 3D 微体素地面引擎
 *
 * 核心特性（除水体、像素人物外 100% 纯体素可破坏世界地基）：
 * 1. 全岛立体多层地质结构（864×864×10 = 7,464,960 体素柱坐标，水平 25cm × 垂直 10.5cm + GPU fwidth 8.3cm 微体素倒角）：
 *    - 表层高差立体路网：抬升 10.5cm 的 3D 花岗岩人行步道、金色盲道砖、翡翠草坪与野花簇、岛心黑金罗盘广场、汉白玉海堤（可逐块轰塌路缘石！）；
 *    - 机动车道与斑马线：下沉 10.5cm 的四环八射沥青大道、双黄中心线、白色车道虚线与 32 处立体体素斑马线；
 *    - 360° 阶梯黄金沙滩：从海堤边缘平滑阶梯状斜向入海，与动态 Gerstner 海浪自然拍岸交汇；
 *    - 地下 7 层可挖掘地质剖面：碎石路基 / 红壤土层 -> 钢筋混凝土管廊 -> 【高压市政燃气管网 (MAT_GAS_PIPE)】+【地下 24K 原生金脉 (MAT_GOLD_VEIN)】
 *      -> 玄武岩基岩与地热金焰裂隙 -> 【-0.63m 碧蓝岛屿地下水层 (MAT_WATER_TABLE)】！
 * 2. 极致拆迁连锁反应：
 *    - 任何近战重击、载具冲撞、流星铁球、液压挖掘机、倒塌建筑砸地、高爆弹或天基轨道炮均会在地面轰出真实 3D 阶梯弹坑；
 *    - 轰穿街道下方的【高压市政燃气管】立即触发沿道路管线蔓延的 4 连发地下燃气破路大殉爆，掀翻整条街道并震飞财阀守卫；
 *    - 挖穿大楼地基或广场下方的【24K 地下金脉】直接从弹坑底部喷发 999.9 足金砖喷泉；
 *    - 实时动态高程采样 getActiveVoxelGroundElevationPxAt(x, y)：主角、载具、敌人与废墟碎片真实踏上人行道台阶并跌入炸开的深坑！
 * 3. 高性能零上下文丢失保证：
 *    - 18×18 分块视锥体自动裁剪（同屏仅绘制 ~20 个可见地面区块），单材质共享 GPU 微体素着色器；
 *    - 仅在区块首次受损时升级为预分配动态 VBO，后续弹坑增量贪心重网格化 < 0.4ms，严格使用 addUpdateRange 局部上传！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  ISLAND_PX_PER_M,
  R_CITADEL_PLAZA,
  R_RING_ROAD_INNER,
  R_COASTAL_PROMENADE,
  R_CITY_APRON_EDGE,
  RING_ROADS,
  RADIAL_ROAD_HALF_W_PX,
  getCircularShoreRadiusPx,
  buildCircularRadialBuildings,
} from '../../data/circularIslandGeography.b73d6b15.js';
import {
  createMicroVoxelBevelMaterial,
  buildRgbPaletteFromHexMap,
} from './VoxelMicroShader3D.c9d0ca2e.js';

const PX_PER_M = ISLAND_PX_PER_M; // 32
const CELL_XZ = 1 / 6;            // 16.67cm (~5.3px) ultra-fine physical ground voxel column (2.25x denser!)
const CELL_Y = 0.09;              // 9.0cm fine geological strata layer
const NY = 10;                    // 10 vertical geological layers (iy = 0..9)
const ORIGIN_XM = 12.0;           // Covers [12m .. 228m] around (120m, 120m)
const ORIGIN_ZM = 12.0;
const ORIGIN_YM = -0.705;         // iy=8 road top = +0.105m; iy=9 sidewalk/plaza top = +0.195m!

const CHUNK_DIM = 48;             // 48 * 0.1667m = 8.0m x 8.0m per chunk
const CHUNKS_PER_AXIS = 27;       // 27 * 8m = 216m x 216m exact full island + beach coverage
const GRID_XZ = CHUNK_DIM * CHUNKS_PER_AXIS; // 1296 x 1296
const CHUNK_SLICE = CHUNK_DIM * CHUNK_DIM;   // 2304
const CHUNK_VOL = CHUNK_SLICE * NY;          // 23040 bytes per chunk
const DYN_CHUNK_MAX_QUADS = 4200;

// ==================== 8-BIT MULTI-STRATA GEOLOGICAL VOXEL PALETTE ====================
const MAT_AIR = 0;
const MAT_ABYSS_ROCK = 1;       // iy=0 indestructible deep mantle floor
const MAT_WATER_TABLE = 2;      // iy=1 shimmering turquoise island groundwater table
const MAT_BASALT = 3;           // iy=2..3 dark fractured basalt bedrock
const MAT_MAGMA_CORE = 4;       // iy=2..3 glowing golden geothermal vein under inner rings
const MAT_SUB_CONCRETE = 5;     // iy=4..5 reinforced subterranean utility concrete
const MAT_GAS_PIPE = 6;         // iy=5 pressurized crimson-orange municipal gas main!
const MAT_GOLD_VEIN = 7;        // iy=3..5 subterranean 24K raw gold ore seam!
const MAT_GRAVEL_BASE = 8;      // iy=6..7 compacted grey crushed-granite roadbed
const MAT_DIRT_SOIL = 9;        // iy=6..8 rich warm brown earth under parks/lots
const MAT_CLAY_SUBSOIL = 10;    // iy=5..7 terracotta clay stratum
const MAT_SANDSTONE = 11;       // iy=3..6 compacted coastal sandstone
const MAT_ASPHALT = 12;         // iy=8 dark charcoal boulevard asphalt
const MAT_ASPHALT_WEAR = 13;    // iy=8 subtle tire-track slate asphalt
const MAT_ROAD_YELLOW = 14;     // iy=8 double-yellow boulevard centerline voxel
const MAT_ROAD_WHITE = 15;      // iy=8 white zebra crosswalk & lane dash voxel
const MAT_SIDEWALK_LIGHT = 16;  // iy=9 light granite sidewalk paver A
const MAT_SIDEWALK_WARM = 17;   // iy=9 warm limestone sidewalk paver B
const MAT_TACTILE_GOLD = 18;    // iy=9 golden curb / tactile blind-path block
const MAT_GRASS_LUSH = 19;      // iy=9 emerald citadel park turf A
const MAT_GRASS_BRIGHT = 20;    // iy=9 sunlit spring park turf B
const MAT_GRASS_FLOWER = 21;    // iy=9 park golden/coral wildflower turf cluster
const MAT_PLAZA_SLATE = 22;     // iy=9 central 10,000F Spire royal obsidian-slate tile
const MAT_PLAZA_GOLD = 23;      // iy=9 central 10,000F Spire inlaid gold compass pattern
const MAT_SEAWALL_STONE = 24;   // iy=9 outer circular promenade white granite coping
const MAT_SAND_GOLD = 25;       // iy=4..8 sunlit golden beach sand
const MAT_SAND_DUNE = 26;       // iy=5..8 warm honey beach dune crest
const MAT_SAND_WET = 27;        // iy=1..4 wet shoreline swash sand
const MAT_CRATER_SCORCH = 28;   // charred blast-rim voxel around explosion craters
const MAT_ASPHALT_WET = 29;     // glossy rain-washed asphalt puddle catching golden-hour reflections
const MAT_SIDEWALK_SHADE = 30;  // grounded architectural contact-shade paver around building bases

// Physically-grounded warm architectural & geological albedo (eliminating cold blue-grey cast!)
const TERRAIN_PALETTE_HEX = {
  [MAT_ABYSS_ROCK]: '#212224',
  [MAT_WATER_TABLE]: '#1B495C',
  [MAT_BASALT]: '#3D3D40',
  [MAT_MAGMA_CORE]: '#D47B2A',
  [MAT_SUB_CONCRETE]: '#63605C',
  [MAT_GAS_PIPE]: '#A3473A',
  [MAT_GOLD_VEIN]: '#D4A534',
  [MAT_GRAVEL_BASE]: '#75716B',
  [MAT_DIRT_SOIL]: '#735843',
  [MAT_CLAY_SUBSOIL]: '#8A654D',
  [MAT_SANDSTONE]: '#B59B74',
  [MAT_ASPHALT]: '#3E3C3A',
  [MAT_ASPHALT_WEAR]: '#464340',
  [MAT_ROAD_YELLOW]: '#BE9538',
  [MAT_ROAD_WHITE]: '#C9C3B6',
  [MAT_SIDEWALK_LIGHT]: '#C8BFA9',
  [MAT_SIDEWALK_WARM]: '#BFB59E',
  [MAT_TACTILE_GOLD]: '#BA9642',
  [MAT_GRASS_LUSH]: '#4A633A',
  [MAT_GRASS_BRIGHT]: '#567042',
  [MAT_GRASS_FLOWER]: '#C7B05C',
  [MAT_PLAZA_SLATE]: '#424245',
  [MAT_PLAZA_GOLD]: '#C49836',
  [MAT_SEAWALL_STONE]: '#D4CBB9',
  [MAT_SAND_GOLD]: '#D6C098',
  [MAT_SAND_DUNE]: '#CCB48B',
  [MAT_SAND_WET]: '#917D5E',
  [MAT_CRATER_SCORCH]: '#2A2928',
  [MAT_ASPHALT_WET]: '#2F2E2D',
  [MAT_SIDEWALK_SHADE]: '#A89F8B',
};

const TERRAIN_PALETTE_RGB = buildRgbPaletteFromHexMap(TERRAIN_PALETTE_HEX, 31);

// Per-material PBR properties: [roughness, metalness, emissive]
const TERRAIN_PBR_TABLE = new Float32Array(32 * 3);
for (let i = 0; i < 32; i++) {
  TERRAIN_PBR_TABLE[i * 3] = 0.86;
  TERRAIN_PBR_TABLE[i * 3 + 1] = 0.03;
  TERRAIN_PBR_TABLE[i * 3 + 2] = 0.0;
}
const setTerrainPbr = (id, r, m, e = 0.0) => {
  TERRAIN_PBR_TABLE[id * 3] = r;
  TERRAIN_PBR_TABLE[id * 3 + 1] = m;
  TERRAIN_PBR_TABLE[id * 3 + 2] = e;
};
setTerrainPbr(MAT_WATER_TABLE, 0.05, 0.12, 0.0);   // Animated glossy reflective groundwater
setTerrainPbr(MAT_GOLD_VEIN, 0.20, 0.90, 0.10);    // 24K raw gold seam
setTerrainPbr(MAT_PLAZA_GOLD, 0.22, 0.88, 0.06);   // Inlaid brass/gold compass
setTerrainPbr(MAT_TACTILE_GOLD, 0.38, 0.55, 0.0);  // Brushed bronze curb
setTerrainPbr(MAT_GAS_PIPE, 0.34, 0.65, 0.0);      // Industrial steel pipe
setTerrainPbr(MAT_MAGMA_CORE, 0.42, 0.10, 0.85);   // Glowing geothermal seam
setTerrainPbr(MAT_ASPHALT, 0.84, 0.04, 0.0);
setTerrainPbr(MAT_ASPHALT_WEAR, 0.74, 0.05, 0.0);  // Slightly polished tire tracks
setTerrainPbr(MAT_ASPHALT_WET, 0.12, 0.06, 0.0);   // Glossy rain-washed asphalt puddle
setTerrainPbr(MAT_SIDEWALK_SHADE, 0.88, 0.03, 0.0); // Contact-shaded architectural apron
setTerrainPbr(MAT_PLAZA_SLATE, 0.54, 0.08, 0.0);   // Honed obsidian-slate tile
setTerrainPbr(MAT_SAND_WET, 0.34, 0.06, 0.0);      // Wet reflective swash sand
setTerrainPbr(MAT_GRASS_LUSH, 0.94, 0.0, 0.0);
setTerrainPbr(MAT_GRASS_BRIGHT, 0.94, 0.0, 0.0);

const DIR_NX = [0, 0, 1, -1, 0];
const DIR_NY = [0, 0, 0, 0, 1];
const DIR_NZ = [1, -1, 0, 0, 0];
const DIR_SHADE = [0.96, 0.86, 0.92, 0.88, 1.02];
const TERRAIN_AO_CURVE = [0.44, 0.66, 0.85, 1.0];

// Zero-GC Module-Level Scratch Buffers for Fast Chunk Greedy Meshing (with packed 4-corner Baked AO + Per-Voxel PBR!)
const MAX_SCRATCH_QUADS = 16384;
const _tPos = new Float32Array(MAX_SCRATCH_QUADS * 12);
const _tNorm = new Float32Array(MAX_SCRATCH_QUADS * 12);
const _tCol = new Float32Array(MAX_SCRATCH_QUADS * 12);
const _tPbr = new Float32Array(MAX_SCRATCH_QUADS * 12);
const _mask2D = new Uint16Array(CHUNK_DIM * CHUNK_DIM);
const _tmpCol = new THREE.Color();

function calcTerrainAO(s1, s2, corner) {
  if (s1 && s2) return 0;
  return 3 - (s1 + s2 + corner);
}

let _sharedDynamicIndexAttr = null;
function getSharedDynamicIndexAttr() {
  if (_sharedDynamicIndexAttr) return _sharedDynamicIndexAttr;
  const maxVerts = DYN_CHUNK_MAX_QUADS * 4;
  const arr = maxVerts > 65535
    ? new Uint32Array(DYN_CHUNK_MAX_QUADS * 6)
    : new Uint16Array(DYN_CHUNK_MAX_QUADS * 6);
  for (let q = 0; q < DYN_CHUNK_MAX_QUADS; q++) {
    const v = q * 4;
    const i = q * 6;
    arr[i] = v;
    arr[i + 1] = v + 1;
    arr[i + 2] = v + 2;
    arr[i + 3] = v;
    arr[i + 4] = v + 2;
    arr[i + 5] = v + 3;
  }
  _sharedDynamicIndexAttr = new THREE.BufferAttribute(arr, 1);
  return _sharedDynamicIndexAttr;
}

let _activeTerrainInstance = null;

export function getActiveVoxelTerrain() {
  return _activeTerrainInstance;
}

/**
 * Live 3D Ground Elevation Sampler (in pixels, `32px = 1m`) for `ep01_dragon_king`:
 * Returns exact top surface elevation of intact sidewalks (`+6.7px`), roads (`+3.4px`),
 * sloping voxel beach sand, OR deep excavated bomb craters (`down to -23.5px`)!
 */
export function getActiveVoxelGroundElevationPxAt(worldXPx, worldYPx) {
  if (!_activeTerrainInstance) return null;
  return _activeTerrainInstance.getGroundElevationPxAt(worldXPx, worldYPx);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function fastHash2D(gx, gz) {
  let h = (Math.imul(gx | 0, 374761393) + Math.imul(gz | 0, 668265263)) ^ 0x5BF03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function emitTerrainQuad(quadIdx, dir, slice, u, v, w, h, packedKey) {
  const matId = packedKey & 0xFF;
  const ao0 = (packedKey >>> 8) & 3;
  const ao1 = (packedKey >>> 10) & 3;
  const ao2 = (packedKey >>> 12) & 3;
  const ao3 = (packedKey >>> 14) & 3;

  const vOff = quadIdx * 12;
  const shade = DIR_SHADE[dir];
  const cBase = matId * 3;
  const rBase = TERRAIN_PALETTE_RGB[cBase] * shade;
  const gBase = TERRAIN_PALETTE_RGB[cBase + 1] * shade;
  const bBase = TERRAIN_PALETTE_RGB[cBase + 2] * shade;
  const nxF = DIR_NX[dir];
  const nyF = DIR_NY[dir];
  const nzF = DIR_NZ[dir];

  let p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z, p3x, p3y, p3z;
  if (dir === 0) {
    // +Z
    const zP = slice + 1;
    const xa = u, xb = u + w, ya = v, yb = v + h;
    p0x = xa; p0y = ya; p0z = zP;
    p1x = xb; p1y = ya; p1z = zP;
    p2x = xb; p2y = yb; p2z = zP;
    p3x = xa; p3y = yb; p3z = zP;
  } else if (dir === 1) {
    // -Z
    const zP = slice;
    const xa = u, xb = u + w, ya = v, yb = v + h;
    p0x = xb; p0y = ya; p0z = zP;
    p1x = xa; p1y = ya; p1z = zP;
    p2x = xa; p2y = yb; p2z = zP;
    p3x = xb; p3y = yb; p3z = zP;
  } else if (dir === 2) {
    // +X
    const xP = slice + 1;
    const za = u, zb = u + w, ya = v, yb = v + h;
    p0x = xP; p0y = ya; p0z = zb;
    p1x = xP; p1y = ya; p1z = za;
    p2x = xP; p2y = yb; p2z = za;
    p3x = xP; p3y = yb; p3z = zb;
  } else if (dir === 3) {
    // -X
    const xP = slice;
    const za = u, zb = u + w, ya = v, yb = v + h;
    p0x = xP; p0y = ya; p0z = za;
    p1x = xP; p1y = ya; p1z = zb;
    p2x = xP; p2y = yb; p2z = zb;
    p3x = xP; p3y = yb; p3z = za;
  } else {
    // +Y (dir === 4)
    const yP = slice + 1;
    const xa = u, xb = u + w, za = v, zb = v + h;
    p0x = xa; p0y = yP; p0z = zb;
    p1x = xb; p1y = yP; p1z = zb;
    p2x = xb; p2y = yP; p2z = za;
    p3x = xa; p3y = yP; p3z = za;
  }

  // Flip quad diagonal by rotating vertex order 1 step when (ao0 + ao2 < ao1 + ao3) to eliminate AO anisotropy!
  const flipDiag = (ao0 + ao2) < (ao1 + ao3);
  const f0 = TERRAIN_AO_CURVE[ao0];
  const f1 = TERRAIN_AO_CURVE[ao1];
  const f2 = TERRAIN_AO_CURVE[ao2];
  const f3 = TERRAIN_AO_CURVE[ao3];

  if (!flipDiag) {
    _tPos[vOff] = p0x;     _tPos[vOff + 1] = p0y;     _tPos[vOff + 2] = p0z;
    _tPos[vOff + 3] = p1x; _tPos[vOff + 4] = p1y;     _tPos[vOff + 5] = p1z;
    _tPos[vOff + 6] = p2x; _tPos[vOff + 7] = p2y;     _tPos[vOff + 8] = p2z;
    _tPos[vOff + 9] = p3x; _tPos[vOff + 10] = p3y;    _tPos[vOff + 11] = p3z;

    _tCol[vOff] = clamp(rBase * f0, 0, 1);     _tCol[vOff + 1] = clamp(gBase * f0, 0, 1);  _tCol[vOff + 2] = clamp(bBase * f0, 0, 1);
    _tCol[vOff + 3] = clamp(rBase * f1, 0, 1); _tCol[vOff + 4] = clamp(gBase * f1, 0, 1);  _tCol[vOff + 5] = clamp(bBase * f1, 0, 1);
    _tCol[vOff + 6] = clamp(rBase * f2, 0, 1); _tCol[vOff + 7] = clamp(gBase * f2, 0, 1);  _tCol[vOff + 8] = clamp(bBase * f2, 0, 1);
    _tCol[vOff + 9] = clamp(rBase * f3, 0, 1); _tCol[vOff + 10] = clamp(gBase * f3, 0, 1); _tCol[vOff + 11] = clamp(bBase * f3, 0, 1);
  } else {
    _tPos[vOff] = p1x;     _tPos[vOff + 1] = p1y;     _tPos[vOff + 2] = p1z;
    _tPos[vOff + 3] = p2x; _tPos[vOff + 4] = p2y;     _tPos[vOff + 5] = p2z;
    _tPos[vOff + 6] = p3x; _tPos[vOff + 7] = p3y;     _tPos[vOff + 8] = p3z;
    _tPos[vOff + 9] = p0x; _tPos[vOff + 10] = p0y;    _tPos[vOff + 11] = p0z;

    _tCol[vOff] = clamp(rBase * f1, 0, 1);     _tCol[vOff + 1] = clamp(gBase * f1, 0, 1);  _tCol[vOff + 2] = clamp(bBase * f1, 0, 1);
    _tCol[vOff + 3] = clamp(rBase * f2, 0, 1); _tCol[vOff + 4] = clamp(gBase * f2, 0, 1);  _tCol[vOff + 5] = clamp(bBase * f2, 0, 1);
    _tCol[vOff + 6] = clamp(rBase * f3, 0, 1); _tCol[vOff + 7] = clamp(gBase * f3, 0, 1);  _tCol[vOff + 8] = clamp(bBase * f3, 0, 1);
    _tCol[vOff + 9] = clamp(rBase * f0, 0, 1); _tCol[vOff + 10] = clamp(gBase * f0, 0, 1); _tCol[vOff + 11] = clamp(bBase * f0, 0, 1);
  }

  const pbrBase = matId * 3;
  const pR = TERRAIN_PBR_TABLE[pbrBase];
  const pM = TERRAIN_PBR_TABLE[pbrBase + 1];
  const pE = TERRAIN_PBR_TABLE[pbrBase + 2];
  for (let k = 0; k < 12; k += 3) {
    _tNorm[vOff + k] = nxF;
    _tNorm[vOff + k + 1] = nyF;
    _tNorm[vOff + k + 2] = nzF;
    _tPbr[vOff + k] = pR;
    _tPbr[vOff + k + 1] = pM;
    _tPbr[vOff + k + 2] = pE;
  }
}

function greedySweepMask(dimU, dimV, dir, slice, startQuadIdx, maxQuads) {
  let qIdx = startQuadIdx;
  for (let v = 0; v < dimV; v++) {
    const rowOff = v * dimU;
    for (let u = 0; u < dimU;) {
      const mat = _mask2D[rowOff + u];
      if (mat === 0) {
        u += 1;
        continue;
      }
      let w = 1;
      while (u + w < dimU && _mask2D[rowOff + u + w] === mat) w += 1;
      let h = 1;
      outerH: while (v + h < dimV) {
        const nextRow = (v + h) * dimU + u;
        for (let k = 0; k < w; k++) {
          if (_mask2D[nextRow + k] !== mat) break outerH;
        }
        h += 1;
      }
      if (qIdx < maxQuads) {
        emitTerrainQuad(qIdx, dir, slice, u, v, w, h, mat);
        qIdx += 1;
      }
      for (let dv = 0; dv < h; dv++) {
        const clr = (v + dv) * dimU + u;
        for (let du = 0; du < w; du++) _mask2D[clr + du] = 0;
      }
      u += w;
    }
  }
  return qIdx;
}

export class VoxelWorldTerrain3D {
  constructor(worldGroup) {
    this.root = new THREE.Group();
    this.root.name = 'DestructibleMultiStrataVoxelTerrain3D';
    if (worldGroup) worldGroup.add(this.root);

    // Unified PBR Micro-Voxel Material (subDiv=3 -> 5.5cm visual paver/sand grain + normal-perturbed micro-chamfer!)
    this.material = createMicroVoxelBevelMaterial({
      subDiv: 3.0,
      brickBond: false,
      roughness: 0.84,
      metalness: 0.04,
      envMapIntensity: 0.95,
      useVertexPbr: true,
      bevelStrength: 0.20,
      cacheKey: 'ep05_voxel_terrain_pbr_v4',
    });

    this.topY = new Int8Array(GRID_XZ * GRID_XZ);
    this.topY.fill(-1);
    this.chunks = new Array(CHUNKS_PER_AXIS * CHUNKS_PER_AXIS).fill(null);
    this.dirtyChunks = new Set();
    this.damagedChunkIndices = new Set();

    // Queued subterranean gas-main chain explosions!
    this._queuedGasBlasts = [];
    this._gasCellCooldowns = new Map();
    this.totalCarvedVoxels = 0;

    this._generateAllIslandChunks();
    _activeTerrainInstance = this;
  }

  /**
   * Procedurally synthesizes the 10-layer geological column at global voxel `(gx, gz)`.
   * Writes layers `0..top` into `chunkCells` at `colOffset = lx + CHUNK_DIM * lz`, and returns `top` (`-1` if deep ocean).
   */
  _populateColumn(gx, gz, chunkCells, colOffset, chunkBuildings = null) {
    const wxM = ORIGIN_XM + (gx + 0.5) * CELL_XZ;
    const wzM = ORIGIN_ZM + (gz + 0.5) * CELL_XZ;
    const xPx = wxM * PX_PER_M;
    const yPx = wzM * PX_PER_M;

    const dxPx = xPx - ISLAND_CENTER_X;
    const dyPx = yPx - ISLAND_CENTER_Y;
    const rPx = Math.hypot(dxPx, dyPx);
    const theta = Math.atan2(dyPx, dxPx);
    const shoreRPx = getCircularShoreRadiusPx(theta);

    // Beyond shallow surf apron -> leave open for deep animated ocean!
    if (rPx > shoreRPx + 128) {
      return -1;
    }

    const hNoise = fastHash2D(gx, gz);
    let topLayer = 9;
    let surfaceMat = MAT_SIDEWALK_LIGHT;
    let subMatA = MAT_DIRT_SOIL;
    let subMatB = MAT_CLAY_SUBSOIL;
    let hasGasPipe = false;
    let hasGoldVein = false;

    if (rPx > R_CITY_APRON_EDGE) {
      // ==================== 360° STEPPED VOXEL GOLDEN BEACH & SHALLOW SANDBAR ====================
      const spanPx = Math.max(48, shoreRPx - R_CITY_APRON_EDGE);
      const u = (rPx - R_CITY_APRON_EDGE) / spanPx; // 0 at seawall -> 1.0 at surf line -> >1 shallow sandbar
      const duneWave = Math.sin(theta * 9.0 + rPx * 0.012) * 0.32;
      if (u >= 1.0) {
        topLayer = u > 1.18 ? 1 : 2;
        surfaceMat = MAT_SAND_WET;
      } else {
        const rawTop = 8.4 - u * 6.2 + (u > 0.15 && u < 0.78 ? duneWave : 0);
        topLayer = clamp(Math.round(rawTop), 2, 8);
        surfaceMat = u > 0.84 ? MAT_SAND_WET : ((hNoise > 0.56 || duneWave > 0.12) ? MAT_SAND_DUNE : MAT_SAND_GOLD);
      }
      subMatA = MAT_SAND_GOLD;
      subMatB = MAT_SANDSTONE;
      hasGoldVein = (u < 0.55) && (fastHash2D(gx >> 2, gz >> 2) > 0.90);
    } else {
      // ==================== CIRCULAR CITY PLATE: ROADS, SIDEWALKS, PARKS & CITADEL PLAZA ====================
      // Check 4 concentric ring boulevards
      let onRingRoad = false;
      let ringCenterDist = 9999;
      let activeRingHalfW = 74;
      for (let i = 0; i < RING_ROADS.length; i++) {
        const rr = RING_ROADS[i];
        const dRing = Math.abs(rPx - rr.radiusPx);
        if (dRing <= rr.halfWidthPx) {
          onRingRoad = true;
          if (dRing < ringCenterDist) {
            ringCenterDist = dRing;
            activeRingHalfW = rr.halfWidthPx;
          }
        } else if (dRing < ringCenterDist) {
          ringCenterDist = dRing;
        }
      }

      // Check 8 radial avenues (`k * 45°`, starting outside central spire `r >= 368px`)
      let onRadialRoad = false;
      let radialCenterDist = 9999;
      let radialAlongDist = 0;
      if (rPx >= 368 && rPx <= R_COASTAL_PROMENADE + 64) {
        for (let k = 0; k < 4; k++) {
          const ang = (k * Math.PI) / 4;
          const nx = -Math.sin(ang);
          const ny = Math.cos(ang);
          const perp = Math.abs(dxPx * nx + dyPx * ny);
          if (perp < radialCenterDist) {
            radialCenterDist = perp;
            radialAlongDist = Math.abs(dxPx * Math.cos(ang) + dyPx * Math.sin(ang));
          }
          if (perp <= RADIAL_ROAD_HALF_W_PX) {
            onRadialRoad = true;
          }
        }
      }

      if (onRingRoad || onRadialRoad) {
        // Recessed Asphalt Boulevard (`iy = 8`, 10.5cm below raised voxel sidewalks!)
        topLayer = 8;
        subMatA = MAT_GRAVEL_BASE;
        subMatB = MAT_SUB_CONCRETE;

        // Buried Pressurized Municipal Gas Mains right beneath every boulevard centerline!
        if ((onRingRoad && ringCenterDist <= 18) || (onRadialRoad && radialCenterDist <= 18)) {
          hasGasPipe = true;
        }

        // Crisp 3D Voxel Road Markings: Zebra Crosswalks, Double-Yellow Centerlines & Lane Dashes!
        const nearIntersection = onRingRoad && onRadialRoad;
        const onCrosswalkBand = (
          (onRadialRoad && !onRingRoad && ringCenterDist <= activeRingHalfW + 38 && ringCenterDist > activeRingHalfW + 6) ||
          (onRingRoad && !onRadialRoad && radialCenterDist <= RADIAL_ROAD_HALF_W_PX + 38 && radialCenterDist > RADIAL_ROAD_HALF_W_PX + 6)
        );

        if (onCrosswalkBand) {
          const stripeCoord = onRadialRoad ? radialCenterDist : ringCenterDist;
          surfaceMat = (((stripeCoord / 14) | 0) % 2 === 0) ? MAT_ROAD_WHITE : MAT_ASPHALT;
        } else if (!nearIntersection && onRingRoad && ringCenterDist <= 6.5) {
          surfaceMat = MAT_ROAD_YELLOW;
        } else if (!nearIntersection && onRadialRoad && radialCenterDist <= 6.5) {
          surfaceMat = MAT_ROAD_YELLOW;
        } else if (!nearIntersection && onRingRoad && Math.abs(ringCenterDist - 38) <= 4.2 && (((Math.round(theta * 48) % 3) + 3) % 3 === 0)) {
          surfaceMat = MAT_ROAD_WHITE;
        } else if (!nearIntersection && onRadialRoad && Math.abs(radialCenterDist - 42) <= 4.2 && (((radialAlongDist / 36) | 0) % 3 === 0)) {
          surfaceMat = MAT_ROAD_WHITE;
        } else {
          const macroW = Math.sin(wxM * 0.17 + wzM * 0.11) * Math.cos(wxM * 0.09 - wzM * 0.15)
            + Math.sin((wxM - wzM) * 0.23) * 0.35;
          if (macroW > 0.76) {
            surfaceMat = MAT_ASPHALT_WET;
          } else if (macroW > 0.18 || hNoise > 0.74) {
            surfaceMat = MAT_ASPHALT_WEAR;
          } else {
            surfaceMat = MAT_ASPHALT;
          }
        }
      } else {
        // Raised City Terrace (`iy = 9`, +0.21m with real 3D stepped voxel curbs!)
        topLayer = 9;
        const nearRoadCurb = (ringCenterDist <= activeRingHalfW + 13) || (rPx >= 360 && radialCenterDist <= RADIAL_ROAD_HALF_W_PX + 13);
        const onBlindPath = !nearRoadCurb && (
          (ringCenterDist > activeRingHalfW + 22 && ringCenterDist <= activeRingHalfW + 31) ||
          (rPx >= 380 && radialCenterDist > RADIAL_ROAD_HALF_W_PX + 22 && radialCenterDist <= RADIAL_ROAD_HALF_W_PX + 31)
        );

        if (rPx <= R_CITADEL_PLAZA) {
          // Imperial 10,000-Floor Citadel Obsidian & 24K Gold Compass Plaza!
          const ringBand = Math.abs(rPx - 250) <= 14 || Math.abs(rPx - 420) <= 16 || Math.abs(rPx - (R_CITADEL_PLAZA - 14)) <= 12;
          const starSpoke = Math.abs(Math.sin(theta * 8.0)) * rPx < 16;
          surfaceMat = (ringBand || starSpoke) ? MAT_PLAZA_GOLD : MAT_PLAZA_SLATE;
          subMatA = MAT_SUB_CONCRETE;
          subMatB = MAT_SUB_CONCRETE;
          hasGoldVein = fastHash2D(gx >> 2, gz >> 2) > 0.62;
        } else if (rPx >= R_COASTAL_PROMENADE + 76) {
          // Outer 360° White Granite Coastal Seawall Apron
          surfaceMat = nearRoadCurb ? MAT_TACTILE_GOLD : MAT_SEAWALL_STONE;
          subMatA = MAT_GRAVEL_BASE;
          subMatB = MAT_SANDSTONE;
        } else if (rPx > R_CITADEL_PLAZA && rPx < R_RING_ROAD_INNER - 76) {
          // Emerald Inner Guardian Park Lawn Ring (3D Voxel Turf + Wildflower Clusters!)
          if (nearRoadCurb) {
            surfaceMat = MAT_SEAWALL_STONE;
          } else if (hNoise > 0.94) {
            surfaceMat = MAT_GRASS_FLOWER;
          } else {
            surfaceMat = (((gx >> 1) + (gz >> 1)) & 1) === 0 ? MAT_GRASS_LUSH : MAT_GRASS_BRIGHT;
          }
          subMatA = MAT_DIRT_SOIL;
          subMatB = MAT_CLAY_SUBSOIL;
          hasGoldVein = fastHash2D(gx >> 2, gz >> 2) > 0.74;
        } else {
          // Concentric Ring 1–3 Urban Sidewalks, Archetype Lot Aprons & Pocket-Park Green Beds!
          let lotMat = 0;
          let inAnyLotZone = false;
          if (chunkBuildings && chunkBuildings.length > 0) {
            for (let bi = 0; bi < chunkBuildings.length; bi++) {
              const b = chunkBuildings[bi];
              const ox = Math.max(b.x - xPx, 0, xPx - (b.x + b.w));
              const oy = Math.max(b.y - yPx, 0, yPx - (b.y + b.d));
              const edgeDist = Math.max(ox, oy);
              if (edgeDist <= 42) {
                inAnyLotZone = true;
                const arch = b.archType || 'coastal_shophouse';
                const isTower = arch === 'setback_glass_tower' || arch === 'artdeco_bank_tower';
                const isApt = arch === 'east_asian_apartment';
                if (edgeDist <= 6) {
                  lotMat = MAT_SIDEWALK_SHADE;
                } else if (edgeDist >= 36) {
                  lotMat = isTower ? MAT_PLAZA_SLATE : MAT_SEAWALL_STONE;
                } else if (isTower) {
                  const goldTrim = edgeDist >= 22 && edgeDist <= 26;
                  lotMat = goldTrim ? MAT_TACTILE_GOLD : (((gx + gz) & 2) === 0 ? MAT_PLAZA_SLATE : MAT_SUB_CONCRETE);
                } else if (isApt) {
                  // Residential brick courtyard with green lawn side strips!
                  const onSideStrip = ox >= 10 && ox <= 34 && oy === 0;
                  if (onSideStrip) {
                    lotMat = hNoise > 0.90 ? MAT_GRASS_FLOWER : ((((gx >> 1) + (gz >> 1)) & 1) === 0 ? MAT_GRASS_LUSH : MAT_GRASS_BRIGHT);
                  } else {
                    const brickBond = ((((gx >> 1) + ((gz >> 1) & 1)) + gz) & 3) === 0;
                    lotMat = brickBond ? MAT_CLAY_SUBSOIL : MAT_SANDSTONE;
                  }
                } else {
                  // Coastal shophouse / corner cafe warm sandstone forecourt pavers
                  const paver = (((gx >> 1) + (gz >> 1)) & 1) === 0;
                  lotMat = paver ? MAT_SANDSTONE : MAT_SIDEWALK_WARM;
                }
                break;
              }
            }
          }

          if (nearRoadCurb) {
            surfaceMat = MAT_SEAWALL_STONE;
          } else if (onBlindPath) {
            surfaceMat = MAT_TACTILE_GOLD;
          } else if (lotMat) {
            surfaceMat = lotMat;
          } else {
            // Framed Pocket-Park Grass Beds in Inter-Building Gaps (away from road curbs & lot aprons!)
            const farFromRoad = (ringCenterDist > activeRingHalfW + 38) && (rPx < 360 || radialCenterDist > RADIAL_ROAD_HALF_W_PX + 38);
            const pocketCurb = (ringCenterDist > activeRingHalfW + 32) && (rPx < 360 || radialCenterDist > RADIAL_ROAD_HALF_W_PX + 32);
            if (!inAnyLotZone && farFromRoad && rPx < 2280) {
              surfaceMat = hNoise > 0.93 ? MAT_GRASS_FLOWER : ((((gx >> 1) + (gz >> 1)) & 1) === 0 ? MAT_GRASS_LUSH : MAT_GRASS_BRIGHT);
            } else if (!inAnyLotZone && pocketCurb && rPx < 2280) {
              surfaceMat = MAT_SEAWALL_STONE;
            } else {
              const tileChecker = (((gx >> 1) + (gz >> 1)) & 1) === 0;
              surfaceMat = tileChecker ? MAT_SIDEWALK_LIGHT : MAT_SIDEWALK_WARM;
            }
          }
          subMatA = MAT_GRAVEL_BASE;
          subMatB = MAT_DIRT_SOIL;
          hasGoldVein = fastHash2D(gx >> 2, gz >> 2) > 0.78;
        }
      }
    }

    // Fill vertical strata `iy = 0 .. topLayer`
    chunkCells[colOffset] = MAT_ABYSS_ROCK; // iy = 0 indestructible floor
    if (topLayer >= 1) {
      chunkCells[colOffset + CHUNK_SLICE] = topLayer === 1 ? surfaceMat : MAT_WATER_TABLE;
    }
    for (let iy = 2; iy <= topLayer; iy++) {
      let mat;
      if (iy === topLayer) {
        mat = surfaceMat;
      } else if (iy >= topLayer - 1) {
        mat = subMatA;
      } else if (iy === 5 && hasGasPipe) {
        mat = MAT_GAS_PIPE;
      } else if ((iy === 4 || iy === 5) && hasGoldVein) {
        mat = MAT_GOLD_VEIN;
      } else if (iy >= 5) {
        mat = subMatB;
      } else if (iy === 4) {
        mat = MAT_SUB_CONCRETE;
      } else {
        const innerCore = rPx < 1450 && fastHash2D(gx >> 1, (gz >> 1) + iy * 31) > 0.80;
        mat = innerCore ? MAT_MAGMA_CORE : MAT_BASALT;
      }
      chunkCells[colOffset + iy * CHUNK_SLICE] = mat;
    }

    return topLayer;
  }

  _generateAllIslandChunks() {
    for (let cz = 0; cz < CHUNKS_PER_AXIS; cz++) {
      for (let cx = 0; cx < CHUNKS_PER_AXIS; cx++) {
        this._buildSingleChunkData(cx, cz);
      }
    }
    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      if (ch) this._rebuildChunkMesh(ch, false);
    }
  }

  _buildSingleChunkData(cx, cz) {
    const cIdx = cx + cz * CHUNKS_PER_AXIS;
    const gx0 = cx * CHUNK_DIM;
    const gz0 = cz * CHUNK_DIM;

    // Quick bounding-circle check against max island + surf radius (`107.5m`)
    const centerXM = ORIGIN_XM + (gx0 + CHUNK_DIM * 0.5) * CELL_XZ;
    const centerZM = ORIGIN_ZM + (gz0 + CHUNK_DIM * 0.5) * CELL_XZ;
    const halfDiagM = CHUNK_DIM * CELL_XZ * 0.72;
    const distCenterM = Math.hypot(centerXM - 120.0, centerZM - 120.0);
    if (distCenterM - halfDiagM > 108.0) {
      this.chunks[cIdx] = null;
      return null;
    }

    const existing = this.chunks[cIdx];
    const cells = existing ? existing.cells : new Uint8Array(CHUNK_VOL);
    if (existing) cells.fill(0);

    // Pre-filter radial buildings overlapping this 8m x 8m chunk (+50px lot apron margin) for O(1) column lookup!
    const cMinX = (ORIGIN_XM + gx0 * CELL_XZ) * PX_PER_M - 52;
    const cMaxX = (ORIGIN_XM + (gx0 + CHUNK_DIM) * CELL_XZ) * PX_PER_M + 52;
    const cMinY = (ORIGIN_ZM + gz0 * CELL_XZ) * PX_PER_M - 52;
    const cMaxY = (ORIGIN_ZM + (gz0 + CHUNK_DIM) * CELL_XZ) * PX_PER_M + 52;
    const allBldgs = buildCircularRadialBuildings();
    let chunkBuildings = null;
    for (let bi = 0; bi < allBldgs.length; bi++) {
      const b = allBldgs[bi];
      if (b.x + b.w >= cMinX && b.x <= cMaxX && b.y + b.d >= cMinY && b.y <= cMaxY) {
        if (!chunkBuildings) chunkBuildings = [];
        chunkBuildings.push(b);
      }
    }

    let anyLand = false;
    for (let lz = 0; lz < CHUNK_DIM; lz++) {
      const gz = gz0 + lz;
      const gRow = gz * GRID_XZ;
      const cRow = lz * CHUNK_DIM;
      for (let lx = 0; lx < CHUNK_DIM; lx++) {
        const gx = gx0 + lx;
        const top = this._populateColumn(gx, gz, cells, cRow + lx, chunkBuildings);
        this.topY[gRow + gx] = top;
        if (top >= 0) anyLand = true;
      }
    }

    if (!anyLand) {
      if (existing?.mesh) {
        this.root.remove(existing.mesh);
        existing.geo?.dispose?.();
      }
      this.chunks[cIdx] = null;
      return null;
    }

    if (existing) {
      return existing;
    }

    const chunk = {
      index: cIdx,
      cx,
      cz,
      gx0,
      gz0,
      worldXM: ORIGIN_XM + gx0 * CELL_XZ,
      worldZM: ORIGIN_ZM + gz0 * CELL_XZ,
      cells,
      mesh: null,
      geo: null,
      isDynamic: false,
      quadCount: 0,
    };
    this.chunks[cIdx] = chunk;
    return chunk;
  }

  _getGlobalVox(gx, iy, gz) {
    if (gx < 0 || gx >= GRID_XZ || gz < 0 || gz >= GRID_XZ || iy < 0 || iy >= NY) return MAT_AIR;
    const cx = (gx / CHUNK_DIM) | 0;
    const cz = (gz / CHUNK_DIM) | 0;
    const ch = this.chunks[cx + cz * CHUNKS_PER_AXIS];
    if (!ch) return MAT_AIR;
    const lx = gx - ch.gx0;
    const lz = gz - ch.gz0;
    return ch.cells[lx + CHUNK_DIM * lz + CHUNK_SLICE * iy];
  }

  _rebuildChunkMesh(chunk, forceDynamic = false) {
    const { cx, cz, cells, gx0, gz0 } = chunk;
    const chXP = cx + 1 < CHUNKS_PER_AXIS ? this.chunks[chunk.index + 1] : null;
    const chXN = cx > 0 ? this.chunks[chunk.index - 1] : null;
    const chZP = cz + 1 < CHUNKS_PER_AXIS ? this.chunks[chunk.index + CHUNKS_PER_AXIS] : null;
    const chZN = cz > 0 ? this.chunks[chunk.index - CHUNKS_PER_AXIS] : null;

    const maxQ = (forceDynamic || chunk.isDynamic) ? DYN_CHUNK_MAX_QUADS : MAX_SCRATCH_QUADS;
    let quadCount = 0;

    // Fast chunk-local + cross-chunk occupancy lookup for 4-neighbor baked terrain AO
    const isOcc = (lx, iy, lz) => {
      if (iy < 0) return 1;
      if (iy >= NY) return 0;
      if (lx >= 0 && lx < CHUNK_DIM && lz >= 0 && lz < CHUNK_DIM) {
        return cells[lx + CHUNK_DIM * lz + CHUNK_SLICE * iy] !== 0 ? 1 : 0;
      }
      return this._getGlobalVox(gx0 + lx, iy, gz0 + lz) !== 0 ? 1 : 0;
    };
    const packAO = (m, a0, a1, a2, a3) => m | (a0 << 8) | (a1 << 10) | (a2 << 12) | (a3 << 14);

    // 1. +Y Horizontal Top Faces (dir = 4): u = lx (0..47), v = lz (0..47)
    for (let iy = 0; iy < NY; iy++) {
      let anyTop = false;
      const yOff = iy * CHUNK_SLICE;
      const hasAbove = iy + 1 < NY;
      const yUp = iy + 1;
      for (let lz = 0; lz < CHUNK_DIM; lz++) {
        const row = lz * CHUNK_DIM;
        const base = yOff + row;
        for (let lx = 0; lx < CHUNK_DIM; lx++) {
          const m = cells[base + lx];
          if (m !== 0 && (!hasAbove || cells[base + CHUNK_SLICE + lx] === 0)) {
            if (!hasAbove) {
              _mask2D[row + lx] = m | 0xFF00;
            } else {
              const sXN = isOcc(lx - 1, yUp, lz);
              const sXP = isOcc(lx + 1, yUp, lz);
              const sZN = isOcc(lx, yUp, lz - 1);
              const sZP = isOcc(lx, yUp, lz + 1);
              const a0 = calcTerrainAO(sXN, sZP, isOcc(lx - 1, yUp, lz + 1));
              const a1 = calcTerrainAO(sXP, sZP, isOcc(lx + 1, yUp, lz + 1));
              const a2 = calcTerrainAO(sXP, sZN, isOcc(lx + 1, yUp, lz - 1));
              const a3 = calcTerrainAO(sXN, sZN, isOcc(lx - 1, yUp, lz - 1));
              _mask2D[row + lx] = packAO(m, a0, a1, a2, a3);
            }
            anyTop = true;
          } else {
            _mask2D[row + lx] = 0;
          }
        }
      }
      if (anyTop) {
        quadCount = greedySweepMask(CHUNK_DIM, CHUNK_DIM, 4, iy, quadCount, maxQ);
      }
    }

    // 2. +Z (dir = 0) & -Z (dir = 1) Vertical Crater/Curb Walls: u = lx (0..47), v = iy (0..NY-1)
    for (let lz = 0; lz < CHUNK_DIM; lz++) {
      let anyP = false;
      let anyN = false;
      const zRow = lz * CHUNK_DIM;
      const zP = lz + 1;
      const zN = lz - 1;

      for (let iy = 0; iy < NY; iy++) {
        const yOff = iy * CHUNK_SLICE;
        const base = yOff + zRow;
        const mRow = iy * CHUNK_DIM;
        for (let lx = 0; lx < CHUNK_DIM; lx++) {
          const m = cells[base + lx];
          let exposedP = false;
          if (m !== 0) {
            if (zP < CHUNK_DIM) exposedP = cells[base + CHUNK_DIM + lx] === 0;
            else if (chZP) exposedP = chZP.cells[yOff + lx] === 0;
            else exposedP = true;
          }
          if (exposedP) {
            const sXN = isOcc(lx - 1, iy, zP);
            const sXP = isOcc(lx + 1, iy, zP);
            const sYN = isOcc(lx, iy - 1, zP);
            const sYP = isOcc(lx, iy + 1, zP);
            const a0 = calcTerrainAO(sXN, sYN, isOcc(lx - 1, iy - 1, zP));
            const a1 = calcTerrainAO(sXP, sYN, isOcc(lx + 1, iy - 1, zP));
            const a2 = calcTerrainAO(sXP, sYP, isOcc(lx + 1, iy + 1, zP));
            const a3 = calcTerrainAO(sXN, sYP, isOcc(lx - 1, iy + 1, zP));
            _mask2D[mRow + lx] = packAO(m, a0, a1, a2, a3);
            anyP = true;
          } else {
            _mask2D[mRow + lx] = 0;
          }
        }
      }
      if (anyP) quadCount = greedySweepMask(CHUNK_DIM, NY, 0, lz, quadCount, maxQ);

      for (let iy = 0; iy < NY; iy++) {
        const yOff = iy * CHUNK_SLICE;
        const base = yOff + zRow;
        const mRow = iy * CHUNK_DIM;
        const nbZRow = (CHUNK_DIM - 1) * CHUNK_DIM;
        for (let lx = 0; lx < CHUNK_DIM; lx++) {
          const m = cells[base + lx];
          let exposedN = false;
          if (m !== 0) {
            if (lz > 0) exposedN = cells[base - CHUNK_DIM + lx] === 0;
            else if (chZN) exposedN = chZN.cells[yOff + nbZRow + lx] === 0;
            else exposedN = true;
          }
          if (exposedN) {
            const sXN = isOcc(lx - 1, iy, zN);
            const sXP = isOcc(lx + 1, iy, zN);
            const sYN = isOcc(lx, iy - 1, zN);
            const sYP = isOcc(lx, iy + 1, zN);
            const a0 = calcTerrainAO(sXP, sYN, isOcc(lx + 1, iy - 1, zN));
            const a1 = calcTerrainAO(sXN, sYN, isOcc(lx - 1, iy - 1, zN));
            const a2 = calcTerrainAO(sXN, sYP, isOcc(lx - 1, iy + 1, zN));
            const a3 = calcTerrainAO(sXP, sYP, isOcc(lx + 1, iy + 1, zN));
            _mask2D[mRow + lx] = packAO(m, a0, a1, a2, a3);
            anyN = true;
          } else {
            _mask2D[mRow + lx] = 0;
          }
        }
      }
      if (anyN) quadCount = greedySweepMask(CHUNK_DIM, NY, 1, lz, quadCount, maxQ);
    }

    // 3. +X (dir = 2) & -X (dir = 3) Vertical Crater/Curb Walls: u = lz (0..47), v = iy (0..NY-1)
    for (let lx = 0; lx < CHUNK_DIM; lx++) {
      let anyP = false;
      let anyN = false;
      const xP = lx + 1;
      const xN = lx - 1;

      for (let iy = 0; iy < NY; iy++) {
        const yOff = iy * CHUNK_SLICE;
        const mRow = iy * CHUNK_DIM;
        for (let lz = 0; lz < CHUNK_DIM; lz++) {
          const zOff = lz * CHUNK_DIM;
          const idx = yOff + zOff + lx;
          const m = cells[idx];
          let exposedP = false;
          if (m !== 0) {
            if (xP < CHUNK_DIM) exposedP = cells[idx + 1] === 0;
            else if (chXP) exposedP = chXP.cells[yOff + zOff] === 0;
            else exposedP = true;
          }
          if (exposedP) {
            const sZN = isOcc(xP, iy, lz - 1);
            const sZP = isOcc(xP, iy, lz + 1);
            const sYN = isOcc(xP, iy - 1, lz);
            const sYP = isOcc(xP, iy + 1, lz);
            const a0 = calcTerrainAO(sZP, sYN, isOcc(xP, iy - 1, lz + 1));
            const a1 = calcTerrainAO(sZN, sYN, isOcc(xP, iy - 1, lz - 1));
            const a2 = calcTerrainAO(sZN, sYP, isOcc(xP, iy + 1, lz - 1));
            const a3 = calcTerrainAO(sZP, sYP, isOcc(xP, iy + 1, lz + 1));
            _mask2D[mRow + lz] = packAO(m, a0, a1, a2, a3);
            anyP = true;
          } else {
            _mask2D[mRow + lz] = 0;
          }
        }
      }
      if (anyP) quadCount = greedySweepMask(CHUNK_DIM, NY, 2, lx, quadCount, maxQ);

      for (let iy = 0; iy < NY; iy++) {
        const yOff = iy * CHUNK_SLICE;
        const mRow = iy * CHUNK_DIM;
        for (let lz = 0; lz < CHUNK_DIM; lz++) {
          const zOff = lz * CHUNK_DIM;
          const idx = yOff + zOff + lx;
          const m = cells[idx];
          let exposedN = false;
          if (m !== 0) {
            if (lx > 0) exposedN = cells[idx - 1] === 0;
            else if (chXN) exposedN = chXN.cells[yOff + zOff + (CHUNK_DIM - 1)] === 0;
            else exposedN = true;
          }
          if (exposedN) {
            const sZN = isOcc(xN, iy, lz - 1);
            const sZP = isOcc(xN, iy, lz + 1);
            const sYN = isOcc(xN, iy - 1, lz);
            const sYP = isOcc(xN, iy + 1, lz);
            const a0 = calcTerrainAO(sZN, sYN, isOcc(xN, iy - 1, lz - 1));
            const a1 = calcTerrainAO(sZP, sYN, isOcc(xN, iy - 1, lz + 1));
            const a2 = calcTerrainAO(sZP, sYP, isOcc(xN, iy + 1, lz + 1));
            const a3 = calcTerrainAO(sZN, sYP, isOcc(xN, iy + 1, lz - 1));
            _mask2D[mRow + lz] = packAO(m, a0, a1, a2, a3);
            anyN = true;
          } else {
            _mask2D[mRow + lz] = 0;
          }
        }
      }
      if (anyN) quadCount = greedySweepMask(CHUNK_DIM, NY, 3, lx, quadCount, maxQ);
    }

    chunk.quadCount = quadCount;
    const floatCount = quadCount * 12;

    if ((forceDynamic || chunk.isDynamic) && !chunk.isDynamic) {
      // One-time upgrade from compact static geometry to preallocated DynamicDrawUsage VBO!
      const oldGeo = chunk.geo;
      const dynGeo = new THREE.BufferGeometry();
      const maxFloats = DYN_CHUNK_MAX_QUADS * 12;
      const pAttr = new THREE.BufferAttribute(new Float32Array(maxFloats), 3);
      pAttr.setUsage(THREE.DynamicDrawUsage);
      const nAttr = new THREE.BufferAttribute(new Float32Array(maxFloats), 3);
      nAttr.setUsage(THREE.DynamicDrawUsage);
      const cAttr = new THREE.BufferAttribute(new Float32Array(maxFloats), 3);
      cAttr.setUsage(THREE.DynamicDrawUsage);
      const pbrAttr = new THREE.BufferAttribute(new Float32Array(maxFloats), 3);
      pbrAttr.setUsage(THREE.DynamicDrawUsage);
      dynGeo.setAttribute('position', pAttr);
      dynGeo.setAttribute('normal', nAttr);
      dynGeo.setAttribute('color', cAttr);
      dynGeo.setAttribute('aPbr', pbrAttr);
      dynGeo.setIndex(getSharedDynamicIndexAttr());
      dynGeo.boundingSphere = new THREE.Sphere(
        new THREE.Vector3(CHUNK_DIM * 0.5, NY * 0.5, CHUNK_DIM * 0.5),
        CHUNK_DIM * 0.78
      );
      chunk.geo = dynGeo;
      chunk.isDynamic = true;
      if (chunk.mesh) chunk.mesh.geometry = dynGeo;
      if (oldGeo) oldGeo.dispose();
    }

    if (chunk.isDynamic) {
      const geo = chunk.geo;
      if (floatCount > 0) {
        geo.attributes.position.array.set(_tPos.subarray(0, floatCount), 0);
        geo.attributes.normal.array.set(_tNorm.subarray(0, floatCount), 0);
        geo.attributes.color.array.set(_tCol.subarray(0, floatCount), 0);
        geo.attributes.aPbr.array.set(_tPbr.subarray(0, floatCount), 0);

        geo.attributes.position.clearUpdateRanges?.();
        geo.attributes.position.addUpdateRange?.(0, floatCount);
        geo.attributes.position.needsUpdate = true;

        geo.attributes.normal.clearUpdateRanges?.();
        geo.attributes.normal.addUpdateRange?.(0, floatCount);
        geo.attributes.normal.needsUpdate = true;

        geo.attributes.color.clearUpdateRanges?.();
        geo.attributes.color.addUpdateRange?.(0, floatCount);
        geo.attributes.color.needsUpdate = true;

        geo.attributes.aPbr.clearUpdateRanges?.();
        geo.attributes.aPbr.addUpdateRange?.(0, floatCount);
        geo.attributes.aPbr.needsUpdate = true;
      }
      geo.setDrawRange(0, quadCount * 6);
    } else {
      // Compact static BufferGeometry for untouched chunks at startup / Prestige restore
      const oldGeo = chunk.geo;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(_tPos.slice(0, floatCount), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(_tNorm.slice(0, floatCount), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(_tCol.slice(0, floatCount), 3));
      geo.setAttribute('aPbr', new THREE.BufferAttribute(_tPbr.slice(0, floatCount), 3));

      const vertCount = quadCount * 4;
      const idxArr = vertCount > 65535 ? new Uint32Array(quadCount * 6) : new Uint16Array(quadCount * 6);
      for (let q = 0; q < quadCount; q++) {
        const v = q * 4;
        const idx = q * 6;
        idxArr[idx] = v;
        idxArr[idx + 1] = v + 1;
        idxArr[idx + 2] = v + 2;
        idxArr[idx + 3] = v;
        idxArr[idx + 4] = v + 2;
        idxArr[idx + 5] = v + 3;
      }
      geo.setIndex(new THREE.BufferAttribute(idxArr, 1));
      geo.boundingSphere = new THREE.Sphere(
        new THREE.Vector3(CHUNK_DIM * 0.5, NY * 0.5, CHUNK_DIM * 0.5),
        CHUNK_DIM * 0.78
      );
      chunk.geo = geo;

      if (!chunk.mesh) {
        const mesh = new THREE.Mesh(geo, this.material);
        mesh.position.set(chunk.worldXM, ORIGIN_YM, chunk.worldZM);
        mesh.scale.set(CELL_XZ, CELL_Y, CELL_XZ);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        mesh.userData.skipNormalPass = true;
        this.root.add(mesh);
        chunk.mesh = mesh;
      } else {
        chunk.mesh.geometry = geo;
      }
      if (oldGeo) oldGeo.dispose();
    }

    if (chunk.mesh) {
      chunk.mesh.visible = quadCount > 0;
    }
  }

  _markChunkAndBorderDirty(gx, gz) {
    const cx = (gx / CHUNK_DIM) | 0;
    const cz = (gz / CHUNK_DIM) | 0;
    if (cx < 0 || cx >= CHUNKS_PER_AXIS || cz < 0 || cz >= CHUNKS_PER_AXIS) return;
    const cIdx = cx + cz * CHUNKS_PER_AXIS;
    this.dirtyChunks.add(cIdx);
    this.damagedChunkIndices.add(cIdx);

    const lx = gx - cx * CHUNK_DIM;
    const lz = gz - cz * CHUNK_DIM;
    if (lx === 0 && cx > 0) this.dirtyChunks.add(cIdx - 1);
    else if (lx === CHUNK_DIM - 1 && cx + 1 < CHUNKS_PER_AXIS) this.dirtyChunks.add(cIdx + 1);
    if (lz === 0 && cz > 0) this.dirtyChunks.add(cIdx - CHUNKS_PER_AXIS);
    else if (lz === CHUNK_DIM - 1 && cz + 1 < CHUNKS_PER_AXIS) this.dirtyChunks.add(cIdx + CHUNKS_PER_AXIS);
  }

  flushDirtyChunks(maxPerFrame = 8) {
    if (this.dirtyChunks.size === 0) return 0;
    let processed = 0;
    for (const cIdx of this.dirtyChunks) {
      this.dirtyChunks.delete(cIdx);
      const ch = this.chunks[cIdx];
      if (ch) {
        this._rebuildChunkMesh(ch, true);
        processed += 1;
        if (processed >= maxPerFrame) break;
      }
    }
    return processed;
  }

  /**
   * Collects exact world-space positions `[wxM, wzM, isFlower, surfaceYM]` of intact grass turf cells
   * (Ring 4 guardian lawn, Ring 2/3 pocket parks & apartment side lawn strips), inset by 1 voxel from
   * curbs/sidewalks so 2D physical pixel grass tufts never clip through stone borders.
   */
  collectGrassSurfacePositions({ stepVox = 3 } = {}) {
    const positions = [];
    const surfaceYM = ORIGIN_YM + 10 * CELL_Y; // +0.195m exact top of iy=9 grass turf
    const isGrassMat = (m) => m === MAT_GRASS_LUSH || m === MAT_GRASS_BRIGHT || m === MAT_GRASS_FLOWER;

    for (let cz = 0; cz < CHUNKS_PER_AXIS; cz++) {
      for (let cx = 0; cx < CHUNKS_PER_AXIS; cx++) {
        const ch = this.chunks[cx + cz * CHUNKS_PER_AXIS];
        if (!ch) continue;
        const { gx0, gz0, cells } = ch;
        const topSliceOff = 9 * CHUNK_SLICE;

        for (let lz = (gz0 % stepVox === 0 ? 0 : stepVox - (gz0 % stepVox)); lz < CHUNK_DIM; lz += stepVox) {
          const gz = gz0 + lz;
          const gRow = gz * GRID_XZ;
          const zOff = lz * CHUNK_DIM;
          for (let lx = (gx0 % stepVox === 0 ? 0 : stepVox - (gx0 % stepVox)); lx < CHUNK_DIM; lx += stepVox) {
            const gx = gx0 + lx;
            if (this.topY[gRow + gx] !== 9) continue;
            const mat = cells[topSliceOff + zOff + lx];
            if (!isGrassMat(mat)) continue;

            // Keep 1-voxel margin inside stone curbs / building aprons / paths
            if (
              !isGrassMat(this._getGlobalVox(gx - 1, 9, gz)) ||
              !isGrassMat(this._getGlobalVox(gx + 1, 9, gz)) ||
              !isGrassMat(this._getGlobalVox(gx, 9, gz - 1)) ||
              !isGrassMat(this._getGlobalVox(gx, 9, gz + 1))
            ) {
              continue;
            }

            const jx = (fastHash2D(gx * 7 + 3, gz * 11 + 5) - 0.5) * 0.28;
            const jz = (fastHash2D(gx * 13 + 9, gz * 5 + 17) - 0.5) * 0.28;
            const wxM = ORIGIN_XM + (gx + 0.5) * CELL_XZ + jx;
            const wzM = ORIGIN_ZM + (gz + 0.5) * CELL_XZ + jz;
            positions.push([wxM, wzM, mat === MAT_GRASS_FLOWER ? 1 : 0, surfaceYM]);
          }
        }
      }
    }
    return positions;
  }

  /**
   * Returns exact ground surface height in meters (`yM`) at `(worldXPx, worldYPx)`.
   */
  getGroundHeightMAt(worldXPx, worldYPx) {
    const wxM = worldXPx / PX_PER_M;
    const wzM = worldYPx / PX_PER_M;
    const gx = Math.floor((wxM - ORIGIN_XM) / CELL_XZ);
    const gz = Math.floor((wzM - ORIGIN_ZM) / CELL_XZ);
    if (gx < 0 || gx >= GRID_XZ || gz < 0 || gz >= GRID_XZ) return null;
    const top = this.topY[gz * GRID_XZ + gx];
    if (top < 0) return null;
    return ORIGIN_YM + (top + 1) * CELL_Y;
  }

  /**
   * Returns live 2.5D ground elevation in pixels (`32px = 1m`) relative to sea level `0`.
   * Intact roads sit at `+3.36px` (`+0.105m`), raised sidewalks at `+6.72px` (`+0.21m`),
   * and deep excavated street craters drop down to `-20.1px` (`-0.63m` water table)!
   */
  getGroundElevationPxAt(worldXPx, worldYPx) {
    const yM = this.getGroundHeightMAt(worldXPx, worldYPx);
    if (yM === null) return null;
    return (yM - 0.105) * PX_PER_M;
  }

  /**
   * Carves a 3D stepped multi-strata voxel crater into the ground at `(worldXPx, worldYPx)`!
   * Unearths buried 24K gold veins, ruptures pressurized municipal gas pipes (queueing chain road explosions!),
   * and spawns flying 3D micro-voxel earth/asphalt/stone chunks!
   */
  carveGroundCrater(worldXPx, worldYPx, {
    radiusM = 1.45,
    maxDepthLayers = 3,
    scorchRim = false,
    voxelFracture = null,
    pushDirX = 0,
    pushDirY = 0,
    fromGasChain = false,
    nowSec = 0,
  } = {}) {
    const cxM = worldXPx / PX_PER_M;
    const czM = worldYPx / PX_PER_M;
    const cGx = Math.floor((cxM - ORIGIN_XM) / CELL_XZ);
    const cGz = Math.floor((czM - ORIGIN_ZM) / CELL_XZ);
    if (cGx < 2 || cGx >= GRID_XZ - 2 || cGz < 2 || cGz >= GRID_XZ - 2) {
      return { carvedCount: 0, goldVoxelsHit: 0, gasVoxelsHit: 0 };
    }

    const rEff = clamp(radiusM, 0.35, 6.5);
    const radVox = Math.ceil((rEff * 1.18) / CELL_XZ);
    const gx0 = Math.max(1, cGx - radVox);
    const gx1 = Math.min(GRID_XZ - 2, cGx + radVox);
    const gz0 = Math.max(1, cGz - radVox);
    const gz1 = Math.min(GRID_XZ - 2, cGz + radVox);

    let carvedCount = 0;
    let goldVoxelsHit = 0;
    let gasVoxelsHit = 0;
    let gasHitXPx = worldXPx;
    let gasHitYPx = worldYPx;
    let spawnedParticles = 0;
    const maxParticles = fromGasChain ? 28 : 42;

    const dLen = Math.hypot(pushDirX, pushDirY) || 1;
    const dirX = pushDirX / dLen;
    const dirZ = pushDirY / dLen;

    for (let gz = gz0; gz <= gz1; gz++) {
      const pzM = ORIGIN_ZM + (gz + 0.5) * CELL_XZ;
      const dzM = pzM - czM;
      const gRow = gz * GRID_XZ;
      const czIdx = (gz / CHUNK_DIM) | 0;
      const lz = gz - czIdx * CHUNK_DIM;

      for (let gx = gx0; gx <= gx1; gx++) {
        const curTop = this.topY[gRow + gx];
        if (curTop <= 1) continue; // Keep iy=0..1 water-table/bedrock floor intact!

        const pxM = ORIGIN_XM + (gx + 0.5) * CELL_XZ;
        const dxM = pxM - cxM;
        const dM = Math.hypot(dxM, dzM);
        const jitter = 0.84 + fastHash2D(gx * 3 + 7, gz * 5 + 11) * 0.30;
        const normD = dM / (rEff * jitter);

        const cxIdx = (gx / CHUNK_DIM) | 0;
        const chunk = this.chunks[cxIdx + czIdx * CHUNKS_PER_AXIS];
        if (!chunk) continue;
        const lx = gx - chunk.gx0;
        const colOff = lx + lz * CHUNK_DIM;

        if (normD <= 1.0) {
          // Stepped hemispherical parabolic bowl depth (`1 .. maxDepthLayers`)
          const bowlFrac = 1.0 - normD * normD;
          const digLayers = Math.max(1, Math.round(bowlFrac * maxDepthLayers));
          // Reference original surface height (`8` road / `9` sidewalk) so repeated hits dig deeper instead of infinite-drilling on 1 light swipe,
          // while heavy blasts (`maxDepthLayers >= 4`) dig all the way down to `iy = 1` groundwater table!
          const targetFloorY = Math.max(1, curTop - digLayers);

          if (targetFloorY < curTop) {
            for (let iy = curTop; iy > targetFloorY; iy--) {
              const cellIdx = colOff + iy * CHUNK_SLICE;
              const prevMat = chunk.cells[cellIdx];
              if (prevMat === MAT_AIR || prevMat === MAT_ABYSS_ROCK) continue;

              chunk.cells[cellIdx] = MAT_AIR;
              carvedCount += 1;
              this.totalCarvedVoxels += 1;

              if (prevMat === MAT_GOLD_VEIN || prevMat === MAT_PLAZA_GOLD) {
                goldVoxelsHit += 1;
              } else if (prevMat === MAT_GAS_PIPE) {
                gasVoxelsHit += 1;
                gasHitXPx = pxM * PX_PER_M;
                gasHitYPx = pzM * PX_PER_M;
              }

              if (voxelFracture && spawnedParticles < maxParticles && ((carvedCount & 1) === 1 || prevMat === MAT_GOLD_VEIN || prevMat === MAT_GAS_PIPE)) {
                spawnedParticles += 1;
                const cBase = prevMat * 3;
                _tmpCol.setRGB(
                  TERRAIN_PALETTE_RGB[cBase] || 0.4,
                  TERRAIN_PALETTE_RGB[cBase + 1] || 0.4,
                  TERRAIN_PALETTE_RGB[cBase + 2] || 0.4
                );
                const outLen = Math.hypot(dxM, dzM) || 1;
                const spd = 2.4 + Math.random() * 4.8;
                const pyM = ORIGIN_YM + (iy + 0.5) * CELL_Y;
                voxelFracture.spawnDynamicVoxelBrick({
                  xM: pxM,
                  yM: pyM + 0.06,
                  zM: pzM,
                  floorYM: ORIGIN_YM + (targetFloorY + 1) * CELL_Y,
                  vxM: (dxM / outLen) * spd * 0.7 + dirX * 1.8,
                  vyM: 2.2 + Math.random() * 4.6,
                  vzM: (dzM / outLen) * spd * 0.7 + dirZ * 1.8,
                  sizeM: prevMat === MAT_GOLD_VEIN ? 0.044 : 0.034,
                  color: _tmpCol,
                  isGold: prevMat === MAT_GOLD_VEIN,
                  settleLife: 2.2 + Math.random() * 1.6,
                });
              }
            }

            this.topY[gRow + gx] = targetFloorY;
            this._markChunkAndBorderDirty(gx, gz);
          }
        } else if (scorchRim && normD <= 1.16 && curTop >= 3) {
          const topIdx = colOff + curTop * CHUNK_SLICE;
          const topMat = chunk.cells[topIdx];
          if (topMat !== MAT_AIR && topMat !== MAT_WATER_TABLE && topMat !== MAT_GOLD_VEIN) {
            chunk.cells[topIdx] = MAT_CRATER_SCORCH;
            this._markChunkAndBorderDirty(gx, gz);
          }
        }
      }
    }

    if (carvedCount > 0 && voxelFracture) {
      voxelFracture.spawnVoxelDustCloud({
        xM: cxM,
        yM: (this.getGroundHeightMAt(worldXPx, worldYPx) ?? 0.1) + 0.16,
        zM: czM,
        count: clamp(Math.round(3 + carvedCount * 0.08), 3, 12),
        spreadM: rEff * 0.85,
        golden: goldVoxelsHit > 0,
      });
    }

    // Queue Subterranean Municipal Gas-Main Trench Chain Detonation if a pressurized pipe was ruptured!
    if (gasVoxelsHit > 0 && !fromGasChain) {
      const cellKey = `${Math.round(gasHitXPx / 192)}_${Math.round(gasHitYPx / 192)}`;
      const lastGasAt = this._gasCellCooldowns.get(cellKey) ?? -99;
      if (nowSec - lastGasAt >= 2.2) {
        this._gasCellCooldowns.set(cellKey, nowSec);
        this._queueSubterraneanGasPipeTrench(gasHitXPx, gasHitYPx);
      }
    }

    // Dirty chunks are flushed cleanly by update(dt) at a strict per-frame budget
    return {
      carvedCount,
      goldVoxelsHit,
      gasVoxelsHit,
    };
  }

  /**
   * Queues 4 sequential geyser blasts propagating along the ruptured ring or radial municipal gas pipe!
   */
  _queueSubterraneanGasPipeTrench(hitXPx, hitYPx) {
    const dx = hitXPx - ISLAND_CENTER_X;
    const dy = hitYPx - ISLAND_CENTER_Y;
    const r = Math.hypot(dx, dy) || 1;
    const theta = Math.atan2(dy, dx);

    // Determine whether we ruptured a Ring Boulevard pipe (tangent direction) or Radial Avenue pipe (radial direction)
    let onRing = false;
    for (let i = 0; i < RING_ROADS.length; i++) {
      if (Math.abs(r - RING_ROADS[i].radiusPx) <= 36) {
        onRing = true;
        break;
      }
    }

    const dirAX = onRing ? -Math.sin(theta) : (dx / r);
    const dirAY = onRing ? Math.cos(theta) : (dy / r);

    // Propagate 2 blasts forward and 2 blasts backward along the buried pipe!
    const offsets = [
      { delay: 0.10, stepPx: 105, sign: 1, showLabel: true },
      { delay: 0.20, stepPx: 105, sign: -1, showLabel: false },
      { delay: 0.32, stepPx: 215, sign: 1, showLabel: false },
      { delay: 0.44, stepPx: 215, sign: -1, showLabel: false },
    ];
    for (const o of offsets) {
      if (this._queuedGasBlasts.length >= 16) break;
      this._queuedGasBlasts.push({
        timer: o.delay,
        xPx: hitXPx + dirAX * o.stepPx * o.sign,
        yPx: hitYPx + dirAY * o.stepPx * o.sign,
        showLabel: o.showLabel,
      });
    }
  }

  /**
   * Per-frame update: flushes any remaining dirty chunks and fires queued subterranean gas-main geyser explosions!
   */
  update(dt, { onGasPipeGeyserBlast = null } = {}) {
    if (this.dirtyChunks.size > 0) {
      this.flushDirtyChunks(2);
    }
    if (this._queuedGasBlasts.length === 0) return;

    for (let i = this._queuedGasBlasts.length - 1; i >= 0; i--) {
      const gb = this._queuedGasBlasts[i];
      gb.timer -= dt;
      if (gb.timer <= 0) {
        this._queuedGasBlasts.splice(i, 1);
        onGasPipeGeyserBlast?.(gb.xPx, gb.yPx, gb.showLabel);
      }
    }
  }

  /**
   * Restores all excavated craters cleanly when the player activates City Prestige Rebuild (`镀金转生`)!
   */
  restoreAllTerrain() {
    this._queuedGasBlasts.length = 0;
    this._gasCellCooldowns.clear();
    this.dirtyChunks.clear();
    for (const cIdx of this.damagedChunkIndices) {
      const ch = this.chunks[cIdx];
      if (!ch) continue;
      this._buildSingleChunkData(ch.cx, ch.cz);
      this._rebuildChunkMesh(ch, true);
    }
    this.damagedChunkIndices.clear();
  }

  dispose() {
    if (_activeTerrainInstance === this) {
      _activeTerrainInstance = null;
    }
    this._queuedGasBlasts.length = 0;
    this.dirtyChunks.clear();
    this.damagedChunkIndices.clear();
    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      if (!ch) continue;
      if (ch.mesh?.parent) ch.mesh.parent.remove(ch.mesh);
      ch.geo?.dispose?.();
      this.chunks[i] = null;
    }
  }
}
