/**
 * WaterShaders3D — 16px/m 纹素空间 3D 物理光追水池与多级飞瀑 GLSL 着色器及水体预设
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { WORLD_TEXEL_DENSITY } from '../PixelArtMaterial3D.d8230da1.js';

export const PX_PER_UNIT = 32;
export const MAX_RIPPLES = 16;
export const MAX_REFLECT_BOXES = 16;
export const MAX_POINT_LIGHTS = 8;
export const MAX_SPLASH_PARTICLES = 240;

export function to3DX(px) { return px / PX_PER_UNIT; }
export function to3DZ(py) { return py / PX_PER_UNIT; }

export const WATER_STYLE_PRESETS = {
  urban_mirror: {
    shallow: '#1EAEC2',
    deep: '#0E5578',
    foam: '#E0F7FF',
    caustic: '#7DD3FC',
    skyTop: '#183656',
    skyHorizon: '#4A789B',
    curbBase: '#CBD5E1',
    curbDark: '#64748B',
    curbHi: '#F8FAFC',
    opacity: 0.92,
  },
  park_pond: {
    shallow: '#168E79',
    deep: '#073B37',
    foam: '#D1FAE5',
    caustic: '#6EE7B7',
    skyTop: '#144E5C',
    skyHorizon: '#5EEAD4',
    curbBase: '#94A3B8',
    curbDark: '#475569',
    curbHi: '#E2E8F0',
    opacity: 0.92,
  },
  jade_spring: {
    shallow: '#14B8A6',
    deep: '#064E4A',
    foam: '#CCFBF1',
    caustic: '#99F6E4',
    skyTop: '#0F766E',
    skyHorizon: '#A7F3D0',
    curbBase: '#E2E8F0',
    curbDark: '#94A3B8',
    curbHi: '#FFFFFF',
    opacity: 0.89,
  },
  spirit_canal: {
    shallow: '#0EA5E9',
    deep: '#082F49',
    foam: '#E0F2FE',
    caustic: '#7DD3FC',
    skyTop: '#0C4A6E',
    skyHorizon: '#67E8F9',
    curbBase: '#E2E8F0',
    curbDark: '#94A3B8',
    curbHi: '#FFFFFF',
    opacity: 0.9,
  },
  waterfall_plunge: {
    shallow: '#22D3EE',
    deep: '#0E4A67',
    foam: '#F0FDFF',
    caustic: '#A5F3FC',
    skyTop: '#155E75',
    skyHorizon: '#CFFAFE',
    curbBase: '#94A3B8',
    curbDark: '#475569',
    curbHi: '#E2E8F0',
    opacity: 0.92,
  },
  blood_moat: {
    shallow: '#7F1D3A',
    deep: '#1F0814',
    foam: '#FDA4AF',
    caustic: '#F43F5E',
    skyTop: '#1E1028',
    skyHorizon: '#9F1239',
    curbBase: '#475569',
    curbDark: '#1E293B',
    curbHi: '#64748B',
    opacity: 0.93,
  },
};


export function createPoolShaderMaterial(preset, poolBoundsVec4, depthM, useVertexEdgeDist = false, useEstuaryBlend = false) {
  const uniforms = {
    ...this.sharedUniforms,
    uShallowColor: { value: new THREE.Color(preset.shallow) },
    uDeepColor: { value: new THREE.Color(preset.deep) },
    uFoamColor: { value: new THREE.Color(preset.foam) },
    uCausticColor: { value: new THREE.Color(preset.caustic) },
    uSkyTop: { value: new THREE.Color(preset.skyTop) },
    uSkyHorizon: { value: new THREE.Color(preset.skyHorizon) },
    uPoolBounds: { value: poolBoundsVec4 },
    uPoolDepth: { value: depthM },
    uOpacity: { value: preset.opacity },
    uUseVertexEdgeDist: { value: useVertexEdgeDist ? 1.0 : 0.0 },
    uUseEstuaryBlend: { value: useEstuaryBlend ? 1.0 : 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: `
      ${useVertexEdgeDist ? 'attribute float aEdgeDist;' : ''}
      ${useEstuaryBlend ? 'attribute float aEstuaryT;\n      uniform float uTime;' : ''}
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vEdgeDist;
      varying float vEstuaryT;
      void main() {
        vUv = uv;
        vEdgeDist = ${useVertexEdgeDist ? 'aEdgeDist' : '0.0'};
        vEstuaryT = ${useEstuaryBlend ? 'aEstuaryT' : '0.0'};
        vec4 wp = modelMatrix * vec4(position, 1.0);
        ${useEstuaryBlend ? `
        float mouthSwell = smoothstep(0.05, 0.85, aEstuaryT);
        float waveY = 0.095 * sin(0.42 * (0.32 * wp.x + 0.947 * wp.z) - 1.55 * uTime)
                    + 0.058 * sin(0.56 * (-0.78 * wp.x + 0.625 * wp.z) - 1.85 * uTime);
        wp.y += mouthSwell * (0.04 + waveY * 0.55);` : ''}
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vEdgeDist;
      varying float vEstuaryT;

      uniform float uTime;
      uniform float uTexelDensity;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform vec3 uCausticColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec4 uPoolBounds;
      uniform float uPoolDepth;
      uniform float uOpacity;
      uniform float uUseVertexEdgeDist;
      uniform float uUseEstuaryBlend;

      uniform vec4 uRipples[${MAX_RIPPLES}];
      uniform vec4 uReflectBoxMin[${MAX_REFLECT_BOXES}];
      uniform vec4 uReflectBoxMax[${MAX_REFLECT_BOXES}];
      uniform vec4 uReflectBoxCol[${MAX_REFLECT_BOXES}];
      uniform int uReflectBoxCount;
      uniform vec4 uPointLightPos[${MAX_POINT_LIGHTS}];
      uniform vec3 uPointLightCol[${MAX_POINT_LIGHTS}];
      uniform vec4 uHeroPos;
      uniform vec3 uHeroCol;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float pixelCaustic(vec2 p, float t) {
        vec2 cell = floor(p * 1.35);
        vec2 f = fract(p * 1.35);
        float minD = 1.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            float h = hash21(cell + g);
            vec2 o = 0.5 + 0.38 * sin(t * 1.85 + 6.2831 * vec2(h, fract(h * 17.3)));
            float d = length(g + o - f);
            minD = min(minD, d);
          }
        }
        return smoothstep(0.32, 0.58, minD);
      }

      float intersectAABB(vec3 ro, vec3 rd, vec3 bMin, vec3 bMax, out vec3 hitN) {
        vec3 invD = 1.0 / max(abs(rd), vec3(1e-4)) * sign(rd + vec3(1e-7));
        vec3 t0s = (bMin - ro) * invD;
        vec3 t1s = (bMax - ro) * invD;
        vec3 tsmaller = min(t0s, t1s);
        vec3 tbigger = max(t0s, t1s);
        float tmin = max(tsmaller.x, max(tsmaller.y, tsmaller.z));
        float tmax = min(tbigger.x, min(tbigger.y, tbigger.z));
        if (tmax < max(tmin, 0.02)) return -1.0;
        float tHit = tmin > 0.02 ? tmin : tmax;
        vec3 hp = ro + rd * tHit;
        vec3 c = (bMin + bMax) * 0.5;
        vec3 halfS = max((bMax - bMin) * 0.5, vec3(0.01));
        vec3 d = abs(hp - c) / halfS;
        if (d.x > d.y && d.x > d.z) hitN = vec3(sign(hp.x - c.x), 0.0, 0.0);
        else if (d.z > d.y) hitN = vec3(0.0, 0.0, sign(hp.z - c.z));
        else hitN = vec3(0.0, 1.0, 0.0);
        return tHit;
      }

      void main() {
        // Authentic 16px/m texel-space pixel-art water locked to world grid across ALL water bodies
        // (pools, curved spline rivers, and organic polygon ponds)!
        vec2 texelXZ = (floor(vWorldPos.xz * uTexelDensity) + 0.5) / uTexelDensity;
        vec3 P = vec3(texelXZ.x, vWorldPos.y, texelXZ.y);
        float steppedT = floor(uTime * 12.0) / 12.0;

        float dLeft = P.x - uPoolBounds.x;
        float dRight = uPoolBounds.z - P.x;
        float dTop = P.z - uPoolBounds.y;
        float dBot = uPoolBounds.w - P.z;
        float borderDist = uUseVertexEdgeDist > 0.5
          ? max(0.0, vEdgeDist)
          : max(0.0, min(min(dLeft, dRight), min(dTop, dBot)));

        float dhx = cos(P.x * 2.35 + steppedT * 2.1) * 2.35 * 0.018 + cos((P.x - P.z) * 3.8 - steppedT * 2.7) * 0.014;
        float dhz = -sin(P.z * 2.05 - steppedT * 1.65) * 2.05 * 0.018 - cos((P.x - P.z) * 3.8 - steppedT * 2.7) * 0.014;
        float rippleFoam = 0.0;

        for (int i = 0; i < ${MAX_RIPPLES}; i++) {
          vec4 rp = uRipples[i];
          if (rp.w > 0.005 && rp.z < 3.6) {
            vec2 delta = P.xz - rp.xy;
            float dist = length(delta) + 0.001;
            float front = rp.z * 4.4;
            float band = exp(-abs(dist - front) * 2.15) * exp(-rp.z * 1.05) * rp.w;
            if (band > 0.003) {
              float phase = (dist - front) * 12.5;
              float dWave = cos(phase) * band * 0.26;
              dhx += (delta.x / dist) * dWave;
              dhz += (delta.y / dist) * dWave;
              rippleFoam += max(0.0, sin(phase)) * band * 0.65;
            }
          }
        }

        vec3 N = normalize(vec3(-floor(dhx * 48.0) / 48.0, 1.0, -floor(dhz * 48.0) / 48.0));
        vec3 V = normalize(cameraPosition - P);

        vec3 refrDir = refract(-V, N, 0.75);
        float localDepth = uPoolDepth * clamp(0.28 + borderDist * 0.65, 0.25, 1.0);
        vec2 bedXZ = P.xz + refrDir.xz * (localDepth / max(0.25, abs(refrDir.y)));
        vec2 bedTexel = floor(bedXZ * uTexelDensity) / uTexelDensity;

        // Crisp pool tile mortar for rectangular pools; gentle organic pebble variation on natural rivers/ponds
        float depthFactor = clamp(localDepth / 1.45, 0.0, 1.0);
        vec3 waterBase = mix(uShallowColor, uDeepColor, depthFactor);
        if (uUseVertexEdgeDist < 0.5) {
          vec2 tileGrid = abs(fract(bedTexel * 0.75) - 0.5);
          float bedMortar = step(0.45, max(tileGrid.x, tileGrid.y));
          waterBase *= (1.0 - bedMortar * 0.14 * (1.0 - depthFactor * 0.5));
        } else {
          float pebble = hash21(floor(bedTexel * 2.0));
          waterBase *= (0.94 + pebble * 0.12 * (1.0 - depthFactor * 0.5));
        }

        // Beer-Lambert depth absorption + 4-step dual-layer Voronoi pixel caustics!
        vec3 beerAbsorb = exp(-vec3(0.45, 0.18, 0.08) * localDepth);
        float c1 = pixelCaustic(bedTexel * 0.85, steppedT);
        float c2 = pixelCaustic(bedTexel * 1.25 + vec2(3.7, -2.1), -steppedT * 0.8);
        float causticVal = clamp((c1 * 0.62 + c2 * 0.48), 0.0, 1.0);
        float causticBand = floor(causticVal * 4.0) / 4.0;
        float causticStr = uUseVertexEdgeDist > 0.5
          ? (0.18 * (1.0 - depthFactor * 0.58))
          : (0.28 * (1.0 - depthFactor * 0.42));
        vec3 refractedCol = waterBase * mix(vec3(1.0), beerAbsorb, 0.45)
          + uCausticColor * (causticBand * causticStr);

        vec3 R = reflect(-V, N);
        R.y = max(R.y, 0.05);
        R = normalize(R);

        vec3 skyRefl = mix(uSkyHorizon, uSkyTop, clamp(pow(R.y, 0.62), 0.0, 1.0));
        float cloudNoise = hash21(floor((P.xz + R.xz * 8.0 + vec2(steppedT * 0.35, 0.0)) * 1.5));
        if (cloudNoise > 0.72 && R.y > 0.18) {
          skyRefl = mix(skyRefl, uFoamColor, 0.18);
        }

        // Analytic AABB ray-traced building & landmark reflections (warm lit windows + rippled shimmer!)
        vec3 tracedRefl = skyRefl;
        float closestT = 1e5;
        for (int b = 0; b < ${MAX_REFLECT_BOXES}; b++) {
          if (b >= uReflectBoxCount) break;
          vec3 hitN;
          float tHit = intersectAABB(P + vec3(0.0, 0.03, 0.0), R, uReflectBoxMin[b].xyz, uReflectBoxMax[b].xyz, hitN);
          if (tHit > 0.0 && tHit < closestT && tHit < 36.0) {
            closestT = tHit;
            vec3 hp = P + R * tHit;
            vec4 bCol = uReflectBoxCol[b];
            float shade = clamp(dot(hitN, uSunDir) * 0.45 + 0.65, 0.32, 1.1);
            vec3 facade = mix(uDeepColor, bCol.rgb * shade, 0.72);
            if (abs(hitN.y) < 0.5 && hp.y > 0.8) {
              vec2 winCell = fract(vec2((hp.x + hp.z) * 0.9, hp.y * 0.85));
              if (winCell.x > 0.25 && winCell.x < 0.75 && winCell.y > 0.28 && winCell.y < 0.76) {
                facade = mix(facade, mix(vec3(1.0, 0.9, 0.6), bCol.rgb * 1.4, 0.45), 0.35 + bCol.w * 0.35);
              }
            }
            float rippleBreak = 0.55 + 0.45 * step(0.15, sin(P.z * 5.2 + steppedT * 3.1 + P.x * 1.8));
            float distFade = clamp(1.0 - tHit / 36.0, 0.0, 1.0);
            tracedRefl = mix(skyRefl, facade, distFade * 0.56 * rippleBreak);
          }
        }

        if (uHeroPos.x > -900.0) {
          float tPlane = (uHeroPos.z - P.z) / (abs(R.z) < 0.05 ? 0.05 : R.z);
          if (tPlane > 0.1 && tPlane < 14.0) {
            vec3 hHit = P + R * tPlane;
            float dxH = abs(hHit.x - uHeroPos.x);
            float dyH = hHit.y - uHeroPos.y;
            if (dxH < 0.52 && dyH > 0.0 && dyH < uHeroPos.w) {
              tracedRefl = mix(tracedRefl, uHeroCol * 1.15, 0.68);
            }
          }
        }

        float fresnel = clamp(0.18 + 0.68 * pow(1.0 - max(dot(N, V), 0.0), 3.2), 0.15, 0.86);
        float fresnelStepped = floor(fresnel * 5.0) / 5.0;

        vec3 Hsun = normalize(uSunDir + V);
        float sunSpec = pow(max(dot(N, Hsun), 0.0), 72.0);
        float sunGlint = step(0.42, sunSpec) * 0.85 + step(0.16, sunSpec) * 0.25;
        vec3 specTotal = uSunColor * sunGlint;

        for (int li = 0; li < ${MAX_POINT_LIGHTS}; li++) {
          vec4 lp = uPointLightPos[li];
          if (lp.y > -100.0) {
            vec3 toL = lp.xyz - P;
            float dL = length(toL);
            if (dL < lp.w * 1.8 && dL > 0.05) {
              vec3 Ldir = toL / dL;
              vec3 Hl = normalize(Ldir + V);
              float att = clamp(1.0 - dL / (lp.w * 1.8), 0.0, 1.0);
              float pSpec = pow(max(dot(N, Hl), 0.0), 34.0) * att;
              float pBand = floor(pSpec * 4.0) / 4.0;
              specTotal += uPointLightCol[li] * (pBand * 1.15 + att * att * 0.14);
            }
          }
        }

        float shoreWave = 0.26 + 0.09 * sin(steppedT * 3.2 + (P.x + P.z) * 2.8);
        float foamMask = 0.0;
        if (borderDist < shoreWave) {
          foamMask = borderDist < shoreWave * 0.52 ? 0.92 : 0.48;
        }
        if (uUseEstuaryBlend > 0.5) {
          float bankFoamFade = 1.0 - smoothstep(0.10, 0.58, vEstuaryT);
          foamMask *= bankFoamFade;
        }
        foamMask = clamp(foamMask + floor(rippleFoam * 3.0) / 3.0, 0.0, 1.0);

        vec3 finalCol = mix(refractedCol, tracedRefl, fresnelStepped);
        finalCol += specTotal;
        finalCol = mix(finalCol, uFoamColor, foamMask * 0.82);

        float estuaryAlpha = 1.0;
        if (uUseEstuaryBlend > 0.5 && vEstuaryT > 0.001) {
          finalCol = mix(finalCol, mix(vec3(0.075, 0.46, 0.60), skyRefl, 0.35), smoothstep(0.08, 0.78, vEstuaryT) * 0.55);
          float estWarp = (hash21(floor(texelXZ * 1.4)) - 0.5) * 0.14
                        + sin(texelXZ.x * 0.42 + texelXZ.y * 0.34 - steppedT * 1.25) * 0.09;
          estuaryAlpha = 1.0 - smoothstep(0.16, 0.88, vEstuaryT + estWarp);
          if (estuaryAlpha < 0.015) discard;
        }

        // Perceptual-space pixel palette quantization (preserves dark water detail while keeping crisp bands!)
        vec3 perc = sqrt(max(finalCol, vec3(0.0)));
        perc = floor(perc * 28.0 + 0.5) / 28.0;
        finalCol = perc * perc;

        gl_FragColor = vec4(finalCol, clamp(uOpacity + foamMask * 0.06, 0.0, 0.98) * estuaryAlpha);
      }
    `,
  });
  return mat;
}



export function createWaterfallShaderMaterial(preset, widthM, heightM, splitterNormX = 0.46) {
  const uniforms = {
    ...this.sharedUniforms,
    uShallowColor: { value: new THREE.Color(preset.shallow) },
    uDeepColor: { value: new THREE.Color(preset.deep) },
    uFoamColor: { value: new THREE.Color(preset.foam) },
    uCausticColor: { value: new THREE.Color(preset.caustic) },
    uSkyTop: { value: new THREE.Color(preset.skyTop) },
    uSkyHorizon: { value: new THREE.Color(preset.skyHorizon) },
    uFallSize: { value: new THREE.Vector2(widthM, heightM) },
    uSplitterX: { value: splitterNormX },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uTexelDensity;
      void main() {
        vUv = uv;
        float steppedT = floor(uTime * 14.0) / 14.0;
        vec3 pos = position;
        // Subtle 1/16m pixel-quantized fluid sheet billow along Z
        float fallFrac = 1.0 - uv.y;
        float surge = sin(uv.y * 12.0 + steppedT * 9.5 + uv.x * 5.0) * 0.045 * sin(uv.y * 3.14159);
        pos.z += floor(surge * uTexelDensity + 0.5) / uTexelDensity;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      uniform float uTime;
      uniform float uTexelDensity;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform vec3 uCausticColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec2 uFallSize;
      uniform float uSplitterX;
      uniform vec4 uPointLightPos[${MAX_POINT_LIGHTS}];
      uniform vec3 uPointLightCol[${MAX_POINT_LIGHTS}];

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        // 1. Strict 16px/m Texel-Space UV Quantization!
        vec2 pxSize = max(vec2(8.0), uFallSize * uTexelDensity);
        vec2 qUv = (floor(vUv * pxSize) + 0.5) / pxSize;
        vec3 P = (floor(vWorldPos * uTexelDensity) + 0.5) / uTexelDensity;
        float steppedT = floor(uTime * 15.0) / 15.0;

        // Gravity acceleration: water speeds up & stretches vertically as it falls (top qUv.y=1 -> bottom qUv.y=0)
        float dropDist = 1.0 - qUv.y;
        float flowCoord = pow(dropDist + 0.18, 0.72) * uFallSize.y * 2.4 - steppedT * 3.85;

        // Multi-stream fluid ribbons + boulder-wake V-split turbulence!
        float streamA = valueNoise(vec2(qUv.x * uFallSize.x * 3.6, flowCoord * 1.35));
        float streamB = valueNoise(vec2(qUv.x * uFallSize.x * 7.2 + 4.1, flowCoord * 2.4 - steppedT * 1.6));
        float ribbon = streamA * 0.62 + streamB * 0.38;

        // Mid-cliff protruding wet boulder wake (around y=0.56, x=uSplitterX) creates a foamy V-shaped split!
        float wakeDy = 0.58 - qUv.y;
        float boulderFoam = 0.0;
        if (wakeDy > -0.05) {
          float wakeSpread = 0.055 + max(0.0, wakeDy) * 0.24;
          float dWake = abs(abs(qUv.x - uSplitterX) - wakeSpread * 0.65);
          boulderFoam = smoothstep(0.09, 0.015, dWake) * smoothstep(-0.05, 0.06, wakeDy) * (1.0 - wakeDy * 0.7);
        }

        // Surface normal perturbed by 3D fluid streams (quantized to crisp pixel clusters!)
        float nx = (streamA - 0.5) * 0.65;
        float ny = (streamB - 0.5) * 0.55;
        vec3 baseN = normalize(vWorldNormal);
        vec3 N = normalize(baseN + vec3(floor(nx * 12.0) / 12.0, floor(ny * 12.0) / 12.0, 0.22));
        vec3 V = normalize(cameraPosition - P);

        // 2. Wet Cliff-Stone Underwater Parallax Refraction + Beer-Lambert Jade/Cyan Absorption
        float sheetThick = clamp(0.35 + ribbon * 0.65, 0.25, 1.0);
        vec2 rockCell = floor(vec2(qUv.x * uFallSize.x + N.x * 0.14, qUv.y * uFallSize.y + N.y * 0.14) * 2.0);
        float wetRock = 0.82 + 0.18 * hash21(rockCell);
        vec3 bodyCol = mix(uDeepColor * wetRock, uShallowColor, sheetThick * 0.78);
        float caustic = step(0.62, ribbon);
        bodyCol += uCausticColor * (caustic * 0.26);

        // 3. Ray-Traced Sky/Horizon Fresnel + Sun & Dynamic 3D PointLight Specular Glints!
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uSkyHorizon, uSkyTop, clamp(R.y * 0.5 + 0.5, 0.0, 1.0));
        float fresnel = floor(clamp(0.24 + 0.68 * pow(1.0 - max(dot(N, V), 0.0), 2.4), 0.2, 0.88) * 4.0) / 4.0;
        vec3 litWater = mix(bodyCol, skyRefl, fresnel * 0.62);

        vec3 Hsun = normalize(uSunDir + V);
        float sunSpec = pow(max(dot(N, Hsun), 0.0), 42.0);
        vec3 specTotal = uSunColor * (step(0.36, sunSpec) * 0.72 + step(0.14, sunSpec) * 0.24);

        for (int li = 0; li < ${MAX_POINT_LIGHTS}; li++) {
          vec4 lp = uPointLightPos[li];
          if (lp.y > -100.0) {
            vec3 toL = lp.xyz - P;
            float dL = length(toL);
            if (dL < lp.w * 1.8 && dL > 0.05) {
              vec3 Hl = normalize(toL / dL + V);
              float att = clamp(1.0 - dL / (lp.w * 1.8), 0.0, 1.0);
              float pBand = floor(pow(max(dot(N, Hl), 0.0), 26.0) * att * 4.0) / 4.0;
              specTotal += uPointLightCol[li] * (pBand * 1.15);
            }
          }
        }
        litWater += specTotal;

        // 4. Stepped Pixel Whitewater Crest Lip, Side Spray Fringe & Churning Impact Boil!
        float topCrest = smoothstep(0.84, 0.99, qUv.y) * (0.55 + 0.45 * streamA);
        float botChurn = smoothstep(0.24, 0.01, qUv.y) * (0.65 + 0.45 * streamB);
        float edgeSpray = smoothstep(0.14, 0.01, min(qUv.x, 1.0 - qUv.x)) * (0.5 + 0.5 * streamB);
        float streakFoam = step(0.74, ribbon + dropDist * 0.16) * 0.58;

        float totalFoam = clamp(topCrest + botChurn + boulderFoam + streakFoam + edgeSpray * 0.55, 0.0, 1.0);
        float steppedFoam = floor(totalFoam * 4.0 + 0.35) / 4.0;

        vec3 finalCol = mix(litWater, uFoamColor, steppedFoam * 0.88);
        finalCol = floor(finalCol * 32.0 + 0.5) / 32.0;

        // Crisp ragged pixel-dithered side edge alpha
        float edgeCut = min(qUv.x, 1.0 - qUv.x);
        if (edgeCut < 0.045 && streamB < 0.42) discard;

        float alpha = clamp(0.86 + steppedFoam * 0.12, 0.0, 0.98);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
  this.materials.push(mat);
  return mat;
}

