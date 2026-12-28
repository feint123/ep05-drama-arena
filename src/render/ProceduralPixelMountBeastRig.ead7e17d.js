/**
 * ProceduralPixelMountBeastRig.js (V35 — N向8方向2D模块化像素坐骑、载具与山海经神兽动画系统)
 *
 * 核心架构亮点：
 * 1. 全量覆盖 7 大可骑乘载具/仙兽 + 5 大修仙山海神兽（电驴、404巡逻车、烈焰哈雷、青云飞剑、碧玉麒麟、乘风仙鹤、白泽瑞狮、九尾灵狐、云海游龙、玄武灵龟）。
 * 2. 真 8 向（down / down_right / right / up_right / up / up_left / left / down_left）透视像素烘焙：
 *    采用 72x56 逻辑整数像素网格（pixelScale=2 -> 144x112 零锯齿像素图）与统一 1px `#090D16` 描边。
 * 3. 双层鞍座插槽（Underlay + SaddleSocket + Foreground Overlay）自适应骑乘合成：
 *    每个坐骑在 8 个朝向下提供精确匹配的 `saddleSocket`（dx, dy, riderMode, riderScale）与前景遮挡层（车把/风挡/麒麟昂首鬃毛/后备箱），
 *    与 `PixelModularPoseRig` 的 5 类专属骑姿（scooter_upright / chopper_low_lean / beast_noble_straddle / sword_immortal_surf / crane_kneel_glide）
 *    在同一整数像素画布合成，彻底杜绝 3D Billboard 穿模与 Z-fighting！
 * 4. 丰富动作库与打击爽感形变：
 *    每种载具/神兽均具备 `idle_0`, `idle_1`, `fidget_0`, `fidget_1`（咆哮喷焰/展翅长鸣/九尾开屏/轰油翘头/剑气铮鸣/玄武吐雾）、
 *    `move_0`, `move_1`, `sprint_0`，并支持冲刺挤压拉伸（Squash & Stretch）、转向压弯倾角与像素残影（Dash Afterimages）。
 */

import { PixelGrid, makeWhiteSilhouette } from '../../engine/index.12c00f05.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function shadeHex(hex, factor) {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return hex || '#38BDF8';
  const r = clamp(Math.round(parseInt(hex.slice(1, 3), 16) * factor), 0, 255);
  const g = clamp(Math.round(parseInt(hex.slice(3, 5), 16) * factor), 0, 255);
  const b = clamp(Math.round(parseInt(hex.slice(5, 7), 16) * factor), 0, 255);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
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

function fillPoly(g, pts, baseCol, hiCol = null, shadeCol = null) {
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
        const ny = (py - minY) / spanY;
        let col = baseCol;
        if (hiCol && ny < 0.26) col = hiCol;
        else if (shadeCol && ny > 0.72) col = (px + py) % 2 === 0 ? baseCol : shadeCol;
        g.set(px, py, col);
      }
    }
  }
}

export const MOUNT_BEAST_SPECS = {
  flash_scooter: {
    id: 'flash_scooter',
    family: 'scooter',
    riderMode: 'scooter_upright',
    primary: '#FACC15',
    secondary: '#1E293B',
    accent: '#38BDF8',
    trim: '#FEF08A',
    worldW: 1.95,
    worldH: 1.52,
    hoverBase: 0,
  },
  night_patrol_bike: {
    id: 'night_patrol_bike',
    family: 'scooter',
    riderMode: 'scooter_upright',
    primary: '#1E293B',
    secondary: '#0F172A',
    accent: '#F43F5E',
    trim: '#22D3EE',
    worldW: 2.0,
    worldH: 1.55,
    hoverBase: 0,
    isPatrol: true,
  },
  flame_chopper: {
    id: 'flame_chopper',
    family: 'chopper',
    riderMode: 'chopper_low_lean',
    primary: '#EF4444',
    secondary: '#18181B',
    accent: '#F97316',
    trim: '#FACC15',
    worldW: 2.28,
    worldH: 1.65,
    hoverBase: 0,
  },
  flying_sword: {
    id: 'flying_sword',
    family: 'sword',
    riderMode: 'sword_immortal_surf',
    primary: '#38BDF8',
    secondary: '#0284C7',
    accent: '#E0F2FE',
    trim: '#FACC15',
    worldW: 2.2,
    worldH: 1.48,
    hoverBase: 0.2,
  },
  jade_qilin: {
    id: 'jade_qilin',
    family: 'qilin',
    riderMode: 'beast_noble_straddle',
    primary: '#10B981',
    secondary: '#065F46',
    accent: '#6EE7B7',
    trim: '#FACC15',
    worldW: 2.35,
    worldH: 1.82,
    hoverBase: 0.04,
    hasSaddle: true,
  },
  spirit_qilin: {
    id: 'spirit_qilin',
    family: 'qilin',
    riderMode: 'beast_noble_straddle',
    primary: '#14B8A6',
    secondary: '#0F766E',
    accent: '#99F6E4',
    trim: '#FDE047',
    worldW: 2.32,
    worldH: 1.8,
    hoverBase: 0.03,
    hasSaddle: false,
  },
  spirit_crane_mount: {
    id: 'spirit_crane_mount',
    family: 'crane',
    riderMode: 'crane_kneel_glide',
    primary: '#F8FAFC',
    secondary: '#1E293B',
    accent: '#EF4444',
    trim: '#38BDF8',
    worldW: 2.45,
    worldH: 1.92,
    hoverBase: 0.16,
    hasSaddle: true,
  },
  spirit_crane: {
    id: 'spirit_crane',
    family: 'crane',
    riderMode: 'crane_kneel_glide',
    primary: '#F8FAFC',
    secondary: '#0F172A',
    accent: '#DC2626',
    trim: '#7DD3FC',
    worldW: 2.25,
    worldH: 1.82,
    hoverBase: 0.02,
    hasSaddle: false,
  },
  ghost_white_lion: {
    id: 'ghost_white_lion',
    family: 'lion',
    riderMode: 'beast_noble_straddle',
    primary: '#F1F5F9',
    secondary: '#94A3B8',
    accent: '#22D3EE',
    trim: '#FACC15',
    worldW: 2.38,
    worldH: 1.84,
    hoverBase: 0.02,
    hasSaddle: true,
  },
  spirit_fox: {
    id: 'spirit_fox',
    family: 'fox',
    riderMode: 'beast_noble_straddle',
    primary: '#FFF1F2',
    secondary: '#F43F5E',
    accent: '#FDE047',
    trim: '#FB7185',
    worldW: 2.05,
    worldH: 1.62,
    hoverBase: 0.02,
  },
  spirit_dragon: {
    id: 'spirit_dragon',
    family: 'dragon',
    riderMode: 'beast_noble_straddle',
    primary: '#38BDF8',
    secondary: '#0369A1',
    accent: '#FACC15',
    trim: '#BAE6FD',
    worldW: 2.75,
    worldH: 2.1,
    hoverBase: 0.35,
  },
  spirit_turtle: {
    id: 'spirit_turtle',
    family: 'turtle',
    riderMode: 'beast_noble_straddle',
    primary: '#134E4A',
    secondary: '#0F172A',
    accent: '#2DD4BF',
    trim: '#FACC15',
    worldW: 2.3,
    worldH: 1.68,
    hoverBase: 0,
  },
};

