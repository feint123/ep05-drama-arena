import { hashStringToSeed, createRNG } from '../core/SeededRNG.5c4c471a.js';

export const ARENA_BIOMES = [
  {
    id: 'neon_server',
    name: '午夜机房',
    kicker: 'BIOME 01 // SERVER BAY',
    desc: '经典蓝粉赛博服务器阵，地形均衡，加速带密集',
    floorBase: '#090F1E',
    floorAlt: '#0D162B',
    gridColor: 'rgba(35, 173, 229, 0.14)',
    gridAccent: 'rgba(251, 114, 153, 0.18)',
    borderColor: '#23ADE5',
    ambientDarkness: 0.34,
    visionRadius: 430,
    lightColor: '#38BDF8',
    secondaryLight: '#FB7299',
    obstacleLabelPrefix: 'SRV',
    obstacleBody: '#162038',
    obstacleTrim: '#23ADE5',
    trapWeights: { poison_vent: 0.3, emp_coil: 0.4, magma_crack: 0.3 },
    patchColor: 'rgba(35, 173, 229, 0.10)',
  },
  {
    id: 'toxic_swamp',
    name: '毒奶下水道',
    kicker: 'BIOME 02 // TOXIC SEWER',
    desc: '酸绿毒雾弥漫，毒气喷口与污渍陷阱高发',
    floorBase: '#081515',
    floorAlt: '#0C201F',
    gridColor: 'rgba(52, 211, 153, 0.14)',
    gridAccent: 'rgba(168, 85, 247, 0.18)',
    borderColor: '#34D399',
    ambientDarkness: 0.46,
    visionRadius: 385,
    lightColor: '#34D399',
    secondaryLight: '#C084FC',
    obstacleLabelPrefix: 'VAT',
    obstacleBody: '#132A27',
    obstacleTrim: '#34D399',
    trapWeights: { poison_vent: 0.58, emp_coil: 0.22, magma_crack: 0.2 },
    patchColor: 'rgba(52, 211, 153, 0.13)',
  },
  {
    id: 'lava_studio',
    name: '红温演播厅',
    kicker: 'BIOME 03 // OVERHEAT STAGE',
    desc: '地面岩浆裂隙涌动，高压灼烧与炽热火光交织',
    floorBase: '#180B0F',
    floorAlt: '#241016',
    gridColor: 'rgba(251, 146, 60, 0.15)',
    gridAccent: 'rgba(244, 63, 94, 0.20)',
    borderColor: '#FB923C',
    ambientDarkness: 0.40,
    visionRadius: 405,
    lightColor: '#FB923C',
    secondaryLight: '#F43F5E',
    obstacleLabelPrefix: 'AMP',
    obstacleBody: '#2D151B',
    obstacleTrim: '#FB923C',
    trapWeights: { poison_vent: 0.18, emp_coil: 0.24, magma_crack: 0.58 },
    patchColor: 'rgba(251, 146, 60, 0.14)',
  },
  {
    id: 'glitch_abyss',
    name: '404 暗网迷雾',
    kicker: 'BIOME 04 // DARKNET FOG',
    desc: '能见度极低的暗网深渊，霓虹灯塔与高压电塔林立',
    floorBase: '#060712',
    floorAlt: '#0D0E22',
    gridColor: 'rgba(139, 92, 246, 0.15)',
    gridAccent: 'rgba(34, 211, 238, 0.18)',
    borderColor: '#A78BFA',
    ambientDarkness: 0.62,
    visionRadius: 345,
    lightColor: '#A78BFA',
    secondaryLight: '#22D3EE',
    obstacleLabelPrefix: '404',
    obstacleBody: '#171530',
    obstacleTrim: '#A78BFA',
    trapWeights: { poison_vent: 0.22, emp_coil: 0.56, magma_crack: 0.22 },
    patchColor: 'rgba(139, 92, 246, 0.14)',
  },
  {
    id: 'lantern_fair',
    name: '元宵花灯庙会',
    kicker: 'FESTIVAL // LANTERN FAIR',
    desc: '朱红鎏金古街青石板，水乡石桥与满城花灯交辉，元宵限定地图',
    festivalOnly: true,
    floorBase: '#190D14',
    floorAlt: '#24121C',
    gridColor: 'rgba(250, 204, 21, 0.14)',
    gridAccent: 'rgba(239, 68, 68, 0.24)',
    borderColor: '#FACC15',
    ambientDarkness: 0.28,
    visionRadius: 460,
    lightColor: '#F59E0B',
    secondaryLight: '#EF4444',
    obstacleLabelPrefix: '灯',
    obstacleBody: '#3A1118',
    obstacleTrim: '#FACC15',
    trapWeights: { poison_vent: 0.15, emp_coil: 0.35, magma_crack: 0.5 },
    patchColor: 'rgba(245, 158, 11, 0.13)',
  },
];

/**
 * 6 Non-Rectangular Procedural Terrain Archetypes
 * Inspired by Nuclear Throne (multi-walker carving), rot.js (Cellular Automata),
 * and Brogue / Enter the Gungeon (architectural courtyards & bridge chasms).
 * Cell encoding: 0 = void / canal water (impassable), 1 = walkable floor, 2 = bridge deck.
 */
