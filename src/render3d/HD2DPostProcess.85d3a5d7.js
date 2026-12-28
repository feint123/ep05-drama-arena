/**
 * HD2DPostProcess — V28 清透《末路穷途》/ HD-2D 级 HDR 后处理合成管线（零屏幕空间棋盘格/条纹伪影！）
 *
 * 核心原则：
 * 1. 所有像素化光影、阴影纹素对齐、体积云雾与丁达尔光束均已在 3D 物体纹素空间（PixelArtMaterial3D）与真 3D 世界空间完成，
 *    后处理绝不再叠加屏幕空间 Bayer 棋盘格、屏幕空间假光圈或屏幕空间正弦条纹！
 * 2. 采用 HalfFloatType 线性 HDR 缓冲 + pixelScale = 1.75 细腻锐利像素采样（既保留清晰像素颗粒，又绝不糊成 3.2x 大马赛克），
 *    并在最终输出严格执行 Linear -> sRGB 伽马编码，彻底解决 Three.js r160 RenderTarget 暗部死黑与对比度诡异问题！
 * 3. 仅对实心 3D 建筑/车辆/道具保留克制干净的 1px 轮廓与棱线微描边（地面、草丛、粒子、角色完全零方框），
 *    叠加柔和 HDR 泛光（火焰、剑气、车灯、霓虹自然发光）与微缩移轴氛围渐晕。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';

const VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform sampler2D tDiffuse;
uniform sampler2D tDepth;
uniform sampler2D tNormal;
uniform vec2 uLowRes;
uniform vec2 uPanOffset;
uniform float uNear;
uniform float uFar;
uniform float uBloomStrength;
uniform float uVignette;
uniform float uSaturation;
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform vec3 uInkColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uFogStart;
uniform float uIsIndoor;
uniform float uPixelOutline;

varying vec2 vUv;

float linearizeDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
}

vec3 unpackNormal(vec2 uv) {
  vec4 raw = texture2D(tNormal, uv);
  if (raw.a < 0.5) return vec3(0.0, 0.0, 1.0);
  return normalize(raw.rgb * 2.0 - 1.0);
}

// Accurate Linear -> sRGB transfer (fixes Three.js r160 RenderTarget linear-space darkness crush!)
vec3 linearToSRGB(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

// Soft filmic shoulder so blazing HDR fire/slashes/headlights roll off smoothly without harsh white clipping
vec3 softShoulder(vec3 x) {
  return (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
}

void main() {
  // Crisp pixel-aligned texel coordinate + sub-texel camera pan offset
  vec2 pxCoord = floor(vUv * uLowRes);
  vec2 pUv = (pxCoord + 0.5) / uLowRes + uPanOffset;
  vec2 texel = 1.0 / uLowRes;

  vec3 linCol = texture2D(tDiffuse, pUv).rgb;
  float rawDepth = texture2D(tDepth, pUv).r;
  float linDepth = linearizeDepth(rawDepth);
  float isSky = step(uFar * 0.88, linDepth);

  // 1. Clean, Restrained 1px Solid-3D Object Edge Accent
  //    (ONLY where tNormal.a > 0.5 — ground, grass, foliage, particles & 2D sprites have alpha=0 -> ZERO boxes!)
  vec4 normSample = texture2D(tNormal, pUv);
  if (normSample.a > 0.5 && isSky < 0.5) {
    float dL = linearizeDepth(texture2D(tDepth, pUv - vec2(texel.x, 0.0)).r);
    float dR = linearizeDepth(texture2D(tDepth, pUv + vec2(texel.x, 0.0)).r);
    float dU = linearizeDepth(texture2D(tDepth, pUv + vec2(0.0, texel.y)).r);
    float dD = linearizeDepth(texture2D(tDepth, pUv - vec2(0.0, texel.y)).r);

    float nearFade = 1.0 - smoothstep(44.0, 86.0, linDepth);
    float edgeThresh = max(0.75, linDepth * 0.045);

    float depthEdge = 0.0;
    depthEdge = max(depthEdge, step(edgeThresh, dL - linDepth));
    depthEdge = max(depthEdge, step(edgeThresh, dR - linDepth));
    depthEdge = max(depthEdge, step(edgeThresh, dU - linDepth));
    depthEdge = max(depthEdge, step(edgeThresh, dD - linDepth));

    vec3 nC = normalize(normSample.rgb * 2.0 - 1.0);
    float aL = texture2D(tNormal, pUv - vec2(texel.x, 0.0)).a;
    float aR = texture2D(tNormal, pUv + vec2(texel.x, 0.0)).a;
    float aU = texture2D(tNormal, pUv + vec2(0.0, texel.y)).a;
    float aD = texture2D(tNormal, pUv - vec2(0.0, texel.y)).a;
    float allSolid = step(3.5, aL + aR + aU + aD);

    vec3 nL = unpackNormal(pUv - vec2(texel.x, 0.0));
    vec3 nR = unpackNormal(pUv + vec2(texel.x, 0.0));
    vec3 nU = unpackNormal(pUv + vec2(0.0, texel.y));
    vec3 nD = unpackNormal(pUv - vec2(0.0, texel.y));
    float crease = smoothstep(0.42, 0.75, max(abs(dot(nC, nL) - dot(nC, nR)), abs(dot(nC, nU) - dot(nC, nD)))) * allSolid;

    // Subtle self-colored pixel ink outline (tints the object's own color darker rather than harsh black!)
    float inkMask = depthEdge * 0.42 * uPixelOutline * nearFade;
    linCol = mix(linCol, linCol * 0.42 + uInkColor * 0.04, inkMask);
    linCol += linCol * (crease * 0.14 * uPixelOutline * nearFade);
  }

  // 2. Soft 8-Tap Selective HDR Bloom (warm fire, slashes, headlights, neon & spirit crystals glow naturally like 《末路穷途》!)
  vec3 bloom = vec3(0.0);
  vec2 o1 = texel * 1.5;
  vec2 o2 = texel * 3.5;
  vec3 b0 = texture2D(tDiffuse, pUv + vec2(o1.x, o1.y)).rgb;
  vec3 b1 = texture2D(tDiffuse, pUv + vec2(-o1.x, o1.y)).rgb;
  vec3 b2 = texture2D(tDiffuse, pUv + vec2(o1.x, -o1.y)).rgb;
  vec3 b3 = texture2D(tDiffuse, pUv + vec2(-o1.x, -o1.y)).rgb;
  vec3 b4 = texture2D(tDiffuse, pUv + vec2(o2.x, 0.0)).rgb;
  vec3 b5 = texture2D(tDiffuse, pUv - vec2(o2.x, 0.0)).rgb;
  vec3 b6 = texture2D(tDiffuse, pUv + vec2(0.0, o2.y)).rgb;
  vec3 b7 = texture2D(tDiffuse, pUv - vec2(0.0, o2.y)).rgb;
  bloom += max(vec3(0.0), b0 - vec3(0.62)) * 0.18;
  bloom += max(vec3(0.0), b1 - vec3(0.62)) * 0.18;
  bloom += max(vec3(0.0), b2 - vec3(0.62)) * 0.18;
  bloom += max(vec3(0.0), b3 - vec3(0.62)) * 0.18;
  bloom += max(vec3(0.0), b4 - vec3(0.68)) * 0.10;
  bloom += max(vec3(0.0), b5 - vec3(0.68)) * 0.10;
  bloom += max(vec3(0.0), b6 - vec3(0.68)) * 0.10;
  bloom += max(vec3(0.0), b7 - vec3(0.68)) * 0.10;
  linCol += bloom * uBloomStrength;

  // 3. Smooth Distant Atmospheric Haze (clean depth perspective, zero checkerboard dots!)
  float fogDist = max(0.0, linDepth - uFogStart);
  float fogAmount = clamp(1.0 - exp(-fogDist * uFogDensity), 0.0, uIsIndoor > 0.5 ? 0.36 : 0.62);
  linCol = mix(linCol, uFogColor, fogAmount);

  // 4. Filmic Soft Shoulder + Accurate Linear -> sRGB Encoding!
  vec3 col = linearToSRGB(softShoulder(linCol * 1.06));

  // 5. Cohesive Atmospheric Color Harmony & Miniature Tilt-Shift Edge Vignette
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col * uShadowTint, col, smoothstep(0.05, 0.45, lum));
  col = mix(col, col * uHighlightTint, smoothstep(0.55, 0.98, lum) * 0.35);
  float fLum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(fLum), col, uSaturation);

  vec2 centered = (vUv - 0.5) * vec2(1.08, 1.05);
  float vig = 1.0 - dot(centered, centered) * uVignette;
  col *= clamp(vig, 0.66, 1.0);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export class HD2DPostProcess {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    // Crisp 320p-class 2.5D pixel-art resolution (~595x335 on 1280x720) — unmistakable pixel-art grain & sharp details!
    this.pixelScale = 2.15;
    const lowW = Math.max(240, Math.floor(width / this.pixelScale));
    const lowH = Math.max(135, Math.floor(height / this.pixelScale));

    const canHalfFloat = Boolean(
      renderer?.capabilities?.isWebGL2
      || renderer?.extensions?.has?.('EXT_color_buffer_half_float')
    );

    this.target = new THREE.WebGLRenderTarget(lowW, lowH, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    const depthTex = new THREE.DepthTexture(lowW, lowH, THREE.UnsignedIntType);
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;
    this.target.depthTexture = depthTex;

    this.normalTarget = new THREE.WebGLRenderTarget(lowW, lowH, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.normalMat = new THREE.MeshNormalMaterial();

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.uniforms = {
      tDiffuse: { value: this.target.texture },
      tDepth: { value: this.target.depthTexture },
      tNormal: { value: this.normalTarget.texture },
      uLowRes: { value: new THREE.Vector2(lowW, lowH) },
      uPanOffset: { value: new THREE.Vector2(0, 0) },
      uNear: { value: 1.0 },
      uFar: { value: 220.0 },
      uBloomStrength: { value: 0.72 },
      uVignette: { value: 0.28 },
      uSaturation: { value: 1.10 },
      uShadowTint: { value: new THREE.Vector3(0.90, 0.93, 1.05) },
      uHighlightTint: { value: new THREE.Vector3(1.04, 1.01, 0.95) },
      uInkColor: { value: new THREE.Vector3(0.05, 0.06, 0.12) },
      uFogColor: { value: new THREE.Color('#2E2344') },
      uFogDensity: { value: 0.015 },
      uFogStart: { value: 38.0 },
      uIsIndoor: { value: 0.0 },
      uPixelOutline: { value: 0.75 },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.scene.add(this.quad);
  }

  setSize(width, height) {
    const w = Math.max(2, Math.floor(width));
    const h = Math.max(2, Math.floor(height));
    const lowW = Math.max(240, Math.floor(w / this.pixelScale));
    const lowH = Math.max(135, Math.floor(h / this.pixelScale));
    if (this._curLowW === lowW && this._curLowH === lowH) return;
    this._curLowW = lowW;
    this._curLowH = lowH;
    this.target.setSize(lowW, lowH);
    this.normalTarget.setSize(lowW, lowH);
    this.uniforms.uLowRes.value.set(lowW, lowH);
  }

  configureForScene(sceneId, isIndoor = false) {
    this.uniforms.uIsIndoor.value = isIndoor ? 1.0 : 0.0;
    if (sceneId === 'ep02_cultivation_sys') {
      this.uniforms.uBloomStrength.value = isIndoor ? 0.68 : 0.72;
      this.uniforms.uVignette.value = isIndoor ? 0.34 : 0.25;
      this.uniforms.uSaturation.value = 1.09;
      this.uniforms.uShadowTint.value.set(0.85, 0.94, 1.05);
      this.uniforms.uHighlightTint.value.set(1.05, 1.03, 0.94);
      this.uniforms.uFogColor.value.set(isIndoor ? '#0A161E' : '#4EA8BA');
      this.uniforms.uFogDensity.value = isIndoor ? 0.006 : 0.014;
      this.uniforms.uFogStart.value = isIndoor ? 44.0 : 38.0;
      this.uniforms.uPixelOutline.value = 0.70;
    } else if (sceneId === 'ep03_rule_horror') {
      this.uniforms.uBloomStrength.value = isIndoor ? 0.84 : 0.90;
      this.uniforms.uVignette.value = isIndoor ? 0.44 : 0.50;
      this.uniforms.uSaturation.value = 1.07;
      this.uniforms.uShadowTint.value.set(0.82, 0.89, 1.08);
      this.uniforms.uHighlightTint.value.set(1.05, 0.97, 1.02);
      this.uniforms.uFogColor.value.set(isIndoor ? '#070A14' : '#0F1426');
      this.uniforms.uFogDensity.value = isIndoor ? 0.008 : 0.018;
      this.uniforms.uFogStart.value = isIndoor ? 40.0 : 35.0;
      this.uniforms.uPixelOutline.value = 0.66;
    } else {
      this.uniforms.uBloomStrength.value = isIndoor ? 0.74 : 0.80;
      this.uniforms.uVignette.value = isIndoor ? 0.36 : 0.31;
      this.uniforms.uSaturation.value = 1.11;
      this.uniforms.uShadowTint.value.set(0.86, 0.89, 1.07);
      this.uniforms.uHighlightTint.value.set(1.07, 1.01, 0.92);
      this.uniforms.uFogColor.value.set(isIndoor ? '#0C0F1C' : '#2C2142');
      this.uniforms.uFogDensity.value = isIndoor ? 0.006 : 0.014;
      this.uniforms.uFogStart.value = isIndoor ? 44.0 : 40.0;
      this.uniforms.uPixelOutline.value = 0.72;
    }
  }

  updatePanOffset(uOff, vOff) {
    this.uniforms.uPanOffset.value.set(uOff, vOff);
  }

  render(worldScene, worldCamera, hiddenForNormals = []) {
    this.uniforms.uNear.value = worldCamera.near;
    this.uniforms.uFar.value = worldCamera.far;

    // Pass 1: Solid-3D Normal Buffer (alpha=0 for sky, ground, grass, foliage, particles & 2D sprites -> zero false outlines!)
    const prevVis = hiddenForNormals.map((g) => g.visible);
    for (const g of hiddenForNormals) g.visible = false;

    const autoHidden = [];
    worldScene.traverse((obj) => {
      if (!obj.visible || (!obj.isMesh && !obj.isInstancedMesh)) return;
      if (obj.userData?.skipNormalPass) {
        obj.visible = false;
        autoHidden.push(obj);
        return;
      }
      const mat = obj.material;
      if (mat && !Array.isArray(mat)) {
        if (mat.transparent || mat.alphaTest > 0) {
          obj.visible = false;
          autoHidden.push(obj);
        }
      }
    });

    const prevOverride = worldScene.overrideMaterial;
    const prevBg = worldScene.background;
    const prevClearColor = new THREE.Color();
    this.renderer.getClearColor(prevClearColor);
    const prevClearAlpha = this.renderer.getClearAlpha();

    worldScene.overrideMaterial = this.normalMat;
    worldScene.background = null;
    this.renderer.setClearColor(0x000000, 0.0);
    this.renderer.setRenderTarget(this.normalTarget);
    this.renderer.clear();
    this.renderer.render(worldScene, worldCamera);

    worldScene.overrideMaterial = prevOverride;
    worldScene.background = prevBg;
    this.renderer.setClearColor(prevClearColor, prevClearAlpha);
    for (const obj of autoHidden) obj.visible = true;
    for (let i = 0; i < hiddenForNormals.length; i++) hiddenForNormals[i].visible = prevVis[i];

    // Pass 2: HDR Linear 3D Texel-Space Lit World + 3D Volumetric Mist & 3D Tyndall Beams
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(worldScene, worldCamera);

    // Pass 3: Clean sRGB Filmic Pixel Composite + Selective HDR Glow
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.target.depthTexture) this.target.depthTexture.dispose();
    this.target.dispose();
    this.normalTarget.dispose();
    this.normalMat.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
  }
}
