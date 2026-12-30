/**
 * WorldLandmarksAndHorizons3D — V38 三大剧本中央地标、远景天际线与沉浸式氛围粒子（晴空金辉烟火 / 仙气云海丁达尔 / 怪谈阴雾）
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  createPagodaRoofTexture,
  createSkyscraperTexture,
  createWaterfallTexture,
  createCelestialFormationRingTexture,
  createCarvedStoneTexture,
  createMetalPixelTexture,
  createNeonSignTexture,
  createVolumetricCloudMistTexture,
  createTyndallShaftTexture,
  createPixelSmokePuffTexture,
} from '../HD2DTextures.8b95352e.js';
import { pixelMat } from '../PixelArtMaterial3D.d8230da1.js';
import { createGradientBackdrop } from './WorldFloorCanvas3D.6662b57d.js';

const PX_PER_UNIT = 32;
function to3DX(px) { return px / PX_PER_UNIT; }
function to3DZ(py) { return py / PX_PER_UNIT; }
function toonMat(opts = {}) { return pixelMat(opts); }

export function buildUrbanParkFountain3D(worldGroup) {
  const g = new THREE.Group();
  const stoneMat = toonMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
  const waterMat = new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.78 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.55, 0.48, 12), stoneMat);
  rim.position.y = 0.24;
  rim.castShadow = true;
  rim.receiveShadow = true;
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.42, 12), waterMat);
  pool.userData.skipNormalPass = true;
  pool.position.y = 0.30;
  const tier = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.45, 8), stoneMat);
  tier.position.y = 0.85;
  tier.castShadow = true;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.55, 0.32, 10), stoneMat);
  bowl.position.y = 1.52;
  const jet = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), new THREE.MeshBasicMaterial({ color: '#E0F2FE' }));
  jet.position.y = 2.05;
  g.add(rim, pool, tier, bowl, jet);
  g.position.set(to3DX(2928), 0, to3DZ(490));
  worldGroup.add(g);
  this.animatedNodes.push({ kind: 'spin_float', mesh: jet, baseY: 2.05, phase: 1.2 });
}

export function buildXianxiaCentralBaguaAltar3D(worldGroup, blueprint = null) {
  const cx = to3DX(2144);
  const cz = to3DZ(1720);
  const arenaPeak = (blueprint?.elevatedPlateaus3D || []).find((p) => p.id === 'peak_martial_arena');
  const elevM = ((arenaPeak?.heightPx ?? 88) / PX_PER_UNIT);
  const g = new THREE.Group();
  g.position.set(cx, elevM, cz);

  const jadeMat = toonMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
  const bronzeMat = toonMat({ map: createMetalPixelTexture('#D97706', '#FEF08A', '#78350F') });
  const darkJadeMat = toonMat({ map: createCarvedStoneTexture('#0F766E', '#115E59', '#5EEAD4') });

  const rimGeo = new THREE.RingGeometry(6.15, 6.62, 16);
  rimGeo.rotateX(-Math.PI * 0.5);
  const rimMesh = new THREE.Mesh(rimGeo, jadeMat);
  rimMesh.position.y = 0.012;
  rimMesh.userData.skipNormalPass = true;
  g.add(rimMesh);

  const layerSpecs = [
    { layer: 'outer', size: 12.3, y: 0.018, speed: 0.18, opacity: 0.92 },
    { layer: 'middle', size: 11.4, y: 0.026, speed: -0.32, opacity: 0.95 },
    { layer: 'core', size: 10.6, y: 0.034, speed: 0.48, opacity: 0.96 },
  ];
  for (const sp of layerSpecs) {
    const tex = createCelestialFormationRingTexture(sp.layer);
    const planeGeo = new THREE.PlaneGeometry(sp.size, sp.size);
    planeGeo.rotateX(-Math.PI * 0.5);
    const ringMesh = new THREE.Mesh(
      planeGeo,
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: sp.opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ringMesh.userData.skipNormalPass = true;
    ringMesh.position.y = sp.y;
    g.add(ringMesh);
    this.animatedNodes.push({ kind: 'formation_ring', mesh: ringMesh, speed: sp.speed });
  }

  const runeMat = new THREE.MeshBasicMaterial({ color: '#5EEAD4' });
  const goldGlowMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });
  const corners = [[-5.0, -5.0], [5.0, -5.0], [-5.0, 5.0], [5.0, 5.0]];
  corners.forEach(([ox, oz], idx) => {
    const stele = new THREE.Group();
    stele.position.set(ox, 0, oz);

    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 1.06), jadeMat);
    p1.position.y = 0.12;
    p1.castShadow = true;
    p1.receiveShadow = true;
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.84), darkJadeMat);
    p2.position.y = 0.36;
    p2.castShadow = true;

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.35, 0.38), jadeMat);
    body.position.y = 1.65;
    body.castShadow = true;
    const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.72, 0.42), runeMat);
    runeStrip.position.y = 1.68;
    runeStrip.userData.skipNormalPass = true;

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.52), bronzeMat);
    cap.position.y = 2.88;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.20), bronzeMat);
    guard.position.y = 3.24;
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.14), bronzeMat);
    hilt.position.y = 3.52;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldGlowMat);
    pommel.position.y = 3.84;
    pommel.userData.skipNormalPass = true;

    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), runeMat);
    orb.position.y = 4.38;
    orb.userData.skipNormalPass = true;

    stele.add(p1, p2, body, runeStrip, cap, guard, hilt, pommel, orb);
    stele.lookAt(0, 0, 0);
    g.add(stele);
    this.animatedNodes.push({ kind: 'spin_float', mesh: orb, baseY: 4.38, phase: idx * 1.57 });
  });

  const bladeMat = new THREE.MeshBasicMaterial({ color: '#BAE6FD' });
  const coreBladeMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  for (let s = 0; s < 8; s++) {
    const sw = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.32, 0.05), bladeMat);
    const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.18, 0.07), coreBladeMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.10), bronzeMat);
    guard.position.y = 0.52;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.09), bronzeMat);
    grip.position.y = 0.72;
    for (const part of [blade, bladeCore, guard, grip]) part.userData.skipNormalPass = true;
    sw.add(blade, bladeCore, guard, grip);
    sw.rotation.z = 0.22;
    g.add(sw);
    this.animatedNodes.push({
      kind: 'orbit_sword',
      mesh: sw,
      radius: 5.15,
      baseY: 4.25,
      angleOffset: (s / 8) * Math.PI * 2,
      speed: 0.62,
    });
  }

  worldGroup.add(g);
}

export function buildHorrorCentralClockMonument3D(worldGroup) {
  const g = new THREE.Group();
  const stoneMat = toonMat({ map: createCarvedStoneTexture('#475569', '#1E293B', '#94A3B8', 2, 2) });
  const trimMat = toonMat({ map: createMetalPixelTexture('#881337', '#FB7185', '#1E293B') });
  const faceTex = createNeonSignTexture('04:04 禁行', '#4C0519', '#FB7185', false);

  const base1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 3.2), stoneMat);
  base1.position.y = 0.18;
  base1.castShadow = true;
  const base2 = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 2.3), trimMat);
  base2.position.y = 0.56;
  base2.castShadow = true;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.58, 4.3, 1.58), stoneMat);
  shaft.position.y = 2.85;
  shaft.castShadow = true;
  const pendWin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.85, 0.08), new THREE.MeshBasicMaterial({ color: '#F43F5E' }));
  pendWin.position.set(0, 2.75, 0.80);
  const clockBox = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.18, 1.96), trimMat);
  clockBox.position.y = 5.32;
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 0.92), new THREE.MeshBasicMaterial({ map: faceTex }));
  dial.position.set(0, 5.36, 1.02);
  dial.rotation.x = -0.16;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.55, 4), trimMat);
  spire.rotation.y = Math.PI * 0.25;
  spire.position.y = 6.68;
  g.add(base1, base2, shaft, pendWin, clockBox, dial, spire);
  g.position.set(to3DX(2160), 0, to3DZ(1560));
  worldGroup.add(g);
}

// ==================== DISTANT 3D HORIZONS (BATCHED & ATMOSPHERE-ALIGNED!) ====================

export function buildUrbanHorizon3D(worldGroup, W) {
  // Clean deep slate-blue twilight backdrop matching master Mini Shanghai diorama (no crude north box wall!)
  worldGroup.add(createGradientBackdrop([
    [0.0, '#1E364B'],
    [0.45, '#28455C'],
    [0.78, '#34536B'],
    [1.0, '#485A70'],
  ], this.ownedTextures, W * 0.5, 520, 140));
}

export function buildXianxiaHorizon3D(worldGroup, W) {
  worldGroup.add(createGradientBackdrop([
    [0.0, '#1B6B78'],
    [0.38, '#4EB5B8'],
    [0.74, '#B5F2EA'],
    [1.0, '#FFFBEB'],
  ], this.ownedTextures, W * 0.5, 420, 110));

  const wfTex = createWaterfallTexture();
  this.waterfallTextures.push(wfTex);
  this.ownedTextures.push(wfTex);
  const roofMat = toonMat({ map: createPagodaRoofTexture('#0D9488', '#5EEAD4') });
  const rockMat = toonMat({ map: createCarvedStoneTexture('#3E5C68', '#1F3440', '#84A8B3') });
  const grassMat = toonMat({ map: createCarvedStoneTexture('#1F8A65', '#134E3A', '#6EE7B7') });
  const wallMat = toonMat({ map: createCarvedStoneTexture('#F5EFE0', '#C5BCAB', '#FFFFFF') });

  for (let i = 0; i < 11; i++) {
    const ig = new THREE.Group();
    const ix = 4 + i * 15.0;
    const iy = 7.0 + (i % 3) * 2.8;
    const iz = -12.5 - (i % 3) * 5.2;
    const rad = 3.5 + (i % 3) * 1.15;

    const rock = new THREE.Mesh(new THREE.ConeGeometry(rad, rad * 2.1, 6), rockMat);
    rock.rotation.x = Math.PI;
    rock.position.y = -rad * 1.05;
    ig.add(rock);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.04, rad * 0.96, 0.55, 6), grassMat);
    cap.position.y = 0.25;
    ig.add(cap);

    const tiers = i % 2 === 0 ? 3 : 2;
    for (let t = 0; t < tiers; t++) {
      const s = 1 - t * 0.24;
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.4 * s, 1.1, 2.0 * s), wallMat);
      body.position.y = 1.0 + t * 1.45;
      ig.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1 * s, 0.75, 4), roofMat);
      roof.rotation.y = Math.PI * 0.25;
      roof.position.y = 1.85 + t * 1.45;
      ig.add(roof);
    }
    const wf = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 12.5),
      new THREE.MeshBasicMaterial({ map: wfTex, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
    );
    wf.userData.skipNormalPass = true;
    wf.position.set(rad * 0.42, -5.6, rad * 0.45);
    ig.add(wf);

    ig.position.set(ix, iy, iz);
    worldGroup.add(ig);
    this.animatedNodes.push({ kind: 'float_island', mesh: ig, baseY: iy, phase: i * 1.3 });
  }
}

export function buildHorrorHorizon3D(worldGroup, W) {
  worldGroup.add(createGradientBackdrop([
    [0.0, '#010206'],
    [0.54, '#050811'],
    [1.0, '#0D0B18'],
  ], this.ownedTextures, W * 0.5, 420, 110));

  // Eerie Crimson Blood Moon suspended in the abyssal void above the 404 Apartment & isolated Rift Dungeons
  const moonGroup = new THREE.Group();
  const moonCore = new THREE.Mesh(
    new THREE.SphereGeometry(4.6, 16, 16),
    new THREE.MeshBasicMaterial({ color: '#BE123C', fog: false })
  );
  const moonHalo = new THREE.Mesh(
    new THREE.SphereGeometry(6.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: '#881337', transparent: true, opacity: 0.22, fog: false })
  );
  moonGroup.add(moonHalo, moonCore);
  moonGroup.position.set(W * 0.5, 16.5, -26);
  worldGroup.add(moonGroup);
}

export function buildSecondaryPixelAmbience(worldGroup, sceneId, W, H) {
  const isXianxia = sceneId === 'ep02_cultivation_sys';
  const isHorror = sceneId === 'ep03_rule_horror';

  // ONLY Xianxia renders a rolling Celestial Cloud-Sea layer strictly BELOW elevated mountain peaks (`y = 0.14m & 0.48m`, 1:1 aspect tiling!)
  // Urban & Horror NEVER lay stretched mist planes across roads/floors (eliminating horizontal barcode streaks!)
  if (isXianxia) {
    const mistTexA = createVolumetricCloudMistTexture(10, 7);
    this.ownedTextures.push(mistTexA);
    const cloudSeaLow = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 48, H + 36),
      new THREE.MeshBasicMaterial({
        map: mistTexA,
        color: '#E6FFFA',
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      })
    );
    cloudSeaLow.userData.skipNormalPass = true;
    cloudSeaLow.rotation.x = -Math.PI * 0.5;
    cloudSeaLow.position.set(W * 0.5, 0.16, H * 0.5);
    worldGroup.add(cloudSeaLow);
    this.animatedNodes.push({ kind: 'volumetric_mist', tex: mistTexA, speedX: 0.012, speedY: 0.005 });

    const mistTexB = createVolumetricCloudMistTexture(8, 6);
    this.ownedTextures.push(mistTexB);
    const cloudSeaHigh = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 64, H + 48),
      new THREE.MeshBasicMaterial({
        map: mistTexB,
        color: '#99F6E4',
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );
    cloudSeaHigh.userData.skipNormalPass = true;
    cloudSeaHigh.rotation.x = -Math.PI * 0.5;
    cloudSeaHigh.position.set(W * 0.5, 0.52, H * 0.5);
    worldGroup.add(cloudSeaHigh);
    this.animatedNodes.push({ kind: 'volumetric_mist', tex: mistTexB, speedX: -0.009, speedY: 0.004 });
  }

  // Skip giant diagonal Tyndall shafts & floating smoke puffs in Mini Shanghai so architecture stays crisp!
  if (sceneId === 'ep01_dragon_king') return;

  const shaftTex = createTyndallShaftTexture();
  const shaftCol = isXianxia ? '#FEF08A' : isHorror ? '#E11D48' : '#FDE68A';
  const shaftMat = new THREE.MeshBasicMaterial({
    map: shaftTex,
    color: shaftCol,
    transparent: true,
    opacity: isXianxia ? 0.28 : isHorror ? 0.18 : 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shaftSpots = [
    [18, 16], [42, 24], [64, 18], [88, 22], [116, 17], [140, 26],
    [24, 58], [58, 44], [92, 60], [118, 56], [34, 92], [104, 88],
  ];
  for (let s = 0; s < shaftSpots.length; s++) {
    const [sx, sz] = shaftSpots[s];
    const sw = 4.6 + (s % 3) * 1.2;
    const sh = 14.5;
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), shaftMat);
    shaft.userData.skipNormalPass = true;
    shaft.position.set(sx, sh * 0.44, sz);
    shaft.rotation.z = -0.38;
    shaft.rotation.x = -0.22;
    worldGroup.add(shaft);
    this.animatedNodes.push({ kind: 'tyndall_shaft', mesh: shaft, baseX: sx, phase: s * 1.3 });
  }

  // Rising Pixel Cooking Steam (Urban Night-Market Stalls & BBQ Shops!), Alchemy Incense (Xianxia), or Subway Vents (Horror)!
  const puffTex = createPixelSmokePuffTexture();
  const steamMat = new THREE.MeshBasicMaterial({
    map: puffTex,
    color: isXianxia ? '#CCFBF1' : isHorror ? '#67E8F9' : '#FFFBEB',
    transparent: true,
    opacity: isUrbanScene(sceneId) ? 0.62 : 0.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const steamGeo = new THREE.PlaneGeometry(1.05, 1.05);
  steamGeo.userData.sharedGeo = true;
  const ventSpots = isXianxia
    ? [[11.2, 16.8], [23.1, 24.5], [53.8, 30.6], [66.2, 30.6], [101.8, 26.8], [139.5, 29.0]]
    : isHorror
      ? [[19.5, 9.2], [73.8, 77.5], [86.0, 9.2], [118.0, 19.5]]
      : [[9.06, 14.68], [20.31, 14.68], [32.50, 14.68], [19.5, 8.8], [29.5, 8.8], [86.0, 9.2]];
  for (let v = 0; v < ventSpots.length; v++) {
    const [vx, vz] = ventSpots[v];
    for (let k = 0; k < 3; k++) {
      const puff = new THREE.Mesh(steamGeo, steamMat);
      puff.userData.skipNormalPass = true;
      puff.rotation.x = -0.45;
      puff.position.set(vx, 1.5 + k * 0.85, vz);
      worldGroup.add(puff);
      this.animatedNodes.push({ kind: 'pixel_steam', mesh: puff, baseX: vx, baseY: 1.5, baseZ: vz, phase: v * 1.7 + k * 2.1 });
    }
  }
}

function isUrbanScene(sceneId) {
  return sceneId !== 'ep02_cultivation_sys' && sceneId !== 'ep03_rule_horror';
}
