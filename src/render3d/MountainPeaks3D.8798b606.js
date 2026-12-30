/**
 * MountainPeaks3D — 3D 立体山头高台、可步入山头洞府 (Dollhouse 剖面)、飞瀑深潭、天台停机坪与 404 地铁站台系统
 *
 * 核心能力：
 * 1. 构建真实 3D 高差地形 (elevatedPlateaus3D)：多层像素岩壁、白玉云梯步道、悬崖护栏；
 * 2. 可步入 3D 山头洞府 (山门石拱、摩崖石刻匾额、钟乳石晶簇、寒玉蒲团/剑冢石碑/丹炉，主角进入自动掀起洞顶剖面)；
 * 3. 3D 飞流直下像素瀑布 (连接山顶灵泉与山下像素光追深潭)；
 * 4. 都市剧第4集专属【财阀天台停机坪 + 3D 像素直升机】与怪谈剧第4集专属【404 末班地铁站台 + 3D 诡异列车】；
 * 5. 提供精确海拔采样 getElevationPxAt() 与悬崖/洞府防穿模碰撞体生成 buildPlateauAndGrottoColliders()。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { pixelMat } from './PixelArtMaterial3D.d8230da1.js';
import { batchStaticMeshesInGroup } from './StaticGeometryBatcher3D.a0273846.js';
import {
  makePixelCanvas,
  canvasToPixelTexture,
  createCarvedStoneTexture,
  createMasonrySideTexture,
  createMetalPixelTexture,
  createWoodPlankTexture,
  createBronzeRuneTexture,
  createNeonSignTexture,
  createWaterfallTexture,
} from './HD2DTextures.8b95352e.js';

import {
  sampleShanghaiCoastAt,
  sampleShanghaiRiverAt,
  sampleBeachHeightM,
} from '../data/shanghaiGeography.deb83313.js';
import { getActiveVoxelGroundElevationPxAt } from './world/VoxelWorldTerrain3D.ea8d4b64.js';

const PX_PER_UNIT = 32;
function to3DX(px) { return px / PX_PER_UNIT; }
function to3DZ(py) { return py / PX_PER_UNIT; }

let _helipadTopTex = null;
function createHelipadTopTexture() {
  if (_helipadTopTex) return _helipadTopTex;
  const { c, ctx } = makePixelCanvas(256, 192);
  ctx.fillStyle = '#364252';
  ctx.fillRect(0, 0, 256, 192);
  // Subtle architectural slate expansion slabs (clean modern terrace, no noisy speckles!)
  ctx.fillStyle = '#283342';
  for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 2, 192);
  for (let y = 0; y < 192; y += 32) ctx.fillRect(0, y, 256, 2);
  ctx.strokeStyle = 'rgba(180, 195, 212, 0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 172);
  // Refined brushed-gold landing ring & crisp off-white 'H' stencil
  ctx.strokeStyle = '#C9A452';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 96, 58, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.fillRect(104, 66, 10, 60);
  ctx.fillRect(142, 66, 10, 60);
  ctx.fillRect(104, 91, 48, 10);
  _helipadTopTex = canvasToPixelTexture(c);
  return _helipadTopTex;
}

/**
 * Normalizes a 3D Arched Bridge spec so `spanM` is ALWAYS the arch span across water
 * and `deckM` is ALWAYS the transverse walkway width, regardless of whether `wM`/`dM`
 * were authored pre-swapped with `rotate90: true`.
 */
export function resolveArchedBridgeSpec(br) {
  const rawW = br?.wM || (br?.w ? br.w / PX_PER_UNIT : 6.0);
  const rawD = br?.dM || (br?.d ? br.d / PX_PER_UNIT : 4.4);
  const spanM = Math.max(rawW, rawD);
  const deckM = Math.min(rawW, rawD);
  const rotate90 = Boolean(br?.rotate90);
  const spanPx = spanM * PX_PER_UNIT;
  const deckPx = deckM * PX_PER_UNIT;
  const worldSpanAxis = rotate90 ? 'y' : 'x';
  // Half-extents in world pixels (X and Y)
  const halfX = (rotate90 ? deckPx : spanPx) * 0.5;
  const halfY = (rotate90 ? spanPx : deckPx) * 0.5;
  const archCrownM = spanM >= 12 ? 0.54 : 0.40;
  return {
    spanM,
    deckM,
    rotate90,
    spanPx,
    deckPx,
    worldSpanAxis,
    halfX,
    halfY,
    archCrownM,
  };
}

/**
 * Unified surface query for both GLB Shanghai bridges (supporting arbitrary `rotationY`,
 * cable-bridge parabolic arches + ramps, flat ramp bridges, and zigzag polylines)
 * and procedural `buildArchedBridge3D` bridges.
 */
function sampleBridgeSurfaceAt(inf, worldX, worldY) {
  const dxM = (worldX - inf.x) / PX_PER_UNIT;
  const dzM = (worldY - inf.y) / PX_PER_UNIT;
  const ry = inf.rotationY || 0;
  const cosR = Math.cos(ry);
  const sinR = Math.sin(ry);
  // Inverse of Three.js Y-rotation: dx = lx*cos + lz*sin, dz = -lx*sin + lz*cos
  const lxM = dxM * cosR - dzM * sinR;
  const lzM = dxM * sinR + dzM * cosR;

  if (inf.bridgeProfile === 'jiuqu_zigzag' && Array.isArray(inf.zigzagPtsM)) {
    const pts = inf.zigzagPtsM;
    let minD2 = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0];
      const az = pts[i][1];
      const vx = pts[i + 1][0] - ax;
      const vz = pts[i + 1][1] - az;
      const len2 = vx * vx + vz * vz || 1e-6;
      const t = Math.max(0, Math.min(1, ((lxM - ax) * vx + (lzM - az) * vz) / len2));
      const cx = ax + vx * t;
      const cz = az + vz * t;
      const d2 = (lxM - cx) * (lxM - cx) + (lzM - cz) * (lzM - cz);
      if (d2 < minD2) minD2 = d2;
    }
    const halfWalk = inf.halfWalkM || 0.92;
    if (minD2 <= halfWalk * halfWalk) {
      const absZ = Math.abs(lzM);
      const mainHalf = inf.mainHalfSpanM ?? 8.1;
      const rampLen = Math.max(0.01, inf.rampLenM ?? 1.1);
      const deckBase = inf.deckBaseTopM ?? 0.44;
      const rampEnd = inf.rampEndTopM ?? 0.08;
      let deckTopM = deckBase;
      if (absZ > mainHalf) {
        const t = Math.max(0, Math.min(1, 1 - (absZ - mainHalf) / rampLen));
        deckTopM = rampEnd + t * (deckBase - rampEnd);
      }
      return { onBridge: true, deckTopM };
    }
    return { onBridge: false, deckTopM: 0 };
  }

  if (inf.bridgeProfile === 'cable_bridge' || inf.bridgeProfile === 'flat_ramp') {
    const alongM = inf.rotate90 ? lzM : lxM;
    const acrossM = inf.rotate90 ? lxM : lzM;
    const mainHalf = inf.mainHalfSpanM ?? 7.8;
    const rampLen = Math.max(0.01, inf.rampLenM ?? 1.8);
    const totalHalfSpan = mainHalf + rampLen;
    const halfWidth = (inf.rotate90 ? (inf.wM || 4.4) : (inf.dM || 4.8)) * 0.5;
    if (Math.abs(alongM) <= totalHalfSpan + 0.15 && Math.abs(acrossM) <= halfWidth) {
      const absA = Math.abs(alongM);
      const deckBase = inf.deckBaseTopM ?? 0.56;
      const rampEnd = inf.rampEndTopM ?? 0.08;
      const archRise = inf.bridgeProfile === 'cable_bridge' ? (inf.archRiseM ?? 0.24) : 0;
      let deckTopM;
      if (absA <= mainHalf) {
        const u = alongM / Math.max(0.01, mainHalf);
        deckTopM = deckBase + archRise * (1 - u * u);
      } else {
        const t = Math.max(0, Math.min(1, 1 - (absA - mainHalf) / rampLen));
        deckTopM = rampEnd + t * (deckBase - rampEnd);
      }
      return { onBridge: true, deckTopM };
    }
    return { onBridge: false, deckTopM: 0 };
  }

  // Fallback: procedural axis-aligned parabolic `buildArchedBridge3D`
  const spec = resolveArchedBridgeSpec(inf);
  const spanPad = 10;
  const railInset = 3;
  const hx = spec.rotate90 ? Math.max(12, spec.halfX - railInset) : (spec.halfX + spanPad);
  const hy = spec.rotate90 ? (spec.halfY + spanPad) : Math.max(12, spec.halfY - railInset);
  const dx = worldX - inf.x;
  const dy = worldY - inf.y;
  if (Math.abs(dx) <= hx && Math.abs(dy) <= hy) {
    const alongPx = spec.rotate90 ? dy : dx;
    const halfSpan = Math.max(16, spec.spanPx * 0.5 + 6);
    const u = Math.max(-1, Math.min(1, alongPx / halfSpan));
    const deckTopM = (0.04 + spec.archCrownM * (1 - u * u)) * (1 - Math.pow(Math.abs(u), 8) * 0.35);
    return { onBridge: true, deckTopM };
  }
  return { onBridge: false, deckTopM: 0 };
}

