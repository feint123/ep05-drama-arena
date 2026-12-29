/**
 * WeaponsLootAndEvents — V30 十大神兵军火库、3D 发光武器掉落拾取、随身武器匣与动态随机世界事件系统
 *
 * 核心体验：
 * 1. 11 款手感迥异的短剧主题武器（含近战4段连招、重剑破防、长戟雷链、双持微冲、黄金加特林、六联榴弹炮、猩红电锯等）；
 * 2. 极致 3D 武器掉落与拾取体验：
 *    - 击败精英/Boss、砸毁补给箱、探索大世界武器架或完成随机事件，均会爆出带稀有度光柱、像素光环与弹跳物理的 3D 旋转武器！
 *    - 走近自动收入【随身武器匣】(亦可按 [E] 立即拾取装备，按 [Q] / [Tab] 或点击 HUD 武器槽随时秒切武器，连招无缝衔接！)；
 * 3. 动态随机世界事件 (RandomEventDirector)：
 *    - 都市：【财阀运钞车队突袭】、【闪送重型无人机空投】；
 *    - 修仙：【九霄天劫神兵铸造】、【镇妖灵渊丹火暴走】；
 *    - 怪谈：【404午夜紧急插播异象】、【冷库失控破笼补给】；
 *    - 完成事件即可爆出传说级金色/紫色重武器与大量爽度怒气！
 */

import { dist } from './PhysicsCollision.ef83217f.js';
import { launchParabolicOrdnance, triggerPixelExplosion } from './ExplosionAndRangedSystem.f60534e5.js';
import { getElevationPxAt } from '../render3d/MountainPeaks3D.79b5ef72.js';

