/**
 * ArenaHudRenderer — 【云海天穹 · 黄金环岛】360° 圆形极坐标雷达小地图 + 岛心万层巨塔方向罗盘指引
 */

import { clamp, dist, ARENA_W, ARENA_H } from './PhysicsCollision.1467d1c0.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_SHORE_BASE,
  R_CITY_APRON_EDGE,
  R_COASTAL_PROMENADE,
  R_RING_ROAD_OUTER,
  R_RING_ROAD_MID,
  R_RING_ROAD_INNER,
  R_CITADEL_PLAZA,
} from '../data/circularIslandGeography.b73d6b15.js';

export function renderCutsceneLetterbox() {
  // Story skits removed in V2 Pure Incremental Sandbox
}

export function renderZoneWayfinder(ctx, w, h, _camX, _camY, engine) {
  if (!engine?.player || engine.insideBuilding) return;
  const safeTop = engine.safeInsets?.top || 12;
  const hudBottom = Math.max(safeTop + 56, engine.hudBottomPx || 96);

  // Guide player toward the Central 10,000-Floor Citadel Spire whenever off-screen!
  const spireX = ISLAND_CENTER_X;
  const spireY = ISLAND_CENTER_Y;
  const dPx = dist(engine.player.x, engine.player.y, spireX, spireY);
  if (dPx < 680) return;

  if (engine.hd2d?.available) {
    const pt = engine.hd2d.projectToScreen(spireX, spireY, 96);
    if (pt.visible && pt.x >= 56 && pt.x <= w - 56 && pt.y >= hudBottom && pt.y <= h - 96) return;
  }

  const spireState = engine.buildingDestruction?.buildings?.find?.((b) => b.isCentralTenThousandSpire);
  if (spireState?.demolished) return;

  const ang = Math.atan2(spireY - engine.player.y, spireX - engine.player.x);
  const padX = Math.max(76, (engine.safeInsets?.left || 10) + 66);
  const minY = Math.min(h * 0.48, hudBottom + 24);
  const maxY = Math.max(minY + 20, h - Math.max(146, (engine.safeInsets?.bottom || 14) + 128));
  const cx = clamp(w * 0.5 + Math.cos(ang) * (w * 0.38), padX, w - padX);
  const cy = clamp(h * 0.5 + Math.sin(ang) * (h * 0.30), minY, maxY);
  const meters = Math.max(1, Math.round(dPx / 32));
  const floorsLeft = spireState?.logicalFloorsRemaining ?? 10000;

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.fillStyle = 'rgba(16, 53, 103, 0.94)';
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-64, -15, 128, 30, 15);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 11px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDE047';
  ctx.fillText(`万层巨塔 ${meters}m`, -7, 4);

  ctx.translate(48, 0);
  ctx.rotate(ang);
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -5.5);
  ctx.lineTo(-5, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  void floorsLeft;
}

