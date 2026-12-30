/**
 * SeriesGameplayDirector — V42 三大剧本专属剧情驱动非战斗/混合核心玩法系统（彻底告别“所有剧本只靠平A攻击”！）
 *
 * 1. 《外卖战神》虚构都会【云海市 · 黄金湾】(`ep01_dragon_king`) ——【云海金牌闪送 · 跨湾抢单护单系统】：
 *    - 实时派发云海市特色餐饮订单（星光街金鼎生煎铺、云海闪送总站、绯云古巷茶馆、朱雀灌汤小笼殿 -> 跨玉带黑金钢桥/黄金湾送达黄金湾大饭店、天穹星盘塔贵宾台、天穹财阀总行）；
 *    - 护单机制：携带保温箱获得 +16% 闪送冲刺移速，受击会降低【餐品完好度%】；
 *    - 五星送达高能反馈：送达瞬间触发【龙王黑卡·五星破防冲击波】，直接震碎周围反派/Boss 65% 破防韧性盾并造成巨额伤害，回血回怒且永久叠加强攻 Buff！
 *
 * 2. 《逆袭仙尊》九霄云海六大仙峰 (`ep02_cultivation_sys`) ——【腾云驾雾跨峰飞行 + 百草采药炼丹破境 + 万法藏经塔悟道系统】：
 *    - 腾云驾雾 (`p.isCloudSurfing`)：踏上任一【祥云腾云渡口】、靠近按 [E] 或飞跃云海崖边，立即召唤真 3D 流光祥云承托足底，1.48x 移速自由穿梭六大仙峰与浩瀚云海！
 *    - 采药炼丹破境：在百草峰药畦采摘千年灵草（或击败炼丹长老掉落灵草），携 2 株灵草靠近任一青铜丹炉/仙家集市丹摊按 [E] 开炉炼制【九转金丹】，
 *      突破【炼气 -> 筑基 -> 金丹 -> 元婴 -> 化神剑尊】五大境界（永久提升气血上限、御剑攻击力与飞剑数，并引发破境雷震波）！
 *    - 万法藏经塔参悟功法：登临极东圣峰七层【万法藏经功法宝塔】按 [E] 参悟三大镇宗神通（《太虚护体剑阵》自动环绕斩敌、《紫霄神雷天罚》周期落雷劈敌、《青莲长生灵诀》持续回血回怒）！
 *
 * 3. 《规则怪谈》404凶宅公寓 ⇄ 四大独立规则副本 (`ep03_rule_horror`) ——【404血光电梯周期传送 + 理智值(SAN)庇护 + 守则封条核验驱魔系统】：
 *    - 404 电梯周期/主动传送：主中枢【404号午夜公寓楼】与【超市 / 动物园 / 第四中学 / 哥特旧教堂】四大封闭副本由无尽虚空完全隔离；
 *      每隔 32 秒（或走近 404 电梯按 [E] 主动选层），电梯铃响切入对应剧情副本，并将当前战局诡异同步拉入新空间！
 *    - 理智值 (SAN 0~100%) 与安全庇护区：副本黑暗中 SAN 持续流失，踏入【动物园夜光水母柱 / 教堂彩绘玫瑰窗圣光 / 超市绿光收银台 / 公寓门厅暖灯】快速恢复 SAN 与气血；
 *      第四中学副本更有周期性【晚自习红铃警告】动态规则检定！
 *    - 3 处规则异变封条核验：每个副本刷新 3 处发光异变源（渗血冷柜/白兔禁笼/滴血点名册/猩红祭坛圣烛），走近按 [E] 贴上朱砂镇魂封条；
 *      集齐 3/3 封条瞬间触发【规则破妄·黎明大驱魔】，全场诡异遭受真实驱魔重创并直接击溃 Boss 护盾！
 */

import { clamp, dist } from './PhysicsCollision.1467d1c0.js';
import { getElevationPxAt, isPointOnArchedBridge } from '../render3d/MountainPeaks3D.8798b606.js';

const SHANGHAI_PICKUPS = [
  { id: 'pk_shendacheng', name: '金鼎蟹黄生煎总铺', district: '星光步行街', x: 1680, y: 2130 },
  { id: 'pk_hub', name: '云海闪送总驿站', district: '星光步行街', x: 2480, y: 2130 },
  { id: 'pk_shikumen', name: '绯云赤砖古巷茶馆', district: '绯云赤砖里弄', x: 1180, y: 3250 },
  { id: 'pk_yuyuan', name: '朱雀灌汤小笼总殿', district: '朱雀古坊苑', x: 2520, y: 3250 },
];

const SHANGHAI_CRUISE_CONSOLE = { x: 3740, y: 2660, name: '黄金堤游轮LED中控台' };
const SHANGHAI_GRID_SWITCHES = [
  { id: 'grid_pearl', x: 5600, y: 2500, elevPx: 0, name: '天穹星盘塔苏氏供电总闸' },
  { id: 'grid_helipad', x: 5160, y: 4400, elevPx: 68, name: '天穹岛停机坪电网黑卡闸' },
];

const SHANGHAI_DROPOFFS = [
  { id: 'dp_peace', name: '黄金湾万国金库大饭店', district: '黄金堤弧形长廊', x: 3530, y: 2140, food: '至尊蟹黄生煎礼盒' },
  { id: 'dp_bund18', name: '黄金堤八号皇家宴厅', district: '黄金湾景长廊', x: 3390, y: 3220, food: '皇家松露灌汤小笼' },
  { id: 'dp_pearl', name: '天穹星盘塔星环贵宾台', district: '东岸天穹财阀岛', x: 5600, y: 2560, food: '黄金湾国宴八宝鸭' },
  { id: 'dp_bank', name: '天穹星穹财阀总行', district: '东岸天穹财阀岛', x: 5000, y: 3060, food: '百亿并购庆功下午茶' },
  { id: 'dp_mecha', name: '苏氏天穹摩天重工', district: '天穹岛核芯区', x: 5010, y: 3760, food: '龙王黑卡加急密函餐' },
];

const XIANXIA_REALMS = [
  { name: '炼气期', color: '#93C5FD' },
  { name: '筑基期', color: '#5EEAD4' },
  { name: '金丹期', color: '#FACC15' },
  { name: '元婴期', color: '#C084FC' },
  { name: '化神剑尊', color: '#FB7185' },
];

const XIANXIA_HERB_BEDS = [
  { id: 'hb_zizhi', name: '千年紫芝', x: 520, y: 640, elevPx: 78, color: '#A855F7' },
  { id: 'hb_zhuguo', name: '九阳朱果', x: 760, y: 640, elevPx: 78, color: '#F97316' },
  { id: 'hb_xianlian', name: '寒月仙莲', x: 520, y: 860, elevPx: 78, color: '#38BDF8' },
  { id: 'hb_qinglong', name: '青龙灵草', x: 760, y: 860, elevPx: 78, color: '#34D399' },
];

const XIANXIA_FURNACES = [
  { id: 'fn_herb_peak', name: '百草九转丹鼎', x: 640, y: 1180, elevPx: 78 },
  { id: 'fn_bazaar_peak', name: '仙家集市灵丹炉', x: 420, y: 2540, elevPx: 74 },
  { id: 'fn_palace_peak', name: '凌霄九龙镇宗紫金鼎', x: 3360, y: 780, elevPx: 106 },
];

const PAGODA_ALTAR = { x: 4680, y: 940, elevPx: 114, name: '七层万法藏经功法宝塔' };

const PAGODA_TECHNIQUES = [
  {
    id: 'art_orbit_swords',
    name: '太虚护体剑阵',
    short: '护体剑阵',
    desc: '四柄太虚灵剑环身护体，自动斩击近身强敌！',
    color: '#5EEAD4',
  },
  {
    id: 'art_zixiao_thunder',
    name: '紫霄神雷天罚',
    short: '紫霄神雷',
    desc: '每隔3秒自动引九霄紫雷轰击场内强敌并削减Boss韧性！',
    color: '#C084FC',
  },
  {
    id: 'art_qinglian_regen',
    name: '青莲长生灵诀',
    short: '青莲回春',
    desc: '周天灵气循环不息，每秒持续恢复气血与怒气！',
    color: '#34D399',
  },
];

