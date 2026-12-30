/**
 * HD2DRenderer — V32/V35 160m×112m 大世界真 3D 纹素空间像素渲染器核心管线
 */
import * as THREE from '../../vendor/three.module.76dea815.js';
import { HD2DPostProcess } from './HD2DPostProcess.df7853af.js';
import {
  HD2DWorldBuilder3D,
  PX_PER_UNIT,
  to3DX,
  to3DZ,
} from './HD2DWorldBuilder3D.a2f370f5.js';
import * as HD2DTexModule from './HD2DTextures.8b95352e.js';
import * as PixelArtMatModule from './PixelArtMaterial3D.d8230da1.js';
import * as GrassCrowdModule from './InteractiveGrassAndCrowd3D.45814d7d.js';
import { getElevationPxAt } from './MountainPeaks3D.8798b606.js';
import * as PixelVfxModule from './PixelVfxAtlas3D.994cc5ff.js';
import * as CritterRigModule from '../render/ProceduralPixelCritterRig.2c703637.js';
import * as MountBeastRigModule from '../render/ProceduralPixelMountBeastRig.131dc4b4.js';
import { INTERIOR_CENTER_X, INTERIOR_CENTER_Y } from './MultiFloorInterior3D.077999d7.js';
import { SPRITE_CANVAS_SIZE, PixelBillboardPool, VfxMeshPool } from './renderer/PixelPools3D.a4b80af5.js';
import {
  DYNAMIC_3D_LIGHT_COUNT,
  configureLightingForScene,
  syncDynamic3DLights,
} from './renderer/DynamicLighting3D.9672c4e4.js';
import {
  syncPlayerAndEnemies,
  syncMounts3D,
  syncTrafficAndRiders3D,
  syncVfx3D,
} from './renderer/EntityAndVfxSync3D.ad6c4596.js';
import { preloadShanghaiGlbPacks, markShanghaiGlbMaterialsNeedsUpdate } from './models/BlenderShanghaiLandmarks3D.75f71b85.js';
import { markShanghaiPbrMapsNeedsUpdate } from './textures/ShanghaiPbrMaps3D.2b7ad762.js';
import { markShanghaiSurfaceMaterialsNeedsUpdate } from './textures/ShanghaiSurfaceMaterials3D.6853a4f5.js';
import { markShanghaiAssemblerMaterialsNeedsUpdate } from './models/ShanghaiModularAssembler3D.8a4b7334.js';
import { markAllMicroVoxelMaterialsNeedsUpdate, updateMicroVoxelShaderTime } from './world/VoxelMicroShader3D.c9d0ca2e.js';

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

    // Far plane = 650m so high God's-eye aerial diorama views never clip the 160m×112m world!
    this.camera = new THREE.PerspectiveCamera(26.5, 16 / 9, 1.0, 650);
    this.debugCameraOverride = null;
    this._savedFogDensity = 0.0018;
    this.camTarget = new THREE.Vector3(30, 1.05, 24);
    this.camPos = new THREE.Vector3(25, 24.4, 48.4);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    this.ambientLight = new THREE.AmbientLight('#5C789B', 0.18);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#96C0EC', '#59483B', 0.56);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFE6BF', 2.68);
    this.keyLight.position.set(-22, 24, 18);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 115;
    const d = 32;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.024;
    this.keyLight.shadow.radius = 3.0;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Subtle cool sky fill light so shadow faces keep blue sky bounce without flattening contrast
    this.fillLight = new THREE.DirectionalLight('#7AA8D8', 0.22);
    this.fillLight.position.set(28, 20, -22);
    this.fillLight.castShadow = false;
    this.scene.add(this.fillLight);

    // Procedural Twilight Studio PMREM Environment Map (modern PBR reflections for stone, brass, copper, glass & damp roads!)
    this._setupProceduralEnvMap();

    this.dynamicLights = [];
    for (let i = 0; i < DYNAMIC_3D_LIGHT_COUNT; i++) {
      const pl = new THREE.PointLight('#FFE4B5', 0.0, 10.0, 2.0);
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
    preloadShanghaiGlbPacks();

    this.resize(window.innerWidth || 1280, window.innerHeight || 720);
  }

  isReady() {
    return Boolean(this.available && !this.contextLost && this.renderer);
  }

  _setupProceduralEnvMap() {
    try {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0.0, '#1E437A');
      g.addColorStop(0.30, '#5A8EC9');
      g.addColorStop(0.48, '#FFC87A'); // Fiery golden-hour atmospheric horizon
      g.addColorStop(0.56, '#9B7558');
      g.addColorStop(1.0, '#1D222D');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 128);
      // Intense low sun disc + warm amber corona for rich specular reflections on water, glass & 24K gold
      const lobe1 = ctx.createRadialGradient(66, 48, 2, 66, 48, 44);
      lobe1.addColorStop(0, 'rgba(255, 250, 232, 1.0)');
      lobe1.addColorStop(0.26, 'rgba(255, 216, 144, 0.96)');
      lobe1.addColorStop(0.62, 'rgba(255, 174, 92, 0.36)');
      lobe1.addColorStop(1, 'rgba(255, 160, 82, 0.0)');
      ctx.fillStyle = lobe1;
      ctx.fillRect(18, 6, 104, 80);

      const lobe2 = ctx.createRadialGradient(192, 44, 4, 192, 44, 34);
      lobe2.addColorStop(0, 'rgba(130, 195, 255, 0.72)');
      lobe2.addColorStop(1, 'rgba(130, 195, 255, 0.0)');
      ctx.fillStyle = lobe2;
      ctx.fillRect(148, 10, 88, 72);

      const envTex = new THREE.CanvasTexture(c);
      envTex.mapping = THREE.EquirectangularReflectionMapping;
      if ('colorSpace' in envTex && THREE.SRGBColorSpace) envTex.colorSpace = THREE.SRGBColorSpace;
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      if (this._envRT) {
        try { this._envRT.dispose(); } catch { /* ignore lost GL */ }
        this._envRT = null;
      }
      this._envRT = pmrem.fromEquirectangular(envTex);
      this.scene.environment = this._envRT.texture;
      envTex.dispose();
      pmrem.dispose();
      c.width = 0;
      c.height = 0;
    } catch (err) {
      console.warn('[HD2DRenderer] Procedural PMREM setup skipped:', err);
    }
  }

  _createWebGLRenderer(targetCanvas) {
    const r = new THREE.WebGLRenderer({
      canvas: targetCanvas,
      antialias: true,
      alpha: false,
      depth: true,
      stencil: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    });
    const gl = r.getContext?.();
    if (!gl || gl.isContextLost?.()) {
      r.dispose?.();
      throw new Error('Newly created WebGL context is unavailable or still lost');
    }
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    if ('outputColorSpace' in r && THREE.SRGBColorSpace) {
      r.outputColorSpace = THREE.SRGBColorSpace;
    }
    r.toneMapping = THREE.NoToneMapping; // Handled cleanly by ACES Filmic in HD2DPostProcess!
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
    this.scene.environment = null;
    this._envRT = null;
    this._setupProceduralEnvMap();

    HD2DTexModule.markAllCachedTexturesNeedsUpdate?.();
    PixelVfxModule.markPixelVfxTexturesNeedsUpdate?.();
    GrassCrowdModule.markCrowdAtlasTexturesNeedsUpdate?.();
    CritterRigModule.markCritterAtlasTexturesNeedsUpdate?.();
    MountBeastRigModule.markMountBeastTexturesNeedsUpdate?.();
    PixelArtMatModule.markSharedMaterialsNeedsUpdate?.();
    markShanghaiPbrMapsNeedsUpdate?.();
    markShanghaiSurfaceMaterialsNeedsUpdate?.();
    markShanghaiAssemblerMaterialsNeedsUpdate?.();
    markShanghaiGlbMaterialsNeedsUpdate?.();
    markAllMicroVoxelMaterialsNeedsUpdate?.();
    if (this.vfxPool?.puffTex) this.vfxPool.puffTex.needsUpdate = true;
    if (this.vfxPool?.glowTex) this.vfxPool.glowTex.needsUpdate = true;

    // Refresh all live vfxGroup / actorGroup geometries, instanced buffers & materials on the new WebGL context!
    this.scene?.traverse?.((obj) => {
      if (obj.geometry?.attributes) {
        for (const attr of Object.values(obj.geometry.attributes)) {
          if (attr) {
            attr.clearUpdateRanges?.();
            attr.needsUpdate = true;
          }
        }
        if (obj.geometry.index) {
          obj.geometry.index.clearUpdateRanges?.();
          obj.geometry.index.needsUpdate = true;
        }
      }
      if (obj.isInstancedMesh) {
        if (obj.instanceMatrix) {
          obj.instanceMatrix.clearUpdateRanges?.();
          obj.instanceMatrix.needsUpdate = true;
        }
        if (obj.instanceColor) {
          obj.instanceColor.clearUpdateRanges?.();
          obj.instanceColor.needsUpdate = true;
        }
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.map) m.map.needsUpdate = true;
          if (m.emissiveMap) m.emissiveMap.needsUpdate = true;
          if (m.normalMap) m.normalMap.needsUpdate = true;
          if (m.roughnessMap) m.roughnessMap.needsUpdate = true;
          m.needsUpdate = true;
        }
      }
    });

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
    this._savedFogDensity = this.scene.fog?.density ?? 0.0018;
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
    const seamlessBldg = !inPocketInterior ? this.builder.buildingManager?.activeSeamlessBuilding : null;
    const insideBuilding = inPocketInterior ? mfi.activeSpec : (seamlessBldg?.spec || null);

    // Smooth camera zoom/pull blend for seamless in-world Shanghai interiors!
    const targetSeamless = seamlessBldg ? 1.0 : 0.0;
    this._seamlessIndoorBlend = (this._seamlessIndoorBlend || 0) + (targetSeamless - (this._seamlessIndoorBlend || 0)) * (1 - Math.exp(-rawDt * 6.0));
    const sb = this._seamlessIndoorBlend;

    // Toggle exterior vs Animal-Crossing spacious Multi-Floor Interior stage cleanly!
    this.worldGroup.visible = !inPocketInterior;
    this.trafficGroup.visible = !inPocketInterior;
    this.mountGroup.visible = !inPocketInterior;
    if (this.interiorGroup) this.interiorGroup.visible = inPocketInterior;

    this._indoorZoomBlend += ((inPocketInterior ? 1.0 : 0.0) - this._indoorZoomBlend) * (1 - Math.exp(-rawDt * 8.5));

    const finaleCam = engine.finaleDirector?.getCameraOverride?.() || null;
    const choiceCam = engine.choiceDirector?.getCameraOverride?.() || null;
    const dirCam = finaleCam || choiceCam || engine.director?.getCameraOverride?.() || null;

    const lookAheadX = (!inPocketInterior && !seamlessBldg && !dirCam && !engine.cutscene) ? THREE.MathUtils.clamp((engine.player.vx || 0) * 0.032, -11, 11) : 0;
    const lookAheadY = (!inPocketInterior && !seamlessBldg && !dirCam && !engine.cutscene) ? THREE.MathUtils.clamp((engine.player.vy || 0) * 0.028, -9, 9) : 0;
    const baseFocusX = inPocketInterior
      ? (INTERIOR_CENTER_X * 0.62 + engine.player.x * 0.38)
      : (dirCam ? dirCam.x : (engine.cutscene ? engine.cutscene.focusX : engine.player.x + lookAheadX));
    const baseFocusY = inPocketInterior
      ? (INTERIOR_CENTER_Y * 0.68 + engine.player.y * 0.32)
      : (dirCam ? dirCam.y : (engine.cutscene ? engine.cutscene.focusY : engine.player.y + lookAheadY));
    // Gently center camera inside the open dollhouse room while keeping street right outside visible!
    const focusX = seamlessBldg?.interiorBounds
      ? (baseFocusX * (1 - sb * 0.55) + seamlessBldg.interiorBounds.cx * (sb * 0.55))
      : baseFocusX;
    const focusY = seamlessBldg?.interiorBounds
      ? (baseFocusY * (1 - sb * 0.55) + (seamlessBldg.interiorBounds.cy + 16) * (sb * 0.55))
      : baseFocusY;
    const baseZoom = inPocketInterior
      ? 1.24
      : (dirCam ? dirCam.zoom : (engine.cutscene ? engine.cutscene.zoom : 1.04));
    const focusElevM = inPocketInterior
      ? ((mfi.playerHeightM || 0) * 0.52 + 1.25)
      : (getElevationPxAt(engine.scene?.activeBlueprint, focusX, focusY) / PX_PER_UNIT);

    const W = this.builder.worldW_M || 160;
    const H = this.builder.worldH_M || 112;
    const tx = inPocketInterior ? to3DX(focusX) : THREE.MathUtils.clamp(to3DX(focusX), 9.0, W - 9.0);
    const tz = inPocketInterior ? to3DZ(focusY) : THREE.MathUtils.clamp(to3DZ(focusY), 6.2, H - 3.0);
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

    // Authentic 3/4 Miniature Diorama Camera (~20° oblique yaw + telephoto 22° FOV so every building shows 2 walls + roof!)
    const distScale = 1 / Math.max(0.62, baseZoom);
    const orbitBias = (!inPocketInterior && dirCam) ? (dirCam.orbitYaw || 0) * 16.0 : 0.0;
    const pitchBias = (!inPocketInterior && dirCam) ? (dirCam.pitchBias || 0) * 15.0 : 0.0;
    const baseDioramaYawX = !inPocketInterior ? (-9.2 * distScale * (1 - sb)) : 0.0;
    const camH = (dirCam?.camHeightOverride != null && !inPocketInterior)
      ? (dirCam.camHeightOverride + this.camTarget.y - 0.85)
      : (((23.4 + pitchBias) * distScale) * (1 - sb) + 14.2 * sb + this.camTarget.y - 0.85);
    const camBack = (dirCam?.camBackOverride != null && !inPocketInterior)
      ? dirCam.camBackOverride
      : ((25.2 * distScale) * (1 - sb) + 12.6 * sb);
    const camYawX = (dirCam?.camHeightOverride != null && !inPocketInterior)
      ? (orbitBias * 0.4)
      : (baseDioramaYawX + orbitBias * distScale);
    this._activeCamHeightM = camH;

    const dbgCam = !inPocketInterior ? this.debugCameraOverride : null;
    if (dbgCam) {
      const targetFov = dbgCam.fov ?? 32;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(dbgCam.camX, dbgCam.camY, dbgCam.camZ);
      this.camera.lookAt(dbgCam.targetX, dbgCam.targetY, dbgCam.targetZ);
      this.camera.updateMatrixWorld();
      this.camTarget.set(dbgCam.targetX, dbgCam.targetY, dbgCam.targetZ);
      this._activeCamHeightM = Math.max(dbgCam.camY, 140);
      if (this.scene.fog && 'density' in this.scene.fog) {
        const baseD = this._savedFogDensity || 0.0018;
        this.scene.fog.density = baseD * Math.min(1.0, 24.0 / Math.max(24.0, dbgCam.camY)) * 0.25;
      }
      if (this.post?.uniforms?.uFogDensity) {
        this.post.uniforms.uFogDensity.value = 0.0;
        this.post.uniforms.uMaxFog.value = 0.0;
        this.post.uniforms.uVignette.value = 0.08;
        this.post.uniforms.uDofStrength.value = 0.28; // Subtle miniature tilt-shift edge softness on aerial shots!
      }
      this.post.updatePanOffset(0, 0);
    } else {
      if (Math.abs(this.camera.fov - 22.0) > 0.05) {
        this.camera.fov = 22.0;
        this.camera.updateProjectionMatrix();
        this.post.configureForScene(this.sceneId, inPocketInterior);
      }
      if (this.post?.uniforms?.uDofStrength && !inPocketInterior) {
        this.post.uniforms.uDofStrength.value = 0.56;
      }
      if (this.scene.fog && 'density' in this.scene.fog && this._savedFogDensity != null) {
        this.scene.fog.density = this._savedFogDensity;
      }
      const snapStep = 0.03125;
      const rawCamX = this.camTarget.x + (shk.x || 0) * 0.03;
      const rawCamZ = this.camTarget.z;
      const snappedX = Math.round(rawCamX / snapStep) * snapStep;
      const snappedZ = Math.round(rawCamZ / snapStep) * snapStep;
      const remX = (rawCamX - snappedX) / (28.0 * distScale);
      const remZ = (rawCamZ - snappedZ) / (24.0 * distScale);

      this.camera.up.set(0, 1, 0);
      this.camera.position.set(snappedX + camYawX, camH + (shk.y || 0) * 0.02, snappedZ + camBack);
      this.camera.lookAt(snappedX, this.camTarget.y + 0.32, snappedZ - 1.0);
      if (dirCam?.roll && !inPocketInterior) {
        this.camera.rotateZ(dirCam.roll);
      }
      this.camera.updateMatrixWorld();
      this.post.updatePanOffset(remX, -remZ);
    }

    updateMicroVoxelShaderTime(elapsed);
    const px3 = to3DX(engine.player.x);
    const pz3 = to3DZ(engine.player.y);
    // Lower golden-hour cross-raking sun (West-North-West -> casts long cinematic diagonal shadows ACROSS streets!)
    this.keyLight.position.set(px3 - 34, 13.8, pz3 - 6);
    this.keyLight.target.position.set(px3, 0, pz3);
    this.keyLight.target.updateMatrixWorld();

    if (!inPocketInterior) {
      this.builder.chunkStreamer?.update(this.camTarget.x, this.camTarget.z, this._activeCamHeightM);
      this.builder.updateAnimations(simDt, elapsed, engine, engine.pedestrians);
      this.crowdAtlas.sync(engine.pedestrians, this.sceneId, elapsed, this.camTarget, engine.scene?.activeBlueprint);
    } else {
      this.crowdAtlas.sync([], this.sceneId, elapsed, this.camTarget, null);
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

    // Smooth native-HD camera motion (no forced low-res pixel snapping for modern HD-2D!)
    if (!dbgCam) {
      this.post.updatePanOffset(0, 0);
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
    if (entry.xrayMesh) entry.xrayMesh.position.y = entry.mesh.position.y;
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
