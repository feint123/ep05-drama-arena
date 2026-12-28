/**
 * CritterPaintersWild (V36) — 44x44 网格 9 种奇幻/野外生态生物（卡皮巴拉/小浣熊狸猫/404提灯幽猫/花栗鼠/灵蝶/青蛙金蟾/小刺猬/火冰灵狐幼崽/瑶池灵露团）8 方向离散像素绘制器
 *
 * 严格对标 Nano Banana Sheet 3（Rows 3, 4, 6 等 8 向参考表）：
 * - 彻底修正 `NE`（背右斜）与 `N`（正背）透视：`NE` 与 `N` 只绘后脑/背纹/后耳与前景尾巴/灯笼遮挡，绝不向后画出正面双眼！
 * - 支持完整 4 相离散步态（`walk0`, `walk1`, `walk2`, `walk3`）。
 */
import { setPx, rectPx, ellipsePx } from './CritterPixelGrid.04ea37d0.js';

function shadeHex(hex, factor) {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return hex || '#334155';
  const r = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function gait4(pose) {
  if (pose === 'walk0') return { sA: 2, sB: -2, bob: 0 };
  if (pose === 'walk1') return { sA: 0, sB: 0, bob: -1 };
  if (pose === 'walk2') return { sA: -2, sB: 2, bob: 0 };
  if (pose === 'walk3') return { sA: 0, sB: 0, bob: -1 };
  return { sA: 0, sB: 0, bob: pose === 'idle1' ? -1 : 0 };
}

// ==================== 1. 佛系顶橘卡皮巴拉 (Sheet 3 Row 03) ====================

export function drawCapybaraFrame(g, dna, view, pose) {
  const gy = 37;
  const { sA, sB, bob } = gait4(pose);
  const darkCol = shadeHex(dna.base, 0.74);

  const drawTangerine = (ox, oy) => {
    ellipsePx(g, ox, oy, 2.2, 1.8, '#F97316');
    setPx(g, ox - 1, oy, '#FDBA74');
    setPx(g, ox, oy - 2, '#22C55E');
  };

  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    rectPx(g, 18, gy - 3 + (sA < 0 ? -1 : 0), 2, 3, dna.snout);
    rectPx(g, 24, gy - 3 + (sB < 0 ? -1 : 0), 2, 3, dna.snout);
    ellipsePx(g, 22, gy - 7 + bob, 6.4, 5.8, dna.base);

    const hy = gy - 12 + bob;
    ellipsePx(g, 22, hy, 5.0, 4.4, dna.base);
    rectPx(g, 17, hy - 3, 2, 2, dna.snout);
    rectPx(g, 25, hy - 3, 2, 2, dna.snout);
    drawTangerine(22, hy - 5 + (pose === 'special' ? -1 : 0));

    if (!isBack) {
      // Iconic boxy vertical muzzle & nostrils + chill zen eyes (Sheet 3 Row 3 Col S)!
      rectPx(g, 20, hy - 1, 5, 5, dna.snout);
      setPx(g, 21, hy, '#090D16');
      setPx(g, 23, hy, '#090D16');
      rectPx(g, 22, hy + 1, 1, 3, '#090D16');
      rectPx(g, 18, hy - 1, 2, 1, '#090D16');
      rectPx(g, 25, hy - 1, 2, 1, '#090D16');
    }
    return;
  }

  const isSE = view === 'SE';
  const isNE = view === 'NE';
  rectPx(g, 15 + sB, gy - 3, 2, 3, darkCol);
  rectPx(g, 24 + sA, gy - 3, 2, 3, darkCol);
  ellipsePx(g, 21, gy - 7 + bob, (isSE || isNE) ? 6.8 : 7.8, 5.0, dna.base);
  rectPx(g, 17 + sA, gy - 3, 2, 3, dna.snout);
  rectPx(g, 26 + sB, gy - 3, 2, 3, dna.snout);

  const hx = isSE ? 27 : isNE ? 26 : 28;
  const hy = gy - 11 + bob;
  ellipsePx(g, hx, hy, 4.8, 4.0, dna.base);
  rectPx(g, hx - 3, hy - 4, 2, 2, dna.snout);
  drawTangerine(hx - 1, hy - 5 + (pose === 'special' ? -1 : 0));

  if (!isNE) {
    // Boxy blunt capybara snout & half-closed zen line eye (Sheet 3 Row 3 Col SE & E)!
    rectPx(g, hx + 1, hy - 2, 5, 5, dna.base);
    rectPx(g, hx + 3, hy - 1, 3, 4, dna.snout);
    rectPx(g, hx, hy - 1, 2, 1, '#090D16');
    setPx(g, hx + 5, hy, '#090D16');
  }
}

