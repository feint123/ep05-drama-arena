/**
 * natureAndVfxTextures — 自然植被（草丛/树冠/灌木/瀑布）与体积光雾/烟雾/星阵 VFX 像素贴图
 */
import { makePixelCanvas, canvasToPixelTexture, rawBytesToPixelTexture, cachedTex } from './pixelTexCore.843f3f56.js';

/** 16px/m 立体灌木树叶簇像素贴图（带小花点缀） */
export function createBushFoliageTexture(base = '#15803D', hi = '#4ADE80', dark = '#14532D', flower = '#FB7185') {
  return cachedTex(`bush_${base}_${flower}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 4) {
      for (let x = 0; x < 32; x += 4) {
        const h = (x * 7 + y * 13) % 7;
        if (h === 0) {
          ctx.fillStyle = dark;
          ctx.fillRect(x, y, 4, 4);
        } else if (h <= 2) {
          ctx.fillStyle = hi;
          ctx.fillRect(x, y, 3, 3);
        }
      }
    }
    if (flower) {
      for (const [fx, fy] of [[6, 8], [20, 6], [14, 20], [26, 24]]) {
        ctx.fillStyle = flower;
        ctx.fillRect(fx, fy, 3, 3);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(fx + 1, fy + 1, 1, 1);
      }
    }
    return canvasToPixelTexture(c);
  });
}


/** Generates lush 8-blade upright pixel grass tuft texture (with crisp cut-stubble base & dew tips) for interactive cuttable 3D grass. */
export function createGrassTuftTexture(palette = ['#1B4D24', '#2F7835', '#4BA851', '#9AE6B4']) {
  return cachedTex(`grass_v32_${palette.join('_')}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    const blades = [
      { x: 1, w: 3, h: 16, lean: -2, col: palette[0] },
      { x: 5, w: 3, h: 22, lean: -2, col: palette[1] },
      { x: 9, w: 4, h: 27, lean: -1, col: palette[2] },
      { x: 13, w: 4, h: 30, lean: 0, col: palette[2] },
      { x: 17, w: 4, h: 25, lean: 1, col: palette[1] },
      { x: 21, w: 3, h: 28, lean: 1, col: palette[2] },
      { x: 25, w: 3, h: 21, lean: 2, col: palette[1] },
      { x: 28, w: 3, h: 15, lean: 2, col: palette[0] },
    ];
    for (const b of blades) {
      const rootH = Math.max(6, Math.floor(b.h * 0.36));
      const midH = Math.floor(b.h * 0.44);
      // Root stalk (remains crisp pixel stubble when mowed to 0.21x height!)
      ctx.fillStyle = palette[0];
      ctx.fillRect(b.x, 32 - rootH, b.w, rootH);
      ctx.fillStyle = palette[1];
      ctx.fillRect(b.x + 1, 32 - rootH, Math.max(1, b.w - 1), Math.max(2, rootH - 2));
      // Mid blade
      ctx.fillStyle = b.col;
      ctx.fillRect(b.x + Math.sign(b.lean), 32 - rootH - midH, b.w, midH + 2);
      // Sunlit tip
      ctx.fillStyle = palette[3] || '#9AE6B4';
      ctx.fillRect(b.x + b.lean, 32 - b.h, Math.max(2, b.w - 1), 5);
    }
    return canvasToPixelTexture(c);
  });
}


let _waterfallBytes = null;
/** Generates animated cascading pixel waterfall texture for Xianxia floating mountains (shares cached CPU byte buffer). */
export function createWaterfallTexture() {
  if (!_waterfallBytes) {
    const { c, ctx } = makePixelCanvas(16, 64);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(0, 0, 16, 64);
    ctx.fillStyle = '#BAE6FD';
    ctx.fillRect(2, 0, 12, 64);
    for (let y = 0; y < 64; y += 8) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(3 + ((y / 8) % 2) * 4, y, 4, 4);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(10 - ((y / 8) % 2) * 4, y + 4, 3, 4);
    }
    const baseTex = canvasToPixelTexture(c, { repeatX: 1, repeatY: 3 });
    _waterfallBytes = baseTex.image.data;
  }
  return rawBytesToPixelTexture(_waterfallBytes, 16, 64, { repeatX: 1, repeatY: 3 });
}