export const WEAPON_CATALOG = {
  palm: {
    id: 'palm',
    rigWeapon: 'palm',
    name: '十年龙王掌',
    shortName: '龙王掌',
    rarity: 'common',
    rarityLabel: '凡品',
    color: '#FACC15',
    bladeCore: '#FFFBEB',
    mode: 'melee',
    atkCooldown: 0.24,
    reach: 124,
    dmgMult: 1.0,
    poiseMult: 1.1,
    vfxStyle: 'golden_palm',
    words: ['啪!!', '大逼兜!!', '脸肿了!!', '龙王怒吼!!'],
    desc: '四段掌风连击，第四击轰出真龙气浪震飞全场',
  },
  dragon_blade: {
    id: 'dragon_blade',
    rigWeapon: 'dragon_blade',
    name: '歪嘴战神金刀',
    shortName: '战神金刀',
    rarity: 'rare',
    rarityLabel: '珍品',
    color: '#F59E0B',
    bladeCore: '#FEF9C3',
    mode: 'melee',
    atkCooldown: 0.23,
    reach: 146,
    dmgMult: 1.28,
    poiseMult: 1.35,
    vfxStyle: 'dragon_slash',
    words: ['金刀斩!!', '霸刀破!!', '横扫千军!!', '龙王开山!!'],
    desc: '大弧度鎏金刀芒，四段连招尾击触发跳劈金焰裂地',
  },
  smg_dual: {
    id: 'smg_dual',
    rigWeapon: 'smg_dual',
    name: '暗夜暴雨双微冲',
    shortName: '暴雨双冲',
    rarity: 'rare',
    rarityLabel: '珍品',
    color: '#38BDF8',
    bladeCore: '#E0F2FE',
    mode: 'rapid_gun',
    shotsPerTrigger: 3,
    atkCooldown: 0.17,
    reach: 340,
    dmgMult: 0.62,
    poiseMult: 0.65,
    vfxStyle: 'cyan_tracers',
    words: ['哒哒哒!!', '暴雨倾泻!!', '双枪体术!!', '弹幕洗地!!'],
    desc: '超高射速双持冲锋枪，第四段触发360°枪斗术环形扫射',
  },
  gatling_gold: {
    id: 'gatling_gold',
    rigWeapon: 'gatling_gold',
    name: '财阀黄金加特林',
    shortName: '黄金加特林',
    rarity: 'legendary',
    rarityLabel: '传说',
    color: '#FACC15',
    bladeCore: '#FFFFFF',
    mode: 'gatling',
    shotsPerTrigger: 5,
    atkCooldown: 0.15,
    reach: 390,
    dmgMult: 0.58,
    poiseMult: 0.85,
    vfxStyle: 'gold_gatling',
    words: ['物理超度!!', '钞能力弹幕!!', '六管齐射!!', '火力覆盖!!'],
    desc: '六管旋转黄金机枪，扇形金属风暴持续压制并撕裂护甲',
  },
  grenade_launcher: {
    id: 'grenade_launcher',
    rigWeapon: 'grenade_launcher',
    name: '六联重型榴弹炮',
    shortName: '重型榴弹炮',
    rarity: 'epic',
    rarityLabel: '史诗',
    color: '#F97316',
    bladeCore: '#FEF08A',
    mode: 'launcher',
    atkCooldown: 0.48,
    reach: 420,
    dmgMult: 1.85,
    poiseMult: 2.2,
    vfxStyle: 'explosive_arc',
    words: ['榴弹洗地!!', '高爆轰炸!!', '连环殉爆!!', '艺术就是爆炸!!'],
    desc: '发射3D抛物线高爆榴弹，直击或落地引爆3D像素火球与连环殉爆',
  },
  spirit_sword: {
    id: 'spirit_sword',
    rigWeapon: 'spirit_sword',
    name: '青云御灵仙剑',
    shortName: '青云灵剑',
    rarity: 'common',
    rarityLabel: '灵器',
    color: '#38BDF8',
    bladeCore: '#FFFFFF',
    mode: 'sword_qi',
    atkCooldown: 0.24,
    reach: 148,
    dmgMult: 1.05,
    poiseMult: 1.15,
    vfxStyle: 'cyan_sword',
    words: ['御剑斩!!', '青云剑气!!', '飞仙破!!', '剑归无极!!'],
    desc: '轻灵剑修四式连击，挥剑同步斩出穿透青云剑气',
  },
  greatsword_heavy: {
    id: 'greatsword_heavy',
    rigWeapon: 'greatsword_heavy',
    name: '玄铁重阙巨剑',
    shortName: '玄铁重剑',
    rarity: 'epic',
    rarityLabel: '地阶极品',
    color: '#FB923C',
    bladeCore: '#FEF08A',
    mode: 'heavy_cleave',
    atkCooldown: 0.36,
    reach: 168,
    dmgMult: 1.72,
    poiseMult: 2.45,
    vfxStyle: 'magma_cleave',
    words: ['重剑无锋!!', '崩山裂地!!', '破甲一击!!', '玄铁镇岳!!'],
    desc: '重剑无锋大巧不工，对Boss韧性条造成2.45倍巨额削韧破防！',
  },
  thunder_halberd: {
    id: 'thunder_halberd',
    rigWeapon: 'thunder_halberd',
    name: '九霄雷霆方天戟',
    shortName: '雷霆方天戟',
    rarity: 'legendary',
    rarityLabel: '天阶神兵',
    color: '#A855F7',
    bladeCore: '#F3E8FF',
    mode: 'thunder_polearm',
    atkCooldown: 0.28,
    reach: 178,
    dmgMult: 1.48,
    poiseMult: 1.65,
    vfxStyle: 'thunder_sweep',
    words: ['紫雷横扫!!', '方天画月!!', '神雷穿云!!', '万钧雷狱!!'],
    desc: '超大半径月牙横扫，每次命中自动降下连锁紫霄神雷电弧！',
  },
  flashlight: {
    id: 'flashlight',
    rigWeapon: 'flashlight',
    name: '404强光镇魂手电',
    shortName: '强光手电',
    rarity: 'common',
    rarityLabel: '制式',
    color: '#22D3EE',
    bladeCore: '#FFFFFF',
    mode: 'beam_melee',
    atkCooldown: 0.24,
    reach: 152,
    dmgMult: 1.0,
    poiseMult: 1.1,
    vfxStyle: 'exorcist_beam',
    words: ['强光显形!!', '贴条镇压!!', '红笔抹杀!!', '破妄净世!!'],
    desc: '扇形强光照射驱散诡异黑雾，第四击盖下红笔抹杀印章',
  },
  peach_wood_sword: {
    id: 'peach_wood_sword',
    rigWeapon: 'peach_wood_sword',
    name: '百年朱砂桃木剑',
    shortName: '朱砂桃木剑',
    rarity: 'rare',
    rarityLabel: '法器',
    color: '#F43F5E',
    bladeCore: '#FFE4E6',
    mode: 'talisman_blade',
    atkCooldown: 0.22,
    reach: 148,
    dmgMult: 1.32,
    poiseMult: 1.35,
    vfxStyle: 'crimson_talisman',
    words: ['急急如律令!!', '朱砂破煞!!', '金符诛邪!!', '天地无极!!'],
    desc: '挥剑激射三道追踪镇魂金符，命中诡异附加驱魔爆燃',
  },
  crimson_chainsaw: {
    id: 'crimson_chainsaw',
    rigWeapon: 'crimson_chainsaw',
    name: '猩红破门重电锯',
    shortName: '破门重电锯',
    rarity: 'legendary',
    rarityLabel: '禁忌传说',
    color: '#EF4444',
    bladeCore: '#FEF2F2',
    mode: 'chainsaw',
    atkCooldown: 0.19,
    reach: 142,
    dmgMult: 1.45,
    poiseMult: 1.9,
    vfxStyle: 'chainsaw_sparks',
    words: ['滋滋撕裂!!', '物理破规矩!!', '电锯惊魂!!', '连门带怪劈碎!!'],
    desc: '高频多段锯齿撕裂判定，火花四溅瞬间削空Boss护甲韧性！',
  },
};

const SERIES_LOOT_POOLS = {
  ep01_dragon_king: ['dragon_blade', 'smg_dual', 'grenade_launcher', 'gatling_gold'],
  ep02_cultivation_sys: ['greatsword_heavy', 'dragon_blade', 'thunder_halberd', 'grenade_launcher'],
  ep03_rule_horror: ['peach_wood_sword', 'smg_dual', 'grenade_launcher', 'crimson_chainsaw'],
};

