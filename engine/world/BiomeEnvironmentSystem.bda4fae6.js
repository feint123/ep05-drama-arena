/**
 * BiomeEnvironmentSystem.js (v2 — High-Density Interactive Meadows & Wind-Driven Physics)
 * Chunk-indexed (512x512) 16-bit pixel regional landscapes, dense swaying grass/reed/ash carpets,
 * traveling wind gust waves, entity-wake physics (player + enemies), and regional ambient particles.
 *
 * Performance Architecture:
 * - Strict 512x512 spatial chunk indexing for both hero landmarks (chunkProps) and dense meadow carpets (chunkTufts).
 * - Only visible chunks intersecting camera bounds are updated and drawn (~100-180 tufts on screen at once).
 * - Pure integer fillRect batching (zero per-blade save/restore or shadowBlur), capped ring/swap particle pools.
 */

function makeSeededRng(seedStr) {
  let h = 2166136261 >>> 0;
  const s = String(seedStr || 'BIOME_ENV');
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

export class BiomeEnvironmentSystem {
  constructor({ arenaHalf = 2048, chunkSize = 512 } = {}) {
    this.arenaHalf = arenaHalf;
    this.chunkSize = chunkSize;
    this.chunkProps = new Map(); // chunkKey -> LandmarkProp[]
    this.chunkTufts = new Map(); // chunkKey -> DenseTuft[] (dense grass, reeds, ash drifts, snow drifts, petals)
    this.ambientParticles = [];
    this.interactionBursts = [];
    this.elapsed = 0;
    this.windTime = 0;
    this.windDirX = 0.88;
    this.windDirY = 0.24;
    this.windGust = 0; // 0..1 periodic rolling gust intensity
    this.festivalTheme = null;
    this.terrainRenderer = null;
    this.totalProps = 0;
    this.totalTufts = 0;
    this._spawnAccum = 0;
    this._gustBurstAccum = 0;
  }

  _chunkKey(cx, cy) {
    return `${cx},${cy}`;
  }

  _worldToChunk(v) {
    return Math.floor((v + this.arenaHalf) / this.chunkSize);
  }

  /**
   * Populate chunk-indexed regional landmarks + high-density interactive ground carpets.
   */
  configure({
    arenaHalf = 2048,
    walkableGrid = null,
    obstacles = [],
    terrainRenderer = null,
    festivalTheme = null,
    seed = 'ARENA01',
  } = {}) {
    this.arenaHalf = arenaHalf;
    this.terrainRenderer = terrainRenderer;
    this.festivalTheme = festivalTheme;
    this.chunkProps.clear();
    this.chunkTufts.clear();
    this.ambientParticles = [];
    this.interactionBursts = [];
    this.totalProps = 0;
    this.totalTufts = 0;
    this.elapsed = 0;
    this.windTime = 0;
    this._spawnAccum = 0;
    this._gustBurstAccum = 0;

    if (!walkableGrid || !walkableGrid.length || !terrainRenderer) return;

    const rng = makeSeededRng(`ENV_V2_${seed}_${festivalTheme?.id || 'default'}`);
    const isFest = Boolean(festivalTheme && festivalTheme.id !== 'default');
    const rows = walkableGrid.length;
    const cols = walkableGrid[0]?.length || 0;
    if (!cols) return;
    const cellSize = (arenaHalf * 2) / cols;

    const addProp = (prop) => {
      const cx = this._worldToChunk(prop.x);
      const cy = this._worldToChunk(prop.y);
      const key = this._chunkKey(cx, cy);
      let list = this.chunkProps.get(key);
      if (!list) {
        list = [];
        this.chunkProps.set(key, list);
      }
      list.push(prop);
      this.totalProps++;
    };

    const addTuft = (tuft) => {
      const cx = this._worldToChunk(tuft.x);
      const cy = this._worldToChunk(tuft.y);
      const key = this._chunkKey(cx, cy);
      let list = this.chunkTufts.get(key);
      if (!list) {
        list = [];
        this.chunkTufts.set(key, list);
      }
      list.push(tuft);
      this.totalTufts++;
    };

    const isNearObstacle = (wx, wy, pad = 24) => {
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        if (Math.abs(wx - o.x) < o.w * 0.5 + pad && Math.abs(wy - o.y) < o.h * 0.5 + pad) {
          return true;
        }
      }
      return false;
    };

    // Pass 1: Dense interactive ground carpets (lush grass meadows, reeds, volcanic ash drifts, frost drifts, petals)
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (!walkableGrid[r][c]) continue;
        const baseX = -arenaHalf + (c + 0.5) * cellSize;
        const baseY = -arenaHalf + (r + 0.5) * cellSize;
        if (Math.hypot(baseX, baseY) < 120) continue;

        const region = terrainRenderer.getRegionAt(baseX, baseY, festivalTheme);
        const baseId = region?.baseId || region?.id || 'cyber_plaza';

        // Biome-specific carpet density (lush dense meadows in bamboo_grove, thick ash drifts in magma_rift)
        let tuftCount = 0;
        let kind = 'grass';
        if (baseId === 'bamboo_grove') {
          tuftCount = rng() < 0.85 ? (2 + Math.floor(rng() * 3)) : 1; // 2-4 dense grass clusters per walkable cell!
          kind = 'grass';
        } else if (baseId === 'magma_rift') {
          tuftCount = rng() < 0.65 ? (1 + Math.floor(rng() * 2)) : 0; // Thick wind-blowable volcanic ash drifts
          kind = 'ash_drift';
        } else if (baseId === 'frost_tundra') {
          tuftCount = rng() < 0.62 ? (1 + Math.floor(rng() * 2)) : 0; // Sparkly snow-powder & frost grass drifts
          kind = 'frost_drift';
        } else if (baseId === 'canal_wharf') {
          tuftCount = rng() < 0.68 ? (1 + Math.floor(rng() * 2)) : 0; // Swaying waterside reeds
          kind = 'reed';
        } else {
          tuftCount = rng() < (isFest ? 0.58 : 0.28) ? 1 : 0; // Festival lantern petals or cyber tufts
          kind = isFest ? 'petal_drift' : 'grass';
        }

        for (let k = 0; k < tuftCount; k++) {
          const wx = baseX + (rng() - 0.5) * (cellSize * 0.92);
          const wy = baseY + (rng() - 0.5) * (cellSize * 0.92);
          if (isNearObstacle(wx, wy, 14)) continue;

          addTuft({
            x: wx,
            y: wy,
            kind,
            regionId: baseId,
            isFest,
            blades: kind === 'grass' || kind === 'reed' ? (4 + Math.floor(rng() * 3)) : (3 + Math.floor(rng() * 3)),
            height: kind === 'reed' ? (12 + Math.floor(rng() * 6)) : (9 + Math.floor(rng() * 6)),
            width: 14 + Math.floor(rng() * 10),
            phase: rng() * Math.PI * 2,
            bend: 0,
            bendVel: 0,
            disturb: 0, // 0..1 recent wake disturbance (lifts ash/snow/petals)
            tint: rng() < 0.35 ? 1 : 0,
            cooldown: 0,
          });
        }
      }
    }

    // Pass 2: Hero regional landmarks (bamboo stalks, magma vents, basalt spires, ice crystals, pines, puddles, lotus lamps, lantern posts)
    for (let r = 2; r < rows - 2; r += 2) {
      for (let c = 2; c < cols - 2; c += 2) {
        if (!walkableGrid[r][c]) continue;
        const wx = -arenaHalf + (c + 0.5) * cellSize + (rng() - 0.5) * 34;
        const wy = -arenaHalf + (r + 0.5) * cellSize + (rng() - 0.5) * 34;
        if (Math.hypot(wx, wy) < 185) continue;
        if (isNearObstacle(wx, wy, 30)) continue;

        const region = terrainRenderer.getRegionAt(wx, wy, festivalTheme);
        const baseId = region?.baseId || region?.id || 'cyber_plaza';
        const roll = rng();

        if (baseId === 'bamboo_grove') {
          if (roll < 0.42) {
            addProp({
              kind: 'pixel_bamboo',
              regionId: baseId,
              x: wx,
              y: wy,
              stalks: 2 + Math.floor(rng() * 3),
              height: 28 + Math.floor(rng() * 14),
              phase: rng() * Math.PI * 2,
              bend: 0,
              bendVel: 0,
              cooldown: 0,
              isFest,
            });
          }
        } else if (baseId === 'magma_rift') {
          if (roll < 0.30) {
            addProp({
              kind: 'magma_vent',
              regionId: baseId,
              x: wx,
              y: wy,
              radius: 14 + Math.floor(rng() * 8),
              phase: rng() * Math.PI * 2,
              heatPulse: 0,
              cooldown: 0,
              isFest,
            });
          } else if (roll < 0.54) {
            addProp({
              kind: 'basalt_spire',
              regionId: baseId,
              x: wx,
              y: wy,
              height: 18 + Math.floor(rng() * 12),
              phase: rng() * Math.PI * 2,
              isFest,
            });
          }
        } else if (baseId === 'frost_tundra') {
          if (roll < 0.34) {
            addProp({
              kind: 'ice_crystal',
              regionId: baseId,
              x: wx,
              y: wy,
              size: 12 + Math.floor(rng() * 8),
              phase: rng() * Math.PI * 2,
              glint: 0,
              cooldown: 0,
              isFest,
            });
          } else if (roll < 0.56) {
            addProp({
              kind: 'frost_pine',
              regionId: baseId,
              x: wx,
              y: wy,
              height: 24 + Math.floor(rng() * 10),
              phase: rng() * Math.PI * 2,
              bend: 0,
              bendVel: 0,
              cooldown: 0,
              isFest,
            });
          }
        } else if (baseId === 'canal_wharf') {
          if (roll < 0.34) {
            addProp({
              kind: 'neon_puddle',
              regionId: baseId,
              x: wx,
              y: wy,
              rx: 20 + Math.floor(rng() * 12),
              ry: 11 + Math.floor(rng() * 7),
              phase: rng() * Math.PI * 2,
              ripple: 0,
              cooldown: 0,
              isFest,
            });
          } else if (roll < 0.56) {
            addProp({
              kind: 'lotus_lamp',
              regionId: baseId,
              x: wx,
              y: wy,
              phase: rng() * Math.PI * 2,
              bob: 0,
              cooldown: 0,
              isFest,
            });
          }
        } else {
          if (roll < 0.30) {
            addProp({
              kind: isFest ? 'lantern_post' : 'cyber_conduit',
              regionId: baseId,
              x: wx,
              y: wy,
              phase: rng() * Math.PI * 2,
              pulse: 0,
              cooldown: 0,
              isFest,
            });
          }
        }
      }
    }
  }

  _spawnBurst(x, y, color, count = 4, { rise = false, isRipple = false, windPush = 0, size = 3 } = {}) {
    if (this.interactionBursts.length > 140) return;
    if (isRipple) {
      this.interactionBursts.push({
        kind: 'ripple',
        x,
        y,
        r: 5,
        maxR: 30,
        color,
        life: 0.44,
        maxLife: 0.44,
      });
      return;
    }
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 22 + Math.random() * 58;
      this.interactionBursts.push({
        kind: 'fleck',
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * spd + this.windDirX * windPush,
        vy: rise ? (-36 - Math.random() * 56) : (Math.sin(a) * spd * 0.65 - 18),
        size: size + (Math.random() < 0.35 ? 1 : 0),
        color,
        life: 0.36 + Math.random() * 0.36,
        maxLife: 0.72,
        windFactor: windPush > 0 ? 1.4 : 0.45,
      });
    }
  }

  /**
   * Update traveling wind waves, spring physics for dense tufts & landmarks,
   * player + enemy wake interaction, and wind-blown regional ambient particles.
   */
  update(dt, { player, enemies = [], camX = 0, camY = 0, viewW = 430, viewH = 760, currentRegion = null, festivalTheme = null } = {}) {
    this.elapsed += dt;
    this.windTime += dt;
    this.festivalTheme = festivalTheme || this.festivalTheme;

    // Periodic rolling wind gust wave (0..1) with gentle direction drift
    const angle = 0.28 + Math.sin(this.windTime * 0.22) * 0.35;
    this.windDirX = Math.cos(angle);
    this.windDirY = Math.sin(angle);
    const rawGust = Math.sin(this.windTime * 0.85) * 0.5 + Math.sin(this.windTime * 2.1 + 1.3) * 0.5;
    this.windGust = Math.max(0, Math.min(1, (rawGust + 0.35) * 0.85));

    const minCx = this._worldToChunk(camX - 110);
    const maxCx = this._worldToChunk(camX + viewW + 110);
    const minCy = this._worldToChunk(camY - 110);
    const maxCy = this._worldToChunk(camY + viewH + 110);

    const px = player?.x ?? 0;
    const py = player?.y ?? 0;
    const pvx = player?.vx ?? 0;
    const pvy = player?.vy ?? 0;
    const pSpeed = Math.hypot(pvx, pvy);
    const pDashBoost = (player?.dashTimer > 0 || player?.boostTimer > 0) ? 1.75 : 1.0;

    // Sample up to 12 nearby visible enemies for grass-parting physics (O(1) budget cap)
    const activeEnemies = [];
    for (let i = 0; i < enemies.length && activeEnemies.length < 12; i++) {
      const e = enemies[i];
      if (e.hp <= 0) continue;
      if (e.x >= camX - 40 && e.x <= camX + viewW + 40 && e.y >= camY - 40 && e.y <= camY + viewH + 40) {
        activeEnemies.push(e);
      }
    }

    // 1. Update dense ground tufts (grass, reeds, volcanic ash drifts, snow drifts, petals)
    const gustStrength = 28 + this.windGust * 75;
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const tufts = this.chunkTufts.get(this._chunkKey(cx, cy));
        if (!tufts) continue;
        for (let i = 0; i < tufts.length; i++) {
          const tf = tufts[i];
          if (tf.cooldown > 0) tf.cooldown = Math.max(0, tf.cooldown - dt);
          if (tf.disturb > 0) tf.disturb = Math.max(0, tf.disturb - dt * 1.9);

          // Traveling wind wave target bend
          if (tf.kind === 'grass' || tf.kind === 'reed') {
            const wavePos = (tf.x * this.windDirX + tf.y * this.windDirY) * 0.011 - this.windTime * 3.1;
            const gustWave = Math.sin(wavePos) * (1.8 + this.windGust * 4.8) + Math.sin(this.windTime * 2.4 + tf.phase) * 1.4;
            const targetBend = gustWave;
            const force = (targetBend - tf.bend) * 32 - tf.bendVel * 6.8;
            tf.bendVel += force * dt;
            tf.bend += tf.bendVel * dt;

            // Player wake bends grass & kicks up leaf flecks
            const dx = tf.x - px;
            const dy = tf.y - py;
            const d2 = dx * dx + dy * dy;
            if (d2 < 34 * 34 && pSpeed > 18) {
              const pushSign = Math.abs(pvx) > 15 ? Math.sign(pvx) : (dx >= 0 ? 1 : -1);
              tf.bendVel += pushSign * (135 * pDashBoost) * dt;
              tf.bend = Math.max(-14, Math.min(14, tf.bend));
              if (tf.cooldown <= 0 && Math.random() < 0.35) {
                tf.cooldown = 0.55;
                const col = tf.kind === 'reed' ? '#38BDF8' : (tf.isFest ? '#FACC15' : '#4ADE80');
                this._spawnBurst(tf.x, tf.y - 6, col, 2, { rise: true, windPush: gustStrength });
              }
            }

            // Nearby enemies also part the dense grass!
            for (let j = 0; j < activeEnemies.length; j++) {
              const e = activeEnemies[j];
              const edx = tf.x - e.x;
              const edy = tf.y - e.y;
              if (edx * edx + edy * edy < 24 * 24) {
                tf.bendVel += (edx >= 0 ? 1 : -1) * 75 * dt;
              }
            }
          } else if (tf.kind === 'ash_drift') {
            // Volcanic ash drifts: wind gusts OR player wake blow billowing ash + glowing embers into the air!
            const dx = tf.x - px;
            const dy = tf.y - py;
            const d2 = dx * dx + dy * dy;
            if (d2 < 42 * 42 && pSpeed > 22 && tf.cooldown <= 0) {
              tf.cooldown = 0.42;
              tf.disturb = 1.0;
              this._spawnBurst(tf.x, tf.y, '#94A3B8', 3, { rise: true, windPush: gustStrength * 1.4, size: 3 });
              this._spawnBurst(tf.x, tf.y, tf.isFest ? '#FDE047' : '#FB923C', 2, { rise: true, windPush: gustStrength, size: 2 });
            } else if (this.windGust > 0.62 && tf.cooldown <= 0 && Math.random() < 0.018) {
              // Strong natural wind gust visibly lifts volcanic ash off the ground!
              tf.cooldown = 1.4;
              tf.disturb = 0.75;
              this._spawnBurst(tf.x, tf.y, '#CBD5E1', 2, { rise: true, windPush: gustStrength * 1.7, size: 3 });
            }
          } else if (tf.kind === 'frost_drift') {
            const dx = tf.x - px;
            const dy = tf.y - py;
            if (dx * dx + dy * dy < 38 * 38 && pSpeed > 22 && tf.cooldown <= 0) {
              tf.cooldown = 0.45;
              tf.disturb = 1.0;
              this._spawnBurst(tf.x, tf.y, '#E0F2FE', 3, { rise: true, windPush: gustStrength * 1.2, size: 2 });
            }
          } else if (tf.kind === 'petal_drift') {
            const dx = tf.x - px;
            const dy = tf.y - py;
            if (dx * dx + dy * dy < 40 * 40 && pSpeed > 20 && tf.cooldown <= 0) {
              tf.cooldown = 0.45;
              tf.disturb = 1.0;
              this._spawnBurst(tf.x, tf.y, Math.random() < 0.5 ? '#FACC15' : '#FB7185', 3, { rise: true, windPush: gustStrength * 1.3, size: 3 });
            }
          }
        }
      }
    }

    // 2. Update hero landmarks in visible chunks
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const list = this.chunkProps.get(this._chunkKey(cx, cy));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const pr = list[i];
          if (pr.cooldown > 0) pr.cooldown = Math.max(0, pr.cooldown - dt);

          if (pr.kind === 'pixel_bamboo' || pr.kind === 'frost_pine') {
            const wave = Math.sin((pr.x * 0.008) - this.windTime * 2.4 + pr.phase) * (1.5 + this.windGust * 3.0);
            const force = (wave - pr.bend) * 24 - pr.bendVel * 5.8;
            pr.bendVel += force * dt;
            pr.bend += pr.bendVel * dt;
          }

          if (pr.heatPulse > 0) pr.heatPulse = Math.max(0, pr.heatPulse - dt * 2.2);
          if (pr.glint > 0) pr.glint = Math.max(0, pr.glint - dt * 2.5);
          if (pr.ripple > 0) pr.ripple = Math.max(0, pr.ripple - dt * 1.8);
          if (pr.pulse > 0) pr.pulse = Math.max(0, pr.pulse - dt * 2.2);
          if (pr.bob > 0) pr.bob = Math.max(0, pr.bob - dt * 2.4);

          const dx = pr.x - px;
          const dy = pr.y - py;
          const distSq = dx * dx + dy * dy;

          if (pr.kind === 'pixel_bamboo' || pr.kind === 'frost_pine') {
            if (distSq < 40 * 40 && pSpeed > 18) {
              const pushSign = Math.abs(pvx) > 16 ? Math.sign(pvx) : (dx >= 0 ? 1 : -1);
              pr.bendVel += pushSign * 105 * dt;
              pr.bend = Math.max(-12, Math.min(12, pr.bend));
              if (pr.cooldown <= 0) {
                pr.cooldown = 0.55;
                const col = pr.kind === 'frost_pine' ? '#E0F2FE' : (pr.isFest ? '#FACC15' : '#4ADE80');
                this._spawnBurst(pr.x, pr.y - 12, col, 4, { rise: true, windPush: gustStrength });
              }
            }
          } else if (pr.kind === 'magma_vent') {
            if (distSq < 54 * 54 && pr.cooldown <= 0) {
              pr.cooldown = 0.65;
              pr.heatPulse = 1;
              this._spawnBurst(pr.x, pr.y, pr.isFest ? '#FEF08A' : '#FB923C', 6, { rise: true, windPush: gustStrength });
            }
          } else if (pr.kind === 'ice_crystal') {
            if (distSq < 48 * 48 && pr.cooldown <= 0) {
              pr.cooldown = 0.7;
              pr.glint = 1;
              this._spawnBurst(pr.x, pr.y - 6, '#BAE6FD', 5, { rise: true, windPush: gustStrength * 0.7 });
            }
          } else if (pr.kind === 'neon_puddle') {
            if (distSq < (pr.rx + 12) * (pr.rx + 12) && pSpeed > 20 && pr.cooldown <= 0) {
              pr.cooldown = 0.36;
              pr.ripple = 1;
              const col = pr.isFest ? '#FDE047' : '#38BDF8';
              this._spawnBurst(px, py + 8, col, 1, { isRipple: true });
              this._spawnBurst(px, py + 6, col, 4, { rise: true });
            }
          } else if (pr.kind === 'lotus_lamp') {
            if (distSq < 42 * 42 && pr.cooldown <= 0) {
              pr.cooldown = 0.65;
              pr.bob = 1;
              this._spawnBurst(pr.x, pr.y - 4, pr.isFest ? '#FACC15' : '#F472B6', 4, { rise: true });
            }
          } else if (pr.kind === 'cyber_conduit' || pr.kind === 'lantern_post') {
            if (distSq < 46 * 46 && pr.cooldown <= 0) {
              pr.cooldown = 0.65;
              pr.pulse = 1;
              this._spawnBurst(pr.x, pr.y - 4, pr.isFest ? '#FACC15' : '#38BDF8', 4, { rise: true });
            }
          }
        }
      }
    }

    // 3. Spawn rich wind-driven regional ambient particles (volcanic ash/embers, fireflies, bamboo leaves, ice dust, canal motes)
    const regionId = currentRegion?.baseId || currentRegion?.id || 'cyber_plaza';
    const isFest = Boolean(this.festivalTheme && this.festivalTheme.id !== 'default');
    const maxAmbient = regionId === 'magma_rift' ? 74 : 56;
    const spawnRate = regionId === 'magma_rift'
      ? (22 + this.windGust * 24)
      : regionId === 'bamboo_grove'
        ? (16 + this.windGust * 14)
        : (14 + this.windGust * 10);

    this._spawnAccum += dt * spawnRate;
    while (this._spawnAccum >= 1 && this.ambientParticles.length < maxAmbient) {
      this._spawnAccum -= 1;
      const sx = camX - 40 + Math.random() * (viewW + 80);
      const sy = camY - 30 + Math.random() * (viewH + 60);

      if (regionId === 'magma_rift') {
        const isEmber = Math.random() < (isFest ? 0.58 : 0.42);
        this.ambientParticles.push({
          kind: isEmber ? 'ember' : 'ash',
          x: sx,
          y: sy,
          vx: this.windDirX * (isEmber ? 24 : 42 + this.windGust * 70) + (Math.random() - 0.5) * 20,
          vy: isEmber ? (-28 - Math.random() * 44) : (-6 + Math.random() * 20),
          size: isEmber ? (Math.random() < 0.5 ? 2 : 3) : (2 + Math.floor(Math.random() * 3)),
          color: isEmber
            ? (isFest ? (Math.random() < 0.5 ? '#FEF08A' : '#F97316') : (Math.random() < 0.5 ? '#FACC15' : '#FB923C'))
            : (Math.random() < 0.5 ? '#CBD5E1' : '#94A3B8'),
          life: 1.5 + Math.random() * 1.5,
          maxLife: 3.0,
          phase: Math.random() * Math.PI * 2,
          windFactor: isEmber ? 0.8 : 1.7,
        });
      } else if (regionId === 'bamboo_grove') {
        const isLeaf = Math.random() < (0.45 + this.windGust * 0.25);
        this.ambientParticles.push({
          kind: isLeaf ? 'leaf' : 'firefly',
          x: sx,
          y: sy,
          vx: isLeaf ? (this.windDirX * (32 + this.windGust * 65)) : ((Math.random() - 0.5) * 16),
          vy: isLeaf ? (12 + Math.random() * 18) : (-8 + Math.random() * 16),
          size: isLeaf ? 4 : 3,
          color: isLeaf
            ? (isFest ? '#FACC15' : '#4ADE80')
            : (isFest ? '#FEF08A' : '#A7F3D0'),
          life: 1.8 + Math.random() * 1.6,
          maxLife: 3.4,
          phase: Math.random() * Math.PI * 2,
          windFactor: isLeaf ? 1.5 : 0.3,
        });
      } else if (regionId === 'frost_tundra') {
        this.ambientParticles.push({
          kind: 'ice_dust',
          x: sx,
          y: sy,
          vx: this.windDirX * (26 + this.windGust * 52) + (Math.random() - 0.5) * 14,
          vy: 14 + Math.random() * 24,
          size: Math.random() < 0.45 ? 3 : 2,
          color: Math.random() < 0.5 ? '#E0F2FE' : '#7DD3FC',
          life: 1.5 + Math.random() * 1.5,
          maxLife: 3.0,
          phase: Math.random() * Math.PI * 2,
          windFactor: 1.4,
        });
      } else if (regionId === 'canal_wharf') {
        this.ambientParticles.push({
          kind: 'water_mote',
          x: sx,
          y: sy,
          vx: this.windDirX * (12 + this.windGust * 24) + (Math.random() - 0.5) * 14,
          vy: -10 - Math.random() * 18,
          size: 3,
          color: isFest ? (Math.random() < 0.5 ? '#FACC15' : '#FB7185') : (Math.random() < 0.5 ? '#38BDF8' : '#C084FC'),
          life: 1.5 + Math.random() * 1.3,
          maxLife: 2.8,
          phase: Math.random() * Math.PI * 2,
          windFactor: 0.7,
        });
      } else {
        this.ambientParticles.push({
          kind: isFest ? 'fest_mote' : 'cyber_mote',
          x: sx,
          y: sy,
          vx: this.windDirX * (14 + this.windGust * 28) + (Math.random() - 0.5) * 16,
          vy: -14 - Math.random() * 20,
          size: Math.random() < 0.5 ? 2 : 3,
          color: isFest
            ? (Math.random() < 0.5 ? '#FACC15' : '#EF4444')
            : (Math.random() < 0.5 ? '#38BDF8' : '#FB7299'),
          life: 1.4 + Math.random() * 1.3,
          maxLife: 2.7,
          phase: Math.random() * Math.PI * 2,
          windFactor: 0.85,
        });
      }
    }

    // 4. Advance ambient particles with live wind acceleration & turbulent curl
    for (let i = this.ambientParticles.length - 1; i >= 0; i--) {
      const pt = this.ambientParticles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.ambientParticles.splice(i, 1);
        continue;
      }
      const wf = pt.windFactor || 0.8;
      const gustAccel = this.windGust * 58 * wf;
      pt.vx += (this.windDirX * gustAccel - pt.vx * 0.65) * dt;
      pt.x += (pt.vx + Math.sin(this.elapsed * 3.2 + pt.phase) * 14) * dt;
      pt.y += (pt.vy + Math.cos(this.elapsed * 2.5 + pt.phase) * 8) * dt;
    }

    // 5. Advance interaction bursts with wind drift
    for (let i = this.interactionBursts.length - 1; i >= 0; i--) {
      const b = this.interactionBursts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.interactionBursts.splice(i, 1);
        continue;
      }
      if (b.kind === 'ripple') {
        const prog = 1 - b.life / b.maxLife;
        b.r = 5 + prog * (b.maxR - 5);
      } else {
        b.vx += this.windDirX * (this.windGust * 65 * (b.windFactor || 0.5)) * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 0.94;
        b.vy = b.vy * 0.94 + 34 * dt;
      }
    }
  }

  /**
   * Render dense interactive ground carpets + hero regional landmarks in visible chunks.
   */
  renderGroundProps(ctx, camX, camY, viewW, viewH) {
    const minCx = this._worldToChunk(camX - 96);
    const maxCx = this._worldToChunk(camX + viewW + 96);
    const minCy = this._worldToChunk(camY - 96);
    const maxCy = this._worldToChunk(camY + viewH + 96);
    const minX = camX - 72;
    const maxX = camX + viewW + 72;
    const minY = camY - 72;
    const maxY = camY + viewH + 72;
    const t = this.elapsed;

    ctx.save();

    // Layer A: Dense interactive ground carpets (fast batched fillRect, zero per-tuft save/restore)
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const tufts = this.chunkTufts.get(this._chunkKey(cx, cy));
        if (!tufts) continue;
        for (let i = 0; i < tufts.length; i++) {
          const tf = tufts[i];
          if (tf.x < minX || tf.x > maxX || tf.y < minY || tf.y > maxY) continue;
          this._drawTuft(ctx, tf, t);
        }
      }
    }

    // Layer B: Hero regional landmarks
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const list = this.chunkProps.get(this._chunkKey(cx, cy));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const pr = list[i];
          if (pr.x < minX || pr.x > maxX || pr.y < minY || pr.y > maxY) continue;
          this._drawProp(ctx, pr, t);
        }
      }
    }

    // Layer C: 16-Bit Stepped Pixel Ground Ripples (zero smooth ellipses)
    for (let i = 0; i < this.interactionBursts.length; i++) {
      const b = this.interactionBursts[i];
      if (b.kind !== 'ripple') continue;
      const bx = Math.round(b.x);
      const by = Math.round(b.y);
      const rx = Math.max(4, Math.round(b.r / 2) * 2);
      const ry = Math.max(2, Math.round((b.r * 0.52) / 2) * 2);
      ctx.fillStyle = b.color;
      ctx.globalAlpha = Math.max(0, b.life / b.maxLife) * 0.85;
      ctx.fillRect(bx - rx + 4, by - ry, Math.max(2, (rx - 4) * 2), 2);
      ctx.fillRect(bx - rx + 4, by + ry - 2, Math.max(2, (rx - 4) * 2), 2);
      ctx.fillRect(bx - rx, by - ry + 2, 2, Math.max(2, (ry - 2) * 2));
      ctx.fillRect(bx + rx - 2, by - ry + 2, 2, Math.max(2, (ry - 2) * 2));
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /**
   * Zero-allocation helper to iterate only chunk-culled props visible in the camera viewport.
   */
  forEachVisibleProp(camX, camY, w, h, margin, fn) {
    const minX = camX - margin;
    const maxX = camX + w + margin;
    const minY = camY - margin;
    const maxY = camY + h + margin;
    const cMinX = Math.floor(minX / this.chunkSize);
    const cMaxX = Math.floor(maxX / this.chunkSize);
    const cMinY = Math.floor(minY / this.chunkSize);
    const cMaxY = Math.floor(maxY / this.chunkSize);

    for (let cy = cMinY; cy <= cMaxY; cy++) {
      for (let cx = cMinX; cx <= cMaxX; cx++) {
        const list = this.chunkProps.get(`${cx},${cy}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const pr = list[i];
          if (pr.x < minX || pr.x > maxX || pr.y < minY || pr.y > maxY) continue;
          fn(pr);
        }
      }
    }
  }

  _drawTuft(ctx, tf, t) {
    const x = Math.round(tf.x);
    const y = Math.round(tf.y);

    if (tf.kind === 'grass' || tf.kind === 'reed') {
      const baseCol = tf.kind === 'reed'
        ? '#0E7490'
        : tf.isFest
          ? '#166534'
          : (tf.tint ? '#14532D' : '#15803D');
      const tipCol = tf.kind === 'reed'
        ? (tf.isFest ? '#FDE047' : '#38BDF8')
        : tf.isFest
          ? (tf.tint ? '#FACC15' : '#4ADE80')
          : (tf.tint ? '#86EFAC' : '#4ADE80');

      const bend = tf.bend;
      const count = tf.blades;
      const halfSpan = (count - 1) * 2;
      for (let b = 0; b < count; b++) {
        const bx = x - halfSpan + b * 4;
        const bh = tf.height - ((b + tf.tint) & 1) * 3;
        const midShift = Math.round(bend * 0.5);
        const tipShift = Math.round(bend);
        // Ground shadow root
        ctx.fillStyle = baseCol;
        ctx.fillRect(bx, y - 4, 2, 4);
        ctx.fillRect(bx + midShift, y - Math.round(bh * 0.65), 2, Math.max(3, Math.round(bh * 0.45)));
        ctx.fillStyle = tipCol;
        ctx.fillRect(bx + tipShift, y - bh, 2, 3);
      }
      return;
    }

    if (tf.kind === 'ash_drift') {
      // Ground volcanic ash carpet that thins slightly when blown up by wind/player
      const alpha = Math.max(0.28, 0.72 - tf.disturb * 0.35);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#475569';
      ctx.fillRect(x - 8, y - 2, 16, 4);
      ctx.fillStyle = '#64748B';
      ctx.fillRect(x - 5, y - 4, 10, 3);
      // Glowing buried ember speckle
      const glow = 0.4 + 0.6 * Math.sin(t * 5.2 + tf.phase);
      ctx.fillStyle = tf.isFest ? '#FDE047' : '#FB923C';
      ctx.globalAlpha = glow * 0.85;
      ctx.fillRect(x - 2 + (tf.tint ? 4 : 0), y - 2, 2, 2);
      ctx.globalAlpha = 1;
      return;
    }

    if (tf.kind === 'frost_drift') {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
      ctx.fillRect(x - 8, y - 2, 16, 4);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.fillRect(x - 5, y - 4, 9, 2);
      if (Math.sin(t * 4.5 + tf.phase) > 0.65) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x + (tf.tint ? 3 : -3), y - 4, 2, 2);
      }
      return;
    }

    if (tf.kind === 'petal_drift') {
      ctx.fillStyle = tf.tint ? '#FACC15' : '#FB7185';
      ctx.globalAlpha = 0.78;
      ctx.fillRect(x - 5, y - 2, 3, 2);
      ctx.fillRect(x + 2, y, 3, 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(x - 1, y - 4, 2, 2);
      ctx.globalAlpha = 1;
    }
  }

  _drawProp(ctx, pr, t) {
    const x = Math.round(pr.x);
    const y = Math.round(pr.y);

    if (pr.kind === 'pixel_bamboo') {
      const sway = Math.round(pr.bend);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
      ctx.fillRect(x - 9, y - 2, 18, 5);

      for (let s = 0; s < pr.stalks; s++) {
        const sx = x + (s - (pr.stalks - 1) * 0.5) * 7;
        const sh = pr.height - (s % 2) * 5;
        const segs = 4;
        for (let k = 0; k < segs; k++) {
          const frac = k / segs;
          const ox = Math.round(sway * frac * frac);
          const sy = Math.round(y - frac * sh);
          const segH = Math.ceil(sh / segs);
          ctx.fillStyle = k % 2 === 0 ? '#15803D' : '#16A34A';
          ctx.fillRect(Math.round(sx) + ox - 2, sy - segH, 4, segH - 1);
          ctx.fillStyle = '#86EFAC';
          ctx.fillRect(Math.round(sx) + ox - 2, sy - segH, 4, 1);
        }
        const tx = Math.round(sx) + sway;
        const ty = y - sh;
        ctx.fillStyle = '#4ADE80';
        ctx.fillRect(tx - 7, ty - 2, 6, 2);
        ctx.fillRect(tx + 2, ty - 4, 6, 2);
        ctx.fillStyle = '#BBF7D0';
        ctx.fillRect(tx - 5, ty - 6, 5, 2);

        if (pr.isFest && s === 0) {
          const tagSway = Math.round(Math.sin(t * 4 + pr.phase) * 2);
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(tx + 3 + tagSway, ty + 3, 5, 9);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(tx + 4 + tagSway, ty + 5, 3, 2);
          ctx.fillRect(tx + 5 + tagSway, ty + 12, 1, 3);
        }
      }
      return;
    }

    if (pr.kind === 'magma_vent') {
      const r = pr.radius;
      const pulse = 0.55 + 0.45 * Math.sin(t * 4.2 + pr.phase) + pr.heatPulse * 0.6;
      const prevComp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      const gw = Math.round((r * (1.15 + pulse * 0.16)) / 2) * 2;
      const gh = Math.round((r * 0.65) / 2) * 2;
      ctx.fillStyle = pr.isFest ? 'rgba(250, 204, 21, 0.18)' : 'rgba(249, 115, 22, 0.20)';
      ctx.fillRect(x - gw, y - gh + 2, gw * 2, Math.max(4, gh * 2 - 4));
      ctx.fillRect(x - gw + 4, y - gh, Math.max(4, gw * 2 - 8), gh * 2);
      ctx.globalCompositeOperation = prevComp;

      ctx.fillStyle = '#1C1917';
      ctx.fillRect(x - r, y - 5, r * 2, 10);
      ctx.fillStyle = '#44403C';
      ctx.fillRect(x - r + 2, y - 4, r * 2 - 4, 8);
      ctx.fillStyle = pr.isFest ? '#FACC15' : '#EA580C';
      ctx.fillRect(x - r + 4, y - 2, r * 2 - 8, 4);
      ctx.fillStyle = '#FEF08A';
      ctx.globalAlpha = Math.min(1, 0.5 + pulse * 0.45);
      ctx.fillRect(x - Math.round(r * 0.45), y - 1, Math.round(r * 0.9), 2);
      ctx.globalAlpha = 1;
      return;
    }

    if (pr.kind === 'basalt_spire') {
      const h = pr.height;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
      ctx.fillRect(x - 8, y - 2, 16, 5);
      ctx.fillStyle = '#292524';
      ctx.fillRect(x - 6, y - h, 12, h);
      ctx.fillStyle = '#44403C';
      ctx.fillRect(x - 4, y - h - 4, 8, h + 2);
      ctx.fillStyle = pr.isFest ? '#FACC15' : '#F97316';
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 3.5 + pr.phase);
      ctx.fillRect(x - 1, y - Math.round(h * 0.72), 2, Math.round(h * 0.5));
      ctx.globalAlpha = 1;
      return;
    }

    if (pr.kind === 'ice_crystal') {
      const s = pr.size;
      const shimmer = Math.max(0, Math.sin(t * 3.2 + pr.phase)) + pr.glint;
      const prevComp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(56, 189, 248, ${(0.16 + shimmer * 0.22).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y - s * 0.5, s * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = prevComp;

      ctx.fillStyle = '#0284C7';
      ctx.fillRect(x - 5, y - s, 10, s);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(x - 3, y - s - 4, 6, s + 2);
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(x - 2, y - s - 2, 2, s - 2);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(x + 4, y - Math.round(s * 0.65), 4, Math.round(s * 0.65));
      if (shimmer > 0.75) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x - 5, y - s - 3, 10, 1);
        ctx.fillRect(x, y - s - 8, 1, 10);
      }
      return;
    }

    if (pr.kind === 'frost_pine') {
      const h = pr.height;
      const sw = Math.round(pr.bend * 0.7);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
      ctx.fillRect(x - 8, y - 2, 16, 5);
      ctx.fillStyle = '#78350F';
      ctx.fillRect(x - 2, y - 6, 4, 6);
      const tiers = [
        { yOff: 6, w: 18, h: 7 },
        { yOff: 12, w: 14, h: 7 },
        { yOff: 18, w: 8, h: 6 },
      ];
      for (let i = 0; i < tiers.length; i++) {
        const ti = tiers[i];
        const ox = Math.round(sw * ((i + 1) / 3));
        ctx.fillStyle = '#0F766E';
        ctx.fillRect(x - Math.round(ti.w * 0.5) + ox, y - ti.yOff - ti.h, ti.w, ti.h);
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(x - Math.round(ti.w * 0.5) + ox + 1, y - ti.yOff - ti.h, ti.w - 2, 2);
      }
      if (pr.isFest) {
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(x + 4 + sw, y - 13, 4, 5);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(x + 5 + sw, y - 11, 2, 2);
      }
      return;
    }

    if (pr.kind === 'neon_puddle') {
      // Authentic 16-bit irregular stepped pixel-art reflection puddle (zero smooth ellipses)
      const px = 4;
      const rx = Math.max(12, Math.round(pr.rx / px) * px);
      const ry = Math.max(8, Math.round(pr.ry / px) * px);
      const skew = ((Math.round(pr.phase * 10) % 3) - 1) * px;
      const bodyCol = pr.isFest ? 'rgba(30, 27, 75, 0.54)' : 'rgba(12, 74, 110, 0.56)';
      const deepCol = pr.isFest ? 'rgba(49, 46, 129, 0.48)' : 'rgba(7, 89, 133, 0.52)';
      const rimCol = pr.isFest ? 'rgba(250, 204, 21, 0.42)' : 'rgba(56, 189, 248, 0.48)';

      // Irregular 5-row stepped pixel cluster
      const spans = [
        { dy: -ry, w: Math.max(8, rx - 8), ox: skew },
        { dy: -ry + px, w: Math.max(12, rx + 2), ox: Math.round(skew * 0.5) },
        { dy: 0, w: rx + 4, ox: 0 },
        { dy: px, w: Math.max(12, rx), ox: -Math.round(skew * 0.5) },
        { dy: px * 2, w: Math.max(8, rx - 10), ox: -skew },
      ];
      ctx.fillStyle = bodyCol;
      for (let s = 0; s < spans.length; s++) {
        const sp = spans[s];
        ctx.fillRect(x - Math.round(sp.w * 0.5) + sp.ox, y + sp.dy, sp.w, px);
      }
      // Inner deeper reflection core
      ctx.fillStyle = deepCol;
      ctx.fillRect(x - Math.round(rx * 0.35), y - px + 2, Math.round(rx * 0.7), px + 2);
      // Crisp 2px stepped top-left pixel rim glint
      ctx.fillStyle = rimCol;
      ctx.fillRect(x - Math.round(spans[0].w * 0.5) + spans[0].ox, y - ry, spans[0].w, 2);
      ctx.fillRect(x - Math.round(spans[1].w * 0.5) + spans[1].ox, y - ry + px, 4, 2);

      const shimX = Math.round((Math.sin(t * 2.4 + pr.phase) * (rx * 0.22)) / 2) * 2;
      ctx.fillStyle = pr.isFest ? '#FDE047' : '#7DD3FC';
      ctx.globalAlpha = 0.48 + pr.ripple * 0.38;
      ctx.fillRect(x + shimX - 6, y - 1, 10, 2);
      ctx.fillRect(x - shimX - 2, y + px + 1, 6, 2);
      ctx.globalAlpha = 1;
      return;
    }

    if (pr.kind === 'lotus_lamp') {
      const bobY = Math.round(Math.sin(t * 2.8 + pr.phase) * 1.5 - pr.bob * 3);
      ctx.fillStyle = '#15803D';
      ctx.fillRect(x - 7, y - 3 + bobY, 14, 7);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(x - 5, y - 2 + bobY, 10, 4);

      const prevComp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = pr.isFest ? 'rgba(250, 204, 21, 0.30)' : 'rgba(244, 114, 182, 0.25)';
      ctx.beginPath();
      ctx.arc(x, y - 2 + bobY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = prevComp;

      ctx.fillStyle = pr.isFest ? '#EF4444' : '#F472B6';
      ctx.fillRect(x - 4, y - 6 + bobY, 8, 5);
      ctx.fillStyle = pr.isFest ? '#FEF08A' : '#FCE7F3';
      ctx.fillRect(x - 2, y - 5 + bobY, 4, 3);
      return;
    }

    if (pr.kind === 'cyber_conduit') {
      const glow = 0.45 + 0.55 * Math.sin(t * 4 + pr.phase) + pr.pulse * 0.5;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(x - 14, y - 3, 28, 6);
      ctx.fillStyle = '#38BDF8';
      ctx.globalAlpha = Math.min(1, glow);
      ctx.fillRect(x - 11, y - 1, 22, 2);
      ctx.fillStyle = '#FB7299';
      ctx.fillRect(x - 14, y - 2, 3, 4);
      ctx.fillRect(x + 11, y - 2, 3, 4);
      ctx.globalAlpha = 1;
      return;
    }

    if (pr.kind === 'lantern_post') {
      const glow = 0.65 + 0.35 * Math.sin(t * 3.8 + pr.phase) + pr.pulse * 0.4;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.4)';
      ctx.fillRect(x - 6, y - 2, 12, 4);
      ctx.fillStyle = '#7C2D12';
      ctx.fillRect(x - 2, y - 22, 4, 22);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(x - 5, y - 22, 10, 2);

      const prevComp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(250, 204, 21, ${(0.22 * glow).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y - 15, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = prevComp;

      ctx.fillStyle = '#DC2626';
      ctx.fillRect(x - 4, y - 19, 8, 9);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(x - 2, y - 17, 4, 5);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(x - 1, y - 10, 2, 4);
    }
  }

  /**
   * Render wind-driven ambient particles & interactive bursts above entities.
   */
  renderAmbientParticles(ctx) {
    if (!this.ambientParticles.length && !this.interactionBursts.length) return;
    ctx.save();
    const prevComp = ctx.globalCompositeOperation;

    for (let i = 0; i < this.ambientParticles.length; i++) {
      const pt = this.ambientParticles[i];
      const fade = Math.min(1, pt.life / 0.55) * Math.min(1, (pt.maxLife - pt.life) / 0.35);
      const isGlow = pt.kind === 'firefly' || pt.kind === 'ember' || pt.kind === 'water_mote' || pt.kind === 'fest_mote';
      ctx.globalCompositeOperation = isGlow ? 'lighter' : prevComp;
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, Math.min(0.95, fade * (isGlow ? 0.92 : 0.78)));
      const s = pt.size;
      ctx.fillRect(Math.round(pt.x - s * 0.5), Math.round(pt.y - s * 0.5), s, s);
      if (isGlow && s >= 3) {
        ctx.globalAlpha *= 0.32;
        ctx.fillRect(Math.round(pt.x - s), Math.round(pt.y - s), s * 2, s * 2);
      }
    }

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.interactionBursts.length; i++) {
      const b = this.interactionBursts[i];
      if (b.kind !== 'fleck') continue;
      ctx.fillStyle = b.color;
      ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
      ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
    }

    ctx.globalCompositeOperation = prevComp;
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  getStats() {
    return {
      totalProps: this.totalProps,
      totalTufts: this.totalTufts,
      populatedChunks: this.chunkTufts.size,
      activeAmbientParticles: this.ambientParticles.length,
      activeInteractionBursts: this.interactionBursts.length,
      windGust: Number(this.windGust.toFixed(3)),
    };
  }
}
