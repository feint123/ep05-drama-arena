/**
 * worldMaps3D — 【云海天穹 · 黄金环岛】360° 圆形海岛 + 放射状同心建筑群 + 中心 10,000 层通天巨塔空间蓝图
 *
 * 地图拓扑（7680 × 7680 px = 240m × 240m，圆心 (3840, 3840)）：
 * - 最外围：360° 无尽海洋与浪花 + 360° 黄金海岸椰林沙滩环；
 * - 放射状同心建筑群（由外向内层层升高、硬度递增、金砖爆率倍增）：
 *   * 外环海岸街铺圈 (Ring 1, T1, 2F) — 32 栋脆皮滨海商铺，单指靠近瞬间爆拆吸金；
 *   * 星光三环商业圈 (Ring 2, T2, 3F) — 24 栋霓虹百货洋楼；
 *   * 黄金二环金融圈 (Ring 3, T3, 4F) — 16 栋花岗岩银行金库大厦；
 *   * 核心内环护卫圈 (Ring 4, T4-T5, 8~15F) — 8 座程序化摩天护卫巨塔；
 *   * 岛心终极圣殿 (Center, T6, 10,000F) — 1 座耸入云霄的【云海天穹 · 万层通天金库巨塔】！
 */

import {
  ISLAND_WORLD_W,
  ISLAND_WORLD_H,
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  ISLAND_PLAYER_SPAWN,
  R_RING_ROAD_OUTER,
  R_RING_ROAD_MID,
  R_RING_ROAD_INNER,
  R_COASTAL_PROMENADE,
  buildCircularRadialBuildings,
  buildCircularIslandMounts,
  resolveCircularDistrictNameAt,
} from './circularIslandGeography.b73d6b15.js';

export const WORLD_W = ISLAND_WORLD_W;
export const WORLD_H = ISLAND_WORLD_H;

