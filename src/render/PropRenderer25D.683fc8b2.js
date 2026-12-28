/**
 * PropRenderer25D — 都市/修仙/规则怪谈 2.5D 可破坏像素道具、残骸贴花与行人渲染
 */

import { drawCar25D, drawScooter25D } from './VehicleRenderer25D.08f52b7d.js';

/** Renders a destructible 2.5D pixel prop with multi-stage damage & hit shake. */
export function renderProp25D(ctx, p, timeSec, foliage) {
  if (!p.alive || p.broken) return;
  if (p.kind === 'tree' || p.kind === 'bush') {
    foliage?.renderTreeOrBush(ctx, p, timeSec);
    return;
  }
  const shakeX = p.hitShake > 0 ? Math.round(Math.sin(timeSec * 90) * p.hitShake * 4) : 0;
  const x = Math.round(p.x / 2) * 2 + shakeX;
  const y = Math.round(p.y / 2) * 2;
  const damaged = p.damageStage >= 1;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Oblique grounded cast shadow (cars & motorcycles draw their own tailored 3/4 shadows)
  if (p.kind !== 'car' && p.kind !== 'scooter') {
    ctx.fillStyle = 'rgba(9, 13, 22, 0.36)';
    ctx.fillRect(x - Math.round(p.w * 0.48), y - 6, Math.round(p.w * 0.98), 14);
  }

  switch (p.kind) {
    case 'car':
      drawCar25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'scooter':
      drawScooter25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'vending':
      _drawVending25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'streetlamp':
      _drawStreetlamp25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'hydrant':
      _drawHydrant25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'banquet':
      _drawBanquet25D(ctx, x, y, p, damaged);
      break;
    case 'shared_bike_row':
      _drawSharedBikeRow25D(ctx, x, y, p, damaged);
      break;
    case 'spirit_crystal':
      _drawSpiritCrystal25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'cave_grotto':
      _drawCaveGrotto25D(ctx, x, y, p, timeSec);
      break;
    case 'jade_pavilion':
      _drawJadePavilion25D(ctx, x, y, p, timeSec);
      break;
    case 'cauldron':
      _drawCauldron25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'sword_rack':
      _drawSwordRack25D(ctx, x, y, p, damaged);
      break;
    case 'incense_burner':
      _drawIncenseBurner25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'stone_lantern':
      _drawStoneLantern25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'spirit_stele':
      _drawSpiritStele25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'zoo_cage':
      _drawZooCage25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'rule_board':
      _drawRuleBoard25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'shelf':
      _drawShelf25D(ctx, x, y, p, damaged);
      break;
    case 'freezer':
      _drawFreezer25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'counter':
      _drawCounter25D(ctx, x, y, p, damaged, timeSec);
      break;
    case 'mailbox':
      _drawMailbox25D(ctx, x, y, p, damaged);
      break;
    default:
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(x - 16, y - 24, 32, 24);
  }

  if (p.hitFlash > 0) {
    ctx.globalAlpha = Math.min(0.65, p.hitFlash * 4.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - Math.round(p.w * 0.48), y - p.h + 4, Math.round(p.w * 0.96), p.h - 4);
  }

  if (p.hp < p.maxHp) {
    const bw = 42;
    const bx = x - bw / 2;
    const by = y - p.h - 8;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#090D16';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = p.hp / p.maxHp > 0.45 ? '#FACC15' : '#EF4444';
    ctx.fillRect(bx, by, Math.max(2, Math.round(bw * (p.hp / p.maxHp))), 4);
  }

  ctx.restore();
}

function _drawVending25D(ctx, x, y, p, damaged, timeSec) {
  const left = x - 16;
  const top = y - 48;
  // 3/4 oblique right side depth return (6px)
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left - 2, top - 2, 42, 52);
  // Side shaded panel
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(left + 32, top + 2, 6, 46);
  // Top bevel
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(left, top, 36, 6);
  // Front body
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(left, top + 6, 32, 42);
  ctx.fillStyle = p.color || '#38BDF8';
  ctx.fillRect(left, top + 6, 32, 8);
  const flicker = damaged && Math.floor(timeSec * 12) % 3 === 0;
  ctx.fillStyle = flicker ? '#1E293B' : '#090D16';
  ctx.fillRect(left + 4, top + 16, 20, 22);
  if (!flicker) {
    const cans = ['#EF4444', '#FACC15', '#22C55E', '#38BDF8'];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = cans[(r + c) % cans.length];
        ctx.fillRect(left + 6 + c * 4, top + 18 + r * 6, 2, 4);
      }
    }
  }
  ctx.fillStyle = '#334155';
  ctx.fillRect(left + 4, top + 40, 24, 6);
}

