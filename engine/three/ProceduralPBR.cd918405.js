/**
 * ProceduralPBR.js — Zero-Dependency Band-Limited Procedural PBR Texture Generator
 * --------------------------------------------------------------------------------
 * Generates anti-flicker albedo, tangent-space normal, and roughness maps on offscreen
 * canvases (zero external image bloat) and wraps them into Three.js CanvasTextures
 * when a `THREE` namespace is passed in.
 *
 * Key engineering lesson baked in:
 *   - Avoids 1px Nyquist high-frequency stripes in heightfields so metallic surfaces
 *     never suffer specular moiré/shimmering under close overhead lights.
 */

export function heightFieldToNormalCanvas(heightData, w, h, strength = 1.6) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;

  const sample = (x, y) => {
    const xx = ((x % w) + w) % w;
    const yy = ((y % h) + h) % h;
    return heightData[yy * w + xx];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = tr + 2 * r + br - (tl + 2 * l + bl);
      const dy = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function wrapCanvasAsThreeTexture(
  THREE,
  canvas,
  { repeatX = 1, repeatY = 1, anisotropy = 4, isColor = false } = {}
) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

/**
 * Band-limited brushed metal PBR set (zero specular shimmering on angled camera pans).
 */
export function createBrushedSteelPBR(
  THREE,
  { baseHex = '#323a3d', repeatX = 1, repeatY = 1, anisotropy = 4, size = 256, bolts = true } = {}
) {
  const w = size;
  const h = size;
  const diff = document.createElement('canvas');
  diff.width = w;
  diff.height = h;
  const ctx = diff.getContext('2d');

  const rough = document.createElement('canvas');
  rough.width = w;
  rough.height = h;
  const rctx = rough.getContext('2d');

  const height = new Float32Array(w * h);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y++) {
    const wave =
      Math.sin((y / h) * Math.PI * 10) * 0.014 +
      Math.sin((y / h) * Math.PI * 24 + 1.1) * 0.009;
    ctx.fillStyle = wave > 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(0, y, w, 1);
    for (let x = 0; x < w; x++) {
      const micro = Math.sin((x / w) * Math.PI * 6 + (y / h) * Math.PI * 8) * 0.008;
      height[y * w + x] = 0.5 + wave + micro;
    }
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.36)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  rctx.strokeStyle = '#dcdcdc';
  rctx.lineWidth = 4;
  rctx.strokeRect(4, 4, w - 8, h - 8);

  if (bolts) {
    const pts = [
      [18, 18],
      [w - 18, 18],
      [18, h - 18],
      [w - 18, h - 18],
    ];
    for (const [bx, by] of pts) {
      ctx.fillStyle = 'rgba(180,195,195,0.24)';
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();
      for (let dy = -7; dy <= 7; dy++) {
        for (let dx = -7; dx <= 7; dx++) {
          const dist = Math.hypot(dx, dy);
          if (dist <= 7) height[(by + dy) * w + (bx + dx)] += (1 - dist / 7) * 0.22;
        }
      }
    }
  }

  const normCanvas = heightFieldToNormalCanvas(height, w, h, 1.15);
  if (!THREE) return { albedoCanvas: diff, normalCanvas: normCanvas, roughnessCanvas: rough };

  return {
    map: wrapCanvasAsThreeTexture(THREE, diff, { repeatX, repeatY, anisotropy, isColor: true }),
    roughnessMap: wrapCanvasAsThreeTexture(THREE, rough, { repeatX, repeatY, anisotropy }),
    normalMap: wrapCanvasAsThreeTexture(THREE, normCanvas, { repeatX, repeatY, anisotropy }),
  };
}

/**
 * Low-frequency powder-coated matte painted steel PBR set (ideal for doors, cabinets & frames).
 */
export function createPaintedSteelPBR(
  THREE,
  { baseHex = '#283233', repeatX = 1, repeatY = 1, anisotropy = 4, size = 256 } = {}
) {
  const w = size;
  const h = size;
  const diff = document.createElement('canvas');
  diff.width = w;
  diff.height = h;
  const ctx = diff.getContext('2d');

  const rough = document.createElement('canvas');
  rough.width = w;
  rough.height = h;
  const rctx = rough.getContext('2d');

  const height = new Float32Array(w * h);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const fx = (x / w) * Math.PI * 2;
      const fy = (y / h) * Math.PI * 2;
      const mottle =
        Math.sin(fx * 3 + Math.cos(fy * 2)) * 0.028 +
        Math.cos(fy * 4 - Math.sin(fx * 3)) * 0.022 +
        Math.sin(fx * 7 + fy * 7) * 0.012;
      height[y * w + x] = 0.5 + mottle;
    }
  }

  for (let i = 0; i < 24; i++) {
    const px = ((i * 73) % w);
    const py = ((i * 131) % h);
    const rad = 20 + (i % 5) * 7;
    const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
    const dark = i % 2 === 0;
    g.addColorStop(0, dark ? 'rgba(8, 12, 12, 0.16)' : 'rgba(130, 150, 146, 0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);

    const rg = rctx.createRadialGradient(px, py, 2, px, py, rad);
    rg.addColorStop(0, dark ? 'rgba(230,230,230,0.45)' : 'rgba(165,165,165,0.35)');
    rg.addColorStop(1, 'rgba(200,200,200,0)');
    rctx.fillStyle = rg;
    rctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  const normCanvas = heightFieldToNormalCanvas(height, w, h, 0.85);
  if (!THREE) return { albedoCanvas: diff, normalCanvas: normCanvas, roughnessCanvas: rough };

  return {
    map: wrapCanvasAsThreeTexture(THREE, diff, { repeatX, repeatY, anisotropy, isColor: true }),
    roughnessMap: wrapCanvasAsThreeTexture(THREE, rough, { repeatX, repeatY, anisotropy }),
    normalMap: wrapCanvasAsThreeTexture(THREE, normCanvas, { repeatX, repeatY, anisotropy }),
  };
}