export const TERRAIN_ARCHETYPES = [
  { id: 'octagonal_plaza', name: '八角中庭' },
  { id: 'cross_citadel', name: '十字回廊' },
  { id: 'twin_bridges', name: '双岛连桥' },
  { id: 'ring_colosseum', name: '环形斗兽场' },
  { id: 'drunken_cavern', name: '多行者裂谷' },
  { id: 'courtyard_chambers', name: '多厅院落' },
];

function makeArenaSeedLabel() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let s = '';
  for (let i = 0; i < 4; i++) {
    s += chars[Math.floor(Math.random() * chars.length)];
  }
  return `MAP-${s}`;
}

function pickWeighted(rng, weights) {
  const entries = Object.entries(weights);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = rng() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return entries[0][0];
}

/**
 * Carve one of 6 distinct non-rectangular walkable terrain grids (cols x rows).
 * Guarantees center spawn safety zone and 100% single-component connectivity via BFS pruning.
 */
function buildWalkableTerrainGrid(rng, cols, rows, shapeId = '') {
  const shape =
    (shapeId && TERRAIN_ARCHETYPES.find((t) => t.id === shapeId)) ||
    TERRAIN_ARCHETYPES[Math.floor(rng() * TERRAIN_ARCHETYPES.length)];

  const grid = Array.from({ length: rows }, () => Array(cols).fill(0));
  const cx = (cols - 1) * 0.5;
  const cy = (rows - 1) * 0.5;
  const setCell = (x, y, val = 1) => {
    if (x >= 1 && x < cols - 1 && y >= 1 && y < rows - 1) {
      grid[y][x] = val;
    }
  };
  const fillRect = (x0, y0, x1, y1, val = 1) => {
    for (let y = Math.max(1, y0); y <= Math.min(rows - 2, y1); y++) {
      for (let x = Math.max(1, x0); x <= Math.min(cols - 2, x1); x++) {
        grid[y][x] = val;
      }
    }
  };

  const rx = cols * 0.5;
  const ry = rows * 0.5;
  const sc = (frac) => Math.round(cols * frac);
  const sr = (frac) => Math.round(rows * frac);

  if (shape.id === 'octagonal_plaza') {
    const cut = Math.round(cols * (0.20 + rng() * 0.05));
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const dx = Math.abs(x - cx);
        const dy = Math.abs(y - cy);
        if (dx + dy <= cols - 2 - cut) {
          grid[y][x] = 1;
        }
      }
    }
    // Carve 4 ornamental cardinal alcoves for silhouette variety
    if (rng() < 0.55) {
      const a0 = Math.floor(cx - cols * 0.08);
      const a1 = Math.ceil(cx + cols * 0.08);
      const depth = Math.max(2, Math.round(cols * 0.06));
      fillRect(a0, 1, a1, depth, 1);
      fillRect(a0, rows - 1 - depth, a1, rows - 2, 1);
      fillRect(1, a0, depth, a1, 1);
      fillRect(cols - 1 - depth, a0, cols - 2, a1, 1);
    }
  } else if (shape.id === 'cross_citadel') {
    // Classic wide cross citadel + generous central octagonal hall spanning full world
    const armHalf = Math.max(5, Math.round(cols * 0.20));
    const hubHalf = Math.max(7, Math.round(cols * 0.30));
    fillRect(Math.floor(cx - armHalf), 1, Math.ceil(cx + armHalf), rows - 2, 1);
    fillRect(1, Math.floor(cy - armHalf), cols - 2, Math.ceil(cy + armHalf), 1);
    fillRect(Math.floor(cx - hubHalf), Math.floor(cy - hubHalf), Math.ceil(cx + hubHalf), Math.ceil(cy + hubHalf), 1);
  } else if (shape.id === 'twin_bridges') {
    const verticalCanal = rng() < 0.55;
    const canalHalf = Math.max(2, Math.round(cols * 0.065));
    const bridgeHalf = Math.max(2, Math.round(cols * 0.07));
    if (verticalCanal) {
      // West & East mega-islands separated by a central canal, linked by 3 wide bridges
      fillRect(1, 2, Math.floor(cx - canalHalf - 1), rows - 3, 1);
      fillRect(Math.ceil(cx + canalHalf + 1), 2, cols - 2, rows - 3, 1);
      const bx0 = Math.floor(cx - canalHalf);
      const bx1 = Math.ceil(cx + canalHalf);
      fillRect(bx0, Math.floor(cy - bridgeHalf), bx1, Math.ceil(cy + bridgeHalf), 2);
      fillRect(bx0, sr(0.14), bx1, sr(0.14) + bridgeHalf * 2, 2);
      fillRect(bx0, rows - 1 - sr(0.14) - bridgeHalf * 2, bx1, rows - 1 - sr(0.14), 2);
    } else {
      // North & South mega-islands linked by 3 wide bridges
      fillRect(2, 1, cols - 3, Math.floor(cy - canalHalf - 1), 1);
      fillRect(2, Math.ceil(cy + canalHalf + 1), cols - 3, rows - 2, 1);
      const by0 = Math.floor(cy - canalHalf);
      const by1 = Math.ceil(cy + canalHalf);
      fillRect(Math.floor(cx - bridgeHalf), by0, Math.ceil(cx + bridgeHalf), by1, 2);
      fillRect(sc(0.14), by0, sc(0.14) + bridgeHalf * 2, by1, 2);
      fillRect(cols - 1 - sc(0.14) - bridgeHalf * 2, by0, cols - 1 - sc(0.14), by1, 2);
    }
  } else if (shape.id === 'ring_colosseum') {
    // Full-scale rounded arena with 4 symmetric moat/abyss pools around mid-ring
    const maxR = rx * 0.92;
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= maxR) {
          grid[y][x] = 1;
        }
      }
    }
    const pOff = Math.round(cols * 0.24);
    const pRad = Math.max(2, Math.round(cols * 0.08));
    const pools = [
      [Math.round(cx - pOff - pRad), Math.round(cy - pOff - pRad), Math.round(cx - pOff + pRad), Math.round(cy - pOff + pRad)],
      [Math.round(cx + pOff - pRad), Math.round(cy - pOff - pRad), Math.round(cx + pOff + pRad), Math.round(cy - pOff + pRad)],
      [Math.round(cx - pOff - pRad), Math.round(cy + pOff - pRad), Math.round(cx - pOff + pRad), Math.round(cy + pOff + pRad)],
      [Math.round(cx + pOff - pRad), Math.round(cy + pOff - pRad), Math.round(cx + pOff + pRad), Math.round(cy + pOff + pRad)],
    ];
    for (const [x0, y0, x1, y1] of pools) {
      fillRect(x0, y0, x1, y1, 0);
    }
  } else if (shape.id === 'drunken_cavern') {
    // Nuclear Throne inspired multi-walker carving scaled cleanly to full cols x rows
    const hubR = Math.max(4, Math.round(cols * 0.16));
    fillRect(Math.floor(cx - hubR), Math.floor(cy - hubR), Math.ceil(cx + hubR), Math.ceil(cy + hubR), 1);
    const midX = Math.floor(cx);
    const midY = Math.floor(cy);
    const walkers = [
      { x: midX, y: midY, biasX: 1, biasY: 1 },
      { x: midX, y: midY, biasX: -1, biasY: 1 },
      { x: midX, y: midY, biasX: 1, biasY: -1 },
      { x: midX, y: midY, biasX: -1, biasY: -1 },
    ];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const brush = cols >= 48 ? 3 : 2;
    let carved = (hubR * 2 + 1) * (hubR * 2 + 1);
    const target = Math.floor(cols * rows * (0.58 + rng() * 0.08));
    const maxSteps = Math.max(640, cols * rows * 2);
    for (let step = 0; step < maxSteps && carved < target; step++) {
      for (const w of walkers) {
        let dx, dy;
        if (rng() < 0.22) {
          dx = rng() < 0.5 ? w.biasX : 0;
          dy = dx === 0 ? w.biasY : 0;
        } else {
          [dx, dy] = dirs[Math.floor(rng() * 4)];
        }
        w.x = Math.max(2, Math.min(cols - 2 - brush, w.x + dx * (cols >= 48 ? 2 : 1)));
        w.y = Math.max(2, Math.min(rows - 2 - brush, w.y + dy * (cols >= 48 ? 2 : 1)));
        for (let by = 0; by < brush; by++) {
          for (let bx = 0; bx < brush; bx++) {
            const tx = Math.min(cols - 2, w.x + bx);
            const ty = Math.min(rows - 2, w.y + by);
            if (grid[ty][tx] === 0) {
              grid[ty][tx] = 1;
              carved++;
            }
          }
        }
      }
    }
    // 2 passes of cellular smoothing to eliminate jagged 1-tile spikes
    for (let pass = 0; pass < 2; pass++) {
      const next = grid.map((r) => r.slice());
      for (let y = 2; y < rows - 2; y++) {
        for (let x = 2; x < cols - 2; x++) {
          let n = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              if (grid[y + dy][x + dx] > 0) n++;
            }
          }
          if (grid[y][x] === 0 && n >= 5) next[y][x] = 1;
          else if (grid[y][x] > 0 && n <= 2) next[y][x] = 0;
        }
      }
      for (let y = 0; y < rows; y++) grid[y] = next[y];
    }
  } else {
    // courtyard_chambers: central hall + 4 expansive wing chambers linked by wide corridors & outer bridges
    const hubR = Math.max(4, Math.round(cols * 0.16));
    const corrHalf = Math.max(2, Math.round(cols * 0.065));
    fillRect(Math.floor(cx - hubR), Math.floor(cy - hubR), Math.ceil(cx + hubR), Math.ceil(cy + hubR), 1);
    const wingOff = Math.round(cols * 0.30);
    const wingCenters = [
      { x: Math.round(cx - wingOff), y: Math.round(cy - wingOff) },
      { x: Math.round(cx + wingOff), y: Math.round(cy - wingOff) },
      { x: Math.round(cx - wingOff), y: Math.round(cy + wingOff) },
      { x: Math.round(cx + wingOff), y: Math.round(cy + wingOff) },
    ];
    for (const wc of wingCenters) {
      const rw = Math.max(4, Math.round(cols * (0.14 + rng() * 0.03)));
      const rh = Math.max(4, Math.round(rows * (0.14 + rng() * 0.03)));
      fillRect(wc.x - rw, wc.y - rh, wc.x + rw, wc.y + rh, 1);
      // Connect wing to central hall via wide L-corridors
      const xMin = Math.min(wc.x, Math.floor(cx));
      const xMax = Math.max(wc.x, Math.ceil(cx));
      const yMin = Math.min(wc.y, Math.floor(cy));
      const yMax = Math.max(wc.y, Math.ceil(cy));
      fillRect(xMin, wc.y - corrHalf, xMax, wc.y + corrHalf, 1);
      fillRect(Math.floor(cx - corrHalf), yMin, Math.ceil(cx + corrHalf), yMax, 1);
    }
    // Outer perimeter bridges linking adjacent quadrant wings for smooth looping
    fillRect(Math.round(cx - wingOff - corrHalf), Math.floor(cy - corrHalf), Math.round(cx - wingOff + corrHalf), Math.ceil(cy + corrHalf), 2);
    fillRect(Math.round(cx + wingOff - corrHalf), Math.floor(cy - corrHalf), Math.round(cx + wingOff + corrHalf), Math.ceil(cy + corrHalf), 2);
    fillRect(Math.floor(cx - corrHalf), Math.round(cy - wingOff - corrHalf), Math.ceil(cx + corrHalf), Math.round(cy - wingOff + corrHalf), 2);
    fillRect(Math.floor(cx - corrHalf), Math.round(cy + wingOff - corrHalf), Math.ceil(cx + corrHalf), Math.round(cy + wingOff + corrHalf), 2);
  }

  // Always guarantee safe central spawn plaza (at least 6x6 around center)
  const safeR = cols >= 48 ? 3 : 1.5;
  for (let y = Math.floor(cy - safeR); y <= Math.ceil(cy + safeR); y++) {
    for (let x = Math.floor(cx - safeR); x <= Math.ceil(cx + safeR); x++) {
      if (grid[y][x] === 0) setCell(x, y, 1);
    }
  }

  // BFS Flood-Fill from center: prune any disconnected pockets so 100% of walkable cells are reachable
  const startX = Math.floor(cols / 2);
  const startY = Math.floor(rows / 2);
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const queue = [[startX, startY]];
  visited[startY][startX] = true;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      if (visited[ny][nx] || grid[ny][nx] === 0) continue;
      visited[ny][nx] = true;
      queue.push([nx, ny]);
    }
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!visited[y][x]) grid[y][x] = 0;
    }
  }

  return { shape, walkableGrid: grid };
}