function _drawStreetlamp25D(ctx, x, y, p, damaged, timeSec) {
  const lean = damaged ? 8 : 0;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 8, y - 12, 16, 12);
  ctx.fillStyle = '#475569';
  ctx.fillRect(x - 6, y - 10, 12, 8);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(x - 4, y - 10, 4, 6);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 4 + Math.round(lean * 0.4), y - 80, 8, 70);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x - 2 + Math.round(lean * 0.4), y - 78, 4, 68);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 12 + lean, y - 86, 24, 10);
  ctx.fillStyle = '#475569';
  ctx.fillRect(x - 10 + lean, y - 84, 20, 6);
  const lit = !damaged || Math.floor(timeSec * 9) % 2 === 0;
  if (lit) {
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(x - 8 + lean, y - 78, 16, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - 4 + lean, y - 76, 8, 2);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.16)';
    ctx.fillRect(x - 32, y - 12, 64, 22);
  }
}

function _drawHydrant25D(ctx, x, y, p, damaged, timeSec) {
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 8, y - 24, 16, 24);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(x - 6, y - 22, 12, 20);
  ctx.fillStyle = '#F87171';
  ctx.fillRect(x - 4, y - 20, 4, 16);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(x - 10, y - 16, 4, 4);
  ctx.fillRect(x + 6, y - 16, 4, 4);
  if (damaged) {
    const h = 14 + Math.round(Math.sin(timeSec * 24) * 6);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(x - 2, y - 24 - h, 4, h);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(x - 6, y - 24 - h, 12, 4);
  }
}

function _drawBanquet25D(ctx, x, y, p, damaged) {
  const left = x - 32;
  const top = y - 28;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left - 2, top - 2, 68, 30);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(left, top, 64, 14);
  ctx.fillStyle = p.cloth || '#B91C1C';
  ctx.fillRect(left, top + 12, 64, 14);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(left, top + 12, 64, 2);
  if (!damaged) {
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(left + 10, top + 4, 8, 6);
    ctx.fillRect(left + 44, top + 4, 8, 6);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(left + 28, top + 2, 6, 8);
  } else {
    ctx.fillStyle = '#7F1D1D';
    ctx.fillRect(left + 18, top + 4, 24, 4);
  }
}

function _drawSharedBikeRow25D(ctx, x, y, p, damaged) {
  const left = x - 56;
  const cols = ['#FACC15', '#FACC15', '#38BDF8', '#38BDF8', '#FACC15'];
  for (let i = 0; i < 5; i++) {
    const bx = left + i * 24;
    const by = y - 6;
    const tilt = damaged ? (i >= 1 ? 6 + i * 2 : 2) : 0;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.32)';
    ctx.fillRect(bx - 6, by + 2, 20, 4);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(bx - 6 + tilt, by - 10, 8, 10);
    ctx.fillRect(bx + 6 + tilt, by - 10, 8, 10);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(bx - 4 + tilt, by - 8, 4, 6);
    ctx.fillRect(bx + 8 + tilt, by - 8, 4, 6);
    ctx.fillStyle = cols[i];
    ctx.fillRect(bx - 2 + tilt, by - 16, 12, 4);
    ctx.fillRect(bx + 2 + tilt, by - 22, 4, 10);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(bx - 4 + tilt, by - 20, 6, 3);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(bx + 6 + tilt, by - 22, 6, 6);
  }
}

