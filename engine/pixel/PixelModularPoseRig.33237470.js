/**
 * PixelModularPoseRig (V14 — 纯正像素风2D布料光栅化 + 次像素/次级生动动画 + 弓箭/枪械远程动作库)
 *
 * 融合技术方案与学术/开源参考：
 * 1. 100% 整数像素网格布料与飘带光栅化：将 2D Verlet/PBD 布料（`ClothPanelGrid`）与丝带（`ModularRibbonStrip`）
 *    全部光栅化至与角色严格 1:1 对齐的整数 `PixelGrid`，带 Bayer 2×2 褶皱抖动、1px 折痕、1px 金边/破口与统一 1px `#090D16` 像素描边。
 * 2. 次像素动画（Sub-pixel Animation）+ 次级微动态（Secondary Pixel Life）：参考《合金弹头》《蔚蓝》像素技法，
 *    实现 4 相位次像素呼吸亮边推移（肩线/发顶/腰带）、眼部反光、兵器流光、迈步 1px 扬尘与开火跳壳黄铜弹壳。
 * 3. 全武器 × 远程 × Boss 动作库：新增弓箭/灵弓(4招)、手枪/双枪(4招)、步枪/霰弹枪(4招) 及其专属像素武器、星芒枪口焰与箭雨。
 */

import { PixelGrid, makeWhiteSilhouette } from '../render/PixelGrid.99df3258.js';
import { PixelHairSystem } from './PixelHairSystem.56aa0bd9.js';
import { resolveViewDirection } from './PixelAnimationLibrary.059057e3.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function shadeHex(hex, factor) {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return hex || '#334155';
  const r = clamp(Math.round(parseInt(hex.slice(1, 3), 16) * factor), 0, 255);
  const g = clamp(Math.round(parseInt(hex.slice(3, 5), 16) * factor), 0, 255);
  const b = clamp(Math.round(parseInt(hex.slice(5, 7), 16) * factor), 0, 255);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

const CLOTH_HEM_STYLES = new Set(['hanfu_wide', 'trench_suit', 'noble_dress']);

// ==================== 6 BODY ARCHETYPE MORPHS ====================

const BODY_MORPHS = {
  hero_slender: {
    shScale: 1.0,
    waistW: 4.5,
    belly: 0,
    headDrop: 0,
    slouchX: 0,
    limbR: 1.0,
    headScale: 1.0,
    pauldrons: false,
    scaleMult: 1.0,
  },
  lean_agile: {
    shScale: 0.88,
    waistW: 3.6,
    belly: 0,
    headDrop: 1,
    slouchX: 0,
    limbR: 0.88,
    headScale: 0.96,
    pauldrons: false,
    scaleMult: 0.96,
  },
  stocky_brawler: {
    shScale: 1.24,
    waistW: 6.2,
    belly: 2.4,
    headDrop: 6,
    slouchX: 0,
    limbR: 1.24,
    headScale: 1.06,
    pauldrons: false,
    scaleMult: 0.93,
  },
  heavy_brute: {
    shScale: 1.38,
    waistW: 7.4,
    belly: 3.6,
    headDrop: 2,
    slouchX: 1,
    limbR: 1.4,
    headScale: 1.08,
    pauldrons: true,
    scaleMult: 1.12,
  },
  tall_lanky: {
    shScale: 0.82,
    waistW: 3.3,
    belly: 0,
    headDrop: -2,
    slouchX: 2.4,
    limbR: 0.82,
    headScale: 0.94,
    pauldrons: false,
    scaleMult: 1.09,
  },
  boss_colossus: {
    shScale: 1.4,
    waistW: 6.6,
    belly: 1.5,
    headDrop: -2,
    slouchX: 0,
    limbR: 1.34,
    headScale: 1.06,
    pauldrons: true,
    scaleMult: 1.32,
  },
};

function getBodyMorph(archetype) {
  return BODY_MORPHS[archetype] || BODY_MORPHS.hero_slender;
}

// ==================== PIXEL-GRID VOLUMETRIC PRIMITIVES ====================

function fillPoly(g, pts, baseCol, hiCol = null, shadeCol = null, ditherShade = false) {
  if (!pts || pts.length < 3) return;
  let minY = 999;
  let maxY = -999;
  let minX = 999;
  let maxX = -999;
  for (const [x, y] of pts) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
  }
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(g.h - 1, Math.ceil(maxY));
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);

  for (let py = y0; py <= y1; py++) {
    const nodes = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if ((yi <= py && yj > py) || (yj <= py && yi > py)) {
        nodes.push(xi + ((py - yi) / (yj - yi)) * (xj - xi));
      }
    }
    nodes.sort((a, b) => a - b);
    for (let k = 0; k < nodes.length - 1; k += 2) {
      const xStart = Math.max(0, Math.round(nodes[k]));
      const xEnd = Math.min(g.w - 1, Math.round(nodes[k + 1]));
      for (let px = xStart; px <= xEnd; px++) {
        const nx = (px - minX) / spanX;
        const ny = (py - minY) / spanY;
        let col = baseCol;
        if (hiCol && (ny < 0.22 || (nx < 0.24 && ny < 0.6))) {
          col = hiCol;
        } else if (shadeCol && (ny > 0.72 || nx > 0.72)) {
          col = ditherShade && (px + py) % 2 === 0 ? baseCol : shadeCol;
        }
        g.set(px, py, col);
      }
    }
  }
}

function drawCapsule(g, x0, y0, x1, y1, r0, r1, baseCol, hiCol = null, shadeCol = null) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 0.001;
  const steps = Math.max(2, Math.ceil(len * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x0 + dx * t;
    const cy = y0 + dy * t;
    const r = r0 + (r1 - r0) * t;
    const ix0 = Math.floor(cx - r);
    const ix1 = Math.ceil(cx + r);
    const iy0 = Math.floor(cy - r);
    const iy1 = Math.ceil(cy + r);
    for (let py = iy0; py <= iy1; py++) {
      for (let px = ix0; px <= ix1; px++) {
        const ddx = px - cx;
        const ddy = py - cy;
        if (ddx * ddx + ddy * ddy <= r * r + 0.25) {
          let col = baseCol;
          if (hiCol && ddx + ddy < -r * 0.35) col = hiCol;
          else if (shadeCol && ddx + ddy > r * 0.4) col = shadeCol;
          g.set(px, py, col);
        }
      }
    }
  }
}

function drawThickLine(g, x0, y0, x1, y1, thickness, color) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.6));
  const half = Math.floor(thickness * 0.5);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = Math.round(x0 + dx * t);
    const py = Math.round(y0 + dy * t);
    g.rect(px - half, py - half, thickness, thickness, color);
  }
}

/**
 * Analytical 2-Bone Leg IK Solver (Law of Cosines, Dead Cells / Spine2D / Godot standard).
 * Keeps thigh (L1) & shin (L2) anatomically consistent and guarantees natural forward knee flexion.
 */
function solveLegIK2Bone(hx, hy, fx, fy, L1 = 11.2, L2 = 11.2, bendDir = 1) {
  const dx = fx - hx;
  const dy = fy - hy;
  const rawDist = Math.hypot(dx, dy) || 0.001;
  const minD = Math.abs(L1 - L2) + 0.8;
  const maxD = L1 + L2 - 0.18;
  const d = clamp(rawDist, minD, maxD);
  const ux = dx / rawDist;
  const uy = dy / rawDist;
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  let px = uy;
  let py = -ux;
  if (px * bendDir < 0) {
    px = -px;
    py = -py;
  }
  return [hx + (ux * cosA + px * sinA) * L1, hy + (uy * cosA + py * sinA) * L1];
}

/**
 * Sculpted 16-bit Anatomical Pixel Leg Renderer:
 * Replaces uniform cylinders with tapered hip->quad->knee thigh, kneecap highlight + rear crease,
 * gastrocnemius calf muscle bulge tapering to a slim ankle, and roll-articulated heel/toe boot.
 */
function drawAnatomicalLeg(g, hipX, hipY, kneeX, kneeY, footX, footY, {
  lr = 1.0,
  pantsCol = '#1E293B',
  pantsHi = '#334155',
  pantsSh = '#0F172A',
  bootCol = '#0F172A',
  bootHi = '#475569',
  trimCol = '#FACC15',
  isBackLeg = false,
  isFrontOrBackView = false,
  footRoll = 0,
  showTrim = true,
} = {}) {
  const pBase = isBackLeg ? shadeHex(pantsCol, 0.76) : pantsCol;
  const pHi = isBackLeg ? shadeHex(pantsCol, 0.94) : pantsHi;
  const pSh = isBackLeg ? '#090D16' : pantsSh;
  const bBase = isBackLeg ? shadeHex(bootCol, 0.78) : bootCol;
  const bHi = isBackLeg ? shadeHex(bootHi, 0.74) : bootHi;

  // 1. Anatomical Tapered Thigh (hip -> curved quadriceps -> knee)
  const tdx = kneeX - hipX;
  const tdy = kneeY - hipY;
  const tLen = Math.hypot(tdx, tdy) || 1;
  const tux = tdx / tLen;
  const tuy = tdy / tLen;
  let fnx = tuy;
  let fny = -tux;
  if (!isFrontOrBackView && fnx < 0) { fnx = -fnx; fny = -fny; }

  const tMidX = hipX + tdx * 0.42;
  const tMidY = hipY + tdy * 0.42;
  const hipFront = 2.15 * lr;
  const hipBack = 1.95 * lr;
  const quadFront = (isFrontOrBackView ? 2.05 : 2.38) * lr;
  const quadBack = (isFrontOrBackView ? 1.95 : 1.72) * lr;
  const kneeFront = 1.48 * lr;
  const kneeBack = 1.32 * lr;

  fillPoly(
    g,
    [
      [hipX + fnx * hipFront, hipY + fny * hipFront],
      [tMidX + fnx * quadFront, tMidY + fny * quadFront],
      [kneeX + fnx * kneeFront, kneeY + fny * kneeFront],
      [kneeX - fnx * kneeBack, kneeY - fny * kneeBack],
      [tMidX - fnx * quadBack, tMidY - fny * quadBack],
      [hipX - fnx * hipBack, hipY - fny * hipBack],
    ],
    pBase,
    pHi,
    pSh,
    true
  );

  // 2. Contoured Lower Leg (rear gastrocnemius calf bulge -> slim tapered ankle)
  const ankleX = footX;
  const ankleY = footY - 2.0;
  const sdx = ankleX - kneeX;
  const sdy = ankleY - kneeY;
  const sLen = Math.hypot(sdx, sdy) || 1;
  const sux = sdx / sLen;
  const suy = sdy / sLen;
  let snx = suy;
  let sny = -sux;
  if (!isFrontOrBackView && snx < 0) { snx = -snx; sny = -sny; }

  const calfX = kneeX + sdx * 0.34;
  const calfY = kneeY + sdy * 0.34;
  const cuffX = kneeX + sdx * 0.52;
  const cuffY = kneeY + sdy * 0.52;
  const shinFront = 1.32 * lr;
  const calfBulgeBack = (isFrontOrBackView ? 1.68 : 2.12) * lr;
  const ankleFront = 0.94 * lr;
  const ankleBack = 0.90 * lr;

  fillPoly(
    g,
    [
      [kneeX + snx * kneeFront, kneeY + sny * kneeFront],
      [calfX + snx * shinFront, calfY + sny * shinFront],
      [cuffX + snx * (1.22 * lr), cuffY + sny * (1.22 * lr)],
      [cuffX - snx * (1.42 * lr), cuffY - sny * (1.42 * lr)],
      [calfX - snx * calfBulgeBack, calfY - sny * calfBulgeBack],
      [kneeX - snx * kneeBack, kneeY - sny * kneeBack],
    ],
    pBase,
    pHi,
    pSh,
    true
  );

  fillPoly(
    g,
    [
      [cuffX + snx * (1.26 * lr), cuffY + sny * (1.26 * lr)],
      [ankleX + snx * ankleFront, ankleY + sny * ankleFront],
      [ankleX - snx * ankleBack, ankleY - sny * ankleBack],
      [cuffX - snx * (1.44 * lr), cuffY - sny * (1.44 * lr)],
    ],
    bBase,
    bHi,
    '#090D16',
    false
  );

  // 3. Articulated Kneecap Highlight & Rear Knee-Bend Crease
  const flexion = 1 - clamp(tux * sux + tuy * suy, -1, 1);
  g.set(Math.round(kneeX + fnx * 0.9), Math.round(kneeY + fny * 0.9), pHi);
  if (flexion > 0.08 && !isFrontOrBackView) {
    g.set(Math.round(kneeX - fnx * 1.1), Math.round(kneeY - fny * 1.1), '#090D16');
  }
  if (showTrim && !isBackLeg) {
    drawThickLine(g, cuffX - snx * lr, cuffY - sny * lr, cuffX + snx * lr, cuffY + sny * lr, 1, trimCol);
  }

  // 4. Roll-Articulated Heel/Toe Boot (heel-strike toe-up / flat stance / toe-off heel-up)
  if (isFrontOrBackView) {
    const bw = Math.max(3, Math.round(3.6 * lr));
    g.bevelBox(Math.round(footX - bw * 0.5), Math.round(footY - 2.5), bw, 3, bBase, bHi, '#090D16');
    g.rect(Math.round(footX - bw * 0.5), Math.round(footY + 0.5), bw, 1, '#090D16');
  } else {
    const ca = Math.cos(footRoll);
    const sa = Math.sin(footRoll);
    const fx = (lx, ly) => footX + lx * ca - ly * sa;
    const fy = (lx, ly) => footY + lx * sa + ly * ca;
    const s = lr;
    fillPoly(
      g,
      [
        [fx(-1.7 * s, -2.2), fy(-1.7 * s, -2.2)],
        [fx(0.9 * s, -2.1), fy(0.9 * s, -2.1)],
        [fx(3.4 * s, -1.2), fy(3.4 * s, -1.2)],
        [fx(3.8 * s, 0.2), fy(3.8 * s, 0.2)],
        [fx(1.2 * s, 0.7), fy(1.2 * s, 0.7)],
        [fx(-1.9 * s, 0.7), fy(-1.9 * s, 0.7)],
      ],
      bBase,
      bHi,
      '#090D16',
      false
    );
    drawThickLine(g, fx(-1.8 * s, 0.8), fy(-1.8 * s, 0.8), fx(3.5 * s, 0.5), fy(3.5 * s, 0.5), 1, '#090D16');
    g.set(Math.round(fx(2.4 * s, -1.0)), Math.round(fy(2.4 * s, -1.0)), isBackLeg ? bHi : '#94A3B8');
  }
}

function drawPixelSmearArc(g, cx, cy, rOuter, rInner, aStart, aEnd, outerCol, coreCol, tipCol = '#FFFFFF', faint = false) {
  const x0 = Math.max(0, Math.floor(cx - rOuter - 1));
  const x1 = Math.min(g.w - 1, Math.ceil(cx + rOuter + 1));
  const y0 = Math.max(0, Math.floor(cy - rOuter - 1));
  const y1 = Math.min(g.h - 1, Math.ceil(cy + rOuter + 1));
  const span = aEnd - aStart;
  if (Math.abs(span) < 0.05) return;

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      if (faint && (px + py) % 2 !== 0) continue;
      const dx = px - cx;
      const dy = (py - cy) * 1.1;
      const r = Math.hypot(dx, dy);
      if (r > rOuter || r < rInner * 0.55) continue;
      let a = Math.atan2(dy, dx);
      if (span > 0) {
        while (a < aStart) a += Math.PI * 2;
        while (a > aEnd + Math.PI) a -= Math.PI * 2;
        if (a < aStart || a > aEnd) continue;
      } else {
        while (a > aStart) a -= Math.PI * 2;
        while (a < aEnd - Math.PI) a += Math.PI * 2;
        if (a > aStart || a < aEnd) continue;
      }
      const u = clamp((a - aStart) / span, 0, 1);
      const taper = Math.pow(u, 0.7) * (u > 0.92 ? 1 - (u - 0.92) * 5 : 1);
      const localInner = rOuter - (rOuter - rInner) * taper;
      if (r < localInner) continue;
      const radialFrac = (r - localInner) / Math.max(1, rOuter - localInner);
      if (radialFrac > 0.74 && u > 0.42) {
        g.set(px, py, tipCol);
      } else if (radialFrac > 0.36 && u > 0.22) {
        g.set(px, py, coreCol);
      } else if (u > 0.14 || (px + py) % 2 === 0) {
        g.set(px, py, outerCol);
      }
    }
  }
}

/**
 * Linear piercing / beam / shock-thrust smear (for thrusts, palm blasts, flashlight cones, cannon fire!)
 */
function drawPixelThrustSmear(g, x0, y0, x1, y1, width0, width1, outerCol, coreCol, tipCol = '#FFFFFF', faint = false) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const steps = Math.max(8, Math.ceil(len * 2));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const cx = x0 + dx * u;
    const cy = y0 + dy * u;
    const halfW = (width0 + (width1 - width0) * u) * (u > 0.85 ? 1 - (u - 0.85) * 4.5 : 1);
    const iw = Math.ceil(Math.max(1, halfW));
    for (let k = -iw; k <= iw; k++) {
      const px = Math.round(cx + nx * k);
      const py = Math.round(cy + ny * k);
      if (px < 0 || px >= g.w || py < 0 || py >= g.h) continue;
      if (faint && (px + py) % 2 !== 0) continue;
      const frac = Math.abs(k) / Math.max(1, halfW);
      if (frac > 1.05) continue;
      if (frac < 0.28 && u > 0.2) g.set(px, py, tipCol);
      else if (frac < 0.62 && u > 0.1) g.set(px, py, coreCol);
      else if (u > 0.08 || (px + py) % 2 === 0) g.set(px, py, outerCol);
    }
  }
}

/**
 * Metal Slug / Enter the Gungeon crisp pixel-art starburst muzzle flash + high-velocity tracer!
 */
function drawPixelMuzzleFlash(g, x, y, ang, size = 7, outerCol = '#F97316', coreCol = '#FEF08A', tracerLen = 14) {
  const cosA = Math.cos(ang);
  const sinA = Math.sin(ang);
  const perpX = -sinA;
  const perpY = cosA;
  // Starburst spikes
  drawThickLine(g, x, y, x + cosA * (size + 2), y + sinA * (size + 2), 2, outerCol);
  drawThickLine(g, x + cosA * 1, y + sinA * 1, x + cosA * size * 0.7 + perpX * size * 0.72, y + sinA * size * 0.7 + perpY * size * 0.72, 1, outerCol);
  drawThickLine(g, x + cosA * 1, y + sinA * 1, x + cosA * size * 0.7 - perpX * size * 0.72, y + sinA * size * 0.7 - perpY * size * 0.72, 1, outerCol);
  drawThickLine(g, x, y, x + perpX * (size * 0.55), y + perpY * (size * 0.55), 1, coreCol);
  drawThickLine(g, x, y, x - perpX * (size * 0.55), y - perpY * (size * 0.55), 1, coreCol);
  g.oval(x + cosA * 2, y + sinA * 2, size * 0.36, size * 0.36, coreCol, '#FFFFFF', outerCol);
  // Crisp 1px pixel bullet tracer streak
  if (tracerLen > 0) {
    const tx0 = x + cosA * (size + 1);
    const ty0 = y + sinA * (size + 1);
    const tx1 = x + cosA * (size + tracerLen);
    const ty1 = y + sinA * (size + tracerLen);
    drawThickLine(g, tx0, ty0, tx1, ty1, 1, coreCol);
    g.set(Math.round(tx1), Math.round(ty1), '#FFFFFF');
  }
}

/**
 * Crisp pixel-art arrow streak(s) with fletching & glowing arrowhead!
 */
function drawPixelArrowVolley(g, x0, y0, baseAng, count = 1, spread = 0.24, outerCol = '#38BDF8', coreCol = '#FFFFFF', len = 18) {
  for (let i = 0; i < count; i++) {
    const off = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * spread * 2;
    const a = baseAng + off;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const px = -s;
    const py = c;
    const ax0 = x0 + c * 2;
    const ay0 = y0 + s * 2;
    const ax1 = x0 + c * len;
    const ay1 = y0 + s * len;
    drawThickLine(g, ax0, ay0, ax1, ay1, 1, outerCol);
    drawThickLine(g, ax0 + c * 5, ay0 + s * 5, ax1, ay1, 1, coreCol);
    // Arrowhead pixel barb
    g.set(Math.round(ax1), Math.round(ay1), '#FFFFFF');
    g.set(Math.round(ax1 - c * 2 + px), Math.round(ay1 - s * 2 + py), outerCol);
    g.set(Math.round(ax1 - c * 2 - px), Math.round(ay1 - s * 2 - py), outerCol);
    // Trailing motion dither behind tail
    if (i % 2 === 0) g.set(Math.round(ax0 - c * 3), Math.round(ay0 - s * 3), outerCol);
  }
}

// ==================== MODULAR WARDROBE PRESETS & FULL-CAST FACTORIES ====================

export const MODULAR_WARDROBE_PRESETS = {
  archer_ranger: {
    id: 'archer_ranger',
    label: '逐风灵弓',
    archetype: 'lean_agile',
    robeStyle: 'hanfu_wide',
    headgear: 'hood',
    weapon: 'spirit_bow',
    hairPreset: 'xianxia_immortal',
    skin: '#F3D2B8',
    eyeColor: '#34D399',
    hairColor: '#1E293B',
    hairHighlight: '#475569',
    primary: '#065F46',
    secondary: '#047857',
    accent: '#34D399',
    trim: '#FACC15',
    pants: '#1C1917',
    boots: '#090D16',
    bladeOuter: '#34D399',
    bladeCore: '#ECFDF5',
    headgearLabel: '游侠兜帽破损!',
  },
  gunslinger_noir: {
    id: 'gunslinger_noir',
    label: '暗夜双枪',
    archetype: 'hero_slender',
    robeStyle: 'trench_suit',
    headgear: 'glasses',
    weapon: 'dual_pistol',
    hairPreset: 'urban_swept',
    skin: '#F3D2B8',
    eyeColor: '#F59E0B',
    hairColor: '#18181B',
    hairHighlight: '#52525B',
    primary: '#1E293B',
    secondary: '#991B1B',
    accent: '#F97316',
    trim: '#FACC15',
    pants: '#0F172A',
    boots: '#090D16',
    bladeOuter: '#F97316',
    bladeCore: '#FEF08A',
    headgearLabel: '墨镜震飞!',
  },
  tactical_rifleman: {
    id: 'tactical_rifleman',
    label: '战术突击手',
    archetype: 'hero_slender',
    robeStyle: 'tactical_parka',
    headgear: 'mecha_helm',
    weapon: 'rifle',
    hairPreset: 'tactical_short',
    skin: '#E5B28C',
    eyeColor: '#38BDF8',
    hairColor: '#1E293B',
    hairHighlight: '#475569',
    primary: '#334155',
    secondary: '#0F172A',
    accent: '#38BDF8',
    trim: '#F59E0B',
    pants: '#1E293B',
    boots: '#090D16',
    bladeOuter: '#F59E0B',
    bladeCore: '#FEF08A',
    headgearLabel: '战术头盔破裂!',
  },
  heavy_shotgunner: {
    id: 'heavy_shotgunner',
    label: '重装破门手',
    archetype: 'heavy_brute',
    robeStyle: 'tactical_parka',
    headgear: 'cap',
    weapon: 'shotgun',
    hairPreset: 'tactical_short',
    skin: '#E5B28C',
    eyeColor: '#F43F5E',
    hairColor: '#18181B',
    hairHighlight: '#52525B',
    primary: '#3F3F46',
    secondary: '#7F1D1D',
    accent: '#F43F5E',
    trim: '#FACC15',
    pants: '#18181B',
    boots: '#090D16',
    bladeOuter: '#EF4444',
    bladeCore: '#FEF08A',
    headgearLabel: '战术帽打飞!',
  },
  xianxia_immortal: {
    id: 'xianxia_immortal',
    label: '青云剑仙',
    archetype: 'hero_slender',
    robeStyle: 'hanfu_wide',
    headgear: 'jade_crown',
    weapon: 'spirit_sword',
    hairPreset: 'xianxia_immortal',
    skin: '#F3D2B8',
    eyeColor: '#38BDF8',
    hairColor: '#172033',
    hairHighlight: '#475569',
    primary: '#EEF6FF',
    secondary: '#1D4ED8',
    accent: '#38BDF8',
    trim: '#FACC15',
    pants: '#1E293B',
    boots: '#0F172A',
    bladeOuter: '#38BDF8',
    bladeCore: '#E0F2FE',
    headgearLabel: '玉冠震裂!',
  },
  crimson_demon: {
    id: 'crimson_demon',
    label: '玄冥魔尊',
    archetype: 'hero_slender',
    robeStyle: 'hanfu_wide',
    headgear: 'gold_coronet',
    weapon: 'crimson_blade',
    hairPreset: 'xianxia_immortal',
    skin: '#EED0BC',
    eyeColor: '#F43F5E',
    hairColor: '#CBD5E1',
    hairHighlight: '#FFFFFF',
    primary: '#1E1B2E',
    secondary: '#991B1B',
    accent: '#F43F5E',
    trim: '#F59E0B',
    pants: '#0F172A',
    boots: '#18181B',
    bladeOuter: '#F43F5E',
    bladeCore: '#FFE4E6',
    headgearLabel: '魔冠崩碎!',
  },
  jade_scholar: {
    id: 'jade_scholar',
    label: '竹林剑客',
    archetype: 'hero_slender',
    robeStyle: 'hanfu_wide',
    headgear: 'bamboo_hat',
    weapon: 'spirit_sword',
    hairPreset: 'xianxia_immortal',
    skin: '#F2CFAF',
    eyeColor: '#34D399',
    hairColor: '#1E293B',
    hairHighlight: '#334155',
    primary: '#D1FAE5',
    secondary: '#047857',
    accent: '#34D399',
    trim: '#FDE047',
    pants: '#14532D',
    boots: '#1C1917',
    bladeOuter: '#34D399',
    bladeCore: '#ECFDF5',
    headgearLabel: '斗笠劈飞!',
  },
  gold_sovereign: {
    id: 'gold_sovereign',
    label: '紫金天尊',
    archetype: 'hero_slender',
    robeStyle: 'hanfu_wide',
    headgear: 'gold_coronet',
    weapon: 'gold_saber',
    hairPreset: 'xianxia_immortal',
    skin: '#F5D5B8',
    eyeColor: '#FACC15',
    hairColor: '#0F172A',
    hairHighlight: '#3B82F6',
    primary: '#FEF3C7',
    secondary: '#6D28D9',
    accent: '#A855F7',
    trim: '#F59E0B',
    pants: '#312E81',
    boots: '#1E1B4B',
    bladeOuter: '#FACC15',
    bladeCore: '#FEF9C3',
    headgearLabel: '紫金冠裂!',
  },
};

const SKIN_PALETTE = ['#F5D5B8', '#F1C6A6', '#E5B28C', '#D49A74', '#F8DEC9', '#C98A63'];

function resolveSkinFromDna(dna, fallback = '#F3D2B8') {
  if (!dna) return fallback;
  if (typeof dna.skin === 'string') return dna.skin;
  if (typeof dna.skinIdx === 'number') return SKIN_PALETTE[dna.skinIdx % SKIN_PALETTE.length] || fallback;
  return fallback;
}

export function buildModularWardrobeFromDna(dna, presetId = 'xianxia_immortal') {
  const base = MODULAR_WARDROBE_PRESETS[presetId] || MODULAR_WARDROBE_PRESETS.xianxia_immortal;
  if (!dna) return { ...base };
  return {
    ...base,
    skin: resolveSkinFromDna(dna, base.skin),
    hairColor: dna.hairColor || base.hairColor,
    hairHighlight: dna.hairColor ? shadeHex(dna.hairColor, 1.48) : base.hairHighlight,
  };
}

export function buildModularHeroWardrobe(dna, weaponKit = 'dragon_slap') {
  const skin = resolveSkinFromDna(dna, '#F3D2B8');
  const hairColor = dna?.hairColor || dna?.hair || '#1E293B';
  const hairHighlight = shadeHex(hairColor, 1.48);

  if (weaponKit === 'cultivation_sword') {
    const w = {
      ...MODULAR_WARDROBE_PRESETS.xianxia_immortal,
      id: 'hero_cultivation_sword',
      skin,
      hairColor,
      hairHighlight,
    };
    return {
      wardrobe: w,
      ribbons: [
        { layer: 'back', anchor: 'shoulderL', offsetX: -2, offsetY: 0, color: '#38BDF8', trimColor: '#FFFFFF', width: 3, nodes: 9, segLen: 6.0, gravity: 6, buoyancy: 20 },
        { layer: 'front', anchor: 'waist', offsetX: -4, offsetY: 2, color: '#1D4ED8', trimColor: '#FACC15', width: 2, nodes: 8, segLen: 5.5, gravity: 9, buoyancy: 15 },
      ],
    };
  }

  if (weaponKit === 'horror_exorcist') {
    const w = {
      id: 'hero_horror_exorcist',
      label: '404核验员',
      archetype: 'hero_slender',
      robeStyle: 'jacket_coat',
      headgear: 'cap',
      weapon: 'flashlight',
      hairPreset: 'urban_swept',
      skin,
      eyeColor: '#22D3EE',
      hairColor,
      hairHighlight,
      primary: dna?.body || '#1E293B',
      secondary: '#9F1239',
      accent: '#22D3EE',
      trim: '#F43F5E',
      pants: '#0F172A',
      boots: '#090D16',
      bladeOuter: '#38BDF8',
      bladeCore: '#FFFFFF',
      headgearLabel: '帽檐震飞!',
    };
    return {
      wardrobe: w,
      ribbons: [
        { layer: 'back', anchor: 'neck', offsetX: -3, offsetY: 2, color: '#F43F5E', trimColor: '#FFE4E6', width: 3, nodes: 8, segLen: 5.5, gravity: 11, buoyancy: 14 },
      ],
    };
  }

  if (weaponKit === 'bunker_tactical') {
    const w = {
      id: 'hero_bunker_tactical',
      label: '末世安全官',
      archetype: 'hero_slender',
      robeStyle: 'tactical_parka',
      headgear: 'hood',
      weapon: 'crowbar',
      hairPreset: 'tactical_short',
      skin,
      eyeColor: '#34D399',
      hairColor,
      hairHighlight,
      primary: dna?.body || '#334155',
      secondary: '#065F46',
      accent: '#34D399',
      trim: '#F59E0B',
      pants: '#1E293B',
      boots: '#0F172A',
      bladeOuter: '#EF4444',
      bladeCore: '#FEF08A',
      headgearLabel: '兜帽撕裂!',
    };
    return {
      wardrobe: w,
      ribbons: [
        { layer: 'back', anchor: 'neck', offsetX: -2, offsetY: 2, color: '#F59E0B', trimColor: '#FEF3C7', width: 3, nodes: 7, segLen: 5.2, gravity: 12, buoyancy: 12 },
      ],
    };
  }

  const w = {
    id: 'hero_dragon_slap',
    label: '都市龙王',
    archetype: 'hero_slender',
    robeStyle: 'trench_suit',
    headgear: 'glasses',
    weapon: 'palm',
    hairPreset: 'urban_swept',
    skin,
    eyeColor: '#FACC15',
    hairColor,
    hairHighlight,
    primary: dna?.body || '#0F172A',
    secondary: '#1E293B',
    accent: dna?.accent || '#FACC15',
    trim: '#FACC15',
    pants: '#090D16',
    boots: '#18181B',
    bladeOuter: '#FACC15',
    bladeCore: '#FEF08A',
    headgearLabel: '墨镜震飞!',
  };
  return {
    wardrobe: w,
    ribbons: [
      { layer: 'back', anchor: 'shoulderL', offsetX: -3, offsetY: 2, color: '#1E293B', trimColor: '#FACC15', width: 4, nodes: 8, segLen: 5.8, gravity: 11, buoyancy: 15 },
      { layer: 'front', anchor: 'neck', offsetX: 1, offsetY: 4, color: '#E11D48', trimColor: '#FACC15', width: 2, nodes: 5, segLen: 4.0, gravity: 15, buoyancy: 4 },
    ],
  };
}

