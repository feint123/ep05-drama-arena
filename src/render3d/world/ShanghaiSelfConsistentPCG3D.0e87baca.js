/**
 * ShanghaiSelfConsistentPCG3D — 【云海天穹 · 黄金环岛】360° 同心环道自洽街道景观与街角设施生成器
 *
 * 严格约束求解：
 * - 全部设施沿 4 条同心环形大道外侧步道（`R = 2660, 2130, 1580, 1030`）极坐标对称排布；
 * - 100% 避让 8 条放射状星光主干大道、4 条环形机动车道、72 栋外中环建筑、8 座内环摩天护卫塔、岛心万层巨塔广场与外围黄金沙滩海洋！
 */

import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_CITY_APRON_EDGE,
  R_CITADEL_PLAZA,
  R_GUARDIAN_TOWERS,
  isPointOnCircularIslandRoad,
  sampleCircularIslandCoastAt,
  toIslandPolar,
} from '../../data/circularIslandGeography.ed83dbb1.js';
import { mountShanghaiGlbAsset } from '../models/BlenderShanghaiLandmarks3D.a09c58e2.js';

const PX = 32;
const to3D = (px) => px / PX;

export class SpatialOccupancySolver {
  constructor(buildings = []) {
    this.buildings = buildings;
    this.reserved = [];
  }

  isHardBlocked(x, y, pad = 22) {
    const { r } = toIslandPolar(x, y);
    // Keep Central 10,000-Floor Spire Plaza & Outer Beach/Ocean strictly clean
    if (r < R_CITADEL_PLAZA + 48 || r > R_CITY_APRON_EDGE - 38) return true;
    if (sampleCircularIslandCoastAt(x, y).zone !== 'city') return true;
    if (isPointOnCircularIslandRoad(x, y, pad + 8)) return true;

    // Keep Ring-4 Guardian Tower footprints clean
    for (let k = 0; k < 8; k++) {
      const theta = ((k + 0.5) / 8) * Math.PI * 2;
      const gx = ISLAND_CENTER_X + Math.cos(theta) * R_GUARDIAN_TOWERS;
      const gy = ISLAND_CENTER_Y + Math.sin(theta) * R_GUARDIAN_TOWERS;
      if (Math.hypot(x - gx, y - gy) < 175 + pad) return true;
    }

    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      const bx = b.x || 0;
      const by = b.y ?? 96;
      const bw = b.w || 192;
      const bd = b.d || 160;
      if (x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bd + pad) {
        return true;
      }
    }
    return false;
  }

  tryReserve(x, y, radiusPx = 28, tag = 'prop') {
    if (this.isHardBlocked(x, y, Math.min(24, radiusPx * 0.65))) return false;
    for (let i = 0; i < this.reserved.length; i++) {
      const r = this.reserved[i];
      if (Math.hypot(x - r.x, y - r.y) < (r.r + radiusPx)) return false;
    }
    this.reserved.push({ x, y, r: radiusPx, tag });
    return true;
  }
}

export function buildSelfConsistentShanghaiColliders() {
  return [];
}

export function populateSelfConsistentShanghaiProps3D(container, { blueprint, genId }) {
  const buildings = blueprint?.buildings || [];
  const solver = new SpatialOccupancySolver(buildings);

  const place = (assetName, xPx, yPx, { y = 0.10, ry = 0, scale = 1.0, cast = false } = {}) => {
    return mountShanghaiGlbAsset(container, assetName, {
      x: to3D(xPx),
      y,
      z: to3D(yPx),
      rotationY: ry,
      scale,
      generationId: genId,
      castShadow: cast,
    });
  };

  // 1. Concentric Ring Boulevard Streetlamps, Trees, Flowerbeds & Park Benches
  const sidewalkRings = [
    { radiusPx: 2662, count: 40 },
    { radiusPx: 2132, count: 32 },
    { radiusPx: 1582, count: 24 },
  ];

  for (const ring of sidewalkRings) {
    for (let i = 0; i < ring.count; i++) {
      const theta = (i / ring.count) * Math.PI * 2 + 0.08;
      const x = ISLAND_CENTER_X + Math.cos(theta) * ring.radiusPx;
      const y = ISLAND_CENTER_Y + Math.sin(theta) * ring.radiusPx;
      const tangentYaw = -theta;

      const mod = i % 4;
      if (mod === 0) {
        if (solver.tryReserve(x, y, 24, 'tree')) {
          place('Prop_StreetTree', x, y, { ry: i * 0.9, scale: 0.94, cast: true });
        }
      } else if (mod === 1) {
        if (solver.tryReserve(x, y, 16, 'lamp')) {
          place('Prop_BundGlobeLamp', x, y, { scale: 0.94 });
        }
      } else if (mod === 2) {
        if (solver.tryReserve(x, y, 30, 'flowerbed')) {
          place('Prop_Flowerbed_Round', x, y, { scale: 0.94, cast: true });
        }
      } else if (solver.tryReserve(x, y, 28, 'bench')) {
        place('Prop_ParkBench', x, y, { ry: tangentYaw, scale: 0.96, cast: true });
      }
    }
  }

  // 2. Radial Intersection Traffic Signal Lights & Fire Hydrants at Ring-Road Corners
  for (let k = 0; k < 8; k++) {
    const baseAng = (k * Math.PI) / 4;
    for (const rCross of [2325, 1775, 1225]) {
      const angOff = 115 / rCross;
      const lx = ISLAND_CENTER_X + Math.cos(baseAng + angOff) * rCross;
      const ly = ISLAND_CENTER_Y + Math.sin(baseAng + angOff) * rCross;
      if (solver.tryReserve(lx, ly, 20, 'traffic_light')) {
        place('Prop_TrafficLight', lx, ly, { ry: -baseAng, scale: 0.94 });
      }
      const hx = ISLAND_CENTER_X + Math.cos(baseAng - angOff) * rCross;
      const hy = ISLAND_CENTER_Y + Math.sin(baseAng - angOff) * rCross;
      if (solver.tryReserve(hx, hy, 16, 'hydrant')) {
        place('Prop_FireHydrant', hx, hy, { scale: 0.95, cast: true });
      }
    }
  }

  // 3. Shared-Bike Bays & Convenience Kiosks along the Outer Coastal & Mid Ring Promenades
  const bikeModels = ['Prop_SharedBike_Blue', 'Prop_SharedBike_Yellow', 'Prop_SharedBike_Green'];
  for (let sec = 0; sec < 8; sec++) {
    const theta = ((sec + 0.5) / 8) * Math.PI * 2;
    const kx = ISLAND_CENTER_X + Math.cos(theta) * 2655;
    const ky = ISLAND_CENTER_Y + Math.sin(theta) * 2655;
    const yaw = -theta;
    if (sec % 2 === 0) {
      if (solver.tryReserve(kx, ky, 48, 'kiosk')) {
        place('Prop_RoadsideKiosk', kx, ky, { ry: yaw, scale: 0.98, cast: true });
      }
    } else if (solver.tryReserve(kx, ky, 40, 'bike_bay')) {
      place('Prop_BikeRackBay', kx, ky, { ry: yaw, scale: 0.98 });
      const tx = -Math.sin(theta);
      const ty = Math.cos(theta);
      for (let b = -1; b <= 1; b++) {
        place(bikeModels[(sec + b + 3) % 3], kx + tx * b * 20, ky + ty * b * 20, {
          y: 0.11,
          ry: yaw,
          scale: 0.94,
          cast: true,
        });
      }
    }
  }

  return solver;
}
