/**
 * ArenaHudRenderer — V42 全面适配 B站 Toy 安全区、动态 HUD 底边界与三大异构世界雷达/寻路指引
 * - 支持战斗目标 + 三大剧本专属玩法信标（云海市黄金湾闪送单 / 九霄灵草丹鼎藏经塔 / 404电梯与镇魂封条）同屏外寻路；
 * - 小地图精准绘制云海市黄金湾一湾一河、九霄云海六大仙峰浮岛、404公寓与四大独立虚空副本房间边框。
 */

import { clamp, dist, ARENA_W, ARENA_H } from './PhysicsCollision.7e4eee3b.js';
import { getHuangpuRibbon, getSuzhouRibbon, YUYUAN_POND_POLY } from '../data/shanghaiGeography.e518aa23.js';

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
  if (engine.cutscene || engine.finaleDirector?.isActive?.() || engine.insideBuilding) return;
  const safeTop = engine.safeInsets?.top || 12;
  const hudBottom = Math.max(safeTop + 56, engine.hudBottomPx || 104);

  let targetX = null;
  let targetY = null;
  let bestD = Infinity;
  let badgeColor = engine.episode?.themeColor || '#FACC15';
  let label = '';

  if (!engine.freeRoamMode) {
    for (const e of engine.enemies) {
      if (e.hp <= 0) continue;
      if (engine.hd2d?.available) {
        const pt = engine.hd2d.projectToScreen(e.x, e.y, (e.elevationPx || 0) + 32);
        if (pt.visible && pt.x >= 32 && pt.x <= w - 32 && pt.y >= hudBottom && pt.y <= h - 54) return;
      } else {
        const sx = e.x - camX;
        const sy = e.y - camY;
        if (sx >= 24 && sx <= w - 24 && sy >= 70 && sy <= h - 40) return;
      }
      const d = dist(engine.player.x, engine.player.y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        targetX = e.x;
        targetY = e.y;
        const zone = engine.zones[Math.min(engine.actIndex, Math.max(0, engine.zones.length - 1))];
        const meters = Math.max(1, Math.round(bestD / 32));
        const shortZone = zone?.name?.split('·')[1]?.trim() || zone?.name?.split('·')[0]?.trim() || '片场目标';
        label = e.isBoss ? `BOSS ${meters}m` : `${shortZone.slice(0, 6)} ${meters}m`;
      }
    }
  }

  // Fallback to active Story-Driven Gameplay Objective Beacon (Flash Delivery / Pagoda & Alchemy / 404 Seal & Elevator)
  if (targetX === null && engine.seriesGameplay) {
    const markers = engine.seriesGameplay.getScreenMarkers?.() || [];
    for (const mk of markers) {
      if (engine.hd2d?.available) {
        const pt = engine.hd2d.projectToScreen(mk.x, mk.y, mk.zPx || 40);
        if (pt.visible && pt.x >= 36 && pt.x <= w - 36 && pt.y >= hudBottom && pt.y <= h - 54) continue;
      }
      const d = dist(engine.player.x, engine.player.y, mk.x, mk.y);
      if (d < bestD) {
        bestD = d;
        targetX = mk.x;
        targetY = mk.y;
        badgeColor = mk.color || badgeColor;
        const cleanTitle = String(mk.label || '目标').replace(/^\[[^\]]+\]\s*/, '').split('·')[0].trim().slice(0, 6);
        label = `${cleanTitle} ${Math.max(1, Math.round(d / 32))}m`;
      }
    }
  }

  if (targetX === null) return;

  const ang = Math.atan2(targetY - engine.player.y, targetX - engine.player.x);
  const padX = Math.max(76, (engine.safeInsets?.left || 10) + 66);
  const minY = Math.min(h * 0.48, hudBottom + 26);
  const maxY = Math.max(minY + 20, h - Math.max(138, (engine.safeInsets?.bottom || 14) + 124));
  const cx = clamp(w * 0.5 + Math.cos(ang) * (w * 0.40), padX, w - padX);
  const cy = clamp(h * 0.5 + Math.sin(ang) * (h * 0.32), minY, maxY);
  const pulse = 1 + 0.09 * Math.sin(engine.elapsed * 8);

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(9, 13, 22, 0.90)';
  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 2;
  ctx.fillRect(-60, -15, 120, 30);
  ctx.strokeRect(-60, -15, 120, 30);
  ctx.font = '900 11px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = badgeColor;
  ctx.fillText(label, -6, 4);
  ctx.translate(46, 0);
  ctx.rotate(ang);
  ctx.fillStyle = badgeColor;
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

  const mw = isCompactMobile ? (viewH <= 440 ? 72 : 82) : 148;
  const mh = Math.round(mw * (worldH / worldW));
  const mx = Math.round(viewW - mw - Math.max(8, safeRight));
  const my = Math.round(hudBottom + 5);

  if (my + mh > viewH - safeBottom - (isCompactMobile ? 118 : 148)) return;

  const sx = mw / worldW;
  const sy = mh / worldH;
  const bp = engine.scene?.activeBlueprint;
  const isCloudPeaks = bp?.base === 'cloud_sea';
  const isHorrorVoid = bp?.base === 'void_dark';

  ctx.save();
  ctx.globalAlpha = isCompactMobile ? 0.76 : 0.93;
  ctx.fillStyle = isHorrorVoid
    ? 'rgba(3, 5, 11, 0.88)'
    : (isCloudPeaks ? 'rgba(12, 26, 46, 0.80)' : 'rgba(5, 8, 16, 0.74)');
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = isHorrorVoid
    ? 'rgba(244, 63, 94, 0.75)'
    : (isCloudPeaks ? 'rgba(94, 234, 212, 0.75)' : 'rgba(100, 116, 139, 0.78)');
  ctx.lineWidth = isCompactMobile ? 1.5 : 2;
  ctx.strokeRect(mx, my, mw, mh);

  if (bp?.rects) {
    for (const r of bp.rects) {
      if (r.t === 'asphalt' || r.t === 'water_canal' || r.t === 'bagua_plaza' || isHorrorVoid) {
        ctx.fillStyle = r.t === 'water_canal'
          ? 'rgba(56, 189, 248, 0.25)'
          : r.t === 'bagua_plaza'
            ? 'rgba(94, 234, 212, 0.20)'
            : isHorrorVoid
              ? 'rgba(51, 65, 85, 0.42)'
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

  // Highlight isolated Horror Apartment & 4 Dungeon Rooms clearly in the void!
  if (isHorrorVoid && bp?.districts) {
    const curZoneId = engine.seriesGameplay?.horror?.currentZoneId;
    for (const d of bp.districts) {
      const rx = Math.round(mx + d.x0 * sx);
      const ry = Math.round(my + d.y0 * sy);
      const rw = Math.max(4, Math.round((d.x1 - d.x0) * sx));
      const rh = Math.max(4, Math.round((d.y1 - d.y0) * sy));
      const isCur = d.id === curZoneId;
      ctx.strokeStyle = isCur ? '#22D3EE' : 'rgba(244, 63, 94, 0.65)';
      ctx.lineWidth = isCur ? 1.5 : 1;
      ctx.strokeRect(rx, ry, rw, rh);
    }
  }

  for (const wp of bp?.waterPools3D || []) {
    if (wp.kind === 'spline_river' && wp.id === 'urb_huangpu_river') {
      const pts = getHuangpuRibbon().centerPts;
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.52)';
      ctx.lineWidth = Math.max(4, Math.round((wp.halfWidthPx || 228) * 2 * sx));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(mx + pts[0].x * sx, my + pts[0].y * sy);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(mx + pts[i].x * sx, my + pts[i].y * sy);
      ctx.stroke();
      ctx.restore();
    } else if (wp.kind === 'spline_river' && wp.id === 'urb_suzhou_creek') {
      const pts = getSuzhouRibbon().centerPts;
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
      ctx.lineWidth = Math.max(2, Math.round((wp.halfWidthPx || 74) * 2 * sx));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(mx + pts[0].x * sx, my + pts[0].y * sy);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(mx + pts[i].x * sx, my + pts[i].y * sy);
      ctx.stroke();
      ctx.restore();
    } else if (wp.kind === 'poly_pond') {
      ctx.save();
      ctx.fillStyle = 'rgba(45, 212, 191, 0.48)';
      ctx.beginPath();
      ctx.moveTo(mx + YUYUAN_POND_POLY[0].x * sx, my + YUYUAN_POND_POLY[0].y * sy);
      for (let i = 1; i < YUYUAN_POND_POLY.length; i++) {
        ctx.lineTo(mx + YUYUAN_POND_POLY[i].x * sx, my + YUYUAN_POND_POLY[i].y * sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = wp.style === 'blood_moat' ? 'rgba(225, 29, 72, 0.42)' : 'rgba(34, 211, 238, 0.38)';
      ctx.fillRect(
        Math.round(mx + wp.x * sx),
        Math.round(my + wp.y * sy),
        Math.max(2, Math.round(wp.w * sx)),
        Math.max(2, Math.round(wp.h * sy))
      );
    }
  }

  for (const pl of bp?.elevatedPlateaus3D || []) {
    ctx.fillStyle = isCloudPeaks ? 'rgba(45, 212, 191, 0.24)' : 'rgba(168, 85, 247, 0.24)';
    ctx.strokeStyle = isCloudPeaks ? '#5EEAD4' : '#C084FC';
    ctx.lineWidth = 1;
    const px = Math.round(mx + pl.x * sx);
    const py = Math.round(my + pl.y * sy);
    const pw = Math.max(4, Math.round(pl.w * sx));
    const ph = Math.max(4, Math.round(pl.h * sy));
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeRect(px, py, pw, ph);
  }

  // Draw High-Altitude Cloud Bridges & Shanghai River Bridges on Minimap
  for (const inf of bp?.infrastructure3D || []) {
    if (inf.kind === 'arched_bridge') {
      const bw = Math.max(2, Math.round((inf.rotate90 ? (inf.wM || 5) : (inf.wM || 10)) * 32 * sx));
      const bh = Math.max(2, Math.round((inf.rotate90 ? (inf.dM || 12) : (inf.dM || 5)) * 32 * sy));
      ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.fillRect(Math.round(mx + inf.x * sx - bw * 0.5), Math.round(my + inf.y * sy - bh * 0.5), bw, bh);
    }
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

  // Pulsing Story-Driven Gameplay Beacons (Flash Delivery / Herbs & Pagoda / 404 Elevator & Rule Seals)
  const pulseR = 2.4 + 0.8 * Math.sin(engine.elapsed * 7.5);
  for (const bc of engine.seriesGameplay?.getActive3DBeacons?.() || []) {
    ctx.fillStyle = bc.color || '#FACC15';
    ctx.beginPath();
    ctx.arc(mx + bc.x * sx, my + bc.y * sy, bc.pillar ? pulseR : 2.1, 0, Math.PI * 2);
    ctx.fill();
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

  ctx.fillStyle = engine.player.isCloudSurfing ? '#FEF08A' : '#22D3EE';
  ctx.fillRect(mx + engine.player.x * sx - 3, my + engine.player.y * sy - 3, 6, 6);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx + engine.player.x * sx - 3, my + engine.player.y * sy - 3, 6, 6);
  ctx.restore();
}
