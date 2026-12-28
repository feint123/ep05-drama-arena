/**
 * PixelMaterialSystem — Real-Time 2D Pixel-Art PBR Material & Ray-Traced Shading Engine
 *
 * Grounded in 16-bit HD-2D deferred pixel lighting & real-time 2D GI research:
 * - Normal + Roughness + Metallic + Emissive material channels (Eastward / Laigter / Godot 2D PBR)
 * - Stepped 4-band quantized Lambert diffuse + Blinn-Phong/GGX pixel specular streaks
 * - Fresnel rim highlights & directional light-facing bevel catches on an integer pixel grid
 * - Radiance-inspired emissive neon spill, vehicle headlight cones, and wet-asphalt reflections
 *
 * Designed to pair directly with PixelLightingFogSystem in @vibegame/toy-engine.
 */

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export const PIXEL_MATERIALS = {
  car_clearcoat: {
    id: 'car_clearcoat',
    metallic: 0.48,
    roughness: 0.14,
    fresnel: 0.78,
    shininess: 44,
    emissive: 0.0,
    specBoost: 1.15,
    quantizeBands: 4,
  },
  chrome_metal: {
    id: 'chrome_metal',
    metallic: 0.94,
    roughness: 0.1,
    fresnel: 0.9,
    shininess: 64,
    emissive: 0.0,
    specBoost: 1.35,
    quantizeBands: 4,
  },
  glass_pane: {
    id: 'glass_pane',
    metallic: 0.22,
    roughness: 0.08,
    fresnel: 0.92,
    shininess: 72,
    emissive: 0.12,
    specBoost: 1.3,
    quantizeBands: 3,
  },
  moto_fairing: {
    id: 'moto_fairing',
    metallic: 0.42,
    roughness: 0.16,
    fresnel: 0.72,
    shininess: 40,
    emissive: 0.0,
    specBoost: 1.1,
    quantizeBands: 4,
  },
  brick_stucco: {
    id: 'brick_stucco',
    metallic: 0.02,
    roughness: 0.84,
    fresnel: 0.16,
    shininess: 8,
    emissive: 0.0,
    specBoost: 0.25,
    quantizeBands: 4,
  },
  wet_asphalt: {
    id: 'wet_asphalt',
    metallic: 0.12,
    roughness: 0.22,
    fresnel: 0.52,
    shininess: 28,
    emissive: 0.0,
    specBoost: 0.95,
    quantizeBands: 4,
  },
  neon_emissive: {
    id: 'neon_emissive',
    metallic: 0.1,
    roughness: 0.18,
    fresnel: 0.35,
    shininess: 18,
    emissive: 1.0,
    specBoost: 0.6,
    quantizeBands: 3,
  },
  fabric_awning: {
    id: 'fabric_awning',
    metallic: 0.0,
    roughness: 0.78,
    fresnel: 0.22,
    shininess: 8,
    emissive: 0.0,
    specBoost: 0.28,
    quantizeBands: 4,
  },
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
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

function quantize(val, bands = 4) {
  return Math.floor(clamp(val, 0, 0.999) * bands + 0.5) / bands;
}

/**
 * Computes quantized 2.5D PBR lighting (Lambert N·L + Blinn-Phong/GGX Specular + Fresnel Rim)
 * for a surface patch against the nearest/strongest active pixel lights.
 */
function evaluateSurfacePBR(surf, lights, sunDir) {
  const mat = PIXEL_MATERIALS[surf.material] || PIXEL_MATERIALS.brick_stucco;
  const nx = surf.nx ?? 0;
  const ny = surf.ny ?? 0.3;
  const nz = surf.nz ?? 0.95;

  // View vector for 3/4 top-down 2.5D camera: tilted slightly from south-above
  const vx = 0;
  const vy = 0.42;
  const vz = 0.907;

  let totalDiff = 0;
  let totalSpec = 0;
  let totalRim = 0;
  let bestSpecWeight = 0;
  let dominantColor = surf.tint || '#FEF08A';
  let dominantLx = 0;
  let dominantLy = -1;

  // 1. Directional Sun contribution
  if (sunDir) {
    const slx = -(sunDir.x || 0.35);
    const sly = -(sunDir.y || 0.45);
    const slz = 0.78;
    const slen = Math.hypot(slx, sly, slz) || 1;
    const lx = slx / slen;
    const ly = sly / slen;
    const lz = slz / slen;
    const ndl = Math.max(0, nx * lx + ny * ly + nz * lz);
    totalDiff += ndl * 0.28;

    const hx = lx + vx;
    const hy = ly + vy;
    const hz = lz + vz;
    const hlen = Math.hypot(hx, hy, hz) || 1;
    const ndh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hlen);
    const spec = Math.pow(ndh, mat.shininess * 0.55) * (1 - mat.roughness) * 0.32 * mat.specBoost;
    totalSpec += spec;
  }

  // 2. Dynamic Pixel Point Lights (streetlamps, neon signs, hero aura, combat slashes, projectiles)
  const cx = surf.x + surf.w * 0.5;
  const cy = surf.y + surf.h * 0.5;
  for (let i = 0; i < lights.length; i++) {
    const l = lights[i];
    const dx = l.x - cx;
    const dy = l.y - cy;
    const lr = (l.r || 180) * 1.25;
    const d2 = dx * dx + dy * dy;
    if (d2 >= lr * lr) continue;

    const d = Math.sqrt(d2) || 1;
    const atten = Math.pow(1 - d / lr, 1.45) * (l.intensity ?? 0.85);
    const lz = l.z ?? 64;
    const invLen = 1 / Math.hypot(dx, dy, lz);
    const lx = dx * invLen;
    const ly = dy * invLen;
    const nzl = lz * invLen;

    const ndl = Math.max(0, nx * lx + ny * ly + nz * nzl);
    const diff = ndl * atten;
    totalDiff += diff;

    // Half-vector Blinn-Phong / microfacet approximation
    const hx = lx + vx;
    const hy = ly + vy;
    const hz = nzl + vz;
    const hInv = 1 / (Math.hypot(hx, hy, hz) || 1);
    const ndh = Math.max(0, (nx * hx + ny * hy + nz * hz) * hInv);
    const spec = Math.pow(ndh, mat.shininess * 0.42) * (1 - mat.roughness * 0.85) * atten * mat.specBoost;
    totalSpec += spec;

    // Grazing-angle Fresnel rim highlight
    const rim = Math.pow(1 - Math.max(0, nx * vx + ny * vy + nz * vz), 2.0) * mat.fresnel * atten * 0.85;
    totalRim += rim;

    const w = spec + diff * 0.65;
    if (w > bestSpecWeight) {
      bestSpecWeight = w;
      dominantColor = l.color || '#FEF08A';
      dominantLx = lx;
      dominantLy = ly;
    }
  }

  return {
    mat,
    diff: quantize(clamp(totalDiff, 0, 1), mat.quantizeBands),
    spec: quantize(clamp(totalSpec, 0, 1), mat.quantizeBands),
    rim: quantize(clamp(totalRim, 0, 1), 3),
    color: dominantColor,
    lx: dominantLx,
    ly: dominantLy,
  };
}