// ==================== 2. 干脆面小浣熊 / 招财狸猫 (Sheet 3 Row 04) ====================

export function drawTanukiFrame(g, dna, view, pose) {
  const gy = 37;
  const { sA, sB, bob } = gait4(pose);

  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    if (!isBack) {
      ellipsePx(g, 28, gy - 6 + bob, 3.6, 2.6, dna.base);
      rectPx(g, 27, gy - 7 + bob, 1, 4, dna.ring);
      rectPx(g, 29, gy - 7 + bob, 1, 4, dna.ring);
    }
    rectPx(g, 18, gy - 3 + (sA < 0 ? -1 : 0), 2, 3, dna.mask);
    rectPx(g, 24, gy - 3 + (sB < 0 ? -1 : 0), 2, 3, dna.mask);
    ellipsePx(g, 22, gy - 6 + bob, 5.6, 4.6, dna.base);

    const hy = gy - 11 + bob;
    ellipsePx(g, 22, hy, 5.2, 4.2, dna.base);
    rectPx(g, 17, hy - 5, 2, 3, dna.mask);
    rectPx(g, 26, hy - 5, 2, 3, dna.mask);

    if (!isBack) {
      // Bandit eye mask + white muzzle!
      ellipsePx(g, 19, hy, 2.2, 1.6, dna.mask);
      ellipsePx(g, 25, hy, 2.2, 1.6, dna.mask);
      setPx(g, 19, hy, '#FFFFFF');
      setPx(g, 25, hy, '#FFFFFF');
      ellipsePx(g, 22, hy + 2, 2.6, 1.8, dna.muzzle);
      setPx(g, 22, hy + 1, '#090D16');
    } else {
      // Plump striped tail centered in foreground on N (Sheet 3 Row 4 Col N)!
      ellipsePx(g, 22, gy - 4 + bob, 3.6, 3.4, dna.base);
      ellipsePx(g, 22, gy - 4 + bob, 2.2, 2.2, dna.ring);
    }
    return;
  }

  const isSE = view === 'SE';
  const isNE = view === 'NE';
  const drawStripedTail = () => {
    ellipsePx(g, 13, gy - 7 + bob, 4.4, 2.8, dna.base);
    rectPx(g, 11, gy - 9 + bob, 1, 5, dna.ring);
    rectPx(g, 14, gy - 9 + bob, 1, 5, dna.ring);
  };
  if (!isNE) drawStripedTail();

  rectPx(g, 17 + sA, gy - 3, 2, 3, dna.mask);
  rectPx(g, 26 + sB, gy - 3, 2, 3, dna.mask);
  ellipsePx(g, 22, gy - 7 + bob, (isSE || isNE) ? 5.8 : 6.6, 4.4, dna.base);
  if (isNE) drawStripedTail();

  const hx = isSE ? 27 : isNE ? 26 : 28;
  const hy = gy - 11 + bob;
  ellipsePx(g, hx, hy, 4.6, 3.8, dna.base);
  rectPx(g, hx - 3, hy - 5, 2, 2, dna.mask);
  rectPx(g, hx + 1, hy - 5, 2, 2, dna.mask);

  if (!isNE) {
    ellipsePx(g, hx + 1, hy, 2.4, 1.6, dna.mask);
    setPx(g, hx + 1, hy, '#FFFFFF');
    if (isSE) {
      ellipsePx(g, hx + 4, hy, 1.8, 1.5, dna.mask);
      setPx(g, hx + 4, hy, '#FFFFFF');
    }
    rectPx(g, hx + 3, hy + 1, 3, 2, dna.muzzle);
    setPx(g, hx + 5, hy + 1, '#090D16');
  }
}

// ==================== 3. 404 提灯幽灵猫 (Sheet 3 Row 06) ====================