// ==================== 核心大世界：【云海天穹 · 黄金环岛】(240m × 240m, 360° 圆形海岛) ====================
export const WORLD_URBAN = {
  id: 'world_circular_golden_island',
  sceneId: 'ep01_dragon_king',
  worldW: ISLAND_WORLD_W,
  worldH: ISLAND_WORLD_H,
  citySeed: 2026888,
  name: '云海天穹 · 黄金环岛（外围黄金沙滩海洋 -> 四环放射建筑群 -> 岛心万层通天巨塔）',
  base: 'urban_slate',
  districts: [
    {
      id: 'south_golden_beach',
      name: '南岸黄金沙滩 · 登岛起点',
      x0: 0,
      y0: 5400,
      x1: ISLAND_WORLD_W,
      y1: ISLAND_WORLD_H,
      spawn: { x: ISLAND_PLAYER_SPAWN.x, y: ISLAND_PLAYER_SPAWN.y },
    },
    {
      id: 'outer_coastal_ring',
      name: '外环海岸 · 滨海脆皮街铺圈 (T1)',
      x0: 900,
      y0: 900,
      x1: 6780,
      y1: 6780,
      spawn: { x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y + R_COASTAL_PROMENADE },
    },
    {
      id: 'mid_arcade_ring',
      name: '星光中环 · 霓虹商业洋楼区 (T2-T3)',
      x0: 1600,
      y0: 1600,
      x1: 6080,
      y1: 6080,
      spawn: { x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y + R_RING_ROAD_OUTER },
    },
    {
      id: 'inner_citadel_core',
      name: '岛心圣殿 · 万层通天金库巨塔 (10,000F)',
      x0: 2700,
      y0: 2700,
      x1: 4980,
      y1: 4980,
      spawn: { x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y + R_RING_ROAD_INNER },
    },
  ],
  rects: [],
  grassZones: [],
  waterPools3D: [],
  waterfalls3D: [],
  elevatedPlateaus3D: [],
  buildings: buildCircularRadialBuildings(),
  props: [
    { kind: 'scooter', x: ISLAND_CENTER_X - 210, y: ISLAND_PLAYER_SPAWN.y - 90, color: '#FACC15', deliveryBox: true },
    { kind: 'scooter', x: ISLAND_CENTER_X + 210, y: ISLAND_PLAYER_SPAWN.y - 90, color: '#38BDF8', deliveryBox: true },
  ],
  infrastructure3D: [],
  initialMounts: buildCircularIslandMounts(),
  weaponSpawns: [
    { weaponId: 'dragon_blade', x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y + R_COASTAL_PROMENADE - 120 },
    { weaponId: 'smg_dual', x: ISLAND_CENTER_X + R_RING_ROAD_OUTER, y: ISLAND_CENTER_Y },
    { weaponId: 'gatling_gold', x: ISLAND_CENTER_X - R_RING_ROAD_MID, y: ISLAND_CENTER_Y },
    { weaponId: 'grenade_launcher', x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y + R_RING_ROAD_INNER },
  ],
  lights: [
    { x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y, r: 640, color: '#FACC15', intensity: 1.05 },
    { x: ISLAND_CENTER_X, y: ISLAND_PLAYER_SPAWN.y - 120, r: 480, color: '#FEF08A', intensity: 0.90 },
    { x: ISLAND_CENTER_X + R_RING_ROAD_MID, y: ISLAND_CENTER_Y, r: 460, color: '#38BDF8', intensity: 0.88 },
    { x: ISLAND_CENTER_X - R_RING_ROAD_MID, y: ISLAND_CENTER_Y, r: 460, color: '#F472B6', intensity: 0.88 },
    { x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y - R_RING_ROAD_MID, r: 460, color: '#FB923C', intensity: 0.88 },
    { x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y + R_RING_ROAD_INNER, r: 520, color: '#FDE047', intensity: 0.94 },
  ],
  pedestrianNetwork: {
    hLanes: [ISLAND_CENTER_Y - 1680, ISLAND_CENTER_Y, ISLAND_CENTER_Y + 1680],
    vLanes: [ISLAND_CENTER_X - 1680, ISLAND_CENTER_X, ISLAND_CENTER_X + 1680],
  },
  episodeStages: {
    urban_ep01: {
      name: '云海天穹 · 黄金环岛万层破拆沙盒',
      zones: [
        { name: '外围 · 黄金海岸与脆皮街铺圈', x: ISLAND_PLAYER_SPAWN.x, y: ISLAND_PLAYER_SPAWN.y },
        { name: '中环 · 星光商业与金融金库圈', x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y + R_RING_ROAD_MID },
        { name: '岛心 · 万层通天金库巨塔', x: ISLAND_CENTER_X, y: ISLAND_CENTER_Y + 460 },
      ],
    },
  },
};

// Pure Incremental Sandbox: all queries resolve to the Circular Golden Island!
export const WORLD_XIANXIA = WORLD_URBAN;
export const WORLD_HORROR = WORLD_URBAN;

export const BIG_WORLD_MAPS = {
  ep01_dragon_king: WORLD_URBAN,
  ep02_cultivation_sys: WORLD_URBAN,
  ep03_rule_horror: WORLD_URBAN,
};

export function getBigWorldForSeries() {
  return WORLD_URBAN;
}

export function resolveBigWorldBlueprint(episodeId = 'urban_ep01') {
  const world = WORLD_URBAN;
  const stage = world.episodeStages.urban_ep01;
  return {
    ...world,
    id: episodeId || 'urban_ep01',
    worldId: world.id,
    name: stage.name,
    zones: stage.zones,
    useThemeBuildings: false,
    stamps: [],
  };
}

/** Finds the human-readable concentric ring district name containing `(x, y)` on the Circular Golden Island. */
export function resolveDistrictAt(_world, x, y) {
  return resolveCircularDistrictNameAt(x, y);
}
