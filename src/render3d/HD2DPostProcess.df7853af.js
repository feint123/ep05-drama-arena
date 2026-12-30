/**
 * HD2DPostProcess — Authentic Modern HD-2D (Octopath Traveler II Standard) Rendering Pipeline
 *
 * Full native-HD resolution (`pixelScale = 1.0`, `LinearFilter`) with:
 * 1. Multi-Pass Separable HDR Bloom (quarter-res bright-pass + 2x separable 9-tap Gaussian H/V blur)
 *    for silky golden halos around glowing windows, neon frames, streetlamps, and lanterns!
 * 2. Macro Tilt-Shift Depth of Field (DOF) golden-angle bokeh blur on foreground/background bands
 *    keeping the playable focal plane razor-sharp like a physical miniature diorama photograph!
 * 3. ACES Filmic Tone Mapping + Warm/Cool Twilight Color Grading + Gentle Vignette!
 *
 * (No jagged 2.15x pixel-downscaling or crude black cartoon outlines on 3D architecture!)
 */

import * as THREE from '../../vendor/three.module.76dea815.js';

const FULLSCREEN_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Pass 1: HDR Bright-Pass Extraction (soft knee around threshold)
const BRIGHT_FRAG = `
precision highp float;
uniform sampler2D tDiffuse;
uniform float uThreshold;
varying vec2 vUv;

void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float soft = clamp(luma - uThreshold + 0.22, 0.0, 0.44);
  soft = soft * soft / (4.0 * 0.22 + 0.0001);
  float contrib = max(soft, luma - uThreshold) / max(luma, 0.0001);
  gl_FragColor = vec4(c * max(0.0, contrib), 1.0);
}
`;

// Pass 2 & 3: Separable 9-Tap Gaussian Blur
const BLUR_FRAG = `
precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 uDir;
varying vec2 vUv;

void main() {
  vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
  sum += texture2D(tDiffuse, vUv + uDir * 1.384615).rgb * 0.316216;
  sum += texture2D(tDiffuse, vUv - uDir * 1.384615).rgb * 0.316216;
  sum += texture2D(tDiffuse, vUv + uDir * 3.230769).rgb * 0.070270;
  sum += texture2D(tDiffuse, vUv - uDir * 3.230769).rgb * 0.070270;
  gl_FragColor = vec4(sum, 1.0);
}
`;

