/**
 * EnterableBuildings3D — V40 CGA 无重叠拆分语法 (`Müller et al. SIGGRAPH 2006`) + SimCity 模块化建筑组件 + 屋后遮挡自动剖切系统
 *
 * 核心架构升级：
 * 1. 严格不交叠 CGA 纵向/横向分区语法（Zero-Overlap Split Grammar）：
 *    `Lot -> Subdiv("Y"){ Plinth(0..0.18m) | Storefront(0.18..2.36m) | SignBelt(2.38..3.06m) | UpperFloors(3.08m+, 2.04m/层) | Roof }`
 *    - 一楼遮阳棚严格锁定在 `y = 2.22m`；
 *    - 独立 0.68m 高【招牌横梁带 SignBelt (`2.38..3.06m`)】：容纳三色灯带 (`2.38..2.54m`) 与霓虹店招 (`y = 2.77m`)，该区间绝不放置窗户、阳台或空调；
 *    - 二楼及以上每层 `2.04m` 高：阳台栏杆顶高锁定在 `floorBaseY + 0.56m`（严格低于窗台 `floorBaseY + 0.70m`），
 *      外挂空调主机仅安装在侧墙或外侧实心壁柱（`Pier`）上，彻底根除门窗重叠、顶棚压招牌、空调挡窗户等冲突！
 * 2. 新增五大模拟城市/Townscaper 模块化组件：
 *    - `hasArcadeColonnade`（骑楼柱廊）、`hasOrielBayWindow`（三面凸肚飘窗）、`hasMansardDormer`（坡顶阁楼老虎窗）、
 *    - `hasCornerTurret`（街角八角钟塔尖顶）、`hasRooftopGreenhouse`（天台玻璃阳光花房）！
 * 3. 屋后遮挡感知自动剖切（`upperCutawayGroup` + `occluderRect`）：
 *    当主角移动到建筑北侧屋后遮挡区时，自动平滑隐藏该栋建筑 `y >= 2.38m` 的上层与屋顶，完整保留一楼店面地基与门洞，
 *    配合角色/敌人/掉落物 X-Ray 像素剪影，让屋后战斗与寻宝一目了然！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { pixelMat, getAlphaCutoutDepthMaterial } from './PixelArtMaterial3D.d8230da1.js';
import {
  canvasToPixelTexture,
  createBuildingFacadeTextures,
  createMasonrySideTexture,
  createWoodPlankTexture,
  createMetalPixelTexture,
  createCarvedStoneTexture,
  createFabricPixelTexture,
  createNeonSignTexture,
  createAwningTexture,
  createPagodaRoofTexture,
  createPitchedRoofTileTexture,
  createBronzeRuneTexture,
} from './HD2DTextures.8b95352e.js';
import { createCitizenRig } from '../render/CitizenRigFactory.8d2b3d80.js';
import { enrichBuildingWithCgaGrammar } from './ProceduralWorldPCG.1e0901ed.js';
import { batchStaticMeshesInGroup } from './StaticGeometryBatcher3D.a0273846.js';
import { buildModularShanghaiBuildingGroup } from './models/ShanghaiModularAssembler3D.43683493.js';
import { buildSeamlessInteriorColliders } from './models/ShanghaiInteriorFurnisher3D.25e27b7e.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

let _sharedUnitBoxGeo = null;
function getUnitBoxGeo() {
  if (!_sharedUnitBoxGeo) {
    _sharedUnitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    _sharedUnitBoxGeo.userData.sharedGeo = true;
  }
  return _sharedUnitBoxGeo;
}

function addBox(parent, w, h, d, mat, x, y, z, cast = true) {
  const geo = Array.isArray(mat) ? new THREE.BoxGeometry(w, h, d) : getUnitBoxGeo();
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (!Array.isArray(mat)) {
    m.scale.set(w, h, d);
  }
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildEnterableBuildingColliders(buildings = [], sceneId = 'ep01_dragon_king') {
  const obs = [];
  const isShanghaiSeamless = sceneId === 'ep01_dragon_king';
  for (const b of buildings) {
    const x0 = b.x;
    const y0 = b.y || 96;
    const w = b.w || 184;
    const d = b.d || 156;
    if (b.enterable === false) {
      obs.push({
        x: x0 + w * 0.5,
        y: y0 + d * 0.5,
        w,
        h: d,
        invisible: true,
        buildingId: b.id,
        chunkX: b._chunkX,
        chunkY: b._chunkY,
        billboardNorthPad: 14,
      });
      continue;
    }

    if (isShanghaiSeamless) {
      // TRUE HOLLOW 4-wall walk-in perimeter leaving wide 84px South doorway open!
      const wt = 16;
      const doorW = b.doorW || 84;
      const wingW = Math.max(24, (w - doorW) * 0.5);
      // North back wall
      obs.push({ x: x0 + w * 0.5, y: y0 + wt * 0.5, w, h: wt, invisible: true, buildingId: b.id });
      // West side wall
      obs.push({ x: x0 + wt * 0.5, y: y0 + d * 0.5, w: wt, h: d, invisible: true, buildingId: b.id });
      // East side wall
      obs.push({ x: x0 + w - wt * 0.5, y: y0 + d * 0.5, w: wt, h: d, invisible: true, buildingId: b.id });
      // South-Left wing wall
      obs.push({ x: x0 + wingW * 0.5, y: y0 + d - wt * 0.5, w: wingW, h: wt, invisible: true, buildingId: b.id });
      // South-Right wing wall
      obs.push({ x: x0 + w - wingW * 0.5, y: y0 + d - wt * 0.5, w: wingW, h: wt, invisible: true, buildingId: b.id });
      // Matching interior furniture colliders (leaving wide entry aisles!)
      const furnCols = buildSeamlessInteriorColliders(b);
      for (const fc of furnCols) obs.push(fc);
      continue;
    }

    const doorW = b.doorW || 72;
    const wingW = Math.max(24, (w - doorW) * 0.5);

    obs.push({
      x: x0 + w * 0.5,
      y: y0 + (d - 26) * 0.5,
      w,
      h: Math.max(40, d - 26),
      invisible: true,
      buildingId: b.id,
      chunkX: b._chunkX,
      chunkY: b._chunkY,
      billboardNorthPad: 14,
    });
    obs.push({
      x: x0 + wingW * 0.5,
      y: y0 + d - 13,
      w: wingW,
      h: 26,
      invisible: true,
      buildingId: b.id,
      chunkX: b._chunkX,
      chunkY: b._chunkY,
      billboardNorthPad: 14,
    });
    obs.push({
      x: x0 + w - wingW * 0.5,
      y: y0 + d - 13,
      w: wingW,
      h: 26,
      invisible: true,
      buildingId: b.id,
      chunkX: b._chunkX,
      chunkY: b._chunkY,
      billboardNorthPad: 14,
    });
  }
  return obs;
}

const _residentBustCache = new Map();
function getOrBakeUpstairsResidentFrames(seed, sceneId) {
  if (typeof document === 'undefined') return null;
  const key = `${sceneId}_${seed % 10}`;
  if (_residentBustCache.has(key)) return _residentBustCache.get(key);

  const citizen = createCitizenRig((seed % 10) * 11 + 5, { sceneId, role: 'pedestrian' });
  const rig = citizen.rig;
  const frames = [];

  for (const dir of [1, -1]) {
    rig.update(0.08, { vx: 0, vy: 0, facing: dir, windX: 6, windY: 1 });
    const c = document.createElement('canvas');
    c.width = 72;
    c.height = 56;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 72, 50);
      ctx.clip();
      ctx.scale(0.62, 0.62);
      rig.render(ctx, 58, 108, { facing: dir, hitFlash: false, isFever: false });
      ctx.restore();
    }
    const tex = canvasToPixelTexture(c);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.22,
      side: THREE.DoubleSide,
    });
    mat.userData.sharedPixelMat = true;
    const depthMat = getAlphaCutoutDepthMaterial(tex, 0.25);
    frames.push({ mat, depthMat });
  }

  _residentBustCache.set(key, frames);
  return frames;
}

function buildAcCondenserUnit3D(metalMat, darkMat, pipeMat, isRusted = false) {
  const g = new THREE.Group();
  const bodyMat = pixelMat({
    map: createMetalPixelTexture(isRusted ? '#64748B' : '#E2E8F0', '#FFFFFF', isRusted ? '#334155' : '#64748B'),
  });
  addBox(g, 0.64, 0.44, 0.30, bodyMat, 0, 0, 0);
  addBox(g, 0.05, 0.30, 0.34, metalMat, -0.25, -0.14, -0.02);
  addBox(g, 0.05, 0.30, 0.34, metalMat, 0.25, -0.14, -0.02);

  const fanSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 10), darkMat);
  fanSocket.rotation.x = Math.PI * 0.5;
  fanSocket.position.set(-0.09, 0.01, 0.14);
  g.add(fanSocket);

  const fanRotor = new THREE.Group();
  fanRotor.userData.dynamicNode = true;
  fanRotor.position.set(-0.09, 0.01, 0.16);
  const b1 = addBox(fanRotor, 0.24, 0.05, 0.02, metalMat, 0, 0, 0, false);
  const b2 = addBox(fanRotor, 0.05, 0.24, 0.02, metalMat, 0, 0, 0, false);
  b1.castShadow = false;
  b2.castShadow = false;
  g.add(fanRotor);

  addBox(g, 0.14, 0.28, 0.04, darkMat, 0.19, 0.02, 0.14);
  addBox(g, 0.05, 0.62, 0.05, pipeMat, 0.35, -0.24, -0.05);

  g.userData.fanRotor = fanRotor;
  return g;
}

/**
 * Reusable standalone CGA Procedural Modular Building Assembly!
 * Enforces disjoint vertical & horizontal split-grammar bands (0% component overlap)
 * and separates `lowerBaseGroup` (`y < 2.38m`) from `upperCutawayGroup` (`y >= 2.38m`) for rear-building occlusion cutaway!
 */
