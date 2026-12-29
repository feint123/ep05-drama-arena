/**
 * shanghaiGeography.js — 微缩魔都【小上海】单一事实来源地形与城市路网拓扑模块
 * (7680 × 5376 px, 240m × 168m — V5 扩展 2.25× 面积，含完整路网、人行道分区与网球/篮球运动公园)
 */

export const SH_WORLD_W = 7680;
export const SH_WORLD_H = 5376;
export const SH_PX_PER_M = 32;

// 1. Huangpu River iconic Lujiazui U-bend centerline (South -> Bund Crescent -> North Bend -> East!)
export const HUANGPU_CENTERLINE = [
  { x: 4140, y: 5460 },
  { x: 4090, y: 4700 },
  { x: 4050, y: 3980 },
  { x: 4110, y: 3200 },
  { x: 4230, y: 2420 },
  { x: 4470, y: 1700 },
  { x: 4890, y: 1080 },
  { x: 5490, y: 675 },
  { x: 6210, y: 480 },
  { x: 6960, y: 420 },
  { x: 7780, y: 412 },
];
export const HUANGPU_HALF_W = 260;

// 2. Suzhou Creek meandering west -> east into Huangpu River confluence at Waibaidu Bridge!
export const SUZHOU_CREEK_CENTERLINE = [
  { x: -80, y: 1590 },
  { x: 780, y: 1545 },
  { x: 1680, y: 1500 },
  { x: 2520, y: 1550 },
  { x: 3270, y: 1492 },
  { x: 3780, y: 1440 },
  { x: 4470, y: 1485 },
];
export const SUZHOU_HALF_W = 86;

// 3. Organic Yuyuan Classical Garden Lotus Pond polygon around (2520, 4040)
export const YUYUAN_POND_POLY = [
  { x: 2150, y: 3960 },
  { x: 2230, y: 3820 },
  { x: 2410, y: 3760 },
  { x: 2620, y: 3770 },
  { x: 2810, y: 3845 },
  { x: 2900, y: 3990 },
  { x: 2870, y: 4160 },
  { x: 2740, y: 4270 },
  { x: 2540, y: 4320 },
  { x: 2330, y: 4280 },
  { x: 2180, y: 4160 },
  { x: 2130, y: 4060 },
];
export const YUYUAN_POND_CENTER = { x: 2520, y: 4040 };

// Bridge openings where embankment stone curbs / balustrades break cleanly for crossings (Oriented Bounding Boxes)
export const SHANGHAI_BRIDGE_GAPS = [
  // North Bend Huangpu Cable Bridge (rotationY: -0.82, spans local X, halfSpan incl. ramps = 362px)
  { x: 4890, y: 1080, halfSpanPx: 376, halfWidthPx: 112, rotationY: -0.82, rotate90: false },
  // South Bund Huangpu Cable Bridge (rotationY: 0.04, spans local X, halfSpan incl. ramps = 350px)
  { x: 4080, y: 4680, halfSpanPx: 366, halfWidthPx: 112, rotationY: 0.04, rotate90: false },
  // Waibaidu Steel-Truss Bridge (aligned 1:1 with `bund_ave` centerline x=3730)
  { x: 3730, y: 1444, halfSpanPx: 202, halfWidthPx: 112, rotationY: 0, rotate90: true },
  // Xizang West Rd Suzhou Creek Bridge
  { x: 900, y: 1540, halfSpanPx: 138, halfWidthPx: 98, rotationY: 0, rotate90: true },
  // Xizang Rd & Henan Rd Suzhou Creek Bridges
  { x: 1680, y: 1500, halfSpanPx: 138, halfWidthPx: 98, rotationY: 0, rotate90: true },
  { x: 2780, y: 1545, halfSpanPx: 138, halfWidthPx: 98, rotationY: 0, rotate90: true },
  // Yuyuan Jiuqu Bridge entrances (north & south lotus pond curb openings)
  { x: 2460, y: 4036, halfSpanPx: 306, halfWidthPx: 58, rotationY: 0, rotate90: true },
];

