/**
 * BlenderShanghaiLandmarks3D — Modern HD-2D Stylized PBR Asset Loader for Yunhai Circular Island & Armada
 *
 * Converts exported Blender 5.3.1 GLB materials directly to crisp `THREE.MeshStandardMaterial`
 * with anisotropic filtering, luminance-derived micro-relief `bumpMap`, tuned PBR roughness/metalness,
 * studio twilight PMREM reflections (`envMapIntensity`), and HDR emissive values tailored for our
 * multi-pass silky Bloom + Tilt-Shift DOF HD-2D pipeline!
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { GLTFLoader } from '../../../vendor/GLTFLoader.50634a55.js';
import { generatePbrNormalAndRoughnessFromTexture } from '../textures/ShanghaiPbrMaps3D.2b7ad762.js';

const HERO_GLB_URL = './assets/models3d/yunhai_megakit.glb.data';
const ARMADA_GLB_URL = './assets/models3d/yunhai_demolition_armada.glb.data';
const STREETKIT_GLB_URL = './assets/models3d/shanghai_streetkit.glb.data';
const URBAN_PARTS_GLB_URL = './assets/models3d/shanghai_urban_parts.glb.data';

const _templates = new Map();
const _packState = {
  hero: 'idle',      // 'idle' | 'loading' | 'ready' | 'failed'
  armada: 'idle',
  streetkit: 'idle',
  urbanParts: 'idle',
};
let _pendingHydrations = [];
const _templateWatchers = [];
let _activeGenerationId = 1;
const _cruiseLedMaterials = new Set();

function isHighGlowMaterialName(name = '') {
  return /NEON|BEACON|LED|LANTERN|GOLD_GLOW|GLASS_ELEVATOR|WARM_WIN|CLOCK_FACE/i.test(name);
}

const _pbrMatCache = new Map();

function tuneTextureSampling(tex) {
  if (!tex) return tex;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function convertToStylizedPbrMaterial(srcMat, { unique = false } = {}) {
  if (!srcMat) {
    return new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.72, metalness: 0.06, envMapIntensity: 0.68 });
  }
  const cacheKey = unique ? null : `${srcMat.uuid}_${srcMat.name || ''}`;
  if (cacheKey && _pbrMatCache.has(cacheKey)) {
    return _pbrMatCache.get(cacheKey);
  }

  const mName = srcMat.name || '';
  const isGlow = isHighGlowMaterialName(mName);
  const isMetal = /BRONZE|IRON|STEEL|METAL|COPPER|RIVET|GOLD|CHROME|CARBON|HAZARD/i.test(mName);
  const isGlass = /GLASS|CURTAIN|FLUID/i.test(mName);
  const isTile = /TILE|ROOF|CLAY/i.test(mName);
  const isFoliage = /LEAF|WILLOW|GRASS|BUSH/i.test(mName);
  const isTranslucentGlass = srcMat.transparent || (typeof srcMat.opacity === 'number' && srcMat.opacity < 0.92);

  const map = srcMat.map ? tuneTextureSampling(srcMat.map) : null;
  const emissiveMap = srcMat.emissiveMap ? tuneTextureSampling(srcMat.emissiveMap) : null;
  const hasEmissiveColor = srcMat.emissive && (srcMat.emissive.r > 0.01 || srcMat.emissive.g > 0.01 || srcMat.emissive.b > 0.01);

  const baseColor = srcMat.color ? srcMat.color.clone() : new THREE.Color('#E8E2D8');
  let roughness = 0.70;
  let metalness = 0.06;
  let bumpScale = 0.075;
  let envMapIntensity = 0.72;

  if (/PUDONG_FRAME/i.test(mName)) {
    baseColor.set('#5C738A');
    roughness = 0.26;
    metalness = 0.78;
    bumpScale = 0.02;
    envMapIntensity = 1.28;
  } else if (isGlass) {
    roughness = 0.14;
    metalness = 0.56;
    bumpScale = 0.015;
    envMapIntensity = 1.42;
  } else if (isMetal) {
    roughness = 0.28;
    metalness = 0.80;
    bumpScale = 0.04;
    envMapIntensity = 1.25;
  } else if (isTile) {
    roughness = 0.46;
    metalness = 0.12;
    bumpScale = 0.095;
    envMapIntensity = 0.85;
  } else if (isFoliage) {
    roughness = 0.82;
    metalness = 0.0;
    bumpScale = 0.04;
    envMapIntensity = 0.48;
  } else if (isGlow) {
    roughness = 0.24;
    metalness = 0.05;
    bumpScale = 0.0;
    envMapIntensity = 0.55;
  }

  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness,
    metalness,
    envMapIntensity,
    transparent: isTranslucentGlass,
    opacity: isTranslucentGlass ? Math.min(0.72, srcMat.opacity ?? 0.52) : 1.0,
    fog: true,
  });

  if (map) {
    mat.map = map;
    if (!isGlow && !isGlass && !isFoliage) {
      const pbr = generatePbrNormalAndRoughnessFromTexture(map, {
        normalStrength: isTile ? 2.6 : (isMetal ? 1.4 : 2.35),
        roughBase: roughness,
        roughContrast: isMetal ? 0.14 : (isTile ? 0.22 : 0.24),
        invertRough: isTile,
      });
      if (pbr) {
        mat.normalMap = pbr.normalMap;
        const ns = isTile ? 0.92 : (isMetal ? 0.38 : 0.88);
        mat.normalScale.set(ns, ns);
        mat.roughnessMap = pbr.roughnessMap;
        mat.roughness = 1.0;
      } else {
        mat.bumpMap = map;
        mat.bumpScale = bumpScale;
      }
    }
  }

  if (emissiveMap) {
    mat.emissive = new THREE.Color('#FFFFFF');
    mat.emissiveMap = emissiveMap;
    mat.emissiveIntensity = /WARM_WIN|CLOCK_FACE/i.test(mName) ? 1.55 : 1.45;
  } else if (hasEmissiveColor || isGlow) {
    if (/BULLION_GOLD_GLOW/i.test(mName)) {
      mat.emissive = new THREE.Color('#D97706');
      mat.emissiveIntensity = 0.55;
      mat.metalness = 0.88;
      mat.roughness = 0.22;
    } else if (/WARM_WIN/i.test(mName)) {
      mat.color.set('#FFDDA0');
      mat.emissive = new THREE.Color('#FFB84D');
      mat.emissiveIntensity = 1.55;
    } else if (/CLOCK_FACE/i.test(mName)) {
      mat.emissive = new THREE.Color('#FFE8AA');
      mat.emissiveIntensity = 1.35;
    } else if (/NEON|LANTERN|CRUISE_LED|BEACON/i.test(mName)) {
      mat.emissive = hasEmissiveColor ? srcMat.emissive.clone() : baseColor.clone();
      mat.emissiveIntensity = 2.45;
    } else if (hasEmissiveColor) {
      mat.emissive = srcMat.emissive.clone();
      mat.emissiveIntensity = Math.min(2.1, Math.max(0.45, (srcMat.emissiveIntensity ?? 1.0) * 0.95));
    }
  }

  mat.userData.sharedPixelMat = true;
  if (cacheKey) _pbrMatCache.set(cacheKey, mat);
  return mat;
}

function hydrateTemplatesFromGltf(gltf, packKey) {
  const rootScene = gltf?.scene;
  if (rootScene) {
    for (const child of rootScene.children) {
      const cleanName = (child.userData?.name || child.name || '').split('.')[0];
      if (
        cleanName.startsWith('Armada_') ||
        cleanName.startsWith('Landmark_') ||
        cleanName.startsWith('Infra_') ||
        cleanName.startsWith('Mod_') ||
        cleanName.startsWith('Kit_') ||
        cleanName.startsWith('Vehicle_') ||
        cleanName.startsWith('Prop_') ||
        cleanName.startsWith('Furn_')
      ) {
        _templates.set(cleanName, child);
      }
    }
  }
  _packState[packKey] = 'ready';
  _flushPendingHydrations();
  _flushTemplateWatchers();
}

export function getShanghaiPackReadiness() {
  const heroReady = _packState.hero === 'ready';
  const armadaReady = _packState.armada === 'ready';
  const streetkitReady = _packState.streetkit === 'ready';
  const urbanPartsReady = _packState.urbanParts === 'ready';
  return {
    heroReady,
    armadaReady,
    streetkitReady,
    urbanPartsReady,
    allReady: heroReady && armadaReady && streetkitReady && urbanPartsReady && _pendingHydrations.length === 0,
    templateCount: _templates.size,
    pendingCount: _pendingHydrations.length,
  };
}

function _flushTemplateWatchers() {
  if (!_templateWatchers.length) return;
  for (let i = _templateWatchers.length - 1; i >= 0; i--) {
    const w = _templateWatchers[i];
    const tpl = _templates.get(w.assetName);
    if (tpl) {
      _templateWatchers.splice(i, 1);
      try {
        w.cb(cloneAndBindAsset(tpl));
      } catch (err) {
        console.warn('[BlenderShanghaiLandmarks3D] Template watcher failed for', w.assetName, err);
      }
    }
  }
}

export function whenGlbTemplateReady(assetName, cb) {
  preloadShanghaiGlbPacks();
  const tpl = _templates.get(assetName);
  if (tpl) {
    cb(cloneAndBindAsset(tpl));
    return;
  }
  _templateWatchers.push({ assetName, cb });
}

function _flushPendingHydrations() {
  if (!_pendingHydrations.length) return;
  const remaining = [];
  const anyLoading = (
    _packState.hero === 'loading' ||
    _packState.armada === 'loading' ||
    _packState.streetkit === 'loading' ||
    _packState.urbanParts === 'loading'
  );
  for (const task of _pendingHydrations) {
    if (task.generationId !== _activeGenerationId) {
      continue;
    }
    const tpl = _templates.get(task.assetName);
    if (tpl) {
      try {
        task.apply(tpl);
      } catch (err) {
        console.warn('[BlenderShanghaiLandmarks3D] Hydration failed for', task.assetName, err);
      }
    } else if (anyLoading) {
      remaining.push(task);
    }
  }
  _pendingHydrations = remaining;
}

export function getShanghaiHydrationGeneration() {
  return _activeGenerationId;
}

export function invalidateShanghaiHydrations() {
  _activeGenerationId += 1;
  _pendingHydrations = [];
  _cruiseLedMaterials.clear();
}

export function preloadShanghaiGlbPacks() {
  if (typeof window === 'undefined') return;
  const loader = new GLTFLoader();

  if (_packState.hero === 'idle') {
    _packState.hero = 'loading';
    loader.load(
      HERO_GLB_URL,
      (gltf) => hydrateTemplatesFromGltf(gltf, 'hero'),
      undefined,
      (err) => {
        console.warn('[BlenderShanghaiLandmarks3D] Failed to load hero landmarks GLB:', err);
        _packState.hero = 'failed';
        _flushPendingHydrations();
      }
    );
  }

  if (_packState.armada === 'idle') {
    _packState.armada = 'loading';
    loader.load(
      ARMADA_GLB_URL,
      (gltf) => hydrateTemplatesFromGltf(gltf, 'armada'),
      undefined,
      (err) => {
        console.warn('[BlenderShanghaiLandmarks3D] Failed to load demolition armada GLB:', err);
        _packState.armada = 'failed';
        _flushPendingHydrations();
      }
    );
  }

  if (_packState.streetkit === 'idle') {
    _packState.streetkit = 'loading';
    loader.load(
      STREETKIT_GLB_URL,
      (gltf) => hydrateTemplatesFromGltf(gltf, 'streetkit'),
      undefined,
      (err) => {
        console.warn('[BlenderShanghaiLandmarks3D] Failed to load streetkit GLB:', err);
        _packState.streetkit = 'failed';
        _flushPendingHydrations();
      }
    );
  }

  if (_packState.urbanParts === 'idle') {
    _packState.urbanParts = 'loading';
    loader.load(
      URBAN_PARTS_GLB_URL,
      (gltf) => hydrateTemplatesFromGltf(gltf, 'urbanParts'),
      undefined,
      (err) => {
        console.warn('[BlenderShanghaiLandmarks3D] Failed to load urban parts GLB:', err);
        _packState.urbanParts = 'failed';
        _flushPendingHydrations();
      }
    );
  }
}

const _tintedMatCache = new Map();
function getTintedFacadeMaterial(baseMat, tintHex) {
  if (!tintHex || !baseMat) return baseMat;
  const key = `${baseMat.uuid}_${tintHex}`;
  if (_tintedMatCache.has(key)) return _tintedMatCache.get(key);
  const cloned = baseMat.clone();
  const tint = new THREE.Color(tintHex);
  cloned.color.multiply(tint);
  cloned.userData.sharedPixelMat = true;
  _tintedMatCache.set(key, cloned);
  return cloned;
}

function isTintableWallMaterial(name = '') {
  return /ARTDECO_STONE|ARTDECO_TRIM|BUND_GRANITE|SHIKUMEN_BRICK|RED_BRICK|PLASTER_WHITE|PUDONG_CURTAIN/i.test(name);
}

function cloneAndBindAsset(template, { castShadow = true, receiveShadow = true, trackCruiseLed = false, tintHex = null } = {}) {
  const clone = template.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);

  clone.traverse((node) => {
    if (!node.isMesh) return;
    const isLedNode = /Cruise_LED_Band/i.test(node.parent?.name || '') || /CRUISE_LED/i.test(node.material?.name || '');
    const mName = node.material?.name || '';
    const isGlow = isHighGlowMaterialName(mName) || isLedNode;

    if (Array.isArray(node.material)) {
      node.material = node.material.map((m) => {
        const bm = convertToStylizedPbrMaterial(m);
        return (tintHex && isTintableWallMaterial(m?.name || '')) ? getTintedFacadeMaterial(bm, tintHex) : bm;
      });
    } else if (isLedNode && trackCruiseLed) {
      const uniqueLedMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#FF4FA3'),
        emissive: new THREE.Color('#FF3D9A'),
        emissiveIntensity: 2.35,
        roughness: 0.25,
        fog: true,
      });
      node.material = uniqueLedMat;
      _cruiseLedMaterials.add(uniqueLedMat);
    } else {
      const bm = convertToStylizedPbrMaterial(node.material);
      node.material = (tintHex && isTintableWallMaterial(mName)) ? getTintedFacadeMaterial(bm, tintHex) : bm;
    }

    node.castShadow = isGlow ? false : castShadow;
    node.receiveShadow = receiveShadow;
    if (isGlow) {
      node.userData.skipNormalPass = true;
    }
    if (node.geometry) {
      node.geometry.userData = node.geometry.userData || {};
      node.geometry.userData.sharedGeo = true;
    }
  });

  return clone;
}

export function findSubNodeByPrefix(root, prefix) {
  let found = null;
  root.traverse((obj) => {
    if (found) return;
    const nm = (obj.userData?.name || obj.name || '').split('.')[0];
    if (nm === prefix || nm.startsWith(prefix)) {
      found = obj;
    }
  });
  return found;
}

/**
 * Mounts a Blender GLB asset into `parentGroup` immediately if loaded,
 * or queues hydration as soon as the GLB finishes downloading.
 */
