/**
 * ProceduralLandmarkAssembler3D — 【云海市 · 黄金湾】确定性种子程序化摩天地标拼装器
 *
 * 设计目标（衔接第三步增量城市破坏 Jenga 逐层坍塌循环）：
 * 1. 100% 虚构化摩天地标：彻底退役现实地标整块模型，基于 Blender 5.3.1 导出的 `yunhai_megakit.glb.data` 16 件模块化组件
 *    （4 款底座 Podium `H = 3.20m` + 5 款标准层/高价值夹层 Shaft & Belt `H = 2.60m` + 4 款塔冠/Boss 炮塔 Crown + 3 款废墟模块 Rubble）
 *    按 Squirrel3 确定性哈希种子动态拼装 6 座云海市地标巨塔！
 * 2. Jenga 逐层可破坏数据结构：每座组装地标均生成结构化元数据记录 `slices[]`（含独立 `THREE.Group` 节点、`baseYM`、`heightM`、`hpTier`），
 *    供第三步增量破坏系统实现「抽掉中间金库层 -> 上方塔身重力下坠震荡 -> 底部切换废墟弹坑爆出 3D 金条」的高爽感反馈！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  mountShanghaiGlbAsset,
  findSubNodeByPrefix,
  getShanghaiHydrationGeneration,
} from '../models/BlenderShanghaiLandmarks3D.12ba2820.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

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
 * Deterministically resolves the modular blueprint (`podium` + `slices[]` + `crown`) for a landmark recipe and seed.
 */
export function synthesizeLandmarkModulePlan(recipe, citySeed = 2026888, towerIndex = 0) {
  const baseIdx = towerIndex * 31 + 7;
  const r0 = squirrel3Hash(baseIdx, citySeed);
  const r1 = squirrel3Hash(baseIdx + 1, citySeed);

  const podiumAsset = recipe.podiumPool[Math.floor(r0 * recipe.podiumPool.length) % recipe.podiumPool.length];
  const span = Math.max(0, (recipe.maxSlices - recipe.minSlices) + 1);
  const sliceCount = recipe.minSlices + (span > 0 ? Math.floor(r1 * span) % span : 0);
  const primaryShaft = recipe.shaftPool[Math.floor(squirrel3Hash(baseIdx + 2, citySeed) * recipe.shaftPool.length) % recipe.shaftPool.length];

  const sliceAssets = [];
  for (let s = 0; s < sliceCount; s++) {
    const rs = squirrel3Hash(baseIdx + 10 + s, citySeed);
    if (recipe.forceTwinSkybridge && (s === 1 || s === sliceCount - 2)) {
      sliceAssets.push('Mod_Mega_Shaft_TwinSkybridge');
    } else if (s > 0 && s < sliceCount - 1 && recipe.specialBelts?.length && (s % 2 === 1 || rs < 0.42)) {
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
    totalHeightM: (PODIUM_HEIGHT_M + sliceAssets.length * SLICE_HEIGHT_M + 4.8) * (recipe.scale || 1.0),
  };
}

function bindCrownAnimations(crownInstance, animatedNodes, phaseOffset = 0) {
  if (!crownInstance || !animatedNodes) return;

  const astrolabeRing = findSubNodeByPrefix(crownInstance, 'Astrolabe_Ring_Pivot');
  if (astrolabeRing) {
    animatedNodes.push({ kind: 'spin_y', mesh: astrolabeRing, speed: 0.72, phase: phaseOffset });
  }

  const minHand = findSubNodeByPrefix(crownInstance, 'ClockHand_Minute');
  const hrHand = findSubNodeByPrefix(crownInstance, 'ClockHand_Hour');
  if (minHand) animatedNodes.push({ kind: 'clock_hand', mesh: minHand, speed: -0.48 });
  if (hrHand) animatedNodes.push({ kind: 'clock_hand', mesh: hrHand, speed: -0.04 });

  const turretYaw = findSubNodeByPrefix(crownInstance, 'Turret_Yaw_Pivot');
  if (turretYaw) {
    animatedNodes.push({
      kind: 'turret_sweep',
      mesh: turretYaw,
      baseYaw: turretYaw.rotation.y || -0.35,
      amp: 0.52,
      speed: 0.55,
      phase: phaseOffset,
    });
  }
}

/**
 * Assembles a single modular procedural mega-landmark in world space and returns its Jenga slice descriptor.
 */
export function assembleProceduralMegaLandmark3D(container, recipe, {
  citySeed = 2026888,
  towerIndex = 0,
  generationId = getShanghaiHydrationGeneration(),
  animatedNodes = null,
} = {}) {
  const plan = synthesizeLandmarkModulePlan(recipe, citySeed, towerIndex);
  const scale = recipe.scale || 1.0;

  const towerRoot = new THREE.Group();
  towerRoot.name = `ProceduralLandmark_${recipe.id}`;
  towerRoot.userData.dynamicNode = true; // Keep slice hierarchy intact (exempt from static mesh fusion) for Step 3 Jenga destruction!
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
      hpMultiplier: isShield ? 1.6 : isVault ? 1.35 : 1.0,
      lootMultiplier: isVault ? 3.5 : 1.0,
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
      bindCrownAnimations(inst, animatedNodes, towerIndex * 0.9);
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
  generationId = getShanghaiHydrationGeneration(),
  animatedNodes = null,
} = {}) {
  const records = [];
  YUNHAI_MEGA_LANDMARK_RECIPES.forEach((recipe, idx) => {
    records.push(assembleProceduralMegaLandmark3D(container, recipe, {
      citySeed,
      towerIndex: idx,
      generationId,
      animatedNodes,
    }));
  });
  _activeProceduralLandmarks = records;
  container.userData.proceduralLandmarks = records;
  return records;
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
