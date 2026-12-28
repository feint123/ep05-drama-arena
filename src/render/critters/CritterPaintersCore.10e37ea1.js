/**
 * CritterPaintersCore (V36) — 44x44 网格 7 种核心生态生物（猫/柴犬/鸟/绿头鸭/锦鲤/九色灵鹿/红眼白兔）8 方向离散姿态像素绘制器
 *
 * 严格对标 Nano Banana Sheet 3（Rows 1, 2, 5 等 8 向生物参考表）：
 * - 精准区分 S（正面）、SE（3/4前斜双眼透视与斜向四爪）、E（正侧）、NE（3/4背斜后脑与耳背/角背，前景尾巴遮挡，绝无向后倒看的正面眼睛！）、N（正背）；
 * - 完整 4 相离散步态（`walk0`, `walk1`, `walk2`, `walk3`），远侧腿深色压暗区分前后层次。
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

// ==================== 1. 三花猫 / 橘白猫 (Sheet 3 Row 01) ====================

export function drawCatFrame(g, dna, view, pose) {
  const gy = 37;
  const isSit = pose === 'special';
  const { sA, sB, bob } = gait4(pose);
  const darkBase = shadeHex(dna.base, 0.76);

  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    const drawTail = () => {
      const wave = (pose === 'idle1' || pose === 'walk1') ? 1.8 : -1.2;
      for (let t = 0; t < 9; t++) {
        const tx = (isBack ? 22 : 27) + Math.round(Math.sin(t * 0.55 + wave) * 2.2);
        const ty = gy - 6 - t;
        rectPx(g, tx, ty, 2, 2, t > 5 ? dna.patch : dna.base);
      }
    };
    if (!isBack) drawTail();

    // Plump cat torso & chest/back patches
    ellipsePx(g, 22, gy - 6 + bob, 5.2, isSit ? 5.8 : 4.8, dna.base);
    if (!isBack) {
      ellipsePx(g, 22, gy - 5 + bob, 3.4, 3.6, dna.belly);
    } else {
      ellipsePx(g, 20, gy - 7 + bob, 2.4, 2.2, dna.patch);
      ellipsePx(g, 24, gy - 5 + bob, 2.2, 2.0, dna.patch2 || dna.patch);
    }
    rectPx(g, 18, gy - 3 + (sA < 0 ? -1 : 0), 2, 3, dna.belly);
    rectPx(g, 24, gy - 3 + (sB < 0 ? -1 : 0), 2, 3, dna.belly);

    // Sculpted round cat head + pointed calico ears
    const hy = gy - (isSit ? 14 : 12) + bob;
    ellipsePx(g, 22, hy, 5.6, 4.6, dna.base);
    ellipsePx(g, 19, hy - 2, 2.4, 1.8, dna.patch);
    ellipsePx(g, 25, hy - 2, 2.4, 1.8, dna.patch2 || dna.patch);
    rectPx(g, 17, hy - 6, 3, 4, dna.patch);
    rectPx(g, 25, hy - 6, 3, 4, dna.patch2 || dna.patch);

    if (!isBack) {
      setPx(g, 18, hy - 4, '#FDA4AF');
      setPx(g, 26, hy - 4, '#FDA4AF');
      ellipsePx(g, 22, hy + 1, 3.4, 2.4, dna.belly);
      if (pose !== 'idle1') {
        rectPx(g, 19, hy, 2, 2, dna.eye);
        setPx(g, 19, hy, '#FFFFFF');
        rectPx(g, 24, hy, 2, 2, dna.eye2 || dna.eye);
        setPx(g, 24, hy, '#FFFFFF');
      } else {
        rectPx(g, 19, hy + 1, 2, 1, '#1E293B');
        rectPx(g, 24, hy + 1, 2, 1, '#1E293B');
      }
      setPx(g, 22, hy + 2, dna.nose);
      if (dna.hasCollar) {
        rectPx(g, 19, hy + 4, 7, 1, dna.collarColor);
        setPx(g, 22, hy + 5, '#FACC15');
      }
    } else {
      drawTail(); // Tail in foreground on Rear N view (Sheet 3 Row 1 Col N)!
    }
    return;
  }

  const isSE = view === 'SE';
  const isNE = view === 'NE';
  const rFootY = isSE ? gy - 1 : gy;
  const fFootY = isNE ? gy - 1 : gy;

  // Far legs (shaded)
  if (!isSit) {
    rectPx(g, 16 + sB, rFootY - 4, 2, 4, darkBase);
    rectPx(g, 25 + sA, fFootY - 4, 2, 4, darkBase);
  }

  // S-curved expressive calico tail (in NE, drawn after torso so it sits in foreground left!)
  const drawSideTail = () => {
    const sw = (pose === 'idle1' || pose === 'walk1') ? 1.5 : -0.7;
    for (let t = 0; t < 9; t++) {
      const tx = 13 - Math.floor(t * 0.45) + Math.round(Math.sin(t * 0.6 + sw) * 1.5);
      const ty = (isNE ? gy - 5 : gy - 7) - t;
      rectPx(g, tx, ty, 2, 2, t >= 6 ? dna.patch : (t >= 3 ? (dna.patch2 || dna.base) : dna.base));
    }
  };
  if (!isNE) drawSideTail();

  // Plump body + calico patches
  const by = gy - 7 + bob;
  ellipsePx(g, 21, by, (isSE || isNE) ? 6.2 : 7.2, 4.0, dna.base);
  ellipsePx(g, 21, by + 2, 5.2, 1.8, dna.belly);
  ellipsePx(g, 18, by - 1, 2.4, 2.0, dna.patch);
  ellipsePx(g, 23, by - 1, 2.2, 2.0, dna.patch2 || dna.stripe);

  // Near legs with white socks
  if (!isSit) {
    rectPx(g, 18 + sA, rFootY - 4, 2, 3, dna.base);
    rectPx(g, 18 + sA, rFootY - 1, 2, 1, dna.belly);
    rectPx(g, 27 + sB, fFootY - 4, 2, 3, dna.base);
    rectPx(g, 27 + sB, fFootY - 1, 2, 1, dna.belly);
  } else {
    rectPx(g, 16, gy - 4, 5, 4, dna.base);
    rectPx(g, 25, gy - 5, 2, 5, dna.belly);
  }
  if (isNE) drawSideTail();

  // Head + ears (strictly back-of-head with NO front eyes in NE!)
  const hx = isSit ? 25 : (isSE ? 27 : isNE ? 26 : 28);
  const hy = gy - (isSit ? 14 : 12) + bob - (isNE ? 1 : 0);
  ellipsePx(g, hx, hy, 4.8, 4.2, dna.base);
  ellipsePx(g, hx - 2, hy - 2, 2.4, 2.0, dna.patch);
  rectPx(g, hx - 3, hy - 6, 2, 3, dna.patch);
  rectPx(g, hx + 1, hy - 6, 2, 3, dna.patch2 || dna.base);

  if (isNE) {
    // 3/4 Back-Right head: back of ears & calico crown patches, ZERO eyes!
    ellipsePx(g, hx + 1, hy - 1, 2.4, 2.2, dna.patch2 || dna.patch);
  } else {
    setPx(g, hx + 1, hy - 5, '#FDA4AF');
    ellipsePx(g, hx + 2, hy + 1, 2.8, 2.0, dna.belly);
    rectPx(g, hx + 1, hy, 2, 2, dna.eye);
    setPx(g, hx + 1, hy, '#FFFFFF');
    if (isSE) {
      setPx(g, hx + 4, hy, dna.eye2 || dna.eye);
    }
    setPx(g, hx + (isSE ? 3 : 4), hy + 1, dna.nose);
    if (dna.hasCollar) {
      rectPx(g, hx - 2, hy + 4, 5, 1, dna.collarColor);
      setPx(g, hx + 2, hy + 5, '#FACC15');
    }
  }
}

// ==================== 2. 元气赤柴 / 柯基猎犬 (Sheet 3 Row 02) ====================

export function drawDogFrame(g, dna, view, pose) {
  const gy = 38;
  const { sA, sB, bob } = gait4(pose);
  const legH = dna.legH || 5;
  const bodyY = gy - legH - 3 + bob;
  const darkBase = shadeHex(dna.base, 0.76);

  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    const wag = (pose === 'idle1' || pose === 'special' || pose === 'walk1') ? 1 : -1;
    if (!isBack) {
      ellipsePx(g, 26 + wag, bodyY - 3, 2.6, 2.6, dna.base);
      setPx(g, 26 + wag, bodyY - 3, dna.belly);
    }
    rectPx(g, 18, gy - legH + (sA < 0 ? -1 : 0), 2, legH, dna.base);
    rectPx(g, 24, gy - legH + (sB < 0 ? -1 : 0), 2, legH, dna.base);
    ellipsePx(g, 22, bodyY, 5.6, 4.8, dna.base);
    if (!isBack) ellipsePx(g, 22, bodyY + 1, 3.8, 3.4, dna.belly);

    const hy = bodyY - 6 + (pose === 'special' ? 2 : 0);
    ellipsePx(g, 22, hy, 5.4, 4.6, dna.base);
    rectPx(g, 17, hy - 6, 3, 3, dna.base);
    rectPx(g, 25, hy - 6, 3, 3, dna.base);
    if (!isBack) {
      ellipsePx(g, 22, hy + 1, 4.2, 2.6, dna.belly); // White Shiba urajiro cheeks!
      setPx(g, 19, hy - 1, dna.eye);
      setPx(g, 25, hy - 1, dna.eye);
      setPx(g, 19, hy - 2, '#FFFBEB');
      setPx(g, 25, hy - 2, '#FFFBEB');
      rectPx(g, 21, hy + 1, 3, 2, '#0F172A');
      if (pose === 'special' || pose === 'idle1') rectPx(g, 22, hy + 3, 2, 2, '#FB7185');
      rectPx(g, 18, hy + 4, 9, 1, dna.collar);
      setPx(g, 22, hy + 5, '#FACC15');
    } else {
      // Curled Shiba Donut Tail prominently centered on rear rump (Sheet 3 Row 2 Col N)!
      ellipsePx(g, 22 + wag, bodyY - 1, 3.4, 3.4, dna.base);
      ellipsePx(g, 22 + wag, bodyY, 2.0, 2.0, dna.belly);
      setPx(g, 22 + wag, bodyY - 1, darkBase);
    }
    return;
  }

  const isSE = view === 'SE';
  const isNE = view === 'NE';
  const wag = (pose === 'idle1' || pose === 'special' || pose === 'walk1') ? 1 : 0;

  // Far legs
  rectPx(g, 16 + sB, gy - legH - (isSE ? 1 : 0), 2, legH, darkBase);
  rectPx(g, 26 + sA, gy - legH - (isNE ? 1 : 0), 2, legH, darkBase);

  // Curled Shiba Donut Tail
  const drawDonutTail = () => {
    ellipsePx(g, 14, bodyY - 4 + wag, 3.2, 3.2, dna.base);
    ellipsePx(g, 14, bodyY - 4 + wag, 1.6, 1.6, dna.belly);
    setPx(g, 14, bodyY - 4 + wag, darkBase);
  };
  if (!isNE) drawDonutTail();

  ellipsePx(g, 21, bodyY, (isSE || isNE) ? 6.6 : 7.6, 4.2, dna.base);
  if (!isNE) ellipsePx(g, 23, bodyY + 2, 5.2, 2.0, dna.belly);

  // Near legs with white paws
  rectPx(g, 18 + sA, gy - legH, 2, legH, dna.base);
  setPx(g, 18 + sA, gy - 1, dna.belly);
  rectPx(g, 28 + sB, gy - legH, 2, legH, dna.base);
  setPx(g, 28 + sB, gy - 1, dna.belly);
  if (isNE) drawDonutTail();

  const hx = isSE ? 28 : isNE ? 27 : 29;
  const hy = bodyY - 5 + (pose === 'special' ? 2 : 0);
  ellipsePx(g, hx, hy, 4.8, 4.2, dna.base);
  rectPx(g, hx - 3, hy - 6, 2, 3, dna.base);
  rectPx(g, hx + 1, hy - 6, 2, 3, dna.base);

  if (!isNE) {
    rectPx(g, hx - 2, hy + 3, 5, 1, dna.collar);
    ellipsePx(g, hx + 3, hy + 1, 3.2, 2.2, dna.belly);
    setPx(g, hx + 5, hy, '#0F172A');
    setPx(g, hx + 2, hy - 1, dna.eye);
    setPx(g, hx + 2, hy - 2, '#FFFBEB');
    if (isSE) setPx(g, hx + 5, hy - 1, dna.eye);
    if (pose === 'special' || pose === 'idle1') rectPx(g, hx + 4, hy + 3, 2, 2, '#FB7185');
  }
}

// ==================== 3. 飞鸟 (麻雀/白鸽/夜鸦) ====================

export function drawBirdFrame(g, dna, view, pose) {
  const isFlyUp = pose === 'special' || pose === 'walk1';
  const isFlyDown = pose === 'walk2' || pose === 'walk3';
  const isFly = isFlyUp || isFlyDown;
  const gy = isFly ? 29 : 36;
  const peck = (!isFly && pose === 'idle1') ? 2 : 0;

  if (!isFly) {
    rectPx(g, 20, gy - 3, 1, 3, '#FB7185');
    rectPx(g, 24, gy - 3, 1, 3, '#FB7185');
  }

  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    if (isFly) {
      rectPx(g, 10, gy - (isFlyUp ? 12 : 5), 8, 3, dna.wing);
      rectPx(g, 26, gy - (isFlyUp ? 12 : 5), 8, 3, dna.wing);
    }
    ellipsePx(g, 22, gy - 6, 4.2, 4.2, dna.body);
    if (!isBack) ellipsePx(g, 22, gy - 5, 2.8, 3.0, dna.belly);
    ellipsePx(g, 22, gy - 11 + peck, 3.2, 3.0, dna.head);
    if (!isBack) {
      setPx(g, 20, gy - 11 + peck, dna.eye);
      setPx(g, 24, gy - 11 + peck, dna.eye);
      rectPx(g, 21, gy - 10 + peck, 2, 2, dna.beak);
    } else {
      rectPx(g, 20, gy - 3, 4, 3, dna.wing);
    }
    return;
  }

  const isNE = view === 'NE';
  rectPx(g, 13, gy - 6, 5, 2, dna.wing);
  ellipsePx(g, 21, gy - 6, 5.0, 3.6, dna.body);
  if (!isNE) ellipsePx(g, 22, gy - 5, 3.6, 2.0, dna.belly);

  if (isFlyUp) {
    rectPx(g, 18, gy - 15, 6, 8, dna.wing);
  } else if (isFlyDown) {
    rectPx(g, 18, gy - 4, 6, 5, dna.wing);
  } else {
    ellipsePx(g, 20, gy - 6, 3.6, 2.2, dna.wing);
  }

  const hx = 25 + peck;
  const hy = gy - 11 + peck;
  ellipsePx(g, hx, hy, 3.2, 2.9, dna.head);
  if (!isNE) {
    setPx(g, hx + 1, hy - 1, dna.eye);
    rectPx(g, hx + 3, hy, 3, 2, dna.beak);
  }
}

// ==================== 4. 绿头鸭 ====================

export function drawDuckFrame(g, dna, view, pose) {
  const gy = 35;
  const bob = (pose === 'walk1' || pose === 'walk3' || pose === 'idle1') ? -1 : 0;
  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    ellipsePx(g, 22, gy - 4 + bob, 5.2, 4.0, dna.body);
    if (!isBack) ellipsePx(g, 22, gy - 4 + bob, 3.8, 3.0, dna.breast);
    rectPx(g, 20, gy - 10 + bob, 4, 5, dna.head);
    ellipsePx(g, 22, gy - 11 + bob, 3.4, 2.8, dna.head);
    if (!isBack) {
      rectPx(g, 20, gy - 7 + bob, 4, 1, '#FFFFFF');
      rectPx(g, 20, gy - 10 + bob, 4, 2, dna.bill);
      setPx(g, 20, gy - 12 + bob, '#090D16');
      setPx(g, 24, gy - 12 + bob, '#090D16');
    } else {
      rectPx(g, 20, gy - 3 + bob, 4, 2, '#FFFFFF');
    }
    return;
  }
  const isNE = view === 'NE';
  rectPx(g, 13, gy - 6 + bob, 3, 2, '#FFFFFF');
  ellipsePx(g, 21, gy - 4 + bob, 6.4, 3.6, dna.body);
  rectPx(g, 19, gy - 5 + bob, 4, 2, dna.speculum);
  if (!isNE) ellipsePx(g, 25, gy - 4 + bob, 3.0, 2.8, dna.breast);
  rectPx(g, 25, gy - 8 + bob, 3, 1, '#FFFFFF');
  ellipsePx(g, 26, gy - 11 + bob, 3.2, 2.8, dna.head);
  if (!isNE) {
    setPx(g, 27, gy - 12 + bob, '#090D16');
    rectPx(g, 29, gy - 11 + bob, 4, 2, dna.bill);
  }
}

// ==================== 5. 锦鲤 ====================

export function drawKoiFrame(g, dna, view, pose) {
  const wave = (pose === 'walk0' || pose === 'idle1') ? -2 : (pose === 'walk2' ? 2 : 0);
  const cy = 24;
  if (view === 'S' || view === 'N') {
    const dir = view === 'S' ? 1 : -1;
    ellipsePx(g, 22, cy, 3.6, 7.5, dna.base);
    ellipsePx(g, 22, cy - dir * 2, 2.6, 2.6, dna.spot);
    rectPx(g, 16, cy, 3, 2, '#FFF1F2');
    rectPx(g, 25, cy, 3, 2, '#FFF1F2');
    rectPx(g, 20 + wave, cy - dir * 9, 4, 3, '#FDA4AF');
    if (view === 'S') {
      setPx(g, 20, cy + 5, '#090D16');
      setPx(g, 24, cy + 5, '#090D16');
    }
    return;
  }
  if (view === 'SE' || view === 'NE') {
    const slope = view === 'SE' ? 1 : -1; // SE swims down-right, NE swims up-right
    rectPx(g, 13, cy - slope * 5 + wave, 4, 3, '#FDA4AF');
    ellipsePx(g, 18, cy - slope * 3 + Math.round(wave * 0.4), 3.8, 2.4, dna.base);
    ellipsePx(g, 24, cy + slope * 2, 5.2, 3.4, dna.base);
    ellipsePx(g, 23, cy + slope * 1, 2.8, 2.2, dna.spot);
    ellipsePx(g, 19, cy - slope * 2, 2.0, 1.5, dna.spot2);
    rectPx(g, 25, cy + slope * 2 - 4, 3, 2, '#FFF1F2');
    rectPx(g, 20, cy + slope * 2 + 3, 3, 2, '#FFF1F2');
    if (view === 'SE') setPx(g, 27, cy + 3, '#090D16');
    return;
  }
  rectPx(g, 11, cy - 3 + wave, 4, 2, '#FDA4AF');
  rectPx(g, 11, cy + 1 + wave, 4, 2, '#FDA4AF');
  ellipsePx(g, 17, cy + Math.round(wave * 0.5), 4.0, 2.4, dna.base);
  ellipsePx(g, 24, cy, 5.8, 3.4, dna.base);
  ellipsePx(g, 23, cy - 1, 3.0, 2.2, dna.spot);
  ellipsePx(g, 18, cy + 1, 2.2, 1.6, dna.spot2);
  rectPx(g, 22, cy - 5, 4, 2, '#FFF1F2');
  rectPx(g, 24, cy + 3, 3, 2, '#FFF1F2');
  setPx(g, 28, cy - 1, '#090D16');
}

// ==================== 6. 九色灵鹿 (Sheet 3 Row 05) ====================

export function drawDeerFrame(g, dna, view, pose) {
  const gy = 39;
  const { sA, sB, bob } = gait4(pose);
  const graze = pose === 'special' ? 5 : 0;
  const darkBase = shadeHex(dna.base, 0.75);

  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    rectPx(g, 19, gy - 8 + (sA < 0 ? -1 : 0), 2, 8, dna.base);
    rectPx(g, 24, gy - 8 + (sB < 0 ? -1 : 0), 2, 8, dna.base);
    ellipsePx(g, 22, gy - 11 + bob, 5.0, 4.8, dna.base);
    if (!isBack) ellipsePx(g, 22, gy - 10 + bob, 3.0, 3.6, dna.belly);
    else ellipsePx(g, 22, gy - 11 + bob, 2.2, 2.6, '#FFFFFF'); // Fluffy white fawn tail on N!

    const hy = gy - 19 + graze + bob;
    rectPx(g, 21, hy + 2, 3, 5, dna.base);
    ellipsePx(g, 22, hy, 4.0, 3.4, dna.base);
    rectPx(g, 15, hy - 1, 3, 2, dna.base);
    rectPx(g, 27, hy - 1, 3, 2, dna.base);
    // Glowing cyan-jade branched antlers!
    rectPx(g, 17, hy - 8, 2, 5, dna.antler);
    rectPx(g, 15, hy - 7, 2, 2, dna.antler);
    rectPx(g, 26, hy - 8, 2, 5, dna.antler);
    rectPx(g, 28, hy - 7, 2, 2, dna.antler);
    if (!isBack) {
      setPx(g, 20, hy, '#0F172A');
      setPx(g, 24, hy, '#0F172A');
      setPx(g, 22, hy + 2, '#334155');
    }
    return;
  }

  const isSE = view === 'SE';
  const isNE = view === 'NE';
  rectPx(g, 16 + sB, gy - 8, 2, 8, darkBase);
  rectPx(g, 26 + sA, gy - 8, 2, 8, darkBase);

  if (!isNE) rectPx(g, 13, gy - 14 + bob, 3, 3, '#FFFFFF');
  ellipsePx(g, 22, gy - 11 + bob, (isSE || isNE) ? 6.6 : 7.6, 4.2, dna.base);
  // Star-spotted fawn coat
  for (const [sx, sy] of [[18, gy - 12], [21, gy - 13], [24, gy - 11], [19, gy - 10]]) {
    setPx(g, sx, sy + bob, dna.spot);
  }
  rectPx(g, 18 + sA, gy - 8, 2, 8, dna.base);
  rectPx(g, 28 + sB, gy - 8, 2, 8, dna.base);
  if (isNE) rectPx(g, 13, gy - 13 + bob, 3, 3, '#FFFFFF');

  const hx = 28 + Math.floor(graze * 0.4);
  const hy = gy - 20 + graze + bob;
  rectPx(g, 25, hy + 3, 3, 7, dna.base);
  ellipsePx(g, hx, hy, 4.0, 3.0, dna.base);
  rectPx(g, hx - 3, hy - 2, 2, 2, dna.base);
  // Glowing branched jade antlers
  rectPx(g, hx - 1, hy - 8, 2, 5, dna.antler);
  rectPx(g, hx - 3, hy - 7, 2, 2, dna.antler);
  rectPx(g, hx + 2, hy - 7, 2, 4, dna.antler);

  if (!isNE) {
    setPx(g, hx + 1, hy, '#0F172A');
    if (isSE) setPx(g, hx + 3, hy, '#0F172A');
    rectPx(g, hx + 3, hy + 1, 2, 2, dna.belly);
    setPx(g, hx + 4, hy + 1, '#334155');
  }
}

// ==================== 7. 404 红眼白兔 ====================

export function drawRabbitFrame(g, dna, view, pose) {
  const hop = (pose === 'walk1' || pose === 'walk3' || pose === 'special') ? -3 : 0;
  const gy = 36 + hop;
  const earTwitch = (pose === 'idle1' || pose === 'special') ? 1 : 0;

  if (view === 'S' || view === 'N') {
    const isBack = view === 'N';
    ellipsePx(g, 22, gy - 5, 4.8, 4.8, dna.base);
    rectPx(g, 19, gy - 17 + earTwitch, 2, 8, dna.base);
    rectPx(g, 24, gy - 18, 2, 9, dna.base);
    if (!isBack) {
      rectPx(g, 19, gy - 15 + earTwitch, 1, 5, dna.innerEar);
      rectPx(g, 24, gy - 16, 1, 6, dna.innerEar);
      setPx(g, 20, gy - 7, dna.eye);
      setPx(g, 24, gy - 7, dna.eye);
      setPx(g, 22, gy - 5, '#FDA4AF');
    } else {
      ellipsePx(g, 22, gy - 3, 2.4, 2.4, '#FFFFFF');
    }
    return;
  }

  const isNE = view === 'NE';
  if (!isNE) ellipsePx(g, 14, gy - 4, 2.2, 2.2, '#FFFFFF');
  rectPx(g, 16, gy - 3, 4, 3, dna.shadow);
  rectPx(g, 25, gy - 3, 2, 3, dna.base);
  ellipsePx(g, 21, gy - 5, 5.4, 4.0, dna.base);
  if (isNE) ellipsePx(g, 14, gy - 4, 2.4, 2.4, '#FFFFFF');

  const hx = 26;
  const hy = gy - 9;
  ellipsePx(g, hx, hy, 3.6, 3.4, dna.base);
  rectPx(g, hx - 2, hy - 9 + earTwitch, 2, 7, dna.base);
  rectPx(g, hx + 1, hy - 10, 2, 8, dna.base);
  if (!isNE) {
    setPx(g, hx + 1, hy - 7, dna.innerEar);
    setPx(g, hx + 2, hy - 1, dna.eye);
    setPx(g, hx + 4, hy, '#FDA4AF');
  }
}