const HORROR_ZONES = {
  apt_hub: {
    id: 'apt_hub',
    name: '404号午夜公寓楼',
    shortName: '404公寓中枢',
    x0: 292, y0: 236, x1: 1564, y1: 1276,
    spawn: { x: 928, y: 820 },
    elevator: { x: 928, y: 318, label: '404 副本传送梯' },
    sanctuary: { x: 928, y: 820, r: 155, name: '公寓门厅应急暖灯' },
    ruleTip: '公寓总则：每隔32秒血光电梯将强制开启异度副本，也可按[E]主动乘梯！',
    seals: [],
  },
  dungeon_supermarket: {
    id: 'dungeon_supermarket',
    name: '副本① · 404午夜生鲜超市',
    shortName: '副本·午夜超市',
    x0: 2856, y0: 236, x1: 4824, y1: 1304,
    spawn: { x: 3840, y: 880 },
    elevator: { x: 3840, y: 318, label: '404 裂隙升降梯' },
    sanctuary: { x: 3840, y: 1140, r: 160, name: '绿光收银庇护台' },
    ruleTip: '超市守则：核验并贴封3处渗血冷链货架，切勿让理智归零！',
    seals: [
      { id: 'sm_s1', name: '1号渗血冷链柜', x: 3160, y: 368 },
      { id: 'sm_s2', name: '速冻屠宰冷库门', x: 4160, y: 412 },
      { id: 'sm_s3', name: '404临期肉排货架', x: 3260, y: 952 },
    ],
  },
  dungeon_zoo: {
    id: 'dungeon_zoo',
    name: '副本② · 404荒废怪谈动物园',
    shortName: '副本·怪谈动物园',
    x0: 264, y0: 1992, x1: 1848, y1: 3352,
    spawn: { x: 1056, y: 2680 },
    elevator: { x: 1056, y: 2076, label: '404 裂隙升降梯' },
    sanctuary: { x: 1056, y: 2680, r: 170, name: '夜光水母理智庇护柱' },
    ruleTip: '动物园守则：水母蓝光可净化污染恢复SAN；贴封3座失控兽笼破除幻象！',
    seals: [
      { id: 'zo_s1', name: '西北空狮笼守则牌', x: 488, y: 2380 },
      { id: 'zo_s2', name: '红眼白兔禁区铁笼', x: 1612, y: 2380 },
      { id: 'zo_s3', name: '东南蓝衣饲养员岗', x: 1576, y: 3016 },
    ],
  },
  dungeon_school: {
    id: 'dungeon_school',
    name: '副本③ · 404第四中学晚自习楼',
    shortName: '副本·第四中学',
    x0: 2280, y0: 1992, x1: 3576, y1: 3352,
    spawn: { x: 2928, y: 2820 },
    elevator: { x: 2400, y: 2076, label: '404 裂隙升降梯' },
    sanctuary: { x: 2928, y: 2230, r: 145, name: '黑板讲台护眼灯光' },
    ruleTip: '四中守则：红铃响起时切勿狂奔！贴封讲台点名册与诅咒考卷即可破局！',
    seals: [
      { id: 'sc_s1', name: '滴血黑板点名册', x: 2928, y: 2150 },
      { id: 'sc_s2', name: '四号课桌血字遗卷', x: 2620, y: 2680 },
      { id: 'sc_s3', name: '末排倒走红钟契约', x: 3236, y: 2900 },
    ],
  },
  dungeon_church: {
    id: 'dungeon_church',
    name: '副本④ · 404雾海哥特旧教堂',
    shortName: '副本·哥特旧教堂',
    x0: 3944, y0: 1992, x1: 4952, y1: 3352,
    spawn: { x: 4448, y: 2880 },
    elevator: { x: 4040, y: 2076, label: '404 裂隙升降梯' },
    sanctuary: { x: 4448, y: 2268, r: 155, name: '彩绘玫瑰窗圣光区' },
    ruleTip: '教堂守则：沐浴玫瑰花窗圣光稳固理智，点燃并封印3座圣坛银烛台！',
    seals: [
      { id: 'ch_s1', name: '猩红祭坛镇魂银烛', x: 4448, y: 2208 },
      { id: 'ch_s2', name: '西翼忏悔席圣印', x: 4190, y: 2700 },
      { id: 'ch_s3', name: '东翼管风琴封条', x: 4706, y: 2920 },
    ],
  },
};

const DUNGEON_CYCLE_ORDER = [
  'dungeon_supermarket',
  'dungeon_zoo',
  'dungeon_school',
  'dungeon_church',
];

export class SeriesGameplayDirector {
  constructor(engine) {
    this.engine = engine;
    this.mode = 'urban';
    this.beacons3D = [];
    this.screenMarkers = [];
    this.reset();
  }

  reset() {
    this.beacons3D = [];
    this.screenMarkers = [];
    // Urban Little-Shanghai Flash-Delivery & Story Set-Piece State
    this.urban = {
      orderSeq: 0,
      completedCount: 0,
      nextOrderDelay: 0,
      order: null, // { phase: 'pickup'|'deliver', pickup, dropoff, integrity, tempC, timer, maxTimer }
      cruiseHijacked: false,
      gridCutIds: [],
      waibaiduCleared: false,
      shikumenBoostTimer: 0,
      reheatCd: 0,
      tramWarnCd: 0,
      shortcutBannerCd: 0,
    };
    // Xianxia Cloud-Sea 6 Peaks State
    this.xianxia = {
      realmIdx: 0,
      herbs: 1,
      pillsRefined: 0,
      herbNodes: XIANXIA_HERB_BEDS.map((h) => ({ ...h, ready: true, regrowTimer: 0 })),
      wildHerbNode: null,
      comprehendedIds: [],
      orbitSwordCd: 0,
      thunderCd: 2.2,
      regenAccum: 0,
      cloudDockCooldown: 0,
    };
    // Horror 404 Apartment & 4 Isolated Rule Dungeons State
    this.horror = {
      currentZoneId: 'apt_hub',
      dungeonCursor: 0,
      elevatorTimer: 32.0,
      elevatorCycleSec: 32.0,
      sanity: 100,
      inSanctuary: false,
      sanctuaryName: '',
      activeSeals: [],
      dungeonsCleared: 0,
      schoolBellTimer: 12.0,
      schoolBellActive: 0,
      lowSanWarnCd: 0,
    };
  }

  _resolveMode() {
    const sid = this.engine._sceneBaseId();
    if (sid === 'ep02_cultivation_sys') return 'xianxia';
    if (sid === 'ep03_rule_horror') return 'horror';
    return 'urban';
  }

  initForSession() {
    this.reset();
    this.mode = this._resolveMode();
    const p = this.engine.player;
    if (p) {
      p.isCloudSurfing = false;
      p.cultivationOrbitSwords = 0;
    }

    if (this.mode === 'urban') {
      this._dispatchNextShanghaiOrder(true);
    } else if (this.mode === 'xianxia') {
      if (p) {
        const bp = this.engine.scene?.activeBlueprint;
        p.elevationPx = getElevationPxAt(bp, p.x, p.y);
      }
      this._spawnWildPeakHerbNearZone();
    } else if (this.mode === 'horror') {
      const zoneId = this.findHorrorZoneAt(p?.x ?? 928, p?.y ?? 820) || 'apt_hub';
      const bp = this.engine.scene?.activeBlueprint;
      const targetD = bp?.targetDungeon || 'dungeon_supermarket';
      const targetIdx = DUNGEON_CYCLE_ORDER.indexOf(targetD);
      this.horror.dungeonCursor = targetIdx >= 0 ? targetIdx : 0;
      this._enterHorrorZoneState(zoneId, { silent: true });
    }
  }

  /**
   * Ensures enemies spawned in Story Waves ALWAYS land on valid walkable peak/room geometry!
   */
  clampSpawnPointToTopology(rawX, rawY, anchorX, anchorY) {
    const sid = this.engine._sceneBaseId();
    const bp = this.engine.scene?.activeBlueprint;
    if (sid === 'ep03_rule_horror') {
      const zId = this.findHorrorZoneAt(this.engine.player?.x ?? anchorX, this.engine.player?.y ?? anchorY)
        || this.findHorrorZoneAt(anchorX, anchorY)
        || this.horror.currentZoneId
        || 'apt_hub';
      const z = HORROR_ZONES[zId] || HORROR_ZONES.apt_hub;
      return {
        x: clamp(rawX, z.x0 + 54, z.x1 - 54),
        y: clamp(rawY, z.y0 + 96, z.y1 - 54),
      };
    }
    if (sid === 'ep02_cultivation_sys' && bp?.elevatedPlateaus3D?.length) {
      let bestPeak = bp.elevatedPlateaus3D[0];
      let bestD = Infinity;
      for (const pl of bp.elevatedPlateaus3D) {
        const cx = pl.x + pl.w * 0.5;
        const cy = pl.y + pl.h * 0.5;
        const d = dist(anchorX, anchorY, cx, cy);
        if (d < bestD) {
          bestD = d;
          bestPeak = pl;
        }
      }
      return {
        x: clamp(rawX, bestPeak.x + 64, bestPeak.x + bestPeak.w - 64),
        y: clamp(rawY, bestPeak.y + 92, bestPeak.y + bestPeak.h - 64),
      };
    }
    return { x: rawX, y: rawY };
  }

  /**
   * Called when `enterAct(actIdx)` advances to a new act in Story Mode!
   * In Horror, automatically activates the 404 Blood-Light Elevator to teleport the player into that act's isolated Dungeon!
   * In Xianxia, automatically launches the hero onto a 3D Auspicious Cloud if the next act is on a distant mountain peak!
   */
  onEnterAct(actIdx) {
    this.mode = this._resolveMode();
    if (this.mode === 'horror') {
      const zone = this.engine.zones?.[Math.min(actIdx, Math.max(0, (this.engine.zones?.length || 1) - 1))];
      if (zone) {
        const destZoneId = this.findHorrorZoneAt(zone.x, zone.y);
        const curZoneId = this.findHorrorZoneAt(this.engine.player.x, this.engine.player.y);
        if (destZoneId && destZoneId !== curZoneId) {
          this.teleportToHorrorZone(destZoneId, { fromStoryAct: true });
        } else if (destZoneId) {
          this._enterHorrorZoneState(destZoneId, { silent: actIdx === 0 });
        }
      }
    } else if (this.mode === 'xianxia') {
      this._spawnWildPeakHerbNearZone();
      if (actIdx > 0 && this.engine.player && !this.engine.player.activeMount) {
        const zone = this.engine.zones?.[Math.min(actIdx, (this.engine.zones?.length || 1) - 1)];
        if (zone && dist(this.engine.player.x, this.engine.player.y, zone.x, zone.y) > 900) {
          this._setCloudSurfing(true, '新幕开启 · 自动召来九霄祥云腾云驾雾跨峰！');
        }
      }
    } else if (this.mode === 'urban' && !this.urban.order) {
      this._dispatchNextShanghaiOrder(true);
    }
  }

