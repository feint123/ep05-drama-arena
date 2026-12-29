/**
 * PixelVfxAtlas3D — V38 Nano Banana 16-Bit 紧凑锋利像素战斗特效图集（彻底告别巨大实心半圆残影！）
 *
 * 严格对标 Nano Banana《COMBAT VFX DESIGN SHEET》(watermarked_img_15199652400522172477.jpg) 五大紧凑特效原型：
 * 01 | TIGHT CRESCENT SLASH (~1.4x~1.6x 角色身高)：3~5px 极细渐缩月牙锋刃 + 留白空气间隙副流线 + 离散像素火星，零肥厚半圆饼！
 * 02 | DIRECTIONAL THRUST BEAM (~1.6x)：高穿刺细针突刺光束 + 枪口/剑尖微型切入气环 + 速度像素流线！
 * 03 | TWIN-BLADE CROSS SLASH (~1.4x)：双刃交叉锋锐 X 斩裂痕 + 交叉点十字闪光芯 + 迸射像素碎片！
 * 04 | COMPACT PALM QI BURST (~1.3x)：紧凑掌劲内爆核心 + 2px 极细八角像素震波圈 + 径向火星！
 * 05 | VERMILION TALISMAN POP (~1.4x)：精密几何八角符印框 + 朱砂镇魂符文 + 离散余烬像素！
 */

import { makePixelCanvas, canvasToPixelTexture } from './HD2DTextures.8b95352e.js';

const BAYER_2X2 = [
  [0.15, 0.65],
  [0.90, 0.40],
];

function snap2(v) {
  return Math.floor(v / 2) * 2;
}

function plotPx(ctx, x, y, color, sz = 2) {
  ctx.fillStyle = color;
  ctx.fillRect(snap2(x), snap2(y), sz, sz);
}

/**
 * Adds a crisp 2px dark pixel-art rim/shadow around non-transparent pixels so pixel VFX pop sharply against bright floors!
 */
function addCrispPixelOutline(c, outlineHex = '#090D18') {
  const w = c.width;
  const h = c.height;
  const ctx = c.getContext('2d');
  const src = ctx.getImageData(0, 0, w, h).data;
  const rimCoords = [];
  for (let y = 2; y < h - 2; y += 2) {
    for (let x = 2; x < w - 2; x += 2) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] > 20) continue;
      const n1 = ((y - 2) * w + x) * 4;
      const n2 = ((y + 2) * w + x) * 4;
      const n3 = (y * w + (x - 2)) * 4;
      const n4 = (y * w + (x + 2)) * 4;
      if (src[n1 + 3] > 120 || src[n2 + 3] > 120 || src[n3 + 3] > 120 || src[n4 + 3] > 120) {
        rimCoords.push([x, y]);
      }
    }
  }
  ctx.fillStyle = outlineHex;
  for (const [rx, ry] of rimCoords) {
    ctx.fillRect(rx, ry, 2, 2);
  }
}

