/**
 * HD2DTextures — 程序化 16-bit 像素艺术纹理工厂（严格 NearestFilter，恒定 16px/m 纹素密度）
 *
 * V29 全面补齐所有 3D 建筑室内外、全 23 类 3D 交互道具、修仙 3D 妖兽/奇珍异宝、
 * 写实道路交通设施与树叶草丛的精细像素贴图——彻底消灭无贴图纯色粗糙几何块！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';

export function makePixelCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true }) || c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

/**
 * Converts a procedural 2D pixel canvas into a pure CPU-backed `THREE.DataTexture`
 * (pre-flipped in row order so `flipY = false` works identically in WebGL2 & WebGL1),
 * and immediately shrinks the temporary `<canvas>` to `0×0` so Chrome's GPU process
 * releases 100% of 2D Canvas Metal IOSurface memory and textures survive context rebuilds.
 */
export function canvasToPixelTexture(canvas, optsOrRepeatX = {}, maybeRepeatY = undefined) {
  let repeatX = 1;
  let repeatY = 1;
  let linear = false;
  if (typeof optsOrRepeatX === 'number') {
    repeatX = optsOrRepeatX;
    repeatY = typeof maybeRepeatY === 'number' ? maybeRepeatY : 1;
  } else if (optsOrRepeatX && typeof optsOrRepeatX === 'object') {
    repeatX = optsOrRepeatX.repeatX ?? 1;
    repeatY = optsOrRepeatX.repeatY ?? 1;
    linear = Boolean(optsOrRepeatX.linear);
  }

  const w = Math.max(1, canvas.width | 0);
  const h = Math.max(1, canvas.height | 0);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) || canvas.getContext('2d');
  const src = ctx.getImageData(0, 0, w, h).data;
  const rowBytes = w * 4;
  const flipped = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const srcOff = y * rowBytes;
    const dstOff = (h - 1 - y) * rowBytes;
    flipped.set(src.subarray(srcOff, srcOff + rowBytes), dstOff);
  }

  // Immediately release Chrome 2D Canvas GPU IOSurface backing store
  canvas.width = 0;
  canvas.height = 0;

  return rawBytesToPixelTexture(flipped, w, h, { repeatX, repeatY, linear });
}

export function rawBytesToPixelTexture(flippedBytes, w, h, { repeatX = 1, repeatY = 1, linear = false } = {}) {
  const tex = new THREE.DataTexture(flippedBytes, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.flipY = false;
  tex.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  tex.minFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  tex.generateMipmaps = false;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  } else if ('encoding' in tex && THREE.sRGBEncoding) {
    tex.encoding = THREE.sRGBEncoding;
  }
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

const _texCache = new Map();
function cachedTex(key, builder) {
  if (_texCache.has(key)) return _texCache.get(key);
  const res = builder();
  _texCache.set(key, res);
  return res;
}

export function markAllCachedTexturesNeedsUpdate() {
  for (const val of _texCache.values()) {
    if (!val) continue;
    if (val.isTexture) {
      val.needsUpdate = true;
    } else {
      if (val.map?.isTexture) val.map.needsUpdate = true;
      if (val.emissiveMap?.isTexture) val.emissiveMap.needsUpdate = true;
    }
  }
}

/** 16px/m 木纹像素贴图（门框、长椅、书架、剑架、木桥、室内地板与桌椅） */
export function createWoodPlankTexture(base = '#7C4A27', dark = '#4E2C14', hi = '#9E6238', repeatX = 1, repeatY = 1) {
  return cachedTex(`wood_${base}_${dark}_${repeatX}_${repeatY}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 8) {
      ctx.fillStyle = dark;
      ctx.fillRect(0, y + 7, 32, 1);
      ctx.fillStyle = hi;
      ctx.fillRect(2 + (y % 6), y + 1, 12, 2);
      ctx.fillRect(18 - (y % 4), y + 4, 10, 1);
      ctx.fillStyle = dark;
      ctx.fillRect(((y * 5) % 26) + 2, y + 3, 2, 2);
    }
    return canvasToPixelTexture(c, { repeatX, repeatY });
  });
}

/** 16px/m 拉丝金属 / 铸铁 / 青铜雕花像素贴图（彻底取代无贴图纯色金属杆/栏杆/鼎炉/铁笼） */
export function createMetalPixelTexture(base = '#475569', hi = '#94A3B8', dark = '#1E293B', rivets = true) {
  return cachedTex(`metal_${base}_${hi}_${rivets}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = hi;
    ctx.fillRect(0, 2, 32, 2);
    ctx.fillRect(2, 0, 2, 32);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 28, 32, 4);
    ctx.fillRect(28, 0, 4, 32);
    ctx.fillRect(0, 15, 32, 2);
    if (rivets) {
      for (const [rx, ry] of [[5, 5], [24, 5], [5, 23], [24, 23]]) {
        ctx.fillStyle = hi;
        ctx.fillRect(rx, ry, 2, 2);
        ctx.fillStyle = dark;
        ctx.fillRect(rx + 1, ry + 1, 2, 2);
      }
    }
    return canvasToPixelTexture(c);
  });
}

/** 16px/m 雕花白玉 / 青石 / 花岗岩像素贴图（台基、石拱桥、石灯笼、灵碑、栏杆） */
export function createCarvedStoneTexture(base = '#CBD5E1', dark = '#64748B', hi = '#F8FAFC', repeatX = 1, repeatY = 1) {
  return cachedTex(`stone_${base}_${dark}_${repeatX}_${repeatY}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = hi;
    ctx.fillRect(0, 0, 32, 2);
    ctx.fillRect(0, 16, 32, 2);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 14, 32, 2);
    ctx.fillRect(0, 30, 32, 2);
    ctx.fillRect(14, 0, 2, 16);
    ctx.fillRect(28, 16, 2, 16);
    // Subtle carved cloud/chisel speckles
    ctx.fillRect(6, 6, 4, 2);
    ctx.fillRect(20, 22, 4, 2);
    return canvasToPixelTexture(c, { repeatX, repeatY });
  });
}

/** 16px/m 丝绒桌布 / 地毯 / 坐垫织物像素贴图（带金色刺绣暗纹边框） */
export function createFabricPixelTexture(base = '#B91C1C', trim = '#FACC15', dark = '#7F1D1D') {
  return cachedTex(`fabric_${base}_${trim}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 4) {
      for (let x = (y % 8 === 0 ? 0 : 2); x < 32; x += 4) {
        ctx.fillStyle = dark;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, 26, 26);
    return canvasToPixelTexture(c);
  });
}

