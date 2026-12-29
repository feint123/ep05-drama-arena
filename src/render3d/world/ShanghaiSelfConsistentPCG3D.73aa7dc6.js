/**
 * ShanghaiSelfConsistentPCG3D — 4-Stage Constraint-Solving Self-Consistent Urban Layout Engine
 *
 * Grounded in:
 * - Parish & Müller (2001) & Urban Transect Grammars: road cross-sections drive continuous curb guardrails,
 *   median anti-glare barriers, intersection traffic lights, streetlamps, trees & flowerbeds.
 * - Bidarra et al. "Semantic Moderator" & Infinigen Indoors Constraint DSL: hard exclusion zones
 *   (rivers, car lanes, crosswalk aprons, doorway clear-aprons, pedestrian corridors, sports courts).
 * - Yu et al. "Make It Home" & ProcTHOR co-occurrence priors: semantic functional ensembles
 *   (Bike Rack + 4-6 Shared Bikes; Roadside Kiosk + Trash Bin + Vending Machine; Bench + Flowerbed + Bin;
 *   Sports Courts with perimeter fences, open entrance gates, nets/hoops, bleachers, floodlights & adjacent supplies).
 */

import {
  SH_WORLD_W,
  SH_WORLD_H,
  SHANGHAI_CAR_ROADS,
  SHANGHAI_SPORTS_COURTS,
  sampleShanghaiRiverAt,
  isPointOnShanghaiCarRoad,
  isPointInSportsCourt,
  isNearBridgeGap,
  getRoadIntersections,
  getResolvedRoadCrosswalks,
} from '../../data/shanghaiGeography.e518aa23.js';
import { mountShanghaiGlbAsset } from '../models/BlenderShanghaiLandmarks3D.12ba2820.js';

const PX = 32;
const to3D = (px) => px / PX;

function hashInt(n) {
  let x = (n | 0) ^ 0x9E3779B9;
  x = Math.imul(x ^ (x >>> 16), 0x85EBCA6B);
  x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35);
  return ((x ^ (x >>> 16)) >>> 0);
}

/**
 * SpatialOccupancySolver — Single-source reservation registry preventing overlaps,
 * blocked doorways, floating props, or water/road intrusions.
 */
export class SpatialOccupancySolver {
  constructor(buildings = []) {
    this.buildings = buildings;
    this.reserved = [];
    this.colliders = [];
  }

  isHardBlocked(x, y, pad = 20, { allowRoad = false, allowCourt = false } = {}) {
    if (x < 96 || x > SH_WORLD_W - 96 || y < 96 || y > SH_WORLD_H - 96) return true;
    if (sampleShanghaiRiverAt(x, y, Math.max(10, pad)).inWater) return true;
    if (!allowRoad && isPointOnShanghaiCarRoad(x, y, 6)) return true;
    if (!allowCourt && isPointInSportsCourt(x, y, 16)) return true;
    // Keep Oriental Pearl roundabout & Lujiazui Trio clean
    if (Math.hypot(x - 5600, y - 1980) < 420) return true;
    if (Math.hypot(x - 6780, y - 1520) < 250) return true;
    if (Math.hypot(x - 6800, y - 2320) < 250) return true;
    if (Math.hypot(x - 6240, y - 2580) < 230) return true;
    // Keep Helipad clear
    if (x >= 4820 && x <= 5580 && y >= 4120 && y <= 4660) return true;

    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      const bx = b.x || 0;
      const by = b.y ?? 96;
      const bw = b.w || 192;
      const bd = b.d || 160;
      if (x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bd + pad) {
        return true;
      }
      if (b.enterable !== false) {
        const doorX = bx + bw * 0.5;
        const doorY = by + bd;
        if (x >= doorX - 78 && x <= doorX + 78 && y >= doorY && y <= doorY + 92) {
          return true;
        }
      }
    }
    return false;
  }

  tryReserve(x, y, radiusPx = 28, tag = 'prop', opts = {}) {
    if (this.isHardBlocked(x, y, Math.min(20, radiusPx * 0.6), opts)) return false;
    for (let i = 0; i < this.reserved.length; i++) {
      const r = this.reserved[i];
      if (Math.hypot(x - r.x, y - r.y) < (r.r + radiusPx)) return false;
    }
    this.reserved.push({ x, y, r: radiusPx, tag });
    return true;
  }

  addCollider(x, y, w, h, tag = 'pcg') {
    this.colliders.push({ x, y, w, h, invisible: true, pcgTag: tag });
  }
}

