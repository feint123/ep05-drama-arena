/**
 * ProceduralLandmarkAssembler3D — 【云海市 · 黄金湾】确定性种子 + 转生周目违建加盖程序化摩天地标拼装器
 *
 * 设计目标（衔接第三步 Jenga 逐层坍塌 & 第四步 转生周目财阀违建拔高循环）：
 * 1. 100% 虚构化摩天地标：基于 Blender 5.3.1 导出的 `yunhai_megakit.glb.data` 16 件模块化组件
 *    （4 款底座 Podium `H = 3.20m` + 5 款标准层/高价值夹层 Shaft & Belt `H = 2.60m` + 4 款塔冠/Boss 炮塔 Crown + 3 款废墟模块 Rubble）
 *    按 Squirrel3 确定性哈希种子动态拼装 6 座云海市地标巨塔！
 * 2. 转生周目动态拔高（Chaebol Prestige Overbuild）：
 *    随着玩家【镀金转生周目 (`cityPrestigeLevel`)】与【违建金库加盖令 (`chaebol_overbuild`)】提升，
 *    财阀会在下一轮连夜把摩天巨塔从 4~6 层一路违建拔高至 **10~12 层（36m+ 擎天巨塔）**，并大幅加密【悬空黄金金库夹层 (`GoldVault`)】与【护盾腰带 (`ShieldCore`)】！
 * 3. Jenga 逐层可破坏数据结构：每座组装地标均生成结构化元数据记录 `sliceHolders[]`，支持原位无感热重建 `reconstructYunhaiProceduralLandmarksForPrestige()`！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  mountShanghaiGlbAsset,
  findSubNodeByPrefix,
  getShanghaiHydrationGeneration,
} from '../models/BlenderShanghaiLandmarks3D.12ba2820.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;
const STORAGE_KEY = 'ep05_incremental_yunhai_v1';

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

/**
 * 6 Core Procedural Mega-Landmarks in 【云海市 · 黄金湾】
 * Coordinates & collider footprints align 1:1 with urban road/park/embankment reservations.
 */
export const YUNHAI_MEGA_LANDMARK_RECIPES = [
  {
    id: 'yh_holo_astrolabe_citadel',
    title: '天穹全息星盘总塔',
    district: '天穹财阀岛核芯环岛',
    x: 5600,
    y: 1980,
    colW: 256,
    colH: 256,
    scale: 1.06,
    rotationY: 0.0,
    hardnessTier: 5,
    hasSkywalkRing: true,
    podiumPool: ['Mod_Mega_Podium_DynastyHall', 'Mod_Mega_Podium_VaultBank'],
    shaftPool: ['Mod_Mega_Shaft_DiamondGlass', 'Mod_Mega_Shaft_ArtDecoFluted'],
    specialBelts: ['Mod_Mega_Belt_GoldVault', 'Mod_Mega_Belt_ShieldCore'],
    crownAsset: 'Mod_Mega_Crown_HoloAstrolabe',
    minSlices: 4,
    maxSlices: 5,
  },
  {
    id: 'yh_mecha_railgun_tower',
    title: '苏氏天穹重工电磁炮主塔',
    district: '天穹财阀岛北翼要塞',
    x: 6780,
    y: 1520,
    colW: 240,
    colH: 240,
    scale: 1.08,
    rotationY: -0.32,
    hardnessTier: 6,
    podiumPool: ['Mod_Mega_Podium_MechaBunker'],
    shaftPool: ['Mod_Mega_Shaft_DiamondGlass', 'Mod_Mega_Shaft_TwinSkybridge'],
    specialBelts: ['Mod_Mega_Belt_ShieldCore', 'Mod_Mega_Belt_GoldVault'],
    crownAsset: 'Mod_Mega_Crown_MechaRailgun',
    minSlices: 5,
    maxSlices: 6,
  },
  {
    id: 'yh_twin_skybridge_tower',
    title: '双子连廊钻石金库大厦',
    district: '天穹财阀岛东翼金融街',
    x: 6800,
    y: 2320,
    colW: 236,
    colH: 212,
    scale: 1.05,
    rotationY: -0.22,
    hardnessTier: 5,
    podiumPool: ['Mod_Mega_Podium_VaultBank', 'Mod_Mega_Podium_MechaBunker'],
    shaftPool: ['Mod_Mega_Shaft_TwinSkybridge', 'Mod_Mega_Shaft_DiamondGlass'],
    specialBelts: ['Mod_Mega_Belt_GoldVault'],
    forceTwinSkybridge: true,
    crownAsset: 'Mod_Mega_Crown_TwinHornHelipad',
    minSlices: 4,
    maxSlices: 5,
  },
  {
    id: 'yh_twin_horn_helipad_tower',
    title: '星耀霓虹双角传媒塔',
    district: '天穹财阀岛南翼广场',
    x: 6240,
    y: 2580,
    colW: 220,
    colH: 220,
    scale: 1.04,
    rotationY: 0.16,
    hardnessTier: 4,
    podiumPool: ['Mod_Mega_Podium_NeonMall'],
    shaftPool: ['Mod_Mega_Shaft_ArtDecoFluted', 'Mod_Mega_Shaft_DiamondGlass'],
    specialBelts: ['Mod_Mega_Belt_GoldVault', 'Mod_Mega_Shaft_TwinSkybridge'],
    crownAsset: 'Mod_Mega_Crown_TwinHornHelipad',
    minSlices: 4,
    maxSlices: 5,
  },
  {
    id: 'yh_vault_grand_hotel',
    title: '黄金堤万国金库大饭店',
    district: '黄金堤金融长廊北段',
    x: 3900,
    y: 2050,
    colW: 220,
    colH: 184,
    scale: 0.98,
    rotationY: Math.PI * 0.44,
    hardnessTier: 4,
    podiumPool: ['Mod_Mega_Podium_VaultBank', 'Mod_Mega_Podium_DynastyHall'],
    shaftPool: ['Mod_Mega_Shaft_ArtDecoFluted'],
    specialBelts: ['Mod_Mega_Belt_GoldVault'],
    crownAsset: 'Mod_Mega_Crown_HoloAstrolabe',
    minSlices: 3,
    maxSlices: 4,
  },
  {
    id: 'yh_gothic_clock_tower',
    title: '黄金堤哥特四面金钟楼',
    district: '黄金堤金融长廊中段',
    x: 3820,
    y: 2760,
    colW: 220,
    colH: 184,
    scale: 0.98,
    rotationY: Math.PI * 0.48,
    hardnessTier: 4,
    podiumPool: ['Mod_Mega_Podium_VaultBank'],
    shaftPool: ['Mod_Mega_Shaft_ArtDecoFluted'],
    specialBelts: ['Mod_Mega_Belt_GoldVault'],
    crownAsset: 'Mod_Mega_Crown_GothicClock',
    minSlices: 3,
    maxSlices: 4,
  },
];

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
  }));
}

