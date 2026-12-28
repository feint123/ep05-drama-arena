/**
 * ProceduralPixelCritterRig — V34 借鉴 2D 模块化像素人物方案的【N 向（8方向）DNA 程序化 2D 像素生物生成与动画系统】
 *
 * 设计理念：
 * 1. 小体型生态生物（猫咪、狗狗、麻雀/白鸽/渡鸦、绿头鸭、锦鲤、九色灵鹿、404红眼白兔）在 16px/m 3D 体素下若用 3D 方块拼装会显得粗糙笨重；
 *    改用与主角 PixelModularPoseRig 一脉相承的【DNA 种子程序化花色生成 + 8 方向（5 独立朝向视图 + 水平镜像）模块化子部件 2D 像素动画】，
 *    即可在极小包体下生成数十种毛色、斑纹、耳朵、尾巴各异的灵动生物，并以带真实 3D 投射阴影的 NearestFilter 像素立牌融入 3D 世界。
 * 2. 预烘焙图集缓存（Zero-Upload Atlas Cache）：每种 DNA 原型的 5 朝向 × 6 动作帧在首次加载时一次性烘焙为共享纹理与深度材质，
 *    运行时同屏 100+ 只地面、水面、屋檐、空调外机、电线杆电线上的动态小动物零纹理上传开销、稳跑 60FPS。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { canvasToPixelTexture } from '../render3d/HD2DTextures.d1173898.js';
import { getAlphaCutoutDepthMaterial } from '../render3d/PixelArtMaterial3D.18ff8549.js';

// 8-direction index mapping:
// 0: E (0°), 1: SE (45°), 2: S (90° front), 3: SW (135° -> mirror SE),
// 4: W (180° -> mirror E), 5: NW (225° -> mirror NE), 6: N (270° back), 7: NE (315°)
// Base 5 views baked: 'S', 'SE', 'E', 'NE', 'N'
const BASE_VIEWS = ['S', 'SE', 'E', 'NE', 'N'];
const POSES = ['idle0', 'idle1', 'walk0', 'walk1', 'walk2', 'special'];

export const ECOLOGY_SPECIES_LIST = [
  'cat', 'dog', 'bird', 'duck', 'koi', 'deer', 'rabbit',
  'squirrel', 'butterfly', 'frog', 'hedgehog', 'raccoon_tanuki',
  'flame_fox_cub', 'jade_spirit_slime', 'shadow_lamp_cat', 'capybara',
];
export const TOTAL_ECOLOGY_SPECIES = ECOLOGY_SPECIES_LIST.length;

function mulberry32(seed) {
  let a = (seed >>> 0) + 0x6D2B79F5;
  return function next() {
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    a = (a + 0x6D2B79F5) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CAT_BREEDS = [
  { label: '橘白虎斑', base: '#EA580C', patch: '#FDBA74', belly: '#FFFBEB', stripe: '#9A3412', eye: '#F59E0B', nose: '#FB7185' },
  { label: '街角三花', base: '#F8FAFC', patch: '#EA580C', patch2: '#1E293B', belly: '#FFFFFF', stripe: '#C2410C', eye: '#10B981', nose: '#FDA4AF' },
  { label: '燕尾黑猫', base: '#1E293B', patch: '#0F172A', belly: '#F8FAFC', stripe: '#334155', eye: '#FACC15', nose: '#475569' },
  { label: '奶牛花猫', base: '#F8FAFC', patch: '#1E293B', belly: '#FFFFFF', stripe: '#0F172A', eye: '#38BDF8', nose: '#FB7185' },
  { label: '焦糖暹罗', base: '#F3EAD8', patch: '#451A03', belly: '#FFFBEB', stripe: '#78350F', eye: '#38BDF8', nose: '#451A03' },
  { label: '雪白异瞳', base: '#F8FAFC', patch: '#E2E8F0', belly: '#FFFFFF', stripe: '#CBD5E1', eye: '#22D3EE', eye2: '#FACC15', nose: '#FDA4AF' },
  { label: '银渐层猫', base: '#94A3B8', patch: '#64748B', belly: '#F1F5F9', stripe: '#475569', eye: '#34D399', nose: '#FB7185' },
  { label: '琥珀玳瑁', base: '#292524', patch: '#D97706', patch2: '#B45309', belly: '#78350F', stripe: '#F59E0B', eye: '#FACC15', nose: '#F97316' },
];

const DOG_BREEDS = [
  { label: '元气赤柴', base: '#D97706', patch: '#B45309', belly: '#FEF3C7', collar: '#DC2626', eye: '#0F172A', tail: 'curl', legH: 4 },
  { label: '豆眉黑柴', base: '#1E293B', patch: '#B45309', belly: '#FEF3C7', collar: '#0284C7', eye: '#0F172A', tail: 'curl', legH: 4 },
  { label: '短腿柯基', base: '#EA580C', patch: '#F59E0B', belly: '#FFFFFF', collar: '#16A34A', eye: '#0F172A', tail: 'bob', legH: 2 },
  { label: '雪橇哈士奇', base: '#475569', patch: '#1E293B', belly: '#F8FAFC', collar: '#2563EB', eye: '#38BDF8', tail: 'plume', legH: 5 },
  { label: '斑点猎犬', base: '#F8FAFC', patch: '#1E293B', belly: '#FFFFFF', collar: '#E11D48', eye: '#0F172A', tail: 'plume', legH: 5, spotted: true },
  { label: '阳光金毛', base: '#EAB308', patch: '#CA8A04', belly: '#FEF9C3', collar: '#0D9488', eye: '#1C1917', tail: 'plume', legH: 5, floppyEar: true },
];

const BIRD_SPECIES = [
  { label: '街角麻雀', body: '#92400E', wing: '#78350F', belly: '#E7E5E4', head: '#7C2D12', beak: '#F59E0B', eye: '#090D16', size: 0.72 },
  { label: '珠灰广场鸽', body: '#94A3B8', wing: '#64748B', belly: '#CBD5E1', head: '#475569', neckSheen: '#10B981', beak: '#334155', eye: '#F97316', size: 0.88 },
  { label: '雪白和平鸽', body: '#F8FAFC', wing: '#E2E8F0', belly: '#FFFFFF', head: '#F8FAFC', beak: '#FB7185', eye: '#090D16', size: 0.88 },
  { label: '翠羽春燕', body: '#0F172A', wing: '#1E3A8A', belly: '#F8FAFC', head: '#0F172A', throat: '#DC2626', beak: '#1E293B', eye: '#090D16', size: 0.76 },
  { label: '404红眼渡鸦', body: '#18181B', wing: '#27272A', belly: '#09090B', head: '#090D16', beak: '#3F3F46', eye: '#F43F5E', size: 0.98 },
];

/**
 * Generates deterministic procedural DNA for any small creature species + integer seed.
 */