export function getDefaultWeaponIdForSeries(sceneId = 'ep01_dragon_king') {
  if (sceneId === 'ep02_cultivation_sys') return 'spirit_sword';
  if (sceneId === 'ep03_rule_horror') return 'flashlight';
  return 'palm';
}

export function initPlayerWeaponArsenal(engine, sceneId = 'ep01_dragon_king') {
  const starterId = getDefaultWeaponIdForSeries(sceneId);
  const p = engine.player;
  p.weaponBag = [starterId];
  p.activeWeaponId = starterId;
  applyEquippedWeaponToRig(engine, starterId, { silent: true });

  // Spawn world weapon racks from active blueprint!
  engine.weaponDrops = [];
  const spawns = engine.scene?.activeBlueprint?.weaponSpawns || [];
  spawns.forEach((sp, idx) => {
    spawnWeaponDrop(engine, sp.x, sp.y, sp.weaponId, { isWorldRack: true, idSuffix: `rack_${idx}` });
  });

  // Also spawn 1 nearby teaser weapon drop right ahead of Act 1 start so players immediately experience weapon pickup!
  const pool = SERIES_LOOT_POOLS[sceneId] || SERIES_LOOT_POOLS.ep01_dragon_king;
  spawnWeaponDrop(engine, p.x + 148, p.y - 26, pool[0], { isWorldRack: false, popHop: true });

  engine.randomEventState = {
    cooldown: 11.5,
    activeEvent: null,
    completedCount: 0,
  };
}

export function applyEquippedWeaponToRig(engine, weaponId, { silent = false } = {}) {
  const spec = WEAPON_CATALOG[weaponId] || WEAPON_CATALOG.palm;
  const p = engine.player;
  if (!p) return spec;
  p.activeWeaponId = spec.id;
  if (!p.weaponBag) p.weaponBag = [spec.id];
  if (!p.weaponBag.includes(spec.id)) p.weaponBag.push(spec.id);

  p.rig?.setWeapon?.(spec.rigWeapon, {
    bladeOuter: spec.color,
    bladeCore: spec.bladeCore,
  });

  if (!silent) {
    engine.audio?.playChoiceConfirm?.();
    engine.floatTexts?.push({
      x: p.x,
      y: p.y - 54,
      text: `切换武器【${spec.name}】`,
      color: spec.color,
      scale: 1.24,
      life: 0.95,
      maxLife: 0.95,
    });
    engine.effects?.push({
      kind: 'shockwave',
      x: p.x,
      y: p.y - 12,
      zPx: p.elevationPx || 0,
      radius: 58,
      color: spec.color,
      life: 0.24,
      maxLife: 0.24,
    });
    engine._emitHud?.();
  }
  return spec;
}

export function cyclePlayerWeapon(engine, step = 1) {
  const p = engine.player;
  if (!p?.weaponBag || p.weaponBag.length <= 1) {
    if (p) {
      engine.floatTexts?.push({
        x: p.x,
        y: p.y - 48,
        text: '击败精英或拾取光柱获取更多武器!',
        color: '#94A3B8',
        scale: 1.0,
        life: 0.85,
        maxLife: 0.85,
      });
    }
    return null;
  }
  const curIdx = Math.max(0, p.weaponBag.indexOf(p.activeWeaponId));
  const nextIdx = (curIdx + step + p.weaponBag.length) % p.weaponBag.length;
  return applyEquippedWeaponToRig(engine, p.weaponBag[nextIdx]);
}

export function spawnWeaponDrop(engine, x, y, weaponId = null, { isWorldRack = false, popHop = true, idSuffix = '' } = {}) {
  const sceneId = engine.scene?.sceneId || 'ep01_dragon_king';
  const pool = SERIES_LOOT_POOLS[sceneId] || SERIES_LOOT_POOLS.ep01_dragon_king;
  const chosenId = weaponId && WEAPON_CATALOG[weaponId]
    ? weaponId
    : pool[Math.floor(Math.random() * pool.length)];
  const spec = WEAPON_CATALOG[chosenId];

  if (!engine.weaponDrops) engine.weaponDrops = [];
  if (engine.weaponDrops.length >= 16) {
    engine.weaponDrops.shift();
  }

  const bp = engine.scene?.activeBlueprint;
  const floorZ = getElevationPxAt(bp, x, y);
  const angle = Math.random() * Math.PI * 2;
  engine.weaponDrops.push({
    id: `wdrop_${chosenId}_${idSuffix || Math.random().toString(36).slice(2, 7)}`,
    weaponId: chosenId,
    spec,
    x,
    y,
    z: floorZ + (popHop ? 26 : 12),
    floorZ,
    vx: popHop ? Math.cos(angle) * 64 : 0,
    vy: popHop ? Math.sin(angle) * 42 : 0,
    vz: popHop ? 150 : 0,
    settled: !popHop,
    isWorldRack,
    spin: Math.random() * 6.28,
    age: 0,
    life: isWorldRack ? 9999 : 45,
  });
}

