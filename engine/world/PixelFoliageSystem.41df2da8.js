/**
 * PixelFoliageSystem — Reusable 2.5D Pixel-Art Vegetation & Light-Glow System
 *
 * Features:
 * 1. Carpeted Physical Grass Field:
 *    - Dense grid-jittered multi-blade pixel grass & wildflowers across arbitrary zones
 *    - Per-tuft 2nd-order spring physics (wind waves, entity trampling/parting, slash & explosion impulses)
 *    - Pixel ray-traced light sampling & post-GI additive pixel rim-glow on illuminated blade tips
 * 2. Detailed Multi-Layer 2.5D Physical Pixel Trees & Bushes:
 *    - Flared roots, gnarled 3-tone grooved bark trunk, exposed articulated branch forks
 *    - 6-7 independent organic Bayer-dithered pixel leaf clusters with hierarchical spring sway
 *    - Entity-brush & combat-hit leaf cluster shake + fluttering spiraling fallen pixel leaves
 *    - Directional light-facing canopy rim highlights + post-GI pixel bloom halo
 *    - 3 damage stages (intact -> damaged with stripped boughs -> stump)
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexToRgb(hex) {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return [254, 240, 138];
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function blendHex(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const k = clamp(t, 0, 1);
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const b = Math.round(b1 + (b2 - b1) * k);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export class PixelFoliageSystem {
  constructor(opts = {}) {
    this.pixelSize = opts.pixelSize || 2;
    this.tufts = [];
    this.treeStates = new Map();
    this.fallingLeaves = [];
    this.grassClippings = [];
    this.elapsed = 0;
    this.windX = 10;
    this.windY = 2;
    this._cachedLights = [];
  }

  clear() {
    this.tufts = [];
    this.treeStates.clear();
    this.fallingLeaves = [];
    this.grassClippings = [];
  }

  /**
   * Populates a dense, carpeted pixel grass zone with multi-blade tufts & wildflowers.
   * @param {Object} zone - { x, y, w, h, stepX, stepY, palette, flowerColors, flowerChance, seed }
   */
  addGrassZone(zone) {
    const {
      x = 0,
      y = 0,
      w = 400,
      h = 160,
      stepX = 14,
      stepY = 12,
      palette = ['#1F5127', '#2E7D32', '#4CAF50', '#86EFAC'],
      flowerColors = ['#FACC15', '#FB7185', '#F8FAFC'],
      flowerChance = 0.085,
      seed = 1337,
    } = zone;

    const rand = seededRand(seed);
    for (let gy = y + 4; gy < y + h - 4; gy += stepY) {
      for (let gx = x + 4; gx < x + w - 4; gx += stepX) {
        const jx = Math.round((gx + (rand() - 0.5) * stepX * 0.72) / 2) * 2;
        const jy = Math.round((gy + (rand() - 0.5) * stepY * 0.68) / 2) * 2;
        const tall = rand() < 0.34;
        const hasFlower = rand() < flowerChance;
        this.tufts.push({
          x: jx,
          y: jy,
          h1: tall ? 10 : 8,
          h2: tall ? 14 : 10,
          h3: tall ? 12 : 8,
          phase: rand() * Math.PI * 2,
          stiff: 42 + rand() * 20,
          bend: 0,
          bendVel: 0,
          squash: 0,
          palette,
          hasFlower,
          flowerColor: flowerColors[Math.floor(rand() * flowerColors.length)],
          // Cached per-frame pixel ray-trace lighting state
          glowLevel: 0,
          glowColor: '#FEF08A',
          glowDirX: 0,
        });
      }
    }
  }

  /**
   * Ensures every tree/bush prop has rich hierarchical physical branch & leaf-cluster state.
   */
  syncFromProps(props = []) {
    const activeIds = new Set();
    for (const p of props) {
      if (p.kind !== 'tree' && p.kind !== 'bush') continue;
      activeIds.add(p.id);
      if (!this.treeStates.has(p.id)) {
        this.treeStates.set(p.id, this._createFoliageNode(p));
      }
    }
    for (const id of this.treeStates.keys()) {
      if (!activeIds.has(id)) this.treeStates.delete(id);
    }
  }

  _createFoliageNode(prop) {
    const rand = seededRand(Math.round(prop.x * 31 + prop.y * 17) + 99);
    const pal = prop.palette || ['#1B4332', '#2D6A4F', '#40916C', '#74C69D'];

    if (prop.kind === 'bush') {
      const clusters = [
        { dx: -16, dy: -12, rx: 14, ry: 11, layer: 0, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.0 },
        { dx: 16, dy: -11, rx: 14, ry: 11, layer: 0, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.0 },
        { dx: 0, dy: -18, rx: 18, ry: 13, layer: 1, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.15 },
        { dx: -8, dy: -22, rx: 12, ry: 9, layer: 2, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.3 },
        { dx: 9, dy: -21, rx: 11, ry: 9, layer: 2, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.25 },
      ];
      const berries = [
        { dx: -12, dy: -14, col: '#FB7185' },
        { dx: 4, dy: -20, col: '#FACC15' },
        { dx: 14, dy: -12, col: '#FB7185' },
        { dx: -3, dy: -11, col: '#F8FAFC' },
      ];
      return {
        kind: 'bush',
        palette: pal,
        trunkSway: 0,
        trunkVel: 0,
        clusters,
        berries,
        lastHitFlash: 0,
        glowLevel: 0,
        glowColor: '#FEF08A',
        glowDirX: 0,
      };
    }

    // Detailed Multi-Layer 2.5D Tree: 7 organic leaf clusters + 3 branch forks
    const clusters = [
      // Back / lower shadow boughs
      { dx: -26, dy: -56, rx: 20, ry: 15, layer: 0, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.15 },
      { dx: 26, dy: -54, rx: 20, ry: 15, layer: 0, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.15 },
      { dx: 0, dy: -64, rx: 26, ry: 18, layer: 0, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 0.9 },
      // Mid lush boughs
      { dx: -20, dy: -76, rx: 22, ry: 16, layer: 1, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.3 },
      { dx: 20, dy: -74, rx: 21, ry: 16, layer: 1, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.3 },
      // Upper crown & sunlit crest
      { dx: -6, dy: -90, rx: 22, ry: 16, layer: 2, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.55 },
      { dx: 10, dy: -88, rx: 18, ry: 14, layer: 2, ox: 0, oy: 0, vx: 0, vy: 0, phase: rand() * 6.28, flex: 1.6 },
    ];
    return {
      kind: 'tree',
      palette: pal,
      trunkSway: 0,
      trunkVel: 0,
      clusters,
      lastHitFlash: 0,
      glowLevel: 0,
      glowColor: '#FEF08A',
      glowDirX: 0,
      leafTimer: 0.8 + rand() * 2.2,
    };
  }

  /**
   * Radial wind / combat shockwave impulse affecting grass blades, tree branches, and shedding leaves.
   */
  applyImpulse(x, y, radius = 120, strength = 1.0, props = []) {
    const r2 = radius * radius;
    let clipped = 0;
    for (let i = 0; i < this.tufts.length; i++) {
      const t = this.tufts[i];
      const dx = t.x - x;
      const dy = t.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < r2 && d2 > 0.1) {
        const d = Math.sqrt(d2);
        const falloff = 1 - d / radius;
        const dir = dx >= 0 ? 1 : -1;
        t.bendVel += dir * falloff * 52 * strength;
        t.squash = Math.min(1, t.squash + falloff * 0.65 * strength);
        if (clipped < 10 && falloff > 0.35 && Math.random() < 0.25) {
          clipped += 1;
          this.grassClippings.push({
            x: t.x,
            y: t.y - 6,
            vx: (dx / d) * (60 + Math.random() * 90) * strength,
            vy: -45 - Math.random() * 65,
            color: t.palette[2] || '#4CAF50',
            life: 0.55 + Math.random() * 0.35,
            maxLife: 0.9,
          });
        }
      }
    }

    for (const p of props) {
      if (!p.alive || (p.kind !== 'tree' && p.kind !== 'bush')) continue;
      const node = this.treeStates.get(p.id);
      if (!node) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius + 70) {
        const falloff = clamp(1 - d / (radius + 70), 0.15, 1);
        const dir = dx >= 0 ? 1 : -1;
        this.shakeTree(p, dir * strength * falloff * 1.4, Math.ceil(6 * falloff * strength));
      }
    }
  }

  /**
   * Shakes a specific tree/bush (on weapon hit, collision brush, or gust) and sheds fluttering pixel leaves.
   */
  shakeTree(prop, impulseX = 1.0, leafCount = 7) {
    const node = this.treeStates.get(prop.id);
    if (!node) return;
    node.trunkVel += impulseX * 26;
    for (const cl of node.clusters) {
      cl.vx += impulseX * (28 + Math.random() * 24) * cl.flex;
      cl.vy += (-12 - Math.random() * 18) * Math.abs(impulseX);
    }
    this._spawnFallingLeaves(prop, node, leafCount, impulseX);
  }

  _spawnFallingLeaves(prop, node, count, dirHint = 1) {
    const pal = node.palette;
    const isBush = node.kind === 'bush';
    for (let i = 0; i < count; i++) {
      if (this.fallingLeaves.length > 96) this.fallingLeaves.shift();
      const cl = node.clusters[i % node.clusters.length];
      this.fallingLeaves.push({
        x: prop.x + cl.dx + (Math.random() - 0.5) * cl.rx * 1.4,
        y: prop.y + cl.dy + (Math.random() - 0.5) * cl.ry,
        groundY: prop.y + (Math.random() - 0.3) * 14,
        vx: dirHint * (18 + Math.random() * 38) + this.windX * 0.6,
        vy: isBush ? (-20 - Math.random() * 20) : (8 + Math.random() * 22),
        swayPhase: Math.random() * Math.PI * 2,
        swayFreq: 4.5 + Math.random() * 3.5,
        color: pal[1 + (i % Math.max(1, pal.length - 1))] || '#4CAF50',
        hiColor: pal[pal.length - 1] || '#86EFAC',
        life: 1.6 + Math.random() * 1.2,
        maxLife: 2.8,
      });
    }
  }

  /**
   * Steps spring physics for visible grass tufts, tree branches/leaf clusters, and falling leaves,
   * and evaluates pixel ray-traced light exposure from all active world & combat lights.
   */
  update(dt, { entities = [], lights = [], props = [], windX = 10, windY = 2, viewBounds = null } = {}) {
    const safeDt = Math.min(0.035, Math.max(0.004, dt));
    this.elapsed += safeDt;
    this.windX = windX;
    this.windY = windY;
    this._cachedLights = lights;
    this.syncFromProps(props);

    const minX = viewBounds ? viewBounds.x - 60 : -9999;
    const maxX = viewBounds ? viewBounds.x + viewBounds.w + 60 : 9999;
    const minY = viewBounds ? viewBounds.y - 60 : -9999;
    const maxY = viewBounds ? viewBounds.y + viewBounds.h + 60 : 9999;

    const t = this.elapsed;
    const windBase = clamp(windX * 0.16, -4.5, 4.5);

    // 1. Update grass tufts inside camera bounds
    for (let i = 0; i < this.tufts.length; i++) {
      const g = this.tufts[i];
      if (g.x < minX || g.x > maxX || g.y < minY || g.y > maxY) continue;

      const gust = Math.sin(t * 2.4 + g.x * 0.014 + g.y * 0.011 + g.phase) * 2.2
        + Math.sin(t * 5.2 + g.x * 0.032) * 0.85;
      let targetBend = windBase + gust;
      let targetSquash = 0;

      // Entity trampling & parting physics
      for (let eIdx = 0; eIdx < entities.length; eIdx++) {
        const ent = entities[eIdx];
        const dx = g.x - ent.x;
        const dy = g.y - ent.y;
        const r = (ent.radius || 16) + 14;
        const d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          const d = Math.sqrt(d2) || 0.1;
          const frac = 1 - d / r;
          const pushDir = dx >= 0 ? 1 : -1;
          const speedBoost = 1 + Math.min(1.4, Math.hypot(ent.vx || 0, ent.vy || 0) / 180);
          targetBend += pushDir * frac * 9.5 * speedBoost;
          targetSquash = Math.max(targetSquash, frac * 0.72);
        }
      }

      // 2nd-order damped spring integration
      const acc = (targetBend - g.bend) * g.stiff - g.bendVel * 8.5;
      g.bendVel += acc * safeDt;
      g.bend = clamp(g.bend + g.bendVel * safeDt, -10, 10);
      g.squash += (targetSquash - g.squash) * Math.min(1, safeDt * 12);

      // Evaluate pixel ray-traced light exposure
      let bestGlow = 0;
      let bestColor = '#FEF08A';
      let bestDirX = 0;
      for (let lIdx = 0; lIdx < lights.length; lIdx++) {
        const l = lights[lIdx];
        const dx = l.x - g.x;
        const dy = l.y - g.y;
        const lr = (l.r || 150) * 1.12;
        const d2 = dx * dx + dy * dy;
        if (d2 < lr * lr) {
          const d = Math.sqrt(d2);
          const atten = (1 - d / lr) * (1 - d / lr) * (l.intensity ?? 0.85);
          if (atten > bestGlow) {
            bestGlow = atten;
            bestColor = l.color || '#FEF08A';
            bestDirX = dx >= 0 ? 1 : -1;
          }
        }
      }
      g.glowLevel = clamp(bestGlow * 1.35, 0, 1);
      g.glowColor = bestColor;
      g.glowDirX = bestDirX;
    }

    // 2. Update Trees & Bushes hierarchical spring physics
    for (const p of props) {
      if (!p.alive || (p.kind !== 'tree' && p.kind !== 'bush')) continue;
      const node = this.treeStates.get(p.id);
      if (!node) continue;

      // Trigger shake automatically when prop receives a hitFlash
      if (p.hitFlash > 0.08 && node.lastHitFlash <= 0.08) {
        this.shakeTree(p, (Math.random() < 0.5 ? -1 : 1) * 1.35, node.kind === 'bush' ? 5 : 9);
      }
      node.lastHitFlash = p.hitFlash || 0;

      // Entity brushing past tree/bush
      for (let eIdx = 0; eIdx < entities.length; eIdx++) {
        const ent = entities[eIdx];
        const spd = Math.hypot(ent.vx || 0, ent.vy || 0);
        if (spd < 20) continue;
        const dx = p.x - ent.x;
        const dy = p.y - ent.y;
        const brushR = node.kind === 'bush' ? 36 : 44;
        if (dx * dx + dy * dy < brushR * brushR) {
          const push = (ent.vx >= 0 ? 1 : -1) * Math.min(1, spd / 240);
          node.trunkVel += push * 18 * safeDt;
          for (const cl of node.clusters) {
            cl.vx += push * 42 * cl.flex * safeDt;
          }
          if (Math.random() < safeDt * 4.5) {
            this._spawnFallingLeaves(p, node, 1, push);
          }
        }
      }

      // Trunk / root spring
      const trunkWind = Math.sin(t * 1.65 + p.x * 0.02) * 1.8 + windBase * 0.45;
      const trunkAcc = (trunkWind - node.trunkSway) * 34 - node.trunkVel * 6.2;
      node.trunkVel += trunkAcc * safeDt;
      node.trunkSway = clamp(node.trunkSway + node.trunkVel * safeDt, -7, 7);

      // Independent leaf cluster springs
      for (const cl of node.clusters) {
        const cWindX = node.trunkSway * 0.6 + Math.sin(t * 2.5 + cl.phase + p.x * 0.015) * 2.4 * cl.flex;
        const cWindY = Math.cos(t * 2.1 + cl.phase) * 0.9 * cl.flex;
        const ax = (cWindX - cl.ox) * 46 - cl.vx * 6.8;
        const ay = (cWindY - cl.oy) * 52 - cl.vy * 7.2;
        cl.vx += ax * safeDt;
        cl.vy += ay * safeDt;
        cl.ox = clamp(cl.ox + cl.vx * safeDt, -11, 11);
        cl.oy = clamp(cl.oy + cl.vy * safeDt, -7, 7);
      }

      // Ambient gentle leaf shedding on trees
      if (node.kind === 'tree') {
        node.leafTimer -= safeDt;
        if (node.leafTimer <= 0) {
          node.leafTimer = 2.6 + Math.random() * 3.4;
          if (p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY) {
            this._spawnFallingLeaves(p, node, 1, windX >= 0 ? 1 : -1);
          }
        }
      }

      // Evaluate pixel ray-traced light exposure at canopy center
      const cy = p.y - (node.kind === 'bush' ? 16 : 68);
      let bestGlow = 0;
      let bestColor = '#FEF08A';
      let bestDirX = 0;
      for (let lIdx = 0; lIdx < lights.length; lIdx++) {
        const l = lights[lIdx];
        const dx = l.x - p.x;
        const dy = l.y - cy;
        const lr = (l.r || 160) * 1.35;
        const d2 = dx * dx + dy * dy;
        if (d2 < lr * lr) {
          const d = Math.sqrt(d2);
          const atten = (1 - d / lr) * (l.intensity ?? 0.85);
          if (atten > bestGlow) {
            bestGlow = atten;
            bestColor = l.color || '#FEF08A';
            bestDirX = dx >= 0 ? 1 : -1;
          }
        }
      }
      node.glowLevel = clamp(bestGlow * 1.25, 0, 1);
      node.glowColor = bestColor;
      node.glowDirX = bestDirX;
    }

    // 3. Update fluttering falling leaves
    for (let i = this.fallingLeaves.length - 1; i >= 0; i--) {
      const lf = this.fallingLeaves[i];
      lf.life -= safeDt;
      if (lf.life <= 0) {
        this.fallingLeaves.splice(i, 1);
        continue;
      }
      if (lf.y < lf.groundY) {
        lf.x += (lf.vx + Math.sin(t * lf.swayFreq + lf.swayPhase) * 26) * safeDt;
        lf.y += lf.vy * safeDt;
        lf.vx *= Math.exp(-safeDt * 1.8);
        lf.vy = Math.min(34, lf.vy + 26 * safeDt);
      }
    }

    // 4. Update grass clippings
    for (let i = this.grassClippings.length - 1; i >= 0; i--) {
      const gc = this.grassClippings[i];
      gc.life -= safeDt;
      if (gc.life <= 0) {
        this.grassClippings.splice(i, 1);
        continue;
      }
      gc.x += gc.vx * safeDt;
      gc.y += gc.vy * safeDt;
      gc.vy += 190 * safeDt;
      gc.vx *= Math.exp(-safeDt * 3);
    }
  }

  /**
   * Renders the dense carpeted physical grass field (ground pass, before characters).
   */
  renderGrass(ctx, viewBounds = null) {
    const minX = viewBounds ? viewBounds.x - 24 : -9999;
    const maxX = viewBounds ? viewBounds.x + viewBounds.w + 24 : 9999;
    const minY = viewBounds ? viewBounds.y - 24 : -9999;
    const maxY = viewBounds ? viewBounds.y + viewBounds.h + 24 : 9999;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    for (let i = 0; i < this.tufts.length; i++) {
      const g = this.tufts[i];
      if (g.x < minX || g.x > maxX || g.y < minY || g.y > maxY) continue;

      const ps = 2;
      const bx = g.x;
      const by = g.y;
      const bendPx = Math.round(g.bend / 2) * 2;
      const midBend = Math.round((g.bend * 0.5) / 2) * 2;
      const hScale = 1 - g.squash * 0.45;
      const h1 = Math.max(4, Math.round((g.h1 * hScale) / 2) * 2);
      const h2 = Math.max(4, Math.round((g.h2 * hScale) / 2) * 2);
      const h3 = Math.max(4, Math.round((g.h3 * hScale) / 2) * 2);

      const pal = g.palette;
      const tipCol = g.glowLevel > 0.16 ? blendHex(pal[3], g.glowColor, g.glowLevel * 0.72) : pal[3];
      const midCol = g.glowLevel > 0.25 ? blendHex(pal[2], g.glowColor, g.glowLevel * 0.35) : pal[2];

      // Dark root shadow pixel anchor
      ctx.fillStyle = pal[0];
      ctx.fillRect(bx - 4, by - 2, 10, 4);

      // Left blade
      ctx.fillStyle = pal[1];
      ctx.fillRect(bx - 4 + midBend, by - Math.round(h1 * 0.6), ps, Math.round(h1 * 0.6));
      ctx.fillStyle = midCol;
      ctx.fillRect(bx - 4 + bendPx, by - h1, ps, Math.max(2, h1 - Math.round(h1 * 0.5)));

      // Center tall blade
      ctx.fillStyle = pal[1];
      ctx.fillRect(bx + midBend, by - Math.round(h2 * 0.55), ps, Math.round(h2 * 0.55));
      ctx.fillStyle = midCol;
      ctx.fillRect(bx + bendPx, by - h2 + 2, ps, Math.max(2, Math.round(h2 * 0.45)));
      ctx.fillStyle = tipCol;
      ctx.fillRect(bx + bendPx, by - h2, ps, ps);

      // Right blade
      ctx.fillStyle = pal[1];
      ctx.fillRect(bx + 4 + midBend, by - Math.round(h3 * 0.55), ps, Math.round(h3 * 0.55));
      ctx.fillStyle = tipCol;
      ctx.fillRect(bx + 4 + bendPx, by - h3, ps, Math.max(2, Math.round(h3 * 0.45)));

      // Wildflower pixel blossom swaying with blade
      if (g.hasFlower) {
        ctx.fillStyle = '#090D16';
        ctx.fillRect(bx + bendPx - 2, by - h2 - 4, 6, 4);
        ctx.fillStyle = g.flowerColor;
        ctx.fillRect(bx + bendPx - 1, by - h2 - 3, 4, 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(bx + bendPx, by - h2 - 3, 2, 2);
      }
    }

    // Grass clippings
    for (let i = 0; i < this.grassClippings.length; i++) {
      const gc = this.grassClippings[i];
      ctx.globalAlpha = clamp(gc.life / gc.maxLife, 0, 1);
      ctx.fillStyle = gc.color;
      ctx.fillRect(Math.round(gc.x / 2) * 2, Math.round(gc.y / 2) * 2, 4, 2);
    }

    ctx.restore();
  }

  /**
   * Renders a detailed multi-layer 2.5D pixel tree or bush with articulated branches & physical leaf clusters.
   */
  renderTreeOrBush(ctx, prop, timeSec) {
    if (!prop.alive || prop.broken) return;
    let node = this.treeStates.get(prop.id);
    if (!node) {
      node = this._createFoliageNode(prop);
      this.treeStates.set(prop.id, node);
    }

    const shakeX = prop.hitShake > 0 ? Math.round(Math.sin(timeSec * 90) * prop.hitShake * 5) : 0;
    const x = Math.round(prop.x / 2) * 2 + shakeX;
    const y = Math.round(prop.y / 2) * 2;
    const damaged = prop.damageStage >= 1;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (node.kind === 'bush') {
      this._drawDetailedBush(ctx, x, y, node, damaged);
    } else {
      this._drawDetailedTree(ctx, x, y, node, damaged);
    }

    if (prop.hitFlash > 0) {
      ctx.globalAlpha = Math.min(0.55, prop.hitFlash * 4);
      ctx.fillStyle = '#FFFFFF';
      const w = node.kind === 'bush' ? 56 : 84;
      const h = node.kind === 'bush' ? 32 : 104;
      ctx.fillRect(x - w * 0.5, y - h, w, h);
    }

    if (prop.hp < prop.maxHp) {
      const bw = 42;
      const bx = x - bw * 0.5;
      const by = y - (node.kind === 'bush' ? 40 : 114);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = prop.hp / prop.maxHp > 0.45 ? '#FACC15' : '#EF4444';
      ctx.fillRect(bx, by, Math.max(2, Math.round(bw * (prop.hp / prop.maxHp))), 4);
    }

    ctx.restore();
  }

  _drawDetailedTree(ctx, x, y, node, damaged) {
    const pal = node.palette;
    const sway = Math.round(node.trunkSway / 2) * 2;
    const halfSway = Math.round((node.trunkSway * 0.5) / 2) * 2;

    // 1. Dappled Ground Shadow under canopy
    ctx.fillStyle = 'rgba(9, 13, 22, 0.36)';
    ctx.fillRect(x - 36, y - 6, 72, 16);
    ctx.fillRect(x - 28, y - 10, 56, 22);

    // 2. Flared Roots & Gnarled 3-Tone Pixel Bark Trunk
    // Outline
    ctx.fillStyle = '#090D16';
    ctx.fillRect(x - 16, y - 8, 32, 10);
    ctx.fillRect(x - 12, y - 22, 24, 16);
    ctx.fillRect(x - 10 + halfSway, y - 56, 20, 36);

    // Root flare & base bark
    ctx.fillStyle = '#451A03';
    ctx.fillRect(x - 14, y - 6, 28, 6);
    ctx.fillRect(x - 10, y - 20, 20, 16);
    ctx.fillRect(x - 8 + halfSway, y - 54, 16, 36);

    // Mid bark & sunlit bark grain
    ctx.fillStyle = '#78350F';
    ctx.fillRect(x - 10, y - 6, 16, 4);
    ctx.fillRect(x - 8, y - 20, 12, 14);
    ctx.fillRect(x - 6 + halfSway, y - 54, 10, 36);

    ctx.fillStyle = '#B45309';
    ctx.fillRect(x - 6 + halfSway, y - 50, 4, 28);
    ctx.fillRect(x - 8, y - 14, 4, 8);

    // Vertical dark bark crevices + base moss pixels
    ctx.fillStyle = '#290F02';
    ctx.fillRect(x + 2 + halfSway, y - 46, 2, 14);
    ctx.fillRect(x - 2 + halfSway, y - 34, 2, 12);
    ctx.fillStyle = pal[1];
    ctx.fillRect(x - 12, y - 4, 4, 4);
    ctx.fillRect(x + 8, y - 4, 4, 2);

    // 3. Articulated Exposed Branch Forks reaching into the leaf clusters!
    const drawBranch = (x0, y0, x1, y1, thick) => {
      const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3));
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const bx = Math.round((x0 + (x1 - x0) * u) / 2) * 2;
        const by = Math.round((y0 + (y1 - y0) * u) / 2) * 2;
        ctx.fillStyle = '#090D16';
        ctx.fillRect(bx - 2, by - 2, thick + 4, thick + 4);
      }
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const bx = Math.round((x0 + (x1 - x0) * u) / 2) * 2;
        const by = Math.round((y0 + (y1 - y0) * u) / 2) * 2;
        ctx.fillStyle = i % 2 === 0 ? '#78350F' : '#5C2408';
        ctx.fillRect(bx, by, thick, thick);
      }
    };
    const topX = x + sway;
    const topY = y - 52;
    drawBranch(topX - 4, topY, topX - 24 + Math.round(node.clusters[0].ox), topY - 12 + Math.round(node.clusters[0].oy), 6);
    drawBranch(topX + 2, topY, topX + 22 + Math.round(node.clusters[1].ox), topY - 10 + Math.round(node.clusters[1].oy), 6);
    drawBranch(topX - 2, topY - 2, topX + Math.round(node.clusters[2].ox * 0.7), topY - 24, 6);

    // 4. Layered Organic Bayer-Dithered Pixel Leaf Clusters (each with independent spring physics!)
    const activeClusters = damaged ? node.clusters.slice(1, 6) : node.clusters;
    for (let i = 0; i < activeClusters.length; i++) {
      const cl = activeClusters[i];
      const cx = Math.round((x + cl.dx + cl.ox) / 2) * 2;
      const cy = Math.round((y + cl.dy + cl.oy) / 2) * 2;
      this._drawOrganicLeafCluster(ctx, cx, cy, cl.rx, cl.ry, pal, cl.layer, node.glowLevel, node.glowColor, node.glowDirX);
    }
  }

  _drawDetailedBush(ctx, x, y, node, damaged) {
    const pal = node.palette;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.34)';
    ctx.fillRect(x - 28, y - 4, 56, 10);

    const activeClusters = damaged ? node.clusters.slice(0, 3) : node.clusters;
    for (let i = 0; i < activeClusters.length; i++) {
      const cl = activeClusters[i];
      const cx = Math.round((x + cl.dx + cl.ox) / 2) * 2;
      const cy = Math.round((y + cl.dy + cl.oy) / 2) * 2;
      this._drawOrganicLeafCluster(ctx, cx, cy, cl.rx, cl.ry, pal, cl.layer, node.glowLevel, node.glowColor, node.glowDirX);
    }

    if (!damaged && node.berries) {
      const topCl = node.clusters[2];
      for (const b of node.berries) {
        const bx = Math.round((x + b.dx + topCl.ox) / 2) * 2;
        const by = Math.round((y + b.dy + topCl.oy) / 2) * 2;
        ctx.fillStyle = '#090D16';
        ctx.fillRect(bx - 1, by - 1, 6, 6);
        ctx.fillStyle = b.col;
        ctx.fillRect(bx, by, 4, 4);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(bx, by, 2, 2);
      }
    }
  }

  _drawOrganicLeafCluster(ctx, cx, cy, rx, ry, pal, layer, glowLevel, glowColor, glowDirX) {
    const ps = 2;
    const rx2 = Math.round(rx / 2) * 2;
    const ry2 = Math.round(ry / 2) * 2;
    const rMidX = Math.max(4, Math.round((rx2 * 0.78) / 2) * 2);
    const rTopX = Math.max(4, Math.round((rx2 * 0.52) / 2) * 2);
    const rMidY = Math.max(4, Math.round((ry2 * 0.72) / 2) * 2);
    const rCoreY = Math.max(4, Math.round((ry2 * 0.42) / 2) * 2);

    // 1. Outer `#090D16` 3-tier rounded pixel oval silhouette
    ctx.fillStyle = '#090D16';
    ctx.fillRect(cx - rx2 - 2, cy - rCoreY, (rx2 + 2) * 2, rCoreY * 2);
    ctx.fillRect(cx - rMidX - 2, cy - rMidY, (rMidX + 2) * 2, rMidY * 2);
    ctx.fillRect(cx - rTopX - 2, cy - ry2 - 2, (rTopX + 2) * 2, (ry2 + 2) * 2);

    // 2. Deep shadow canopy body (3-tier rounded oval)
    ctx.fillStyle = pal[0];
    ctx.fillRect(cx - rx2, cy - rCoreY, rx2 * 2, rCoreY * 2);
    ctx.fillRect(cx - rMidX, cy - rMidY, rMidX * 2, rMidY * 2);
    ctx.fillRect(cx - rTopX, cy - ry2, rTopX * 2, ry2 * 2);

    // 3. Mid foliage volume (shifted upward for 2.5D top-down volume)
    ctx.fillStyle = pal[1];
    ctx.fillRect(cx - rx2 + 2, cy - rCoreY - 2, rx2 * 2 - 4, Math.max(4, rCoreY * 2 - 2));
    ctx.fillRect(cx - rMidX + 2, cy - rMidY, rMidX * 2 - 4, Math.max(4, rMidY * 2 - 4));
    ctx.fillRect(cx - rTopX + 2, cy - ry2, rTopX * 2 - 4, Math.max(4, ry2 * 2 - 6));

    // Scalloped lower leaf-tuft pockets (adds hand-pixeled botanical texture)
    ctx.fillStyle = pal[0];
    ctx.fillRect(cx - rMidX + 4, cy + rMidY - 4, 4, 2);
    ctx.fillRect(cx + 2, cy + rMidY - 4, 4, 2);

    // 4. Sunlit foliage upper-crown + Bayer 2x2 dither fringe
    if (layer >= 1) {
      ctx.fillStyle = pal[2];
      ctx.fillRect(cx - rMidX + 4, cy - rMidY + 2, rMidX * 2 - 8, Math.max(4, rMidY - 2));
      ctx.fillRect(cx - rTopX + 2, cy - ry2 + 2, rTopX * 2 - 4, Math.max(4, ry2 - 2));
      // Clustered leaf-bunch highlights inside the cluster
      ctx.fillRect(cx - rx2 + 4, cy - 4, 6, 4);
      ctx.fillRect(cx + rx2 - 10, cy - 4, 6, 4);
      for (let dx = -rMidX + 4; dx < rMidX - 4; dx += 4) {
        ctx.fillRect(cx + dx, cy + 2, ps, ps);
      }
    }

    // 5. Crisp highlight pixels & protruding 2px leaf-tip pixels
    const hiCol = glowLevel > 0.22 ? blendHex(pal[3], glowColor, glowLevel * 0.58) : pal[3];
    ctx.fillStyle = hiCol;
    if (layer >= 1) {
      ctx.fillRect(cx - rTopX + 2, cy - ry2 + 2, Math.max(4, rTopX * 2 - 6), 4);
      ctx.fillRect(cx - rMidX + 6, cy - rMidY + 2, Math.max(4, Math.round(rMidX * 0.75)), 2);
      ctx.fillRect(cx - rMidX + 8, cy - rMidY + 6, 4, 2);
    }

    // Light-facing rim-light pixels under pixel ray-tracing
    if (glowLevel > 0.22) {
      ctx.fillStyle = blendHex('#FEF08A', glowColor, 0.5);
      const sideX = glowDirX >= 0 ? cx + rMidX - 2 : cx - rMidX;
      ctx.fillRect(sideX, cy - rCoreY - 2, 2, Math.max(4, rCoreY + 2));
      ctx.fillRect(cx - rTopX + 2, cy - ry2, Math.max(4, rTopX * 2 - 4), 2);
    }

    // Protruding organic 2px pixel leaf tips around perimeter
    ctx.fillStyle = pal[layer >= 2 ? 2 : 1];
    ctx.fillRect(cx - rx2 - 2, cy - 2, 2, 2);
    ctx.fillRect(cx + rx2, cy - 4, 2, 2);
    ctx.fillRect(cx - 4, cy - ry2 - 2, 2, 2);
    ctx.fillRect(cx + rMidX, cy - rMidY + 2, 2, 2);
  }

  /**
   * Renders fluttering fallen pixel leaves in world space.
   */
  renderFallingLeaves(ctx) {
    if (!this.fallingLeaves.length) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < this.fallingLeaves.length; i++) {
      const lf = this.fallingLeaves[i];
      const alpha = clamp(lf.life / 0.5, 0, 1);
      const lx = Math.round(lf.x / 2) * 2;
      const ly = Math.round(lf.y / 2) * 2;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#090D16';
      ctx.fillRect(lx - 1, ly - 1, 6, 4);
      ctx.fillStyle = lf.color;
      ctx.fillRect(lx, ly, 4, 2);
      ctx.fillStyle = lf.hiColor;
      ctx.fillRect(lx, ly, 2, 2);
    }
    ctx.restore();
  }

  /**
   * POST-LIGHTING PIXEL RAY-TRACED GLOW PASS!
   * Call this AFTER `PixelLightingFogSystem.render(...)` in screen space (passing camX, camY)
   * so illuminated grass blade tips and tree canopy rims emit crisp, luminous pixel bloom!
   */
  renderLightGlowPass(ctx, camX, camY, viewW, viewH, props = []) {
    const minX = camX - 40;
    const maxX = camX + viewW + 40;
    const minY = camY - 40;
    const maxY = camY + viewH + 40;

    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';

    // 1. Warm golden-lime glowing grass blade tips inside ray-traced light pools
    for (let i = 0; i < this.tufts.length; i++) {
      const g = this.tufts[i];
      if (g.glowLevel < 0.24) continue;
      if (g.x < minX || g.x > maxX || g.y < minY || g.y > maxY) continue;

      const bendPx = Math.round(g.bend / 2) * 2;
      const h2 = Math.max(4, Math.round((g.h2 * (1 - g.squash * 0.45)) / 2) * 2);
      const tipX = g.x + bendPx;
      const tipY = g.y - h2;

      // Soft pixel-snapped warm lime-gold halo (6x4)
      ctx.fillStyle = blendHex('#A3E635', g.glowColor, 0.55);
      ctx.globalAlpha = clamp((g.glowLevel - 0.14) * 0.26, 0, 0.24);
      ctx.fillRect(tipX - 2, tipY - 2, 6, 4);

      // Crisp luminous 2x2 golden tip glint only near strong light cores
      if (g.glowLevel >= 0.34) {
        ctx.fillStyle = '#FEF08A';
        ctx.globalAlpha = clamp((g.glowLevel - 0.22) * 0.54, 0, 0.48);
        ctx.fillRect(tipX, tipY, 2, 2);
        if (g.glowLevel >= 0.58) {
          ctx.fillRect(tipX + 4, tipY + 2, 2, 2);
        }
      }
    }

    // 2. Glowing tree & bush canopy rim bloom under dynamic pixel lights
    for (const p of props) {
      if (!p.alive || (p.kind !== 'tree' && p.kind !== 'bush')) continue;
      const node = this.treeStates.get(p.id);
      if (!node || node.glowLevel < 0.2) continue;
      if (p.x < minX - 60 || p.x > maxX + 60 || p.y < minY - 120 || p.y > maxY + 40) continue;

      const x = Math.round(p.x / 2) * 2;
      const y = Math.round(p.y / 2) * 2;
      const activeClusters = p.damageStage >= 1 ? node.clusters.slice(1, 5) : node.clusters;
      for (let i = 0; i < activeClusters.length; i++) {
        const cl = activeClusters[i];
        if (cl.layer === 0 && node.kind === 'tree') continue;
        const cx = Math.round((x + cl.dx + cl.ox) / 2) * 2;
        const cy = Math.round((y + cl.dy + cl.oy) / 2) * 2;
        const rTopX = Math.max(4, Math.round((cl.rx * 0.52) / 2) * 2);
        const rMidX = Math.max(4, Math.round((cl.rx * 0.78) / 2) * 2);
        const sideX = node.glowDirX >= 0 ? cx + Math.round(rMidX * 0.4) : cx - rMidX;

        ctx.fillStyle = blendHex('#A3E635', node.glowColor, 0.55);
        ctx.globalAlpha = clamp((node.glowLevel - 0.12) * 0.2, 0, 0.2);
        ctx.fillRect(sideX, cy - cl.ry, Math.round(rMidX * 0.7), Math.round(cl.ry * 0.9));

        ctx.fillStyle = '#FEF08A';
        ctx.globalAlpha = clamp((node.glowLevel - 0.14) * 0.48, 0, 0.44);
        ctx.fillRect(cx - rTopX + 2, cy - cl.ry, Math.max(4, rTopX * 2 - 4), 2);
        ctx.fillRect(node.glowDirX >= 0 ? cx + rMidX - 2 : cx - rMidX, cy - Math.round(cl.ry * 0.5), 2, Math.max(4, Math.round(cl.ry * 0.6)));
      }
    }

    ctx.restore();
  }
}
