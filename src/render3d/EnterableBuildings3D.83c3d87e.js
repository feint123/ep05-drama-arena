/**
 * EnterableBuildings3D — V34 Nano Banana 三视图驱动 · CGA 形状语法紧凑型 3D 像素建筑与生动建筑微生态系统
 *
 * 核心升级（严格对标 Nano Banana 3 张建筑与地形 Blockbench 参考图）：
 * 1. 《动物森友会》式紧凑精致体量（5.0m~6.5m 面宽）：告别旧版粗糙大盒子，由基座台阶（Plinth）、内凹滑门首层店面（Storefront）、
 *    条纹布艺遮阳棚与日式暖帘灯笼、二三层深凹窗框与木质花箱阳台、立体空调外机（带旋转像素风扇+L型支架+紫铜冷媒管）、PVC雨水管、
 *    坡屋顶瓦垄/屋脊水塔/天台楼梯间、或修仙飞檐斗拱/侧厢铸剑丹炉坊/风铎宝塔精细拼装而成！
 * 2. 生动建筑微生态（Living Building Micro-Life）：
 *    - 二楼窗户与木阳台配置程序化 2D 像素居民（推开木百叶窗探头张望、喝茶聊天、在楼下打斗时探身惊呼）；
 *    - 自动为每栋建筑生成【猫咪一楼外机 -> 遮阳棚 -> 二楼外机/阳台 -> 屋檐屋脊】立体跑酷锚点与【屋檐飞鸟栖息点】；
 * 3. 无缝推门进入《动物森友会》式多层级宽敞室内空间（`MultiFloorInteriorManager3D`）：外部实体碰撞盒精确守护四壁并在正门留出迎宾门廊阈值。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { pixelMat, getAlphaCutoutDepthMaterial } from './PixelArtMaterial3D.18ff8549.js';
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
} from './HD2DTextures.d1173898.js';
import { createCitizenRig } from '../render/CitizenRigFactory.e1b67093.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

function addBox(parent, w, h, d, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Generates compact exterior physical AABBs for all buildings on the map,
 * leaving a welcoming front doorway recess pocket (`doorTrigger`) so stepping into the doorway launches `MultiFloorInterior3D`!
 */
export function buildEnterableBuildingColliders(buildings = []) {
  const obs = [];
  for (const b of buildings) {
    const x0 = b.x;
    const y0 = b.y || 96;
    const w = b.w || 184;
    const d = b.d || 156;
    const doorW = b.doorW || 72;
    const wingW = Math.max(24, (w - doorW) * 0.5);

    // Back & main building mass behind doorway recess (`d - 26px`)
    obs.push({
      x: x0 + w * 0.5,
      y: y0 + (d - 26) * 0.5,
      w,
      h: Math.max(40, d - 26),
      invisible: true,
      buildingId: b.id,
      billboardNorthPad: 14,
    });
    // Front-Left & Front-Right storefront piers flanking the open recessed doorway!
    obs.push({
      x: x0 + wingW * 0.5,
      y: y0 + d - 13,
      w: wingW,
      h: 26,
      invisible: true,
      buildingId: b.id,
      billboardNorthPad: 14,
    });
    obs.push({
      x: x0 + w - wingW * 0.5,
      y: y0 + d - 13,
      w: wingW,
      h: 26,
      invisible: true,
      buildingId: b.id,
      billboardNorthPad: 14,
    });
  }
  return obs;
}

