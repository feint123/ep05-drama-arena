/**
 * ShanghaiSurfaceMaterials3D — 9 Distinct PBR Ground/Road/Court Material Suites + Procedural Graffiti Decals
 *
 * Solves Problem 1 (NO single shared ground material!) and Problem 6 (street graffiti / alley murals).
 * Every material suite synthesizes crisp Canvas albedo + 3×3 Sobel linear normalMap + physical roughnessMap.
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { generatePbrNormalAndRoughnessFromTexture } from './ShanghaiPbrMaps3D.2b7ad762.js';

const _matCache = new Map();
const _graffitiCache = new Map();

function hash2(x, y, s = 17) {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453123;
  return v - Math.floor(v);
}

function makeCanvasTex(size, drawFn, { repeatX = 1, repeatY = 1, clamp = false, aniso = 4, srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = aniso;
  if (srgb && 'colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildPbrMat(cacheKey, canvasSize, drawFn, {
  repeatX = 1,
  repeatY = 1,
  clamp = false,
  normalStrength = 1.8,
  normalScale = 0.72,
  roughBase = 0.76,
  roughContrast = 0.16,
  invertRough = false,
  metalness = 0.04,
  envMapIntensity = 0.65,
  aniso = 4,
} = {}) {
  if (_matCache.has(cacheKey)) return _matCache.get(cacheKey);
  const map = makeCanvasTex(canvasSize, drawFn, { repeatX, repeatY, clamp, aniso });
  const pbr = generatePbrNormalAndRoughnessFromTexture(map, {
    normalStrength,
    roughBase,
    roughContrast,
    invertRough,
  });
  if (pbr && pbr.normalMap) {
    pbr.normalMap.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    pbr.normalMap.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  }
  if (pbr && pbr.roughnessMap) {
    pbr.roughnessMap.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    pbr.roughnessMap.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  }
  const mat = new THREE.MeshStandardMaterial({
    map,
    normalMap: pbr ? pbr.normalMap : null,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: pbr ? pbr.roughnessMap : null,
    roughness: pbr ? 1.0 : roughnessFallback(roughBase),
    metalness,
    envMapIntensity,
  });
  mat.userData.sharedPixelMat = true;
  _matCache.set(cacheKey, mat);
  return mat;
}

function roughnessFallback(v) { return v; }

export function getShanghaiSurfaceMaterial(kind) {
  // Single shared tiling material per kind (repeat 1x1; world-space geometry UVs drive exact meter scale!)
  const key = `${kind}_ws`;

  switch (kind) {
    case 'asphalt_road':
      return buildPbrMat(key, 256, (ctx, s) => {
        ctx.fillStyle = '#2B323D';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 6500; i++) {
          const x = Math.floor(hash2(i, 1, 3) * s);
          const y = Math.floor(hash2(i, 2, 7) * s);
          const v = hash2(i, 3, 11);
          const c = v > 0.72 ? 68 : v < 0.25 ? 28 : 46;
          ctx.fillStyle = `rgb(${c},${c + 4},${c + 10})`;
          ctx.fillRect(x, y, v > 0.85 ? 2 : 1, 1);
        }
        ctx.fillStyle = 'rgba(18, 22, 28, 0.16)';
        ctx.fillRect(0, s * 0.22, s, s * 0.12);
        ctx.fillRect(0, s * 0.66, s, s * 0.12);
      }, { normalStrength: 0.72, normalScale: 0.30, roughBase: 0.84, roughContrast: 0.12, metalness: 0.06, envMapIntensity: 0.45 });

    case 'sidewalk_granite':
      return buildPbrMat(key, 256, (ctx, s) => {
        // 4×4 pavers per 2.0m repeat => crisp 0.50m × 0.50m human-scale granite slabs!
        ctx.fillStyle = '#656A72';
        ctx.fillRect(0, 0, s, s);
        const rows = 4;
        const cols = 4;
        const rh = s / rows;
        const cw = s / cols;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (cw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * cw + off;
            const y = r * rh;
            const h = hash2(c + r * 7, r * 13, 21);
            const R = 134 + Math.round(h * 16);
            const G = 132 + Math.round(h * 15);
            const B = 128 + Math.round(h * 14);
            ctx.fillStyle = `rgb(${R},${G},${B})`;
            ctx.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.fillRect(x + 1.5, y + 1.5, cw - 3, 1.5);
          }
        }
      }, { normalStrength: 1.5, normalScale: 0.56, roughBase: 0.68, roughContrast: 0.16, metalness: 0.06, envMapIntensity: 0.72 });

    case 'bund_granite':
      return buildPbrMat(key, 256, (ctx, s) => {
        // 4×6 granite blocks per 2.4m repeat => 0.60m × 0.40m promenade slabs
        ctx.fillStyle = '#67625A';
        ctx.fillRect(0, 0, s, s);
        const rows = 6;
        const cols = 4;
        const rh = s / rows;
        const cw = s / cols;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (cw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * cw + off;
            const y = r * rh;
            const h = hash2(c + 5, r + 11, 31);
            ctx.fillStyle = `rgb(${150 + Math.round(h * 16)},${143 + Math.round(h * 15)},${130 + Math.round(h * 14)})`;
            ctx.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
          }
        }
      }, { normalStrength: 1.65, normalScale: 0.62, roughBase: 0.62, roughContrast: 0.18, metalness: 0.08, envMapIntensity: 0.85 });

    case 'blind_path_yellow':
      return buildPbrMat(key, 128, (ctx, s) => {
        ctx.fillStyle = '#D99E1F';
        ctx.fillRect(0, 0, s, s);
        for (let y = 8; y < s; y += 20) {
          ctx.fillStyle = '#F2C142';
          ctx.fillRect(0, y, s, 8);
          ctx.fillStyle = '#A67514';
          ctx.fillRect(0, y + 8, s, 2.5);
        }
        ctx.strokeStyle = '#A67514';
        ctx.lineWidth = 3;
        ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
      }, { normalStrength: 2.1, normalScale: 0.72, roughBase: 0.62, roughContrast: 0.20, metalness: 0.04, envMapIntensity: 0.65 });

    case 'nanjing_promenade':
      return buildPbrMat(key, 256, (ctx, s) => {
        // 6×6 warm sandstone pavers per 2.4m repeat => 0.40m × 0.40m tiles!
        ctx.fillStyle = '#756658';
        ctx.fillRect(0, 0, s, s);
        const cells = 6;
        const step = s / cells;
        for (let r = 0; r < cells; r++) {
          for (let c = 0; c < cells; c++) {
            const x = c * step;
            const y = r * step;
            const odd = (r + c) % 2 === 0;
            const h = hash2(c * 5, r * 11, 47);
            ctx.fillStyle = odd
              ? `rgb(${154 + Math.round(h * 14)},${136 + Math.round(h * 12)},${116 + Math.round(h * 11)})`
              : `rgb(${132 + Math.round(h * 12)},${116 + Math.round(h * 11)},${100 + Math.round(h * 10)})`;
            ctx.fillRect(x + 1.5, y + 1.5, step - 3, step - 3);
          }
        }
        ctx.strokeStyle = 'rgba(245, 224, 185, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s * 0.5, 0); ctx.lineTo(s, s * 0.5); ctx.lineTo(s * 0.5, s);
        ctx.closePath();
        ctx.stroke();
      }, { normalStrength: 1.45, normalScale: 0.54, roughBase: 0.52, roughContrast: 0.20, metalness: 0.08, envMapIntensity: 0.90 });

    case 'shikumen_bluestone':
      return buildPbrMat(key, 256, (ctx, s) => {
        // 4×8 authentic Shanghai bluestone pavers per 1.8m repeat => 0.45m × 0.225m!
        ctx.fillStyle = '#464B54';
        ctx.fillRect(0, 0, s, s);
        const rows = 8;
        const cols = 4;
        const rh = s / rows;
        const cw = s / cols;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (cw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const h = hash2(c * 13 + 3, r * 17 + 7, 61);
            const warmAccent = h > 0.88; // subtle 12% heritage brick accents!
            ctx.fillStyle = warmAccent
              ? `rgb(${112 + Math.round((h - 0.88) * 100)},${84 + Math.round((h - 0.88) * 70)},${76 + Math.round((h - 0.88) * 60)})`
              : `rgb(${88 + Math.round(h * 16)},${94 + Math.round(h * 16)},${104 + Math.round(h * 16)})`;
            ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, 1.5);
          }
        }
      }, { normalStrength: 1.75, normalScale: 0.62, roughBase: 0.74, roughContrast: 0.18, metalness: 0.04, envMapIntensity: 0.62 });

    case 'yuyuan_pebble_flagstone':
      return buildPbrMat(key, 256, (ctx, s) => {
        // 4×4 Jiangnan courtyard flagstones per 2.4m repeat => 0.60m × 0.60m slabs!
        ctx.fillStyle = '#6A7176';
        ctx.fillRect(0, 0, s, s);
        const cells = 4;
        const step = s / cells;
        for (let r = 0; r < cells; r++) {
          for (let c = 0; c < cells; c++) {
            const x = c * step;
            const y = r * step;
            const h = hash2(c * 9, r * 15, 79);
            ctx.fillStyle = `rgb(${144 + Math.round(h * 14)},${146 + Math.round(h * 13)},${138 + Math.round(h * 12)})`;
            ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
            ctx.strokeStyle = '#585F66';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x + 2, y + 2, step - 4, step - 4);
          }
        }
      }, { normalStrength: 1.65, normalScale: 0.58, roughBase: 0.72, roughContrast: 0.16, metalness: 0.04, envMapIntensity: 0.68 });

    case 'park_lawn_turf':
      return buildPbrMat(key, 256, (ctx, s) => {
        ctx.fillStyle = '#245F41';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 4500; i++) {
          const x = Math.floor(hash2(i, 4, 19) * s);
          const y = Math.floor(hash2(i, 9, 23) * s);
          const v = hash2(i, 12, 29);
          ctx.fillStyle = v > 0.7 ? '#3B8A55' : v < 0.3 ? '#1A4832' : '#2A6F49';
          ctx.fillRect(x, y, 2, 3);
        }
      }, { normalStrength: 0.85, normalScale: 0.38, roughBase: 0.94, roughContrast: 0.06, metalness: 0.0, envMapIntensity: 0.25 });

    case 'flat_roof_membrane':
      return buildPbrMat(key, 256, (ctx, s) => {
        // Architectural slate-grey concrete/gravel flat roof with crisp expansion seams
        ctx.fillStyle = '#4B5563';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 5200; i++) {
          const x = Math.floor(hash2(i, 2, 41) * s);
          const y = Math.floor(hash2(i, 5, 43) * s);
          const v = hash2(i, 7, 53);
          const shade = v > 0.74 ? 92 : v < 0.24 ? 54 : 74;
          ctx.fillStyle = `rgb(${shade},${shade + 6},${shade + 14})`;
          ctx.fillRect(x, y, v > 0.82 ? 2 : 1, v > 0.82 ? 2 : 1);
        }
        // Subtle expansion grid joints (2x2 panels per 2.4m repeat => 1.2m waterproof concrete panels)
        ctx.fillStyle = 'rgba(24, 30, 38, 0.45)';
        ctx.fillRect(0, 0, s, 3);
        ctx.fillRect(0, s * 0.5, s, 2);
        ctx.fillRect(0, 0, 3, s);
        ctx.fillRect(s * 0.5, 0, 2, s);
        ctx.fillStyle = 'rgba(203, 213, 225, 0.08)';
        ctx.fillRect(3, 3, s * 0.5 - 4, 2);
        ctx.fillRect(s * 0.5 + 2, s * 0.5 + 2, s * 0.5 - 4, 2);
        // Light weathering patches
        for (let k = 0; k < 6; k++) {
          const wx = hash2(k, 3, 67) * s;
          const wy = hash2(k, 8, 71) * s;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
          ctx.beginPath();
          ctx.ellipse(wx, wy, 18 + k * 3, 12 + k * 2, hash2(k, 1, 73) * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }, { normalStrength: 1.1, normalScale: 0.45, roughBase: 0.84, roughContrast: 0.14, metalness: 0.06, envMapIntensity: 0.48 });

    case 'pitched_clay_roof':
      return buildPbrMat(key, 256, (ctx, s) => {
        // Overlapping dark-charcoal Chinese clay roof tiles (`青瓦`): 8 rows x 10 fluted columns per 1.6m repeat
        ctx.fillStyle = '#1E2733';
        ctx.fillRect(0, 0, s, s);
        const rows = 8;
        const cols = 10;
        const rh = s / rows;
        const cw = s / cols;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (cw * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * cw + off;
            const y = r * rh;
            const h = hash2(c * 7 + 3, r * 11 + 5, 89);
            const baseR = 46 + Math.round(h * 14);
            const baseG = 58 + Math.round(h * 14);
            const baseB = 76 + Math.round(h * 18);
            // Fluted barrel gradient left-to-right
            const g = ctx.createLinearGradient(x, y, x + cw, y);
            g.addColorStop(0.0, `rgb(${Math.max(18, baseR - 18)},${Math.max(24, baseG - 18)},${Math.max(32, baseB - 20)})`);
            g.addColorStop(0.45, `rgb(${baseR + 18},${baseG + 20},${baseB + 22})`);
            g.addColorStop(0.75, `rgb(${baseR},${baseG},${baseB})`);
            g.addColorStop(1.0, `rgb(${Math.max(16, baseR - 20)},${Math.max(22, baseG - 20)},${Math.max(30, baseB - 22)})`);
            ctx.fillStyle = g;
            ctx.fillRect(x + 0.5, y + 1, cw - 1, rh - 2);
            // Crisp lip shadow & warm edge highlight per tile course
            ctx.fillStyle = 'rgba(8, 12, 18, 0.55)';
            ctx.fillRect(x, y + rh - 3, cw, 3);
            ctx.fillStyle = 'rgba(186, 206, 232, 0.16)';
            ctx.fillRect(x + 1, y + rh - 5, cw - 2, 1.5);
          }
        }
      }, { normalStrength: 2.2, normalScale: 0.78, roughBase: 0.56, roughContrast: 0.22, invertRough: true, metalness: 0.14, envMapIntensity: 0.85 });

    case 'beach_dry_sand':
      return buildPbrMat(key, 256, (ctx, s) => {
        ctx.fillStyle = '#DFC48C';
        ctx.fillRect(0, 0, s, s);
        // Subtle wind-blown coastal sand ripples
        for (let y = 0; y < s; y++) {
          const wave = Math.sin((y / s) * Math.PI * 8) * 0.5 + 0.5;
          ctx.fillStyle = wave > 0.5
            ? `rgba(255, 244, 210, ${(wave - 0.5) * 0.18})`
            : `rgba(160, 126, 72, ${(0.5 - wave) * 0.16})`;
          ctx.fillRect(0, y, s, 1);
        }
        // Fine warm mineral sand grains & tiny shell flecks
        for (let i = 0; i < 6000; i++) {
          const x = Math.floor(hash2(i, 3, 101) * s);
          const y = Math.floor(hash2(i, 7, 103) * s);
          const v = hash2(i, 11, 107);
          if (v > 0.992) {
            ctx.fillStyle = '#F7EFE0'; // tiny shell fleck
            ctx.fillRect(x, y, 2, 2);
          } else if (v > 0.72) {
            ctx.fillStyle = '#EDD7A4';
            ctx.fillRect(x, y, 1, 1);
          } else if (v < 0.24) {
            ctx.fillStyle = '#BEA066';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }, { normalStrength: 0.95, normalScale: 0.36, roughBase: 0.90, roughContrast: 0.08, metalness: 0.0, envMapIntensity: 0.32 });

    case 'beach_wet_sand':
      return buildPbrMat(key, 256, (ctx, s) => {
        ctx.fillStyle = '#9E8255';
        ctx.fillRect(0, 0, s, s);
        for (let y = 0; y < s; y++) {
          const wave = Math.sin((y / s) * Math.PI * 10 + 1.2) * 0.5 + 0.5;
          ctx.fillStyle = wave > 0.5
            ? `rgba(218, 194, 146, ${(wave - 0.5) * 0.14})`
            : `rgba(82, 62, 38, ${(0.5 - wave) * 0.16})`;
          ctx.fillRect(0, y, s, 1);
        }
        for (let i = 0; i < 4200; i++) {
          const x = Math.floor(hash2(i, 2, 131) * s);
          const y = Math.floor(hash2(i, 6, 137) * s);
          const v = hash2(i, 9, 139);
          ctx.fillStyle = v > 0.76 ? '#B69A6B' : v < 0.22 ? '#7C623E' : '#967A4E';
          ctx.fillRect(x, y, 1, 1);
        }
      }, { normalStrength: 0.75, normalScale: 0.30, roughBase: 0.34, roughContrast: 0.12, metalness: 0.08, envMapIntensity: 1.05 });

    case 'tennis_court_acrylic_v':
    case 'tennis_court_acrylic_h': {
      const horiz = kind.endsWith('_h');
      const wKey = `tennis_${horiz ? 'h' : 'v'}`;
      return buildPbrMat(wKey, 512, (ctx, s) => {
        ctx.save();
        if (horiz) {
          ctx.translate(s * 0.5, s * 0.5);
          ctx.rotate(Math.PI * 0.5);
          ctx.translate(-s * 0.5, -s * 0.5);
        }
        ctx.fillStyle = '#236B4B';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 2400; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
          ctx.fillRect(hash2(i, 1, 5) * s, hash2(i, 2, 9) * s, 2, 2);
        }
        const mx = s * 0.14;
        const my = s * 0.10;
        const cw = s - mx * 2;
        const ch = s - my * 2;
        ctx.fillStyle = '#1D5E96';
        ctx.fillRect(mx, my, cw, ch);
        ctx.strokeStyle = '#F4F7FA';
        ctx.lineWidth = 6;
        ctx.strokeRect(mx, my, cw, ch);
        const alley = cw * 0.125;
        ctx.beginPath();
        ctx.moveTo(mx + alley, my); ctx.lineTo(mx + alley, my + ch);
        ctx.moveTo(mx + cw - alley, my); ctx.lineTo(mx + cw - alley, my + ch);
        ctx.moveTo(mx - 12, s * 0.5); ctx.lineTo(mx + cw + 12, s * 0.5);
        const svcOff = ch * 0.27;
        ctx.moveTo(mx + alley, s * 0.5 - svcOff); ctx.lineTo(mx + cw - alley, s * 0.5 - svcOff);
        ctx.moveTo(mx + alley, s * 0.5 + svcOff); ctx.lineTo(mx + cw - alley, s * 0.5 + svcOff);
        ctx.moveTo(s * 0.5, s * 0.5 - svcOff); ctx.lineTo(s * 0.5, s * 0.5 + svcOff);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(s * 0.5, my); ctx.lineTo(s * 0.5, my + 16);
        ctx.moveTo(s * 0.5, my + ch); ctx.lineTo(s * 0.5, my + ch - 16);
        ctx.stroke();
        ctx.restore();
      }, { clamp: true, normalStrength: 0.45, normalScale: 0.22, roughBase: 0.82, roughContrast: 0.08, metalness: 0.02, envMapIntensity: 0.36 });
    }

    case 'basketball_court_acrylic_v':
    case 'basketball_court_acrylic_h': {
      const horiz = kind.endsWith('_h');
      const wKey = `bball_${horiz ? 'h' : 'v'}`;
      return buildPbrMat(wKey, 512, (ctx, s) => {
        ctx.save();
        if (horiz) {
          ctx.translate(s * 0.5, s * 0.5);
          ctx.rotate(Math.PI * 0.5);
          ctx.translate(-s * 0.5, -s * 0.5);
        }
        ctx.fillStyle = '#9D4336';
        ctx.fillRect(0, 0, s, s);
        const mx = s * 0.09;
        const my = s * 0.07;
        const cw = s - mx * 2;
        const ch = s - my * 2;
        ctx.fillStyle = '#206E78';
        ctx.fillRect(mx, my, cw, ch);
        const keyW = cw * 0.34;
        const keyH = ch * 0.20;
        ctx.fillStyle = '#B84A39';
        ctx.fillRect(s * 0.5 - keyW * 0.5, my, keyW, keyH);
        ctx.fillRect(s * 0.5 - keyW * 0.5, my + ch - keyH, keyW, keyH);
        ctx.strokeStyle = '#F5F7FA';
        ctx.lineWidth = 6;
        ctx.strokeRect(mx, my, cw, ch);
        ctx.strokeRect(s * 0.5 - keyW * 0.5, my, keyW, keyH);
        ctx.strokeRect(s * 0.5 - keyW * 0.5, my + ch - keyH, keyW, keyH);
        ctx.beginPath();
        ctx.moveTo(mx, s * 0.5); ctx.lineTo(mx + cw, s * 0.5);
        ctx.stroke();
        ctx.fillStyle = '#B84A39';
        ctx.beginPath(); ctx.arc(s * 0.5, s * 0.5, cw * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.stroke();
        ctx.beginPath(); ctx.arc(s * 0.5, my + keyH, keyW * 0.34, 0, Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.arc(s * 0.5, my + ch - keyH, keyW * 0.34, Math.PI, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(s * 0.5, my + 24, cw * 0.42, 0.18, Math.PI - 0.18); ctx.stroke();
        ctx.beginPath(); ctx.arc(s * 0.5, my + ch - 24, cw * 0.42, Math.PI + 0.18, Math.PI * 2 - 0.18); ctx.stroke();
        ctx.restore();
      }, { clamp: true, normalStrength: 0.45, normalScale: 0.22, roughBase: 0.82, roughContrast: 0.08, metalness: 0.02, envMapIntensity: 0.36 });
    }

    default:
      return getShanghaiSurfaceMaterial('sidewalk_granite');
  }
}

/**
 * Generates vibrant street-art graffiti & retro Shanghai poster murals (`涂鸦`)
 * mounted flush on selected alley walls and commercial side piers.
 */
