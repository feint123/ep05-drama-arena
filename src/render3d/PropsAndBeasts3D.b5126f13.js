/**
 * PropsAndBeasts3D — 全 3D 多部件像素贴图模型库（Blockbench 级精细度，零 2D 纸片道具残留！）
 *
 * 包含：
 * 1. 全 23 类可破坏/可交互 3D 场景道具（100% 挂载 16px/m 像素贴图）
 * 2. 写实城市道路与仙门立体基建（悬臂红绿灯龙门架、港湾式玻璃公交亭、汉白玉石拱桥、飞檐山门牌坊、公园长椅垃圾桶）
 * 3. 修仙世界 5 大 3D 奇珍异兽 / 妖兽（九幽赤炎魔蛟、九尾天狐、踏云瑞兽麒麟、丹顶灵鹤、玄武镇渊灵龟）
 * 4. 修仙世界 5 大 3D 悬浮奇珍异宝（混元紫金仙葫芦、七宝玲珑宝塔、山河社稷灵玉璧、诛仙七星剑阵、瑶池九品紫金莲）
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { pixelMat, getAlphaCutoutDepthMaterial } from './PixelArtMaterial3D.18ff8549.js';
import {
  createWoodPlankTexture,
  createMetalPixelTexture,
  createCarvedStoneTexture,
  createFabricPixelTexture,
  createVendingFrontTexture,
  createBronzeRuneTexture,
  createInscribedBoardTexture,
  createBeastScaleTexture,
  createBushFoliageTexture,
  createPagodaRoofTexture,
  createShelfTexture,
  createFreezerWallTexture,
  createNeonSignTexture,
  createTreeCanopyTexture,
  createCarBodyPixelTexture,
  createCarCabinPixelTexture,
  createMasonrySideTexture,
  createVolumetricConeTexture,
  createPixelGlowPoolTexture,
} from './HD2DTextures.d1173898.js';
import {
  buildPixelMountOrBeastGroup,
  animatePixelMountOrBeastGroup,
} from '../render/ProceduralPixelMountBeastRig.ead7e17d.js';
import {
  buildRedEyedRabbit3D,
  animateCritter3D,
} from './Critters3D.c5b1d8e7.js';

let _coneTex = null;
function coneTex() {
  if (!_coneTex) _coneTex = createVolumetricConeTexture();
  return _coneTex;
}

let _glowTex = null;
function glowTex() {
  if (!_glowTex) _glowTex = createPixelGlowPoolTexture();
  return _glowTex;
}

function pMat(opts) {
  return pixelMat(opts);
}

function addShadowMesh(parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ==================== 1. 精细多部件 3D 载具（汽车 / 电驴 / 共享单车 / 骑行单车） ====================

export function build3DCarGroup(bodyHex = '#EF4444', roofHex = '#F87171', isTaxi = false) {
  const g = new THREE.Group();
  const bodyMat = pMat({ map: createCarBodyPixelTexture(bodyHex) });
  const roofMat = pMat({ map: createMasonrySideTexture(roofHex) });
  const darkMetal = pMat({ map: createMetalPixelTexture('#1E293B', '#475569', '#090D16') });
  const chromeMat = pMat({ map: createMetalPixelTexture('#CBD5E1', '#FFFFFF', '#64748B') });
  const cabinPair = createCarCabinPixelTexture();
  const glassMat = pMat({
    map: cabinPair.map,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: cabinPair.emissiveMap,
    emissiveIntensity: 0.92,
  });
  const tireMat = pMat({ map: createMetalPixelTexture('#111827', '#374151', '#030712', false) });

  addShadowMesh(g, new THREE.BoxGeometry(3.48, 0.22, 1.58), darkMetal, 0, 0.26, 0);
  addShadowMesh(g, new THREE.BoxGeometry(3.42, 0.54, 1.64), bodyMat, 0, 0.62, 0);
  addShadowMesh(g, new THREE.BoxGeometry(1.06, 0.16, 1.50), bodyMat, 1.06, 0.94, 0, 0, 0, -0.08);
  addShadowMesh(g, new THREE.BoxGeometry(0.76, 0.16, 1.50), bodyMat, -1.20, 0.94, 0);
  addShadowMesh(g, new THREE.BoxGeometry(0.18, 0.22, 1.70), chromeMat, 1.74, 0.38, 0);
  addShadowMesh(g, new THREE.BoxGeometry(0.18, 0.22, 1.70), chromeMat, -1.74, 0.38, 0);
  addShadowMesh(g, new THREE.BoxGeometry(0.10, 0.26, 0.78), darkMetal, 1.72, 0.62, 0);

  // Wheel fender arches
  for (const [ax, az] of [[-1.08, -0.80], [1.08, -0.80], [-1.08, 0.80], [1.08, 0.80]]) {
    addShadowMesh(g, new THREE.BoxGeometry(0.76, 0.14, 0.12), darkMetal, ax, 0.66, az);
  }

  addShadowMesh(g, new THREE.BoxGeometry(1.74, 0.54, 1.40), glassMat, -0.14, 1.15, 0);
  addShadowMesh(g, new THREE.BoxGeometry(1.58, 0.14, 1.44), roofMat, -0.14, 1.46, 0);

  for (const mz of [-0.88, 0.88]) {
    addShadowMesh(g, new THREE.BoxGeometry(0.16, 0.14, 0.24), bodyMat, 0.56, 0.98, mz);
    addShadowMesh(g, new THREE.BoxGeometry(2.4, 0.08, 0.05), chromeMat, 0, 0.56, mz * 0.94);
  }

  if (isTaxi) {
    const taxiTex = createNeonSignTexture('TAXI', '#FACC15', '#090D16', false);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 0.34), new THREE.MeshBasicMaterial({ map: taxiTex }));
    sign.position.set(-0.14, 1.64, 0);
    g.add(sign);
  }

  const tireGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.26, 10);
  tireGeo.rotateX(Math.PI * 0.5);
  const hubGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.28, 8);
  hubGeo.rotateX(Math.PI * 0.5);
  for (const [wx, wz] of [[-1.08, -0.76], [1.08, -0.76], [-1.08, 0.76], [1.08, 0.76]]) {
    addShadowMesh(g, tireGeo, tireMat, wx, 0.32, wz);
    addShadowMesh(g, hubGeo, chromeMat, wx, 0.32, wz);
  }

  const headMat = new THREE.MeshBasicMaterial({ color: '#FFFBEB' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#FB7185' });
  for (const lz of [-0.52, 0.52]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.20, 0.32), headMat);
    hl.position.set(1.71, 0.65, lz);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.20, 0.34), tailMat);
    tl.position.set(-1.71, 0.66, lz);
    g.add(hl, tl);
  }

  const coneMat = new THREE.MeshBasicMaterial({
    map: coneTex(),
    color: '#FEF3C7',
    transparent: true,
    opacity: 0.40,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coneGround = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 3.2), coneMat);
  coneGround.userData.skipNormalPass = true;
  coneGround.rotation.x = -Math.PI * 0.5;
  coneGround.position.set(4.25, 0.06, 0);
  g.add(coneGround);

  g.scale.setScalar(0.84);
  return g;
}

/** 精细 3D 外卖电驴 / 踏板摩托车（严格对照 Nano Banana Sheet 3 [03] 重制：转向车把整流罩+反光镜+护腿围板+踏板+加固保温箱） */
export function build3DScooterGroup(colorHex = '#FACC15', hasDeliveryBox = true) {
  const g = new THREE.Group();
  g.userData.wheels = [];
  const paintMat = pMat({ map: createCarBodyPixelTexture(colorHex) });
  const deckMat = pMat({ map: createMetalPixelTexture('#18181B', '#3F3F46', '#090D16', false) });
  const seatMat = pMat({ map: createFabricPixelTexture('#1E293B', '#475569', '#090D16') });
  const chromeMat = pMat({ map: createMetalPixelTexture('#CBD5E1', '#FFFFFF', '#64748B', false) });
  const tireMat = pMat({ map: createMetalPixelTexture('#111827', '#334155', '#030712', false) });

  const buildScootWheel = () => {
    const wg = new THREE.Group();
    addShadowMesh(wg, new THREE.CylinderGeometry(0.26, 0.26, 0.17, 10), tireMat, 0, 0, 0, Math.PI * 0.5, 0, 0);
    addShadowMesh(wg, new THREE.CylinderGeometry(0.14, 0.14, 0.19, 8), chromeMat, 0, 0, 0, Math.PI * 0.5, 0, 0);
    addShadowMesh(wg, new THREE.BoxGeometry(0.25, 0.04, 0.20), chromeMat, 0, 0, 0);
    return wg;
  };

  const rearWheel = buildScootWheel();
  rearWheel.position.set(-0.62, 0.26, 0);
  g.add(rearWheel);
  g.userData.wheels.push(rearWheel);

  addShadowMesh(g, new THREE.BoxGeometry(0.76, 0.08, 0.44), deckMat, 0.02, 0.30, 0);
  addShadowMesh(g, new THREE.BoxGeometry(1.06, 0.12, 0.46), paintMat, -0.04, 0.22, 0);
  addShadowMesh(g, new THREE.BoxGeometry(0.68, 0.34, 0.50), paintMat, -0.44, 0.52, 0, 0, 0, 0.08);
  addShadowMesh(g, new THREE.BoxGeometry(0.58, 0.14, 0.44), seatMat, -0.34, 0.75, 0);
  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.24), new THREE.MeshBasicMaterial({ color: '#FB7185' }));
  tailLamp.position.set(-0.79, 0.58, 0);
  g.add(tailLamp);

  addShadowMesh(g, new THREE.BoxGeometry(0.26, 0.68, 0.50), paintMat, 0.44, 0.62, 0, 0, 0, 0.24);
  addShadowMesh(g, new THREE.BoxGeometry(0.10, 0.14, 0.26), new THREE.MeshBasicMaterial({ color: '#E0F2FE' }), 0.56, 0.66, 0);

  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(0.42, 0.96, 0);
  addShadowMesh(steeringPivot, new THREE.BoxGeometry(0.26, 0.20, 0.36), paintMat, 0.04, 0.12, 0);
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.22), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
  hl.position.set(0.18, 0.12, 0);
  steeringPivot.add(hl);
  addShadowMesh(steeringPivot, new THREE.BoxGeometry(0.09, 0.09, 0.76), deckMat, -0.02, 0.14, 0);
  for (const side of [-1, 1]) {
    addShadowMesh(steeringPivot, new THREE.BoxGeometry(0.04, 0.18, 0.04), deckMat, 0.0, 0.26, side * 0.30);
    addShadowMesh(steeringPivot, new THREE.BoxGeometry(0.06, 0.10, 0.13), deckMat, -0.02, 0.35, side * 0.34);
  }
  addShadowMesh(steeringPivot, new THREE.BoxGeometry(0.36, 0.10, 0.24), paintMat, 0.22, -0.42, 0, 0, 0, -0.18);
  const frontWheel = buildScootWheel();
  frontWheel.position.set(0.22, -0.70, 0);
  steeringPivot.add(frontWheel);
  g.add(steeringPivot);
  g.userData.wheels.push(frontWheel);
  g.userData.steeringPivot = steeringPivot;

  if (hasDeliveryBox) {
    addShadowMesh(g, new THREE.BoxGeometry(0.42, 0.06, 0.40), deckMat, -0.72, 0.74, 0);
    const boxTex = createNeonSignTexture('闪送达', colorHex, '#090D16', false);
    const boxMat = pMat({ map: boxTex });
    addShadowMesh(g, new THREE.BoxGeometry(0.52, 0.48, 0.50), boxMat, -0.74, 1.02, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.55, 0.07, 0.53), deckMat, -0.74, 1.24, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.55, 0.06, 0.53), deckMat, -0.74, 0.80, 0);
  }
  g.scale.setScalar(0.72);
  return g;
}

