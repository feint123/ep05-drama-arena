/**
 * BespokeHeroLandmarks3D — 【云海天穹 · 黄金环岛】360° 可破坏体素海堤、放射体素摩天地标群、万层通天体素巨塔与体素环岛游轮构建器
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { pixelMat } from '../PixelArtMaterial3D.d8230da1.js';
import {
  getShanghaiHydrationGeneration,
} from '../models/BlenderShanghaiLandmarks3D.75f71b85.js';
import {
  ISLAND_CENTER_X,
  ISLAND_CENTER_Y,
  R_CITY_APRON_EDGE,
  R_CITADEL_PLAZA,
  R_RING_ROAD_INNER,
  isPointOnCircularIslandRoad,
} from '../../data/circularIslandGeography.b73d6b15.js';
import { populateSelfConsistentShanghaiProps3D } from './ShanghaiSelfConsistentPCG3D.7287d06e.js';
import {
  getYunhaiMegaLandmarkSpecs,
  buildAllYunhaiProceduralLandmarks3D,
} from './ProceduralLandmarkAssembler3D.d2a828f3.js';
import {
  getActiveVoxelProps,
  buildVoxelVesselGroup,
} from './VoxelWorldProps3D.5aafc494.js';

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
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.75 * scale, 0.42 * scale, 0.75 * scale), bodyMat);
    m.position.set(px * scale, py * scale, pz * scale);
    m.scale.set(sx, sy, sz);
    m.userData.skipNormalPass = true;
    cloud.add(m);
  }
  const ring = new THREE.Mesh(new THREE.BoxGeometry(1.4 * scale, 0.08 * scale, 1.4 * scale), goldTrim);
  ring.position.y = 0.08 * scale;
  ring.userData.skipNormalPass = true;
  cloud.add(ring);
  return cloud;
}

function buildCircularIslandLandmarks3D(container, { blueprint, animatedNodes, staticLightNodes, voxelProps }) {
  const genId = getShanghaiHydrationGeneration();
  const vp = voxelProps || getActiveVoxelProps();

  // 1. Assemble 8 Ring-4 Radial Voxel Guardian Skyscrapers + 1 Center 10,000-Floor Voxel Citadel Spire
  const citySeed = blueprint?.citySeed || 2026888;
  buildAllYunhaiProceduralLandmarks3D(container, {
    citySeed,
    generationId: genId,
    animatedNodes,
  });

  // 2. 360° Circular Seawall Destructible Voxel Granite Balustrades & Heritage Globe Lamps
  const seawallSegs = 96;
  for (let i = 0; i < seawallSegs; i++) {
    const theta = (i / seawallSegs) * Math.PI * 2;
    const xPx = ISLAND_CENTER_X + Math.cos(theta) * (R_CITY_APRON_EDGE - 10);
    const yPx = ISLAND_CENTER_Y + Math.sin(theta) * (R_CITY_APRON_EDGE - 10);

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

    const tangentYaw = -theta;
    if (vp) {
      vp.addProp('Prop_BundBalustrade', xPx, yPx, {
        rotationY: tangentYaw,
        scaleVec: [1.0, 1.0, 1.32],
      });
      if (i % 3 === 1) {
        const lx = ISLAND_CENTER_X + Math.cos(theta) * (R_CITY_APRON_EDGE - 42);
        const ly = ISLAND_CENTER_Y + Math.sin(theta) * (R_CITY_APRON_EDGE - 42);
        vp.addProp('Prop_BundGlobeLamp', lx, ly, { scale: 0.96 });
      }
    }
  }

  // 3. Inner Emerald Citadel Park Destructible Voxel Trees, Willows & Golden Lanterns
  if (vp) {
    for (let k = 0; k < 16; k++) {
      const theta = (k / 16) * Math.PI * 2 + 0.196;
      const tx = ISLAND_CENTER_X + Math.cos(theta) * (R_CITADEL_PLAZA + 54);
      const ty = ISLAND_CENTER_Y + Math.sin(theta) * (R_CITADEL_PLAZA + 54);
      if (isPointOnCircularIslandRoad(tx, ty, 32)) continue;
      vp.addProp(k % 2 === 0 ? 'Prop_StreetTree' : 'Prop_YuyuanLantern', tx, ty, {
        rotationY: -theta,
        scale: k % 2 === 0 ? 0.98 : 1.06,
      });
    }

    for (let k = 0; k < 24; k++) {
      const theta = (k / 24) * Math.PI * 2;
      const tx = ISLAND_CENTER_X + Math.cos(theta) * (R_RING_ROAD_INNER - 112);
      const ty = ISLAND_CENTER_Y + Math.sin(theta) * (R_RING_ROAD_INNER - 112);
      if (isPointOnCircularIslandRoad(tx, ty, 36)) continue;
      vp.addProp(k % 4 === 0 ? 'Prop_ShanghaiWillowTree' : 'Prop_StreetTree', tx, ty, {
        rotationY: k * 0.8,
        scale: 1.0,
      });
    }
  }

  // 4. Offshore 360° Voxel Luxury Cruise Ships & Speed Launches orbiting the Golden Island!
  const cruiseConfigs = [
    { asset: 'Vehicle_HuangpuCruise', radiusPx: 3690, angle: 0.35, omega: 0.045, scale: 1.18, name: 'IslandCruiseA' },
    { asset: 'Vehicle_HuangpuCruise', radiusPx: 3720, angle: 3.49, omega: 0.045, scale: 1.14, name: 'IslandCruiseB' },
    { asset: 'Vehicle_RiverLaunch', radiusPx: 3530, angle: 1.85, omega: -0.082, scale: 1.08, name: 'IslandLaunchA' },
    { asset: 'Vehicle_RiverLaunch', radiusPx: 3545, angle: 4.95, omega: -0.082, scale: 1.08, name: 'IslandLaunchB' },
  ];
  for (const cfg of cruiseConfigs) {
    const sx = ISLAND_CENTER_X + Math.cos(cfg.angle) * cfg.radiusPx;
    const sy = ISLAND_CENTER_Y + Math.sin(cfg.angle) * cfg.radiusPx;
    const dirSign = cfg.omega >= 0 ? 1 : -1;
    const tx = -Math.sin(cfg.angle) * dirSign;
    const tz = Math.cos(cfg.angle) * dirSign;
    const yaw = Math.atan2(tx, tz);
    const ship = buildVoxelVesselGroup(cfg.asset, { scale: cfg.scale });
    ship.position.set(to3D(sx), 0.05, to3D(sy));
    ship.rotation.y = yaw;
    ship.name = cfg.name;
    ship.userData.dynamicNode = true;
    container.add(ship);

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

  // 5. Self-Consistent Circular Ring Destructible Voxel Street Furniture
  populateSelfConsistentShanghaiProps3D(container, { blueprint, genId, voxelProps: vp });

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
  voxelProps = null,
} = {}) {
  const container = new THREE.Group();
  container.name = 'BespokeLandmarksAndDiegeticBorders3D';

  buildCircularIslandLandmarks3D(container, { blueprint, animatedNodes, staticLightNodes, voxelProps });

  worldGroup.add(container);
  return container;
}