// ==================== UNIFIED STRUCTURED URBAN ROAD GRAPH ====================
// Note: `.crosswalks` holds mid-block crosswalks ONLY; intersection leg crosswalks & stop lines
// are derived deterministically via `getResolvedRoadCrosswalks(road)`.
export const SHANGHAI_CAR_ROADS = [
  {
    id: 'north_bund_ave', x0: 180, y0: 1120, x1: 3870, y1: 1280,
    axis: 'h', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: true,
    crosswalks: [3420],
  },
  {
    id: 'beijing_east_rd', x0: 180, y0: 1700, x1: 3740, y1: 1860,
    axis: 'h', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: true,
    crosswalks: [3420],
  },
  {
    id: 'yanan_east_rd', x0: 120, y0: 2660, x1: 3740, y1: 2900,
    axis: 'h', lanes: 4, hasMedianGuardrail: true, hasCurbGuardrail: true,
    crosswalks: [1680, 2240, 3460],
  },
  {
    id: 'fuxing_south_rd', x0: 180, y0: 4640, x1: 3760, y1: 4820,
    axis: 'h', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: true,
    crosswalks: [1680, 2520, 3360],
  },
  {
    id: 'xizang_west_rd', x0: 820, y0: 1120, x1: 980, y1: 4820,
    axis: 'v', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: true,
    crosswalks: [2260, 3680],
  },
  {
    id: 'henan_middle_rd', x0: 2700, y0: 1120, x1: 2860, y1: 2900,
    axis: 'v', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: true,
    crosswalks: [2260],
  },
  {
    id: 'bund_ave', x0: 3640, y0: 1596, x1: 3820, y1: 4820,
    axis: 'v', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: false,
    crosswalks: [2260, 3560, 4220],
  },
  {
    id: 'pudong_century_blvd', x0: 4580, y0: 3180, x1: 7500, y1: 3420,
    axis: 'h', lanes: 4, hasMedianGuardrail: true, hasCurbGuardrail: true,
    crosswalks: [5480, 6280],
  },
  {
    id: 'pudong_sports_rd', x0: 4580, y0: 3920, x1: 7500, y1: 4080,
    axis: 'h', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: true,
    crosswalks: [5600, 6480],
  },
  {
    id: 'pudong_binjiang_ave', x0: 4580, y0: 2780, x1: 4760, y1: 4760,
    axis: 'v', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: true,
    crosswalks: [4320],
  },
  {
    id: 'pudong_east_ave', x0: 7340, y0: 1800, x1: 7500, y1: 4080,
    axis: 'v', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: true,
    crosswalks: [2480],
  },
  {
    id: 'south_bridge_east_approach', x0: 4410, y0: 4586, x1: 4760, y1: 4760,
    axis: 'h', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: false,
    crosswalks: [],
  },
  {
    id: 'tibet_creek_link_n', x0: 1600, y0: 1120, x1: 1760, y1: 1410,
    axis: 'v', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: false,
    crosswalks: [],
  },
  {
    id: 'tibet_creek_link_s', x0: 1600, y0: 1590, x1: 1760, y1: 1860,
    axis: 'v', lanes: 2, hasMedianGuardrail: false, hasCurbGuardrail: false,
    crosswalks: [],
  },
];

export function getRoadIntersections(road) {
  const out = [];
  for (let i = 0; i < SHANGHAI_CAR_ROADS.length; i++) {
    const other = SHANGHAI_CAR_ROADS[i];
    if (other.id === road.id || other.axis === road.axis) continue;
    if (
      road.x0 <= other.x1 &&
      road.x1 >= other.x0 &&
      road.y0 <= other.y1 &&
      road.y1 >= other.y0
    ) {
      out.push({
        start: road.axis === 'h' ? other.x0 : other.y0,
        end: road.axis === 'h' ? other.x1 : other.y1,
        other,
      });
    }
  }
  out.sort((a, b) => a.start - b.start);
  return out;
}

