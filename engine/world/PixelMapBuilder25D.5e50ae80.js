/**
 * PixelMapBuilder25D — Reusable Compact 2.5D Pixel-Art Map Builder for @vibegame/toy-engine
 *
 * Architecture inspired by LDtk IntGrid + Auto-Layers, 4-bit Neighbor Bitmask Auto-Tiling
 * (N=1, W=2, E=4, S=8), and Modular 2.5D Prefab Stamping:
 * - Compiles tiny ~400-byte JSON blueprints into crisp 1600x900 2.5D pixel-art arenas
 *   (zero bitmap map assets, ideal for Bilibili Toy package size limits).
 * - Automatic 2.5D elevation curbs, drop-faces, hazard ledges, and mortar seams via 4-bit bitmask.
 * - Full automatic integration with:
 *   1. PixelFoliageSystem (auto-detects grass IntGrid zones -> carpeted physical grass with rim-glow)
 *   2. PixelMaterialSystem (wet puddles, glossy marble, metallic rails/decks, neon/rune emissives)
 *   3. PixelLightingFogSystem (landmark beacons, streetlamps, emissive floor strips)
 *   4. Solid 2.5D collision obstacles (north building row, abyss/water edges minus bridges)
 */

export const TERRAIN_PROFILES = {
  grass: {
    id: 'grass',
    elev: 0,
    base: '#337A37',
    alt: '#4CA650',
    dark: '#1F5127',
    hi: '#86EFAC',
    speck: true,
    foliage: true,
  },
  asphalt: {
    id: 'asphalt',
    elev: 0,
    base: '#334155',
    alt: '#3E4E63',
    dark: '#253040',
    hi: '#475569',
    speck: true,
  },
  sidewalk: {
    id: 'sidewalk',
    elev: 2,
    base: '#CBD5E1',
    alt: '#B8C4D4',
    dark: '#64748B',
    hi: '#E2E8F0',
    grid: 24,
  },
  marble: {
    id: 'marble',
    elev: 2,
    base: '#E2E8F0',
    alt: '#CBD5E1',
    dark: '#94A3B8',
    hi: '#F8FAFC',
    grid: 32,
    pbr: 'glass_pane',
  },
  stone_plaza: {
    id: 'stone_plaza',
    elev: 2,
    base: '#8D959E',
    alt: '#7C858F',
    dark: '#4E5660',
    hi: '#B2BAC2',
    grid: 32,
  },
  bagua_plaza: {
    id: 'bagua_plaza',
    elev: 2,
    base: '#3B4856',
    alt: '#323E4B',
    dark: '#1E2732',
    hi: '#38BDF8',
    grid: 32,
    runeSeams: true,
  },
  wood_deck: {
    id: 'wood_deck',
    elev: 2,
    base: '#8B5A3C',
    alt: '#75492F',
    dark: '#4A2C1B',
    hi: '#B37A56',
    planks: true,
  },
  helipad: {
    id: 'helipad',
    elev: 2,
    base: '#2D3748',
    alt: '#252E3D',
    dark: '#161C26',
    hi: '#4A5568',
    grid: 64,
    hazardEdge: true,
  },
  metal_deck: {
    id: 'metal_deck',
    elev: 2,
    base: '#475569',
    alt: '#3B4759',
    dark: '#1E293B',
    hi: '#94A3B8',
    ribbed: true,
    hazardEdge: true,
    pbr: 'chrome_metal',
  },
  checkered_floor: {
    id: 'checkered_floor',
    elev: 2,
    base: '#CBD5E1',
    alt: '#1E293B',
    dark: '#0F172A',
    hi: '#F1F5F9',
    checker: 16,
  },
  carpet: {
    id: 'carpet',
    elev: 2,
    base: '#B91C1C',
    alt: '#991B1B',
    dark: '#7F1D1D',
    hi: '#FACC15',
    carpetTrim: true,
  },
  subway_track: {
    id: 'subway_track',
    elev: -2,
    base: '#1E222B',
    alt: '#2B313D',
    dark: '#0E1117',
    hi: '#94A3B8',
    tracks: true,
    solid: true,
  },
  water_canal: {
    id: 'water_canal',
    elev: -2,
    base: '#0E4C66',
    alt: '#146685',
    dark: '#082E40',
    hi: '#7DD3FC',
    water: true,
    solid: true,
    pbr: 'wet_asphalt',
  },
  abyss: {
    id: 'abyss',
    elev: -3,
    base: '#0B1120',
    alt: '#131D33',
    dark: '#050811',
    hi: '#38BDF8',
    abyss: true,
    solid: true,
  },
  dirt_path: {
    id: 'dirt_path',
    elev: 0,
    base: '#7C6247',
    alt: '#8D7153',
    dark: '#5C4530',
    hi: '#A88A68',
    speck: true,
  },
  supermarket_tile: {
    id: 'supermarket_tile',
    elev: 2,
    base: '#DCE4EE',
    alt: '#C9D5E3',
    dark: '#8899AD',
    hi: '#F8FAFC',
    grid: 24,
    pbr: 'glass_pane',
  },
  stone_stair: {
    id: 'stone_stair',
    elev: 2,
    base: '#A2AAB3',
    alt: '#8D959E',
    dark: '#4E5660',
    hi: '#D5DCE3',
    planks: true,
  },
  cloud_abyss: {
    id: 'cloud_abyss',
    elev: -3,
    base: '#38BDF8',
    alt: '#7DD3FC',
    dark: '#0284C7',
    hi: '#F8FAFC',
    cloudSea: true,
    solid: true,
  },
  jade_plaza: {
    id: 'jade_plaza',
    elev: 2,
    base: '#D7E3DC',
    alt: '#C5D6CD',
    dark: '#6E887B',
    hi: '#F0FDF4',
    grid: 32,
    runeSeams: true,
    pbr: 'glass_pane',
  },
  spirit_pond: {
    id: 'spirit_pond',
    elev: -2,
    base: '#0D9488',
    alt: '#14B8A6',
    dark: '#115E59',
    hi: '#99F6E4',
    water: true,
    solid: true,
    pbr: 'wet_asphalt',
  },
  terrazzo_corridor: {
    id: 'terrazzo_corridor',
    elev: 2,
    base: '#33413E',
    alt: '#293532',
    dark: '#161E1C',
    hi: '#526661',
    grid: 24,
    speck: true,
  },
};

