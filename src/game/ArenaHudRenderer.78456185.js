/**
 * ArenaHudRenderer — V32 全面适配 B站 Toy 安全区与动态 HUD 底边界（彻底消除小地图与右上按钮/外挂条重叠！）
 */

import { clamp, dist, ARENA_W, ARENA_H } from './PhysicsCollision.c4551176.js';

export function renderCutsceneLetterbox(ctx, w, h, cutscene) {
  if (!cutscene) return;
  const safeTop = cutscene.safeTop || 0;
  const barH = Math.round(Math.min(54, h * 0.08)) + Math.round(safeTop * 0.35);
  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 13, 0.92)';
  ctx.fillRect(0, 0, w, barH);
  ctx.fillRect(0, h - barH, w, barH);
  ctx.fillStyle = cutscene.color || '#FACC15';
  ctx.fillRect(0, barH - 2, w, 2);
  ctx.fillRect(0, h - barH, w, 2);
  ctx.font = '900 13px "PingFang SC", monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(`REC // ${cutscene.stamp || '高能演出中'}`, 18, barH - 14);
  ctx.restore();
}

export function renderZoneWayfinder(ctx, w, h, camX, camY, engine) {
  if (engine.freeRoamMode || engine.cutscene || engine.finaleDirector?.isActive?.()) return;
  let target = null;
  let bestD = Infinity;
  const safeTop = engine.safeInsets?.top || 12;
  const hudBottom = Math.max(safeTop + 56, engine.hudBottomPx || 104);

  for (const e of engine.enemies) {
    if (e.hp <= 0) continue;
    if (engine.hd2d?.available) {
      const pt = engine.hd2d.projectToScreen(e.x, e.y, 32);
      if (pt.visible && pt.x >= 32 && pt.x <= w - 32 && pt.y >= hudBottom && pt.y <= h - 54) return;
    } else {
      const sx = e.x - camX;
      const sy = e.y - camY;
      if (sx >= 24 && sx <= w - 24 && sy >= 70 && sy <= h - 40) return;
    }
    const d = dist(engine.player.x, engine.player.y, e.x, e.y);
    if (d < bestD) { bestD = d; target = e; }
  }
  if (!target) return;

  const ang = Math.atan2(target.y - engine.player.y, target.x - engine.player.x);
  const padX = Math.max(76, (engine.safeInsets?.left || 10) + 66);
  const minY = Math.min(h * 0.48, hudBottom + 26);
  const maxY = Math.max(minY + 20, h - Math.max(138, (engine.safeInsets?.bottom || 14) + 124));
  const cx = clamp(w * 0.5 + Math.cos(ang) * (w * 0.40), padX, w - padX);
  const cy = clamp(h * 0.5 + Math.sin(ang) * (h * 0.32), minY, maxY);
  const pulse = 1 + 0.10 * Math.sin(engine.elapsed * 8);
  const zone = engine.zones[Math.min(engine.actIndex, Math.max(0, engine.zones.length - 1))];
  const meters = Math.max(1, Math.round(bestD / 32));
  const shortZone = zone?.name?.split('·')[1]?.trim() || zone?.name?.split('·')[0]?.trim() || '片场目标';
  const label = target.isBoss ? `BOSS ${meters}m` : `${shortZone.slice(0, 6)} ${meters}m`;

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(9, 13, 22, 0.90)';
  ctx.strokeStyle = engine.episode?.themeColor || '#FACC15';
  ctx.lineWidth = 2;
  ctx.fillRect(-58, -15, 116, 30);
  ctx.strokeRect(-58, -15, 116, 30);
  ctx.font = '900 11px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = engine.episode?.themeColor || '#FACC15';
  ctx.fillText(label, -6, 4);
  ctx.translate(44, 0);
  ctx.rotate(ang);
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-5, -6);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderMinimap(ctx, viewW, viewH, engine) {
  if (engine.minimapCollapsed || engine.insideBuilding) return;
  const isCompactMobile = viewW <= 760 || viewH <= 540;
  const hasLiveBoss = (engine.enemies || []).some((e) => e.isBoss && e.hp > 0);
  if (isCompactMobile && hasLiveBoss) return;

  const worldW = engine.scene?.worldW || ARENA_W;
  const worldH = engine.scene?.worldH || ARENA_H;
  const safeTop = engine.safeInsets?.top || 12;
  const safeRight = engine.safeInsets?.right || 10;
  const safeBottom = engine.safeInsets?.bottom || 14;
  const hudBottom = Math.max(safeTop + 6, engine.hudBottomPx || (isCompactMobile ? safeTop + 44 : safeTop + 78));

  // Ultra-compact translucent radar on mobile portrait/landscape (<80px) so combat view stays wide open!
  const mw = isCompactMobile ? (viewH <= 440 ? 72 : 82) : 148;
  const mh = Math.round(mw * (worldH / worldW));
  const mx = Math.round(viewW - mw - Math.max(8, safeRight));
  const my = Math.round(hudBottom + 5);

  if (my + mh > viewH - safeBottom - (isCompactMobile ? 118 : 148)) return;

  const sx = mw / worldW;
  const sy = mh / worldH;

  ctx.save();
  ctx.globalAlpha = isCompactMobile ? 0.74 : 0.92;
  ctx.fillStyle = 'rgba(5, 8, 16, 0.72)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = engine.insideBuilding ? '#34D399' : 'rgba(100, 116, 139, 0.75)';
  ctx.lineWidth = isCompactMobile ? 1.5 : 2;
  ctx.strokeRect(mx, my, mw, mh);

  const bp = engine.scene?.activeBlueprint;
  if (bp?.rects) {
    for (const r of bp.rects) {
      if (r.t === 'asphalt' || r.t === 'water_canal' || r.t === 'bagua_plaza') {
        ctx.fillStyle = r.t === 'water_canal'
          ? 'rgba(56, 189, 248, 0.25)'
          : r.t === 'bagua_plaza'
            ? 'rgba(94, 234, 212, 0.16)'
            : 'rgba(100, 116, 139, 0.30)';
        ctx.fillRect(
          Math.round(mx + r.c * 32 * sx),
          Math.round(my + r.r * 32 * sy),
          Math.max(1, Math.round(r.w * 32 * sx)),
          Math.max(1, Math.round(r.h * 32 * sy))
        );
      }
    }
  }

  for (const wp of bp?.waterPools3D || []) {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.34)';
    ctx.fillRect(
      Math.round(mx + wp.x * sx),
      Math.round(my + wp.y * sy),
      Math.max(2, Math.round(wp.w * sx)),
      Math.max(2, Math.round(wp.h * sy))
    );
  }
  for (const pl of bp?.elevatedPlateaus3D || []) {
    ctx.fillStyle = 'rgba(168, 85, 247, 0.24)';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 1;
    const px = Math.round(mx + pl.x * sx);
    const py = Math.round(my + pl.y * sy);
    const pw = Math.max(4, Math.round(pl.w * sx));
    const ph = Math.max(4, Math.round(pl.h * sy));
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeRect(px, py, pw, ph);
  }

  const buildings = engine.scene?.activeBuildings || [];
  for (const b of buildings) {
    const bx = Math.round(mx + b.x * sx);
    const by = Math.round(my + (b.y || 96) * sy);
    const bw = Math.max(4, Math.round((b.w || 320) * sx));
    const bh = Math.max(4, Math.round((b.d || 192) * sy));
    const isCur = engine.insideBuilding?.id === b.id;
    ctx.fillStyle = isCur ? 'rgba(52, 211, 153, 0.65)' : 'rgba(148, 163, 184, 0.45)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = isCur ? '#34D399' : '#94A3B8';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(Math.round(bx + bw * 0.5 - 1), by + bh - 1, 3, 2);
  }

  for (const tr of bp?.treasures3D || []) {
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(mx + tr.x * sx - 1.5, my + tr.y * sy - 1.5, 3, 3);
  }
  for (const bst of bp?.beasts3D || []) {
    if (!bst.patrol) {
      ctx.fillStyle = '#C084FC';
      ctx.fillRect(mx + bst.x * sx - 2, my + bst.y * sy - 2, 4, 4);
    }
  }

  for (const wd of engine.weaponDrops || []) {
    ctx.fillStyle = wd.spec?.color || '#FACC15';
    ctx.fillRect(mx + wd.x * sx - 2, my + wd.y * sy - 2, 4, 4);
  }
  for (const wm of engine.worldMounts || []) {
    ctx.fillStyle = '#34D399';
    ctx.fillRect(mx + wm.x * sx - 2, my + wm.y * sy - 2, 4, 4);
  }

  for (const e of engine.enemies) {
    if (e.hp <= 0) continue;
    if (e.isBoss) {
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(mx + e.x * sx - 3.5, my + e.y * sy - 3.5, 7, 7);
    } else if (e.isElite) {
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(mx + e.x * sx - 2.5, my + e.y * sy - 2.5, 5, 5);
    } else {
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(mx + e.x * sx - 1.5, my + e.y * sy - 1.5, 3, 3);
    }
  }

  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(mx + engine.player.x * sx - 3, my + engine.player.y * sy - 3, 6, 6);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx + engine.player.x * sx - 3, my + engine.player.y * sy - 3, 6, 6);
  ctx.restore();
}