/**
 * Bridson's Fast Poisson-Disc Sampling (deterministic blue-noise spatial distribution)
 */
function bridsonPoissonDisc(rng, halfExtent, minDist, k = 24, filterFn = null) {
  const cellSize = minDist / Math.SQRT2;
  const width = halfExtent * 2;
  const gridN = Math.ceil(width / cellSize);
  const grid = new Int32Array(gridN * gridN).fill(-1);
  const points = [];
  const active = [];

  const toGrid = (v) => Math.floor((v + halfExtent) / cellSize);
  const fits = (x, y) => {
    if (Math.abs(x) > halfExtent || Math.abs(y) > halfExtent) return false;
    if (filterFn && !filterFn(x, y)) return false;
    const gx = toGrid(x);
    const gy = toGrid(y);
    const r = 2;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || nx >= gridN || ny < 0 || ny >= gridN) continue;
        const idx = grid[ny * gridN + nx];
        if (idx >= 0) {
          const p = points[idx];
          if (Math.hypot(x - p.x, y - p.y) < minDist) return false;
        }
      }
    }
    return true;
  };

  for (let attempt = 0; attempt < 90; attempt++) {
    const sx = (rng() * 2 - 1) * halfExtent;
    const sy = (rng() * 2 - 1) * halfExtent;
    if (fits(sx, sy)) {
      const p = { x: Math.round(sx), y: Math.round(sy) };
      points.push(p);
      active.push(0);
      grid[toGrid(sy) * gridN + toGrid(sx)] = 0;
      break;
    }
  }

  while (active.length > 0 && points.length < 260) {
    const randIdx = Math.floor(rng() * active.length);
    const base = points[active[randIdx]];
    let found = false;
    for (let i = 0; i < k; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = minDist * (1 + rng());
      const nx = base.x + Math.cos(ang) * dist;
      const ny = base.y + Math.sin(ang) * dist;
      if (fits(nx, ny)) {
        const idx = points.length;
        const p = { x: Math.round(nx), y: Math.round(ny) };
        points.push(p);
        active.push(idx);
        const gx = toGrid(nx);
        const gy = toGrid(ny);
        if (gx >= 0 && gx < gridN && gy >= 0 && gy < gridN) {
          grid[gy * gridN + gx] = idx;
        }
        found = true;
        break;
      }
    }
    if (!found) active.splice(randIdx, 1);
  }
  return points;
}

