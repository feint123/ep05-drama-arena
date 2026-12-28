/**
 * FestivalSystem — Systematic, Extensible Festival Content Registry for Bilibili Toy Games
 *
 * Every festival pack is declared cleanly in ONE place with standardized slots:
 *   - ui:       CSS class, title kicker, badge, palette, animated pixel ornament style
 *   - map:      dedicated biomeId, obstacle/prop style, ambient sky FX
 *   - heroSkin: festive hat/costume, scarf colors, dash trail & foot aura palette
 *   - weaponSkins: declarative per-weapon festive display names & projectile/hit palettes
 *   - enemies:  festival-exclusive mobs & Bosses + mob injection rate
 *   - vfx:      kill firework probability & festive particle palette
 *
 * Adding future festivals (Dragon Boat, Mid-Autumn, Spring Festival, Halloween) only
 * requires adding one entry to FESTIVAL_THEMES + its sprites/biome.
 */

export const FESTIVAL_THEMES = {
  default: {
    id: 'default',
    name: '赛博霓虹',
    shortName: '默认赛博',
    badge: '常规版本',
    kicker: 'B站 Toy · EP04',
    summary: '经典随机赛博地形与全梗大乱斗',
    className: '',
    biomeId: '',
    ambientLanterns: false,
    accent: '#23ADE5',
    secondary: '#FB7299',
    heroSkin: null,
    bossCosmetics: null,
    weaponCosmetics: null,
    mapTheme: null,
    weaponSkins: {},
    enemies: {
      mobs: [],
      miniBosses: [],
      midBosses: [],
      finalBosses: [],
      mobReplaceRate: 0,
    },
    vfx: {
      killFireworkRate: 0,
      palette: ['#23ADE5', '#FB7299', '#FACC15'],
    },
  },
  lantern_festival: {
    id: 'lantern_festival',
    name: '元宵花灯节',
    shortName: '元宵花灯',
    badge: '节日限定',
    kicker: '元宵花灯特别版 · 汤圆满碗',
    summary: '限定庙会花灯地图 · 元宵武器换装 · 限定怪&Boss：汤圆王 / 醒狮年兽',
    className: 'theme-lantern',
    biomeId: 'lantern_fair',
    ambientLanterns: false,
    accent: '#FACC15',
    secondary: '#EF4444',
    dateWindows: [
      { startMonth: 1, startDay: 20, endMonth: 3, endDay: 15 },
    ],
    mapTheme: {
      id: 'lantern_fair_props',
      voidStyle: 'canal_water',
      voidDeep: '#09111E',
      voidRipple: 'rgba(250, 204, 21, 0.16)',
      bankTop: '#7F1D1D',
      bankTrim: '#FACC15',
      bankShadow: '#2B0B10',
      bridgeDeck: '#7C2D12',
      bridgePlank: '#9A3412',
      bridgeRail: '#FACC15',
      highwayFill: 'rgba(127, 29, 29, 0.32)',
      highwayLine: 'rgba(250, 204, 21, 0.34)',
      centerRingOuter: 'rgba(250, 204, 21, 0.42)',
      centerRingInner: 'rgba(239, 68, 68, 0.38)',
      obstacleStyle: 'lantern_pavilion',
      boostPadStyle: 'dragon_carpet',
      boostPadLabel: '疾行',
      chargeStationStyle: 'blessing_censer',
      portalStyle: 'koi_lantern',
      portalLabel: '花灯门',
      propStyle: 'festival_market',
      groundedLanternPoles: true,
    },
    heroSkin: {
      id: 'lion_hood',
      name: '醒狮虎头帽',
      hatPrimary: '#DC2626',
      hatTrim: '#FACC15',
      hatFur: '#FEF9C3',
      scarfColor: '#EF4444',
      scarfHighlight: '#FDE047',
      auraColor: '#F59E0B',
      trailPalette: ['#FEF08A', '#F97316', '#EF4444'],
    },
    bossCosmetics: {
      id: 'lantern_crown',
      name: '元宵花灯王冠',
      hatPrimary: '#DC2626',
      hatTrim: '#FACC15',
      hatFur: '#FEF9C3',
      tasselColor: '#EF4444',
      lanternPrimary: '#EF4444',
      lanternGlow: '#FEF08A',
      auraColor: '#F59E0B',
      skipTypeIds: ['boss_tangyuan_king', 'boss_lion_nian'],
    },
    weaponCosmetics: {
      id: 'lantern_armory',
      primary: '#EF4444',
      accent: '#FACC15',
      highlight: '#FEF08A',
      badgeStyle: 'lantern',
      projectileStyle: 'lantern',
      summonHat: true,
      orbitLanterns: true,
      effectStyle: 'firework_gold',
    },
    weaponSkins: {
      coin_triple: { name: '元宵金元宝', color: '#FDE047', accent: '#F59E0B', style: 'ingot' },
      volt_chain: { name: '烟花雷弧灯', color: '#FACC15', accent: '#EF4444', style: 'firecracker' },
      question_mark: { name: '猜灯谜红笺', color: '#EF4444', accent: '#FDE047', style: 'lantern' },
      boomerang_slap: { name: '鎏金糖画镖', color: '#F59E0B', accent: '#FEF08A', style: 'ingot' },
      dog_wave: { name: '醒狮锣鼓浪', color: '#FACC15', accent: '#DC2626', style: 'gong' },
      hakimi_claw: { name: '醒狮招财爪', color: '#F97316', accent: '#FDE047', style: 'lion' },
      danmaku_shield: { name: '花灯护体阵', color: '#EF4444', accent: '#FACC15', style: 'lantern' },
      zhouli_scroll: { name: '爆竹礼炮筒', color: '#DC2626', accent: '#FDE047', style: 'firecracker' },
      loot_bag: { name: '招财红包袋', color: '#EF4444', accent: '#FACC15', style: 'ingot' },
      kun_ball: { name: '黑芝麻大汤圆', color: '#F8FAFC', accent: '#334155', style: 'tangyuan' },
      muyu_zen: { name: '闹元宵大铜锣', color: '#F59E0B', accent: '#DC2626', style: 'gong' },
      kemu3_step: { name: '元宵舞龙步', color: '#EF4444', accent: '#FDE047', style: 'dragon' },
      shanshen_step: { name: '游龙踏灯步', color: '#FACC15', accent: '#F97316', style: 'dragon' },
      milk_frog: { name: '招财金蟾蛙', color: '#FDE047', accent: '#10B981', style: 'ingot' },
      zhacai_box: { name: '滚烫汤圆锅', color: '#FEF9C3', accent: '#F97316', style: 'tangyuan' },
      cyber_goose: { name: '花灯福禄鹅', color: '#FEF08A', accent: '#DC2626', style: 'lantern' },
      ai_furnace: { name: '元宵花灯炉', color: '#F97316', accent: '#FACC15', style: 'lantern' },
      tldr_blade: { name: '灯谜金扇斩', color: '#FACC15', accent: '#DC2626', style: 'fan' },
      dayun_truck: { name: '元宵花车巡游', color: '#EF4444', accent: '#FACC15', style: 'float' },
    },
    enemies: {
      mobs: ['mob_tangyuan', 'mob_riddle_lantern'],
      miniBosses: [],
      midBosses: ['boss_tangyuan_king'],
      finalBosses: ['boss_lion_nian'],
      mobReplaceRate: 0.34,
    },
    vfx: {
      killFireworkRate: 0.22,
      palette: ['#FACC15', '#EF4444', '#F97316', '#FEF08A', '#34D399'],
    },
  },
};