/** 精细 3D 自行车（比例校准至 ~1.10m 轻巧单车） */
export function build3DBicycleGroup(frameHex = '#38BDF8') {
  const g = new THREE.Group();
  const frameMat = pMat({ map: createMetalPixelTexture(frameHex, '#E0F2FE', '#0369A1', false) });
  const darkMat = pMat({ map: createMetalPixelTexture('#1E293B', '#64748B', '#090D16', false) });
  const chromeMat = pMat({ map: createMetalPixelTexture('#CBD5E1', '#FFFFFF', '#64748B', false) });

  const tireGeo = new THREE.TorusGeometry(0.26, 0.05, 6, 12);
  for (const wx of [-0.48, 0.48]) {
    const w = new THREE.Mesh(tireGeo, darkMat);
    w.position.set(wx, 0.28, 0);
    w.castShadow = true;
    g.add(w);
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.10), chromeMat);
    hub.position.set(wx, 0.28, 0);
    g.add(hub);
  }
  addShadowMesh(g, new THREE.BoxGeometry(0.66, 0.07, 0.07), frameMat, -0.04, 0.52, 0, 0, 0, -0.22);
  addShadowMesh(g, new THREE.BoxGeometry(0.58, 0.07, 0.07), frameMat, -0.24, 0.42, 0, 0, 0, 0.38);
  addShadowMesh(g, new THREE.BoxGeometry(0.07, 0.58, 0.07), frameMat, 0.38, 0.56, 0, 0, 0, 0.24);
  addShadowMesh(g, new THREE.BoxGeometry(0.24, 0.08, 0.18), darkMat, -0.24, 0.74, 0);
  addShadowMesh(g, new THREE.BoxGeometry(0.08, 0.08, 0.54), chromeMat, 0.32, 0.88, 0);
  addShadowMesh(g, new THREE.BoxGeometry(0.24, 0.22, 0.30), chromeMat, 0.50, 0.72, 0);
  g.scale.setScalar(0.76);
  return g;
}

// ==================== 2. 全 23 类 3D 交互/可破坏道具构建器 ====================