export function generateCritterDna(seed = 1, kind = 'calico_cat') {
  const rng = mulberry32(seed * 7919 + kind.length * 131);
  let species = 'cat';
  if (kind.includes('shadow_lamp_cat')) species = 'shadow_lamp_cat';
  else if (kind.includes('capybara')) species = 'capybara';
  else if (kind.includes('squirrel')) species = 'squirrel';
  else if (kind.includes('butterfly')) species = 'butterfly';
  else if (kind.includes('frog') || kind.includes('toad')) species = 'frog';
  else if (kind.includes('hedgehog')) species = 'hedgehog';
  else if (kind.includes('raccoon') || kind.includes('tanuki')) species = 'raccoon_tanuki';
  else if (kind.includes('fox_cub')) species = 'flame_fox_cub';
  else if (kind.includes('slime')) species = 'jade_spirit_slime';
  else if (kind.includes('dog') || kind === 'shiba_inu') species = 'dog';
  else if (kind.includes('pigeon') || kind.includes('raven') || kind.includes('sparrow') || kind === 'bird') species = 'bird';
  else if (kind.includes('duck')) species = 'duck';
  else if (kind.includes('koi')) species = 'koi';
  else if (kind.includes('deer')) species = 'deer';
  else if (kind.includes('rabbit')) species = 'rabbit';

  if (species === 'cat') {
    let idx = Math.floor(rng() * CAT_BREEDS.length);
    if (kind === 'calico_cat') idx = (seed % 3 === 0) ? 1 : (seed % 3 === 1 ? 3 : 7);
    else if (kind === 'orange_cat') idx = (seed % 2 === 0) ? 0 : 4;
    const b = CAT_BREEDS[idx];
    return {
      species: 'cat',
      archetypeKey: `cat_${idx}_${seed % 2}`,
      breedName: b.label,
      ...b,
      hasCollar: (seed % 2) === 0,
      collarColor: (seed % 3 === 0) ? '#E11D48' : '#0284C7',
      billboardMeters: 0.92 + (rng() * 0.12),
    };
  }

  if (species === 'dog') {
    const idx = kind === 'shiba_inu' ? (seed % 4 === 0 ? 1 : (seed % 4 === 2 ? 2 : 0)) : Math.floor(rng() * DOG_BREEDS.length);
    const b = DOG_BREEDS[idx];
    return {
      species: 'dog',
      archetypeKey: `dog_${idx}`,
      breedName: b.label,
      ...b,
      billboardMeters: b.legH <= 2 ? 0.96 : 1.12,
    };
  }

  if (species === 'bird') {
    let idx = Math.floor(rng() * 4);
    if (kind === 'midnight_raven') idx = 4;
    else if (kind === 'sparrow') idx = (seed % 3 === 0) ? 3 : 0;
    else if (kind === 'park_pigeon') idx = (seed % 3 === 0) ? 2 : 1;
    const b = BIRD_SPECIES[idx];
    return {
      species: 'bird',
      archetypeKey: `bird_${idx}`,
      breedName: b.label,
      ...b,
      billboardMeters: b.size,
    };
  }

  if (species === 'duck') {
    const v = seed % 3;
    return {
      species: 'duck',
      archetypeKey: `duck_${v}`,
      breedName: v === 1 ? '白羽灵凫' : '翡翠绿头鸭',
      head: v === 1 ? '#F8FAFC' : '#047857',
      breast: v === 1 ? '#E2E8F0' : '#7C2D12',
      body: v === 1 ? '#FFFFFF' : '#94A3B8',
      speculum: '#0284C7',
      bill: '#FACC15',
      foot: '#F97316',
      billboardMeters: 0.94,
    };
  }

  if (species === 'koi') {
    const v = seed % 4;
    const pals = [
      { label: '红白御三家', base: '#F8FAFC', spot: '#EF4444', spot2: '#DC2626' },
      { label: '大正三色鲤', base: '#F8FAFC', spot: '#EF4444', spot2: '#1E293B' },
      { label: '黄金锦鲤', base: '#FACC15', spot: '#F59E0B', spot2: '#FEF08A' },
      { label: '丹顶红鲤', base: '#FFFFFF', spot: '#E11D48', spot2: '#FFFFFF' },
    ];
    const p = pals[v];
    return {
      species: 'koi',
      archetypeKey: `koi_${v}`,
      breedName: p.label,
      ...p,
      billboardMeters: 0.96,
    };
  }

  if (species === 'deer') {
    const v = seed % 3;
    const pals = [
      { label: '九色星斑鹿', base: '#D97706', belly: '#FEF3C7', spot: '#FFFBEB', antler: '#5EEAD4' },
      { label: '瑶池瑞白鹿', base: '#F1F5F9', belly: '#FFFFFF', spot: '#BAE6FD', antler: '#38BDF8' },
      { label: '丹霞仙灵鹿', base: '#EA580C', belly: '#FFEDD5', spot: '#FDE047', antler: '#A7F3D0' },
    ];
    const p = pals[v];
    return {
      species: 'deer',
      archetypeKey: `deer_${v}`,
      breedName: p.label,
      ...p,
      billboardMeters: 1.48,
    };
  }

  if (species === 'squirrel') {
    const v = seed % 2;
    return {
      species: 'squirrel',
      archetypeKey: `squirrel_${v}`,
      breedName: v === 1 ? '雪松银栗鼠' : '松果花栗鼠',
      base: v === 1 ? '#94A3B8' : '#C2410C',
      belly: '#FEF3C7',
      stripe: v === 1 ? '#334155' : '#7C2D12',
      tailHi: v === 1 ? '#E2E8F0' : '#FB923C',
      billboardMeters: 0.84,
    };
  }
  if (species === 'butterfly') {
    const v = seed % 3;
    const pals = [
      { label: '幻彩蓝闪蝶', wing: '#38BDF8', wing2: '#1D4ED8', rim: '#0F172A', dot: '#FEF08A' },
      { label: '金凤灵蝶', wing: '#FACC15', wing2: '#EA580C', rim: '#1E293B', dot: '#FFFFFF' },
      { label: '绯樱彩蝶', wing: '#F472B6', wing2: '#A855F7', rim: '#1E1B4B', dot: '#A5F3FC' },
    ];
    const p = pals[v];
    return { species: 'butterfly', archetypeKey: `butterfly_${v}`, breedName: p.label, ...p, billboardMeters: 0.78 };
  }
  if (species === 'frog') {
    const v = seed % 3;
    const pals = [
      { label: '荷叶青蛙', base: '#22C55E', back: '#15803D', belly: '#FEF9C3', sac: '#FEF08A', eye: '#090D16' },
      { label: '瑶池招财金蟾', base: '#FACC15', back: '#CA8A04', belly: '#FEF08A', sac: '#FDE047', eye: '#DC2626' },
      { label: '404霓虹箭毒蛙', base: '#22D3EE', back: '#1E1B4B', belly: '#A5F3FC', sac: '#FB7185', eye: '#F43F5E' },
    ];
    const p = pals[v];
    return { species: 'frog', archetypeKey: `frog_${v}`, breedName: p.label, ...p, billboardMeters: 0.78 };
  }
  if (species === 'hedgehog') {
    const v = seed % 2;
    return {
      species: 'hedgehog',
      archetypeKey: `hedgehog_${v}`,
      breedName: v === 1 ? '仙草翠灵猬' : '刺球小刺猬',
      quill: v === 1 ? '#0F766E' : '#57534E',
      quillHi: v === 1 ? '#5EEAD4' : '#D6D3D1',
      face: '#FDE68A',
      nose: '#1E293B',
      billboardMeters: 0.80,
    };
  }
  if (species === 'raccoon_tanuki') {
    const v = seed % 2;
    return {
      species: 'raccoon_tanuki',
      archetypeKey: `tanuki_${v}`,
      breedName: v === 1 ? '招财小狸猫' : '干脆面小浣熊',
      base: v === 1 ? '#B45309' : '#64748B',
      mask: '#1E293B',
      muzzle: '#F8FAFC',
      ring: v === 1 ? '#451A03' : '#0F172A',
      billboardMeters: 0.96,
    };
  }
  if (species === 'flame_fox_cub') {
    const v = seed % 2;
    return {
      species: 'flame_fox_cub',
      archetypeKey: `fox_cub_${v}`,
      breedName: v === 1 ? '冰晶雪狐幼崽' : '赤焰灵狐幼崽',
      base: v === 1 ? '#BAE6FD' : '#F97316',
      tip: v === 1 ? '#FFFFFF' : '#FEF08A',
      accent: v === 1 ? '#38BDF8' : '#EF4444',
      eye: v === 1 ? '#0284C7' : '#7C2D12',
      billboardMeters: 0.92,
    };
  }
  if (species === 'jade_spirit_slime') {
    const v = seed % 2;
    return {
      species: 'jade_spirit_slime',
      archetypeKey: `slime_${v}`,
      breedName: v === 1 ? '金丹琼浆果冻团' : '瑶池灵露果冻团',
      base: v === 1 ? '#FBBF24' : '#2DD4BF',
      core: v === 1 ? '#FEF3C7' : '#CCFBF1',
      shade: v === 1 ? '#D97706' : '#0D9488',
      billboardMeters: 0.84,
    };
  }
  if (species === 'shadow_lamp_cat') {
    const v = seed % 2;
    return {
      species: 'shadow_lamp_cat',
      archetypeKey: `lamp_cat_${v}`,
      breedName: v === 1 ? '青灯引路幽猫' : '404提灯幽灵猫',
      base: '#1E1B4B',
      shade: '#0F172A',
      lamp: v === 1 ? '#22D3EE' : '#FB7185',
      eye: v === 1 ? '#FEF08A' : '#22D3EE',
      billboardMeters: 0.96,
    };
  }
  if (species === 'capybara') {
    const v = seed % 2;
    return {
      species: 'capybara',
      archetypeKey: `capybara_${v}`,
      breedName: v === 1 ? '温泉顶橘卡皮巴拉' : '佛系卡皮巴拉',
      base: '#92400E',
      snout: '#78350F',
      belly: '#B45309',
      hasOrange: true,
      billboardMeters: 1.08,
    };
  }

  const isGrey = (seed % 5) === 3;
  return {
    species: 'rabbit',
    archetypeKey: `rabbit_${isGrey ? 1 : 0}`,
    breedName: isGrey ? '404灰影诡兔' : '404红眼雪兔',
    base: isGrey ? '#CBD5E1' : '#F8FAFC',
    shadow: isGrey ? '#94A3B8' : '#E2E8F0',
    innerEar: '#FDA4AF',
    eye: '#E11D48',
    billboardMeters: 0.90,
  };
}