export function tryPickupNearbyWeapon(engine, manualTrigger = false) {
  const p = engine.player;
  if (!p || !engine.weaponDrops?.length) return false;

  let bestIdx = -1;
  let bestDist = 1e9;
  for (let i = 0; i < engine.weaponDrops.length; i++) {
    const d = engine.weaponDrops[i];
    if (d.age < 0.28) continue;
    const dd = dist(p.x, p.y, d.x, d.y);
    if (dd < bestDist) {
      bestDist = dd;
      bestIdx = i;
    }
  }

  if (bestIdx < 0) return false;
  const drop = engine.weaponDrops[bestIdx];
  const alreadyOwned = p.weaponBag?.includes(drop.weaponId);

  // Auto-pickup brand-new weapons within 52px; manual [E] picks up / swaps within 86px!
  const threshold = manualTrigger ? 86 : (alreadyOwned ? 0 : 52);
  if (bestDist > threshold) return false;

  engine.weaponDrops.splice(bestIdx, 1);
  if (!alreadyOwned) {
    applyEquippedWeaponToRig(engine, drop.weaponId, { silent: true });
    engine.audio?.playChoiceConfirm?.();
    engine.shake?.add(0.18);
    engine.floatTexts?.push({
      x: p.x,
      y: p.y - 58,
      text: `拾取${drop.spec.rarityLabel}【${drop.spec.name}】!`,
      color: drop.spec.color,
      scale: 1.34,
      life: 1.15,
      maxLife: 1.15,
    });
    engine.effects?.push({
      kind: 'shockwave',
      x: drop.x,
      y: drop.y - 14,
      zPx: drop.floorZ,
      radius: 72,
      color: drop.spec.color,
      life: 0.3,
      maxLife: 0.3,
    });
    engine._emitHud?.();
  } else {
    // Duplicate pickup switches to it & grants bonus Rage + Hype!
    applyEquippedWeaponToRig(engine, drop.weaponId, { silent: true });
    p.rage = Math.min(100, p.rage + 24);
    p.hype += 180;
    engine.floatTexts?.push({
      x: p.x,
      y: p.y - 54,
      text: `武器充能【${drop.spec.shortName}】+24怒气!`,
      color: drop.spec.color,
      scale: 1.2,
      life: 0.95,
      maxLife: 0.95,
    });
    engine._emitHud?.();
  }
  return true;
}

/**
 * Fires weapon-specific projectiles / explosive grenades / thunder chains during hero combo attacks!
 */
