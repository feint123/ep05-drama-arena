/**
 * ShanghaiCoastalOcean3D — Sculpted Physical Beach Dunes (Journey GDC 2013 + Lekner-Dorf Wetness),
 * Two-Tier 16px/m Pixel-Art Gerstner Ocean, 3D Pixel Breaking Wave Spray (`浪花`),
 * Drifting Volumetric Coastal Sea Mist (`体积雾`), Scenic Piers, Buoyant Vessels,
 * Swash-Erased Indented Sand Footprints & Slope-Rolling Beach Balls!
 *
 * Scoped strictly to `ep01_dragon_king` (Mini Shanghai). Shares single-source-of-truth math with
 * `sampleBeachHeightM`, `sampleBeachSlope`, `sampleCoastalSwashM`, `sampleOceanWaveHeight`, and
 * `sampleOceanWaveSlope` in `shanghaiGeography.js`.
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import {
  SH_WORLD_W,
  SH_WORLD_H,
  getShanghaiShorelineBounds,
  sampleShanghaiCoastAt,
  sampleShanghaiRiverAt,
  sampleBeachHeightM,
  sampleBeachSlope,
  sampleCoastalSwashM,
  sampleOceanWaveHeight,
  sampleOceanWaveSlope,
} from '../../data/shanghaiGeography.e518aa23.js';
import { WORLD_TEXEL_DENSITY } from '../PixelArtMaterial3D.d8230da1.js';
import {
  createPixelOceanShaderMaterial,
  createPhysicalBeachSandMaterial,
  createCoastalVolumetricMistMaterial,
  createCoastalMistPuffMaterial,
} from '../water/CoastalOceanShaders3D.d232c24e.js';
import {
  mountShanghaiGlbAsset,
  getShanghaiHydrationGeneration,
} from '../models/BlenderShanghaiLandmarks3D.12ba2820.js';

const PX = 32;
const to3D = (px) => px / PX;
const MAX_FOOTPRINTS = 128;
const MAX_SURF_SPRAY = 360;

/**
 * Builds a seamless 4-panel mitered perimeter ring BufferGeometry with zero corner overlap
 * and guaranteed upward (+Y) triangle winding.
 */