export function buildInteractiveProp3D(pr, sceneId, animatedNodes = []) {
  const kind = pr.kind || '';
  const g = new THREE.Group();

  // 1) Cars
  if (kind === 'car' || kind === 'sedan' || kind === 'taxi' || kind === 'limo') {
    const isTaxi = kind === 'taxi' || pr.isTaxi;
    const bodyCol = pr.style?.body || pr.color || (isTaxi ? '#FACC15' : '#DC2626');
    const roofCol = pr.style?.roof || (isTaxi ? '#FEF08A' : '#E2E8F0');
    const car = build3DCarGroup(bodyCol, roofCol, isTaxi);
    if (pr.facing < 0) car.rotation.y = Math.PI;
    if (pr.rotY) car.rotation.y = pr.rotY;
    g.add(car);
    return g;
  }

  // 2) E-Scooter
  if (kind === 'scooter') {
    const sc = build3DScooterGroup(pr.color || '#FACC15', pr.deliveryBox !== false);
    sc.rotation.y = pr.rotY ?? (pr.x % 2 === 0 ? 0.22 : -0.28);
    g.add(sc);
    return g;
  }

  // 3) Shared Bike Row (5 docked colorful 3D shared bikes + metal docking curb!)
  if (kind === 'shared_bike_row') {
    const railMat = pMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B') });
    addShadowMesh(g, new THREE.BoxGeometry(3.5, 0.12, 0.28), railMat, 0, 0.06, -0.28);
    const cols = ['#FACC15', '#38BDF8', '#22C55E', '#FACC15', '#FB923C'];
    for (let i = 0; i < 5; i++) {
      const bk = build3DBicycleGroup(cols[i]);
      bk.position.set(-1.32 + i * 0.66, 0, 0);
      bk.rotation.y = 1.28;
      bk.scale.setScalar(0.88);
      g.add(bk);
      addShadowMesh(g, new THREE.BoxGeometry(0.10, 0.42, 0.10), railMat, -1.32 + i * 0.66, 0.24, -0.28);
    }
    return g;
  }

  // 4) Lush Multi-Layered 3D Tree (textured bark trunk + roots + 3 crossed 3D canopy clusters)
  if (kind === 'tree' || kind === 'pine' || kind === 'sakura' || kind === 'willow') {
    const barkMat = pMat({ map: createWoodPlankTexture('#5C361E', '#381E0E', '#7C4D2E', 1, 2) });
    addShadowMesh(g, new THREE.BoxGeometry(0.68, 0.18, 0.68), barkMat, 0, 0.09, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.22, 0.36, 1.72, 7), barkMat, 0, 0.88, 0);

    const cols = (kind === 'sakura' || pr.sakura)
      ? ['#9D174D', '#EC4899', '#F9A8D4', '#FCE7F3']
      : sceneId === 'ep02_cultivation_sys'
        ? ['#0F5132', '#0D9488', '#34D399', '#CCFBF1']
        : sceneId === 'ep03_rule_horror'
          ? ['#132A2E', '#1E434A', '#2D6A6A', '#5EEAD4']
          : ['#14532D', '#15803D', '#22C55E', '#86EFAC'];
    const canopyTex = createTreeCanopyTexture(cols);
    const canopyMat = pMat({ map: canopyTex, alphaTest: 0.4, side: THREE.DoubleSide });
    const depthMat = getAlphaCutoutDepthMaterial(canopyTex, 0.4);

    const specs = [
      { x: 0, y: 2.68, z: 0.10, sz: 3.45, ry: 0, rx: -0.36 },
      { x: -0.35, y: 2.48, z: -0.22, sz: 2.85, ry: 0.58, rx: -0.32 },
      { x: 0.38, y: 2.55, z: -0.18, sz: 2.75, ry: -0.54, rx: -0.32 },
    ];
    specs.forEach((sp, idx) => {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(sp.sz, sp.sz), canopyMat);
      c.userData.skipNormalPass = true;
      if (depthMat) c.customDepthMaterial = depthMat;
      c.position.set(sp.x, sp.y, sp.z);
      c.rotation.set(sp.rx, sp.ry, 0);
      c.castShadow = true;
      g.add(c);
      if (idx === 0) animatedNodes.push({ kind: 'sway', mesh: c, phase: (pr.x || 0) * 0.03 });
    });
    return g;
  }

  // 5) 3D Sculpted Flower Bush / Planter Shrub
  if (kind === 'bush') {
    const flw = sceneId === 'ep02_cultivation_sys' ? '#5EEAD4' : (sceneId === 'ep03_rule_horror' ? '#F43F5E' : '#FB7185');
    const bushMat = pMat({
      map: createBushFoliageTexture(
        sceneId === 'ep03_rule_horror' ? '#1E434A' : '#15803D',
        sceneId === 'ep02_cultivation_sys' ? '#34D399' : '#4ADE80',
        '#0F2E1D',
        flw
      ),
    });
    const stoneMat = pMat({ map: createCarvedStoneTexture('#94A3B8', '#475569', '#E2E8F0') });
    addShadowMesh(g, new THREE.BoxGeometry(1.76, 0.28, 0.96), stoneMat, 0, 0.14, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.56, 0.62, 0.78), bushMat, 0, 0.54, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.06, 0.36, 0.58), bushMat, 0, 0.92, 0);
    return g;
  }

  // 6) 3D Illuminated Vending Machine
  if (kind === 'vending') {
    const col = pr.color || '#0284C7';
    const { map, emissiveMap } = createVendingFrontTexture(col);
    const sideMat = pMat({ map: createMetalPixelTexture(col, '#E0F2FE', '#0F172A') });
    const frontMat = pMat({
      map,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveMap,
      emissiveIntensity: 0.88,
    });
    const vm = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 2.18, 0.92),
      [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat]
    );
    vm.position.y = 1.09;
    vm.castShadow = true;
    vm.receiveShadow = true;
    g.add(vm);
    addShadowMesh(g, new THREE.BoxGeometry(1.44, 0.14, 1.02), sideMat, 0, 2.22, 0.04);
    return g;
  }

  // 7) 3D Streetlamp (cast-iron base, fluted pole, curved bracket, glass lantern & ground glow halo)
  if (kind === 'streetlamp' || kind === 'lantern') {
    const poleMat = pMat({ map: createMetalPixelTexture('#334155', '#64748B', '#0F172A') });
    addShadowMesh(g, new THREE.BoxGeometry(0.56, 0.24, 0.56), poleMat, 0, 0.12, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.16, 0.22, 0.55, 8), poleMat, 0, 0.48, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.09, 0.12, 3.6, 8), poleMat, 0, 2.35, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.14, 0.14, 0.88), poleMat, 0, 4.12, 0.34);
    addShadowMesh(g, new THREE.ConeGeometry(0.36, 0.24, 6), poleMat, 0, 4.02, 0.68);
    const bulbCol = sceneId === 'ep03_rule_horror' ? '#FDA4AF' : (sceneId === 'ep02_cultivation_sys' ? '#99F6E4' : '#FEF08A');
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), new THREE.MeshBasicMaterial({ color: bulbCol }));
    bulb.position.set(0, 3.74, 0.68);
    g.add(bulb);
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({ map: glowTex(), color: bulbCol, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.userData.skipNormalPass = true;
    halo.rotation.x = -Math.PI * 0.5;
    halo.position.set(0, 0.05, 0.5);
    g.add(halo);
    return g;
  }

  // 8) 3D Cast-Iron Fire Hydrant
  if (kind === 'hydrant') {
    const redMat = pMat({ map: createMetalPixelTexture('#DC2626', '#FCA5A5', '#7F1D1D') });
    const capMat = pMat({ map: createMetalPixelTexture('#E2E8F0', '#FFFFFF', '#64748B') });
    addShadowMesh(g, new THREE.CylinderGeometry(0.28, 0.32, 0.18, 8), capMat, 0, 0.09, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.22, 0.24, 0.72, 8), redMat, 0, 0.52, 0);
    addShadowMesh(g, new THREE.SphereGeometry(0.23, 8, 6), redMat, 0, 0.90, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.62, 0.16, 0.16), capMat, 0, 0.64, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.16, 0.16, 0.20), capMat, 0, 0.64, 0.20);
    addShadowMesh(g, new THREE.BoxGeometry(0.12, 0.14, 0.12), capMat, 0, 1.08, 0);
    return g;
  }

  // 9) 3D Banquet / Outdoor Dining Table (embroidered tablecloth + porcelain dishes + wine goblets + 4 stools)
  if (kind === 'banquet') {
    const clothCol = pr.cloth || '#B91C1C';
    const clothMat = pMat({ map: createFabricPixelTexture(clothCol, '#FACC15', '#7F1D1D') });
    const woodMat = pMat({ map: createWoodPlankTexture('#6B3E26', '#3E2010', '#8C5535') });
    const plateMat = pMat({ map: createCarvedStoneTexture('#F8FAFC', '#CBD5E1', '#FFFFFF') });
    const goldMat = pMat({ map: createMetalPixelTexture('#EAB308', '#FEF08A', '#854D0E') });

    addShadowMesh(g, new THREE.CylinderGeometry(0.18, 0.32, 0.86, 8), woodMat, 0, 0.43, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(1.08, 1.14, 0.24, 12), clothMat, 0, 0.88, 0);
    // Center lazy-susan turntable + dishes + golden centerpiece
    addShadowMesh(g, new THREE.CylinderGeometry(0.56, 0.56, 0.06, 10), plateMat, 0, 1.03, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.12, 0.16, 0.28, 6), goldMat, 0, 1.18, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.78;
      addShadowMesh(g, new THREE.CylinderGeometry(0.18, 0.16, 0.06, 8), plateMat, Math.cos(a) * 0.72, 1.03, Math.sin(a) * 0.72);
      // 4 cushioned stools around the table
      addShadowMesh(g, new THREE.CylinderGeometry(0.22, 0.20, 0.48, 8), woodMat, Math.cos(a) * 1.32, 0.24, Math.sin(a) * 1.32);
      addShadowMesh(g, new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8), clothMat, Math.cos(a) * 1.32, 0.50, Math.sin(a) * 1.32);
    }
    return g;
  }

  // 10) Xianxia Nine-Dragon Bronze Pill Cauldron (九龙炼丹鼎炉)
  if (kind === 'cauldron') {
    const { map, emissiveMap } = createBronzeRuneTexture('#92400E', '#38BDF8');
    const bronzeMat = pMat({
      map,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveMap,
      emissiveIntensity: 0.9,
    });
    const goldMat = pMat({ map: createMetalPixelTexture('#D97706', '#FDE047', '#78350F') });
    const stoneMat = pMat({ map: createCarvedStoneTexture('#CBD5E1', '#64748B', '#F8FAFC') });

    addShadowMesh(g, new THREE.CylinderGeometry(1.05, 1.18, 0.22, 8), stoneMat, 0, 0.11, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      addShadowMesh(g, new THREE.CylinderGeometry(0.14, 0.10, 0.65, 6), goldMat, Math.cos(a) * 0.62, 0.48, Math.sin(a) * 0.62);
    }
    addShadowMesh(g, new THREE.SphereGeometry(0.84, 10, 8), bronzeMat, 0, 1.06, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.74, 0.66, 0.26, 10), goldMat, 0, 1.66, 0);
    // Twin dragon-ear handles
    for (const hx of [-0.88, 0.88]) {
      addShadowMesh(g, new THREE.BoxGeometry(0.22, 0.56, 0.18), goldMat, hx, 1.56, 0);
    }
    // Blazing cyan spirit-fire core inside cauldron mouth!
    const fire = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), new THREE.MeshBasicMaterial({ color: '#5EEAD4' }));
    fire.position.set(0, 1.92, 0);
    g.add(fire);
    animatedNodes.push({ kind: 'spin_float', mesh: fire, baseY: 1.92, phase: (pr.x || 0) * 0.04 });
    return g;
  }

  // 11) Xianxia Spirit Sword Rack (灵剑架 + 4 把发光仙剑)
  if (kind === 'sword_rack') {
    const woodMat = pMat({ map: createWoodPlankTexture('#5C2D16', '#331609', '#854625') });
    const goldMat = pMat({ map: createMetalPixelTexture('#EAB308', '#FEF08A', '#854D0E') });
    addShadowMesh(g, new THREE.BoxGeometry(1.96, 0.16, 0.62), woodMat, 0, 0.08, 0);
    for (const px of [-0.78, 0.78]) {
      addShadowMesh(g, new THREE.BoxGeometry(0.16, 1.56, 0.18), woodMat, px, 0.84, 0);
    }
    addShadowMesh(g, new THREE.BoxGeometry(1.86, 0.14, 0.16), woodMat, 0, 0.62, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.86, 0.14, 0.16), woodMat, 0, 1.28, 0);

    const bladeCols = ['#38BDF8', '#E2E8F0', '#5EEAD4', '#A855F7'];
    for (let i = 0; i < 4; i++) {
      const sx = -0.54 + i * 0.36;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.48, 0.04), new THREE.MeshBasicMaterial({ color: bladeCols[i] }));
      blade.position.set(sx, 0.98, 0.06);
      blade.rotation.z = -0.06;
      g.add(blade);
      addShadowMesh(g, new THREE.BoxGeometry(0.28, 0.08, 0.10), goldMat, sx - 0.03, 1.46, 0.06);
      addShadowMesh(g, new THREE.BoxGeometry(0.08, 0.24, 0.08), woodMat, sx - 0.04, 1.62, 0.06);
    }
    return g;
  }

  // 12) Xianxia Grand Incense Burner (仙门青铜香炉)
  if (kind === 'incense_burner') {
    const { map, emissiveMap } = createBronzeRuneTexture('#78350F', '#FACC15');
    const bMat = pMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.78 });
    const stoneMat = pMat({ map: createCarvedStoneTexture('#D6CFC2', '#786E5E', '#F5F0E6') });
    addShadowMesh(g, new THREE.BoxGeometry(1.36, 0.26, 1.06), stoneMat, 0, 0.13, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.12, 0.72, 0.82), bMat, 0, 0.72, 0);
    addShadowMesh(g, new THREE.ConeGeometry(0.68, 0.48, 4), bMat, 0, 1.38, 0, 0, Math.PI * 0.25, 0);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: '#FDE047' }));
    orb.position.set(0, 1.72, 0);
    g.add(orb);
    return g;
  }

  // 13) Xianxia Carved Stone Lantern (青云石灯笼)
  if (kind === 'stone_lantern') {
    const stoneMat = pMat({ map: createCarvedStoneTexture('#CBD5E1', '#64748B', '#F8FAFC') });
    addShadowMesh(g, new THREE.BoxGeometry(0.76, 0.22, 0.76), stoneMat, 0, 0.11, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.14, 0.18, 1.18, 6), stoneMat, 0, 0.80, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.64, 0.14, 0.64), stoneMat, 0, 1.44, 0);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.42), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    core.position.set(0, 1.74, 0);
    g.add(core);
    addShadowMesh(g, new THREE.ConeGeometry(0.58, 0.38, 4), stoneMat, 0, 2.14, 0, 0, Math.PI * 0.25, 0);
    return g;
  }

  // 14) Xianxia Spirit Stele (镇宗剑意灵碑)
  if (kind === 'spirit_stele') {
    const stoneMat = pMat({ map: createCarvedStoneTexture('#94A3B8', '#475569', '#E2E8F0') });
    const { map, emissiveMap } = createInscribedBoardTexture('stele');
    const faceMat = pMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.95 });
    // Carved tortoise-plinth base (赑屃碑座)
    addShadowMesh(g, new THREE.BoxGeometry(1.42, 0.34, 0.98), stoneMat, 0, 0.17, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.16, 0.22, 0.74), stoneMat, 0, 0.44, 0);
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 2.12, 0.34),
      [stoneMat, stoneMat, stoneMat, stoneMat, faceMat, faceMat]
    );
    slab.position.y = 1.60;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);
    addShadowMesh(g, new THREE.ConeGeometry(0.76, 0.42, 4), stoneMat, 0, 2.84, 0, 0, Math.PI * 0.25, 0);
    return g;
  }

  // 15) Xianxia Multi-Cluster Spirit Crystal (灵脉晶簇矿)
  if (kind === 'spirit_crystal') {
    const stoneMat = pMat({ map: createCarvedStoneTexture('#475569', '#1E293B', '#94A3B8') });
    const crysMat = pMat({
      map: createMetalPixelTexture('#22D3EE', '#CCFBF1', '#0284C7', false),
      emissive: new THREE.Color('#06B6D4'),
      emissiveIntensity: 0.85,
    });
    addShadowMesh(g, new THREE.CylinderGeometry(0.72, 0.88, 0.28, 7), stoneMat, 0, 0.14, 0);
    const main = addShadowMesh(g, new THREE.OctahedronGeometry(0.68, 0), crysMat, 0, 1.38, 0);
    main.scale.set(0.72, 1.75, 0.72);
    const s1 = addShadowMesh(g, new THREE.OctahedronGeometry(0.42, 0), crysMat, -0.46, 0.78, 0.18, 0.15, 0, 0.36);
    s1.scale.set(0.68, 1.55, 0.68);
    const s2 = addShadowMesh(g, new THREE.OctahedronGeometry(0.38, 0), crysMat, 0.44, 0.72, -0.14, -0.12, 0, -0.34);
    s2.scale.set(0.68, 1.50, 0.68);
    animatedNodes.push({ kind: 'spin_float', mesh: main, baseY: 1.42, phase: (pr.x || 0) * 0.05 });
    return g;
  }

  // 16) Xianxia Immortal Cave Grotto (紫霞仙人洞府)
  if (kind === 'cave_grotto') {
    const rockMat = pMat({ map: createCarvedStoneTexture('#475569', '#1E293B', '#94A3B8', 2, 2) });
    const jadeMat = pMat({ map: createCarvedStoneTexture('#5EEAD4', '#0F766E', '#CCFBF1') });
    addShadowMesh(g, new THREE.BoxGeometry(3.8, 2.4, 2.2), rockMat, 0, 1.2, -0.2);
    addShadowMesh(g, new THREE.BoxGeometry(2.6, 0.9, 1.6), rockMat, -0.2, 2.75, -0.3);
    // Glowing spirit portal archway
    addShadowMesh(g, new THREE.BoxGeometry(1.9, 1.85, 0.36), jadeMat, 0, 0.95, 0.88);
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.52), new THREE.MeshBasicMaterial({ color: '#22D3EE' }));
    portal.position.set(0, 0.88, 1.08);
    g.add(portal);
    const plaqueTex = createNeonSignTexture('紫霞洞天', '#0F172A', '#5EEAD4', false);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.16), new THREE.MeshBasicMaterial({ map: plaqueTex }));
    plaque.position.set(0, 2.08, 1.04);
    g.add(plaque);
    return g;
  }

  // 17) Xianxia Double-Eave Jade Pavilion (飞檐八角仙亭)
  if (kind === 'jade_pavilion') {
    const jadeMat = pMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
    const pilMat = pMat({ map: createWoodPlankTexture('#991B1B', '#581313', '#DC2626') });
    const rMat = pMat({ map: createPagodaRoofTexture('#0F766E', '#5EEAD4') });

    addShadowMesh(g, new THREE.CylinderGeometry(2.15, 2.35, 0.42, 8), jadeMat, 0, 0.21, 0);
    // Stone tea table + 4 stone stools inside pavilion!
    addShadowMesh(g, new THREE.CylinderGeometry(0.54, 0.42, 0.56, 8), jadeMat, 0, 0.68, 0);
    for (const [px, pz] of [[-1.32, -1.32], [1.32, -1.32], [-1.32, 1.32], [1.32, 1.32]]) {
      addShadowMesh(g, new THREE.CylinderGeometry(0.16, 0.18, 2.4, 8), pilMat, px, 1.60, pz);
      addShadowMesh(g, new THREE.CylinderGeometry(0.20, 0.20, 0.34, 6), jadeMat, px * 0.58, 0.56, pz * 0.58);
    }
    addShadowMesh(g, new THREE.ConeGeometry(2.85, 1.05, 8), rMat, 0, 3.22, 0);
    addShadowMesh(g, new THREE.ConeGeometry(1.78, 0.88, 8), rMat, 0, 4.04, 0);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: '#FACC15' }));
    finial.position.y = 4.62;
    g.add(finial);
    return g;
  }

  // 18) Horror Haunted Zoo Iron Cage (怪谈动物园铁笼 — 月光银铁栏 + 警戒牌 + 红眼白兔 / 诡异白狮 3D 像素实体！)
  if (kind === 'zoo_cage') {
    const stoneMat = pMat({ map: createCarvedStoneTexture('#64748B', '#334155', '#CBD5E1') });
    const barMat = pMat({ map: createMetalPixelTexture('#94A3B8', '#E2E8F0', '#334155') });
    const roofMat = pMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B') });
    const isLion = ((pr.x || 0) > 900);

    addShadowMesh(g, new THREE.BoxGeometry(3.3, 0.34, 2.1), stoneMat, 0, 0.17, 0);
    addShadowMesh(g, new THREE.BoxGeometry(3.38, 0.24, 2.18), roofMat, 0, 2.24, 0);
    // Glowing warning plaque mounted on front top beam facing camera
    const warnTex = createNeonSignTexture(isLion ? '禁区·第5头白狮' : '警告·红眼白兔', '#4C0519', '#FB7185', false);
    const warnSign = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.14), new THREE.MeshBasicMaterial({ map: warnTex }));
    warnSign.position.set(0, 2.46, 1.12);
    warnSign.rotation.x = -0.24;
    g.add(warnSign);

    // Eerie crimson internal floor glow inside the cage so bars & white fur stand out crisply!
    const cageGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 1.8),
      new THREE.MeshBasicMaterial({ map: glowTex(), color: '#FB7185', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    cageGlow.userData.skipNormalPass = true;
    cageGlow.rotation.x = -Math.PI * 0.5;
    cageGlow.position.set(0, 0.36, 0);
    g.add(cageGlow);

    // Corner heavy posts + vertical silvered iron bars around perimeter
    for (const [cx, cz] of [[-1.52, -0.94], [1.52, -0.94], [-1.52, 0.94], [1.52, 0.94]]) {
      addShadowMesh(g, new THREE.BoxGeometry(0.18, 1.88, 0.18), barMat, cx, 1.24, cz);
    }
    for (let bx = -1.20; bx <= 1.21; bx += 0.40) {
      addShadowMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.84, 6), barMat, bx, 1.24, 0.94);
      addShadowMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.84, 6), barMat, bx, 1.24, -0.94);
    }
    for (const bz of [-0.46, 0, 0.46]) {
      addShadowMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.84, 6), barMat, -1.52, 1.24, bz);
      addShadowMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 1.84, 6), barMat, 1.52, 1.24, bz);
    }
    // V35 8-Way 2D Modular Pixel Living Creature inside the Cage (Ghost White Lion or Red-Eyed White Rabbit)!
    if (isLion) {
      const lion = buildPixelMountOrBeastGroup(THREE, 'ghost_white_lion', { scale: 0.88, initialYaw: 0.65 });
      if (lion.userData?.billboard && lion.userData?.mat?.map) {
        lion.userData.billboard.customDepthMaterial = getAlphaCutoutDepthMaterial(lion.userData.mat.map, 0.3);
      }
      lion.position.set(-0.06, 0.34, 0.06);
      g.add(lion);
      animatedNodes.push({ kind: 'caged_beast', mesh: lion, phase: (pr.x || 0) * 0.02, worldX: pr.x || 0, worldY: pr.y || 0 });
    } else {
      const rabbit = buildRedEyedRabbit3D();
      rabbit.scale.setScalar(1.65);
      rabbit.position.set(-0.06, 0.34, 0.05);
      rabbit.rotation.y = -0.55;
      g.add(rabbit);
      animatedNodes.push({ kind: 'caged_rabbit', mesh: rabbit, phase: (pr.x || 0) * 0.03, worldX: pr.x || 0, worldY: pr.y || 0 });
    }
    return g;
  }

  // 19) Horror 404 Rule Notice Board (血字守则立牌)
  if (kind === 'rule_board') {
    const postMat = pMat({ map: createMetalPixelTexture('#334155', '#64748B', '#0F172A') });
    const { map, emissiveMap } = createInscribedBoardTexture('rule');
    const faceMat = pMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.92 });
    for (const px of [-0.62, 0.62]) {
      addShadowMesh(g, new THREE.BoxGeometry(0.12, 2.05, 0.12), postMat, px, 1.02, 0);
    }
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 1.24, 0.16),
      [postMat, postMat, postMat, postMat, faceMat, faceMat]
    );
    board.position.y = 1.38;
    board.castShadow = true;
    g.add(board);
    addShadowMesh(g, new THREE.BoxGeometry(1.58, 0.14, 0.34), postMat, 0, 2.06, 0);
    return g;
  }

  // 20) Stocked Supermarket / Convenience Shelf
  if (kind === 'shelf') {
    const sTex = createShelfTexture('market');
    const sMat = pMat({ map: sTex, emissive: new THREE.Color('#FFFFFF'), emissiveMap: sTex, emissiveIntensity: 0.34 });
    const sideMat = pMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B') });
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(3.35, 2.15, 1.12),
      [sideMat, sideMat, sideMat, sideMat, sMat, sMat]
    );
    shelf.position.y = 1.08;
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    g.add(shelf);
    return g;
  }

  // 21) Illuminated Chest / Upright Cold Freezer (超市发光冰柜)
  if (kind === 'freezer') {
    const { map, emissiveMap } = createFreezerWallTexture();
    const glassMat = pMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.88 });
    const bodyMat = pMat({ map: createMetalPixelTexture('#E2E8F0', '#FFFFFF', '#64748B') });
    addShadowMesh(g, new THREE.BoxGeometry(2.85, 0.92, 1.36), bodyMat, 0, 0.46, 0);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.16, 1.22), glassMat);
    lid.position.set(0, 0.96, 0.04);
    lid.rotation.x = 0.12;
    g.add(lid);
    return g;
  }

  // 22) Checkout / Reception Counter (收银台 / 值班登记台 + POS 收银屏)
  if (kind === 'counter') {
    const bodyMat = pMat({ map: createWoodPlankTexture('#334155', '#1E293B', '#475569') });
    const topMat = pMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
    const beltMat = pMat({ map: createMetalPixelTexture('#0F172A', '#334155', '#020617') });
    addShadowMesh(g, new THREE.BoxGeometry(3.15, 1.02, 1.22), bodyMat, 0, 0.51, 0);
    addShadowMesh(g, new THREE.BoxGeometry(3.26, 0.10, 1.32), topMat, 0, 1.06, 0);
    addShadowMesh(g, new THREE.BoxGeometry(1.90, 0.06, 0.64), beltMat, -0.45, 1.13, 0);
    addShadowMesh(g, new THREE.BoxGeometry(0.56, 0.44, 0.36), beltMat, 0.95, 1.32, 0);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.32), new THREE.MeshBasicMaterial({ color: '#38BDF8' }));
    scr.position.set(0.95, 1.34, 0.19);
    g.add(scr);
    return g;
  }

  // 23) Retro Apartment Mailbox Bank (404 老旧信箱柜)
  if (kind === 'mailbox') {
    const greenMat = pMat({ map: createMetalPixelTexture('#166534', '#4ADE80', '#052E16') });
    const postMat = pMat({ map: createMetalPixelTexture('#334155', '#64748B', '#0F172A') });
    for (const px of [-0.62, 0.62]) {
      addShadowMesh(g, new THREE.BoxGeometry(0.12, 0.72, 0.12), postMat, px, 0.36, 0);
    }
    addShadowMesh(g, new THREE.BoxGeometry(1.62, 1.18, 0.58), greenMat, 0, 1.24, 0);
    // Red cursed letter sticking out of slot 404!
    const letter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.22), new THREE.MeshBasicMaterial({ color: '#F43F5E' }));
    letter.position.set(0.24, 1.36, 0.34);
    letter.rotation.z = -0.14;
    g.add(letter);
    return g;
  }

  // Fallback textured crate (guaranteed zero untextured fallback!)
  const crateMat = pMat({ map: createWoodPlankTexture('#854D0E', '#422006', '#CA8A04') });
  addShadowMesh(g, new THREE.BoxGeometry(1.1, 1.1, 1.1), crateMat, 0, 0.55, 0);
  return g;
}

