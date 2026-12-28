/**
 * MountBeastPainters (V36) — 88x72 纯整数像素网格 8 方向（5向不对称透视 + 镜像）高精度离散姿态绘制器
 *
 * 严格对标 Nano Banana 生产的 8 方向设定表（Sheet 1 神兽坐骑 & Sheet 2 都市/修仙/怪谈载具）：
 * 1. 彻底纠正 8 方向透视：
 *    - `down` (S): 正面近大远小对称透视；
 *    - `down_side` (SE): 35° 俯视前右斜（后轮/后肢偏左上 y-3，前轮/前肢偏右下 y+4，展现 3/4 车头/兽首双角与侧面立体纵深）；
 *    - `side` (E): 标准水平正侧剪影；
 *    - `up_side` (NE): 35° 俯视背右斜（后尾箱/九尾扇/兽臀在左下前景遮挡，车头/兽首向右上远端延伸，绝不露出正面双眼！）；
 *    - `up` (N): 正背面遮挡（后货箱与尾灯 / 九尾孔雀开屏扇 / 蛟龙背脊金鳍 / 玄武背甲灵蛇脊 / 白狮厚重银鬃后脑）。
 * 2. 对齐主角 `PixelModularPoseRig` 的多关节解剖级像素雕塑与 4 相离散步态（`walk_0..3`, `run_0..3`, `idle_0..3`, `fidget_0..1`）：
 *    远侧腿 0.72x 景深压暗、大腿->膝/飞节->小腿->蹄/爪三段式折角与次像素高光推移，全部在整数网格内完成。
 */

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function shadeHex(hex, factor) {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return hex || '#38BDF8';
  const r = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function drawThickLine(g, x0, y0, x1, y1, thickness, color) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.75));
  const half = Math.floor(thickness * 0.5);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = Math.round(x0 + dx * t);
    const py = Math.round(y0 + dy * t);
    g.rect(px - half, py - half, thickness, thickness, color);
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
          if (hiCol && ddx + ddy < -r * 0.36) col = hiCol;
          else if (shadeCol && ddx + ddy > r * 0.42) col = shadeCol;
          g.set(px, py, col);
        }
      }
    }
  }
}

function fillPoly(g, pts, baseCol, hiCol = null, shadeCol = null, ditherShade = true) {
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
        if (hiCol && (ny < 0.24 || (nx < 0.22 && ny < 0.52))) col = hiCol;
        else if (shadeCol && (ny > 0.72 || nx > 0.78)) {
          col = ditherShade && ((px + py) & 1) === 0 ? baseCol : shadeCol;
        }
        g.set(px, py, col);
      }
    }
  }
}

function parseFrameState(frame) {
  const isFidget = frame.startsWith('fidget');
  const isRun = frame.startsWith('run');
  const isWalk = frame.startsWith('walk');
  const isMove = isWalk || isRun;
  const idx = parseInt(frame.split('_')[1] || '0', 10) % 4;
  const bob = isRun
    ? (idx === 1 ? -2 : idx === 3 ? 1 : 0)
    : isWalk
      ? (idx === 1 || idx === 3 ? -1 : 0)
      : (idx === 1 ? -1 : 0);
  const blink = frame === 'idle_2';
  return { isFidget, isRun, isWalk, isMove, idx, bob, blink };
}

function drawWheel(g, cx, cy, rx, ry, spinIdx, rimCol = '#94A3B8') {
  g.oval(cx, cy, rx, ry, '#111827', '#334155', '#090D16');
  g.oval(cx, cy, Math.max(1.8, rx - 2.1), Math.max(1.8, ry - 2.1), rimCol, '#FFFFFF', '#475569');
  g.set(Math.round(cx), Math.round(cy), '#090D16');
  const a = spinIdx * 0.785;
  const sx = Math.round(cx + Math.cos(a) * Math.max(1, rx - 2.4));
  const sy = Math.round(cy + Math.sin(a) * Math.max(1, ry - 2.4));
  g.set(sx, sy, '#FFFFFF');
}

/**
 * 3-Joint Articulated Quadruped Beast Leg (Hip -> Knee/Hock -> Fetlock -> Hoof/Paw + optional Cloud Tuft)
 * Eliminates straight stick-line legs forever!
 */
function drawSculptedBeastLeg(g, hipX, hipY, footX, footY, {
  baseCol,
  hiCol,
  shadeCol,
  hoofCol,
  cloudCol = null,
  isHind = false,
  isFar = false,
  thick = 2.6,
} = {}) {
  const cBase = isFar ? shadeHex(baseCol, 0.72) : baseCol;
  const cHi = isFar ? shadeHex(baseCol, 0.88) : hiCol;
  const cSh = isFar ? '#090D16' : shadeCol;
  const cHoof = isFar ? shadeHex(hoofCol, 0.75) : hoofCol;

  // Natural quadruped joint bend: hind leg hock bends backward (-X), foreleg knee bends slightly forward (+X)
  const midY = hipY + (footY - hipY) * (isHind ? 0.48 : 0.50);
  const bendX = isHind ? -2.4 : 1.4;
  const jointX = (hipX + footX) * 0.5 + bendX;

  drawCapsule(g, hipX, hipY, jointX, midY, thick, thick * 0.76, cBase, cHi, cSh);
  drawCapsule(g, jointX, midY, footX, footY - 1.5, thick * 0.74, thick * 0.56, cBase, cHi, cSh);
  g.oval(footX + 0.5, footY - 0.8, thick * 0.82, 1.5, cHoof, '#FFFFFF', '#090D16');

  if (cloudCol && !isFar) {
    g.oval(footX - 1.8, footY - 2.2, 2.2, 1.5, cloudCol, '#FFFFFF', shadeHex(cloudCol, 0.7));
    g.set(Math.round(footX - 3.4), Math.round(footY - 3.2), '#FFFFFF');
  }
}

// ==================== 1. 闪送战神电驴 & 404巡夜重骑 (Sheet 2 Row 01 & Row 02) ====================

