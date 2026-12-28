/**
 * PixelSunShadowSystem
 * Dynamic Sunrise -> Noon -> Sunset -> Moonlit Night solar cycle +
 * performance-first 2D Pixel-Art Ray-Cast Directional Shadow Engine.
 *
 * Renders all terrain obstacles, tall regional landmarks, structures, and characters
 * onto a unified pixel-quantized offscreen shadow buffer so overlapping shadows never
 * double-darken and every shadow tracks the exact straight light ray from the sun/moon.
 */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Keyframe solar phases over a normalized [0, 1) cycle (90s real-time loop)
const SOLAR_KEYFRAMES = [
  // 0.00 Dawn / Sunrise (Sun low in East -> long shadows West)
  {
    t: 0.0,
    phaseName: '黎明破晓',
    sunAzimuth: 0.12, // radians: East
    elevation: 0.20,
    shadowLen: 1.95,
    shadowAlpha: 0.34,
    shadowRgb: [20, 16, 44],
    ambientRgb: [28, 20, 48],
    ambientDarkness: 0.32,
    sunTintRgb: [253, 186, 116],
    sunTintAlpha: 0.11,
    pointLightBoost: 0.95,
  },
  // 0.18 Morning
  {
    t: 0.18,
    phaseName: '晨光微熹',
    sunAzimuth: 0.72,
    elevation: 0.56,
    shadowLen: 1.02,
    shadowAlpha: 0.28,
    shadowRgb: [16, 22, 42],
    ambientRgb: [18, 26, 44],
    ambientDarkness: 0.16,
    sunTintRgb: [254, 240, 138],
    sunTintAlpha: 0.07,
    pointLightBoost: 0.68,
  },
  // 0.38 High Noon (Sun high South -> crisp short shadows North)
  {
    t: 0.38,
    phaseName: '烈日当空',
    sunAzimuth: 1.57,
    elevation: 0.88,
    shadowLen: 0.46,
    shadowAlpha: 0.24,
    shadowRgb: [12, 18, 34],
    ambientRgb: [16, 22, 38],
    ambientDarkness: 0.11,
    sunTintRgb: [254, 249, 195],
    sunTintAlpha: 0.05,
    pointLightBoost: 0.52,
  },
  // 0.58 Golden Sunset (Sun low in West -> long dramatic shadows East)
  {
    t: 0.58,
    phaseName: '黄昏落日',
    sunAzimuth: 2.86,
    elevation: 0.18,
    shadowLen: 2.15,
    shadowAlpha: 0.38,
    shadowRgb: [34, 14, 34],
    ambientRgb: [44, 18, 28],
    ambientDarkness: 0.34,
    sunTintRgb: [251, 146, 60],
    sunTintAlpha: 0.15,
    pointLightBoost: 1.05,
  },
  // 0.74 Moonlit Night (Moon arcs across -> cool shadows, point lights shine!)
  {
    t: 0.74,
    phaseName: '星夜灯火',
    sunAzimuth: 0.65,
    elevation: 0.34,
    shadowLen: 1.42,
    shadowAlpha: 0.30,
    shadowRgb: [8, 12, 28],
    ambientRgb: [8, 12, 30],
    ambientDarkness: 0.50,
    sunTintRgb: [125, 211, 252],
    sunTintAlpha: 0.06,
    pointLightBoost: 1.38,
  },
  // 0.92 Late Night -> Pre-Dawn
  {
    t: 0.92,
    phaseName: '子夜将明',
    sunAzimuth: 2.25,
    elevation: 0.30,
    shadowLen: 1.55,
    shadowAlpha: 0.30,
    shadowRgb: [10, 14, 32],
    ambientRgb: [12, 14, 36],
    ambientDarkness: 0.46,
    sunTintRgb: [147, 197, 253],
    sunTintAlpha: 0.06,
    pointLightBoost: 1.30,
  },
  // 1.00 Wrap to Dawn
  {
    t: 1.0,
    phaseName: '黎明破晓',
    sunAzimuth: 0.12,
    elevation: 0.20,
    shadowLen: 1.95,
    shadowAlpha: 0.34,
    shadowRgb: [20, 16, 44],
    ambientRgb: [28, 20, 48],
    ambientDarkness: 0.32,
    sunTintRgb: [253, 186, 116],
    sunTintAlpha: 0.11,
    pointLightBoost: 0.95,
  },
];

