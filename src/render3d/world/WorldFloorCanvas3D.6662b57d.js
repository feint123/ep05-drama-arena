/**
 * WorldFloorCanvas3D — 【云海天穹 · 黄金环岛】360° 圆形海岛 16px/m 基础地表画布烘焙器
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { canvasToPixelTexture } from '../HD2DTextures.8b95352e.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_CITY_APRON_EDGE,
  R_SHORE_BASE,
  R_CITADEL_PLAZA,
  R_RING_ROAD_INNER,
} from '../../data/circularIslandGeography.b73d6b15.js';

export function buildRealistic3DFloorCanvas(srcCanvas, sceneId, blueprint, worldW = 7680, worldH = 7680) {
  const w = worldW;
  const h = worldH;
  // Right-sized 1920x1920 base under-plane (saves >100 MB mipmapped VRAM vs 3840x3840 while 3D PBR roads/beaches sit above!)
  const scale = 0.25;
  const out = document.createElement('canvas');
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  const ctx = out.getContext('2d', { willReadFrequently: true }) || out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const cx = ISLAND_CENTER_X;
  const cy = ISLAND_CENTER_Y;

  // 1. Deep 360° Ocean Seabed -> Shallow Lagoon -> Wet Sand -> Golden Dry Sand Ring -> Circular Metropolis Slate Plate!
  const seaGrad = ctx.createRadialGradient(cx, cy, R_CITY_APRON_EDGE * 0.8, cx, cy, R_SHORE_BASE + 520);
  seaGrad.addColorStop(0.0, '#D8BC84');
  seaGrad.addColorStop(0.35, '#C8A66B');
  seaGrad.addColorStop(0.55, '#145C6E');
  seaGrad.addColorStop(0.80, '#0D3B56');
  seaGrad.addColorStop(1.0, '#08263A');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, w, h);

  // Circular urban apron base (`R = R_CITY_APRON_EDGE`)
  ctx.fillStyle = '#334154';
  ctx.beginPath();
  ctx.arc(cx, cy, R_CITY_APRON_EDGE, 0, Math.PI * 2);
  ctx.fill();

  // Inner Ring 4 Emerald Park Garden Belt (`R = R_CITADEL_PLAZA .. R_RING_ROAD_INNER`)
  ctx.fillStyle = '#245842';
  ctx.beginPath();
  ctx.arc(cx, cy, R_RING_ROAD_INNER - 64, 0, Math.PI * 2);
  ctx.fill();

  // Central Citadel Golden-Marble Plaza (`R = R_CITADEL_PLAZA`)
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(cx, cy, R_CITADEL_PLAZA, 0, Math.PI * 2);
  ctx.fill();

  return out;
}

export function createGradientBackdrop(stops, ownedTextures, centerX = 120, w = 380, h = 110) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const ctx = c.getContext('2d', { willReadFrequently: true }) || c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 128);
  const tex = canvasToPixelTexture(c, { linear: true });
  if (ownedTextures) ownedTextures.push(tex);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, fog: false, depthWrite: false })
  );
  mesh.userData.skipNormalPass = true;
  mesh.position.set(centerX, 28, -56);
  mesh.renderOrder = -10;
  return mesh;
}
