/**
 * ProceduralLandmarkAssembler3D — 【云海天穹 · 黄金环岛】放射护卫摩天群 + 岛心 10,000 层通天金库巨塔程序化拼装器
 *
 * 核心架构：
 * 1. 8 座内环 (R = 845 px) 放射状护卫摩天地标（T4 ~ T5，6~14 层模块化 Jenga 切片拼装）；
 * 2. 1 座岛心正中央 (3840, 3840) 终极地标 —— 【云海天穹 · 万层通天金库巨塔】(`yh_center_10000_spire`)：
 *    - 逻辑总层数：`10,000 层`（随镀金转生周目可继续突破倍增产值）；
 *    - 高性能物理滑动窗口（18 层实体 3D 模块化切片 `y = 3.20m .. 50.00m` + 冲破云霄的渐变蓝金摩天通天塔身与 3 层动态旋转体积云环 `y = 50m .. 190m`）；
 *    - 当底层被物理轰塌抽离时，上方 18 层实体切片真实重力下坠，同时从高空塔身无缝递补新楼层切片（每 10 层必出【悬空黄金金库夹层 GoldVault】，每 25 层必出【重工护盾核芯夹层 ShieldCore】）；
 *    - 当剩余层数 `<= 18 层` 时，高空延展塔身收束完毕，塔冠【天穹全息星盘】随最后 18 层逐层轰塌落入视野，直至第 10,000 层彻底推平！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  mountShanghaiGlbAsset,
  findSubNodeByPrefix,
  getShanghaiHydrationGeneration,
} from '../models/BlenderShanghaiLandmarks3D.a09c58e2.js';
import { getCircularProceduralTowerRecipes } from '../../data/circularIslandGeography.ed83dbb1.js';
import { createVolumetricCloudMistTexture } from '../HD2DTextures.8b95352e.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;
const STORAGE_KEY = 'ep05_incremental_yunhai_v2';

export const PODIUM_HEIGHT_M = 3.20;
export const SLICE_HEIGHT_M = 2.60;

export const YUNHAI_RUBBLE_MODULES = {
  damagedSlice: 'Mod_Rubble_TiltedCrackSlice',
  pancakeCollapse: 'Mod_Rubble_PancakeSlabs',
  craterGoldPlinth: 'Mod_Rubble_CraterGoldPlinth',
};

/**
 * Squirrel3 fast deterministic 32-bit noise hash (`Eiserloh GDC 2017`).
 */
export function squirrel3Hash(position, seed = 2026888) {
  let mangled = (position | 0) >>> 0;
  mangled = Math.imul(mangled, 0xB5297A4D) >>> 0;
  mangled = (mangled + (seed >>> 0)) >>> 0;
  mangled ^= (mangled >>> 8);
  mangled = (mangled + 0x68E31DA4) >>> 0;
  mangled ^= (mangled << 8) >>> 0;
  mangled = Math.imul(mangled, 0x1B56C4E9) >>> 0;
  mangled ^= (mangled >>> 8);
  return (mangled >>> 0) / 4294967296;
}

function readSavedOverbuildParams() {
  try {
    if (typeof localStorage === 'undefined') return { prestigeLevel: 0, extraOverbuild: 0 };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { prestigeLevel: 0, extraOverbuild: 0 };
    const parsed = JSON.parse(raw);
    return {
      prestigeLevel: Math.max(0, Math.floor(Number(parsed.cityPrestigeLevel) || 0)),
      extraOverbuild: Math.max(0, Math.floor(Number(parsed.blueprints?.chaebol_overbuild) || 0)),
    };
  } catch {
    return { prestigeLevel: 0, extraOverbuild: 0 };
  }
}

export const YUNHAI_MEGA_LANDMARK_RECIPES = getCircularProceduralTowerRecipes();

let _activeProceduralLandmarks = [];
let _activeLandmarkContext = null;

export function getActiveProceduralLandmarks() {
  return _activeProceduralLandmarks;
}

export function getYunhaiMegaLandmarkSpecs() {
  return YUNHAI_MEGA_LANDMARK_RECIPES.map((r) => ({
    id: r.id,
    x: r.x,
    y: r.y,
    colW: r.colW,
    colH: r.colH,
    title: r.title,
    hardnessTier: r.hardnessTier,
    isCentralTenThousandSpire: Boolean(r.isCentralTenThousandSpire),
  }));
}

/**
 * Resolves the asset name for a given logical floor number (`1..10000`) of the Central 10,000-Floor Spire!
 */