export function getResolvedRoadCrosswalks(road) {
  const roadStart = road.axis === 'h' ? road.x0 : road.y0;
  const roadEnd = road.axis === 'h' ? road.x1 : road.y1;
  const intersections = getRoadIntersections(road);
  const raw = [];

  for (const ix of intersections) {
    if (ix.start - roadStart >= 96) {
      raw.push({ pos: ix.start - 36, kind: 'intersection', stopSide: -1 });
    }
    if (roadEnd - ix.end >= 96) {
      raw.push({ pos: ix.end + 36, kind: 'intersection', stopSide: 1 });
    }
  }

  for (const cw of road.crosswalks || []) {
    if (cw < roadStart + 80 || cw > roadEnd - 80) continue;
    let blocked = false;
    for (const ix of intersections) {
      if (cw >= ix.start - 96 && cw <= ix.end + 96) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      raw.push({ pos: cw, kind: 'midblock', stopSide: 0 });
    }
  }

  raw.sort((a, b) => a.pos - b.pos);
  const deduped = [];
  for (const item of raw) {
    const prev = deduped[deduped.length - 1];
    if (prev && Math.abs(item.pos - prev.pos) < 80) {
      if (prev.kind !== 'intersection' && item.kind === 'intersection') {
        deduped[deduped.length - 1] = item;
      }
      continue;
    }
    deduped.push(item);
  }
  return deduped;
}

// ==================== MULTI-MATERIAL SIDEWALK & DISTRICT PLAZA ZONES ====================
export const SHANGHAI_SIDEWALK_ZONES = [
  // North Bund Heritage Terrace
  { id: 'sw_north_bund', x: 180, y: 660, w: 3560, h: 460, material: 'sidewalk_granite', hasBlindPath: true, blindAxis: 'h', blindOffset: 424 },
  // People's Square West Pad
  { id: 'sw_peoples_sq', x: 160, y: 1860, w: 660, h: 800, material: 'sidewalk_granite', hasBlindPath: false },
  // Nanjing East Rd Pedestrian Mall (warm sandstone promenade with brass tram rails!)
  { id: 'sw_nanjing_mall', x: 980, y: 1860, w: 2660, h: 800, material: 'nanjing_promenade', hasBlindPath: true, blindAxis: 'h', blindOffset: 760 },
  // Bund Heritage Building Terrace
  { id: 'sw_bund_terrace', x: 3180, y: 2900, w: 460, h: 1740, material: 'bund_granite', hasBlindPath: true, blindAxis: 'v', blindOffset: 426 },
  // Xintiandi Shikumen Bluestone Lilong
  { id: 'sw_shikumen', x: 980, y: 2900, w: 980, h: 1740, material: 'shikumen_bluestone', hasBlindPath: true, blindAxis: 'h', blindOffset: 38 },
  // Yuyuan Old Town Jiangnan Flagstone
  { id: 'sw_yuyuan', x: 1960, y: 2900, w: 1220, h: 1740, material: 'yuyuan_pebble_flagstone', hasBlindPath: false },
  // West Puxi Riverside Sports Park apron
  { id: 'sw_puxi_sports', x: 140, y: 2900, w: 680, h: 1740, material: 'sidewalk_granite', hasBlindPath: true, blindAxis: 'v', blindOffset: 644 },
  // Pudong Financial Mid Terrace (north of Century Blvd)
  { id: 'sw_pd_mid', x: 4760, y: 2740, w: 2580, h: 440, material: 'sidewalk_granite', hasBlindPath: true, blindAxis: 'h', blindOffset: 406 },
  // Pudong Financial South Terrace (between Century Blvd & Sports Rd)
  { id: 'sw_pd_south', x: 4760, y: 3420, w: 2580, h: 500, material: 'sidewalk_granite', hasBlindPath: true, blindAxis: 'h', blindOffset: 36 },
  // Pudong Binjiang Sports Park & Helipad Terrace
  { id: 'sw_pd_sports', x: 4760, y: 4080, w: 2740, h: 980, material: 'sidewalk_granite', hasBlindPath: true, blindAxis: 'h', blindOffset: 36 },
];

// ==================== SPORTS PARK COURTS (2 TENNIS + 2 BASKETBALL) ====================
export const SHANGHAI_SPORTS_COURTS = [
  {
    id: 'tennis_puxi',
    kind: 'tennis',
    name: '浦西滨江网球场',
    x: 220, y: 3020, w: 460, h: 720,
    orientation: 'v', // net runs E-W across w
    gateSide: 'east', // opens toward Xizang West Rd sidewalk!
  },
  {
    id: 'basketball_puxi',
    kind: 'basketball',
    name: '浦西街头篮球场',
    x: 220, y: 3860, w: 460, h: 680,
    orientation: 'v', // hoops at north & south baselines
    gateSide: 'east',
  },
  {
    id: 'tennis_pudong',
    kind: 'tennis',
    name: '陆家嘴滨江网球场',
    x: 5680, y: 4200, w: 720, h: 460,
    orientation: 'h', // net runs N-S across h
    gateSide: 'north', // opens toward Pudong Sports Rd sidewalk!
  },
  {
    id: 'basketball_pudong',
    kind: 'basketball',
    name: '陆家嘴滨江篮球场',
    x: 6560, y: 4200, w: 720, h: 460,
    orientation: 'h', // hoops at west & east baselines
    gateSide: 'north',
  },
];

