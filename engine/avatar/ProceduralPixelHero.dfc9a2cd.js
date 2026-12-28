/**
 * ProceduralPixelHero — True Integer-Grid 16-Bit Pixel Character Generator & Live Rig
 * ------------------------------------------------------------------------------------
 * Adapted from ep03-booth-404's deterministic PRNG (FNV-1a + Mulberry32) &
 * Modular DNA + live sway/blinking/expression animation pipeline for 2D pixel Toy games:
 * - True 28x30 integer pixel-art grid with automatic 1px dark silhouette outline (#0B0F1A),
 *   3-tone pixel shading, rim highlights, sculpted hair/ahoge, dynamic 2-segment scarf/cape,
 *   and expressive animated faces (normal, blink, hurt >_<, fever glow, victory ^_^)
 * - Deterministic DNA rolled from a shareable seed (e.g. "MEME-7K4P9X")
 * - Pre-baked 4-frame run cycle + idle breath + attack thrust + hurt + victory sprites
 *   cached per DNA for crisp zero-allocation 60fps performance
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function hashStringToSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRNG(seedInput) {
  let a = typeof seedInput === 'number' ? (seedInput >>> 0) : hashStringToSeed(String(seedInput));
  if (a === 0) a = 0x9e3779b9;

  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int(min, max) {
      return Math.floor(next() * (max - min + 1)) + min;
    },
    chance(prob) {
      return next() < prob;
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
  };
}

export function makeHeroSeedLabel(prefix = 'MEME') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = `${prefix}-`;
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export const HERO_SKIN_TONES = [
  { main: '#FFE5D4', shade: '#E4B192', hi: '#FFF5EE' },
  { main: '#F6D3B8', shade: '#D19C7A', hi: '#FFE8D6' },
  { main: '#E8B898', shade: '#BC8462', hi: '#F6D1B8' },
  { main: '#FFF0E6', shade: '#E5BDA6', hi: '#FFFFFF' },
  { main: '#D49E7A', shade: '#A36D4C', hi: '#E6B797' },
  { main: '#F2C9A8', shade: '#C99672', hi: '#FFE0C7' },
];

export const HERO_HAIR_COLORS = [
  { id: 'ink',      main: '#1E2436', shade: '#111522', hi: '#4A5B87', label: '午夜墨黑' },
  { id: 'biliPink', main: '#FB7299', shade: '#BE185D', hi: '#FBCFE8', label: '哔哩樱粉' },
  { id: 'cyberSky', main: '#38BDF8', shade: '#0369A1', hi: '#E0F2FE', label: '赛博冰蓝' },
  { id: 'gold',     main: '#F59E0B', shade: '#B45309', hi: '#FEF08A', label: '超赛金发' },
  { id: 'silver',   main: '#CBD5E1', shade: '#64748B', hi: '#FFFFFF', label: '白毛战神' },
  { id: 'violet',   main: '#8B5CF6', shade: '#5B21B6', hi: '#DDD6FE', label: '电光紫藤' },
  { id: 'chestnut', main: '#7C4A32', shade: '#4A2819', hi: '#B87B5A', label: '焦糖栗棕' },
  { id: 'crimson',  main: '#E11D48', shade: '#881337', hi: '#FDA4AF', label: '红温烈焰' },
  { id: 'mint',     main: '#10B981', shade: '#065F46', hi: '#A7F3D0', label: '薄荷初音' },
  { id: 'amber',    main: '#D97706', shade: '#92400E', hi: '#FDE68A', label: '琥珀暖橘' },
];

export const HERO_OUTFIT_PALETTES = [
  { id: 'bili-pink',     main: '#FB7299', shade: '#BE185D', trim: '#F8FAFC', bottom: '#1E293B', shoes: '#0F172A', accent: '#22D3EE', label: '小电视潮酷' },
  { id: 'cyber-cyan',    main: '#0284C7', shade: '#075985', trim: '#67E8F9', bottom: '#1E2438', shoes: '#0F172A', accent: '#FACC15', label: '霓虹电工' },
  { id: 'crimson-coat',  main: '#B91C1C', shade: '#7F1D1D', trim: '#FDE047', bottom: '#1F2937', shoes: '#111827', accent: '#FB7299', label: '红温战甲' },
  { id: 'midnight-plum', main: '#6D28D9', shade: '#4C1D95', trim: '#DDD6FE', bottom: '#181826', shoes: '#0F172A', accent: '#38BDF8', label: '暗夜弹幕' },
  { id: 'olive-tac',     main: '#3F6212', shade: '#27420B', trim: '#BEF264', bottom: '#27272A', shoes: '#18181B', accent: '#F59E0B', label: '战术摸金' },
  { id: 'lab-white',     main: '#E2E8F0', shade: '#94A3B8', trim: '#38BDF8', bottom: '#334155', shoes: '#1E293B', accent: '#FB7299', label: '硬核科研' },
  { id: 'hazard-orange', main: '#EA580C', shade: '#9A3412', trim: '#FEF08A', bottom: '#1E293B', shoes: '#0F172A', accent: '#22D3EE', label: '大运工装' },
  { id: 'emerald-hack',  main: '#059669', shade: '#065F46', trim: '#A7F3D0', bottom: '#111827', shoes: '#090D16', accent: '#FACC15', label: '极客绿客' },
  { id: 'charcoal-pro',  main: '#334155', shade: '#1E293B', trim: '#FACC15', bottom: '#0F172A', shoes: '#020617', accent: '#FB7299', label: '午夜肝帝' },
  { id: 'gold-emperor',  main: '#D97706', shade: '#92400E', trim: '#FEF9C3', bottom: '#1E1B4B', shoes: '#0F172A', accent: '#22D3EE', label: '欧皇金装' },
];

export const HERO_HAIRSTYLES = [
  { id: 'spiky',     label: '刺猬冲天' },
  { id: 'bob',       label: '齐耳波波' },
  { id: 'long',      label: '飘逸长发' },
  { id: 'twintails', label: '双马尾' },
  { id: 'bun',       label: '丸子头' },
  { id: 'mohawk',    label: '赛博莫西干' },
  { id: 'short',     label: '利落短发' },
];

export const HERO_HEADGEARS = [
  { id: 'bili_tv',    label: '小电视天线' },
  { id: 'headphones', label: '霓虹耳机' },
  { id: 'cat_ears',   label: '赛博猫耳' },
  { id: 'shades',     label: '像素墨镜' },
  { id: 'cap',        label: '反戴鸭舌帽' },
  { id: 'halo',       label: '像素光环' },
];

export const HERO_TOPS = [
  { id: 'hoodie',     label: '连帽卫衣' },
  { id: 'trenchcoat', label: '赛博风衣' },
  { id: 'jacket',     label: '机能夹克' },
  { id: 'labcoat',    label: '实验大褂' },
  { id: 'jersey',     label: '复古球衣' },
  { id: 'vest',       label: '摸金马甲' },
];

export const HERO_BACKS = [
  { id: 'scarf',    label: '疾风围巾' },
  { id: 'cape',     label: '像素披风' },
  { id: 'jetpack',  label: '迷你推进器' },
  { id: 'backpack', label: '摸金双肩包' },
  { id: 'wings',    label: '全息像素翼' },
];

export const HERO_EYES = ['sharp', 'starry', 'visor', 'cool', 'huaji'];

const CODENAME_PREFIX = ['全梗', '赛博', '午夜', '硬核', '零帧', '高能', '弹幕', '摸金', '欧皇', '霓虹'];
const CODENAME_SUFFIX = ['懂王', '肝帝', 'UP主', '整活手', '幸存者', '战神', '极客', '冲浪手', '起手侠', '收藏家'];

export function rollHeroDNA(seedLabel = makeHeroSeedLabel('MEME')) {
  const rng = createSeededRNG(seedLabel);
  const skin = rng.pick(HERO_SKIN_TONES);
  const hairStyle = rng.pick(HERO_HAIRSTYLES);
  const hairColor = rng.pick(HERO_HAIR_COLORS);
  const headgear = rng.pick(HERO_HEADGEARS);
  const top = rng.pick(HERO_TOPS);
  const palette = rng.pick(HERO_OUTFIT_PALETTES);
  const back = rng.pick(HERO_BACKS);
  const eyeStyle = rng.pick(HERO_EYES);
  const codename = `${rng.pick(CODENAME_PREFIX)}${rng.pick(CODENAME_SUFFIX)}`;

  return {
    seed: seedLabel,
    codename,
    skin,
    hairId: hairStyle.id,
    hairLabel: hairStyle.label,
    hairColor,
    headgearId: headgear.id,
    headgearLabel: headgear.label,
    topId: top.id,
    topLabel: top.label,
    palette,
    backId: back.id,
    backLabel: back.label,
    eyeStyle,
    summary: `${hairColor.label}${hairStyle.label} · ${headgear.label} · ${back.label}`,
  };
}

export function loadOrCreatePlayerHero(storageKey = 'toy_ep04_hero_seed_v1') {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved && saved.length >= 6) {
      return rollHeroDNA(saved);
    }
    const freshSeed = makeHeroSeedLabel('MEME');
    localStorage.setItem(storageKey, freshSeed);
    return rollHeroDNA(freshSeed);
  } catch {
    return rollHeroDNA(makeHeroSeedLabel('MEME'));
  }
}

export function rerollPlayerHero(storageKey = 'toy_ep04_hero_seed_v1') {
  const freshSeed = makeHeroSeedLabel('MEME');
  try {
    localStorage.setItem(storageKey, freshSeed);
  } catch {
    // ignore storage quota errors
  }
  return rollHeroDNA(freshSeed);
}

// =========================================================================
// TRUE INTEGER-GRID 16-BIT PIXEL-ART RASTERIZER (28x30 with 1px outline)
// =========================================================================
const GRID_W = 28;
const GRID_H = 30;
const _spriteCache = new Map();

function makePixelBuffer() {
  return new Array(GRID_W * GRID_H).fill(null);
}

function setPx(buf, x, y, col) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 1 || ix >= GRID_W - 1 || iy < 1 || iy >= GRID_H - 1) return;
  buf[iy * GRID_W + ix] = col;
}

function fillRectPx(buf, x, y, w, h, col) {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      setPx(buf, x + dx, y + dy, col);
    }
  }
}

/**
 * Bake a crisp 28x30 16-bit pixel-art frame with automatic 1px #0B0F1A silhouette outline.
 * Poses:
 *   0 = idle stand
 *   1 = idle breath (subtle chest/head settle)
 *   2 = run A (left stride forward)
 *   3 = run B (mid passing high)
 *   4 = run C (right stride forward)
 *   5 = run D (mid passing low)
 *   6 = victory jump cheer
 */