function buildMiteredRingGeometry(ix0, ix1, iz0, iz1, ox0, ox1, oz0, oz1, segNS, segWE, segRadial, vertexFn) {
  const positions = [];
  const uvs = [];
  const extraAttrs = {};
  const indices = [];
  let vBase = 0;

  const ensureAttr = (name, itemSize) => {
    if (!extraAttrs[name]) extraAttrs[name] = { itemSize, data: [] };
    return extraAttrs[name].data;
  };

  const addPanel = (segU, segV, mapUV) => {
    const startBase = vBase;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const { x, z } = mapUV(u, v);
        const res = vertexFn(x, z, u, v);
        positions.push(x, res.y, z);
        uvs.push(x / 4.0, z / 4.0);
        if (res.attrs) {
          for (const key of Object.keys(res.attrs)) {
            const val = res.attrs[key];
            if (Array.isArray(val)) {
              const arr = ensureAttr(key, val.length);
              for (let k = 0; k < val.length; k++) arr.push(val[k]);
            } else {
              const arr = ensureAttr(key, 1);
              arr.push(val);
            }
          }
        }
        vBase++;
      }
    }

    const row = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const i00 = startBase + iv * row + iu;
        const i10 = i00 + 1;
        const i01 = i00 + row;
        const i11 = i01 + 1;
        const ax = positions[i10 * 3] - positions[i00 * 3];
        const az = positions[i10 * 3 + 2] - positions[i00 * 3 + 2];
        const bx = positions[i01 * 3] - positions[i00 * 3];
        const bz = positions[i01 * 3 + 2] - positions[i00 * 3 + 2];
        const crossY = az * bx - ax * bz;
        if (crossY >= 0) {
          indices.push(i00, i10, i11, i00, i11, i01);
        } else {
          indices.push(i00, i11, i10, i00, i01, i11);
        }
      }
    }
  };

  const lerp = (a, b, t) => a + (b - a) * t;
  // North panel
  addPanel(segNS, segRadial, (u, v) => ({
    x: lerp(lerp(ix0, ix1, u), lerp(ox0, ox1, u), v),
    z: lerp(iz0, oz0, v),
  }));
  // South panel
  addPanel(segNS, segRadial, (u, v) => ({
    x: lerp(lerp(ix0, ix1, u), lerp(ox0, ox1, u), v),
    z: lerp(iz1, oz1, v),
  }));
  // West panel
  addPanel(segWE, segRadial, (u, v) => ({
    x: lerp(ix0, ox0, v),
    z: lerp(lerp(iz0, iz1, u), lerp(oz0, oz1, u), v),
  }));
  // East panel
  addPanel(segWE, segRadial, (u, v) => ({
    x: lerp(ix1, ox1, v),
    z: lerp(lerp(iz0, iz1, u), lerp(oz0, oz1, u), v),
  }));

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  for (const key of Object.keys(extraAttrs)) {
    const a = extraAttrs[key];
    geo.setAttribute(key, new THREE.Float32BufferAttribute(a.data, a.itemSize));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a crisp sculpted sand footprint decal texture:
 * shadowed indented oval depression + subtle raised sunlit sand rim!
 */
function createSandFootprintTexture() {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 48, 64);

  // Subtle raised sunlit rim along one lip
  ctx.fillStyle = 'rgba(255, 240, 200, 0.36)';
  ctx.beginPath();
  ctx.ellipse(27, 25, 13, 18, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(26, 48, 9, 10, 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Indented shadowed sole depression
  const sole = ctx.createRadialGradient(22, 22, 2, 23, 24, 15);
  sole.addColorStop(0.0, 'rgba(62, 42, 20, 0.85)');
  sole.addColorStop(0.68, 'rgba(82, 58, 30, 0.58)');
  sole.addColorStop(1.0, 'rgba(82, 58, 30, 0.0)');
  ctx.fillStyle = sole;
  ctx.beginPath();
  ctx.ellipse(23, 24, 12, 16, 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Heel depression
  const heel = ctx.createRadialGradient(22, 46, 1, 23, 47, 10);
  heel.addColorStop(0.0, 'rgba(58, 38, 18, 0.82)');
  heel.addColorStop(0.7, 'rgba(82, 58, 30, 0.52)');
  heel.addColorStop(1.0, 'rgba(82, 58, 30, 0.0)');
  ctx.fillStyle = heel;
  ctx.beginPath();
  ctx.ellipse(23, 47, 8, 9, 0.04, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildWoodenPier(parent, x0Px, y0Px, lenPx, axis = 'v', genId, sprayEmitters = []) {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: '#8C623D', roughness: 0.78, metalness: 0.04 });
  const pilingMat = new THREE.MeshStandardMaterial({ color: '#4E3826', roughness: 0.88, metalness: 0.02 });
  const lampMat = new THREE.MeshBasicMaterial({ color: '#FFE49E' });
  const wM = axis === 'v' ? 3.8 : to3D(lenPx);
  const dM = axis === 'v' ? to3D(lenPx) : 3.8;
  const cx = to3D(x0Px + (axis === 'v' ? 0 : lenPx * 0.5));
  const cz = to3D(y0Px + (axis === 'v' ? lenPx * 0.5 : 0));

  const deck = new THREE.Mesh(new THREE.BoxGeometry(wM, 0.14, dM), deckMat);
  deck.position.set(cx, 0.48, cz);
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  const count = Math.max(4, Math.floor(to3D(lenPx) / 0.55));
  for (let i = 0; i < count; i++) {
    const t = -0.46 + (i / (count - 1)) * 0.92;
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(axis === 'v' ? wM + 0.04 : 0.08, 0.03, axis === 'v' ? 0.08 : dM + 0.04),
      pilingMat
    );
    strip.position.set(cx + (axis === 'h' ? t * wM : 0), 0.56, cz + (axis === 'v' ? t * dM : 0));
    g.add(strip);
  }

  const pilePairs = Math.max(3, Math.floor(to3D(lenPx) / 3.0));
  for (let i = 0; i <= pilePairs; i++) {
    const u = -0.44 + (i / pilePairs) * 0.88;
    for (const side of [-1, 1]) {
      const px = cx + (axis === 'h' ? u * wM : side * (wM * 0.46));
      const pz = cz + (axis === 'v' ? u * dM : side * (dM * 0.46));
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.0, 8), pilingMat);
      pile.position.set(px, -0.02, pz);
      pile.castShadow = true;
      g.add(pile);

      if (i % 2 === 0 || i === pilePairs) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lampMat);
        cap.position.set(px, 1.04, pz);
        g.add(cap);
      }

      // Register surf-side pilings as wave-splash spray emitters!
      const c = sampleShanghaiCoastAt(px * PX, pz * PX);
      if (c.isOcean || c.distFromShorePx < 24) {
        sprayEmitters.push({
          x: px,
          z: pz,
          nx: c.shoreNormal.nx,
          nz: c.shoreNormal.ny,
          radius: 0.35,
          intensity: 0.8,
          phase: i * 1.3 + side * 0.7,
        });
      }
    }
  }

  const headX = cx + (axis === 'h' ? wM * 0.36 : 0);
  const headZ = cz + (axis === 'v' ? -dM * 0.36 : 0);
  mountShanghaiGlbAsset(g, 'Prop_BeachUmbrella', {
    x: headX, y: 0.55, z: headZ, scale: 0.88, generationId: genId, castShadow: true,
  });

  parent.add(g);
}

export class ShanghaiCoastalOcean3D {
  constructor(worldGroup, { sharedWaterUniforms = null, genId = getShanghaiHydrationGeneration() } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'ShanghaiCoastalOcean3D';
    this.genId = genId;
    this.sharedWaterUniforms = sharedWaterUniforms;
    this.floatingProps = [];
    this.beachBalls = [];
    this.footprints = [];
    this.fpCursor = 0;
    this._fpDummy = new THREE.Object3D();
    this._fpColor = new THREE.Color();

    this.sprayEmitters = [];
    this.surfSpray = [];
    this._sprayTimer = 0;
    this._sprayDummy = new THREE.Object3D();
    this._sprayColor = new THREE.Color();

    this.mistCurtains = [];
    this.mistPuffs = [];
    this.ownedTextures = [];

    this.sandMat = createPhysicalBeachSandMaterial(sharedWaterUniforms);
    this.oceanMat = createPixelOceanShaderMaterial(sharedWaterUniforms);

    this._buildUnifiedBeachTerrain();
    this._buildOceanMesh();
    this._buildCoastalPiers();
    this._buildCoastalPropsAndVessels();
    this._buildBeachBalls();
    this._initFootprintRing();
    this._initSurfSprayParticles();
    this._buildCoastalVolumetricMist();

    worldGroup.add(this.group);
  }