export function paintScooter(u, o, spec, dir5, frame) {
  const { isFidget, isRun, isMove, idx, bob } = parseFrameState(frame);
  const pri = spec.primary;
  const priHi = shadeHex(pri, 1.22);
  const priSh = shadeHex(pri, 0.68);
  const acc = spec.accent;
  const trim = spec.trim;
  const revLift = isFidget ? -2 : 0;
  const strobeRed = (idx % 2 === 0) ? '#F43F5E' : '#22D3EE';
  const strobeBlue = (idx % 2 === 0) ? '#22D3EE' : '#F43F5E';

  // Grid 88x72, Center X = 44, Ground Y = 62
  if (dir5 === 'down') {
    // S (Front): Symmetrical front fairing, V-headlight, clear windshield, twin mirrors, rear box peeking behind
    drawWheel(u, 44, 56, 4.4, 6.2, isMove ? idx : 0);
    if (spec.hasBox !== false) {
      u.bevelBox(34, 31 + bob, 20, 12, pri, priHi, priSh);
      if (spec.isPatrol) {
        u.rect(35, 29 + bob, 6, 2, strobeBlue);
        u.rect(47, 29 + bob, 6, 2, strobeRed);
      }
    }
    u.bevelBox(37, 41 + bob, 14, 9, '#1E293B', '#334155', '#090D16');

    // Foreground shield, windshield, mirrors & front wheel
    fillPoly(o, [[36, 35 + bob + revLift], [52, 35 + bob + revLift], [50, 52 + bob], [38, 52 + bob]], pri, priHi, priSh);
    fillPoly(o, [[39, 25 + bob + revLift], [49, 25 + bob + revLift], [50, 34 + bob + revLift], [38, 34 + bob + revLift]], '#BAE6FD', '#FFFFFF', '#38BDF8', false);
    drawThickLine(o, 31, 33 + bob + revLift, 57, 33 + bob + revLift, 2, '#334155');
    drawThickLine(o, 33, 33 + bob + revLift, 31, 28 + bob + revLift, 1, '#475569');
    drawThickLine(o, 55, 33 + bob + revLift, 57, 28 + bob + revLift, 1, '#475569');
    o.oval(31, 27 + bob + revLift, 2.0, 1.6, '#E2E8F0', '#FFFFFF', '#64748B');
    o.oval(57, 27 + bob + revLift, 2.0, 1.6, '#E2E8F0', '#FFFFFF', '#64748B');
    // Headlight
    if (spec.isPatrol) {
      o.oval(41, 41 + bob + revLift, 2.4, 2.0, '#A5F3FC', '#FFFFFF', '#0891B2');
      o.oval(47, 41 + bob + revLift, 2.4, 2.0, '#A5F3FC', '#FFFFFF', '#0891B2');
    } else {
      o.oval(44, 34 + bob + revLift, 3.2, 2.6, '#FEF08A', '#FFFFFF', '#D97706');
      o.rect(40, 42 + bob + revLift, 8, 3, shadeHex(pri, 0.8));
    }
    o.oval(44, 51 + bob, 4.4, 2.4, pri, priHi, priSh);
    drawWheel(o, 44, 57 + revLift * 0.5, 4.0, 5.8, isMove ? idx : 0, acc);
    return { dx: 0, dy: 2 + bob, riderScale: 0.92 };
  }

  if (dir5 === 'up') {
    // N (Rear): Prominent rear insulated delivery trunk + red brake lamp + license plate in foreground overlay!
    fillPoly(u, [[39, 25 + bob], [49, 25 + bob], [50, 33 + bob], [38, 33 + bob]], '#94A3B8', '#E2E8F0', '#475569', false);
    drawThickLine(u, 31, 33 + bob, 57, 33 + bob, 2, '#334155');
    o.oval(31, 27 + bob, 2.0, 1.6, '#475569', '#94A3B8', '#1E293B');
    o.oval(57, 27 + bob, 2.0, 1.6, '#475569', '#94A3B8', '#1E293B');
    u.bevelBox(37, 37 + bob, 14, 12, '#1E293B', '#334155', '#090D16');
    drawWheel(o, 44, 56, 4.2, 6.0, isMove ? idx : 0);
    // Foreground rear trunk & taillight
    o.bevelBox(34, 33 + bob, 20, 14, pri, priHi, priSh);
    o.rect(35, 38 + bob, 18, 2, shadeHex(pri, 0.72));
    if (spec.isPatrol) {
      o.rect(35, 31 + bob, 6, 2, strobeRed);
      o.rect(47, 31 + bob, 6, 2, strobeBlue);
      o.rect(38, 41 + bob, 12, 3, '#0F172A');
    }
    o.rect(39, 48 + bob, 10, 3, '#EF4444');
    o.rect(41, 49 + bob, 6, 1, '#FCA5A5');
    o.rect(41, 52 + bob, 6, 3, '#F8FAFC');
    return { dx: 0, dy: 0 + bob, riderScale: 0.92 };
  }

  if (dir5 === 'down_side') {
    // SE (3/4 Front-Right): Rear wheel higher-left (29, 51), Front wheel lower-right (57, 58)!
    drawWheel(u, 29, 51, 5.4, 5.8, isMove ? idx : 0);
    // Rear delivery box upper-left behind saddle
    u.bevelBox(19, 28 + bob, 14, 12, pri, priHi, priSh);
    u.rect(19, 33 + bob, 14, 2, priSh);
    if (spec.isPatrol) {
      u.rect(20, 26 + bob, 5, 2, strobeBlue);
      u.rect(27, 26 + bob, 5, 2, strobeRed);
    }
    // Side body panel + step-through floorboard sloping down-right
    fillPoly(u, [[24, 42 + bob], [39, 43 + bob], [48, 53 + bob], [32, 51 + bob]], pri, priHi, priSh);
    drawThickLine(u, 37, 51 + bob, 50, 54 + bob, 3, '#1E293B');
    // Cushioned 3/4 saddle
    u.bevelBox(29, 39 + bob, 13, 5, '#1E293B', '#475569', '#090D16');

    // Front 3/4 fairing, twin/round headlight, windshield & front wheel
    drawWheel(u, 57, 57 + revLift, 5.2, 5.8, isMove ? idx : 0, acc);
    fillPoly(u, [[47, 53 + bob], [51, 35 + bob + revLift], [62, 37 + bob + revLift], [59, 53 + bob]], pri, priHi, priSh);
    u.oval(58, 51 + bob + revLift, 5.0, 2.5, pri, priHi, priSh);
    fillPoly(o, [[50, 26 + bob + revLift], [59, 27 + bob + revLift], [60, 35 + bob + revLift], [50, 34 + bob + revLift]], '#BAE6FD', '#FFFFFF', '#38BDF8', false);
    if (spec.isPatrol) {
      o.oval(55, 42 + bob + revLift, 2.2, 1.8, '#A5F3FC', '#FFFFFF', '#0891B2');
      o.oval(60, 41 + bob + revLift, 2.0, 1.8, '#A5F3FC', '#FFFFFF', '#0891B2');
    } else {
      o.oval(56, 35 + bob + revLift, 2.8, 2.4, '#FEF08A', '#FFFFFF', '#D97706');
    }
    // Near & far handlebars + mirrors
    drawThickLine(o, 46, 33 + bob + revLift, 62, 32 + bob + revLift, 2, '#334155');
    o.oval(46, 27 + bob + revLift, 1.8, 1.5, '#E2E8F0', '#FFFFFF', '#64748B');
    u.oval(62, 26 + bob + revLift, 1.8, 1.5, '#CBD5E1', '#FFFFFF', '#64748B');
    return { dx: -4, dy: -6 + bob, riderScale: 0.92 };
  }

  if (dir5 === 'up_side') {
    // NE (3/4 Back-Right): Rear wheel lower-left (30, 57), Front wheel higher-right (57, 49)!
    // Front wheel, windshield & handlebars recede upper-right in underlay
    drawWheel(u, 57, 49 + revLift, 5.0, 5.4, isMove ? idx : 0, acc);
    fillPoly(u, [[48, 49 + bob], [51, 32 + bob + revLift], [59, 33 + bob + revLift], [56, 48 + bob]], priSh, pri, '#090D16');
    fillPoly(u, [[49, 23 + bob], [57, 24 + bob], [58, 32 + bob], [49, 31 + bob]], '#94A3B8', '#E2E8F0', '#475569', false);
    drawThickLine(u, 44, 30 + bob, 60, 29 + bob, 2, '#334155');
    u.oval(44, 24 + bob, 1.8, 1.5, '#64748B', '#CBD5E1', '#1E293B');
    u.oval(60, 24 + bob, 1.8, 1.5, '#64748B', '#CBD5E1', '#1E293B');

    // Floorboard, seat & rear wheel
    drawThickLine(u, 37, 52 + bob, 50, 48 + bob, 3, '#1E293B');
    u.bevelBox(31, 41 + bob, 13, 5, '#1E293B', '#475569', '#090D16');
    fillPoly(u, [[24, 46 + bob], [39, 45 + bob], [45, 51 + bob], [28, 54 + bob]], pri, priHi, priSh);
    drawWheel(u, 30, 57, 5.4, 5.8, isMove ? idx : 0);

    // Foreground OVERLAY: Prominent 3/4 rear insulated delivery trunk & red taillight occluding rider's lower back!
    o.bevelBox(19, 33 + bob, 16, 13, pri, priHi, priSh);
    o.rect(19, 38 + bob, 16, 2, priSh);
    o.rect(22, 47 + bob, 8, 2, '#EF4444');
    if (spec.isPatrol) {
      o.rect(20, 31 + bob, 6, 2, strobeRed);
      o.rect(28, 31 + bob, 6, 2, strobeBlue);
    }
    return { dx: 1, dy: -6 + bob, riderScale: 0.92 };
  }

  // E (Side Profile): Both wheels level on y = 55!
  drawWheel(u, 27, 55, 5.8, 5.8, isMove ? idx : 0);
  drawWheel(u, 60, 55 + revLift, 5.6, 5.6, isMove ? idx : 0, acc);
  fillPoly(u, [[23, 46 + bob], [38, 45 + bob], [47, 53 + bob], [28, 54 + bob]], pri, priHi, priSh);
  drawThickLine(u, 38, 53 + bob, 53, 53 + bob, 3, '#1E293B');
  u.bevelBox(30, 40 + bob, 13, 5, '#1E293B', '#475569', '#090D16');
  // Rear delivery trunk
  u.bevelBox(17, 29 + bob, 13, 12, pri, priHi, priSh);
  u.rect(17, 34 + bob, 13, 2, priSh);
  u.rect(16, 42 + bob, 2, 3, '#EF4444');
  if (spec.isPatrol) {
    u.rect(19, 27 + bob, 4, 2, strobeRed);
    u.rect(24, 27 + bob, 4, 2, strobeBlue);
  }
  // Front leg shield, fender, windshield & headlight
  fillPoly(u, [[50, 53 + bob], [55, 33 + bob + revLift], [61, 35 + bob + revLift], [57, 53 + bob]], pri, priHi, priSh);
  u.oval(60, 50 + bob + revLift, 5.2, 2.2, pri, priHi, priSh);
  fillPoly(u, [[54, 24 + bob + revLift], [58, 25 + bob + revLift], [59, 33 + bob + revLift], [55, 33 + bob + revLift]], '#BAE6FD', '#FFFFFF', '#38BDF8', false);
  u.oval(61, 36 + bob + revLift, 2.4, 2.6, spec.isPatrol ? '#A5F3FC' : '#FEF08A', '#FFFFFF', '#D97706');
  if (isRun || isFidget) {
    drawThickLine(u, 9, 53, 17, 53, 2, acc);
    drawThickLine(u, 6, 55, 14, 55, 1, '#FEF08A');
  }
  // Near handlebar & mirror in foreground overlay
  drawThickLine(o, 51, 33 + bob + revLift, 56, 34 + bob + revLift, 2, '#334155');
  o.oval(53, 26 + bob + revLift, 1.8, 1.6, '#E2E8F0', '#FFFFFF', '#64748B');
  return { dx: -5, dy: -6 + bob, riderScale: 0.92 };
}

// ==================== 2. 烈焰重机摩托 (Sheet 2 Row 03) ====================

