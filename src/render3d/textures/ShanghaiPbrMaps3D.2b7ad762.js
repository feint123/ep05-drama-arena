/**
 * ShanghaiPbrMaps3D — Real Tangent-Space Sobel PBR Normal & Roughness Map Generator for Mini Shanghai
 *
 * Synthesizes true linear-space tangent-space `normalMap` (`DataTexture`) and physical
 * `roughnessMap` from any loaded texture or seamless European cobblestone/ashlar tile,
 * giving HD-2D buildings and streets crisp chiseled mortar joints and damp twilight speculars!
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';

const _derivedCache = new Map();
let _groundPbrCache = null;

function setLinearTextureProps(tex, repeatX = 1, repeatY = 1, aniso = 4) {
  if ('colorSpace' in tex && THREE.NoColorSpace !== undefined) {
    tex.colorSpace = THREE.NoColorSpace;
  } else if ('encoding' in tex && THREE.LinearEncoding !== undefined) {
    tex.encoding = THREE.LinearEncoding;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Computes a tangent-space normalMap and physical roughnessMap via a 3x3 Sobel filter
 * over the luminance heightfield of `srcTex`.
 */
export function generatePbrNormalAndRoughnessFromTexture(srcTex, {
  normalStrength = 2.2,
  roughBase = 0.68,
  roughContrast = 0.24,
  invertRough = false,
} = {}) {
  if (!srcTex || typeof document === 'undefined') return null;
  const img = srcTex.image;
  if (!img || !(img.width > 0 && img.height > 0)) return null;

  const cacheKey = `${srcTex.uuid}_${normalStrength.toFixed(2)}_${roughBase.toFixed(2)}_${roughContrast.toFixed(2)}_${invertRough ? 1 : 0}`;
  if (_derivedCache.has(cacheKey)) return _derivedCache.get(cacheKey);

  const w = Math.min(256, Math.max(16, img.width));
  const h = Math.min(256, Math.max(16, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.drawImage(img, 0, 0, w, h);
  } catch {
    return null;
  }

  let data;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    canvas.width = 0;
    canvas.height = 0;
    return null;
  }
  canvas.width = 0;
  canvas.height = 0;

  const heightField = new Float32Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    heightField[p] = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255.0;
  }

  const normalBytes = new Uint8Array(w * h * 4);
  const roughBytes = new Uint8Array(w * h * 4);

  const sampleH = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return heightField[wy * w + wx];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // 3x3 Sobel gradients for smooth bevel-accurate normals
      const tl = sampleH(x - 1, y - 1);
      const tc = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const ml = sampleH(x - 1, y);
      const mr = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const bc = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
      const dy = (bl + 2.0 * bc + br) - (tl + 2.0 * tc + tr);
      const nx = -dx * normalStrength;
      const ny = dy * normalStrength;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);

      const idx4 = (y * w + x) * 4;
      normalBytes[idx4] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      normalBytes[idx4 + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      normalBytes[idx4 + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      normalBytes[idx4 + 3] = 255;

      // Grooves/mortar -> rougher (~0.92), raised stone faces -> semi-matte (~0.56)
      const hVal = heightField[y * w + x];
      const delta = invertRough ? (hVal - 0.5) : (0.5 - hVal);
      const rVal = Math.max(0.18, Math.min(0.98, roughBase + delta * roughContrast * 2.0));
      const rByte = Math.round(rVal * 255);
      roughBytes[idx4] = rByte;
      roughBytes[idx4 + 1] = rByte;
      roughBytes[idx4 + 2] = rByte;
      roughBytes[idx4 + 3] = 255;
    }
  }

  const normalMap = new THREE.DataTexture(normalBytes, w, h, THREE.RGBAFormat);
  setLinearTextureProps(normalMap, srcTex.repeat?.x || 1, srcTex.repeat?.y || 1, 4);
  const roughnessMap = new THREE.DataTexture(roughBytes, w, h, THREE.RGBAFormat);
  setLinearTextureProps(roughnessMap, srcTex.repeat?.x || 1, srcTex.repeat?.y || 1, 4);

  const pair = { normalMap, roughnessMap };
  _derivedCache.set(cacheKey, pair);
  return pair;
}

/**
 * Generates seamless 512x512 tiling European Granite Cobblestone / Ashlar Paver
 * tangent-space `normalMap` and physical `roughnessMap` with damp-sheen variation.
 */
