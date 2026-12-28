/**
 * ProceduralPixelMountBeastRig.js (V36 — 纯整数像素网格 8 方向离散关键帧坐骑、载具与山海神兽系统)
 *
 * 严格对齐主角 `PixelModularPoseRig` 的核心像素运动架构（绝不使用 2D 骨骼旋转或连续缩放拉伸）：
 * 1. 100% 整数 `PixelGrid(88, 72)` 离散关键帧烘焙（`idle_0..3`, `walk_0..3`, `run_0..3`, `fidget_0..1`），
 *    所有四肢步态、车轮辐条、悬浮起伏、次像素流光与扬尘尾焰均在 1:1 正方像素网格内完成光栅化，统一加 `1px #090D16` 像素描边；
 * 2. 彻底移除 `billboard.rotation.z` 旋转倾斜与连续正弦 `scale(sx, sy)` 挤压拉伸变形，确保在任意移动速度与方向下保持纯粹锐利像素颗粒；
 * 3. 精准 5 向透视（`down` S、`down_side` SE 3/4前斜、`side` E、`up_side` NE 3/4背斜、`up` N）+ 水平翻转构成完整 8 方向，
 *    配合 `underlayCanvas + riderRig + overlayCanvas` 双层无穿模遮挡合成。
 */

import { PixelGrid } from '../../engine/index.286441c0.js';
import {
  MOUNT_BEAST_SPECS,
  MOUNT_ANIM_FRAMES,
  CANONICAL_DIRS,
  resolveMount8Dir,
  selectMountAnimFrame,
  getMountSpec,
} from './mounts/MountBeastSpecs.b698450c.js';
import {
  paintScooter,
  paintChopper,
  paintFlyingSword,
  paintQuadrupedMythBeast,
  paintCrane,
  paintSkyDragon,
  paintSpiritTurtle,
  paintUrbanCar,
  paintUrbanBicycle,
} from './mounts/MountBeastPainters.20c83bc4.js';

export {
  MOUNT_BEAST_SPECS,
  MOUNT_ANIM_FRAMES,
  CANONICAL_DIRS,
  resolveMount8Dir,
  selectMountAnimFrame,
  getMountSpec,
};

const GRID_W = 88;
const GRID_H = 72;
const GROUND_GY = 62;

const MOUNT_FRAME_CACHE = new Map();
const STANDALONE_TEX_CACHE = new Map();

function normalizeLegacyFrame(frame) {
  if (MOUNT_ANIM_FRAMES.includes(frame)) return frame;
  if (frame === 'move_0') return 'walk_0';
  if (frame === 'move_1') return 'walk_2';
  if (frame === 'sprint_0') return 'run_0';
  return 'idle_0';
}