/** Generates lush layered pixel tree canopy billboard texture. */
export function createTreeCanopyTexture(colors = ['#14532D', '#15803D', '#22C55E', '#86EFAC']) {
  return cachedTex(`canopy_${colors.join('_')}`, () => {
    const { c, ctx } = makePixelCanvas(48, 48);
    const puffs = [
      { x: 24, y: 20, r: 16, col: colors[0] },
      { x: 14, y: 26, r: 12, col: colors[0] },
      { x: 34, y: 26, r: 12, col: colors[0] },
      { x: 24, y: 18, r: 14, col: colors[1] },
      { x: 15, y: 23, r: 10, col: colors[1] },
      { x: 33, y: 23, r: 10, col: colors[1] },
      { x: 22, y: 14, r: 10, col: colors[2] },
      { x: 30, y: 18, r: 8, col: colors[2] },
      { x: 20, y: 11, r: 5, col: colors[3] },
    ];
    for (const p of puffs) {
      ctx.fillStyle = p.col;
      for (let dy = -p.r; dy <= p.r; dy += 2) {
        for (let dx = -p.r; dx <= p.r; dx += 2) {
          if (dx * dx + dy * dy <= p.r * p.r) {
            ctx.fillRect(p.x + dx, p.y + dy, 2, 2);
          }
        }
      }
    }
    return canvasToPixelTexture(c);
  });
}


/** Generates feathered pixel-art volumetric headlight cone texture. */
export function createVolumetricConeTexture() {
  return cachedTex('vol_cone', () => {
    const W = 96;
    const H = 64;
    const { c, ctx } = makePixelCanvas(W, H);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const qx = (Math.floor(x / 2) * 2 + 1) / W;
        const qy = ((Math.floor(y / 2) * 2 + 1) / H) * 2.0 - 1.0;
        const halfSpread = 0.14 + qx * 0.84;
        const lateral = Math.abs(qy) / halfSpread;
        if (lateral >= 1.0) continue;
        const latFalloff = Math.pow(1.0 - lateral * lateral, 1.7);
        const distFalloff = Math.pow(1.0 - qx, 1.35) * Math.min(1.0, qx * 11.0);
        const a = Math.max(0, Math.min(1, latFalloff * distFalloff));
        const idx = (y * W + x) * 4;
        d[idx] = 255;
        d[idx + 1] = 244;
        d[idx + 2] = 196;
        d[idx + 3] = Math.round(a * 235);
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvasToPixelTexture(c);
  });
}

let _mistBytes = null;
/**
 * Generates seamless 128x128 16-bit organic pixel cloud-cluster texture (ZERO periodic sine-grid barcode stripes!).
 * Supports custom `(repeatX, repeatY)` matched to plane aspect ratio so texels stay square 1:1.
 */