/** 16px/m 室内地板像素贴图（支持：便利店黑白棋盘砖、木地板、豪门大理石、修仙白玉砖、404复古水磨石） */
export function createInteriorFloorTexture(style = 'checker', repeatX = 3, repeatY = 2) {
  return cachedTex(`intfloor_${style}_${repeatX}_${repeatY}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    if (style === 'wood') {
      ctx.fillStyle = '#855231';
      ctx.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 8) {
        ctx.fillStyle = '#5C3419';
        ctx.fillRect(0, y + 7, 32, 1);
        ctx.fillRect((y * 3) % 28, y, 1, 8);
        ctx.fillStyle = '#A36A42';
        ctx.fillRect(4, y + 2, 10, 2);
      }
    } else if (style === 'jade') {
      ctx.fillStyle = '#D5E6E3';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#99C2BC';
      ctx.fillRect(0, 15, 32, 2);
      ctx.fillRect(15, 0, 2, 32);
      ctx.fillStyle = '#F0FDFA';
      ctx.fillRect(2, 2, 11, 2);
      ctx.fillRect(18, 18, 11, 2);
    } else if (style === 'marble_gold') {
      ctx.fillStyle = '#F3EAD8';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#D6C4A5';
      ctx.fillRect(0, 15, 32, 2);
      ctx.fillRect(15, 0, 2, 32);
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(14, 14, 4, 4);
    } else if (style === 'terrazzo') {
      ctx.fillStyle = '#333C4D';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#1E2430';
      ctx.fillRect(0, 15, 32, 2);
      ctx.fillRect(15, 0, 2, 32);
      ctx.fillStyle = '#64748B';
      ctx.fillRect(4, 5, 2, 2);
      ctx.fillRect(22, 9, 2, 2);
      ctx.fillRect(10, 23, 2, 2);
      ctx.fillStyle = '#881337';
      ctx.fillRect(24, 24, 3, 2);
    } else {
      // Warm cafe / shop ceramic tile grid
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(16, 0, 16, 16);
      ctx.fillRect(0, 16, 16, 16);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(0, 15, 32, 1);
      ctx.fillRect(15, 0, 1, 32);
    }
    return canvasToPixelTexture(c, { repeatX, repeatY });
  });
}

/** 16px/m 自动售货机正面发光像素贴图（含彩色饮料罐阵列、取物口、投币扫码屏） */
export function createVendingFrontTexture(bodyCol = '#0284C7') {
  return cachedTex(`vending_${bodyCol}`, () => {
    const { c, ctx } = makePixelCanvas(32, 48);
    const { c: emC, ctx: em } = makePixelCanvas(32, 48);
    ctx.fillStyle = bodyCol;
    ctx.fillRect(0, 0, 32, 48);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, 32, 48);

    // Lit display window
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(3, 4, 20, 26);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(4, 5, 18, 24);
    em.fillStyle = '#BAE6FD';
    em.fillRect(4, 5, 18, 24);

    const cans = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8', '#FB7185', '#A855F7'];
    for (let r = 0; r < 3; r++) {
      const ry = 7 + r * 8;
      ctx.fillStyle = '#64748B';
      ctx.fillRect(4, ry + 5, 18, 2);
      for (let k = 0; k < 4; k++) {
        const col = cans[(r * 4 + k) % cans.length];
        ctx.fillStyle = col;
        ctx.fillRect(5 + k * 4, ry, 3, 5);
        em.fillStyle = col;
        em.fillRect(5 + k * 4, ry, 3, 5);
      }
    }
    // Payment QR screen on right
    ctx.fillStyle = '#090D16';
    ctx.fillRect(25, 8, 5, 14);
    ctx.fillStyle = '#34D399';
    ctx.fillRect(26, 10, 3, 4);
    em.fillStyle = '#34D399';
    em.fillRect(26, 10, 3, 4);
    // Pickup flap at bottom
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(5, 35, 22, 9);
    ctx.fillStyle = '#334155';
    ctx.fillRect(7, 37, 18, 5);

    return { map: canvasToPixelTexture(c), emissiveMap: canvasToPixelTexture(emC) };
  });
}

/** 16px/m 修仙青铜饕餮纹丹炉 / 香炉雕花像素贴图（含发光符文） */
export function createBronzeRuneTexture(base = '#92400E', glow = '#38BDF8') {
  return cachedTex(`bronze_${base}_${glow}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    const { c: emC, ctx: em } = makePixelCanvas(32, 32);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 32, 32);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, 32, 32);

    ctx.fillStyle = '#451A03';
    ctx.fillRect(0, 4, 32, 2);
    ctx.fillRect(0, 26, 32, 2);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(0, 6, 32, 2);
    // Engraved glowing rune band
    ctx.fillStyle = glow;
    for (let x = 4; x < 28; x += 8) {
      ctx.fillRect(x, 12, 5, 2);
      ctx.fillRect(x + 2, 12, 2, 8);
      ctx.fillRect(x, 18, 5, 2);
      em.fillStyle = glow;
      em.fillRect(x, 12, 5, 8);
    }
    return { map: canvasToPixelTexture(c), emissiveMap: canvasToPixelTexture(emC) };
  });
}

/** 16px/m 修仙灵碑 / 404 血字规则告示牌像素贴图 */
export function createInscribedBoardTexture(mode = 'stele') {
  return cachedTex(`board_${mode}`, () => {
    const { c, ctx } = makePixelCanvas(32, 48);
    const { c: emC, ctx: em } = makePixelCanvas(32, 48);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, 32, 48);

    if (mode === 'stele') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, 32, 48);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, 28, 44);
      // Glowing cyan immortal runes vertically down center
      for (let y = 8; y < 40; y += 6) {
        ctx.fillStyle = '#5EEAD4';
        ctx.fillRect(12, y, 8, 2);
        ctx.fillRect(15, y - 1, 2, 4);
        em.fillStyle = '#2DD4BF';
        em.fillRect(12, y - 1, 8, 4);
      }
    } else {
      // 404 Blood-letter rule notice board!
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, 0, 32, 48);
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(3, 4, 26, 38);
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(5, 7, 22, 4);
      em.fillStyle = '#F43F5E';
      em.fillRect(5, 7, 22, 4);
      for (let y = 15; y < 38; y += 5) {
        ctx.fillStyle = (y % 10 === 0) ? '#E11D48' : '#334155';
        ctx.fillRect(6, y, 18 - (y % 4), 2);
        if (y % 10 === 0) {
          em.fillStyle = '#F43F5E';
          em.fillRect(6, y, 18 - (y % 4), 2);
        }
      }
    }
    return { map: canvasToPixelTexture(c), emissiveMap: canvasToPixelTexture(emC) };
  });
}