export function paintChopper(u, o, spec, dir5, frame) {
  const { isFidget, isRun, isMove, idx, bob } = parseFrameState(frame);
  const pri = spec.primary;
  const priHi = shadeHex(pri, 1.25);
  const priSh = shadeHex(pri, 0.65);
  const wheelie = isFidget ? -3 : 0;

  if (dir5 === 'down') {
    drawWheel(u, 44, 56, 5.2, 6.6, isMove ? idx : 0);
    u.bevelBox(36, 38 + bob, 16, 12, '#18181B', '#3F3F46', '#090D16');
    // Wide high ape-hanger chrome bars + twin long forks + round headlight + red tank
    drawThickLine(o, 28, 25 + bob + wheelie, 37, 34 + bob + wheelie, 2, '#E2E8F0');
    drawThickLine(o, 60, 25 + bob + wheelie, 51, 34 + bob + wheelie, 2, '#E2E8F0');
    o.oval(28, 23 + bob + wheelie, 1.8, 1.5, '#CBD5E1', '#FFFFFF', '#475569');
    o.oval(60, 23 + bob + wheelie, 1.8, 1.5, '#CBD5E1', '#FFFFFF', '#475569');
    drawThickLine(o, 39, 34 + bob + wheelie, 40, 56, 2, '#CBD5E1');
    drawThickLine(o, 49, 34 + bob + wheelie, 48, 56, 2, '#CBD5E1');
    o.oval(44, 41 + bob + wheelie, 6.2, 4.0, pri, priHi, priSh);
    o.oval(44, 35 + bob + wheelie, 3.8, 3.4, '#FEF08A', '#FFFFFF', '#F97316');
    drawWheel(o, 44, 57 + wheelie * 0.5, 4.4, 6.4, isMove ? idx : 0, '#CBD5E1');
    return { dx: 0, dy: 2 + bob, riderScale: 0.94 };
  }

  if (dir5 === 'up') {
    // V-shaped chrome ape-hanger risers + mirrors connecting cleanly down to triple-tree & fuel tank
    drawThickLine(u, 29, 25 + bob, 39, 37 + bob, 2, '#E2E8F0');
    drawThickLine(u, 59, 25 + bob, 49, 37 + bob, 2, '#E2E8F0');
    drawThickLine(u, 38, 36 + bob, 50, 36 + bob, 2, '#94A3B8');
    u.oval(28, 23 + bob, 1.8, 1.5, '#64748B', '#CBD5E1', '#1E293B');
    u.oval(60, 23 + bob, 1.8, 1.5, '#64748B', '#CBD5E1', '#1E293B');
    u.oval(44, 39 + bob, 6.8, 4.6, pri, priHi, priSh);
    // Fat rear cruiser fender, chrome sissy-bar backrest, twin exhaust mufflers & brake light in foreground
    drawWheel(o, 44, 56, 5.6, 6.8, isMove ? idx : 0, '#94A3B8');
    o.oval(44, 47 + bob, 6.4, 4.8, pri, priHi, priSh);
    o.bevelBox(38, 37 + bob, 12, 9, '#18181B', '#3F3F46', '#090D16');
    drawThickLine(o, 40, 31 + bob, 40, 39 + bob, 2, '#CBD5E1');
    drawThickLine(o, 48, 31 + bob, 48, 39 + bob, 2, '#CBD5E1');
    o.bevelBox(40, 31 + bob, 8, 4, '#27272A', '#52525B', '#090D16');
    o.rect(41, 47 + bob, 6, 3, '#EF4444');
    o.oval(35, 55, 2.2, 2.2, '#CBD5E1', '#FFFFFF', '#475569');
    o.oval(53, 55, 2.2, 2.2, '#CBD5E1', '#FFFFFF', '#475569');
    if (isRun || isFidget) {
      o.oval(35, 58, 2.4, 2.4, '#F97316', '#FEF08A', '#DC2626');
      o.oval(53, 58, 2.4, 2.4, '#F97316', '#FEF08A', '#DC2626');
    }
    return { dx: 0, dy: 1 + bob, riderScale: 0.94 };
  }

  if (dir5 === 'down_side') {
    // SE (3/4 Front-Right): Rear wheel (26, 50), Front wheel (61, 58) along raked cruiser diagonal!
    drawWheel(u, 26, 50, 6.2, 6.6, isMove ? idx : 0, '#94A3B8');
    u.oval(26, 45 + bob, 6.8, 3.6, pri, priHi, priSh);
    u.bevelBox(29, 41 + bob, 11, 5, '#18181B', '#3F3F46', '#090D16');
    // V-twin chrome engine + twin exhaust pipes sloping up-left
    u.bevelBox(37, 43 + bob, 11, 9, '#475569', '#E2E8F0', '#0F172A');
    drawThickLine(u, 19, 51 + bob, 45, 52 + bob, 2, '#E2E8F0');
    drawThickLine(u, 20, 53 + bob, 43, 54 + bob, 2, '#94A3B8');
    // Teardrop flame tank + twin raked chrome front forks + front wheel
    fillPoly(u, [[39, 37 + bob], [51, 35 + bob + wheelie], [53, 42 + bob], [39, 43 + bob]], pri, priHi, priSh);
    drawThickLine(u, 42, 38 + bob, 49, 38 + bob, 1, '#FACC15');
    drawWheel(u, 61, 57 + wheelie, 5.8, 6.4, isMove ? idx : 0, '#E2E8F0');
    drawThickLine(u, 52, 33 + bob + wheelie, 63, 56 + wheelie, 2, '#CBD5E1');
    drawThickLine(o, 49, 35 + bob + wheelie, 59, 57 + wheelie, 2, '#FFFFFF');
    o.oval(55, 36 + bob + wheelie, 2.8, 2.6, '#FEF08A', '#FFFFFF', '#F97316');
    // Wide high ape-hanger handlebars
    drawThickLine(o, 45, 25 + bob + wheelie, 50, 34 + bob + wheelie, 2, '#E2E8F0');
    drawThickLine(u, 55, 23 + bob + wheelie, 53, 33 + bob + wheelie, 2, '#CBD5E1');
    return { dx: -8, dy: -5 + bob, riderScale: 0.94 };
  }

  if (dir5 === 'up_side') {
    // NE (3/4 Back-Right): Rear fat tire/fender & twin chrome pipes in foreground left (27, 57) -> front wheel upper-right (60, 48)!
    drawWheel(u, 60, 48 + wheelie, 5.4, 5.8, isMove ? idx : 0, '#CBD5E1');
    drawThickLine(u, 50, 30 + bob + wheelie, 60, 48 + wheelie, 2, '#CBD5E1');
    drawThickLine(u, 44, 24 + bob, 57, 22 + bob, 2, '#E2E8F0');
    fillPoly(u, [[39, 37 + bob], [50, 33 + bob], [51, 40 + bob], [39, 43 + bob]], pri, priHi, priSh);
    u.bevelBox(36, 41 + bob, 11, 8, '#334155', '#CBD5E1', '#0F172A');
    u.bevelBox(29, 42 + bob, 11, 5, '#18181B', '#3F3F46', '#090D16');

    drawWheel(u, 27, 56, 6.4, 6.8, isMove ? idx : 0, '#94A3B8');
    o.oval(26, 50 + bob, 7.2, 4.2, pri, priHi, priSh);
    o.rect(20, 50 + bob, 4, 2, '#EF4444');
    drawThickLine(o, 19, 55 + bob, 44, 49 + bob, 2, '#E2E8F0');
    drawThickLine(o, 21, 57 + bob, 43, 51 + bob, 2, '#94A3B8');
    if (isRun || isFidget) {
      fillPoly(o, [[10, 56], [19, 54], [19, 59], [12, 59]], '#F97316', '#FEF08A', '#DC2626');
    }
    return { dx: -5, dy: -4 + bob, riderScale: 0.94 };
  }

  // E (Side Profile): Long low-slung American cruiser
  drawWheel(u, 24, 54, 6.6, 6.6, isMove ? idx : 0, '#CBD5E1');
  drawWheel(u, 64, 54 + wheelie, 6.2, 6.2, isMove ? idx : 0, '#E2E8F0');
  u.oval(24, 48 + bob, 7.4, 3.6, pri, priHi, priSh);
  drawThickLine(u, 24, 35 + bob, 27, 46 + bob, 2, '#CBD5E1');
  u.bevelBox(28, 44 + bob, 11, 4, '#18181B', '#3F3F46', '#090D16');
  // Chrome V-twin cylinders + twin long exhaust pipes
  u.bevelBox(38, 44 + bob, 12, 9, '#334155', '#E2E8F0', '#0F172A');
  u.rect(40, 46 + bob, 3, 4, '#FFFFFF');
  u.rect(45, 46 + bob, 3, 4, '#FFFFFF');
  drawThickLine(u, 16, 53 + bob, 48, 52 + bob, 2, '#E2E8F0');
  drawThickLine(u, 17, 55 + bob, 46, 54 + bob, 2, '#94A3B8');
  if (isRun || isFidget) {
    fillPoly(u, [[5, 52], [16, 51], [16, 56], [7, 55]], '#F97316', '#FEF08A', '#DC2626');
    u.rect(11, 52, 5, 2, '#FFFFFF');
  }
  // Flame fuel tank & raked front forks
  fillPoly(u, [[39, 39 + bob], [52, 35 + bob + wheelie * 0.6], [53, 43 + bob], [39, 44 + bob]], pri, priHi, priSh);
  drawThickLine(u, 42, 39 + bob, 50, 38 + bob, 2, '#FACC15');
  drawThickLine(u, 52, 32 + bob + wheelie, 64, 54 + wheelie, 2, '#E2E8F0');
  u.oval(56, 35 + bob + wheelie, 2.6, 2.6, '#FEF08A', '#FFFFFF', '#F97316');
  // Foreground ape-hanger bar
  drawThickLine(o, 48, 26 + bob + wheelie, 52, 35 + bob + wheelie, 2, '#E2E8F0');
  o.rect(46, 25 + bob + wheelie, 3, 2, '#18181B');
  return { dx: -9, dy: -4 + bob, riderScale: 0.94 };
}

// ==================== 3. 青云御风巨剑 (Sheet 2 Row 04 — True 8-Angle Compass Greatsword!) ====================

export function paintFlyingSword(u, o, spec, dir5, frame) {
  const { isFidget, isRun, idx } = parseFrameState(frame);
  const hover = (idx === 1 || idx === 2) ? -1 : 0;
  const bladeBase = spec.primary;
  const bladeHi = isFidget ? '#FFFFFF' : spec.accent;
  const bladeSh = spec.secondary;
  const gold = spec.trim;
  const goldHi = '#FEF08A';
  const goldSh = '#92400E';

  // Helper to paint arbitrary angled runic lotus greatsword from pommel (px,py) to tip (tx,ty)!
  const drawAngledGreatsword = (px, py, tx, ty) => {
    const dx = tx - px;
    const dy = ty - py;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;

    const guardX = px + ux * 12;
    const guardY = py + uy * 12;
    const shoulderX = px + ux * 16;
    const shoulderY = py + uy * 16;
    const taperX = tx - ux * 8;
    const taperY = ty - uy * 8;

    // Crimson silk pommel tassels fluttering behind hilt!
    const sway = (idx % 2 === 0) ? 1.5 : -1.0;
    drawThickLine(u, px, py, px - ux * 6 + nx * (4 + sway), py - uy * 6 + ny * (4 + sway), 1, '#E11D48');
    drawThickLine(u, px, py, px - ux * 5 - nx * (3 - sway), py - uy * 5 - ny * (3 - sway), 1, '#BE123C');

    // Broad glowing jade-cyan runic blade polygon
    const hw = 4.6;
    fillPoly(
      u,
      [
        [shoulderX + nx * hw, shoulderY + ny * hw],
        [taperX + nx * (hw * 0.78), taperY + ny * (hw * 0.78)],
        [tx, ty],
        [taperX - nx * (hw * 0.78), taperY - ny * (hw * 0.78)],
        [shoulderX - nx * hw, shoulderY - ny * hw],
      ],
      bladeBase,
      bladeHi,
      bladeSh,
      false
    );
    // Glowing white-cyan fuller spine + golden runic glyphs along blade
    drawThickLine(u, shoulderX + ux * 2, shoulderY + uy * 2, tx - ux * 3, ty - uy * 3, 2, '#CCFBF1');
    drawThickLine(u, shoulderX + ux * 3, shoulderY + uy * 3, tx - ux * 5, ty - uy * 5, 1, '#FFFFFF');
    for (let s = 21; s <= len - 11; s += 6) {
      u.set(Math.round(px + ux * s + nx * 1.4), Math.round(py + uy * s + ny * 1.4), goldHi);
    }

    // Hilt grip & pommel jewel
    drawThickLine(u, px + ux * 2, py + uy * 2, guardX, guardY, 3, '#7F1D1D');
    u.oval(px, py, 2.4, 2.4, gold, goldHi, goldSh);

    // Ornate golden lotus petal crossguard!
    fillPoly(
      u,
      [
        [guardX - ux * 2, guardY - uy * 2],
        [guardX + nx * 7.5 - ux * 1, guardY + ny * 7.5 - uy * 1],
        [shoulderX + nx * 4.2, shoulderY + ny * 4.2],
        [shoulderX + ux * 2, shoulderY + uy * 2],
        [shoulderX - nx * 4.2, shoulderY - ny * 4.2],
        [guardX - nx * 7.5 - ux * 1, guardY - ny * 7.5 - uy * 1],
      ],
      gold,
      goldHi,
      goldSh,
      false
    );
    u.oval(guardX + ux * 2, guardY + uy * 2, 2.0, 2.0, '#2DD4BF', '#FFFFFF', '#0F766E');

    if (isRun || isFidget) {
      o.set(Math.round(tx + ux * 2), Math.round(ty + uy * 2), '#FFFFFF');
      drawThickLine(o, shoulderX + nx * 8, shoulderY + ny * 8, taperX + nx * 8, taperY + ny * 8, 1, '#A5F3FC');
    }
  };

  if (dir5 === 'down') {
    // S: Vertical sword pointing straight down toward camera (Sheet 2 Row 04 Col S)
    drawAngledGreatsword(44, 25 + hover, 44, 62 + hover);
    return { dx: 0, dy: -11 + hover, riderScale: 0.95 };
  }
  if (dir5 === 'up') {
    // N: Vertical sword pointing straight up away from camera (Sheet 2 Row 04 Col N)
    drawAngledGreatsword(44, 60 + hover, 44, 23 + hover);
    return { dx: 0, dy: -11 + hover, riderScale: 0.95 };
  }
  if (dir5 === 'down_side') {
    // SE: True +35° isometric diagonal greatsword pointing down-right (Sheet 2 Row 04 Col SE)!
    drawAngledGreatsword(22, 36 + hover, 67, 60 + hover);
    return { dx: 1, dy: -10 + hover, riderScale: 0.95 };
  }
  if (dir5 === 'up_side') {
    // NE: True -35° isometric diagonal greatsword pointing up-right (Sheet 2 Row 04 Col NE)!
    drawAngledGreatsword(22, 58 + hover, 67, 34 + hover);
    return { dx: 1, dy: -11 + hover, riderScale: 0.95 };
  }
  // E: Horizontal broad greatsword pointing right (Sheet 2 Row 04 Col E)!
  drawAngledGreatsword(16, 51 + hover, 73, 51 + hover);
  return { dx: 2, dy: -10 + hover, riderScale: 0.95 };
}

