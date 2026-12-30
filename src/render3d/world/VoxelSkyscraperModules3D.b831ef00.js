/**
 * VoxelSkyscraperModules3D — 【云海天穹 · 万层拆迁王】100% 微体素摩天巨塔模块、万层通天塔身、可实时啃噬摩天切片与体素重工军团生成器
 *
 * 彻底取代旧版平滑 GLB 摩天模块与平滑圆柱塔身：
 * 1. 15 种高精度 3D 贪心网格微体素摩天模块（基座 Podium / 钻石玻璃幕墙 / Art-Deco 竖向凹槽 / 双子悬空连廊 /
 *    24K 黄金金库夹层 / 等离子护盾核芯 / 四大动态机械塔冠 / 8 段可破坏环岛空中连廊 / 钢筋废墟堆）；
 * 2. 摩天楼层【实时体素啃噬剥落 (Live Skyscraper Slice Voxel Carving)】：
 *    每一次普攻、流星锤、挖掘机或激光轰击摩天大楼时，在整层被抽飞之前即可实时炸穿外立面玻璃幕墙与石材，
 *    裸露出塔身内部纵横交错的橙红工字钢承重柱与 24K 金砖垛；
 * 3. 100% 纯体素破拆军团与战利品几何库：
 *    体素四旋翼重工无人机（含独立旋转体素桨叶）、体素履带液压黄金挖掘机（含动臂与往复钢钎）、
 *    体素黑金尖刺破拆铁球与锁链、体素 999.9 阶梯足金砖、体素装甲金库宝箱及三类体素建筑残骸！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  createMicroVoxelBevelMaterial,
  buildRgbPaletteFromHexMap,
  createVoxelGridBuilder,
  bakeDenseVoxelGridToGeometry,
} from './VoxelMicroShader3D.c9d0ca2e.js';

// ==================== UNIFIED SKYSCRAPER & ARMADA VOXEL PALETTE ====================
const M_AIR = 0;
const M_STONE_LIGHT = 1;    // Art-Deco cream granite
const M_STONE_DARK = 2;     // Slate-charcoal granite plinth / bunker armor
const M_CONCRETE = 3;       // Structural core concrete
const M_STEEL_BEAM = 4;     // Orange-amber industrial I-beam / rebar skeleton
const M_DARK_IRON = 5;      // Blackened wrought iron / gunmetal armor
const M_GLASS_SAPPHIRE = 6; // Reflective deep sky-blue curtain-wall glass
const M_GLASS_CYAN = 7;     // Glowing cyan plasma / neon glass
const M_GLASS_GOLD = 8;     // Warm golden executive window glass
const M_GOLD_24K = 9;       // Gleaming 999.9 24K Gold Bullion / gilded trim
const M_GOLD_DEEP = 10;     // Burnished bronze-gold shadow accent
const M_CRIMSON = 11;       // Dynasty vermilion / hazard red accent
const M_EMERALD = 12;       // Jade-teal roof / circuit accent
const M_WHITE_GLOW = 13;    // Bright clock-face / helipad H / core beacon
const M_SCORCH = 14;        // Charred blast-damaged concrete rim
const M_FOLIAGE = 15;       // Landscaped sky-terrace greenery & rooftop trees

const MEGA_PALETTE_HEX = {
  [M_STONE_LIGHT]: '#DCD2BF',
  [M_STONE_DARK]: '#3B4048',
  [M_CONCRETE]: '#5B5E63',
  [M_STEEL_BEAM]: '#B86A2B',
  [M_DARK_IRON]: '#26292E',
  [M_GLASS_SAPPHIRE]: '#36587A',
  [M_GLASS_CYAN]: '#5D98B5',
  [M_GLASS_GOLD]: '#F2DC96',
  [M_GOLD_24K]: '#C9952B',
  [M_GOLD_DEEP]: '#8C5B23',
  [M_CRIMSON]: '#9E3B33',
  [M_EMERALD]: '#3B7865',
  [M_WHITE_GLOW]: '#EBE6DA',
  [M_SCORCH]: '#26282D',
  [M_FOLIAGE]: '#4B7847',
};

export const MEGA_PALETTE_RGB = buildRgbPaletteFromHexMap(MEGA_PALETTE_HEX, 16);

const MAT_RESIST = new Float32Array(16);
MAT_RESIST.fill(1.0);
MAT_RESIST[M_GLASS_SAPPHIRE] = 0.55;
MAT_RESIST[M_GLASS_CYAN] = 0.58;
MAT_RESIST[M_GLASS_GOLD] = 0.55;
MAT_RESIST[M_STEEL_BEAM] = 1.55;
MAT_RESIST[M_CONCRETE] = 1.22;
MAT_RESIST[M_GOLD_24K] = 1.18;

const _moduleTemplateCache = new Map();
const _armadaGeoCache = new Map();
const _tmpColor = new THREE.Color();

export function getSkyscraperVoxelMaterial() {
  return createMicroVoxelBevelMaterial({
    subDiv: 2.0, // Each 9.4cm structural voxel renders 4.7cm micro-voxel bevels!
    brickBond: true,
    roughness: 0.62,
    metalness: 0.24,
    envMapIntensity: 0.94,
    bevelStrength: 0.24,
    cacheKey: 'ep05_voxel_skyscraper_mega_pbr_v2',
  });
}

export function getArmadaVoxelMaterial() {
  return createMicroVoxelBevelMaterial({
    subDiv: 16.0, // Geometries are pre-scaled to meters (~0.06m/vox) -> 16.0 restores crisp micro-chamfer glints!
    brickBond: false,
    roughness: 0.44,
    metalness: 0.52,
    envMapIntensity: 0.98,
    bevelStrength: 0.24,
    cacheKey: 'ep05_voxel_armada_metal_pbr_v2',
  });
}

/**
 * Helper: fills internal reinforced steel-and-concrete skeleton inside every skyscraper floor
 * so carving holes into the facade reveals real 3D I-beam columns, floor slabs & gold vault safes!
 */
function populateSkyscraperInternalCore(g, x0, x1, y1, z0, z1, hasGoldSafe = false) {
  const mx = (x0 + x1) >> 1;
  const mz = (z0 + z1) >> 1;

  // Bottom & top reinforced floor slabs
  g.fillBox(x0 + 2, 0, z0 + 2, x1 - 2, 1, z1 - 2, M_CONCRETE);
  g.fillBox(x0 + 2, y1 - 1, z0 + 2, x1 - 2, y1, z1 - 2, M_CONCRETE);

  // Central elevator/vault core + 4 internal Orange Steel I-Beam load-bearing columns!
  g.fillBox(mx - 6, 1, mz - 6, mx + 6, y1 - 1, mz + 6, hasGoldSafe ? M_GOLD_DEEP : M_CONCRETE);
  if (hasGoldSafe) {
    g.fillBox(mx - 5, 2, mz - 5, mx + 5, y1 - 2, mz + 5, M_GOLD_24K);
  }

  const colOffX = Math.max(8, Math.round((x1 - x0) * 0.30));
  const colOffZ = Math.max(8, Math.round((z1 - z0) * 0.30));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = mx + sx * colOffX;
      const cz = mz + sz * colOffZ;
      g.fillBox(cx - 1, 1, cz - 1, cx + 1, y1 - 1, cz + 1, M_STEEL_BEAM);
      // Cross steel floor girders connecting columns to outer curtain wall
      g.fillBox(cx, y1 - 2, z0 + 1, cx, y1 - 1, z1 - 1, M_STEEL_BEAM);
      g.fillBox(x0 + 1, y1 - 2, cz, x1 - 1, y1 - 1, cz, M_STEEL_BEAM);
    }
  }
}

