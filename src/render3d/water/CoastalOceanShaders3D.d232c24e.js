/**
 * CoastalOceanShaders3D — Research-Backed 16px/m Pixel-Art Gerstner Ocean, Physically-Based
 * Wet/Dry Beach Sand BRDF (Journey GDC 2013 + Lekner & Dorf 1988 + Jensen 1999), and
 * Bayer-Dithered Volumetric Coastal Sea-Mist Shaders.
 *
 * All three shaders share `sharedWaterUniforms` (`uTime`, `uTexelDensity`, `uSunDir`,
 * `uSunColor`, `uRipples`, `uPointLightPos`, `uPointLightCol`) so lighting, ripples,
 * swash run-up, and ocean buoyancy stay 100% locked together.
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { WORLD_TEXEL_DENSITY } from '../PixelArtMaterial3D.d8230da1.js';
import { MAX_RIPPLES, MAX_POINT_LIGHTS } from './WaterShaders3D.83d787ae.js';

const SHARED_COASTAL_GLSL = `
  float coastHash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float coastValueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = coastHash21(i);
    float b = coastHash21(i + vec2(1.0, 0.0));
    float c = coastHash21(i + vec2(0.0, 1.0));
    float d = coastHash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float coastFbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * coastValueNoise(p);
      p = p * 2.03 + vec2(13.7, -7.3);
      a *= 0.5;
    }
    return v;
  }

  float coastPixelCaustic(vec2 p, float t) {
    vec2 cell = floor(p * 1.25);
    vec2 f = fract(p * 1.25);
    float minD = 1.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        float h = coastHash21(cell + g);
        vec2 o = 0.5 + 0.36 * sin(t * 1.75 + 6.2831 * vec2(h, fract(h * 17.3)));
        float d = length(g + o - f);
        minD = min(minD, d);
      }
    }
    return smoothstep(0.30, 0.58, minD);
  }

  float coastBayer4(vec2 fragPx) {
    vec2 p = mod(floor(fragPx), 4.0);
    float x = p.x;
    float y = p.y;
    float idx = 0.0;
    if (y < 0.5) {
      idx = x < 0.5 ? 0.0 : (x < 1.5 ? 8.0 : (x < 2.5 ? 2.0 : 10.0));
    } else if (y < 1.5) {
      idx = x < 0.5 ? 12.0 : (x < 1.5 ? 4.0 : (x < 2.5 ? 14.0 : 6.0));
    } else if (y < 2.5) {
      idx = x < 0.5 ? 3.0 : (x < 1.5 ? 11.0 : (x < 2.5 ? 1.0 : 9.0));
    } else {
      idx = x < 0.5 ? 15.0 : (x < 1.5 ? 7.0 : (x < 2.5 ? 13.0 : 5.0));
    }
    return (idx + 0.5) / 16.0;
  }

  // Exact match to sampleCoastalSwashM() in shanghaiGeography.js
  float coastalSwashM(vec2 xz, float t) {
    float phaseWarp = 0.55 * sin(xz.x * 0.16 + xz.y * 0.13) + 0.35 * cos(xz.x * 0.31 - xz.y * 0.24);
    float ph = t * 1.18 + phaseWarp;
    float u = 0.5 + 0.5 * sin(ph + 0.28 * sin(ph));
    float s2 = sin(t * 2.36 + phaseWarp * 1.6 - 0.85);
    return 0.42 + (0.72 * pow(max(u, 0.0001), 1.35) + 0.28 * (0.5 + 0.5 * s2)) * 2.85;
  }

  float oceanShoalFactor(float depthM) {
    return smoothstep(-0.35, 1.2, depthM) * (1.0 + 0.38 * exp(-pow((depthM - 2.2) / 2.6, 2.0)));
  }
`;

function ensureSharedUniforms(sharedUniforms) {
  return {
    uTime: sharedUniforms?.uTime || { value: 0 },
    uTexelDensity: sharedUniforms?.uTexelDensity || { value: WORLD_TEXEL_DENSITY },
    uSunDir: sharedUniforms?.uSunDir || { value: new THREE.Vector3(-0.42, 0.72, 0.50).normalize() },
    uSunColor: sharedUniforms?.uSunColor || { value: new THREE.Color('#FFE2A8') },
    uRipples: sharedUniforms?.uRipples || {
      value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(-9999, -9999, 99, 0)),
    },
    uPointLightPos: sharedUniforms?.uPointLightPos || {
      value: Array.from({ length: MAX_POINT_LIGHTS }, () => new THREE.Vector4(0, -999, 0, 1)),
    },
    uPointLightCol: sharedUniforms?.uPointLightCol || {
      value: Array.from({ length: MAX_POINT_LIGHTS }, () => new THREE.Vector3(0, 0, 0)),
    },
  };
}

/**
 * 16px/m Pixel-Art Coastal Gerstner Ocean Shader:
 * - 4-component trochoidal Gerstner waves with shallow-water shoaling & breaker ridge
 * - Analytical tangent/binormal normals & Jacobian crest-folding whitecaps
 * - Beer-Lambert absorption + refracted golden sandbar Voronoi pixel caustics
 * - Backlit turquoise wave-crest Subsurface Scattering (SSS)
 * - 3-layer pixel foam: dynamic swash lace, breaking surf rollers, open-sea whitecaps
 * - Volumetric sea-mist horizon blend with Henyey-Greenstein sun forward-scattering
 */
