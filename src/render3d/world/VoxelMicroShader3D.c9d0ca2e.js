/**
 * VoxelMicroShader3D — 全世界统一 GPU 屏幕空间导数 (fwidth) 抗锯齿微体素倒角着色器 + 零内存泄漏静态二维贪心网格烘焙器
 *
 * 为《云海天穹：万层拆迁王》提供 100% 纯体素世界（除水体、像素人物外）的统一底层材质与快速网格化工具：
 * 1. createMicroVoxelBevelMaterial():
 *    - 基于顶点体素网格坐标 vVoxPos 与 fwidth(vVoxPos)，在合并后的大面积贪心四边形 (Greedy Quads) 上
 *      零多边形开销绘制清晰锐利、远处自动平滑消隐（零摩尔纹）的微体素立体倒角与逐体素矿物颗粒；
 *    - 全场共享极少数 programCacheKey，杜绝着色器变体编译卡顿与显存膨胀。
 * 2. bakeDenseVoxelGridToGeometry():
 *    - 对任意 nx * ny * nz 稠密 Uint8Array 体素网格执行高速 0fps 二维贪心合并 (Greedy Meshing)，
 *      直接输出紧凑静态 THREE.BufferGeometry（标记 sharedGeo = true），供摩天大楼切片、460+ 可破坏街道/海滩体素物件、
 *      体素破拆军团（无人机/挖掘机/流星铁球/金砖/金库箱/残骸）及环岛游轮复用！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';

const DIR_NX = [0, 0, 1, -1, 0, 0];
const DIR_NY = [0, 0, 0, 0, 1, -1];
const DIR_NZ = [1, -1, 0, 0, 0, 0];
// Balanced physical face shading (let real DirectionalLight + PCF shadows + SSAO carry primary 3D contrast)
const DIR_SHADE = [0.98, 0.88, 0.94, 0.90, 1.02, 0.78];
const AO_CURVE = [0.46, 0.68, 0.86, 1.0];

const _materialCache = new Map();
const _sharedMicroVoxelTime = { value: 0 };

export function updateMicroVoxelShaderTime(elapsedSec) {
  _sharedMicroVoxelTime.value = Number.isFinite(elapsedSec) ? elapsedSec : 0;
}

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function calcVertexAO(s1, s2, corner) {
  if (s1 && s2) return 0;
  return 3 - (s1 + s2 + corner);
}

/**
 * Creates (or retrieves cached) Realistic PBR Micro-Voxel Material:
 * - True normal-perturbed micro-chamfer bevels (catches real sunlight specular instead of dark cartoon grid lines!)
 * - Optional per-vertex PBR channels `attribute vec3 aPbr` (`roughness, metalness, emissive`) for glass, 24K gold, steel, matte brick & animated reflective groundwater in 1 DrawCall!
 * - Subtle procedural micro-grain surface normal perturbation so concrete/stone/asphalt never looks like flat plastic.
 */
