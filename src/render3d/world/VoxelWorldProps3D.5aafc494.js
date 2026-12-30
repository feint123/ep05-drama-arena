/**
 * VoxelWorldProps3D — 【云海天穹 · 黄金环岛】全岛 480+ 可破坏 3D 微体素街道景观、行道树、椰林海滩、南岸栈桥与体素游轮系统
 *
 * 将世界中除水体、像素人物外的全部环境物件 100% 统一为可破坏 3D 贪心网格微体素模型：
 * 1. 18 类高精度 3D 微体素原型（5.5cm~7.5cm 体素尺度 + GPU fwidth 微倒角）：
 *    - 城市环道：梧桐行道树、垂柳、花坛、外滩球形路灯、豫园宫灯、公园长椅、红绿灯、高压消防栓、书报便利亭、共享单车排架、海堤汉白玉护栏；
 *    - 南岸迎宾与海滩：铁板生煎排档摊、椰风鲜果冷饮摊、南岸分段可拆木栈桥、热带椰子树、沙滩遮阳伞、沙滩躺椅、救生员瞭望塔、海岸礁石簇；
 *    - 海面与互动：3D 体素豪华观光游轮、体素快艇、体素帆船、体素航标浮筒、3D 体素沙滩球！
 * 2. 极致拆迁物理互动（O(1) 空间哈希网格检索 + InstancedMesh 局部 addUpdateRange 更新）：
 *    - 砍伐/撞断行道树与椰子树：树干物理倾斜倒伏（【倒树砸扁!】碾压路径上的财阀守卫），触地爆散为树皮与枝叶微体素；
 *    - 轰碎高压消防栓：原地喷发持续 3.6 秒、高达 4.8m 的【高压碧蓝体素水柱喷泉】，持续击飞周围敌人；
 *    - 撞断路灯/红绿灯/书报亭：爆出【高压电弧过载】麻痹周围敌人并飞溅玻璃与金属微体素；
 *    - 拆毁小吃摊/海堤护栏/木栈桥/遮阳伞：全量爆散为对应材质微体素雨并爆出额外 999.9 足金砖！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  createMicroVoxelBevelMaterial,
  buildRgbPaletteFromHexMap,
  createVoxelGridBuilder,
  bakeDenseVoxelGridToGeometry,
} from './VoxelMicroShader3D.831c5370.js';
import { getActiveVoxelGroundElevationPxAt } from './VoxelWorldTerrain3D.e9076a85.js';

const PX_PER_M = 32;
const to3D = (px) => px / PX_PER_M;

// ==================== SHARED PROP & VESSEL VOXEL PALETTE ====================
const P_AIR = 0;
const P_BARK_DARK = 1;
const P_BARK_WARM = 2;
const P_LEAF_DEEP = 3;
const P_LEAF_LUSH = 4;
const P_LEAF_LIME = 5;
const P_STONE_WHITE = 6;
const P_STONE_GREY = 7;
const P_IRON_DARK = 8;
const P_STEEL_LIGHT = 9;
const P_GOLD_BRASS = 10;
const P_LAMP_GLOW = 11;
const P_CRIMSON = 12;
const P_ORANGE_EMBER = 13;
const P_CYAN_BLUE = 14;
const P_ROYAL_BLUE = 15;
const P_WOOD_PLANK = 16;
const P_CREAM_CLOTH = 17;
const P_FLOWER_PINK = 18;
const P_COCONUT = 19;
const P_SAFETY_YELLOW = 20;
const P_GLASS_TINT = 21;
const P_VERMILION = 22;
const P_SOLAR_DARK = 23;

const PROP_PALETTE_HEX = {
  [P_BARK_DARK]: '#4F3928',
  [P_BARK_WARM]: '#6E5039',
  [P_LEAF_DEEP]: '#334B2D',
  [P_LEAF_LUSH]: '#49663D',
  [P_LEAF_LIME]: '#66804D',
  [P_STONE_WHITE]: '#DDD5C7',
  [P_STONE_GREY]: '#6B6E73',
  [P_IRON_DARK]: '#2B2F36',
  [P_STEEL_LIGHT]: '#B8BDC4',
  [P_GOLD_BRASS]: '#C99B3B',
  [P_LAMP_GLOW]: '#F6DF9A',
  [P_CRIMSON]: '#9C3E35',
  [P_ORANGE_EMBER]: '#C46834',
  [P_CYAN_BLUE]: '#4E86A3',
  [P_ROYAL_BLUE]: '#385C7D',
  [P_WOOD_PLANK]: '#875F3E',
  [P_CREAM_CLOTH]: '#E6DEC8',
  [P_FLOWER_PINK]: '#C4747A',
  [P_COCONUT]: '#4B321F',
  [P_SAFETY_YELLOW]: '#EAB308',
  [P_GLASS_TINT]: '#7DD3FC',
  [P_VERMILION]: '#C83E2B',
  [P_SOLAR_DARK]: '#1E3A5F',
};

const PROP_PALETTE_RGB = buildRgbPaletteFromHexMap(PROP_PALETTE_HEX, 25);

const _protoCache = new Map();
const _vesselGeoCache = new Map();
const _tmpCol = new THREE.Color();

let _activeVoxelPropsInstance = null;
export function getActiveVoxelProps() {
  return _activeVoxelPropsInstance;
}

export function getVoxelPropMaterial() {
  return createMicroVoxelBevelMaterial({
    subDiv: 2.0,
    brickBond: false,
    roughness: 0.78,
    metalness: 0.12,
    envMapIntensity: 0.90,
    bevelStrength: 0.22,
    cacheKey: 'ep05_voxel_world_props_pbr_v3',
  });
}

/**
 * Synthesizes & caches each 3D greedy-meshed micro-voxel prop prototype (`cellM = 0.06m ~ 0.08m`).
 */
