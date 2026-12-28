/**
 * OrganicHazardSystem.js
 * Biome-matched, procedural organic-shaped hazard terrain system.
 *
 * Grounded in proven open-source 2D procedural terrain techniques:
 * - Multi-octave 2D value/fBm noise & domain warping (cf. attilabuti/SimplexNoise)
 * - Double-buffered Cellular Automata smoothing (cf. mizchi/terrain, forinda/canvas-games)
 * - Marching-Squares-style 4-neighbor contour & shoreline band detection (cf. RaumZeit/MarchingSquares.js)
 *
 * Replaces repetitive fixed-circle traps with unique, irregular 16-bit pixel-art
 * hazard pools/fissures matched to each regional biome (+ Lantern Festival variants),
 * backed by pre-baked offscreen pixel canvases and O(1) Uint8Array cellular mask collision.
 */

function makeSeededRng(seedStr) {
  let h = 2166136261 >>> 0;
  const s = String(seedStr || 'HAZARD01');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = (h || 0x9e3779b9) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return (a + (b - a) * ux) + ((c - a) + (a - b - c + d) * ux) * uy;
}

function fbm2D(x, y, seed) {
  return (
    valueNoise2D(x, y, seed) * 0.56 +
    valueNoise2D(x * 2.05 + 11.3, y * 2.05 - 7.1, seed + 17) * 0.29 +
    valueNoise2D(x * 4.1 - 5.7, y * 4.1 + 13.9, seed + 37) * 0.15
  );
}

const HAZARD_PROFILES = {
  magma_rift: {
    kind: 'lava_pool',
    name: '熔岩焦池',
    festName: '炽焰铁水池',
    debuff: 'burn',
    debuffDur: 3.8,
    playerDmg: 11,
    enemyDps: 38,
    rimColor: '#431407',
    crustColor: '#9A3412',
    midColor: '#EA580C',
    coreColor: '#FACC15',
    hotColor: '#FEF08A',
    festCoreColor: '#FDE047',
    glowColor: '#FB923C',
    alwaysActive: true,
  },
  bamboo_grove: {
    kind: 'miasma_bog',
    name: '瘴气毒沼',
    festName: '迷雾毒藓池',
    debuff: 'poison',
    debuffDur: 4.0,
    playerDmg: 8,
    enemyDps: 32,
    rimColor: '#052E16',
    crustColor: '#14532D',
    midColor: '#16A34A',
    coreColor: '#4ADE80',
    hotColor: '#BBF7D0',
    festCoreColor: '#A3E635',
    glowColor: '#4ADE80',
    alwaysActive: true,
  },
  frost_tundra: {
    kind: 'frost_rift',
    name: '极寒黑冰裂隙',
    festName: '冰霜寒潭',
    debuff: 'slow',
    debuffDur: 2.6,
    playerDmg: 7,
    enemyDps: 28,
    rimColor: '#0C4A6E',
    crustColor: '#0369A1',
    midColor: '#0284C7',
    coreColor: '#38BDF8',
    hotColor: '#E0F2FE',
    festCoreColor: '#BAE6FD',
    glowColor: '#38BDF8',
    alwaysActive: true,
  },
  canal_wharf: {
    kind: 'volt_spill',
    name: '漏电霓虹油污',
    festName: '雷鸣花灯水洼',
    debuff: 'paralyze',
    debuffDur: 2.2,
    playerDmg: 9,
    enemyDps: 36,
    rimColor: '#1E1B4B',
    crustColor: '#312E81',
    midColor: '#0E7490',
    coreColor: '#22D3EE',
    hotColor: '#F0ABFC',
    festCoreColor: '#FDE047',
    glowColor: '#22D3EE',
    alwaysActive: false,
    cycle: 5.4,
    staggersBoss: true,
  },
  cyber_plaza: {
    kind: 'glitch_rift',
    name: '过载数据裂隙',
    festName: '爆竹焦炭阵',
    debuff: 'paralyze',
    debuffDur: 2.0,
    playerDmg: 9,
    enemyDps: 34,
    rimColor: '#2E1065',
    crustColor: '#6D28D9',
    midColor: '#DB2777',
    coreColor: '#FB7299',
    hotColor: '#FDE047',
    festCoreColor: '#F97316',
    glowColor: '#FB7299',
    alwaysActive: false,
    cycle: 5.8,
    staggersBoss: true,
  },
};