export function executeWeaponSpecialAttackEffects(engine, spec, aimAngle, isFinisher, step) {
  const p = engine.player;
  if (!p || !spec) return;

  if (spec.mode === 'rapid_gun' || spec.mode === 'gatling') {
    const count = spec.shotsPerTrigger || 3;
    const spreadTotal = spec.mode === 'gatling' ? 0.34 : (isFinisher ? Math.PI * 1.5 : 0.22);
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * spreadTotal;
      const a = aimAngle + offset;
      const spd = spec.mode === 'gatling' ? 680 : 620;
      engine.projectiles.push({
        fromPlayer: true,
        kind: spec.mode === 'gatling' ? 'black_card' : 'sword_crescent',
        angle: a,
        pierce: spec.mode === 'gatling' ? 2 : 1,
        hitIds: new Set(),
        x: p.x + Math.cos(a) * 26,
        y: p.y - 14 + Math.sin(a) * 20,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        radius: spec.mode === 'gatling' ? 11 : 9,
        dmg: Math.round(24 * p.atkMult * spec.dmgMult * (isFinisher ? 1.35 : 1.0)),
        color: spec.color,
        life: 0.62,
      });
    }
    engine.shake?.add(spec.mode === 'gatling' ? 0.16 : 0.08);
  } else if (spec.mode === 'launcher') {
    // Launch a real 3D parabolic explosive 40mm grenade toward the nearest enemy in aim cone or aim cursor!
    let targetX = p.x + Math.cos(aimAngle) * 260;
    let targetY = p.y + Math.sin(aimAngle) * 260;
    let bestD = 430;
    for (const e of engine.enemies || []) {
      if (e.hp <= 0) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < bestD && d > 48) {
        bestD = d;
        targetX = e.x;
        targetY = e.y;
      }
    }
    launchParabolicOrdnance(engine, {
      kind: 'grenade_40mm',
      fromPlayer: true,
      startX: p.x + Math.cos(aimAngle) * 22,
      startY: p.y + Math.sin(aimAngle) * 18,
      startZPx: 30,
      targetX,
      targetY,
      damage: Math.round(115 * p.atkMult * (isFinisher ? 1.35 : 1.0)),
      blastRadius: isFinisher ? 152 : 124,
    });
    if (isFinisher) {
      // 4th hit fires twin cluster shells!
      for (const side of [-0.32, 0.32]) {
        launchParabolicOrdnance(engine, {
          kind: 'grenade_40mm',
          fromPlayer: true,
          startX: p.x,
          startY: p.y,
          startZPx: 30,
          targetX: p.x + Math.cos(aimAngle + side) * 235,
          targetY: p.y + Math.sin(aimAngle + side) * 235,
          damage: Math.round(88 * p.atkMult),
          blastRadius: 112,
        });
      }
    }
  } else if (spec.mode === 'talisman_blade') {
    const bolts = isFinisher ? 3 : 1;
    for (let i = 0; i < bolts; i++) {
      const a = aimAngle + (i - (bolts - 1) * 0.5) * 0.24;
      engine.projectiles.push({
        fromPlayer: true,
        kind: 'talisman',
        angle: a,
        homing: true,
        pierce: 2,
        hitIds: new Set(),
        x: p.x + Math.cos(a) * 24,
        y: p.y - 12 + Math.sin(a) * 20,
        vx: Math.cos(a) * 520,
        vy: Math.sin(a) * 520,
        radius: 13,
        dmg: Math.round(28 * p.atkMult),
        color: '#F43F5E',
        life: 0.72,
      });
    }
  } else if (spec.mode === 'thunder_polearm' && (step >= 1 || isFinisher)) {
    // Summon 3D heavenly lightning bolt onto closest enemy in sweep!
    let target = null;
    let best = 240;
    for (const e of engine.enemies || []) {
      if (e.hp <= 0) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < best) {
        best = d;
        target = e;
      }
    }
    if (target) {
      engine.effects.push({
        kind: 'lightning', radius: 110,
        x: target.x,
        y: target.y,
        zPx: target.elevationPx || 0,
        color: '#A855F7',
        life: 0.28,
        maxLife: 0.28,
      });
      engine._damageEnemy?.(target, Math.round(34 * p.atkMult), {
        isCrit: true,
        knockForce: 180,
        fromX: p.x,
        fromY: p.y,
        word: '九霄神雷!',
        poiseDmg: 24,
      });
    }
  } else if (spec.mode === 'heavy_cleave' && (step === 1 || isFinisher)) {
    // Earth-shattering heavy greatsword slam shockwave!
    const slamX = p.x + Math.cos(aimAngle) * 68;
    const slamY = p.y + Math.sin(aimAngle) * 68;
    engine.scene?.stampDecal?.('crater', slamX, slamY, '#1E293B');
    engine.hd2d?.waterRaytracer?.triggerExplosionWave?.(slamX, slamY, 130, 1.35);
    engine.effects.push({
      kind: 'gold_boom',
      x: slamX,
      y: slamY,
      zPx: p.elevationPx || 0,
      radius: 108,
      color: '#FB923C',
      life: 0.34,
      maxLife: 0.34,
    });
  }
}

// ==================== MASSIVE DYNAMIC EMERGENT RANDOM WORLD EVENTS (24 EVENTS + SHUFFLE DIRECTOR) ====================

