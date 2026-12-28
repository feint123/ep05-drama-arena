/**
 * HD2DTextures — 程序化 16-bit 像素艺术纹理工厂（严格 NearestFilter，恒定 16px/m 纹素密度）
 *
 * V29 全面补齐所有 3D 建筑室内外、全 23 类 3D 交互道具、修仙 3D 妖兽/奇珍异宝、
 * 写实道路交通设施与树叶草丛的精细像素贴图——彻底消灭无贴图纯色粗糙几何块！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';

export function makePixelCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true }) || c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

/**
 * Converts a procedural 2D pixel canvas into a pure CPU-backed `THREE.DataTexture`
 * (pre-flipped in row order so `flipY = false` works identically in WebGL2 & WebGL1),
 * and immediately shrinks the temporary `<canvas>` to `0×0` so Chrome's GPU process
 * releases 100% of 2D Canvas Metal IOSurface memory and textures survive context rebuilds.
 */
export function canvasToPixelTexture(canvas, optsOrRepeatX = {}, maybeRepeatY = undefined) {
  let repeatX = 1;
  let repeatY = 1;
  let linear = false;
  if (typeof optsOrRepeatX === 'number') {
    repeatX = optsOrRepeatX;
    repeatY = typeof maybeRepeatY === 'number' ? maybeRepeatY : 1;
  } else if (optsOrRepeatX && typeof optsOrRepeatX === 'object') {
    repeatX = optsOrRepeatX.repeatX ?? 1;
    repeatY = optsOrRepeatX.repeatY ?? 1;
    linear = Boolean(optsOrRepeatX.linear);
  }

  const w = Math.max(1, canvas.width | 0);
  const h = Math.max(1, canvas.height | 0);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) || canvas.getContext('2d');
  const src = ctx.getImageData(0, 0, w, h).data;
  const rowBytes = w * 4;
  const flipped = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const srcOff = y * rowBytes;
    const dstOff = (h - 1 - y) * rowBytes;
    flipped.set(src.subarray(srcOff, srcOff + rowBytes), dstOff);
  }

  // Immediately release Chrome 2D Canvas GPU IOSurface backing store
  canvas.width = 0;
  canvas.height = 0;

  return rawBytesToPixelTexture(flipped, w, h, { repeatX, repeatY, linear });
}

export function rawBytesToPixelTexture(flippedBytes, w, h, { repeatX = 1, repeatY = 1, linear = false } = {}) {
  const tex = new THREE.DataTexture(flippedBytes, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.flipY = false;
  tex.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  tex.minFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  tex.generateMipmaps = false;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  } else if ('encoding' in tex && THREE.sRGBEncoding) {
    tex.encoding = THREE.sRGBEncoding;
  }
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

const _texCache = new Map();
export function cachedTex(key, builder) {
  if (_texCache.has(key)) return _texCache.get(key);
  const res = builder();
  _texCache.set(key, res);
  return res;
}

export function markAllCachedTexturesNeedsUpdate() {
  for (const val of _texCache.values()) {
    if (!val) continue;
    if (val.isTexture) {
      val.needsUpdate = true;
    } else {
      if (val.map?.isTexture) val.map.needsUpdate = true;
      if (val.emissiveMap?.isTexture) val.emissiveMap.needsUpdate = true;
    }
  }
}