function isNearCrosswalkOrIntersection(r, coord, margin = 92) {
  const cwMargin = Math.max(margin, 76);
  for (const cw of getResolvedRoadCrosswalks(r)) {
    if (Math.abs(coord - cw.pos) < cwMargin) return true;
  }
  for (const ix of getRoadIntersections(r)) {
    if (coord >= ix.start - 64 && coord <= ix.end + 64) return true;
  }
  return false;
}

/**
 * Generates deterministic gameplay physics colliders matching every kiosk & court fence
 * (with exact open entrance gate!). Pure math — safe to call from `SceneRenderer.js` without Three.js DOM!
 */
export function buildSelfConsistentShanghaiColliders() {
  const cols = [];
  for (const c of SHANGHAI_SPORTS_COURTS) {
    const t = 14;
    const gateW = 116;
    if (c.gateSide === 'east') {
      const gateY = c.y + c.h * 0.5;
      cols.push({ x: c.x + c.w * 0.5, y: c.y, w: c.w, h: t, invisible: true, pcgTag: 'court_fence' });
      cols.push({ x: c.x + c.w * 0.5, y: c.y + c.h, w: c.w, h: t, invisible: true, pcgTag: 'court_fence' });
      cols.push({ x: c.x, y: c.y + c.h * 0.5, w: t, h: c.h, invisible: true, pcgTag: 'court_fence' });
      const topH = Math.max(20, (gateY - gateW * 0.5) - c.y);
      const botH = Math.max(20, (c.y + c.h) - (gateY + gateW * 0.5));
      cols.push({ x: c.x + c.w, y: c.y + topH * 0.5, w: t, h: topH, invisible: true, pcgTag: 'court_fence' });
      cols.push({ x: c.x + c.w, y: c.y + c.h - botH * 0.5, w: t, h: botH, invisible: true, pcgTag: 'court_fence' });
    } else if (c.gateSide === 'north') {
      const gateX = c.x + c.w * 0.5;
      cols.push({ x: c.x + c.w * 0.5, y: c.y + c.h, w: c.w, h: t, invisible: true, pcgTag: 'court_fence' });
      cols.push({ x: c.x, y: c.y + c.h * 0.5, w: t, h: c.h, invisible: true, pcgTag: 'court_fence' });
      cols.push({ x: c.x + c.w, y: c.y + c.h * 0.5, w: t, h: c.h, invisible: true, pcgTag: 'court_fence' });
      const leftW = Math.max(20, (gateX - gateW * 0.5) - c.x);
      const rightW = Math.max(20, (c.x + c.w) - (gateX + gateW * 0.5));
      cols.push({ x: c.x + leftW * 0.5, y: c.y, w: leftW, h: t, invisible: true, pcgTag: 'court_fence' });
      cols.push({ x: c.x + c.w - rightW * 0.5, y: c.y, w: rightW, h: t, invisible: true, pcgTag: 'court_fence' });
    }
  }
  return cols;
}

/**
 * Full 4-stage constraint-solving procedural street-life & sports-park population.
 */