// Final Composite: Native-HD Scene + Golden-Angle Tilt-Shift DOF Bokeh + Multi-Pass HDR Bloom + ACES Filmic Grading
const COMPOSITE_FRAG = `
precision highp float;

uniform sampler2D tDiffuse;
uniform sampler2D tBloom;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform vec2 uPanOffset;
uniform float uNear;
uniform float uFar;
uniform float uBloomStrength;
uniform float uDofStrength;
uniform float uVignette;
uniform float uVigFloor;
uniform float uSaturation;
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uFogStart;
uniform float uMaxFog;
uniform float uIsIndoor;
uniform float uExposure;
uniform float uSsaoStrength;
uniform float uSunGlowStrength;

varying vec2 vUv;

float linearizeDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
}

// Fast 8-tap spiral depth-buffer SSAO (Alchemy/N8AO-inspired contact occlusion)
float computeDepthSSAO(vec2 uv, float centerDepth, vec2 texel) {
  if (uSsaoStrength <= 0.01 || centerDepth > 180.0) return 1.0;
  float radiusPx = clamp(240.0 / max(centerDepth, 6.0), 3.0, 11.0);
  float rangeM = clamp(centerDepth * 0.045, 0.55, 2.2);
  float occ = 0.0;
  float hashAng = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float ang = hashAng + fi * 2.3999632;
    float r = sqrt((fi + 0.5) / 8.0) * radiusPx;
    vec2 suv = clamp(uv + vec2(cos(ang), sin(ang)) * r * texel, vec2(0.001), vec2(0.999));
    float sd = linearizeDepth(texture2D(tDepth, suv).r);
    float dz = centerDepth - sd;
    float rangeCheck = smoothstep(rangeM * 1.8, rangeM * 0.15, abs(dz));
    occ += smoothstep(0.06, rangeM * 0.55, dz) * rangeCheck;
  }
  return clamp(1.0 - (occ / 8.0) * uSsaoStrength, 0.42, 1.0);
}

vec3 linearToSRGB(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}

vec3 acesFilm(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 uv = clamp(vUv + uPanOffset, vec2(0.001), vec2(0.999));
  vec2 texel = 1.0 / max(uResolution, vec2(1.0));

  vec3 sharpCol = texture2D(tDiffuse, uv).rgb;
  float linDepth = linearizeDepth(texture2D(tDepth, uv).r);

  // Tilt-Shift Macro Depth of Field (keeps playable center band crisp, creamy bokeh top/bottom!)
  float distFromFocusBand = abs(vUv.y - 0.50);
  float tiltCoc = smoothstep(0.20, 0.54, distFromFocusBand) * uDofStrength;
  // Slightly soften far background haze blur
  float depthBias = smoothstep(32.0, 110.0, linDepth) * 0.28 * uDofStrength;
  float coc = clamp(max(tiltCoc, depthBias), 0.0, 1.0);

  vec3 linCol = sharpCol;
  if (coc > 0.025 && uIsIndoor < 0.5) {
    float radiusPx = coc * 4.8;
    vec3 bokeh = sharpCol * 0.20;
    float totalW = 0.20;
    // 8-sample golden-angle bokeh disc
    for (int i = 0; i < 8; i++) {
      float ang = float(i) * 2.3999632 + 0.4;
      float rNorm = sqrt((float(i) + 0.5) / 8.0);
      vec2 off = vec2(cos(ang), sin(ang)) * (radiusPx * rNorm) * texel;
      vec3 samp = texture2D(tDiffuse, clamp(uv + off, vec2(0.001), vec2(0.999))).rgb;
      float w = 1.0 + max(0.0, dot(samp, vec3(0.3, 0.59, 0.11)) - 0.85) * 0.85;
      bokeh += samp * w;
      totalW += w;
    }
    linCol = mix(sharpCol, bokeh / totalW, clamp(coc * 0.92, 0.0, 1.0));
  }

  // Grounded Screen-Space Contact Ambient Occlusion (SSAO)
  float ssao = computeDepthSSAO(uv, linDepth, texel);
  linCol *= ssao;

  // Silky Multi-Pass HDR Bloom composite
  vec3 bloomCol = texture2D(tBloom, uv).rgb;
  linCol += bloomCol * uBloomStrength;

  // Soft Distant Atmospheric Perspective Haze (never black crush!)
  float fogDist = max(0.0, linDepth - uFogStart);
  float capFog = uIsIndoor > 0.5 ? 0.28 : uMaxFog;
  float fogAmount = clamp(1.0 - exp(-fogDist * uFogDensity), 0.0, capFog);
  linCol = mix(linCol, uFogColor, fogAmount);

  // Diagonal Golden-Hour Sun-Wash Atmospheric Scattering (top-left warm sunlight veil outdoors)
  if (uIsIndoor < 0.5 && uSunGlowStrength > 0.005) {
    vec2 sunOrigin = vec2(0.08, 0.94);
    float sunDist = length((vUv - sunOrigin) * vec2(1.15, 1.0));
    float sunBeam = exp(-sunDist * 2.15) * (0.45 + 0.55 * smoothstep(14.0, 75.0, linDepth));
    linCol += vec3(1.0, 0.72, 0.36) * sunBeam * uSunGlowStrength;
  }

  // ACES Filmic Tone Mapping + Linear -> sRGB
  vec3 col = linearToSRGB(acesFilm(linCol * uExposure));

  // Warm-Highlight / Cool-Shadow HD-2D Twilight Color Grading
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col * uShadowTint, col, smoothstep(0.06, 0.52, lum));
  col = mix(col, col * uHighlightTint, smoothstep(0.55, 0.98, lum) * 0.36);
  float fLum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(fLum), col, uSaturation);

  // Subtle Photographic Vignette
  vec2 centered = (vUv - 0.5) * vec2(1.06, 1.04);
  float vig = 1.0 - dot(centered, centered) * uVignette;
  col *= clamp(vig, uVigFloor, 1.0);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export class HD2DPostProcess {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    this.pixelScale = 1.0; // True Native-HD 3D pipeline!

    const canHalfFloat = Boolean(
      renderer?.capabilities?.isWebGL2
      || renderer?.extensions?.has?.('EXT_color_buffer_half_float')
    );
    const rtType = canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this._rtType = rtType;

    // Cap internal HalfFloat HDR FBO at <= 1920px long edge to prevent 4K Retina FBO VRAM bloat & GPU watchdog timeouts
    const maxDim = Math.max(width || 1280, height || 720, 1);
    const fboScale = maxDim > 1920 ? (1920 / maxDim) : 1.0;
    const w = Math.max(320, Math.floor((width || 1280) * fboScale));
    const h = Math.max(180, Math.floor((height || 720) * fboScale));
    const bw = Math.max(160, Math.floor(w * 0.25));
    const bh = Math.max(90, Math.floor(h * 0.25));

    this.target = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: rtType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    const depthTex = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;
    this.target.depthTexture = depthTex;

    this.bloomTargetA = new THREE.WebGLRenderTarget(bw, bh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: rtType,
      depthBuffer: false,
      stencilBuffer: false,
    });
    this.bloomTargetB = new THREE.WebGLRenderTarget(bw, bh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: rtType,
      depthBuffer: false,
      stencilBuffer: false,
    });

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    this._quadGeo = quadGeo;

    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BRIGHT_FRAG,
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uThreshold: { value: 0.72 },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.brightScene = new THREE.Scene();
    this.brightScene.add(new THREE.Mesh(quadGeo, this.brightMat));

    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: {
        tDiffuse: { value: null },
        uDir: { value: new THREE.Vector2(1 / bw, 0) },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.blurScene = new THREE.Scene();
    this.blurScene.add(new THREE.Mesh(quadGeo, this.blurMat));

    this.uniforms = {
      tDiffuse: { value: this.target.texture },
      tBloom: { value: this.bloomTargetA.texture },
      tDepth: { value: this.target.depthTexture },
      uResolution: { value: new THREE.Vector2(w, h) },
      uPanOffset: { value: new THREE.Vector2(0, 0) },
      uNear: { value: 1.0 },
      uFar: { value: 650.0 },
      uBloomStrength: { value: 0.62 },
      uDofStrength: { value: 0.78 },
      uVignette: { value: 0.14 },
      uVigFloor: { value: 0.84 },
      uSaturation: { value: 1.12 },
      uShadowTint: { value: new THREE.Vector3(0.94, 0.97, 1.06) },
      uHighlightTint: { value: new THREE.Vector3(1.06, 1.01, 0.94) },
      uFogColor: { value: new THREE.Color('#22344D') },
      uFogDensity: { value: 0.0024 },
      uFogStart: { value: 85.0 },
      uMaxFog: { value: 0.32 },
      uIsIndoor: { value: 0.0 },
      uExposure: { value: 1.02 },
      uSsaoStrength: { value: 0.64 },
      uSunGlowStrength: { value: 0.16 },
      // Kept for backwards compatibility with any caller reading legacy uniforms
      uPixelOutline: { value: 0.0 },
    };

    this.compMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: COMPOSITE_FRAG,
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
    });
    this.compScene = new THREE.Scene();
    this.compScene.add(new THREE.Mesh(quadGeo, this.compMat));

    this._curW = w;
    this._curH = h;
    this._bloomW = bw;
    this._bloomH = bh;
  }

  setSize(width, height) {
    const maxDim = Math.max(width || 1280, height || 720, 1);
    const fboScale = maxDim > 1920 ? (1920 / maxDim) : 1.0;
    const w = Math.max(320, Math.floor((width || 1280) * fboScale));
    const h = Math.max(180, Math.floor((height || 720) * fboScale));
    if (this._curW === w && this._curH === h) return;
    this._curW = w;
    this._curH = h;
    const bw = Math.max(160, Math.floor(w * 0.25));
    const bh = Math.max(90, Math.floor(h * 0.25));
    this._bloomW = bw;
    this._bloomH = bh;
    this.target.setSize(w, h);
    this.bloomTargetA.setSize(bw, bh);
    this.bloomTargetB.setSize(bw, bh);
    this.uniforms.uResolution.value.set(w, h);
  }

  configureForScene(sceneId, isIndoor = false) {
    this.uniforms.uIsIndoor.value = isIndoor ? 1.0 : 0.0;
    if (sceneId === 'ep02_cultivation_sys') {
      // Ethereal Shangri-La Xianxia HD-2D
      this.brightMat.uniforms.uThreshold.value = 0.72;
      this.uniforms.uBloomStrength.value = isIndoor ? 0.56 : 0.64;
      this.uniforms.uDofStrength.value = isIndoor ? 0.20 : 0.68;
      this.uniforms.uVignette.value = isIndoor ? 0.22 : 0.14;
      this.uniforms.uVigFloor.value = 0.80;
      this.uniforms.uSaturation.value = 1.12;
      this.uniforms.uShadowTint.value.set(0.88, 0.96, 1.04);
      this.uniforms.uHighlightTint.value.set(1.06, 1.03, 0.94);
      this.uniforms.uFogColor.value.set(isIndoor ? '#0A161E' : '#82D4CE');
      this.uniforms.uFogDensity.value = isIndoor ? 0.004 : 0.008;
      this.uniforms.uFogStart.value = isIndoor ? 44.0 : 52.0;
      this.uniforms.uMaxFog.value = 0.52;
      this.uniforms.uExposure.value = 1.10;
      this.uniforms.uSunGlowStrength.value = 0.0;
    } else if (sceneId === 'ep03_rule_horror') {
      // Atmospheric Rule-Horror 404 HD-2D
      this.brightMat.uniforms.uThreshold.value = 0.64;
      this.uniforms.uBloomStrength.value = isIndoor ? 0.68 : 0.76;
      this.uniforms.uDofStrength.value = isIndoor ? 0.35 : 0.75;
      this.uniforms.uVignette.value = isIndoor ? 0.36 : 0.44;
      this.uniforms.uVigFloor.value = 0.62;
      this.uniforms.uSaturation.value = 1.06;
      this.uniforms.uShadowTint.value.set(0.78, 0.88, 1.10);
      this.uniforms.uHighlightTint.value.set(1.04, 0.98, 1.02);
      this.uniforms.uFogColor.value.set(isIndoor ? '#070C18' : '#0B1224');
      this.uniforms.uFogDensity.value = isIndoor ? 0.008 : 0.016;
      this.uniforms.uFogStart.value = isIndoor ? 34.0 : 30.0;
      this.uniforms.uMaxFog.value = 0.68;
      this.uniforms.uExposure.value = 1.12;
      this.uniforms.uSunGlowStrength.value = 0.0;
    } else {
      // Cinematic Golden-Hour Miniature Tilt-Shift Diorama (MagicaVoxel / Octopath II / Teardown Standard)
      this.brightMat.uniforms.uThreshold.value = 0.72;
      this.uniforms.uBloomStrength.value = isIndoor ? 0.46 : 0.56;
      this.uniforms.uDofStrength.value = isIndoor ? 0.12 : 0.58;
      this.uniforms.uVignette.value = isIndoor ? 0.22 : 0.22;
      this.uniforms.uVigFloor.value = 0.76;
      this.uniforms.uSaturation.value = 1.05;
      this.uniforms.uShadowTint.value.set(0.88, 0.92, 1.07);
      this.uniforms.uHighlightTint.value.set(1.10, 1.01, 0.87);
      this.uniforms.uFogColor.value.set(isIndoor ? '#0E1524' : '#D2B290');
      this.uniforms.uFogDensity.value = isIndoor ? 0.004 : 0.0028;
      this.uniforms.uFogStart.value = isIndoor ? 44.0 : 42.0;
      this.uniforms.uMaxFog.value = 0.38;
      this.uniforms.uExposure.value = 1.08;
      this.uniforms.uSsaoStrength.value = isIndoor ? 0.44 : 0.68;
      this.uniforms.uSunGlowStrength.value = isIndoor ? 0.0 : 0.17;
      this.uniforms.uPixelOutline.value = 0.0;
    }
  }

  updatePanOffset(uOff, vOff) {
    this.uniforms.uPanOffset.value.set(uOff, vOff);
  }

  render(worldScene, worldCamera, _hiddenForNormals = []) {
    this.uniforms.uNear.value = worldCamera.near;
    this.uniforms.uFar.value = worldCamera.far;

    // 1. Render main 3D + 2D pixel sprites scene at FULL native HD into HDR render target
    this.renderer.setRenderTarget(this.target);
    this.renderer.clear();
    this.renderer.render(worldScene, worldCamera);

    // 2. Extract bright highlights (windows, lamps, neon, lanterns, Oriental Pearl!)
    this.brightMat.uniforms.tDiffuse.value = this.target.texture;
    this.renderer.setRenderTarget(this.bloomTargetA);
    this.renderer.clear();
    this.renderer.render(this.brightScene, this.camera);

    // 3. Two-iteration separable Gaussian blur for wide silky bloom halos
    const dx = 1.0 / Math.max(1, this._bloomW);
    const dy = 1.0 / Math.max(1, this._bloomH);
    for (let iter = 0; iter < 2; iter++) {
      const spread = iter === 0 ? 1.0 : 2.1;
      this.blurMat.uniforms.tDiffuse.value = this.bloomTargetA.texture;
      this.blurMat.uniforms.uDir.value.set(dx * spread, 0);
      this.renderer.setRenderTarget(this.bloomTargetB);
      this.renderer.render(this.blurScene, this.camera);

      this.blurMat.uniforms.tDiffuse.value = this.bloomTargetB.texture;
      this.blurMat.uniforms.uDir.value.set(0, dy * spread);
      this.renderer.setRenderTarget(this.bloomTargetA);
      this.renderer.render(this.blurScene, this.camera);
    }

    // 4. Composite Tilt-Shift DOF + Multi-Pass HDR Bloom + ACES Filmic Grading to screen
    this.uniforms.tBloom.value = this.bloomTargetA.texture;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.compScene, this.camera);
  }

  dispose() {
    this._quadGeo?.dispose?.();
    this.target?.depthTexture?.dispose?.();
    this.target?.dispose?.();
    this.bloomTargetA?.dispose?.();
    this.bloomTargetB?.dispose?.();
    this.brightMat?.dispose?.();
    this.blurMat?.dispose?.();
    this.compMat?.dispose?.();
  }
}
