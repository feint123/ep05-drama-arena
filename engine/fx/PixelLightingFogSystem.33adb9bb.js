/**
 * PixelLightingFogSystem
 * 1. Solar-coupled 2D Pixel-Art Global Illumination (Bayer 4x4 ordered-dithered lightmaps,
 *    dynamic sunrise/noon/sunset/night ambient color temperature, colored bounce light,
 *    and directional sun-side rim wash).
 * 2. Localized 2D Pixel Volumetric Steam / Mist Plumes anchored strictly to special objects
 *    & terrains (hot-spring/water vapor on puddles, volcanic thermal steam on magma vents &
 *    hazards, energy mist on charge stations/portals, incense haze on lanterns, Boss heat haze)
 *    — ZERO full-screen fog wash!
 */

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const BIOME_LIGHT_PROFILES = {
  cyber_plaza: {
    ambient: [10, 14, 36],
    darknessBias: 0.04,
    playerGlow: 'cyan',
  },
  magma_rift: {
    ambient: [28, 10, 8],
    darknessBias: 0.07,
    playerGlow: 'amber',
  },
  frost_tundra: {
    ambient: [10, 24, 46],
    darknessBias: 0.01,
    playerGlow: 'ice',
  },
  bamboo_grove: {
    ambient: [8, 24, 18],
    darknessBias: 0.02,
    playerGlow: 'warm',
  },
  canal_wharf: {
    ambient: [8, 20, 34],
    darknessBias: 0.04,
    playerGlow: 'warm',
  },
  lantern_festival: {
    ambient: [28, 10, 16],
    darknessBias: 0.06,
    playerGlow: 'gold',
  },
};

const COLOR_STAMPS = {
  warm: [254, 215, 130],
  gold: [250, 204, 21],
  amber: [249, 115, 22],
  crimson: [244, 63, 94],
  magenta: [236, 72, 153],
  cyan: [34, 211, 238],
  ice: [125, 211, 252],
  emerald: [52, 211, 153],
  purple: [192, 132, 252],
};