export const MOUNT_ANIM_FRAMES = ['idle_0', 'idle_1', 'fidget_0', 'fidget_1', 'move_0', 'move_1', 'sprint_0'];
const CANONICAL_DIRS = ['down', 'down_side', 'side', 'up_side', 'up'];

export function resolveMount8Dir(vx = 0, vy = 0, fallbackAngle = 0) {
  const speed = Math.hypot(vx, vy);
  const ang = speed > 4 ? Math.atan2(vy, vx) : fallbackAngle;
  // Normalize to [-PI, PI], where 0 = right (+X), PI/2 = down (+Y toward camera), -PI/2 = up (-Y away)
  const oct = ((Math.round((ang / (Math.PI * 2)) * 8) % 8) + 8) % 8;
  switch (oct) {
    case 0: return { dir8: 'right', dir5: 'side', flipX: 1, riderViewDir: 'side', riderFacing: 1 };
    case 1: return { dir8: 'down_right', dir5: 'down_side', flipX: 1, riderViewDir: 'down_side', riderFacing: 1 };
    case 2: return { dir8: 'down', dir5: 'down', flipX: 1, riderViewDir: 'down', riderFacing: 1 };
    case 3: return { dir8: 'down_left', dir5: 'down_side', flipX: -1, riderViewDir: 'down_side', riderFacing: -1 };
    case 4: return { dir8: 'left', dir5: 'side', flipX: -1, riderViewDir: 'side', riderFacing: -1 };
    case 5: return { dir8: 'up_left', dir5: 'up_side', flipX: -1, riderViewDir: 'up_side', riderFacing: -1 };
    case 6: return { dir8: 'up', dir5: 'up', flipX: 1, riderViewDir: 'up', riderFacing: 1 };
    case 7: return { dir8: 'up_right', dir5: 'up_side', flipX: 1, riderViewDir: 'up_side', riderFacing: 1 };
    default: return { dir8: 'down_right', dir5: 'down_side', flipX: 1, riderViewDir: 'down_side', riderFacing: 1 };
  }
}

export function selectMountAnimFrame(time, { speed = 0, sprinting = false, fidgetActive = false } = {}) {
  if (fidgetActive) {
    return Math.floor(time * 6.5) % 2 === 0 ? 'fidget_0' : 'fidget_1';
  }
  if (sprinting || speed > 260) {
    const idx = Math.floor(time * 13) % 3;
    return idx === 0 ? 'sprint_0' : idx === 1 ? 'move_0' : 'move_1';
  }
  if (speed > 20) {
    return Math.floor(time * 9.5) % 2 === 0 ? 'move_0' : 'move_1';
  }
  return Math.floor(time * 2.8) % 2 === 0 ? 'idle_0' : 'idle_1';
}

// ==================== PIXEL ART FAMILY PAINTERS (72x56 Grid, Ground Y = 49, Center X = 36) ====================

function drawWheel(g, cx, cy, rx, ry, spinPhase, rimCol = '#94A3B8') {
  g.oval(cx, cy, rx, ry, '#0F172A', '#334155', '#090D16');
  g.oval(cx, cy, Math.max(1.6, rx - 2), Math.max(1.6, ry - 2), rimCol, '#FFFFFF', '#475569');
  g.set(Math.round(cx), Math.round(cy), '#090D16');
  const a = spinPhase * 1.57;
  g.set(Math.round(cx + Math.cos(a) * (rx - 2)), Math.round(cy + Math.sin(a) * (ry - 2)), '#FFFFFF');
}

function paintScooter(u, o, spec, dir5, frame) {
  const pri = spec.primary;
  const priHi = shadeHex(pri, 1.2);
  const priSh = shadeHex(pri, 0.72);
  const acc = spec.accent;
  const trim = spec.trim;
  const isFidget = frame.startsWith('fidget');
  const isSprint = frame === 'sprint_0';
  const isMove = frame.startsWith('move') || isSprint;
  const spin = frame === 'move_1' ? 1 : isSprint ? 2 : 0;
  const bounce = (frame === 'idle_1' || frame === 'move_1') ? -1 : 0;
  const wheelie = isFidget ? -3 : 0;

  if (dir5 === 'down' || dir5 === 'up') {
    const isFront = dir5 === 'down';
    // Rear/underlay wheel + delivery cargo box
    drawWheel(u, 36, 45, 4.2, 5.5, spin);
    if (isFront) {
      // Rear cargo box peeks behind rider
      u.bevelBox(28, 25 + bounce, 16, 10, pri, priHi, priSh);
      u.bevelBox(30, 34 + bounce, 12, 8, '#1E293B', '#334155', '#0F172A');
      // Front fairing, headlight & handlebars in FOREGROUND overlay so rider sits behind front shield!
      fillPoly(o, [[29, 27 + bounce + wheelie], [43, 27 + bounce + wheelie], [41, 41 + bounce], [31, 41 + bounce]], pri, priHi, priSh);
      drawThickLine(o, 25, 25 + bounce + wheelie, 47, 25 + bounce + wheelie, 2, '#334155');
      o.oval(25, 24 + bounce + wheelie, 1.6, 1.6, '#CBD5E1', '#FFFFFF', '#475569');
      o.oval(47, 24 + bounce + wheelie, 1.6, 1.6, '#CBD5E1', '#FFFFFF', '#475569');
      o.oval(36, 31 + bounce + wheelie, 3.2, 2.4, '#FEF08A', '#FFFFFF', trim);
      drawWheel(o, 36, 45 + wheelie * 0.5, 3.8, 5.2, spin, acc);
      if (spec.isPatrol) {
        o.rect(29, 23 + bounce + wheelie, 5, 2, '#F43F5E');
        o.rect(38, 23 + bounce + wheelie, 5, 2, '#22D3EE');
      }
    } else {
      // Facing UP (away): front handlebars in underlay, rear delivery box + taillight in overlay!
      drawThickLine(u, 25, 26 + bounce, 47, 26 + bounce, 2, '#334155');
      u.bevelBox(30, 31 + bounce, 12, 11, pri, priHi, priSh);
      o.bevelBox(28, 25 + bounce, 16, 11, pri, priHi, priSh);
      o.rect(31, 28 + bounce, 10, 3, spec.isPatrol ? '#22D3EE' : '#0F172A');
      o.rect(32, 37 + bounce, 8, 2, '#EF4444');
    }
    return { dx: 0, dy: 4 + bounce * 2, riderScale: 0.92 };
  }

  const ob = dir5 === 'down_side' ? 1 : dir5 === 'up_side' ? -1 : 0;
  const rearX = 24 - ob * 2;
  const frontX = 49 - ob * 2;
  // Wheels
  drawWheel(u, rearX, 44, 5.2, 5.2, spin);
  drawWheel(u, frontX, 44 + wheelie, 5.0, 5.0, spin, acc);
  // Step-through floorboard & seat pedestal
  fillPoly(u, [[rearX - 2, 37 + bounce], [rearX + 10, 36 + bounce], [39, 42 + bounce], [rearX + 2, 43]], pri, priHi, priSh);
  drawThickLine(u, 33, 42 + bounce, 44, 42 + bounce, 3, '#1E293B');
  // Cushioned two-tone saddle
  u.bevelBox(26, 32 + bounce, 11, 4, '#1E293B', '#475569', '#090D16');
  // Rear delivery box / patrol trunk behind saddle
  u.bevelBox(16, 23 + bounce, 10, 10, pri, priHi, priSh);
  u.rect(18, 26 + bounce, 6, 3, spec.isPatrol ? '#22D3EE' : '#0F172A');
  if (spec.isPatrol) {
    u.rect(16, 20 + bounce, 4, 2, frame.endsWith('0') ? '#F43F5E' : '#22D3EE');
  }
  // Front leg-shield & steering column (underlay + near handlebar in overlay)
  fillPoly(u, [[41, 42 + bounce], [46, 26 + bounce + wheelie], [51, 28 + bounce + wheelie], [47, 42 + bounce]], pri, priHi, priSh);
  // Headlight + front fender
  u.oval(51, 28 + bounce + wheelie, 2.3, 2.5, '#FEF08A', '#FFFFFF', '#F59E0B');
  if (isSprint || isFidget) {
    drawThickLine(u, 11, 41, 17, 41, 2, '#38BDF8');
    drawThickLine(u, 8, 43, 15, 43, 1, '#FEF08A');
  }
  // Foreground overlay: near handlebar grip + mirror stem so rider's hands grip naturally
  if (dir5 !== 'up_side') {
    drawThickLine(o, 43, 25 + bounce + wheelie, 47, 27 + bounce + wheelie, 2, '#334155');
    o.oval(45, 21 + bounce + wheelie, 1.8, 1.8, '#E2E8F0', '#FFFFFF', '#64748B');
  }
  return { dx: -4, dy: -4 + bounce * 2, riderScale: 0.92 };
}

