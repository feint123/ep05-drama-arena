/**
 * PixelAnimationLibrary (V2 — 全身14骨联动运动学 + 分层波浪弹性阻尼 + 可扩展剧本/BOSS专属动作包系统)
 *
 * 借鉴开源 2D 骨骼项目 OpenBone (openbone.io)、Rigby2D (jaisurya-dev-art/rigby2d)、
 * Kinetik (varnholt/kinetik) 与 Rain World 程序化动画理念：
 * 1. 全身关节联动（24 自由度）：
 *    骨盆(pelvisY/Shift/Tilt) → 腰部(waistBend/Twist) → 胸廓/背部(chestPitch/Twist/Expand)
 *    → 独立双肩(shoulderL/R Shrug & Reach) → 脖子(neckPitch/Tilt) → 头部(headPitch/Turn)
 *    → 双段臂肘与双段长腿膝盖。
 * 2. 分层波浪弹性阻尼（Staggered Spring-Damper Chain）：
 *    骨盆与下肢刚度高、发力干脆；腰胸双肩刚度适中、自然传导；脖子与头部刚度更柔和，
 *    自动产生真实人体的惯性滞后与鞭梢随动（Follow-Through），彻底消除机械僵硬感。
 * 3. 可扩展剧本与角色专属动作包（registerActionPack）：
 *    内置 core 通用库 + 都市战神(urban_dragon_king)、修仙剑修(xianxia_immortal)、
 *    规则怪谈(horror_404)、末世战术(bunker_tactical)、以及三大 BOSS/诡异敌人专属动作包！
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export const EASE = {
  linear: (t) => t,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inQuad: (t) => t * t,
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

export const POSE_KEYS = [
  // Pelvis / Spine / Back chain
  'pelvisY',
  'pelvisShift',
  'pelvisTilt',
  'waistBend',
  'waistTwist',
  'chestPitch',
  'chestTwist',
  'chestExpand',
  // Independent shoulders
  'shoulderLShrug',
  'shoulderRShrug',
  'shoulderLReach',
  'shoulderRReach',
  // Neck & Head follow-through
  'neckPitch',
  'neckTilt',
  'headPitch',
  'headTurn',
  // Limbs
  'armLAng',
  'elbowLBend',
  'armRAng',
  'elbowRBend',
  'legLAng',
  'kneeLBend',
  'legRAng',
  'kneeRBend',
  // Combat VFX
  'weaponGlow',
  'slashArc',
];

// Staggered spring-damper parameters per anatomical chain (creates natural follow-through wave!)
const CHAIN_SPRING = {
  // Lower body & pelvis: crisp grounded power
  pelvisY: [330, 24],
  pelvisShift: [310, 24],
  pelvisTilt: [290, 22],
  legLAng: [360, 25],
  kneeLBend: [360, 25],
  legRAng: [360, 25],
  kneeRBend: [360, 25],
  // Mid-spine, waist, chest & shoulders: organic torque transfer
  waistBend: [240, 20],
  waistTwist: [250, 20],
  chestPitch: [215, 19],
  chestTwist: [230, 19],
  chestExpand: [180, 18],
  shoulderLShrug: [210, 18],
  shoulderRShrug: [210, 18],
  shoulderLReach: [240, 20],
  shoulderRReach: [240, 20],
  armLAng: [340, 23],
  elbowLBend: [350, 24],
  armRAng: [350, 23],
  elbowRBend: [360, 24],
  // Neck & Head: softer follow-through lag & stabilization!
  neckPitch: [155, 15],
  neckTilt: [145, 15],
  headPitch: [130, 14],
  headTurn: [150, 15],
  // VFX
  weaponGlow: [280, 22],
  slashArc: [420, 26],
};

export function createNeutralPose() {
  return {
    pelvisY: 0,
    pelvisShift: 0,
    pelvisTilt: 0,
    waistBend: 0,
    waistTwist: 0,
    chestPitch: 0,
    chestTwist: 0,
    chestExpand: 0,
    shoulderLShrug: 0,
    shoulderRShrug: 0,
    shoulderLReach: 0,
    shoulderRReach: 0,
    neckPitch: 0,
    neckTilt: 0,
    headPitch: 0,
    headTurn: 0,
    armLAng: 0.2,
    elbowLBend: 0.32,
    armRAng: -0.18,
    elbowRBend: 0.38,
    legLAng: -0.06,
    kneeLBend: 0.06,
    legRAng: 0.06,
    kneeRBend: 0.06,
    weaponGlow: 0,
    slashArc: 0,
  };
}

// ==================== CORE UNIVERSAL ACTION CLIPS ====================

export const CORE_CLIPS = {
  // Dead Cells Uneven Timing: Fast Anticipation (0-0.16) -> Explosive Smear Launch (0.16-0.28) -> Apex Hold (0.28-0.60) -> Follow-through Recovery (0.60-1.0)
  attack1: {
    duration: 0.36,
    frames: [
      {
        t: 0.0,
        ease: 'inQuad',
        pose: {
          pelvisY: 3.8, pelvisShift: -4.2, pelvisTilt: -0.2,
          waistBend: -0.22, waistTwist: -0.78, chestPitch: -0.18, chestTwist: -1.05,
          shoulderRShrug: 0.8, shoulderRReach: -4.0, shoulderLReach: 2.5,
          neckPitch: 0.18, headPitch: -0.15,
          armRAng: -2.45, elbowRBend: 0.8, armLAng: 0.85, elbowLBend: 0.65,
          legLAng: -0.42, kneeLBend: 0.48, legRAng: 0.52, kneeRBend: 0.36,
          weaponGlow: 0.7, slashArc: 0,
        },
      },
      {
        t: 0.24,
        ease: 'outBack',
        pose: {
          pelvisY: -1.6, pelvisShift: 6.5, pelvisTilt: 0.24,
          waistBend: 0.36, waistTwist: 0.86, chestPitch: 0.28, chestTwist: 1.15,
          shoulderRShrug: -0.45, shoulderRReach: 5.2, shoulderLReach: -3.5,
          neckPitch: -0.16, headPitch: 0.12,
          armRAng: 1.88, elbowRBend: 0.05, armLAng: -1.15, elbowLBend: 0.55,
          legLAng: 0.72, kneeLBend: 0.24, legRAng: -0.68, kneeRBend: 0.45,
          weaponGlow: 1.0, slashArc: 1.35,
        },
      },
      {
        t: 0.58,
        ease: 'outCubic',
        pose: {
          pelvisY: 0.8, pelvisShift: 4.8, pelvisTilt: 0.18,
          waistBend: 0.28, waistTwist: 0.65, chestPitch: 0.22, chestTwist: 0.9,
          shoulderRReach: 4.0, shoulderLReach: -2.6, neckPitch: -0.1, headPitch: 0.08,
          armRAng: 1.65, elbowRBend: 0.12, armLAng: -0.9, elbowLBend: 0.48,
          legLAng: 0.56, kneeLBend: 0.22, legRAng: -0.54, kneeRBend: 0.36,
          weaponGlow: 0.65, slashArc: 0.75,
        },
      },
      { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
    ],
  },

  attack2: {
    duration: 0.36,
    frames: [
      {
        t: 0.0,
        ease: 'inQuad',
        pose: {
          pelvisY: 3.4, pelvisShift: 3.2, pelvisTilt: 0.18,
          waistBend: 0.26, waistTwist: 0.82, chestPitch: 0.2, chestTwist: 1.08,
          shoulderLShrug: 0.7, shoulderLReach: -3.5, shoulderRReach: 3.2,
          neckPitch: -0.1, headPitch: 0.08,
          armLAng: -2.35, elbowLBend: 0.7, armRAng: 1.35, elbowRBend: 0.4,
          legLAng: 0.52, kneeLBend: 0.38, legRAng: -0.48, kneeRBend: 0.35,
          weaponGlow: 0.75, slashArc: 0,
        },
      },
      {
        t: 0.26,
        ease: 'outBack',
        pose: {
          pelvisY: -3.8, pelvisShift: -2.6, pelvisTilt: -0.22,
          waistBend: -0.24, waistTwist: -0.9, chestPitch: -0.22, chestTwist: -1.18,
          shoulderLShrug: -0.3, shoulderLReach: 5.0, shoulderRReach: -3.5,
          neckPitch: 0.14, headPitch: -0.14,
          armLAng: 1.92, elbowLBend: 0.06, armRAng: -1.55, elbowRBend: 0.45,
          legLAng: -0.64, kneeLBend: 0.36, legRAng: 0.7, kneeRBend: 0.18,
          weaponGlow: 1.0, slashArc: -1.35,
        },
      },
      {
        t: 0.58,
        ease: 'outCubic',
        pose: {
          pelvisY: -1.4, pelvisShift: -1.5, pelvisTilt: -0.14,
          waistBend: -0.14, waistTwist: -0.62, chestPitch: -0.14, chestTwist: -0.82,
          shoulderLReach: 3.5, shoulderRReach: -2.2,
          armLAng: 1.55, elbowLBend: 0.14, armRAng: -1.25, elbowRBend: 0.4,
          legLAng: -0.45, kneeLBend: 0.25, legRAng: 0.5, kneeRBend: 0.18,
          weaponGlow: 0.6, slashArc: -0.7,
        },
      },
      { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
    ],
  },

  attack3: {
    duration: 0.48,
    frames: [
      {
        t: 0.0,
        ease: 'inQuad',
        pose: {
          pelvisY: 6.2, pelvisShift: -3.5, pelvisTilt: -0.22,
          waistBend: -0.3, waistTwist: -0.55, chestPitch: -0.28, chestTwist: -0.75,
          shoulderLShrug: 1.0, shoulderRShrug: 1.0,
          neckPitch: 0.25, headPitch: -0.22,
          armRAng: -2.75, elbowRBend: 0.4, armLAng: -2.2, elbowLBend: 0.5,
          legLAng: -0.58, kneeLBend: 0.78, legRAng: 0.6, kneeRBend: 0.72,
          weaponGlow: 0.9, slashArc: 0,
        },
      },
      {
        t: 0.25,
        ease: 'outCubic',
        pose: {
          pelvisY: -10.5, pelvisShift: 2.5, pelvisTilt: 0.14,
          waistBend: -0.12, waistTwist: 0.25, chestPitch: -0.16, chestTwist: 0.4,
          shoulderLShrug: 0.85, shoulderRShrug: 0.85,
          neckPitch: -0.14, headPitch: 0.1,
          armRAng: -2.55, elbowRBend: 0.1, armLAng: -1.75, elbowLBend: 0.2,
          legLAng: 0.78, kneeLBend: 0.55, legRAng: -0.68, kneeRBend: 0.65,
          weaponGlow: 1.0, slashArc: 0.55,
        },
      },
      {
        t: 0.44,
        ease: 'outBack',
        pose: {
          pelvisY: 5.2, pelvisShift: 7.5, pelvisTilt: 0.28,
          waistBend: 0.46, waistTwist: 0.92, chestPitch: 0.36, chestTwist: 1.18,
          shoulderRShrug: -0.65, shoulderRReach: 5.5, shoulderLReach: 2.8,
          neckPitch: 0.22, headPitch: 0.16,
          armRAng: 1.98, elbowRBend: 0.04, armLAng: 1.45, elbowLBend: 0.18,
          legLAng: 0.84, kneeLBend: 0.52, legRAng: -0.78, kneeRBend: 0.52,
          weaponGlow: 1.0, slashArc: 1.65,
        },
      },
      {
        t: 0.72,
        ease: 'outCubic',
        pose: {
          pelvisY: 4.0, pelvisShift: 5.8, pelvisTilt: 0.22,
          waistBend: 0.38, waistTwist: 0.72, chestPitch: 0.28, chestTwist: 0.92,
          shoulderRReach: 4.2,
          armRAng: 1.75, elbowRBend: 0.1, armLAng: 1.15, elbowLBend: 0.24,
          legLAng: 0.68, kneeLBend: 0.42, legRAng: -0.62, kneeRBend: 0.4,
          weaponGlow: 0.75, slashArc: 0.9,
        },
      },
      { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
    ],
  },

  parry: {
    duration: 0.36,
    frames: [
      {
        t: 0.0,
        ease: 'outCubic',
        pose: {
          pelvisY: 3.4, pelvisShift: -1.5, pelvisTilt: -0.1,
          waistBend: -0.14, waistTwist: -0.35, chestPitch: 0.1, chestTwist: -0.45,
          shoulderLShrug: 0.7, shoulderRShrug: 0.7, shoulderLReach: 2.2, shoulderRReach: 2.2,
          neckPitch: 0.12, headPitch: -0.1,
          armLAng: 0.95, elbowLBend: 0.95, armRAng: 0.85, elbowRBend: 0.9,
          legLAng: -0.42, kneeLBend: 0.5, legRAng: 0.44, kneeRBend: 0.46,
          weaponGlow: 1.0, slashArc: 0,
        },
      },
      {
        t: 0.46,
        ease: 'outBack',
        pose: {
          pelvisY: -1.5, pelvisShift: 2.6, pelvisTilt: 0.14,
          waistBend: 0.2, waistTwist: 0.58, chestPitch: -0.08, chestTwist: 0.72,
          shoulderLShrug: -0.3, shoulderRShrug: -0.3, shoulderRReach: 3.0, shoulderLReach: -2.0,
          neckPitch: -0.08, headPitch: 0.06,
          armLAng: -0.95, elbowLBend: 0.2, armRAng: 1.4, elbowRBend: 0.12,
          legLAng: 0.46, kneeLBend: 0.16, legRAng: -0.4, kneeRBend: 0.22,
          weaponGlow: 1.0, slashArc: 0.95,
        },
      },
      { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
    ],
  },

  dash: {
    duration: 0.24,
    frames: [
      {
        t: 0.0,
        ease: 'outCubic',
        pose: {
          pelvisY: 2.8, pelvisShift: 3.5, pelvisTilt: 0.22,
          waistBend: 0.34, waistTwist: 0.25, chestPitch: 0.26, chestTwist: 0.3,
          shoulderLShrug: -0.3, shoulderRShrug: -0.3, shoulderLReach: -2.2, shoulderRReach: -2.5,
          neckPitch: -0.26, headPitch: -0.18,
          armLAng: -1.18, elbowLBend: 0.3, armRAng: -1.38, elbowRBend: 0.25,
          legLAng: 0.76, kneeLBend: 0.58, legRAng: -0.72, kneeRBend: 0.4,
          weaponGlow: 0.35, slashArc: 0,
        },
      },
      { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
    ],
  },

  ult: {
    duration: 0.9,
    frames: [
      {
        t: 0.0,
        ease: 'inOutCubic',
        pose: {
          pelvisY: 3.0, waistBend: -0.12, chestPitch: -0.1, chestExpand: 0.8,
          shoulderLShrug: 0.6, shoulderRShrug: 0.6, neckPitch: -0.12, headPitch: -0.16,
          armLAng: 0.65, elbowLBend: 1.1, armRAng: 0.65, elbowRBend: 1.1,
          legLAng: -0.26, kneeLBend: 0.42, legRAng: 0.26, kneeRBend: 0.42,
          weaponGlow: 0.9, slashArc: 0,
        },
      },
      {
        t: 0.36,
        ease: 'outBack',
        pose: {
          pelvisY: -8.0, waistBend: -0.18, chestPitch: -0.2, chestExpand: 1.2,
          shoulderLShrug: 1.0, shoulderRShrug: 1.0, neckPitch: -0.2, headPitch: -0.22,
          armLAng: -2.4, elbowLBend: 0.14, armRAng: -2.4, elbowRBend: 0.14,
          legLAng: 0.26, kneeLBend: 0.38, legRAng: -0.22, kneeRBend: 0.52,
          weaponGlow: 1.0, slashArc: 0.65,
        },
      },
      { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
    ],
  },

  hurt: {
    duration: 0.28,
    frames: [
      {
        t: 0.0,
        ease: 'outCubic',
        pose: {
          pelvisY: 2.2, pelvisShift: -2.8, pelvisTilt: -0.22,
          waistBend: -0.3, waistTwist: -0.28, chestPitch: -0.28, chestTwist: -0.35,
          shoulderLShrug: 0.8, shoulderRShrug: 0.8,
          neckPitch: -0.34, neckTilt: -0.25, headPitch: -0.38,
          armLAng: -1.1, elbowLBend: 0.55, armRAng: -1.25, elbowRBend: 0.5,
          legLAng: -0.36, kneeLBend: 0.35, legRAng: 0.24, kneeRBend: 0.28,
          weaponGlow: 0, slashArc: 0,
        },
      },
      { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
    ],
  },

  death: {
    duration: 0.65,
    frames: [
      {
        t: 0.0,
        ease: 'inQuad',
        pose: {
          pelvisY: 2.5, waistBend: -0.32, chestPitch: -0.28, neckPitch: -0.3, headPitch: -0.35,
          armLAng: -1.2, elbowLBend: 0.4, armRAng: -1.1, elbowRBend: 0.4,
          legLAng: -0.3, kneeLBend: 0.45, legRAng: 0.25, kneeRBend: 0.45,
        },
      },
      {
        t: 1.0,
        ease: 'outCubic',
        pose: {
          pelvisY: 14.0, waistBend: 0.45, chestPitch: 0.38, neckPitch: 0.4, headPitch: 0.48,
          shoulderLShrug: -0.6, shoulderRShrug: -0.6,
          armLAng: 0.85, elbowLBend: 0.5, armRAng: 0.95, elbowRBend: 0.45,
          legLAng: -0.65, kneeLBend: 1.35, legRAng: 0.55, kneeRBend: 1.3,
        },
      },
    ],
  },

  victory: {
    duration: 0.85,
    frames: [
      { t: 0.0, ease: 'outCubic', pose: createNeutralPose() },
      {
        t: 0.48,
        ease: 'outBack',
        pose: {
          pelvisY: -1.4, waistBend: -0.06, chestPitch: -0.1, chestExpand: 0.9,
          shoulderLShrug: -0.2, shoulderRShrug: 0.4, neckPitch: -0.08, headPitch: -0.1,
          armLAng: 0.72, elbowLBend: 1.05, armRAng: -1.55, elbowRBend: 0.35,
          legLAng: -0.22, kneeLBend: 0.1, legRAng: 0.28, kneeRBend: 0.08,
          weaponGlow: 0.85, slashArc: 0,
        },
      },
      { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
    ],
  },

  // Generic lively idle fidgets
  idle_fidget_hair: {
    duration: 1.45,
    impulseAt: 0.42,
    hairKick: { x: -3.2, y: -1.8 },
    frames: [
      { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
      {
        t: 0.34,
        ease: 'inOutCubic',
        pose: {
          pelvisY: -0.6, pelvisTilt: -0.06, waistBend: -0.05, waistTwist: -0.14, chestTwist: -0.2,
          shoulderLShrug: 0.65, neckTilt: 0.16, headPitch: -0.08, headTurn: -0.25,
          armLAng: -1.68, elbowLBend: 1.18, armRAng: -0.18, elbowRBend: 0.42,
        },
      },
      {
        t: 0.65,
        ease: 'outCubic',
        pose: {
          pelvisY: -1.0, pelvisTilt: 0.05, waistTwist: 0.12, chestTwist: 0.16,
          shoulderLShrug: 0.15, neckTilt: -0.14, headTurn: 0.2,
          armLAng: -1.1, elbowLBend: 0.45, armRAng: -0.2, elbowRBend: 0.4,
        },
      },
      { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
    ],
  },

  idle_fidget_look: {
    duration: 1.65,
    frames: [
      { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
      {
        t: 0.28,
        ease: 'inOutCubic',
        pose: {
          pelvisShift: -0.8, waistTwist: -0.16, chestTwist: -0.28,
          shoulderRShrug: 0.25, neckTilt: -0.12, headTurn: -0.82,
          armLAng: 0.28, elbowLBend: 0.42, armRAng: -0.12, elbowRBend: 0.48,
        },
      },
      {
        t: 0.66,
        ease: 'inOutCubic',
        pose: {
          pelvisShift: 0.8, waistTwist: 0.18, chestTwist: 0.3,
          shoulderLShrug: 0.25, neckTilt: 0.12, headTurn: 0.82,
          armLAng: 0.16, elbowLBend: 0.38, armRAng: -0.28, elbowRBend: 0.42,
        },
      },
      { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
    ],
  },

  idle_fidget_breathe: {
    duration: 1.8,
    impulseAt: 0.45,
    hairKick: { x: -1.5, y: -2.4 },
    frames: [
      { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
      {
        t: 0.45,
        ease: 'inOutCubic',
        pose: {
          pelvisY: -2.4, waistBend: -0.08, chestPitch: -0.14, chestExpand: 1.35,
          shoulderLShrug: 0.55, shoulderRShrug: 0.55, neckPitch: -0.12, headPitch: -0.12,
          armLAng: 0.56, elbowLBend: 0.22, armRAng: -0.56, elbowRBend: 0.22,
          weaponGlow: 0.35,
        },
      },
      { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
    ],
  },
};

// ==================== EXTENSIBLE DRAMA / BOSS ACTION PACK REGISTRY ====================

export const ACTION_PACKS = {
  core: {
    fidgets: ['idle_fidget_hair', 'idle_fidget_look', 'idle_fidget_breathe'],
    locomotionStyle: { leanBias: 0, crouchBias: 0, armFloat: 0 },
    clips: CORE_CLIPS,
  },

  // 剧本一：都市战神主角（插兜冷酷、推墨镜、龙王三连大逼兜 + 腾空回旋劈掌甩黑卡）
  urban_dragon_king: {
    fidgets: ['idle_fidget_glasses', 'idle_fidget_tie', 'idle_fidget_look'],
    locomotionStyle: { leanBias: 0.04, crouchBias: 0, armFloat: 0 },
    clips: {
      attack1: {
        duration: 0.36,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 3.2, pelvisShift: -4.8, pelvisTilt: -0.22, waistBend: -0.2, waistTwist: -0.92, chestPitch: -0.15, chestTwist: -1.18, shoulderRShrug: 0.75, shoulderRReach: -4.5, shoulderLShrug: -0.2, neckPitch: 0.14, headTurn: 0.35, armLAng: 0.14, elbowLBend: 0.92, armRAng: -2.42, elbowRBend: 0.65, legLAng: -0.45, kneeLBend: 0.42, legRAng: 0.52, kneeRBend: 0.34, weaponGlow: 0.85, slashArc: 0 } },
          { t: 0.22, ease: 'outBack', pose: { pelvisY: -1.5, pelvisShift: 7.5, pelvisTilt: 0.26, waistBend: 0.34, waistTwist: 0.96, chestPitch: 0.26, chestTwist: 1.24, shoulderRShrug: -0.4, shoulderRReach: 5.8, shoulderLShrug: -0.25, neckPitch: -0.12, headTurn: 0.15, armLAng: 0.16, elbowLBend: 0.94, armRAng: 1.96, elbowRBend: 0.04, legLAng: 0.78, kneeLBend: 0.22, legRAng: -0.74, kneeRBend: 0.44, weaponGlow: 1.0, slashArc: 1.55 } },
          { t: 0.6, ease: 'outCubic', pose: { pelvisY: 0.6, pelvisShift: 5.5, pelvisTilt: 0.2, waistBend: 0.26, waistTwist: 0.72, chestPitch: 0.2, chestTwist: 0.96, shoulderRReach: 4.5, armLAng: 0.16, elbowLBend: 0.92, armRAng: 1.72, elbowRBend: 0.1, legLAng: 0.62, kneeLBend: 0.2, legRAng: -0.58, kneeRBend: 0.36, weaponGlow: 0.7, slashArc: 0.8 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      attack2: {
        duration: 0.36,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 2.8, pelvisShift: 4.5, pelvisTilt: 0.22, waistBend: 0.24, waistTwist: 0.92, chestPitch: 0.18, chestTwist: 1.15, shoulderRReach: 4.0, shoulderLReach: -3.2, armLAng: 0.16, elbowLBend: 0.9, armRAng: 1.85, elbowRBend: 0.35, legLAng: 0.56, kneeLBend: 0.34, legRAng: -0.52, kneeRBend: 0.36, weaponGlow: 0.85, slashArc: 0 } },
          { t: 0.24, ease: 'outBack', pose: { pelvisY: -3.6, pelvisShift: -2.2, pelvisTilt: -0.24, waistBend: -0.22, waistTwist: -0.98, chestPitch: -0.2, chestTwist: -1.24, shoulderRReach: -4.2, shoulderLReach: 4.8, neckPitch: 0.12, headTurn: -0.25, armLAng: 1.78, elbowLBend: 0.06, armRAng: -1.75, elbowRBend: 0.22, legLAng: -0.62, kneeLBend: 0.3, legRAng: 0.76, kneeRBend: 0.16, weaponGlow: 1.0, slashArc: -1.55 } },
          { t: 0.6, ease: 'outCubic', pose: { pelvisY: -1.0, pelvisShift: -1.2, pelvisTilt: -0.16, waistTwist: -0.7, chestTwist: -0.92, shoulderLReach: 3.5, armLAng: 1.48, elbowLBend: 0.14, armRAng: -1.35, elbowRBend: 0.28, legLAng: -0.45, kneeLBend: 0.22, legRAng: 0.55, kneeRBend: 0.18, weaponGlow: 0.65, slashArc: -0.8 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      attack3: {
        duration: 0.48,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 6.5, pelvisShift: -3.2, pelvisTilt: -0.2, waistBend: 0.22, waistTwist: -0.6, chestTwist: -0.85, shoulderLShrug: 0.9, shoulderRShrug: 0.9, armLAng: -1.4, elbowLBend: 0.7, armRAng: -2.6, elbowRBend: 0.45, legLAng: -0.56, kneeLBend: 0.8, legRAng: 0.58, kneeRBend: 0.76, weaponGlow: 0.95, slashArc: 0 } },
          { t: 0.24, ease: 'outCubic', pose: { pelvisY: -11.5, pelvisShift: 3.0, pelvisTilt: -0.25, waistBend: -0.2, waistTwist: 0.4, chestPitch: -0.24, chestTwist: 0.65, shoulderRShrug: 0.9, neckPitch: -0.16, headPitch: -0.14, armLAng: -1.8, elbowLBend: 0.25, armRAng: -2.75, elbowRBend: 0.08, legLAng: -0.55, kneeLBend: 0.75, legRAng: 1.18, kneeRBend: 0.18, weaponGlow: 1.0, slashArc: 0.7 } },
          { t: 0.44, ease: 'outBack', pose: { pelvisY: 4.8, pelvisShift: 8.2, pelvisTilt: 0.28, waistBend: 0.48, waistTwist: 1.0, chestPitch: 0.38, chestTwist: 1.25, shoulderRShrug: -0.6, shoulderRReach: 6.0, shoulderLReach: -3.2, neckPitch: 0.2, headPitch: 0.14, armLAng: -1.25, elbowLBend: 0.35, armRAng: 2.02, elbowRBend: 0.04, legLAng: 0.88, kneeLBend: 0.5, legRAng: -0.82, kneeRBend: 0.5, weaponGlow: 1.0, slashArc: 1.8 } },
          { t: 0.74, ease: 'outCubic', pose: { pelvisY: 3.4, pelvisShift: 6.2, pelvisTilt: 0.22, waistBend: 0.36, waistTwist: 0.78, chestPitch: 0.28, chestTwist: 0.95, shoulderRReach: 4.8, armLAng: -0.95, elbowLBend: 0.4, armRAng: 1.8, elbowRBend: 0.08, legLAng: 0.7, kneeLBend: 0.38, legRAng: -0.66, kneeRBend: 0.4, weaponGlow: 0.8, slashArc: 0.95 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      idle_fidget_glasses: {
        duration: 1.45,
        frames: [
          { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
          {
            t: 0.36,
            ease: 'outCubic',
            pose: {
              pelvisShift: -1.2, pelvisTilt: -0.08, waistBend: -0.08, chestPitch: -0.1, chestTwist: 0.22,
              shoulderRShrug: 0.7, shoulderLShrug: -0.2, neckPitch: -0.14, headPitch: -0.18, headTurn: 0.25,
              armRAng: -1.78, elbowRBend: 1.25, armLAng: 0.12, elbowLBend: 0.85, // 左手插兜，右手推墨镜！
              weaponGlow: 0.55,
            },
          },
          { t: 0.72, ease: 'inOutCubic', pose: { pelvisShift: -0.8, chestPitch: -0.08, headPitch: -0.14, armRAng: -1.6, elbowRBend: 1.15, armLAng: 0.12, elbowLBend: 0.85, weaponGlow: 0.3 } },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
      idle_fidget_tie: {
        duration: 1.5,
        frames: [
          { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
          {
            t: 0.35,
            ease: 'inOutCubic',
            pose: {
              chestExpand: 0.8, shoulderLShrug: 0.5, shoulderRShrug: 0.5, neckPitch: 0.08, headPitch: 0.12,
              armLAng: 0.68, elbowLBend: 1.25, armRAng: -0.58, elbowRBend: 1.18,
            },
          },
          {
            t: 0.68,
            ease: 'outBack',
            pose: {
              chestPitch: -0.12, chestExpand: 1.1, shoulderLShrug: -0.35, shoulderRShrug: -0.35, neckPitch: -0.12, headPitch: -0.14,
              armLAng: 0.28, elbowLBend: 0.35, armRAng: -0.25, elbowRBend: 0.35,
            },
          },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
      ult: {
        duration: 0.95,
        frames: [
          { t: 0.0, ease: 'inOutCubic', pose: { pelvisY: 2.5, waistBend: -0.14, chestPitch: -0.12, armLAng: 0.15, elbowLBend: 0.88, armRAng: -0.8, elbowRBend: 0.8, weaponGlow: 0.8 } },
          {
            t: 0.38,
            ease: 'outBack',
            pose: {
              pelvisY: -4.5, pelvisTilt: -0.1, waistBend: -0.16, chestPitch: -0.2, chestExpand: 1.3,
              shoulderRShrug: 1.0, shoulderLShrug: -0.25, neckPitch: -0.22, headPitch: -0.26,
              armLAng: 0.15, elbowLBend: 0.92, // 单手插兜，右手直指苍穹召唤龙王直升机！
              armRAng: -2.85, elbowRBend: 0.05,
              legLAng: -0.24, kneeLBend: 0.12, legRAng: 0.28, kneeRBend: 0.1,
              weaponGlow: 1.0, slashArc: 0.5,
            },
          },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      victory: {
        duration: 0.9,
        frames: [
          { t: 0.0, ease: 'outCubic', pose: createNeutralPose() },
          {
            t: 0.45,
            ease: 'outBack',
            pose: {
              pelvisY: -1.2, chestPitch: -0.15, chestExpand: 1.0,
              shoulderLShrug: -0.25, shoulderRShrug: -0.25, neckPitch: -0.14, headPitch: -0.18,
              armLAng: -0.55, elbowLBend: 0.95, armRAng: -0.55, elbowRBend: 0.95, // 双手负后昂首傲立！
              legLAng: -0.2, kneeLBend: 0.06, legRAng: 0.22, kneeRBend: 0.06,
              weaponGlow: 0.7,
            },
          },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
    },
  },

  // 剧本二：修仙剑修主角（居合拔剑横斩 → 升龙反挑 → 凌空御剑万剑归宗）
  xianxia_immortal: {
    fidgets: ['idle_fidget_sword_flourish', 'idle_fidget_hair', 'idle_fidget_meditate'],
    locomotionStyle: { leanBias: 0.08, crouchBias: -0.6, armFloat: 0.22 },
    clips: {
      attack1: {
        duration: 0.36,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 4.8, pelvisShift: -4.5, pelvisTilt: -0.18, waistBend: 0.32, waistTwist: -0.92, chestPitch: 0.22, chestTwist: -1.18, shoulderRReach: -4.4, shoulderLReach: 3.0, neckPitch: -0.16, headPitch: -0.12, armLAng: 0.95, elbowLBend: 0.92, armRAng: -2.48, elbowRBend: 0.85, legLAng: -0.52, kneeLBend: 0.56, legRAng: 0.58, kneeRBend: 0.45, weaponGlow: 0.85, slashArc: 0 } },
          { t: 0.22, ease: 'outBack', pose: { pelvisY: -1.2, pelvisShift: 8.2, pelvisTilt: 0.24, waistBend: 0.38, waistTwist: 0.98, chestPitch: 0.28, chestTwist: 1.26, shoulderRReach: 5.8, shoulderLReach: -4.0, neckPitch: -0.18, headPitch: 0.1, armLAng: -1.35, elbowLBend: 0.28, armRAng: 1.98, elbowRBend: 0.04, legLAng: 0.82, kneeLBend: 0.24, legRAng: -0.78, kneeRBend: 0.48, weaponGlow: 1.0, slashArc: 1.65 } },
          { t: 0.6, ease: 'outCubic', pose: { pelvisY: 0.4, pelvisShift: 6.0, pelvisTilt: 0.18, waistBend: 0.28, waistTwist: 0.72, chestPitch: 0.2, chestTwist: 0.94, shoulderRReach: 4.5, armLAng: -1.05, elbowLBend: 0.32, armRAng: 1.72, elbowRBend: 0.1, legLAng: 0.64, kneeLBend: 0.2, legRAng: -0.62, kneeRBend: 0.38, weaponGlow: 0.75, slashArc: 0.85 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      attack2: {
        duration: 0.36,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 4.2, pelvisShift: 3.5, pelvisTilt: 0.18, waistBend: 0.36, waistTwist: 0.85, chestPitch: 0.28, chestTwist: 1.05, shoulderRReach: 3.5, armLAng: -1.1, elbowLBend: 0.35, armRAng: 1.85, elbowRBend: 0.2, legLAng: 0.62, kneeLBend: 0.46, legRAng: -0.56, kneeRBend: 0.44, weaponGlow: 0.9, slashArc: 0 } },
          { t: 0.24, ease: 'outBack', pose: { pelvisY: -7.2, pelvisShift: -1.8, pelvisTilt: -0.22, waistBend: -0.28, waistTwist: -0.96, chestPitch: -0.34, chestTwist: -1.22, chestExpand: 1.1, shoulderRShrug: 0.9, shoulderRReach: 3.5, shoulderLReach: -3.5, neckPitch: -0.2, headPitch: -0.22, armLAng: 0.92, elbowLBend: 0.9, armRAng: -2.62, elbowRBend: 0.06, legLAng: -0.58, kneeLBend: 0.45, legRAng: 0.72, kneeRBend: 0.25, weaponGlow: 1.0, slashArc: -1.65 } },
          { t: 0.6, ease: 'outCubic', pose: { pelvisY: -3.8, pelvisShift: -1.0, pelvisTilt: -0.14, waistBend: -0.18, waistTwist: -0.68, chestPitch: -0.22, chestTwist: -0.88, armLAng: 0.8, elbowLBend: 0.82, armRAng: -2.25, elbowRBend: 0.14, legLAng: -0.4, kneeLBend: 0.3, legRAng: 0.52, kneeRBend: 0.2, weaponGlow: 0.75, slashArc: -0.85 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      attack3: {
        duration: 0.5,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 4.0, pelvisShift: -3.0, waistBend: -0.18, chestTwist: -0.7, shoulderLShrug: 0.7, shoulderRShrug: 0.7, armLAng: 0.95, elbowLBend: 1.05, armRAng: -2.55, elbowRBend: 0.35, legLAng: -0.45, kneeLBend: 0.6, legRAng: 0.48, kneeRBend: 0.58, weaponGlow: 1.0, slashArc: 0 } },
          { t: 0.24, ease: 'outCubic', pose: { pelvisY: -12.5, pelvisShift: 1.8, pelvisTilt: -0.14, waistBend: -0.24, chestPitch: -0.26, chestExpand: 1.4, shoulderLShrug: 0.9, shoulderRShrug: 0.95, neckPitch: -0.22, headPitch: -0.18, armLAng: 1.65, elbowLBend: 0.12, armRAng: -2.85, elbowRBend: 0.05, legLAng: 0.42, kneeLBend: 0.45, legRAng: -0.35, kneeRBend: 0.65, weaponGlow: 1.0, slashArc: 0.85 } },
          { t: 0.46, ease: 'outBack', pose: { pelvisY: -8.5, pelvisShift: 6.5, pelvisTilt: 0.2, waistBend: 0.3, waistTwist: 0.95, chestPitch: 0.22, chestTwist: 1.22, chestExpand: 1.2, shoulderRReach: 5.8, shoulderLReach: 3.5, neckPitch: -0.12, headPitch: 0.06, armLAng: 1.55, elbowLBend: 0.14, armRAng: 1.92, elbowRBend: 0.04, legLAng: 0.68, kneeLBend: 0.38, legRAng: -0.58, kneeRBend: 0.55, weaponGlow: 1.0, slashArc: 1.85 } },
          { t: 0.76, ease: 'outCubic', pose: { pelvisY: -4.2, pelvisShift: 4.5, waistBend: 0.18, waistTwist: 0.65, chestTwist: 0.86, shoulderRReach: 4.2, armLAng: 1.28, elbowLBend: 0.2, armRAng: 1.62, elbowRBend: 0.1, legLAng: 0.52, kneeLBend: 0.3, legRAng: -0.45, kneeRBend: 0.4, weaponGlow: 0.85, slashArc: 0.95 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      idle_fidget_sword_flourish: {
        duration: 1.55,
        impulseAt: 0.42,
        hairKick: { x: -3.2, y: -1.6 },
        frames: [
          { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
          {
            t: 0.28,
            ease: 'inOutCubic',
            pose: {
              pelvisY: -1.0, waistTwist: -0.32, chestTwist: -0.45,
              shoulderLShrug: 0.4, shoulderRShrug: 0.5, neckTilt: 0.08, headTurn: 0.18,
              armLAng: 0.85, elbowLBend: 0.92, // 左手胸前掐剑诀
              armRAng: -1.55, elbowRBend: 0.7, weaponGlow: 0.65,
            },
          },
          {
            t: 0.56,
            ease: 'outBack',
            pose: {
              pelvisY: -2.2, waistTwist: 0.36, chestTwist: 0.52, chestExpand: 0.7,
              shoulderRReach: 2.5, shoulderLReach: -1.5, neckTilt: -0.08, headTurn: 0.28,
              armLAng: -0.65, elbowLBend: 0.35, // 拂广袖！
              armRAng: 0.95, elbowRBend: 0.18, weaponGlow: 0.95, slashArc: 0.45,
            },
          },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
      idle_fidget_meditate: {
        duration: 1.9,
        impulseAt: 0.45,
        hairKick: { x: -1.6, y: -3.0 },
        frames: [
          { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
          {
            t: 0.46,
            ease: 'inOutCubic',
            pose: {
              pelvisY: -4.2, waistBend: -0.06, chestPitch: -0.1, chestExpand: 1.2,
              shoulderLShrug: 0.35, shoulderRShrug: 0.35, neckPitch: -0.1, headPitch: -0.08,
              armLAng: 0.75, elbowLBend: 1.05, armRAng: -0.75, elbowRBend: 1.05,
              legLAng: -0.1, kneeLBend: 0.18, legRAng: 0.1, kneeRBend: 0.18,
              weaponGlow: 0.75,
            },
          },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
      victory: {
        duration: 0.9,
        frames: [
          { t: 0.0, ease: 'outCubic', pose: createNeutralPose() },
          {
            t: 0.45,
            ease: 'outBack',
            pose: {
              pelvisY: -2.0, chestPitch: -0.08, chestExpand: 0.9,
              neckPitch: -0.06, headPitch: -0.06,
              armLAng: 0.92, elbowLBend: 1.15, // 拱手抱拳
              armRAng: -1.95, elbowRBend: 0.45, // 长剑斜负身后
              weaponGlow: 0.9,
            },
          },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
    },
  },

  // 剧本三：规则怪谈 404 主角（强光突刺照射 → 旋腕疾甩三黄符 → 双臂血笔十字抹杀）
  horror_404: {
    fidgets: ['idle_fidget_scan', 'idle_fidget_look'],
    locomotionStyle: { leanBias: 0.14, crouchBias: 2.2, armFloat: 0 },
    clips: {
      attack1: {
        duration: 0.34,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 4.8, pelvisShift: -3.2, waistBend: 0.22, chestTwist: -0.65, shoulderRReach: -3.0, armRAng: -0.8, elbowRBend: 1.15, armLAng: 0.85, elbowLBend: 1.1, legLAng: -0.42, kneeLBend: 0.52, legRAng: 0.45, kneeRBend: 0.45, weaponGlow: 0.7, slashArc: 0 } },
          { t: 0.24, ease: 'outBack', pose: { pelvisY: 3.6, pelvisShift: 7.2, pelvisTilt: 0.18, waistBend: 0.42, waistTwist: 0.72, chestPitch: 0.32, chestTwist: 0.92, shoulderRReach: 6.2, shoulderLReach: -2.2, neckPitch: -0.22, headPitch: -0.1, armRAng: 1.62, elbowRBend: 0.04, armLAng: -0.95, elbowLBend: 1.05, legLAng: 0.78, kneeLBend: 0.35, legRAng: -0.74, kneeRBend: 0.42, weaponGlow: 1.0, slashArc: 1.25 } },
          { t: 0.62, ease: 'outCubic', pose: { pelvisY: 3.0, pelvisShift: 5.2, waistBend: 0.3, chestTwist: 0.68, shoulderRReach: 4.8, armRAng: 1.5, elbowRBend: 0.1, armLAng: -0.75, elbowLBend: 0.9, legLAng: 0.6, kneeLBend: 0.3, legRAng: -0.58, kneeRBend: 0.35, weaponGlow: 0.8, slashArc: 0.55 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      attack2: {
        duration: 0.34,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 3.2, pelvisShift: -2.4, waistTwist: -0.82, chestTwist: -1.05, shoulderLReach: -3.2, armLAng: -1.9, elbowLBend: 0.95, armRAng: 0.9, elbowRBend: 0.65, weaponGlow: 0.8, slashArc: 0 } },
          { t: 0.24, ease: 'outBack', pose: { pelvisY: -1.8, pelvisShift: 4.8, waistTwist: 0.88, chestTwist: 1.15, shoulderLReach: 5.4, shoulderRReach: -3.0, armLAng: 1.78, elbowLBend: 0.06, armRAng: -1.25, elbowRBend: 0.45, legLAng: 0.65, kneeLBend: 0.26, legRAng: -0.62, kneeRBend: 0.35, weaponGlow: 1.0, slashArc: -1.4 } },
          { t: 0.6, ease: 'outCubic', pose: { pelvisY: 0.5, pelvisShift: 3.2, waistTwist: 0.62, chestTwist: 0.82, shoulderLReach: 4.0, armLAng: 1.52, elbowLBend: 0.14, armRAng: -0.95, elbowRBend: 0.4, weaponGlow: 0.7, slashArc: -0.7 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      attack3: {
        duration: 0.48,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 5.5, waistBend: -0.22, chestPitch: -0.22, shoulderLShrug: 0.95, shoulderRShrug: 0.95, armLAng: -2.55, elbowLBend: 0.35, armRAng: -2.6, elbowRBend: 0.35, legLAng: -0.48, kneeLBend: 0.68, legRAng: 0.52, kneeRBend: 0.65, weaponGlow: 1.0, slashArc: 0 } },
          { t: 0.24, ease: 'outCubic', pose: { pelvisY: -8.0, pelvisShift: 2.0, chestExpand: 1.3, shoulderLShrug: 1.0, shoulderRShrug: 1.0, armLAng: -2.4, elbowLBend: 0.12, armRAng: -2.45, elbowRBend: 0.12, legLAng: 0.55, kneeLBend: 0.5, legRAng: -0.48, kneeRBend: 0.55, weaponGlow: 1.0, slashArc: 0.85 } },
          { t: 0.44, ease: 'outBack', pose: { pelvisY: 5.0, pelvisShift: 7.5, waistBend: 0.48, waistTwist: 0.75, chestPitch: 0.38, chestTwist: 0.98, shoulderLReach: 5.2, shoulderRReach: 5.2, armLAng: 1.82, elbowLBend: 0.06, armRAng: 1.92, elbowRBend: 0.06, legLAng: 0.84, kneeLBend: 0.48, legRAng: -0.78, kneeRBend: 0.48, weaponGlow: 1.0, slashArc: 1.85 } },
          { t: 0.74, ease: 'outCubic', pose: { pelvisY: 3.6, pelvisShift: 5.5, waistBend: 0.36, chestPitch: 0.26, armLAng: 1.55, elbowLBend: 0.14, armRAng: 1.65, elbowRBend: 0.14, weaponGlow: 0.8, slashArc: 0.95 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      idle_fidget_scan: {
        duration: 1.7,
        frames: [
          { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
          {
            t: 0.3,
            ease: 'inOutCubic',
            pose: {
              pelvisY: 2.2, waistBend: 0.16, waistTwist: -0.25, chestPitch: 0.14, chestTwist: -0.35,
              shoulderRShrug: 0.4, shoulderRReach: 2.4, neckPitch: 0.18, headTurn: -0.65,
              armRAng: 0.95, elbowRBend: 0.25, armLAng: 0.55, elbowLBend: 0.75,
              legLAng: -0.2, kneeLBend: 0.32, legRAng: 0.22, kneeRBend: 0.3,
              weaponGlow: 0.6,
            },
          },
          {
            t: 0.68,
            ease: 'inOutCubic',
            pose: {
              pelvisY: 2.0, waistBend: 0.16, waistTwist: 0.28, chestPitch: 0.14, chestTwist: 0.4,
              shoulderRShrug: 0.4, shoulderRReach: 2.6, neckPitch: 0.18, headTurn: 0.72,
              armRAng: 1.25, elbowRBend: 0.18, armLAng: 0.45, elbowLBend: 0.7,
              legLAng: -0.18, kneeLBend: 0.28, legRAng: 0.24, kneeRBend: 0.32,
              weaponGlow: 0.85,
            },
          },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
    },
  },

  // 剧本四：末世安全屋战术主角（撬棍横抡重击 → 跳步砸地液氮冲击 → 扛肩喷火器后坐力怒喷）
  bunker_tactical: {
    fidgets: ['idle_fidget_tactical', 'idle_fidget_look'],
    locomotionStyle: { leanBias: 0.1, crouchBias: 1.2, armFloat: 0 },
    clips: {
      attack1: {
        duration: 0.36,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 4.5, pelvisShift: -4.5, waistBend: 0.18, waistTwist: -0.95, chestTwist: -1.2, shoulderRShrug: 0.85, shoulderRReach: -4.4, armRAng: -2.45, elbowRBend: 0.75, armLAng: -1.5, elbowLBend: 0.8, legLAng: -0.48, kneeLBend: 0.52, legRAng: 0.55, kneeRBend: 0.46, weaponGlow: 0.85, slashArc: 0 } },
          { t: 0.24, ease: 'outBack', pose: { pelvisY: 1.2, pelvisShift: 7.4, pelvisTilt: 0.24, waistBend: 0.42, waistTwist: 0.98, chestPitch: 0.32, chestTwist: 1.26, shoulderRReach: 5.8, shoulderLReach: 3.2, armRAng: 1.94, elbowRBend: 0.05, armLAng: 1.38, elbowLBend: 0.28, legLAng: 0.8, kneeLBend: 0.32, legRAng: -0.76, kneeRBend: 0.45, weaponGlow: 1.0, slashArc: 1.6 } },
          { t: 0.6, ease: 'outCubic', pose: { pelvisY: 1.8, pelvisShift: 5.4, waistBend: 0.3, waistTwist: 0.72, chestTwist: 0.94, shoulderRReach: 4.5, armRAng: 1.7, elbowRBend: 0.12, armLAng: 1.15, elbowLBend: 0.34, weaponGlow: 0.7, slashArc: 0.8 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      attack2: {
        duration: 0.4,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: -7.5, pelvisShift: 2.0, waistBend: -0.24, chestPitch: -0.26, shoulderLShrug: 0.95, shoulderRShrug: 0.95, armLAng: -2.5, elbowLBend: 0.25, armRAng: -2.65, elbowRBend: 0.2, legLAng: 0.55, kneeLBend: 0.55, legRAng: -0.52, kneeRBend: 0.62, weaponGlow: 1.0, slashArc: 0 } },
          { t: 0.3, ease: 'outBack', pose: { pelvisY: 6.5, pelvisShift: 7.0, pelvisTilt: 0.25, waistBend: 0.52, waistTwist: 0.5, chestPitch: 0.44, chestTwist: 0.65, shoulderRShrug: -0.65, shoulderLShrug: -0.5, shoulderRReach: 5.5, shoulderLReach: 4.5, armLAng: 1.75, elbowLBend: 0.1, armRAng: 1.88, elbowRBend: 0.06, legLAng: 0.86, kneeLBend: 0.58, legRAng: -0.82, kneeRBend: 0.56, weaponGlow: 1.0, slashArc: 1.75 } },
          { t: 0.66, ease: 'outCubic', pose: { pelvisY: 5.0, pelvisShift: 5.4, waistBend: 0.42, chestPitch: 0.34, armLAng: 1.5, elbowLBend: 0.18, armRAng: 1.65, elbowRBend: 0.12, weaponGlow: 0.8, slashArc: 0.9 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      attack3: {
        duration: 0.48,
        frames: [
          { t: 0.0, ease: 'inQuad', pose: { pelvisY: 3.5, pelvisShift: 2.2, waistBend: 0.22, chestPitch: 0.18, shoulderRReach: 3.5, shoulderLReach: 3.2, armRAng: 1.45, elbowRBend: 0.35, armLAng: 1.25, elbowLBend: 0.45, legLAng: 0.65, kneeLBend: 0.45, legRAng: -0.65, kneeRBend: 0.42, weaponGlow: 0.9, slashArc: 0 } },
          { t: 0.22, ease: 'outBack', pose: { pelvisY: 4.8, pelvisShift: -4.2, pelvisTilt: -0.22, waistBend: -0.28, waistTwist: 0.35, chestPitch: -0.26, chestTwist: 0.45, chestExpand: 1.2, shoulderRShrug: 0.7, shoulderRReach: 4.8, shoulderLReach: 4.2, neckPitch: -0.18, headPitch: -0.16, armRAng: 1.68, elbowRBend: 0.12, armLAng: 1.42, elbowLBend: 0.28, legLAng: 0.84, kneeLBend: 0.48, legRAng: -0.82, kneeRBend: 0.38, weaponGlow: 1.0, slashArc: 1.6 } },
          { t: 0.68, ease: 'outCubic', pose: { pelvisY: 4.0, pelvisShift: -3.0, pelvisTilt: -0.16, waistBend: -0.2, chestPitch: -0.18, shoulderRReach: 4.0, armRAng: 1.6, elbowRBend: 0.16, armLAng: 1.35, elbowLBend: 0.32, legLAng: 0.76, kneeLBend: 0.42, legRAng: -0.74, kneeRBend: 0.36, weaponGlow: 0.9, slashArc: 1.1 } },
          { t: 1.0, ease: 'outCubic', pose: createNeutralPose() },
        ],
      },
      idle_fidget_tactical: {
        duration: 1.4,
        frames: [
          { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
          {
            t: 0.42,
            ease: 'outBack',
            pose: {
              pelvisY: 1.8, waistBend: 0.12, chestTwist: 0.25,
              shoulderRShrug: 0.6, shoulderLShrug: 0.35, neckPitch: 0.1,
              armRAng: -1.45, elbowRBend: 0.85, armLAng: 0.6, elbowLBend: 0.7,
              legLAng: -0.22, kneeLBend: 0.28, legRAng: 0.24, kneeRBend: 0.25,
            },
          },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
    },
  },

  // BOSS 1：金丝少爷（嚣张叉腰仰天大笑 + 机甲炮后坐力轰击）
  boss_young_master: {
    fidgets: ['idle_fidget_laugh', 'idle_fidget_look'],
    locomotionStyle: { leanBias: -0.06, crouchBias: 0, armFloat: 0 },
    clips: {
      idle_fidget_laugh: {
        duration: 1.5,
        frames: [
          { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
          {
            t: 0.3,
            ease: 'outBack',
            pose: {
              pelvisShift: 1.5, waistBend: -0.2, chestPitch: -0.26, chestExpand: 1.4,
              shoulderLShrug: 0.85, shoulderRShrug: 0.85, neckPitch: -0.32, headPitch: -0.35,
              armLAng: 0.55, elbowLBend: 1.15, armRAng: -0.55, elbowRBend: 1.15,
            },
          },
          {
            t: 0.58,
            ease: 'inOutCubic',
            pose: {
              pelvisY: 1.4, waistBend: -0.1, chestPitch: -0.14, chestExpand: 0.8,
              shoulderLShrug: 0.25, shoulderRShrug: 0.25, neckPitch: -0.18, headPitch: -0.2,
              armLAng: 0.55, elbowLBend: 1.15, armRAng: -0.55, elbowRBend: 1.15,
            },
          },
          {
            t: 0.78,
            ease: 'outBack',
            pose: {
              waistBend: -0.22, chestPitch: -0.26, chestExpand: 1.4,
              shoulderLShrug: 0.85, shoulderRShrug: 0.85, neckPitch: -0.32, headPitch: -0.35,
              armLAng: 0.55, elbowLBend: 1.15, armRAng: -0.55, elbowRBend: 1.15,
            },
          },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
    },
  },

  // BOSS 2：天剑宗主（浮空傲慢冷视 + 拂袖魔杖横扫）
  boss_sect_master: {
    fidgets: ['idle_fidget_hover', 'idle_fidget_breathe'],
    locomotionStyle: { leanBias: -0.04, crouchBias: -2.4, armFloat: 0.3 },
    clips: {
      idle_fidget_hover: {
        duration: 1.8,
        impulseAt: 0.45,
        hairKick: { x: -2.5, y: -3.2 },
        frames: [
          { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
          {
            t: 0.48,
            ease: 'inOutCubic',
            pose: {
              pelvisY: -5.5, waistBend: -0.12, chestPitch: -0.14, chestExpand: 1.1,
              shoulderLShrug: 0.4, shoulderRShrug: 0.4, neckPitch: -0.1, headPitch: 0.12,
              armLAng: -0.65, elbowLBend: 0.85, armRAng: -1.65, elbowRBend: 0.3,
              weaponGlow: 0.9,
            },
          },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
    },
  },

  // 诡异敌人/BOSS 3：404 伪人邻居 & 宿管（诡异歪头抽搐 + 反关节单肩高耸）
  horror_entity: {
    fidgets: ['idle_fidget_twitch', 'idle_fidget_look'],
    locomotionStyle: { leanBias: 0.18, crouchBias: 1.8, armFloat: 0 },
    clips: {
      idle_fidget_twitch: {
        duration: 1.35,
        frames: [
          { t: 0.0, ease: 'inOutCubic', pose: createNeutralPose() },
          {
            t: 0.22,
            ease: 'outBack',
            pose: {
              pelvisTilt: 0.16, waistBend: 0.2, chestPitch: 0.18, chestTwist: -0.35,
              shoulderLShrug: 1.15, shoulderRShrug: -0.4,
              neckPitch: 0.22, neckTilt: 0.52, headPitch: 0.18, headTurn: -0.5, // 诡异歪头抽搐！
              armLAng: 0.4, elbowLBend: 0.9, armRAng: -0.1, elbowRBend: 0.15,
            },
          },
          {
            t: 0.45,
            ease: 'outBack',
            pose: {
              pelvisTilt: -0.14, waistBend: 0.16, chestTwist: 0.32,
              shoulderLShrug: -0.35, shoulderRShrug: 1.15,
              neckPitch: 0.2, neckTilt: -0.55, headTurn: 0.55,
              armLAng: 0.15, elbowLBend: 0.2, armRAng: 0.45, elbowRBend: 0.95,
            },
          },
          { t: 1.0, ease: 'inOutCubic', pose: createNeutralPose() },
        ],
      },
    },
  },
};

// Backwards-compatible alias
export const ACTION_CLIPS = CORE_CLIPS;

/** Register or extend a drama/character action pack at runtime */
export function registerActionPack(packId, { fidgets = [], locomotionStyle = {}, clips = {} } = {}) {
  if (!packId) return;
  const existing = ACTION_PACKS[packId] || { fidgets: [], locomotionStyle: {}, clips: {} };
  ACTION_PACKS[packId] = {
    fidgets: fidgets.length ? fidgets : existing.fidgets,
    locomotionStyle: { ...existing.locomotionStyle, ...locomotionStyle },
    clips: { ...existing.clips, ...clips },
  };
}