export function resolveSpireSliceAssetForFloor(floorNumber, seed = 2026888) {
  if (floorNumber % 25 === 0) return 'Mod_Mega_Belt_ShieldCore';
  if (floorNumber % 10 === 0 || floorNumber % 10 === 5) return 'Mod_Mega_Belt_GoldVault';
  if (floorNumber % 7 === 0) return 'Mod_Mega_Shaft_TwinSkybridge';
  const r = squirrel3Hash(floorNumber * 17 + 3, seed);
  return r < 0.54 ? 'Mod_Mega_Shaft_DiamondGlass' : 'Mod_Mega_Shaft_ArtDecoFluted';
}

/**
 * Deterministically resolves the modular blueprint (`podium` + `slices[]` + `crown`) for a landmark recipe, seed & prestige cycle!
 */
export function synthesizeLandmarkModulePlan(recipe, citySeed = 2026888, towerIndex = 0, {
  prestigeLevel = 0,
  extraOverbuild = 0,
} = {}) {
  const effectiveSeed = ((citySeed >>> 0) + Math.imul(prestigeLevel | 0, 7919) + Math.imul(extraOverbuild | 0, 131)) >>> 0;

  // Special Case: 10,000-Floor Central Citadel Spire (18 physical active window slices + Cloud-Piercing Mega-Shaft)
  if (recipe.isCentralTenThousandSpire) {
    const windowCount = recipe.activePhysicalWindowSlices || 18;
    const sliceAssets = [];
    for (let s = 0; s < windowCount; s++) {
      sliceAssets.push(resolveSpireSliceAssetForFloor(s + 1, effectiveSeed));
    }
    return {
      podiumAsset: 'Mod_Mega_Podium_VaultBank',
      sliceAssets,
      crownAsset: recipe.crownAsset || 'Mod_Mega_Crown_HoloAstrolabe',
      bonusFloors: 0,
      isCentralTenThousandSpire: true,
      logicalTotalFloors: recipe.logicalTotalFloors || 10000,
      effectiveSeed,
      totalHeightM: 220.0,
    };
  }

  const baseIdx = towerIndex * 31 + 7;
  const r0 = squirrel3Hash(baseIdx, effectiveSeed);
  const r1 = squirrel3Hash(baseIdx + 1, effectiveSeed);

  const podiumAsset = recipe.podiumPool[Math.floor(r0 * recipe.podiumPool.length) % recipe.podiumPool.length];
  const span = Math.max(0, (recipe.maxSlices - recipe.minSlices) + 1);
  const baseSliceCount = recipe.minSlices + (span > 0 ? Math.floor(r1 * span) % span : 0);

  // Chaebol Prestige Overbuild: add up to +6 extra skyscraper floors (up to 15 slices on inner Ring-4 towers!)
  const bonusFloors = Math.min(6, Math.ceil(prestigeLevel * 0.9) + extraOverbuild);
  const sliceCount = Math.min(15, baseSliceCount + bonusFloors);

  const primaryShaft = recipe.shaftPool[Math.floor(squirrel3Hash(baseIdx + 2, effectiveSeed) * recipe.shaftPool.length) % recipe.shaftPool.length];
  const specialBeltChance = Math.min(0.80, 0.44 + extraOverbuild * 0.10 + prestigeLevel * 0.04);

  const sliceAssets = [];
  for (let s = 0; s < sliceCount; s++) {
    const rs = squirrel3Hash(baseIdx + 10 + s, effectiveSeed);
    if (recipe.forceTwinSkybridge && (s === 1 || s === sliceCount - 2)) {
      sliceAssets.push('Mod_Mega_Shaft_TwinSkybridge');
    } else if (extraOverbuild > 0 && s === Math.floor(sliceCount * 0.5)) {
      sliceAssets.push('Mod_Mega_Belt_GoldVault');
    } else if (s > 0 && s < sliceCount - 1 && recipe.specialBelts?.length && (s % 2 === 1 || rs < specialBeltChance)) {
      const beltIdx = Math.floor(rs * recipe.specialBelts.length) % recipe.specialBelts.length;
      sliceAssets.push(recipe.specialBelts[beltIdx]);
    } else {
      sliceAssets.push(primaryShaft);
    }
  }

  return {
    podiumAsset,
    sliceAssets,
    crownAsset: recipe.crownAsset,
    bonusFloors,
    isCentralTenThousandSpire: false,
    logicalTotalFloors: sliceAssets.length + 1,
    effectiveSeed,
    totalHeightM: (PODIUM_HEIGHT_M + sliceAssets.length * SLICE_HEIGHT_M + 4.8) * (recipe.scale || 1.0),
  };
}