export function mountShanghaiGlbAsset(parentGroup, assetName, {
  x = 0,
  y = 0,
  z = 0,
  rotationY = 0,
  scale = 1.0,
  scaleVec = null,
  castShadow = true,
  receiveShadow = true,
  trackCruiseLed = false,
  tintHex = null,
  generationId = _activeGenerationId,
  onHydrated = null,
} = {}) {
  preloadShanghaiGlbPacks();

  const holder = new THREE.Group();
  holder.name = `GlbHolder_${assetName}`;
  holder.userData.dynamicNode = true;
  holder.position.set(x, y, z);
  holder.rotation.y = rotationY;
  if (scaleVec) {
    holder.scale.set(scaleVec[0], scaleVec[1], scaleVec[2]);
  } else {
    holder.scale.setScalar(scale);
  }
  parentGroup.add(holder);

  const apply = (tpl) => {
    if (!holder.parent) return;
    const instance = cloneAndBindAsset(tpl, { castShadow, receiveShadow, trackCruiseLed, tintHex });
    holder.add(instance);
    if (typeof onHydrated === 'function') {
      onHydrated(instance, holder);
    }
  };

  const existing = _templates.get(assetName);
  if (existing) {
    apply(existing);
  } else {
    _pendingHydrations.push({ assetName, generationId, apply });
  }
  return holder;
}