export function drawLampCatFrame(g, dna, view, pose) {
  const gy = 37;
  const { sA, sB, bob } = gait4(pose);
  const swing = (pose === 'idle1' || pose === 'special' || pose === 'walk1') ? -1 : 0;

  const drawSpiritLantern = (lx, ly) => {
    rectPx(g, lx, ly - 1, 3, 1, '#090D16');
    ellipsePx(g, lx + 1, ly + 2, 2.6, 3.0, dna.lamp);
    rectPx(g, lx + 1, ly + 1, 2, 3, '#FFFFFF');
    rectPx(g, lx, ly + 5, 3, 1, '#090D16');
  };

  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    const drawHookTail = () => {
      const tx = isBack ? 25 : 27;
      rectPx(g, tx, gy - 16 + bob, 2, 10, dna.base);
      rectPx(g, tx, gy - 17 + bob, 5, 2, dna.base);
      drawSpiritLantern(tx + 3, gy - 14 + bob + swing);
    };
    if (!isBack) drawHookTail();

    rectPx(g, 19, gy - 4 + (sA < 0 ? -1 : 0), 2, 4, dna.shade);
    rectPx(g, 24, gy - 4 + (sB < 0 ? -1 : 0), 2, 4, dna.shade);
    ellipsePx(g, 22, gy - 7 + bob, 5.0, 4.4, dna.base);

    const hy = gy - 12 + bob;
    ellipsePx(g, 22, hy, 5.2, 4.2, dna.base);
    rectPx(g, 17, hy - 6, 3, 4, dna.base);
    rectPx(g, 25, hy - 6, 3, 4, dna.base);
    if (!isBack) {
      rectPx(g, 19, hy, 2, 2, dna.eye);
      rectPx(g, 24, hy, 2, 2, dna.eye);
    } else {
      drawHookTail();
    }
    return;
  }

  const isSE = view === 'SE';
  const isNE = view === 'NE';
  const drawSideHookTail = () => {
    const lx = isNE ? 31 : 11;
    const stemX = isNE ? 29 : 14;
    // Wait: keep tail consistently on rear (-X left) so mirrorX handles W/NW/SW cleanly!
    void lx;
    void stemX;
    rectPx(g, 14, gy - 17 + bob, 2, 11, dna.base);
    rectPx(g, 10, gy - 18 + bob, 5, 2, dna.base);
    drawSpiritLantern(9, gy - 15 + bob + swing);
  };
  if (!isNE) drawSideHookTail();

  rectPx(g, 18 + sA, gy - 4, 2, 4, dna.shade);
  rectPx(g, 26 + sB, gy - 4, 2, 4, dna.base);
  ellipsePx(g, 22, gy - 7 + bob, (isSE || isNE) ? 5.6 : 6.4, 3.8, dna.base);
  if (isNE) drawSideHookTail();

  const hx = isSE ? 27 : isNE ? 26 : 28;
  const hy = gy - 12 + bob;
  ellipsePx(g, hx, hy, 4.4, 3.8, dna.base);
  rectPx(g, hx - 3, hy - 6, 2, 3, dna.base);
  rectPx(g, hx + 1, hy - 6, 2, 3, dna.base);
  if (!isNE) {
    rectPx(g, hx + 1, hy, 2, 2, dna.eye);
    if (isSE) setPx(g, hx + 4, hy, dna.eye);
  }
}

// ==================== 4. 松果花栗鼠 ====================

export function drawSquirrelFrame(g, dna, view, pose) {
  const hop = (pose === 'walk1' || pose === 'walk3') ? -2 : 0;
  const gy = 36 + hop;
  const isNE = view === 'NE';
  const isBack = view === 'N';

  const drawFluffyTail = () => {
    const tx = (view === 'S' || view === 'N') ? (isBack ? 22 : 26) : 14;
    ellipsePx(g, tx, gy - 10, 4.2, 6.2, dna.base);
    ellipsePx(g, tx - 1, gy - 13, 2.8, 2.8, dna.tailHi);
  };
  if (!isBack && !isNE) drawFluffyTail();

  ellipsePx(g, 22, gy - 6, 4.4, 4.4, dna.base);
  if (!isBack && !isNE) ellipsePx(g, 23, gy - 5, 2.6, 3.0, dna.belly);
  else rectPx(g, 21, gy - 9, 2, 5, dna.stripe);

  if (isBack || isNE) drawFluffyTail();

  const hx = (view === 'S' || view === 'N') ? 22 : 26;
  const hy = gy - 11;
  ellipsePx(g, hx, hy, 3.4, 3.0, dna.base);
  rectPx(g, hx - 2, hy - 4, 2, 2, dna.base);
  rectPx(g, hx + 1, hy - 4, 2, 2, dna.base);
  if (!isBack && !isNE) {
    setPx(g, hx + (view === 'S' ? -1 : 1), hy, '#090D16');
    if (view === 'S') setPx(g, hx + 1, hy, '#090D16');
    if (pose === 'special') {
      rectPx(g, hx + 2, hy + 1, 3, 3, '#D97706');
      rectPx(g, hx + 2, hy, 3, 1, '#78350F');
    }
  }
}