export function createWallGraffitiTexture(seed = 1, style = 'street') {
  const variant = ((seed | 0) >>> 0) % 6;
  const key = `${style}_${variant}`;
  if (_graffitiCache.has(key)) return _graffitiCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  if (variant === 0 || variant === 3) {
    // Colorful spray-paint street tag mural
    const pal = variant === 0 ? ['#FF4A6E', '#FACC15', '#22D3EE'] : ['#A855F7', '#34D399', '#FB923C'];
    ctx.globalAlpha = 0.88;
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = pal[k % pal.length];
      ctx.beginPath();
      ctx.ellipse(46 + k * 42, 62 + Math.sin(k * 1.4) * 18, 28, 34, (k % 2 === 0 ? -0.25 : 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 6;
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const word = variant === 0 ? 'YH·888' : 'POP!';
    ctx.strokeText(word, 128, 66);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(word, 128, 66);
  } else if (variant === 1 || variant === 4) {
    // Retro Yunhai vintage poster collage (`复古云海海报`)
    ctx.fillStyle = variant === 1 ? 'rgba(244, 224, 185, 0.92)' : 'rgba(220, 238, 240, 0.92)';
    ctx.fillRect(14, 10, 96, 108);
    ctx.strokeStyle = variant === 1 ? '#991B1B' : '#0F766E';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 14, 88, 100);
    ctx.fillStyle = variant === 1 ? '#991B1B' : '#0F766E';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(variant === 1 ? '不夜云海' : '黄金湾', 62, 50);
    ctx.fillStyle = '#D97706';
    ctx.beginPath(); ctx.arc(62, 82, 16, 0, Math.PI * 2); ctx.fill();

    // Second tilted sticker poster
    ctx.save();
    ctx.translate(182, 66);
    ctx.rotate(0.08);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
    ctx.fillRect(-44, -44, 88, 88);
    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(variant === 1 ? '音乐季' : '咖啡节', 0, 6);
    ctx.restore();
  } else {
    // Minimal geometric street-art wave & cat silhouette
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.beginPath();
    ctx.moveTo(16, 98); ctx.quadraticCurveTo(88, 20, 148, 72); ctx.quadraticCurveTo(204, 114, 242, 42);
    ctx.lineTo(242, 112); ctx.lineTo(16, 112); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = variant === 2 ? '#F472B6' : '#FACC15';
    ctx.beginPath(); ctx.arc(192, 44, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath(); ctx.arc(76, 86, 16, 0, Math.PI * 2); ctx.fill();
    // Tiny cat ears
    ctx.beginPath(); ctx.moveTo(62, 76); ctx.lineTo(66, 58); ctx.lineTo(74, 72); ctx.fill();
    ctx.beginPath(); ctx.moveTo(78, 72); ctx.lineTo(86, 58); ctx.lineTo(90, 76); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _graffitiCache.set(key, tex);
  return tex;
}

/**
 * Distinct interior floor material matched to each building's semantic archetype.
 */
export function getShanghaiInteriorFloorMat(interiorType = 'convenience') {
  const key = `int_floor_${interiorType}_ws`;
  if (interiorType === 'convenience') {
    return buildPbrMat(key, 128, (ctx, s) => {
      for (let y = 0; y < s; y += 32) {
        for (let x = 0; x < s; x += 32) {
          ctx.fillStyle = (((x / 32) + (y / 32)) % 2 === 0) ? '#E8ECEF' : '#CBD5E1';
          ctx.fillRect(x, y, 32, 32);
        }
      }
    }, { repeatX: 1, repeatY: 1, normalStrength: 0.65, normalScale: 0.24, roughBase: 0.42, roughContrast: 0.12 });
  }
  if (interiorType === 'bbq_restaurant' || interiorType === 'cafe_florist' || interiorType === 'shikumen_home' || interiorType === 'bookstore_shop') {
    return buildPbrMat(key, 128, (ctx, s) => {
      const base = interiorType === 'shikumen_home' ? '#7B5A42' : '#9B7048';
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 16) {
        const shade = (hash2(y, 1, 13) - 0.5) * 18;
        ctx.fillStyle = `rgba(${shade > 0 ? 255 : 0},${shade > 0 ? 240 : 0},${shade > 0 ? 210 : 0},${Math.abs(shade) / 140})`;
        ctx.fillRect(0, y, s, 14);
        ctx.fillStyle = 'rgba(30,18,10,0.28)';
        ctx.fillRect(0, y + 14, s, 2);
      }
    }, { repeatX: 1, repeatY: 1, normalStrength: 0.95, normalScale: 0.34, roughBase: 0.58, roughContrast: 0.14 });
  }
  if (interiorType === 'arcade_vinyl_studio') {
    return buildPbrMat(key, 128, (ctx, s) => {
      for (let y = 0; y < s; y += 32) {
        for (let x = 0; x < s; x += 32) {
          ctx.fillStyle = (((x / 32) + (y / 32)) % 2 === 0) ? '#2C2845' : '#3C365E';
          ctx.fillRect(x, y, 32, 32);
        }
      }
    }, { repeatX: 1, repeatY: 1, normalStrength: 0.55, normalScale: 0.22, roughBase: 0.48, roughContrast: 0.14 });
  }
  return buildPbrMat(key, 128, (ctx, s) => {
    ctx.fillStyle = '#D5D8DE';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(90,98,110,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 64, 64); ctx.strokeRect(64, 64, 64, 64);
    ctx.strokeRect(64, 0, 64, 64); ctx.strokeRect(0, 64, 64, 64);
  }, { repeatX: 1, repeatY: 1, normalStrength: 0.55, normalScale: 0.22, roughBase: 0.36, roughContrast: 0.12, metalness: 0.08 });
}


export function markShanghaiSurfaceMaterialsNeedsUpdate() {
  for (const mat of _matCache.values()) {
    if (!mat) continue;
    if (mat.map) mat.map.needsUpdate = true;
    if (mat.normalMap) mat.normalMap.needsUpdate = true;
    if (mat.roughnessMap) mat.roughnessMap.needsUpdate = true;
    mat.needsUpdate = true;
  }
  for (const tex of _graffitiCache.values()) {
    if (tex) tex.needsUpdate = true;
  }
}