function paintChopper(u, o, spec, dir5, frame) {
  const pri = spec.primary;
  const priHi = shadeHex(pri, 1.25);
  const priSh = shadeHex(pri, 0.68);
  const isFidget = frame.startsWith('fidget');
  const isSprint = frame === 'sprint_0';
  const rumble = (frame === 'idle_1' || frame === 'move_1') ? -1 : 0;
  const wheelie = isFidget ? -4 : 0;
  const spin = frame === 'move_1' ? 1 : isSprint ? 2 : 0;

  if (dir5 === 'down' || dir5 === 'up') {
    const isFront = dir5 === 'down';
    drawWheel(u, 36, 45, 5.2, 6.0, spin);
    if (isFront) {
      u.bevelBox(29, 31 + rumble, 14, 10, '#18181B', '#3F3F46', '#090D16');
      // Wide ape-hanger chrome handlebars + twin forks + round headlight in foreground overlay
      drawThickLine(o, 21, 19 + rumble + wheelie, 29, 27 + rumble + wheelie, 2, '#CBD5E1');
      drawThickLine(o, 51, 19 + rumble + wheelie, 43, 27 + rumble + wheelie, 2, '#CBD5E1');
      drawThickLine(o, 32, 26 + rumble + wheelie, 33, 44, 2, '#94A3B8');
      drawThickLine(o, 40, 26 + rumble + wheelie, 39, 44, 2, '#94A3B8');
      o.oval(36, 27 + rumble + wheelie, 3.6, 3.2, '#FEF08A', '#FFFFFF', '#F97316');
      o.oval(36, 33 + rumble + wheelie, 5.5, 3.5, pri, priHi, priSh);
      drawWheel(o, 36, 45 + wheelie * 0.5, 4.4, 5.8, spin, '#FACC15');
    } else {
      drawThickLine(u, 21, 20 + rumble, 51, 20 + rumble, 2, '#CBD5E1');
      o.bevelBox(31, 22 + rumble, 10, 13, '#18181B', '#3F3F46', '#090D16');
      o.oval(36, 37 + rumble, 5.5, 4.0, pri, priHi, priSh);
      o.rect(33, 36 + rumble, 6, 2, '#EF4444');
      if (isSprint || isFidget) {
        o.oval(28, 44, 2.5, 2.5, '#F97316', '#FEF08A', '#DC2626');
        o.oval(44, 44, 2.5, 2.5, '#F97316', '#FEF08A', '#DC2626');
      }
    }
    return { dx: 0, dy: 5 + rumble * 2, riderScale: 0.94 };
  }

  // Long low-slung cruiser profile (side / down_side / up_side)
  drawWheel(u, 20, 43, 6.2, 6.2, spin, '#F59E0B');
  drawWheel(u, 55, 43 + wheelie, 5.8, 5.8, spin, '#FACC15');
  // Rear fender + sissy-bar backrest
  u.oval(20, 38 + rumble, 7.0, 3.4, pri, priHi, priSh);
  drawThickLine(u, 21, 24 + rumble, 23, 36 + rumble, 2, '#CBD5E1');
  // Low deep cruiser saddle
  u.bevelBox(24, 34 + rumble, 10, 4, '#18181B', '#3F3F46', '#090D16');
  // V-Twin Chrome Engine block + twin long chrome exhaust pipes!
  u.bevelBox(33, 35 + rumble, 10, 8, '#334155', '#CBD5E1', '#0F172A');
  u.set(36, 37 + rumble, '#FFFFFF');
  u.set(39, 37 + rumble, '#FFFFFF');
  drawThickLine(u, 14, 43 + rumble, 41, 42 + rumble, 2, '#E2E8F0');
  drawThickLine(u, 15, 45 + rumble, 39, 44 + rumble, 2, '#94A3B8');
  // Exhaust nitro flames on sprint / rev fidget!
  if (isSprint || isFidget) {
    fillPoly(u, [[4, 42], [14, 41], [14, 46], [6, 45]], '#F97316', '#FEF08A', '#DC2626');
    u.rect(10, 42, 4, 2, '#FFFFFF');
  }
  // Teardrop flame fuel tank + raked long chrome forks
  fillPoly(u, [[34, 31 + rumble], [45, 27 + rumble + wheelie * 0.6], [46, 34 + rumble], [34, 35 + rumble]], pri, priHi, priSh);
  drawThickLine(u, 37, 31 + rumble, 43, 30 + rumble + wheelie * 0.5, 1, '#FACC15');
  drawThickLine(u, 45, 24 + rumble + wheelie, 55, 43 + wheelie, 2, '#E2E8F0');
  u.oval(49, 26 + rumble + wheelie, 2.4, 2.4, '#FEF08A', '#FFFFFF', '#F97316');

  // Foreground overlay: high ape-hanger near handlebar + top of flame tank
  if (dir5 !== 'up_side') {
    drawThickLine(o, 42, 20 + rumble + wheelie, 45, 27 + rumble + wheelie, 2, '#CBD5E1');
    o.rect(40, 19 + rumble + wheelie, 3, 2, '#18181B');
  }
  return { dx: -8, dy: -2 + rumble * 2, riderScale: 0.94 };
}

