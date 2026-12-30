import {
  PixelModularPoseRig,
  MODULAR_WARDROBE_PRESETS,
  WEAPON_ACTION_SETS,
  BOSS_ACTION_SETS,
  buildModularHeroWardrobe,
  buildModularEnemyWardrobe,
} from '../../engine/index.cd099254.js';

// ==================== WEAPON LOADOUTS (10 PLAYABLE KITS) ====================
export const WEAPON_LOADOUTS = [
  {
    key: '1', id: 'spirit_sword', name: '青云灵剑', tag: '近战·5招',
    kind: 'melee', color: '#38BDF8', dmg: 34, reach: 120, cd: 0.2,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.xianxia_immortal }, pixelScale: 2 }),
  },
  {
    key: '2', id: 'crimson_blade', name: '玄冥魔刀', tag: '重刃·5招',
    kind: 'melee', color: '#F43F5E', dmg: 44, reach: 132, cd: 0.24,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.crimson_demon }, pixelScale: 2 }),
  },
  {
    key: '3', id: 'palm', name: '龙王掌法', tag: '拳脚·5招',
    kind: 'melee', color: '#FACC15', dmg: 36, reach: 112, cd: 0.19,
    buildRig: () => {
      const cfg = buildModularHeroWardrobe(null, 'dragon_slap');
      return new PixelModularPoseRig({ wardrobe: cfg.wardrobe, ribbons: cfg.ribbons, pixelScale: 2 });
    },
  },
  {
    key: '4', id: 'spirit_bow', name: '逐风灵弓', tag: '弓箭·4招',
    kind: 'bow', color: '#34D399', dmg: 32, reach: 420, cd: 0.24,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.archer_ranger }, pixelScale: 2 }),
  },
  {
    key: '5', id: 'dual_pistol', name: '暗夜双枪', tag: '双枪·4招',
    kind: 'pistol', color: '#F97316', dmg: 22, reach: 440, cd: 0.16,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.gunslinger_noir }, pixelScale: 2 }),
  },
  {
    key: '6', id: 'rifle', name: '战术步枪', tag: '步枪·4招',
    kind: 'rifle', color: '#38BDF8', dmg: 26, reach: 520, cd: 0.17,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.tactical_rifleman }, pixelScale: 2 }),
  },
  {
    key: '7', id: 'shotgun', name: '重装霰弹', tag: '霰弹·4招',
    kind: 'shotgun', color: '#EF4444', dmg: 16, reach: 310, cd: 0.34,
    buildRig: () => new PixelModularPoseRig({ wardrobe: { ...MODULAR_WARDROBE_PRESETS.heavy_shotgunner }, pixelScale: 2 }),
  },
  {
    key: '8', id: 'flashlight', name: '驱魔手电', tag: '异能·4招',
    kind: 'exorcist', color: '#22D3EE', dmg: 30, reach: 240, cd: 0.23,
    buildRig: () => {
      const cfg = buildModularHeroWardrobe(null, 'horror_exorcist');
      return new PixelModularPoseRig({ wardrobe: cfg.wardrobe, ribbons: cfg.ribbons, pixelScale: 2 });
    },
  },
  {
    key: '9', id: 'crowbar', name: '战术撬棍', tag: '钝器·4招',
    kind: 'melee', color: '#F59E0B', dmg: 40, reach: 118, cd: 0.23,
    buildRig: () => {
      const cfg = buildModularHeroWardrobe(null, 'bunker_tactical');
      return new PixelModularPoseRig({ wardrobe: cfg.wardrobe, ribbons: cfg.ribbons, pixelScale: 2 });
    },
  },
  {
    key: '0', id: 'boss_cannon', name: 'BOSS 机甲炮', tag: 'Boss·3招',
    kind: 'boss', color: '#A855F7', dmg: 52, reach: 460, cd: 0.32,
    buildRig: () => {
      const cfg = buildModularEnemyWardrobe('boss_young_master', { isBoss: true });
      return new PixelModularPoseRig({ wardrobe: cfg.wardrobe, ribbons: cfg.ribbons, pixelScale: 2 });
    },
  },
];

export function getMovesForLoadout(lo) {
  if (lo.kind === 'boss') return BOSS_ACTION_SETS.boss_young_master;
  return WEAPON_ACTION_SETS[lo.id]?.all || ['attack1', 'attack2', 'attack3'];
}
