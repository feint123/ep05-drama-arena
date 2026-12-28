/**
 * HD2DRenderer — V32 《末路穷途》/ HD-2D 级 160m×112m 大世界真 3D 纹素空间像素渲染器
 *
 * V32 核心升级：
 * 1. 命名空间安全导入（Namespace-Safe Module Imports）：彻底消除开发服务器混合浏览器 HTTP 模块缓存引发的
 *    `Uncaught SyntaxError: The requested module './PixelArtMaterial3D.js' does not provide an export named ...`。
 * 2. 彻底修复【爆炸指示圈 / 冲击波 / 刀光被压扁成细长椭圆形】的 3D 坐标轴缩放 Bug：
 *    `flatPlaneGeo` 经 `rotateX(-Math.PI * 0.5)` 后顶点位于 X-Z 水平面（`y = 0`），此前 `scale.set(sx, sy, 1)` 误缩放了高度为 0 的 Y 轴而令 Z 轴恒为 `1m`！
 *    现统一使用水平正圆/正比 `(sx, 1, sz)` 缩放，并补齐飞行剑气 `sword_crescent`、火焰锥 `flame_cone`、掌印 `palm_stamp`、红十字封条 `red_cross` 等全套 3D 像素特效！
 * 3. 无缝对接 `FinaleCinematicDirector`：支持 GTA5 106m 卫星高空拉升/横移/三级穿云俯冲、关底 Boss 0.045x 子弹时间荷兰角环绕慢镜连环爆裂处决（保留 `dyingBoss` 实体硬直直至超新星碎裂）、以及主角阵亡 NG 螺旋航拍拉升！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { HD2DPostProcess } from './HD2DPostProcess.ed58b2e7.js';
import {
  HD2DWorldBuilder3D,
  PX_PER_UNIT,
  to3DX,
  to3DZ,
  build3DCarGroup,
  build3DScooterGroup,
  build3DBicycleGroup,
} from './HD2DWorldBuilder3D.6e14970a.js';
import * as HD2DTexModule from './HD2DTextures.d1173898.js';
import * as PixelArtMatModule from './PixelArtMaterial3D.18ff8549.js';
import * as GrassCrowdModule from './InteractiveGrassAndCrowd3D.fae34213.js';
import { getElevationPxAt } from './MountainPeaks3D.f542cc07.js';
import { buildMount3DGroup, animateMount3DGroup } from '../game/MountSystem.8fe8c353.js';
import * as PixelVfxModule from './PixelVfxAtlas3D.1c5d41b4.js';
import * as CritterRigModule from '../render/ProceduralPixelCritterRig.155260d5.js';
import * as MountBeastRigModule from '../render/ProceduralPixelMountBeastRig.ead7e17d.js';
import { INTERIOR_CENTER_X, INTERIOR_CENTER_Y } from './MultiFloorInterior3D.61789da0.js';

const SPRITE_CANVAS_SIZE = 112;
const DYNAMIC_3D_LIGHT_COUNT = 6;
const RECOVERY_BACKOFF_MS = [480, 1400, 2800, 5000];

function hashKey(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

class PixelBillboardPool {
  constructor(parentGroup) {
    this.parent = parentGroup;
    this.entries = new Map();
    this.usedKeys = new Set();
    this.shadowGeo = new THREE.CircleGeometry(0.48, 10);
    this.shadowGeo.rotateX(-Math.PI * 0.5);
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: '#090D1C',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.planeGeo = new THREE.PlaneGeometry(1, 1);
  }

  beginFrame() {
    this.usedKeys.clear();
  }

  acquire(key, widthMeters = 2.05, heightMeters = 2.05, cast3DShadow = false, canvasSize = SPRITE_CANVAS_SIZE) {
    this.usedKeys.add(key);
    let entry = this.entries.get(key);
    if (!entry) {
      const canvas = document.createElement('canvas');
      canvas.width = canvasSize;
      canvas.height = canvasSize;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const tex = new THREE.CanvasTexture(canvas);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;

      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.18,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.planeGeo, mat);
      mesh.rotation.x = -0.64;
      mesh.customDepthMaterial = PixelArtMatModule.getAlphaCutoutDepthMaterial?.(tex, 0.25) || null;

      const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
      shadow.userData.skipNormalPass = true;
      shadow.position.y = 0.03;

      const group = new THREE.Group();
      group.add(shadow, mesh);
      this.parent.add(group);
      entry = { group, mesh, shadow, canvas, ctx, tex, canvasSize, hasDrawn: false, slot: hashKey(key) % 5 };
      this.entries.set(key, entry);
    }
    entry.group.visible = true;
    entry.mesh.castShadow = cast3DShadow;
    entry.mesh.scale.set(widthMeters, heightMeters, 1);
    entry.mesh.rotation.z = 0;
    entry.mesh.position.y = heightMeters * 0.42;
    return entry;
  }

  endFrame() {
    for (const [k, entry] of this.entries.entries()) {
      if (!this.usedKeys.has(k)) {
        entry.group.visible = false;
      }
    }
  }

  clearAll() {
    for (const entry of this.entries.values()) {
      entry.group.visible = false;
      entry.hasDrawn = false;
      if (entry.tex) entry.tex.needsUpdate = true;
    }
  }
}

/**
 * V32 Authentic 16px/m Frame-Stepped Pixel-Art 3D VFX Pool
 * Uses NearestFilter integer-pixel dithered sprite sequences (`PixelVfxAtlas3D`) + crisp 3D voxel cubes/pillars.
 */
class VfxMeshPool {
  constructor(parentGroup) {
    this.parent = parentGroup;
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.octGeo = new THREE.OctahedronGeometry(0.5, 0);
    this.cylGeo = new THREE.CylinderGeometry(0.18, 0.36, 11, 4);
    this.flatPlaneGeo = new THREE.PlaneGeometry(1, 1);
    this.flatPlaneGeo.rotateX(-Math.PI * 0.5);
    this.billboardGeo = new THREE.PlaneGeometry(1, 1);

    this.puffTex = HD2DTexModule.createPixelSmokePuffTexture();
    this.glowTex = HD2DTexModule.createPixelGlowPoolTexture();
    this.atlas = PixelVfxModule.getPixelVfxFrames();

    this.mats = new Map();
    this.pool = { box: [], oct: [], cyl: [], flat: [], sprite: [] };
    this.used = { box: 0, oct: 0, cyl: 0, flat: 0, sprite: 0 };
  }

  _getSolidMat(colorHex, opacity = 1.0, additive = false) {
    const opKey = Math.max(1, Math.min(10, Math.round(opacity * 10)));
    const key = `SOL_${colorHex}_${opKey}_${additive ? 1 : 0}`;
    let m = this.mats.get(key);
    if (!m) {
      const tr = additive || opKey < 10;
      m = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: tr,
        opacity: opKey / 10,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: !tr,
      });
      this.mats.set(key, m);
    }
    return m;
  }

  _getTexMat(texId, tex, colorHex, opacity = 1.0, additive = false) {
    const opKey = Math.max(1, Math.min(10, Math.round(opacity * 10)));
    const key = `TEX_${texId}_${colorHex}_${opKey}_${additive ? 1 : 0}`;
    let m = this.mats.get(key);
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        map: tex,
        color: colorHex,
        transparent: true,
        opacity: opKey / 10,
        alphaTest: additive ? 0.02 : 0.08,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.mats.set(key, m);
    }
    return m;
  }

  beginFrame() {
    for (const k of Object.keys(this.used)) this.used[k] = 0;
  }

  spawnSolid(kind, colorHex, opacity = 1.0, additive = false) {
    const idx = this.used[kind]++;
    let mesh = this.pool[kind][idx];
    const mat = this._getSolidMat(colorHex, opacity, additive);
    if (!mesh) {
      const geo = kind === 'box' ? this.boxGeo : kind === 'oct' ? this.octGeo : this.cylGeo;
      mesh = new THREE.Mesh(geo, mat);
      mesh.userData.skipNormalPass = true;
      this.parent.add(mesh);
      this.pool[kind][idx] = mesh;
    } else {
      mesh.material = mat;
    }
    mesh.visible = true;
    mesh.rotation.set(0, 0, 0);
    mesh.scale.set(1, 1, 1);
    return mesh;
  }

  /**
   * Spawns a horizontal X-Z plane sprite (`flatPlaneGeo` lies in X and Z with `y = 0`).
   * IMPORTANT: Always scale along `(sx, 1, sz)` via `setFlatScale(mesh, sx, sz)` so circles & slashes are NEVER squished!
   */
  spawnPixelFlat(seqName, frameIdx, colorHex, opacity = 1.0, additive = true) {
    let tex = this.glowTex;
    let texId = seqName;
    if (seqName === 'glow') {
      tex = this.glowTex;
    } else {
      const seq = this.atlas[seqName] || this.atlas.shockwave_ring;
      const fi = Math.max(0, Math.min(seq.length - 1, frameIdx | 0));
      tex = seq[fi];
      texId = `${seqName}_${fi}`;
    }
    const idx = this.used.flat++;
    let mesh = this.pool.flat[idx];
    const mat = this._getTexMat(texId, tex, colorHex, opacity, additive);
    if (!mesh) {
      mesh = new THREE.Mesh(this.flatPlaneGeo, mat);
      mesh.userData.skipNormalPass = true;
      this.parent.add(mesh);
      this.pool.flat[idx] = mesh;
    } else {
      mesh.material = mat;
    }
    mesh.visible = true;
    mesh.rotation.set(0, 0, 0);
    mesh.scale.set(1, 1, 1);
    return mesh;
  }

  spawnPixelBillboard(seqName, frameIdx, colorHex, opacity = 1.0, additive = true) {
    let tex = this.puffTex;
    let texId = seqName;
    if (seqName === 'puff') {
      tex = this.puffTex;
    } else {
      const seq = this.atlas[seqName] || this.atlas.hit_spark;
      const fi = Math.max(0, Math.min(seq.length - 1, frameIdx | 0));
      tex = seq[fi];
      texId = `${seqName}_${fi}`;
    }
    const idx = this.used.sprite++;
    let mesh = this.pool.sprite[idx];
    const mat = this._getTexMat(texId, tex, colorHex, opacity, additive);
    if (!mesh) {
      mesh = new THREE.Mesh(this.billboardGeo, mat);
      mesh.userData.skipNormalPass = true;
      this.parent.add(mesh);
      this.pool.sprite[idx] = mesh;
    } else {
      mesh.material = mat;
    }
    mesh.visible = true;
    mesh.rotation.set(-0.64, 0, 0);
    mesh.scale.set(1, 1, 1);
    return mesh;
  }

  endFrame() {
    for (const kind of Object.keys(this.pool)) {
      const list = this.pool[kind];
      for (let i = this.used[kind]; i < list.length; i++) {
        list[i].visible = false;
      }
    }
  }
}