// ==================== 3. 写实城市道路与仙门立体基建 ====================

/** 写实悬臂式十字路口交通信号灯龙门架 */
export function buildTrafficSignalGantry3D(facingYaw = 0) {
  const g = new THREE.Group();
  const poleMat = pMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B') });
  const boxMat = pMat({ map: createMetalPixelTexture('#1E293B', '#475569', '#090D16') });
  const signTex = createNeonSignTexture('中心大道', '#1D4ED8', '#FFFFFF', false);

  addShadowMesh(g, new THREE.BoxGeometry(0.56, 0.28, 0.56), poleMat, 0, 0.14, 0);
  addShadowMesh(g, new THREE.CylinderGeometry(0.16, 0.22, 5.4, 8), poleMat, 0, 2.75, 0);
  addShadowMesh(g, new THREE.BoxGeometry(4.2, 0.18, 0.18), poleMat, 2.0, 5.15, 0);
  // Blue municipal street name road sign
  const roadSign = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.46, 0.10), pMat({ map: signTex }));
  roadSign.position.set(1.5, 4.65, 0.10);
  g.add(roadSign);
  // Horizontal 3-aspect traffic signal head
  addShadowMesh(g, new THREE.BoxGeometry(1.18, 0.42, 0.36), boxMat, 3.45, 5.12, 0.12);
  const cols = ['#EF4444', '#FACC15', '#22C55E'];
  cols.forEach((c, idx) => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.40, 8), new THREE.MeshBasicMaterial({ color: c }));
    lamp.rotation.x = Math.PI * 0.5;
    lamp.position.set(3.12 + idx * 0.33, 5.12, 0.14);
    g.add(lamp);
  });
  g.rotation.y = facingYaw;
  return g;
}