// ==================== SPLINE & WATER QUERIES ====================
export function sampleCatmullRom(pts, samplesPerSeg = 8) {
  if (!pts || pts.length < 2) return pts || [];
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (
        (2 * p1.x) +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
      );
      const y = 0.5 * (
        (2 * p1.y) +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
      );
      out.push({ x, y });
    }
  }
  out.push({ x: pts[n - 1].x, y: pts[n - 1].y });
  return out;
}

export function getRibbonPolygonPoints(centerline, halfWidthPx, samplesPerSeg = 8) {
  const centerPts = sampleCatmullRom(centerline, samplesPerSeg);
  const leftBank = [];
  const rightBank = [];
  const tangents = [];
  const normals = [];
  const n = centerPts.length;
  for (let i = 0; i < n; i++) {
    const prev = centerPts[Math.max(0, i - 1)];
    const next = centerPts[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = ty;
    const ny = -tx;
    tangents.push({ x: tx, y: ty });
    normals.push({ x: nx, y: ny });
    leftBank.push({ x: centerPts[i].x + nx * halfWidthPx, y: centerPts[i].y + ny * halfWidthPx });
    rightBank.push({ x: centerPts[i].x - nx * halfWidthPx, y: centerPts[i].y - ny * halfWidthPx });
  }
  return { centerPts, leftBank, rightBank, tangents, normals };
}

let _hpCache = null;
let _szCache = null;

export function getHuangpuRibbon() {
  if (!_hpCache) _hpCache = getRibbonPolygonPoints(HUANGPU_CENTERLINE, HUANGPU_HALF_W, 8);
  return _hpCache;
}

export function getSuzhouRibbon() {
  if (!_szCache) _szCache = getRibbonPolygonPoints(SUZHOU_CREEK_CENTERLINE, SUZHOU_HALF_W, 7);
  return _szCache;
}

export function getHuangpuBankPoints(side = 'west') {
  const r = getHuangpuRibbon();
  return side === 'west' ? r.leftBank : r.rightBank;
}

export function isNearBridgeGap(x, y, extraPad = 0) {
  const spanExtra = Math.max(0, extraPad);
  for (const g of SHANGHAI_BRIDGE_GAPS) {
    const dx = x - g.x;
    const dy = y - g.y;
    const ry = g.rotationY || 0;
    const cosR = Math.cos(ry);
    const sinR = Math.sin(ry);
    const lx = dx * cosR - dy * sinR;
    const lz = dx * sinR + dy * cosR;
    const along = g.rotate90 ? lz : lx;
    const across = g.rotate90 ? lx : lz;
    if (Math.abs(along) <= g.halfSpanPx + spanExtra && Math.abs(across) <= g.halfWidthPx + extraPad) {
      return true;
    }
  }
  return false;
}

function distToPolylineAndNearest(pts, px, py) {
  let minD = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const len2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / len2));
    const cx = a.x + vx * t;
    const cy = a.y + vy * t;
    const d = Math.hypot(px - cx, py - cy);
    if (d < minD) minD = d;
  }
  return minD;
}

function pointInPolyAndEdgeDist(poly, px, py) {
  let inside = false;
  let minEdge = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j];
    const b = poly[i];
    const intersect = ((b.y > py) !== (a.y > py)) &&
      (px < (a.x - b.x) * (py - b.y) / ((a.y - b.y) || 1e-6) + b.x);
    if (intersect) inside = !inside;
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const len2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / len2));
    const d = Math.hypot(px - (a.x + vx * t), py - (a.y + vy * t));
    if (d < minEdge) minEdge = d;
  }
  return { inside, edgeDistPx: minEdge };
}