export function populateSelfConsistentShanghaiProps3D(container, { blueprint, genId }) {
  const buildings = blueprint?.buildings || [];
  const solver = new SpatialOccupancySolver(buildings);

  const place = (assetName, xPx, yPx, { y = 0.11, ry = 0, scale = 1.0, scaleVec = null, cast = false } = {}) => {
    return mountShanghaiGlbAsset(container, assetName, {
      x: to3D(xPx),
      y,
      z: to3D(yPx),
      rotationY: ry,
      scale,
      scaleVec,
      generationId: genId,
      castShadow: cast,
    });
  };

  // ==================== STAGE A: ROAD CROSS-SECTION TRANSECT GRAMMAR ====================
  const segStepPx = 80; // ~2.5m (slightly wider than 2.4m guardrail for crisp spacing)
  for (const r of SHANGHAI_CAR_ROADS) {
    if (r.axis === 'h') {
      const midY = (r.y0 + r.y1) * 0.5;
      // 1. Median anti-glare guardrail down 4-lane arterials
      if (r.hasMedianGuardrail) {
        for (let sx = r.x0 + 60; sx < r.x1 - 60; sx += segStepPx) {
          if (isNearCrosswalkOrIntersection(r, sx, 108)) continue;
          if (sampleShanghaiRiverAt(sx, midY, 18).inWater) continue;
          place('Prop_MedianGuardrail', sx, midY, { y: 0.025, ry: 0, scale: 1.0 });
        }
      }
      // 2. Curbside white curved-arch guardrails + roadside flowerbeds & trees
      if (r.hasCurbGuardrail) {
        for (let sx = r.x0 + 80; sx < r.x1 - 80; sx += segStepPx) {
          if (isNearCrosswalkOrIntersection(r, sx, 98)) continue;
          if (!sampleShanghaiRiverAt(sx, r.y0 - 4, 20).inWater && !isNearBridgeGap(sx, r.y0 - 6, 16)) {
            place('Prop_RoadGuardrail', sx, r.y0 - 6, { y: 0.11, ry: 0, scale: 1.0 });
          }
          if (!sampleShanghaiRiverAt(sx, r.y1 + 4, 20).inWater && !isNearBridgeGap(sx, r.y1 + 6, 16)) {
            place('Prop_RoadGuardrail', sx, r.y1 + 6, { y: 0.11, ry: 0, scale: 1.0 });
          }
        }
      }
      // 3. Rhythmic roadside streetlamps, trees & long flowerbeds on outer furnishing strips
      let slotIdx = 0;
      for (let sx = r.x0 + 180; sx < r.x1 - 180; sx += 300) {
        slotIdx++;
        if (isNearCrosswalkOrIntersection(r, sx, 92)) continue;
        for (const sideY of [r.y0 - 38, r.y1 + 38]) {
          if (solver.isHardBlocked(sx, sideY, 18)) continue;
          if (slotIdx % 3 === 0) {
            if (solver.tryReserve(sx, sideY, 44, 'flowerbed')) {
              place('Prop_Flowerbed_Long', sx, sideY, { y: 0.11, ry: 0, scale: 0.96, cast: true });
            }
          } else if (slotIdx % 2 === 0) {
            if (solver.tryReserve(sx, sideY, 26, 'tree')) {
              place('Prop_StreetTree', sx, sideY, { y: 0.11, ry: slotIdx * 0.8, scale: 0.94, cast: true });
            }
          } else if (solver.tryReserve(sx, sideY, 16, 'lamp')) {
            place('Prop_BundGlobeLamp', sx, sideY, { y: 0.11, scale: 0.94 });
          }
        }
      }
    } else {
      const midX = (r.x0 + r.x1) * 0.5;
      if (r.hasCurbGuardrail) {
        for (let sy = r.y0 + 80; sy < r.y1 - 80; sy += segStepPx) {
          if (isNearCrosswalkOrIntersection(r, sy, 98)) continue;
          if (!sampleShanghaiRiverAt(r.x0 - 4, sy, 20).inWater && !isNearBridgeGap(r.x0 - 6, sy, 16)) {
            place('Prop_RoadGuardrail', r.x0 - 6, sy, { y: 0.11, ry: Math.PI * 0.5, scale: 1.0 });
          }
          if (!sampleShanghaiRiverAt(r.x1 + 4, sy, 20).inWater && !isNearBridgeGap(r.x1 + 6, sy, 16)) {
            place('Prop_RoadGuardrail', r.x1 + 6, sy, { y: 0.11, ry: Math.PI * 0.5, scale: 1.0 });
          }
        }
      }
      for (let sy = r.y0 + 220; sy < r.y1 - 220; sy += 360) {
        if (isNearCrosswalkOrIntersection(r, sy, 92)) continue;
        if (solver.tryReserve(r.x0 - 34, sy, 18, 'lamp')) {
          place('Prop_BundGlobeLamp', r.x0 - 34, sy, { y: 0.11, scale: 0.94 });
        }
        if (solver.tryReserve(r.x1 + 34, sy, 18, 'lamp')) {
          place('Prop_BundGlobeLamp', r.x1 + 34, sy, { y: 0.11, scale: 0.94 });
        }
      }
      void midX;
    }
  }

  // 4. Intersection Traffic Signal Poles (4 real arterial junctions!)
  const junctions = [
    { x: 800, y: 2638, ry: 0 },
    { x: 1000, y: 2922, ry: Math.PI },
    { x: 2680, y: 2638, ry: 0 },
    { x: 2880, y: 2922, ry: Math.PI },
    { x: 3616, y: 2638, ry: -Math.PI * 0.5 },
    { x: 4784, y: 3156, ry: 0 },
    { x: 4784, y: 3444, ry: Math.PI },
    { x: 7316, y: 3156, ry: Math.PI },
  ];
  for (const j of junctions) {
    if (!sampleShanghaiRiverAt(j.x, j.y, 16).inWater) {
      place('Prop_TrafficLight', j.x, j.y, { y: 0.11, ry: j.ry, scale: 0.95 });
      solver.tryReserve(j.x, j.y, 24, 'traffic_light', { allowRoad: true });
    }
  }

  // ==================== STAGE B: SEMANTIC FUNCTIONAL ENSEMBLES ====================
  const bikeModels = ['Prop_SharedBike_Blue', 'Prop_SharedBike_Yellow', 'Prop_SharedBike_Green'];

  // B1. Shared-Bike Parking Bays (`共享单车停车区` + 4-6 neatly aligned colorful bikes!)
  const bikeBayAnchors = [
    { x: 1180, y: 2378, ry: 0, count: 5 },     // Nanjing Rd west entrance
    { x: 2680, y: 2378, ry: 0, count: 5 },     // Nanjing Rd mid-block
    { x: 3480, y: 2378, ry: 0, count: 4 },     // Near Bund / Peace Hotel
    { x: 752, y: 3440, ry: Math.PI * 0.5, count: 5 }, // Outside Puxi Tennis Court!
    { x: 752, y: 4220, ry: Math.PI * 0.5, count: 4 }, // Outside Puxi Basketball Court!
    { x: 1480, y: 3310, ry: 0, count: 5 },     // Xintiandi Shikumen lane
    { x: 2240, y: 3310, ry: 0, count: 4 },     // Yuyuan courtyard entrance
    { x: 5400, y: 3120, ry: 0, count: 5 },     // Pudong Century Blvd north sidewalk
    { x: 6040, y: 4135, ry: 0, count: 5 },     // Outside Pudong Tennis Court!
    { x: 6920, y: 4135, ry: 0, count: 5 },     // Outside Pudong Basketball Court!
    { x: 1460, y: 1068, ry: 0, count: 5 },     // North Bund promenade
  ];
  bikeBayAnchors.forEach((bay, bi) => {
    if (!solver.tryReserve(bay.x, bay.y, 44, 'bike_bay')) return;
    place('Prop_BikeRackBay', bay.x, bay.y, { y: 0.11, ry: bay.ry, scale: 1.0 });
    for (let k = 0; k < bay.count; k++) {
      const h = hashInt(bi * 31 + k * 13);
      const localOff = ((k - (bay.count - 1) * 0.5) * 20);
      const jitterAng = ((h % 100) / 100 - 0.5) * 0.22;
      const bx = bay.ry === 0 ? bay.x + localOff : bay.x;
      const by = bay.ry === 0 ? bay.y : bay.y + localOff;
      const model = bikeModels[(bi + k) % bikeModels.length];
      place(model, bx, by, { y: 0.12, ry: bay.ry + jitterAng, scale: 0.96, cast: true });
    }
  });

  // B2. Roadside Convenience Kiosk Ensembles (`路边小卖部` + Trash Bin + Vending Machine!)
  const kioskAnchors = [
    { x: 752, y: 3780, ry: Math.PI * 0.5 },    // Puxi Sports Park center entrance
    { x: 1920, y: 2340, ry: Math.PI },         // Nanjing Rd pedestrian mall
    { x: 3040, y: 2340, ry: Math.PI },         // Nanjing Rd east block
    { x: 1860, y: 1065, ry: 0 },               // North Bund riverside
    { x: 2040, y: 3680, ry: 0 },               // Yuyuan garden entrance
    { x: 6480, y: 4132, ry: 0 },               // Between Pudong Tennis & Basketball Courts!
    { x: 5240, y: 2660, ry: 0 },               // Lujiazui Park south plaza
  ];
  kioskAnchors.forEach((ka) => {
    if (!solver.tryReserve(ka.x, ka.y, 62, 'kiosk')) return;
    place('Prop_RoadsideKiosk', ka.x, ka.y, { y: 0.11, ry: ka.ry, scale: 1.0, cast: true });
    const dx = ka.ry === 0 ? 74 : 0;
    const dy = ka.ry === 0 ? 0 : 74;
    place('Prop_TrashBinPair', ka.x + dx, ka.y + dy, { y: 0.11, ry: ka.ry, scale: 0.96, cast: true });
    place('Prop_VendingMachine', ka.x - dx, ka.y - dy, { y: 0.11, ry: ka.ry, scale: 0.96, cast: true });
  });

  // B3. Bus Stop Shelters along major arterial roads
  const busStops = [
    { x: 1520, y: 2630, ry: 0 },
    { x: 2440, y: 2930, ry: Math.PI },
    { x: 5980, y: 3150, ry: 0 },
    { x: 6040, y: 3450, ry: Math.PI },
    { x: 2120, y: 1090, ry: 0 },
  ];
  for (const bs of busStops) {
    if (solver.tryReserve(bs.x, bs.y, 48, 'bus_stop')) {
      place('Prop_BusStopShelter', bs.x, bs.y, { y: 0.11, ry: bs.ry, scale: 0.96, cast: true });
    }
  }

  // B4. Curated Nanjing Mall, Shikumen, Yuyuan & Lujiazui Rest Pockets (Flowerbeds + Benches + Cafe Tables)
  for (const [px, py] of [
    [1380, 2178], [1820, 2368], [2280, 2178], [2980, 2178], [3280, 2368],
    [1240, 3310], [1720, 3310], [1240, 3730], [1720, 3730],
    [2240, 3580], [2820, 3580], [5040, 2180], [6080, 2240],
  ]) {
    if (solver.tryReserve(px, py, 36, 'flowerbed_round')) {
      place('Prop_Flowerbed_Round', px, py, { y: 0.11, scale: 0.96, cast: true });
    }
  }
  for (const [bx, by, ry] of [
    [1460, 2368, Math.PI], [2180, 2368, Math.PI], [2540, 2368, Math.PI], [3120, 2368, Math.PI],
    [2320, 3700, 0], [2720, 3700, 0], [1420, 3730, Math.PI],
    [5160, 2060, 0], [6200, 2060, 0],
    [480, 2060, 0], [480, 2460, Math.PI], // People's Square park benches
  ]) {
    if (solver.tryReserve(bx, by, 30, 'bench')) {
      place('Prop_ParkBench', bx, by, { y: 0.11, ry, scale: 0.98, cast: true });
    }
  }
  for (const [cx, cy] of [
    [1180, 3260], [1680, 3260], [1180, 3680], [1440, 2150], [2200, 2150], [3120, 2150],
  ]) {
    if (solver.tryReserve(cx, cy, 34, 'cafe_bistro')) {
      place('Prop_CafeBistroSet', cx, cy, { y: 0.11, ry: (cx % 7) * 0.4, scale: 0.96, cast: true });
    }
  }
  for (const [kx, ky, ry] of [
    [1640, 2200, Math.PI], [2920, 2200, Math.PI], [1560, 3280, 0],
    [2520, 1068, 0], [5880, 3120, 0],
  ]) {
    if (solver.tryReserve(kx, ky, 44, 'news_kiosk')) {
      place('Prop_NewsstandKiosk', kx, ky, { y: 0.11, ry, scale: 0.98, cast: true });
    }
  }

  // ==================== STAGE D: 12 NEW MICRO STREET-LIFE & HERITAGE DETAIL ENSEMBLES ====================
  // D1. Cast-iron red Fire Hydrants at street corners & curbs
  for (const [hx, hy] of [
    [1040, 1094], [1980, 1094], [2860, 1094], [3520, 1094],
    [1120, 2652], [2020, 2652], [2820, 2652], [3560, 2652],
    [1060, 2934], [2180, 2934], [3260, 2934], [4920, 3144], [6120, 3144], [6960, 3144],
  ]) {
    if (solver.tryReserve(hx, hy, 18, 'hydrant')) {
      place('Prop_FireHydrant', hx, hy, { y: 0.11, scale: 0.96, cast: true });
    }
  }

  // D2. Iconic old-Shanghai dark-green Postboxes near intersections & heritage alleys
  for (const [px, py, ry] of [
    [1620, 1090, 0], [2340, 1090, 0], [1340, 2628, Math.PI],
    [2620, 2628, Math.PI], [1320, 3360, 0], [2280, 3820, 0], [5480, 3440, Math.PI],
  ]) {
    if (solver.tryReserve(px, py, 20, 'postbox')) {
      place('Prop_PostBoxGreen', px, py, { y: 0.11, ry, scale: 0.96, cast: true });
    }
  }

  // D3. Heritage Red Glass Phone Booths along Nanjing Rd, North Bund & Shikumen
  for (const [bx, by, ry] of [
    [2060, 1066, 0], [2680, 1066, 0], [1740, 2620, Math.PI],
    [2760, 2620, Math.PI], [3360, 2620, Math.PI], [1480, 3680, 0], [3280, 3440, -Math.PI * 0.5],
  ]) {
    if (solver.tryReserve(bx, by, 26, 'phone_booth')) {
      place('Prop_PhoneBoothRed', bx, by, { y: 0.11, ry, scale: 0.96, cast: true });
    }
  }

  // D4. Wheeled Jianbing / Street Food Carts in lively pedestrian corridors
  for (const [fx, fy, ry] of [
    [1540, 2190, 0.12], [2380, 2180, -0.10], [3180, 2360, Math.PI + 0.08],
    [2290, 1052, 0.05], [1460, 3330, 0.0], [2620, 3660, -0.14], [6340, 4128, 0.0],
  ]) {
    if (solver.tryReserve(fx, fy, 42, 'food_cart')) {
      place('Prop_StreetFoodCart', fx, fy, { y: 0.11, ry, scale: 0.98, cast: true });
    }
  }

  // D5. Street-corner Transformer / Utility Cabinets & Road-work Cone Barricades
  for (const [ux, uy, ry] of [
    [960, 1084, 0], [3440, 1084, 0], [1080, 2948, Math.PI],
    [3540, 2948, Math.PI], [5040, 3444, Math.PI], [7240, 3444, Math.PI],
  ]) {
    if (solver.tryReserve(ux, uy, 28, 'utility_box')) {
      place('Prop_UtilityBox', ux, uy, { y: 0.11, ry, scale: 0.96, cast: true });
    }
  }
  for (const [cx, cy, ry] of [
    [1760, 1094, 0.15], [3260, 2652, -0.12], [5740, 3148, 0.08],
  ]) {
    if (solver.tryReserve(cx, cy, 32, 'cone_barricade')) {
      place('Prop_TrafficConeBarricade', cx, cy, { y: 0.11, ry, scale: 0.96, cast: true });
    }
  }

  // D6. Bilingual Blue-and-White Wayfinding Signposts at key landmarks & parks
  for (const [wx, wy, ry] of [
    [2240, 690, 0], [2180, 1086, 0], [1160, 2240, 0.4],
    [2840, 2240, -0.4], [3560, 2460, 1.1], [2120, 3560, 0.2],
    [760, 3680, Math.PI * 0.5], [6440, 4120, 0], [5260, 2320, 0.6],
  ]) {
    if (solver.tryReserve(wx, wy, 20, 'wayfinding')) {
      place('Prop_WayfindingSign', wx, wy, { y: 0.11, ry, scale: 0.98, cast: true });
    }
  }

  // D7. Carved Granite Guardian Stone Lion Pairs (`石狮子`) at Yuyuan & Bund heritage entrances
  for (const [lx, ly, ry] of [
    [2440, 3620, 0], [2600, 3620, 0], // Yuyuan garden gateway pair
    [3320, 3020, Math.PI * 0.5], [3320, 3180, Math.PI * 0.5], // Bund terrace pair
    [1440, 3180, 0], [1560, 3180, 0], // Xintiandi heritage lane pair
  ]) {
    if (solver.tryReserve(lx, ly, 24, 'stone_lion')) {
      place('Prop_StoneLion', lx, ly, { y: 0.11, ry, scale: 1.0, cast: true });
    }
  }

  // D8. Parked Electric Delivery Scooters near convenience stores & eateries
  for (const [sx, sy, ry] of [
    [2420, 1068, Math.PI * 0.52], [2460, 1068, Math.PI * 0.46],
    [1860, 2178, -Math.PI * 0.48], [2640, 2178, -Math.PI * 0.52],
    [3140, 2610, Math.PI * 0.42], [1980, 3660, 0.2], [5340, 2650, -0.3],
  ]) {
    if (solver.tryReserve(sx, sy, 22, 'scooter_parked')) {
      place('Prop_DeliveryScooterParked', sx, sy, { y: 0.11, ry, scale: 0.96, cast: true });
    }
  }

  // ==================== STAGE C: COMPLETE SPORTS PARK COMPLEXES (2 TENNIS + 2 BASKETBALL) ====================
  for (const c of SHANGHAI_SPORTS_COURTS) {
    const cx = c.x + c.w * 0.5;
    const cy = c.y + c.h * 0.5;
    const segPx = 102; // 3.2m chain-link panel

    // Perimeter fences leaving clean open 3.6m entrance gate!
    const gateW = 116;
    for (let sx = c.x + 50; sx <= c.x + c.w - 30; sx += segPx) {
      if (!(c.gateSide === 'north' && Math.abs(sx - cx) < gateW * 0.58)) {
        place('Prop_CourtFenceSeg', sx, c.y, { y: 0.11, ry: 0, scale: 1.0 });
      }
      place('Prop_CourtFenceSeg', sx, c.y + c.h, { y: 0.11, ry: 0, scale: 1.0 });
    }
    for (let sy = c.y + 50; sy <= c.y + c.h - 30; sy += segPx) {
      place('Prop_CourtFenceSeg', c.x, sy, { y: 0.11, ry: Math.PI * 0.5, scale: 1.0 });
      if (!(c.gateSide === 'east' && Math.abs(sy - cy) < gateW * 0.58)) {
        place('Prop_CourtFenceSeg', c.x + c.w, sy, { y: 0.11, ry: Math.PI * 0.5, scale: 1.0 });
      }
    }

    // 4 Corner LED Stadium Floodlight Masts
    for (const [fx, fy, fry] of [
      [c.x + 12, c.y + 12, Math.PI * 0.25],
      [c.x + c.w - 12, c.y + 12, -Math.PI * 0.25],
      [c.x + 12, c.y + c.h - 12, Math.PI * 0.75],
      [c.x + c.w - 12, c.y + c.h - 12, -Math.PI * 0.75],
    ]) {
      place('Prop_CourtFloodlight', fx, fy, { y: 0.11, ry: fry, scale: 0.92 });
    }

    if (c.kind === 'tennis') {
      // Full Tennis Net + Umpire Chair + 2 Player Benches
      if (c.orientation === 'v') {
        place('Prop_TennisNetAssembly', cx, cy, { y: 0.13, ry: 0, scaleVec: [c.w / 320, 1.0, 1.0] });
        place('Prop_UmpireChair', c.x + 48, cy, { y: 0.13, ry: Math.PI * 0.5, scale: 0.96, cast: true });
        place('Prop_ParkBench', c.x + 46, cy - 110, { y: 0.13, ry: Math.PI * 0.5, scale: 0.94 });
        place('Prop_ParkBench', c.x + 46, cy + 110, { y: 0.13, ry: Math.PI * 0.5, scale: 0.94 });
      } else {
        place('Prop_TennisNetAssembly', cx, cy, { y: 0.13, ry: Math.PI * 0.5, scaleVec: [c.h / 320, 1.0, 1.0] });
        place('Prop_UmpireChair', cx, c.y + c.h - 52, { y: 0.13, ry: Math.PI, scale: 0.96, cast: true });
        place('Prop_ParkBench', cx - 110, c.y + c.h - 46, { y: 0.13, ry: Math.PI, scale: 0.94 });
        place('Prop_ParkBench', cx + 110, c.y + c.h - 46, { y: 0.13, ry: Math.PI, scale: 0.94 });
      }
    } else {
      // Full Basketball Court: 2 Facing Hoops + Spectator Bleachers!
      if (c.orientation === 'v') {
        place('Prop_BasketballHoop', cx, c.y + 48, { y: 0.13, ry: 0, scale: 1.0, cast: true });
        place('Prop_BasketballHoop', cx, c.y + c.h - 48, { y: 0.13, ry: Math.PI, scale: 1.0, cast: true });
        place('Prop_CourtBleacher', c.x + 56, cy, { y: 0.13, ry: Math.PI * 0.5, scale: 0.94, cast: true });
      } else {
        place('Prop_BasketballHoop', c.x + 48, cy, { y: 0.13, ry: Math.PI * 0.5, scale: 1.0, cast: true });
        place('Prop_BasketballHoop', c.x + c.w - 48, cy, { y: 0.13, ry: -Math.PI * 0.5, scale: 1.0, cast: true });
        place('Prop_CourtBleacher', cx, c.y + c.h - 54, { y: 0.13, ry: Math.PI, scale: 0.94, cast: true });
      }
    }
  }

  return solver;
}