export class PixelMaterialSystem {
  constructor(opts = {}) {
    this.pixelSize = opts.pixelSize || 2;
    this.staticSurfaces = [];
    this.dynamicSurfaces = [];
    this.wetPuddles = [];
    this.headlightCones = [];
    this.emissiveLights = [];
  }

  clearStatic() {
    this.staticSurfaces = [];
    this.wetPuddles = [];
    this.emissiveLights = [];
  }

  /** Registers a static architectural/ground material patch (building roofs, walls, windows, neon signs). */
  addStaticSurface(surface) {
    this.staticSurfaces.push(surface);
    if (surface.material === 'neon_emissive' && surface.emitRadius) {
      this.emissiveLights.push({
        x: surface.x + surface.w * 0.5,
        y: surface.y + surface.h * 0.5 + (surface.emitOffsetY || 18),
        r: surface.emitRadius,
        color: surface.emissiveColor || surface.tint || '#FDE047',
        intensity: surface.emitIntensity ?? 0.62,
      });
    }
  }

  /** Registers a glossy wet-asphalt reflection patch on roads/plazas. */
  addWetPuddle(puddle) {
    this.wetPuddles.push(puddle);
  }

  /** Returns emissive light sources generated by neon signs & shopfronts so GI can sample them. */
  getEmissiveLights() {
    return this.emissiveLights;
  }