function seededRand(seed) {
  let s = (seed >>> 0) || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class PixelMapBuilder25D {
  constructor({ worldW = 1600, worldH = 900, tileSize = 32 } = {}) {
    this.worldW = worldW;
    this.worldH = worldH;
    this.tileSize = tileSize;
    this.cols = Math.ceil(worldW / tileSize); // 50
    this.rows = Math.ceil(worldH / tileSize); // 29 (28.125)
  }

  /**
   * Compiles a compact 2.5D blueprint onto `ctx` and wires foliage, PBR materials,
   * ray-traced lights, and solid 2.5D collision obstacles.
   *
   * @param {CanvasRenderingContext2D} ctx - Target offscreen groundCanvas context (1600x900)
   * @param {object} blueprint - Compact episode map blueprint
   * @param {object} deps - { foliage, materials, drawBuilding25D, theme }
   */
  compile(ctx, blueprint, deps = {}) {
    const { foliage, materials, drawBuilding25D, theme } = deps;
    const W = this.worldW;
    const H = this.worldH;
    const T = this.tileSize;
    const cols = this.cols;
    const rows = this.rows;
    const rand = seededRand(hashStr(blueprint.id || 'map_default'));

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    materials?.clearStatic?.();
    foliage?.clear?.();

    // 1. Build IntGrid (cols x rows) from blueprint.base + blueprint.rects
    const grid = new Array(rows);
    const baseTerrain = blueprint.base || 'asphalt';
    for (let r = 0; r < rows; r++) {
      grid[r] = new Array(cols).fill(baseTerrain);
    }

    for (const rect of blueprint.rects || []) {
      const c0 = Math.max(0, Math.floor(rect.c));
      const r0 = Math.max(0, Math.floor(rect.r));
      const c1 = Math.min(cols, Math.ceil(rect.c + rect.w));
      const r1 = Math.min(rows, Math.ceil(rect.r + rect.h));
      for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) {
          grid[r][c] = rect.t;
        }
      }
    }

    // Track bridge cells so solid water/abyss underneath becomes walkable
    const bridgeCells = new Set();
    for (const st of blueprint.stamps || []) {
      if (st.kind === 'bridge') {
        const c0 = Math.max(0, Math.floor(st.x / T));
        const c1 = Math.min(cols - 1, Math.floor((st.x + st.w) / T));
        const r0 = Math.max(0, Math.floor(st.y / T));
        const r1 = Math.min(rows - 1, Math.floor((st.y + st.h) / T));
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            bridgeCells.add(`${c},${r}`);
          }
        }
      }
    }

    const palOv = blueprint.paletteOverride || {};
    const resolveProfile = (tId) => {
      const baseP = TERRAIN_PROFILES[tId] || TERRAIN_PROFILES.asphalt;
      const ov = palOv[tId];
      if (!ov) {
        if (tId === 'grass' && theme) {
          return {
            ...baseP,
            base: theme.grassBase || baseP.base,
            alt: theme.grassLight || baseP.alt,
            dark: theme.grassDark || baseP.dark,
            hi: theme.grassHi || baseP.hi,
          };
        }
        if (tId === 'sidewalk' && theme) {
          return {
            ...baseP,
            base: theme.sidewalkA || baseP.base,
            alt: theme.sidewalkB || baseP.alt,
            dark: theme.curbFace || baseP.dark,
            hi: theme.curbTop || baseP.hi,
          };
        }
        if (tId === 'asphalt' && theme) {
          return {
            ...baseP,
            base: theme.roadBase || baseP.base,
            alt: theme.roadSpeckA || baseP.alt,
            dark: theme.roadSpeckB || baseP.dark,
          };
        }
        return baseP;
      }
      return { ...baseP, ...ov };
    };

    // 2. Render IntGrid tiles + 4-bit Neighbor Bitmask Auto-Tiling (N=1, W=2, E=4, S=8)
    for (let r = 0; r < rows; r++) {
      const y = r * T;
      for (let c = 0; c < cols; c++) {
        const x = c * T;
        const tId = grid[r][c];
        const p = resolveProfile(tId);

        this._drawTerrainCell(ctx, x, y, T, c, r, p, rand);

        // Compute 4-bit neighbor bitmask for lower-elevation neighbors
        const eCur = p.elev;
        const eN = r > 0 ? resolveProfile(grid[r - 1][c]).elev : eCur;
        const eS = r < rows - 1 ? resolveProfile(grid[r + 1][c]).elev : eCur;
        const eW = c > 0 ? resolveProfile(grid[r][c - 1]).elev : eCur;
        const eE = c < cols - 1 ? resolveProfile(grid[r][c + 1]).elev : eCur;

        let lowerMask = 0;
        if (eN < eCur) lowerMask |= 1; // North lower
        if (eW < eCur) lowerMask |= 2; // West lower
        if (eE < eCur) lowerMask |= 4; // East lower
        if (eS < eCur) lowerMask |= 8; // South lower

        if (lowerMask !== 0) {
          this._drawAutoTileEdges(ctx, x, y, T, p, lowerMask);
        }

        // Cast shadow from a higher-elevation northern neighbor onto this lower tile!
        if (eN > eCur) {
          ctx.fillStyle = 'rgba(9, 13, 22, 0.32)';
          ctx.fillRect(x, y, T, 6);
          ctx.fillStyle = 'rgba(9, 13, 22, 0.14)';
          ctx.fillRect(x, y + 6, T, 4);
        }
        if (eW > eCur) {
          ctx.fillStyle = 'rgba(9, 13, 22, 0.22)';
          ctx.fillRect(x, y, 4, T);
        }
      }
    }

    // 3. Auto-register PBR surfaces for glossy/metallic/water terrain rects
    if (materials) {
      for (const rect of blueprint.rects || []) {
        const prof = resolveProfile(rect.t);
        const rx = rect.c * T;
        const ry = rect.r * T;
        const rw = rect.w * T;
        const rh = rect.h * T;
        if (prof.water) {
          materials.addWetPuddle({ x: rx, y: ry, w: rw, h: rh });
        } else if (prof.pbr === 'glass_pane') {
          materials.addStaticSurface({
            x: rx,
            y: ry,
            w: rw,
            h: rh,
            nx: 0,
            ny: 0.22,
            nz: 0.97,
            material: 'glass_pane',
            tint: prof.hi,
          });
        } else if (prof.tracks) {
          materials.addStaticSurface({
            x: rx,
            y: ry + 8,
            w: rw,
            h: Math.max(8, rh - 16),
            nx: 0,
            ny: 0.3,
            nz: 0.95,
            material: 'chrome_metal',
            tint: '#CBD5E1',
          });
        }
      }
    }

    // 4. Render Wet Puddles & Register into PixelMaterialSystem
    for (const pd of blueprint.puddles || []) {
      ctx.fillStyle = 'rgba(9, 13, 22, 0.34)';
      ctx.fillRect(pd.x + 8, pd.y, pd.w - 16, pd.h);
      ctx.fillRect(pd.x, pd.y + 6, pd.w, pd.h - 12);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.fillRect(pd.x + 12, pd.y + 4, Math.max(12, pd.w - 28), 2);
      materials?.addWetPuddle?.(pd);
    }

    // 5. Render Modular 2.5D Landmark & Decal Stamps
    const extraLights = [];
    const stampObstacles = [];
    for (const st of blueprint.stamps || []) {
      this._drawStamp(ctx, st, theme, materials, extraLights, stampObstacles);
    }

    // 6. Auto-populate Carpeted Physical Grass via PixelFoliageSystem from IntGrid!
    if (foliage) {
      const grassProf = resolveProfile('grass');
      const grassPal = [grassProf.dark, grassProf.base, grassProf.alt, grassProf.hi || '#86EFAC'];
      const flowerCols = blueprint.flowerColors || theme?.flowerColors || ['#FACC15', '#FB7185', '#F8FAFC'];
      const minGrassRow = (blueprint.buildings?.length ? 6 : 1); // Skip hidden grass behind north buildings
      const grassZones = this._extractContiguousZones(grid, 'grass', minGrassRow);
      for (let zi = 0; zi < grassZones.length; zi++) {
        const z = grassZones[zi];
        if (z.w * T < 48 || z.h * T < 24) continue;
        foliage.addGrassZone({
          x: z.c * T + 6,
          y: z.r * T + 4,
          w: z.w * T - 12,
          h: z.h * T - 8,
          stepX: 13,
          stepY: 11,
          palette: grassPal,
          flowerColors: flowerCols,
          flowerChance: blueprint.flowerChance ?? 0.08,
          seed: hashStr(`${blueprint.id}_gz_${zi}`),
        });
      }
      // Also populate grass inside planter_box stamps
      for (let si = 0; si < (blueprint.stamps || []).length; si++) {
        const st = blueprint.stamps[si];
        if (st.kind === 'planter_box') {
          foliage.addGrassZone({
            x: st.x + 4,
            y: st.y + 4,
            w: st.w - 8,
            h: st.h - 8,
            stepX: 11,
            stepY: 10,
            palette: grassPal,
            flowerColors: flowerCols,
            flowerChance: 0.14,
            seed: hashStr(`${blueprint.id}_pl_${si}`),
          });
        }
      }
    }

    // 7. Draw 3/4 Oblique 2.5D Buildings along North Edge (or custom building list)
    const buildings = blueprint.buildings || [];
    if (drawBuilding25D && buildings.length) {
      for (const b of buildings) {
        drawBuilding25D(ctx, b);
      }
    }

    // 8. Auto-generate Solid 2.5D Collision Obstacles
    const obstacles = [];
    if (buildings.length) {
      obstacles.push({
        id: 'north_buildings',
        kind: 'building_row',
        x: W * 0.5,
        y: 94,
        w: W,
        h: 188,
        height: 128,
        occludeH: 128,
        invisible: true,
      });
    }
    // Extract solid hazard bands (abyss / water_canal / subway_track minus bridge cells)
    const solidRects = this._extractSolidZones(grid, bridgeCells, resolveProfile);
    for (let i = 0; i < solidRects.length; i++) {
      const sr = solidRects[i];
      obstacles.push({
        id: `terrain_solid_${i}`,
        kind: sr.t,
        x: (sr.c + sr.w * 0.5) * T,
        y: (sr.r + sr.h * 0.5) * T,
        w: sr.w * T,
        h: sr.h * T,
        height: 12,
        occludeH: 0,
        invisible: true,
      });
    }
    for (const sob of stampObstacles) {
      obstacles.push(sob);
    }
    for (const ob of blueprint.obstacles || []) {
      obstacles.push({ ...ob, invisible: ob.invisible ?? true });
    }

    // 9. Combine Blueprint Lights + Landmark Lights + Emissive PBR Lights
    const lights = [
      ...(blueprint.lights || []),
      ...extraLights,
      ...(materials?.getEmissiveLights?.() || []),
    ];

    return { obstacles, lights };
  }

  _drawTerrainCell(ctx, x, y, T, c, r, p, rand) {
    ctx.fillStyle = p.base;
    ctx.fillRect(x, y, T, T);

    if (p.checker) {
      const sz = p.checker;
      for (let dy = 0; dy < T; dy += sz) {
        for (let dx = 0; dx < T; dx += sz) {
          const odd = (((x + dx) / sz + (y + dy) / sz) & 1) === 1;
          ctx.fillStyle = odd ? p.alt : p.base;
          ctx.fillRect(x + dx, y + dy, sz, sz);
        }
      }
      ctx.fillStyle = 'rgba(9, 13, 22, 0.14)';
      ctx.fillRect(x, y, T, 2);
      ctx.fillRect(x, y, 2, T);
      return;
    }

    if (p.tracks) {
      // Gravel ballast + wooden sleepers + twin steel rails
      ctx.fillStyle = p.dark;
      ctx.fillRect(x, y, T, T);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? p.alt : p.base;
        ctx.fillRect(x + ((i * 7 + c * 3) % (T - 4)), y + ((i * 11 + r * 5) % (T - 2)), 4, 2);
      }
      // Vertical timber ties
      ctx.fillStyle = '#4A3423';
      ctx.fillRect(x + 4, y + 2, 6, T - 4);
      ctx.fillRect(x + 20, y + 2, 6, T - 4);
      // Twin horizontal metallic steel rails
      ctx.fillStyle = '#64748B';
      ctx.fillRect(x, y + 6, T, 4);
      ctx.fillRect(x, y + T - 10, T, 4);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(x, y + 6, T, 2);
      ctx.fillRect(x, y + T - 10, T, 2);
      return;
    }

    if (p.water) {
      ctx.fillStyle = ((c + r) & 1) === 0 ? p.base : p.alt;
      ctx.fillRect(x, y, T, T);
      if ((c * 3 + r * 5) % 3 === 0) {
        ctx.fillStyle = p.hi;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(x + 4, y + 10, 12, 2);
        ctx.fillRect(x + 14, y + 22, 10, 2);
        ctx.globalAlpha = 1;
      }
      return;
    }

    if (p.cloudSea) {
      ctx.fillStyle = (r % 3 === 0) ? '#38BDF8' : (r % 3 === 1 ? '#7DD3FC' : '#56BFE8');
      ctx.fillRect(x, y, T, T);
      const wave = ((c * 7 + r * 11) % 5);
      if (wave <= 2) {
        ctx.fillStyle = '#BAE6FD';
        ctx.fillRect(x, y + 6, T, 18);
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(x + 2, y + 4, T - 4, 12);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(x + 6, y + 2, T - 12, 6);
      } else {
        ctx.fillStyle = '#BAE6FD';
        ctx.fillRect(x, y + 12, T, 14);
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(x + 4, y + 10, T - 8, 8);
      }
      return;
    }

    if (p.abyss) {
      ctx.fillStyle = r < 4 ? p.alt : p.base;
      ctx.fillRect(x, y, T, T);
      if (rand() < 0.28) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.fillRect(x + Math.floor(rand() * 14) * 2, y + Math.floor(rand() * 14) * 2, 2, 2);
      }
      return;
    }

    if (p.planks) {
      ctx.fillStyle = (r & 1) === 0 ? p.base : p.alt;
      ctx.fillRect(x, y, T, T);
      ctx.fillStyle = p.dark;
      ctx.fillRect(x, y, T, 2);
      ctx.fillRect(x, y + 16, T, 2);
      const seamX = ((r & 1) === 0 ? 12 : 24);
      ctx.fillRect(x + seamX, y, 2, 16);
      ctx.fillRect(x + ((seamX + 14) % T), y + 16, 2, 16);
      ctx.fillStyle = p.hi;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(x + 2, y + 4, T - 4, 2);
      ctx.globalAlpha = 1;
      return;
    }

    if (p.ribbed) {
      ctx.fillStyle = ((c + r) & 1) === 0 ? p.base : p.alt;
      ctx.fillRect(x, y, T, T);
      ctx.fillStyle = p.dark;
      ctx.fillRect(x, y, T, 2);
      ctx.fillRect(x, y, 2, T);
      ctx.fillStyle = p.hi;
      ctx.globalAlpha = 0.22;
      for (let i = 6; i < T - 4; i += 8) {
        ctx.fillRect(x + i, y + 6, 4, 2);
        ctx.fillRect(x + i + 2, y + 18, 4, 2);
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (p.grid) {
      const alt = ((c + r) & 1) === 0;
      ctx.fillStyle = alt ? p.base : p.alt;
      ctx.fillRect(x, y, T, T);
      ctx.fillStyle = p.runeSeams ? 'rgba(56, 189, 248, 0.22)' : p.dark;
      ctx.globalAlpha = p.runeSeams ? 1 : 0.35;
      ctx.fillRect(x, y, T, 2);
      ctx.fillRect(x, y, 2, T);
      ctx.globalAlpha = 1;
      if (p.pbr === 'glass_pane' && alt) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.fillRect(x + 4, y + 4, 10, 4);
      }
      if (p.runeSeams && (c + r) % 4 === 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.fillRect(x + 12, y + 12, 8, 8);
      }
      return;
    }

    if (p.carpetTrim) {
      ctx.fillStyle = ((c + r) & 1) === 0 ? p.base : p.alt;
      ctx.fillRect(x, y, T, T);
      ctx.fillStyle = p.hi;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(x + 12, y + 12, 8, 8);
      ctx.globalAlpha = 1;
      return;
    }

    if (p.speck) {
      for (let i = 0; i < 6; i++) {
        const rx = x + Math.floor(rand() * (T / 4)) * 4;
        const ry = y + Math.floor(rand() * (T / 4)) * 4;
        ctx.fillStyle = i % 2 === 0 ? p.alt : p.dark;
        ctx.fillRect(rx, ry, 4, 2);
      }
    }
  }

  /** 4-bit Neighbor Bitmask Auto-Tiling: renders crisp 2.5D curb bevels, drop-faces & hazard ledges */
  _drawAutoTileEdges(ctx, x, y, T, p, mask) {
    // North edge exposed (mask & 1): bright top bevel rim
    if (mask & 1) {
      ctx.fillStyle = p.hi || '#E2E8F0';
      ctx.fillRect(x, y, T, 4);
      if (p.hazardEdge) this._drawHazardStrip(ctx, x, y + 4, T, 4, true);
    }
    // South edge exposed (mask & 8): 2.5D vertical curb/cliff drop-face!
    if (mask & 8) {
      if (p.hazardEdge) this._drawHazardStrip(ctx, x, y + T - 12, T, 4, true);
      ctx.fillStyle = p.hi || '#E2E8F0';
      ctx.fillRect(x, y + T - 8, T, 2);
      ctx.fillStyle = p.dark || '#475569';
      ctx.fillRect(x, y + T - 6, T, 6);
    }
    // West edge exposed (mask & 2)
    if (mask & 2) {
      ctx.fillStyle = p.hi || '#E2E8F0';
      ctx.fillRect(x, y, 4, T);
      if (p.hazardEdge) this._drawHazardStrip(ctx, x + 4, y, 4, T, false);
    }
    // East edge exposed (mask & 4)
    if (mask & 4) {
      ctx.fillStyle = p.dark || '#475569';
      ctx.fillRect(x + T - 4, y, 4, T);
      if (p.hazardEdge) this._drawHazardStrip(ctx, x + T - 8, y, 4, T, false);
    }
  }

  _drawHazardStrip(ctx, x, y, w, h, horizontal) {
    if (horizontal) {
      for (let dx = 0; dx < w; dx += 8) {
        ctx.fillStyle = ((dx / 8) & 1) === 0 ? '#FACC15' : '#090D16';
        ctx.fillRect(x + dx, y, Math.min(8, w - dx), h);
      }
    } else {
      for (let dy = 0; dy < h; dy += 8) {
        ctx.fillStyle = ((dy / 8) & 1) === 0 ? '#FACC15' : '#090D16';
        ctx.fillRect(x, y + dy, w, Math.min(8, h - dy));
      }
    }
  }

  _drawStamp(ctx, st, theme, materials, extraLights, stampObstacles = []) {
    if (st.kind === 'crosswalk') {
      const col = st.color || theme?.crosswalkColor || '#F1F5F9';
      const roadCol = theme?.roadBase || '#334155';
      for (let y = st.y; y <= st.y + st.h - 12; y += 22) {
        ctx.fillStyle = col;
        ctx.fillRect(st.x, y, st.w, 12);
        ctx.fillStyle = roadCol;
        ctx.fillRect(st.x + 8, y + 4, 6, 2);
        ctx.fillRect(st.x + st.w - 16, y + 8, 6, 2);
      }
    } else if (st.kind === 'lane_dashes') {
      ctx.fillStyle = st.color || theme?.laneColor || '#FACC15';
      for (let x = st.x; x < st.x + st.w; x += 56) {
        if (st.gaps?.some(([g0, g1]) => x > g0 && x < g1)) continue;
        ctx.fillRect(x, st.y, 36, 4);
        ctx.fillRect(x, st.y + 8, 36, 2);
      }
    } else if (st.kind === 'red_carpet') {
      const col = st.color || theme?.carpetColor || '#B91C1C';
      const gold = st.gold || theme?.carpetGold || '#FACC15';
      ctx.fillStyle = gold;
      ctx.fillRect(st.x - 4, st.y, st.w + 8, st.h);
      ctx.fillStyle = col;
      ctx.fillRect(st.x, st.y, st.w, st.h);
      ctx.fillStyle = gold;
      if (st.h >= st.w) {
        for (let y = st.y + 8; y < st.y + st.h - 8; y += 16) {
          ctx.fillRect(st.x + 4, y, 4, 8);
          ctx.fillRect(st.x + st.w - 8, y, 4, 8);
        }
      } else {
        for (let x = st.x + 8; x < st.x + st.w - 8; x += 16) {
          ctx.fillRect(x, st.y + 4, 8, 4);
          ctx.fillRect(x, st.y + st.h - 8, 8, 4);
        }
      }
    } else if (st.kind === 'helipad_H') {
      const cx = st.x;
      const cy = st.y;
      const r = st.r || 132;
      const ringCol = st.color || '#FACC15';
      // Pixelated octagonal/circular helipad boundary
      for (let a = 0; a < 72; a++) {
        const ang = (a / 72) * Math.PI * 2;
        const px = Math.round((cx + Math.cos(ang) * r) / 4) * 4;
        const py = Math.round((cy + Math.sin(ang) * r * 0.72) / 4) * 4;
        ctx.fillStyle = ringCol;
        ctx.fillRect(px - 4, py - 4, 8, 8);
        const ix = Math.round((cx + Math.cos(ang) * (r - 16)) / 4) * 4;
        const iy = Math.round((cy + Math.sin(ang) * (r - 16) * 0.72) / 4) * 4;
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(ix - 2, iy - 2, 4, 4);
      }
      // Giant crisp pixel H
      ctx.fillStyle = ringCol;
      ctx.fillRect(cx - 52, cy - 48, 20, 96);
      ctx.fillRect(cx + 32, cy - 48, 20, 96);
      ctx.fillRect(cx - 32, cy - 10, 64, 20);
      // 4 Aviation Perimeter Beacons (with live ray-traced emissive glow!)
      const beacons = [
        [cx - r - 12, cy - Math.round(r * 0.65)],
        [cx + r + 12, cy - Math.round(r * 0.65)],
        [cx - r - 12, cy + Math.round(r * 0.65)],
        [cx + r + 12, cy + Math.round(r * 0.65)],
      ];
      for (const [bx, by] of beacons) {
        ctx.fillStyle = '#090D16';
        ctx.fillRect(bx - 6, by - 6, 12, 12);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(bx - 4, by - 4, 8, 8);
        ctx.fillStyle = '#FCA5A5';
        ctx.fillRect(bx - 2, by - 2, 4, 4);
        extraLights.push({ x: bx, y: by, r: 120, color: '#FB7185', intensity: 0.72 });
      }
    } else if (st.kind === 'bagua_circle') {
      const cx = st.x;
      const cy = st.y;
      const r = st.r || 148;
      const col = st.color || '#38BDF8';
      const gold = st.gold || '#FACC15';
      // Dark carved recess + glowing concentric Bagua rings
      for (let a = 0; a < 96; a++) {
        const ang = (a / 96) * Math.PI * 2;
        const px = Math.round((cx + Math.cos(ang) * r) / 4) * 4;
        const py = Math.round((cy + Math.sin(ang) * r * 0.68) / 4) * 4;
        ctx.fillStyle = col;
        ctx.fillRect(px - 2, py - 2, 6, 6);
        const ix = Math.round((cx + Math.cos(ang) * (r * 0.62)) / 4) * 4;
        const iy = Math.round((cy + Math.sin(ang) * (r * 0.62) * 0.68) / 4) * 4;
        ctx.fillStyle = gold;
        ctx.fillRect(ix - 2, iy - 2, 4, 4);
      }
      // 8 Trigram glyphs around outer ring
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const gx = Math.round(cx + Math.cos(ang) * (r * 0.8));
        const gy = Math.round(cy + Math.sin(ang) * (r * 0.8 * 0.68));
        ctx.fillStyle = col;
        ctx.fillRect(gx - 10, gy - 6, 20, 2);
        ctx.fillRect(gx - 10, gy, 8, 2);
        ctx.fillRect(gx + 2, gy, 8, 2);
        ctx.fillRect(gx - 10, gy + 6, 20, 2);
      }
      // Center Taiji diamond emblem
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(cx - 28, cy - 20, 56, 40);
      ctx.fillStyle = col;
      ctx.fillRect(cx - 24, cy - 16, 24, 32);
      ctx.fillStyle = gold;
      ctx.fillRect(cx, cy - 16, 24, 32);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - 14, cy - 4, 6, 6);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(cx + 8, cy - 4, 6, 6);
      extraLights.push({ x: cx, y: cy, r: r * 1.65, color: col, intensity: 0.82 });
    } else if (st.kind === 'blood_404') {
      const cx = st.x;
      const cy = st.y;
      ctx.fillStyle = 'rgba(159, 18, 57, 0.36)';
      ctx.fillRect(cx - 120, cy - 44, 240, 88);
      ctx.fillStyle = '#F43F5E';
      // Crisp 16-bit block "404"
      // '4'
      ctx.fillRect(cx - 92, cy - 30, 10, 34);
      ctx.fillRect(cx - 92, cy - 2, 42, 10);
      ctx.fillRect(cx - 60, cy - 30, 10, 60);
      // '0'
      ctx.fillRect(cx - 24, cy - 30, 48, 10);
      ctx.fillRect(cx - 24, cy + 20, 48, 10);
      ctx.fillRect(cx - 24, cy - 30, 10, 60);
      ctx.fillRect(cx + 14, cy - 30, 10, 60);
      // '4'
      ctx.fillRect(cx + 48, cy - 30, 10, 34);
      ctx.fillRect(cx + 48, cy - 2, 42, 10);
      ctx.fillRect(cx + 80, cy - 30, 10, 60);
      extraLights.push({ x: cx, y: cy, r: 210, color: '#F43F5E', intensity: 0.85 });
    } else if (st.kind === 'bridge') {
      ctx.fillStyle = '#090D16';
      ctx.fillRect(st.x - 2, st.y - 2, st.w + 4, st.h + 4);
      ctx.fillStyle = st.color || '#8B5A3C';
      ctx.fillRect(st.x, st.y, st.w, st.h);
      ctx.fillStyle = '#5C3A24';
      for (let px = st.x; px < st.x + st.w; px += 14) {
        ctx.fillRect(px, st.y, 2, st.h);
      }
      // Side railings
      ctx.fillStyle = '#B45309';
      ctx.fillRect(st.x, st.y, st.w, 6);
      ctx.fillRect(st.x, st.y + st.h - 6, st.w, 6);
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(st.x, st.y, st.w, 2);
      ctx.fillRect(st.x, st.y + st.h - 6, st.w, 2);
    } else if (st.kind === 'hazard_stripe') {
      this._drawHazardStrip(ctx, st.x, st.y, st.w, st.h, st.w >= st.h);
    } else if (st.kind === 'planter_box') {
      ctx.fillStyle = theme?.curbFace || '#64748B';
      ctx.fillRect(st.x - 4, st.y - 4, st.w + 8, st.h + 8);
      ctx.fillStyle = theme?.curbTop || '#E2E8F0';
      ctx.fillRect(st.x - 2, st.y - 2, st.w + 4, st.h + 4);
      ctx.fillStyle = theme?.grassBase || '#337A37';
      ctx.fillRect(st.x + 2, st.y + 2, st.w - 4, st.h - 4);
    } else if (st.kind === 'neon_strip') {
      const col = st.color || '#38BDF8';
      ctx.fillStyle = '#090D16';
      ctx.fillRect(st.x - 2, st.y - 2, st.w + 4, st.h + 4);
      ctx.fillStyle = col;
      ctx.fillRect(st.x, st.y, st.w, st.h);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(st.x + 2, st.y + 1, Math.max(2, st.w - 4), Math.max(2, st.h - 2));
      materials?.addStaticSurface?.({
        x: st.x,
        y: st.y,
        w: st.w,
        h: st.h,
        layer: 'ground',
        nx: 0,
        ny: 0.35,
        nz: 0.94,
        material: 'neon_emissive',
        emissiveColor: col,
        tint: col,
        emitRadius: 120,
        emitIntensity: 0.42,
      });
    } else if (st.kind === 'railing_h') {
      ctx.fillStyle = 'rgba(9, 13, 22, 0.32)';
      ctx.fillRect(st.x, st.y + 10, st.w, 6);
      ctx.fillStyle = '#090D16';
      ctx.fillRect(st.x, st.y - 2, st.w, 12);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(st.x, st.y, st.w, 4);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(st.x, st.y, st.w, 2);
      for (let rx = st.x; rx <= st.x + st.w - 4; rx += 28) {
        ctx.fillStyle = '#64748B';
        ctx.fillRect(rx, st.y + 2, 4, 10);
      }
    } else if (st.kind === 'wall_25d') {
      const x = Math.round(st.x);
      const y = Math.round(st.y);
      const w = Math.round(st.w);
      const h = Math.round(st.h);
      const style = st.style || 'stone';
      const topCol = st.topColor || (style === 'xianxia_wall' ? '#1E3A5F' : style === 'store' ? '#E2E8F0' : style === 'zoo_fence' ? '#475569' : '#64748B');
      const faceCol = st.wallColor || (style === 'xianxia_wall' ? '#E5DAC4' : style === 'store' ? '#94A3B8' : style === 'zoo_fence' ? '#334155' : '#475569');
      const trimCol = st.trimColor || (style === 'xianxia_wall' ? '#991B1B' : style === 'store' ? '#0284C7' : style === 'zoo_fence' ? '#FACC15' : '#1E293B');
      const faceH = Math.min(26, Math.max(14, Math.round(h * 0.42)));
      const topH = Math.max(8, h - faceH);
      // Ground cast shadow
      ctx.fillStyle = 'rgba(9, 13, 22, 0.34)';
      ctx.fillRect(x + 6, y + h, w + 4, 10);
      // Outer 2.5D silhouette
      ctx.fillStyle = '#090D16';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      // Top 3/4 cap plane
      ctx.fillStyle = topCol;
      ctx.fillRect(x, y, w, topH);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), 2);
      // Front vertical 2.5D wall face
      ctx.fillStyle = faceCol;
      ctx.fillRect(x, y + topH, w, faceH);
      ctx.fillStyle = trimCol;
      ctx.fillRect(x, y + topH, w, 4);
      ctx.fillRect(x, y + h - 4, w, 4);
      if (style === 'zoo_fence') {
        for (let bx = x + 6; bx < x + w - 4; bx += 12) {
          ctx.fillStyle = '#090D16';
          ctx.fillRect(bx, y + 4, 4, h - 8);
          ctx.fillStyle = '#94A3B8';
          ctx.fillRect(bx + 1, y + 4, 2, h - 10);
        }
      } else if (style === 'xianxia_wall') {
        for (let tx = x + 8; tx < x + w - 8; tx += 16) {
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fillRect(tx, y + 2, 2, topH - 4);
        }
      } else {
        for (let mx = x + 16; mx < x + w - 8; mx += 24) {
          ctx.fillStyle = 'rgba(9,13,22,0.18)';
          ctx.fillRect(mx, y + topH + 4, 2, faceH - 8);
        }
      }
      stampObstacles.push({
        id: `wall25d_${x}_${y}`,
        kind: 'wall_25d',
        x: x + w * 0.5,
        y: y + h * 0.5,
        w,
        h,
        height: 44,
        occludeH: 36,
        invisible: true,
      });
    } else if (st.kind === 'archway_25d') {
      const x = Math.round(st.x);
      const y = Math.round(st.y);
      const w = Math.round(st.w || 40);
      const h = Math.round(st.h || 220);
      const pillarH = 44;
      const col = st.color || (st.style === 'xianxia_gate' ? '#991B1B' : st.style === 'zoo_gate' ? '#15803D' : '#334155');
      const gold = st.gold || '#FACC15';
      const drawPillar = (py) => {
        ctx.fillStyle = 'rgba(9, 13, 22, 0.35)';
        ctx.fillRect(x + 4, py + pillarH, w + 4, 8);
        ctx.fillStyle = '#090D16';
        ctx.fillRect(x - 2, py - 2, w + 4, pillarH + 4);
        ctx.fillStyle = col;
        ctx.fillRect(x, py, w, pillarH);
        ctx.fillStyle = gold;
        ctx.fillRect(x, py, w, 6);
        ctx.fillRect(x, py + pillarH - 6, w, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(x + 4, py + 8, 6, pillarH - 16);
        stampObstacles.push({
          id: `arch_pillar_${x}_${py}`,
          kind: 'arch_pillar',
          x: x + w * 0.5,
          y: py + pillarH * 0.5,
          w,
          h: pillarH,
          height: 54,
          occludeH: 48,
          invisible: true,
        });
      };
      drawPillar(y);
      drawPillar(y + h - pillarH);
      // Subtle floor threshold between pillars
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.fillRect(x + 6, y + pillarH, Math.max(4, w - 12), h - pillarH * 2);
      extraLights.push({ x: x + w * 0.5, y: y + pillarH * 0.5, r: 140, color: gold, intensity: 0.65 });
      extraLights.push({ x: x + w * 0.5, y: y + h - pillarH * 0.5, r: 140, color: gold, intensity: 0.65 });
    } else if (st.kind === 'zone_chevron') {
      const col = st.color || '#FACC15';
      ctx.save();
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.42;
      for (let i = 0; i < 3; i++) {
        const cx = Math.round(st.x + i * 24);
        const cy = Math.round(st.y);
        ctx.fillRect(cx, cy - 10, 6, 4);
        ctx.fillRect(cx + 4, cy - 6, 6, 4);
        ctx.fillRect(cx + 8, cy - 2, 6, 4);
        ctx.fillRect(cx + 4, cy + 2, 6, 4);
        ctx.fillRect(cx, cy + 6, 6, 4);
      }
      ctx.restore();
    }
  }

  /** Greedily merges matching IntGrid cells into maximal rectangles (for Foliage & Collisions) */
  _extractContiguousZones(grid, targetTerrain, minRow = 0) {
    const rows = grid.length;
    const cols = grid[0].length;
    const visited = Array.from({ length: rows }, () => new Uint8Array(cols));
    const zones = [];
    for (let r = minRow; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (visited[r][c] || grid[r][c] !== targetTerrain) continue;
        let w = 0;
        while (c + w < cols && !visited[r][c + w] && grid[r][c + w] === targetTerrain) w++;
        let h = 1;
        outer: while (r + h < rows) {
          for (let dx = 0; dx < w; dx++) {
            if (visited[r + h][c + dx] || grid[r + h][c + dx] !== targetTerrain) break outer;
          }
          h++;
        }
        for (let dy = 0; dy < h; dy++) {
          for (let dx = 0; dx < w; dx++) visited[r + dy][c + dx] = 1;
        }
        zones.push({ c, r, w, h });
      }
    }
    return zones;
  }

  _extractSolidZones(grid, bridgeCells, resolveProfile) {
    const rows = grid.length;
    const cols = grid[0].length;
    const isSolid = (c, r) => {
      if (bridgeCells.has(`${c},${r}`)) return false;
      return Boolean(resolveProfile(grid[r][c]).solid);
    };
    const visited = Array.from({ length: rows }, () => new Uint8Array(cols));
    const zones = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (visited[r][c] || !isSolid(c, r)) continue;
        const t = grid[r][c];
        let w = 0;
        while (c + w < cols && !visited[r][c + w] && isSolid(c + w, r) && grid[r][c + w] === t) w++;
        let h = 1;
        outer: while (r + h < rows) {
          for (let dx = 0; dx < w; dx++) {
            if (visited[r + h][c + dx] || !isSolid(c + dx, r + h) || grid[r + h][c + dx] !== t) break outer;
          }
          h++;
        }
        for (let dy = 0; dy < h; dy++) {
          for (let dx = 0; dx < w; dx++) visited[r + dy][c + dx] = 1;
        }
        zones.push({ c, r, w, h, t });
      }
    }
    return zones;
  }
}