function bindCrownAnimations(crownInstance, animatedNodes, phaseOffset = 0, landmarkTag = '') {
  if (!crownInstance || !animatedNodes) return;

  const astrolabeRing = findSubNodeByPrefix(crownInstance, 'Astrolabe_Ring_Pivot');
  if (astrolabeRing) {
    animatedNodes.push({ kind: 'spin_y', mesh: astrolabeRing, speed: 0.72, phase: phaseOffset, _landmarkTag: landmarkTag });
  }

  const minHand = findSubNodeByPrefix(crownInstance, 'ClockHand_Minute');
  const hrHand = findSubNodeByPrefix(crownInstance, 'ClockHand_Hour');
  if (minHand) animatedNodes.push({ kind: 'clock_hand', mesh: minHand, speed: -0.48, _landmarkTag: landmarkTag });
  if (hrHand) animatedNodes.push({ kind: 'clock_hand', mesh: hrHand, speed: -0.04, _landmarkTag: landmarkTag });

  const turretYaw = findSubNodeByPrefix(crownInstance, 'Turret_Yaw_Pivot');
  if (turretYaw) {
    animatedNodes.push({
      kind: 'turret_sweep',
      mesh: turretYaw,
      baseYaw: turretYaw.rotation.y || -0.35,
      amp: 0.52,
      speed: 0.55,
      phase: phaseOffset,
      _landmarkTag: landmarkTag,
    });
  }
}

/**
 * Builds the awe-inspiring Cloud-Piercing Stratosphere Mega-Shaft & 3 Golden Cloud Rings above the 18 physicalized base floors
 * of the 10,000-Floor Central Spire (`local y = 50m .. 190m`).
 */
function buildStratosphereSpireExtension3D(baseStartYM, animatedNodes = null) {
  const extGroup = new THREE.Group();
  extGroup.name = 'Spire10000_StratosphereExtension';
  extGroup.position.set(0, baseStartYM, 0);
  extGroup.userData.dynamicNode = true;

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#1E40AF',
    emissive: new THREE.Color('#1D4ED8'),
    emissiveIntensity: 0.34,
    roughness: 0.22,
    metalness: 0.78,
  });
  const goldRibMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    emissive: new THREE.Color('#D97706'),
    emissiveIntensity: 0.42,
    roughness: 0.26,
    metalness: 0.90,
  });
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });

  // 3 Tapered Skyscraper Super-Tiers climbing into the stratosphere (`H = 135m` above the 50m physical window!)
  const tiers = [
    { h: 42, wBot: 4.55, wTop: 3.95, y0: 0 },
    { h: 46, wBot: 3.85, wTop: 3.15, y0: 42 },
    { h: 48, wBot: 3.05, wTop: 2.15, y0: 88 },
  ];
  for (let t = 0; t < tiers.length; t++) {
    const tr = tiers[t];
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(tr.wTop, tr.wBot, tr.h, 8),
      glassMat
    );
    body.position.y = tr.y0 + tr.h * 0.5;
    body.rotation.y = Math.PI * 0.125;
    extGroup.add(body);

    // 4 Golden Structural Exoskeleton Buttress Ribs + Glowing Vault Divider Rings
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      const midR = (tr.wBot + tr.wTop) * 0.5;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, tr.h, 0.42), goldRibMat);
      rib.position.set(Math.cos(a) * midR, tr.y0 + tr.h * 0.5, Math.sin(a) * midR);
      extGroup.add(rib);
    }

    for (let b = 0; b < 4; b++) {
      const by = tr.y0 + (b + 1) * (tr.h / 4);
      const frac = (b + 1) / 4;
      const br = tr.wBot + (tr.wTop - tr.wBot) * frac + 0.18;
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(br, br, 0.85, 8), b % 2 === 0 ? goldRibMat : beaconMat);
      belt.position.y = by;
      belt.rotation.y = Math.PI * 0.125;
      extGroup.add(belt);
    }
  }

  // 3 Volumetric Cloud-Halo Rings pierced by the 10,000-Floor Spire (`local y = 8m, 38m, 76m`)
  const cloudTex = createVolumetricCloudMistTexture(4, 4);
  for (let c = 0; c < 3; c++) {
    const cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: c === 0 ? '#FEF3C7' : '#E0F2FE',
      transparent: true,
      opacity: 0.46 - c * 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2 - c * 0.4, 11.5 + c * 2.4, 24), cloudMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 6 + c * 34;
    ring.userData.skipNormalPass = true;
    extGroup.add(ring);
    if (animatedNodes) {
      animatedNodes.push({
        kind: 'formation_ring',
        mesh: ring,
        speed: (c % 2 === 0 ? 0.16 : -0.12),
        _landmarkTag: 'yunhai_mega_crown',
      });
    }
  }

  return extGroup;
}