export function buildCgaModularBuildingGroup(rawSpec, idx = 0, sceneId = 'ep01_dragon_king', hooks = null) {
  const b = rawSpec.cga ? rawSpec : enrichBuildingWithCgaGrammar(rawSpec, 101 + idx * 37, sceneId);
  const cga = b.cga || {};
  const isXianxia = Boolean(b.pagoda) || sceneId === 'ep02_cultivation_sys';
  const isHorror = sceneId === 'ep03_rule_horror';

  const bw = to3D(b.w || 184);
  const bd = to3D(b.d || 156);
  const floors = cga.floors || b.floors || 2;

  // Strictly disjoint CGA Y-Split dimensions:
  // [0.00..0.18m Plinth] -> [0.18..2.36m 1F Storefront] -> [2.38..3.06m SignBelt] -> [3.08m+ UpperFloors (2.04m each)]
  const plinthH = 0.18;
  const floor1TopY = 2.36;
  const signBeltBottomY = 2.38;
  const signBeltH = isXianxia ? 0.56 : 0.68;
  const upperStartY = signBeltBottomY + signBeltH; // 3.06m (Urban/Horror) or 2.94m (Xianxia)
  const upperFloorH = 2.04;
  const bh = upperStartY + (floors - 1) * upperFloorH;

  const cx = b.localOrigin ? 0 : to3D((b.x || 0) + (b.w || 184) * 0.5);
  const cyElev = b.localOrigin ? 0 : to3D(b.elevationPx || 0);
  const cz = b.localOrigin ? 0 : to3D((b.y || 96) + (b.d || 156) * 0.5);
  const doorW = to3D(b.doorW || 72);

  const root = new THREE.Group();
  root.position.set(cx, cyElev, cz);

  const lowerBase = new THREE.Group();
  lowerBase.name = 'BuildingLowerBase';
  const upperCutaway = new THREE.Group();
  upperCutaway.name = 'BuildingUpperCutaway';
  upperCutaway.userData.dynamicNode = true;
  root.add(lowerBase, upperCutaway);

  const stonePlinthMat = pixelMat({
    map: createCarvedStoneTexture(isHorror ? '#334155' : isXianxia ? '#E2E8F0' : '#D6D3CD', '#1E293B', '#F8FAFC'),
  });
  const sideMat = pixelMat({
    map: createMasonrySideTexture(b.sideWall || b.wall || (isXianxia ? '#EFE7D6' : '#CBD5E1')),
  });
  const trimMat = pixelMat({
    map: createWoodPlankTexture(b.trim || (isXianxia ? '#991B1B' : isHorror ? '#1E293B' : '#5C3A21'), '#1E140C', '#B45309'),
  });
  const darkMetalMat = pixelMat({ map: createMetalPixelTexture('#1E293B', '#475569', '#090D16') });
  const lightMetalMat = pixelMat({ map: createMetalPixelTexture('#94A3B8', '#E2E8F0', '#334155') });
  const copperPipeMat = pixelMat({ map: createWoodPlankTexture('#B45309', '#78350F', '#F59E0B') });
  const warmGlowMat = new THREE.MeshBasicMaterial({
    color: isHorror ? '#22D3EE' : isXianxia ? '#FEF08A' : '#FDE68A',
  });
  const glassGreenhouseMat = new THREE.MeshBasicMaterial({
    color: '#BAE6FD',
    transparent: true,
    opacity: 0.42,
  });

  // ==================== CGA BAND 0: STEPPED STONE / WHITE-JADE FOUNDATION PLINTH (0..0.18m) ====================
  addBox(lowerBase, bw + 0.30, plinthH, bd + 0.30, stonePlinthMat, 0, plinthH * 0.5, 0);
  addBox(lowerBase, doorW + 0.48, 0.10, 0.48, stonePlinthMat, 0, 0.05, bd * 0.5 + 0.28);

  if (cga.hasJadeCourtyardApron && isXianxia) {
    const lotusCapMat = new THREE.MeshBasicMaterial({ color: '#5EEAD4' });
    for (const sx of [-1, 1]) {
      const lx = sx * (doorW * 0.5 + 0.32);
      addBox(lowerBase, 0.22, 0.54, 0.22, stonePlinthMat, lx, 0.28, bd * 0.5 + 0.40);
      addBox(lowerBase, 0.14, 0.14, 0.14, lotusCapMat, lx, 0.60, bd * 0.5 + 0.40, false);
    }
  }

  // ==================== CGA BAND 1: 1F STOREFRONT / QILOU ARCADE COLONNADE (0.18..2.36m) ====================
  const hasArcade = Boolean(cga.hasArcadeColonnade) && !isXianxia;
  const recessionZ = hasArcade ? 0.44 : 0.0;
  const wingW = Math.max(0.65, (bw - doorW) * 0.5);
  const { map: wingMap, emissiveMap: wingEm } = createBuildingFacadeTextures(b, sceneId, 'wing');
  const wingFrontMat = pixelMat({
    map: wingMap,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: wingEm,
    emissiveIntensity: 0.78,
  });

  const f1BodyH = floor1TopY - plinthH;
  const coreD = bd - 0.52;
  addBox(lowerBase, bw, f1BodyH, coreD - recessionZ * 0.5, sideMat, 0, plinthH + f1BodyH * 0.5, -0.26 - recessionZ * 0.25);
  const frontZ1F = bd * 0.5 - 0.26 - recessionZ;
  addBox(lowerBase, wingW, f1BodyH, 0.52, [sideMat, sideMat, trimMat, trimMat, wingFrontMat, sideMat], -bw * 0.5 + wingW * 0.5, plinthH + f1BodyH * 0.5, frontZ1F);
  addBox(lowerBase, wingW, f1BodyH, 0.52, [sideMat, sideMat, trimMat, trimMat, wingFrontMat, sideMat], bw * 0.5 - wingW * 0.5, plinthH + f1BodyH * 0.5, frontZ1F);

  // Doorway frame & warm interior portal
  addBox(lowerBase, doorW + 0.16, f1BodyH - 0.16, 0.12, trimMat, 0, plinthH + (f1BodyH - 0.16) * 0.5, frontZ1F - 0.22);
  const portalGlow = new THREE.Mesh(new THREE.PlaneGeometry(doorW - 0.18, f1BodyH - 0.30), warmGlowMat);
  portalGlow.position.set(0, plinthH + (f1BodyH - 0.30) * 0.5, frontZ1F - 0.14);
  lowerBase.add(portalGlow);
  for (const dx of [-doorW * 0.48, doorW * 0.48]) {
    addBox(lowerBase, 0.14, f1BodyH - 0.06, 0.18, trimMat, dx, plinthH + (f1BodyH - 0.06) * 0.5, frontZ1F - 0.10);
  }

  // Modular Component A: Qilou / Shophouse Street-Edge Arcade Colonnade (`骑楼柱廊`)!
  if (hasArcade) {
    const colPositions = [-bw * 0.47, -doorW * 0.55, doorW * 0.55, bw * 0.47];
    for (const px of colPositions) {
      addBox(lowerBase, 0.28, 0.26, 0.28, stonePlinthMat, px, plinthH + 0.13, bd * 0.5 - 0.04);
      addBox(lowerBase, 0.20, f1BodyH - 0.36, 0.20, sideMat, px, plinthH + 0.26 + (f1BodyH - 0.36) * 0.5, bd * 0.5 - 0.04);
      // Arcade arch spandrel bracket at column top
      addBox(lowerBase, 0.34, 0.14, 0.24, stonePlinthMat, px, floor1TopY - 0.07, bd * 0.5 - 0.04);
    }
  }

  if (cga.hasNorenCurtain) {
    const norenCol = b.awning || '#1E3A8A';
    const norenMat = pixelMat({ map: createFabricPixelTexture(norenCol, '#F8FAFC', '#0F172A') });
    for (let flap = -1; flap <= 1; flap++) {
      addBox(lowerBase, (doorW - 0.28) / 3.3, 0.44, 0.06, norenMat, flap * ((doorW - 0.24) / 3.1), floor1TopY - 0.38, frontZ1F + 0.08);
    }
  }

  // Awning strictly locked at `y = 2.20m` (below the 2.38m SignBelt!) — skipped when Qilou arcade already shelters the sidewalk!
  const catWaypoints = [];
  const awningY = 2.20;
  if (!isXianxia && !hasArcade) {
    const awnMat = pixelMat({ map: createAwningTexture(b.awning || '#DC2626', '#F8FAFC') });
    const awn = addBox(lowerBase, bw - 0.20, 0.12, 0.86, awnMat, 0, awningY, bd * 0.5 + 0.38);
    awn.rotation.x = 0.22;
    catWaypoints.push({ x: cx - bw * 0.22, y: cz + bd * 0.5 + 0.30, yM: awningY + 0.08 });
  }

  // Side-wall 1F AC condenser (never on front storefront!)
  if (!isXianxia && ((cga.acCount || 1) >= 2 || idx % 2 === 0)) {
    const acSide = buildAcCondenserUnit3D(lightMetalMat, darkMetalMat, copperPipeMat, isHorror);
    acSide.rotation.y = Math.PI * 0.5;
    acSide.position.set(bw * 0.5 + 0.17, 1.24, 0.32);
    lowerBase.add(acSide);
    if (hooks?.acFans) hooks.acFans.push(acSide.userData.fanRotor);
    catWaypoints.unshift({ x: cx + bw * 0.5 + 0.17, y: cz + 0.32, yM: 1.48 });
  }

  if (cga.hasLanterns) {
    const lantCol = isXianxia ? '#F59E0B' : '#EF4444';
    const lantMat = new THREE.MeshBasicMaterial({ color: lantCol });
    for (const side of [-1, 1]) {
      const lg = new THREE.Group();
      lg.userData.dynamicNode = true;
      lg.position.set(side * (bw * 0.43), 2.02, bd * 0.5 + (isXianxia ? 0.36 : (hasArcade ? 0.14 : 0.64)));
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.30, 8), lantMat);
      body.position.y = -0.18;
      const cap = addBox(lg, 0.18, 0.05, 0.18, darkMetalMat, 0, -0.03, 0, false);
      cap.castShadow = false;
      lg.add(body);
      lowerBase.add(lg);
      if (hooks?.lanternNodes) hooks.lanternNodes.push({ mesh: lg, phase: idx * 1.3 + side });
    }
  }

  // ==================== CGA BAND 2: DEDICATED SIGNBOARD & FASCIA TRANSOM BELT (2.38..3.06m) ====================
  // Upper building volume (`y >= 2.38m`) lives inside `upperCutaway` so rear-building occlusion cutaway reveals behind the house!
  const upperBodyH = bh - signBeltBottomY;
  const { map: upMap, emissiveMap: upEm } = createBuildingFacadeTextures(b, sceneId, 'upper');
  const upFrontMat = pixelMat({
    map: upMap,
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: upEm,
    emissiveIntensity: isHorror ? 0.85 : 0.72,
  });

  addBox(upperCutaway, bw, upperBodyH, coreD, sideMat, 0, signBeltBottomY + upperBodyH * 0.5, -0.26);
  addBox(upperCutaway, bw, upperBodyH, 0.52, [sideMat, sideMat, trimMat, trimMat, upFrontMat, sideMat], 0, signBeltBottomY + upperBodyH * 0.5, bd * 0.5 - 0.26);

  // Crisp cornice moldings framing the SignBelt bottom (`2.38m`) and top (`upperStartY`)
  addBox(upperCutaway, bw + 0.18, 0.10, bd + 0.16, trimMat, 0, signBeltBottomY + 0.03, 0);
  addBox(upperCutaway, bw + 0.20, 0.10, bd + 0.18, stonePlinthMat, 0, upperStartY - 0.03, 0);

  if (cga.hasTriStripeFascia && !isXianxia && !isHorror) {
    // Tri-Stripe fascia sits cleanly at the lower strip of SignBelt (`2.42..2.57m`), never colliding with the sign!
    const fasciaZ = bd * 0.5 + 0.08;
    addBox(upperCutaway, bw + 0.14, 0.05, 0.18, new THREE.MeshBasicMaterial({ color: '#16A34A' }), 0, 2.54, fasciaZ, false);
    addBox(upperCutaway, bw + 0.14, 0.05, 0.18, new THREE.MeshBasicMaterial({ color: '#F97316' }), 0, 2.48, fasciaZ, false);
    addBox(upperCutaway, bw + 0.14, 0.05, 0.18, new THREE.MeshBasicMaterial({ color: '#DC2626' }), 0, 2.42, fasciaZ, false);
  }

  if (b.sign) {
    const signTex = createNeonSignTexture(b.sign, b.signBg, b.signFg, false);
    const sw = Math.min(bw - 0.28, 3.95);
    const signH = isXianxia ? 0.48 : 0.46;
    const signY = isXianxia
      ? (signBeltBottomY + signBeltH * 0.52)
      : (cga.hasTriStripeFascia ? 2.81 : 2.74);
    const signZ = bd * 0.5 + (isXianxia ? 0.44 : 0.15);
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(sw, signH, 0.14), new THREE.MeshBasicMaterial({ map: signTex }));
    signMesh.position.set(0, signY, signZ);
    signMesh.rotation.x = -0.06;
    upperCutaway.add(signMesh);
  }

  // Side-projecting vertical neon blade mounted strictly on outer left wall (`x = -bw*0.5 - 0.16`)
  if (b.blade && !isXianxia) {
    const bladeTex = createNeonSignTexture(b.blade, b.signBg, b.signFg, true);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.56, 0.58), new THREE.MeshBasicMaterial({ map: bladeTex }));
    blade.position.set(-bw * 0.5 - 0.16, upperStartY + 1.05, bd * 0.5 - 0.12);
    upperCutaway.add(blade);
  }

  // ==================== CGA BAND 3..N: UPPER FACADE BAYS, ORIEL WINDOWS, BALCONIES & DEDICATED AC PIER ====================
  const bayCount = cga.bayCount || 2;
  // Reserve right outer masonry pier (`x = +bw*0.38`) for front AC condenser when `acCount >= 1`, keeping windows 100% unobstructed!
  const hasFrontAcPier = !isXianxia && (cga.acCount || 0) >= 1;
  const baySpanLeft = -bw * 0.30;
  const baySpanRight = hasFrontAcPier ? (bw * 0.14) : (bw * 0.30);
  let residentWindowAnchor = null;

  if (!isXianxia) {
    addBox(upperCutaway, 0.08, upperBodyH, 0.08, darkMetalMat, bw * 0.5 - 0.07, signBeltBottomY + upperBodyH * 0.5, bd * 0.5 + 0.03);
  }

  for (let f = 1; f < floors; f++) {
    const floorBaseY = upperStartY + (f - 1) * upperFloorH;
    // Window center strictly at `floorBaseY + 1.20m` (height 0.88m => sill at `floorBaseY + 0.76m`, well above 0.56m balcony railing!)
    const fy = floorBaseY + 1.20;

    if (f > 1) {
      addBox(upperCutaway, bw + 0.12, 0.08, bd + 0.10, stonePlinthMat, 0, floorBaseY, 0);
    }

    for (let bay = 0; bay < bayCount; bay++) {
      const u = bayCount === 1 ? 0.5 : (bay / (bayCount - 1));
      const bx = baySpanLeft + u * (baySpanRight - baySpanLeft);
      const isOpenResidentBay = (f === 1 && bay === 0 && cga.hasResidentPeeking && hooks);
      const useOriel = Boolean(cga.hasOrielBayWindow) && !isXianxia && !isOpenResidentBay && (f === floors - 1) && (bay === bayCount - 1);

      if (useOriel) {
        // Modular Component B: 3-Facet Projecting Oriel Bay Window (`三面凸肚飘窗`)!
        const orielCol = isHorror ? '#22D3EE' : '#FEF08A';
        addBox(upperCutaway, 0.96, 0.12, 0.34, stonePlinthMat, bx, fy - 0.48, bd * 0.5 + 0.15);
        addBox(upperCutaway, 0.88, 0.86, 0.28, trimMat, bx, fy, bd * 0.5 + 0.14);
        const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.70), new THREE.MeshBasicMaterial({ color: orielCol }));
        frontGlass.position.set(bx, fy, bd * 0.5 + 0.29);
        upperCutaway.add(frontGlass);
        for (const sideS of [-1, 1]) {
          const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.70), new THREE.MeshBasicMaterial({ color: orielCol }));
          sideGlass.position.set(bx + sideS * 0.45, fy, bd * 0.5 + 0.15);
          sideGlass.rotation.y = sideS * Math.PI * 0.5;
          upperCutaway.add(sideGlass);
        }
        // Sloped copper/slate mini-roof cap over oriel window
        addBox(upperCutaway, 1.02, 0.12, 0.36, darkMetalMat, bx, fy + 0.49, bd * 0.5 + 0.16);
        continue;
      }

      addBox(upperCutaway, 0.94, 0.88, 0.12, trimMat, bx, fy, bd * 0.5 + 0.04);
      addBox(upperCutaway, 1.04, 0.09, 0.20, stonePlinthMat, bx, fy - 0.46, bd * 0.5 + 0.08);

      if (isOpenResidentBay) {
        const darkOpen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.70), new THREE.MeshBasicMaterial({ color: '#1E1916' }));
        darkOpen.position.set(bx, fy + 0.01, bd * 0.5 + 0.11);
        upperCutaway.add(darkOpen);
        const shutter = addBox(upperCutaway, 0.36, 0.76, 0.05, trimMat, bx - 0.50, fy + 0.01, bd * 0.5 + 0.15);
        shutter.rotation.y = -0.35;
        residentWindowAnchor = { lx: bx, ly: fy - 0.06, lz: bd * 0.5 + 0.22 };
      } else {
        const winColor = isHorror
          ? (((bay + f) % 3 === 0) ? '#F43F5E' : ((bay + f) % 2 === 1 ? '#0F172A' : '#22D3EE'))
          : '#FEF08A';
        const pane = new THREE.Mesh(
          new THREE.PlaneGeometry(0.76, 0.70),
          new THREE.MeshBasicMaterial({ color: winColor })
        );
        pane.position.set(bx, fy + 0.01, bd * 0.5 + 0.11);
        upperCutaway.add(pane);
        // Crisp 3D pixel window muntin crossbars!
        addBox(upperCutaway, 0.05, 0.70, 0.03, trimMat, bx, fy + 0.01, bd * 0.5 + 0.12, false);
        addBox(upperCutaway, 0.76, 0.05, 0.03, trimMat, bx, fy + 0.01, bd * 0.5 + 0.12, false);
      }

      if (cga.hasBoardedWindows && isHorror && !isOpenResidentBay && ((bay + f + idx) % 2 === 0)) {
        const p1 = addBox(upperCutaway, 0.96, 0.10, 0.05, copperPipeMat, bx, fy + 0.01, bd * 0.5 + 0.16);
        p1.rotation.z = 0.42;
        const p2 = addBox(upperCutaway, 0.96, 0.10, 0.05, copperPipeMat, bx, fy + 0.01, bd * 0.5 + 0.19);
        p2.rotation.z = -0.38;
      } else if (cga.hasBurglarCages && !isOpenResidentBay) {
        addBox(upperCutaway, 0.98, 0.05, 0.22, darkMetalMat, bx, fy + 0.42, bd * 0.5 + 0.14);
        addBox(upperCutaway, 0.98, 0.05, 0.22, darkMetalMat, bx, fy - 0.41, bd * 0.5 + 0.14);
        for (let bar = -2; bar <= 2; bar++) {
          addBox(upperCutaway, 0.04, 0.82, 0.04, darkMetalMat, bx + bar * 0.19, fy, bd * 0.5 + 0.24);
        }
      }
    }
  }

  // Dedicated Front Solid-Pier 2F AC Condenser (`x = +bw*0.38`, strictly outside window bays & above SignBelt!)
  if (hasFrontAcPier) {
    const ac2F = buildAcCondenserUnit3D(lightMetalMat, darkMetalMat, copperPipeMat, isHorror);
    const ac2X = bw * 0.37;
    const ac2Y = upperStartY + 0.62;
    ac2F.position.set(ac2X, ac2Y, bd * 0.5 + 0.16);
    upperCutaway.add(ac2F);
    if (hooks?.acFans) hooks.acFans.push(ac2F.userData.fanRotor);
    catWaypoints.push({ x: cx + ac2X, y: cz + bd * 0.5 + 0.16, yM: ac2Y + 0.24 });
  }

  if (cga.hasFireEscape && isHorror && floors >= 3) {
    const sideX = -bw * 0.5 - 0.34;
    for (let f = 1; f < floors; f++) {
      const ly = upperStartY + (f - 1) * upperFloorH + 0.08;
      addBox(upperCutaway, 0.64, 0.08, 1.56, darkMetalMat, sideX, ly, 0.15);
      addBox(upperCutaway, 0.06, 0.52, 1.56, darkMetalMat, sideX - 0.29, ly + 0.28, 0.15);
      const flight = addBox(upperCutaway, 0.36, 0.08, 2.05, darkMetalMat, sideX - 0.04, ly - upperFloorH * 0.48, 0.15);
      flight.rotation.x = (f % 2 === 0 ? 1 : -1) * 0.68;
    }
  }

  if (cga.hasClinicCross) {
    const crossGlow = new THREE.MeshBasicMaterial({ color: '#22D3EE' });
    const crossX = bw * 0.5 + 0.22;
    const crossY = upperStartY + 1.10;
    addBox(upperCutaway, 0.40, 0.68, 0.68, darkMetalMat, crossX, crossY, bd * 0.28);
    addBox(upperCutaway, 0.44, 0.50, 0.16, crossGlow, crossX, crossY, bd * 0.28, false);
    addBox(upperCutaway, 0.44, 0.16, 0.50, crossGlow, crossX, crossY, bd * 0.28, false);
  }

  // 2F Balcony strictly positioned in `[upperStartY + 0.04m .. upperStartY + 0.56m]` (zero collision with SignBelt below or Windows above!)
  if (isXianxia) {
    const railTop = upperStartY + 0.54;
    addBox(upperCutaway, bw + 0.34, 0.10, 0.42, trimMat, 0, upperStartY + 0.05, bd * 0.5 + 0.20);
    addBox(upperCutaway, bw + 0.30, 0.08, 0.08, trimMat, 0, railTop, bd * 0.5 + 0.38);
    for (let px = -bw * 0.46; px <= bw * 0.46 + 0.01; px += 0.68) {
      addBox(upperCutaway, 0.07, 0.46, 0.07, trimMat, px, upperStartY + 0.29, bd * 0.5 + 0.38);
    }
  } else if (cga.hasBalcony2F) {
    const maxBalRight = hasFrontAcPier ? (bw * 0.18) : (bw * 0.36);
    const balLeft = -bw * 0.42;
    const balW = Math.max(1.45, maxBalRight - balLeft);
    const balX = (balLeft + maxBalRight) * 0.5;
    const railTop = upperStartY + 0.54;

    addBox(upperCutaway, balW, 0.10, 0.46, trimMat, balX, upperStartY + 0.05, bd * 0.5 + 0.23);
    addBox(upperCutaway, balW, 0.07, 0.07, trimMat, balX, railTop, bd * 0.5 + 0.43);
    for (let px = -balW * 0.46; px <= balW * 0.46 + 0.01; px += 0.34) {
      addBox(upperCutaway, 0.05, 0.46, 0.05, trimMat, balX + px, upperStartY + 0.29, bd * 0.5 + 0.43);
    }
    if (cga.hasCornerWrapBalcony) {
      addBox(upperCutaway, 0.40, 0.10, 1.35, trimMat, -bw * 0.5 - 0.18, upperStartY + 0.05, bd * 0.5 - 0.55);
      addBox(upperCutaway, 0.07, 0.48, 1.35, lightMetalMat, -bw * 0.5 - 0.34, upperStartY + 0.30, bd * 0.5 - 0.55);
    }
    if (cga.hasFlowerPlanter) {
      const foliageMat = pixelMat({ color: '#16A34A' });
      addBox(upperCutaway, 0.78, 0.16, 0.18, trimMat, balX, upperStartY + 0.42, bd * 0.5 + 0.52);
      addBox(upperCutaway, 0.72, 0.14, 0.14, foliageMat, balX, upperStartY + 0.54, bd * 0.5 + 0.52);
      for (const fx of [-0.22, 0, 0.22]) {
        addBox(
          upperCutaway, 0.09, 0.09, 0.09,
          new THREE.MeshBasicMaterial({ color: fx === 0 ? '#FACC15' : '#FB7185' }),
          balX + fx, upperStartY + 0.63, bd * 0.5 + 0.54, false
        );
      }
    }
  } else if (cga.hasLaundryRack) {
    addBox(upperCutaway, 1.25, 0.05, 0.05, lightMetalMat, -0.15, upperStartY + 0.48, bd * 0.5 + 0.34);
    const shirt1 = addBox(upperCutaway, 0.30, 0.36, 0.04, pixelMat({ color: '#E2E8F0' }), -0.38, upperStartY + 0.28, bd * 0.5 + 0.34);
    const shirt2 = addBox(upperCutaway, 0.28, 0.34, 0.04, pixelMat({ color: '#FB7185' }), 0.08, upperStartY + 0.29, bd * 0.5 + 0.34);
    shirt1.userData.dynamicNode = true;
    shirt2.userData.dynamicNode = true;
    if (hooks?.lanternNodes) {
      hooks.lanternNodes.push({ mesh: shirt1, phase: idx * 0.8 }, { mesh: shirt2, phase: idx * 0.8 + 1.2 });
    }
  }

  // ==================== CGA BAND TOP: ROOF GRAMMAR + DORMERS + CORNER TURRETS + GREENHOUSES ====================
  let roofPerchYM = bh + 0.45;
  if (isXianxia) {
    for (const px of [-bw * 0.48, bw * 0.48]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, f1BodyH, 8), trimMat);
      col.position.set(px, plinthH + f1BodyH * 0.5, bd * 0.5 + 0.05);
      col.castShadow = true;
      lowerBase.add(col);
    }
    const pRoofMat = pixelMat({ map: createPagodaRoofTexture(b.roof || '#0D9488', '#5EEAD4') });
    const goldFinialMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });

    addBox(upperCutaway, bw + 0.88, 0.24, bd + 0.84, pRoofMat, 0, signBeltBottomY + 0.04, 0.04);
    catWaypoints.push({ x: cx - bw * 0.32, y: cz + bd * 0.5 + 0.36, yM: signBeltBottomY + 0.18 });

    const tiers = cga.roofStyle === 'pagoda_3tier' ? 2 : 1;
    for (let t = 0; t < tiers; t++) {
      const sc = 1 - t * 0.30;
      const ty = bh + t * 1.05;
      addBox(upperCutaway, (bw + 1.08) * sc, 0.32, (bd + 0.98) * sc, pRoofMat, 0, ty + 0.16, 0);
      const pyramid = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(bw, bd) * 0.68 * sc, 0.92, 4),
        pRoofMat
      );
      pyramid.rotation.y = Math.PI * 0.25;
      pyramid.scale.set((bw + 0.6) / Math.max(bw, bd), 1, (bd + 0.6) / Math.max(bw, bd));
      pyramid.position.set(0, ty + 0.72, 0);
      pyramid.castShadow = true;
      upperCutaway.add(pyramid);

      for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const horn = addBox(
          upperCutaway, 0.28, 0.18, 0.28, pRoofMat,
          ex * ((bw + 1.04) * 0.5 * sc), ty + 0.34, ez * ((bd + 0.94) * 0.5 * sc)
        );
        horn.rotation.z = -ex * 0.32;
        addBox(
          upperCutaway, 0.10, 0.16, 0.10, goldFinialMat,
          ex * ((bw + 1.02) * 0.5 * sc), ty - 0.06, ez * ((bd + 0.92) * 0.5 * sc), false
        );
      }
      roofPerchYM = ty + 1.18;
    }

    if (cga.roofStyle === 'pagoda_3tier') {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 6), goldFinialMat);
      spire.position.set(0, roofPerchYM + 0.35, 0);
      upperCutaway.add(spire);
    } else {
      addBox(upperCutaway, bw * 0.66, 0.20, 0.22, pRoofMat, 0, roofPerchYM - 0.05, 0);
      for (const rx of [-bw * 0.33, bw * 0.33]) {
        addBox(upperCutaway, 0.18, 0.32, 0.24, goldFinialMat, rx, roofPerchYM + 0.12, 0, false);
      }
    }

    if (cga.hasLeanToForge) {
      const wingX = bw * 0.5 + 0.72;
      addBox(lowerBase, 1.38, 0.16, bd * 0.76, stonePlinthMat, wingX, 0.08, 0.1);
      addBox(lowerBase, 1.48, 0.24, bd * 0.82, pRoofMat, wingX, 2.08, 0.1);
      for (const pz of [-bd * 0.32, bd * 0.38]) {
        addBox(lowerBase, 0.14, 1.95, 0.14, trimMat, wingX + 0.56, 1.05, pz);
      }
      const { map: brzMap, emissiveMap: brzEm } = createBronzeRuneTexture('#7C2D12', '#F97316');
      const hearthMat = pixelMat({ map: brzMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: brzEm, emissiveIntensity: 0.9 });
      addBox(lowerBase, 0.86, 1.18, 0.86, hearthMat, wingX + 0.12, 0.72, -0.25);
      addBox(upperCutaway, 0.36, 1.45, 0.36, stonePlinthMat, wingX + 0.20, 2.55, -0.25);
    }
  } else if (cga.roofStyle === 'ceramic_pitched') {
    const tileMat = pixelMat({
      map: createPitchedRoofTileTexture('#334155', '#475569', '#1E293B'),
    });
    addBox(upperCutaway, bw + 0.32, 0.22, bd + 0.34, darkMetalMat, 0, bh + 0.11, 0);
    const slopeH = 1.12;
    const roofCone = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, slopeH, 4), tileMat);
    roofCone.rotation.y = Math.PI * 0.25;
    roofCone.scale.set((bw + 0.44) / Math.max(bw, bd), 1, (bd + 0.44) / Math.max(bw, bd));
    roofCone.position.set(0, bh + 0.22 + slopeH * 0.5, 0);
    roofCone.castShadow = true;
    upperCutaway.add(roofCone);
    addBox(upperCutaway, bw * 0.72, 0.18, 0.22, darkMetalMat, 0, bh + 0.22 + slopeH - 0.04, 0);
    roofPerchYM = bh + 0.22 + slopeH + 0.06;

    // Modular Component C: Mansard Roof Dormer Window (`阁楼老虎窗`)!
    if (cga.hasMansardDormer) {
      const dormerX = -bw * 0.18;
      const dormerY = bh + 0.62;
      const dormerZ = bd * 0.30;
      addBox(upperCutaway, 0.86, 0.74, 0.76, sideMat, dormerX, dormerY, dormerZ);
      const dRoof = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.44, 4), tileMat);
      dRoof.rotation.y = Math.PI * 0.25;
      dRoof.position.set(dormerX, dormerY + 0.56, dormerZ);
      upperCutaway.add(dRoof);
      const dPane = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.48), new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
      dPane.position.set(dormerX, dormerY - 0.02, dormerZ + 0.39);
      upperCutaway.add(dPane);
    }

    if (cga.hasWaterTank) {
      addBox(upperCutaway, 0.76, 0.42, 0.76, darkMetalMat, bw * 0.24, bh + 0.54, -bd * 0.18);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.84, 10), lightMetalMat);
      tank.position.set(bw * 0.24, bh + 1.15, -bd * 0.18);
      tank.castShadow = true;
      upperCutaway.add(tank);
    }
  } else {
    addBox(upperCutaway, bw + 0.20, 0.22, bd + 0.20, stonePlinthMat, 0, bh + 0.11, 0);
    addBox(upperCutaway, bw + 0.22, 0.38, 0.16, sideMat, 0, bh + 0.38, bd * 0.5 + 0.02);
    addBox(upperCutaway, bw + 0.22, 0.38, 0.16, sideMat, 0, bh + 0.38, -bd * 0.5 - 0.02);
    addBox(upperCutaway, 0.16, 0.38, bd, sideMat, -bw * 0.5 - 0.02, bh + 0.38, 0);
    addBox(upperCutaway, 0.16, 0.38, bd, sideMat, bw * 0.5 + 0.02, bh + 0.38, 0);
    roofPerchYM = bh + 0.58;

    addBox(upperCutaway, 1.38, 1.32, 1.28, sideMat, -bw * 0.22, bh + 0.78, -bd * 0.14);
    addBox(upperCutaway, 1.48, 0.12, 1.38, stonePlinthMat, -bw * 0.22, bh + 1.48, -bd * 0.14);
    addBox(upperCutaway, 0.48, 0.92, 0.08, darkMetalMat, -bw * 0.22, bh + 0.60, -bd * 0.14 + 0.65);

    // Modular Component D: Rooftop Sunlit Glass Greenhouse Conservatory (`天台玻璃阳光花房`)!
    if (cga.hasRooftopGreenhouse && !isHorror) {
      const ghX = bw * 0.20;
      const ghZ = bd * 0.14;
      addBox(upperCutaway, 1.56, 0.16, 1.18, trimMat, ghX, bh + 0.30, ghZ);
      const ghGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.96, 1.10), glassGreenhouseMat);
      ghGlass.position.set(ghX, bh + 0.86, ghZ);
      ghGlass.userData.skipNormalPass = true;
      upperCutaway.add(ghGlass);
      // Frame ribs & lush green pixel plants inside conservatory
      for (const rx of [-0.72, 0, 0.72]) {
        addBox(upperCutaway, 0.06, 1.02, 1.14, lightMetalMat, ghX + rx, bh + 0.86, ghZ, false);
      }
      addBox(upperCutaway, 1.12, 0.34, 0.68, pixelMat({ color: '#16A34A' }), ghX, bh + 0.54, ghZ, false);
      addBox(upperCutaway, 0.44, 0.18, 0.40, new THREE.MeshBasicMaterial({ color: '#FACC15' }), ghX - 0.2, bh + 0.76, ghZ + 0.1, false);
    } else if (cga.hasWaterTank) {
      const tankMat = isHorror ? darkMetalMat : lightMetalMat;
      addBox(upperCutaway, 0.72, 0.36, 0.72, darkMetalMat, bw * 0.24, bh + 0.38, -bd * 0.15);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.86, 10), tankMat);
      tank.position.set(bw * 0.24, bh + 0.98, -bd * 0.15);
      tank.castShadow = true;
      upperCutaway.add(tank);
    }

    if (cga.hasRoofClothesline && !isHorror && !cga.hasRooftopGreenhouse) {
      const lineZ = bd * 0.24;
      addBox(upperCutaway, 0.07, 1.05, 0.07, lightMetalMat, 0.22, bh + 0.72, lineZ);
      addBox(upperCutaway, 0.07, 1.05, 0.07, lightMetalMat, bw * 0.42, bh + 0.72, lineZ);
      addBox(upperCutaway, bw * 0.42 - 0.18, 0.04, 0.04, darkMetalMat, (0.22 + bw * 0.42) * 0.5, bh + 1.18, lineZ, false);
      const clothColors = ['#F8FAFC', '#7DD3FC', '#FDE047', '#FDA4AF'];
      for (let ci = 0; ci < 3; ci++) {
        const clothX = 0.42 + ci * ((bw * 0.42 - 0.52) / 2.2);
        const cloth = addBox(
          upperCutaway, 0.36, 0.48, 0.04,
          pixelMat({ color: clothColors[(idx + ci) % clothColors.length] }),
          clothX, bh + 0.92, lineZ, false
        );
        cloth.userData.dynamicNode = true;
        if (hooks?.lanternNodes) hooks.lanternNodes.push({ mesh: cloth, phase: idx * 0.9 + ci * 1.1 });
      }
    }
  }

  // Modular Component E: Octagonal Corner Turret & Conical Spire (`街角八角塔楼`, SimCity / European Corner Lot!)
  if (cga.hasCornerTurret && !isXianxia) {
    const tx = bw * 0.46;
    const tz = bd * 0.42;
    const turretH = upperBodyH + 0.88;
    const turretBody = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, turretH, 8), sideMat);
    turretBody.position.set(tx, signBeltBottomY + turretH * 0.5, tz);
    turretBody.castShadow = true;
    turretBody.receiveShadow = true;
    upperCutaway.add(turretBody);

    const turretRing = new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.70, 0.14, 8), stonePlinthMat);
    turretRing.position.set(tx, signBeltBottomY + turretH, tz);
    upperCutaway.add(turretRing);

    const spireCol = isHorror ? '#1E1B4B' : '#0F766E';
    const spireMat = pixelMat({ map: createPitchedRoofTileTexture(spireCol, isHorror ? '#4C1D95' : '#2DD4BF', '#090D16') });
    const turretSpire = new THREE.Mesh(new THREE.ConeGeometry(0.74, 1.35, 8), spireMat);
    turretSpire.position.set(tx, signBeltBottomY + turretH + 0.72, tz);
    turretSpire.castShadow = true;
    upperCutaway.add(turretSpire);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: '#FACC15' }));
    finial.position.set(tx, signBeltBottomY + turretH + 1.44, tz);
    upperCutaway.add(finial);
  }

  if (residentWindowAnchor && hooks?.peekingResidents) {
    const frames = getOrBakeUpstairsResidentFrames(cga.residentSeed || (idx * 17 + 3), sceneId);
    if (frames) {
      const resPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.80), frames[0].mat);
      resPlane.customDepthMaterial = frames[0].depthMat;
      resPlane.rotation.x = -0.35;
      resPlane.position.set(residentWindowAnchor.lx, residentWindowAnchor.ly, residentWindowAnchor.lz);
      resPlane.userData.dynamicNode = true;
      upperCutaway.add(resPlane);

      hooks.peekingResidents.push({
        mesh: resPlane,
        frames,
        baseX: residentWindowAnchor.lx,
        baseY: residentWindowAnchor.ly,
        baseZ: residentWindowAnchor.lz,
        worldX: (b.x || 0) + (b.w || 184) * 0.5 + residentWindowAnchor.lx * PX_PER_UNIT,
        worldY: (b.y || 96) + (b.d || 156),
        phase: idx * 1.9,
        peekState: 1.0,
        buildingSign: b.sign || '街坊',
      });
    }
  }

  if (hooks && !b.localOrigin) {
    catWaypoints.push({
      x: cx + bw * 0.12,
      y: cz + bd * 0.5 + 0.04,
      yM: isXianxia ? (signBeltBottomY + 0.20) : roofPerchYM,
    });
    if (catWaypoints.length >= 2 && hooks.catElevatedPaths) {
      hooks.catElevatedPaths.push({
        buildingId: b.id,
        points: catWaypoints.map((pt) => ({
          x: pt.x * PX_PER_UNIT,
          y: pt.y * PX_PER_UNIT,
          yM: cyElev + pt.yM,
        })),
      });
    }
    if (hooks.eaveBirdPerches) {
      hooks.eaveBirdPerches.push(
        { kind: 'eave', x: (cx - bw * 0.30) * PX_PER_UNIT, y: (cz + bd * 0.5) * PX_PER_UNIT, yM: cyElev + roofPerchYM },
        { kind: 'eave', x: (cx + bw * 0.26) * PX_PER_UNIT, y: (cz + bd * 0.5) * PX_PER_UNIT, yM: cyElev + roofPerchYM }
      );
    }
  }

  // Batch `lowerBase` and `upperCutaway` independently so rear-building cutaway toggles in O(1) with zero draw-call bloat!
  batchStaticMeshesInGroup(lowerBase);
  batchStaticMeshesInGroup(upperCutaway);

  const x0 = b.x || 0;
  const y0 = b.y || 96;
  const wPx = b.w || 184;
  const dPx = b.d || 156;
  const doorWPx = b.doorW || 72;
  // Oblique camera (`camH ~22.2m, camBack ~23.8m`) projects a roof of height `bh` northward by ~`bh * 1.04` meters (`bh * 33` px)
  const rearShadowPx = Math.round((bh + 1.1) * 32);

  return {
    spec: b,
    root,
    lowerBase,
    upperCutaway,
    isCutawayActive: false,
    occluderRect: {
      minX: x0 - 20,
      maxX: x0 + wPx + 20,
      minY: y0 - rearShadowPx,
      maxY: y0 + dPx - 18,
    },
    doorTrigger: {
      x0: x0 + (wPx - doorWPx) * 0.5 + 4,
      x1: x0 + (wPx + doorWPx) * 0.5 - 4,
      y0: y0 + dPx - 36,
      y1: y0 + dPx + 10,
      exitX: x0 + wPx * 0.5,
      exitY: y0 + dPx + 34,
    },
  };
}

