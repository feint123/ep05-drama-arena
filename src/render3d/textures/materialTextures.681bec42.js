/**
 * materialTextures — 通用 16px/m 像素建筑与表面材质贴图（木纹/金属/雕石/织物/地板/屋瓦/砖墙/货架）
 */
import { makePixelCanvas, canvasToPixelTexture, cachedTex } from './pixelTexCore.843f3f56.js';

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

/** 16px/m 室内地板像素贴图（支持：便利店棋盘砖、木地板、榻榻米草席、锻造玄武石、皇室红毯、深海夜光砖、豪门大理石、白玉砖、复古水磨石、电玩霓虹砖） */
export function createInteriorFloorTexture(style = 'checker', repeatX = 3, repeatY = 2) {
  return cachedTex(`intfloor_${style}_${repeatX}_${repeatY}`, () => {
    const { c, ctx } = makePixelCanvas(32, 32);
    if (style === 'wood') {
      ctx.fillStyle = '#7E4D2F';
      ctx.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 8) {
        ctx.fillStyle = '#56311A';
        ctx.fillRect(0, y + 7, 32, 1);
        ctx.fillRect((y * 3) % 28, y, 1, 8);
        ctx.fillStyle = '#9D6541';
        ctx.fillRect(4, y + 2, 10, 2);
      }
    } else if (style === 'tatami') {
      ctx.fillStyle = '#8FA365';
      ctx.fillRect(0, 0, 32, 32);
      for (let y = 2; y < 30; y += 4) {
        ctx.fillStyle = (y % 8 === 2) ? '#A3B876' : '#7B8F54';
        ctx.fillRect(2, y, 28, 2);
      }
      ctx.fillStyle = '#293D2B';
      ctx.fillRect(0, 0, 32, 2);
      ctx.fillRect(0, 30, 32, 2);
      ctx.fillRect(0, 0, 2, 32);
      ctx.fillRect(30, 0, 2, 32);
      ctx.fillStyle = '#B45309';
      ctx.fillRect(1, 1, 30, 1);
    } else if (style === 'slate_forge') {
      ctx.fillStyle = '#272B36';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#171A22';
      ctx.fillRect(0, 15, 32, 2);
      ctx.fillRect(15, 0, 2, 32);
      ctx.fillStyle = '#3B4252';
      ctx.fillRect(2, 2, 11, 2);
      ctx.fillRect(18, 18, 11, 2);
      ctx.fillStyle = '#EA580C';
      ctx.fillRect(15, 15, 2, 2);
    } else if (style === 'carpet_royal') {
      ctx.fillStyle = '#7F1D1D';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(3, 3, 26, 26);
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, 24, 24);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(14, 14, 4, 4);
    } else if (style === 'aqua_tile') {
      ctx.fillStyle = '#0F293A';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#153B52';
      ctx.fillRect(1, 1, 14, 14);
      ctx.fillRect(17, 17, 14, 14);
      ctx.fillStyle = '#164E63';
      ctx.fillRect(17, 1, 14, 14);
      ctx.fillRect(1, 17, 14, 14);
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(15, 15, 2, 2);
    } else if (style === 'neon_arcade') {
      ctx.fillStyle = '#1A1633';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#251F47';
      ctx.fillRect(2, 2, 12, 12);
      ctx.fillRect(18, 18, 12, 12);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(0, 15, 32, 1);
      ctx.fillStyle = '#F472B6';
      ctx.fillRect(15, 0, 1, 32);
    } else if (style === 'jade') {
      ctx.fillStyle = '#CFE0DC';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#92B8B1';
      ctx.fillRect(0, 15, 32, 2);
      ctx.fillRect(15, 0, 2, 32);
      ctx.fillStyle = '#ECFEFF';
      ctx.fillRect(2, 2, 11, 2);
      ctx.fillRect(18, 18, 11, 2);
    } else if (style === 'marble_gold') {
      ctx.fillStyle = '#EFE5D1';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#CBB795';
      ctx.fillRect(0, 15, 32, 2);
      ctx.fillRect(15, 0, 2, 32);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(14, 14, 4, 4);
    } else if (style === 'terrazzo') {
      ctx.fillStyle = '#2E3646';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#1B202B';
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
      ctx.fillStyle = '#DFDBD2';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#C9C3B8';
      ctx.fillRect(16, 0, 16, 16);
      ctx.fillRect(0, 16, 16, 16);
      ctx.fillStyle = '#9E978B';
      ctx.fillRect(0, 15, 32, 1);
      ctx.fillRect(15, 0, 1, 32);
    }
    return canvasToPixelTexture(c, { repeatX, repeatY });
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

/** Generates stocked supermarket / library / apothecary / vinyl shelf front pixel texture. */
export function createShelfTexture(style = 'market') {
  return cachedTex(`shelf_${style}`, () => {
    const { c, ctx } = makePixelCanvas(64, 64);
    ctx.fillStyle = style === 'scrolls' ? '#3E2415' : style === 'herbs' ? '#2A3B32' : style === 'records' ? '#1E1B38' : '#1E293B';
    ctx.fillRect(0, 0, 64, 64);
    const items = style === 'scrolls'
      ? ['#FDE68A', '#38BDF8', '#5EEAD4', '#F472B6', '#F8FAFC']
      : style === 'herbs'
        ? ['#6EE7B7', '#D97706', '#99F6E4', '#FDE047', '#A7F3D0']
        : style === 'records'
          ? ['#F472B6', '#38BDF8', '#A855F7', '#FACC15', '#22D3EE']
          : ['#EF4444', '#FACC15', '#38BDF8', '#22C55E', '#F472B6', '#FB923C'];
    for (let row = 0; row < 4; row++) {
      const sy = 4 + row * 15;
      ctx.fillStyle = (style === 'scrolls' || style === 'herbs') ? '#78472A' : '#94A3B8';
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


/** Generates crisp 16px/m pixel-art brick/masonry/stone texture for 3D building walls, parapets & pillars. */
export function createMasonrySideTexture(baseHex = '#475569', repeatX = 2, repeatY = 2) {
  return cachedTex(`masonry_v40_${baseHex}_${repeatX}_${repeatY}`, () => {
    const W = 64;
    const H = 64;
    const { c, ctx } = makePixelCanvas(W, H);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, W, H);

    // Rich 16-bit pixel running-bond brick / dressed stone courses with per-brick shade variation & crisp bevels
    for (let y = 0; y < H; y += 8) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(0, y, W, 1);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.25)';
      ctx.fillRect(0, y + 7, W, 1);
      const off = ((y >> 3) % 2) * 8;
      for (let x = 0; x < W; x += 16) {
        const bx = (x + off) % W;
        ctx.fillStyle = 'rgba(9, 13, 22, 0.22)';
        ctx.fillRect(bx, y, 1, 7);
        const v = ((bx * 17 + y * 31) >>> 0) % 5;
        if (v === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
          ctx.fillRect((bx + 2) % W, y + 1, 11, 5);
        } else if (v === 1) {
          ctx.fillStyle = 'rgba(9, 13, 22, 0.13)';
          ctx.fillRect((bx + 2) % W, y + 2, 11, 4);
        }
        // Subtle 1px pixel stone chisel speck
        if (v === 2) {
          ctx.fillStyle = 'rgba(9, 13, 22, 0.18)';
          ctx.fillRect((bx + 6) % W, y + 4, 2, 1);
        }
      }
    }
    return canvasToPixelTexture(c, { repeatX, repeatY });
  });
}