const STEAM_PALETTES = {
  thermal: [254, 215, 170],  // Hot-spring / magma thermal steam
  cool: [186, 230, 253],     // Puddle / cryo / frost mist
  incense: [254, 240, 138],  // Lantern / festival warm vapor
  energy: [103, 232, 249],   // Portal / charge station ionized mist
  plasma: [244, 114, 182],   // Phase 2/3 Boss heat-haze vapor
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function resolveLightColorKey(hex, fallback = 'warm') {
  if (!hex || typeof hex !== 'string') return fallback;
  const h = hex.toUpperCase();
  if (h.includes('22D3EE') || h.includes('38BDF8') || h.includes('67E8F9') || h.includes('06B6D4') || h.includes('7DD3FC')) return 'cyan';
  if (h.includes('EC4899') || h.includes('F472B6') || h.includes('FB7299') || h.includes('DB2777')) return 'magenta';
  if (h.includes('F43F5E') || h.includes('EF4444') || h.includes('E11D48') || h.includes('FDA4AF')) return 'crimson';
  if (h.includes('F97316') || h.includes('FB923C') || h.includes('EA580C') || h.includes('F59E0B')) return 'amber';
  if (h.includes('FACC15') || h.includes('FDE047') || h.includes('FEF08A') || h.includes('FEF9C3')) return 'gold';
  if (h.includes('10B981') || h.includes('34D399') || h.includes('4ADE80') || h.includes('22C55E')) return 'emerald';
  if (h.includes('A855F7') || h.includes('C084FC') || h.includes('8B5CF6')) return 'purple';
  return fallback;
}

export class PixelLightingFogSystem {
  constructor({ pixelScale = 4 } = {}) {
    this.pixelScale = pixelScale;
    this.giCanvas = document.createElement('canvas');
    this.giCtx = this.giCanvas.getContext('2d');
    this.bounceCanvas = document.createElement('canvas');
    this.bounceCtx = this.bounceCanvas.getContext('2d');
    this.plumeCanvas = document.createElement('canvas');
    this.plumeCtx = this.plumeCanvas.getContext('2d');

    this._curAmbient = [14, 18, 38];
    this._curDarkBias = 0.04;
    this._curPlayerGlow = 'cyan';
    this._lastW = 0;
    this._lastH = 0;

    // Pre-baked Bayer-dithered quantized 16-bit pixel light stamps (O(1) drawImage per light)
    this._cutoutStamp = this._bakeDitheredLightStamp([0, 0, 0], 64, true);
    this._colorStamps = {};
    for (const [key, rgb] of Object.entries(COLOR_STAMPS)) {
      this._colorStamps[key] = this._bakeDitheredLightStamp(rgb, 64, false);
    }

    // Pre-baked Bayer-dithered localized pixel volumetric steam/mist puffs (O(1) drawImage per puff)
    this._steamStamps = {};
    for (const [key, rgb] of Object.entries(STEAM_PALETTES)) {
      this._steamStamps[key] = this._bakePixelSteamPuff(rgb, 32);
    }
  }

  _bakeDitheredLightStamp(rgb, size, isCutout) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const half = size * 0.5;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - half) / half;
        const dy = (y + 0.5 - half) / half;
        const dist = Math.hypot(dx, dy);
        if (dist >= 1.0) continue;

        const raw = Math.pow(1 - dist, isCutout ? 1.55 : 1.85);
        const bayer = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
        const levels = isCutout ? 5 : 4;
        const stepped = Math.floor(raw * levels + bayer * 0.85) / levels;
        const alpha = Math.max(0, Math.min(1, stepped));
        if (alpha <= 0.01) continue;

        const idx = (y * size + x) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = Math.round(alpha * (isCutout ? 255 : 155));
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /**
   * Pre-bakes a soft organic 32x32 16-bit Bayer-dithered rising steam cloud puff
   * (slightly wider at top, wispy tapered base — looks like authentic hot-spring pixel steam).
   */
  _bakePixelSteamPuff(rgb, size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const half = size * 0.5;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5 - half) / half;
        const ny = (y + 0.5 - half) / half;
        // Billowing multi-lobe cloud silhouette
        const d1 = Math.hypot(nx * 0.95, ny * 1.15);
        const d2 = Math.hypot((nx - 0.28) * 1.25, (ny + 0.14) * 1.35);
        const d3 = Math.hypot((nx + 0.26) * 1.25, (ny - 0.1) * 1.35);
        const d = Math.min(d1, d2 * 1.06, d3 * 1.06);
        if (d >= 1.0) continue;

        const raw = Math.pow(1 - d, 1.45);
        const bayer = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
        const stepped = Math.floor(raw * 4 + bayer * 0.9) / 4;
        if (stepped <= 0.05) continue;

        const idx = (y * size + x) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = Math.round(stepped * 140);
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  _ensureSize(w, h) {
    const lw = Math.max(64, Math.ceil(w / this.pixelScale));
    const lh = Math.max(64, Math.ceil(h / this.pixelScale));
    if (lw !== this._lastW || lh !== this._lastH) {
      this._lastW = lw;
      this._lastH = lh;
      this.giCanvas.width = lw;
      this.giCanvas.height = lh;
      this.bounceCanvas.width = lw;
      this.bounceCanvas.height = lh;
      this.plumeCanvas.width = lw;
      this.plumeCanvas.height = lh;
    }
    return { lw, lh };
  }

  _resolveProfile(biomeId, festivalTheme) {
    if (festivalTheme) return BIOME_LIGHT_PROFILES.lantern_festival;
    return BIOME_LIGHT_PROFILES[biomeId] || BIOME_LIGHT_PROFILES.cyber_plaza;
  }

  /**
   * Renders Solar-Coupled 2D Pixel GI + Localized Object/Terrain Volumetric Steam Plumes.
   */
  render(ctx, w, h, camX, camY, state) {
    if (!w || !h || w <= 0 || h <= 0) return;
    const { lw, lh } = this._ensureSize(w, h);
    const invScale = 1 / this.pixelScale;

    const {
      elapsed = 0,
      biomeId = 'cyber_plaza',
      festivalTheme = null,
      sunState = null,
      biomeEnv = null,
      player = null,
      lights = [],
      chargeStations = [],
      portals = [],
      boostPads = [],
      destructibles = [],
      enemies = [],
      effects = [],
      projectiles = [],
      enemyProjectiles = [],
      zones = [],
      trucks = [],
      bossHazards = [],
      bossBeams = [],
      bossDashLanes = [],
      bossLasers = [],
      organicHazards = null,
      blackoutTimer = 0,
      isFever = false,
    } = state;

    // 1. Blend biome ambient profile with live solar sunrise/noon/sunset/night state
    const target = this._resolveProfile(biomeId, festivalTheme);
    for (let c = 0; c < 3; c++) {
      this._curAmbient[c] = lerp(this._curAmbient[c], target.ambient[c], 0.06);
    }
    this._curDarkBias = lerp(this._curDarkBias, target.darknessBias, 0.06);
    this._curPlayerGlow = target.playerGlow;

    const sunAmb = sunState ? sunState.ambientRgb : [14, 18, 38];
    const ar = Math.round(this._curAmbient[0] * 0.45 + sunAmb[0] * 0.55);
    const ag = Math.round(this._curAmbient[1] * 0.45 + sunAmb[1] * 0.55);
    const ab = Math.round(this._curAmbient[2] * 0.45 + sunAmb[2] * 0.55);

    const d = player?.debuffs || {};
    const solarDark = sunState ? sunState.ambientDarkness : 0.36;
    const pointBoost = sunState ? sunState.pointLightBoost : 1.0;
    const blackoutAdd = blackoutTimer > 0 ? 0.46 : 0;
    const blindAdd = d.blind > 0 ? 0.52 : 0;
    const feverReduce = isFever ? 0.12 : 0;
    const darkness = Math.max(0.10, Math.min(0.88, solarDark + this._curDarkBias + blackoutAdd + blindAdd - feverReduce));

    // 2. Collect all active world point lights
    const activeLights = [];
    const addLight = (wx, wy, radius, strength = 1.0, colorKey = 'warm', bounceStrength = 0.55) => {
      if (!Number.isFinite(wx) || !Number.isFinite(wy) || !Number.isFinite(radius) || radius <= 4) return;
      const px = (wx - camX) * invScale;
      const py = (wy - camY) * invScale;
      const pr = radius * invScale;
      if (px + pr < -4 || px - pr > lw + 4 || py + pr < -4 || py - pr > lh + 4) return;
      activeLights.push({ px, py, pr, strength, colorKey, bounceStrength });
    };

    if (player) {
      let playerVisR = isFever ? 380 : 285;
      if (blackoutTimer > 0) playerVisR *= 0.65;
      if (d.blind > 0) playerVisR = 128;
      const pFlicker = 0.96 + 0.04 * Math.sin(elapsed * 5.2);
      addLight(player.x, player.y, playerVisR * pFlicker, 1.0, isFever ? 'gold' : this._curPlayerGlow, 0.42 * pointBoost);
    }

    for (let i = 0; i < lights.length; i++) {
      const lt = lights[i];
      const flick = 0.92 + 0.08 * Math.sin(elapsed * 4.5 + (lt.phase || 0));
      const nearBoost = 1 + (lt.nearGlow || 0) * 0.32;
      const colKey = festivalTheme ? 'gold' : (i % 2 === 0 ? 'cyan' : 'amber');
      addLight(lt.x, lt.y - 22, (lt.r || 170) * flick * nearBoost, 0.94, colKey, 0.62 * pointBoost);
    }

    for (let i = 0; i < chargeStations.length; i++) {
      const st = chargeStations[i];
      if (st.cooldown <= 0) {
        addLight(st.x, st.y, st.isCharging ? 230 : 175, 0.9, festivalTheme ? 'gold' : 'magenta', 0.62 * pointBoost);
      }
    }
    for (let i = 0; i < portals.length; i++) {
      const pt = portals[i];
      addLight(pt.x, pt.y, pt.warpFlash > 0 ? 210 : 145, 0.85, 'cyan', 0.58 * pointBoost);
    }
    for (let i = 0; i < boostPads.length; i++) {
      const pad = boostPads[i];
      if ((pad.activeFlash || 0) > 0.04) addLight(pad.x, pad.y, 115, 0.78, 'emerald', 0.52 * pointBoost);
    }
    for (let i = 0; i < destructibles.length; i++) {
      const dt = destructibles[i];
      if (!dt.alive) continue;
      if (dt.kind === 'crystal_node') addLight(dt.x, dt.y, 125, 0.82, 'purple', 0.62 * pointBoost);
      else if (dt.kind === 'barrel_explosive') addLight(dt.x, dt.y, 95, 0.68, 'amber', 0.48 * pointBoost);
    }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || e.hp <= 0) continue;
      if (e.spec.isBoss || e.spec.isMidBoss) {
        const ph = e.bossPhase || 1;
        const bCol = ph >= 3 ? 'magenta' : ph === 2 ? 'amber' : 'crimson';
        const bRad = ph >= 3 ? 250 : ph === 2 ? 200 : 165;
        addLight(e.x, e.y - (e.jumpZ || 0), bRad, 0.92, bCol, (ph >= 3 ? 0.82 : 0.62) * pointBoost);
      }
    }
    if (organicHazards?.punchLights) {
      organicHazards.punchLights((wx, wy, rad, str = 0.75) => {
        const hCol = biomeId === 'magma_rift' ? 'amber'
          : biomeId === 'frost_tundra' ? 'ice'
          : biomeId === 'bamboo_grove' ? 'emerald'
          : festivalTheme ? 'gold' : 'purple';
        addLight(wx, wy, rad, str, hCol, 0.55 * pointBoost);
      });
    }
    // === Luminous Combat Attacks: Player, Boss & Enemy Projectiles, Beams, Slashes, Zones ===
    let vfxLightBudget = 24;
    for (let i = effects.length - 1; i >= 0 && vfxLightBudget > 0; i--) {
      const fx = effects[i];
      if (!fx) continue;
      const lifeRatio = fx.maxLife > 0 ? Math.max(0.2, Math.min(1, (fx.life || 0) / fx.maxLife)) : 0.8;
      if (fx.kind === 'volt_chain' && fx.points && fx.points.length >= 2) {
        const step = Math.max(1, Math.floor(fx.points.length / 4));
        for (let pi = 0; pi < fx.points.length && vfxLightBudget > 0; pi += step) {
          const pt = fx.points[pi];
          addLight(pt.x, pt.y, 125, 0.92 * lifeRatio, 'cyan', 0.78 * lifeRatio);
          vfxLightBudget -= 1;
        }
      } else if (fx.kind === 'volt_web' && fx.links && fx.links.length > 0) {
        const step = Math.max(1, Math.floor(fx.links.length / 3));
        for (let li = 0; li < fx.links.length && vfxLightBudget > 0; li += step) {
          const lk = fx.links[li];
          addLight((lk.x1 + lk.x2) * 0.5, (lk.y1 + lk.y2) * 0.5, 110, 0.82 * lifeRatio, 'cyan', 0.68 * lifeRatio);
          vfxLightBudget -= 1;
        }
      } else if (fx.kind === 'tldr_beam' && Number.isFinite(fx.x) && Number.isFinite(fx.y)) {
        const ang = fx.angle || 0;
        const len = fx.length || 260;
        const colKey = resolveLightColorKey(fx.color, 'cyan');
        for (let s = 0; s < 3 && vfxLightBudget > 0; s++) {
          const dist = len * ((s + 0.5) / 3);
          addLight(fx.x + Math.cos(ang) * dist, fx.y + Math.sin(ang) * dist, 115, 0.88 * lifeRatio, colKey, 0.72 * lifeRatio);
          vfxLightBudget -= 1;
        }
      } else if (fx.kind === 'claw' || fx.kind === 'shanshen_slash') {
        const colKey = resolveLightColorKey(fx.color, fx.kind === 'claw' ? 'amber' : 'cyan');
        addLight(fx.x, fx.y, Math.max(96, (fx.radius || 72) * 1.45), 0.86 * lifeRatio, colKey, 0.72 * lifeRatio);
        vfxLightBudget -= 1;
      } else if (Number.isFinite(fx.x) && Number.isFinite(fx.y)) {
        const baseR = fx.radius || 46;
        if (baseR >= 18) {
          const fxCol = fx.kind === 'lightning' || fx.kind === 'dog_wave' ? 'cyan'
            : fx.kind === 'bamboo' ? 'emerald'
            : fx.kind === 'gold_boom' || fx.kind === 'muyu' ? 'gold'
            : resolveLightColorKey(fx.color, 'warm');
          addLight(fx.x, fx.y, Math.min(280, Math.max(76, baseR * 1.85)), 0.82 * lifeRatio, fxCol, 0.62 * lifeRatio);
          vfxLightBudget -= 1;
        }
      }
    }

    // Player luminous projectiles
    let projBudget = 24;
    for (let i = projectiles.length - 1; i >= 0 && projBudget > 0; i--) {
      const pr = projectiles[i];
      if (!pr || !Number.isFinite(pr.x) || !Number.isFinite(pr.y)) continue;
      const colKey = resolveLightColorKey(pr.color, pr.kind === 'boomerang_slap' ? 'gold' : 'cyan');
      addLight(pr.x, pr.y, Math.max(58, (pr.radius || 8) * 6.5), 0.68, colKey, 0.54);
      projBudget -= 1;
    }

    // Player ground zones & EX Dayun truck headlights
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (!z || !Number.isFinite(z.x) || !Number.isFinite(z.y)) continue;
      const colKey = resolveLightColorKey(z.color, z.kind === 'zhouli' ? 'emerald' : 'amber');
      addLight(z.x, z.y, (z.radius || 70) * 1.45, 0.72, colKey, 0.52);
    }
    for (let i = 0; i < trucks.length; i++) {
      const tr = trucks[i];
      if (!tr) continue;
      const dir = tr.dir || 1;
      addLight(tr.x + dir * 70, tr.y, 210, 0.94, 'gold', 0.82);
      addLight(tr.x - dir * 35, tr.y, 130, 0.76, 'amber', 0.62);
    }

    // Boss Phase 3 sweeping quad lasers & legacy Boss beams
    for (let i = 0; i < bossLasers.length; i++) {
      const l = bossLasers[i];
      if (!l || !l.boss || l.boss.hp <= 0) continue;
      const isActive = l.chargeTimer <= 0;
      const colKey = resolveLightColorKey(l.color, 'magenta');
      addLight(l.boss.x, l.boss.y, isActive ? 210 : 140, isActive ? 0.96 : 0.7, colKey, isActive ? 0.85 : 0.5);
      if (isActive) {
        const samples = 4;
        for (let k = 0; k < l.arms; k++) {
          const a = l.baseAng + (k / l.arms) * Math.PI * 2;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          for (let s = 1; s <= samples; s++) {
            const dist = (l.length * s) / samples;
            addLight(l.boss.x + ca * dist, l.boss.y + sa * dist, 115, 0.84, colKey, 0.68);
          }
        }
      }
    }
    for (let i = 0; i < bossBeams.length; i++) {
      const b = bossBeams[i];
      if (!b || !b.angles) continue;
      if (b.fuse > 0) {
        addLight(b.x, b.y, 120, 0.6, 'crimson', 0.45);
        continue;
      }
      for (let k = 0; k < b.angles.length; k++) {
        const a = b.angles[k];
        for (let s = 1; s <= 3; s++) {
          addLight(b.x + Math.cos(a) * s * 130, b.y + Math.sin(a) * s * 130, 110, 0.84, 'crimson', 0.68);
        }
      }
    }

    // Boss telegraph hazards & dash lanes
    for (let i = 0; i < bossHazards.length; i++) {
      const hz = bossHazards[i];
      if (!hz) continue;
      const urgency = hz.maxFuse > 0 ? (1 - Math.max(0, hz.fuse) / hz.maxFuse) : 0.5;
      const colKey = resolveLightColorKey(hz.color, 'crimson');
      addLight(hz.x, hz.y, (hz.radius || 75) * (1.1 + urgency * 0.45), 0.55 + urgency * 0.35, colKey, 0.42 + urgency * 0.36);
    }
    for (let i = 0; i < bossDashLanes.length; i++) {
      const dl = bossDashLanes[i];
      if (!dl) continue;
      addLight(dl.x + Math.cos(dl.ang) * 140, dl.y + Math.sin(dl.ang) * 140, 120, 0.62, 'amber', 0.46);
    }

    // Enemy & Boss luminous projectiles (fireballs, energy orbs, plasma shots)
    let eProjBudget = 28;
    for (let i = enemyProjectiles.length - 1; i >= 0 && eProjBudget > 0; i--) {
      const eb = enemyProjectiles[i];
      if (!eb || !Number.isFinite(eb.x) || !Number.isFinite(eb.y)) continue;
      const colKey = resolveLightColorKey(eb.color, eb.kind === 'fireball' ? 'amber' : 'crimson');
      addLight(eb.x, eb.y, Math.max(52, (eb.radius || 7) * 7.2), 0.66, colKey, 0.56);
      eProjBudget -= 1;
    }

    // 3. Render Pixel-Quantized Ambient Shadow Map (GI Cutout Layer)
    const gctx = this.giCtx;
    gctx.imageSmoothingEnabled = false;
    gctx.globalCompositeOperation = 'source-over';
    gctx.clearRect(0, 0, lw, lh);
    gctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${darkness.toFixed(3)})`;
    gctx.fillRect(0, 0, lw, lh);

    gctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < activeLights.length; i++) {
      const L = activeLights[i];
      gctx.globalAlpha = Math.min(1, L.strength);
      const dSize = Math.round(L.pr * 2);
      gctx.drawImage(this._cutoutStamp, Math.round(L.px - L.pr), Math.round(L.py - L.pr), dSize, dSize);
    }
    gctx.globalAlpha = 1;

    // 4. Render Colored Pixel Bounce-Light Layer
    const bctx = this.bounceCtx;
    bctx.imageSmoothingEnabled = false;
    bctx.globalCompositeOperation = 'source-over';
    bctx.clearRect(0, 0, lw, lh);
    bctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < activeLights.length; i++) {
      const L = activeLights[i];
      const stamp = this._colorStamps[L.colorKey] || this._colorStamps.warm;
      bctx.globalAlpha = Math.min(0.85, L.bounceStrength * 0.68);
      const rBounce = Math.round(L.pr * 0.92);
      bctx.drawImage(stamp, Math.round(L.px - rBounce), Math.round(L.py - rBounce), rBounce * 2, rBounce * 2);
    }
    bctx.globalAlpha = 1;

    // 5. Render Localized 2D Pixel Volumetric Steam / Mist Plumes ONLY on special objects & terrains
    this._renderLocalizedVolumetricPlumes(lw, lh, camX, camY, invScale, elapsed, {
      biomeEnv,
      lights,
      chargeStations,
      portals,
      destructibles,
      enemies,
      organicHazards,
      festivalTheme,
      biomeId,
    });

    // 6. Composite onto main canvas with crisp pixel-art nearest-neighbor upscaling
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // (a) Solar-Coupled Ambient GI Shadow Map
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.giCanvas, 0, 0, lw, lh, 0, 0, w, h);

    // (b) Directional Sunlight Color Wash from the actual Sun side (warm dawn / blazing sunset)
    if (sunState && sunState.sunTintAlpha > 0.015) {
      const [tr, tg, tb] = sunState.sunTintRgb;
      // Gradient comes from opposite of shadowDir (i.e. from the Sun's direction!)
      const sx0 = w * 0.5 - sunState.shadowDirX * w * 0.55;
      const sy0 = h * 0.5 - sunState.shadowDirY * h * 0.55;
      const sx1 = w * 0.5 + sunState.shadowDirX * w * 0.55;
      const sy1 = h * 0.5 + sunState.shadowDirY * h * 0.55;
      const grad = ctx.createLinearGradient(sx0, sy0, sx1, sy1);
      grad.addColorStop(0, `rgba(${tr}, ${tg}, ${tb}, ${sunState.sunTintAlpha.toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(${tr}, ${tg}, ${tb}, ${(sunState.sunTintAlpha * 0.35).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${tr}, ${tg}, ${tb}, 0)`);
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // (c) Colored Pixel Bounce GI
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.52;
    ctx.drawImage(this.bounceCanvas, 0, 0, lw, lh, 0, 0, w, h);

    // (d) Localized 2D Pixel Volumetric Steam / Mist Plumes (hot-spring steam, magma vents, lanterns, portals)
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.85;
    ctx.drawImage(this.plumeCanvas, 0, 0, lw, lh, 0, 0, w, h);

    ctx.globalAlpha = 1;
    ctx.restore();

    // (e) Real-Time Pixel PBR Material Pass (Normal + Roughness + Metallic Specular + Fresnel Rim + Emissive)
    if (state.materialSystem && typeof state.materialSystem.renderPostLightingMaterials === 'function') {
      const matLights = state.materialLights || lights;
      state.materialSystem.renderPostLightingMaterials(ctx, camX, camY, w, h, matLights, sunState, elapsed);
    }
  }

  /**
   * Stamps rising, curling 16-bit Bayer-dithered pixel steam/mist plumes strictly
   * above special objects and thermal/water terrains (zero full-screen fog).
   */
  _renderLocalizedVolumetricPlumes(lw, lh, camX, camY, invScale, elapsed, ctxData) {
    const pctx = this.plumeCtx;
    pctx.imageSmoothingEnabled = false;
    pctx.globalCompositeOperation = 'source-over';
    pctx.clearRect(0, 0, lw, lh);

    const {
      biomeEnv,
      lights,
      chargeStations,
      portals,
      destructibles,
      enemies,
      organicHazards,
      festivalTheme,
      biomeId,
    } = ctxData;

    const windDriftX = (biomeEnv?.windDirX || 0.7) * 5.5;
    let emitterBudget = 28; // Hard cap for guaranteed 60 FPS even in ultra-dense scenes

    const emitSteamPlume = (wx, wy, styleKey, radiusPx, riseHeightPx, puffs = 3, seed = 0, intensity = 0.72) => {
      if (emitterBudget <= 0) return;
      const sx = (wx - camX) * invScale;
      const sy = (wy - camY) * invScale;
      if (sx < -24 || sx > lw + 24 || sy < -32 || sy > lh + 24) return;
      emitterBudget -= 1;

      const stamp = this._steamStamps[styleKey] || this._steamStamps.thermal;
      const baseR = Math.max(4, radiusPx * invScale);
      const riseH = riseHeightPx * invScale;

      for (let i = 0; i < puffs; i++) {
        // Staggered continuous rising phase [0, 1)
        const life = (elapsed * 0.48 + seed * 0.37 + i / puffs) % 1;
        const curlX = Math.sin(life * Math.PI * 2.2 + seed + i * 1.9) * (baseR * 0.42) + windDriftX * life * 0.65;
        const px = sx + curlX;
        const py = sy - life * riseH;
        const puffScale = 0.65 + life * 0.75;
        const alpha = Math.sin(life * Math.PI) * intensity;
        if (alpha <= 0.03) continue;

        const drawSize = Math.round(baseR * 2.1 * puffScale);
        pctx.globalAlpha = alpha;
        pctx.drawImage(stamp, Math.round(px - drawSize * 0.5), Math.round(py - drawSize * 0.5), drawSize, drawSize);
      }
    };

    // 1. Special Regional Terrain Props (Magma Vents -> hot volcanic steam; Puddles -> hot-spring/water vapor; Lantern Posts -> warm incense mist)
    if (biomeEnv?.forEachVisibleProp) {
      const vw = lw * this.pixelScale;
      const vh = lh * this.pixelScale;
      biomeEnv.forEachVisibleProp(camX, camY, vw, vh, 64, (pr) => {
        if (emitterBudget <= 0) return;
        if (pr.kind === 'magma_vent') {
          emitSteamPlume(pr.x, pr.y - 4, 'thermal', 26, 54, 4, pr.phase || 0, 0.85);
        } else if (pr.kind === 'neon_puddle') {
          emitSteamPlume(pr.x, pr.y - 2, festivalTheme ? 'incense' : 'cool', 24, 34, 3, pr.phase || 0, 0.58);
        } else if (pr.kind === 'lantern_post') {
          emitSteamPlume(pr.x, pr.y - 26, 'incense', 18, 28, 2, pr.phase || 0, 0.52);
        }
      });
    }

    // 2. Organic Hazard Zones (Magma pools -> rising hot-spring/lava steam; Cryo rifts -> freezing mist)
    if (organicHazards?.hazards) {
      const hz = organicHazards.hazards;
      for (let i = 0; i < hz.length && emitterBudget > 0; i++) {
        const h = hz[i];
        const style = h.biomeId === 'magma_rift' ? 'thermal'
          : h.biomeId === 'frost_tundra' ? 'cool'
          : h.biomeId === 'bamboo_grove' ? 'incense' : 'energy';
        emitSteamPlume(h.cx, h.cy, style, Math.min(36, (h.radius || 75) * 0.42), 52, 4, i * 1.7, 0.72);
      }
    }

    // 3. 3-Link Charge Stations & Portals (Rising ionized energy mist)
    for (let i = 0; i < chargeStations.length && emitterBudget > 0; i++) {
      const st = chargeStations[i];
      if (st.cooldown <= 0) {
        emitSteamPlume(st.x, st.y - 8, festivalTheme ? 'incense' : 'energy', 24, 44, 3, i * 2.3, st.isCharging ? 0.85 : 0.58);
      }
    }
    for (let i = 0; i < portals.length && emitterBudget > 0; i++) {
      const pt = portals[i];
      emitSteamPlume(pt.x, pt.y - 6, 'energy', 24, 42, 3, i * 1.9, 0.65);
    }

    // 4. Streetlights / Lantern Braziers & Crystal Nodes
    for (let i = 0; i < lights.length && emitterBudget > 0; i++) {
      const lt = lights[i];
      emitSteamPlume(lt.x, lt.y - 30, festivalTheme ? 'incense' : 'cool', 16, 26, 2, lt.phase || i, 0.44);
    }
    for (let i = 0; i < destructibles.length && emitterBudget > 0; i++) {
      const dt = destructibles[i];
      if (dt.alive && dt.kind === 'crystal_node') {
        emitSteamPlume(dt.x, dt.y - 8, 'energy', 18, 32, 2, i * 2.1, 0.55);
      }
    }

    // 5. Phase 2 / Phase 3 Bosses emit rising heat-haze / awakened plasma steam!
    for (let i = 0; i < enemies.length && emitterBudget > 0; i++) {
      const e = enemies[i];
      if (!e || e.hp <= 0) continue;
      if ((e.spec.isBoss || e.spec.isMidBoss) && (e.bossPhase || 1) >= 2) {
        const ph = e.bossPhase || 2;
        emitSteamPlume(e.x, e.y - (e.jumpZ || 0) - 10, ph >= 3 ? 'plasma' : 'thermal', 28, 56, 4, i * 1.3, 0.78);
      }
    }

    pctx.globalAlpha = 1;
  }
}