export function renderMinimap(ctx, viewW, viewH, engine) {
  if (engine.minimapCollapsed || engine.insideBuilding) return;
  const isCompactMobile = viewW <= 760 || viewH <= 540;

  const worldW = engine.scene?.worldW || ARENA_W;
  const safeTop = engine.safeInsets?.top || 12;
  const safeRight = engine.safeInsets?.right || 10;
  const safeBottom = engine.safeInsets?.bottom || 14;

  const diam = isCompactMobile ? (viewH <= 440 ? 78 : 92) : 132;
  const rad = diam * 0.5;
  const cx = Math.round(viewW - rad - Math.max(10, safeRight));
  const cy = Math.round(safeTop + rad + (isCompactMobile ? 42 : 48));

  if (cy + rad > viewH - safeBottom - 110) return;

  // Map outer display radius to `3680 px` around `(3840, 3840)` so ocean, beach & radial rings fill the circular radar!
  const mapMaxWorldR = Math.min(worldW * 0.5, 3680);
  const scale = rad / mapMaxWorldR;
  const toRadarX = (wx) => cx + (wx - ISLAND_CENTER_X) * scale;
  const toRadarY = (wy) => cy + (wy - ISLAND_CENTER_Y) * scale;

  ctx.save();
  ctx.globalAlpha = isCompactMobile ? 0.84 : 0.94;

  // Offscreen cache for static circular island terrain, boulevards & 80 radial building states (eliminates per-frame ctx.clip() + 95 path draws!)
  const bdSys = engine.buildingDestruction;
  const destBuildings = bdSys?.buildings || [];
  const radarKey = `${diam}_${destBuildings.length}_${bdSys?.state?.totalDemolished || 0}_${bdSys?.sessionCollapsedCount || 0}_${bdSys?.state?.cityPrestigeLevel || 0}`;
  if (!engine._radarBaseCanvas || engine._radarBaseKey !== radarKey) {
    const rc = engine._radarBaseCanvas || (engine._radarBaseCanvas = document.createElement('canvas'));
    if (rc.width !== diam + 4 || rc.height !== diam + 4) {
      rc.width = diam + 4;
      rc.height = diam + 4;
    }
    engine._radarBaseKey = radarKey;
    const rctx = rc.getContext('2d');
    const lcx = rad + 2;
    const lcy = rad + 2;
    const toLocalX = (wx) => lcx + (wx - ISLAND_CENTER_X) * scale;
    const toLocalY = (wy) => lcy + (wy - ISLAND_CENTER_Y) * scale;
    rctx.clearRect(0, 0, rc.width, rc.height);
    rctx.save();
    rctx.beginPath();
    rctx.arc(lcx, lcy, rad, 0, Math.PI * 2);
    rctx.clip();

    rctx.fillStyle = '#0E3568';
    rctx.fillRect(lcx - rad, lcy - rad, diam, diam);
    rctx.fillStyle = '#E8C57B';
    rctx.beginPath(); rctx.arc(lcx, lcy, R_SHORE_BASE * scale, 0, Math.PI * 2); rctx.fill();
    rctx.fillStyle = '#174A8B';
    rctx.beginPath(); rctx.arc(lcx, lcy, R_CITY_APRON_EDGE * scale, 0, Math.PI * 2); rctx.fill();
    rctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
    rctx.beginPath(); rctx.arc(lcx, lcy, R_RING_ROAD_INNER * scale, 0, Math.PI * 2); rctx.fill();
    rctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    rctx.beginPath(); rctx.arc(lcx, lcy, R_CITADEL_PLAZA * scale, 0, Math.PI * 2); rctx.fill();

    rctx.strokeStyle = 'rgba(186, 230, 253, 0.52)';
    rctx.lineWidth = Math.max(1.2, 110 * scale);
    for (const rRoad of [R_COASTAL_PROMENADE, R_RING_ROAD_OUTER, R_RING_ROAD_MID, R_RING_ROAD_INNER]) {
      rctx.beginPath(); rctx.arc(lcx, lcy, rRoad * scale, 0, Math.PI * 2); rctx.stroke();
    }
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      rctx.beginPath();
      rctx.moveTo(lcx + Math.cos(a) * (R_CITADEL_PLAZA * scale * 0.7), lcy + Math.sin(a) * (R_CITADEL_PLAZA * scale * 0.7));
      rctx.lineTo(lcx + Math.cos(a) * (R_COASTAL_PROMENADE * scale), lcy + Math.sin(a) * (R_COASTAL_PROMENADE * scale));
      rctx.stroke();
    }

    for (let i = 0; i < destBuildings.length; i++) {
      const b = destBuildings[i];
      if (b.isCentralTenThousandSpire) continue;
      const bx = toLocalX(b.cx);
      const by = toLocalY(b.cy);
      const sz = b.kind === 'mega_landmark' ? 3.8 : 2.5;
      const bTier = b.tier ?? b.hardnessTier ?? 1;
      if (b.demolished || b.isCollapsed) {
        rctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
      } else if (bTier >= 4) {
        rctx.fillStyle = '#C084FC';
      } else if (bTier === 3) {
        rctx.fillStyle = '#F59E0B';
      } else if (bTier === 2) {
        rctx.fillStyle = '#38BDF8';
      } else {
        rctx.fillStyle = '#94A3B8';
      }
      rctx.fillRect(bx - sz * 0.5, by - sz * 0.5, sz, sz);
    }
    rctx.restore();
  }

  ctx.save();
  ctx.drawImage(engine._radarBaseCanvas, cx - rad - 2, cy - rad - 2);

  // 7. Parked Vehicles (Emerald dots)
  for (const wm of engine.worldMounts || []) {
    ctx.fillStyle = '#34D399';
    ctx.fillRect(toRadarX(wm.x) - 1.8, toRadarY(wm.y) - 1.8, 3.6, 3.6);
  }

  // 8. Chaebol Security Enemies (Crimson dots)
  for (const e of engine.enemies || []) {
    if (e.hp <= 0) continue;
    ctx.fillStyle = e.isBoss ? '#F43F5E' : (e.isElite ? '#FB923C' : '#FB7185');
    const es = e.isBoss ? 5 : 3;
    ctx.fillRect(toRadarX(e.x) - es * 0.5, toRadarY(e.y) - es * 0.5, es, es);
  }

  // 9. Exact Island Center: Pulsing Golden 10,000-Floor Spire Beacon!
  const pulse = 3.8 + Math.sin((engine.elapsed || 0) * 6.5) * 1.1;
  ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
  ctx.beginPath();
  ctx.arc(cx, cy, pulse + 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
  ctx.fill();

  // 10. Player Indicator (Bright Cyan with White Rim)
  if (engine.player) {
    const px = toRadarX(engine.player.x);
    const py = toRadarY(engine.player.y);
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(px, py, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  ctx.restore(); // pop circular clip

  // Architectural Blueprint Drafting Bezel Ring + Crosshair Ticks
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
