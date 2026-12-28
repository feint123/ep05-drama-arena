/**
 * StreetInfraAndXianxia3D — 城市道路/仙门立体基建、修仙 8 向 2D 异兽与悬浮奇珍异宝
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { getAlphaCutoutDepthMaterial } from '../PixelArtMaterial3D.18ff8549.js';
import {
  createWoodPlankTexture,
  createMetalPixelTexture,
  createCarvedStoneTexture,
  createBeastScaleTexture,
  createPagodaRoofTexture,
  createNeonSignTexture,
} from '../HD2DTextures.e67b1d15.js';
import {
  buildPixelMountOrBeastGroup,
  animatePixelMountOrBeastGroup,
} from '../../render/ProceduralPixelMountBeastRig.f09f883d.js';
import { animateCritter3D } from '../Critters3D.55ea5e8e.js';
import { glowTex, pMat, addShadowMesh } from './propMeshHelpers.578737dc.js';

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