// ==================== 4. 玉麒麟 / 九尾天狐 / 银鬃白狮 (Sheet 1 Rows 01, 03, 06) ====================

export function paintQuadrupedMythBeast(u, o, spec, dir5, frame) {
  const { isFidget, isRun, isMove, idx, bob, blink } = parseFrameState(frame);
  const isLion = spec.family === 'lion';
  const isFox = spec.family === 'fox';
  const isQilin = !isLion && !isFox;

  const pri = spec.primary;
  const priHi = shadeHex(pri, 1.22);
  const priSh = shadeHex(pri, 0.72);
  const sec = spec.secondary;
  const acc = spec.accent;
  const trim = spec.trim;
  const cloudCol = isQilin ? '#BAE6FD' : null;
  const hoofCol = isQilin ? '#FACC15' : (isFox ? '#A5F3FC' : '#E2E8F0');

  // 4-phase discrete quadruped gait offsets (diagonal pairs alternate cleanly!)
  const gaitA = !isMove ? 0 : (isRun ? [6, 2, -5, -1][idx] : [4, 1, -4, -1][idx]);
  const gaitB = !isMove ? 0 : (isRun ? [-5, -1, 6, 2][idx] : [-4, -1, 4, 1][idx]);
  const liftA = !isMove ? 0 : (idx === 1 ? -3 : 0);
  const liftB = !isMove ? 0 : (idx === 3 ? -3 : 0);
  const rearUp = isFidget ? -3 : 0;

  // Helper to paint a diamond-faceted white-to-cyan spirit fox tail from base (bx,by) to tip (tx,ty)
  const drawSpiritFoxTail = (layer, bx, by, tx, ty, w = 4.2, shaded = false) => {
    const dx = tx - bx;
    const dy = ty - by;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = bx + dx * 0.56;
    const my = by + dy * 0.56;
    const furCol = shaded ? '#CBD5E1' : '#F8FAFC';
    const tipCol = shaded ? '#0D9488' : '#2DD4BF';
    fillPoly(layer, [[bx, by], [mx + nx * w, my + ny * w], [tx, ty], [mx - nx * w, my - ny * w]], furCol, '#FFFFFF', '#94A3B8', false);
    fillPoly(layer, [[mx + nx * (w * 0.72), my + ny * (w * 0.72)], [tx, ty], [mx - nx * (w * 0.72), my - ny * (w * 0.72)], [bx + dx * 0.76, by + dy * 0.76]], tipCol, '#A5F3FC', '#0F766E', false);
  };

  if (dir5 === 'down') {
    // S (Front — Sheet 1 Col 1):
    if (isFox) {
      // Symmetrical 9-Tail Spirit Fan framing the pearl-white fox from behind!
      const fanAngles = [-2.55, -2.25, -1.95, -1.72, -1.57, -1.42, -1.19, -0.89, -0.59];
      fanAngles.forEach((ang, tIdx) => {
        const rad = (tIdx % 2 === 0 ? 22 : 19) + (isFidget ? 3 : 0);
        drawSpiritFoxTail(u, 44, 43 + bob, 44 + Math.cos(ang) * rad, 42 + bob + Math.sin(ang) * rad * 0.85, 3.4, tIdx % 2 === 1);
      });
    }
    // Fore & hind legs
    drawSculptedBeastLeg(u, 37, 45 + bob, 37, 60 + liftB, { baseCol: pri, hiCol: priHi, shadeCol: priSh, hoofCol, cloudCol, thick: isFox ? 2.1 : 2.8 });
    drawSculptedBeastLeg(u, 51, 45 + bob, 51, 60 + liftA, { baseCol: pri, hiCol: priHi, shadeCol: priSh, hoofCol, cloudCol, thick: isFox ? 2.1 : 2.8 });
    // Broad sculpted chest
    u.oval(44, 43 + bob, isFox ? 7.6 : 9.6, 8.2, pri, priHi, priSh);
    if (isQilin) {
      // Golden chest plate & shoulder flame fins
      u.oval(44, 45 + bob, 6.2, 5.4, '#F59E0B', '#FEF08A', '#92400E');
      fillPoly(u, [[33, 42 + bob], [29, 34 + bob], [36, 38 + bob]], trim, '#FEF08A', '#B45309');
      fillPoly(u, [[55, 42 + bob], [59, 34 + bob], [52, 38 + bob]], trim, '#FEF08A', '#B45309');
    }
    if (spec.hasSaddle) {
      u.bevelBox(36, 35 + bob, 16, 5, isLion ? '#78350F' : '#991B1B', trim, '#450A0A');
    }
    // Foreground Head, Mane & Antlers/Ears
    const hy = 30 + bob + rearUp;
    if (isLion) {
      o.oval(44, hy + 3, 10.6, 9.8, '#E2E8F0', '#FFFFFF', '#94A3B8');
      o.oval(44, hy + 1, 8.4, 7.6, '#F8FAFC', '#FFFFFF', '#CBD5E1');
    }
    o.oval(44, hy, isFox ? 5.8 : 6.6, 6.0, pri, priHi, priSh);
    if (!blink) {
      o.set(41, hy, isLion ? '#38BDF8' : (isFox ? '#0EA5E9' : '#FEF08A'));
      o.set(47, hy, isLion ? '#38BDF8' : (isFox ? '#0EA5E9' : '#FEF08A'));
    }
    if (isFox) {
      fillPoly(o, [[38, hy - 3], [39, hy - 12], [43, hy - 5]], pri, '#FFFFFF', '#94A3B8');
      fillPoly(o, [[50, hy - 3], [49, hy - 12], [45, hy - 5]], pri, '#FFFFFF', '#94A3B8');
      o.set(44, hy + 3, '#090D16');
    } else if (isQilin) {
      o.rect(42, hy + 2, 5, 3, '#F59E0B');
      drawThickLine(o, 40, hy - 4, 36, hy - 14, 2, trim);
      drawThickLine(o, 38, hy - 10, 34, hy - 12, 1, '#FEF08A');
      drawThickLine(o, 48, hy - 4, 52, hy - 14, 2, trim);
      drawThickLine(o, 50, hy - 10, 54, hy - 12, 1, '#FEF08A');
      drawThickLine(o, 39, hy + 3, 33, hy + 1, 1, trim);
      drawThickLine(o, 49, hy + 3, 55, hy + 1, 1, trim);
    } else {
      o.oval(37, hy - 5, 2.4, 2.4, pri, '#FFFFFF', sec);
      o.oval(51, hy - 5, 2.4, 2.4, pri, '#FFFFFF', sec);
      o.rect(42, hy + 2, 5, 3, '#CBD5E1');
      o.set(44, hy + 2, '#0F172A');
    }
    return { dx: 0, dy: -9 + bob, riderScale: 0.94 };
  }

  if (dir5 === 'up') {
    // N (Rear — Sheet 1 Col 5): Full rear occlusion with natural fur/mane shading!
    u.oval(44, 29 + bob + rearUp, isLion ? 9.6 : 6.2, isLion ? 8.8 : 5.8, isLion ? '#CBD5E1' : priSh, isLion ? '#F8FAFC' : pri, isLion ? '#64748B' : shadeHex(priSh, 0.72));
    if (isQilin) {
      drawThickLine(u, 40, 24 + bob, 37, 15 + bob, 2, trim);
      drawThickLine(u, 48, 24 + bob, 51, 15 + bob, 2, trim);
      fillPoly(u, [[41, 35 + bob], [44, 22 + bob], [47, 35 + bob]], trim, '#FEF08A', '#B45309');
    } else if (isLion) {
      u.oval(37, 23 + bob + rearUp, 2.2, 2.2, '#CBD5E1', '#FFFFFF', '#64748B');
      u.oval(51, 23 + bob + rearUp, 2.2, 2.2, '#CBD5E1', '#FFFFFF', '#64748B');
    } else if (isFox) {
      fillPoly(u, [[38, 25 + bob], [39, 17 + bob], [42, 24 + bob]], '#CBD5E1', '#FFFFFF', '#64748B');
      fillPoly(u, [[50, 25 + bob], [49, 17 + bob], [46, 24 + bob]], '#CBD5E1', '#FFFFFF', '#64748B');
    }
    drawSculptedBeastLeg(u, 38, 45 + bob, 38, 60 + liftA, { baseCol: pri, hiCol: priHi, shadeCol: priSh, hoofCol, cloudCol, isHind: true, thick: isFox ? 2.1 : 2.8 });
    drawSculptedBeastLeg(u, 50, 45 + bob, 50, 60 + liftB, { baseCol: pri, hiCol: priHi, shadeCol: priSh, hoofCol, cloudCol, isHind: true, thick: isFox ? 2.1 : 2.8 });
    u.oval(44, 43 + bob, isFox ? 7.6 : 9.4, 8.2, pri, priHi, priSh);
    if (spec.hasSaddle) {
      u.bevelBox(36, 35 + bob, 16, 6, isLion ? '#78350F' : '#991B1B', trim, '#450A0A');
    }
    if (isFox) {
      // Iconic Full Rear 9-Tail Peacock Fan filling foreground (Sheet 1 Row 03 Col N)!
      const fanAngles = [-2.65, -2.35, -2.05, -1.78, -1.57, -1.36, -1.09, -0.79, -0.49];
      fanAngles.forEach((ang, tIdx) => {
        const rad = (tIdx % 2 === 0 ? 24 : 20) + (isFidget ? 3 : 0);
        drawSpiritFoxTail(o, 44, 47 + bob, 44 + Math.cos(ang) * rad, 46 + bob + Math.sin(ang) * rad * 0.88, 3.8, tIdx % 2 === 1);
      });
    } else if (isQilin) {
      fillPoly(o, [[41, 43 + bob], [38, 31 + bob], [44, 26 + bob], [50, 32 + bob]], '#34D399', '#A7F3D0', '#065F46');
    } else {
      drawThickLine(o, 44, 44 + bob, 44, 55 + bob, 2, '#CBD5E1');
      o.oval(44, 56 + bob, 2.8, 2.4, '#94A3B8', '#FFFFFF', '#475569');
    }
    return { dx: 0, dy: -10 + bob, riderScale: 0.94 };
  }

  // Side ('E'), 3/4 Front-Right ('SE' = down_side), and 3/4 Back-Right ('NE' = up_side)
  const isSE = dir5 === 'down_side';
  const isNE = dir5 === 'up_side';
  const rearY = (isSE ? 39 : isNE ? 44 : 42) + bob;
  const frontY = (isSE ? 44 : isNE ? 39 : 42) + bob + rearUp * 0.4;
  const rearFootY = isSE ? 57 : isNE ? 61 : 60;
  const frontFootY = (isSE ? 61 : isNE ? 56 : 60) + rearUp;
  const torsoLen = (isSE || isNE) ? (isFox ? 11.2 : 12.6) : (isFox ? 13.0 : 14.8);

  // 1. Far-side shaded legs
  drawSculptedBeastLeg(u, 32, rearY + 3, 29 + gaitB, rearFootY - 1 + liftB, {
    baseCol: pri, hiCol: priHi, shadeCol: priSh, hoofCol, isHind: true, isFar: true, thick: isFox ? 2.0 : 2.6,
  });
  drawSculptedBeastLeg(u, 53, frontY + 3, 54 + gaitA, frontFootY - 1 + liftA, {
    baseCol: pri, hiCol: priHi, shadeCol: priSh, hoofCol, isHind: false, isFar: true, thick: isFox ? 2.0 : 2.6,
  });

  // 2. Flowing Tail(s) — in NE, tails sit in foreground OVERLAY (`o`), in SE/E they sit behind torso (`u`)!
  const tailLayer = isNE ? o : u;
  if (isFox) {
    // 7–9 Multi-tier fanning white-to-cyan spirit tails (Sheet 1 Row 03)!
    const tailSpecs = isNE
      ? [[-22, -16], [-25, -10], [-26, -3], [-24, 4], [-18, -19], [-20, 9], [-13, -15]]
      : [[-21, -18], [-24, -12], [-25, -5], [-23, 2], [-19, 8], [-16, -20]];
    tailSpecs.forEach(([tdx, tdy], ti) => {
      const lift = isFidget ? -2 : 0;
      drawSpiritFoxTail(tailLayer, 31, rearY + 1, 31 + tdx, rearY + tdy + lift, 3.3, ti % 2 === 1);
    });
  } else if (isQilin) {
    fillPoly(tailLayer, [[29, rearY], [16, rearY - 10], [12, rearY - 4], [19, rearY + 4]], '#10B981', '#A7F3D0', '#065F46');
    fillPoly(tailLayer, [[17, rearY - 8], [11, rearY - 6], [15, rearY - 1]], trim, '#FEF08A', '#B45309');
  } else {
    drawCapsule(tailLayer, 29, rearY, 17, rearY + 5, 1.8, 1.3, pri, '#FFFFFF', sec);
    tailLayer.oval(16, rearY + 6, 3.0, 2.2, '#CBD5E1', '#FFFFFF', '#64748B');
  }

  // 3. Sculpted Muscular Torso, Scale/Fur Markings & Ornate Saddle
  const midY = (rearY + frontY) * 0.5;
  u.oval(43, midY, torsoLen, isFox ? 6.2 : 7.6, pri, priHi, priSh);
  u.oval(34, rearY, isFox ? 5.6 : 6.8, isFox ? 5.6 : 6.8, pri, priHi, priSh);
  u.oval(51, frontY, isFox ? 5.8 : 7.2, isFox ? 5.8 : 7.2, pri, priHi, priSh);

  if (isQilin) {
    // Qilin scale shimmer + golden chest armor + shoulder flame wing
    for (const [sx, sy] of [[36, rearY - 1], [41, midY + 1], [46, midY - 1], [38, rearY + 2]]) {
      u.set(sx, sy, acc);
    }
    if (!isNE) {
      u.oval(54, frontY + 2, 4.4, 5.2, '#F59E0B', '#FEF08A', '#92400E');
    }
    fillPoly(u, [[48, frontY + 1], [43, frontY - 6], [51, frontY - 4]], trim, '#FEF08A', '#B45309');
  }

  if (spec.hasSaddle) {
    const sadCol = isLion ? '#78350F' : '#991B1B';
    const sadHi = isLion ? '#B45309' : '#DC2626';
    fillPoly(u, [[36, midY - 8], [49, midY - 8], [50, midY + 2], [35, midY + 2]], sadCol, sadHi, '#451A03');
    drawThickLine(u, 36, midY - 8, 49, midY - 8, 2, trim);
    u.rect(42, midY + 2, 2, 4, trim); // Golden stirrup strap
  }

  // 4. Near-side articulated legs
  drawSculptedBeastLeg(u, 35, rearY + 3, 34 + gaitA, rearFootY + liftA, {
    baseCol: pri, hiCol: priHi, shadeCol: priSh, hoofCol, cloudCol, isHind: true, isFar: false, thick: isFox ? 2.2 : 2.9,
  });
  drawSculptedBeastLeg(u, 55, frontY + 3, 57 + gaitB, frontFootY + liftB, {
    baseCol: pri, hiCol: priHi, shadeCol: priSh, hoofCol, cloudCol, isHind: false, isFar: false, thick: isFox ? 2.2 : 2.9,
  });

  // 5. Neck, Mane, Head & Antlers/Ears (strictly differentiated for SE vs E vs NE!)
  const headLayer = isNE ? u : o;
  const hx = isSE ? 58 : isNE ? 57 : 61;
  const hy = (isSE ? 29 : isNE ? 26 : 27) + bob + rearUp;

  // Muscular neck
  fillPoly(headLayer, [[49, frontY - 4], [hx - 4, hy - 2], [hx + 2, hy + 5], [54, frontY + 4]], pri, priHi, priSh);

  if (isLion) {
    // Multi-tier sculpted ice-silver lion mane ruff!
    headLayer.oval(hx - 4, hy + 4, 8.8, 8.6, '#CBD5E1', '#FFFFFF', '#64748B');
    headLayer.oval(hx - 2, hy + 2, 7.4, 7.2, '#F1F5F9', '#FFFFFF', '#94A3B8');
  } else if (isQilin) {
    // Golden dorsal flame mane tufts along neck
    fillPoly(headLayer, [[48, frontY - 4], [45, hy + 1], [52, hy + 2]], trim, '#FEF08A', '#B45309');
    fillPoly(headLayer, [[51, hy - 1], [48, hy - 6], [55, hy - 2]], trim, '#FEF08A', '#B45309');
  }

  if (isNE) {
    // NE (3/4 Back-Right): Back of head & ears/antlers receding upper-right — ZERO front eye looking backward!
    headLayer.oval(hx, hy, isFox ? 4.8 : 5.6, 4.8, isLion ? '#CBD5E1' : priSh, pri, isLion ? '#94A3B8' : shadeHex(priSh, 0.75));
    headLayer.oval(hx + 4, hy + 1, 3.0, 2.4, pri, priHi, priSh); // Tip of snout peeking away
    if (isFox) {
      fillPoly(headLayer, [[hx - 3, hy - 3], [hx - 2, hy - 11], [hx + 1, hy - 4]], '#CBD5E1', '#FFFFFF', '#64748B');
      fillPoly(headLayer, [[hx + 1, hy - 3], [hx + 4, hy - 11], [hx + 4, hy - 3]], pri, '#FFFFFF', '#94A3B8');
    } else if (isQilin) {
      drawThickLine(headLayer, hx - 2, hy - 4, hx - 7, hy - 13, 2, trim);
      drawThickLine(headLayer, hx + 2, hy - 4, hx - 2, hy - 13, 2, '#FEF08A');
    } else {
      headLayer.oval(hx - 2, hy - 5, 2.2, 2.2, '#CBD5E1', '#FFFFFF', '#64748B');
      headLayer.oval(hx + 2, hy - 4, 2.0, 2.0, pri, '#FFFFFF', '#64748B');
    }
  } else {
    // SE (3/4 Front-Right) & E (Profile): Expressive sculpted muzzle, eye(s), fangs & branched antlers!
    fillPoly(headLayer, [[hx - 4, hy - 4], [hx + 5, hy - 3], [hx + 9, hy + 1], [hx + 5, hy + 5], [hx - 4, hy + 4]], pri, priHi, priSh);
    if (!blink) {
      const eyeCol = isLion ? '#38BDF8' : (isFox ? '#0EA5E9' : '#FEF08A');
      headLayer.set(hx + 2, hy - 1, '#FFFFFF');
      headLayer.set(hx + 3, hy - 1, eyeCol);
      if (isSE) {
        headLayer.set(hx + 7, hy - 1, eyeCol); // Far-side 3/4 eye!
      }
    }
    if (isFox) {
      headLayer.set(hx + 9, hy + 1, '#090D16');
      fillPoly(headLayer, [[hx - 3, hy - 4], [hx - 3, hy - 12], [hx + 1, hy - 4]], pri, '#FFFFFF', '#94A3B8');
      fillPoly(headLayer, [[hx + 1, hy - 4], [hx + 4, hy - 11], [hx + 5, hy - 3]], pri, '#FFFFFF', '#2DD4BF');
    } else if (isQilin) {
      headLayer.rect(hx + 5, hy + 1, 4, 2, '#F59E0B');
      headLayer.set(hx + 6, hy + 4, '#FFFFFF'); // Canine fang
      // Twin branched golden dragon-antlers & whiskers
      drawThickLine(headLayer, hx - 2, hy - 4, hx - 8, hy - 13, 2, trim);
      drawThickLine(headLayer, hx - 5, hy - 9, hx - 2, hy - 13, 1, '#FEF08A');
      if (isSE) {
        drawThickLine(headLayer, hx + 3, hy - 4, hx + 1, hy - 12, 2, '#FEF08A');
      }
      drawThickLine(headLayer, hx + 7, hy + 2, hx + 13, hy - 1, 1, trim);
    } else {
      // White Lion feline muzzle, dark nose & rounded ears
      headLayer.oval(hx - 2, hy - 5, 2.2, 2.2, pri, '#FFFFFF', sec);
      if (isSE) headLayer.oval(hx + 4, hy - 5, 2.0, 2.0, pri, '#FFFFFF', sec);
      headLayer.set(hx + 8, hy + 1, '#0F172A');
      headLayer.set(hx + 6, hy + 4, '#FFFFFF');
    }
    if (isFidget) {
      fillPoly(headLayer, [[hx + 9, hy + 1], [hx + 18, hy - 2], [hx + 19, hy + 3], [hx + 14, hy + 5]], acc, '#FFFFFF', trim);
    }
  }

  return { dx: -2, dy: -13 + bob + Math.round(rearUp * 0.5), riderScale: 0.94 };
}