export function bakeMountOrBeastFrame(mountId, dir5 = 'down_side', frame = 'idle_0', customColors = null, pixelScale = 2) {
  const spec = getMountSpec(mountId, customColors);
  const safeDir = CANONICAL_DIRS.includes(dir5) ? dir5 : 'down_side';
  const safeFrame = normalizeLegacyFrame(frame);
  const key = `${spec.id}|${spec.primary}|${spec.accent}|${spec.isTaxi ? 1 : 0}|${safeDir}|${safeFrame}|${pixelScale}`;
  if (MOUNT_FRAME_CACHE.has(key)) return MOUNT_FRAME_CACHE.get(key);

  const u = new PixelGrid(GRID_W, GRID_H);
  const o = new PixelGrid(GRID_W, GRID_H);
  let socket = { dx: 0, dy: -10, riderScale: 0.94 };

  if (spec.family === 'scooter') socket = paintScooter(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'chopper') socket = paintChopper(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'sword') socket = paintFlyingSword(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'crane') socket = paintCrane(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'dragon') socket = paintSkyDragon(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'turtle') socket = paintSpiritTurtle(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'car') socket = paintUrbanCar(u, o, spec, safeDir, safeFrame);
  else if (spec.family === 'bicycle') socket = paintUrbanBicycle(u, o, spec, safeDir, safeFrame);
  else socket = paintQuadrupedMythBeast(u, o, spec, safeDir, safeFrame);

  u.autoOutline('#090D16');
  o.autoOutline('#090D16');

  const fullGrid = new PixelGrid(GRID_W, GRID_H);
  const flashGrid = new PixelGrid(GRID_W, GRID_H);
  const ghostGrid = new PixelGrid(GRID_W, GRID_H);
  const ghostCol = spec.accent || '#38BDF8';
  for (let gy = 0; gy < GRID_H; gy++) {
    for (let gx = 0; gx < GRID_W; gx++) {
      const cO = o.get(gx, gy);
      const cU = u.get(gx, gy);
      const c = cO || cU;
      if (c) {
        fullGrid.set(gx, gy, c);
        flashGrid.set(gx, gy, '#FFFFFF');
        if (((gx + gy) & 1) === 0) {
          ghostGrid.set(gx, gy, ghostCol);
        }
      }
    }
  }

  const underlayCanvas = u.toCanvas(pixelScale);
  const overlayCanvas = o.toCanvas(pixelScale);
  const fullCanvas = fullGrid.toCanvas(pixelScale);
  const flashCanvas = flashGrid.toCanvas(pixelScale);
  const ghostCanvas = ghostGrid.toCanvas(pixelScale);

  const baked = {
    spec,
    underlayCanvas,
    overlayCanvas,
    fullCanvas,
    flashCanvas,
    ghostCanvas,
    saddleSocket: {
      dx: Math.round((socket.dx || 0) * pixelScale),
      dy: Math.round((socket.dy || 0) * pixelScale),
      riderScale: socket.riderScale ?? 0.94,
      riderMode: spec.riderMode,
    },
  };
  if (MOUNT_FRAME_CACHE.size >= 2400) {
    MOUNT_FRAME_CACHE.delete(MOUNT_FRAME_CACHE.keys().next().value);
  }
  MOUNT_FRAME_CACHE.set(key, baked);
  return baked;
}

/**
 * Composites Adaptive 8-Way Mount Underlay + Matched Rider Pose + Mount Foreground Overlay
 * onto an integer-aligned pixel billboard canvas (default 176x176), with zero rotation/stretch distortion!
 */
export function renderMountedCompositeToCanvas(ctx, canvasSize, mountCfg, riderRig, {
  vx = 0,
  vy = 0,
  facingAngle = 0,
  time = 0,
  sprinting = false,
  fidgetActive = false,
  hitFlash = false,
  isFever = false,
} = {}) {
  const mountId = typeof mountCfg === 'string' ? mountCfg : (mountCfg?.id || 'jade_qilin');
  const dirInfo = resolveMount8Dir(vx, vy, facingAngle);
  const speed = Math.hypot(vx, vy);
  const frameName = selectMountAnimFrame(time, { speed, sprinting, fidgetActive });
  const baked = bakeMountOrBeastFrame(mountId, dirInfo.dir5, frameName, mountCfg?.colors || null, 2);

  ctx.clearRect(0, 0, canvasSize, canvasSize);
  const cx = Math.round(canvasSize * 0.5);
  const groundY = Math.round(canvasSize - 12);
  const mw = baked.underlayCanvas.width;
  const mh = baked.underlayCanvas.height;
  const mountDrawX = -Math.round(mw * 0.5);
  const mountDrawY = -Math.round(mh * (GROUND_GY / GRID_H));

  // 1. 16-Bit Checkerboard-Dithered Pixel Sprint Afterimages (pure integer offsets, zero alpha halos!)
  if (sprinting && !hitFlash) {
    const stepDx = dirInfo.dir5 === 'down' || dirInfo.dir5 === 'up' ? 0 : -dirInfo.flipX * 8;
    const stepDy = dirInfo.dir5 === 'down' ? -6 : dirInfo.dir5 === 'up' ? 6 : 0;
    for (let gIdx = 2; gIdx >= 1; gIdx--) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(cx + stepDx * gIdx, groundY + stepDy * gIdx);
      ctx.scale(dirInfo.flipX, 1);
      ctx.drawImage(baked.ghostCanvas, mountDrawX, mountDrawY, mw, mh);
      ctx.restore();
    }
  }

  // 2. Mount Underlay (far limbs/wings, chassis, saddle blanket behind rider)
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, groundY);
  ctx.scale(dirInfo.flipX, 1);
  ctx.drawImage(hitFlash ? baked.flashCanvas : baked.underlayCanvas, mountDrawX, mountDrawY, mw, mh);
  ctx.restore();

  // 3. Rider Rig at exact per-direction SaddleSocket with matched discrete riding pose family!
  if (riderRig) {
    const sock = baked.saddleSocket;
    const riderX = cx + sock.dx * dirInfo.flipX;
    const riderY = groundY + sock.dy;
    riderRig.render(ctx, riderX, riderY, {
      facing: dirInfo.riderFacing,
      viewDir: dirInfo.riderViewDir,
      hitFlash,
      scaleMult: sock.riderScale,
      isFever,
    });
  }

  // 4. Mount Foreground Overlay (near handlebars, front fairing, rear trunk in NE/N, beast head/antlers/9-tails)
  if (!hitFlash) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(cx, groundY);
    ctx.scale(dirInfo.flipX, 1);
    ctx.drawImage(baked.overlayCanvas, mountDrawX, mountDrawY, mw, mh);
    ctx.restore();
  }

  return { dirInfo, frameName, spec: baked.spec };
}

