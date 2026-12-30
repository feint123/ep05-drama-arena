/**
 * ShanghaiSelfConsistentPCG3D — 【云海天穹 · 黄金环岛】360° 同心环道自洽体素街道景观与街角设施生成器
 *
 * 严格约束求解：
 * - 全部设施沿 4 条同心环形大道外侧步道（`R = 2660, 2130, 1580, 1030`）极坐标对称排布；
 * - 100% 注入 `VoxelWorldProps3D` 可破坏 3D 微体素实例池（行道树、球形路灯、花坛、长椅、红绿灯、消防栓、书报亭、共享单车排架均可砍伐/撞毁爆金）；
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
} from '../../data/circularIslandGeography.b73d6b15.js';
import { mountShanghaiGlbAsset } from '../models/BlenderShanghaiLandmarks3D.75f71b85.js';
import { getActiveVoxelProps } from './VoxelWorldProps3D.b9cb3150.js';
import { getOrBakeStaticVoxelBuildingArchetype } from './VoxelBuildingFracture3D.b3aaf020.js';
import { getActiveVoxelGroundElevationPxAt } from './VoxelWorldTerrain3D.ea8d4b64.js';

const PX = 32;
const to3D = (px) => px / PX;

export class SpatialOccupancySolver {
  constructor(buildings = []) {
    this.buildings = buildings;
    this.reserved = [];
  }

  isHardBlocked(x, y, pad = 22) {
    const { r } = toIslandPolar(x, y);
    if (r < R_CITADEL_PLAZA + 48 || r > R_CITY_APRON_EDGE - 38) return true;
    if (sampleCircularIslandCoastAt(x, y).zone !== 'city') return true;
    if (isPointOnCircularIslandRoad(x, y, pad + 8)) return true;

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

export function populateSelfConsistentShanghaiProps3D(container, { blueprint, genId, voxelProps = null } = {}) {
  const buildings = blueprint?.buildings || [];
  const solver = new SpatialOccupancySolver(buildings);
  const vp = voxelProps || getActiveVoxelProps();

  const place = (assetName, xPx, yPx, { y = null, ry = 0, scale = 1.0, cast = false, parentBuildingId = null } = {}) => {
    if (vp) {
      return vp.addProp(assetName, xPx, yPx, {
        yM: y,
        rotationY: ry,
        scale,
        parentBuildingId,
      });
    }
    return mountShanghaiGlbAsset(container, assetName, {
      x: to3D(xPx),
      y: y ?? 0.10,
      z: to3D(yPx),
      rotationY: ry,
      scale,
      generationId: genId,
      castShadow: cast,
    });
  };

  // 1. Concentric Ring Boulevard Streetlamps, Trees, Flowerbeds & Park Benches (100% Destructible Voxels!)
  const sidewalkRings = [
    { radiusPx: 2662, count: 44 },
    { radiusPx: 2132, count: 36 },
    { radiusPx: 1582, count: 28 },
  ];

  for (const ring of sidewalkRings) {
    const isBusRing = ring.radiusPx >= 2100;
    for (let i = 0; i < ring.count; i++) {
      const theta = (i / ring.count) * Math.PI * 2 + 0.08;
      const x = ISLAND_CENTER_X + Math.cos(theta) * ring.radiusPx;
      const y = ISLAND_CENTER_Y + Math.sin(theta) * ring.radiusPx;
      const tangentYaw = -theta;
      const tx = -Math.sin(theta);
      const ty = Math.cos(theta);

      // Bus Stop Shelter Vignette Node every ~7 slots on outer & mid boulevards
      if (isBusRing && i % 7 === 3) {
        if (solver.tryReserve(x, y, 22, 'bus_shelter')) {
          place('Prop_BusShelter', x, y, { ry: tangentYaw + Math.PI * 0.5, scale: 0.96, cast: true });
          if (solver.tryReserve(x + tx * 42, y + ty * 42, 12, 'trash_bin')) {
            place('Prop_SortingTrashBin', x + tx * 42, y + ty * 42, { ry: tangentYaw + Math.PI * 0.5, scale: 0.95 });
          }
          if (solver.tryReserve(x - tx * 40, y - ty * 40, 10, 'bollard')) {
            place('Prop_CurbBollard', x - tx * 40, y - ty * 40, { scale: 0.96 });
          }
          continue;
        }
      }

      const mod = i % 4;
      if (mod === 0) {
        if (solver.tryReserve(x, y, 22, 'tree')) {
          place('Prop_StreetTree', x, y, { ry: i * 0.9, scale: 0.96, cast: true });
        }
      } else if (mod === 1) {
        if (solver.tryReserve(x, y, 16, 'lamp')) {
          place('Prop_BundGlobeLamp', x, y, { scale: 0.96 });
        }
      } else if (mod === 2) {
        if (solver.tryReserve(x, y, 26, 'hedge')) {
          place('Prop_HedgePlanter', x, y, { ry: tangentYaw, scale: 0.98, cast: true });
        }
      } else if (solver.tryReserve(x, y, 24, 'bench')) {
        place('Prop_ParkBench', x, y, { ry: tangentYaw, scale: 0.98, cast: true });
        if (i % 8 === 7 && solver.tryReserve(x + tx * 34, y + ty * 34, 14, 'trash_bin')) {
          place('Prop_SortingTrashBin', x + tx * 34, y + ty * 34, { ry: tangentYaw, scale: 0.95 });
        }
      }
    }
  }

  // 2. Radial Intersection Traffic Signal Lights, Fire Hydrants, Convex Mirrors & Roadwork Mini-Zones
  for (let k = 0; k < 8; k++) {
    const baseAng = (k * Math.PI) / 4;
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const rCross = [2325, 1775, 1225][rIdx];
      const angOff = 115 / rCross;
      const lx = ISLAND_CENTER_X + Math.cos(baseAng + angOff) * rCross;
      const ly = ISLAND_CENTER_Y + Math.sin(baseAng + angOff) * rCross;
      if (solver.tryReserve(lx, ly, 18, 'traffic_light')) {
        place('Prop_TrafficLight', lx, ly, { ry: -baseAng, scale: 0.96 });
      }
      const hx = ISLAND_CENTER_X + Math.cos(baseAng - angOff) * rCross;
      const hy = ISLAND_CENTER_Y + Math.sin(baseAng - angOff) * rCross;
      if (solver.tryReserve(hx, hy, 15, 'hydrant')) {
        place('Prop_FireHydrant', hx, hy, { scale: 1.0, cast: true });
      }
      // Convex traffic mirror at outer/mid radial corners
      const mx = ISLAND_CENTER_X + Math.cos(baseAng - angOff * 1.45) * (rCross + 18);
      const my = ISLAND_CENTER_Y + Math.sin(baseAng - angOff * 1.45) * (rCross + 18);
      if ((k + rIdx) % 2 === 0 && solver.tryReserve(mx, my, 12, 'mirror')) {
        place('Prop_ConvexMirror', mx, my, { ry: -baseAng + 0.65, scale: 0.96 });
      }
      // Municipal Roadwork / Utility Mini-Zone Vignette at selected corners
      if ((k + rIdx) % 4 === 1) {
        const wx = ISLAND_CENTER_X + Math.cos(baseAng + angOff * 1.55) * (rCross + 26);
        const wy = ISLAND_CENTER_Y + Math.sin(baseAng + angOff * 1.55) * (rCross + 26);
        if (solver.tryReserve(wx, wy, 16, 'barricade')) {
          place('Prop_ConstructionBarricade', wx, wy, { ry: -baseAng, scale: 0.96, cast: true });
          const tx = -Math.sin(baseAng) * 28;
          const ty = Math.cos(baseAng) * 28;
          if (solver.tryReserve(wx + tx, wy + ty, 8, 'cone')) {
            place('Prop_TrafficCone', wx + tx, wy + ty, { scale: 1.0 });
          }
          if (solver.tryReserve(wx - tx, wy - ty, 8, 'cone')) {
            place('Prop_TrafficCone', wx - tx, wy - ty, { scale: 1.0 });
          }
        }
      }
    }
  }

  // 3. Pass A — Archetype-Specific Lot Grounding (贴墙外摆、院墙、花坛、售货机、配电箱，彻底消除每栋楼的孤立感!)
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const bx = b.x || 0;
    const by = b.y || 0;
    const bw = b.w || 200;
    const bd = b.d || 160;
    const cx = bx + bw * 0.5;
    const cy = by + bd * 0.5;
    const frontY = by + bd + 32;
    const backY = by - 28;
    const leftX = bx - 30;
    const rightX = bx + bw + 30;
    const arch = b.archType || 'coastal_shophouse';

    if (arch === 'coastal_shophouse' || arch === 'corner_cafe' || arch === 'corner_dept_store') {
      // Sidewalk cafe umbrella tables flanking the shop entrance + vending/delivery alcove!
      if (solver.tryReserve(bx + 36, frontY + 4, 24, 'cafe_table')) {
        place('Prop_CafeTableSet', bx + 36, frontY + 4, { ry: (i * 0.7) % 6.28, scale: 0.96, cast: true });
      }
      if (solver.tryReserve(bx + bw - 36, frontY + 4, 24, 'cafe_table')) {
        place('Prop_CafeTableSet', bx + bw - 36, frontY + 4, { ry: (i * 1.1 + 1.2) % 6.28, scale: 0.96, cast: true });
      }
      if (solver.tryReserve(leftX, cy + 12, 18, 'vending')) {
        place('Prop_VendingMachine', leftX, cy + 12, { ry: -Math.PI * 0.5, scale: 0.98, cast: true });
        if (solver.tryReserve(leftX, cy - 16, 14, 'trash_bin')) {
          place('Prop_SortingTrashBin', leftX, cy - 16, { ry: -Math.PI * 0.5, scale: 0.95 });
        }
      }
      if (solver.tryReserve(rightX, cy - 10, 24, 'hedge')) {
        place('Prop_HedgePlanter', rightX, cy - 10, { ry: Math.PI * 0.5, scale: 0.95, cast: true });
      }
      if (i % 3 === 0 && solver.tryReserve(rightX, cy + 28, 16, 'scooter')) {
        place('Prop_ParkedScooter', rightX, cy + 28, { ry: (i * 0.9) % 6.28, scale: 0.98, cast: true });
      } else if (i % 3 === 1 && solver.tryReserve(bx - 16, frontY + 8, 12, 'mailbox')) {
        place('Prop_Mailbox', bx - 16, frontY + 8, { ry: 0, scale: 0.98 });
      }
    } else if (arch === 'east_asian_apartment') {
      // Low brick-and-iron courtyard compound fences + bike bay + vending + scooter + mailbox!
      if (solver.tryReserve(leftX - 4, cy, 24, 'fence')) {
        place('Prop_CourtyardFence', leftX - 4, cy, { ry: Math.PI * 0.5, scale: 1.04, cast: true });
      }
      if (solver.tryReserve(rightX + 4, cy, 24, 'fence')) {
        place('Prop_CourtyardFence', rightX + 4, cy, { ry: Math.PI * 0.5, scale: 1.04, cast: true });
      }
      if (solver.tryReserve(cx, backY - 4, 24, 'fence')) {
        place('Prop_CourtyardFence', cx, backY - 4, { ry: 0, scale: 1.08, cast: true });
      }
      if (solver.tryReserve(bx + 36, frontY + 2, 24, 'bike_bay')) {
        place('Prop_BikeRackBay', bx + 36, frontY + 2, { ry: 0, scale: 0.95, cast: true });
      }
      if (solver.tryReserve(bx + bw - 26, frontY + 2, 16, 'vending')) {
        place('Prop_VendingMachine', bx + bw - 26, frontY + 2, { ry: 0, scale: 0.98, cast: true });
      }
      if (solver.tryReserve(cx, frontY + 6, 14, 'scooter')) {
        place('Prop_ParkedScooter', cx, frontY + 6, { ry: 0.4 + (i % 4) * 0.3, scale: 0.96, cast: true });
      }
      if (solver.tryReserve(leftX, by + 18, 18, 'utility')) {
        place('Prop_UtilityBox', leftX, by + 18, { ry: -Math.PI * 0.5, scale: 0.96, cast: true });
      }
      if (i % 2 === 0 && solver.tryReserve(rightX, by + 22, 13, 'trash_bin')) {
        place('Prop_SortingTrashBin', rightX, by + 22, { ry: Math.PI * 0.5, scale: 0.94 });
      }
      if (solver.tryReserve(bx - 24, frontY + 14, 22, 'tree')) {
        place('Prop_StreetTree', bx - 24, frontY + 14, { ry: i * 1.3, scale: 0.92, cast: true });
      }
    } else {
      // Ring 3 Setback Glass / Art-Deco Financial Towers: corporate hedge planters + globe lamps + curb bollards!
      if (solver.tryReserve(bx + 44, frontY + 4, 22, 'hedge')) {
        place('Prop_HedgePlanter', bx + 44, frontY + 4, { ry: 0, scale: 1.02, cast: true });
      }
      if (solver.tryReserve(bx + bw - 44, frontY + 4, 22, 'hedge')) {
        place('Prop_HedgePlanter', bx + bw - 44, frontY + 4, { ry: 0, scale: 1.02, cast: true });
      }
      if (solver.tryReserve(leftX, cy, 22, 'hedge')) {
        place('Prop_HedgePlanter', leftX, cy, { ry: Math.PI * 0.5, scale: 1.0, cast: true });
      }
      if (solver.tryReserve(rightX, cy, 22, 'hedge')) {
        place('Prop_HedgePlanter', rightX, cy, { ry: Math.PI * 0.5, scale: 1.0, cast: true });
      }
      if (solver.tryReserve(bx - 20, frontY + 12, 16, 'lamp')) {
        place('Prop_BundGlobeLamp', bx - 20, frontY + 12, { scale: 0.98 });
      }
      if (solver.tryReserve(bx + bw + 20, frontY + 12, 16, 'lamp')) {
        place('Prop_BundGlobeLamp', bx + bw + 20, frontY + 12, { scale: 0.98 });
      }
      if (solver.tryReserve(cx - 26, frontY + 14, 11, 'bollard')) {
        place('Prop_CurbBollard', cx - 26, frontY + 14, { scale: 0.96 });
      }
      if (solver.tryReserve(cx + 26, frontY + 14, 11, 'bollard')) {
        place('Prop_CurbBollard', cx + 26, frontY + 14, { scale: 0.96 });
      }
    }
  }

  // 4. Pass B — Inter-Building Gap Filling (填满楼间死空地：口袋公园喷泉/树池长椅/露天停车位/街角便利亭!)
  for (let i = 0; i < buildings.length; i++) {
    const a = buildings[i];
    const ax = (a.x || 0) + (a.w || 200) * 0.5;
    const ay = (a.y || 0) + (a.d || 160) * 0.5;
    for (let j = i + 1; j < buildings.length; j++) {
      const b = buildings[j];
      if (a.ringIndex !== b.ringIndex) continue;
      const bx = (b.x || 0) + (b.w || 200) * 0.5;
      const by = (b.y || 0) + (b.d || 160) * 0.5;
      const dist = Math.hypot(ax - bx, ay - by);
      // Only fill immediate same-block neighbor gaps (`230..520 px`)
      if (dist < 220 || dist > 520) continue;

      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      const yaw = Math.atan2(by - ay, bx - ax);
      const ringIdx = a.ringIndex || 1;
      const pairHash = (i * 7 + j * 13) % 3;

      if (ringIdx === 1) {
        // Ring 1 Coastal Commercial Gaps: Delivery Kei-Vans, Parked Sedans, Street Kiosks, or Shaded Cafe Seating!
        if (pairHash === 0) {
          const vehicle = i % 2 === 0 ? 'Prop_DeliveryKeiVan' : 'Prop_ParkedCar';
          if (solver.tryReserve(mx, my, 24, 'parked_car')) {
            place(vehicle, mx, my, { ry: -yaw + Math.PI * 0.5, scale: 0.96, cast: true });
          }
          if (solver.tryReserve(mx + 42, my - 18, 22, 'tree')) {
            place('Prop_StreetTree', mx + 42, my - 18, { ry: i * 0.7, scale: 0.92, cast: true });
          }
          if (solver.tryReserve(mx - 38, my + 20, 15, 'scooter')) {
            place('Prop_ParkedScooter', mx - 38, my + 20, { ry: -yaw, scale: 0.98, cast: true });
          }
        } else if (pairHash === 1) {
          if (solver.tryReserve(mx, my, 28, 'kiosk')) {
            place('Prop_RoadsideKiosk', mx, my, { ry: -yaw, scale: 0.96, cast: true });
          }
          if (solver.tryReserve(mx - 42, my + 24, 22, 'cafe_table')) {
            place('Prop_CafeTableSet', mx - 42, my + 24, { ry: 0.4, scale: 0.94, cast: true });
          }
          if (solver.tryReserve(mx + 40, my + 22, 13, 'trash_bin')) {
            place('Prop_SortingTrashBin', mx + 40, my + 22, { ry: -yaw, scale: 0.94 });
          }
        } else {
          if (solver.tryReserve(mx, my, 22, 'tree')) {
            place('Prop_StreetTree', mx, my, { ry: j * 0.8, scale: 1.0, cast: true });
          }
          if (solver.tryReserve(mx + 34, my + 20, 20, 'bench')) {
            place('Prop_ParkBench', mx + 34, my + 20, { ry: -yaw, scale: 0.96, cast: true });
          }
          if (solver.tryReserve(mx - 36, my - 20, 14, 'info_board')) {
            place('Prop_PlazaInfoBoard', mx - 36, my - 20, { ry: -yaw, scale: 0.95 });
          }
        }
      } else if (ringIdx === 2) {
        // Ring 2 Residential Gaps: Lush Pocket Parks (Pergola / Fountain / Lantern) or Neighborhood Micro-Logistics!
        if (pairHash !== 2) {
          const centerProp = pairHash === 0
            ? (i % 2 === 0 ? 'Prop_TimberPergola' : 'Prop_PocketGazebo')
            : 'Prop_Flowerbed_Round';
          if (solver.tryReserve(mx, my, 26, 'pocket_center')) {
            place(centerProp, mx, my, { ry: -yaw, scale: 0.96, cast: true });
          }
          if (solver.tryReserve(mx - 48, my - 28, 22, 'tree')) {
            place('Prop_StreetTree', mx - 48, my - 28, { ry: i * 1.1, scale: 0.96, cast: true });
          }
          if (solver.tryReserve(mx + 48, my + 28, 22, 'tree')) {
            place('Prop_StreetTree', mx + 48, my + 28, { ry: j * 1.4, scale: 0.92, cast: true });
          }
          if (solver.tryReserve(mx + 44, my - 24, 14, 'lantern')) {
            place('Prop_StoneLantern', mx + 44, my - 24, { scale: 0.96 });
          }
        } else {
          const vanOrCar = i % 2 === 0 ? 'Prop_DeliveryKeiVan' : 'Prop_ParkedCar';
          if (solver.tryReserve(mx - 24, my, 24, 'parked_car')) {
            place(vanOrCar, mx - 24, my, { ry: -yaw + Math.PI * 0.5, scale: 0.96, cast: true });
          }
          if (solver.tryReserve(mx + 36, my + 12, 24, 'bike_bay')) {
            place('Prop_BikeRackBay', mx + 36, my + 12, { ry: -yaw, scale: 0.96, cast: true });
          }
        }
      } else {
        // Ring 3 Financial CBD Gaps: Manicured Pocket Plazas (Pergola/Fountain + Info Board + Symmetrical Hedges!)
        const cbdCenter = i % 2 === 0 ? 'Prop_TimberPergola' : 'Prop_PocketGazebo';
        if (solver.tryReserve(mx, my, 26, 'cbd_fountain')) {
          place(cbdCenter, mx, my, { ry: -yaw, scale: 1.0, cast: true });
        }
        if (solver.tryReserve(mx - 54, my - 30, 22, 'tree')) {
          place('Prop_StreetTree', mx - 54, my - 30, { ry: i * 0.6, scale: 1.02, cast: true });
        }
        if (solver.tryReserve(mx + 54, my + 30, 22, 'tree')) {
          place('Prop_StreetTree', mx + 54, my + 30, { ry: j * 0.9, scale: 1.02, cast: true });
        }
        if (solver.tryReserve(mx - 42, my + 36, 15, 'info_board')) {
          place('Prop_PlazaInfoBoard', mx - 42, my + 36, { ry: -yaw, scale: 0.98 });
        }
      }
    }
  }

  // 5. Pass C — Inner Ring 4 Guardian Skyscraper Park Lawn Clusters (pergolas, stone lanterns, info boards, trees & hedges!)
  for (let k = 0; k < 8; k++) {
    const theta = ((k + 0.5) / 8) * Math.PI * 2;
    for (const angOff of [-0.19, 0.19]) {
      const tx = ISLAND_CENTER_X + Math.cos(theta + angOff) * (R_GUARDIAN_TOWERS + 125);
      const ty = ISLAND_CENTER_Y + Math.sin(theta + angOff) * (R_GUARDIAN_TOWERS + 125);
      if (solver.tryReserve(tx, ty, 24, 'park_tree')) {
        place('Prop_StreetTree', tx, ty, { ry: k * 1.2 + angOff, scale: 1.05, cast: true });
      }
    }
    const fx = ISLAND_CENTER_X + Math.cos(theta + 0.14) * (R_GUARDIAN_TOWERS + 162);
    const fy = ISLAND_CENTER_Y + Math.sin(theta + 0.14) * (R_GUARDIAN_TOWERS + 162);
    if (k % 2 === 0 && solver.tryReserve(fx, fy, 24, 'tower_pergola')) {
      place('Prop_TimberPergola', fx, fy, { ry: -theta + Math.PI * 0.5, scale: 0.98, cast: true });
      const lx = ISLAND_CENTER_X + Math.cos(theta + 0.22) * (R_GUARDIAN_TOWERS + 162);
      const ly = ISLAND_CENTER_Y + Math.sin(theta + 0.22) * (R_GUARDIAN_TOWERS + 162);
      if (solver.tryReserve(lx, ly, 13, 'lantern')) {
        place('Prop_StoneLantern', lx, ly, { scale: 0.98 });
      }
    } else if (solver.tryReserve(fx, fy, 22, 'tower_hedge')) {
      place('Prop_HedgePlanter', fx, fy, { ry: -theta + Math.PI * 0.5, scale: 1.08, cast: true });
      const ix = ISLAND_CENTER_X + Math.cos(theta - 0.14) * (R_GUARDIAN_TOWERS + 162);
      const iy = ISLAND_CENTER_Y + Math.sin(theta - 0.14) * (R_GUARDIAN_TOWERS + 162);
      if (solver.tryReserve(ix, iy, 14, 'info_board')) {
        place('Prop_PlazaInfoBoard', ix, iy, { ry: -theta + Math.PI * 0.5, scale: 0.98 });
      }
    }
  }

  // 6. Voxel Shared-Bike Bays & Convenience Kiosks along Outer Promenade
  for (let sec = 0; sec < 8; sec++) {
    const theta = ((sec + 0.5) / 8) * Math.PI * 2;
    const kx = ISLAND_CENTER_X + Math.cos(theta) * 2655;
    const ky = ISLAND_CENTER_Y + Math.sin(theta) * 2655;
    const yaw = -theta;
    if (sec % 2 === 0) {
      if (solver.tryReserve(kx, ky, 44, 'kiosk')) {
        place('Prop_RoadsideKiosk', kx, ky, { ry: yaw, scale: 1.0, cast: true });
      }
    } else if (solver.tryReserve(kx, ky, 36, 'bike_bay')) {
      place('Prop_BikeRackBay', kx, ky, { ry: yaw, scale: 1.02, cast: true });
    }
  }

  // 7. Pass D — Archetype-Aware Rooftop Greeble Pass (HVAC, solar racks, skylights, dishes, vent pipes & neon signs)
  // Strictly positioned inside each flat roof parapet and bound via `parentBuildingId` so collapse shatters them cleanly!
  if (vp) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b || !b.id) continue;
      const arch = getOrBakeStaticVoxelBuildingArchetype(b);
      if (!arch || arch.isPitchedRoof || !arch.roofInnerBoundsM) continue;

      const bx = b.x || 0;
      const by = b.y || 0;
      const bw = b.w || 200;
      const bd = b.d || 160;
      const cx = bx + bw * 0.5;
      const cy = by + bd * 0.5;
      const elevPx = getActiveVoxelGroundElevationPxAt(cx, cy);
      const baseRootY = elevPx !== null ? (0.105 + elevPx / PX - 0.015) : 0.19;
      const roofYM = baseRootY + arch.roofDeckLocalYM;

      const bounds = arch.roofInnerBoundsM;
      const spanX = bounds.maxX - bounds.minX;
      const spanZ = bounds.maxZ - bounds.minZ;
      if (spanX < 2.2 || spanZ < 2.2) continue;

      const placeRoof = (kind, u, v, ry = 0, scale = 0.92) => {
        const lxM = bounds.minX + spanX * u;
        const lzM = bounds.minZ + spanZ * v;
        place(kind, cx + lxM * PX, cy + lzM * PX, {
          y: roofYM,
          ry,
          scale,
          parentBuildingId: b.id,
        });
      };

      const archType = arch.archType || b.archType || 'coastal_shophouse';
      if (archType === 'east_asian_apartment') {
        placeRoof('Prop_RoofHvacChiller', 0.24, 0.28, 0, 0.88);
        placeRoof('Prop_RoofSolarRack', 0.72, 0.28, 0, 0.90);
        placeRoof('Prop_RoofVentPipe', 0.22, 0.76, Math.PI * 0.5, 0.95);
        if (i % 2 === 0) {
          placeRoof('Prop_RoofSatelliteDish', 0.78, 0.74, (i * 0.8) % 6.28, 0.96);
        }
      } else if (archType === 'setback_glass_tower' || archType === 'art_deco_bank') {
        // Keep central crown/helipad clear; flank edges with chillers, skylight/solar & dishes
        placeRoof('Prop_RoofHvacChiller', 0.22, 0.22, 0, 0.90);
        placeRoof('Prop_RoofHvacChiller', 0.78, 0.22, Math.PI, 0.90);
        placeRoof('Prop_RoofSatelliteDish', 0.20, 0.78, (i * 1.1) % 6.28, 0.94);
        placeRoof('Prop_RoofVentPipe', 0.80, 0.78, 0, 0.94);
        if (archType === 'setback_glass_tower' && spanX >= 4.2 && spanZ >= 4.0) {
          placeRoof('Prop_RoofSolarRack', 0.50, 0.20, 0, 0.88);
        }
      } else {
        // Commercial shophouses, corner cafes & department stores: skylights, HVAC, vents & glowing neon roof signs!
        placeRoof('Prop_RoofHvacChiller', 0.25, 0.26, 0, 0.86);
        placeRoof('Prop_RoofVentPipe', 0.78, 0.26, 0, 0.92);
        if (spanX >= 3.8 && spanZ >= 3.4) {
          placeRoof('Prop_RoofSkylightDome', 0.52, 0.52, 0, 0.88);
        }
        if (i % 2 === 0) {
          placeRoof('Prop_RoofNeonSign', 0.50, 0.82, 0, 0.88);
        } else {
          placeRoof('Prop_RoofSatelliteDish', 0.76, 0.76, (i * 0.7) % 6.28, 0.95);
        }
      }
    }
  }

  return solver;
}