function paintFlyingSword(u, o, spec, dir5, frame) {
  const isFidget = frame.startsWith('fidget');
  const isSprint = frame === 'sprint_0';
  const hover = (frame === 'idle_1' || frame === 'move_1') ? -2 : 0;
  const glow = isFidget ? '#FFFFFF' : spec.accent;

  if (dir5 === 'down' || dir5 === 'up') {
    const tipY = dir5 === 'down' ? 49 + hover : 35 + hover;
    const hiltY = dir5 === 'down' ? 35 + hover : 48 + hover;
    fillPoly(u, [[36, tipY], [43, (tipY + hiltY) * 0.5], [36, hiltY], [29, (tipY + hiltY) * 0.5]], spec.primary, glow, spec.secondary);
    drawThickLine(u, 28, hiltY, 44, hiltY, 2, spec.trim);
    u.oval(36, (tipY + hiltY) * 0.5, 2.2, 2.2, '#FFFFFF', '#FFFFFF', spec.primary);
    if (isFidget || isSprint) {
      o.oval(24, 41 + hover, 2.0, 2.0, spec.trim, '#FFFFFF', spec.primary);
      o.oval(48, 41 + hover, 2.0, 2.0, spec.trim, '#FFFFFF', spec.primary);
    }
    return { dx: 0, dy: -6 + hover, riderScale: 0.96 };
  }

  // Wide celestial great-sword hovering horizontally beneath the immortal surfer!
  const y = 43 + hover;
  // Trailing sword-qi ribbons & talisman motes
  drawThickLine(u, 6, y - 1, 18, y, 1, spec.accent);
  drawThickLine(u, 9, y + 2, 19, y + 1, 1, spec.trim);
  // Pommel & ornate golden lotus crossguard
  u.oval(15, y, 2.4, 2.4, spec.trim, '#FEF9C3', '#B45309');
  drawThickLine(u, 17, y, 23, y, 2, '#1E293B');
  fillPoly(u, [[23, y - 6], [27, y - 2], [27, y + 2], [23, y + 6], [21, y]], spec.trim, '#FEF08A', '#B45309');
  // Broad jade-cyan runic blade + central white-hot fuller + golden rune dots
  fillPoly(u, [[26, y - 4], [56, y - 3], [65, y], [56, y + 3], [26, y + 4]], spec.primary, glow, spec.secondary);
  drawThickLine(u, 28, y, 61, y, 2, '#FFFFFF');
  for (let rx = 33; rx <= 51; rx += 6) {
    u.set(rx, y - 1, spec.trim);
  }
  if (isFidget || isSprint) {
    // Orbiting mini spirit-daggers / sword-glint cross!
    drawThickLine(o, 46, y - 8, 56, y - 8, 1, '#FFFFFF');
    o.set(57, y - 8, spec.trim);
    drawThickLine(u, 22, y + 6, 34, y + 6, 1, '#38BDF8');
  }
  return { dx: 2, dy: -7 + hover, riderScale: 0.96 };
}

function paintQuadrupedMythBeast(u, o, spec, dir5, frame) {
  const isLion = spec.family === 'lion';
  const isFox = spec.family === 'fox';
  const pri = spec.primary;
  const priHi = shadeHex(pri, 1.2);
  const priSh = shadeHex(pri, 0.72);
  const sec = spec.secondary;
  const acc = spec.accent;
  const trim = spec.trim;

  const isFidget = frame.startsWith('fidget');
  const isSprint = frame === 'sprint_0';
  const isMove = frame.startsWith('move') || isSprint;
  const bob = (frame === 'idle_1' || frame === 'move_1') ? -1 : 0;
  const rearUp = isFidget ? -4 : 0;
  const stride = frame === 'move_0' ? 4 : frame === 'move_1' ? -4 : isSprint ? 6 : 0;

  if (dir5 === 'down' || dir5 === 'up') {
    const isFront = dir5 === 'down';
    // Hind/front legs
    drawThickLine(u, 29, 36 + bob, 28, 48 - (stride > 0 ? 2 : 0), 3, priSh);
    drawThickLine(u, 43, 36 + bob, 44, 48 - (stride < 0 ? 2 : 0), 3, pri);
    u.rect(27, 47, 3, 2, trim);
    u.rect(43, 47, 3, 2, trim);
    // Broad chest / rump
    u.oval(36, 33 + bob, isFox ? 7.5 : 9.2, 7.5, pri, priHi, priSh);
    if (spec.hasSaddle) {
      u.bevelBox(30, 26 + bob, 12, 5, '#991B1B', trim, '#450A0A');
    }
    if (isFront) {
      // Majestic Beast Head, Mane & Antlers/Ears in FOREGROUND overlay so rider sits behind neck!
      const hy = 23 + bob + rearUp;
      if (isLion) {
        o.oval(36, hy + 2, 8.5, 7.5, '#E2E8F0', '#FFFFFF', sec);
      }
      o.oval(36, hy, isFox ? 5.5 : 6.4, 5.8, pri, priHi, priSh);
      // Glowing eyes + third-eye / snout
      o.set(33, hy, isLion ? acc : '#FEF08A');
      o.set(39, hy, isLion ? acc : '#FEF08A');
      o.set(36, hy - 2, trim);
      o.rect(34, hy + 2, 4, 2, isFox ? '#0F172A' : trim);
      if (isFox) {
        fillPoly(o, [[29, hy - 3], [31, hy - 10], [34, hy - 4]], pri, '#FFFFFF', sec);
        fillPoly(o, [[43, hy - 3], [41, hy - 10], [38, hy - 4]], pri, '#FFFFFF', sec);
      } else if (!isLion) {
        // Qilin golden antlers!
        drawThickLine(o, 32, hy - 4, 28, hy - 11, 2, trim);
        drawThickLine(o, 40, hy - 4, 44, hy - 11, 2, trim);
        o.set(27, hy - 9, '#FEF08A');
        o.set(45, hy - 9, '#FEF08A');
      } else {
        // White Lion ears & crown horn
        o.oval(30, hy - 5, 2.2, 2.2, pri, '#FFFFFF', sec);
        o.oval(42, hy - 5, 2.2, 2.2, pri, '#FFFFFF', sec);
        drawThickLine(o, 36, hy - 5, 36, hy - 10, 2, acc);
      }
      if (isFidget) {
        // Auspicious flame / spirit roar orb!
        o.oval(36, hy + 6, 3.8, 3.2, acc, '#FFFFFF', trim);
      }
    } else {
      // Facing UP: multi-tails / Qilin cloud tail in foreground overlay!
      u.oval(36, 21 + bob + rearUp, 6.0, 5.5, priSh, pri, '#090D16');
      if (isFox) {
        for (let t = -2; t <= 2; t++) {
          const tx = 36 + t * 5;
          const ty = 26 + Math.abs(t) * 2 + (isFidget ? -3 : 0);
          fillPoly(o, [[36, 37 + bob], [tx - 2, ty], [tx, ty - 5], [tx + 2, ty]], pri, '#FFFFFF', sec);
          o.set(tx, ty - 4, acc);
        }
      } else {
        fillPoly(o, [[34, 34 + bob], [31, 25 + bob], [36, 21 + bob], [41, 26 + bob]], trim, '#FFFFFF', acc);
      }
    }
    return { dx: 0, dy: -8 + bob * 2, riderScale: 0.94 };
  }

  // Side / 3/4 Oblique Mythical Quadruped!
  const bodyY = 32 + bob;
  // Back-side legs (shaded)
  drawThickLine(u, 24, bodyY + 4, 21 - stride, 48, 3, priSh);
  drawThickLine(u, 44, bodyY + 3 + rearUp * 0.5, 43 + stride, 48 + rearUp, 3, priSh);
  // Flowing tail(s)
  if (isFox) {
    const fan = isFidget ? 4 : 2;
    for (let t = 0; t < 4; t++) {
      const tx = 10 - (t % 2) * 3;
      const ty = 20 + t * fan + bob;
      fillPoly(u, [[23, bodyY], [14, ty - 3], [tx, ty], [16, ty + 3]], t % 2 === 0 ? pri : sec, '#FFFFFF', trim);
      u.set(tx + 1, ty, acc);
    }
  } else {
    fillPoly(u, [[21, bodyY], [11, bodyY - 7], [8, bodyY - 3], [14, bodyY + 3]], isLion ? acc : trim, '#FFFFFF', sec);
  }
  // Sculpted muscular torso
  u.oval(34, bodyY + rearUp * 0.25, isFox ? 11.5 : 13.0, isFox ? 6.0 : 7.2, pri, priHi, priSh);
  // Qilin scale shimmer / Lion cloud flank markings
  u.set(31, bodyY - 1, acc);
  u.set(36, bodyY + 1, acc);
  u.set(28, bodyY + 1, trim);
  // Ornate saddle blanket & golden pommel
  if (spec.hasSaddle) {
    fillPoly(u, [[28, bodyY - 7], [40, bodyY - 7], [41, bodyY + 1], [27, bodyY + 1]], '#991B1B', '#EF4444', '#450A0A');
    drawThickLine(u, 28, bodyY - 7, 40, bodyY - 7, 2, trim);
  }
  // Near-side legs + flaming/glowing hooves
  drawThickLine(u, 26, bodyY + 4, 25 + stride * 0.8, 48, 3, pri);
  drawThickLine(u, 46, bodyY + 3 + rearUp * 0.6, 48 - stride * 0.7, 48 + rearUp, 3, pri);
  u.oval(25 + stride * 0.8, 48, 2.2, 1.4, trim, '#FFFFFF', acc);
  u.oval(48 - stride * 0.7, 48 + rearUp, 2.2, 1.4, trim, '#FFFFFF', acc);

  // Powerful neck, mane, head, antlers & breath effect
  const headLayer = dir5 === 'up_side' ? u : o;
  const hx = 50;
  const hy = 21 + bob + rearUp;
  // Neck & billowing mane
  fillPoly(headLayer, [[41, bodyY - 3 + rearUp * 0.3], [47, hy - 2], [52, hy + 4], [45, bodyY + 4]], pri, priHi, priSh);
  if (isLion) {
    headLayer.oval(47, hy + 2, 6.8, 6.5, '#E2E8F0', '#FFFFFF', sec);
    drawThickLine(headLayer, 43, hy - 3, 39, hy + 2, 2, acc);
  } else if (!isFox) {
    // Qilin golden dorsal mane tufts
    drawThickLine(headLayer, 42, hy, 46, hy - 4, 2, trim);
    drawThickLine(headLayer, 39, hy + 4, 43, hy + 1, 2, trim);
  }
  // Head & snout
  fillPoly(headLayer, [[46, hy - 4], [55, hy - 3], [58, hy + 1], [54, hy + 4], [46, hy + 3]], pri, priHi, priSh);
  headLayer.set(52, hy - 1, '#FFFFFF');
  headLayer.set(53, hy - 1, isLion ? '#F43F5E' : '#FEF08A');
  if (isFox) {
    fillPoly(headLayer, [[47, hy - 4], [46, hy - 11], [51, hy - 4]], pri, '#FFFFFF', sec);
    fillPoly(headLayer, [[50, hy - 4], [52, hy - 10], [53, hy - 4]], sec, '#FFFFFF', pri);
  } else if (!isLion) {
    // Branched golden Qilin antlers + dragon whisker!
    drawThickLine(headLayer, 48, hy - 4, 43, hy - 11, 2, trim);
    drawThickLine(headLayer, 45, hy - 8, 48, hy - 11, 1, '#FEF08A');
    drawThickLine(headLayer, 56, hy + 1, 61, hy - 2, 1, trim);
  } else {
    // White Lion celestial horn
    drawThickLine(headLayer, 51, hy - 4, 55, hy - 9, 2, acc);
  }

  if (isFidget || isSprint) {
    // Breath of auspicious jade-fire / spirit lightning!
    fillPoly(headLayer, [[58, hy], [67, hy - 3], [69, hy + 1], [65, hy + 4]], acc, '#FFFFFF', trim);
  }
  return { dx: -3, dy: -12 + bob * 2 + rearUp, riderScale: 0.94 };
}