/** 写实城市港湾式玻璃公交候车亭（含顶棚、发光线路牌、候车长椅） */
export function buildBusShelter3D() {
  const g = new THREE.Group();
  const metalMat = pMat({ map: createMetalPixelTexture('#334155', '#94A3B8', '#0F172A') });
  const roofMat = pMat({ map: createMetalPixelTexture('#0284C7', '#7DD3FC', '#0C4A6E') });
  const woodMat = pMat({ map: createWoodPlankTexture('#854D0E', '#451A03', '#B45309') });
  const mapTex = createNeonSignTexture('BUS 24路 · 中心站', '#0C4A6E', '#FEF08A', false);

  for (const px of [-2.1, 2.1]) {
    addShadowMesh(g, new THREE.CylinderGeometry(0.10, 0.12, 2.55, 8), metalMat, px, 1.28, -0.55);
  }
  addShadowMesh(g, new THREE.BoxGeometry(4.8, 0.18, 1.75), roofMat, 0, 2.60, -0.10);
  // Illuminated transit route lightbox + glass back panel + wooden bench
  const adBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.85, 0.18), new THREE.MeshBasicMaterial({ map: mapTex }));
  adBox.position.set(1.25, 1.32, -0.55);
  g.add(adBox);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.85, 0.08),
    new THREE.MeshBasicMaterial({ color: '#BAE6FD', transparent: true, opacity: 0.32 })
  );
  glass.userData.skipNormalPass = true;
  glass.position.set(-0.75, 1.32, -0.55);
  g.add(glass);
  addShadowMesh(g, new THREE.BoxGeometry(2.2, 0.12, 0.52), woodMat, -0.75, 0.52, -0.22);
  addShadowMesh(g, new THREE.BoxGeometry(0.12, 0.48, 0.44), metalMat, -1.65, 0.24, -0.22);
  addShadowMesh(g, new THREE.BoxGeometry(0.12, 0.48, 0.44), metalMat, 0.15, 0.24, -0.22);
  return g;
}