function buildSkyscraperModuleTemplate(assetName) {
  if (_moduleTemplateCache.has(assetName)) return _moduleTemplateCache.get(assetName);

  // ==================== 1. SKYSCRAPER PODIUMS (`height = 3.20m`, `cellM = 0.10m`, `64 x 32 x 64`) ====================
  if (/^Mod_Mega_Podium_/.test(assetName)) {
    const cellM = 0.10;
    const nx = 64, ny = 32, nz = 64;
    const g = createVoxelGridBuilder(nx, ny, nz);
    const isVaultBank = /VaultBank/.test(assetName);
    const isNeonMall = /NeonMall/.test(assetName);
    const isDynasty = /DynastyHall/.test(assetName);

    const wallMat = isVaultBank ? M_STONE_LIGHT : (isDynasty ? M_CRIMSON : (isNeonMall ? M_STONE_LIGHT : M_STONE_DARK));
    const trimMat = isVaultBank || isDynasty ? M_GOLD_24K : (isNeonMall ? M_GLASS_CYAN : M_STEEL_BEAM);
    const glassMat = isNeonMall ? M_GLASS_CYAN : M_GLASS_GOLD;

    // Stepped granite plinth base (`y = 0..4`)
    g.fillBox(2, 0, 2, 61, 2, 61, M_STONE_DARK);
    g.fillBox(4, 3, 4, 59, 4, 59, isVaultBank ? M_STONE_LIGHT : M_STONE_DARK);

    populateSkyscraperInternalCore(g, 5, 58, ny - 1, 5, 58, true);

    // Outer 2-voxel monumental podium walls (`x,z = 5..58`)
    for (let y = 5; y <= 28; y++) {
      const isBand = (y === 16 || y >= 27);
      const m = isBand ? trimMat : wallMat;
      g.fillBox(5, y, 5, 58, y, 6, m);
      g.fillBox(5, y, 57, 58, y, 58, m);
      g.fillBox(5, y, 7, 6, y, 56, m);
      g.fillBox(57, y, 7, 58, y, 56, m);
    }

    // Stepped Classical / Mecha Roof Cornice (`y = 29..31`)
    g.fillBox(3, 29, 3, 60, 30, 60, isDynasty ? M_EMERALD : M_STONE_DARK);
    g.fillBox(4, 31, 4, 59, 31, 59, trimMat);

    // 4-sided Grand Arched Portals + Colonnade Pillars + Glowing Display Windows!
    const mid = 31;
    for (const axis of ['z', 'x']) {
      for (const face of [0, 1]) {
        const plane = face === 0 ? 5 : 58;
        const inward = face === 0 ? 1 : -1;
        // Carve grand central archway (`u = 24..39, y = 5..23`)
        for (let u = 24; u <= 39; u++) {
          const du = (u - 31.5) / 8.0;
          const archTop = Math.round(18 + Math.sqrt(Math.max(0, 1 - du * du)) * 6);
          for (let y = 5; y <= archTop; y++) {
            const isArchFrame = (u === 24 || u === 39 || y >= archTop - 1);
            const fillM = isArchFrame ? trimMat : (y <= 20 ? glassMat : M_DARK_IRON);
            if (axis === 'z') {
              g.set(u, y, plane, isArchFrame ? trimMat : M_AIR);
              g.set(u, y, plane + inward, fillM);
            } else {
              g.set(plane, y, u, isArchFrame ? trimMat : M_AIR);
              g.set(plane + inward, y, u, fillM);
            }
          }
        }
        // Flanking tall windows & projecting fluted columns!
        for (const colU of [9, 21, 42, 54]) {
          if (axis === 'z') {
            g.fillBox(colU - 1, 5, plane - inward, colU + 1, 28, plane, wallMat);
            g.fillBox(colU - 1, 27, plane - inward * 2, colU + 1, 28, plane, trimMat);
          } else {
            g.fillBox(plane, 5, colU - 1, plane - inward, 28, colU + 1, wallMat);
            g.fillBox(plane, 27, colU - 1, plane - inward * 2, 28, colU + 1, trimMat);
          }
        }
        for (const winU of [14, 48]) {
          for (let y = 8; y <= 23; y++) {
            for (let du = -2; du <= 2; du++) {
              const wm = (y === 15 || du === 0) ? M_DARK_IRON : glassMat;
              if (axis === 'z') {
                g.set(winU + du, y, plane, M_AIR);
                g.set(winU + du, y, plane + inward, wm);
              } else {
                g.set(plane, y, winU + du, M_AIR);
                g.set(plane + inward, y, winU + du, wm);
              }
            }
          }
        }
      }
    }

    // Center Vault Emblem above South Portal
    g.fillBox(mid - 5, 25, 59, mid + 5, 28, 60, M_GOLD_24K);

    const geo = bakeDenseVoxelGridToGeometry(nx, ny, nz, g.cells, MEGA_PALETTE_RGB, {
      voxOffX: -nx * 0.5, voxOffY: 0, voxOffZ: -nz * 0.5,
    });
    const tpl = { assetName, nx, ny, nz, cellM, cells: g.cells, geo, subParts: null };
    _moduleTemplateCache.set(assetName, tpl);
    return tpl;
  }

  // ==================== 2. SKYSCRAPER SHAFTS & VAULT/SHIELD BELTS (`height = 2.60m`, `cellM = 0.10m`, `56 x 26 x 56`) ====================
  if (/^Mod_Mega_(Shaft|Belt)_/.test(assetName)) {
    const cellM = 0.10;
    const nx = 56, ny = 26, nz = 56;
    const g = createVoxelGridBuilder(nx, ny, nz);

    const isDiamond = /DiamondGlass/.test(assetName);
    const isSteppedGlass = /SteppedGlass/.test(assetName);
    const isSkyTerrace = /SkyTerrace/.test(assetName);
    const isFluted = /ArtDecoFluted/.test(assetName);
    const isTwin = /TwinSkybridge/.test(assetName);
    const isVault = /GoldVault/.test(assetName);
    const isShield = /ShieldCore/.test(assetName);

    if (isSkyTerrace) {
      // Landscaped Setback Sky-Terrace Belt: full perimeter terrace deck + glass balustrade + inset glass core + lush corner trees!
      g.fillBox(4, 0, 4, 51, 3, 51, M_STONE_LIGHT);
      g.fillBox(3, 2, 3, 52, 3, 52, M_STONE_DARK);
      // Glass & dark-iron perimeter parapet railing (`y = 4..7`)
      for (let u = 4; u <= 51; u++) {
        const post = (u % 6 === 0) ? M_DARK_IRON : M_GLASS_CYAN;
        g.fillBox(u, 4, 4, u, 6, 4, post);
        g.fillBox(u, 4, 51, u, 6, 51, post);
        g.fillBox(4, 4, u, 4, 6, u, post);
        g.fillBox(51, 4, u, 51, 6, u, post);
      }
      // Inset glass office core (`x,z = 11..44`)
      populateSkyscraperInternalCore(g, 11, 44, ny - 1, 11, 44, false);
      for (let y = 4; y < ny; y++) {
        const isSlab = (y >= ny - 2);
        for (let u = 11; u <= 44; u++) {
          const mullion = (u % 5 === 0) || (y === 14);
          const fm = isSlab ? M_STONE_LIGHT : (mullion ? M_DARK_IRON : (((u >> 3) + (y >> 3)) % 3 === 0 ? M_GLASS_GOLD : M_GLASS_SAPPHIRE));
          g.set(u, y, 11, fm);
          g.set(u, y, 44, fm);
          g.set(11, y, u, fm);
          g.set(44, y, u, fm);
        }
      }
      // Lush landscaped planter beds & miniature voxel trees around the 4 terrace corners!
      for (const [tx, tz] of [[7, 7], [48, 7], [7, 48], [48, 48], [27, 7], [27, 48], [7, 27], [48, 27]]) {
        g.fillBox(tx - 2, 4, tz - 2, tx + 2, 5, tz + 2, M_STONE_DARK);
        g.fillBox(tx - 1, 6, tz - 1, tx + 1, 7, tz + 1, M_FOLIAGE);
        // Small corner tree trunk + multi-voxel canopy
        if (tx !== 27 && tz !== 27) {
          g.fillBox(tx, 6, tz, tx, 10, tz, M_GOLD_DEEP);
          g.fillBox(tx - 2, 10, tz - 2, tx + 2, 13, tz + 2, M_FOLIAGE);
          g.fillBox(tx - 1, 14, tz - 1, tx + 1, 15, tz + 1, M_EMERALD);
        }
      }
    } else if (isTwin) {
      // Twin Skyscraper Towers (`x = 4..22` & `x = 33..51`) linked by a Glass-and-Gold Voxel Skybridge!
      for (const [xa, xb] of [[4, 22], [33, 51]]) {
        populateSkyscraperInternalCore(g, xa, xb, ny - 1, 6, 49, true);
        for (let y = 0; y < ny; y++) {
          const isSlab = (y <= 1 || y >= ny - 2);
          for (let z = 6; z <= 49; z++) {
            for (let x = xa; x <= xb; x++) {
              const onBorder = (x === xa || x === xb || z === 6 || z === 49);
              if (!onBorder) continue;
              const isCorner = (x <= xa + 2 || x >= xb - 2) && (z <= 8 || z >= 47);
              const isMullion = ((x % 4 === 0) || (z % 5 === 0));
              const m = isSlab ? M_STONE_LIGHT : (isCorner ? M_GOLD_DEEP : (isMullion ? M_DARK_IRON : M_GLASS_SAPPHIRE));
              g.set(x, y, z, m);
            }
          }
        }
      }
      // Central Elevated Voxel Skybridge (`x = 23..32, y = 7..20, z = 18..37`)
      g.fillBox(22, 6, 17, 33, 8, 38, M_GOLD_24K);
      g.fillBox(22, 19, 17, 33, 20, 38, M_STONE_LIGHT);
      for (let y = 9; y <= 18; y++) {
        for (let x = 23; x <= 32; x++) {
          const m = (x % 3 === 0) ? M_GOLD_24K : M_GLASS_CYAN;
          g.set(x, y, 18, m);
          g.set(x, y, 37, m);
        }
      }
      g.fillBox(24, 9, 24, 31, 15, 31, M_GOLD_24K);
    } else {
      const x0 = 4, x1 = 51, z0 = 4, z1 = 51;
      populateSkyscraperInternalCore(g, x0, x1, ny - 1, z0, z1, isVault || isDiamond);

      for (let y = 0; y < ny; y++) {
        const isSlab = (y <= 1 || y >= ny - 2);
        for (let u = x0; u <= x1; u++) {
          const nearCorner = (u - x0 <= 4) || (x1 - u <= 4);
          let faceMat = M_GLASS_SAPPHIRE;

          if (isSlab) {
            faceMat = isVault ? M_GOLD_24K : (isShield ? M_DARK_IRON : (isSteppedGlass ? M_STONE_DARK : M_STONE_LIGHT));
          } else if (nearCorner) {
            faceMat = isVault ? M_GOLD_DEEP : (isShield ? M_DARK_IRON : (isFluted ? M_STONE_LIGHT : M_DARK_IRON));
          } else if (isVault) {
            // Heavy armored bank-vault bars exposing gleaming 24K Gold Bullion Stacks inside!
            const bar = (u % 5 <= 1);
            faceMat = bar ? M_DARK_IRON : ((y % 4 === 0) ? M_GOLD_DEEP : M_GOLD_24K);
          } else if (isShield) {
            // Industrial Mecha Shield Emitter Core with glowing cyan plasma coils!
            const rib = (u % 6 <= 1);
            faceMat = rib ? M_STONE_DARK : ((y >= 7 && y <= 18) ? M_GLASS_CYAN : M_EMERALD);
          } else if (isSteppedGlass) {
            // Contemporary stepped curtain-wall office tower: crisp dark-steel spandrels + vertical mullions + sunlit warm/sapphire glass
            const mullion = (u % 5 === 0);
            const spandrel = (y === 12 || y === 13);
            faceMat = spandrel ? M_STONE_DARK : (mullion ? M_DARK_IRON : (((u >> 3) + (y >> 3)) % 4 === 0 ? M_GLASS_GOLD : M_GLASS_SAPPHIRE));
          } else if (isDiamond) {
            // Diagonal structural exo-diagrid (`X-bracing`) over sapphire & golden curtain-wall glass!
            const diagA = ((u + y * 2) % 14);
            const diagB = (((56 - u) + y * 2) % 14);
            if (diagA <= 1 || diagB <= 1) {
              faceMat = M_GOLD_24K;
            } else {
              faceMat = ((u >> 3) + (y >> 3)) % 3 === 0 ? M_GLASS_GOLD : M_GLASS_SAPPHIRE;
            }
          } else {
            // Art-Deco fluted limestone piers & warm golden casement windows
            const pier = (u % 6 <= 1);
            faceMat = pier ? M_STONE_LIGHT : ((y === 12) ? M_DARK_IRON : M_GLASS_GOLD);
          }

          g.set(u, y, z0, faceMat);
          g.set(u, y, z1, faceMat);
          g.set(x0, y, u, faceMat);
          g.set(x1, y, u, faceMat);

          // Projecting vertical Art-Deco / SteppedGlass / Vault buttress fins!
          if ((isFluted || isSteppedGlass || isVault || isShield) && !nearCorner && (u % 10 === 5) && y >= 1 && y <= ny - 2) {
            const finMat = isVault ? M_GOLD_24K : (isShield ? M_GLASS_CYAN : (isSteppedGlass ? M_DARK_IRON : M_STONE_LIGHT));
            g.set(u, y, z0 - 1, finMat);
            g.set(u, y, z1 + 1, finMat);
            g.set(x0 - 1, y, u, finMat);
            g.set(x1 + 1, y, u, finMat);
          }
        }
      }

      // Carve sleek 45° chamfered corners on SteppedGlass & ArtDecoFluted shafts to break the box silhouette!
      if (isSteppedGlass || isFluted) {
        const ch = 4;
        for (let y = 0; y < ny; y++) {
          for (let dx = 0; dx < ch; dx++) {
            for (let dz = 0; dz < ch - dx; dz++) {
              const onDiag = (dx + dz === ch - 1);
              const cMat = onDiag ? (isFluted ? M_STONE_LIGHT : M_DARK_IRON) : M_AIR;
              g.set(x0 + dx, y, z0 + dz, cMat);
              g.set(x1 - dx, y, z0 + dz, cMat);
              g.set(x0 + dx, y, z1 - dz, cMat);
              g.set(x1 - dx, y, z1 - dz, cMat);
            }
          }
        }
      }

      if (isVault) {
        // Thick stacked 24K Gold Bullion Ring right behind the vault bars!
        g.fillBox(x0 + 2, 3, z0 + 2, x1 - 2, ny - 4, z0 + 4, M_GOLD_24K);
        g.fillBox(x0 + 2, 3, z1 - 4, x1 - 2, ny - 4, z1 - 2, M_GOLD_24K);
        g.fillBox(x0 + 2, 3, z0 + 4, x0 + 4, ny - 4, z1 - 4, M_GOLD_24K);
        g.fillBox(x1 - 4, 3, z0 + 4, x1 - 2, ny - 4, z1 - 4, M_GOLD_24K);
      }
    }

    const geo = bakeDenseVoxelGridToGeometry(nx, ny, nz, g.cells, MEGA_PALETTE_RGB, {
      voxOffX: -nx * 0.5, voxOffY: 0, voxOffZ: -nz * 0.5,
    });
    const tpl = { assetName, nx, ny, nz, cellM, cells: g.cells, geo, subParts: null };
    _moduleTemplateCache.set(assetName, tpl);
    return tpl;
  }

  // ==================== 3. SKYSCRAPER CROWNS (`cellM = 0.10m`) WITH ANIMATED VOXEL SUB-PIVOTS ====================
  if (/^Mod_Mega_Crown_/.test(assetName)) {
    const cellM = 0.10;
    const nx = 56, ny = 52, nz = 56;
    const g = createVoxelGridBuilder(nx, ny, nz);
    const subParts = [];

    // Stepped Art-Deco crown pedestal (`y = 0..11`)
    g.fillBox(4, 0, 4, 51, 3, 51, M_STONE_DARK);
    g.fillBox(7, 4, 7, 48, 8, 48, M_STONE_LIGHT);
    g.fillBox(6, 9, 6, 49, 10, 49, M_GOLD_24K);

    if (/GothicClock/.test(assetName)) {
      // 4-Faced Golden Gothic Clock Tower + Emerald Pyramid Spire!
      g.fillBox(13, 11, 13, 42, 32, 42, M_STONE_LIGHT);
      for (const [cx, cz] of [[13, 13], [41, 13], [13, 41], [41, 41]]) {
        g.fillBox(cx - 1, 11, cz - 1, cx + 1, 36, cz + 1, M_GOLD_24K);
      }
      // Circular white & gold voxel clock dials on all 4 faces
      for (let dy = -6; dy <= 6; dy++) {
        for (let du = -6; du <= 6; du++) {
          const r2 = dxSq(du, dy);
          if (r2 <= 38) {
            const cm = r2 >= 26 ? M_GOLD_24K : M_WHITE_GLOW;
            g.set(27 + du, 22 + dy, 43, cm);
            g.set(27 + du, 22 + dy, 12, cm);
            g.set(43, 22 + dy, 27 + du, cm);
            g.set(12, 22 + dy, 27 + du, cm);
          }
        }
      }
      // Stepped emerald voxel spire (`y = 33..50`)
      for (let y = 33; y <= 50; y++) {
        const half = Math.max(1, Math.round((51 - y) * 0.72));
        g.fillBox(27 - half, y, 27 - half, 28 + half, y, 28 + half, y >= 47 ? M_GOLD_24K : M_EMERALD);
      }

      // Animated voxel clock hands on South face
      const minG = createVoxelGridBuilder(3, 8, 2);
      minG.fillBox(1, 0, 0, 1, 7, 1, M_DARK_IRON);
      subParts.push({
        name: 'ClockHand_Minute',
        geo: bakeDenseVoxelGridToGeometry(3, 8, 2, minG.cells, MEGA_PALETTE_RGB, { voxOffX: -1.5, voxOffY: -1, voxOffZ: 0 }),
        pos: [0, 2.2, 1.65],
      });
      const hrG = createVoxelGridBuilder(3, 6, 2);
      hrG.fillBox(1, 0, 0, 1, 5, 1, M_CRIMSON);
      subParts.push({
        name: 'ClockHand_Hour',
        geo: bakeDenseVoxelGridToGeometry(3, 6, 2, hrG.cells, MEGA_PALETTE_RGB, { voxOffX: -1.5, voxOffY: -1, voxOffZ: 0 }),
        pos: [0, 2.2, 1.68],
      });
    } else if (/TwinHornHelipad/.test(assetName)) {
      // Twin Curved Golden Voxel Horns + Octagonal Rooftop Helipad with Voxel 'H'!
      g.fillCylY(27.5, 27.5, 11, 15, 20, M_STONE_DARK, false);
      g.fillCylY(27.5, 27.5, 16, 16, 20, M_GOLD_24K, true);
      // Voxel 'H' landing stencil
      g.fillBox(22, 16, 21, 24, 16, 34, M_WHITE_GLOW);
      g.fillBox(31, 16, 21, 33, 16, 34, M_WHITE_GLOW);
      g.fillBox(24, 16, 27, 31, 16, 29, M_WHITE_GLOW);
      // Twin soaring golden-sapphire horns on West & East flanks
      for (let y = 11; y <= 46; y++) {
        const t = (y - 11) / 35;
        const inward = Math.round(Math.pow(t, 1.6) * 10);
        const w = Math.max(1, Math.round((1 - t) * 5));
        g.fillBox(7 + inward, y, 25 - w, 8 + inward + w, y, 29 + w, y > 40 ? M_GOLD_24K : M_GLASS_CYAN);
        g.fillBox(47 - inward - w, y, 25 - w, 48 - inward, y, 29 + w, y > 40 ? M_GOLD_24K : M_GLASS_CYAN);
      }
      // Rooftop HVAC cooling tower units tucked beside the helipad
      g.fillBox(10, 11, 10, 17, 16, 17, M_CONCRETE);
      g.fillBox(11, 17, 11, 16, 17, 16, M_DARK_IRON);
      g.fillBox(38, 11, 38, 45, 16, 45, M_CONCRETE);
      g.fillBox(39, 17, 39, 44, 17, 44, M_DARK_IRON);
    } else if (/ArtDecoTwinSpire/.test(assetName)) {
      // Art-Deco Tiered Limestone Crown + Glowing Vertical Fin Slits + Twin Soaring Spires!
      g.fillBox(10, 11, 10, 45, 22, 45, M_STONE_LIGHT);
      for (let u = 13; u <= 42; u += 4) {
        g.fillBox(u, 13, 9, u + 1, 21, 9, M_GLASS_GOLD);
        g.fillBox(u, 13, 46, u + 1, 21, 46, M_GLASS_GOLD);
        g.fillBox(9, 13, u, 9, 21, u + 1, M_GLASS_GOLD);
        g.fillBox(46, 13, u, 46, 21, u + 1, M_GLASS_GOLD);
      }
      g.fillBox(14, 23, 14, 41, 32, 41, M_STONE_LIGHT);
      g.fillBox(13, 23, 13, 42, 24, 42, M_GOLD_24K);
      g.fillBox(18, 33, 18, 37, 38, 37, M_GOLD_DEEP);
      // Twin soaring Art-Deco tapered limestone-and-gold spires (`x = 20` & `x = 35`)
      for (const sx of [20, 35]) {
        for (let y = 33; y <= 51; y++) {
          const r = y < 40 ? 2 : (y < 46 ? 1 : 0);
          g.fillBox(sx - r, y, 27 - r, sx + r, y, 28 + r, y >= 46 || (y % 4 === 0) ? M_GOLD_24K : M_STONE_LIGHT);
        }
      }
    } else if (/MechaRailgun/.test(assetName)) {
      // Armored Bunker Turret Base + Sweeping Twin-Barrel Voxel Electromagnetic Railgun (`Turret_Yaw_Pivot`)!
      g.fillCylY(27.5, 27.5, 11, 20, 17, M_STONE_DARK, false);
      g.fillCylY(27.5, 27.5, 19, 21, 18, M_STEEL_BEAM, true);

      const turG = createVoxelGridBuilder(32, 16, 44);
      turG.fillBox(6, 0, 10, 25, 10, 32, M_DARK_IRON);
      turG.fillBox(8, 11, 12, 23, 13, 28, M_STEEL_BEAM);
      // Twin railgun barrels with glowing cyan plasma accelerator coils!
      for (const bx of [10, 20]) {
        turG.fillBox(bx, 4, 24, bx + 2, 7, 43, M_STONE_DARK);
        for (let z = 27; z <= 41; z += 4) {
          turG.fillBox(bx - 1, 3, z, bx + 3, 8, z + 1, M_GLASS_CYAN);
        }
      }
      subParts.push({
        name: 'Turret_Yaw_Pivot',
        geo: bakeDenseVoxelGridToGeometry(32, 16, 44, turG.cells, MEGA_PALETTE_RGB, { voxOffX: -16, voxOffY: 0, voxOffZ: -20 }),
        pos: [0, 2.1, 0],
      });
    } else {
      // `Mod_Mega_Crown_HoloAstrolabe` — Imperial Spire Pinnacle + Spinning 3D Voxel Golden Astrolabe Ring!
      g.fillCylY(27.5, 27.5, 11, 18, 15, M_GLASS_SAPPHIRE, false);
      for (let y = 19; y <= 50; y++) {
        const r = Math.max(1.2, (52 - y) * 0.22);
        g.fillCylY(27.5, 27.5, y, y, r, (y % 5 === 0 || y >= 45) ? M_GOLD_24K : M_GLASS_CYAN, false);
      }

      // Rotating 3D Voxel Celestial Astrolabe Ring (`Astrolabe_Ring_Pivot`)
      const ringG = createVoxelGridBuilder(38, 38, 10);
      for (let y = 0; y < 38; y++) {
        for (let x = 0; x < 38; x++) {
          const d = Math.hypot(x - 18.5, y - 18.5);
          if (d >= 14.2 && d <= 17.6) {
            ringG.fillBox(x, y, 3, x, y, 6, M_GOLD_24K);
          } else if (d <= 4.5) {
            ringG.fillBox(x, y, 2, x, y, 7, M_GLASS_CYAN);
          }
        }
      }
      // Cross spokes
      ringG.fillBox(18, 3, 4, 19, 34, 5, M_GOLD_24K);
      ringG.fillBox(3, 18, 4, 34, 19, 5, M_GOLD_24K);
      subParts.push({
        name: 'Astrolabe_Ring_Pivot',
        geo: bakeDenseVoxelGridToGeometry(38, 38, 10, ringG.cells, MEGA_PALETTE_RGB, { voxOffX: -19, voxOffY: -19, voxOffZ: -5 }),
        pos: [0, 3.1, 0],
      });
    }

    const geo = bakeDenseVoxelGridToGeometry(nx, ny, nz, g.cells, MEGA_PALETTE_RGB, {
      voxOffX: -nx * 0.5, voxOffY: 0, voxOffZ: -nz * 0.5,
    });
    const tpl = { assetName, nx, ny, nz, cellM, cells: g.cells, geo, subParts };
    _moduleTemplateCache.set(assetName, tpl);
    return tpl;
  }

  // ==================== 4. ELEVATED CIRCULAR VOXEL SKYWALK RING (`Infra_SkywalkRing`) ====================
  if (assetName === 'Infra_SkywalkRing') {
    const cellM = 0.16;
    const nx = 148, ny = 28, nz = 148;
    const g = createVoxelGridBuilder(nx, ny, nz);
    const cx = 73.5, cz = 73.5;

    for (let z = 0; z < nz; z++) {
      for (let x = 0; x < nx; x++) {
        const dx = x - cx, dz = z - cz;
        const r = Math.hypot(dx, dz);
        if (r >= 56.0 && r <= 67.0) {
          // Elevated skywalk deck (`y = 20..21`) + golden & cyan glass balustrades (`y = 22..25`)
          g.set(x, 20, z, M_STONE_DARK);
          g.set(x, 21, z, (Math.abs(r - 61.5) <= 1.2) ? M_GOLD_24K : M_STONE_LIGHT);
          if (r <= 57.3 || r >= 65.7) {
            g.set(x, 22, z, M_GOLD_24K);
            g.set(x, 23, z, M_GLASS_CYAN);
            g.set(x, 24, z, M_GOLD_24K);
          }
        }
      }
    }
    // 8 Voxel Support Columns between the 8 radial avenues!
    for (let k = 0; k < 8; k++) {
      const ang = ((k + 0.5) / 8) * Math.PI * 2;
      const px = Math.round(cx + Math.cos(ang) * 61.5);
      const pz = Math.round(cz + Math.sin(ang) * 61.5);
      g.fillBox(px - 2, 0, pz - 2, px + 2, 3, pz + 2, M_GOLD_DEEP);
      g.fillBox(px - 1, 4, pz - 1, px + 1, 19, pz + 1, M_STONE_LIGHT);
    }

    const geo = bakeDenseVoxelGridToGeometry(nx, ny, nz, g.cells, MEGA_PALETTE_RGB, {
      voxOffX: -nx * 0.5, voxOffY: 0, voxOffZ: -nz * 0.5,
    });
    const tpl = { assetName, nx, ny, nz, cellM, cells: g.cells, geo, subParts: null };
    _moduleTemplateCache.set(assetName, tpl);
    return tpl;
  }

  // ==================== 5. 3D VOXEL COLLAPSED RUBBLE MOUNDS & CRACK SLICES ====================
  const cellM = 0.09;
  const nx = 64, ny = 18, nz = 64;
  const g = createVoxelGridBuilder(nx, ny, nz);

  if (assetName === 'Mod_Rubble_TiltedCrackSlice') {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const rx = Math.round(32 + Math.cos(a) * 26);
      const rz = Math.round(32 + Math.sin(a) * 26);
      g.fillBox(rx - 2, 0, rz - 2, rx + 2, 3 + (i % 4), rz + 2, i % 3 === 0 ? M_STEEL_BEAM : M_CONCRETE);
    }
  } else {
    // Rich 3D Voxel Collapsed Rubble Crater Mound with jutting orange rebar, pancaked concrete slabs & glittering gold!
    for (let z = 6; z < 58; z++) {
      for (let x = 6; x < 58; x++) {
        const d = Math.hypot(x - 32, z - 32) / 26;
        if (d > 1.05) continue;
        const hHash = (((x * 73 + z * 37) ^ (x * z)) & 15) / 15;
        const h = Math.max(1, Math.round((1.05 - d) * 8 + hHash * 3));
        for (let y = 0; y < h; y++) {
          const mat = (y === h - 1 && hHash > 0.86)
            ? M_GOLD_24K
            : ((y === h - 1 && hHash < 0.25) ? M_STONE_LIGHT : M_CONCRETE);
          g.set(x, y, z, mat);
        }
      }
    }
    // Protruding bent voxel steel rebar & tilted floor slab shards
    for (let k = 0; k < 14; k++) {
      const a = k * 2.399;
      const r = 6 + (k % 4) * 4.5;
      const rx = Math.round(32 + Math.cos(a) * r);
      const rz = Math.round(32 + Math.sin(a) * r);
      g.fillBox(rx, 2, rz, rx, 7 + (k % 6), rz, M_STEEL_BEAM);
      if (k % 3 === 0) {
        g.fillBox(rx - 3, 3, rz - 1, rx + 3, 4, rz + 2, M_STONE_DARK);
      }
    }
  }

  const geo = bakeDenseVoxelGridToGeometry(nx, ny, nz, g.cells, MEGA_PALETTE_RGB, {
    voxOffX: -nx * 0.5, voxOffY: 0, voxOffZ: -nz * 0.5,
  });
  const tpl = { assetName, nx, ny, nz, cellM, cells: g.cells, geo, subParts: null };
  _moduleTemplateCache.set(assetName, tpl);
  return tpl;
}