/**
 * Assembles a single modular procedural mega-landmark in world space and returns its Jenga slice descriptor.
 */
export function assembleProceduralMegaLandmark3D(container, recipe, {
  citySeed = 2026888,
  towerIndex = 0,
  prestigeLevel = 0,
  extraOverbuild = 0,
  generationId = getShanghaiHydrationGeneration(),
  animatedNodes = null,
} = {}) {
  const plan = synthesizeLandmarkModulePlan(recipe, citySeed, towerIndex, {
    prestigeLevel,
    extraOverbuild,
  });
  const scale = recipe.scale || 1.0;

  const towerRoot = new THREE.Group();
  towerRoot.name = `ProceduralLandmark_${recipe.id}`;
  towerRoot.userData.dynamicNode = true;
  towerRoot.position.set(to3D(recipe.x), 0, to3D(recipe.y));
  towerRoot.rotation.y = recipe.rotationY || 0;
  towerRoot.scale.setScalar(scale);
  container.add(towerRoot);

  // 1. Optional Elevated Circular Skywalk Ring (`Infra_SkywalkRing`) wrapping the central 10,000-Floor Spire!
  let skywalkHolder = null;
  if (recipe.hasSkywalkRing) {
    skywalkHolder = mountShanghaiGlbAsset(container, 'Infra_SkywalkRing', {
      x: to3D(recipe.x),
      y: 0,
      z: to3D(recipe.y),
      scale: recipe.skywalkScale || 1.38,
      generationId,
      castShadow: true,
      receiveShadow: true,
    });
    if (skywalkHolder) skywalkHolder.userData.dynamicNode = true;
  }

  // 2. Modular Podium Base (`y = 0.00m .. 3.20m`)
  const podiumHolder = mountShanghaiGlbAsset(towerRoot, plan.podiumAsset, {
    x: 0,
    y: 0,
    z: 0,
    scale: 1.0,
    generationId,
    castShadow: true,
    receiveShadow: true,
  });

  // 3. Stackable Mid-Tower Shafts & High-Value Vault/Shield Belts (`y = 3.20m + k * 2.60m`)
  const sliceHolders = [];
  let cursorY = PODIUM_HEIGHT_M;
  plan.sliceAssets.forEach((assetName, idx) => {
    const isVault = /GoldVault/i.test(assetName);
    const isShield = /ShieldCore/i.test(assetName);
    const holder = mountShanghaiGlbAsset(towerRoot, assetName, {
      x: 0,
      y: cursorY,
      z: 0,
      scale: 1.0,
      generationId,
      castShadow: true,
      receiveShadow: true,
    });
    sliceHolders.push({
      index: idx,
      logicalFloorIndex: idx + 1,
      assetName,
      kind: isVault ? 'gold_vault_belt' : isShield ? 'shield_core_belt' : 'tower_shaft',
      baseYM: cursorY,
      heightM: SLICE_HEIGHT_M,
      hpMultiplier: isShield ? 1.65 : isVault ? 1.35 : 1.0,
      lootMultiplier: isVault ? 4.2 : 1.0,
      holder,
      collapsed: false,
    });
    cursorY += SLICE_HEIGHT_M;
  });

  // 3b. For the 10,000-Floor Central Spire: attach the Stratosphere Cloud-Piercing Mega-Shaft above `cursorY`!
  let stratosphereExtension = null;
  const crownStartY = recipe.isCentralTenThousandSpire ? (cursorY + 136.0) : cursorY;
  if (recipe.isCentralTenThousandSpire) {
    stratosphereExtension = buildStratosphereSpireExtension3D(cursorY, animatedNodes);
    towerRoot.add(stratosphereExtension);
  }

  // 4. Landmark Crown / Boss Railgun Turret
  const crownHolder = mountShanghaiGlbAsset(towerRoot, plan.crownAsset, {
    x: 0,
    y: crownStartY,
    z: 0,
    scale: recipe.isCentralTenThousandSpire ? 1.24 : 1.0,
    generationId,
    castShadow: true,
    receiveShadow: true,
    onHydrated: (inst) => {
      bindCrownAnimations(inst, animatedNodes, towerIndex * 0.9, 'yunhai_mega_crown');
    },
  });

  const record = {
    id: recipe.id,
    title: recipe.title,
    district: recipe.district,
    hardnessTier: recipe.hardnessTier,
    isCentralTenThousandSpire: Boolean(recipe.isCentralTenThousandSpire),
    logicalTotalFloors: plan.logicalTotalFloors,
    nextQueuedLogicalFloor: sliceHolders.length + 1,
    generationId,
    effectiveSeed: plan.effectiveSeed,
    worldX: recipe.x,
    worldY: recipe.y,
    colW: recipe.colW,
    colH: recipe.colH,
    scale,
    rotationY: recipe.rotationY || 0,
    plan,
    rootGroup: towerRoot,
    skywalkHolder,
    podiumHolder,
    sliceHolders,
    stratosphereExtension,
    crownHolder,
    crownBaseYM: crownStartY,
    windowTopYM: cursorY,
    totalHeightM: plan.totalHeightM,
    rubbleModules: YUNHAI_RUBBLE_MODULES,
  };

  towerRoot.userData.landmarkRecord = record;
  return record;
}