/** 立体汉白玉 / 青石拱桥（取代过去画在地上的 2D 纸片桥！） */
export function buildArchedBridge3D(wMeters = 5.8, dMeters = 4.2, style = 'jade') {
  const g = new THREE.Group();
  const isJade = style === 'jade';
  const deckMat = pMat({
    map: isJade
      ? createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF', 2, 2)
      : createWoodPlankTexture('#523728', '#2E1C12', '#78503A', 2, 2),
  });
  const postMat = pMat({
    map: isJade
      ? createCarvedStoneTexture('#F8FAFC', '#94A3B8', '#FFFFFF')
      : createMetalPixelTexture('#334155', '#64748B', '#0F172A'),
  });
  const goldMat = pMat({ map: createMetalPixelTexture('#EAB308', '#FEF08A', '#854D0E') });

  // Stepped low-arch deck (3 segments so characters appear seamlessly walking over the bridge!)
  addShadowMesh(g, new THREE.BoxGeometry(wMeters * 0.52, 0.26, dMeters), deckMat, 0, 0.16, 0);
  addShadowMesh(g, new THREE.BoxGeometry(wMeters * 0.28, 0.20, dMeters), deckMat, -wMeters * 0.37, 0.10, 0, 0, 0, 0.08);
  addShadowMesh(g, new THREE.BoxGeometry(wMeters * 0.28, 0.20, dMeters), deckMat, wMeters * 0.37, 0.10, 0, 0, 0, -0.08);

  // Twin carved bridge balustrades along North & South edges (leaving East-West path wide open!)
  for (const rz of [-dMeters * 0.46, dMeters * 0.46]) {
    addShadowMesh(g, new THREE.BoxGeometry(wMeters, 0.14, 0.16), postMat, 0, 0.78, rz);
    addShadowMesh(g, new THREE.BoxGeometry(wMeters, 0.10, 0.14), postMat, 0, 0.44, rz);
    for (let i = 0; i <= 4; i++) {
      const px = -wMeters * 0.46 + (i / 4) * (wMeters * 0.92);
      addShadowMesh(g, new THREE.BoxGeometry(0.22, 0.92, 0.22), postMat, px, 0.48, rz);
      if (isJade) {
        addShadowMesh(g, new THREE.SphereGeometry(0.14, 6, 6), goldMat, px, 1.02, rz);
      }
    }
  }
  return g;
}

