/**
 * CitizenRigFactory — 基于 @vibegame/toy-engine PixelModularPoseRig 的高多样性市民/路人/骑手角色工厂
 *
 * 为所有步行路人、店门口围观人群、自行车骑手与电驴外卖员提供与主角/小兵同等级的骨骼动画系统：
 * - 多体型（高瘦/纤细/匀称/微胖/壮硕：tall_lanky / hero_slender / lean_agile / stocky_brawler / heavy_brute）
 * - 多性别发型与发色（都市短发/战术寸头/波浪长发/仙侠束发/披肩长发）
 * - 多穿搭服装（风衣西装/夹克外套/冲锋衣/优雅连衣裙/修仙汉服）
 * - 多配饰（眼镜/棒球帽/兜帽/竹笠/玉冠/外卖头盔）
 */

import { PixelModularPoseRig } from '../../engine/index.12c00f05.js';

const ARCHETYPES = ['hero_slender', 'lean_agile', 'stocky_brawler', 'tall_lanky', 'heavy_brute'];
const SKIN_TONES = ['#FDE2C8', '#F6D1B0', '#EBC19B', '#FFE8D4', '#E2B48D'];
const HAIR_COLORS = ['#18181B', '#3F2305', '#78350F', '#1E293B', '#581C87', '#9F1239', '#64748B'];

const URBAN_PROFILES = [
  { robeStyle: 'noble_dress', hairPreset: 'noble_waves', headgear: 'none', primary: '#F43F5E', accent: '#FDA4AF', trim: '#FFF1F2', pants: '#1E293B' },
  { robeStyle: 'trench_suit', hairPreset: 'urban_swept', headgear: 'glasses', primary: '#1E293B', accent: '#38BDF8', trim: '#F8FAFC', pants: '#0F172A' },
  { robeStyle: 'jacket_coat', hairPreset: 'tactical_short', headgear: 'cap', primary: '#2563EB', accent: '#FACC15', trim: '#E0F2FE', pants: '#1E3A8A' },
  { robeStyle: 'tactical_parka', hairPreset: 'urban_swept', headgear: 'hood', primary: '#059669', accent: '#A7F3D0', trim: '#ECFDF5', pants: '#1E293B' },
  { robeStyle: 'noble_dress', hairPreset: 'horror_long', headgear: 'glasses', primary: '#9333EA', accent: '#E9D5FF', trim: '#FAF5FF', pants: '#1E1B4B' },
  { robeStyle: 'jacket_coat', hairPreset: 'urban_swept', headgear: 'none', primary: '#EA580C', accent: '#FED7AA', trim: '#FFF7ED', pants: '#292524' },
  { robeStyle: 'trench_suit', hairPreset: 'noble_waves', headgear: 'none', primary: '#D97706', accent: '#FEF08A', trim: '#FFFBEB', pants: '#334155' },
  { robeStyle: 'tactical_parka', hairPreset: 'tactical_short', headgear: 'cap', primary: '#0284C7', accent: '#7DD3FC', trim: '#F0F9FF', pants: '#0F172A' },
];

const XIANXIA_PROFILES = [
  { robeStyle: 'hanfu_wide', hairPreset: 'xianxia_immortal', headgear: 'jade_crown', primary: '#0F766E', accent: '#5EEAD4', trim: '#F0FDFA', pants: '#134E4A' },
  { robeStyle: 'hanfu_wide', hairPreset: 'noble_waves', headgear: 'gold_coronet', primary: '#E0F2FE', accent: '#38BDF8', trim: '#FACC15', pants: '#0C4A6E' },
  { robeStyle: 'hanfu_wide', hairPreset: 'xianxia_immortal', headgear: 'bamboo_hat', primary: '#334155', accent: '#94A3B8', trim: '#F8FAFC', pants: '#0F172A' },
  { robeStyle: 'hanfu_wide', hairPreset: 'horror_long', headgear: 'none', primary: '#7C3AED', accent: '#DDD6FE', trim: '#F5F3FF', pants: '#2E1065' },
];

const HORROR_PROFILES = [
  { robeStyle: 'trench_suit', hairPreset: 'horror_long', headgear: 'none', primary: '#334155', accent: '#94A3B8', trim: '#E2E8F0', pants: '#0F172A' },
  { robeStyle: 'tactical_parka', hairPreset: 'urban_swept', headgear: 'hood', primary: '#1E293B', accent: '#FDA4AF', trim: '#CBD5E1', pants: '#090D16' },
  { robeStyle: 'jacket_coat', hairPreset: 'tactical_short', headgear: 'glasses', primary: '#3F3F46', accent: '#38BDF8', trim: '#E4E4E7', pants: '#18181B' },
];