export function createVolumetricCloudMistTexture(repeatX = 6, repeatY = 5) {
  const S = 128;
  if (!_mistBytes) {
    const { c, ctx } = makePixelCanvas(S, S);
    ctx.clearRect(0, 0, S, S);
    // Deterministic organic 16-bit pixel cloud puffs (wrapped seamlessly across 128x128 tile borders!)
    const puffs = [
      [22, 26, 18, 0.72], [36, 24, 14, 0.64], [14, 30, 12, 0.52],
      [84, 54, 20, 0.76], [98, 58, 15, 0.62], [70, 58, 13, 0.54],
      [46, 96, 19, 0.70], [62, 94, 14, 0.58], [32, 100, 12, 0.48],
      [108, 18, 15, 0.60], [112, 106, 16, 0.66], [16, 74, 14, 0.55],
    ];
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 2) {
        let best = 0;
        for (let i = 0; i < puffs.length; i++) {
          const [px, py, pr, pa] = puffs[i];
          // Seamless toroidal distance across 128x128 wrap boundary
          let dx = Math.abs((x + 1) - px);
          let dy = Math.abs((y + 1) - py);
          if (dx > S * 0.5) dx = S - dx;
          if (dy > S * 0.5) dy = S - dy;
          const dist = Math.sqrt(dx * dx + dy * dy * 1.25);
          if (dist < pr) {
            const f = Math.pow(1.0 - dist / pr, 1.45) * pa;
            if (f > best) best = f;
          }
        }
        const stepped = Math.floor(best * 5.0) / 5.0;
        const alpha = Math.round(stepped * 175);
        if (alpha <= 4) continue;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const idx = ((y + dy) * S + (x + dx)) * 4;
            d[idx] = 255;
            d[idx + 1] = 255;
            d[idx + 2] = 255;
            d[idx + 3] = alpha;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    const baseTex = canvasToPixelTexture(c, { repeatX: 6, repeatY: 5 });
    _mistBytes = baseTex.image.data;
  }
  return rawBytesToPixelTexture(_mistBytes, S, S, { repeatX, repeatY });
}

/** Generates true 3D world-space Tyndall volumetric god-ray beam texture. */
export function createTyndallShaftTexture() {
  return cachedTex('tyndall_shaft', () => {
    const W = 64;
    const H = 128;
    const { c, ctx } = makePixelCanvas(W, H);
    const img = ctx.createImageData(W, H);
    const d = img.data;
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        const u = (x + 1) / W;
        const v = (y + 1) / H;
        const edgeFade = Math.pow(Math.sin(u * Math.PI), 2.1);
        const streak = 0.65 + 0.35 * Math.sin(u * Math.PI * 5.0 + 0.6);
        const vertFade = Math.pow(Math.sin(v * Math.PI), 1.85);
        const raw = Math.max(0, edgeFade * streak * vertFade);
        const stepped = Math.floor(raw * 7.0) / 7.0;
        const alpha = Math.round(stepped * 180);
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const idx = ((y + dy) * W + (x + dx)) * 4;
            d[idx] = 255;
            d[idx + 1] = 255;
            d[idx + 2] = 255;
            d[idx + 3] = alpha;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvasToPixelTexture(c);
  });
}


/** Generates hand-crafted pixel-art billowing smoke / fire / energy puff sprite. */
export function createPixelSmokePuffTexture() {
  return cachedTex('smoke_puff', () => {
    const S = 32;
    const { c, ctx } = makePixelCanvas(S, S);
    const blobs = [
      { x: 16, y: 16, r: 10, a: 0.95 },
      { x: 11, y: 18, r: 7, a: 0.82 },
      { x: 21, y: 17, r: 7, a: 0.82 },
      { x: 15, y: 11, r: 7, a: 0.88 },
      { x: 19, y: 21, r: 6, a: 0.70 },
    ];
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 2) {
        let best = 0;
        for (const b of blobs) {
          const dx = x + 1 - b.x;
          const dy = y + 1 - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < b.r) {
            const f = (1.0 - (dist / b.r) * 0.65) * b.a;
            if (f > best) best = f;
          }
        }
        if (best > 0.08) {
          const shade = (y < 14 && x < 19) ? 255 : (y > 20 ? 196 : 228);
          ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${Math.min(1, best).toFixed(2)})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    return canvasToPixelTexture(c);
  });
}