// Pre-baked cache of upstairs window peeking resident busts (upper-body portrait cropped neatly at window sill!)
const _residentBustCache = new Map();
function getOrBakeUpstairsResidentFrames(seed, sceneId) {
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
      // Clip strictly above waist so resident leans naturally over the 2F balcony / window sill!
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

/** Builds a detailed 3D Wall-Mounted AC Condenser Unit (`空调外机`: housing, spinning fan grille, L-brackets & copper pipe)! */
function buildAcCondenserUnit3D(metalMat, darkMat, pipeMat, isRusted = false) {
  const g = new THREE.Group();
  const bodyMat = pixelMat({
    map: createMetalPixelTexture(isRusted ? '#94A3B8' : '#E2E8F0', '#FFFFFF', isRusted ? '#475569' : '#64748B'),
  });
  // Main white/weathered metal condenser box + L-brackets
  addBox(g, 0.72, 0.50, 0.34, bodyMat, 0, 0, 0);
  addBox(g, 0.06, 0.34, 0.38, metalMat, -0.28, -0.16, -0.02);
  addBox(g, 0.06, 0.34, 0.38, metalMat, 0.28, -0.16, -0.02);

  // Dark circular fan cavity + 4-blade animated pixel fan!
  const fanSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 10), darkMat);
  fanSocket.rotation.x = Math.PI * 0.5;
  fanSocket.position.set(-0.10, 0.01, 0.16);
  g.add(fanSocket);

  const fanRotor = new THREE.Group();
  fanRotor.position.set(-0.10, 0.01, 0.18);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.02), metalMat);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.02), metalMat);
  fanRotor.add(b1, b2);
  g.add(fanRotor);

  // Side ventilation louver slats + copper refrigerant pipe elbow
  addBox(g, 0.16, 0.34, 0.04, darkMat, 0.21, 0.02, 0.16);
  addBox(g, 0.06, 0.75, 0.06, pipeMat, 0.40, -0.30, -0.06);
  addBox(g, 0.14, 0.06, 0.06, pipeMat, 0.34, 0.06, -0.06);

  g.userData.fanRotor = fanRotor;
  return g;
}

export class EnterableBuildingManager3D {
  constructor() {
    this.buildings = [];
    this.acFans = [];
    this.lanternNodes = [];
    this.peekingResidents = [];
    this.catElevatedPaths = [];
    this.eaveBirdPerches = [];
  }

  clear() {
    this.buildings = [];
    this.acFans = [];
    this.lanternNodes = [];
    this.peekingResidents = [];
    this.catElevatedPaths = [];
    this.eaveBirdPerches = [];
  }

  buildAll(worldGroup, buildingSpecs = [], sceneId = 'ep01_dragon_king') {
    this.clear();
    buildingSpecs.forEach((b, idx) => {
      const entry = this._buildCompactCgaBuilding(b, idx, sceneId);
      worldGroup.add(entry.root);
      this.buildings.push(entry);
    });
  }