export class PixelSunShadowSystem {
  constructor({ pixelScale = 2, cycleDuration = 90, startPhase = 0.08 } = {}) {
    this.pixelScale = pixelScale;
    this.cycleDuration = cycleDuration;
    this.startPhase = startPhase;

    this.shadowCanvas = document.createElement('canvas');
    this.shadowCtx = this.shadowCanvas.getContext('2d');
    this._lastW = 0;
    this._lastH = 0;
  }

  _ensureSize(w, h) {
    const sw = Math.max(64, Math.ceil(w / this.pixelScale));
    const sh = Math.max(64, Math.ceil(h / this.pixelScale));
    if (sw !== this._lastW || sh !== this._lastH) {
      this._lastW = sw;
      this._lastH = sh;
      this.shadowCanvas.width = sw;
      this.shadowCanvas.height = sh;
    }
    return { sw, sh };
  }

  /**
   * Computes current Sun/Moon ray vector, shadow length, color temperature, and ambient GI level.
   */
  getSunState(elapsed = 0, festivalTheme = null) {
    // Festival Lantern Night runs a dusk-to-moonlit-to-golden-lantern cycle so lanterns always shine warmly
    const rawT = ((elapsed / this.cycleDuration) + this.startPhase) % 1;
    const cycleT = festivalTheme
      ? (0.52 + 0.48 * (0.5 - 0.5 * Math.cos(rawT * Math.PI * 2)))
      : rawT;

    let k0 = SOLAR_KEYFRAMES[0];
    let k1 = SOLAR_KEYFRAMES[1];
    for (let i = 0; i < SOLAR_KEYFRAMES.length - 1; i++) {
      if (cycleT >= SOLAR_KEYFRAMES[i].t && cycleT <= SOLAR_KEYFRAMES[i + 1].t) {
        k0 = SOLAR_KEYFRAMES[i];
        k1 = SOLAR_KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, k1.t - k0.t);
    const u = clamp((cycleT - k0.t) / span, 0, 1);
    // Smoothstep interpolation
    const s = u * u * (3 - 2 * u);

    const az = lerp(k0.sunAzimuth, k1.sunAzimuth, s);
    // Sun position vector -> shadow casts directly opposite along straight ray line
    // Top-down 2.5D projection: X spans full width, Y compressed slightly (0.62) for overhead perspective
    const shadowDirX = -Math.cos(az);
    const shadowDirY = -Math.sin(az) * 0.62;
    const mag = Math.hypot(shadowDirX, shadowDirY) || 1;
    const dirX = shadowDirX / mag;
    const dirY = shadowDirY / mag;

    return {
      cycleT,
      phaseName: s < 0.5 ? k0.phaseName : k1.phaseName,
      azimuth: az,
      elevation: lerp(k0.elevation, k1.elevation, s),
      shadowDirX: dirX,
      shadowDirY: dirY,
      shadowLen: lerp(k0.shadowLen, k1.shadowLen, s),
      shadowAlpha: lerp(k0.shadowAlpha, k1.shadowAlpha, s),
      shadowRgb: [
        Math.round(lerp(k0.shadowRgb[0], k1.shadowRgb[0], s)),
        Math.round(lerp(k0.shadowRgb[1], k1.shadowRgb[1], s)),
        Math.round(lerp(k0.shadowRgb[2], k1.shadowRgb[2], s)),
      ],
      ambientRgb: [
        Math.round(lerp(k0.ambientRgb[0], k1.ambientRgb[0], s)),
        Math.round(lerp(k0.ambientRgb[1], k1.ambientRgb[1], s)),
        Math.round(lerp(k0.ambientRgb[2], k1.ambientRgb[2], s)),
      ],
      ambientDarkness: lerp(k0.ambientDarkness, k1.ambientDarkness, s),
      sunTintRgb: [
        Math.round(lerp(k0.sunTintRgb[0], k1.sunTintRgb[0], s)),
        Math.round(lerp(k0.sunTintRgb[1], k1.sunTintRgb[1], s)),
        Math.round(lerp(k0.sunTintRgb[2], k1.sunTintRgb[2], s)),
      ],
      sunTintAlpha: lerp(k0.sunTintAlpha, k1.sunTintAlpha, s),
      pointLightBoost: lerp(k0.pointLightBoost, k1.pointLightBoost, s),
    };
  }

  /**
   * Renders unified 2D pixel ray-cast directional shadows in world space (above ground, below props/characters).
   */
  renderWorldShadows(ctx, w, h, camX, camY, state) {
    if (!w || !h || w <= 0 || h <= 0) return null;
    const {
      elapsed = 0,
      festivalTheme = null,
      obstacles = [],
      biomeEnv = null,
      lights = [],
      chargeStations = [],
      destructibles = [],
      player = null,
      enemies = [],
    } = state;

    const sun = this.getSunState(elapsed, festivalTheme);
    const { sw, sh } = this._ensureSize(w, h);
    const inv = 1 / this.pixelScale;
    const sctx = this.shadowCtx;

    sctx.imageSmoothingEnabled = false;
    sctx.clearRect(0, 0, sw, sh);
    const [sr, sg, sb] = sun.shadowRgb;
    sctx.fillStyle = `rgb(${sr}, ${sg}, ${sb})`;

    const dx = sun.shadowDirX;
    const dy = sun.shadowDirY;
    const lenM = sun.shadowLen;
    const margin = 120;

    // Helper: draw crisp pixel-stepped directional column/pillar shadow along the straight sun ray
    const castColumnShadow = (wx, wy, baseRadius, height, liftZ = 0) => {
      const ox = (wx - camX + dx * liftZ * lenM) * inv;
      const oy = (wy - camY + dy * liftZ * lenM) * inv;
      const r = Math.max(2, baseRadius * inv);
      const projX = dx * height * lenM * inv;
      const projY = dy * height * lenM * inv;
      const maxX = Math.max(ox, ox + projX) + r;
      const minX = Math.min(ox, ox + projX) - r;
      const maxY = Math.max(oy, oy + projY) + r;
      const minY = Math.min(oy, oy + projY) - r;
      if (maxX < 0 || minX > sw || maxY < 0 || minY > sh) return;

      const steps = Math.max(3, Math.min(9, Math.ceil(Math.hypot(projX, projY) / 3.5)));
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        const sx = Math.round(ox + projX * frac);
        const sy = Math.round(oy + projY * frac);
        const taper = 1 - frac * 0.22;
        const rw = Math.max(2, Math.round(r * 1.9 * taper));
        const rh = Math.max(2, Math.round(r * 0.95 * taper));
        sctx.fillRect(sx - Math.round(rw * 0.5), sy - Math.round(rh * 0.5), rw, rh);
      }
    };

    // 1. Terrain Obstacles: True 2D Ray-Extrusion Box Shadows
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (!ob) continue;
      const hw = (ob.w || 40) * 0.5;
      const hh = (ob.h || 40) * 0.5;
      if (ob.x + hw < camX - margin || ob.x - hw > camX + w + margin ||
          ob.y + hh < camY - margin || ob.y - hh > camY + h + margin) continue;

      const x0 = Math.round((ob.x - hw - camX) * inv);
      const y0 = Math.round((ob.y - hh - camY) * inv);
      const x1 = Math.round((ob.x + hw - camX) * inv);
      const y1 = Math.round((ob.y + hh - camY) * inv);
      const obH = ob.height || 26;
      const px = Math.round(dx * obH * lenM * inv);
      const py = Math.round(dy * obH * lenM * inv);

      // Fill extruded shadow polygon connecting base footprint to ray-projected top
      sctx.beginPath();
      sctx.moveTo(x0, y0);
      sctx.lineTo(x1, y0);
      sctx.lineTo(x1, y1);
      sctx.lineTo(x0, y1);
      sctx.closePath();
      sctx.fill();

      sctx.beginPath();
      sctx.moveTo(x0 + px, y0 + py);
      sctx.lineTo(x1 + px, y0 + py);
      sctx.lineTo(x1 + px, y1 + py);
      sctx.lineTo(x0 + px, y1 + py);
      sctx.closePath();
      sctx.fill();

      // Connect the 4 extruded side quads along the ray
      const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      for (let c = 0; c < 4; c++) {
        const a = corners[c];
        const b = corners[(c + 1) & 3];
        sctx.beginPath();
        sctx.moveTo(a[0], a[1]);
        sctx.lineTo(b[0], b[1]);
        sctx.lineTo(b[0] + px, b[1] + py);
        sctx.lineTo(a[0] + px, a[1] + py);
        sctx.closePath();
        sctx.fill();
      }
    }