// ==================== PIXEL DRAWING PRIMITIVES WITH CRISP SELECTIVE 1PX OUTLINE ====================

function createGrid(w = 36, h = 36) {
  return {
    w,
    h,
    px: new Array(w * h).fill(null),
  };
}

function setPx(g, x, y, col) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= g.w || iy < 0 || iy >= g.h || !col) return;
  g.px[iy * g.w + ix] = col;
}

function rectPx(g, x, y, w, h, col) {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  for (let yy = y0; yy < y0 + Math.round(h); yy++) {
    for (let xx = x0; xx < x0 + Math.round(w); xx++) {
      setPx(g, xx, yy, col);
    }
  }
}

function ellipsePx(g, cx, cy, rx, ry, col) {
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const nx = (x - cx) / Math.max(0.5, rx);
      const ny = (y - cy) / Math.max(0.5, ry);
      if (nx * nx + ny * ny <= 1.05) setPx(g, x, y, col);
    }
  }
}

function flushGridWithOutline(ctx, g, outlineCol = '#141824', scale = 2) {
  const { w, h, px } = g;
  const out = px.slice();
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (px[y * w + x]) continue;
      if (
        px[(y - 1) * w + x] ||
        px[(y + 1) * w + x] ||
        px[y * w + (x - 1)] ||
        px[y * w + (x + 1)]
      ) {
        out[y * w + x] = outlineCol;
      }
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = out[y * w + x];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
}

// ==================== N-DIRECTIONAL MODULAR PIXEL POSE PAINTERS ====================

function drawCatFrame(g, dna, view, pose) {
  const groundY = 30;
  const isSit = pose === 'special';
  const walkStep = pose === 'walk0' ? -1 : (pose === 'walk2' ? 1 : 0);
  const bob = (pose === 'idle1' || pose === 'walk1') ? -1 : 0;

  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    // Tail behind or in front
    const tailWave = pose === 'idle1' || pose === 'walk2' ? 2 : -1;
    for (let t = 0; t < 7; t++) {
      const tx = 18 + Math.round(Math.sin(t * 0.6 + tailWave) * 2.4) + (isBack ? 0 : 4);
      const ty = groundY - 5 - t;
      rectPx(g, tx, ty, 2, 2, t > 4 ? dna.patch : dna.base);
    }
    // Torso & chest
    ellipsePx(g, 18, groundY - 5 + bob, 4.2, isSit ? 4.8 : 4.0, dna.base);
    if (!isBack) ellipsePx(g, 18, groundY - 4 + bob, 2.5, 2.8, dna.belly);
    else rectPx(g, 16, groundY - 7 + bob, 4, 3, dna.patch);
    // Front/back paws
    rectPx(g, 15, groundY - 2 + (walkStep < 0 ? -1 : 0), 2, 2, dna.belly);
    rectPx(g, 19, groundY - 2 + (walkStep > 0 ? -1 : 0), 2, 2, dna.belly);

    // Head & pointed ears
    const hy = groundY - (isSit ? 12 : 10) + bob;
    ellipsePx(g, 18, hy, 4.5, 3.8, dna.base);
    rectPx(g, 14, hy - 5, 2, 3, dna.patch);
    rectPx(g, 20, hy - 5, 2, 3, dna.patch2 || dna.patch);
    if (!isBack) {
      setPx(g, 15, hy - 4, '#FDA4AF');
      setPx(g, 20, hy - 4, '#FDA4AF');
      if (pose !== 'idle1') {
        setPx(g, 16, hy, dna.eye);
        setPx(g, 20, hy, dna.eye2 || dna.eye);
      } else {
        // Cute blink!
        setPx(g, 16, hy, '#1E293B');
        setPx(g, 20, hy, '#1E293B');
      }
      rectPx(g, 17, hy + 1, 3, 2, dna.belly);
      setPx(g, 18, hy + 1, dna.nose);
      if (dna.hasCollar) {
        rectPx(g, 15, hy + 3, 6, 1, dna.collarColor);
        setPx(g, 18, hy + 4, '#FACC15');
      }
      if (isSit) {
        // Licking raised right paw!
        rectPx(g, 21, hy + 1, 2, 3, dna.belly);
      }
    }
    return;
  }

  // Profile ('E') and 3/4 ('SE', 'NE') views facing +X
  const is34Front = view === 'SE';
  const is34Back = view === 'NE';
  const bodyLen = view === 'E' ? 6.2 : 5.2;

  // S-curved expressive pixel tail on left (-X)
  const tailSwing = (pose === 'idle1' || pose === 'walk1') ? 1.4 : -0.8;
  for (let t = 0; t < 8; t++) {
    const tx = 11 - Math.floor(t * 0.45) + Math.round(Math.sin(t * 0.65 + tailSwing) * 1.6);
    const ty = groundY - 6 - t;
    rectPx(g, tx, ty, 2, 2, t >= 5 ? dna.patch : dna.base);
  }

  // Four animated legs with white socks
  const lOff = walkStep * 2;
  if (!isSit) {
    rectPx(g, 13 - lOff, groundY - 4, 2, 3, dna.base);
    rectPx(g, 13 - lOff, groundY - 1, 2, 1, dna.belly);
    rectPx(g, 16 + lOff, groundY - 4, 2, 3, dna.base);
    rectPx(g, 16 + lOff, groundY - 1, 2, 1, dna.belly);
    rectPx(g, 20 + lOff, groundY - 4, 2, 3, dna.base);
    rectPx(g, 20 + lOff, groundY - 1, 2, 1, dna.belly);
    rectPx(g, 22 - lOff, groundY - 4, 2, 3, dna.base);
    rectPx(g, 22 - lOff, groundY - 1, 2, 1, dna.belly);
  } else {
    rectPx(g, 13, groundY - 3, 4, 3, dna.base);
    rectPx(g, 19, groundY - 4, 2, 4, dna.belly);
  }

  // Body + coat patches/stripes
  const by = groundY - (isSit ? 6 : 6) + bob;
  ellipsePx(g, isSit ? 16 : 17, by, isSit ? 4.2 : bodyLen, 3.3, dna.base);
  ellipsePx(g, 17, by + 2, bodyLen - 1.5, 1.4, dna.belly);
  rectPx(g, 14, by - 2, 3, 2, dna.patch);
  rectPx(g, 18, by - 2, 2, 3, dna.patch2 || dna.stripe);

  // Head + ears + whiskers
  const hx = isSit ? 20 : 23;
  const hy = groundY - (isSit ? 12 : 10) + bob;
  ellipsePx(g, hx, hy, 3.8, 3.5, dna.base);
  rectPx(g, hx - 2, hy - 5, 2, 3, dna.patch);
  rectPx(g, hx + 1, hy - 5, 2, 3, dna.patch2 || dna.base);
  setPx(g, hx + 1, hy - 4, '#FDA4AF');

  if (!is34Back) {
    setPx(g, hx + 2, hy, dna.eye);
    if (is34Front) setPx(g, hx - 1, hy, dna.eye2 || dna.eye);
    rectPx(g, hx + 2, hy + 1, 2, 2, dna.belly);
    setPx(g, hx + 3, hy + 1, dna.nose);
    if (dna.hasCollar) {
      rectPx(g, hx - 2, hy + 3, 4, 1, dna.collarColor);
      setPx(g, hx + 1, hy + 4, '#FACC15');
    }
    if (isSit) {
      // Licking raised paw
      rectPx(g, hx + 2, hy + 2, 2, 3, dna.belly);
    }
  }
}