export function updateCruiseLedVisuals(hijacked, elapsedSec = 0) {
  if (!_cruiseLedMaterials.size) return;
  for (const mat of _cruiseLedMaterials) {
    if (hijacked) {
      const pulse = Math.sin(elapsedSec * 7.5) * 0.5 + 0.5;
      const hex = pulse > 0.45 ? 0xFACC15 : 0xF43F5E;
      mat.color.setHex(hex);
      if (mat.emissive) mat.emissive.setHex(hex);
    } else {
      mat.color.setHex(0xFF4FA3);
      if (mat.emissive) mat.emissive.setHex(0xFF3D9A);
    }
  }
}


export function markShanghaiGlbMaterialsNeedsUpdate() {
  const refreshMat = (mat) => {
    if (!mat) return;
    if (mat.map) mat.map.needsUpdate = true;
    if (mat.emissiveMap) mat.emissiveMap.needsUpdate = true;
    if (mat.normalMap) mat.normalMap.needsUpdate = true;
    if (mat.roughnessMap) mat.roughnessMap.needsUpdate = true;
    if (mat.bumpMap) mat.bumpMap.needsUpdate = true;
    mat.needsUpdate = true;
  };
  for (const mat of _pbrMatCache.values()) refreshMat(mat);
  for (const mat of _tintedMatCache.values()) refreshMat(mat);
  for (const tpl of _templates.values()) {
    tpl?.traverse?.((node) => {
      if (!node.isMesh) return;
      if (node.geometry?.attributes) {
        for (const attr of Object.values(node.geometry.attributes)) {
          if (attr) attr.needsUpdate = true;
        }
        if (node.geometry.index) node.geometry.index.needsUpdate = true;
      }
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach(refreshMat);
    });
  }
}
