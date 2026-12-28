import { hashStringToSeed, createRNG } from '../core/SeededRNG.5c4c471a.js';

/**
 * Multi-Biome Regional Terrain System (v1.0)
 * Inspired by Amit Patel's mapgen2 (Voronoi + domain-warped noise partitioning).
 *
 * Each region defines:
 * - 16-bit pixel tile palette & procedural tile motif
 * - Physical footstep surface ('stone' | 'bamboo_grass' | 'snow' | 'wet_cobble' | 'basalt' | 'bridge_wood')
 * - Dynamic BGM profile (scale/motif/timbre/BPM offset)
 * - Extensible `festivalOverrides` so seasonal festivals (e.g. 元宵庙会) transform every region seamlessly.
 */
export const WORLD_REGIONS = {
  cyber_plaza: {
    id: 'cyber_plaza',
    name: '赛博中庭',
    kicker: 'ZONE 01 // NEON PLAZA',
    surface: 'stone',
    floorA: '#090F1E',
    floorB: '#0E172E',
    grid: 'rgba(35, 173, 229, 0.16)',
    accent: '#23ADE5',
    secondary: '#FB7299',
    patchColor: 'rgba(35, 173, 229, 0.11)',
    patchBorder: 'rgba(251, 114, 153, 0.24)',
    tileMotif: 'cyber_grid',
    bgmProfile: 'cyber_plaza',
    ambientDarkness: 0.34,
    festivalOverrides: {
      lantern_festival: {
        name: '元宵花灯主街',
        kicker: '元宵限定 // LANTERN AVENUE',
        surface: 'stone',
        floorA: '#1B0E16',
        floorB: '#26131E',
        grid: 'rgba(250, 204, 21, 0.18)',
        accent: '#FACC15',
        secondary: '#EF4444',
        patchColor: 'rgba(245, 158, 11, 0.14)',
        patchBorder: 'rgba(239, 68, 68, 0.28)',
        tileMotif: 'lantern_stone',
        bgmProfile: 'festival_plaza',
        ambientDarkness: 0.26,
      },
    },
  },
  bamboo_grove: {
    id: 'bamboo_grove',
    name: '电子翠竹林',
    kicker: 'ZONE 02 // PIXEL BAMBOO',
    surface: 'bamboo_grass',
    floorA: '#0A1A15',
    floorB: '#0F261E',
    grid: 'rgba(52, 211, 153, 0.16)',
    accent: '#34D399',
    secondary: '#A7F3D0',
    patchColor: 'rgba(16, 185, 129, 0.14)',
    patchBorder: 'rgba(52, 211, 153, 0.28)',
    tileMotif: 'bamboo_moss',
    bgmProfile: 'bamboo_grove',
    ambientDarkness: 0.38,
    festivalOverrides: {
      lantern_festival: {
        name: '灯谜翠竹园',
        kicker: '元宵限定 // RIDDLE BAMBOO',
        surface: 'bamboo_grass',
        floorA: '#101E17',
        floorB: '#172B20',
        grid: 'rgba(250, 204, 21, 0.16)',
        accent: '#34D399',
        secondary: '#FACC15',
        patchColor: 'rgba(250, 204, 21, 0.11)',
        patchBorder: 'rgba(52, 211, 153, 0.28)',
        tileMotif: 'riddle_bamboo',
        bgmProfile: 'festival_bamboo',
        ambientDarkness: 0.30,
      },
    },
  },
  frost_tundra: {
    id: 'frost_tundra',
    name: '极寒数据冰原',
    kicker: 'ZONE 03 // FROST GLACIER',
    surface: 'snow',
    floorA: '#101D2E',
    floorB: '#16283E',
    grid: 'rgba(125, 211, 252, 0.20)',
    accent: '#7DD3FC',
    secondary: '#E0F2FE',
    patchColor: 'rgba(186, 230, 253, 0.13)',
    patchBorder: 'rgba(125, 211, 252, 0.30)',
    tileMotif: 'frost_ice',
    bgmProfile: 'frost_tundra',
    ambientDarkness: 0.28,
    festivalOverrides: {
      lantern_festival: {
        name: '瑞雪汤圆集',
        kicker: '元宵限定 // SNOW TANGYUAN',
        surface: 'snow',
        floorA: '#1A1C2E',
        floorB: '#24273E',
        grid: 'rgba(253, 224, 71, 0.18)',
        accent: '#BAE6FD',
        secondary: '#F59E0B',
        patchColor: 'rgba(254, 240, 138, 0.11)',
        patchBorder: 'rgba(186, 230, 253, 0.32)',
        tileMotif: 'snow_lantern',
        bgmProfile: 'festival_frost',
        ambientDarkness: 0.24,
      },
    },
  },
  canal_wharf: {
    id: 'canal_wharf',
    name: '霓虹水乡码头',
    kicker: 'ZONE 04 // NEON WHARF',
    surface: 'wet_cobble',
    floorA: '#091724',
    floorB: '#0E2234',
    grid: 'rgba(34, 211, 238, 0.18)',
    accent: '#22D3EE',
    secondary: '#38BDF8',
    patchColor: 'rgba(14, 165, 233, 0.16)',
    patchBorder: 'rgba(56, 189, 248, 0.30)',
    tileMotif: 'wet_cobble',
    bgmProfile: 'canal_wharf',
    ambientDarkness: 0.36,
    festivalOverrides: {
      lantern_festival: {
        name: '秦淮花灯水岸',
        kicker: '元宵限定 // LANTERN CANAL',
        surface: 'wet_cobble',
        floorA: '#131628',
        floorB: '#1C2038',
        grid: 'rgba(251, 191, 36, 0.18)',
        accent: '#F59E0B',
        secondary: '#38BDF8',
        patchColor: 'rgba(250, 204, 21, 0.14)',
        patchBorder: 'rgba(239, 68, 68, 0.26)',
        tileMotif: 'canal_lantern',
        bgmProfile: 'festival_canal',
        ambientDarkness: 0.28,
      },
    },
  },
  magma_rift: {
    id: 'magma_rift',
    name: '红温熔岩裂谷',
    kicker: 'ZONE 05 // MAGMA RIFT',
    surface: 'basalt',
    floorA: '#1B0C10',
    floorB: '#271218',
    grid: 'rgba(251, 146, 60, 0.18)',
    accent: '#FB923C',
    secondary: '#F43F5E',
    patchColor: 'rgba(249, 115, 22, 0.15)',
    patchBorder: 'rgba(244, 63, 94, 0.30)',
    tileMotif: 'magma_basalt',
    bgmProfile: 'magma_rift',
    ambientDarkness: 0.40,
    festivalOverrides: {
      lantern_festival: {
        name: '打铁花炽焰坊',
        kicker: '元宵限定 // IRON SPARK FORGE',
        surface: 'basalt',
        floorA: '#220C10',
        floorB: '#311116',
        grid: 'rgba(250, 204, 21, 0.22)',
        accent: '#FACC15',
        secondary: '#EF4444',
        patchColor: 'rgba(251, 146, 60, 0.18)',
        patchBorder: 'rgba(250, 204, 21, 0.34)',
        tileMotif: 'iron_spark_forge',
        bgmProfile: 'festival_magma',
        ambientDarkness: 0.30,
      },
    },
  },
};