export function sampleShanghaiRiverAt(x, y, marginPx = 0) {
  const hp = getHuangpuRibbon();
  const dHp = distToPolylineAndNearest(hp.centerPts, x, y);
  const hpEffectiveHalf = HUANGPU_HALF_W + marginPx - 12;
  if (dHp <= hpEffectiveHalf) {
    const edgeDistPx = Math.max(0, hpEffectiveHalf - dHp);
    const edgeM = edgeDistPx / SH_PX_PER_M;
    const depthM = edgeM < 0.85 ? (0.12 + (edgeM / 0.85) * 0.42) : Math.min(1.65, 0.54 + (edgeM - 0.85) * 0.36);
    return {
      inWater: true,
      bodyId: 'urb_huangpu_river',
      depthM,
      edgeDistPx,
      style: 'urban_mirror',
    };
  }

  const sz = getSuzhouRibbon();
  const dSz = distToPolylineAndNearest(sz.centerPts, x, y);
  const szEffectiveHalf = SUZHOU_HALF_W + marginPx - 10;
  if (dSz <= szEffectiveHalf) {
    const edgeDistPx = Math.max(0, szEffectiveHalf - dSz);
    const edgeM = edgeDistPx / SH_PX_PER_M;
    const depthM = edgeM < 0.72 ? (0.10 + (edgeM / 0.72) * 0.38) : Math.min(1.25, 0.48 + (edgeM - 0.72) * 0.34);
    return {
      inWater: true,
      bodyId: 'urb_suzhou_creek',
      depthM,
      edgeDistPx,
      style: 'urban_mirror',
    };
  }

  const yuy = pointInPolyAndEdgeDist(YUYUAN_POND_POLY, x, y);
  if (yuy.inside || (marginPx > 0 && yuy.edgeDistPx <= marginPx)) {
    const edgeDistPx = Math.max(0, yuy.inside ? yuy.edgeDistPx - 8 : 0);
    const edgeM = edgeDistPx / SH_PX_PER_M;
    const depthM = edgeM < 0.75 ? (0.10 + (edgeM / 0.75) * 0.36) : Math.min(1.05, 0.46 + (edgeM - 0.75) * 0.32);
    return {
      inWater: true,
      bodyId: 'urb_yuyuan_pond',
      depthM,
      edgeDistPx,
      style: 'park_pond',
    };
  }

  return { inWater: false, bodyId: '', depthM: 0, edgeDistPx: 0, style: 'urban_mirror' };
}

export function sampleHuangpuCruisePose(u = 0, spanMin = 0.20, spanMax = 0.50) {
  const hp = getHuangpuRibbon();
  const pts = hp.centerPts;
  const iStart = Math.floor(pts.length * spanMin);
  const iEnd = Math.floor(pts.length * spanMax);
  const tClamped = Math.max(0, Math.min(1, u));
  const fIdx = iStart + (iEnd - iStart) * tClamped;
  const idx0 = Math.min(pts.length - 2, Math.max(0, Math.floor(fIdx)));
  const frac = fIdx - idx0;
  const a = pts[idx0];
  const b = pts[idx0 + 1];
  const x = a.x + (b.x - a.x) * frac;
  const y = a.y + (b.y - a.y) * frac;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const yaw = Math.atan2(dx, dy);
  return { x, y, yaw };
}

export function isPointOnShanghaiCarRoad(x, y, pad = 0) {
  for (let i = 0; i < SHANGHAI_CAR_ROADS.length; i++) {
    const r = SHANGHAI_CAR_ROADS[i];
    if (x >= r.x0 - pad && x <= r.x1 + pad && y >= r.y0 - pad && y <= r.y1 + pad) {
      return true;
    }
  }
  return false;
}

export function isPointInSportsCourt(x, y, pad = 0) {
  for (let i = 0; i < SHANGHAI_SPORTS_COURTS.length; i++) {
    const c = SHANGHAI_SPORTS_COURTS[i];
    if (x >= c.x - pad && x <= c.x + c.w + pad && y >= c.y - pad && y <= c.y + c.h + pad) {
      return true;
    }
  }
  return false;
}

// ==================== COASTAL SHORELINE, BEACH & SHARED OCEAN WAVE MATH ====================
export function getShanghaiShorelineBounds(x, y) {
  const northShoreY = 250 + Math.sin(x * 0.0022) * 34 + Math.sin(x * 0.0055) * 16;
  const southShoreY = 5240 + Math.sin(x * 0.0020) * 28 + Math.cos(x * 0.0046) * 12;
  const westShoreX = 68 + Math.sin(y * 0.0025) * 20 + Math.cos(y * 0.0051) * 10;
  const eastShoreX = 7612 + Math.sin(y * 0.0024) * 24 + Math.cos(y * 0.0053) * 10;
  return { northShoreY, southShoreY, westShoreX, eastShoreX };
}