export function createMicroVoxelBevelMaterial({
  subDiv = 1.0,
  brickBond = true,
  roughness = 0.78,
  metalness = 0.08,
  envMapIntensity = 0.85,
  useVertexPbr = false,
  bevelStrength = 0.22,
  cacheKey = null,
} = {}) {
  const subStr = Number(subDiv).toFixed(2);
  const bevStr = Number(bevelStrength).toFixed(3);
  const key = cacheKey || `ep05_pbr_microvoxel_v4_s${subStr}_b${brickBond ? 1 : 0}_p${useVertexPbr ? 1 : 0}_r${Math.round(roughness * 100)}_m${Math.round(metalness * 100)}`;
  if (_materialCache.has(key)) return _materialCache.get(key);

  const mat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    vertexColors: true,
    roughness,
    metalness,
    envMapIntensity,
  });
  mat.extensions = { derivatives: true };
  mat.customProgramCacheKey = () => key;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uVoxTime = _sharedMicroVoxelTime;

    const vertPbrDecl = useVertexPbr
      ? `attribute vec3 aPbr;\nvarying vec3 vVoxPbr;`
      : '';
    const vertPbrAssign = useVertexPbr
      ? `vVoxPbr = aPbr;`
      : '';

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vVoxPos;
varying vec3 vWorldPos;
varying vec3 vVoxObjNormal;
varying vec3 vVoxAxisX;
varying vec3 vVoxAxisY;
varying vec3 vVoxAxisZ;
${vertPbrDecl}`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vVoxPos = position * float(${subStr});
vec4 vMicroWp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  vMicroWp = instanceMatrix * vMicroWp;
#endif
vWorldPos = (modelMatrix * vMicroWp).xyz;
vVoxObjNormal = normal;
vVoxAxisX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
vVoxAxisY = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
vVoxAxisZ = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
${vertPbrAssign}`
      );

    const brickGlsl = brickBond
      ? `
  float vBrickShade = 1.0;
  if (vAbsN.y < 0.5) {
    float vCourse = floor(vCellId.y / 3.0);
    float vInRow = mod(vCellId.y, 3.0);
    float vHoriz = (vAbsN.z > 0.5 ? vCellId.x : vCellId.z) + mod(vCourse, 2.0) * 4.0;
    float vInBrick = mod(vHoriz, 8.0);
    float isMortar = (vInRow < 0.5 || vInBrick < 0.5) ? 1.0 : 0.0;
    float bHash = fract(sin(floor(vHoriz / 8.0) * 19.19 + vCourse * 73.13) * 43758.5453);
    vBrickShade = mix(0.98 + bHash * 0.04, 0.93, isMortar * 0.48);
  }`
      : `  float vBrickShade = 1.0;`;

    const fragPbrDecl = useVertexPbr
      ? `varying vec3 vVoxPbr;`
      : '';

    const interiorAndWeatherGlsl = useVertexPbr
      ? `
float vGlassInteriorGlow = 0.0;
// 1. Ground-contact grime & subtle damp darkening along building bases (y = 0.12m..1.35m)
if (vAbsN.y < 0.5 && vWorldPos.y > 0.05 && vWorldPos.y < 1.55) {
  float grimeNoise = sin(vWorldPos.x * 1.7 + vWorldPos.z * 1.3) * 0.18;
  float grimeH = smoothstep(0.10, 1.35 + grimeNoise, vWorldPos.y);
  diffuseColor.rgb *= mix(0.84, 1.0, grimeH);
}
// 2. Low-frequency world-space architectural weathering patina on matte surfaces
if (vVoxPbr.x > 0.45) {
  float macroStain = sin(vWorldPos.x * 0.24 + vWorldPos.z * 0.19) * cos(vWorldPos.y * 0.29 - vWorldPos.x * 0.15);
  float streak = sin(vWorldPos.x * 1.15 - vWorldPos.z * 0.95) * 0.5 + 0.5;
  diffuseColor.rgb *= 1.0 + macroStain * 0.042 - streak * 0.018 * (1.0 - vAbsN.y);
}
// 3. Single-Pass Parallax Interior Mapping on vertical glass facades (zero extra geometry!)
if (vAbsN.y < 0.5 && vVoxPbr.x < 0.16 && vVoxPbr.y < 0.35 && vWorldPos.y > 0.45) {
  vec3 vViewW = normalize(vWorldPos - cameraPosition);
  vec3 roomScale = vec3(2.8, 2.4, 2.8);
  vec3 roomId = floor(vWorldPos / roomScale);
  vec3 rFrac = fract(vWorldPos / roomScale);
  float uRoom = vAbsN.z > 0.5 ? rFrac.x : rFrac.z;
  float vRoom = rFrac.y;
  float rayDepth = vAbsN.z > 0.5 ? (vViewW.z * sign(vVoxObjNormal.z)) : (vViewW.x * sign(vVoxObjNormal.x));
  float denom = max(0.20, abs(rayDepth));
  float tBack = 0.65 / denom;
  float tHoriz = vViewW.y > 0.002 ? ((1.0 - vRoom) / vViewW.y) : (vViewW.y < -0.002 ? (-vRoom / vViewW.y) : 99.0);
  float tHit = min(tBack, tHoriz);
  float hitY = clamp(vRoom + vViewW.y * tHit, 0.0, 1.0);
  float hitU = fract(uRoom + (vAbsN.z > 0.5 ? vViewW.x : vViewW.z) * tHit * 0.32);
  float roomHash = fract(sin(dot(roomId, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  float isLit = step(0.48, roomHash);
  float warmTone = fract(roomHash * 13.37);
  vec3 litWall = mix(vec3(0.95, 0.78, 0.52), vec3(0.84, 0.88, 0.96), warmTone * 0.45);
  vec3 darkWall = vec3(0.14, 0.19, 0.26);
  vec3 roomCol = mix(darkWall, litWall, isLit);
  if (tHoriz < tBack) {
    roomCol *= (vViewW.y > 0.0) ? (isLit > 0.5 ? 1.24 : 0.78) : 0.58;
  } else {
    float furniture = smoothstep(0.28, 0.22, hitY) * step(0.25, fract(hitU * 3.0 + roomHash));
    roomCol *= (1.0 - furniture * 0.38);
  }
  float blinds = smoothstep(0.72, 0.76, vRoom) * (0.55 + 0.45 * sin(vRoom * 85.0));
  roomCol = mix(roomCol, vec3(0.78, 0.76, 0.72) * (0.35 + 0.65 * isLit), blinds * 0.42);
  float fresnel = pow(1.0 - clamp(abs(rayDepth), 0.0, 1.0), 2.4);
  diffuseColor.rgb = mix(roomCol, diffuseColor.rgb, clamp(0.28 + fresnel * 0.62, 0.28, 0.92));
  vGlassInteriorGlow = isLit * (1.0 - fresnel) * 0.24;
}`
      : `
float vGlassInteriorGlow = 0.0;
if (vAbsN.y < 0.5 && vWorldPos.y > 0.05 && vWorldPos.y < 1.55) {
  float grimeH = smoothstep(0.10, 1.35, vWorldPos.y);
  diffuseColor.rgb *= mix(0.86, 1.0, grimeH);
}
{
  float macroStain = sin(vWorldPos.x * 0.24 + vWorldPos.z * 0.19) * cos(vWorldPos.y * 0.29 - vWorldPos.x * 0.15);
  diffuseColor.rgb *= 1.0 + macroStain * 0.036;
}`;

    const fragRoughnessInject = useVertexPbr
      ? `#include <roughnessmap_fragment>
roughnessFactor = clamp(vVoxPbr.x + (vVoxGrainHash - 0.5) * 0.06, 0.04, 0.98);`
      : `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + (vVoxGrainHash - 0.5) * 0.08, 0.08, 0.98);`;

    const fragMetalnessInject = useVertexPbr
      ? `#include <metalnessmap_fragment>
metalnessFactor = clamp(vVoxPbr.y, 0.0, 1.0);`
      : `#include <metalnessmap_fragment>`;

    const fragEmissiveInject = useVertexPbr
      ? `#include <emissivemap_fragment>
if (vVoxPbr.z > 0.01) {
  totalEmissiveRadiance += diffuseColor.rgb * (vVoxPbr.z * 1.78);
}
if (vGlassInteriorGlow > 0.01) {
  totalEmissiveRadiance += vec3(0.95, 0.72, 0.40) * vGlassInteriorGlow;
}
{
  float vRim = pow(1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0), 3.0);
  float vSunSide = clamp(dot(vVoxObjNormal, normalize(vec3(-0.78, 0.56, -0.28))), 0.0, 1.0);
  totalEmissiveRadiance += vec3(0.32, 0.20, 0.08) * vRim * (0.14 + 0.34 * vSunSide);
  float vCanyonHaze = (1.0 - smoothstep(0.0, 14.0, vWorldPos.y)) * smoothstep(26.0, 96.0, length(vViewPosition));
  totalEmissiveRadiance += vec3(0.30, 0.22, 0.14) * vCanyonHaze * 0.08;
}`
      : `#include <emissivemap_fragment>
{
  float vRim = pow(1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0), 3.0);
  float vSunSide = clamp(dot(vVoxObjNormal, normalize(vec3(-0.78, 0.56, -0.28))), 0.0, 1.0);
  totalEmissiveRadiance += vec3(0.28, 0.18, 0.07) * vRim * (0.10 + 0.26 * vSunSide);
}`;

    const waterRippleGlsl = useVertexPbr
      ? `
  // Animated glossy water ripples for groundwater table (roughness <= 0.07 & metalness <= 0.16)
  if (vVoxPbr.x < 0.075 && vVoxPbr.y < 0.18 && vAbsN.y > 0.5) {
    float wt = uVoxTime * 2.2;
    float w1 = sin(vVoxPos.x * 1.85 + wt) * cos(vVoxPos.z * 1.65 - wt * 0.8);
    float w2 = cos((vVoxPos.x + vVoxPos.z) * 2.4 - wt * 1.3);
    vec3 rippleObj = vec3(w1 * 0.085 + w2 * 0.045, 0.0, w2 * 0.085 - w1 * 0.045);
    normal = normalize(normal + vVoxAxisX * rippleObj.x + vVoxAxisZ * rippleObj.z);
  }`
      : '';

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uVoxTime;
varying vec3 vVoxPos;
varying vec3 vWorldPos;
varying vec3 vVoxObjNormal;
varying vec3 vVoxAxisX;
varying vec3 vVoxAxisY;
varying vec3 vVoxAxisZ;
${fragPbrDecl}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 vAbsN = abs(vVoxObjNormal);
vec3 vPlaneMask = clamp(1.0 - vAbsN, 0.0, 1.0);
vec3 vFrac = fract(vVoxPos);
vec3 vFw = max(fwidth(vVoxPos), vec3(0.001));
float vMaxFw = max(vFw.x * vPlaneMask.x, max(vFw.y * vPlaneMask.y, vFw.z * vPlaneMask.z));
float vDetailVis = 1.0 - smoothstep(0.32, 0.82, vMaxFw);
vec3 vCellId = floor(vVoxPos - vVoxObjNormal * 0.03);
float vVoxGrainHash = fract(sin(dot(vCellId, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
if (vDetailVis > 0.01) {
${brickGlsl}
  float vGrain = (1.0 + (vVoxGrainHash - 0.5) * 0.038) * vBrickShade;
  // Subtle micro-cavity contact darkening only at very close range (no harsh mosaic grid!)
  vec3 vEdgeDist = min(vFrac, 1.0 - vFrac);
  vec3 vCavity = smoothstep(vec3(0.0), max(vFw * 1.1, vec3(0.045)), vEdgeDist);
  float vCrevice = min(mix(1.0, vCavity.x, vPlaneMask.x), min(mix(1.0, vCavity.y, vPlaneMask.y), mix(1.0, vCavity.z, vPlaneMask.z)));
  float vTone = mix(1.0, (0.94 + 0.06 * vCrevice) * vGrain, vDetailVis);
  diffuseColor.rgb *= vTone;
}
${interiorAndWeatherGlsl}`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if (vDetailVis > 0.01) {
  // True chamfer normal tilt along voxel borders -> real sun specular glints on micro-edges!
  float bevWidth = 0.09;
  vec3 bevLo = 1.0 - smoothstep(0.0, bevWidth, vFrac);
  vec3 bevHi = smoothstep(1.0 - bevWidth, 1.0, vFrac);
  vec3 bevDir = (bevHi - bevLo) * vPlaneMask;
  // Micro-surface stone/concrete roughness bump
  vec3 microTilt = (vec3(
    fract(vVoxGrainHash * 17.31),
    fract(vVoxGrainHash * 31.17),
    fract(vVoxGrainHash * 47.53)
  ) - 0.5) * 0.09 * vPlaneMask;
  vec3 objPerturb = (bevDir * float(${bevStr}) + microTilt) * vDetailVis;
  normal = normalize(normal + vVoxAxisX * objPerturb.x + vVoxAxisY * objPerturb.y + vVoxAxisZ * objPerturb.z);
}${waterRippleGlsl}`
      )
      .replace('#include <roughnessmap_fragment>', fragRoughnessInject)
      .replace('#include <metalnessmap_fragment>', fragMetalnessInject)
      .replace('#include <emissivemap_fragment>', fragEmissiveInject);
  };

  mat.userData.sharedPixelMat = true;
  _materialCache.set(key, mat);
  return mat;
}