  /**
   * Synchronizes per-frame dynamic material surfaces from active 2.5D props (cars, motorcycles,
   * vending machines, streetlamps, hydrants) so they receive real-time PBR shading & emit headlight cones.
   */
  syncDynamicProps(props = []) {
    this.dynamicSurfaces.length = 0;
    this.headlightCones.length = 0;

    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (!p.alive || p.broken) continue;
      const x = Math.round(p.x / 2) * 2;
      const y = Math.round(p.y / 2) * 2;

      if (p.kind === 'car') {
        const left = x - 72;
        const top = y - 62;
        const bodyCol = p.style?.body || '#DC2626';
        // 1. Sloped hood & side clearcoat metallic body
        this.dynamicSurfaces.push({
          kind: 'car_body',
          x: left + 8,
          y: top + 24,
          w: 128,
          h: 24,
          nx: 0.16,
          ny: 0.42,
          nz: 0.89,
          material: 'car_clearcoat',
          tint: bodyCol,
          sheenAngle: 1,
        });
        // 2. 2.5D Roof Top Plane (faces upward toward sky & streetlamps)
        this.dynamicSurfaces.push({
          kind: 'car_roof',
          x: left + 30,
          y: top + 2,
          w: 66,
          h: 12,
          nx: 0,
          ny: -0.32,
          nz: 0.94,
          material: 'car_clearcoat',
          tint: p.style?.roof || bodyCol,
          sheenAngle: 0,
        });
        // 3. Angled Windshield & Side Windows (high-gloss glass specular)
        this.dynamicSurfaces.push({
          kind: 'car_glass',
          x: left + 26,
          y: top + 10,
          w: 84,
          h: 14,
          nx: 0.25,
          ny: 0.28,
          nz: 0.92,
          material: 'glass_pane',
          tint: '#BAE6FD',
          sheenAngle: 1,
        });
        // 4. Chrome Bumpers & Alloy Rims
        this.dynamicSurfaces.push({
          kind: 'car_chrome',
          x: left + 4,
          y: top + 46,
          w: 136,
          h: 6,
          nx: 0.1,
          ny: 0.65,
          nz: 0.75,
          material: 'chrome_metal',
          tint: '#E2E8F0',
        });
        // 5. Real-time Headlight Volumetric Cone + Taillight Emissive Glow
        if (p.damageStage < 2) {
          this.headlightCones.push({
            x: left + 140,
            y: top + 34,
            dir: 1,
            length: 112,
            spread: 34,
            color: '#FEF08A',
            alpha: p.damageStage >= 1 ? 0.14 : 0.22,
          });
          this.dynamicSurfaces.push({
            kind: 'car_headlight',
            x: left + 134,
            y: top + 28,
            w: 10,
            h: 10,
            nx: 0.9,
            ny: 0.1,
            nz: 0.42,
            material: 'neon_emissive',
            emissiveColor: '#FEF08A',
            tint: '#FEF08A',
          });
          this.dynamicSurfaces.push({
            kind: 'car_taillight',
            x: left,
            y: top + 28,
            w: 8,
            h: 10,
            nx: -0.9,
            ny: 0.1,
            nz: 0.42,
            material: 'neon_emissive',
            emissiveColor: '#EF4444',
            tint: '#EF4444',
          });
        }
      } else if (p.kind === 'scooter') {
        const left = x - 32;
        const top = y - 38;
        this.dynamicSurfaces.push({
          kind: 'moto_fairing',
          x: left + 14,
          y: top + 8,
          w: 40,
          h: 18,
          nx: 0.24,
          ny: 0.25,
          nz: 0.93,
          material: 'moto_fairing',
          tint: p.color || '#FACC15',
          sheenAngle: 1,
        });
        this.dynamicSurfaces.push({
          kind: 'moto_chrome',
          x: left + 8,
          y: top + 24,
          w: 22,
          h: 6,
          nx: 0,
          ny: 0.55,
          nz: 0.83,
          material: 'chrome_metal',
          tint: '#E2E8F0',
        });
        this.headlightCones.push({
          x: left + 58,
          y: top + 16,
          dir: 1,
          length: 62,
          spread: 18,
          color: '#FEF08A',
          alpha: 0.18,
        });
      } else if (p.kind === 'vending') {
        this.dynamicSurfaces.push({
          kind: 'vending_glass',
          x: x - 14,
          y: y - 40,
          w: 24,
          h: 26,
          nx: 0,
          ny: 0.72,
          nz: 0.69,
          material: 'neon_emissive',
          emissiveColor: p.color || '#38BDF8',
          tint: p.color || '#38BDF8',
        });
      } else if (p.kind === 'streetlamp') {
        this.dynamicSurfaces.push({
          kind: 'lamp_bulb',
          x: x - 8,
          y: y - 82,
          w: 16,
          h: 8,
          nx: 0,
          ny: 0.5,
          nz: 0.86,
          material: 'neon_emissive',
          emissiveColor: '#FEF08A',
          tint: '#FEF08A',
        });
        this.dynamicSurfaces.push({
          kind: 'lamp_pole',
          x: x - 2,
          y: y - 76,
          w: 4,
          h: 64,
          nx: 0.4,
          ny: 0.4,
          nz: 0.82,
          material: 'chrome_metal',
          tint: '#CBD5E1',
        });
      } else if (p.kind === 'hydrant') {
        this.dynamicSurfaces.push({
          kind: 'hydrant_body',
          x: x - 6,
          y: y - 22,
          w: 12,
          h: 18,
          nx: 0.25,
          ny: 0.45,
          nz: 0.85,
          material: 'car_clearcoat',
          tint: '#EF4444',
        });
      }
    }
  }

  /**
   * GROUND-PASS WET ASPHALT & HEADLIGHT CONE PROJECTION!
   * Call on the ground layer (after road floor, before props/characters) so headlights & neon
   * reflections sit physically ON the asphalt road beneath cars and characters.
   */
  renderGroundReflections(ctx, camX, camY, viewW, viewH, lights = [], elapsed = 0) {
    const minX = camX - 120;
    const maxX = camX + viewW + 120;
    const minY = camY - 100;
    const maxY = camY + viewH + 100;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';

    // 1. Wet Asphalt Puddle Specular Reflections of Nearby Neon Signs, Streetlamps & Combat VFX
    for (let i = 0; i < this.wetPuddles.length; i++) {
      const pd = this.wetPuddles[i];
      if (pd.x + pd.w < minX || pd.x > maxX || pd.y + pd.h < minY || pd.y > maxY) continue;

      const pcx = pd.x + pd.w * 0.5;
      const pcy = pd.y + pd.h * 0.5;
      for (let lIdx = 0; lIdx < lights.length; lIdx++) {
        const l = lights[lIdx];
        const dx = l.x - pcx;
        const dy = l.y - pcy;
        const lr = (l.r || 190) * 1.45;
        const d2 = dx * dx + dy * dy;
        if (d2 >= lr * lr) continue;
        const atten = (1 - Math.sqrt(d2) / lr) * (l.intensity ?? 0.8);
        if (atten < 0.14) continue;

        // Horizontal 2px pixel-shimmer reflection bands inside puddle
        ctx.fillStyle = l.color || '#38BDF8';
        ctx.globalAlpha = clamp(atten * 0.28, 0, 0.34);
        const shiftX = Math.round(clamp(dx * 0.12, -pd.w * 0.25, pd.w * 0.25) / 2) * 2;
        const shimmer = Math.round(Math.sin(elapsed * 3.8 + i * 1.7 + lIdx) * 2) * 2;
        const rw = Math.max(8, Math.round((pd.w * 0.56 * atten) / 2) * 2);
        const rx = Math.round((pcx + shiftX - rw * 0.5) / 2) * 2;
        for (let row = 0; row < pd.h - 4; row += 4) {
          const wob = ((row / 4) & 1) === 0 ? shimmer : -shimmer;
          ctx.fillRect(rx + wob, pd.y + 2 + row, rw, 2);
        }
      }
    }

    // 1.5 Ground-Inlaid Emissive Strips (e.g., floor neon_strip) — rendered strictly BELOW characters!
    for (let i = 0; i < this.staticSurfaces.length; i++) {
      const s = this.staticSurfaces[i];
      if (s.layer !== 'ground') continue;
      if (s.x + s.w < minX || s.x > maxX || s.y + s.h < minY || s.y > maxY) continue;
      const sx = Math.round(s.x / 2) * 2;
      const sy = Math.round(s.y / 2) * 2;
      const sw = Math.max(2, Math.round(s.w / 2) * 2);
      const sh = Math.max(2, Math.round(s.h / 2) * 2);
      const pulse = 0.86 + 0.14 * Math.sin(elapsed * 3.6 + sx * 0.02);
      ctx.fillStyle = s.emissiveColor || s.tint || '#38BDF8';
      ctx.globalAlpha = 0.14 * pulse;
      ctx.fillRect(sx - 4, sy - 4, sw + 8, sh + 8);
      ctx.globalAlpha = 0.26 * pulse;
      ctx.fillRect(sx - 2, sy - 2, sw + 4, sh + 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.22 * pulse;
      ctx.fillRect(sx + 2, sy + 1, Math.max(2, sw - 4), Math.max(2, sh - 2));
    }

    // 2. Stepped 16-bit Pixel Volumetric Headlight Cones on Asphalt Road
    for (let i = 0; i < this.headlightCones.length; i++) {
      const c = this.headlightCones[i];
      if (c.x + c.length < minX || c.x - c.length > maxX || c.y + c.spread < minY || c.y - c.spread > maxY) continue;
      const steps = 6;
      for (let s = 0; s < steps; s++) {
        const u0 = s / steps;
        const u1 = (s + 1) / steps;
        const segX = Math.round((c.x + c.dir * c.length * u0) / 2) * 2;
        const segW = Math.max(4, Math.round((c.length / steps) / 2) * 2);
        const halfH = Math.max(4, Math.round((4 + c.spread * u1) / 2) * 2);
        const alpha = c.alpha * Math.pow(1 - u0, 1.35);
        ctx.fillStyle = c.color;
        ctx.globalAlpha = alpha;
        ctx.fillRect(segX, Math.round(c.y - halfH), segW, halfH * 2);
      }
    }

    ctx.restore();
  }

  /**
   * POST-LIGHTING REAL-TIME PIXEL PBR MATERIAL SHADING PASS!
   * Call AFTER `PixelLightingFogSystem.render(...)` in screen space (passing camX, camY).
   * Applies quantized pixel specular streaks, Fresnel bevel rim lights, and crisp emissive blooms
   * to all static 2.5D buildings & dynamic vehicles/props under live ray-traced lighting!
   */
  renderPostLightingMaterials(ctx, camX, camY, viewW, viewH, lights = [], sunState = null, elapsed = 0) {
    const minX = camX - 60;
    const maxX = camX + viewW + 60;
    const minY = camY - 60;
    const maxY = camY + viewH + 60;
    const sunDir = sunState ? { x: sunState.shadowDirX, y: sunState.shadowDirY } : { x: 0.35, y: 0.45 };

    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';

    const allSurfaces = [this.staticSurfaces, this.dynamicSurfaces];
    for (let listIdx = 0; listIdx < allSurfaces.length; listIdx++) {
      const list = allSurfaces[listIdx];
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s.layer === 'ground') continue;
        if (s.x + s.w < minX || s.x > maxX || s.y + s.h < minY || s.y > maxY) continue;

        const res = evaluateSurfacePBR(s, lights, sunDir);
        const mat = res.mat;
        const sx = Math.round(s.x / 2) * 2;
        const sy = Math.round(s.y / 2) * 2;
        const sw = Math.max(2, Math.round(s.w / 2) * 2);
        const sh = Math.max(2, Math.round(s.h / 2) * 2);

        // 1. Emissive Self-Lit Pixel Bloom (Neon signs, headlights, taillights, vending screens, bulbs)
        if (mat.emissive > 0.5) {
          const pulse = 0.88 + 0.12 * Math.sin(elapsed * 4.2 + sx * 0.03);
          ctx.fillStyle = s.emissiveColor || s.tint || '#FEF08A';
          ctx.globalAlpha = 0.24 * pulse;
          ctx.fillRect(sx - 4, sy - 4, sw + 8, sh + 8);
          ctx.globalAlpha = 0.46 * pulse;
          ctx.fillRect(sx - 2, sy - 2, sw + 4, sh + 4);
          ctx.fillStyle = '#FFFFFF';
          ctx.globalAlpha = 0.35 * pulse;
          ctx.fillRect(sx + 2, sy + 2, Math.max(2, sw - 4), 2);
          continue;
        }

        // 2. Glossy / Metallic Dynamic Pixel Specular Glint Band (slides with dominant light!)
        if (res.spec >= 0.18 && mat.roughness < 0.45) {
          const specCol = mat.metallic > 0.5
            ? blendHex(s.tint || '#E2E8F0', res.color, 0.55)
            : blendHex('#FFFFFF', res.color, 0.4);
          const slide = clamp(0.5 + res.lx * 0.38, 0.14, 0.84);
          const glintX = Math.round((sx + sw * slide) / 2) * 2;
          const glintW = Math.max(4, Math.round((sw * (0.14 + (1 - mat.roughness) * 0.12)) / 2) * 2);

          ctx.fillStyle = specCol;
          ctx.globalAlpha = clamp(res.spec * 0.52, 0, 0.58);

          if (s.sheenAngle) {
            // Crisp stepped diagonal 16-bit automotive/glass specular streak!
            const rows = Math.max(2, Math.floor(sh / 4));
            for (let r = 0; r < rows; r++) {
              const rx = clamp(glintX - r * 2, sx + 2, sx + sw - 6);
              const rw = Math.min(glintW, sx + sw - rx - 2);
              if (rw >= 2) ctx.fillRect(rx, sy + r * 4, rw, 2);
            }
          } else {
            // Horizontal specular ridge along roof / chrome trim
            ctx.fillRect(clamp(glintX - Math.round(glintW * 0.5), sx, sx + sw - glintW), sy + 2, glintW, 2);
          }

          // Hot pinpoint specular sparkle pixel on chrome / clearcoat
          if (res.spec >= 0.45) {
            ctx.fillStyle = '#FFFFFF';
            ctx.globalAlpha = clamp(res.spec * 0.65, 0, 0.72);
            ctx.fillRect(clamp(glintX, sx + 2, sx + sw - 4), sy + 2, 4, 2);
          }
        }

        // 3. Fresnel Light-Facing Bevel Rim Highlight (gives 2.5D roofs, walls & car edges crisp 3D volume)
        if (res.rim >= 0.22 || res.diff >= 0.35) {
          const rimAlpha = clamp((res.rim * 0.45 + res.diff * 0.22) * (0.5 + mat.fresnel * 0.5), 0, 0.44);
          if (rimAlpha > 0.06) {
            ctx.fillStyle = blendHex('#FEF08A', res.color, 0.6);
            ctx.globalAlpha = rimAlpha;
            // Top bevel catch
            ctx.fillRect(sx, sy, sw, 2);
            // Side bevel catch facing dominant light
            if (Math.abs(res.lx) > 0.15) {
              const edgeX = res.lx >= 0 ? sx + sw - 2 : sx;
              ctx.fillRect(edgeX, sy, 2, sh);
            }
          }
        }
      }
    }

    ctx.restore();
  }
}