export function buildModularEnemyWardrobe(type, { isBoss = false, isElite = false } = {}) {
  const eliteTrim = isElite ? '#FACC15' : null;

  if (type === 'boss_young_master') {
    return {
      wardrobe: {
        id: 'boss_young_master',
        archetype: 'boss_colossus',
        robeStyle: 'trench_suit',
        headgear: 'chaebol_exo_visor',
        weapon: 'mecha_gauntlet_glaive',
        hairPreset: 'urban_swept',
        skin: '#F3D2B8',
        eyeColor: '#F43F5E',
        hairColor: '#FACC15',
        hairHighlight: '#FEF9C3',
        primary: '#111827',
        secondary: '#991B1B',
        accent: '#F59E0B',
        trim: '#FACC15',
        pants: '#0F172A',
        boots: '#B45309',
        bladeOuter: '#F59E0B',
        bladeCore: '#FEF08A',
        headgearLabel: '外骨骼战术目镜震碎!',
      },
      ribbons: [
        { layer: 'back', anchor: 'shoulderL', offsetX: -4, offsetY: 2, color: '#991B1B', trimColor: '#FACC15', width: 5, nodes: 9, segLen: 6.4, gravity: 10, buoyancy: 16 },
      ],
    };
  }

  if (type === 'boss_sect_master') {
    return {
      wardrobe: {
        id: 'boss_sect_master',
        archetype: 'boss_colossus',
        robeStyle: 'hanfu_wide',
        headgear: 'demon_jade_horns',
        weapon: 'nine_nether_sword',
        hairPreset: 'xianxia_boss',
        skin: '#E2E8F0',
        eyeColor: '#2DD4BF',
        hairColor: '#E2E8F0',
        hairHighlight: '#FFFFFF',
        primary: '#064E3B',
        secondary: '#0F766E',
        accent: '#2DD4BF',
        trim: '#FACC15',
        pants: '#022C22',
        boots: '#090D16',
        bladeOuter: '#2DD4BF',
        bladeCore: '#ECFDF5',
        headgearLabel: '九幽玄玉魔角震裂!',
      },
      ribbons: [
        { layer: 'back', anchor: 'shoulderL', offsetX: -4, offsetY: 0, color: '#0F766E', trimColor: '#FACC15', width: 5, nodes: 10, segLen: 6.5, gravity: 7, buoyancy: 22 },
        { layer: 'front', anchor: 'waist', offsetX: -5, offsetY: 2, color: '#115E59', trimColor: '#5EEAD4', width: 3, nodes: 8, segLen: 5.8, gravity: 9, buoyancy: 16 },
      ],
    };
  }

  if (type === 'boss_warden') {
    return {
      wardrobe: {
        id: 'boss_warden',
        archetype: 'boss_colossus',
        robeStyle: 'trench_suit',
        headgear: 'crt_clockwork_head',
        weapon: 'warden_hook_staff',
        hairPreset: 'tactical_short',
        skin: '#94A3B8',
        eyeColor: '#EF4444',
        hairColor: '#18181B',
        hairHighlight: '#3F3F46',
        primary: '#27272A',
        secondary: '#7F1D1D',
        accent: '#EF4444',
        trim: '#D97706',
        pants: '#18181B',
        boots: '#090D16',
        bladeOuter: '#EF4444',
        bladeCore: '#FEF08A',
        headgearLabel: '发条电视外壳崩裂!',
      },
      ribbons: [
        { layer: 'back', anchor: 'shoulderL', offsetX: -4, offsetY: 2, color: '#7F1D1D', trimColor: '#EF4444', width: 4, nodes: 9, segLen: 6.2, gravity: 11, buoyancy: 15 },
      ],
    };
  }

  if (type === 'snob_relative') {
    return {
      wardrobe: {
        id: 'enemy_snob_relative',
        archetype: 'stocky_brawler',
        robeStyle: 'noble_dress',
        headgear: 'gold_coronet',
        weapon: 'palm',
        hairPreset: 'noble_waves',
        skin: '#F3D2B8',
        eyeColor: '#0F172A',
        hairColor: '#451A03',
        hairHighlight: '#92400E',
        primary: '#881337',
        secondary: '#BE185D',
        accent: '#FDA4AF',
        trim: eliteTrim || '#FACC15',
        pants: '#4C0519',
        boots: '#18181B',
        bladeOuter: '#FB7185',
        bladeCore: '#FFE4E6',
        headgearLabel: '贵妇发冠飞了!',
      },
      ribbons: [
        { layer: 'back', anchor: 'shoulderL', offsetX: -2, offsetY: 2, color: '#FDA4AF', trimColor: '#FFFFFF', width: 3, nodes: 7, segLen: 5.0, gravity: 10, buoyancy: 12 },
      ],
    };
  }

  if (type === 'taser_merc') {
    return {
      wardrobe: {
        id: 'enemy_taser_merc',
        archetype: 'heavy_brute',
        robeStyle: 'tactical_parka',
        headgear: 'mecha_helm',
        weapon: 'taser',
        hairPreset: 'tactical_short',
        skin: '#E5B28C',
        eyeColor: '#38BDF8',
        hairColor: '#1E293B',
        hairHighlight: '#475569',
        primary: '#1E293B',
        secondary: '#0369A1',
        accent: '#38BDF8',
        trim: eliteTrim || '#38BDF8',
        pants: '#0F172A',
        boots: '#090D16',
        bladeOuter: '#38BDF8',
        bladeCore: '#E0F2FE',
        headgearLabel: '战术面罩碎裂!',
      },
      ribbons: [
        { layer: 'back', anchor: 'shoulderL', offsetX: -3, offsetY: 2, color: '#0284C7', trimColor: '#E0F2FE', width: 4, nodes: 7, segLen: 5.4, gravity: 13, buoyancy: 10 },
      ],
    };
  }

  if (type === 'sect_disciple') {
    return {
      wardrobe: {
        id: 'enemy_sect_disciple',
        archetype: 'lean_agile',
        robeStyle: 'hanfu_wide',
        headgear: 'jade_crown',
        weapon: 'spirit_sword',
        hairPreset: 'xianxia_immortal',
        skin: '#F3D2B8',
        eyeColor: '#0F172A',
        hairColor: '#0F172A',
        hairHighlight: '#334155',
        primary: '#E2E8F0',
        secondary: '#1E3A8A',
        accent: '#60A5FA',
        trim: eliteTrim || '#93C5FD',
        pants: '#1E293B',
        boots: '#0F172A',
        bladeOuter: '#60A5FA',
        bladeCore: '#FFFFFF',
        headgearLabel: '发冠震飞!',
      },
      ribbons: [
        { layer: 'front', anchor: 'waist', offsetX: -3, offsetY: 2, color: '#3B82F6', trimColor: '#E0F2FE', width: 2, nodes: 7, segLen: 5.0, gravity: 10, buoyancy: 12 },
      ],
    };
  }

  if (type === 'sword_elder') {
    return {
      wardrobe: {
        id: 'enemy_sword_elder',
        archetype: 'tall_lanky',
        robeStyle: 'hanfu_wide',
        headgear: 'gold_coronet',
        weapon: 'spirit_sword',
        hairPreset: 'xianxia_boss',
        skin: '#EED0BC',
        eyeColor: '#A855F7',
        hairColor: '#CBD5E1',
        hairHighlight: '#FFFFFF',
        primary: '#3B0764',
        secondary: '#6B21A8',
        accent: '#C084FC',
        trim: eliteTrim || '#FACC15',
        pants: '#1E1B4B',
        boots: '#0F172A',
        bladeOuter: '#A855F7',
        bladeCore: '#F3E8FF',
        headgearLabel: '长老金冠崩碎!',
      },
      ribbons: [
        { layer: 'back', anchor: 'shoulderL', offsetX: -2, offsetY: 0, color: '#9333EA', trimColor: '#FACC15', width: 3, nodes: 9, segLen: 5.8, gravity: 8, buoyancy: 17 },
      ],
    };
  }

  if (type === 'fake_neighbor') {
    return {
      wardrobe: {
        id: 'enemy_fake_neighbor',
        archetype: 'tall_lanky',
        robeStyle: 'jacket_coat',
        headgear: 'none',
        weapon: 'palm',
        hairPreset: 'horror_long',
        skin: '#CBD5E1',
        eyeColor: '#F43F5E',
        hairColor: '#090D16',
        hairHighlight: '#334155',
        primary: '#334155',
        secondary: '#475569',
        accent: '#F43F5E',
        trim: eliteTrim || '#94A3B8',
        pants: '#1E293B',
        boots: '#090D16',
        bladeOuter: '#F43F5E',
        bladeCore: '#FFE4E6',
        headgearLabel: '诡面撕裂!',
      },
      ribbons: [],
    };
  }

  if (type === 'red_shadow') {
    return {
      wardrobe: {
        id: 'enemy_red_shadow',
        archetype: 'lean_agile',
        robeStyle: 'hanfu_wide',
        headgear: 'nurse_cap',
        weapon: 'shears',
        hairPreset: 'horror_long',
        skin: '#E2E8F0',
        eyeColor: '#F43F5E',
        hairColor: '#090D16',
        hairHighlight: '#475569',
        primary: '#881337',
        secondary: '#4C0519',
        accent: '#F43F5E',
        trim: eliteTrim || '#FDA4AF',
        pants: '#18181B',
        boots: '#090D16',
        bladeOuter: '#F43F5E',
        bladeCore: '#FFE4E6',
        headgearLabel: '红衣头帽震飞!',
      },
      ribbons: [
        { layer: 'back', anchor: 'neck', offsetX: -3, offsetY: 2, color: '#F43F5E', trimColor: '#FFE4E6', width: 3, nodes: 8, segLen: 5.6, gravity: 8, buoyancy: 16 },
      ],
    };
  }

  if (type === 'grenade_merc') {
    return {
      wardrobe: {
        id: isElite ? 'enemy_grenade_merc_elite' : 'enemy_grenade_merc',
        archetype: 'heavy_brute',
        robeStyle: 'tactical_parka',
        headgear: 'cap',
        weapon: 'grenade_launcher',
        hairPreset: 'tactical_short',
        skin: '#D9A077',
        eyeColor: '#F97316',
        hairColor: '#18181B',
        hairHighlight: '#52525B',
        primary: '#3F6212',
        secondary: '#1A2E05',
        accent: '#F97316',
        trim: eliteTrim || '#FACC15',
        pants: '#1E293B',
        boots: '#090D16',
        bladeOuter: '#F97316',
        bladeCore: '#FEF08A',
        headgearLabel: '防暴头盔炸飞!',
      },
      ribbons: [
        { layer: 'back', anchor: 'neck', offsetX: -2, offsetY: 2, color: '#F97316', trimColor: '#FEF08A', width: 3, nodes: 7, segLen: 5.2, gravity: 13, buoyancy: 10 },
      ],
    };
  }

  if (type === 'mortar_alchemist') {
    return {
      wardrobe: {
        id: isElite ? 'enemy_mortar_alchemist_elite' : 'enemy_mortar_alchemist',
        archetype: 'stocky_brawler',
        robeStyle: 'hanfu_wide',
        headgear: 'topknot',
        weapon: 'pill_mortar',
        hairPreset: 'xianxia_immortal',
        skin: '#F3D2B8',
        eyeColor: '#FB923C',
        hairColor: '#431407',
        hairHighlight: '#9A3412',
        primary: '#9A3412',
        secondary: '#431407',
        accent: '#FB923C',
        trim: eliteTrim || '#FACC15',
        pants: '#1C1917',
        boots: '#0C0A09',
        bladeOuter: '#FB923C',
        bladeCore: '#FEF08A',
        headgearLabel: '丹师发冠炸飞!',
      },
      ribbons: [
        { layer: 'back', anchor: 'shoulderL', offsetX: -3, offsetY: 1, color: '#EA580C', trimColor: '#FACC15', width: 3, nodes: 8, segLen: 5.8, gravity: 8, buoyancy: 18 },
      ],
    };
  }

  if (type === 'cursed_bomber') {
    return {
      wardrobe: {
        id: isElite ? 'enemy_cursed_bomber_elite' : 'enemy_cursed_bomber',
        archetype: 'slim_assassin',
        robeStyle: 'jacket_coat',
        headgear: 'hood',
        weapon: 'cursed_tv',
        hairPreset: 'horror_long',
        skin: '#CBD5E1',
        eyeColor: '#22D3EE',
        hairColor: '#090D16',
        hairHighlight: '#334155',
        primary: '#1E1B4B',
        secondary: '#312E81',
        accent: '#22D3EE',
        trim: eliteTrim || '#F43F5E',
        pants: '#0F172A',
        boots: '#090D16',
        bladeOuter: '#22D3EE',
        bladeCore: '#FFE4E6',
        headgearLabel: '噪波兜帽撕裂!',
      },
      ribbons: [
        { layer: 'back', anchor: 'neck', offsetX: -3, offsetY: 2, color: '#22D3EE', trimColor: '#F43F5E', width: 3, nodes: 8, segLen: 5.4, gravity: 9, buoyancy: 16 },
      ],
    };
  }

  return {
    wardrobe: {
      id: isElite ? 'enemy_security_elite' : 'enemy_security_guard',
      archetype: isElite ? 'heavy_brute' : 'stocky_brawler',
      robeStyle: 'trench_suit',
      headgear: isElite ? 'cap' : 'glasses',
      weapon: 'baton',
      hairPreset: 'tactical_short',
      skin: '#E5B28C',
      eyeColor: '#0F172A',
      hairColor: '#18181B',
      hairHighlight: '#3F3F46',
      primary: '#1E293B',
      secondary: '#0F172A',
      accent: '#EF4444',
      trim: eliteTrim || '#FACC15',
      pants: '#0F172A',
      boots: '#090D16',
      bladeOuter: '#38BDF8',
      bladeCore: '#FFFFFF',
      headgearLabel: isElite ? '保安帽飞了!' : '墨镜抽飞!',
    },
    ribbons: [
      { layer: 'front', anchor: 'neck', offsetX: 1, offsetY: 3, color: '#EF4444', trimColor: '#FACC15', width: 2, nodes: 4, segLen: 3.6, gravity: 16, buoyancy: 2 },
    ],
  };
}

// ==================== 64x64 V13 POSE LIBRARY ====================
// Center X = 32, Ground Line Y = 58.
// V13 Leg Mechanics: Narrow stance, genuine knee flexion (+X), folded passing shins, asymmetric martial lunges!