// ==================== XIANXIA EXCLUSIVE 2.5D PROPS ====================
function _drawSpiritCrystal25D(ctx, x, y, p, damaged, timeSec) {
  const col = p.color || '#38BDF8';
  const hi = col === '#FACC15' ? '#FEF08A' : '#E0F2FE';
  const pulse = 0.24 + Math.sin(timeSec * 4.5 + x * 0.01) * 0.1;
  ctx.fillStyle = col === '#FACC15' ? `rgba(250, 204, 21, ${pulse})` : `rgba(56, 189, 248, ${pulse})`;
  ctx.fillRect(x - 26, y - 10, 52, 14);
  const shards = [
    { dx: -16, w: 12, h: damaged ? 22 : 34 },
    { dx: -4, w: 16, h: damaged ? 32 : 52 },
    { dx: 10, w: 12, h: damaged ? 20 : 38 },
  ];
  for (const s of shards) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x + s.dx - 2, y - s.h - 2, s.w + 4, s.h + 2);
    ctx.fillStyle = col;
    ctx.fillRect(x + s.dx, y - s.h, s.w, s.h);
    ctx.fillStyle = hi;
    ctx.fillRect(x + s.dx + 2, y - s.h + 2, Math.max(2, Math.floor(s.w * 0.4)), s.h - 6);
  }
}

function _drawCaveGrotto25D(ctx, x, y, p, timeSec) {
  const left = x - 64;
  const top = y - 96;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left - 2, top + 14, 132, 84);
  ctx.fillRect(left + 12, top, 104, 24);
  ctx.fillStyle = '#475569';
  ctx.fillRect(left, top + 16, 128, 80);
  ctx.fillRect(left + 14, top + 2, 100, 20);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(left + 6, top + 18, 44, 30);
  ctx.fillRect(left + 74, top + 12, 42, 34);
  ctx.fillStyle = '#15803D';
  ctx.fillRect(left + 10, top, 108, 12);
  ctx.fillStyle = '#4ADE80';
  ctx.fillRect(left + 18, top + 2, 76, 4);
  ctx.fillStyle = '#050811';
  ctx.fillRect(x - 28, y - 54, 56, 54);
  ctx.fillRect(x - 22, y - 64, 44, 12);
  const mist = 0.22 + Math.sin(timeSec * 3.2) * 0.1;
  ctx.fillStyle = `rgba(94, 234, 212, ${mist})`;
  ctx.fillRect(x - 18, y - 46, 36, 42);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(x - 42, y - 26, 10, 26);
  ctx.fillStyle = '#E0F2FE';
  ctx.fillRect(x - 40, y - 24, 4, 20);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(x + 32, y - 24, 10, 24);
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(x + 34, y - 22, 4, 18);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 24, y - 78, 48, 14);
  ctx.fillStyle = '#1E3A5F';
  ctx.fillRect(x - 22, y - 76, 44, 10);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(x - 16, y - 72, 32, 2);
}

function _drawJadePavilion25D(ctx, x, y, p, timeSec) {
  const left = x - 60;
  const top = y - 100;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left - 2, y - 16, 124, 18);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(left, y - 14, 120, 14);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(left, y - 6, 120, 6);
  ctx.fillStyle = '#451A03';
  ctx.fillRect(left + 12, y - 56, 96, 42);
  ctx.fillStyle = '#FDE68A';
  ctx.globalAlpha = 0.45 + Math.sin(timeSec * 3) * 0.08;
  ctx.fillRect(left + 20, y - 52, 80, 34);
  ctx.globalAlpha = 1;
  for (const px of [left + 12, left + 40, left + 74, left + 102]) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(px - 1, y - 58, 8, 44);
    ctx.fillStyle = '#B91C1C';
    ctx.fillRect(px, y - 56, 6, 42);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(px, y - 56, 6, 4);
  }
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left - 10, top + 34, 140, 14);
  ctx.fillRect(left + 4, top + 14, 112, 22);
  ctx.fillRect(left + 22, top + 2, 76, 14);
  ctx.fillStyle = '#0F766E';
  ctx.fillRect(left - 8, top + 36, 136, 10);
  ctx.fillRect(left + 6, top + 16, 108, 18);
  ctx.fillRect(left + 24, top + 4, 72, 12);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(left - 12, top + 32, 10, 4);
  ctx.fillRect(left + 122, top + 32, 10, 4);
  ctx.fillRect(left + 28, top, 64, 4);
  const sway = Math.round(Math.sin(timeSec * 3.5) * 2);
  for (const lx of [left + 4, left + 110]) {
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(lx + sway, top + 48, 6, 10);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(lx + 2 + sway, top + 50, 2, 6);
  }
}

