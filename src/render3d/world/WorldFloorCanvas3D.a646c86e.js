/**
 * WorldFloorCanvas3D — V42 三大差异化世界（虚构都会【云海市·黄金湾】 / 九霄浩瀚云海仙渊 / 404公寓与四大封闭副本暗域）16px/m 地表烘焙器
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { canvasToPixelTexture } from '../HD2DTextures.8b95352e.js';
import {
  paintProceduralAutotiledTerrain,
  synthesizeProceduralBuildingsForBlueprint,
} from '../ProceduralWorldPCG.79858876.js';
import {
  getHuangpuRibbon,
  getSuzhouRibbon,
  YUYUAN_POND_POLY,
  sampleHuangpuCruisePose,
} from '../../data/shanghaiGeography.e518aa23.js';

export function buildRealistic3DFloorCanvas(srcCanvas, sceneId, blueprint, worldW = 5120, worldH = 3584) {
  const w = worldW;
  const h = worldH;
  // Keep canvas <= 4096px wide on every GPU (7680 * 0.5 = 3840x2688!)
  const scale = sceneId === 'ep01_dragon_king' ? 0.5 : 0.5;
  const out = document.createElement('canvas');
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  const ctx = out.getContext('2d', { willReadFrequently: true }) || out.getContext('2d');
  ctx.imageSmoothingEnabled = sceneId === 'ep01_dragon_king';
  if (srcCanvas && srcCanvas.width > 0 && srcCanvas.height > 0 && sceneId !== 'ep01_dragon_king') {
    ctx.drawImage(srcCanvas, 0, 0, out.width, out.height);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  if (sceneId === 'ep01_dragon_king') {
    // ==================== 1. NEUTRAL BASE BED (Multi-material 3D PBR roads/sidewalks/courts sit directly above!) ====================
    const drawRibbonPath = (pts, widthPx, color, lineCap = 'round') => {
      if (!pts || pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = widthPx;
      ctx.lineCap = lineCap;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      ctx.restore();
    };
    const drawPoly = (poly, fill, stroke = null, lw = 0) => {
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke && lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    };

    const hp = getHuangpuRibbon();
    const sz = getSuzhouRibbon();

    // Warm coastal seabed -> wet sand -> golden dry sand base wrapping the entire island!
    ctx.fillStyle = '#0D3B56';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#145C6E';
    ctx.fillRect(28, 175, w - 56, h - 295);
    ctx.fillStyle = '#9E8255';
    ctx.fillRect(60, 232, w - 120, h - 365);
    ctx.fillStyle = '#D6BA82';
    ctx.fillRect(96, 272, w - 192, h - 432);

    // Subtle twilight architectural base slate matching `inCityApron` (x:146..7496, y:660..5060)
    ctx.fillStyle = '#334154';
    ctx.fillRect(146, 660, 7350, 4400);

    // Subtle green riverside buffer along Lujiazui peninsula & Suzhou Creek banks
    drawRibbonPath(hp.rightBank, 300, '#1D4E3D');
    drawRibbonPath(hp.rightBank, 180, '#27684E');
    drawRibbonPath(sz.centerPts, 280, '#3D4856');

    // Deep Jade-Teal Yuyuan Pond & Sapphire Huangpu/Suzhou Riverbeds underneath 3D Curved Water!
    // Clip light-gray embankment rim strokes to inner city dry-plate so they never jut onto beaches or sea!
    ctx.save();
    ctx.beginPath();
    ctx.rect(146, 660, 7350, 4400);
    ctx.clip();
    drawRibbonPath(hp.centerPts, 548, '#9AA3AD');
    drawRibbonPath(sz.centerPts, 198, '#9AA3AD');
    ctx.restore();
    drawRibbonPath(hp.centerPts, 520, '#0A2236');
    drawRibbonPath(sz.centerPts, 174, '#0A2236');
    drawPoly(YUYUAN_POND_POLY, '#0D4A45', '#A8B0B8', 16);
    return out;
  } else if (sceneId === 'ep02_cultivation_sys') {
    // ==================== 2. XIANXIA CELESTIAL CLOUD-SEA ABYSS ====================
    // Paint the entire base ground plane (`y = 0`) as a deep, dreamy rolling Celadon-Indigo Starry Cloud Sea!
    // (The 6 elevated 3D Mountain Peaks rise 2.4m..3.6m ABOVE this cloud sea, so zero city lawn exists!)
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0.0, '#164E63');
    grad.addColorStop(0.45, '#1D6B75');
    grad.addColorStop(0.85, '#2A868E');
    grad.addColorStop(1.0, '#155E75');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Organic pixel cloud-bank billows & starry spirit motes across the abyss
    for (let i = 0; i < 240; i++) {
      const cx = (i * 389 + 97) % w;
      const cy = (i * 263 + 53) % h;
      const rw = 96 + (i % 5) * 48;
      const rh = 44 + (i % 4) * 22;
      ctx.fillStyle = (i % 3 === 0) ? 'rgba(204, 251, 241, 0.24)' : (i % 2 === 0 ? 'rgba(153, 246, 228, 0.18)' : 'rgba(14, 116, 144, 0.28)');
      ctx.fillRect(cx - rw * 0.5, cy - rh * 0.5, rw, rh);
      ctx.fillRect(cx - rw * 0.34, cy - rh * 0.72, rw * 0.68, rh * 0.45);
    }
    for (let s = 0; s < 180; s++) {
      const sx = ((s * 431 + 31) % (w - 16)) & ~3;
      const sy = ((s * 577 + 19) % (h - 16)) & ~3;
      ctx.fillStyle = s % 3 === 0 ? '#FEF08A' : '#A7F3D0';
      ctx.globalAlpha = 0.45;
      ctx.fillRect(sx, sy, 4, 4);
    }
    ctx.globalAlpha = 1.0;
    return out;
  } else if (sceneId === 'ep03_rule_horror') {
    // ==================== 3. HORROR 404 APARTMENT HUB + 4 ISOLATED DUNGEON SLABS ====================
    // Fill entire outer world with pitch-black abyssal void (`#04060D`) so each dungeon floats in isolated nightmare space!
    ctx.fillStyle = '#04060D';
    ctx.fillRect(0, 0, w, h);

    const paintSlab = (x0, y0, x1, y1, baseCol, tileCol, trimCol) => {
      const sw = x1 - x0;
      const sh = y1 - y0;
      ctx.fillStyle = baseCol;
      ctx.fillRect(x0, y0, sw, sh);
      ctx.strokeStyle = tileCol;
      ctx.lineWidth = 2;
      for (let x = x0; x <= x1; x += 32) {
        ctx.fillStyle = tileCol;
        ctx.fillRect(x, y0, 2, sh);
      }
      for (let y = y0; y <= y1; y += 32) {
        ctx.fillStyle = tileCol;
        ctx.fillRect(x0, y, sw, 2);
      }
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 6;
      ctx.strokeRect(x0 + 3, y0 + 3, sw - 6, sh - 6);
    };

    // 0. 404 Haunted Apartment Hub (`256..1600, 192..1312`): Worn Terrazzo Corridor + Blood-Red Carpet Runner to 404 Elevator
    paintSlab(256, 192, 1600, 1312, '#1E2533', 'rgba(15, 23, 42, 0.55)', '#881337');
    ctx.fillStyle = '#4C0519';
    ctx.fillRect(832, 360, 192, 860);
    ctx.strokeStyle = '#BE123C';
    ctx.lineWidth = 4;
    ctx.strokeRect(840, 368, 176, 844);

    // 1. Dungeon ①: 404 Midnight Fresh Supermarket (`2816..4864, 192..1344`): Cold White/Slate Checkerboard Aisle Tiles
    paintSlab(2816, 192, 4864, 1344, '#243042', 'rgba(56, 189, 248, 0.16)', '#0E7490');
    for (let y = 224; y < 1312; y += 64) {
      for (let x = 2848; x < 4832; x += 64) {
        ctx.fillStyle = 'rgba(203, 213, 225, 0.08)';
        ctx.fillRect(x, y, 32, 32);
        ctx.fillRect(x + 32, y + 32, 32, 32);
      }
    }

    // 2. Dungeon ②: 404 Haunted Zoo (`224..1888, 1952..3392`): Dark Mossy Cobble + Glowing Cyan Jellyfish Safe Sanctuary!
    paintSlab(224, 1952, 1888, 3392, '#162321', 'rgba(15, 23, 42, 0.45)', '#4C1D24');
    ctx.fillStyle = 'rgba(8, 145, 178, 0.28)';
    ctx.beginPath();
    ctx.arc(1056, 2680, 188, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 5;
    ctx.stroke();

    // 3. Dungeon ③: 404 No.4 Middle School (`2240..3616, 1952..3392`): Vintage Classroom Wood Floor + Podium Dais
    paintSlab(2240, 1952, 3616, 3392, '#232938', 'rgba(15, 23, 42, 0.48)', '#334155');
    ctx.fillStyle = '#3B281E';
    ctx.fillRect(2368, 2200, 1120, 1020);
    for (let y = 2200; y < 3220; y += 24) {
      ctx.fillStyle = 'rgba(15, 12, 10, 0.32)';
      ctx.fillRect(2368, y, 1120, 2);
    }
    // Blackboard Podium Step
    ctx.fillStyle = '#475569';
    ctx.fillRect(2640, 2180, 576, 112);

    // 4. Dungeon ④: 404 Fog-Sea Gothic Old Church (`3904..4992, 1952..3392`): Obsidian Abbey Stone + Crimson Royal Nave Runner!
    paintSlab(3904, 1952, 4992, 3392, '#1A1829', 'rgba(76, 29, 149, 0.24)', '#881337');
    ctx.fillStyle = '#500724';
    ctx.fillRect(4352, 2120, 192, 1180);
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 4;
    ctx.strokeRect(4360, 2128, 176, 1164);

    return out;
  }

  // Urban Grass Turf & Wang Autotiling + Building Contact AO Shadow Skirts
  paintProceduralAutotiledTerrain(ctx, blueprint, sceneId, w, h);

  const pcgBuildings = synthesizeProceduralBuildingsForBlueprint(blueprint, sceneId);
  for (const b of pcgBuildings) {
    const bx = b.x || 0;
    const by = b.y || 96;
    const bw = b.w || 184;
    const bd = b.d || 156;
    ctx.fillStyle = 'rgba(8, 11, 22, 0.14)';
    ctx.fillRect(bx - 12, by - 6, bw + 24, bd + 28);
    ctx.fillStyle = 'rgba(8, 11, 22, 0.24)';
    ctx.fillRect(bx - 6, by + bd - 6, bw + 14, 18);
    ctx.fillStyle = 'rgba(6, 8, 16, 0.38)';
    ctx.fillRect(bx - 2, by + bd - 3, bw + 4, 8);
  }

  return out;
}

export function createGradientBackdrop(stops, ownedTextures, centerX = 60, w = 320, h = 96) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const ctx = c.getContext('2d', { willReadFrequently: true }) || c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 128);
  const tex = canvasToPixelTexture(c, { linear: true });
  if (ownedTextures) ownedTextures.push(tex);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, fog: false, depthWrite: false })
  );
  mesh.userData.skipNormalPass = true;
  mesh.position.set(centerX, 26, -48);
  mesh.renderOrder = -10;
  return mesh;
}