export const WORLD_REGION_IDS = Object.keys(WORLD_REGIONS);

const LEGACY_BIOME_TO_REGION = {
  neon_server: 'cyber_plaza',
  toxic_swamp: 'bamboo_grove',
  lava_studio: 'magma_rift',
  glitch_abyss: 'canal_wharf',
  lantern_fair: 'cyber_plaza',
};

function hash2D(ix, iy, seedInt) {
  let n = (ix * 374761393 + iy * 668265263 + seedInt * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967296;
}

function smoothNoise2D(x, y, seedInt) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seedInt);
  const b = hash2D(ix + 1, iy, seedInt);
  const c = hash2D(ix, iy + 1, seedInt);
  const d = hash2D(ix + 1, iy + 1, seedInt);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/**
 * Resolve a region definition with optional festival override applied.
 */
export function resolveRegionTheme(regionId, festivalTheme = null) {
  const base = WORLD_REGIONS[regionId] || WORLD_REGIONS.cyber_plaza;
  const festId = festivalTheme?.id;
  if (festId && festId !== 'default' && base.festivalOverrides?.[festId]) {
    return {
      ...base,
      ...base.festivalOverrides[festId],
      baseId: base.id,
      festivalId: festId,
      isFestivalVariant: true,
    };
  }
  return {
    ...base,
    baseId: base.id,
    festivalId: 'default',
    isFestivalVariant: false,
  };
}

/**
 * Seeded Voronoi + Domain-Warped Noise Multi-Biome Partitioning across a vast 2D world.
 * Guarantees the central spawn zone uses the primary biome while outer quadrants
 * smoothly host all 5 distinct regional biomes.
 */