  onPlayerDamaged() {
    if (this.mode === 'urban' && this.urban.order?.phase === 'deliver') {
      this.urban.order.integrity = Math.max(25, this.urban.order.integrity - 10);
    } else if (this.mode === 'horror') {
      this.horror.sanity = Math.max(5, this.horror.sanity - 8);
    }
  }

  onEnemyDefeated(enemy) {
    if (!enemy) return;
    if (this.mode === 'xianxia' && (enemy.isElite || enemy.type === 'mortar_alchemist')) {
      this.xianxia.herbs += 1;
      this.engine.floatTexts.push({
        x: enemy.x,
        y: enemy.y - 42,
        text: '战利灵草 +1 (可赴丹鼎炼金丹破境!)',
        color: '#34D399',
        scale: 1.08,
        life: 1.15,
        maxLife: 1.15,
      });
    } else if (this.mode === 'horror' && enemy.isElite) {
      this.horror.sanity = Math.min(100, this.horror.sanity + 14);
    }
  }

  getMoveSpeedMultiplier() {
    const p = this.engine.player;
    if (!p) return 1.0;
    if (this.mode === 'xianxia' && p.isCloudSurfing && !p.activeMount) {
      return 1.48;
    }
    if (this.mode === 'urban') {
      let mult = 1.0;
      if (this.urban.order?.phase === 'deliver') mult += 0.16;
      if (this.urban.shikumenBoostTimer > 0) mult += 0.25;
      return mult;
    }
    if (this.mode === 'horror' && this.horror.sanity < 25) {
      return 0.92;
    }
    return 1.0;
  }

  tryInteract() {
    if (this.engine.insideBuilding || this.engine.hd2d?.builder?.multiFloorInterior?.isActive?.()) {
      return false;
    }
    this.mode = this._resolveMode();
    if (this.mode === 'urban') return this._tryInteractUrban();
    if (this.mode === 'xianxia') return this._tryInteractXianxia();
    if (this.mode === 'horror') return this._tryInteractHorror();
    return false;
  }

  update(dt) {
    this.mode = this._resolveMode();
    this.beacons3D.length = 0;
    this.screenMarkers.length = 0;

    if (this.engine.insideBuilding || this.engine.hd2d?.builder?.multiFloorInterior?.isActive?.()) {
      return;
    }

    if (this.mode === 'urban') {
      this._updateUrbanFlashDelivery(dt);
    } else if (this.mode === 'xianxia') {
      this._updateXianxiaPeaksAndArts(dt);
    } else if (this.mode === 'horror') {
      this._updateHorrorApartmentDungeons(dt);
    }
  }

  // ==================== 1. URBAN YUNHAI GOLDEN BAY: 云海金牌闪送系统 ====================

  _dispatchNextShanghaiOrder(initial = false) {
    const p = this.engine.player;
    const idx = this.urban.orderSeq;
    this.urban.orderSeq += 1;

    let pickup = SHANGHAI_PICKUPS[idx % SHANGHAI_PICKUPS.length];
    if (!this.engine.freeRoamMode && p) {
      // Pick closest restaurant or create an express dispatch box near current act so story pacing flows smoothly!
      let best = pickup;
      let bestD = Infinity;
      for (const cand of SHANGHAI_PICKUPS) {
        const d = dist(p.x, p.y, cand.x, cand.y);
        if (d < bestD) {
          bestD = d;
          best = cand;
        }
      }
      if (bestD > 980) {
        const offX = p.x < 3000 ? 180 : -180;
        pickup = {
          id: `pk_mobile_${idx}`,
          name: '云海无人机闪送柜',
          district: this.engine.currentDistrictName || '黄金湾街区',
          x: clamp(p.x + offX, 180, 4920),
          y: clamp(p.y + 80, 260, 3360),
        };
      } else {
        pickup = best;
      }
    }

    let dropoff = SHANGHAI_DROPOFFS[(idx + 1) % SHANGHAI_DROPOFFS.length];
    if (!this.engine.freeRoamMode && this.engine.zones?.length) {
      const targetZone = this.engine.zones[Math.min(this.engine.actIndex, this.engine.zones.length - 1)];
      if (targetZone) {
        let bestDp = dropoff;
        let bestDpDist = Infinity;
        for (const dp of SHANGHAI_DROPOFFS) {
          const d = dist(targetZone.x, targetZone.y, dp.x, dp.y);
          if (d < bestDpDist && dist(pickup.x, pickup.y, dp.x, dp.y) > 280) {
            bestDpDist = d;
            bestDp = dp;
          }
        }
        dropoff = bestDp;
      }
    } else if (dist(pickup.x, pickup.y, dropoff.x, dropoff.y) < 600) {
      dropoff = SHANGHAI_DROPOFFS[(idx + 2) % SHANGHAI_DROPOFFS.length];
    }

    this.urban.order = {
      phase: 'pickup',
      pickup,
      dropoff,
      integrity: 100,
      tempC: 92,
      timer: 48.0,
      maxTimer: 48.0,
    };

    if (!initial) {
      this.engine.floatTexts.push({
        x: p.x,
        y: p.y - 52,
        text: `新闪送派单：【${pickup.name}】->【${dropoff.name}】`,
        color: '#FACC15',
        scale: 1.08,
        life: 1.35,
        maxLife: 1.35,
      });
    }
  }

  _tryInteractUrban() {
    const p = this.engine.player;
    const ord = this.urban.order;
    if (!p) return false;

    // 1. Non-combat Bund Huangpu Cruise LED Hijack (shatters Boss/enemy Face Gauge!)
    if (!this.urban.cruiseHijacked && dist(p.x, p.y, SHANGHAI_CRUISE_CONSOLE.x, SHANGHAI_CRUISE_CONSOLE.y) <= 170) {
      this._triggerCruiseLedHijack();
      return true;
    }

    // 2. Pudong Lujiazui Black-Card Power Grid Cutoff
    for (const sw of SHANGHAI_GRID_SWITCHES) {
      if (!this.urban.gridCutIds.includes(sw.id) && dist(p.x, p.y, sw.x, sw.y) <= 175) {
        this._triggerGridCutoff(sw);
        return true;
      }
    }

    // 3. Flash delivery pickup / dropoff
    if (!ord) return false;
    if (ord.phase === 'pickup' && dist(p.x, p.y, ord.pickup.x, ord.pickup.y) <= 165) {
      this._pickupShanghaiOrder();
      return true;
    }
    if (ord.phase === 'deliver' && dist(p.x, p.y, ord.dropoff.x, ord.dropoff.y) <= 175) {
      this._completeShanghaiOrder();
      return true;
    }
    return false;
  }

  _triggerCruiseLedHijack() {
    const p = this.engine.player;
    this.urban.cruiseHijacked = true;
    p.hypeMult = (p.hypeMult || 1.0) + 0.5;
    p.hype += Math.round(680 * p.hypeMult);
    p.rage = Math.min(100, p.rage + 50);
    this.engine.audio?.playPerfectParry?.();
    this.engine.shake.add(0.8);
    this.engine.effects.push({
      kind: 'gold_boom',
      x: SHANGHAI_CRUISE_CONSOLE.x,
      y: SHANGHAI_CRUISE_CONSOLE.y,
      radius: 260,
      color: '#F43F5E',
      life: 0.52,
      maxLife: 0.52,
    });
    for (const e of this.engine.enemies) {
      if (e.hp > 0) {
        this.engine._damageEnemy(e, 140, {
          isCrit: true,
          knockForce: 180,
          fromX: p.x,
          fromY: p.y,
          word: '面子破防!!',
          poiseDmg: 190,
        });
        if (typeof e.stunTimer === 'number') e.stunTimer = Math.max(e.stunTimer, 2.2);
      }
    }
    this.engine.callbacks.onActBanner?.(
      '游轮LED大屏已劫持 · 亮出龙王黑卡！',
      '黄金湾两岸大屏齐亮“苏家欠债破产”！全场反派面子崩盘、爽度倍率 +0.5！'
    );
  }

