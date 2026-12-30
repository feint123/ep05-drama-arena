/**
 * ProceduralLandmarkAssembler3D — 【云海天穹 · 黄金环岛】100% 微体素放射护卫摩天群 + 岛心 10,000 层通天金库巨塔程序化拼装器
 *
 * 全面升级为 100% 3D 贪心网格微体素架构 (`VoxelSkyscraperModules3D`)：
 * 1. 8 座内环 (R = 845 px) 放射状护卫摩天地标（T4 ~ T5，6~15 层微体素 Jenga 切片，支持受击实时啃噬外立面与工字钢骨架）；
 * 2. 1 座岛心正中央 (3840, 3840) 终极地标 —— 【云海天穹 · 万层通天金库巨塔】(`yh_center_10000_spire`)：
 *    - 18 层实体微体素滑动窗口 (`y = 3.20m .. 50.00m`) + 136m 阶梯微体素穿云塔身 (`buildVoxelStratosphereSpireExtension3D`)；
 *    - 环绕岛心广场的 3D 微体素悬空环形连廊 (`Infra_SkywalkRing`)！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  findSubNodeByPrefix,
  getShanghaiHydrationGeneration,
} from '../models/BlenderShanghaiLandmarks3D.75f71b85.js';
import { getCircularProceduralTowerRecipes } from '../../data/circularIslandGeography.b73d6b15.js';
import {
  mountVoxelSkyscraperModule,
  buildVoxelStratosphereSpireExtension3D,
} from './VoxelSkyscraperModules3D.b831ef00.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;
const STORAGE_KEY = 'ep05_incremental_yunhai_v3';

export const PODIUM_HEIGHT_M = 3.20;
export const SLICE_HEIGHT_M = 2.60;

export const YUNHAI_RUBBLE_MODULES = {
  damagedSlice: 'Mod_Rubble_TiltedCrackSlice',
  pancakeCollapse: 'Mod_Rubble_PancakeSlabs',
  craterGoldPlinth: 'Mod_Rubble_CraterGoldPlinth',
};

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

export function resolveSpireSliceAssetForFloor(floorNumber, seed = 2026888) {
  if (floorNumber % 25 === 0) return 'Mod_Mega_Belt_ShieldCore';
  if (floorNumber % 10 === 0 || floorNumber % 10 === 5) return 'Mod_Mega_Belt_GoldVault';
  if (floorNumber % 7 === 0) return 'Mod_Mega_Shaft_TwinSkybridge';
  const r = squirrel3Hash(floorNumber * 17 + 3, seed);
  return r < 0.54 ? 'Mod_Mega_Shaft_DiamondGlass' : 'Mod_Mega_Shaft_ArtDecoFluted';
}

export function synthesizeLandmarkModulePlan(recipe, citySeed = 2026888, towerIndex = 0, {
  prestigeLevel = 0,
  extraOverbuild = 0,
} = {}) {
  const effectiveSeed = ((citySeed >>> 0) + Math.imul(prestigeLevel | 0, 7919) + Math.imul(extraOverbuild | 0, 131)) >>> 0;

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

  const bonusFloors = Math.min(6, Math.ceil(prestigeLevel * 0.9) + extraOverbuild);
  const sliceCount = Math.min(15, baseSliceCount + bonusFloors);

  const primaryShaft = recipe.shaftPool[Math.floor(squirrel3Hash(baseIdx + 2, effectiveSeed) * recipe.shaftPool.length) % recipe.shaftPool.length];
  const specialBeltChance = Math.min(0.80, 0.44 + extraOverbuild * 0.10 + prestigeLevel * 0.04);

  const sliceAssets = [];
  const isStepped = recipe.towerSilhouette === 'stepped_glass';
  const terraceFloorA = Math.floor(sliceCount * 0.45);
  const terraceFloorB = Math.floor(sliceCount * 0.78);
  for (let s = 0; s < sliceCount; s++) {
    const rs = squirrel3Hash(baseIdx + 10 + s, effectiveSeed);
    if (recipe.forceTwinSkybridge && (s === 1 || s === sliceCount - 2 || s === Math.floor(sliceCount * 0.5))) {
      sliceAssets.push('Mod_Mega_Shaft_TwinSkybridge');
    } else if (isStepped && (s === terraceFloorA || (sliceCount >= 8 && s === terraceFloorB))) {
      sliceAssets.push('Mod_Mega_Belt_SkyTerrace');
    } else if (extraOverbuild > 0 && s === Math.floor(sliceCount * 0.5)) {
      sliceAssets.push('Mod_Mega_Belt_GoldVault');
    } else if (s > 0 && s < sliceCount - 1 && recipe.specialBelts?.length && (s % 3 === 1 || rs < specialBeltChance * 0.65)) {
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
    towerSilhouette: recipe.towerSilhouette || 'stepped_glass',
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
  const baseYM = 0.19; // Seated cleanly on the +0.21m 3D voxel island terrace!

  const towerRoot = new THREE.Group();
  towerRoot.name = `ProceduralLandmark_${recipe.id}`;
  towerRoot.userData.dynamicNode = true;
  towerRoot.position.set(to3D(recipe.x), baseYM, to3D(recipe.y));
  towerRoot.rotation.y = recipe.rotationY || 0;
  towerRoot.scale.setScalar(scale);
  container.add(towerRoot);

  // 1. Optional Elevated Circular Voxel Skywalk Ring (`Infra_SkywalkRing`)
  let skywalkHolder = null;
  if (recipe.hasSkywalkRing) {
    skywalkHolder = mountVoxelSkyscraperModule(container, 'Infra_SkywalkRing', {
      x: to3D(recipe.x),
      y: baseYM,
      z: to3D(recipe.y),
      scale: recipe.skywalkScale || 1.38,
      castShadow: true,
      receiveShadow: true,
    });
    if (skywalkHolder) skywalkHolder.userData.dynamicNode = true;
  }

  // 2. Modular 3D Voxel Podium Base (`y = 0.00m .. 3.20m`)
  const podiumHolder = mountVoxelSkyscraperModule(towerRoot, plan.podiumAsset, {
    x: 0,
    y: 0,
    z: 0,
    scale: 1.0,
    castShadow: true,
    receiveShadow: true,
  });

  // 3. Stackable 3D Voxel Mid-Tower Shafts & High-Value Vault/Shield Belts (`y = 3.20m + k * 2.60m`)
  const sliceHolders = [];
  let cursorY = PODIUM_HEIGHT_M;
  const totalSlices = plan.sliceAssets.length;
  const useTieredSetback = !recipe.isCentralTenThousandSpire && (plan.towerSilhouette === 'stepped_glass' || plan.towerSilhouette === 'artdeco_tiered');
  let topScaleXZ = 1.0;

  plan.sliceAssets.forEach((assetName, idx) => {
    const isVault = /GoldVault/i.test(assetName);
    const isShield = /ShieldCore/i.test(assetName);
    const frac = idx / Math.max(1, totalSlices);
    // Architectural setback tapering: full lower shaft -> 0.87 mid-tier setback -> 0.75 upper pinnacle setback!
    let sliceScaleXZ = 1.0;
    if (useTieredSetback) {
      if (frac >= 0.76) sliceScaleXZ = 0.76;
      else if (frac >= 0.45) sliceScaleXZ = 0.88;
    }
    topScaleXZ = sliceScaleXZ;

    const holder = mountVoxelSkyscraperModule(towerRoot, assetName, {
      x: 0,
      y: cursorY,
      z: 0,
      scale: 1.0,
      castShadow: true,
      receiveShadow: true,
    });
    if (holder && sliceScaleXZ !== 1.0) {
      holder.scale.set(sliceScaleXZ, 1.0, sliceScaleXZ);
    }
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

  // 3b. 10,000-Floor Central Spire Voxel Stratosphere Mega-Shaft
  let stratosphereExtension = null;
  const crownStartY = recipe.isCentralTenThousandSpire ? (cursorY + 136.0) : cursorY;
  if (recipe.isCentralTenThousandSpire) {
    stratosphereExtension = buildVoxelStratosphereSpireExtension3D(cursorY);
    towerRoot.add(stratosphereExtension);
  }

  // 4. Voxel Landmark Crown / Boss Railgun Turret
  const crownHolder = mountVoxelSkyscraperModule(towerRoot, plan.crownAsset, {
    x: 0,
    y: crownStartY,
    z: 0,
    scale: recipe.isCentralTenThousandSpire ? 1.24 : 1.0,
    castShadow: true,
    receiveShadow: true,
    onHydrated: (inst) => {
      bindCrownAnimations(inst, animatedNodes, towerIndex * 0.9, 'yunhai_mega_crown');
    },
  });
  if (crownHolder && useTieredSetback && topScaleXZ !== 1.0) {
    crownHolder.scale.set(topScaleXZ, 1.0, topScaleXZ);
  }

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
    baseYM,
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

export function advanceTenThousandSpireWindowVisual(record, shearedCount = 1, logicalFloorsRemaining = 9999) {
  if (!record?.isCentralTenThousandSpire || !record.rootGroup) return [];
  const windowCap = 18;
  const activeSlices = record.sliceHolders.filter((s) => !s.collapsed);

  const remainingAboveWindow = Math.max(0, (logicalFloorsRemaining - 1) - activeSlices.length);
  const toSpawn = Math.min(windowCap - activeSlices.length, remainingAboveWindow, Math.max(1, shearedCount));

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
    const holder = mountVoxelSkyscraperModule(record.rootGroup, assetName, {
      x: 0,
      y: spawnStartY,
      z: 0,
      scale: 1.0,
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

export function buildMiniatureYunhaiLandmark3D({
  scale = 0.28,
  podiumAsset = 'Mod_Mega_Podium_DynastyHall',
  shaftAssets = ['Mod_Mega_Shaft_DiamondGlass', 'Mod_Mega_Belt_GoldVault'],
  crownAsset = 'Mod_Mega_Crown_HoloAstrolabe',
  animatedProps = null,
} = {}) {
  const g = new THREE.Group();
  g.name = 'MiniYunhaiProceduralVoxelLandmark3D';
  g.scale.setScalar(scale);

  mountVoxelSkyscraperModule(g, podiumAsset, { x: 0, y: 0, z: 0 });
  let curY = PODIUM_HEIGHT_M;
  for (const sa of shaftAssets) {
    mountVoxelSkyscraperModule(g, sa, { x: 0, y: curY, z: 0 });
    curY += SLICE_HEIGHT_M;
  }
  mountVoxelSkyscraperModule(g, crownAsset, {
    x: 0,
    y: curY,
    z: 0,
    onHydrated: (inst) => {
      const ring = findSubNodeByPrefix(inst, 'Astrolabe_Ring_Pivot');
      if (ring && animatedProps) {
        animatedProps.push({ kind: 'spin_y', mesh: ring, speed: 0.85 });
      }
    },
  });
  return g;
}
