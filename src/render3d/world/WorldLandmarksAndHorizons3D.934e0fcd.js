/**
 * WorldLandmarksAndHorizons3D — 三大剧本中央地标（喷泉/太极星盘剑阵/404钟楼）、远景天际线与次级体积雾氛围构建器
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
} from '../HD2DTextures.e67b1d15.js';
import { pixelMat } from '../PixelArtMaterial3D.18ff8549.js';
import { createGradientBackdrop } from './WorldFloorCanvas3D.46f0a16a.js';

const PX_PER_UNIT = 32;
function to3DX(px) { return px / PX_PER_UNIT; }
function to3DZ(py) { return py / PX_PER_UNIT; }
function toonMat(opts = {}) { return pixelMat(opts); }

// ==================== DISTRICT 3D LANDMARKS ====================

export function buildUrbanParkFountain3D(worldGroup) {
  const g = new THREE.Group();
  const stoneMat = toonMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
  const waterMat = new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.75 });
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

/**
 * V31 Redesigned Xianxia Central Formation: 【九霄太极星盘剑阵】
 * - Flush ground-inlaid triple counter-rotating 16px/m pixel-art celestial rune discs (y = 0.015..0.036m, ZERO leg clipping!)
 * - 4 Corner Sword-Steles at exact physical collider positions (2064 ± 160, 1560 ± 160 => cx ± 5.0m, cz ± 5.0m)
 * - 8 High-Altitude Orbiting Spirit Swords (y = 4.35m) circling above the square without ever clipping characters!
 */
export function buildXianxiaCentralBaguaAltar3D(worldGroup) {
  const cx = to3DX(2064);
  const cz = to3DZ(1560);
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);

  // 1. Flush Carved White-Jade Outer Rim (only 0.025m proud of ground so feet never sink!)
  const jadeMat = toonMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
  const bronzeMat = toonMat({ map: createMetalPixelTexture('#D97706', '#FEF08A', '#78350F') });
  const darkJadeMat = toonMat({ map: createCarvedStoneTexture('#0F766E', '#115E59', '#5EEAD4') });

  const rimGeo = new THREE.RingGeometry(6.15, 6.62, 16);
  rimGeo.rotateX(-Math.PI * 0.5);
  const rimMesh = new THREE.Mesh(rimGeo, jadeMat);
  rimMesh.position.y = 0.012;
  rimMesh.userData.skipNormalPass = true;
  g.add(rimMesh);

  // 2. Three Counter-Rotating 16px/m Pixel-Art Star-Compass & Bagua Rune Layers!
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

  // 3. Four Corner Physical Sword-Steles (四象镇阵剑碑) aligned 1:1 with SceneRenderer colliders (cx ± 5.0m, cz ± 5.0m)!
  const runeMat = new THREE.MeshBasicMaterial({ color: '#5EEAD4' });
  const goldGlowMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });
  const corners = [[-5.0, -5.0], [5.0, -5.0], [-5.0, 5.0], [5.0, 5.0]];
  corners.forEach(([ox, oz], idx) => {
    const stele = new THREE.Group();
    stele.position.set(ox, 0, oz);

    // Stepped Jade Pedestal (1.15m x 1.05m footprint matching w:40, h:36 collider!)
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 1.06), jadeMat);
    p1.position.y = 0.12;
    p1.castShadow = true;
    p1.receiveShadow = true;
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.84), darkJadeMat);
    p2.position.y = 0.36;
    p2.castShadow = true;

    // Carved Jade Tablet Body + Glowing Vertical Pixel Rune Inscription
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.35, 0.38), jadeMat);
    body.position.y = 1.65;
    body.castShadow = true;
    const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.72, 0.42), runeMat);
    runeStrip.position.y = 1.68;
    runeStrip.userData.skipNormalPass = true;

    // Bronze Sword-Guard Cap + Giant Ancient Sword Embedded Downward in Crown!
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.52), bronzeMat);
    cap.position.y = 2.88;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.20), bronzeMat);
    guard.position.y = 3.24;
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.14), bronzeMat);
    hilt.position.y = 3.52;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldGlowMat);
    pommel.position.y = 3.84;
    pommel.userData.skipNormalPass = true;

    // Floating Spirit Crystal hovering above each Sword-Stele
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), runeMat);
    orb.position.y = 4.38;
    orb.userData.skipNormalPass = true;

    stele.add(p1, p2, body, runeStrip, cap, guard, hilt, pommel, orb);
    // Slight inward yaw toward formation center
    stele.lookAt(0, 0, 0);
    g.add(stele);
    this.animatedNodes.push({ kind: 'spin_float', mesh: orb, baseY: 4.38, phase: idx * 1.57 });
  });

  // 4. Eight High-Altitude Orbiting Spirit Swords (九霄环阵飞剑 at y = 4.25m — overhead & majestic!)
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
  const stoneMat = toonMat({ map: createCarvedStoneTexture('#64748B', '#334155', '#CBD5E1', 2, 2) });
  const trimMat = toonMat({ map: createMetalPixelTexture('#881337', '#FB7185', '#334155') });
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
  const pendWin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.85, 0.08), new THREE.MeshBasicMaterial({ color: '#FACC15' }));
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