/**
 * BFS Flood-Fill Connectivity Verifier combining terrain walkableGrid + solid obstacles:
 * Guarantees 100% of walkable cells remain reachable from spawn (0,0) with zero trapped pockets.
 */
function verifyArenaConnectivity(walkableGrid, obstacles, arenaHalf, cols = 24, rows = 24) {
  const cellSize = (arenaHalf * 2) / cols;
  const blocked = Array.from({ length: rows }, (_, gy) =>
    Array.from({ length: cols }, (_, gx) => walkableGrid[gy][gx] === 0)
  );
  const pad = 26;

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      if (blocked[gy][gx]) continue;
      const wx = -arenaHalf + (gx + 0.5) * cellSize;
      const wy = -arenaHalf + (gy + 0.5) * cellSize;
      for (const o of obstacles) {
        if (wx >= o.x - pad && wx <= o.x + o.w + pad && wy >= o.y - pad && wy <= o.y + o.h + pad) {
          blocked[gy][gx] = true;
          break;
        }
      }
    }
  }

  const startX = Math.floor(cols / 2);
  const startY = Math.floor(rows / 2);
  if (blocked[startY][startX]) return false;

  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const queue = [[startX, startY]];
  visited[startY][startX] = true;
  let reached = 0;
  let totalOpen = 0;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!blocked[y][x]) totalOpen++;
    }
  }

  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length > 0) {
    const [cx, cy] = queue.shift();
    reached++;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      if (blocked[ny][nx] || visited[ny][nx]) continue;
      visited[ny][nx] = true;
      queue.push([nx, ny]);
    }
  }

  return totalOpen > 0 && reached === totalOpen;
}