  _triggerGridCutoff(sw) {
    const p = this.engine.player;
    this.urban.gridCutIds.push(sw.id);
    p.rage = Math.min(100, p.rage + 45);
    p.hype += Math.round(520 * (p.hypeMult || 1.0));
    this.engine.audio?.playPerfectParry?.();
    this.engine.shake.add(0.75);
    this.engine.effects.push({
      kind: 'lightning',
      x: sw.x,
      y: sw.y,
      zPx: sw.elevPx || 0,
      radius: 210,
      color: '#22D3EE',
      life: 0.48,
      maxLife: 0.48,
    });
    for (const e of this.engine.enemies) {
      if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= 520) {
        this.engine._damageEnemy(e, 190, {
          isCrit: true,
          knockForce: 220,
          fromX: sw.x,
          fromY: sw.y,
          word: '断电瘫痪!!',
          poiseDmg: 175,
        });
      }
    }
    this.engine.callbacks.onActBanner?.(
      '黑卡断闸 · 苏氏电网已切断！',
      `${sw.name}瘫痪，周边重装与机甲护盾大幅削减！`
    );
  }

  _pickupShanghaiOrder() {
    const p = this.engine.player;
    const ord = this.urban.order;
    if (!ord || ord.phase !== 'pickup') return;
    ord.phase = 'deliver';
    ord.integrity = 100;
    ord.tempC = 92;
    ord.timer = 48.0;
    this.engine.audio?.playChoiceConfirm?.();
    this.engine.effects.push({
      kind: 'shockwave',
      x: ord.pickup.x,
      y: ord.pickup.y,
      radius: 92,
      color: '#34D399',
      life: 0.34,
      maxLife: 0.34,
    });
    this.engine.floatTexts.push({
      x: p.x,
      y: p.y - 56,
      text: `已取餐【${ord.dropoff.food}】! 跨江冲刺送往 ${ord.dropoff.name}!`,
      color: '#34D399',
      scale: 1.18,
      life: 1.4,
      maxLife: 1.4,
    });
    this.engine.callbacks.onSubtitle?.(
      '云海金牌闪送系统',
      `已揽收【${ord.dropoff.food}】（移速+16%）！限时护送至【${ord.dropoff.name}】，五星好评可瞬破Boss护盾！`,
      '#FACC15',
      3200
    );
  }

  _completeShanghaiOrder() {
    const p = this.engine.player;
    const ord = this.urban.order;
    if (!ord || ord.phase !== 'deliver') return;

    const stars = ord.integrity >= 80 && (ord.tempC ?? 80) >= 68 && ord.timer > 8 ? 5 : (ord.integrity >= 55 ? 4 : 3);
    this.urban.completedCount += 1;
    this.urban.order = null;
    this.urban.nextOrderDelay = 2.6;

    const healAmt = stars === 5 ? 48 : 30;
    const hypeAmt = Math.round((stars === 5 ? 580 : 360) * (p.hypeMult || 1));
    p.hp = Math.min(p.maxHp, p.hp + healAmt);
    p.rage = Math.min(100, p.rage + (stars === 5 ? 42 : 25));
    p.hype += hypeAmt;
    p.atkMult = Math.min(1.65, (p.atkMult || 1.0) + 0.08);

    this.engine.audio?.playPerfectParry?.();
    this.engine.shake.add(0.65);
    this.engine.effects.push({
      kind: 'gold_boom',
      x: p.x,
      y: p.y,
      zPx: p.elevationPx || 0,
      radius: 220,
      color: '#FACC15',
      life: 0.48,
      maxLife: 0.48,
    });

    // Dragon-King 5-Star Black-Card Poise-Shatter Shockwave!
    const blastDmg = Math.round((stars === 5 ? 240 : 150) * (p.atkMult || 1));
    for (const e of this.engine.enemies) {
      if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= 420) {
        this.engine._damageEnemy(e, blastDmg, {
          isCrit: true,
          knockForce: 260,
          fromX: p.x,
          fromY: p.y,
          word: `${stars}星闪送破防!!`,
          poiseDmg: stars === 5 ? 165 : 95,
        });
      }
    }

    this.engine.floatTexts.push({
      x: p.x,
      y: p.y - 64,
      text: `${stars}星准时送达! +${healAmt}HP +${hypeAmt}爽度 · 攻击+8%!`,
      color: '#FACC15',
      scale: 1.32,
      life: 1.5,
      maxLife: 1.5,
    });
    this.engine.callbacks.onActBanner?.(
      `云海金牌闪送 · ${stars}星好评送达！`,
      `【${ord.dropoff.name}】签收成功！触发龙王黑卡冲击波，永久攻击 +8%！`
    );
  }

  _updateUrbanFlashDelivery(dt) {
    const p = this.engine.player;
    if (!p) return;

    // Timers for Shikumen shortcut, reheat station, and Nanjing Rd Dangdang Tram hazard
    if (this.urban.shikumenBoostTimer > 0) this.urban.shikumenBoostTimer = Math.max(0, this.urban.shikumenBoostTimer - dt);
    if (this.urban.reheatCd > 0) this.urban.reheatCd = Math.max(0, this.urban.reheatCd - dt);
    if (this.urban.tramWarnCd > 0) this.urban.tramWarnCd = Math.max(0, this.urban.tramWarnCd - dt);
    if (this.urban.shortcutBannerCd > 0) this.urban.shortcutBannerCd = Math.max(0, this.urban.shortcutBannerCd - dt);

    // 1. Xintiandi Shikumen narrow-alley shortcut boost (foot or scooter)
    if (p.x >= 180 && p.x <= 1120 && p.y >= 2200 && p.y <= 3120 && (!p.activeMount || p.activeMount.kind !== 'car')) {
      this.urban.shikumenBoostTimer = 0.6;
      if (this.urban.shortcutBannerCd <= 0) {
        this.urban.shortcutBannerCd = 8.0;
        this.engine.floatTexts.push({
          x: p.x, y: p.y - 48, text: '绯云古巷抄近道！冲刺 +25%', color: '#FDE047', scale: 1.08, life: 1.1, maxLife: 1.1,
        });
      }
    }

    // 2. Jade-Belt Armored Steel Bridge rainstorm checkpoint burst (`2520, 960`)
    if (!this.urban.waibaiduCleared && dist(p.x, p.y, 2520, 960) <= 135) {
      this.urban.waibaiduCleared = true;
      p.rage = Math.min(100, p.rage + 35);
      p.dashCd = 0;
      this.engine.floatTexts.push({
        x: p.x, y: p.y - 54, text: '玉带钢桥突围成功！怒气 +35', color: '#38BDF8', scale: 1.16, life: 1.3, maxLife: 1.3,
      });
    }

    // 3. Interactive non-combat Golden Bay Cruise LED Console
    if (!this.urban.cruiseHijacked) {
      const dC = dist(p.x, p.y, SHANGHAI_CRUISE_CONSOLE.x, SHANGHAI_CRUISE_CONSOLE.y);
      if (dC < 960) {
        this.beacons3D.push({ x: SHANGHAI_CRUISE_CONSOLE.x, y: SHANGHAI_CRUISE_CONSOLE.y, elevPx: 0, color: '#F43F5E', radiusM: 1.75, pillar: false });
        this.screenMarkers.push({
          x: SHANGHAI_CRUISE_CONSOLE.x,
          y: SHANGHAI_CRUISE_CONSOLE.y,
          zPx: 54,
          color: '#F43F5E',
          label: dC <= 175 ? '[E] 劫持游轮LED大屏 · 龙王亮牌!' : '黄金堤游轮LED中控台',
        });
      }
    }

    // 4. Lujiazui black-card power grid switches
    for (const sw of SHANGHAI_GRID_SWITCHES) {
      if (this.urban.gridCutIds.includes(sw.id)) continue;
      const dS = dist(p.x, p.y, sw.x, sw.y);
      if (dS < 980) {
        this.beacons3D.push({ x: sw.x, y: sw.y, elevPx: sw.elevPx || 0, color: '#22D3EE', radiusM: 1.7, pillar: false });
        this.screenMarkers.push({
          x: sw.x,
          y: sw.y,
          zPx: (sw.elevPx || 0) + 54,
          color: '#22D3EE',
          label: dS <= 180 ? `[E] 黑卡切断电网 · ${sw.name}` : sw.name,
        });
      }
    }

    // 5. Nanjing Rd Dangdang Tram proximity hazard (`y = 1480`)
    if (this.urban.tramWarnCd <= 0 && Math.abs(p.y - 1480) <= 36) {
      const nodes = this.engine.hd2d?.builder?.animatedNodes;
      const tramEntry = nodes?.find?.((n) => n.kind === 'pingpong_x' && n.mesh?.name === 'GlbNanjingDangdangTram');
      if (tramEntry?.mesh) {
        const tramPxX = tramEntry.mesh.position.x * 32;
        if (Math.abs(p.x - tramPxX) <= 84) {
          this.urban.tramWarnCd = 2.4;
          if (this.urban.order?.phase === 'deliver') {
            this.urban.order.integrity = Math.max(25, this.urban.order.integrity - 12);
          }
          this.engine.shake.add(0.45);
          this.engine.floatTexts.push({
            x: p.x, y: p.y - 52, text: '铛铛!! 小心星光街有轨电车!', color: '#FB7185', scale: 1.16, life: 1.1, maxLife: 1.1,
          });
        }
      }
    }

    if (!this.urban.order) {
      this.urban.nextOrderDelay -= dt;
      if (this.urban.nextOrderDelay <= 0) {
        this._dispatchNextShanghaiOrder(false);
      }
      return;
    }

    const ord = this.urban.order;
    if (ord.phase === 'pickup') {
      const d = dist(p.x, p.y, ord.pickup.x, ord.pickup.y);
      if (d <= 96) {
        this._pickupShanghaiOrder();
        return;
      }
      this.beacons3D.push({
        x: ord.pickup.x,
        y: ord.pickup.y,
        elevPx: 0,
        color: '#34D399',
        radiusM: 1.95,
        pillar: true,
      });
      this.screenMarkers.push({
        x: ord.pickup.x,
        y: ord.pickup.y,
        zPx: 54,
        color: '#34D399',
        label: d <= 185 ? `[E/走近] 闪送取餐 · ${ord.pickup.name}` : `闪送取餐 · ${ord.pickup.name}`,
      });
    } else {
      ord.timer = Math.max(5.0, ord.timer - dt);
      ord.tempC = Math.max(42, (ord.tempC ?? 92) - dt * 1.15);

      // Reheat stop when passing any Shanghai snack kitchen during delivery!
      if (this.urban.reheatCd <= 0 && ord.tempC < 84) {
        for (const pk of SHANGHAI_PICKUPS) {
          if (dist(p.x, p.y, pk.x, pk.y) <= 145) {
            ord.tempC = Math.min(95, ord.tempC + 18);
            this.urban.reheatCd = 6.0;
            this.engine.floatTexts.push({
              x: p.x, y: p.y - 54, text: `${pk.name} 顺手回温! 餐品 ${Math.round(ord.tempC)}°C`, color: '#FB923C', scale: 1.1, life: 1.15, maxLife: 1.15,
            });
            break;
          }
        }
      }

      const d = dist(p.x, p.y, ord.dropoff.x, ord.dropoff.y);
      const dropElev = getElevationPxAt(this.engine.scene?.activeBlueprint, ord.dropoff.x, ord.dropoff.y);
      if (d <= 108) {
        this._completeShanghaiOrder();
        return;
      }
      this.beacons3D.push({
        x: ord.dropoff.x,
        y: ord.dropoff.y,
        elevPx: dropElev,
        color: '#FACC15',
        radiusM: 2.25,
        pillar: true,
      });
      const tempTag = `${Math.round(ord.tempC)}°C`;
      this.screenMarkers.push({
        x: ord.dropoff.x,
        y: ord.dropoff.y,
        zPx: dropElev + 58,
        color: '#FACC15',
        label: d <= 195
          ? `[E/走近] 五星送达 · ${ord.dropoff.name} (${tempTag})`
          : `闪送 · ${ord.dropoff.name} (${Math.round(d / 32)}m · ${tempTag})`,
      });
    }
  }

  // ==================== 2. XIANXIA 6 PEAKS: 腾云驾雾 + 采药炼丹破境 + 万法藏经塔悟道 ====================

  _spawnWildPeakHerbNearZone() {
    const bp = this.engine.scene?.activeBlueprint;
    const z = this.engine.zones?.[Math.min(this.engine.actIndex || 0, Math.max(0, (this.engine.zones?.length || 1) - 1))];
    if (!z || !bp) return;
    const pt = this.clampSpawnPointToTopology(z.x + 135, z.y - 95, z.x, z.y);
    const elev = getElevationPxAt(bp, pt.x, pt.y);
    if (elev > 10) {
      this.xianxia.wildHerbNode = {
        id: 'hb_wild_peak',
        name: '天山雪莲灵株',
        x: pt.x,
        y: pt.y,
        elevPx: elev,
        color: '#5EEAD4',
        ready: true,
        regrowTimer: 0,
      };
    }
  }

  _setCloudSurfing(active, bannerMsg = '') {
    const p = this.engine.player;
    if (!p) return;
    const bp = this.engine.scene?.activeBlueprint;
    if (active) {
      if (p.activeMount) return; // Already riding a 3D Sword/Crane/Qilin mount
      p.isCloudSurfing = true;
      p.canFlyOverWater = true;
      const groundElev = getElevationPxAt(bp, p.x, p.y);
      p.elevationPx = Math.max(groundElev, 84);
      p.zLiftPx = 24;
      this.xianxia.cloudDockCooldown = 0.85;
      this.engine.audio?.playDash?.();
      this.engine.effects.push({
        kind: 'sword_rune',
        x: p.x,
        y: p.y,
        zPx: p.elevationPx,
        radius: 105,
        color: '#5EEAD4',
        life: 0.42,
        maxLife: 0.42,
      });
      this.engine.floatTexts.push({
        x: p.x,
        y: p.y - 54,
        text: bannerMsg || '腾云驾雾！自由飞越九霄云海六大仙峰！(按[E]落峰)',
        color: '#FEF08A',
        scale: 1.18,
        life: 1.35,
        maxLife: 1.35,
      });
    } else {
      p.isCloudSurfing = false;
      p.canFlyOverWater = Boolean(p.activeMount?.canFlyOverWater);
      p.zLiftPx = p.activeMount ? p.zLiftPx : 0;
      p.elevationPx = getElevationPxAt(bp, p.x, p.y);
      this.xianxia.cloudDockCooldown = 1.2;
      this.engine.floatTexts.push({
        x: p.x,
        y: p.y - 46,
        text: '收云落峰',
        color: '#5EEAD4',
        scale: 1.05,
        life: 0.9,
        maxLife: 0.9,
      });
    }
  }

  _harvestHerbNode(node) {
    const p = this.engine.player;
    if (!node || !node.ready || !p) return;
    node.ready = false;
    node.regrowTimer = 14.0;
    this.xianxia.herbs += 1;
    p.hp = Math.min(p.maxHp, p.hp + 18);
    p.rage = Math.min(100, p.rage + 14);
    p.hype += Math.round(140 * (p.hypeMult || 1));
    this.engine.audio?.playChoiceConfirm?.();
    this.engine.effects.push({
      kind: 'shockwave',
      x: node.x,
      y: node.y,
      zPx: node.elevPx || p.elevationPx || 78,
      radius: 80,
      color: node.color || '#34D399',
      life: 0.34,
      maxLife: 0.34,
    });
    this.engine.floatTexts.push({
      x: p.x,
      y: p.y - 54,
      text: `采获【${node.name}】! 灵草 ${this.xianxia.herbs}/2 (+18HP)`,
      color: node.color || '#34D399',
      scale: 1.18,
      life: 1.25,
      maxLife: 1.25,
    });
  }

  _refineGoldenPillAndBreakthrough(furnaceName = '紫阳九转丹鼎') {
    const p = this.engine.player;
    if (!p || this.xianxia.herbs < 2) return false;
    this.xianxia.herbs -= 2;
    this.xianxia.pillsRefined += 1;
    const prevIdx = this.xianxia.realmIdx;
    this.xianxia.realmIdx = Math.min(XIANXIA_REALMS.length - 1, this.xianxia.realmIdx + 1);
    const realm = XIANXIA_REALMS[this.xianxia.realmIdx];

    p.maxHp += 28;
    p.hp = Math.min(p.maxHp, p.hp + 64);
    p.atkMult = (p.atkMult || 1.0) + 0.16;
    p.extraSwords = Math.min(8, (p.extraSwords || 0) + 1);
    p.rage = Math.min(100, p.rage + 45);
    p.hype += Math.round(520 * (p.hypeMult || 1));

    this.engine.audio?.playPerfectParry?.();
    this.engine.shake.add(0.75);
    this.engine.effects.push({
      kind: 'gold_boom',
      x: p.x,
      y: p.y,
      zPx: p.elevationPx || 78,
      radius: 210,
      color: realm.color,
      life: 0.5,
      maxLife: 0.5,
    });
    this.engine.effects.push({
      kind: 'lightning',
      x: p.x,
      y: p.y,
      zPx: p.elevationPx || 78,
      radius: 140,
      color: '#FACC15',
      life: 0.45,
      maxLife: 0.45,
    });

    const dmg = Math.round(230 * (p.atkMult || 1));
    for (const e of this.engine.enemies) {
      if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= 420) {
        this.engine._damageEnemy(e, dmg, {
          isCrit: true,
          knockForce: 260,
          fromX: p.x,
          fromY: p.y,
          word: '丹成破境!!',
          poiseDmg: 140,
        });
      }
    }

    const title = this.xianxia.realmIdx > prevIdx
      ? `九转金丹出炉 · 破境晋升【${realm.name}】！`
      : `九转金丹大成 ·【${realm.name}】道基暴涨！`;
    this.engine.floatTexts.push({
      x: p.x,
      y: p.y - 66,
      text: `${title} 气血+28 攻击+16% 飞剑+1!`,
      color: '#FACC15',
      scale: 1.32,
      life: 1.55,
      maxLife: 1.55,
    });
    this.engine.callbacks.onActBanner?.(
      title,
      `于【${furnaceName}】炼化两株千年仙草，肉身与飞剑威能全面蜕变！`
    );
    return true;
  }

  _comprehendPagodaTechnique() {
    const p = this.engine.player;
    if (!p) return false;
    const nextArt = PAGODA_TECHNIQUES.find((t) => !this.xianxia.comprehendedIds.includes(t.id));
    if (!nextArt) {
      // All 3 techniques comprehended -> Meditation surge!
      p.rage = 100;
      p.hp = Math.min(p.maxHp, p.hp + 45);
      p.hype += 360;
      this.engine.floatTexts.push({
        x: p.x,
        y: p.y - 58,
        text: '万法归宗圆满！怒气回满 100% +45HP!',
        color: '#5EEAD4',
        scale: 1.22,
        life: 1.3,
        maxLife: 1.3,
      });
      return true;
    }

    this.xianxia.comprehendedIds.push(nextArt.id);
    if (nextArt.id === 'art_orbit_swords') {
      p.cultivationOrbitSwords = 4;
    }
    p.rage = Math.min(100, p.rage + 35);
    p.hype += Math.round(480 * (p.hypeMult || 1));
    this.engine.chosenGoldfingers?.push?.(nextArt.short);

    this.engine.audio?.playPerfectParry?.();
    this.engine.shake.add(0.65);
    this.engine.effects.push({
      kind: 'sword_rune',
      x: PAGODA_ALTAR.x,
      y: PAGODA_ALTAR.y,
      zPx: PAGODA_ALTAR.elevPx,
      radius: 175,
      color: nextArt.color,
      life: 0.52,
      maxLife: 0.52,
    });
    this.engine.floatTexts.push({
      x: p.x,
      y: p.y - 66,
      text: `藏经塔悟道成功：习得《${nextArt.name}》!`,
      color: nextArt.color,
      scale: 1.32,
      life: 1.55,
      maxLife: 1.55,
    });
    this.engine.callbacks.onActBanner?.(
      `万法藏经宝塔 · 参悟《${nextArt.name}》！`,
      nextArt.desc
    );
    return true;
  }

  _findNearestFurnace(x, y, maxR = 175) {
    for (const fn of XIANXIA_FURNACES) {
      if (dist(x, y, fn.x, fn.y) <= maxR) return fn;
    }
    for (const pr of this.engine.props || []) {
      if (pr.alive && pr.kind === 'cauldron' && dist(x, y, pr.x, pr.y) <= maxR) {
        return { name: '青铜炼丹炉', x: pr.x, y: pr.y };
      }
    }
    return null;
  }

  _tryInteractXianxia() {
    const p = this.engine.player;
    const bp = this.engine.scene?.activeBlueprint;
    if (!p || !bp) return false;

    // 1. Pagoda Technique Comprehension (Peak 5)
    if (dist(p.x, p.y, PAGODA_ALTAR.x, PAGODA_ALTAR.y) <= 215) {
      return this._comprehendPagodaTechnique();
    }

    // 2. Harvest nearby Spirit Herb Bed
    const allHerbs = this.xianxia.wildHerbNode
      ? [...this.xianxia.herbNodes, this.xianxia.wildHerbNode]
      : this.xianxia.herbNodes;
    for (const hb of allHerbs) {
      if (hb.ready && dist(p.x, p.y, hb.x, hb.y) <= 155) {
        this._harvestHerbNode(hb);
        return true;
      }
    }

    // 3. Refine Nine-Turn Golden Pill at nearby Alchemy Cauldron / Bazaar Pill Stall
    const fn = this._findNearestFurnace(p.x, p.y, 175);
    if (fn) {
      if (this.xianxia.herbs >= 2) {
        return this._refineGoldenPillAndBreakthrough(fn.name);
      }
      this.engine.floatTexts.push({
        x: p.x,
        y: p.y - 48,
        text: `【${fn.name}】需 2 株仙草开炉（当前 ${this.xianxia.herbs}/2，可去西北百草峰采摘）`,
        color: '#FDE047',
        scale: 1.02,
        life: 1.15,
        maxLife: 1.15,
      });
      return true;
    }

    // 4. Cloud-Surfing Dock Launch OR Toggle Landing on a Mountain Peak!
    for (const cd of bp.cloudDocks3D || []) {
      if (dist(p.x, p.y, cd.x, cd.y) <= 165) {
        this._setCloudSurfing(!p.isCloudSurfing, !p.isCloudSurfing ? `自【${cd.name}】腾云驾雾升空！` : '');
        return true;
      }
    }

    if (p.isCloudSurfing) {
      const groundElev = getElevationPxAt(bp, p.x, p.y);
      if (groundElev > 10 || isPointOnArchedBridge(bp, p.x, p.y)) {
        this._setCloudSurfing(false);
        return true;
      }
    }
    return false;
  }

  _updateXianxiaPeaksAndArts(dt) {
    const p = this.engine.player;
    const bp = this.engine.scene?.activeBlueprint;
    if (!p || !bp) return;

    if (this.xianxia.cloudDockCooldown > 0) {
      this.xianxia.cloudDockCooldown = Math.max(0, this.xianxia.cloudDockCooldown - dt);
    }

    if (p.activeMount && p.isCloudSurfing) {
      p.isCloudSurfing = false;
    }

    const groundElev = getElevationPxAt(bp, p.x, p.y);
    const onBridge = isPointOnArchedBridge(bp, p.x, p.y);

    // Auto-summon Auspicious Cloud when stepping onto a Cloud Dock OR soaring out over the Cloud Sea!
    if (!p.activeMount && !p.isCloudSurfing) {
      if (groundElev <= 4 && !onBridge) {
        this._setCloudSurfing(true, '踏入九霄云海 · 自动召来祥云腾云驾雾！');
      } else if (this.xianxia.cloudDockCooldown <= 0) {
        for (const cd of bp.cloudDocks3D || []) {
          if (dist(p.x, p.y, cd.x, cd.y) <= 72) {
            this._setCloudSurfing(true, `踏上【${cd.name}】· 腾云驾雾飞越六峰！`);
            break;
          }
        }
      }
    }

    if (p.isCloudSurfing) {
      const bob = Math.sin(this.engine.elapsed * 3.4) * 6;
      p.elevationPx = Math.max(groundElev, 86);
      p.zLiftPx = 24 + bob;
      p.canFlyOverWater = true;
      if (Math.hypot(p.vx || 0, p.vy || 0) > 75 && Math.random() < dt * 16) {
        this.engine.particles.push({
          x: p.x + (Math.random() - 0.5) * 18,
          y: p.y + 6 + (Math.random() - 0.5) * 8,
          vx: -(p.vx || 0) * 0.16,
          vy: -10 - Math.random() * 12,
          size: 3,
          color: Math.random() < 0.5 ? '#FEF08A' : '#A7F3D0',
          life: 0.28,
          maxLife: 0.28,
        });
      }
    }

    // Update & render Spirit Herb Beds (auto-harvest on walk-over!)
    const allHerbs = this.xianxia.wildHerbNode
      ? [...this.xianxia.herbNodes, this.xianxia.wildHerbNode]
      : this.xianxia.herbNodes;

    for (const hb of allHerbs) {
      if (!hb.ready) {
        hb.regrowTimer -= dt;
        if (hb.regrowTimer <= 0) hb.ready = true;
        continue;
      }
      const d = dist(p.x, p.y, hb.x, hb.y);
      if (d <= 82) {
        this._harvestHerbNode(hb);
        continue;
      }
      if (d <= 950) {
        this.beacons3D.push({
          x: hb.x,
          y: hb.y,
          elevPx: hb.elevPx,
          color: hb.color,
          radiusM: 1.35,
          pillar: false,
        });
        if (d <= 440) {
          this.screenMarkers.push({
            x: hb.x,
            y: hb.y,
            zPx: hb.elevPx + 42,
            color: hb.color,
            label: d <= 165 ? `[E/走近] 采摘${hb.name}` : hb.name,
          });
        }
      }
    }

    // Alchemy Furnace Beacons when player holds >= 2 Spirit Herbs!
    for (const fn of XIANXIA_FURNACES) {
      const d = dist(p.x, p.y, fn.x, fn.y);
      if (this.xianxia.herbs >= 2 && d <= 90) {
        this._refineGoldenPillAndBreakthrough(fn.name);
        break;
      }
      if (d <= 760 || this.xianxia.herbs >= 2) {
        this.beacons3D.push({
          x: fn.x,
          y: fn.y,
          elevPx: fn.elevPx,
          color: this.xianxia.herbs >= 2 ? '#FACC15' : '#FB923C',
          radiusM: this.xianxia.herbs >= 2 ? 1.95 : 1.35,
          pillar: this.xianxia.herbs >= 2,
        });
        if (d <= 480) {
          this.screenMarkers.push({
            x: fn.x,
            y: fn.y,
            zPx: fn.elevPx + 52,
            color: '#FACC15',
            label: this.xianxia.herbs >= 2
              ? `[E/走近] 开炉炼金丹破境 (${this.xianxia.herbs}株灵草)`
              : `${fn.name} (灵草 ${this.xianxia.herbs}/2)`,
          });
        }
      }
    }

    // Seven-Tier Scripture Pagoda Enlightenment Beacon (Peak 5)
    const dPagoda = dist(p.x, p.y, PAGODA_ALTAR.x, PAGODA_ALTAR.y);
    const remainingArts = PAGODA_TECHNIQUES.length - this.xianxia.comprehendedIds.length;
    this.beacons3D.push({
      x: PAGODA_ALTAR.x,
      y: PAGODA_ALTAR.y,
      elevPx: PAGODA_ALTAR.elevPx,
      color: '#5EEAD4',
      radiusM: 2.45,
      pillar: remainingArts > 0,
    });
    if (dPagoda <= 680) {
      const nextArt = PAGODA_TECHNIQUES.find((t) => !this.xianxia.comprehendedIds.includes(t.id));
      this.screenMarkers.push({
        x: PAGODA_ALTAR.x,
        y: PAGODA_ALTAR.y,
        zPx: PAGODA_ALTAR.elevPx + 66,
        color: '#5EEAD4',
        label: nextArt
          ? `[E] 藏经塔参悟《${nextArt.name}》`
          : '[E] 万法藏经塔 · 灵气灌顶',
      });
    }

    // Cloud Dock Prompts
    for (const cd of bp.cloudDocks3D || []) {
      const dCd = dist(p.x, p.y, cd.x, cd.y);
      if (dCd <= 380 && !p.isCloudSurfing) {
        this.screenMarkers.push({
          x: cd.x,
          y: cd.y,
          zPx: (cd.elevationPx || 78) + 46,
          color: '#FEF08A',
          label: `[踏上/E] ${cd.name} · 腾云驾雾`,
        });
      }
    }

    // Execute Comprehended Pagoda Immortal Techniques!
    if (this.xianxia.comprehendedIds.includes('art_orbit_swords')) {
      p.cultivationOrbitSwords = 4;
      this.xianxia.orbitSwordCd -= dt;
      if (this.xianxia.orbitSwordCd <= 0) {
        let hitAny = false;
        for (const e of this.engine.enemies) {
          if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= 172 + e.radius) {
            this.engine._damageEnemy(e, Math.round(68 * (p.atkMult || 1)), {
              isCrit: false,
              knockForce: 85,
              fromX: p.x,
              fromY: p.y,
              word: '护体剑气!',
              poiseDmg: 14,
            });
            hitAny = true;
          }
        }
        this.xianxia.orbitSwordCd = hitAny ? 0.58 : 0.25;
      }
    }

    if (this.xianxia.comprehendedIds.includes('art_zixiao_thunder')) {
      this.xianxia.thunderCd -= dt;
      if (this.xianxia.thunderCd <= 0) {
        let bestTarget = null;
        let bestScore = -1;
        for (const e of this.engine.enemies) {
          if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= 390) {
            const sc = e.hp + (e.isBoss ? 5000 : e.isElite ? 1500 : 0);
            if (sc > bestScore) {
              bestScore = sc;
              bestTarget = e;
            }
          }
        }
        if (bestTarget) {
          this.xianxia.thunderCd = 3.0;
          this.engine.effects.push({
            kind: 'lightning',
            x: bestTarget.x,
            y: bestTarget.y,
            zPx: bestTarget.elevationPx || 0,
            radius: 110,
            color: '#C084FC',
            life: 0.42,
            maxLife: 0.42,
          });
          this.engine._damageEnemy(bestTarget, Math.round(148 * (p.atkMult || 1)), {
            isCrit: true,
            knockForce: 150,
            fromX: p.x,
            fromY: p.y,
            word: '紫霄天罚!!',
            poiseDmg: 46,
          });
        } else {
          this.xianxia.thunderCd = 0.6;
        }
      }
    }

    if (this.xianxia.comprehendedIds.includes('art_qinglian_regen')) {
      this.xianxia.regenAccum += dt;
      if (this.xianxia.regenAccum >= 1.0) {
        this.xianxia.regenAccum -= 1.0;
        p.hp = Math.min(p.maxHp, p.hp + 5);
        p.rage = Math.min(100, p.rage + 6);
      }
    }
  }

  // ==================== 3. HORROR 404 APARTMENT ⇄ 4 ISOLATED RULE DUNGEONS ====================

  findHorrorZoneAt(x, y) {
    const bp = this.engine.scene?.activeBlueprint;
    for (const d of bp?.districts || []) {
      if (x >= d.x0 - 24 && x <= d.x1 + 24 && y >= d.y0 - 24 && y <= d.y1 + 24) {
        return d.id;
      }
    }
    for (const z of Object.values(HORROR_ZONES)) {
      if (x >= z.x0 - 48 && x <= z.x1 + 48 && y >= z.y0 - 48 && y <= z.y1 + 48) {
        return z.id;
      }
    }
    return null;
  }

  _enterHorrorZoneState(zoneId, { silent = false } = {}) {
    const spec = HORROR_ZONES[zoneId] || HORROR_ZONES.apt_hub;
    this.horror.currentZoneId = spec.id;
    this.horror.elevatorTimer = this.horror.elevatorCycleSec;
    this.horror.schoolBellTimer = 11.5;
    this.horror.schoolBellActive = 0;
    this.horror.activeSeals = (spec.seals || []).map((s) => ({ ...s, sealed: false }));

    if (!silent) {
      this.engine.callbacks.onActBanner?.(
        `404 血光升降梯抵达 · ${spec.name}`,
        spec.ruleTip
      );
      this.engine.callbacks.onSubtitle?.(
        '404 电梯广播',
        spec.ruleTip,
        spec.id === 'apt_hub' ? '#22D3EE' : '#F43F5E',
        3600
      );
    }
  }

  teleportToHorrorZone(targetZoneId = null, { fromStoryAct = false } = {}) {
    const p = this.engine.player;
    if (!p) return false;

    let nextId = targetZoneId;
    if (!nextId) {
      if (this.horror.currentZoneId === 'apt_hub') {
        nextId = DUNGEON_CYCLE_ORDER[this.horror.dungeonCursor % DUNGEON_CYCLE_ORDER.length];
        this.horror.dungeonCursor = (this.horror.dungeonCursor + 1) % DUNGEON_CYCLE_ORDER.length;
      } else {
        // Return to 404 Apartment Hub after a dungeon excursion (or rotate through dungeons in free roam if already in hub!)
        nextId = 'apt_hub';
      }
    }

    const dest = HORROR_ZONES[nextId] || HORROR_ZONES.apt_hub;
    p.x = dest.spawn.x;
    p.y = dest.spawn.y;
    p.elevationPx = 0;
    this.engine._resolveObstacleCollisions(p);

    // Pull any living wave/boss enemies through the 404 Rift into the destination room so combat NEVER stalls behind void walls!
    const livingEnemies = (this.engine.enemies || []).filter((e) => e.hp > 0);
    livingEnemies.forEach((e, idx) => {
      const ezId = this.findHorrorZoneAt(e.x, e.y);
      if (ezId !== dest.id) {
        const ang = (idx / Math.max(1, livingEnemies.length)) * Math.PI * 2 + 0.4;
        const rad = e.isBoss ? 195 : 155 + (idx % 3) * 42;
        e.x = clamp(dest.spawn.x + Math.cos(ang) * rad, dest.x0 + 64, dest.x1 - 64);
        e.y = clamp(dest.spawn.y + Math.sin(ang) * (rad * 0.72), dest.y0 + 108, dest.y1 - 64);
        this.engine._resolveObstacleCollisions(e);
      }
    });

    this.engine.audio?.playChoiceConfirm?.();
    this.engine.shake.add(0.52);
    this.engine.sceneTransition?.play?.('iris', {
      duration: 0.30,
      color: '#05070E',
      accent: '#F43F5E',
      accent2: '#22D3EE',
    });
    this.engine.effects.push({
      kind: 'shockwave',
      x: p.x,
      y: p.y,
      radius: 135,
      color: nextId === 'apt_hub' ? '#22D3EE' : '#F43F5E',
      life: 0.42,
      maxLife: 0.42,
    });

    if (nextId === 'apt_hub') {
      this.horror.sanity = Math.min(100, this.horror.sanity + 24);
    }

    this._enterHorrorZoneState(dest.id, { silent: fromStoryAct });
    return true;
  }

  _stampHorrorRuleSeal(sealNode) {
    const p = this.engine.player;
    if (!sealNode || sealNode.sealed || !p) return;
    sealNode.sealed = true;
    this.horror.sanity = Math.min(100, this.horror.sanity + 18);
    p.hp = Math.min(p.maxHp, p.hp + 20);
    p.rage = Math.min(100, p.rage + 18);
    p.hype += Math.round(220 * (p.hypeMult || 1));

    this.engine.audio?.playChoiceConfirm?.();
    this.engine.effects.push({
      kind: 'red_cross',
      x: sealNode.x,
      y: sealNode.y,
      radius: 92,
      color: '#22D3EE',
      life: 0.42,
      maxLife: 0.42,
    });

    const sealedCount = this.horror.activeSeals.filter((s) => s.sealed).length;
    const totalSeals = this.horror.activeSeals.length;

    if (sealedCount >= totalSeals && totalSeals > 0) {
      // All 3/3 Dungeon Rule Seals Stamped -> GRAND EXORCISM PURGE!
      this.horror.dungeonsCleared += 1;
      this.horror.sanity = 100;
      p.rage = Math.min(100, p.rage + 45);
      p.hp = Math.min(p.maxHp, p.hp + 38);
      p.hype += Math.round(620 * (p.hypeMult || 1));

      this.engine.audio?.playPerfectParry?.();
      this.engine.shake.add(0.85);
      this.engine.screenFx?.trigger?.('fever');
      this.engine.effects.push({
        kind: 'gold_boom',
        x: p.x,
        y: p.y,
        radius: 240,
        color: '#22D3EE',
        life: 0.52,
        maxLife: 0.52,
      });

      const purgeDmg = Math.round(265 * (p.atkMult || 1));
      const zoneSpec = HORROR_ZONES[this.horror.currentZoneId];
      for (const e of this.engine.enemies) {
        if (e.hp > 0) {
          this.engine._damageEnemy(e, purgeDmg, {
            isCrit: true,
            knockForce: 250,
            fromX: p.x,
            fromY: p.y,
            word: '守则破妄净化!!',
            poiseDmg: 185,
          });
        }
      }

      this.engine.floatTexts.push({
        x: p.x,
        y: p.y - 68,
        text: `封条集齐 (3/3)！规则破妄大驱魔 · 理智100%!`,
        color: '#22D3EE',
        scale: 1.35,
        life: 1.6,
        maxLife: 1.6,
      });
      this.engine.callbacks.onActBanner?.(
        `${zoneSpec?.shortName || '规则副本'} · 三道镇魂封条全破！`,
        '诡异领域遭规则反噬重创！可随时赴北墙【404电梯】按[E]返回公寓或切入下一副本！'
      );
    } else {
      this.engine.floatTexts.push({
        x: p.x,
        y: p.y - 56,
        text: `已贴封【${sealNode.name}】(${sealedCount}/${totalSeals}) +18理智 +20HP!`,
        color: '#22D3EE',
        scale: 1.18,
        life: 1.3,
        maxLife: 1.3,
      });
    }
  }

  _tryInteractHorror() {
    const p = this.engine.player;
    if (!p) return false;
    const zoneSpec = HORROR_ZONES[this.horror.currentZoneId] || HORROR_ZONES.apt_hub;

    // 1. Stamp nearby unsealed Rule Anomaly Node
    for (const s of this.horror.activeSeals) {
      if (!s.sealed && dist(p.x, p.y, s.x, s.y) <= 165) {
        this._stampHorrorRuleSeal(s);
        return true;
      }
    }

    // 2. Board the 404 Blood-Light Elevator manually!
    if (zoneSpec.elevator && dist(p.x, p.y, zoneSpec.elevator.x, zoneSpec.elevator.y) <= 178) {
      if (this.horror.currentZoneId === 'apt_hub') {
        const nextDungeon = DUNGEON_CYCLE_ORDER[this.horror.dungeonCursor % DUNGEON_CYCLE_ORDER.length];
        this.horror.dungeonCursor = (this.horror.dungeonCursor + 1) % DUNGEON_CYCLE_ORDER.length;
        return this.teleportToHorrorZone(nextDungeon);
      }
      // Inside a dungeon: if in Free-Roam or seals cleared, return to 404 Apartment Hub (or cycle next dungeon if desired)
      return this.teleportToHorrorZone('apt_hub');
    }

    return false;
  }

  _updateHorrorApartmentDungeons(dt) {
    const p = this.engine.player;
    if (!p) return;

    const detectedZone = this.findHorrorZoneAt(p.x, p.y);
    if (detectedZone && detectedZone !== this.horror.currentZoneId) {
      this._enterHorrorZoneState(detectedZone, { silent: true });
    }
    const zoneSpec = HORROR_ZONES[this.horror.currentZoneId] || HORROR_ZONES.apt_hub;

    // 1. Periodic 32-second 404 Blood-Light Elevator Teleportation Cycle!
    const cinemaBusy = Boolean(
      this.engine.skitTimer > 0
      || this.engine.cutscene
      || this.engine.director?.isActive?.()
      || this.engine.choiceDirector?.isActive?.()
      || this.engine.finaleDirector?.isActive?.()
    );
    if (!cinemaBusy) {
      this.horror.elevatorTimer -= dt;
      if (this.horror.elevatorTimer <= 0) {
        this.teleportToHorrorZone(null);
        return;
      }
    }

    // 2. Sanity (SAN) & Safe Light Sanctuary Check
    const sanc = zoneSpec.sanctuary;
    const inSanc = Boolean(sanc && dist(p.x, p.y, sanc.x, sanc.y) <= sanc.r);
    this.horror.inSanctuary = inSanc;
    this.horror.sanctuaryName = inSanc ? sanc.name : '';

    if (inSanc || zoneSpec.id === 'apt_hub') {
      const recRate = inSanc ? 18.0 : 5.5;
      this.horror.sanity = Math.min(100, this.horror.sanity + recRate * dt);
      if (inSanc && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 4.5 * dt);
      }
    } else {
      this.horror.sanity = Math.max(0, this.horror.sanity - 1.75 * dt);
      if (this.horror.sanity <= 22) {
        this.horror.lowSanWarnCd -= dt;
        if (this.horror.lowSanWarnCd <= 0) {
          this.horror.lowSanWarnCd = 4.5;
          this.engine.floatTexts.push({
            x: p.x,
            y: p.y - 52,
            text: `理智濒危 (${Math.round(this.horror.sanity)}%)！快靠近【${sanc?.name || '庇护光源'}】或贴封条!`,
            color: '#F43F5E',
            scale: 1.08,
            life: 1.3,
            maxLife: 1.3,
          });
        }
      }
    }

    // 3. No.4 Middle School Special Rule: Periodic Midnight Red-Bell Freeze Check!
    if (zoneSpec.id === 'dungeon_school' && !cinemaBusy) {
      if (this.horror.schoolBellActive > 0) {
        this.horror.schoolBellActive -= dt;
        if (Math.hypot(p.vx || 0, p.vy || 0) > 215 && p.dashTimer <= 0 && !inSanc) {
          this.horror.sanity = Math.max(5, this.horror.sanity - 9 * dt);
        }
      } else {
        this.horror.schoolBellTimer -= dt;
        if (this.horror.schoolBellTimer <= 0) {
          this.horror.schoolBellTimer = 14.0;
          this.horror.schoolBellActive = 2.4;
          this.engine.floatTexts.push({
            x: p.x,
            y: p.y - 58,
            text: '叮铃铃——晚自习红铃响起！保持慢步或踏入讲台护眼灯光！',
            color: '#FB7185',
            scale: 1.12,
            life: 1.4,
            maxLife: 1.4,
          });
        }
      }
    }

    // 4. Render 3D Beacons & Screen Markers for Elevator, Sanctuary & 3 Rule Seal Nodes!
    if (zoneSpec.elevator) {
      const dEl = dist(p.x, p.y, zoneSpec.elevator.x, zoneSpec.elevator.y);
      const nextLabel = zoneSpec.id === 'apt_hub'
        ? HORROR_ZONES[DUNGEON_CYCLE_ORDER[this.horror.dungeonCursor % DUNGEON_CYCLE_ORDER.length]]?.shortName
        : '返回404公寓';
      this.beacons3D.push({
        x: zoneSpec.elevator.x,
        y: zoneSpec.elevator.y + 22,
        elevPx: 0,
        color: '#F43F5E',
        radiusM: 1.65,
        pillar: this.horror.elevatorTimer <= 6.0,
      });
      if (dEl <= 520) {
        this.screenMarkers.push({
          x: zoneSpec.elevator.x,
          y: zoneSpec.elevator.y,
          zPx: 62,
          color: '#FB7185',
          label: `[E] ${zoneSpec.elevator.label} -> ${nextLabel} (${Math.ceil(this.horror.elevatorTimer)}s)`,
        });
      }
    }

    if (sanc) {
      this.beacons3D.push({
        x: sanc.x,
        y: sanc.y,
        elevPx: 0,
        color: '#22D3EE',
        radiusM: 2.35,
        pillar: false,
      });
      if (dist(p.x, p.y, sanc.x, sanc.y) <= 420 && this.horror.sanity < 88) {
        this.screenMarkers.push({
          x: sanc.x,
          y: sanc.y,
          zPx: 44,
          color: '#22D3EE',
          label: `理智庇护区 · ${sanc.name} (+SAN)`,
        });
      }
    }

    for (const s of this.horror.activeSeals) {
      if (s.sealed) continue;
      const ds = dist(p.x, p.y, s.x, s.y);
      if (ds <= 82) {
        this._stampHorrorRuleSeal(s);
        continue;
      }
      this.beacons3D.push({
        x: s.x,
        y: s.y,
        elevPx: 0,
        color: '#FACC15',
        radiusM: 1.55,
        pillar: true,
      });
      this.screenMarkers.push({
        x: s.x,
        y: s.y,
        zPx: 50,
        color: '#FEF08A',
        label: ds <= 175 ? `[E/走近] 贴镇魂封条 · ${s.name}` : `异变封条 · ${s.name}`,
      });
    }
  }

  // ==================== HUD & 3D VFX EXPORTS ====================

  getActive3DBeacons() {
    return this.beacons3D;
  }

  getScreenMarkers() {
    return this.screenMarkers;
  }

  getHudState() {
    this.mode = this._resolveMode();
    if (this.mode === 'urban') {
      const ord = this.urban.order;
      return {
        mode: 'urban',
        badge: '云海金牌闪送',
        accent: '#FACC15',
        primaryText: ord
          ? (ord.phase === 'pickup'
            ? `待取餐：【${ord.pickup.name}】-> 送往 ${ord.dropoff.name}`
            : `跨江护单：【${ord.dropoff.food}】-> ${ord.dropoff.name} (${Math.ceil(ord.timer)}s)`)
          : '调度中心派单中...',
        meterLabel: '完好度',
        meterPct: ord ? Math.round(ord.integrity) : 100,
        meterColor: (ord?.integrity ?? 100) >= 80 ? '#34D399' : '#F59E0B',
        subBadge: `五星单 ${this.urban.completedCount}`,
      };
    }

    if (this.mode === 'xianxia') {
      const realm = XIANXIA_REALMS[this.xianxia.realmIdx] || XIANXIA_REALMS[0];
      const flying = Boolean(this.engine.player?.isCloudSurfing);
      const artsCount = this.xianxia.comprehendedIds.length;
      return {
        mode: 'xianxia',
        badge: `境界 · ${realm.name}`,
        accent: realm.color,
        primaryText: flying
          ? '腾云驾雾飞行中（自由穿梭六峰 · 按[E]收云落峰）'
          : (this.xianxia.herbs >= 2
            ? `仙草已满 (${this.xianxia.herbs}株)！速赴丹鼎按[E]炼金丹破境！`
            : `百草采药 (${this.xianxia.herbs}/2) · 藏经塔功法 (${artsCount}/3)`),
        meterLabel: '破境灵草',
        meterPct: Math.min(100, Math.round((this.xianxia.herbs / 2) * 100)),
        meterColor: '#5EEAD4',
        subBadge: flying ? '3D祥云御空' : `功法 ${artsCount}/3`,
      };
    }

    const zoneSpec = HORROR_ZONES[this.horror.currentZoneId] || HORROR_ZONES.apt_hub;
    const totalSeals = this.horror.activeSeals.length;
    const sealedCount = this.horror.activeSeals.filter((s) => s.sealed).length;
    const nextDest = this.horror.currentZoneId === 'apt_hub'
      ? HORROR_ZONES[DUNGEON_CYCLE_ORDER[this.horror.dungeonCursor % DUNGEON_CYCLE_ORDER.length]]?.shortName
      : '404公寓';
    return {
      mode: 'horror',
      badge: zoneSpec.shortName,
      accent: '#F43F5E',
      primaryText: totalSeals > 0
        ? `镇魂封条 ${sealedCount}/${totalSeals} · 电梯传送 ${Math.ceil(this.horror.elevatorTimer)}s (->${nextDest})`
        : `404电梯传送倒计时 ${Math.ceil(this.horror.elevatorTimer)}s -> 切入【${nextDest}】`,
      meterLabel: 'SAN理智',
      meterPct: Math.round(this.horror.sanity),
      meterColor: this.horror.sanity > 55 ? '#22D3EE' : (this.horror.sanity > 28 ? '#FACC15' : '#F43F5E'),
      subBadge: this.horror.inSanctuary ? '庇护恢复中' : `净除副本 ${this.horror.dungeonsCleared}`,
    };
  }
}
