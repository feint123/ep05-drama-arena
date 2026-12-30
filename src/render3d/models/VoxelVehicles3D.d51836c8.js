/**
 * VoxelVehicles3D — 【云海天穹 · 黄金环岛】100% 贪心网格 3D 超精细微体素载具与街头车流系统 (2.6cm 体素尺度)
 *
 * 将全岛所有轮式载具（都市轿车、出租车、闪送电驴、烈焰重机摩托、共享单车）彻底体素化：
 * - 独立旋转 3D 微体素车轮关节 (`Wheel_FL/FR/RL/RR` / `Wheel_F/R`) + 前叉转向关节 (`Steering`) + V 型双缸震动 (`Engine`)；
 * - 哑光做旧工业漆面（去玩具荧光感）+ 2.6cm 精细护板、避震器、后视镜、排气管与金属包边保温箱；
 * - 完整保留 `SaddleSocket` 骨骼世界坐标与 `hipToAnchorM`，与 2D 像素人物骑乘姿态严丝合缝，上下车 0.0% 尺寸跳变！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  createMicroVoxelBevelMaterial,
  buildRgbPaletteFromHexMap,
  createVoxelGridBuilder,
  bakeDenseVoxelGridToGeometry,
} from '../world/VoxelMicroShader3D.831c5370.js';

const V_PRIMARY = 1;
const V_SECONDARY = 2;
const V_ACCENT = 3;
const V_CHROME = 4;
const V_TIRE = 5;
const V_GLASS = 6;
const V_HEADLIGHT = 7;
const V_TAILLIGHT = 8;
const V_SADDLE = 9;
const V_GOLD = 10;
const V_WEATHERED = 11;

const _vehicleGeoCache = new Map();
const _desatColor = new THREE.Color();
const _desatHsl = { h: 0, s: 0, l: 0 };

/**
 * Converts bright cartoon hex paint into realistic matte weathered urban enamel/metal
 * so roadside scooters and bikes sit naturally on warm charcoal asphalt.
 */
function matteWeatheredHex(hex, maxSat = 0.38, minLum = 0.24, maxLum = 0.56) {
  _desatColor.set(hex || '#94A3B8');
  _desatColor.getHSL(_desatHsl);
  const s = Math.min(_desatHsl.s * 0.55, maxSat);
  const l = Math.max(minLum, Math.min(maxLum, _desatHsl.l * 0.86));
  _desatColor.setHSL(_desatHsl.h, s, l);
  return `#${_desatColor.getHexString()}`;
}

export function getVoxelVehicleMaterial() {
  return createMicroVoxelBevelMaterial({
    subDiv: 1.5,
    brickBond: false,
    roughness: 0.62,
    metalness: 0.26,
    envMapIntensity: 0.82,
    bevelStrength: 0.22,
    cacheKey: 'ep05_voxel_vehicles_matte_v2',
  });
}

function getVehiclePaletteRgb(spec) {
  const isScooter = spec.family === 'scooter';
  const isChopper = spec.family === 'chopper';
  const primaryHex = isScooter
    ? matteWeatheredHex(spec.primary || '#B88A3B', 0.36, 0.32, 0.50)
    : (isChopper
      ? matteWeatheredHex(spec.primary || '#8F3A32', 0.40, 0.24, 0.44)
      : matteWeatheredHex(spec.primary || '#7E8791', 0.34, 0.28, 0.54));
  const secondaryHex = matteWeatheredHex(spec.secondary || '#2A2E34', 0.14, 0.16, 0.28);
  const accentHex = matteWeatheredHex(spec.accent || '#4F6D7A', 0.28, 0.28, 0.48);

  return buildRgbPaletteFromHexMap({
    [V_PRIMARY]: primaryHex,
    [V_SECONDARY]: secondaryHex,
    [V_ACCENT]: accentHex,
    [V_CHROME]: '#ADB5BD',
    [V_TIRE]: '#1C1E22',
    [V_GLASS]: '#647C8C',
    [V_HEADLIGHT]: '#F2E5B8',
    [V_TAILLIGHT]: '#A83A32',
    [V_SADDLE]: '#4A3324',
    [V_GOLD]: '#B58934',
    [V_WEATHERED]: '#5E6268',
  }, 13);
}