function drawDogFrame(g, dna, view, pose) {
  const groundY = 31;
  const walkStep = pose === 'walk0' ? -2 : (pose === 'walk2' ? 2 : 0);
  const bob = (pose === 'walk1' || pose === 'special') ? -1 : 0;
  const legH = dna.legH || 4;
  const bodyY = groundY - legH - 3 + bob;

  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    // Curled donut tail or wagging plume tail
    const wag = (pose === 'idle1' || pose === 'special' || pose === 'walk1') ? 2 : -2;
    rectPx(g, 18 + wag, bodyY - 5, 3, 3, dna.base);
    setPx(g, 19 + wag, bodyY - 5, dna.belly);

    rectPx(g, 15, groundY - legH, 2, legH, dna.base);
    rectPx(g, 20, groundY - legH, 2, legH, dna.base);
    ellipsePx(g, 18, bodyY, 4.8, 4.2, dna.base);
    if (!isBack) ellipsePx(g, 18, bodyY + 1, 3.2, 3.0, dna.belly);

    const hy = bodyY - 5 + (pose === 'special' ? 2 : 0);
    ellipsePx(g, 18, hy, 4.6, 4.0, dna.base);
    rectPx(g, 14, hy - 5, 2, 3, dna.patch);
    rectPx(g, 21, hy - 5, 2, 3, dna.patch);
    if (!isBack) {
      rectPx(g, 15, hy + 1, 7, 2, dna.belly);
      setPx(g, 16, hy - 1, dna.eye);
      setPx(g, 20, hy - 1, dna.eye);
      rectPx(g, 17, hy + 1, 3, 2, '#0F172A');
      if (pose === 'special' || pose === 'idle1') {
        rectPx(g, 18, hy + 3, 2, 2, '#FB7185'); // Happy panting tongue!
      }
      rectPx(g, 14, hy + 4, 8, 1, dna.collar);
      setPx(g, 18, hy + 5, '#FACC15');
    }
    return;
  }

  const is34Back = view === 'NE';
  // Curled Shiba Donut Tail or Plume Tail
  const wag = (pose === 'idle1' || pose === 'special' || pose === 'walk1') ? 1 : -1;
  if (dna.tail === 'curl') {
    rectPx(g, 10, bodyY - 5 + wag, 4, 4, dna.base);
    rectPx(g, 11, bodyY - 4 + wag, 2, 2, dna.belly);
  } else if (dna.tail === 'bob') {
    rectPx(g, 10, bodyY - 2 + wag, 2, 2, dna.belly);
  } else {
    for (let t = 0; t < 5; t++) rectPx(g, 11 - t, bodyY - 2 - Math.floor(t * 0.6) + wag, 2, 2, t > 2 ? dna.belly : dna.base);
  }

  // 4 animated legs
  for (const [lx, ph] of [[13, -walkStep], [16, walkStep], [21, walkStep], [24, -walkStep]]) {
    rectPx(g, lx + Math.round(ph * 0.5), groundY - legH, 2, legH, dna.base);
    setPx(g, lx + Math.round(ph * 0.5), groundY - 1, dna.belly);
  }

  const bowDrop = pose === 'special' ? 2 : 0; // Cute play-bow!
  ellipsePx(g, 18, bodyY, 6.4, 3.6, dna.base);
  ellipsePx(g, 19, bodyY + 2, 5.0, 1.6, dna.belly);
  if (dna.spotted) {
    rectPx(g, 15, bodyY - 2, 2, 2, dna.patch);
    rectPx(g, 19, bodyY - 1, 2, 2, dna.patch);
  }

  const hx = 24;
  const hy = bodyY - 4 + bowDrop;
  rectPx(g, 21, hy + 2, 3, 4, dna.collar);
  setPx(g, 24, hy + 4, '#FACC15');
  ellipsePx(g, hx, hy, 4.0, 3.6, dna.base);
  if (dna.floppyEar) {
    rectPx(g, hx - 2, hy - 1, 2, 4, dna.patch);
  } else {
    rectPx(g, hx - 2, hy - 5, 2, 3, dna.base);
    rectPx(g, hx + 1, hy - 5, 2, 3, dna.base);
  }

  if (!is34Back) {
    rectPx(g, hx + 2, hy, 4, 3, dna.belly);
    setPx(g, hx + 5, hy, '#0F172A');
    setPx(g, hx + 2, hy - 1, dna.eye);
    setPx(g, hx + 2, hy - 2, '#FFFBEB'); // Shiba eyebrow pip!
    if (pose === 'special' || pose === 'idle1') {
      rectPx(g, hx + 4, hy + 3, 2, 2, '#FB7185'); // Panting pink tongue
    }
  }
}