/**
 * Pure-math coastal zone & bathymetry sampler shared by rendering, PCG, and gameplay physics.
 * Returns signed `distFromShorePx` (>0 inland, <0 offshore ocean), sand/wet/ocean flags,
 * `waterDepthM`, and outward-to-land unit `shoreNormal { nx, ny }`.
 */
export function sampleShanghaiCoastAt(x, y) {
  const { northShoreY, southShoreY, westShoreX, eastShoreX } = getShanghaiShorelineBounds(x, y);
  const dN = y - northShoreY;
  const dS = southShoreY - y;
  const dW = x - westShoreX;
  const dE = eastShoreX - x;

  let distFromShorePx = dN;
  let nx = 0;
  let ny = 1; // points inland (from ocean onto beach)
  if (dS < distFromShorePx) { distFromShorePx = dS; nx = 0; ny = -1; }
  if (dW < distFromShorePx) { distFromShorePx = dW; nx = 1; ny = 0; }
  if (dE < distFromShorePx) { distFromShorePx = dE; nx = -1; ny = 0; }

  // City dry-plate inner margin (strictly outside all sidewalks & roads!)
  const inCityApron = x >= 146 && x <= 7496 && y >= 660 && y <= 5060;
  if (inCityApron) {
    return {
      zone: 'city',
      isSand: false,
      isWetSand: false,
      isOcean: false,
      distFromShorePx,
      waterDepthM: 0,
      shoreNormal: { nx, ny },
    };
  }

  if (distFromShorePx < 0) {
    const offPx = -distFromShorePx;
    const waterDepthM = offPx < 90
      ? (0.06 + (offPx / 90) * 0.42)
      : Math.min(2.2, 0.48 + ((offPx - 90) / 140) * 1.45);
    return {
      zone: offPx < 90 ? 'shallow_sea' : 'deep_sea',
      isSand: false,
      isWetSand: false,
      isOcean: true,
      distFromShorePx,
      waterDepthM,
      shoreNormal: { nx, ny },
    };
  }

  const isWetSand = distFromShorePx < 36;
  return {
    zone: isWetSand ? 'wet_sand' : 'dry_sand',
    isSand: true,
    isWetSand,
    isOcean: false,
    distFromShorePx,
    waterDepthM: 0,
    shoreNormal: { nx, ny },
  };
}

/**
 * Exact 4-component Gerstner/Trochoidal ocean wave parameters shared between JS buoyancy
 * physics and the GLSL ocean vertex shader (`CoastalOceanShaders3D.js`).
 */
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

/**
 * Smooth estuary transition factor from inland river (`0.0` at >= 180px inland)
 * across the shoreline (`~0.62` at `dist = 0`) to open ocean (`1.0` at <= -110px offshore).
 */
export function sampleEstuaryBlendAt(xPx, yPx) {
  const c = sampleShanghaiCoastAt(xPx, yPx);
  // Reverse edge order cleanly so inland (positive dist) -> 0.0 and offshore (negative dist) -> 1.0
  const t = Math.max(0, Math.min(1, (180 - c.distFromShorePx) / 290));
  return t * t * (3 - 2 * t);
}

/**
 * Dynamic swash run-up distance inland (in meters, ~0.40m..3.85m) along the beach.
 * Asymmetric wave run-up curve: fast surge up, slower drain back down the foreshore slope.
 * Kept verbatim in sync with `coastalSwashM()` in `CoastalOceanShaders3D.js`.
 */
export function sampleCoastalSwashM(xM, zM, elapsed = 0) {
  const phaseWarp = 0.55 * Math.sin(xM * 0.16 + zM * 0.13) + 0.35 * Math.cos(xM * 0.31 - zM * 0.24);
  const ph = elapsed * 1.18 + phaseWarp;
  const u = 0.5 + 0.5 * Math.sin(ph + 0.28 * Math.sin(ph));
  const s2 = Math.sin(elapsed * 2.36 + phaseWarp * 1.6 - 0.85);
  return 0.42 + (0.72 * Math.pow(u, 1.35) + 0.28 * (0.5 + 0.5 * s2)) * 2.85;
}