/** 立体飞檐牌坊 / 门楼（横向或纵向跨路门楼） */
export function buildGrandArchway3D(spanM = 7.4, sceneId = 'ep01_dragon_king', label = '青云仙宗', yaw = 0) {
  const g = new THREE.Group();
  const isXianxia = sceneId === 'ep02_cultivation_sys';
  const isHorror = sceneId === 'ep03_rule_horror';
  const pilMat = pMat({
    map: isXianxia
      ? createWoodPlankTexture('#991B1B', '#581313', '#DC2626')
      : createCarvedStoneTexture(isHorror ? '#475569' : '#64748B', '#1E293B', '#CBD5E1'),
  });
  const baseMat = pMat({ map: createCarvedStoneTexture('#E2E8F0', '#64748B', '#FFFFFF') });
  const roofMat = pMat({
    map: isXianxia
      ? createPagodaRoofTexture('#0F766E', '#5EEAD4')
      : createPagodaRoofTexture(isHorror ? '#881337' : '#991B1B', isHorror ? '#FB7185' : '#FACC15'),
  });

  const half = spanM * 0.5;
  for (const px of [-half, half]) {
    addShadowMesh(g, new THREE.BoxGeometry(1.12, 0.58, 1.12), baseMat, px, 0.29, 0);
    addShadowMesh(g, new THREE.CylinderGeometry(0.30, 0.35, 4.65, 8), pilMat, px, 2.62, 0);
  }
  // Overhead lintel beam + glazed eaves + camera-tilted high frieze plaque so eaves NEVER block lettering!
  addShadowMesh(g, new THREE.BoxGeometry(spanM + 1.8, 0.44, 0.72), pilMat, 0, 4.65, 0);
  addShadowMesh(g, new THREE.BoxGeometry(spanM + 2.6, 0.44, 1.38), roofMat, 0, 5.10, 0);
  const signTex = createNeonSignTexture(
    label,
    isXianxia ? '#0F172A' : (isHorror ? '#4C0519' : '#7F1D1D'),
    isXianxia ? '#5EEAD4' : (isHorror ? '#FB7185' : '#FDE047'),
    false
  );
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.96, 0.24), new THREE.MeshBasicMaterial({ map: signTex }));
  plaque.position.set(0, 5.56, 0.48);
  plaque.rotation.x = -0.24;
  g.add(plaque);
  g.rotation.y = yaw;
  return g;
}

/** 公园木质长椅 + 分类垃圾桶组合 */
export function buildBenchAndBin3D() {
  const g = new THREE.Group();
  const woodMat = pMat({ map: createWoodPlankTexture('#854D0E', '#451A03', '#B45309') });
  const ironMat = pMat({ map: createMetalPixelTexture('#1E293B', '#64748B', '#090D16') });
  const binMat = pMat({ map: createMetalPixelTexture('#059669', '#6EE7B7', '#064E3B') });

  addShadowMesh(g, new THREE.BoxGeometry(2.1, 0.12, 0.56), woodMat, 0, 0.48, 0);
  addShadowMesh(g, new THREE.BoxGeometry(2.1, 0.52, 0.10), woodMat, 0, 0.80, -0.24, -0.14, 0, 0);
  for (const lx of [-0.82, 0.82]) {
    addShadowMesh(g, new THREE.BoxGeometry(0.12, 0.48, 0.54), ironMat, lx, 0.24, 0);
  }
  addShadowMesh(g, new THREE.CylinderGeometry(0.24, 0.20, 0.76, 8), binMat, 1.48, 0.38, 0);
  addShadowMesh(g, new THREE.CylinderGeometry(0.26, 0.26, 0.12, 8), ironMat, 1.48, 0.80, 0);
  return g;
}

// ==================== 4. 修仙世界 5 大 8向 2D 像素奇珍异兽 / 妖兽 (Beasts 2D Pixel Billboard) ====================