/**
 * Returns true if `(worldX, worldY)` lies on any 3D Arched Bridge deck walkway.
 */
export function isPointOnArchedBridge(blueprint, worldX, worldY) {
  const infra = blueprint?.infrastructure3D;
  if (!infra || !infra.length) return false;
  for (let i = 0; i < infra.length; i++) {
    const inf = infra[i];
    if (inf.kind !== 'arched_bridge' && inf.kind !== 'bridge') continue;
    if (sampleBridgeSurfaceAt(inf, worldX, worldY).onBridge) {
      return true;
    }
  }
  return false;
}

/**
 * Compute exact 2.5D elevation (in world pixels, 32px = 1.0m) at (worldX, worldY)
 * across elevated plateaus, connected stepped staircases, AND 3D arched bridges!
 */
export function getElevationPxAt(blueprint, worldX, worldY) {
  const voxelElevPx = getActiveVoxelGroundElevationPxAt(worldX, worldY);
  if (voxelElevPx !== null && (!blueprint || blueprint.id === 'world_mini_shanghai')) {
    return voxelElevPx;
  }

  let bestElev = 0;

  // 1. 3D Parabolic Arched Bridges & GLB Landmarks (eliminates character/mount/critter/pedestrian bridge sinking!)
  const infra = blueprint?.infrastructure3D;
  if (infra && infra.length) {
    for (let i = 0; i < infra.length; i++) {
      const inf = infra[i];
      if (inf.kind !== 'arched_bridge' && inf.kind !== 'bridge') continue;
      const surf = sampleBridgeSurfaceAt(inf, worldX, worldY);
      if (surf.onBridge) {
        const elevPx = (inf.elevationPx || 0) + surf.deckTopM * PX_PER_UNIT;
        if (elevPx > bestElev) bestElev = elevPx;
      }
    }
  }

  // 2. Elevated Mountain Plateaus & Connected Stepped Staircases
  const plateaus = blueprint?.elevatedPlateaus3D;
  if (!plateaus || !plateaus.length) return bestElev;

  for (const pl of plateaus) {
    const hPx = pl.heightPx || 96;
    if (
      worldX >= pl.x &&
      worldX <= pl.x + pl.w &&
      worldY >= pl.y &&
      worldY <= pl.y + pl.h
    ) {
      if (hPx > bestElev) bestElev = hPx;
      continue;
    }

    for (const st of pl.stairs || []) {
      const rect = getStairWorldRect(pl, st);
      if (
        worldX >= rect.x - 6 &&
        worldX <= rect.x + rect.w + 6 &&
        worldY >= rect.y - 6 &&
        worldY <= rect.y + rect.h + 6
      ) {
        let t = 0;
        if (st.side === 'south') {
          t = 1 - (worldY - pl.y - pl.h) / Math.max(1, rect.h);
        } else if (st.side === 'north') {
          t = (worldY - rect.y) / Math.max(1, rect.h);
        } else if (st.side === 'east') {
          t = 1 - (worldX - pl.x - pl.w) / Math.max(1, rect.w);
        } else if (st.side === 'west') {
          t = (worldX - rect.x) / Math.max(1, rect.w);
        }
        const elev = Math.max(0, Math.min(1, t)) * hPx;
        if (elev > bestElev) bestElev = elev;
      }
    }
  }
  if (bestElev === 0 && blueprint?.id === 'world_mini_shanghai') {
    const coast = sampleShanghaiCoastAt(worldX, worldY);
    if (coast.isSand && !sampleShanghaiRiverAt(worldX, worldY, 8).inWater) {
      return Math.max(0, sampleBeachHeightM(worldX, worldY) * PX_PER_UNIT);
    }
  }
  return bestElev;
}

export function getStairWorldRect(pl, st) {
  const wPx = st.widthPx || 168;
  const lenPx = st.lengthPx || 176;
  const off = st.offsetPx ?? 0.5;
  if (st.side === 'south') {
    const sx = pl.x + (typeof off === 'number' && off <= 1 ? (pl.w - wPx) * off : off);
    return { x: sx, y: pl.y + pl.h, w: wPx, h: lenPx, side: 'south' };
  }
  if (st.side === 'north') {
    const sx = pl.x + (typeof off === 'number' && off <= 1 ? (pl.w - wPx) * off : off);
    return { x: sx, y: pl.y - lenPx, w: wPx, h: lenPx, side: 'north' };
  }
  if (st.side === 'east') {
    const sy = pl.y + (typeof off === 'number' && off <= 1 ? (pl.h - wPx) * off : off);
    return { x: pl.x + pl.w, y: sy, w: lenPx, h: wPx, side: 'east' };
  }
  const sy = pl.y + (typeof off === 'number' && off <= 1 ? (pl.h - wPx) * off : off);
  return { x: pl.x - lenPx, y: sy, w: lenPx, h: wPx, side: 'west' };
}