function drawPixelRingBand(ctx, cx, cy, rInner, rOuter, {
  coreCol = '#FFFFFF',
  midCol = '#CBD5E1',
  darkCol = '#475569',
  ditherEdge = true,
  octagonal = false,
  arcStart = -Math.PI,
  arcEnd = Math.PI,
  jaggedAmp = 0,
  seed = 1,
} = {}) {
  const maxR = Math.ceil(rOuter + jaggedAmp + 4);
  for (let y = cy - maxR; y <= cy + maxR; y += 2) {
    for (let x = cx - maxR; x <= cx + maxR; x += 2) {
      const dx = x + 1 - cx;
      const dy = y + 1 - cy;
      const ang = Math.atan2(dy, dx);
      if (ang < arcStart || ang > arcEnd) continue;

      const dist = octagonal
        ? Math.max(Math.abs(dx), Math.abs(dy), (Math.abs(dx) + Math.abs(dy)) * 0.707)
        : Math.sqrt(dx * dx + dy * dy);

      const jag = jaggedAmp > 0
        ? Math.sin(ang * 11.0 + seed * 2.1) * jaggedAmp * 0.6 + Math.cos(ang * 19.0 - seed) * jaggedAmp * 0.4
        : 0;
      const effOuter = rOuter + jag;
      if (dist < rInner || dist > effOuter) continue;

      const u = (dist - rInner) / Math.max(1, effOuter - rInner);
      if (ditherEdge && (u > 0.84 || u < 0.12)) {
        const bx = (Math.abs(x >> 1)) & 1;
        const by = (Math.abs(y >> 1)) & 1;
        if (BAYER_2X2[by][bx] > 0.55) continue;
      }

      ctx.fillStyle = (u > 0.36 && u < 0.78) ? coreCol : (u < 0.22 ? darkCol : midCol);
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

let _atlasCache = null;

export function getPixelVfxFrames() {
  if (_atlasCache) return _atlasCache;

  const frames = {};

  // 01 | TIGHT CRESCENT SLASH (4 frames: razor-thin 3~5px tapered crescent edge + air-gap trailing filament + sparks — ZERO fat semicircle!)
  frames.slash_arc = [0, 1, 2, 3].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    const cx = 24;
    const cy = 32;
    const span = [0.88, 1.12, 1.06, 0.82][f];
    const peakOuter = [26, 28, 29, 29][f];
    const peakThick = [4.6, 5.2, 4.0, 2.6][f];

    for (let y = 4; y < 60; y += 2) {
      for (let x = 4; x < 60; x += 2) {
        const dx = x + 1 - cx;
        const dy = y + 1 - cy;
        const ang = Math.atan2(dy, dx);
        // Asymmetric katana sweep bias: sharp leading tip at +span, trailing tail dissolves early via Bayer dither
        const normAng = Math.abs(ang) / span;
        if (normAng > 1.0) continue;

        const taper = Math.max(0, 1 - Math.pow(normAng, 1.75));
        const curOut = peakOuter - (1 - taper) * 2.2;
        const curIn = curOut - Math.max(1.6, peakThick * taper);
        const d = Math.sqrt(dx * dx + dy * dy);

        const bx = (x >> 1) & 1;
        const by = (y >> 1) & 1;

        // Primary razor blade edge
        if (d >= curIn && d <= curOut) {
          if (f >= 2 && ang < -0.15 && BAYER_2X2[by][bx] > 0.48) continue;
          if (f === 3 && BAYER_2X2[by][bx] > 0.42) continue;
          const u = (d - curIn) / Math.max(1, curOut - curIn);
          ctx.fillStyle = u > 0.46 ? '#FFFFFF' : (u > 0.18 ? '#E2E8F0' : '#94A3B8');
          ctx.fillRect(x, y, 2, 2);
          continue;
        }

        // Detached secondary inner speed-wind filament (separated by transparent air gap so it NEVER looks like a solid disk!)
        if (f <= 2 && normAng < 0.72) {
          const trailR = curIn - 4.2;
          if (Math.abs(d - trailR) <= 1.15 && ((x + y + f * 2) % 4 === 0)) {
            ctx.fillStyle = '#CBD5E1';
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
    }

    // Crisp leading blade glint + detached pixel sparks
    const leadA = span * (f === 0 ? 0.55 : 0.75);
    plotPx(ctx, cx + Math.cos(leadA) * peakOuter, cy + Math.sin(leadA) * peakOuter, '#FFFFFF', 2);
    for (let s = 0; s < 5; s++) {
      const sa = -span * 0.65 + (s / 4) * span * 1.35;
      const sr = peakOuter + 2 + f * 1.5 + (s % 2) * 2;
      plotPx(ctx, cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr, s % 2 === 0 ? '#FFFFFF' : '#CBD5E1', 2);
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 01b | HEAVY_CLEAVE (4 frames: crisp double-ribbed jagged greatsword/halberd blade wave — thin & fierce, NOT a thick slab!)
  frames.heavy_cleave = [0, 1, 2, 3].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    drawPixelRingBand(ctx, 23, 32, 21 + f, 27 + Math.min(2, f), {
      coreCol: '#FFFFFF',
      midCol: '#E2E8F0',
      darkCol: '#64748B',
      ditherEdge: f >= 2,
      octagonal: false,
      arcStart: -1.18,
      arcEnd: 1.18,
      jaggedAmp: 2.2,
      seed: f + 3,
    });
    if (f <= 2) {
      drawPixelRingBand(ctx, 23, 32, 15 + f, 17 + f, {
        coreCol: '#CBD5E1',
        midCol: '#94A3B8',
        darkCol: '#475569',
        ditherEdge: true,
        octagonal: false,
        arcStart: -0.82,
        arcEnd: 0.82,
        jaggedAmp: 0,
      });
    }
    for (let k = 0; k < 6; k++) {
      const ka = -1.0 + (k / 5) * 2.0;
      const kr = 28 + f * 1.5 + (k % 2) * 2;
      plotPx(ctx, 23 + Math.cos(ka) * kr, 32 + Math.sin(ka) * kr, '#FFFFFF', 2);
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 02 | DIRECTIONAL THRUST BEAM (3 frames: razor-sharp needle spear/sword/beam thrust aligned +X + micro entry shock ring!)
  frames.thrust_beam = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 32);
    const tipX = [54, 60, 56][f];
    const baseThick = [3, 4, 2][f];
    // Micro vertical entry shock-ellipse at x = 14..18
    const ringX = 14 + f * 2;
    for (let ry = 6; ry <= 24; ry += 2) {
      const dy = Math.abs(ry - 15);
      if (dy >= 4 && dy <= 9) {
        plotPx(ctx, ringX - (dy < 7 ? 0 : 2), ry, dy < 7 ? '#FFFFFF' : '#CBD5E1', 2);
      }
    }
    // Tapered high-velocity needle lance along y = 16
    for (let x = 8 + f * 4; x < tipX; x += 2) {
      const u = (x - 8) / Math.max(1, tipX - 8);
      const halfH = Math.max(1, Math.round(baseThick * (1 - Math.pow(u, 1.5))));
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(x, snap2(16 - halfH), 2, halfH * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, 15, 2, 2);
    }
    // Detached parallel speed pixel streaks
    if (f <= 1) {
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(20 + f * 4, 9, 12, 2);
      ctx.fillRect(24 + f * 4, 21, 14, 2);
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 03 | TWIN-BLADE CROSS SLASH (3 frames: sharp intersecting X-arcs + bright cross flash + pixel shards!)
  frames.twin_cross_slash = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    const span = [22, 25, 21][f];
    for (let i = -span; i <= span; i += 2) {
      const u = Math.abs(i) / span;
      if (f === 2 && u > 0.78 && (Math.abs(i) % 4 === 0)) continue;
      const curve = Math.round((1 - u * u) * 3) * 2;
      const sz = (u < 0.35 && f <= 1) ? 4 : 2;
      const col = u < 0.55 ? '#FFFFFF' : '#CBD5E1';
      plotPx(ctx, 32 + i, 32 + i * 0.75 - curve * 0.5, col, sz);
      plotPx(ctx, 32 + i, 32 - i * 0.75 + curve * 0.5, col, sz);
    }
    if (f <= 1) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(28, 30, 8, 4);
      ctx.fillRect(30, 28, 4, 8);
    }
    for (let k = 0; k < 6; k++) {
      const a = 0.4 + k * 1.04 + f * 0.2;
      const r = 14 + f * 5 + (k % 2) * 4;
      plotPx(ctx, 32 + Math.cos(a) * r, 32 + Math.sin(a) * r, '#FFFFFF', 2);
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 04a | SHOCKWAVE_RING (4 frames: razor-thin 3px octagonal stepped pixel dust/qi ring — crisp & airy!)
  frames.shockwave_ring = [0, 1, 2, 3].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    const rOut = [15, 21, 25, 28][f];
    const rIn = [11, 17, 22, 25][f];
    drawPixelRingBand(ctx, 32, 32, rIn, rOut, {
      coreCol: '#FFFFFF',
      midCol: '#CBD5E1',
      darkCol: '#64748B',
      ditherEdge: f >= 2,
      octagonal: true,
      jaggedAmp: f === 1 ? 1.4 : 0.8,
      seed: f,
    });
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 4. HIT_SPARK (4 frames: arcade cross + diagonal pixel burst with dark contrast outline!)
  frames.hit_spark = [0, 1, 2, 3].map((f) => {
    const { c, ctx } = makePixelCanvas(48, 48);
    const cx = 24;
    const cy = 24;
    const len = [13, 17, 13, 9][f];
    const thick = [3, 3, 2, 2][f];
    if (f <= 1) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - thick, cy - thick, thick * 2, thick * 2);
    }
    const angles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5, 0.78, 2.35, -0.78, -2.35];
    angles.forEach((a, idx) => {
      const armLen = idx < 4 ? len : Math.round(len * 0.68);
      const startR = f * 3;
      for (let r = startR; r < armLen; r += 2) {
        plotPx(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, r < armLen * 0.55 ? '#FFFFFF' : '#CBD5E1', 2);
      }
    });
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 5. EXPLOSION_FIREBALL (5 frames: full-color Metal Slug 16-bit pixel fireball -> crimson rim -> charcoal dithered smoke!)
  frames.explosion_fireball = [0, 1, 2, 3, 4].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    const blobs = [
      { ox: 0, oy: 0, r: [14, 19, 22, 19, 15][f] },
      { ox: -8, oy: 5, r: [9, 13, 15, 14, 11][f] },
      { ox: 9, oy: 4, r: [9, 13, 14, 13, 10][f] },
      { ox: -5, oy: -8, r: [8, 12, 14, 13, 10][f] },
      { ox: 6, oy: -7, r: [7, 11, 13, 12, 9][f] },
    ];
    for (let y = 4; y < 60; y += 2) {
      for (let x = 4; x < 60; x += 2) {
        let maxHeat = 0;
        for (const b of blobs) {
          const d = Math.hypot(x + 1 - (32 + b.ox), y + 1 - (32 + b.oy));
          if (d <= b.r) {
            const h = 1 - d / b.r;
            if (h > maxHeat) maxHeat = h;
          }
        }
        if (maxHeat <= 0.05) continue;
        if (f >= 3 && maxHeat > (f === 3 ? 0.66 : 0.48)) continue;

        const bx = (x >> 1) & 1;
        const by = (y >> 1) & 1;
        const dither = BAYER_2X2[by][bx];
        if (maxHeat < 0.22 && dither > 0.5) continue;
        if (f === 4 && dither > 0.55) continue;

        const adj = maxHeat + (dither - 0.5) * 0.14 - f * 0.11;
        if (adj > 0.64) ctx.fillStyle = '#FFFBEB';
        else if (adj > 0.46) ctx.fillStyle = '#FACC15';
        else if (adj > 0.30) ctx.fillStyle = '#F97316';
        else if (adj > 0.16) ctx.fillStyle = '#B91C1C';
        else ctx.fillStyle = '#1E293B';
        ctx.fillRect(x, y, 2, 2);
      }
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 04b | PALM_SEAL / COMPACT PALM QI BURST (3 frames: crisp qi core + thin octagonal shock ring + radial sparks!)
  frames.palm_seal = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(48, 48);
    drawPixelRingBand(ctx, 24, 24, 14 + f * 2, 17 + f * 2, {
      coreCol: '#FFFFFF',
      midCol: '#CBD5E1',
      darkCol: '#64748B',
      octagonal: true,
      ditherEdge: f === 2,
    });
    if (f <= 1) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(20, 22, 8, 6);
      const fingers = [[18, 16, 2, 5], [21, 14, 2, 7], [24, 13, 2, 8], [27, 15, 2, 6], [30, 18, 2, 4]];
      for (const [fx, fy, fw, fh] of fingers) ctx.fillRect(fx, fy, fw, fh);
    }
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2 + f * 0.35;
      const r = 18 + f * 2;
      plotPx(ctx, 24 + Math.cos(a) * r, 24 + Math.sin(a) * r, '#FFFFFF', 2);
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 05 | VERMILION TALISMAN POP / RED_CROSS (3 frames: crisp geometric octagonal exorcism seal + sharp inner cross + ember pixels!)
  frames.red_cross = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(48, 48);
    drawPixelRingBand(ctx, 24, 24, 15 + f, 18 + f, {
      coreCol: '#FFFFFF',
      midCol: '#E2E8F0',
      darkCol: '#64748B',
      octagonal: true,
      ditherEdge: f === 2,
    });
    const span = 12 - f * 2;
    for (let i = -span; i <= span; i += 2) {
      plotPx(ctx, 24 + i, 24 + i, '#FFFFFF', 2);
      plotPx(ctx, 24 + i, 24 - i, '#FFFFFF', 2);
    }
    for (let e = 0; e < 4; e++) {
      const a = Math.PI * 0.25 + e * Math.PI * 0.5;
      const er = 19 + f * 2;
      plotPx(ctx, 24 + Math.cos(a) * er, 24 + Math.sin(a) * er, '#FFFFFF', 2);
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 8. SWORD_RUNE (3 frames: Xianxia Delicate Pixel Star-Compass Sword Rune)
  frames.sword_rune = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    drawPixelRingBand(ctx, 32, 32, 22, 25, {
      coreCol: '#FFFFFF',
      midCol: '#CBD5E1',
      darkCol: '#64748B',
      octagonal: true,
      ditherEdge: f === 2,
    });
    for (let i = -16; i <= 16; i += 2) {
      plotPx(ctx, 32 + i, 32, '#FFFFFF', 2);
      plotPx(ctx, 32, 32 + i, '#FFFFFF', 2);
      if (Math.abs(i) < 11 && (Math.abs(i) % 4 === 0)) {
        plotPx(ctx, 32 + i, 32 + i, '#CBD5E1', 2);
        plotPx(ctx, 32 + i, 32 - i, '#CBD5E1', 2);
      }
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 9. LIGHTNING_BOLT (3 frames: Stepped 90/45-deg pixel-art vertical thunder bolt 32x96)
  frames.lightning_bolt = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(32, 96);
    let curX = 16;
    for (let y = 2; y < 94; y += 2) {
      if (y % 8 === 0) {
        curX = Math.max(8, Math.min(22, curX + (((y * 7 + f * 13) % 5) - 2) * 3));
      }
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(snap2(curX - 3), y, 6, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(snap2(curX - 1), y, 2, 2);
      if (y === 28 + f * 8 || y === 58 - f * 6) {
        const dir = (y + f) % 4 === 0 ? 1 : -1;
        for (let b = 1; b <= 5; b++) {
          plotPx(ctx, curX + dir * b * 2, y + b * 2, b <= 3 ? '#FFFFFF' : '#94A3B8', 2);
        }
      }
    }
    addCrispPixelOutline(c, '#0F172A');
    return canvasToPixelTexture(c);
  });

  // 10. FLAME_CONE (3 frames: Compact Directional Muzzle / Chainsaw Spark Jet aligned +X)
  frames.flame_cone = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 36);
    for (let y = 4; y < 32; y += 2) {
      for (let x = 6; x < 56; x += 2) {
        const u = (x - 6) / 50;
        const halfH = 2 + u * 11;
        const dy = Math.abs(y + 1 - 18);
        if (dy > halfH) continue;
        const bx = (x >> 1) & 1;
        const by = (y >> 1) & 1;
        const edgeRatio = dy / halfH;
        if ((u > 0.52 || edgeRatio > 0.56) && BAYER_2X2[by][bx] > (0.72 - f * 0.16)) continue;
        ctx.fillStyle = (u < 0.36 && edgeRatio < 0.38) ? '#FFFFFF' : (u < 0.68 ? '#D4D4D8' : '#64748B');
        ctx.fillRect(x, y, 2, 2);
      }
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 11. PIXEL_RETICLE (2 frames: Crisp Stepped Pixel Danger Target Reticle)
  frames.pixel_reticle = [0, 1].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    drawPixelRingBand(ctx, 32, 32, 24, 27, {
      coreCol: f === 0 ? '#FFFFFF' : '#E2E8F0',
      midCol: '#94A3B8',
      darkCol: '#475569',
      octagonal: true,
      ditherEdge: false,
    });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(30, 6, 4, 8);
    ctx.fillRect(30, 50, 4, 8);
    ctx.fillRect(6, 30, 8, 4);
    ctx.fillRect(50, 30, 8, 4);
    ctx.fillRect(30, 30, 4, 4);
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 12. PROJECTILE PIXEL SPRITES
  frames.proj_flying_sword = [(() => {
    const { c, ctx } = makePixelCanvas(48, 24);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(4, 10, 8, 4);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(12, 6, 4, 12);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(16, 9, 24, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(16, 11, 26, 2);
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  })()];

  frames.proj_talisman = [(() => {
    const { c, ctx } = makePixelCanvas(32, 24);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(4, 4, 24, 16);
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, 22, 14);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(9, 8, 14, 2);
    ctx.fillRect(15, 7, 2, 10);
    ctx.fillRect(11, 13, 10, 2);
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  })()];

  frames.proj_black_card = [(() => {
    const { c, ctx } = makePixelCanvas(32, 24);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(4, 4, 24, 16);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, 22, 14);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(8, 9, 5, 4);
    ctx.fillRect(16, 14, 8, 2);
    return canvasToPixelTexture(c);
  })()];

  _atlasCache = frames;
  return frames;
}

export function markPixelVfxTexturesNeedsUpdate() {
  if (!_atlasCache) return;
  for (const seq of Object.values(_atlasCache)) {
    if (Array.isArray(seq)) {
      for (const tex of seq) {
        if (tex?.isTexture) tex.needsUpdate = true;
      }
    }
  }
}
