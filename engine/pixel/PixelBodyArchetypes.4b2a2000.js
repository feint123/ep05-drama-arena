/**
 * PixelBodyArchetypes — 可扩展 2D 像素人形体型系统（高矮胖瘦 / 骨盆胸廓比例 / 步态权重）
 *
 * 通过参数化身体解剖尺寸与姿态倾向，让主角、小兵、精英与 BOSS 拥有鲜明可辨的体型剪影：
 * - hero_slender   : 主角修长 7 头身黄金比例（长腿、宽肩窄腰、挺拔修身）
 * - lean_agile     : 纤瘦轻盈型（飞剑弟子、红衣女鬼等：细腰长腿、轻快步态）
 * - stocky_brawler : 矮壮敦实型（保安打手、尖酸亲戚等：短粗四肢、宽胸微胖）
 * - heavy_brute    : 高大肥胖/魁梧型（肥硕恶霸、重装佣兵等：明显大肚腩、宽厚背脊、沉重摇摆步）
 * - tall_lanky     : 高瘦诡异型（404伪人邻居、白发长老等：修长脖颈与四肢、微微前倾驼背）
 * - boss_colossus  : 巨型压迫感 BOSS（高大威猛、超宽肩甲、厚重步伐）
 *
 * 支持通过 registerBodyArchetype(id, spec) 动态扩展任意新体型！
 */

export const BODY_ARCHETYPES = {
  // 主角：7 头身修长英雄比例（总腿长 30px vs 躯干 17px，告别短腿！）
  hero_slender: {
    id: 'hero_slender',
    isLarge: false,
    scale: 1.38,
    headW: 9,
    headH: 10,
    neckLen: 4,
    shoulderW: 16,
    waistW: 10,
    hipW: 12,
    bellyBulge: 0,
    lowerBackH: 7,
    chestH: 10,
    thighLen: 15,
    shinLen: 15,
    upperArmLen: 10,
    foreArmLen: 9,
    armThick: 3,
    legThick: 3,
    postureSlouch: 0.0,
    gaitWeight: 0.95,
  },

  // 纤瘦敏捷型（宗门女/青年弟子、红衣鬼影等）
  lean_agile: {
    id: 'lean_agile',
    isLarge: false,
    scale: 1.32,
    headW: 8,
    headH: 9,
    neckLen: 4,
    shoulderW: 14,
    waistW: 8,
    hipW: 11,
    bellyBulge: 0,
    lowerBackH: 6,
    chestH: 9,
    thighLen: 15,
    shinLen: 14,
    upperArmLen: 9,
    foreArmLen: 9,
    armThick: 2,
    legThick: 3,
    postureSlouch: 0.02,
    gaitWeight: 0.82,
  },

  // 矮壮敦实型（矮个保安、暴发户亲戚等）
  stocky_brawler: {
    id: 'stocky_brawler',
    isLarge: false,
    scale: 1.24,
    headW: 10,
    headH: 10,
    neckLen: 3,
    shoulderW: 19,
    waistW: 15,
    hipW: 16,
    bellyBulge: 2,
    lowerBackH: 7,
    chestH: 10,
    thighLen: 11,
    shinLen: 10,
    upperArmLen: 9,
    foreArmLen: 8,
    armThick: 4,
    legThick: 4,
    postureSlouch: 0.06,
    gaitWeight: 1.24,
  },

  // 高大肥胖/魁梧壮汉（重装电击佣兵、肥头大耳恶霸等：宽肩大肚腩）
  heavy_brute: {
    id: 'heavy_brute',
    isLarge: false,
    scale: 1.44,
    headW: 10,
    headH: 10,
    neckLen: 2,
    shoulderW: 22,
    waistW: 20,
    hipW: 19,
    bellyBulge: 5,
    lowerBackH: 9,
    chestH: 12,
    thighLen: 12,
    shinLen: 11,
    upperArmLen: 10,
    foreArmLen: 9,
    armThick: 5,
    legThick: 5,
    postureSlouch: 0.1,
    gaitWeight: 1.48,
  },

  // 高瘦诡异型（404伪人邻居、白发剑道长老：长颈长肢、微驼诡异剪影）
  tall_lanky: {
    id: 'tall_lanky',
    isLarge: false,
    scale: 1.46,
    headW: 8,
    headH: 10,
    neckLen: 6,
    shoulderW: 13,
    waistW: 9,
    hipW: 10,
    bellyBulge: 0,
    lowerBackH: 8,
    chestH: 10,
    thighLen: 17,
    shinLen: 16,
    upperArmLen: 12,
    foreArmLen: 11,
    armThick: 2,
    legThick: 2,
    postureSlouch: 0.2,
    gaitWeight: 0.9,
  },

  // 巨型压迫感 BOSS（宽肩长腿、大骨架）
  boss_colossus: {
    id: 'boss_colossus',
    isLarge: true,
    scale: 1.42,
    headW: 11,
    headH: 12,
    neckLen: 5,
    shoulderW: 25,
    waistW: 17,
    hipW: 19,
    bellyBulge: 2,
    lowerBackH: 10,
    chestH: 14,
    thighLen: 17,
    shinLen: 16,
    upperArmLen: 13,
    foreArmLen: 12,
    armThick: 4,
    legThick: 5,
    postureSlouch: 0.04,
    gaitWeight: 1.38,
  },
};

/** Register a custom body archetype at runtime for new episodes/characters */
export function registerBodyArchetype(id, spec) {
  if (!id || !spec) return;
  BODY_ARCHETYPES[id] = {
    ...BODY_ARCHETYPES.hero_slender,
    ...spec,
    id,
  };
}

/** Resolve body dimensions by archetype ID with optional per-character overrides */
export function resolveBodyArchetype(archetypeId = 'hero_slender', overrides = {}) {
  const base = BODY_ARCHETYPES[archetypeId] || BODY_ARCHETYPES.hero_slender;
  const merged = { ...base, ...overrides };
  merged.bodyH = (merged.lowerBackH || 7) + (merged.chestH || 10);
  return merged;
}