// ==================== 5. 幻彩灵蝶 ====================

export function drawButterflyFrame(g, dna, view, pose) {
  const cy = 23 + (pose === 'walk1' || pose === 'idle1' ? -2 : (pose === 'walk2' ? 1 : 0));
  const halfFlap = (pose === 'walk1' || pose === 'walk3' || pose === 'special');
  if (view === 'E') {
    // Side profile butterfly: swept-back monarch forewing + hindwing above slender tilted thorax & antennae!
    const wy = halfFlap ? cy - 6 : cy - 3;
    ellipsePx(g, 20, wy, 5.2, halfFlap ? 5.6 : 4.2, dna.wing);
    ellipsePx(g, 17, wy + 5, 3.8, 3.2, dna.wing2);
    setPx(g, 18, wy - 2, dna.dot);
    setPx(g, 21, wy, dna.dot);
    rectPx(g, 20, cy + 1, 7, 2, dna.rim);
    setPx(g, 27, cy - 1, dna.rim);
    setPx(g, 28, cy - 2, dna.rim);
    return;
  }
  const isDiag = view === 'SE' || view === 'NE';
  const leftSpan = halfFlap ? 5.0 : (isDiag ? 8.0 : 7.4);
  const rightSpan = halfFlap ? 4.2 : (isDiag ? 5.6 : 7.4);
  ellipsePx(g, 22 - leftSpan * 0.62, cy - 3, leftSpan * 0.58, 4.8, dna.wing);
  ellipsePx(g, 22 + rightSpan * 0.62, cy - 3, rightSpan * 0.58, 4.4, dna.wing);
  ellipsePx(g, 22 - leftSpan * 0.48, cy + 3, leftSpan * 0.45, 3.4, dna.wing2);
  ellipsePx(g, 22 + rightSpan * 0.48, cy + 3, rightSpan * 0.45, 3.2, dna.wing2);
  setPx(g, Math.round(22 - leftSpan * 0.65), cy - 4, dna.dot);
  setPx(g, Math.round(22 + rightSpan * 0.65), cy - 4, dna.dot);
  rectPx(g, 22, cy - 5, 1, 9, dna.rim);
  if (view !== 'N') {
    setPx(g, 20, cy - 7, dna.rim);
    setPx(g, 24, cy - 7, dna.rim);
  } else {
    setPx(g, 21, cy - 6, dna.rim);
    setPx(g, 23, cy - 6, dna.rim);
  }
}

// ==================== 6. 荷叶青蛙 / 招财金蟾 ====================

export function drawFrogFrame(g, dna, view, pose) {
  const hop = (pose === 'walk1' || pose === 'walk3') ? -4 : 0;
  const gy = 36 + hop;
  const isBack = view === 'N';
  const isNE = view === 'NE';

  rectPx(g, 16, gy - 2, 3, 2, dna.back);
  rectPx(g, 25, gy - 2, 3, 2, dna.back);
  ellipsePx(g, 22, gy - 5, 5.4, 4.0, dna.base);
  if (!isBack && !isNE) ellipsePx(g, 23, gy - 4, 3.6, 2.4, dna.belly);

  const hx = (view === 'S' || view === 'N') ? 22 : 25;
  ellipsePx(g, hx, gy - 8, 4.0, 2.8, dna.base);
  rectPx(g, hx - 3, gy - 11, 2, 2, isBack || isNE ? dna.base : '#FFFFFF');
  rectPx(g, hx + 1, gy - 11, 2, 2, isBack || isNE ? dna.base : '#FFFFFF');
  if (!isBack && !isNE) {
    setPx(g, hx - 2, gy - 10, dna.eye);
    setPx(g, hx + 2, gy - 10, dna.eye);
    if (pose === 'special') {
      ellipsePx(g, hx + (view === 'S' ? 0 : 2), gy - 5, 3.2, 2.6, dna.sac);
    }
  }
}

// ==================== 7. 刺球小刺猬 ====================