export class HD2DRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.available = false;
    this.contextLost = false;
    this.sceneId = 'ep01_dragon_king';
    this.lastWorldKey = '';
    this.frameCount = 0;
    this._indoorZoomBlend = 0;
    this._activeCamHeightM = 24.4;
    this.onContextRestored = null;
    this._recoveryTimer = 0;
    this._recoveryCount = 0;

    // Two-layer WebGL Context Lost / Active Fresh-Canvas Self-Healing Lifecycle
    this._onContextLost = (e) => {
      e.preventDefault();
      if (this.contextLost) return;
      this.contextLost = true;
      console.warn('[HD2DRenderer] WebGL context lost — activating instant fallback & self-healing recovery...');
      this._scheduleActiveRecovery(0);
    };
    this._onContextRestored = () => {
      this._clearRecoveryTimer();
      this._completeContextRecovery('native-restore');
    };
    this._onVisibilityChange = () => {
      if (this.contextLost && typeof document !== 'undefined' && document.visibilityState === 'visible') {
        this._scheduleActiveRecovery(0, 60);
      }
    };

    try {
      this.renderer = this._createWebGLRenderer(canvas);
      this._bindCanvasEvents(canvas);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this._onVisibilityChange, false);
      }
      this.available = true;
    } catch (err) {
      console.warn('[HD2DRenderer] WebGL unavailable, falling back to 2D:', err);
      return;
    }

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#2D2042', 0.0042);

    // Far plane = 340m so 108m GTA5 satellite overview renders the entire 160m×112m 3D district without far-clipping!
    this.camera = new THREE.PerspectiveCamera(26.5, 16 / 9, 1.0, 340);
    this.camTarget = new THREE.Vector3(30, 1.05, 24);
    this.camPos = new THREE.Vector3(25, 24.4, 48.4);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    this.ambientLight = new THREE.AmbientLight('#8F9CD0', 0.55);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#FFE6BE', '#3B4266', 0.78);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFE8BF', 1.35);
    this.keyLight.position.set(22, 32, 24);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1280, 1280);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 96;
    const d = 28;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0009;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.dynamicLights = [];
    for (let i = 0; i < DYNAMIC_3D_LIGHT_COUNT; i++) {
      const pl = new THREE.PointLight('#FFE4B5', 0.0, 11.0, 1.7);
      this.scene.add(pl);
      this.dynamicLights.push(pl);
    }

    this.worldGroup = new THREE.Group();
    this.actorGroup = new THREE.Group();
    this.trafficGroup = new THREE.Group();
    this.mountGroup = new THREE.Group();
    this.vfxGroup = new THREE.Group();
    this.builder = new HD2DWorldBuilder3D();
    this.interiorGroup = this.builder.multiFloorInterior.group;
    this.scene.add(this.worldGroup, this.interiorGroup, this.actorGroup, this.trafficGroup, this.mountGroup, this.vfxGroup);
    this.billboards = new PixelBillboardPool(this.actorGroup);
    this.crowdAtlas = new GrassCrowdModule.BustlingCrowdAtlas3D(this.actorGroup);
    this.vfxPool = new VfxMeshPool(this.vfxGroup);
    this.trafficVehicleMeshes = new Map();
    this.worldMountMeshes = new Map();
    this.activePlayerMountMesh = null;
    this.activePlayerMountKind = '';
    this.post = new HD2DPostProcess(this.renderer, 1280, 720);
    this._projVec = new THREE.Vector3();
    this._sunDirVec = new THREE.Vector3(-0.45, 0.78, 0.42).normalize();

    this.resize(window.innerWidth || 1280, window.innerHeight || 720);
  }

  isReady() {
    return Boolean(this.available && !this.contextLost && this.renderer);
  }

  _createWebGLRenderer(targetCanvas) {
    const r = new THREE.WebGLRenderer({
      canvas: targetCanvas,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    });
    const gl = r.getContext?.();
    if (!gl || gl.isContextLost?.()) {
      r.dispose?.();
      throw new Error('Newly created WebGL context is unavailable or still lost');
    }
    r.setPixelRatio(1);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.BasicShadowMap;
    if ('outputColorSpace' in r && THREE.SRGBColorSpace) {
      r.outputColorSpace = THREE.SRGBColorSpace;
    }
    r.toneMapping = THREE.NoToneMapping;
    return r;
  }

  _bindCanvasEvents(c) {
    if (!c) return;
    c.addEventListener('webglcontextlost', this._onContextLost, false);
    c.addEventListener('webglcontextrestored', this._onContextRestored, false);
  }

  _unbindCanvasEvents(c) {
    if (!c) return;
    c.removeEventListener('webglcontextlost', this._onContextLost, false);
    c.removeEventListener('webglcontextrestored', this._onContextRestored, false);
  }

  _clearRecoveryTimer() {
    if (this._recoveryTimer) {
      clearTimeout(this._recoveryTimer);
      this._recoveryTimer = 0;
    }
  }

  _scheduleActiveRecovery(attemptIdx = 0, customDelayMs = null) {
    this._clearRecoveryTimer();
    if (!this.contextLost) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    const delay = customDelayMs ?? RECOVERY_BACKOFF_MS[Math.min(attemptIdx, RECOVERY_BACKOFF_MS.length - 1)];
    this._recoveryTimer = setTimeout(() => {
      this._recoveryTimer = 0;
      if (!this.contextLost) return;
      this._forceRebuildOnFreshCanvas(attemptIdx);
    }, delay);
  }

  _forceRebuildOnFreshCanvas(attemptIdx = 0) {
    if (!this.contextLost) return;
    const oldCanvas = this.canvas;
    const parent = oldCanvas?.parentNode;
    if (!parent) return;

    const freshCanvas = document.createElement('canvas');
    freshCanvas.id = oldCanvas.id || 'glCanvas';
    freshCanvas.className = oldCanvas.className || 'gl-canvas';
    if (oldCanvas.style?.cssText) {
      freshCanvas.style.cssText = oldCanvas.style.cssText;
    }

    let nextRenderer = null;
    try {
      nextRenderer = this._createWebGLRenderer(freshCanvas);
    } catch (err) {
      freshCanvas.width = 0;
      freshCanvas.height = 0;
      if (attemptIdx + 1 < RECOVERY_BACKOFF_MS.length + 2) {
        this._scheduleActiveRecovery(attemptIdx + 1);
      } else {
        console.warn('[HD2DRenderer] GPU still busy after retries; remaining in 2D fallback until visibility focus:', err);
      }
      return;
    }

    this._unbindCanvasEvents(oldCanvas);
    parent.replaceChild(freshCanvas, oldCanvas);
    oldCanvas.width = 0;
    oldCanvas.height = 0;

    this.canvas = freshCanvas;
    this._bindCanvasEvents(freshCanvas);
    this.renderer = nextRenderer;
    this._recoveryCount += 1;
    this._completeContextRecovery('fresh-canvas-rebuild');
  }

  _completeContextRecovery(mode = 'native-restore') {
    if (this.keyLight?.shadow?.map) {
      try {
        this.keyLight.shadow.map.dispose();
      } catch {
        // ignore lost GL disposal error
      }
      this.keyLight.shadow.map = null;
    }
    HD2DTexModule.markAllCachedTexturesNeedsUpdate?.();
    PixelVfxModule.markPixelVfxTexturesNeedsUpdate?.();
    GrassCrowdModule.markCrowdAtlasTexturesNeedsUpdate?.();
    CritterRigModule.markCritterAtlasTexturesNeedsUpdate?.();
    MountBeastRigModule.markMountBeastTexturesNeedsUpdate?.();
    PixelArtMatModule.markSharedMaterialsNeedsUpdate?.();
    if (this.vfxPool?.puffTex) this.vfxPool.puffTex.needsUpdate = true;
    if (this.vfxPool?.glowTex) this.vfxPool.glowTex.needsUpdate = true;

    this.lastWorldKey = '';
    this._lastCustomSceneId = '';
    for (const m of this.trafficVehicleMeshes.values()) this.trafficGroup.remove(m);
    this.trafficVehicleMeshes.clear();
    for (const m of this.worldMountMeshes.values()) this.mountGroup.remove(m);
    this.worldMountMeshes.clear();
    if (this.activePlayerMountMesh) {
      this.mountGroup.remove(this.activePlayerMountMesh);
      this.activePlayerMountMesh = null;
      this.activePlayerMountKind = '';
    }
    this.billboards.clearAll();
    try {
      this.post?.dispose?.();
    } catch {
      // Ignore disposal errors from lost GL context
    }
    const w = this.viewW || window.innerWidth || 1280;
    const h = this.viewH || window.innerHeight || 720;
    this.post = new HD2DPostProcess(this.renderer, w, h);
    this.post.configureForScene(this.sceneId, false);
    this.contextLost = false;
    this.resize(w, h);
    this.onContextRestored?.(this.canvas);
    console.info(`[HD2DRenderer] WebGL context self-healed (${mode}) — 3D HD-2D rendering resumed.`);
  }

  get waterRaytracer() {
    return this.builder?.waterRaytracer || null;
  }

  resize(w, h) {
    if (!this.available || !this.renderer) return;
    const width = Math.max(2, Math.floor(w));
    const height = Math.max(2, Math.floor(h));
    this.viewW = width;
    this.viewH = height;
    if (!this.contextLost) {
      this.renderer.setSize(width, height, false);
      this.post?.setSize?.(width, height);
    }
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  renderCustomStage(stageScene, stageCamera, outlineGroups = [], sceneId = 'ep01_dragon_king') {
    if (!this.isReady() || !stageScene || !stageCamera) return;
    if (this._lastCustomSceneId !== sceneId) {
      this._lastCustomSceneId = sceneId;
      this.post.configureForScene(sceneId, false);
    }
    this.post.updatePanOffset(0, 0);
    this.post.render(stageScene, stageCamera, outlineGroups);
  }

  syncWorldIfNeeded(engine) {
    if (!this.isReady() || !engine.scene) return;
    const sceneId = engine._sceneBaseId();
    const bp = engine.scene.activeBlueprint;
    const worldKey = `${sceneId}_${bp?.worldId || engine.scene.activeEpisodeId || ''}_${engine._worldBuildSeq || 0}`;
    if (worldKey === this.lastWorldKey) return;
    this.lastWorldKey = worldKey;
    this._lastCustomSceneId = '';
    this.sceneId = sceneId;

    const worldW = engine.scene.worldW || 5120;
    const worldH = engine.scene.worldH || 3584;
    const W = worldW / PX_PER_UNIT;
    const H = worldH / PX_PER_UNIT;
    if (engine.player) {
      this.camTarget.set(
        THREE.MathUtils.clamp(to3DX(engine.player.x), 11, W - 11),
        0.85,
        THREE.MathUtils.clamp(to3DZ(engine.player.y), 7.5, H - 6.5)
      );
    }

    this._configureLightingForScene(sceneId);
    this.post.configureForScene(sceneId, false);

    this.builder.build(this.worldGroup, {
      sceneId,
      episodeId: engine.episode?.id || sceneId,
      blueprint: bp,
      theme: engine.scene.theme,
      groundCanvas: engine.scene.groundCanvas,
      worldW,
      worldH,
      props: engine.props,
      lights: engine.lights,
    });

    for (const m of this.trafficVehicleMeshes.values()) this.trafficGroup.remove(m);
    this.trafficVehicleMeshes.clear();
    for (const m of this.worldMountMeshes.values()) this.mountGroup.remove(m);
    this.worldMountMeshes.clear();
    if (this.activePlayerMountMesh) {
      this.mountGroup.remove(this.activePlayerMountMesh);
      this.activePlayerMountMesh = null;
      this.activePlayerMountKind = '';
    }
    this.billboards.clearAll();
  }

  _configureLightingForScene(sceneId) {
    if (sceneId === 'ep02_cultivation_sys') {
      this.scene.fog = new THREE.FogExp2('#58B2C2', 0.0038);
      this.ambientLight.color.set('#7EB8D4');
      this.ambientLight.intensity = 0.54;
      this.hemiLight.color.set('#E6FAFC');
      this.hemiLight.groundColor.set('#325B6B');
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.set('#FFF5D6');
      this.keyLight.intensity = 1.28;
    } else if (sceneId === 'ep03_rule_horror') {
      this.scene.fog = new THREE.FogExp2('#171D34', 0.0046);
      this.ambientLight.color.set('#7A8EB3');
      this.ambientLight.intensity = 0.68;
      this.hemiLight.color.set('#A5BCE0');
      this.hemiLight.groundColor.set('#28334A');
      this.hemiLight.intensity = 0.78;
      this.keyLight.color.set('#FDA4AF');
      this.keyLight.intensity = 1.12;
    } else {
      this.scene.fog = new THREE.FogExp2('#3A294F', 0.0042);
      this.ambientLight.color.set('#8D8EC8');
      this.ambientLight.intensity = 0.54;
      this.hemiLight.color.set('#FFE0B5');
      this.hemiLight.groundColor.set('#383C5E');
      this.hemiLight.intensity = 0.74;
      this.keyLight.color.set('#FFE6BC');
      this.keyLight.intensity = 1.32;
    }
  }

  projectToScreen(worldX, worldY, heightPx = 0) {
    this._projVec.set(to3DX(worldX), heightPx / PX_PER_UNIT, to3DZ(worldY));
    this._projVec.project(this.camera);
    return {
      x: (this._projVec.x * 0.5 + 0.5) * this.viewW,
      y: (-this._projVec.y * 0.5 + 0.5) * this.viewH,
      visible: this._projVec.z < 1.0,
    };
  }

  _isVisibleInFrustum(wx, wy) {
    const altScale = Math.max(1.0, (this._activeCamHeightM || 24.4) / 24.4);
    const dx = Math.abs(to3DX(wx) - this.camTarget.x);
    const dz = Math.abs(to3DZ(wy) - this.camTarget.z);
    return dx < 28.0 * altScale && dz < 23.5 * altScale;
  }

  render(engine, rawDt = 0.016, shk = { x: 0, y: 0 }) {
    if (!this.isReady()) return;
    if (this._lastCustomSceneId) {
      this._lastCustomSceneId = '';
      this.post.configureForScene(this.sceneId, false);
    }
    this.syncWorldIfNeeded(engine);
    this.frameCount += 1;

    const elapsed = engine.elapsed;
    const finaleScale = engine.finaleDirector?.isActive?.() ? engine.finaleDirector.getTimeScale() : 1.0;
    const choiceScale = engine.choiceDirector?.isActive?.() ? engine.choiceDirector.getTimeScale() : 1.0;
    const simDt = rawDt * Math.min(finaleScale, choiceScale);

    const mfi = this.builder.multiFloorInterior;
    const inPocketInterior = Boolean(mfi?.isActive?.());
    const insideBuilding = inPocketInterior ? mfi.activeSpec : null;

    // Toggle exterior vs Animal-Crossing spacious Multi-Floor Interior stage cleanly!
    this.worldGroup.visible = !inPocketInterior;
    this.trafficGroup.visible = !inPocketInterior;
    this.mountGroup.visible = !inPocketInterior;
    if (this.interiorGroup) this.interiorGroup.visible = inPocketInterior;

    this._indoorZoomBlend += ((inPocketInterior ? 1.0 : 0.0) - this._indoorZoomBlend) * (1 - Math.exp(-rawDt * 8.5));

    const finaleCam = engine.finaleDirector?.getCameraOverride?.() || null;
    const choiceCam = engine.choiceDirector?.getCameraOverride?.() || null;
    const dirCam = finaleCam || choiceCam || engine.director?.getCameraOverride?.() || null;

    const lookAheadX = (!inPocketInterior && !dirCam && !engine.cutscene) ? THREE.MathUtils.clamp((engine.player.vx || 0) * 0.032, -11, 11) : 0;
    const lookAheadY = (!inPocketInterior && !dirCam && !engine.cutscene) ? THREE.MathUtils.clamp((engine.player.vy || 0) * 0.028, -9, 9) : 0;
    const focusX = inPocketInterior
      ? (INTERIOR_CENTER_X * 0.62 + engine.player.x * 0.38)
      : (dirCam ? dirCam.x : (engine.cutscene ? engine.cutscene.focusX : engine.player.x + lookAheadX));
    const focusY = inPocketInterior
      ? (INTERIOR_CENTER_Y * 0.68 + engine.player.y * 0.32)
      : (dirCam ? dirCam.y : (engine.cutscene ? engine.cutscene.focusY : engine.player.y + lookAheadY));
    const baseZoom = inPocketInterior
      ? 1.24
      : (dirCam ? dirCam.zoom : (engine.cutscene ? engine.cutscene.zoom : 1.04));
    const focusElevM = inPocketInterior
      ? ((mfi.playerHeightM || 0) * 0.52 + 1.25)
      : (getElevationPxAt(engine.scene?.activeBlueprint, focusX, focusY) / PX_PER_UNIT);

    const W = this.builder.worldW_M || 160;
    const H = this.builder.worldH_M || 112;
    const tx = inPocketInterior ? to3DX(focusX) : THREE.MathUtils.clamp(to3DX(focusX), 11.0, W - 11.0);
    const tz = inPocketInterior ? to3DZ(focusY) : THREE.MathUtils.clamp(to3DZ(focusY), 6.2, H - 6.5);
    if (dirCam?.instantSnap || this._wasInPocketInterior !== inPocketInterior) {
      this.camTarget.set(tx, 0.85 + focusElevM, tz);
      this._wasInPocketInterior = inPocketInterior;
    } else {
      const smooth = 1 - Math.exp(-rawDt * ((dirCam || engine.cutscene) ? 7.6 : 9.2));
      this.camTarget.x += (tx - this.camTarget.x) * smooth;
      this.camTarget.z += (tz - this.camTarget.z) * smooth;
      this.camTarget.y += ((0.85 + focusElevM) - this.camTarget.y) * smooth;
    }

    // V34 Straightened 0° Front-Facing Top-Down Oblique Camera (eliminating the old -4.8m diagonal yaw skew!)
    const distScale = 1 / Math.max(0.62, baseZoom);
    const orbitBias = (!inPocketInterior && dirCam) ? (dirCam.orbitYaw || 0) * 16.0 : 0.0;
    const pitchBias = (!inPocketInterior && dirCam) ? (dirCam.pitchBias || 0) * 15.0 : 0.0;
    const camH = (dirCam?.camHeightOverride != null && !inPocketInterior)
      ? (dirCam.camHeightOverride + this.camTarget.y - 0.85)
      : ((22.2 + pitchBias) * distScale + this.camTarget.y - 0.85);
    const camBack = (dirCam?.camBackOverride != null && !inPocketInterior)
      ? dirCam.camBackOverride
      : (23.8 * distScale);
    const camYawX = (dirCam?.camHeightOverride != null && !inPocketInterior)
      ? (orbitBias * 0.4)
      : (orbitBias * distScale);
    this._activeCamHeightM = camH;

    const snapStep = 0.03125;
    const rawCamX = this.camTarget.x + (shk.x || 0) * 0.03;
    const rawCamZ = this.camTarget.z;
    const snappedX = Math.round(rawCamX / snapStep) * snapStep;
    const snappedZ = Math.round(rawCamZ / snapStep) * snapStep;
    const remX = (rawCamX - snappedX) / (28.0 * distScale);
    const remZ = (rawCamZ - snappedZ) / (24.0 * distScale);

    this.camera.up.set(0, 1, 0);
    this.camera.position.set(snappedX + camYawX, camH + (shk.y || 0) * 0.02, snappedZ + camBack);
    this.camera.lookAt(snappedX, this.camTarget.y + 0.32, snappedZ - 1.25);
    if (dirCam?.roll && !inPocketInterior) {
      this.camera.rotateZ(dirCam.roll);
    }
    this.camera.updateMatrixWorld();
    this.post.updatePanOffset(remX, -remZ);

    const px3 = to3DX(engine.player.x);
    const pz3 = to3DZ(engine.player.y);
    this.keyLight.position.set(px3 - 11, 27, pz3 + 15);
    this.keyLight.target.position.set(px3, 0, pz3);
    this.keyLight.target.updateMatrixWorld();

    if (!inPocketInterior) {
      this.builder.updateAnimations(simDt, elapsed, engine, engine.pedestrians);
      this.crowdAtlas.sync(engine.pedestrians, this.sceneId, elapsed, this.camTarget);
    } else {
      this.crowdAtlas.sync([], this.sceneId, elapsed, this.camTarget);
    }

    this.billboards.beginFrame();
    this._syncPlayerAndEnemies(engine, elapsed, inPocketInterior);
    if (!inPocketInterior) {
      this._syncMounts3D(engine, elapsed);
      this._syncTrafficAndRiders3D(engine, elapsed);
    }
    this.billboards.endFrame();

    this._syncDynamic3DLights(engine, insideBuilding, inPocketInterior);
    this._syncVfx3D(engine, elapsed);

    if (this.builder.waterRaytracer) {
      this._sunDirVec.copy(this.keyLight.position).sub(this.keyLight.target.position).normalize();
      this.builder.waterRaytracer.update(simDt, {
        time: elapsed,
        sunDir: this._sunDirVec,
        sunColor: this.keyLight.color,
        pointLights: this.dynamicLights,
        hero: engine.player,
      });
    }

    this.post.render(this.scene, this.camera, [this.actorGroup, this.vfxGroup]);
  }

  _syncDynamic3DLights(engine, insideBuilding = null, inPocketInterior = false) {
    const reqs = [];

    if (inPocketInterior) {
      const cx = to3DX(INTERIOR_CENTER_X);
      const cz = to3DZ(INTERIOR_CENTER_Y);
      const col1F = this.sceneId === 'ep03_rule_horror' ? '#38BDF8'
        : this.sceneId === 'ep02_cultivation_sys' ? '#99F6E4' : '#FFE4B5';
      const col2F = this.sceneId === 'ep03_rule_horror' ? '#FB7185'
        : this.sceneId === 'ep02_cultivation_sys' ? '#FDE047' : '#38BDF8';
      reqs.push(
        { x: cx - 1.8, y: 2.2, z: cz + 1.4, color: col1F, intensity: 2.1, distance: 16.0, score: 90 },
        { x: cx + 0.5, y: 4.5, z: cz - 1.8, color: col2F, intensity: 1.85, distance: 14.5, score: 88 }
      );
    }

    // 0a) Boss Victory / Player Defeat / GTA5 Spotlight from FinaleCinematicDirector!
    const finaleSpot = engine.finaleDirector?.getSpotlight?.();
    if (finaleSpot && !inPocketInterior) {
      reqs.push({
        x: to3DX(finaleSpot.x),
        y: 2.3,
        z: to3DZ(finaleSpot.y) + 0.4,
        color: finaleSpot.color,
        intensity: finaleSpot.intensity,
        distance: finaleSpot.distance || 15.0,
        score: 98,
      });
    }

    // 0b) Bullet-Time Choice Director Spotlight on Hero!
    const choiceAura = engine.choiceDirector?.getAuraLight?.();
    if (choiceAura && engine.player) {
      reqs.push({
        x: to3DX(engine.player.x),
        y: 2.1,
        z: to3DZ(engine.player.y) + 0.5,
        color: choiceAura.color,
        intensity: choiceAura.intensity,
        distance: 14.0,
        score: 95,
      });
    }

    if (engine.player) {
      const isHorror = this.sceneId === 'ep03_rule_horror';
      const col = this.sceneId === 'ep02_cultivation_sys' ? '#5EEAD4' : (isHorror ? '#BAE6FD' : '#FDE68A');
      reqs.push({
        x: to3DX(engine.player.x),
        y: 1.65,
        z: to3DZ(engine.player.y) + 0.35,
        color: col,
        intensity: isHorror ? 1.55 : 0.65,
        distance: isHorror ? 11.5 : 7.5,
        score: 10,
      });
    }

    for (const ex of (engine.explosions3D || [])) {
      const ratio = Math.max(0, 1 - ex.age / Math.max(0.1, ex.maxAge));
      reqs.push({
        x: to3DX(ex.x),
        y: ((ex.z || 0) / PX_PER_UNIT) + 1.4,
        z: to3DZ(ex.y),
        color: ex.fireColor || '#F97316',
        intensity: 4.2 * ratio,
        distance: 15.0,
        score: 65 * ratio,
      });
    }
    for (const wd of (engine.weaponDrops || [])) {
      if (this._isVisibleInFrustum(wd.x, wd.y)) {
        reqs.push({
          x: to3DX(wd.x),
          y: ((wd.z || 0) / PX_PER_UNIT) + 1.1,
          z: to3DZ(wd.y),
          color: wd.spec?.color || '#FACC15',
          intensity: 1.45,
          distance: 7.0,
          score: 15,
        });
      }
    }

    for (const fx of engine.effects) {
      const ratio = Math.max(0.1, Math.min(1, (fx.life || 0.1) / Math.max(0.01, fx.maxLife || 0.3)));
      if (fx.kind === 'lightning') {
        reqs.push({
          x: to3DX(fx.x), y: 2.2, z: to3DZ(fx.y),
          color: fx.color || '#38BDF8', intensity: 3.2 * ratio, distance: 13.0, score: 30,
        });
      } else if (fx.kind === 'crescent_slash' || fx.kind === 'shockwave' || fx.kind === 'gold_boom' || fx.kind === 'flame_cone') {
        reqs.push({
          x: to3DX(fx.x), y: 1.15, z: to3DZ(fx.y),
          color: fx.color || '#FB923C', intensity: 2.2 * ratio, distance: 9.5, score: 22 * ratio,
        });
      } else if (fx.kind === 'hit_spark') {
        reqs.push({
          x: to3DX(fx.x), y: 1.0, z: to3DZ(fx.y),
          color: fx.color || '#FACC15', intensity: 1.4 * ratio, distance: 6.5, score: 14 * ratio,
        });
      }
    }

    for (let i = 0; i < Math.min(3, engine.projectiles.length); i++) {
      const pr = engine.projectiles[i];
      reqs.push({
        x: to3DX(pr.x), y: 0.95, z: to3DZ(pr.y),
        color: pr.color || '#38BDF8', intensity: 1.35, distance: 6.5, score: 12,
      });
    }

    for (const sl of (this.builder.staticLightNodes || [])) {
      if (this._isVisibleInFrustum(sl.worldX, sl.worldY)) {
        reqs.push(sl);
      }
    }

    for (const tr of this.builder.treasureNodes) {
      if (this._isVisibleInFrustum(tr.spec.x, tr.spec.y)) {
        reqs.push({
          x: to3DX(tr.spec.x), y: 1.6, z: to3DZ(tr.spec.y),
          color: tr.spec.color || '#5EEAD4', intensity: 1.15, distance: 7.5, score: 9,
        });
      }
    }

    const lw = engine.scene?.livingWorld;
    if (lw?.traffic) {
      for (const v of lw.traffic) {
        if (v.kind === 'traffic_car' && this._isVisibleInFrustum(v.x, v.y)) {
          const yaw = v.axis === 'v' ? (v.dir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) : (v.dir < 0 ? Math.PI : 0);
          reqs.push({
            x: to3DX(v.x) + Math.cos(yaw) * 2.6,
            y: 0.85,
            z: to3DZ(v.y) - Math.sin(yaw) * 2.6,
            color: '#FEF08A', intensity: 1.15, distance: 8.0, score: 8,
          });
        }
      }
    }

    reqs.sort((a, b) => b.score - a.score);
    for (let i = 0; i < DYNAMIC_3D_LIGHT_COUNT; i++) {
      const pl = this.dynamicLights[i];
      const r = reqs[i];
      if (r) {
        pl.position.set(r.x, r.y, r.z);
        pl.color.set(r.color);
        pl.intensity = r.intensity;
        pl.distance = r.distance;
      } else {
        pl.intensity = 0.0;
      }
    }
  }

  _drawBillboard(key, worldX, worldY, widthM, heightM, drawFn, { elevM = 0, zLiftM = 0, mode = 'stepped', forceRedraw = false, castShadow = true } = {}) {
    if (!this._isVisibleInFrustum(worldX, worldY)) return;
    const entry = this.billboards.acquire(key, widthM, heightM, castShadow);
    entry.group.position.set(to3DX(worldX), elevM, to3DZ(worldY) + 0.16);
    entry.mesh.position.y = heightM * 0.42 + zLiftM;
    entry.shadow.scale.setScalar(Math.max(0.35, widthM * 0.26));

    let shouldDraw = !entry.hasDrawn || forceRedraw;
    if (!shouldDraw) {
      if (mode === 'live') {
        shouldDraw = (this.frameCount % 2) === 0;
      } else if (mode === 'stepped') {
        shouldDraw = ((this.frameCount + entry.slot) % 5) === 0;
      }
    }
    if (!shouldDraw) return;

    const ctx = entry.ctx;
    ctx.clearRect(0, 0, SPRITE_CANVAS_SIZE, SPRITE_CANVAS_SIZE);
    ctx.save();
    ctx.scale(0.75, 0.75);
    drawFn(ctx, 75, 134);
    ctx.restore();
    entry.tex.needsUpdate = true;
    entry.hasDrawn = true;
  }

  _syncPlayerAndEnemies(engine, elapsed, inPocketInterior = false) {
    const bp = engine.scene?.activeBlueprint;
    const p = engine.player;
    const pElevM = (p.elevationPx ?? getElevationPxAt(bp, p.x, p.y)) / PX_PER_UNIT;
    const pLiftM = (p.zLiftPx || 0) / PX_PER_UNIT;
    const inVictoryCinema = engine.finaleDirector?.mode === 'boss_victory';
    const isFever = p.rage >= 100 || p.ultActiveTimer > 0 || Boolean(engine.choiceDirector?.isActive?.()) || inVictoryCinema;

    if (p.activeMount && !inPocketInterior) {
      const mEntry = this.billboards.acquire('player_mounted', 2.92, 2.92, true, 168);
      const hopSquash = p.mountHopTimer > 0 ? Math.sin((p.mountHopTimer / 0.28) * Math.PI * 2) * 0.10 : 0;
      const pSpd = Math.hypot(p.vx || 0, p.vy || 0);
      const sprinting = Boolean(p.mountSprinting) || pSpd > 430;
      const sx = 2.92 * (1 - hopSquash * 0.55 + (sprinting ? 0.08 : 0));
      const sy = 2.92 * (1 + hopSquash - (sprinting ? 0.05 : 0));
      mEntry.group.position.set(to3DX(p.x), pElevM, to3DZ(p.y) + 0.16);
      mEntry.mesh.scale.set(sx, sy, 1);
      mEntry.mesh.position.y = sy * 0.42 + pLiftM * 0.45;
      mEntry.mesh.rotation.z = pSpd > 25 ? THREE.MathUtils.clamp(-(p.vx || 0) * 0.00024, -0.11, 0.11) : 0;
      mEntry.shadow.scale.set(1.02, 1, 0.62);
      MountBeastRigModule.renderMountedCompositeToCanvas(mEntry.ctx, 168, p.activeMount.id, p.rig, {
        vx: p.vx || 0,
        vy: p.vy || 0,
        facingAngle: p.mountFacingYaw ?? ((p.facing || 1) < 0 ? Math.PI : 0),
        time: elapsed,
        sprinting,
        hitFlash: p.hitFlash > 0,
        isFever,
      });
      mEntry.tex.needsUpdate = true;
      mEntry.hasDrawn = true;
    } else {
      this._drawBillboard('player', p.x, p.y, 2.05, 2.05, (ctx, cx, cy) => {
        p.rig?.render(ctx, cx, cy, {
          facing: p.facing,
          hitFlash: p.hitFlash > 0,
          isFever,
        });
        if (engine.episode?.weaponKit === 'cultivation_sword') {
          for (let s = 0; s < 2; s++) {
            const a = elapsed * 3.8 + s * Math.PI;
            const sx = Math.round(cx + Math.cos(a) * 32);
            const sy = Math.round(cy - 20 + Math.sin(a) * 12);
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(a + 1.57);
            ctx.fillStyle = '#38BDF8';
            ctx.fillRect(-2, -10, 4, 16);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-1, -10, 2, 12);
            ctx.fillStyle = '#FACC15';
            ctx.fillRect(-4, 4, 8, 2);
            ctx.restore();
          }
        }
      }, { elevM: pElevM, zLiftM: pLiftM, mode: 'live', forceRedraw: true, castShadow: true });
      const uEntry = this.billboards.entries.get('player');
      if (uEntry && p.turnSquashTimer > 0) {
        const sq = Math.sin((p.turnSquashTimer / 0.14) * Math.PI) * 0.09;
        uEntry.mesh.scale.set(2.05 * (1 + sq), 2.05 * (1 - sq * 0.7), 1);
      }
    }

    if (inPocketInterior) return;
    const cutActor = engine.director?.isActive?.() ? engine.director.cutsceneActor : null;
    if (cutActor?.rig) {
      const cElevM = (cutActor.elevationPx ?? getElevationPxAt(bp, cutActor.x, cutActor.y)) / PX_PER_UNIT;
      const cSz = cutActor.isBoss ? 2.75 : 2.25;
      this._drawBillboard('cutscene_partner_3d', cutActor.x, cutActor.y, cSz, cSz, (ctx, cx, cy) => {
        cutActor.rig.render(ctx, cx, cy, {
          facing: cutActor.facing || -1,
          hitFlash: false,
          isFever: cutActor.isBoss,
        });
      }, { elevM: cElevM, mode: 'live', forceRedraw: true, castShadow: true });
    }

    // Keep dying Boss rendered in slow-mo stagger during Boss Victory Execution Cinema until supernova shatter!
    const dyingBoss = engine.finaleDirector?.dyingBoss;
    if (dyingBoss && !dyingBoss.shattered && dyingBoss.rig) {
      const bElevM = (dyingBoss.elevationPx ?? getElevationPxAt(bp, dyingBoss.x, dyingBoss.y)) / PX_PER_UNIT;
      const jitterX = Math.sin(engine.finaleDirector.elapsed * 55) * 4.5;
      this._drawBillboard('dying_boss_cinema', dyingBoss.x + jitterX, dyingBoss.y, 2.95, 2.95, (ctx, cx, cy) => {
        dyingBoss.rig.render(ctx, cx, cy, {
          facing: dyingBoss.facing || -1,
          hitFlash: dyingBoss.hitFlash > 0,
          isFever: true,
        });
      }, { elevM: bElevM, mode: 'live', forceRedraw: true, castShadow: true });
    }

    for (const e of engine.enemies) {
      if (e.hp <= 0) continue;
      const eElevM = (e.elevationPx ?? getElevationPxAt(bp, e.x, e.y)) / PX_PER_UNIT;
      const sz = e.isBoss ? 2.85 : e.isElite ? 2.35 : 1.95;
      this._drawBillboard(`enemy_${e.id}`, e.x, e.y, sz, sz, (ctx, cx, cy) => {
        e.rig?.render(ctx, cx, cy, {
          facing: e.facing,
          hitFlash: e.hitFlash > 0 || ((e.staggerTimer || 0) > 0 && Math.floor(elapsed * 12) % 2 === 0),
          isFever: e.isBoss && e.bossPhase >= 3,
        });
      }, { elevM: eElevM, mode: e.isBoss ? 'live' : 'stepped', forceRedraw: e.hitFlash > 0, castShadow: true });
    }
  }

  _syncMounts3D(engine, elapsed) {
    const steppedT = Math.floor(elapsed * 10.0) / 10.0;

    const activeWorldMountIds = new Set();
    for (const wm of (engine.worldMounts || [])) {
      activeWorldMountIds.add(wm.id);
      let mesh = this.worldMountMeshes.get(wm.id);
      if (!mesh) {
        mesh = buildMount3DGroup(wm.kind);
        this.mountGroup.add(mesh);
        this.worldMountMeshes.set(wm.id, mesh);
      }
      const vis = this._isVisibleInFrustum(wm.x, wm.y);
      mesh.visible = vis;
      if (!vis) continue;
      mesh.position.set(to3DX(wm.x), (wm.z || 0) / PX_PER_UNIT, to3DZ(wm.y) + 0.14);
      const yaw = wm.yaw ?? (wm.facing < 0 ? Math.PI - 0.35 : 0.35);
      animateMount3DGroup(mesh, { vx: 0, vy: 0, yaw, phase: (wm.x * 0.01) % 6.28 }, steppedT);
    }
    for (const [id, m] of this.worldMountMeshes.entries()) {
      if (!activeWorldMountIds.has(id)) m.visible = false;
    }

    // Active player mount is composited onto `player_mounted` 168x168 2-layer pixel billboard with zero Z-fighting!
    if (this.activePlayerMountMesh) {
      this.activePlayerMountMesh.visible = false;
    }
  }

  _syncTrafficAndRiders3D(engine, elapsed) {
    const lw = engine.scene?.livingWorld;
    if (!lw) return;

    const activeIds = new Set();
    for (const v of lw.traffic) {
      activeIds.add(v.id);
      let vm = this.trafficVehicleMeshes.get(v.id);
      if (!vm) {
        if (v.kind === 'traffic_car') {
          vm = build3DCarGroup(v.body || '#FACC15', v.roof || '#FEF08A', v.isTaxi);
        } else if (v.kind === 'delivery_rider') {
          vm = build3DScooterGroup(v.color || '#FACC15', true);
        } else {
          vm = build3DBicycleGroup(v.bikeCol || '#38BDF8');
        }
        this.trafficGroup.add(vm);
        this.trafficVehicleMeshes.set(v.id, vm);
      }

      const vis = this._isVisibleInFrustum(v.x, v.y);
      vm.visible = vis;
      if (!vis) continue;

      vm.position.set(to3DX(v.x), 0, to3DZ(v.y));
      if (v.axis === 'v') {
        vm.rotation.y = v.dir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      } else {
        vm.rotation.y = v.dir < 0 ? Math.PI : 0;
      }
      vm.rotation.z = v.hitTimer > 0 ? Math.sin(elapsed * 45) * 0.12 : 0;

      if (v.kind !== 'traffic_car' && v.rig) {
        const f = v.axis === 'v' ? 1 : (v.dir < 0 ? -1 : 1);
        this._drawBillboard(`rider_rig_${v.id}`, v.x, v.y, 1.82, 1.82, (ctx, cx, cy) => {
          v.rig.render(ctx, cx, cy, { facing: f, hitFlash: false, isFever: false });
        }, { zLiftM: 0.16, mode: 'stepped', castShadow: false });
      }
    }

    for (const [id, m] of this.trafficVehicleMeshes.entries()) {
      if (!activeIds.has(id)) m.visible = false;
    }
  }

  _syncVfx3D(engine, elapsed = 0) {
    this.vfxPool.beginFrame();
    const stepT = Math.floor(elapsed * 12.0) / 12.0;
    const bp = engine.scene?.activeBlueprint;

    // 0. Bullet-Time Choice Director Live 3D Hero Aura Star-Compass (X-Z circular scale!)
    const choiceAura = engine.choiceDirector?.getAuraLight?.();
    if (choiceAura && engine.player) {
      const hx = to3DX(engine.player.x);
      const hz = to3DZ(engine.player.y);
      const hy = ((engine.player.elevationPx ?? getElevationPxAt(bp, engine.player.x, engine.player.y)) / PX_PER_UNIT) + 0.05;
      const rune = this.vfxPool.spawnPixelFlat('sword_rune', Math.floor(elapsed * 6) % 3, choiceAura.color, 0.88, true);
      rune.position.set(hx, hy, hz);
      rune.rotation.y = elapsed * 0.85;
      const sc = 3.8 + Math.sin(elapsed * 4.5) * 0.22;
      rune.scale.set(sc, 1, sc);
    }

    // 1. Stepped Pixel Boss Hazard Reticles — true 3D ground circles (scale X & Z equally!)
    for (const hz of engine.bossHazards) {
      const r = hz.radius / PX_PER_UNIT;
      const hx = to3DX(hz.x);
      const hzZ = to3DZ(hz.y);
      const glow = this.vfxPool.spawnPixelFlat('glow', 0, '#F43F5E', 0.32, true);
      glow.position.set(hx, 0.04, hzZ);
      glow.scale.set(r * 2.1, 1, r * 2.1);

      const ret = this.vfxPool.spawnPixelFlat('pixel_reticle', Math.floor(stepT * 8) % 2, '#F43F5E', 0.92, true);
      ret.position.set(hx, 0.07, hzZ);
      ret.rotation.y = stepT * 0.9;
      ret.scale.set(r * 2.15, 1, r * 2.15);

      for (let k = 0; k < 8; k++) {
        const a = stepT * 1.8 + (k * Math.PI * 2) / 8;
        const tick = this.vfxPool.spawnSolid('box', k % 2 === 0 ? '#FFFFFF' : '#FB7185', 0.9, false);
        tick.position.set(hx + Math.cos(a) * r, 0.14 + (k % 2) * 0.08, hzZ + Math.sin(a) * r);
        tick.scale.set(0.16, 0.16, 0.16);
      }
    }

    // 2. Authentic 16px/m Frame-by-Frame Pixel-Art Weapon Slashes, Seals, Shockwaves & Thunder!
    for (const fx of engine.effects) {
      const ratio = Math.max(0.05, Math.min(1, (fx.life || 0.1) / Math.max(0.01, fx.maxLife || 0.3)));
      const progress = 1.0 - ratio;
      const col = fx.color || '#FB923C';
      const fxX = to3DX(fx.x);
      const fxZ = to3DZ(fx.y);
      const baseY = ((fx.zPx || 0) / PX_PER_UNIT);

      if (fx.kind === 'crescent_slash') {
        const r = (fx.radius || 96) / PX_PER_UNIT;
        const yaw = fx.angle || 0;
        const style = fx.slashStyle || 'slash_arc';

        const pool = this.vfxPool.spawnPixelFlat('glow', 0, col, ratio * 0.22, true);
        pool.position.set(fxX, baseY + 0.05, fxZ);
        pool.scale.set(r * 1.85, 1, r * 1.85);

        const seqName = (style === 'heavy_cleave' || style === 'flame_cone') ? style : 'slash_arc';
        const frameCount = seqName === 'flame_cone' ? 3 : 4;
        const fIdx = Math.min(frameCount - 1, Math.floor(progress * frameCount));

        const outerArc = this.vfxPool.spawnPixelFlat(seqName, fIdx, col, Math.min(1, ratio * 1.25), false);
        outerArc.position.set(fxX, baseY + 0.82, fxZ);
        outerArc.rotation.y = -yaw;
        const arcSpanScale = r * 2.15;
        // Scale X AND Z (flipping Z when `fx.flip` is true so forehand/backhand sweeps mirror cleanly in 3D!)
        outerArc.scale.set(arcSpanScale, 1, fx.flip ? -arcSpanScale : arcSpanScale);

        if (style === 'palm_seal' || style === 'red_cross' || style === 'sword_rune') {
          const ef = Math.min(2, Math.floor(progress * 3));
          const stamp = this.vfxPool.spawnPixelFlat(style, ef, col, Math.min(1, ratio * 1.15), false);
          stamp.position.set(
            fxX + Math.cos(yaw) * r * 0.55,
            baseY + 0.89,
            fxZ + Math.sin(yaw) * r * 0.55
          );
          stamp.rotation.y = -yaw;
          const ss = r * (1.2 + progress * 0.35);
          stamp.scale.set(ss, 1, ss);
        }

        for (let d = 0; d < 5; d++) {
          const a = yaw - 0.95 + (d / 4) * 1.9;
          const radOff = r * (0.85 + progress * 0.42);
          const spark = this.vfxPool.spawnSolid('box', d % 2 === 0 ? '#FFFBEB' : col, ratio, false);
          spark.position.set(
            Math.round((fxX + Math.cos(a) * radOff) * 16) / 16,
            baseY + 0.72 + ((d % 2) * 0.14),
            Math.round((fxZ + Math.sin(a) * radOff) * 16) / 16
          );
          spark.scale.set(0.125, 0.125, 0.125);
        }
      } else if (fx.kind === 'flame_cone' || fx.kind === 'flashlight_blast') {
        const r = Math.max(0.8, (fx.radius || 110) / PX_PER_UNIT);
        const yaw = fx.angle || 0;
        const fIdx = Math.min(2, Math.floor(progress * 3));
        const cone = this.vfxPool.spawnPixelFlat('flame_cone', fIdx, col, Math.min(1, ratio * 1.2), fx.kind === 'flashlight_blast');
        cone.position.set(
          fxX + Math.cos(yaw) * r * 0.38,
          baseY + 0.86,
          fxZ + Math.sin(yaw) * r * 0.38
        );
        cone.rotation.y = -yaw;
        cone.scale.set(r * 1.55, 1, r * (fx.kind === 'flashlight_blast' ? 0.95 : 1.35));
      } else if (fx.kind === 'palm_stamp' || fx.kind === 'red_cross' || fx.kind === 'sword_rune') {
        const seq = fx.kind === 'palm_stamp' ? 'palm_seal' : fx.kind;
        const szM = Math.max(1.1, ((fx.size || fx.radius || 76) / PX_PER_UNIT) * (1.35 + progress * 0.25));
        const fIdx = Math.min(2, Math.floor(progress * 3));
        const stamp = this.vfxPool.spawnPixelFlat(seq, fIdx, col, Math.min(1, ratio * 1.25), fx.kind === 'sword_rune');
        stamp.position.set(fxX, baseY + (fx.kind === 'sword_rune' ? 0.10 : 0.88), fxZ);
        stamp.rotation.y = fx.kind === 'sword_rune' ? stepT * 1.4 : -(fx.angle || 0);
        stamp.scale.set(szM, 1, szM);
      } else if (fx.kind === 'shockwave' || fx.kind === 'gold_boom') {
        const r = Math.max(0.4, ((fx.radius || 110) * (1.08 - ratio * 0.55)) / PX_PER_UNIT);
        const fIdx = Math.min(3, Math.floor(progress * 4));

        const pool = this.vfxPool.spawnPixelFlat('glow', 0, col, ratio * 0.24, true);
        pool.position.set(fxX, baseY + 0.05, fxZ);
        pool.scale.set(r * 1.95, 1, r * 1.95);

        const ring = this.vfxPool.spawnPixelFlat('shockwave_ring', fIdx, col, Math.min(1, ratio * 1.25), false);
        ring.position.set(fxX, baseY + 0.14, fxZ);
        ring.scale.set(r * 2.05, 1, r * 2.05);

        if (fx.kind === 'gold_boom' && fIdx <= 2) {
          const seal = this.vfxPool.spawnPixelFlat('sword_rune', Math.min(2, fIdx), col, ratio, false);
          seal.position.set(fxX, baseY + 0.18, fxZ);
          seal.rotation.y = stepT * 1.5;
          seal.scale.set(r * 1.5, 1, r * 1.5);
        }

        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI * 2) / 8;
          const radK = r * (0.94 + (k % 2) * 0.12);
          const hop = Math.abs(Math.sin(progress * Math.PI + k)) * 0.55;
          const ember = this.vfxPool.spawnSolid('box', k % 2 === 0 ? '#FFFBEB' : col, ratio, false);
          ember.position.set(
            Math.round((fxX + Math.cos(a) * radK) * 16) / 16,
            baseY + 0.18 + hop,
            Math.round((fxZ + Math.sin(a) * radK) * 16) / 16
          );
          ember.scale.set(0.14, 0.14, 0.14);
        }
      } else if (fx.kind === 'lightning') {
        const fIdx = Math.floor(elapsed * 24 + fx.x) % 3;
        const pool = this.vfxPool.spawnPixelFlat('glow', 0, col, ratio * 0.34, true);
        pool.position.set(fxX, baseY + 0.06, fxZ);
        pool.scale.set(3.6, 1, 3.6);

        const impactRing = this.vfxPool.spawnPixelFlat('shockwave_ring', Math.min(3, Math.floor(progress * 4)), col, Math.min(1, ratio * 1.25), false);
        impactRing.position.set(fxX, baseY + 0.12, fxZ);
        impactRing.scale.set(2.8, 1, 2.8);

        const bolt = this.vfxPool.spawnPixelBillboard('lightning_bolt', fIdx, col, Math.min(1, ratio * 1.25), false);
        bolt.position.set(fxX, baseY + 4.1, fxZ);
        bolt.scale.set(1.75, 8.4, 1);
      } else if (fx.kind === 'hit_spark') {
        const fIdx = Math.min(3, Math.floor(progress * 4));
        const sc = ((fx.size || 28) / 28) * (1.25 + progress * 0.4);
        const spark = this.vfxPool.spawnPixelBillboard('hit_spark', fIdx, col, Math.min(1, ratio * 1.25), false);
        spark.position.set(fxX, baseY + 0.92, fxZ);
        spark.scale.set(sc, sc, 1);
      }
    }

    // 3. Authentic Pixel-Art Player Projectiles (Sword Crescents, Flying Swords, Vermilion Talismans, Black Cards & Bullets!)
    for (const pr of engine.projectiles) {
      const px = to3DX(pr.x);
      const pz = to3DZ(pr.y);
      const ang = pr.angle || Math.atan2(pr.vy || 0, pr.vx || 1);
      const col = pr.color || '#FACC15';

      if (pr.kind === 'sword_crescent') {
        const wave = this.vfxPool.spawnPixelFlat('slash_arc', 1, col, 0.96, false);
        wave.position.set(px, 0.88, pz);
        wave.rotation.y = -ang;
        wave.scale.set(2.35, 1, 2.35);
      } else if (pr.kind === 'flying_sword') {
        const sw = this.vfxPool.spawnPixelFlat('proj_flying_sword', 0, '#FFFFFF', 1.0, false);
        sw.position.set(px, 0.92, pz);
        sw.rotation.y = -ang;
        sw.scale.set(2.1, 1, 1.05);
      } else if (pr.kind === 'talisman') {
        const tl = this.vfxPool.spawnPixelFlat('proj_talisman', 0, '#FFFFFF', 1.0, false);
        tl.position.set(px, 0.92, pz);
        tl.rotation.y = -ang + stepT * 6.0;
        tl.scale.set(1.35, 1, 1.0);
      } else if (pr.kind === 'black_card') {
        const bc = this.vfxPool.spawnPixelFlat('proj_black_card', 0, '#FFFFFF', 1.0, false);
        bc.position.set(px, 0.92, pz);
        bc.rotation.y = stepT * 9.0;
        bc.scale.set(1.25, 1, 0.92);
      } else {
        const m = this.vfxPool.spawnSolid('box', '#FFFBEB', 1.0, true);
        m.position.set(px, 0.88, pz);
        m.scale.set(0.62, 0.16, 0.22);
        m.rotation.y = -ang;
      }

      const gPool = this.vfxPool.spawnPixelFlat('glow', 0, col, 0.36, true);
      gPool.position.set(px, 0.06, pz);
      gPool.scale.set(2.1, 1, 2.1);

      for (let t = 1; t <= 2; t++) {
        const tr = this.vfxPool.spawnSolid('box', t === 1 ? '#FFFBEB' : col, 0.82 - t * 0.22, true);
        tr.position.set(
          Math.round((px - Math.cos(ang) * t * 0.42) * 16) / 16,
          0.88,
          Math.round((pz - Math.sin(ang) * t * 0.42) * 16) / 16
        );
        const sz = 0.16 - t * 0.03;
        tr.scale.set(sz, sz, sz);
      }
    }

    for (const b of engine.enemyProjectiles) {
      const bx = to3DX(b.x);
      const bz = to3DZ(b.y);
      const col = b.color || '#F43F5E';
      const orb = this.vfxPool.spawnSolid('oct', col, 1.0, true);
      orb.position.set(bx, 0.82, bz);
      orb.rotation.y = stepT * 5.0;
      orb.scale.set(0.38, 0.38, 0.38);
    }

    for (const db of engine.propDebris) {
      const c = this.vfxPool.spawnSolid('box', db.color || '#FACC15', 1.0, false);
      c.position.set(to3DX(db.x), Math.max(0.12, (db.z || 0) / PX_PER_UNIT), to3DZ(db.y));
      c.rotation.set(stepT * 6, stepT * 4, 0);
      c.scale.set(0.18, 0.18, 0.18);
    }
    for (const pt of engine.particles) {
      const p = this.vfxPool.spawnSolid('box', pt.color || '#FFFFFF', 0.9, true);
      p.position.set(to3DX(pt.x), 0.68, to3DZ(pt.y));
      p.scale.set(0.125, 0.125, 0.125);
    }

    // 6. 3D Glowing Weapon Loot Drops (Pixel Star Halo + Rarity Pillar + 3D Weapon)
    for (const wd of (engine.weaponDrops || [])) {
      if (!this._isVisibleInFrustum(wd.x, wd.y)) continue;
      const wx = to3DX(wd.x);
      const wz = to3DZ(wd.y);
      const wy = ((wd.z || 0) / PX_PER_UNIT) + 0.36 + Math.sin(stepT * 3.4 + wd.x) * 0.12;
      const col = wd.spec?.color || '#FACC15';

      const halo = this.vfxPool.spawnPixelFlat('shockwave_ring', 1, col, 0.88, true);
      halo.position.set(wx, ((wd.floorZ || 0) / PX_PER_UNIT) + 0.06, wz);
      halo.rotation.y = stepT * 1.4;
      halo.scale.set(1.55, 1, 1.55);

      const beam = this.vfxPool.spawnSolid('cyl', col, 0.30, true);
      beam.position.set(wx, ((wd.floorZ || 0) / PX_PER_UNIT) + 2.1, wz);
      beam.scale.set(0.52, 0.38, 0.52);

      const isGun = wd.spec?.mode === 'rapid_gun' || wd.spec?.mode === 'gatling' || wd.spec?.mode === 'launcher';
      const body = this.vfxPool.spawnSolid('box', col, 1.0, false);
      body.position.set(wx, wy, wz);
      body.rotation.y = wd.spin;
      body.rotation.z = isGun ? 0.15 : 0.62;
      body.scale.set(isGun ? 0.84 : 1.15, isGun ? 0.32 : 0.16, isGun ? 0.22 : 0.12);

      const core = this.vfxPool.spawnSolid('box', '#FFFFFF', 1.0, true);
      core.position.set(wx, wy + 0.05, wz);
      core.rotation.y = wd.spin;
      core.rotation.z = isGun ? 0.15 : 0.62;
      core.scale.set(isGun ? 0.42 : 0.86, 0.11, 0.14);
    }

    // 7. 3D Parabolic Ordnances + True 3D Ground Circular Stepped Pixel Target Reticles!
    for (const ord of (engine.ordnances || [])) {
      const tx = to3DX(ord.targetX);
      const tz = to3DZ(ord.targetY);
      const ty = ((ord.endZ || 0) / PX_PER_UNIT) + 0.06;
      const rM = (ord.blastRadius || 120) / PX_PER_UNIT;
      const ringCol = ord.fromPlayer ? '#FACC15' : '#F43F5E';
      const u = Math.min(1, ord.elapsed / Math.max(0.15, ord.flightDur || 0.9));

      const outer = this.vfxPool.spawnPixelFlat('pixel_reticle', Math.floor(stepT * 10) % 2, ringCol, 0.86, true);
      outer.position.set(tx, ty, tz);
      outer.scale.set(rM * 2.1, 1, rM * 2.1);

      const inner = this.vfxPool.spawnPixelFlat('shockwave_ring', 1, '#FFFFFF', 0.90, true);
      inner.position.set(tx, ty + 0.02, tz);
      const sInner = Math.max(0.35, rM * 2.0 * (1 - u * 0.82));
      inner.scale.set(sInner, 1, sInner);

      const ox = to3DX(ord.x);
      const oz = to3DZ(ord.y);
      const oy = Math.max(0.18, (ord.z || 12) / PX_PER_UNIT);
      const blinkWhite = ord.bounced && (Math.floor(elapsed * 22) % 2 === 0);
      const shellCol = blinkWhite ? '#FFFFFF' : (ord.spec?.fireColor || '#F97316');

      if (ord.spec?.meshStyle === 'crt_tv') {
        const tv = this.vfxPool.spawnSolid('box', '#1E293B', 1.0, false);
        tv.position.set(ox, oy, oz);
        tv.rotation.set(ord.spin * 0.6, ord.spin, 0.3);
        tv.scale.set(0.50, 0.42, 0.42);
        const scr = this.vfxPool.spawnSolid('box', blinkWhite ? '#F43F5E' : '#22D3EE', 1.0, true);
        scr.position.set(ox, oy + 0.02, oz + 0.05);
        scr.rotation.set(ord.spin * 0.6, ord.spin, 0.3);
        scr.scale.set(0.36, 0.28, 0.38);
      } else if (ord.spec?.meshStyle === 'pill_orb') {
        const pill = this.vfxPool.spawnSolid('oct', shellCol, 1.0, true);
        pill.position.set(ox, oy, oz);
        pill.rotation.set(ord.spin, ord.spin * 1.3, 0);
        pill.scale.set(0.50, 0.50, 0.50);
      } else {
        const casing = this.vfxPool.spawnSolid('box', '#3F6212', 1.0, false);
        casing.position.set(ox, oy, oz);
        casing.rotation.set(ord.spin, ord.spin * 0.8, 0.4);
        casing.scale.set(0.42, 0.26, 0.26);
        const warhead = this.vfxPool.spawnSolid('oct', shellCol, 1.0, true);
        warhead.position.set(ox, oy + 0.04, oz);
        warhead.scale.set(0.34, 0.34, 0.34);
      }
    }

    // 8. Authentic Metal-Slug Style 5-Frame Dithered Pixel Fireball Explosions + 3D Voxel Shrapnel!
    for (const ex of (engine.explosions3D || [])) {
      const pFrac = Math.min(1, ex.age / Math.max(0.1, ex.maxAge));
      const lifeRatio = 1 - pFrac;
      const exX = to3DX(ex.x);
      const exZ = to3DZ(ex.y);
      const exY = (ex.z || 0) / PX_PER_UNIT;
      const maxRM = (ex.radius || 120) / PX_PER_UNIT;
      const fIdx = Math.min(4, Math.floor(pFrac * 5));

      const groundWave = this.vfxPool.spawnPixelFlat('shockwave_ring', Math.min(3, fIdx), ex.fireColor || '#F97316', Math.min(1, lifeRatio * 1.2), false);
      groundWave.position.set(exX, exY + 0.12, exZ);
      const gwS = maxRM * (0.85 + pFrac * 1.25);
      groundWave.scale.set(gwS, 1, gwS);

      const mainFire = this.vfxPool.spawnPixelBillboard(
        'explosion_fireball',
        fIdx,
        '#FFFFFF',
        Math.min(1, lifeRatio * 1.3),
        false
      );
      mainFire.position.set(exX, exY + 1.05 + pFrac * 0.95, exZ);
      const mfS = maxRM * (1.1 + pFrac * 0.75);
      mainFire.scale.set(mfS, mfS, 1);

      for (const sm of ex.smokePuffs) {
        const sx = exX + sm.ox / PX_PER_UNIT;
        const sz = exZ + sm.oy / PX_PER_UNIT;
        const sy = exY + (sm.oz + ex.age * sm.riseSpd) / PX_PER_UNIT;
        const subIdx = Math.min(4, Math.max(1, fIdx + (sm.ox > 0 ? 1 : 0)));
        const puff = this.vfxPool.spawnPixelBillboard(
          'explosion_fireball',
          subIdx,
          '#FFFFFF',
          Math.min(1, lifeRatio * 1.15),
          false
        );
        puff.position.set(sx, sy, sz);
        const sc = (sm.scaleM + pFrac * 0.95) * 1.15;
        puff.scale.set(sc, sc, 1);
      }

      for (const sh of ex.shrapnel) {
        const cube = this.vfxPool.spawnSolid('box', sh.color, Math.min(1, lifeRatio * 1.3), false);
        cube.position.set(to3DX(sh.x), Math.max(0.08, sh.z / PX_PER_UNIT), to3DZ(sh.y));
        cube.rotation.set(ex.age * 11, ex.age * 8, 0);
        cube.scale.setScalar(sh.sizeM);
      }
    }

    this.vfxPool.endFrame();
  }
}