function _drawCauldron25D(ctx, x, y, p, damaged, timeSec) {
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 22, y - 14, 10, 14);
  ctx.fillRect(x + 12, y - 14, 10, 14);
  ctx.fillRect(x - 4, y - 10, 8, 12);
  ctx.fillStyle = '#78350F';
  ctx.fillRect(x - 20, y - 12, 6, 10);
  ctx.fillRect(x + 14, y - 12, 6, 10);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 26, y - 50, 52, 40);
  ctx.fillStyle = '#92400E';
  ctx.fillRect(x - 24, y - 48, 48, 36);
  ctx.fillStyle = '#B45309';
  ctx.fillRect(x - 20, y - 46, 26, 28);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(x - 16, y - 44, 6, 20);
  ctx.fillRect(x - 24, y - 34, 48, 4);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 32, y - 46, 8, 12);
  ctx.fillRect(x + 24, y - 46, 8, 12);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(x - 30, y - 44, 4, 8);
  ctx.fillRect(x + 26, y - 44, 4, 8);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 22, y - 56, 44, 8);
  ctx.fillStyle = '#D97706';
  ctx.fillRect(x - 20, y - 54, 40, 4);
  const flick = Math.floor(timeSec * 8) % 2;
  ctx.fillStyle = damaged ? '#F97316' : '#38BDF8';
  ctx.fillRect(x - 12, y - 62 - flick * 2, 24, 8 + flick * 2);
  ctx.fillStyle = '#E0F2FE';
  ctx.fillRect(x - 6, y - 60, 12, 4);
}

function _drawSwordRack25D(ctx, x, y, p, damaged) {
  const left = x - 28;
  const top = y - 46;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left, top + 6, 8, 40);
  ctx.fillRect(left + 48, top + 6, 8, 40);
  ctx.fillRect(left + 4, top + 14, 48, 6);
  ctx.fillRect(left + 4, top + 30, 48, 6);
  ctx.fillStyle = '#78350F';
  ctx.fillRect(left + 2, top + 8, 4, 36);
  ctx.fillRect(left + 50, top + 8, 4, 36);
  ctx.fillStyle = '#B45309';
  ctx.fillRect(left + 6, top + 16, 44, 2);
  ctx.fillRect(left + 6, top + 32, 44, 2);
  const count = damaged ? 2 : 3;
  for (let i = 0; i < count; i++) {
    const sx = left + 12 + i * 16;
    ctx.fillStyle = '#090D16';
    ctx.fillRect(sx - 2, top - 4, 6, 40);
    ctx.fillStyle = i === 1 ? '#38BDF8' : '#E2E8F0';
    ctx.fillRect(sx, top - 2, 2, 28);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(sx - 4, top + 24, 10, 4);
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(sx, top + 28, 2, 8);
  }
}

function _drawIncenseBurner25D(ctx, x, y, p, damaged, timeSec) {
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 24, y - 42, 48, 36);
  ctx.fillRect(x - 16, y - 8, 32, 8);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(x - 22, y - 40, 44, 32);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(x - 20, y - 38, 24, 24);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(x - 14, y - 28, 28, 6);
  for (let i = -1; i <= 1; i++) {
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(x + i * 8 - 1, y - 54, 2, 14);
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(x + i * 8 - 1, y - 56, 2, 2);
  }
  const sy = Math.floor((timeSec * 18) % 14);
  ctx.fillStyle = damaged ? 'rgba(251, 146, 60, 0.7)' : 'rgba(226, 232, 240, 0.65)';
  ctx.fillRect(x - 4, y - 64 - sy, 8, 6);
}

function _drawStoneLantern25D(ctx, x, y, p, damaged, timeSec) {
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 10, y - 14, 20, 14);
  ctx.fillRect(x - 6, y - 42, 12, 30);
  ctx.fillRect(x - 12, y - 56, 24, 16);
  ctx.fillRect(x - 16, y - 62, 32, 8);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(x - 8, y - 12, 16, 10);
  ctx.fillRect(x - 4, y - 40, 8, 28);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(x - 14, y - 60, 28, 4);
  const lit = !damaged || Math.floor(timeSec * 8) % 2 === 0;
  ctx.fillStyle = lit ? '#FEF08A' : '#334155';
  ctx.fillRect(x - 8, y - 52, 16, 10);
  if (lit) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - 4, y - 50, 8, 6);
  }
}