function dxSq(a, b) {
  return a * a + b * b;
}

/**
 * Mounts a 100% 3D Voxel Skyscraper Module (Podium, Shaft, Belt, Crown, Skywalk, or Rubble) into `parent`!
 * Drop-in replacement for `mountShanghaiGlbAsset` with live voxel-carving capability attached to `holder.userData`.
 */
export function mountVoxelSkyscraperModule(parent, assetName, {
  x = 0,
  y = 0,
  z = 0,
  rotationY = 0,
  scale = 1.0,
  scaleVec = null,
  castShadow = true,
  receiveShadow = true,
  onHydrated = null,
} = {}) {
  const tpl = buildSkyscraperModuleTemplate(assetName);
  const mat = getSkyscraperVoxelMaterial();

  const holder = new THREE.Group();
  holder.name = `VoxelMega_${assetName}`;
  holder.position.set(x, y, z);
  if (rotationY) holder.rotation.y = rotationY;
  if (scaleVec) {
    holder.scale.set(scaleVec[0], scaleVec[1], scaleVec[2]);
  } else if (scale !== 1.0) {
    holder.scale.setScalar(scale);
  }

  const bodyMesh = new THREE.Mesh(tpl.geo, mat);
  bodyMesh.scale.setScalar(tpl.cellM);
  bodyMesh.castShadow = castShadow;
  bodyMesh.receiveShadow = receiveShadow;
  holder.add(bodyMesh);

  if (tpl.subParts) {
    for (const sp of tpl.subParts) {
      const subPivot = new THREE.Group();
      subPivot.name = sp.name;
      subPivot.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      const subMesh = new THREE.Mesh(sp.geo, mat);
      subMesh.scale.setScalar(tpl.cellM);
      subMesh.castShadow = castShadow;
      subPivot.add(subMesh);
      holder.add(subPivot);
    }
  }

  holder.userData.voxelTemplate = tpl;
  holder.userData.voxelBodyMesh = bodyMesh;
  holder.userData.liveVoxelCells = null;

  if (parent) parent.add(holder);
  if (onHydrated) onHydrated(holder);
  return holder;
}