export function collectPlateauEdgeOpenings(blueprint, pl, includeCloudDocks = false) {
  const map = { north: [], south: [], east: [], west: [] };
  const stairRects = (pl.stairs || []).map((st) => getStairWorldRect(pl, st));
  for (const sr of stairRects) {
    if (sr.side === 'north' || sr.side === 'south') {
      map[sr.side].push([sr.x + 6, sr.x + sr.w - 6]);
    } else if (sr.side === 'east' || sr.side === 'west') {
      map[sr.side].push([sr.y + 6, sr.y + sr.h - 6]);
    }
  }

  for (const inf of blueprint?.infrastructure3D || []) {
    if ((inf.kind !== 'arched_bridge' && inf.kind !== 'bridge') || !(inf.elevationPx > 0)) continue;
    const spec = resolveArchedBridgeSpec(inf);
    const halfWalk = Math.max(48, spec.deckPx * 0.48);
    if (!spec.rotate90) {
      if (inf.y >= pl.y + 20 && inf.y <= pl.y + pl.h - 20) {
        if (Math.abs((pl.x + pl.w) - inf.x) <= spec.halfX + 42) {
          map.east.push([inf.y - halfWalk, inf.y + halfWalk]);
        }
        if (Math.abs(pl.x - inf.x) <= spec.halfX + 42) {
          map.west.push([inf.y - halfWalk, inf.y + halfWalk]);
        }
      }
    } else if (inf.x >= pl.x + 20 && inf.x <= pl.x + pl.w - 20) {
      if (Math.abs((pl.y + pl.h) - inf.y) <= spec.halfY + 42) {
        map.south.push([inf.x - halfWalk, inf.x + halfWalk]);
      }
      if (Math.abs(pl.y - inf.y) <= spec.halfY + 42) {
        map.north.push([inf.x - halfWalk, inf.x + halfWalk]);
      }
    }
  }

  if (includeCloudDocks) {
    for (const cd of blueprint?.cloudDocks3D || []) {
      if (cd.x < pl.x || cd.x > pl.x + pl.w || cd.y < pl.y || cd.y > pl.y + pl.h) continue;
      if (Math.abs((pl.x + pl.w) - cd.x) <= 116) map.east.push([cd.y - 68, cd.y + 68]);
      if (Math.abs(cd.x - pl.x) <= 116) map.west.push([cd.y - 68, cd.y + 68]);
      if (Math.abs((pl.y + pl.h) - cd.y) <= 126) map.south.push([cd.x - 68, cd.x + 68]);
      if (Math.abs(cd.y - pl.y) <= 126) map.north.push([cd.x - 68, cd.x + 68]);
    }
  }
  return map;
}

/**
 * Generates exact anti-clipping colliders for plateau cliff edges (leaving stair & peak-bridge openings!),
 * stair side railings, enterable 3D mountain cave grotto walls & cave interior stone altars,
 * rooftop helicopter, and 404 subway train car!
 */
export function buildPlateauAndGrottoColliders(blueprint) {
  const obs = [];
  const plateaus = blueprint?.elevatedPlateaus3D || [];

  // PhysicsCollision expects center (x, y) + width/height (w, h)!
  const pushRect = (left, top, w, h, extra = {}) => {
    if (w <= 2 || h <= 2) return;
    obs.push({
      x: left + w * 0.5,
      y: top + h * 0.5,
      w,
      h,
      invisible: true,
      ...extra,
    });
  };

  for (const pl of plateaus) {
    const wallT = 22;
    const stairRects = (pl.stairs || []).map((st) => getStairWorldRect(pl, st));
    const edgeOpenings = collectPlateauEdgeOpenings(blueprint, pl, false);

    // Helper to split a cliff border wall around any staircase or elevated cloud bridge attached to that side
    const addSplitCliffSide = (side, startCoord, totalLen, fixedTopOrLeft, isHorizontal) => {
      const openings = (edgeOpenings[side] || []).slice();
      openings.sort((a, b) => a[0] - b[0]);

      let cursor = startCoord;
      const endCoord = startCoord + totalLen;
      for (const [o0, o1] of openings) {
        if (o0 > cursor + 10) {
          if (isHorizontal) {
            pushRect(cursor, fixedTopOrLeft, o0 - cursor, wallT, {
              kind: 'cliff_wall',
              allowFlyingMount: true,
              billboardNorthPad: side === 'south' ? 16 : 4,
            });
          } else {
            pushRect(fixedTopOrLeft, cursor, wallT, o0 - cursor, {
              kind: 'cliff_wall',
              allowFlyingMount: true,
            });
          }
        }
        cursor = Math.max(cursor, o1);
      }
      if (endCoord > cursor + 10) {
        if (isHorizontal) {
          pushRect(cursor, fixedTopOrLeft, endCoord - cursor, wallT, {
            kind: 'cliff_wall',
            allowFlyingMount: true,
            billboardNorthPad: side === 'south' ? 16 : 4,
          });
        } else {
          pushRect(fixedTopOrLeft, cursor, wallT, endCoord - cursor, {
            kind: 'cliff_wall',
            allowFlyingMount: true,
          });
        }
      }
    };

    addSplitCliffSide('north', pl.x, pl.w, pl.y - wallT * 0.5, true);
    addSplitCliffSide('south', pl.x, pl.w, pl.y + pl.h - wallT * 0.5, true);
    addSplitCliffSide('west', pl.y, pl.h, pl.x - wallT * 0.5, false);
    addSplitCliffSide('east', pl.y, pl.h, pl.x + pl.w - wallT * 0.5, false);

    // Staircase outer cheek-wall colliders so actors walk cleanly up the steps without falling sideways
    for (const sr of stairRects) {
      if (sr.side === 'south' || sr.side === 'north') {
        pushRect(sr.x - 14, sr.y, 14, sr.h, { kind: 'stair_rail', lowBarrier: true, allowFlyingMount: true });
        pushRect(sr.x + sr.w, sr.y, 14, sr.h, { kind: 'stair_rail', lowBarrier: true, allowFlyingMount: true });
      } else {
        pushRect(sr.x, sr.y - 14, sr.w, 14, { kind: 'stair_rail', lowBarrier: true, allowFlyingMount: true });
        pushRect(sr.x, sr.y + sr.h, sr.w, 14, { kind: 'stair_rail', lowBarrier: true, allowFlyingMount: true });
      }
    }

    // Walk-in 3D Mountain Cave Grotto colliders (back, left, right rock walls + split front portal + inner altar)
    if (pl.grotto) {
      const gr = pl.grotto;
      const gx = pl.x + gr.relX;
      const gy = pl.y + gr.relY;
      const gw = gr.w;
      const gh = gr.h;
      const wt = 24;
      const doorW = gr.doorWidthPx || 128;
      const doorX0 = gx + (gw - doorW) * 0.5;
      const doorX1 = doorX0 + doorW;

      pushRect(gx, gy, gw, wt, { kind: 'grotto_wall', billboardNorthPad: 18 });
      pushRect(gx, gy, wt, gh, { kind: 'grotto_wall' });
      pushRect(gx + gw - wt, gy, wt, gh, { kind: 'grotto_wall' });
      if (doorX0 > gx + wt) {
        pushRect(gx, gy + gh - wt, doorX0 - gx, wt, { kind: 'grotto_wall', billboardNorthPad: 18 });
      }
      if (gx + gw > doorX1) {
        pushRect(doorX1, gy + gh - wt, gx + gw - doorX1, wt, { kind: 'grotto_wall', billboardNorthPad: 18 });
      }
      // Center stone dais / sword altar inside cave (leaves generous walk-around ring!)
      pushRect(gx + gw * 0.5 - 30, gy + gh * 0.36 - 22, 60, 44, {
        kind: 'grotto_altar',
        lowBarrier: true,
        billboardNorthPad: 10,
      });
    }

    // Rooftop Helicopter fuselage collider
    if (pl.helipad && pl.helicopterOffset) {
      const hx = pl.x + pl.helicopterOffset.relX;
      const hy = pl.y + pl.helicopterOffset.relY;
      pushRect(hx - 78, hy - 36, 156, 72, { kind: 'helicopter_3d', billboardNorthPad: 14 });
    }

    // Parked 404 Midnight Subway Train Car collider along north track of subway platform
    if (pl.subwayTrain) {
      pushRect(pl.x + 48, pl.y - 116, pl.w - 96, 104, {
        kind: 'subway_train_3d',
        billboardNorthPad: 18,
      });
    }
  }

  return obs;
}