function _drawSpiritStele25D(ctx, x, y, p, damaged, timeSec) {
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 22, y - 14, 44, 14);
  ctx.fillRect(x - 18, y - 82, 36, 70);
  ctx.fillStyle = '#475569';
  ctx.fillRect(x - 20, y - 12, 40, 10);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(x - 16, y - 80, 32, 66);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(x - 14, y - 78, 12, 62);
  const glow = 0.65 + Math.sin(timeSec * 4) * 0.35;
  ctx.fillStyle = damaged ? '#F43F5E' : `rgba(56, 189, 248, ${glow})`;
  for (let ry = y - 70; ry <= y - 26; ry += 10) {
    ctx.fillRect(x - 6, ry, 12, 4);
    ctx.fillRect(x - 2, ry - 2, 4, 8);
  }
}

// ==================== HORROR EXCLUSIVE 2.5D PROPS ====================
function _drawZooCage25D(ctx, x, y, p, damaged, timeSec) {
  const left = x - 56;
  const top = y - 72;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left - 2, top - 2, 116, 74);
  ctx.fillStyle = '#141B26';
  ctx.fillRect(left + 2, top + 12, 108, 56);
  const blink = Math.floor(timeSec * 1.4) % 5 !== 0;
  if (blink) {
    const eyeCol = p.eyeColor || '#F43F5E';
    ctx.fillStyle = eyeCol;
    ctx.fillRect(x - 12, top + 34, 6, 4);
    ctx.fillRect(x + 6, top + 34, 6, 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - 10, top + 34, 2, 2);
    ctx.fillRect(x + 8, top + 34, 2, 2);
  }
  ctx.fillStyle = '#334155';
  ctx.fillRect(left, top, 112, 12);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(left + 2, top + 2, 108, 4);
  for (let bx = left + 8; bx <= left + 104; bx += 12) {
    const bend = damaged && Math.abs(bx - x) < 20 ? 4 : 0;
    ctx.fillStyle = '#475569';
    ctx.fillRect(bx + bend, top + 12, 4, 56);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(bx + bend, top + 12, 2, 56);
  }
  ctx.fillStyle = '#475569';
  ctx.fillRect(left, y - 10, 112, 10);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(x - 22, top + 2, 44, 8);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 16, top + 4, 32, 4);
}

function _drawRuleBoard25D(ctx, x, y, p, damaged, timeSec) {
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 20, y - 22, 6, 22);
  ctx.fillRect(x + 14, y - 22, 6, 22);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 26, y - 66, 52, 46);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(x - 24, y - 64, 48, 42);
  ctx.fillStyle = '#BE123C';
  ctx.fillRect(x - 24, y - 64, 48, 10);
  const pulse = Math.floor(timeSec * 5) % 2 === 0;
  ctx.fillStyle = pulse ? '#E11D48' : '#9F1239';
  ctx.fillRect(x - 20, y - 50, 38, 4);
  ctx.fillRect(x - 20, y - 42, 30, 4);
  ctx.fillRect(x - 20, y - 34, 36, 4);
  if (damaged) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x - 8, y - 56, 14, 16);
  }
}

function _drawShelf25D(ctx, x, y, p, damaged) {
  const left = x - 54;
  const top = y - 64;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left - 2, top - 2, 112, 66);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(left, top, 108, 10);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(left + 2, top + 2, 104, 4);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(left + 2, top + 10, 104, 50);
  const goods = ['#EF4444', '#FACC15', '#38BDF8', '#22C55E', '#F97316', '#A855F7'];
  for (let r = 0; r < 3; r++) {
    const ry = top + 14 + r * 15;
    ctx.fillStyle = '#64748B';
    ctx.fillRect(left + 2, ry + 10, 104, 3);
    for (let c = 0; c < 10; c++) {
      if (damaged && (r + c) % 3 === 0) continue;
      ctx.fillStyle = goods[(r * 3 + c) % goods.length];
      ctx.fillRect(left + 6 + c * 10, ry + 2, 6, 8);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(left + 6 + c * 10, ry + 2, 6, 2);
    }
  }
}

