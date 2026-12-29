/**
 * WaterGeometryBuilder3D — 3D 物理水池、步入式浅滩阶梯岸线、建筑倒影包围盒与多级物理瀑布网格构建器
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { pixelMat } from '../PixelArtMaterial3D.d8230da1.js';
import { resolveArchedBridgeSpec } from '../MountainPeaks3D.5eb08efc.js';
import { getRibbonPolygonPoints, isNearBridgeGap, sampleShanghaiCoastAt, sampleEstuaryBlendAt } from '../../data/shanghaiGeography.3c838d1e.js';
import {
  createCarvedStoneTexture,
  createMasonrySideTexture,
  createMetalPixelTexture,
  createPixelSmokePuffTexture,
  createVolumetricCloudMistTexture,
  createTyndallShaftTexture,
} from '../HD2DTextures.8b95352e.js';
import {
  PX_PER_UNIT,
  MAX_REFLECT_BOXES,
  WATER_STYLE_PRESETS,
  to3DX,
  to3DZ,
} from './WaterShaders3D.83d787ae.js';

export function initReflectorBoxes(blueprint, sceneId) {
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

  // Register tall Mini Shanghai Hero Landmarks so their warm amber & magenta lights shimmer in the Huangpu River!
  if (sceneId === 'ep01_dragon_king') {
    const shReflect = [
      { x: 5600, y: 1980, hw: 4.2, hd: 4.2, h: 24, col: '#EC4899', glow: 0.95, prio: 30 },
      { x: 6780, y: 1230, hw: 3.6, hd: 3.6, h: 28, col: '#7DD3FC', glow: 0.80, prio: 28 },
      { x: 6800, y: 2030, hw: 3.4, hd: 3.4, h: 25, col: '#60A5FA', glow: 0.78, prio: 26 },
      { x: 6240, y: 2290, hw: 3.2, hd: 3.2, h: 21, col: '#FCD34D', glow: 0.82, prio: 26 },
      { x: 3590, y: 1920, hw: 3.6, hd: 3.4, h: 13, col: '#FBBF24', glow: 0.88, prio: 27 },
      { x: 3530, y: 2780, hw: 3.6, hd: 3.4, h: 12, col: '#FDE68A', glow: 0.86, prio: 27 },
      { x: 2670, y: 3910, hw: 2.8, hd: 2.8, h: 7.5, col: '#FB923C', glow: 0.88, prio: 26 },
    ];
    for (const r of shReflect) {
      const cx = to3DX(r.x);
      const cz = to3DZ(r.y);
      const c = new THREE.Color(r.col);
      candidates.push({
        minX: cx - r.hw, minY: 0, minZ: cz - r.hd,
        maxX: cx + r.hw, maxY: r.h, maxZ: cz + r.hd,
        r: c.r, g: c.g, b: c.b, glow: r.glow,
        cx, cz, priority: r.prio,
      });
    }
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
    if (inf.kind === 'arched_bridge' || inf.kind === 'bridge' || inf.kind === 'grand_archway' || inf.kind === 'archway') {
      const cx = to3DX(inf.x);
      const cz = to3DZ(inf.y);
      let hw = ((inf.w || 180) / PX_PER_UNIT) * 0.5;
      let hd = ((inf.d || 120) / PX_PER_UNIT) * 0.5;
      if (inf.kind === 'arched_bridge' || inf.kind === 'bridge') {
        const bSpec = resolveArchedBridgeSpec(inf);
        hw = bSpec.halfX / PX_PER_UNIT;
        hd = bSpec.halfY / PX_PER_UNIT;
      }
      const hM = (inf.kind === 'archway' || inf.kind === 'grand_archway') ? 5.2 : 1.35;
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


export function buildWaterPools(blueprint, sceneId) {
  const rawPools = blueprint?.waterPools3D || [];
  if (!rawPools.length) return;

  const bridges = (blueprint?.infrastructure3D || [])
    .filter((inf) => inf.kind === 'arched_bridge' || inf.kind === 'bridge')
    .map((br) => ({
      bx: to3DX(br.x),
      bz: to3DZ(br.y),
      spec: resolveArchedBridgeSpec(br),
    }));

  for (const wp of rawPools) {
    if (wp.kind === 'spline_river' && Array.isArray(wp.centerline) && wp.centerline.length >= 2) {
      buildSplineRiverPool.call(this, wp, sceneId);
      continue;
    }
    if (wp.kind === 'poly_pond' && Array.isArray(wp.polygon) && wp.polygon.length >= 3) {
      buildPolyPondPool.call(this, wp, sceneId);
      continue;
    }
    const styleKey = wp.style || (
      (sceneId === 'ep02_cultivation_sys' || sceneId === 'ep02_xianxia_sect') ? 'jade_spring' :
      (sceneId === 'ep03_rule_horror' || sceneId === 'ep03_horror_rule') ? 'blood_moat' : 'urban_mirror'
    );
    const preset = WATER_STYLE_PRESETS[styleKey] || WATER_STYLE_PRESETS.urban_mirror;
    const depthM = wp.depthM || 1.08;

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

    // Submerged shallow wading shelf along pool perimeter (visualizes walkable wading step -> deep swim basin!)
    const shelfMat = pixelMat({
      map: createCarvedStoneTexture(preset.curbBase, preset.curbDark, preset.curbHi, 2, 1),
    });
    const shelfW = Math.min(0.82, Math.min(wM, dM) * 0.22);
    if (shelfW >= 0.35) {
      const addShelf = (sx, sz, sw, sd) => {
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), shelfMat);
        sh.rotation.x = -Math.PI * 0.5;
        sh.position.set(sx, surfaceY - 0.14, sz);
        poolGroup.add(sh);
      };
      addShelf(cx, z0 + shelfW * 0.5, wM, shelfW);
      addShelf(cx, z0 + dM - shelfW * 0.5, wM, shelfW);
      if (dM > shelfW * 2.2) {
        addShelf(x0 + shelfW * 0.5, cz, shelfW, dM - shelfW * 2);
        addShelf(x0 + wM - shelfW * 0.5, cz, shelfW, dM - shelfW * 2);
      }
    }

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
      const curbThick = 0.30;
      const curbH = 0.06;

      const addCurbSegment = (sx, sz, sw, sd) => {
        if (sw <= 0.15 || sd <= 0.15) return;
        for (const br of bridges) {
          const bw = (br.spec.halfX / PX_PER_UNIT) + 0.35;
          const bd = (br.spec.halfY / PX_PER_UNIT) + 0.35;
          if (Math.abs(sx - br.bx) < bw + sw * 0.35 && Math.abs(sz - br.bz) < bd + sd * 0.35) {
            return;
          }
        }
        if (wp.waterfallImpact) {
          const wx = to3DX(wp.waterfallImpact.x);
          const wz = to3DZ(wp.waterfallImpact.y);
          if (Math.abs(sx - wx) < 2.6 && Math.abs(sz - wz) < 1.8) return;
        }
        const m = new THREE.Mesh(new THREE.BoxGeometry(sw, curbH, sd), curbMat);
        m.position.set(sx, surfaceY - 0.005, sz);
        m.receiveShadow = true;
        poolGroup.add(m);
      };

      const segsX = Math.max(1, Math.round(wM / 4.8));
      for (let i = 0; i < segsX; i++) {
        const sw = wM / segsX;
        const sx = x0 + sw * (i + 0.5);
        addCurbSegment(sx, z0 - curbThick * 0.4, sw, curbThick);
        addCurbSegment(sx, z0 + dM + curbThick * 0.4, sw, curbThick);
      }
      const segsZ = Math.max(1, Math.round(dM / 4.8));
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

function buildSplineRiverPool(wp, sceneId) {
  const styleKey = wp.style || 'urban_mirror';
  const preset = WATER_STYLE_PRESETS[styleKey] || WATER_STYLE_PRESETS.urban_mirror;
  const depthM = wp.depthM || 1.5;
  const halfW = wp.halfWidthPx || 180;
  const isShanghai = sceneId === 'ep01_dragon_king';
  const surfaceY = (wp.elevationPx || 0) / PX_PER_UNIT + (isShanghai ? 0.10 : 0.045);
  const ribbon = getRibbonPolygonPoints(wp.centerline, halfW, wp.samplesPerSeg || 8);
  const n = ribbon.centerPts.length;

  const poolGroup = new THREE.Group();
  poolGroup.name = `WaterRiver_${wp.id || 'river'}`;

  // Build 4-strip smooth ribbon BufferGeometry (leftEdge -> leftInner -> rightInner -> rightEdge)
  const positions = [];
  const uvs = [];
  const edgeDists = [];
  const estuaryTs = [];
  const bedPositions = [];
  const indices = [];
  const bedIndices = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const shelfM = Math.min(1.25, (halfW / PX_PER_UNIT) * 0.28);

  for (let i = 0; i < n; i++) {
    const c = ribbon.centerPts[i];
    const nm = ribbon.normals[i];
    const fOffs = [
      { d: halfW, ed: 0.0 },
      { d: halfW - shelfM * PX_PER_M_SAFE, ed: shelfM },
      { d: -(halfW - shelfM * PX_PER_M_SAFE), ed: shelfM },
      { d: -halfW, ed: 0.0 },
    ];
    for (let s = 0; s < 4; s++) {
      const px = c.x + nm.x * fOffs[s].d;
      const py = c.y + nm.y * fOffs[s].d;
      const wx = to3DX(px);
      const wz = to3DZ(py);
      const estT = isShanghai ? sampleEstuaryBlendAt(px, py) : 0.0;
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wz < minZ) minZ = wz;
      if (wz > maxZ) maxZ = wz;
      positions.push(wx, surfaceY, wz);
      bedPositions.push(wx, surfaceY - depthM * 0.55 - estT * 0.95, wz);
      uvs.push(s / 3, i / Math.max(1, n - 1));
      edgeDists.push(fOffs[s].ed);
      estuaryTs.push(estT);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    const b0 = i * 4;
    const b1 = (i + 1) * 4;
    for (let s = 0; s < 3; s++) {
      const i00 = b0 + s, i01 = b0 + s + 1, i10 = b1 + s, i11 = b1 + s + 1;
      // Compute upward (+Y) facing winding cleanly
      const ax = positions[i01 * 3] - positions[i00 * 3];
      const az = positions[i01 * 3 + 2] - positions[i00 * 3 + 2];
      const bx = positions[i10 * 3] - positions[i00 * 3];
      const bz = positions[i10 * 3 + 2] - positions[i00 * 3 + 2];
      const crossY = az * bx - ax * bz;
      if (crossY >= 0) {
        indices.push(i00, i01, i11, i00, i11, i10);
        if (!(estuaryTs[i00] >= 0.85 && estuaryTs[i01] >= 0.85 && estuaryTs[i11] >= 0.85)) bedIndices.push(i00, i01, i11);
        if (!(estuaryTs[i00] >= 0.85 && estuaryTs[i11] >= 0.85 && estuaryTs[i10] >= 0.85)) bedIndices.push(i00, i11, i10);
      } else {
        indices.push(i00, i11, i01, i00, i10, i11);
        if (!(estuaryTs[i00] >= 0.85 && estuaryTs[i11] >= 0.85 && estuaryTs[i01] >= 0.85)) bedIndices.push(i00, i11, i01);
        if (!(estuaryTs[i00] >= 0.85 && estuaryTs[i10] >= 0.85 && estuaryTs[i11] >= 0.85)) bedIndices.push(i00, i10, i11);
      }
    }
  }

  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  waterGeo.setAttribute('aEdgeDist', new THREE.Float32BufferAttribute(edgeDists, 1));
  waterGeo.setAttribute('aEstuaryT', new THREE.Float32BufferAttribute(estuaryTs, 1));
  waterGeo.setIndex(indices);
  waterGeo.computeVertexNormals();

  const boundsVec = new THREE.Vector4(minX, minZ, maxX, maxZ);
  const waterMat = this._createPoolShaderMaterial(preset, boundsVec, depthM, true, isShanghai);
  waterMat.side = THREE.DoubleSide;
  this.materials.push(waterMat);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.userData.skipNormalPass = true;
  waterMesh.renderOrder = 4;
  poolGroup.add(waterMesh);

  // Dark river bed underneath (submerged & trimmed cleanly before open sea!)
  const bedGeo = new THREE.BufferGeometry();
  bedGeo.setAttribute('position', new THREE.Float32BufferAttribute(bedPositions, 3));
  bedGeo.setIndex(bedIndices);
  bedGeo.computeVertexNormals();
  const bedMesh = new THREE.Mesh(bedGeo, pixelMat({ color: '#091522' }));
  poolGroup.add(bedMesh);

  // Curved carved granite embankment coping curbs along both banks (breaking cleanly at bridges & coast!)
  if (wp.hasCurb !== false) {
    const curbMat = pixelMat({ map: createCarvedStoneTexture(preset.curbBase, preset.curbDark, preset.curbHi, 2, 1) });
    const dummy = new THREE.Object3D();
    const curbList = [];
    for (const bank of [ribbon.leftBank, ribbon.rightBank]) {
      for (let i = 0; i < bank.length - 1; i++) {
        const a = bank[i], b = bank[i + 1];
        const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
        if (isNearBridgeGap(mx, my, 8) || isNearBridgeGap(a.x, a.y, 2) || isNearBridgeGap(b.x, b.y, 2)) continue;
        if (isShanghai && (
          sampleShanghaiCoastAt(mx, my).distFromShorePx < 48 ||
          sampleShanghaiCoastAt(a.x, a.y).distFromShorePx < 36 ||
          sampleShanghaiCoastAt(b.x, b.y).distFromShorePx < 36
        )) continue;
        const lenM = Math.hypot(b.x - a.x, b.y - a.y) / PX_PER_UNIT + 0.14;
        const yaw = -Math.atan2(b.y - a.y, b.x - a.x);
        curbList.push({ x: to3DX(mx), z: to3DZ(my), lenM, yaw });
      }
    }
    if (curbList.length) {
      const cInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.14, 0.34), curbMat, curbList.length);
      cInst.receiveShadow = true;
      curbList.forEach((c, idx) => {
        dummy.position.set(c.x, surfaceY + 0.03, c.z);
        dummy.rotation.set(0, c.yaw, 0);
        dummy.scale.set(c.lenM, 1, 1);
        dummy.updateMatrix();
        cInst.setMatrixAt(idx, dummy.matrix);
      });
      cInst.instanceMatrix.needsUpdate = true;
      poolGroup.add(cInst);
    }
  }

  this.group.add(poolGroup);
  this.pools.push({
    ...wp,
    x0: minX, z0: minZ, wM: maxX - minX, dM: maxZ - minZ, surfaceY,
    foamHex: preset.foam,
  });
}

const PX_PER_M_SAFE = PX_PER_UNIT;

function buildPolyPondPool(wp, sceneId) {
  const styleKey = wp.style || 'park_pond';
  const preset = WATER_STYLE_PRESETS[styleKey] || WATER_STYLE_PRESETS.park_pond;
  const depthM = wp.depthM || 1.05;
  const surfaceY = (wp.elevationPx || 0) / PX_PER_UNIT + 0.14;
  const poly = wp.polygon;

  const poolGroup = new THREE.Group();
  poolGroup.name = `WaterPond_${wp.id || 'pond'}`;

  let cx = 0, cy = 0;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of poly) {
    cx += p.x;
    cy += p.y;
    const wx = to3DX(p.x), wz = to3DZ(p.y);
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
    if (wz < minZ) minZ = wz;
    if (wz > maxZ) maxZ = wz;
  }
  cx /= poly.length;
  cy /= poly.length;

  // Fan triangulation from centroid gives clean shallow-to-deep radial `aEdgeDist`!
  const positions = [to3DX(cx), surfaceY, to3DZ(cy)];
  const bedPositions = [to3DX(cx), surfaceY - depthM * 0.55, to3DZ(cy)];
  const uvs = [0.5, 0.5];
  const edgeDists = [2.6];
  for (const p of poly) {
    positions.push(to3DX(p.x), surfaceY, to3DZ(p.y));
    bedPositions.push(to3DX(p.x), surfaceY - depthM * 0.55, to3DZ(p.y));
    uvs.push(0.5 + (p.x - cx) / 700, 0.5 + (p.y - cy) / 500);
    edgeDists.push(0.0);
  }
  const indices = [];
  for (let i = 0; i < poly.length; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % poly.length);
    const ax = positions[a * 3] - positions[0], az = positions[a * 3 + 2] - positions[2];
    const bx = positions[b * 3] - positions[0], bz = positions[b * 3 + 2] - positions[2];
    if (az * bx - ax * bz >= 0) indices.push(0, a, b);
    else indices.push(0, b, a);
  }

  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  waterGeo.setAttribute('aEdgeDist', new THREE.Float32BufferAttribute(edgeDists, 1));
  waterGeo.setIndex(indices);
  waterGeo.computeVertexNormals();

  const boundsVec = new THREE.Vector4(minX, minZ, maxX, maxZ);
  const waterMat = this._createPoolShaderMaterial(preset, boundsVec, depthM, true);
  waterMat.side = THREE.DoubleSide;
  this.materials.push(waterMat);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.userData.skipNormalPass = true;
  waterMesh.renderOrder = 4;
  poolGroup.add(waterMesh);

  // Carved blue-stone pond coping ring (subdivided to open cleanly at Jiuqu Bridge N/S landings!)
  const curbMat = pixelMat({ map: createCarvedStoneTexture(preset.curbBase, preset.curbDark, preset.curbHi, 2, 1) });
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const totalLen = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(totalLen / 36));
    const yaw = -Math.atan2(b.y - a.y, b.x - a.x);
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const p0x = a.x + (b.x - a.x) * t0;
      const p0y = a.y + (b.y - a.y) * t0;
      const p1x = a.x + (b.x - a.x) * t1;
      const p1y = a.y + (b.y - a.y) * t1;
      const mxPx = (p0x + p1x) * 0.5;
      const myPx = (p0y + p1y) * 0.5;
      if (isNearBridgeGap(mxPx, myPx, 8)) continue;
      const lenM = Math.hypot(p1x - p0x, p1y - p0y) / PX_PER_UNIT + 0.08;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(lenM, 0.14, 0.32), curbMat);
      curb.position.set(to3DX(mxPx), surfaceY + 0.02, to3DZ(myPx));
      curb.rotation.y = yaw;
      curb.receiveShadow = true;
      poolGroup.add(curb);
    }
  }

  const padMat = pixelMat({ color: '#1F6A4A' });
  const padMatAlt = pixelMat({ color: '#2B8059' });
  const flowerMat = pixelMat({ color: '#F9A8D4', emissive: new THREE.Color('#EC4899'), emissiveIntensity: 0.52 });
  const lotusSpots = [
    [2240, 3960, 0.42, true], [2295, 3890, 0.32, false], [2380, 3835, 0.38, true],
    [2475, 3815, 0.44, true], [2610, 3825, 0.34, false], [2720, 3875, 0.42, true],
    [2805, 3945, 0.36, true], [2830, 4050, 0.40, false], [2790, 4155, 0.44, true],
    [2705, 4225, 0.36, true], [2595, 4255, 0.42, false], [2460, 4248, 0.38, true],
    [2340, 4210, 0.44, true], [2245, 4135, 0.34, false], [2215, 4045, 0.36, true],
    [2675, 4120, 0.32, false],
  ];
  lotusSpots.forEach(([px, py, rad, hasFlower], k) => {
    const lotus = new THREE.Group();
    lotus.position.set(to3DX(px), surfaceY + 0.025, to3DZ(py));
    lotus.add(new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.035, 10), k % 2 === 0 ? padMat : padMatAlt));
    if (hasFlower) {
      const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), flowerMat);
      bloom.position.y = 0.11;
      lotus.add(bloom);
    }
    poolGroup.add(lotus);
    this.lotusNodes.push({ node: lotus, baseY: surfaceY + 0.025, phase: k * 1.15 });
  });

  this.group.add(poolGroup);
  this.pools.push({
    ...wp,
    x0: minX, z0: minZ, wM: maxX - minX, dM: maxZ - minZ, surfaceY,
    foamHex: preset.foam,
  });
}

/**
 * Builds all 3D Physical Ray-Traced Waterfalls (from elevated mountain peaks AND standalone park rockeries),
 * complete with upper physical feeder pools, boulder-split physical fluid curtains, high-density splash droplet
 * emitters, and billowing 3D pixel volumetric mist + Tyndall sunbeams!
 */
export function buildPhysicalWaterfalls(blueprint, sceneId) {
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