export class WorldBiomeMap {
  constructor({ arenaHalf = 2048, seed = 'BIOME01', primaryBiomeId = 'neon_server', cellSize = 64 } = {}) {
    this.arenaHalf = arenaHalf;
    this.cellSize = cellSize;
    this.seedInt = hashStringToSeed(String(seed || 'BIOME01'));
    this.primaryRegionId = LEGACY_BIOME_TO_REGION[primaryBiomeId] || (WORLD_REGIONS[primaryBiomeId] ? primaryBiomeId : 'cyber_plaza');
    this.sites = [];
    this._buildSites();
  }

  _buildSites() {
    const rngHandle = createRNG(this.seedInt ^ 0x5f3759df);
    const rng = typeof rngHandle === 'function' ? rngHandle : () => rngHandle.next();
    const r = this.arenaHalf;

    // Center site anchored to primary region (~460-540px radius so outer biomes are quickly reachable)
    this.sites = [{ x: 0, y: 0, regionId: this.primaryRegionId, weight: 1.08 }];

    // Place 4 outer-quadrant primary sites (one for each of the other 4 biomes)
    const others = WORLD_REGION_IDS.filter((id) => id !== this.primaryRegionId);
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }

    const quadAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75, -Math.PI * 0.25];
    for (let i = 0; i < 4; i++) {
      const ang = quadAngles[i] + (rng() - 0.5) * 0.36;
      const dist = r * (0.45 + rng() * 0.14);
      this.sites.push({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist,
        regionId: others[i % others.length],
        weight: 0.96,
      });
    }

    // Add 4 outer rim secondary sites for organic multi-region variety on large maps
    const cardinalAngles = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
    for (let i = 0; i < 4; i++) {
      const ang = cardinalAngles[i] + (rng() - 0.5) * 0.35;
      const dist = r * (0.78 + rng() * 0.16);
      this.sites.push({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist,
        regionId: WORLD_REGION_IDS[Math.floor(rng() * WORLD_REGION_IDS.length)],
        weight: 1.05,
      });
    }
  }

  /**
   * Sample the base region ID at world coordinates (wx, wy) with smooth organic boundary warping.
   */
  getRegionIdAt(wx, wy) {
    // Domain-warp coordinates with low-frequency value noise for organic coastlines/borders
    const warpScale = 1 / 460;
    const warpAmp = 155;
    const wxW = wx + (smoothNoise2D(wx * warpScale + 11.3, wy * warpScale - 4.7, this.seedInt) - 0.5) * 2 * warpAmp;
    const wyW = wy + (smoothNoise2D(wx * warpScale - 7.1, wy * warpScale + 19.2, this.seedInt + 97) - 0.5) * 2 * warpAmp;

    let bestId = this.primaryRegionId;
    let bestScore = Infinity;
    for (let i = 0; i < this.sites.length; i++) {
      const s = this.sites[i];
      const dx = wxW - s.x;
      const dy = wyW - s.y;
      const d = (dx * dx + dy * dy) * s.weight;
      if (d < bestScore) {
        bestScore = d;
        bestId = s.regionId;
      }
    }
    return bestId;
  }

  /**
   * Get full resolved region object (including festival override if active).
   */
  getRegionAt(wx, wy, festivalTheme = null) {
    return resolveRegionTheme(this.getRegionIdAt(wx, wy), festivalTheme);
  }

  /**
   * Resolve exact physical footstep surface at (wx, wy), prioritizing bridges and dynamic weather.
   */
  getSurfaceAt(wx, wy, { isBridge = false, weatherSurface = null, festivalTheme = null } = {}) {
    if (isBridge) return 'bridge_wood';
    if (weatherSurface) {
      if ((weatherSurface.snowDepth || 0) >= 0.24) return 'snow';
      if (typeof weatherSurface.getPuddleVisibility === 'function' && weatherSurface.getPuddleVisibility() > 0.2) {
        const puddles = weatherSurface.puddles || [];
        for (let i = 0; i < puddles.length; i++) {
          const pd = puddles[i];
          const dx = (wx - pd.x) / (pd.rx || 48);
          const dy = (wy - pd.y) / (pd.ry || 34);
          if (dx * dx + dy * dy <= 1.05) return 'water_puddle';
        }
      }
    }
    const region = this.getRegionAt(wx, wy, festivalTheme);
    return region.surface || 'stone';
  }
}