// ==================== THREE.JS STANDALONE 8-WAY 2D PIXEL BILLBOARD GROUP ====================

let _sharedQuadGeo = null;
let _sharedShadowGeo = null;
let _sharedRingGeo = null;

function getStandaloneTexture(THREE, mountId, dir5, frame, customColors = null) {
  const key = `${mountId}|${customColors?.primary || ''}|${customColors?.isTaxi ? 1 : 0}|${dir5}|${frame}`;
  if (STANDALONE_TEX_CACHE.has(key)) return STANDALONE_TEX_CACHE.get(key);
  const baked = bakeMountOrBeastFrame(mountId, dir5, frame, customColors, 2);
  const tex = new THREE.CanvasTexture(baked.fullCanvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  STANDALONE_TEX_CACHE.set(key, tex);
  return tex;
}

export function markMountBeastTexturesNeedsUpdate() {
  for (const tex of STANDALONE_TEX_CACHE.values()) {
    tex.needsUpdate = true;
  }
}

export function buildPixelMountOrBeastGroup(THREE, mountId, {
  accentHex = null,
  customColors = null,
  scale = 1.0,
  initialYaw = 0.6,
  showPromptRing = false,
} = {}) {
  const spec = getMountSpec(mountId, customColors);
  const group = new THREE.Group();

  if (!_sharedQuadGeo) {
    _sharedQuadGeo = new THREE.PlaneGeometry(1, 1);
    // Align ground line (GROUND_GY / GRID_H = 62 / 72 = 0.861 from top -> pivot y = 0.361 above ground)
    _sharedQuadGeo.translate(0, 0.37, 0);
    _sharedShadowGeo = new THREE.CircleGeometry(0.62, 16);
    _sharedShadowGeo.rotateX(-Math.PI / 2);
    _sharedRingGeo = new THREE.RingGeometry(0.66, 0.78, 20);
    _sharedRingGeo.rotateX(-Math.PI / 2);
  }

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x060a12,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(_sharedShadowGeo, shadowMat);
  shadow.position.y = 0.015;
  shadow.userData.skipNormalPass = true;
  shadow.scale.set(spec.worldW * 0.62 * scale, 1, spec.worldW * 0.36 * scale);
  group.add(shadow);

  let ring = null;
  if (showPromptRing || spec.hoverBase > 0.05) {
    const ringCol = accentHex || parseInt((spec.accent || '#38BDF8').slice(1), 16);
    const ringMat = new THREE.MeshBasicMaterial({
      color: ringCol,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    ring = new THREE.Mesh(_sharedRingGeo, ringMat);
    ring.position.y = 0.025;
    ring.userData.skipNormalPass = true;
    ring.scale.setScalar(scale * 0.94);
    group.add(ring);
  }

  const dirInfo = resolveMount8Dir(Math.cos(initialYaw), Math.sin(initialYaw), initialYaw);
  const initTex = getStandaloneTexture(THREE, spec.id, dirInfo.dir5, 'idle_0', customColors);
  const mat = new THREE.MeshBasicMaterial({
    map: initTex,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
  });

  const billboard = new THREE.Mesh(_sharedQuadGeo, mat);
  const baseW = spec.worldW * scale;
  const baseH = spec.worldH * scale;
  billboard.scale.set(baseW * dirInfo.flipX, baseH, 1);
  billboard.position.y = spec.hoverBase * scale;
  billboard.rotation.x = -0.62;
  billboard.castShadow = true;
  group.add(billboard);

  group.userData = {
    isPixelMountBeast: true,
    THREE,
    mountId: spec.id,
    spec,
    customColors,
    scale,
    baseW,
    baseH,
    billboard,
    mat,
    shadow,
    ring,
    facingYaw: initialYaw,
    fidgetSeed: Math.random() * 10,
  };
  return group;
}

export function animatePixelMountOrBeastGroup(group, time, {
  moving = false,
  speed = 0,
  vx = 0,
  vy = 0,
  yaw = null,
  sprinting = false,
  cameraPitch = -0.62,
} = {}) {
  const ud = group?.userData;
  if (!ud?.isPixelMountBeast) return;

  const effSpeed = speed || (moving ? 140 : 0);
  if (Math.hypot(vx, vy) > 4) {
    ud.facingYaw = Math.atan2(vy, vx);
  } else if (typeof yaw === 'number') {
    ud.facingYaw = yaw;
  }

  // Periodic discrete pixel idle fidgets (every ~5.8s)
  const fidgetCycle = (time + ud.fidgetSeed) % 5.8;
  const fidgetActive = effSpeed < 18 && fidgetCycle > 4.65;
  const dirInfo = resolveMount8Dir(Math.cos(ud.facingYaw), Math.sin(ud.facingYaw), ud.facingYaw);
  const frameName = selectMountAnimFrame(time + ud.fidgetSeed * 0.25, {
    speed: effSpeed,
    sprinting,
    fidgetActive,
  });

  const nextTex = getStandaloneTexture(ud.THREE, ud.mountId, dirInfo.dir5, frameName, ud.customColors);
  if (ud.mat.map !== nextTex) {
    ud.mat.map = nextTex;
    ud.mat.needsUpdate = true;
  }

  // Pure discrete integer-texel quantized hover for flying spirits ONLY — ZERO skeletal tilt or scale warping!
  const texelHover = ud.spec.hoverBase > 0.02
    ? Math.round(Math.sin(time * 3.0 + ud.fidgetSeed) * 1.2) * 0.0625
    : 0;

  ud.billboard.scale.set(ud.baseW * dirInfo.flipX, ud.baseH, 1);
  ud.billboard.position.y = ud.spec.hoverBase * ud.scale + texelHover;
  ud.billboard.rotation.x = cameraPitch;
  ud.billboard.rotation.z = 0;
  group.rotation.y = 0;

  if (ud.ring) {
    const steppedSpin = Math.floor(time * 8) / 8;
    ud.ring.rotation.z = steppedSpin * 0.9;
    ud.ring.material.opacity = 0.32 + Math.sin(steppedSpin * 3.2 + ud.fidgetSeed) * 0.10;
  }
  if (ud.shadow) {
    const shScale = ud.spec.hoverBase > 0.02 ? Math.max(0.78, 1 - texelHover * 0.5) : 1.0;
    ud.shadow.scale.set(ud.spec.worldW * 0.62 * ud.scale * shScale, 1, ud.spec.worldW * 0.36 * ud.scale * shScale);
  }
}