  _buildUnifiedBeachTerrain() {
    const ix0 = to3D(146);
    const ix1 = to3D(7496);
    const iz0 = to3D(660);
    const iz1 = to3D(5060);
    const ox0 = -18.0;
    const ox1 = 258.0;
    const oz0 = -18.0;
    const oz1 = 186.0;

    const geo = buildMiteredRingGeometry(ix0, ix1, iz0, iz1, ox0, ox1, oz0, oz1, 180, 128, 28, (wx, wz) => {
      const px = wx * PX;
      const py = wz * PX;
      const c = sampleShanghaiCoastAt(px, py);
      return {
        y: sampleBeachHeightM(px, py),
        attrs: {
          aShoreDistM: c.distFromShorePx / PX,
          aShoreNormal: [c.shoreNormal.nx, c.shoreNormal.ny],
        },
      };
    });

    this.beachMesh = new THREE.Mesh(geo, this.sandMat);
    this.beachMesh.name = 'UnifiedPhysicalBeachTerrain';
    this.beachMesh.receiveShadow = true;
    this.beachMesh.castShadow = false;
    this.beachMesh.userData.skipNormalPass = true;
    this.group.add(this.beachMesh);
  }

  _buildOceanMesh() {
    const ix0 = to3D(146);
    const ix1 = to3D(7496);
    const iz0 = to3D(660);
    const iz1 = to3D(5060);
    const mx0 = -34.0;
    const mx1 = 274.0;
    const mz0 = -34.0;
    const mz1 = 202.0;
    const ox0 = -220.0;
    const ox1 = 460.0;
    const oz0 = -200.0;
    const oz1 = 368.0;

    const smoothstepEdge = (e0, e1, x) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    const oceanVertFn = (wx, wz) => {
      const px = wx * PX;
      const py = wz * PX;
      const c = sampleShanghaiCoastAt(px, py);
      const riv = sampleShanghaiRiverAt(px, py, 36);
      const riverMask = riv.inWater ? smoothstepEdge(0, 72, riv.edgeDistPx) : 0.0;
      const estuaryInland = smoothstepEdge(220, -20, c.distFromShorePx);
      let dM = -c.distFromShorePx / PX;
      if (px >= 146 && px <= 7496 && py >= 660 && py <= 5060) {
        dM = -4.0;
      }
      if (riverMask > 0.01 && estuaryInland > 0.01) {
        dM = Math.max(dM, -0.4 + 2.8 * riverMask * estuaryInland);
      }
      return {
        y: 0.04,
        attrs: {
          aCoastDepth: dM,
          aShoreNormal: [c.shoreNormal.nx, c.shoreNormal.ny],
          aRiverMask: riverMask,
        },
      };
    };

    // Tier 1: High-density Coastal Surf Ring (~0.9m spacing!)
    const nearGeo = buildMiteredRingGeometry(ix0, ix1, iz0, iz1, mx0, mx1, mz0, mz1, 240, 170, 38, oceanVertFn);
    this.oceanNearMesh = new THREE.Mesh(nearGeo, this.oceanMat);
    this.oceanNearMesh.name = 'CoastalOceanNearSurf';
    this.oceanNearMesh.userData.skipNormalPass = true;
    this.oceanNearMesh.renderOrder = 3;
    this.group.add(this.oceanNearMesh);

    // Tier 2: Seamless Outer Horizon Ocean Ring stitched 1:1 to Tier 1
    const farGeo = buildMiteredRingGeometry(mx0, mx1, mz0, mz1, ox0, ox1, oz0, oz1, 240, 170, 18, oceanVertFn);
    this.oceanFarMesh = new THREE.Mesh(farGeo, this.oceanMat);
    this.oceanFarMesh.name = 'CoastalOceanHorizon';
    this.oceanFarMesh.userData.skipNormalPass = true;
    this.oceanFarMesh.renderOrder = 3;
    this.group.add(this.oceanFarMesh);
  }

  _buildCoastalPiers() {
    buildWoodenPier(this.group, 2220, 80, 340, 'v', this.genId, this.sprayEmitters);
    buildWoodenPier(this.group, 7480, 3180, 280, 'h', this.genId, this.sprayEmitters);
  }