/**
 * Sculpted 3D beach topography (meters):
 * - River mouths: -0.45m (kept open to the sea)
 * - Inner city apron: +0.095m (tucked cleanly beneath raised 0.11m granite sidewalks)
 * - Submerged seabed: drops cleanly below Gerstner wave troughs (-0.06m -> -1.65m) so ZERO sand patches clip water!
 * - Foreshore concave swash slope -> backshore berm -> lush rolling coastal dunes tapering cleanly to city edge
 */
export function sampleBeachHeightM(xPx, yPx) {
  const river = sampleShanghaiRiverAt(xPx, yPx, 10);
  if (river.inWater) return -0.45;

  const c = sampleShanghaiCoastAt(xPx, yPx);
  if (c.zone === 'city') return 0.095;

  if (c.distFromShorePx < 0) {
    const offM = -c.distFromShorePx / SH_PX_PER_M;
    const slope = -0.06 - Math.min(1.59, offM * 0.28);
    const sandbar = 0.05 * Math.exp(-Math.pow((offM - 7.5) / 2.6, 2));
    return Math.min(-0.08, slope + sandbar);
  }

  const inM = c.distFromShorePx / SH_PX_PER_M;
  const t = Math.max(0, Math.min(1, inM / 4.2));
  const foreshore = -0.06 + 0.34 * Math.pow(t, 0.80);

  const distToCityX = Math.max(146 - xPx, xPx - 7496, 0);
  const distToCityY = Math.max(660 - yPx, yPx - 5060, 0);
  const distToCityM = Math.hypot(distToCityX, distToCityY) / SH_PX_PER_M;
  const cityBlend = smoothstepGeo(0.0, 2.2, distToCityM);

  const xM = xPx / SH_PX_PER_M;
  const zM = yPx / SH_PX_PER_M;
  const duneEnv = smoothstepGeo(2.2, 5.4, inM) * cityBlend;
  const dunes = (
    0.16 * Math.sin(xM * 0.20 + zM * 0.14) +
    0.09 * Math.cos(xM * 0.39 - zM * 0.27) +
    0.045 * Math.sin(xM * 0.72 + zM * 0.56)
  ) * duneEnv;

  const rawBeach = foreshore + dunes;
  return 0.095 * (1 - cityBlend) + rawBeach * cityBlend;
}

/**
 * Finite-difference beach surface slope (dh/dx, dh/dz) over ±0.25m (±8px).
 */
export function sampleBeachSlope(xPx, yPx) {
  const epsPx = 8;
  const epsM = epsPx / SH_PX_PER_M;
  const dhdx = (sampleBeachHeightM(xPx + epsPx, yPx) - sampleBeachHeightM(xPx - epsPx, yPx)) / (2 * epsM);
  const dhdz = (sampleBeachHeightM(xPx, yPx + epsPx) - sampleBeachHeightM(xPx, yPx - epsPx)) / (2 * epsM);
  return { dhdx, dhdz };
}

/**
 * Shoaling envelope: swells grow taller and steeper in the 1..4m breaker zone and taper in the swash sheet.
 */
function sampleOceanShoalFactor(coastDepthM) {
  return smoothstepGeo(-0.35, 1.2, coastDepthM) * (1.0 + 0.38 * Math.exp(-Math.pow((coastDepthM - 2.2) / 2.6, 2)));
}

/**
 * Exact 4-component Gerstner/Trochoidal ocean wave vertical sum (in world meters) matched verbatim
 * by the GLSL ocean vertex shader (`CoastalOceanShaders3D.js`).
 */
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

/**
 * Analytical surface gradient (dh/dx, dh/dz) for physically accurate sailboat, buoy & swimmer pitch/roll.
 */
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
  peoplesSquare: { x: 480, y: 2260, r: 256, turfTopY: 0.125 },
  lujiazuiOval: { x: 5960, y: 1920, rx: 1120, ry: 780, turfTopY: 0.06 },
  orientalPearlPad: { x: 5600, y: 1980, r: 430 },
  riversideHalfWidthPx: 148,
};

/**
 * Single-source-of-truth sampler for all Mini-Shanghai green lawn regions
 * (People's Square circular plaza, Lujiazui Central Park emerald oval, and
 * Pudong Huangpu riverside green buffer strip).
 */