/** Generates soft pixel-art radial ground glow halo texture. */
export function createPixelGlowPoolTexture() {
  return cachedTex('glow_pool', () => {
    const S = 64;
    const { c, ctx } = makePixelCanvas(S, S);
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 2) {
        const dx = (x + 1 - 32) / 30;
        const dy = (y + 1 - 32) / 30;
        const r2 = dx * dx + dy * dy;
        if (r2 >= 1.0) continue;
        const fall = Math.pow(1.0 - r2, 1.85);
        const stepped = Math.floor(fall * 7.0) / 7.0;
        if (stepped <= 0.02) continue;
        ctx.fillStyle = `rgba(255, 255, 255, ${(stepped * 0.85).toFixed(2)})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    return canvasToPixelTexture(c);
  });
}

/**
 * Generates crisp 16px/m alpha-cutout Celestial Star-Compass & Bagua Formation ring textures
 * (`outer`: 28-Constellation Star-Sword Ring, `middle`: 8-Trigram Golden Bagua Ring, `core`: Yin-Yang Jade Inlay).
 */
export function createCelestialFormationRingTexture(layer = 'outer') {
  return cachedTex(`celestial_ring_v31_${layer}`, () => {
    const S = 192;
    const C = 96;
    const { c, ctx } = makePixelCanvas(S, S);

    const plot2 = (x, y, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.floor(x / 2) * 2, Math.floor(y / 2) * 2, 2, 2);
    };

    const drawSteppedCircleBand = (rIn, rOut, colOuter, colCore) => {
      for (let y = 0; y < S; y += 2) {
        for (let x = 0; x < S; x += 2) {
          const d = Math.hypot(x + 1 - C, y + 1 - C);
          if (d >= rIn && d <= rOut) {
            const mid = (d > rIn + 1.4 && d < rOut - 1.4);
            ctx.fillStyle = mid ? colCore : colOuter;
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
    };

    if (layer === 'outer') {
      drawSteppedCircleBand(82, 90, '#0D9488', '#5EEAD4');
      drawSteppedCircleBand(70, 74, '#0369A1', '#38BDF8');
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const rMid = 78;
        const isMajor = (i % 3 === 0);
        plot2(C + Math.cos(a) * rMid, C + Math.sin(a) * rMid, isMajor ? '#FEF08A' : '#CCFBF1');
        if (isMajor) {
          for (let k = 64; k <= 92; k += 2) {
            plot2(C + Math.cos(a) * k, C + Math.sin(a) * k, k > 86 ? '#FACC15' : '#5EEAD4');
          }
        }
      }
    } else if (layer === 'middle') {
      drawSteppedCircleBand(56, 62, '#B45309', '#FACC15');
      drawSteppedCircleBand(38, 42, '#0F766E', '#2DD4BF');
      const trigrams = [
        [1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1],
        [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
      ];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI * 0.5;
        const tx = C + Math.cos(a) * 49;
        const ty = C + Math.sin(a) * 49;
        const perpX = -Math.sin(a);
        const perpY = Math.cos(a);
        const radX = Math.cos(a);
        const radY = Math.sin(a);

        for (let row = 0; row < 3; row++) {
          const rOff = (row - 1) * 4;
          const solid = trigrams[i][row] === 1;
          for (let s = -7; s <= 7; s += 2) {
            if (!solid && Math.abs(s) <= 2) continue;
            plot2(tx + radX * rOff + perpX * s, ty + radY * rOff + perpY * s, '#FEF08A');
          }
        }
      }
    } else {
      for (let y = 0; y < S; y += 2) {
        for (let x = 0; x < S; x += 2) {
          const dx = x + 1 - C;
          const dy = y + 1 - C;
          const d = Math.hypot(dx, dy);
          if (d > 34) continue;
          if (d > 30) {
            ctx.fillStyle = '#5EEAD4';
            ctx.fillRect(x, y, 2, 2);
            continue;
          }
          const topFishD = Math.hypot(dx, dy + 15);
          const botFishD = Math.hypot(dx, dy - 15);
          let isYang = dx >= 0;
          if (topFishD < 15) isYang = true;
          else if (botFishD < 15) isYang = false;

          if (topFishD < 4.5) {
            ctx.fillStyle = '#0F172A';
          } else if (botFishD < 4.5) {
            ctx.fillStyle = '#FEF08A';
          } else {
            ctx.fillStyle = isYang ? '#CCFBF1' : '#0F293A';
          }
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }

    return canvasToPixelTexture(c);
  });
}

