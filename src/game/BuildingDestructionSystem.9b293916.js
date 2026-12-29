/**
 * BuildingDestructionSystem — 【云海市 · 黄金湾】增量经济 + T1–T6 建筑硬度克制 + Jenga 摩天巨塔逐层坍塌核心系统
 *
 * 核心爽感循环（Incremental + Destructible 3D City）：
 * 1. T1–T6 六级建筑结构硬度体系：
 *    - `T1 砖木街铺`（2F 里弄/商铺）-> `T2 商业洋楼`（3F ArtDeco 商厦）-> `T3 钢筋银行`（4F 黄金堤金融楼/重工分部）
 *    - `T4 黄金地标`（万国金库大饭店 / 哥特金钟楼 / 双角传媒塔）
 *    - `T5 天穹摩天`（天穹全息星盘总塔 / 双子连廊钻石金库大厦 / 万法七层藏经塔）
 *    - `T6 财阀要塞`（苏氏天穹重工电磁炮主塔）
 *    - 当玩家破拆等级 `demolitionTier >= 建筑等级` 时造成全额+碾压倍增伤害，碎砖横飞；越级强拆则触发金属弹刀火花与硬度提示！
 * 2. Jenga 摩天巨塔逐层抽积木物理坍塌：
 *    - 6 座程序化地标每层切片（`SLICE_HEIGHT_M = 2.60m`）独立承重计血：半血以下自动倾斜并挂载 `Mod_Rubble_TiltedCrackSlice` 发光裂纹构件；
 *    - 任意夹层被打爆瞬间隐藏，上方所有塔身与塔冠受真实重力下坠（`dropVy`）重重砸落在下层并发出巨响震屏，其中 `GoldVault` 金库夹层爆出 **3.5 倍 3D 金砖喷泉**！
 *    - 全塔清空后切换为 `Mod_Rubble_PancakeSlabs` + `Mod_Rubble_CraterGoldPlinth` 废墟弹坑，动态禁用建筑碰撞体，允许主角/坐骑直接碾过废墟，并砸扁周围反派！
 * 3. 四槽位实时增量升级 + 3D 自动破拆无人机 + 城市镀金重建（Prestige Reset）：
 *    - `[1] 破拆重锤`（提升 T1->T6 破拆等级、结构伤害倍率、冲刺/坐骑推土机撞楼 & 战斗攻击加成）
 *    - `[2] 黑卡磁暴`（全屏金砖真空磁吸半径 175px->735px + 拆楼冲击波溅射范围）
 *    - `[3] 破拆无人机`（召唤 1..6 架 3D 黑金无人机全自动巡航激光拆楼/打怪，提供滚雪球每秒金砖收益）
 *    - `[4] 财阀溢价`（金砖估值倍率指数飙升）+ `[G] 镀金重建城市`（一键重建全城废墟并永久叠加 +50% 房产估值！）
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { clamp, dist } from './PhysicsCollision.15d82c79.js';
import { getActiveProceduralLandmarks } from '../render3d/world/ProceduralLandmarkAssembler3D.9dc54c08.js';
import {
  mountShanghaiGlbAsset,
  getShanghaiHydrationGeneration,
} from '../render3d/models/BlenderShanghaiLandmarks3D.12ba2820.js';
import { VoxelRubbleLoot3D } from '../render3d/world/VoxelRubbleLoot3D.80d9598b.js';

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

function pointToAabbDist(px, py, minX, maxX, minY, maxY) {
  const cx = clamp(px, minX, maxX);
  const cy = clamp(py, minY, maxY);
  return Math.hypot(px - cx, py - cy);
}

export class BuildingDestructionSystem {
  constructor(engine) {
    this.engine = engine;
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

    // Rolling 3-second Gold Bullion / sec income meter
    this._incomeBuckets = [];
    this.incomePerSec = 0;

    // Live autonomous 3D Demolition Drones state
    this.drones = [];

    // 3D InstancedMesh Rubble + Gold Bullion + Drone renderer (attached lazily once hd2d.vfxGroup exists)
    this.vfx3D = this.engine?.hd2d?.vfxGroup
      ? new VoxelRubbleLoot3D(this.engine.hd2d.vfxGroup)
      : null;
  }

  _defaultState() {
    return {
      goldBullion: 0,
      lifetimeGold: 0,
      totalDemolished: 0,
      cityPrestigeLevel: 0,
      upgrades: {
        power: 1,
        magnet: 1,
        drones: 0,
        valuation: 1,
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
        upgrades: {
          power: clamp(Math.floor(Number(parsed.upgrades?.power) || 1), 1, 12),
          magnet: clamp(Math.floor(Number(parsed.upgrades?.magnet) || 1), 1, 10),
          drones: clamp(Math.floor(Number(parsed.upgrades?.drones) || 0), 0, 10),
          valuation: clamp(Math.floor(Number(parsed.upgrades?.valuation) || 1), 1, 12),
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
      // Ignore quota / sandbox storage errors
    }
  }

  // ==================== DERIVED INCREMENTAL STATS ====================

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
    return 1 + (lv - 1) * 0.08;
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

  get goldValueMult() {
    const lv = this.state.upgrades.valuation || 1;
    const prestigeMult = 1 + (this.state.cityPrestigeLevel || 0) * 0.50;
    return Math.pow(1.42, lv - 1) * prestigeMult;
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
    this.vfx3D?.clear();
  }

  // ==================== WORLD INDEXING (58+ MODULAR BUILDINGS + 6 PROCEDURAL MEGA-LANDMARKS) ====================

  syncWithWorld() {
    const engine = this.engine;
    if (!engine) return;
    const bm = engine.hd2d?.builder?.buildingManager;
    const bList = bm?.buildings || [];
    const lList = engine._sceneBaseId?.() === 'ep01_dragon_king' ? (getActiveProceduralLandmarks() || []) : [];
    const seq = engine._worldBuildSeq || 0;

    if (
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
    // Re-enable all obstacles cleanly on fresh world bind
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
        heightPx: Math.min(360, Math.round((rec.totalHeightM || 18) * PX_PER_UNIT * 0.58)),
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

  // ==================== UPGRADE PURCHASES & CITY PRESTIGE REBUILD ====================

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
        statText = lv === 0 ? '未部署' : `${this.droneCount}架 · ${this.droneOverclockMult.toFixed(1)}x`;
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
        x: p.x,
        y: p.y - 46,
        text: toast,
        color: def.accent,
        scale: 1.28,
        life: 1.05,
        maxLife: 1.05,
      });
      engine.effects?.push({
        kind: 'shockwave',
        x: p.x,
        y: p.y,
        zPx: p.elevationPx || 0,
        radius: 118,
        color: def.accent,
        life: 0.30,
        maxLife: 0.30,
      });
    }
    engine?._emitHud?.();
    return true;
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
   * One-click City Gilded Prestige Rebuild ("城市镀金重建"):
   * Restores all demolished/damaged buildings & landmarks immediately; if >= 5 buildings were demolished this cycle,
   * permanently compounds City Prestige Valuation by +50%!
   */
  triggerCityPrestigeRebuild() {
    this.syncWithWorld();
    const damagedOrCollapsed = this.targets.filter((t) => t.isCollapsed || t.hp < t.maxHp);
    if (damagedOrCollapsed.length === 0) return false;

    const earnedPrestige = this.sessionCollapsedCount >= 5;
    if (earnedPrestige) {
      this.state.cityPrestigeLevel = (this.state.cityPrestigeLevel || 0) + 1;
      this._saveState();
    }
    this.sessionCollapsedCount = 0;

    for (const t of damagedOrCollapsed) {
      this._restoreTarget(t);
    }

    const engine = this.engine;
    if (engine?.player) {
      // Safely push player clear of newly restored walls
      engine._resolveObstacleCollisions?.(engine.player);
      engine.audio?.playUltimate?.();
      engine.shake?.add?.(0.55);
      engine.screenFx?.trigger?.('fever');
      const multTxt = (1 + this.state.cityPrestigeLevel * 0.5).toFixed(1);
      const bannerTitle = earnedPrestige
        ? `城市镀金重建 · 财阀估值永续提升至 ${multTxt}x!`
        : '全城建筑已翻新重建 · 继续破拆收割金砖!';
      engine.callbacks?.onActBanner?.(
        bannerTitle,
        `已恢复 ${damagedOrCollapsed.length} 栋建筑与摩天地标 · 当前破拆等级 T${this.demolitionTier}`
      );
      engine.effects?.push({
        kind: 'shockwave',
        x: engine.player.x,
        y: engine.player.y,
        zPx: engine.player.elevationPx || 0,
        radius: 360,
        color: '#FACC15',
        life: 0.48,
        maxLife: 0.48,
      });
    }
    engine?._emitHud?.();
    return true;
  }

  _restoreTarget(target) {
    target.isCollapsed = false;
    target.damagedVisual = false;
    target.collapseAnim = 0;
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
        if (s.crackNode) {
          s.crackNode.visible = false;
        }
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
      if (target.rubbleGroup) {
        target.rubbleGroup.visible = false;
      }
    }
  }

  // ==================== GOLD COLLECTION & INCOME METER ====================

  addGoldBullion(amount, worldX = null, worldY = null, { silent = false } = {}) {
    const val = Math.max(1, Math.round(amount));
    this.state.goldBullion += val;
    this.state.lifetimeGold += val;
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

  /**
   * Finds the best nearby intact building within `rangePx` for soft auto-aim or pushing-against-wall auto-attack!
   */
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
        // Allow seamless walk-in through open South doorways unless player attacks manually or rams!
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

  /**
   * Applies melee cone demolition damage to any building/landmark intersecting the swing!
   */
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

  /**
   * Applies radial blast demolition damage from explosions, grenades, or ultimates!
   */
  applyExplosionDemolition(x, y, radiusPx, rawBlastDmg) {
    if (this.engine?.hd2d?.builder?.multiFloorInterior?.isActive?.()) return 0;
    this.syncWithWorld();
    const effRadius = radiusPx * this.blastSplashMult;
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
          source: 'explosion',
          isFinisher: true,
        });
        hitCount += 1;
      }
    }
    return hitCount;
  }

  /**
   * Applies projectile impact damage when a player bullet/sword-wave/black-card hits a building obstacle!
   */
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

  /**
   * Bulldozer Dash / Mount Sprinting Ramming (`Lv.2+ 破拆重锤` unlocked!):
   * Dashing or sprinting on a mount right into a building slams heavy structural damage into its facade!
   */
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

  // ==================== CORE HARDNESS GATING & JENGA MULTI-STAGE COLLAPSE ====================

  _applyStructuralDamage(target, baseRawDmg, hitX, hitY, opts = {}) {
    if (!target || target.isCollapsed) return;
    const engine = this.engine;
    const vfx = this._ensureVfx3D();
    const pTier = this.demolitionTier;
    const bTier = target.hardnessTier;
    const tierDiff = pTier - bTier;

    let tierMult = 1.0;
    let resisted = false;
    let heavilyDeflected = false;
    if (tierDiff >= 0) {
      // Crush bonus when player's demolition hammer exceeds building hardness!
      tierMult = 1.0 + tierDiff * 0.30;
    } else if (tierDiff === -1) {
      tierMult = 0.40;
      resisted = true;
    } else {
      tierMult = 0.12;
      resisted = true;
      heavilyDeflected = true;
    }

    const finalDmg = Math.max(1, Math.round(baseRawDmg * this.structDmgMult * tierMult));
    target.hitFlashTimer = 0.22;
    this.recentFocusedTarget = target;
    this.recentFocusTimer = 3.6;

    if (heavilyDeflected) {
      if (opts.source !== 'drone') {
        engine?.audio?.playArmorDeflect?.();
        if (this._deflectToastCd <= 0) {
          this._deflectToastCd = 0.95;
          const reqMeta = HARDNESS_TIER_META[bTier];
          engine?.floatTexts?.push({
            x: hitX,
            y: hitY - 38,
            text: `硬度压制! 需【${reqMeta.tag} 破拆重锤】`,
            color: reqMeta.color,
            scale: 1.08,
            life: 0.9,
            maxLife: 0.9,
          });
        }
      }
    } else if (opts.source !== 'drone') {
      engine?.audio?.playBuildingHit?.(bTier, tierDiff > 0 || opts.isFinisher);
      if (resisted && this._deflectToastCd <= 0) {
        this._deflectToastCd = 1.35;
        const reqMeta = HARDNESS_TIER_META[bTier];
        engine?.floatTexts?.push({
          x: hitX,
          y: hitY - 34,
          text: `越级强拆 40% (升 ${reqMeta.tag} 破拆翻倍!)`,
          color: '#FBBF24',
          scale: 0.98,
          life: 0.85,
          maxLife: 0.85,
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

    // Chip rubble + instant micro gold bar drop on strong hits!
    if (vfx && dmg >= 8) {
      vfx.spawnRubbleBurst({
        x: hitX,
        y: hitY,
        zM: 1.35,
        count: opts.isFinisher ? 8 : 4,
        spreadPx: 28,
        speedMult: 0.85,
      });
      if (!opts.noChipGold && Math.random() < (opts.source === 'drone' ? 0.45 : 0.72)) {
        const chipVal = Math.max(1, Math.round(target.baseGold * 0.14 * this.goldValueMult));
        vfx.spawnGoldFountain({
          x: hitX,
          y: hitY,
          zM: 1.2,
          barCount: 1,
          totalValue: chipVal,
          fountainBoost: 0.82,
        });
      }
    }

    // Half-HP Structural Tilt & Crack Stage
    if (!target.damagedVisual && target.hp > 0 && target.hp <= target.maxHp * 0.52) {
      target.damagedVisual = true;
      if (entry?.upperCutaway) {
        entry.upperCutaway.rotation.z = ((target.cx | 0) % 2 === 0 ? 1 : -1) * 0.045;
      }
      engine?.effects?.push({
        kind: 'dust_puff',
        x: target.cx,
        y: target.cy,
        zPx: 36,
        size: 46,
        color: '#CBD5E1',
        life: 0.36,
        maxLife: 0.36,
      });
    }

    // 0 HP Total Collapse into Blender Modular Rubble (`Mod_Rubble_PancakeSlabs` + `Mod_Rubble_CraterGoldPlinth`)!
    if (target.hp <= 0) {
      this._collapseRegularBuilding(target, vfx);
    }
  }

  _collapseRegularBuilding(target, vfx) {
    const engine = this.engine;
    target.isCollapsed = true;
    target.collapseAnim = 0.01;
    target.rebuildTimer = 46.0;
    this.sessionCollapsedCount += 1;
    this.state.totalDemolished += 1;
    this._saveState();

    // Dynamic O(1) Collider Release -> Flattened Ruin is 100% Walkable & Drivable!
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

    // Erupt 3D Voxel Debris Cloud + Gold Bullion Jackpot Fountain!
    const payout = Math.max(8, Math.round(target.baseGold * this.goldValueMult));
    const barCount = clamp(7 + target.hardnessTier * 5, 8, 26);
    if (vfx) {
      vfx.spawnRubbleBurst({
        x: target.cx,
        y: target.cy,
        zM: 2.2,
        count: 26 + target.hardnessTier * 8,
        spreadPx: Math.max(target.w, target.d) * 0.65,
        speedMult: 1.18,
        preferGlass: target.hardnessTier >= 3,
      });
      vfx.spawnGoldFountain({
        x: target.cx,
        y: target.cy,
        zM: 1.8,
        barCount,
        totalValue: payout,
        spreadPx: Math.min(target.w, target.d) * 0.55,
        fountainBoost: 1.16,
      });
    } else {
      // Headless / 2D fallback direct credit
      this.addGoldBullion(payout, target.cx, target.cy, { silent: true });
    }

    engine?.audio?.playBuildingCollapse?.(0.75 + target.hardnessTier * 0.15);
    engine?.shake?.add?.(0.45 + target.hardnessTier * 0.12);
    engine?.scene?.stampDecal?.('crater', target.cx, target.cy);
    engine?.effects?.push({
      kind: 'shockwave',
      x: target.cx,
      y: target.cy,
      zPx: 12,
      radius: Math.max(target.w, target.d) * 0.85,
      color: '#FACC15',
      life: 0.38,
      maxLife: 0.38,
    });
    engine?.floatTexts?.push({
      x: target.cx,
      y: target.cy - 44,
      text: `夷平【${target.title}】+${payout} 金砖!`,
      color: '#FACC15',
      scale: 1.24,
      life: 1.15,
      maxLife: 1.15,
    });

    // Crush nearby villains under falling masonry!
    this._applyCollapseCrushToEnemies(target.cx, target.cy, Math.max(target.w, target.d) * 0.78 + 52, 135 * target.hardnessTier);
  }

  /**
   * Jenga Floor-by-Floor Slice Destruction on the 6 Procedural Mega-Landmarks (`T4–T6`)!
   */
  _damageMegaLandmarkJenga(target, dmg, hitX, hitY, vfx, opts) {
    const engine = this.engine;
    target.hitShakeTimer = 0.24;

    // Pick lowest intact Jenga structural slice first (classic Jenga bottom-extraction!), falling back to Podium when all slices are gone!
    let activeSlice = null;
    for (let i = 0; i < target.sliceStates.length; i++) {
      if (!target.sliceStates[i].destroyed) {
        activeSlice = target.sliceStates[i];
        break;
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
        x: hitX,
        y: hitY,
        zM: Math.min(8.0, sliceWorldZM),
        count: opts.isFinisher ? 10 : 5,
        spreadPx: 42,
        preferGlass: true,
        preferGold: isVault,
      });
      if (!opts.noChipGold && Math.random() < (isVault ? 0.92 : 0.65)) {
        const chipVal = Math.max(2, Math.round(target.baseGold * 0.12 * activeSlice.lootMultiplier * this.goldValueMult));
        vfx.spawnGoldFountain({
          x: hitX,
          y: hitY,
          zM: Math.min(6.5, sliceWorldZM),
          barCount: isVault ? 3 : 1,
          totalValue: chipVal,
          fountainBoost: 1.05,
        });
      }
    }

    // Half-HP Slice Crack & Lean: Mount `Mod_Rubble_TiltedCrackSlice` right inside the damaged slice!
    if (!activeSlice.crackedMounted && activeSlice.hp > 0 && activeSlice.hp <= activeSlice.maxHp * 0.52 && activeSlice.holder) {
      activeSlice.crackedMounted = true;
      const tiltDir = (activeSlice.index % 2 === 0 ? 1 : -1);
      activeSlice.holder.rotation.z = tiltDir * 0.055;
      const crack = mountShanghaiGlbAsset(activeSlice.holder, 'Mod_Rubble_TiltedCrackSlice', {
        x: 0,
        y: 0,
        z: 0,
        scale: 0.98,
        generationId: getShanghaiHydrationGeneration(),
        castShadow: false,
      });
      activeSlice.crackNode = crack;
    }

    // Slice Shattered -> Trigger Jenga Gravity Drop of ALL Upper Skyscraper Floors & Crown!
    if (activeSlice.hp <= 0) {
      activeSlice.destroyed = true;
      if (activeSlice.holder) activeSlice.holder.visible = false;

      const isVault = activeSlice.kind === 'gold_vault_belt';
      const slicePayout = Math.max(18, Math.round(target.baseGold * activeSlice.lootMultiplier * this.goldValueMult));
      const sliceBars = clamp(Math.round(14 * activeSlice.lootMultiplier), 12, 46);

      if (vfx) {
        vfx.spawnRubbleBurst({
          x: target.cx,
          y: target.cy,
          zM: Math.min(9.5, sliceWorldZM),
          count: isVault ? 48 : 34,
          spreadPx: target.w * 0.65,
          speedMult: 1.32,
          preferGlass: true,
          preferGold: isVault,
        });
        vfx.spawnGoldFountain({
          x: target.cx,
          y: target.cy,
          zM: Math.min(7.5, sliceWorldZM),
          barCount: sliceBars,
          totalValue: slicePayout,
          spreadPx: target.w * 0.58,
          fountainBoost: isVault ? 1.42 : 1.22,
        });
      } else {
        this.addGoldBullion(slicePayout, target.cx, target.cy, { silent: true });
      }

      // Drop all upper slices & crown down by `activeSlice.heightM` under real gravity!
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
      engine?.shake?.add?.(isVault ? 0.78 : 0.58);
      engine?.effects?.push({
        kind: 'shockwave',
        x: target.cx,
        y: target.cy,
        zPx: 24,
        radius: target.w * 0.95,
        color: isVault ? '#FACC15' : '#38BDF8',
        life: 0.42,
        maxLife: 0.42,
      });
      engine?.floatTexts?.push({
        x: target.cx,
        y: target.cy - 62,
        text: isVault
          ? `金库夹层爆破!! 3.5x 金砖喷泉 +${slicePayout}!`
          : `抽爆第 ${activeSlice.index + 2} 层!! 上层塔身轰然下坠 +${slicePayout}!`,
        color: isVault ? '#FDE047' : '#38BDF8',
        scale: isVault ? 1.42 : 1.22,
        life: 1.25,
        maxLife: 1.25,
      });

      this._applyCollapseCrushToEnemies(target.cx, target.cy, target.w * 0.85 + 64, 180);

      // Check if entire mega-landmark (all slices + podium) has been demolished!
      const anyRemaining = !target.podiumState.destroyed || target.sliceStates.some((s) => !s.destroyed);
      if (!anyRemaining) {
        this._collapseEntireMegaLandmark(target, vfx);
      }
    }
  }

  _collapseEntireMegaLandmark(target, vfx) {
    const engine = this.engine;
    const rec = target.record;
    target.isCollapsed = true;
    target.hp = 0;
    target.rebuildTimer = 65.0;
    this.sessionCollapsedCount += 1;
    this.state.totalDemolished += 1;
    this._saveState();

    // Release landmark collider so player & mounts can walk right over the golden vault crater!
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

    const jackpot = Math.max(90, Math.round(target.baseGold * 4.2 * this.goldValueMult));
    if (vfx) {
      vfx.spawnRubbleBurst({
        x: target.cx,
        y: target.cy,
        zM: 3.6,
        count: 64,
        spreadPx: target.w * 0.95,
        speedMult: 1.48,
        preferGlass: true,
        preferGold: true,
      });
      vfx.spawnGoldFountain({
        x: target.cx,
        y: target.cy,
        zM: 2.8,
        barCount: 54,
        totalValue: jackpot,
        spreadPx: target.w * 0.72,
        fountainBoost: 1.55,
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
      `摩天地标轰然倒塌 · 【${target.title}】夷为金库弹坑!`,
      `爆出巨额财阀金砖 +${jackpot.toLocaleString()} · 废墟区域已完全打通可自由通行!`
    );
    this._applyCollapseCrushToEnemies(target.cx, target.cy, target.w * 1.15 + 110, 460);
  }

  _applyCollapseCrushToEnemies(cx, cy, radiusPx, rawCrushDmg) {
    const engine = this.engine;
    if (!engine?.enemies) return;
    const dmg = Math.round(rawCrushDmg * (engine.player?.atkMult || 1));
    for (const e of engine.enemies) {
      if (e.hp <= 0) continue;
      if (dist(cx, cy, e.x, e.y) <= radiusPx + (e.radius || 16)) {
        engine._damageEnemy?.(e, dmg, {
          isCrit: true,
          knockForce: 460,
          fromX: cx,
          fromY: cy,
          word: '坍塌砸扁!!',
          poiseDmg: 95,
        });
      }
    }
  }

  // ==================== AUTONOMOUS 3D DEMOLITION DRONES & PER-FRAME STEP ====================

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
        slot: idx,
        x: p.x + Math.cos(ang) * 72,
        y: p.y + Math.sin(ang) * 56,
        zM: 2.8 + (idx % 2) * 0.65,
        vx: 0,
        vy: 0,
        yaw: ang,
        fireCd: 0.25 + idx * 0.12,
        laserTimer: 0,
        laserTarget: null,
      });
    }
    if (this.drones.length > want) {
      this.drones.length = want;
    }
    if (want === 0) return;

    const pTier = this.demolitionTier;
    const overclock = this.droneOverclockMult;
    const fireInterval = Math.max(0.32, 0.72 / Math.sqrt(overclock));

    for (let i = 0; i < this.drones.length; i++) {
      const dr = this.drones[i];
      if (dr.laserTimer > 0) dr.laserTimer = Math.max(0, dr.laserTimer - dt);
      dr.fireCd -= dt;

      // Pick best nearby building target (preferring buildings <= demolitionTier within 540px of player) or nearby enemy!
      let bestBuilding = null;
      let bestBScore = -1e9;
      for (let ti = 0; ti < this.targets.length; ti++) {
        const t = this.targets[ti];
        if (t.isCollapsed) continue;
        const dPlayer = dist(p.x, p.y, t.cx, t.cy);
        if (dPlayer > 560) continue;
        // Spread drones across multiple nearby buildings slightly using slot hash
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
        if (de < bestEDist) {
          bestEDist = de;
          bestEnemy = e;
        }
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

      const dx = goalX - dr.x;
      const dy = goalY - dr.y;
      const targetVx = clamp(dx * 3.8, -360, 360);
      const targetVy = clamp(dy * 3.8, -360, 360);
      dr.vx += (targetVx - dr.vx) * Math.min(1, dt * 7.5);
      dr.vy += (targetVy - dr.vy) * Math.min(1, dt * 7.5);
      dr.x += dr.vx * dt;
      dr.y += dr.vy * dt;
      dr.zM += (goalZM - dr.zM) * Math.min(1, dt * 4.5);

      if (Math.hypot(dr.vx, dr.vy) > 12) {
        dr.yaw = Math.atan2(dr.vy, dr.vx);
      }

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
          this._applyStructuralDamage(bestBuilding, 24 * overclock, hitX, hitY, {
            source: 'drone',
            isFinisher: false,
          });
        } else if (bestEnemy) {
          dr.yaw = Math.atan2(bestEnemy.y - dr.y, bestEnemy.x - dr.x);
          dr.laserTimer = 0.18;
          dr.laserTarget = { x: bestEnemy.x, y: bestEnemy.y, zM: 1.1 };
          engine.audio?.playDroneLaser?.();
          const eDmg = Math.max(8, Math.round(18 * overclock * (p.atkMult || 1)));
          engine._damageEnemy?.(bestEnemy, eDmg, {
            isCrit: false,
            knockForce: 45,
            fromX: dr.x,
            fromY: dr.y,
            poiseDmg: 8,
          });
        }
      }
    }
  }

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

    // Update rolling 3-second Gold Bullion / sec meter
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
      }
    }

    // 1. Bulldozer Dash / Mount Ramming Check
    this.checkPlayerBulldozerRam();

    // 2. Step Building Collapse Sink Animations, Jenga Gravity Floor Drops & Auto-Rebuild Cooldowns
    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (t.hitFlashTimer > 0) t.hitFlashTimer = Math.max(0, t.hitFlashTimer - dt);

      if (t.kind === 'building') {
        if (t.isCollapsed && t.collapseAnim > 0 && t.collapseAnim < 1) {
          t.collapseAnim = Math.min(1, t.collapseAnim + dt * 3.1);
          const e = t.entry;
          if (e) {
            const dropY = -t.collapseAnim * 3.4;
            if (e.upperCutaway) {
              e.upperCutaway.position.y = dropY * 1.25;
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

        // Step Jenga Gravity Free-Fall for Upper Skyscraper Slices & Crown!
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
                  s.dropVy = Math.abs(s.dropVy) * 0.18; // Micro structural bounce on slam!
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

      // Optional background auto-rebuild timer so city stays alive even without manual rebuild click
      if (t.isCollapsed && t.rebuildTimer > 0) {
        t.rebuildTimer -= dt;
        if (t.rebuildTimer <= 0) {
          const p = this.engine.player;
          // Wait until player is not standing directly inside the footprint before popping building back up
          const playerInside = p && pointToAabbDist(p.x, p.y, t.minX - 18, t.maxX + 18, t.minY - 18, t.maxY + 18) < 12;
          if (playerInside) {
            t.rebuildTimer = 2.5;
          } else {
            this._restoreTarget(t);
          }
        }
      }
    }

    // 3. Step Autonomous 3D Demolition Drones
    this._stepDemolitionDrones(dt);

    // 4. Step & Upload Single-DrawCall 3D Rubble + Gold Bullion Magnet Storm + Drone Rigs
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
        onCollectGold: (val, gx, gy) => this.addGoldBullion(val, gx, gy),
      });
    }
  }

  // ==================== 2D HUD & PROJECTED BUILDING HARDNESS/HP OVERLAYS ====================

  getHudState() {
    const tierMeta = HARDNESS_TIER_META[this.demolitionTier] || HARDNESS_TIER_META[1];
    const damagedCount = this.targets.filter((t) => t.isCollapsed || t.hp < t.maxHp).length;
    return {
      goldBullion: this.state.goldBullion,
      incomePerSec: this.incomePerSec,
      totalDemolished: this.state.totalDemolished,
      sessionCollapsedCount: this.sessionCollapsedCount,
      cityPrestigeLevel: this.state.cityPrestigeLevel,
      valuationMultText: `${(1 + this.state.cityPrestigeLevel * 0.5).toFixed(1)}x`,
      demolitionTier: this.demolitionTier,
      tierTag: tierMeta.tag,
      tierName: tierMeta.name,
      tierColor: tierMeta.color,
      canRebuild: damagedCount > 0,
      prestigeReady: this.sessionCollapsedCount >= 5,
      upgrades: this.getUpgradeSnapshots(),
    };
  }

  /**
   * Returns nearby damaged or player-adjacent buildings for crisp 2D projected Hardness Tier + Structural HP + Jenga Floor Pips!
   */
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
          { intact: !t.podiumState.destroyed, isVault: false },
          ...t.sliceStates.map((s) => ({
            intact: !s.destroyed,
            isVault: s.kind === 'gold_vault_belt',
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
