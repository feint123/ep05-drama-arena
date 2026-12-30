/**
 * BuildingDestructionSystem — 【云海天穹 · 黄金环岛】全体素世界极限拆迁引擎（建筑 + 摩天巨塔 + 10层地下管网金脉地形 + 全岛设施 100% 可破坏）
 *
 * 八大极致拆迁机制整合：
 * 1. 放射状由外向内硬度递增 + 后期财阀装甲加固防秒拆：
 *    - 外环海岸街铺圈 (Ring 1, T1, 2F) -> 星光三环商业圈 (Ring 2, T2, 3F) -> 黄金二环金融圈 (Ring 3, T3, 4F)
 *    - 核心内环护卫塔群 (Ring 4, T4-T5, 8~15F) -> 岛心终极圣殿【云海天穹 · 万层通天金库巨塔】(Center, T6, 10,000F!)
 * 2. 全帧 3.48cm 微体素建筑切削 + 6-邻域连通性悬空坍塌 + 1F 室内微体素家具同步粉碎 (`VoxelBuildingFracture3D`)；
 * 3. 摩天巨塔与 10,000 层通天巨塔实时立面体素剥落 (`carveVoxelSkyscraperSlice`，外露橙色工字钢承重柱与 24K 金库芯) + 整层微体素塔身剪切飞坠砸坑！
 * 4. 10 层地质全可破坏体素地面 (`VoxelWorldTerrain3D`)：
 *    - 挥击、重击、载具冲刺犁地、流星破拆球、液压挖掘机、高爆榴弹、倒楼砸地与天基激光均可在沥青大道、花岗岩步道、广场、公园与 360° 黄金沙滩炸出真实多层 3D 弹坑；
 *    - 挖穿地下【高压市政燃气管网 (`MAT_GAS_PIPE`)】触发连环地下燃气喷泉大殉爆；
 *    - 挖穿地下【24K 原生黄金矿脉 (`MAT_GOLD_VEIN`)】直接从地底喷涌 3D 999.9 足金砖喷泉；
 *    - 轰穿至 `-0.63m` 深层暴露出波光粼粼的地下水层 (`MAT_WATER_TABLE`) 与玄武岩岩浆裂隙！
 * 5. 全岛 480+ 体素行道树、椰林、路灯、高压消防栓、小吃排档、海堤护栏与南岸木栈桥 100% 可破坏（倒树砸扁守卫、消防栓 4.8m 碧蓝高压水柱、路灯漏电麻痹）！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { clamp, dist } from './PhysicsCollision.0f992049.js';
import {
  getActiveProceduralLandmarks,
  reconstructYunhaiProceduralLandmarksForPrestige,
  advanceTenThousandSpireWindowVisual,
} from '../render3d/world/ProceduralLandmarkAssembler3D.d2a828f3.js';
import {
  mountVoxelSkyscraperModule,
  carveVoxelSkyscraperSlice,
} from '../render3d/world/VoxelSkyscraperModules3D.b38d0dc2.js';
import { getActiveVoxelTerrain } from '../render3d/world/VoxelWorldTerrain3D.e9076a85.js';
import { getActiveVoxelProps } from '../render3d/world/VoxelWorldProps3D.5aafc494.js';
import { VoxelRubbleLoot3D } from '../render3d/world/VoxelRubbleLoot3D.6d591fd7.js';
import { triggerPixelExplosion } from './ExplosionAndRangedSystem.05e39c29.js';
import { getElevationPxAt } from '../render3d/MountainPeaks3D.7e94e009.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_COASTAL_PROMENADE,
  R_RING_ROAD_OUTER,
  R_RING_ROAD_MID,
  R_RING_ROAD_INNER,
  toIslandPolar,
  sampleCircularIslandCoastAt,
} from '../data/circularIslandGeography.b73d6b15.js';

const PX_PER_UNIT = 32;
const STORAGE_KEY = 'ep05_incremental_yunhai_v3';
const LEGACY_STORAGE_KEY_V2 = 'ep05_incremental_yunhai_v2';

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
    maxLevel: Infinity,
    accent: '#FACC15',
    costAt: (lv) => Math.round(18 * Math.pow(1.48, lv - 1)),
  },
  {
    id: 'magnet',
    hotkey: '2',
    icon: 'magnet',
    name: '磁暴吸金',
    maxLevel: Infinity,
    accent: '#38BDF8',
    costAt: (lv) => Math.round(22 * Math.pow(1.56, lv - 1)),
  },
  {
    id: 'drones',
    hotkey: '3',
    icon: 'drone',
    name: '重工机群',
    maxLevel: Infinity,
    accent: '#34D399',
    costAt: (lv) => (lv === 0 ? 45 : Math.round(62 * Math.pow(1.58, lv))),
  },
  {
    id: 'valuation',
    hotkey: '4',
    icon: 'goldBar',
    name: '金砖溢价',
    maxLevel: Infinity,
    accent: '#FB7299',
    costAt: (lv) => Math.round(30 * Math.pow(1.49, lv - 1)),
  },
];

export const OVERCLOCK_DEFS = [
  {
    id: 'overclock_power',
    icon: 'hammer',
    name: '破拆超频核心',
    accent: '#FACC15',
    costAt: (lv) => 3 + lv * 2,
    descAt: (lv) => `永久复利提升全武器与机群破拆威力 ×${Math.pow(1.35, lv + 1).toFixed(2)}（当前 ×${Math.pow(1.35, lv).toFixed(2)}，无上限）`,
    effectLabel: (lv) => `永久威力 ×${Math.pow(1.35, lv).toFixed(2)}`,
  },
  {
    id: 'overclock_yield',
    icon: 'goldBar',
    name: '金砖精炼协议',
    accent: '#34D399',
    costAt: (lv) => 3 + lv * 2,
    descAt: (lv) => `永久复利提升全岛金砖产值 ×${Math.pow(1.45, lv + 1).toFixed(2)}（当前 ×${Math.pow(1.45, lv).toFixed(2)}，无上限）`,
    effectLabel: (lv) => `永久产值 ×${Math.pow(1.45, lv).toFixed(2)}`,
  },
  {
    id: 'overclock_spire',
    icon: 'city',
    name: '万层塔破甲弹头',
    accent: '#38BDF8',
    costAt: (lv) => 4 + lv * 3,
    descAt: (lv) => `永久提升对摩天巨塔与万层通天塔的削层伤害 ×${Math.pow(1.40, lv + 1).toFixed(2)}（当前 ×${Math.pow(1.40, lv).toFixed(2)}，无上限）`,
    effectLabel: (lv) => `削塔专伤 ×${Math.pow(1.40, lv).toFixed(2)}`,
  },
];

export function fmtCompactNum(n) {
  const v = Math.max(0, Number(n) || 0);
  if (v >= 1e21) return `${(v / 1e21).toFixed(2)}Sx`;
  if (v >= 1e18) return `${(v / 1e18).toFixed(2)}Qi`;
  if (v >= 1e15) return `${(v / 1e15).toFixed(2)}Qa`;
  if (v >= 1e12) return `${(v / 1e12).toFixed(2)}T`;
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e4) return `${(v / 1e3).toFixed(1)}K`;
  return Math.round(v).toLocaleString();
}

export const BLUEPRINT_BRANCHES = [
  { id: 'weapon', title: '破拆重器', accent: '#38BDF8', subtitle: '标记弱点 · 熔融切柱 · 贯通轨道桩' },
  { id: 'blast', title: '爆破连锁', accent: '#F43F5E', subtitle: '多米诺压楼 · 燃气殉爆 · 遥控 C4' },
  { id: 'armada', title: '重工军团', accent: '#34D399', subtitle: '流星铁球 · 液压挖机 · 高压电弧' },
  { id: 'prestige', title: '终极天基', accent: '#FACC15', subtitle: '金库加盖 · 引力奇点 · 天基轨道炮' },
];

export const BLUEPRINT_DEFS = [
  {
    id: 'weakpoint_mark',
    branch: 'weapon',
    tier: 1,
    requires: null,
    icon: 'weakpoint',
    name: '弱点热感标定',
    maxLevel: 3,
    costs: [1, 2, 3],
    accent: '#38BDF8',
    descAt: (lv) => `主动攻击在建筑上标定 4s 承重弱点，无人机/挖掘机/破拆球对其造成 ${(2.0 + Math.max(1, lv) * 0.5).toFixed(1)}x 暴击破拆`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `协同暴击 ${(2.0 + lv * 0.5).toFixed(1)}x`),
  },
  {
    id: 'plasma_cutter',
    branch: 'weapon',
    tier: 2,
    requires: 'weakpoint_mark',
    icon: 'plasmaCutter',
    name: '热能等离子切柱',
    maxLevel: 3,
    costs: [2, 3, 5],
    accent: '#FB923C',
    descAt: (lv) => `每 ${(4.6 - Math.min(2, lv) * 0.7).toFixed(1)}s 喷射热能切柱穿透锁定建筑底部，附加 5s【高温熔融】(+45% 爆炸与连锁伤害)`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `熔融切柱 ${(4.6 - (lv - 1) * 0.7).toFixed(1)}s`),
  },
  {
    id: 'rail_driver',
    branch: 'weapon',
    tier: 3,
    requires: 'plasma_cutter',
    icon: 'railDriver',
    name: '电磁贯通轨道桩',
    maxLevel: 3,
    costs: [3, 5, 7],
    accent: '#7DD3FC',
    descAt: (lv) => `每 ${(5.4 - Math.min(2, lv) * 0.8).toFixed(1)}s 沿朝向轰出 420px 超高速电磁桩，无视硬度直线贯穿多栋大楼与守卫`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `贯通冷却 ${(5.4 - (lv - 1) * 0.8).toFixed(1)}s`),
  },
  {
    id: 'domino_collapse',
    branch: 'blast',
    tier: 1,
    requires: null,
    icon: 'domino',
    name: '多米诺侧倾压楼',
    maxLevel: 3,
    costs: [1, 2, 4],
    accent: '#F59E0B',
    descAt: (lv) => `大楼物理倾倒时砸向邻近建筑，传递 ${lv === 0 ? 55 : Math.min(98, 55 + (lv - 1) * 20)}% 连锁崩塌伤害`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `连锁传导 ${55 + (lv - 1) * 20}%`),
  },
  {
    id: 'gas_cross_chain',
    branch: 'blast',
    tier: 2,
    requires: 'domino_collapse',
    icon: 'flameCross',
    name: '燃气十字大殉爆',
    maxLevel: 3,
    costs: [1, 2, 4],
    accent: '#F43F5E',
    descAt: (lv) => `推平建筑或炸穿地面燃气管网时，十字四向喷发 ${210 + lv * 45}px 破地高爆火柱`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `十字殉爆 ${210 + (lv - 1) * 45}px`),
  },
  {
    id: 'remote_c4',
    branch: 'blast',
    tier: 3,
    requires: 'gas_cross_chain',
    icon: 'remoteC4',
    name: '遥控定时 C4 爆破',
    maxLevel: 3,
    costs: [2, 4, 6],
    accent: '#FB7185',
    descAt: (lv) => `攻击自动贴附遥控 C4（上限 ${2 + Math.min(3, lv + 1)} 枚），终结重击或每 4.5s 同步引爆，对【高温熔融】目标双倍殉爆`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `${2 + lv}枚联爆 · 熔融×2`),
  },
  {
    id: 'wrecking_ball',
    branch: 'armada',
    tier: 1,
    requires: null,
    icon: 'wreckingBall',
    name: '锁链流星破拆球',
    maxLevel: 3,
    costs: [1, 2, 3],
    accent: '#38BDF8',
    descAt: (lv) => `移动或驾车时环绕 ${lv >= 1 ? 2 : 1} 颗 3D 微体素尖刺大铁球，单指走位即可自动撞碎大楼、犁地与轰飞敌人`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `${lv >= 2 ? '双星巨球' : '单星铁球'} Lv.${lv}`),
  },
  {
    id: 'excavator_corps',
    branch: 'armada',
    tier: 2,
    requires: 'wrecking_ball',
    icon: 'excavator',
    name: '黄金液压挖掘机',
    maxLevel: 4,
    costs: [1, 2, 3, 5],
    accent: '#34D399',
    descAt: (lv) => `部署 ${Math.min(4, lv + 1)} 台 3D 微体素履带式黄金液压挖掘机，自动推进破地重锤拆楼`,
    effectLabel: (lv) => (lv === 0 ? '未部署' : `${lv}台 3D 挖掘机`),
  },
  {
    id: 'chain_arc',
    branch: 'armada',
    tier: 3,
    requires: 'excavator_corps',
    icon: 'chainArc',
    name: '高压电弧连锁',
    maxLevel: 3,
    costs: [2, 4, 6],
    accent: '#2DD4BF',
    descAt: (lv) => `重击/破拆球/挖掘机命中时释放高压电弧，向周围 ${2 + Math.max(1, lv)} 栋建筑弹射传递 ${42 + Math.max(1, lv) * 12}% 破拆伤害`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `弹射 ${2 + lv} 目标`),
  },
  {
    id: 'chaebol_overbuild',
    branch: 'prestige',
    tier: 1,
    requires: null,
    icon: 'city',
    name: '违建金库加盖令',
    maxLevel: 4,
    costs: [1, 2, 3, 4],
    accent: '#C084FC',
    descAt: (lv) => `内环巨塔违建加盖 +${lv + 1} 层金库层，且踩过废墟或弹坑获 +35% 氮气狂飙移速`,
    effectLabel: (lv) => (lv === 0 ? '未签发' : `+${lv}层金库 · 氮气加速`),
  },
  {
    id: 'singularity_vortex',
    branch: 'prestige',
    tier: 2,
    requires: 'chaebol_overbuild',
    icon: 'singularity',
    name: '引力奇点吸金漩涡',
    maxLevel: 3,
    costs: [2, 3, 5],
    accent: '#E879F9',
    descAt: (lv) => `每 ${(7.0 - Math.min(2, lv) * 1.1).toFixed(1)}s 生成坍缩奇点，强力聚怪拆楼并瞬间扫荡大范围散落金砖`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `奇点冷却 ${(7.0 - (lv - 1) * 1.1).toFixed(1)}s`),
  },
  {
    id: 'orbital_dragon_cannon',
    branch: 'prestige',
    tier: 3,
    requires: 'singularity_vortex',
    icon: 'orbitalLaser',
    name: '天基龙王轨道炮',
    maxLevel: 3,
    costs: [2, 3, 5],
    accent: '#FACC15',
    descAt: (lv) => `每 ${(6.8 - lv * 1.2).toFixed(1)}s 自动锁定摩天巨塔降下 34m 天基激光柱（无视硬度连削多层并贯通地下岩层!）`,
    effectLabel: (lv) => (lv === 0 ? '未激活' : `冷却 ${(6.8 - (lv - 1) * 1.2).toFixed(1)}s`),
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
    this._groundPlowCd = 0;
    this._wreckGroundCd = 0;
    this._goldVeinToastCd = 0;
    this._gasPipeToastCd = 0;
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
    this.commandActiveTimer = 0;
    this.armadaStandby = false;
    this.drones = [];
    this.excavators = [];
    this.wreckingBalls = [];
    this.orbitalStrike = { timer: 0, maxTimer: 0.68, cooldown: 3.0, x: 0, y: 0, elevM: 0, scale: 1.0 };

    // Phase B: New active/automated demolition tool timers & floatText aggregation
    this._plasmaCutterCd = 2.0;
    this._railDriverCd = 2.6;
    this._singularityCd = 3.5;
    this._c4Charges = [];
    this._c4AutoDetonateTimer = 4.5;
    this._goldFloatBucket = null;

    this.vfx3D = this.engine?.hd2d?.vfxGroup
      ? new VoxelRubbleLoot3D(this.engine.hd2d.vfxGroup)
      : null;
  }

  get buildings() {
    return this.targets;
  }

  attachSdk(sdk) {
    this.sdk = sdk || null;
  }

  _createBountyForTier(tier = 1) {
    const t = Math.max(1, Math.floor(tier));
    const cycle = (t - 1) % 4;
    if (cycle === 0) {
      const target = 2 + Math.min(18, Math.floor(t * 1.4));
      return {
        tier: t,
        kind: 'demolish',
        label: `夷平 ${target} 栋建筑`,
        progress: 0,
        target,
        permitReward: 1 + Math.floor(t / 4),
        goldMult: 120 * Math.pow(1.42, t - 1),
      };
    }
    if (cycle === 1) {
      const target = Math.round(180 * Math.pow(1.65, t - 1));
      return {
        tier: t,
        kind: 'gold',
        label: `收割 ${fmtCompactNum(target)} 金砖`,
        progress: 0,
        target,
        permitReward: 1 + Math.floor(t / 3),
        goldMult: 150 * Math.pow(1.42, t - 1),
      };
    }
    if (cycle === 2) {
      const target = 4 + Math.min(40, t * 2);
      return {
        tier: t,
        kind: 'chain',
        label: `触发 ${target} 次蓝图/连锁破拆`,
        progress: 0,
        target,
        permitReward: 2 + Math.floor(t / 4),
        goldMult: 165 * Math.pow(1.42, t - 1),
      };
    }
    const target = Math.max(3, Math.min(80, Math.floor(t * 2.5)));
    return {
      tier: t,
      kind: 'spire',
      label: `削减万层塔 ${target} 层`,
      progress: 0,
      target,
      permitReward: 2 + Math.floor(t / 3),
      goldMult: 220 * Math.pow(1.45, t - 1),
    };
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
      bounty: this._createBountyForTier(1),
      upgrades: {
        power: 1,
        magnet: 1,
        drones: 0,
        valuation: 1,
      },
      blueprints: {
        weakpoint_mark: 0,
        plasma_cutter: 0,
        rail_driver: 0,
        domino_collapse: 0,
        gas_cross_chain: 0,
        remote_c4: 0,
        wrecking_ball: 0,
        excavator_corps: 0,
        chain_arc: 0,
        chaebol_overbuild: 0,
        singularity_vortex: 0,
        orbital_dragon_cannon: 0,
      },
      overclocks: {
        overclock_power: 0,
        overclock_yield: 0,
        overclock_spire: 0,
      },
    };
  }

  _starterUpgradesForPrestige(pLv = 0) {
    return {
      power: pLv >= 1 ? 2 : 1,
      magnet: pLv >= 1 ? 2 : 1,
      drones: 0,
      valuation: pLv >= 2 ? 2 : 1,
    };
  }

  _loadState() {
    const fallback = this._defaultState();
    try {
      if (typeof localStorage === 'undefined') return fallback;
      let raw = localStorage.getItem(STORAGE_KEY);
      let migratedFromV2 = false;
      if (!raw) {
        raw = localStorage.getItem(LEGACY_STORAGE_KEY_V2);
        if (!raw) return fallback;
        migratedFromV2 = true;
      }
      const parsed = JSON.parse(raw);
      const pLv = Math.max(0, Math.floor(Number(parsed.cityPrestigeLevel) || 0));
      const parsedBounty = parsed.bounty && parsed.bounty.target > 0
        ? {
            tier: Math.max(1, Math.floor(Number(parsed.bounty.tier) || 1)),
            kind: parsed.bounty.kind || 'demolish',
            label: parsed.bounty.label || '夷平 3 栋建筑',
            progress: Math.max(0, Math.floor(Number(parsed.bounty.progress) || 0)),
            target: Math.max(1, Math.floor(Number(parsed.bounty.target) || 3)),
            permitReward: Math.max(1, Math.floor(Number(parsed.bounty.permitReward) || 1)),
            goldMult: Math.max(60, Number(parsed.bounty.goldMult) || 120),
          }
        : this._createBountyForTier(1);
      const starterUpg = this._starterUpgradesForPrestige(pLv);
      const loaded = {
        goldBullion: migratedFromV2 ? 0 : Math.max(0, Math.floor(Number(parsed.goldBullion) || 0)),
        lifetimeGold: Math.max(0, Math.floor(Number(parsed.lifetimeGold) || 0)),
        totalDemolished: Math.max(0, Math.floor(Number(parsed.totalDemolished) || 0)),
        spireFloorsCleared: Math.max(0, Math.floor(Number(parsed.spireFloorsCleared) || 0)),
        cityPrestigeLevel: pLv,
        permits: parsed.permits !== undefined ? Math.max(0, Math.floor(Number(parsed.permits) || 0)) : 2,
        totalPermitsEarned: parsed.totalPermitsEarned !== undefined ? Math.max(2, Math.floor(Number(parsed.totalPermitsEarned) || 2)) : 2,
        bestBlitzGold: Math.max(0, Math.floor(Number(parsed.bestBlitzGold) || 0)),
        bestHype: Math.max(0, Math.floor(Number(parsed.bestHype) || 0)),
        bounty: parsedBounty,
        upgrades: migratedFromV2
          ? starterUpg
          : {
              power: Math.max(1, Math.floor(Number(parsed.upgrades?.power) || 1)),
              magnet: Math.max(1, Math.floor(Number(parsed.upgrades?.magnet) || 1)),
              drones: Math.max(0, Math.floor(Number(parsed.upgrades?.drones) || 0)),
              valuation: Math.max(1, Math.floor(Number(parsed.upgrades?.valuation) || 1)),
            },
        blueprints: {
          weakpoint_mark: clamp(Math.floor(Number(parsed.blueprints?.weakpoint_mark) || 0), 0, 3),
          plasma_cutter: clamp(Math.floor(Number(parsed.blueprints?.plasma_cutter) || 0), 0, 3),
          rail_driver: clamp(Math.floor(Number(parsed.blueprints?.rail_driver) || 0), 0, 3),
          domino_collapse: clamp(Math.floor(Number(parsed.blueprints?.domino_collapse) || 0), 0, 3),
          gas_cross_chain: clamp(Math.floor(Number(parsed.blueprints?.gas_cross_chain) || 0), 0, 3),
          remote_c4: clamp(Math.floor(Number(parsed.blueprints?.remote_c4) || 0), 0, 3),
          wrecking_ball: clamp(Math.floor(Number(parsed.blueprints?.wrecking_ball) || 0), 0, 3),
          excavator_corps: clamp(Math.floor(Number(parsed.blueprints?.excavator_corps) || 0), 0, 4),
          chain_arc: clamp(Math.floor(Number(parsed.blueprints?.chain_arc) || 0), 0, 3),
          chaebol_overbuild: clamp(Math.floor(Number(parsed.blueprints?.chaebol_overbuild) || 0), 0, 4),
          singularity_vortex: clamp(Math.floor(Number(parsed.blueprints?.singularity_vortex) || 0), 0, 3),
          orbital_dragon_cannon: clamp(Math.floor(Number(parsed.blueprints?.orbital_dragon_cannon) || 0), 0, 3),
        },
        overclocks: {
          overclock_power: Math.max(0, Math.floor(Number(parsed.overclocks?.overclock_power) || 0)),
          overclock_yield: Math.max(0, Math.floor(Number(parsed.overclocks?.overclock_yield) || 0)),
          overclock_spire: Math.max(0, Math.floor(Number(parsed.overclocks?.overclock_spire) || 0)),
        },
      };
      if (migratedFromV2) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(loaded));
      }
      return loaded;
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
    if (lv >= 18) return 6;
    if (lv >= 13) return 5;
    if (lv >= 9) return 4;
    if (lv >= 5) return 3;
    if (lv >= 2) return 2;
    return 1;
  }

  get overclockPowerMult() {
    return Math.pow(1.35, this.state.overclocks?.overclock_power || 0);
  }

  get overclockYieldMult() {
    return Math.pow(1.45, this.state.overclocks?.overclock_yield || 0);
  }

  get overclockSpireMult() {
    return Math.pow(1.40, this.state.overclocks?.overclock_spire || 0);
  }

  get isArmadaActive() {
    return !this.armadaStandby && this.commandActiveTimer > 0;
  }

  markPlayerActive(duration = 6.5) {
    this.commandActiveTimer = Math.max(this.commandActiveTimer || 0, duration);
  }

  toggleArmadaStandby() {
    this.armadaStandby = !this.armadaStandby;
    const engine = this.engine;
    const p = engine?.player;
    if (p && engine) {
      engine.floatTexts?.push({
        x: p.x,
        y: p.y - 52,
        text: this.armadaStandby ? '重工机群：护航待命（不再自动拆楼）' : '重工机群：协同作战（移动/攻击时自动开拆）',
        color: this.armadaStandby ? '#94A3B8' : '#34D399',
        scale: 1.15,
        life: 1.15,
        maxLife: 1.15,
      });
    }
    engine?._emitHud?.();
    return this.armadaStandby;
  }

  get structDmgMult() {
    const lv = this.state.upgrades.power || 1;
    const prestigePow = Math.pow(1.88, this.state.cityPrestigeLevel || 0);
    return (1 + (lv - 1) * 0.30) * Math.pow(1.132, lv - 1) * prestigePow * this.overclockPowerMult;
  }

  get combatAtkBonusMult() {
    const lv = this.state.upgrades.power || 1;
    const bpTotal = this.totalBlueprintLevels;
    return (1 + (lv - 1) * 0.14) * (1 + bpTotal * 0.06);
  }

  _computeTargetStructuralProfile(tier, sizeScale = 1.0, isSpire10K = false) {
    const prestige = this.state.cityPrestigeLevel || 0;
    const overbuild = this.overbuildLevel || 0;
    const prestigeHpMult = Math.pow(1.92, prestige) * (1 + overbuild * 0.16);

    if (isSpire10K) {
      const floorBaseHp = Math.round(4500 * prestigeHpMult);
      return { maxHp: floorBaseHp, baseGold: 480, reinforceGrade: prestige };
    }

    const BASE_HP = { 1: 140, 2: 560, 3: 2300, 4: 2900, 5: 6200, 6: 4500 };
    const BASE_GOLD = { 1: 18, 2: 52, 3: 145, 4: 190, 5: 380, 6: 480 };
    const TIER_REF_MULT = { 1: 1.0, 2: 2.6, 3: 7.5, 4: 22.0, 5: 56.0, 6: 135.0 };

    const refMult = TIER_REF_MULT[tier] || 1.0;
    const excess = this.structDmgMult / refMult;
    let reinforceHpMult = 1.0;
    let reinforceGoldMult = 1.0;
    let reinforceGrade = 0;
    if (excess > 2.5) {
      reinforceHpMult = 1.0 + Math.pow(excess - 2.5, 0.85) * 0.52;
      reinforceGoldMult = 1.0 + Math.pow(excess - 2.5, 0.89) * 0.68;
      reinforceGrade = Math.min(9, Math.max(1, Math.floor(Math.log2(reinforceHpMult + 0.5))));
    }

    const maxHp = Math.max(95, Math.round((BASE_HP[tier] || 140) * sizeScale * prestigeHpMult * reinforceHpMult));
    const baseGold = Math.max(14, Math.round((BASE_GOLD[tier] || 18) * reinforceGoldMult));
    return { maxHp, baseGold, reinforceGrade };
  }

  _refreshUntouchedBuildingReinforcement() {
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed || t.hp < t.maxHp) continue;
      if (t.kind === 'building') {
        const sizeScale = t.sizeScale || 1.0;
        const prof = this._computeTargetStructuralProfile(t.hardnessTier, sizeScale, false);
        if (prof.maxHp > t.maxHp) {
          t.maxHp = prof.maxHp;
          t.hp = prof.maxHp;
          t.baseGold = prof.baseGold;
          t.reinforceGrade = prof.reinforceGrade;
        }
      } else if (t.kind === 'mega_landmark' && !t.isCentralTenThousandSpire) {
        const prof = this._computeTargetStructuralProfile(t.hardnessTier, 1.0, false);
        if (prof.maxHp > (t.sliceBaseHp || 0)) {
          t.sliceBaseHp = prof.maxHp;
          t.baseGold = prof.baseGold;
          t.podiumState.maxHp = Math.round(prof.maxHp * 1.45);
          t.podiumState.hp = t.podiumState.maxHp;
          for (const sl of t.sliceStates) {
            if (!sl.destroyed) {
              sl.maxHp = Math.round(prof.maxHp * (sl.hpMultiplier || 1.0));
              sl.hp = sl.maxHp;
            }
          }
          t.maxHp = t.podiumState.maxHp + t.sliceStates.reduce((acc, sl) => acc + sl.maxHp, 0);
          t.hp = t.maxHp;
        }
      }
    }
  }

  get ramUnlocked() {
    return true;
  }

  get magnetRadiusPx() {
    const lv = this.state.upgrades.magnet || 1;
    return Math.min(1650, Math.round(215 + (lv - 1) * 68));
  }

  get blastSplashMult() {
    const lv = this.state.upgrades.magnet || 1;
    return 1 + Math.min(2.6, (lv - 1) * 0.14);
  }

  get droneCount() {
    return Math.min(6, this.state.upgrades.drones || 0);
  }

  get droneOverclockMult() {
    const lv = this.state.upgrades.drones || 0;
    return lv <= 6 ? 1.0 : (1 + (lv - 6) * 0.22) * Math.pow(1.11, lv - 6);
  }

  get excavatorBlueprintLevel() {
    return clamp(this.state.blueprints?.excavator_corps || 0, 0, 4);
  }

  get excavatorCount() {
    const bpLv = this.excavatorBlueprintLevel;
    if (bpLv <= 0) return 0;
    return (this.state.upgrades.drones || 0) >= 4 ? bpLv : 0;
  }

  get wreckingBallBlueprintLevel() {
    return clamp(this.state.blueprints?.wrecking_ball || 0, 0, 3);
  }

  get wreckingBallLevel() {
    const bpLv = this.wreckingBallBlueprintLevel;
    if (bpLv <= 0) return 0;
    return (this.state.upgrades.drones || 0) >= 2 ? bpLv : 0;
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

  get weakpointMarkLevel() {
    return clamp(this.state.blueprints?.weakpoint_mark || 0, 0, 3);
  }

  get plasmaCutterLevel() {
    return clamp(this.state.blueprints?.plasma_cutter || 0, 0, 3);
  }

  get railDriverLevel() {
    return clamp(this.state.blueprints?.rail_driver || 0, 0, 3);
  }

  get remoteC4Level() {
    return clamp(this.state.blueprints?.remote_c4 || 0, 0, 3);
  }

  get chainArcLevel() {
    return clamp(this.state.blueprints?.chain_arc || 0, 0, 3);
  }

  get singularityLevel() {
    return clamp(this.state.blueprints?.singularity_vortex || 0, 0, 3);
  }

  get toolHasteMult() {
    const pLv = this.state.cityPrestigeLevel || 0;
    return pLv >= 3 ? 1.15 : 1.0;
  }

  get totalBlueprintLevels() {
    const bp = this.state.blueprints || {};
    return Object.values(bp).reduce((a, b) => a + (Number(b) || 0), 0);
  }

  get goldValueMult() {
    const lv = this.state.upgrades.valuation || 1;
    const prestigeMult = Math.pow(2.85, this.state.cityPrestigeLevel || 0);
    const blitzMult = this.blitz.active ? this.blitz.heatMult : 1.0;
    return (1 + (lv - 1) * 0.24) * Math.pow(1.165, lv - 1) * prestigeMult * this.overclockYieldMult * blitzMult;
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

  // ==================== WORLD GROUND CRATERING, SUBTERRANEAN GOLD VEINS, GAS PIPES & VOXEL PROP SMASHING ====================

  /**
   * Unified World-Environment Destructor!
   * Carves real 3D multi-strata craters into roads/sidewalks/plazas/parks/beaches AND smashes all voxel props in range!
   */
  carveWorldGroundAndProps(worldXPx, worldYPx, {
    radiusM = 1.15,
    maxDepthLayers = 3,
    scorchRim = false,
    propRadiusPx = 68,
    propDmg = 45,
    fromX = worldXPx,
    fromY = worldYPx,
    fromGasChain = false,
  } = {}) {
    const engine = this.engine;
    const vfx = this._ensureVfx3D();

    // 1. Smash destructible 3D micro-voxel trees, palms, lamps, hydrants, balustrades, stalls & pier segments!
    let smashedProps = 0;
    if (propRadiusPx > 0 && propDmg > 0) {
      smashedProps = getActiveVoxelProps()?.damagePropsInRadius(worldXPx, worldYPx, propRadiusPx, propDmg, {
        fromX,
        fromY,
        engine,
        vfx,
      }) || 0;
    }

    // 2. Carve real 3D multi-strata craters into the voxel ground!
    let carvedVoxels = 0;
    const vt = getActiveVoxelTerrain();
    if (vt && radiusM > 0.15 && maxDepthLayers > 0) {
      const pushX = worldXPx - fromX;
      const pushY = worldYPx - fromY;
      const res = vt.carveGroundCrater(worldXPx, worldYPx, {
        radiusM,
        maxDepthLayers,
        scorchRim,
        voxelFracture: vfx?.voxelFracture || null,
        pushDirX: pushX,
        pushDirY: pushY,
        fromGasChain,
        nowSec: engine?.elapsed || 0,
      });
      carvedVoxels = res.carvedCount || 0;
      if (carvedVoxels > 0) {
        engine?.hd2d?.builder?.interactiveGrass?.clearCraterGrass?.(worldXPx, worldYPx, radiusM, { engine });
      }

      // Subterranean 24K Gold Vein Breach -> Erupt real 3D 999.9 Gold Bullion Fountain straight out of the excavated earth!
      if (res.goldVoxelsHit > 0) {
        this._ensureRiotBlitzStarted();
        const veinGold = Math.max(12, Math.round((8 + res.goldVoxelsHit * 6) * this.goldValueMult));
        if (vfx) {
          vfx.spawnGoldFountain({
            x: worldXPx,
            y: worldYPx,
            zM: 0.45,
            barCount: clamp(4 + res.goldVoxelsHit * 2, 5, 24),
            crateCount: res.goldVoxelsHit >= 5 ? 1 : 0,
            totalValue: veinGold,
            spreadPx: 38,
            fountainBoost: 1.26,
          });
        } else {
          this.addGoldBullion(veinGold, worldXPx, worldYPx, { silent: true });
        }
        if (this._goldVeinToastCd <= 0) {
          this._goldVeinToastCd = 0.65;
          const fmt = veinGold >= 10000 ? `${(veinGold / 1000).toFixed(1)}K` : veinGold.toLocaleString();
          engine?.floatTexts?.push({
            x: worldXPx,
            y: worldYPx - 38,
            text: `掘地挖穿地下金脉!! +${fmt} 金砖!`,
            color: '#FDE047',
            scale: 1.24,
            life: 0.95,
            maxLife: 0.95,
          });
        }
      }

      // Buried Pressurized Municipal Gas Main Rupture Warning!
      if (res.gasVoxelsHit > 0 && !fromGasChain && this._gasPipeToastCd <= 0) {
        this._gasPipeToastCd = 0.85;
        engine?.floatTexts?.push({
          x: worldXPx,
          y: worldYPx - 52,
          text: '挖穿地下燃气管网·高压殉爆!!',
          color: '#FB7185',
          scale: 1.22,
          life: 0.95,
          maxLife: 0.95,
        });
      }
    }

    return { smashedProps, carvedVoxels };
  }

  _handleUndergroundGasPipeGeyserBlast(bx, by) {
    const engine = this.engine;
    if (!engine) return;
    const blastDmg = Math.round((78 + this.demolitionTier * 32) * (engine.player?.atkMult || 1));

    triggerPixelExplosion(engine, {
      x: bx,
      y: by,
      radius: 108,
      damage: 0,
      fromPlayer: true,
      fromEnemy: false,
      coreColor: '#FEF08A',
      fireColor: '#F43F5E',
      smokeColor: '#1E293B',
      label: null,
      chainDepth: 2,
    });
    engine.shake?.add?.(0.36);

    // Blast deeper scorched crater + shatter nearby props + damage nearby buildings & Chaebol guards!
    this.carveWorldGroundAndProps(bx, by, {
      radiusM: 2.05,
      maxDepthLayers: 5,
      scorchRim: true,
      propRadiusPx: 112,
      propDmg: 95,
      fromX: bx,
      fromY: by,
      fromGasChain: true,
    });
    this._applyCollapseCrushToEnemies(bx, by, 114, blastDmg);
    this.applyExplosionDemolition(bx, by, 108, blastDmg * 0.9, { fromChain: true, skipGroundCarve: true });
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

      const { r } = toIslandPolar(cx, cy);
      let tier = spec.forcedHardnessTier || 1;
      if (!spec.forcedHardnessTier) {
        if (r < 1650) tier = 3;
        else if (r < 2200) tier = 2;
        else tier = 1;
      }

      const sizeScale = clamp((w * d) / (210 * 168), 0.85, 1.28);
      const prof = this._computeTargetStructuralProfile(tier, sizeScale, false);
      const maxHp = prof.maxHp;
      const baseGold = prof.baseGold;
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
        sizeScale,
        reinforceGrade: prof.reinforceGrade,
        _voxelHitCount: 0,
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

    // 2. Index 8 Inner Ring-4 Guardian Voxel Skyscrapers + THE 10,000-FLOOR CENTRAL VOXEL CITADEL SPIRE!
    lList.forEach((rec) => {
      const isSpire10K = Boolean(rec.isCentralTenThousandSpire);
      const tier = isSpire10K ? 6 : (rec.hardnessTier || 4);
      const lmProf = this._computeTargetStructuralProfile(tier, 1.0, isSpire10K);
      const sliceBaseHp = lmProf.maxHp;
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
          hpMultiplier: sh.hpMultiplier || 1.0,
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
      const baseGoldPerSlice = lmProf.baseGold;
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
        sliceBaseHp,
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

    if (engine.enemies.length > 24) {
      engine.enemies = engine.enemies.filter((e) => e.hp > 0);
    }

    this._enemySpawnTimer -= dt;
    if (this._enemySpawnTimer > 0) return;
    this._enemySpawnTimer = 2.2;

    const alive = engine.enemies.filter((e) => e.hp > 0);
    if (alive.length >= 11) return;

    const { r: playerR, theta: playerTheta } = toIslandPolar(p.x, p.y);
    const spawnR = clamp(playerR + (Math.random() - 0.5) * 420, 480, R_COASTAL_PROMENADE);
    const spawnTheta = playerTheta + (Math.random() < 0.5 ? 1 : -1) * (0.18 + Math.random() * 0.34);
    const sx = Math.round(ISLAND_CENTER_X + Math.cos(spawnTheta) * spawnR);
    const sy = Math.round(ISLAND_CENTER_Y + Math.sin(spawnTheta) * spawnR);

    if (sampleCircularIslandCoastAt(sx, sy).zone !== 'city') return;
    if (dist(p.x, p.y, sx, sy) < 230) return;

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
        const wbLv = this.wreckingBallLevel;
        if (lv === 0) {
          statText = (this.wreckingBallBlueprintLevel > 0 || this.excavatorBlueprintLevel > 0)
            ? 'Lv.2铁球 · Lv.4挖机'
            : '部署协同机群';
        } else {
          const parts = [`${this.droneCount}机`];
          if (wbLv > 0) parts.push(`${wbLv >= 2 ? 2 : 1}球`);
          if (exCnt > 0) parts.push(`${exCnt}挖`);
          statText = this.armadaStandby ? `${parts.join('+')} · 待命` : parts.join('+');
        }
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
    const bp = this.state.blueprints || {};
    return BLUEPRINT_DEFS.map((def) => {
      const lv = bp[def.id] ?? 0;
      const isMax = lv >= def.maxLevel;
      const cost = isMax ? 0 : (def.costs[lv] ?? def.costs[def.costs.length - 1]);
      const reqId = def.requires || null;
      const reqDef = reqId ? BLUEPRINT_DEFS.find((d) => d.id === reqId) : null;
      const reqLv = reqId ? (bp[reqId] || 0) : 1;
      const reqMet = !reqId || reqLv > 0 || lv > 0;

      let visibility = 'visible';
      if (lv === 0 && reqId && reqLv === 0) {
        const grandReqId = reqDef?.requires || null;
        const grandReqMet = !grandReqId || (bp[grandReqId] || 0) > 0;
        visibility = grandReqMet ? 'veiled' : 'hidden';
      }

      return {
        id: def.id,
        branch: def.branch || 'weapon',
        tier: def.tier || 1,
        requires: reqId,
        requiresName: reqDef?.name || '',
        reqMet,
        visibility,
        icon: def.icon,
        name: def.name,
        level: lv,
        maxLevel: def.maxLevel,
        isMax,
        cost,
        canAfford: !isMax && reqMet && permits >= cost,
        accent: def.accent,
        desc: def.descAt(lv),
        effectText: def.effectLabel(lv),
      };
    });
  }

  buyUpgrade(upgradeId, { silentEmit = false } = {}) {
    const def = UPGRADE_DEFS.find((d) => d.id === upgradeId);
    if (!def) return false;
    const curLv = this.state.upgrades[upgradeId] ?? 0;
    if (curLv >= def.maxLevel) return false;
    const cost = def.costAt(curLv);
    if (this.state.goldBullion < cost) {
      if (!silentEmit) this.engine?.audio?.playRuleViolation?.();
      return false;
    }

    const prevTier = this.demolitionTier;
    this.state.goldBullion -= cost;
    const nextLv = curLv + 1;
    this.state.upgrades[upgradeId] = nextLv;
    this._saveState();

    const engine = this.engine;
    if (!silentEmit) engine?.audio?.playUpgradeBuy?.(nextLv);
    this._applyPlayerCombatSynergy();
    if (upgradeId === 'power') this._refreshUntouchedBuildingReinforcement();

    const p = engine?.player;
    if (!silentEmit && p && engine) {
      let toast = `${def.name} Lv.${nextLv}!`;
      if (upgradeId === 'power' && this.demolitionTier > prevTier) {
        const meta = HARDNESS_TIER_META[this.demolitionTier];
        toast = `破拆晋升【${meta.tag} ${meta.name}】!`;
        engine.screenFx?.trigger?.('fever');
        engine.shake?.add?.(0.42);
      } else if (upgradeId === 'drones') {
        toast = nextLv <= 6 ? `升空第 ${nextLv} 架 3D 微体素无人机!` : `无人机等离子超频 Lv.${nextLv}!`;
      }
      engine.floatTexts?.push({
        x: p.x, y: p.y - 48, text: toast, color: def.accent, scale: 1.24, life: 1.0, maxLife: 1.0,
      });
      engine.effects?.push({
        kind: 'shockwave', x: p.x, y: p.y, zPx: p.elevationPx || 0, radius: 124, color: def.accent, life: 0.30, maxLife: 0.30,
      });
    }
    if (!silentEmit) engine?._emitHud?.();
    return true;
  }

  buyUpgradeMax(upgradeId) {
    const def = UPGRADE_DEFS.find((d) => d.id === upgradeId);
    if (!def) return 0;
    const prevTier = this.demolitionTier;
    let bought = 0;
    while (bought < 30 && this.buyUpgrade(upgradeId, { silentEmit: true })) {
      bought += 1;
    }
    if (bought === 0) {
      this.engine?.audio?.playRuleViolation?.();
      return 0;
    }
    const nextLv = this.state.upgrades[upgradeId] ?? 0;
    const engine = this.engine;
    engine?.audio?.playUpgradeBuy?.(nextLv);
    const p = engine?.player;
    if (p && engine) {
      const toast = (upgradeId === 'power' && this.demolitionTier > prevTier)
        ? `连升 +${bought} 级 · 晋升【${HARDNESS_TIER_META[this.demolitionTier].tag}】!`
        : `${def.name} +${bought} → Lv.${nextLv}!`;
      engine.floatTexts?.push({
        x: p.x, y: p.y - 50, text: toast, color: def.accent, scale: 1.28, life: 1.05, maxLife: 1.05,
      });
      engine.effects?.push({
        kind: 'shockwave', x: p.x, y: p.y, zPx: p.elevationPx || 0, radius: 140, color: def.accent, life: 0.32, maxLife: 0.32,
      });
    }
    engine?._emitHud?.();
    return bought;
  }

  buyBlueprint(blueprintId) {
    const def = BLUEPRINT_DEFS.find((d) => d.id === blueprintId);
    if (!def) return false;
    const curLv = this.state.blueprints?.[blueprintId] ?? 0;
    if (curLv >= def.maxLevel) return false;
    if (def.requires && curLv === 0 && (this.state.blueprints?.[def.requires] || 0) <= 0) {
      this.engine?.audio?.playRuleViolation?.();
      return false;
    }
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
    if (blueprintId === 'orbital_dragon_cannon') this.orbitalStrike.cooldown = 0.5;
    if (blueprintId === 'plasma_cutter') this._plasmaCutterCd = 0.4;
    if (blueprintId === 'rail_driver') this._railDriverCd = 0.5;
    if (blueprintId === 'singularity_vortex') this._singularityCd = 0.6;

    this.syncLeaderboards();
    engine?._emitHud?.();
    return true;
  }

  getOverclockSnapshots() {
    const permits = this.state.permits || 0;
    const oc = this.state.overclocks || {};
    return OVERCLOCK_DEFS.map((def) => {
      const lv = oc[def.id] || 0;
      const cost = def.costAt(lv);
      return {
        id: def.id,
        icon: def.icon,
        name: def.name,
        level: lv,
        cost,
        canAfford: permits >= cost,
        accent: def.accent,
        desc: def.descAt(lv),
        effectText: def.effectLabel(lv),
      };
    });
  }

  buyOverclock(overclockId) {
    const def = OVERCLOCK_DEFS.find((d) => d.id === overclockId);
    if (!def) return false;
    if (!this.state.overclocks) this.state.overclocks = { overclock_power: 0, overclock_yield: 0, overclock_spire: 0 };
    const curLv = this.state.overclocks[overclockId] || 0;
    const cost = def.costAt(curLv);
    if ((this.state.permits || 0) < cost) {
      this.engine?.audio?.playRuleViolation?.();
      return false;
    }
    this.state.permits -= cost;
    const nextLv = curLv + 1;
    this.state.overclocks[overclockId] = nextLv;
    this._saveState();
    const engine = this.engine;
    engine?.audio?.playBlueprintStamp?.();
    this._applyPlayerCombatSynergy();
    if (overclockId === 'overclock_power') this._refreshUntouchedBuildingReinforcement();
    const p = engine?.player;
    if (p && engine) {
      engine.floatTexts?.push({
        x: p.x, y: p.y - 54, text: `${def.name} 超频 Lv.${nextLv}!`, color: def.accent, scale: 1.24, life: 1.0, maxLife: 1.0,
      });
    }
    this.syncLeaderboards();
    engine?._emitHud?.();
    return true;
  }

  _advanceBounty(kind, delta = 1) {
    const b = this.state.bounty;
    if (!b || b.kind !== kind || delta <= 0) return;
    b.progress = Math.min(b.target, (b.progress || 0) + Math.floor(delta));
    this._saveThrottledDirty = true;
    if (b.progress >= b.target) {
      const goldReward = Math.max(40, Math.round((b.goldMult || 120) * this.goldValueMult));
      const permitGain = Math.max(1, b.permitReward || 1);
      const doneLabel = b.label;
      const nextTier = (b.tier || 1) + 1;
      this.state.bounty = this._createBountyForTier(nextTier);
      this.state.goldBullion += goldReward;
      this.state.lifetimeGold += goldReward;
      this.awardPermits(permitGain, '');
      this._saveState();
      const engine = this.engine;
      engine?.audio?.playBountyComplete?.();
      if (engine?.player) {
        engine.floatTexts?.push({
          x: engine.player.x,
          y: engine.player.y - 68,
          text: `悬赏完成【${doneLabel}】+${permitGain}批文 +${fmtCompactNum(goldReward)}金砖!`,
          color: '#34D399',
          scale: 1.24,
          life: 1.35,
          maxLife: 1.35,
        });
      }
    }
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

  getPrestigePreview() {
    const curLv = this.state.cityPrestigeLevel || 0;
    const nextLv = curLv + 1;
    const collapsed = this.sessionCollapsedCount || 0;
    const ready = collapsed >= 4;
    const permitGain = ready ? (2 + Math.min(12, Math.floor(collapsed / 3))) : 0;
    const curMult = Math.pow(2.85, curLv);
    const nextMult = Math.pow(2.85, nextLv);
    let qolUnlock = '重置本轮金砖与机群，威力/磁暴起手 Lv.2，永久保留蓝图与超频';
    if (nextLv === 2) qolUnlock = '重置本轮金砖与机群，金砖溢价起手 Lv.2，永久保留蓝图与超频';
    else if (nextLv === 3) qolUnlock = '重置本轮金砖与机群，蓝图工具冷却永久提速 +15%';
    else if (nextLv >= 4) qolUnlock = `重置本轮重新开荒，全岛金库产值永久 ×${nextMult >= 1000 ? fmtCompactNum(nextMult) : nextMult.toFixed(1)}`;
    return {
      currentLevel: curLv,
      nextLevel: nextLv,
      currentMult: curMult,
      nextMult: nextMult,
      currentMultText: curMult >= 1000 ? `${fmtCompactNum(curMult)}x` : `${curMult.toFixed(2)}x`,
      nextMultText: nextMult >= 1000 ? `${fmtCompactNum(nextMult)}x` : `${nextMult.toFixed(2)}x`,
      permitGain,
      collapsedCount: collapsed,
      needCount: Math.max(0, 4 - collapsed),
      ready,
      qolUnlock,
    };
  }

  triggerCityPrestigeRebuild() {
    this.syncWithWorld();
    const damagedOrCollapsed = this.targets.filter((t) => t.isCollapsed || t.hp < t.maxHp);
    const hasTerrainOrPropDamage = Boolean(getActiveVoxelTerrain() || getActiveVoxelProps());
    if (damagedOrCollapsed.length === 0 && !hasTerrainOrPropDamage) return false;

    const collapsedBefore = this.sessionCollapsedCount;
    const earnedPrestige = collapsedBefore >= 4;
    let permitGain = 0;

    if (earnedPrestige) {
      this.state.cityPrestigeLevel = (this.state.cityPrestigeLevel || 0) + 1;
      permitGain = 2 + Math.min(12, Math.floor(collapsedBefore / 3));
      this.state.permits = (this.state.permits || 0) + permitGain;
      this.state.totalPermitsEarned = (this.state.totalPermitsEarned || 0) + permitGain;
      // True Incremental Prestige Reset: reset run gold & deployed machines, keep permanent blueprints/overclocks/prestige mult
      const pLv = this.state.cityPrestigeLevel;
      this.state.goldBullion = 0;
      this.state.upgrades = this._starterUpgradesForPrestige(pLv);
      this.drones.length = 0;
      this.excavators.length = 0;
      this.wreckingBalls.length = 0;
      this._c4Charges.length = 0;
      this.commandActiveTimer = 0;
      this._saveState();
    }
    this.sessionCollapsedCount = 0;

    for (const t of damagedOrCollapsed) {
      if (t.kind === 'building') this._restoreTarget(t);
    }

    // Restore 100% of excavated voxel ground craters, gas pipes, gold veins, trees, lamps, stalls, wooden piers & lawn grass!
    getActiveVoxelTerrain()?.restoreAllTerrain();
    getActiveVoxelProps()?.restoreAllProps();
    this.engine?.hd2d?.builder?.interactiveGrass?.restoreAllCraterGrass?.();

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
      const multTxt = Math.pow(2.85, this.state.cityPrestigeLevel).toFixed(2);
      const bannerTitle = earnedPrestige
        ? `镀金转生第 ${this.state.cityPrestigeLevel} 周目 · 威力与产值全面倍增 (${multTxt}x) · +${permitGain} 批文!`
        : '全岛体素地形与建筑全部重铸完成 · 继续向岛心万层巨塔推进!';
      engine.callbacks?.onActBanner?.(bannerTitle, '地面道路、沙滩金脉与万层通天巨塔已焕新立起!');
    }

    this.syncLeaderboards();
    engine?._emitHud?.();
    return true;
  }

  _restoreTarget(target) {
    this.vfx3D?.voxelFracture?.releaseTargetVolume?.(target);
    target.isCollapsed = false;
    target.damagedVisual = false;
    target._voxelHitCount = 0;
    target.collapseAnim = 0;
    target.collapseTiltX = 0;
    target.collapseTiltZ = 0;
    target.rebuildTimer = 0;
    if (target.kind === 'building') {
      const prof = this._computeTargetStructuralProfile(target.hardnessTier, target.sizeScale || 1.0, false);
      target.maxHp = prof.maxHp;
      target.baseGold = prof.baseGold;
      target.reinforceGrade = prof.reinforceGrade;
    }
    target.hp = target.maxHp;
    target.logicalFloorsRemaining = target.logicalTotalFloors;

    for (const obs of target.colliders) {
      obs.disabled = false;
    }

    if (target.kind === 'building') {
      getActiveVoxelProps()?.restorePropsForBuilding?.(target.id);
      const entry = target.entry;
      if (entry) {
        entry.isCollapsed = false;
        entry.isVoxelized = false;
        entry.root.rotation.set(0, 0, 0);
        if (entry.damagedSnapshotMesh) {
          if (entry.damagedSnapshotMesh.parent) entry.damagedSnapshotMesh.parent.remove(entry.damagedSnapshotMesh);
          entry.damagedSnapshotMesh.geometry?.dispose?.();
          entry.damagedSnapshotMesh = null;
        }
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
    const now = this.engine?.elapsed || 0;
    this.state.goldBullion += val;
    this.state.lifetimeGold += val;
    this._lastGoldPopAt = now;
    this._advanceBounty('gold', val);

    if (this.blitz.active) {
      this.blitz.roundGold += val;
      if (this.blitz.roundGold > (this.state.bestBlitzGold || 0)) {
        this.state.bestBlitzGold = Math.round(this.blitz.roundGold);
      }
    }
    this._incomeBuckets.push({ t: now, v: val });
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
      if (worldX !== null && worldY !== null) {
        const b = this._goldFloatBucket;
        if (
          b &&
          (now - b.lastAt) <= 0.24 &&
          Math.hypot(worldX - b.x, worldY - b.y) <= 110 &&
          b.ft && b.ft.life > 0.12 && engine.floatTexts?.includes(b.ft)
        ) {
          b.total += val;
          b.isCrate = b.isCrate || isCrate;
          b.lastAt = now;
          const fmt = fmtCompactNum(b.total);
          b.ft.text = b.isCrate ? `金库 +${fmt}!` : `+${fmt}`;
          b.ft.scale = b.isCrate ? 1.32 : (b.total >= 500 ? 1.18 : 1.04);
          b.ft.life = b.isCrate ? 0.78 : 0.60;
          b.ft.maxLife = b.ft.life;
        } else {
          const fmt = fmtCompactNum(val);
          const ft = {
            x: worldX + (Math.random() - 0.5) * 18,
            y: worldY - (isCrate ? 36 : 26),
            text: isCrate ? `金库 +${fmt}!` : `+${fmt}`,
            color: isCrate ? '#FEF08A' : '#FACC15',
            scale: isCrate ? 1.30 : (val >= 50 ? 1.12 : 0.96),
            life: isCrate ? 0.78 : 0.56,
            maxLife: isCrate ? 0.78 : 0.56,
          };
          engine.floatTexts?.push(ft);
          this._goldFloatBucket = { x: worldX, y: worldY, total: val, isCrate, lastAt: now, ft };
        }
      }
    }
  }

  // ==================== ONE-FINGER PROXIMITY TARGETING & DEMOLITION ====================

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
    this.markPlayerActive(7.0);
    this.syncWithWorld();

    const effReach = Math.max(96, reachPx * (isFinisher ? 1.24 : 1.08) * Math.min(1.5, this.blastSplashMult));
    let hitBuildings = 0;

    // 1. Smash nearby voxel street/park/beach/pier props & carve multi-strata voxel ground craters right in front of the strike!
    const strikeX = p.x + Math.cos(aimAngle) * Math.min(72, effReach * 0.52);
    const strikeY = p.y + Math.sin(aimAngle) * Math.min(72, effReach * 0.52);
    const groundRadiusM = isFinisher
      ? clamp(1.35 + this.demolitionTier * 0.16, 1.35, 2.35)
      : clamp(0.75 + this.demolitionTier * 0.08, 0.75, 1.30);
    const groundDepthLayers = isFinisher
      ? clamp(3 + Math.floor(this.demolitionTier * 0.6), 3, 7)
      : clamp(1 + Math.floor(this.demolitionTier * 0.35), 1, 3);

    const envRes = this.carveWorldGroundAndProps(strikeX, strikeY, {
      radiusM: groundRadiusM,
      maxDepthLayers: groundDepthLayers,
      scorchRim: isFinisher && this.demolitionTier >= 3,
      propRadiusPx: Math.min(148, effReach * 0.92),
      propDmg: isFinisher ? 95 : 46,
      fromX: p.x,
      fromY: p.y,
    });

    // 2. Carve & fracture nearby concentric buildings & skyscrapers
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
    return hitBuildings + (envRes.smashedProps > 0 ? 1 : 0);
  }

  applyExplosionDemolition(x, y, radiusPx, rawBlastDmg, { fromChain = false, skipGroundCarve = false } = {}) {
    if (!fromChain) this.markPlayerActive(7.0);
    this.syncWithWorld();
    const effRadius = radiusPx * (fromChain ? 1.0 : this.blastSplashMult);
    let hitCount = 0;

    if (!skipGroundCarve) {
      this.carveWorldGroundAndProps(x, y, {
        radiusM: clamp((effRadius / PX_PER_UNIT) * 0.62, 1.55, 4.10),
        maxDepthLayers: fromChain ? 5 : 7,
        scorchRim: true,
        propRadiusPx: effRadius * 1.05,
        propDmg: 140,
        fromX: x,
        fromY: y,
        fromGasChain: fromChain,
      });
    }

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
    this.markPlayerActive(7.0);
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

  checkPlayerBulldozerRam(dt = 0.016) {
    const engine = this.engine;
    const p = engine?.player;
    if (!p) return;

    const spd = Math.hypot(p.vx || 0, p.vy || 0);
    const isDashing = (p.dashTimer || 0) > 0;
    const isMountRam = Boolean(p.activeMount && spd >= 145);
    if (!isDashing && !isMountRam) return;

    // Bulldozer Plowing: smash through street trees/lamps/hydrants/balustrades & gouge road trenches during dash or turbo sprint!
    if (this._groundPlowCd > 0) this._groundPlowCd -= dt;
    if (this._groundPlowCd <= 0) {
      this._groundPlowCd = isDashing ? 0.065 : 0.095;
      const fwdAng = spd > 15 ? Math.atan2(p.vy, p.vx) : (p.aimAngle || 0);
      const plowX = p.x + Math.cos(fwdAng) * 28;
      const plowY = p.y + Math.sin(fwdAng) * 28;
      const heavyPlow = isDashing || Boolean(p.mountSprinting);
      this.carveWorldGroundAndProps(plowX, plowY, {
        radiusM: heavyPlow ? 0.88 : 0.0,
        maxDepthLayers: heavyPlow ? 2 : 0,
        scorchRim: false,
        propRadiusPx: isMountRam ? 62 : 52,
        propDmg: 85,
        fromX: p.x - Math.cos(fwdAng) * 18,
        fromY: p.y - Math.sin(fwdAng) * 18,
      });
    }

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
      tierMult = 1.55;
    } else if (tierDiff >= 0) {
      tierMult = 1.0 + Math.min(0.65, tierDiff * 0.14);
    } else if (tierDiff === -1) {
      tierMult = 0.45;
      resisted = true;
    } else {
      tierMult = 0.16;
      resisted = true;
      heavilyDeflected = true;
    }

    const playerAtkSynergy = (!opts.rawDirect && (opts.source === 'melee' || opts.source === 'projectile' || opts.source === 'explosion' || opts.source === 'chain_blast' || opts.source === 'bulldozer_ram' || opts.source === 'wrecking_ball'))
      ? Math.max(1.0, engine?.player?._demolitionAtkApplied || 1.0)
      : 1.0;
    const cleanBaseDmg = baseRawDmg / playerAtkSynergy;
    const shieldMult = hasIntactShieldBelt ? 0.65 : 1.0;

    // Prime + Payoff Synergies: Weakpoint Mark + Thermal Burn
    let synergyMult = 1.0;
    const isActivePlayerHit = opts.source === 'melee' || opts.source === 'projectile' || opts.source === 'bulldozer_ram';
    const isAutoPayoffHit = opts.source === 'drone' || opts.source === 'excavator' || opts.source === 'wrecking_ball' || opts.source === 'chain_arc';
    const isBlastPayoffHit = opts.source === 'explosion' || opts.source === 'chain_blast' || opts.source === 'remote_c4' || opts.source === 'domino';
    if (isActivePlayerHit && this.weakpointMarkLevel > 0) {
      target._weakpointTimer = 4.0;
    }
    if (isAutoPayoffHit && (target._weakpointTimer || 0) > 0 && this.weakpointMarkLevel > 0) {
      synergyMult *= (2.0 + this.weakpointMarkLevel * 0.5);
    }
    if (isBlastPayoffHit && (target._burnTimer || 0) > 0) {
      synergyMult *= 1.45;
    }

    const finalDmg = Math.max(1, Math.round(cleanBaseDmg * (opts.rawDirect ? 1.0 : this.structDmgMult) * tierMult * shieldMult * synergyMult));
    target.hitFlashTimer = 0.24;

    // Remote C4 auto-plant & finisher sync detonation
    if (isActivePlayerHit && this.remoteC4Level > 0) {
      const maxC4 = 2 + this.remoteC4Level;
      if (opts.isFinisher && this._c4Charges.length > 0) {
        this._detonateAllC4();
      } else if (this._c4Charges.length < maxC4 && !this._c4Charges.some((c) => c.targetUid === target.uid)) {
        this._c4Charges.push({ targetUid: target.uid, target, x: hitX, y: hitY, timer: 4.5 });
      }
    }

    // Chain Arc Lightning Bounce on heavy / armada hits
    if (
      this.chainArcLevel > 0 &&
      (opts.chainDepth || 0) < 1 &&
      (opts.isFinisher || opts.source === 'wrecking_ball' || opts.source === 'excavator')
    ) {
      this._triggerChainArcBounce(target, finalDmg, hitX, hitY);
    }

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

  _damageTenThousandFloorSpire(target, dmg, hitX, hitY, vfx, opts) {
    dmg = Math.max(1, Math.round(dmg * this.overclockSpireMult));
    const engine = this.engine;
    target.hitShakeTimer = 0.28;
    const fromX = opts.fromX ?? (engine?.player?.x ?? hitX);
    const fromY = opts.fromY ?? (engine?.player?.y ?? hitY);
    const pushX = target.cx - fromX;
    const pushY = target.cy - fromY;

    // Live 3D Facade Voxel Carving on the bottom active slice of the 10,000-Floor Spire!
    const bottomSlice = target.record?.sliceHolders?.find((s) => !s.collapsed);
    if (bottomSlice?.holder && opts.source !== 'drone') {
      const spireCarve = carveVoxelSkyscraperSlice(bottomSlice.holder, {
        hitWorldX: hitX / PX_PER_UNIT,
        hitWorldZ: hitY / PX_PER_UNIT,
        carveRadiusM: opts.isFinisher ? 2.15 : 1.55,
        voxelFracture: vfx?.voxelFracture || null,
        pushDirX: pushX,
        pushDirY: pushY,
      });
      if (spireCarve.goldHit > 0 && vfx) {
        const coreChip = Math.max(8, Math.round(target.baseGold * 0.22 * this.goldValueMult));
        vfx.spawnGoldFountain({
          x: hitX, y: hitY, zM: 3.0, barCount: 5, totalValue: coreChip, fountainBoost: 1.18,
        });
      }
    }

    let remDmg = dmg;
    let shearedFloors = 0;
    let hitVaultFloor = false;
    let crossedHundredMilestone = 0;

    const maxFloorsPerHit = (opts.source === 'orbital_laser' || opts.source === 'explosion')
      ? 18
      : (opts.source === 'drone' ? 2 : (opts.isFinisher ? 11 : 7));

    while (remDmg > 0 && target.logicalFloorsRemaining > 0 && shearedFloors < maxFloorsPerHit) {
      if (remDmg >= target.spireCurrentFloorHp) {
        remDmg -= target.spireCurrentFloorHp;
        const clearedFloorIdx = (target.logicalTotalFloors - target.logicalFloorsRemaining) + 1;
        target.logicalFloorsRemaining -= 1;
        shearedFloors += 1;
        this.state.spireFloorsCleared = (this.state.spireFloorsCleared || 0) + 1;
        this._advanceBounty('spire', 1);

        if (clearedFloorIdx % 10 === 0) hitVaultFloor = true;
        if (clearedFloorIdx % 100 === 0) crossedHundredMilestone += 1;

        const progress = clearedFloorIdx / Math.max(1, target.logicalTotalFloors);
        const epochPow = Math.pow(1.085, Math.floor(clearedFloorIdx / 100));
        const nextMax = Math.round(target.spireFloorBaseHp * (1.0 + Math.pow(progress, 1.25) * 26.0) * epochPow);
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

    if (shearedFloors === 0) {
      if (vfx && dmg >= 12) {
        vfx.voxelFracture?.spawnSkyscraperVoxelShearBurst?.({
          xPx: hitX, yPx: hitY, zM: 3.6, spreadM: 2.0, count: opts.isFinisher ? 16 : 9, isVault: false, pushDirX: pushX, pushDirY: pushY,
        });
        vfx.spawnRubbleBurst({
          x: hitX, y: hitY, zM: 3.4, count: opts.isFinisher ? 10 : 5, spreadPx: 54, preferGlass: true, dirX: pushX, dirY: pushY,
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

    this._lastShearedFloorsPop = shearedFloors;
    this._lastShearedTimer = 1.6;
    this._extendRiotBlitz(Math.min(18, 2.5 + shearedFloors * 0.8));

    const rec = target.record;
    const nowSec = engine?.elapsed ?? 0;
    const allowHeavySliceClone = (nowSec - (this._lastSpireGlbCloneAt ?? -9)) >= 0.22 || target.logicalFloorsRemaining <= 0;
    if (allowHeavySliceClone) {
      this._lastSpireGlbCloneAt = nowSec;
    }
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
              this.carveWorldGroundAndProps(ix, iy, {
                radiusM: 2.35,
                maxDepthLayers: 5,
                scorchRim: false,
                propRadiusPx: 120,
                propDmg: 160,
                fromX: target.cx,
                fromY: target.cy,
              });
            },
          });
        }
      }
    }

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
        vfx.voxelFracture?.spawnSkyscraperVoxelShearBurst?.({
          xPx: target.cx,
          yPx: target.cy,
          zM: 5.2,
          spreadM: 4.6,
          count: clamp(28 + burstFloors * 5, 32, 84),
          isVault: hitVaultFloor,
          pushDirX: pushX,
          pushDirY: pushY,
        });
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

    let maxHitFrac = 0.35;
    if (opts.source === 'drone') {
      maxHitFrac = 0.09;
    } else if (opts.source === 'bulldozer_ram' || opts.source === 'orbital_laser' || opts.source === 'explosion' || opts.source === 'domino') {
      maxHitFrac = 0.54;
    } else if (opts.isFinisher || opts.source === 'wrecking_ball' || opts.source === 'excavator' || opts.source === 'chain_blast') {
      maxHitFrac = 0.44;
    }
    if (target.hardnessTier === 2) maxHitFrac *= 0.88;
    else if (target.hardnessTier >= 3) maxHitFrac *= 0.78;

    const cappedDmg = Math.min(dmg, Math.max(1, Math.ceil(target.maxHp * maxHitFrac)));
    target.hp = Math.max(0, target.hp - cappedDmg);
    target._voxelHitCount = (target._voxelHitCount || 0) + 1;
    if (entry) entry.hitShakeTimer = 0.24;

    const fromX = opts.fromX ?? (engine?.player?.x ?? hitX);
    const fromY = opts.fromY ?? (engine?.player?.y ?? hitY);
    const pushX = target.cx - fromX;
    const pushY = target.cy - fromY;
    const dmgFrac = cappedDmg / Math.max(1, target.maxHp);

    // ==================== TEARDOWN 3.48cm 3D MICRO-VOXEL CARVING & 6-NEIGHBOR FLOOD-FILL OVERHANG COLLAPSE ====================
    let voxelBuckled = false;
    if (vfx?.voxelFracture) {
      const baseYM = entry ? entry.root.position.y : 0.19;
      let hitHeightM = null;
      let carveRadiusM = 0.78 + dmgFrac * 0.50;

      if (opts.source === 'drone') {
        hitHeightM = baseYM + 2.35 + ((target._voxelHitCount % 3) * 0.60);
        carveRadiusM = 0.46;
      } else if (opts.source === 'bulldozer_ram' || opts.source === 'wrecking_ball' || opts.source === 'excavator') {
        hitHeightM = baseYM + 0.98;
        carveRadiusM = (opts.source === 'bulldozer_ram' ? 1.44 : 1.12) + dmgFrac * 0.62;
      } else if (opts.source === 'explosion' || opts.source === 'orbital_laser' || opts.source === 'domino') {
        hitHeightM = baseYM + 1.65;
        carveRadiusM = 1.46 + dmgFrac * 0.68;
      } else if (opts.isFinisher) {
        hitHeightM = baseYM + 1.55;
        carveRadiusM = 1.12 + dmgFrac * 0.58;
      }

      const carveRes = vfx.voxelFracture.carveBuildingImpact(target, {
        hitXPx: hitX,
        hitYPx: hitY,
        hitHeightM,
        carveRadiusM,
        pushDirX: pushX,
        pushDirY: pushY,
        powerRatio: clamp(dmg / Math.max(1, cappedDmg), 0.75, 1.45),
        onClusterGroundImpact: (ix, iy) => {
          engine?.shake?.add?.(0.32);
          engine?.audio?.playBuildingCollapse?.(0.55);
          this._applyCollapseCrushToEnemies(ix, iy, 135, 130 * target.hardnessTier);
          this.carveWorldGroundAndProps(ix, iy, {
            radiusM: 1.55,
            maxDepthLayers: 3,
            scorchRim: false,
            propRadiusPx: 92,
            propDmg: 110,
            fromX: target.cx,
            fromY: target.cy,
          });
        },
      });

      target.logicalFloorsRemaining = Math.max(
        1,
        Math.ceil(target.logicalTotalFloors * Math.min(target.hp / Math.max(1, target.maxHp), carveRes.remainingFrac ?? 1))
      );

      if (carveRes.goldVoxelsHit > 0) {
        const vaultChip = Math.max(4, Math.round(target.baseGold * 0.28 * Math.min(5, carveRes.goldVoxelsHit) * this.goldValueMult));
        vfx.spawnGoldFountain({
          x: hitX,
          y: hitY,
          zM: 1.45,
          barCount: clamp(3 + carveRes.goldVoxelsHit, 4, 14),
          totalValue: vaultChip,
          fountainBoost: 1.16,
        });
      } else if (!opts.noChipGold && Math.random() < 0.72) {
        const chipVal = Math.max(1, Math.round(target.baseGold * 0.14 * this.goldValueMult));
        vfx.spawnGoldFountain({
          x: hitX, y: hitY, zM: 1.25, barCount: 2, totalValue: chipVal, fountainBoost: 0.94,
        });
      }

      if (carveRes.detachedCount >= 10 && opts.source !== 'drone') {
        engine?.hitStop?.trigger?.(0.028, 0.2);
        engine?.shake?.add?.(0.26);
      }

      if (carveRes.structuralBuckled && target._voxelHitCount >= 2) {
        voxelBuckled = true;
      }
    } else if (vfx && cappedDmg >= 6) {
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
    }

    if (!target.damagedVisual && target.hp > 0 && target.hp <= target.maxHp * 0.58) {
      target.damagedVisual = true;
      if (vfx) {
        vfx.spawnDustShockRing({
          x: target.cx, y: target.cy, floorZM: 0.10, maxRadiusM: 3.6, color: '#CBD5E1', maxAge: 0.44,
        });
      }
    }

    if (target.hp <= 0 || voxelBuckled) {
      target.hp = 0;
      this._collapseRegularBuilding(target, vfx, opts.chainDepth || 0, pushX, pushY, voxelBuckled);
    }
  }

  _collapseRegularBuilding(target, vfx, chainDepth = 0, pushX = 0.8, pushY = -0.6, wasUndercutBuckle = false) {
    const engine = this.engine;
    target.isCollapsed = true;
    target.logicalFloorsRemaining = 0;
    target.collapseAnim = 0.01;
    target.rebuildTimer = 46.0;
    this.sessionCollapsedCount += 1;
    this.state.totalDemolished += 1;
    this._advanceBounty('demolish', 1);
    this._saveState();

    this._extendRiotBlitz(5.0);

    if (this.state.totalDemolished === 3 || this.state.totalDemolished % 12 === 0) {
      this.awardPermits(1, '破拆里程碑');
    }

    for (const obs of target.colliders) {
      obs.disabled = true;
    }

    // Carve foundation crater into the voxel ground right beneath the collapsed building & smash adjacent props!
    this.carveWorldGroundAndProps(target.cx, target.cy, {
      radiusM: Math.max(2.2, (Math.min(target.w, target.d) / PX_PER_UNIT) * 0.52),
      maxDepthLayers: 4 + target.hardnessTier,
      scorchRim: false,
      propRadiusPx: Math.max(target.w, target.d) * 0.72,
      propDmg: 150,
      fromX: target.cx - pushX,
      fromY: target.cy - pushY,
    });
    getActiveVoxelProps()?.destroyPropsForBuilding?.(target.id, { pushX, pushY, engine, vfx });

    const entry = target.entry;
    if (entry) {
      entry.isCollapsed = true;
      entry.isVoxelized = false;
      if (entry.damagedSnapshotMesh) {
        if (entry.damagedSnapshotMesh.parent) entry.damagedSnapshotMesh.parent.remove(entry.damagedSnapshotMesh);
        entry.damagedSnapshotMesh.geometry?.dispose?.();
        entry.damagedSnapshotMesh = null;
      }
      if (entry.lowerBase) entry.lowerBase.visible = false;
      if (entry.southFrontWall) entry.southFrontWall.visible = false;
      if (entry.upperCutaway) entry.upperCutaway.visible = false;
      if (entry.interiorDetailGroup) entry.interiorDetailGroup.visible = false;

      if (!entry.rubbleGroup) {
        const rg = new THREE.Group();
        rg.name = 'CollapsedVoxelBuildingRubble3D';
        const sx = clamp((entry.bwM || (target.w / PX_PER_UNIT)) / 8.8, 0.52, 1.35);
        const sz = clamp((entry.bdM || (target.d / PX_PER_UNIT)) / 8.8, 0.48, 1.25);
        mountVoxelSkyscraperModule(rg, 'Mod_Rubble_CraterGoldPlinth', {
          x: 0, y: -0.22, z: 0, scaleVec: [sx, 0.80, sz], castShadow: true,
        });
        mountVoxelSkyscraperModule(rg, 'Mod_Rubble_PancakeSlabs', {
          x: 0, y: -0.14, z: 0, rotationY: (target.cx * 0.01) % 3.14, scaleVec: [sx * 0.94, 0.72, sz * 0.94], castShadow: true,
        });
        entry.root.add(rg);
        entry.rubbleGroup = rg;
      }
      entry.rubbleGroup.visible = true;
    }

    const undercutBonus = wasUndercutBuckle ? 1.18 : 1.0;
    const payout = Math.max(14, Math.round(target.baseGold * undercutBonus * this.goldValueMult));
    const barCount = clamp(14 + target.hardnessTier * 7, 16, 42);
    const crateCount = target.hardnessTier >= 3 ? 1 : 0;

    if (vfx) {
      if (vfx.voxelFracture) {
        vfx.voxelFracture.collapseRemainingBuildingVoxels(target, {
          pushDirX: pushX,
          pushDirY: pushY,
          onImpact: (ix, iy) => {
            engine?.shake?.add?.(0.42);
            engine?.audio?.playBuildingCollapse?.(0.75);
            this._applyCollapseCrushToEnemies(ix, iy, Math.max(target.w, target.d) * 0.72, 175 * target.hardnessTier);
            this.carveWorldGroundAndProps(ix, iy, {
              radiusM: 1.85,
              maxDepthLayers: 4,
              scorchRim: false,
              propRadiusPx: 96,
              propDmg: 140,
              fromX: target.cx,
              fromY: target.cy,
            });
          },
        });
      } else {
        const wM = Math.max(4.4, (target.w / PX_PER_UNIT) * 0.88);
        const dM = Math.max(3.8, (target.d / PX_PER_UNIT) * 0.88);
        const hM = 1.8 + Math.max(1, target.floors - 1) * 1.45;
        vfx.spawnTopplingStructureChunk({
          kind: 'building_upper', x: target.cx, y: target.cy, startYM: 1.85, floorZM: 0.10, wM, hM, dM, pushDirX: pushX, pushDirY: pushY,
        });
      }

      vfx.spawnDustShockRing({
        x: target.cx,
        y: target.cy,
        floorZM: 0.10,
        maxRadiusM: Math.max(4.6, (Math.max(target.w, target.d) / PX_PER_UNIT) * 1.02),
        color: '#FDE68A',
      });
      vfx.spawnRubbleBurst({
        x: target.cx,
        y: target.cy,
        zM: 1.8,
        count: 16 + target.hardnessTier * 6,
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
        spreadPx: Math.min(target.w, target.d) * 0.62,
        fountainBoost: 1.28,
      });
    } else {
      this.addGoldBullion(payout, target.cx, target.cy, { silent: true });
    }

    engine?.audio?.playBuildingCollapse?.(0.88 + target.hardnessTier * 0.16);
    engine?.shake?.add?.(0.56 + target.hardnessTier * 0.14);
    engine?.hitStop?.trigger?.(0.06, 0.05);
    engine?.scene?.stampDecal?.('crater', target.cx, target.cy);
    engine?.effects?.push({
      kind: 'shockwave', x: target.cx, y: target.cy, zPx: 12,
      radius: Math.max(target.w, target.d) * 0.92, color: '#FACC15', life: 0.38, maxLife: 0.38,
    });
    const fmt = payout >= 10000 ? `${(payout / 1000).toFixed(1)}K` : payout.toLocaleString();
    const collapsePrefix = wasUndercutBuckle ? '掏空承重柱·轰塌' : '轰塌';
    engine?.floatTexts?.push({
      x: target.cx, y: target.cy - 48, text: `${collapsePrefix}【${target.title}】+${fmt} 金砖!`,
      color: '#FEF08A', scale: 1.30, life: 1.15, maxLife: 1.15,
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
    dmg = Math.max(1, Math.round(dmg * this.overclockSpireMult));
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

    const sliceCapFrac = (opts.source === 'orbital_laser' || opts.source === 'explosion' || opts.source === 'domino')
      ? 1.0
      : (opts.source === 'drone' ? 0.16 : (opts.isFinisher ? 0.68 : 0.50));
    const effSliceDmg = Math.min(dmg, Math.max(1, Math.ceil(activeSlice.maxHp * sliceCapFrac)));
    activeSlice.hp = Math.max(0, activeSlice.hp - effSliceDmg);
    target.hp = (target.podiumState.destroyed ? 0 : target.podiumState.hp)
      + target.sliceStates.reduce((acc, s) => acc + (s.destroyed ? 0 : s.hp), 0);
    target.logicalFloorsRemaining = (target.podiumState.destroyed ? 0 : 1)
      + target.sliceStates.filter((s) => !s.destroyed).length;

    // Live 3D Skyscraper Facade Voxel Carving (spalling glass & stone to expose orange steel columns & gold vault!)
    if (activeSlice.holder && activeSlice.hp > 0 && opts.source !== 'drone') {
      const carveRes = carveVoxelSkyscraperSlice(activeSlice.holder, {
        hitWorldX: hitX / PX_PER_UNIT,
        hitWorldZ: hitY / PX_PER_UNIT,
        carveRadiusM: opts.isFinisher ? 1.85 : 1.35,
        voxelFracture: vfx?.voxelFracture || null,
        pushDirX: pushX,
        pushDirY: pushY,
      });
      if (carveRes.goldHit > 0 && vfx) {
        const vaultBonus = Math.max(6, Math.round(target.baseGold * 0.25 * this.goldValueMult));
        vfx.spawnGoldFountain({
          x: hitX, y: hitY, zM: 2.2, barCount: 5, totalValue: vaultBonus, fountainBoost: 1.15,
        });
      }
    }

    const sliceWorldZM = (activeSlice.currentYM + activeSlice.heightM * 0.5) * (target.record.scale || 1.0);
    if (vfx && effSliceDmg >= 10) {
      const isVault = activeSlice.kind === 'gold_vault_belt';
      vfx.voxelFracture?.spawnSkyscraperVoxelShearBurst?.({
        xPx: hitX, yPx: hitY, zM: Math.min(8.5, sliceWorldZM), spreadM: 1.8, count: opts.isFinisher ? 15 : 8, isVault, pushDirX: pushX, pushDirY: pushY,
      });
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
        const crack = mountVoxelSkyscraperModule(activeSlice.holder, 'Mod_Rubble_TiltedCrackSlice', {
          x: 0, y: 0, z: 0, scale: 0.98, castShadow: false,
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
              this.carveWorldGroundAndProps(ix, iy, {
                radiusM: 2.15,
                maxDepthLayers: 5,
                scorchRim: false,
                propRadiusPx: 110,
                propDmg: 150,
                fromX: target.cx,
                fromY: target.cy,
              });
            },
          });
        }
        vfx.voxelFracture?.spawnSkyscraperVoxelShearBurst?.({
          xPx: target.cx, yPx: target.cy, zM: Math.min(9.8, sliceWorldZM), spreadM: 3.6, count: isVault ? 64 : 44, isVault, pushDirX: pushX, pushDirY: pushY,
        });
        vfx.spawnRubbleBurst({
          x: target.cx, y: target.cy, zM: Math.min(9.8, sliceWorldZM),
          count: isVault ? 28 : 20, spreadPx: target.w * 0.68, speedMult: 1.35, preferGlass: true, preferGold: isVault,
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
    this._advanceBounty('demolish', 1);

    const permitBonus = target.isCentralTenThousandSpire ? 20 : (target.hardnessTier >= 5 ? 3 : 2);
    this.state.permits = (this.state.permits || 0) + permitBonus;
    this.state.totalPermitsEarned = (this.state.totalPermitsEarned || 0) + permitBonus;
    this._saveState();

    this._extendRiotBlitz(target.isCentralTenThousandSpire ? 35.0 : 15.0);

    for (const obs of target.colliders) {
      obs.disabled = true;
    }

    // Excavate massive deep crater down to bedrock/groundwater beneath the collapsed skyscraper!
    this.carveWorldGroundAndProps(target.cx, target.cy, {
      radiusM: target.isCentralTenThousandSpire ? 6.5 : 4.2,
      maxDepthLayers: 8,
      scorchRim: true,
      propRadiusPx: target.w * 1.15,
      propDmg: 280,
      fromX: target.cx,
      fromY: target.cy,
    });

    if (rec.podiumHolder) rec.podiumHolder.visible = false;
    if (rec.crownHolder) rec.crownHolder.visible = false;
    if (rec.stratosphereExtension) rec.stratosphereExtension.visible = false;
    if (rec.skywalkHolder) {
      rec.skywalkHolder.position.y = -0.85;
      rec.skywalkHolder.rotation.z = 0.08;
    }

    if (!target.rubbleGroup && rec.rootGroup) {
      const rg = new THREE.Group();
      rg.name = `MegaVoxelLandmarkRubble_${rec.id}`;
      mountVoxelSkyscraperModule(rg, 'Mod_Rubble_CraterGoldPlinth', {
        x: 0, y: -0.35, z: 0, scale: 1.08, castShadow: true,
      });
      mountVoxelSkyscraperModule(rg, 'Mod_Rubble_PancakeSlabs', {
        x: 0, y: -0.22, z: 0, scale: 1.05, castShadow: true,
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
        ? '点击底部【镀金转生】重铸全岛地形与建筑，开启更高倍率新周目!'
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

  // ==================== 3D MICRO-VOXEL ARMADA AI STEPPERS ====================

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
    const engage = this.isArmadaActive;

    for (let i = 0; i < this.drones.length; i++) {
      const dr = this.drones[i];
      if (dr.laserTimer > 0) dr.laserTimer = Math.max(0, dr.laserTimer - dt);
      if (engage) dr.fireCd -= dt;

      let bestBuilding = null;
      let bestBScore = -1e9;
      if (engage) for (let ti = 0; ti < this.targets.length; ti++) {
        const t = this.targets[ti];
        if (t.isCollapsed) continue;
        const dPlayer = dist(p.x, p.y, t.cx, t.cy);
        if (dPlayer > 420) continue;
        const isFocused = (this.recentFocusedTarget === t && this.recentFocusTimer > 0) ? 0.75 : 0;
        const slotBias = ((ti + i) % 3 === 0) ? 0.12 : 0;
        const tierBonus = t.hardnessTier <= pTier ? 0.45 : (t.hardnessTier === pTier + 1 ? 0.12 : -0.4);
        const damagedBonus = t.hp < t.maxHp ? 0.55 : 0;
        const score = (1 - dPlayer / 440) * 0.55 + isFocused + tierBonus + damagedBonus + slotBias;
        if (score > bestBScore) {
          bestBScore = score;
          bestBuilding = t;
        }
      }

      let bestEnemy = null;
      let bestEDist = 360;
      if (engage) for (const e of engine.enemies || []) {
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
          this._applyStructuralDamage(bestBuilding, 11 * overclock, hitX, hitY, {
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
        slot: idx, x: p.x + Math.cos(a) * 92, y: p.y + Math.sin(a) * 76, elevM: 0.105,
        yaw: a, hitCd: 0.4 + idx * 0.2, strikeAnim: 0,
      });
    }
    if (this.excavators.length > want) this.excavators.length = want;
    if (want === 0) return;

    const bp = engine.scene?.activeBlueprint;
    const engage = this.isArmadaActive;
    for (let i = 0; i < this.excavators.length; i++) {
      const ex = this.excavators[i];
      if (ex.strikeAnim > 0) ex.strikeAnim = Math.max(0, ex.strikeAnim - dt);
      if (engage) ex.hitCd -= dt;

      let targetB = null;
      let bestScore = -1e9;
      if (engage) for (let ti = 0; ti < this.targets.length; ti++) {
        const t = this.targets[ti];
        if (t.isCollapsed) continue;
        const dp = dist(p.x, p.y, t.cx, t.cy);
        if (dp > 440) continue;
        const isFocused = (this.recentFocusedTarget === t && this.recentFocusTimer > 0) ? 0.65 : 0;
        const damagedBonus = t.hp < t.maxHp ? 0.45 : 0;
        const tierFit = t.hardnessTier <= this.demolitionTier + 1 ? 0.45 : -0.3;
        const slotSpread = ((ti + i) % want === 0) ? 0.22 : 0;
        const sc = (1 - dp / 450) * 0.55 + isFocused + damagedBonus + tierFit + slotSpread;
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
          const hammerDmg = 34 + want * 14;
          this.carveWorldGroundAndProps(nearX, nearY, {
            radiusM: 1.15,
            maxDepthLayers: 3,
            scorchRim: false,
            propRadiusPx: 64,
            propDmg: 85,
            fromX: ex.x,
            fromY: ex.y,
          });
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
      ex.elevM = bp ? (getElevationPxAt(bp, ex.x, ex.y) / PX_PER_UNIT) + 0.105 : 0.105;
    }
  }

  _stepWreckingBalls(dt) {
    const lv = this.wreckingBallLevel;
    const engine = this.engine;
    const p = engine?.player;
    if (lv <= 0 || !p) {
      this.wreckingBalls.length = 0;
      return;
    }
    if (this._wreckGroundCd > 0) this._wreckGroundCd -= dt;

    const engage = this.isArmadaActive;
    const ballCount = lv >= 2 ? 2 : 1;
    const orbitR = engage ? (lv >= 3 ? 112 : 94) : 56;
    const angularSpeed = engage ? (p.activeMount ? 7.0 : 5.6) : 1.8;
    const now = engine.elapsed || 0;
    const bp = engine.scene?.activeBlueprint;

    while (this.wreckingBalls.length < ballCount) {
      this.wreckingBalls.push({ x: p.x, y: p.y, angle: 0, scale: 1.08, elevM: 0.105 });
    }
    if (this.wreckingBalls.length > ballCount) this.wreckingBalls.length = ballCount;

    for (let i = 0; i < ballCount; i++) {
      const wb = this.wreckingBalls[i];
      const ang = now * angularSpeed + i * Math.PI;
      wb.angle = ang;
      wb.x = p.x + Math.cos(ang) * orbitR;
      wb.y = p.y + Math.sin(ang) * orbitR;
      wb.scale = engage ? (lv >= 3 ? 1.32 : 1.08) : 0.86;
      wb.elevM = bp ? (getElevationPxAt(bp, wb.x, wb.y) / PX_PER_UNIT) + 0.105 : 0.105;

      if (!engage) continue;
      const hitRadius = lv >= 3 ? 38 : 30;

      // Orbiting Wrecking Balls effortlessly smash voxel trees, lamps, hydrants & balustrades in their sweep!
      if (this._wreckGroundCd <= 0) {
        const smashed = getActiveVoxelProps()?.damagePropsInRadius(wb.x, wb.y, hitRadius + 16, 75, {
          fromX: p.x,
          fromY: p.y,
          engine,
          vfx: this._ensureVfx3D(),
        }) || 0;
        if (smashed > 0) {
          this._wreckGroundCd = 0.08;
          engine.audio?.playWreckingBallClang?.();
        }
      }

      for (let ti = 0; ti < this.targets.length; ti++) {
        const t = this.targets[ti];
        if (t.isCollapsed) continue;
        if (pointToAabbDist(wb.x, wb.y, t.minX, t.maxX, t.minY, t.maxY) <= hitRadius) {
          const lastAt = this._wreckHitCooldown.get(t.uid) || -99;
          if (now - lastAt >= 0.22) {
            this._wreckHitCooldown.set(t.uid, now);
            engine.audio?.playWreckingBallClang?.();
            this.carveWorldGroundAndProps(wb.x, wb.y, {
              radiusM: 1.05,
              maxDepthLayers: 2,
              scorchRim: false,
              propRadiusPx: 54,
              propDmg: 80,
              fromX: p.x,
              fromY: p.y,
            });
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

  _triggerChainArcBounce(sourceTarget, baseDmg, hitX, hitY) {
    const lv = this.chainArcLevel;
    const engine = this.engine;
    if (lv <= 0 || !engine) return;
    const maxJumps = 2 + lv;
    const dmgRatio = 0.42 + lv * 0.12;
    const candidates = [];
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t === sourceTarget || t.isCollapsed) continue;
      const d = dist(hitX, hitY, t.cx, t.cy);
      if (d <= 360) candidates.push({ t, d });
    }
    if (candidates.length === 0) return;
    candidates.sort((a, b) => a.d - b.d);
    const picked = candidates.slice(0, maxJumps);
    engine.audio?.playChainArc?.();
    this._advanceBounty('chain', 1);
    for (let k = 0; k < picked.length; k++) {
      const nt = picked[k].t;
      engine.effects?.push({
        kind: 'shockwave', x: nt.cx, y: nt.cy, zPx: 22, radius: 92, color: '#2DD4BF', life: 0.24, maxLife: 0.24,
      });
      this._applyStructuralDamage(nt, Math.max(12, Math.round(baseDmg * dmgRatio)), nt.cx, nt.cy, {
        source: 'chain_arc',
        rawDirect: true,
        chainDepth: 1,
        fromX: hitX,
        fromY: hitY,
      });
    }
  }

  _detonateAllC4() {
    const engine = this.engine;
    const lv = this.remoteC4Level;
    if (!engine || lv <= 0 || this._c4Charges.length === 0) return;
    const charges = this._c4Charges.splice(0, this._c4Charges.length);
    this._c4AutoDetonateTimer = Math.max(2.8, 4.5 / this.toolHasteMult);
    engine.audio?.playC4Detonate?.();
    engine.shake?.add?.(0.45);
    this._advanceBounty('chain', charges.length);
    for (let i = 0; i < charges.length; i++) {
      const c = charges[i];
      const t = c.target;
      if (!t || t.isCollapsed) continue;
      const burned = (t._burnTimer || 0) > 0;
      const c4Dmg = (135 + lv * 75) * (burned ? 2.0 : 1.0);
      triggerPixelExplosion(engine, {
        x: c.x, y: c.y, radius: 112 + lv * 16, damage: 0,
        fromPlayer: true, fromEnemy: false,
        coreColor: '#FEF08A', fireColor: burned ? '#F43F5E' : '#FB923C', smokeColor: '#1E293B',
        label: i === 0 ? (burned ? 'C4 熔融双倍殉爆!!' : '遥控 C4 同步起爆!') : null,
        chainDepth: 2,
      });
      this._applyStructuralDamage(t, c4Dmg, c.x, c.y, {
        source: 'remote_c4',
        isFinisher: true,
        chainDepth: 1,
        fromX: c.x,
        fromY: c.y,
      });
      this._applyCollapseCrushToEnemies(c.x, c.y, 118, c4Dmg * 0.7);
    }
  }

  _stepRemoteC4(dt) {
    if (this.remoteC4Level <= 0 || this._c4Charges.length === 0) return;
    this._c4AutoDetonateTimer -= dt;
    if (this._c4AutoDetonateTimer <= 0) {
      this._detonateAllC4();
    }
  }

  _stepPlasmaCutter(dt) {
    const lv = this.plasmaCutterLevel;
    const engine = this.engine;
    const p = engine?.player;
    if (lv <= 0 || !p || !this.isArmadaActive) return;
    this._plasmaCutterCd -= dt;
    if (this._plasmaCutterCd > 0) return;
    const target = this._resolveFocusedTargetForHud() || this.findNearestBuildingForAttack(p.x, p.y, p.aimAngle || 0, 290);
    if (!target) {
      this._plasmaCutterCd = 0.6;
      return;
    }
    this._plasmaCutterCd = Math.max(2.0, (4.6 - (lv - 1) * 0.7) / this.toolHasteMult);
    target._burnTimer = 5.0;
    const nearX = clamp(p.x, target.minX, target.maxX);
    const nearY = clamp(p.y, target.minY, target.maxY);
    engine.audio?.playPlasmaCutter?.();
    engine.effects?.push({
      kind: 'shockwave', x: nearX, y: nearY, zPx: 14, radius: 118, color: '#FB923C', life: 0.34, maxLife: 0.34,
    });
    this._advanceBounty('chain', 1);
    this.carveWorldGroundAndProps(nearX, nearY, {
      radiusM: 1.45, maxDepthLayers: 4, scorchRim: true, propRadiusPx: 96, propDmg: 120, fromX: p.x, fromY: p.y,
    });
    this._applyStructuralDamage(target, 120 + lv * 65, nearX, nearY, {
      source: 'plasma_cutter', isFinisher: true, fromX: p.x, fromY: p.y,
    });
  }

  _stepRailDriver(dt) {
    const lv = this.railDriverLevel;
    const engine = this.engine;
    const p = engine?.player;
    if (lv <= 0 || !p || !this.isArmadaActive) return;
    this._railDriverCd -= dt;
    if (this._railDriverCd > 0) return;
    const ang = p.aimAngle || 0;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const hitTargets = [];
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      const dx = t.cx - p.x;
      const dy = t.cy - p.y;
      const proj = dx * cosA + dy * sinA;
      if (proj < 20 || proj > 440) continue;
      const perp = Math.abs(-dx * sinA + dy * cosA);
      if (perp <= Math.max(t.w, t.d) * 0.52 + 46) hitTargets.push({ t, proj });
    }
    if (hitTargets.length === 0) {
      this._railDriverCd = 0.7;
      return;
    }
    this._railDriverCd = Math.max(2.4, (5.4 - (lv - 1) * 0.8) / this.toolHasteMult);
    hitTargets.sort((a, b) => a.proj - b.proj);
    engine.audio?.playRailDriver?.();
    engine.shake?.add?.(0.38);
    this._advanceBounty('chain', 1);
    const railDmg = 170 + lv * 95;
    for (let k = 0; k < Math.min(4, hitTargets.length); k++) {
      const t = hitTargets[k].t;
      engine.effects?.push({
        kind: 'shockwave', x: t.cx, y: t.cy, zPx: 24, radius: 108, color: '#7DD3FC', life: 0.28, maxLife: 0.28,
      });
      this._applyStructuralDamage(t, railDmg, t.cx, t.cy, {
        source: 'rail_driver', ignoreHardness: true, isFinisher: true, fromX: p.x, fromY: p.y,
      });
    }
    for (const e of engine.enemies || []) {
      if (e.hp <= 0) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const proj = dx * cosA + dy * sinA;
      const perp = Math.abs(-dx * sinA + dy * cosA);
      if (proj >= 0 && proj <= 440 && perp <= 56) {
        engine._damageEnemy?.(e, Math.round(railDmg * (p.atkMult || 1)), {
          isCrit: true, knockForce: 420, fromX: p.x, fromY: p.y, word: '电磁贯通!', poiseDmg: 85,
        });
      }
    }
  }

  _stepSingularityVortex(dt) {
    const lv = this.singularityLevel;
    const engine = this.engine;
    const p = engine?.player;
    if (lv <= 0 || !p || !this.isArmadaActive) return;
    this._singularityCd -= dt;
    if (this._singularityCd > 0) return;
    const near = this.findNearestBuildingForAttack(p.x, p.y, p.aimAngle || 0, 340);
    if (!near) {
      this._singularityCd = 0.8;
      return;
    }
    this._singularityCd = Math.max(3.2, (7.0 - (lv - 1) * 1.1) / this.toolHasteMult);
    const vx = near.cx;
    const vy = near.cy;
    engine.audio?.playSingularityVortex?.();
    engine.shake?.add?.(0.50);
    this._advanceBounty('chain', 1);
    engine.effects?.push({
      kind: 'shockwave', x: vx, y: vy, zPx: 18, radius: 220 + lv * 30, color: '#E879F9', life: 0.55, maxLife: 0.55,
    });
    const radius = 210 + lv * 34;
    const implosionDmg = 185 + lv * 110;
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.isCollapsed) continue;
      if (pointToAabbDist(vx, vy, t.minX, t.maxX, t.minY, t.maxY) <= radius) {
        this._applyStructuralDamage(t, implosionDmg, t.cx, t.cy, {
          source: 'singularity', isFinisher: true, fromX: vx, fromY: vy,
        });
      }
    }
    for (const e of engine.enemies || []) {
      if (e.hp <= 0) continue;
      const d = dist(vx, vy, e.x, e.y);
      if (d <= radius + 60) {
        e.x += (vx - e.x) * 0.55;
        e.y += (vy - e.y) * 0.55;
        engine._damageEnemy?.(e, Math.round(implosionDmg * 0.8 * (p.atkMult || 1)), {
          isCrit: true, knockForce: 60, fromX: vx, fromY: vy, word: '引力坍缩!', poiseDmg: 95,
        });
      }
    }
    this.vfx3D?.sweepGoldInRadius?.(vx, vy, radius * 2.2, (val, gx, gy, isCrate) => this.addGoldBullion(val, gx, gy, { isCrate }));
  }

  _stepOrbitalDragonCannon(dt) {
    const lv = this.orbitalLaserLevel;
    const engine = this.engine;
    const p = engine?.player;
    if (this.orbitalStrike.timer > 0) {
      this.orbitalStrike.timer = Math.max(0, this.orbitalStrike.timer - dt);
    }
    if (lv <= 0 || !p || !this.isArmadaActive) return;

    this.orbitalStrike.cooldown -= dt;
    if (this.orbitalStrike.cooldown > 0) return;

    const interval = Math.max(2.6, (6.8 - (lv - 1) * 1.2) / this.toolHasteMult);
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
    this.orbitalStrike.elevM = 0.105;
    this.orbitalStrike.maxTimer = 0.68;
    this.orbitalStrike.timer = 0.68;
    this.orbitalStrike.scale = 1.05 + lv * 0.24;

    engine.audio?.playOrbitalLaser?.();
    engine.shake?.add?.(0.72);
    engine.effects?.push({
      kind: 'shockwave', x: tx, y: ty, zPx: 18, radius: 195, color: '#FACC15', life: 0.45, maxLife: 0.45,
    });

    // Orbital Dragon Laser burns a deep scorched crater into the plaza/street around the target!
    this.carveWorldGroundAndProps(tx, ty, {
      radiusM: 2.6 + lv * 0.4,
      maxDepthLayers: 7,
      scorchRim: true,
      propRadiusPx: 165,
      propDmg: 220,
      fromX: tx,
      fromY: ty,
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

    if ((p.elevationPx || 0) < -2.0) {
      this.craterNitroTimer = 2.6;
      return;
    }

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

    const pMove = this.engine.player;
    if (pMove && (Math.hypot(pMove.vx || 0, pMove.vy || 0) > 18 || (pMove.dashTimer || 0) > 0)) {
      this.markPlayerActive(6.5);
    } else if (this.commandActiveTimer > 0) {
      this.commandActiveTimer = Math.max(0, this.commandActiveTimer - dt);
    }

    if (this._deflectToastCd > 0) this._deflectToastCd = Math.max(0, this._deflectToastCd - dt);
    if (this._goldVeinToastCd > 0) this._goldVeinToastCd = Math.max(0, this._goldVeinToastCd - dt);
    if (this._gasPipeToastCd > 0) this._gasPipeToastCd = Math.max(0, this._gasPipeToastCd - dt);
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

    // Step underground pressurized gas main chain explosions!
    getActiveVoxelTerrain()?.update(dt, {
      onGasPipeGeyserBlast: (bx, by) => this._handleUndergroundGasPipeGeyserBlast(bx, by),
    });

    this.checkPlayerBulldozerRam(dt);
    this._stepCraterNitroBoost(dt);
    this._stepCircularIslandEnemies(dt);

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.hitFlashTimer > 0) t.hitFlashTimer = Math.max(0, t.hitFlashTimer - dt);
      if (t._weakpointTimer > 0) t._weakpointTimer = Math.max(0, t._weakpointTimer - dt);
      if (t._burnTimer > 0) t._burnTimer = Math.max(0, t._burnTimer - dt);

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
    this._stepPlasmaCutter(dt);
    this._stepRailDriver(dt);
    this._stepRemoteC4(dt);
    this._stepSingularityVortex(dt);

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
    const overclocks = this.getOverclockSnapshots();
    const affordableOverclockCount = overclocks.filter((o) => o.canAfford).length;
    const affordableBlueprintCount = blueprints.filter((b) => b.canAfford).length + affordableOverclockCount;
    const canAffordAnyBlueprint = affordableBlueprintCount > 0;
    const totalDem = this.state.totalDemolished || 0;
    const lifeGold = this.state.lifetimeGold || 0;
    const upgrades = this.getUpgradeSnapshots();
    const prestigePreview = this.getPrestigePreview();

    const b = this.state.bounty || this._createBountyForTier(1);
    const bounty = {
      tier: b.tier || 1,
      kind: b.kind || 'demolish',
      label: b.label || '夷平 3 栋建筑',
      progress: Math.min(b.target || 1, b.progress || 0),
      target: Math.max(1, b.target || 1),
      pct: clamp(((b.progress || 0) / Math.max(1, b.target || 1)) * 100, 0, 100),
      permitReward: b.permitReward || 1,
    };

    let nextGoalHint = '';
    if (affordableBlueprintCount > 0) {
      nextGoalHint = `可解锁 ${affordableBlueprintCount} 项蓝图新工具`;
    } else if (prestigePreview.ready) {
      nextGoalHint = `可镀金转生 → ${prestigePreview.nextMultText} (+${prestigePreview.permitGain}批文)`;
    } else {
      const nextUpg = upgrades.find((u) => u.unlocked && !u.isMax && u.canAfford);
      if (nextUpg) {
        nextGoalHint = `可升级【${nextUpg.name}】`;
      } else if (this.demolitionTier < 6) {
        const nextTierMeta = HARDNESS_TIER_META[this.demolitionTier + 1];
        nextGoalHint = `升破拆威力破防 ${nextTierMeta.tag} ${nextTierMeta.name}`;
      } else {
        nextGoalHint = '向岛心万层通天巨塔总攻!';
      }
    }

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
    const valuationMultText = vm >= 1000 ? `${fmtCompactNum(vm)}x` : `${vm.toFixed(2)}x`;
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
      affordableBlueprintCount,
      canAffordAnyBlueprint,
      bounty,
      nextGoalHint,
      prestigePreview,
      demolitionTier: this.demolitionTier,
      tierTag: tierMeta.tag,
      tierName: tierMeta.name,
      tierColor: tierMeta.color,
      canRebuild: damagedCount > 0,
      prestigeReady: this.sessionCollapsedCount >= 4,
      showBlueprintBtn: totalDem >= 2 || this.totalBlueprintLevels > 0 || (this.state.cityPrestigeLevel || 0) > 0 || affordableBlueprintCount > 0,
      showPrestigeBtn: this.sessionCollapsedCount >= 4 || (this.state.cityPrestigeLevel || 0) > 0,
      showRankBtn: totalDem >= 2 || lifeGold >= 80,
      armadaStandby: Boolean(this.armadaStandby),
      armadaActive: Boolean(this.isArmadaActive),
      hasAnyArmada: (this.state.upgrades.drones || 0) > 0 || this.orbitalLaserLevel > 0 || this.plasmaCutterLevel > 0 || this.railDriverLevel > 0 || this.singularityLevel > 0,
      focusedTarget,
      upgrades,
      blueprints,
      overclocks,
      affordableOverclockCount,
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