// ==================== 5. 九霄丹顶灵鹤 (Sheet 1 Row 02) ====================

export function paintCrane(u, o, spec, dir5, frame) {
  const { isFidget, isMove, idx, bob } = parseFrameState(frame);
  const pri = spec.primary;
  const ink = spec.secondary;
  const red = spec.accent;
  const gold = spec.trim;
  const wingUp = isMove ? (idx === 0 || idx === 1) : isFidget;

  if (dir5 === 'down') {
    const span = (isMove || isFidget) ? (wingUp ? 28 : 22) : 13;
    const tipY = wingUp ? 21 + bob : 45 + bob;
    fillPoly(u, [[38, 41 + bob], [44 - span, tipY], [44 - span + 5, tipY + 7], [37, 47 + bob]], pri, '#FFFFFF', '#CBD5E1');
    fillPoly(u, [[50, 41 + bob], [44 + span, tipY], [44 + span - 5, tipY + 7], [51, 47 + bob]], pri, '#FFFFFF', '#CBD5E1');
    drawThickLine(u, 44 - span, tipY, 44 - span + 6, tipY + 6, 2, ink);
    drawThickLine(u, 44 + span, tipY, 44 + span - 6, tipY + 6, 2, ink);
    drawThickLine(u, 41, 49 + bob, 41, isMove ? 56 : 60, 1, '#94A3B8');
    drawThickLine(u, 47, 49 + bob, 47, isMove ? 55 : 60, 1, '#94A3B8');
    u.oval(44, 44 + bob, 7.6, 6.8, pri, '#FFFFFF', '#CBD5E1');
    if (spec.hasSaddle) u.bevelBox(39, 38 + bob, 10, 4, '#991B1B', gold, '#450A0A');

    const hy = (isFidget ? 20 : 23) + bob;
    drawThickLine(o, 44, 39 + bob, 44, hy + 2, 3, ink);
    drawThickLine(o, 44, 39 + bob, 44, 34 + bob, 3, pri);
    o.oval(44, hy, 3.4, 3.0, pri, '#FFFFFF', '#CBD5E1');
    o.rect(43, hy - 3, 3, 2, red);
    drawThickLine(o, 44, hy + 1, 44, hy + 7, 2, '#D97706');
    return { dx: 0, dy: -12 + bob, riderScale: 0.93 };
  }

  if (dir5 === 'up') {
    const span = (isMove || isFidget) ? (wingUp ? 27 : 21) : 12;
    const tipY = wingUp ? 21 + bob : 45 + bob;
    fillPoly(u, [[38, 41 + bob], [44 - span, tipY], [44 - span + 5, tipY + 7], [37, 47 + bob]], pri, '#FFFFFF', '#CBD5E1');
    fillPoly(u, [[50, 41 + bob], [44 + span, tipY], [44 + span - 5, tipY + 7], [51, 47 + bob]], pri, '#FFFFFF', '#CBD5E1');
    drawThickLine(u, 44, 37 + bob, 44, 22 + bob, 3, ink);
    u.oval(44, 21 + bob, 3.2, 2.8, pri, '#FFFFFF', '#94A3B8');
    u.rect(43, 18 + bob, 3, 2, red);
    drawThickLine(u, 41, 49 + bob, 41, isMove ? 56 : 60, 1, '#64748B');
    drawThickLine(u, 47, 49 + bob, 47, isMove ? 55 : 60, 1, '#64748B');
    u.oval(44, 43 + bob, 7.6, 6.8, pri, '#FFFFFF', '#CBD5E1');
    if (spec.hasSaddle) u.bevelBox(39, 37 + bob, 10, 5, '#991B1B', gold, '#450A0A');
    // Prominent layered ink-black tail bustle in foreground!
    o.oval(44, 47 + bob, 6.2, 5.4, ink, '#334155', '#090D16');
    return { dx: 0, dy: -12 + bob, riderScale: 0.93 };
  }

  const isSE = dir5 === 'down_side';
  const isNE = dir5 === 'up_side';
  const bodyY = 43 + bob;

  // Far wing
  if (wingUp) {
    fillPoly(u, [[38, bodyY - 2], [29, 20 + bob], [44, 24 + bob], [47, bodyY]], '#E2E8F0', '#FFFFFF', '#94A3B8');
    drawThickLine(u, 29, 20 + bob, 37, 22 + bob, 2, ink);
  }
  // Slender crane legs (trailed back when flying/moving, standing gracefully when idle)
  if (isMove) {
    drawThickLine(u, 37, bodyY + 5, 22, bodyY + 9, 1, '#94A3B8');
    drawThickLine(u, 39, bodyY + 6, 24, bodyY + 11, 1, '#64748B');
  } else {
    drawThickLine(u, 41, bodyY + 5, 40, 60, 1, '#64748B');
    drawThickLine(u, 45, bodyY + 5, isFidget ? 48 : 45, isFidget ? 54 : 60, 1, '#94A3B8');
  }

  // Ink-black tail bustle (foreground in NE, rear in SE/E)
  const bustleLayer = isNE ? o : u;
  fillPoly(bustleLayer, [[33, bodyY - 2], [22, bodyY + (isNE ? 3 : -3)], [21, bodyY + 7], [34, bodyY + 5]], ink, '#334155', '#090D16');

  // Plump white crane body + crimson-gold saddle blanket
  u.oval(43, bodyY, (isSE || isNE) ? 9.6 : 11.2, 6.2, pri, '#FFFFFF', '#CBD5E1');
  if (spec.hasSaddle) {
    fillPoly(u, [[37, bodyY - 6], [48, bodyY - 6], [49, bodyY + 1], [36, bodyY + 1]], '#991B1B', '#DC2626', '#450A0A');
    drawThickLine(u, 37, bodyY - 6, 48, bodyY - 6, 1, gold);
  }

  // Near wing (folded feather layers with black primaries, or flapping!)
  if (wingUp) {
    fillPoly(o, [[40, bodyY], [34, 21 + bob], [50, 25 + bob], [49, bodyY + 2]], pri, '#FFFFFF', '#CBD5E1');
    drawThickLine(o, 34, 21 + bob, 44, 23 + bob, 2, ink);
  } else if (isMove) {
    fillPoly(o, [[39, bodyY], [33, 55 + bob], [49, 53 + bob], [50, bodyY + 2]], pri, '#FFFFFF', '#CBD5E1');
    drawThickLine(o, 33, 55 + bob, 44, 54 + bob, 2, ink);
  } else {
    fillPoly(u, [[33, bodyY - 1], [47, bodyY - 1], [43, bodyY + 5], [28, bodyY + 5]], pri, '#FFFFFF', '#CBD5E1');
    fillPoly(u, [[27, bodyY + 2], [35, bodyY + 2], [32, bodyY + 6], [24, bodyY + 5]], ink, '#334155', '#090D16');
  }

  // S-curved black-and-white crane neck, red crown & golden spear beak
  const hl = isNE ? u : o;
  const hx = isNE ? 56 : 58;
  const hy = (isFidget ? 21 : 25) + bob;
  drawCapsule(hl, 50, bodyY - 2, 54, bodyY - 9, 2.2, 1.8, pri, '#FFFFFF', '#CBD5E1');
  drawCapsule(hl, 54, bodyY - 9, hx, hy + 1, 1.7, 1.5, ink, '#334155', '#090D16');
  hl.oval(hx, hy, 3.2, 2.6, pri, '#FFFFFF', '#CBD5E1');
  hl.rect(hx - 2, hy - 3, 3, 2, red);
  if (!isNE) {
    hl.set(hx + 1, hy, '#FACC15');
    drawThickLine(hl, hx + 3, hy, hx + 10, hy + (isFidget ? -2 : 1), 2, '#D97706');
  } else {
    drawThickLine(hl, hx + 2, hy, hx + 7, hy - 1, 1, '#D97706');
  }

  return { dx: -1, dy: -13 + bob, riderScale: 0.93 };
}

