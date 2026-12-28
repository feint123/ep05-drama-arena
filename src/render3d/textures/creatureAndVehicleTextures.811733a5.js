/**
 * creatureAndVehicleTextures — 灵兽鳞甲/龟甲、动物毛色与载具车身/涂装像素贴图
 */
import { makePixelCanvas, canvasToPixelTexture, cachedTex } from './pixelTexCore.843f3f56.js';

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