export function sampleShanghaiLawnAt(x, y) {
  const ps = SHANGHAI_LAWN_REGIONS.peoplesSquare;
  // 1. People's Square circular lawn (sits ABOVE `sw_peoples_sq` granite slab!)
  if (Math.hypot(x - ps.x, y - ps.y) <= ps.r - 10) {
    return { onLawn: true, surfaceY: ps.turfTopY - 0.005, region: 'peoples_square' };
  }

  // 2. Hard exclusions for Lujiazui oval & riverside green buffer
  const coast = sampleShanghaiCoastAt(x, y);
  if (coast.isOcean || coast.isSand) return { onLawn: false, surfaceY: 0, region: '' };
  if (sampleShanghaiRiverAt(x, y, 18).inWater) return { onLawn: false, surfaceY: 0, region: '' };
  if (isPointOnShanghaiCarRoad(x, y, 8)) return { onLawn: false, surfaceY: 0, region: '' };
  if (isPointInSportsCourt(x, y, 12)) return { onLawn: false, surfaceY: 0, region: '' };
  if (isNearBridgeGap(x, y, 18)) return { onLawn: false, surfaceY: 0, region: '' };

  for (let i = 0; i < SHANGHAI_SIDEWALK_ZONES.length; i++) {
    const sw = SHANGHAI_SIDEWALK_ZONES[i];
    if (x >= sw.x - 4 && x <= sw.x + sw.w + 4 && y >= sw.y - 4 && y <= sw.y + sw.h + 4) {
      return { onLawn: false, surfaceY: 0, region: '' };
    }
  }

  const op = SHANGHAI_LAWN_REGIONS.orientalPearlPad;
  if (Math.hypot(x - op.x, y - op.y) <= op.r + 6) return { onLawn: false, surfaceY: 0, region: '' };
  // Lujiazui Skyscraper Trio footprints
  if (Math.hypot(x - 6780, y - 1520) <= 148) return { onLawn: false, surfaceY: 0, region: '' };
  if (Math.hypot(x - 6800, y - 2320) <= 148) return { onLawn: false, surfaceY: 0, region: '' };
  if (Math.hypot(x - 6240, y - 2580) <= 142) return { onLawn: false, surfaceY: 0, region: '' };

  // 3. Lujiazui Central Park Oval Emerald Lawn
  const lj = SHANGHAI_LAWN_REGIONS.lujiazuiOval;
  const dx = (x - lj.x) / (lj.rx - 10);
  const dy = (y - lj.y) / (lj.ry - 10);
  if (dx * dx + dy * dy <= 1.0) {
    return { onLawn: true, surfaceY: lj.turfTopY - 0.005, region: 'lujiazui_oval' };
  }

  // 4. Pudong Huangpu Riverside Green Buffer Strip
  const dBank = distToPolylineAndNearest(getHuangpuRibbon().rightBank, x, y);
  if (dBank <= SHANGHAI_LAWN_REGIONS.riversideHalfWidthPx) {
    return { onLawn: true, surfaceY: 0.005, region: 'pudong_riverside' };
  }

  return { onLawn: false, surfaceY: 0, region: '' };
}

export function isValidShanghaiPropSpot(x, y, buildings = [], pad = 28) {
  if (x < 90 || x > SH_WORLD_W - 90 || y < 90 || y > SH_WORLD_H - 90) return false;
  if (sampleShanghaiCoastAt(x, y).isOcean) return false;
  if (sampleShanghaiRiverAt(x, y, Math.max(12, pad)).inWater) return false;
  if (isPointOnShanghaiCarRoad(x, y, 10)) return false;
  if (isPointInSportsCourt(x, y, 18)) return false;
  if (Math.hypot(x - 5600, y - 1980) < 350) return false;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const bx = b.x || 0;
    const by = b.y ?? 96;
    const bw = b.w || 192;
    const bd = b.d || 160;
    if (x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bd + pad) {
      return false;
    }
    if (b.enterable !== false) {
      const doorX = bx + bw * 0.5;
      const doorY = by + bd;
      if (x >= doorX - 78 && x <= doorX + 78 && y >= doorY && y <= doorY + 92) {
        return false;
      }
    }
  }
  return true;
}
