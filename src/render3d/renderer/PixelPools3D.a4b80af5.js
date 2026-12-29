/**
 * PixelPools3D — 3D 像素角色公告板对象池与 16px/m 帧步进像素 VFX 网格池
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import * as HD2DTexModule from '../HD2DTextures.8b95352e.js';
import * as PixelArtMatModule from '../PixelArtMaterial3D.d8230da1.js';
import * as PixelVfxModule from '../PixelVfxAtlas3D.994cc5ff.js';

export const SPRITE_CANVAS_SIZE = 112;

export function hashKey(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export class PixelBillboardPool {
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

      // Behind-Building / Wall X-Ray Pixel Silhouette Pass (`THREE.GreaterDepth` renders ONLY occluded pixels!)
      const isPlayerKey = key === 'player';
      const isGhostKey = key.startsWith('afterimage_');
      let xrayMesh = null;
      if (!isGhostKey && !key.startsWith('traffic_')) {
        const xrayMat = new THREE.MeshBasicMaterial({
          map: tex,
          color: isPlayerKey ? '#38BDF8' : '#FB7185',
          transparent: true,
          opacity: isPlayerKey ? 0.54 : 0.44,
          alphaTest: 0.20,
          depthTest: true,
          depthFunc: THREE.GreaterDepth,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        xrayMesh = new THREE.Mesh(this.planeGeo, xrayMat);
        xrayMesh.rotation.x = -0.64;
        xrayMesh.renderOrder = 24;
        xrayMesh.userData.skipNormalPass = true;
      }

      const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
      shadow.userData.skipNormalPass = true;
      shadow.position.y = 0.03;

      const group = new THREE.Group();
      group.add(shadow, mesh);
      if (xrayMesh) group.add(xrayMesh);
      this.parent.add(group);
      entry = { group, mesh, xrayMesh, shadow, canvas, ctx, tex, canvasSize, hasDrawn: false, slot: hashKey(key) % 5 };
      this.entries.set(key, entry);
    }
    entry.group.visible = true;
    entry.mesh.castShadow = cast3DShadow;
    entry.mesh.scale.set(widthMeters, heightMeters, 1);
    entry.mesh.rotation.z = 0;
    entry.mesh.position.y = heightMeters * 0.42;
    if (entry.xrayMesh) {
      entry.xrayMesh.scale.set(widthMeters, heightMeters, 1);
      entry.xrayMesh.rotation.z = 0;
      entry.xrayMesh.position.y = heightMeters * 0.42;
      entry.xrayMesh.visible = false;
    }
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
    for (const [k, entry] of this.entries.entries()) {
      if (k !== 'player') {
        this.parent.remove(entry.group);
        entry.tex?.dispose?.();
        entry.mesh?.material?.dispose?.();
        entry.xrayMesh?.material?.dispose?.();
        if (entry.canvas) {
          entry.canvas.width = 0;
          entry.canvas.height = 0;
        }
        this.entries.delete(k);
      } else {
        entry.group.visible = false;
        entry.hasDrawn = false;
        if (entry.tex) entry.tex.needsUpdate = true;
      }
    }
  }
}

/**
 * V32 Authentic 16px/m Frame-Stepped Pixel-Art 3D VFX Pool
 * Uses NearestFilter integer-pixel dithered sprite sequences (`PixelVfxAtlas3D`) + crisp 3D voxel cubes/pillars.
 */
export class VfxMeshPool {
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