function paintCrane(u, o, spec, dir5, frame) {
  const pri = spec.primary;
  const sec = spec.secondary;
  const acc = spec.accent;
  const trim = spec.trim;
  const isFidget = frame.startsWith('fidget');
  const isMove = frame.startsWith('move') || frame === 'sprint_0';
  const wingUp = frame === 'move_0' || frame === 'fidget_0' || frame === 'sprint_0';
  const bob = (frame === 'idle_1' || frame === 'move_1') ? -2 : 0;

  if (dir5 === 'down' || dir5 === 'up') {
    const isFront = dir5 === 'down';
    const wingSpan = (isMove || isFidget) ? 24 : 13;
    const wingTipY = wingUp ? 16 + bob : 34 + bob;
    // Left & right articulated wings with ink-black feather tips!
    fillPoly(u, [[31, 31 + bob], [36 - wingSpan, wingTipY], [36 - wingSpan + 4, wingTipY + 6], [30, 36 + bob]], pri, '#FFFFFF', '#CBD5E1');
    fillPoly(u, [[41, 31 + bob], [36 + wingSpan, wingTipY], [36 + wingSpan - 4, wingTipY + 6], [42, 36 + bob]], pri, '#FFFFFF', '#CBD5E1');
    drawThickLine(u, 36 - wingSpan, wingTipY, 36 - wingSpan + 5, wingTipY + 5, 2, sec);
    drawThickLine(u, 36 + wingSpan, wingTipY, 36 + wingSpan - 5, wingTipY + 5, 2, sec);
    // Slender wading/tucked legs
    drawThickLine(u, 34, 38 + bob, 34, isMove ? 44 : 48, 1, '#F59E0B');
    drawThickLine(u, 38, 38 + bob, 38, (isMove || isFidget) ? 43 : 48, 1, '#F59E0B');
    u.oval(36, 34 + bob, 7.2, 6.2, pri, '#FFFFFF', '#CBD5E1');
    if (isFront) {
      const hy = (isFidget ? 13 : 17) + bob;
      drawThickLine(o, 36, 30 + bob, 36, hy + 2, 3, pri);
      drawThickLine(o, 36, 25 + bob, 36, hy + 3, 1, sec);
      o.oval(36, hy, 3.2, 3.0, pri, '#FFFFFF', '#CBD5E1');
      o.rect(35, hy - 3, 3, 2, acc); // Red crown (丹顶)
      drawThickLine(o, 36, hy + 1, 36, hy + 6, 2, '#F59E0B');
    } else {
      fillPoly(o, [[32, 35 + bob], [36, 28 + bob], [40, 35 + bob], [36, 41 + bob]], sec, '#475569', '#090D16');
    }
    return { dx: 0, dy: -11 + bob * 2, riderScale: 0.93 };
  }

  // Side / 3/4 Crane: S-curved slender neck, red crown, ink-tipped tail plume, expressive flapping wing!
  const bodyY = 33 + bob;
  // Far wing (when lifted)
  if (wingUp) {
    fillPoly(u, [[30, bodyY - 2], [22, 13 + bob], [35, 17 + bob], [38, bodyY]], '#E2E8F0', '#FFFFFF', '#94A3B8');
    drawThickLine(u, 22, 13 + bob, 29, 15 + bob, 2, sec);
  }
  // Long golden legs (gracefully trailed back in flight, standing tall on idle)
  if (isMove) {
    drawThickLine(u, 29, bodyY + 5, 16, bodyY + 8, 1, '#F59E0B');
    drawThickLine(u, 31, bodyY + 6, 18, bodyY + 10, 1, '#D97706');
  } else {
    drawThickLine(u, 33, bodyY + 5, 32, 48, 1, '#D97706');
    drawThickLine(u, 36, bodyY + 5, isFidget ? 39 : 36, isFidget ? 43 : 48, 1, '#F59E0B');
  }
  // Plumed black-and-white tail & body
  fillPoly(u, [[24, bodyY - 1], [15, bodyY - 5], [13, bodyY + 2], [23, bodyY + 4]], sec, '#475569', '#090D16');
  u.oval(34, bodyY, 10.5, 5.8, pri, '#FFFFFF', '#CBD5E1');
  if (spec.hasSaddle) {
    u.rect(30, bodyY - 5, 8, 2, trim);
  }
  // Near wing
  if (wingUp) {
    fillPoly(o, [[32, bodyY], [27, 14 + bob], [42, 18 + bob], [40, bodyY + 2]], pri, '#FFFFFF', '#CBD5E1');
    drawThickLine(o, 27, 14 + bob, 36, 16 + bob, 2, sec);
  } else if (isMove) {
    fillPoly(o, [[31, bodyY], [26, 44 + bob], [40, 42 + bob], [41, bodyY + 2]], pri, '#FFFFFF', '#CBD5E1');
    drawThickLine(o, 26, 44 + bob, 35, 43 + bob, 2, sec);
  } else {
    fillPoly(u, [[26, bodyY - 2], [39, bodyY - 2], [35, bodyY + 4], [23, bodyY + 3]], pri, '#FFFFFF', sec);
  }
  // Graceful S-curve neck + cinnabar crown + long golden beak
  const headLayer = dir5 === 'up_side' ? u : o;
  const hx = isFidget ? 50 : 51;
  const hy = (isFidget ? 14 : 18) + bob;
  drawThickLine(headLayer, 43, bodyY - 2, 47, bodyY - 8, 3, pri);
  drawThickLine(headLayer, 47, bodyY - 8, hx, hy, 3, pri);
  drawThickLine(headLayer, 46, bodyY - 6, hx - 1, hy + 2, 1, sec);
  headLayer.oval(hx, hy, 3.0, 2.6, pri, '#FFFFFF', '#CBD5E1');
  headLayer.rect(hx - 2, hy - 3, 3, 2, acc);
  headLayer.set(hx + 1, hy, '#090D16');
  if (isFidget) {
    // Open beak skyward call!
    drawThickLine(headLayer, hx + 2, hy - 1, hx + 9, hy - 4, 1, '#F59E0B');
    drawThickLine(headLayer, hx + 2, hy + 1, hx + 8, hy + 1, 1, '#D97706');
  } else {
    drawThickLine(headLayer, hx + 2, hy, hx + 9, hy + 1, 2, '#F59E0B');
  }
  return { dx: -2, dy: -13 + bob * 2, riderScale: 0.93 };
}