export function markAllMicroVoxelMaterialsNeedsUpdate() {
  for (const m of _materialCache.values()) {
    m.needsUpdate = true;
  }
}

/**
 * Helper to build a flat Float32Array RGB palette from `{ [id]: '#RRGGBB' }`.
 */
export function buildRgbPaletteFromHexMap(hexMap, maxId = 32) {
  const pal = new Float32Array((maxId + 1) * 3);
  const c = new THREE.Color();
  for (const [k, hex] of Object.entries(hexMap)) {
    const id = Number(k) | 0;
    if (id <= 0 || id > maxId) continue;
    c.set(hex);
    pal[id * 3] = c.r;
    pal[id * 3 + 1] = c.g;
    pal[id * 3 + 2] = c.b;
  }
  return pal;
}

/**
 * Creates a dense voxel grid builder helper `{ nx, ny, nz, cells, set, get, fillBox, fillCylY, fillSphere }`.
 */
export function createVoxelGridBuilder(nx, ny, nz) {
  const strideY = nx * nz;
  const cells = new Uint8Array(nx * ny * nz);

  const set = (ix, iy, iz, mat) => {
    if (ix < 0 || ix >= nx || iy < 0 || iy >= ny || iz < 0 || iz >= nz) return;
    cells[ix + nx * iz + strideY * iy] = mat;
  };

  const get = (ix, iy, iz) => {
    if (ix < 0 || ix >= nx || iy < 0 || iy >= ny || iz < 0 || iz >= nz) return 0;
    return cells[ix + nx * iz + strideY * iy];
  };

  const fillBox = (x0, y0, z0, x1, y1, z1, mat) => {
    const xa = Math.max(0, x0 | 0), xb = Math.min(nx - 1, x1 | 0);
    const ya = Math.max(0, y0 | 0), yb = Math.min(ny - 1, y1 | 0);
    const za = Math.max(0, z0 | 0), zb = Math.min(nz - 1, z1 | 0);
    for (let y = ya; y <= yb; y++) {
      const yOff = y * strideY;
      for (let z = za; z <= zb; z++) {
        const zOff = yOff + z * nx;
        for (let x = xa; x <= xb; x++) {
          cells[zOff + x] = mat;
        }
      }
    }
  };

  const fillCylY = (cx, cz, y0, y1, r, mat, hollow = false) => {
    const ya = Math.max(0, y0 | 0), yb = Math.min(ny - 1, y1 | 0);
    const rSq = r * r;
    const innerSq = hollow ? Math.max(0, (r - 1.35) * (r - 1.35)) : -1;
    const xa = Math.max(0, Math.floor(cx - r)), xb = Math.min(nx - 1, Math.ceil(cx + r));
    const za = Math.max(0, Math.floor(cz - r)), zb = Math.min(nz - 1, Math.ceil(cz + r));
    for (let y = ya; y <= yb; y++) {
      const yOff = y * strideY;
      for (let z = za; z <= zb; z++) {
        const dz = z - cz;
        const zOff = yOff + z * nx;
        for (let x = xa; x <= xb; x++) {
          const dx = x - cx;
          const dSq = dx * dx + dz * dz;
          if (dSq <= rSq && (!hollow || dSq >= innerSq)) {
            cells[zOff + x] = mat;
          }
        }
      }
    }
  };

  const fillSphere = (cx, cy, cz, rx, ry, rz, mat) => {
    const xa = Math.max(0, Math.floor(cx - rx)), xb = Math.min(nx - 1, Math.ceil(cx + rx));
    const ya = Math.max(0, Math.floor(cy - ry)), yb = Math.min(ny - 1, Math.ceil(cy + ry));
    const za = Math.max(0, Math.floor(cz - rz)), zb = Math.min(nz - 1, Math.ceil(cz + rz));
    const invRx2 = 1 / Math.max(0.25, rx * rx);
    const invRy2 = 1 / Math.max(0.25, ry * ry);
    const invRz2 = 1 / Math.max(0.25, rz * rz);
    for (let y = ya; y <= yb; y++) {
      const dy2 = (y - cy) * (y - cy) * invRy2;
      const yOff = y * strideY;
      for (let z = za; z <= zb; z++) {
        const dz2 = (z - cz) * (z - cz) * invRz2;
        const zOff = yOff + z * nx;
        for (let x = xa; x <= xb; x++) {
          const dx2 = (x - cx) * (x - cx) * invRx2;
          if (dx2 + dy2 + dz2 <= 1.0) {
            cells[zOff + x] = mat;
          }
        }
      }
    }
  };

  return { nx, ny, nz, strideY, cells, set, get, fillBox, fillCylY, fillSphere };
}