const INDOOR_ROLE_PROFILES = {
  shop_clerk: {
    archetype: 'lean_agile',
    robeStyle: 'jacket_coat',
    hairPreset: 'urban_swept',
    headgear: 'cap',
    primary: '#059669',
    secondary: '#047857',
    accent: '#6EE7B7',
    trim: '#FACC15',
    pants: '#1E293B',
    fidgetProfile: 'shop_clerk',
    scaleMult: 0.57,
  },
  izakaya_chef: {
    archetype: 'stocky_brawler',
    robeStyle: 'hanfu_wide',
    hairPreset: 'tactical_short',
    headgear: 'cap',
    primary: '#991B1B',
    secondary: '#1E293B',
    accent: '#FCA5A5',
    trim: '#FEF08A',
    pants: '#18181B',
    fidgetProfile: 'chef',
    scaleMult: 0.59,
  },
  sect_elder: {
    archetype: 'tall_lanky',
    robeStyle: 'hanfu_wide',
    hairPreset: 'xianxia_immortal',
    headgear: 'jade_crown',
    primary: '#E0F2FE',
    secondary: '#0369A1',
    accent: '#38BDF8',
    trim: '#FACC15',
    pants: '#0C4A6E',
    fidgetProfile: 'immortal',
    scaleMult: 0.61,
  },
  vip_host: {
    archetype: 'hero_slender',
    robeStyle: 'trench_suit',
    hairPreset: 'noble_waves',
    headgear: 'glasses',
    primary: '#1E1B4B',
    secondary: '#6D28D9',
    accent: '#FACC15',
    trim: '#FDE047',
    pants: '#0F172A',
    fidgetProfile: 'shop_clerk',
    scaleMult: 0.58,
  },
  horror_clerk: {
    archetype: 'tall_lanky',
    robeStyle: 'trench_suit',
    hairPreset: 'horror_long',
    headgear: 'nurse_cap',
    primary: '#1E293B',
    secondary: '#881337',
    accent: '#22D3EE',
    trim: '#F43F5E',
    pants: '#090D16',
    fidgetProfile: 'guard',
    scaleMult: 0.58,
  },
};

/**
 * Creates a full articulated PixelModularPoseRig for a pedestrian, crowd diner, indoor shopkeeper/NPC, cyclist, or e-scooter rider.
 */
export function createCitizenRig(seed = 0, { sceneId = 'ep01_dragon_king', role = 'pedestrian', uniformColor = null } = {}) {
  const s = Math.abs(Math.floor(seed));
  const indoorPreset = INDOOR_ROLE_PROFILES[role] || null;
  const archetype = indoorPreset
    ? indoorPreset.archetype
    : role === 'delivery_rider'
      ? (s % 2 === 0 ? 'lean_agile' : 'stocky_brawler')
      : ARCHETYPES[s % ARCHETYPES.length];

  // Height & build scale diversity (short 0.50 -> tall 0.65)
  const scaleMult = indoorPreset
    ? indoorPreset.scaleMult
    : role === 'delivery_rider'
      ? 0.58
      : role === 'cyclist'
        ? 0.54 + (s % 3) * 0.03
        : 0.50 + (s % 5) * 0.035;

  let profile;
  if (indoorPreset) {
    profile = indoorPreset;
  } else if (role === 'delivery_rider') {
    const isYellow = uniformColor === '#FACC15' || (!uniformColor && s % 2 === 0);
    profile = {
      robeStyle: 'tactical_parka',
      hairPreset: 'tactical_short',
      headgear: 'mecha_helm',
      primary: isYellow ? '#FACC15' : '#0EA5E9',
      accent: isYellow ? '#FEF08A' : '#7DD3FC',
      trim: '#0F172A',
      pants: '#1E293B',
    };
  } else {
    const pool = sceneId === 'ep02_cultivation_sys'
      ? XIANXIA_PROFILES
      : sceneId === 'ep03_rule_horror'
        ? HORROR_PROFILES
        : URBAN_PROFILES;
    profile = pool[s % pool.length];
  }

  const hairCol = role === 'sect_elder'
    ? '#CBD5E1'
    : HAIR_COLORS[(s * 3) % HAIR_COLORS.length];

  const wardrobe = {
    id: `citizen_${role}_${s % 16}`,
    archetype,
    robeStyle: profile.robeStyle,
    hairPreset: profile.hairPreset,
    headgear: profile.headgear,
    skin: role === 'horror_clerk' ? '#CBD5E1' : SKIN_TONES[s % SKIN_TONES.length],
    hair: hairCol,
    hairColor: hairCol,
    primary: profile.primary,
    secondary: profile.secondary || profile.primary,
    accent: profile.accent,
    trim: profile.trim,
    pants: profile.pants,
    boots: '#0F172A',
    weapon: 'palm', // unarmed civilian hands
    civilianHands: true,
    eye: '#0F172A',
    eyeColor: role === 'horror_clerk' ? '#F43F5E' : '#0F172A',
  };

  const ribbons = [];
  if (profile.robeStyle === 'hanfu_wide' || profile.hairPreset === 'noble_waves' || profile.hairPreset === 'horror_long') {
    ribbons.push({
      layer: 'back',
      anchor: 'shoulderL',
      color: profile.robeStyle === 'hanfu_wide' ? profile.accent : hairCol,
      trimColor: profile.trim,
      nodes: 6,
      segLen: 4.5,
      width: 2,
    });
  }

  const fidgetProfile = indoorPreset?.fidgetProfile
    || (sceneId === 'ep02_cultivation_sys' ? 'immortal' : 'citizen');

  const rig = new PixelModularPoseRig({
    wardrobe,
    ribbons,
    pixelScale: 2,
    scaleMult,
    fidgetProfile,
  });

  // Billboard world height in meters proportional to citizen's build
  const billboardMeters = Number((1.45 + (scaleMult - 0.50) * 3.4).toFixed(2));
  return { rig, scaleMult, billboardMeters, wardrobe };
}