function paintSkyDragon(u, o, spec, dir5, frame) {
  const pri = spec.primary;
  const priHi = shadeHex(pri, 1.25);
  const sec = spec.secondary;
  const acc = spec.accent;
  const phase = frame === 'idle_1' || frame === 'move_1' ? 1.6 : frame.startsWith('fidget') ? 3.1 : 0;
  // Undulating 9-segment serpentine azure dragon with golden horns, dorsal mane & spirit pearl!
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const sx = dir5 === 'down' || dir5 === 'up'
      ? 36 + Math.sin(t * 4.5 + phase) * 10
      : 12 + t * 44;
    const sy = 28 + Math.sin(t * 5.2 + phase) * 7 - (frame.startsWith('fidget') ? (1 - Math.abs(t - 0.5)) * 5 : 0);
    const r = 5.4 - Math.abs(t - 0.55) * 2.4;
    u.oval(sx, sy, r, r * 0.92, pri, priHi, sec);
    u.set(Math.round(sx), Math.round(sy - r), acc);
    if (i === 3 || i === 6) {
      drawThickLine(u, sx, sy + r * 0.7, sx - 2, sy + r + 4, 2, pri);
      u.set(Math.round(sx - 2), Math.round(sy + r + 5), acc);
    }
  }
  const hx = (dir5 === 'down' || dir5 === 'up') ? 36 : 57;
  const hy = 24 + (frame === 'idle_1' ? -2 : 0);
  const hl = dir5 === 'up' ? u : o;
  hl.oval(hx, hy, 5.8, 4.6, pri, priHi, sec);
  drawThickLine(hl, hx - 2, hy - 4, hx - 7, hy - 10, 2, acc);
  drawThickLine(hl, hx + 1, hy - 4, hx - 2, hy - 10, 2, acc);
  hl.set(hx + 2, hy - 1, '#FEF08A');
  drawThickLine(hl, hx + 4, hy + 1, hx + 10, hy - 2, 1, acc); // Dragon whisker
  if (frame.startsWith('fidget') || frame === 'sprint_0') {
    hl.oval(hx + (dir5 === 'down' ? 0 : 9), hy + 3, 3.0, 3.0, '#FEF08A', '#FFFFFF', acc);
  }
  return { dx: 0, dy: -16, riderScale: 0.92 };
}

function paintSpiritTurtle(u, o, spec, dir5, frame) {
  const pri = spec.primary;
  const sec = spec.secondary;
  const acc = spec.accent;
  const trim = spec.trim;
  const step = frame === 'move_0' ? 2 : frame === 'move_1' ? -2 : 0;
  const pulse = frame.startsWith('fidget') || frame === 'idle_1';
  // Sturdy stumpy legs
  u.bevelBox(21 - step, 41, 6, 7, pri, acc, sec);
  u.bevelBox(45 + step, 41, 6, 7, pri, acc, sec);
  // Domed hexagonal obsidian-jade shell with glowing golden/cyan runes!
  u.oval(35, 34, 15.5, 10.5, sec, '#334155', '#090D16');
  u.oval(35, 33, 13.0, 8.2, pri, shadeHex(pri, 1.3), sec);
  drawThickLine(u, 23, 38, 47, 38, 2, trim);
  // Glowing shell rune lattice
  const runeCol = pulse ? '#FFFFFF' : acc;
  u.rect(33, 28, 4, 2, runeCol);
  u.rect(27, 32, 3, 2, acc);
  u.rect(40, 32, 3, 2, acc);
  u.set(35, 33, trim);
  if (dir5 !== 'up') {
    const hx = dir5 === 'down' ? 36 : 53;
    const hy = dir5 === 'down' ? 39 : 35;
    o.oval(hx, hy, 4.8, 4.0, pri, acc, sec);
    o.set(hx + (dir5 === 'down' ? -2 : 2), hy - 1, '#FEF08A');
    if (dir5 === 'down') o.set(hx + 2, hy - 1, '#FEF08A');
    if (frame.startsWith('fidget')) {
      // Mystic Xuanwu mist & spirit-serpent wisp above shell!
      o.oval(35, 20, 4.5, 2.5, acc, '#FFFFFF', trim);
      drawThickLine(o, 29, 25, 35, 19, 2, acc);
    }
  }
  return { dx: -1, dy: -12, riderScale: 0.92 };
}