export class OrganicHazardSystem {
  constructor({ arenaHalf = 2048 } = {}) {
    this.arenaHalf = arenaHalf;
    this.hazards = [];
    this.elapsed = 0;
    this.festivalTheme = null;
  }

  /**
   * Procedurally generate biome-matched irregular organic hazard pools/fissures.
   */
  configure({
    arenaHalf = 2048,
    walkableGrid = null,
    obstacles = [],
    chargeStations = [],
    portals = [],
    terrainRenderer = null,
    festivalTheme = null,
    seed = 'ARENA01',
  } = {}) {
    this.arenaHalf = arenaHalf;
    this.festivalTheme = festivalTheme;
    this.hazards = [];
    this.elapsed = 0;

    if (!walkableGrid || !walkableGrid.length || !terrainRenderer) return;
    const rng = makeSeededRng(`ORGANIC_HAZ_${seed}_${festivalTheme?.id || 'default'}`);
    const isFest = Boolean(festivalTheme && festivalTheme.id !== 'default');
    const rows = walkableGrid.length;
    const cols = walkableGrid[0]?.length || 0;
    if (!cols) return;
    const cellSize = (arenaHalf * 2) / cols;
    const targetCount = 16;

    // Collect candidate walkable spots away from spawn center & key POIs
    const candidates = [];
    for (let r = 3; r < rows - 3; r += 2) {
      for (let c = 3; c < cols - 3; c += 2) {
        if (!walkableGrid[r][c]) continue;
        // Require a 3x3 neighborhood of walkable cells so the organic shape sits cleanly on land
        let open = true;
        for (let dr = -1; dr <= 1 && open; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (!walkableGrid[r + dr]?.[c + dc]) {
              open = false;
              break;
            }
          }
        }
        if (!open) continue;
        const wx = -arenaHalf + (c + 0.5) * cellSize;
        const wy = -arenaHalf + (r + 0.5) * cellSize;
        if (Math.hypot(wx, wy) < 280) continue; // Keep spawn plaza safe
        candidates.push({ wx, wy });
      }
    }

    // Shuffle candidates deterministically
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    const placed = [];
    const biomeCounts = { magma_rift: 0, bamboo_grove: 0, frost_tundra: 0, canal_wharf: 0, cyber_plaza: 0 };