    // 2. Tall Regional Landmarks (Bamboo stalks, basalt spires, frost pines, lantern posts)
    if (biomeEnv?.forEachVisibleProp) {
      biomeEnv.forEachVisibleProp(camX, camY, w, h, margin, (pr) => {
        if (pr.kind === 'pixel_bamboo') {
          castColumnShadow(pr.x, pr.y, 4.5, pr.height || 34, 0);
        } else if (pr.kind === 'basalt_spire') {
          castColumnShadow(pr.x, pr.y, 7, pr.height || 28, 0);
        } else if (pr.kind === 'frost_pine') {
          castColumnShadow(pr.x, pr.y, 8, pr.height || 30, 0);
        } else if (pr.kind === 'lantern_post') {
          castColumnShadow(pr.x, pr.y, 4, 34, 0);
        }
      });
    }

    // 3. Streetlights, Charge Stations, Destructibles
    for (let i = 0; i < lights.length; i++) {
      const lt = lights[i];
      castColumnShadow(lt.x, lt.y, 5, 36, 0);
    }
    for (let i = 0; i < chargeStations.length; i++) {
      const st = chargeStations[i];
      castColumnShadow(st.x, st.y + 4, 18, 22, 0);
    }
    for (let i = 0; i < destructibles.length; i++) {
      const dt = destructibles[i];
      if (!dt.alive) continue;
      castColumnShadow(dt.x, dt.y + 4, 11, 18, 0);
    }