// ==================== 6. 青云/赤炎蛟龙 (Sheet 1 Row 04 — S-Coiled Clawed Dragon!) ====================

export function paintSkyDragon(u, o, spec, dir5, frame) {
  const { isFidget, isMove, idx, bob } = parseFrameState(frame);
  const pri = spec.primary;
  const priHi = shadeHex(pri, 1.28);
  const priSh = spec.secondary;
  const gold = spec.accent;
  const belly = spec.trim;
  const wave = ((idx % 4) / 4) * Math.PI * 2;

  if (dir5 === 'down') {
    // S (Front — Sheet 1 Row 04 Col 1): Seamlessly connected coiled S-body behind fierce horned dragon face & 2 anchored cloud claws!
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      const sx = 44 + Math.sin(t * 4.0 + wave) * 7.5;
      const sy = 24 + t * 25 + bob;
      const r = 4.8 + t * 1.3;
      u.oval(sx, sy, r, r * 0.9, pri, priHi, priSh);
      u.oval(sx, sy + 1.4, r * 0.62, r * 0.45, gold, belly, '#92400E');
    }
    // Foreclaws anchored directly to chest coil + cloud wisps
    drawCapsule(u, 41, 43 + bob, 33, 53 + bob, 2.5, 1.8, pri, priHi, priSh);
    drawCapsule(u, 47, 43 + bob, 55, 53 + bob, 2.5, 1.8, pri, priHi, priSh);
    u.oval(32, 55 + bob, 3.8, 1.9, '#E0F2FE', '#FFFFFF', '#7DD3FC');
    u.oval(56, 55 + bob, 3.8, 1.9, '#E0F2FE', '#FFFFFF', '#7DD3FC');

    const hy = 35 + bob;
    o.oval(44, hy, 7.6, 6.4, gold, belly, '#B45309');
    o.oval(44, hy, 6.0, 5.4, pri, priHi, priSh);
    o.set(41, hy - 1, '#FEF08A');
    o.set(47, hy - 1, '#FEF08A');
    o.rect(41, hy + 2, 6, 3, gold);
    drawThickLine(o, 40, hy - 4, 35, hy - 13, 2, gold);
    drawThickLine(o, 48, hy - 4, 53, hy - 13, 2, gold);
    drawThickLine(o, 38, hy + 2, 30, hy - 1, 1, gold);
    drawThickLine(o, 50, hy + 2, 58, hy - 1, 1, gold);
    return { dx: 0, dy: -16 + bob, riderScale: 0.92 };
  }

  if (dir5 === 'up') {
    // N (Rear — Sheet 1 Row 04 Col 5): Back of golden horned mane at top, dorsal golden spine fins winding seamlessly down to tail flame!
    u.oval(44, 27 + bob, 7.2, 6.0, gold, belly, '#92400E');
    drawThickLine(u, 40, 22 + bob, 36, 14 + bob, 2, gold);
    drawThickLine(u, 48, 22 + bob, 52, 14 + bob, 2, gold);
    drawCapsule(u, 40, 44 + bob, 34, 53 + bob, 2.3, 1.6, priSh, pri, '#090D16');
    drawCapsule(u, 48, 44 + bob, 54, 53 + bob, 2.3, 1.6, priSh, pri, '#090D16');
    u.oval(33, 55 + bob, 3.6, 1.8, '#E0F2FE', '#FFFFFF', '#7DD3FC');
    u.oval(55, 55 + bob, 3.6, 1.8, '#E0F2FE', '#FFFFFF', '#7DD3FC');
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const sx = 44 + Math.sin(t * 4.2 + wave) * 7;
      const sy = 29 + t * 25 + bob;
      const r = 5.4 - t * 1.6;
      o.oval(sx, sy, r, r * 0.92, pri, priHi, priSh);
      o.rect(Math.round(sx - 1), Math.round(sy - r), 2, 3, gold);
    }
    return { dx: 0, dy: -16 + bob, riderScale: 0.92 };
  }

  // S-Arch Connected Serpentine Dragon for SE, E, NE (Sheet 1 Row 04 Cols 2, 3, 4)!
  const isSE = dir5 === 'down_side';
  const isNE = dir5 === 'up_side';
  const xSpan = (isSE || isNE) ? 44 : 52;
  const xStart = (isSE || isNE) ? 20 : 16;
  const diagSlope = isSE ? 0.16 : (isNE ? -0.16 : 0);

  // Tail flame tuft
  const tailY = 40 + (isNE ? 6 : 0) + Math.round(Math.sin(wave) * 2) + bob;
  const tailLay = isNE ? o : u;
  fillPoly(tailLay, [[xStart, tailY], [xStart - 7, tailY - 9], [xStart - 3, tailY - 12], [xStart + 3, tailY - 3]], gold, belly, '#B45309');

  // 11 overlapping scaled spine segments (double S-arch, zero gaps!)
  for (let i = 0; i < 11; i++) {
    const uFrac = i / 10;
    const idxOrdered = isNE ? (10 - i) : i;
    const t = idxOrdered / 10;
    const sx = xStart + t * xSpan;
    const arch = Math.sin(t * Math.PI * 2.1 - 0.5 + (isMove ? wave * 0.35 : 0)) * 6.5;
    const sy = 41 + arch + (t - 0.5) * xSpan * diagSlope + bob;
    const r = 3.2 + Math.sin(t * Math.PI * 0.85 + 0.25) * 2.8;
    const lay = (isNE && t < 0.38) ? o : u;
    lay.oval(sx, sy + 1.4, r * 0.88, r * 0.72, gold, belly, '#92400E'); // Golden ribbed belly
    lay.oval(sx, sy, r, r * 0.88, pri, priHi, priSh);
    lay.rect(Math.round(sx - 1), Math.round(sy - r - 1), 2, 2, gold); // Golden dorsal spine fin

    if (idxOrdered === 3 || idxOrdered === 8) {
      drawCapsule(lay, sx, sy + r * 0.6, sx - 2, sy + r + 6, 1.8, 1.3, pri, priHi, priSh);
      lay.oval(sx - 1, sy + r + 7, 3.2, 1.6, '#E0F2FE', '#FFFFFF', '#7DD3FC');
      lay.set(Math.round(sx + 1), Math.round(sy + r + 6), gold);
    }
    void uFrac;
  }

  // Sculpted Dragon Head, Horns & Whiskers
  const hx = xStart + xSpan + 2;
  const hy = (isSE ? 37 : isNE ? 31 : 34) + bob;
  const hl = isNE ? u : o;
  hl.oval(hx - 3, hy, 5.8, 5.8, gold, belly, '#92400E');
  if (isNE) {
    hl.oval(hx, hy, 5.2, 4.4, priSh, pri, '#090D16');
    drawThickLine(hl, hx - 2, hy - 4, hx - 8, hy - 12, 2, gold);
    drawThickLine(hl, hx + 2, hy - 4, hx - 3, hy - 12, 2, belly);
  } else {
    fillPoly(hl, [[hx - 3, hy - 4], [hx + 6, hy - 3], [hx + 10, hy + 1], [hx + 5, hy + 5], [hx - 3, hy + 4]], pri, priHi, priSh);
    hl.set(hx + 3, hy - 1, '#FEF08A');
    hl.set(hx + 6, hy + 3, '#FFFFFF');
    drawThickLine(hl, hx - 2, hy - 4, hx - 9, hy - 13, 2, gold);
    drawThickLine(hl, hx + 2, hy - 4, hx - 3, hy - 12, 2, belly);
    drawThickLine(hl, hx + 7, hy + 1, hx + 14, hy - 3, 1, gold);
    if (isFidget) {
      hl.oval(hx + 12, hy + 3, 2.8, 2.8, '#FEF08A', '#FFFFFF', '#38BDF8');
    }
  }
  return { dx: -2, dy: -17 + bob, riderScale: 0.92 };
}

