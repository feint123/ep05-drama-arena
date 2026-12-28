/**
 * MountBeastSpecs — 7 大可骑乘载具/仙兽、5 大山海神兽与街头载具的 8 向离散像素规格与动作帧解析
 *
 * 严格对齐主角 `PixelModularPoseRig` 的【纯整数像素网格离散关键帧姿态系统】：
 * - 摒弃任何 2D 骨骼旋转/斜切/非均匀缩放拉伸（杜绝像素旋转锯齿与非正方 Mixels 畸变）；
 * - 采用 5 向不对称透视（`down` S、`down_side` SE 3/4前斜、`side` E 正侧、`up_side` NE 3/4背斜、`up` N 正背）+ 水平镜像构成完整 8 方向；
 * - 14 帧离散姿态库：`idle_0..3`（四相次像素呼吸微光）、`fidget_0..1`（待机招牌神态）、`walk_0..3`（四相触地-缓冲-交错-蹬伸步态）、`run_0..3`（四相疾驰/氮气飞驰帧）。
 */

export const CANONICAL_DIRS = ['down', 'down_side', 'side', 'up_side', 'up'];

export const MOUNT_ANIM_FRAMES = [
  'idle_0', 'idle_1', 'idle_2', 'idle_3',
  'fidget_0', 'fidget_1',
  'walk_0', 'walk_1', 'walk_2', 'walk_3',
  'run_0', 'run_1', 'run_2', 'run_3',
];

export const MOUNT_ID_ALIASES = {
  qilin: 'spirit_qilin',
  nine_tailed_fox: 'spirit_fox',
  fox: 'spirit_fox',
  crane: 'spirit_crane',
  dragon: 'spirit_dragon',
  flood_dragon: 'spirit_dragon',
  tortoise: 'spirit_turtle',
  xuanwu: 'spirit_turtle',
  white_lion: 'ghost_white_lion',
  taxi: 'urban_taxi',
  sedan: 'urban_sedan',
  car: 'urban_sedan',
  bicycle: 'urban_bicycle',
};

export const MOUNT_BEAST_SPECS = {
  flash_scooter: {
    id: 'flash_scooter',
    family: 'scooter',
    riderMode: 'scooter_upright',
    primary: '#FACC15',
    secondary: '#1E293B',
    accent: '#38BDF8',
    trim: '#FEF08A',
    worldW: 2.02,
    worldH: 1.66,
    hoverBase: 0,
    hasBox: true,
  },
  night_patrol_bike: {
    id: 'night_patrol_bike',
    family: 'scooter',
    riderMode: 'scooter_upright',
    primary: '#1E293B',
    secondary: '#0F172A',
    accent: '#22D3EE',
    trim: '#F43F5E',
    worldW: 2.08,
    worldH: 1.70,
    hoverBase: 0,
    isPatrol: true,
    hasBox: true,
  },
  flame_chopper: {
    id: 'flame_chopper',
    family: 'chopper',
    riderMode: 'chopper_low_lean',
    primary: '#DC2626',
    secondary: '#18181B',
    accent: '#F97316',
    trim: '#FACC15',
    worldW: 2.38,
    worldH: 1.94,
    hoverBase: 0,
  },
  flying_sword: {
    id: 'flying_sword',
    family: 'sword',
    riderMode: 'sword_immortal_surf',
    primary: '#2DD4BF',
    secondary: '#0F766E',
    accent: '#CCFBF1',
    trim: '#F59E0B',
    worldW: 2.36,
    worldH: 1.92,
    hoverBase: 0.18,
  },
  jade_qilin: {
    id: 'jade_qilin',
    family: 'qilin',
    riderMode: 'beast_noble_straddle',
    primary: '#10B981',
    secondary: '#065F46',
    accent: '#A7F3D0',
    trim: '#F59E0B',
    worldW: 2.48,
    worldH: 2.02,
    hoverBase: 0,
    hasSaddle: true,
  },
  spirit_qilin: {
    id: 'spirit_qilin',
    family: 'qilin',
    riderMode: 'beast_noble_straddle',
    primary: '#14B8A6',
    secondary: '#115E59',
    accent: '#99F6E4',
    trim: '#FACC15',
    worldW: 2.44,
    worldH: 1.98,
    hoverBase: 0,
    hasSaddle: false,
  },
  spirit_crane_mount: {
    id: 'spirit_crane_mount',
    family: 'crane',
    riderMode: 'crane_kneel_glide',
    primary: '#F8FAFC',
    secondary: '#0F172A',
    accent: '#DC2626',
    trim: '#F59E0B',
    worldW: 2.52,
    worldH: 2.06,
    hoverBase: 0.14,
    hasSaddle: true,
  },
  spirit_crane: {
    id: 'spirit_crane',
    family: 'crane',
    riderMode: 'crane_kneel_glide',
    primary: '#F8FAFC',
    secondary: '#0F172A',
    accent: '#DC2626',
    trim: '#F59E0B',
    worldW: 2.34,
    worldH: 1.92,
    hoverBase: 0,
    hasSaddle: false,
  },
  ghost_white_lion: {
    id: 'ghost_white_lion',
    family: 'lion',
    riderMode: 'beast_noble_straddle',
    primary: '#F1F5F9',
    secondary: '#94A3B8',
    accent: '#38BDF8',
    trim: '#B45309',
    worldW: 2.48,
    worldH: 2.02,
    hoverBase: 0,
    hasSaddle: true,
  },
  spirit_fox: {
    id: 'spirit_fox',
    family: 'fox',
    riderMode: 'beast_noble_straddle',
    primary: '#F8FAFC',
    secondary: '#CBD5E1',
    accent: '#2DD4BF',
    trim: '#A5F3FC',
    worldW: 2.38,
    worldH: 1.94,
    hoverBase: 0,
  },
  spirit_dragon: {
    id: 'spirit_dragon',
    family: 'dragon',
    riderMode: 'beast_noble_straddle',
    primary: '#0284C7',
    secondary: '#0C4A6E',
    accent: '#F59E0B',
    trim: '#FEF08A',
    worldW: 2.86,
    worldH: 2.34,
    hoverBase: 0.24,
  },
  spirit_turtle: {
    id: 'spirit_turtle',
    family: 'turtle',
    riderMode: 'beast_noble_straddle',
    primary: '#115E59',
    secondary: '#0F292A',
    accent: '#2DD4BF',
    trim: '#D97706',
    worldW: 2.48,
    worldH: 2.02,
    hoverBase: 0,
  },
  urban_taxi: {
    id: 'urban_taxi',
    family: 'car',
    riderMode: 'scooter_upright',
    primary: '#EAB308',
    secondary: '#1E293B',
    accent: '#FEF08A',
    trim: '#090D16',
    worldW: 3.18,
    worldH: 2.60,
    hoverBase: 0,
    isTaxi: true,
  },
  urban_sedan: {
    id: 'urban_sedan',
    family: 'car',
    riderMode: 'scooter_upright',
    primary: '#DC2626',
    secondary: '#1E293B',
    accent: '#E2E8F0',
    trim: '#94A3B8',
    worldW: 3.18,
    worldH: 2.60,
    hoverBase: 0,
    isTaxi: false,
  },
  urban_bicycle: {
    id: 'urban_bicycle',
    family: 'bicycle',
    riderMode: 'scooter_upright',
    primary: '#38BDF8',
    secondary: '#1E293B',
    accent: '#E2E8F0',
    trim: '#FACC15',
    worldW: 1.84,
    worldH: 1.50,
    hoverBase: 0,
  },
};