const POSES = {
  // --- Idle & Flourish (Natural relaxed stance, slight weight on back foot) ---
  idle_0: {
    head: [32, 14], neck: [32, 19],
    shL: [27, 22], shR: [37, 22],
    waist: [32, 34],
    elL: [24, 29], haL: [23, 35],
    elR: [39, 29], haR: [43, 33],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -0.68, swordLen: 22,
  },
  idle_1: {
    head: [32, 13], neck: [32, 18],
    shL: [26, 21], shR: [38, 21],
    waist: [32, 34],
    elL: [23, 28], haL: [22, 34],
    elR: [40, 28], haR: [44, 31],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -0.74, swordLen: 22,
  },
  idle_2: {
    head: [32, 15], neck: [32, 20],
    shL: [27, 23], shR: [37, 23],
    waist: [32, 35],
    elL: [24, 30], haL: [23, 36],
    elR: [39, 30], haR: [42, 34],
    knL: [30, 46], ftL: [29, 57],
    knR: [35, 46], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -0.62, swordLen: 22,
    blink: true,
  },
  idle_3: {
    head: [33, 14], neck: [32, 19],
    shL: [27, 22], shR: [37, 22],
    waist: [32, 34],
    elL: [25, 28], haL: [26, 33],
    elR: [40, 28], haR: [44, 32],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -0.78, swordLen: 22,
  },
  idle_flourish_0: {
    head: [31, 14], neck: [31, 19],
    shL: [26, 22], shR: [36, 22],
    waist: [32, 34],
    elL: [27, 28], haL: [33, 25],
    elR: [40, 27], haR: [44, 22],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -1.18, swordLen: 22,
    swordGlint: true,
  },
  idle_flourish_1: {
    head: [33, 13], neck: [32, 18],
    shL: [27, 21], shR: [38, 21],
    waist: [32, 34],
    elL: [23, 26], haL: [19, 28],
    elR: [42, 26], haR: [47, 28],
    knL: [30, 45], ftL: [29, 57],
    knR: [36, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -0.35, swordLen: 22,
    swordGlint: true,
  },
  // --- V35 Reusable Multi-Character Idle Fidget Library (Hero + Crowd + Indoor NPCs) ---
  idle_look_around_0: {
    head: [30, 14], neck: [31, 19],
    shL: [26, 22], shR: [37, 22],
    waist: [32, 34],
    elL: [24, 28], haL: [27, 33],
    elR: [39, 25], haR: [36, 17],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [36, 57],
    strideL: 0, strideR: 0,
    swordAngle: -2.15, swordLen: 20,
  },
  idle_look_around_1: {
    head: [34, 14], neck: [33, 19],
    shL: [27, 22], shR: [38, 22],
    waist: [32, 34],
    elL: [25, 27], haL: [28, 33],
    elR: [41, 26], haR: [38, 17],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [36, 57],
    strideL: 0, strideR: 0,
    swordAngle: -2.05, swordLen: 20,
  },
  idle_stretch_0: {
    head: [32, 12], neck: [32, 17],
    shL: [26, 19], shR: [38, 19],
    waist: [32, 33],
    elL: [23, 14], haL: [26, 8],
    elR: [41, 14], haR: [38, 8],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -2.35, swordLen: 20,
  },
  idle_stretch_1: {
    head: [32, 14], neck: [32, 19],
    shL: [25, 22], shR: [39, 22],
    waist: [32, 34],
    elL: [22, 27], haL: [26, 31],
    elR: [42, 27], haR: [38, 31],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -0.95, swordLen: 21,
  },
  idle_check_device_0: {
    head: [33, 15], neck: [32, 19],
    shL: [27, 22], shR: [37, 22],
    waist: [32, 34],
    elL: [27, 28], haL: [31, 31],
    elR: [39, 28], haR: [38, 25],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    handProp: 'device',
    swordAngle: -2.3, swordLen: 18,
  },
  idle_check_device_1: {
    head: [33, 16], neck: [32, 19],
    shL: [27, 22], shR: [37, 22],
    waist: [32, 34],
    elL: [27, 28], haL: [32, 30],
    elR: [39, 27], haR: [39, 24],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    handProp: 'device',
    swordAngle: -2.3, swordLen: 18,
  },
  idle_drink_0: {
    head: [33, 14], neck: [32, 19],
    shL: [27, 22], shR: [37, 22],
    waist: [32, 34],
    elL: [25, 28], haL: [27, 33],
    elR: [40, 25], haR: [36, 19],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    handProp: 'drink',
    swordAngle: -2.3, swordLen: 18,
  },
  idle_drink_1: {
    head: [32, 13], neck: [32, 18],
    shL: [27, 21], shR: [37, 21],
    waist: [32, 34],
    elL: [25, 28], haL: [27, 33],
    elR: [40, 24], haR: [35, 17],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    handProp: 'drink',
    swordAngle: -2.3, swordLen: 18,
  },
  idle_adjust_outfit_0: {
    head: [32, 14], neck: [32, 19],
    shL: [27, 22], shR: [37, 22],
    waist: [32, 34],
    elL: [26, 26], haL: [31, 22],
    elR: [39, 26], haR: [34, 22],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -2.2, swordLen: 19,
  },
  idle_adjust_outfit_1: {
    head: [33, 13], neck: [32, 18],
    shL: [26, 21], shR: [38, 21],
    waist: [32, 34],
    elL: [24, 27], haL: [27, 32],
    elR: [41, 26], haR: [44, 29],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -0.72, swordLen: 21,
  },
  idle_rhythm_tap_0: {
    head: [31, 14], neck: [31, 19],
    shL: [26, 22], shR: [36, 21],
    waist: [31, 34],
    elL: [24, 27], haL: [27, 31],
    elR: [39, 27], haR: [42, 30],
    knL: [29, 45], ftL: [28, 57],
    knR: [36, 44], ftR: [38, 55],
    strideL: 0, strideR: 0.2,
    swordAngle: -0.82, swordLen: 21,
  },
  idle_rhythm_tap_1: {
    head: [33, 13], neck: [32, 18],
    shL: [27, 21], shR: [38, 22],
    waist: [33, 34],
    elL: [25, 28], haL: [28, 32],
    elR: [40, 28], haR: [43, 32],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [36, 57],
    strideL: 0, strideR: 0,
    swordAngle: -0.68, swordLen: 21,
  },

  // --- V19 8-Frame 4-Pose Gait Walk Cycle (Contact -> Down/Recoil -> Passing -> Up/Push-off × 2) ---
  // S-curve foot path + explicit heel-strike (-roll) & toe-off (+roll) foot articulation + 2-Bone IK!
  walk_0: {
    head: [33, 14], neck: [33, 19],
    shL: [28, 22], shR: [37, 22],
    waist: [32, 34],
    elL: [35, 28], haL: [38, 33],
    elR: [29, 29], haR: [26, 35],
    knL: [30, 45], ftL: [26, 56],
    knR: [36, 45], ftR: [38, 57],
    rollL: 0.38, rollR: -0.32,
    strideL: -0.9, strideR: 0.95,
    useLegIK: true, swordAngle: 2.35, swordLen: 21,
  },
  walk_1: {
    head: [33, 15.5], neck: [33, 20.5],
    shL: [28, 23.5], shR: [37, 23.5],
    waist: [32, 35.5],
    elL: [32, 29], haL: [34, 34],
    elR: [31, 30], haR: [30, 36],
    knL: [30, 46], ftL: [25, 53],
    knR: [37, 46], ftR: [34, 57],
    rollL: 0.44, rollR: 0.0,
    strideL: -0.5, strideR: 0.45,
    useLegIK: true, swordAngle: 2.45, swordLen: 21,
  },
  walk_2: {
    head: [33, 13.5], neck: [33, 18.5],
    shL: [28, 21.5], shR: [37, 21.5],
    waist: [32, 33.5],
    elL: [28, 28], haL: [27, 34],
    elR: [36, 28], haR: [38, 34],
    knL: [35, 44], ftL: [29, 51],
    knR: [32, 45], ftR: [32, 57],
    rollL: 0.25, rollR: 0.0,
    strideL: 0.35, strideR: 0.0,
    useLegIK: true, swordAngle: 2.55, swordLen: 21,
  },
  walk_3: {
    head: [33, 12.5], neck: [33, 17.5],
    shL: [28, 20.5], shR: [37, 20.5],
    waist: [32, 32.5],
    elL: [26, 28], haL: [23, 33],
    elR: [39, 27], haR: [42, 31],
    knL: [37, 44], ftL: [36, 54],
    knR: [30, 45], ftR: [28, 57],
    rollL: -0.22, rollR: 0.34,
    strideL: 0.8, strideR: -0.55,
    useLegIK: true, swordAngle: -0.68, swordLen: 21,
  },
  walk_4: {
    head: [33, 14], neck: [33, 19],
    shL: [28, 22], shR: [37, 22],
    waist: [32, 34],
    elL: [26, 29], haL: [23, 34],
    elR: [39, 28], haR: [42, 32],
    knL: [36, 45], ftL: [38, 57],
    knR: [30, 45], ftR: [26, 56],
    rollL: -0.32, rollR: 0.38,
    strideL: 0.95, strideR: -0.9,
    useLegIK: true, swordAngle: -0.55, swordLen: 21,
  },
  walk_5: {
    head: [33, 15.5], neck: [33, 20.5],
    shL: [28, 23.5], shR: [37, 23.5],
    waist: [32, 35.5],
    elL: [28, 30], haL: [27, 35],
    elR: [37, 29], haR: [39, 34],
    knL: [37, 46], ftL: [34, 57],
    knR: [30, 46], ftR: [25, 53],
    rollL: 0.0, rollR: 0.44,
    strideL: 0.45, strideR: -0.5,
    useLegIK: true, swordAngle: -0.45, swordLen: 21,
  },
  walk_6: {
    head: [33, 13.5], neck: [33, 18.5],
    shL: [28, 21.5], shR: [37, 21.5],
    waist: [32, 33.5],
    elL: [31, 28], haL: [33, 34],
    elR: [33, 29], haR: [32, 35],
    knL: [32, 45], ftL: [32, 57],
    knR: [35, 44], ftR: [29, 51],
    rollL: 0.0, rollR: 0.25,
    strideL: 0.0, strideR: 0.35,
    useLegIK: true, swordAngle: -0.62, swordLen: 21,
  },
  walk_7: {
    head: [33, 12.5], neck: [33, 17.5],
    shL: [28, 20.5], shR: [37, 20.5],
    waist: [32, 32.5],
    elL: [34, 27], haL: [37, 31],
    elR: [29, 28], haR: [26, 33],
    knL: [30, 45], ftL: [28, 57],
    knR: [37, 44], ftR: [36, 54],
    rollL: 0.34, rollR: -0.22,
    strideL: -0.55, strideR: 0.8,
    useLegIK: true, swordAngle: 2.28, swordLen: 21,
  },

  // --- V19 8-Frame Athletic Sprint (Contact -> Compression -> Push-Off -> Airborne Flight × 2) ---
  run_0: {
    head: [36, 15], neck: [35, 20],
    shL: [30, 23], shR: [39, 23],
    waist: [32, 35],
    elL: [25, 27], haL: [21, 31],
    elR: [41, 28], haR: [45, 31],
    knL: [28, 45], ftL: [22, 49],
    knR: [38, 45], ftR: [38, 57],
    rollL: 0.55, rollR: -0.28,
    strideL: -1.1, strideR: 1.0,
    useLegIK: true, swordAngle: 2.72, swordLen: 22,
  },
  run_1: {
    head: [36, 16.5], neck: [35, 21.5],
    shL: [30, 24.5], shR: [39, 24.5],
    waist: [33, 36.5],
    elL: [29, 29], haL: [27, 34],
    elR: [37, 29], haR: [40, 34],
    knL: [33, 45], ftL: [26, 50],
    knR: [37, 46], ftR: [33, 57],
    rollL: 0.38, rollR: 0.05,
    strideL: -0.3, strideR: 0.35,
    useLegIK: true, swordAngle: 2.82, swordLen: 22,
  },
  run_2: {
    head: [36, 13.5], neck: [35, 18.5],
    shL: [30, 21.5], shR: [39, 21.5],
    waist: [33, 33.5],
    elL: [35, 27], haL: [40, 30],
    elR: [29, 28], haR: [25, 33],
    knL: [39, 41], ftL: [33, 49],
    knR: [30, 46], ftR: [25, 56],
    rollL: 0.2, rollR: 0.52,
    strideL: 0.9, strideR: -0.95,
    useLegIK: true, swordAngle: 2.88, swordLen: 22,
  },
  run_3: {
    head: [36, 11.5], neck: [35, 16.5],
    shL: [30, 19.5], shR: [39, 19.5],
    waist: [33, 31.5],
    elL: [39, 26], haL: [44, 29],
    elR: [26, 27], haR: [22, 32],
    knL: [40, 41], ftL: [38, 52],
    knR: [28, 44], ftR: [22, 50],
    rollL: -0.25, rollR: 0.58,
    strideL: 1.1, strideR: -1.1,
    useLegIK: true, swordAngle: 2.94, swordLen: 22,
  },
  run_4: {
    head: [36, 15], neck: [35, 20],
    shL: [30, 23], shR: [39, 23],
    waist: [32, 35],
    elL: [40, 27], haL: [44, 30],
    elR: [26, 29], haR: [21, 34],
    knL: [38, 45], ftL: [38, 57],
    knR: [28, 45], ftR: [22, 49],
    rollL: -0.28, rollR: 0.55,
    strideL: 1.0, strideR: -1.1,
    useLegIK: true, swordAngle: 2.66, swordLen: 22,
  },
  run_5: {
    head: [36, 16.5], neck: [35, 21.5],
    shL: [30, 24.5], shR: [39, 24.5],
    waist: [33, 36.5],
    elL: [36, 29], haL: [38, 33],
    elR: [29, 30], haR: [27, 35],
    knL: [37, 46], ftL: [33, 57],
    knR: [33, 45], ftR: [26, 50],
    rollL: 0.05, rollR: 0.38,
    strideL: 0.35, strideR: -0.3,
    useLegIK: true, swordAngle: 2.78, swordLen: 22,
  },
  run_6: {
    head: [36, 13.5], neck: [35, 18.5],
    shL: [30, 21.5], shR: [39, 21.5],
    waist: [33, 33.5],
    elL: [28, 28], haL: [24, 32],
    elR: [37, 27], haR: [42, 30],
    knL: [30, 46], ftL: [25, 56],
    knR: [39, 41], ftR: [33, 49],
    rollL: 0.52, rollR: 0.2,
    strideL: -0.95, strideR: 0.9,
    useLegIK: true, swordAngle: 2.86, swordLen: 22,
  },
  run_7: {
    head: [36, 11.5], neck: [35, 16.5],
    shL: [30, 19.5], shR: [39, 19.5],
    waist: [33, 31.5],
    elL: [25, 27], haL: [21, 31],
    elR: [40, 26], haR: [44, 29],
    knL: [28, 44], ftL: [22, 50],
    knR: [40, 41], ftR: [38, 52],
    rollL: 0.58, rollR: -0.25,
    strideL: -1.1, strideR: 1.1,
    useLegIK: true, swordAngle: 2.92, swordLen: 22,
  },

  // --- Core Combat Poses (Refined Martial Bow Stance — Bent Front Knee Over Toe, Trailing Heel!) ---
  atk1_windup: {
    head: [28, 16], neck: [29, 21],
    shL: [25, 24], shR: [34, 23],
    waist: [30, 36],
    elL: [36, 27], haL: [41, 26],
    elR: [22, 25], haR: [18, 20],
    knL: [28, 46], ftL: [26, 57],
    knR: [35, 46], ftR: [35, 56],
    strideL: -0.5, strideR: 0.5,
    swordAngle: -2.48, swordLen: 22,
  },
  atk1_slash: {
    head: [37, 15], neck: [36, 20],
    shL: [30, 23], shR: [40, 23],
    waist: [34, 35],
    elL: [24, 27], haL: [18, 30],
    elR: [46, 25], haR: [52, 27],
    knL: [29, 46], ftL: [24, 56],
    knR: [40, 46], ftR: [38, 57],
    strideL: -0.8, strideR: 1.0,
    swordAngle: 0.1, swordLen: 24,
    smear: { cx: 34, cy: 27, rOuter: 30, rInner: 17, aStart: -1.95, aEnd: 0.45 },
  },
  atk1_follow: {
    head: [36, 15], neck: [35, 20],
    shL: [29, 23], shR: [39, 23],
    waist: [33, 35],
    elL: [23, 29], haL: [19, 33],
    elR: [45, 28], haR: [50, 32],
    knL: [29, 46], ftL: [26, 57],
    knR: [39, 46], ftR: [38, 57],
    strideL: -0.6, strideR: 0.8,
    swordAngle: 0.42, swordLen: 23,
    smear: { cx: 35, cy: 28, rOuter: 28, rInner: 21, aStart: -0.95, aEnd: 0.52, faint: true },
  },
  atk2_windup: {
    head: [34, 19], neck: [33, 24],
    shL: [27, 27], shR: [37, 27],
    waist: [31, 38],
    elL: [23, 31], haL: [19, 35],
    elR: [33, 35], haR: [29, 41],
    knL: [29, 47], ftL: [26, 57],
    knR: [38, 47], ftR: [37, 57],
    strideL: -0.6, strideR: 0.7,
    swordAngle: 2.38, swordLen: 22,
  },
  atk2_slash: {
    head: [34, 11], neck: [33, 16],
    shL: [27, 19], shR: [38, 19],
    waist: [32, 32],
    elL: [23, 26], haL: [19, 31],
    elR: [44, 16], haR: [48, 11],
    knL: [30, 44], ftL: [28, 57],
    knR: [38, 42], ftR: [37, 54],
    strideL: -0.4, strideR: 0.8,
    swordAngle: -1.12, swordLen: 24,
    smear: { cx: 35, cy: 27, rOuter: 30, rInner: 16, aStart: 1.5, aEnd: -1.2 },
  },
  atk2_follow: {
    head: [33, 12], neck: [33, 17],
    shL: [27, 20], shR: [38, 20],
    waist: [32, 33],
    elL: [24, 27], haL: [21, 32],
    elR: [42, 15], haR: [44, 10],
    knL: [30, 44], ftL: [28, 57],
    knR: [36, 44], ftR: [36, 57],
    strideL: -0.3, strideR: 0.5,
    swordAngle: -1.35, swordLen: 23,
    smear: { cx: 35, cy: 26, rOuter: 28, rInner: 21, aStart: 0.2, aEnd: -1.3, faint: true },
  },
  atk3_windup: {
    head: [31, 8], neck: [31, 13],
    shL: [25, 16], shR: [36, 16],
    waist: [31, 28],
    elL: [25, 10], haL: [29, 6],
    elR: [37, 10], haR: [34, 5],
    knL: [29, 39], ftL: [26, 48],
    knR: [37, 37], ftR: [35, 46],
    strideL: -0.5, strideR: 0.6,
    swordAngle: -1.62, swordLen: 23,
  },
  atk3_slash: {
    head: [36, 13], neck: [35, 18],
    shL: [29, 21], shR: [40, 21],
    waist: [33, 33],
    elL: [22, 24], haL: [16, 25],
    elR: [46, 24], haR: [53, 26],
    knL: [29, 44], ftL: [24, 55],
    knR: [40, 44], ftR: [38, 56],
    strideL: -0.9, strideR: 1.0,
    swordAngle: 0.05, swordLen: 25,
    smear: { cx: 33, cy: 26, rOuter: 30, rInner: 17, aStart: -2.98, aEnd: 0.68, isFinisher: true },
  },
  atk3_follow: {
    head: [37, 17], neck: [35, 22],
    shL: [29, 25], shR: [40, 25],
    waist: [33, 37],
    elL: [23, 29], haL: [18, 32],
    elR: [45, 31], haR: [50, 35],
    knL: [29, 47], ftL: [25, 57],
    knR: [40, 47], ftR: [38, 57],
    strideL: -0.7, strideR: 0.9,
    swordAngle: 0.45, swordLen: 24,
    smear: { cx: 34, cy: 28, rOuter: 29, rInner: 22, aStart: -1.4, aEnd: 0.65, isFinisher: true, faint: true },
  },

  // ==================== WEAPON-SPECIFIC SIGNATURE POSES ====================

  // --- 1. PALM (都市龙王): Uppercut Knee, Double-Palm Shockwave, High Spin Kick ---
  palm_uppercut_slash: {
    head: [35, 11], neck: [34, 16],
    shL: [28, 19], shR: [38, 18],
    waist: [33, 31],
    elL: [24, 26], haL: [20, 31],
    elR: [43, 18], haR: [46, 10],
    knL: [30, 44], ftL: [29, 57],
    knR: [40, 39], ftR: [36, 48],
    strideL: -0.3, strideR: 1.2,
    swordAngle: -1.35, swordLen: 18,
    smear: { cx: 36, cy: 25, rOuter: 27, rInner: 14, aStart: 1.2, aEnd: -1.4 },
  },
  palm_thrust_windup: {
    head: [29, 17], neck: [30, 22],
    shL: [25, 25], shR: [35, 25],
    waist: [30, 36],
    elL: [22, 30], haL: [28, 30],
    elR: [31, 31], haR: [34, 30],
    knL: [28, 46], ftL: [26, 57],
    knR: [36, 46], ftR: [36, 57],
    strideL: -0.5, strideR: 0.5,
    swordAngle: 0.0, swordLen: 18,
  },
  palm_thrust_strike: {
    head: [38, 16], neck: [36, 21],
    shL: [31, 24], shR: [41, 24],
    waist: [35, 35],
    elL: [41, 27], haL: [48, 27],
    elR: [45, 25], haR: [53, 25],
    knL: [29, 46], ftL: [23, 56],
    knR: [41, 46], ftR: [39, 57],
    strideL: -0.9, strideR: 1.1,
    swordAngle: 0.0, swordLen: 18,
    thrustSmear: { x0: 44, y0: 26, x1: 62, y1: 26, w0: 3, w1: 11, isFinisher: true },
  },
  palm_spin_windup: {
    head: [30, 15], neck: [30, 20],
    shL: [26, 23], shR: [35, 23],
    waist: [31, 35],
    elL: [35, 27], haL: [39, 25],
    elR: [25, 27], haR: [21, 29],
    knL: [30, 45], ftL: [30, 57],
    knR: [33, 44], ftR: [29, 51],
    strideL: 0, strideR: -0.4,
    swordAngle: 2.2, swordLen: 18,
  },
  palm_spin_kick: {
    head: [29, 15], neck: [30, 20],
    shL: [25, 23], shR: [34, 22],
    waist: [32, 34],
    elL: [20, 26], haL: [15, 27],
    elR: [39, 25], haR: [43, 28],
    knL: [30, 45], ftL: [29, 57],
    knR: [41, 39], ftR: [50, 37],
    strideL: 0, strideR: 1.5,
    swordAngle: -0.15, swordLen: 18,
    smear: { cx: 34, cy: 36, rOuter: 26, rInner: 15, aStart: -0.9, aEnd: 0.55, isFinisher: true },
  },

  // --- 2. SWORD / BLADE (修仙剑仙): Iaido Draw, Linear Fencing Thrust, Helm Splitter ---
  sword_iaido_coil: {
    head: [34, 20], neck: [33, 25],
    shL: [27, 28], shR: [37, 28],
    waist: [32, 39],
    elL: [25, 34], haL: [29, 36],
    elR: [35, 35], haR: [31, 37],
    knL: [28, 48], ftL: [25, 57],
    knR: [39, 47], ftR: [37, 57],
    strideL: -0.7, strideR: 0.8,
    swordAngle: 2.88, swordLen: 22,
  },
  sword_thrust_strike: {
    head: [39, 16], neck: [37, 21],
    shL: [31, 24], shR: [42, 23],
    waist: [35, 35],
    elL: [23, 25], haL: [16, 26],
    elR: [47, 24], haR: [54, 24],
    knL: [29, 46], ftL: [22, 56],
    knR: [41, 46], ftR: [39, 57],
    strideL: -1.0, strideR: 1.2,
    swordAngle: 0.0, swordLen: 26,
    thrustSmear: { x0: 40, y0: 24, x1: 63, y1: 24, w0: 2, w1: 7 },
  },
  sword_helm_leap: {
    head: [33, 7], neck: [33, 12],
    shL: [27, 15], shR: [38, 15],
    waist: [32, 27],
    elL: [29, 8], haL: [33, 4],
    elR: [38, 8], haR: [35, 4],
    knL: [29, 37], ftL: [25, 45],
    knR: [38, 35], ftR: [34, 44],
    strideL: -0.4, strideR: 0.7,
    swordAngle: -1.85, swordLen: 24,
  },
  sword_helm_slam: {
    head: [37, 18], neck: [36, 23],
    shL: [30, 26], shR: [40, 26],
    waist: [34, 37],
    elL: [24, 30], haL: [19, 33],
    elR: [45, 32], haR: [50, 39],
    knL: [29, 47], ftL: [24, 57],
    knR: [40, 47], ftR: [38, 57],
    strideL: -0.8, strideR: 1.0,
    swordAngle: 0.65, swordLen: 25,
    smear: { cx: 35, cy: 26, rOuter: 31, rInner: 16, aStart: -2.2, aEnd: 0.85, isFinisher: true },
  },

  // --- 3. FLASHLIGHT (404 核验员): High Beam Cone, Talisman Flick, Seal Slam ---
  exorcist_beam_hold: {
    head: [34, 15], neck: [33, 20],
    shL: [28, 23], shR: [38, 23],
    waist: [32, 35],
    elL: [38, 27], haL: [45, 24],
    elR: [42, 26], haR: [48, 24],
    knL: [29, 45], ftL: [26, 57],
    knR: [38, 45], ftR: [37, 57],
    strideL: -0.6, strideR: 0.7,
    swordAngle: -0.05, swordLen: 14,
    thrustSmear: { x0: 50, y0: 24, x1: 63, y1: 24, w0: 3, w1: 14 },
  },
  exorcist_talisman_cast: {
    head: [35, 13], neck: [34, 18],
    shL: [28, 21], shR: [39, 21],
    waist: [33, 34],
    elL: [38, 22], haL: [46, 18],
    elR: [25, 27], haR: [20, 31],
    knL: [30, 45], ftL: [27, 57],
    knR: [38, 45], ftR: [37, 57],
    strideL: -0.5, strideR: 0.7,
    swordAngle: 2.3, swordLen: 12,
    smear: { cx: 37, cy: 23, rOuter: 26, rInner: 15, aStart: -1.5, aEnd: 0.35 },
  },

  // --- 4. CROWBAR (末世安全官): Low Sweep, Breach Ram ---
  crowbar_low_strike: {
    head: [36, 20], neck: [35, 25],
    shL: [29, 28], shR: [39, 28],
    waist: [33, 39],
    elL: [24, 33], haL: [19, 37],
    elR: [44, 35], haR: [50, 39],
    knL: [29, 48], ftL: [24, 57],
    knR: [40, 48], ftR: [38, 57],
    strideL: -0.8, strideR: 1.0,
    swordAngle: 0.25, swordLen: 20,
    smear: { cx: 35, cy: 38, rOuter: 28, rInner: 16, aStart: -0.5, aEnd: 0.85 },
  },

  // --- 5. BOSS SIGNATURE POSES ---
  boss_cannon_fire: {
    head: [31, 15], neck: [31, 20],
    shL: [25, 23], shR: [38, 23],
    waist: [31, 35],
    elL: [36, 27], haL: [43, 25],
    elR: [41, 27], haR: [48, 25],
    knL: [28, 46], ftL: [25, 57],
    knR: [38, 46], ftR: [37, 57],
    strideL: -0.6, strideR: 0.7,
    swordAngle: 0.0, swordLen: 22,
    thrustSmear: { x0: 50, y0: 25, x1: 63, y1: 25, w0: 5, w1: 14, isFinisher: true },
  },
  boss_royal_stomp: {
    head: [34, 13], neck: [34, 18],
    shL: [27, 21], shR: [41, 21],
    waist: [33, 33],
    elL: [21, 24], haL: [16, 21],
    elR: [46, 22], haR: [50, 17],
    knL: [30, 44], ftL: [28, 57],
    knR: [40, 39], ftR: [39, 47],
    strideL: -0.3, strideR: 1.1,
    swordAngle: -0.85, swordLen: 22,
    smear: { cx: 35, cy: 48, rOuter: 24, rInner: 14, aStart: -0.4, aEnd: 3.5, isFinisher: true },
  },
  boss_staff_levitate: {
    head: [32, 9], neck: [32, 14],
    shL: [25, 17], shR: [39, 17],
    waist: [32, 29],
    elL: [21, 14], haL: [17, 10],
    elR: [43, 13], haR: [46, 8],
    knL: [29, 39], ftL: [27, 48],
    knR: [36, 38], ftR: [35, 47],
    strideL: 0, strideR: 0,
    swordAngle: -1.45, swordLen: 26,
    smear: { cx: 32, cy: 24, rOuter: 29, rInner: 18, aStart: -3.0, aEnd: 3.0, isFinisher: true },
  },
  boss_shears_cross: {
    head: [37, 16], neck: [36, 21],
    shL: [30, 24], shR: [40, 24],
    waist: [34, 35],
    elL: [40, 28], haL: [47, 25],
    elR: [45, 26], haR: [52, 28],
    knL: [29, 46], ftL: [24, 56],
    knR: [40, 46], ftR: [38, 57],
    strideL: -0.8, strideR: 1.0,
    swordAngle: 0.05, swordLen: 24,
    smear: { cx: 36, cy: 27, rOuter: 30, rInner: 15, aStart: -1.6, aEnd: 1.2, isFinisher: true },
  },

  // --- Utility Poses (Dash, Hurt, Victory) ---
  dash: {
    head: [40, 17], neck: [38, 22],
    shL: [32, 25], shR: [41, 25],
    waist: [33, 36],
    elL: [25, 28], haL: [19, 30],
    elR: [35, 31], haR: [29, 35],
    knL: [28, 45], ftL: [21, 51],
    knR: [39, 45], ftR: [37, 56],
    strideL: -1.2, strideR: 1.1,
    swordAngle: 2.95, swordLen: 22,
  },
  hurt: {
    head: [27, 15], neck: [28, 20],
    shL: [24, 23], shR: [34, 23],
    waist: [30, 35],
    elL: [33, 27], haL: [39, 25],
    elR: [36, 29], haR: [41, 32],
    knL: [29, 45], ftL: [27, 57],
    knR: [35, 45], ftR: [36, 57],
    strideL: -0.3, strideR: 0.3,
    swordAngle: 0.85, swordLen: 20,
    blink: true, hurtFace: true,
  },
  // ==================== RANGED WEAPON POSES (BOW / PISTOL / DUAL PISTOL / RIFLE / SHOTGUN) ====================
  bow_draw_aim: {
    head: [33, 15], neck: [32, 20],
    shL: [27, 23], shR: [38, 23],
    waist: [32, 35],
    elL: [24, 24], haL: [29, 23],
    elR: [42, 24], haR: [47, 23],
    knL: [29, 45], ftL: [26, 57],
    knR: [38, 45], ftR: [37, 57],
    strideL: -0.6, strideR: 0.7,
    swordAngle: 0.0, swordLen: 18,
    bowDraw: 1.0,
  },
  bow_release_shot: {
    head: [34, 15], neck: [33, 20],
    shL: [27, 23], shR: [39, 23],
    waist: [32, 35],
    elL: [22, 23], haL: [18, 24],
    elR: [43, 24], haR: [48, 23],
    knL: [29, 45], ftL: [26, 57],
    knR: [38, 45], ftR: [37, 57],
    strideL: -0.6, strideR: 0.7,
    swordAngle: 0.0, swordLen: 18,
    bowDraw: 0.1,
    arrowVolley: { x0: 46, y0: 23, ang: 0.0, count: 1, spread: 0, len: 18 },
  },
  bow_power_charge: {
    head: [31, 18], neck: [31, 23],
    shL: [25, 26], shR: [37, 26],
    waist: [31, 37],
    elL: [21, 27], haL: [26, 25],
    elR: [42, 26], haR: [47, 25],
    knL: [28, 47], ftL: [24, 57],
    knR: [39, 47], ftR: [38, 57],
    strideL: -0.8, strideR: 0.9,
    swordAngle: 0.0, swordLen: 18,
    bowDraw: 1.35, swordGlint: true,
  },
  bow_power_fire: {
    head: [32, 17], neck: [32, 22],
    shL: [26, 25], shR: [38, 25],
    waist: [31, 36],
    elL: [20, 25], haL: [15, 27],
    elR: [43, 25], haR: [48, 25],
    knL: [28, 47], ftL: [24, 57],
    knR: [39, 47], ftR: [38, 57],
    strideL: -0.8, strideR: 0.9,
    swordAngle: 0.0, swordLen: 18,
    bowDraw: 0.05,
    thrustSmear: { x0: 44, y0: 25, x1: 63, y1: 25, w0: 2, w1: 6, isFinisher: true },
    arrowVolley: { x0: 45, y0: 25, ang: 0.0, count: 1, spread: 0, len: 20 },
  },
  bow_jump_volley: {
    head: [30, 8], neck: [30, 13],
    shL: [25, 16], shR: [36, 16],
    waist: [30, 28],
    elL: [22, 18], haL: [25, 19],
    elR: [40, 20], haR: [45, 24],
    knL: [28, 38], ftL: [24, 46],
    knR: [36, 36], ftR: [32, 43],
    strideL: -0.5, strideR: 0.7,
    swordAngle: 0.42, swordLen: 18,
    bowDraw: 0.25,
    arrowVolley: { x0: 44, y0: 25, ang: 0.42, count: 3, spread: 0.26, len: 18 },
  },
  bow_slide_shot: {
    head: [31, 23], neck: [31, 28],
    shL: [26, 31], shR: [36, 31],
    waist: [31, 42],
    elL: [22, 31], haL: [26, 30],
    elR: [41, 31], haR: [46, 30],
    knL: [27, 50], ftL: [23, 57],
    knR: [41, 51], ftR: [48, 56],
    strideL: -0.7, strideR: 1.3,
    swordAngle: -0.08, swordLen: 18,
    bowDraw: 0.15,
    arrowVolley: { x0: 45, y0: 30, ang: -0.08, count: 2, spread: 0.14, len: 18 },
  },
  gun_quick_fire: {
    head: [34, 15], neck: [33, 20],
    shL: [28, 23], shR: [38, 23],
    waist: [32, 35],
    elL: [24, 28], haL: [21, 31],
    elR: [42, 24], haR: [48, 23],
    knL: [29, 45], ftL: [26, 57],
    knR: [38, 45], ftR: [37, 57],
    strideL: -0.5, strideR: 0.7,
    swordAngle: 0.0, swordLen: 12,
    muzzleFlash: { x: 54, y: 22, ang: 0.0, size: 6, tracerLen: 12 },
  },
  gun_double_tap: {
    head: [32, 15], neck: [32, 20],
    shL: [26, 23], shR: [37, 23],
    waist: [31, 35],
    elL: [37, 26], haL: [44, 26],
    elR: [42, 23], haR: [48, 22],
    knL: [29, 45], ftL: [26, 57],
    knR: [38, 45], ftR: [37, 57],
    strideL: -0.5, strideR: 0.7,
    swordAngle: -0.06, swordLen: 12,
    muzzleFlash: { x: 54, y: 21, ang: -0.06, size: 7, tracerLen: 13, dual: true, lx: 50, ly: 26 },
  },
  gun_fan_hammer: {
    head: [35, 19], neck: [34, 24],
    shL: [28, 27], shR: [39, 27],
    waist: [33, 38],
    elL: [36, 32], haL: [42, 33],
    elR: [41, 33], haR: [46, 33],
    knL: [29, 47], ftL: [25, 57],
    knR: [39, 47], ftR: [38, 57],
    strideL: -0.7, strideR: 0.9,
    swordAngle: 0.04, swordLen: 12,
    muzzleFlash: { x: 52, y: 33, ang: 0.04, size: 8, tracerLen: 14 },
    smear: { cx: 46, cy: 33, rOuter: 18, rInner: 11, aStart: -0.55, aEnd: 0.55 },
  },
  gun_spin_360: {
    head: [32, 9], neck: [32, 14],
    shL: [26, 17], shR: [38, 17],
    waist: [32, 29],
    elL: [20, 19], haL: [14, 19],
    elR: [44, 19], haR: [50, 19],
    knL: [29, 39], ftL: [25, 47],
    knR: [37, 38], ftR: [34, 46],
    strideL: -0.4, strideR: 0.6,
    swordAngle: 0.0, swordLen: 12,
    muzzleFlash: { x: 56, y: 19, ang: 0.0, size: 7, tracerLen: 10, dual: true, lx: 8, ly: 19, lang: Math.PI },
    smear: { cx: 32, cy: 20, rOuter: 27, rInner: 19, aStart: -2.9, aEnd: 2.9, isFinisher: true },
  },
  rifle_aim_burst: {
    head: [35, 16], neck: [34, 21],
    shL: [28, 24], shR: [39, 24],
    waist: [33, 35],
    elL: [38, 27], haL: [44, 25],
    elR: [35, 28], haR: [39, 26],
    knL: [29, 46], ftL: [25, 57],
    knR: [39, 46], ftR: [38, 57],
    strideL: -0.7, strideR: 0.8,
    swordAngle: 0.0, swordLen: 20,
    muzzleFlash: { x: 56, y: 24, ang: 0.0, size: 7, tracerLen: 12 },
  },
  rifle_hip_spray: {
    head: [36, 19], neck: [35, 24],
    shL: [29, 27], shR: [40, 27],
    waist: [34, 38],
    elL: [39, 32], haL: [45, 31],
    elR: [34, 33], haR: [39, 32],
    knL: [29, 47], ftL: [25, 57],
    knR: [40, 47], ftR: [38, 57],
    strideL: -0.8, strideR: 1.0,
    swordAngle: 0.05, swordLen: 20,
    muzzleFlash: { x: 56, y: 32, ang: 0.05, size: 8, tracerLen: 12 },
  },
  rifle_recoil_blast: {
    head: [30, 14], neck: [31, 19],
    shL: [25, 22], shR: [36, 22],
    waist: [31, 34],
    elL: [36, 24], haL: [42, 22],
    elR: [33, 26], haR: [37, 24],
    knL: [28, 45], ftL: [24, 57],
    knR: [38, 45], ftR: [37, 57],
    strideL: -0.7, strideR: 0.8,
    swordAngle: -0.18, swordLen: 20,
    muzzleFlash: { x: 54, y: 20, ang: -0.18, size: 10, tracerLen: 10 },
    thrustSmear: { x0: 50, y0: 21, x1: 63, y1: 18, w0: 3, w1: 12, isFinisher: true },
  },
  rifle_kneel_snipe: {
    head: [34, 21], neck: [33, 26],
    shL: [27, 29], shR: [38, 29],
    waist: [32, 41],
    elL: [38, 32], haL: [44, 29],
    elR: [35, 33], haR: [39, 30],
    knL: [28, 54], ftL: [23, 57],
    knR: [39, 46], ftR: [39, 57],
    strideL: -0.6, strideR: 0.9,
    swordAngle: 0.0, swordLen: 22,
    muzzleFlash: { x: 57, y: 29, ang: 0.0, size: 6, tracerLen: 14 },
    thrustSmear: { x0: 52, y0: 29, x1: 63, y1: 29, w0: 1.5, w1: 3 },
  },

  // --- V30 Expanded Heavy / Polearm / Chainsaw / Gatling / Launcher / Bomb Poses ---
  palm_dragon_roar: {
    head: [37, 15], neck: [36, 20],
    shL: [29, 23], shR: [40, 22],
    waist: [35, 35],
    elL: [42, 24], haL: [52, 22],
    elR: [45, 25], haR: [55, 24],
    knL: [26, 46], ftL: [18, 57],
    knR: [43, 45], ftR: [47, 57],
    strideL: -1.1, strideR: 1.25,
    swordAngle: 0.04, swordLen: 14,
    smear: { cx: 48, cy: 24, r: 16, a0: -1.05, a1: 1.05, thick: 8, isFinisher: true },
    thrustSmear: { x0: 36, y0: 23, x1: 63, y1: 23, w0: 5, w1: 15, isFinisher: true },
  },
  heavy_cleave_windup: {
    head: [28, 15], neck: [29, 20],
    shL: [23, 22], shR: [34, 21],
    waist: [30, 35],
    elL: [22, 14], haL: [20, 8],
    elR: [27, 13], haR: [23, 7],
    knL: [26, 46], ftL: [22, 57],
    knR: [38, 45], ftR: [41, 57],
    strideL: -0.7, strideR: 0.85,
    swordAngle: -2.42, swordLen: 27,
    swordGlint: true,
  },
  heavy_cleave_slam: {
    head: [37, 18], neck: [36, 23],
    shL: [30, 25], shR: [40, 25],
    waist: [34, 37],
    elL: [42, 31], haL: [47, 38],
    elR: [45, 32], haR: [50, 39],
    knL: [25, 47], ftL: [18, 57],
    knR: [44, 46], ftR: [48, 57],
    strideL: -1.1, strideR: 1.3,
    swordAngle: 0.42, swordLen: 28,
    smear: { cx: 36, cy: 26, r: 26, a0: -2.25, a1: 0.58, thick: 10, isFinisher: true },
  },
  halberd_sweep_windup: {
    head: [29, 14], neck: [30, 19],
    shL: [24, 22], shR: [35, 22],
    waist: [31, 35],
    elL: [21, 27], haL: [18, 25],
    elR: [25, 26], haR: [21, 23],
    knL: [27, 45], ftL: [23, 57],
    knR: [38, 45], ftR: [41, 57],
    strideL: -0.6, strideR: 0.8,
    swordAngle: 2.75, swordLen: 27,
  },
  halberd_sweep_slash: {
    head: [36, 15], neck: [35, 20],
    shL: [28, 22], shR: [40, 22],
    waist: [34, 35],
    elL: [37, 25], haL: [43, 24],
    elR: [44, 24], haR: [51, 23],
    knL: [25, 46], ftL: [19, 57],
    knR: [43, 45], ftR: [47, 57],
    strideL: -1.0, strideR: 1.2,
    swordAngle: -0.06, swordLen: 28,
    smear: { cx: 34, cy: 24, r: 27, a0: -2.5, a1: 0.65, thick: 8, isFinisher: true },
  },
  halberd_sky_thrust: {
    head: [36, 13], neck: [35, 18],
    shL: [28, 21], shR: [39, 20],
    waist: [34, 34],
    elL: [37, 22], haL: [43, 19],
    elR: [44, 19], haR: [52, 15],
    knL: [26, 45], ftL: [19, 57],
    knR: [43, 44], ftR: [46, 56],
    strideL: -1.0, strideR: 1.15,
    swordAngle: -0.34, swordLen: 28,
    swordGlint: true,
    thrustSmear: { x0: 32, y0: 23, x1: 63, y1: 10, w0: 4, w1: 12, isFinisher: true },
  },
  chainsaw_rev_windup: {
    head: [33, 16], neck: [33, 21],
    shL: [27, 24], shR: [37, 24],
    waist: [32, 36],
    elL: [31, 30], haL: [37, 29],
    elR: [33, 32], haR: [39, 31],
    knL: [27, 46], ftL: [23, 57],
    knR: [39, 46], ftR: [42, 57],
    strideL: -0.65, strideR: 0.85,
    swordAngle: -0.14, swordLen: 22,
  },
  chainsaw_rev_thrust: {
    head: [38, 16], neck: [37, 21],
    shL: [30, 23], shR: [41, 23],
    waist: [35, 36],
    elL: [41, 27], haL: [47, 26],
    elR: [43, 29], haR: [49, 28],
    knL: [25, 46], ftL: [18, 57],
    knR: [44, 45], ftR: [48, 57],
    strideL: -1.1, strideR: 1.25,
    swordAngle: -0.05, swordLen: 23,
    thrustSmear: { x0: 40, y0: 27, x1: 63, y1: 25, w0: 6, w1: 13, isFinisher: true },
  },
  gatling_brace_fire: {
    head: [32, 16], neck: [32, 21],
    shL: [26, 23], shR: [37, 24],
    waist: [31, 36],
    elL: [35, 29], haL: [42, 30],
    elR: [33, 32], haR: [38, 33],
    knL: [26, 46], ftL: [21, 57],
    knR: [39, 46], ftR: [43, 57],
    strideL: -0.85, strideR: 0.95,
    swordAngle: 0.02, swordLen: 22,
    muzzleFlash: { x: 58, y: 32, ang: 0.02, size: 10, tracerLen: 12 },
    thrustSmear: { x0: 50, y0: 32, x1: 63, y1: 32, w0: 4, w1: 10 },
  },
  gatling_sweep_fire: {
    head: [31, 15], neck: [31, 20],
    shL: [25, 23], shR: [37, 23],
    waist: [31, 36],
    elL: [35, 27], haL: [43, 27],
    elR: [33, 30], haR: [39, 30],
    knL: [26, 46], ftL: [20, 57],
    knR: [39, 46], ftR: [43, 57],
    strideL: -0.9, strideR: 1.0,
    swordAngle: -0.15, swordLen: 22,
    muzzleFlash: { x: 58, y: 27, ang: -0.15, size: 12, tracerLen: 14 },
    smear: { cx: 38, cy: 30, r: 22, a0: -0.5, a1: 0.35, thick: 5, isFinisher: true },
  },
  launcher_aim_brace: {
    head: [32, 15], neck: [32, 20],
    shL: [26, 22], shR: [37, 22],
    waist: [32, 35],
    elL: [36, 25], haL: [43, 21],
    elR: [34, 26], haR: [39, 23],
    knL: [28, 45], ftL: [24, 57],
    knR: [38, 45], ftR: [41, 57],
    strideL: -0.6, strideR: 0.75,
    swordAngle: -0.34, swordLen: 20,
  },
  launcher_recoil_fire: {
    head: [29, 14], neck: [30, 19],
    shL: [24, 22], shR: [35, 22],
    waist: [30, 35],
    elL: [34, 23], haL: [40, 18],
    elR: [32, 25], haR: [36, 21],
    knL: [26, 45], ftL: [21, 57],
    knR: [38, 45], ftR: [41, 57],
    strideL: -0.8, strideR: 0.9,
    swordAngle: -0.45, swordLen: 20,
    muzzleFlash: { x: 52, y: 14, ang: -0.45, size: 11, tracerLen: 10 },
    thrustSmear: { x0: 46, y0: 17, x1: 62, y1: 10, w0: 5, w1: 13, isFinisher: true },
  },
  mortar_lob_windup: {
    head: [30, 15], neck: [31, 20],
    shL: [25, 22], shR: [36, 22],
    waist: [31, 35],
    elL: [24, 17], haL: [25, 11],
    elR: [30, 16], haR: [29, 10],
    knL: [28, 46], ftL: [24, 57],
    knR: [38, 45], ftR: [40, 57],
    strideL: -0.5, strideR: 0.7,
    swordAngle: -1.8, swordLen: 14,
  },
  mortar_lob_throw: {
    head: [35, 14], neck: [34, 19],
    shL: [28, 22], shR: [39, 21],
    waist: [33, 35],
    elL: [36, 24], haL: [41, 21],
    elR: [43, 18], haR: [50, 13],
    knL: [26, 46], ftL: [20, 57],
    knR: [41, 45], ftR: [45, 57],
    strideL: -0.9, strideR: 1.05,
    swordAngle: -0.62, swordLen: 15,
    smear: { cx: 36, cy: 22, r: 18, a0: -2.1, a1: -0.3, thick: 6 },
  },
  stagger_break: {
    head: [27, 19], neck: [29, 24],
    shL: [24, 27], shR: [35, 28],
    waist: [30, 39],
    elL: [20, 34], haL: [18, 41],
    elR: [38, 35], haR: [41, 43],
    knL: [26, 49], ftL: [22, 57],
    knR: [38, 50], ftR: [41, 57],
    strideL: -0.5, strideR: 0.5,
    hurtFace: true,
    swordAngle: 0.85, swordLen: 18,
  },

  // --- V30 Dedicated Mount Riding & Sword-Surfing Poses ---
  ride_saddle_idle_0: {
    head: [33, 13], neck: [33, 18],
    shL: [27, 21], shR: [38, 21],
    waist: [32, 33],
    elL: [37, 26], haL: [43, 27],
    elR: [34, 27], haR: [39, 25],
    knL: [35, 42], ftL: [31, 51],
    knR: [41, 43], ftR: [37, 52],
    strideL: 0.25, strideR: 0.45,
    useLegIK: false,
    swordAngle: -0.82, swordLen: 22,
  },
  ride_saddle_idle_1: {
    head: [33, 12], neck: [33, 17],
    shL: [27, 20], shR: [38, 20],
    waist: [32, 32],
    elL: [37, 25], haL: [43, 26],
    elR: [34, 26], haR: [39, 24],
    knL: [35, 41], ftL: [31, 50],
    knR: [41, 42], ftR: [37, 51],
    strideL: 0.25, strideR: 0.45,
    useLegIK: false,
    swordAngle: -0.76, swordLen: 22,
  },
  ride_saddle_move_0: {
    head: [36, 13], neck: [35, 18],
    shL: [29, 21], shR: [39, 21],
    waist: [32, 33],
    elL: [39, 25], haL: [45, 25],
    elR: [36, 26], haR: [42, 24],
    knL: [36, 42], ftL: [30, 51],
    knR: [42, 42], ftR: [36, 51],
    strideL: 0.3, strideR: 0.55,
    useLegIK: false,
    swordAngle: -2.45, swordLen: 23,
  },
  ride_saddle_move_1: {
    head: [36, 11], neck: [35, 16],
    shL: [29, 19], shR: [39, 19],
    waist: [32, 31],
    elL: [39, 24], haL: [45, 24],
    elR: [36, 25], haR: [42, 23],
    knL: [36, 41], ftL: [30, 50],
    knR: [42, 41], ftR: [36, 50],
    strideL: 0.3, strideR: 0.55,
    useLegIK: false,
    swordAngle: -2.38, swordLen: 23,
  },
  ride_saddle_slash: {
    head: [37, 13], neck: [36, 18],
    shL: [29, 21], shR: [41, 21],
    waist: [33, 33],
    elL: [38, 25], haL: [44, 25],
    elR: [46, 23], haR: [53, 25],
    knL: [36, 42], ftL: [30, 51],
    knR: [42, 42], ftR: [36, 51],
    strideL: 0.3, strideR: 0.55,
    useLegIK: false,
    swordAngle: 0.18, swordLen: 25,
    smear: { cx: 38, cy: 23, r: 24, a0: -1.85, a1: 0.55, thick: 8, isFinisher: true },
  },
  ride_saddle_shoot: {
    head: [35, 13], neck: [34, 18],
    shL: [28, 21], shR: [39, 21],
    waist: [32, 33],
    elL: [38, 25], haL: [44, 25],
    elR: [44, 21], haR: [51, 20],
    knL: [36, 42], ftL: [30, 51],
    knR: [42, 42], ftR: [36, 51],
    strideL: 0.3, strideR: 0.55,
    useLegIK: false,
    swordAngle: -0.06, swordLen: 20,
    muzzleFlash: { x: 60, y: 19, ang: -0.06, size: 9, tracerLen: 12 },
  },
  ride_sword_surf_0: {
    head: [33, 12], neck: [33, 17],
    shL: [26, 20], shR: [38, 20],
    waist: [32, 33],
    elL: [22, 26], haL: [19, 30],
    elR: [37, 24], haR: [42, 20],
    knL: [28, 44], ftL: [25, 55],
    knR: [38, 44], ftR: [40, 55],
    strideL: -0.45, strideR: 0.65,
    swordAngle: -2.55, swordLen: 24,
    swordGlint: true,
  },
  ride_sword_surf_1: {
    head: [34, 11], neck: [34, 16],
    shL: [27, 19], shR: [39, 19],
    waist: [33, 32],
    elL: [22, 25], haL: [18, 29],
    elR: [38, 23], haR: [43, 19],
    knL: [28, 43], ftL: [25, 54],
    knR: [38, 43], ftR: [40, 54],
    strideL: -0.45, strideR: 0.65,
    swordAngle: -2.48, swordLen: 24,
  },
  ride_sword_slash: {
    head: [36, 12], neck: [35, 17],
    shL: [28, 20], shR: [40, 20],
    waist: [33, 33],
    elL: [22, 24], haL: [18, 27],
    elR: [46, 20], haR: [54, 18],
    knL: [27, 44], ftL: [24, 55],
    knR: [39, 43], ftR: [42, 55],
    strideL: -0.55, strideR: 0.75,
    swordAngle: -0.12, swordLen: 26,
    swordGlint: true,
    smear: { cx: 36, cy: 20, r: 25, a0: -2.1, a1: 0.45, thick: 8, isFinisher: true },
  },
  ride_sword_sprint_0: {
    head: [36, 14], neck: [35, 19],
    shL: [28, 22], shR: [40, 21],
    waist: [31, 35],
    elL: [23, 27], haL: [18, 29],
    elR: [43, 22], haR: [49, 19],
    knL: [27, 45], ftL: [23, 55],
    knR: [39, 45], ftR: [42, 55],
    strideL: -0.6, strideR: 0.8,
    swordAngle: -2.65, swordLen: 24,
    swordGlint: true,
  },
  ride_sword_sprint_1: {
    head: [37, 13], neck: [36, 18],
    shL: [29, 21], shR: [41, 20],
    waist: [32, 34],
    elL: [23, 26], haL: [18, 28],
    elR: [44, 21], haR: [50, 18],
    knL: [27, 44], ftL: [23, 54],
    knR: [39, 44], ftR: [42, 54],
    strideL: -0.6, strideR: 0.8,
    swordAngle: -2.58, swordLen: 24,
  },
  ride_sword_shoot: {
    head: [35, 12], neck: [34, 17],
    shL: [27, 20], shR: [39, 20],
    waist: [32, 33],
    elL: [22, 25], haL: [18, 28],
    elR: [45, 20], haR: [52, 19],
    knL: [28, 44], ftL: [25, 55],
    knR: [38, 44], ftR: [40, 55],
    strideL: -0.45, strideR: 0.65,
    swordAngle: -0.05, swordLen: 20,
    muzzleFlash: { x: 60, y: 18, ang: -0.05, size: 9, tracerLen: 12 },
  },
  // 1) Upright Scooter / Patrol Bike Commuter Posture (knees bent 90 deg, feet on deck, hands on narrow bars)
  ride_scooter_idle_0: {
    head: [33, 13], neck: [33, 18],
    shL: [28, 21], shR: [36, 21],
    waist: [31, 34],
    elL: [36, 26], haL: [42, 26],
    elR: [38, 27], haR: [44, 27],
    knL: [38, 41], ftL: [38, 51],
    knR: [40, 42], ftR: [40, 52],
    strideL: 0.35, strideR: 0.45,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.4, swordLen: 20,
  },
  ride_scooter_idle_1: {
    head: [33, 12], neck: [33, 17],
    shL: [28, 20], shR: [36, 20],
    waist: [31, 33],
    elL: [36, 25], haL: [42, 26],
    elR: [38, 26], haR: [44, 27],
    knL: [38, 41], ftL: [38, 51],
    knR: [40, 42], ftR: [40, 52],
    strideL: 0.35, strideR: 0.45,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.4, swordLen: 20,
  },
  ride_scooter_move_0: {
    head: [35, 13], neck: [34, 18],
    shL: [29, 21], shR: [37, 21],
    waist: [31, 34],
    elL: [37, 25], haL: [43, 25],
    elR: [39, 26], haR: [45, 26],
    knL: [38, 41], ftL: [38, 51],
    knR: [40, 42], ftR: [40, 52],
    strideL: 0.35, strideR: 0.45,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.5, swordLen: 20,
  },
  ride_scooter_move_1: {
    head: [35, 12], neck: [34, 17],
    shL: [29, 20], shR: [37, 20],
    waist: [31, 33],
    elL: [37, 25], haL: [43, 25],
    elR: [39, 26], haR: [45, 26],
    knL: [38, 40], ftL: [38, 50],
    knR: [40, 41], ftR: [40, 51],
    strideL: 0.35, strideR: 0.45,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.5, swordLen: 20,
  },
  ride_scooter_slash: {
    head: [36, 13], neck: [35, 18],
    shL: [29, 21], shR: [39, 21],
    waist: [32, 34],
    elL: [37, 25], haL: [43, 25],
    elR: [45, 22], haR: [52, 24],
    knL: [38, 41], ftL: [38, 51],
    knR: [40, 42], ftR: [40, 52],
    strideL: 0.35, strideR: 0.45,
    useLegIK: false,
    swordAngle: 0.14, swordLen: 24,
    smear: { cx: 38, cy: 23, r: 23, a0: -1.75, a1: 0.5, thick: 7, isFinisher: true },
  },
  ride_scooter_shoot: {
    head: [35, 13], neck: [34, 18],
    shL: [29, 21], shR: [38, 21],
    waist: [31, 34],
    elL: [37, 25], haL: [43, 25],
    elR: [44, 21], haR: [51, 20],
    knL: [38, 41], ftL: [38, 51],
    knR: [40, 42], ftR: [40, 52],
    strideL: 0.35, strideR: 0.45,
    useLegIK: false,
    swordAngle: -0.05, swordLen: 20,
    muzzleFlash: { x: 60, y: 19, ang: -0.05, size: 9, tracerLen: 12 },
  },
  // 2) Low-Slung Heavy Flame Chopper Cruiser Posture (reclined torso, forward highway pegs, high ape-hanger grip)
  ride_chopper_idle_0: {
    head: [30, 14], neck: [30, 19],
    shL: [25, 22], shR: [35, 22],
    waist: [28, 35],
    elL: [36, 22], haL: [44, 20],
    elR: [38, 23], haR: [46, 21],
    knL: [37, 41], ftL: [46, 47],
    knR: [39, 42], ftR: [48, 48],
    strideL: 0.55, strideR: 0.68,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.55, swordLen: 21,
  },
  ride_chopper_idle_1: {
    head: [30, 13], neck: [30, 18],
    shL: [25, 21], shR: [35, 21],
    waist: [28, 34],
    elL: [36, 21], haL: [44, 19],
    elR: [38, 22], haR: [46, 20],
    knL: [37, 41], ftL: [46, 47],
    knR: [39, 42], ftR: [48, 48],
    strideL: 0.55, strideR: 0.68,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.55, swordLen: 21,
  },
  ride_chopper_move_0: {
    head: [31, 13], neck: [31, 18],
    shL: [26, 21], shR: [36, 21],
    waist: [28, 35],
    elL: [37, 21], haL: [45, 19],
    elR: [39, 22], haR: [47, 20],
    knL: [37, 41], ftL: [46, 47],
    knR: [39, 42], ftR: [48, 48],
    strideL: 0.55, strideR: 0.68,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.6, swordLen: 21,
  },
  ride_chopper_move_1: {
    head: [31, 12], neck: [31, 17],
    shL: [26, 20], shR: [36, 20],
    waist: [28, 34],
    elL: [37, 20], haL: [45, 19],
    elR: [39, 21], haR: [47, 20],
    knL: [37, 40], ftL: [46, 46],
    knR: [39, 41], ftR: [48, 47],
    strideL: 0.55, strideR: 0.68,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.6, swordLen: 21,
  },
  ride_chopper_slash: {
    head: [34, 13], neck: [33, 18],
    shL: [27, 21], shR: [39, 21],
    waist: [29, 35],
    elL: [37, 21], haL: [45, 19],
    elR: [46, 22], haR: [54, 24],
    knL: [37, 41], ftL: [46, 47],
    knR: [39, 42], ftR: [48, 48],
    strideL: 0.55, strideR: 0.68,
    useLegIK: false,
    swordAngle: 0.16, swordLen: 25,
    smear: { cx: 38, cy: 23, r: 24, a0: -1.8, a1: 0.55, thick: 8, isFinisher: true },
  },
  ride_chopper_shoot: {
    head: [33, 13], neck: [32, 18],
    shL: [27, 21], shR: [38, 21],
    waist: [29, 35],
    elL: [37, 21], haL: [45, 19],
    elR: [44, 20], haR: [52, 19],
    knL: [37, 41], ftL: [46, 47],
    knR: [39, 42], ftR: [48, 48],
    strideL: 0.55, strideR: 0.68,
    useLegIK: false,
    swordAngle: -0.05, swordLen: 20,
    muzzleFlash: { x: 60, y: 18, ang: -0.05, size: 9, tracerLen: 12 },
  },
  // 3) Beast Noble Cavalry Gallop Crouch
  ride_beast_sprint_0: {
    head: [38, 14], neck: [36, 19],
    shL: [30, 22], shR: [41, 22],
    waist: [31, 34],
    elL: [40, 25], haL: [46, 25],
    elR: [34, 27], haR: [27, 29],
    knL: [35, 42], ftL: [29, 50],
    knR: [41, 42], ftR: [35, 50],
    strideL: 0.3, strideR: 0.55,
    useLegIK: false,
    swordAngle: -2.6, swordLen: 23,
  },
  ride_beast_sprint_1: {
    head: [38, 12], neck: [36, 17],
    shL: [30, 20], shR: [41, 20],
    waist: [31, 32],
    elL: [40, 24], haL: [46, 24],
    elR: [34, 26], haR: [27, 28],
    knL: [35, 41], ftL: [29, 49],
    knR: [41, 41], ftR: [35, 49],
    strideL: 0.3, strideR: 0.55,
    useLegIK: false,
    swordAngle: -2.52, swordLen: 23,
  },
  // 5) Immortal Crane Poised Feather-Back Glide Posture (softly knelt/poised stance, wide wind-sleeves)
  ride_crane_idle_0: {
    head: [33, 12], neck: [33, 17],
    shL: [26, 20], shR: [38, 20],
    waist: [32, 33],
    elL: [23, 25], haL: [20, 27],
    elR: [41, 24], haR: [45, 22],
    knL: [33, 42], ftL: [29, 50],
    knR: [36, 43], ftR: [32, 51],
    strideL: 0.1, strideR: 0.25,
    useLegIK: false,
    swordAngle: -0.92, swordLen: 22,
  },
  ride_crane_idle_1: {
    head: [33, 11], neck: [33, 16],
    shL: [26, 19], shR: [38, 19],
    waist: [32, 32],
    elL: [22, 24], haL: [19, 25],
    elR: [41, 23], haR: [45, 21],
    knL: [33, 41], ftL: [29, 49],
    knR: [36, 42], ftR: [32, 50],
    strideL: 0.1, strideR: 0.25,
    useLegIK: false,
    swordAngle: -0.85, swordLen: 22,
  },
  ride_crane_move_0: {
    head: [35, 12], neck: [34, 17],
    shL: [27, 20], shR: [39, 20],
    waist: [32, 33],
    elL: [22, 24], haL: [17, 24],
    elR: [42, 23], haR: [47, 21],
    knL: [33, 42], ftL: [29, 50],
    knR: [36, 43], ftR: [32, 51],
    strideL: 0.1, strideR: 0.25,
    useLegIK: false,
    swordAngle: -2.45, swordLen: 23,
  },
  ride_crane_move_1: {
    head: [35, 10], neck: [34, 15],
    shL: [27, 18], shR: [39, 18],
    waist: [32, 31],
    elL: [22, 22], haL: [17, 21],
    elR: [42, 21], haR: [47, 19],
    knL: [33, 40], ftL: [29, 48],
    knR: [36, 41], ftR: [32, 49],
    strideL: 0.1, strideR: 0.25,
    useLegIK: false,
    swordAngle: -2.38, swordLen: 23,
  },
  ride_crane_slash: {
    head: [36, 12], neck: [35, 17],
    shL: [28, 20], shR: [40, 20],
    waist: [33, 33],
    elL: [22, 23], haL: [17, 24],
    elR: [46, 20], haR: [54, 19],
    knL: [33, 42], ftL: [29, 50],
    knR: [36, 43], ftR: [32, 51],
    strideL: 0.1, strideR: 0.25,
    useLegIK: false,
    swordAngle: -0.08, swordLen: 25,
    smear: { cx: 39, cy: 21, r: 24, a0: -1.65, a1: 0.55, thick: 8, isFinisher: true },
  },
  ride_crane_shoot: {
    head: [35, 12], neck: [34, 17],
    shL: [28, 20], shR: [39, 20],
    waist: [32, 33],
    elL: [22, 24], haL: [18, 25],
    elR: [45, 20], haR: [52, 19],
    knL: [33, 42], ftL: [29, 50],
    knR: [36, 43], ftR: [32, 51],
    strideL: 0.1, strideR: 0.25,
    useLegIK: false,
    swordAngle: -0.05, swordLen: 20,
    muzzleFlash: { x: 60, y: 18, ang: -0.05, size: 9, tracerLen: 12 },
  },

  // --- V40 Dedicated Humanoid Aquatic Tread & Breaststroke / Freestyle Swimming Poses ---
  swim_idle_0: {
    head: [33, 18], neck: [32, 23],
    shL: [25, 26], shR: [39, 26],
    waist: [31, 38],
    elL: [20, 29], haL: [15, 27],
    elR: [44, 29], haR: [49, 27],
    knL: [28, 47], ftL: [25, 54],
    knR: [36, 46], ftR: [39, 53],
    strideL: -0.35, strideR: 0.35,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.4, swordLen: 18,
  },
  swim_idle_1: {
    head: [33, 19.5], neck: [32, 24.5],
    shL: [26, 27.5], shR: [38, 27.5],
    waist: [31, 39.5],
    elL: [22, 31], haL: [19, 33],
    elR: [42, 31], haR: [45, 33],
    knL: [30, 48], ftL: [29, 55],
    knR: [34, 48], ftR: [35, 55],
    strideL: 0.15, strideR: -0.15,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.4, swordLen: 18,
  },
  swim_stroke_0: {
    head: [37, 18], neck: [35, 23],
    shL: [29, 26], shR: [40, 25],
    waist: [28, 37],
    elL: [39, 26], haL: [48, 25],
    elR: [43, 25], haR: [52, 24],
    knL: [23, 44], ftL: [17, 48],
    knR: [25, 45], ftR: [19, 51],
    strideL: -0.8, strideR: -0.6,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.6, swordLen: 18,
  },
  swim_stroke_1: {
    head: [36, 17], neck: [34, 22],
    shL: [27, 25], shR: [40, 25],
    waist: [28, 37],
    elL: [22, 28], haL: [16, 30],
    elR: [46, 28], haR: [49, 31],
    knL: [25, 43], ftL: [18, 45],
    knR: [22, 46], ftR: [16, 52],
    strideL: -0.5, strideR: -0.9,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.6, swordLen: 18,
  },
  swim_stroke_2: {
    head: [36, 18.5], neck: [34, 23.5],
    shL: [28, 26.5], shR: [39, 26.5],
    waist: [29, 38],
    elL: [24, 30], haL: [28, 29],
    elR: [35, 30], haR: [31, 31],
    knL: [22, 46], ftL: [16, 52],
    knR: [26, 43], ftR: [19, 45],
    strideL: -0.9, strideR: -0.4,
    useLegIK: false,
    stowedWeapon: true,
    swordAngle: -2.6, swordLen: 18,
  },
  victory: {
    head: [32, 13], neck: [32, 18],
    shL: [26, 21], shR: [38, 21],
    waist: [32, 34],
    elL: [24, 28], haL: [25, 34],
    elR: [42, 17], haR: [45, 11],
    knL: [30, 45], ftL: [29, 57],
    knR: [35, 45], ftR: [35, 57],
    strideL: 0, strideR: 0,
    swordAngle: -1.45, swordLen: 24,
    swordGlint: true,
  },
};

// ==================== EXPANDED MULTI-WEAPON & BOSS ACTION CLIPS ====================

export const MODULAR_POSE_CLIPS = {
  idle: {
    loop: true,
    steps: [
      { pose: 'idle_0', dur: 0.34 },
      { pose: 'idle_1', dur: 0.32 },
      { pose: 'idle_2', dur: 0.14 },
      { pose: 'idle_3', dur: 0.32 },
    ],
  },
  idle_flourish: {
    loop: false,
    steps: [
      { pose: 'idle_flourish_0', dur: 0.36, sx: 0.98, sy: 1.03 },
      { pose: 'idle_flourish_1', dur: 0.38, sx: 1.04, sy: 0.98 },
      { pose: 'idle_0', dur: 0.22, sx: 1.0, sy: 1.0 },
    ],
  },
  idle_look_around: {
    loop: false,
    steps: [
      { pose: 'idle_look_around_0', dur: 0.44, sx: 0.99, sy: 1.01 },
      { pose: 'idle_look_around_1', dur: 0.46, sx: 1.01, sy: 1.0 },
      { pose: 'idle_0', dur: 0.22, sx: 1.0, sy: 1.0 },
    ],
  },
  idle_stretch: {
    loop: false,
    steps: [
      { pose: 'idle_stretch_0', dur: 0.48, sx: 0.95, sy: 1.06 },
      { pose: 'idle_stretch_1', dur: 0.36, sx: 1.04, sy: 0.97 },
      { pose: 'idle_0', dur: 0.20, sx: 1.0, sy: 1.0 },
    ],
  },
  idle_check_device: {
    loop: false,
    steps: [
      { pose: 'idle_check_device_0', dur: 0.45, sx: 1.0, sy: 1.0 },
      { pose: 'idle_check_device_1', dur: 0.42, sx: 1.0, sy: 0.99 },
      { pose: 'idle_check_device_0', dur: 0.38, sx: 1.0, sy: 1.0 },
      { pose: 'idle_0', dur: 0.20, sx: 1.0, sy: 1.0 },
    ],
  },
  idle_drink: {
    loop: false,
    steps: [
      { pose: 'idle_drink_0', dur: 0.38, sx: 1.0, sy: 1.01 },
      { pose: 'idle_drink_1', dur: 0.44, sx: 0.98, sy: 1.03 },
      { pose: 'idle_drink_0', dur: 0.28, sx: 1.01, sy: 0.99 },
      { pose: 'idle_0', dur: 0.20, sx: 1.0, sy: 1.0 },
    ],
  },
  idle_adjust_outfit: {
    loop: false,
    steps: [
      { pose: 'idle_adjust_outfit_0', dur: 0.36, sx: 0.99, sy: 1.02 },
      { pose: 'idle_adjust_outfit_1', dur: 0.38, sx: 1.03, sy: 0.99 },
      { pose: 'idle_0', dur: 0.20, sx: 1.0, sy: 1.0 },
    ],
  },
  idle_rhythm_tap: {
    loop: false,
    steps: [
      { pose: 'idle_rhythm_tap_0', dur: 0.26, sx: 1.02, sy: 0.98 },
      { pose: 'idle_rhythm_tap_1', dur: 0.26, sx: 0.98, sy: 1.02 },
      { pose: 'idle_rhythm_tap_0', dur: 0.26, sx: 1.02, sy: 0.98 },
      { pose: 'idle_rhythm_tap_1', dur: 0.26, sx: 0.98, sy: 1.02 },
    ],
  },
  walk: {
    loop: true,
    steps: [
      { pose: 'walk_0', dur: 0.088 },
      { pose: 'walk_1', dur: 0.078 },
      { pose: 'walk_2', dur: 0.082 },
      { pose: 'walk_3', dur: 0.078 },
      { pose: 'walk_4', dur: 0.088 },
      { pose: 'walk_5', dur: 0.078 },
      { pose: 'walk_6', dur: 0.082 },
      { pose: 'walk_7', dur: 0.078 },
    ],
  },
  run: {
    loop: true,
    steps: [
      { pose: 'run_0', dur: 0.058 },
      { pose: 'run_1', dur: 0.054 },
      { pose: 'run_2', dur: 0.056 },
      { pose: 'run_3', dur: 0.054 },
      { pose: 'run_4', dur: 0.058 },
      { pose: 'run_5', dur: 0.054 },
      { pose: 'run_6', dur: 0.056 },
      { pose: 'run_7', dur: 0.054 },
    ],
  },

  // Generic fallbacks
  attack1: {
    loop: false,
    steps: [
      { pose: 'atk1_windup', dur: 0.055, sx: 0.92, sy: 1.06 },
      { pose: 'atk1_slash', dur: 0.175, sx: 1.12, sy: 0.94 },
      { pose: 'atk1_follow', dur: 0.085, sx: 1.03, sy: 0.98 },
      { pose: 'idle_0', dur: 0.045, sx: 1.0, sy: 1.0 },
    ],
  },
  attack2: {
    loop: false,
    steps: [
      { pose: 'atk2_windup', dur: 0.055, sx: 1.08, sy: 0.9 },
      { pose: 'atk2_slash', dur: 0.185, sx: 0.94, sy: 1.1 },
      { pose: 'atk2_follow', dur: 0.085, sx: 0.98, sy: 1.03 },
      { pose: 'idle_0', dur: 0.045, sx: 1.0, sy: 1.0 },
    ],
  },
  attack3: {
    loop: false,
    steps: [
      { pose: 'atk3_windup', dur: 0.085, sx: 0.92, sy: 1.11 },
      { pose: 'atk3_slash', dur: 0.24, sx: 1.14, sy: 0.93 },
      { pose: 'atk3_follow', dur: 0.115, sx: 1.06, sy: 0.95 },
      { pose: 'idle_0', dur: 0.05, sx: 1.0, sy: 1.0 },
    ],
  },

  // --- PALM (都市龙王) 5-Move Library ---
  palm_forehand: {
    loop: false,
    steps: [
      { pose: 'atk1_windup', dur: 0.055, sx: 0.91, sy: 1.06 },
      { pose: 'atk1_slash', dur: 0.175, sx: 1.13, sy: 0.93 },
      { pose: 'atk1_follow', dur: 0.085, sx: 1.03, sy: 0.98 },
      { pose: 'idle_0', dur: 0.045, sx: 1.0, sy: 1.0 },
    ],
  },
  palm_backhand: {
    loop: false,
    steps: [
      { pose: 'atk2_windup', dur: 0.05, sx: 1.06, sy: 0.92 },
      { pose: 'atk2_slash', dur: 0.175, sx: 0.94, sy: 1.09 },
      { pose: 'atk2_follow', dur: 0.08, sx: 0.99, sy: 1.02 },
      { pose: 'idle_0', dur: 0.045, sx: 1.0, sy: 1.0 },
    ],
  },
  palm_uppercut_knee: {
    loop: false,
    steps: [
      { pose: 'atk2_windup', dur: 0.06, sx: 1.08, sy: 0.88 },
      { pose: 'palm_uppercut_slash', dur: 0.2, sx: 0.92, sy: 1.13 },
      { pose: 'atk2_follow', dur: 0.085, sx: 0.98, sy: 1.03 },
      { pose: 'idle_0', dur: 0.045, sx: 1.0, sy: 1.0 },
    ],
  },
  palm_heavy_thrust: {
    loop: false,
    steps: [
      { pose: 'palm_thrust_windup', dur: 0.08, sx: 0.92, sy: 1.06 },
      { pose: 'palm_thrust_strike', dur: 0.24, sx: 1.15, sy: 0.91 },
      { pose: 'atk1_follow', dur: 0.1, sx: 1.04, sy: 0.97 },
      { pose: 'idle_0', dur: 0.05, sx: 1.0, sy: 1.0 },
    ],
  },
  palm_spin_kick: {
    loop: false,
    steps: [
      { pose: 'palm_spin_windup', dur: 0.075, sx: 0.92, sy: 1.07 },
      { pose: 'palm_spin_kick', dur: 0.23, sx: 1.14, sy: 0.94 },
      { pose: 'atk3_follow', dur: 0.1, sx: 1.03, sy: 0.98 },
      { pose: 'idle_0', dur: 0.05, sx: 1.0, sy: 1.0 },
    ],
  },

  // --- SWORD / BLADE (修仙剑仙 / 刀剑) 5-Move Library ---
  sword_iaido_draw: {
    loop: false,
    steps: [
      { pose: 'sword_iaido_coil', dur: 0.07, sx: 1.06, sy: 0.89 },
      { pose: 'atk1_slash', dur: 0.18, sx: 1.14, sy: 0.93 },
      { pose: 'atk1_follow', dur: 0.08, sx: 1.03, sy: 0.98 },
      { pose: 'idle_0', dur: 0.04, sx: 1.0, sy: 1.0 },
    ],
  },
  sword_thrust_lunge: {
    loop: false,
    steps: [
      { pose: 'atk1_windup', dur: 0.06, sx: 0.91, sy: 1.06 },
      { pose: 'sword_thrust_strike', dur: 0.19, sx: 1.16, sy: 0.91 },
      { pose: 'atk1_follow', dur: 0.08, sx: 1.04, sy: 0.97 },
      { pose: 'idle_0', dur: 0.04, sx: 1.0, sy: 1.0 },
    ],
  },
  sword_rising_dragon: {
    loop: false,
    steps: [
      { pose: 'atk2_windup', dur: 0.06, sx: 1.08, sy: 0.89 },
      { pose: 'atk2_slash', dur: 0.19, sx: 0.92, sy: 1.12 },
      { pose: 'atk2_follow', dur: 0.085, sx: 0.98, sy: 1.03 },
      { pose: 'idle_0', dur: 0.045, sx: 1.0, sy: 1.0 },
    ],
  },
  sword_helm_splitter: {
    loop: false,
    steps: [
      { pose: 'sword_helm_leap', dur: 0.1, sx: 0.91, sy: 1.14 },
      { pose: 'sword_helm_slam', dur: 0.24, sx: 1.14, sy: 0.89 },
      { pose: 'atk3_follow', dur: 0.1, sx: 1.04, sy: 0.96 },
      { pose: 'idle_0', dur: 0.05, sx: 1.0, sy: 1.0 },
    ],
  },
  sword_whirlwind_360: {
    loop: false,
    steps: [
      { pose: 'atk3_windup', dur: 0.085, sx: 0.92, sy: 1.11 },
      { pose: 'atk3_slash', dur: 0.24, sx: 1.15, sy: 0.92 },
      { pose: 'atk3_follow', dur: 0.11, sx: 1.05, sy: 0.96 },
      { pose: 'idle_0', dur: 0.05, sx: 1.0, sy: 1.0 },
    ],
  },

  // --- FLASHLIGHT (404 核验员) 4-Move Library ---
  exorcist_flash_cone: {
    loop: false,
    steps: [
      { pose: 'palm_thrust_windup', dur: 0.055, sx: 0.94, sy: 1.04 },
      { pose: 'exorcist_beam_hold', dur: 0.22, sx: 1.08, sy: 0.96 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  exorcist_talisman_flick: {
    loop: false,
    steps: [
      { pose: 'atk1_windup', dur: 0.055, sx: 0.94, sy: 1.05 },
      { pose: 'exorcist_talisman_cast', dur: 0.2, sx: 1.08, sy: 0.97 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  exorcist_baton_sweep: {
    loop: false,
    steps: [
      { pose: 'atk2_windup', dur: 0.055, sx: 1.06, sy: 0.91 },
      { pose: 'crowbar_low_strike', dur: 0.19, sx: 1.12, sy: 0.93 },
      { pose: 'idle_0', dur: 0.05, sx: 1.0, sy: 1.0 },
    ],
  },
  exorcist_seal_slam: {
    loop: false,
    steps: [
      { pose: 'sword_helm_leap', dur: 0.09, sx: 0.92, sy: 1.12 },
      { pose: 'sword_helm_slam', dur: 0.24, sx: 1.14, sy: 0.9 },
      { pose: 'atk3_follow', dur: 0.09, sx: 1.03, sy: 0.98 },
    ],
  },

  // --- CROWBAR (末世安全官) 4-Move Library ---
  crowbar_hook_swing: {
    loop: false,
    steps: [
      { pose: 'atk1_windup', dur: 0.06, sx: 0.92, sy: 1.06 },
      { pose: 'atk1_slash', dur: 0.18, sx: 1.12, sy: 0.93 },
      { pose: 'atk1_follow', dur: 0.08, sx: 1.03, sy: 0.98 },
    ],
  },
  crowbar_low_sweep: {
    loop: false,
    steps: [
      { pose: 'atk2_windup', dur: 0.06, sx: 1.07, sy: 0.9 },
      { pose: 'crowbar_low_strike', dur: 0.2, sx: 1.13, sy: 0.91 },
      { pose: 'atk1_follow', dur: 0.08, sx: 1.02, sy: 0.98 },
    ],
  },
  crowbar_breach_thrust: {
    loop: false,
    steps: [
      { pose: 'palm_thrust_windup', dur: 0.065, sx: 0.92, sy: 1.06 },
      { pose: 'sword_thrust_strike', dur: 0.2, sx: 1.15, sy: 0.92 },
      { pose: 'atk1_follow', dur: 0.08, sx: 1.03, sy: 0.98 },
    ],
  },
  crowbar_overhead_smash: {
    loop: false,
    steps: [
      { pose: 'sword_helm_leap', dur: 0.095, sx: 0.92, sy: 1.12 },
      { pose: 'sword_helm_slam', dur: 0.25, sx: 1.15, sy: 0.88 },
      { pose: 'atk3_follow', dur: 0.1, sx: 1.04, sy: 0.96 },
    ],
  },

  // --- BOSS SIGNATURE CLIPS (3 Multi-Phase Bosses × 3 Signature Moves!) ---
  boss_cannon_aim: {
    loop: false,
    steps: [
      { pose: 'palm_thrust_windup', dur: 0.08, sx: 0.93, sy: 1.06 },
      { pose: 'boss_cannon_fire', dur: 0.26, sx: 1.14, sy: 0.93 },
      { pose: 'idle_0', dur: 0.08, sx: 1.0, sy: 1.0 },
    ],
  },
  boss_cannon_barrage: {
    loop: false,
    steps: [
      { pose: 'boss_cannon_fire', dur: 0.14, sx: 1.12, sy: 0.94 },
      { pose: 'palm_thrust_windup', dur: 0.06, sx: 0.94, sy: 1.06 },
      { pose: 'boss_cannon_fire', dur: 0.2, sx: 1.15, sy: 0.91 },
      { pose: 'idle_0', dur: 0.08, sx: 1.0, sy: 1.0 },
    ],
  },
  boss_royal_stomp: {
    loop: false,
    steps: [
      { pose: 'sword_helm_leap', dur: 0.12, sx: 0.92, sy: 1.12 },
      { pose: 'boss_royal_stomp', dur: 0.28, sx: 1.16, sy: 0.88 },
      { pose: 'atk3_follow', dur: 0.1, sx: 1.04, sy: 0.96 },
    ],
  },
  boss_staff_cast: {
    loop: false,
    steps: [
      { pose: 'atk3_windup', dur: 0.1, sx: 0.93, sy: 1.1 },
      { pose: 'exorcist_talisman_cast', dur: 0.25, sx: 1.1, sy: 0.95 },
      { pose: 'idle_0', dur: 0.08, sx: 1.0, sy: 1.0 },
    ],
  },
  boss_staff_sweep: {
    loop: false,
    steps: [
      { pose: 'atk1_windup', dur: 0.08, sx: 0.92, sy: 1.08 },
      { pose: 'atk3_slash', dur: 0.26, sx: 1.15, sy: 0.92 },
      { pose: 'atk3_follow', dur: 0.1, sx: 1.04, sy: 0.96 },
    ],
  },
  boss_levitate_ult: {
    loop: false,
    steps: [
      { pose: 'boss_staff_levitate', dur: 0.36, sx: 0.95, sy: 1.12 },
      { pose: 'atk3_slash', dur: 0.22, sx: 1.14, sy: 0.93 },
      { pose: 'idle_0', dur: 0.08, sx: 1.0, sy: 1.0 },
    ],
  },
  boss_shears_snip: {
    loop: false,
    steps: [
      { pose: 'atk1_windup', dur: 0.08, sx: 0.92, sy: 1.07 },
      { pose: 'boss_shears_cross', dur: 0.24, sx: 1.14, sy: 0.92 },
      { pose: 'atk1_follow', dur: 0.09, sx: 1.03, sy: 0.97 },
    ],
  },
  boss_shears_lunge: {
    loop: false,
    steps: [
      { pose: 'sword_iaido_coil', dur: 0.08, sx: 1.06, sy: 0.9 },
      { pose: 'sword_thrust_strike', dur: 0.24, sx: 1.16, sy: 0.91 },
      { pose: 'atk1_follow', dur: 0.09, sx: 1.03, sy: 0.98 },
    ],
  },
  boss_shears_frenzy: {
    loop: false,
    steps: [
      { pose: 'boss_shears_cross', dur: 0.16, sx: 1.14, sy: 0.92 },
      { pose: 'atk2_slash', dur: 0.16, sx: 0.93, sy: 1.1 },
      { pose: 'atk3_slash', dur: 0.22, sx: 1.16, sy: 0.91 },
      { pose: 'atk3_follow', dur: 0.09, sx: 1.04, sy: 0.96 },
    ],
  },

  parry: {
    loop: false,
    steps: [
      { pose: 'atk3_windup', dur: 0.065, sx: 0.94, sy: 1.08 },
      { pose: 'atk3_slash', dur: 0.21, sx: 1.11, sy: 0.94 },
      { pose: 'atk3_follow', dur: 0.085, sx: 1.02, sy: 0.98 },
    ],
  },
  ult: {
    loop: false,
    steps: [
      { pose: 'sword_helm_leap', dur: 0.22, sx: 0.94, sy: 1.12 },
      { pose: 'atk3_slash', dur: 0.42, sx: 1.14, sy: 0.94 },
      { pose: 'victory', dur: 0.26, sx: 1.04, sy: 1.04 },
    ],
  },
  dash: {
    loop: false,
    steps: [{ pose: 'dash', dur: 0.22, sx: 1.14, sy: 0.91 }],
  },
  hurt: {
    loop: false,
    steps: [{ pose: 'hurt', dur: 0.28, sx: 0.92, sy: 1.06 }],
  },
  // --- BOW / SPIRIT BOW (弓箭 · 4 招) ---
  bow_quick_shot: {
    loop: false,
    steps: [
      { pose: 'bow_draw_aim', dur: 0.11, sx: 0.96, sy: 1.03 },
      { pose: 'bow_release_shot', dur: 0.18, sx: 1.06, sy: 0.97 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  bow_power_draw: {
    loop: false,
    steps: [
      { pose: 'bow_power_charge', dur: 0.16, sx: 0.93, sy: 1.05 },
      { pose: 'bow_power_fire', dur: 0.22, sx: 1.12, sy: 0.93 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  bow_jump_volley: {
    loop: false,
    steps: [
      { pose: 'bow_draw_aim', dur: 0.07, sx: 1.05, sy: 0.92 },
      { pose: 'bow_jump_volley', dur: 0.25, sx: 0.95, sy: 1.09 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  bow_slide_shot: {
    loop: false,
    steps: [
      { pose: 'bow_draw_aim', dur: 0.07, sx: 1.04, sy: 0.94 },
      { pose: 'bow_slide_shot', dur: 0.24, sx: 1.13, sy: 0.89 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },

  // --- PISTOL / DUAL PISTOL (手枪 / 双枪 · 4 招) ---
  gun_quick_draw: {
    loop: false,
    steps: [
      { pose: 'atk1_windup', dur: 0.05, sx: 0.95, sy: 1.03 },
      { pose: 'gun_quick_fire', dur: 0.18, sx: 1.07, sy: 0.96 },
      { pose: 'idle_0', dur: 0.05, sx: 1.0, sy: 1.0 },
    ],
  },
  gun_double_tap: {
    loop: false,
    steps: [
      { pose: 'gun_quick_fire', dur: 0.09, sx: 1.05, sy: 0.97 },
      { pose: 'gun_double_tap', dur: 0.18, sx: 1.09, sy: 0.95 },
      { pose: 'idle_0', dur: 0.05, sx: 1.0, sy: 1.0 },
    ],
  },
  gun_fan_hammer: {
    loop: false,
    steps: [
      { pose: 'atk2_windup', dur: 0.06, sx: 1.05, sy: 0.92 },
      { pose: 'gun_fan_hammer', dur: 0.22, sx: 1.11, sy: 0.93 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  gun_gunfu_spin: {
    loop: false,
    steps: [
      { pose: 'atk3_windup', dur: 0.07, sx: 0.94, sy: 1.08 },
      { pose: 'gun_spin_360', dur: 0.25, sx: 1.12, sy: 0.94 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },

  // --- RIFLE / SHOTGUN (步枪 / 霰弹枪 · 4 招) ---
  rifle_aim_burst: {
    loop: false,
    steps: [
      { pose: 'rifle_aim_burst', dur: 0.11, sx: 1.05, sy: 0.97 },
      { pose: 'rifle_aim_burst', dur: 0.15, sx: 1.08, sy: 0.96 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  rifle_hip_spray: {
    loop: false,
    steps: [
      { pose: 'atk2_windup', dur: 0.05, sx: 1.04, sy: 0.94 },
      { pose: 'rifle_hip_spray', dur: 0.22, sx: 1.1, sy: 0.93 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  rifle_recoil_blast: {
    loop: false,
    steps: [
      { pose: 'rifle_aim_burst', dur: 0.07, sx: 1.04, sy: 0.96 },
      { pose: 'rifle_recoil_blast', dur: 0.22, sx: 0.92, sy: 1.08 },
      { pose: 'idle_0', dur: 0.07, sx: 1.0, sy: 1.0 },
    ],
  },
  rifle_tactical_kneel: {
    loop: false,
    steps: [
      { pose: 'atk2_windup', dur: 0.07, sx: 1.05, sy: 0.92 },
      { pose: 'rifle_kneel_snipe', dur: 0.24, sx: 1.09, sy: 0.92 },
      { pose: 'idle_0', dur: 0.07, sx: 1.0, sy: 1.0 },
    ],
  },

  // --- V30 Expanded Weapon, Stagger & Riding Clips ---
  palm_dragon_roar: {
    loop: false,
    steps: [
      { pose: 'atk2_windup', dur: 0.06, sx: 0.91, sy: 1.09 },
      { pose: 'palm_dragon_roar', dur: 0.22, sx: 1.18, sy: 0.87 },
      { pose: 'idle_0', dur: 0.07, sx: 1.0, sy: 1.0 },
    ],
  },
  heavy_cleave_slam: {
    loop: false,
    steps: [
      { pose: 'heavy_cleave_windup', dur: 0.11, sx: 0.9, sy: 1.12 },
      { pose: 'heavy_cleave_slam', dur: 0.24, sx: 1.2, sy: 0.84 },
      { pose: 'idle_0', dur: 0.08, sx: 1.0, sy: 1.0 },
    ],
  },
  halberd_crescent_sweep: {
    loop: false,
    steps: [
      { pose: 'halberd_sweep_windup', dur: 0.08, sx: 0.93, sy: 1.07 },
      { pose: 'halberd_sweep_slash', dur: 0.2, sx: 1.16, sy: 0.88 },
      { pose: 'idle_0', dur: 0.07, sx: 1.0, sy: 1.0 },
    ],
  },
  halberd_thunder_thrust: {
    loop: false,
    steps: [
      { pose: 'halberd_sweep_windup', dur: 0.06, sx: 0.92, sy: 1.08 },
      { pose: 'halberd_sky_thrust', dur: 0.21, sx: 1.17, sy: 0.88 },
      { pose: 'idle_0', dur: 0.07, sx: 1.0, sy: 1.0 },
    ],
  },
  chainsaw_rev_rip: {
    loop: false,
    steps: [
      { pose: 'chainsaw_rev_windup', dur: 0.06, sx: 0.96, sy: 1.04 },
      { pose: 'chainsaw_rev_thrust', dur: 0.08, sx: 1.12, sy: 0.91 },
      { pose: 'chainsaw_rev_windup', dur: 0.04, sx: 1.06, sy: 0.95 },
      { pose: 'chainsaw_rev_thrust', dur: 0.11, sx: 1.16, sy: 0.88 },
      { pose: 'idle_0', dur: 0.05, sx: 1.0, sy: 1.0 },
    ],
  },
  gatling_suppression: {
    loop: false,
    steps: [
      { pose: 'gatling_brace_fire', dur: 0.08, sx: 1.08, sy: 0.93 },
      { pose: 'gatling_sweep_fire', dur: 0.08, sx: 1.04, sy: 0.96 },
      { pose: 'gatling_brace_fire', dur: 0.09, sx: 1.11, sy: 0.91 },
      { pose: 'idle_0', dur: 0.05, sx: 1.0, sy: 1.0 },
    ],
  },
  gatling_sweep_burst: {
    loop: false,
    steps: [
      { pose: 'gatling_sweep_fire', dur: 0.12, sx: 1.14, sy: 0.89 },
      { pose: 'gatling_brace_fire', dur: 0.12, sx: 1.1, sy: 0.92 },
      { pose: 'idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  launcher_arc_blast: {
    loop: false,
    steps: [
      { pose: 'launcher_aim_brace', dur: 0.08, sx: 0.95, sy: 1.05 },
      { pose: 'launcher_recoil_fire', dur: 0.22, sx: 1.15, sy: 0.89 },
      { pose: 'idle_0', dur: 0.07, sx: 1.0, sy: 1.0 },
    ],
  },
  mortar_lob_attack: {
    loop: false,
    steps: [
      { pose: 'mortar_lob_windup', dur: 0.12, sx: 0.93, sy: 1.08 },
      { pose: 'mortar_lob_throw', dur: 0.22, sx: 1.13, sy: 0.9 },
      { pose: 'idle_0', dur: 0.08, sx: 1.0, sy: 1.0 },
    ],
  },
  stagger_break: {
    loop: false,
    steps: [
      { pose: 'stagger_break', dur: 0.85, sx: 1.08, sy: 0.88 },
    ],
  },
  ride_saddle_idle: {
    loop: true,
    steps: [
      { pose: 'ride_saddle_idle_0', dur: 0.36 },
      { pose: 'ride_saddle_idle_1', dur: 0.36 },
    ],
  },
  ride_saddle_move: {
    loop: true,
    steps: [
      { pose: 'ride_saddle_move_0', dur: 0.13 },
      { pose: 'ride_saddle_move_1', dur: 0.13 },
    ],
  },
  ride_saddle_slash: {
    loop: false,
    steps: [
      { pose: 'ride_saddle_move_1', dur: 0.05 },
      { pose: 'ride_saddle_slash', dur: 0.19 },
      { pose: 'ride_saddle_idle_0', dur: 0.06 },
    ],
  },
  ride_saddle_shoot: {
    loop: false,
    steps: [
      { pose: 'ride_saddle_shoot', dur: 0.18 },
      { pose: 'ride_saddle_idle_0', dur: 0.06 },
    ],
  },
  ride_sword_surf: {
    loop: true,
    steps: [
      { pose: 'ride_sword_surf_0', dur: 0.32 },
      { pose: 'ride_sword_surf_1', dur: 0.32 },
    ],
  },
  ride_sword_slash: {
    loop: false,
    steps: [
      { pose: 'ride_sword_surf_1', dur: 0.05 },
      { pose: 'ride_sword_slash', dur: 0.19 },
      { pose: 'ride_sword_surf_0', dur: 0.06 },
    ],
  },
  ride_sword_sprint: {
    loop: true,
    steps: [
      { pose: 'ride_sword_sprint_0', dur: 0.16 },
      { pose: 'ride_sword_sprint_1', dur: 0.16 },
    ],
  },
  ride_sword_shoot: {
    loop: false,
    steps: [
      { pose: 'ride_sword_shoot', dur: 0.18 },
      { pose: 'ride_sword_surf_0', dur: 0.06 },
    ],
  },
  ride_scooter_idle: {
    loop: true,
    steps: [
      { pose: 'ride_scooter_idle_0', dur: 0.34 },
      { pose: 'ride_scooter_idle_1', dur: 0.34 },
    ],
  },
  ride_scooter_move: {
    loop: true,
    steps: [
      { pose: 'ride_scooter_move_0', dur: 0.14 },
      { pose: 'ride_scooter_move_1', dur: 0.14 },
    ],
  },
  ride_scooter_slash: {
    loop: false,
    steps: [
      { pose: 'ride_scooter_move_1', dur: 0.05 },
      { pose: 'ride_scooter_slash', dur: 0.19 },
      { pose: 'ride_scooter_idle_0', dur: 0.06 },
    ],
  },
  ride_scooter_shoot: {
    loop: false,
    steps: [
      { pose: 'ride_scooter_shoot', dur: 0.18 },
      { pose: 'ride_scooter_idle_0', dur: 0.06 },
    ],
  },
  ride_chopper_idle: {
    loop: true,
    steps: [
      { pose: 'ride_chopper_idle_0', dur: 0.30 },
      { pose: 'ride_chopper_idle_1', dur: 0.30 },
    ],
  },
  ride_chopper_move: {
    loop: true,
    steps: [
      { pose: 'ride_chopper_move_0', dur: 0.12 },
      { pose: 'ride_chopper_move_1', dur: 0.12 },
    ],
  },
  ride_chopper_slash: {
    loop: false,
    steps: [
      { pose: 'ride_chopper_move_1', dur: 0.05 },
      { pose: 'ride_chopper_slash', dur: 0.19 },
      { pose: 'ride_chopper_idle_0', dur: 0.06 },
    ],
  },
  ride_chopper_shoot: {
    loop: false,
    steps: [
      { pose: 'ride_chopper_shoot', dur: 0.18 },
      { pose: 'ride_chopper_idle_0', dur: 0.06 },
    ],
  },
  ride_beast_sprint: {
    loop: true,
    steps: [
      { pose: 'ride_beast_sprint_0', dur: 0.11 },
      { pose: 'ride_beast_sprint_1', dur: 0.11 },
    ],
  },
  ride_crane_idle: {
    loop: true,
    steps: [
      { pose: 'ride_crane_idle_0', dur: 0.38 },
      { pose: 'ride_crane_idle_1', dur: 0.38 },
    ],
  },
  ride_crane_move: {
    loop: true,
    steps: [
      { pose: 'ride_crane_move_0', dur: 0.18 },
      { pose: 'ride_crane_move_1', dur: 0.18 },
    ],
  },
  ride_crane_slash: {
    loop: false,
    steps: [
      { pose: 'ride_crane_move_1', dur: 0.05, sx: 0.95, sy: 1.05 },
      { pose: 'ride_crane_slash', dur: 0.19, sx: 1.15, sy: 0.89 },
      { pose: 'ride_crane_idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },
  ride_crane_shoot: {
    loop: false,
    steps: [
      { pose: 'ride_crane_shoot', dur: 0.18, sx: 1.10, sy: 0.93 },
      { pose: 'ride_crane_idle_0', dur: 0.06, sx: 1.0, sy: 1.0 },
    ],
  },

  swim_idle: {
    loop: true,
    steps: [
      { pose: 'swim_idle_0', dur: 0.42 },
      { pose: 'swim_idle_1', dur: 0.42 },
    ],
  },
  swim_move: {
    loop: true,
    steps: [
      { pose: 'swim_stroke_0', dur: 0.16, sx: 1.06, sy: 0.95 },
      { pose: 'swim_stroke_1', dur: 0.18, sx: 1.02, sy: 0.98 },
      { pose: 'swim_stroke_2', dur: 0.16, sx: 0.98, sy: 1.02 },
    ],
  },
  victory: {
    loop: false,
    steps: [{ pose: 'victory', dur: 0.9, sx: 1.0, sy: 1.03 }],
  },
  death: {
    loop: false,
    steps: [{ pose: 'hurt', dur: 0.7, sx: 1.0, sy: 0.95 }],
  },
};

/**
 * Extensible Weapon-Specific 4-Hit Multi-Move Combo Sets.
 * Each weapon cycles rich 4-stage combo routes + unique finishers!
 */
export const WEAPON_ACTION_SETS = {
  palm: {
    routes: [
      ['palm_forehand', 'palm_backhand', 'palm_uppercut_knee', 'palm_dragon_roar'],
      ['palm_forehand', 'palm_heavy_thrust', 'palm_spin_kick', 'palm_dragon_roar'],
    ],
    all: ['palm_forehand', 'palm_backhand', 'palm_uppercut_knee', 'palm_heavy_thrust', 'palm_spin_kick', 'palm_dragon_roar'],
  },
  dragon_blade: {
    routes: [
      ['sword_iaido_draw', 'sword_rising_dragon', 'sword_whirlwind_360', 'heavy_cleave_slam'],
      ['sword_thrust_lunge', 'sword_iaido_draw', 'sword_helm_splitter', 'sword_whirlwind_360'],
    ],
    all: ['sword_iaido_draw', 'sword_thrust_lunge', 'sword_rising_dragon', 'sword_helm_splitter', 'sword_whirlwind_360', 'heavy_cleave_slam'],
  },
  spirit_sword: {
    routes: [
      ['sword_iaido_draw', 'sword_thrust_lunge', 'sword_rising_dragon', 'sword_helm_splitter'],
      ['sword_thrust_lunge', 'sword_iaido_draw', 'sword_rising_dragon', 'sword_whirlwind_360'],
    ],
    all: ['sword_iaido_draw', 'sword_thrust_lunge', 'sword_rising_dragon', 'sword_helm_splitter', 'sword_whirlwind_360'],
  },
  greatsword_heavy: {
    routes: [
      ['sword_iaido_draw', 'heavy_cleave_slam', 'sword_whirlwind_360', 'heavy_cleave_slam'],
      ['heavy_cleave_slam', 'sword_rising_dragon', 'sword_helm_splitter', 'heavy_cleave_slam'],
    ],
    all: ['sword_iaido_draw', 'sword_rising_dragon', 'sword_helm_splitter', 'sword_whirlwind_360', 'heavy_cleave_slam'],
  },
  thunder_halberd: {
    routes: [
      ['halberd_crescent_sweep', 'halberd_thunder_thrust', 'sword_whirlwind_360', 'heavy_cleave_slam'],
      ['halberd_thunder_thrust', 'halberd_crescent_sweep', 'sword_rising_dragon', 'halberd_crescent_sweep'],
    ],
    all: ['halberd_crescent_sweep', 'halberd_thunder_thrust', 'sword_whirlwind_360', 'heavy_cleave_slam'],
  },
  peach_wood_sword: {
    routes: [
      ['sword_iaido_draw', 'exorcist_talisman_flick', 'sword_rising_dragon', 'exorcist_seal_slam'],
      ['sword_thrust_lunge', 'sword_iaido_draw', 'exorcist_seal_slam', 'sword_whirlwind_360'],
    ],
    all: ['sword_iaido_draw', 'sword_thrust_lunge', 'exorcist_talisman_flick', 'sword_rising_dragon', 'exorcist_seal_slam', 'sword_whirlwind_360'],
  },
  crimson_chainsaw: {
    routes: [
      ['chainsaw_rev_rip', 'crowbar_low_sweep', 'chainsaw_rev_rip', 'heavy_cleave_slam'],
      ['crowbar_hook_swing', 'chainsaw_rev_rip', 'sword_whirlwind_360', 'heavy_cleave_slam'],
    ],
    all: ['chainsaw_rev_rip', 'crowbar_hook_swing', 'crowbar_low_sweep', 'heavy_cleave_slam'],
  },
  smg_dual: {
    routes: [
      ['gun_quick_draw', 'gun_double_tap', 'gun_fan_hammer', 'gun_gunfu_spin'],
      ['gun_double_tap', 'gun_fan_hammer', 'gun_quick_draw', 'gun_gunfu_spin'],
    ],
    all: ['gun_quick_draw', 'gun_double_tap', 'gun_fan_hammer', 'gun_gunfu_spin'],
  },
  gatling_gold: {
    routes: [
      ['gatling_suppression', 'gatling_sweep_burst', 'gatling_suppression', 'rifle_recoil_blast'],
      ['gatling_sweep_burst', 'gatling_suppression', 'rifle_hip_spray', 'gatling_sweep_burst'],
    ],
    all: ['gatling_suppression', 'gatling_sweep_burst', 'rifle_hip_spray', 'rifle_recoil_blast'],
  },
  grenade_launcher: {
    routes: [
      ['launcher_arc_blast', 'rifle_recoil_blast', 'launcher_arc_blast', 'rifle_tactical_kneel'],
    ],
    all: ['launcher_arc_blast', 'rifle_recoil_blast', 'rifle_tactical_kneel'],
  },
  pill_mortar: {
    routes: [['mortar_lob_attack', 'mortar_lob_attack', 'exorcist_seal_slam']],
    all: ['mortar_lob_attack', 'exorcist_seal_slam'],
  },
  cursed_tv: {
    routes: [['mortar_lob_attack', 'exorcist_flash_cone', 'mortar_lob_attack']],
    all: ['mortar_lob_attack', 'exorcist_flash_cone'],
  },
  crimson_blade: {
    routes: [
      ['sword_iaido_draw', 'sword_rising_dragon', 'sword_helm_splitter', 'heavy_cleave_slam'],
      ['sword_thrust_lunge', 'sword_rising_dragon', 'sword_whirlwind_360', 'heavy_cleave_slam'],
    ],
    all: ['sword_iaido_draw', 'sword_thrust_lunge', 'sword_rising_dragon', 'sword_helm_splitter', 'sword_whirlwind_360', 'heavy_cleave_slam'],
  },
  gold_saber: {
    routes: [
      ['sword_iaido_draw', 'sword_rising_dragon', 'sword_whirlwind_360', 'heavy_cleave_slam'],
      ['sword_thrust_lunge', 'sword_rising_dragon', 'sword_helm_splitter', 'heavy_cleave_slam'],
    ],
    all: ['sword_iaido_draw', 'sword_thrust_lunge', 'sword_rising_dragon', 'sword_helm_splitter', 'sword_whirlwind_360', 'heavy_cleave_slam'],
  },
  bow: {
    routes: [
      ['bow_quick_shot', 'bow_slide_shot', 'bow_jump_volley', 'bow_power_draw'],
    ],
    all: ['bow_quick_shot', 'bow_power_draw', 'bow_jump_volley', 'bow_slide_shot'],
  },
  spirit_bow: {
    routes: [
      ['bow_quick_shot', 'bow_slide_shot', 'bow_jump_volley', 'bow_power_draw'],
    ],
    all: ['bow_quick_shot', 'bow_power_draw', 'bow_jump_volley', 'bow_slide_shot'],
  },
  pistol: {
    routes: [
      ['gun_quick_draw', 'gun_double_tap', 'gun_fan_hammer', 'gun_gunfu_spin'],
    ],
    all: ['gun_quick_draw', 'gun_double_tap', 'gun_fan_hammer', 'gun_gunfu_spin'],
  },
  dual_pistol: {
    routes: [
      ['gun_quick_draw', 'gun_double_tap', 'gun_fan_hammer', 'gun_gunfu_spin'],
    ],
    all: ['gun_quick_draw', 'gun_double_tap', 'gun_fan_hammer', 'gun_gunfu_spin'],
  },
  rifle: {
    routes: [
      ['rifle_aim_burst', 'rifle_hip_spray', 'rifle_tactical_kneel', 'rifle_recoil_blast'],
    ],
    all: ['rifle_aim_burst', 'rifle_hip_spray', 'rifle_recoil_blast', 'rifle_tactical_kneel'],
  },
  shotgun: {
    routes: [
      ['rifle_hip_spray', 'rifle_recoil_blast', 'rifle_tactical_kneel', 'rifle_recoil_blast'],
    ],
    all: ['rifle_aim_burst', 'rifle_hip_spray', 'rifle_recoil_blast', 'rifle_tactical_kneel'],
  },
  flashlight: {
    routes: [
      ['exorcist_flash_cone', 'exorcist_talisman_flick', 'exorcist_baton_sweep', 'exorcist_seal_slam'],
      ['exorcist_flash_cone', 'exorcist_baton_sweep', 'exorcist_talisman_flick', 'exorcist_seal_slam'],
    ],
    all: ['exorcist_flash_cone', 'exorcist_talisman_flick', 'exorcist_baton_sweep', 'exorcist_seal_slam'],
  },
  crowbar: {
    routes: [
      ['crowbar_hook_swing', 'crowbar_low_sweep', 'crowbar_breach_thrust', 'crowbar_overhead_smash'],
    ],
    all: ['crowbar_hook_swing', 'crowbar_low_sweep', 'crowbar_breach_thrust', 'crowbar_overhead_smash'],
  },
  baton: {
    routes: [['crowbar_hook_swing', 'crowbar_low_sweep', 'crowbar_overhead_smash']],
    all: ['crowbar_hook_swing', 'crowbar_low_sweep', 'crowbar_overhead_smash'],
  },
  taser: {
    routes: [['exorcist_flash_cone', 'crowbar_breach_thrust', 'exorcist_seal_slam']],
    all: ['exorcist_flash_cone', 'crowbar_breach_thrust', 'exorcist_seal_slam'],
  },
  shears: {
    routes: [['boss_shears_snip', 'boss_shears_lunge', 'boss_shears_frenzy']],
    all: ['boss_shears_snip', 'boss_shears_lunge', 'boss_shears_frenzy'],
  },
  demon_staff: {
    routes: [['boss_staff_cast', 'boss_staff_sweep', 'boss_levitate_ult']],
    all: ['boss_staff_cast', 'boss_staff_sweep', 'boss_levitate_ult'],
  },
  nine_nether_sword: {
    routes: [['boss_staff_cast', 'boss_staff_sweep', 'boss_levitate_ult']],
    all: ['boss_staff_cast', 'boss_staff_sweep', 'boss_levitate_ult'],
  },
  mecha_cannon: {
    routes: [['boss_cannon_aim', 'boss_cannon_barrage', 'boss_royal_stomp']],
    all: ['boss_cannon_aim', 'boss_cannon_barrage', 'boss_royal_stomp'],
  },
  mecha_gauntlet_glaive: {
    routes: [['boss_cannon_aim', 'boss_cannon_barrage', 'boss_royal_stomp']],
    all: ['boss_cannon_aim', 'boss_cannon_barrage', 'boss_royal_stomp'],
  },
  warden_hook_staff: {
    routes: [['boss_shears_snip', 'boss_shears_lunge', 'boss_shears_frenzy']],
    all: ['boss_shears_snip', 'boss_shears_lunge', 'boss_shears_frenzy'],
  },
};

export const BOSS_ACTION_SETS = {
  boss_young_master: ['boss_cannon_aim', 'boss_cannon_barrage', 'boss_royal_stomp'],
  boss_sect_master: ['boss_staff_cast', 'boss_staff_sweep', 'boss_levitate_ult'],
  boss_warden: ['boss_shears_snip', 'boss_shears_lunge', 'boss_shears_frenzy'],
};

// ==================== MULTI-DIRECTIONAL + BODY-ARCHETYPE PROJECTION ====================

function projectPoseForView(pose, viewDir) {
  if (viewDir === 'down_side') return pose;

  const isFront = viewDir === 'down';
  const isBack = viewDir === 'up';
  const isPureSide = viewDir === 'side';
  const isBack34 = viewDir === 'up_side';

  const cx = 32;
  const sL = pose.strideL || 0;
  const sR = pose.strideR || 0;

  if (isPureSide) {
    return {
      ...pose,
      shL: [cx + (pose.shL[0] - cx) * 0.55, pose.shL[1]],
      shR: [cx + (pose.shR[0] - cx) * 0.65, pose.shR[1]],
    };
  }

  if (isBack34) {
    return {
      ...pose,
      shL: [cx + (pose.shL[0] - cx) * 0.92, pose.shL[1]],
      shR: [cx + (pose.shR[0] - cx) * 0.92, pose.shR[1]],
    };
  }

  const dirSign = isFront ? 1 : -1;
  const isAttack = Boolean(pose.smear || pose.thrustSmear);
  const bobY = pose.head[1] - 14;
  const baseHy = 14 + bobY;

  const knLY = 45 + bobY * 0.4 - sL * 2.4 * dirSign;
  const ftLY = clamp(57 - Math.max(0, -sL * dirSign) * 3.8 + sL * 1.2 * dirSign, 50, 58);
  const knRY = 45 + bobY * 0.4 - sR * 2.4 * dirSign;
  const ftRY = clamp(57 - Math.max(0, -sR * dirSign) * 3.8 + sR * 1.2 * dirSign, 50, 58);

  const elLX = isAttack ? pose.elL[0] : 22;
  const elLY = isAttack ? pose.elL[1] : 29 + bobY * 0.6 - sR * 2.0;
  const haLX = isAttack ? pose.haL[0] : 20;
  const haLY = isAttack ? pose.haL[1] : 35 + bobY * 0.6 - sR * 3.0;

  const elRX = isAttack ? pose.elR[0] : 42;
  const elRY = isAttack ? pose.elR[1] : 29 + bobY * 0.6 - sL * 2.0;
  const haRX = isAttack ? pose.haR[0] : 44;
  const haRY = isAttack ? pose.haR[1] : 34 + bobY * 0.6 - sL * 3.0;

  let smear = pose.smear;
  if (smear) {
    if (isFront) {
      smear = {
        ...smear,
        cx: 32,
        cy: 34,
        rOuter: 28,
        rInner: 16,
        aStart: -0.35,
        aEnd: smear.isFinisher ? Math.PI * 1.85 : Math.PI + 0.35,
      };
    } else if (isBack) {
      smear = {
        ...smear,
        cx: 32,
        cy: 22,
        rOuter: 28,
        rInner: 16,
        aStart: -Math.PI - 0.35,
        aEnd: smear.isFinisher ? Math.PI * 0.85 : 0.35,
      };
    }
  }

  let thrustSmear = pose.thrustSmear;
  if (thrustSmear) {
    thrustSmear = isFront
      ? { x0: 32, y0: 32, x1: 32, y1: 60, w0: thrustSmear.w0, w1: thrustSmear.w1, isFinisher: thrustSmear.isFinisher }
      : { x0: 32, y0: 26, x1: 32, y1: 3, w0: thrustSmear.w0, w1: thrustSmear.w1, isFinisher: thrustSmear.isFinisher };
  }

  return {
    ...pose,
    head: [32, baseHy],
    neck: [32, baseHy + 5],
    shL: [25, baseHy + 8],
    shR: [39, baseHy + 8],
    waist: [32, 34 + bobY * 0.5],
    elL: [elLX, elLY],
    haL: [haLX, haLY],
    elR: [elRX, elRY],
    haR: [haRX, haRY],
    knL: [29, knLY],
    ftL: [29, ftLY],
    knR: [35, knRY],
    ftR: [35, ftRY],
    swordAngle: isAttack ? (isFront ? 1.15 : -1.15) : (isFront ? 0.85 : -0.85),
    smear,
    thrustSmear,
  };
}

function applyArchetypeToPose(pose, morph, viewDir) {
  if (!morph || (morph.shScale === 1.0 && morph.headDrop === 0 && morph.slouchX === 0)) return pose;
  const cx = 32;
  const dy = morph.headDrop || 0;
  const sx = morph.shScale || 1.0;
  const slouch = (viewDir === 'down' || viewDir === 'up') ? 0 : (morph.slouchX || 0);
  const scaleX = (x, mult = sx) => clamp(cx + (x - cx) * mult, 5, 59);
  const shiftY = (y, frac = 1.0) => clamp(y + dy * frac, 5, 58);

  return {
    ...pose,
    head: [clamp(pose.head[0] + slouch, 8, 56), shiftY(pose.head[1], 1.0)],
    neck: [clamp(pose.neck[0] + slouch * 0.65, 8, 56), shiftY(pose.neck[1], 1.0)],
    shL: [scaleX(pose.shL[0]), shiftY(pose.shL[1], 0.95)],
    shR: [scaleX(pose.shR[0]), shiftY(pose.shR[1], 0.95)],
    waist: [pose.waist[0], shiftY(pose.waist[1], 0.72)],
    elL: [scaleX(pose.elL[0], 0.5 + sx * 0.5), shiftY(pose.elL[1], 0.88)],
    haL: [scaleX(pose.haL[0], 0.5 + sx * 0.5), shiftY(pose.haL[1], 0.82)],
    elR: [scaleX(pose.elR[0], 0.5 + sx * 0.5), shiftY(pose.elR[1], 0.88)],
    haR: [scaleX(pose.haR[0], 0.5 + sx * 0.5), shiftY(pose.haR[1], 0.82)],
    knL: [scaleX(pose.knL[0], 0.8 + sx * 0.2), shiftY(pose.knL[1], 0.42)],
    ftL: [scaleX(pose.ftL[0], 0.88 + sx * 0.12), pose.ftL[1]],
    knR: [scaleX(pose.knR[0], 0.8 + sx * 0.2), shiftY(pose.knR[1], 0.42)],
    ftR: [scaleX(pose.ftR[0], 0.88 + sx * 0.12), pose.ftR[1]],
  };
}

// ==================== LAYERED 64x64 MODULAR BAKER ====================

const FRAME_CACHE = new Map();
const MAX_CACHE_ENTRIES = 3200;

function encodeDamageMask(dmg) {
  return (
    (dmg.headgearLost ? 1 : 0) |
    (dmg.leftSleeveTorn ? 2 : 0) |
    (dmg.rightSleeveTorn ? 4 : 0) |
    (dmg.hemTorn ? 8 : 0) |
    (dmg.chestScorched ? 16 : 0)
  );
}

export function bakeModularPoseFrame(wardrobe, poseId, damageState = {}, pixelScale = 2, viewDir = 'down_side') {
  const dmgMask = encodeDamageMask(damageState);
  const archetype = wardrobe.archetype || 'hero_slender';
  const key = [
    wardrobe.id || 'custom',
    archetype,
    wardrobe.robeStyle,
    wardrobe.headgear,
    wardrobe.weapon,
    wardrobe.civilianHands ? 'civ' : '',
    wardrobe.bladeOuter || '',
    wardrobe.bladeCore || '',
    wardrobe.skin,
    wardrobe.eyeColor || '',
    wardrobe.hairColor,
    wardrobe.primary,
    wardrobe.secondary,
    wardrobe.accent,
    wardrobe.trim,
    poseId,
    viewDir,
    dmgMask,
    pixelScale,
  ].join('|');

  if (FRAME_CACHE.has(key)) return FRAME_CACHE.get(key);

  const morph = getBodyMorph(archetype);
  const rawPose = POSES[poseId] || POSES.idle_0;
  const pose = applyArchetypeToPose(projectPoseForView(rawPose, viewDir), morph, viewDir);
  const g = new PixelGrid(64, 64);

  const isFront = viewDir === 'down';
  const isBack = viewDir === 'up';
  const isBack34 = viewDir === 'up_side';
  const isPureSide = viewDir === 'side';
  const showBackView = isBack || isBack34;
  const robeStyle = wardrobe.robeStyle || 'hanfu_wide';
  const hasLiveClothHem = CLOTH_HEM_STYLES.has(robeStyle);

  const skin = wardrobe.skin || '#F3D2B8';
  const skinHi = shadeHex(skin, 1.1);
  const skinSh = shadeHex(skin, 0.82);

  const pri = wardrobe.primary || '#EEF6FF';
  const priHi = shadeHex(pri, 1.14);
  const priSh = shadeHex(pri, 0.76);
  const priDeep = shadeHex(pri, 0.54);

  const sec = wardrobe.secondary || '#1D4ED8';
  const secHi = shadeHex(sec, 1.24);
  const secSh = shadeHex(sec, 0.72);

  const trim = wardrobe.trim || '#FACC15';
  const accent = wardrobe.accent || '#38BDF8';
  const eyeCol = wardrobe.eyeColor || accent;
  const pants = wardrobe.pants || '#1E293B';
  const pantsSh = shadeHex(pants, 0.68);
  const boots = wardrobe.boots || '#0F172A';
  const hair = wardrobe.hairColor || '#172033';
  const hairHi = wardrobe.hairHighlight || shadeHex(hair, 1.5);

  const [hx, hy] = pose.head;
  const [nx, ny] = pose.neck;
  const [sLx, sLy] = pose.shL;
  const [sRx, sRy] = pose.shR;
  const [wx, wy] = pose.waist;
  const [eLx, eLy] = pose.elL;
  const [hLx, hLy] = pose.haL;
  const [eRx, eRy] = pose.elR;
  const [hRx, hRy] = pose.haR;
  const [kLx, kLy] = pose.knL;
  const [fLx, fLy] = pose.ftL;
  const [kRx, kRy] = pose.knR;
  const [fRx, fRy] = pose.ftR;
  const lr = morph.limbR || 1.0;

  const drawSmears = () => {
    if (pose.smear) {
      const sm = pose.smear;
      const outer = sm.isFinisher ? trim : (wardrobe.bladeOuter || accent);
      const core = sm.isFinisher ? '#E0F2FE' : (wardrobe.bladeCore || '#FFFFFF');
      drawPixelSmearArc(g, sm.cx, sm.cy, sm.rOuter, sm.rInner, sm.aStart, sm.aEnd, outer, core, '#FFFFFF', sm.faint);
    }
    if (pose.thrustSmear) {
      const ts = pose.thrustSmear;
      const outer = ts.isFinisher ? trim : (wardrobe.bladeOuter || accent);
      const core = ts.isFinisher ? '#FEF08A' : (wardrobe.bladeCore || '#FFFFFF');
      drawPixelThrustSmear(g, ts.x0, ts.y0, ts.x1, ts.y1, ts.w0, ts.w1, outer, core, '#FFFFFF', ts.faint);
    }
    if (pose.muzzleFlash) {
      const mf = pose.muzzleFlash;
      drawPixelMuzzleFlash(g, mf.x, mf.y, mf.ang, mf.size, wardrobe.bladeOuter || '#F97316', wardrobe.bladeCore || '#FEF08A', mf.tracerLen ?? 12);
      if (mf.dual) {
        drawPixelMuzzleFlash(g, mf.lx ?? mf.x - 4, mf.ly ?? mf.y + 4, mf.lang ?? mf.ang, Math.max(5, mf.size - 1), wardrobe.bladeOuter || '#F97316', wardrobe.bladeCore || '#FEF08A', Math.max(8, (mf.tracerLen ?? 12) - 2));
      }
    }
    if (pose.arrowVolley) {
      const av = pose.arrowVolley;
      drawPixelArrowVolley(g, av.x0, av.y0, av.ang, av.count, av.spread, wardrobe.bladeOuter || accent, wardrobe.bladeCore || '#FFFFFF', av.len ?? 18);
    }
  };

  const drawWeapon = () => {
    const isXianxiaStyle = wardrobe.robeStyle === 'xianxia_robe' || String(wardrobe.id || '').includes('xianxia') || String(wardrobe.id || '').includes('elder');
    if (rawPose.handProp === 'device') {
      const px = Math.round(hRx - 1);
      const py = Math.round(hRy - 3);
      if (isXianxiaStyle) {
        g.rect(px, py, 4, 6, '#0F766E');
        g.rect(px + 1, py + 1, 2, 4, '#5EEAD4');
        g.set(px + 1, py - 1, '#FEF08A');
      } else {
        g.rect(px, py, 4, 6, '#1E293B');
        g.rect(px + 1, py + 1, 2, 4, '#38BDF8');
        g.set(px + 1, py + 1, '#E0F2FE');
      }
      return;
    }
    if (rawPose.handProp === 'drink') {
      const px = Math.round(hRx - 2);
      const py = Math.round(hRy - 3);
      if (isXianxiaStyle) {
        g.oval(px + 2, py + 3, 2.2, 2.2, '#DC2626', '#FCA5A5', '#7F1D1D');
        g.oval(px + 2, py + 0.5, 1.4, 1.4, '#EF4444', '#FEE2E2', '#991B1B');
        g.set(px + 2, py - 1, '#FACC15');
      } else {
        g.rect(px, py + 1, 4, 5, '#FDE68A');
        g.rect(px, py, 4, 1, '#FFFFFF');
        g.set(px + 1, py + 4, '#451A03');
        g.set(px + 2, py + 4, '#451A03');
        g.rect(px + 2, py - 2, 1, 2, '#FB7185');
      }
      return;
    }
    if ((wardrobe.civilianHands || rawPose.stowedWeapon) && !pose.smear && !pose.thrustSmear && !pose.muzzleFlash && !pose.arrowVolley) {
      return;
    }
    const wep = wardrobe.weapon || 'spirit_sword';
    const ang = pose.swordAngle ?? -0.6;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const perpX = -sinA;
    const perpY = cosA;

    if (wep === 'palm') {
      const glowR = (pose.smear || pose.thrustSmear) ? 4.2 : 2.5;
      g.oval(hRx + cosA * 2, hRy + sinA * 2, glowR, glowR, wardrobe.bladeOuter || accent, '#FFFFFF', trim);
      return;
    }

    if (wep === 'bow' || wep === 'spirit_bow') {
      const isSpirit = wep === 'spirit_bow';
      const bowCol = isSpirit ? (wardrobe.bladeOuter || '#34D399') : '#92400E';
      const bowHi = isSpirit ? '#A7F3D0' : '#D97706';
      const tipTopX = hRx - cosA * 3 + perpX * 10;
      const tipTopY = hRy - sinA * 3 + perpY * 10;
      const tipBotX = hRx - cosA * 3 - perpX * 10;
      const tipBotY = hRy - sinA * 3 - perpY * 10;
      const midTopX = hRx + cosA * 3 + perpX * 6;
      const midTopY = hRy + sinA * 3 + perpY * 6;
      const midBotX = hRx + cosA * 3 - perpX * 6;
      const midBotY = hRy + sinA * 3 - perpY * 6;
      // Curved pixel bow limbs
      drawThickLine(g, hRx + cosA * 2, hRy + sinA * 2, midTopX, midTopY, 2, bowCol);
      drawThickLine(g, midTopX, midTopY, tipTopX, tipTopY, 2, bowHi);
      drawThickLine(g, hRx + cosA * 2, hRy + sinA * 2, midBotX, midBotY, 2, bowCol);
      drawThickLine(g, midBotX, midBotY, tipBotX, tipBotY, 2, bowHi);
      // Dynamic bowstring pulled back toward left hand when drawing!
      const pull = pose.bowDraw ?? 0;
      const strMidX = pull > 0.2 ? hLx : (tipTopX + tipBotX) * 0.5;
      const strMidY = pull > 0.2 ? hLy : (tipTopY + tipBotY) * 0.5;
      drawThickLine(g, tipTopX, tipTopY, strMidX, strMidY, 1, '#E2E8F0');
      drawThickLine(g, tipBotX, tipBotY, strMidX, strMidY, 1, '#E2E8F0');
      // Nocked glowing arrow during draw/charge!
      if (pull > 0.15) {
        const arrTipX = hRx + cosA * (7 + pull * 3);
        const arrTipY = hRy + sinA * (7 + pull * 3);
        drawThickLine(g, strMidX, strMidY, arrTipX, arrTipY, 1, '#FEF08A');
        g.set(Math.round(arrTipX), Math.round(arrTipY), '#FFFFFF');
        if (pose.swordGlint) {
          g.oval(arrTipX, arrTipY, 2.5, 2.5, bowCol, '#FFFFFF', '#FEF08A');
        }
      }
      return;
    }

    if (wep === 'pistol' || wep === 'dual_pistol') {
      const drawHandgun = (hx0, hy0, a) => {
        const c = Math.cos(a);
        const s = Math.sin(a);
        const px = -s;
        const py = c;
        // Grip + slide + barrel highlight
        drawThickLine(g, hx0, hy0, hx0 - px * 3 - c, hy0 - py * 3 - s, 2, '#1E293B');
        drawThickLine(g, hx0 - c, hy0 - s, hx0 + c * 7, hy0 + s * 7, 2, '#475569');
        drawThickLine(g, hx0, hy0 - 1, hx0 + c * 6, hy0 + s * 6 - 1, 1, '#CBD5E1');
      };
      drawHandgun(hRx, hRy, ang);
      if (wep === 'dual_pistol') {
        const lAng = pose.muzzleFlash?.lang ?? ang;
        drawHandgun(hLx, hLy, lAng);
      }
      return;
    }

    if (wep === 'rifle' || wep === 'shotgun') {
      const isShotgun = wep === 'shotgun';
      const len = isShotgun ? 16 : 19;
      const backX = hRx - cosA * 7;
      const backY = hRy - sinA * 7;
      const tipX = hRx + cosA * len;
      const tipY = hRy + sinA * len;
      // Stock + receiver + barrel
      drawThickLine(g, backX, backY, hRx + cosA * 4, hRy + sinA * 4, 3, isShotgun ? '#78350F' : '#1E293B');
      drawThickLine(g, hRx + cosA * 2, hRy + sinA * 2, tipX, tipY, isShotgun ? 3 : 2, '#334155');
      drawThickLine(g, hRx + cosA * 4, hRy + sinA * 4 - 1, tipX - cosA, tipY - sinA - 1, 1, '#94A3B8');
      if (isShotgun) {
        drawThickLine(g, hRx + cosA * 6, hRy + sinA * 6 + 1, hRx + cosA * 11, hRy + sinA * 11 + 1, 2, '#92400E');
      } else {
        // Tactical magazine & optic dot
        drawThickLine(g, hRx + cosA * 5, hRy + sinA * 5 + 1, hRx + cosA * 6, hRy + sinA * 6 + 5, 2, '#0F172A');
        g.set(Math.round(hRx + cosA * 3), Math.round(hRy + sinA * 3 - 2), accent);
      }
      return;
    }

    if (wep === 'flashlight') {
      const len = 10;
      const fx1 = hRx + cosA * len;
      const fy1 = hRy + sinA * len;
      drawThickLine(g, hRx - cosA * 2, hRy - sinA * 2, fx1, fy1, 3, '#334155');
      drawThickLine(g, hRx + cosA * 5, hRy + sinA * 5, fx1, fy1, 4, '#94A3B8');
      g.oval(fx1 + cosA * 2, fy1 + sinA * 2, 2.2, 2.2, '#38BDF8', '#FFFFFF', '#0284C7');
      return;
    }

    if (wep === 'crowbar') {
      const len = 18;
      const cx1 = hRx + cosA * len;
      const cy1 = hRy + sinA * len;
      drawThickLine(g, hRx - cosA * 3, hRy - sinA * 3, cx1, cy1, 2, '#DC2626');
      drawThickLine(g, cx1, cy1, cx1 + perpX * 5 - cosA * 2, cy1 + perpY * 5 - sinA * 2, 2, '#E2E8F0');
      return;
    }

    if (wep === 'baton') {
      const len = 16;
      const bx1 = hRx + cosA * len;
      const by1 = hRy + sinA * len;
      drawThickLine(g, hRx - cosA * 3, hRy - sinA * 3, bx1, by1, 2, '#1E293B');
      drawThickLine(g, hRx + cosA * 10, hRy + sinA * 10, bx1, by1, 2, '#38BDF8');
      g.set(Math.round(bx1), Math.round(by1), '#FFFFFF');
      return;
    }

    if (wep === 'taser') {
      const tx1 = hRx + cosA * 10;
      const ty1 = hRy + sinA * 10;
      drawThickLine(g, hRx, hRy, tx1, ty1, 3, '#0F172A');
      drawThickLine(g, hRx + cosA * 3, hRy + sinA * 3, tx1, ty1, 2, '#38BDF8');
      g.set(Math.round(tx1 + cosA * 2), Math.round(ty1 + sinA * 2), '#FFFFFF');
      return;
    }

    if (wep === 'mecha_cannon' || wep === 'mecha_gauntlet_glaive') {
      // Nano Banana Boss 1: Oversized Golden Hydraulic Exoskeleton Gauntlet + Black-Gold Plasma Glaive!
      g.oval(hRx - cosA * 1.5, hRy - sinA * 1.5, 4.2, 3.6, '#D97706', '#FEF08A', '#78350F');
      drawThickLine(g, eRx, eRy, hRx + cosA * 2, hRy + sinA * 2, 4, '#F59E0B');
      g.set(Math.round(hRx), Math.round(hRy), '#FFFFFF');
      const gx0 = hRx - cosA * 7;
      const gy0 = hRy - sinA * 7;
      const gxMid = hRx + cosA * 13;
      const gyMid = hRy + sinA * 13;
      const gxTip = hRx + cosA * 24 + perpX * 1.5;
      const gyTip = hRy + sinA * 24 + perpY * 1.5;
      drawThickLine(g, gx0, gy0, gxMid, gyMid, 2, '#1E293B');
      drawThickLine(g, gxMid - perpX * 3, gyMid - perpY * 3, gxMid + perpX * 3, gyMid + perpY * 3, 2, '#FACC15');
      drawThickLine(g, gxMid, gyMid, gxTip, gyTip, 4, '#F59E0B');
      drawThickLine(g, gxMid + cosA - perpX, gyMid + sinA - perpY, gxTip - perpX, gyTip - perpY, 2, '#FEF08A');
      g.set(Math.round(gxTip), Math.round(gyTip), '#FFFFFF');
      return;
    }

    if (wep === 'nine_nether_sword') {
      // Nano Banana Boss 2: Emerald-Jade & Gold Nine-Nether Demon-Immortal Greatsword!
      const sLen = 25;
      const bx0 = hRx - cosA * 5;
      const by0 = hRy - sinA * 5;
      const bx1 = hRx + cosA * sLen;
      const by1 = hRy + sinA * sLen;
      drawThickLine(g, bx0, by0, hRx, hRy, 2, '#064E3B');
      g.oval(bx0, by0, 1.8, 1.8, '#FACC15', '#FEF08A', '#78350F');
      drawThickLine(g, hRx - perpX * 4, hRy - perpY * 4, hRx + perpX * 4, hRy + perpY * 4, 2, '#FACC15');
      drawThickLine(g, hRx + cosA * 2, hRy + sinA * 2, bx1, by1, 4, '#0F766E');
      drawThickLine(g, hRx + cosA * 3, hRy + sinA * 3, bx1 - cosA, by1 - sinA, 2, '#2DD4BF');
      drawThickLine(g, hRx + cosA * 4, hRy + sinA * 4, bx1 - cosA * 2, by1 - sinA * 2, 1, '#ECFDF5');
      return;
    }

    if (wep === 'warden_hook_staff') {
      // Nano Banana Boss 3: Tall Rusted Iron Shepherd's Hook Staff + Dangling Crimson-Eye Brass Lantern!
      const sx0 = hRx - cosA * 10;
      const sy0 = hRy - sinA * 10;
      const sx1 = hRx + cosA * 22;
      const sy1 = hRy + sinA * 22;
      const hookX = sx1 + perpX * 5 - cosA * 2;
      const hookY = sy1 + perpY * 5 - sinA * 2;
      drawThickLine(g, sx0, sy0, sx1, sy1, 2, '#52525B');
      drawThickLine(g, sx1, sy1, sx1 + perpX * 4 + cosA * 2, sy1 + perpY * 4 + sinA * 2, 2, '#71717A');
      drawThickLine(g, sx1 + perpX * 4 + cosA * 2, sy1 + perpY * 4 + sinA * 2, hookX, hookY, 2, '#D97706');
      const lanX = hookX;
      const lanY = hookY + 5;
      drawThickLine(g, hookX, hookY, lanX, lanY - 2, 1, '#A1A1AA');
      g.bevelBox(Math.round(lanX - 2), Math.round(lanY - 2), 5, 6, '#78350F', '#D97706', '#090D16');
      g.rect(Math.round(lanX - 1), Math.round(lanY), 3, 3, '#EF4444');
      g.set(Math.round(lanX), Math.round(lanY + 1), '#FEF08A');
      return;
    }

    if (wep === 'shears') {
      const len = 19;
      const s1x = hRx + Math.cos(ang - 0.16) * len;
      const s1y = hRy + Math.sin(ang - 0.16) * len;
      const s2x = hRx + Math.cos(ang + 0.16) * len;
      const s2y = hRy + Math.sin(ang + 0.16) * len;
      drawThickLine(g, hRx, hRy, s1x, s1y, 2, '#E2E8F0');
      drawThickLine(g, hRx, hRy, s2x, s2y, 2, '#F43F5E');
      g.oval(hRx - cosA * 3, hRy - sinA * 3, 2.2, 2.2, '#475569', '#94A3B8', '#090D16');
      return;
    }

    if (wep === 'demon_staff') {
      const len = 24;
      const sx0 = hRx - cosA * 10;
      const sy0 = hRy - sinA * 10;
      const sx1 = hRx + cosA * len;
      const sy1 = hRy + sinA * len;
      drawThickLine(g, sx0, sy0, sx1, sy1, 2, '#3B0764');
      drawThickLine(g, hRx + cosA * 16, hRy + sinA * 16, sx1, sy1, 3, trim);
      g.oval(sx1 + cosA * 2, sy1 + sinA * 2, 3.2, 3.2, '#F43F5E', '#FFE4E6', '#7E22CE');
      return;
    }

    if (wep === 'smg_dual') {
      const drawSmg = (hx0, hy0, a) => {
        const c = Math.cos(a);
        const s = Math.sin(a);
        const px = -s;
        const py = c;
        // Rear grip + compact receiver + suppressor + curved extended magazine
        drawThickLine(g, hx0, hy0, hx0 - px * 3 - c, hy0 - py * 3 - s, 2, '#0F172A');
        drawThickLine(g, hx0 - c * 2, hy0 - s * 2, hx0 + c * 9, hy0 + s * 9, 3, '#1E293B');
        drawThickLine(g, hx0 + c * 8, hy0 + s * 8, hx0 + c * 12, hy0 + s * 12, 2, '#475569');
        drawThickLine(g, hx0 + c * 4, hy0 + s * 4, hx0 + c * 5 + px * 5, hy0 + s * 5 + py * 5, 2, '#F59E0B');
        g.set(Math.round(hx0 + c * 2 - px * 2), Math.round(hy0 + s * 2 - py * 2), '#EF4444');
      };
      drawSmg(hRx, hRy, ang);
      drawSmg(hLx, hLy, pose.muzzleFlash?.lang ?? ang);
      return;
    }

    if (wep === 'gatling_gold') {
      const gx0 = hRx - cosA * 5;
      const gy0 = hRy - sinA * 5;
      const gx1 = hRx + cosA * 20;
      const gy1 = hRy + sinA * 20;
      // Heavy golden ammo drum + receiver + multi-barrel cluster + clamping rings
      g.oval(hRx + cosA * 2 + perpX * 3, hRy + sinA * 2 + perpY * 3, 4.2, 3.6, '#B45309', '#FACC15', '#78350F');
      drawThickLine(g, gx0, gy0, hRx + cosA * 7, hRy + sinA * 7, 5, '#1E293B');
      drawThickLine(g, hRx + cosA * 6, hRy + sinA * 6, gx1, gy1, 4, '#D97706');
      drawThickLine(g, hRx + cosA * 6 - perpX, hRy + sinA * 6 - perpY, gx1 - perpX, gy1 - perpY, 1, '#FEF08A');
      drawThickLine(g, hRx + cosA * 12 - perpX * 2, hRy + sinA * 12 - perpY * 2, hRx + cosA * 12 + perpX * 2, hRy + sinA * 12 + perpY * 2, 2, '#FACC15');
      drawThickLine(g, hRx + cosA * 18 - perpX * 2, hRy + sinA * 18 - perpY * 2, hRx + cosA * 18 + perpX * 2, hRy + sinA * 18 + perpY * 2, 2, '#FACC15');
      g.set(Math.round(gx1), Math.round(gy1), '#FFFFFF');
      return;
    }

    if (wep === 'grenade_launcher') {
      const lx0 = hRx - cosA * 6;
      const ly0 = hRy - sinA * 6;
      const lx1 = hRx + cosA * 17;
      const ly1 = hRy + sinA * 17;
      drawThickLine(g, lx0, ly0, hRx + cosA * 3, hRy + sinA * 3, 3, '#1E293B');
      // Fat 6-shot revolving cylinder
      g.oval(hRx + cosA * 5, hRy + sinA * 5, 3.8, 3.8, '#3F6212', '#84CC16', '#1A2E05');
      drawThickLine(g, hRx + cosA * 8, hRy + sinA * 8, lx1, ly1, 4, '#334155');
      drawThickLine(g, hRx + cosA * 9 - perpX, hRy + sinA * 9 - perpY, lx1 - perpX, ly1 - perpY, 1, '#CBD5E1');
      g.oval(lx1 + cosA, ly1 + sinA, 2.1, 2.1, '#F97316', '#FEF08A', '#9A3412');
      return;
    }

    if (wep === 'dragon_blade') {
      const bLen = (pose.swordLen ?? 23) + 1;
      const bx0 = hRx - cosA * 4;
      const by0 = hRy - sinA * 4;
      const bxMid = hRx + cosA * (bLen * 0.62) - perpX * 1.5;
      const byMid = hRy + sinA * (bLen * 0.62) - perpY * 1.5;
      const bx1 = hRx + cosA * bLen + perpX * 1.6;
      const by1 = hRy + sinA * bLen + perpY * 1.6;
      drawThickLine(g, bx0, by0, hRx, hRy, 2, '#7F1D1D');
      g.set(Math.round(bx0 - perpX), Math.round(by0 - perpY), '#EF4444');
      g.oval(hRx + cosA, hRy + sinA, 2.8, 2.8, '#FACC15', '#FEF9C3', '#B45309');
      drawThickLine(g, hRx + cosA * 2, hRy + sinA * 2, bxMid, byMid, 4, '#F59E0B');
      drawThickLine(g, bxMid, byMid, bx1, by1, 4, '#FACC15');
      drawThickLine(g, hRx + cosA * 3 - perpX, hRy + sinA * 3 - perpY, bx1 - perpX, by1 - perpY, 1, '#FFFFFF');
      return;
    }

    if (wep === 'greatsword_heavy') {
      const bLen = (pose.swordLen ?? 24) + 4;
      const bx0 = hRx - cosA * 6;
      const by0 = hRy - sinA * 6;
      const bx1 = hRx + cosA * bLen;
      const by1 = hRy + sinA * bLen;
      drawThickLine(g, bx0, by0, hRx, hRy, 2, '#451A03');
      g.oval(bx0, by0, 1.8, 1.8, '#FACC15', '#FFFFFF', '#92400E');
      drawThickLine(g, hRx - perpX * 5, hRy - perpY * 5, hRx + perpX * 5, hRy + perpY * 5, 3, '#D97706');
      // Colossal 5px dark-iron slab blade with glowing magma/cyan fuller!
      drawThickLine(g, hRx + cosA * 2, hRy + sinA * 2, bx1 - cosA * 2, by1 - sinA * 2, 5, '#1E293B');
      drawThickLine(g, hRx + cosA * 2 - perpX * 2, hRy + sinA * 2 - perpY * 2, bx1 - perpX, by1 - perpY, 1, '#94A3B8');
      drawThickLine(g, hRx + cosA * 3, hRy + sinA * 3, bx1 - cosA * 3, by1 - sinA * 3, 2, wardrobe.bladeOuter || '#F97316');
      g.oval(bx1, by1, 2.2, 2.2, wardrobe.bladeCore || '#FEF08A', '#FFFFFF', '#1E293B');
      return;
    }

    if (wep === 'thunder_halberd') {
      const bLen = (pose.swordLen ?? 24) + 5;
      const sx0 = hRx - cosA * 10;
      const sy0 = hRy - sinA * 10;
      const sx1 = hRx + cosA * bLen;
      const sy1 = hRy + sinA * bLen;
      const headX = hRx + cosA * (bLen - 7);
      const headY = hRy + sinA * (bLen - 7);
      drawThickLine(g, sx0, sy0, headX, headY, 2, '#312E81');
      g.set(Math.round(sx0), Math.round(sy0), '#FACC15');
      // Twin crescent moon halberd blades + central lightning spear tip
      drawThickLine(g, headX + perpX * 5 - cosA * 2, headY + perpY * 5 - sinA * 2, headX + perpX * 6 + cosA * 4, headY + perpY * 6 + sinA * 4, 2, '#38BDF8');
      drawThickLine(g, headX - perpX * 5 - cosA * 2, headY - perpY * 5 - sinA * 2, headX - perpX * 6 + cosA * 4, headY - perpY * 6 + sinA * 4, 2, '#38BDF8');
      drawThickLine(g, headX - perpX * 4, headY - perpY * 4, headX + perpX * 4, headY + perpY * 4, 2, '#FACC15');
      drawThickLine(g, headX, headY, sx1, sy1, 3, '#A855F7');
      drawThickLine(g, headX + cosA, headY + sinA, sx1, sy1, 1, '#FFFFFF');
      return;
    }

    if (wep === 'peach_wood_sword') {
      const sLen = pose.swordLen ?? 22;
      const bx0 = hRx - cosA * 4;
      const by0 = hRy - sinA * 4;
      const bx1 = hRx + cosA * sLen;
      const by1 = hRy + sinA * sLen;
      drawThickLine(g, bx0, by0, hRx, hRy, 2, '#78350F');
      drawThickLine(g, hRx - perpX * 3, hRy - perpY * 3, hRx + perpX * 3, hRy + perpY * 3, 2, '#FACC15');
      drawThickLine(g, hRx + cosA * 2, hRy + sinA * 2, bx1, by1, 3, '#9A3412');
      drawThickLine(g, hRx + cosA * 3, hRy + sinA * 3, bx1 - cosA, by1 - sinA, 1, '#F43F5E');
      // Golden paper talisman tag fluttering near hilt
      g.rect(Math.round(hRx + cosA * 5 + perpX * 2), Math.round(hRy + sinA * 5 + perpY * 2), 2, 4, '#FACC15');
      return;
    }

    if (wep === 'crimson_chainsaw') {
      const cLen = 20;
      const cx1 = hRx + cosA * cLen;
      const cy1 = hRy + sinA * cLen;
      // Crimson motor housing + steel chain guide bar + pixel saw teeth
      g.oval(hRx + cosA * 2, hRy + sinA * 2, 4.0, 3.4, '#DC2626', '#F87171', '#7F1D1D');
      drawThickLine(g, hRx + cosA * 6, hRy + sinA * 6, cx1, cy1, 4, '#475569');
      drawThickLine(g, hRx + cosA * 6, hRy + sinA * 6, cx1 - cosA, cy1 - sinA, 2, '#CBD5E1');
      for (let t = 7; t <= cLen; t += 3) {
        g.set(Math.round(hRx + cosA * t + perpX * 2), Math.round(hRy + sinA * t + perpY * 2), '#FFFFFF');
        g.set(Math.round(hRx + cosA * t - perpX * 2), Math.round(hRy + sinA * t - perpY * 2), '#F43F5E');
      }
      return;
    }

    if (wep === 'pill_mortar') {
      g.oval(hRx + cosA * 3, hRy + sinA * 3, 4.0, 4.0, '#EA580C', '#FEF08A', '#7C2D12');
      g.set(Math.round(hRx + cosA * 3), Math.round(hRy + sinA * 3 - 1), '#FFFFFF');
      return;
    }

    if (wep === 'cursed_tv') {
      const tx = Math.round(hRx + cosA * 3 - 3);
      const ty = Math.round(hRy + sinA * 3 - 3);
      g.rect(tx, ty, 7, 6, '#1E293B');
      g.rect(tx + 1, ty + 1, 5, 4, '#22D3EE');
      g.set(tx + 2, ty + 2, '#F43F5E');
      g.set(tx + 4, ty + 3, '#FFFFFF');
      drawThickLine(g, tx + 2, ty, tx, ty - 3, 1, '#94A3B8');
      drawThickLine(g, tx + 5, ty, tx + 7, ty - 3, 1, '#94A3B8');
      return;
    }

    const sLen = pose.swordLen ?? 22;
    const bx0 = hRx - cosA * 4;
    const by0 = hRy - sinA * 4;
    const bx1 = hRx + cosA * sLen;
    const by1 = hRy + sinA * sLen;

    drawThickLine(g, bx0, by0, hRx, hRy, 2, '#1E293B');
    g.set(Math.round(bx0), Math.round(by0), trim);
    drawThickLine(g, hRx - perpX * 3, hRy - perpY * 3, hRx + perpX * 3, hRy + perpY * 3, 2, trim);
    const bladeThick = wep === 'crimson_blade' ? 3 : 2;
    drawThickLine(g, hRx + cosA * 2, hRy + sinA * 2, bx1, by1, bladeThick, wardrobe.bladeOuter || accent);
    drawThickLine(g, hRx + cosA * 2, hRy + sinA * 2, bx1 - cosA, by1 - sinA, 1, wardrobe.bladeCore || '#FFFFFF');
    if (pose.swordGlint) {
      const gx = Math.round((hRx + bx1) * 0.5);
      const gy = Math.round((hRy + by1) * 0.5);
      g.rect(gx - 2, gy, 5, 1, '#FFFFFF');
      g.rect(gx, gy - 2, 1, 5, '#FFFFFF');
    }
  };

  if (isBack) {
    drawSmears();
    drawWeapon();
  }

  // --- LAYER 2: Left Arm + Style-Specific Sleeve ---
  if (dmgMask & 2) {
    drawCapsule(g, sLx, sLy, eLx, eLy, 2.3 * lr, 1.9 * lr, priSh, pri, priDeep);
    drawCapsule(g, eLx, eLy, hLx, hLy, 1.7 * lr, 1.4 * lr, skin, skinHi, skinSh);
    drawThickLine(g, (eLx + hLx) * 0.5, (eLy + hLy) * 0.5, hLx, hLy, 2, '#E2E8F0');
  } else if (robeStyle === 'hanfu_wide') {
    fillPoly(
      g,
      [
        [sLx - 2, sLy - 1],
        [sLx + 2, sLy + 1],
        [hLx + 1, hLy + 1],
        [hLx - 2, hLy + 5],
        [eLx - 4, eLy + 4],
      ],
      priSh,
      pri,
      priDeep,
      true
    );
    drawThickLine(g, hLx - 2, hLy + 4, hLx + 1, hLy + 1, 1, sec);
    g.oval(hLx, hLy, 1.6 * lr, 1.6 * lr, skin, skinHi, skinSh);
  } else {
    drawCapsule(g, sLx, sLy, eLx, eLy, 2.4 * lr, 2.0 * lr, priSh, pri, priDeep);
    drawCapsule(g, eLx, eLy, hLx, hLy, 2.0 * lr, 1.6 * lr, priSh, pri, priDeep);
    g.oval(hLx, hLy, 1.6 * lr, 1.6 * lr, skin, skinHi, skinSh);
  }

  // --- LAYER 3: V19 Sculpted 16-bit Anatomical Legs + 2-Bone IK + Articulated Heel/Toe Boots ---
  const hipOff = Math.max(1.8, 2.4 * morph.shScale * 0.85);
  const isFrontOrBack = isFront || isBack;
  const hipLX = wx - hipOff;
  const hipLY = wy + 1;
  const hipRX = wx + hipOff;
  const hipRY = wy + 1;

  // Solve analytical 2-bone leg IK in side/3/4 views for consistent thigh/shin bone lengths & crisp knee bend
  let ikKLx = kLx;
  let ikKLy = kLy;
  let ikKRx = kRx;
  let ikKRy = kRy;
  if (!isFrontOrBack) {
    const [sKLx, sKLy] = solveLegIK2Bone(hipLX, hipLY, fLx, fLy - 2, 11.4, 11.2, 1);
    const [sKRx, sKRy] = solveLegIK2Bone(hipRX, hipRY, fRx, fRy - 2, 11.4, 11.2, 1);
    const ikW = pose.useLegIK ? 0.66 : 0.42;
    ikKLx = sKLx * ikW + kLx * (1 - ikW);
    ikKLy = sKLy * ikW + kLy * (1 - ikW);
    ikKRx = sKRx * ikW + kRx * (1 - ikW);
    ikKRy = sKRy * ikW + kRy * (1 - ikW);
  }

  const rollL = pose.rollL ?? (pose.strideL < -0.5 ? 0.34 : pose.strideL > 0.6 ? -0.22 : 0);
  const rollR = pose.rollR ?? (pose.strideR < -0.5 ? 0.34 : pose.strideR > 0.6 ? -0.22 : 0);
  const pantsHi = shadeHex(pants, 1.24);

  // Back Leg (Left — subtly deeper shade for crisp 3D depth separation during passing frames)
  drawAnatomicalLeg(g, hipLX, hipLY, ikKLx, ikKLy, fLx, fLy, {
    lr,
    pantsCol: pants,
    pantsHi,
    pantsSh,
    bootCol: boots,
    bootHi: '#475569',
    trimCol: trim,
    isBackLeg: true,
    isFrontOrBackView: isFrontOrBack,
    footRoll: rollL,
    showTrim: false,
  });

  // Front Leg (Right)
  drawAnatomicalLeg(g, hipRX, hipRY, ikKRx, ikKRy, fRx, fRy, {
    lr,
    pantsCol: pants,
    pantsHi,
    pantsSh,
    bootCol: boots,
    bootHi: '#64748B',
    trimCol: trim,
    isBackLeg: false,
    isFrontOrBackView: isFrontOrBack,
    footRoll: rollR,
    showTrim: true,
  });

  // --- LAYER 4: Short Upper-Hip Transition ONLY (NO static trapezoid! Live ModularClothHem drapes from waist!) ---
  const waistHalf = isFront || isBack ? morph.waistW + 0.8 : isPureSide ? morph.waistW * 0.75 : morph.waistW;
  if (hasLiveClothHem) {
    // Crisp 4px hip-wrap collar right under the belt so the live 2D Verlet cloth joins seamlessly!
    fillPoly(
      g,
      [
        [wx - waistHalf - 0.5, wy + 1],
        [wx + waistHalf + 0.5, wy + 1],
        [wx + waistHalf + 1.2, wy + 5],
        [wx - waistHalf - 1.2, wy + 5],
      ],
      priSh,
      pri,
      priDeep
    );
  }

  // --- LAYER 5: Volumetric Torso + Belly Bulge + Outfit Details ---
  fillPoly(
    g,
    [
      [sLx - 1, sLy - 1],
      [sRx + 1, sRy - 1],
      [wx + waistHalf, wy + 1],
      [wx - waistHalf, wy + 1],
    ],
    pri,
    priHi,
    priSh,
    true
  );

  if (morph.belly > 0) {
    const bellyX = isFront || isBack ? wx : wx + morph.belly * 0.45;
    const bellyY = (sLy + wy) * 0.55 + 2;
    g.oval(bellyX, bellyY, waistHalf + morph.belly * 0.65, 5.2 + morph.belly * 0.45, pri, priHi, priSh);
  }

  if (robeStyle === 'hanfu_wide') {
    fillPoly(
      g,
      [
        [sLx - 2, sLy - 1],
        [nx, ny + 1],
        [sRx + 2, sRy - 1],
        [sRx + 1, sRy + 3],
        [nx + (showBackView ? 0 : 1), ny + (showBackView ? 8 : 6)],
        [sLx - 1, sLy + 3],
      ],
      sec,
      secHi,
      secSh
    );
    if (showBackView) {
      g.rect(Math.round(nx - 1), Math.round(ny + 4), 3, 3, trim);
      g.set(Math.round(nx), Math.round(ny + 5), accent);
      drawThickLine(g, nx, ny + 8, wx, wy - 2, 1, priSh);
    } else if (isFront) {
      drawThickLine(g, sLx + 2, sLy, wx + 2, wy - 1, 2, sec);
      drawThickLine(g, sRx - 2, sRy, wx - 1, wy - 4, 2, sec);
      drawThickLine(g, sLx + 3, sLy, wx + 2, wy - 2, 1, trim);
      drawThickLine(g, sRx - 3, sRy, wx, wy - 5, 1, trim);
    } else {
      drawThickLine(g, sLx + 1, sLy, wx + 2, wy - 1, 2, sec);
      drawThickLine(g, sLx + 2, sLy, wx + 2, wy - 2, 1, trim);
    }
  } else if (robeStyle === 'trench_suit') {
    if (!showBackView) {
      fillPoly(
        g,
        [
          [nx - 2, ny + 1],
          [nx + 3, ny + 1],
          [wx + 1, wy - 3],
          [wx - 1, wy - 3],
        ],
        '#F8FAFC',
        '#FFFFFF',
        '#CBD5E1'
      );
      drawThickLine(g, nx + (isFront ? 0 : 1), ny + 2, wx + (isFront ? 0 : 1), wy - 3, 2, accent);
      drawThickLine(g, sLx + 2, sLy, wx - 1, wy - 2, 1, trim);
      drawThickLine(g, sRx - 2, sRy, wx + 2, wy - 2, 1, trim);
    } else {
      drawThickLine(g, nx, ny + 2, wx, wy, 1, priDeep);
      g.rect(Math.round(sLx), Math.round(sLy), Math.round(sRx - sLx), 2, sec);
    }
  } else if (robeStyle === 'tactical_parka') {
    fillPoly(
      g,
      [
        [sLx + 1, sLy],
        [sRx - 1, sRy],
        [wx + waistHalf - 1, wy - 2],
        [wx - waistHalf + 1, wy - 2],
      ],
      sec,
      secHi,
      secSh
    );
    g.rect(Math.round(wx - 2), Math.round((sLy + wy) * 0.5 - 1), 5, 2, accent);
    g.rect(Math.round(wx - 3), Math.round(wy - 2), 7, 2, trim);
  } else if (robeStyle === 'jacket_coat') {
    g.rect(Math.round(nx - 3), Math.round(ny), 7, 3, sec);
    if (!showBackView) {
      drawThickLine(g, nx + (isFront ? 0 : 1), ny + 2, wx + (isFront ? 0 : 1), wy, 1, trim);
      g.rect(Math.round(wx + 1), Math.round(sLy + 3), 3, 2, accent);
    }
  } else if (robeStyle === 'noble_dress') {
    fillPoly(
      g,
      [
        [sLx - 2, sLy],
        [sRx + 2, sRy],
        [sRx + 1, sRy + 4],
        [sLx - 1, sLy + 4],
      ],
      accent,
      '#FFFFFF',
      sec
    );
    if (!showBackView) g.rect(Math.round(nx - 2), Math.round(ny + 2), 5, 1, '#FEF08A');
  }

  if (wardrobe.id === 'boss_young_master') {
    g.bevelBox(Math.round(sLx - 4), Math.round(sLy - 3), 6, 5, '#D97706', '#FEF08A', '#78350F');
    g.bevelBox(Math.round(sRx - 1), Math.round(sRy - 3), 6, 5, '#F59E0B', '#FEF9C3', '#92400E');
    if (!showBackView) {
      const cxCore = Math.round((sLx + sRx) * 0.5 + (isFront ? 0 : 1));
      const cyCore = Math.round(sLy + 4);
      g.oval(cxCore, cyCore, 2.4, 2.4, '#F59E0B', '#FFFFFF', '#991B1B');
    }
  } else if (wardrobe.id === 'boss_sect_master') {
    fillPoly(g, [[sLx - 5, sLy - 2], [sLx + 2, sLy - 1], [sLx + 1, sLy + 3], [sLx - 4, sLy + 2]], '#0F766E', '#5EEAD4', '#022C22');
    fillPoly(g, [[sRx - 2, sRy - 1], [sRx + 5, sRy - 2], [sRx + 4, sRy + 2], [sRx - 1, sRy + 3]], '#0F766E', '#5EEAD4', '#022C22');
    g.rect(Math.round(sLx - 4), Math.round(sLy - 2), 5, 1, '#FACC15');
    g.rect(Math.round(sRx), Math.round(sRy - 2), 5, 1, '#FACC15');
  } else if (wardrobe.id === 'boss_warden') {
    drawThickLine(g, sLx - 1, sLy + 1, wx + waistHalf, wy - 1, 2, '#71717A');
    drawThickLine(g, sRx + 1, sRy + 1, wx - waistHalf, wy - 1, 2, '#A1A1AA');
    g.rect(Math.round(wx - 4), Math.round(sLy + 3), 2, 5, '#EF4444');
    g.set(Math.round(wx - 4), Math.round(sLy + 5), '#FEF08A');
    g.rect(Math.round(wx + 3), Math.round(sLy + 4), 2, 5, '#EF4444');
    g.set(Math.round(wx + 3), Math.round(sLy + 6), '#FEF08A');
  } else if (morph.pauldrons || robeStyle === 'tactical_parka') {
    g.oval(sLx - 1, sLy, 3.2, 2.5, sec, secHi, '#090D16');
    g.oval(sRx + 1, sRy, 3.2, 2.5, sec, secHi, '#090D16');
    g.set(Math.round(sLx - 1), Math.round(sLy), trim);
    g.set(Math.round(sRx + 1), Math.round(sRy), trim);
  }

  if (dmgMask & 16) {
    drawThickLine(g, sLx + 2, sLy + 3, wx + 2, wy - 3, 2, '#334155');
    g.set(Math.round(wx), Math.round(wy - 5), '#E11D48');
    g.set(Math.round(wx + 1), Math.round(wy - 4), '#9F1239');
  }

  // Waist Belt / Sash
  fillPoly(
    g,
    [
      [wx - waistHalf - 1, wy - 2],
      [wx + waistHalf + 1, wy - 2],
      [wx + waistHalf + 1, wy + 2],
      [wx - waistHalf - 1, wy + 2],
    ],
    sec,
    secHi,
    secSh
  );
  g.rect(Math.round(wx - waistHalf), Math.round(wy - 2), Math.round(waistHalf * 2 + 1), 1, trim);
  if (showBackView) {
    g.rect(Math.round(wx - 2), Math.round(wy), 5, 2, trim);
  } else {
    g.rect(Math.round(wx + (isFront ? -1 : 0)), Math.round(wy - 1), 3, 3, trim);
  }

  // --- LAYER 6: Neck, Head & All 8 Modular Headgear Types ---
  const hs = morph.headScale || 1.0;
  g.rect(Math.round(nx - 1), Math.round(ny - 1), 3, 3, skinSh);
  if (isBack) {
    g.oval(hx, hy, 4.1 * hs, 4.2 * hs, hair, hairHi, '#090D16');
    g.rect(Math.round(hx - 3), Math.round(hy - 1), 6, 1, hairHi);
  } else if (isBack34) {
    g.oval(hx + 1, hy + 0.5, 3.2 * hs, 3.6 * hs, skin, skinHi, skinSh);
    g.oval(hx - 0.8, hy - 0.5, 3.9 * hs, 4.1 * hs, hair, hairHi, '#090D16');
    g.rect(Math.round(hx - 3), Math.round(hy - 2), 4, 1, hairHi);
  } else {
    g.oval(hx, hy, (isFront ? 3.8 : 3.5) * hs, 4.1 * hs, skin, skinHi, skinSh);
    if (isPureSide) g.set(Math.round(hx + 4 * hs), Math.round(hy + 1), skin);
    g.oval(hx + (isFront ? 0 : -0.5), hy - 1.8 * hs, 4.0 * hs, 2.7 * hs, hair, hairHi, '#090D16');
    if (isFront) {
      g.rect(Math.round(hx - 4), Math.round(hy - 2), 2, 4, hair);
      g.rect(Math.round(hx + 3), Math.round(hy - 2), 2, 4, hair);
      g.rect(Math.round(hx - 2), Math.round(hy - 4), 5, 2, hairHi);
    } else {
      g.rect(Math.round(hx - 4), Math.round(hy - 2), 2, 4, hair);
      g.rect(Math.round(hx + 1), Math.round(hy - 4), 3, 2, hairHi);
    }

    const rhx = Math.round(hx);
    const rhy = Math.round(hy);
    if (pose.hurtFace) {
      if (isFront) {
        g.set(rhx - 2, rhy, '#090D16'); g.set(rhx - 1, rhy + 1, '#090D16');
        g.set(rhx + 2, rhy, '#090D16'); g.set(rhx + 1, rhy + 1, '#090D16');
      } else {
        g.set(rhx + 1, rhy, '#090D16'); g.set(rhx + 2, rhy + 1, '#090D16'); g.set(rhx + 3, rhy, '#090D16');
      }
    } else if (pose.blink) {
      if (isFront) {
        g.rect(rhx - 2, rhy, 2, 1, '#090D16');
        g.rect(rhx + 1, rhy, 2, 1, '#090D16');
      } else {
        g.rect(rhx + 1, rhy, 3, 1, '#090D16');
      }
    } else if (isFront) {
      g.rect(rhx - 2, rhy - 1, 2, 1, '#090D16');
      g.rect(rhx + 1, rhy - 1, 2, 1, '#090D16');
      g.set(rhx - 2, rhy, '#FFFFFF'); g.set(rhx - 1, rhy, eyeCol);
      g.set(rhx + 2, rhy, '#FFFFFF'); g.set(rhx + 1, rhy, eyeCol);
    } else if (isPureSide) {
      g.rect(rhx + 1, rhy - 1, 2, 1, '#090D16');
      g.set(rhx + 2, rhy, '#0F172A');
      g.set(rhx + 3, rhy, eyeCol);
    } else {
      g.set(rhx + 1, rhy - 1, '#090D16'); g.set(rhx + 2, rhy - 1, '#090D16');
      g.set(rhx + 1, rhy, '#FFFFFF'); g.set(rhx + 2, rhy, '#0F172A'); g.set(rhx + 3, rhy, eyeCol);
    }
  }

  const rhx = Math.round(hx);
  const rhy = Math.round(hy);
  if (!(dmgMask & 1)) {
    const hg = wardrobe.headgear;
    if (hg === 'jade_crown') {
      g.bevelBox(rhx - 2, rhy - 7, 4, 3, '#E0F2FE', '#FFFFFF', '#7DD3FC');
      g.rect(rhx - 2, rhy - 5, 4, 1, trim);
      g.rect(rhx - 4, rhy - 6, 8, 1, trim);
    } else if (hg === 'gold_coronet') {
      g.bevelBox(rhx - 3, rhy - 7, 6, 3, trim, '#FEF08A', '#B45309');
      g.set(rhx, rhy - 6, accent);
      g.set(rhx - 3, rhy - 8, trim);
      g.set(rhx + 2, rhy - 8, trim);
    } else if (hg === 'bamboo_hat') {
      fillPoly(g, [[hx - 9, hy - 2], [hx, hy - 8], [hx + 9, hy - 2], [hx, hy - 3]], '#D97706', '#FCD34D', '#92400E', true);
    } else if (hg === 'glasses' && !showBackView) {
      if (isFront) {
        g.rect(rhx - 3, rhy - 1, 7, 2, '#090D16');
        g.set(rhx - 2, rhy - 1, '#38BDF8');
        g.set(rhx + 2, rhy - 1, '#38BDF8');
      } else {
        g.rect(rhx, rhy - 1, 5, 2, '#090D16');
        g.set(rhx + 1, rhy - 1, '#38BDF8');
        g.set(rhx + 3, rhy - 1, '#FFFFFF');
      }
    } else if (hg === 'cap') {
      g.bevelBox(rhx - 4, rhy - 6, 8, 3, pri, priHi, priDeep);
      if (!isBack) g.rect(rhx - 1, rhy - 4, 7, 1, trim);
    } else if (hg === 'hood') {
      g.oval(hx, hy - 1, 5.0 * hs, 4.8 * hs, pri, priHi, priDeep);
      if (!showBackView) {
        g.oval(hx + (isFront ? 0 : 1), hy + 0.5, 3.0 * hs, 3.3 * hs, skin, skinHi, skinSh);
        g.set(rhx + (isFront ? -1 : 2), rhy, eyeCol);
        if (isFront) g.set(rhx + 1, rhy, eyeCol);
      }
    } else if (hg === 'chaebol_exo_visor') {
      if (!showBackView) {
        const vx0 = isFront ? rhx - 4 : rhx - 1;
        const vw = isFront ? 9 : 6;
        g.bevelBox(vx0, rhy - 2, vw, 3, '#D97706', '#FEF08A', '#78350F');
        g.rect(vx0 + 1, rhy - 1, vw - 2, 1, '#F43F5E');
        g.set(vx0 + vw - 2, rhy - 1, '#FFFFFF');
      }
      g.rect(rhx - 3, rhy - 6, 7, 2, '#FACC15');
      g.set(rhx + 2, rhy - 7, '#FEF9C3');
    } else if (hg === 'demon_jade_horns') {
      g.bevelBox(rhx - 3, rhy - 7, 7, 3, '#FACC15', '#FEF9C3', '#B45309');
      g.rect(rhx - 1, rhy - 8, 3, 2, '#2DD4BF');
      g.set(rhx, rhy - 9, '#ECFDF5');
      drawThickLine(g, rhx - 3, rhy - 6, rhx - 7, rhy - 11, 2, '#0F766E');
      g.set(rhx - 7, rhy - 12, '#5EEAD4');
      drawThickLine(g, rhx + 3, rhy - 6, rhx + 7, rhy - 11, 2, '#0F766E');
      g.set(rhx + 7, rhy - 12, '#5EEAD4');
    } else if (hg === 'crt_clockwork_head') {
      g.bevelBox(rhx - 6, rhy - 7, 13, 11, '#3F3F46', '#71717A', '#18181B');
      g.rect(rhx - 6, rhy - 7, 13, 1, '#D97706');
      g.rect(rhx - 6, rhy + 3, 13, 1, '#B45309');
      g.rect(rhx - 7, rhy - 4, 2, 5, '#D97706');
      g.set(rhx - 8, rhy - 4, '#FACC15');
      g.set(rhx - 8, rhy - 2, '#FACC15');
      g.set(rhx - 8, rhy, '#FACC15');
      drawThickLine(g, rhx - 2, rhy - 7, rhx - 4, rhy - 11, 1, '#A1A1AA');
      drawThickLine(g, rhx + 3, rhy - 7, rhx + 5, rhy - 11, 1, '#D97706');
      if (!showBackView) {
        const sx0 = isFront ? rhx - 4 : rhx - 3;
        g.rect(sx0, rhy - 5, 9, 7, '#090D16');
        const exC = isFront ? rhx : rhx + 1;
        g.oval(exC, rhy - 2, 2.4, 2.0, '#EF4444', '#FEF08A', '#7F1D1D');
        g.set(exC, rhy - 2, '#FFFFFF');
      }
    } else if (hg === 'mecha_helm') {
      g.bevelBox(rhx - 4, rhy - 5, 9, 8, '#1E293B', '#475569', '#090D16');
      if (!showBackView) {
        g.rect(rhx - (isFront ? 3 : 0), rhy - 1, isFront ? 7 : 5, 2, '#38BDF8');
        g.set(rhx + 1, rhy - 1, '#FFFFFF');
      }
    } else if (hg === 'nurse_cap') {
      g.bevelBox(rhx - 4, rhy - 7, 8, 3, '#F8FAFC', '#FFFFFF', '#CBD5E1');
      g.rect(rhx - 1, rhy - 6, 3, 1, '#E11D48');
      g.rect(rhx, rhy - 7, 1, 3, '#E11D48');
    }
  } else {
    g.rect(rhx - 3, rhy - 5, 5, 2, hair);
    g.set(rhx + 2, rhy - 5, hairHi);
  }

  // --- LAYER 7: Front Arm (Right) + Weapon + Forward Smears ---
  if (!isBack) {
    drawSmears();
    drawWeapon();
  }

  if (dmgMask & 4) {
    drawCapsule(g, sRx, sRy, eRx, eRy, 2.3 * lr, 1.9 * lr, pri, priHi, priSh);
    drawCapsule(g, eRx, eRy, hRx, hRy, 1.8 * lr, 1.5 * lr, skin, skinHi, skinSh);
    drawThickLine(g, (eRx + hRx) * 0.5, (eRy + hRy) * 0.5, hRx, hRy, 2, '#E2E8F0');
  } else if (robeStyle === 'hanfu_wide') {
    fillPoly(
      g,
      [
        [sRx - 2, sRy - 1],
        [sRx + 2, sRy],
        [hRx + 1, hRy + 1],
        [hRx - 2, hRy + 5],
        [eRx - 3, eRy + 5],
      ],
      pri,
      priHi,
      priSh,
      true
    );
    drawThickLine(g, hRx - 2, hRy + 4, hRx + 1, hRy + 1, 1, sec);
    g.oval(hRx, hRy, 1.7 * lr, 1.7 * lr, skin, skinHi, skinSh);
  } else {
    drawCapsule(g, sRx, sRy, eRx, eRy, 2.4 * lr, 2.0 * lr, pri, priHi, priSh);
    drawCapsule(g, eRx, eRy, hRx, hRy, 2.0 * lr, 1.7 * lr, pri, priHi, priSh);
    g.oval(hRx, hRy, 1.7 * lr, 1.7 * lr, skin, skinHi, skinSh);
  }

  // --- LAYER 8: Unified Crisp 1px Silhouette Outline ---
  g.autoOutline('#090D16');

  const canvas = g.toCanvas(pixelScale);
  const flashCanvas = makeWhiteSilhouette(canvas);

  const toLocal = ([ax, ay]) => ({ x: (ax - 32) * pixelScale, y: (ay - 58) * pixelScale });
  const entry = {
    canvas,
    flashCanvas,
    anchors: {
      head: toLocal(pose.head),
      neck: toLocal(pose.neck),
      shoulderL: toLocal(pose.shL),
      shoulderR: toLocal(pose.shR),
      waist: toLocal(pose.waist),
      handR: toLocal(pose.haR),
      kneeL: toLocal(pose.knL),
      kneeR: toLocal(pose.knR),
      footL: toLocal(pose.ftL),
      footR: toLocal(pose.ftR),
    },
  };

  if (FRAME_CACHE.size >= MAX_CACHE_ENTRIES) {
    const firstKey = FRAME_CACHE.keys().next().value;
    FRAME_CACHE.delete(firstKey);
  }
  FRAME_CACHE.set(key, entry);
  return entry;
}

// ==================== 2D VERLET / PBD CLOTH HEM MESH (Structural + Shear + Bend) ====================

class ClothPanelGrid {
  constructor({ cols = 5, rows = 4, topHalfW = 10, bottomHalfW = 15, height = 38, xOffset = 0, stiffness = 0.88, drag = 0.9, gravity = 190, flutterAmp = 28 } = {}) {
    this.cols = cols;
    this.rows = rows;
    this.topHalfW = topHalfW;
    this.bottomHalfW = bottomHalfW;
    this.height = height;
    this.xOffset = xOffset;
    this.stiffness = stiffness;
    this.drag = drag;
    this.gravity = gravity;
    this.flutterAmp = flutterAmp;
    this.time = Math.random() * 6;

    this.particles = [];
    this.constraints = [];
    this._buildMesh(0, -48);
  }

  _buildMesh(ax, ay) {
    this.particles = [];
    this.constraints = [];
    const { cols, rows, topHalfW, bottomHalfW, height, xOffset } = this;
    const rowDy = height / (rows - 1);

    for (let r = 0; r < rows; r++) {
      const fracR = r / (rows - 1);
      const halfW = topHalfW + (bottomHalfW - topHalfW) * fracR;
      for (let c = 0; c < cols; c++) {
        const u = cols === 1 ? 0.5 : c / (cols - 1);
        const x = ax + xOffset + (u * 2 - 1) * halfW;
        const y = ay + r * rowDy;
        this.particles.push({ x, y, px: x, py: y, pinned: r === 0, r, c });
      }
    }

    const idx = (r, c) => r * cols + c;
    const addLink = (i1, i2, compliance = 1.0) => {
      const a = this.particles[i1];
      const b = this.particles[i2];
      this.constraints.push({ a: i1, b: i2, rest: Math.hypot(b.x - a.x, b.y - a.y) || 1, compliance });
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // 1. Structural constraints (horizontal & vertical)
        if (c + 1 < cols) addLink(idx(r, c), idx(r, c + 1), 0.92);
        if (r + 1 < rows) addLink(idx(r, c), idx(r + 1, c), 1.0);
        // 2. Shear constraints (diagonal sqrt(2) prevents rigid trapezoid shearing!)
        if (r + 1 < rows && c + 1 < cols) addLink(idx(r, c), idx(r + 1, c + 1), 0.55);
        if (r + 1 < rows && c - 1 >= 0) addLink(idx(r, c), idx(r + 1, c - 1), 0.55);
        // 3. Bend constraints (skip-one for smooth fabric wave curvature)
        if (c + 2 < cols) addLink(idx(r, c), idx(r, c + 2), 0.25);
        if (r + 2 < rows) addLink(idx(r, c), idx(r + 2, c), 0.28);
      }
    }
  }

  reset(ax, ay) {
    this._buildMesh(ax, ay);
  }

  step(dt, ax, ay, { vx = 0, vy = 0, windX = 0, windY = 0, facing = 1, kneeL = null, kneeR = null, footL = null, footR = null, hemTorn = false, viewScaleX = 1.0 } = {}) {
    const safeDt = Math.min(0.028, Math.max(0.004, dt));
    const dt2 = safeDt * safeDt;
    this.time += safeDt;

    const { cols, rows, topHalfW, xOffset } = this;
    const activeRows = hemTorn ? rows - 1 : rows;

    // Pin top row to exact per-frame waist anchor
    for (let c = 0; c < cols; c++) {
      const u = cols === 1 ? 0.5 : c / (cols - 1);
      const p = this.particles[c];
      const tx = ax + (xOffset + (u * 2 - 1) * topHalfW) * viewScaleX;
      p.x = tx;
      p.y = ay;
      p.px = tx;
      p.py = ay;
    }

    // Local aerodynamic forces: wind + character motion drag + traveling silk ripple wave!
    const localDragX = -vx * facing * 0.62 + windX * facing * 1.4;
    const localDragY = -vy * 0.22 + windY * 0.55 + this.gravity;

    for (let i = cols; i < this.particles.length; i++) {
      const p = this.particles[i];
      const pvx = (p.x - p.px) * this.drag;
      const pvy = (p.y - p.py) * this.drag;
      p.px = p.x;
      p.py = p.y;

      const rowFrac = p.r / (rows - 1);
      const wave = Math.sin(this.time * 7.2 - p.r * 1.15 + p.c * 0.85) * (this.flutterAmp + Math.abs(localDragX) * 0.25) * rowFrac;
      const billowLift = Math.cos(this.time * 5.0 - p.r * 0.9 + p.c * 0.6) * (14 + Math.abs(localDragX) * 0.14) * rowFrac;

      p.x += pvx + (localDragX * (0.45 + rowFrac * 0.85) + wave) * dt2 * 12;
      p.y += pvy + (localDragY - billowLift) * dt2 * 12;
    }

    // Leg-kick & knee-push cloth collision (so legs dynamically part and kick the robe hem!)
    const colliders = [];
    if (kneeR) colliders.push({ x: kneeR.x, y: kneeR.y, r: 9 });
    if (kneeL) colliders.push({ x: kneeL.x, y: kneeL.y, r: 8 });
    if (footR) colliders.push({ x: footR.x, y: footR.y - 3, r: 7 });
    if (footL) colliders.push({ x: footL.x, y: footL.y - 3, r: 7 });

    // 4-iteration PBD constraint solver
    for (let iter = 0; iter < 4; iter++) {
      for (const link of this.constraints) {
        const a = this.particles[link.a];
        const b = this.particles[link.b];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = ((d - link.rest) / d) * link.compliance * this.stiffness;
        if (a.pinned && !b.pinned) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else if (!a.pinned && b.pinned) {
          a.x += dx * diff;
          a.y += dy * diff;
        } else if (!a.pinned && !b.pinned) {
          a.x += dx * diff * 0.45;
          a.y += dy * diff * 0.45;
          b.x -= dx * diff * 0.55;
          b.y -= dy * diff * 0.55;
        }
      }

      // Soft leg push-out & ground clamp
      for (let i = cols; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (p.y > -2) p.y = -2; // Don't sink below ground line (Y=0)
        if (p.r < activeRows) {
          for (const col of colliders) {
            const dx = p.x - col.x;
            const dy = p.y - col.y;
            const d = Math.hypot(dx, dy);
            if (d < col.r && d > 0.01) {
              const push = (col.r - d) * 0.42;
              p.x += (dx / d) * push;
              p.y += (dy / d) * push * 0.4;
            }
          }
        }
      }
    }
  }

  kick(ix, iy) {
    for (let i = this.cols; i < this.particles.length; i++) {
      const p = this.particles[i];
      const frac = p.r / (this.rows - 1);
      p.px -= ix * frac;
      p.py -= iy * frac;
    }
  }

  rasterizeToGrid(g, ox, oy, pixelScale, { primary, hi, shade, deep, secondary, trim, isBack = false, hemTorn = false, subPhase = 0 }) {
    const { cols, rows, particles } = this;
    const maxR = hemTorn ? rows - 2 : rows - 1;
    const idx = (r, c) => particles[r * cols + c];
    const inv = 1 / Math.max(1, pixelScale);
    const toG = (p, dyTex = 0) => [p.x * inv + ox, p.y * inv + oy + dyTex];

    for (let r = 0; r < maxR; r++) {
      const isBottomRow = r === maxR - 1;
      for (let c = 0; c < cols - 1; c++) {
        const p00 = idx(r, c);
        const p10 = idx(r, c + 1);
        const p11 = idx(r + 1, c + 1);
        const p01 = idx(r + 1, c);

        const notch0 = hemTorn && isBottomRow && c % 2 === 1 ? -2 : 0;
        const notch1 = hemTorn && isBottomRow && (c + 1) % 2 === 1 ? -2 : 0;

        const tilt = (p11.x - p10.x) + (p01.x - p00.x);
        const shimmer = ((c + r + subPhase) % 4 === 0) ? 0.6 : 0;
        let baseCol = isBack ? deep : primary;
        let qHi = isBack ? null : hi;
        let qSh = isBack ? '#090D16' : shade;
        let dither = true;

        if (!isBack) {
          if (c === 0 || tilt < -2.2) {
            baseCol = shade;
            qHi = primary;
            qSh = deep;
          } else if (c === cols - 2 || tilt + shimmer > 2.2) {
            baseCol = hi;
            qHi = hi;
            qSh = primary;
            dither = false;
          } else if (r === 0) {
            baseCol = shade;
            qHi = primary;
          }
        } else {
          baseCol = c === cols - 2 ? shade : deep;
          qSh = '#090D16';
        }

        fillPoly(g, [toG(p00), toG(p10), toG(p11, notch1), toG(p01, notch0)], baseCol, qHi, qSh, dither);

        if (!isBack && c > 0) {
          const [x0, y0] = toG(p00);
          const [x1, y1] = toG(p01, notch0);
          drawThickLine(g, x0, y0, x1, y1, 1, shade);
        }
      }
    }

    if (!isBack) {
      if (hemTorn) {
        for (let c = 0; c < cols - 1; c++) {
          const p0 = idx(maxR, c);
          const p1 = idx(maxR, c + 1);
          const [x0, y0] = toG(p0, c % 2 === 1 ? -2 : 0);
          const [x1, y1] = toG(p1, (c + 1) % 2 === 1 ? -2 : 0);
          drawThickLine(g, x0, y0, x1, y1, 1, deep);
        }
      } else {
        for (let c = 0; c < cols - 1; c++) {
          const [x0, y0] = toG(idx(maxR, c));
          const [x1, y1] = toG(idx(maxR, c + 1));
          drawThickLine(g, x0, y0 - 1, x1, y1 - 1, 1, secondary);
          drawThickLine(g, x0, y0 - 2, x1, y1 - 2, 1, trim);
        }
      }
    }
  }
}

class ModularClothHem {
  constructor(wardrobe, morph) {
    this.style = wardrobe.robeStyle || 'hanfu_wide';
    this.isSplitCoat = this.style === 'trench_suit';
    const wHalf = (morph?.waistW || 4.5) * 2.05;

    if (this.isSplitCoat) {
      this.backPanel = new ClothPanelGrid({ cols: 5, rows: 4, topHalfW: wHalf, bottomHalfW: wHalf + 5, height: 34, stiffness: 0.9, gravity: 210, flutterAmp: 22 });
      this.frontLeft = new ClothPanelGrid({ cols: 3, rows: 4, topHalfW: wHalf * 0.48, bottomHalfW: wHalf * 0.65, height: 31, xOffset: -wHalf * 0.55, stiffness: 0.9, gravity: 210, flutterAmp: 24 });
      this.frontRight = new ClothPanelGrid({ cols: 3, rows: 4, topHalfW: wHalf * 0.48, bottomHalfW: wHalf * 0.65, height: 31, xOffset: wHalf * 0.55, stiffness: 0.9, gravity: 210, flutterAmp: 24 });
    } else {
      const isNoble = this.style === 'noble_dress';
      this.backPanel = new ClothPanelGrid({ cols: 5, rows: 4, topHalfW: wHalf, bottomHalfW: wHalf + (isNoble ? 9 : 7), height: 37, stiffness: 0.86, gravity: 180, flutterAmp: 30 });
      this.frontPanel = new ClothPanelGrid({ cols: 5, rows: 4, topHalfW: wHalf, bottomHalfW: wHalf + (isNoble ? 8 : 6), height: 35, stiffness: 0.85, gravity: 175, flutterAmp: 32 });
    }
  }

  reset(ax, ay) {
    this.backPanel?.reset(ax, ay);
    this.frontPanel?.reset(ax, ay);
    this.frontLeft?.reset(ax, ay);
    this.frontRight?.reset(ax, ay);
  }

  kick(ix, iy) {
    this.backPanel?.kick(ix, iy);
    this.frontPanel?.kick(ix * 0.85, iy * 0.85);
    this.frontLeft?.kick(ix, iy);
    this.frontRight?.kick(ix * 0.75, iy * 0.75);
  }

  step(dt, waistAnchor, opts) {
    const ax = waistAnchor.x;
    const ay = waistAnchor.y + 4;
    this.backPanel?.step(dt, ax, ay, opts);
    if (this.isSplitCoat) {
      this.frontLeft?.step(dt, ax, ay, opts);
      this.frontRight?.step(dt, ax, ay, opts);
    } else {
      this.frontPanel?.step(dt, ax, ay, opts);
    }
  }

  renderLayer(ctx, layer, wardrobe, hemTorn = false, pixelScale = 2, subPhase = 0) {
    const pri = wardrobe.primary || '#EEF6FF';
    const colors = {
      primary: pri,
      hi: shadeHex(pri, 1.14),
      shade: shadeHex(pri, 0.78),
      deep: this.isSplitCoat ? shadeHex(pri, 0.62) : shadeHex(wardrobe.secondary || pri, 0.68),
      secondary: wardrobe.secondary || '#1D4ED8',
      trim: wardrobe.trim || '#FACC15',
      hemTorn,
      subPhase,
    };
    const g = new PixelGrid(64, 52);
    const ox = 32;
    const oy = 46;
    if (layer === 'back') {
      this.backPanel?.rasterizeToGrid(g, ox, oy, pixelScale, { ...colors, isBack: true });
    } else if (this.isSplitCoat) {
      this.frontLeft?.rasterizeToGrid(g, ox, oy, pixelScale, { ...colors, isBack: false });
      this.frontRight?.rasterizeToGrid(g, ox, oy, pixelScale, { ...colors, isBack: false });
    } else {
      this.frontPanel?.rasterizeToGrid(g, ox, oy, pixelScale, { ...colors, isBack: false });
    }
    g.autoOutline('#090D16');
    const c = g.toCanvas(1);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, -ox * pixelScale, -oy * pixelScale, 64 * pixelScale, 52 * pixelScale);
    ctx.restore();
  }
}

// ==================== VERLET SILK RIBBON / CAPE STRIP ====================

class ModularRibbonStrip {
  constructor(cfg = {}, idx = 0) {
    this.layer = cfg.layer || 'back';
    this.anchorName = cfg.anchor || 'shoulderL';
    this.offsetX = cfg.offsetX || 0;
    this.offsetY = cfg.offsetY || 0;
    this.color = cfg.color || '#38BDF8';
    this.trimColor = cfg.trimColor || '#FFFFFF';
    this.width = cfg.width || 3;
    this.segLen = cfg.segLen || 6.0;
    this.nodeCount = cfg.nodes || 9;
    this.gravity = cfg.gravity ?? 7;
    this.buoyancy = cfg.buoyancy ?? 18;
    this.drag = cfg.drag ?? 0.9;
    this.phase = idx * 2.1 + (cfg.phase || 0);
    this.time = Math.random() * 6;
    this.nodes = Array.from({ length: this.nodeCount }, (_, i) => ({
      x: -i * this.segLen * 0.5,
      y: -60 + i * this.segLen * 0.7,
      px: -i * this.segLen * 0.5,
      py: -60 + i * this.segLen * 0.7,
    }));
  }

  step(dt, ax, ay, velX, velY, windX, windY, facing) {
    const safeDt = Math.min(0.032, Math.max(0.004, dt));
    const dt2 = safeDt * safeDt;
    this.time += safeDt;
    const nodes = this.nodes;
    nodes[0].x = ax;
    nodes[0].y = ay;
    nodes[0].px = ax;
    nodes[0].py = ay;

    const localWindX = windX * facing * 0.85 - velX * facing * 0.28;
    const localWindY = windY * 0.48 - velY * 0.14 + (this.gravity - this.buoyancy);

    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i];
      const vx = (n.x - n.px) * this.drag;
      const vy = (n.y - n.py) * this.drag;
      n.px = n.x;
      n.py = n.y;
      const frac = i / (nodes.length - 1);
      const flutter = Math.sin(this.time * 6.5 - i * 0.85 + this.phase) * (8 + Math.abs(localWindX) * 0.18 + this.buoyancy * 0.45) * (0.35 + frac);
      const lift = Math.cos(this.time * 4.4 - i * 0.65 + this.phase) * this.buoyancy * 0.5;
      n.x += vx + (localWindX + flutter) * dt2 * 10.0;
      n.y += vy + (localWindY + lift) * dt2 * 10.0;
    }

    for (let iter = 0; iter < 4; iter++) {
      nodes[0].x = ax;
      nodes[0].y = ay;
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1];
        const b = nodes[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - this.segLen) / d;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.3;
          a.y += dy * diff * 0.3;
          b.x -= dx * diff * 0.7;
          b.y -= dy * diff * 0.7;
        }
      }
    }
  }

  kick(ix, iy) {
    for (let i = 1; i < this.nodes.length; i++) {
      this.nodes[i].px -= ix * (i / this.nodes.length);
      this.nodes[i].py -= iy * (i / this.nodes.length);
    }
  }

  render(ctx, pixelScale = 2) {
    const nodes = this.nodes;
    const g = new PixelGrid(64, 64);
    const ox = 32;
    const oy = 58;
    const inv = 1 / Math.max(1, pixelScale);
    const thick = Math.max(1, Math.round(this.width * inv));
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1];
      const b = nodes[i];
      const isTip = i >= nodes.length - 2;
      drawThickLine(g, a.x * inv + ox, a.y * inv + oy, b.x * inv + ox, b.y * inv + oy, isTip ? Math.max(1, thick - 1) : thick, isTip ? this.trimColor : this.color);
    }
    g.autoOutline('#090D16');
    const c = g.toCanvas(1);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, -ox * pixelScale, -oy * pixelScale, 64 * pixelScale, 64 * pixelScale);
    ctx.restore();
  }
}

// ==================== REUSABLE IDLE FIDGET POOLS & ADAPTIVE MOUNT HELPERS (V35) ====================

export const IDLE_FIDGET_POOLS = {
  hero: ['idle_flourish', 'idle_look_around', 'idle_stretch', 'idle_check_device', 'idle_drink', 'idle_adjust_outfit', 'idle_rhythm_tap'],
  urban_citizen: ['idle_check_device', 'idle_drink', 'idle_look_around', 'idle_rhythm_tap', 'idle_stretch'],
  citizen: ['idle_check_device', 'idle_drink', 'idle_look_around', 'idle_rhythm_tap', 'idle_stretch'],
  xianxia_disciple: ['idle_flourish', 'idle_adjust_outfit', 'idle_drink', 'idle_look_around', 'idle_check_device'],
  immortal: ['idle_flourish', 'idle_adjust_outfit', 'idle_drink', 'idle_look_around', 'idle_check_device'],
  horror_staff: ['idle_look_around', 'idle_check_device', 'idle_adjust_outfit'],
  horror_clerk: ['idle_look_around', 'idle_check_device', 'idle_adjust_outfit'],
  shop_clerk: ['idle_check_device', 'idle_adjust_outfit', 'idle_rhythm_tap', 'idle_look_around'],
  vip_host: ['idle_adjust_outfit', 'idle_drink', 'idle_check_device', 'idle_look_around'],
  chef: ['idle_drink', 'idle_stretch', 'idle_adjust_outfit', 'idle_look_around'],
  izakaya_chef: ['idle_drink', 'idle_stretch', 'idle_adjust_outfit', 'idle_look_around'],
  elder: ['idle_adjust_outfit', 'idle_drink', 'idle_look_around'],
  sect_elder: ['idle_adjust_outfit', 'idle_drink', 'idle_look_around'],
};

const IDLE_FIDGET_ACTIONS = new Set([
  'idle_flourish',
  'idle_look_around',
  'idle_stretch',
  'idle_check_device',
  'idle_drink',
  'idle_adjust_outfit',
  'idle_rhythm_tap',
]);

function normalizeMountedMode(mode) {
  if (!mode) return null;
  if (mode === 'sword' || mode === 'sword_immortal_surf') return 'sword_immortal_surf';
  if (mode === 'scooter' || mode === 'scooter_upright') return 'scooter_upright';
  if (mode === 'chopper' || mode === 'chopper_low_lean') return 'chopper_low_lean';
  if (mode === 'crane' || mode === 'crane_kneel_glide') return 'crane_kneel_glide';
  return 'beast_noble_straddle';
}

function resolveMountedClips(mode) {
  switch (mode) {
    case 'sword_immortal_surf':
      return { idle: 'ride_sword_surf', move: 'ride_sword_surf', sprint: 'ride_sword_sprint', slash: 'ride_sword_slash', shoot: 'ride_sword_shoot', initPose: 'ride_sword_surf_0' };
    case 'scooter_upright':
      return { idle: 'ride_scooter_idle', move: 'ride_scooter_move', sprint: 'ride_scooter_move', slash: 'ride_scooter_slash', shoot: 'ride_scooter_shoot', initPose: 'ride_scooter_idle_0' };
    case 'chopper_low_lean':
      return { idle: 'ride_chopper_idle', move: 'ride_chopper_move', sprint: 'ride_chopper_move', slash: 'ride_chopper_slash', shoot: 'ride_chopper_shoot', initPose: 'ride_chopper_idle_0' };
    case 'crane_kneel_glide':
      return { idle: 'ride_crane_idle', move: 'ride_crane_move', sprint: 'ride_crane_move', slash: 'ride_crane_slash', shoot: 'ride_crane_shoot', initPose: 'ride_crane_idle_0' };
    default:
      return { idle: 'ride_saddle_idle', move: 'ride_saddle_move', sprint: 'ride_beast_sprint', slash: 'ride_saddle_slash', shoot: 'ride_saddle_shoot', initPose: 'ride_saddle_idle_0' };
  }
}

// ==================== MAIN RIG CLASS (V35) ====================

export class PixelModularPoseRig {
  constructor(cfg = {}) {
    this.wardrobe = cfg.wardrobe || { ...MODULAR_WARDROBE_PRESETS.xianxia_immortal };
    this.pixelScale = cfg.pixelScale || 2;
    this.archetypeScale = cfg.scaleMult ?? getBodyMorph(this.wardrobe.archetype).scaleMult;
    this.clips = { ...MODULAR_POSE_CLIPS, ...(cfg.clips || {}) };

    this.action = 'idle';
    this.actionTimer = 0;
    this.actionDuration = 0;
    this.loopTime = Math.random() * 1.2;
    this.idleFidgetTimer = 2.6 + Math.random() * 2.4;
    this.fidgetCursor = Math.floor(Math.random() * 7);
    this.fidgetProfile = cfg.fidgetProfile || this.wardrobe.fidgetProfile || null;
    this.curPose = 'idle_0';
    this.viewDir = cfg.viewDir || 'down_side';
    this.facing = 1;
    this.curSx = 1.0;
    this.curSy = 1.0;
    this.comboVariation = 0;
    this.mountedMode = null;
    this.subPixelTime = Math.random() * 4;
    this.lastPose = 'idle_0';
    this.microParticles = [];

    this.damageState = {
      headgearLost: false,
      leftSleeveTorn: false,
      rightSleeveTorn: false,
      hemTorn: false,
      chestScorched: false,
    };
    this.damageLevel = 0;

    this.hair = new PixelHairSystem({
      preset: this.wardrobe.hairPreset || 'xianxia_immortal',
      color: this.wardrobe.hairColor || '#172033',
      highlight: this.wardrobe.hairHighlight || '#475569',
    });
    const initFrame = bakeModularPoseFrame(this.wardrobe, 'idle_0', this.damageState, this.pixelScale, this.viewDir);
    this.hair.reset(initFrame.anchors.head.x / this.pixelScale, initFrame.anchors.head.y / this.pixelScale);

    // Live 2D Verlet/PBD Cloth Hem Mesh for long robes, trenchcoats & dresses!
    this.clothHem = CLOTH_HEM_STYLES.has(this.wardrobe.robeStyle)
      ? new ModularClothHem(this.wardrobe, getBodyMorph(this.wardrobe.archetype))
      : null;
    if (this.clothHem) {
      this.clothHem.reset(initFrame.anchors.waist.x, initFrame.anchors.waist.y + 4);
    }

    const ribbonConfigs = cfg.ribbons !== undefined
      ? cfg.ribbons
      : [
          { layer: 'back', anchor: 'shoulderL', offsetX: -2, offsetY: 0, color: this.wardrobe.accent, trimColor: '#FFFFFF', width: 3, nodes: 9, segLen: 6.0, gravity: 6, buoyancy: 20 },
          { layer: 'front', anchor: 'waist', offsetX: -4, offsetY: 2, color: this.wardrobe.secondary, trimColor: this.wardrobe.trim, width: 2, nodes: 8, segLen: 5.5, gravity: 9, buoyancy: 15 },
        ];
    this.ribbons = ribbonConfigs.map((r, i) => new ModularRibbonStrip(r, i));
  }

  setWardrobe(nextWardrobe) {
    this.wardrobe = { ...this.wardrobe, ...nextWardrobe };
    const morph = getBodyMorph(this.wardrobe.archetype);
    this.archetypeScale = morph.scaleMult;
    this.hair = new PixelHairSystem({
      preset: this.wardrobe.hairPreset || 'xianxia_immortal',
      color: this.wardrobe.hairColor || '#172033',
      highlight: this.wardrobe.hairHighlight || '#475569',
    });
    const frame = bakeModularPoseFrame(this.wardrobe, this.curPose, this.damageState, this.pixelScale, this.viewDir);
    this.hair.reset(frame.anchors.head.x / this.pixelScale, frame.anchors.head.y / this.pixelScale);

    this.clothHem = CLOTH_HEM_STYLES.has(this.wardrobe.robeStyle)
      ? new ModularClothHem(this.wardrobe, morph)
      : null;
    if (this.clothHem) this.clothHem.reset(frame.anchors.waist.x, frame.anchors.waist.y + 4);

    if (this.ribbons[0]) this.ribbons[0].color = this.wardrobe.accent;
    if (this.ribbons[1]) {
      this.ribbons[1].color = this.wardrobe.secondary;
      this.ribbons[1].trimColor = this.wardrobe.trim;
    }
  }

  setWeapon(weapon, { bladeOuter = null, bladeCore = null } = {}) {
    if (!weapon) return;
    const next = { ...this.wardrobe, weapon };
    if (bladeOuter) next.bladeOuter = bladeOuter;
    if (bladeCore) next.bladeCore = bladeCore;
    this.wardrobe = next;
  }

  setMountedMode(mode = null) {
    const norm = normalizeMountedMode(mode);
    if (this.mountedMode === norm) return;
    this.mountedMode = norm;
    if (norm) {
      const mc = resolveMountedClips(norm);
      this.action = mc.idle;
      this.curPose = mc.initPose;
    } else if (this.action.startsWith('ride_')) {
      this.action = 'idle';
      this.curPose = 'idle_0';
    }
  }

  pickNextIdleFidget() {
    const profile = this.fidgetProfile || this.wardrobe.fidgetProfile || (this.wardrobe.civilianHands ? 'urban_citizen' : 'hero');
    const pool = IDLE_FIDGET_POOLS[profile] || IDLE_FIDGET_POOLS.hero;
    const pick = pool[this.fidgetCursor % pool.length];
    this.fidgetCursor += 1;
    return pick;
  }

  setDamageState(partial) {
    this.damageState = { ...this.damageState, ...partial };
    this.damageLevel = Object.values(this.damageState).filter(Boolean).length;
  }

  /**
   * Smart Weapon-Specific 4-Hit Multi-Move Combo Trigger (plus 5 Adaptive Mounted Combat Families!).
   */
  triggerWeaponCombo(step = 0, duration = null) {
    const wep = this.wardrobe.weapon || 'spirit_sword';
    if (this.mountedMode) {
      const mc = resolveMountedClips(this.mountedMode);
      const isGun = wep === 'smg_dual' || wep === 'gatling_gold' || wep === 'grenade_launcher' || wep === 'pistol' || wep === 'dual_pistol' || wep === 'rifle' || wep === 'shotgun';
      const mountedClip = isGun ? mc.shoot : mc.slash;
      this.triggerAction(mountedClip, duration || 0.28);
      return mountedClip;
    }
    const set = WEAPON_ACTION_SETS[wep];
    if (set && set.routes?.length) {
      const route = set.routes[this.comboVariation % set.routes.length];
      const clipName = route[step % route.length] || 'attack1';
      if (step >= route.length - 1) this.comboVariation += 1;
      this.triggerAction(clipName, duration);
      return clipName;
    }
    const fallback = step === 0 ? 'attack1' : step === 1 ? 'attack2' : 'attack3';
    this.triggerAction(fallback, duration);
    return fallback;
  }

  /**
   * Smart Boss-Specific Signature Attack Trigger!
   */
  triggerBossAttack(bossPhase = 1, patternIdx = 0, duration = null) {
    const set = BOSS_ACTION_SETS[this.wardrobe.id];
    if (set && set.length) {
      const idx = clamp((bossPhase - 1 + patternIdx) % set.length, 0, set.length - 1);
      const clipName = set[idx];
      this.triggerAction(clipName, duration);
      return clipName;
    }
    return this.triggerWeaponCombo(patternIdx % 3, duration);
  }

  triggerAction(actionName, duration = null) {
    const clip = this.clips[actionName];
    if (!clip) return;
    this.action = actionName;
    this.actionTimer = 0;
    const naturalDur = clip.steps.reduce((s, st) => s + st.dur, 0);
    this.actionDuration = duration || naturalDur;
    this.idleFidgetTimer = 3.4 + Math.random() * 2.4;

    const isHeavy = actionName.includes('3') || actionName.includes('ult') || actionName.includes('dash') ||
      actionName.includes('helm') || actionName.includes('spin') || actionName.includes('whirlwind') ||
      actionName.includes('smash') || actionName.includes('stomp') || actionName.includes('frenzy') ||
      actionName.includes('levitate') || actionName.includes('seal');
    if (isHeavy) {
      this.hair.kick(-5.8, -2.2);
      this.clothHem?.kick(-7.5, -2.8);
      for (const r of this.ribbons) r.kick(-9.5, -3.4);
    } else if (actionName !== 'idle' && actionName !== 'walk' && actionName !== 'run') {
      this.hair.kick(-3.4, -1.2);
      this.clothHem?.kick(-4.5, -1.5);
      for (const r of this.ribbons) r.kick(-5.5, -1.8);
    }
  }

  applyBattleDamage(hpRatio, { fromDir = 1 } = {}) {
    const spawned = [];
    const rules = [
      { th: 0.75, key: 'leftSleeveTorn', kind: 'cloth_scrap', label: '左袖撕裂!' },
      { th: 0.60, key: 'rightSleeveTorn', kind: 'cloth_scrap', label: null },
      { th: 0.50, key: 'headgearLost', kind: 'topknot', label: this.wardrobe.headgearLabel || '头饰震飞!' },
      { th: 0.40, key: 'hemTorn', kind: 'cloth_scrap', label: '衣摆破损!' },
      { th: 0.25, key: 'chestScorched', kind: 'cloth_scrap', label: null },
    ];
    for (const rule of rules) {
      if (hpRatio <= rule.th && !this.damageState[rule.key]) {
        this.damageState[rule.key] = true;
        this.damageLevel = Object.values(this.damageState).filter(Boolean).length;
        this.hair.kick(-fromDir * 5.0, -2.2);
        this.clothHem?.kick(-fromDir * 6.5, -2.4);
        for (const r of this.ribbons) r.kick(-fromDir * 7.5, -3.0);
        spawned.push({
          kind: rule.kind,
          color: rule.kind === 'topknot' ? this.wardrobe.trim : this.wardrobe.primary,
          trim: this.wardrobe.accent,
          label: rule.label,
        });
      }
    }
    return spawned;
  }

  update(dt, { vx = 0, vy = 0, aimAngle = null, facing = 1, windX = 0, windY = 0, windup = 0, hurt = false, dashing = false, ult = false, mountedMode = undefined, sprinting = false, swimming = false, waterSubmergeRatio = 0, waterFoamColor = '#E0F2FE' } = {}) {
    if (mountedMode !== undefined) {
      this.setMountedMode(mountedMode);
    }
    this.isSwimming = Boolean(swimming) && !this.mountedMode;
    this.waterSubmergeRatio = waterSubmergeRatio || 0;
    this.waterFoamColor = waterFoamColor || '#E0F2FE';

    const speed = Math.hypot(vx, vy);
    let defaultLocomotion = speed > 125 ? 'run' : speed > 18 ? 'walk' : 'idle';
    if (this.mountedMode) {
      const mc = resolveMountedClips(this.mountedMode);
      defaultLocomotion = (sprinting || speed > 335) ? mc.sprint : (speed > 24 ? mc.move : mc.idle);
    } else if (this.isSwimming) {
      defaultLocomotion = speed > 18 ? 'swim_move' : 'swim_idle';
    }

    const dirInfo = resolveViewDirection(vx, vy, aimAngle, this.viewDir, facing ?? this.facing);
    this.viewDir = dirInfo.viewDir;
    this.facing = facing ?? dirInfo.facing;

    const curClip = this.clips[this.action] || this.clips.idle;
    let isWindupCoil = false;
    if (!curClip.loop) {
      if (IDLE_FIDGET_ACTIONS.has(this.action) && (speed > 18 || windup > 0 || this.mountedMode || this.isSwimming)) {
        this.action = defaultLocomotion;
        this.actionTimer = 0;
      } else {
        this.actionTimer += dt;
        if (this.actionTimer >= this.actionDuration) {
          this.action = defaultLocomotion;
          this.actionTimer = 0;
        }
      }
    } else {
      if (hurt) {
        this.triggerAction('hurt', 0.26);
      } else if (dashing && !this.mountedMode && !this.isSwimming) {
        this.triggerAction('dash', 0.2);
      } else if (ult && !this.mountedMode) {
        this.triggerAction('ult', 0.85);
      } else if (windup > 0 && !this.mountedMode) {
        isWindupCoil = true;
      } else if (this.mountedMode) {
        this.action = defaultLocomotion;
        this.loopTime += dt * (speed > 150 ? 1.28 : 1.0);
      } else if (this.isSwimming) {
        this.action = defaultLocomotion;
        this.loopTime += dt * (speed > 60 ? 1.18 : 1.0);
      } else if (speed > 125) {
        this.action = 'run';
        this.loopTime += dt;
      } else if (speed > 18) {
        this.action = 'walk';
        this.loopTime += dt;
      } else {
        this.action = 'idle';
        this.loopTime += dt;
        this.idleFidgetTimer -= dt;
        if (this.idleFidgetTimer <= 0) {
          this.triggerAction(this.pickNextIdleFidget());
          this.idleFidgetTimer = 2.6 + Math.random() * 2.4;
        }
      }
    }

    if (isWindupCoil) {
      this.curPose = 'atk1_windup';
      this.curSx += (0.93 - this.curSx) * Math.min(1, dt * 18);
      this.curSy += (1.07 - this.curSy) * Math.min(1, dt * 18);
    } else {
      const activeClip = this.clips[this.action] || this.clips.idle;
      const totalDur = activeClip.steps.reduce((s, st) => s + st.dur, 0) || 0.4;
      let t = activeClip.loop
        ? (this.loopTime % totalDur)
        : clamp((this.actionTimer / Math.max(0.01, this.actionDuration)) * totalDur, 0, totalDur - 0.0001);

      let chosen = activeClip.steps[activeClip.steps.length - 1];
      for (const st of activeClip.steps) {
        if (t < st.dur) {
          chosen = st;
          break;
        }
        t -= st.dur;
      }
      this.curPose = chosen.pose;
      this.curSx += ((chosen.sx ?? 1.0) - this.curSx) * Math.min(1, dt * 24);
      this.curSy += ((chosen.sy ?? 1.0) - this.curSy) * Math.min(1, dt * 24);
    }

    const baked = bakeModularPoseFrame(this.wardrobe, this.curPose, this.damageState, this.pixelScale, this.viewDir);
    const ha = baked.anchors.head;
    this.hair.update(dt, ha.x / this.pixelScale, ha.y / this.pixelScale, {
      vx,
      vy,
      windX,
      windY,
      facing: this.facing,
    });

    if (this.clothHem) {
      const viewScaleX = (this.viewDir === 'down' || this.viewDir === 'up') ? 1.15 : (this.viewDir === 'side' ? 0.85 : 1.0);
      this.clothHem.step(dt, baked.anchors.waist, {
        vx,
        vy,
        windX,
        windY,
        facing: this.facing,
        kneeL: baked.anchors.kneeL,
        kneeR: baked.anchors.kneeR,
        footL: baked.anchors.footL,
        footR: baked.anchors.footR,
        hemTorn: this.damageState.hemTorn,
        viewScaleX,
      });
    }

    for (const r of this.ribbons) {
      const anc = baked.anchors[r.anchorName] || baked.anchors.shoulderL;
      r.step(dt, anc.x + r.offsetX, anc.y + r.offsetY, vx, vy, windX, windY, this.facing);
    }

    this.subPixelTime += dt;
    if (this.curPose !== this.lastPose) {
      const ps = this.pixelScale || 2;
      if (this.curPose === 'walk_0' || this.curPose === 'run_0' || this.curPose === 'walk_4' || this.curPose === 'run_4') {
        const foot = (this.curPose === 'walk_0' || this.curPose === 'run_0') ? baked.anchors.footR : baked.anchors.footL;
        const isRun = this.curPose.startsWith('run');
        const count = isRun ? 3 : 2;
        for (let i = 0; i < count; i++) {
          this.microParticles.push({
            kind: 'dust',
            x: foot.x / ps - 1 - i * 1.2,
            y: -1 - Math.random() * 1.5,
            vx: -(6 + Math.random() * (isRun ? 14 : 7)),
            vy: -(4 + Math.random() * 7),
            life: 0.28 + Math.random() * 0.14,
            maxLife: 0.42,
            col: i === 0 ? '#E2E8F0' : '#94A3B8',
          });
        }
      }
      if (this.curPose.startsWith('gun_') || this.curPose.startsWith('rifle_') || this.curPose.startsWith('gatling_') || this.curPose.startsWith('launcher_') || this.curPose === 'ride_saddle_shoot') {
        const hr = baked.anchors.handR;
        const shells = this.curPose.startsWith('gatling_') ? 3 : (this.curPose === 'gun_double_tap' || this.curPose === 'gun_spin_360' ? 2 : 1);
        for (let s = 0; s < shells; s++) {
          this.microParticles.push({
            kind: 'shell',
            x: hr.x / ps - 2,
            y: hr.y / ps - 2,
            vx: -(12 + Math.random() * 14) * (s === 1 ? -0.6 : 1),
            vy: -(24 + Math.random() * 12),
            life: 0.65,
            maxLife: 0.65,
            col: '#FACC15',
          });
        }
      }
      this.lastPose = this.curPose;
    }

    for (let i = this.microParticles.length - 1; i >= 0; i--) {
      const p = this.microParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.microParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'shell') {
        p.vy += 120 * dt;
        if (p.y > -1) {
          p.y = -1;
          p.vy = -Math.abs(p.vy) * 0.42;
          p.vx *= 0.68;
        }
      } else {
        p.vx *= 0.92;
        p.vy -= 4 * dt;
      }
    }
  }

  _renderSubPixelLife(ctx, baked, activeView, isFever) {
    const ps = this.pixelScale || 2;
    const t = this.subPixelTime;
    const subPhase = Math.floor(t * 4.5) % 4;
    const priHi = shadeHex(this.wardrobe.primary || '#EEF6FF', 1.24);
    const hairHi = this.wardrobe.hairHighlight || '#64748B';
    const accent = this.wardrobe.accent || '#38BDF8';
    const trim = this.wardrobe.trim || '#FACC15';

    const rimAlphas = [0.22, 0.55, 0.85, 0.45];
    const rimA = rimAlphas[subPhase];
    const shOffY = subPhase === 2 ? -1 : 0;
    const sL = baked.anchors.shoulderL;
    const sR = baked.anchors.shoulderR;
    const hd = baked.anchors.head;
    const ws = baked.anchors.waist;

    ctx.save();
    ctx.fillStyle = priHi;
    ctx.globalAlpha = rimA;
    ctx.fillRect(Math.round(sL.x / ps), Math.round(sL.y / ps - 2 + shOffY), 2, 1);
    ctx.fillRect(Math.round(sR.x / ps - 1), Math.round(sR.y / ps - 2 + shOffY), 2, 1);

    const crownShift = subPhase === 1 ? 1 : subPhase === 3 ? -1 : 0;
    ctx.fillStyle = hairHi;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(Math.round(hd.x / ps - 1 + crownShift), Math.round(hd.y / ps - 4), 2, 1);

    if (subPhase === 1 || subPhase === 2) {
      ctx.fillStyle = trim;
      ctx.globalAlpha = subPhase === 2 ? 0.9 : 0.45;
      ctx.fillRect(Math.round(ws.x / ps), Math.round(ws.y / ps - 1), 1, 1);
    }

    const glintCycle = t % 3.2;
    if (glintCycle < 0.18 && activeView !== 'up' && activeView !== 'up_side' && this.curPose !== 'hurt' && this.curPose !== 'idle_2') {
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.95;
      const ex = activeView === 'down' ? Math.round(hd.x / ps + 1) : Math.round(hd.x / ps + 2);
      ctx.fillRect(ex, Math.round(hd.y / ps), 1, 1);
    }

    const wepCycle = (t + 1.1) % 2.6;
    if (wepCycle < 0.36 && this.wardrobe.weapon !== 'palm' && !this.wardrobe.civilianHands && !this.mountedMode) {
      const frac = wepCycle / 0.36;
      const hr = baked.anchors.handR;
      const rawPose = POSES[this.curPose] || POSES.idle_0;
      const ang = rawPose.swordAngle ?? -0.6;
      const len = Math.min(18, rawPose.swordLen ?? 16);
      const gx = Math.round(hr.x / ps + Math.cos(ang) * (2 + frac * len));
      const gy = Math.round(hr.y / ps + Math.sin(ang) * (2 + frac * len));
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.92;
      ctx.fillRect(gx, gy, 1, 1);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.6;
      ctx.fillRect(gx - 1, gy, 1, 1);
    }

    if (this.action === 'idle' || isFever) {
      const mPhase = (t * 0.85) % 1;
      const mx = Math.round(ws.x / ps + Math.sin(t * 3.1) * 6);
      const my = Math.round(ws.y / ps - mPhase * 18);
      ctx.fillStyle = isFever ? trim : accent;
      ctx.globalAlpha = Math.sin(mPhase * Math.PI) * (isFever ? 0.9 : 0.55);
      ctx.fillRect(mx, my, 1, 1);
    }

    for (const p of this.microParticles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      if (p.kind === 'shell') {
        ctx.fillStyle = '#090D16';
        ctx.globalAlpha = a;
        ctx.fillRect(px - 1, py, 3, 1);
        ctx.fillStyle = p.col;
        ctx.fillRect(px, py, 2, 1);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(px, py, 1, 1);
      } else {
        ctx.fillStyle = p.col;
        ctx.globalAlpha = a * 0.85;
        ctx.fillRect(px, py, 1, 1);
      }
    }
    ctx.restore();
  }

  _renderBossBackAura(ctx, totalScale) {
    const wid = this.wardrobe?.id;
    const t = this.subPixelTime;
    if (wid === 'boss_sect_master') {
      ctx.save();
      ctx.scale(totalScale, totalScale);
      for (let i = 0; i < 8; i++) {
        const a = t * 1.65 + (i / 8) * Math.PI * 2;
        const sx = Math.round(Math.cos(a) * 34);
        const sy = Math.round(-68 + Math.sin(a) * 26);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a + Math.PI * 0.5);
        ctx.fillStyle = '#090D16';
        ctx.fillRect(-3, -12, 6, 20);
        ctx.fillStyle = '#2DD4BF';
        ctx.fillRect(-2, -11, 4, 15);
        ctx.fillStyle = '#ECFDF5';
        ctx.fillRect(-1, -10, 2, 12);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(-4, 3, 8, 2);
        ctx.fillRect(-1, 5, 2, 3);
        ctx.restore();
      }
      ctx.restore();
    } else if (wid === 'boss_warden') {
      ctx.save();
      ctx.scale(totalScale, totalScale);
      for (const side of [-1, 1]) {
        const bob = Math.round(Math.sin(t * 2.8 + side) * 4);
        const cx = side * 28;
        const cy = -64 + bob;
        ctx.fillStyle = '#090D16';
        ctx.fillRect(cx - 6, cy - 6, 12, 12);
        ctx.fillStyle = '#B45309';
        ctx.fillRect(cx - 5, cy - 5, 10, 10);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(cx - 5, cy - 5, 10, 2);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(cx - 2, cy - 2, 4, 4);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(cx - 1, cy - 1, 2, 2);
        const smokeY = cy - 9 - (Math.floor(t * 8 + side * 2) % 6);
        ctx.fillStyle = side < 0 ? '#22D3EE' : '#F43F5E';
        ctx.fillRect(cx - 1, smokeY, 2, 2);
      }
      ctx.restore();
    }
  }

  render(ctx, wx, wy, { facing = 1, hitFlash = false, scaleMult = 1.0, isFever = false, viewDir = null, waterSubmergeRatio = undefined, waterFoamColor = undefined } = {}) {
    const activeView = viewDir || this.viewDir || 'down_side';
    const totalScale = scaleMult * this.archetypeScale;
    const submerge = clamp(waterSubmergeRatio !== undefined ? waterSubmergeRatio : (this.waterSubmergeRatio || 0), 0, 0.72);
    const foamCol = waterFoamColor || this.waterFoamColor || '#E0F2FE';
    const baked = bakeModularPoseFrame(this.wardrobe, this.curPose, this.damageState, this.pixelScale, activeView);
    const drawW = Math.round(baked.canvas.width * totalScale * this.curSx);
    const drawH = Math.round(baked.canvas.height * totalScale * this.curSy);
    const dx = -Math.round(drawW * 0.5);
    const dy = -Math.round(drawH * (58 / 64));
    const subPhase = Math.floor(this.subPixelTime * 4.5) % 4;
    const sinkPx = submerge > 0.03 ? Math.round(drawH * submerge * 0.62) : 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(wx), Math.round(wy));

    if (sinkPx > 0) {
      ctx.beginPath();
      ctx.rect(-drawW * 1.4, -drawH * 1.6, drawW * 2.8, drawH * 1.6);
      ctx.clip();
      ctx.translate(0, sinkPx);
    }

    const flipX = (activeView === 'down' || activeView === 'up') ? 1 : (facing >= 0 ? 1 : -1);
    ctx.scale(flipX, 1);

    if (!hitFlash) {
      this._renderBossBackAura(ctx, totalScale);
    }

    if (this.ribbons.length && submerge < 0.35) {
      ctx.save();
      ctx.scale(totalScale, totalScale);
      for (const r of this.ribbons) {
        if (r.layer === 'back') r.render(ctx, this.pixelScale);
      }
      ctx.restore();
    }

    if (this.clothHem && !hitFlash) {
      ctx.save();
      ctx.scale(totalScale * this.curSx, totalScale * this.curSy);
      this.clothHem.renderLayer(ctx, 'back', this.wardrobe, this.damageState.hemTorn, this.pixelScale, subPhase);
      ctx.restore();
    }

    if (!hitFlash) {
      ctx.save();
      ctx.scale(this.pixelScale * totalScale, this.pixelScale * totalScale);
      this.hair.renderLayer(ctx, 'back', 0, 0, this.damageLevel >= 4 ? 1 : 0, activeView);
      ctx.restore();
    }

    if (isFever && !hitFlash) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28;
      ctx.drawImage(baked.flashCanvas, dx - 3, dy - 3, drawW + 6, drawH + 6);
      ctx.restore();
    }

    const src = hitFlash ? baked.flashCanvas : baked.canvas;
    ctx.drawImage(src, dx, dy, drawW, drawH);

    if (this.clothHem && !hitFlash) {
      ctx.save();
      ctx.scale(totalScale * this.curSx, totalScale * this.curSy);
      this.clothHem.renderLayer(ctx, 'front', this.wardrobe, this.damageState.hemTorn, this.pixelScale, subPhase);
      ctx.restore();
    }

    if (!hitFlash) {
      ctx.save();
      ctx.scale(this.pixelScale * totalScale, this.pixelScale * totalScale);
      this.hair.renderLayer(ctx, 'front', 0, 0, 0, activeView);
      ctx.restore();
    }

    if (this.ribbons.length) {
      ctx.save();
      ctx.scale(totalScale, totalScale);
      for (const r of this.ribbons) {
        if (r.layer === 'front') r.render(ctx, this.pixelScale);
      }
      ctx.restore();
    }

    if (!hitFlash) {
      ctx.save();
      ctx.scale(this.pixelScale * totalScale * this.curSx, this.pixelScale * totalScale * this.curSy);
      this._renderSubPixelLife(ctx, baked, activeView, isFever);
      ctx.restore();
    }

    ctx.restore();

    if (sinkPx > 0 && !hitFlash) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(wx), Math.round(wy));
      const collarHalf = Math.round((this.isSwimming ? 18 : 13) * totalScale);
      const rippleTick = Math.floor(this.subPixelTime * 7) % 4;
      ctx.fillStyle = '#082F49';
      ctx.globalAlpha = 0.45;
      ctx.fillRect(-collarHalf - 2, -1, (collarHalf + 2) * 2, 3);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = foamCol;
      for (let fx = -collarHalf; fx <= collarHalf - 2; fx += 4) {
        const fy = ((fx + rippleTick * 2) % 8 === 0) ? -2 : -1;
        ctx.fillRect(fx, fy, 3, 2);
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-collarHalf + rippleTick * 2, -1, 3, 1);
      ctx.fillRect(collarHalf - 4 - rippleTick * 2, -1, 3, 1);
      ctx.restore();
    }
  }
}