export function createPixelOceanShaderMaterial(sharedUniforms = null) {
  const su = ensureSharedUniforms(sharedUniforms);
  const uniforms = {
    ...su,
    uShallowCol: { value: new THREE.Color('#20B7C9') },
    uMidCol: { value: new THREE.Color('#137698') },
    uDeepCol: { value: new THREE.Color('#092B48') },
    uSandbedCol: { value: new THREE.Color('#C4A56A') },
    uFoamCol: { value: new THREE.Color('#EFFBFF') },
    uSkyTop: { value: new THREE.Color('#183656') },
    uSkyHorizon: { value: new THREE.Color('#4A789B') },
    uMistCol: { value: new THREE.Color('#4B6D88') },
    uMistSunCol: { value: new THREE.Color('#9AB5C8') },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: `
      attribute float aCoastDepth;
      attribute vec2 aShoreNormal;
      attribute float aRiverMask;
      uniform float uTime;

      varying vec3 vWorldPos;
      varying float vCoastDepth;
      varying float vEffDepth;
      varying float vWaveH;
      varying float vJacobian;
      varying vec3 vGerstnerN;
      varying vec2 vShoreNormal;
      varying float vSwashM;
      varying float vBreakerPeak;
      varying float vRiverMask;

      ${SHARED_COASTAL_GLSL}

      void addGerstner(
        vec2 xz, float t, vec2 d, float k, float amp, float spd, float steep, float shoal, float horizMask,
        inout vec3 disp, inout vec3 tangent, inout vec3 binormal, inout float jxx, inout float jzz, inout float jxz
      ) {
        float a = amp * shoal;
        float q = steep * horizMask;
        float f = k * (d.x * xz.x + d.y * xz.y) - spd * t;
        float sf = sin(f);
        float cf = cos(f);
        disp.x += d.x * (q * a * cf);
        disp.z += d.y * (q * a * cf);
        disp.y += a * sf;

        float wa = k * a;
        tangent += vec3(-d.x * d.x * q * wa * sf, d.x * wa * cf, -d.x * d.y * q * wa * sf);
        binormal += vec3(-d.x * d.y * q * wa * sf, d.y * wa * cf, -d.y * d.y * q * wa * sf);

        jxx -= d.x * d.x * q * wa * sf;
        jzz -= d.y * d.y * q * wa * sf;
        jxz -= d.x * d.y * q * wa * sf;
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec2 baseXZ = wp.xz;
        float swashM = coastalSwashM(baseXZ, uTime);
        float shoal = oceanShoalFactor(aCoastDepth);
        shoal *= mix(1.0, 0.52, aRiverMask * smoothstep(5.5, 0.5, aCoastDepth));
        float horizMask = smoothstep(0.4, 2.2, aCoastDepth);

        vec3 disp = vec3(0.0);
        vec3 tangent = vec3(1.0, 0.0, 0.0);
        vec3 binormal = vec3(0.0, 0.0, 1.0);
        float jxx = 1.0;
        float jzz = 1.0;
        float jxz = 0.0;

        // Exact 4-component Gerstner wave parameters matched with OCEAN_WAVE_COMPONENTS
        addGerstner(baseXZ, uTime, vec2(0.32, 0.947), 0.42, 0.145, 1.55, 0.28, shoal, horizMask, disp, tangent, binormal, jxx, jzz, jxz);
        addGerstner(baseXZ, uTime, vec2(-0.78, 0.625), 0.56, 0.095, 1.85, 0.24, shoal, horizMask, disp, tangent, binormal, jxx, jzz, jxz);
        addGerstner(baseXZ, uTime, vec2(0.62, -0.785), 0.88, 0.055, 2.35, 0.22, shoal, horizMask, disp, tangent, binormal, jxx, jzz, jxz);
        addGerstner(baseXZ, uTime, vec2(-0.26, -0.965), 1.48, 0.026, 3.05, 0.18, shoal, horizMask, disp, tangent, binormal, jxx, jzz, jxz);

        // Shoreward-propagating coastal breaker roller aligned along aShoreNormal!
        float phaseWarp = 0.55 * sin(baseXZ.x * 0.16 + baseXZ.y * 0.13) + 0.35 * cos(baseXZ.x * 0.31 - baseXZ.y * 0.24);
        float surfEnv = smoothstep(-0.15, 0.85, aCoastDepth) * (1.0 - smoothstep(4.5, 9.5, aCoastDepth));
        float breakerPhase = aCoastDepth * 1.15 - uTime * 2.15 + phaseWarp * 1.2;
        float breakerPeak = pow(max(0.0, sin(breakerPhase)), 3.0) * surfEnv;
        breakerPeak *= (1.0 - aRiverMask * 0.92);
        float breakerH = breakerPeak * 0.16;
        disp.y += breakerH;

        vec3 nG = normalize(cross(binormal, tangent));
        // Blend slightly upward if needed for extreme steepness safety
        nG = normalize(vec3(nG.x, max(0.35, nG.y), nG.z));

        float effDepth = aCoastDepth + swashM;
        float inM = max(0.0, -aCoastDepth);
        float beachWaterlineY = -0.06 + 0.34 * pow(clamp(inM / 4.2, 0.0, 1.0), 0.80) + 0.032;
        float baseH = mix(-0.18, 0.14, smoothstep(-0.35, 1.2, effDepth));
        // Offshore water stays safely above submerged seabed (-0.08m..-1.65m) even in deep wave troughs!
        float seaY = baseH + disp.y;
        if (aCoastDepth > 0.25) {
          seaY = max(seaY, 0.02);
        }
        float beachY = mix(max(beachWaterlineY, seaY), seaY, clamp(aRiverMask * 1.4, 0.0, 1.0));
        float finalY = aCoastDepth < 0.0 ? beachY : seaY;
        // Smoothly tuck deep inland vertices far beneath dry sand/city slabs
        if (aCoastDepth < -4.2) {
          finalY = -0.55;
        }

        wp.x += disp.x;
        wp.z += disp.z;
        wp.y = finalY;

        vWorldPos = wp.xyz;
        vCoastDepth = aCoastDepth;
        vEffDepth = effDepth;
        vWaveH = disp.y;
        vJacobian = jxx * jzz - jxz * jxz;
        vGerstnerN = nG;
        vShoreNormal = aShoreNormal;
        vSwashM = swashM;
        vBreakerPeak = breakerPeak;
        vRiverMask = aRiverMask;

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;

      uniform float uTime;
      uniform float uTexelDensity;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec4 uRipples[${MAX_RIPPLES}];
      uniform vec4 uPointLightPos[${MAX_POINT_LIGHTS}];
      uniform vec3 uPointLightCol[${MAX_POINT_LIGHTS}];
      uniform vec3 uShallowCol;
      uniform vec3 uMidCol;
      uniform vec3 uDeepCol;
      uniform vec3 uSandbedCol;
      uniform vec3 uFoamCol;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uMistCol;
      uniform vec3 uMistSunCol;

      varying vec3 vWorldPos;
      varying float vCoastDepth;
      varying float vEffDepth;
      varying float vWaveH;
      varying float vJacobian;
      varying vec3 vGerstnerN;
      varying vec2 vShoreNormal;
      varying float vSwashM;
      varying float vBreakerPeak;
      varying float vRiverMask;

      ${SHARED_COASTAL_GLSL}

      void main() {
        // Strictly hug the dynamic surging/receding swash tongue on the beach!
        float edgeWarp = (coastValueNoise(floor(vWorldPos.xz * 2.0) * 0.25) - 0.5) * 0.32;
        float effD = vEffDepth + edgeWarp;
        if (effD < -0.18 || vCoastDepth < -4.1) discard;

        // 16px/m texel-space pixel-art anchor + 12fps stepped caustic/foam cadence
        vec2 texelXZ = (floor(vWorldPos.xz * uTexelDensity) + 0.5) / uTexelDensity;
        vec3 P = vec3(texelXZ.x, vWorldPos.y, texelXZ.y);
        float steppedT = floor(uTime * 12.0) / 12.0;

        // Texel-quantized micro-ripple normal + interactive ripples
        float dhx = cos(P.x * 2.1 + steppedT * 2.0) * 0.036 + cos((P.x - P.z) * 3.5 - steppedT * 2.4) * 0.024;
        float dhz = -sin(P.z * 1.9 - steppedT * 1.6) * 0.034 - cos((P.x - P.z) * 3.5 - steppedT * 2.4) * 0.024;

        float ripFoam = 0.0;
        for (int i = 0; i < ${MAX_RIPPLES}; i++) {
          vec4 rp = uRipples[i];
          if (rp.w > 0.01 && rp.z < 3.0) {
            vec2 delta = P.xz - rp.xy;
            float dist = length(delta) + 0.001;
            float front = rp.z * 4.1;
            float band = exp(-abs(dist - front) * 2.2) * exp(-rp.z * 1.0) * rp.w;
            if (band > 0.004) {
              float phase = (dist - front) * 11.5;
              float dWave = cos(phase) * band * 0.28;
              dhx += (delta.x / dist) * dWave;
              dhz += (delta.y / dist) * dWave;
              ripFoam += max(0.0, sin(phase)) * band * 0.72;
            }
          }
        }

        vec3 microN = vec3(-floor(dhx * 32.0) / 32.0, 0.0, -floor(dhz * 32.0) / 32.0);
        vec3 N = normalize(vGerstnerN + microN * 1.65);
        vec3 V = normalize(cameraPosition - P);

        // Beer-Lambert optical depth absorption + refracted golden sandbar Voronoi pixel caustics
        float waterDepth = max(0.04, effD * 0.26);
        vec3 absorb = exp(-vec3(0.58, 0.20, 0.08) * max(0.0, effD) * 0.42);
        float shallowMask = 1.0 - smoothstep(0.4, 6.2, effD);
        float deepMask = smoothstep(2.5, 22.0, effD);

        vec3 waterCol = mix(uShallowCol, uMidCol, smoothstep(0.2, 4.8, effD));
        waterCol = mix(waterCol, uDeepCol, deepMask);

        vec3 refrDir = refract(-V, N, 0.75);
        vec2 bedXZ = P.xz + refrDir.xz * (min(waterDepth, 1.4) / max(0.25, abs(refrDir.y)));
        vec2 bedTexel = floor(bedXZ * uTexelDensity) / uTexelDensity;
        float c1 = coastPixelCaustic(bedTexel * 0.65, steppedT);
        float c2 = coastPixelCaustic(bedTexel * 1.05 + vec2(3.1, -2.4), -steppedT * 0.8);
        float causticBand = floor(clamp(c1 * 0.6 + c2 * 0.48, 0.0, 1.0) * 4.0) / 4.0;

        // Blend visible refracted golden sandbar in shallow swash -> rich Beer-Lambert teal/sapphire offshore
        float beachOpen = 1.0 - clamp(vRiverMask * 0.90, 0.0, 0.90);
        vec3 sandTint = uSandbedCol * (0.76 + 0.36 * causticBand);
        vec3 bodyCol = mix(waterCol * mix(vec3(1.0), absorb, 0.35), sandTint, shallowMask * 0.42 * beachOpen);
        bodyCol += vec3(0.45, 0.90, 0.98) * (causticBand * 0.26 * shallowMask);

        // Backlit turquoise wave-crest Subsurface Scattering (SSS)
        vec3 sssDir = normalize(-uSunDir + N * 0.45);
        float sss = pow(clamp(dot(V, sssDir), 0.0, 1.0), 3.0) * smoothstep(0.05, 0.24, vWaveH);
        float sssStep = floor(sss * 4.0) / 4.0;
        bodyCol += vec3(0.16, 0.78, 0.72) * sssStep * 0.46;

        // Stepped Fresnel sky reflection
        vec3 R = reflect(-V, N);
        R.y = max(R.y, 0.05);
        vec3 skyRefl = mix(uSkyHorizon, uSkyTop, clamp(pow(R.y, 0.58), 0.0, 1.0));
        float cloudN = coastHash21(floor((P.xz + R.xz * 7.0 + vec2(steppedT * 0.3, 0.0)) * 0.9));
        if (cloudN > 0.78 && R.y > 0.16) {
          skyRefl = mix(skyRefl, uFoamCol, 0.15);
        }
        float fresnel = floor(clamp(0.14 + 0.72 * pow(1.0 - max(dot(N, V), 0.0), 3.0), 0.12, 0.84) * 5.0) / 5.0;
        vec3 col = mix(bodyCol, skyRefl, fresnel * 0.76);

        // Crisp stepped sun & dynamic point-light sparkles (pier lanterns shimmer on pixel waves!)
        vec3 Hsun = normalize(uSunDir + V);
        float sunSpec = pow(max(dot(N, Hsun), 0.0), 64.0);
        float sunGlint = step(0.42, sunSpec) * 0.85 + step(0.15, sunSpec) * 0.28;
        col += uSunColor * sunGlint * 0.95;

        for (int li = 0; li < ${MAX_POINT_LIGHTS}; li++) {
          vec4 lp = uPointLightPos[li];
          if (lp.y > -100.0) {
            vec3 toL = lp.xyz - P;
            float dL = length(toL);
            if (dL < lp.w * 2.0 && dL > 0.05) {
              vec3 Hl = normalize(toL / dL + V);
              float att = clamp(1.0 - dL / (lp.w * 2.0), 0.0, 1.0);
              float pBand = floor(pow(max(dot(N, Hl), 0.0), 30.0) * att * 4.0) / 4.0;
              col += uPointLightCol[li] * (pBand * 1.15 + att * att * 0.12);
            }
          }
        }

        // ==================== 3-LAYER PIXEL-ART COASTAL FOAM ====================
        // Pixel cellular lacy foam texture anchored to 16px/m texel space
        float foamCell = coastPixelCaustic(texelXZ * 1.4 + vec2(steppedT * 0.18, -steppedT * 0.14), steppedT * 0.65);
        float foamNoise = coastValueNoise(texelXZ * 2.2 - vShoreNormal * steppedT * 1.1);
        float laceTex = clamp(foamCell * 0.65 + foamNoise * 0.55, 0.0, 1.0);

        // Layer 1: Leading-edge swash lace foam hugging the dynamic waterline (opens cleanly at river mouths!)
        float swashRim = (1.0 - smoothstep(0.0, 0.72, max(0.0, effD))) * smoothstep(-0.18, 0.12, effD);
        float swashFront = step(0.32, swashRim * (0.62 + laceTex * 0.68)) * beachOpen;
        float swashTrail = smoothstep(0.45, 1.65, effD) * (1.0 - smoothstep(1.65, 2.5, effD)) * step(0.76, laceTex) * beachOpen;

        // Layer 2: Staggered onshore breaking surf roller bands (0.8m..8.5m offshore; suppressed across river mouths!)
        float surfZone = smoothstep(-0.15, 0.75, vCoastDepth) * (1.0 - smoothstep(5.5, 9.8, vCoastDepth));
        float rollerWarp = (coastValueNoise(texelXZ * 0.24) - 0.5) * 1.65;
        float rWave = sin(vCoastDepth * 1.35 - uTime * 2.2 + rollerWarp);
        float rollerBand = pow(max(0.0, rWave), 4.0) * surfZone;
        float breakerFoam = step(0.28, (rollerBand * 0.85 + vBreakerPeak * 0.75) * (0.55 + laceTex * 0.75)) * beachOpen;

        // Layer 3: Open-ocean Jacobian crest-folding whitecaps
        float crestFold = clamp((0.88 - vJacobian) * 3.4, 0.0, 1.0) + smoothstep(0.14, 0.28, vWaveH) * 0.75;
        float whitecapZone = smoothstep(2.2, 7.0, vCoastDepth);
        float whitecaps = step(0.58, crestFold * (0.45 + laceTex * 0.85)) * whitecapZone;

        float totalFoam = clamp(
          swashFront * 0.96 + swashTrail * 0.52 + breakerFoam * 0.92 + whitecaps * 0.76 + floor(ripFoam * 3.0) / 3.0,
          0.0,
          1.0
        );
        float steppedFoam = floor(totalFoam * 3.0 + 0.35) / 3.0;
        vec3 foamTint = mix(vec3(0.74, 0.90, 0.96), uFoamCol, 0.45 + steppedFoam * 0.55);
        col = mix(col, foamTint, steppedFoam * 0.92);

        // Perceptual-space pixel palette quantization (preserves rich twilight darks & crisp steps!)
        vec3 perc = sqrt(max(col, vec3(0.0)));
        perc = floor(perc * 28.0 + 0.5) / 28.0;
        col = perc * perc;

        // Integrated volumetric sea-mist horizon haze (Henyey-Greenstein Mie glow + gentle 4x4 Bayer dither!)
        float mistStart = 5.5;
        float mistT = clamp((vCoastDepth - mistStart) / 42.0, 0.0, 0.86);
        float viewDotSun = max(0.0, dot(-V, normalize(uSunDir)));
        float hgPhase = pow(viewDotSun, 4.0) * 0.65;
        vec3 mistHue = mix(uMistCol, uMistSunCol, hgPhase);
        float bayer = coastBayer4(gl_FragCoord.xy);
        float mistDither = smoothstep(bayer - 0.14, bayer + 0.14, mistT);
        float mistBlend = mix(mistT, mistDither, 0.28) * 0.72;
        col = mix(col, mistHue, mistBlend);

        float edgeAlpha = smoothstep(-0.18, 0.22, effD);
        float baseAlpha = mix(0.68, 0.96, smoothstep(0.0, 2.4, effD));
        float alpha = clamp(max(baseAlpha, steppedFoam * 0.94), 0.0, 0.98) * edgeAlpha;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Physically-Based Beach Sand Material:
 * - Built on `MeshPhysicalMaterial` (`clearcoat: 1.0`, `ior: 1.33`) so it receives real
 *   `PCFSoftShadowMap` shadows, PMREM sky reflections & all 6 dynamic `PointLight`s.
 * - Journey (GDC 2013): wind-blown aeolian ripples, powdery grazing diffuse warmth, and
 *   16px/m pixel-snapped quartz crystal micro-glints/sparkles on dry sunlit sand.
 * - Lekner & Dorf (1988) / Jensen (1999): porosity darkening + amber saturation shift,
 *   drastic roughness drop (`0.90` -> `0.24` damp -> `0.06` swash film), and mirror-glossy
 *   IOR 1.33 water film clearcoat synced dynamically with the ocean swash run-up!
 */
export function createPhysicalBeachSandMaterial(sharedUniforms = null) {
  const su = ensureSharedUniforms(sharedUniforms);
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFFFFF'),
    roughness: 0.88,
    metalness: 0.0,
    ior: 1.33,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.92,
  });

  mat.userData.sandUniforms = {
    uTime: su.uTime,
    uTexelDensity: su.uTexelDensity,
    uSunDir: su.uSunDir,
    uSunColor: su.uSunColor,
  };
  mat.customProgramCacheKey = () => 'ep05_physical_beach_sand_v1';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = mat.userData.sandUniforms.uTime;
    shader.uniforms.uTexelDensity = mat.userData.sandUniforms.uTexelDensity;
    shader.uniforms.uSunDir = mat.userData.sandUniforms.uSunDir;
    shader.uniforms.uSunColor = mat.userData.sandUniforms.uSunColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aShoreDistM;
attribute vec2 aShoreNormal;
varying vec3 vSandWorldPos;
varying float vShoreDistM;
varying vec2 vSandShoreNormal;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vec4 sandWp = modelMatrix * vec4(transformed, 1.0);
vSandWorldPos = sandWp.xyz;
vShoreDistM = aShoreDistM;
vSandShoreNormal = aShoreNormal;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vSandWorldPos;
varying float vShoreDistM;
varying vec2 vSandShoreNormal;
uniform float uTime;
uniform float uTexelDensity;
uniform vec3 uSunDir;
uniform vec3 uSunColor;

float sandHash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float sandValueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(sandHash21(i), sandHash21(i + vec2(1.0, 0.0)), f.x),
    mix(sandHash21(i + vec2(0.0, 1.0)), sandHash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float sandFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * sandValueNoise(p);
    p = p * 2.05 + vec2(9.1, -5.7);
    a *= 0.5;
  }
  return v;
}

float sandCaustic(vec2 p, float t) {
  vec2 cell = floor(p * 1.25);
  vec2 f = fract(p * 1.25);
  float minD = 1.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      float h = sandHash21(cell + g);
      vec2 o = 0.5 + 0.36 * sin(t * 1.75 + 6.2831 * vec2(h, fract(h * 17.3)));
      minD = min(minD, length(g + o - f));
    }
  }
  return smoothstep(0.30, 0.58, minD);
}

// Exact match to sampleCoastalSwashM() in shanghaiGeography.js
float sandSwashM(vec2 xz, float t) {
  float phaseWarp = 0.55 * sin(xz.x * 0.16 + xz.y * 0.13) + 0.35 * cos(xz.x * 0.31 - xz.y * 0.24);
  float ph = t * 1.18 + phaseWarp;
  float u = 0.5 + 0.5 * sin(ph + 0.28 * sin(ph));
  float s2 = sin(t * 2.36 + phaseWarp * 1.6 - 0.85);
  return 0.42 + (0.72 * pow(max(u, 0.0001), 1.35) + 0.28 * (0.5 + 0.5 * s2)) * 2.85;
}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
vec2 sandTexelXZ = (floor(vSandWorldPos.xz * uTexelDensity) + 0.5) / uTexelDensity;
float sandStepT = floor(uTime * 12.0) / 12.0;

// Dynamic swash line & wide asymmetric drying hysteresis (3.85m swash zone + 2.4m capillary damp decay!)
float percNoise = (sandFbm(vSandWorldPos.xz * 0.28) - 0.5) * 1.35;
float swashM = sandSwashM(vSandWorldPos.xz, uTime) + percNoise * 0.40;
float swashMaxM = 3.85 + percNoise;
float wavePhase = 0.5 + 0.5 * sin(uTime * 1.18 + 0.55 * sin(vSandWorldPos.x * 0.16 + vSandWorldPos.z * 0.13));

float inActiveSwash = smoothstep(swashM + 0.22, swashM - 0.14, vShoreDistM);
float inSwashZone = smoothstep(swashMaxM + 0.18, swashMaxM - 0.24, vShoreDistM);
float recededWet = inSwashZone * mix(0.84, 1.0, wavePhase);
float capillaryDecay = smoothstep(swashMaxM + 2.55, swashMaxM - 0.15, vShoreDistM);
float sandWetness = clamp(max(inActiveSwash, max(recededWet, capillaryDecay * 0.78)), 0.0, 1.0);
float sandWaterFilm = clamp(max(inActiveSwash, inSwashZone * mix(0.55, 0.94, wavePhase) * smoothstep(swashMaxM + 0.08, swashM - 0.12, vShoreDistM)), 0.0, 1.0);

// Rich sculpted coastal dry sand with visible aeolian dune shading & warm-to-taupe tonal rhythm!
float macroTone = sandFbm(vSandWorldPos.xz * 0.16) - 0.5;
float macroBroad = sin(vSandWorldPos.x * 0.22 + vSandWorldPos.z * 0.16) * 0.5 + 0.5;
float duneRippleCrest = sin(dot(vSandWorldPos.xz, normalize(vec2(0.80, 0.60))) * 6.8 + sandFbm(vSandWorldPos.xz * 0.35) * 2.8);
float rippleShade = (duneRippleCrest * 0.5 + 0.5) * (1.0 - sandWetness * 0.88);
float grainH = sandHash21(floor(vSandWorldPos.xz * uTexelDensity));
float shellH = sandHash21(floor(vSandWorldPos.xz * uTexelDensity) + vec2(41.7, 17.3));

vec3 dryLight = vec3(0.82, 0.63, 0.33); // sunlit golden crest
vec3 dryTrough = vec3(0.56, 0.41, 0.21); // warm ochre-taupe dune trough
vec3 drySand = mix(dryTrough, dryLight, clamp(0.45 + macroTone * 0.55 + (macroBroad - 0.5) * 0.28 + (rippleShade - 0.5) * 0.24, 0.0, 1.0));
drySand *= (0.94 + (grainH - 0.5) * 0.12);
if (shellH > 0.991) {
  drySand = mix(drySand, vec3(0.95, 0.90, 0.80), 0.82);
} else if (shellH > 0.90) {
  drySand *= 1.09;
}

// Lekner & Dorf (1988) / Jensen et al. (1999) porosity darkening & amber saturation shift!
vec3 wetSand = pow(max(drySand, vec3(0.001)), vec3(1.58, 1.50, 1.38)) * 0.46;
vec3 sandAlbedo = mix(drySand, wetSand, sandWetness);

// Subtle submerged sandbar underwater 16px/m pixel Voronoi caustics!
if (vShoreDistM < 0.15) {
  float subMask = smoothstep(0.15, -0.55, vShoreDistM);
  float cSub = floor(clamp(sandCaustic(sandTexelXZ * 0.72, sandStepT), 0.0, 1.0) * 3.0) / 3.0;
  sandAlbedo = mix(sandAlbedo, sandAlbedo * vec3(0.62, 0.86, 0.92) + vec3(0.16, 0.36, 0.42) * cSub, subMask * 0.82);
}

// Delicate receding micro-foam bubbles right along the swash meniscus edge + high-tide damp wrack line
float bubbleBand = exp(-pow((vShoreDistM - swashM) / 0.26, 2.0));
float bubbleDot = step(0.42, sandValueNoise(sandTexelXZ * 3.6 + vec2(sandStepT * 0.3, 0.0)));
float highTideLine = exp(-pow((vShoreDistM - swashMaxM) / 0.18, 2.0)) * 0.45 * step(0.48, sandValueNoise(sandTexelXZ * 2.8));
sandAlbedo = mix(sandAlbedo, vec3(0.88, 0.96, 1.0), clamp(bubbleBand * bubbleDot * 0.72 + highTideLine * 0.55, 0.0, 0.82));

diffuseColor.rgb *= sandAlbedo;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = mix(0.92, 0.18, sandWetness);
roughnessFactor = mix(roughnessFactor, 0.04, sandWaterFilm * 0.92);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
// Journey (GDC 2013): pronounced directional wind-blown aeolian ripples (flattened smoothly in wet swash zone!)
vec2 windDir = normalize(vec2(0.80, 0.60));
vec2 windPerp = vec2(-windDir.y, windDir.x);
float alongW = dot(vSandWorldPos.xz, windDir);
float crossW = dot(vSandWorldPos.xz, windPerp);
float rippleWarp = sandFbm(vSandWorldPos.xz * 0.35) * 2.8;
float ripplePhase = alongW * 6.8 + crossW * 0.7 + rippleWarp;
float rippleSlope = (cos(ripplePhase) + 0.38 * cos(ripplePhase * 2.0 - 0.65)) * 0.48;
float dryMask = 1.0 - sandWetness * 0.92;
vec2 aeolianGrad = windDir * (rippleSlope * dryMask);

// Fine 16px/m granular sand micro-bump on dry sand + subtle flowing film ripples inside wet swash
vec2 gCell = floor(vSandWorldPos.xz * uTexelDensity);
vec2 grainGrad = vec2(sandHash21(gCell + 3.1) - 0.5, sandHash21(gCell + 9.7) - 0.5) * 0.18 * dryMask;
float filmW = sin(dot(vSandWorldPos.xz, vSandShoreNormal) * 6.5 - uTime * 3.8 + rippleWarp) * 0.05 * sandWaterFilm;
vec2 filmGrad = vSandShoreNormal * filmW;

vec3 wPerturb = normalize(vec3(-(aeolianGrad.x + grainGrad.x + filmGrad.x), 1.0, -(aeolianGrad.y + grainGrad.y + filmGrad.y)));
vec3 vPerturb = normalize(mat3(viewMatrix) * wPerturb);
normal = normalize(mix(normal, vPerturb, 0.85));`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
  material.clearcoat = clamp(sandWaterFilm * 1.0 + smoothstep(0.32, 1.0, sandWetness) * 0.62, 0.0, 1.0);
  material.clearcoatRoughness = mix(0.24, 0.035, sandWaterFilm);
  material.clearcoatF0 = vec3(0.025); // physical water film IOR 1.33 specular sheen!
#endif`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
// Journey powdery dry-sand grazing diffuse warmth (eliminates flat-screen look!)
float sandNDotV = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
float grazingWarm = pow(1.0 - sandNDotV, 2.2) * (1.0 - sandWetness * 0.85);
reflectedLight.indirectDiffuse += vec3(0.14, 0.105, 0.055) * grazingWarm;

// Mirror-bright twilight sky reflection glint along wet foreshore swash meniscus!
vec3 wWetV = normalize(cameraPosition - vSandWorldPos);
vec3 wWetH = normalize(uSunDir + wWetV);
float wetSheen = pow(max(dot(vec3(0.0, 1.0, 0.0), wWetH), 0.0), 42.0) * sandWaterFilm * 0.72;
reflectedLight.directSpecular += mix(vec3(0.55, 0.78, 0.96), uSunColor, 0.65) * wetSheen;

// 16px/m pixel-snapped quartz crystal micro-glints (twinkling sunlit dry sand sparkles!)
vec2 sparkCell = floor(vSandWorldPos.xz * uTexelDensity);
float sSeed = sandHash21(sparkCell + vec2(17.1, 29.4));
if (sSeed > 0.80) {
  float a1 = sSeed * 6.2831;
  float a2 = fract(sSeed * 19.7) * 0.65;
  vec3 wGrainN = normalize(vec3(cos(a1) * sin(a2), cos(a2), sin(a1) * sin(a2)));
  float directLit = smoothstep(0.06, 0.40, dot(reflectedLight.directDiffuse, vec3(0.33, 0.50, 0.17)));
  float glint = pow(max(dot(wGrainN, wWetH), 0.0), 72.0);
  float spark = glint * (1.0 - sandWetness) * directLit * 1.85;
  reflectedLight.directSpecular += uSunColor * spark;
}`
      );
  };

  return mat;
}

/**
 * Drifting Volumetric Coastal Sea-Mist Curtain Shader:
 * - Layered scrolling fBM noise
 * - Soft vertical & edge attenuation (ZERO hard rectangle seams!)
 * - Henyey-Greenstein Mie forward-scattering glow toward sun
 * - Subtle 4x4 Bayer pixel dithering to harmonize with the 16px/m pixel ocean
 */
export function createCoastalVolumetricMistMaterial(sharedUniforms = null) {
  const su = ensureSharedUniforms(sharedUniforms);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: su.uTime,
      uSunDir: su.uSunDir,
      uMistBaseCol: { value: new THREE.Color('#6E93AC') },
      uMistGlowCol: { value: new THREE.Color('#C8D9E2') },
      uOpacity: { value: 0.34 },
      uPhaseOffset: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uMistBaseCol;
      uniform vec3 uMistGlowCol;
      uniform float uOpacity;
      uniform float uPhaseOffset;

      ${SHARED_COASTAL_GLSL}

      void main() {
        float t = uTime * 0.16 + uPhaseOffset;
        vec2 nUv = vec2(vUv.x * 5.2 + t * 0.38, vUv.y * 2.1 - t * 0.06);
        float n1 = coastFbm(nUv);
        float n2 = coastFbm(nUv * 1.9 + vec2(-t * 0.25, 4.3));
        float density = clamp((n1 * 0.65 + n2 * 0.45) - 0.18, 0.0, 1.0);

        float vFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float hFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float rawAlpha = density * vFade * hFade * uOpacity;

        // Henyey-Greenstein forward Mie scattering toward sun direction
        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        float cosTheta = dot(viewDir, normalize(uSunDir));
        float g = 0.58;
        float hg = (1.0 - g * g) / pow(max(0.15, 1.0 + g * g - 2.0 * g * cosTheta), 1.5);
        float glow = clamp(hg * 0.35, 0.0, 0.85);
        vec3 col = mix(uMistBaseCol, uMistGlowCol, glow);

        // Gentle 4x4 Bayer pixel-dithered edge alpha so mist marries cleanly with 16px/m ocean
        float bayer = coastBayer4(gl_FragCoord.xy);
        float dithered = step(bayer, rawAlpha * 1.65) * rawAlpha;
        float finalAlpha = mix(rawAlpha, dithered, 0.25);
        if (finalAlpha < 0.008) discard;

        gl_FragColor = vec4(col, clamp(finalAlpha, 0.0, 0.65));
      }
    `,
  });
}