    for (let i = 0; i < candidates.length && placed.length < targetCount; i++) {
      const cand = candidates[i];
      const wx = cand.wx + (rng() - 0.5) * 32;
      const wy = cand.wy + (rng() - 0.5) * 32;

      // Avoid charge stations, portals, obstacles, and other hazards
      let blocked = false;
      for (let k = 0; k < chargeStations.length; k++) {
        if (Math.hypot(wx - chargeStations[k].x, wy - chargeStations[k].y) < 220) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      for (let k = 0; k < portals.length; k++) {
        if (Math.hypot(wx - portals[k].x, wy - portals[k].y) < 190) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      for (let k = 0; k < obstacles.length; k++) {
        const o = obstacles[k];
        if (Math.abs(wx - o.x) < o.w * 0.5 + 88 && Math.abs(wy - o.y) < o.h * 0.5 + 88) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      for (let k = 0; k < placed.length; k++) {
        if (Math.hypot(wx - placed[k].x, wy - placed[k].y) < 340) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const region = terrainRenderer.getRegionAt(wx, wy, festivalTheme);
      const baseId = region?.baseId || region?.id || 'cyber_plaza';
      if ((biomeCounts[baseId] || 0) >= 4) continue;

      const profile = HAZARD_PROFILES[baseId] || HAZARD_PROFILES.cyber_plaza;
      const haz = this._buildOrganicHazard({
        id: `ohaz_${placed.length}`,
        x: wx,
        y: wy,
        regionId: baseId,
        profile,
        isFest,
        rng,
        noiseSeed: Math.floor(rng() * 100000),
      });
      if (haz) {
        placed.push(haz);
        biomeCounts[baseId] = (biomeCounts[baseId] || 0) + 1;
      }
    }

    this.hazards = placed;
  }

  /**
   * Generate an irregular multi-lobe organic shape using:
   * 1) Domain-warped 2D fBm + 2-4 eccentric metaball lobes
   * 2) 2 passes of double-buffered Cellular Automata smoothing
   * 3) Distance-to-edge band classification & crisp 16-bit offscreen canvas baking
   */
  _buildOrganicHazard({ id, x, y, regionId, profile, isFest, rng, noiseSeed }) {
    const pxCell = 8; // 8px crisp 16-bit pixel block per cellular unit
    const gridW = 20 + Math.floor(rng() * 10); // 160..240px wide
    const gridH = 18 + Math.floor(rng() * 10); // 144..224px tall
    const total = gridW * gridH;

    // 2 to 4 organic metaball lobes (elongated fissures for magma/frost, sprawling pools for bog/canal)
    const lobeCount = 2 + Math.floor(rng() * 3);
    const lobes = [];
    const stretchAngle = rng() * Math.PI * 2;
    const isFissure = regionId === 'magma_rift' || regionId === 'frost_tundra';
    for (let l = 0; l < lobeCount; l++) {
      const a = isFissure
        ? stretchAngle + (l % 2 === 0 ? 0 : Math.PI) + (rng() - 0.5) * 0.75
        : rng() * Math.PI * 2;
      const dist = l === 0 ? 0 : (0.14 + rng() * 0.24);
      lobes.push({
        cx: 0.5 + Math.cos(a) * dist,
        cy: 0.5 + Math.sin(a) * dist,
        rx: (isFissure ? 0.22 : 0.25) + rng() * 0.14,
        ry: (isFissure ? 0.15 : 0.22) + rng() * 0.13,
        rot: a + (rng() - 0.5) * 0.8,
      });
    }

    let grid = new Uint8Array(total);
    for (let gy = 1; gy < gridH - 1; gy++) {
      const ny = gy / gridH;
      for (let gx = 1; gx < gridW - 1; gx++) {
        const nx = gx / gridW;
        // Domain-warped fBm displacement
        const wx = (fbm2D(nx * 3.8, ny * 3.8, noiseSeed) - 0.5) * 0.24;
        const wy = (fbm2D(nx * 3.8 + 19.4, ny * 3.8 - 11.2, noiseSeed + 53) - 0.5) * 0.24;
        const px = nx + wx;
        const py = ny + wy;

        // Metaball field sum across irregular lobes
        let field = 0;
        for (let l = 0; l < lobes.length; l++) {
          const lb = lobes[l];
          const dx = px - lb.cx;
          const dy = py - lb.cy;
          const ca = Math.cos(lb.rot);
          const sa = Math.sin(lb.rot);
          const rx = (dx * ca + dy * sa) / lb.rx;
          const ry = (-dx * sa + dy * ca) / lb.ry;
          const d2 = rx * rx + ry * ry;
          field += Math.exp(-d2 * 1.45);
        }
        // High-frequency jagged shoreline detail
        const detail = (fbm2D(nx * 7.2, ny * 7.2, noiseSeed + 97) - 0.5) * 0.32;
        if (field + detail > 0.84) {
          grid[gy * gridW + gx] = 1;
        }
      }
    }

    // 2 passes of double-buffered Cellular Automata smoothing (removes 1px speckles, smooths organic coves)
    for (let pass = 0; pass < 2; pass++) {
      const next = new Uint8Array(total);
      for (let gy = 1; gy < gridH - 1; gy++) {
        for (let gx = 1; gx < gridW - 1; gx++) {
          let neighbors = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              neighbors += grid[(gy + dy) * gridW + (gx + dx)];
            }
          }
          const idx = gy * gridW + gx;
          if (grid[idx]) {
            next[idx] = neighbors >= 3 ? 1 : 0;
          } else {
            next[idx] = neighbors >= 5 ? 1 : 0;
          }
        }
      }
      grid = next;
    }

    // Compute cell depth bands (0=outside, 1=outer rim, 2=mid pool, 3=deep glowing core) + collect core anchors for live VFX
    let solidCount = 0;
    const depth = new Uint8Array(total);
    const corePoints = [];
    const rimPoints = [];
    let minGx = gridW, maxGx = 0, minGy = gridH, maxGy = 0;

    for (let gy = 1; gy < gridH - 1; gy++) {
      for (let gx = 1; gx < gridW - 1; gx++) {
        const idx = gy * gridW + gx;
        if (!grid[idx]) continue;
        solidCount++;
        if (gx < minGx) minGx = gx;
        if (gx > maxGx) maxGx = gx;
        if (gy < minGy) minGy = gy;
        if (gy > maxGy) maxGy = gy;

        const n4 =
          grid[idx - 1] +
          grid[idx + 1] +
          grid[idx - gridW] +
          grid[idx + gridW];
        if (n4 < 4) {
          depth[idx] = 1; // Shoreline / crust rim
          if (((gx * 7 + gy * 13) & 3) === 0) rimPoints.push({ gx, gy });
        } else {
          // Check 2-cell inset for deep core
          const n8Deep =
            (gx > 2 ? grid[idx - 2] : 0) +
            (gx < gridW - 3 ? grid[idx + 2] : 0) +
            (gy > 2 ? grid[idx - gridW * 2] : 0) +
            (gy < gridH - 3 ? grid[idx + gridW * 2] : 0);
          depth[idx] = n8Deep === 4 ? 3 : 2;
          if (depth[idx] === 3 && ((gx * 11 + gy * 17) % 5 === 0)) {
            corePoints.push({ gx, gy });
          }
        }
      }
    }

    if (solidCount < 18) return null;

    // Pre-bake 16-bit pixel-art offscreen canvas for this organic hazard
    const canvasW = gridW * pxCell;
    const canvasH = gridH * pxCell;
    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    for (let gy = 0; gy < gridH; gy++) {
      for (let gx = 0; gx < gridW; gx++) {
        const d = depth[gy * gridW + gx];
        if (d === 0) continue;
        const px = gx * pxCell;
        const py = gy * pxCell;
        const checker = (gx + gy) & 1;

        if (d === 1) {
          // Crisp dark pixel shoreline border + inner crust highlight
          ctx.fillStyle = profile.rimColor;
          ctx.fillRect(px, py, pxCell, pxCell);
          ctx.fillStyle = profile.crustColor;
          ctx.fillRect(px + 2, py + 2, pxCell - 4, pxCell - 4);
          // 16-bit highlight pixel on upper-left edges
          if (gy > 0 && !grid[(gy - 1) * gridW + gx]) {
            ctx.fillStyle = profile.hotColor;
            ctx.globalAlpha = 0.35;
            ctx.fillRect(px + 2, py + 1, pxCell - 4, 2);
            ctx.globalAlpha = 1;
          }
        } else if (d === 2) {
          ctx.fillStyle = profile.midColor;
          ctx.fillRect(px, py, pxCell, pxCell);
          // Bayer-style 16-bit dithering speckles
          if (checker === 0) {
            ctx.fillStyle = profile.crustColor;
            ctx.fillRect(px + 2, py + 2, 2, 2);
          } else {
            ctx.fillStyle = isFest ? profile.festCoreColor : profile.coreColor;
            ctx.globalAlpha = 0.55;
            ctx.fillRect(px + 4, py + 4, 2, 2);
            ctx.globalAlpha = 1;
          }
        } else {
          // Deep glowing core
          ctx.fillStyle = isFest ? profile.festCoreColor : profile.coreColor;
          ctx.fillRect(px, py, pxCell, pxCell);
          if (checker === 0) {
            ctx.fillStyle = profile.hotColor;
            ctx.fillRect(px + 2, py + 2, 4, 4);
          } else {
            ctx.fillStyle = profile.midColor;
            ctx.fillRect(px + 5, py + 1, 2, 2);
          }
        }
      }
    }

    const halfW = canvasW * 0.5;
    const halfH = canvasH * 0.5;
    const boundR = Math.hypot(
      Math.max(Math.abs(minGx * pxCell - halfW), Math.abs((maxGx + 1) * pxCell - halfW)),
      Math.max(Math.abs(minGy * pxCell - halfH), Math.abs((maxGy + 1) * pxCell - halfH))
    );

    return {
      id,
      x,
      y,
      regionId,
      kind: profile.kind,
      name: isFest ? profile.festName : profile.name,
      profile,
      isFest,
      gridW,
      gridH,
      pxCell,
      halfW,
      halfH,
      boundR,
      solidCount,
      mask: grid,
      depth,
      canvas,
      corePoints: corePoints.slice(0, 12),
      rimPoints: rimPoints.slice(0, 16),
      alwaysActive: Boolean(profile.alwaysActive),
      cycle: profile.cycle || 5.5,
      timer: rng() * (profile.cycle || 5.5),
      state: profile.alwaysActive ? 'active' : 'idle',
      hitCooldown: 0,
      hitFlash: 0,
      phase: rng() * Math.PI * 2,
    };
  }

  /**
   * Exact O(1) irregular pixel-mask point test (world coords -> local cellular grid).
   */
  containsPoint(haz, wx, wy, padPx = 0) {
    const dx = wx - haz.x;
    const dy = wy - haz.y;
    const maxR = haz.boundR + padPx;
    if (dx * dx + dy * dy > maxR * maxR) return false;
    const gx = Math.floor((dx + haz.halfW) / haz.pxCell);
    const gy = Math.floor((dy + haz.halfH) / haz.pxCell);
    if (gx < 0 || gx >= haz.gridW || gy < 0 || gy >= haz.gridH) return false;
    if (haz.mask[gy * haz.gridW + gx]) return true;
    if (padPx >= haz.pxCell * 0.6) {
      // Check 4-neighbors for padded entity radius
      if (gx > 0 && haz.mask[gy * haz.gridW + gx - 1]) return true;
      if (gx < haz.gridW - 1 && haz.mask[gy * haz.gridW + gx + 1]) return true;
      if (gy > 0 && haz.mask[(gy - 1) * haz.gridW + gx]) return true;
      if (gy < haz.gridH - 1 && haz.mask[(gy + 1) * haz.gridW + gx]) return true;
    }
    return false;
  }

  /**
   * Update hazard states, player/enemy damage, debuffs, and reactive surface particles.
   */
  update(dt, { player, enemies = [], engine } = {}) {
    this.elapsed += dt;
    if (!this.hazards.length) return;

    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      if (h.hitCooldown > 0) h.hitCooldown = Math.max(0, h.hitCooldown - dt);
      if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);

      if (h.alwaysActive) {
        h.state = 'active';
      } else {
        h.timer = (h.timer + dt) % h.cycle;
        const norm = h.timer / h.cycle;
        if (norm < 0.48) h.state = 'idle';
        else if (norm < 0.68) h.state = 'telegraph';
        else h.state = 'active';
      }

      if (h.state !== 'active') continue;

      // Ambient rising particles from core cells (only near player to save budget)
      if (player && engine?.particles && engine.particles.length < 110 && h.corePoints.length > 0) {
        const pdx = player.x - h.x;
        const pdy = player.y - h.y;
        if (pdx * pdx + pdy * pdy < 520 * 520 && Math.random() < 0.24) {
          const cp = h.corePoints[Math.floor(Math.random() * h.corePoints.length)];
          const wx = h.x - h.halfW + (cp.gx + 0.5) * h.pxCell;
          const wy = h.y - h.halfH + (cp.gy + 0.5) * h.pxCell;
          engine.particles.push({
            x: wx,
            y: wy,
            vx: (Math.random() - 0.5) * 24,
            vy: -28 - Math.random() * 34,
            size: h.kind === 'lava_pool' ? 4 : 3,
            color: h.isFest ? h.profile.festCoreColor : h.profile.coreColor,
            life: 0.36 + Math.random() * 0.24,
          });
        }
      }

      // Player irregular-mask collision
      if (player && h.hitCooldown <= 0 && this.containsPoint(h, player.x, player.y, player.radius * 0.45)) {
        h.hitCooldown = 0.85;
        h.hitFlash = 0.42;
        if (engine) {
          engine._hurtPlayer(h.profile.playerDmg, h.x, h.y);
          if (h.profile.debuff === 'slow') {
            player.slowTimer = Math.max(player.slowTimer || 0, h.profile.debuffDur);
            engine._spawnFloater?.(player.x, player.y - 22, '黑冰减速!', '#38BDF8', 11);
          } else {
            engine.applyDebuff?.(h.profile.debuff, h.profile.debuffDur, h.name);
          }
          if (h.kind === 'volt_spill' || h.kind === 'glitch_rift') {
            engine._pushEffect?.({
              kind: 'volt_chain',
              points: [{ x: h.x, y: h.y }, { x: player.x, y: player.y }],
              color: h.profile.glowColor,
              life: 0.26,
              maxLife: 0.26,
            });
          } else {
            engine._pushEffect?.({
              kind: 'ring',
              x: player.x,
              y: player.y,
              radius: 54,
              color: h.profile.glowColor,
              life: 0.28,
              maxLife: 0.28,
            });
          }
        }
      }

      // Enemies lured into organic hazards take regional damage
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j];
        if (e.hp <= 0) continue;
        if (this.containsPoint(h, e.x, e.y, e.radius * 0.4)) {
          engine?.damageEnemy?.(e, h.profile.enemyDps * dt, 0, 0, false);
          if (h.profile.staggersBoss) {
            engine?._tryStaggerBoss?.(e, h.name);
          }
        }
      }
    }
  }

  /**
   * Render visible organic hazards (baked irregular 16-bit silhouette + live surface VFX).
   */
  render(ctx, camX, camY, viewW, viewH, drawJaggedBolt = null) {
    if (!this.hazards.length) return;
    const t = this.elapsed;
    const minX = camX - 180;
    const maxX = camX + viewW + 180;
    const minY = camY - 180;
    const maxY = camY + viewH + 180;

    ctx.save();
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      if (h.x + h.halfW < minX || h.x - h.halfW > maxX || h.y + h.halfH < minY || h.y - h.halfH > maxY) {
        continue;
      }

      const drawX = Math.round(h.x - h.halfW);
      const drawY = Math.round(h.y - h.halfH);

      // 1. Pre-baked irregular 16-bit pixel terrain silhouette
      ctx.globalAlpha = h.state === 'idle' ? 0.56 : h.state === 'telegraph' ? 0.82 : 0.96;
      ctx.drawImage(h.canvas, drawX, drawY);
      ctx.globalAlpha = 1;

      // 2. Telegraph pulse along organic rim cells
      if (h.state === 'telegraph') {
        const pulse = 0.4 + 0.55 * Math.sin(t * 22 + h.phase);
        ctx.fillStyle = h.profile.hotColor;
        ctx.globalAlpha = pulse;
        for (let r = 0; r < h.rimPoints.length; r++) {
          const rp = h.rimPoints[r];
          ctx.fillRect(drawX + rp.gx * h.pxCell + 1, drawY + rp.gy * h.pxCell + 1, h.pxCell - 2, h.pxCell - 2);
        }
        ctx.globalAlpha = 1;
        continue;
      }

      if (h.state !== 'active') continue;

      // 3. Live biome-specific surface animations on irregular core cells
      const prevComp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';

      if (h.kind === 'lava_pool') {
        // Bubbling molten magma blisters & pulsing heat shimmer
        for (let c = 0; c < h.corePoints.length; c++) {
          const cp = h.corePoints[c];
          const bx = drawX + cp.gx * h.pxCell + 4;
          const by = drawY + cp.gy * h.pxCell + 4;
          const ph = (t * 1.9 + c * 0.37 + h.phase) % 1;
          const rad = ph < 0.7 ? 2 + Math.floor(ph * 5) : 6 - Math.floor((ph - 0.7) * 14);
          if (rad > 0) {
            ctx.fillStyle = ph > 0.55 ? h.profile.hotColor : h.profile.coreColor;
            ctx.globalAlpha = 0.35 + (1 - ph) * 0.5;
            ctx.fillRect(Math.round(bx - rad * 0.5), Math.round(by - rad * 0.5), rad, rad);
          }
        }
      } else if (h.kind === 'miasma_bog') {
        // Rising toxic miasma bubbles
        for (let c = 0; c < h.corePoints.length; c++) {
          const cp = h.corePoints[c];
          const ph = (t * 1.5 + c * 0.29 + h.phase) % 1;
          const bx = drawX + cp.gx * h.pxCell + 3;
          const by = Math.round(drawY + cp.gy * h.pxCell + 3 - ph * 10);
          ctx.fillStyle = c % 2 === 0 ? '#BBF7D0' : '#4ADE80';
          ctx.globalAlpha = (1 - ph) * 0.75;
          ctx.fillRect(bx - 2, by - 2, 5, 5);
        }
      } else if (h.kind === 'frost_rift') {
        // Crystalline glint twinkles across jagged black-ice surface
        for (let c = 0; c < h.corePoints.length; c++) {
          const cp = h.corePoints[c];
          const twinkle = Math.max(0, Math.sin(t * 4.2 + c * 1.7 + h.phase));
          if (twinkle < 0.55) continue;
          const gx = drawX + cp.gx * h.pxCell + 4;
          const gy = drawY + cp.gy * h.pxCell + 4;
          ctx.fillStyle = '#E0F2FE';
          ctx.globalAlpha = (twinkle - 0.55) * 1.8;
          ctx.fillRect(gx - 3, gy, 7, 1);
          ctx.fillRect(gx, gy - 3, 1, 7);
        }
      } else if (h.kind === 'volt_spill' || h.kind === 'glitch_rift') {
        // Snapping pixel arcs jumping between random core cells
        if (h.corePoints.length >= 2 && drawJaggedBolt) {
          const idxA = Math.floor(t * 9 + i) % h.corePoints.length;
          const idxB = (idxA + 3) % h.corePoints.length;
          const pA = h.corePoints[idxA];
          const pB = h.corePoints[idxB];
          ctx.globalCompositeOperation = prevComp;
          drawJaggedBolt(
            ctx,
            drawX + pA.gx * h.pxCell + 4,
            drawY + pA.gy * h.pxCell + 4,
            drawX + pB.gx * h.pxCell + 4,
            drawY + pB.gy * h.pxCell + 4,
            h.isFest ? '#FDE047' : h.profile.coreColor,
            2.2
          );
          ctx.globalCompositeOperation = 'lighter';
        }
        // Glitch scan bars or neon oil ripples
        for (let c = 0; c < Math.min(6, h.corePoints.length); c++) {
          const cp = h.corePoints[c];
          const pulse = 0.4 + 0.6 * Math.sin(t * 10 + c * 2.1 + h.phase);
          ctx.fillStyle = h.profile.hotColor;
          ctx.globalAlpha = pulse * 0.55;
          ctx.fillRect(drawX + cp.gx * h.pxCell, drawY + cp.gy * h.pxCell + 2, 8, 2);
        }
      }

      // Hit flash pulse on rim
      if (h.hitFlash > 0) {
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = Math.min(1, h.hitFlash / 0.42) * 0.85;
        for (let r = 0; r < h.rimPoints.length; r++) {
          const rp = h.rimPoints[r];
          ctx.fillRect(drawX + rp.gx * h.pxCell, drawY + rp.gy * h.pxCell, h.pxCell, h.pxCell);
        }
      }

      ctx.globalCompositeOperation = prevComp;
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /**
   * Emit active organic hazard light points for the 2D lightmap.
   */
  punchLights(punchLight) {
    if (typeof punchLight !== 'function') return;
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      if (h.state === 'active') {
        punchLight(h.x, h.y, Math.max(110, h.boundR * 1.4), 0.72);
      }
    }
  }

  getStats() {
    const byBiome = {};
    for (let i = 0; i < this.hazards.length; i++) {
      const id = this.hazards[i].regionId;
      byBiome[id] = (byBiome[id] || 0) + 1;
    }
    return {
      totalHazards: this.hazards.length,
      byBiome,
    };
  }
}