const RANDOM_EVENT_TEMPLATES = {
  ep01_dragon_king: [
    {
      id: 'evt_cash_convoy',
      title: '突发随机事件 · 财阀重装军火押运队！',
      desc: '击溃重装榴弹小队，夺取传说【财阀黄金加特林】！',
      enemyTypes: ['grenade_merc', 'taser_merc'],
      rewardWeapon: 'gatling_gold',
      bannerColor: '#FACC15',
    },
    {
      id: 'evt_drone_drop',
      title: '突发空投补给 · 闪送黑金无人机降落！',
      desc: '击碎空投重火力护卫，拾取【六联重型榴弹炮】！',
      enemyTypes: ['grenade_merc', 'security_guard'],
      rewardWeapon: 'grenade_launcher',
      bannerColor: '#38BDF8',
    },
    {
      id: 'evt_red_carpet_ambush',
      title: '街头名场面 · 钟楼大剧院红毯截杀！',
      desc: '财阀私兵封锁首映红毯！反杀夺取【歪嘴战神金刀】！',
      enemyTypes: ['taser_merc', 'snob_relative'],
      rewardWeapon: 'dragon_blade',
      bannerColor: '#F59E0B',
    },
    {
      id: 'evt_night_market_brawl',
      title: '烟火街区奇遇 · 老街夜市恶霸掀摊！',
      desc: '替烧烤摊主出头镇压打手，赢取【暗夜暴雨双微冲】！',
      enemyTypes: ['security_guard', 'taser_merc'],
      rewardWeapon: 'smg_dual',
      bannerColor: '#22D3EE',
    },
    {
      id: 'evt_cyber_van_hack',
      title: '突发悬赏 · 财阀黑客信号车越界！',
      desc: '摧毁黑金公关车护卫，缴获传说【财阀黄金加特林】！',
      enemyTypes: ['taser_merc', 'grenade_merc'],
      rewardWeapon: 'gatling_gold',
      bannerColor: '#EAB308',
    },
    {
      id: 'evt_rooftop_vip_rescue',
      title: '豪门突发短剧 · 落难千金街头求援！',
      desc: '击退逼婚保镖团，获赠珍品【歪嘴战神金刀】！',
      enemyTypes: ['snob_relative', 'security_guard', 'taser_merc'],
      rewardWeapon: 'dragon_blade',
      bannerColor: '#FB7185',
    },
    {
      id: 'evt_underground_fight_club',
      title: '热血街头擂台 · 铁笼地下拳王踢馆！',
      desc: '正面击溃重装拳霸，赢走史诗【六联重型榴弹炮】！',
      enemyTypes: ['grenade_merc', 'grenade_merc'],
      rewardWeapon: 'grenade_launcher',
      bannerColor: '#F97316',
    },
    {
      id: 'evt_armored_limo_chase',
      title: '全城通缉奇遇 · 黑金礼宾车队拦路！',
      desc: '撕裂私兵包围网，缴获双持【暗夜暴雨双微冲】！',
      enemyTypes: ['taser_merc', 'security_guard', 'snob_relative'],
      rewardWeapon: 'smg_dual',
      bannerColor: '#38BDF8',
    },
  ],
  ep02_cultivation_sys: [
    {
      id: 'evt_heaven_forge',
      title: '天降异象奇遇 · 九霄天劫神兵出世！',
      desc: '天雷劈落古剑台！击败护宝丹修夺取【九霄雷霆方天戟】！',
      enemyTypes: ['mortar_alchemist', 'sword_elder'],
      rewardWeapon: 'thunder_halberd',
      bannerColor: '#A855F7',
    },
    {
      id: 'evt_pill_outbreak',
      title: '宗门突发异变 · 爆炎丹炉灵火失控！',
      desc: '镇压暴走爆炎丹修，夺取地阶极品【玄铁重阙巨剑】！',
      enemyTypes: ['mortar_alchemist', 'mortar_alchemist'],
      rewardWeapon: 'greatsword_heavy',
      bannerColor: '#FB923C',
    },
    {
      id: 'evt_spirit_vein_surge',
      title: '仙门奇遇 · 沧海灵脉泉眼喷发！',
      desc: '击退觊觎灵泉的内门长老，凝聚【歪嘴战神金刀】！',
      enemyTypes: ['sword_elder', 'sect_disciple'],
      rewardWeapon: 'dragon_blade',
      bannerColor: '#2DD4BF',
    },
    {
      id: 'evt_demon_seal_crack',
      title: '秘境警报 · 镇妖古碑封印松动！',
      desc: '斩灭破封魔修残党，夺取天阶神兵【九霄雷霆方天戟】！',
      enemyTypes: ['sword_elder', 'mortar_alchemist'],
      rewardWeapon: 'thunder_halberd',
      bannerColor: '#C084FC',
    },
    {
      id: 'evt_black_market_auction',
      title: '修真坊市风波 · 黑市秘宝当街截胡！',
      desc: '反杀夺宝恶修，收入地阶重器【玄铁重阙巨剑】！',
      enemyTypes: ['sect_disciple', 'sword_elder', 'sect_disciple'],
      rewardWeapon: 'greatsword_heavy',
      bannerColor: '#F59E0B',
    },
    {
      id: 'evt_sword_tomb_resonance',
      title: '剑意共鸣奇遇 · 万剑冢残魂试炼！',
      desc: '通过古剑灵守护试炼，获赐鎏金【歪嘴战神金刀】！',
      enemyTypes: ['sword_elder', 'sword_elder'],
      rewardWeapon: 'dragon_blade',
      bannerColor: '#38BDF8',
    },
    {
      id: 'evt_alchemy_caravan',
      title: '宗门悬赏 · 丹鼎阁震天雷押运劫！',
      desc: '截获叛宗丹师火器匣，夺取【六联重型榴弹炮】！',
      enemyTypes: ['mortar_alchemist', 'sect_disciple'],
      rewardWeapon: 'grenade_launcher',
      bannerColor: '#F97316',
    },
    {
      id: 'evt_bell_tower_tribulation',
      title: '晨钟宝阁异象 · 九霄天音引雷劫！',
      desc: '击败借雷渡劫的护法长老，赢取【九霄雷霆方天戟】！',
      enemyTypes: ['sword_elder', 'mortar_alchemist', 'sect_disciple'],
      rewardWeapon: 'thunder_halberd',
      bannerColor: '#5EEAD4',
    },
  ],
  ep03_rule_horror: [
    {
      id: 'evt_midnight_broadcast',
      title: '404突发异象 · 午夜红字紧急插播！',
      desc: '摧毁掷弹诡影的信号源，夺取禁忌【猩红破门重电锯】！',
      enemyTypes: ['cursed_bomber', 'red_shadow'],
      rewardWeapon: 'crimson_chainsaw',
      bannerColor: '#F43F5E',
    },
    {
      id: 'evt_exorcist_cache',
      title: '怪谈随机救援 · 守夜人遗落封魔箱！',
      desc: '击退围守诡影，拾取高阶法器【百年朱砂桃木剑】！',
      enemyTypes: ['cursed_bomber', 'fake_neighbor'],
      rewardWeapon: 'peach_wood_sword',
      bannerColor: '#22D3EE',
    },
    {
      id: 'evt_ghost_bus_arrival',
      title: '404规则奇遇 · 末班幽灵公交违规靠站！',
      desc: '肃清下车的伪人乘客，搜获重火力【六联重型榴弹炮】！',
      enemyTypes: ['fake_neighbor', 'cursed_bomber', 'fake_neighbor'],
      rewardWeapon: 'grenade_launcher',
      bannerColor: '#FB923C',
    },
    {
      id: 'evt_lighthouse_eclipse',
      title: '雾海海岸警报 · 404 灯塔光束短暂熄灭！',
      desc: '抵御趁雾登岸的红衣诡影，夺取【猩红破门重电锯】！',
      enemyTypes: ['red_shadow', 'red_shadow'],
      rewardWeapon: 'crimson_chainsaw',
      bannerColor: '#E11D48',
    },
    {
      id: 'evt_zoo_cage_breach',
      title: '怪谈动物园异动 · 午夜铁笼封条脱落！',
      desc: '镇压暴走巡夜伪人，缴获速射【暗夜暴雨双微冲】！',
      enemyTypes: ['fake_neighbor', 'red_shadow'],
      rewardWeapon: 'smg_dual',
      bannerColor: '#38BDF8',
    },
    {
      id: 'evt_payphone_ringing',
      title: '街头规则怪谈 · 红色公话亭午夜来电！',
      desc: '斩断电话亭怨念实体，拾取【百年朱砂桃木剑】！',
      enemyTypes: ['red_shadow', 'cursed_bomber'],
      rewardWeapon: 'peach_wood_sword',
      bannerColor: '#FACC15',
    },
    {
      id: 'evt_clinic_quarantine',
      title: '404急诊室警报 · 隔离病房红雾外泄！',
      desc: '清理失控护士诡影，夺取禁忌【猩红破门重电锯】！',
      enemyTypes: ['red_shadow', 'fake_neighbor', 'cursed_bomber'],
      rewardWeapon: 'crimson_chainsaw',
      bannerColor: '#FB7185',
    },
    {
      id: 'evt_vhs_cursed_screening',
      title: '午夜录像厅异象 · 禁忌雪花母带自动放映！',
      desc: '击碎爬出屏幕的噪波诡影，缴获【暗夜暴雨双微冲】！',
      enemyTypes: ['cursed_bomber', 'cursed_bomber'],
      rewardWeapon: 'smg_dual',
      bannerColor: '#22D3EE',
    },
  ],
};

