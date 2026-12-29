/**
 * shanghaiGeography.js — 【云海天穹 · 黄金环岛】360° 圆形海岛地理与海洋波浪物理兼容桥接层
 * (240m × 240m, 7680 × 7680 px, 岛心 (3840, 3840))
 */

import {
  ISLAND_WORLD_W,
  ISLAND_WORLD_H,
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  ISLAND_PX_PER_M,
  R_CITADEL_PLAZA,
  R_GUARDIAN_TOWERS,
  R_RING_ROAD_INNER,
  R_CITY_APRON_EDGE,
  R_SHORE_BASE,
  sampleCircularIslandCoastAt,
  sampleCircularBeachHeightM,
  isPointOnCircularIslandRoad,
  toIslandPolar,
} from './circularIslandGeography.ed83dbb1.js';

export const SH_WORLD_W = ISLAND_WORLD_W;
export const SH_WORLD_H = ISLAND_WORLD_H;
export const SH_PX_PER_M = ISLAND_PX_PER_M;

// Empty legacy river/pond arrays (the 360° circular island has zero inland rivers cutting across radial avenues!)
export const HUANGPU_CENTERLINE = [{ x: -9999, y: -9999 }, { x: -9998, y: -9998 }];
export const HUANGPU_HALF_W = 0;
export const SUZHOU_CREEK_CENTERLINE = [{ x: -9999, y: -9999 }, { x: -9998, y: -9998 }];
export const SUZHOU_HALF_W = 0;
export const YUYUAN_POND_POLY = [];
export const YUYUAN_POND_CENTER = { x: -9999, y: -9999 };
export const SHANGHAI_BRIDGE_GAPS = [];
export const SHANGHAI_CAR_ROADS = [];
export const SHANGHAI_SIDEWALK_ZONES = [];
export const SHANGHAI_SPORTS_COURTS = [];

export function getRoadIntersections() { return []; }
export function getResolvedRoadCrosswalks() { return []; }
export function sampleCatmullRom(pts) { return pts || []; }

export function getRibbonPolygonPoints(centerline) {
  const pts = centerline || [];
  return {
    centerPts: pts,
    leftBank: pts,
    rightBank: pts,
    tangents: pts.map(() => ({ x: 1, y: 0 })),
    normals: pts.map(() => ({ x: 0, y: 1 })),
  };
}

export function getHuangpuRibbon() {
  return getRibbonPolygonPoints(HUANGPU_CENTERLINE);
}

export function getSuzhouRibbon() {
  return getRibbonPolygonPoints(SUZHOU_CREEK_CENTERLINE);
}

export function getHuangpuBankPoints() {
  return [];
}

export function isNearBridgeGap() {
  return false;
}

export function sampleShanghaiRiverAt() {
  return { inWater: false, bodyId: '', depthM: 0, edgeDistPx: 0, style: 'urban_mirror' };
}

/**
 * Orbits decorative offshore cruise ships smoothly in a 360° circle out in the deep blue ocean (`R = 3680 px`)!
 */
export function sampleHuangpuCruisePose(u = 0, spanMin = 0.0, spanMax = 1.0) {
  const t = spanMin + (spanMax - spanMin) * Math.max(0, Math.min(1, u));
  const ang = t * Math.PI * 2.0;
  const r = R_SHORE_BASE + 390;
  const x = ISLAND_CENTER_X + Math.cos(ang) * r;
  const y = ISLAND_CENTER_Y + Math.sin(ang) * r;
  const tx = -Math.sin(ang);
  const ty = Math.cos(ang);
  return { x, y, yaw: Math.atan2(tx, ty) };
}

export function isPointOnShanghaiCarRoad(x, y, pad = 0) {
  return isPointOnCircularIslandRoad(x, y, pad);
}

export function isPointInSportsCourt() {
  return false;
}

export function getShanghaiShorelineBounds() {
  return {
    northShoreY: ISLAND_CENTER_Y - R_SHORE_BASE,
    southShoreY: ISLAND_CENTER_Y + R_SHORE_BASE,
    westShoreX: ISLAND_CENTER_X - R_SHORE_BASE,
    eastShoreX: ISLAND_CENTER_X + R_SHORE_BASE,
  };
}

export function sampleShanghaiCoastAt(x, y) {
  return sampleCircularIslandCoastAt(x, y);
}

export const COASTAL_SWASH_MAX_M = 3.85;

export const OCEAN_WAVE_COMPONENTS = [
  { dx: 0.32, dz: 0.947, k: 0.42, amp: 0.145, speed: 1.55, steep: 0.28 },
  { dx: -0.78, dz: 0.625, k: 0.56, amp: 0.095, speed: 1.85, steep: 0.24 },
  { dx: 0.62, dz: -0.785, k: 0.88, amp: 0.055, speed: 2.35, steep: 0.22 },
  { dx: -0.26, dz: -0.965, k: 1.48, amp: 0.026, speed: 3.05, steep: 0.18 },
];