export class EnterableBuildingManager3D {
  constructor() {
    this.buildings = [];
    this.landmarkOccluders = [];
    this.acFans = [];
    this.lanternNodes = [];
    this.peekingResidents = [];
    this.catElevatedPaths = [];
    this.eaveBirdPerches = [];
    this.activeSeamlessBuilding = null;
  }

  clear() {
    this.buildings = [];
    this.landmarkOccluders = [];
    this.acFans = [];
    this.lanternNodes = [];
    this.peekingResidents = [];
    this.catElevatedPaths = [];
    this.eaveBirdPerches = [];
    this.activeSeamlessBuilding = null;
  }

  registerLandmarkOccluders(occluders = []) {
    this.landmarkOccluders = occluders || [];
  }

  triggerBuildingImpact(wx, wy, radiusPx = 180) {
    for (let i = 0; i < this.buildings.length; i++) {
      const entry = this.buildings[i];
      if (!entry.root.visible) continue;
      const b = entry.spec;
      const cx = (b.x || 0) + (b.w || 192) * 0.5;
      const cy = (b.y || 96) + (b.d || 160) * 0.5;
      if (Math.hypot(wx - cx, wy - cy) <= radiusPx + Math.max(b.w || 192, b.d || 160) * 0.55) {
        entry.hitShakeTimer = 0.22;
      }
    }
  }