/**
 * Seamless Radial-Feathered Volumetric Sea-Mist Puff Shader (ZERO rectangular quad edges!).
 * Soft Gaussian falloff guarantees alpha = 0 well before the plane border.
 */
export function createCoastalMistPuffMaterial(sharedUniforms = null) {
  const su = ensureSharedUniforms(sharedUniforms);
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: su.uTime,
      uSunDir: su.uSunDir,
      uMistBaseCol: { value: new THREE.Color('#BBDCEB') },
      uMistGlowCol: { value: new THREE.Color('#F2F7FA') },
      uOpacity: { value: 0.32 },
      uPhase: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uMistBaseCol;
      uniform vec3 uMistGlowCol;
      uniform float uOpacity;
      uniform float uPhase;

      ${SHARED_COASTAL_GLSL}

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r2 = dot(centered, centered);
        if (r2 >= 0.96) discard;
        // Soft Gaussian-squared radial falloff -> zero visible rectangle border!
        float radial = pow(max(0.0, 1.0 - r2 / 0.96), 2.2);

        float t = uTime * 0.25 + uPhase;
        float n = coastFbm(vUv * 3.8 + vec2(t * 0.35, -t * 0.22));
        float wisp = smoothstep(0.22, 0.85, n);
        float rawAlpha = radial * (0.45 + 0.55 * wisp) * uOpacity;

        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        float glow = pow(max(0.0, dot(viewDir, normalize(uSunDir))), 3.0) * 0.65;
        vec3 col = mix(uMistBaseCol, uMistGlowCol, glow);

        float bayer = coastBayer4(gl_FragCoord.xy);
        float dither = smoothstep(bayer - 0.18, bayer + 0.18, rawAlpha * 2.2) * rawAlpha;
        float alpha = mix(rawAlpha, dither, 0.22);
        if (alpha < 0.008) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.52));
      }
    `,
  });
}