/**
 * 0fps 2D Greedy Mesher for any dense `nx * ny * nz` voxel buffer (`cells[x + nx*z + nx*nz*y]`).
 * Emits vertex positions in voxel units scaled by `unitScale` (or integer voxel units if `bakeScaleInVerts = false`,
 * wait: if we keep vertex positions in exact integer voxel units and scale the Mesh, `vVoxPos` is exact integer voxels!
 * Even better: if `voxelSizeM` is passed and `bakeWorldScale = true`, we should remember `vVoxPos = position * subDiv`!
 * So if we keep `position` in **voxel grid units** `(voxX + offX, voxY + offY, voxZ + offZ)` when `unitM = 1.0`,
 * OR if `unitM !== 1.0`, we can pass `subDiv = 1.0 / unitM` to the material OR simply scale the Mesh by `cellM`!).
 * Keeping vertex `position` in exact integer voxel coordinates `(voxX + offX, voxY + offY, voxZ + offZ)` means EVERY
 * voxel object of ANY cell size (`3.4cm`, `6cm`, `8cm`, `12cm`) automatically gets exact 1:1 `vVoxPos` bevels with the
 * single default `createMicroVoxelBevelMaterial({ subDiv: 1.0 })` when `mesh.scale.setScalar(cellM)` (or for InstancedMesh,
 * instance matrix scales by `cellM`)!
 */