function smoothstepGeo(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function sampleEstuaryBlendAt(xPx, yPx) {
  const c = sampleCircularIslandCoastAt(xPx, yPx);
  const t = Math.max(0, Math.min(1, (180 - c.distFromShorePx) / 290));
  return t * t * (3 - 2 * t);
}

export function sampleCoastalSwashM(xM, zM, elapsed = 0) {
  const phaseWarp = 0.55 * Math.sin(xM * 0.16 + zM * 0.13) + 0.35 * Math.cos(xM * 0.31 - zM * 0.24);
  const ph = elapsed * 1.18 + phaseWarp;
  const u = 0.5 + 0.5 * Math.sin(ph + 0.28 * Math.sin(ph));
  const s2 = Math.sin(elapsed * 2.36 + phaseWarp * 1.6 - 0.85);
  return 0.42 + (0.72 * Math.pow(u, 1.35) + 0.28 * (0.5 + 0.5 * s2)) * 2.85;
}

export function sampleBeachHeightM(xPx, yPx) {
  return sampleCircularBeachHeightM(xPx, yPx);
}

export function sampleBeachSlope(xPx, yPx) {
  const epsPx = 8;
  const epsM = epsPx / SH_PX_PER_M;
  const dhdx = (sampleBeachHeightM(xPx + epsPx, yPx) - sampleBeachHeightM(xPx - epsPx, yPx)) / (2 * epsM);
  const dhdz = (sampleBeachHeightM(xPx, yPx + epsPx) - sampleBeachHeightM(xPx, yPx - epsPx)) / (2 * epsM);
  return { dhdx, dhdz };
}

function sampleOceanShoalFactor(coastDepthM) {
  return smoothstepGeo(-0.35, 1.2, coastDepthM) * (1.0 + 0.38 * Math.exp(-Math.pow((coastDepthM - 2.2) / 2.6, 2)));
}

export function sampleOceanWaveHeight(xM, zM, elapsed = 0, coastDepthM = 4.0) {
  const shoal = sampleOceanShoalFactor(coastDepthM);
  let y = 0;
  for (let i = 0; i < OCEAN_WAVE_COMPONENTS.length; i++) {
    const w = OCEAN_WAVE_COMPONENTS[i];
    const f = w.k * (w.dx * xM + w.dz * zM) - w.speed * elapsed;
    y += w.amp * shoal * Math.sin(f);
  }
  return y;
}

export function sampleOceanWaveSlope(xM, zM, elapsed = 0, coastDepthM = 4.0) {
  const shoal = sampleOceanShoalFactor(coastDepthM);
  let dhdx = 0;
  let dhdz = 0;
  for (let i = 0; i < OCEAN_WAVE_COMPONENTS.length; i++) {
    const w = OCEAN_WAVE_COMPONENTS[i];
    const f = w.k * (w.dx * xM + w.dz * zM) - w.speed * elapsed;
    const d = w.k * w.amp * shoal * Math.cos(f);
    dhdx += w.dx * d;
    dhdz += w.dz * d;
  }
  return { dhdx, dhdz };
}

export const SHANGHAI_LAWN_REGIONS = {
  peoplesSquare: { x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y, r: R_CITADEL_PLAZA, turfTopY: 0.08 },
  lujiazuiOval: { x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y, rx: R_RING_ROAD_INNER - 90, ry: R_RING_ROAD_INNER - 90, turfTopY: 0.06 },
  orientalPearlPad: { x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y, r: 440 },
  riversideHalfWidthPx: 0,
};

/**
 * Circular emerald park lawn belts inside the Ring-4 Guardian Skyscraper Garden (`R = 560..1030 px`),
 * strictly excluding the 8 radial boulevards and tower footprints!
 */
export function sampleShanghaiLawnAt(x, y) {
  const { r } = toIslandPolar(x, y);
  if (r < R_CITADEL_PLAZA + 24 || r > R_RING_ROAD_INNER - 92) {
    return { onLawn: false, surfaceY: 0, region: '' };
  }
  if (isPointOnCircularIslandRoad(x, y, 16)) {
    return { onLawn: false, surfaceY: 0, region: '' };
  }
  // Exclude 8 Guardian Tower footprints
  for (let k = 0; k < 8; k++) {
    const theta = (k + 0.5) * (Math.PI / 4);
    const tx = ISLAND_CENTER_X + Math.cos(theta) * R_GUARDIAN_TOWERS;
    const ty = ISLAND_CENTER_Y + Math.sin(theta) * R_GUARDIAN_TOWERS;
    if (Math.hypot(x - tx, y - ty) < 156) {
      return { onLawn: false, surfaceY: 0, region: '' };
    }
  }
  return { onLawn: true, surfaceY: 0.055, region: 'guardian_garden_ring' };
}

export function isValidShanghaiPropSpot(x, y, buildings = [], pad = 28) {
  const { r } = toIslandPolar(x, y);
  if (r > R_CITY_APRON_EDGE - 32 || r < 460) return false;
  if (isPointOnCircularIslandRoad(x, y, 14)) return false;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const bx = b.x || 0;
    const by = b.y ?? 96;
    const bw = b.w || 192;
    const bd = b.d || 160;
    if (x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bd + pad) {
      return false;
    }
  }
  return true;
}
