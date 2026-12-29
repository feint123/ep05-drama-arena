/**
 * architectureTextures — 建筑立面、霓虹招牌、室内墙体、八卦仙坛及城市/404 设施像素贴图
 */
import { makePixelCanvas, canvasToPixelTexture, cachedTex } from './pixelTexCore.843f3f56.js';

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

    // Upper floor wall (`mode === 'upper'` or `'full'`):
    // Pure 16-bit architectural dressed stone / brick courses, corner quoins & pilaster joints!
    // (ZERO baked 2D windows here so 3D CGA modular windows, balconies & oriels NEVER overlap 2D window art!)
    const baseWall = b.wall || (isPagoda ? '#EFE7D6' : isHorror ? '#334155' : '#DDD5C7');
    const trimCol = b.trim || (isPagoda ? '#991B1B' : isHorror ? '#1E293B' : '#64748B');
    ctx.fillStyle = baseWall;
    ctx.fillRect(0, 0, W, H);

    // 16-bit horizontal ashlar / brick courses with 1px top highlight & 1px mortar shadow
    for (let y = 6; y < H - 4; y += 8) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(6, y + 1, W - 12, 1);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.18)';
      ctx.fillRect(6, y, W - 12, 1);
      const rowIdx = (y / 8) | 0;
      const xOffset = (rowIdx % 2) * 12;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.12)';
      for (let x = 14 + xOffset; x < W - 10; x += 24) {
        ctx.fillRect(x, y + 1, 1, 7);
      }
      if (isHorror && rowIdx % 2 === 1) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.fillRect(18 + ((rowIdx * 17) % 64), y + 2, 10, 4);
      }
    }

    // Interlocking 16-bit corner quoin stones (`隅石`) & top/bottom cornice trim bands
    for (let y = 4; y < H - 4; y += 8) {
      const longQuoin = ((y / 8) | 0) % 2 === 0;
      const qw = longQuoin ? 9 : 6;
      ctx.fillStyle = trimCol;
      ctx.fillRect(0, y, qw, 7);
      ctx.fillRect(W - qw, y, qw, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(1, y, qw - 2, 1);
      ctx.fillRect(W - qw + 1, y, qw - 2, 1);
    }
    ctx.fillStyle = trimCol;
    ctx.fillRect(0, 0, W, 5);
    ctx.fillRect(0, H - 4, W, 4);

    if (isPagoda) {
      ctx.fillStyle = '#7F1D1D';
      ctx.fillRect(6, 5, W - 12, 4);
      ctx.fillRect(6, Math.floor(H * 0.5) - 2, W - 12, 4);
      ctx.fillStyle = '#D97706';
      for (let x = 12; x < W - 12; x += 16) {
        ctx.fillRect(x, 6, 6, 2);
        ctx.fillRect(x, Math.floor(H * 0.5) - 1, 6, 2);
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