/**
 * Hybrid Procedural Arena Generator (v3.0):
 * 1. 6 Non-Rectangular Terrain Archetypes (Nuclear Throne Multi-Walker, rot.js Cellular Automata,
 *    Octagonal Plaza, Cross Citadel, Twin Bridges, Ring Colosseum, Multi-Chamber Courtyard)
 * 2. Strict Spatial Occupancy Registry (AABB + Circle footprint separation) -> ZERO overlapping props
 * 3. BFS Flood-Fill connectivity guarantee on walkableGrid + obstacles
 * 4. Bridson's Fast Poisson-Disc Sampling for even blue-noise distribution
 */
export function generateProceduralArena({
  arenaHalf = 960,
  seedLabel = '',
  seed = '',
  biomeId = '',
  shapeId = '',
} = {}) {
  const finalSeed = seedLabel || seed || makeArenaSeedLabel();
  const rngHandle = createRNG(hashStringToSeed(finalSeed));
  const rng = typeof rngHandle === 'function' ? rngHandle : () => rngHandle.next();
  const regularBiomes = ARENA_BIOMES.filter((b) => !b.festivalOnly);
  const rawBiome =
    (biomeId && ARENA_BIOMES.find((b) => b.id === biomeId)) ||
    regularBiomes[Math.floor(rng() * regularBiomes.length)];
  const biome = {
    ...rawBiome,
    floorA: rawBiome.floorBase,
    floorB: rawBiome.floorAlt,
    grid: rawBiome.gridColor,
    accent: rawBiome.borderColor,
    patchBorder: rawBiome.gridAccent,
    subtitle: rawBiome.desc,
  };

  // Scale grid cleanly with arenaHalf: 2048 -> 64x64 exact 64px tiles (8x8 per 512px chunk)
  const cols = arenaHalf >= 1800 ? 64 : 24;
  const rows = cols;
  const cellSize = (arenaHalf * 2) / cols;

  // 1. Build non-rectangular walkable terrain mask
  const { shape: terrainShape, walkableGrid } = buildWalkableTerrainGrid(rng, cols, rows, shapeId);

  const worldToCell = (wx, wy) => ({
    gx: Math.floor((wx + arenaHalf) / cellSize),
    gy: Math.floor((wy + arenaHalf) / cellSize),
  });

  // Check that an AABB footprint [x-hw, x+hw] x [y-hh, y+hh] lies completely inside walkable floor tiles
  // (allowBridge = false keeps large props off narrow bridges!)
  const isFootprintWalkable = (x, y, hw, hh, edgePad = 14, allowBridge = false) => {
    const minX = x - hw - edgePad;
    const maxX = x + hw + edgePad;
    const minY = y - hh - edgePad;
    const maxY = y + hh + edgePad;
    if (minX < -arenaHalf + 24 || maxX > arenaHalf - 24 || minY < -arenaHalf + 24 || maxY > arenaHalf - 24) {
      return false;
    }
    const c0 = worldToCell(minX, minY);
    const c1 = worldToCell(maxX, maxY);
    for (let gy = c0.gy; gy <= c1.gy; gy++) {
      for (let gx = c0.gx; gx <= c1.gx; gx++) {
        if (gx < 0 || gx >= cols || gy < 0 || gy >= rows) return false;
        const cell = walkableGrid[gy][gx];
        if (cell === 0) return false;
        if (!allowBridge && cell === 2) return false;
      }
    }
    return true;
  };

  // 2. Cellular Automata floor detail patches (only inside walkable cells)
  let patchGrid = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => (rng() < 0.40 ? 1 : 0))
  );
  for (let pass = 0; pass < 2; pass++) {
    const next = Array.from({ length: rows }, () => Array(cols).fill(0));
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            n += (nx < 0 || nx >= cols || ny < 0 || ny >= rows) ? 0 : patchGrid[ny][nx];
          }
        }
        next[y][x] = patchGrid[y][x] ? (n >= 4 ? 1 : 0) : n >= 5 ? 1 : 0;
      }
    }
    patchGrid = next;
  }

  const floorPatches = [];
  const quadrantCandidates = [[], [], [], []];
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      if (walkableGrid[gy][gx] !== 1) continue;
      const wx = -arenaHalf + (gx + 0.5) * cellSize;
      const wy = -arenaHalf + (gy + 0.5) * cellSize;
      const distCenter = Math.hypot(wx, wy);
      if (distCenter < 220) continue;
      if (patchGrid[gy][gx] === 1) {
        floorPatches.push({
          x: wx - cellSize * 0.5,
          y: wy - cellSize * 0.5,
          w: cellSize,
          h: cellSize,
          kind: (gx + gy) % 3 === 0 ? 'grate' : 'zone',
        });
      }
      const onCrossHighway = Math.abs(wx) < 92 || Math.abs(wy) < 92;
      if (!onCrossHighway && distCenter > 290 && distCenter < arenaHalf - 160) {
        const qIdx = (wx >= 0 ? 1 : 0) + (wy >= 0 ? 2 : 0);
        quadrantCandidates[qIdx].push({ wx, wy, gx, gy });
      }
    }
  }

  for (const list of quadrantCandidates) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }

  // 3. Unified Spatial Occupancy Registry (prevents ANY two map elements from overlapping!)
  // Every entry: { kind, x, y, hw, hh, pad } (x, y = center)
  const placedFootprints = [
    // Reserve center spawn safe circle so nothing spawns on top of the player
    { kind: 'spawn', x: 0, y: 0, hw: 175, hh: 175, pad: 12 },
  ];

  const overlapsPlaced = (x, y, hw, hh, pad = 18) => {
    for (let i = 0; i < placedFootprints.length; i++) {
      const fp = placedFootprints[i];
      const gap = Math.max(pad, fp.pad);
      if (
        Math.abs(x - fp.x) < hw + fp.hw + gap &&
        Math.abs(y - fp.y) < hh + fp.hh + gap
      ) {
        return true;
      }
    }
    return false;
  };

  const reserveFootprint = (kind, x, y, hw, hh, pad = 18) => {
    placedFootprints.push({ kind, x, y, hw, hh, pad });
  };

  // 4. 4-Quadrant Balanced Obstacle Placement + BFS Connectivity Verification
  const obstacles = [];
  const tryPlaceObstacle = (wx, wy) => {
    const isWide = rng() < 0.55;
    const w = isWide ? 112 + Math.floor(rng() * 24) : 64 + Math.floor(rng() * 16);
    const h = isWide ? 56 + Math.floor(rng() * 14) : 104 + Math.floor(rng() * 24);
    const cx = Math.round(wx);
    const cy = Math.round(wy);
    const hw = w * 0.5;
    const hh = h * 0.5;
    const ox = Math.round(cx - hw);
    const oy = Math.round(cy - hh);
    if (ox < 84 && ox + w > -84) return false;
    if (oy < 84 && oy + h > -84) return false;
    // Must sit firmly on walkable floor with plenty of kiting margin around void edges
    if (!isFootprintWalkable(cx, cy, hw, hh, 56, false)) return false;
    // Must not overlap existing obstacles (wide kiting gap) or spawn
    if (overlapsPlaced(cx, cy, hw, hh, 110)) return false;

    const cand = {
      x: ox,
      y: oy,
      w,
      h,
      label: `${biome.obstacleLabelPrefix}-0${obstacles.length + 1}`,
      trim: biome.obstacleTrim,
      body: biome.obstacleBody,
    };
    obstacles.push(cand);
    if (!verifyArenaConnectivity(walkableGrid, obstacles, arenaHalf, cols, rows)) {
      obstacles.pop();
      return false;
    }
    reserveFootprint('obstacle', cx, cy, hw, hh, 44);
    return true;
  };

  for (let q = 0; q < 4; q++) {
    for (const c of quadrantCandidates[q]) {
      if (tryPlaceObstacle(c.wx, c.wy)) break;
    }
  }
  const areaScale = Math.max(1, Math.min(2.4, arenaHalf / 960));
  const extraTarget = Math.round((5 + Math.floor(rng() * 2)) * areaScale);
  for (let pass = 0; pass < 3 && obstacles.length < extraTarget; pass++) {
    for (let q = 0; q < 4 && obstacles.length < extraTarget; q++) {
      for (const c of quadrantCandidates[q]) {
        if (tryPlaceObstacle(c.wx, c.wy)) break;
      }
    }
  }

  // 5. Bridson's Fast Poisson-Disc Sampling pool strictly inside walkable terrain
  const poissonPool = bridsonPoissonDisc(rng, arenaHalf - 85, 130, 26, (x, y) =>
    isFootprintWalkable(x, y, 24, 24, 18, false) && !overlapsPlaced(x, y, 24, 24, 16)
  );
  for (let i = poissonPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [poissonPool[i], poissonPool[j]] = [poissonPool[j], poissonPool[i]];
  }

  // Unified non-overlapping spot finder using true (hw, hh) footprint + edge clearance
  const takeNonOverlappingSpot = ({
    hw = 32,
    hh = 32,
    pad = 22,
    edgePad = 24,
    minR = 205,
    maxR = arenaHalf - 90,
    preferQuadrant = -1,
    allowBridge = false,
  } = {}) => {
    // Pass 1: Poisson-disc blue-noise pool
    for (let i = 0; i < poissonPool.length; i++) {
      const pt = poissonPool[i];
      const d = Math.hypot(pt.x, pt.y);
      if (d < minR || d > maxR) continue;
      if (preferQuadrant >= 0) {
        const q = (pt.x >= 0 ? 1 : 0) + (pt.y >= 0 ? 2 : 0);
        if (q !== preferQuadrant) continue;
      }
      if (!isFootprintWalkable(pt.x, pt.y, hw, hh, edgePad, allowBridge)) continue;
      if (overlapsPlaced(pt.x, pt.y, hw, hh, pad)) continue;
      poissonPool.splice(i, 1);
      return pt;
    }
    // Pass 2: Deterministic fallback sampling inside walkable terrain
    for (let t = 0; t < 110; t++) {
      const ang = rng() * Math.PI * 2;
      const dist = minR + rng() * Math.max(20, maxR - minR);
      const x = Math.round(Math.cos(ang) * dist);
      const y = Math.round(Math.sin(ang) * dist);
      if (preferQuadrant >= 0 && t < 55) {
        const q = (x >= 0 ? 1 : 0) + (y >= 0 ? 2 : 0);
        if (q !== preferQuadrant) continue;
      }
      if (!isFootprintWalkable(x, y, hw, hh, edgePad, allowBridge)) continue;
      if (overlapsPlaced(x, y, hw, hh, pad)) continue;
      return { x, y };
    }
    return null;
  };

  // 6. Tangential Boost Pads (up to 4 pads, strictly non-overlapping & inside walkable terrain)
  const boostPads = [];
  const padAnchors = [
    { x: 0, y: -540, dx: 1, dy: 0 },
    { x: 540, y: 0, dx: 0, dy: 1 },
    { x: 0, y: 540, dx: -1, dy: 0 },
    { x: -540, y: 0, dx: 0, dy: -1 },
  ];
  for (let i = 0; i < padAnchors.length; i++) {
    const a = padAnchors[i];
    const horiz = Math.abs(a.dx) > 0;
    const w = horiz ? 136 : 52;
    const h = horiz ? 52 : 136;
    const hw = w * 0.5;
    const hh = h * 0.5;
    let sx = a.x + Math.round((rng() - 0.5) * 80);
    let sy = a.y + Math.round((rng() - 0.5) * 80);
    if (!isFootprintWalkable(sx, sy, hw, hh, 24, false) || overlapsPlaced(sx, sy, hw, hh, 28)) {
      const alt = takeNonOverlappingSpot({ hw, hh, pad: 28, edgePad: 24, minR: 260, maxR: arenaHalf - 110, preferQuadrant: i });
      if (!alt) continue;
      sx = alt.x;
      sy = alt.y;
    }
    reserveFootprint('boost_pad', sx, sy, hw, hh, 26);
    boostPads.push({
      x: sx - hw,
      y: sy - hh,
      w,
      h,
      dx: a.dx,
      dy: a.dy,
    });
  }

  // 7. Charge Stations (true SurvivorEngine radius = 62 -> reserve hw=64, hh=64)
  const chargeStations = [];
  const stationCount = 2 + (rng() < 0.45 ? 1 : 0);
  for (let i = 0; i < stationCount; i++) {
    const spot = takeNonOverlappingSpot({ hw: 62, hh: 62, pad: 32, edgePad: 28, minR: 260, maxR: arenaHalf - 120, preferQuadrant: i % 4 });
    if (!spot) continue;
    reserveFootprint('charge_station', spot.x, spot.y, 62, 62, 30);
    chargeStations.push({
      x: spot.x,
      y: spot.y,
      r: 62,
      cooldown: 0,
      pulse: rng() * Math.PI * 2,
    });
  }

  // 8. Interactive Elemental Traps (r = 68..76 -> reserve true radius + padding)
  const traps = [];
  for (let i = 0; i < 6; i++) {
    const kind = pickWeighted(rng, biome.trapWeights);
    const r = kind === 'emp_coil' ? 76 : 68;
    const spot = takeNonOverlappingSpot({ hw: r, hh: r, pad: 26, edgePad: 22, minR: 230, maxR: arenaHalf - 115, preferQuadrant: i % 4 });
    if (!spot) continue;
    reserveFootprint('trap', spot.x, spot.y, r, r, 24);
    traps.push({
      id: `trap_${i}`,
      kind,
      x: spot.x,
      y: spot.y,
      r,
      cycle: 4.8 + rng() * 2.2,
      timer: rng() * 4.5,
      state: 'idle',
      hitCooldown: 0,
    });
  }

  // 9. Paired Warp Portals (strictly non-overlapping, opposite-ish walkable spots)
  const portals = [];
  const pA = takeNonOverlappingSpot({ hw: 40, hh: 40, pad: 28, edgePad: 26, minR: 380, maxR: arenaHalf - 110, preferQuadrant: 0 })
    || takeNonOverlappingSpot({ hw: 40, hh: 40, pad: 24, edgePad: 22, minR: 280, maxR: arenaHalf - 100 });
  if (pA) {
    reserveFootprint('portal', pA.x, pA.y, 40, 40, 28);
    // Try opposite quadrant first for pB
    const oppQ = (pA.x >= 0 ? 0 : 1) + (pA.y >= 0 ? 0 : 2);
    const pB = takeNonOverlappingSpot({ hw: 40, hh: 40, pad: 28, edgePad: 26, minR: 380, maxR: arenaHalf - 110, preferQuadrant: oppQ })
      || takeNonOverlappingSpot({ hw: 40, hh: 40, pad: 24, edgePad: 22, minR: 280, maxR: arenaHalf - 100 });
    if (pB && Math.hypot(pB.x - pA.x, pB.y - pA.y) > 320) {
      reserveFootprint('portal', pB.x, pB.y, 40, 40, 28);
      portals.push(
        { id: 'portal_a', pairId: 'portal_b', x: pA.x, y: pA.y, r: 34, color: '#22D3EE', cooldown: 0 },
        { id: 'portal_b', pairId: 'portal_a', x: pB.x, y: pB.y, r: 34, color: '#F472B6', cooldown: 0 }
      );
    }
  }

  // 10. Destructible Supply Crates (strictly non-overlapping)
  const crates = [];
  const crateKinds = ['cleanse', 'heal', 'xp', 'cleanse', 'xp', 'heal', 'xp'];
  for (let i = 0; i < crateKinds.length; i++) {
    const spot = takeNonOverlappingSpot({ hw: 24, hh: 24, pad: 20, edgePad: 22, minR: 210, maxR: arenaHalf - 100, preferQuadrant: i % 4 });
    if (!spot) continue;
    reserveFootprint('crate', spot.x, spot.y, 24, 24, 20);
    crates.push({
      id: `crate_${i}`,
      x: spot.x,
      y: spot.y,
      r: 22,
      hp: 45,
      maxHp: 45,
      kind: crateKinds[i],
      hitFlash: 0,
      shakeTimer: 0,
      alive: true,
    });
  }

  // 11. Destructible Terrain Props (Explosive Barrels, Barricades, Crystal Nodes — strictly non-overlapping!)
  const destructibles = [];
  for (let i = 0; i < 5; i++) {
    const spot = takeNonOverlappingSpot({ hw: 24, hh: 24, pad: 22, edgePad: 22, minR: 220, maxR: arenaHalf - 105, preferQuadrant: i % 4 });
    if (!spot) continue;
    reserveFootprint('barrel', spot.x, spot.y, 24, 24, 22);
    destructibles.push({
      id: `barrel_${i}`,
      kind: 'barrel_explosive',
      x: spot.x,
      y: spot.y,
      r: 22,
      w: 44,
      h: 44,
      hp: 36,
      maxHp: 36,
      hitFlash: 0,
      shakeTimer: 0,
      alive: true,
    });
  }
  for (let i = 0; i < 4; i++) {
    const horiz = i % 2 === 0;
    const w = horiz ? 92 : 36;
    const h = horiz ? 36 : 92;
    const spot = takeNonOverlappingSpot({ hw: w * 0.5, hh: h * 0.5, pad: 26, edgePad: 28, minR: 240, maxR: arenaHalf - 120, preferQuadrant: i % 4 });
    if (!spot) continue;
    reserveFootprint('barricade', spot.x, spot.y, w * 0.5, h * 0.5, 24);
    destructibles.push({
      id: `barricade_${i}`,
      kind: 'barricade',
      horiz,
      x: spot.x,
      y: spot.y,
      r: 34,
      w,
      h,
      hp: 85,
      maxHp: 85,
      hitFlash: 0,
      shakeTimer: 0,
      alive: true,
    });
  }
  for (let i = 0; i < 4; i++) {
    const spot = takeNonOverlappingSpot({ hw: 26, hh: 26, pad: 22, edgePad: 22, minR: 230, maxR: arenaHalf - 105, preferQuadrant: i % 4 });
    if (!spot) continue;
    reserveFootprint('crystal', spot.x, spot.y, 26, 26, 22);
    destructibles.push({
      id: `crystal_${i}`,
      kind: 'crystal_node',
      x: spot.x,
      y: spot.y,
      r: 24,
      w: 48,
      h: 48,
      hp: 55,
      maxHp: 55,
      hitFlash: 0,
      shakeTimer: 0,
      alive: true,
    });
  }

  // 12. Grounded Light Beacons / Festival Lantern Poles (also registered in occupancy -> never overlap props!)
  const lights = [];
  const beaconCount = biome.id === 'glitch_abyss' ? 10 : 8;
  for (let i = 0; i < beaconCount; i++) {
    const spot = takeNonOverlappingSpot({ hw: 18, hh: 18, pad: 24, edgePad: 20, minR: 240, maxR: arenaHalf - 95, preferQuadrant: i % 4 });
    if (!spot) continue;
    reserveFootprint('light', spot.x, spot.y, 18, 18, 22);
    lights.push({
      x: spot.x,
      y: spot.y,
      r: biome.id === 'glitch_abyss' ? 240 : 215,
      color: i % 2 === 0 ? biome.lightColor : biome.secondaryLight,
      intensity: 0.85,
      phase: rng() * Math.PI * 2,
    });
  }

  return {
    seedLabel: finalSeed,
    biome,
    terrainShape,
    gridCols: cols,
    gridRows: rows,
    cellSize,
    walkableGrid,
    obstacles,
    floorPatches,
    boostPads,
    chargeStations,
    traps,
    portals,
    lights,
    crates,
    destructibles,
  };
}