/**
 * Builds the 100% Voxel Cloud-Piercing Stratosphere Mega-Shaft (`y = 50m .. 186m`) for the 10,000-Floor Spire!
 */
export function buildVoxelStratosphereSpireExtension3D(baseStartYM) {
  const extGroup = new THREE.Group();
  extGroup.name = 'Spire10000_VoxelStratosphereExtension';
  extGroup.position.set(0, baseStartYM, 0);
  extGroup.userData.dynamicNode = true;

  const cellM = 0.50; // Stepped 50cm macro-blocks with GPU subDiv=2 -> 25cm crisp architectural voxel bevels climbing 136m into the sky!
  const nx = 22, ny = 272, nz = 22;
  const g = createVoxelGridBuilder(nx, ny, nz);
  const cx = 10.5, cz = 10.5;

  for (let y = 0; y < ny; y++) {
    const u = y / ny;
    const halfSpan = Math.max(3, Math.round(9.5 - u * 5.2));
    const isGoldVaultBand = (y % 18 <= 2);
    const isBeaconBand = (y % 36 === 9);

    for (let z = 0; z < nz; z++) {
      for (let x = 0; x < nx; x++) {
        const dx = Math.abs(x - cx);
        const dz = Math.abs(z - cz);
        const maxD = Math.max(dx, dz);
        const manhattan = dx + dz;
        // Chamfered octagonal voxel skyscraper silhouette
        if (maxD <= halfSpan && manhattan <= halfSpan * 1.58) {
          const onShell = (maxD >= halfSpan - 1.1) || (manhattan >= halfSpan * 1.58 - 1.3);
          if (!onShell) continue;
          const isCornerRib = (Math.abs(dx - dz) <= 1.1) || (dx <= 1.1) || (dz <= 1.1);
          const mat = isBeaconBand
            ? M_WHITE_GLOW
            : (isGoldVaultBand || isCornerRib ? M_GOLD_24K : ((y + x + z) % 7 === 0 ? M_GLASS_CYAN : M_GLASS_SAPPHIRE));
          g.set(x, y, z, mat);
        }
      }
    }
  }

  const geo = bakeDenseVoxelGridToGeometry(nx, ny, nz, g.cells, MEGA_PALETTE_RGB, {
    voxOffX: -nx * 0.5, voxOffY: 0, voxOffZ: -nz * 0.5,
  });
  const mesh = new THREE.Mesh(geo, getSkyscraperVoxelMaterial());
  mesh.scale.setScalar(cellM);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  extGroup.add(mesh);

  return extGroup;
}

