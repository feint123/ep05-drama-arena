/**
 * DynamicWeatherSurface — 60fps 16-bit Pixel-Art Physical 2D Weather Surface Engine
 *
 * Grounded in real-time graphics literature & open-source 2D techniques:
 *  1. Wet surfaces & puddle basins: Sebastien Lagarde ("Water drop 2b/3a/3b: Physically
 *     based wet surfaces", 2012-2013) & Lekner & Dorf (1988) — continuous scalar `wetness`,
 *     micro-film ground darkening, pre-baked pixel-art puddle basins, stepped planar reflections,
 *     and contact-triggered pixelated elliptical ripples.
 *  2. Deformable snow accumulation & footprints: Colin Barre-Brisebois (GDC 2014,
 *     "Deformable Snow Rendering in Batman: Arkham Origins") & kumi0708/2d-trail-effects-lab
 *     — low-res offscreen snow/trail canvas with 4x4 Bayer dithering, 3-tone directional
 *     pixel shading (WALL #647CBA / DEEP #92ACE0 / LIP #FAFDFF), and gradual snow replenishment.
 */

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function createSeededRand(seedStr) {
  let h = 2166136261 >>> 0;
  const s = String(seedStr || 'WEATHER');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return () => {
    h += 0x6D2B79F5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class DynamicWeatherSurface {
  constructor(opts = {}) {
    this.arenaHalf = opts.arenaHalf || 960;
    this.worldSize = this.arenaHalf * 2;
    this.snowRes = opts.snowResolution || 384;
    this.snowScale = this.snowRes / this.worldSize;
    this.puddleCount = opts.puddleCount || 14;
    this.pxSize = 4; // 16-bit pixel block grid size

    // Continuous physical surface scalars [0..1]
    this.wetness = 0;
    this.snowDepth = 0;
    this.heatIntensity = 0;

    // Pre-seeded pixelated puddle basins
    this.puddles = [];

    // Fixed ring-buffer pools (zero per-frame GC)
    this.ripples = new Array(56);
    for (let i = 0; i < this.ripples.length; i++) {
      this.ripples[i] = { active: false, x: 0, y: 0, r: 0, maxR: 28, life: 0, maxLife: 0.6, alpha: 1, puddleIdx: -1 };
    }
    this._rippleCursor = 0;

    this.splashes = new Array(48);
    for (let i = 0; i < this.splashes.length; i++) {
      this.splashes[i] = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.35, color: '#BAE6FD', size: 3, kind: 'drop' };
    }
    this._splashCursor = 0;

    // Offscreen low-res snow accumulation & directional footprint-shade canvases
    this.snowCanvas = document.createElement('canvas');
    this.snowCanvas.width = this.snowRes;
    this.snowCanvas.height = this.snowRes;
    this.snowCtx = this.snowCanvas.getContext('2d');

    this.snowShadeCanvas = document.createElement('canvas');
    this.snowShadeCanvas.width = this.snowRes;
    this.snowShadeCanvas.height = this.snowRes;
    this.snowShadeCtx = this.snowShadeCanvas.getContext('2d');

    // Pre-baked Bayer-dithered snow-drift texture
    this.snowDriftCanvas = document.createElement('canvas');
    this.snowDriftCanvas.width = this.snowRes;
    this.snowDriftCanvas.height = this.snowRes;
    this.snowDriftCtx = this.snowDriftCanvas.getContext('2d');

    this._replenishTimer = 0;
    this._raindropTimer = 0;
    this._steamTimer = 0;
    this._playerStride = 0;
    this._lastPlayerX = 0;
    this._lastPlayerY = 0;
    this._hasLastPlayer = false;
  }

  reset(seedLabel, obstacles = [], walkableGrid = null) {
    this.wetness = 0;
    this.snowDepth = 0;
    this.heatIntensity = 0;
    this._replenishTimer = 0;
    this._raindropTimer = 0;
    this._steamTimer = 0;
    this._playerStride = 0;
    this._hasLastPlayer = false;
    this._walkableGrid = Array.isArray(walkableGrid) && walkableGrid.length > 0 ? walkableGrid : null;

    for (let i = 0; i < this.ripples.length; i++) this.ripples[i].active = false;
    for (let i = 0; i < this.splashes.length; i++) this.splashes[i].active = false;

    this.snowCtx.clearRect(0, 0, this.snowRes, this.snowRes);
    this.snowShadeCtx.clearRect(0, 0, this.snowRes, this.snowRes);

    const rand = createSeededRand(`${seedLabel || 'ARENA'}:WEATHER`);
    this._buildPuddles(rand, obstacles);
    this._bakeSnowDriftPattern(rand);
  }

  _isWalkableFloor(wx, wy, pad = 28) {
    const grid = this._walkableGrid;
    if (!grid) return true;
    const rows = grid.length;
    const cols = grid[0].length;
    const cellSize = (this.arenaHalf * 2) / cols;
    const pts = [
      [wx, wy],
      [wx - pad, wy],
      [wx + pad, wy],
      [wx, wy - pad],
      [wx, wy + pad],
    ];
    for (let i = 0; i < pts.length; i++) {
      const gx = Math.floor((pts[i][0] + this.arenaHalf) / cellSize);
      const gy = Math.floor((pts[i][1] + this.arenaHalf) / cellSize);
      if (gx < 0 || gx >= cols || gy < 0 || gy >= rows) return false;
      if (grid[gy][gx] !== 1) return false;
    }
    return true;
  }

  _buildPuddles(rand, obstacles) {
    this.puddles = [];
    const margin = 150;
    const minDist2 = 210 * 210;
    let attempts = 0;

    while (this.puddles.length < this.puddleCount && attempts < 260) {
      attempts += 1;
      const x = Math.round(((rand() * 2 - 1) * (this.arenaHalf - margin)) / 4) * 4;
      const y = Math.round(((rand() * 2 - 1) * (this.arenaHalf - margin)) / 4) * 4;
      if (x * x + y * y < 145 * 145) continue;

      const baseR = 54 + rand() * 44;
      if (!this._isWalkableFloor(x, y, baseR * 0.72)) continue;
      let blocked = false;
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        const pad = baseR + Math.max(ob.w || 64, ob.h || 64) * 0.55;
        if (Math.abs(x - ob.x) < pad && Math.abs(y - ob.y) < pad) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (let i = 0; i < this.puddles.length; i++) {
        const p = this.puddles[i];
        const dx = x - p.x;
        const dy = y - p.y;
        if (dx * dx + dy * dy < minDist2) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const aspectY = 0.64 + rand() * 0.14;
      const phase1 = rand() * Math.PI * 2;
      const phase2 = rand() * Math.PI * 2;
      const pd = {
        x,
        y,
        r: baseR * 1.18,
        baseR,
        aspectY,
        phase1,
        phase2,
        shimmerPhase: rand() * Math.PI * 2,
        sprite: null,
        spriteW: 0,
        spriteH: 0,
      };
      this._bakePixelPuddleSprite(pd);
      this.puddles.push(pd);
    }
  }

  /**
   * Pre-bake a crisp 4-tone Bayer-dithered 16-bit pixel-art puddle sprite!
   */
  _bakePixelPuddleSprite(pd) {
    const cell = this.pxSize;
    const halfCols = Math.ceil((pd.r + 12) / cell);
    const halfRows = Math.ceil((pd.r * pd.aspectY + 12) / cell);
    const cols = halfCols * 2;
    const rows = halfRows * 2;

    const c = document.createElement('canvas');
    c.width = cols;
    c.height = rows;
    const ctx = c.getContext('2d');

    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const wx = (gx - halfCols + 0.5) * cell;
        const wy = (gy - halfRows + 0.5) * cell;
        const ang = Math.atan2(wy / pd.aspectY, wx);
        const wobble = 1 + 0.19 * Math.sin(ang * 2 + pd.phase1) + 0.12 * Math.cos(ang * 3 + pd.phase2);
        const effR = pd.baseR * wobble;
        const dist = Math.hypot(wx, wy / pd.aspectY);
        const norm = dist / effR;
        if (norm > 1.06) continue;

        const bayer = BAYER_4X4[gy & 3][gx & 3] / 16;
        if (norm > 0.96) {
          // Dithered wet shore rim pixel
          if (bayer < 0.45) {
            ctx.fillStyle = wy < 0 ? '#7DD3FC' : '#38BDF8';
            ctx.fillRect(gx, gy, 1, 1);
          }
        } else if (norm > 0.82) {
          // Shallow water rim with slight dither
          ctx.fillStyle = (norm - 0.82) / 0.14 > bayer ? '#1E4E79' : '#123257';
          ctx.fillRect(gx, gy, 1, 1);
        } else if (norm > 0.52) {
          // Mid reflective basin
          ctx.fillStyle = '#123257';
          ctx.fillRect(gx, gy, 1, 1);
        } else {
          // Deep mirror center
          ctx.fillStyle = '#091D38';
          ctx.fillRect(gx, gy, 1, 1);
        }
      }
    }

    pd.sprite = c;
    pd.spriteW = cols * cell;
    pd.spriteH = rows * cell;
  }

  _bakeSnowDriftPattern(rand) {
    const ctx = this.snowDriftCtx;
    const S = this.snowRes;
    ctx.clearRect(0, 0, S, S);

    // Base soft pixel snow blanket
    ctx.fillStyle = 'rgba(224, 242, 254, 0.86)';
    ctx.fillRect(0, 0, S, S);

    // Bayer-dithered pixel snow drifts (3-tone: #BAE6FD shadow, #E0F2FE mid, #FFFFFF crest)
    for (let i = 0; i < 160; i++) {
      const dx = Math.floor(rand() * S);
      const dy = Math.floor(rand() * S);
      const rw = 8 + Math.floor(rand() * 24);
      const rh = 5 + Math.floor(rand() * 12);
      const x0 = dx - (rw >> 1);
      const y0 = dy - (rh >> 1);
      // Cool blue drift shadow underside
      ctx.fillStyle = 'rgba(186, 230, 253, 0.36)';
      ctx.fillRect(x0 + 1, y0 + 2, rw, rh);
      // Bright snow crest
      ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.fillRect(x0, y0, rw - 1, Math.max(2, rh - 2));
      // Bayer checkerboard fringe along bottom edge
      ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
      for (let bx = 0; bx < rw; bx += 2) {
        ctx.fillRect(x0 + bx + ((y0 + rh) & 1), y0 + rh, 1, 1);
      }
    }

    // Crisp 5-pixel '+' snow crystal sparkles
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 120; i++) {
      const sx = 2 + Math.floor(rand() * (S - 4));
      const sy = 2 + Math.floor(rand() * (S - 4));
      ctx.fillRect(sx, sy, 1, 1);
      if (i % 3 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillRect(sx - 1, sy, 3, 1);
        ctx.fillRect(sx, sy - 1, 1, 3);
        ctx.fillStyle = '#FFFFFF';
      }
    }

    // Strictly mask snowDriftCanvas to walkable interior ONLY (zero bleed into outer void,
    // plus a 1px inset along void-facing edges so the map boundary rim stays 100% crisp).
    const grid = this._walkableGrid;
    if (grid && grid.length > 0 && grid[0].length > 0) {
      const rows = grid.length;
      const cols = grid[0].length;
      const cellPx = S / cols;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000000';
      for (let gy = 0; gy < rows; gy++) {
        const y0 = Math.floor(gy * cellPx);
        const y1 = Math.ceil((gy + 1) * cellPx);
        for (let gx = 0; gx < cols; gx++) {
          const x0 = Math.floor(gx * cellPx);
          const x1 = Math.ceil((gx + 1) * cellPx);
          if (grid[gy][gx] !== 1) {
            ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
          } else {
            if (gx === 0 || grid[gy][gx - 1] !== 1) ctx.fillRect(x0, y0, 1, y1 - y0);
            if (gx === cols - 1 || grid[gy][gx + 1] !== 1) ctx.fillRect(x1 - 1, y0, 1, y1 - y0);
            if (gy === 0 || grid[gy - 1][gx] !== 1) ctx.fillRect(x0, y0, x1 - x0, 1);
            if (gy === rows - 1 || grid[gy + 1][gx] !== 1) ctx.fillRect(x0, y1 - 1, x1 - x0, 1);
          }
        }
      }
      ctx.restore();
    }
  }

  /**
   * Physical phase coupling: liquid puddles cannot coexist on top of active snowpack.
   * Once snowDepth >= 0.24, puddles are frozen/buried (visibility = 0).
   */
  getPuddleVisibility() {
    if (this.wetness <= 0.01 || this.snowDepth >= 0.24) return 0;
    return Math.max(0, Math.min(1, this.wetness * (1 - this.snowDepth / 0.24)));
  }

  findPuddleAt(wx, wy) {
    const vis = this.getPuddleVisibility();
    if (vis < 0.08) return -1;
    const scale = 0.45 + 0.55 * Math.sqrt(vis);
    for (let i = 0; i < this.puddles.length; i++) {
      const p = this.puddles[i];
      const dx = (wx - p.x) / scale;
      const dy = (wy - p.y) / (scale * p.aspectY);
      const rr = p.r * 0.84;
      if (dx * dx + dy * dy <= rr * rr) return i;
    }
    return -1;
  }

  emitRipple(wx, wy, maxR = 26, alpha = 0.88, puddleIdx = -1) {
    const rp = this.ripples[this._rippleCursor];
    this._rippleCursor = (this._rippleCursor + 1) % this.ripples.length;
    rp.active = true;
    rp.x = Math.round(wx / 2) * 2;
    rp.y = Math.round(wy / 2) * 2;
    rp.r = 4;
    rp.maxR = maxR;
    rp.life = 0.52 + (maxR / 60) * 0.28;
    rp.maxLife = rp.life;
    rp.alpha = alpha;
    rp.puddleIdx = puddleIdx;
  }

  emitSplash(wx, wy, count = 3, kind = 'drop') {
    const color = kind === 'steam' ? '#E2E8F0' : kind === 'snow' ? '#F8FAFC' : '#BAE6FD';
    for (let k = 0; k < count; k++) {
      const sp = this.splashes[this._splashCursor];
      this._splashCursor = (this._splashCursor + 1) % this.splashes.length;
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'steam' ? 12 + Math.random() * 18 : kind === 'rainstar' ? 0 : 28 + Math.random() * 54;
      sp.active = true;
      sp.x = Math.round((wx + (Math.random() - 0.5) * 10) / 2) * 2;
      sp.y = Math.round((wy + (Math.random() - 0.5) * 6) / 2) * 2;
      sp.vx = Math.cos(ang) * spd;
      sp.vy = kind === 'steam' ? -(22 + Math.random() * 26) : kind === 'rainstar' ? 0 : Math.sin(ang) * spd * 0.5 - 24;
      sp.life = kind === 'steam' ? 0.55 + Math.random() * 0.25 : kind === 'rainstar' ? 0.18 : 0.24 + Math.random() * 0.14;
      sp.maxLife = sp.life;
      sp.color = color;
      sp.size = kind === 'steam' ? 4 : 3;
      sp.kind = kind;
    }
  }

  /**
   * Stamp crisp 3-tone directional pixel-art footprint/track into the snow heightmap.
   */
  stampSnowTrail(wx, wy, worldRadius = 12, depthStrength = 0.88) {
    if (this.snowDepth < 0.12) return;
    if (!this._isWalkableFloor(wx, wy, 4)) return;
    const cx = Math.round((wx + this.arenaHalf) * this.snowScale);
    const cy = Math.round((wy + this.arenaHalf) * this.snowScale);
    const rx = Math.max(2, Math.round(worldRadius * this.snowScale));
    const ry = Math.max(1, Math.round(rx * 0.72));
    if (cx < -rx || cy < -ry || cx >= this.snowRes + rx || cy >= this.snowRes + ry) return;

    // 1. Carve crisp pixel-stepped depression out of snow blanket
    const sctx = this.snowCtx;
    sctx.save();
    sctx.globalCompositeOperation = 'destination-out';
    sctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.95, depthStrength).toFixed(2)})`;
    sctx.fillRect(cx - rx + 1, cy - ry, Math.max(2, rx * 2 - 2), ry * 2);
    sctx.fillRect(cx - rx, cy - ry + 1, rx * 2, Math.max(1, ry * 2 - 2));
    sctx.restore();

    // 2. Stamp 3-tone pixel directional shading (WALL #647CBA, DEEP #92ACE0, LIP #FAFDFF)
    const dctx = this.snowShadeCtx;
    dctx.save();
    // Bright pushed-up snow lip below-right
    dctx.fillStyle = 'rgba(250, 253, 255, 0.82)';
    dctx.fillRect(cx - rx + 1, cy + ry, Math.max(2, rx * 2 - 1), 1);
    // Dark top-left recessed wall shadow
    dctx.fillStyle = 'rgba(100, 124, 186, 0.72)';
    dctx.fillRect(cx - rx, cy - ry, Math.max(2, rx * 2 - 1), 1);
    dctx.fillRect(cx - rx, cy - ry, 1, Math.max(2, ry * 2 - 1));
    // Soft blue inner dent
    dctx.fillStyle = 'rgba(146, 172, 224, 0.50)';
    dctx.fillRect(cx - rx + 1, cy - ry + 1, Math.max(1, rx * 2 - 2), Math.max(1, ry * 2 - 1));
    dctx.restore();
  }

  applyThermalImpact(wx, wy, worldRadius = 90) {
    if (this.snowDepth > 0.08) {
      const cx = Math.round((wx + this.arenaHalf) * this.snowScale);
      const cy = Math.round((wy + this.arenaHalf) * this.snowScale);
      const r = Math.max(4, Math.round(worldRadius * this.snowScale));
      this.snowCtx.save();
      this.snowCtx.globalCompositeOperation = 'destination-out';
      this.snowCtx.fillStyle = 'rgba(0, 0, 0, 0.92)';
      this.snowCtx.beginPath();
      this.snowCtx.arc(cx, cy, r, 0, Math.PI * 2);
      this.snowCtx.fill();
      this.snowCtx.restore();

      this.snowShadeCtx.save();
      this.snowShadeCtx.globalCompositeOperation = 'destination-out';
      this.snowShadeCtx.beginPath();
      this.snowShadeCtx.arc(cx, cy, r + 2, 0, Math.PI * 2);
      this.snowShadeCtx.fill();
      this.snowShadeCtx.restore();

      this.emitSplash(wx, wy, 5, 'steam');
    }
    const pIdx = this.findPuddleAt(wx, wy);
    if (pIdx >= 0) {
      this.emitRipple(wx, wy, Math.min(72, worldRadius * 0.6), 0.95, pIdx);
      this.emitSplash(wx, wy, 6, 'drop');
    }
  }

  update(dt, weatherId, state = {}) {
    const isRain = weatherId === 'rainstorm';
    const isSnow = weatherId === 'snowstorm';
    const isHeat = weatherId === 'heatwave';

    if (isRain) {
      // Rain melts snowpack first; liquid puddles only pool once snow clears below 0.28
      if (this.snowDepth > 0) {
        const melt = Math.min(this.snowDepth, dt * 0.16);
        this.snowDepth -= melt;
        if (this.snowDepth < 0.28) {
          this.wetness = Math.min(1, this.wetness + dt * 0.09 + melt * 0.55);
        } else {
          this.wetness = Math.min(0.14, this.wetness + melt * 0.25);
        }
      } else {
        this.wetness = Math.min(1, this.wetness + dt * 0.095);
      }
    } else if (isSnow) {
      // Freezing snowpack buries/freezes existing liquid puddles rapidly
      this.snowDepth = Math.min(1, this.snowDepth + dt * 0.085);
      const freezeRate = this.snowDepth > 0.12 ? 0.42 : 0.24;
      this.wetness = Math.max(0, this.wetness - dt * freezeRate);
    } else if (isHeat) {
      this.wetness = Math.max(0, this.wetness - dt * 0.095);
      this.snowDepth = Math.max(0, this.snowDepth - dt * 0.12);
    } else {
      this.wetness = Math.max(0, this.wetness - dt * 0.025);
      this.snowDepth = Math.max(0, this.snowDepth - dt * 0.018);
    }
    this.heatIntensity += ((isHeat ? 1 : 0) - this.heatIntensity) * Math.min(1, dt * 2.2);

    const puddleVis = this.getPuddleVisibility();
    if (puddleVis < 0.04) {
      for (let i = 0; i < this.ripples.length; i++) this.ripples[i].active = false;
    }

    this._replenishTimer += dt;
    if (this._replenishTimer >= 0.25) {
      this._replenishTimer = 0;
      if (isSnow && this.snowDepth > 0.02) {
        this.snowCtx.save();
        this.snowCtx.globalAlpha = 0.09;
        this.snowCtx.drawImage(this.snowDriftCanvas, 0, 0);
        this.snowCtx.restore();
        this.snowShadeCtx.save();
        this.snowShadeCtx.globalCompositeOperation = 'destination-out';
        this.snowShadeCtx.fillStyle = 'rgba(0, 0, 0, 0.06)';
        this.snowShadeCtx.fillRect(0, 0, this.snowRes, this.snowRes);
        this.snowShadeCtx.restore();
      } else if (this.snowDepth <= 0.01) {
        this.snowCtx.clearRect(0, 0, this.snowRes, this.snowRes);
        this.snowShadeCtx.clearRect(0, 0, this.snowRes, this.snowRes);
      } else if (isRain || isHeat) {
        // Soft uniform melt erosion of snow blanket
        this.snowCtx.save();
        this.snowCtx.globalCompositeOperation = 'destination-out';
        this.snowCtx.fillStyle = 'rgba(0, 0, 0, 0.12)';
        this.snowCtx.fillRect(0, 0, this.snowRes, this.snowRes);
        this.snowCtx.restore();
      }
    }

    const p = state.player;
    if (p) {
      if (!this._hasLastPlayer) {
        this._lastPlayerX = p.x;
        this._lastPlayerY = p.y;
        this._hasLastPlayer = true;
      } else {
        const dist = Math.hypot(p.x - this._lastPlayerX, p.y - this._lastPlayerY);
        this._lastPlayerX = p.x;
        this._lastPlayerY = p.y;
        this._playerStride += dist;

        if (this._playerStride >= 22) {
          this._playerStride = 0;
          const footY = p.y + (p.radius || 14) * 0.65;
          const pIdx = this.findPuddleAt(p.x, footY);
          if (pIdx >= 0) {
            this.emitRipple(p.x, footY, p.boostTimer > 0 ? 40 : 28, 0.88, pIdx);
            this.emitSplash(p.x, footY, p.boostTimer > 0 ? 5 : 3, 'drop');
          }
          if (this.snowDepth >= 0.14) {
            const side = (Math.floor(state.elapsed * 8) % 2 === 0 ? -5 : 5);
            this.stampSnowTrail(p.x + side, footY, p.boostTimer > 0 ? 18 : 13, 0.9);
            if (p.boostTimer > 0) this.emitSplash(p.x, footY, 3, 'snow');
          }
        }
      }
    }

    const enemies = state.enemies;
    if (enemies && (this.snowDepth >= 0.16 || this.wetness >= 0.15) && Math.random() < dt * 16) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e || e.hp <= 0) continue;
        if (!e.spec?.isBoss && !e.spec?.isMidBoss && !e.spec?.isMiniBoss && (e.radius || 0) < 22) continue;
        const fy = e.y + (e.radius || 20) * 0.6;
        if (this.snowDepth >= 0.16) {
          this.stampSnowTrail(e.x, fy, Math.min(34, (e.radius || 20) * 0.85), 0.92);
        }
        const pIdx = this.findPuddleAt(e.x, fy);
        if (pIdx >= 0 && Math.random() < 0.4) {
          this.emitRipple(e.x, fy, 42, 0.82, pIdx);
        }
      }
    }

    const trucks = state.trucks;
    if (trucks && trucks.length > 0 && this.snowDepth >= 0.14) {
      for (let i = 0; i < trucks.length; i++) {
        const tr = trucks[i];
        this.stampSnowTrail(tr.x, tr.y, 28, 0.95);
      }
    }

    // Raindrop puddle impacts + ground raindrop splash stars (only when liquid puddles are exposed)
    if (isRain && puddleVis > 0.10 && this.puddles.length > 0) {
      this._raindropTimer += dt;
      if (this._raindropTimer >= 0.075) {
        this._raindropTimer = 0;
        const idx = Math.floor(Math.random() * this.puddles.length);
        const pd = this.puddles[idx];
        const scale = 0.45 + 0.55 * Math.sqrt(puddleVis);
        const a = Math.random() * Math.PI * 2;
        const rr = Math.sqrt(Math.random()) * pd.r * 0.72 * scale;
        const rx = pd.x + Math.cos(a) * rr;
        const ry = pd.y + Math.sin(a) * rr * pd.aspectY;
        this.emitRipple(rx, ry, 14 + Math.random() * 14, 0.68, idx);
        if (p) {
          // Ground pixel raindrop splash star near camera
          this.emitSplash(p.x + (Math.random() - 0.5) * 520, p.y + (Math.random() - 0.5) * 380, 1, 'rainstar');
        }
      }
    }

    if (isHeat && puddleVis > 0.08 && this.puddles.length > 0) {
      this._steamTimer += dt;
      if (this._steamTimer >= 0.22) {
        this._steamTimer = 0;
        const pd = this.puddles[Math.floor(Math.random() * this.puddles.length)];
        this.emitSplash(pd.x + (Math.random() - 0.5) * pd.r, pd.y + (Math.random() - 0.5) * pd.r * 0.5, 2, 'steam');
      }
    }

    for (let i = 0; i < this.ripples.length; i++) {
      const rp = this.ripples[i];
      if (!rp.active) continue;
      rp.life -= dt;
      if (rp.life <= 0) {
        rp.active = false;
        continue;
      }
      const prog = 1 - rp.life / rp.maxLife;
      rp.r = 4 + (rp.maxR - 4) * (1 - (1 - prog) * (1 - prog));
    }

    for (let i = 0; i < this.splashes.length; i++) {
      const sp = this.splashes[i];
      if (!sp.active) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.active = false;
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (sp.kind === 'drop' || sp.kind === 'snow') sp.vy += 120 * dt;
    }
  }

  /**
   * Draw a stepped 16-bit pixel-art elliptical ripple (quantized 3px blocks, 2-tone crest/trough).
   */
  _drawPixelRipple(ctx, cx, cy, rx, ry, fade) {
    const segs = rx > 22 ? 20 : 14;
    const step = 3;
    const troughCol = `rgba(8, 47, 73, ${(fade * 0.72).toFixed(3)})`;
    const crestCol = `rgba(224, 242, 254, ${(fade * 0.90).toFixed(3)})`;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const px = Math.round((cx + Math.cos(a) * rx) / step) * step;
      const py = Math.round((cy + Math.sin(a) * ry) / step) * step;
      ctx.fillStyle = troughCol;
      ctx.fillRect(px, py + 2, step, step);
      ctx.fillStyle = crestCol;
      ctx.fillRect(px, py, step, step);
    }
  }

  renderGround(ctx, camX, camY, viewW, viewH, state = {}) {
    const elapsed = state.elapsed || 0;
    const pad = 120;
    const minX = camX - pad;
    const maxX = camX + viewW + pad;
    const minY = camY - pad;
    const maxY = camY + viewH + pad;

    const puddleVis = this.getPuddleVisibility();

    // A. Wet ground darkening (overscanned so camera zoom/shake never clips edges)
    const overscan = 280;
    if (puddleVis > 0.03) {
      ctx.save();
      ctx.fillStyle = `rgba(6, 14, 28, ${(puddleVis * 0.16).toFixed(3)})`;
      ctx.fillRect(camX - overscan, camY - overscan, viewW + overscan * 2, viewH + overscan * 2);
      ctx.restore();
    }

    // B. Crisp Pixel-Art Puddle Basins + Stepped Reflections & Ripples (strictly suppressed under snow)
    if (puddleVis > 0.04) {
      const scale = 0.45 + 0.55 * Math.sqrt(puddleVis);
      const lights = state.lights || [];
      const player = state.player;
      const enemies = state.enemies || [];

      for (let i = 0; i < this.puddles.length; i++) {
        const pd = this.puddles[i];
        const pr = pd.r * scale;
        if (pd.x + pr < minX || pd.x - pr > maxX || pd.y + pr < minY || pd.y - pr > maxY) continue;

        const dw = Math.round(pd.spriteW * scale);
        const dh = Math.round(pd.spriteH * scale);
        const dx = Math.round(pd.x - dw * 0.5);
        const dy = Math.round(pd.y - dh * 0.5);

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.min(0.84, 0.24 + puddleVis * 0.60);
        ctx.drawImage(pd.sprite, dx, dy, dw, dh);

        // Animated pixel specular glint bars inside puddle
        const glintShift = Math.round(Math.sin(elapsed * 2.6 + pd.shimmerPhase) * 3) * 4;
        ctx.fillStyle = `rgba(186, 230, 253, ${(0.34 * puddleVis).toFixed(3)})`;
        ctx.fillRect(Math.round(pd.x - pr * 0.35 + glintShift), Math.round(pd.y - pr * 0.18), 16, 3);
        ctx.fillRect(Math.round(pd.x + pr * 0.08 - glintShift), Math.round(pd.y + pr * 0.12), 12, 3);

        // Stepped pixel reflections of nearby streetlamps / lanterns
        for (let l = 0; l < lights.length; l++) {
          const lt = lights[l];
          const lx = lt.x;
          const ly = lt.y;
          if (Math.abs(lx - pd.x) > pr * 0.95 || Math.abs(ly + 18 - pd.y) > pr * pd.aspectY * 1.1) continue;
          const col = lt.color || '#38BDF8';
          const rx = Math.round((lx + Math.sin(elapsed * 5 + l) * 3) / 4) * 4;
          const ry = Math.round((ly + 18) / 4) * 4;
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.28 * puddleVis;
          ctx.fillRect(rx - 12, ry - 4, 24, 4);
          ctx.globalAlpha = 0.18 * puddleVis;
          ctx.fillRect(rx - 16, ry, 32, 4);
          ctx.fillRect(rx - 8, ry + 5, 16, 3);
        }

        // Stepped pixel inverted silhouette reflection of Player
        if (player && Math.abs(player.x - pd.x) < pr * 0.85 && Math.abs(player.y + 18 - pd.y) < pr * pd.aspectY * 0.92) {
          const wave = Math.round(Math.sin(elapsed * 8 + player.x * 0.05) * 2) * 2;
          const px = Math.round(player.x / 2) * 2;
          const py = Math.round((player.y + 16) / 2) * 2;
          ctx.globalAlpha = 0.28 * puddleVis;
          ctx.fillStyle = '#7DD3FC';
          ctx.fillRect(px - 8 + wave, py, 16, 4);
          ctx.fillStyle = '#FB7299';
          ctx.fillRect(px - 10 - wave, py + 5, 20, 4);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(px - 6 + wave, py + 10, 12, 4);
        }

        // Stepped pixel inverted reflections of nearby Bosses
        for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
          const en = enemies[eIdx];
          if (!en || en.hp <= 0) continue;
          if (!en.spec?.isBoss && !en.spec?.isMidBoss && !en.spec?.isMiniBoss) continue;
          const er = en.radius || 28;
          if (Math.abs(en.x - pd.x) > pr * 0.9 || Math.abs(en.y + er * 0.7 - pd.y) > pr * pd.aspectY * 0.95) continue;
          const wave = Math.round(Math.sin(elapsed * 7 + eIdx) * 3) * 2;
          const ex = Math.round(en.x / 2) * 2;
          const ey = Math.round((en.y + er * 0.72) / 2) * 2;
          ctx.globalAlpha = 0.24 * puddleVis;
          ctx.fillStyle = en.spec?.accent || '#F43F5E';
          ctx.fillRect(ex - er * 0.55 + wave, ey, er * 1.1, 5);
          ctx.fillRect(ex - er * 0.4 - wave, ey + 6, er * 0.8, 5);
          ctx.fillRect(ex - er * 0.25 + wave, ey + 12, er * 0.5, 4);
        }

        // Crisp 16-bit stepped elliptical water ripples inside this puddle
        ctx.globalAlpha = 1;
        for (let rIdx = 0; rIdx < this.ripples.length; rIdx++) {
          const rp = this.ripples[rIdx];
          if (!rp.active) continue;
          if (rp.puddleIdx >= 0 && rp.puddleIdx !== i) continue;
          if (Math.abs(rp.x - pd.x) > pr * 0.92 || Math.abs(rp.y - pd.y) > pr * pd.aspectY * 0.95) continue;
          const fade = Math.max(0, rp.life / rp.maxLife) * rp.alpha * puddleVis;
          this._drawPixelRipple(ctx, rp.x, rp.y, rp.r, rp.r * 0.62, fade);
        }

        ctx.restore();
      }
    }

    // C. Deformable Bayer-dithered pixel snow blanket + 3-tone footprints (overscanned for camera zoom/shake!)
    if (this.snowDepth > 0.03) {
      const sx = Math.max(0, Math.floor((camX - overscan + this.arenaHalf) * this.snowScale));
      const sy = Math.max(0, Math.floor((camY - overscan + this.arenaHalf) * this.snowScale));
      const ex = Math.min(this.snowRes, Math.ceil((camX + viewW + overscan + this.arenaHalf) * this.snowScale));
      const ey = Math.min(this.snowRes, Math.ceil((camY + viewH + overscan + this.arenaHalf) * this.snowScale));
      const sw = ex - sx;
      const sh = ey - sy;
      if (sw > 0 && sh > 0) {
        const dx = sx / this.snowScale - this.arenaHalf;
        const dy = sy / this.snowScale - this.arenaHalf;
        const dw = sw / this.snowScale;
        const dh = sh / this.snowScale;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = Math.min(0.68, this.snowDepth * 0.68);
        ctx.drawImage(this.snowCanvas, sx, sy, sw, sh, dx, dy, dw, dh);
        ctx.globalAlpha = Math.min(0.78, this.snowDepth * 0.88);
        ctx.drawImage(this.snowShadeCanvas, sx, sy, sw, sh, dx, dy, dw, dh);
        ctx.restore();
      }
    }

    // D. Pixel splashes, snow puffs, heatwave steam & ground raindrop splash stars
    for (let i = 0; i < this.splashes.length; i++) {
      const sp = this.splashes[i];
      if (!sp.active) continue;
      if (sp.x < minX || sp.x > maxX || sp.y < minY || sp.y > maxY) continue;
      const ratio = Math.max(0, sp.life / sp.maxLife);
      ctx.save();
      if (sp.kind === 'rainstar') {
        // 3-frame pixel raindrop ground impact burst ('+' -> 'x' -> fading corners)
        ctx.globalAlpha = ratio * 0.72;
        ctx.fillStyle = '#BAE6FD';
        const px = Math.round(sp.x);
        const py = Math.round(sp.y);
        if (ratio > 0.6) {
          ctx.fillRect(px - 1, py - 1, 2, 2);
          ctx.fillRect(px - 4, py, 2, 2);
          ctx.fillRect(px + 2, py, 2, 2);
        } else {
          ctx.fillRect(px - 5, py - 2, 2, 2);
          ctx.fillRect(px + 3, py - 2, 2, 2);
          ctx.fillRect(px - 3, py + 2, 2, 2);
          ctx.fillRect(px + 1, py + 2, 2, 2);
        }
      } else {
        ctx.globalAlpha = ratio * (sp.kind === 'steam' ? 0.42 : 0.85);
        ctx.fillStyle = sp.color;
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
      }
      ctx.restore();
    }
  }
}