export function resolveMount8Dir(vx = 0, vy = 0, fallbackAngle = 0) {
  const speed = Math.hypot(vx, vy);
  const ang = speed > 4 ? Math.atan2(vy, vx) : fallbackAngle;
  // 0 = E (+X), 1 = SE, 2 = S (+Y toward camera), 3 = SW, 4 = W (-X), 5 = NW, 6 = N (-Y away), 7 = NE
  const oct = ((Math.round((ang / (Math.PI * 2)) * 8) % 8) + 8) % 8;
  switch (oct) {
    case 0: return { dir8: 'right', dir5: 'side', flipX: 1, riderViewDir: 'side', riderFacing: 1 };
    case 1: return { dir8: 'down_right', dir5: 'down_side', flipX: 1, riderViewDir: 'down_side', riderFacing: 1 };
    case 2: return { dir8: 'down', dir5: 'down', flipX: 1, riderViewDir: 'down', riderFacing: 1 };
    case 3: return { dir8: 'down_left', dir5: 'down_side', flipX: -1, riderViewDir: 'down_side', riderFacing: -1 };
    case 4: return { dir8: 'left', dir5: 'side', flipX: -1, riderViewDir: 'side', riderFacing: -1 };
    case 5: return { dir8: 'up_left', dir5: 'up_side', flipX: -1, riderViewDir: 'up_side', riderFacing: -1 };
    case 6: return { dir8: 'up', dir5: 'up', flipX: 1, riderViewDir: 'up', riderFacing: 1 };
    case 7: return { dir8: 'up_right', dir5: 'up_side', flipX: 1, riderViewDir: 'up_side', riderFacing: 1 };
    default: return { dir8: 'down_right', dir5: 'down_side', flipX: 1, riderViewDir: 'down_side', riderFacing: 1 };
  }
}

export function selectMountAnimFrame(time, { speed = 0, sprinting = false, fidgetActive = false } = {}) {
  if (fidgetActive) {
    return Math.floor(time * 5.5) % 2 === 0 ? 'fidget_0' : 'fidget_1';
  }
  if (sprinting || speed > 345) {
    const idx = Math.floor(time * 12.5) % 4;
    return `run_${idx}`;
  }
  if (speed > 18) {
    const idx = Math.floor(time * 8.6) % 4;
    return `walk_${idx}`;
  }
  const idx = Math.floor(time * 3.0) % 4;
  return `idle_${idx}`;
}

export function getMountSpec(mountId, customColors = null) {
  const canonicalId = MOUNT_ID_ALIASES[mountId] || mountId;
  const base = MOUNT_BEAST_SPECS[canonicalId] || MOUNT_BEAST_SPECS.jade_qilin;
  if (!customColors) return base;
  return {
    ...base,
    primary: customColors.primary || base.primary,
    secondary: customColors.secondary || base.secondary,
    accent: customColors.accent || base.accent,
    trim: customColors.trim || base.trim,
    isTaxi: customColors.isTaxi !== undefined ? customColors.isTaxi : base.isTaxi,
  };
}