function _drawFreezer25D(ctx, x, y, p, damaged, timeSec) {
  const left = x - 46;
  const top = y - 44;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left - 2, top - 2, 96, 46);
  ctx.fillStyle = '#BAE6FD';
  ctx.fillRect(left, top, 92, 20);
  ctx.fillStyle = '#E0F2FE';
  ctx.fillRect(left + 4, top + 4, 38, 12);
  ctx.fillRect(left + 48, top + 4, 38, 12);
  ctx.fillStyle = '#0284C7';
  ctx.fillRect(left + 44, top + 2, 4, 16);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(left, top + 20, 92, 22);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(left, top + 34, 92, 8);
  const flick = Math.floor(timeSec * 6) % 2 === 0;
  ctx.fillStyle = damaged && flick ? '#F43F5E' : '#38BDF8';
  ctx.fillRect(left + 6, top + 24, 80, 4);
}

function _drawCounter25D(ctx, x, y, p, damaged, timeSec) {
  const left = x - 52;
  const top = y - 46;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left - 2, top + 12, 108, 36);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(left, top + 14, 104, 12);
  ctx.fillStyle = '#334155';
  ctx.fillRect(left, top + 26, 104, 20);
  ctx.fillStyle = '#F43F5E';
  ctx.fillRect(left, top + 26, 104, 4);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left + 16, top, 28, 20);
  ctx.fillStyle = '#475569';
  ctx.fillRect(left + 18, top + 2, 24, 16);
  ctx.fillStyle = (!damaged || Math.floor(timeSec * 10) % 2 === 0) ? '#22D3EE' : '#F43F5E';
  ctx.fillRect(left + 20, top + 4, 18, 8);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(left + 60, top + 16, 24, 8);
  ctx.fillStyle = '#F43F5E';
  ctx.fillRect(left + 64, top + 18, 16, 2);
}

function _drawMailbox25D(ctx, x, y, p, damaged) {
  const left = x - 26;
  const top = y - 52;
  ctx.fillStyle = '#090D16';
  ctx.fillRect(left - 2, top - 2, 56, 54);
  ctx.fillStyle = '#475569';
  ctx.fillRect(left, top, 52, 50);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(left, top, 52, 6);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const bx = left + 4 + c * 16;
      const by = top + 10 + r * 12;
      ctx.fillStyle = (r === 1 && c === 1) ? '#7F1D1D' : '#1E293B';
      ctx.fillRect(bx, by, 12, 8);
      if (!(damaged && r === 0 && c === 2)) {
        ctx.fillStyle = (r === 1 && c === 1) ? '#F43F5E' : '#94A3B8';
        ctx.fillRect(bx + 2, by + 2, 8, 2);
      }
    }
  }
}