  buildAll(worldGroup, buildingSpecs = [], sceneId = 'ep01_dragon_king') {
    this.clear();
    buildingSpecs.forEach((b, idx) => {
      const entry = this.addBuildingToGroup(worldGroup, b, idx, sceneId);
      return entry;
    });
  }

  addBuildingToGroup(targetGroup, b, idx = 0, sceneId = 'ep01_dragon_king') {
    const entry = sceneId === 'ep01_dragon_king'
      ? buildModularShanghaiBuildingGroup(b, idx, this)
      : buildCgaModularBuildingGroup(b, idx, sceneId, this);
    targetGroup.add(entry.root);
    this.buildings.push(entry);
    return entry;
  }

  /**
   * Returns true if world coordinate `(wx, wy)` is currently hidden behind any visible 3D building OR hero landmark!
   */
  isPointOccludedByBuilding(wx, wy) {
    for (let i = 0; i < this.buildings.length; i++) {
      const entry = this.buildings[i];
      if (!entry.root.visible || entry.isCollapsed) continue;
      const r = entry.occluderRect;
      if (wx >= r.minX && wx <= r.maxX && wy >= r.minY && wy <= r.maxY) {
        return true;
      }
    }
    for (let i = 0; i < this.landmarkOccluders.length; i++) {
      const r = this.landmarkOccluders[i];
      if (wx >= r.minX && wx <= r.maxX && wy >= r.minY && wy <= r.maxY) {
        return true;
      }
    }
    return false;
  }