function getClipFromPack(packId, clipName) {
  return ACTION_PACKS[packId]?.clips?.[clipName] || CORE_CLIPS[clipName] || null;
}

/** Sample a keyframed clip at normalized progress u in [0..1] */
export function sampleClip(clipName, u, packId = 'core') {
  const clip = getClipFromPack(packId, clipName);
  if (!clip || !clip.frames?.length) return createNeutralPose();
  const frames = clip.frames;
  const clampedU = clamp(u, 0, 1);

  let a = frames[0];
  let b = frames[frames.length - 1];
  for (let i = 0; i < frames.length - 1; i++) {
    if (clampedU >= frames[i].t && clampedU <= frames[i + 1].t) {
      a = frames[i];
      b = frames[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, b.t - a.t);
  const rawT = clamp((clampedU - a.t) / span, 0, 1);
  const easeFn = EASE[b.ease || a.ease || 'inOutCubic'] || EASE.inOutCubic;
  const eT = easeFn(rawT);

  const neutral = createNeutralPose();
  const out = createNeutralPose();
  for (const key of POSE_KEYS) {
    const va = a.pose[key] ?? neutral[key];
    const vb = b.pose[key] ?? neutral[key];
    out[key] = lerp(va, vb, eT);
  }
  return out;
}

/**
 * Full-Body Biomechanical 4-Phase Locomotion (Contact -> Down -> Passing -> Up)
 * Coordinates pelvis drop/tilt, waist bend, chest counter-twist, shoulder shrug/reach,
 * neck pitch, head stabilization, and 2-segment arm/leg stride!
 */
export function sampleLocomotion(phase, speedRatio = 1.0, { gaitWeight = 1.0, postureSlouch = 0, packId = 'core' } = {}) {
  const r = clamp(speedRatio, 0.15, 1.0);
  const style = ACTION_PACKS[packId]?.locomotionStyle || {};
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const s2 = Math.sin(phase * 2 - 0.55); // 2x frequency vertical bounce
  const c2 = Math.cos(phase * 2 - 0.35);

  const w = clamp(gaitWeight, 0.7, 1.6);
  const strideAmp = lerp(0.42, 0.82, r) / Math.sqrt(w);
  const legL = s * strideAmp;
  const legR = -s * strideAmp;

  // Authentic knee flexion (bends sharply on heel lift & passing, straightens on contact)
  const kneeBase = lerp(0.08, 0.16, r);
  const kneeL = kneeBase + Math.max(0, -c) * lerp(0.5, 0.92, r) + Math.max(0, -s) * lerp(0.18, 0.36, r);
  const kneeR = kneeBase + Math.max(0, c) * lerp(0.5, 0.92, r) + Math.max(0, s) * lerp(0.18, 0.36, r);

  // Opposite arm swing + shoulder reach & counter-twist!
  const armAmp = lerp(0.45, 0.88, r);
  const armFloat = style.armFloat || 0;
  const armL = -s * armAmp + lerp(0.08, 0.16, r) - armFloat * 0.6;
  const armR = s * armAmp - lerp(0.08, 0.18, r) - armFloat * 0.4;
  const elbowL = lerp(0.36, 0.72, r) + Math.max(0, -s) * 0.24;
  const elbowR = lerp(0.4, 0.76, r) + Math.max(0, s) * 0.24;

  const baseLean = lerp(0.08, 0.24, r) + postureSlouch + (style.leanBias || 0);
  const pelvisDrop = -Math.abs(c) * lerp(1.3, 3.0, r) * w + s2 * lerp(0.45, 1.1, r) + (style.crouchBias || 0);

  return {
    // Pelvis drives the whole body!
    pelvisY: pelvisDrop,
    pelvisShift: c2 * lerp(0.5, 1.2, r) * w,
    pelvisTilt: s * lerp(0.06, 0.14, r) * w, // Hip dips on swing leg side!
    // Waist & Chest counter-rotate against pelvis
    waistBend: baseLean * 0.55 + s2 * 0.04,
    waistTwist: -s * lerp(0.16, 0.34, r),
    chestPitch: baseLean * 0.55 + c2 * 0.05,
    chestTwist: -s * lerp(0.24, 0.48, r),
    chestExpand: Math.max(0, -s2) * 0.45,
    // Shoulders shrug & reach dynamically with each stride!
    shoulderLShrug: -s * lerp(0.2, 0.45, r) + Math.max(0, s2) * 0.2,
    shoulderRShrug: s * lerp(0.2, 0.45, r) + Math.max(0, s2) * 0.2,
    shoulderLReach: -s * lerp(1.0, 2.2, r),
    shoulderRReach: s * lerp(1.0, 2.2, r),
    // Neck & Head counter-stabilize gaze horizontally while bobbing subtly!
    neckPitch: -baseLean * 0.45 - c2 * 0.06,
    neckTilt: -s * lerp(0.04, 0.09, r) * w,
    headPitch: -baseLean * 0.35 + s2 * 0.05,
    headTurn: s * 0.1,
    // Limbs
    armLAng: armL,
    elbowLBend: elbowL,
    armRAng: armR,
    elbowRBend: elbowR,
    legLAng: legL,
    kneeLBend: kneeL,
    legRAng: legR,
    kneeRBend: kneeR,
    weaponGlow: 0,
    slashArc: 0,
  };
}

/** Resolve 5-sector multi-direction view mode from velocity or aim angle */
export function resolveViewDirection(vx, vy, aimAngle, prevView = 'down_side', prevFacing = 1) {
  const speed = Math.hypot(vx, vy);
  let dx = 0;
  let dy = 0;
  if (speed > 18) {
    dx = vx / speed;
    dy = vy / speed;
  } else if (typeof aimAngle === 'number' && !Number.isNaN(aimAngle)) {
    dx = Math.cos(aimAngle);
    dy = Math.sin(aimAngle);
  } else {
    return { viewDir: prevView, facing: prevFacing };
  }

  let facing = prevFacing;
  if (dx > 0.18) facing = 1;
  else if (dx < -0.18) facing = -1;

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (dy > 0.78 && absX < 0.56) return { viewDir: 'down', facing };
  if (dy < -0.78 && absX < 0.56) return { viewDir: 'up', facing };
  if (absX >= 0.82 && absY < 0.45) return { viewDir: 'side', facing };
  if (dy >= 0) return { viewDir: 'down_side', facing };
  return { viewDir: 'up_side', facing };
}

/**
 * Per-character Full-Body Animation Controller with Staggered Spring-Damper Chain
 * and Pluggable Drama/Boss Action Pack Support.
 */
export class PixelAnimationController {
  constructor({ actionPack = 'core', gaitWeight = 1.0, postureSlouch = 0 } = {}) {
    this.actionPack = actionPack || 'core';
    this.gaitWeight = gaitWeight;
    this.postureSlouch = postureSlouch;

    this.pose = createNeutralPose();
    this.vel = {};
    for (const k of POSE_KEYS) this.vel[k] = 0;

    this.action = 'idle';
    this.actionTimer = 0;
    this.actionDuration = 0.28;
    this.impulseFired = false;

    this.walkPhase = Math.random() * Math.PI * 2;
    this.breathePhase = Math.random() * Math.PI * 2;

    this.idleTime = 0;
    this.nextFidgetAt = 1.8 + Math.random() * 2.4;
    this.lastFidget = '';

    this.blinkTimer = 1.6 + Math.random() * 2.6;
    this.isBlinking = false;

    this.viewDir = 'down_side';
    this.facing = 1;
  }

  triggerAction(actionName, durationOverride = null) {
    const clip = getClipFromPack(this.actionPack, actionName);
    this.action = actionName;
    this.actionDuration = Math.max(0.08, durationOverride || clip?.duration || 0.36);
    this.actionTimer = this.actionDuration;
    this.impulseFired = false;
    this.idleTime = 0;
    // Dead Cells snappy anticipation: immediately pre-blend 55% into frame 0 on attacks so spring never washes out the windup!
    if (actionName.startsWith('attack') || actionName === 'parry') {
      const f0 = sampleClip(actionName, 0, this.actionPack);
      for (const k of POSE_KEYS) {
        this.pose[k] = lerp(this.pose[k], f0[k], 0.55);
        this.vel[k] *= 0.2;
      }
    }
  }

  update(dt, { vx = 0, vy = 0, aimAngle = null, facing = null, windup = 0, hurt = false, dashing = false, ult = false } = {}) {
    const safeDt = Math.min(0.04, Math.max(0.001, dt));
    const speed = Math.hypot(vx, vy);

    // 1. Multi-direction facing
    const dirInfo = resolveViewDirection(vx, vy, aimAngle, this.viewDir, facing ?? this.facing);
    this.viewDir = dirInfo.viewDir;
    this.facing = facing ?? dirInfo.facing;

    // 2. Natural blinking
    this.blinkTimer -= safeDt;
    if (this.blinkTimer <= 0) {
      if (this.isBlinking) {
        this.isBlinking = false;
        this.blinkTimer = 2.4 + Math.random() * 3.2;
      } else {
        this.isBlinking = true;
        this.blinkTimer = 0.11;
      }
    }

    // 3. Breathing & locomotion phases + drama-specific lively idle fidgets
    this.breathePhase += safeDt * 3.0;
    if (speed > 18) {
      const freq = (speed > 165 ? 11.4 : 8.0) / Math.sqrt(clamp(this.gaitWeight, 0.75, 1.5));
      this.walkPhase += safeDt * (freq + Math.min(4.2, speed * 0.015));
      this.idleTime = 0;
      if (this.action.startsWith('idle_fidget_')) {
        this.action = 'idle';
        this.actionTimer = 0;
      }
    } else if (this.action === 'idle' && !windup && !hurt && !dashing && !ult) {
      this.idleTime += safeDt;
      if (this.idleTime >= this.nextFidgetAt) {
        const packFidgets = ACTION_PACKS[this.actionPack]?.fidgets || ACTION_PACKS.core.fidgets;
        const pool = packFidgets.filter((f) => f !== this.lastFidget);
        const pick = (pool.length ? pool : packFidgets)[Math.floor(Math.random() * (pool.length || packFidgets.length))];
        this.lastFidget = pick;
        this.nextFidgetAt = 2.6 + Math.random() * 3.0;
        this.triggerAction(pick);
      }
    }

    // 4. Advance timed clip
    let hairKick = null;
    if (this.actionTimer > 0) {
      this.actionTimer = Math.max(0, this.actionTimer - safeDt);
      const u = 1 - this.actionTimer / this.actionDuration;
      const clip = getClipFromPack(this.actionPack, this.action);
      if (clip && !this.impulseFired && clip.impulseAt && u >= clip.impulseAt) {
        this.impulseFired = true;
        if (clip.hairKick) hairKick = clip.hairKick;
      }
      if (this.actionTimer <= 0) this.action = 'idle';
    }

    // 5. Evaluate target full-body pose
    let target;
    let speedMult = 1.0;

    if (ult) {
      const u = this.action === 'ult' ? (1 - this.actionTimer / this.actionDuration) : 0.45;
      target = sampleClip('ult', u, this.actionPack);
      speedMult = 1.1;
    } else if (dashing) {
      const u = this.action === 'dash' ? (1 - this.actionTimer / this.actionDuration) : 0.25;
      target = sampleClip('dash', u, this.actionPack);
      speedMult = 1.4;
    } else if (hurt) {
      const u = this.action === 'hurt' ? (1 - this.actionTimer / this.actionDuration) : 0.15;
      target = sampleClip('hurt', u, this.actionPack);
      speedMult = 1.45;
    } else if (this.actionTimer > 0 && getClipFromPack(this.actionPack, this.action)) {
      const u = 1 - this.actionTimer / this.actionDuration;
      target = sampleClip(this.action, u, this.actionPack);
      // High-snap combat spring during launch & apex hold (u < 0.65), smooth follow-through on recovery!
      if (this.action.startsWith('attack') || this.action === 'parry') {
        speedMult = u < 0.62 ? 3.8 : 1.55;
      } else {
        speedMult = 0.88;
      }
    } else if (windup > 0) {
      target = {
        ...createNeutralPose(),
        pelvisY: 2.6, pelvisShift: -2.0, pelvisTilt: -0.14,
        waistBend: -0.2, waistTwist: -0.45, chestPitch: -0.16, chestTwist: -0.58,
        shoulderRShrug: 0.7, shoulderRReach: -2.5, neckPitch: 0.14, headPitch: -0.1,
        armRAng: -2.18, elbowRBend: 0.42, armLAng: 0.65, elbowLBend: 0.55,
        legLAng: -0.34, kneeLBend: 0.4, legRAng: 0.38, kneeRBend: 0.32,
        weaponGlow: 1.0,
      };
      speedMult = 1.15;
    } else if (speed > 20) {
      const speedRatio = clamp((speed - 20) / 210, 0.2, 1.0);
      target = sampleLocomotion(this.walkPhase, speedRatio, {
        gaitWeight: this.gaitWeight,
        postureSlouch: this.postureSlouch,
        packId: this.actionPack,
      });
      speedMult = 1.15;
    } else {
      // Organic full-body breathing idle: chest rises, shoulders gently lift, waist & neck respond!
      const b = Math.sin(this.breathePhase);
      const b2 = Math.cos(this.breathePhase * 0.5);
      const style = ACTION_PACKS[this.actionPack]?.locomotionStyle || {};
      target = {
        ...createNeutralPose(),
        pelvisY: b * 0.7 + (style.crouchBias || 0) * 0.4,
        pelvisShift: b2 * 0.55,
        pelvisTilt: b2 * 0.035,
        waistBend: this.postureSlouch * 0.6 + b2 * 0.03,
        waistTwist: b2 * 0.06,
        chestPitch: this.postureSlouch * 0.5 - b * 0.04,
        chestTwist: b2 * 0.1,
        chestExpand: (b + 1) * 0.32,
        shoulderLShrug: b * 0.25,
        shoulderRShrug: b * 0.25,
        neckPitch: -this.postureSlouch * 0.4 - b * 0.035,
        neckTilt: b2 * 0.04,
        headPitch: -b * 0.03,
        headTurn: b2 * 0.08,
        armLAng: 0.2 + b * 0.06,
        elbowLBend: 0.34 - b * 0.04,
        armRAng: -0.18 - b * 0.06,
        elbowRBend: 0.4 + b * 0.04,
      };
      speedMult = 0.72;
    }

    // 6. Staggered 2nd-order Spring-Damper Integration (natural spine -> shoulder -> neck -> head wave!)
    for (const k of POSE_KEYS) {
      const [baseK, baseD] = CHAIN_SPRING[k] || [220, 20];
      const stiffness = baseK * speedMult;
      const damping = baseD * Math.sqrt(speedMult);
      const disp = target[k] - this.pose[k];
      const acc = disp * stiffness - this.vel[k] * damping;
      this.vel[k] += acc * safeDt;
      this.pose[k] += this.vel[k] * safeDt;
    }

    return { hairKick, viewDir: this.viewDir, facing: this.facing, isBlinking: this.isBlinking };
  }
}