// Pool of active damaged skyscraper floor geometries so live carving never leaks GPU buffers!
const MAX_LIVE_CARVED_SLICES = 18;
const _liveCarvedSliceRing = [];
const _dirtySkyscraperSlices = new Set();
const _tmpLocalHit = new THREE.Vector3();
const _tmpWorldPos = new THREE.Vector3();
const _tmpWorldScale = new THREE.Vector3();

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

/**
 * Real-time Voxel Carving on an Active Skyscraper Podium or Floor Slice (`holder`)!
 * Physically gouges a 3D stepped voxel crater out of the skyscraper facade on EVERY hit
 * before the floor's HP reaches zero and shears off!
 */
export function carveVoxelSkyscraperSlice(holder, {
  hitWorldX,
  hitWorldY,
  hitWorldZ,
  worldHitXM,
  worldHitYM,
  worldHitZM,
  carveRadiusM = 1.35,
  voxelFracture = null,
  pushDirX = 0,
  pushDirY = 0,
} = {}) {
  const tpl = holder?.userData?.voxelTemplate;
  const bodyMesh = holder?.userData?.voxelBodyMesh;
  if (!tpl || !bodyMesh) return { carved: 0, goldHit: 0 };

  if (!holder.userData.liveVoxelCells) {
    holder.userData.liveVoxelCells = new Uint8Array(tpl.cells);
    // Track in ring buffer so old carved geometries are cleanly disposed when evicted or collapsed!
    if (_liveCarvedSliceRing.length >= MAX_LIVE_CARVED_SLICES) {
      const evicted = _liveCarvedSliceRing.shift();
      if (evicted && evicted !== holder && evicted.userData?.customSliceGeo) {
        if (evicted.userData.voxelBodyMesh) {
          evicted.userData.voxelBodyMesh.geometry = evicted.userData.voxelTemplate.geo;
        }
        evicted.userData.customSliceGeo.dispose();
        evicted.userData.customSliceGeo = null;
        evicted.userData.liveVoxelCells = null;
      }
    }
    _liveCarvedSliceRing.push(holder);
  }

  const cells = holder.userData.liveVoxelCells;
  const { nx, ny, nz, cellM } = tpl;
  const strideY = nx * nz;

  // Transform world hit position directly into `holder` local meter space, then voxel indices `(ix, iy, iz)`!
  holder.updateWorldMatrix(true, false);
  holder.getWorldPosition(_tmpWorldPos);
  holder.getWorldScale(_tmpWorldScale);
  const worldScale = Math.max(0.25, Math.abs(_tmpWorldScale.x) || 1.0);

  const wx = Number.isFinite(hitWorldX) ? hitWorldX : (Number.isFinite(worldHitXM) ? worldHitXM : _tmpWorldPos.x);
  const wz = Number.isFinite(hitWorldZ) ? hitWorldZ : (Number.isFinite(worldHitZM) ? worldHitZM : _tmpWorldPos.z);
  const wy = Number.isFinite(hitWorldY)
    ? hitWorldY
    : (Number.isFinite(worldHitYM) ? worldHitYM : (_tmpWorldPos.y + (ny * 0.46) * cellM * worldScale));

  _tmpLocalHit.set(wx, wy, wz);
  holder.worldToLocal(_tmpLocalHit);
  const locXM = _tmpLocalHit.x;
  const locYM = clamp(_tmpLocalHit.y, 0.30, (ny - 3) * cellM);
  const locZM = _tmpLocalHit.z;

  // Snap radially onto the outer facade shell so edge hits always bite deeply into the curtain wall!
  const halfSpanM = (nx * 0.43) * cellM;
  const maxAbs = Math.max(Math.abs(locXM), Math.abs(locZM), 0.01);
  const snapScale = maxAbs > halfSpanM ? (halfSpanM / maxAbs) : 1.0;
  const cIx = clamp(Math.round((locXM * snapScale) / cellM + nx * 0.5), 2, nx - 3);
  const cIy = clamp(Math.round(locYM / cellM), 2, ny - 3);
  const cIz = clamp(Math.round((locZM * snapScale) / cellM + nz * 0.5), 2, nz - 3);

  const rVox = Math.max(4, Math.round(carveRadiusM / (cellM * worldScale)));
  const xA = Math.max(0, cIx - rVox), xB = Math.min(nx - 1, cIx + rVox);
  const yA = Math.max(1, cIy - rVox), yB = Math.min(ny - 2, cIy + rVox);
  const zA = Math.max(0, cIz - rVox), zB = Math.min(nz - 1, cIz + rVox);

  const pLen = Math.hypot(pushDirX, pushDirY);
  const pnx = pLen > 0.01 ? (pushDirX / pLen) : 0;
  const pnz = pLen > 0.01 ? (pushDirY / pLen) : 0;

  let carved = 0;
  let goldHit = 0;
  let emitted = 0;
  for (let y = yA; y <= yB; y++) {
    const dy = (y - cIy) * 1.05;
    const yOff = y * strideY;
    for (let z = zA; z <= zB; z++) {
      const dz = z - cIz;
      const zOff = yOff + z * nx;
      for (let x = xA; x <= xB; x++) {
        const idx = zOff + x;
        const m = cells[idx];
        if (m === M_AIR) continue;
        const dx = x - cIx;
        const distVox = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const resist = MAT_RESIST[m] || 1.0;
        const jitter = 0.80 + (((x * 37 + y * 17 + z * 53) & 15) / 36);
        if (distVox <= (rVox / resist) * jitter) {
          cells[idx] = M_AIR;
          carved += 1;
          if (m === M_GOLD_24K || m === M_GOLD_DEEP) goldHit += 1;
          if (voxelFracture && emitted < 26 && ((carved & 3) === 1 || m === M_GOLD_24K)) {
            emitted += 1;
            const cBase = m * 3;
            _tmpColor.setRGB(
              MEGA_PALETTE_RGB[cBase] || 0.5,
              MEGA_PALETTE_RGB[cBase + 1] || 0.5,
              MEGA_PALETTE_RGB[cBase + 2] || 0.5
            );
            voxelFracture.spawnDynamicVoxelBrick({
              xM: wx + (Math.random() - 0.5) * 0.9,
              yM: Math.max(0.5, wy + (Math.random() - 0.5) * 0.8),
              zM: wz + (Math.random() - 0.5) * 0.9,
              floorYM: 0.10,
              vxM: pnx * 3.2 + (Math.random() - 0.5) * 6.5,
              vyM: 2.2 + Math.random() * 4.5,
              vzM: pnz * 3.2 + (Math.random() - 0.5) * 6.5,
              sizeM: 0.062,
              color: _tmpColor,
              isGlass: m === M_GLASS_SAPPHIRE || m === M_GLASS_CYAN || m === M_GLASS_GOLD,
              isGold: m === M_GOLD_24K,
            });
          }
        } else if (distVox <= rVox * 1.12 && (m === M_STONE_LIGHT || m === M_CONCRETE)) {
          cells[idx] = M_SCORCH;
        }
      }
    }
  }

  if (carved > 0) {
    holder.userData.sliceDirty = true;
    _dirtySkyscraperSlices.add(holder);
  }

  return { carved, goldHit };
}