// ==================== SPRITE CACHE & COMPOSITE RENDERER ====================

const MOUNT_FRAME_CACHE = new Map();
const STANDALONE_TEX_CACHE = new Map();

const MOUNT_ID_ALIASES = {
  qilin: 'spirit_qilin',
  nine_tailed_fox: 'spirit_fox',
  fox: 'spirit_fox',
  crane: 'spirit_crane',
  dragon: 'spirit_dragon',
  flood_dragon: 'spirit_dragon',
  tortoise: 'spirit_turtle',
  xuanwu: 'spirit_turtle',
  white_lion: 'ghost_white_lion',
};

export function getMountSpec(mountId, customColors = null) {
  const canonicalId = MOUNT_ID_ALIASES[mountId] || mountId;
  const base = MOUNT_BEAST_SPECS[canonicalId] || MOUNT_BEAST_SPECS.jade_qilin;
  if (!customColors) return base;
  return {
    ...base,
    primary: customColors.primary || base.primary,
    secondary: customColors.secondary || base.secondary,
    accent: customColors.accent || base.accent,
    trim: customColors.trim || base.trim,
  };
}

export function bakeMountOrBeastFrame(mountId, dir5 = 'down_side', frame = 'idle_0', customColors = null, pixelScale = 2) {
  const spec = getMountSpec(mountId, customColors);
  const safeDir = CANONICAL_DIRS.includes(dir5) ? dir5 : 'down_side';
  const safeFrame = MOUNT_ANIM_FRAMES.includes(frame) ? frame : 'idle_0';
  const key = `${spec.id}|${spec.primary}|${spec.accent}|${safeDir}|${safeFrame}|${pixelScale}`;
  if (MOUNT_FRAME_CACHE.has(key)) return MOUNT_FRAME_CACHE.get(key);

  const u = new PixelGrid(72, 56);
  const o = new PixelGrid(72, 56);
  let socket = { dx: 0, dy: -8, riderScale: 0.94 };

  if (spec.family === 'scooter') socket = paintScooter(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'chopper') socket = paintChopper(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'sword') socket = paintFlyingSword(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'crane') socket = paintCrane(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'dragon') socket = paintSkyDragon(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'turtle') socket = paintSpiritTurtle(u, o, spec, safeDir, safeFrame);
  else socket = paintQuadrupedMythBeast(u, o, spec, safeDir, safeFrame);

  u.autoOutline('#090D16');
  o.autoOutline('#090D16');

  const fullGrid = new PixelGrid(72, 56);
  const flashGrid = new PixelGrid(72, 56);
  const ghostGrid = new PixelGrid(72, 56);
  const ghostCol = spec.accent || '#38BDF8';
  for (let gy = 0; gy < 56; gy++) {
    for (let gx = 0; gx < 72; gx++) {
      const cO = o.get(gx, gy);
      const cU = u.get(gx, gy);
      const c = cO || cU;
      if (c) {
        fullGrid.set(gx, gy, c);
        flashGrid.set(gx, gy, '#FFFFFF');
        if (((gx + gy) & 1) === 0) {
          ghostGrid.set(gx, gy, ghostCol);
        }
      }
    }
  }

  const underlayCanvas = u.toCanvas(pixelScale);
  const overlayCanvas = o.toCanvas(pixelScale);
  const fullCanvas = fullGrid.toCanvas(pixelScale);
  const flashCanvas = flashGrid.toCanvas(pixelScale);
  const ghostCanvas = ghostGrid.toCanvas(pixelScale);

  const baked = {
    spec,
    underlayCanvas,
    overlayCanvas,
    fullCanvas,
    flashCanvas,
    ghostCanvas,
    saddleSocket: {
      dx: socket.dx * pixelScale,
      dy: socket.dy * pixelScale,
      riderScale: socket.riderScale ?? 0.94,
      riderMode: spec.riderMode,
    },
  };
  MOUNT_FRAME_CACHE.set(key, baked);
  return baked;
}

/**
 * Composites Adaptive 8-Way Mount Underlay + Matched Rider Pose + Mount Foreground Overlay
 * onto a single pixel-locked billboard canvas (default 168x168), including dash/ram afterimages!
 */
export function renderMountedCompositeToCanvas(ctx, canvasSize, mountCfg, riderRig, {
  vx = 0,
  vy = 0,
  facingAngle = 0,
  time = 0,
  sprinting = false,
  fidgetActive = false,
  hitFlash = false,
  isFever = false,
} = {}) {
  const mountId = typeof mountCfg === 'string' ? mountCfg : (mountCfg?.id || 'jade_qilin');
  const dirInfo = resolveMount8Dir(vx, vy, facingAngle);
  const speed = Math.hypot(vx, vy);
  const frameName = selectMountAnimFrame(time, { speed, sprinting, fidgetActive });
  const baked = bakeMountOrBeastFrame(mountId, dirInfo.dir5, frameName, mountCfg?.colors || null, 2);

  ctx.clearRect(0, 0, canvasSize, canvasSize);
  const cx = Math.round(canvasSize * 0.5);
  const groundY = Math.round(canvasSize - 10);
  const mw = baked.underlayCanvas.width;
  const mh = baked.underlayCanvas.height;
  const mountDrawX = -Math.round(mw * 0.5);
  const mountDrawY = -Math.round(mh * (49 / 56));

  // 1. Authentic 16-Bit Checkerboard-Dithered Pixel Sprint Afterimage Ghosts (100% alpha-cutout safe!)
  if (sprinting && !hitFlash) {
    for (let gIdx = 2; gIdx >= 1; gIdx--) {
      const trailDx = -dirInfo.flipX * gIdx * 10;
      const trailDy = gIdx * 1;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(cx + trailDx, groundY + trailDy);
      ctx.scale(dirInfo.flipX, 1);
      ctx.drawImage(baked.ghostCanvas, mountDrawX, mountDrawY, mw, mh);
      ctx.restore();
    }
  }

  // 2. Mount Underlay (chassis/body/far wings/saddle behind rider)
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, groundY);
  ctx.scale(dirInfo.flipX, 1);
  ctx.drawImage(hitFlash ? baked.flashCanvas : baked.underlayCanvas, mountDrawX, mountDrawY, mw, mh);
  ctx.restore();

  // 3. Rider Rig at exact per-direction SaddleSocket with matched riding pose family!
  const sock = baked.saddleSocket;
  const riderX = cx + sock.dx * dirInfo.flipX;
  const riderY = groundY + sock.dy;
  riderRig.render(ctx, riderX, riderY, {
    facing: dirInfo.riderFacing,
    viewDir: dirInfo.riderViewDir,
    hitFlash,
    scaleMult: sock.riderScale,
    isFever,
  });

  // 4. Mount Foreground Overlay (near handlebars, front fairing, beast head/antlers, near flapping wing)
  if (!hitFlash) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, groundY);
    ctx.scale(dirInfo.flipX, 1);
    ctx.drawImage(baked.overlayCanvas, mountDrawX, mountDrawY, mw, mh);
    ctx.restore();
  }

  return { dirInfo, frameName, spec: baked.spec };
}