function getOrBuildPropPrototype(kind) {
  if (_protoCache.has(kind)) return _protoCache.get(kind);

  let cellM = 0.065;
  let nx = 24, ny = 24, nz = 24;
  let g = null;
  let hp = 42;
  let radiusPx = 24;
  let goldReward = 6;
  let topples = false;
  let specialEffect = null;
  let debrisMats = [P_STONE_WHITE, P_STONE_GREY];

  if (kind === 'Prop_StreetTree' || kind === 'Prop_ShanghaiWillowTree') {
    const isWillow = kind === 'Prop_ShanghaiWillowTree';
    cellM = 0.046;
    nx = 52; ny = 78; nz = 52;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Fine 4.6cm stone tree-pit curb + fluted bark trunk + multi-clustered dappled foliage canopy
    g.fillBox(18, 0, 18, 33, 2, 33, P_STONE_GREY);
    g.fillBox(19, 2, 19, 32, 2, 32, P_BARK_DARK);
    for (let y = 1; y <= 35; y++) {
      const r = y < 6 ? 4.4 - y * 0.25 : 3.2;
      g.fillCylY(25.5, 25.5, y, y, r, (y % 4 === 0) ? P_BARK_WARM : P_BARK_DARK);
    }
    g.fillSphere(25.5, 50, 25.5, 16.5, 14.5, 16.5, P_LEAF_LUSH);
    g.fillSphere(17.5, 45, 21.5, 11.0, 10.0, 11.0, P_LEAF_DEEP);
    g.fillSphere(33.5, 47, 29.0, 11.0, 10.0, 11.0, P_LEAF_LIME);
    g.fillSphere(25.5, 62, 25.5, 11.8, 10.0, 11.8, P_LEAF_LIME);
    g.fillSphere(21.0, 56, 31.5, 8.5, 7.5, 8.5, P_LEAF_DEEP);
    if (isWillow) {
      for (let a = 0; a < 18; a++) {
        const ang = (a / 18) * Math.PI * 2;
        const vx = Math.round(25.5 + Math.cos(ang) * 16.5);
        const vz = Math.round(25.5 + Math.sin(ang) * 16.5);
        const drop = 18 + (a % 3) * 5;
        g.fillBox(vx, drop, vz, vx, 44, vz, a % 2 === 0 ? P_LEAF_LIME : P_LEAF_LUSH);
      }
    }
    hp = 46;
    radiusPx = 28;
    goldReward = 8;
    topples = true;
    debrisMats = [P_LEAF_LUSH, P_LEAF_LIME, P_BARK_DARK];
  } else if (kind === 'Prop_PalmTree') {
    cellM = 0.042;
    nx = 64; ny = 98; nz = 64;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Ultra-fine 4.2cm curving ringed tropical palm trunk + coconut cluster + 8 slender serrated fronds!
    for (let y = 0; y <= 72; y++) {
      const curveX = Math.round(Math.sin((y / 72) * 1.18) * 8.2);
      const r = y < 10 ? (4.6 - y * 0.14) : (3.2 - (y / 72) * 0.75);
      const ringBand = (y % 4 === 0) ? P_BARK_DARK : P_BARK_WARM;
      g.fillCylY(28 + curveX, 32, y, y, r, ringBand);
    }
    const topX = 36, topY = 73, topZ = 32;
    for (const [cx, cz] of [[-3, -2], [3, 1], [0, 3], [-2, 2]]) {
      g.fillSphere(topX + cx, topY - 3, topZ + cz, 2.2, 2.4, 2.2, P_COCONUT);
    }
    for (let f = 0; f < 8; f++) {
      const ang = (f / 8) * Math.PI * 2 + 0.20;
      const perpX = -Math.sin(ang);
      const perpZ = Math.cos(ang);
      for (let s = 1; s <= 23; s++) {
        const t = s / 23;
        const fx = topX + Math.cos(ang) * s;
        const fz = topZ + Math.sin(ang) * s;
        const fy = topY + Math.sin(t * 1.75) * 8.8 - (t > 0.56 ? (t - 0.56) * 16.0 : 0);
        const ribMat = s < 14 ? P_LEAF_DEEP : P_LEAF_LUSH;
        g.fillBox(Math.round(fx), Math.round(fy), Math.round(fz), Math.round(fx), Math.round(fy + 1), Math.round(fz), ribMat);
        const bladeW = Math.max(1, Math.round(Math.sin(t * Math.PI) * 3.4));
        for (let b = 1; b <= bladeW; b++) {
          const dro = b >= 2 ? -1 : 0;
          const lMat = (s + b) % 3 === 0 ? P_LEAF_LIME : P_LEAF_LUSH;
          g.set(Math.round(fx + perpX * b), Math.round(fy + dro), Math.round(fz + perpZ * b), lMat);
          g.set(Math.round(fx - perpX * b), Math.round(fy + dro), Math.round(fz - perpZ * b), lMat);
        }
      }
    }
    hp = 48;
    radiusPx = 28;
    goldReward = 9;
    topples = true;
    debrisMats = [P_LEAF_LUSH, P_BARK_WARM, P_COCONUT];
  } else if (kind === 'Prop_BundBalustrade') {
    cellM = 0.038;
    nx = 16; ny = 28; nz = 58;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Fine 3.8cm classical granite balustrade with turned spindles, stepped plinth & brass finials
    g.fillBox(3, 0, 0, 12, 4, 57, P_STONE_WHITE);
    g.fillBox(4, 5, 0, 11, 6, 57, P_STONE_GREY);
    g.fillBox(2, 22, 0, 13, 25, 57, P_STONE_WHITE);
    g.fillBox(2, 0, 0, 13, 26, 6, P_STONE_WHITE);
    g.fillBox(2, 0, 51, 13, 26, 57, P_STONE_WHITE);
    g.fillBox(5, 26, 2, 10, 27, 4, P_GOLD_BRASS);
    g.fillBox(5, 26, 53, 10, 27, 55, P_GOLD_BRASS);
    for (let z = 10; z <= 47; z += 5) {
      g.fillBox(5, 7, z, 10, 21, z + 2, P_STONE_WHITE);
      g.fillBox(4, 12, z, 11, 15, z + 2, P_STONE_WHITE);
    }
    hp = 36;
    radiusPx = 26;
    goldReward = 5;
    debrisMats = [P_STONE_WHITE, P_GOLD_BRASS];
  } else if (kind === 'Prop_BundGlobeLamp' || kind === 'Prop_YuyuanLantern') {
    const isLantern = kind === 'Prop_YuyuanLantern';
    cellM = 0.038;
    nx = 26; ny = 88; nz = 26;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Fine 3.8cm fluted cast-iron lamppost base, tapered shaft & twin-arm globes
    g.fillBox(8, 0, 8, 17, 6, 17, P_IRON_DARK);
    g.fillBox(9, 7, 9, 16, 16, 16, isLantern ? P_GOLD_BRASS : P_IRON_DARK);
    g.fillBox(11, 17, 11, 14, 70, 14, P_IRON_DARK);
    g.fillBox(10, 32, 10, 15, 34, 15, P_GOLD_BRASS);
    if (isLantern) {
      g.fillBox(4, 68, 11, 21, 70, 14, P_GOLD_BRASS);
      g.fillBox(3, 56, 9, 9, 67, 16, P_CRIMSON);
      g.fillBox(16, 56, 9, 22, 67, 16, P_CRIMSON);
      g.fillBox(9, 71, 9, 16, 83, 16, P_LAMP_GLOW);
    } else {
      g.fillBox(4, 66, 11, 21, 68, 14, P_GOLD_BRASS);
      g.fillBox(4, 68, 11, 6, 72, 14, P_IRON_DARK);
      g.fillBox(19, 68, 11, 21, 72, 14, P_IRON_DARK);
      g.fillSphere(5, 75, 12.5, 4.4, 4.6, 4.4, P_LAMP_GLOW);
      g.fillSphere(20, 75, 12.5, 4.4, 4.6, 4.4, P_LAMP_GLOW);
      g.fillSphere(12.5, 81, 12.5, 5.0, 5.2, 5.0, P_LAMP_GLOW);
    }
    hp = 30;
    radiusPx = 20;
    goldReward = 7;
    topples = true;
    specialEffect = 'electric_spark';
    debrisMats = [P_LAMP_GLOW, P_IRON_DARK, isLantern ? P_CRIMSON : P_GOLD_BRASS];
  } else if (kind === 'Prop_TrafficLight') {
    cellM = 0.06;
    nx = 18; ny = 58; nz = 14;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(4, 0, 4, 9, 4, 9, P_STONE_GREY);
    g.fillBox(6, 5, 6, 7, 52, 7, P_IRON_DARK);
    g.fillBox(7, 48, 6, 16, 49, 7, P_IRON_DARK);
    g.fillBox(11, 38, 4, 16, 53, 9, P_IRON_DARK);
    g.fillBox(12, 49, 3, 15, 51, 9, P_CRIMSON);
    g.fillBox(12, 44, 3, 15, 46, 9, P_GOLD_BRASS);
    g.fillBox(12, 39, 3, 15, 41, 9, P_LEAF_LIME);
    hp = 34;
    radiusPx = 20;
    goldReward = 7;
    topples = true;
    specialEffect = 'electric_spark';
    debrisMats = [P_IRON_DARK, P_CRIMSON, P_LEAF_LIME];
  } else if (kind === 'Prop_FireHydrant') {
    cellM = 0.052;
    nx = 14; ny = 20; nz = 14;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillCylY(6.5, 6.5, 0, 2, 4.8, P_STONE_GREY);
    g.fillCylY(6.5, 6.5, 3, 15, 3.6, P_CRIMSON);
    g.fillCylY(6.5, 6.5, 15, 17, 4.2, P_CRIMSON);
    g.fillBox(5, 18, 5, 8, 19, 8, P_GOLD_BRASS);
    g.fillBox(1, 10, 5, 12, 12, 8, P_GOLD_BRASS);
    hp = 26;
    radiusPx = 20;
    goldReward = 9;
    specialEffect = 'water_geyser';
    debrisMats = [P_CRIMSON, P_GOLD_BRASS, P_CYAN_BLUE];
  } else if (kind === 'Prop_Flowerbed_Round') {
    cellM = 0.065;
    nx = 26; ny = 14; nz = 26;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillCylY(12.5, 12.5, 0, 5, 11.5, P_STONE_WHITE, true);
    g.fillCylY(12.5, 12.5, 0, 4, 10.2, P_BARK_DARK, false);
    g.fillSphere(12.5, 6.5, 12.5, 9.8, 4.8, 9.8, P_LEAF_LUSH);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const fx = Math.round(12.5 + Math.cos(a) * (4 + (k % 2) * 3.5));
      const fz = Math.round(12.5 + Math.sin(a) * (4 + (k % 2) * 3.5));
      g.fillBox(fx, 9, fz, fx + 1, 11, fz + 1, k % 2 === 0 ? P_FLOWER_PINK : P_GOLD_BRASS);
    }
    hp = 32;
    radiusPx = 28;
    goldReward = 6;
    debrisMats = [P_STONE_WHITE, P_LEAF_LUSH, P_FLOWER_PINK];
  } else if (kind === 'Prop_ParkBench') {
    cellM = 0.06;
    nx = 30; ny = 16; nz = 14;
    g = createVoxelGridBuilder(nx, ny, nz);
    for (const lx of [3, 25]) {
      g.fillBox(lx, 0, 2, lx + 1, 7, 11, P_IRON_DARK);
      g.fillBox(lx, 7, 2, lx + 1, 15, 4, P_IRON_DARK);
    }
    g.fillBox(2, 7, 4, 27, 8, 11, P_WOOD_PLANK);
    g.fillBox(2, 10, 2, 27, 14, 3, P_WOOD_PLANK);
    hp = 26;
    radiusPx = 26;
    goldReward = 5;
    debrisMats = [P_WOOD_PLANK, P_IRON_DARK];
  } else if (kind === 'Prop_RoadsideKiosk') {
    cellM = 0.075;
    nx = 34; ny = 38; nz = 26;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(2, 0, 2, 31, 2, 23, P_STONE_GREY);
    g.fillBox(3, 3, 3, 30, 13, 22, P_CRIMSON);
    g.fillBox(3, 14, 3, 30, 28, 5, P_CRIMSON);
    // Corner posts + glowing kiosk interior counter
    for (const [px, pz] of [[3, 3], [30, 3], [3, 22], [30, 22]]) {
      g.fillBox(px, 14, pz, px, 29, pz, P_IRON_DARK);
    }
    g.fillBox(6, 14, 8, 27, 24, 19, P_LAMP_GLOW);
    // Striped voxel roof canopy
    for (let x = 1; x <= 32; x++) {
      const m = (((x / 4) | 0) % 2 === 0) ? P_CRIMSON : P_CREAM_CLOTH;
      g.fillBox(x, 29, 1, x, 33, 24, m);
    }
    g.fillBox(7, 34, 6, 26, 36, 19, P_GOLD_BRASS);
    hp = 68;
    radiusPx = 44;
    goldReward = 18;
    specialEffect = 'electric_spark';
    debrisMats = [P_CRIMSON, P_LAMP_GLOW, P_GOLD_BRASS];
  } else if (kind === 'Prop_BikeRackBay') {
    cellM = 0.06;
    nx = 38; ny = 18; nz = 18;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(1, 0, 2, 36, 1, 15, P_STONE_GREY);
    // 3 Voxel Shared Bikes (Cyan, Yellow, Emerald) docked side by side!
    const bikeCols = [P_CYAN_BLUE, P_GOLD_BRASS, P_LEAF_LIME];
    for (let b = 0; b < 3; b++) {
      const bx = 6 + b * 12;
      g.fillBox(bx - 1, 2, 3, bx + 1, 7, 7, P_IRON_DARK);   // Rear wheel
      g.fillBox(bx - 1, 2, 11, bx + 1, 7, 15, P_IRON_DARK); // Front wheel
      g.fillBox(bx, 6, 5, bx, 11, 13, bikeCols[b]);         // Frame
      g.fillBox(bx - 2, 13, 12, bx + 2, 14, 13, P_STEEL_LIGHT); // Handlebars
    }
    hp = 34;
    radiusPx = 34;
    goldReward = 10;
    debrisMats = [P_CYAN_BLUE, P_GOLD_BRASS, P_IRON_DARK];
  } else if (kind === 'SnackStall_Shengjian' || kind === 'SnackStall_Coconut') {
    const isCoconut = kind === 'SnackStall_Coconut';
    cellM = 0.042;
    nx = 68; ny = 64; nz = 44;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Ultra-fine 4.2cm street-food kiosk: stainless cart with recessed trim, sizzling griddle, sloped striped canopy, hanging cord lanterns & slatted wooden side table!
    g.fillBox(7, 0, 9, 49, 2, 31, P_STONE_GREY);
    g.fillBox(8, 3, 10, 48, 22, 30, P_STEEL_LIGHT);
    g.fillBox(10, 6, 30, 46, 18, 31, P_STONE_WHITE);
    g.fillBox(7, 23, 9, 49, 24, 32, P_WOOD_PLANK);
    g.fillBox(12, 25, 13, 43, 27, 26, isCoconut ? P_CYAN_BLUE : P_ORANGE_EMBER);
    for (const [px, pz] of [[6, 8], [50, 8], [6, 32], [50, 32]]) {
      g.fillBox(px, 0, pz, px + 1, 52, pz + 1, P_IRON_DARK);
    }
    const mainCol = isCoconut ? P_ROYAL_BLUE : P_CRIMSON;
    for (let z = 4; z <= 38; z++) {
      const slopeY = 56 - Math.floor((z - 4) * 0.14);
      for (let x = 4; x <= 53; x++) {
        const m = (((x / 6) | 0) % 2 === 0) ? mainCol : P_CREAM_CLOTH;
        g.fillBox(x, slopeY, z, x, slopeY + 2, z, m);
      }
    }
    for (let x = 4; x <= 53; x++) {
      const m = (((x / 6) | 0) % 2 === 0) ? mainCol : P_CREAM_CLOTH;
      const drop = (x % 6 >= 1 && x % 6 <= 4) ? 3 : 1;
      g.fillBox(x, 51 - drop, 38, x, 51, 38, m);
    }
    g.fillBox(12, 44, 34, 45, 50, 35, P_GOLD_BRASS);
    g.fillBox(14, 45, 35, 43, 49, 36, P_IRON_DARK);
    for (const lx of [8, 48]) {
      g.fillBox(lx, 46, 35, lx, 51, 35, P_IRON_DARK);
      g.fillBox(lx - 2, 39, 33, lx + 2, 45, 37, P_CRIMSON);
      g.fillBox(lx - 1, 38, 34, lx + 1, 38, 36, P_GOLD_BRASS);
    }
    for (const [tx, tz] of [[54, 14], [64, 14], [54, 28], [64, 28]]) {
      g.fillBox(tx, 0, tz, tx + 1, 14, tz + 1, P_BARK_DARK);
    }
    g.fillBox(53, 15, 13, 65, 16, 29, P_WOOD_PLANK);
    hp = 64;
    radiusPx = 44;
    goldReward = 22;
    debrisMats = [mainCol, P_WOOD_PLANK, P_ORANGE_EMBER, P_GOLD_BRASS];
  } else if (kind === 'Prop_BeachUmbrella') {
    cellM = 0.044;
    nx = 46; ny = 52; nz = 46;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(22, 0, 22, 23, 40, 23, P_WOOD_PLANK);
    for (let z = 3; z < 43; z++) {
      for (let x = 3; x < 43; x++) {
        const dx = x - 22.5, dz = z - 22.5;
        const r = Math.hypot(dx, dz);
        if (r <= 19.5) {
          const ang = Math.atan2(dz, dx);
          const wedge = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8) % 2;
          const domeY = Math.round(45 - (r / 19.5) * 9.5);
          g.fillBox(x, domeY, z, x, domeY + 1, z, wedge === 0 ? P_CRIMSON : P_CREAM_CLOTH);
        }
      }
    }
    hp = 26;
    radiusPx = 24;
    goldReward = 6;
    debrisMats = [P_CRIMSON, P_CREAM_CLOTH];
  } else if (kind === 'Prop_BeachLounger') {
    cellM = 0.038;
    nx = 26; ny = 22; nz = 44;
    g = createVoxelGridBuilder(nx, ny, nz);
    for (const [lx, lz] of [[4, 6], [20, 6], [4, 36], [20, 36]]) {
      g.fillBox(lx, 0, lz, lx + 1, 6, lz + 1, P_BARK_DARK);
    }
    g.fillBox(3, 6, 5, 22, 7, 39, P_WOOD_PLANK);
    g.fillBox(5, 8, 16, 20, 9, 38, P_CYAN_BLUE);
    for (let i = 0; i < 10; i++) {
      g.fillBox(5, 9 + i, 15 - i, 20, 10 + i, 16 - i, i % 3 === 0 ? P_CREAM_CLOTH : P_CYAN_BLUE);
    }
    g.fillBox(7, 17, 7, 18, 19, 9, P_CREAM_CLOTH);
    hp = 22;
    radiusPx = 22;
    goldReward = 5;
    debrisMats = [P_WOOD_PLANK, P_CYAN_BLUE];
  } else if (kind === 'Prop_LifeguardTower') {
    cellM = 0.08;
    nx = 28; ny = 44; nz = 28;
    g = createVoxelGridBuilder(nx, ny, nz);
    for (const [lx, lz] of [[5, 5], [22, 5], [5, 22], [22, 22]]) {
      g.fillBox(lx, 0, lz, lx + 1, 20, lz + 1, P_WOOD_PLANK);
    }
    g.fillBox(3, 20, 3, 24, 21, 24, P_WOOD_PLANK);
    g.fillBox(5, 22, 5, 22, 35, 22, P_CREAM_CLOTH);
    g.fillBox(7, 26, 22, 20, 32, 22, P_CYAN_BLUE);
    g.fillBox(12, 23, 22, 15, 25, 23, P_CRIMSON);
    for (let y = 36; y <= 42; y++) {
      const s = 43 - y;
      g.fillBox(13 - s * 2, y, 13 - s * 2, 14 + s * 2, y, 14 + s * 2, P_CRIMSON);
    }
    hp = 72;
    radiusPx = 38;
    goldReward = 20;
    debrisMats = [P_CREAM_CLOTH, P_CRIMSON, P_WOOD_PLANK];
  } else if (kind === 'Prop_CoastalRockCluster') {
    cellM = 0.085;
    nx = 28; ny = 18; nz = 26;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillSphere(13, 6, 13, 10, 7, 9, P_STONE_GREY);
    g.fillSphere(19, 4, 15, 6, 5, 6, P_IRON_DARK);
    g.fillSphere(8, 4, 10, 6, 5, 5, P_STONE_GREY);
    g.fillBox(11, 5, 11, 15, 9, 14, P_GOLD_BRASS); // Hidden coastal gold nugget!
    hp = 56;
    radiusPx = 32;
    goldReward = 14;
    debrisMats = [P_STONE_GREY, P_GOLD_BRASS];
  } else if (kind === 'Prop_CafeTableSet') {
    // Outdoor sidewalk cafe bistro table + 2 chairs + striped umbrella parasol!
    cellM = 0.052;
    nx = 36; ny = 42; nz = 36;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Round timber table + iron pedestal
    g.fillBox(17, 0, 17, 18, 12, 18, P_IRON_DARK);
    g.fillCylY(17.5, 17.5, 12, 13, 6.5, P_WOOD_PLANK, false);
    // Tiny coffee cups on table
    g.fillBox(15, 14, 16, 16, 15, 17, P_CREAM_CLOTH);
    g.fillBox(19, 14, 18, 20, 15, 19, P_CREAM_CLOTH);
    // 2 Bistro chairs flanking the table
    for (const [cx, backOff] of [[7, -2], [27, 2]]) {
      g.fillBox(cx - 2, 0, 15, cx - 2, 7, 15, P_IRON_DARK);
      g.fillBox(cx + 2, 0, 15, cx + 2, 7, 15, P_IRON_DARK);
      g.fillBox(cx - 2, 0, 20, cx - 2, 7, 20, P_IRON_DARK);
      g.fillBox(cx + 2, 0, 20, cx + 2, 7, 20, P_IRON_DARK);
      g.fillBox(cx - 2, 7, 15, cx + 2, 8, 20, P_WOOD_PLANK);
      g.fillBox(cx + backOff, 8, 15, cx + backOff, 14, 20, P_WOOD_PLANK);
    }
    // Center parasol pole + sloped striped cloth canopy
    g.fillBox(17, 14, 17, 18, 37, 18, P_STEEL_LIGHT);
    for (let y = 31; y <= 38; y++) {
      const r = 15.5 - (y - 31) * 1.85;
      if (r < 1.5) break;
      for (let dz = -16; dz <= 16; dz++) {
        for (let dx = -16; dx <= 16; dx++) {
          const d = Math.hypot(dx, dz);
          if (d <= r && (y === 38 || d >= r - 2.2)) {
            const ang = Math.atan2(dz, dx);
            const slice = ((Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8)) & 1) === 0;
            g.set(18 + dx, y, 18 + dz, slice ? P_CRIMSON : P_CREAM_CLOTH);
          }
        }
      }
    }
    hp = 18;
    radiusPx = 28;
    goldReward = 6;
    debrisMats = [P_CRIMSON, P_CREAM_CLOTH, P_WOOD_PLANK];
  } else if (kind === 'Prop_CourtyardFence') {
    // East Asian residential compound low red-brick wall + stone coping + wrought-iron picket grille!
    cellM = 0.06;
    nx = 40; ny = 18; nz = 8;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Low brick base wall (`y = 0..7`) + stone coping (`y = 8`)
    g.fillBox(0, 0, 2, 39, 7, 5, P_CRIMSON);
    g.fillBox(0, 8, 1, 39, 8, 6, P_STONE_WHITE);
    // End brick pillars (`x = 0..4` and `x = 35..39`)
    g.fillBox(0, 0, 1, 4, 16, 6, P_CRIMSON);
    g.fillBox(0, 16, 1, 4, 17, 6, P_STONE_WHITE);
    g.fillBox(35, 0, 1, 39, 16, 6, P_CRIMSON);
    g.fillBox(35, 16, 1, 39, 17, 6, P_STONE_WHITE);
    // Wrought-iron vertical fence pickets & top rail (`y = 9..15`)
    g.fillBox(5, 15, 3, 34, 15, 4, P_IRON_DARK);
    g.fillBox(5, 10, 3, 34, 10, 4, P_IRON_DARK);
    for (let x = 7; x <= 33; x += 3) {
      g.fillBox(x, 9, 3, x, 16, 4, P_IRON_DARK);
    }
    hp = 24;
    radiusPx = 28;
    goldReward = 6;
    debrisMats = [P_CRIMSON, P_STONE_WHITE, P_IRON_DARK];
  } else if (kind === 'Prop_HedgePlanter') {
    // Architectural rectangular stone planter box with manicured boxwood hedge & flower clusters!
    cellM = 0.058;
    nx = 38; ny = 16; nz = 14;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(1, 0, 1, 36, 5, 12, P_STONE_WHITE);
    g.fillBox(2, 5, 2, 35, 6, 11, P_STONE_GREY);
    g.fillBox(3, 6, 3, 34, 12, 10, P_LEAF_LUSH);
    g.fillBox(4, 12, 4, 33, 14, 9, P_LEAF_LIME);
    // Blossom accents
    for (let x = 6; x <= 32; x += 6) {
      g.fillBox(x, 13, 5 + (x % 3), x + 1, 14, 6 + (x % 3), (x % 12 === 0) ? P_FLOWER_PINK : P_GOLD_BRASS);
    }
    hp = 22;
    radiusPx = 26;
    goldReward = 6;
    debrisMats = [P_STONE_WHITE, P_LEAF_LUSH, P_LEAF_LIME];
  } else if (kind === 'Prop_VendingMachine') {
    // Glowing East Asian street beverage vending machine!
    cellM = 0.052;
    nx = 18; ny = 32; nz = 14;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(1, 0, 1, 16, 30, 12, P_CREAM_CLOTH);
    g.fillBox(1, 27, 1, 16, 30, 13, P_CRIMSON); // Red top header band
    g.fillBox(2, 14, 12, 15, 26, 13, P_LAMP_GLOW); // Illuminated drink display
    // Colorful miniature drink rows
    for (let row = 0; row < 3; row++) {
      const ry = 16 + row * 3;
      for (let bx = 3; bx <= 14; bx += 3) {
        g.fillBox(bx, ry, 13, bx + 1, ry + 1, 13, (bx + row) % 3 === 0 ? P_CYAN_BLUE : ((bx + row) % 2 === 0 ? P_CRIMSON : P_LEAF_LIME));
      }
    }
    // Pickup slot + coin panel
    g.fillBox(3, 3, 12, 14, 8, 13, P_IRON_DARK);
    g.fillBox(13, 10, 12, 15, 12, 13, P_CYAN_BLUE);
    hp = 22;
    radiusPx = 18;
    goldReward = 9;
    specialEffect = 'electric_spark';
    debrisMats = [P_CREAM_CLOTH, P_CRIMSON, P_LAMP_GLOW];
  } else if (kind === 'Prop_UtilityBox') {
    // Municipal green-grey transformer / electrical cabinet with louver vents & hazard stripe!
    cellM = 0.055;
    nx = 22; ny = 24; nz = 16;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(1, 0, 1, 20, 2, 14, P_STONE_GREY);
    g.fillBox(2, 3, 2, 19, 21, 13, P_LEAF_DEEP);
    g.fillBox(1, 21, 1, 20, 23, 14, P_STONE_GREY);
    // Hazard yellow stripe + front door seam + vents
    g.fillBox(3, 5, 13, 18, 6, 13, P_GOLD_BRASS);
    g.fillBox(10, 7, 13, 11, 19, 13, P_IRON_DARK);
    for (let y = 14; y <= 18; y += 2) {
      g.fillBox(4, y, 13, 8, y, 13, P_IRON_DARK);
      g.fillBox(13, y, 13, 17, y, 13, P_IRON_DARK);
    }
    hp = 28;
    radiusPx = 22;
    goldReward = 8;
    specialEffect = 'electric_spark';
    debrisMats = [P_LEAF_DEEP, P_STONE_GREY, P_GOLD_BRASS];
  } else if (kind === 'Prop_ParkedCar') {
    // Ultra-crisp parked city micro-voxel sedan (breaks empty lot space & shatters on smash!)
    cellM = 0.058;
    nx = 26; ny = 22; nz = 50;
    g = createVoxelGridBuilder(nx, ny, nz);
    // 4 rubber tires + silver wheel hubs
    for (const [wx, wz] of [[2, 9], [20, 9], [2, 36], [20, 36]]) {
      g.fillBox(wx, 0, wz, wx + 3, 6, wz + 6, P_IRON_DARK);
      g.fillBox(wx === 2 ? 2 : 23, 2, wz + 2, wx === 2 ? 2 : 23, 4, wz + 4, P_STEEL_LIGHT);
    }
    // Chassis lower body (`y = 3..11`)
    g.fillBox(3, 3, 3, 22, 11, 46, P_ROYAL_BLUE);
    g.fillBox(3, 3, 2, 22, 5, 3, P_IRON_DARK);   // Front bumper
    g.fillBox(3, 3, 46, 22, 5, 47, P_IRON_DARK); // Rear bumper
    // Headlights & red taillights
    g.fillBox(4, 7, 2, 8, 9, 3, P_LAMP_GLOW);
    g.fillBox(17, 7, 2, 21, 9, 3, P_LAMP_GLOW);
    g.fillBox(4, 7, 46, 8, 9, 47, P_CRIMSON);
    g.fillBox(17, 7, 46, 21, 9, 47, P_CRIMSON);
    // Cabin greenhouse (`y = 12..19, z = 14..36`)
    g.fillBox(4, 12, 14, 21, 18, 36, P_CYAN_BLUE);
    g.fillBox(4, 19, 15, 21, 20, 35, P_ROYAL_BLUE); // Roof
    // Pillars
    for (const pz of [14, 25, 36]) {
      g.fillBox(4, 12, pz, 5, 18, pz, P_ROYAL_BLUE);
      g.fillBox(20, 12, pz, 21, 18, pz, P_ROYAL_BLUE);
    }
    hp = 38;
    radiusPx = 36;
    goldReward = 14;
    debrisMats = [P_ROYAL_BLUE, P_CYAN_BLUE, P_IRON_DARK, P_GOLD_BRASS];
  } else if (kind === 'Prop_PocketGazebo') {
    // Pocket-park octagonal stone fountain centerpiece with shimmering cyan water & golden spout!
    cellM = 0.065;
    nx = 34; ny = 24; nz = 34;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillCylY(16.5, 16.5, 0, 5, 14.5, P_STONE_WHITE, true);
    g.fillCylY(16.5, 16.5, 0, 4, 13.0, P_CYAN_BLUE, false);
    g.fillCylY(16.5, 16.5, 0, 13, 3.2, P_STONE_WHITE, false);
    g.fillCylY(16.5, 16.5, 13, 15, 6.8, P_STONE_WHITE, false);
    g.fillCylY(16.5, 16.5, 15, 16, 5.5, P_CYAN_BLUE, false);
    g.fillBox(16, 16, 16, 17, 22, 17, P_GOLD_BRASS);
    g.fillBox(15, 20, 15, 18, 21, 18, P_CYAN_BLUE);
    hp = 48;
    radiusPx = 36;
    goldReward = 16;
    specialEffect = 'water_geyser';
    debrisMats = [P_STONE_WHITE, P_CYAN_BLUE, P_GOLD_BRASS];
  } else if (kind === 'Prop_BusShelter') {
    // Micro-voxel transit bus stop shelter with cantilevered glass roof, ad lightbox & waiting bench
    cellM = 0.044;
    nx = 62; ny = 48; nz = 24;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(1, 0, 1, 60, 2, 22, P_STONE_GREY);
    for (const px of [4, 26, 46]) {
      g.fillBox(px, 3, 4, px + 1, 42, 5, P_IRON_DARK);
    }
    // Back glass panel + steel frame
    g.fillBox(6, 8, 4, 45, 38, 4, P_GLASS_TINT);
    g.fillBox(4, 38, 4, 47, 39, 5, P_IRON_DARK);
    g.fillBox(4, 7, 4, 47, 8, 5, P_IRON_DARK);
    // Illuminated ad lightbox on right side
    g.fillBox(48, 3, 3, 58, 39, 7, P_IRON_DARK);
    g.fillBox(49, 7, 6, 57, 35, 7, P_LAMP_GLOW);
    g.fillBox(50, 14, 7, 56, 22, 7, P_CYAN_BLUE);
    // Waiting bench
    g.fillBox(10, 9, 8, 42, 10, 13, P_WOOD_PLANK);
    g.fillBox(12, 3, 9, 13, 8, 12, P_IRON_DARK);
    g.fillBox(38, 3, 9, 39, 8, 12, P_IRON_DARK);
    // Cantilevered canopy roof
    g.fillBox(2, 42, 2, 60, 44, 21, P_IRON_DARK);
    g.fillBox(4, 45, 4, 58, 45, 19, P_GLASS_TINT);
    g.fillBox(2, 44, 20, 60, 45, 21, P_ROYAL_BLUE);
    hp = 54;
    radiusPx = 42;
    goldReward = 14;
    specialEffect = 'electric_spark';
    debrisMats = [P_IRON_DARK, P_GLASS_TINT, P_LAMP_GLOW, P_WOOD_PLANK];
  } else if (kind === 'Prop_TrafficCone') {
    cellM = 0.028;
    nx = 14; ny = 22; nz = 14;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(1, 0, 1, 12, 1, 12, P_IRON_DARK);
    for (let y = 2; y <= 20; y++) {
      const r = Math.max(1.2, 4.6 - (y - 2) * 0.19);
      const mat = (y >= 9 && y <= 12) ? P_CREAM_CLOTH : P_ORANGE_EMBER;
      g.fillCylY(6.5, 6.5, y, y, r, mat);
    }
    hp = 12;
    radiusPx = 12;
    goldReward = 3;
    debrisMats = [P_ORANGE_EMBER, P_CREAM_CLOTH];
  } else if (kind === 'Prop_ConstructionBarricade') {
    cellM = 0.036;
    nx = 38; ny = 24; nz = 14;
    g = createVoxelGridBuilder(nx, ny, nz);
    for (const lx of [4, 32]) {
      g.fillBox(lx, 0, 2, lx + 1, 21, 3, P_IRON_DARK);
      g.fillBox(lx, 0, 10, lx + 1, 21, 11, P_IRON_DARK);
      g.fillBox(lx, 20, 3, lx + 1, 21, 10, P_IRON_DARK);
    }
    for (let x = 2; x <= 35; x++) {
      const stripe = (((x / 5) | 0) % 2 === 0) ? P_SAFETY_YELLOW : P_IRON_DARK;
      g.fillBox(x, 14, 5, x, 19, 8, stripe);
      g.fillBox(x, 7, 5, x, 10, 8, stripe);
    }
    // Amber warning beacon on top
    g.fillBox(17, 21, 5, 20, 23, 8, P_ORANGE_EMBER);
    hp = 20;
    radiusPx = 22;
    goldReward = 6;
    debrisMats = [P_SAFETY_YELLOW, P_IRON_DARK, P_ORANGE_EMBER];
  } else if (kind === 'Prop_SortingTrashBin') {
    cellM = 0.032;
    nx = 28; ny = 26; nz = 14;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(1, 0, 1, 26, 2, 12, P_STONE_GREY);
    // Left recyclable bin (blue) + right general bin (green)
    g.fillBox(2, 3, 2, 13, 21, 11, P_STEEL_LIGHT);
    g.fillBox(15, 3, 2, 25, 21, 11, P_STEEL_LIGHT);
    g.fillBox(3, 18, 2, 12, 24, 11, P_ROYAL_BLUE);
    g.fillBox(16, 18, 2, 24, 24, 11, P_LEAF_DEEP);
    g.fillBox(4, 13, 11, 11, 17, 11, P_IRON_DARK);
    g.fillBox(17, 13, 11, 23, 17, 11, P_IRON_DARK);
    hp = 18;
    radiusPx = 16;
    goldReward = 5;
    debrisMats = [P_ROYAL_BLUE, P_LEAF_DEEP, P_STEEL_LIGHT];
  } else if (kind === 'Prop_Mailbox') {
    cellM = 0.030;
    nx = 16; ny = 34; nz = 16;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(4, 0, 4, 11, 3, 11, P_STONE_GREY);
    g.fillBox(6, 4, 6, 9, 15, 9, P_IRON_DARK);
    g.fillBox(3, 16, 3, 12, 30, 12, P_VERMILION);
    g.fillBox(2, 30, 2, 13, 32, 13, P_VERMILION);
    g.fillBox(4, 25, 12, 11, 27, 12, P_IRON_DARK);
    g.fillBox(5, 21, 12, 10, 22, 12, P_CREAM_CLOTH);
    hp = 20;
    radiusPx = 14;
    goldReward = 6;
    debrisMats = [P_VERMILION, P_IRON_DARK];
  } else if (kind === 'Prop_CurbBollard') {
    cellM = 0.028;
    nx = 12; ny = 28; nz = 12;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillCylY(5.5, 5.5, 0, 3, 4.2, P_STONE_GREY);
    g.fillCylY(5.5, 5.5, 4, 24, 3.0, P_IRON_DARK);
    g.fillCylY(5.5, 5.5, 19, 21, 3.2, P_SAFETY_YELLOW);
    g.fillCylY(5.5, 5.5, 25, 26, 2.6, P_STEEL_LIGHT);
    hp = 18;
    radiusPx = 12;
    goldReward = 4;
    debrisMats = [P_IRON_DARK, P_SAFETY_YELLOW];
  } else if (kind === 'Prop_ConvexMirror') {
    cellM = 0.032;
    nx = 20; ny = 72; nz = 20;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(6, 0, 6, 13, 4, 13, P_STONE_GREY);
    for (let y = 5; y <= 64; y++) {
      const band = (((y / 8) | 0) % 2 === 0) ? P_SAFETY_YELLOW : P_IRON_DARK;
      g.fillBox(9, y, 9, 10, y, 10, band);
    }
    // Orange hooded circular convex traffic mirror at top
    g.fillSphere(10, 63, 12, 6.2, 6.2, 2.5, P_ORANGE_EMBER);
    g.fillSphere(10, 63, 13.5, 4.8, 4.8, 1.5, P_GLASS_TINT);
    hp = 22;
    radiusPx = 16;
    goldReward = 6;
    topples = true;
    debrisMats = [P_ORANGE_EMBER, P_GLASS_TINT, P_SAFETY_YELLOW];
  } else if (kind === 'Prop_ParkedScooter') {
    cellM = 0.034;
    nx = 18; ny = 24; nz = 38;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Front & rear tires
    g.fillBox(7, 0, 4, 10, 7, 11, P_IRON_DARK);
    g.fillBox(7, 0, 26, 10, 7, 33, P_IRON_DARK);
    // Floorboard + scooter fairing + seat
    g.fillBox(6, 5, 10, 11, 8, 28, P_CREAM_CLOTH);
    g.fillBox(6, 8, 18, 11, 13, 31, P_CYAN_BLUE);
    g.fillBox(6, 13, 19, 11, 15, 29, P_IRON_DARK);
    // Front apron, handlebars & headlight
    g.fillBox(6, 8, 7, 11, 19, 11, P_CYAN_BLUE);
    g.fillBox(3, 19, 8, 14, 20, 10, P_IRON_DARK);
    g.fillBox(7, 16, 6, 10, 18, 7, P_LAMP_GLOW);
    // Rear delivery top-box
    g.fillBox(5, 14, 29, 12, 21, 35, P_SAFETY_YELLOW);
    hp = 20;
    radiusPx = 20;
    goldReward = 8;
    debrisMats = [P_CYAN_BLUE, P_SAFETY_YELLOW, P_IRON_DARK];
  } else if (kind === 'Prop_DeliveryKeiVan') {
    cellM = 0.048;
    nx = 28; ny = 30; nz = 54;
    g = createVoxelGridBuilder(nx, ny, nz);
    for (const [wx, wz] of [[2, 8], [22, 8], [2, 39], [22, 39]]) {
      g.fillBox(wx, 0, wz, wx + 3, 6, wz + 6, P_IRON_DARK);
      g.fillBox(wx === 2 ? 2 : 25, 2, wz + 2, wx === 2 ? 2 : 25, 4, wz + 4, P_STEEL_LIGHT);
    }
    // Cab chassis (cream white) + stripe
    g.fillBox(3, 3, 3, 24, 15, 20, P_CREAM_CLOTH);
    g.fillBox(4, 15, 5, 23, 24, 19, P_CREAM_CLOTH);
    g.fillBox(5, 16, 4, 22, 22, 6, P_GLASS_TINT);
    g.fillBox(4, 16, 8, 23, 22, 16, P_GLASS_TINT);
    g.fillBox(4, 8, 2, 8, 10, 3, P_LAMP_GLOW);
    g.fillBox(19, 8, 2, 23, 10, 3, P_LAMP_GLOW);
    // Boxy rear cargo container with emerald logistics stripe
    g.fillBox(2, 5, 20, 25, 28, 51, P_STONE_WHITE);
    g.fillBox(2, 14, 21, 25, 18, 50, P_LEAF_LUSH);
    g.fillBox(4, 8, 51, 8, 10, 52, P_VERMILION);
    g.fillBox(19, 8, 51, 23, 10, 52, P_VERMILION);
    hp = 44;
    radiusPx = 38;
    goldReward = 16;
    debrisMats = [P_CREAM_CLOTH, P_LEAF_LUSH, P_IRON_DARK, P_GOLD_BRASS];
  } else if (kind === 'Prop_RoofHvacChiller') {
    cellM = 0.044;
    nx = 32; ny = 20; nz = 22;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(2, 0, 2, 29, 2, 19, P_IRON_DARK);
    g.fillBox(2, 3, 2, 29, 17, 19, P_STEEL_LIGHT);
    // Dual circular top fan grilles
    g.fillCylY(9.5, 10.5, 17, 19, 5.5, P_IRON_DARK);
    g.fillCylY(21.5, 10.5, 17, 19, 5.5, P_IRON_DARK);
    g.fillCylY(9.5, 10.5, 18, 18, 2.0, P_STONE_GREY);
    g.fillCylY(21.5, 10.5, 18, 18, 2.0, P_STONE_GREY);
    // Side intake louvers
    for (let y = 6; y <= 14; y += 3) {
      g.fillBox(5, y, 19, 26, y + 1, 19, P_STONE_GREY);
      g.fillBox(5, y, 2, 26, y + 1, 2, P_STONE_GREY);
    }
    hp = 32;
    radiusPx = 24;
    goldReward = 8;
    specialEffect = 'electric_spark';
    debrisMats = [P_STEEL_LIGHT, P_IRON_DARK, P_STONE_GREY];
  } else if (kind === 'Prop_RoofSatelliteDish') {
    cellM = 0.036;
    nx = 24; ny = 30; nz = 24;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(7, 0, 7, 16, 2, 16, P_STONE_GREY);
    g.fillBox(10, 3, 10, 13, 14, 13, P_IRON_DARK);
    // Angled parabolic dish
    for (let dy = -7; dy <= 7; dy++) {
      for (let dx = -7; dx <= 7; dx++) {
        const r = Math.hypot(dx, dy);
        if (r <= 7.2) {
          const depth = Math.round((r * r) / 14);
          const gx = 12 + dx;
          const gy = 20 + dy;
          const gz = 10 + depth - Math.round(dy * 0.35);
          g.set(gx, gy, gz, r > 6.2 ? P_STEEL_LIGHT : P_STONE_WHITE);
        }
      }
    }
    g.fillBox(11, 20, 14, 12, 21, 18, P_IRON_DARK);
    g.fillBox(11, 20, 18, 12, 22, 19, P_ORANGE_EMBER);
    hp = 24;
    radiusPx = 18;
    goldReward = 7;
    debrisMats = [P_STONE_WHITE, P_IRON_DARK, P_ORANGE_EMBER];
  } else if (kind === 'Prop_RoofSolarRack') {
    cellM = 0.044;
    nx = 38; ny = 16; nz = 24;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Steel A-frame legs
    for (const lx of [4, 18, 32]) {
      g.fillBox(lx, 0, 4, lx + 1, 12, 5, P_STEEL_LIGHT);
      g.fillBox(lx, 0, 18, lx + 1, 5, 19, P_STEEL_LIGHT);
    }
    // Tilted photovoltaic panel array with silver grid dividers
    for (let z = 3; z <= 20; z++) {
      const y = Math.round(13 - (z - 3) * 0.48);
      for (let x = 2; x <= 35; x++) {
        const isFrame = (x === 2 || x === 35 || z === 3 || z === 20 || x % 11 === 2);
        g.fillBox(x, y, z, x, y + 1, z, isFrame ? P_STEEL_LIGHT : P_SOLAR_DARK);
      }
    }
    hp = 26;
    radiusPx = 28;
    goldReward = 9;
    debrisMats = [P_SOLAR_DARK, P_STEEL_LIGHT, P_GLASS_TINT];
  } else if (kind === 'Prop_RoofSkylightDome') {
    cellM = 0.044;
    nx = 32; ny = 16; nz = 32;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(2, 0, 2, 29, 3, 29, P_STONE_WHITE);
    g.fillBox(3, 4, 3, 28, 4, 28, P_IRON_DARK);
    for (let y = 5; y <= 14; y++) {
      const inset = y - 3;
      if (inset >= 14) break;
      for (let z = inset; z <= 31 - inset; z++) {
        for (let x = inset; x <= 31 - inset; x++) {
          const edge = (x === inset || x === 31 - inset || z === inset || z === 31 - inset);
          if (edge || y === 14) {
            const rib = (x === 15 || x === 16 || z === 15 || z === 16);
            g.set(x, y, z, rib ? P_IRON_DARK : P_GLASS_TINT);
          }
        }
      }
    }
    hp = 30;
    radiusPx = 26;
    goldReward = 8;
    debrisMats = [P_GLASS_TINT, P_IRON_DARK, P_STONE_WHITE];
  } else if (kind === 'Prop_RoofVentPipe') {
    cellM = 0.034;
    nx = 24; ny = 24; nz = 18;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Twin industrial galvanized exhaust stacks with mushroom rain caps
    g.fillBox(3, 0, 5, 9, 14, 11, P_STEEL_LIGHT);
    g.fillBox(2, 15, 4, 10, 17, 12, P_STONE_GREY);
    g.fillBox(13, 0, 5, 20, 20, 12, P_STEEL_LIGHT);
    g.fillBox(12, 21, 4, 21, 23, 13, P_STONE_GREY);
    g.fillBox(9, 6, 7, 13, 9, 10, P_IRON_DARK);
    hp = 22;
    radiusPx = 16;
    goldReward = 6;
    debrisMats = [P_STEEL_LIGHT, P_STONE_GREY];
  } else if (kind === 'Prop_RoofNeonSign') {
    cellM = 0.042;
    nx = 46; ny = 32; nz = 12;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Steel roof truss support frame
    for (const px of [5, 22, 39]) {
      g.fillBox(px, 0, 4, px + 1, 28, 5, P_IRON_DARK);
      g.fillBox(px, 0, 8, px + 1, 14, 9, P_IRON_DARK);
    }
    // Glowing signboard backing + golden neon border + cyan/vermilion glyph bars
    g.fillBox(2, 10, 3, 43, 29, 6, P_ROYAL_BLUE);
    g.fillBox(2, 28, 2, 43, 29, 3, P_LAMP_GLOW);
    g.fillBox(2, 10, 2, 43, 11, 3, P_LAMP_GLOW);
    g.fillBox(2, 10, 2, 3, 29, 3, P_LAMP_GLOW);
    g.fillBox(42, 10, 2, 43, 29, 3, P_LAMP_GLOW);
    for (let x = 7; x <= 37; x += 6) {
      g.fillBox(x, 14, 2, x + 3, 25, 3, (x % 12 === 7) ? P_VERMILION : P_GLASS_TINT);
    }
    hp = 38;
    radiusPx = 30;
    goldReward = 14;
    specialEffect = 'electric_spark';
    debrisMats = [P_LAMP_GLOW, P_VERMILION, P_ROYAL_BLUE, P_IRON_DARK];
  } else if (kind === 'Prop_TimberPergola') {
    cellM = 0.052;
    nx = 46; ny = 42; nz = 46;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(2, 0, 2, 43, 2, 43, P_STONE_WHITE);
    for (const [px, pz] of [[5, 5], [38, 5], [5, 38], [38, 38]]) {
      g.fillBox(px, 3, pz, px + 2, 34, pz + 2, P_BARK_DARK);
    }
    // Overhead timber trellis beams + climbing foliage
    g.fillBox(3, 34, 4, 42, 36, 8, P_WOOD_PLANK);
    g.fillBox(3, 34, 37, 42, 36, 41, P_WOOD_PLANK);
    for (let x = 4; x <= 41; x += 5) {
      g.fillBox(x, 36, 2, x + 1, 38, 43, P_WOOD_PLANK);
    }
    g.fillSphere(10, 38, 10, 6.5, 3.2, 6.5, P_LEAF_LUSH);
    g.fillSphere(35, 38, 34, 7.0, 3.2, 7.0, P_LEAF_LIME);
    g.fillSphere(22, 39, 14, 5.5, 2.8, 5.5, P_FLOWER_PINK);
    // Built-in wooden park bench inside pergola
    g.fillBox(13, 3, 20, 32, 9, 25, P_WOOD_PLANK);
    hp = 52;
    radiusPx = 40;
    goldReward = 14;
    debrisMats = [P_WOOD_PLANK, P_BARK_DARK, P_LEAF_LUSH, P_STONE_WHITE];
  } else if (kind === 'Prop_PlazaInfoBoard') {
    cellM = 0.036;
    nx = 32; ny = 42; nz = 12;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(3, 0, 3, 28, 3, 8, P_STONE_GREY);
    g.fillBox(4, 4, 5, 6, 39, 6, P_IRON_DARK);
    g.fillBox(25, 4, 5, 27, 39, 6, P_IRON_DARK);
    g.fillBox(6, 14, 4, 25, 36, 7, P_CREAM_CLOTH);
    g.fillBox(7, 32, 7, 24, 35, 7, P_ROYAL_BLUE);
    g.fillBox(8, 18, 7, 16, 29, 7, P_LEAF_LUSH);
    g.fillBox(18, 22, 7, 23, 29, 7, P_CYAN_BLUE);
    g.fillBox(2, 39, 3, 29, 41, 8, P_GOLD_BRASS);
    hp = 26;
    radiusPx = 22;
    goldReward = 8;
    debrisMats = [P_CREAM_CLOTH, P_IRON_DARK, P_GOLD_BRASS];
  } else if (kind === 'Prop_PierBollardCrates') {
    cellM = 0.036;
    nx = 32; ny = 22; nz = 24;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Cast-iron mooring bollard with rope coil
    g.fillCylY(7, 12, 0, 11, 3.6, P_IRON_DARK);
    g.fillCylY(7, 12, 11, 13, 4.4, P_IRON_DARK);
    g.fillCylY(7, 12, 3, 6, 4.2, P_CREAM_CLOTH);
    // Stacked harbor timber cargo crates
    g.fillBox(14, 0, 4, 28, 12, 18, P_WOOD_PLANK);
    g.fillBox(14, 0, 4, 28, 1, 18, P_BARK_DARK);
    g.fillBox(14, 11, 4, 28, 12, 18, P_BARK_DARK);
    g.fillBox(17, 13, 7, 26, 20, 15, P_BARK_WARM);
    hp = 28;
    radiusPx = 24;
    goldReward = 9;
    debrisMats = [P_WOOD_PLANK, P_IRON_DARK, P_CREAM_CLOTH];
  } else if (kind === 'Prop_StoneLantern') {
    cellM = 0.032;
    nx = 20; ny = 40; nz = 20;
    g = createVoxelGridBuilder(nx, ny, nz);
    g.fillBox(4, 0, 4, 15, 4, 15, P_STONE_GREY);
    g.fillBox(7, 5, 7, 12, 20, 12, P_STONE_WHITE);
    g.fillBox(5, 20, 5, 14, 22, 14, P_STONE_WHITE);
    g.fillBox(6, 23, 6, 13, 30, 13, P_LAMP_GLOW);
    g.fillBox(6, 23, 6, 7, 30, 7, P_STONE_GREY);
    g.fillBox(12, 23, 6, 13, 30, 7, P_STONE_GREY);
    g.fillBox(6, 23, 12, 7, 30, 13, P_STONE_GREY);
    g.fillBox(12, 23, 12, 13, 30, 13, P_STONE_GREY);
    // Stepped pagoda stone cap
    g.fillBox(2, 31, 2, 17, 33, 17, P_STONE_GREY);
    g.fillBox(5, 34, 5, 14, 36, 14, P_STONE_WHITE);
    g.fillBox(8, 37, 8, 11, 39, 11, P_GOLD_BRASS);
    hp = 24;
    radiusPx = 16;
    goldReward = 7;
    debrisMats = [P_STONE_WHITE, P_STONE_GREY, P_LAMP_GLOW];
  } else {
    // `WoodenPierSection` — Destructible 3D Voxel South Beach Pier Segment (`4.2m wide x 1.8m deep`)!
    cellM = 0.085;
    nx = 50; ny = 22; nz = 22;
    g = createVoxelGridBuilder(nx, ny, nz);
    // Timber pilings (`y = 0..14`) + boardwalk plank deck (`y = 14..16`) + side bollard lamps (`y = 17..21`)
    for (const px of [3, 45]) {
      for (const pz of [4, 17]) {
        g.fillBox(px, 0, pz, px + 2, 14, pz + 2, P_BARK_DARK);
      }
      g.fillBox(px, 17, 10, px + 2, 19, 12, P_BARK_DARK);
      g.fillBox(px, 20, 10, px + 2, 21, 12, P_LAMP_GLOW);
    }
    for (let z = 0; z < 22; z++) {
      const m = (z % 3 === 0) ? P_BARK_WARM : P_WOOD_PLANK;
      g.fillBox(1, 14, z, 48, 16, z, m);
    }
    hp = 58;
    radiusPx = 56;
    goldReward = 12;
    debrisMats = [P_WOOD_PLANK, P_BARK_DARK, P_LAMP_GLOW];
  }

  const geo = bakeDenseVoxelGridToGeometry(nx, ny, nz, g.cells, PROP_PALETTE_RGB, {
    voxOffX: -nx * 0.5,
    voxOffY: 0,
    voxOffZ: -nz * 0.5,
  });

  const proto = {
    kind,
    geo,
    cellM,
    hp,
    radiusPx,
    goldReward,
    topples,
    specialEffect,
    debrisMats,
    heightM: ny * cellM,
  };
  _protoCache.set(kind, proto);
  return proto;
}