export function stampPropWreckageDecal(decalCtx, p) {
  const c = decalCtx;
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  c.save();
  c.imageSmoothingEnabled = false;
  if (p.kind === 'car') {
    c.fillStyle = 'rgba(15, 23, 42, 0.58)';
    c.fillRect(x - 42, y - 16, 84, 24);
    c.fillStyle = '#334155';
    c.fillRect(x - 32, y - 12, 64, 14);
    c.fillStyle = '#94A3B8';
    c.fillRect(x - 24, y - 8, 10, 4);
    c.fillRect(x + 14, y - 6, 12, 4);
    c.fillStyle = '#7DD3FC';
    c.fillRect(x - 38, y + 6, 4, 4);
    c.fillRect(x + 30, y + 8, 4, 4);
  } else if (p.kind === 'tree') {
    c.fillStyle = '#78350F';
    c.fillRect(x - 8, y - 10, 16, 10);
    c.fillStyle = '#D97706';
    c.fillRect(x - 6, y - 10, 12, 4);
    c.fillStyle = (p.palette?.[1]) || '#2E7D32';
    c.fillRect(x - 22, y - 4, 8, 4);
    c.fillRect(x + 14, y - 6, 10, 4);
    c.fillRect(x + 4, y + 4, 8, 4);
  } else if (p.kind === 'cauldron' || p.kind === 'incense_burner') {
    c.fillStyle = 'rgba(15, 23, 42, 0.55)';
    c.fillRect(x - 26, y - 10, 52, 18);
    c.fillStyle = '#B45309';
    c.fillRect(x - 16, y - 6, 12, 6);
    c.fillRect(x + 6, y - 4, 10, 6);
    c.fillStyle = '#38BDF8';
    c.fillRect(x - 4, y - 2, 8, 4);
  } else if (p.kind === 'freezer') {
    c.fillStyle = 'rgba(186, 230, 253, 0.45)';
    c.fillRect(x - 36, y - 12, 72, 20);
    c.fillStyle = '#94A3B8';
    c.fillRect(x - 22, y - 6, 16, 6);
    c.fillRect(x + 10, y - 4, 14, 6);
  } else if (p.kind === 'shelf' || p.kind === 'counter' || p.kind === 'zoo_cage') {
    c.fillStyle = 'rgba(15, 23, 42, 0.48)';
    c.fillRect(x - 38, y - 10, 76, 18);
    c.fillStyle = '#64748B';
    c.fillRect(x - 28, y - 6, 22, 4);
    c.fillRect(x + 8, y - 2, 20, 4);
    c.fillStyle = '#FACC15';
    c.fillRect(x - 12, y + 2, 6, 4);
  } else if (p.kind === 'hydrant') {
    c.fillStyle = 'rgba(56, 189, 248, 0.45)';
    c.fillRect(x - 20, y - 6, 40, 14);
    c.fillStyle = '#DC2626';
    c.fillRect(x - 6, y - 4, 8, 6);
  } else {
    c.fillStyle = 'rgba(15, 23, 42, 0.42)';
    c.fillRect(x - 20, y - 6, 40, 12);
    c.fillStyle = '#94A3B8';
    c.fillRect(x - 14, y - 4, 8, 4);
    c.fillRect(x + 6, y - 2, 10, 4);
  }
  c.restore();
}

export function renderPedestrian25D(ctx, ped, timeSec) {
  const x = Math.round(ped.x);
  const y = Math.round(ped.y);
  const speed = Math.hypot(ped.vx, ped.vy);
  const step = speed > 4 ? Math.sin(timeSec * (ped.panicTimer > 0 ? 18 : 9) + ped.animPhase) : 0;
  const bob = Math.abs(step) > 0.5 ? -2 : 0;
  const o = ped.outfit;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(x - 8, y - 2, 16, 6);

  const legOff = Math.round(step * 3);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 6, y - 10 + legOff, 5, 10);
  ctx.fillRect(x + 1, y - 10 - legOff, 5, 10);
  ctx.fillStyle = o.pants;
  ctx.fillRect(x - 5, y - 9 + legOff, 3, 8);
  ctx.fillRect(x + 2, y - 9 - legOff, 3, 8);

  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 7, y - 22 + bob, 14, 14);
  ctx.fillStyle = o.shirt;
  ctx.fillRect(x - 5, y - 20 + bob, 10, 10);

  ctx.fillStyle = o.skin;
  if (ped.panicTimer > 0) {
    ctx.fillRect(x - 9, y - 26 + bob, 3, 8);
    ctx.fillRect(x + 6, y - 26 + bob, 3, 8);
  } else {
    ctx.fillRect(x - 8, y - 18 + bob - legOff, 3, 7);
    ctx.fillRect(x + 5, y - 18 + bob + legOff, 3, 7);
  }

  ctx.fillStyle = '#090D16';
  ctx.fillRect(x - 6, y - 34 + bob, 12, 12);
  ctx.fillStyle = o.skin;
  ctx.fillRect(x - 4, y - 30 + bob, 8, 8);
  ctx.fillStyle = o.hair;
  ctx.fillRect(x - 5, y - 33 + bob, 10, 4);
  ctx.fillStyle = '#090D16';
  const eyeShift = ped.facing >= 0 ? 1 : -1;
  ctx.fillRect(x - 2 + eyeShift, y - 27 + bob, 2, 2);
  ctx.fillRect(x + 2 + eyeShift, y - 27 + bob, 2, 2);

  if (ped.panicTimer > 0 && ped.bubble) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - 9, y - 48 + bob, 18, 12);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x - 10, y - 49 + bob, 20, 1);
    ctx.fillRect(x - 10, y - 36 + bob, 20, 1);
    ctx.fillStyle = '#EF4444';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ped.bubble, x, y - 42 + bob);
  }

  ctx.restore();
}
