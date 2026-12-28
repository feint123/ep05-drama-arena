/**
 * WaterGeometryBuilder3D — 3D 物理水池、建筑倒影包围盒与多级物理瀑布网格构建器
 */
import * as THREE from '../../../vendor/three.module.76dea815.js';
import { pixelMat } from '../PixelArtMaterial3D.18ff8549.js';
import {
  createCarvedStoneTexture,
  createMasonrySideTexture,
  createMetalPixelTexture,
  createPixelSmokePuffTexture,
  createVolumetricCloudMistTexture,
  createTyndallShaftTexture,
} from '../HD2DTextures.e67b1d15.js';
import {
  PX_PER_UNIT,
  MAX_REFLECT_BOXES,
  WATER_STYLE_PRESETS,
  to3DX,
  to3DZ,
} from './WaterShaders3D.e8278db8.js';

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


export function buildWaterPools(blueprint, sceneId) {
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