  _buildCoastalPropsAndVessels() {
    const placeBeach = (asset, px, py, { ry = 0, scale = 1.0, isRock = false } = {}) => {
      if (sampleShanghaiRiverAt(px, py, 32).inWater) return;
      const c = sampleShanghaiCoastAt(px, py);
      if (c.isOcean) return;
      const y = sampleBeachHeightM(px, py);
      mountShanghaiGlbAsset(this.group, asset, {
        x: to3D(px), y, z: to3D(py), rotationY: ry, scale, generationId: this.genId, castShadow: true,
      });
      if (isRock) {
        this.sprayEmitters.push({
          x: to3D(px),
          z: to3D(py),
          nx: c.shoreNormal.nx,
          nz: c.shoreNormal.ny,
          radius: 1.15,
          intensity: 1.35,
          phase: (px * 0.013 + py * 0.017) % 6.28,
        });
      }
    };

    const northSetups = [
      { x: 680, kind: 'lounger_pair' },
      { x: 1180, kind: 'lifeguard' },
      { x: 1560, kind: 'lounger_pair' },
      { x: 1920, kind: 'palm' },
      { x: 2560, kind: 'lounger_pair' },
      { x: 2980, kind: 'lifeguard' },
      { x: 3420, kind: 'lounger_pair' },
      { x: 3820, kind: 'palm' },
      { x: 4320, kind: 'rocks' },
      { x: 5620, kind: 'palm' },
      { x: 6160, kind: 'lounger_pair' },
      { x: 6780, kind: 'palm' },
      { x: 7180, kind: 'rocks' },
    ];
    northSetups.forEach((s, i) => {
      const { northShoreY } = getShanghaiShorelineBounds(s.x, 400);
      const sandY = northShoreY + 145 + (i % 2) * 58;
      if (s.kind === 'lounger_pair') {
        placeBeach('Prop_BeachUmbrella', s.x, sandY, { ry: i * 0.8, scale: 1.0 });
        placeBeach('Prop_BeachLounger', s.x - 56, sandY + 16, { ry: 0.14, scale: 1.0 });
        placeBeach('Prop_BeachLounger', s.x + 56, sandY + 18, { ry: -0.10, scale: 1.0 });
        placeBeach('Prop_PalmTree', s.x + 128, sandY + 72, { ry: i * 1.4, scale: 0.96 });
      } else if (s.kind === 'lifeguard') {
        placeBeach('Prop_LifeguardTower', s.x, sandY + 34, { ry: Math.PI, scale: 0.96 });
      } else if (s.kind === 'palm') {
        placeBeach('Prop_PalmTree', s.x, sandY + 42, { ry: i * 1.7, scale: 1.05 });
        placeBeach('Prop_PalmTree', s.x + 86, sandY + 86, { ry: i * 2.3 + 0.8, scale: 0.88 });
      } else if (s.kind === 'rocks') {
        placeBeach('Prop_CoastalRockCluster', s.x, northShoreY + 24, { ry: i * 1.2, scale: 1.15, isRock: true });
      }
    });

    for (let sx = 620; sx <= 7080; sx += 920) {
      const { southShoreY } = getShanghaiShorelineBounds(sx, 5200);
      const isRock = sx % 1840 !== 620;
      placeBeach(isRock ? 'Prop_CoastalRockCluster' : 'Prop_PalmTree', sx, southShoreY - (isRock ? 26 : 64), { ry: sx * 0.01, scale: 0.96, isRock });
    }
    for (let sy = 960; sy <= 4520; sy += 880) {
      const { westShoreX, eastShoreX } = getShanghaiShorelineBounds(3800, sy);
      placeBeach('Prop_PalmTree', westShoreX + 52, sy, { ry: sy * 0.01, scale: 0.92 });
      if (Math.abs(sy - 3180) > 280) {
        const isRock = sy % 1760 !== 960;
        placeBeach(isRock ? 'Prop_CoastalRockCluster' : 'Prop_BeachUmbrella', eastShoreX - (isRock ? 26 : 58), sy, { ry: sy * 0.02, scale: 0.98, isRock });
      }
    }

    // Also distribute active shoreline breaker spray emitters along all 4 beaches (dense on North Beach!)
    for (let xPx = 420; xPx <= 7360; xPx += 260) {
      const { northShoreY, southShoreY } = getShanghaiShorelineBounds(xPx, 400);
      if (!sampleShanghaiRiverAt(xPx, northShoreY, 24).inWater) {
        this.sprayEmitters.push({
          x: to3D(xPx),
          z: to3D(northShoreY - 46),
          nx: 0,
          nz: 1,
          radius: 2.8,
          intensity: 1.0,
          phase: (xPx * 0.008) % 6.28,
        });
      }
      if (xPx % 520 === 420 && !sampleShanghaiRiverAt(xPx, southShoreY, 36).inWater) {
        this.sprayEmitters.push({
          x: to3D(xPx),
          z: to3D(southShoreY + 46),
          nx: 0,
          nz: -1,
          radius: 2.6,
          intensity: 0.85,
          phase: (xPx * 0.009 + 1.5) % 6.28,
        });
      }
    }
    for (let yPx = 960; yPx <= 4600; yPx += 560) {
      const { westShoreX, eastShoreX } = getShanghaiShorelineBounds(3800, yPx);
      if (!sampleShanghaiRiverAt(westShoreX, yPx, 36).inWater) {
        this.sprayEmitters.push({
          x: to3D(westShoreX - 44),
          z: to3D(yPx),
          nx: 1,
          nz: 0,
          radius: 2.2,
          intensity: 0.8,
          phase: (yPx * 0.011) % 6.28,
        });
      }
      if (!sampleShanghaiRiverAt(eastShoreX, yPx, 36).inWater) {
        this.sprayEmitters.push({
          x: to3D(eastShoreX + 44),
          z: to3D(yPx),
          nx: -1,
          nz: 0,
          radius: 2.2,
          intensity: 0.8,
          phase: (yPx * 0.013 + 2.2) % 6.28,
        });
      }
    }

    const buoys = [
      [1420, 120], [2440, -28], [3080, 110], [4180, 86], [6420, 118],
      [1680, 5340], [5880, 5340], [-36, 1820], [7710, 2240], [7710, 3960],
    ];
    buoys.forEach(([bx, by], i) => {
      const h = mountShanghaiGlbAsset(this.group, 'Prop_OceanBuoy', {
        x: to3D(bx), y: 0.02, z: to3D(by), rotationY: i * 0.9, scale: 1.0, generationId: this.genId, castShadow: true,
      });
      const depthM = Math.max(0.6, -sampleShanghaiCoastAt(bx, by).distFromShorePx / PX);
      this.floatingProps.push({ holder: h, baseX: to3D(bx), baseZ: to3D(by), baseY: -0.02, baseYaw: i * 0.9, phase: i * 1.1, isBoat: false, depthM });
    });

    const sailboats = [
      [980, -68, 0.9], [2860, -92, -0.5], [6080, -84, 1.3],
      [2940, 5430, 0.6], [7860, 1680, -1.2], [7880, 3620, 2.2],
    ];
    sailboats.forEach(([sx, sy, yaw], i) => {
      const h = mountShanghaiGlbAsset(this.group, 'Prop_Sailboat', {
        x: to3D(sx), y: 0.02, z: to3D(sy), rotationY: yaw, scale: 1.18, generationId: this.genId, castShadow: true,
      });
      const depthM = Math.max(1.2, -sampleShanghaiCoastAt(sx, sy).distFromShorePx / PX);
      this.floatingProps.push({ holder: h, baseX: to3D(sx), baseZ: to3D(sy), baseY: 0.02, baseYaw: yaw, phase: i * 1.7, isBoat: true, depthM });
    });
  }