  checkDoorEntry(playerX, playerY, playerVy = 0) {
    if (playerVy > 35) return null;
    for (let i = 0; i < this.buildings.length; i++) {
      const entry = this.buildings[i];
      if (!entry.root.visible || entry.isCollapsed || !entry.doorTrigger) continue;
      const dt = entry.doorTrigger;
      if (
        playerX >= dt.x0 &&
        playerX <= dt.x1 &&
        playerY >= dt.y0 &&
        playerY <= dt.y1
      ) {
        return {
          spec: entry.spec,
          returnX: dt.exitX,
          returnY: dt.exitY,
        };
      }
    }
    return null;
  }

  updateLivingBuildings(dt, elapsed, engine) {
    const stepT = Math.floor(elapsed * 12) / 12;
    for (let i = 0; i < this.acFans.length; i++) {
      this.acFans[i].rotation.z = elapsed * (8.5 + (i % 3) * 1.5);
    }
    for (const ln of this.lanternNodes) {
      ln.mesh.rotation.z = Math.sin(stepT * 2.4 + ln.phase) * 0.08;
    }

    const px = engine?.player?.x ?? -9999;
    const py = engine?.player?.y ?? -9999;
    const lockedTarget = engine?.player?.lockedTarget;

    // 1. Rear-Building Occlusion Cutaway + Frustum Visibility Culling + Seamless Interior Peel + Hit-Shake
    const hd = engine?.hd2d;
    const isAerialOverview = Boolean(hd?.debugCameraOverride) || ((hd?._activeCamHeightM || 24.4) > 38.0);
    const camX3 = hd?.camTarget ? hd.camTarget.x : to3D(px);
    const camZ3 = hd?.camTarget ? hd.camTarget.z : to3D(py);
    const isShanghaiSeamless = engine?._sceneBaseId?.() === 'ep01_dragon_king';
    let nextActiveSeamless = null;

    for (let i = 0; i < this.buildings.length; i++) {
      const entry = this.buildings[i];
      const bx3 = entry.baseRootX ?? entry.root.position.x;
      const bz3 = entry.baseRootZ ?? entry.root.position.z;
      const inViewWindow = isAerialOverview || (Math.abs(bx3 - camX3) <= 44.0 && Math.abs(bz3 - camZ3) <= 38.0);
      if (entry.root.visible !== inViewWindow) {
        entry.root.visible = inViewWindow;
      }
      if (!inViewWindow || entry.isCollapsed) continue;
      if (entry.hitShakeTimer > 0) {
        entry.hitShakeTimer = Math.max(0, entry.hitShakeTimer - dt);
        const amp = (entry.hitShakeTimer / 0.22) * 0.09;
        entry.root.position.x = (entry.baseRootX ?? entry.root.position.x) + Math.sin(elapsed * 58 + i) * amp;
        entry.root.position.z = (entry.baseRootZ ?? entry.root.position.z) + Math.cos(elapsed * 47 + i) * amp * 0.6;
      } else if (entry.baseRootX !== undefined) {
        entry.root.position.x = entry.baseRootX;
        entry.root.position.z = entry.baseRootZ;
      }

      // Lazy-hydrate nearby building interiors so window peeks & walk-ins are instant!
      if (isShanghaiSeamless && entry.ensureInteriorHydrated && entry.interiorBounds) {
        const ib = entry.interiorBounds;
        const distPx = Math.hypot(px - ib.cx, py - ib.cy);
        if (distPx < 980) {
          entry.ensureInteriorHydrated();
        }
        if (entry.interiorDetailGroup) {
          entry.interiorDetailGroup.visible = distPx < 1200 || (entry.seamlessBlend || 0) > 0.05;
        }
      }

      if (!entry.upperCutaway) continue;
      if (isAerialOverview) {
        entry.isCutawayActive = false;
        entry.seamlessBlend = 0;
        entry.upperCutaway.visible = true;
        entry.upperCutaway.position.y = 0;
        if (entry.southFrontWall) {
          entry.southFrontWall.visible = true;
          entry.southFrontWall.scale.y = 1.0;
        }
        continue;
      }

      // Check if player is seamlessly inside this building (or stepping across doorway threshold!)
      let playerInsideThis = false;
      if (isShanghaiSeamless && entry.interiorBounds) {
        const ib = entry.interiorBounds;
        const inRoom = px >= ib.x0 && px <= ib.x1 && py >= ib.y0 && py <= ib.y1;
        const inDoor = Math.abs(px - ib.doorX) <= ib.doorW * 0.56 && py >= ib.doorY - 28 && py <= ib.doorY + 12;
        if (inRoom || inDoor) {
          playerInsideThis = true;
          nextActiveSeamless = entry;
        }
      }

      if (isShanghaiSeamless && entry.southFrontWall) {
        const targetBlend = playerInsideThis ? 1.0 : 0.0;
        entry.seamlessBlend = (entry.seamlessBlend || 0) + (targetBlend - (entry.seamlessBlend || 0)) * Math.min(1, dt * 7.8);
        const sb = entry.seamlessBlend;
        // Smooth peel of south front wall when inside
        entry.southFrontWall.scale.y = Math.max(0.06, 1.0 - sb * 1.15);
        entry.southFrontWall.visible = sb < 0.72;
        // Check normal rear-building cutaway when NOT inside
        if (playerInsideThis || sb > 0.08) {
          entry.upperCutaway.position.y = sb * 1.25;
          entry.upperCutaway.visible = sb < 0.36;
          entry.isCutawayActive = true;
          continue;
        }
        entry.upperCutaway.position.y = 0;
      }

      const r = entry.occluderRect;
      const pad = entry.isCutawayActive ? 12 : 0;
      let shouldCut = (
        px >= r.minX - pad &&
        px <= r.maxX + pad &&
        py >= r.minY - pad &&
        py <= r.maxY + pad
      );
      if (!shouldCut && lockedTarget && lockedTarget.hp > 0) {
        shouldCut = (
          lockedTarget.x >= r.minX &&
          lockedTarget.x <= r.maxX &&
          lockedTarget.y >= r.minY &&
          lockedTarget.y <= r.maxY &&
          Math.hypot(lockedTarget.x - px, lockedTarget.y - py) < 280
        );
      }
      entry.isCutawayActive = shouldCut;
      entry.upperCutaway.visible = !shouldCut;
    }

    if (isShanghaiSeamless && nextActiveSeamless !== this.activeSeamlessBuilding) {
      this.activeSeamlessBuilding = nextActiveSeamless;
      if (nextActiveSeamless) {
        if (engine?.player?.activeMount && typeof engine.toggleMount === 'function') {
          engine.toggleMount();
        }
        engine?.onEnterOrExitBuilding?.(nextActiveSeamless.spec, { seamless: true });
      } else {
        engine?.onEnterOrExitBuilding?.(null, { seamless: true });
      }
    }

    const inCombat = (engine?.enemies || []).some((e) => e.hp > 0 && Math.hypot(e.x - px, e.y - py) < 360);

    for (const res of this.peekingResidents) {
      const distPlayer = Math.hypot(px - res.worldX, py - res.worldY);
      const cycle = (elapsed * 0.45 + res.phase) % 6.0;
      const shouldPeek = distPlayer < 280 || cycle < 4.3;
      const targetVis = shouldPeek ? 1.0 : 0.0;
      res.peekState += (targetVis - res.peekState) * Math.min(1, dt * 6.0);

      res.mesh.visible = res.peekState > 0.08;
      if (!res.mesh.visible) continue;

      const lookRight = distPlayer < 280 ? (px >= res.worldX) : (Math.sin(stepT * 1.1 + res.phase) >= 0);
      const fr = lookRight ? res.frames[0] : res.frames[1];
      if (res.mesh.material !== fr.mat) {
        res.mesh.material = fr.mat;
        res.mesh.customDepthMaterial = fr.depthMat;
      }
      const bob = inCombat && distPlayer < 320
        ? Math.abs(Math.sin(stepT * 8.0 + res.phase)) * 0.08
        : Math.sin(stepT * 2.2 + res.phase) * 0.03;
      res.mesh.position.set(
        res.baseX + Math.sin(stepT * 1.4 + res.phase) * 0.06,
        res.baseY - (1 - res.peekState) * 0.32 + bob,
        res.baseZ - (1 - res.peekState) * 0.14
      );
    }
  }
}