export function drawHedgehogFrame(g, dna, view, pose) {
  const gy = 36;
  if (pose === 'special') {
    ellipsePx(g, 22, gy - 6, 5.8, 5.6, dna.quill);
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      setPx(g, 22 + Math.cos(ang) * 6.2, gy - 6 + Math.sin(ang) * 6.0, dna.quillHi);
    }
    return;
  }
  const { sA, sB } = gait4(pose);
  const isBack = view === 'N';
  const isNE = view === 'NE';

  rectPx(g, 18 + Math.sign(sA), gy - 2, 2, 2, dna.face);
  rectPx(g, 24 + Math.sign(sB), gy - 2, 2, 2, dna.face);
  ellipsePx(g, 21, gy - 6, 6.0, 4.6, dna.quill);
  for (let sx = 16; sx <= 25; sx += 2) {
    setPx(g, sx, gy - 9, dna.quillHi);
    setPx(g, sx + 1, gy - 7, dna.quillHi);
  }
  if (!isBack && !isNE) {
    const fx = view === 'S' ? 22 : 27;
    ellipsePx(g, fx, gy - 5, 3.0, 2.4, dna.face);
    setPx(g, fx + (view === 'S' ? -1 : 1), gy - 6, '#090D16');
    setPx(g, fx + (view === 'S' ? 0 : 3), gy - 5, dna.nose);
  }
}

// ==================== 8. 赤焰 / 冰晶灵狐幼崽 ====================

export function drawFoxCubFrame(g, dna, view, pose) {
  const hop = (pose === 'walk1' || pose === 'walk3' || pose === 'special') ? -2 : 0;
  const gy = 36 + hop;
  const { sA, sB } = gait4(pose);
  const isBack = view === 'N';
  const isNE = view === 'NE';

  const drawTwinTail = () => {
    const tx = (view === 'S' || view === 'N') ? (isBack ? 22 : 16) : 14;
    ellipsePx(g, tx, gy - 7, 4.2, 3.0, dna.base);
    ellipsePx(g, tx - 2, gy - 9, 2.4, 2.4, dna.tip);
  };
  if (!isBack && !isNE) drawTwinTail();

  rectPx(g, 19 + Math.sign(sA), gy - 3, 2, 3, dna.accent);
  rectPx(g, 24 + Math.sign(sB), gy - 3, 2, 3, dna.accent);
  ellipsePx(g, 22, gy - 6, 4.8, 3.6, dna.base);
  if (isBack || isNE) drawTwinTail();

  const hx = (view === 'S' || view === 'N') ? 22 : 26;
  const hy = gy - 10;
  ellipsePx(g, hx, hy, 4.0, 3.2, dna.base);
  rectPx(g, hx - 3, hy - 6, 2, 4, dna.accent);
  setPx(g, hx - 3, hy - 6, dna.tip);
  rectPx(g, hx + 2, hy - 6, 2, 4, dna.accent);
  setPx(g, hx + 3, hy - 6, dna.tip);

  if (!isBack && !isNE) {
    ellipsePx(g, hx + (view === 'S' ? 0 : 1), hy + 1, 2.4, 1.6, dna.tip);
    setPx(g, hx - 1, hy, dna.eye);
    setPx(g, hx + 2, hy, dna.eye);
  }
}

// ==================== 9. 瑶池灵露果冻团 ====================

export function drawSlimeFrame(g, dna, view, pose) {
  const stretch = (pose === 'walk1' || pose === 'walk3' || pose === 'special');
  const squash = pose === 'walk2';
  const rx = stretch ? 4.8 : (squash ? 7.0 : 5.8);
  const ry = stretch ? 6.2 : (squash ? 3.8 : 5.0);
  const gy = 36 + (stretch ? -3 : 0);
  const isBack = view === 'N';
  const isNE = view === 'NE';

  ellipsePx(g, 22, gy - ry, rx, ry, dna.shade);
  ellipsePx(g, 22, gy - ry - 0.5, rx - 0.8, ry - 0.8, dna.base);
  ellipsePx(g, 20, gy - ry - 1.5, 2.0, 1.5, dna.core);
  if (!isBack && !isNE) {
    const ex = view === 'S' ? 20 : 22;
    rectPx(g, ex, gy - ry, 1, 2, '#090D16');
    rectPx(g, ex + 3, gy - ry, 1, 2, '#090D16');
    setPx(g, ex - 1, gy - ry + 2, '#FDA4AF');
    setPx(g, ex + 4, gy - ry + 2, '#FDA4AF');
  }
}
