/**
 * PixelVfxAtlas3D — V31.2 高对比度手绘街机级 16px/m 逐帧像素艺术 3D 战斗与爆炸图集
 *
 * 视觉铁律：
 * 1. 严禁无轮廓纯白叠加（Additive Washout）导致亮色地面上糊成一片白光！
 * 2. 每一帧特效均采用纯正 16-bit 像素美术的【深色像素外轮廓 / 暗部锚定 + 饱和主色阶梯 + 2x2 Bayer 棋盘像素抖动 + 亮白高光像素芯】四阶结构，
 *    配合 NearestFilter + NormalBlending Alpha Cutout 渲染，无论在亮色石板还是暗夜街区，每一颗像素锯齿与棋盘抖动都清晰锐利！
 */

import { makePixelCanvas, canvasToPixelTexture } from './HD2DTextures.d1173898.js';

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
  midCol = '#CCCCCC',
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
      if (ditherEdge && (u > 0.80 || u < 0.14)) {
        const bx = (Math.abs(x >> 1)) & 1;
        const by = (Math.abs(y >> 1)) & 1;
        if (BAYER_2X2[by][bx] > 0.55) continue;
      }

      ctx.fillStyle = (u > 0.42 && u < 0.72) ? coreCol : (u < 0.24 ? darkCol : midCol);
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

let _atlasCache = null;