// ==================== DISTANT 3D HORIZONS ====================

export function buildUrbanHorizon3D(worldGroup, W) {
  worldGroup.add(createGradientBackdrop([
    [0.0, '#141230'],
    [0.35, '#4A255E'],
    [0.68, '#B84B4E'],
    [1.0, '#F59E56'],
  ], this.ownedTextures, W * 0.5, 340, 96));

  const winCols = ['#38BDF8', '#FDE047', '#F472B6', '#FDBA74', '#22D3EE'];
  const wallCols = ['#242246', '#1D1E3C', '#2E2954', '#1A1C36'];
  for (let i = 0; i < 40; i++) {
    const tw = 3.4 + (i % 4) * 1.1;
    const th = 13 + ((i * 7) % 16);
    const td = 3.4 + (i % 3) * 0.9;
    const tx = -12 + i * 4.6;
    const tz = -12 - (i % 4) * 4.2;
    const { map, emissiveMap } = createSkyscraperTexture(
      wallCols[i % wallCols.length],
      winCols[i % winCols.length],
      false
    );
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(tw, th, td),
      toonMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 0.9 })
    );
    tower.position.set(tx, th * 0.5 - 1, tz);
    worldGroup.add(tower);
  }

  const viaMat = toonMat({ map: createMetalPixelTexture('#27293D', '#475569', '#141625') });
  const viaDeck = new THREE.Mesh(new THREE.BoxGeometry(210, 0.55, 3.2), viaMat);
  viaDeck.position.set(W * 0.5, 4.2, -6.8);
  worldGroup.add(viaDeck);
  for (let px = -10; px <= 135; px += 10) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.4, 1.4), viaMat);
    pier.position.set(px, 2.0, -6.8);
    worldGroup.add(pier);
  }
  for (let c = 0; c < 14; c++) {
    const east = c % 2 === 0;
    const car = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.48, 0.65),
      new THREE.MeshBasicMaterial({ color: east ? '#FEF08A' : '#FB7185' })
    );
    car.position.set(-12 + c * 10.5, 4.75, east ? -6.1 : -7.5);
    worldGroup.add(car);
    this.animatedNodes.push({ kind: 'highway_car', mesh: car, dir: east ? 1 : -1, speed: 7.5 + (c % 3) * 2.2, maxX: 178 });
  }
}

export function buildXianxiaHorizon3D(worldGroup, W) {
  worldGroup.add(createGradientBackdrop([
    [0.0, '#0B2438'],
    [0.36, '#1E5B70'],
    [0.72, '#7DD3FC'],
    [1.0, '#F0F9FF'],
  ], this.ownedTextures, W * 0.5, 340, 96));

  const wfTex = createWaterfallTexture();
  this.waterfallTextures.push(wfTex);
  this.ownedTextures.push(wfTex);
  const roofMat = toonMat({ map: createPagodaRoofTexture('#0D9488', '#5EEAD4') });
  const rockMat = toonMat({ map: createCarvedStoneTexture('#475569', '#1E293B', '#94A3B8') });
  const grassMat = toonMat({ map: createCarvedStoneTexture('#16A34A', '#14532D', '#4ADE80') });
  const wallMat = toonMat({ map: createCarvedStoneTexture('#F5EFE0', '#C5BCAB', '#FFFFFF') });

  for (let i = 0; i < 13; i++) {
    const ig = new THREE.Group();
    const ix = 2 + i * 13.0;
    const iy = 6.2 + (i % 3) * 2.8;
    const iz = -10.5 - (i % 3) * 5.2;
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
      new THREE.PlaneGeometry(0.9, 12.0),
      new THREE.MeshBasicMaterial({ map: wfTex, transparent: true, opacity: 0.86, side: THREE.DoubleSide })
    );
    wf.userData.skipNormalPass = true;
    wf.position.set(rad * 0.42, -5.4, rad * 0.45);
    ig.add(wf);

    ig.position.set(ix, iy, iz);
    worldGroup.add(ig);
    this.animatedNodes.push({ kind: 'float_island', mesh: ig, baseY: iy, phase: i * 1.3 });
  }
}