export function bakeDenseVoxelGridToGeometry(
  nx,
  ny,
  nz,
  cells,
  paletteRgb,
  {
    voxOffX = null,
    voxOffY = 0,
    voxOffZ = null,
    skipBottomY0 = true,
    sharedGeo = true,
  } = {}
) {
  const offX = voxOffX !== null ? voxOffX : -(nx * 0.5);
  const offY = voxOffY;
  const offZ = voxOffZ !== null ? voxOffZ : -(nz * 0.5);
  const strideY = nx * nz;

  const maxMask = Math.max(nx * ny, nz * ny, nx * nz);
  const mask = new Uint16Array(maxMask);

  const positions = [];
  const normals = [];
  const colors = [];

  const isSolid = (ix, iy, iz) => {
    if (ix < 0 || ix >= nx || iy < 0 || iy >= ny || iz < 0 || iz >= nz) return 0;
    return cells[ix + nx * iz + strideY * iy] !== 0 ? 1 : 0;
  };

  const packFaceAO = (matId, a0, a1, a2, a3) => (
    (matId & 0xFF) | ((a0 & 3) << 8) | ((a1 & 3) << 10) | ((a2 & 3) << 12) | ((a3 & 3) << 14)
  );

  const pushQuad = (dir, slice, u, v, w, h, packedKey) => {
    const matId = packedKey & 0xFF;
    const ao0 = (packedKey >>> 8) & 3;
    const ao1 = (packedKey >>> 10) & 3;
    const ao2 = (packedKey >>> 12) & 3;
    const ao3 = (packedKey >>> 14) & 3;

    const shade = DIR_SHADE[dir];
    const cBase = matId * 3;
    const rBase = (paletteRgb[cBase] || 0.7) * shade;
    const gBase = (paletteRgb[cBase + 1] || 0.7) * shade;
    const bBase = (paletteRgb[cBase + 2] || 0.7) * shade;
    const nxF = DIR_NX[dir];
    const nyF = DIR_NY[dir];
    const nzF = DIR_NZ[dir];

    let p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z, p3x, p3y, p3z;
    if (dir === 0) {
      const zP = offZ + slice + 1;
      const xa = offX + u, xb = xa + w;
      const ya = offY + v, yb = ya + h;
      p0x = xa; p0y = ya; p0z = zP;
      p1x = xb; p1y = ya; p1z = zP;
      p2x = xb; p2y = yb; p2z = zP;
      p3x = xa; p3y = yb; p3z = zP;
    } else if (dir === 1) {
      const zP = offZ + slice;
      const xa = offX + u, xb = xa + w;
      const ya = offY + v, yb = ya + h;
      p0x = xb; p0y = ya; p0z = zP;
      p1x = xa; p1y = ya; p1z = zP;
      p2x = xa; p2y = yb; p2z = zP;
      p3x = xb; p3y = yb; p3z = zP;
    } else if (dir === 2) {
      const xP = offX + slice + 1;
      const za = offZ + u, zb = za + w;
      const ya = offY + v, yb = ya + h;
      p0x = xP; p0y = ya; p0z = zb;
      p1x = xP; p1y = ya; p1z = za;
      p2x = xP; p2y = yb; p2z = za;
      p3x = xP; p3y = yb; p3z = zb;
    } else if (dir === 3) {
      const xP = offX + slice;
      const za = offZ + u, zb = za + w;
      const ya = offY + v, yb = ya + h;
      p0x = xP; p0y = ya; p0z = za;
      p1x = xP; p1y = ya; p1z = zb;
      p2x = xP; p2y = yb; p2z = zb;
      p3x = xP; p3y = yb; p3z = za;
    } else if (dir === 4) {
      const yP = offY + slice + 1;
      const xa = offX + u, xb = xa + w;
      const za = offZ + v, zb = za + h;
      p0x = xa; p0y = yP; p0z = zb;
      p1x = xb; p1y = yP; p1z = zb;
      p2x = xb; p2y = yP; p2z = za;
      p3x = xa; p3y = yP; p3z = za;
    } else {
      const yP = offY + slice;
      const xa = offX + u, xb = xa + w;
      const za = offZ + v, zb = za + h;
      p0x = xa; p0y = yP; p0z = za;
      p1x = xb; p1y = yP; p1z = za;
      p2x = xb; p2y = yP; p2z = zb;
      p3x = xa; p3y = yP; p3z = zb;
    }

    const f0 = AO_CURVE[ao0];
    const f1 = AO_CURVE[ao1];
    const f2 = AO_CURVE[ao2];
    const f3 = AO_CURVE[ao3];
    const flipDiag = (ao0 + ao2) < (ao1 + ao3);

    if (!flipDiag) {
      positions.push(p0x, p0y, p0z, p1x, p1y, p1z, p2x, p2y, p2z, p3x, p3y, p3z);
      colors.push(
        clamp01(rBase * f0), clamp01(gBase * f0), clamp01(bBase * f0),
        clamp01(rBase * f1), clamp01(gBase * f1), clamp01(bBase * f1),
        clamp01(rBase * f2), clamp01(gBase * f2), clamp01(bBase * f2),
        clamp01(rBase * f3), clamp01(gBase * f3), clamp01(bBase * f3)
      );
    } else {
      positions.push(p1x, p1y, p1z, p2x, p2y, p2z, p3x, p3y, p3z, p0x, p0y, p0z);
      colors.push(
        clamp01(rBase * f1), clamp01(gBase * f1), clamp01(bBase * f1),
        clamp01(rBase * f2), clamp01(gBase * f2), clamp01(bBase * f2),
        clamp01(rBase * f3), clamp01(gBase * f3), clamp01(bBase * f3),
        clamp01(rBase * f0), clamp01(gBase * f0), clamp01(bBase * f0)
      );
    }

    for (let k = 0; k < 4; k++) {
      normals.push(nxF, nyF, nzF);
    }
  };

  const sweep2D = (dimU, dimV, dir, slice) => {
    for (let v = 0; v < dimV; v++) {
      const rowOff = v * dimU;
      for (let u = 0; u < dimU;) {
        const key = mask[rowOff + u];
        if (key === 0) {
          u += 1;
          continue;
        }
        let w = 1;
        while (u + w < dimU && mask[rowOff + u + w] === key) w += 1;
        let h = 1;
        outerH: while (v + h < dimV) {
          const nextRow = (v + h) * dimU + u;
          for (let k = 0; k < w; k++) {
            if (mask[nextRow + k] !== key) break outerH;
          }
          h += 1;
        }
        pushQuad(dir, slice, u, v, w, h, key);
        for (let dv = 0; dv < h; dv++) {
          const clr = (v + dv) * dimU + u;
          for (let du = 0; du < w; du++) mask[clr + du] = 0;
        }
        u += w;
      }
    }
  };

  // 1. +Z (dir=0) & -Z (dir=1): u = x (nx), v = y (ny)
  for (let z = 0; z < nz; z++) {
    let anyP = false;
    let anyN = false;
    const zp = z + 1;
    const zn = z - 1;
    for (let y = 0; y < ny; y++) {
      const base = y * strideY + z * nx;
      const mRow = y * nx;
      for (let x = 0; x < nx; x++) {
        const m = cells[base + x];
        const nP = zp < nz ? cells[base + nx + x] : 0;
        if (m !== 0 && nP === 0) {
          const xm = isSolid(x - 1, y, zp), xp = isSolid(x + 1, y, zp);
          const ym = isSolid(x, y - 1, zp), yp = isSolid(x, y + 1, zp);
          const a0 = calcVertexAO(xm, ym, isSolid(x - 1, y - 1, zp));
          const a1 = calcVertexAO(xp, ym, isSolid(x + 1, y - 1, zp));
          const a2 = calcVertexAO(xp, yp, isSolid(x + 1, y + 1, zp));
          const a3 = calcVertexAO(xm, yp, isSolid(x - 1, y + 1, zp));
          mask[mRow + x] = packFaceAO(m, a0, a1, a2, a3);
          anyP = true;
        } else {
          mask[mRow + x] = 0;
        }
      }
    }
    if (anyP) sweep2D(nx, ny, 0, z);

    for (let y = 0; y < ny; y++) {
      const base = y * strideY + z * nx;
      const mRow = y * nx;
      for (let x = 0; x < nx; x++) {
        const m = cells[base + x];
        const nN = z > 0 ? cells[base - nx + x] : 0;
        if (m !== 0 && nN === 0) {
          const xm = isSolid(x - 1, y, zn), xp = isSolid(x + 1, y, zn);
          const ym = isSolid(x, y - 1, zn), yp = isSolid(x, y + 1, zn);
          const a0 = calcVertexAO(xp, ym, isSolid(x + 1, y - 1, zn));
          const a1 = calcVertexAO(xm, ym, isSolid(x - 1, y - 1, zn));
          const a2 = calcVertexAO(xm, yp, isSolid(x - 1, y + 1, zn));
          const a3 = calcVertexAO(xp, yp, isSolid(x + 1, y + 1, zn));
          mask[mRow + x] = packFaceAO(m, a0, a1, a2, a3);
          anyN = true;
        } else {
          mask[mRow + x] = 0;
        }
      }
    }
    if (anyN) sweep2D(nx, ny, 1, z);
  }

  // 2. +X (dir=2) & -X (dir=3): u = z (nz), v = y (ny)
  for (let x = 0; x < nx; x++) {
    let anyP = false;
    let anyN = false;
    const xp = x + 1;
    const xn = x - 1;
    for (let y = 0; y < ny; y++) {
      const yOff = y * strideY;
      const mRow = y * nz;
      for (let z = 0; z < nz; z++) {
        const idx = yOff + z * nx + x;
        const m = cells[idx];
        const nP = xp < nx ? cells[idx + 1] : 0;
        if (m !== 0 && nP === 0) {
          const zm = isSolid(xp, y, z - 1), zp = isSolid(xp, y, z + 1);
          const ym = isSolid(xp, y - 1, z), yp = isSolid(xp, y + 1, z);
          const a0 = calcVertexAO(zp, ym, isSolid(xp, y - 1, z + 1));
          const a1 = calcVertexAO(zm, ym, isSolid(xp, y - 1, z - 1));
          const a2 = calcVertexAO(zm, yp, isSolid(xp, y + 1, z - 1));
          const a3 = calcVertexAO(zp, yp, isSolid(xp, y + 1, z + 1));
          mask[mRow + z] = packFaceAO(m, a0, a1, a2, a3);
          anyP = true;
        } else {
          mask[mRow + z] = 0;
        }
      }
    }
    if (anyP) sweep2D(nz, ny, 2, x);

    for (let y = 0; y < ny; y++) {
      const yOff = y * strideY;
      const mRow = y * nz;
      for (let z = 0; z < nz; z++) {
        const idx = yOff + z * nx + x;
        const m = cells[idx];
        const nN = x > 0 ? cells[idx - 1] : 0;
        if (m !== 0 && nN === 0) {
          const zm = isSolid(xn, y, z - 1), zp = isSolid(xn, y, z + 1);
          const ym = isSolid(xn, y - 1, z), yp = isSolid(xn, y + 1, z);
          const a0 = calcVertexAO(zm, ym, isSolid(xn, y - 1, z - 1));
          const a1 = calcVertexAO(zp, ym, isSolid(xn, y - 1, z + 1));
          const a2 = calcVertexAO(zp, yp, isSolid(xn, y + 1, z + 1));
          const a3 = calcVertexAO(zm, yp, isSolid(xn, y + 1, z - 1));
          mask[mRow + z] = packFaceAO(m, a0, a1, a2, a3);
          anyN = true;
        } else {
          mask[mRow + z] = 0;
        }
      }
    }
    if (anyN) sweep2D(nz, ny, 3, x);
  }

  // 3. +Y (dir=4) & -Y (dir=5): u = x (nx), v = z (nz)
  for (let y = 0; y < ny; y++) {
    let anyP = false;
    const yOff = y * strideY;
    const yp = y + 1;
    const yn = y - 1;
    for (let z = 0; z < nz; z++) {
      const base = yOff + z * nx;
      const mRow = z * nx;
      for (let x = 0; x < nx; x++) {
        const m = cells[base + x];
        const nP = yp < ny ? cells[base + strideY + x] : 0;
        if (m !== 0 && nP === 0) {
          const xm = isSolid(x - 1, yp, z), xp = isSolid(x + 1, yp, z);
          const zm = isSolid(x, yp, z - 1), zp = isSolid(x, yp, z + 1);
          const a0 = calcVertexAO(xm, zp, isSolid(x - 1, yp, z + 1));
          const a1 = calcVertexAO(xp, zp, isSolid(x + 1, yp, z + 1));
          const a2 = calcVertexAO(xp, zm, isSolid(x + 1, yp, z - 1));
          const a3 = calcVertexAO(xm, zm, isSolid(x - 1, yp, z - 1));
          mask[mRow + x] = packFaceAO(m, a0, a1, a2, a3);
          anyP = true;
        } else {
          mask[mRow + x] = 0;
        }
      }
    }
    if (anyP) sweep2D(nx, nz, 4, y);

    if (skipBottomY0 && y === 0) continue;
    let anyN = false;
    for (let z = 0; z < nz; z++) {
      const base = yOff + z * nx;
      const mRow = z * nx;
      for (let x = 0; x < nx; x++) {
        const m = cells[base + x];
        const nN = y > 0 ? cells[base - strideY + x] : 0;
        if (m !== 0 && nN === 0) {
          const xm = isSolid(x - 1, yn, z), xp = isSolid(x + 1, yn, z);
          const zm = isSolid(x, yn, z - 1), zp = isSolid(x, yn, z + 1);
          const a0 = calcVertexAO(xm, zm, isSolid(x - 1, yn, z - 1));
          const a1 = calcVertexAO(xp, zm, isSolid(x + 1, yn, z - 1));
          const a2 = calcVertexAO(xp, zp, isSolid(x + 1, yn, z + 1));
          const a3 = calcVertexAO(xm, zp, isSolid(x - 1, yn, z + 1));
          mask[mRow + x] = packFaceAO(m, a0, a1, a2, a3);
          anyN = true;
        } else {
          mask[mRow + x] = 0;
        }
      }
    }
    if (anyN) sweep2D(nx, nz, 5, y);
  }

  const quadCount = (positions.length / 12) | 0;
  const vertCount = quadCount * 4;
  const indexArr = vertCount > 65535 ? new Uint32Array(quadCount * 6) : new Uint16Array(quadCount * 6);
  for (let q = 0; q < quadCount; q++) {
    const v = q * 4;
    const idx = q * 6;
    indexArr[idx] = v;
    indexArr[idx + 1] = v + 1;
    indexArr[idx + 2] = v + 2;
    indexArr[idx + 3] = v;
    indexArr[idx + 4] = v + 2;
    indexArr[idx + 5] = v + 3;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indexArr, 1));
  geo.computeBoundingSphere();
  geo.userData.sharedGeo = Boolean(sharedGeo);
  geo.userData.quadCount = quadCount;
  return geo;
}