function drawBirdFrame(g, dna, view, pose) {
  const isFlyUp = pose === 'special';
  const isFlyDown = pose === 'walk2';
  const isFly = isFlyUp || isFlyDown;
  const groundY = isFly ? 24 : 30;
  const peck = (!isFly && pose === 'idle1') ? 2 : 0;
  const hop = (!isFly && pose === 'walk1') ? -2 : 0;

  if (!isFly) {
    rectPx(g, 17, groundY - 3 + hop, 1, 3, '#FB7185');
    rectPx(g, 20, groundY - 3 + hop, 1, 3, '#FB7185');
  }

  if (view === 'S' || view === 'N') {
    ellipsePx(g, 18, groundY - 6 + hop, 3.6, 3.8, dna.body);
    if (view === 'S') ellipsePx(g, 18, groundY - 5 + hop, 2.4, 2.6, dna.belly);
    if (isFly) {
      rectPx(g, 8, groundY - (isFlyUp ? 11 : 4), 7, 3, dna.wing);
      rectPx(g, 21, groundY - (isFlyUp ? 11 : 4), 7, 3, dna.wing);
    }
    ellipsePx(g, 18, groundY - 10 + peck + hop, 2.8, 2.6, dna.head);
    if (view === 'S') {
      setPx(g, 17, groundY - 10 + peck + hop, dna.eye);
      setPx(g, 19, groundY - 10 + peck + hop, dna.eye);
      rectPx(g, 18, groundY - 9 + peck + hop, 2, 2, dna.beak);
    }
    return;
  }

  // Profile / 3/4 bird + dynamic 2-phase flapping wings!
  rectPx(g, 10, groundY - 6 + hop, 4, 2, dna.wing); // Tail feathers
  ellipsePx(g, 17, groundY - 6 + hop, 4.4, 3.2, dna.body);
  ellipsePx(g, 18, groundY - 5 + hop, 3.2, 1.8, dna.belly);

  if (isFlyUp) {
    rectPx(g, 14, groundY - 14, 6, 7, dna.wing);
    rectPx(g, 12, groundY - 16, 5, 3, dna.body);
  } else if (isFlyDown) {
    rectPx(g, 14, groundY - 4, 6, 5, dna.wing);
    rectPx(g, 13, groundY + 1, 4, 2, dna.body);
  } else {
    ellipsePx(g, 16, groundY - 6 + hop, 3.2, 2.0, dna.wing);
  }

  const hx = 21 + peck;
  const hy = groundY - 10 + peck + hop;
  ellipsePx(g, hx, hy, 2.8, 2.6, dna.head);
  if (dna.throat) rectPx(g, hx + 1, hy + 1, 2, 2, dna.throat);
  if (view !== 'NE') {
    setPx(g, hx + 1, hy - 1, dna.eye);
    rectPx(g, hx + 3, hy, 3, 2, dna.beak);
  }
}

function drawDuckFrame(g, dna, view, pose) {
  const groundY = 29;
  const bob = (pose === 'walk1' || pose === 'idle1') ? -1 : 0;
  if (view === 'S' || view === 'N') {
    ellipsePx(g, 18, groundY - 4 + bob, 4.5, 3.5, dna.body);
    if (view === 'S') ellipsePx(g, 18, groundY - 4 + bob, 3.4, 2.6, dna.breast);
    rectPx(g, 17, groundY - 9 + bob, 3, 4, dna.head);
    ellipsePx(g, 18, groundY - 10 + bob, 3.0, 2.6, dna.head);
    if (view === 'S') {
      rectPx(g, 17, groundY - 7 + bob, 3, 1, '#FFFFFF');
      rectPx(g, 17, groundY - 9 + bob, 3, 2, dna.bill);
      setPx(g, 16, groundY - 11 + bob, '#090D16');
      setPx(g, 20, groundY - 11 + bob, '#090D16');
    }
    return;
  }
  rectPx(g, 10, groundY - 6 + bob, 3, 2, '#FFFFFF');
  ellipsePx(g, 17, groundY - 4 + bob, 5.6, 3.2, dna.body);
  rectPx(g, 15, groundY - 5 + bob, 4, 2, dna.speculum);
  ellipsePx(g, 21, groundY - 4 + bob, 2.6, 2.6, dna.breast);
  rectPx(g, 21, groundY - 8 + bob, 3, 1, '#FFFFFF'); // White neck ring!
  ellipsePx(g, 22, groundY - 10 + bob, 2.8, 2.5, dna.head);
  if (view !== 'NE') {
    setPx(g, 23, groundY - 11 + bob, '#090D16');
    rectPx(g, 25, groundY - 10 + bob, 4, 2, dna.bill);
  }
}

function drawKoiFrame(g, dna, view, pose) {
  const wave = pose === 'walk0' ? -2 : (pose === 'walk2' ? 2 : 0);
  const cy = 22;
  if (view === 'S' || view === 'N') {
    const dir = view === 'S' ? 1 : -1;
    ellipsePx(g, 18, cy, 3.2, 6.5, dna.base);
    ellipsePx(g, 18, cy - dir * 2, 2.4, 2.4, dna.spot);
    rectPx(g, 13, cy, 3, 2, '#FFF1F2');
    rectPx(g, 21, cy, 3, 2, '#FFF1F2');
    rectPx(g, 16 + wave, cy - dir * 8, 4, 3, '#FDA4AF');
    return;
  }
  // Flowing sinuous Koi carp body + pectoral fins + forked caudal tail!
  rectPx(g, 8, cy - 3 + wave, 4, 2, '#FDA4AF');
  rectPx(g, 8, cy + 1 + wave, 4, 2, '#FDA4AF');
  ellipsePx(g, 14, cy + Math.round(wave * 0.5), 3.6, 2.2, dna.base);
  ellipsePx(g, 20, cy, 5.2, 3.0, dna.base);
  ellipsePx(g, 19, cy - 1, 2.8, 2.0, dna.spot);
  ellipsePx(g, 15, cy + 1, 2.0, 1.5, dna.spot2);
  rectPx(g, 18, cy - 5, 4, 2, '#FFF1F2'); // Dorsal fin
  rectPx(g, 20, cy + 3, 3, 2, '#FFF1F2'); // Pectoral fin
  setPx(g, 24, cy - 1, '#090D16');
}