export class MountainPeaks3D {
  constructor({ blueprint, sceneId = 'ep02_xianxia_sect' } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'MountainPeaks3D';
    this.sceneId = sceneId;
    this.grottoCutaways = [];
    this.waterfallTextures = [];
    this.rotorNodes = [];
    this.crystalNodes = [];
    this.caveLightSpecs = [];

    this._buildAll(blueprint, sceneId);
  }

  _buildAll(blueprint, sceneId) {
    const plateaus = blueprint?.elevatedPlateaus3D || [];
    if (!plateaus.length) return;

    for (const pl of plateaus) {
      const pGroup = new THREE.Group();
      pGroup.name = `Plateau_${pl.id || 'peak'}`;

      const x0 = to3DX(pl.x);
      const z0 = to3DZ(pl.y);
      const wM = pl.w / PX_PER_UNIT;
      const dM = pl.h / PX_PER_UNIT;
      const hM = (pl.heightPx || 96) / PX_PER_UNIT;
      const cx = x0 + wM * 0.5;
      const cz = z0 + dM * 0.5;

      const isXianxia = pl.style === 'xianxia_peak' || sceneId === 'ep02_cultivation_sys' || sceneId === 'ep02_xianxia_sect';
      const isHorror = pl.style === 'horror_platform' || sceneId === 'ep03_rule_horror' || sceneId === 'ep03_horror_rule';

      // 1. Multi-Tiered 3D Cliff Body + Sculpted Rock Buttresses
      const cliffHex = pl.cliffColor || (isXianxia ? '#3B4C5E' : isHorror ? '#1E293B' : '#475569');
      const topHex = pl.topColor || (isXianxia ? '#CBD5E1' : isHorror ? '#334155' : '#64748B');
      const cliffTex = createMasonrySideTexture(
        cliffHex,
        Math.max(2, Math.round(wM * 0.35)),
        Math.max(1, Math.round(hM * 0.6))
      );

      const topTex = pl.helipad
        ? createHelipadTopTexture()
        : createCarvedStoneTexture(
            topHex,
            isXianxia ? '#64748B' : '#1E293B',
            isXianxia ? '#F8FAFC' : '#94A3B8',
            Math.max(2, Math.round(wM * 0.4)),
            Math.max(2, Math.round(dM * 0.4))
          );

      const cliffMat = pixelMat({ map: cliffTex });
      const topMat = pixelMat({ map: topTex });

      // Main plateau core
      const coreMesh = new THREE.Mesh(
        new THREE.BoxGeometry(wM, hM, dM),
        [cliffMat, cliffMat, topMat, cliffMat, cliffMat, cliffMat]
      );
      coreMesh.position.set(cx, hM * 0.5, cz);
      coreMesh.castShadow = true;
      coreMesh.receiveShadow = true;
      pGroup.add(coreMesh);

      // Faceted Multi-Strata Rock Cliff Ledges + Overhanging Moss Turf Caps (matching Nano Banana Sheet 2 [03])!
      if (isXianxia || !pl.helipad) {
        const strataMats = [
          pixelMat({ map: createMasonrySideTexture(isHorror ? '#1E293B' : '#3B4C5E') }),
          pixelMat({ map: createMasonrySideTexture(isHorror ? '#0F172A' : '#2A394A') }),
          pixelMat({ map: createMasonrySideTexture(isHorror ? '#172033' : '#475B70') }),
        ];
        const fissureMat = pixelMat({ color: '#0F172A' });
        const mossMat = pixelMat({ color: isXianxia ? '#1F6F54' : isHorror ? '#1E3A34' : '#2E7D32' });
        const mossLipMat = pixelMat({ color: isXianxia ? '#34D399' : isHorror ? '#4A7C6B' : '#66BB6A' });

        // Top overhanging mossy turf rim along cliff crown (with clean gaps at stairs)
        const rimSegs = Math.max(4, Math.round(wM / 2.6));
        for (let r = 0; r < rimSegs; r++) {
          const rx = x0 + (wM / rimSegs) * (r + 0.5);
          let nearStair = false;
          for (const st of pl.stairs || []) {
            const sr = getStairWorldRect(pl, st);
            if (sr.side === 'south' && Math.abs(rx * PX_PER_UNIT - (sr.x + sr.w * 0.5)) < sr.w * 0.62) nearStair = true;
          }
          if (!nearStair && !pl.subwayTrain) {
            const lip = new THREE.Mesh(new THREE.BoxGeometry((wM / rimSegs) * 0.92, 0.18, 0.28), mossMat);
            lip.position.set(rx, hM - 0.06, z0 + dM + 0.10);
            pGroup.add(lip);
            const dropTuft = new THREE.Mesh(new THREE.BoxGeometry((wM / rimSegs) * 0.54, 0.16, 0.16), mossLipMat);
            dropTuft.position.set(rx + ((r % 2) - 0.5) * 0.22, hM - 0.20, z0 + dM + 0.18);
            pGroup.add(dropTuft);
          }
        }

        const ledgeCount = Math.max(6, Math.round((wM + dM) * 0.52));
        for (let i = 0; i < ledgeCount; i++) {
          const frac = i / ledgeCount;
          const bw = 1.35 + (i % 3) * 0.62;
          const bd = 0.95 + ((i + 1) % 3) * 0.45;
          const bh = hM * (0.34 + (i % 4) * 0.15);
          let bx = cx;
          let bz = cz;
          if (i % 3 === 0) {
            bx = x0 + 1.0 + ((frac * 1.9) % 0.84) * Math.max(1.2, wM - 2.0);
            bz = z0 + dM + bd * 0.34;
          } else if (i % 3 === 1) {
            bx = x0 - bw * 0.34;
            bz = z0 + 1.0 + ((frac * 2.3) % 0.82) * Math.max(1.2, dM - 2.0);
          } else {
            bx = x0 + wM + bw * 0.34;
            bz = z0 + 1.0 + ((frac * 1.7) % 0.82) * Math.max(1.2, dM - 2.0);
          }

          let blocked = false;
          for (const st of pl.stairs || []) {
            const sr = getStairWorldRect(pl, st);
            if (
              Math.abs(bx - to3DX(sr.x + sr.w * 0.5)) < (sr.w / PX_PER_UNIT) * 0.65 + bw &&
              Math.abs(bz - to3DZ(sr.y + sr.h * 0.5)) < (sr.h / PX_PER_UNIT) * 0.65 + bd
            ) {
              blocked = true;
            }
          }
          if (blocked) continue;

          const rockLow = new THREE.Mesh(new THREE.BoxGeometry(bw * 1.12, bh * 0.56, bd * 1.08), strataMats[(i + 1) % 3]);
          rockLow.position.set(bx, bh * 0.28, bz);
          rockLow.castShadow = true;
          rockLow.receiveShadow = true;
          pGroup.add(rockLow);

          const rockUp = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.88, bh * 0.52, bd * 0.88), strataMats[i % 3]);
          rockUp.position.set(bx + ((i % 2 === 0) ? 0.08 : -0.08), bh * 0.74, bz);
          rockUp.castShadow = true;
          rockUp.receiveShadow = true;
          pGroup.add(rockUp);

          const seam = new THREE.Mesh(new THREE.BoxGeometry(0.10, bh * 0.85, bd * 0.94), fissureMat);
          seam.position.set(bx + 0.12, bh * 0.44, bz + 0.04);
          pGroup.add(seam);

          const mossCap = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.96, 0.15, bd * 0.96), mossMat);
          mossCap.position.set(bx, bh + 0.07, bz + 0.04);
          pGroup.add(mossCap);