/** 16px/m 灵兽鳞甲 / 瑞兽皮毛 / 仙鹤羽翼像素贴图 */
export function createBeastScaleTexture(primary = '#DC2626', accent = '#FACC15', dark = '#7F1D1D') {
  return cachedTex(`scale_${primary}_${accent}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 8) {
      const off = ((y / 8) % 2) * 4;
      for (let x = off; x < 32; x += 8) {
        ctx.fillStyle = dark;
        ctx.fillRect(x, y + 6, 6, 2);
        ctx.fillRect(x + 6, y + 2, 2, 5);
        ctx.fillStyle = accent;
        ctx.fillRect(x + 2, y + 1, 3, 2);
      }
    }
    return canvasToPixelTexture(c);
  });
}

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

/**
 * Generates crisp pixel-art front facade + emissive map for an enterable 3D building!
 * Supports `upperOnly = true` (upper stories above open 3D doorway) or full wall segment (`leftWing` / `rightWing` flanking the open door!).
 */
export function createBuildingFacadeTextures(b, sceneId, mode = 'full') {
  const key = `fac_${sceneId}_${b.wall || ''}_${b.trim || ''}_${b.shopType || ''}_${b.pagoda ? 1 : 0}_${mode}`;
  return cachedTex(key, () => {
    const W = mode === 'wing' ? 64 : 128;
    const H = mode === 'upper' ? 80 : 128;
    const { c, ctx } = makePixelCanvas(W, H);
    const { c: emC, ctx: em } = makePixelCanvas(W, H);

    em.fillStyle = '#000000';
    em.fillRect(0, 0, W, H);

    const isPagoda = Boolean(b.pagoda) || sceneId === 'ep02_cultivation_sys';
    const isHorror = sceneId === 'ep03_rule_horror';

    ctx.fillStyle = b.wall || (isPagoda ? '#EFE7D6' : isHorror ? '#334155' : '#D6CFC2');
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(9, 13, 22, 0.14)';
    for (let y = 8; y < H; y += 8) {
      ctx.fillRect(0, y, W, 2);
    }
    ctx.fillStyle = b.trim || (isPagoda ? '#991B1B' : '#475569');
    ctx.fillRect(0, 0, 6, H);
    ctx.fillRect(W - 6, 0, 6, H);
    ctx.fillRect(0, 0, W, 5);
    ctx.fillRect(0, H - 4, W, 4);

    if (mode === 'wing') {
      // Ground-floor shopfront display window flanking the open 3D doorway!
      ctx.fillStyle = '#090D16';
      ctx.fillRect(8, 12, W - 16, H - 22);
      if (isPagoda) {
        ctx.fillStyle = '#7F1D1D';
        ctx.fillRect(10, 14, W - 20, H - 26);
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(14, 18, W - 28, H - 38);
        em.fillStyle = '#F59E0B';
        ctx.fillStyle = '#7F1D1D';
        for (let lx = 20; lx < W - 18; lx += 8) ctx.fillRect(lx, 18, 2, H - 38);
        for (let ly = 24; ly < H - 22; ly += 8) ctx.fillRect(14, ly, W - 28, 2);
        em.fillRect(16, 20, W - 32, H - 42);
      } else {
        const glassCol = isHorror ? '#155E75' : (b.shopType === 'convenience' ? '#BAE6FD' : '#FDE68A');
        ctx.fillStyle = glassCol;
        ctx.fillRect(10, 14, W - 20, H - 28);
        em.fillStyle = isHorror ? '#0891B2' : (b.shopType === 'convenience' ? '#38BDF8' : '#F59E0B');
        em.fillRect(12, 16, W - 24, H - 32);
        // Window display counter + colorful pixel items
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(10, H - 30, W - 20, 16);
        const goods = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8', '#FB7185'];
        for (let gx = 14; gx < W - 16; gx += 8) {
          ctx.fillStyle = goods[(gx >> 3) % goods.length];
          ctx.fillRect(gx, H - 38, 5, 8);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.fillRect(14, 18, 6, 28);
      }
      return { map: canvasToPixelTexture(c), emissiveMap: canvasToPixelTexture(emC) };
    }

    // Upper floor windows (2 rows x 4 cols)
    const rows = mode === 'upper' ? 2 : 2;
    for (let r = 0; r < rows; r++) {
      const wy = 12 + r * 30;
      for (let col = 0; col < 4; col++) {
        const wx = 14 + col * 26;
        const lit = isHorror ? ((r + col) % 3 === 1) : ((r + col) % 3 !== 0);
        ctx.fillStyle = '#090D16';
        ctx.fillRect(wx - 2, wy - 2, 20, 20);
        if (isPagoda) {
          ctx.fillStyle = lit ? '#FDE68A' : '#334155';
          ctx.fillRect(wx, wy, 16, 16);
          ctx.fillStyle = '#7F1D1D';
          ctx.fillRect(wx + 7, wy, 2, 16);
          ctx.fillRect(wx, wy + 7, 16, 2);
          if (lit) {
            em.fillStyle = '#F59E0B';
            em.fillRect(wx + 2, wy + 2, 12, 12);
          }
        } else {
          ctx.fillStyle = lit ? (isHorror ? '#BE123C' : '#FEF08A') : '#1E293B';
          ctx.fillRect(wx, wy, 16, 16);
          if (lit) {
            em.fillStyle = isHorror ? '#E11D48' : '#F59E0B';
            em.fillRect(wx, wy, 16, 16);
          } else if (isHorror && col === 2 && r === 0) {
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(wx + 4, wy + 7, 2, 2);
            ctx.fillRect(wx + 10, wy + 7, 2, 2);
            em.fillStyle = '#FFFFFF';
            em.fillRect(wx + 4, wy + 7, 2, 2);
            em.fillRect(wx + 10, wy + 7, 2, 2);
          }
          ctx.fillStyle = '#090D16';
          ctx.fillRect(wx + 7, wy, 2, 16);
          ctx.fillRect(wx, wy + 7, 16, 2);
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(wx - 2, wy + 16, 20, 3);
        }
      }
    }

    return {
      map: canvasToPixelTexture(c),
      emissiveMap: canvasToPixelTexture(emC),
    };
  });
}

/** Generates crisp high-legibility glowing pixel neon signboard texture (horizontal or vertical blade). */
export function createNeonSignTexture(text, bg, fg, vertical = false) {
  return cachedTex(`neon2_${text}_${bg}_${fg}_${vertical ? 1 : 0}`, () => {
    const W = vertical ? 64 : 320;
    const H = vertical ? 192 : 72;
    const { c, ctx } = makePixelCanvas(W, H);

    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = bg || '#1E293B';
    ctx.fillRect(4, 4, W - 8, H - 8);
    ctx.strokeStyle = fg || '#FACC15';
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, W - 10, H - 10);

    ctx.fillStyle = '#FFFFFF';
    for (const [rx, ry] of [[8, 8], [W - 12, 8], [8, H - 12], [W - 12, H - 12]]) {
      ctx.fillRect(rx, ry, 4, 4);
    }

    const fontStack = '"Noto Sans CJK SC", "WenQuanYi Micro Hei", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (vertical) {
      ctx.font = `900 30px ${fontStack}`;
      const chars = [...(text || '')].slice(0, 4);
      const step = (H - 30) / Math.max(1, chars.length);
      chars.forEach((ch, idx) => {
        const cy = 18 + step * (idx + 0.5);
        ctx.fillStyle = '#05070D';
        ctx.fillText(ch, W * 0.5 + 2, cy + 2);
        ctx.fillStyle = fg || '#FACC15';
        ctx.fillText(ch, W * 0.5, cy);
      });
    } else {
      const len = [...(text || '')].length;
      const fSize = len >= 9 ? 31 : len >= 7 ? 35 : 39;
      ctx.font = `900 ${fSize}px ${fontStack}`;
      ctx.fillStyle = '#05070D';
      ctx.fillText(text || '', W * 0.5 + 3, H * 0.5 + 4, W - 26);
      ctx.fillStyle = fg || '#FACC15';
      ctx.fillText(text || '', W * 0.5, H * 0.5 + 1, W - 26);
    }

    return canvasToPixelTexture(c);
  });
}

/** Generates striped shop awning pixel texture. */
export function createAwningTexture(colorA = '#EF4444', colorB = '#F8FAFC') {
  return cachedTex(`awn_${colorA}_${colorB}`, () => {
    const { c, ctx } = makePixelCanvas(64, 32);
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = ((x / 8) % 2 === 0) ? colorA : colorB;
      ctx.fillRect(x, 0, 8, 24);
      ctx.fillStyle = ((x / 8) % 2 === 0) ? 'rgba(0,0,0,0.28)' : '#CBD5E1';
      ctx.fillRect(x, 24, 8, 8);
    }
    return canvasToPixelTexture(c, { repeatX: 2, repeatY: 1 });
  });
}

/** Generates Xianxia glazed tile roof pixel texture. */
export function createPagodaRoofTexture(base = '#0F766E', hi = '#5EEAD4') {
  return cachedTex(`pagoda_${base}_${hi}`, () => {
    const { c, ctx } = makePixelCanvas(64, 32);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 64, 32);
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = 'rgba(9, 13, 22, 0.34)';
      ctx.fillRect(x, 0, 2, 32);
      ctx.fillStyle = hi;
      ctx.globalAlpha = 0.32;
      ctx.fillRect(x + 2, 0, 2, 32);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, 28, 64, 4);
    return canvasToPixelTexture(c, { repeatX: 2, repeatY: 1 });
  });
}

/** Generates stocked supermarket / library / pill-hall shelf front pixel texture. */
export function createShelfTexture(style = 'market') {
  return cachedTex(`shelf_${style}`, () => {
    const { c, ctx } = makePixelCanvas(64, 64);
    ctx.fillStyle = style === 'scrolls' ? '#3E2415' : '#1E293B';
    ctx.fillRect(0, 0, 64, 64);
    const items = style === 'scrolls'
      ? ['#FDE68A', '#38BDF8', '#5EEAD4', '#F472B6', '#F8FAFC']
      : ['#EF4444', '#FACC15', '#38BDF8', '#22C55E', '#F472B6', '#FB923C'];
    for (let row = 0; row < 4; row++) {
      const sy = 4 + row * 15;
      ctx.fillStyle = style === 'scrolls' ? '#78472A' : '#94A3B8';
      ctx.fillRect(2, sy + 11, 60, 3);
      for (let gx = 4; gx < 58; gx += 7) {
        ctx.fillStyle = items[(row * 5 + gx) % items.length];
        ctx.fillRect(gx, sy + 2, 5, 9);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(gx, sy + 2, 2, 4);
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

/** Generates distant skyscraper emissive pixel window grid texture. */
export function createSkyscraperTexture(wallCol, winCol, horror = false) {
  return cachedTex(`sky_${wallCol}_${winCol}_${horror ? 1 : 0}`, () => {
    const { c, ctx } = makePixelCanvas(32, 96);
    const { c: emC, ctx: em } = makePixelCanvas(32, 96);
    ctx.fillStyle = wallCol;
    ctx.fillRect(0, 0, 32, 96);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, 32, 96);

    for (let y = 6; y < 90; y += 8) {
      for (let x = 4; x < 28; x += 6) {
        const h = (x * 7 + y * 13) % 11;
        ctx.fillStyle = '#090D16';
        ctx.fillRect(x, y, 4, 4);
        if (horror) {
          if (h === 1) {
            ctx.fillStyle = '#E11D48';
            ctx.fillRect(x, y, 4, 4);
            em.fillStyle = '#F43F5E';
            em.fillRect(x, y, 4, 4);
          } else if (h === 5) {
            ctx.fillStyle = '#E2E8F0';
            ctx.fillRect(x, y + 1, 1, 1);
            ctx.fillRect(x + 2, y + 1, 1, 1);
            em.fillStyle = '#FFFFFF';
            em.fillRect(x, y + 1, 1, 1);
            em.fillRect(x + 2, y + 1, 1, 1);
          }
        } else if (h > 3) {
          ctx.fillStyle = winCol;
          ctx.fillRect(x, y, 4, 4);
          em.fillStyle = winCol;
          em.fillRect(x, y, 4, 4);
        }
      }
    }
    return { map: canvasToPixelTexture(c), emissiveMap: canvasToPixelTexture(emC) };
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

/** Generates theme-specific crisp 16-bit pixel-art textures for 3D obstacle walls & pillars. */
export function createWallTexture(sceneId) {
  return cachedTex(`wall_${sceneId}`, () => {
    const { c, ctx } = makePixelCanvas(64, 48);
    const { c: emC, ctx: em } = makePixelCanvas(64, 48);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, 64, 48);

    if (sceneId === 'ep02_cultivation_sys') {
      ctx.fillStyle = '#D6CEBA';
      ctx.fillRect(0, 0, 64, 48);
      ctx.fillStyle = '#B8AE98';
      for (let y = 0; y < 48; y += 12) {
        ctx.fillRect(0, y, 64, 2);
        const off = ((y / 12) % 2) * 16;
        for (let x = off; x < 64; x += 32) ctx.fillRect(x, y, 2, 12);
      }
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2;
      ctx.strokeRect(3, 3, 58, 42);
      ctx.fillStyle = '#0F766E';
      ctx.fillRect(24, 14, 16, 20);
      ctx.fillStyle = '#5EEAD4';
      ctx.fillRect(30, 16, 4, 16);
      ctx.fillRect(26, 22, 12, 4);
      em.fillStyle = '#2DD4BF';
      em.fillRect(30, 16, 4, 16);
      em.fillRect(26, 22, 12, 4);
    } else if (sceneId === 'ep03_rule_horror') {
      ctx.fillStyle = '#272736';
      ctx.fillRect(0, 0, 64, 48);
      ctx.fillStyle = '#181825';
      for (let y = 0; y < 48; y += 8) ctx.fillRect(0, y, 64, 1);
      for (let x = 0; x < 64; x += 8) ctx.fillRect(x, 0, 1, 48);
      for (let x = 0; x < 64; x += 8) {
        ctx.fillStyle = ((x / 8) % 2 === 0) ? '#BE123C' : '#0F172A';
        ctx.fillRect(x, 28, 8, 8);
        if ((x / 8) % 2 === 0) {
          em.fillStyle = '#9F1239';
          em.fillRect(x, 28, 8, 8);
        }
      }
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(22, 10, 4, 10);
      ctx.fillRect(30, 10, 4, 10);
      ctx.fillRect(38, 10, 4, 10);
      em.fillStyle = '#E11D48';
      em.fillRect(22, 10, 4, 10);
      em.fillRect(30, 10, 4, 10);
      em.fillRect(38, 10, 4, 10);
    } else {
      ctx.fillStyle = '#64748B';
      ctx.fillRect(0, 0, 64, 48);
      ctx.fillStyle = '#475569';
      for (let y = 0; y < 34; y += 8) {
        ctx.fillRect(0, y, 64, 2);
        const off = ((y / 8) % 2) * 8;
        for (let x = off; x < 64; x += 16) ctx.fillRect(x, y, 2, 8);
      }
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(0, 0, 64, 4);
      for (let x = 0; x < 64; x += 8) {
        ctx.fillStyle = ((x / 8) % 2 === 0) ? '#FACC15' : '#0F172A';
        ctx.fillRect(x, 34, 8, 10);
        if ((x / 8) % 2 === 0) {
          em.fillStyle = '#CA8A04';
          em.fillRect(x, 34, 8, 10);
        }
      }
    }
    return {
      map: canvasToPixelTexture(c),
      emissiveMap: canvasToPixelTexture(emC),
    };
  });
}

/** Generates peeling retro apartment wall + door + red rule note + crooked frame pixel texture. */
export function createApartmentWallTexture(doorNum = '404', hasWindow = false) {
  return cachedTex(`aptwall_${doorNum}_${hasWindow ? 1 : 0}`, () => {
    const { c, ctx } = makePixelCanvas(128, 96);
    const { c: emC, ctx: em } = makePixelCanvas(128, 96);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, 128, 96);

    ctx.fillStyle = '#3E4656';
    ctx.fillRect(0, 0, 128, 96);
    ctx.fillStyle = '#313846';
    for (let x = 0; x < 128; x += 8) ctx.fillRect(x, 0, 2, 72);
    ctx.fillStyle = '#252B37';
    ctx.fillRect(10, 10, 16, 18);
    ctx.fillRect(96, 22, 18, 14);
    ctx.fillStyle = '#52372A';
    ctx.fillRect(0, 72, 128, 24);
    ctx.fillStyle = '#38241B';
    ctx.fillRect(0, 72, 128, 3);
    ctx.fillRect(0, 92, 128, 4);

    if (hasWindow) {
      ctx.fillStyle = '#141720';
      ctx.fillRect(34, 12, 60, 50);
      ctx.fillStyle = '#0C1222';
      ctx.fillRect(38, 16, 52, 42);
      ctx.fillStyle = '#9F1239';
      ctx.fillRect(56, 20, 14, 14);
      em.fillStyle = '#BE123C';
      em.fillRect(56, 20, 14, 14);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      for (let rx = 42; rx < 86; rx += 8) ctx.fillRect(rx, 20 + (rx % 12), 2, 10);
      ctx.fillStyle = '#27272A';
      ctx.fillRect(63, 16, 3, 42);
      ctx.fillRect(38, 36, 52, 3);
      ctx.fillStyle = '#52525B';
      ctx.fillRect(32, 61, 64, 4);
    } else {
      ctx.fillStyle = '#1C1410';
      ctx.fillRect(42, 18, 44, 78);
      ctx.fillStyle = '#4A2E20';
      ctx.fillRect(46, 22, 36, 74);
      ctx.fillStyle = '#3B2318';
      ctx.fillRect(50, 28, 28, 26);
      ctx.fillRect(50, 60, 28, 28);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(76, 56, 4, 4);
      ctx.fillStyle = '#090D16';
      ctx.fillRect(52, 8, 24, 10);
      ctx.fillStyle = '#F43F5E';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(doorNum, 64, 16);
      em.fillStyle = '#E11D48';
      em.fillRect(54, 10, 20, 6);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(56, 36, 16, 16);
      ctx.fillStyle = '#E11D48';
      ctx.fillRect(58, 39, 12, 2);
      ctx.fillRect(58, 43, 10, 2);
      ctx.fillRect(58, 47, 12, 2);
      em.fillStyle = '#FB7185';
      em.fillRect(58, 39, 12, 10);

      ctx.fillStyle = '#1E1B2E';
      ctx.fillRect(12, 26, 20, 24);
      ctx.fillStyle = '#475569';
      ctx.fillRect(15, 29, 14, 18);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(19, 36, 2, 2);
      ctx.fillRect(24, 36, 2, 2);
      em.fillStyle = '#E2E8F0';
      em.fillRect(19, 36, 2, 2);
      em.fillRect(24, 36, 2, 2);
    }
    return { map: canvasToPixelTexture(c), emissiveMap: canvasToPixelTexture(emC) };
  });
}

/** Generates glowing CRT TV static screen texture for indoor apartment. */
export function createCrtScreenTexture() {
  return cachedTex('crt_screen', () => {
    const { c, ctx } = makePixelCanvas(32, 24);
    ctx.fillStyle = '#083344';
    ctx.fillRect(0, 0, 32, 24);
    for (let y = 0; y < 24; y += 2) {
      ctx.fillStyle = (y % 4 === 0) ? '#22D3EE' : '#0EA5E9';
      ctx.fillRect(2, y, 28, 1);
    }
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(8, 8, 16, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(10, 10, 3, 4);
    ctx.fillRect(15, 10, 3, 4);
    ctx.fillRect(20, 10, 3, 4);
    return canvasToPixelTexture(c);
  });
}

/** Generates glowing supermarket refrigerated glass freezer wall texture. */
export function createFreezerWallTexture() {
  return cachedTex('freezer_wall', () => {
    const { c, ctx } = makePixelCanvas(128, 80);
    const { c: emC, ctx: em } = makePixelCanvas(128, 80);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, 128, 80);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, 128, 80);
    const colors = ['#38BDF8', '#F43F5E', '#FACC15', '#34D399', '#A855F7'];
    for (let d = 0; d < 4; d++) {
      const dx = 6 + d * 30;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(dx - 2, 6, 26, 68);
      ctx.fillStyle = '#083344';
      ctx.fillRect(dx, 8, 22, 64);
      em.fillStyle = '#155E75';
      em.fillRect(dx + 1, 10, 20, 60);
      for (let r = 0; r < 4; r++) {
        const sy = 14 + r * 14;
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(dx + 1, sy + 9, 20, 2);
        for (let b = 0; b < 4; b++) {
          ctx.fillStyle = colors[(d + r + b) % colors.length];
          ctx.fillRect(dx + 2 + b * 5, sy + 2, 4, 7);
        }
      }
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(dx + 1, 9, 20, 2);
      em.fillStyle = '#7DD3FC';
      em.fillRect(dx + 1, 9, 20, 3);
    }
    return { map: canvasToPixelTexture(c), emissiveMap: canvasToPixelTexture(emC) };
  });
}

/** Generates 256x256 (16px/m) Carved White-Jade Yin-Yang Taiji & 8-Trigram Bagua (太极八卦仙坛) pixel texture! */
export function createBaguaAltarTexture() {
  return cachedTex('bagua_altar_v2', () => {
    const S = 256;
    const C = 128;
    const { c, ctx } = makePixelCanvas(S, S);
    const { c: emC, ctx: em } = makePixelCanvas(S, S);

    ctx.fillStyle = '#C8DDD9';
    ctx.fillRect(0, 0, S, S);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, S, S);

    for (let y = 0; y < S; y += 16) {
      for (let x = 0; x < S; x += 16) {
        ctx.fillStyle = ((x + y) % 32 === 0) ? '#D7ECE8' : '#BDD4D0';
        ctx.fillRect(x, y, 16, 16);
        ctx.fillStyle = '#89ACA7';
        ctx.fillRect(x, y + 15, 16, 1);
        ctx.fillRect(x + 15, y, 1, 16);
      }
    }

    ctx.fillStyle = '#162A38';
    ctx.beginPath();
    ctx.arc(C, C, 114, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#203B4D';
    ctx.beginPath();
    ctx.arc(C, C, 96, 0, Math.PI * 2);
    ctx.fill();

    for (const [rad, col, emCol, lw] of [
      [114, '#5EEAD4', '#14B8A6', 5],
      [96, '#FACC15', '#CA8A04', 3],
      [64, '#5EEAD4', '#0D9488', 3],
    ]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(C, C, rad, 0, Math.PI * 2);
      ctx.stroke();
      em.strokeStyle = emCol;
      em.lineWidth = lw;
      em.beginPath();
      ctx.arc(C, C, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    const trigrams = [
      [1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1],
      [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI * 0.5;
      ctx.save();
      ctx.translate(C + Math.cos(a) * 80, C + Math.sin(a) * 80);
      ctx.rotate(a + Math.PI * 0.5);
      em.save();
      em.translate(C + Math.cos(a) * 80, C + Math.sin(a) * 80);
      em.rotate(a + Math.PI * 0.5);
      for (let line = 0; line < 3; line++) {
        const ly = -7 + line * 6;
        ctx.fillStyle = '#FEF08A';
        em.fillStyle = '#F59E0B';
        if (trigrams[i][line] === 1) {
          ctx.fillRect(-13, ly, 26, 3);
          em.fillRect(-13, ly, 26, 3);
        } else {
          ctx.fillRect(-13, ly, 10, 3);
          ctx.fillRect(3, ly, 10, 3);
          em.fillRect(-13, ly, 10, 3);
          em.fillRect(3, ly, 10, 3);
        }
      }
      ctx.restore();
      em.restore();
    }

    const R = 52;
    ctx.fillStyle = '#F0FDFA';
    ctx.beginPath();
    ctx.arc(C, C, R, -Math.PI * 0.5, Math.PI * 0.5, false);
    ctx.fill();
    em.fillStyle = '#5EEAD4';
    em.beginPath();
    ctx.arc(C, C, R, -Math.PI * 0.5, Math.PI * 0.5, false);
    em.fill();

    ctx.fillStyle = '#0F293A';
    ctx.beginPath();
    ctx.arc(C, C, R, Math.PI * 0.5, -Math.PI * 0.5, false);
    ctx.fill();

    ctx.fillStyle = '#F0FDFA';
    ctx.beginPath();
    ctx.arc(C, C - R * 0.5, R * 0.5, 0, Math.PI * 2);
    ctx.fill();
    em.fillStyle = '#5EEAD4';
    ctx.beginPath();
    ctx.arc(C, C - R * 0.5, R * 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F293A';
    ctx.beginPath();
    ctx.arc(C, C + R * 0.5, R * 0.5, 0, Math.PI * 2);
    ctx.fill();
    em.fillStyle = '#081722';
    ctx.beginPath();
    ctx.arc(C, C + R * 0.5, R * 0.5, 0, Math.PI * 2);
    em.fill();

    ctx.fillStyle = '#0F293A';
    ctx.fillRect(C - 5, Math.round(C - R * 0.5) - 5, 10, 10);
    em.fillStyle = '#000000';
    ctx.fillRect(C - 5, Math.round(C - R * 0.5) - 5, 10, 10);

    ctx.fillStyle = '#FDE047';
    ctx.fillRect(C - 5, Math.round(C + R * 0.5) - 5, 10, 10);
    em.fillStyle = '#FACC15';
    em.fillRect(C - 5, Math.round(C + R * 0.5) - 5, 10, 10);

    return { map: canvasToPixelTexture(c), emissiveMap: canvasToPixelTexture(emC) };
  });
}

/** Generates pitched pixel roof shingle / corrugated tile texture. */
export function createPitchedRoofTileTexture(base = '#5C3A2E', hi = '#7C4F3E', dark = '#362019') {
  return cachedTex(`pitched_${base}_${hi}`, () => {
    const { c, ctx } = makePixelCanvas(64, 64);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      ctx.fillStyle = dark;
      ctx.fillRect(0, y + 6, 64, 2);
      const off = ((y / 8) % 2) * 8;
      for (let x = off; x < 64; x += 16) {
        ctx.fillStyle = dark;
        ctx.fillRect(x, y, 2, 7);
        ctx.fillStyle = hi;
        ctx.fillRect(x + 3, y + 1, 10, 2);
      }
    }
    return canvasToPixelTexture(c, { repeatX: 2, repeatY: 1 });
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
/** Generates seamless 128x128 3D world-space volumetric pixel-cloud mist texture (shares cached CPU byte buffer). */
export function createVolumetricCloudMistTexture() {
  const S = 128;
  if (!_mistBytes) {
    const { c, ctx } = makePixelCanvas(S, S);
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const tau = Math.PI * 2;
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 2) {
        const u = x / S;
        const v = y / S;
        const n1 = Math.sin(u * tau * 2.0 + 0.4) * Math.cos(v * tau * 2.0 - 0.7);
        const n2 = Math.sin((u + v) * tau * 3.0 + 1.3) * 0.55;
        const n3 = Math.cos((u * 4.0 - v * 3.0) * tau + 2.1) * 0.32;
        const n4 = Math.sin(u * tau * 6.0) * Math.sin(v * tau * 5.0) * 0.18;
        let val = (n1 + n2 + n3 + n4) * 0.35 + 0.48;
        val = Math.max(0, Math.min(1, (val - 0.30) / 0.62));
        const stepped = Math.floor(val * 6.0) / 6.0;
        const alpha = Math.round(stepped * stepped * 185);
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
    const baseTex = canvasToPixelTexture(c, { repeatX: 4, repeatY: 3 });
    _mistBytes = baseTex.image.data;
  }
  return rawBytesToPixelTexture(_mistBytes, S, S, { repeatX: 4, repeatY: 3 });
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

/** Generates Blockbench-style 16px/m pixel-art car chassis texture. */
export function createCarBodyPixelTexture(bodyHex = '#EF4444') {
  return cachedTex(`carbody_${bodyHex}`, () => {
    const W = 64;
    const H = 24;
    const { c, ctx } = makePixelCanvas(W, H);
    ctx.fillStyle = bodyHex;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.fillRect(2, 2, W - 4, 2);
    ctx.fillStyle = 'rgba(9, 13, 22, 0.28)';
    ctx.fillRect(0, H - 6, W, 6);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, H - 2, W, 2);
    ctx.fillStyle = 'rgba(9, 13, 22, 0.48)';
    ctx.fillRect(18, 3, 2, H - 7);
    ctx.fillRect(34, 3, 2, H - 7);
    ctx.fillRect(48, 3, 2, H - 7);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(22, 8, 4, 2);
    ctx.fillRect(38, 8, 4, 2);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(57, 10, 4, 3);
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(3, 10, 4, 3);
    return canvasToPixelTexture(c);
  });
}

/** Generates Blockbench-style pixel-art vehicle cabin window texture. */
export function createCarCabinPixelTexture() {
  return cachedTex('car_cabin', () => {
    const W = 48;
    const H = 16;
    const { c, ctx } = makePixelCanvas(W, H);
    const { c: emC, ctx: em } = makePixelCanvas(W, H);
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, W, H);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, W, H);

    const panes = [[4, 15], [22, 16], [40, 5]];
    for (const [px, pw] of panes) {
      ctx.fillStyle = '#92400E';
      ctx.fillRect(px, 3, pw, H - 5);
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(px + 1, 4, pw - 2, H - 8);
      if (pw >= 12) {
        ctx.fillStyle = '#451A03';
        ctx.fillRect(px + 3, 7, 4, 5);
      }
      ctx.fillStyle = '#FFFBEB';
      ctx.fillRect(px + 2, 4, 3, 2);

      em.fillStyle = '#F59E0B';
      em.fillRect(px + 1, 4, pw - 2, H - 7);
    }
    return {
      map: canvasToPixelTexture(c),
      emissiveMap: canvasToPixelTexture(emC),
    };
  });
}

/** Generates crisp 16px/m pixel-art brick/masonry/stone texture for 3D building walls, parapets & pillars. */
export function createMasonrySideTexture(baseHex = '#475569', repeatX = 2, repeatY = 2) {
  return cachedTex(`masonry_${baseHex}_${repeatX}_${repeatY}`, () => {
    const W = 64;
    const H = 64;
    const { c, ctx } = makePixelCanvas(W, H);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, W, H);

    for (let y = 0; y < H; y += 8) {
      ctx.fillStyle = 'rgba(9, 13, 22, 0.22)';
      ctx.fillRect(0, y + 6, W, 2);
      const off = ((y / 8) % 2) * 16;
      for (let x = off; x < W; x += 32) {
        ctx.fillStyle = 'rgba(9, 13, 22, 0.20)';
        ctx.fillRect(x, y, 2, 7);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.fillRect((x + 4) % W, y + 1, 10, 2);
      }
    }
    return canvasToPixelTexture(c, { repeatX, repeatY });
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

/**
 * V33 Blockbench-style 16px/m Hexagonal Mystic Tortoise Carapace Texture (玄武六角八卦符甲贴图)
 */
export function createHexTortoiseShellTexture(baseHex = '#1E3F3F', runeHex = '#5EEAD4', darkHex = '#0D2224') {
  return cachedTex(`hex_shell_${baseHex}_${runeHex}`, () => {
    const S = 48;
    const { c, ctx } = makePixelCanvas(S, S);
    const { c: emC, ctx: em } = makePixelCanvas(S, S);
    ctx.fillStyle = darkHex;
    ctx.fillRect(0, 0, S, S);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, S, S);

    const drawScute = (cx, cy, r) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(cx - r + 2, cy - r + 2, (r - 2) * 2, (r - 2) * 2);
      ctx.strokeStyle = runeHex;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - r + 3, cy - r + 3, (r - 3) * 2, (r - 3) * 2);
      ctx.fillStyle = '#2D5E5E';
      ctx.fillRect(cx - r + 5, cy - r + 5, (r - 5) * 2, (r - 5) * 2);
      ctx.fillStyle = runeHex;
      ctx.fillRect(cx - 2, cy - 2, 4, 4);

      em.strokeStyle = runeHex;
      em.lineWidth = 1.5;
      em.strokeRect(cx - r + 3, cy - r + 3, (r - 3) * 2, (r - 3) * 2);
      em.fillStyle = runeHex;
      em.fillRect(cx - 1, cy - 1, 2, 2);
    };

    for (const [sx, sy] of [[12, 12], [36, 12], [24, 24], [12, 36], [36, 36]]) {
      drawScute(sx, sy, 11);
    }
    return { map: canvasToPixelTexture(c), emissiveMap: canvasToPixelTexture(emC) };
  });
}

/**
 * V33 Blockbench-style 16px/m Small Animal & Critter Coat Pixel Textures
 * Patterns: 'calico' | 'tabby' | 'shiba' | 'spotted_deer' | 'koi' | 'mallard_wing' | 'pigeon_wing'
 */
export function createCritterCoatTexture(pattern = 'calico') {
  return cachedTex(`critter_coat_${pattern}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    if (pattern === 'calico') {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#EA580C';
      ctx.fillRect(2, 2, 11, 10);
      ctx.fillRect(19, 14, 11, 12);
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(4, 4, 7, 6);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(16, 2, 12, 9);
      ctx.fillRect(4, 18, 10, 10);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(0, 28, 32, 4);
    } else if (pattern === 'tabby') {
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(0, 24, 32, 8);
      ctx.fillStyle = '#B45309';
      for (let x = 3; x < 30; x += 7) {
        ctx.fillRect(x, 2, 3, 18);
        ctx.fillRect(x - 1, 8, 5, 3);
      }
    } else if (pattern === 'shiba') {
      ctx.fillStyle = '#D97706';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(2, 2, 28, 14);
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(0, 21, 32, 11);
      ctx.fillRect(4, 18, 24, 4);
    } else if (pattern === 'spotted_deer') {
      ctx.fillStyle = '#D97706';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, 4, 32, 14);
      ctx.fillStyle = '#A7F3D0';
      ctx.fillRect(6, 12, 10, 6);
      ctx.fillRect(18, 10, 10, 6);
      ctx.fillStyle = '#FFFBEB';
      ctx.fillRect(0, 24, 32, 8);
      for (const [sx, sy] of [[4, 5], [12, 8], [21, 5], [27, 9], [8, 15], [17, 14], [25, 16]]) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(sx, sy, 3, 3);
        ctx.fillStyle = '#5EEAD4';
        ctx.fillRect(sx + 1, sy + 1, 1, 1);
      }
    } else if (pattern === 'koi') {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(3, 2, 12, 14);
      ctx.fillRect(18, 10, 11, 14);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(5, 4, 8, 9);
      ctx.fillStyle = '#CBD5E1';
      for (let y = 0; y < 32; y += 6) {
        for (let x = (y % 12 === 0 ? 0 : 3); x < 32; x += 6) {
          ctx.fillRect(x, y + 4, 4, 1);
        }
      }
    } else if (pattern === 'mallard_wing') {
      ctx.fillStyle = '#78716C';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#57534E';
      ctx.fillRect(0, 18, 32, 14);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(4, 10, 24, 3);
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(4, 13, 24, 5);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(4, 18, 24, 2);
    } else {
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(2, 2, 28, 12);
      ctx.fillStyle = '#475569';
      ctx.fillRect(6, 15, 20, 4);
      ctx.fillRect(10, 22, 16, 4);
    }
    return canvasToPixelTexture(c);
  });
}