function drawDeerFrame(g, dna, view, pose) {
  const groundY = 33;
  const walkStep = pose === 'walk0' ? -2 : (pose === 'walk2' ? 2 : 0);
  const graze = pose === 'special' ? 5 : 0;

  if (view === 'S' || view === 'N') {
    rectPx(g, 15, groundY - 7, 2, 7, dna.base);
    rectPx(g, 20, groundY - 7, 2, 7, dna.base);
    ellipsePx(g, 18, groundY - 10, 4.6, 4.4, dna.base);
    if (view === 'S') ellipsePx(g, 18, groundY - 9, 2.8, 3.2, dna.belly);
    const hy = groundY - 17 + graze;
    ellipsePx(g, 18, hy, 3.6, 3.2, dna.base);
    // Glowing branched jade antlers!
    rectPx(g, 13, hy - 7, 2, 5, dna.antler);
    rectPx(g, 11, hy - 6, 2, 2, dna.antler);
    rectPx(g, 22, hy - 7, 2, 5, dna.antler);
    rectPx(g, 24, hy - 6, 2, 2, dna.antler);
    if (view === 'S') {
      setPx(g, 16, hy, '#0F172A');
      setPx(g, 20, hy, '#0F172A');
      setPx(g, 18, hy + 2, '#334155');
    }
    return;
  }

  for (const [lx, ph] of [[13, -walkStep], [16, walkStep], [21, walkStep], [24, -walkStep]]) {
    rectPx(g, lx + Math.round(ph * 0.5), groundY - 7, 2, 7, dna.base);
    setPx(g, lx + Math.round(ph * 0.5), groundY - 1, '#334155');
  }
  rectPx(g, 10, groundY - 13, 3, 2, dna.belly); // White tail
  ellipsePx(g, 18, groundY - 10, 6.8, 3.8, dna.base);
  // Star-spotted fawn coat!
  setPx(g, 15, groundY - 11, dna.spot);
  setPx(g, 18, groundY - 12, dna.spot);
  setPx(g, 20, groundY - 10, dna.spot);
  setPx(g, 16, groundY - 9, dna.spot);

  rectPx(g, 22, groundY - 16 + Math.floor(graze * 0.5), 3, 6, dna.base);
  const hx = 25 + Math.floor(graze * 0.4);
  const hy = groundY - 18 + graze;
  ellipsePx(g, hx, hy, 3.6, 2.8, dna.base);
  rectPx(g, hx - 2, hy - 2, 2, 2, dna.base); // Ear
  // Branched glowing spirit antlers!
  rectPx(g, hx - 1, hy - 7, 2, 5, dna.antler);
  rectPx(g, hx - 3, hy - 6, 2, 2, dna.antler);
  rectPx(g, hx + 1, hy - 6, 2, 2, dna.antler);
  if (view !== 'NE') {
    setPx(g, hx + 1, hy - 1, '#0F172A');
    rectPx(g, hx + 3, hy, 2, 2, dna.belly);
    setPx(g, hx + 4, hy, '#334155');
  }
}

function drawRabbitFrame(g, dna, view, pose) {
  const hop = (pose === 'walk1' || pose === 'special') ? -3 : 0;
  const groundY = 30 + hop;
  const earTwitch = (pose === 'idle1' || pose === 'special') ? 1 : 0;

  if (view === 'S' || view === 'N') {
    ellipsePx(g, 18, groundY - 5, 4.2, 4.2, dna.base);
    // Long independent ears!
    rectPx(g, 15, groundY - 15 + earTwitch, 2, 7, dna.base);
    rectPx(g, 20, groundY - 16, 2, 8, dna.base);
    if (view === 'S') {
      rectPx(g, 15, groundY - 13 + earTwitch, 1, 4, dna.innerEar);
      rectPx(g, 20, groundY - 14, 1, 5, dna.innerEar);
      setPx(g, 16, groundY - 7, dna.eye);
      setPx(g, 20, groundY - 7, dna.eye);
      setPx(g, 18, groundY - 5, '#FDA4AF');
    } else {
      ellipsePx(g, 18, groundY - 3, 2.0, 2.0, '#FFFFFF');
    }
    return;
  }

  ellipsePx(g, 11, groundY - 4, 2.0, 2.0, '#FFFFFF'); // Fluffy cotton tail
  rectPx(g, 13, groundY - 3, 4, 3, dna.shadow); // Hind haunch
  rectPx(g, 21, groundY - 3, 2, 3, dna.base);
  ellipsePx(g, 17, groundY - 5, 4.8, 3.6, dna.base);
  const hx = 22;
  const hy = groundY - 8;
  ellipsePx(g, hx, hy, 3.2, 3.0, dna.base);
  rectPx(g, hx - 2, hy - 8 + earTwitch, 2, 6, dna.base);
  rectPx(g, hx, hy - 9, 2, 7, dna.base);
  setPx(g, hx, hy - 6, dna.innerEar);
  if (view !== 'NE') {
    setPx(g, hx + 1, hy - 1, dna.eye);
    setPx(g, hx + 3, hy, '#FDA4AF');
  }
}

function drawSquirrelFrame(g, dna, view, pose) {
  const hop = pose === 'walk1' ? -2 : 0;
  const gy = 30 + hop;
  const nibble = pose === 'special';
  // Big fluffy curled S-tail
  const tx = (view === 'S' || view === 'N') ? 21 : 12;
  ellipsePx(g, tx, gy - 8, 3.6, 5.2, dna.base);
  ellipsePx(g, tx - 1, gy - 11, 2.5, 2.5, dna.tailHi);
  ellipsePx(g, 18, gy - 5, 3.8, 3.8, dna.base);
  if (view !== 'N') ellipsePx(g, 19, gy - 4, 2.2, 2.6, dna.belly);
  rectPx(g, 17, gy - 7, 2, 4, dna.stripe);
  const hx = (view === 'S' || view === 'N') ? 18 : 22;
  const hy = gy - (nibble ? 9 : 8);
  ellipsePx(g, hx, hy, 2.9, 2.6, dna.base);
  rectPx(g, hx - 2, hy - 4, 2, 2, dna.base);
  rectPx(g, hx + 1, hy - 4, 2, 2, dna.base);
  if (view !== 'N') {
    setPx(g, hx + (view === 'S' ? -1 : 1), hy, '#090D16');
    if (view === 'S') setPx(g, hx + 1, hy, '#090D16');
    if (nibble) {
      // Pixel acorn held in tiny paws!
      rectPx(g, hx + 2, hy + 1, 3, 3, '#D97706');
      rectPx(g, hx + 2, hy, 3, 1, '#78350F');
    }
  }
}

function drawButterflyFrame(g, dna, view, pose) {
  const cy = 20 + (pose === 'walk1' || pose === 'idle1' ? -2 : (pose === 'walk2' ? 1 : 0));
  const flapW = (pose === 'walk1' || pose === 'special') ? 3 : 6;
  // Upper & lower iridescent wings
  ellipsePx(g, 18 - flapW * 0.65, cy - 3, flapW * 0.62, 4.2, dna.wing);
  ellipsePx(g, 18 + flapW * 0.65, cy - 3, flapW * 0.62, 4.2, dna.wing);
  ellipsePx(g, 18 - flapW * 0.5, cy + 3, flapW * 0.48, 3.0, dna.wing2);
  ellipsePx(g, 18 + flapW * 0.5, cy + 3, flapW * 0.48, 3.0, dna.wing2);
  if (flapW > 4) {
    setPx(g, 18 - 4, cy - 3, dna.dot);
    setPx(g, 18 + 4, cy - 3, dna.dot);
  }
  rectPx(g, 18, cy - 4, 1, 8, dna.rim);
  setPx(g, 17, cy - 6, dna.rim);
  setPx(g, 19, cy - 6, dna.rim);
}

function drawFrogFrame(g, dna, view, pose) {
  const hop = pose === 'walk1' ? -4 : 0;
  const gy = 30 + hop;
  const croak = pose === 'special';
  rectPx(g, 13, gy - 2, 3, 2, dna.back);
  rectPx(g, 21, gy - 2, 3, 2, dna.back);
  ellipsePx(g, 18, gy - 4, 4.6, 3.4, dna.base);
  if (view !== 'N') ellipsePx(g, 19, gy - 3, 3.0, 2.0, dna.belly);
  const hx = (view === 'S' || view === 'N') ? 18 : 21;
  ellipsePx(g, hx, gy - 7, 3.4, 2.4, dna.base);
  // Bulging frog eyes
  rectPx(g, hx - 2, gy - 10, 2, 2, '#FFFFFF');
  rectPx(g, hx + 1, gy - 10, 2, 2, '#FFFFFF');
  if (view !== 'N') {
    setPx(g, hx - 1, gy - 9, dna.eye);
    setPx(g, hx + 2, gy - 9, dna.eye);
    if (croak) {
      ellipsePx(g, hx + (view === 'S' ? 0 : 2), gy - 4, 2.8, 2.4, dna.sac);
    }
  }
}