/**
 * Deterministically resolves the modular blueprint (`podium` + `slices[]` + `crown`) for a landmark recipe, seed & prestige cycle!
 */
export function synthesizeLandmarkModulePlan(recipe, citySeed = 2026888, towerIndex = 0, {
  prestigeLevel = 0,
  extraOverbuild = 0,
} = {}) {
  const effectiveSeed = ((citySeed >>> 0) + Math.imul(prestigeLevel | 0, 7919) + Math.imul(extraOverbuild | 0, 131)) >>> 0;
  const baseIdx = towerIndex * 31 + 7;
  const r0 = squirrel3Hash(baseIdx, effectiveSeed);
  const r1 = squirrel3Hash(baseIdx + 1, effectiveSeed);

  const podiumAsset = recipe.podiumPool[Math.floor(r0 * recipe.podiumPool.length) % recipe.podiumPool.length];
  const span = Math.max(0, (recipe.maxSlices - recipe.minSlices) + 1);
  const baseSliceCount = recipe.minSlices + (span > 0 ? Math.floor(r1 * span) % span : 0);

  // Chaebol Prestige Overbuild: add up to +7 extra skyscraper floors (max 12 slices + Podium = ~42m mega-citadel!)
  const bonusFloors = Math.min(7, Math.ceil(prestigeLevel * 0.9) + extraOverbuild);
  const sliceCount = Math.min(12, baseSliceCount + bonusFloors);

  const primaryShaft = recipe.shaftPool[Math.floor(squirrel3Hash(baseIdx + 2, effectiveSeed) * recipe.shaftPool.length) % recipe.shaftPool.length];
  const specialBeltChance = Math.min(0.78, 0.42 + extraOverbuild * 0.10 + prestigeLevel * 0.04);

  const sliceAssets = [];
  for (let s = 0; s < sliceCount; s++) {
    const rs = squirrel3Hash(baseIdx + 10 + s, effectiveSeed);
    if (recipe.forceTwinSkybridge && (s === 1 || s === sliceCount - 2)) {
      sliceAssets.push('Mod_Mega_Shaft_TwinSkybridge');
    } else if (extraOverbuild > 0 && s === Math.floor(sliceCount * 0.5)) {
      // Guaranteed golden vault floor right in the middle when Chaebol Overbuild Blueprint is active!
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

  // 1. Optional Elevated Circular Skywalk Ring (`Infra_SkywalkRing`) wrapping the central tower!
  let skywalkHolder = null;
  if (recipe.hasSkywalkRing) {
    skywalkHolder = mountShanghaiGlbAsset(container, 'Infra_SkywalkRing', {
      x: to3D(recipe.x),
      y: 0,
      z: to3D(recipe.y),
      scale: 1.08,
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
      assetName,
      kind: isVault ? 'gold_vault_belt' : isShield ? 'shield_core_belt' : 'tower_shaft',
      baseYM: cursorY,
      heightM: SLICE_HEIGHT_M,
      hpMultiplier: isShield ? 1.65 : isVault ? 1.35 : 1.0,
      lootMultiplier: isVault ? 4.2 : 1.0,
      holder,
    });
    cursorY += SLICE_HEIGHT_M;
  });

  // 4. Landmark Crown / Boss Railgun Turret (`y = cursorY`)
  const crownHolder = mountShanghaiGlbAsset(towerRoot, plan.crownAsset, {
    x: 0,
    y: cursorY,
    z: 0,
    scale: 1.0,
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
    crownHolder,
    crownBaseYM: cursorY,
    totalHeightM: plan.totalHeightM,
    rubbleModules: YUNHAI_RUBBLE_MODULES,
  };

  towerRoot.userData.landmarkRecord = record;
  return record;
}

/**
 * Builds all 6 procedural modular mega-landmarks of 【云海市 · 黄金湾】.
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
 * Dynamically reconstructs all 6 procedural mega-landmarks in-place with taller floor stacks & fresh modular combinations
 * whenever the player triggers a Prestige Rebuild ("城市镀金转生 · 财阀违建加盖")!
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

  // Remove old landmark groups & skywalks cleanly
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
 * Builds a compact miniature procedural Yunhai skyscraper for the 3D Soundstage Lobby Diorama (`LobbyStage3D`).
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