/**
 * Flushes hit-coalesced dirty skyscraper slices at a strict per-frame budget so rapid multi-hit
 * destruction never stalls the main thread with synchronous dense-grid remeshing.
 */
export function flushDirtySkyscraperSlices(maxPerFrame = 1) {
  if (_dirtySkyscraperSlices.size === 0) return 0;
  let flushed = 0;
  for (const holder of _dirtySkyscraperSlices) {
    if (flushed >= maxPerFrame) break;
    _dirtySkyscraperSlices.delete(holder);
    if (!holder?.userData?.sliceDirty) continue;
    holder.userData.sliceDirty = false;
    const tpl = holder.userData.voxelTemplate;
    const bodyMesh = holder.userData.voxelBodyMesh;
    const cells = holder.userData.liveVoxelCells;
    if (!tpl || !bodyMesh || !cells || !holder.parent) continue;
    const { nx, ny, nz } = tpl;
    const oldCustom = holder.userData.customSliceGeo;
    const nextGeo = bakeDenseVoxelGridToGeometry(nx, ny, nz, cells, MEGA_PALETTE_RGB, {
      voxOffX: -nx * 0.5,
      voxOffY: 0,
      voxOffZ: -nz * 0.5,
      sharedGeo: false,
    });
    bodyMesh.geometry = nextGeo;
    holder.userData.customSliceGeo = nextGeo;
    if (oldCustom) oldCustom.dispose();
    flushed += 1;
  }
  return flushed;
}