// ==================== THREE.JS STANDALONE 8-WAY 2D PIXEL BILLBOARD GROUP ====================

let _sharedQuadGeo = null;
let _sharedShadowGeo = null;
let _sharedRingGeo = null;

function getStandaloneTexture(THREE, mountId, dir5, frame, customColors = null) {
  const key = `${mountId}|${customColors?.primary || ''}|${dir5}|${frame}`;
  if (STANDALONE_TEX_CACHE.has(key)) return STANDALONE_TEX_CACHE.get(key);
  const baked = bakeMountOrBeastFrame(mountId, dir5, frame, customColors, 2);
  const tex = new THREE.CanvasTexture(baked.fullCanvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  STANDALONE_TEX_CACHE.set(key, tex);
  return tex;
}

export function markMountBeastTexturesNeedsUpdate() {
  for (const tex of STANDALONE_TEX_CACHE.values()) {
    tex.needsUpdate = true;
  }
}

export function buildPixelMountOrBeastGroup(THREE, mountId, {
  accentHex = null,
  customColors = null,
  scale = 1.0,
  initialYaw = 0.6,
  showPromptRing = false,
} = {}) {
  const spec = getMountSpec(mountId, customColors);
  const group = new THREE.Group();

  if (!_sharedQuadGeo) {
    _sharedQuadGeo = new THREE.PlaneGeometry(1, 1);
    _sharedQuadGeo.translate(0, 0.48, 0);
    _sharedShadowGeo = new THREE.CircleGeometry(0.62, 16);
    _sharedShadowGeo.rotateX(-Math.PI / 2);
    _sharedRingGeo = new THREE.RingGeometry(0.66, 0.78, 20);
    _sharedRingGeo.rotateX(-Math.PI / 2);
  }

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x060a12,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(_sharedShadowGeo, shadowMat);
  shadow.position.y = 0.015;
  shadow.scale.set(spec.worldW * 0.65 * scale, 1, spec.worldW * 0.38 * scale);
  group.add(shadow);

  let ring = null;
  if (showPromptRing || spec.hoverBase > 0.05) {
    const ringCol = accentHex || parseInt((spec.accent || '#38BDF8').slice(1), 16);
    const ringMat = new THREE.MeshBasicMaterial({
      color: ringCol,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    ring = new THREE.Mesh(_sharedRingGeo, ringMat);
    ring.position.y = 0.025;
    ring.scale.setScalar(scale * 0.95);
    group.add(ring);
  }

  const dirInfo = resolveMount8Dir(Math.cos(initialYaw), Math.sin(initialYaw), initialYaw);
  const initTex = getStandaloneTexture(THREE, spec.id, dirInfo.dir5, 'idle_0', customColors);
  const mat = new THREE.MeshBasicMaterial({
    map: initTex,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
  });

  const billboard = new THREE.Mesh(_sharedQuadGeo, mat);
  const baseW = spec.worldW * scale;
  const baseH = spec.worldH * scale;
  billboard.scale.set(baseW * dirInfo.flipX, baseH, 1);
  billboard.position.y = spec.hoverBase * scale;
  // Match HD-2D 0-deg front oblique camera pitch (-0.62 rad) & crisp alpha-cutout shadow
  billboard.rotation.x = -0.62;
  billboard.castShadow = true;
  group.add(billboard);

  group.userData = {
    isPixelMountBeast: true,
    THREE,
    mountId: spec.id,
    spec,
    customColors,
    scale,
    baseW,
    baseH,
    billboard,
    mat,
    shadow,
    ring,
    facingYaw: initialYaw,
    fidgetSeed: Math.random() * 10,
  };
  return group;
}

export function animatePixelMountOrBeastGroup(group, time, {
  moving = false,
  speed = 0,
  vx = 0,
  vy = 0,
  yaw = null,
  sprinting = false,
  cameraPitch = -0.62,
} = {}) {
  const ud = group?.userData;
  if (!ud?.isPixelMountBeast) return;

  const effSpeed = speed || (moving ? 140 : 0);
  if (Math.hypot(vx, vy) > 4) {
    ud.facingYaw = Math.atan2(vy, vx);
  } else if (typeof yaw === 'number') {
    ud.facingYaw = yaw;
  }

  // Periodic organic idle fidgets (every ~5.5s, plays 1.1s roar/preen/rev/tail-fan!)
  const fidgetCycle = (time + ud.fidgetSeed) % 5.6;
  const fidgetActive = effSpeed < 20 && fidgetCycle > 4.45;
  const dirInfo = resolveMount8Dir(Math.cos(ud.facingYaw), Math.sin(ud.facingYaw), ud.facingYaw);
  const frameName = selectMountAnimFrame(time + ud.fidgetSeed * 0.3, {
    speed: effSpeed,
    sprinting,
    fidgetActive,
  });

  const nextTex = getStandaloneTexture(ud.THREE, ud.mountId, dirInfo.dir5, frameName, ud.customColors);
  if (ud.mat.map !== nextTex) {
    ud.mat.map = nextTex;
    ud.mat.needsUpdate = true;
  }

  // Juicy squash-and-stretch + hover bob + sprint lean!
  const hoverBob = ud.spec.hoverBase > 0.02
    ? Math.sin(time * 3.4 + ud.fidgetSeed) * 0.08
    : 0;
  const gallopHop = effSpeed > 20
    ? Math.abs(Math.sin(time * (sprinting ? 14 : 9.5))) * (ud.spec.family === 'scooter' || ud.spec.family === 'chopper' ? 0.025 : 0.09)
    : 0;
  const fidgetSquash = fidgetActive
    ? Math.sin((fidgetCycle - 4.45) * Math.PI * 2.2) * 0.09
    : Math.sin(time * 2.8 + ud.fidgetSeed) * 0.02;

  const sx = 1.0 - fidgetSquash * 0.6 + (sprinting ? 0.08 : 0);
  const sy = 1.0 + fidgetSquash - (sprinting ? 0.05 : 0);

  ud.billboard.scale.set(ud.baseW * sx * dirInfo.flipX, ud.baseH * sy, 1);
  ud.billboard.position.y = ud.spec.hoverBase * ud.scale + hoverBob + gallopHop;
  ud.billboard.rotation.x = cameraPitch;
  ud.billboard.rotation.z = effSpeed > 20 ? -dirInfo.flipX * Math.min(0.12, effSpeed * 0.00032) : 0;

  // Important: keep group rotation un-spun because 8-way direction is baked in pixel art!
  group.rotation.y = 0;

  if (ud.ring) {
    ud.ring.rotation.z = time * 1.1;
    ud.ring.material.opacity = 0.34 + Math.sin(time * 4 + ud.fidgetSeed) * 0.14;
  }
  if (ud.shadow) {
    const shScale = Math.max(0.72, 1 - (hoverBob + gallopHop) * 0.65);
    ud.shadow.scale.set(ud.spec.worldW * 0.65 * ud.scale * shScale, 1, ud.spec.worldW * 0.38 * ud.scale * shScale);
  }
}
