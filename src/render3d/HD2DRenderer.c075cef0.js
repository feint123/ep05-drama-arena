/**
 * HD2DRenderer — V32/V35 160m×112m 大世界真 3D 纹素空间像素渲染器核心管线
 */
import * as THREE from '../../vendor/three.module.76dea815.js';
import { HD2DPostProcess } from './HD2DPostProcess.85d3a5d7.js';
import {
  HD2DWorldBuilder3D,
  PX_PER_UNIT,
  to3DX,
  to3DZ,
} from './HD2DWorldBuilder3D.1f144b9b.js';
import * as HD2DTexModule from './HD2DTextures.e67b1d15.js';
import * as PixelArtMatModule from './PixelArtMaterial3D.18ff8549.js';
import * as GrassCrowdModule from './InteractiveGrassAndCrowd3D.ff54384c.js';
import { getElevationPxAt } from './MountainPeaks3D.b1438b47.js';
import * as PixelVfxModule from './PixelVfxAtlas3D.de86a09b.js';
import * as CritterRigModule from '../render/ProceduralPixelCritterRig.59068cd6.js';
import * as MountBeastRigModule from '../render/ProceduralPixelMountBeastRig.f09f883d.js';
import { INTERIOR_CENTER_X, INTERIOR_CENTER_Y } from './MultiFloorInterior3D.bc568b5e.js';
import { SPRITE_CANVAS_SIZE, PixelBillboardPool, VfxMeshPool } from './renderer/PixelPools3D.9a99906e.js';
import {
  DYNAMIC_3D_LIGHT_COUNT,
  configureLightingForScene,
  syncDynamic3DLights,
} from './renderer/DynamicLighting3D.a38c5500.js';
import {
  syncPlayerAndEnemies,
  syncMounts3D,
  syncTrafficAndRiders3D,
  syncVfx3D,
} from './renderer/EntityAndVfxSync3D.f7ef7ca0.js';

const RECOVERY_BACKOFF_MS = [480, 1400, 2800, 5000];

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
    return configureLightingForScene.call(this, sceneId);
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
      if (this._wasInPocketInterior !== inPocketInterior) {
        this.post.configureForScene(this.sceneId, inPocketInterior);
      }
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
    this.keyLight.position.set(px3 - 13, 25, pz3 + 16);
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
    return syncDynamic3DLights.call(this, engine, insideBuilding, inPocketInterior);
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
    return syncPlayerAndEnemies.call(this, engine, elapsed, inPocketInterior);
  }

  _syncMounts3D(engine, elapsed) {
    return syncMounts3D.call(this, engine, elapsed);
  }

  _syncTrafficAndRiders3D(engine, elapsed) {
    return syncTrafficAndRiders3D.call(this, engine, elapsed);
  }

  _syncVfx3D(engine, elapsed = 0) {
    return syncVfx3D.call(this, engine, elapsed);
  }
}