  _buildBeachBalls() {
    const spots = [
      [1480, 420], [1820, 455], [2090, 410], [2380, 430],
      [2720, 448], [3260, 425], [6060, 410], [7538, 3040],
    ];
    spots.forEach(([bx, by], i) => {
      const radiusM = 0.41;
      const startY = sampleBeachHeightM(bx, by) + radiusM;
      const holder = mountShanghaiGlbAsset(this.group, 'Prop_BeachBall', {
        x: to3D(bx), y: startY, z: to3D(by), rotationY: i * 0.7, scale: 1.15, generationId: this.genId, castShadow: true,
      });
      this.beachBalls.push({
        holder,
        x: to3D(bx),
        z: to3D(by),
        y: startY,
        vx: 0,
        vz: 0,
        vy: 0,
        radiusM,
        spinAxis: new THREE.Vector3(1, 0, 0),
        wasInWater: false,
      });
    });
  }

  _initFootprintRing() {
    const fpTex = createSandFootprintTexture();
    this.ownedTextures.push(fpTex);
    const geo = new THREE.PlaneGeometry(0.32, 0.44);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      map: fpTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.fpInst = new THREE.InstancedMesh(geo, mat, MAX_FOOTPRINTS);
    this.fpInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fpInst.userData.skipNormalPass = true;
    this.fpInst.frustumCulled = false;

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_FOOTPRINTS; i++) {
      this.fpInst.setMatrixAt(i, zero);
      this.fpInst.setColorAt(i, new THREE.Color('#C8A870'));
      this.footprints.push({ x: 0, z: 0, y: 0.12, yaw: 0, age: 99, maxAge: 6, isWet: false });
    }
    this.fpInst.instanceMatrix.needsUpdate = true;
    if (this.fpInst.instanceColor) this.fpInst.instanceColor.needsUpdate = true;
    this.group.add(this.fpInst);
  }

  _initSurfSprayParticles() {
    const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    const mat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.sprayInst = new THREE.InstancedMesh(geo, mat, MAX_SURF_SPRAY);
    this.sprayInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sprayInst.userData.skipNormalPass = true;
    this.sprayInst.frustumCulled = false;
    this.sprayInst.renderOrder = 6;

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const col = new THREE.Color('#E8FBFF');
    for (let i = 0; i < MAX_SURF_SPRAY; i++) {
      this.sprayInst.setMatrixAt(i, zero);
      this.sprayInst.setColorAt(i, col);
    }
    this.sprayInst.instanceMatrix.needsUpdate = true;
    if (this.sprayInst.instanceColor) this.sprayInst.instanceColor.needsUpdate = true;
    this.group.add(this.sprayInst);
  }

  _spawnSprayDroplet(x, y, z, vx, vy, vz, colorHex, scale = 1.0) {
    if (this.surfSpray.length >= MAX_SURF_SPRAY) this.surfSpray.shift();
    this.surfSpray.push({
      x, y, z, vx, vy, vz,
      life: 0.45 + Math.random() * 0.42,
      maxLife: 0.87,
      scale,
      color: colorHex,
    });
  }

  _buildCoastalVolumetricMist() {
    const W = to3D(SH_WORLD_W);
    const H = to3D(SH_WORLD_H);
    const mistBaseMat = createCoastalVolumetricMistMaterial(this.sharedWaterUniforms);
    this.mistCurtainMats = [];

    // 1. Drifting Volumetric Horizon & Surf Fog Curtains on all 4 coastal sides
    const addCurtain = (x, y, z, width, height, rotY, phaseOffset, opacity = 0.34, tiltX = -0.14) => {
      const m = mistBaseMat.clone();
      m.uniforms.uTime = this.sharedWaterUniforms?.uTime || { value: 0 };
      m.uniforms.uSunDir = this.sharedWaterUniforms?.uSunDir || { value: new THREE.Vector3(-0.42, 0.72, 0.5).normalize() };
      m.uniforms.uOpacity.value = opacity;
      m.uniforms.uPhaseOffset.value = phaseOffset;
      this.mistCurtainMats.push(m);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), m);
      mesh.position.set(x, y, z);
      mesh.rotation.set(tiltX, rotY, 0);
      mesh.userData.skipNormalPass = true;
      mesh.renderOrder = 7;
      this.group.add(mesh);
      this.mistCurtains.push({ mesh, baseX: x, baseY: y, baseZ: z, phase: phaseOffset, driftAmp: 2.2 });
    };
    mistBaseMat.dispose();

    // North offshore misty layers (rich cinematic depth across breaking waves in coastal_beach_surf!)
    addCurtain(W * 0.5, 1.35, -1.5, 280, 3.6, 0, 0.0, 0.26, -0.32);
    addCurtain(W * 0.5, 2.25, -10.5, 310, 4.8, 0, 1.7, 0.34, -0.22);
    addCurtain(W * 0.5, 3.4, -24.0, 350, 6.8, 0, 3.1, 0.40, -0.14);
    addCurtain(W * 0.5, 4.6, -44.0, 400, 8.8, 0, 4.5, 0.42, -0.08);
    // South offshore
    addCurtain(W * 0.5, 2.2, H + 12.0, 300, 5.2, Math.PI, 2.2, 0.28, -0.14);
    addCurtain(W * 0.5, 3.6, H + 34.0, 360, 7.2, Math.PI, 4.0, 0.34, -0.10);
    // West offshore
    addCurtain(-14.0, 2.4, H * 0.5, 240, 5.4, Math.PI * 0.5, 0.8, 0.30, -0.12);
    addCurtain(-36.0, 3.8, H * 0.5, 300, 7.8, Math.PI * 0.5, 2.6, 0.35, -0.08);
    // East offshore
    addCurtain(W + 14.0, 2.4, H * 0.5, 240, 5.4, -Math.PI * 0.5, 1.4, 0.30, -0.12);
    addCurtain(W + 36.0, 3.8, H * 0.5, 300, 7.8, -Math.PI * 0.5, 3.8, 0.35, -0.08);

    // 2. Seamless Radial-Feathered Volumetric Mist Clouds rolling across breaking waves (NO square puff borders!)
    const puffBaseMat = createCoastalMistPuffMaterial(this.sharedWaterUniforms);
    const puffGeo = new THREE.PlaneGeometry(7.2, 5.6);
    for (let i = 0; i < 34; i++) {
      let bx, bz, nx, nz;
      if (i < 22) {
        // Sit offshore past the breaking surf line (never floating as a flat box on top of the wooden pier!)
        const xPx = 480 + (i / 21) * 6720;
        const { northShoreY } = getShanghaiShorelineBounds(xPx, 300);
        bx = to3D(xPx);
        bz = to3D(northShoreY - 125 - (i % 3) * 88);
        nx = 0;
        nz = 1;
      } else if (i < 28) {
        const yPx = 1100 + ((i - 22) / 5) * 3200;
        const { eastShoreX } = getShanghaiShorelineBounds(7600, yPx);
        bx = to3D(eastShoreX + 96);
        bz = to3D(yPx);
        nx = -1;
        nz = 0;
      } else {
        const xPx = 1000 + ((i - 28) / 5) * 5600;
        const { southShoreY } = getShanghaiShorelineBounds(xPx, 5200);
        bx = to3D(xPx);
        bz = to3D(southShoreY + 96);
        nx = 0;
        nz = -1;
      }
      const pMat = puffBaseMat.clone();
      pMat.uniforms.uTime = this.sharedWaterUniforms?.uTime || { value: 0 };
      pMat.uniforms.uSunDir = this.sharedWaterUniforms?.uSunDir || { value: new THREE.Vector3(-0.42, 0.72, 0.5).normalize() };
      pMat.uniforms.uPhase.value = i * 0.73;
      pMat.uniforms.uOpacity.value = 0.0;
      const mesh = new THREE.Mesh(puffGeo, pMat);
      mesh.position.set(bx, 0.95, bz);
      mesh.rotation.x = -0.45;
      mesh.userData.skipNormalPass = true;
      mesh.renderOrder = 8;
      this.group.add(mesh);
      this.mistPuffs.push({ mesh, mat: pMat, baseX: bx, baseY: 0.45, baseZ: bz, nx, nz, phase: i * 0.73 });
    }
    puffBaseMat.dispose();
  }

  stampSandFootprint(worldX, worldY, yaw = 0, isWet = false) {
    if (!this.fpInst) return;
    const xM = to3D(worldX);
    const zM = to3D(worldY);
    const stepSide = (this.fpCursor % 2 === 0 ? 1 : -1) * 0.17;
    const ox = -Math.sin(yaw) * stepSide;
    const oz = Math.cos(yaw) * stepSide;

    const slot = this.footprints[this.fpCursor];
    this.fpCursor = (this.fpCursor + 1) % MAX_FOOTPRINTS;
    slot.x = xM + ox;
    slot.z = zM + oz;
    slot.y = sampleBeachHeightM(worldX + ox * PX, worldY + oz * PX) + 0.018;
    slot.yaw = yaw;
    slot.age = 0;
    slot.maxAge = isWet ? 4.5 : 10.5;
    slot.isWet = isWet;
  }

  update(dt, elapsed, engine) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    if (this.oceanMat?.uniforms?.uTime) {
      this.oceanMat.uniforms.uTime.value = elapsed;
    }

    // 1. Live physical buoyancy for moored buoys & sailboats (100% locked to 4-wave Gerstner shoaling sum!)
    for (let i = 0; i < this.floatingProps.length; i++) {
      const f = this.floatingProps[i];
      if (!f.holder) continue;
      const wh = sampleOceanWaveHeight(f.baseX, f.baseZ, elapsed, f.depthM);
      const { dhdx, dhdz } = sampleOceanWaveSlope(f.baseX, f.baseZ, elapsed, f.depthM);
      f.holder.position.y = f.baseY + wh + 0.04;
      const tiltScale = f.isBoat ? 0.78 : 1.15;
      f.holder.rotation.x = Math.max(-0.28, Math.min(0.28, dhdz * tiltScale));
      f.holder.rotation.z = Math.max(-0.28, Math.min(0.28, -dhdx * tiltScale));
      if (f.isBoat) {
        f.holder.rotation.y = f.baseYaw + Math.sin(elapsed * 0.35 + f.phase) * 0.08;
      }
    }

    // 2. Active 3D Pixel Breaking Wave Spray (`浪花`) along crests, coastal rocks & pier pilings
    const p = engine?.player;
    const focusX = engine?.hd2d?.debugCameraOverride
      ? engine.hd2d.debugCameraOverride.targetX
      : (p ? to3D(p.x) : 69);
    const focusZ = engine?.hd2d?.debugCameraOverride
      ? engine.hd2d.debugCameraOverride.targetZ
      : (p ? to3D(p.y) : 12);

    this._sprayTimer -= safeDt;
    if (this._sprayTimer <= 0 && this.sprayEmitters.length > 0) {
      this._sprayTimer = 0.05;
      for (let i = 0; i < this.sprayEmitters.length; i++) {
        const em = this.sprayEmitters[i];
        if (Math.hypot(em.x - focusX, em.z - focusZ) > 78) continue;
        // Time spray bursts to peak with local breaking wave phase!
        const burst = Math.pow(Math.max(0, Math.sin(elapsed * 2.15 + em.phase)), 3.0);
        if (burst < 0.22) continue;
        const count = em.intensity > 1.1 ? 3 : (burst > 0.65 ? 2 : 1);
        for (let k = 0; k < count; k++) {
          const sx = em.x + (Math.random() - 0.5) * em.radius * 1.4;
          const sz = em.z + (Math.random() - 0.5) * em.radius * 0.55;
          const col = k === 0 ? '#FFFFFF' : (k === 1 ? '#D8F5FF' : '#9CE2F8');
          this._spawnSprayDroplet(
            sx,
            0.14 + burst * 0.26,
            sz,
            em.nx * (0.7 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.3,
            (1.6 + Math.random() * 2.1) * (0.75 + burst * 0.55) * em.intensity,
            em.nz * (0.7 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.3,
            col,
            0.9 + burst * 0.55
          );
        }
      }
    }

    let activeSpray = 0;
    for (let i = this.surfSpray.length - 1; i >= 0; i--) {
      const sp = this.surfSpray[i];
      sp.life -= safeDt;
      if (sp.life <= 0) {
        this.surfSpray.splice(i, 1);
        continue;
      }
      sp.vy -= 7.8 * safeDt;
      sp.x += sp.vx * safeDt;
      sp.y += sp.vy * safeDt;
      sp.z += sp.vz * safeDt;
      if (sp.y < 0.02) {
        this.surfSpray.splice(i, 1);
        continue;
      }
      const s = sp.scale * Math.max(0.32, sp.life / sp.maxLife);
      this._sprayDummy.position.set(
        Math.round(sp.x * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY,
        Math.round(sp.y * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY,
        Math.round(sp.z * WORLD_TEXEL_DENSITY) / WORLD_TEXEL_DENSITY
      );
      this._sprayDummy.scale.setScalar(s);
      this._sprayDummy.updateMatrix();
      this.sprayInst.setMatrixAt(activeSpray, this._sprayDummy.matrix);
      this._sprayColor.set(sp.color);
      this.sprayInst.setColorAt(activeSpray, this._sprayColor);
      activeSpray++;
    }
    this._sprayDummy.scale.setScalar(0);
    this._sprayDummy.updateMatrix();
    for (let i = activeSpray; i < MAX_SURF_SPRAY; i++) {
      this.sprayInst.setMatrixAt(i, this._sprayDummy.matrix);
    }
    this.sprayInst.instanceMatrix.needsUpdate = true;
    if (this.sprayInst.instanceColor) this.sprayInst.instanceColor.needsUpdate = true;

    // 3. Animate Drifting Volumetric Sea-Mist Curtains & Low-Lying Surf Puffs
    const steppedT = Math.floor(elapsed * 10) / 10;
    for (let i = 0; i < this.mistCurtains.length; i++) {
      const mc = this.mistCurtains[i];
      mc.mesh.position.x = mc.baseX + Math.sin(elapsed * 0.22 + mc.phase) * mc.driftAmp;
      mc.mesh.position.y = mc.baseY + Math.sin(elapsed * 0.34 + mc.phase * 1.4) * 0.24;
    }
    for (let i = 0; i < this.mistPuffs.length; i++) {
      const mp = this.mistPuffs[i];
      const cyc = (steppedT * 0.22 + mp.phase * 0.17) % 1;
      mp.mesh.position.set(
        mp.baseX + Math.sin(steppedT * 0.9 + mp.phase) * 0.95 + mp.nx * cyc * 1.8,
        mp.baseY + cyc * 1.55,
        mp.baseZ + Math.cos(steppedT * 0.7 + mp.phase) * 0.55 + mp.nz * cyc * 1.8
      );
      const sc = 0.85 + cyc * 1.15;
      mp.mesh.scale.set(sc, sc * 0.82, 1);
      if (mp.mat.uniforms?.uOpacity) {
        mp.mat.uniforms.uOpacity.value = Math.sin(cyc * Math.PI) * 0.36;
      } else {
        mp.mat.opacity = Math.sin(cyc * Math.PI) * 0.26;
      }
    }

    // 4. Interactive Physics Beach Balls (slope roll, granular sand damping, wet-vs-dry bounce & ocean buoyancy!)
    const pxM = p ? to3D(p.x) : -9999;
    const pzM = p ? to3D(p.y) : -9999;
    const pSpd = p ? Math.hypot(p.vx || 0, p.vy || 0) / PX : 0;
    const waterRT = engine?.hd2d?.waterRaytracer || engine?.hd2d?.builder?.waterRaytracer;

    for (let i = 0; i < this.beachBalls.length; i++) {
      const b = this.beachBalls[i];
      if (!b.holder) continue;
      const dx = b.x - pxM;
      const dz = b.z - pzM;
      const d = Math.hypot(dx, dz);
      const kickDist = b.radiusM + (p?.activeMount ? 1.15 : 0.78);
      if (d < kickDist && d > 0.001) {
        const nx = dx / d;
        const nz = dz / d;
        const kickPower = Math.max(3.6, Math.min(9.5, pSpd * 0.9 + 3.2));
        b.vx = nx * kickPower + ((p?.vx || 0) / PX) * 0.35;
        b.vz = nz * kickPower + ((p?.vy || 0) / PX) * 0.35;
        b.vy = Math.max(b.vy, 2.2 + Math.min(2.6, kickPower * 0.25));
      }

      b.x += b.vx * safeDt;
      b.z += b.vz * safeDt;

      if (b.x < -3) { b.x = -3; b.vx = Math.abs(b.vx) * 0.65; }
      if (b.x > to3D(SH_WORLD_W) + 3) { b.x = to3D(SH_WORLD_W) + 3; b.vx = -Math.abs(b.vx) * 0.65; }
      if (b.z < -3) { b.z = -3; b.vz = Math.abs(b.vz) * 0.65; }
      if (b.z > to3D(SH_WORLD_H) + 3) { b.z = to3D(SH_WORLD_H) + 3; b.vz = -Math.abs(b.vz) * 0.65; }

      const c = sampleShanghaiCoastAt(b.x * PX, b.z * PX);
      const swashM = sampleCoastalSwashM(b.x, b.z, elapsed);
      const inSwash = c.distFromShorePx / PX <= swashM;
      const inSea = c.isOcean || inSwash;
      if (c.isOcean) {
        const depthM = Math.max(0.25, -c.distFromShorePx / PX);
        const wh = sampleOceanWaveHeight(b.x, b.z, elapsed, depthM);
        const targetY = 0.04 + wh + b.radiusM * 0.42;
        if (!b.wasInWater && b.vy < -0.5) {
          waterRT?.triggerRipple?.(b.x * PX, b.z * PX, 0.85, { spawnSplash: true, dropletCount: 5 });
        }
        b.vy += (targetY - b.y) * 18.0 * safeDt;
        b.vy *= Math.exp(-3.6 * safeDt);
        b.y += b.vy * safeDt;
        b.vx += c.shoreNormal.nx * 0.62 * safeDt;
        b.vz += c.shoreNormal.ny * 0.62 * safeDt;
        b.vx *= Math.exp(-1.4 * safeDt);
        b.vz *= Math.exp(-1.4 * safeDt);
      } else {
        const beachY = sampleBeachHeightM(b.x * PX, b.z * PX);
        const floorY = beachY + b.radiusM;
        const slope = sampleBeachSlope(b.x * PX, b.z * PX);
        // Real downhill gravity roll along sculpted dunes & foreshore slope!
        b.vx -= slope.dhdx * 9.8 * safeDt;
        b.vz -= slope.dhdz * 9.8 * safeDt;

        b.vy -= 14.5 * safeDt;
        b.y += b.vy * safeDt;
        const bounce = c.isSand ? (inSwash || c.isWetSand ? 0.62 : 0.44) : 0.66;
        if (b.y < floorY) {
          b.y = floorY;
          b.vy = Math.abs(b.vy) > 0.8 ? -b.vy * bounce : 0;
          if (!b.wasInWater && inSwash) {
            waterRT?.triggerRipple?.(b.x * PX, b.z * PX, 0.48, { spawnSplash: true, dropletCount: 3 });
          }
        }
        const damp = c.isSand ? (inSwash || c.isWetSand ? 1.9 : 3.2) : 1.5;
        b.vx *= Math.exp(-damp * safeDt);
        b.vz *= Math.exp(-damp * safeDt);
      }
      b.wasInWater = inSea;

      b.holder.position.set(b.x, b.y, b.z);
      const spd = Math.hypot(b.vx, b.vz);
      if (spd > 0.04) {
        b.spinAxis.set(b.vz / spd, 0, -b.vx / spd);
        b.holder.rotateOnWorldAxis(b.spinAxis, (spd * safeDt) / b.radiusM);
      }
    }

    // 5. Fade out sand footprints — rapidly erased whenever dynamic swash washes over them!
    if (this.fpInst) {
      let dirty = false;
      for (let i = 0; i < MAX_FOOTPRINTS; i++) {
        const fp = this.footprints[i];
        if (fp.age >= fp.maxAge) continue;
        dirty = true;
        const c = sampleShanghaiCoastAt(fp.x * PX, fp.z * PX);
        const swashM = sampleCoastalSwashM(fp.x, fp.z, elapsed);
        const washed = (c.distFromShorePx / PX) <= swashM + 0.12;
        fp.age += safeDt * (washed ? 4.5 : 1.0);
        const fade = Math.max(0, 1 - fp.age / fp.maxAge);
        if (fade <= 0.01) {
          this._fpDummy.scale.set(0, 0, 0);
        } else {
          this._fpDummy.position.set(fp.x, fp.y, fp.z);
          this._fpDummy.rotation.set(0, -fp.yaw, 0);
          this._fpDummy.scale.set(1, 1, 1);
          this._fpColor.set(fp.isWet || washed ? '#634729' : '#B8955B').multiplyScalar(0.55 + fade * 0.45);
          this.fpInst.setColorAt(i, this._fpColor);
        }
        this._fpDummy.updateMatrix();
        this.fpInst.setMatrixAt(i, this._fpDummy.matrix);
      }
      if (dirty) {
        this.fpInst.instanceMatrix.needsUpdate = true;
        if (this.fpInst.instanceColor) this.fpInst.instanceColor.needsUpdate = true;
      }
    }
  }

  dispose() {
    if (this.beachMesh?.geometry) this.beachMesh.geometry.dispose();
    if (this.oceanNearMesh?.geometry) this.oceanNearMesh.geometry.dispose();
    if (this.oceanFarMesh?.geometry) this.oceanFarMesh.geometry.dispose();
    if (this.sandMat) this.sandMat.dispose();
    if (this.oceanMat) this.oceanMat.dispose();
    for (const m of this.mistCurtainMats || []) m?.dispose?.();
    this.mistCurtainMats = [];
    for (const t of this.ownedTextures || []) t?.dispose?.();
    this.ownedTextures = [];
    for (const mp of this.mistPuffs || []) mp.mat?.dispose?.();
    if (this.fpInst) {
      this.fpInst.geometry?.dispose?.();
      this.fpInst.material?.dispose?.();
    }
    if (this.sprayInst) {
      this.sprayInst.geometry?.dispose?.();
      this.sprayInst.material?.dispose?.();
    }
    this.floatingProps = [];
    this.beachBalls = [];
    this.sprayEmitters = [];
    this.surfSpray = [];
  }
}
