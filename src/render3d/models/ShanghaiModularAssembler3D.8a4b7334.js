/**
 * ShanghaiModularAssembler3D — V5 Unique Per-Building Facade DNA + Hollow Seamless In-World Interiors
 *
 * Solves:
 * - Problem 6: Every building gets deterministic unique masonry tint, horizontal shop fascia sign,
 *   vertical neon blade, varied striped awnings (4 colors), outdoor AC units, window flowerboxes,
 *   procedural alley graffiti / retro posters (`涂鸦`), and varied rooftop hardware (`WaterTank`,
 *   `AcChiller`, `Skylight`, `LaundryRack`, garden terraces, copper cupolas).
 * - Problem 7: EVERY non-pavilion building is built with a HOLLOW 1F shell (`lowerShell` + `southFrontWall`
 *   + `upperCutaway`) and lazily hydrated with rich Blender `Furn_*` interior furniture so walking through
 *   ANY doorway reveals the live furnished room seamlessly with zero black-void teleport!
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  createCarvedStoneTexture,
  createMasonrySideTexture,
  createNeonSignTexture,
  createPitchedRoofTileTexture,
} from '../HD2DTextures.8b95352e.js';
import {
  mountShanghaiGlbAsset,
  getShanghaiHydrationGeneration,
} from './BlenderShanghaiLandmarks3D.75f71b85.js';
import { generatePbrNormalAndRoughnessFromTexture } from '../textures/ShanghaiPbrMaps3D.2b7ad762.js';
import {
  createWallGraffitiTexture,
  getShanghaiInteriorFloorMat,
  getShanghaiSurfaceMaterial,
} from '../textures/ShanghaiSurfaceMaterials3D.6853a4f5.js';
import { populateSeamlessInterior3D } from './ShanghaiInteriorFurnisher3D.dcd79454.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

function hashInt(n) {
  let x = (n | 0) ^ 0x9E3779B9;
  x = Math.imul(x ^ (x >>> 16), 0x85EBCA6B);
  x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35);
  return ((x ^ (x >>> 16)) >>> 0);
}

const WALL_TINTS = {
  nanjing_artdeco: ['#FFF8EE', '#F5DFC2', '#E8D5CB', '#DCE8E3', '#EFE2B8', '#E2DDD5'],
  nanjing_corner:  ['#FFF7EA', '#F2DAC0', '#E4D2CC', '#DBE5E8', '#EEE0BA'],
  bund_classic:    ['#F8F4EC', '#EAE0CE', '#DFDCD6', '#E8DAC8'],
  shikumen:        ['#E8CBC2', '#D8C2B8', '#C6A89E', '#D0C6BC', '#DFB8AA'],
  yuyuan:          ['#FAF6EE', '#F0EAD8', '#E8E3D4', '#F4EDE0'],
  pudong_modern:   ['#C8E2F4', '#B8E0DC', '#C2D0F0', '#D0DCE8'],
};

const ALL_AWNINGS = [
  'Mod_Attach_AwningRed',
  'Mod_Attach_AwningTeal',
  'Mod_Attach_AwningAmber',
  'Mod_Attach_AwningNavy',
];

const STYLE_CONFIG = {
  nanjing_artdeco: {
    bayW: 2.0,
    wallHex: '#C9BEA8',
    roofHex: '#2C3747',
    plinthHex: '#48505C',
    f1Wall: 'Mod_ArtDeco_1F_Arcade',
    f1Door: 'Mod_ArtDeco_1F_Door',
    f1Corner: 'Mod_ArtDeco_1F_Corner',
    upWall: 'Mod_ArtDeco_Upper_Win',
    upAlt: 'Mod_ArtDeco_Upper_Balcony',
    upCorner: 'Mod_ArtDeco_Upper_Corner',
    roofCap: 'Mod_ArtDeco_Roof_Parapet',
    roofAlt: 'Mod_ArtDeco_Roof_Mansard',
    supportsTurret: true,
    awnings: ALL_AWNINGS,
    neons: ['Mod_Attach_NeonVert_Red', 'Mod_Attach_NeonVert_Cyan', 'Mod_Attach_NeonVert_Gold'],
    hasAc: true,
  },
  nanjing_corner: {
    bayW: 2.0,
    wallHex: '#CEC2AA',
    roofHex: '#2B3544',
    plinthHex: '#464E59',
    f1Wall: 'Mod_ArtDeco_1F_Arcade',
    f1Door: 'Mod_ArtDeco_1F_Door',
    f1Corner: 'Mod_ArtDeco_1F_Corner',
    upWall: 'Mod_ArtDeco_Upper_Win',
    upAlt: 'Mod_ArtDeco_Upper_Balcony',
    upCorner: 'Mod_ArtDeco_Upper_Corner',
    roofCap: 'Mod_ArtDeco_Roof_Parapet',
    roofAlt: 'Mod_ArtDeco_Roof_Mansard',
    supportsTurret: true,
    forceTurret: true,
    awnings: ALL_AWNINGS,
    neons: ['Mod_Attach_NeonVert_Red', 'Mod_Attach_NeonVert_Gold', 'Mod_Attach_NeonVert_Cyan'],
    hasAc: true,
  },
  bund_classic: {
    bayW: 2.0,
    wallHex: '#BEB8AA',
    roofHex: '#2B3544',
    plinthHex: '#4A515C',
    f1Wall: 'Mod_Bund_1F_Arch',
    f1Door: 'Mod_Bund_1F_Door',
    f1Corner: null,
    upWall: 'Mod_Bund_Upper_Colonnade',
    upAlt: 'Mod_Bund_Upper_Colonnade',
    upCorner: null,
    roofCap: 'Mod_Bund_Roof_Balustrade',
    roofAlt: 'Mod_Bund_Roof_Balustrade',
    supportsTurret: false,
    awnings: ['Mod_Attach_AwningNavy', 'Mod_Attach_AwningTeal'],
    neons: [],
    hasAc: true,
  },
  shikumen: {
    bayW: 2.0,
    wallHex: '#7A5950',
    roofHex: '#26303D',
    plinthHex: '#636870',
    f1Wall: 'Mod_Shikumen_1F_Wall',
    f1Door: 'Mod_Shikumen_1F_Gate',
    f1Corner: null,
    upWall: 'Mod_Shikumen_Upper_Win',
    upAlt: 'Mod_Shikumen_Upper_Win',
    upCorner: null,
    roofCap: 'Mod_Shikumen_Roof_Gable',
    roofAlt: 'Mod_Shikumen_Roof_Gable',
    supportsTurret: false,
    awnings: ['Mod_Attach_AwningAmber', 'Mod_Attach_AwningRed'],
    neons: [],
    hasAc: true,
  },
  yuyuan: {
    bayW: 2.0,
    wallHex: '#DED7C8',
    roofHex: '#252E3A',
    plinthHex: '#646A72',
    f1Wall: 'Mod_Yuyuan_1F_Shop',
    f1Door: 'Mod_Yuyuan_1F_Shop',
    f1Corner: null,
    upWall: 'Mod_Yuyuan_Upper_Gallery',
    upAlt: 'Mod_Yuyuan_Upper_Gallery',
    upCorner: null,
    roofCap: 'Mod_Yuyuan_Roof_Eave',
    roofAlt: 'Mod_Yuyuan_Roof_Eave',
    supportsTurret: false,
    awnings: [],
    neons: [],
    hasAc: false,
  },
  pudong_modern: {
    bayW: 2.4,
    wallHex: '#235370',
    roofHex: '#334155',
    plinthHex: '#283242',
    f1Wall: 'Mod_Pudong_1F_Lobby',
    f1Door: 'Mod_Pudong_1F_Lobby',
    f1Corner: null,
    upWall: 'Mod_Pudong_Upper_Glass',
    upAlt: 'Mod_Pudong_Upper_Glass',
    upCorner: null,
    roofCap: null,
    roofAlt: null,
    supportsTurret: false,
    awnings: [],
    neons: ['Mod_Attach_NeonVert_Cyan'],
    hasAc: true,
  },
};

function inferShanghaiStyle(spec, idx) {
  if (spec.shStyle && STYLE_CONFIG[spec.shStyle]) return spec.shStyle;
  const s = `${spec.sign || ''} ${spec.id || ''}`;
  if (/绯云|古巷|青云坊|锦绣里|老宅/.test(s)) return 'shikumen';
  if (/朱雀|古坊|小笼|灌汤|茶楼|南苑/.test(s)) return 'yuyuan';
  if (/黄金堤|公馆|婚宴|大饭店|爵士|霓裳|海事/.test(s)) return 'bund_classic';
  if (/天穹|星穹|重工|金融|海景|天际/.test(s)) return 'pudong_modern';
  if (/百货|万象|角楼/.test(s)) return 'nanjing_corner';
  return idx % 3 === 0 ? 'nanjing_corner' : 'nanjing_artdeco';
}

const _sharedCoreBoxGeo = new THREE.BoxGeometry(1, 1, 1);
_sharedCoreBoxGeo.userData.sharedGeo = true;

let _sharedSpillTex = null;
let _sharedSpillMat = null;
function getWarmLightSpillMaterial() {
  if (_sharedSpillMat) return _sharedSpillMat;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 16, 2, 32, 26, 30);
    g.addColorStop(0.0, 'rgba(255, 210, 128, 0.40)');
    g.addColorStop(0.45, 'rgba(255, 178, 86, 0.16)');
    g.addColorStop(1.0, 'rgba(255, 160, 60, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  _sharedSpillTex = new THREE.CanvasTexture(c);
  _sharedSpillTex.minFilter = THREE.LinearFilter;
  _sharedSpillTex.magFilter = THREE.LinearFilter;
  _sharedSpillMat = new THREE.MeshBasicMaterial({
    map: _sharedSpillTex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  _sharedSpillMat.userData.sharedPixelMat = true;
  return _sharedSpillMat;
}

const _pbrCoreCache = new Map();
function makeCorePbrMat(key, texFactory, { roughness = 0.76, metalness = 0.06, normalStrength = 2.2, normalScale = 0.85, tintHex = null } = {}) {
  const fullKey = `${key}_${tintHex || 'base'}`;
  if (_pbrCoreCache.has(fullKey)) return _pbrCoreCache.get(fullKey);
  const map = texFactory();
  let pbr = null;
  if (map) {
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.anisotropy = 4;
    map.needsUpdate = true;
    pbr = generatePbrNormalAndRoughnessFromTexture(map, {
      normalStrength,
      roughBase: roughness,
      roughContrast: 0.22,
    });
    if (pbr?.normalMap) {
      pbr.normalMap.wrapS = THREE.RepeatWrapping;
      pbr.normalMap.wrapT = THREE.RepeatWrapping;
    }
    if (pbr?.roughnessMap) {
      pbr.roughnessMap.wrapS = THREE.RepeatWrapping;
      pbr.roughnessMap.wrapT = THREE.RepeatWrapping;
    }
  }
  const mat = new THREE.MeshStandardMaterial({
    map,
    color: tintHex ? new THREE.Color(tintHex) : new THREE.Color('#FFFFFF'),
    normalMap: pbr ? pbr.normalMap : null,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: pbr ? pbr.roughnessMap : null,
    roughness: pbr ? 1.0 : roughness,
    metalness,
    envMapIntensity: 0.72,
  });
  mat.userData.sharedPixelMat = true;
  _pbrCoreCache.set(fullKey, mat);
  return mat;
}

function applyWorldUvToBoxGeo(geo, tileSizeM = 1.8) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!pos || !norm || !uv || !tileSizeM) return;
  for (let vi = 0; vi < pos.count; vi++) {
    const x = pos.getX(vi);
    const y = pos.getY(vi);
    const z = pos.getZ(vi);
    const nx = Math.abs(norm.getX(vi));
    const ny = Math.abs(norm.getY(vi));
    if (ny > 0.5) {
      uv.setXY(vi, x / tileSizeM, z / tileSizeM);
    } else if (nx > 0.5) {
      uv.setXY(vi, z / tileSizeM, y / tileSizeM);
    } else {
      uv.setXY(vi, x / tileSizeM, y / tileSizeM);
    }
  }
  uv.needsUpdate = true;
}

function addCoreBox(parent, w, h, d, mat, x, y, z, cast = true, receive = true) {
  const m = new THREE.Mesh(_sharedCoreBoxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function addWorldUvBox(parent, w, h, d, mat, x, y, z, tileSizeM = 1.8, cast = true, receive = true) {
  const geo = new THREE.BoxGeometry(w, h, d);
  applyWorldUvToBoxGeo(geo, tileSizeM);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

export function buildModularShanghaiBuildingGroup(spec, idx = 0, hooks = null) {
  const genId = getShanghaiHydrationGeneration();
  const styleKey = inferShanghaiStyle(spec, idx);
  const cfg = STYLE_CONFIG[styleKey] || STYLE_CONFIG.nanjing_artdeco;
  const rngSeed = hashInt(idx * 97 + (spec.x | 0) * 13 + (spec.y | 0) * 7);

  // Per-building unique visual DNA!
  const tints = WALL_TINTS[styleKey] || ['#FFF8EE'];
  const tintHex = spec.wallTint || tints[rngSeed % tints.length];
  const hasGraffiti = spec.hasGraffiti ?? (styleKey !== 'yuyuan' && ((rngSeed % 5) < 3));
  const hasWindowPlanters = (rngSeed % 3) !== 0 && styleKey !== 'pudong_modern';
  const acCount = cfg.hasAc ? (1 + (rngSeed % 3)) : 0;

  const isFluidPavilion = spec.shStyle === 'pudong_pavilion' || spec.isFluidPavilion;
  const enterable = spec.enterable !== false && !isFluidPavilion;
  const bw = to3D(spec.w || 256);
  const bd = to3D(spec.d || 184);
  const cx = to3D((spec.x || 0) + (spec.w || 256) * 0.5);
  const cyElev = to3D(spec.elevationPx || 0);
  const cz = to3D((spec.y || 96) + (spec.d || 184) * 0.5);

  const root = new THREE.Group();
  root.name = `ShModBuilding_${spec.id || idx}_${styleKey}`;
  root.position.set(cx, cyElev, cz);

  // 3-Part Hollow Scene Hierarchy for Seamless Dollhouse Cutaway!
  const lowerBase = new THREE.Group();
  lowerBase.name = 'BuildingLowerShell';
  const southFrontWall = new THREE.Group();
  southFrontWall.name = 'BuildingSouthFrontWall';
  southFrontWall.userData.dynamicNode = true;
  const interiorDetailGroup = new THREE.Group();
  interiorDetailGroup.name = 'BuildingInteriorDetails';
  interiorDetailGroup.userData.dynamicNode = true;
  const upperCutaway = new THREE.Group();
  upperCutaway.name = 'BuildingUpperCutaway';
  upperCutaway.userData.dynamicNode = true;
  root.add(lowerBase, southFrontWall, interiorDetailGroup, upperCutaway);

  if (isFluidPavilion) {
    mountShanghaiGlbAsset(lowerBase, 'Mod_Pudong_Roof_FluidGlass', {
      x: 0, y: 0, z: 0, rotationY: spec.rotY || 0,
      scaleVec: [bw / 6.8, spec.scaleY || 1.0, bd / 4.8],
      generationId: genId,
    });
    const x0 = spec.x || 0;
    const y0 = spec.y || 96;
    const wPx = spec.w || 240;
    const dPx = spec.d || 168;
    return {
      spec: { ...spec, enterable: false },
      root,
      lowerBase,
      southFrontWall,
      interiorDetailGroup,
      upperCutaway,
      isCutawayActive: false,
      seamlessBlend: 0,
      interiorHydrated: true,
      hitShakeTimer: 0,
      baseRootX: cx,
      baseRootZ: cz,
      occluderRect: { minX: x0 - 16, maxX: x0 + wPx + 16, minY: y0 - 110, maxY: y0 + dPx - 16 },
      interiorBounds: null,
      doorTrigger: null,
    };
  }

  const bayW = cfg.bayW;
  const floors = Math.max(2, Math.min(4, spec.floors || (styleKey === 'shikumen' || styleKey === 'yuyuan' ? 2 : 3)));
  const floor1H = 2.4;
  const upperH = 2.0;
  const totalH = floor1H + (floors - 1) * upperH;
  const baysX = Math.max(2, Math.round(bw / bayW));
  const baysZ = Math.max(2, Math.round(bd / bayW));
  const scaleBayX = bw / (baysX * bayW);
  const scaleBayZ = bd / (baysZ * bayW);
  const stepX = bw / baysX;
  const stepZ = bd / baysZ;
  const doorBayIdx = Math.floor(baysX * 0.5);

  const plinthMat = makeCorePbrMat(`plinth_${cfg.plinthHex}`, () => createCarvedStoneTexture(cfg.plinthHex, '#26303D', '#A0ABB8'), { roughness: 0.72, normalStrength: 2.4, normalScale: 0.88 });
  const wallCoreMat = makeCorePbrMat(`wall_${cfg.wallHex}`, () => createMasonrySideTexture(cfg.wallHex), { roughness: 0.74, normalStrength: 2.2, normalScale: 0.82, tintHex });
  const innerWallMat = new THREE.MeshStandardMaterial({ color: '#EAE2D3', roughness: 0.88, metalness: 0.0 });
  innerWallMat.userData.sharedPixelMat = true;
  const flatRoofMat = getShanghaiSurfaceMaterial('flat_roof_membrane');
  const pitchedRoofMat = getShanghaiSurfaceMaterial('pitched_clay_roof');
  const floorMat = getShanghaiInteriorFloorMat(spec.interiorType || 'convenience');

  // ==================== 1. HOLLOW 1F SHELL + STYLED INTERIOR FLOOR SLAB (WORLD-SPACE UVs!) ====================
  // Solid plinth & styled interior floor (`y = 0.19m`, crisp 1.8m repeat => 0.45m tiles / 0.22m wood planks)
  addWorldUvBox(lowerBase, bw + 0.14, 0.19, bd + 0.14, plinthMat, 0, 0.095, 0, 2.0, false, true);
  const floorGeo = new THREE.BoxGeometry(bw - 0.36, 0.02, bd - 0.36);
  applyWorldUvToBoxGeo(floorGeo, 1.8);
  const floorSlabMesh = new THREE.Mesh(floorGeo, floorMat);
  floorSlabMesh.position.set(0, 0.195, 0);
  floorSlabMesh.receiveShadow = true;
  lowerBase.add(floorSlabMesh);

  // Hollow 1F interior walls (North, West, East only — South stays open inside `southFrontWall`!)
  const wt = 0.24;
  addCoreBox(lowerBase, bw - 0.30, floor1H - 0.16, wt, innerWallMat, 0, floor1H * 0.5, -bd * 0.5 + 0.24, true, true);
  addCoreBox(lowerBase, wt, floor1H - 0.16, bd - 0.30, innerWallMat, -bw * 0.5 + 0.24, floor1H * 0.5, 0, true, true);
  addCoreBox(lowerBase, wt, floor1H - 0.16, bd - 0.30, innerWallMat, bw * 0.5 - 0.24, floor1H * 0.5, 0, true, true);

  // Upper floor solid structural core + flat roof membrane slab (world-space UVs!)
  addWorldUvBox(upperCutaway, Math.max(0.6, bw - 0.68), totalH - floor1H, Math.max(0.6, bd - 0.68), wallCoreMat, 0, floor1H + (totalH - floor1H) * 0.5, 0, 2.0, true, true);
  addWorldUvBox(upperCutaway, bw + 0.06, 0.20, bd + 0.06, flatRoofMat, 0, totalH + 0.10, 0, 2.4, true, true);

  // ==================== 1A. VARIED ROOFTOP FIXTURES (PROBLEM 6!) ====================
  if (styleKey === 'nanjing_artdeco' || styleKey === 'nanjing_corner' || styleKey === 'bund_classic') {
    const roofVariant = rngSeed % 5;
    if (roofVariant === 0) {
      mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_Skylight', { x: 0, y: totalH + 0.18, z: 0, scale: 1.0, generationId: genId });
      mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_WaterTank', { x: -bw * 0.28, y: totalH + 0.18, z: -bd * 0.18, scale: 0.85, generationId: genId });
    } else if (roofVariant === 1) {
      const planterMat = new THREE.MeshStandardMaterial({ color: '#285C41', roughness: 0.85 });
      addWorldUvBox(upperCutaway, bw * 0.38, 0.26, bd * 0.42, plinthMat, -bw * 0.20, totalH + 0.28, 0, 2.0, false, true);
      addCoreBox(upperCutaway, bw * 0.34, 0.26, bd * 0.34, planterMat, -bw * 0.20, totalH + 0.46, 0, false, true);
      mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_AcChiller', { x: bw * 0.22, y: totalH + 0.18, z: -bd * 0.06, scale: 0.92, generationId: genId });
    } else if (roofVariant === 2) {
      const copperMat = new THREE.MeshStandardMaterial({ color: '#3F867A', roughness: 0.42, metalness: 0.46 });
      addWorldUvBox(upperCutaway, bw * 0.50, 0.46, bd * 0.46, wallCoreMat, 0, totalH + 0.38, 0, 2.0, true, true);
      addCoreBox(upperCutaway, bw * 0.54, 0.14, bd * 0.50, copperMat, 0, totalH + 0.66, 0, false, true);
      mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_WaterTank', { x: bw * 0.34, y: totalH + 0.18, z: -bd * 0.20, scale: 0.78, generationId: genId });
    } else if (roofVariant === 3) {
      mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_AcChiller', { x: -bw * 0.22, y: totalH + 0.18, z: 0, scale: 1.0, generationId: genId });
      mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_LaundryRack', { x: bw * 0.22, y: totalH + 0.18, z: 0.12, scale: 0.92, generationId: genId });
    } else {
      mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_Skylight', { x: -bw * 0.12, y: totalH + 0.18, z: 0, scale: 0.92, generationId: genId });
      mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_AcChiller', { x: bw * 0.26, y: totalH + 0.18, z: -bd * 0.12, scale: 0.80, generationId: genId });
    }
  } else if (styleKey === 'pudong_modern') {
    const steelTrimMat = new THREE.MeshStandardMaterial({ color: '#5A7086', roughness: 0.28, metalness: 0.76, envMapIntensity: 1.25 });
    const crownStripMat = new THREE.MeshStandardMaterial({ color: '#7DD3FC', emissive: '#38BDF8', emissiveIntensity: 1.35, roughness: 0.20 });
    addCoreBox(upperCutaway, bw + 0.08, 0.24, bd + 0.08, steelTrimMat, 0, totalH + 0.22, 0, true, true);
    addCoreBox(upperCutaway, bw + 0.12, 0.08, 0.08, crownStripMat, 0, totalH + 0.35, bd * 0.5 + 0.02, false, false);
    addCoreBox(upperCutaway, bw + 0.12, 0.08, 0.08, crownStripMat, 0, totalH + 0.35, -bd * 0.5 - 0.02, false, false);
    mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_Skylight', { x: -bw * 0.15, y: totalH + 0.24, z: 0, scale: 1.12, generationId: genId });
    mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_AcChiller', { x: bw * 0.26, y: totalH + 0.24, z: -bd * 0.12, scale: 0.96, generationId: genId });
  }

  // ==================== 1B. FULL PITCHED ROOF CAP FOR SHIKUMEN & YUYUAN ====================
  if (styleKey === 'shikumen' || styleKey === 'yuyuan') {
    const ridgeH = styleKey === 'yuyuan' ? 1.50 : 1.22;
    const roofSlopeLen = Math.hypot(bd * 0.56, ridgeH);
    const slopeAng = Math.atan2(ridgeH, bd * 0.54);
    for (const side of [-1, 1]) {
      const slopeGeo = new THREE.BoxGeometry(bw + 0.20, 0.14, roofSlopeLen);
      applyWorldUvToBoxGeo(slopeGeo, 1.6);
      const plane = new THREE.Mesh(slopeGeo, pitchedRoofMat);
      plane.position.set(0, totalH + 0.18 + ridgeH * 0.46, side * bd * 0.26);
      plane.rotation.x = side * slopeAng;
      plane.castShadow = true;
      plane.receiveShadow = true;
      upperCutaway.add(plane);
    }
    addWorldUvBox(upperCutaway, bw + 0.28, 0.20, 0.24, plinthMat, 0, totalH + 0.18 + ridgeH * 0.96, 0, 1.8, true, true);
    const triShape = new THREE.Shape();
    triShape.moveTo(-bd * 0.49, 0);
    triShape.lineTo(bd * 0.49, 0);
    triShape.lineTo(0, ridgeH * 0.95);
    triShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.18, bevelEnabled: false });
    const gUv = gableGeo.attributes.uv;
    if (gUv) {
      for (let vi = 0; vi < gUv.count; vi++) {
        gUv.setXY(vi, gUv.getX(vi) / 1.8, gUv.getY(vi) / 1.8);
      }
      gUv.needsUpdate = true;
    }
    gableGeo.rotateY(Math.PI * 0.5);
    const gableMat = styleKey === 'yuyuan' ? pitchedRoofMat : wallCoreMat;
    for (const sideX of [-1, 1]) {
      const gable = new THREE.Mesh(gableGeo, gableMat);
      gable.position.set(sideX * (bw * 0.5 - 0.18) - 0.09, totalH + 0.18, 0);
      gable.castShadow = true;
      gable.receiveShadow = true;
      upperCutaway.add(gable);
    }
    // Classic Shikumen rooftop laundry rack / water tank tucked on one slope
    if (styleKey === 'shikumen' && (rngSeed % 2 === 0)) {
      mountShanghaiGlbAsset(upperCutaway, 'Mod_Roof_LaundryRack', { x: -bw * 0.24, y: totalH + 0.18, z: bd * 0.12, scale: 0.85, generationId: genId });
    }
  }

  const mountPerimeterBay = (parent, assetName, x, y, z, rotY, sx, cast = true) => {
    if (!assetName) return;
    mountShanghaiGlbAsset(parent, assetName, {
      x, y, z, rotationY: rotY, scaleVec: [sx, 1.0, 1.0],
      tintHex, generationId: genId, castShadow: cast, receiveShadow: true,
    });
  };

  // ==================== 2. FRONT (+Z -> `southFrontWall`) & BACK (-Z -> `lowerBase`) ====================
  const useMansard = (styleKey === 'nanjing_artdeco' || styleKey === 'nanjing_corner') && ((rngSeed & 1) === 0 || spec.roofStyle === 'mansard');
  const frontRoofMod = useMansard ? cfg.roofAlt : cfg.roofCap;
  if (frontRoofMod && (styleKey === 'nanjing_artdeco' || styleKey === 'nanjing_corner' || styleKey === 'bund_classic')) {
    for (let j = 0; j < baysZ; j++) {
      const bz = -bd * 0.5 + (j + 0.5) * stepZ;
      mountPerimeterBay(upperCutaway, frontRoofMod, -bw * 0.5 + 0.12, totalH, bz, -Math.PI * 0.5, scaleBayZ, false);
      mountPerimeterBay(upperCutaway, frontRoofMod, bw * 0.5 - 0.12, totalH, bz, Math.PI * 0.5, scaleBayZ, false);
    }
  }

  // Pick a coherent awning palette per building
  const bldgAwning = cfg.awnings.length > 0 ? cfg.awnings[(rngSeed + idx) % cfg.awnings.length] : null;

  for (let i = 0; i < baysX; i++) {
    const bx = -bw * 0.5 + (i + 0.5) * stepX;
    const isDoor = (i === doorBayIdx);

    // Front (+Z) 1F placed inside `southFrontWall` so seamless walk-in smoothly peels it!
    const front1FAsset = isDoor ? cfg.f1Door : cfg.f1Wall;
    mountPerimeterBay(southFrontWall, front1FAsset, bx, 0, bd * 0.5 - 0.12, 0, scaleBayX, true);

    if (styleKey !== 'pudong_modern') {
      const spillMat = getWarmLightSpillMaterial();
      if (spillMat) {
        const spill = new THREE.Mesh(new THREE.PlaneGeometry(stepX * 1.15, 2.2), spillMat);
        spill.rotation.x = -Math.PI * 0.5;
        spill.position.set(bx, 0.12, bd * 0.5 + 1.02);
        spill.userData.skipNormalPass = true;
        southFrontWall.add(spill);
      }
    }

    // Varied striped storefront awnings (4 distinct styles!)
    if (!isDoor && bldgAwning && ((rngSeed + i) % 2 === 0 || styleKey === 'nanjing_artdeco')) {
      mountShanghaiGlbAsset(southFrontWall, bldgAwning, {
        x: bx, y: 2.08, z: bd * 0.5 + 0.06, rotationY: 0,
        scaleVec: [scaleBayX * 0.96, 1.0, 0.94], generationId: genId, castShadow: false,
      });
    }

    // Back (-Z) 1F (stays visible in `lowerBase`!)
    mountPerimeterBay(lowerBase, cfg.f1Wall, bx, 0, -bd * 0.5 + 0.12, Math.PI, scaleBayX, true);

    // Upper floors 2F..NF
    for (let f = 1; f < floors; f++) {
      const fy = floor1H + (f - 1) * upperH;
      const useBalc = f === 1 && !isDoor && cfg.upAlt !== cfg.upWall && ((rngSeed + i + f) % 2 === 0);
      mountPerimeterBay(upperCutaway, useBalc ? cfg.upAlt : cfg.upWall, bx, fy, bd * 0.5 - 0.12, 0, scaleBayX, true);
      mountPerimeterBay(upperCutaway, cfg.upWall, bx, fy, -bd * 0.5 + 0.12, Math.PI, scaleBayX, false);

      // Terracotta window flowerboxes (`花坛/花箱`) under select 2F windows!
      if (hasWindowPlanters && f === 1 && ((rngSeed + i) % 2 === 0) && !useBalc) {
        mountShanghaiGlbAsset(upperCutaway, 'Mod_Attach_WindowPlanter', {
          x: bx, y: fy + 0.18, z: bd * 0.5 + 0.18, rotationY: 0, scale: 0.96, generationId: genId, castShadow: false,
        });
      }
    }

    if (frontRoofMod) {
      mountPerimeterBay(upperCutaway, frontRoofMod, bx, totalH, bd * 0.5 - 0.12, 0, scaleBayX, true);
      mountPerimeterBay(upperCutaway, frontRoofMod, bx, totalH, -bd * 0.5 + 0.12, Math.PI, scaleBayX, false);
    }
  }

  // ==================== 3. LEFT (-X) & RIGHT (+X) SIDE FACADES ====================
  for (let j = 0; j < baysZ; j++) {
    const bz = -bd * 0.5 + (j + 0.5) * stepZ;
    mountPerimeterBay(lowerBase, cfg.f1Wall, -bw * 0.5 + 0.12, 0, bz, -Math.PI * 0.5, scaleBayZ, true);
    mountPerimeterBay(lowerBase, cfg.f1Wall, bw * 0.5 - 0.12, 0, bz, Math.PI * 0.5, scaleBayZ, true);
    for (let f = 1; f < floors; f++) {
      const fy = floor1H + (f - 1) * upperH;
      mountPerimeterBay(upperCutaway, cfg.upWall, -bw * 0.5 + 0.12, fy, bz, -Math.PI * 0.5, scaleBayZ, false);
      mountPerimeterBay(upperCutaway, cfg.upWall, bw * 0.5 - 0.12, fy, bz, Math.PI * 0.5, scaleBayZ, false);
    }
  }

  // Staggered Outdoor Split-AC Condenser Units (`空调外机`) on side walls & piers!
  for (let a = 0; a < acCount; a++) {
    const side = (a + rngSeed) % 2 === 0 ? 1 : -1;
    const fIdx = 1 + (a % Math.max(1, floors - 1));
    const ay = floor1H + (fIdx - 1) * upperH + 0.55;
    const az = -bd * 0.22 + a * 0.85;
    mountShanghaiGlbAsset(upperCutaway, 'Mod_Attach_AcUnit', {
      x: side * (bw * 0.5 + 0.08),
      y: ay,
      z: Math.min(bd * 0.34, Math.max(-bd * 0.34, az)),
      rotationY: side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      scale: 0.94,
      generationId: genId,
      castShadow: false,
    });
  }

  // Procedural Street Graffiti & Retro Shanghai Poster Murals (`涂鸦`) on side/back alley walls!
  if (hasGraffiti) {
    const gTex = createWallGraffitiTexture(rngSeed + idx * 17, styleKey);
    const gMat = new THREE.MeshBasicMaterial({ map: gTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    const gSide = (rngSeed & 1) === 0 ? 1 : -1;
    const gMesh = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(2.6, bd * 0.48), 1.32), gMat);
    gMesh.position.set(gSide * (bw * 0.5 + 0.22), 1.25, -bd * 0.08);
    gMesh.rotation.y = gSide > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    lowerBase.add(gMesh);
  }

  // Entrance-flanking flower planters outside shopfront (`花坛`, keeping doorway clear!)
  if (enterable && bw >= 6.4 && (rngSeed % 2 === 0 || styleKey === 'cafe_florist' || styleKey === 'yuyuan')) {
    for (const s of [-1, 1]) {
      mountShanghaiGlbAsset(southFrontWall, 'Furn_PottedPlant', {
        x: s * Math.min(bw * 0.38, 1.85), y: 0.11, z: bd * 0.5 + 0.42, scale: 1.05, generationId: genId, castShadow: true,
      });
    }
  }

  // ==================== 4. ART DECO CORNER DRUMS & CLOCK CUPOLA ====================
  const hasCornerDrum = Boolean(cfg.f1Corner) && (spec.hasCornerDrum || styleKey === 'nanjing_corner');
  if (hasCornerDrum) {
    const csx = spec.cornerSide === 'left' ? -1 : 1;
    const cxCorner = csx * (bw * 0.5 - 0.24);
    const czCorner = bd * 0.5 - 0.24;
    mountShanghaiGlbAsset(southFrontWall, cfg.f1Corner, {
      x: cxCorner, y: 0, z: czCorner, tintHex, scale: 0.96, generationId: genId,
    });
    for (let f = 1; f < floors; f++) {
      mountShanghaiGlbAsset(upperCutaway, cfg.upCorner, {
        x: cxCorner, y: floor1H + (f - 1) * upperH, z: czCorner, tintHex, scale: 0.96, generationId: genId,
      });
    }
  }

  const placeTurret = Boolean(cfg.forceTurret || spec.hasTurret || (cfg.supportsTurret && floors >= 3 && (rngSeed % 4 === 0)));
  if (placeTurret) {
    const tx = hasCornerDrum ? ((spec.cornerSide === 'left' ? -1 : 1) * (bw * 0.5 - 0.8)) : 0;
    const tz = hasCornerDrum ? (bd * 0.5 - 0.8) : (bd * 0.20);
    mountShanghaiGlbAsset(upperCutaway, 'Mod_ArtDeco_Roof_ClockTurret', {
      x: tx, y: totalH, z: tz, tintHex, scale: 0.88, generationId: genId,
    });
  }

  // ==================== 5. UNIQUE SHOP SIGNBOARD & VERTICAL NEON BLADES (`招牌`) ====================
  if (cfg.neons.length > 0 && ((rngSeed % 3 !== 0) || enterable)) {
    const nAsset = cfg.neons[(rngSeed + idx) % cfg.neons.length];
    const side = (idx % 2 === 0) ? 1 : -1;
    mountShanghaiGlbAsset(upperCutaway, nAsset, {
      x: side * (bw * 0.5 + 0.06),
      y: floor1H + 1.25,
      z: bd * 0.34,
      rotationY: side > 0 ? 0 : Math.PI,
      scale: 0.94,
      generationId: genId,
      castShadow: false,
    });
  }

  if (spec.sign) {
    const signTex = createNeonSignTexture(spec.sign, spec.signBg || '#451A03', spec.signFg || '#FEF08A', false);
    const sw = Math.min(bw - 0.6, 3.8);
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.65, metalness: 0.35 });
    const faceMat = new THREE.MeshBasicMaterial({ map: signTex });
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(sw, 0.46, 0.10),
      [frameMat, frameMat, frameMat, frameMat, faceMat, frameMat]
    );
    signMesh.position.set(0, floor1H + 0.18, bd * 0.5 + 0.60);
    signMesh.rotation.x = -0.08;
    signMesh.userData.dynamicNode = true;
    upperCutaway.add(signMesh);
  }

  if (enterable && (styleKey === 'shikumen' || styleKey === 'yuyuan' || styleKey === 'nanjing_artdeco')) {
    const lantMat = new THREE.MeshBasicMaterial({ color: '#FF6B35' });
    for (const side of [-1, 1]) {
      const lg = new THREE.Group();
      lg.userData.dynamicNode = true;
      lg.position.set(side * (Math.min(bw * 0.38, 1.35)), 2.08, bd * 0.5 + 0.46);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lantMat);
      bulb.position.y = -0.16;
      lg.add(bulb);
      southFrontWall.add(lg);
      if (hooks?.lanternNodes) hooks.lanternNodes.push({ mesh: lg, phase: idx * 1.1 + side });
    }
  }

  // ==================== 6. REGISTER ROOF CATS & EAVE BIRD PERCHES ====================
  if (hooks) {
    const roofY = cyElev + totalH + (useMansard ? 1.12 : 0.68);
    const catPath = [
      { x: cx * PX_PER_UNIT - bw * 0.36 * PX_PER_UNIT, y: (cz + bd * 0.5 + 0.12) * PX_PER_UNIT, yM: cyElev + 2.24 },
      { x: cx * PX_PER_UNIT - bw * 0.14 * PX_PER_UNIT, y: (cz + bd * 0.12) * PX_PER_UNIT, yM: roofY },
      { x: cx * PX_PER_UNIT + bw * 0.24 * PX_PER_UNIT, y: (cz - bd * 0.06) * PX_PER_UNIT, yM: roofY },
    ];
    if (hooks.catElevatedPaths) hooks.catElevatedPaths.push({ buildingId: spec.id, points: catPath });
    if (hooks.eaveBirdPerches) {
      hooks.eaveBirdPerches.push(
        { kind: 'eave', x: (cx - bw * 0.28) * PX_PER_UNIT, y: (cz + bd * 0.46) * PX_PER_UNIT, yM: roofY },
        { kind: 'eave', x: (cx + bw * 0.28) * PX_PER_UNIT, y: (cz + bd * 0.46) * PX_PER_UNIT, yM: roofY }
      );
    }
  }

  const x0 = spec.x || 0;
  const y0 = spec.y || 96;
  const wPx = spec.w || 256;
  const dPx = spec.d || 184;
  const doorWPx = spec.doorW || 84;
  const rearShadowPx = Math.round((totalH + 1.2) * 32);

  const entry = {
    spec: { ...spec, enterable, doorW: doorWPx },
    root,
    lowerBase,
    southFrontWall,
    interiorDetailGroup,
    upperCutaway,
    bwM: bw,
    bdM: bd,
    isCutawayActive: false,
    seamlessBlend: 0,
    interiorHydrated: false,
    hitShakeTimer: 0,
    baseRootX: cx,
    baseRootZ: cz,
    occluderRect: {
      minX: x0 - 20,
      maxX: x0 + wPx + 20,
      minY: y0 - rearShadowPx,
      maxY: y0 + dPx - 18,
    },
    interiorBounds: enterable ? {
      x0: x0 + 18,
      x1: x0 + wPx - 18,
      y0: y0 + 18,
      y1: y0 + dPx - 4,
      doorX: x0 + wPx * 0.5,
      doorW: doorWPx,
      doorY: y0 + dPx,
      cx: x0 + wPx * 0.5,
      cy: y0 + dPx * 0.5,
    } : null,
    doorTrigger: enterable ? {
      x0: x0 + (wPx - doorWPx) * 0.5 + 4,
      x1: x0 + (wPx + doorWPx) * 0.5 - 4,
      y0: y0 + dPx - 36,
      y1: y0 + dPx + 10,
      exitX: x0 + wPx * 0.5,
      exitY: y0 + dPx + 36,
    } : null,
  };

  // Lazy hydrator called by EnterableBuildingManager3D when player comes nearby!
  entry.ensureInteriorHydrated = () => {
    if (entry.interiorHydrated || !enterable) return;
    entry.interiorHydrated = true;
    populateSeamlessInterior3D(interiorDetailGroup, entry.spec, { bw, bd, genId });
  };

  return entry;
}


export function markShanghaiAssemblerMaterialsNeedsUpdate() {
  if (_sharedSpillTex) _sharedSpillTex.needsUpdate = true;
  if (_sharedSpillMat) _sharedSpillMat.needsUpdate = true;
  for (const mat of _pbrCoreCache.values()) {
    if (!mat) continue;
    if (mat.map) mat.map.needsUpdate = true;
    if (mat.normalMap) mat.normalMap.needsUpdate = true;
    if (mat.roughnessMap) mat.roughnessMap.needsUpdate = true;
    mat.needsUpdate = true;
  }
}
