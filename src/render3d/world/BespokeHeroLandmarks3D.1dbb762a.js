/**
 * BespokeHeroLandmarks3D — 【云海天穹 · 黄金环岛】360° 环形海堤、放射摩天地标群、万层通天巨塔与环岛游轮构建器
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { pixelMat } from '../PixelArtMaterial3D.d8230da1.js';
import { batchStaticMeshesInGroup } from '../StaticGeometryBatcher3D.a0273846.js';
import {
  mountShanghaiGlbAsset,
  getShanghaiHydrationGeneration,
} from '../models/BlenderShanghaiLandmarks3D.a09c58e2.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_CITY_APRON_EDGE,
  R_CITADEL_PLAZA,
  R_RING_ROAD_INNER,
  isPointOnCircularIslandRoad,
} from '../../data/circularIslandGeography.ed83dbb1.js';
import { populateSelfConsistentShanghaiProps3D } from './ShanghaiSelfConsistentPCG3D.0e87baca.js';
import {
  getYunhaiMegaLandmarkSpecs,
  buildAllYunhaiProceduralLandmarks3D,
} from './ProceduralLandmarkAssembler3D.e9f6d86e.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

export function getBespokeLandmarkSpecs() {
  return getYunhaiMegaLandmarkSpecs();
}

export function buildBespokeLandmarkColliders() {
  return getYunhaiMegaLandmarkSpecs().map((sp) => ({
    x: sp.x,
    y: sp.y,
    w: sp.colW,
    h: sp.colH,
    invisible: true,
    kind: 'bespoke_landmark',
    landmarkId: sp.id,
    hardnessTier: sp.hardnessTier || 5,
    isCentralTenThousandSpire: Boolean(sp.isCentralTenThousandSpire),
    billboardNorthPad: 18,
  }));
}

export function buildAuspiciousCloudMesh3D(scale = 1.0, glowHex = '#FEF08A') {
  const cloud = new THREE.Group();
  const bodyMat = pixelMat({
    color: '#F0FDFA',
    emissive: new THREE.Color('#5EEAD4'),
    emissiveIntensity: 0.36,
  });
  const goldTrim = new THREE.MeshBasicMaterial({ color: glowHex });
  const puffs = [
    [0, 0.22, 0, 1.25, 0.42, 0.88],
    [-0.72, 0.18, 0.08, 0.82, 0.36, 0.72],
    [0.74, 0.18, -0.06, 0.84, 0.36, 0.72],
  ];
  for (const [px, py, pz, sx, sy, sz] of puffs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 * scale, 0), bodyMat);
    m.position.set(px * scale, py * scale, pz * scale);
    m.scale.set(sx, sy, sz);
    m.userData.skipNormalPass = true;
    cloud.add(m);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78 * scale, 0.05 * scale, 6, 14), goldTrim);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = 0.08 * scale;
  ring.userData.skipNormalPass = true;
  cloud.add(ring);
  return cloud;
}

function buildCircularIslandLandmarks3D(container, { blueprint, animatedNodes, staticLightNodes }) {
  const genId = getShanghaiHydrationGeneration();

  // 1. Assemble 8 Ring-4 Radial Guardian Skyscrapers + 1 Center 10,000-Floor Citadel Spire (`yunhai_megakit.glb.data`)
  const citySeed = blueprint?.citySeed || 2026888;
  buildAllYunhaiProceduralLandmarks3D(container, {
    citySeed,
    generationId: genId,
    animatedNodes,
  });

  // 2. 360° Circular Seawall Granite Balustrades, Globe Lamps & Coastal Trees
  //    Leaves wide open beach stair/promenade entrances at all 8 radial avenues (k * 45°)!
  const seawallSegs = 96;
  for (let i = 0; i < seawallSegs; i++) {
    const theta = (i / seawallSegs) * Math.PI * 2;
    const xPx = ISLAND_CENTER_X + Math.cos(theta) * (R_CITY_APRON_EDGE - 10);
    const yPx = ISLAND_CENTER_Y + Math.sin(theta) * (R_CITY_APRON_EDGE - 10);

    // Leave clean gaps at the 8 radial beach entrances + South spawn promenade
    let nearRadialGate = false;
    for (let k = 0; k < 8; k++) {
      const gateAng = (k * Math.PI) / 4;
      const diff = Math.abs(Math.atan2(Math.sin(theta - gateAng), Math.cos(theta - gateAng)));
      if (diff < 0.075) {
        nearRadialGate = true;
        break;
      }
    }
    if (nearRadialGate) continue;

    // Tangent yaw along the circle
    const tangentYaw = -theta;
    mountShanghaiGlbAsset(container, 'Prop_BundBalustrade', {
      x: to3D(xPx),
      y: 0.10,
      z: to3D(yPx),
      rotationY: tangentYaw,
      scaleVec: [1.0, 1.0, 1.35],
      generationId: genId,
      castShadow: false,
    });

    if (i % 3 === 1) {
      const lx = ISLAND_CENTER_X + Math.cos(theta) * (R_CITY_APRON_EDGE - 42);
      const ly = ISLAND_CENTER_Y + Math.sin(theta) * (R_CITY_APRON_EDGE - 42);
      mountShanghaiGlbAsset(container, 'Prop_BundGlobeLamp', {
        x: to3D(lx),
        y: 0.10,
        z: to3D(ly),
        scale: 0.94,
        generationId: genId,
        castShadow: false,
      });
    }
  }

  // 3. Inner Emerald Citadel Park Manicured Trees & Golden Lanterns framing the 10,000-Floor Spire Plaza
  for (let k = 0; k < 16; k++) {
    const theta = (k / 16) * Math.PI * 2 + 0.196; // offset between radial avenues
    const tx = ISLAND_CENTER_X + Math.cos(theta) * (R_CITADEL_PLAZA + 54);
    const ty = ISLAND_CENTER_Y + Math.sin(theta) * (R_CITADEL_PLAZA + 54);
    if (isPointOnCircularIslandRoad(tx, ty, 32)) continue;
    mountShanghaiGlbAsset(container, k % 2 === 0 ? 'Prop_StreetTree' : 'Prop_YuyuanLantern', {
      x: to3D(tx),
      y: 0.10,
      z: to3D(ty),
      rotationY: -theta,
      scale: k % 2 === 0 ? 0.96 : 1.08,
      generationId: genId,
      castShadow: k % 2 === 0,
    });
  }

  for (let k = 0; k < 24; k++) {
    const theta = (k / 24) * Math.PI * 2;
    const tx = ISLAND_CENTER_X + Math.cos(theta) * (R_RING_ROAD_INNER - 112);
    const ty = ISLAND_CENTER_Y + Math.sin(theta) * (R_RING_ROAD_INNER - 112);
    if (isPointOnCircularIslandRoad(tx, ty, 36)) continue;
    mountShanghaiGlbAsset(container, k % 4 === 0 ? 'Prop_ShanghaiWillowTree' : 'Prop_StreetTree', {
      x: to3D(tx),
      y: 0.10,
      z: to3D(ty),
      rotationY: k * 0.8,
      scale: 0.98,
      generationId: genId,
      castShadow: true,
    });
  }

  // 4. Offshore 360° Luxury Cruise Ships & Speed Launches orbiting the Golden Island!
  const cruiseConfigs = [
    { asset: 'Vehicle_HuangpuCruise', radiusPx: 3690, angle: 0.35, omega: 0.045, scale: 1.22, trackLed: true, name: 'IslandCruiseA' },
    { asset: 'Vehicle_HuangpuCruise', radiusPx: 3720, angle: 3.49, omega: 0.045, scale: 1.18, trackLed: true, name: 'IslandCruiseB' },
    { asset: 'Vehicle_RiverLaunch', radiusPx: 3530, angle: 1.85, omega: -0.082, scale: 1.10, trackLed: false, name: 'IslandLaunchA' },
    { asset: 'Vehicle_RiverLaunch', radiusPx: 3545, angle: 4.95, omega: -0.082, scale: 1.10, trackLed: false, name: 'IslandLaunchB' },
  ];
  for (const cfg of cruiseConfigs) {
    const sx = ISLAND_CENTER_X + Math.cos(cfg.angle) * cfg.radiusPx;
    const sy = ISLAND_CENTER_Y + Math.sin(cfg.angle) * cfg.radiusPx;
    const dirSign = cfg.omega >= 0 ? 1 : -1;
    const tx = -Math.sin(cfg.angle) * dirSign;
    const tz = Math.cos(cfg.angle) * dirSign;
    const yaw = Math.atan2(tx, tz);
    const ship = mountShanghaiGlbAsset(container, cfg.asset, {
      x: to3D(sx),
      y: 0.05,
      z: to3D(sy),
      rotationY: yaw,
      scale: cfg.scale,
      generationId: genId,
      trackCruiseLed: cfg.trackLed,
    });
    ship.name = cfg.name;
    animatedNodes.push({
      kind: 'circular_ocean_cruise',
      mesh: ship,
      centerXM: to3D(ISLAND_CENTER_X),
      centerZM: to3D(ISLAND_CENTER_Y),
      radiusM: to3D(cfg.radiusPx),
      angle: cfg.angle,
      omega: cfg.omega,
      baseY: 0.05,
    });
  }

  // 5. Self-Consistent Circular Ring Street Furniture (Benches, Lamps, Shared Bikes, Hydrants, Kiosks)
  populateSelfConsistentShanghaiProps3D(container, { blueprint, genId });

  // 6. Dynamic PointLight anchors around the 10,000-Floor Citadel & Ring Gates
  staticLightNodes.push(
    { worldX: ISLAND_CENTER_X, worldY: ISLAND_CENTER_Y, x: to3D(ISLAND_CENTER_X), y: 6.5, z: to3D(ISLAND_CENTER_Y), color: '#FACC15', intensity: 2.55, distance: 26, score: 34 },
    { worldX: ISLAND_CENTER_X, worldY: ISLAND_CENTER_Y + 845, x: to3D(ISLAND_CENTER_X), y: 4.8, z: to3D(ISLAND_CENTER_Y + 845), color: '#38BDF8', intensity: 2.0, distance: 20, score: 26 },
    { worldX: ISLAND_CENTER_X, worldY: ISLAND_CENTER_Y - 845, x: to3D(ISLAND_CENTER_X), y: 4.8, z: to3D(ISLAND_CENTER_Y - 845), color: '#F472B6', intensity: 2.0, distance: 20, score: 26 },
    { worldX: ISLAND_CENTER_X + 845, worldY: ISLAND_CENTER_Y, x: to3D(ISLAND_CENTER_X + 845), y: 4.8, z: to3D(ISLAND_CENTER_Y), color: '#FFD28A', intensity: 1.95, distance: 20, score: 25 },
    { worldX: ISLAND_CENTER_X - 845, worldY: ISLAND_CENTER_Y, x: to3D(ISLAND_CENTER_X - 845), y: 4.8, z: to3D(ISLAND_CENTER_Y), color: '#5EEAD4', intensity: 1.95, distance: 20, score: 25 },
    { worldX: ISLAND_CENTER_X, worldY: ISLAND_CENTER_Y + 2765, x: to3D(ISLAND_CENTER_X), y: 3.6, z: to3D(ISLAND_CENTER_Y + 2765), color: '#FEF08A', intensity: 1.90, distance: 18, score: 24 }
  );
}

export function buildBespokeHeroLandmarksAndBorders3D(worldGroup, {
  blueprint = null,
  animatedNodes = [],
  staticLightNodes = [],
} = {}) {
  const container = new THREE.Group();
  container.name = 'BespokeLandmarksAndDiegeticBorders3D';

  buildCircularIslandLandmarks3D(container, { blueprint, animatedNodes, staticLightNodes });

  const dynSet = new Set();
  container.traverse((n) => {
    if (n.userData?.dynamicNode) dynSet.add(n);
  });
  batchStaticMeshesInGroup(container, dynSet);

  worldGroup.add(container);
  return container;
}
