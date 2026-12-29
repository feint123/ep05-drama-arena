/**
 * ModularLandmarksAndInfra3D — V41 高性能 InstancedMesh 拓扑适配世界设施与 340m×280m 全景外延系统
 *
 * V41 三大世界设施彻底对齐各自空间架构（锁定 >= 60 FPS）：
 * 1. 剧本一《外卖战神》微缩魔都【小上海】：
 *    - 北侧高架地铁线与滑行双编组银蓝列车、南京路人民广场地铁沉降口(1480, 740)、海派小吃排档摊(290/650/1040, 440)、
 *      老城厢石库门街头铁笼篮球场(360, 3220) 与外滩滨江铁艺护栏！
 * 2. 剧本二《逆袭仙尊》腾云驾雾【九霄云海六大仙峰】：
 *    - 环绕云海的远景青苔奇峰、飞瀑、山顶洞府石拱火盆门庭、立于药园峰(78px)与藏经峰(114px)顶面的旋转灵木水车、
 *      以及全部精确挂载于六大仙峰顶面高程之上的世外桃源桃花树与竹木药畦篱笆（绝不悬空在云海半空）！
 * 3. 剧本三《规则怪谈》【404凶宅公寓楼 ⇄ 四大独立副本】：
 *    - 去除一切室外街道铁轨与外露地铁口！仅在【怪谈动物园副本 (x=224..1888, y=1952..3392)】内部构建尖刺铁艺内栏、
 *      扭曲枯树与幽暗发光兽瞳，外围保持深渊暗域隔离感！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { pixelMat } from '../PixelArtMaterial3D.d8230da1.js';
import { getElevationPxAt } from '../MountainPeaks3D.79b5ef72.js';
import {
  makePixelCanvas,
  canvasToPixelTexture,
  createCarvedStoneTexture,
  createMetalPixelTexture,
  createWoodPlankTexture,
  createNeonSignTexture,
  createAwningTexture,
  createSkyscraperTexture,
  createPagodaRoofTexture,
  createBushFoliageTexture,
  createWaterfallTexture,
  createVolumetricCloudMistTexture,
} from '../HD2DTextures.8b95352e.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

let _unitBox = null;
let _unitCyl = null;
let _unitCone = null;
let _unitDodeca = null;

function getSharedGeos() {
  if (!_unitBox) {
    _unitBox = new THREE.BoxGeometry(1, 1, 1);
    _unitBox.userData.sharedGeo = true;
    _unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
    _unitCyl.userData.sharedGeo = true;
    _unitCone = new THREE.ConeGeometry(0.5, 1, 6);
    _unitCone.userData.sharedGeo = true;
    _unitDodeca = new THREE.DodecahedronGeometry(0.5, 0);
    _unitDodeca.userData.sharedGeo = true;
  }
  return { box: _unitBox, cyl: _unitCyl, cone: _unitCone, dodeca: _unitDodeca };
}

function buildInstancedBoxes(transforms, material, { castShadow = true, receiveShadow = true, skipNormalPass = false } = {}) {
  if (!transforms.length) return null;
  const { box } = getSharedGeos();
  const inst = new THREE.InstancedMesh(box, material, transforms.length);
  inst.castShadow = castShadow;
  inst.receiveShadow = receiveShadow;
  if (skipNormalPass) inst.userData.skipNormalPass = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
    dummy.scale.set(t.sx, t.sy, t.sz);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

function buildInstancedGeo(geo, transforms, material, { castShadow = true, receiveShadow = true, skipNormalPass = false } = {}) {
  if (!transforms.length) return null;
  const inst = new THREE.InstancedMesh(geo, material, transforms.length);
  inst.castShadow = castShadow;
  inst.receiveShadow = receiveShadow;
  if (skipNormalPass) inst.userData.skipNormalPass = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
    dummy.scale.set(t.sx, t.sy, t.sz);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

function createChainLinkMeshTexture() {
  const { c, ctx } = makePixelCanvas(32, 32);
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  for (let y = 0; y < 32; y += 2) {
    for (let x = 0; x < 32; x += 2) {
      if (((x + y) % 8 === 0) || (((x - y + 32) % 8) === 0)) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  return canvasToPixelTexture(c, 6, 2);
}

function createBasketballCourtTexture() {
  const { c, ctx } = makePixelCanvas(256, 160);
  ctx.fillStyle = '#B84A39';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = '#1F7A5C';
  ctx.fillRect(14, 14, 228, 132);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 16; y < 144; y += 8) ctx.fillRect(14, y, 228, 2);
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 2;
  ctx.strokeRect(15, 15, 226, 130);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(127, 15, 2, 130);
  ctx.beginPath();
  ctx.arc(128, 80, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#B84A39';
  ctx.fillRect(16, 56, 40, 48);
  ctx.fillRect(200, 56, 40, 48);
  ctx.strokeRect(15, 56, 41, 48);
  ctx.strokeRect(200, 56, 41, 48);
  ctx.beginPath();
  ctx.arc(28, 80, 48, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(228, 80, 48, Math.PI * 0.56, Math.PI * 1.44);
  ctx.stroke();
  return canvasToPixelTexture(c);
}

function collectFenceTransforms(x0Px, y0Px, x1Px, y1Px, {
  postTransforms,
  railTransforms,
  picketTransforms = null,
  pillarTransforms = null,
  baseYM = 0,
  postSpacingM = 1.6,
  heightM = 1.15,
  postThickM = 0.09,
  picketStepM = 0.32,
  pillarEvery = 0,
} = {}) {
  const ax = to3D(x0Px);
  const az = to3D(y0Px);
  const bx = to3D(x1Px);
  const bz = to3D(y1Px);
  const lenM = Math.hypot(bx - ax, bz - az);
  if (lenM < 0.4) return;
  const yaw = -Math.atan2(bz - az, bx - ax);
  const steps = Math.max(1, Math.round(lenM / postSpacingM));

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const px = ax + (bx - ax) * u;
    const pz = az + (bz - az) * u;
    if (pillarTransforms && pillarEvery > 0 && (i % pillarEvery === 0 || i === steps)) {
      pillarTransforms.push({ x: px, y: baseYM + (heightM + 0.24) * 0.5, z: pz, ry: yaw, sx: 0.42, sy: heightM + 0.24, sz: 0.42 });
    } else {
      postTransforms.push({ x: px, y: baseYM + heightM * 0.5, z: pz, ry: yaw, sx: postThickM, sy: heightM, sz: postThickM });
    }
  }

  const mx = (ax + bx) * 0.5;
  const mz = (az + bz) * 0.5;
  railTransforms.push(
    { x: mx, y: baseYM + heightM * 0.86, z: mz, ry: yaw, sx: lenM, sy: 0.07, sz: 0.07 },
    { x: mx, y: baseYM + heightM * 0.24, z: mz, ry: yaw, sx: lenM, sy: 0.07, sz: 0.07 }
  );

  if (picketTransforms) {
    const pCount = Math.floor(lenM / picketStepM);
    for (let k = 1; k < pCount; k++) {
      const u = k / pCount;
      picketTransforms.push({
        x: ax + (bx - ax) * u,
        y: baseYM + heightM * 0.54,
        z: az + (bz - az) * u,
        ry: yaw,
        sx: 0.045,
        sy: heightM * 0.88,
        sz: 0.045,
      });
    }
  }
}

export function buildModularInfraColliders(bp, sceneId = 'ep01_dragon_king') {
  const obs = [];
  const push = (cx, cy, w, h, extra = {}) => {
    if (w > 2 && h > 2) obs.push({ x: cx, y: cy, w, h, invisible: true, ...extra });
  };

  if (sceneId === 'ep01_dragon_king') {
    // 1. People's Square Metro Line 2 Sunken Entrance (flush on raised granite plaza sw_peoples_sq!)
    push(710, 1970, 102, 134, { kind: 'metro_parapet', billboardNorthPad: 12 });
    // 2. Nanjing Rd Shanghai Snack Stalls moved south of storefronts (`y=1408`) so ALL enterable doors stay 100% open!
    for (const sx of [640, 1110, 1460]) {
      push(sx, 1408, 68, 42, { kind: 'food_stall', lowBarrier: true });
    }
  } else if (sceneId === 'ep02_cultivation_sys') {
    // Summit Spirit Waterwheels on Peak 1 (830, 740) & Peak 5 (4420, 780)
    push(830, 740, 44, 58, { kind: 'waterwheel', lowBarrier: true });
    push(4420, 780, 44, 58, { kind: 'waterwheel', lowBarrier: true });
  }
  return obs;
}

// ==================== REUSABLE MINIATURE LANDMARK BUILDERS (SHARED WITH LOBBYSTAGE3D!) ====================

export function buildMiniBasketballCourt3D(ownedTextures = null, scale = 1.0) {
  const g = new THREE.Group();
  const courtTex = createBasketballCourtTexture();
  if (ownedTextures) ownedTextures.push(courtTex);
  const wM = 16.0 * scale;
  const dM = 10.0 * scale;

  const floorGeo = new THREE.PlaneGeometry(wM, dM);
  floorGeo.rotateX(-Math.PI * 0.5);
  const floor = new THREE.Mesh(floorGeo, pixelMat({ map: courtTex, isGround: true, unique: true }));
  floor.position.y = 0.025;
  floor.receiveShadow = true;
  floor.userData.skipNormalPass = true;
  g.add(floor);

  const steelMat = pixelMat({ map: createMetalPixelTexture('#334155', '#94A3B8', '#0F172A') });
  const rimMat = new THREE.MeshBasicMaterial({ color: '#F97316' });
  const boardMat = pixelMat({ color: '#F8FAFC' });
  const netMat = new THREE.MeshBasicMaterial({ color: '#E2E8F0' });
  const { box } = getSharedGeos();

  for (const dir of [-1, 1]) {
    const hx = dir * (wM * 0.45);
    const pole = new THREE.Mesh(box, steelMat);
    pole.scale.set(0.14 * scale, 2.75 * scale, 0.14 * scale);
    pole.position.set(hx + dir * 0.35 * scale, 1.38 * scale, 0);
    pole.castShadow = true;

    const arm = new THREE.Mesh(box, steelMat);
    arm.scale.set(0.65 * scale, 0.10 * scale, 0.10 * scale);
    arm.position.set(hx + dir * 0.05 * scale, 2.68 * scale, 0);

    const board = new THREE.Mesh(box, boardMat);
    board.scale.set(0.06 * scale, 0.82 * scale, 1.26 * scale);
    board.position.set(hx - dir * 0.24 * scale, 2.55 * scale, 0);
    board.castShadow = true;

    const targetBox = new THREE.Mesh(box, rimMat);
    targetBox.scale.set(0.08 * scale, 0.28 * scale, 0.42 * scale);
    targetBox.position.set(hx - dir * 0.25 * scale, 2.46 * scale, 0);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22 * scale, 0.025 * scale, 6, 12), rimMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.set(hx - dir * 0.46 * scale, 2.32 * scale, 0);

    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.20 * scale, 0.13 * scale, 0.28 * scale, 8, 1, true), netMat);
    net.position.set(hx - dir * 0.46 * scale, 2.18 * scale, 0);
    net.userData.skipNormalPass = true;

    g.add(pole, arm, board, targetBox, rim, net);
  }

  const chainTex = createChainLinkMeshTexture();
  if (ownedTextures) ownedTextures.push(chainTex);
  const meshMat = new THREE.MeshBasicMaterial({
    map: chainTex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fh = 2.35 * scale;
  const posts = [];
  const rails = [];
  const hw = wM * 0.5;
  const hd = dM * 0.5;
  for (let x = -hw; x <= hw + 0.01; x += 2.0 * scale) {
    posts.push({ x, y: fh * 0.5, z: -hd, sx: 0.08 * scale, sy: fh, sz: 0.08 * scale });
    posts.push({ x, y: fh * 0.5, z: hd, sx: 0.08 * scale, sy: fh, sz: 0.08 * scale });
  }
  rails.push(
    { x: 0, y: fh, z: -hd, sx: wM, sy: 0.06 * scale, sz: 0.06 * scale },
    { x: 0, y: fh, z: hd, sx: wM, sy: 0.06 * scale, sz: 0.06 * scale }
  );
  const pInst = buildInstancedBoxes(posts, steelMat);
  const rInst = buildInstancedBoxes(rails, steelMat);
  if (pInst) g.add(pInst);
  if (rInst) g.add(rInst);

  for (const sz of [-hd, hd]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(wM, fh), meshMat);
    panel.position.set(0, fh * 0.5, sz);
    panel.userData.skipNormalPass = true;
    g.add(panel);
  }

  return g;
}

export function buildMiniSunkenSubway3D({ isHorror = false, label = 'M 地铁2号线' } = {}) {
  const g = new THREE.Group();
  const tileMat = pixelMat({
    map: createCarvedStoneTexture(isHorror ? '#CBD5E1' : '#E2E8F0', isHorror ? '#64748B' : '#94A3B8', '#FFFFFF'),
  });
  const railMat = pixelMat({ map: createMetalPixelTexture('#1E293B', '#64748B', '#090D16') });
  const glowCol = isHorror ? '#22D3EE' : '#FEF08A';
  const { box } = getSharedGeos();

  const pit = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.5), new THREE.MeshBasicMaterial({ color: '#050811' }));
  pit.rotation.x = -Math.PI * 0.5;
  pit.position.y = 0.03;
  pit.userData.skipNormalPass = true;
  g.add(pit);

  for (let s = 0; s < 5; s++) {
    const st = new THREE.Mesh(box, tileMat);
    st.scale.set(0.55, 0.06, 2.2);
    st.position.set(-1.3 + s * 0.52, 0.04, 0);
    g.add(st);
  }
  const portalGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 2.1),
    new THREE.MeshBasicMaterial({ color: glowCol, transparent: true, opacity: 0.72 })
  );
  portalGlow.rotation.x = -Math.PI * 0.5;
  portalGlow.position.set(1.1, 0.055, 0);
  portalGlow.userData.skipNormalPass = true;
  g.add(portalGlow);

  const walls = [
    { x: 0, y: 0.48, z: -1.35, sx: 4.1, sy: 0.96, sz: 0.24 },
    { x: 0, y: 0.48, z: 1.35, sx: 4.1, sy: 0.96, sz: 0.24 },
    { x: 1.93, y: 0.48, z: 0, sx: 0.24, sy: 0.96, sz: 2.94 },
    { x: 0, y: 1.24, z: -1.35, sx: 4.1, sy: 0.06, sz: 0.06 },
    { x: 0, y: 1.24, z: 1.35, sx: 4.1, sy: 0.06, sz: 0.06 },
    { x: 1.93, y: 1.24, z: 0, sx: 0.06, sy: 0.06, sz: 2.8 },
  ];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(box, tileMat);
    m.position.set(walls[i].x, walls[i].y, walls[i].z);
    m.scale.set(walls[i].sx, walls[i].sy, walls[i].sz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  for (let i = 3; i < 6; i++) {
    const m = new THREE.Mesh(box, railMat);
    m.position.set(walls[i].x, walls[i].y, walls[i].z);
    m.scale.set(walls[i].sx, walls[i].sy, walls[i].sz);
    g.add(m);
  }

  for (const sz of [-1.35, 1.35]) {
    const post = new THREE.Mesh(box, railMat);
    post.scale.set(0.14, 2.55, 0.14);
    post.position.set(-1.85, 1.28, sz);
    g.add(post);
  }
  const signTex = createNeonSignTexture(
    label,
    isHorror ? '#082F49' : '#064E3B',
    isHorror ? '#22D3EE' : '#A7F3D0',
    false
  );
  const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 2.88), new THREE.MeshBasicMaterial({ map: signTex }));
  signBox.position.set(-1.85, 2.38, 0);
  g.add(signBox);

  if (!isHorror) {
    const hood = new THREE.Mesh(
      box,
      new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.26 })
    );
    hood.scale.set(2.9, 0.12, 2.85);
    hood.position.set(0.55, 2.15, 0);
    hood.rotation.z = -0.14;
    hood.userData.skipNormalPass = true;
    g.add(hood);
  } else {
    const strobeMat = new THREE.MeshBasicMaterial({ color: '#F43F5E' });
    for (const sz of [-1.35, 1.35]) {
      const beacon = new THREE.Mesh(box, strobeMat);
      beacon.scale.set(0.18, 0.22, 0.18);
      beacon.position.set(-1.85, 2.82, sz);
      beacon.userData.skipNormalPass = true;
      g.add(beacon);
    }
  }

  return g;
}

export function buildCommuterMetroTrain3D({ isHorror = false } = {}) {
  const train = new THREE.Group();
  const bodyMat = pixelMat({
    map: createMetalPixelTexture(isHorror ? '#1E293B' : '#E2E8F0', '#FFFFFF', isHorror ? '#090D16' : '#94A3B8'),
  });
  const stripeMat = new THREE.MeshBasicMaterial({ color: isHorror ? '#E11D48' : '#0284C7' });
  const winMat = new THREE.MeshBasicMaterial({ color: isHorror ? '#22D3EE' : '#FEF08A' });
  const darkMat = pixelMat({ color: '#0F172A' });
  const { box } = getSharedGeos();

  for (const carIdx of [-1, 1]) {
    const cx = carIdx * 4.35;
    const shell = new THREE.Mesh(box, bodyMat);
    shell.scale.set(8.1, 1.56, 1.72);
    shell.position.set(cx, 0.92, 0);
    shell.castShadow = true;

    const stripe = new THREE.Mesh(box, stripeMat);
    stripe.scale.set(8.14, 0.22, 1.76);
    stripe.position.set(cx, 0.68, 0);

    const roofUnit = new THREE.Mesh(box, darkMat);
    roofUnit.scale.set(2.4, 0.22, 1.1);
    roofUnit.position.set(cx, 1.78, 0);

    train.add(shell, stripe, roofUnit);

    for (let w = -3; w <= 3; w++) {
      const win = new THREE.Mesh(box, winMat);
      win.scale.set(0.76, 0.52, 1.78);
      win.position.set(cx + w * 1.05, 1.08, 0);
      win.userData.skipNormalPass = true;
      train.add(win);
    }
  }
  const coupler = new THREE.Mesh(box, darkMat);
  coupler.scale.set(0.7, 1.25, 1.35);
  coupler.position.set(0, 0.85, 0);
  train.add(coupler);

  return train;
}

export function buildAllModularLandmarksAndInfra3D(worldGroup, {
  sceneId = 'ep01_dragon_king',
  blueprint = null,
  W = 160,
  H = 112,
  animatedNodes = [],
  ownedTextures = [],
  waterfallTextures = [],
  staticLightNodes = [],
} = {}) {
  const root = new THREE.Group();
  root.name = 'ModularLandmarksAndInfra3D';

  buildSeamlessOuterWorldSkirt3D(root, { sceneId, W, H, animatedNodes, ownedTextures });

  if (sceneId === 'ep01_dragon_king') {
    buildMiniShanghaiInfraSystems3D(root, { W, H, animatedNodes, ownedTextures, staticLightNodes });
  } else if (sceneId === 'ep02_cultivation_sys') {
    buildXianxiaPeaksInfraSystems3D(root, { blueprint, W, H, animatedNodes, ownedTextures, waterfallTextures });
  } else if (sceneId === 'ep03_rule_horror') {
    buildHorrorDungeonInfraSystems3D(root);
  }

  worldGroup.add(root);
  return root;
}

// ==================== 1. LITTLE SHANGHAI METRO LINE 2, BUND RAILINGS, COURT & SHANGHAI SNACK STALLS ====================

function buildMiniShanghaiInfraSystems3D(root, { animatedNodes, staticLightNodes }) {
  const ironMat = pixelMat({ map: createMetalPixelTexture('#273244', '#64748B', '#0F172A') });
  const steelRailMat = pixelMat({ map: createMetalPixelTexture('#94A3B8', '#F8FAFC', '#334155') });
  const { box } = getSharedGeos();

  // A. Sunken Shanghai Metro Line 2 Entrance at People's Square (`M 地铁2号线`, flush on raised 0.11m granite plaza!)
  const sunkenMetro = buildMiniSunkenSubway3D({ isHorror: false, label: 'M 地铁2号线' });
  sunkenMetro.rotation.y = Math.PI * 0.5;
  sunkenMetro.position.set(to3D(710), 0.11, to3D(1970));
  root.add(sunkenMetro);
  staticLightNodes.push({
    worldX: 710, worldY: 2020, x: to3D(710), y: 1.9, z: to3D(2020),
    color: '#38BDF8', intensity: 1.15, distance: 8.5, score: 12,
  });

  // B. Steaming Old-Shanghai Street-Food Stalls positioned along pedestrian mall (`y=1408`, keeping all building doors open!)
  const stallCanopyColors = ['#DC2626', '#EA580C', '#0284C7'];
  const stallTitles = ['上海铁板生煎包', '老城厢排骨年糕', '弄堂桂花酒酿圆'];
  const woodTableMat = pixelMat({ map: createWoodPlankTexture('#B45309', '#78350F', '#F59E0B') });
  const emberMat = new THREE.MeshBasicMaterial({ color: '#FB923C' });
  const lanternMat = new THREE.MeshBasicMaterial({ color: '#EF4444' });

  [640, 1110, 1460].forEach((sx, idx) => {
    const sg = new THREE.Group();
    sg.position.set(to3D(sx), 0, to3D(1408));
    const canopyMat = pixelMat({ map: createAwningTexture(stallCanopyColors[idx], '#FFFBEB') });
    const cart = new THREE.Mesh(box, steelRailMat);
    cart.scale.set(1.85, 0.96, 0.95);
    cart.position.set(0, 0.52, 0);
    cart.castShadow = true;
    const grill = new THREE.Mesh(box, emberMat);
    grill.scale.set(1.25, 0.12, 0.58);
    grill.position.set(0, 1.02, 0.05);
    grill.userData.skipNormalPass = true;
    sg.add(cart, grill);

    for (const [px, pz] of [[-0.92, -0.52], [0.92, -0.52], [-0.92, 0.52], [0.92, 0.52]]) {
      const pole = new THREE.Mesh(box, ironMat);
      pole.scale.set(0.06, 2.25, 0.06);
      pole.position.set(px, 1.12, pz);
      sg.add(pole);
    }
    const roof = new THREE.Mesh(box, canopyMat);
    roof.scale.set(2.15, 0.18, 1.38);
    roof.position.set(0, 2.26, 0.04);
    roof.rotation.x = 0.12;
    sg.add(roof);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.36, 0.08),
      new THREE.MeshBasicMaterial({ map: createNeonSignTexture(stallTitles[idx], '#7F1D1D', '#FEF08A', false) })
    );
    sign.position.set(0, 2.04, 0.68);
    sg.add(sign);

    for (const lx of [-0.88, 0.88]) {
      const lant = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 8), lanternMat);
      lant.position.set(lx, 1.92, 0.66);
      sg.add(lant);
      animatedNodes.push({ kind: 'sway', mesh: lant, phase: idx * 1.4 + lx });
    }

    const tbl = new THREE.Mesh(box, woodTableMat);
    tbl.scale.set(0.92, 0.60, 0.68);
    tbl.position.set(1.5, 0.30, 0.2);
    sg.add(tbl);
    root.add(sg);
  });
}

// ==================== 2. XIANXIA 6 CLOUD-SEA PEAKS INFRASTRUCTURE (ALL ELEVATION-AWARE!) ====================

function buildXianxiaPeaksInfraSystems3D(root, { blueprint, animatedNodes, ownedTextures, waterfallTextures }) {
  const jadeMat = pixelMat({ map: createCarvedStoneTexture('#E2ECE9', '#8AB4AE', '#FFFFFF') });
  const bambooMat = pixelMat({ map: createWoodPlankTexture('#6B8E4E', '#3A5326', '#A3C97A') });
  const cliffRockMat = pixelMat({ map: createCarvedStoneTexture('#385360', '#1B2D38', '#6B909C') });
  const mossCapMat = pixelMat({ map: createBushFoliageTexture('#1D7A5F', '#5EEAD4', '#0F4A3A', '#A7F3D0') });
  const barkMat = pixelMat({ map: createWoodPlankTexture('#4E3224', '#26160F', '#7A513B') });
  const peachBlossomMat = pixelMat({ map: createBushFoliageTexture('#F472B6', '#FBCFE8', '#BE185D', '#FFF1F2') });
  const { box, cyl, dodeca } = getSharedGeos();

  // A. Distant Towering Craggy Jade-Moss Mountain Massifs framing the Celestial Cloud Sea
  const rockStrata = [];
  const mossCaps = [];
  const mountainAnchors = [
    [-6, -8, 16, 6.5], [14, -10, 21, 7.5], [38, -12, 25, 8.8], [66, -11, 22, 8.0],
    [94, -12, 26, 9.2], [122, -10, 23, 8.2], [148, -8, 19, 7.2], [168, 14, 20, 7.5],
    [170, 48, 22, 8.0], [168, 86, 18, 7.0], [-10, 22, 18, 6.8], [-10, 62, 17, 6.5],
  ];
  mountainAnchors.forEach(([mx, mz, mh, mr], idx) => {
    rockStrata.push(
      { x: mx, y: mh * 0.45, z: mz, ry: idx * 0.5, sx: mr * 2.0, sy: mh, sz: mr * 1.75 },
      { x: mx - mr * 0.55, y: mh * 0.30, z: mz + mr * 0.35, ry: idx * 0.8, sx: mr * 1.35, sy: mh * 0.65, sz: mr * 1.25 }
    );
    mossCaps.push(
      { x: mx, y: mh * 0.96, z: mz, ry: idx * 0.5, sx: mr * 2.08, sy: 1.15, sz: mr * 1.82 },
      { x: mx - mr * 0.55, y: mh * 0.63, z: mz + mr * 0.35, ry: idx * 0.8, sx: mr * 1.42, sy: 0.85, sz: mr * 1.32 }
    );
  });
  const strataInst = buildInstancedGeo(cyl, rockStrata, cliffRockMat);
  const capInst = buildInstancedGeo(cyl, mossCaps, mossCapMat);
  if (strataInst) root.add(strataInst);
  if (capInst) root.add(capInst);

  const wfTex = createWaterfallTexture();
  waterfallTextures.push(wfTex);
  ownedTextures.push(wfTex);
  const wfMat = new THREE.MeshBasicMaterial({ map: wfTex, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
  for (const [wx, wy, wz, wh] of [[38, 10.5, -3.5, 19], [94, 11.5, -3.5, 21], [148, 8.5, -1.8, 16]]) {
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(2.1, wh), wfMat);
    wf.position.set(wx, wy, wz);
    wf.userData.skipNormalPass = true;
    root.add(wf);
  }

  // B. Ornate Carved Cliff-Cave Grotto Portals & Flaming Bronze Braziers atop the Peaks
  const bronzeMat = pixelMat({ map: createMetalPixelTexture('#B45309', '#FACC15', '#451A03') });
  for (const pl of (blueprint?.elevatedPlateaus3D || [])) {
    if (!pl.grotto) continue;
    const gr = pl.grotto;
    const doorCenterX = to3D(pl.x + gr.relX + gr.w * 0.5);
    const doorFrontZ = to3D(pl.y + gr.relY + gr.h) + 0.22;
    const baseYM = to3D(pl.heightPx || 96);
    const crystalMat = new THREE.MeshBasicMaterial({ color: gr.crystalColor || '#5EEAD4' });

    const portal = new THREE.Group();
    portal.position.set(doorCenterX, baseYM, doorFrontZ);
    for (const sx of [-1, 1]) {
      const pillar = new THREE.Mesh(box, jadeMat);
      pillar.scale.set(0.56, 3.15, 0.56);
      pillar.position.set(sx * 2.45, 1.58, 0);
      const brazier = new THREE.Mesh(cyl, bronzeMat);
      brazier.scale.set(0.58, 0.88, 0.58);
      brazier.position.set(sx * 3.25, 0.44, 0.65);
      const flame = new THREE.Mesh(dodeca, crystalMat);
      flame.scale.set(0.46, 0.68, 0.46);
      flame.position.set(sx * 3.25, 1.05, 0.65);
      flame.userData.skipNormalPass = true;
      portal.add(pillar, brazier, flame);
      animatedNodes.push({ kind: 'spin_float', mesh: flame, baseY: 1.05, phase: sx + doorCenterX });
    }
    const lintel = new THREE.Mesh(box, jadeMat);
    lintel.scale.set(5.9, 0.52, 0.72);
    lintel.position.set(0, 3.28, 0);
    const roof = new THREE.Mesh(box, pixelMat({ map: createPagodaRoofTexture('#0F766E', '#5EEAD4') }));
    roof.scale.set(6.6, 0.34, 1.15);
    roof.position.set(0, 3.68, 0);
    portal.add(lintel, roof);
    root.add(portal);
  }

  // C. Summit Spirit-Spring Wooden Waterwheels (elevated onto Peak 1 Herb Spring & Peak 5 Pagoda Peak!)
  const wheelWoodMat = pixelMat({ map: createWoodPlankTexture('#7C4A27', '#3E2210', '#B07246') });
  for (const [wxPx, wzPx] of [[830, 740], [4420, 780]]) {
    const elevM = to3D(getElevationPxAt(blueprint, wxPx, wzPx));
    const wg = new THREE.Group();
    wg.position.set(to3D(wxPx), elevM, to3D(wzPx));
    for (const sx of [-0.36, 0.36]) {
      const stand = new THREE.Mesh(box, wheelWoodMat);
      stand.scale.set(0.16, 1.75, 0.22);
      stand.position.set(sx, 0.88, 0);
      wg.add(stand);
    }
    const rotor = new THREE.Group();
    rotor.position.set(0, 1.55, 0);
    const axle = new THREE.Mesh(box, wheelWoodMat);
    axle.scale.set(0.95, 0.18, 0.18);
    rotor.add(axle);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(box, wheelWoodMat);
      spoke.scale.set(0.10, 2.75, 0.10);
      spoke.rotation.x = a;
      const paddle = new THREE.Mesh(box, wheelWoodMat);
      paddle.scale.set(0.56, 0.12, 0.32);
      paddle.position.set(0, Math.cos(a) * 1.32, Math.sin(a) * 1.32);
      paddle.rotation.x = a;
      rotor.add(spoke, paddle);
    }
    wg.add(rotor);
    root.add(wg);
    animatedNodes.push({ kind: 'spin_x', mesh: rotor, speed: 0.72 });
  }

  // D. Blooming Pink Peach-Blossom Trees strictly anchored atop the 6 Floating Mountain Peaks!
  const peachSpots = [
    [240, 720], [1280, 620], [1220, 1340], // Peak 1 Herb Garden
    [240, 2680], [1280, 2680], [520, 3220], // Peak 2 Bazaar
    [1760, 1080], [2500, 1080], [1760, 2580], [2500, 2580], // Peak 3 Martial Arena
    [2920, 480], [3780, 480], // Peak 4 Sovereign Hall
    [4180, 680], [4900, 1380], // Peak 5 Scripture Pagoda
    [2960, 3160], [4820, 3160], // Peak 6 Tribulation Peak
  ];
  const trunks = [];
  const crowns = [];
  peachSpots.forEach(([px, py], i) => {
    const x = to3D(px);
    const z = to3D(py);
    const baseY = to3D(getElevationPxAt(blueprint, px, py));
    const sc = 0.92 + (i % 3) * 0.14;
    trunks.push({ x, y: baseY + 0.95 * sc, z, ry: i * 0.7, sx: 0.32 * sc, sy: 1.9 * sc, sz: 0.32 * sc });
    crowns.push(
      { x, y: baseY + 2.25 * sc, z, ry: i * 0.9, sx: 2.25 * sc, sy: 1.45 * sc, sz: 2.15 * sc },
      { x: x - 0.58 * sc, y: baseY + 1.95 * sc, z: z + 0.35 * sc, ry: i, sx: 1.45 * sc, sy: 1.1 * sc, sz: 1.45 * sc },
      { x: x + 0.62 * sc, y: baseY + 2.02 * sc, z: z - 0.28 * sc, ry: i * 0.4, sx: 1.38 * sc, sy: 1.05 * sc, sz: 1.38 * sc }
    );
  });
  const trunkInst = buildInstancedBoxes(trunks, barkMat);
  const crownInst = buildInstancedGeo(dodeca, crowns, peachBlossomMat);
  if (trunkInst) root.add(trunkInst);
  if (crownInst) root.add(crownInst);

  // E. Woven Bamboo Herb-Garden Fence atop Peak 1 (`heightPx = 78`)
  const bPosts = [];
  const bRails = [];
  const bPickets = [];
  collectFenceTransforms(420, 520, 860, 520, {
    postTransforms: bPosts, railTransforms: bRails, picketTransforms: bPickets,
    baseYM: to3D(78), postSpacingM: 1.4, heightM: 0.92, postThickM: 0.09, picketStepM: 0.26,
  });
  const bambooFenceInst = buildInstancedBoxes([...bPosts, ...bRails, ...bPickets], bambooMat);
  if (bambooFenceInst) root.add(bambooFenceInst);
}

// ==================== 3. HORROR 404 ISOLATED ZOO DUNGEON INNER DETAILS (ZERO STREET RAILS!) ====================

function buildHorrorDungeonInfraSystems3D(root) {
  const deadWoodMat = pixelMat({ map: createWoodPlankTexture('#2D2624', '#141010', '#4A3F3B') });
  const redEyeMat = new THREE.MeshBasicMaterial({ color: '#F43F5E' });
  const { box } = getSharedGeos();

  // Twisted leafless dead trees & glowing beast eyes strictly inside Dungeon ② (`dungeon_zoo: x=224..1888, y=1952..3392`)
  const deadBranches = [];
  for (const [tx, ty] of [[340, 2240], [1740, 2240], [880, 3260], [1720, 3240]]) {
    const x = to3D(tx);
    const z = to3D(ty);
    deadBranches.push(
      { x, y: 1.4, z, ry: tx * 0.1, sx: 0.34, sy: 2.8, sz: 0.34 },
      { x: x - 0.55, y: 2.45, z, rz: 0.65, sx: 0.16, sy: 1.4, sz: 0.16 },
      { x: x + 0.52, y: 2.25, z: z + 0.2, rz: -0.72, sx: 0.15, sy: 1.3, sz: 0.15 }
    );
  }
  const deadTreeInst = buildInstancedBoxes(deadBranches, deadWoodMat);
  if (deadTreeInst) root.add(deadTreeInst);

  for (const [ex, ey] of [[480, 2360], [1620, 2360], [1580, 3020]]) {
    for (const dx of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(box, redEyeMat);
      eye.scale.set(0.08, 0.06, 0.08);
      eye.position.set(to3D(ex) + dx, 0.92, to3D(ey) + 0.35);
      eye.userData.skipNormalPass = true;
      root.add(eye);
    }
  }
}

// ==================== 4. SEAMLESS 340m×280m OUTER PANORAMIC WORLD SKIRT & HIGH-ALTITUDE CLOUD-PUNCH ====================

export function buildSeamlessOuterWorldSkirt3D(parentGroup, {
  sceneId = 'ep01_dragon_king',
  W = 160,
  H = 112,
  centerX = null,
  centerZ = null,
  innerHalfW = null,
  innerHalfD = null,
  animatedNodes = [],
  ownedTextures = [],
} = {}) {
  const cx = centerX !== null ? centerX : W * 0.5;
  const cz = centerZ !== null ? centerZ : H * 0.5;
  const iHW = innerHalfW !== null ? innerHalfW : W * 0.5;
  const iHD = innerHalfD !== null ? innerHalfD : H * 0.5;

  const isXianxia = sceneId === 'ep02_cultivation_sys';
  const isHorror = sceneId === 'ep03_rule_horror';
  // Mini Shanghai floats cleanly as an architectural diorama against the luminous slate-teal twilight backdrop!
  if (sceneId === 'ep01_dragon_king') return;

  const skirtCol = isXianxia ? '#5EC2C6' : isHorror ? '#03050B' : '#101C2C';
  const skirtGeo = new THREE.PlaneGeometry(340, 280);
  skirtGeo.rotateX(-Math.PI * 0.5);
  const skirt = new THREE.Mesh(skirtGeo, pixelMat({ color: skirtCol, isGround: true }));
  skirt.position.set(cx, -0.06, cz);
  skirt.userData.skipNormalPass = true;
  parentGroup.add(skirt);

  // Horror 404 keeps pure abyssal darkness outside the isolated dungeons (zero city skyscrapers!)
  // Mini Shanghai keeps clean diorama framing (zero giant outer primitive skyscrapers or cloud-punch planes obscuring God's-eye!)
  if (!isHorror && sceneId !== 'ep01_dragon_king') {
    const blocksA = [];
    const blocksB = [];
    let idx = 0;
    for (let gx = -125; gx <= 125; gx += 18) {
      for (let gz = -96; gz <= 96; gz += 18) {
        if (Math.abs(gx) < iHW + 8 && Math.abs(gz) < iHD + 6) continue;
        const wx = cx + gx + ((idx * 7) % 5) - 2;
        const wz = cz + gz + ((idx * 11) % 5) - 2;
        if (isXianxia) {
          const mh = 10 + (idx % 5) * 4.5;
          const mr = 7.5 + (idx % 4) * 2.2;
          blocksA.push({ x: wx, y: mh * 0.42, z: wz, ry: idx * 0.6, sx: mr * 1.8, sy: mh, sz: mr * 1.6 });
          blocksB.push({ x: wx, y: mh * 0.92, z: wz, ry: idx * 0.6, sx: mr * 1.88, sy: 1.1, sz: mr * 1.68 });
        } else {
          const bw = 6.5 + (idx % 4) * 2.2;
          const bd = 6.0 + ((idx + 1) % 3) * 2.0;
          const bh = 7.5 + (idx % 5) * 4.2;
          const target = (idx % 2 === 0) ? blocksA : blocksB;
          target.push({ x: wx, y: bh * 0.5 - 0.1, z: wz, ry: 0, sx: bw, sy: bh, sz: bd });
        }
        idx++;
      }
    }

    const { cyl } = getSharedGeos();
    if (isXianxia) {
      const rockMat = pixelMat({ map: createCarvedStoneTexture('#3B5966', '#1E3340', '#7AA6B2') });
      const mossMat = pixelMat({ color: '#248F6E' });
      const mA = buildInstancedGeo(cyl, blocksA, rockMat, { castShadow: false });
      const mB = buildInstancedGeo(cyl, blocksB, mossMat, { castShadow: false });
      if (mA) parentGroup.add(mA);
      if (mB) parentGroup.add(mB);
    } else {
      const { map: tMapA, emissiveMap: tEmA } = createSkyscraperTexture('#576574', '#FDE68A', false);
      const { map: tMapB, emissiveMap: tEmB } = createSkyscraperTexture('#687686', '#BAE6FD', false);
      const matA = pixelMat({ map: tMapA, emissive: new THREE.Color('#FFFFFF'), emissiveMap: tEmA, emissiveIntensity: 0.45 });
      const matB = pixelMat({ map: tMapB, emissive: new THREE.Color('#FFFFFF'), emissiveMap: tEmB, emissiveIntensity: 0.45 });
      const mA = buildInstancedBoxes(blocksA, matA, { castShadow: false });
      const mB = buildInstancedBoxes(blocksB, matB, { castShadow: false });
      if (mA) parentGroup.add(mA);
      if (mB) parentGroup.add(mB);
    }
  }

  // High-Altitude Volumetric Cloud-Punch Layer (`y = 44m .. 68m` — skip in Mini Shanghai so God's-eye aerials stay crystal clear!)
  if (sceneId !== 'ep01_dragon_king') {
    const cloudTex = createVolumetricCloudMistTexture(8, 6);
    if (ownedTextures) ownedTextures.push(cloudTex);
    const cloudCol = isXianxia ? '#E6FFFA' : isHorror ? '#1E293B' : '#FFF7ED';
    const cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: cloudCol,
      transparent: true,
      opacity: isHorror ? 0.28 : 0.40,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let layer = 0; layer < 2; layer++) {
      const cPlane = new THREE.Mesh(new THREE.PlaneGeometry(300, 240), cloudMat);
      cPlane.rotation.x = -Math.PI * 0.5;
      cPlane.position.set(cx + layer * 14, 44 + layer * 24, cz);
      cPlane.userData.skipNormalPass = true;
      parentGroup.add(cPlane);
    }
    animatedNodes.push({ kind: 'volumetric_mist', tex: cloudTex, speedX: 0.008, speedY: 0.004 });
  }
}