function isEventPointBlocked(engine, cx, cy, pad = 56) {
  const obs = engine.obstacles || [];
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i];
    if (o.noCollide) continue;
    if (Math.abs(cx - o.x) < o.w * 0.5 + pad && Math.abs(cy - o.y) < o.h * 0.5 + pad) {
      return true;
    }
  }
  const pools = engine.scene?.activeBlueprint?.waterPools3D || [];
  for (let i = 0; i < pools.length; i++) {
    const wp = pools[i];
    if (cx >= wp.x - 24 && cx <= wp.x + wp.w + 24 && cy >= wp.y - 24 && cy <= wp.y + wp.h + 24) {
      return true;
    }
  }
  return false;
}

function findCleanEventSpot(engine, px, py) {
  const worldW = engine.scene?.worldW || 5120;
  const worldH = engine.scene?.worldH || 3584;
  const baseAng = Math.random() * Math.PI * 2;

  for (let attempt = 0; attempt < 20; attempt++) {
    const a = baseAng + (attempt * Math.PI * 2) / 20;
    const rad = 195 + (attempt % 4) * 42;
    const cx = Math.max(168, Math.min(worldW - 168, px + Math.cos(a) * rad));
    const cy = Math.max(204, Math.min(worldH - 172, py + Math.sin(a) * rad * 0.85));
    if (!isEventPointBlocked(engine, cx, cy, 82)) {
      return { x: cx, y: cy };
    }
  }
  return {
    x: Math.max(168, Math.min(worldW - 168, px)),
    y: Math.max(204, Math.min(worldH - 172, py)),
  };
}