    // 4. Characters: Player, Bosses, and Enemies (performance-capped fast loop)
    if (player) {
      castColumnShadow(player.x, player.y + 12, 11, 24, 0);
    }

    const maxEnemyShadows = Math.min(enemies.length, 140);
    for (let i = 0; i < maxEnemyShadows; i++) {
      const e = enemies[i];
      if (!e || e.hp <= 0) continue;
      if (e.x < camX - margin || e.x > camX + w + margin ||
          e.y < camY - margin || e.y > camY + h + margin) continue;
      const isBoss = Boolean(e.spec?.isBoss || e.spec?.isMidBoss || e.spec?.isMiniBoss);
      if (isBoss) {
        const phScale = e.bossPhase >= 3 ? 1.22 : e.bossPhase === 2 ? 1.12 : 1.0;
        castColumnShadow(e.x, e.y + e.radius * 0.45, e.radius * 0.82 * phScale, 42 * phScale, e.jumpZ || 0);
      } else {
        // Ultra-fast 2-slice ray-projected pixel shadow for regular enemies
        const ox = (e.x - camX) * inv;
        const oy = (e.y + e.radius * 0.45 - camY) * inv;
        const r = Math.max(2, e.radius * 0.72 * inv);
        const hProj = 16 * lenM * inv;
        const px = dx * hProj;
        const py = dy * hProj;
        const rw = Math.max(3, Math.round(r * 1.8));
        const rh = Math.max(2, Math.round(r * 0.85));
        sctx.fillRect(Math.round(ox - rw * 0.5), Math.round(oy - rh * 0.5), rw, rh);
        sctx.fillRect(Math.round(ox + px * 0.55 - rw * 0.45), Math.round(oy + py * 0.55 - rh * 0.45), Math.max(2, Math.round(rw * 0.9)), rh);
        sctx.fillRect(Math.round(ox + px - rw * 0.38), Math.round(oy + py - rh * 0.38), Math.max(2, Math.round(rw * 0.76)), Math.max(2, Math.round(rh * 0.85)));
      }
    }

