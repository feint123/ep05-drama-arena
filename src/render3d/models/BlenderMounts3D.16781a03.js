/**
 * BlenderMounts3D — Blender 3.1+ 真 3D 雕刻载具与山海神兽 GLB 加载器 + 16px/m 纹素像素着色绑定
 *
 * 核心能力：
 * 1. 统一加载 `./assets/models3d/ep05_mounts_pack.glb.data`（构建脚本自动重写为 `.glb.data` 兼容 B 站 Toy 与 GitHub Pages），
 *    内含 11 套严格对齐 Nano Banana 三视图的真 3D 多关节层级模型（零 SkinnedMesh 蒙皮拉扯，100% 刚体关节球窝衔接）；
 * 2. 针对主角 2.05m 广告牌内真实可见像素身高（1.26m，髋部锚高 0.40m）完成毫米级比例精校：
 *    - 烈焰重机 `chopper`: `baseScale = 0.70`（车长 1.57m、车把高 0.96m、鞍高 0.40m，紧凑硬朗 HD-2D 黄金比例）；
 *    - 踏板摩托 `scooter`: `baseScale = 0.72`（车长 1.28m、风挡高 1.01m、鞍高 0.49m）；
 *    - 单车 `bicycle`: `baseScale = 0.76`（车长 1.14m、鞍高 0.56m）；
 *    - 都市轿车/出租车 `car`: `baseScale = 0.84`（车长 2.91m、车顶 1.25m 与主角站立身高严丝合缝）；
 *    - 仙侠飞剑与山海瑞兽按 0.84~0.92 黄金比例同步微调，上下坐骑主角 0.0% 尺寸跳变！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { GLTFLoader } from '../../../vendor/GLTFLoader.50634a55.js';
import { pixelMat } from '../PixelArtMaterial3D.d8230da1.js';
import {
  createMetalPixelTexture,
  createFabricPixelTexture,
  createCarvedStoneTexture,
  createBeastScaleTexture,
  createHexTortoiseShellTexture,
} from '../HD2DTextures.8b95352e.js';
import { getMountSpec } from '../../render/mounts/MountBeastSpecs.b698450c.js';
import { hydrateVoxelVehicleMountInstance } from './VoxelVehicles3D.d51836c8.js';

const GLB_PACK_URL = './assets/models3d/ep05_mounts_pack.glb.data';

const FAMILY_TO_MODEL_CFG = {
  car: {
    modelName: 'Model_urban_car',
    baseScale: 0.84,
    wheelRadius: 0.26,
    shadowRx: 1.46,
    shadowRz: 0.74,
    hipToAnchorM: 0.40,
  },
  scooter: {
    modelName: 'Model_scooter',
    baseScale: 0.72,
    wheelRadius: 0.18,
    shadowRx: 0.64,
    shadowRz: 0.28,
    hipToAnchorM: 0.39,
  },
  chopper: {
    modelName: 'Model_flame_chopper',
    baseScale: 0.70,
    wheelRadius: 0.22,
    shadowRx: 0.76,
    shadowRz: 0.30,
    hipToAnchorM: 0.38,
  },
  bicycle: {
    modelName: 'Model_urban_bicycle',
    baseScale: 0.76,
    wheelRadius: 0.21,
    shadowRx: 0.58,
    shadowRz: 0.22,
    hipToAnchorM: 0.40,
  },
  sword: {
    modelName: 'Model_flying_sword',
    baseScale: 0.84,
    wheelRadius: 0.21,
    shadowRx: 0.92,
    shadowRz: 0.30,
    hipToAnchorM: 0.06,
  },
  qilin: {
    modelName: 'Model_jade_qilin',
    baseScale: 0.84,
    wheelRadius: 0.26,
    shadowRx: 0.88,
    shadowRz: 0.44,
    hipToAnchorM: 0.42,
  },
  crane: {
    modelName: 'Model_spirit_crane',
    baseScale: 0.85,
    wheelRadius: 0.26,
    shadowRx: 0.84,
    shadowRz: 0.48,
    hipToAnchorM: 0.35,
  },
  lion: {
    modelName: 'Model_ghost_white_lion',
    baseScale: 0.85,
    wheelRadius: 0.26,
    shadowRx: 0.88,
    shadowRz: 0.44,
    hipToAnchorM: 0.41,
  },
  fox: {
    modelName: 'Model_spirit_fox',
    baseScale: 0.88,
    wheelRadius: 0.22,
    shadowRx: 0.80,
    shadowRz: 0.40,
    hipToAnchorM: 0.39,
  },
  dragon: {
    modelName: 'Model_spirit_dragon',
    baseScale: 0.92,
    wheelRadius: 0.27,
    shadowRx: 1.22,
    shadowRz: 0.48,
    hipToAnchorM: 0.42,
  },
  turtle: {
    modelName: 'Model_spirit_turtle',
    baseScale: 0.92,
    wheelRadius: 0.22,
    shadowRx: 0.88,
    shadowRz: 0.65,
    hipToAnchorM: 0.37,
  },
};

const _masterTemplates = new Map();
let _loadState = 'idle'; // 'idle' | 'loading' | 'ready' | 'failed'
const _pendingHydrations = [];
let _sharedShadowGeo = null;
let _sharedRingGeo = null;
let _sharedRingTex = null;
let _sharedHitFlashMat = null;

function getSharedSegmentedPromptRingTexture() {
  if (_sharedRingTex) return _sharedRingTex;
  if (typeof document === 'undefined') return null;
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const cx = S * 0.5;
  const cy = S * 0.5;
  // Crisp 16-bit 8-segment pixel rune indicator ring (flat horizontal spin clearly visible!)
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const r = Math.hypot(dx, dy);
      if (r < 21 || r > 30) continue;
      const ang = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2);
      const seg = (ang / (Math.PI * 2)) * 8;
      const frac = seg - Math.floor(seg);
      if (frac > 0.76) continue;
      const isRim = r >= 27.2 || (r >= 22.0 && r <= 23.6);
      const isTick = frac < 0.14 && r >= 21 && r <= 29.5;
      if (isRim || isTick) {
        ctx.fillStyle = isTick ? '#FFFFFF' : 'rgba(255,255,255,0.88)';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _sharedRingTex = tex;
  return _sharedRingTex;
}

function shadeHexColor(hex, factor) {
  const clean = (hex || '#94A3B8').replace('#', '');
  if (clean.length !== 6) return '#64748B';
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function preloadBlenderMountsPack() {
  if (_loadState === 'ready' || _loadState === 'loading') return;
  if (typeof window === 'undefined') return;
  _loadState = 'loading';
  const loader = new GLTFLoader();
  loader.load(
    GLB_PACK_URL,
    (gltf) => {
      _masterTemplates.clear();
      const rootScene = gltf.scene;
      if (rootScene) {
        for (const child of rootScene.children) {
          const cleanName = (child.userData?.name || child.name || '').split('.')[0];
          if (cleanName.startsWith('Model_')) {
            _masterTemplates.set(cleanName, child);
          }
        }
      }
      _loadState = 'ready';
      while (_pendingHydrations.length > 0) {
        const fn = _pendingHydrations.shift();
        try {
          fn();
        } catch (err) {
          console.warn('[BlenderMounts3D] Failed to hydrate queued mount instance:', err);
        }
      }
    },
    undefined,
    (err) => {
      console.warn('[BlenderMounts3D] Failed to load ep05_mounts_pack.glb.data:', err);
      _loadState = 'failed';
    }
  );
}

function resolvePixelMaterialForSlot(slotName, spec) {
  const pri = spec.primary || '#FACC15';
  const sec = spec.secondary || '#1E293B';
  const acc = spec.accent || '#38BDF8';
  const trm = spec.trim || '#F59E0B';
  const isBeast = spec.family === 'qilin' || spec.family === 'lion' || spec.family === 'fox' || spec.family === 'dragon' || spec.family === 'turtle' || spec.family === 'crane';

  switch (slotName) {
    case 'MAT_PRIMARY': {
      const map = isBeast
        ? createBeastScaleTexture(pri, shadeHexColor(pri, 1.22), shadeHexColor(pri, 0.72))
        : createMetalPixelTexture(pri, shadeHexColor(pri, 1.25), shadeHexColor(pri, 0.70));
      return pixelMat({ map });
    }
    case 'MAT_SECONDARY':
      return pixelMat({ map: createMetalPixelTexture(sec, shadeHexColor(sec, 1.28), '#090D16') });
    case 'MAT_ACCENT':
      return pixelMat({
        color: acc,
        emissive: acc,
        emissiveIntensity: 0.34,
      });
    case 'MAT_TRIM':
      return pixelMat({
        map: createMetalPixelTexture(trm, '#FEF08A', shadeHexColor(trm, 0.62)),
      });
    case 'MAT_CHROME':
      return pixelMat({
        map: createMetalPixelTexture('#DCE4EE', '#FFFFFF', '#64748B'),
      });
    case 'MAT_TIRE':
      return pixelMat({
        map: createMetalPixelTexture('#161E2E', '#334155', '#060911', false),
      });
    case 'MAT_GLASS':
      return pixelMat({
        color: '#172E4D',
        emissive: '#1E3A5F',
        emissiveIntensity: 0.25,
      });
    case 'MAT_WINDSCREEN':
      return pixelMat({
        color: '#93C5FD',
        emissive: '#38BDF8',
        emissiveIntensity: 0.22,
      });
    case 'MAT_HEADLIGHT':
      return pixelMat({
        color: '#FEF9C3',
        emissive: '#FDE047',
        emissiveIntensity: 1.05,
      });
    case 'MAT_TAILLIGHT':
      return pixelMat({
        color: '#FCA5A5',
        emissive: '#EF4444',
        emissiveIntensity: 0.95,
      });
    case 'MAT_STROBE_CYAN':
      return pixelMat({
        color: '#A5F3FC',
        emissive: '#22D3EE',
        emissiveIntensity: 1.05,
      });
    case 'MAT_WHITE':
      return pixelMat({
        map: isBeast
          ? createFabricPixelTexture(spec.family === 'lion' || spec.family === 'fox' || spec.family === 'crane' ? pri : '#F8FAFC', '#FFFFFF', '#CBD5E1')
          : createMetalPixelTexture('#F8FAFC', '#FFFFFF', '#CBD5E1'),
      });
    case 'MAT_INK':
      return pixelMat({
        map: createFabricPixelTexture('#131C2E', '#334155', '#060913'),
      });
    case 'MAT_CRIMSON':
      return pixelMat({
        color: '#DC2626',
        emissive: '#EF4444',
        emissiveIntensity: 0.35,
      });
    case 'MAT_SADDLE_RED':
      return pixelMat({
        map: createFabricPixelTexture('#991B1B', '#F59E0B', '#450A0A'),
      });
    case 'MAT_SADDLE_LEATHER':
      return pixelMat({
        map: createFabricPixelTexture('#6B3E26', '#92400E', '#3B1F10'),
      });
    case 'MAT_JADE':
      return pixelMat({
        map: createBeastScaleTexture(
          spec.family === 'qilin' ? pri : '#0D9488',
          spec.family === 'qilin' ? acc : '#5EEAD4',
          '#065F46'
        ),
      });
    case 'MAT_JADE_DEEP':
      return pixelMat({
        map: createCarvedStoneTexture('#115E59', '#042F2E', '#2DD4BF'),
      });
    case 'MAT_JADE_BLADE':
      return pixelMat({
        color: spec.family === 'sword' ? pri : '#2DD4BF',
        emissive: spec.family === 'sword' ? pri : '#14B8A6',
        emissiveIntensity: 0.42,
      });
    case 'MAT_RUNE_GLOW':
      return pixelMat({
        color: '#ECFDF5',
        emissive: '#5EEAD4',
        emissiveIntensity: 1.15,
      });
    case 'MAT_FLAME':
      return pixelMat({
        color: '#FB923C',
        emissive: '#F97316',
        emissiveIntensity: 0.78,
      });
    case 'MAT_CLOUD':
      return pixelMat({
        color: '#E0F2FE',
        emissive: '#7DD3FC',
        emissiveIntensity: 0.38,
      });
    case 'MAT_SILVER_MANE':
      return pixelMat({
        map: createFabricPixelTexture('#BAE6FD', '#F0F9FF', '#64748B'),
      });
    case 'MAT_SILVER_DEEP':
      return pixelMat({
        map: createFabricPixelTexture('#64748B', '#94A3B8', '#334155'),
      });
    case 'MAT_TURTLE_SHELL': {
      const shellPair = createHexTortoiseShellTexture(pri || '#134E4A', acc || '#2DD4BF', '#091E20');
      return pixelMat({
        map: shellPair.map,
        emissive: '#FFFFFF',
        emissiveMap: shellPair.emissiveMap,
        emissiveIntensity: 0.75,
      });
    }
    case 'MAT_DRAGON_AZURE':
      return pixelMat({
        map: createBeastScaleTexture(pri || '#0284C7', trm || '#FEF08A', sec || '#0C4A6E'),
      });
    default:
      return pixelMat({ color: pri });
  }
}

function hydrateMountInstance(group) {
  const ud = group?.userData;
  if (!ud || ud.hydrated) return;
  const cfg = ud.modelCfg;
  const template = _masterTemplates.get(cfg.modelName);
  if (!template) return;

  const instance = template.clone(true);
  instance.position.set(0, 0, 0);
  instance.rotation.set(0, 0, 0);
  instance.scale.setScalar(cfg.baseScale * ud.scale);

  const bones = {};
  const restPos = {};
  const restRot = {};
  const meshList = [];

  instance.traverse((node) => {
    const rawName = (node.userData?.name || node.name || '').split('.')[0];
    if (rawName.includes('__')) {
      const boneKey = rawName.split('__', 2)[1];
      bones[boneKey] = node;
      restPos[boneKey] = node.position.clone();
      restRot[boneKey] = new THREE.Euler(node.rotation.x, node.rotation.y, node.rotation.z, node.rotation.order);
    }
    if (node.isMesh) {
      const srcMatName = (node.material?.name || '').split('.')[0];
      const pxMat = resolvePixelMaterialForSlot(srcMatName, ud.spec);
      node.material = pxMat;
      node.userData.basePixelMat = pxMat;
      node.castShadow = true;
      node.receiveShadow = true;
      meshList.push(node);
    }
  });

  if (bones.Opt_Taxi) {
    bones.Opt_Taxi.visible = Boolean(ud.spec.isTaxi);
  }
  if (bones.Opt_DeliveryBox) {
    const showBox = ud.customColors?.hasBox !== undefined
      ? Boolean(ud.customColors.hasBox)
      : (Boolean(ud.spec.hasBox) && !ud.spec.isPatrol);
    bones.Opt_DeliveryBox.visible = showBox;
  }
  if (bones.Opt_PatrolBar) {
    bones.Opt_PatrolBar.visible = Boolean(ud.spec.isPatrol);
  }
  if (bones.Opt_Saddle) {
    const showSaddle = ud.customColors?.hasSaddle !== undefined
      ? Boolean(ud.customColors.hasSaddle)
      : (ud.spec.hasSaddle !== false);
    bones.Opt_Saddle.visible = showSaddle;
  }

  ud.pivotGroup.add(instance);
  ud.modelInstance = instance;
  ud.bones = bones;
  ud.restPos = restPos;
  ud.restRot = restRot;
  ud.meshList = meshList;
  ud.hydrated = true;
}

export function buildBlenderMountOrBeastGroup(THREE_NS, mountId, {
  accentHex = null,
  customColors = null,
  scale = 1.0,
  initialYaw = 0.35,
  showPromptRing = false,
} = {}) {
  preloadBlenderMountsPack();

  const spec = getMountSpec(mountId, customColors);
  const modelCfg = FAMILY_TO_MODEL_CFG[spec.family] || FAMILY_TO_MODEL_CFG.qilin;

  if (!_sharedShadowGeo) {
    _sharedShadowGeo = new THREE.CircleGeometry(1.0, 18);
    _sharedShadowGeo.rotateX(-Math.PI / 2);
    _sharedRingGeo = new THREE.PlaneGeometry(1.42, 1.42);
    _sharedRingGeo.rotateX(-Math.PI / 2);
    _sharedHitFlashMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  }

  const group = new THREE.Group();
  group.rotation.y = -initialYaw;

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x060a14,
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(_sharedShadowGeo, shadowMat);
  shadow.position.y = 0.018;
  shadow.userData.skipNormalPass = true;
  shadow.scale.set(modelCfg.shadowRx * scale, 1, modelCfg.shadowRz * scale);
  group.add(shadow);

  let ring = null;
  if (showPromptRing) {
    const ringCol = accentHex || parseInt((spec.accent || '#38BDF8').replace('#', ''), 16);
    const ringMat = new THREE.MeshBasicMaterial({
      map: getSharedSegmentedPromptRingTexture(),
      color: ringCol,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    ring = new THREE.Mesh(_sharedRingGeo, ringMat);
    ring.position.y = 0.028;
    ring.userData.skipNormalPass = true;
    ring.scale.setScalar(scale);
    group.add(ring);
  }

  const pivotGroup = new THREE.Group();
  pivotGroup.position.y = (spec.hoverBase || 0) * scale;
  group.add(pivotGroup);

  group.userData = {
    isBlenderMount3D: true,
    isPixelMountBeast: true,
    THREE: THREE_NS || THREE,
    mountId: spec.id,
    spec,
    customColors,
    modelCfg,
    scale,
    pivotGroup,
    shadow,
    ring,
    bones: {},
    restPos: {},
    restRot: {},
    meshList: [],
    hydrated: false,
    hitFlashActive: false,
    facingYaw: initialYaw,
    smoothedYaw: initialYaw,
    yawInitialized: false,
    turnRate: 0,
    bankRoll: 0,
    wheelAngle: Math.random() * 6.28,
    gaitPhase: Math.random(),
    wingPhase: Math.random(),
    lastAnimTime: null,
    fidgetSeed: Math.random() * 10.0,
  };

  // 100% 3D Micro-Voxel Wheeled Vehicles (car, taxi, scooter, chopper, bicycle) hydrate synchronously at 0ms!
  if (!hydrateVoxelVehicleMountInstance(group)) {
    if (_loadState === 'ready') {
      hydrateMountInstance(group);
    } else {
      _pendingHydrations.push(() => hydrateMountInstance(group));
    }
  }

  return group;
}

export function setBlenderMountHitFlash(group, active = false) {
  const ud = group?.userData;
  if (!ud?.hydrated || Boolean(active) === ud.hitFlashActive) return;
  ud.hitFlashActive = Boolean(active);
  for (const mesh of ud.meshList) {
    mesh.material = ud.hitFlashActive ? _sharedHitFlashMat : (mesh.userData.basePixelMat || mesh.material);
  }
}

const _fallbackLocalSaddle = new THREE.Vector3();

/**
 * Queries the live animated 3D world-space position of `SaddleSocket`, plus the calibrated
 * `hipToAnchorM` offset so a standard `2.05m` character billboard sits seamlessly on the 3D seat/saddle
 * with ZERO size jump between mounted and unmounted states!
 */
export function getMountSaddleWorldPosition(group, outVec) {
  const target = outVec || new THREE.Vector3();
  const ud = group?.userData;
  if (!ud) return { pos: target.set(0, 0.48, 0), hipToAnchorM: 0.39, yaw: 0 };

  group.updateMatrixWorld(true);
  const sock = ud.bones?.SaddleSocket;
  if (sock) {
    sock.getWorldPosition(target);
  } else {
    const rawFallbackY = ud.spec?.family === 'chopper' ? 0.40 : ud.spec?.family === 'scooter' ? 0.49 : 0.56;
    _fallbackLocalSaddle.set(0, rawFallbackY * ud.scale, 0);
    target.copy(_fallbackLocalSaddle).applyMatrix4(group.matrixWorld);
  }
  return {
    pos: target,
    hipToAnchorM: (ud.modelCfg?.hipToAnchorM ?? 0.39) * ud.scale,
    yaw: ud.smoothedYaw ?? ud.facingYaw ?? 0,
  };
}