/**
 * Feeds newly queued upper floors into the 18-slice physical sliding window of the 10,000-Floor Spire
 * whenever bottom slices shear off! Keeps 18 crisp physical slices active until `logicalFloorsRemaining <= 18`,
 * then smoothly brings the Stratosphere Crown down for the final 18-floor climax!
 */
export function advanceTenThousandSpireWindowVisual(record, shearedCount = 1, logicalFloorsRemaining = 9999) {
  if (!record?.isCentralTenThousandSpire || !record.rootGroup) return [];
  const windowCap = 18;
  const activeSlices = record.sliceHolders.filter((s) => !s.collapsed);

  // Remove sheared bottom slices from `sliceHolders` array & recycle/spawn new top slices if upper floors remain above the window!
  const remainingAboveWindow = Math.max(0, (logicalFloorsRemaining - 1) - activeSlices.length);
  const toSpawn = Math.min(windowCap - activeSlices.length, remainingAboveWindow, Math.max(1, shearedCount));

  // Re-index active slices cleanly from bottom (0) to top
  let curY = PODIUM_HEIGHT_M;
  for (let i = 0; i < activeSlices.length; i++) {
    const sl = activeSlices[i];
    sl.index = i;
    sl.targetYM = curY;
    curY += SLICE_HEIGHT_M;
  }

  for (let k = 0; k < toSpawn; k++) {
    const floorNum = record.nextQueuedLogicalFloor++;
    const assetName = resolveSpireSliceAssetForFloor(floorNum, record.effectiveSeed || 2026888);
    const isVault = /GoldVault/i.test(assetName);
    const isShield = /ShieldCore/i.test(assetName);
    const spawnStartY = curY + Math.min(3, shearedCount) * SLICE_HEIGHT_M * 0.85;
    const holder = mountShanghaiGlbAsset(record.rootGroup, assetName, {
      x: 0,
      y: spawnStartY,
      z: 0,
      scale: 1.0,
      generationId: getShanghaiHydrationGeneration(),
      castShadow: true,
      receiveShadow: true,
    });
    activeSlices.push({
      index: activeSlices.length,
      logicalFloorIndex: floorNum,
      assetName,
      kind: isVault ? 'gold_vault_belt' : isShield ? 'shield_core_belt' : 'tower_shaft',
      baseYM: spawnStartY,
      targetYM: curY,
      dropVel: -4.0,
      heightM: SLICE_HEIGHT_M,
      hpMultiplier: isShield ? 1.65 : isVault ? 1.35 : 1.0,
      lootMultiplier: isVault ? 4.2 : 1.0,
      holder,
      collapsed: false,
    });
    curY += SLICE_HEIGHT_M;
  }

  record.sliceHolders = activeSlices;
  record.windowTopYM = curY;

  // Update Stratosphere Mega-Shaft height & Crown target height proportional to remaining 10,000 floors!
  if (record.stratosphereExtension) {
    if (logicalFloorsRemaining <= windowCap + 1) {
      record.stratosphereExtension.visible = false;
      record.crownTargetYM = curY;
    } else {
      record.stratosphereExtension.visible = true;
      const frac = Math.max(0.08, Math.min(1.0, logicalFloorsRemaining / Math.max(100, record.logicalTotalFloors || 10000)));
      record.stratosphereExtension.position.y = curY;
      record.stratosphereExtension.scale.y = frac;
      record.crownTargetYM = curY + 136.0 * frac;
    }
  }
  return activeSlices;
}