// ==================== 7. 玄武镇渊古灵龟 (Sheet 1 Row 05 — Hex Runic Carapace & Coiling Serpent!) ====================

export function paintSpiritTurtle(u, o, spec, dir5, frame) {
  const { isFidget, isMove, idx, bob } = parseFrameState(frame);
  const pri = spec.primary;
  const priHi = shadeHex(pri, 1.35);
  const sec = spec.secondary;
  const rune = (isFidget || idx === 1) ? '#A5F3FC' : spec.accent;
  const gold = spec.trim;
  const stepA = !isMove ? 0 : [2, 0, -2, 0][idx];

  if (dir5 === 'down') {
    // S (Front — Sheet 1 Row 05 Col 1): Tortoise head low center, coiling Xuanwu serpent head poised high over shell!
    drawCapsule(u, 30, 50 + bob, 28, 59, 3.2, 2.8, '#2D5A52', '#5EEAD4', sec);
    drawCapsule(u, 58, 50 + bob, 60, 59, 3.2, 2.8, '#2D5A52', '#5EEAD4', sec);
    u.oval(44, 45 + bob, 14.5, 10.2, gold, '#FEF08A', '#78350F');
    u.oval(44, 43 + bob, 13.0, 8.8, pri, priHi, sec);
    u.oval(44, 42 + bob, 3.0, 2.2, rune, '#FFFFFF', pri);
    u.oval(37, 44 + bob, 2.4, 1.8, rune, '#FFFFFF', pri);
    u.oval(51, 44 + bob, 2.4, 1.8, rune, '#FFFFFF', pri);
    // Low tortoise head
    o.oval(44, 51 + bob, 5.0, 4.2, '#2D5A52', '#5EEAD4', sec);
    o.set(42, 50 + bob, '#FEF08A');
    o.set(46, 50 + bob, '#FEF08A');
    // High overarching Xuanwu spirit serpent!
    drawCapsule(o, 44, 34 + bob, 44, 24 + bob, 2.6, 2.2, '#1F5F5B', '#99F6E4', sec);
    o.oval(44, 24 + bob, 3.8, 3.0, '#2D5A52', '#99F6E4', sec);
    o.set(42, 24 + bob, '#FEF08A');
    o.set(46, 24 + bob, '#FEF08A');
    if (isFidget) o.rect(44, 27 + bob, 1, 3, '#F43F5E');
    return { dx: 0, dy: -14 + bob, riderScale: 0.92 };
  }

  if (dir5 === 'up') {
    // N (Rear — Sheet 1 Row 05 Col 5): Hexagonal runic shell rear + rising serpent spine & stumpy tail!
    drawCapsule(u, 31, 50 + bob, 29, 59, 3.2, 2.8, '#1E3F3F', '#5EEAD4', sec);
    drawCapsule(u, 57, 50 + bob, 59, 59, 3.2, 2.8, '#1E3F3F', '#5EEAD4', sec);
    u.oval(44, 45 + bob, 14.5, 10.2, gold, '#FEF08A', '#78350F');
    u.oval(44, 43 + bob, 13.2, 9.0, pri, priHi, sec);
    u.oval(38, 43 + bob, 2.6, 2.0, rune, '#FFFFFF', pri);
    u.oval(50, 43 + bob, 2.6, 2.0, rune, '#FFFFFF', pri);
    // Serpent rising vertically up the back of the carapace!
    drawCapsule(o, 44, 52 + bob, 44, 24 + bob, 2.8, 2.2, '#1F5F5B', '#5EEAD4', sec);
    o.oval(44, 23 + bob, 3.4, 2.6, '#134E4A', '#5EEAD4', sec);
    return { dx: 0, dy: -14 + bob, riderScale: 0.92 };
  }

  // SE, E, NE Tortoise + Coiling Serpent (Sheet 1 Row 05 Cols 2, 3, 4)!
  const isSE = dir5 === 'down_side';
  const isNE = dir5 === 'up_side';
  const rearLegY = isSE ? 56 : isNE ? 59 : 58;
  const frontLegY = isSE ? 59 : isNE ? 55 : 58;

  // Far & near clawed tortoise limbs
  drawCapsule(u, 31 - stepA, 48 + bob, 29 - stepA, rearLegY, 3.4, 2.8, '#1E3F3F', '#2D5A52', '#090D16');
  drawCapsule(u, 53 + stepA, 48 + bob, 55 + stepA, frontLegY, 3.4, 2.8, '#2D5A52', '#5EEAD4', sec);
  u.set(58 + stepA, frontLegY, '#E2E8F0');
  u.set(32 - stepA, rearLegY, '#E2E8F0');

  // Multi-tiered golden-rimmed hexagonal runic carapace
  u.oval(42, 46 + bob, 15.6, 8.8, gold, '#FEF08A', '#78350F');
  u.oval(42, 43 + bob, 14.2, 8.8, pri, priHi, sec);
  // 3 Glowing cyan hexagram rune medallions on shell scutes!
  for (const [rx, ry] of [[35, 43 + bob], [42, 40 + bob], [49, 43 + bob]]) {
    u.oval(rx, ry, 2.6, 2.0, sec, rune, '#090D16');
    u.set(rx, ry, rune);
  }

  // Coiling Xuanwu Spirit Serpent rising from rear of shell & arching forward overhead!
  const serpLay = isNE ? o : u;
  drawCapsule(serpLay, 27, 45 + bob, 29, 30 + bob, 2.6, 2.3, '#1F5F5B', '#5EEAD4', sec);
  drawCapsule(serpLay, 29, 30 + bob, 41, 24 + bob, 2.3, 2.1, '#2D5A52', '#99F6E4', sec);
  drawCapsule(serpLay, 41, 24 + bob, 49, 27 + bob, 2.1, 1.9, '#2D5A52', '#99F6E4', sec);
  serpLay.oval(50, 27 + bob, 3.4, 2.4, '#2D5A52', '#99F6E4', sec);
  if (!isNE) {
    serpLay.set(51, 26 + bob, '#FEF08A');
    if (isFidget) drawThickLine(serpLay, 53, 28 + bob, 57, 28 + bob, 1, '#F43F5E');
  }

  // Ancient Tortoise Head
  const thx = isNE ? 57 : 60;
  const thy = (isSE ? 48 : isNE ? 42 : 45) + bob;
  const thLay = isNE ? u : o;
  drawCapsule(thLay, 53, 46 + bob, thx, thy, 2.8, 2.6, '#2D5A52', '#5EEAD4', sec);
  thLay.oval(thx + 1, thy, 4.2, 3.4, '#2D5A52', '#5EEAD4', sec);
  if (!isNE) {
    thLay.set(thx + 2, thy - 1, '#FEF08A');
    thLay.set(thx + 5, thy + 1, gold);
  }
  return { dx: -2, dy: -15 + bob, riderScale: 0.92 };
}

// ==================== 8. 街头像素出租车 / 轿车 (Sheet 2 Row 05 — 8-Directional Urban Car & Taxi!) ====================