function bakeHeroFrame(dna, {
  pose = 0,
  blink = false,
  fever = false,
  boosted = false,
  hurt = false,
  victory = false,
  hitFlash = false,
  recoil = false,
} = {}) {
  const buf = makePixelBuffer();
  const pal = dna.palette;
  const skin = dna.skin;
  const hair = dna.hairColor;

  const isRun = pose >= 2 && pose <= 5;
  const isVictory = victory || pose === 6;
  const bobY = pose === 3 ? -1 : pose === 1 ? 1 : pose === 5 ? 1 : isVictory ? -2 : 0;
  const sway = pose === 2 ? 1 : pose === 4 ? -1 : 0;
  const wind = isRun ? (boosted || fever ? 3 : 2) + Math.max(0, sway) : (pose === 1 ? 1 : 0);

  const ox = 14;         // horizontal center
  const oy = 16 + bobY;  // waist/collar anchor

  // --- 1. DYNAMIC 2-SEGMENT BACK ACCESSORIES ---
  if (dna.backId === 'cape') {
    // Segment 1 (shoulder drape)
    fillRectPx(buf, ox - 7 - Math.min(2, wind), oy + 1, 5 + Math.min(2, wind), 5, pal.shade);
    fillRectPx(buf, ox - 6 - Math.min(2, wind), oy + 2, 4 + Math.min(2, wind), 4, pal.accent);
    // Segment 2 (fluttering lower hem)
    const hemFl = wind + (pose % 2);
    fillRectPx(buf, ox - 8 - hemFl, oy + 5, 4 + hemFl, 4, pal.shade);
    fillRectPx(buf, ox - 7 - hemFl, oy + 6, 3 + hemFl, 2, pal.trim);
  } else if (dna.backId === 'scarf') {
    // Flowing 2-segment scarf tail
    fillRectPx(buf, ox - 8 - wind, oy, 5 + wind, 2, pal.accent);
    fillRectPx(buf, ox - 7 - wind, oy, 3 + Math.max(0, wind - 1), 1, pal.trim);
    const tipY = isRun ? oy + (pose % 2 === 0 ? 1 : 2) : oy + 2;
    fillRectPx(buf, ox - 10 - wind, tipY, 4, 2, pal.accent);
    setPx(buf, ox - 10 - wind, tipY + 1, pal.trim);
    setPx(buf, ox - 9 - wind, tipY, fever ? '#FEF08A' : pal.trim);
  } else if (dna.backId === 'jetpack') {
    fillRectPx(buf, ox - 7, oy + 1, 4, 6, '#334155');
    fillRectPx(buf, ox - 6, oy + 2, 2, 4, '#64748B');
    fillRectPx(buf, ox - 6, oy + 2, 1, 3, pal.accent);
    setPx(buf, ox - 5, oy + 1, '#E2E8F0');
    if (isRun || fever || boosted || isVictory) {
      const fLen = (fever || boosted ? 3 : 2) + (pose % 2);
      fillRectPx(buf, ox - 7, oy + 7, 3, fLen, fever ? '#F59E0B' : '#0284C7');
      fillRectPx(buf, ox - 6, oy + 7, 1, Math.max(1, fLen - 1), fever ? '#FEF08A' : '#E0F2FE');
    }
  } else if (dna.backId === 'backpack') {
    fillRectPx(buf, ox - 7, oy + 1, 4, 7, '#78350F');
    fillRectPx(buf, ox - 6, oy + 2, 2, 2, '#F59E0B');
    fillRectPx(buf, ox - 6, oy + 5, 2, 2, '#92400E');
    setPx(buf, ox - 5, oy + 5, pal.accent);
  } else if (dna.backId === 'wings') {
    const wy = pose === 3 || isVictory ? -2 : pose === 5 ? 1 : 0;
    const wCol = fever ? '#FACC15' : pal.accent;
    fillRectPx(buf, ox - 11, oy - 3 + wy, 5, 2, wCol);
    fillRectPx(buf, ox - 10, oy - 1 + wy, 4, 2, '#FFFFFF');
    fillRectPx(buf, ox - 9, oy + 1 + wy, 4, 2, wCol);
    fillRectPx(buf, ox - 7, oy + 3 + wy, 2, 2, pal.trim);
  }

  // Long hair / twintails back layer with motion sway
  if (dna.hairId === 'long') {
    const hFl = isRun ? 1 + Math.max(0, sway) : 0;
    fillRectPx(buf, ox - 7 - hFl, oy - 6, 4 + hFl, 11, hair.shade);
    fillRectPx(buf, ox - 6 - hFl, oy - 6, 3 + hFl, 10, hair.main);
    fillRectPx(buf, ox - 5 - hFl, oy - 4, 1, 6, hair.hi);
  } else if (dna.hairId === 'twintails') {
    const hFl = isRun ? 2 + Math.max(0, sway) : 0;
    fillRectPx(buf, ox - 8 - hFl, oy - 7, 3 + hFl, 8, hair.main);
    fillRectPx(buf, ox - 7 - hFl, oy - 6, 1, 5, hair.hi);
    setPx(buf, ox - 5, oy - 7, pal.accent); // ribbon tie
    fillRectPx(buf, ox + 5, oy - 7, 3, 7, hair.main);
    setPx(buf, ox + 6, oy - 6, hair.hi);
    setPx(buf, ox + 5, oy - 7, pal.accent);
  }

  // --- 2. LEGS & SNEAKERS (Crisp 4-frame stride + victory tuck) ---
  let lLegX = ox - 3, rLegX = ox + 1;
  let lLegY = oy + 8, rLegY = oy + 8;
  if (pose === 2) { lLegX = ox - 5; lLegY = oy + 7; rLegX = ox + 2; rLegY = oy + 8; }
  else if (pose === 3) { lLegX = ox - 3; lLegY = oy + 8; rLegX = ox + 1; rLegY = oy + 7; }
  else if (pose === 4) { lLegX = ox - 1; lLegY = oy + 8; rLegX = ox - 3; rLegY = oy + 7; }
  else if (pose === 5) { lLegX = ox - 4; lLegY = oy + 7; rLegX = ox + 1; rLegY = oy + 8; }
  else if (isVictory) { lLegX = ox - 4; lLegY = oy + 7; rLegX = ox + 2; rLegY = oy + 7; }

  // Left leg & sneaker
  fillRectPx(buf, lLegX, lLegY, 2, 3, pal.bottom);
  setPx(buf, lLegX + 1, lLegY, pal.shade);
  fillRectPx(buf, lLegX, lLegY + 2, 3, 2, pal.shoes);
  fillRectPx(buf, lLegX, lLegY + 3, 3, 1, pal.trim); // sneaker sole highlight

  // Right leg & sneaker
  fillRectPx(buf, rLegX, rLegY, 2, 3, pal.bottom);
  fillRectPx(buf, rLegX, rLegY + 2, 3, 2, pal.shoes);
  fillRectPx(buf, rLegX, rLegY + 3, 3, 1, pal.trim);

  // --- 3. BACK ARM ---
  if (isVictory) {
    // Raised cheering left arm!
    fillRectPx(buf, ox - 6, oy - 3, 2, 5, pal.shade);
    setPx(buf, ox - 6, oy - 4, skin.main);
    setPx(buf, ox - 5, oy - 4, skin.hi);
  } else {
    const bArmX = pose === 2 ? ox - 5 : pose === 4 ? ox - 7 : ox - 6;
    const bArmY = pose === 4 ? oy + 1 : oy + 2;
    fillRectPx(buf, bArmX, bArmY, 2, 4, pal.shade);
    setPx(buf, bArmX, bArmY + 3, pal.accent);
    setPx(buf, bArmX, bArmY + 4, skin.shade);
  }

  // --- 4. TORSO & DETAILED 16-BIT OUTFIT ---
  fillRectPx(buf, ox - 4, oy + 1, 9, 7, pal.main);
  fillRectPx(buf, ox - 4, oy + 1, 2, 7, pal.shade); // left volume shadow
  fillRectPx(buf, ox + 3, oy + 2, 2, 5, pal.main);
  fillRectPx(buf, ox + 4, oy + 2, 1, 4, pal.trim);  // right rim highlight
  // Belt / waist detail
  fillRectPx(buf, ox - 4, oy + 7, 9, 1, '#0F172A');
  fillRectPx(buf, ox - 1, oy + 7, 3, 1, pal.accent);

  if (dna.topId === 'hoodie') {
    fillRectPx(buf, ox - 3, oy + 1, 7, 1, pal.trim);
    fillRectPx(buf, ox - 2, oy + 4, 5, 2, pal.shade);
    setPx(buf, ox - 1, oy + 2, pal.accent);
    setPx(buf, ox + 2, oy + 2, pal.accent);
  } else if (dna.topId === 'trenchcoat') {
    fillRectPx(buf, ox - 5, oy + 6, 11, 2, pal.main);
    fillRectPx(buf, ox - 5, oy + 6, 2, 2, pal.shade);
    fillRectPx(buf, ox, oy + 1, 1, 7, pal.trim);
    fillRectPx(buf, ox - 4, oy + 4, 9, 1, pal.accent);
  } else if (dna.topId === 'jacket') {
    fillRectPx(buf, ox - 1, oy + 1, 3, 6, '#0F172A');
    setPx(buf, ox, oy + 3, pal.accent);
    setPx(buf, ox, oy + 5, pal.trim);
    fillRectPx(buf, ox - 4, oy + 1, 9, 1, pal.trim);
  } else if (dna.topId === 'labcoat') {
    fillRectPx(buf, ox, oy + 1, 2, 7, pal.accent);
    fillRectPx(buf, ox - 5, oy + 6, 11, 2, pal.main);
    setPx(buf, ox + 2, oy + 3, '#38BDF8');
  } else if (dna.topId === 'jersey') {
    fillRectPx(buf, ox - 4, oy + 3, 9, 2, pal.trim);
    fillRectPx(buf, ox - 1, oy + 3, 3, 2, pal.accent);
  } else {
    fillRectPx(buf, ox - 3, oy + 2, 7, 4, pal.shade);
    setPx(buf, ox - 2, oy + 3, pal.accent);
    setPx(buf, ox + 2, oy + 3, pal.accent);
    setPx(buf, ox, oy + 4, pal.trim);
  }

  // Collar scarf wrap
  if (dna.backId === 'scarf') {
    fillRectPx(buf, ox - 5, oy, 11, 2, pal.accent);
    fillRectPx(buf, ox - 3, oy, 7, 1, pal.trim);
  }

  // --- 5. CHIBI ROUNDED HEAD (Richer 10x9 face with ear, blush & shading) ---
  fillRectPx(buf, ox - 5, oy - 8, 11, 8, skin.main);
  fillRectPx(buf, ox - 4, oy - 9, 9, 1, skin.main);
  fillRectPx(buf, ox - 4, oy, 9, 1, skin.shade);       // chin shadow
  fillRectPx(buf, ox - 5, oy - 7, 2, 7, skin.shade);   // left cheek shade
  fillRectPx(buf, ox + 4, oy - 7, 1, 5, skin.hi);      // right rim highlight
  // Subtle ear pixel on back side
  fillRectPx(buf, ox - 6, oy - 5, 1, 2, skin.shade);
  // Subtle cheek blush
  setPx(buf, ox - 3, oy - 2, '#FDA4AF');
  setPx(buf, ox + 4, oy - 2, '#FDA4AF');

  // --- 5b. EXPRESSIVE ANIMATED EYES & MOUTH ---
  const eyeCol = fever ? '#FACC15' : '#0F172A';
  if (hurt) {
    // >_< wince expression
    setPx(buf, ox - 3, oy - 5, '#0F172A');
    setPx(buf, ox - 2, oy - 4, '#0F172A');
    setPx(buf, ox - 3, oy - 3, '#0F172A');
    setPx(buf, ox + 4, oy - 5, '#0F172A');
    setPx(buf, ox + 3, oy - 4, '#0F172A');
    setPx(buf, ox + 4, oy - 3, '#0F172A');
    // Open shocked mouth + blue sweat drop
    fillRectPx(buf, ox, oy - 2, 2, 1, '#991B1B');
    setPx(buf, ox - 4, oy - 6, '#38BDF8');
  } else if (isVictory) {
    // ^_^ joyful curved eyes + wide smile
    setPx(buf, ox - 3, oy - 4, '#0F172A');
    setPx(buf, ox - 2, oy - 5, '#0F172A');
    setPx(buf, ox - 1, oy - 4, '#0F172A');
    setPx(buf, ox + 2, oy - 4, '#0F172A');
    setPx(buf, ox + 3, oy - 5, '#0F172A');
    setPx(buf, ox + 4, oy - 4, '#0F172A');
    fillRectPx(buf, ox, oy - 2, 2, 1, '#FB7185');
  } else if (blink) {
    fillRectPx(buf, ox - 3, oy - 4, 2, 1, '#0F172A');
    fillRectPx(buf, ox + 2, oy - 4, 2, 1, '#0F172A');
  } else if (dna.eyeStyle === 'visor' || dna.headgearId === 'shades') {
    fillRectPx(buf, ox - 4, oy - 6, 10, 3, '#0F172A');
    fillRectPx(buf, ox - 3, oy - 5, 8, 1, fever ? '#FACC15' : pal.accent);
    fillRectPx(buf, ox + 2, oy - 5, 2, 1, '#FFFFFF');
  } else if (dna.eyeStyle === 'huaji') {
    fillRectPx(buf, ox - 3, oy - 5, 2, 1, eyeCol);
    fillRectPx(buf, ox + 2, oy - 5, 2, 1, eyeCol);
    fillRectPx(buf, ox - 1, oy - 2, 3, 1, '#B45309'); // smug smirk
  } else {
    // Crisp 2x2 eyes with specular glint + fever/attack glow
    fillRectPx(buf, ox - 3, oy - 6, 2, 2, eyeCol);
    fillRectPx(buf, ox + 2, oy - 6, 2, 2, eyeCol);
    setPx(buf, ox - 3, oy - 6, '#FFFFFF');
    setPx(buf, ox + 2, oy - 6, '#FFFFFF');
    if (fever) {
      setPx(buf, ox - 2, oy - 5, '#FEF08A');
      setPx(buf, ox + 3, oy - 5, '#FEF08A');
    } else if (dna.eyeStyle === 'starry') {
      setPx(buf, ox - 2, oy - 5, pal.accent);
      setPx(buf, ox + 3, oy - 5, pal.accent);
    }
    if (recoil || fever) {
      // Determined shout mouth
      setPx(buf, ox, oy - 2, '#991B1B');
    }
  }

  // --- 6. HAIRSTYLE (Sculpted 3-tone tufts + animated ahoge) ---
  fillRectPx(buf, ox - 5, oy - 10, 11, 3, hair.main);
  fillRectPx(buf, ox - 4, oy - 11, 9, 1, hair.main);
  fillRectPx(buf, ox - 3, oy - 10, 7, 1, hair.hi);      // glossy crown highlight
  fillRectPx(buf, ox - 5, oy - 9, 2, 3, hair.shade);    // left shadow mass
  // Little animated ahoge (呆毛)
  const ahogeX = ox + (pose % 2 === 0 ? 0 : -1);
  setPx(buf, ahogeX, oy - 12, hair.main);
  setPx(buf, ahogeX + 1, oy - 12, hair.hi);

  if (dna.hairId === 'spiky') {
    fillRectPx(buf, ox - 6, oy - 12, 2, 3, hair.main);
    fillRectPx(buf, ox - 2, oy - 13, 3, 3, hair.main);
    setPx(buf, ox - 1, oy - 12, hair.hi);
    fillRectPx(buf, ox + 3, oy - 12, 2, 3, hair.main);
    setPx(buf, ox + 4, oy - 12, hair.hi);
  } else if (dna.hairId === 'bob') {
    fillRectPx(buf, ox - 6, oy - 8, 2, 7, hair.main);
    fillRectPx(buf, ox - 6, oy - 7, 1, 5, hair.shade);
    fillRectPx(buf, ox + 5, oy - 8, 2, 6, hair.main);
  } else if (dna.hairId === 'bun') {
    fillRectPx(buf, ox - 2, oy - 13, 5, 2, hair.main);
    fillRectPx(buf, ox - 1, oy - 13, 3, 1, hair.hi);
    fillRectPx(buf, ox - 2, oy - 11, 5, 1, pal.accent);
  } else if (dna.hairId === 'mohawk') {
    fillRectPx(buf, ox - 1, oy - 13, 3, 3, hair.main);
    fillRectPx(buf, ox, oy - 13, 1, 2, hair.hi);
  } else {
    // Sculpted bangs
    fillRectPx(buf, ox - 5, oy - 8, 2, 3, hair.main);
    setPx(buf, ox - 1, oy - 8, hair.main);
    setPx(buf, ox + 1, oy - 8, hair.main);
    fillRectPx(buf, ox + 4, oy - 8, 2, 3, hair.main);
  }

  // --- 7. HEADGEAR / CYBER ACCESSORY ---
  if (dna.headgearId === 'bili_tv') {
    fillRectPx(buf, ox - 4, oy - 13, 1, 2, '#38BDF8');
    fillRectPx(buf, ox + 4, oy - 13, 1, 2, '#FB7299');
    setPx(buf, ox - 5, oy - 13, '#FFFFFF');
    setPx(buf, ox + 5, oy - 13, '#FFFFFF');
  } else if (dna.headgearId === 'headphones') {
    fillRectPx(buf, ox - 6, oy - 8, 2, 4, pal.accent);
    setPx(buf, ox - 6, oy - 7, '#FFFFFF');
    fillRectPx(buf, ox + 5, oy - 8, 2, 4, pal.accent);
    setPx(buf, ox + 6, oy - 7, '#FFFFFF');
    fillRectPx(buf, ox - 5, oy - 11, 11, 1, '#475569');
  } else if (dna.headgearId === 'cat_ears') {
    fillRectPx(buf, ox - 6, oy - 13, 3, 2, '#1E293B');
    fillRectPx(buf, ox + 4, oy - 13, 3, 2, '#1E293B');
    setPx(buf, ox - 5, oy - 12, '#FB7299');
    setPx(buf, ox + 5, oy - 12, '#FB7299');
  } else if (dna.headgearId === 'cap') {
    fillRectPx(buf, ox - 5, oy - 11, 11, 2, pal.accent);
    fillRectPx(buf, ox - 3, oy - 11, 5, 1, pal.trim);
    fillRectPx(buf, ox - 8, oy - 10, 4, 1, pal.shade);
  } else if (dna.headgearId === 'halo') {
    const hy = pose === 3 || pose === 1 ? -14 : -13;
    fillRectPx(buf, ox - 4, oy + hy, 9, 1, '#FACC15');
    fillRectPx(buf, ox - 2, oy + hy, 5, 1, '#FFFFFF');
  }

  // --- 8. FRONT ARM (Attack Thrust + Energy Flare / Victory Cheer / Run Swing) ---
  if (isVictory) {
    // Raised cheering right arm + golden star spark
    fillRectPx(buf, ox + 5, oy - 3, 2, 5, pal.main);
    setPx(buf, ox + 5, oy - 2, pal.accent);
    setPx(buf, ox + 5, oy - 4, skin.main);
    setPx(buf, ox + 6, oy - 4, skin.hi);
    setPx(buf, ox + 8, oy - 6, '#FACC15');
    setPx(buf, ox + 8, oy - 5, '#FFFFFF');
  } else if (recoil) {
    // Forward attack/cast arm thrust + bright energy muzzle spark!
    fillRectPx(buf, ox + 4, oy + 1, 4, 2, pal.main);
    setPx(buf, ox + 6, oy + 1, pal.accent);
    setPx(buf, ox + 8, oy + 1, skin.main);
    // Glowing pixel cast burst at hand
    const burstCol = fever ? '#FACC15' : pal.accent;
    fillRectPx(buf, ox + 9, oy, 2, 3, burstCol);
    setPx(buf, ox + 9, oy + 1, '#FFFFFF');
    setPx(buf, ox + 11, oy + 1, burstCol);
  } else {
    const fArmX = pose === 2 ? ox + 5 : pose === 4 ? ox + 3 : ox + 4;
    const fArmY = pose === 2 ? oy + 1 : oy + 2;
    fillRectPx(buf, fArmX, fArmY, 2, 4, pal.main);
    fillRectPx(buf, fArmX, fArmY + 2, 2, 1, pal.accent);
    setPx(buf, fArmX + 1, fArmY + 3, skin.main);
  }

  // --- 9. AUTOMATIC 1PX DARK PIXEL-ART SILHOUETTE OUTLINE (#0B0F1A) ---
  const c = document.createElement('canvas');
  c.width = GRID_W;
  c.height = GRID_H;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;

  const outlineCol = hitFlash ? '#FFFFFF' : '#0B0F1A';
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const col = buf[y * GRID_W + x];
      if (col) {
        g.fillStyle = hitFlash ? '#FFFFFF' : col;
        g.fillRect(x, y, 1, 1);
      } else {
        const hasNeighbor =
          (x > 0 && buf[y * GRID_W + (x - 1)]) ||
          (x < GRID_W - 1 && buf[y * GRID_W + (x + 1)]) ||
          (y > 0 && buf[(y - 1) * GRID_W + x]) ||
          (y < GRID_H - 1 && buf[(y + 1) * GRID_W + x]);
        if (hasNeighbor) {
          g.fillStyle = outlineCol;
          g.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  return c;
}

function getCachedHeroSprite(dna, opts) {
  const key = `${dna.seed}|${opts.pose}|${opts.blink ? 1 : 0}|${opts.fever ? 1 : 0}|${opts.boosted ? 1 : 0}|${opts.hurt ? 1 : 0}|${opts.victory ? 1 : 0}|${opts.hitFlash ? 1 : 0}|${opts.recoil ? 1 : 0}`;
  let spr = _spriteCache.get(key);
  if (!spr) {
    if (_spriteCache.size > 160) _spriteCache.clear();
    spr = bakeHeroFrame(dna, opts);
    _spriteCache.set(key, spr);
  }
  return spr;
}

/**
 * Draw the crisp integer-grid 16-bit pixel hero directly onto a 2D canvas
 * with dynamic movement lean, breathing, attack thrust, hurt expression, and victory hop.
 */
export function drawProceduralHero(ctx, dna, {
  animTime = 0,
  elapsed = 0,
  speedNorm = 0,
  vx = 0,
  facing = 1,
  hitFlash = false,
  isFever = false,
  isBoosted = false,
  isHurt = false,
  isVictory = false,
  attackRecoil = 0,
  scale = 1,
} = {}) {
  const isMoving = speedNorm > 0.08;
  let pose = 0;
  if (isVictory) {
    pose = 6;
  } else if (isMoving) {
    pose = 2 + (Math.floor(animTime * 4.5) % 4); // 4-frame full stride (2,3,4,5)
  } else {
    pose = Math.floor(elapsed * 1.8) % 2; // idle breath (0,1)
  }
  const blink = !isHurt && !isVictory && (elapsed % 3.6) > 3.45;
  const spr = getCachedHeroSprite(dna, {
    pose,
    blink,
    fever: isFever,
    boosted: isBoosted,
    hurt: isHurt,
    victory: isVictory,
    hitFlash,
    recoil: attackRecoil > 0.22,
  });

  // Maintain crisp visual height (~54px at scale=1) matching prior 24x26*2 footprint
  const pxScale = 1.85 * scale;
  const drawW = Math.round(GRID_W * pxScale);
  const drawH = Math.round(GRID_H * pxScale);

  // Dynamic motion lean + victory bounce
  const leanDir = vx !== 0 ? Math.sign(vx) : facing;
  const tilt = isVictory
    ? Math.sin(elapsed * 12) * 0.08
    : isMoving
      ? clamp(speedNorm, 0, 1) * (isBoosted || isFever ? 0.13 : 0.075) * leanDir
      : 0;
  const hopY = isVictory ? -Math.abs(Math.sin(elapsed * 8.5)) * 11 : 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (hopY !== 0) ctx.translate(0, Math.round(hopY));
  if (tilt !== 0) ctx.rotate(tilt);
  ctx.scale(facing, 1);
  ctx.drawImage(spr, -Math.round(drawW * 0.5), -Math.round(drawH * 0.54), drawW, drawH);
  ctx.restore();
}

/**
 * Render a crisp pixel-art portrait DataURL (nearest-neighbor scaled, zero blur)
 */
export function renderHeroPortraitDataUrl(dna, size = 96) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.48, 6, size * 0.5, size * 0.5, size * 0.55);
  grad.addColorStop(0, `${dna.palette.accent}44`);
  grad.addColorStop(1, '#090D18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle retro pixel grid backdrop
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < size; y += 8) ctx.fillRect(0, y, size, 1);
  for (let x = 0; x < size; x += 8) ctx.fillRect(x, 0, 1, size);

  const spr = getCachedHeroSprite(dna, { pose: 2, blink: false, fever: false, hitFlash: false, recoil: false });
  const scaleInt = Math.max(2, Math.floor((size * 0.88) / GRID_H));
  const dw = GRID_W * scaleInt;
  const dh = GRID_H * scaleInt;
  ctx.drawImage(spr, Math.round((size - dw) * 0.5), Math.round((size - dh) * 0.56), dw, dh);

  return c.toDataURL('image/png');
}