/**
 * Builds all 9 procedural modular mega-landmarks of 【云海天穹 · 黄金环岛】 (8 Ring-4 Guardian Towers + 1 Center 10,000-Floor Spire).
 */
export function buildAllYunhaiProceduralLandmarks3D(container, {
  citySeed = 2026888,
  prestigeLevel = null,
  extraOverbuild = null,
  generationId = getShanghaiHydrationGeneration(),
  animatedNodes = null,
} = {}) {
  const saved = (prestigeLevel === null || extraOverbuild === null) ? readSavedOverbuildParams() : null;
  const pLv = prestigeLevel !== null ? prestigeLevel : (saved?.prestigeLevel || 0);
  const oLv = extraOverbuild !== null ? extraOverbuild : (saved?.extraOverbuild || 0);

  const records = [];
  YUNHAI_MEGA_LANDMARK_RECIPES.forEach((recipe, idx) => {
    records.push(assembleProceduralMegaLandmark3D(container, recipe, {
      citySeed,
      towerIndex: idx,
      prestigeLevel: pLv,
      extraOverbuild: oLv,
      generationId,
      animatedNodes,
    }));
  });
  _activeProceduralLandmarks = records;
  _activeLandmarkContext = {
    container,
    citySeed,
    animatedNodes,
  };
  container.userData.proceduralLandmarks = records;
  return records;
}

/**
 * Dynamically reconstructs all procedural mega-landmarks + 10,000-Floor Spire in-place on Prestige Rebuild!
 */
export function reconstructYunhaiProceduralLandmarksForPrestige({
  prestigeLevel = 0,
  extraOverbuild = 0,
  citySeed = null,
} = {}) {
  if (!_activeLandmarkContext?.container || !_activeLandmarkContext.container.parent) {
    return _activeProceduralLandmarks;
  }
  const { container, animatedNodes } = _activeLandmarkContext;
  const seed = citySeed !== null ? citySeed : (_activeLandmarkContext.citySeed || 2026888);

  for (const rec of _activeProceduralLandmarks) {
    if (rec.rootGroup?.parent) rec.rootGroup.parent.remove(rec.rootGroup);
    if (rec.skywalkHolder?.parent) rec.skywalkHolder.parent.remove(rec.skywalkHolder);
  }
  if (Array.isArray(animatedNodes)) {
    for (let i = animatedNodes.length - 1; i >= 0; i--) {
      if (animatedNodes[i]?._landmarkTag === 'yunhai_mega_crown') {
        animatedNodes.splice(i, 1);
      }
    }
  }

  return buildAllYunhaiProceduralLandmarks3D(container, {
    citySeed: seed,
    prestigeLevel,
    extraOverbuild,
    generationId: getShanghaiHydrationGeneration(),
    animatedNodes,
  });
}

/**
 * Builds a compact miniature procedural Yunhai skyscraper for the 3D Island Panorama Diorama (`LobbyStage3D`).
 */
export function buildMiniatureYunhaiLandmark3D({
  scale = 0.28,
  podiumAsset = 'Mod_Mega_Podium_DynastyHall',
  shaftAssets = ['Mod_Mega_Shaft_DiamondGlass', 'Mod_Mega_Belt_GoldVault'],
  crownAsset = 'Mod_Mega_Crown_HoloAstrolabe',
  animatedProps = null,
} = {}) {
  const genId = getShanghaiHydrationGeneration();
  const g = new THREE.Group();
  g.name = 'MiniYunhaiProceduralLandmark3D';
  g.scale.setScalar(scale);

  mountShanghaiGlbAsset(g, podiumAsset, { x: 0, y: 0, z: 0, generationId: genId });
  let curY = PODIUM_HEIGHT_M;
  for (const sa of shaftAssets) {
    mountShanghaiGlbAsset(g, sa, { x: 0, y: curY, z: 0, generationId: genId });
    curY += SLICE_HEIGHT_M;
  }
  mountShanghaiGlbAsset(g, crownAsset, {
    x: 0,
    y: curY,
    z: 0,
    generationId: genId,
    onHydrated: (inst) => {
      const ring = findSubNodeByPrefix(inst, 'Astrolabe_Ring_Pivot');
      if (ring && animatedProps) {
        animatedProps.push({ kind: 'spin_y', mesh: ring, speed: 0.85 });
      }
    },
  });
  return g;
}