    // 5. High-Energy Luminous Combat Point-Light Ray Shadows (top 3 nearby flashes/lasers/trucks)
    // Obstacles & characters near a bright blast or laser cast radial pixel shadows away from the light source!
    const combatLights = this._collectHighEnergyCombatLights(state, camX, camY, w, h);
    for (let li = 0; li < combatLights.length; li++) {
      const cl = combatLights[li];
      const maxR = cl.radius;
      const maxR2 = maxR * maxR;
      for (let oi = 0; oi < obstacles.length; oi++) {
        const ob = obstacles[oi];
        if (!ob) continue;
        const rdx = ob.x - cl.x;
        const rdy = ob.y - cl.y;
        const d2 = rdx * rdx + rdy * rdy;
        if (d2 < 16 || d2 > maxR2) continue;
        const dist = Math.sqrt(d2);
        const ux = rdx / dist;
        const uy = rdy / dist;
        const falloff = 1 - dist / maxR;
        const projLen = (18 + falloff * 34) * cl.strength * inv;
        const hw = (ob.w || 40) * 0.5;
        const hh = (ob.h || 40) * 0.5;
        const x0 = Math.round((ob.x - hw - camX) * inv);
        const y0 = Math.round((ob.y - hh - camY) * inv);
        const x1 = Math.round((ob.x + hw - camX) * inv);
        const y1 = Math.round((ob.y + hh - camY) * inv);
        const px = Math.round(ux * projLen);
        const py = Math.round(uy * projLen);
        const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
        for (let c = 0; c < 4; c++) {
          const a = corners[c];
          const b = corners[(c + 1) & 3];
          sctx.beginPath();
          sctx.moveTo(a[0], a[1]);
          sctx.lineTo(b[0], b[1]);
          sctx.lineTo(b[0] + px, b[1] + py);
          sctx.lineTo(a[0] + px, a[1] + py);
          sctx.closePath();
          sctx.fill();
        }
      }
      let eCount = 0;
      for (let ei = 0; ei < maxEnemyShadows && eCount < 24; ei++) {
        const e = enemies[ei];
        if (!e || e.hp <= 0) continue;
        const rdx = e.x - cl.x;
        const rdy = e.y - cl.y;
        const d2 = rdx * rdx + rdy * rdy;
        if (d2 < 100 || d2 > maxR2) continue;
        eCount += 1;
        const dist = Math.sqrt(d2);
        const ux = rdx / dist;
        const uy = rdy / dist;
        const falloff = 1 - dist / maxR;
        const ox = (e.x - camX) * inv;
        const oy = (e.y + e.radius * 0.45 - camY) * inv;
        const proj = (12 + falloff * 22) * cl.strength * inv;
        const rw = Math.max(3, Math.round(e.radius * 1.15 * inv));
        const rh = Math.max(2, Math.round(e.radius * 0.65 * inv));
        sctx.fillRect(Math.round(ox + ux * proj * 0.5 - rw * 0.5), Math.round(oy + uy * proj * 0.5 - rh * 0.5), rw, rh);
        sctx.fillRect(Math.round(ox + ux * proj - rw * 0.4), Math.round(oy + uy * proj - rh * 0.4), Math.max(2, Math.round(rw * 0.8)), rh);
      }
    }

    // 6. Composite unified pixel shadow layer onto world space in ONE draw call!
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = sun.shadowAlpha;
    ctx.drawImage(this.shadowCanvas, 0, 0, sw, sh, camX, camY, w, h);
    ctx.globalAlpha = 1;
    ctx.restore();

    return sun;
  }

  /**
   * Selects up to 3 strongest nearby luminous combat light sources (lightning, blasts,
   * active Boss lasers, or EX Dayun trucks) to cast radial 2D ray shadows.
   */
  _collectHighEnergyCombatLights(state, camX, camY, w, h) {
    const out = [];
    const margin = 100;
    const pushIfVisible = (x, y, radius, strength) => {
      if (out.length >= 3) return;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (x < camX - margin || x > camX + w + margin || y < camY - margin || y > camY + h + margin) return;
      out.push({ x, y, radius, strength });
    };

    const { effects = [], trucks = [], bossLasers = [], bossBeams = [] } = state;

    for (let i = 0; i < bossLasers.length && out.length < 3; i++) {
      const l = bossLasers[i];
      if (l && l.boss && l.boss.hp > 0 && l.chargeTimer <= 0) {
        pushIfVisible(l.boss.x, l.boss.y, 260, 1.0);
      }
    }
    for (let i = 0; i < bossBeams.length && out.length < 3; i++) {
      const b = bossBeams[i];
      if (b && b.fuse <= 0) {
        pushIfVisible(b.x, b.y, 240, 0.95);
      }
    }
    for (let i = 0; i < trucks.length && out.length < 3; i++) {
      const tr = trucks[i];
      if (tr) pushIfVisible(tr.x + (tr.dir || 1) * 55, tr.y, 230, 0.9);
    }
    for (let i = effects.length - 1; i >= 0 && out.length < 3; i--) {
      const fx = effects[i];
      if (!fx) continue;
      if (fx.kind === 'volt_chain' && fx.points && fx.points.length >= 2) {
        const pt = fx.points[Math.floor(fx.points.length * 0.5)];
        pushIfVisible(pt.x, pt.y, 240, 0.95);
      } else if (
        fx.kind === 'lightning' ||
        fx.kind === 'gold_boom' ||
        fx.kind === 'bamboo' ||
        fx.kind === 'dog_wave' ||
        fx.kind === 'tldr_beam'
      ) {
        pushIfVisible(fx.x, fx.y, Math.max(190, (fx.radius || 80) * 2.1), 0.92);
      }
    }
    return out;
  }
}
