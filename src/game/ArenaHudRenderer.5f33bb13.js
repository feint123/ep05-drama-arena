/**
 * ArenaHudRenderer — 【云海天穹 · 黄金环岛】360° 圆形极坐标雷达小地图 + 岛心万层巨塔方向罗盘指引
 */

import { clamp, dist, ARENA_W, ARENA_H } from './PhysicsCollision.87aab21e.js';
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
} from '../data/circularIslandGeography.ed83dbb1.js';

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
  ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
  ctx.strokeStyle = '#FACC15';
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

  // Clip everything cleanly inside the 360° circular radar bezel
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();

  // 1. Deep Ocean Backdrop
  ctx.fillStyle = '#073B5E';
  ctx.fillRect(cx - rad, cy - rad, diam, diam);

  // 2. Golden Beach Ring (`R_SHORE_BASE`)
  ctx.fillStyle = '#E8C57B';
  ctx.beginPath();
  ctx.arc(cx, cy, R_SHORE_BASE * scale, 0, Math.PI * 2);
  ctx.fill();

  // 3. Circular Granite City Plate (`R_CITY_APRON_EDGE`)
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(cx, cy, R_CITY_APRON_EDGE * scale, 0, Math.PI * 2);
  ctx.fill();

  // 4. Inner Emerald Park & Golden Central Citadel Plaza
  ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
  ctx.beginPath();
  ctx.arc(cx, cy, R_RING_ROAD_INNER * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, R_CITADEL_PLAZA * scale, 0, Math.PI * 2);
  ctx.fill();

  // 5. 4 Concentric Ring Boulevards + 8 Radial Avenues
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
  ctx.lineWidth = Math.max(1.2, 110 * scale);
  for (const rRoad of [R_COASTAL_PROMENADE, R_RING_ROAD_OUTER, R_RING_ROAD_MID, R_RING_ROAD_INNER]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rRoad * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (R_CITADEL_PLAZA * scale * 0.7), cy + Math.sin(a) * (R_CITADEL_PLAZA * scale * 0.7));
    ctx.lineTo(cx + Math.cos(a) * (R_COASTAL_PROMENADE * scale), cy + Math.sin(a) * (R_COASTAL_PROMENADE * scale));
    ctx.stroke();
  }

  // 6. Destructible Radial Buildings (live intact vs demolished rubble state!)
  const destBuildings = engine.buildingDestruction?.buildings || [];
  if (destBuildings.length > 0) {
    for (let i = 0; i < destBuildings.length; i++) {
      const b = destBuildings[i];
      if (b.isCentralTenThousandSpire) continue;
      const bx = toRadarX(b.cx);
      const by = toRadarY(b.cy);
      const sz = b.kind === 'mega_landmark' ? 3.8 : 2.5;
      if (b.demolished) {
        ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
      } else if (b.tier >= 4) {
        ctx.fillStyle = '#C084FC';
      } else if (b.tier === 3) {
        ctx.fillStyle = '#F59E0B';
      } else if (b.tier === 2) {
        ctx.fillStyle = '#38BDF8';
      } else {
        ctx.fillStyle = '#94A3B8';
      }
      ctx.fillRect(bx - sz * 0.5, by - sz * 0.5, sz, sz);
    }
  }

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

  // Golden Radar Bezel Ring
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.82)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
