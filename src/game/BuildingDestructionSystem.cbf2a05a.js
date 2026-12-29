/**
 * BuildingDestructionSystem — 【云海天穹 · 黄金环岛】放射状同心建筑物理破坏 + 10,000 层通天巨塔抽层系统 + 渐进式增量成长引擎
 *
 * 七大核心机制整合：
 * 1. 放射状由外向内硬度递增：
 *    - 外环海岸街铺圈 (Ring 1, T1, 2F) -> 星光三环商业圈 (Ring 2, T2, 3F) -> 黄金二环金融圈 (Ring 3, T3, 4F)
 *    - 核心内环护卫塔群 (Ring 4, T4-T5, 8~15F) -> 岛心终极圣殿【云海天穹 · 万层通天金库巨塔】(Center, T6, 10,000F!)
 * 2. 真正的 3D 刚体建筑物理断裂倾覆与摩天抽层飞坠：
 *    - 街铺/洋楼轰塌时，上半层刚体块沿打击反方向铰接倾斜翻倒 (`0° -> 84°`) 砸向街道，触地炸开 3D 烟尘冲击波与钢筋混凝土/钢梁/碎玻璃；
 *    - 摩天塔与 10,000 层巨塔支持单击连削多层 (`1 ~ 450+ 层/击`)，被轰断的 3D 楼层切片横向飞出翻滚坠地粉碎！
 * 3. 持续刷新的环岛财阀安保/机甲守卫：击败任意敌人均喷发高密度 3D 999.9 金砖喷泉与金库宝箱！
 * 4. 严格渐进式披露 (Progressive Disclosure) 状态输出：从单按钮傻瓜式起步，随金币与推平进度自然解锁磁暴、无人机、溢价、蓝图、转生与排行榜！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { clamp, dist } from './PhysicsCollision.87aab21e.js';
import {
  getActiveProceduralLandmarks,
  reconstructYunhaiProceduralLandmarksForPrestige,
  advanceTenThousandSpireWindowVisual,
} from '../render3d/world/ProceduralLandmarkAssembler3D.d18bf947.js';
import {
  mountShanghaiGlbAsset,
  getShanghaiHydrationGeneration,
} from '../render3d/models/BlenderShanghaiLandmarks3D.a09c58e2.js';
import { VoxelRubbleLoot3D } from '../render3d/world/VoxelRubbleLoot3D.77235738.js';
import { triggerPixelExplosion } from './ExplosionAndRangedSystem.3a1643ef.js';
import { getElevationPxAt } from '../render3d/MountainPeaks3D.5eb08efc.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_COASTAL_PROMENADE,
  R_RING_ROAD_OUTER,
  R_RING_ROAD_MID,
  R_RING_ROAD_INNER,
  toIslandPolar,
  sampleCircularIslandCoastAt,
} from '../data/circularIslandGeography.ed83dbb1.js';

const PX_PER_UNIT = 32;
const STORAGE_KEY = 'ep05_incremental_yunhai_v2';

export const HARDNESS_TIER_META = {
  1: { tier: 1, tag: 'T1', name: '外环脆皮铺', color: '#34D399' },
  2: { tier: 2, tag: 'T2', name: '星光商业楼', color: '#38BDF8' },
  3: { tier: 3, tag: 'T3', name: '钢筋金库行', color: '#A855F7' },
  4: { tier: 4, tag: 'T4', name: '内环摩天塔', color: '#F59E0B' },
  5: { tier: 5, tag: 'T5', name: '重工护卫塔', color: '#FB7185' },
  6: { tier: 6, tag: 'T6', name: '万层通天塔', color: '#FACC15' },
};

export const UPGRADE_DEFS = [
  {
    id: 'power',
    hotkey: '1',
    icon: 'hammer',
    name: '破拆威力',
    maxLevel: 60,
    accent: '#FACC15',
    costAt: (lv) => Math.round(18 * Math.pow(1.48, lv - 1)),
  },
  {
    id: 'magnet',
    hotkey: '2',
    icon: 'magnet',
    name: '磁暴吸金',
    maxLevel: 25,
    accent: '#38BDF8',
    costAt: (lv) => Math.round(22 * Math.pow(1.56, lv - 1)),
  },
  {
    id: 'drones',
    hotkey: '3',
    icon: 'drone',
    name: '重工无人机',
    maxLevel: 30,
    accent: '#34D399',
    costAt: (lv) => (lv === 0 ? 45 : Math.round(62 * Math.pow(1.58, lv))),
  },
  {
    id: 'valuation',
    hotkey: '4',
    icon: 'goldBar',
    name: '金砖溢价',
    maxLevel: 60,
    accent: '#FB7299',
    costAt: (lv) => Math.round(30 * Math.pow(1.49, lv - 1)),
  },
];

export const BLUEPRINT_DEFS = [
  {
    id: 'domino_collapse',
    icon: 'domino',
    name: '多米诺侧倾压楼',
    maxLevel: 3,
    costs: [1, 2, 4],
    accent: '#F59E0B',
    descAt: (lv) => `大楼物理倾倒时砸向邻近建筑，传递 ${lv === 0 ? 55 : Math.min(98, 55 + (lv - 1) * 20)}% 连锁崩塌伤害`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `连锁传导 ${55 + (lv - 1) * 20}%`),
  },
  {
    id: 'wrecking_ball',
    icon: 'wreckingBall',
    name: '锁链流星破拆球',
    maxLevel: 3,
    costs: [1, 2, 3],
    accent: '#38BDF8',
    descAt: (lv) => `移动或驾车时环绕 ${lv >= 1 ? 2 : 1} 颗 Blender 黑金尖刺大铁球，单指走位即可自动撞碎大楼与敌人`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `${lv >= 2 ? '双星巨球' : '单星铁球'} Lv.${lv}`),
  },
  {
    id: 'gas_cross_chain',
    icon: 'flameCross',
    name: '燃气十字大殉爆',
    maxLevel: 3,
    costs: [1, 2, 4],
    accent: '#F43F5E',
    descAt: (lv) => `推平建筑或轰穿金库层时引爆地下管网，十字四向喷发 ${210 + lv * 45}px 高爆火柱`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `十字殉爆 ${210 + (lv - 1) * 45}px`),
  },
  {
    id: 'excavator_corps',
    icon: 'excavator',
    name: '黄金液压挖掘机',
    maxLevel: 4,
    costs: [1, 2, 3, 5],
    accent: '#34D399',
    descAt: (lv) => `部署 ${Math.min(4, lv + 1)} 台 Blender 履带式黄金液压挖掘机，自动推进重锤破拆`,
    effectLabel: (lv) => (lv === 0 ? '未部署' : `${lv}台 3D 挖掘机`),
  },
  {
    id: 'orbital_dragon_cannon',
    icon: 'orbitalLaser',
    name: '天基龙王轨道炮',
    maxLevel: 3,
    costs: [2, 3, 5],
    accent: '#FACC15',
    descAt: (lv) => `每 ${(6.8 - lv * 1.2).toFixed(1)}s 自动锁定摩天巨塔降下 34m 天基激光柱（无视硬度连削多层!）`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `冷却 ${(6.8 - (lv - 1) * 1.2).toFixed(1)}s`),
  },
  {
    id: 'chaebol_overbuild',
    icon: 'city',
    name: '违建金库加盖令',
    maxLevel: 4,
    costs: [1, 2, 3, 4],
    accent: '#C084FC',
    descAt: (lv) => `内环巨塔违建加盖 +${lv + 1} 层金库层，且踩过废墟获 +35% 氮气狂飙移速`,
    effectLabel: (lv) => (lv === 0 ? '未签发' : `+${lv}层金库 · 氮气加速`),
  },
];

export const TOY_DEMOLITION_BOARDS = [
  { board: 1, title: '万层削塔最高榜', unit: '层', desc: '岛心万层通天巨塔累计轰塌总层数' },
  { board: 2, title: '拆迁首富资产榜', unit: '金砖', desc: '历史累计收割 999.9 足金砖总产值' },
  { board: 3, title: '推平大楼栋数榜', unit: '栋', desc: '历史累计夷平环岛街铺与摩天巨塔总数' },
  { board: 4, title: '狂拆爆发单轮榜', unit: '金砖', desc: '单轮狂拆悬赏最高爆发金砖纪录' },
  { board: 5, title: '镀金转生周目榜', unit: '声望', desc: '镀金转生周目 × 蓝图黑科技总阶数' },
];

function pointToAabbDist(px, py, minX, maxX, minY, maxY) {
  const cx = clamp(px, minX, maxX);
  const cy = clamp(py, minY, maxY);
  return Math.hypot(px - cx, py - cy);
}

export class BuildingDestructionSystem {
  constructor(engine) {
    this.engine = engine;
    this.sdk = null;
    this.targets = [];
    this.targetByBuildingId = new Map();
    this.targetByLandmarkId = new Map();
    this._boundWorldRef = null;
    this._boundLandmarkRef = null;
    this._boundBuildSeq = -1;

    this.state = this._loadState();
    this.sessionCollapsedCount = 0;
    this.recentFocusedTarget = null;
    this.recentFocusTimer = 0;
    this._lastShearedFloorsPop = 0;
    this._lastShearedTimer = 0;
    this._hitComboCount = 0;
    this._hitComboTimer = 0;
    this._pickupStreak = 0;
    this._pickupStreakTimer = 0;
    this._deflectToastCd = 0;
    this._ramCooldownByTarget = new Map();
    this._wreckHitCooldown = new Map();
    this._enemySpawnTimer = 0.8;

    this._incomeBuckets = [];
    this.incomePerSec = 0;

    this.blitz = {
      active: false,
      timer: 0,
      maxTimer: 60,
      roundGold: 0,
      roundCollapsed: 0,
      heatMult: 1.0,
      cooldown: 0,
    };

    this.craterNitroTimer = 0;
    this.drones = [];
    this.excavators = [];
    this.wreckingBalls = [];
    this.orbitalStrike = { timer: 0, maxTimer: 0.68, cooldown: 3.0, x: 0, y: 0, elevM: 0, scale: 1.0 };

    this.vfx3D = this.engine?.hd2d?.vfxGroup
      ? new VoxelRubbleLoot3D(this.engine.hd2d.vfxGroup)
      : null;
  }

  /** Alias used by circular radar minimap (`engine.buildingDestruction.buildings`) */
  get buildings() {
    return this.targets;
  }

  attachSdk(sdk) {
    this.sdk = sdk || null;
  }

  _defaultState() {
    return {
      goldBullion: 0,
      lifetimeGold: 0,
      totalDemolished: 0,
      spireFloorsCleared: 0,
      cityPrestigeLevel: 0,
      permits: 2,
      totalPermitsEarned: 2,
      bestBlitzGold: 0,
      bestHype: 0,
      upgrades: {
        power: 1,
        magnet: 1,
        drones: 0,
        valuation: 1,
      },
      blueprints: {
        domino_collapse: 0,
        wrecking_ball: 0,
        gas_cross_chain: 0,
        excavator_corps: 0,
        orbital_dragon_cannon: 0,
        chaebol_overbuild: 0,
      },
    };
  }

  _loadState() {
    const fallback = this._defaultState();
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        goldBullion: Math.max(0, Math.floor(Number(parsed.goldBullion) || 0)),
        lifetimeGold: Math.max(0, Math.floor(Number(parsed.lifetimeGold) || 0)),
        totalDemolished: Math.max(0, Math.floor(Number(parsed.totalDemolished) || 0)),
        spireFloorsCleared: Math.max(0, Math.floor(Number(parsed.spireFloorsCleared) || 0)),
        cityPrestigeLevel: Math.max(0, Math.floor(Number(parsed.cityPrestigeLevel) || 0)),
        permits: parsed.permits !== undefined ? Math.max(0, Math.floor(Number(parsed.permits) || 0)) : 2,
        totalPermitsEarned: parsed.totalPermitsEarned !== undefined ? Math.max(2, Math.floor(Number(parsed.totalPermitsEarned) || 2)) : 2,
        bestBlitzGold: Math.max(0, Math.floor(Number(parsed.bestBlitzGold) || 0)),
        bestHype: Math.max(0, Math.floor(Number(parsed.bestHype) || 0)),
        upgrades: {
          power: clamp(Math.floor(Number(parsed.upgrades?.power) || 1), 1, 60),
          magnet: clamp(Math.floor(Number(parsed.upgrades?.magnet) || 1), 1, 25),
          drones: clamp(Math.floor(Number(parsed.upgrades?.drones) || 0), 0, 30),
          valuation: clamp(Math.floor(Number(parsed.upgrades?.valuation) || 1), 1, 60),
        },
        blueprints: {
          domino_collapse: clamp(Math.floor(Number(parsed.blueprints?.domino_collapse) || 0), 0, 3),
          wrecking_ball: clamp(Math.floor(Number(parsed.blueprints?.wrecking_ball) || 0), 0, 3),
          gas_cross_chain: clamp(Math.floor(Number(parsed.blueprints?.gas_cross_chain) || 0), 0, 3),
          excavator_corps: clamp(Math.floor(Number(parsed.blueprints?.excavator_corps) || 0), 0, 4),
          orbital_dragon_cannon: clamp(Math.floor(Number(parsed.blueprints?.orbital_dragon_cannon) || 0), 0, 3),
          chaebol_overbuild: clamp(Math.floor(Number(parsed.blueprints?.chaebol_overbuild) || 0), 0, 4),
        },
      };
    } catch {
      return fallback;
    }
  }

  _saveState() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore sandbox quota errors
    }
  }

  // ==================== DERIVED INCREMENTAL & BLUEPRINT STATS ====================

  get demolitionTier() {
    const lv = this.state.upgrades.power || 1;
    if (lv >= 11) return 6;
    if (lv >= 8) return 5;
    if (lv >= 6) return 4;
    if (lv >= 4) return 3;
    if (lv >= 2) return 2;
    return 1;
  }

  get structDmgMult() {
    const lv = this.state.upgrades.power || 1;
    const prestigePow = 1 + (this.state.cityPrestigeLevel || 0) * 0.45;
    return Math.pow(1.34, lv - 1) * prestigePow;
  }

  get combatAtkBonusMult() {
    const lv = this.state.upgrades.power || 1;
    const bpTotal = this.totalBlueprintLevels;
    return (1 + (lv - 1) * 0.14) * (1 + bpTotal * 0.06);
  }

  get ramUnlocked() {
    return true; // Always unlocked for seamless 1-finger vehicle bulldozing!
  }

  get magnetRadiusPx() {
    const lv = this.state.upgrades.magnet || 1;
    return Math.round(215 + (lv - 1) * 68);
  }

  get blastSplashMult() {
    const lv = this.state.upgrades.magnet || 1;
    return 1 + Math.min(2.2, (lv - 1) * 0.14);
  }

  get droneCount() {
    return Math.min(6, this.state.upgrades.drones || 0);
  }

  get droneOverclockMult() {
    const lv = this.state.upgrades.drones || 0;
    return lv <= 6 ? 1.0 : Math.pow(1.35, lv - 6);
  }

  get excavatorCount() {
    return clamp(this.state.blueprints?.excavator_corps || 0, 0, 4);
  }

  get wreckingBallLevel() {
    return clamp(this.state.blueprints?.wrecking_ball || 0, 0, 3);
  }

  get dominoLevel() {
    return clamp(this.state.blueprints?.domino_collapse || 0, 0, 3);
  }

  get gasCrossLevel() {
    return clamp(this.state.blueprints?.gas_cross_chain || 0, 0, 3);
  }

  get orbitalLaserLevel() {
    return clamp(this.state.blueprints?.orbital_dragon_cannon || 0, 0, 3);
  }

  get overbuildLevel() {
    return clamp(this.state.blueprints?.chaebol_overbuild || 0, 0, 4);
  }

  get totalBlueprintLevels() {
    const bp = this.state.blueprints || {};
    return Object.values(bp).reduce((a, b) => a + (Number(b) || 0), 0);
  }

  get goldValueMult() {
    const lv = this.state.upgrades.valuation || 1;
    const prestigeMult = 1 + (this.state.cityPrestigeLevel || 0) * 0.65;
    const blitzMult = this.blitz.active ? this.blitz.heatMult : 1.0;
    return Math.pow(1.36, lv - 1) * prestigeMult * blitzMult;
  }

  getMoveSpeedMultiplier() {
    return this.craterNitroTimer > 0 ? 1.35 : 1.0;
  }

  _ensureVfx3D() {
    if (!this.vfx3D && this.engine?.hd2d?.vfxGroup) {
      this.vfx3D = new VoxelRubbleLoot3D(this.engine.hd2d.vfxGroup);
    } else if (this.vfx3D && this.engine?.hd2d?.vfxGroup) {
      this.vfx3D.attachTo(this.engine.hd2d.vfxGroup);
    }
    return this.vfx3D;
  }

  resetForNewWorld() {
    this.targets = [];
    this.targetByBuildingId.clear();
    this.targetByLandmarkId.clear();
    this._boundWorldRef = null;
    this._boundLandmarkRef = null;
    this._boundBuildSeq = -1;
    this.sessionCollapsedCount = 0;
    this.recentFocusedTarget = null;
    this.recentFocusTimer = 0;
    this._ramCooldownByTarget.clear();
    this._wreckHitCooldown.clear();
    this.blitz.active = false;
    this.blitz.timer = 0;
    this.blitz.heatMult = 1.0;
    this.craterNitroTimer = 0;
    this.vfx3D?.clear();
  }

  // ==================== CIRCULAR ISLAND RADIAL INDEXING & 10,000-FLOOR SPIRE ====================

  syncWithWorld({ force = false } = {}) {
    const engine = this.engine;
    if (!engine) return;
    const bm = engine.hd2d?.builder?.buildingManager;
    const bList = bm?.buildings || [];
    const lList = getActiveProceduralLandmarks() || [];
    const seq = engine._worldBuildSeq || 0;

    if (
      !force &&
      seq === this._boundBuildSeq &&
      bList === this._boundWorldRef &&
      lList === this._boundLandmarkRef &&
      (this.targets.length > 0 || (bList.length === 0 && lList.length === 0))
    ) {
      return;
    }

    this._boundBuildSeq = seq;
    this._boundWorldRef = bList;
    this._boundLandmarkRef = lList;
    this.targets = [];
    this.targetByBuildingId.clear();
    this.targetByLandmarkId.clear();
    this.sessionCollapsedCount = 0;
    this.recentFocusedTarget = null;

    const obstacles = engine.obstacles || [];
    for (let i = 0; i < obstacles.length; i++) {
      obstacles[i].disabled = false;
    }

    // 1. Index 72 Concentric Radial Buildings across Ring 1 (T1), Ring 2 (T2), and Ring 3 (T3)
    bList.forEach((entry, idx) => {
      const spec = entry.spec || {};
      const x0 = spec.x || 0;
      const y0 = spec.y || 96;
      const w = spec.w || 210;
      const d = spec.d || 168;
      const cx = x0 + w * 0.5;
      const cy = y0 + d * 0.5;
      const floors = spec.cga?.floors || spec.floors || 2;
      const sign = spec.sign || '环岛建筑';

      // Radial hardness tier: strictly tougher closer to island center!
      const { r } = toIslandPolar(cx, cy);
      let tier = spec.forcedHardnessTier || 1;
      if (!spec.forcedHardnessTier) {
        if (r < 1650) tier = 3;
        else if (r < 2200) tier = 2;
        else tier = 1;
      }

      // Outer Ring 1 is ultra-snappy & gratifying (`95 HP`) so new 1-finger players smash shops in ~3 blows!
      const baseHpByTier = tier === 3 ? 640 : tier === 2 ? 270 : 95;
      const sizeScale = clamp((w * d) / (210 * 168), 0.85, 1.28);
      const maxHp = Math.round(baseHpByTier * sizeScale);
      const baseGold = tier === 3 ? 85 : tier === 2 ? 36 : 16;
      const bId = spec.id || `bldg_${idx}`;
      const colliders = obstacles.filter((o) => o.buildingId && o.buildingId === spec.id);

      entry.isCollapsed = false;
      const target = {
        uid: `b_${bId}`,
        kind: 'building',
        id: bId,
        title: sign,
        hardnessTier: tier,
        tier,
        floors: Math.max(2, floors),
        logicalTotalFloors: Math.max(2, floors),
        logicalFloorsRemaining: Math.max(2, floors),
        cx,
        cy,
        w,
        d,
        minX: x0,
        maxX: x0 + w,
        minY: y0,
        maxY: y0 + d,
        heightPx: Math.round((2.4 + (floors - 1) * 2.0) * PX_PER_UNIT),
        maxHp,
        hp: maxHp,
        baseGold,
        isCollapsed: false,
        get demolished() { return this.isCollapsed; },
        damagedVisual: false,
        collapseAnim: 0,
        collapseTiltX: 0,
        collapseTiltZ: 0,
        rebuildTimer: 0,
        hitFlashTimer: 0,
        entry,
        colliders,
      };

      this.targets.push(target);
      if (spec.id) this.targetByBuildingId.set(spec.id, target);
    });

    // 2. Index 8 Inner Ring-4 Guardian Modular Skyscrapers + THE 10,000-FLOOR CENTRAL CITADEL SPIRE!
    lList.forEach((rec) => {
      const isSpire10K = Boolean(rec.isCentralTenThousandSpire);
      const tier = isSpire10K ? 6 : (rec.hardnessTier || 4);
      const sliceBaseHp = isSpire10K ? 2200 : (tier >= 5 ? 1150 : 680);
      const colliders = obstacles.filter((o) => o.landmarkId === rec.id);

      const podiumMaxHp = Math.round(sliceBaseHp * 1.4);
      const podiumState = {
        index: -1,
        kind: 'podium',
        label: '地标基座',
        holder: rec.podiumHolder,
        baseYM: 0,
        currentYM: 0,
        targetYM: 0,
        heightM: 3.2,
        dropVy: 0,
        maxHp: podiumMaxHp,
        hp: podiumMaxHp,
        lootMultiplier: 2.0,
        crackedMounted: false,
        destroyed: false,
      };

      const sliceStates = (rec.sliceHolders || []).map((sh) => {
        const sMax = Math.round(sliceBaseHp * (sh.hpMultiplier || 1.0));
        return {
          index: sh.index,
          logicalFloorIndex: sh.logicalFloorIndex || (sh.index + 1),
          kind: sh.kind,
          assetName: sh.assetName,
          holder: sh.holder,
          baseYM: sh.baseYM,
          currentYM: sh.baseYM,
          targetYM: sh.baseYM,
          heightM: sh.heightM || 2.6,
          dropVy: 0,
          maxHp: sMax,
          hp: sMax,
          lootMultiplier: sh.lootMultiplier || 1.0,
          crackedMounted: false,
          destroyed: false,
        };
      });

      const logicalTotalFloors = isSpire10K ? (rec.logicalTotalFloors || 10000) : (sliceStates.length + 1);
      const totalMaxHp = isSpire10K
        ? (logicalTotalFloors * sliceBaseHp)
        : (podiumMaxHp + sliceStates.reduce((acc, s) => acc + s.maxHp, 0));
      const baseGoldPerSlice = isSpire10K ? 260 : (tier >= 5 ? 135 : 82);
      const hw = (rec.colW || 236) * 0.5;
      const hh = (rec.colH || 224) * 0.5;

      const target = {
        uid: `lm_${rec.id}`,
        kind: 'mega_landmark',
        id: rec.id,
        title: rec.title,
        isCentralTenThousandSpire: isSpire10K,
        hardnessTier: tier,
        tier,
        floors: logicalTotalFloors,
        logicalTotalFloors,
        logicalFloorsRemaining: logicalTotalFloors,
        spireFloorBaseHp: sliceBaseHp,
        spireCurrentFloorHp: sliceBaseHp,
        spireCurrentFloorMaxHp: sliceBaseHp,
        cx: rec.worldX,
        cy: rec.worldY,
        w: rec.colW || 236,
        d: rec.colH || 224,
        minX: rec.worldX - hw,
        maxX: rec.worldX + hw,
        minY: rec.worldY - hh,
        maxY: rec.worldY + hh,
        heightPx: isSpire10K ? 460 : Math.min(380, Math.round((rec.totalHeightM || 20) * PX_PER_UNIT * 0.58)),
        maxHp: totalMaxHp,
        hp: totalMaxHp,
        baseGold: baseGoldPerSlice,
        isCollapsed: false,
        get demolished() { return this.isCollapsed; },
        rebuildTimer: 0,
        hitFlashTimer: 0,
        hitShakeTimer: 0,
        record: rec,
        podiumState,
        sliceStates,
        crownCurrentYM: rec.crownBaseYM,
        crownTargetYM: rec.crownBaseYM,
        crownDropVy: 0,
        rubbleGroup: null,
        colliders,
      };

      this.targets.push(target);
      this.targetByLandmarkId.set(rec.id, target);
    });
  }

  // ==================== CONTINUOUS RING-SCALED CHAEBOL ENEMY PATROLS & BULLION DROPS ====================

  spawnEnemyDefeatGold(enemy) {
    if (!enemy) return;
    const vfx = this._ensureVfx3D();
    const { r } = toIslandPolar(enemy.x, enemy.y);
    const ringBonus = r < 1100 ? 3.2 : r < 1800 ? 2.0 : r < 2350 ? 1.4 : 1.0;
    const baseDrop = enemy.isBoss ? 140 : enemy.isElite ? 42 : 12;
    const totalGold = Math.max(4, Math.round(baseDrop * ringBonus * this.goldValueMult));
    const barCount = enemy.isBoss ? 38 : enemy.isElite ? 16 : 7;
    const crateCount = enemy.isBoss ? 3 : enemy.isElite ? 1 : 0;

    if (vfx) {
      vfx.spawnGoldFountain({
        x: enemy.x,
        y: enemy.y,
        zM: 1.05,
        barCount,
        crateCount,
        totalValue: totalGold,
        spreadPx: enemy.isBoss ? 72 : 42,
        fountainBoost: enemy.isBoss ? 1.45 : 1.08,
      });
    } else {
      this.addGoldBullion(totalGold, enemy.x, enemy.y, { silent: false });
    }
  }

  _stepCircularIslandEnemies(dt) {
    const engine = this.engine;
    const p = engine?.player;
    if (!p || typeof engine._makeEnemy !== 'function') return;

    // Clean out dead enemies periodically so array stays lean
    if (engine.enemies.length > 24) {
      engine.enemies = engine.enemies.filter((e) => e.hp > 0);
    }

    this._enemySpawnTimer -= dt;
    if (this._enemySpawnTimer > 0) return;
    this._enemySpawnTimer = 2.2;

    const alive = engine.enemies.filter((e) => e.hp > 0);
    // Keep 10 lively Chaebol guards/elites patrolling the ring roads around the player!
    if (alive.length >= 11) return;

    const { r: playerR, theta: playerTheta } = toIslandPolar(p.x, p.y);
    const spawnR = clamp(playerR + (Math.random() - 0.5) * 420, 480, R_COASTAL_PROMENADE);
    const spawnTheta = playerTheta + (Math.random() < 0.5 ? 1 : -1) * (0.18 + Math.random() * 0.34);
    const sx = Math.round(ISLAND_CENTER_X + Math.cos(spawnTheta) * spawnR);
    const sy = Math.round(ISLAND_CENTER_Y + Math.sin(spawnTheta) * spawnR);

    if (sampleCircularIslandCoastAt(sx, sy).zone !== 'city') return;
    if (dist(p.x, p.y, sx, sy) < 230) return;

    // Tougher & richer Chaebol guards closer to the 10,000-Floor Spire!
    let type = 'suit_thug';
    let actScale = 0;
    let isElite = false;
    let eliteName = '';

    if (spawnR < R_RING_ROAD_INNER) {
      type = Math.random() < 0.45 ? 'taser_merc' : 'security_guard';
      actScale = 3;
      isElite = Math.random() < 0.45;
      eliteName = '天穹金库重装督军';
    } else if (spawnR < R_RING_ROAD_MID) {
      type = Math.random() < 0.4 ? 'taser_merc' : 'security_guard';
      actScale = 2;
      isElite = Math.random() < 0.25;
      eliteName = '财阀黑金护卫队长';
    } else if (spawnR < R_RING_ROAD_OUTER) {
      type = 'security_guard';
      actScale = 1;
    } else {
      type = 'suit_thug';
      actScale = 0;
    }

    const enemy = engine._makeEnemy(type, sx, sy, actScale, { elite: isElite, eliteName });
    // Keep early Ring-1 guards crisp & quick to beat with 1 finger (`140 HP` in Ring 1!)
    if (actScale === 0) {
      enemy.maxHp = 145;
      enemy.hp = 145;
    } else if (actScale === 1) {
      enemy.maxHp = 280;
      enemy.hp = 280;
    }
    engine._resolveObstacleCollisions?.(enemy);
    engine.enemies.push(enemy);
  }

  // ==================== UPGRADES, BLUEPRINTS & GILDED PRESTIGE ====================

  getUpgradeSnapshots() {
    const gold = this.state.goldBullion;
    const lifeGold = this.state.lifetimeGold || 0;
    const demolished = this.state.totalDemolished || 0;
    const powLv = this.state.upgrades.power || 1;

    // Progressive Disclosure unlock conditions!
    const unlockMap = {
      power: true,
      magnet: lifeGold >= 14 || powLv >= 2 || (this.state.upgrades.magnet || 1) > 1,
      drones: lifeGold >= 40 || demolished >= 1 || (this.state.upgrades.drones || 0) > 0,
      valuation: lifeGold >= 95 || demolished >= 2 || (this.state.upgrades.valuation || 1) > 1,
    };

    return UPGRADE_DEFS.map((def) => {
      const lv = this.state.upgrades[def.id] ?? 0;
      const isMax = lv >= def.maxLevel;
      const cost = isMax ? 0 : def.costAt(lv);
      let statText = '';
      if (def.id === 'power') {
        const mult = this.structDmgMult;
        const multStr = mult >= 1000 ? `${(mult / 1000).toFixed(1)}Kx` : `${mult.toFixed(1)}x`;
        statText = `T${this.demolitionTier} · ${multStr}`;
      } else if (def.id === 'magnet') {
        statText = `范围 ${(this.magnetRadiusPx / PX_PER_UNIT).toFixed(1)}m`;
      } else if (def.id === 'drones') {
        const exCnt = this.excavatorCount;
        statText = lv === 0 && exCnt === 0
          ? '自动激光拆楼'
          : `${this.droneCount}无人机${exCnt > 0 ? `+${exCnt}挖机` : ''}`;
      } else if (def.id === 'valuation') {
        const vm = this.goldValueMult;
        statText = vm >= 1000 ? `${(vm / 1000).toFixed(1)}Kx 产值` : `${vm.toFixed(1)}x 产值`;
      }
      return {
        id: def.id,
        hotkey: def.hotkey,
        icon: def.icon,
        name: def.name,
        level: lv,
        maxLevel: def.maxLevel,
        isMax,
        unlocked: Boolean(unlockMap[def.id]),
        cost,
        canAfford: !isMax && gold >= cost,
        statText,
        accent: def.accent,
      };
    });
  }

  getBlueprintSnapshots() {
    const permits = this.state.permits || 0;
    return BLUEPRINT_DEFS.map((def) => {
      const lv = this.state.blueprints?.[def.id] ?? 0;
      const isMax = lv >= def.maxLevel;
      const cost = isMax ? 0 : (def.costs[lv] ?? def.costs[def.costs.length - 1]);
      return {
        id: def.id,
        icon: def.icon,
        name: def.name,
        level: lv,
        maxLevel: def.maxLevel,
        isMax,
        cost,
        canAfford: !isMax && permits >= cost,
        accent: def.accent,
        desc: def.descAt(lv),
        effectText: def.effectLabel(lv),
      };
    });
  }

  buyUpgrade(upgradeId) {
    const def = UPGRADE_DEFS.find((d) => d.id === upgradeId);
    if (!def) return false;
    const curLv = this.state.upgrades[upgradeId] ?? 0;
    if (curLv >= def.maxLevel) return false;
    const cost = def.costAt(curLv);
    if (this.state.goldBullion < cost) {
      this.engine?.audio?.playRuleViolation?.();
      return false;
    }

    const prevTier = this.demolitionTier;
    this.state.goldBullion -= cost;
    const nextLv = curLv + 1;
    this.state.upgrades[upgradeId] = nextLv;
    this._saveState();

    const engine = this.engine;
    engine?.audio?.playUpgradeBuy?.(nextLv);
    this._applyPlayerCombatSynergy();

    const p = engine?.player;
    if (p && engine) {
      let toast = `${def.name} Lv.${nextLv}!`;
      if (upgradeId === 'power' && this.demolitionTier > prevTier) {
        const meta = HARDNESS_TIER_META[this.demolitionTier];
        toast = `破拆晋升【${meta.tag} ${meta.name}】!`;
        engine.screenFx?.trigger?.('fever');
        engine.shake?.add?.(0.42);
      } else if (upgradeId === 'drones') {
        toast = nextLv <= 6 ? `升空第 ${nextLv} 架 Blender 重工无人机!` : `无人机等离子超频 Lv.${nextLv}!`;
      }
      engine.floatTexts?.push({
        x: p.x, y: p.y - 48, text: toast, color: def.accent, scale: 1.28, life: 1.05, maxLife: 1.05,
      });
      engine.effects?.push({
        kind: 'shockwave', x: p.x, y: p.y, zPx: p.elevationPx || 0, radius: 124, color: def.accent, life: 0.30, maxLife: 0.30,
      });
    }
    engine?._emitHud?.();
    return true;
  }

  buyBlueprint(blueprintId) {
    const def = BLUEPRINT_DEFS.find((d) => d.id === blueprintId);
    if (!def) return false;
    const curLv = this.state.blueprints?.[blueprintId] ?? 0;
    if (curLv >= def.maxLevel) return false;
    const cost = def.costs[curLv] ?? 2;
    if ((this.state.permits || 0) < cost) {
      this.engine?.audio?.playRuleViolation?.();
      return false;
    }

    this.state.permits -= cost;
    const nextLv = curLv + 1;
    this.state.blueprints[blueprintId] = nextLv;
    this._saveState();

    const engine = this.engine;
    engine?.audio?.playBlueprintStamp?.();
    this._applyPlayerCombatSynergy();

    if (blueprintId === 'chaebol_overbuild') {
      for (const t of this.targets) {
        if (t.kind === 'building' && (t.isCollapsed || t.hp < t.maxHp)) {
          this._restoreTarget(t);
        }
      }
      reconstructYunhaiProceduralLandmarksForPrestige({
        prestigeLevel: this.state.cityPrestigeLevel,
        extraOverbuild: this.overbuildLevel,
      });
      this.syncWithWorld({ force: true });
    }
    if (blueprintId === 'orbital_dragon_cannon') {
      this.orbitalStrike.cooldown = 0.5;
    }

    this.syncLeaderboards();
    engine?._emitHud?.();
    return true;
  }

  awardPermits(count, reason = '') {
    const n = Math.max(0, Math.floor(count || 0));
    if (n <= 0) return;
    this.state.permits = (this.state.permits || 0) + n;
    this.state.totalPermitsEarned = (this.state.totalPermitsEarned || 0) + n;

    const engine = this.engine;
    const nowSec = engine?.elapsed ?? 0;
    if ((nowSec - (this._lastPermitPersistAt ?? -9)) >= 0.75) {
      this._lastPermitPersistAt = nowSec;
      this._saveState();
      this.syncLeaderboards();
    } else {
      this._saveThrottledDirty = true;
    }

    if (engine?.player && reason && (nowSec - (this._lastPermitFloatAt ?? -9)) >= 0.32) {
      this._lastPermitFloatAt = nowSec;
      engine.floatTexts?.push({
        x: engine.player.x,
        y: engine.player.y - 64,
        text: `${reason} +${n} 拆迁批文!`,
        color: '#FDE047',
        scale: 1.32,
        life: 1.35,
        maxLife: 1.35,
      });
    }
  }

  _applyPlayerCombatSynergy() {
    const p = this.engine?.player;
    if (!p) return;
    const prevBonus = p._demolitionAtkApplied || 1.0;
    const nextBonus = this.combatAtkBonusMult;
    p.atkMult = (p.atkMult / prevBonus) * nextBonus;
    p._demolitionAtkApplied = nextBonus;
  }

  triggerCityPrestigeRebuild() {
    this.syncWithWorld();
    const damagedOrCollapsed = this.targets.filter((t) => t.isCollapsed || t.hp < t.maxHp);
    if (damagedOrCollapsed.length === 0) return false;

    const collapsedBefore = this.sessionCollapsedCount;
    const earnedPrestige = collapsedBefore >= 4;
    let permitGain = 0;

    if (earnedPrestige) {
      this.state.cityPrestigeLevel = (this.state.cityPrestigeLevel || 0) + 1;
      permitGain = 2 + Math.min(8, Math.floor(collapsedBefore / 3));
      this.state.permits = (this.state.permits || 0) + permitGain;
      this.state.totalPermitsEarned = (this.state.totalPermitsEarned || 0) + permitGain;
      this._saveState();
    }
    this.sessionCollapsedCount = 0;

    for (const t of damagedOrCollapsed) {
      if (t.kind === 'building') this._restoreTarget(t);
    }

    reconstructYunhaiProceduralLandmarksForPrestige({
      prestigeLevel: this.state.cityPrestigeLevel,
      extraOverbuild: this.overbuildLevel,
    });
    this.syncWithWorld({ force: true });

    this.blitz.active = false;
    this.blitz.timer = 0;
    this.blitz.heatMult = 1.0;

    const engine = this.engine;
    if (engine?.player) {
      engine._resolveObstacleCollisions?.(engine.player);
      engine.audio?.playUltimate?.();
      engine.shake?.add?.(0.65);
      engine.screenFx?.trigger?.('fever');
      const multTxt = (1 + this.state.cityPrestigeLevel * 0.65).toFixed(2);
      const bannerTitle = earnedPrestige
        ? `镀金转生第 ${this.state.cityPrestigeLevel} 周目 · 威力与产值全面倍增 (${multTxt}x) · +${permitGain} 批文!`
        : '环岛建筑全部重铸完成 · 继续向岛心万层巨塔推进!';
      engine.callbacks?.onActBanner?.(bannerTitle, '外环至岛心万层通天巨塔已焕新立起!');
    }

    this.syncLeaderboards();
    engine?._emitHud?.();
    return true;
  }

  _restoreTarget(target) {
    target.isCollapsed = false;
    target.damagedVisual = false;
    target.collapseAnim = 0;
    target.collapseTiltX = 0;
    target.collapseTiltZ = 0;
    target.rebuildTimer = 0;
    target.hp = target.maxHp;
    target.logicalFloorsRemaining = target.logicalTotalFloors;

    for (const obs of target.colliders) {
      obs.disabled = false;
    }

    if (target.kind === 'building') {
      const entry = target.entry;
      if (entry) {
        entry.isCollapsed = false;
        entry.root.rotation.set(0, 0, 0);
        if (entry.lowerBase) {
          entry.lowerBase.visible = true;
          entry.lowerBase.position.y = 0;
        }
        if (entry.southFrontWall) {
          entry.southFrontWall.visible = true;
          entry.southFrontWall.position.y = 0;
          entry.southFrontWall.scale.y = 1;
        }
        if (entry.interiorDetailGroup) {
          entry.interiorDetailGroup.visible = true;
        }
        if (entry.upperCutaway) {
          entry.upperCutaway.visible = true;
          entry.upperCutaway.position.y = 0;
          entry.upperCutaway.rotation.set(0, 0, 0);
        }
        if (entry.rubbleGroup) {
          entry.rubbleGroup.visible = false;
        }
      }
    }
  }

  // ==================== RIOT BLITZ & LEADERBOARDS ====================

  _ensureRiotBlitzStarted() {
    if (this.blitz.active || this.blitz.cooldown > 0) return;
    const baseDur = 60 + this.overbuildLevel * 10;
    this.blitz.active = true;
    this.blitz.maxTimer = baseDur;
    this.blitz.timer = baseDur;
    this.blitz.roundGold = 0;
    this.blitz.roundCollapsed = 0;
    this.blitz.heatMult = 1.0;
  }

  _extendRiotBlitz(addSeconds) {
    this._ensureRiotBlitzStarted();
    if (!this.blitz.active) return;
    const cap = 95 + this.overbuildLevel * 15;
    this.blitz.timer = Math.min(cap, this.blitz.timer + addSeconds);
    this.blitz.maxTimer = Math.max(this.blitz.maxTimer, this.blitz.timer);
    this.blitz.roundCollapsed += 1;
    this.blitz.heatMult = Math.min(5.0, Number((1.0 + this.blitz.roundCollapsed * 0.18).toFixed(2)));
  }

  _finishRiotBlitzCashout() {
    this.blitz.active = false;
    this.blitz.cooldown = 3.0;
    const earnedGold = Math.round(this.blitz.roundGold);
    const collapsed = this.blitz.roundCollapsed;
    if (earnedGold > (this.state.bestBlitzGold || 0)) {
      this.state.bestBlitzGold = earnedGold;
    }
    const permitReward = collapsed >= 2 ? (1 + Math.floor(collapsed / 4)) : 0;
    if (permitReward > 0) {
      this.state.permits = (this.state.permits || 0) + permitReward;
      this.state.totalPermitsEarned = (this.state.totalPermitsEarned || 0) + permitReward;
    }
    this._saveState();
    this.syncLeaderboards();
    this.blitz.heatMult = 1.0;
    this.blitz.roundGold = 0;
    this.blitz.roundCollapsed = 0;
  }

  getLeaderboardScores(extraHype = 0) {
    const liveHype = Math.max(this.state.bestHype || 0, Math.floor(this.engine?.player?.hype || 0), Math.floor(extraHype || 0));
    if (liveHype > (this.state.bestHype || 0)) this.state.bestHype = liveHype;
    const spireScore = Math.max(this.state.spireFloorsCleared || 0, Math.floor(liveHype / 50));
    const prestigeScore = (this.state.cityPrestigeLevel || 0) * 100
      + this.totalBlueprintLevels * 15
      + (this.state.totalPermitsEarned || 0);

    return {
      1: clamp(spireScore, 0, 16777215),
      2: clamp(this.state.lifetimeGold || 0, 0, 16777215),
      3: clamp(this.state.totalDemolished || 0, 0, 16777215),
      4: clamp(Math.max(this.state.bestBlitzGold || 0, Math.round(this.blitz.roundGold || 0)), 0, 16777215),
      5: clamp(prestigeScore, 0, 16777215),
    };
  }

  syncLeaderboards(extraHype = 0) {
    const sdk = this.sdk;
    if (!sdk?.submitScore) return;
    const scores = this.getLeaderboardScores(extraHype);
    for (const boardId of [1, 2, 3, 4, 5]) {
      if (scores[boardId] > 0) {
        sdk.submitScore(boardId, scores[boardId]).catch?.(() => {});
      }
    }
  }

  // ==================== HYPER-JUICY GOLD ABSORPTION ====================

  addGoldBullion(amount, worldX = null, worldY = null, { silent = false, isCrate = false } = {}) {
    const val = Math.max(1, Math.round(amount));
    this.state.goldBullion += val;
    this.state.lifetimeGold += val;
    this._lastGoldPopAt = this.engine?.elapsed || 0;

    if (this.blitz.active) {
      this.blitz.roundGold += val;
      if (this.blitz.roundGold > (this.state.bestBlitzGold || 0)) {
        this.state.bestBlitzGold = Math.round(this.blitz.roundGold);
      }
    }
    this._incomeBuckets.push({ t: this.engine?.elapsed || 0, v: val });
    this._saveThrottledDirty = true;

    const engine = this.engine;
    if (engine?.player) {
      engine.player.hype += Math.max(2, Math.round(val * 0.7));
      engine.player.rage = Math.min(100, engine.player.rage + (isCrate ? 4.5 : 0.85));
    }

    if (!silent && engine) {
      this._pickupStreak = Math.min(18, this._pickupStreak + (isCrate ? 3 : 1));
      this._pickupStreakTimer = 0.55;
      engine.audio?.playGoldPickup?.(this._pickupStreak);
      if (worldX !== null && worldY !== null && (isCrate || val >= 15 || this._pickupStreak % 3 === 1)) {
        const fmt = val >= 10000 ? `${(val / 1000).toFixed(1)}K` : val.toLocaleString();
        engine.floatTexts?.push({
          x: worldX + (Math.random() - 0.5) * 22,
          y: worldY - (isCrate ? 38 : 26),
          text: isCrate ? `金库箱 +${fmt}!` : `+${fmt}`,
          color: isCrate ? '#FEF08A' : '#FACC15',
          scale: isCrate ? 1.38 : (val >= 50 ? 1.18 : 0.96),
          life: isCrate ? 0.82 : 0.56,
          maxLife: isCrate ? 0.82 : 0.56,
        });
      }
    }
  }

  // ==================== ONE-FINGER PROXIMITY TARGETING & DEMOLITION ====================

  /**
   * One-Finger Seamless Building Finder:
   * Simply standing or walking near ANY intact building within `rangePx` finds it immediately —
   * NO awkward `requirePushAlign` angle gate needed!
   */
  findNearestBuildingForAttack(px, py, aimAngle = 0, rangePx = 118) {
    this.syncWithWorld();
    let best = null;
    let bestScore = -1e9;

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const edgeD = pointToAabbDist(px, py, t.minX, t.maxX, t.minY, t.maxY);
      if (edgeD > rangePx) continue;

      const ang = Math.atan2(t.cy - py, t.cx - px);
      const align = 0.5 + 0.5 * Math.cos(ang - aimAngle);
      const tierFit = t.hardnessTier <= this.demolitionTier ? 0.35 : -0.10;
      const score = (1 - edgeD / Math.max(1, rangePx)) * 0.80 + align * 0.15 + tierFit;
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    }
    return best;
  }

  applyMeleeDemolition(aimAngle, reachPx, arcHalf, rawCombatDmg, isFinisher = false) {
    const engine = this.engine;
    const p = engine?.player;
    if (!p) return 0;
    this.syncWithWorld();

    const effReach = Math.max(96, reachPx * (isFinisher ? 1.24 : 1.08) * Math.min(1.5, this.blastSplashMult));
    let hitBuildings = 0;

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const edgeD = pointToAabbDist(p.x, p.y, t.minX, t.maxX, t.minY, t.maxY);
      if (edgeD > effReach) continue;

      const nearX = clamp(p.x, t.minX, t.maxX);
      const nearY = clamp(p.y, t.minY, t.maxY);
      const ang = Math.atan2(nearY - p.y, nearX - p.x);
      let diff = Math.abs(ang - aimAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff <= arcHalf + 0.55 || edgeD <= 54) {
        this._applyStructuralDamage(t, rawCombatDmg * (isFinisher ? 1.55 : 1.15), nearX, nearY, {
          source: 'melee',
          isFinisher,
          fromX: p.x,
          fromY: p.y,
        });
        hitBuildings += 1;
      }
    }
    return hitBuildings;
  }

  applyExplosionDemolition(x, y, radiusPx, rawBlastDmg, { fromChain = false } = {}) {
    this.syncWithWorld();
    const effRadius = radiusPx * (fromChain ? 1.0 : this.blastSplashMult);
    let hitCount = 0;

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const edgeD = pointToAabbDist(x, y, t.minX, t.maxX, t.minY, t.maxY);
      if (edgeD <= effRadius) {
        const falloff = Math.max(0.48, 1 - edgeD / Math.max(1, effRadius * 1.25));
        const nearX = clamp(x, t.minX, t.maxX);
        const nearY = clamp(y, t.minY, t.maxY);
        this._applyStructuralDamage(t, rawBlastDmg * 1.45 * falloff, nearX, nearY, {
          source: fromChain ? 'chain_blast' : 'explosion',
          isFinisher: true,
          chainDepth: fromChain ? 2 : 0,
          fromX: x,
          fromY: y,
        });
        hitCount += 1;
      }
    }
    return hitCount;
  }

  applyObstacleHitDemolition(obs, rawProjDmg, hitX, hitY) {
    if (!obs) return false;
    this.syncWithWorld();
    const t = obs.landmarkId
      ? this.targetByLandmarkId.get(obs.landmarkId)
      : (obs.buildingId ? this.targetByBuildingId.get(obs.buildingId) : null);
    if (!t || t.isCollapsed) return false;
    this._applyStructuralDamage(t, rawProjDmg * 1.05, hitX, hitY, {
      source: 'projectile',
      fromX: this.engine?.player?.x ?? hitX,
      fromY: this.engine?.player?.y ?? hitY,
    });
    return true;
  }

  checkPlayerBulldozerRam() {
    const engine = this.engine;
    const p = engine?.player;
    if (!p) return;

    const isDashing = (p.dashTimer || 0) > 0;
    const isMountRam = Boolean(p.activeMount && Math.hypot(p.vx || 0, p.vy || 0) >= 145);
    if (!isDashing && !isMountRam) return;

    this.syncWithWorld();
    const reach = isMountRam ? 46 : 34;
    const now = engine.elapsed || 0;

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const edgeD = pointToAabbDist(p.x, p.y, t.minX, t.maxX, t.minY, t.maxY);
      if (edgeD > reach) continue;

      const lastHit = this._ramCooldownByTarget.get(t.uid) || -99;
      if (now - lastHit < 0.18) continue;
      this._ramCooldownByTarget.set(t.uid, now);

      const nearX = clamp(p.x, t.minX, t.maxX);
      const nearY = clamp(p.y, t.minY, t.maxY);
      const ramBase = isMountRam ? 78 : 58;
      this._applyStructuralDamage(t, ramBase * (p.atkMult || 1), nearX, nearY, {
        source: 'bulldozer_ram',
        isFinisher: true,
        fromX: p.x,
        fromY: p.y,
      });
    }
  }

  // ==================== REAL PHYSICS FRACTURE, 10,000-FLOOR MULTI-SHEAR & HARDNESS GATING ====================

  _applyStructuralDamage(target, baseRawDmg, hitX, hitY, opts = {}) {
    if (!target || target.isCollapsed) return;
    this._ensureRiotBlitzStarted();

    const engine = this.engine;
    const vfx = this._ensureVfx3D();
    const pTier = this.demolitionTier;
    const bTier = target.hardnessTier;
    const tierDiff = pTier - bTier;

    const hasIntactShieldBelt = !opts.ignoreHardness
      && target.kind === 'mega_landmark'
      && !target.isCentralTenThousandSpire
      && target.sliceStates?.some((s) => !s.destroyed && s.kind === 'shield_core_belt');

    let tierMult = 1.0;
    let resisted = false;
    let heavilyDeflected = false;
    if (opts.ignoreHardness) {
      tierMult = 1.85;
    } else if (tierDiff >= 0) {
      tierMult = 1.0 + tierDiff * 0.34;
    } else if (tierDiff === -1) {
      tierMult = 0.42;
      resisted = true;
    } else {
      tierMult = 0.14;
      resisted = true;
      heavilyDeflected = true;
    }

    const shieldMult = hasIntactShieldBelt ? 0.65 : 1.0;
    const finalDmg = Math.max(1, Math.round(baseRawDmg * (opts.rawDirect ? 1.0 : this.structDmgMult) * tierMult * shieldMult));
    target.hitFlashTimer = 0.24;

    if (opts.source !== 'drone' && opts.source !== 'excavator') {
      this.recentFocusedTarget = target;
      this.recentFocusTimer = 4.2;
      this._hitComboCount += 1;
      this._hitComboTimer = 2.4;
    }

    if (heavilyDeflected && opts.source !== 'drone' && opts.source !== 'excavator') {
      engine?.audio?.playArmorDeflect?.();
      if (this._deflectToastCd <= 0) {
        this._deflectToastCd = 1.1;
        const reqMeta = HARDNESS_TIER_META[bTier];
        engine?.floatTexts?.push({
          x: hitX, y: hitY - 40, text: `坚固装甲! 升【破拆威力】破防 ${reqMeta.tag}`, color: reqMeta.color, scale: 1.06, life: 0.9, maxLife: 0.9,
        });
      }
    } else if (opts.source !== 'drone' && opts.source !== 'excavator') {
      engine?.audio?.playBuildingHit?.(bTier, tierDiff >= 0 || opts.isFinisher);
      if (resisted && this._deflectToastCd <= 0) {
        this._deflectToastCd = 1.5;
      }
    }

    if (target.isCentralTenThousandSpire) {
      this._damageTenThousandFloorSpire(target, finalDmg, hitX, hitY, vfx, opts);
    } else if (target.kind === 'mega_landmark') {
      this._damageMegaLandmarkJenga(target, finalDmg, hitX, hitY, vfx, opts);
    } else {
      this._damageRegularBuilding(target, finalDmg, hitX, hitY, vfx, opts);
    }
  }

  /**
   * Dedicated 10,000-Floor Central Citadel Spire Physics & Multi-Floor Mega-Shear Engine!
   * Supports shearing 1 floor at a time early on, scaling all the way to shearing 50~400+ floors in a single earth-shaking blow!
   */
  _damageTenThousandFloorSpire(target, dmg, hitX, hitY, vfx, opts) {
    const engine = this.engine;
    target.hitShakeTimer = 0.28;
    const fromX = opts.fromX ?? (engine?.player?.x ?? hitX);
    const fromY = opts.fromY ?? (engine?.player?.y ?? hitY);
    const pushX = target.cx - fromX;
    const pushY = target.cy - fromY;

    let remDmg = dmg;
    let shearedFloors = 0;
    let hitVaultFloor = false;
    let crossedHundredMilestone = 0;

    while (remDmg > 0 && target.logicalFloorsRemaining > 0 && shearedFloors < 450) {
      if (remDmg >= target.spireCurrentFloorHp) {
        remDmg -= target.spireCurrentFloorHp;
        const clearedFloorIdx = (target.logicalTotalFloors - target.logicalFloorsRemaining) + 1;
        target.logicalFloorsRemaining -= 1;
        shearedFloors += 1;
        this.state.spireFloorsCleared = (this.state.spireFloorsCleared || 0) + 1;

        if (clearedFloorIdx % 10 === 0) hitVaultFloor = true;
        if (clearedFloorIdx % 100 === 0) crossedHundredMilestone += 1;

        // Progressive hardness inside the 10,000-Floor Spire: higher floors grow denser (`1.0x -> 12.0x` at floor 10,000)
        const progress = clearedFloorIdx / Math.max(1, target.logicalTotalFloors);
        const nextMax = Math.round(target.spireFloorBaseHp * (1.0 + Math.pow(progress, 1.35) * 11.0));
        target.spireCurrentFloorMaxHp = nextMax;
        target.spireCurrentFloorHp = nextMax;
      } else {
        target.spireCurrentFloorHp -= remDmg;
        remDmg = 0;
      }
    }

    target.hp = Math.max(
      0,
      Math.max(0, target.logicalFloorsRemaining - 1) * target.spireFloorBaseHp + target.spireCurrentFloorHp
    );

    // Chip debris & gold sparks on partial floor hits
    if (shearedFloors === 0) {
      if (vfx && dmg >= 12) {
        vfx.spawnRubbleBurst({
          x: hitX, y: hitY, zM: 3.4, count: opts.isFinisher ? 12 : 6, spreadPx: 54, preferGlass: true, dirX: pushX, dirY: pushY,
        });
        if (Math.random() < 0.72) {
          const chipVal = Math.max(3, Math.round(target.baseGold * 0.16 * this.goldValueMult));
          vfx.spawnGoldFountain({
            x: hitX, y: hitY, zM: 2.8, barCount: 3, totalValue: chipVal, fountainBoost: 1.12,
          });
        }
      }
      return;
    }

    // 1 OR MORE FLOORS SHEARED OFF THE 10,000-FLOOR SPIRE!
    this._lastShearedFloorsPop = shearedFloors;
    this._lastShearedTimer = 1.6;
    this._extendRiotBlitz(Math.min(18, 2.5 + shearedFloors * 0.8));

    const rec = target.record;
    const nowSec = engine?.elapsed ?? 0;
    const allowHeavySliceClone = (nowSec - (this._lastSpireGlbCloneAt ?? -9)) >= 0.22 || target.logicalFloorsRemaining <= 0;
    if (allowHeavySliceClone) {
      this._lastSpireGlbCloneAt = nowSec;
    }
    // Pop bottom physical slices from the 18-slice window & spawn real flying 3D skyscraper floor modules!
    const physicalVisualDrops = allowHeavySliceClone ? Math.min(2, shearedFloors) : 0;
    for (let k = 0; k < physicalVisualDrops; k++) {
      const sl = rec?.sliceHolders?.find((s) => !s.collapsed);
      if (sl) {
        sl.collapsed = true;
        const shearAsset = sl.assetName || 'Mod_Mega_Shaft_DiamondGlass';
        if (sl.holder?.parent) sl.holder.parent.remove(sl.holder);
        if (vfx) {
          const rotPushAngle = Math.atan2(pushY, pushX) + (k - 0.5) * 0.55;
          vfx.spawnTopplingStructureChunk({
            kind: 'skyscraper_slice',
            assetName: shearAsset,
            x: target.cx,
            y: target.cy,
            startYM: (sl.baseYM || 3.4) * (rec.scale || 1.44),
            floorZM: 0.10,
            wM: 7.8,
            dM: 7.8,
            scale: (rec.scale || 1.44) * 0.88,
            pushDirX: Math.cos(rotPushAngle),
            pushDirY: Math.sin(rotPushAngle),
            isVault: hitVaultFloor || /GoldVault/i.test(shearAsset),
            onImpact: (ix, iy) => {
              engine?.shake?.add?.(0.35);
              this._applyCollapseCrushToEnemies(ix, iy, 190, 260);
            },
          });
        }
      }
    }

    // Advance the 18-slice physical sliding window & trigger Jenga gravity slam on remaining stack!
    if (rec && target.logicalFloorsRemaining > 0) {
      if (allowHeavySliceClone) {
        const activeWindow = advanceTenThousandSpireWindowVisual(rec, Math.max(1, physicalVisualDrops), target.logicalFloorsRemaining);
        target.sliceStates = activeWindow.map((sh, idx) => ({
          index: idx,
          kind: sh.kind,
          assetName: sh.assetName,
          holder: sh.holder,
          baseYM: sh.targetYM ?? sh.baseYM,
          currentYM: (sh.targetYM ?? sh.baseYM) + Math.min(3.2, shearedFloors * 0.85) * 2.6,
          targetYM: sh.targetYM ?? sh.baseYM,
          heightM: 2.6,
          dropVy: -3.5,
          maxHp: target.spireCurrentFloorMaxHp,
          hp: target.spireCurrentFloorHp,
          lootMultiplier: sh.lootMultiplier || 1.0,
          destroyed: false,
        }));
        for (const s of target.sliceStates) {
          if (s.holder) s.holder.position.y = s.currentYM;
        }
        if (rec.crownTargetYM !== undefined) {
          target.crownTargetYM = rec.crownTargetYM;
          target.crownDropVy = -4.0;
        }
      } else if (rec.stratosphereExtension && target.logicalFloorsRemaining > 19) {
        const frac = Math.max(0.08, Math.min(1.0, target.logicalFloorsRemaining / Math.max(100, rec.logicalTotalFloors || 10000)));
        rec.stratosphereExtension.scale.y = frac;
      }
    }

    // Erupt massive 3D Gold Bullion + Mega Gold Crate Fountain proportional to sheared floors!
    const vaultBonus = hitVaultFloor ? 2.4 : 1.0;
    const milestoneBonus = crossedHundredMilestone > 0 ? (1 + crossedHundredMilestone * 1.5) : 1.0;
    const totalPayout = Math.max(
      40,
      Math.round(target.baseGold * shearedFloors * vaultBonus * milestoneBonus * this.goldValueMult)
    );
    if (crossedHundredMilestone > 0) {
      this.awardPermits(crossedHundredMilestone * 2, '万层巨塔百层金库突破');
    }

    this._accumSpireFloors = (this._accumSpireFloors || 0) + shearedFloors;
    this._accumSpirePayout = (this._accumSpirePayout || 0) + totalPayout;
    const allowBurstFx = (nowSec - (this._lastSpireBurstFxAt ?? -9)) >= 0.11
      || crossedHundredMilestone > 0
      || target.logicalFloorsRemaining <= 0;

    if (allowBurstFx) {
      this._lastSpireBurstFxAt = nowSec;
      const burstFloors = this._accumSpireFloors;
      const burstPayout = this._accumSpirePayout;
      this._accumSpireFloors = 0;
      this._accumSpirePayout = 0;

      const barCount = clamp(12 + burstFloors * 2, 14, 48);
      const crateCount = clamp((hitVaultFloor ? 2 : 0) + crossedHundredMilestone * 2 + Math.floor(burstFloors / 8), 0, 5);

      if (vfx) {
        vfx.spawnDustShockRing({
          x: target.cx,
          y: target.cy,
          floorZM: 0.12,
          maxRadiusM: 7.5,
          color: hitVaultFloor ? '#FACC15' : '#38BDF8',
        });
        vfx.spawnRubbleBurst({
          x: target.cx,
          y: target.cy,
          zM: 5.4,
          count: clamp(16 + burstFloors * 2, 16, 40),
          spreadPx: target.w * 0.88,
          speedMult: 1.42,
          preferGlass: true,
          preferGold: hitVaultFloor,
          dirX: pushX,
          dirY: pushY,
        });
        vfx.spawnGoldFountain({
          x: target.cx,
          y: target.cy,
          zM: 4.2,
          barCount,
          crateCount,
          totalValue: burstPayout,
          spreadPx: target.w * 0.78,
          fountainBoost: 1.48,
        });
      } else {
        this.addGoldBullion(burstPayout, target.cx, target.cy, { silent: true });
      }

      engine?.audio?.playSliceCollapse?.(hitVaultFloor || burstFloors >= 5);
      engine?.shake?.add?.(clamp(0.55 + burstFloors * 0.04, 0.55, 1.15));
      if (crossedHundredMilestone > 0) {
        engine?.hitStop?.trigger?.(0.06, 0.05);
      }

      const fmtGold = burstPayout >= 10000 ? `${(burstPayout / 1000).toFixed(1)}K` : burstPayout.toLocaleString();
      const shearText = burstFloors > 1
        ? `连削 ${burstFloors} 层!! 剩余 ${target.logicalFloorsRemaining.toLocaleString()} 层 · +${fmtGold} 金砖!`
        : `轰塌万层塔 1 层! 剩余 ${target.logicalFloorsRemaining.toLocaleString()} 层 · +${fmtGold}!`;
      if (this._activeSpireFloat && this._activeSpireFloat.life > 0.35 && engine?.floatTexts?.includes(this._activeSpireFloat)) {
        this._activeSpireFloat.text = shearText;
        this._activeSpireFloat.y = target.cy - 76;
        this._activeSpireFloat.color = hitVaultFloor || burstFloors >= 5 ? '#FEF08A' : '#38BDF8';
        this._activeSpireFloat.life = 1.15;
        this._activeSpireFloat.maxLife = 1.15;
      } else {
        const ft = {
          x: target.cx,
          y: target.cy - 76,
          text: shearText,
          color: hitVaultFloor || burstFloors >= 5 ? '#FEF08A' : '#38BDF8',
          scale: burstFloors >= 5 ? 1.46 : 1.26,
          life: 1.15,
          maxLife: 1.15,
        };
        this._activeSpireFloat = ft;
        engine?.floatTexts?.push(ft);
      }
    }

    if (target.logicalFloorsRemaining <= 0) {
      this._collapseEntireMegaLandmark(target, vfx, 0);
    }
  }

  _damageRegularBuilding(target, dmg, hitX, hitY, vfx, opts) {
    const engine = this.engine;
    const entry = target.entry;
    target.hp = Math.max(0, target.hp - dmg);
    if (entry) entry.hitShakeTimer = 0.24;

    const fromX = opts.fromX ?? (engine?.player?.x ?? hitX);
    const fromY = opts.fromY ?? (engine?.player?.y ?? hitY);
    const pushX = target.cx - fromX;
    const pushY = target.cy - fromY;

    if (vfx && dmg >= 6) {
      vfx.spawnRubbleBurst({
        x: hitX,
        y: hitY,
        zM: 1.45,
        count: opts.isFinisher ? 11 : 6,
        spreadPx: 32,
        speedMult: 0.95,
        preferGlass: target.hardnessTier >= 2,
        dirX: pushX,
        dirY: pushY,
      });
      if (!opts.noChipGold && Math.random() < 0.78) {
        const chipVal = Math.max(1, Math.round(target.baseGold * 0.16 * this.goldValueMult));
        vfx.spawnGoldFountain({
          x: hitX, y: hitY, zM: 1.25, barCount: 2, totalValue: chipVal, fountainBoost: 0.92,
        });
      }
    }

    // Mid-HP visible structural fracture & upper-floor crack tilt!
    if (!target.damagedVisual && target.hp > 0 && target.hp <= target.maxHp * 0.55) {
      target.damagedVisual = true;
      target.logicalFloorsRemaining = Math.max(1, target.floors - 1);
      if (entry?.upperCutaway) {
        const sign = pushX >= 0 ? -1 : 1;
        entry.upperCutaway.rotation.z = sign * 0.075;
        entry.upperCutaway.position.y = -0.14;
      }
      if (vfx) {
        vfx.spawnDustShockRing({
          x: target.cx, y: target.cy, floorZM: 0.10, maxRadiusM: 3.4, color: '#CBD5E1', maxAge: 0.42,
        });
      }
    }

    if (target.hp <= 0) {
      this._collapseRegularBuilding(target, vfx, opts.chainDepth || 0, pushX, pushY);
    }
  }

  _collapseRegularBuilding(target, vfx, chainDepth = 0, pushX = 0.8, pushY = -0.6) {
    const engine = this.engine;
    target.isCollapsed = true;
    target.logicalFloorsRemaining = 0;
    target.collapseAnim = 0.01;
    target.rebuildTimer = 52.0;
    this.sessionCollapsedCount += 1;
    this.state.totalDemolished += 1;
    this._saveState();

    this._extendRiotBlitz(5.0);

    if (this.state.totalDemolished === 3 || this.state.totalDemolished % 12 === 0) {
      this.awardPermits(1, '破拆里程碑');
    }

    for (const obs of target.colliders) {
      obs.disabled = true;
    }

    const entry = target.entry;
    if (entry) {
      entry.isCollapsed = true;
      // Hide intact upper floors immediately because our Real 3D Rigid-Body Toppling Chunk takes over physically!
      if (entry.upperCutaway) entry.upperCutaway.visible = false;
      if (entry.interiorDetailGroup) entry.interiorDetailGroup.visible = false;

      if (!entry.rubbleGroup) {
        const rg = new THREE.Group();
        rg.name = 'CollapsedBuildingRubble3D';
        const genId = getShanghaiHydrationGeneration();
        const sx = clamp((entry.bwM || (target.w / PX_PER_UNIT)) / 8.8, 0.52, 1.35);
        const sz = clamp((entry.bdM || (target.d / PX_PER_UNIT)) / 8.8, 0.48, 1.25);
        mountShanghaiGlbAsset(rg, 'Mod_Rubble_CraterGoldPlinth', {
          x: 0, y: 0, z: 0, scaleVec: [sx, 0.80, sz], generationId: genId, castShadow: true,
        });
        mountShanghaiGlbAsset(rg, 'Mod_Rubble_PancakeSlabs', {
          x: 0, y: 0.06, z: 0, rotationY: (target.cx * 0.01) % 3.14, scaleVec: [sx * 0.94, 0.72, sz * 0.94], generationId: genId, castShadow: true,
        });
        entry.root.add(rg);
        entry.rubbleGroup = rg;
      }
      entry.rubbleGroup.visible = true;
    }

    const payout = Math.max(12, Math.round(target.baseGold * this.goldValueMult));
    const barCount = clamp(12 + target.hardnessTier * 7, 14, 38);
    const crateCount = target.hardnessTier >= 3 ? 1 : 0;

    if (vfx) {
      // 1. REAL 3D RIGID-BODY HINGED TOPPLING UPPER BUILDING SECTION!
      const wM = Math.max(4.4, (target.w / PX_PER_UNIT) * 0.88);
      const dM = Math.max(3.8, (target.d / PX_PER_UNIT) * 0.88);
      const hM = 1.8 + Math.max(1, target.floors - 1) * 1.45;
      const spec = entry?.spec || {};
      const wallHex = spec.shStyle === 'shikumen'
        ? '#9A3412'
        : spec.shStyle === 'pudong_modern'
          ? '#1E40AF'
          : spec.shStyle === 'bund_classic'
            ? '#D6D3CD'
            : '#E2D5C3';

      vfx.spawnTopplingStructureChunk({
        kind: 'building_upper',
        x: target.cx,
        y: target.cy,
        startYM: 1.85,
        floorZM: 0.10,
        wM,
        hM,
        dM,
        wallColor: wallHex,
        signColor: spec.signFg || '#FACC15',
        pushDirX: pushX,
        pushDirY: pushY,
        onImpact: (ix, iy) => {
          engine?.shake?.add?.(0.38);
          engine?.audio?.playBuildingCollapse?.(0.7);
          this._applyCollapseCrushToEnemies(ix, iy, Math.max(target.w, target.d) * 0.65, 165 * target.hardnessTier);
        },
      });

      // 2. Immediate Ground-Floor Explosion Dust Ring + Multi-Material Rebar/Girder/Glass Shards + 3D Gold Fountain!
      vfx.spawnDustShockRing({
        x: target.cx,
        y: target.cy,
        floorZM: 0.10,
        maxRadiusM: Math.max(4.2, (Math.max(target.w, target.d) / PX_PER_UNIT) * 0.95),
        color: '#FDE68A',
      });
      vfx.spawnRubbleBurst({
        x: target.cx,
        y: target.cy,
        zM: 1.8,
        count: 28 + target.hardnessTier * 10,
        spreadPx: Math.max(target.w, target.d) * 0.68,
        speedMult: 1.24,
        preferGlass: target.hardnessTier >= 2,
        dirX: pushX,
        dirY: pushY,
      });
      vfx.spawnGoldFountain({
        x: target.cx,
        y: target.cy,
        zM: 1.9,
        barCount,
        crateCount,
        totalValue: payout,
        spreadPx: Math.min(target.w, target.d) * 0.60,
        fountainBoost: 1.25,
      });
    } else {
      this.addGoldBullion(payout, target.cx, target.cy, { silent: true });
    }

    engine?.audio?.playBuildingCollapse?.(0.85 + target.hardnessTier * 0.16);
    engine?.shake?.add?.(0.52 + target.hardnessTier * 0.14);
    engine?.hitStop?.trigger?.(0.055, 0.05);
    engine?.scene?.stampDecal?.('crater', target.cx, target.cy);
    engine?.effects?.push({
      kind: 'shockwave', x: target.cx, y: target.cy, zPx: 12,
      radius: Math.max(target.w, target.d) * 0.90, color: '#FACC15', life: 0.38, maxLife: 0.38,
    });
    const fmt = payout >= 10000 ? `${(payout / 1000).toFixed(1)}K` : payout.toLocaleString();
    engine?.floatTexts?.push({
      x: target.cx, y: target.cy - 48, text: `轰塌【${target.title}】+${fmt} 金砖!`,
      color: '#FEF08A', scale: 1.28, life: 1.15, maxLife: 1.15,
    });

    this._applyCollapseCrushToEnemies(target.cx, target.cy, Math.max(target.w, target.d) * 0.80 + 54, 150 * target.hardnessTier);

    if (this.dominoLevel > 0 && chainDepth < 3) {
      this._triggerDominoCollapseChain(target, chainDepth);
    }
    if (this.gasCrossLevel > 0 && chainDepth < 2) {
      this._triggerGasCrossChainBlast(target.cx, target.cy, target.hardnessTier);
    }
  }

  _triggerDominoCollapseChain(sourceTarget, chainDepth = 0) {
    let neighbor = null;
    let bestD = 390;
    for (let i = 0; i < this.targets.length; i++) {
      const cand = this.targets[i];
      if (cand === sourceTarget || cand.isCollapsed) continue;
      const d = dist(sourceTarget.cx, sourceTarget.cy, cand.cx, cand.cy);
      if (d < bestD) {
        bestD = d;
        neighbor = cand;
      }
    }
    if (!neighbor) return;

    const engine = this.engine;
    engine?.audio?.playDominoTiltCrash?.();
    const ratio = Math.min(0.96, 0.55 + (this.dominoLevel - 1) * 0.20);
    const dominoRawDmg = Math.max(110, Math.round(sourceTarget.maxHp * ratio));

    engine?.floatTexts?.push({
      x: neighbor.cx, y: neighbor.cy - 56, text: '多米诺倾覆压楼!!', color: '#F59E0B', scale: 1.28, life: 1.0, maxLife: 1.0,
    });

    this._applyStructuralDamage(neighbor, dominoRawDmg, neighbor.cx, neighbor.cy, {
      source: 'domino',
      rawDirect: true,
      ignoreHardness: this.dominoLevel >= 3,
      isFinisher: true,
      chainDepth: chainDepth + 1,
      fromX: sourceTarget.cx,
      fromY: sourceTarget.cy,
    });
  }

  _triggerGasCrossChainBlast(cx, cy, tier = 1) {
    const engine = this.engine;
    if (!engine) return;
    const lv = this.gasCrossLevel;
    const span = 185 + lv * 48;
    const blastDmg = Math.round((65 + tier * 28 + lv * 40) * (engine.player?.atkMult || 1));
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let k = 0; k < dirs.length; k++) {
      const bx = cx + dirs[k][0] * span * 0.68;
      const by = cy + dirs[k][1] * span * 0.68;
      if (engine.explosions3D || engine.hd2d) {
        triggerPixelExplosion(engine, {
          x: bx, y: by, radius: 98 + lv * 14, damage: 0,
          fromPlayer: true, fromEnemy: false,
          coreColor: '#FEF08A', fireColor: '#F43F5E', smokeColor: '#1E293B',
          label: k === 0 ? '燃气十字殉爆!!' : null, chainDepth: 2,
        });
      }
      this._applyCollapseCrushToEnemies(bx, by, 98 + lv * 14, blastDmg);
      this.applyExplosionDemolition(bx, by, 98 + lv * 14, blastDmg * 0.88, { fromChain: true });
    }
  }

  _damageMegaLandmarkJenga(target, dmg, hitX, hitY, vfx, opts) {
    const engine = this.engine;
    target.hitShakeTimer = 0.26;
    const fromX = opts.fromX ?? (engine?.player?.x ?? hitX);
    const fromY = opts.fromY ?? (engine?.player?.y ?? hitY);
    const pushX = target.cx - fromX;
    const pushY = target.cy - fromY;

    let activeSlice = null;
    if (opts.preferSpecialBelt) {
      activeSlice = target.sliceStates.find((s) => !s.destroyed && (s.kind === 'shield_core_belt' || s.kind === 'gold_vault_belt')) || null;
    }
    if (!activeSlice) {
      for (let i = 0; i < target.sliceStates.length; i++) {
        if (!target.sliceStates[i].destroyed) {
          activeSlice = target.sliceStates[i];
          break;
        }
      }
    }
    if (!activeSlice && !target.podiumState.destroyed) {
      activeSlice = target.podiumState;
    }
    if (!activeSlice) return;

    activeSlice.hp = Math.max(0, activeSlice.hp - dmg);
    target.hp = (target.podiumState.destroyed ? 0 : target.podiumState.hp)
      + target.sliceStates.reduce((acc, s) => acc + (s.destroyed ? 0 : s.hp), 0);
    target.logicalFloorsRemaining = (target.podiumState.destroyed ? 0 : 1)
      + target.sliceStates.filter((s) => !s.destroyed).length;

    const sliceWorldZM = (activeSlice.currentYM + activeSlice.heightM * 0.5) * (target.record.scale || 1.0);
    if (vfx && dmg >= 10) {
      const isVault = activeSlice.kind === 'gold_vault_belt';
      vfx.spawnRubbleBurst({
        x: hitX, y: hitY, zM: Math.min(8.5, sliceWorldZM),
        count: opts.isFinisher ? 12 : 6, spreadPx: 44, preferGlass: true, preferGold: isVault, dirX: pushX, dirY: pushY,
      });
      if (!opts.noChipGold && Math.random() < (isVault ? 0.92 : 0.68)) {
        const chipVal = Math.max(2, Math.round(target.baseGold * 0.14 * activeSlice.lootMultiplier * this.goldValueMult));
        vfx.spawnGoldFountain({
          x: hitX, y: hitY, zM: Math.min(6.8, sliceWorldZM),
          barCount: isVault ? 4 : 2, totalValue: chipVal, fountainBoost: 1.08,
        });
      }
    }

    const jengaNowSec = engine?.elapsed ?? 0;
    if (!activeSlice.crackedMounted && activeSlice.hp > 0 && activeSlice.hp <= activeSlice.maxHp * 0.52 && activeSlice.holder) {
      activeSlice.crackedMounted = true;
      const tiltDir = (activeSlice.index % 2 === 0 ? 1 : -1);
      activeSlice.holder.rotation.z = tiltDir * 0.065;
      if ((jengaNowSec - (this._lastCrackGlbAt ?? -9)) >= 0.25) {
        this._lastCrackGlbAt = jengaNowSec;
        const crack = mountShanghaiGlbAsset(activeSlice.holder, 'Mod_Rubble_TiltedCrackSlice', {
          x: 0, y: 0, z: 0, scale: 0.98, generationId: getShanghaiHydrationGeneration(), castShadow: false,
        });
        activeSlice.crackNode = crack;
      }
    }

    if (activeSlice.hp <= 0) {
      activeSlice.destroyed = true;
      if (activeSlice.holder) activeSlice.holder.visible = false;
      target.logicalFloorsRemaining = (target.podiumState.destroyed ? 0 : 1)
        + target.sliceStates.filter((s) => !s.destroyed).length;

      const isVault = activeSlice.kind === 'gold_vault_belt';
      const slicePayout = Math.max(24, Math.round(target.baseGold * activeSlice.lootMultiplier * this.goldValueMult));
      const sliceBars = clamp(Math.round(18 * activeSlice.lootMultiplier), 16, 56);

      this._extendRiotBlitz(isVault ? 6.0 : 3.5);

      if (vfx) {
        // Real 3D Sheared Skyscraper Floor flying sideways & shattering on street impact!
        const canCloneJengaSlice = (jengaNowSec - (this._lastSpireGlbCloneAt ?? -9)) >= 0.16;
        if (activeSlice.assetName && canCloneJengaSlice) {
          this._lastSpireGlbCloneAt = jengaNowSec;
          vfx.spawnTopplingStructureChunk({
            kind: 'skyscraper_slice',
            assetName: activeSlice.assetName,
            x: target.cx,
            y: target.cy,
            startYM: Math.max(2.4, sliceWorldZM),
            floorZM: 0.10,
            wM: 6.4,
            dM: 6.4,
            scale: (target.record.scale || 1.0) * 0.92,
            pushDirX: pushX,
            pushDirY: pushY,
            isVault,
            onImpact: (ix, iy) => {
              engine?.shake?.add?.(0.34);
              this._applyCollapseCrushToEnemies(ix, iy, 165, 220);
            },
          });
        }
        vfx.spawnRubbleBurst({
          x: target.cx, y: target.cy, zM: Math.min(9.8, sliceWorldZM),
          count: isVault ? 52 : 36, spreadPx: target.w * 0.68, speedMult: 1.35, preferGlass: true, preferGold: isVault,
          dirX: pushX, dirY: pushY,
        });
        vfx.spawnGoldFountain({
          x: target.cx, y: target.cy, zM: Math.min(7.8, sliceWorldZM),
          barCount: sliceBars, crateCount: isVault ? 2 : 0, totalValue: slicePayout, spreadPx: target.w * 0.60, fountainBoost: isVault ? 1.50 : 1.25,
        });
      } else {
        this.addGoldBullion(slicePayout, target.cx, target.cy, { silent: true });
      }

      const dropH = activeSlice.heightM;
      for (const s of target.sliceStates) {
        if (!s.destroyed && s.index > activeSlice.index) {
          s.targetYM = Math.max(0, s.targetYM - dropH);
          s.dropVy = Math.min(s.dropVy, -1.6);
        }
      }
      target.crownTargetYM = Math.max(0, target.crownTargetYM - dropH);
      target.crownDropVy = Math.min(target.crownDropVy, -1.6);

      engine?.audio?.playSliceCollapse?.(isVault);
      engine?.shake?.add?.(isVault ? 0.82 : 0.60);
      const fmt = slicePayout >= 10000 ? `${(slicePayout / 1000).toFixed(1)}K` : slicePayout.toLocaleString();
      engine?.floatTexts?.push({
        x: target.cx,
        y: target.cy - 64,
        text: isVault ? `金库层轰飞!! +${fmt} 金砖!` : `轰断 1 层! 塔身重力下坠 +${fmt}!`,
        color: isVault ? '#FEF08A' : '#38BDF8',
        scale: isVault ? 1.42 : 1.24,
        life: 1.2,
        maxLife: 1.2,
      });

      this._applyCollapseCrushToEnemies(target.cx, target.cy, target.w * 0.85 + 64, 195);

      if (this.gasCrossLevel > 0 && isVault) {
        this._triggerGasCrossChainBlast(target.cx, target.cy, target.hardnessTier);
      }

      const anyRemaining = !target.podiumState.destroyed || target.sliceStates.some((s) => !s.destroyed);
      if (!anyRemaining) {
        this._collapseEntireMegaLandmark(target, vfx, opts.chainDepth || 0);
      }
    }
  }

  _collapseEntireMegaLandmark(target, vfx, chainDepth = 0) {
    const engine = this.engine;
    const rec = target.record;
    target.isCollapsed = true;
    target.hp = 0;
    target.logicalFloorsRemaining = 0;
    target.rebuildTimer = target.isCentralTenThousandSpire ? 90.0 : 65.0;
    this.sessionCollapsedCount += 1;
    this.state.totalDemolished += 1;

    const permitBonus = target.isCentralTenThousandSpire ? 20 : (target.hardnessTier >= 5 ? 3 : 2);
    this.state.permits = (this.state.permits || 0) + permitBonus;
    this.state.totalPermitsEarned = (this.state.totalPermitsEarned || 0) + permitBonus;
    this._saveState();

    this._extendRiotBlitz(target.isCentralTenThousandSpire ? 35.0 : 15.0);

    for (const obs of target.colliders) {
      obs.disabled = true;
    }

    if (rec.podiumHolder) rec.podiumHolder.visible = false;
    if (rec.crownHolder) rec.crownHolder.visible = false;
    if (rec.stratosphereExtension) rec.stratosphereExtension.visible = false;
    if (rec.skywalkHolder) {
      rec.skywalkHolder.position.y = -0.85;
      rec.skywalkHolder.rotation.z = 0.08;
    }

    if (!target.rubbleGroup && rec.rootGroup) {
      const rg = new THREE.Group();
      rg.name = `MegaLandmarkRubble_${rec.id}`;
      const genId = getShanghaiHydrationGeneration();
      mountShanghaiGlbAsset(rg, 'Mod_Rubble_CraterGoldPlinth', {
        x: 0, y: 0, z: 0, scale: 1.08, generationId: genId, castShadow: true,
      });
      mountShanghaiGlbAsset(rg, 'Mod_Rubble_PancakeSlabs', {
        x: 0, y: 0.12, z: 0, scale: 1.05, generationId: genId, castShadow: true,
      });
      rec.rootGroup.add(rg);
      target.rubbleGroup = rg;
    }
    if (target.rubbleGroup) target.rubbleGroup.visible = true;

    const mult = target.isCentralTenThousandSpire ? 35.0 : 5.2;
    const jackpot = Math.max(150, Math.round(target.baseGold * mult * this.goldValueMult));
    if (vfx) {
      vfx.spawnDustShockRing({
        x: target.cx, y: target.cy, floorZM: 0.12, maxRadiusM: target.isCentralTenThousandSpire ? 12.0 : 7.5, color: '#FACC15', maxAge: 0.78,
      });
      vfx.spawnRubbleBurst({
        x: target.cx, y: target.cy, zM: 3.8, count: 76,
        spreadPx: target.w * 1.05, speedMult: 1.55, preferGlass: true, preferGold: true,
      });
      vfx.spawnGoldFountain({
        x: target.cx, y: target.cy, zM: 3.0, barCount: 84, crateCount: target.isCentralTenThousandSpire ? 8 : 3,
        totalValue: jackpot, spreadPx: target.w * 0.85, fountainBoost: 1.65,
      });
    } else {
      this.addGoldBullion(jackpot, target.cx, target.cy, { silent: true });
    }

    engine?.audio?.playBuildingCollapse?.(1.4);
    engine?.shake?.add?.(1.1);
    engine?.hitStop?.trigger?.(0.12, 0.08);
    engine?.screenFx?.trigger?.('fever');
    engine?.scene?.stampDecal?.('crater', target.cx, target.cy);
    engine?.callbacks?.onActBanner?.(
      target.isCentralTenThousandSpire
        ? `神话达成! 【云海万层通天巨塔 10,000 层】彻底夷为平地! +${jackpot.toLocaleString()} 金砖!`
        : `摩天巨塔轰塌 · 【${target.title}】爆金 +${jackpot.toLocaleString()} · +${permitBonus} 批文!`,
      target.isCentralTenThousandSpire
        ? '点击底部【镀金转生】开启更高倍率新周目!'
        : `当前持有 ${this.state.permits} 枚拆迁批文 · 向岛心 10,000 层巨塔继续推进!`
    );
    this._applyCollapseCrushToEnemies(target.cx, target.cy, target.w * 1.2 + 120, 520);

    if (this.dominoLevel > 0 && chainDepth < 3) {
      this._triggerDominoCollapseChain(target, chainDepth);
    }
    if (this.gasCrossLevel > 0 && chainDepth < 2) {
      this._triggerGasCrossChainBlast(target.cx, target.cy, target.hardnessTier);
    }
    this.syncLeaderboards();
  }

  _applyCollapseCrushToEnemies(cx, cy, radiusPx, rawCrushDmg) {
    const engine = this.engine;
    if (!engine?.enemies) return;
    const dmg = Math.round(rawCrushDmg * (engine.player?.atkMult || 1));
    for (const e of engine.enemies) {
      if (e.hp <= 0) continue;
      if (dist(cx, cy, e.x, e.y) <= radiusPx + (e.radius || 16)) {
        engine._damageEnemy?.(e, dmg, {
          isCrit: true, knockForce: 460, fromX: cx, fromY: cy, word: '倒楼砸扁!!', poiseDmg: 95,
        });
      }
    }
  }

  // ==================== BLENDER 5.3.1 ARMADA AI STEPPERS ====================

  _stepDemolitionDrones(dt) {
    const want = this.droneCount;
    const engine = this.engine;
    const p = engine?.player;
    if (!p) {
      this.drones.length = 0;
      return;
    }

    while (this.drones.length < want) {
      const idx = this.drones.length;
      const ang = (Math.PI * 2 * idx) / Math.max(1, want);
      this.drones.push({
        slot: idx, x: p.x + Math.cos(ang) * 72, y: p.y + Math.sin(ang) * 56, zM: 2.9 + (idx % 2) * 0.65,
        vx: 0, vy: 0, yaw: ang, fireCd: 0.20 + idx * 0.10, laserTimer: 0, laserTarget: null,
      });
    }
    if (this.drones.length > want) this.drones.length = want;
    if (want === 0) return;

    const pTier = this.demolitionTier;
    const overclock = this.droneOverclockMult;
    const fireInterval = Math.max(0.24, 0.64 / Math.sqrt(overclock));

    for (let i = 0; i < this.drones.length; i++) {
      const dr = this.drones[i];
      if (dr.laserTimer > 0) dr.laserTimer = Math.max(0, dr.laserTimer - dt);
      dr.fireCd -= dt;

      let bestBuilding = null;
      let bestBScore = -1e9;
      for (let ti = 0; ti < this.targets.length; ti++) {
        const t = this.targets[ti];
        if (t.isCollapsed) continue;
        const dPlayer = dist(p.x, p.y, t.cx, t.cy);
        if (dPlayer > 580) continue;
        const slotBias = ((ti + i) % 3 === 0) ? 0.14 : 0;
        const tierBonus = t.hardnessTier <= pTier ? 0.65 : (t.hardnessTier === pTier + 1 ? 0.16 : -0.4);
        const damagedBonus = t.hp < t.maxHp ? 0.25 : 0;
        const score = (1 - dPlayer / 600) * 0.6 + tierBonus + damagedBonus + slotBias;
        if (score > bestBScore) {
          bestBScore = score;
          bestBuilding = t;
        }
      }

      let bestEnemy = null;
      let bestEDist = 360;
      for (const e of engine.enemies || []) {
        if (e.hp <= 0) continue;
        const de = dist(p.x, p.y, e.x, e.y);
        if (de < bestEDist) { bestEDist = de; bestEnemy = e; }
      }

      const orbitA = (engine.elapsed || 0) * 1.5 + (Math.PI * 2 * i) / want;
      let goalX = p.x + Math.cos(orbitA) * 78;
      let goalY = p.y + Math.sin(orbitA) * 58;
      let goalZM = 2.8 + (i % 3) * 0.45;

      if (bestBuilding && (!bestEnemy || i % 2 === 0)) {
        const standR = Math.max(bestBuilding.w, bestBuilding.d) * 0.56 + 42;
        const bAng = orbitA * 0.55 + i * 1.05;
        goalX = bestBuilding.cx + Math.cos(bAng) * standR;
        goalY = bestBuilding.cy + Math.sin(bAng) * standR;
        goalZM = bestBuilding.kind === 'mega_landmark' ? 5.6 + (i % 3) * 0.8 : 3.3 + (i % 2) * 0.5;
      } else if (bestEnemy) {
        goalX = bestEnemy.x + Math.cos(orbitA) * 64;
        goalY = bestEnemy.y + Math.sin(orbitA) * 48;
        goalZM = 2.6;
      }

      const targetVx = clamp((goalX - dr.x) * 4.0, -380, 380);
      const targetVy = clamp((goalY - dr.y) * 4.0, -380, 380);
      dr.vx += (targetVx - dr.vx) * Math.min(1, dt * 7.5);
      dr.vy += (targetVy - dr.vy) * Math.min(1, dt * 7.5);
      dr.x += dr.vx * dt;
      dr.y += dr.vy * dt;
      dr.zM += (goalZM - dr.zM) * Math.min(1, dt * 4.5);

      if (Math.hypot(dr.vx, dr.vy) > 12) dr.yaw = Math.atan2(dr.vy, dr.vx);

      if (dr.fireCd <= 0) {
        dr.fireCd = fireInterval;
        if (bestBuilding && (!bestEnemy || i % 2 === 0)) {
          const hitX = clamp(dr.x, bestBuilding.minX, bestBuilding.maxX);
          const hitY = clamp(dr.y, bestBuilding.minY, bestBuilding.maxY);
          const hitZM = bestBuilding.kind === 'mega_landmark' ? 4.4 : 2.0;
          dr.yaw = Math.atan2(bestBuilding.cy - dr.y, bestBuilding.cx - dr.x);
          dr.laserTimer = 0.18;
          dr.laserTarget = { x: hitX, y: hitY, zM: hitZM };
          engine.audio?.playDroneLaser?.();
          this._applyStructuralDamage(bestBuilding, 26 * overclock, hitX, hitY, {
            source: 'drone',
            fromX: dr.x,
            fromY: dr.y,
          });
        } else if (bestEnemy) {
          dr.yaw = Math.atan2(bestEnemy.y - dr.y, bestEnemy.x - dr.x);
          dr.laserTimer = 0.18;
          dr.laserTarget = { x: bestEnemy.x, y: bestEnemy.y, zM: 1.1 };
          engine.audio?.playDroneLaser?.();
          const eDmg = Math.max(12, Math.round(22 * overclock * (p.atkMult || 1)));
          engine._damageEnemy?.(bestEnemy, eDmg, { isCrit: false, knockForce: 55, fromX: dr.x, fromY: dr.y, poiseDmg: 10 });
        }
      }
    }
  }

  _stepGoldenExcavators(dt) {
    const want = this.excavatorCount;
    const engine = this.engine;
    const p = engine?.player;
    if (!p) {
      this.excavators.length = 0;
      return;
    }

    while (this.excavators.length < want) {
      const idx = this.excavators.length;
      const a = (Math.PI * 2 * idx) / Math.max(1, want);
      this.excavators.push({
        slot: idx, x: p.x + Math.cos(a) * 92, y: p.y + Math.sin(a) * 76, elevM: 0.095,
        yaw: a, hitCd: 0.4 + idx * 0.2, strikeAnim: 0,
      });
    }
    if (this.excavators.length > want) this.excavators.length = want;
    if (want === 0) return;

    const bp = engine.scene?.activeBlueprint;
    for (let i = 0; i < this.excavators.length; i++) {
      const ex = this.excavators[i];
      if (ex.strikeAnim > 0) ex.strikeAnim = Math.max(0, ex.strikeAnim - dt);
      ex.hitCd -= dt;

      let targetB = null;
      let bestScore = -1e9;
      for (let ti = 0; ti < this.targets.length; ti++) {
        const t = this.targets[ti];
        if (t.isCollapsed) continue;
        const dp = dist(p.x, p.y, t.cx, t.cy);
        if (dp > 560) continue;
        const tierFit = t.hardnessTier <= this.demolitionTier + 1 ? 0.5 : -0.3;
        const slotSpread = ((ti + i) % want === 0) ? 0.25 : 0;
        const sc = (1 - dp / 560) * 0.6 + tierFit + slotSpread;
        if (sc > bestScore) { bestScore = sc; targetB = t; }
      }

      if (targetB) {
        const nearX = clamp(ex.x, targetB.minX - 24, targetB.maxX + 24);
        const nearY = clamp(ex.y, targetB.minY - 24, targetB.maxY + 24);
        const edgeD = pointToAabbDist(ex.x, ex.y, targetB.minX, targetB.maxX, targetB.minY, targetB.maxY);
        const toX = targetB.cx - ex.x;
        const toY = targetB.cy - ex.y;
        ex.yaw = Math.atan2(toY, toX);

        if (edgeD > 32) {
          const spd = 205;
          ex.x += Math.cos(ex.yaw) * spd * dt;
          ex.y += Math.sin(ex.yaw) * spd * dt;
        } else if (ex.hitCd <= 0) {
          ex.hitCd = 0.78;
          ex.strikeAnim = 0.24;
          const hammerDmg = 65 + want * 30;
          this._applyStructuralDamage(targetB, hammerDmg, nearX, nearY, {
            source: 'excavator',
            isFinisher: true,
            fromX: ex.x,
            fromY: ex.y,
          });
        }
      } else {
        const escortA = (engine.elapsed || 0) * 0.8 + (Math.PI * 2 * i) / want;
        const gx = p.x + Math.cos(escortA) * 92;
        const gy = p.y + Math.sin(escortA) * 72;
        const dx = gx - ex.x;
        const dy = gy - ex.y;
        if (Math.hypot(dx, dy) > 12) {
          ex.yaw = Math.atan2(dy, dx);
          ex.x += clamp(dx * 3.2, -230, 230) * dt;
          ex.y += clamp(dy * 3.2, -230, 230) * dt;
        }
      }

      if (dist(p.x, p.y, ex.x, ex.y) > 820) {
        ex.x = p.x + (i % 2 === 0 ? -72 : 72);
        ex.y = p.y + 56;
      }
      ex.elevM = bp ? (getElevationPxAt(bp, ex.x, ex.y) / PX_PER_UNIT) + 0.095 : 0.095;
    }
  }

  _stepWreckingBalls(dt) {
    void dt;
    const lv = this.wreckingBallLevel;
    const engine = this.engine;
    const p = engine?.player;
    if (lv <= 0 || !p) {
      this.wreckingBalls.length = 0;
      return;
    }

    const ballCount = lv >= 2 ? 2 : 1;
    const orbitR = lv >= 3 ? 112 : 94;
    const angularSpeed = p.activeMount ? 7.0 : 5.6;
    const now = engine.elapsed || 0;
    const bp = engine.scene?.activeBlueprint;

    while (this.wreckingBalls.length < ballCount) {
      this.wreckingBalls.push({ x: p.x, y: p.y, angle: 0, scale: 1.08, elevM: 0.095 });
    }
    if (this.wreckingBalls.length > ballCount) this.wreckingBalls.length = ballCount;

    for (let i = 0; i < ballCount; i++) {
      const wb = this.wreckingBalls[i];
      const ang = now * angularSpeed + i * Math.PI;
      wb.angle = ang;
      wb.x = p.x + Math.cos(ang) * orbitR;
      wb.y = p.y + Math.sin(ang) * orbitR;
      wb.scale = lv >= 3 ? 1.32 : 1.08;
      wb.elevM = bp ? (getElevationPxAt(bp, wb.x, wb.y) / PX_PER_UNIT) + 0.095 : 0.095;

      const hitRadius = lv >= 3 ? 38 : 30;
      for (let ti = 0; ti < this.targets.length; ti++) {
        const t = this.targets[ti];
        if (t.isCollapsed) continue;
        if (pointToAabbDist(wb.x, wb.y, t.minX, t.maxX, t.minY, t.maxY) <= hitRadius) {
          const lastAt = this._wreckHitCooldown.get(t.uid) || -99;
          if (now - lastAt >= 0.22) {
            this._wreckHitCooldown.set(t.uid, now);
            engine.audio?.playWreckingBallClang?.();
            this._applyStructuralDamage(t, (48 + lv * 26) * (p.atkMult || 1), wb.x, wb.y, {
              source: 'wrecking_ball',
              isFinisher: lv >= 2,
              fromX: p.x,
              fromY: p.y,
            });
          }
        }
      }

      for (const e of engine.enemies || []) {
        if (e.hp <= 0) continue;
        if (dist(wb.x, wb.y, e.x, e.y) <= hitRadius + (e.radius || 16)) {
          const eKey = `en_${e.id}`;
          const lastAt = this._wreckHitCooldown.get(eKey) || -99;
          if (now - lastAt >= 0.24) {
            this._wreckHitCooldown.set(eKey, now);
            engine.audio?.playWreckingBallClang?.();
            engine._damageEnemy?.(e, Math.round((42 + lv * 22) * (p.atkMult || 1)), {
              isCrit: true, knockForce: 320, fromX: p.x, fromY: p.y, word: '流星锤碾碎!', poiseDmg: 32,
            });
          }
        }
      }
    }
  }

  _stepOrbitalDragonCannon(dt) {
    const lv = this.orbitalLaserLevel;
    const engine = this.engine;
    const p = engine?.player;
    if (this.orbitalStrike.timer > 0) {
      this.orbitalStrike.timer = Math.max(0, this.orbitalStrike.timer - dt);
    }
    if (lv <= 0 || !p) return;

    this.orbitalStrike.cooldown -= dt;
    if (this.orbitalStrike.cooldown > 0) return;

    const interval = Math.max(3.2, 6.8 - (lv - 1) * 1.2);
    let bestTarget = null;
    let bestVal = -1e9;
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const dp = dist(p.x, p.y, t.cx, t.cy);
      if (dp > 720) continue;
      const val = t.hardnessTier * 120 + (t.isCentralTenThousandSpire ? 550 : (t.kind === 'mega_landmark' ? 350 : 0)) - dp * 0.32;
      if (val > bestVal) { bestVal = val; bestTarget = t; }
    }

    if (!bestTarget) {
      this.orbitalStrike.cooldown = 1.0;
      return;
    }

    this.orbitalStrike.cooldown = interval;
    const tx = bestTarget.cx;
    const ty = bestTarget.cy;
    this.orbitalStrike.x = tx;
    this.orbitalStrike.y = ty;
    this.orbitalStrike.elevM = 0.095;
    this.orbitalStrike.maxTimer = 0.68;
    this.orbitalStrike.timer = 0.68;
    this.orbitalStrike.scale = 1.05 + lv * 0.24;

    engine.audio?.playOrbitalLaser?.();
    engine.shake?.add?.(0.72);
    engine.effects?.push({
      kind: 'shockwave', x: tx, y: ty, zPx: 18, radius: 195, color: '#FACC15', life: 0.45, maxLife: 0.45,
    });

    const trueOrbitalDmg = (340 + lv * 280);
    this._applyStructuralDamage(bestTarget, trueOrbitalDmg, tx, ty, {
      source: 'orbital_laser',
      ignoreHardness: true,
      preferSpecialBelt: true,
      isFinisher: true,
      fromX: p.x,
      fromY: p.y,
    });

    for (const e of engine.enemies || []) {
      if (e.hp <= 0) continue;
      if (dist(tx, ty, e.x, e.y) <= 185 + (e.radius || 16)) {
        engine._damageEnemy?.(e, Math.round((160 + lv * 95) * (p.atkMult || 1)), {
          isCrit: true, knockForce: 380, fromX: tx, fromY: ty, word: '天基蒸发!!', poiseDmg: 110,
        });
      }
    }
  }

  _stepCraterNitroBoost(dt) {
    if (this.craterNitroTimer > 0) {
      this.craterNitroTimer = Math.max(0, this.craterNitroTimer - dt);
    }
    if (this.overbuildLevel <= 0) return;
    const p = this.engine?.player;
    if (!p) return;

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (!t.isCollapsed) continue;
      if (p.x >= t.minX - 12 && p.x <= t.maxX + 12 && p.y >= t.minY - 12 && p.y <= t.maxY + 12) {
        this.craterNitroTimer = 2.6;
        break;
      }
    }
  }

  // ==================== PER-FRAME UPDATE ====================

  update(dt) {
    if (!this.engine) return;
    this.syncWithWorld();
    this._applyPlayerCombatSynergy();

    if (this._deflectToastCd > 0) this._deflectToastCd = Math.max(0, this._deflectToastCd - dt);
    if (this._lastShearedTimer > 0) this._lastShearedTimer = Math.max(0, this._lastShearedTimer - dt);
    if (this._hitComboTimer > 0) {
      this._hitComboTimer -= dt;
      if (this._hitComboTimer <= 0) this._hitComboCount = 0;
    }
    if (this._pickupStreakTimer > 0) {
      this._pickupStreakTimer -= dt;
      if (this._pickupStreakTimer <= 0) this._pickupStreak = 0;
    }
    if (this.recentFocusTimer > 0) {
      this.recentFocusTimer -= dt;
      if (this.recentFocusTimer <= 0) this.recentFocusedTarget = null;
    }

    if (this.blitz.cooldown > 0) this.blitz.cooldown = Math.max(0, this.blitz.cooldown - dt);
    if (this.blitz.active) {
      this.blitz.timer -= dt;
      if (this.blitz.timer <= 0) {
        this._finishRiotBlitzCashout();
      }
    }

    const now = this.engine.elapsed || 0;
    let windowSum = 0;
    for (let i = this._incomeBuckets.length - 1; i >= 0; i--) {
      if (now - this._incomeBuckets[i].t > 3.0) {
        this._incomeBuckets.splice(i, 1);
      } else {
        windowSum += this._incomeBuckets[i].v;
      }
    }
    this.incomePerSec = Math.round(windowSum / 3.0);

    if (this._saveThrottledDirty) {
      this._saveAcc = (this._saveAcc || 0) + dt;
      if (this._saveAcc >= 0.8) {
        this._saveAcc = 0;
        this._saveThrottledDirty = false;
        this._saveState();
        this.syncLeaderboards();
      }
    }

    this.checkPlayerBulldozerRam();
    this._stepCraterNitroBoost(dt);
    this._stepCircularIslandEnemies(dt);

    // Step Lower-Storefront Collapse Sink & Mega-Landmark Jenga Gravity Floor Drops
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.hitFlashTimer > 0) t.hitFlashTimer = Math.max(0, t.hitFlashTimer - dt);

      if (t.kind === 'building') {
        if (t.isCollapsed && t.collapseAnim > 0 && t.collapseAnim < 1) {
          t.collapseAnim = Math.min(1, t.collapseAnim + dt * 3.2);
          const e = t.entry;
          if (e) {
            const dropY = -t.collapseAnim * 2.5;
            if (e.southFrontWall) {
              e.southFrontWall.position.y = dropY;
              if (t.collapseAnim >= 1) e.southFrontWall.visible = false;
            }
            if (e.lowerBase) {
              e.lowerBase.position.y = dropY * 0.9;
              if (t.collapseAnim >= 1) e.lowerBase.visible = false;
            }
          }
        }
      } else if (t.kind === 'mega_landmark') {
        const rec = t.record;
        if (t.hitShakeTimer > 0 && rec?.rootGroup) {
          t.hitShakeTimer = Math.max(0, t.hitShakeTimer - dt);
          const amp = (t.hitShakeTimer / 0.26) * 0.13;
          rec.rootGroup.position.x = (rec.worldX / PX_PER_UNIT) + Math.sin(now * 64 + i) * amp;
          rec.rootGroup.position.z = (rec.worldY / PX_PER_UNIT) + Math.cos(now * 53 + i) * amp * 0.7;
        } else if (rec?.rootGroup) {
          rec.rootGroup.position.x = rec.worldX / PX_PER_UNIT;
          rec.rootGroup.position.z = rec.worldY / PX_PER_UNIT;
        }

        if (!t.isCollapsed) {
          let slammed = false;
          for (const s of t.sliceStates) {
            if (s.destroyed || !s.holder) continue;
            if (s.currentYM > s.targetYM + 0.002) {
              s.dropVy -= 28.0 * dt;
              s.currentYM += s.dropVy * dt;
              if (s.currentYM <= s.targetYM) {
                s.currentYM = s.targetYM;
                if (Math.abs(s.dropVy) > 3.2) {
                  s.dropVy = Math.abs(s.dropVy) * 0.18;
                  slammed = true;
                } else {
                  s.dropVy = 0;
                }
              }
              s.holder.position.y = s.currentYM;
            } else if (s.dropVy > 0) {
              s.dropVy -= 28.0 * dt;
              s.currentYM = Math.max(s.targetYM, s.currentYM + s.dropVy * dt);
              s.holder.position.y = s.currentYM;
            }
          }
          if (rec?.crownHolder && (t.crownCurrentYM > t.crownTargetYM + 0.002 || t.crownDropVy > 0)) {
            t.crownDropVy -= 28.0 * dt;
            t.crownCurrentYM += t.crownDropVy * dt;
            if (t.crownCurrentYM <= t.crownTargetYM) {
              t.crownCurrentYM = t.crownTargetYM;
              t.crownDropVy = Math.abs(t.crownDropVy) > 3.2 ? Math.abs(t.crownDropVy) * 0.16 : 0;
            }
            rec.crownHolder.position.y = t.crownCurrentYM;
          }
          if (slammed) {
            this.engine.shake?.add?.(0.32);
          }
        }
      }

      if (t.isCollapsed && t.rebuildTimer > 0 && !t.isCentralTenThousandSpire) {
        t.rebuildTimer -= dt;
        if (t.rebuildTimer <= 0) {
          const p = this.engine.player;
          const playerInside = p && pointToAabbDist(p.x, p.y, t.minX - 20, t.maxX + 20, t.minY - 20, t.maxY + 20) < 14;
          if (playerInside) {
            t.rebuildTimer = 2.5;
          } else if (t.kind === 'building') {
            this._restoreTarget(t);
          }
        }
      }
    }

    this._stepDemolitionDrones(dt);
    this._stepGoldenExcavators(dt);
    this._stepWreckingBalls(dt);
    this._stepOrbitalDragonCannon(dt);

    const vfx = this._ensureVfx3D();
    if (vfx) {
      vfx.updateAndSync({
        dt,
        elapsed: now,
        player: this.engine.player,
        magnetRadiusPx: this.magnetRadiusPx,
        drones: this.drones,
        excavators: this.excavators,
        wreckingBalls: this.wreckingBalls,
        orbitalStrike: this.orbitalStrike,
        onCollectGold: (val, gx, gy, isCrate) => this.addGoldBullion(val, gx, gy, { isCrate }),
      });
    }
  }

  // ==================== PROGRESSIVE DISCLOSURE HUD & LIVE TARGET PROGRESS ====================

  _resolveFocusedTargetForHud() {
    if (this.recentFocusedTarget && !this.recentFocusedTarget.isCollapsed && this.recentFocusTimer > 0) {
      return this.recentFocusedTarget;
    }
    const p = this.engine?.player;
    if (!p) return null;
    return this.findNearestBuildingForAttack(p.x, p.y, p.aimAngle || 0, 150);
  }

  getHudState() {
    const tierMeta = HARDNESS_TIER_META[this.demolitionTier] || HARDNESS_TIER_META[1];
    const damagedCount = this.targets.filter((t) => t.isCollapsed || t.hp < t.maxHp).length;
    const blueprints = this.getBlueprintSnapshots();
    const canAffordAnyBlueprint = blueprints.some((b) => b.canAfford);
    const totalDem = this.state.totalDemolished || 0;
    const lifeGold = this.state.lifetimeGold || 0;

    const focused = this._resolveFocusedTargetForHud();
    let focusedTarget = null;
    if (focused) {
      const fMeta = HARDNESS_TIER_META[focused.hardnessTier] || HARDNESS_TIER_META[1];
      const isSpire10K = Boolean(focused.isCentralTenThousandSpire);
      const hpPct = isSpire10K
        ? clamp((focused.spireCurrentFloorHp / Math.max(1, focused.spireCurrentFloorMaxHp)) * 100, 0, 100)
        : clamp((focused.hp / Math.max(1, focused.maxHp)) * 100, 0, 100);
      const totalProgressPct = isSpire10K
        ? clamp((focused.logicalFloorsRemaining / Math.max(1, focused.logicalTotalFloors)) * 100, 0, 100)
        : hpPct;

      focusedTarget = {
        uid: focused.uid,
        title: focused.title,
        tier: focused.hardnessTier,
        tierTag: fMeta.tag,
        tierName: fMeta.name,
        tierColor: fMeta.color,
        canCrush: this.demolitionTier >= focused.hardnessTier,
        isTenThousandSpire: isSpire10K,
        hp: focused.hp,
        maxHp: focused.maxHp,
        hpPct,
        totalProgressPct,
        floorsRemaining: focused.logicalFloorsRemaining ?? focused.floors ?? 1,
        totalFloors: focused.logicalTotalFloors ?? focused.floors ?? 1,
        shearedPop: this._lastShearedTimer > 0 ? this._lastShearedFloorsPop : 0,
        hitCombo: this._hitComboCount,
        hitFlash: focused.hitFlashTimer > 0,
      };
    }

    const spireTarget = this.targets.find((t) => t.isCentralTenThousandSpire);
    const vm = this.goldValueMult;
    const valuationMultText = vm >= 1000 ? `${(vm / 1000).toFixed(1)}Kx` : `${vm.toFixed(2)}x`;
    const blitzSnap = this.blitz.active
      ? {
          timer: Math.max(0, this.blitz.timer),
          maxTimer: Math.max(1, this.blitz.maxTimer),
          pct: clamp((this.blitz.timer / Math.max(1, this.blitz.maxTimer)) * 100, 0, 100),
          heatMult: this.blitz.heatMult,
          roundGold: Math.round(this.blitz.roundGold),
        }
      : null;

    return {
      goldBullion: this.state.goldBullion,
      lifetimeGold: lifeGold,
      incomePerSec: this.incomePerSec,
      valuationMultText,
      blitz: blitzSnap,
      craterNitroActive: this.craterNitroTimer > 0,
      goldPopActive: ((this.engine?.elapsed || 0) - (this._lastGoldPopAt || -9)) < 0.16,
      totalDemolished: totalDem,
      spireFloorsRemaining: spireTarget ? spireTarget.logicalFloorsRemaining : 10000,
      spireTotalFloors: spireTarget ? spireTarget.logicalTotalFloors : 10000,
      spireFloorsCleared: this.state.spireFloorsCleared || 0,
      sessionCollapsedCount: this.sessionCollapsedCount,
      cityPrestigeLevel: this.state.cityPrestigeLevel,
      permits: this.state.permits || 0,
      canAffordAnyBlueprint,
      demolitionTier: this.demolitionTier,
      tierTag: tierMeta.tag,
      tierName: tierMeta.name,
      tierColor: tierMeta.color,
      canRebuild: damagedCount > 0,
      prestigeReady: this.sessionCollapsedCount >= 4,
      // Strict Progressive Disclosure visibility gates:
      showBlueprintBtn: totalDem >= 3 || this.totalBlueprintLevels > 0 || (this.state.cityPrestigeLevel || 0) > 0,
      showPrestigeBtn: this.sessionCollapsedCount >= 4 || (this.state.cityPrestigeLevel || 0) > 0,
      showRankBtn: totalDem >= 2 || lifeGold >= 80,
      focusedTarget,
      upgrades: this.getUpgradeSnapshots(),
      blueprints,
    };
  }

  getVisibleBuildingOverlays(maxItems = 3) {
    const p = this.engine?.player;
    if (!p) return [];
    const items = [];

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const edgeD = pointToAabbDist(p.x, p.y, t.minX, t.maxX, t.minY, t.maxY);
      const isDamaged = t.hp < t.maxHp;
      const isRecent = this.recentFocusedTarget === t && this.recentFocusTimer > 0;
      if (!isDamaged && !isRecent && edgeD > 92) continue;
      if (edgeD > 480 && !isRecent) continue;

      const meta = HARDNESS_TIER_META[t.hardnessTier] || HARDNESS_TIER_META[1];
      items.push({
        uid: t.uid,
        kind: t.kind,
        title: t.title,
        x: t.cx,
        y: t.cy,
        zPx: t.isCentralTenThousandSpire ? 186 : (t.kind === 'mega_landmark' ? 148 : 108),
        hp: t.isCentralTenThousandSpire ? t.spireCurrentFloorHp : t.hp,
        maxHp: t.isCentralTenThousandSpire ? t.spireCurrentFloorMaxHp : t.maxHp,
        floorsRemaining: t.logicalFloorsRemaining,
        totalFloors: t.logicalTotalFloors,
        isTenThousandSpire: Boolean(t.isCentralTenThousandSpire),
        tier: t.hardnessTier,
        tierTag: meta.tag,
        tierColor: meta.color,
        canCrush: this.demolitionTier >= t.hardnessTier,
        slicePips: null,
        sortDist: isRecent ? -1 : edgeD,
      });
    }

    items.sort((a, b) => a.sortDist - b.sortDist);
    return items.slice(0, maxItems);
  }
}