  _buildCompactCgaBuilding(b, idx, sceneId) {
    const cga = b.cga || {};
    const isXianxia = Boolean(b.pagoda) || sceneId === 'ep02_cultivation_sys';
    const isHorror = sceneId === 'ep03_rule_horror';

    const bw = to3D(b.w || 184); // ~5.75m compact Animal Crossing width!
    const bd = to3D(b.d || 156); // ~4.88m compact depth!
    const floors = cga.floors || b.floors || 2;
    const floor1H = 2.42;
    const upperFloorH = 1.92;
    const bh = floor1H + (floors - 1) * upperFloorH;
    const cx = to3D(b.x + (b.w || 184) * 0.5);
    const cz = to3D((b.y || 96) + (b.d || 156) * 0.5);
    const doorW = to3D(b.doorW || 72); // ~2.25m cozy recessed shop doorway

    const root = new THREE.Group();
    root.position.set(cx, 0, cz);

    const stonePlinthMat = pixelMat({
      map: createCarvedStoneTexture(isHorror ? '#475569' : '#CBD5E1', '#334155', '#F8FAFC'),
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
      color: isHorror ? '#38BDF8' : isXianxia ? '#FEF08A' : '#FDE68A',
    });

    // ==================== CGA LEVEL 0: STEPPED STONE FOUNDATION PLINTH ====================
    addBox(root, bw + 0.28, 0.16, bd + 0.28, stonePlinthMat, 0, 0.08, 0);
    addBox(root, doorW + 0.44, 0.10, 0.46, stonePlinthMat, 0, 0.05, bd * 0.5 + 0.28);

    // ==================== CGA LEVEL 1: RECESSED 1F STOREFRONT + SLIDING DOORS + NOREN ====================
    const wingW = Math.max(0.65, (bw - doorW) * 0.5);
    const { map: wingMap, emissiveMap: wingEm } = createBuildingFacadeTextures(b, sceneId, 'wing');
    const wingFrontMat = pixelMat({
      map: wingMap,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveMap: wingEm,
      emissiveIntensity: 0.78,
    });

    // Main building core behind recessed doorway (`depth = bd - 0.55m`)
    const coreD = bd - 0.52;
    addBox(root, bw, bh - 0.16, coreD, sideMat, 0, 0.16 + (bh - 0.16) * 0.5, -0.26);
    // Left & Right 1F Storefront Piers framing the recessed entrance alcove
    addBox(root, wingW, floor1H - 0.16, 0.52, [sideMat, sideMat, trimMat, trimMat, wingFrontMat, sideMat], -bw * 0.5 + wingW * 0.5, 0.16 + (floor1H - 0.16) * 0.5, bd * 0.5 - 0.26);
    addBox(root, wingW, floor1H - 0.16, 0.52, [sideMat, sideMat, trimMat, trimMat, wingFrontMat, sideMat], bw * 0.5 - wingW * 0.5, 0.16 + (floor1H - 0.16) * 0.5, bd * 0.5 - 0.26);

    // Warm lit interior doorway backdrop + timber door jambs + sliding glass/lattice door frames!
    addBox(root, doorW + 0.16, floor1H - 0.32, 0.12, trimMat, 0, 0.16 + (floor1H - 0.32) * 0.5, bd * 0.5 - 0.48);
    const portalGlow = new THREE.Mesh(new THREE.PlaneGeometry(doorW - 0.18, floor1H - 0.48), warmGlowMat);
    portalGlow.position.set(0, 0.16 + (floor1H - 0.48) * 0.5, bd * 0.5 - 0.40);
    root.add(portalGlow);
    for (const dx of [-doorW * 0.48, doorW * 0.48]) {
      addBox(root, 0.14, floor1H - 0.20, 0.18, trimMat, dx, 0.16 + (floor1H - 0.20) * 0.5, bd * 0.5 - 0.36);
    }

    // Japanese/Asian Noren Shop Curtain (`暖帘`, Sheet 1 [01])
    if (cga.hasNorenCurtain) {
      const norenCol = b.awning || '#1E3A8A';
      const norenMat = pixelMat({ map: createFabricPixelTexture(norenCol, '#F8FAFC', '#0F172A') });
      for (let flap = -1; flap <= 1; flap++) {
        addBox(root, (doorW - 0.28) / 3.3, 0.48, 0.06, norenMat, flap * ((doorW - 0.24) / 3.1), floor1H - 0.42, bd * 0.5 - 0.18);
      }
    }

    // ==================== CGA LEVEL 2..N: UPPER FACADE BAYS, RECESSED WINDOWS, BALCONIES & BURGLAR CAGES ====================
    const upperH = bh - floor1H;
    const { map: upMap, emissiveMap: upEm } = createBuildingFacadeTextures(b, sceneId, 'upper');
    const upFrontMat = pixelMat({
      map: upMap,
      emissive: new THREE.Color('#FFFFFF'),
      emissiveMap: upEm,
      emissiveIntensity: isHorror ? 0.90 : 0.78,
    });
    addBox(root, bw, upperH, 0.52, [sideMat, sideMat, trimMat, trimMat, upFrontMat, sideMat], 0, floor1H + upperH * 0.5, bd * 0.5 - 0.26);

    // Molded horizontal floor-belt cornice & rain downspout (`雨水管`, Sheet 1 & Sheet 3)
    addBox(root, bw + 0.16, 0.14, bd + 0.14, trimMat, 0, floor1H, 0);
    if (!isXianxia) {
      addBox(root, 0.09, bh, 0.09, darkMetalMat, bw * 0.5 - 0.08, bh * 0.5 + 0.1, bd * 0.5 + 0.03);
    }

    // Detailed 3D Recessed Upper Windows + Open Shutters + Balcony Planter / Rusted Burglar Cages!
    const bayCount = cga.bayCount || 2;
    let residentWindowAnchor = null;

    for (let f = 1; f < floors; f++) {
      const fy = floor1H + (f - 1) * upperFloorH + upperFloorH * 0.52;
      for (let bay = 0; bay < bayCount; bay++) {
        const bx = (bayCount === 1) ? 0 : (-bw * 0.26 + (bay / (bayCount - 1)) * (bw * 0.52));
        // 3D protruding wooden/metal window frame + sill
        addBox(root, 1.04, 0.98, 0.12, trimMat, bx, fy, bd * 0.5 + 0.04);
        addBox(root, 1.16, 0.10, 0.22, stonePlinthMat, bx, fy - 0.50, bd * 0.5 + 0.08);

        const isOpenResidentBay = (f === 1 && bay === 0 && cga.hasResidentPeeking);
        if (isOpenResidentBay) {
          // Dark open window interior + swung-open wooden shutter leaf!
          const darkOpen = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.78), new THREE.MeshBasicMaterial({ color: '#1E1916' }));
          darkOpen.position.set(bx, fy + 0.02, bd * 0.5 + 0.11);
          root.add(darkOpen);
          const shutter = addBox(root, 0.42, 0.84, 0.06, trimMat, bx - 0.56, fy + 0.02, bd * 0.5 + 0.16);
          shutter.rotation.y = -0.35;
          residentWindowAnchor = { lx: bx, ly: fy - 0.08, lz: bd * 0.5 + 0.24 };
        } else {
          const pane = new THREE.Mesh(
            new THREE.PlaneGeometry(0.84, 0.78),
            new THREE.MeshBasicMaterial({ color: isHorror && ((bay + f) % 2 === 1) ? '#1E293B' : '#FDE68A' })
          );
          pane.position.set(bx, fy + 0.02, bd * 0.5 + 0.11);
          root.add(pane);
        }

        // Horror 3D Rusted Iron Burglar-Bar Window Cage (`防盗铁窗`, Sheet 3 Left!)
        if (cga.hasBurglarCages && !isOpenResidentBay) {
          addBox(root, 1.10, 0.06, 0.26, darkMetalMat, bx, fy + 0.46, bd * 0.5 + 0.16);
          addBox(root, 1.10, 0.06, 0.26, darkMetalMat, bx, fy - 0.44, bd * 0.5 + 0.16);
          for (let bar = -2; bar <= 2; bar++) {
            addBox(root, 0.04, 0.90, 0.04, darkMetalMat, bx + bar * 0.22, fy + 0.01, bd * 0.5 + 0.27);
          }
        }
      }
    }

    // 2F Wooden Balcony + Flower Planter Box (`二楼木阳台与花箱`, Sheet 1 [01]) or Xianxia 2F Gallery Balustrade (`美人靠`, Sheet 2 [01])
    let balconyTopYM = 0;
    if (isXianxia) {
      balconyTopYM = floor1H + 0.62;
      addBox(root, bw + 0.36, 0.12, 0.44, trimMat, 0, floor1H + 0.06, bd * 0.5 + 0.22);
      addBox(root, bw + 0.32, 0.09, 0.09, trimMat, 0, balconyTopYM, bd * 0.5 + 0.40);
      for (let px = -bw * 0.48; px <= bw * 0.48 + 0.01; px += 0.68) {
        addBox(root, 0.08, 0.52, 0.08, trimMat, px, floor1H + 0.34, bd * 0.5 + 0.40);
      }
    } else if (cga.hasBalcony2F) {
      const balW = Math.min(bw * 0.58, 2.35);
      const balX = -bw * 0.16;
      balconyTopYM = floor1H + 0.68;
      addBox(root, balW, 0.12, 0.54, trimMat, balX, floor1H + 0.08, bd * 0.5 + 0.26);
      addBox(root, balW, 0.08, 0.08, trimMat, balX, balconyTopYM, bd * 0.5 + 0.50);
      for (let px = -balW * 0.46; px <= balW * 0.46 + 0.01; px += 0.32) {
        addBox(root, 0.06, 0.56, 0.06, trimMat, balX + px, floor1H + 0.38, bd * 0.5 + 0.50);
      }
      if (cga.hasFlowerPlanter) {
        const foliageMat = pixelMat({ color: '#16A34A' });
        addBox(root, 0.88, 0.20, 0.22, trimMat, balX, floor1H + 0.52, bd * 0.5 + 0.60);
        addBox(root, 0.82, 0.16, 0.18, foliageMat, balX, floor1H + 0.66, bd * 0.5 + 0.60);
        for (const fx of [-0.26, 0, 0.26]) {
          const fl = new THREE.Mesh(
            new THREE.BoxGeometry(0.10, 0.10, 0.10),
            new THREE.MeshBasicMaterial({ color: fx === 0 ? '#FACC15' : '#FB7185' })
          );
          fl.position.set(balX + fx, floor1H + 0.76, bd * 0.5 + 0.62);
          root.add(fl);
        }
      }
    } else if (cga.hasLaundryRack) {
      // Horror 404 Hanging Laundry Pole outside 2F window (Sheet 3 Left!)
      addBox(root, 1.35, 0.05, 0.05, lightMetalMat, 0.2, floor1H + 0.56, bd * 0.5 + 0.38);
      const shirt1 = addBox(root, 0.34, 0.42, 0.04, pixelMat({ color: '#E2E8F0' }), -0.1, floor1H + 0.34, bd * 0.5 + 0.38);
      const shirt2 = addBox(root, 0.30, 0.38, 0.04, pixelMat({ color: '#FB7185' }), 0.35, floor1H + 0.36, bd * 0.5 + 0.38);
      this.lanternNodes.push({ mesh: shirt1, phase: idx * 0.8 }, { mesh: shirt2, phase: idx * 0.8 + 1.2 });
    }

    // ==================== 3D WALL-MOUNTED AC CONDENSER UNITS + AWNING + LANTERNS ====================
    const catWaypoints = [];
    let awningY = floor1H + 0.06;

    if (!isXianxia) {
      const awnMat = pixelMat({ map: createAwningTexture(b.awning || '#DC2626', '#F8FAFC') });
      const awn = addBox(root, bw - 0.18, 0.14, 0.96, awnMat, 0, awningY, bd * 0.5 + 0.44);
      awn.rotation.x = 0.26;
      catWaypoints.push({ x: cx - bw * 0.22, y: cz + bd * 0.5 + 0.34, yM: awningY + 0.09 });

      // 2F Front/Corner AC Condenser Unit (`二楼空调外机`, Sheet 1 [01] & Sheet 3)
      const ac2F = buildAcCondenserUnit3D(lightMetalMat, darkMetalMat, copperPipeMat, isHorror);
      const ac2X = bw * 0.30;
      const ac2Y = floor1H + 0.54;
      ac2F.position.set(ac2X, ac2Y, bd * 0.5 + 0.18);
      root.add(ac2F);
      this.acFans.push(ac2F.userData.fanRotor);
      catWaypoints.push({ x: cx + ac2X, y: cz + bd * 0.5 + 0.18, yM: ac2Y + 0.27 });

      // Side-wall 1F Low AC Condenser Unit (`一楼侧墙空调外机`, Sheet 1 [01])
      if ((cga.acCount || 1) >= 2 || idx % 2 === 0) {
        const acSide = buildAcCondenserUnit3D(lightMetalMat, darkMetalMat, copperPipeMat, isHorror);
        acSide.rotation.y = Math.PI * 0.5;
        acSide.position.set(bw * 0.5 + 0.18, 1.18, 0.35);
        root.add(acSide);
        this.acFans.push(acSide.userData.fanRotor);
        catWaypoints.unshift({ x: cx + bw * 0.5 + 0.18, y: cz + 0.35, yM: 1.45 });
      }
    }

    // Hanging Glowing Paper / Silk Lanterns (`红灯笼`, Sheet 1 [01] & Sheet 2 [01])
    if (cga.hasLanterns) {
      const lantCol = isXianxia ? '#F59E0B' : '#EF4444';
      const lantMat = new THREE.MeshBasicMaterial({ color: lantCol });
      for (const side of [-1, 1]) {
        const lg = new THREE.Group();
        lg.position.set(side * (bw * 0.44), floor1H - 0.12, bd * 0.5 + (isXianxia ? 0.38 : 0.72));
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.32, 8), lantMat);
        body.position.y = -0.20;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.06, 0.20), darkMetalMat);
        cap.position.y = -0.04;
        lg.add(cap, body);
        root.add(lg);
        this.lanternNodes.push({ mesh: lg, phase: idx * 1.3 + side });
      }
    }

    // ==================== CGA LEVEL TOP: PRECISION ROOF GRAMMAR (Sheet 1, 2, 3) ====================
    let roofPerchYM = bh + 0.45;
    if (isXianxia) {
      // Crimson Corner Timber Columns + Sweeping Curved Glazed Jade Roof Eaves + Upturned Tips + Ridge Beasts + Wind Bells!
      for (const px of [-bw * 0.48, bw * 0.48]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, bh, 8), trimMat);
        col.position.set(px, bh * 0.5, bd * 0.5 + 0.06);
        col.castShadow = true;
        root.add(col);
      }
      const pRoofMat = pixelMat({ map: createPagodaRoofTexture(b.roof || '#0D9488', '#5EEAD4') });
      const goldFinialMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });

      // 1F Intermediate Skirt Eave (`腰檐`) + Spirit Cat Eave Waypoint
      addBox(root, bw + 0.88, 0.26, bd + 0.84, pRoofMat, 0, floor1H + 0.02, 0.04);
      catWaypoints.push({ x: cx - bw * 0.32, y: cz + bd * 0.5 + 0.36, yM: floor1H + 0.16 });

      // Main Top Sweeping Glazed Roof + Upturned Flying-Eave Corners (`飞檐翘角`)
      const tiers = cga.roofStyle === 'pagoda_3tier' ? 2 : 1;
      for (let t = 0; t < tiers; t++) {
        const sc = 1 - t * 0.30;
        const ty = bh + t * 1.05;
        addBox(root, (bw + 1.08) * sc, 0.32, (bd + 0.98) * sc, pRoofMat, 0, ty + 0.16, 0);
        const pyramid = new THREE.Mesh(
          new THREE.ConeGeometry(Math.max(bw, bd) * 0.68 * sc, 0.92, 4),
          pRoofMat
        );
        pyramid.rotation.y = Math.PI * 0.25;
        pyramid.scale.set((bw + 0.6) / Math.max(bw, bd), 1, (bd + 0.6) / Math.max(bw, bd));
        pyramid.position.set(0, ty + 0.72, 0);
        pyramid.castShadow = true;
        root.add(pyramid);

        // 4 Upturned Eave Corner Horns + Hanging Brass Wind Bells (`风铎`, Sheet 2 [02])!
        for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const horn = addBox(
            root, 0.28, 0.18, 0.28, pRoofMat,
            ex * ((bw + 1.04) * 0.5 * sc), ty + 0.34, ez * ((bd + 0.94) * 0.5 * sc)
          );
          horn.rotation.z = -ex * 0.32;
          const bell = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.10), goldFinialMat);
          bell.position.set(ex * ((bw + 1.02) * 0.5 * sc), ty - 0.06, ez * ((bd + 0.92) * 0.5 * sc));
          root.add(bell);
        }
        roofPerchYM = ty + 1.18;
      }

      if (cga.roofStyle === 'pagoda_3tier') {
        // Golden Pagoda Spire Finial (`塔刹`, Sheet 2 [02])
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 6), goldFinialMat);
        spire.position.set(0, roofPerchYM + 0.35, 0);
        root.add(spire);
      } else {
        // Ridge Beam + Twin Ridge Beasts (`鸱吻`, Sheet 2 [01])
        addBox(root, bw * 0.66, 0.20, 0.22, pRoofMat, 0, roofPerchYM - 0.05, 0);
        for (const rx of [-bw * 0.33, bw * 0.33]) {
          addBox(root, 0.18, 0.32, 0.24, goldFinialMat, rx, roofPerchYM + 0.12, 0);
        }
      }

      // Optional Attached 1-Story Side Forge / Alchemy Lean-To Wing (`侧厢铸剑丹炉坊`, Sheet 2 [01])!
      if (cga.hasLeanToForge) {
        const wingX = bw * 0.5 + 0.72;
        addBox(root, 1.38, 0.16, bd * 0.76, stonePlinthMat, wingX, 0.08, 0.1);
        addBox(root, 1.48, 0.24, bd * 0.82, pRoofMat, wingX, 2.08, 0.1);
        for (const pz of [-bd * 0.32, bd * 0.38]) {
          addBox(root, 0.14, 1.95, 0.14, trimMat, wingX + 0.56, 1.05, pz);
        }
        // Brick Furnace Hearth + Blazing Fire Core + Stone Chimney!
        const { map: brzMap, emissiveMap: brzEm } = createBronzeRuneTexture('#7C2D12', '#F97316');
        const hearthMat = pixelMat({ map: brzMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: brzEm, emissiveIntensity: 0.9 });
        addBox(root, 0.86, 1.18, 0.86, hearthMat, wingX + 0.12, 0.72, -0.25);
        addBox(root, 0.36, 1.45, 0.36, stonePlinthMat, wingX + 0.20, 2.55, -0.25);
      }
    } else if (cga.roofStyle === 'ceramic_pitched') {
      // Pitched Dark Ceramic Tile Roof + Ridge Cap + Rooftop Stainless Water Tank (Sheet 1 [01])!
      const tileMat = pixelMat({
        map: createPitchedRoofTileTexture('#334155', '#475569', '#1E293B'),
      });
      addBox(root, bw + 0.32, 0.22, bd + 0.34, darkMetalMat, 0, bh + 0.11, 0);
      const slopeH = 1.08;
      const roofCone = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, slopeH, 4), tileMat);
      roofCone.rotation.y = Math.PI * 0.25;
      roofCone.scale.set((bw + 0.44) / Math.max(bw, bd), 1, (bd + 0.44) / Math.max(bw, bd));
      roofCone.position.set(0, bh + 0.22 + slopeH * 0.5, 0);
      roofCone.castShadow = true;
      root.add(roofCone);
      addBox(root, bw * 0.72, 0.18, 0.22, darkMetalMat, 0, bh + 0.22 + slopeH - 0.04, 0);
      roofPerchYM = bh + 0.22 + slopeH + 0.06;

      if (cga.hasWaterTank) {
        addBox(root, 0.78, 0.45, 0.78, darkMetalMat, bw * 0.24, bh + 0.55, -bd * 0.18);
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.86, 10), lightMetalMat);
        tank.position.set(bw * 0.24, bh + 1.18, -bd * 0.18);
        tank.castShadow = true;
        root.add(tank);
      }
    } else {
      // Flat Concrete Parapet Roof + Stairwell Penthouse (`天台楼梯间`) + Water Tank (Sheet 3 Left!)
      addBox(root, bw + 0.20, 0.22, bd + 0.20, stonePlinthMat, 0, bh + 0.11, 0);
      // 4 raised parapet walls around roof perimeter
      addBox(root, bw + 0.22, 0.38, 0.16, sideMat, 0, bh + 0.38, bd * 0.5 + 0.02);
      addBox(root, bw + 0.22, 0.38, 0.16, sideMat, 0, bh + 0.38, -bd * 0.5 - 0.02);
      addBox(root, 0.16, 0.38, bd, sideMat, -bw * 0.5 - 0.02, bh + 0.38, 0);
      addBox(root, 0.16, 0.38, bd, sideMat, bw * 0.5 + 0.02, bh + 0.38, 0);
      roofPerchYM = bh + 0.58;

      // Rooftop Stairwell Penthouse Box (`楼梯间`) + Rusted/Steel Water Tank
      addBox(root, 1.45, 1.38, 1.35, sideMat, -bw * 0.20, bh + 0.80, -bd * 0.12);
      addBox(root, 1.56, 0.12, 1.46, stonePlinthMat, -bw * 0.20, bh + 1.52, -bd * 0.12);
      addBox(root, 0.52, 0.96, 0.08, darkMetalMat, -bw * 0.20, bh + 0.62, -bd * 0.12 + 0.69);

      if (cga.hasWaterTank) {
        const tankMat = isHorror ? darkMetalMat : lightMetalMat;
        addBox(root, 0.72, 0.36, 0.72, darkMetalMat, bw * 0.24, bh + 0.38, -bd * 0.15);
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.88, 10), tankMat);
        tank.position.set(bw * 0.24, bh + 0.98, -bd * 0.15);
        tank.castShadow = true;
        root.add(tank);
      }
    }

    // ==================== SIGNBOARDS & GLOWING VERTICAL NEON BLADE ====================
    if (b.sign) {
      const signTex = createNeonSignTexture(b.sign, b.signBg, b.signFg, false);
      const sw = Math.min(bw - 0.22, 4.2);
      const signMesh = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.74, 0.18), new THREE.MeshBasicMaterial({ map: signTex }));
      signMesh.position.set(0, isXianxia ? (floor1H + 0.22) : (floor1H + 0.24), bd * 0.5 + (isXianxia ? 0.48 : 0.22));
      signMesh.rotation.x = -0.10;
      root.add(signMesh);
    }
    if (b.blade && !isXianxia) {
      const bladeTex = createNeonSignTexture(b.blade, b.signBg, b.signFg, true);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.75, 0.66), new THREE.MeshBasicMaterial({ map: bladeTex }));
      blade.position.set(-bw * 0.5 - 0.14, floor1H + 1.15, bd * 0.5 - 0.05);
      root.add(blade);
    }

    // ==================== UPSTAIRS WINDOW/BALCONY PEEKING RESIDENT (`楼上探头居民`) ====================
    if (residentWindowAnchor) {
      const frames = getOrBakeUpstairsResidentFrames(cga.residentSeed || (idx * 17 + 3), sceneId);
      const resPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.82), frames[0].mat);
      resPlane.customDepthMaterial = frames[0].depthMat;
      resPlane.rotation.x = -0.35;
      resPlane.position.set(residentWindowAnchor.lx, residentWindowAnchor.ly, residentWindowAnchor.lz);
      root.add(resPlane);

      this.peekingResidents.push({
        mesh: resPlane,
        frames,
        baseX: residentWindowAnchor.lx,
        baseY: residentWindowAnchor.ly,
        baseZ: residentWindowAnchor.lz,
        worldX: b.x + (b.w || 184) * 0.5 + residentWindowAnchor.lx * PX_PER_UNIT,
        worldY: (b.y || 96) + (b.d || 156),
        phase: idx * 1.9,
        peekState: 1.0,
        buildingSign: b.sign || '街坊',
      });
    }

    // Register Cat Eave/AC/Awning Parkour Path & Bird Roof-Eave Perches!
    catWaypoints.push({
      x: cx + bw * 0.12,
      y: cz + bd * 0.5 + 0.04,
      yM: isXianxia ? (floor1H + 0.20) : roofPerchYM,
    });
    if (catWaypoints.length >= 2) {
      this.catElevatedPaths.push({
        buildingId: b.id,
        points: catWaypoints.map((pt) => ({
          x: pt.x * PX_PER_UNIT,
          y: pt.y * PX_PER_UNIT,
          yM: pt.yM,
        })),
      });
    }
    this.eaveBirdPerches.push(
      { kind: 'eave', x: (cx - bw * 0.30) * PX_PER_UNIT, y: (cz + bd * 0.5) * PX_PER_UNIT, yM: roofPerchYM },
      { kind: 'eave', x: (cx + bw * 0.26) * PX_PER_UNIT, y: (cz + bd * 0.5) * PX_PER_UNIT, yM: roofPerchYM }
    );

    const x0 = b.x;
    const y0 = b.y || 96;
    const wPx = b.w || 184;
    const dPx = b.d || 156;
    const doorWPx = b.doorW || 72;

    return {
      spec: b,
      root,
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

  /**
   * Checks if the player walked into any building's welcoming front doorway threshold.
   */
  checkDoorEntry(playerX, playerY, playerVy = 0) {
    if (playerVy > 35) return null; // Walking South away from door
    for (let i = 0; i < this.buildings.length; i++) {
      const entry = this.buildings[i];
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

  /**
   * Animates spinning AC condenser fans, swaying shop lanterns/laundry, and upstairs peeking residents!
   */
  updateLivingBuildings(dt, elapsed, engine) {
    const stepT = Math.floor(elapsed * 12) / 12;
    for (let i = 0; i < this.acFans.length; i++) {
      this.acFans[i].rotation.z = elapsed * (8.5 + (i % 3) * 1.5);
    }
    for (const ln of this.lanternNodes) {
      ln.mesh.rotation.z = Math.sin(stepT * 2.4 + ln.phase) * 0.08;
    }

    const px = engine?.player?.x || 0;
    const py = engine?.player?.y || 0;
    const inCombat = (engine?.enemies || []).some((e) => e.hp > 0 && Math.hypot(e.x - px, e.y - py) < 360);

    for (const res of this.peekingResidents) {
      // Periodically peek out, look left & right, or lean forward excitedly when player/combat is right below!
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
