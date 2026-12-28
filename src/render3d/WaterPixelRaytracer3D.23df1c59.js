/**
 * WaterPixelRaytracer3D — V32 16px/m 纹素空间 3D 像素光追水池 + 物理光追多级飞瀑 + 水花飞溅 + 像素体积雾系统
 *
 * V32 全面重做 3D 物理瀑布（`PhysicalWaterfall3D`）：
 * 1. 告别单薄平面滚贴图：瀑布本体直接采用与水池同源的 `16px/m` 像素光追流体着色器（`_createWaterfallShaderMaterial`），
 *    包含【山顶源头物理灵泉水池】->【弧形溢流堰水舌】->【多级重力加速流体水幕（含湿润苔岩分流巨石激起的白沫分叉）】->【入潭斜坡翻滚白浪】；
 * 2. 实时耦合太阳/血月高光、8 路动态 3D 点光源光追折射、Beer-Lambert 水层厚度吸收与湿岩水下视差；
 * 3. 双层高频 3D 像素水花飞溅粒子（`MAX_SPLASH_PARTICLES = 240`）：半山腰分流巨石撞击飞沫 + 潭底落水喷泉飞沫，并持续向下方物理水池注入真实阻尼波动方程涟漪；
 * 4. 多层翻涌 3D 像素体积雾与丁达尔彩虹水雾光束（`mistNodes`）：瀑布落水区翻腾扩散的 16px/m 像素体积雾团与斜射水雾光柱！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { WORLD_TEXEL_DENSITY, pixelMat } from './PixelArtMaterial3D.18ff8549.js';
import {
  createCarvedStoneTexture,
  createMasonrySideTexture,
  createMetalPixelTexture,
  createPixelSmokePuffTexture,
  createVolumetricCloudMistTexture,
  createTyndallShaftTexture,
} from './HD2DTextures.d1173898.js';

const PX_PER_UNIT = 32;
const MAX_RIPPLES = 16;
const MAX_REFLECT_BOXES = 16;
const MAX_POINT_LIGHTS = 8;
const MAX_SPLASH_PARTICLES = 240;

function to3DX(px) { return px / PX_PER_UNIT; }
function to3DZ(py) { return py / PX_PER_UNIT; }

const WATER_STYLE_PRESETS = {
  urban_mirror: {
    shallow: '#1D8FA8',
    deep: '#0B3552',
    foam: '#E0F7FF',
    caustic: '#7DD3FC',
    skyTop: '#1E3A5F',
    skyHorizon: '#38BDF8',
    curbBase: '#CBD5E1',
    curbDark: '#64748B',
    curbHi: '#F8FAFC',
    opacity: 0.9,
  },
  park_pond: {
    shallow: '#16806D',
    deep: '#083834',
    foam: '#D1FAE5',
    caustic: '#6EE7B7',
    skyTop: '#164E63',
    skyHorizon: '#5EEAD4',
    curbBase: '#94A3B8',
    curbDark: '#475569',
    curbHi: '#E2E8F0',
    opacity: 0.91,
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

export class WaterPixelRaytracer3D {
  constructor({ blueprint, sceneId = 'ep01_dragon_king' } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'WaterPixelRaytracer3D';
    this.sceneId = sceneId;
    this.pools = [];
    this.materials = [];
    this.ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i++) {
      this.ripples.push({ x: -9999, z: -9999, age: 99, amp: 0 });
    }
    this.rippleCursor = 0;
    this.waterfallSources = [];
    this.waterfallEmitters = [];
    this.mistNodes = [];
    this.ownedMistTextures = [];
    this.waterfallTimer = 0;
    this.sprayTimer = 0;
    this.heroWakeTimer = 0;
    this.lotusNodes = [];

    this.sharedUniforms = {
      uTime: { value: 0 },
      uTexelDensity: { value: WORLD_TEXEL_DENSITY },
      uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
      uSunColor: { value: new THREE.Color('#FFF4D6') },
      uRipples: {
        value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(-9999, -9999, 99, 0)),
      },
      uReflectBoxMin: {
        value: Array.from({ length: MAX_REFLECT_BOXES }, () => new THREE.Vector4(0, -999, 0, 0)),
      },
      uReflectBoxMax: {
        value: Array.from({ length: MAX_REFLECT_BOXES }, () => new THREE.Vector4(0, -998, 0, 0)),
      },
      uReflectBoxCol: {
        value: Array.from({ length: MAX_REFLECT_BOXES }, () => new THREE.Vector4(0.3, 0.35, 0.45, 0.0)),
      },
      uReflectBoxCount: { value: 0 },
      uPointLightPos: {
        value: Array.from({ length: MAX_POINT_LIGHTS }, () => new THREE.Vector4(0, -999, 0, 1)),
      },
      uPointLightCol: {
        value: Array.from({ length: MAX_POINT_LIGHTS }, () => new THREE.Vector3(0, 0, 0)),
      },
      uHeroPos: { value: new THREE.Vector4(-9999, 0, -9999, 1.55) },
      uHeroCol: { value: new THREE.Color('#38BDF8') },
    };

    this._initReflectorBoxes(blueprint, sceneId);
    this._buildWaterPools(blueprint, sceneId);
    this._buildPhysicalWaterfalls(blueprint, sceneId);
    this._initSplashParticles();
  }

  _initReflectorBoxes(blueprint, sceneId) {
    if (!blueprint) return;
    const candidates = [];

    for (const b of blueprint.buildings || []) {
      const bw = b.w || 320;
      const bd = b.d || b.h || 192;
      const by = b.y ?? 96;
      const cx = to3DX(b.x + bw * 0.5);
      const cz = to3DZ(by + bd * 0.5);
      const hw = (bw / PX_PER_UNIT) * 0.5;
      const hd = (bd / PX_PER_UNIT) * 0.5;
      const hM = b.hM || (((b.zHeight || 144) / PX_PER_UNIT) * 1.15);
      const col = new THREE.Color(b.signBg || b.roof || b.wall || '#475569');
      const glow = b.signBg ? 0.7 : ((sceneId === 'ep03_rule_horror' || sceneId === 'ep03_horror_rule') ? 0.45 : 0.28);
      candidates.push({
        minX: cx - hw, minY: 0, minZ: cz - hd,
        maxX: cx + hw, maxY: hM, maxZ: cz + hd,
        r: col.r, g: col.g, b: col.b, glow,
        cx, cz, priority: hM + (b.signBg ? 4 : 0),
      });
    }

    for (const pl of blueprint.elevatedPlateaus3D || []) {
      const cx = to3DX(pl.x + pl.w * 0.5);
      const cz = to3DZ(pl.y + pl.h * 0.5);
      const hw = (pl.w / PX_PER_UNIT) * 0.5;
      const hd = (pl.h / PX_PER_UNIT) * 0.5;
      const hM = (pl.heightPx || 110) / PX_PER_UNIT + 2.4;
      const col = new THREE.Color(pl.cliffColor || '#334155');
      candidates.push({
        minX: cx - hw, minY: 0, minZ: cz - hd,
        maxX: cx + hw, maxY: hM, maxZ: cz + hd,
        r: col.r, g: col.g, b: col.b, glow: 0.22,
        cx, cz, priority: hM + 5,
      });
    }

    for (const inf of blueprint.infrastructure3D || []) {
      if (inf.kind === 'bridge' || inf.kind === 'archway') {
        const cx = to3DX(inf.x);
        const cz = to3DZ(inf.y);
        const hw = ((inf.w || 180) / PX_PER_UNIT) * 0.5;
        const hd = ((inf.d || 120) / PX_PER_UNIT) * 0.5;
        const hM = inf.kind === 'archway' ? 5.2 : 1.35;
        const col = new THREE.Color(inf.style === 'jade' ? '#E2E8F0' : '#0F766E');
        candidates.push({
          minX: cx - hw, minY: 0, minZ: cz - hd,
          maxX: cx + hw, maxY: hM, maxZ: cz + hd,
          r: col.r, g: col.g, b: col.b, glow: 0.35,
          cx, cz, priority: 6,
        });
      }
    }

    const pools = blueprint.waterPools3D || [];
    for (const c of candidates) {
      let minPoolD = 9999;
      for (const wp of pools) {
        const px = to3DX(wp.x + wp.w * 0.5);
        const pz = to3DZ(wp.y + wp.h * 0.5);
        const d = Math.hypot(c.cx - px, c.cz - pz);
        if (d < minPoolD) minPoolD = d;
      }
      c.score = c.priority - minPoolD * 0.28;
    }
    candidates.sort((a, b) => b.score - a.score);

    const count = Math.min(MAX_REFLECT_BOXES, candidates.length);
    this.sharedUniforms.uReflectBoxCount.value = count;
    for (let i = 0; i < count; i++) {
      const c = candidates[i];
      this.sharedUniforms.uReflectBoxMin.value[i].set(c.minX, c.minY, c.minZ, 1.0);
      this.sharedUniforms.uReflectBoxMax.value[i].set(c.maxX, c.maxY, c.maxZ, 1.0);
      this.sharedUniforms.uReflectBoxCol.value[i].set(c.r, c.g, c.b, c.glow);
    }
  }

  _createPoolShaderMaterial(preset, poolBoundsVec4, depthM) {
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
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        precision highp float;
        varying vec3 vWorldPos;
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
        uniform vec4 uPoolBounds;
        uniform float uPoolDepth;
        uniform float uOpacity;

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
          vec2 texelXZ = (floor(vWorldPos.xz * uTexelDensity) + 0.5) / uTexelDensity;
          vec3 P = vec3(texelXZ.x, vWorldPos.y, texelXZ.y);
          float steppedT = floor(uTime * 12.0) / 12.0;

          float dLeft = P.x - uPoolBounds.x;
          float dRight = uPoolBounds.z - P.x;
          float dTop = P.z - uPoolBounds.y;
          float dBot = uPoolBounds.w - P.z;
          float borderDist = max(0.0, min(min(dLeft, dRight), min(dTop, dBot)));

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

          vec2 tileGrid = abs(fract(bedTexel * 0.75) - 0.5);
          float bedMortar = step(0.45, max(tileGrid.x, tileGrid.y));
          float depthFactor = clamp(localDepth / 1.45, 0.0, 1.0);
          vec3 waterBase = mix(uShallowColor, uDeepColor, depthFactor);
          waterBase *= (1.0 - bedMortar * 0.14 * (1.0 - depthFactor * 0.5));

          float c1 = pixelCaustic(bedTexel * 0.85, steppedT);
          float c2 = pixelCaustic(bedTexel * 1.25 + vec2(3.7, -2.1), -steppedT * 0.8);
          float causticBand = floor(clamp((c1 * 0.62 + c2 * 0.48), 0.0, 1.0) * 4.0) / 4.0;
          vec3 refractedCol = waterBase + uCausticColor * (causticBand * 0.28 * (1.0 - depthFactor * 0.42));

          vec3 R = reflect(-V, N);
          R.y = max(R.y, 0.05);
          R = normalize(R);

          vec3 skyRefl = mix(uSkyHorizon, uSkyTop, clamp(pow(R.y, 0.62), 0.0, 1.0));
          float cloudNoise = hash21(floor((P.xz + R.xz * 8.0 + vec2(steppedT * 0.35, 0.0)) * 1.5));
          if (cloudNoise > 0.72 && R.y > 0.18) {
            skyRefl = mix(skyRefl, uFoamColor, 0.18);
          }

          vec3 tracedRefl = skyRefl;
          float closestT = 1e5;
          for (int b = 0; b < ${MAX_REFLECT_BOXES}; b++) {
            if (b >= uReflectBoxCount) break;
            vec3 hitN;
            float tHit = intersectAABB(P + vec3(0.0, 0.03, 0.0), R, uReflectBoxMin[b].xyz, uReflectBoxMax[b].xyz, hitN);
            if (tHit > 0.0 && tHit < closestT && tHit < 28.0) {
              closestT = tHit;
              vec3 hp = P + R * tHit;
              vec4 bCol = uReflectBoxCol[b];
              float shade = clamp(dot(hitN, uSunDir) * 0.45 + 0.65, 0.32, 1.1);
              vec3 facade = bCol.rgb * shade;
              if (abs(hitN.y) < 0.5 && hp.y > 0.8) {
                vec2 winCell = fract(vec2((hp.x + hp.z) * 0.9, hp.y * 0.85));
                if (winCell.x > 0.25 && winCell.x < 0.75 && winCell.y > 0.28 && winCell.y < 0.76) {
                  facade = mix(facade, mix(vec3(1.0, 0.9, 0.6), bCol.rgb * 1.8, 0.5), 0.45 + bCol.w * 0.45);
                }
              }
              float distFade = clamp(1.0 - tHit / 28.0, 0.0, 1.0);
              tracedRefl = mix(skyRefl, facade, distFade * 0.88);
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

          float fresnel = clamp(0.18 + 0.76 * pow(1.0 - max(dot(N, V), 0.0), 3.2), 0.15, 0.92);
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
                specTotal += uPointLightCol[li] * (pBand * 1.25 + att * att * 0.18);
              }
            }
          }

          float shoreWave = 0.26 + 0.09 * sin(steppedT * 3.2 + (P.x + P.z) * 2.8);
          float foamMask = 0.0;
          if (borderDist < shoreWave) {
            foamMask = borderDist < shoreWave * 0.52 ? 0.92 : 0.48;
          }
          foamMask = clamp(foamMask + floor(rippleFoam * 3.0) / 3.0, 0.0, 1.0);

          vec3 finalCol = mix(refractedCol, tracedRefl, fresnelStepped);
          finalCol += specTotal;
          finalCol = mix(finalCol, uFoamColor, foamMask * 0.82);
          finalCol = floor(finalCol * 32.0 + 0.5) / 32.0;

          gl_FragColor = vec4(finalCol, clamp(uOpacity + foamMask * 0.08, 0.0, 0.98));
        }
      `,
    });
    return mat;
  }

  /**
   * True 16px/m Physical Ray-Traced Cascading Waterfall Shader!
   * Shares the live scene sun, sky & 8 dynamic 3D PointLights while simulating gravity-accelerated
   * cellular water ribbons, wet cliff-face Beer-Lambert refraction, boulder-split whitewater aeration,
   * and churning crest/impact foam!
   */
  _createWaterfallShaderMaterial(preset, widthM, heightM, splitterNormX = 0.46) {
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

  _buildWaterPools(blueprint, sceneId) {
    const rawPools = blueprint?.waterPools3D || [];
    if (!rawPools.length) return;

    const bridges = (blueprint?.infrastructure3D || []).filter((inf) => inf.kind === 'arched_bridge' || inf.kind === 'bridge');

    for (const wp of rawPools) {
      const styleKey = wp.style || (
        (sceneId === 'ep02_cultivation_sys' || sceneId === 'ep02_xianxia_sect') ? 'jade_spring' :
        (sceneId === 'ep03_rule_horror' || sceneId === 'ep03_horror_rule') ? 'blood_moat' : 'urban_mirror'
      );
      const preset = WATER_STYLE_PRESETS[styleKey] || WATER_STYLE_PRESETS.urban_mirror;
      const depthM = wp.depthM || 0.95;

      const x0 = to3DX(wp.x);
      const z0 = to3DZ(wp.y);
      const wM = wp.w / PX_PER_UNIT;
      const dM = wp.h / PX_PER_UNIT;
      const cx = x0 + wM * 0.5;
      const cz = z0 + dM * 0.5;
      const surfaceY = (wp.elevationPx || 0) / PX_PER_UNIT + 0.045;

      const poolGroup = new THREE.Group();
      poolGroup.name = `WaterPool_${wp.id || 'pool'}`;

      const floorTex = createCarvedStoneTexture(preset.curbDark, '#0F172A', preset.curbBase, Math.max(1, Math.round(wM * 0.5)), Math.max(1, Math.round(dM * 0.5)));
      const basinMat = pixelMat({ map: floorTex });
      const basinFloor = new THREE.Mesh(new THREE.PlaneGeometry(wM, dM), basinMat);
      basinFloor.rotation.x = -Math.PI / 2;
      basinFloor.position.set(cx, surfaceY - depthM * 0.55, cz);
      basinFloor.receiveShadow = true;
      poolGroup.add(basinFloor);

      const boundsVec = new THREE.Vector4(x0, z0, x0 + wM, z0 + dM);
      const waterMat = this._createPoolShaderMaterial(preset, boundsVec, depthM);
      this.materials.push(waterMat);

      const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(wM, dM, 1, 1), waterMat);
      waterMesh.rotation.x = -Math.PI / 2;
      waterMesh.position.set(cx, surfaceY, cz);
      waterMesh.userData.skipNormalPass = true;
      waterMesh.renderOrder = 4;
      poolGroup.add(waterMesh);

      if (wp.hasCurb !== false) {
        const curbTex = createCarvedStoneTexture(preset.curbBase, preset.curbDark, preset.curbHi, 2, 1);
        const curbMat = pixelMat({ map: curbTex });
        const curbThick = 0.28;
        const curbH = 0.24;

        const addCurbSegment = (sx, sz, sw, sd) => {
          if (sw <= 0.15 || sd <= 0.15) return;
          for (const br of bridges) {
            const bx = to3DX(br.x);
            const bz = to3DZ(br.y);
            const bw = ((br.w || 186) / PX_PER_UNIT) * 0.55;
            const bd = ((br.d || 134) / PX_PER_UNIT) * 0.55;
            if (Math.abs(sx - bx) < bw + sw * 0.35 && Math.abs(sz - bz) < bd + sd * 0.35) {
              return;
            }
          }
          // Leave clean opening where a waterfall plunges directly into the pool!
          if (wp.waterfallImpact) {
            const wx = to3DX(wp.waterfallImpact.x);
            const wz = to3DZ(wp.waterfallImpact.y);
            if (Math.abs(sx - wx) < 2.6 && Math.abs(sz - wz) < 1.8) return;
          }
          const m = new THREE.Mesh(new THREE.BoxGeometry(sw, curbH, sd), curbMat);
          m.position.set(sx, surfaceY + curbH * 0.35, sz);
          m.castShadow = true;
          m.receiveShadow = true;
          poolGroup.add(m);
        };

        const segsX = Math.max(1, Math.round(wM / 5.5));
        for (let i = 0; i < segsX; i++) {
          const sw = wM / segsX;
          const sx = x0 + sw * (i + 0.5);
          addCurbSegment(sx, z0 - curbThick * 0.4, sw, curbThick);
          addCurbSegment(sx, z0 + dM + curbThick * 0.4, sw, curbThick);
        }
        const segsZ = Math.max(1, Math.round(dM / 5.5));
        for (let i = 0; i < segsZ; i++) {
          const sd = dM / segsZ;
          const sz = z0 + sd * (i + 0.5);
          addCurbSegment(x0 - curbThick * 0.4, sz, curbThick, sd);
          addCurbSegment(x0 + wM + curbThick * 0.4, sz, curbThick, sd);
        }
      }

      if (styleKey === 'jade_spring' || styleKey === 'park_pond' || styleKey === 'spirit_canal') {
        const padMat = pixelMat({ color: '#15803D' });
        const flowerMat = pixelMat({
          color: styleKey === 'jade_spring' ? '#F472B6' : '#FBBF24',
          emissive: new THREE.Color(styleKey === 'jade_spring' ? '#DB2777' : '#D97706'),
          emissiveIntensity: 0.32,
        });
        const padCount = Math.min(7, Math.max(2, Math.floor((wM * dM) / 28)));
        for (let p = 0; p < padCount; p++) {
          const u = ((p * 0.37 + 0.19) % 0.76) + 0.12;
          const v = ((p * 0.53 + 0.23) % 0.72) + 0.14;
          const lx = x0 + wM * u;
          const lz = z0 + dM * v;
          const lotus = new THREE.Group();
          lotus.position.set(lx, surfaceY + 0.02, lz);
          lotus.add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 8), padMat));
          if (p % 2 === 0) {
            const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), flowerMat);
            bloom.position.y = 0.11;
            lotus.add(bloom);
          }
          poolGroup.add(lotus);
          this.lotusNodes.push({ node: lotus, baseY: surfaceY + 0.02, phase: p * 1.7 });
        }
      } else if (styleKey === 'blood_moat') {
        const buoyMat = pixelMat({ map: createMetalPixelTexture('#334155', '#94A3B8', '#0F172A', true) });
        const beaconMat = pixelMat({ color: '#F43F5E', emissive: new THREE.Color('#E11D48'), emissiveIntensity: 0.9 });
        const buoy = new THREE.Group();
        buoy.position.set(cx - wM * 0.22, surfaceY + 0.05, cz);
        buoy.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.32, 8), buoyMat));
        const topLight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), beaconMat);
        topLight.position.y = 0.25;
        buoy.add(topLight);
        poolGroup.add(buoy);
        this.lotusNodes.push({ node: buoy, baseY: surfaceY + 0.05, phase: 0.8 });
      }

      if (wp.waterfallImpact) {
        this.waterfallSources.push({
          worldX: wp.waterfallImpact.x,
          worldY: wp.waterfallImpact.y,
          surfaceY,
          foamHex: preset.foam,
        });
      }

      this.group.add(poolGroup);
      this.pools.push({
        ...wp,
        x0, z0, wM, dM, surfaceY,
        foamHex: preset.foam,
      });
    }
  }

  /**
   * Builds all 3D Physical Ray-Traced Waterfalls (from elevated mountain peaks AND standalone park rockeries),
   * complete with upper physical feeder pools, boulder-split physical fluid curtains, high-density splash droplet
   * emitters, and billowing 3D pixel volumetric mist + Tyndall sunbeams!
   */
  _buildPhysicalWaterfalls(blueprint, sceneId) {
    if (!blueprint) return;
    const specs = [];

    for (const pl of blueprint.elevatedPlateaus3D || []) {
      if (!pl.waterfall) continue;
      const wf = pl.waterfall;
      const xPx = pl.x + (wf.offsetPx || pl.w * 0.5);
      const yPx = wf.side === 'north' ? pl.y : (pl.y + pl.h);
      specs.push({
        id: `${pl.id}_wf`,
        xPx,
        yPx,
        widthPx: wf.widthPx || 112,
        heightPx: pl.heightPx || 96,
        side: wf.side || 'south',
        style: sceneId === 'ep02_cultivation_sys' ? 'waterfall_plunge' : 'park_pond',
        buildRockery: false,
      });
    }

    for (const swf of blueprint.waterfalls3D || []) {
      specs.push({
        id: swf.id || 'standalone_wf',
        xPx: swf.x,
        yPx: swf.y,
        widthPx: swf.widthPx || 112,
        heightPx: swf.heightPx || 76,
        side: 'south',
        style: swf.style || 'park_pond',
        buildRockery: Boolean(swf.buildRockery),
      });
    }

    if (!specs.length) return;

    const puffTex = createPixelSmokePuffTexture();
    const shaftTex = createTyndallShaftTexture();
    const rockMat = pixelMat({ map: createMasonrySideTexture('#334155', 2, 2) });
    const mossMat = pixelMat({ color: '#1F6F54' });

    specs.forEach((sp, idx) => {
      const preset = WATER_STYLE_PRESETS[sp.style] || WATER_STYLE_PRESETS.waterfall_plunge;
      const widthM = sp.widthPx / PX_PER_UNIT;
      const hM = sp.heightPx / PX_PER_UNIT;
      const cx = to3DX(sp.xPx);
      const zEdge = to3DZ(sp.yPx);
      const dirZ = sp.side === 'north' ? -1 : 1;

      const wfGroup = new THREE.Group();
      wfGroup.name = `PhysicalWaterfall_${sp.id}`;

      // Optional 3D Sculpted Rockery Cliff for standalone park waterfalls!
      if (sp.buildRockery) {
        const mainCliff = new THREE.Mesh(new THREE.BoxGeometry(widthM + 2.4, hM, 2.5), rockMat);
        mainCliff.position.set(cx, hM * 0.5, zEdge - dirZ * 1.25);
        mainCliff.castShadow = true;
        mainCliff.receiveShadow = true;
        wfGroup.add(mainCliff);
        for (const sideSign of [-1, 1]) {
          const flank = new THREE.Mesh(new THREE.BoxGeometry(1.4, hM * 0.78, 1.9), rockMat);
          flank.position.set(cx + sideSign * (widthM * 0.5 + 0.85), hM * 0.39, zEdge - dirZ * 0.55);
          flank.castShadow = true;
          const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.75), mossMat);
          cap.position.set(cx + sideSign * (widthM * 0.5 + 0.85), hM * 0.78 + 0.08, zEdge - dirZ * 0.55);
          wfGroup.add(flank, cap);
        }
      }

      // 1. Upper Summit Physical Ray-Traced Feeder Pool (`山顶源头灵泉池`)!
      const feederD = 1.95;
      const feederZ = zEdge - dirZ * (feederD * 0.5 + 0.05);
      const feederBounds = new THREE.Vector4(cx - widthM * 0.52, feederZ - feederD * 0.5, cx + widthM * 0.52, feederZ + feederD * 0.5);
      const feederPoolMat = this._createPoolShaderMaterial(preset, feederBounds, 0.65);
      this.materials.push(feederPoolMat);
      const feederMesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM * 1.04, feederD), feederPoolMat);
      feederMesh.rotation.x = -Math.PI * 0.5;
      feederMesh.position.set(cx, hM + 0.045, feederZ);
      feederMesh.userData.skipNormalPass = true;
      feederMesh.renderOrder = 5;
      wfGroup.add(feederMesh);

      // Stone coping stones flanking the waterfall spillway lip
      for (const sSign of [-1, 1]) {
        const lipRock = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.68), rockMat);
        lipRock.position.set(cx + sSign * (widthM * 0.5 + 0.24), hM + 0.20, zEdge);
        lipRock.castShadow = true;
        wfGroup.add(lipRock);
      }

      // 2. Physical Ray-Traced Multi-Stage Waterfall Curtain (Crest Curve + Main Sheer Curtain + Plunge Apron)!
      const splitterNorm = 0.46 + (idx % 2) * 0.1;
      const fallMat = this._createWaterfallShaderMaterial(preset, widthM, hM, splitterNorm);

      // Curved upper crest lip pitching smoothly over the cliff edge
      const crestMesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, 0.56, 8, 4), fallMat);
      crestMesh.rotation.x = dirZ > 0 ? -Math.PI * 0.26 : Math.PI * 0.26;
      crestMesh.position.set(cx, hM - 0.11, zEdge + dirZ * 0.12);
      crestMesh.userData.skipNormalPass = true;
      crestMesh.renderOrder = 6;
      wfGroup.add(crestMesh);

      // Main sheer gravity-accelerated physical fluid curtain (subdivided so vertex pixel-billow animates smoothly!)
      const curtainMesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, hM, 12, 16), fallMat);
      if (dirZ < 0) curtainMesh.rotation.y = Math.PI;
      curtainMesh.rotation.x = dirZ > 0 ? -0.08 : 0.08;
      curtainMesh.position.set(cx, hM * 0.50, zEdge + dirZ * (0.24 + hM * 0.04));
      curtainMesh.userData.skipNormalPass = true;
      curtainMesh.renderOrder = 6;
      wfGroup.add(curtainMesh);

      // Lower angled whitewater plunge apron flaring into the plunge pool!
      const apronMesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM * 1.18, 0.92, 10, 4), fallMat);
      apronMesh.rotation.x = dirZ > 0 ? -Math.PI * 0.34 : Math.PI * 0.34;
      apronMesh.position.set(cx, 0.28, zEdge + dirZ * (0.58 + hM * 0.04));
      apronMesh.userData.skipNormalPass = true;
      apronMesh.renderOrder = 6;
      wfGroup.add(apronMesh);

      // 3. Wet Mossy 3D Splitter Boulder jutting out mid-waterfall + Splash Rocks at Base!
      const splitX = cx + (splitterNorm - 0.5) * widthM;
      const splitY = hM * 0.56;
      const splitZ = zEdge + dirZ * 0.22;
      const splitterRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rockMat);
      splitterRock.scale.set(1.15, 0.82, 0.95);
      splitterRock.position.set(splitX, splitY, splitZ);
      splitterRock.castShadow = true;
      const splitterMoss = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.42), mossMat);
      splitterMoss.position.set(splitX, splitY + 0.30, splitZ);
      wfGroup.add(splitterRock, splitterMoss);

      for (const bSign of [-1, 1]) {
        const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), rockMat);
        baseRock.position.set(cx + bSign * (widthM * 0.52), 0.22, zEdge + dirZ * 0.46);
        wfGroup.add(baseRock);
      }

      // 4. Layered Billowing 3D Pixel Volumetric Waterfall Mist & Sun-Lit Tyndall Veil!
      const mistCol = preset.foam || '#E0F7FF';
      const mistCloudTex = createVolumetricCloudMistTexture();
      this.ownedMistTextures.push(mistCloudTex);
      const mistCarpetMat = new THREE.MeshBasicMaterial({
        map: mistCloudTex,
        color: mistCol,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const mistCarpet = new THREE.Mesh(new THREE.PlaneGeometry(widthM * 2.8, 3.8), mistCarpetMat);
      mistCarpet.rotation.x = -Math.PI * 0.5;
      mistCarpet.position.set(cx, 0.26, zEdge + dirZ * 1.45);
      mistCarpet.userData.skipNormalPass = true;
      mistCarpet.renderOrder = 7;
      wfGroup.add(mistCarpet);
      this.mistNodes.push({ kind: 'carpet', tex: mistCloudTex, mesh: mistCarpet, baseOp: 0.52, phase: idx * 1.3 });

      // 6 Billowing 3D Volumetric Pixel Mist Billboards rolling upward & outward from impact boil!
      const puffGeo = new THREE.PlaneGeometry(1.55, 1.35);
      for (let m = 0; m < 6; m++) {
        const puffMat = new THREE.MeshBasicMaterial({
          map: puffTex,
          color: mistCol,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        this.materials.push(puffMat);
        const puff = new THREE.Mesh(puffGeo, puffMat);
        puff.rotation.x = -0.46;
        puff.userData.skipNormalPass = true;
        puff.renderOrder = 8;
        const baseX = cx + ((m / 5) - 0.5) * (widthM * 1.35);
        const baseZ = zEdge + dirZ * (0.55 + (m % 2) * 0.42);
        puff.position.set(baseX, 0.45, baseZ);
        wfGroup.add(puff);
        this.mistNodes.push({
          kind: 'puff',
          mesh: puff,
          mat: puffMat,
          baseX,
          baseY: 0.28,
          baseZ,
          dirZ,
          phase: idx * 1.7 + m * 0.88,
        });
      }

      // Angled Volumetric Tyndall Mist Light-Shaft rising from the waterfall spray!
      const shaftMat = new THREE.MeshBasicMaterial({
        map: shaftTex,
        color: preset.caustic || '#A5F3FC',
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.materials.push(shaftMat);
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(widthM * 1.45, hM * 1.85), shaftMat);
      shaft.position.set(cx + 0.25, hM * 0.72, zEdge + dirZ * 0.78);
      shaft.rotation.z = -0.32;
      shaft.rotation.x = -0.22;
      shaft.userData.skipNormalPass = true;
      shaft.renderOrder = 7;
      wfGroup.add(shaft);
      this.mistNodes.push({ kind: 'shaft', mesh: shaft, baseX: cx + 0.25, phase: idx * 2.1 });

      // Register continuous 3D pixel water-droplet splash emitters (mid-boulder + plunge impact)!
      this.waterfallEmitters.push({
        cx,
        widthM,
        zImpact: zEdge + dirZ * (0.62 + hM * 0.04),
        worldImpactX: sp.xPx,
        worldImpactY: sp.yPx + dirZ * 26,
        splitX,
        splitY,
        splitZ: splitZ + dirZ * 0.16,
        dirZ,
        foamHex: preset.foam,
        causticHex: preset.caustic,
      });

      this.group.add(wfGroup);
    });
  }

  _initSplashParticles() {
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    this.splashInst = new THREE.InstancedMesh(geo, mat, MAX_SPLASH_PARTICLES);
    this.splashInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.splashInst.userData.skipNormalPass = true;
    this.splashInst.frustumCulled = false;

    const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
    const white = new THREE.Color('#E0F7FF');
    for (let i = 0; i < MAX_SPLASH_PARTICLES; i++) {
      this.splashInst.setMatrixAt(i, zeroM);
      this.splashInst.setColorAt(i, white);
    }
    this.splashInst.instanceMatrix.needsUpdate = true;
    if (this.splashInst.instanceColor) this.splashInst.instanceColor.needsUpdate = true;
    this.group.add(this.splashInst);

    this.splashes = [];
    this._dummy = new THREE.Object3D();
    this._tmpColor = new THREE.Color();
  }

  _spawnDroplet3D(x, y, z, vx, vy, vz, floorY, colorHex, scale = 1.0) {
    if (this.splashes.length >= MAX_SPLASH_PARTICLES) this.splashes.shift();
    this.splashes.push({
      x,
      y,
      z,
      vx,
      vy,
      vz,
      floorY,
      life: (0.42 + Math.random() * 0.30) * scale,
      maxLife: 0.72 * scale,
      color: colorHex,
    });
  }

  findPoolAt(worldX, worldY, marginPx = 12) {
    for (const p of this.pools) {
      if (
        worldX >= p.x - marginPx &&
        worldX <= p.x + p.w + marginPx &&
        worldY >= p.y - marginPx &&
        worldY <= p.y + p.h + marginPx
      ) {
        return p;
      }
    }
    return null;
  }

  triggerRipple(worldX, worldY, strength = 1.0, { spawnSplash = true, dropletCount = 6 } = {}) {
    const pool = this.findPoolAt(worldX, worldY, 64);
    if (!pool) return false;

    const x3D = THREE.MathUtils.clamp(to3DX(worldX), pool.x0 + 0.15, pool.x0 + pool.wM - 0.15);
    const z3D = THREE.MathUtils.clamp(to3DZ(worldY), pool.z0 + 0.15, pool.z0 + pool.dM - 0.15);

    const slot = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % MAX_RIPPLES;
    slot.x = x3D;
    slot.z = z3D;
    slot.age = 0.01;
    slot.amp = Math.min(2.2, Math.max(0.2, strength));

    if (spawnSplash && dropletCount > 0) {
      const colHex = pool.foamHex || '#E0F7FF';
      for (let i = 0; i < dropletCount; i++) {
        const ang = (Math.PI * 2 * i) / dropletCount + Math.random() * 0.5;
        const spd = (0.9 + Math.random() * 1.9) * Math.sqrt(strength);
        this._spawnDroplet3D(
          x3D + (Math.random() - 0.5) * 0.25,
          pool.surfaceY + 0.08,
          z3D + (Math.random() - 0.5) * 0.25,
          Math.cos(ang) * spd,
          (2.1 + Math.random() * 2.4) * Math.min(1.8, 0.7 + strength * 0.5),
          Math.sin(ang) * spd,
          pool.surfaceY,
          colHex,
          1.0
        );
      }
    }
    return true;
  }

  triggerExplosionWave(worldX, worldY, radiusPx = 180, strength = 1.65) {
    for (const pool of this.pools) {
      const clampedX = Math.max(pool.x, Math.min(pool.x + pool.w, worldX));
      const clampedY = Math.max(pool.y, Math.min(pool.y + pool.h, worldY));
      const d = Math.hypot(worldX - clampedX, worldY - clampedY);
      if (d <= radiusPx + 42) {
        const falloff = Math.max(0.35, 1 - d / (radiusPx + 60));
        this.triggerRipple(clampedX, clampedY, strength * falloff, {
          spawnSplash: true,
          dropletCount: Math.round(10 * falloff) + 4,
        });
      }
    }
  }

  update(dt, {
    time = 0,
    sunDir = null,
    sunColor = null,
    pointLights = [],
    hero = null,
  } = {}) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.sharedUniforms.uTime.value = time;
    if (sunDir) this.sharedUniforms.uSunDir.value.copy(sunDir).normalize();
    if (sunColor) this.sharedUniforms.uSunColor.value.copy(sunColor);

    for (let i = 0; i < MAX_POINT_LIGHTS; i++) {
      const pl = pointLights[i];
      if (pl && pl.visible && pl.intensity > 0.02) {
        this.sharedUniforms.uPointLightPos.value[i].set(
          pl.position.x,
          pl.position.y,
          pl.position.z,
          Math.max(2.5, pl.distance || 8.0)
        );
        this.sharedUniforms.uPointLightCol.value[i].set(
          pl.color.r * Math.min(2.2, pl.intensity * 0.45),
          pl.color.g * Math.min(2.2, pl.intensity * 0.45),
          pl.color.b * Math.min(2.2, pl.intensity * 0.45)
        );
      } else {
        this.sharedUniforms.uPointLightPos.value[i].set(0, -999, 0, 1);
        this.sharedUniforms.uPointLightCol.value[i].set(0, 0, 0);
      }
    }

    if (hero) {
      const hx3 = to3DX(hero.x);
      const hz3 = to3DZ(hero.y);
      const hy3 = ((hero.zLiftPx || 0) + (hero.elevationPx || 0)) / PX_PER_UNIT;
      this.sharedUniforms.uHeroPos.value.set(hx3, hy3, hz3, hero.activeMount ? 2.1 : 1.65);

      this.heroWakeTimer -= safeDt;
      if (this.heroWakeTimer <= 0) {
        const speed = Math.hypot(hero.vx || 0, hero.vy || 0);
        if (speed > 28 && this.findPoolAt(hero.x, hero.y, 18)) {
          this.triggerRipple(hero.x, hero.y, hero.activeMount ? 0.85 : 0.55, {
            spawnSplash: true,
            dropletCount: hero.activeMount ? 5 : 3,
          });
          this.heroWakeTimer = hero.activeMount ? 0.11 : 0.2;
        }
      }
    }

    // 1. Continuous Waterfall Plunge Ripples into Physical Water Pools
    if (this.waterfallSources.length > 0 || this.waterfallEmitters.length > 0) {
      this.waterfallTimer -= safeDt;
      if (this.waterfallTimer <= 0) {
        this.waterfallTimer = 0.22;
        for (const wf of this.waterfallSources) {
          this.triggerRipple(
            wf.worldX + (Math.random() - 0.5) * 44,
            wf.worldY + (Math.random() - 0.5) * 24,
            1.12,
            { spawnSplash: true, dropletCount: 5 }
          );
        }
      }

      // 2. High-Frequency Two-Tier 3D Pixel Waterfall Splash Droplet Spray!
      this.sprayTimer -= safeDt;
      if (this.sprayTimer <= 0) {
        this.sprayTimer = 0.055;
        for (const em of this.waterfallEmitters) {
          // Only emit high-rate droplets if hero/camera is within ~55m to keep 60FPS!
          if (hero && Math.abs(to3DX(hero.x) - em.cx) > 58) continue;

          // Tier A: Base plunge fountain spray leaping out across the pool
          for (let k = 0; k < 3; k++) {
            const sx = em.cx + (Math.random() - 0.5) * em.widthM * 1.15;
            const sz = em.zImpact + (Math.random() - 0.3) * 0.45;
            const col = k === 0 ? '#FFFFFF' : (k === 1 ? em.foamHex : em.causticHex);
            this._spawnDroplet3D(
              sx,
              0.14 + Math.random() * 0.18,
              sz,
              (Math.random() - 0.5) * 2.4,
              2.6 + Math.random() * 2.9,
              em.dirZ * (0.8 + Math.random() * 2.2),
              0.05,
              col,
              1.05
            );
          }

          // Tier B: Mid-cliff wet boulder splitter spray arcing outward!
          this._spawnDroplet3D(
            em.splitX + (Math.random() - 0.5) * 0.4,
            em.splitY + 0.1,
            em.splitZ,
            (Math.random() > 0.5 ? 1 : -1) * (1.1 + Math.random() * 1.5),
            1.2 + Math.random() * 1.6,
            em.dirZ * (0.9 + Math.random() * 1.4),
            0.05,
            '#FFFFFF',
            0.95
          );
        }
      }
    }

    // 3. Animate Billowing 3D Pixel Volumetric Waterfall Mist & Tyndall Light Shafts!
    const steppedT = Math.floor(time * 12) / 12;
    for (const mn of this.mistNodes) {
      if (mn.kind === 'carpet') {
        mn.tex.offset.y = -(time * 0.18) % 1;
        mn.tex.offset.x = Math.sin(time * 0.35 + mn.phase) * 0.08;
      } else if (mn.kind === 'puff') {
        const cyc = (steppedT * 0.52 + mn.phase) % 1;
        mn.mesh.position.set(
          mn.baseX + Math.sin(steppedT * 2.1 + mn.phase) * 0.38,
          mn.baseY + cyc * 1.65,
          mn.baseZ + mn.dirZ * cyc * 1.45
        );
        const sc = 0.72 + cyc * 1.15;
        mn.mesh.scale.set(sc, sc * 0.88, 1);
        mn.mat.opacity = Math.sin(cyc * Math.PI) * 0.56;
      } else if (mn.kind === 'shaft') {
        mn.mesh.position.x = mn.baseX + Math.sin(time * 0.65 + mn.phase) * 0.28;
      }
    }

    // 4. Advance 16 physical wave ripples
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const r = this.ripples[i];
      if (r.amp > 0.005) {
        r.age += safeDt;
        if (r.age > 3.6) r.amp = 0;
      }
      this.sharedUniforms.uRipples.value[i].set(r.x, r.z, r.age, r.amp);
    }

    const lotusT = Math.floor(time * 10) / 10;
    for (const item of this.lotusNodes) {
      item.node.position.y = item.baseY + Math.sin(lotusT * 2.4 + item.phase) * 0.025;
    }

    // 5. Update 3D pixel water splash droplets
    let activeCount = 0;
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.life -= safeDt;
      if (sp.life <= 0) {
        this.splashes.splice(i, 1);
        continue;
      }
      sp.vy -= 10.5 * safeDt;
      sp.x += sp.vx * safeDt;
      sp.y += sp.vy * safeDt;
      sp.z += sp.vz * safeDt;
      if (sp.y < sp.floorY) {
        this.splashes.splice(i, 1);
        continue;
      }

      const s = Math.max(0.35, sp.life / sp.maxLife);
      this._dummy.position.set(
        Math.round(sp.x * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY,
        Math.round(sp.y * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY,
        Math.round(sp.z * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY
      );
      this._dummy.scale.setScalar(s);
      this._dummy.updateMatrix();
      this.splashInst.setMatrixAt(activeCount, this._dummy.matrix);
      this._tmpColor.set(sp.color);
      this.splashInst.setColorAt(activeCount, this._tmpColor);
      activeCount++;
    }

    this._dummy.scale.setScalar(0);
    this._dummy.updateMatrix();
    for (let i = activeCount; i < MAX_SPLASH_PARTICLES; i++) {
      this.splashInst.setMatrixAt(i, this._dummy.matrix);
    }
    this.splashInst.instanceMatrix.needsUpdate = true;
    if (this.splashInst.instanceColor) this.splashInst.instanceColor.needsUpdate = true;
  }

  dispose() {
    for (const tex of this.ownedMistTextures) {
      tex?.dispose?.();
    }
    this.ownedMistTextures = [];
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !m.userData?.sharedPixelMat) m.dispose();
        }
      }
    });
  }
}