// ==================== 6. 100% VOXEL DEMOLITION ARMADA, GOLD LOOT & DEBRIS GEOMETRY BAKER ====================

export function getVoxelArmadaGeometry(kind) {
  if (_armadaGeoCache.has(kind)) return _armadaGeoCache.get(kind);

  let geo = null;

  if (kind === 'Armada_GoldBullion') {
    // Ultra-lightweight 12-triangle opaque 3D beveled trapezoidal 999.9 gold ingot (~43cm x 16cm x 25cm)
    // Cuts per-ingot triangle count by ~18x while preserving crisp 3D silhouette & golden-hour specular glint!
    const bx = 0.215, bz = 0.125, by = -0.075;
    const tx = 0.165, tz = 0.085, ty = 0.085;
    const pos = [];
    const nrm = [];
    const col = [];
    const pushQuad = (a, b, c, d, r, g, bl) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const inv = 1 / (Math.hypot(nx, ny, nz) || 1);
      nx *= inv; ny *= inv; nz *= inv;
      const pts = [a, b, c, a, c, d];
      for (let i = 0; i < 6; i++) {
        pos.push(pts[i][0], pts[i][1], pts[i][2]);
        nrm.push(nx, ny, nz);
        col.push(r, g, bl);
      }
    };
    const b0 = [-bx, by, bz], b1 = [bx, by, bz], b2 = [bx, by, -bz], b3 = [-bx, by, -bz];
    const t0 = [-tx, ty, tz], t1 = [tx, ty, tz], t2 = [tx, ty, -tz], t3 = [-tx, ty, -tz];
    pushQuad(t0, t1, t2, t3, 0.96, 0.86, 0.49);
    pushQuad(b0, b1, t1, t0, 0.86, 0.66, 0.20);
    pushQuad(b2, b3, t3, t2, 0.78, 0.58, 0.17);
    pushQuad(b1, b2, t2, t1, 0.82, 0.62, 0.18);
    pushQuad(b3, b0, t0, t3, 0.74, 0.54, 0.16);
    pushQuad(b3, b2, b1, b0, 0.55, 0.36, 0.14);
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  } else if (kind === 'Armada_MegaGoldCrate') {
    // Armored Black-Iron & 24K Gold Voxel Vault Chest (`14 x 11 x 12` at `0.046m`)
    const g = createVoxelGridBuilder(14, 11, 12);
    g.fillBox(0, 0, 0, 13, 9, 11, M_DARK_IRON);
    g.fillBox(1, 1, 1, 12, 10, 10, M_GOLD_24K);
    // Reinforced corner iron straps & lock clasp
    for (const x of [0, 1, 12, 13]) {
      g.fillBox(x, 0, 0, x, 10, 11, M_DARK_IRON);
    }
    g.fillBox(5, 4, 0, 8, 7, 11, M_GLASS_GOLD);
    geo = bakeDenseVoxelGridToGeometry(14, 11, 12, g.cells, MEGA_PALETTE_RGB, { voxOffX: -7, voxOffY: -5, voxOffZ: -6 });
    geo.scale(0.046, 0.046, 0.046);
  } else if (kind === 'Armada_Chunk_WallSlab') {
    // Jagged Voxel Concrete Masonry Chunk with protruding bent Orange Steel Rebar!
    const g = createVoxelGridBuilder(14, 5, 11);
    g.fillBox(2, 1, 1, 10, 3, 9, M_CONCRETE);
    g.fillBox(3, 2, 2, 9, 4, 8, M_STONE_LIGHT);
    // Protruding 3D voxel steel rebar rods
    g.fillBox(0, 2, 3, 13, 2, 3, M_STEEL_BEAM);
    g.fillBox(1, 2, 7, 12, 2, 7, M_STEEL_BEAM);
    geo = bakeDenseVoxelGridToGeometry(14, 5, 11, g.cells, MEGA_PALETTE_RGB, { voxOffX: -7, voxOffY: -2, voxOffZ: -5.5 });
    geo.scale(0.052, 0.052, 0.052);
  } else if (kind === 'Armada_Chunk_SteelGirder') {
    // True I-Beam Cross-Section Voxel Structural Girder (`16 x 5 x 5`)
    const g = createVoxelGridBuilder(16, 5, 5);
    g.fillBox(0, 0, 0, 15, 0, 4, M_STEEL_BEAM);
    g.fillBox(0, 4, 0, 15, 4, 4, M_STEEL_BEAM);
    g.fillBox(0, 1, 2, 15, 3, 2, M_GOLD_DEEP);
    geo = bakeDenseVoxelGridToGeometry(16, 5, 5, g.cells, MEGA_PALETTE_RGB, { voxOffX: -8, voxOffY: -2.5, voxOffZ: -2.5 });
    geo.scale(0.055, 0.055, 0.055);
  } else if (kind === 'Armada_Chunk_GlassPane') {
    // Stepped Voxel Curtain-Wall Sapphire Glass Shard (`9 x 2 x 8`)
    const g = createVoxelGridBuilder(9, 2, 8);
    for (let z = 0; z < 8; z++) {
      for (let x = 0; x < 9 - z; x++) {
        g.set(x, 0, z, (x + z) % 3 === 0 ? M_GLASS_CYAN : M_GLASS_SAPPHIRE);
      }
    }
    geo = bakeDenseVoxelGridToGeometry(9, 2, 8, g.cells, MEGA_PALETTE_RGB, { voxOffX: -4, voxOffY: -1, voxOffZ: -4 });
    geo.scale(0.052, 0.045, 0.052);
  } else if (kind === 'Drone_Body') {
    // Heavy Quadcopter Voxel Chassis + Twin Under-Belly Plasma Cutters (`22 x 8 x 22` at `0.05m` = `1.1m x 0.4m x 1.1m`)
    const g = createVoxelGridBuilder(22, 8, 22);
    g.fillBox(7, 3, 6, 14, 6, 15, M_DARK_IRON);
    g.fillBox(8, 5, 7, 13, 7, 14, M_GOLD_24K);
    g.fillBox(9, 4, 15, 12, 5, 17, M_GLASS_CYAN); // Front sensor visor
    // 4 Diagonal Quadcopter Motor Arms
    for (let i = 0; i < 6; i++) {
      g.fillBox(3 + i, 5, 3 + i, 4 + i, 5, 4 + i, M_STEEL_BEAM);
      g.fillBox(17 - i, 5, 3 + i, 18 - i, 5, 4 + i, M_STEEL_BEAM);
      g.fillBox(3 + i, 5, 17 - i, 4 + i, 5, 18 - i, M_STEEL_BEAM);
      g.fillBox(17 - i, 5, 17 - i, 18 - i, 5, 18 - i, M_STEEL_BEAM);
    }
    for (const [mx, mz] of [[3, 3], [18, 3], [3, 18], [18, 18]]) {
      g.fillBox(mx - 1, 4, mz - 1, mx + 1, 6, mz + 1, M_DARK_IRON);
    }
    // Under-slung plasma laser turret
    g.fillBox(9, 0, 9, 12, 2, 16, M_GOLD_DEEP);
    geo = bakeDenseVoxelGridToGeometry(22, 8, 22, g.cells, MEGA_PALETTE_RGB, { voxOffX: -11, voxOffY: -3, voxOffZ: -11 });
    geo.scale(0.05, 0.05, 0.05);
  } else if (kind === 'Drone_Rotor') {
    const g = createVoxelGridBuilder(11, 1, 11);
    g.fillBox(0, 0, 5, 10, 0, 5, M_WHITE_GLOW);
    g.fillBox(5, 0, 0, 5, 0, 10, M_GOLD_24K);
    geo = bakeDenseVoxelGridToGeometry(11, 1, 11, g.cells, MEGA_PALETTE_RGB, { voxOffX: -5.5, voxOffY: 0, voxOffZ: -5.5 });
    geo.scale(0.05, 0.05, 0.05);
  } else if (kind === 'Excavator_Chassis') {
    // Tracked Golden Hydraulic Excavator Base + Cab (`24 x 20 x 30` at `0.065m` = `1.56m x 1.30m x 1.95m`)
    const g = createVoxelGridBuilder(24, 20, 30);
    // Left & Right heavy caterpillar voxel tracks
    g.fillBox(1, 0, 3, 5, 6, 26, M_DARK_IRON);
    g.fillBox(18, 0, 3, 22, 6, 26, M_DARK_IRON);
    for (let z = 4; z <= 25; z += 4) {
      g.fillBox(2, 2, z, 4, 4, z + 1, M_STONE_DARK);
      g.fillBox(19, 2, z, 21, 4, z + 1, M_STONE_DARK);
    }
    // Rotating golden upper deck & armored glass operator cab
    g.fillBox(4, 6, 5, 19, 11, 24, M_GOLD_24K);
    g.fillBox(4, 7, 4, 19, 12, 8, M_DARK_IRON); // Rear counterweight
    g.fillBox(5, 12, 11, 13, 19, 22, M_GOLD_DEEP);
    g.fillBox(6, 13, 13, 12, 18, 22, M_GLASS_CYAN);
    geo = bakeDenseVoxelGridToGeometry(24, 20, 30, g.cells, MEGA_PALETTE_RGB, { voxOffX: -12, voxOffY: 0, voxOffZ: -15 });
    geo.scale(0.065, 0.065, 0.065);
  } else if (kind === 'Excavator_Boom') {
    // Articulating Golden Hydraulic Boom Arm (`6 x 16 x 22` at `0.065m`)
    const g = createVoxelGridBuilder(6, 16, 22);
    for (let i = 0; i < 14; i++) {
      const y = Math.min(14, 2 + Math.round(Math.sin((i / 13) * Math.PI) * 9));
      g.fillBox(1, y, i, 4, y + 3, i + 2, M_GOLD_24K);
    }
    g.fillBox(1, 3, 14, 4, 11, 18, M_DARK_IRON);
    geo = bakeDenseVoxelGridToGeometry(6, 16, 22, g.cells, MEGA_PALETTE_RGB, { voxOffX: -3, voxOffY: -2, voxOffZ: 0 });
    geo.scale(0.065, 0.065, 0.065);
  } else if (kind === 'Excavator_Hammer') {
    // Reciprocating Jackhammer Steel Breaker Chisel (`4 x 14 x 6` at `0.065m`)
    const g = createVoxelGridBuilder(4, 14, 6);
    g.fillBox(0, 6, 1, 3, 13, 4, M_STEEL_BEAM);
    g.fillBox(1, 0, 2, 2, 6, 3, M_WHITE_GLOW);
    geo = bakeDenseVoxelGridToGeometry(4, 14, 6, g.cells, MEGA_PALETTE_RGB, { voxOffX: -2, voxOffY: -6, voxOffZ: -3 });
    geo.scale(0.065, 0.065, 0.065);
  } else if (kind === 'Armada_SpikedWreckingBall') {
    // Menacing Black-Iron & Gold Spiked Voxel Wrecking Ball (`17 x 17 x 17` at `0.062m` = `1.05m` diameter)
    const g = createVoxelGridBuilder(17, 17, 17);
    g.fillSphere(8, 8, 8, 6.2, 6.2, 6.2, M_DARK_IRON);
    // Equator gold band + 6 cardinal golden armor-piercing spikes!
    for (let a = 0; a < 17; a++) {
      for (let b = 0; b < 17; b++) {
        if (Math.abs(Math.hypot(a - 8, b - 8) - 6.0) <= 0.8) {
          g.set(a, 8, b, M_GOLD_24K);
        }
      }
    }
    g.fillBox(7, 14, 7, 9, 16, 9, M_GOLD_24K);
    g.fillBox(7, 0, 7, 9, 2, 9, M_GOLD_24K);
    g.fillBox(14, 7, 7, 16, 9, 9, M_GOLD_24K);
    g.fillBox(0, 7, 7, 2, 9, 9, M_GOLD_24K);
    g.fillBox(7, 7, 14, 9, 9, 16, M_GOLD_24K);
    g.fillBox(7, 7, 0, 9, 9, 2, M_GOLD_24K);
    geo = bakeDenseVoxelGridToGeometry(17, 17, 17, g.cells, MEGA_PALETTE_RGB, { voxOffX: -8.5, voxOffY: -8.5, voxOffZ: -8.5 });
    geo.scale(0.062, 0.062, 0.062);
  } else {
    // `Armada_ChainLink` (`5 x 3 x 7` at `0.05m`)
    const g = createVoxelGridBuilder(5, 3, 7);
    g.fillBox(0, 0, 0, 4, 2, 6, M_GOLD_DEEP);
    g.fillBox(1, 0, 2, 3, 2, 4, M_AIR);
    geo = bakeDenseVoxelGridToGeometry(5, 3, 7, g.cells, MEGA_PALETTE_RGB, { voxOffX: -2.5, voxOffY: -1.5, voxOffZ: -3.5 });
    geo.scale(0.05, 0.05, 0.05);
  }

  geo.computeBoundingSphere();
  geo.userData.sharedGeo = true;
  _armadaGeoCache.set(kind, geo);
  return geo;
}