export function buildHorrorHorizon3D(worldGroup, W) {
  worldGroup.add(createGradientBackdrop([
    [0.0, '#03050A'],
    [0.5, '#0F172A'],
    [1.0, '#1E1B2E'],
  ], this.ownedTextures, W * 0.5, 340, 96));

  const moonGroup = new THREE.Group();
  const moonCore = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: '#E11D48', fog: false })
  );
  moonGroup.add(moonCore);
  moonGroup.position.set(36, 13.0, -24);
  worldGroup.add(moonGroup);

  for (let i = 0; i < 24; i++) {
    const bx = -8 + i * 5.8;
    if (Math.abs(bx - 36) < 5.5) continue;
    const bw = 4.6 + (i % 3) * 1.2;
    const bh = 7.8 + ((i * 5) % 5.0);
    const { map, emissiveMap } = createSkyscraperTexture('#111827', '#E11D48', true);
    const blk = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, 4.2),
      toonMat({ map, emissive: new THREE.Color('#FFFFFF'), emissiveMap, emissiveIntensity: 1.0 })
    );
    blk.position.set(bx, bh * 0.5 - 0.5, -11.5 - (i % 3) * 3.8);
    worldGroup.add(blk);
  }

  const wheel = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.20, 6, 16), new THREE.MeshBasicMaterial({ color: '#475569' }));
  wheel.add(rim);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.82, 0.72),
      new THREE.MeshBasicMaterial({ color: k === 2 ? '#F43F5E' : k === 6 ? '#22D3EE' : '#1E293B' })
    );
    pod.position.set(Math.cos(a) * 5.6, Math.sin(a) * 5.6, 0);
    wheel.add(pod);
  }
  wheel.position.set(78, 9.5, -15);
  worldGroup.add(wheel);
  this.animatedNodes.push({ kind: 'ferris', mesh: wheel });
}

export function buildSecondaryPixelAmbience(worldGroup, sceneId, W, H) {
  const mistCol = sceneId === 'ep02_cultivation_sys'
    ? '#CCFBF1'
    : sceneId === 'ep03_rule_horror'
      ? '#9F1239'
      : '#FDE68A';
  const mistTexA = createVolumetricCloudMistTexture();
  this.ownedTextures.push(mistTexA);
  const mistPlaneLow = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 24, H + 16, 16, 12),
    new THREE.MeshBasicMaterial({
      map: mistTexA,
      color: mistCol,
      transparent: true,
      opacity: sceneId === 'ep02_cultivation_sys' ? 0.22 : 0.14,
      depthWrite: false,
    })
  );
  mistPlaneLow.userData.skipNormalPass = true;
  mistPlaneLow.rotation.x = -Math.PI * 0.5;
  mistPlaneLow.position.set(W * 0.5, 0.42, H * 0.5);
  worldGroup.add(mistPlaneLow);
  this.animatedNodes.push({ kind: 'volumetric_mist', tex: mistTexA, speedX: 0.015, speedY: 0.006 });

  const shaftTex = createTyndallShaftTexture();
  const shaftCol = sceneId === 'ep02_cultivation_sys'
    ? '#99F6E4'
    : sceneId === 'ep03_rule_horror'
      ? '#FB7185'
      : '#FCD34D';
  const shaftMat = new THREE.MeshBasicMaterial({
    map: shaftTex,
    color: shaftCol,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shaftSpots = [
    [18, 16], [42, 24], [62, 18], [88, 22], [106, 17],
    [24, 58], [58, 44], [92, 60], [108, 56],
  ];
  for (let s = 0; s < shaftSpots.length; s++) {
    const [sx, sz] = shaftSpots[s];
    const sw = 4.5 + (s % 3) * 1.2;
    const sh = 14.0;
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), shaftMat);
    shaft.userData.skipNormalPass = true;
    shaft.position.set(sx, sh * 0.44, sz);
    shaft.rotation.z = -0.38;
    shaft.rotation.x = -0.22;
    worldGroup.add(shaft);
    this.animatedNodes.push({ kind: 'tyndall_shaft', mesh: shaft, baseX: sx, phase: s * 1.3 });
  }

  const puffTex = createPixelSmokePuffTexture();
  const steamMat = new THREE.MeshBasicMaterial({
    map: puffTex,
    color: sceneId === 'ep02_cultivation_sys' ? '#CCFBF1' : '#E2E8F0',
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const steamGeo = new THREE.PlaneGeometry(1.15, 1.15);
  const ventSpots = sceneId === 'ep02_cultivation_sys'
    ? [[11.2, 16.8], [23.1, 16.8], [53.8, 30.6], [66.2, 30.6], [101.8, 26.8]]
    : [[19.5, 9.2], [29.5, 9.2], [86.0, 9.2], [103.0, 9.2]];
  for (let v = 0; v < ventSpots.length; v++) {
    const [vx, vz] = ventSpots[v];
    for (let k = 0; k < 3; k++) {
      const puff = new THREE.Mesh(steamGeo, steamMat);
      puff.userData.skipNormalPass = true;
      puff.rotation.x = -0.45;
      puff.position.set(vx, 1.6 + k * 0.85, vz);
      worldGroup.add(puff);
      this.animatedNodes.push({ kind: 'pixel_steam', mesh: puff, baseX: vx, baseY: 1.6, baseZ: vz, phase: v * 1.7 + k * 2.1 });
    }
  }
}