export function getPixelVfxFrames() {
  if (_atlasCache) return _atlasCache;

  const frames = {};

  // 1. SLASH_ARC (4 frames: crisp dark-rimmed pixel crescent smear + Bayer trailing teeth + pixel sparks)
  frames.slash_arc = [0, 1, 2, 3].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    const span = [0.95, 1.32, 1.42, 1.25][f];
    const rIn = [15, 14, 18, 21][f];
    const rOut = [27, 29, 28, 27][f];
    for (let y = 4; y < 60; y += 2) {
      for (let x = 4; x < 60; x += 2) {
        const dx = x + 1 - 22;
        const dy = y + 1 - 32;
        const ang = Math.atan2(dy, dx);
        if (Math.abs(ang) > span) continue;
        const taper = 1 - Math.pow(Math.abs(ang) / span, 1.6);
        const curIn = rIn + (1 - taper) * 5;
        const curOut = rOut + taper * 4 + (((x + y + f * 4) % 6 === 0) ? 3 : 0);
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < curIn || d > curOut) continue;

        const bx = (x >> 1) & 1;
        const by = (y >> 1) & 1;
        if (f >= 2 && ang < -0.1 && BAYER_2X2[by][bx] > 0.5) continue;
        if (f === 3 && BAYER_2X2[by][bx] > 0.45) continue;

        const norm = (d - curIn) / Math.max(1, curOut - curIn);
        ctx.fillStyle = norm > 0.62 ? '#FFFFFF' : (norm > 0.26 ? '#D4D4D8' : '#64748B');
        ctx.fillRect(x, y, 2, 2);
      }
    }
    for (let s = 0; s < 6; s++) {
      const sa = -span * 0.8 + (s / 5) * span * 1.6;
      const sr = rOut + 3 + f * 2 + (s % 2) * 2;
      plotPx(ctx, 22 + Math.cos(sa) * sr, 32 + Math.sin(sa) * sr, '#FFFFFF', 2);
    }
    addCrispPixelOutline(c, '#0F172A');
    return canvasToPixelTexture(c);
  });

  // 2. HEAVY_CLEAVE (4 frames: broad jagged pixel greatsword/halberd shock-arc)
  frames.heavy_cleave = [0, 1, 2, 3].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    drawPixelRingBand(ctx, 20, 32, 11 + f * 2, 27 + f, {
      coreCol: '#FFFFFF',
      midCol: '#D4D4D8',
      darkCol: '#64748B',
      ditherEdge: f >= 2,
      octagonal: true,
      arcStart: -1.42,
      arcEnd: 1.42,
      jaggedAmp: 4.0,
      seed: f + 3,
    });
    for (let k = 0; k < 7; k++) {
      const ka = -1.15 + (k / 6) * 2.3;
      const kr = 26 + f * 2 + (k % 2) * 2;
      plotPx(ctx, 20 + Math.cos(ka) * kr, 32 + Math.sin(ka) * kr, '#FFFFFF', 2);
    }
    addCrispPixelOutline(c, '#0F172A');
    return canvasToPixelTexture(c);
  });

  // 3. SHOCKWAVE_RING (4 frames: octagonal stepped pixel shockwave with crisp dark pixel rim!)
  frames.shockwave_ring = [0, 1, 2, 3].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    const rOut = [16, 22, 26, 29][f];
    const rIn = [8, 14, 19, 24][f];
    drawPixelRingBand(ctx, 32, 32, rIn, rOut, {
      coreCol: '#FFFFFF',
      midCol: '#CBD5E1',
      darkCol: '#64748B',
      ditherEdge: true,
      octagonal: true,
      jaggedAmp: f === 1 ? 2.2 : 1.2,
      seed: f,
    });
    addCrispPixelOutline(c, '#0F172A');
    return canvasToPixelTexture(c);
  });

  // 4. HIT_SPARK (4 frames: arcade cross + diagonal pixel burst with dark contrast outline!)
  frames.hit_spark = [0, 1, 2, 3].map((f) => {
    const { c, ctx } = makePixelCanvas(48, 48);
    const cx = 24;
    const cy = 24;
    const len = [16, 20, 15, 10][f];
    const thick = [4, 4, 2, 2][f];
    if (f <= 1) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - thick, cy - thick, thick * 2, thick * 2);
    }
    const angles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5, 0.78, 2.35, -0.78, -2.35];
    angles.forEach((a, idx) => {
      const armLen = idx < 4 ? len : Math.round(len * 0.72);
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
      { ox: 0, oy: 0, r: [15, 21, 24, 21, 17][f] },
      { ox: -9, oy: 5, r: [10, 14, 17, 16, 13][f] },
      { ox: 10, oy: 4, r: [10, 14, 16, 15, 12][f] },
      { ox: -5, oy: -9, r: [9, 13, 16, 15, 12][f] },
      { ox: 6, oy: -8, r: [8, 12, 15, 14, 11][f] },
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

        // Built-in rich 5-band arcade pixel palette: white-hot -> gold -> orange -> crimson -> dark smoke!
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

  // 6. PALM_SEAL (3 frames: 16-bit Dragon Palm Seal with dark rim)
  frames.palm_seal = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(48, 48);
    drawPixelRingBand(ctx, 24, 24, 15 + f, 19 + f, {
      coreCol: '#FFFFFF',
      midCol: '#CBD5E1',
      darkCol: '#64748B',
      octagonal: true,
      ditherEdge: f === 2,
    });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(18, 22, 12, 10);
    const fingers = [[16, 13, 2, 8], [20, 10, 2, 11], [24, 9, 2, 12], [28, 11, 2, 10], [31, 16, 2, 7]];
    for (const [fx, fy, fw, fh] of fingers) ctx.fillRect(fx, fy, fw, fh);
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 7. RED_CROSS (3 frames: 404 Exorcism X-Slash)
  frames.red_cross = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(48, 48);
    const span = 16 - f * 2;
    for (let i = -span; i <= span; i += 2) {
      plotPx(ctx, 24 + i, 24 + i, '#FFFFFF', 4);
      plotPx(ctx, 24 + i, 24 - i, '#FFFFFF', 4);
    }
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.strokeRect(6 + f * 2, 6 + f * 2, 36 - f * 4, 36 - f * 4);
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 8. SWORD_RUNE (3 frames: Xianxia Pixel Star-Compass Sword Rune)
  frames.sword_rune = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    drawPixelRingBand(ctx, 32, 32, 21, 26, {
      coreCol: '#FFFFFF',
      midCol: '#CBD5E1',
      darkCol: '#64748B',
      octagonal: true,
      ditherEdge: f === 2,
    });
    for (let i = -18; i <= 18; i += 2) {
      plotPx(ctx, 32 + i, 32, '#FFFFFF', 2);
      plotPx(ctx, 32, 32 + i, '#FFFFFF', 2);
      if (Math.abs(i) < 13) {
        plotPx(ctx, 32 + i, 32 + i, '#CBD5E1', 2);
        plotPx(ctx, 32 + i, 32 - i, '#CBD5E1', 2);
      }
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 9. LIGHTNING_BOLT (3 frames: Stepped 90/45-deg pixel-art vertical thunder bolt 32x96 — crisp jagged zig-zag, NOT a fat white bar!)
  frames.lightning_bolt = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(32, 96);
    let curX = 16;
    for (let y = 2; y < 94; y += 2) {
      if (y % 8 === 0) {
        curX = Math.max(8, Math.min(22, curX + (((y * 7 + f * 13) % 5) - 2) * 3));
      }
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(snap2(curX - 4), y, 8, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(snap2(curX - 2), y, 4, 2);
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

  // 10. FLAME_CONE (3 frames: Dithered Pixel Muzzle Blast / Chainsaw Spark Cone aligned +X)
  frames.flame_cone = [0, 1, 2].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 48);
    for (let y = 4; y < 44; y += 2) {
      for (let x = 6; x < 58; x += 2) {
        const u = (x - 6) / 52;
        const halfH = 3 + u * 17;
        const dy = Math.abs(y + 1 - 24);
        if (dy > halfH) continue;
        const bx = (x >> 1) & 1;
        const by = (y >> 1) & 1;
        const edgeRatio = dy / halfH;
        if ((u > 0.58 || edgeRatio > 0.62) && BAYER_2X2[by][bx] > (0.76 - f * 0.16)) continue;
        ctx.fillStyle = (u < 0.38 && edgeRatio < 0.42) ? '#FFFFFF' : (u < 0.7 ? '#D4D4D8' : '#64748B');
        ctx.fillRect(x, y, 2, 2);
      }
    }
    addCrispPixelOutline(c, '#090D18');
    return canvasToPixelTexture(c);
  });

  // 11. PIXEL_RETICLE (2 frames: Crisp Stepped Pixel Danger Target Reticle)
  frames.pixel_reticle = [0, 1].map((f) => {
    const { c, ctx } = makePixelCanvas(64, 64);
    drawPixelRingBand(ctx, 32, 32, 23, 27, {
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
    ctx.fillRect(16, 8, 24, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(16, 10, 26, 4);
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