export function buildXianxiaBeast3D(kind = 'spirit_dragon', spec = null) {
  const isAzureDragon = kind === 'spirit_dragon' && spec?.id === 'bst_dragon_2';
  const customColors = isAzureDragon
    ? { primary: '#0EA5E9', secondary: '#0369A1', accent: '#A5F3FC', trim: '#FEF08A', glow: '#38BDF8' }
    : null;
  const scaleMap = {
    spirit_qilin: 1.04,
    spirit_crane: 1.02,
    spirit_fox: 1.06,
    spirit_dragon: 1.12,
    spirit_turtle: 1.10,
  };
  const group = buildPixelMountOrBeastGroup(THREE, kind, {
    scale: scaleMap[kind] || 1.05,
    customColors,
    initialYaw: (spec?.x || 0) * 0.13,
  });
  if (group.userData?.billboard && group.userData?.mat?.map) {
    group.userData.billboard.customDepthMaterial = getAlphaCutoutDepthMaterial(group.userData.mat.map, 0.3);
  }
  return group;
}

export function animateXianxiaBeast3D(group, cr, steppedT) {
  const vx = cr?.vx || 0;
  const vy = cr?.vy || 0;
  const spd = Math.hypot(vx, vy);
  animatePixelMountOrBeastGroup(group, steppedT + (cr?.phase || 0), {
    moving: spd > 12,
    speed: spd,
    vx,
    vy,
    sprinting: (cr?.excitedTimer || 0) > 0 || spd > 150,
  });
  if (group?.userData?.billboard && group.userData?.mat?.map) {
    group.userData.billboard.customDepthMaterial = getAlphaCutoutDepthMaterial(group.userData.mat.map, 0.3);
  }
}

export function animateCagedCreature3D(node, steppedT, player = null) {
  const near = player ? Math.hypot((player.x || 0) - node.worldX, (player.y || 0) - node.worldY) < 185 : false;
  if (node.kind === 'caged_beast') {
    animatePixelMountOrBeastGroup(node.mesh, steppedT + (node.phase || 0), {
      moving: near,
      speed: near ? 95 : 0,
      vx: near ? Math.cos(steppedT * 2.2) * 60 : 0,
      vy: near ? Math.sin(steppedT * 2.2) * 40 : 0,
      sprinting: near,
    });
  } else {
    animateCritter3D(node.mesh, { vx: 0, vy: 0, phase: node.phase, excitedTimer: near ? 1.0 : 0 }, steppedT);
  }
}

// ==================== 5. 修仙世界 5 大 3D 奇珍异宝 (Treasures 3D) ====================

export function buildXianxiaTreasure3D(style = 'immortal_gourd', colorHex = '#5EEAD4') {
  const g = new THREE.Group();
  const stoneMat = pMat({ map: createCarvedStoneTexture('#E2E8F0', '#64748B', '#FFFFFF') });
  const goldMat = pMat({ map: createMetalPixelTexture('#EAB308', '#FEF08A', '#854D0E') });
  const jadeMat = pMat({
    map: createCarvedStoneTexture(colorHex, '#0F766E', '#F0FDFA'),
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.48,
  });

  // Carved Lotus Jade Pedestal Base
  addShadowMesh(g, new THREE.CylinderGeometry(0.86, 1.04, 0.28, 8), stoneMat, 0, 0.14, 0);
  addShadowMesh(g, new THREE.CylinderGeometry(0.58, 0.72, 0.44, 8), stoneMat, 0, 0.48, 0);
  addShadowMesh(g, new THREE.CylinderGeometry(0.72, 0.56, 0.18, 8), goldMat, 0, 0.76, 0);

  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({ map: glowTex(), color: colorHex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  halo.userData.skipNormalPass = true;
  halo.rotation.x = -Math.PI * 0.5;
  halo.position.y = 0.05;
  g.add(halo);

  // Floating rotating relic Group
  const relic = new THREE.Group();
  relic.position.y = 1.85;

  if (style === 'immortal_gourd') {
    // 混元紫金仙葫芦
    const gourdGroup = new THREE.Group();
    gourdGroup.rotation.z = 0.28;
    addShadowMesh(gourdGroup, new THREE.SphereGeometry(0.52, 10, 8), goldMat, 0, -0.24, 0);
    addShadowMesh(gourdGroup, new THREE.CylinderGeometry(0.20, 0.24, 0.26, 8), jadeMat, 0, 0.20, 0);
    addShadowMesh(gourdGroup, new THREE.SphereGeometry(0.36, 10, 8), goldMat, 0, 0.50, 0);
    addShadowMesh(gourdGroup, new THREE.CylinderGeometry(0.10, 0.12, 0.24, 6), jadeMat, 0, 0.88, 0);
    const tassel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.12), new THREE.MeshBasicMaterial({ color: '#F43F5E' }));
    tassel.position.set(0.26, 0.08, 0);
    gourdGroup.add(tassel);
    relic.add(gourdGroup);
  } else if (style === 'linglong_pagoda') {
    // 七宝玲珑浮屠塔
    const rMat = pMat({ map: createPagodaRoofTexture('#0F766E', '#5EEAD4') });
    for (let t = 0; t < 4; t++) {
      const s = 1 - t * 0.18;
      addShadowMesh(relic, new THREE.BoxGeometry(0.76 * s, 0.34, 0.76 * s), goldMat, 0, -0.45 + t * 0.44, 0);
      addShadowMesh(relic, new THREE.ConeGeometry(0.72 * s, 0.26, 6), rMat, 0, -0.20 + t * 0.44, 0);
    }
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    spire.position.y = 1.32;
    relic.add(spire);
  } else if (style === 'sword_array' || style === 'spirit_sword') {
    // 诛仙七星飞剑阵
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.62;
      const sw = new THREE.Group();
      const col = i === 0 ? '#FEF08A' : '#38BDF8';
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, i === 0 ? 1.56 : 1.18, 0.05), new THREE.MeshBasicMaterial({ color: col }));
      sw.add(blade);
      addShadowMesh(sw, new THREE.BoxGeometry(0.32, 0.08, 0.10), goldMat, 0, i === 0 ? 0.56 : 0.42, 0);
      sw.position.set(Math.cos(a) * r, i === 0 ? 0.22 : -0.05, Math.sin(a) * r);
      relic.add(sw);
    }
  } else if (style === 'spirit_lotus') {
    // 瑶池九品紫金莲
    const petalMat = pMat({
      map: createBeastScaleTexture('#EC4899', '#FCE7F3', '#9D174D'),
      emissive: new THREE.Color('#F472B6'),
      emissiveIntensity: 0.55,
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    relic.add(core);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pet = addShadowMesh(relic, new THREE.ConeGeometry(0.22, 0.68, 4), petalMat, Math.cos(a) * 0.38, 0.06, Math.sin(a) * 0.38);
      pet.rotation.z = -Math.cos(a) * 0.65;
      pet.rotation.x = Math.sin(a) * 0.65;
    }
  } else {
    // 山河社稷灵玉璧 (jade_disc / gold_talisman)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.16, 8, 16), jadeMat);
    ring.castShadow = true;
    relic.add(ring);
    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
    relic.add(inner);
  }

  // 3 Orbiting pixel spirit motes around relic
  for (let m = 0; m < 3; m++) {
    const a = (m / 3) * Math.PI * 2;
    const mote = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
    mote.position.set(Math.cos(a) * 0.92, (m - 1) * 0.24, Math.sin(a) * 0.92);
    relic.add(mote);
  }

  g.add(relic);
  g.userData.relic = relic;
  return g;
}