function bakePartGeo(cacheKey, nx, ny, nz, buildFn, paletteRgb, off = {}) {
  if (_vehicleGeoCache.has(cacheKey)) return _vehicleGeoCache.get(cacheKey);
  const g = createVoxelGridBuilder(nx, ny, nz);
  buildFn(g);
  const geo = bakeDenseVoxelGridToGeometry(nx, ny, nz, g.cells, paletteRgb, {
    voxOffX: off.x ?? (-nx * 0.5),
    voxOffY: off.y ?? 0,
    voxOffZ: off.z ?? (-nz * 0.5),
  });
  _vehicleGeoCache.set(cacheKey, geo);
  return geo;
}

function buildVoxelWheelGeo(radiusVox, thickVox, paletteKey, paletteRgb) {
  const d = radiusVox * 2 + 1;
  return bakePartGeo(`wheel_v2_${radiusVox}_${thickVox}_${paletteKey}`, d, d, thickVox, (g) => {
    for (let z = 0; z < thickVox; z++) {
      for (let y = 0; y < d; y++) {
        for (let x = 0; x < d; x++) {
          const dx = x - radiusVox;
          const dy = y - radiusVox;
          const r2 = dx * dx + dy * dy;
          if (r2 <= radiusVox * radiusVox + 0.5) {
            const isInnerRim = r2 <= Math.max(3, (radiusVox * 0.56) ** 2);
            const isCenterAxle = r2 <= 2.2;
            const isSpoke = isInnerRim && (Math.abs(dx) <= 0.6 || Math.abs(dy) <= 0.6);
            if (isCenterAxle) {
              g.set(x, y, z, V_CHROME);
            } else if (isInnerRim && (z === 0 || z === thickVox - 1)) {
              g.set(x, y, z, isSpoke ? V_CHROME : V_WEATHERED);
            } else if (!isInnerRim || z > 0 && z < thickVox - 1) {
              g.set(x, y, z, V_TIRE);
            }
          }
        }
      }
    }
  }, paletteRgb, { x: -d * 0.5, y: -d * 0.5, z: -thickVox * 0.5 });
}

/**
 * Synchronously hydrates a `BlenderMounts3D` vehicle group (`car`, `scooter`, `chopper`, `bicycle`)
 * with 100% 3D greedy-meshed ultra-fine micro-voxel parts (`+X` forward, `+Y` up, `+Z` right).
 */
