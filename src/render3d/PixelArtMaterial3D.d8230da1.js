/**
 * PixelArtMaterial3D — 基于开源 Texel-Space Quantization + ProPixelizer 理念的真 3D 物体空间像素艺术材质系统
 *
 * V31.3 性能优化与防 Context Lost 强化：
 * - 引入静态材质自动共享池 (`_pixelMatCache`, `mat.userData.sharedPixelMat = true`)，将单张 160m×112m 大地图 ~850 个重复材质实例收敛至 ~65 个，
 *   大幅降低 macOS Metal 驱动着色器变体编译与 Uniform 绑定开销，同时确保切图 `disposeGroup` 绝不误删共享材质。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';

export const WORLD_TEXEL_DENSITY = 16.0;

const _depthMatCache = new Map();
export function getAlphaCutoutDepthMaterial(map, alphaTest = 0.4) {
  if (!map) return null;
  const key = `${map.uuid}_${alphaTest}`;
  let mat = _depthMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map,
      alphaTest,
      side: THREE.DoubleSide,
    });
    mat.userData.sharedPixelMat = true;
    _depthMatCache.set(key, mat);
  }
  return mat;
}

const _pixelMatCache = new Map();

function serializeColorOpt(c) {
  if (c === undefined || c === null) return '';
  if (typeof c === 'string' || typeof c === 'number') return String(c);
  if (c.isColor) return c.getHexString();
  return String(c);
}

function buildPixelMatCacheKey(opts, texelDensity, bandCount, bevelStrength, grainStrength, isGround) {
  if (opts.unique) return null;
  const allowedKeys = new Set([
    'color', 'map', 'emissive', 'emissiveMap', 'emissiveIntensity',
    'transparent', 'opacity', 'alphaTest', 'side', 'depthWrite', 'depthTest', 'fog',
  ]);
  for (const k of Object.keys(opts)) {
    if (!allowedKeys.has(k)) return null;
  }
  return [
    serializeColorOpt(opts.color),
    opts.map?.uuid || '',
    serializeColorOpt(opts.emissive),
    opts.emissiveMap?.uuid || '',
    opts.emissiveIntensity ?? 1,
    opts.transparent ? 1 : 0,
    opts.opacity ?? 1,
    opts.alphaTest ?? 0,
    opts.side ?? THREE.FrontSide,
    opts.depthWrite ?? 1,
    opts.depthTest ?? 1,
    opts.fog ?? 1,
    texelDensity,
    bandCount,
    isGround ? 0 : bevelStrength,
    isGround ? 0.022 : grainStrength,
    isGround ? 1 : 0,
  ].join('|');
}

export function markSharedMaterialsNeedsUpdate() {
  for (const mat of _pixelMatCache.values()) {
    mat.needsUpdate = true;
  }
  for (const dMat of _depthMatCache.values()) {
    dMat.needsUpdate = true;
  }
}

export function pixelMat(opts = {}) {
  const {
    roughness,
    metalness,
    gradientMap,
    unique = false,
    texelDensity = WORLD_TEXEL_DENSITY,
    bandCount = 5.0,
    bevelStrength = 0.13,
    grainStrength = 0.036,
    isGround = false,
    ...cleanOpts
  } = opts;

  const matCacheKey = unique
    ? null
    : buildPixelMatCacheKey(cleanOpts, texelDensity, bandCount, bevelStrength, grainStrength, isGround);
  if (matCacheKey && _pixelMatCache.has(matCacheKey)) {
    return _pixelMatCache.get(matCacheKey);
  }

  const mat = new THREE.MeshLambertMaterial(cleanOpts);
  mat.extensions = { derivatives: true };

  mat.userData.pixelUniforms = {
    uTexelDensity: { value: texelDensity },
    uBandCount: { value: bandCount },
    uBevelStrength: { value: isGround ? 0.0 : bevelStrength },
    uGrainStrength: { value: isGround ? 0.018 : grainStrength },
    uIsGround: { value: isGround ? 1.0 : 0.0 },
  };

  const programCacheKey = `px3d_v41_${isGround ? 'g' : 'o'}_${texelDensity}_${bandCount}`;
  mat.customProgramCacheKey = () => programCacheKey;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTexelDensity = mat.userData.pixelUniforms.uTexelDensity;
    shader.uniforms.uBandCount = mat.userData.pixelUniforms.uBandCount;
    shader.uniforms.uBevelStrength = mat.userData.pixelUniforms.uBevelStrength;
    shader.uniforms.uGrainStrength = mat.userData.pixelUniforms.uGrainStrength;
    shader.uniforms.uIsGround = mat.userData.pixelUniforms.uIsGround;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vPxWorldPos;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vec4 pxWorldPos4 = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  pxWorldPos4 = instanceMatrix * pxWorldPos4;
#endif
pxWorldPos4 = modelMatrix * pxWorldPos4;
vPxWorldPos = pxWorldPos4.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vPxWorldPos;
uniform float uTexelDensity;
uniform float uBandCount;
uniform float uBevelStrength;
uniform float uGrainStrength;
uniform float uIsGround;

float pxHash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec2 pxComputeScreenDelta(vec3 worldPos, vec3 snappedWorld) {
  vec3 dWdx = dFdx(worldPos);
  vec3 dWdy = dFdy(worldPos);
  vec3 err = snappedWorld - worldPos;
  float a = dot(dWdx, dWdx);
  float b = dot(dWdx, dWdy);
  float d = dot(dWdy, dWdy);
  float det = a * d - b * b;
  if (det <= 1e-8) return vec2(0.0);
  vec2 rhs = vec2(dot(err, dWdx), dot(err, dWdy));
  vec2 delta = vec2(d * rhs.x - b * rhs.y, -b * rhs.x + a * rhs.y) / det;
  return clamp(delta, vec2(-1.35), vec2(1.35));
}`
      )
      .replace(
        '#include <lights_fragment_begin>',
        `vec3 pxTexelCell = floor(vPxWorldPos * uTexelDensity);
vec3 pxSnappedWorld = (pxTexelCell + 0.5) / uTexelDensity;
vec2 pxScreenDelta = pxComputeScreenDelta(vPxWorldPos, pxSnappedWorld);
vec3 pxSnappedViewPos = vViewPosition + dFdx(vViewPosition) * pxScreenDelta.x + dFdy(vViewPosition) * pxScreenDelta.y;
` +
        THREE.ShaderChunk.lights_fragment_begin
          .replace(
            'vec3 geometryPosition = - vViewPosition;',
            'vec3 geometryPosition = - pxSnappedViewPos;'
          )
          .replace(
            /vDirectionalShadowCoord\[\s*i\s*\]/g,
            '(vDirectionalShadowCoord[ i ] + dFdx(vDirectionalShadowCoord[ i ]) * pxScreenDelta.x + dFdy(vDirectionalShadowCoord[ i ]) * pxScreenDelta.y)'
          )
      )
      .replace(
        'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
        `vec3 pxSafeAlbedo = max(diffuseColor.rgb, vec3(0.008));
vec3 pxDirectIrr = reflectedLight.directDiffuse / pxSafeAlbedo;
vec3 pxIndirectIrr = reflectedLight.indirectDiffuse / pxSafeAlbedo;

float pxDirectMag = max(pxDirectIrr.r, max(pxDirectIrr.g, pxDirectIrr.b));
vec3 pxFinalDirect;
float pxSteppedMag;
if (uIsGround > 0.5) {
  // Smooth soft-rolled HD-2D ground illumination: eliminates harsh concentric point-light bullseye rings & jagged shadow bites!
  pxFinalDirect = pxDirectIrr / (1.0 + pxDirectMag * 0.42);
  pxSteppedMag = clamp(pxDirectMag, 0.0, 1.0);
} else {
  // Crisp 5-band pixel-art cel shading locked to 3D buildings, props, mounts & rocks!
  float pxBandVal = pxDirectMag * uBandCount;
  pxSteppedMag = (floor(pxBandVal) + smoothstep(0.82, 0.99, fract(pxBandVal))) / uBandCount;
  pxFinalDirect = (pxDirectMag > 0.0001) ? (pxDirectIrr * (pxSteppedMag / pxDirectMag)) : vec3(0.0);
}

float pxShadowFactor = 1.0 - clamp(pxSteppedMag * 1.25, 0.0, 1.0);
vec3 pxCoolBounce = pxIndirectIrr * mix(vec3(1.0), vec3(0.88, 0.93, 1.10), pxShadowFactor * 0.55);

float pxMicro = (pxHash31(pxTexelCell) - 0.5) * uGrainStrength;
float pxNormalEdge = clamp(length(fwidth(normal)) * 1.5, 0.0, 1.0);
float pxUpCatch = clamp(normal.y * 0.5 + 0.5, 0.25, 1.0);
vec3 pxBevel = diffuseColor.rgb * (pxNormalEdge * uBevelStrength * pxUpCatch * (0.45 + pxSteppedMag));

vec3 outgoingLight = diffuseColor.rgb * (pxFinalDirect + pxCoolBounce + pxMicro) + pxBevel + totalEmissiveRadiance;`
      );
  };

  if (matCacheKey) {
    mat.userData.sharedPixelMat = true;
    _pixelMatCache.set(matCacheKey, mat);
  }

  return mat;
}