export const FESTIVAL_THEME_ORDER = ['lantern_festival', 'default'];

const DEFAULT_STORAGE_KEY = 'toy_festival_theme_v1';

export function detectSeasonalFestival(now = new Date()) {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const md = m * 100 + d;
  for (const theme of Object.values(FESTIVAL_THEMES)) {
    if (!theme.dateWindows) continue;
    for (const w of theme.dateWindows) {
      const s = w.startMonth * 100 + w.startDay;
      const e = w.endMonth * 100 + w.endDay;
      if (md >= s && md <= e) return theme.id;
    }
  }
  return 'default';
}

export function loadFestivalTheme({
  storageKey = DEFAULT_STORAGE_KEY,
  defaultThemeId = 'lantern_festival',
} = {}) {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved && FESTIVAL_THEMES[saved]) return FESTIVAL_THEMES[saved];
  } catch (_) {}
  const seasonal = detectSeasonalFestival();
  const chosen = seasonal !== 'default' ? seasonal : defaultThemeId;
  return FESTIVAL_THEMES[chosen] || FESTIVAL_THEMES.default;
}

export function saveFestivalTheme(themeId, storageKey = DEFAULT_STORAGE_KEY) {
  const theme = FESTIVAL_THEMES[themeId] || FESTIVAL_THEMES.default;
  try {
    localStorage.setItem(storageKey, theme.id);
  } catch (_) {}
  return theme;
}

export function applyFestivalThemeToDom(themeOrId, rootEl = document.body) {
  const theme = typeof themeOrId === 'string'
    ? (FESTIVAL_THEMES[themeOrId] || FESTIVAL_THEMES.default)
    : (themeOrId || FESTIVAL_THEMES.default);

  if (rootEl) {
    for (const t of Object.values(FESTIVAL_THEMES)) {
      if (t.className) rootEl.classList.remove(t.className);
    }
    if (theme.className) rootEl.classList.add(theme.className);
    rootEl.dataset.festivalTheme = theme.id;
  }
  return theme;
}

/**
 * Resolve festive display name / palette for a weapon when a festival theme is active.
 */
export function resolveFestivalWeaponSkin(theme, weaponId, fallbackSpec = null) {
  const skin = theme && theme.weaponSkins ? theme.weaponSkins[weaponId] : null;
  const cosmetics = theme && theme.weaponCosmetics ? theme.weaponCosmetics : null;
  if (!skin) {
    return {
      name: fallbackSpec?.name || weaponId,
      color: fallbackSpec?.color || '#FACC15',
      accent: fallbackSpec?.accent || '#FB7299',
      style: '',
      cosmetics,
      isFestival: false,
    };
  }
  return {
    name: skin.name || fallbackSpec?.name || weaponId,
    color: skin.color || fallbackSpec?.color || '#FACC15',
    accent: skin.accent || fallbackSpec?.accent || '#EF4444',
    style: skin.style || '',
    cosmetics,
    isFestival: true,
  };
}