export function paintUrbanCar(u, o, spec, dir5, frame) {
  const { isMove, idx } = parseFrameState(frame);
  const rumble = (isMove && (idx === 1 || idx === 3)) ? -1 : 0;
  const pri = spec.primary;
  const priHi = shadeHex(pri, 1.22);
  const priSh = shadeHex(pri, 0.70);
  const glass = '#334155';
  const glassHi = '#94A3B8';

  if (dir5 === 'down' || dir5 === 'up') {
    const isFront = dir5 === 'down';
    // Tires
    u.bevelBox(28, 52, 5, 8, '#111827', '#374151', '#090D16');
    u.bevelBox(55, 52, 5, 8, '#111827', '#374151', '#090D16');
    // Roof & cabin greenhouse
    fillPoly(u, [[33, 25 + rumble], [55, 25 + rumble], [58, 37 + rumble], [30, 37 + rumble]], pri, priHi, priSh, false);
    fillPoly(u, [[34, 28 + rumble], [54, 28 + rumble], [56, 37 + rumble], [32, 37 + rumble]], glass, glassHi, '#0F172A', false);
    drawThickLine(u, 36, 30 + rumble, 41, 35 + rumble, 2, '#BAE6FD');
    // Lower hood / trunk body & chrome bumper
    u.bevelBox(28, 37 + rumble, 32, 16, pri, priHi, priSh);
    u.bevelBox(27, 51 + rumble, 34, 4, '#CBD5E1', '#FFFFFF', '#64748B');
    if (spec.isTaxi) {
      u.bevelBox(39, 21 + rumble, 10, 4, '#FEF08A', '#FFFFFF', '#D97706');
      u.set(42, 23 + rumble, '#090D16');
      u.set(45, 23 + rumble, '#090D16');
    }
    if (isFront) {
      u.bevelBox(37, 43 + rumble, 14, 6, '#1E293B', '#64748B', '#090D16');
      u.oval(32, 45 + rumble, 2.8, 2.4, '#FEF08A', '#FFFFFF', '#F59E0B');
      u.oval(56, 45 + rumble, 2.8, 2.4, '#FEF08A', '#FFFFFF', '#F59E0B');
    } else {
      u.rect(30, 43 + rumble, 7, 4, '#EF4444');
      u.rect(51, 43 + rumble, 7, 4, '#EF4444');
      u.rect(41, 44 + rumble, 6, 4, '#F8FAFC');
    }
    return { dx: 0, dy: 0, riderScale: 0.9 };
  }

  if (dir5 === 'down_side') {
    // SE (3/4 Front-Right — Sheet 2 Row 05 Col SE): Crisp 3/4 isometric sedan with BOTH near-side wheels visible on top of sill!
    // Far front tire tip peeking under right bumper
    u.oval(67, 52, 3.6, 4.2, '#111827', '#334155', '#090D16');
    // Main 3/4 sedan lower hull + hood + front fascia
    fillPoly(u, [[16, 38 + rumble], [34, 34 + rumble], [70, 43 + rumble], [70, 53 + rumble], [53, 59 + rumble], [16, 49 + rumble]], pri, priHi, priSh);
    // Sculpted 3/4 greenhouse roof, broad windshield & twin side windows
    fillPoly(u, [[23, 36 + rumble], [31, 25 + rumble], [49, 25 + rumble], [60, 36 + rumble], [46, 41 + rumble]], priHi, '#FFFFFF', pri, false);
    fillPoly(u, [[45, 27 + rumble], [58, 35 + rumble], [47, 39 + rumble], [37, 29 + rumble]], glass, '#BAE6FD', '#0F172A', false);
    fillPoly(u, [[25, 35 + rumble], [31, 28 + rumble], [43, 30 + rumble], [44, 39 + rumble]], glass, glassHi, '#0F172A', false);
    // 3/4 Front chrome bumper, radiator grille & twin headlights
    fillPoly(u, [[53, 57 + rumble], [71, 50 + rumble], [71, 53 + rumble], [53, 60 + rumble]], '#CBD5E1', '#FFFFFF', '#64748B', false);
    fillPoly(u, [[58, 49 + rumble], [67, 46 + rumble], [67, 50 + rumble], [58, 53 + rumble]], '#1E293B', '#64748B', '#090D16', false);
    u.oval(56, 52 + rumble, 2.3, 2.0, '#FEF08A', '#FFFFFF', '#D97706');
    u.oval(69, 47 + rumble, 2.0, 1.8, '#FEF08A', '#FFFFFF', '#D97706');
    if (spec.isTaxi) {
      u.bevelBox(37, 21 + rumble, 10, 4, '#FEF08A', '#FFFFFF', '#D97706');
      for (let cx = 22; cx <= 46; cx += 4) {
        u.rect(cx, 42 + Math.round((cx - 22) * 0.30) + rumble, 2, 2, ((cx >> 2) & 1) ? '#090D16' : '#FFFFFF');
      }
    }
    // Draw both near-side wheels AFTER body hull so they sit cleanly in wheel arches!
    drawWheel(u, 24, 50, 5.2, 5.6, isMove ? idx : 0);
    drawWheel(u, 48, 57, 5.2, 5.6, isMove ? idx : 0);
    return { dx: 0, dy: 0, riderScale: 0.9 };
  }

  if (dir5 === 'up_side') {
    // NE (3/4 Back-Right — Sheet 2 Row 05 Col NE): Crisp 3/4 rear trunk, red taillights & BOTH near-side wheels visible!
    fillPoly(u, [[16, 44 + rumble], [35, 38 + rumble], [70, 41 + rumble], [70, 49 + rumble], [35, 59 + rumble], [16, 53 + rumble]], pri, priHi, priSh);
    fillPoly(u, [[26, 40 + rumble], [36, 26 + rumble], [54, 25 + rumble], [62, 36 + rumble], [41, 43 + rumble]], priHi, '#FFFFFF', pri, false);
    fillPoly(u, [[28, 39 + rumble], [36, 28 + rumble], [45, 29 + rumble], [39, 41 + rumble]], glass, glassHi, '#0F172A', false);
    fillPoly(u, [[42, 41 + rumble], [47, 29 + rumble], [59, 36 + rumble], [49, 41 + rumble]], glass, '#BAE6FD', '#0F172A', false);
    // Rear taillights, license plate & chrome bumper in foreground left
    u.rect(18, 46 + rumble, 5, 3, '#EF4444');
    u.rect(29, 50 + rumble, 5, 3, '#EF4444');
    u.rect(24, 49 + rumble, 4, 3, '#F8FAFC');
    fillPoly(u, [[15, 52 + rumble], [34, 58 + rumble], [34, 60 + rumble], [15, 54 + rumble]], '#CBD5E1', '#FFFFFF', '#64748B', false);
    if (spec.isTaxi) {
      u.bevelBox(41, 21 + rumble, 10, 4, '#FEF08A', '#FFFFFF', '#D97706');
      for (let cx = 40; cx <= 62; cx += 4) {
        u.rect(cx, 50 - Math.round((cx - 40) * 0.28) + rumble, 2, 2, ((cx >> 2) & 1) ? '#090D16' : '#FFFFFF');
      }
    }
    // Draw both near-side wheels AFTER body hull!
    drawWheel(u, 38, 57, 5.2, 5.6, isMove ? idx : 0);
    drawWheel(u, 62, 49, 5.0, 5.4, isMove ? idx : 0);
    return { dx: 0, dy: 0, riderScale: 0.9 };
  }

  // E (Side Profile — Sheet 2 Row 05 Col E)
  fillPoly(u, [[24, 38 + rumble], [32, 26 + rumble], [54, 26 + rumble], [62, 38 + rumble]], pri, priHi, priSh, false);
  fillPoly(u, [[28, 37 + rumble], [34, 28 + rumble], [43, 28 + rumble], [43, 37 + rumble]], glass, glassHi, '#0F172A', false);
  fillPoly(u, [[46, 37 + rumble], [46, 28 + rumble], [53, 28 + rumble], [59, 37 + rumble]], glass, '#BAE6FD', '#0F172A', false);
  u.bevelBox(14, 38 + rumble, 60, 15, pri, priHi, priSh);
  u.rect(13, 50 + rumble, 5, 3, '#CBD5E1');
  u.rect(70, 50 + rumble, 5, 3, '#CBD5E1');
  u.rect(14, 41 + rumble, 3, 5, '#EF4444');
  u.rect(71, 41 + rumble, 3, 5, '#FEF08A');
  if (spec.isTaxi) {
    u.bevelBox(39, 22 + rumble, 9, 4, '#FEF08A', '#FFFFFF', '#D97706');
    for (let cx = 18; cx <= 68; cx += 4) {
      u.rect(cx, 43 + rumble, 2, 2, ((cx >> 2) & 1) ? '#090D16' : '#FFFFFF');
    }
  }
  drawWheel(u, 26, 54, 6.2, 6.2, isMove ? idx : 0);
  drawWheel(u, 61, 54, 6.2, 6.2, isMove ? idx : 0);
  return { dx: 0, dy: 0, riderScale: 0.9 };
}

// ==================== 9. 街头轻巧共享单车 (8-Directional Urban Bicycle) ====================

export function paintUrbanBicycle(u, o, spec, dir5, frame) {
  const { isMove, idx, bob } = parseFrameState(frame);
  const pri = spec.primary;
  if (dir5 === 'down' || dir5 === 'up') {
    drawWheel(u, 44, 55, 3.2, 6.2, isMove ? idx : 0, '#CBD5E1');
    drawThickLine(o, 36, 35 + bob, 52, 35 + bob, 2, '#475569');
    drawThickLine(o, 44, 35 + bob, 44, 53 + bob, 2, pri);
    if (dir5 === 'down') {
      o.bevelBox(40, 38 + bob, 8, 6, '#CBD5E1', '#FFFFFF', '#64748B');
      o.set(44, 45 + bob, '#FEF08A');
    } else {
      o.bevelBox(40, 41 + bob, 8, 4, '#1E293B', '#475569', '#090D16');
      o.rect(42, 47 + bob, 4, 6, pri);
      o.rect(43, 48 + bob, 2, 2, '#EF4444');
    }
    return { dx: 0, dy: 0 + bob, riderScale: 0.92 };
  }
  const rY = dir5 === 'down_side' ? 51 : dir5 === 'up_side' ? 57 : 55;
  const fY = dir5 === 'down_side' ? 57 : dir5 === 'up_side' ? 50 : 55;
  drawWheel(u, 30, rY, 5.4, 5.4, isMove ? idx : 0, '#CBD5E1');
  drawWheel(u, 57, fY, 5.4, 5.4, isMove ? idx : 0, '#CBD5E1');
  drawThickLine(u, 30, rY, 42, 51 + bob, 2, pri);
  drawThickLine(u, 36, 41 + bob, 42, 51 + bob, 2, pri);
  drawThickLine(u, 36, 41 + bob, 53, 42 + bob, 2, pri);
  drawThickLine(u, 42, 51 + bob, 53, 42 + bob, 2, pri);
  drawThickLine(u, 52, 34 + bob, 57, fY, 2, pri);
  u.rect(33, 39 + bob, 7, 2, '#1E293B');
  if (dir5 !== 'up_side') {
    drawThickLine(o, 49, 34 + bob, 55, 34 + bob, 2, '#475569');
    o.bevelBox(54, 37 + bob, 6, 6, '#CBD5E1', '#FFFFFF', '#64748B');
  }
  return { dx: -4, dy: -5 + bob, riderScale: 0.92 };
}
