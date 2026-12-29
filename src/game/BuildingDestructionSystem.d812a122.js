/**
 * BuildingDestructionSystem — 【云海市 · 黄金湾】增量经济 + T1–T6 硬度克制 + Jenga 逐层坍塌 + 第四步蓝图转生科技树与防暴续秒系统
 *
 * 完整四步上瘾闭环：
 * 1. T1–T6 建筑硬度克制 + 摩天地标 Jenga 逐层重力下坠坍塌 + 动态释放废墟碰撞体；
 * 2. 四槽位免暂停实时增量升级（`[1] 破拆重锤`、`[2] 黑卡磁暴`、`[3] 破拆无人机`、`[4] 财阀溢价`）+ `[G] 镀金重建转生`；
 * 3. 第四步【财阀防暴倒计时 + 拆楼续秒】街机狂飙循环（Crazy Taxi 式拆毁夹层 `+3.5s` / 街铺 `+5s` / 地标 `+15s` / 钟塔 `+25s`，
 *    连拆飙升 `1.0x -> 4.5x` 狂拆热度倍率，归零无惩罚自动结算颁发【龙王拆迁批文】并冲榜！）；
 * 4. 第四步【龙王拆迁批文 · 六大蓝图黑科技】永久元成长树 + B站 Toy 官方拆迁五榜实时上报：
 *    - `domino_collapse`（多米诺侧倾压楼连锁崩塌）
 *    - `wrecking_ball`（电驴/疾跑 3D 锁链流星破拆大铁球）
 *    - `gas_cross_chain`（地下管网燃气十字四向大殉爆）
 *    - `excavator_corps`（1~4 台 3D 履带式蓝翔黄金液压挖掘机军团）
 *    - `orbital_dragon_cannon`（28m 擎天 3D 天基龙王轨道激光柱无视硬度蒸发楼层）
 *    - `chaebol_overbuild`（财阀违建加盖至 12 层擎天金库塔 + 废墟弹坑氮气加速 + 防暴开局加时）
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { clamp, dist } from './PhysicsCollision.15d82c79.js';
import {
  getActiveProceduralLandmarks,
  reconstructYunhaiProceduralLandmarksForPrestige,
} from '../render3d/world/ProceduralLandmarkAssembler3D.5cee1be3.js';
import {
  mountShanghaiGlbAsset,
  getShanghaiHydrationGeneration,
} from '../render3d/models/BlenderShanghaiLandmarks3D.12ba2820.js';
import { VoxelRubbleLoot3D } from '../render3d/world/VoxelRubbleLoot3D.b68fab94.js';
import { triggerPixelExplosion } from './ExplosionAndRangedSystem.c002c2b1.js';
import { getElevationPxAt } from '../render3d/MountainPeaks3D.3b4d48d1.js';

const PX_PER_UNIT = 32;
const STORAGE_KEY = 'ep05_incremental_yunhai_v1';

export const HARDNESS_TIER_META = {
  1: { tier: 1, tag: 'T1', name: '砖木街铺', color: '#94A3B8' },
  2: { tier: 2, tag: 'T2', name: '商业洋楼', color: '#34D399' },
  3: { tier: 3, tag: 'T3', name: '钢筋大厦', color: '#38BDF8' },
  4: { tier: 4, tag: 'T4', name: '黄金地标', color: '#C084FC' },
  5: { tier: 5, tag: 'T5', name: '天穹摩天', color: '#F59E0B' },
  6: { tier: 6, tag: 'T6', name: '财阀要塞', color: '#F43F5E' },
};

export const UPGRADE_DEFS = [
  {
    id: 'power',
    hotkey: '1',
    icon: 'hammer',
    name: '破拆重锤',
    maxLevel: 12,
    accent: '#FACC15',
    costAt: (lv) => Math.round(24 * Math.pow(1.62, lv - 1)),
  },
  {
    id: 'magnet',
    hotkey: '2',
    icon: 'magnet',
    name: '黑卡磁暴',
    maxLevel: 10,
    accent: '#38BDF8',
    costAt: (lv) => Math.round(20 * Math.pow(1.66, lv - 1)),
  },
  {
    id: 'drones',
    hotkey: '3',
    icon: 'drone',
    name: '破拆无人机',
    maxLevel: 10,
    accent: '#34D399',
    costAt: (lv) => (lv === 0 ? 35 : Math.round(58 * Math.pow(1.74, lv))),
  },
  {
    id: 'valuation',
    hotkey: '4',
    icon: 'goldBar',
    name: '财阀溢价',
    maxLevel: 12,
    accent: '#FB7299',
    costAt: (lv) => Math.round(28 * Math.pow(1.64, lv - 1)),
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
    descAt: (lv) => `大楼倒塌时向邻近建筑侧倾轰砸，传递 ${lv === 0 ? 50 : Math.min(95, 50 + (lv - 1) * 22)}% 连锁结构崩塌伤害`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `侧倾传导 ${50 + (lv - 1) * 22}%`),
  },
  {
    id: 'wrecking_ball',
    icon: 'wreckingBall',
    name: '电驴流星破拆球',
    maxLevel: 3,
    costs: [1, 2, 3],
    accent: '#38BDF8',
    descAt: (lv) => `骑乘坐骑或疾跑时环绕 ${lv >= 1 ? 2 : 1} 颗 3D 锁链尖刺破拆铁球，擦碰自动碎墙撞飞反派`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `${lv >= 2 ? '双星巨球' : '单星铁球'} Lv.${lv}`),
  },
  {
    id: 'gas_cross_chain',
    icon: 'flameCross',
    name: '燃气十字大殉爆',
    maxLevel: 3,
    costs: [1, 2, 4],
    accent: '#F43F5E',
    descAt: (lv) => `夷平建筑或轰碎金库层时引爆地下管网，向十字四向喷发 ${210 + lv * 45}px 高爆火柱`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `十字火柱 ${210 + (lv - 1) * 45}px`),
  },
  {
    id: 'excavator_corps',
    icon: 'excavator',
    name: '蓝翔黄金挖掘机',
    maxLevel: 4,
    costs: [1, 2, 3, 5],
    accent: '#34D399',
    descAt: (lv) => `额外部署 ${Math.min(4, lv + 1)} 台 3D 履带式黄金液压挖掘机，地面推进重锤砸楼`,
    effectLabel: (lv) => (lv === 0 ? '未部署' : `${lv}台 3D 黄金挖掘机`),
  },
  {
    id: 'orbital_dragon_cannon',
    icon: 'orbitalLaser',
    name: '天基龙王轨道炮',
    maxLevel: 3,
    costs: [2, 3, 5],
    accent: '#FACC15',
    descAt: (lv) => `每 ${(7.2 - lv * 1.3).toFixed(1)}s 自动锁定摩天巨塔或 Boss 降下 28m 天基激光柱（无视硬度真伤!）`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `冷却 ${(7.2 - (lv - 1) * 1.3).toFixed(1)}s`),
  },
  {
    id: 'chaebol_overbuild',
    icon: 'city',
    name: '违建金库加盖令',
    maxLevel: 4,
    costs: [1, 2, 3, 4],
    accent: '#C084FC',
    descAt: (lv) => `迫使财阀加盖 +${lv + 1} 层摩天金库层、防暴开局 +${(lv + 1) * 10}s，且碾过废墟弹坑获 +32% 氮气加速`,
    effectLabel: (lv) => (lv === 0 ? '未签发' : `+${lv}层金库 · 氮气加速`),
  },
];

export const TOY_DEMOLITION_BOARDS = [
  { board: 1, title: '短剧爽度总榜', unit: '爽度', desc: '单局/漫游最高反杀爽度纪录' },
  { board: 2, title: '拆迁首富资产榜', unit: '金砖', desc: '历史累计收割拆迁黑卡金砖总产值' },
  { board: 3, title: '推平大楼栋数榜', unit: '栋', desc: '历史累计夷平街铺与摩天巨塔总数' },
  { board: 4, title: '防暴狂拆单轮榜', unit: '金砖', desc: '单轮防暴倒计时内最高狂拆金砖产值' },
  { board: 5, title: '镀金转生周目榜', unit: '声望', desc: '镀金转生周目 × 龙王蓝图总阶数' },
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
    this._pickupStreak = 0;
    this._pickupStreakTimer = 0;
    this._deflectToastCd = 0;
    this._ramCooldownByTarget = new Map();
    this._wreckHitCooldown = new Map();

    // Rolling 3-second Gold Bullion / sec income meter
    this._incomeBuckets = [];
    this.incomePerSec = 0;

    // Riot Countdown & Time-Extension Frenzy ("防暴倒计时 + 拆楼续秒")
    this.blitz = {
      active: false,
      timer: 0,
      maxTimer: 60,
      roundGold: 0,
      roundCollapsed: 0,
      heatMult: 1.0,
      cooldown: 0,
    };

    // Crater Nitro Speed Boost timer when crossing flattened ruins
    this.craterNitroTimer = 0;

    // Live 3D Armada states
    this.drones = [];
    this.excavators = [];
    this.wreckingBalls = [];
    this.orbitalStrike = { timer: 0, maxTimer: 0.65, cooldown: 3.5, x: 0, y: 0, elevM: 0, scale: 1.0 };

    this.vfx3D = this.engine?.hd2d?.vfxGroup
      ? new VoxelRubbleLoot3D(this.engine.hd2d.vfxGroup)
      : null;
  }

  attachSdk(sdk) {
    this.sdk = sdk || null;
  }

  _defaultState() {
    return {
      goldBullion: 0,
      lifetimeGold: 0,
      totalDemolished: 0,
      cityPrestigeLevel: 0,
      permits: 2, // 2 starter Dragon-King Demolition Permits so players can unlock their first Blueprint right away!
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
        cityPrestigeLevel: Math.max(0, Math.floor(Number(parsed.cityPrestigeLevel) || 0)),
        permits: parsed.permits !== undefined ? Math.max(0, Math.floor(Number(parsed.permits) || 0)) : 2,
        totalPermitsEarned: parsed.totalPermitsEarned !== undefined ? Math.max(2, Math.floor(Number(parsed.totalPermitsEarned) || 2)) : 2,
        bestBlitzGold: Math.max(0, Math.floor(Number(parsed.bestBlitzGold) || 0)),
        bestHype: Math.max(0, Math.floor(Number(parsed.bestHype) || 0)),
        upgrades: {
          power: clamp(Math.floor(Number(parsed.upgrades?.power) || 1), 1, 12),
          magnet: clamp(Math.floor(Number(parsed.upgrades?.magnet) || 1), 1, 10),
          drones: clamp(Math.floor(Number(parsed.upgrades?.drones) || 0), 0, 10),
          valuation: clamp(Math.floor(Number(parsed.upgrades?.valuation) || 1), 1, 12),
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
    if (lv >= 10) return 6;
    if (lv >= 8) return 5;
    if (lv >= 6) return 4;
    if (lv >= 4) return 3;
    if (lv >= 2) return 2;
    return 1;
  }

  get structDmgMult() {
    const lv = this.state.upgrades.power || 1;
    return Math.pow(1.36, lv - 1);
  }

  get combatAtkBonusMult() {
    const lv = this.state.upgrades.power || 1;
    const bpTotal = this.totalBlueprintLevels;
    return (1 + (lv - 1) * 0.08) * (1 + bpTotal * 0.04);
  }

  get ramUnlocked() {
    return (this.state.upgrades.power || 1) >= 2;
  }

  get magnetRadiusPx() {
    const lv = this.state.upgrades.magnet || 1;
    return Math.round(175 + (lv - 1) * 62);
  }

  get blastSplashMult() {
    const lv = this.state.upgrades.magnet || 1;
    return 1 + (lv - 1) * 0.20;
  }

  get droneCount() {
    return Math.min(6, this.state.upgrades.drones || 0);
  }

  get droneOverclockMult() {
    const lv = this.state.upgrades.drones || 0;
    return lv <= 6 ? 1.0 : Math.pow(1.38, lv - 6);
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
    const prestigeMult = 1 + (this.state.cityPrestigeLevel || 0) * 0.50;
    const blitzMult = this.blitz.active ? this.blitz.heatMult : 1.0;
    return Math.pow(1.42, lv - 1) * prestigeMult * blitzMult;
  }

  getMoveSpeedMultiplier() {
    return this.craterNitroTimer > 0 ? 1.32 : 1.0;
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

  // ==================== WORLD INDEXING ====================

  syncWithWorld({ force = false } = {}) {
    const engine = this.engine;
    if (!engine) return;
    const bm = engine.hd2d?.builder?.buildingManager;
    const bList = bm?.buildings || [];
    const lList = engine._sceneBaseId?.() === 'ep01_dragon_king' ? (getActiveProceduralLandmarks() || []) : [];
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

    // 1. Index Regular 3D Modular Buildings (T1–T3)
    bList.forEach((entry, idx) => {
      const spec = entry.spec || {};
      const x0 = spec.x || 0;
      const y0 = spec.y || 96;
      const w = spec.w || 220;
      const d = spec.d || 168;
      const floors = spec.cga?.floors || spec.floors || 2;
      const sign = spec.sign || '街区建筑';

      let tier = 1;
      if (floors >= 4 || /公馆|银行|大饭店|重工|金融|总行|拍卖/.test(sign)) {
        tier = 3;
      } else if (floors >= 3 || w >= 268 || /百货|商厦|剧院|舞厅|酒楼/.test(sign)) {
        tier = 2;
      }

      const baseHpByTier = tier === 3 ? 760 : tier === 2 ? 360 : 165;
      const sizeScale = clamp((w * d) / (240 * 180), 0.85, 1.35);
      const maxHp = Math.round(baseHpByTier * sizeScale);
      const baseGold = tier === 3 ? 68 : tier === 2 ? 30 : 14;
      const bId = spec.id || `bldg_${idx}`;
      const colliders = obstacles.filter((o) => o.buildingId && o.buildingId === spec.id);

      entry.isCollapsed = false;
      const target = {
        uid: `b_${bId}`,
        kind: 'building',
        id: bId,
        title: sign,
        hardnessTier: tier,
        floors: Math.max(2, floors),
        cx: x0 + w * 0.5,
        cy: y0 + d * 0.5,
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

    // 2. Index 6 Procedural Modular Mega-Landmarks (T4–T6 with Jenga Slice Stack!)
    lList.forEach((rec) => {
      const tier = rec.hardnessTier || 5;
      const sliceBaseHp = tier >= 6 ? 1480 : tier === 5 ? 880 : 520;
      const colliders = obstacles.filter((o) => o.landmarkId === rec.id);

      const podiumMaxHp = Math.round(sliceBaseHp * 1.25);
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
        lootMultiplier: 1.5,
        crackedMounted: false,
        destroyed: false,
      };

      const sliceStates = (rec.sliceHolders || []).map((sh) => {
        const sMax = Math.round(sliceBaseHp * (sh.hpMultiplier || 1.0));
        return {
          index: sh.index,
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

      const totalMaxHp = podiumMaxHp + sliceStates.reduce((acc, s) => acc + s.maxHp, 0);
      const baseGoldPerSlice = tier >= 6 ? 150 : tier === 5 ? 95 : 58;
      const hw = (rec.colW || 236) * 0.5;
      const hh = (rec.colH || 220) * 0.5;

      const target = {
        uid: `lm_${rec.id}`,
        kind: 'mega_landmark',
        id: rec.id,
        title: rec.title,
        hardnessTier: tier,
        floors: sliceStates.length + 1,
        cx: rec.worldX,
        cy: rec.worldY,
        w: rec.colW || 236,
        d: rec.colH || 220,
        minX: rec.worldX - hw,
        maxX: rec.worldX + hw,
        minY: rec.worldY - hh,
        maxY: rec.worldY + hh,
        heightPx: Math.min(380, Math.round((rec.totalHeightM || 18) * PX_PER_UNIT * 0.58)),
        maxHp: totalMaxHp,
        hp: totalMaxHp,
        baseGold: baseGoldPerSlice,
        isCollapsed: false,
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

  // ==================== IN-RUN 4-SLOT UPGRADES, BLUEPRINT TECH TREE & PRESTIGE REBUILD ====================

  getUpgradeSnapshots() {
    const gold = this.state.goldBullion;
    return UPGRADE_DEFS.map((def) => {
      const lv = this.state.upgrades[def.id] ?? 0;
      const isMax = lv >= def.maxLevel;
      const cost = isMax ? 0 : def.costAt(lv);
      let statText = '';
      if (def.id === 'power') {
        statText = `T${this.demolitionTier} · ${this.structDmgMult.toFixed(1)}x`;
      } else if (def.id === 'magnet') {
        statText = `吸距 ${(this.magnetRadiusPx / PX_PER_UNIT).toFixed(1)}m`;
      } else if (def.id === 'drones') {
        const exCnt = this.excavatorCount;
        statText = lv === 0 && exCnt === 0
          ? '未部署'
          : `${this.droneCount}机${exCnt > 0 ? `+${exCnt}挖` : ''}`;
      } else if (def.id === 'valuation') {
        statText = `估值 ${this.goldValueMult.toFixed(1)}x`;
      }
      return {
        id: def.id,
        hotkey: def.hotkey,
        icon: def.icon,
        name: def.name,
        level: lv,
        maxLevel: def.maxLevel,
        isMax,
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
        engine.shake?.add?.(0.38);
      } else if (upgradeId === 'power' && nextLv === 2) {
        toast = '解锁【冲刺/坐骑推土机撞楼】!';
      } else if (upgradeId === 'drones') {
        toast = nextLv <= 6 ? `部署第 ${nextLv} 架 3D 破拆无人机!` : `无人机超频 Lv.${nextLv}!`;
      }
      engine.floatTexts?.push({
        x: p.x, y: p.y - 46, text: toast, color: def.accent, scale: 1.28, life: 1.05, maxLife: 1.05,
      });
      engine.effects?.push({
        kind: 'shockwave', x: p.x, y: p.y, zPx: p.elevationPx || 0, radius: 118, color: def.accent, life: 0.30, maxLife: 0.30,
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

    // If Chaebol Overbuild was upgraded while in Yunhai Golden Bay, reconstruct taller skyscrapers right away if none are mid-collapse!
    if (blueprintId === 'chaebol_overbuild' && engine?._sceneBaseId?.() === 'ep01_dragon_king') {
      reconstructYunhaiProceduralLandmarksForPrestige({
        prestigeLevel: this.state.cityPrestigeLevel,
        extraOverbuild: this.overbuildLevel,
      });
      this.syncWithWorld({ force: true });
    }

    if (blueprintId === 'orbital_dragon_cannon') {
      this.orbitalStrike.cooldown = 0.6; // Fire immediate demonstration orbital strike!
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
    this._saveState();

    const engine = this.engine;
    if (engine?.player && reason) {
      engine.floatTexts?.push({
        x: engine.player.x,
        y: engine.player.y - 62,
        text: `${reason} +${n} 龙王拆迁批文!`,
        color: '#FDE047',
        scale: 1.32,
        life: 1.35,
        maxLife: 1.35,
      });
    }
    this.syncLeaderboards();
  }

  _applyPlayerCombatSynergy() {
    const p = this.engine?.player;
    if (!p) return;
    const prevBonus = p._demolitionAtkApplied || 1.0;
    const nextBonus = this.combatAtkBonusMult;
    p.atkMult = (p.atkMult / prevBonus) * nextBonus;
    p._demolitionAtkApplied = nextBonus;
  }

  /**
   * One-click City Gilded Prestige Rebuild ("城市镀金转生 · 财阀违建拔高"):
   * Restores all demolished buildings; if >= 5 buildings were demolished, increments `cityPrestigeLevel` (+50% permanent valuation),
   * awards Dragon-King Demolition Permits, and physically overbuilds Yunhai's 6 Mega-Landmarks to taller floor counts!
   */
  triggerCityPrestigeRebuild() {
    this.syncWithWorld();
    const damagedOrCollapsed = this.targets.filter((t) => t.isCollapsed || t.hp < t.maxHp);
    if (damagedOrCollapsed.length === 0) return false;

    const collapsedBefore = this.sessionCollapsedCount;
    const earnedPrestige = collapsedBefore >= 5;
    let permitGain = 0;

    if (earnedPrestige) {
      this.state.cityPrestigeLevel = (this.state.cityPrestigeLevel || 0) + 1;
      permitGain = 2 + Math.min(6, Math.floor(collapsedBefore / 4));
      this.state.permits = (this.state.permits || 0) + permitGain;
      this.state.totalPermitsEarned = (this.state.totalPermitsEarned || 0) + permitGain;
      this._saveState();
    }
    this.sessionCollapsedCount = 0;

    // Restore regular buildings first
    for (const t of damagedOrCollapsed) {
      if (t.kind === 'building') this._restoreTarget(t);
    }

    // Reassemble 6 Procedural Yunhai Mega-Landmarks with new Prestige Seed & Taller Floor Stack!
    const engine = this.engine;
    if (engine?._sceneBaseId?.() === 'ep01_dragon_king') {
      reconstructYunhaiProceduralLandmarksForPrestige({
        prestigeLevel: this.state.cityPrestigeLevel,
        extraOverbuild: this.overbuildLevel,
      });
      this.syncWithWorld({ force: true });
    } else {
      for (const t of damagedOrCollapsed) {
        if (t.kind === 'mega_landmark') this._restoreTarget(t);
      }
    }

    // Reset Riot Blitz so the new prestige skyline starts a fresh high-payout blitz on next hit!
    this.blitz.active = false;
    this.blitz.timer = 0;
    this.blitz.heatMult = 1.0;

    if (engine?.player) {
      engine._resolveObstacleCollisions?.(engine.player);
      engine.audio?.playUltimate?.();
      engine.shake?.add?.(0.62);
      engine.screenFx?.trigger?.('fever');
      const multTxt = (1 + this.state.cityPrestigeLevel * 0.5).toFixed(1);
      const maxSlices = Math.max(5, ...this.targets.filter((x) => x.kind === 'mega_landmark').map((x) => x.floors));
      const bannerTitle = earnedPrestige
        ? `镀金转生第 ${this.state.cityPrestigeLevel} 周目 · 估值 ${multTxt}x · 获 +${permitGain} 拆迁批文!`
        : '全城建筑翻新重建 · 继续破拆收割金砖!';
      engine.callbacks?.onActBanner?.(
        bannerTitle,
        earnedPrestige
          ? `财阀连夜违建拔高摩天巨塔至 ${maxSlices} 层! 按 [B] 打开蓝图科技树解锁天基轨道炮与多米诺塌楼`
          : `已恢复 ${damagedOrCollapsed.length} 栋建筑与地标 · 当前破拆等级 T${this.demolitionTier}`
      );
      engine.effects?.push({
        kind: 'shockwave',
        x: engine.player.x,
        y: engine.player.y,
        zPx: engine.player.elevationPx || 0,
        radius: 380,
        color: '#FACC15',
        life: 0.52,
        maxLife: 0.52,
      });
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
    } else if (target.kind === 'mega_landmark') {
      const rec = target.record;
      target.podiumState.hp = target.podiumState.maxHp;
      target.podiumState.destroyed = false;
      if (rec.podiumHolder) {
        rec.podiumHolder.visible = true;
        rec.podiumHolder.position.y = 0;
        rec.podiumHolder.rotation.set(0, 0, 0);
      }
      for (const s of target.sliceStates) {
        s.hp = s.maxHp;
        s.destroyed = false;
        s.currentYM = s.baseYM;
        s.targetYM = s.baseYM;
        s.dropVy = 0;
        if (s.holder) {
          s.holder.visible = true;
          s.holder.position.y = s.baseYM;
          s.holder.rotation.set(0, 0, 0);
        }
        if (s.crackNode) s.crackNode.visible = false;
      }
      target.crownCurrentYM = rec.crownBaseYM;
      target.crownTargetYM = rec.crownBaseYM;
      target.crownDropVy = 0;
      if (rec.crownHolder) {
        rec.crownHolder.visible = true;
        rec.crownHolder.position.y = rec.crownBaseYM;
        rec.crownHolder.rotation.set(0, 0, 0);
      }
      if (rec.skywalkHolder) {
        rec.skywalkHolder.position.y = 0;
        rec.skywalkHolder.rotation.set(0, 0, 0);
      }
      if (target.rubbleGroup) target.rubbleGroup.visible = false;
    }
  }

  // ==================== RIOT COUNTDOWN & TIME-EXTENSION FRENZY ("防暴倒计时 + 拆楼续秒") ====================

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

  _extendRiotBlitz(addSeconds, label = '') {
    this._ensureRiotBlitzStarted();
    if (!this.blitz.active) return;
    const cap = 95 + this.overbuildLevel * 15;
    this.blitz.timer = Math.min(cap, this.blitz.timer + addSeconds);
    this.blitz.maxTimer = Math.max(this.blitz.maxTimer, this.blitz.timer);
    this.blitz.roundCollapsed += 1;
    this.blitz.heatMult = Math.min(4.5, Number((1.0 + this.blitz.roundCollapsed * 0.16).toFixed(2)));
    this.engine?.audio?.playTimeExtendTick?.(addSeconds >= 12);

    if (label && this.engine?.player) {
      this.engine.floatTexts?.push({
        x: this.engine.player.x,
        y: this.engine.player.y - 56,
        text: `${label} +${addSeconds}s (狂拆 ${this.blitz.heatMult.toFixed(1)}x)`,
        color: '#34D399',
        scale: addSeconds >= 12 ? 1.28 : 1.04,
        life: 0.95,
        maxLife: 0.95,
      });
    }
  }

  _finishRiotBlitzCashout() {
    this.blitz.active = false;
    this.blitz.cooldown = 3.5;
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

    if (collapsed > 0 && this.engine) {
      this.engine.audio?.playBlueprintStamp?.();
      this.engine.callbacks?.onActBanner?.(
        `防暴狂拆悬赏结算 · 单轮推平 ${collapsed} 处 · 收割 ${earnedGold.toLocaleString()} 金砖!`,
        permitReward > 0
          ? `颁发 +${permitReward} 枚【龙王拆迁批文】（当前共 ${this.state.permits} 枚）· 按 [B] 解锁蓝图神技，继续拆楼即开新轮!`
          : '继续攻击任意建筑即可开启新一轮防暴狂拆悬赏!'
      );
    }
    this.blitz.heatMult = 1.0;
    this.blitz.roundGold = 0;
    this.blitz.roundCollapsed = 0;
  }

  // ==================== B站 TOY 5-BOARD LEADERBOARD SYNC ====================

  getLeaderboardScores(extraHype = 0) {
    const liveHype = Math.max(this.state.bestHype || 0, Math.floor(this.engine?.player?.hype || 0), Math.floor(extraHype || 0));
    if (liveHype > (this.state.bestHype || 0)) {
      this.state.bestHype = liveHype;
    }
    const prestigeScore = (this.state.cityPrestigeLevel || 0) * 100
      + this.totalBlueprintLevels * 15
      + (this.state.totalPermitsEarned || 0);

    return {
      1: clamp(liveHype, 0, 16777215),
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

  // ==================== GOLD COLLECTION & INCOME METER ====================

  addGoldBullion(amount, worldX = null, worldY = null, { silent = false } = {}) {
    const val = Math.max(1, Math.round(amount));
    this.state.goldBullion += val;
    this.state.lifetimeGold += val;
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
      engine.player.hype += Math.max(2, Math.round(val * 0.65));
      engine.player.rage = Math.min(100, engine.player.rage + 0.55);
    }

    if (!silent && engine) {
      this._pickupStreak = Math.min(15, this._pickupStreak + 1);
      this._pickupStreakTimer = 0.45;
      engine.audio?.playGoldPickup?.(this._pickupStreak);
      if (worldX !== null && worldY !== null && (val >= 12 || this._pickupStreak % 4 === 1)) {
        engine.floatTexts?.push({
          x: worldX + (Math.random() - 0.5) * 18,
          y: worldY - 26,
          text: `+${val} 金砖`,
          color: '#FDE047',
          scale: val >= 50 ? 1.18 : 0.92,
          life: 0.58,
          maxLife: 0.58,
        });
      }
    }
  }

  // ==================== COMBAT, PROJECTILE, EXPLOSION & RAMMING HOOKS ====================

  findNearestBuildingForAttack(px, py, aimAngle = 0, rangePx = 115, requirePushAlign = false, moveDirX = 0, moveDirY = 0) {
    this.syncWithWorld();
    let best = null;
    let bestScore = -1e9;

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const edgeD = pointToAabbDist(px, py, t.minX, t.maxX, t.minY, t.maxY);
      if (edgeD > rangePx) continue;

      const toBldgX = clamp(px, t.minX, t.maxX) - px;
      const toBldgY = clamp(py, t.minY, t.maxY) - py;
      const toLen = Math.hypot(toBldgX, toBldgY) || 1;

      if (requirePushAlign) {
        const dot = (toBldgX / toLen) * moveDirX + (toBldgY / toLen) * moveDirY;
        if (dot < 0.48) continue;
        const dtg = t.entry?.doorTrigger;
        if (dtg && px >= dtg.x0 - 8 && px <= dtg.x1 + 8 && py >= dtg.y0 - 20 && py <= dtg.y1 + 28) {
          continue;
        }
      }

      const ang = Math.atan2(t.cy - py, t.cx - px);
      const align = 0.5 + 0.5 * Math.cos(ang - aimAngle);
      const tierFit = t.hardnessTier <= this.demolitionTier ? 0.35 : -0.15;
      const score = (1 - edgeD / Math.max(1, rangePx)) * 0.7 + align * 0.25 + tierFit;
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
    if (!p || engine?.hd2d?.builder?.multiFloorInterior?.isActive?.()) return 0;
    this.syncWithWorld();

    const effReach = reachPx * (isFinisher ? 1.18 : 1.04) * Math.min(1.45, this.blastSplashMult);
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
      if (diff <= arcHalf + 0.32 || edgeD <= 34) {
        this._applyStructuralDamage(t, rawCombatDmg * (isFinisher ? 1.45 : 1.0), nearX, nearY, {
          source: 'melee',
          isFinisher,
        });
        hitBuildings += 1;
      }
    }
    return hitBuildings;
  }

  applyExplosionDemolition(x, y, radiusPx, rawBlastDmg, { fromChain = false } = {}) {
    if (this.engine?.hd2d?.builder?.multiFloorInterior?.isActive?.()) return 0;
    this.syncWithWorld();
    const effRadius = radiusPx * (fromChain ? 1.0 : this.blastSplashMult);
    let hitCount = 0;

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const edgeD = pointToAabbDist(x, y, t.minX, t.maxX, t.minY, t.maxY);
      if (edgeD <= effRadius) {
        const falloff = Math.max(0.45, 1 - edgeD / Math.max(1, effRadius * 1.25));
        const nearX = clamp(x, t.minX, t.maxX);
        const nearY = clamp(y, t.minY, t.maxY);
        this._applyStructuralDamage(t, rawBlastDmg * 1.35 * falloff, nearX, nearY, {
          source: fromChain ? 'chain_blast' : 'explosion',
          isFinisher: true,
          chainDepth: fromChain ? 2 : 0,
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
    this._applyStructuralDamage(t, rawProjDmg * 0.92, hitX, hitY, { source: 'projectile' });
    return true;
  }

  checkPlayerBulldozerRam() {
    if (!this.ramUnlocked) return;
    const engine = this.engine;
    const p = engine?.player;
    if (!p || engine?.hd2d?.builder?.multiFloorInterior?.isActive?.()) return;

    const isDashing = (p.dashTimer || 0) > 0;
    const isMountRam = Boolean(p.activeMount && (p.mountSprinting || Math.hypot(p.vx || 0, p.vy || 0) >= 235));
    if (!isDashing && !isMountRam) return;

    this.syncWithWorld();
    const reach = isMountRam ? 36 : 30;
    const now = engine.elapsed || 0;

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const edgeD = pointToAabbDist(p.x, p.y, t.minX, t.maxX, t.minY, t.maxY);
      if (edgeD > reach) continue;

      const lastHit = this._ramCooldownByTarget.get(t.uid) || -99;
      if (now - lastHit < 0.22) continue;
      this._ramCooldownByTarget.set(t.uid, now);

      const nearX = clamp(p.x, t.minX, t.maxX);
      const nearY = clamp(p.y, t.minY, t.maxY);
      const ramBase = isMountRam ? 68 : 54;
      this._applyStructuralDamage(t, ramBase * (p.atkMult || 1), nearX, nearY, {
        source: 'bulldozer_ram',
        isFinisher: true,
      });
    }
  }

  // ==================== CORE HARDNESS GATING, JENGA COLLAPSE & DOMINO/GAS CHAINS ====================

  _applyStructuralDamage(target, baseRawDmg, hitX, hitY, opts = {}) {
    if (!target || target.isCollapsed) return;
    this._ensureRiotBlitzStarted();

    const engine = this.engine;
    const vfx = this._ensureVfx3D();
    const pTier = this.demolitionTier;
    const bTier = target.hardnessTier;
    const tierDiff = pTier - bTier;

    // Active ShieldCore Belt on Mega-Landmark provides 42% shield mitigation until punctured (unless Orbital Laser true damage!)
    const hasIntactShieldBelt = !opts.ignoreHardness
      && target.kind === 'mega_landmark'
      && target.sliceStates?.some((s) => !s.destroyed && s.kind === 'shield_core_belt');

    let tierMult = 1.0;
    let resisted = false;
    let heavilyDeflected = false;
    if (opts.ignoreHardness) {
      tierMult = 1.65;
    } else if (tierDiff >= 0) {
      tierMult = 1.0 + tierDiff * 0.30;
    } else if (tierDiff === -1) {
      tierMult = 0.40;
      resisted = true;
    } else {
      tierMult = 0.12;
      resisted = true;
      heavilyDeflected = true;
    }

    const shieldMult = hasIntactShieldBelt ? 0.65 : 1.0;
    const finalDmg = Math.max(1, Math.round(baseRawDmg * (opts.rawDirect ? 1.0 : this.structDmgMult) * tierMult * shieldMult));
    target.hitFlashTimer = 0.22;
    if (opts.source !== 'drone' && opts.source !== 'excavator') {
      this.recentFocusedTarget = target;
      this.recentFocusTimer = 3.6;
    }

    if (heavilyDeflected) {
      if (opts.source !== 'drone' && opts.source !== 'excavator') {
        engine?.audio?.playArmorDeflect?.();
        if (this._deflectToastCd <= 0) {
          this._deflectToastCd = 0.95;
          const reqMeta = HARDNESS_TIER_META[bTier];
          engine?.floatTexts?.push({
            x: hitX, y: hitY - 38, text: `硬度压制! 需【${reqMeta.tag} 破拆重锤】`, color: reqMeta.color, scale: 1.08, life: 0.9, maxLife: 0.9,
          });
        }
      }
    } else if (opts.source !== 'drone' && opts.source !== 'excavator') {
      engine?.audio?.playBuildingHit?.(bTier, tierDiff > 0 || opts.isFinisher);
      if (resisted && this._deflectToastCd <= 0) {
        this._deflectToastCd = 1.35;
        const reqMeta = HARDNESS_TIER_META[bTier];
        engine?.floatTexts?.push({
          x: hitX, y: hitY - 34, text: `越级强拆 40% (升 ${reqMeta.tag} 破拆翻倍!)`, color: '#FBBF24', scale: 0.98, life: 0.85, maxLife: 0.85,
        });
      }
    }

    if (target.kind === 'mega_landmark') {
      this._damageMegaLandmarkJenga(target, finalDmg, hitX, hitY, vfx, opts);
    } else {
      this._damageRegularBuilding(target, finalDmg, hitX, hitY, vfx, opts);
    }
  }

  _damageRegularBuilding(target, dmg, hitX, hitY, vfx, opts) {
    const engine = this.engine;
    const entry = target.entry;
    target.hp = Math.max(0, target.hp - dmg);
    if (entry) entry.hitShakeTimer = 0.22;

    if (vfx && dmg >= 8) {
      vfx.spawnRubbleBurst({
        x: hitX, y: hitY, zM: 1.35, count: opts.isFinisher ? 8 : 4, spreadPx: 28, speedMult: 0.85,
      });
      if (!opts.noChipGold && Math.random() < (opts.source === 'drone' ? 0.45 : 0.72)) {
        const chipVal = Math.max(1, Math.round(target.baseGold * 0.14 * this.goldValueMult));
        vfx.spawnGoldFountain({
          x: hitX, y: hitY, zM: 1.2, barCount: 1, totalValue: chipVal, fountainBoost: 0.82,
        });
      }
    }

    if (!target.damagedVisual && target.hp > 0 && target.hp <= target.maxHp * 0.52) {
      target.damagedVisual = true;
      if (entry?.upperCutaway) {
        entry.upperCutaway.rotation.z = ((target.cx | 0) % 2 === 0 ? 1 : -1) * 0.045;
      }
      engine?.effects?.push({
        kind: 'dust_puff', x: target.cx, y: target.cy, zPx: 36, size: 46, color: '#CBD5E1', life: 0.36, maxLife: 0.36,
      });
    }

    if (target.hp <= 0) {
      this._collapseRegularBuilding(target, vfx, opts.chainDepth || 0);
    }
  }

  _collapseRegularBuilding(target, vfx, chainDepth = 0) {
    const engine = this.engine;
    target.isCollapsed = true;
    target.collapseAnim = 0.01;
    target.rebuildTimer = 46.0;
    this.sessionCollapsedCount += 1;
    this.state.totalDemolished += 1;
    this._saveState();

    // Riot Blitz Time Extension (+5.0s per demolished building!)
    this._extendRiotBlitz(5.0, '破拆续秒');

    // Milestone first-3-shops bonus permit so brand-new players earn extra permits fast!
    if (this.state.totalDemolished === 3 || this.state.totalDemolished % 15 === 0) {
      this.awardPermits(1, '强拆里程碑');
    }

    for (const obs of target.colliders) {
      obs.disabled = true;
    }

    const entry = target.entry;
    if (entry) {
      entry.isCollapsed = true;
      if (engine?.hd2d?.builder?.buildingManager?.activeSeamlessBuilding === entry) {
        engine.hd2d.builder.buildingManager.activeSeamlessBuilding = null;
        engine.onEnterOrExitBuilding?.(null, { seamless: true });
      }
      if (!entry.rubbleGroup) {
        const rg = new THREE.Group();
        rg.name = 'CollapsedBuildingRubble3D';
        const genId = getShanghaiHydrationGeneration();
        const sx = clamp((entry.bwM || 7.5) / 8.8, 0.52, 1.35);
        const sz = clamp((entry.bdM || 5.6) / 8.8, 0.48, 1.25);
        mountShanghaiGlbAsset(rg, 'Mod_Rubble_CraterGoldPlinth', {
          x: 0, y: 0, z: 0, scaleVec: [sx, 0.78, sz], generationId: genId, castShadow: true,
        });
        mountShanghaiGlbAsset(rg, 'Mod_Rubble_PancakeSlabs', {
          x: 0, y: 0.06, z: 0, rotationY: (target.cx * 0.01) % 3.14, scaleVec: [sx * 0.92, 0.68, sz * 0.92], generationId: genId, castShadow: true,
        });
        entry.root.add(rg);
        entry.rubbleGroup = rg;
      }
      entry.rubbleGroup.visible = true;
    }

    const payout = Math.max(8, Math.round(target.baseGold * this.goldValueMult));
    const barCount = clamp(7 + target.hardnessTier * 5, 8, 26);
    if (vfx) {
      vfx.spawnRubbleBurst({
        x: target.cx, y: target.cy, zM: 2.2, count: 26 + target.hardnessTier * 8,
        spreadPx: Math.max(target.w, target.d) * 0.65, speedMult: 1.18, preferGlass: target.hardnessTier >= 3,
      });
      vfx.spawnGoldFountain({
        x: target.cx, y: target.cy, zM: 1.8, barCount, totalValue: payout,
        spreadPx: Math.min(target.w, target.d) * 0.55, fountainBoost: 1.16,
      });
    } else {
      this.addGoldBullion(payout, target.cx, target.cy, { silent: true });
    }

    engine?.audio?.playBuildingCollapse?.(0.75 + target.hardnessTier * 0.15);
    engine?.shake?.add?.(0.45 + target.hardnessTier * 0.12);
    engine?.scene?.stampDecal?.('crater', target.cx, target.cy);
    engine?.effects?.push({
      kind: 'shockwave', x: target.cx, y: target.cy, zPx: 12,
      radius: Math.max(target.w, target.d) * 0.85, color: '#FACC15', life: 0.38, maxLife: 0.38,
    });
    engine?.floatTexts?.push({
      x: target.cx, y: target.cy - 44, text: `夷平【${target.title}】+${payout} 金砖!`,
      color: '#FACC15', scale: 1.24, life: 1.15, maxLife: 1.15,
    });

    this._applyCollapseCrushToEnemies(target.cx, target.cy, Math.max(target.w, target.d) * 0.78 + 52, 135 * target.hardnessTier);

    // Step 4 Blueprint Chain Tech A: Domino Sideways Collapse Wave (`domino_collapse`)!
    if (this.dominoLevel > 0 && chainDepth < 3) {
      this._triggerDominoCollapseChain(target, chainDepth);
    }

    // Step 4 Blueprint Chain Tech B: Gas Main 4-Way Cross Detonation (`gas_cross_chain`)!
    if (this.gasCrossLevel > 0 && chainDepth < 2) {
      this._triggerGasCrossChainBlast(target.cx, target.cy, target.hardnessTier);
    }
  }

  /**
   * Blueprint 1 (`domino_collapse`): Tilts collapsing building toward nearest intact neighbor within 360px
   * and slams massive structural domino crush damage into it!
   */
  _triggerDominoCollapseChain(sourceTarget, chainDepth = 0) {
    let neighbor = null;
    let bestD = 375;
    for (let i = 0; i < this.targets.length; i++) {
      const cand = this.targets[i];
      if (cand === sourceTarget || cand.isCollapsed) continue;
      const d = dist(sourceTarget.cx, sourceTarget.cy, cand.cx, cand.cy);
      if (d < bestD) {
        bestD = d;
        neighbor = cand;
      }
    }

    const dirX = neighbor ? (neighbor.cx - sourceTarget.cx) / Math.max(1, bestD) : 1;
    const dirY = neighbor ? (neighbor.cy - sourceTarget.cy) / Math.max(1, bestD) : 0;
    sourceTarget.collapseTiltZ = -dirX * 0.82;
    sourceTarget.collapseTiltX = dirY * 0.82;

    if (!neighbor) return;
    const engine = this.engine;
    engine?.audio?.playDominoTiltCrash?.();
    const ratio = Math.min(0.95, 0.50 + (this.dominoLevel - 1) * 0.22);
    const dominoRawDmg = Math.max(95, Math.round(sourceTarget.maxHp * ratio));

    engine?.effects?.push({
      kind: 'shockwave',
      x: (sourceTarget.cx + neighbor.cx) * 0.5,
      y: (sourceTarget.cy + neighbor.cy) * 0.5,
      zPx: 24,
      radius: 145,
      color: '#F59E0B',
      life: 0.36,
      maxLife: 0.36,
    });
    engine?.floatTexts?.push({
      x: neighbor.cx,
      y: neighbor.cy - 54,
      text: `多米诺压楼连锁!!`,
      color: '#F59E0B',
      scale: 1.26,
      life: 1.0,
      maxLife: 1.0,
    });

    this._applyStructuralDamage(neighbor, dominoRawDmg, neighbor.cx, neighbor.cy, {
      source: 'domino',
      rawDirect: true,
      ignoreHardness: this.dominoLevel >= 3,
      isFinisher: true,
      chainDepth: chainDepth + 1,
    });
  }

  /**
   * Blueprint 3 (`gas_cross_chain`): Fires 4-way cardinal cross-blast explosions along underground gas pipes!
   */
  _triggerGasCrossChainBlast(cx, cy, tier = 1) {
    const engine = this.engine;
    if (!engine) return;
    const lv = this.gasCrossLevel;
    const span = 185 + lv * 48;
    const blastDmg = Math.round((55 + tier * 25 + lv * 35) * (engine.player?.atkMult || 1));
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let k = 0; k < dirs.length; k++) {
      const bx = cx + dirs[k][0] * span * 0.68;
      const by = cy + dirs[k][1] * span * 0.68;
      if (engine.explosions3D || engine.hd2d) {
        triggerPixelExplosion(engine, {
          x: bx,
          y: by,
          radius: 96 + lv * 14,
          damage: blastDmg,
          fromPlayer: true,
          fromEnemy: false,
          coreColor: '#FEF08A',
          fireColor: '#F43F5E',
          smokeColor: '#1E293B',
          label: k === 0 ? '燃气十字殉爆!!' : null,
          chainDepth: 2,
        });
      }
      this.applyExplosionDemolition(bx, by, 96 + lv * 14, blastDmg * 0.85, { fromChain: true });
    }
  }

  _damageMegaLandmarkJenga(target, dmg, hitX, hitY, vfx, opts) {
    const engine = this.engine;
    target.hitShakeTimer = 0.24;

    // Orbital Laser can snipe ShieldCore or GoldVault directly from above; ground attacks extract lowest intact Jenga slice!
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

    const sliceWorldZM = (activeSlice.currentYM + activeSlice.heightM * 0.5) * (target.record.scale || 1.0);
    if (vfx && dmg >= 10) {
      const isVault = activeSlice.kind === 'gold_vault_belt';
      vfx.spawnRubbleBurst({
        x: hitX, y: hitY, zM: Math.min(8.5, sliceWorldZM),
        count: opts.isFinisher ? 10 : 5, spreadPx: 42, preferGlass: true, preferGold: isVault,
      });
      if (!opts.noChipGold && Math.random() < (isVault ? 0.92 : 0.65)) {
        const chipVal = Math.max(2, Math.round(target.baseGold * 0.12 * activeSlice.lootMultiplier * this.goldValueMult));
        vfx.spawnGoldFountain({
          x: hitX, y: hitY, zM: Math.min(6.8, sliceWorldZM),
          barCount: isVault ? 3 : 1, totalValue: chipVal, fountainBoost: 1.05,
        });
      }
    }

    if (!activeSlice.crackedMounted && activeSlice.hp > 0 && activeSlice.hp <= activeSlice.maxHp * 0.52 && activeSlice.holder) {
      activeSlice.crackedMounted = true;
      const tiltDir = (activeSlice.index % 2 === 0 ? 1 : -1);
      activeSlice.holder.rotation.z = tiltDir * 0.055;
      const crack = mountShanghaiGlbAsset(activeSlice.holder, 'Mod_Rubble_TiltedCrackSlice', {
        x: 0, y: 0, z: 0, scale: 0.98, generationId: getShanghaiHydrationGeneration(), castShadow: false,
      });
      activeSlice.crackNode = crack;
    }

    if (activeSlice.hp <= 0) {
      activeSlice.destroyed = true;
      if (activeSlice.holder) activeSlice.holder.visible = false;

      const isVault = activeSlice.kind === 'gold_vault_belt';
      const isShield = activeSlice.kind === 'shield_core_belt';
      const slicePayout = Math.max(18, Math.round(target.baseGold * activeSlice.lootMultiplier * this.goldValueMult));
      const sliceBars = clamp(Math.round(14 * activeSlice.lootMultiplier), 12, 48);

      // Riot Blitz Time Extension (+3.5s per floor, +6s on GoldVault!)
      this._extendRiotBlitz(isVault ? 6.0 : 3.5, isVault ? '金库爆破' : '削层续秒');

      if (vfx) {
        vfx.spawnRubbleBurst({
          x: target.cx, y: target.cy, zM: Math.min(9.8, sliceWorldZM),
          count: isVault ? 50 : 34, spreadPx: target.w * 0.65, speedMult: 1.32, preferGlass: true, preferGold: isVault,
        });
        vfx.spawnGoldFountain({
          x: target.cx, y: target.cy, zM: Math.min(7.8, sliceWorldZM),
          barCount: sliceBars, totalValue: slicePayout, spreadPx: target.w * 0.58, fountainBoost: isVault ? 1.48 : 1.22,
        });
      } else {
        this.addGoldBullion(slicePayout, target.cx, target.cy, { silent: true });
      }

      // Drop all upper slices & crown above `activeSlice.index` down by `activeSlice.heightM`!
      const dropH = activeSlice.heightM;
      for (const s of target.sliceStates) {
        if (!s.destroyed && s.index > activeSlice.index) {
          s.targetYM = Math.max(0, s.targetYM - dropH);
          s.dropVy = Math.min(s.dropVy, -1.2);
        }
      }
      target.crownTargetYM = Math.max(0, target.crownTargetYM - dropH);
      target.crownDropVy = Math.min(target.crownDropVy, -1.2);

      engine?.audio?.playSliceCollapse?.(isVault);
      engine?.shake?.add?.(isVault ? 0.80 : 0.58);
      engine?.effects?.push({
        kind: 'shockwave', x: target.cx, y: target.cy, zPx: 24,
        radius: target.w * 0.98, color: isVault ? '#FACC15' : isShield ? '#22D3EE' : '#38BDF8', life: 0.42, maxLife: 0.42,
      });
      engine?.floatTexts?.push({
        x: target.cx,
        y: target.cy - 62,
        text: isVault
          ? `金库夹层爆破!! 4.2x 金砖暴雨 +${slicePayout}!`
          : isShield
            ? `财阀护盾核心击穿!! 全塔减伤瓦解 +${slicePayout}!`
            : `抽爆第 ${activeSlice.index + 2} 层!! 上层塔身轰然下坠 +${slicePayout}!`,
        color: isVault ? '#FDE047' : '#38BDF8',
        scale: isVault ? 1.42 : 1.22,
        life: 1.25,
        maxLife: 1.25,
      });

      this._applyCollapseCrushToEnemies(target.cx, target.cy, target.w * 0.85 + 64, 180);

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
    target.rebuildTimer = 65.0;
    this.sessionCollapsedCount += 1;
    this.state.totalDemolished += 1;

    // Award permanent Dragon-King Demolition Permits (`+2 ~ +4` 批文 per Mega-Landmark!)
    const permitBonus = target.hardnessTier >= 6 ? 4 : target.hardnessTier === 5 ? 3 : 2;
    this.state.permits = (this.state.permits || 0) + permitBonus;
    this.state.totalPermitsEarned = (this.state.totalPermitsEarned || 0) + permitBonus;
    this._saveState();

    // Gothic Clock Tower grants massive +25s Bullet-Time Blitz Extension! Other landmarks grant +15s!
    const isClockTower = target.id === 'yh_gothic_clock_tower';
    this._extendRiotBlitz(isClockTower ? 25.0 : 15.0, isClockTower ? '钟塔碎裂加时' : '摩天轰塌续秒');

    for (const obs of target.colliders) {
      obs.disabled = true;
    }

    if (rec.podiumHolder) rec.podiumHolder.visible = false;
    if (rec.crownHolder) rec.crownHolder.visible = false;
    if (rec.skywalkHolder) {
      rec.skywalkHolder.position.y = -0.85;
      rec.skywalkHolder.rotation.z = 0.08;
    }

    if (!target.rubbleGroup && rec.rootGroup) {
      const rg = new THREE.Group();
      rg.name = `MegaLandmarkRubble_${rec.id}`;
      const genId = getShanghaiHydrationGeneration();
      mountShanghaiGlbAsset(rg, 'Mod_Rubble_CraterGoldPlinth', {
        x: 0, y: 0, z: 0, scale: 1.05, generationId: genId, castShadow: true,
      });
      mountShanghaiGlbAsset(rg, 'Mod_Rubble_PancakeSlabs', {
        x: 0, y: 0.12, z: 0, scale: 1.02, generationId: genId, castShadow: true,
      });
      rec.rootGroup.add(rg);
      target.rubbleGroup = rg;
    }
    if (target.rubbleGroup) target.rubbleGroup.visible = true;

    const jackpot = Math.max(90, Math.round(target.baseGold * 4.5 * this.goldValueMult));
    if (vfx) {
      vfx.spawnRubbleBurst({
        x: target.cx, y: target.cy, zM: 3.6, count: 64,
        spreadPx: target.w * 0.95, speedMult: 1.48, preferGlass: true, preferGold: true,
      });
      vfx.spawnGoldFountain({
        x: target.cx, y: target.cy, zM: 2.8, barCount: 56, totalValue: jackpot,
        spreadPx: target.w * 0.72, fountainBoost: 1.55,
      });
    } else {
      this.addGoldBullion(jackpot, target.cx, target.cy, { silent: true });
    }

    engine?.audio?.playBuildingCollapse?.(1.35);
    engine?.shake?.add?.(1.0);
    engine?.hitStop?.trigger?.(0.11, 0.08);
    engine?.screenFx?.trigger?.('fever');
    engine?.scene?.stampDecal?.('crater', target.cx, target.cy);
    engine?.callbacks?.onActBanner?.(
      `摩天地标轰塌 · 【${target.title}】爆金 +${jackpot.toLocaleString()} · 获 +${permitBonus} 拆迁批文!`,
      `当前持有 ${this.state.permits} 枚【龙王拆迁批文】· 点击左下角 [蓝图] 或按 [B] 解锁黑科技!`
    );
    this._applyCollapseCrushToEnemies(target.cx, target.cy, target.w * 1.15 + 110, 480);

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
          isCrit: true, knockForce: 460, fromX: cx, fromY: cy, word: '坍塌砸扁!!', poiseDmg: 95,
        });
      }
    }
  }

  // ==================== STEP 4 ARMADA: DRONES, GOLDEN EXCAVATORS, WRECKING BALLS & ORBITAL LASER ====================

  _stepDemolitionDrones(dt) {
    const want = this.droneCount;
    const engine = this.engine;
    const p = engine?.player;
    if (!p || engine?.hd2d?.builder?.multiFloorInterior?.isActive?.()) {
      this.drones.length = 0;
      return;
    }

    while (this.drones.length < want) {
      const idx = this.drones.length;
      const ang = (Math.PI * 2 * idx) / Math.max(1, want);
      this.drones.push({
        slot: idx, x: p.x + Math.cos(ang) * 72, y: p.y + Math.sin(ang) * 56, zM: 2.8 + (idx % 2) * 0.65,
        vx: 0, vy: 0, yaw: ang, fireCd: 0.25 + idx * 0.12, laserTimer: 0, laserTarget: null,
      });
    }
    if (this.drones.length > want) this.drones.length = want;
    if (want === 0) return;

    const pTier = this.demolitionTier;
    const overclock = this.droneOverclockMult;
    const fireInterval = Math.max(0.32, 0.72 / Math.sqrt(overclock));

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
        if (dPlayer > 560) continue;
        const slotBias = ((ti + i) % 3 === 0) ? 0.14 : 0;
        const tierBonus = t.hardnessTier <= pTier ? 0.65 : (t.hardnessTier === pTier + 1 ? 0.12 : -0.5);
        const damagedBonus = t.hp < t.maxHp ? 0.22 : 0;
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

      const orbitA = (engine.elapsed || 0) * 1.45 + (Math.PI * 2 * i) / want;
      let goalX = p.x + Math.cos(orbitA) * 76;
      let goalY = p.y + Math.sin(orbitA) * 56;
      let goalZM = 2.7 + (i % 3) * 0.42;

      if (bestBuilding && (!bestEnemy || i % 2 === 0)) {
        const standR = Math.max(bestBuilding.w, bestBuilding.d) * 0.56 + 38;
        const bAng = orbitA * 0.55 + i * 1.05;
        goalX = bestBuilding.cx + Math.cos(bAng) * standR;
        goalY = bestBuilding.cy + Math.sin(bAng) * standR;
        goalZM = bestBuilding.kind === 'mega_landmark' ? 5.2 + (i % 3) * 0.8 : 3.2 + (i % 2) * 0.5;
      } else if (bestEnemy) {
        goalX = bestEnemy.x + Math.cos(orbitA) * 64;
        goalY = bestEnemy.y + Math.sin(orbitA) * 48;
        goalZM = 2.5;
      }

      const targetVx = clamp((goalX - dr.x) * 3.8, -360, 360);
      const targetVy = clamp((goalY - dr.y) * 3.8, -360, 360);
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
          const hitZM = bestBuilding.kind === 'mega_landmark' ? 4.2 : 1.9;
          dr.yaw = Math.atan2(bestBuilding.cy - dr.y, bestBuilding.cx - dr.x);
          dr.laserTimer = 0.18;
          dr.laserTarget = { x: hitX, y: hitY, zM: hitZM };
          engine.audio?.playDroneLaser?.();
          this._applyStructuralDamage(bestBuilding, 24 * overclock, hitX, hitY, { source: 'drone' });
        } else if (bestEnemy) {
          dr.yaw = Math.atan2(bestEnemy.y - dr.y, bestEnemy.x - dr.x);
          dr.laserTimer = 0.18;
          dr.laserTarget = { x: bestEnemy.x, y: bestEnemy.y, zM: 1.1 };
          engine.audio?.playDroneLaser?.();
          const eDmg = Math.max(8, Math.round(18 * overclock * (p.atkMult || 1)));
          engine._damageEnemy?.(bestEnemy, eDmg, { isCrit: false, knockForce: 45, fromX: dr.x, fromY: dr.y, poiseDmg: 8 });
        }
      }
    }
  }

  /**
   * Blueprint 4 (`excavator_corps`): 1..4 Ground-driving 3D Golden Excavators that crawl up to nearby buildings and slam hydraulic breaker blows!
   */
  _stepGoldenExcavators(dt) {
    const want = this.excavatorCount;
    const engine = this.engine;
    const p = engine?.player;
    if (!p || engine?.hd2d?.builder?.multiFloorInterior?.isActive?.()) {
      this.excavators.length = 0;
      return;
    }

    while (this.excavators.length < want) {
      const idx = this.excavators.length;
      const a = (Math.PI * 2 * idx) / Math.max(1, want);
      this.excavators.push({
        slot: idx, x: p.x + Math.cos(a) * 92, y: p.y + Math.sin(a) * 76, elevM: 0.04,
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

      // Pick closest intact building within 520px of player
      let targetB = null;
      let bestScore = -1e9;
      for (let ti = 0; ti < this.targets.length; ti++) {
        const t = this.targets[ti];
        if (t.isCollapsed) continue;
        const dp = dist(p.x, p.y, t.cx, t.cy);
        if (dp > 540) continue;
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

        if (edgeD > 28) {
          const spd = 195;
          ex.x += Math.cos(ex.yaw) * spd * dt;
          ex.y += Math.sin(ex.yaw) * spd * dt;
        } else if (ex.hitCd <= 0) {
          ex.hitCd = 0.86;
          ex.strikeAnim = 0.24;
          const hammerDmg = 56 + want * 26;
          this._applyStructuralDamage(targetB, hammerDmg, nearX, nearY, {
            source: 'excavator',
            isFinisher: true,
          });
        }
      } else {
        // Escort formation beside player
        const escortA = (engine.elapsed || 0) * 0.8 + (Math.PI * 2 * i) / want;
        const gx = p.x + Math.cos(escortA) * 88;
        const gy = p.y + Math.sin(escortA) * 68;
        const dx = gx - ex.x;
        const dy = gy - ex.y;
        if (Math.hypot(dx, dy) > 12) {
          ex.yaw = Math.atan2(dy, dx);
          ex.x += clamp(dx * 3.0, -220, 220) * dt;
          ex.y += clamp(dy * 3.0, -220, 220) * dt;
        }
      }

      // Snap back near player if player teleports or rides far away
      if (dist(p.x, p.y, ex.x, ex.y) > 780) {
        ex.x = p.x + (i % 2 === 0 ? -70 : 70);
        ex.y = p.y + 55;
      }
      ex.elevM = bp ? (getElevationPxAt(bp, ex.x, ex.y) / PX_PER_UNIT) + 0.03 : 0.03;
    }
  }

  /**
   * Blueprint 2 (`wrecking_ball`): 1..2 Orbiting 3D Chained Spiked Wrecking Balls when mounted or moving briskly!
   */
  _stepWreckingBalls(dt) {
    const lv = this.wreckingBallLevel;
    const engine = this.engine;
    const p = engine?.player;
    const movingFast = p && (Boolean(p.activeMount) || Math.hypot(p.vx || 0, p.vy || 0) >= 120 || (p.dashTimer || 0) > 0);
    if (lv <= 0 || !p || !movingFast || engine?.hd2d?.builder?.multiFloorInterior?.isActive?.()) {
      this.wreckingBalls.length = 0;
      return;
    }

    const ballCount = lv >= 2 ? 2 : 1;
    const orbitR = lv >= 3 ? 104 : 88;
    const angularSpeed = p.activeMount ? 6.8 : 5.4;
    const now = engine.elapsed || 0;
    const bp = engine.scene?.activeBlueprint;

    while (this.wreckingBalls.length < ballCount) {
      this.wreckingBalls.push({ x: p.x, y: p.y, angle: 0, scale: 1.0, elevM: 0 });
    }
    if (this.wreckingBalls.length > ballCount) this.wreckingBalls.length = ballCount;

    for (let i = 0; i < ballCount; i++) {
      const wb = this.wreckingBalls[i];
      const ang = now * angularSpeed + i * Math.PI;
      wb.angle = ang;
      wb.x = p.x + Math.cos(ang) * orbitR;
      wb.y = p.y + Math.sin(ang) * orbitR;
      wb.scale = lv >= 3 ? 1.28 : 1.04;
      wb.elevM = bp ? (getElevationPxAt(bp, wb.x, wb.y) / PX_PER_UNIT) : 0;

      // Smash buildings intersecting the wrecking ball!
      const hitRadius = lv >= 3 ? 34 : 26;
      for (let ti = 0; ti < this.targets.length; ti++) {
        const t = this.targets[ti];
        if (t.isCollapsed) continue;
        if (pointToAabbDist(wb.x, wb.y, t.minX, t.maxX, t.minY, t.maxY) <= hitRadius) {
          const lastAt = this._wreckHitCooldown.get(t.uid) || -99;
          if (now - lastAt >= 0.24) {
            this._wreckHitCooldown.set(t.uid, now);
            engine.audio?.playWreckingBallClang?.();
            this._applyStructuralDamage(t, (42 + lv * 22) * (p.atkMult || 1), wb.x, wb.y, {
              source: 'wrecking_ball',
              isFinisher: lv >= 3,
            });
          }
        }
      }

      // Smash enemies intersecting the wrecking ball!
      for (const e of engine.enemies || []) {
        if (e.hp <= 0) continue;
        if (dist(wb.x, wb.y, e.x, e.y) <= hitRadius + (e.radius || 16)) {
          const eKey = `en_${e.id}`;
          const lastAt = this._wreckHitCooldown.get(eKey) || -99;
          if (now - lastAt >= 0.26) {
            this._wreckHitCooldown.set(eKey, now);
            engine.audio?.playWreckingBallClang?.();
            engine._damageEnemy?.(e, Math.round((34 + lv * 18) * (p.atkMult || 1)), {
              isCrit: true, knockForce: 320, fromX: p.x, fromY: p.y, word: '铁球碾碎!', poiseDmg: 28,
            });
          }
        }
      }
    }
  }

  /**
   * Blueprint 5 (`orbital_dragon_cannon`): Periodic 28m Sky-Piercing Orbital Dragon Laser Strike (ignores hardness!).
   */
  _stepOrbitalDragonCannon(dt) {
    const lv = this.orbitalLaserLevel;
    const engine = this.engine;
    const p = engine?.player;
    if (this.orbitalStrike.timer > 0) {
      this.orbitalStrike.timer = Math.max(0, this.orbitalStrike.timer - dt);
    }
    if (lv <= 0 || !p || engine?.hd2d?.builder?.multiFloorInterior?.isActive?.()) return;

    this.orbitalStrike.cooldown -= dt;
    if (this.orbitalStrike.cooldown > 0) return;

    const interval = Math.max(3.6, 7.2 - (lv - 1) * 1.4);
    // Prefer Mega-Landmarks or highest-HP intact building within 640px, or Boss!
    let bestTarget = null;
    let bestVal = -1e9;
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const dp = dist(p.x, p.y, t.cx, t.cy);
      if (dp > 680) continue;
      const val = t.hardnessTier * 100 + (t.kind === 'mega_landmark' ? 350 : 0) - dp * 0.35;
      if (val > bestVal) { bestVal = val; bestTarget = t; }
    }

    const boss = (engine.enemies || []).find((e) => e.hp > 0 && (e.isBoss || e.isElite) && dist(p.x, p.y, e.x, e.y) <= 580);
    if (!bestTarget && !boss) {
      this.orbitalStrike.cooldown = 1.0;
      return;
    }

    this.orbitalStrike.cooldown = interval;
    const tx = bestTarget ? bestTarget.cx : boss.x;
    const ty = bestTarget ? bestTarget.cy : boss.y;
    const bp = engine.scene?.activeBlueprint;
    this.orbitalStrike.x = tx;
    this.orbitalStrike.y = ty;
    this.orbitalStrike.elevM = bp ? (getElevationPxAt(bp, tx, ty) / PX_PER_UNIT) : 0;
    this.orbitalStrike.maxTimer = 0.68;
    this.orbitalStrike.timer = 0.68;
    this.orbitalStrike.scale = 1.0 + lv * 0.22;

    engine.audio?.playOrbitalLaser?.();
    engine.shake?.add?.(0.68);
    engine.effects?.push({
      kind: 'shockwave', x: tx, y: ty, zPx: 18, radius: 190, color: '#FACC15', life: 0.45, maxLife: 0.45,
    });

    const trueOrbitalDmg = (280 + lv * 240);
    if (bestTarget) {
      engine.floatTexts?.push({
        x: tx, y: ty - 74, text: '【天基龙王炮 · 轨道蒸发!!】', color: '#FDE047', scale: 1.36, life: 1.15, maxLife: 1.15,
      });
      this._applyStructuralDamage(bestTarget, trueOrbitalDmg, tx, ty, {
        source: 'orbital_laser',
        ignoreHardness: true,
        preferSpecialBelt: true,
        isFinisher: true,
      });
    }
    if (boss || engine.enemies?.length) {
      for (const e of engine.enemies || []) {
        if (e.hp <= 0) continue;
        if (dist(tx, ty, e.x, e.y) <= 175 + (e.radius || 16)) {
          engine._damageEnemy?.(e, Math.round((140 + lv * 85) * (p.atkMult || 1)), {
            isCrit: true, knockForce: 380, fromX: tx, fromY: ty, word: '天基轰杀!!', poiseDmg: 110,
          });
        }
      }
    }
  }

  /**
   * Blueprint 6 (`chaebol_overbuild`): Crater Nitro Boost (+32% speed when stepping/riding over any flattened ruin!).
   */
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
      if (p.x >= t.minX - 10 && p.x <= t.maxX + 10 && p.y >= t.minY - 10 && p.y <= t.maxY + 10) {
        const wasCold = this.craterNitroTimer <= 0.1;
        this.craterNitroTimer = 2.6;
        if (wasCold) {
          this.engine.floatTexts?.push({
            x: p.x, y: p.y - 36, text: '废墟氮气加速 +32%!', color: '#38BDF8', scale: 1.05, life: 0.7, maxLife: 0.7,
          });
        }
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
    if (this._pickupStreakTimer > 0) {
      this._pickupStreakTimer -= dt;
      if (this._pickupStreakTimer <= 0) this._pickupStreak = 0;
    }
    if (this.recentFocusTimer > 0) {
      this.recentFocusTimer -= dt;
      if (this.recentFocusTimer <= 0) this.recentFocusedTarget = null;
    }

    // Step Riot Countdown & Time-Extension Frenzy
    if (this.blitz.cooldown > 0) this.blitz.cooldown = Math.max(0, this.blitz.cooldown - dt);
    if (this.blitz.active) {
      this.blitz.timer -= dt;
      if (this.blitz.timer <= 0) {
        this._finishRiotBlitzCashout();
      }
    }

    // Rolling 3-second Gold Bullion / sec meter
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

    // Step Building Collapse Animations (including Domino Sideways Tilt!) & Jenga Gravity Floor Drops
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.hitFlashTimer > 0) t.hitFlashTimer = Math.max(0, t.hitFlashTimer - dt);

      if (t.kind === 'building') {
        if (t.isCollapsed && t.collapseAnim > 0 && t.collapseAnim < 1) {
          t.collapseAnim = Math.min(1, t.collapseAnim + dt * 2.8);
          const e = t.entry;
          if (e) {
            const dropY = -t.collapseAnim * 3.4;
            if (e.upperCutaway) {
              e.upperCutaway.position.y = dropY * 1.18;
              e.upperCutaway.rotation.z = (t.collapseTiltZ || 0) * t.collapseAnim;
              e.upperCutaway.rotation.x = (t.collapseTiltX || 0) * t.collapseAnim;
              if (t.collapseAnim >= 1) e.upperCutaway.visible = false;
            }
            if (e.southFrontWall) {
              e.southFrontWall.position.y = dropY;
              if (t.collapseAnim >= 1) e.southFrontWall.visible = false;
            }
            if (e.lowerBase) {
              e.lowerBase.position.y = dropY * 0.85;
              if (t.collapseAnim >= 1) e.lowerBase.visible = false;
            }
            if (e.interiorDetailGroup && t.collapseAnim >= 0.35) {
              e.interiorDetailGroup.visible = false;
            }
          }
        }
      } else if (t.kind === 'mega_landmark') {
        const rec = t.record;
        if (t.hitShakeTimer > 0 && rec?.rootGroup) {
          t.hitShakeTimer = Math.max(0, t.hitShakeTimer - dt);
          const amp = (t.hitShakeTimer / 0.24) * 0.11;
          rec.rootGroup.position.x = (rec.worldX / PX_PER_UNIT) + Math.sin(now * 62 + i) * amp;
          rec.rootGroup.position.z = (rec.worldY / PX_PER_UNIT) + Math.cos(now * 51 + i) * amp * 0.7;
        } else if (rec?.rootGroup) {
          rec.rootGroup.position.x = rec.worldX / PX_PER_UNIT;
          rec.rootGroup.position.z = rec.worldY / PX_PER_UNIT;
        }

        if (!t.isCollapsed) {
          let slammed = false;
          for (const s of t.sliceStates) {
            if (s.destroyed || !s.holder) continue;
            if (s.currentYM > s.targetYM + 0.002) {
              s.dropVy -= 26.0 * dt;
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
              s.dropVy -= 26.0 * dt;
              s.currentYM = Math.max(s.targetYM, s.currentYM + s.dropVy * dt);
              s.holder.position.y = s.currentYM;
            }
          }
          if (rec?.crownHolder && (t.crownCurrentYM > t.crownTargetYM + 0.002 || t.crownDropVy > 0)) {
            t.crownDropVy -= 26.0 * dt;
            t.crownCurrentYM += t.crownDropVy * dt;
            if (t.crownCurrentYM <= t.crownTargetYM) {
              t.crownCurrentYM = t.crownTargetYM;
              t.crownDropVy = Math.abs(t.crownDropVy) > 3.2 ? Math.abs(t.crownDropVy) * 0.16 : 0;
            }
            rec.crownHolder.position.y = t.crownCurrentYM;
          }
          if (slammed) {
            this.engine.shake?.add?.(0.32);
            this.engine.audio?.playBuildingHit?.(t.hardnessTier, true);
          }
        }
      }

      if (t.isCollapsed && t.rebuildTimer > 0) {
        t.rebuildTimer -= dt;
        if (t.rebuildTimer <= 0) {
          const p = this.engine.player;
          const playerInside = p && pointToAabbDist(p.x, p.y, t.minX - 18, t.maxX + 18, t.minY - 18, t.maxY + 18) < 12;
          if (playerInside) {
            t.rebuildTimer = 2.5;
          } else {
            this._restoreTarget(t);
          }
        }
      }
    }

    // Step Complete 3D Demolition Armada!
    this._stepDemolitionDrones(dt);
    this._stepGoldenExcavators(dt);
    this._stepWreckingBalls(dt);
    this._stepOrbitalDragonCannon(dt);

    // Sync Single-DrawCall 3D Rubble + Gold Bullion Magnet Storm + Drones + Excavators + Wrecking Balls + Orbital Laser!
    const vfx = this._ensureVfx3D();
    if (vfx) {
      const inPocket = Boolean(this.engine.hd2d?.builder?.multiFloorInterior?.isActive?.());
      vfx.group.visible = !inPocket;
      vfx.updateAndSync({
        dt,
        elapsed: now,
        player: this.engine.player,
        magnetRadiusPx: this.magnetRadiusPx,
        drones: this.drones,
        excavators: this.excavators,
        wreckingBalls: this.wreckingBalls,
        orbitalStrike: this.orbitalStrike,
        onCollectGold: (val, gx, gy) => this.addGoldBullion(val, gx, gy),
      });
    }
  }

  // ==================== HUD & 2D OVERLAYS ====================

  getHudState() {
    const tierMeta = HARDNESS_TIER_META[this.demolitionTier] || HARDNESS_TIER_META[1];
    const damagedCount = this.targets.filter((t) => t.isCollapsed || t.hp < t.maxHp).length;
    const blueprints = this.getBlueprintSnapshots();
    const canAffordAnyBlueprint = blueprints.some((b) => b.canAfford);

    return {
      goldBullion: this.state.goldBullion,
      lifetimeGold: this.state.lifetimeGold,
      incomePerSec: this.incomePerSec,
      totalDemolished: this.state.totalDemolished,
      sessionCollapsedCount: this.sessionCollapsedCount,
      cityPrestigeLevel: this.state.cityPrestigeLevel,
      permits: this.state.permits || 0,
      canAffordAnyBlueprint,
      valuationMultText: `${(1 + this.state.cityPrestigeLevel * 0.5).toFixed(1)}x`,
      demolitionTier: this.demolitionTier,
      tierTag: tierMeta.tag,
      tierName: tierMeta.name,
      tierColor: tierMeta.color,
      canRebuild: damagedCount > 0,
      prestigeReady: this.sessionCollapsedCount >= 5,
      craterNitroActive: this.craterNitroTimer > 0,
      blitz: this.blitz.active ? {
        timer: Math.max(0, this.blitz.timer),
        pct: clamp((this.blitz.timer / Math.max(1, this.blitz.maxTimer)) * 100, 0, 100),
        heatMult: this.blitz.heatMult,
        roundGold: Math.round(this.blitz.roundGold),
        roundCollapsed: this.blitz.roundCollapsed,
      } : null,
      upgrades: this.getUpgradeSnapshots(),
      blueprints,
    };
  }

  getVisibleBuildingOverlays(maxItems = 5) {
    const p = this.engine?.player;
    if (!p || this.engine?.hd2d?.builder?.multiFloorInterior?.isActive?.()) return [];
    const items = [];

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const edgeD = pointToAabbDist(p.x, p.y, t.minX, t.maxX, t.minY, t.maxY);
      const isDamaged = t.hp < t.maxHp;
      const isRecent = this.recentFocusedTarget === t && this.recentFocusTimer > 0;
      if (!isDamaged && !isRecent && edgeD > 96) continue;
      if (edgeD > 560 && !isRecent) continue;

      const meta = HARDNESS_TIER_META[t.hardnessTier] || HARDNESS_TIER_META[1];
      let slicePips = null;
      if (t.kind === 'mega_landmark') {
        slicePips = [
          { intact: !t.podiumState.destroyed, isVault: false, isShield: false },
          ...t.sliceStates.map((s) => ({
            intact: !s.destroyed,
            isVault: s.kind === 'gold_vault_belt',
            isShield: s.kind === 'shield_core_belt',
          })),
        ];
      }

      items.push({
        uid: t.uid,
        kind: t.kind,
        title: t.title,
        x: t.cx,
        y: t.cy,
        zPx: t.kind === 'mega_landmark' ? 148 : 108,
        hp: t.hp,
        maxHp: t.maxHp,
        tier: t.hardnessTier,
        tierTag: meta.tag,
        tierColor: meta.color,
        canCrush: this.demolitionTier >= t.hardnessTier,
        slicePips,
        sortDist: isRecent ? -1 : edgeD,
      });
    }

    items.sort((a, b) => a.sortDist - b.sortDist);
    return items.slice(0, maxItems);
  }
}
