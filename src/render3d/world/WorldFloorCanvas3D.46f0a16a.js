/**
 * WorldFloorCanvas3D — V36 16px/m 大世界 HD-2D 艺术化地表贴图烘焙与天空渐变背景板构建器
 *
 * 审美升级（对标 Nano Banana Sheet 4 《风来之国》×《八方旅人 II》HD-2D 70-20-10 色彩与负空间秩序）：
 * 1. 彻底移除旧版全图 1,600 个随机彩色碎屑噪点，还原干净克制的青石板、晚霞沥青与汉白玉广场大面视觉秩序。
 * 2. 柔化都市街道刺眼的荧光绿非机动车道、纯黄长条与高饱和大红块，升级为晚霞暖象牙标线、青灰慢行道与暗金绯红礼宾地毯嵌边。
 * 3. 为全部 3D 建筑烘焙三层递进式像素环境光遮蔽（Contact AO Shadow Skirt），消除建筑与地面的悬浮割裂感。
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { canvasToPixelTexture } from '../HD2DTextures.e67b1d15.js';
import {
  paintProceduralAutotiledTerrain,
  synthesizeProceduralBuildingsForBlueprint,
} from '../ProceduralWorldPCG.94387579.js';

export function buildRealistic3DFloorCanvas(srcCanvas, sceneId, blueprint, worldW = 5120, worldH = 3584) {
  // Native 16px/m texel resolution: 160m x 16 = 2560, 112m x 16 = 1792
  const w = worldW;
  const h = worldH;
  const scale = 0.5;
  const out = document.createElement('canvas');
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  const ctx = out.getContext('2d', { willReadFrequently: true }) || out.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  if (srcCanvas && srcCanvas.width > 0 && srcCanvas.height > 0) {
    ctx.drawImage(srcCanvas, 0, 0, out.width, out.height);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  if (sceneId === 'ep01_dragon_king') {
    const ix0 = 1664;
    const ix1 = 2176;
    const iy0 = 896;
    const iy1 = 1536;

    // Refined muted slate-teal bike/scooter transit lane (harmonized with golden-hour indigo asphalt)
    ctx.fillStyle = 'rgba(38, 96, 92, 0.22)';
    ctx.fillRect(0, iy0 + 6, ix0 - 36, 54);
    ctx.fillRect(ix1 + 36, iy0 + 6, w - ix1 - 36, 54);
    ctx.fillRect(0, iy1 - 60, ix0 - 36, 54);
    ctx.fillRect(ix1 + 36, iy1 - 60, w - ix1 - 36, 54);

    // Warm golden-hour ivory road markings instead of harsh clinical pure white
    ctx.fillStyle = '#DDD5C7';
    ctx.fillRect(0, iy0 + 60, ix0 - 36, 4);
    ctx.fillRect(ix1 + 36, iy0 + 60, w - ix1 - 36, 4);
    ctx.fillRect(0, iy1 - 64, ix0 - 36, 4);
    ctx.fillRect(ix1 + 36, iy1 - 64, w - ix1 - 36, 4);

    // Crisp sandstone curb lip + road gutter shadow
    ctx.fillStyle = '#DDD4C3';
    ctx.fillRect(0, iy0 - 6, ix0, 6);
    ctx.fillRect(ix1, iy0 - 6, w - ix1, 6);
    ctx.fillRect(0, iy1, ix0, 6);
    ctx.fillRect(ix1, iy1, w - ix1, 6);

    ctx.strokeStyle = '#CFC6B6';
    ctx.lineWidth = 6;
    ctx.strokeRect(96, 1184, 1408, 64);
    ctx.strokeRect(2336, 1184, 1344, 64);
    ctx.strokeRect(3904, 1184, 1088, 64);

    ctx.fillStyle = 'rgba(232, 224, 210, 0.82)';
    for (let x = 48; x < w - 48; x += 72) {
      if (x > ix0 - 80 && x < ix1 + 40) continue;
      ctx.fillRect(x, 1066, 40, 4);
      ctx.fillRect(x, 1362, 40, 4);
    }

    for (let y = 32; y < h - 32; y += 68) {
      if (y > iy0 - 80 && y < iy1 + 40) continue;
      ctx.fillStyle = 'rgba(232, 224, 210, 0.82)';
      ctx.fillRect(1790, y, 4, 38);
      ctx.fillRect(2046, y, 4, 38);
    }
    ctx.fillStyle = '#E5B84B';
    ctx.fillRect(1914, 0, 4, iy0 - 88);
    ctx.fillRect(1922, 0, 4, iy0 - 88);
    ctx.fillRect(1914, iy1 + 88, 4, h - iy1 - 88);
    ctx.fillRect(1922, iy1 + 88, 4, h - iy1 - 88);

    // Crosswalks in warm ivory stone paint
    ctx.fillStyle = 'rgba(238, 231, 218, 0.88)';
    for (let y = iy0 + 16; y < iy1 - 16; y += 28) {
      ctx.fillRect(ix0 - 76, y, 56, 14);
      ctx.fillRect(ix1 + 20, y, 56, 14);
    }
    ctx.fillRect(ix0 - 90, iy1 - 310, 8, 298);
    ctx.fillRect(ix1 + 82, iy0 + 12, 8, 298);

    for (let x = ix0 + 16; x < ix1 - 16; x += 28) {
      ctx.fillRect(x, iy0 - 76, 14, 56);
      ctx.fillRect(x, iy1 + 20, 14, 56);
    }
    ctx.fillRect(ix0 + 12, iy0 - 90, 240, 8);
    ctx.fillRect(1928, iy1 + 82, 236, 8);

    const drawHArrow = (ax, ay, dir) => {
      ctx.fillStyle = 'rgba(232, 224, 210, 0.68)';
      ctx.fillRect(ax - 24, ay - 3, 44, 6);
      for (let k = 0; k < 5; k++) {
        const px = dir > 0 ? ax + 16 + k * 3 : ax - 24 - k * 3;
        ctx.fillRect(px, ay - (11 - k * 2), 3, (11 - k * 2) * 2);
      }
    };
    for (const ax of [1380, 920]) {
      drawHArrow(ax, 1312, 1);
      drawHArrow(ax, 1416, 1);
    }
    for (const ax of [2460, 2960, 4120]) {
      drawHArrow(ax, 1016, -1);
      drawHArrow(ax, 1120, -1);
    }

    ctx.strokeStyle = 'rgba(229, 184, 75, 0.72)';
    ctx.lineWidth = 4;
    ctx.strokeRect(1010, iy0 + 8, 220, 50);
    ctx.strokeRect(2650, iy1 - 58, 220, 50);
    ctx.font = '900 20px monospace';
    ctx.fillStyle = 'rgba(238, 198, 92, 0.78)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BUS 公交专用', 1120, iy0 + 34);
    ctx.fillText('BUS 公交专用', 2760, iy1 - 32);

    // Curb contact shadow along street edge
    ctx.fillStyle = 'rgba(9, 12, 24, 0.38)';
    ctx.fillRect(0, iy0, ix0, 6);
    ctx.fillRect(ix1, iy0, w - ix1, 6);
    ctx.fillRect(0, iy1 - 6, ix0, 6);
    ctx.fillRect(ix1, iy1 - 6, w - ix1, 6);

    // Subtle warm tactile paving / sandstone trim along sidewalks (replaces loud bright-yellow stripes)
    ctx.fillStyle = 'rgba(212, 174, 106, 0.42)';
    for (let tx = 44; tx < w - 56; tx += 16) {
      if (tx >= ix0 - 44 && tx <= ix1 + 20) continue;
      ctx.fillRect(tx, iy0 - 32, 10, 6);
      ctx.fillRect(tx, iy1 + 26, 10, 6);
    }
    for (let ty = 44; ty < h - 56; ty += 16) {
      if (ty >= iy0 - 44 && ty <= iy1 + 34) continue;
      ctx.fillRect(ix0 - 32, ty, 6, 10);
      ctx.fillRect(ix1 + 26, ty, 6, 10);
    }

    // Cast-iron street drains & utility covers
    for (let gx = 180; gx < w - 120; gx += 260) {
      if (gx > ix0 - 80 && gx < ix1 + 80) continue;
      ctx.fillStyle = '#111827';
      ctx.fillRect(gx, iy0 + 2, 26, 12);
      ctx.fillRect(gx + 80, iy1 - 14, 26, 12);
      ctx.fillStyle = '#475569';
      for (let s = 3; s < 24; s += 5) {
        ctx.fillRect(gx + s, iy0 + 4, 2, 8);
        ctx.fillRect(gx + 80 + s, iy1 - 12, 2, 8);
      }
      if ((gx / 260) % 2 === 0) {
        ctx.fillStyle = '#1E2536';
        ctx.fillRect(gx + 40, 934, 20, 20);
        ctx.fillStyle = '#3F4B63';
        ctx.fillRect(gx + 43, 937, 14, 14);
      }
    }

    // Subtle tire wear tracks on asphalt lanes
    ctx.fillStyle = 'rgba(12, 17, 30, 0.14)';
    for (const ty of [1004, 1026, 1108, 1130, 1300, 1322, 1404, 1426]) {
      for (let tx = 0; tx < w; tx += 12) {
        if (((tx * 7 + ty) % 5) !== 0) ctx.fillRect(tx, ty, 8, 3);
      }
    }

    // Ornate Royal Crimson-Bronze VIP Hotel & Banquet Carpet Runners
    for (const [cx, cy, cw, ch] of [[2440, 304, 80, 260], [2952, 304, 80, 280], [3192, 1936, 80, 210], [4376, 1856, 88, 260]]) {
      ctx.fillStyle = 'rgba(9, 12, 22, 0.28)';
      ctx.fillRect(cx - 4, cy + 4, cw + 8, ch + 4);
      ctx.fillStyle = '#6E1724';
      ctx.fillRect(cx, cy, cw, ch);
      ctx.fillStyle = '#882030';
      ctx.fillRect(cx + 10, cy + 8, cw - 20, ch - 16);
      ctx.strokeStyle = '#D4A74A';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx + 5, cy + 5, cw - 10, ch - 10);
    }
  } else if (sceneId === 'ep02_cultivation_sys') {
    // Crisp Flush Jade Inlaid Formation Socket on the Central Sect Square (2064, 1560)
    const fcx = 2064;
    const fcy = 1560;
    ctx.fillStyle = '#0B1A26';
    ctx.beginPath();
    ctx.arc(fcx, fcy, 208, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4FD1C5';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#CBD5CA';
    ctx.lineWidth = 4;
    ctx.strokeRect(fcx - 172, fcy - 172, 344, 344);

    // Subtle carved jade-gold ceremonial border along central axis
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.28)';
    ctx.lineWidth = 4;
    ctx.strokeRect(1664, 120, 800, 3320);

    for (const r of blueprint?.rects || []) {
      if (r.t !== 'water_canal' && r.t !== 'spirit_pond') continue;
      const rx = r.c * 32;
      const ry = r.r * 32;
      const rw = r.w * 32;
      const rh = r.h * 32;
      ctx.strokeStyle = '#D6DFD6';
      ctx.lineWidth = 4;
      ctx.strokeRect(rx, ry, rw, rh);
      for (let k = 0; k < 18; k++) {
        const lx = rx + 24 + ((k * 137) % Math.max(32, rw - 48));
        const ly = ry + 24 + ((k * 251) % Math.max(32, rh - 48));
        ctx.fillStyle = '#1B6B4A';
        ctx.fillRect(lx, ly, 16, 12);
        if (k % 3 === 0) {
          ctx.fillStyle = '#F9A8D4';
          ctx.fillRect(lx + 5, ly + 2, 6, 6);
        }
      }
    }
  } else if (sceneId === 'ep03_rule_horror') {
    for (let x = 2304; x < 3760; x += 24) {
      ctx.fillStyle = ((x / 24) % 2 === 0) ? '#CA8A04' : '#0B0F1A';
      ctx.fillRect(x, 2264, 24, 8);
      ctx.fillRect(x, 2432, 24, 8);
    }
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.28)';
    ctx.lineWidth = 4;
    ctx.strokeRect(1856, 1180, 608, 640);
  }

  // Lush 16px/m Pixel Turf Micro-Detail across Grass Terrain Cells (harmonized Eastward / Octopath palette)
  {
    const cols = Math.round(w / 32) || 160;
    const rows = Math.round(h / 32) || 112;
    const grassGrid = Array.from({ length: rows }, () => new Uint8Array(cols));
    if ((blueprint?.base || 'asphalt') === 'grass') {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) grassGrid[r][c] = 1;
      }
    }
    for (const rect of blueprint?.rects || []) {
      const c0 = Math.max(0, Math.floor(rect.c));
      const r0 = Math.max(0, Math.floor(rect.r));
      const c1 = Math.min(cols, Math.ceil(rect.c + rect.w));
      const r1 = Math.min(rows, Math.ceil(rect.r + rect.h));
      const val = rect.t === 'grass' ? 1 : 0;
      for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) grassGrid[r][c] = val;
      }
    }
    for (const gz of blueprint?.grassZones || []) {
      const c0 = Math.max(0, Math.floor(gz.c));
      const r0 = Math.max(0, Math.floor(gz.r));
      const c1 = Math.min(cols, Math.ceil(gz.c + gz.w));
      const r1 = Math.min(rows, Math.ceil(gz.r + gz.h));
      for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) grassGrid[r][c] = 2;
      }
    }

    const turfPal = sceneId === 'ep02_cultivation_sys'
      ? { dark: '#154736', mid: '#20634B', hi: '#378C6A', flower: '#CCFBF1' }
      : sceneId === 'ep03_rule_horror'
        ? { dark: '#102620', mid: '#193830', hi: '#275246', flower: '#FDA4AF' }
        : { dark: '#1B4926', mid: '#286734', hi: '#438F4C', flower: '#FDE68A' };

    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        const gVal = grassGrid[r][c];
        if (!gVal) continue;
        const bx = c * 32;
        const by = r * 32;
        const hSeed = (c * 73 + r * 139) & 255;

        ctx.fillStyle = (hSeed & 1) === 0 ? turfPal.dark : turfPal.mid;
        ctx.globalAlpha = gVal === 2 ? 0.46 : 0.32;
        ctx.fillRect(bx + ((hSeed * 3) % 22), by + ((hSeed * 7) % 22), 8, 6);
        ctx.fillStyle = turfPal.hi;
        ctx.fillRect(bx + ((hSeed * 11 + 6) % 24), by + ((hSeed * 5 + 4) % 24), 6, 4);
        ctx.fillRect(bx + 6 + (hSeed % 16), by + 8 + ((hSeed >> 2) % 14), 2, 4);
        ctx.fillRect(bx + 4 + (hSeed % 16), by + 10 + ((hSeed >> 2) % 14), 6, 2);

        if ((hSeed % 17) === 0) {
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = turfPal.flower;
          ctx.fillRect(bx + 10 + (hSeed % 12), by + 10 + ((hSeed >> 3) % 12), 2, 2);
        }

        ctx.globalAlpha = 0.48;
        ctx.fillStyle = turfPal.dark;
        if (!grassGrid[r - 1][c]) {
          for (let ox = 2; ox < 30; ox += 6) ctx.fillRect(bx + ox, by, 4, 2);
        }
        if (!grassGrid[r + 1][c]) {
          for (let ox = 4; ox < 30; ox += 6) ctx.fillRect(bx + ox, by + 30, 4, 2);
        }
        if (!grassGrid[r][c - 1]) {
          for (let oy = 2; oy < 30; oy += 6) ctx.fillRect(bx, by + oy, 2, 4);
        }
        if (!grassGrid[r][c + 1]) {
          for (let oy = 4; oy < 30; oy += 6) ctx.fillRect(bx + 30, by + oy, 2, 4);
        }
      }
    }
    ctx.globalAlpha = 1.0;
  }

  // 47-Tile 8-Neighbor Blob & Corner-Wang Procedural Terrain Autotiling
  paintProceduralAutotiledTerrain(ctx, blueprint, sceneId, w, h);

  // Calm, sparse architectural stone grain / fallen blossom accents (<= 180 low-contrast accents instead of 1,600 noisy specks!)
  const calmAccents = sceneId === 'ep02_cultivation_sys'
    ? ['#CBD5CA', '#99F6E4', '#FBCFE8']
    : sceneId === 'ep03_rule_horror'
      ? ['#283244', '#1E2736', '#4C1D2E']
      : ['#4A5568', '#9C8F7E', '#E2C08D'];
  for (let i = 0; i < 180; i++) {
    const sx = ((i * 317 + 41) % (w - 24)) & ~1;
    const sy = ((i * 463 + 73) % (h - 24)) & ~1;
    ctx.fillStyle = calmAccents[i % calmAccents.length];
    ctx.globalAlpha = 0.16;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1.0;

  // Multi-Step Grounded Building Contact AO Shadow Skirts (anchors every 3D building into the 16px/m floor!)
  const pcgBuildings = synthesizeProceduralBuildingsForBlueprint(blueprint, sceneId);
  for (const b of pcgBuildings) {
    const bx = b.x || 0;
    const by = b.y || 96;
    const bw = b.w || 184;
    const bd = b.d || 156;
    // Outer soft penumbra skirt
    ctx.fillStyle = 'rgba(8, 11, 22, 0.14)';
    ctx.fillRect(bx - 12, by - 6, bw + 24, bd + 28);
    // Mid facade drop shadow
    ctx.fillStyle = 'rgba(8, 11, 22, 0.24)';
    ctx.fillRect(bx - 6, by + bd - 6, bw + 14, 18);
    // Tight foundation contact occlusion line
    ctx.fillStyle = 'rgba(6, 8, 16, 0.38)';
    ctx.fillRect(bx - 2, by + bd - 3, bw + 4, 8);
  }

  return out;
}

export function createGradientBackdrop(stops, ownedTextures, centerX = 60, w = 320, h = 96) {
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
  mesh.position.set(centerX, 26, -48);
  mesh.renderOrder = -10;
  return mesh;
}
