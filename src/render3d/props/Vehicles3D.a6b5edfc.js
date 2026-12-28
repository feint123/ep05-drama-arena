/**
 * Vehicles3D — 精细多部件 3D 载具模型构建器（汽车 / 外卖电驴 / 自行车）
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  createMetalPixelTexture,
  createFabricPixelTexture,
  createNeonSignTexture,
  createCarBodyPixelTexture,
  createCarCabinPixelTexture,
  createMasonrySideTexture,
} from '../HD2DTextures.e67b1d15.js';
import { coneTex, pMat, addShadowMesh } from './propMeshHelpers.578737dc.js';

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