export function updateWeaponDropsAndRandomEvents(engine, dt) {
  const p = engine.player;
  if (!p) return;

  // 1. Update 3D Weapon Drops physics & auto-pickup
  if (engine.weaponDrops?.length) {
    for (let i = engine.weaponDrops.length - 1; i >= 0; i--) {
      const d = engine.weaponDrops[i];
      d.age += dt;
      d.life -= dt;
      d.spin += dt * 2.4;
      if (d.life <= 0) {
        engine.weaponDrops.splice(i, 1);
        continue;
      }
      if (!d.settled) {
        d.vz -= 440 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        if (d.z <= d.floorZ + 10) {
          d.z = d.floorZ + 10;
          if (Math.abs(d.vz) > 45) {
            d.vz = Math.abs(d.vz) * 0.42;
            d.vx *= 0.55;
            d.vy *= 0.55;
          } else {
            d.vz = 0;
            d.vx = 0;
            d.vy = 0;
            d.settled = true;
          }
        }
      }
    }
    tryPickupNearbyWeapon(engine, false);
  }

  // 2. Dynamic Emergent Random World Events Director (24 non-repeating shuffle-deck events across 3 worlds!)
  if (engine.director?.isActive?.() || engine.state === 'victory' || engine.state === 'gameover') return;
  if (!engine.randomEventState) {
    engine.randomEventState = { cooldown: 9.5, activeEvent: null, completedCount: 0, deck: [] };
  }
  const st = engine.randomEventState;

  if (!st.activeEvent) {
    // Run random events in both active combat episodes AND Free-Roam Exploration Mode!
    if (!engine.running || engine.paused || engine.modalPaused || engine.cutscene || engine.finaleTimer > 0) return;
    st.cooldown -= dt;
    if (st.cooldown <= 0 && (engine.enemies?.length || 0) <= 8) {
      triggerRandomWorldEvent(engine);
      st.cooldown = engine.freeRoamMode ? 16 : 21;
    }
  } else {
    const evt = st.activeEvent;
    evt.timer -= dt;
    const guardsAlive = (engine.enemies || []).some((e) => e.randomEventId === evt.uid && e.hp > 0);
    if (!guardsAlive) {
      // Event Cleared! Big celebratory explosion of loot, hype & weapon drop!
      st.completedCount++;
      spawnWeaponDrop(engine, evt.x, evt.y, evt.rewardWeapon, { popHop: true });
      p.hp = Math.min(p.maxHp, p.hp + 38);
      p.rage = Math.min(100, p.rage + 38);
      p.hype += 520;
      engine.effects.push({
        kind: 'lightning', radius: 110,
        x: evt.x,
        y: evt.y,
        zPx: getElevationPxAt(engine.scene?.activeBlueprint, evt.x, evt.y),
        color: evt.bannerColor,
        life: 0.36,
        maxLife: 0.36,
      });
      engine.callbacks?.onActBanner?.('随机奇遇达成！', `爆出神兵【${WEAPON_CATALOG[evt.rewardWeapon]?.name || '秘宝'}】+38HP +38怒气！`);
      st.activeEvent = null;
    } else if (evt.timer <= 0) {
      st.activeEvent = null;
    }
  }
}

export function triggerRandomWorldEvent(engine) {
  const p = engine.player;
  if (!p) return null;
  const sceneId = engine.scene?.sceneId || 'ep01_dragon_king';
  const templates = RANDOM_EVENT_TEMPLATES[sceneId] || RANDOM_EVENT_TEMPLATES.ep01_dragon_king;

  const st = engine.randomEventState || (engine.randomEventState = { cooldown: 16, activeEvent: null, completedCount: 0, deck: [] });
  if (!st.deck || st.deck.length === 0 || st.deckSceneId !== sceneId) {
    st.deckSceneId = sceneId;
    st.deck = templates.map((_, i) => i);
    for (let i = st.deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = st.deck[i];
      st.deck[i] = st.deck[j];
      st.deck[j] = tmp;
    }
  }
  const tplIdx = st.deck.pop();
  const tpl = templates[tplIdx % templates.length];

  const spot = findCleanEventSpot(engine, p.x, p.y);
  const ex = spot.x;
  const ey = spot.y;
  const uid = `revt_${Date.now()}`;

  // Dramatic sky-drop lightning / flare arrival!
  engine.effects?.push({
    kind: 'lightning', radius: 110,
    x: ex,
    y: ey,
    zPx: getElevationPxAt(engine.scene?.activeBlueprint, ex, ey),
    color: tpl.bannerColor,
    life: 0.4,
    maxLife: 0.4,
  });
  triggerPixelExplosion(engine, {
    x: ex,
    y: ey,
    radius: 78,
    damage: 0,
    fromPlayer: false,
    fromEnemy: false,
    coreColor: '#FFFFFF',
    fireColor: tpl.bannerColor,
    smokeColor: '#1E293B',
    label: '突发奇遇降临!!',
  });

  tpl.enemyTypes.forEach((etype, idx) => {
    const offA = (idx / Math.max(1, tpl.enemyTypes.length)) * Math.PI * 2;
    let gx = ex + Math.cos(offA) * 34;
    let gy = ey + Math.sin(offA) * 24;
    if (isEventPointBlocked(engine, gx, gy, 34)) {
      gx = ex;
      gy = ey;
    }
    const e = engine._makeEnemy?.(
      etype,
      gx,
      gy,
      engine.actIndex || 0,
      { elite: idx === 0, eliteName: idx === 0 ? '突发悬赏头目' : '' }
    );
    if (e) {
      e.randomEventId = uid;
      engine._resolveObstacleCollisions?.(e);
      engine.enemies.push(e);
    }
  });

  const evt = {
    uid,
    ...tpl,
    x: ex,
    y: ey,
    radius: 108,
    timer: 38,
  };
  st.activeEvent = evt;
  engine.callbacks?.onActBanner?.(tpl.title, tpl.desc);
  engine.callbacks?.onSubtitle?.('突发随机事件', tpl.desc, tpl.bannerColor, 3600);
  engine._emitHud?.();
  return evt;
}