export function hydrateVoxelVehicleMountInstance(group) {
  const ud = group?.userData;
  if (!ud || ud.hydrated) return false;
  const fam = ud.spec?.family;
  if (fam !== 'car' && fam !== 'scooter' && fam !== 'chopper' && fam !== 'bicycle') {
    return false;
  }

  const spec = ud.spec;
  const palKey = `v2_${fam}_${spec.primary}|${spec.secondary}|${spec.accent}|${spec.isTaxi ? 1 : 0}`;
  const palRgb = getVehiclePaletteRgb(spec);
  const voxMat = getVoxelVehicleMaterial();
  // Ultra-fine 2.6cm voxel scale for two-wheelers & 3.6cm for full sedans!
  const cellM = (fam === 'car' ? 0.036 : 0.026) * ud.scale;

  const instance = new THREE.Group();
  const bones = {};
  const restPos = {};
  const restRot = {};
  const meshList = [];

  const registerBone = (key, node) => {
    bones[key] = node;
    restPos[key] = node.position.clone();
    restRot[key] = new THREE.Euler(node.rotation.x, node.rotation.y, node.rotation.z, node.rotation.order);
  };

  const makeMesh = (geo) => {
    const m = new THREE.Mesh(geo, voxMat);
    m.scale.setScalar(cellM);
    m.userData.basePixelMat = voxMat;
    m.castShadow = true;
    m.receiveShadow = true;
    meshList.push(m);
    return m;
  };

  if (fam === 'car') {
    // 80 x 30 x 38 ultra-fine micro-voxel sedan / taxi (~2.88m long x 1.37m wide x 1.25m tall)
    const bodyGeo = bakePartGeo(`car_body_${palKey}`, 80, 30, 38, (g) => {
      g.fillBox(2, 2, 2, 77, 13, 35, V_PRIMARY);
      g.fillBox(0, 2, 3, 3, 6, 34, V_WEATHERED);   // Rear bumper
      g.fillBox(76, 2, 3, 79, 6, 34, V_WEATHERED); // Front bumper
      g.fillBox(3, 0, 4, 76, 2, 33, V_SECONDARY);  // Underbody skirt
      g.fillBox(10, 7, 1, 68, 8, 1, V_CHROME);     // Side trim molding
      g.fillBox(10, 7, 36, 68, 8, 36, V_CHROME);
      // Carve wheel arches
      for (const wx of [16, 62]) {
        g.fillBox(wx - 7, 0, 0, wx + 7, 10, 5, 0);
        g.fillBox(wx - 7, 0, 32, wx + 7, 10, 37, 0);
      }
      // Cabin greenhouse & pillars
      g.fillBox(18, 14, 4, 56, 25, 33, V_PRIMARY);
      g.fillBox(20, 26, 5, 54, 27, 32, V_SECONDARY);
      // Windshields & side windows with dark pillars
      g.fillBox(55, 15, 6, 57, 24, 31, V_GLASS);
      g.fillBox(17, 15, 6, 19, 24, 31, V_GLASS);
      g.fillBox(22, 15, 3, 51, 24, 4, V_GLASS);
      g.fillBox(22, 15, 33, 51, 24, 34, V_GLASS);
      g.fillBox(36, 15, 3, 38, 25, 4, V_SECONDARY); // B-pillar
      g.fillBox(36, 15, 33, 38, 25, 34, V_SECONDARY);
      // Headlights, grille & taillights
      g.fillBox(77, 8, 4, 79, 11, 10, V_HEADLIGHT);
      g.fillBox(77, 8, 27, 79, 11, 33, V_HEADLIGHT);
      g.fillBox(77, 5, 12, 78, 10, 25, V_SECONDARY);
      g.fillBox(0, 8, 4, 2, 11, 11, V_TAILLIGHT);
      g.fillBox(0, 8, 26, 2, 11, 33, V_TAILLIGHT);
    }, palRgb, { x: -40, y: 0, z: -19 });

    const bodyMesh = makeMesh(bodyGeo);
    bodyMesh.position.y = 0.19 * ud.scale;
    instance.add(bodyMesh);

    if (spec.isTaxi) {
      const taxiGeo = bakePartGeo(`car_taxi_sign_${palKey}`, 12, 6, 18, (g) => {
        g.fillBox(1, 1, 1, 10, 5, 16, V_HEADLIGHT);
        g.fillBox(0, 0, 0, 11, 1, 17, V_SECONDARY);
      }, palRgb);
      const taxiGroup = new THREE.Group();
      taxiGroup.position.set(0.0, 1.18 * ud.scale, 0);
      taxiGroup.add(makeMesh(taxiGeo));
      instance.add(taxiGroup);
      registerBone('Opt_Taxi', taxiGroup);
    }

    const wheelGeo = buildVoxelWheelGeo(6, 5, palKey, palRgb);
    const wheelCoords = [
      ['Wheel_RL', -24 * cellM, 6.5 * cellM, -17 * cellM],
      ['Wheel_RR', -24 * cellM, 6.5 * cellM, 17 * cellM],
      ['Wheel_FL', 22 * cellM, 6.5 * cellM, -17 * cellM],
      ['Wheel_FR', 22 * cellM, 6.5 * cellM, 17 * cellM],
    ];
    for (const [wKey, wx, wy, wz] of wheelCoords) {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.add(makeMesh(wheelGeo));
      instance.add(wg);
      registerBone(wKey, wg);
    }

    const saddle = new THREE.Object3D();
    saddle.position.set(0, 0.52 * ud.scale, 0);
    instance.add(saddle);
    registerBone('SaddleSocket', saddle);
  } else if (fam === 'scooter' || fam === 'chopper') {
    const isChopper = fam === 'chopper';
    // 2.6cm ultra-fine two-wheeler chassis (`62x32x20` chopper / `52x30x20` scooter)
    const bodyGeo = bakePartGeo(`${fam}_body_${palKey}`, isChopper ? 62 : 52, 32, 20, (g) => {
      if (isChopper) {
        // Low tubular steel cruiser frame + twin chrome exhaust pipes + sculpted fuel tank + ribbed leather saddle + rear fender
        g.fillBox(8, 5, 7, 42, 11, 12, V_SECONDARY);
        g.fillBox(4, 5, 4, 30, 7, 5, V_CHROME);     // Left exhaust muffler
        g.fillBox(4, 5, 14, 30, 7, 15, V_CHROME);   // Right exhaust muffler
        g.fillBox(5, 8, 6, 16, 12, 13, V_WEATHERED); // Rear fender
        g.fillBox(26, 13, 6, 44, 21, 13, V_PRIMARY); // Teardrop fuel tank
        g.fillBox(28, 22, 7, 41, 23, 12, V_PRIMARY);
        g.fillBox(31, 16, 5, 39, 18, 14, V_CHROME);  // Tank badge stripe
        g.fillBox(13, 12, 6, 26, 15, 13, V_SADDLE);  // Ribbed leather saddle
        g.fillBox(9, 13, 7, 11, 25, 12, V_CHROME);   // Sissy backrest bar
        g.fillBox(4, 12, 7, 6, 15, 12, V_TAILLIGHT);
        g.fillBox(3, 8, 8, 4, 11, 11, V_CHROME);     // License plate
      } else {
        // Detailed urban delivery scooter: dark rubber floorboard, sculpted matte side panels, exhaust, rear mudguard, dual shocks, leather seat
        g.fillBox(8, 5, 5, 38, 8, 14, V_SECONDARY);   // Matte footplate & under-chassis
        g.fillBox(9, 8, 6, 36, 9, 13, V_WEATHERED);   // Non-slip floor mat
        g.fillBox(8, 8, 5, 25, 18, 14, V_PRIMARY);    // Rear body cowling
        g.fillBox(10, 11, 4, 23, 15, 15, V_WEATHERED); // Side protective molding
        g.fillBox(5, 6, 14, 18, 8, 16, V_CHROME);     // Side muffler pipe
        g.fillBox(10, 18, 5, 26, 22, 14, V_SADDLE);   // Stitched leather seat
        g.fillBox(33, 9, 5, 42, 26, 14, V_PRIMARY);   // Front leg shield fairing
        g.fillBox(35, 10, 6, 41, 24, 13, V_SECONDARY); // Inner glovebox apron
        g.fillBox(41, 12, 7, 43, 22, 12, V_WEATHERED); // Front nose vent grille
        g.fillBox(5, 13, 7, 7, 17, 12, V_TAILLIGHT);  // Rear tail cluster
        g.fillBox(5, 9, 8, 6, 12, 11, V_CHROME);      // License plate
      }
    }, palRgb, { x: isChopper ? -31 : -26, y: 0, z: -10 });

    const bodyMesh = makeMesh(bodyGeo);
    bodyMesh.position.y = 0.12 * ud.scale;
    instance.add(bodyMesh);

    if (isChopper) {
      const engGeo = bakePartGeo(`chopper_eng_${palKey}`, 14, 12, 14, (g) => {
        g.fillBox(2, 0, 2, 11, 10, 11, V_WEATHERED);
        g.fillBox(3, 2, 1, 10, 9, 12, V_CHROME);
        g.fillBox(4, 4, 0, 9, 7, 13, V_GOLD);
      }, palRgb);
      const engGroup = new THREE.Group();
      engGroup.position.set(0.05 * ud.scale, 0.24 * ud.scale, 0);
      engGroup.add(makeMesh(engGeo));
      instance.add(engGroup);
      registerBone('Engine', engGroup);
    }

    // Weathered Delivery Thermal Box on Scooter rear rack (`Opt_DeliveryBox`) — matte metal latches + reflective strip!
    const showBox = ud.customColors?.hasBox !== undefined
      ? Boolean(ud.customColors.hasBox)
      : (Boolean(spec.hasBox) && !spec.isPatrol && !isChopper);
    if (showBox) {
      const boxGeo = bakePartGeo(`scooter_box_${palKey}`, 16, 15, 17, (g) => {
        // Steel mounting rack underneath
        g.fillBox(1, 0, 2, 14, 1, 14, V_SECONDARY);
        // Main weathered insulated delivery box
        g.fillBox(0, 2, 0, 15, 12, 16, V_PRIMARY);
        // Dark matte lid + metal corner trim
        g.fillBox(0, 12, 0, 15, 14, 16, V_ACCENT);
        g.fillBox(0, 2, 0, 1, 14, 1, V_SECONDARY);
        g.fillBox(14, 2, 0, 15, 14, 1, V_SECONDARY);
        g.fillBox(0, 2, 15, 1, 14, 16, V_SECONDARY);
        g.fillBox(14, 2, 15, 15, 14, 16, V_SECONDARY);
        // Rear reflective safety strip & buckle
        g.fillBox(0, 5, 3, 0, 7, 13, V_HEADLIGHT);
        g.fillBox(0, 11, 7, 0, 13, 9, V_CHROME);
      }, palRgb);
      const boxGroup = new THREE.Group();
      boxGroup.position.set(-0.44 * ud.scale, 0.54 * ud.scale, 0);
      boxGroup.add(makeMesh(boxGeo));
      instance.add(boxGroup);
      registerBone('Opt_DeliveryBox', boxGroup);
    }

    // Ultra-Fine Steering Fork + Handlebars + Mirrors + Headlight + Tinted Windscreen (`Steering`)
    const steerGeo = bakePartGeo(`${fam}_steer_${palKey}`, 14, 28, 28, (g) => {
      // Twin telescopic fork tubes
      g.fillBox(5, 0, 10, 7, 20, 11, V_CHROME);
      g.fillBox(5, 0, 16, 7, 20, 17, V_CHROME);
      g.fillBox(4, 19, 9, 8, 21, 18, isChopper ? V_CHROME : V_PRIMARY);
      // Handlebars + rubber grips + side mirrors
      g.fillBox(4, 21, 3, 6, 23, 24, V_CHROME);
      g.fillBox(4, 21, 1, 6, 23, 4, V_SECONDARY);
      g.fillBox(4, 21, 23, 6, 23, 26, V_SECONDARY);
      g.fillBox(5, 24, 5, 6, 27, 6, V_SECONDARY);
      g.fillBox(5, 24, 21, 6, 27, 22, V_SECONDARY);
      g.fillBox(4, 26, 3, 6, 27, 6, V_WEATHERED);
      g.fillBox(4, 26, 21, 6, 27, 24, V_WEATHERED);
      // Recessed warm headlight housing
      g.fillBox(8, 14, 11, 11, 19, 16, V_SECONDARY);
      g.fillBox(11, 15, 12, 12, 18, 15, V_HEADLIGHT);
      if (!isChopper) {
        g.fillBox(7, 22, 10, 8, 27, 17, V_GLASS); // Smoked windscreen
      }
    }, palRgb, { x: -7, y: 0, z: -14 });

    const steerGroup = new THREE.Group();
    steerGroup.position.set((isChopper ? 0.44 : 0.36) * ud.scale, 0.32 * ud.scale, 0);
    steerGroup.add(makeMesh(steerGeo));
    instance.add(steerGroup);
    registerBone('Steering', steerGroup);

    const wRad = isChopper ? 8 : 7;
    const wheelGeo = buildVoxelWheelGeo(wRad, 4, palKey, palRgb);
    const wR = new THREE.Group();
    wR.position.set((isChopper ? -0.50 : -0.40) * ud.scale, wRad * cellM, 0);
    wR.add(makeMesh(wheelGeo));
    instance.add(wR);
    registerBone('Wheel_R', wR);

    const wF = new THREE.Group();
    wF.position.set((isChopper ? 0.56 : 0.44) * ud.scale, wRad * cellM, 0);
    wF.add(makeMesh(wheelGeo));
    instance.add(wF);
    registerBone('Wheel_F', wF);

    const saddle = new THREE.Object3D();
    saddle.position.set((isChopper ? -0.08 : -0.04) * ud.scale, (isChopper ? 0.40 : 0.49) * ud.scale, 0);
    instance.add(saddle);
    registerBone('SaddleSocket', saddle);
  } else {
    // `bicycle` — Ultra-fine 2.6cm 3D Micro-Voxel Urban Bicycle (`44 x 28 x 14`)
    const frameGeo = bakePartGeo(`bike_frame_${palKey}`, 44, 28, 12, (g) => {
      for (let i = 0; i < 16; i++) {
        g.fillBox(10 + i, 7 + Math.round(i * 0.65), 5, 11 + i, 8 + Math.round(i * 0.65), 6, V_PRIMARY);
        g.fillBox(10 + Math.round(i * 0.42), 7 + i, 5, 11 + Math.round(i * 0.42), 8 + i, 6, V_PRIMARY);
      }
      g.fillBox(17, 17, 5, 32, 18, 6, V_PRIMARY);
      g.fillBox(13, 22, 4, 20, 24, 7, V_SADDLE);
    }, palRgb, { x: -22, y: 0, z: -6 });
    const frameMesh = makeMesh(frameGeo);
    frameMesh.position.y = 0.10 * ud.scale;
    instance.add(frameMesh);

    const steerGeo = bakePartGeo(`bike_steer_${palKey}`, 10, 26, 22, (g) => {
      g.fillBox(4, 0, 10, 5, 21, 11, V_CHROME);
      g.fillBox(4, 21, 2, 5, 22, 19, V_CHROME);
      g.fillBox(6, 13, 7, 9, 19, 14, V_WEATHERED); // Wirefront basket
    }, palRgb, { x: -5, y: 0, z: -11 });
    const steerGroup = new THREE.Group();
    steerGroup.position.set(0.34 * ud.scale, 0.28 * ud.scale, 0);
    steerGroup.add(makeMesh(steerGeo));
    instance.add(steerGroup);
    registerBone('Steering', steerGroup);

    const wheelGeo = buildVoxelWheelGeo(7, 3, palKey, palRgb);
    const wR = new THREE.Group();
    wR.position.set(-0.38 * ud.scale, 7 * cellM, 0);
    wR.add(makeMesh(wheelGeo));
    instance.add(wR);
    registerBone('Wheel_R', wR);

    const wF = new THREE.Group();
    wF.position.set(0.40 * ud.scale, 7 * cellM, 0);
    wF.add(makeMesh(wheelGeo));
    instance.add(wF);
    registerBone('Wheel_F', wF);

    const saddle = new THREE.Object3D();
    saddle.position.set(-0.08 * ud.scale, 0.56 * ud.scale, 0);
    instance.add(saddle);
    registerBone('SaddleSocket', saddle);
  }

  ud.pivotGroup.add(instance);
  ud.modelInstance = instance;
  ud.bones = bones;
  ud.restPos = restPos;
  ud.restRot = restRot;
  ud.meshList = meshList;
  ud.hydrated = true;
  return true;
}