/**
 * Builds 100% 3D Voxel Offshore Vessels & Floating Props (`Vehicle_HuangpuCruise`, `Vehicle_RiverLaunch`, `Prop_Sailboat`, `Prop_OceanBuoy`, `Prop_BeachBall`).
 */
export function buildVoxelVesselGroup(assetName, { scale = 1.0 } = {}) {
  if (!_vesselGeoCache.has(assetName)) {
    let cellM = 0.12;
    let nx = 24, ny = 20, nz = 48;
    let g = null;

    if (assetName === 'Vehicle_HuangpuCruise') {
      cellM = 0.16;
      nx = 28; ny = 26; nz = 68;
      g = createVoxelGridBuilder(nx, ny, nz);
      // Tapered luxury cruise hull + 2 glowing golden panoramic passenger decks + bridge + radar mast!
      for (let z = 4; z <= 63; z++) {
        const bowTaper = z > 46 ? Math.round(((z - 46) / 18) * 11) : (z < 10 ? Math.round(((10 - z) / 6) * 3) : 0);
        const xa = 3 + bowTaper, xb = 24 - bowTaper;
        if (xa <= xb) {
          g.fillBox(xa, 0, z, xb, 6, z, z > 52 ? P_CRIMSON : P_IRON_DARK);
          g.fillBox(xa, 7, z, xb, 8, z, P_CREAM_CLOTH);
        }
      }
      g.fillBox(5, 9, 12, 22, 14, 48, P_CREAM_CLOTH);
      g.fillBox(6, 10, 14, 21, 13, 47, P_LAMP_GLOW);
      g.fillBox(6, 15, 16, 21, 19, 43, P_CREAM_CLOTH);
      g.fillBox(7, 16, 18, 20, 18, 42, P_CYAN_BLUE);
      g.fillBox(8, 20, 26, 19, 25, 34, P_GOLD_BRASS);
    } else if (assetName === 'Vehicle_RiverLaunch') {
      cellM = 0.12;
      nx = 20; ny = 16; nz = 42;
      g = createVoxelGridBuilder(nx, ny, nz);
      for (let z = 3; z <= 38; z++) {
        const tap = z > 26 ? Math.round(((z - 26) / 13) * 7) : 0;
        if (3 + tap <= 16 - tap) {
          g.fillBox(3 + tap, 0, z, 16 - tap, 5, z, P_ROYAL_BLUE);
          g.fillBox(3 + tap, 6, z, 16 - tap, 6, z, P_CREAM_CLOTH);
        }
      }
      g.fillBox(5, 7, 12, 14, 12, 27, P_CREAM_CLOTH);
      g.fillBox(6, 8, 14, 13, 11, 26, P_CYAN_BLUE);
      g.fillBox(8, 13, 18, 11, 15, 21, P_GOLD_BRASS);
    } else if (assetName === 'Prop_Sailboat') {
      cellM = 0.10;
      nx = 18; ny = 36; nz = 34;
      g = createVoxelGridBuilder(nx, ny, nz);
      for (let z = 3; z <= 30; z++) {
        const tap = z > 20 ? Math.round(((z - 20) / 11) * 6) : (z < 8 ? 2 : 0);
        if (3 + tap <= 14 - tap) g.fillBox(3 + tap, 0, z, 14 - tap, 5, z, P_CREAM_CLOTH);
      }
      g.fillBox(8, 6, 16, 9, 34, 17, P_WOOD_PLANK);
      for (let y = 8; y <= 32; y++) {
        const span = Math.max(1, Math.round(((33 - y) / 25) * 12));
        g.fillBox(8, y, 16 - span, 9, y, 15, y % 5 === 0 ? P_GOLD_BRASS : P_CREAM_CLOTH);
      }
    } else if (assetName === 'Prop_OceanBuoy') {
      cellM = 0.08;
      nx = 14; ny = 22; nz = 14;
      g = createVoxelGridBuilder(nx, ny, nz);
      g.fillCylY(6.5, 6.5, 0, 7, 5.5, P_CRIMSON);
      g.fillBox(5, 8, 5, 8, 17, 8, P_CREAM_CLOTH);
      g.fillBox(5, 18, 5, 8, 21, 8, P_LAMP_GLOW);
    } else {
      // `Prop_BeachBall` (`12 x 12 x 12` colorful voxel beach ball!)
      cellM = 0.068;
      nx = 12; ny = 12; nz = 12;
      g = createVoxelGridBuilder(nx, ny, nz);
      const cols = [P_CRIMSON, P_CREAM_CLOTH, P_CYAN_BLUE, P_GOLD_BRASS];
      for (let y = 0; y < 12; y++) {
        for (let z = 0; z < 12; z++) {
          for (let x = 0; x < 12; x++) {
            const dx = x - 5.5, dy = y - 5.5, dz = z - 5.5;
            if (dx * dx + dy * dy + dz * dz <= 30) {
              const sec = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * 4) & 3;
              g.set(x, y, z, cols[sec]);
            }
          }
        }
      }
    }

    const vOffY = assetName === 'Prop_BeachBall' ? -ny * 0.5 : 0;
    const geo = bakeDenseVoxelGridToGeometry(nx, ny, nz, g.cells, PROP_PALETTE_RGB, {
      voxOffX: -nx * 0.5, voxOffY: vOffY, voxOffZ: -nz * 0.5,
    });
    _vesselGeoCache.set(assetName, { geo, cellM });
  }

  const cached = _vesselGeoCache.get(assetName);
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(cached.geo, getVoxelPropMaterial());
  mesh.scale.setScalar(cached.cellM * scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

export class VoxelWorldProps3D {
  constructor(worldGroup) {
    this.root = new THREE.Group();
    this.root.name = 'DestructibleVoxelWorldProps3D';
    if (worldGroup) worldGroup.add(this.root);

    this.material = getVoxelPropMaterial();
    this._dummy = new THREE.Object3D();
    this._zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

    this.props = [];
    this.batches = new Map(); // kind -> { proto, instMesh, instMeshes, entries: [] }
    this.spatialGrid = new Map(); // `${gx}_${gz}` -> prop[]
    this.propsByBuildingId = new Map(); // buildingId -> prop[] (rooftop & building-bound props)
    this._finalized = false;

    // Active toppling trees/lamps & pressurized fire-hydrant water geysers!
    this._topplingProps = [];
    this._hydrantGeysers = [];
    this._geyserTimers = [];

    // Shared 1-draw-call InstancedMesh for pressurized fire-hydrant turquoise voxel water geysers
    const dropGeo = new THREE.BoxGeometry(0.11, 0.14, 0.11);
    dropGeo.userData.sharedGeo = true;
    const dropMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.88,
    });
    dropMat.userData.sharedPixelMat = true;
    this._geyserParticles = [];
    this._geyserMesh = new THREE.InstancedMesh(dropGeo, dropMat, 240);
    this._geyserMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._geyserMesh.frustumCulled = false;
    this._geyserMesh.visible = false;
    this._geyserMesh.count = 0;
    this._geyserMesh.userData.skipNormalPass = true;
    this.root.add(this._geyserMesh);

    _activeVoxelPropsInstance = this;
  }

  /**
   * Registers a destructible 3D voxel prop at `(xPx, yPx)`. Call `finalizeBatches()` once all props are registered.
   */
  addProp(kind, xPx, yPx, {
    yM = null,
    rotationY = 0,
    scale = 1.0,
    scaleVec = null,
    parentBuildingId = null,
  } = {}) {
    const proto = getOrBuildPropPrototype(kind);
    let batch = this.batches.get(kind);
    if (!batch) {
      batch = { proto, instMesh: null, instMeshes: [], entries: [] };
      this.batches.set(kind, batch);
    }

    const groundElevPx = getActiveVoxelGroundElevationPxAt(xPx, yPx);
    const resolvedYM = yM !== null
      ? yM
      : (groundElevPx !== null ? (0.105 + groundElevPx / PX_PER_M) : 0.105);

    const sx = (scaleVec ? scaleVec[0] : scale) * proto.cellM;
    const sy = (scaleVec ? scaleVec[1] : scale) * proto.cellM;
    const sz = (scaleVec ? scaleVec[2] : scale) * proto.cellM;

    const item = {
      id: this.props.length,
      kind,
      proto,
      batch,
      instMesh: null,
      localIndex: 0,
      instanceIndex: batch.entries.length,
      parentBuildingId,
      xPx,
      yPx,
      xM: to3D(xPx),
      yM: resolvedYM,
      zM: to3D(yPx),
      rotationY,
      sx,
      sy,
      sz,
      maxHp: proto.hp,
      hp: proto.hp,
      alive: true,
      shakeTimer: 0,
    };

    batch.entries.push(item);
    this.props.push(item);

    if (parentBuildingId !== null && parentBuildingId !== undefined) {
      let bList = this.propsByBuildingId.get(parentBuildingId);
      if (!bList) {
        bList = [];
        this.propsByBuildingId.set(parentBuildingId, bList);
      }
      bList.push(item);
    }

    const cellKey = `${Math.floor(xPx / 256)}_${Math.floor(yPx / 256)}`;
    let bucket = this.spatialGrid.get(cellKey);
    if (!bucket) {
      bucket = [];
      this.spatialGrid.set(cellKey, bucket);
    }
    bucket.push(item);
    return item;
  }

  finalizeBatches() {
    if (this._finalized) return;
    this._finalized = true;
    const dummy = this._dummy;
    const splitCenterM = 120.0; // ISLAND_CENTER_X / 32

    for (const batch of this.batches.values()) {
      const count = batch.entries.length;
      if (count === 0) continue;
      batch.instMeshes = [];

      // Split dense batches (>90 instances) into up to 4 spatial quadrants for frustum culling
      const groups = count > 90 ? [[], [], [], []] : [batch.entries];
      if (count > 90) {
        for (let i = 0; i < count; i++) {
          const it = batch.entries[i];
          const q = (it.xM >= splitCenterM ? 1 : 0) + (it.zM >= splitCenterM ? 2 : 0);
          groups[q].push(it);
        }
      }

      for (let gIdx = 0; gIdx < groups.length; gIdx++) {
        const sub = groups[gIdx];
        if (sub.length === 0) continue;
        const inst = new THREE.InstancedMesh(batch.proto.geo, this.material, sub.length);
        inst.name = groups.length > 1
          ? `VoxelPropBatch_${batch.proto.kind}_Q${gIdx}`
          : `VoxelPropBatch_${batch.proto.kind}`;
        inst.castShadow = true;
        inst.receiveShadow = true;

        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

        for (let i = 0; i < sub.length; i++) {
          const it = sub[i];
          it.instMesh = inst;
          it.localIndex = i;
          dummy.position.set(it.xM, it.yM, it.zM);
          dummy.rotation.set(0, it.rotationY, 0);
          dummy.scale.set(it.sx, it.sy, it.sz);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          if (it.xM < minX) minX = it.xM;
          if (it.xM > maxX) maxX = it.xM;
          if (it.yM < minY) minY = it.yM;
          if (it.yM > maxY) maxY = it.yM;
          if (it.zM < minZ) minZ = it.zM;
          if (it.zM > maxZ) maxZ = it.zM;
        }
        inst.instanceMatrix.needsUpdate = true;
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5 + (batch.proto.heightM || 1.5) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const radius = Math.hypot(maxX - cx, maxY - cy, maxZ - cz) + (batch.proto.heightM || 2.0) + 3.5;
        inst.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), radius);
        inst.frustumCulled = true;
        this.root.add(inst);
        batch.instMeshes.push(inst);
      }
      batch.instMesh = batch.instMeshes[0] || null;
    }
  }

  _updateSingleInstanceTransform(it, shakeOffsetM = 0, tiltZ = 0) {
    const inst = it.instMesh || it.batch?.instMesh;
    if (!inst) return;
    const idx = it.instMesh ? it.localIndex : it.instanceIndex;
    if (!it.alive) {
      inst.setMatrixAt(idx, this._zeroMatrix);
    } else {
      const dummy = this._dummy;
      dummy.position.set(it.xM + shakeOffsetM, it.yM, it.zM);
      dummy.rotation.set(0, it.rotationY, tiltZ);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    }
    const off = idx * 16;
    inst.instanceMatrix.clearUpdateRanges?.();
    inst.instanceMatrix.addUpdateRange?.(off, 16);
    inst.instanceMatrix.needsUpdate = true;
  }

  /**
   * Fast O(1) spatial-hash lookup for 1-finger auto-demolition targeting of nearby intact voxel props.
   */
  findNearestAliveProp(worldXPx, worldYPx, radiusPx = 88) {
    if (!this._finalized) return null;
    const minCellX = Math.floor((worldXPx - radiusPx - 56) / 256);
    const maxCellX = Math.floor((worldXPx + radiusPx + 56) / 256);
    const minCellZ = Math.floor((worldYPx - radiusPx - 56) / 256);
    const maxCellZ = Math.floor((worldYPx + radiusPx + 56) / 256);

    let best = null;
    let bestD = Infinity;
    for (let cz = minCellZ; cz <= maxCellZ; cz++) {
      for (let cx = minCellX; cx <= maxCellX; cx++) {
        const bucket = this.spatialGrid.get(`${cx}_${cz}`);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const it = bucket[i];
          if (!it.alive || it.parentBuildingId !== null) continue;
          const d = Math.hypot(it.xPx - worldXPx, it.yPx - worldYPx) - it.proto.radiusPx * 0.5;
          if (d <= radiusPx && d < bestD) {
            bestD = d;
            best = it;
          }
        }
      }
    }
    return best;
  }

  /**
   * O(1) Spatial-Hash Destructible Prop Smasher!
   * Called by melee swings, bulldozer/vehicle/dash rams, orbiting wrecking balls, excavators,
   * explosions, falling building overhangs, and orbital lasers!
   */
  damagePropsInRadius(worldXPx, worldYPx, radiusPx, rawDmg = 36, {
    fromX = worldXPx,
    fromY = worldYPx,
    engine = null,
    vfx = null,
  } = {}) {
    if (!this._finalized) return 0;
    const minCellX = Math.floor((worldXPx - radiusPx - 64) / 256);
    const maxCellX = Math.floor((worldXPx + radiusPx + 64) / 256);
    const minCellZ = Math.floor((worldYPx - radiusPx - 64) / 256);
    const maxCellZ = Math.floor((worldYPx + radiusPx + 64) / 256);

    let destroyedCount = 0;
    const voxelFracture = vfx?.voxelFracture || null;

    for (let cz = minCellZ; cz <= maxCellZ; cz++) {
      for (let cx = minCellX; cx <= maxCellX; cx++) {
        const bucket = this.spatialGrid.get(`${cx}_${cz}`);
        if (!bucket) continue;

        for (let i = 0; i < bucket.length; i++) {
          const it = bucket[i];
          if (!it.alive || it.parentBuildingId !== null) continue;
          const d = Math.hypot(it.xPx - worldXPx, it.yPx - worldYPx);
          if (d > radiusPx + it.proto.radiusPx) continue;

          it.hp -= rawDmg;
          it.shakeTimer = 0.20;

          let pushX = it.xPx - fromX;
          let pushY = it.yPx - fromY;
          const pLen = Math.hypot(pushX, pushY) || 1;
          pushX /= pLen;
          pushY /= pLen;

          if (it.hp > 0) {
            // Non-lethal hit: chip 4~6 micro-voxels!
            if (voxelFracture) {
              const mats = it.proto.debrisMats;
              for (let k = 0; k < 5; k++) {
                const mId = mats[k % mats.length];
                _tmpCol.setRGB(PROP_PALETTE_RGB[mId * 3], PROP_PALETTE_RGB[mId * 3 + 1], PROP_PALETTE_RGB[mId * 3 + 2]);
                voxelFracture.spawnDynamicVoxelBrick({
                  xM: it.xM + (Math.random() - 0.5) * 0.45,
                  yM: it.yM + 0.5 + Math.random() * 0.8,
                  zM: it.zM + (Math.random() - 0.5) * 0.45,
                  floorYM: it.yM,
                  vxM: pushX * 2.5 + (Math.random() - 0.5) * 3.2,
                  vyM: 1.8 + Math.random() * 3.0,
                  vzM: pushY * 2.5 + (Math.random() - 0.5) * 3.2,
                  sizeM: 0.048,
                  color: _tmpCol,
                });
              }
            }
          } else {
            // LETHAL PROP DEMOLITION!
            it.alive = false;
            it.hp = 0;
            this._updateSingleInstanceTransform(it);
            destroyedCount += 1;

            this._triggerPropDestructionReaction(it, pushX, pushY, engine, vfx);
          }
        }
      }
    }

    return destroyedCount;
  }

  _triggerPropDestructionReaction(it, pushX, pushY, engine, vfx) {
    const proto = it.proto;
    const voxelFracture = vfx?.voxelFracture || null;
    const bd = engine?.buildingDestruction || null;
    const goldMult = bd ? bd.goldValueMult : 1.0;
    const payout = Math.max(2, Math.round(proto.goldReward * goldMult));

    // 1. Erupt bonus 3D Gold Bullion bars!
    if (vfx) {
      vfx.spawnGoldFountain({
        x: it.xPx,
        y: it.yPx,
        zM: it.yM + 0.65,
        floorZM: it.yM,
        barCount: proto.goldReward >= 15 ? 8 : 3,
        totalValue: payout,
        spreadPx: 28,
        fountainBoost: 0.92,
      });
    } else if (bd) {
      bd.addGoldBullion(payout, it.xPx, it.yPx, { silent: true });
    }

    // 2. Toppling Timber / Lamppost Physics OR Immediate Micro-Voxel Explosion!
    if (proto.topples && this._topplingProps.length < 16) {
      const pivot = new THREE.Group();
      pivot.position.set(it.xM, it.yM, it.zM);
      const mesh = new THREE.Mesh(proto.geo, this.material);
      mesh.scale.set(it.sx, it.sy, it.sz);
      mesh.rotation.y = it.rotationY;
      mesh.castShadow = true;
      pivot.add(mesh);
      this.root.add(pivot);

      this._topplingProps.push({
        pivot,
        item: it,
        nx: pushX,
        nz: pushY,
        tiltAngle: 0.08,
        tiltOmega: 2.2,
        engine,
        voxelFracture,
      });
    } else if (voxelFracture) {
      this._burstPropMicroVoxels(it, pushX, pushY, voxelFracture, 26);
    }

    // 3. Special Environmental Chain Reactions!
    if (proto.specialEffect === 'water_geyser') {
      // Pressurized Fire-Hydrant Water Geyser!
      if (this._geyserTimers.length < 8) {
        this._geyserTimers.push({
          xPx: it.xPx,
          yPx: it.yPx,
          xM: it.xM,
          yM: it.yM,
          zM: it.zM,
          life: 3.6,
          tickCd: 0,
        });
      }
      engine?.floatTexts?.push({
        x: it.xPx, y: it.yPx - 36, text: '消防栓爆裂·高压水柱!!', color: '#38BDF8', scale: 1.16, life: 0.95, maxLife: 0.95,
      });
    } else if (proto.specialEffect === 'electric_spark' && engine) {
      // High-Voltage Streetlamp / Traffic-Light Arc Stun!
      engine.effects?.push({
        kind: 'lightning', x: it.xPx, y: it.yPx, zPx: it.yM * PX_PER_M, radius: 92, color: '#38BDF8', life: 0.32, maxLife: 0.32,
      });
      for (const e of engine.enemies || []) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - it.xPx, e.y - it.yPx) <= 135) {
          e.slowTimer = Math.max(e.slowTimer || 0, 2.2);
          engine._damageEnemy?.(e, Math.round(45 * (engine.player?.atkMult || 1)), {
            isCrit: true, knockForce: 180, fromX: it.xPx, fromY: it.yPx, word: '漏电麻痹!', poiseDmg: 28,
          });
        }
      }
    }
  }

  _burstPropMicroVoxels(it, pushX, pushY, voxelFracture, count = 24) {
    const mats = it.proto.debrisMats;
    const tipXM = it.xM + pushX * (it.proto.topples ? it.proto.heightM * 0.45 : 0);
    const tipZM = it.zM + pushY * (it.proto.topples ? it.proto.heightM * 0.45 : 0);

    for (let k = 0; k < count; k++) {
      const mId = mats[k % mats.length];
      _tmpCol.setRGB(PROP_PALETTE_RGB[mId * 3], PROP_PALETTE_RGB[mId * 3 + 1], PROP_PALETTE_RGB[mId * 3 + 2]);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.8;
      voxelFracture.spawnDynamicVoxelBrick({
        xM: tipXM + (Math.random() - 0.5) * 0.95,
        yM: it.yM + 0.25 + Math.random() * Math.min(2.0, it.proto.heightM * 0.65),
        zM: tipZM + (Math.random() - 0.5) * 0.95,
        floorYM: it.yM,
        vxM: Math.cos(ang) * spd + pushX * 2.2,
        vyM: 1.8 + Math.random() * 4.2,
        vzM: Math.sin(ang) * spd + pushY * 2.2,
        sizeM: 0.052,
        color: _tmpCol,
      });
    }
    voxelFracture.spawnVoxelDustCloud({
      xM: tipXM,
      yM: it.yM + 0.35,
      zM: tipZM,
      count: 5,
      spreadM: 1.1,
    });
  }

  update(dt, elapsed, engine) {
    if (!this._finalized) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // 1. Step non-lethal hit shake on standing voxel props
    for (let i = 0; i < this.props.length; i++) {
      const it = this.props[i];
      if (!it.alive || it.shakeTimer <= 0) continue;
      it.shakeTimer = Math.max(0, it.shakeTimer - safeDt);
      if (it.shakeTimer > 0) {
        const shk = Math.sin(elapsed * 58 + it.id) * 0.065;
        this._updateSingleInstanceTransform(it, shk, shk * 1.1);
      } else {
        this._updateSingleInstanceTransform(it, 0, 0);
      }
    }

    // 2. Step Toppling Voxel Trees, Coconut Palms & Heritage Lamps -> Crush Enemies & Shatter!
    for (let i = this._topplingProps.length - 1; i >= 0; i--) {
      const tp = this._topplingProps[i];
      tp.tiltOmega += (12.0 + Math.sin(tp.tiltAngle) * 22.0) * safeDt;
      tp.tiltAngle += tp.tiltOmega * safeDt;
      tp.pivot.rotation.set(tp.nz * tp.tiltAngle, 0, -tp.nx * tp.tiltAngle);

      if (tp.tiltAngle >= 1.44) {
        const it = tp.item;
        const crushXPx = it.xPx + tp.nx * (it.proto.heightM * 0.62 * PX_PER_M);
        const crushYPx = it.yPx + tp.nz * (it.proto.heightM * 0.62 * PX_PER_M);

        if (tp.engine) {
          for (const e of tp.engine.enemies || []) {
            if (e.hp <= 0) continue;
            if (Math.hypot(e.x - crushXPx, e.y - crushYPx) <= 96) {
              tp.engine._damageEnemy?.(e, Math.round(75 * (tp.engine.player?.atkMult || 1)), {
                isCrit: true, knockForce: 320, fromX: it.xPx, fromY: it.yPx, word: '倒树砸扁!!', poiseDmg: 45,
              });
            }
          }
        }
        if (tp.voxelFracture) {
          this._burstPropMicroVoxels(it, tp.nx, tp.nz, tp.voxelFracture, 34);
        }

        if (tp.pivot.parent) tp.pivot.parent.remove(tp.pivot);
        this._topplingProps.splice(i, 1);
      }
    }

    // 3. Step Ruptured Fire-Hydrant High-Pressure Turquoise Voxel Water Geysers!
    for (let i = this._geyserTimers.length - 1; i >= 0; i--) {
      const gy = this._geyserTimers[i];
      gy.life -= safeDt;
      if (gy.life <= 0) {
        this._geyserTimers.splice(i, 1);
        continue;
      }
      // Emit 2 high-velocity voxel water cubes per frame
      for (let k = 0; k < 2; k++) {
        if (this._geyserParticles.length >= 240) this._geyserParticles.shift();
        this._geyserParticles.push({
          xM: gy.xM + (Math.random() - 0.5) * 0.16,
          yM: gy.yM + 0.25,
          zM: gy.zM + (Math.random() - 0.5) * 0.16,
          vxM: (Math.random() - 0.5) * 1.5,
          vyM: 7.2 + Math.random() * 3.4,
          vzM: (Math.random() - 0.5) * 1.5,
          life: 0.62,
        });
      }
      gy.tickCd -= safeDt;
      if (gy.tickCd <= 0 && engine) {
        gy.tickCd = 0.45;
        for (const e of engine.enemies || []) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - gy.xPx, e.y - gy.yPx) <= 88) {
            engine._damageEnemy?.(e, Math.round(32 * (engine.player?.atkMult || 1)), {
              isCrit: false, knockForce: 290, fromX: gy.xPx, fromY: gy.yPx, word: '水柱冲飞!', poiseDmg: 25,
            });
          }
        }
      }
    }

    const pLen = this._geyserParticles.length;
    if (pLen > 0) {
      for (let i = pLen - 1; i >= 0; i--) {
        const pt = this._geyserParticles[i];
        pt.life -= safeDt;
        if (pt.life <= 0) {
          this._geyserParticles.splice(i, 1);
          continue;
        }
        pt.vyM -= 15.0 * safeDt;
        pt.xM += pt.vxM * safeDt;
        pt.yM += pt.vyM * safeDt;
        pt.zM += pt.vzM * safeDt;
      }
    }

    const gCount = this._geyserParticles.length;
    this._geyserMesh.count = gCount;
    this._geyserMesh.visible = gCount > 0;
    const dummy = this._dummy;
    for (let i = 0; i < gCount; i++) {
      const pt = this._geyserParticles[i];
      dummy.position.set(pt.xM, Math.max(0.08, pt.yM), pt.zM);
      dummy.rotation.set(elapsed * 6, i, 0);
      dummy.scale.setScalar(Math.max(0.35, pt.life / 0.62));
      dummy.updateMatrix();
      this._geyserMesh.setMatrixAt(i, dummy.matrix);
    }
    if (gCount > 0) {
      this._geyserMesh.instanceMatrix.clearUpdateRanges?.();
      this._geyserMesh.instanceMatrix.addUpdateRange?.(0, gCount * 16);
      this._geyserMesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Shatters all rooftop / building-bound micro-voxel props immediately when their parent building collapses.
   * Guarantees zero floating rooftop HVAC units, solar panels, satellite dishes, or neon signs!
   */
  destroyPropsForBuilding(buildingId, { pushX = 0, pushY = 0, engine = null, vfx = null } = {}) {
    if (!this._finalized || buildingId === null || buildingId === undefined) return 0;
    const list = this.propsByBuildingId.get(buildingId);
    if (!list || list.length === 0) return 0;
    const voxelFracture = vfx?.voxelFracture || null;
    const bd = engine?.buildingDestruction || null;
    const goldMult = bd ? bd.goldValueMult : 1.0;
    let destroyed = 0;
    const pLen = Math.hypot(pushX, pushY) || 1;
    const nx = pushX / pLen;
    const ny = pushY / pLen;

    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it.alive) continue;
      it.alive = false;
      it.hp = 0;
      it.shakeTimer = 0;
      this._updateSingleInstanceTransform(it);
      destroyed += 1;
      if (voxelFracture) {
        this._burstPropMicroVoxels(it, nx, ny, voxelFracture, 14);
      }
      if (bd) {
        const payout = Math.max(2, Math.round(it.proto.goldReward * goldMult));
        bd.addGoldBullion(payout, it.xPx, it.yPx, { silent: true });
      }
    }
    return destroyed;
  }

  /**
   * Restores all rooftop / building-bound props when a building is rebuilt or restored.
   */
  restorePropsForBuilding(buildingId) {
    if (!this._finalized || buildingId === null || buildingId === undefined) return 0;
    const list = this.propsByBuildingId.get(buildingId);
    if (!list || list.length === 0) return 0;
    let restored = 0;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      it.alive = true;
      it.hp = it.maxHp;
      it.shakeTimer = 0;
      this._updateSingleInstanceTransform(it, 0, 0);
      restored += 1;
    }
    return restored;
  }

  /**
   * Restores all voxel trees, lamps, streetscape vignettes, rooftop greebles & beach props on City Prestige Rebuild!
   */
  restoreAllProps() {
    this._geyserTimers.length = 0;
    this._geyserParticles.length = 0;
    this._geyserMesh.count = 0;
    this._geyserMesh.visible = false;
    for (const tp of this._topplingProps) {
      if (tp.pivot?.parent) tp.pivot.parent.remove(tp.pivot);
    }
    this._topplingProps.length = 0;

    const dummy = this._dummy;
    for (const batch of this.batches.values()) {
      const meshes = batch.instMeshes && batch.instMeshes.length > 0
        ? batch.instMeshes
        : (batch.instMesh ? [batch.instMesh] : []);
      if (meshes.length === 0) continue;
      for (let i = 0; i < batch.entries.length; i++) {
        const it = batch.entries[i];
        it.alive = true;
        it.hp = it.maxHp;
        it.shakeTimer = 0;
        const inst = it.instMesh || batch.instMesh;
        const idx = it.instMesh ? it.localIndex : i;
        if (!inst) continue;
        dummy.position.set(it.xM, it.yM, it.zM);
        dummy.rotation.set(0, it.rotationY, 0);
        dummy.scale.set(it.sx, it.sy, it.sz);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      }
      for (let m = 0; m < meshes.length; m++) {
        meshes[m].instanceMatrix.clearUpdateRanges?.();
        meshes[m].instanceMatrix.needsUpdate = true;
      }
    }
  }

  dispose() {
    if (_activeVoxelPropsInstance === this) {
      _activeVoxelPropsInstance = null;
    }
    for (const tp of this._topplingProps) {
      if (tp.pivot?.parent) tp.pivot.parent.remove(tp.pivot);
    }
    this._topplingProps.length = 0;
    this._geyserTimers.length = 0;
    this._geyserParticles.length = 0;
    for (const batch of this.batches.values()) {
      const meshes = batch.instMeshes && batch.instMeshes.length > 0
        ? batch.instMeshes
        : (batch.instMesh ? [batch.instMesh] : []);
      for (let m = 0; m < meshes.length; m++) {
        if (meshes[m]?.parent) meshes[m].parent.remove(meshes[m]);
        meshes[m]?.dispose?.();
      }
    }
    this.batches.clear();
    this.props.length = 0;
    this.spatialGrid.clear();
    this.propsByBuildingId.clear();
  }
}