function drawHedgehogFrame(g, dna, view, pose) {
  const gy = 30;
  if (pose === 'special') {
    // Curled spiky ball!
    ellipsePx(g, 18, gy - 5, 5.2, 5.0, dna.quill);
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      setPx(g, 18 + Math.cos(ang) * 5.6, gy - 5 + Math.sin(ang) * 5.4, dna.quillHi);
    }
    return;
  }
  const step = pose === 'walk1' ? 1 : 0;
  rectPx(g, 14 + step, gy - 2, 2, 2, dna.face);
  rectPx(g, 20 - step, gy - 2, 2, 2, dna.face);
  ellipsePx(g, 17, gy - 5, 5.2, 4.0, dna.quill);
  for (let sx = 13; sx <= 20; sx += 2) {
    setPx(g, sx, gy - 8, dna.quillHi);
    setPx(g, sx + 1, gy - 6, dna.quillHi);
  }
  if (view !== 'N') {
    const fx = view === 'S' ? 18 : 22;
    ellipsePx(g, fx, gy - 4, 2.6, 2.2, dna.face);
    setPx(g, fx + (view === 'S' ? -1 : 1), gy - 5, '#090D16');
    setPx(g, fx + (view === 'S' ? 0 : 3), gy - 4, dna.nose);
  }
}

function drawTanukiFrame(g, dna, view, pose) {
  const step = pose === 'walk1' ? 1 : (pose === 'walk2' ? -1 : 0);
  const gy = 30;
  // Thick striped tail
  const tx = (view === 'S' || view === 'N') ? 13 : 11;
  ellipsePx(g, tx, gy - 5, 3.4, 2.4, dna.base);
  rectPx(g, tx - 1, gy - 6, 1, 4, dna.ring);
  rectPx(g, tx + 1, gy - 6, 1, 4, dna.ring);
  rectPx(g, 15 + step, gy - 3, 2, 3, dna.mask);
  rectPx(g, 20 - step, gy - 3, 2, 3, dna.mask);
  ellipsePx(g, 18, gy - 6, 4.8, 3.8, dna.base);
  const hx = (view === 'S' || view === 'N') ? 18 : 22;
  const hy = gy - (pose === 'special' ? 10 : 9);
  ellipsePx(g, hx, hy, 3.6, 3.0, dna.base);
  rectPx(g, hx - 3, hy - 4, 2, 2, dna.mask);
  rectPx(g, hx + 2, hy - 4, 2, 2, dna.mask);
  if (view !== 'N') {
    rectPx(g, hx - 2, hy - 1, 5, 2, dna.mask);
    rectPx(g, hx, hy + 1, 3, 2, dna.muzzle);
    setPx(g, hx - 1, hy - 1, '#FFFFFF');
    setPx(g, hx + 2, hy - 1, '#FFFFFF');
    if (pose === 'special') {
      rectPx(g, hx + 1, hy + 3, 3, 2, dna.muzzle);
    }
  }
}

function drawFoxCubFrame(g, dna, view, pose) {
  const hop = (pose === 'walk1' || pose === 'special') ? -2 : 0;
  const gy = 30 + hop;
  // Twin flame-tipped tail
  const tx = (view === 'S' || view === 'N') ? 13 : 11;
  ellipsePx(g, tx, gy - 6, 3.6, 2.6, dna.base);
  ellipsePx(g, tx - 2, gy - 8, 2.0, 2.0, dna.tip);
  rectPx(g, 15, gy - 3, 2, 3, dna.accent);
  rectPx(g, 20, gy - 3, 2, 3, dna.accent);
  ellipsePx(g, 18, gy - 5, 4.2, 3.2, dna.base);
  const hx = (view === 'S' || view === 'N') ? 18 : 22;
  const hy = gy - 9;
  ellipsePx(g, hx, hy, 3.4, 2.8, dna.base);
  // Oversized fox ears
  rectPx(g, hx - 3, hy - 5, 2, 4, dna.accent);
  setPx(g, hx - 3, hy - 5, dna.tip);
  rectPx(g, hx + 2, hy - 5, 2, 4, dna.accent);
  setPx(g, hx + 3, hy - 5, dna.tip);
  if (view !== 'N') {
    ellipsePx(g, hx + (view === 'S' ? 0 : 1), hy + 1, 2.2, 1.4, dna.tip);
    setPx(g, hx - 1, hy, dna.eye);
    setPx(g, hx + 2, hy, dna.eye);
    if (pose === 'special') {
      setPx(g, hx + 4, hy - 3, dna.tip);
      setPx(g, hx + 5, hy - 4, dna.accent);
    }
  }
}

function drawSlimeFrame(g, dna, view, pose) {
  const stretch = (pose === 'walk1' || pose === 'special');
  const squash = pose === 'walk2';
  const rx = stretch ? 4.2 : (squash ? 6.2 : 5.2);
  const ry = stretch ? 5.6 : (squash ? 3.4 : 4.4);
  const gy = 30 + (stretch ? -3 : 0);
  ellipsePx(g, 18, gy - ry, rx, ry, dna.shade);
  ellipsePx(g, 18, gy - ry - 0.5, rx - 0.8, ry - 0.8, dna.base);
  ellipsePx(g, 16, gy - ry - 1.5, 1.8, 1.4, dna.core);
  if (view !== 'N') {
    const ex = view === 'S' ? 16 : 18;
    rectPx(g, ex, gy - ry, 1, 2, '#090D16');
    rectPx(g, ex + 3, gy - ry, 1, 2, '#090D16');
    setPx(g, ex - 1, gy - ry + 2, '#FDA4AF');
    setPx(g, ex + 4, gy - ry + 2, '#FDA4AF');
  }
}

function drawLampCatFrame(g, dna, view, pose) {
  const step = pose === 'walk1' ? 1 : 0;
  const gy = 30;
  // High arched tail suspending a glowing spirit lantern!
  const lx = (view === 'S' || view === 'N') ? 12 : 10;
  rectPx(g, lx + 2, gy - 12, 2, 7, dna.base);
  rectPx(g, lx, gy - 13, 3, 2, dna.base);
  rectPx(g, lx - 1, gy - 11 + (pose === 'idle1' || pose === 'special' ? -1 : 0), 3, 4, dna.lamp);
  setPx(g, lx, gy - 10, '#FFFFFF');
  rectPx(g, 15 + step, gy - 4, 2, 4, dna.shade);
  rectPx(g, 20 - step, gy - 4, 2, 4, dna.shade);
  ellipsePx(g, 18, gy - 6, 4.4, 3.2, dna.base);
  const hx = (view === 'S' || view === 'N') ? 18 : 22;
  const hy = gy - 10;
  ellipsePx(g, hx, hy, 3.2, 2.8, dna.base);
  rectPx(g, hx - 2, hy - 4, 2, 2, dna.base);
  rectPx(g, hx + 1, hy - 4, 2, 2, dna.base);
  if (view !== 'N') {
    setPx(g, hx - 1, hy, dna.eye);
    setPx(g, hx + 2, hy, dna.eye);
  }
}