/**
 * V33 Blockbench-style 16px/m Chopper Flame Tank & Engraved Rune Sword Fuller Textures
 */
export function createVehicleDecalTexture(mode = 'flame_tank') {
  return cachedTex(`veh_decal_${mode}`, () => {
    const { c, ctx } = makePixelCanvas(48, 24);
    const { c: emC, ctx: em } = makePixelCanvas(48, 24);
    em.fillStyle = '#000000';
    em.fillRect(0, 0, 48, 24);

    if (mode === 'flame_tank') {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(0, 0, 48, 24);
      ctx.fillStyle = '#EA580C';
      ctx.fillRect(4, 4, 28, 16);
      ctx.fillRect(32, 6, 8, 4);
      ctx.fillRect(32, 14, 10, 4);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(4, 7, 18, 10);
      ctx.fillRect(22, 9, 8, 3);
      ctx.fillRect(22, 14, 6, 3);
      em.fillStyle = '#F97316';
      em.fillRect(6, 7, 16, 10);
    } else if (mode === 'patrol_tank') {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, 48, 24);
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(4, 8, 40, 4);
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(4, 13, 24, 3);
      em.fillStyle = '#22D3EE';
      em.fillRect(4, 8, 40, 4);
    } else {
      ctx.fillStyle = '#1E3A5F';
      ctx.fillRect(0, 0, 48, 24);
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, 44, 20);
      for (let x = 6; x < 42; x += 8) {
        ctx.fillStyle = '#5EEAD4';
        ctx.fillRect(x, 8, 5, 2);
        ctx.fillRect(x + 2, 6, 2, 12);
        ctx.fillRect(x, 14, 5, 2);
        em.fillStyle = '#38BDF8';
        em.fillRect(x, 6, 5, 12);
      }
    }
    return { map: canvasToPixelTexture(c), emissiveMap: canvasToPixelTexture(emC) };
  });
}
