/**
 * propMeshHelpers — 3D 道具与载具共享材质/阴影网格辅助函数
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { pixelMat } from '../PixelArtMaterial3D.18ff8549.js';
import { createVolumetricConeTexture, createPixelGlowPoolTexture } from '../HD2DTextures.e67b1d15.js';

let _coneTex = null;
export function coneTex() {
  if (!_coneTex) _coneTex = createVolumetricConeTexture();
  return _coneTex;
}

let _glowTex = null;
export function glowTex() {
  if (!_glowTex) _glowTex = createPixelGlowPoolTexture();
  return _glowTex;
}

export function pMat(opts) {
  return pixelMat(opts);
}

export function addShadowMesh(parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