function drawCapybaraFrame(g, dna, view, pose) {
  const step = pose === 'walk1' ? 1 : (pose === 'walk2' ? -1 : 0);
  const gy = 30;
  for (const [lx, s] of [[13, step], [16, -step], [20, step], [23, -step]]) {
    rectPx(g, lx + s, gy - 3, 2, 3, dna.snout);
  }
  ellipsePx(g, 18, gy - 6, 6.2, 4.2, dna.base);
  const hx = (view === 'S' || view === 'N') ? 18 : 24;
  const hy = gy - 9;
  // Iconic boxy zen snout!
  rectPx(g, hx - 3, hy - 2, 7, 5, dna.base);
  if (view !== 'N') rectPx(g, hx + (view === 'S' ? -2 : 2), hy - 1, 4, 4, dna.snout);
  rectPx(g, hx - 2, hy - 3, 2, 1, dna.snout);
  // Balanced pixel tangerine/orange on top of capybara's head!
  const oy = hy - 4 + (pose === 'special' ? -1 : 0);
  ellipsePx(g, hx, oy, 1.8, 1.6, '#F97316');
  setPx(g, hx, oy - 2, '#22C55E');
  if (view !== 'N') {
    // Chill half-closed zen line eyes
    rectPx(g, hx - 1, hy, 2, 1, '#090D16');
    if (view === 'S') rectPx(g, hx + 2, hy, 2, 1, '#090D16');
  }
}

function renderCritterPoseCanvas(dna, view, pose, mirrorX = false) {
  const gridW = 36;
  const gridH = 36;
  const scale = 2;
  const g = createGrid(gridW, gridH);

  if (dna.species === 'cat') drawCatFrame(g, dna, view, pose);
  else if (dna.species === 'dog') drawDogFrame(g, dna, view, pose);
  else if (dna.species === 'bird') drawBirdFrame(g, dna, view, pose);
  else if (dna.species === 'duck') drawDuckFrame(g, dna, view, pose);
  else if (dna.species === 'koi') drawKoiFrame(g, dna, view, pose);
  else if (dna.species === 'deer') drawDeerFrame(g, dna, view, pose);
  else if (dna.species === 'squirrel') drawSquirrelFrame(g, dna, view, pose);
  else if (dna.species === 'butterfly') drawButterflyFrame(g, dna, view, pose);
  else if (dna.species === 'frog') drawFrogFrame(g, dna, view, pose);
  else if (dna.species === 'hedgehog') drawHedgehogFrame(g, dna, view, pose);
  else if (dna.species === 'raccoon_tanuki') drawTanukiFrame(g, dna, view, pose);
  else if (dna.species === 'flame_fox_cub') drawFoxCubFrame(g, dna, view, pose);
  else if (dna.species === 'jade_spirit_slime') drawSlimeFrame(g, dna, view, pose);
  else if (dna.species === 'shadow_lamp_cat') drawLampCatFrame(g, dna, view, pose);
  else if (dna.species === 'capybara') drawCapybaraFrame(g, dna, view, pose);
  else drawRabbitFrame(g, dna, view, pose);

  const c = document.createElement('canvas');
  c.width = gridW * scale;
  c.height = gridH * scale;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    if (mirrorX) {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    flushGridWithOutline(ctx, g, '#111625', scale);
  }
  return c;
}

const _critterAtlasCache = new Map();

export function getOrBakeCritterAtlas(dna) {
  const key = dna.archetypeKey;
  if (_critterAtlasCache.has(key)) return _critterAtlasCache.get(key);

  // Bake all 8 directions x 6 poses
  // Dir 0: E, 1: SE, 2: S, 3: SW (mirror SE), 4: W (mirror E), 5: NW (mirror NE), 6: N, 7: NE
  const dirSpecs = [
    { view: 'E', mirror: false },
    { view: 'SE', mirror: false },
    { view: 'S', mirror: false },
    { view: 'SE', mirror: true },
    { view: 'E', mirror: true },
    { view: 'NE', mirror: true },
    { view: 'N', mirror: false },
    { view: 'NE', mirror: false },
  ];

  const dirs = dirSpecs.map(({ view, mirror }) => {
    const poseMap = {};
    for (const pose of POSES) {
      const canvas = renderCritterPoseCanvas(dna, view, pose, mirror);
      const tex = canvasToPixelTexture(canvas);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.22,
        side: THREE.DoubleSide,
      });
      mat.userData.sharedPixelMat = true;
      const depthMat = getAlphaCutoutDepthMaterial(tex, 0.25);
      poseMap[pose] = { tex, mat, depthMat };
    }
    return poseMap;
  });

  const entry = { dna, dirs };
  _critterAtlasCache.set(key, entry);
  return entry;
}

const _emoteMatCache = new Map();

export function getOrBakePixelEmoteMaterial(kind = 'heart') {
  if (_emoteMatCache.has(kind)) return _emoteMatCache.get(kind);
  const g = createGrid(16, 16);
  // Speech bubble background
  ellipsePx(g, 8, 7, 6.2, 5.2, '#FFFFFF');
  rectPx(g, 7, 12, 2, 2, '#FFFFFF');
  if (kind === '!') {
    rectPx(g, 7, 3, 2, 5, '#EF4444');
    rectPx(g, 7, 9, 2, 2, '#EF4444');
  } else if (kind === '?') {
    rectPx(g, 6, 3, 4, 1, '#0284C7');
    rectPx(g, 9, 4, 2, 2, '#0284C7');
    rectPx(g, 7, 6, 2, 2, '#0284C7');
    rectPx(g, 7, 9, 2, 2, '#0284C7');
  } else if (kind === 'zzz') {
    rectPx(g, 5, 4, 6, 1, '#6366F1');
    rectPx(g, 8, 5, 2, 1, '#6366F1');
    rectPx(g, 6, 6, 2, 1, '#6366F1');
    rectPx(g, 5, 8, 6, 1, '#6366F1');
  } else if (kind === 'star') {
    rectPx(g, 7, 3, 2, 8, '#F59E0B');
    rectPx(g, 4, 6, 8, 2, '#F59E0B');
    rectPx(g, 7, 6, 2, 2, '#FEF08A');
  } else {
    // Crisp pixel heart
    rectPx(g, 5, 4, 2, 3, '#F43F5E');
    rectPx(g, 9, 4, 2, 3, '#F43F5E');
    rectPx(g, 4, 5, 8, 2, '#F43F5E');
    rectPx(g, 5, 7, 6, 2, '#F43F5E');
    rectPx(g, 7, 9, 2, 2, '#F43F5E');
    setPx(g, 5, 5, '#FFE4E6');
  }
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    flushGridWithOutline(ctx, g, '#0F172A', 2);
  }
  const tex = canvasToPixelTexture(c);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mat.userData.sharedPixelMat = true;
  const res = { tex, mat };
  _emoteMatCache.set(kind, res);
  return res;
}

export function markCritterAtlasTexturesNeedsUpdate() {
  for (const entry of _critterAtlasCache.values()) {
    for (const d of entry.dirs) {
      for (const p of Object.values(d)) {
        if (p.tex) p.tex.needsUpdate = true;
      }
    }
  }
  for (const em of _emoteMatCache.values()) {
    if (em.tex) em.tex.needsUpdate = true;
  }
}

/**
 * Quantizes a world-space heading angle `atan2(vy, vx)` (in radians, where +X is East and +Y is South)
 * into one of the 8 directional indices [0..7].
 */
export function headingTo8DirIndex(headingRad = 0) {
  let a = headingRad % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return Math.round((a / (Math.PI * 2)) * 8) % 8;
}