export function createShanghaiGroundPbrMaps() {
  if (_groundPbrCache) return _groundPbrCache;

  const size = 512;
  const hField = new Float32Array(size * size);
  const dampField = new Float32Array(size * size);
  const rows = 16;
  const cols = 8;
  const rowH = size / rows;
  const colW = size / cols;

  // Deterministic pseudo-random helper
  const hash = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / rowH);
    const localY = (y % rowH) / rowH;
    const xOffset = (row % 2) * (colW * 0.5);
    for (let x = 0; x < size; x++) {
      const sx = (x + xOffset) % size;
      const col = Math.floor(sx / colW);
      const localX = (sx % colW) / colW;

      const stoneVar = hash(col + row * 17, row * 13);
      const grain = (hash(x * 0.7, y * 0.7) - 0.5) * 0.08;

      // Crisp chamfered bevels around every granite paver
      const edgeX = Math.min(localX, 1.0 - localX) * 2.0;
      const edgeY = Math.min(localY, 1.0 - localY) * 2.0;
      const bx = Math.min(1.0, Math.max(0.0, (edgeX - 0.06) / 0.14));
      const by = Math.min(1.0, Math.max(0.0, (edgeY - 0.09) / 0.18));
      const bevel = Math.min(bx, by);
      const rounded = bevel * bevel * (3.0 - 2.0 * bevel);

      // Subtle rounded cobblestone pillow crown
      const dome = Math.sin(localX * Math.PI) * Math.sin(localY * Math.PI) * 0.14;
      hField[y * size + x] = Math.max(0.0, Math.min(1.0, rounded * (0.72 + stoneVar * 0.16) + dome + grain));

      // Subtle organic damp puddles & sheen patches across twilight street pavers
      const puddle = Math.sin(x * 0.0245 + y * 0.0122) * Math.cos(y * 0.0245 - x * 0.0122);
      dampField[y * size + x] = Math.max(0.0, Math.min(1.0, puddle * 0.5 + 0.5));
    }
  }

  const normalBytes = new Uint8Array(size * size * 4);
  const roughBytes = new Uint8Array(size * size * 4);
  const sH = (x, y) => hField[(((y % size) + size) % size) * size + (((x % size) + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sH(x - 1, y - 1), tc = sH(x, y - 1), tr = sH(x + 1, y - 1);
      const ml = sH(x - 1, y), mr = sH(x + 1, y);
      const bl = sH(x - 1, y + 1), bc = sH(x, y + 1), br = sH(x + 1, y + 1);
      const dx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
      const dy = (bl + 2.0 * bc + br) - (tl + 2.0 * tc + tr);
      const nx = -dx * 2.85;
      const ny = dy * 2.85;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);

      const i4 = (y * size + x) * 4;
      normalBytes[i4] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      normalBytes[i4 + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      normalBytes[i4 + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      normalBytes[i4 + 3] = 255;

      // Mortar joints rough (~0.94); damp stone tops catch glossy warm lamp reflections (~0.36..0.72)!
      const h = hField[y * size + x];
      const damp = dampField[y * size + x];
      const stoneRough = 0.72 - damp * 0.34;
      const rough = h < 0.20 ? 0.94 : Math.max(0.32, Math.min(0.92, stoneRough + (1.0 - h) * 0.22));
      const rb = Math.round(rough * 255);
      roughBytes[i4] = rb;
      roughBytes[i4 + 1] = rb;
      roughBytes[i4 + 2] = rb;
      roughBytes[i4 + 3] = 255;
    }
  }

  const normalMap = new THREE.DataTexture(normalBytes, size, size, THREE.RGBAFormat);
  setLinearTextureProps(normalMap, 96, 67, 8);
  const roughnessMap = new THREE.DataTexture(roughBytes, size, size, THREE.RGBAFormat);
  setLinearTextureProps(roughnessMap, 96, 67, 8);

  _groundPbrCache = { normalMap, roughnessMap };
  return _groundPbrCache;
}


export function markShanghaiPbrMapsNeedsUpdate() {
  for (const pair of _derivedCache.values()) {
    if (pair?.normalMap) pair.normalMap.needsUpdate = true;
    if (pair?.roughnessMap) pair.roughnessMap.needsUpdate = true;
  }
  if (_groundPbrCache) {
    if (_groundPbrCache.normalMap) _groundPbrCache.normalMap.needsUpdate = true;
    if (_groundPbrCache.roughnessMap) _groundPbrCache.roughnessMap.needsUpdate = true;
  }
}