          const mossRim = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.68, 0.11, 0.14), mossLipMat);
          mossRim.position.set(bx, bh - 0.02, bz + bd * 0.48);
          pGroup.add(mossRim);
        }
      }

      // 2. Carved Perimeter Balustrades on Top of Plateau (with Stair, Cloud-Bridge, Cloud-Dock & Waterfall Gaps)
      this._buildPlateauBalustrades(pGroup, blueprint, pl, x0, z0, wM, dM, hM, isXianxia, isHorror);

      // 3. Walkable 3D Stepped Staircases
      for (const st of pl.stairs || []) {
        this._buildSteppedStaircase(pGroup, pl, st, hM, isXianxia, isHorror);
      }

      // 4. Cascading 3D Physical Ray-Traced Waterfall is built by WaterPixelRaytracer3D._buildPhysicalWaterfalls!

      // 5. Walk-In 3D Mountain Cave Grotto (山头洞府 with Dollhouse Cutaway!)
      if (pl.grotto) {
        this._buildMountainGrotto3D(pGroup, pl, pl.grotto, hM);
      }

      // 6. Urban Ep04 Executive Helipad & 3D Helicopter
      if (pl.helipad) {
        this._buildHelipadAndHelicopter3D(pGroup, pl, x0, z0, wM, dM, hM);
      }

      // 7. Horror Ep04 404 Midnight Subway Platform & 3D Ghost Subway Train
      if (pl.subwayTrain) {
        this._buildSubwayTrainPlatform3D(pGroup, pl, x0, z0, wM, dM, hM);
      }

      this.group.add(pGroup);
    }

    // Collapse ~870 static mountain/cliff/stair/balustrade meshes into ~18 merged material meshes!
    const dynamicSet = new Set();
    for (const r of this.rotorNodes) dynamicSet.add(r.node);
    for (const c of this.crystalNodes) dynamicSet.add(c.node);
    for (const g of this.grottoCutaways) {
      dynamicSet.add(g.upperGroup);
      batchStaticMeshesInGroup(g.upperGroup);
    }
    for (const pGroup of this.group.children) {
      batchStaticMeshesInGroup(pGroup, dynamicSet);
    }
  }

  _buildPlateauBalustrades(parent, blueprint, pl, x0, z0, wM, dM, hM, isXianxia, isHorror) {
    const railTex = isXianxia
      ? createCarvedStoneTexture('#F1F5F9', '#94A3B8', '#FFFFFF', 2, 1)
      : createMetalPixelTexture(isHorror ? '#334155' : '#64748B', '#CBD5E1', '#0F172A', true);
    const railMat = pixelMat({ map: railTex });
    const goldCapMat = pixelMat({
      color: isXianxia ? '#FACC15' : isHorror ? '#F43F5E' : '#38BDF8',
      emissive: new THREE.Color(isXianxia ? '#B45309' : isHorror ? '#9F1239' : '#0284C7'),
      emissiveIntensity: 0.35,
    });

    const edgeOpenings = collectPlateauEdgeOpenings(blueprint, pl, true);
    const wf = pl.waterfall;

    const isGapAt = (side, worldPx) => {
      for (const [o0, o1] of edgeOpenings[side] || []) {
        if (worldPx >= o0 - 20 && worldPx <= o1 + 20) return true;
      }
      if (wf && wf.side === side) {
        const wfCenter = (side === 'south' || side === 'north' ? pl.x : pl.y) + (wf.offsetPx || 180);
        const wfHalf = (wf.widthPx || 110) * 0.65;
        if (Math.abs(worldPx - wfCenter) <= wfHalf) return true;
      }
      if (pl.subwayTrain && side === 'north') return true;
      return false;
    };

    const stepM = 2.0;
    // North & South edges
    for (const side of ['north', 'south']) {
      const rz = side === 'north' ? z0 + 0.16 : z0 + dM - 0.16;
      const count = Math.max(2, Math.floor(wM / stepM));
      const segW = wM / count;
      for (let i = 0; i < count; i++) {
        const sx = x0 + segW * (i + 0.5);
        if (isGapAt(side, sx * PX_PER_UNIT)) continue;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(segW * 0.92, 0.42, 0.18), railMat);
        bar.position.set(sx, hM + 0.24, rz);
        bar.castShadow = true;
        parent.add(bar);

        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.64, 0.24), railMat);
        post.position.set(x0 + segW * i + 0.12, hM + 0.32, rz);
        parent.add(post);

        const finial = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), goldCapMat);
        finial.position.set(x0 + segW * i + 0.12, hM + 0.7, rz);
        parent.add(finial);
      }
    }

    // West & East edges
    for (const side of ['west', 'east']) {
      const rx = side === 'west' ? x0 + 0.16 : x0 + wM - 0.16;
      const count = Math.max(2, Math.floor(dM / stepM));
      const segD = dM / count;
      for (let i = 0; i < count; i++) {
        const sz = z0 + segD * (i + 0.5);
        if (isGapAt(side, sz * PX_PER_UNIT)) continue;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, segD * 0.92), railMat);
        bar.position.set(rx, hM + 0.24, sz);
        bar.castShadow = true;
        parent.add(bar);
      }
    }
  }

  _buildSteppedStaircase(parent, pl, st, hM, isXianxia, isHorror) {
    const sr = getStairWorldRect(pl, st);
    const sx0 = to3DX(sr.x);
    const sz0 = to3DZ(sr.y);
    const swM = sr.w / PX_PER_UNIT;
    const shM = sr.h / PX_PER_UNIT;

    const stepTex = createCarvedStoneTexture(
      isXianxia ? '#F1F5F9' : isHorror ? '#475569' : '#CBD5E1',
      isXianxia ? '#94A3B8' : '#1E293B',
      '#FFFFFF',
      2,
      1
    );
    const stepMat = pixelMat({ map: stepTex });
    const cheekMat = pixelMat({
      map: createCarvedStoneTexture(isXianxia ? '#CBD5E1' : '#334155', '#1E293B', '#E2E8F0', 1, 1),
    });

    const numSteps = Math.max(8, Math.round(hM * 3.4));
    for (let i = 0; i < numSteps; i++) {
      const frac = (i + 1) / numSteps;
      const stepH = hM * frac;
      if (sr.side === 'south' || sr.side === 'north') {
        const sliceD = shM / numSteps;
        const zPos = sr.side === 'south'
          ? sz0 + shM - sliceD * (i + 0.5)
          : sz0 + sliceD * (i + 0.5);
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(swM, stepH, sliceD + 0.04), stepMat);
        stepMesh.position.set(sx0 + swM * 0.5, stepH * 0.5, zPos);
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        parent.add(stepMesh);
      } else {
        const sliceW = swM / numSteps;
        const xPos = sr.side === 'east'
          ? sx0 + swM - sliceW * (i + 0.5)
          : sx0 + sliceW * (i + 0.5);
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(sliceW + 0.04, stepH, shM), stepMat);
        stepMesh.position.set(xPos, stepH * 0.5, sz0 + shM * 0.5);
        stepMesh.castShadow = true;
        stepMesh.receiveShadow = true;
        parent.add(stepMesh);
      }
    }

    // Stepped Stair Stringer Cheek Walls + Entrance Stone Lantern Pillars
    const lanternMat = pixelMat({
      color: isXianxia ? '#38BDF8' : isHorror ? '#F43F5E' : '#FACC15',
      emissive: new THREE.Color(isXianxia ? '#0EA5E9' : isHorror ? '#E11D48' : '#F59E0B'),
      emissiveIntensity: 0.75,
    });
    if (sr.side === 'south' || sr.side === 'north') {
      const footZ = sr.side === 'south' ? sz0 + shM - 0.18 : sz0 + 0.18;
      for (const sideSign of [-1, 1]) {
        const px = sx0 + swM * 0.5 + sideSign * (swM * 0.5 + 0.18);
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.36), cheekMat);
        pillar.position.set(px, 0.58, footZ);
        pillar.castShadow = true;
        parent.add(pillar);

        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), lanternMat);
        lamp.position.set(px, 1.32, footZ);
        parent.add(lamp);
      }
    }
  }

  _buildWaterfall3D(parent, pl, wf, hM) {
    const wfTex = createWaterfallTexture();
    wfTex.wrapS = THREE.RepeatWrapping;
    wfTex.wrapT = THREE.RepeatWrapping;
    wfTex.repeat.set(1.5, 2.2);
    this.waterfallTextures.push(wfTex);

    const wfMat = new THREE.MeshBasicMaterial({
      map: wfTex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });

    const widthM = (wf.widthPx || 112) / PX_PER_UNIT;
    const xCenter = to3DX(pl.x + (wf.offsetPx || pl.w * 0.5));
    const zEdge = wf.side === 'north' ? to3DZ(pl.y) - 0.08 : to3DZ(pl.y + pl.h) + 0.08;

    // Top spillway lip stream
    const topStream = new THREE.Mesh(new THREE.PlaneGeometry(widthM, 1.6), wfMat);
    topStream.rotation.x = -Math.PI / 2;
    topStream.position.set(xCenter, hM + 0.03, zEdge - 0.75);
    topStream.userData.skipNormalPass = true;
    parent.add(topStream);

    // Vertical cascading waterfall curtain
    const fallMesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, hM + 0.15), wfMat);
    fallMesh.position.set(xCenter, hM * 0.5, zEdge + 0.08);
    fallMesh.userData.skipNormalPass = true;
    parent.add(fallMesh);

    // Pixel splash foam crown at waterfall base
    const foamMat = pixelMat({
      color: '#E0F7FF',
      emissive: new THREE.Color('#7DD3FC'),
      emissiveIntensity: 0.45,
    });
    for (let i = 0; i < 5; i++) {
      const fx = xCenter + (i - 2) * (widthM * 0.22);
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + (i % 2) * 0.08, 0), foamMat);
      puff.position.set(fx, 0.18, zEdge + 0.24);
      puff.userData.skipNormalPass = true;
      parent.add(puff);
      this.crystalNodes.push({ node: puff, baseY: 0.18, phase: i * 1.1, amp: 0.08, spin: 0.8 });
    }
  }

  /**
   * Walk-In 3D Mountain Cave Grotto (山头洞府):
   * Furnished stone cave chamber with stalactites, glowing spirit veins, carved cliff plaque,
   * meditation jade bed / ancient sword tomb / alchemy furnace, and automatic dollhouse roof cutaway!
   */
  _buildMountainGrotto3D(parent, pl, gr, baseHM) {
    const gxWorld = pl.x + gr.relX;
    const gyWorld = pl.y + gr.relY;
    const x0 = to3DX(gxWorld);
    const z0 = to3DZ(gyWorld);
    const wM = gr.w / PX_PER_UNIT;
    const dM = gr.h / PX_PER_UNIT;
    const caveH = (gr.zHeight || 118) / PX_PER_UNIT;
    const cx = x0 + wM * 0.5;
    const cz = z0 + dM * 0.5;

    const grottoGroup = new THREE.Group();
    grottoGroup.name = `Grotto_${gr.id || 'cave'}`;

    const rockTex = createMasonrySideTexture(gr.rockColor || '#334155');
    const rockMat = pixelMat({ map: rockTex });
    const innerFloorMat = pixelMat({
      map: createCarvedStoneTexture('#1E293B', '#0F172A', '#475569', 3, 3),
    });

    // 1. Interior Cave Stone Floor (always visible!)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(wM - 0.3, 0.12, dM - 0.3), innerFloorMat);
    floor.position.set(cx, baseHM + 0.06, cz);
    floor.receiveShadow = true;
    grottoGroup.add(floor);

    // 2. Lower Cave Rock Skirt Walls (always visible even during cutaway so portal & cave bounds stay grounded)
    const lowH = 1.05;
    const wallT = 0.68;
    const doorWM = (gr.doorWidthPx || 124) / PX_PER_UNIT;
    const sideSegW = Math.max(0.6, (wM - doorWM) * 0.5);

    const addBox = (target, bw, bh, bd, px, py, pz, mat = rockMat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.set(px, py, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      target.add(m);
      return m;
    };

    // Lower walls (North, West, East, split South portal)
    addBox(grottoGroup, wM, lowH, wallT, cx, baseHM + lowH * 0.5, z0 + wallT * 0.5);
    addBox(grottoGroup, wallT, lowH, dM, x0 + wallT * 0.5, baseHM + lowH * 0.5, cz);
    addBox(grottoGroup, wallT, lowH, dM, x0 + wM - wallT * 0.5, baseHM + lowH * 0.5, cz);
    addBox(grottoGroup, sideSegW, lowH, wallT, x0 + sideSegW * 0.5, baseHM + lowH * 0.5, z0 + dM - wallT * 0.5);
    addBox(grottoGroup, sideSegW, lowH, wallT, x0 + wM - sideSegW * 0.5, baseHM + lowH * 0.5, z0 + dM - wallT * 0.5);

    // Stone cave portal pillars & carved cliff lintel signboard (always visible at entrance!)
    const jadeMat = pixelMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF', 1, 2) });
    addBox(grottoGroup, 0.52, 2.55, 0.78, cx - doorWM * 0.5 - 0.18, baseHM + 1.28, z0 + dM - 0.34, jadeMat);
    addBox(grottoGroup, 0.52, 2.55, 0.78, cx + doorWM * 0.5 + 0.18, baseHM + 1.28, z0 + dM - 0.34, jadeMat);
    addBox(grottoGroup, doorWM + 1.2, 0.56, 0.86, cx, baseHM + 2.68, z0 + dM - 0.32, rockMat);

    const signTex = createNeonSignTexture(gr.title || '紫霄剑窟', '#1E293B', '#5EEAD4', false);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.62, 0.16),
      pixelMat({ map: signTex, emissive: new THREE.Color('#0D9488'), emissiveIntensity: 0.35 })
    );
    signBoard.position.set(cx, baseHM + 2.75, z0 + dM + 0.14);
    grottoGroup.add(signBoard);

    // 3. Rich Cave Interior Furnishings (Immortal Jade Dais + Sword Tomb / Pill Furnace + Glowing Spirit Crystals!)
    const crystalColor = gr.crystalColor || '#38BDF8';
    const crystalMat = pixelMat({
      color: crystalColor,
      emissive: new THREE.Color(crystalColor),
      emissiveIntensity: 0.85,
    });

    // Central carved jade meditation altar / sword pedestal
    const dais = addBox(grottoGroup, 1.9, 0.42, 1.45, cx, baseHM + 0.24, cz - dM * 0.14, jadeMat);
    dais.receiveShadow = true;

    if (gr.style === 'alchemy_cave') {
      // Immortal bronze pill furnace with glowing fire core inside cave
      const { map: brzMap, emissiveMap: brzEm } = createBronzeRuneTexture('#B45309', '#FACC15');
      const bronzeMat = pixelMat({
        map: brzMap,
        emissive: new THREE.Color('#FFFFFF'),
        emissiveMap: brzEm,
        emissiveIntensity: 0.72,
      });
      const cauldron = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.88, 8), bronzeMat);
      cauldron.position.set(cx, baseHM + 0.88, cz - dM * 0.14);
      grottoGroup.add(cauldron);
      const fireOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
      fireOrb.position.set(cx, baseHM + 1.55, cz - dM * 0.14);
      grottoGroup.add(fireOrb);
      this.crystalNodes.push({ node: fireOrb, baseY: baseHM + 1.55, phase: 0.4, amp: 0.12, spin: 1.8 });
    } else {
      // Floating Ancient Divine Sword embedded above Sword-Tomb Jade Altar!
      const hiltMat = pixelMat({ color: '#FACC15', emissive: new THREE.Color('#B45309'), emissiveIntensity: 0.4 });
      const swordGroup = new THREE.Group();
      swordGroup.position.set(cx, baseHM + 1.45, cz - dM * 0.14);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.65, 0.08), crystalMat);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 0.18), hiltMat);
      guard.position.y = 0.55;
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), hiltMat);
      grip.position.y = 0.82;
      swordGroup.add(blade, guard, grip);
      grottoGroup.add(swordGroup);
      this.crystalNodes.push({ node: swordGroup, baseY: baseHM + 1.45, phase: 1.2, amp: 0.14, spin: 1.1 });
    }

    // Glowing Spirit Crystal Clusters in Cave Corners + Stone Scrolls Table
    const cornerOffsets = [
      [x0 + 1.15, z0 + 1.15],
      [x0 + wM - 1.15, z0 + 1.15],
      [x0 + 1.15, z0 + dM - 1.25],
      [x0 + wM - 1.15, z0 + dM - 1.25],
    ];
    cornerOffsets.forEach(([kx, kz], idx) => {
      for (let s = 0; s < 3; s++) {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.16 + s * 0.04, 0.72 + s * 0.22, 5), crystalMat);
        shard.position.set(kx + (s - 1) * 0.18, baseHM + 0.36 + s * 0.08, kz + (s % 2) * 0.14);
        shard.rotation.z = (s - 1) * 0.24;
        shard.rotation.x = ((idx + s) % 2 === 0 ? 1 : -1) * 0.16;
        grottoGroup.add(shard);
      }
    });

    // Register Cave Interior Light Spec for HD2DRenderer's fixed PointLight pool (zero shader-variant recompilation stalls!)
    this.caveLightSpecs.push({
      worldX: gxWorld + gr.w * 0.5,
      worldY: gyWorld + gr.h * 0.5,
      x: cx,
      y: baseHM + 2.1,
      z: cz,
      color: crystalColor,
      intensity: 2.0,
      distance: Math.max(wM, dM) * 1.45,
      score: 26,
    });

    // 4. Upper Cave Dome & Craggy Mountain Peak Cap (Dollhouse Cutaway Group — hides when hero steps inside!)
    const upperCap = new THREE.Group();
    upperCap.name = 'GrottoUpperCutaway';
    const upH = Math.max(1.4, caveH - lowH);

    addBox(upperCap, wM, upH, wallT, cx, baseHM + lowH + upH * 0.5, z0 + wallT * 0.5);
    addBox(upperCap, wallT, upH, dM, x0 + wallT * 0.5, baseHM + lowH + upH * 0.5, cz);
    addBox(upperCap, wallT, upH, dM, x0 + wM - wallT * 0.5, baseHM + lowH + upH * 0.5, cz);
    addBox(upperCap, sideSegW, upH, wallT, x0 + sideSegW * 0.5, baseHM + lowH + upH * 0.5, z0 + dM - wallT * 0.5);
    addBox(upperCap, sideSegW, upH, wallT, x0 + wM - sideSegW * 0.5, baseHM + lowH + upH * 0.5, z0 + dM - wallT * 0.5);

    // Layered craggy mountain peak dome on top of cave
    addBox(upperCap, wM + 0.5, 0.75, dM + 0.5, cx, baseHM + caveH + 0.35, cz, rockMat);
    addBox(upperCap, wM * 0.72, 0.95, dM * 0.68, cx - 0.2, baseHM + caveH + 1.15, cz - 0.15, rockMat);
    addBox(upperCap, wM * 0.42, 0.85, dM * 0.42, cx + 0.25, baseHM + caveH + 1.95, cz - 0.2, rockMat);

    grottoGroup.add(upperCap);
    parent.add(grottoGroup);

    this.grottoCutaways.push({
      minX: gxWorld - 24,
      maxX: gxWorld + gr.w + 24,
      minY: gyWorld - 24,
      maxY: gyWorld + gr.h + 36,
      upperGroup: upperCap,
    });
  }

  _buildHelipadAndHelicopter3D(parent, pl, x0, z0, wM, dM, hM) {
    // Glowing perimeter helipad landing beacons
    const beaconGreen = pixelMat({ color: '#4ADE80', emissive: new THREE.Color('#16A34A'), emissiveIntensity: 0.95 });
    const beaconAmber = pixelMat({ color: '#FACC15', emissive: new THREE.Color('#D97706'), emissiveIntensity: 0.95 });
    const cx = x0 + wM * 0.5;
    const cz = z0 + dM * 0.5;
    const rad = Math.min(wM, dM) * 0.34;
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.14, 0.22),
        i % 2 === 0 ? beaconGreen : beaconAmber
      );
      lamp.position.set(cx + Math.cos(a) * rad, hM + 0.08, cz + Math.sin(a) * rad);
      parent.add(lamp);
    }

    if (!pl.helicopterOffset) return;
    // Detailed 3D Pixel Executive Helicopter parked on the North-East pad quadrant
    const hx = to3DX(pl.x + pl.helicopterOffset.relX);
    const hz = to3DZ(pl.y + pl.helicopterOffset.relY);

    const heli = new THREE.Group();
    heli.position.set(hx, hM, hz);
    heli.rotation.y = -0.32;

    const bodyMat = pixelMat({ map: createMetalPixelTexture('#0F172A', '#334155', '#020617', true) });
    const goldMat = pixelMat({ color: '#FACC15', emissive: new THREE.Color('#B45309'), emissiveIntensity: 0.25 });
    const glassMat = pixelMat({ color: '#38BDF8', emissive: new THREE.Color('#0284C7'), emissiveIntensity: 0.35 });
    const skidMat = pixelMat({ map: createMetalPixelTexture('#64748B', '#CBD5E1', '#1E293B', false) });

    // Landing skids + struts
    for (const s of [-0.72, 0.72]) {
      const skid = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.14), skidMat);
      skid.position.set(0, 0.08, s);
      heli.add(skid);
      for (const sx of [-0.8, 0.8]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), skidMat);
        strut.position.set(sx, 0.34, s * 0.85);
        heli.add(strut);
      }
    }

    // Main VIP cabin + nose cockpit + golden executive stripe + tail boom + vertical stabilizer
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.32, 1.48), bodyMat);
    cabin.position.set(0, 1.15, 0);
    cabin.castShadow = true;
    heli.add(cabin);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.96, 1.28), glassMat);
    nose.position.set(-1.72, 1.02, 0);
    nose.castShadow = true;
    heli.add(nose);

    const goldStripe = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 1.54), goldMat);
    goldStripe.position.set(-0.1, 1.05, 0);
    heli.add(goldStripe);

    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.44, 0.42), bodyMat);
    tailBoom.position.set(2.65, 1.28, 0);
    tailBoom.castShadow = true;
    heli.add(tailBoom);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.05, 0.16), goldMat);
    tailFin.position.set(3.95, 1.65, 0);
    heli.add(tailFin);

    // Main Rotor Mast + 4-Blade Spinning Rotor
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.48, 8), skidMat);
    mast.position.set(0, 2.02, 0);
    heli.add(mast);

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 2.26, 0);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.06, 0.28), skidMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 6.4), skidMat);
    mainRotor.add(blade1, blade2);
    heli.add(mainRotor);
    this.rotorNodes.push({ node: mainRotor, axis: 'y', speed: 7.5 });

    parent.add(heli);
  }

  _buildSubwayTrainPlatform3D(parent, pl, x0, z0, wM, dM, hM) {
    // Yellow tactile safety line along north platform edge
    const safetyLine = new THREE.Mesh(
      new THREE.BoxGeometry(wM - 0.8, 0.04, 0.28),
      pixelMat({ color: '#FACC15', emissive: new THREE.Color('#B45309'), emissiveIntensity: 0.35 })
    );
    safetyLine.position.set(x0 + wM * 0.5, hM + 0.02, z0 + 0.42);
    parent.add(safetyLine);

    // Overhead Station Route Sign ("404末班站 · 严禁看窗外")
    const pillarMat = pixelMat({ map: createMetalPixelTexture('#334155', '#64748B', '#0F172A', true) });
    const signTex = createNeonSignTexture('404末班地铁', '#0F172A', '#22D3EE', false);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.72, 0.2),
      pixelMat({ map: signTex, emissive: new THREE.Color('#0891B2'), emissiveIntensity: 0.45 })
    );
    signBoard.position.set(x0 + wM * 0.5, hM + 2.85, z0 + 1.35);
    parent.add(signBoard);
    for (const dx of [-1.45, 1.45]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.9, 0.2), pillarMat);
      post.position.set(x0 + wM * 0.5 + dx, hM + 1.45, z0 + 1.35);
      post.castShadow = true;
      parent.add(post);
    }

    // Full 3D Pixel Ghost Subway Train Car parked on the recessed north rail track!
    const trainW = Math.max(8, wM - 3.0);
    const trainH = 3.05;
    const trainD = 3.15;
    const tx = x0 + wM * 0.5;
    const tz = z0 - trainD * 0.56;

    const trainGroup = new THREE.Group();
    trainGroup.position.set(tx, 0, tz);

    const steelMat = pixelMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B', true) });
    const crimsonStripeMat = pixelMat({ color: '#E11D48', emissive: new THREE.Color('#9F1239'), emissiveIntensity: 0.55 });
    const eerieWinMat = pixelMat({ color: '#22D3EE', emissive: new THREE.Color('#0891B2'), emissiveIntensity: 0.75 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(trainW, trainH, trainD), steelMat);
    body.position.set(0, trainH * 0.5 + 0.35, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    trainGroup.add(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(trainW + 0.06, 0.28, trainD + 0.06), crimsonStripeMat);
    stripe.position.set(0, 1.45, 0);
    trainGroup.add(stripe);

    // Subway windows & dark open doorway portals facing the platform (+Z)
    const bayCount = Math.max(4, Math.floor(trainW / 2.6));
    const bayStep = (trainW - 1.6) / bayCount;
    const darkPortalMat = pixelMat({ color: '#090D16' });
    for (let i = 0; i < bayCount; i++) {
      const bx = -trainW * 0.5 + 0.8 + bayStep * (i + 0.5);
      if (i % 2 === 1) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.12), darkPortalMat);
        door.position.set(bx, 1.55, trainD * 0.5 + 0.02);
        trainGroup.add(door);
      } else {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.92, 0.1), eerieWinMat);
        win.position.set(bx, 2.0, trainD * 0.5 + 0.02);
        trainGroup.add(win);
      }
    }

    parent.add(trainGroup);
  }

  updateCutaway(heroWorldX, heroWorldY) {
    for (const g of this.grottoCutaways) {
      const inside =
        heroWorldX >= g.minX &&
        heroWorldX <= g.maxX &&
        heroWorldY >= g.minY &&
        heroWorldY <= g.maxY;
      g.upperGroup.visible = !inside;
    }
  }

  update(dt, time = 0) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    for (const tex of this.waterfallTextures) {
      tex.offset.y = (tex.offset.y + safeDt * 1.45) % 1;
    }
    for (const r of this.rotorNodes) {
      r.node.rotation[r.axis] += safeDt * r.speed;
    }
    const steppedT = Math.floor(time * 12) / 12;
    for (const c of this.crystalNodes) {
      c.node.position.y = c.baseY + Math.sin(steppedT * 2.6 + c.phase) * c.amp;
      if (c.spin) c.node.rotation.y = steppedT * c.spin + c.phase;
    }
  }

  dispose() {
    for (const tex of this.waterfallTextures) {
      tex?.dispose?.();
    }
    this.waterfallTextures = [];
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !m.userData?.sharedPixelMat) m.dispose();
        }
      }
    });
  }
}
