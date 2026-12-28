/**
 * EP05《像素短剧片场：反杀时刻》重构版剧本库（V20 · 三幕三战区 90 秒爽剧架构）
 * - 基于 2026 红果短剧 & B站热门漫剧/短剧调研，精选 3 大顶流题材：
 *   1) 都市重生·逆袭打脸（《重生之我真不是外卖战神》）
 *   2) 玄幻修仙·沙雕系统（《谁让这个文盲修仙的》）
 *   3) 规则怪谈·微恐反杀（《午夜404：千万别看红字规则》——涵盖 404公寓 / 午夜诡异动物园 / 24H规则便利超市 / 午夜地铁 / 宿管大堂）
 * - 每部短剧 5 集（共 15 集）：前 3 集免费试看，第 4–5 集关注或三连解锁。
 * - 每集均采用「三幕三战区（西区前哨 → 中区掩体回廊 → 东区终极决战）」+ 实景动态过场演出 + 金手指构筑 + 中盘反转抉择 + 关底多阶段 Boss，
 *   自动攻击下完整单集游玩时长精准控制在 1 分 25 秒 ~ 1 分 40 秒。
 */

export const GOLDFINGER_CARDS = {
  ten_year_slap: {
    id: 'ten_year_slap',
    name: '十年功力大逼兜',
    tag: '连招强化',
    color: '#FACC15',
    desc: '普攻伤害 +40%，第 3 段重击击飞范围扩大 45% 并炸出冲击波',
    apply: (s) => { s.atkMult += 0.4; s.finisherRadiusMult += 0.45; },
  },
  trash_talk_arc: {
    id: 'trash_talk_arc',
    name: '嘴炮破防高压电弧',
    tag: '连锁特效',
    color: '#22D3EE',
    desc: '重击与防反自动向周围 4 名反派弹射高压电弧',
    apply: (s) => { s.chainArcs += 4; },
  },
  dragon_armor: {
    id: 'dragon_armor',
    name: '战神不灭体',
    tag: '生存回血',
    color: '#34D399',
    desc: '立刻回复 65 点气血，最大气血 +45，闪避冷却 -25%',
    apply: (s) => { s.maxHp += 45; s.hp = Math.min(s.maxHp, s.hp + 65); s.dashCdMult *= 0.75; },
  },
  parry_god: {
    id: 'parry_god',
    name: '零帧防反大师',
    tag: '极限反杀',
    color: '#FB7299',
    desc: '完美防反判定范围 +50%，防反伤害翻倍并额外回 35% 怒气',
    apply: (s) => { s.parryWindowMult += 0.5; s.parryDmgMult += 1.0; s.parryRageBonus += 20; },
  },
  rage_surge: {
    id: 'rage_surge',
    name: '红温怒气过载',
    tag: '大招循环',
    color: '#F97316',
    desc: '怒气获取速度 +60%，名场面大招伤害 +45%',
    apply: (s) => { s.rageGainMult += 0.6; s.ultDmgMult += 0.45; },
  },
  tenfold_return: {
    id: 'tenfold_return',
    name: '十倍返还协议',
    tag: '修仙专属',
    color: '#38BDF8',
    desc: '受击或防反时召唤紫金天雷十倍反劈攻击者',
    apply: (s) => { s.tenfoldThorns = true; s.atkMult += 0.22; },
  },
  sword_qi_wave: {
    id: 'sword_qi_wave',
    name: '万剑齐发剑阵',
    tag: '修仙专属',
    color: '#A855F7',
    desc: '每次第 3 段御剑额外齐射 3 把追踪飞剑',
    apply: (s) => { s.extraSwords += 3; },
  },
  rule_breaker: {
    id: 'rule_breaker',
    name: '红笔篡改规则',
    tag: '怪谈专属',
    color: '#F43F5E',
    desc: '遵守怪谈规则爽度与怒气 +70%，暴击率 +30%',
    apply: (s) => { s.ruleMaster = true; s.critChance += 0.3; s.hypeMult += 0.35; },
  },
};

export function makeEp(series, cfg) {
  return {
    ...cfg,
    seriesId: series.id,
    seriesTitle: series.title,
    genre: series.genre,
    bgmMode: series.bgmMode,
    themeColor: cfg.themeColor || series.themeColor,
    accentColor: cfg.accentColor || series.accentColor,
    biomeId: cfg.biomeId || series.biomeId,
    sceneBaseId: cfg.sceneBaseId || series.sceneBaseId,
    free: cfg.epNum <= 3,
    playable: true,
    durationLabel: cfg.durationLabel || '约 1.5 分钟',
    num: `第 ${String(cfg.epNum).padStart(2, '0')} 集`,
    goldfingerPool: cfg.goldfingerPool || series.goldfingerPool,
    propKind: cfg.propKind || series.propKind,
    ultName: cfg.ultName || series.ultName,
    ultQuote: cfg.ultQuote || series.ultQuote,
    ultType: cfg.ultType || series.ultType,
    buttonLabels: cfg.buttonLabels || series.buttonLabels,
    attackWords: cfg.attackWords || series.attackWords,
    endings: cfg.endings || series.defaultEndings(cfg),
  };
}

/** 构造标准 90 秒三幕剧结构：Act 1 西区前哨 → Act 2 中区掩体回廊（含动态转折演出）→ Act 3 东区终极决战（含 Boss 实景入场演出） */
export function buildThreeActs({
  act1Name, act1Sub, act1Stamp, act1Banner, w1Weather, w1a, w1b,
  act2Name, act2Sub, act2Stamp, act2Quote, w2Weather, w2a, w2b,
  act3Name, act3Sub, act3Stamp, act3Quote, w3Weather, boss,
}) {
  return [
    {
      name: act1Name,
      sub: act1Sub,
      kineticStamp: act1Stamp || 'ACTION!! 开拍反杀',
      bannerLine: act1Banner,
      weather: w1Weather,
      waveStages: [
        { label: '第 1 波 · 前哨试探', spawns: w1a },
        { label: '第 2 波 · 小队长压阵！', banner: act1Banner || '精英小队长冲上来了！抓红光 ! 一键防反！', spawns: w1b },
      ],
    },
    {
      name: act2Name,
      sub: act2Sub,
      kineticStamp: act2Stamp || '中盘高能反转!!',
      kineticQuote: act2Quote,
      bannerLine: act2Quote,
      weather: w2Weather,
      waveStages: [
        { label: '第 1 波 · 回廊伏击', spawns: w2a },
        { label: '第 2 波 · 双精英封路！', banner: '双精英联手围堵中区回廊，利用掩体迂回反杀！', spawns: w2b },
      ],
    },
    {
      name: act3Name,
      sub: act3Sub,
      kineticStamp: act3Stamp || '终极 BOSS 降临!!',
      kineticQuote: act3Quote || boss.quote,
      bannerLine: act3Quote || boss.quote,
      weather: w3Weather,
      boss,
    },
  ];
}
