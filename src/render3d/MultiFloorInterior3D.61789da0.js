/**
 * MultiFloorInterior3D — V34 《动物森友会》式【外小内大 · 功能驱动多层级 3D 像素室内空间】系统
 *
 * 核心设计（严格对标 Nano Banana Sheet 3 右侧多层室内剖面参考图）：
 * 1. 动森式内外异构比例（Compact Exterior -> Spacious Multi-Floor Pocket Interior）：
 *    室外建筑保持 5.0m~6.5m 精致小巧体量以容纳高密度丰富街景；推门进入任意建筑后，无缝切换至 11.6m × 8.6m 的宽敞 3D 像素室内剧场舞台！
 * 2. 功能驱动的真实 3D 多层级楼层与可攀爬室内楼梯（1F + 2F 挑空阁楼 + 3层宝塔观星台）：
 *    - 1F 全幅底层空间（y = 0m）：便利店冷柜与中岛货架收银台 / 居酒屋铁板吧台与餐桌 / 拍卖行展台 / 灵火铸剑炉与丹鼎 / 夜光水母生态缸；
 *    - 右侧真实 3D 木质/白玉/钢制室内扶手楼梯：主角可直接走上楼梯，平滑攀升至 2F 挑空阁楼（y = 2.55m，采用 L 型挑空剖面，1F 与 2F 同屏尽收眼底！）；
 *    - 2F 功能专区：6 联屏 CRT 监控室与店长休息床（便利店/404超市）、二楼雅座包厢（酒楼茶咖）、金库保险室（银行拍卖）、藏书秘阁（仙宗殿阁）；
 *    - 3F 顶层宝塔观星阁（y = 4.90m，三层藏经阁/掌门大殿专属）：星盘悟道蒲团与镇宗神剑供台；
 * 3. 每层配备专属店员/长老/住户 NPC 与分层 `[E]` 实质功能交互（1F 餐饮补给回血加怒、2F/3F 调阅监控/淬刃悟道永久提升本局战力），
 *    踏上 1F 正门发光【EXIT 出门】地垫即可丝滑推门回到原建筑门前街道。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { pixelMat, getAlphaCutoutDepthMaterial } from './PixelArtMaterial3D.18ff8549.js';
import { createCitizenRig } from '../render/CitizenRigFactory.e1b67093.js';
import {
  createMasonrySideTexture,
  createWoodPlankTexture,
  createMetalPixelTexture,
  createCarvedStoneTexture,
  createFabricPixelTexture,
  createInteriorFloorTexture,
  createNeonSignTexture,
  createShelfTexture,
  createFreezerWallTexture,
  createCrtScreenTexture,
  createBronzeRuneTexture,
  createPixelGlowPoolTexture,
} from './HD2DTextures.d1173898.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

// Interior pocket-world coordinates centered at (2560, 1792) => (80m, 56m) in 3D space
export const INTERIOR_CENTER_X = 2560;
export const INTERIOR_CENTER_Y = 1792;
const ROOM_W_M = 11.6; // 371.2px spacious width!
const ROOM_D_M = 8.6;  // 275.2px spacious depth!
const FLOOR2_Y_M = 2.56;
const FLOOR3_Y_M = 4.92;

function addBox(parent, w, h, d, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const INDOOR_ROLE_MAP = {
  clerk: 'shop_clerk',
  chef: 'izakaya_chef',
  elder: 'sect_elder',
  vip: 'vip_host',
  horror: 'horror_clerk',
};

function renderIndoorNpcCanvas(npc) {
  const { ctx, rig, facing } = npc;
  ctx.clearRect(0, 0, 112, 112);
  ctx.save();
  ctx.scale(0.75, 0.75);
  rig.render(ctx, 75, 134, { facing, hitFlash: false, isFever: false });
  ctx.restore();
  npc.tex.needsUpdate = true;
}

function buildIndoorNpc2D(role = 'clerk', sceneId = 'ep01_dragon_king', seed = 101) {
  const g = new THREE.Group();
  const mappedRole = INDOOR_ROLE_MAP[role] || 'shop_clerk';
  const citizen = createCitizenRig(seed, { sceneId, role: mappedRole });
  const rig = citizen.rig || citizen;
  rig.update(0.016, { vx: 0, vy: 0, facing: 1 });

  const canvas = document.createElement('canvas');
  canvas.width = 112;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;

  const shadowGeo = new THREE.CircleGeometry(0.42, 12);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ color: '#090D1C', transparent: true, opacity: 0.28, depthWrite: false })
  );
  shadow.position.y = 0.02;
  shadow.userData.skipNormalPass = true;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.18,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.94), mat);
  mesh.position.y = 0.82;
  mesh.rotation.x = -0.62;
  mesh.castShadow = true;
  mesh.customDepthMaterial = getAlphaCutoutDepthMaterial(tex, 0.25);

  g.add(shadow, mesh);
  const npcState = { group: g, rig, canvas, ctx, tex, facing: 1, accum: (seed % 7) * 0.012 };
  renderIndoorNpcCanvas(npcState);
  g.userData.indoorNpc = npcState;
  return g;
}

export class MultiFloorInteriorManager3D {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'MultiFloorInteriorDiorama3D';
    this.group.visible = false;
    this.activeSpec = null;
    this.sceneId = 'ep01_dragon_king';
    this.returnPos = { x: 640, y: 560 };
    this.totalFloors = 2;
    this.playerFloor = 1;
    this.playerHeightM = 0;
    this.stations = [];
    this.indoorNpcs = [];
    this._entryGraceTimer = 0;
    this._glowTex = null;
  }

  isActive() {
    return Boolean(this.activeSpec && this.group.visible);
  }

  disposeRoom() {
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !m.userData?.sharedPixelMat && m !== this._exitGlowMat) m.dispose();
        }
      }
    });
    for (const npc of (this.indoorNpcs || [])) {
      npc.tex?.dispose?.();
    }
    this.indoorNpcs = [];
    while (this.group.children.length) this.group.remove(this.group.children[0]);
    this.stations = [];
  }

  _spawnIndoorNpc(root, role, x, y, z, seedOffset = 1) {
    const baseSeed = Math.round(Math.abs((this.activeSpec?.x || 17) * 31 + (this.activeSpec?.y || 23) * 17)) + seedOffset * 97;
    const g = buildIndoorNpc2D(role, this.sceneId, baseSeed);
    g.position.set(x, y, z);
    root.add(g);
    if (g.userData?.indoorNpc) this.indoorNpcs.push(g.userData.indoorNpc);
    return g;
  }

  enterBuilding(buildingSpec, sceneId, returnWorldX, returnWorldY) {
    this.disposeRoom();
    if (!this._glowTex) this._glowTex = createPixelGlowPoolTexture();

    this.activeSpec = buildingSpec;
    this.sceneId = sceneId;
    this.returnPos = { x: returnWorldX, y: returnWorldY };
    this.totalFloors = buildingSpec?.cga?.interiorFloors || 2;
    this.playerFloor = 1;
    this.playerHeightM = 0;
    this._entryGraceTimer = 0.55;

    this._buildMultiFloorDiorama(buildingSpec, sceneId);
    this.group.visible = true;

    return {
      spawnX: INTERIOR_CENTER_X,
      spawnY: INTERIOR_CENTER_Y + (ROOM_D_M * 0.5 - 1.35) * PX_PER_UNIT,
    };
  }

  exitBuilding() {
    const ret = { ...this.returnPos, spec: this.activeSpec };
    this.group.visible = false;
    this.activeSpec = null;
    this.playerFloor = 1;
    this.playerHeightM = 0;
    this.disposeRoom();
    return ret;
  }

  _buildMultiFloorDiorama(b, sceneId) {
    const cx = to3D(INTERIOR_CENTER_X);
    const cz = to3D(INTERIOR_CENTER_Y);
    const root = new THREE.Group();
    root.position.set(cx, 0, cz);

    const isXianxia = sceneId === 'ep02_cultivation_sys' || Boolean(b.pagoda);
    const isHorror = sceneId === 'ep03_rule_horror';
    const type = b.interiorType || (isXianxia ? 'xianxia_palace' : isHorror ? 'horror_apartment' : 'convenience');
    const wallH = this.totalFloors >= 3 ? 7.35 : 5.35;
    const wallT = 0.36;

    // Surrounding dark void matte skirt so cutaway interior floats like an Animal Crossing / Octopath diorama!
    const voidBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 58),
      new THREE.MeshBasicMaterial({
        color: isHorror ? '#060810' : isXianxia ? '#08151C' : '#090C16',
        depthWrite: true,
      })
    );
    voidBackdrop.rotation.x = -Math.PI * 0.5;
    voidBackdrop.position.set(0, -0.15, 0);
    voidBackdrop.userData.skipNormalPass = true;
    root.add(voidBackdrop);

    const outerEarthMat = pixelMat({ map: createMasonrySideTexture('#3B2F26') });
    const wallPlasterMat = pixelMat({
      map: createMasonrySideTexture(isXianxia ? '#EFE6D5' : isHorror ? '#3B4252' : '#EAE3D2'),
    });
    const trimWoodMat = pixelMat({
      map: createWoodPlankTexture(isXianxia ? '#881B1B' : '#6B4226', '#2D180A', '#A1663E'),
    });
    const rimCapMat = pixelMat({
      map: createWoodPlankTexture(isHorror ? '#64748B' : '#D99B52', '#451A03', '#FEF08A'),
    });
    const metalMat = pixelMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B') });
    const stoneMat = pixelMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
    const goldMat = pixelMat({ map: createMetalPixelTexture('#EAB308', '#FEF08A', '#854D0E') });
    const redClothMat = pixelMat({ map: createFabricPixelTexture('#B91C1C', '#FACC15', '#7F1D1D') });

    // 1. Thick Diorama Foundation Base + 1F Pixel Floor!
    addBox(root, ROOM_W_M + 0.5, 0.42, ROOM_D_M + 0.5, outerEarthMat, 0, -0.21, 0, false);
    const floor1Style = isXianxia ? 'jade'
      : isHorror ? 'terrazzo'
        : (type === 'hotel_banquet' || type === 'bank_auction') ? 'marble_gold'
          : (type === 'bbq_restaurant' || type === 'milktea_cafe') ? 'wood' : 'checker';
    const floor1Mat = pixelMat({
      map: createInteriorFloorTexture(floor1Style, 5, 4),
      isGround: true,
    });
    const f1 = addBox(root, ROOM_W_M - 0.2, 0.10, ROOM_D_M - 0.2, floor1Mat, 0, 0.05, 0, false);
    f1.userData.skipNormalPass = true;

    // 2. Cutaway Shell Walls (Full Back North Wall + Full Left West Wall + Low Cutaway Right & Front Rim, just like Sheet 3 right!)
    addBox(root, ROOM_W_M, wallH, wallT, wallPlasterMat, 0, wallH * 0.5, -ROOM_D_M * 0.5 + wallT * 0.5);
    addBox(root, wallT, wallH, ROOM_D_M, wallPlasterMat, -ROOM_W_M * 0.5 + wallT * 0.5, wallH * 0.5, 0);
    // Right wall behind staircase (medium height so stairs are 100% readable)
    addBox(root, wallT, wallH * 0.62, ROOM_D_M, wallPlasterMat, ROOM_W_M * 0.5 - wallT * 0.5, wallH * 0.31, 0);
    // Crisp architectural cutaway cross-section caps
    addBox(root, ROOM_W_M + 0.08, 0.12, wallT + 0.08, rimCapMat, 0, wallH + 0.06, -ROOM_D_M * 0.5 + wallT * 0.5, false);
    addBox(root, wallT + 0.08, 0.12, ROOM_D_M + 0.08, rimCapMat, -ROOM_W_M * 0.5 + wallT * 0.5, wallH + 0.06, 0, false);
    // Waist-height wainscot trim line along 1F & 2F walls
    addBox(root, ROOM_W_M - 0.4, 0.14, 0.06, trimWoodMat, 0, FLOOR2_Y_M, -ROOM_D_M * 0.5 + wallT + 0.03, false);
    addBox(root, 0.06, 0.14, ROOM_D_M - 0.4, trimWoodMat, -ROOM_W_M * 0.5 + wallT + 0.03, FLOOR2_Y_M, 0, false);

    // Building Title Plaque mounted at top of back wall
    if (b.sign) {
      const signTex = createNeonSignTexture(`${b.sign} · ${this.totalFloors}层空间`, b.signBg || '#0F172A', b.signFg || '#FACC15', false);
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.78, 0.14), new THREE.MeshBasicMaterial({ map: signTex }));
      plaque.position.set(0, wallH - 0.52, -ROOM_D_M * 0.5 + wallT + 0.10);
      root.add(plaque);
    }

    // 1F Glowing Front EXIT Doormat (`出门返回街区`)
    const exitMat = pixelMat({
      map: createFabricPixelTexture(isHorror ? '#881337' : '#0284C7', '#FACC15', '#0F172A'),
      emissive: new THREE.Color('#38BDF8'),
      emissiveIntensity: 0.35,
    });
    addBox(root, 2.5, 0.08, 1.15, exitMat, 0, 0.10, ROOM_D_M * 0.5 - 0.72, false);
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.48),
      new THREE.MeshBasicMaterial({ map: createNeonSignTexture('EXIT 推门出街', '#090D16', '#34D399', false) })
    );
    exitSign.rotation.x = -Math.PI * 0.5;
    exitSign.position.set(0, 0.15, ROOM_D_M * 0.5 - 0.72);
    exitSign.userData.skipNormalPass = true;
    root.add(exitSign);

    // 3. Real Walkable 3D Indoor Staircase (`1F -> 2F` along Right Wing x = +3.95m, z = +2.4m -> -1.4m, matching Sheet 3 right!)
    const stairX = 4.05;
    const stairW = 1.65;
    const stepCount = 10;
    const stairZStart = 2.45; // bottom of stairs on 1F (South-East)
    const stairZEnd = -1.15;  // top landing on 2F (North-East)
    const stepD = (stairZStart - stairZEnd) / stepCount;
    const stepH = FLOOR2_Y_M / stepCount;

    for (let s = 0; s < stepCount; s++) {
      const sy = stepH * (s + 1);
      const sz = stairZStart - stepD * (s + 0.5);
      addBox(root, stairW, stepH + 0.08, stepD + 0.05, trimWoodMat, stairX, sy - stepH * 0.5, sz);
      // Wooden baluster post on inner left edge of stairs
      if (s % 2 === 0) {
        addBox(root, 0.09, 0.72, 0.09, trimWoodMat, stairX - stairW * 0.46, sy + 0.36, sz);
      }
    }
    // Sloped 3D Stair Handrail!
    const railLen = Math.hypot(stairZStart - stairZEnd, FLOOR2_Y_M);
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, railLen), rimCapMat);
    handrail.position.set(stairX - stairW * 0.46, FLOOR2_Y_M * 0.5 + 0.76, (stairZStart + stairZEnd) * 0.5);
    handrail.rotation.x = Math.atan2(FLOOR2_Y_M, stairZStart - stairZEnd);
    root.add(handrail);

    // 4. Elevated 2F Cutaway Mezzanine Loft Slab (`y = 2.56m`, spanning North & West L-Wing so 1F foreground stays 100% open & visible!)
    const loft2Mat = pixelMat({
      map: createInteriorFloorTexture(isXianxia ? 'wood' : 'wood', 4, 2),
    });
    // Main 2F upper floor platform (`x = -5.6..+4.95`, `z = -4.1..-0.85` => width 10.55m, depth 3.25m!)
    const loftW = ROOM_W_M - 0.5;
    const loftD = 3.45;
    const loftCenterZ = -ROOM_D_M * 0.5 + wallT + loftD * 0.5;
    addBox(root, loftW, 0.22, loftD, loft2Mat, 0, FLOOR2_Y_M - 0.11, loftCenterZ);
    addBox(root, loftW + 0.04, 0.14, 0.16, trimWoodMat, 0, FLOOR2_Y_M - 0.12, loftCenterZ + loftD * 0.5);

    // Protective 2F Mezzanine Balustrade Railing (with opening at top of 1F->2F stairs on East end!)
    const rail2SpanW = loftW - stairW - 0.5;
    addBox(root, rail2SpanW, 0.10, 0.10, rimCapMat, -stairW * 0.5 - 0.15, FLOOR2_Y_M + 0.74, loftCenterZ + loftD * 0.46);
    for (let rx = -loftW * 0.46; rx <= loftW * 0.5 - stairW - 0.4; rx += 0.75) {
      addBox(root, 0.09, 0.74, 0.09, trimWoodMat, rx, FLOOR2_Y_M + 0.37, loftCenterZ + loftD * 0.46);
    }

    // Upstairs 2F Windows looking out into the night/day sky (matching Sheet 3 right!)
    const winSkyCol = isHorror ? '#1E293B' : isXianxia ? '#7DD3FC' : '#38BDF8';
    for (const [wx, wz, rotY] of [[-ROOM_W_M * 0.5 + wallT + 0.04, loftCenterZ + 0.2, Math.PI * 0.5], [1.8, -ROOM_D_M * 0.5 + wallT + 0.04, 0]]) {
      const winG = new THREE.Group();
      winG.position.set(wx, FLOOR2_Y_M + 1.38, wz);
      winG.rotation.y = rotY;
      addBox(winG, 1.48, 1.16, 0.10, trimWoodMat, 0, 0, 0);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.94), new THREE.MeshBasicMaterial({ color: winSkyCol }));
      glass.position.z = 0.06;
      winG.add(glass);
      addBox(winG, 0.06, 0.96, 0.12, trimWoodMat, 0, 0, 0.02);
      // Warm pixel curtain on left side of 2F window
      addBox(winG, 0.32, 1.08, 0.14, redClothMat, -0.56, -0.02, 0.06);
      root.add(winG);
    }

    // Optional 3F Pagoda / Tower Star-Observatory Platform (`this.totalFloors >= 3`)!
    if (this.totalFloors >= 3) {
      const loft3W = 5.4;
      const loft3D = 2.6;
      const loft3X = -2.2;
      const loft3Z = -ROOM_D_M * 0.5 + wallT + loft3D * 0.5;
      addBox(root, loft3W, 0.20, loft3D, loft2Mat, loft3X, FLOOR3_Y_M - 0.10, loft3Z);
      addBox(root, loft3W, 0.10, 0.10, rimCapMat, loft3X, FLOOR3_Y_M + 0.68, loft3Z + loft3D * 0.46);
      // Compact 2F -> 3F wooden ladder-stair connecting x = +1.4 -> +0.5
      for (let s = 0; s < 7; s++) {
        const sy = FLOOR2_Y_M + ((FLOOR3_Y_M - FLOOR2_Y_M) / 7) * (s + 1);
        const sx = 1.95 - s * 0.22;
        addBox(root, 0.34, 0.12, 1.15, trimWoodMat, sx, sy - 0.1, loft3Z + 0.3);
      }
      // 3F Sacred Sword / Star-Compass Altar + Grand Elder!
      addBox(root, 1.6, 0.68, 0.85, goldMat, loft3X - 0.6, FLOOR3_Y_M + 0.34, loft3Z - 0.35);
      const relicOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: '#5EEAD4' }));
      relicOrb.position.set(loft3X - 0.6, FLOOR3_Y_M + 1.12, loft3Z - 0.35);
      root.add(relicOrb);
      this._spawnIndoorNpc(root, 'elder', loft3X + 0.85, FLOOR3_Y_M, loft3Z - 0.25, 3);

      this.stations.push({
        floor: 3,
        xM: loft3X,
        zM: loft3Z,
        label: '三层顶阁 · 紫微星象醍醐灌顶 (暴击+10% · 满怒觉醒)!',
        color: '#C084FC',
        apply: (p) => {
          p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.10);
          p.rage = 100;
          p.hype += 450;
        },
      });
    }

    // 5. Function-Specific 1F & 2F Interior Furnishings & Interactive Stations!
    this._populateFunctionalFloors(root, type, isXianxia, isHorror, loftCenterZ, {
      trimWoodMat, metalMat, stoneMat, goldMat, redClothMat,
    });

    this.group.add(root);
  }

  _populateFunctionalFloors(root, type, isXianxia, isHorror, loftZ, mats) {
    const { trimWoodMat, metalMat, stoneMat, goldMat, redClothMat } = mats;

    if (type === 'convenience' || type === 'horror_supermarket') {
      // === 1F: Twin Drink Coolers + Stocked Central Gondola Snack Shelves + Checkout Counter (Sheet 3 Right!) ===
      const { map: frzMap, emissiveMap: frzEm } = createFreezerWallTexture();
      const frzMat = pixelMat({ map: frzMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: frzEm, emissiveIntensity: 0.9 });
      const sTex = createShelfTexture('market');
      const shelfMat = pixelMat({ map: sTex, emissive: new THREE.Color('#FFFFFF'), emissiveMap: sTex, emissiveIntensity: 0.32 });

      addBox(root, 2.5, 2.15, 0.72, frzMat, -3.9, 1.12, -0.35);
      addBox(root, 2.8, 1.55, 0.72, [metalMat, metalMat, metalMat, metalMat, shelfMat, shelfMat], -0.9, 0.85, 0.15);
      addBox(root, 2.1, 0.96, 0.88, trimWoodMat, -2.5, 0.52, 2.15); // Checkout counter
      addBox(root, 0.45, 0.36, 0.32, metalMat, -2.1, 1.16, 2.15);   // Cash register
      this._spawnIndoorNpc(root, isHorror ? 'horror' : 'clerk', -1.15, 0.10, 1.95, 1);

      // === 2F: 6-Screen CRT Surveillance Desk + Bed + Cardboard Boxes (Verbatim Nano Banana Sheet 3 Right!) ===
      const crtMat = new THREE.MeshBasicMaterial({ map: createCrtScreenTexture() });
      addBox(root, 1.55, 0.44, 2.05, trimWoodMat, -4.15, FLOOR2_Y_M + 0.22, loftZ + 0.25); // 2F Bed
      addBox(root, 1.42, 0.16, 1.65, stoneMat, -4.15, FLOOR2_Y_M + 0.50, loftZ + 0.35);
      // Corner Surveillance Desk + 6-CRT Monitor Wall!
      addBox(root, 2.6, 0.76, 0.86, trimWoodMat, -0.75, FLOOR2_Y_M + 0.38, loftZ - 0.85);
      for (let row = 0; row < 2; row++) {
        for (let col = -1; col <= 1; col++) {
          const mon = addBox(root, 0.68, 0.52, 0.46, metalMat, -0.75 + col * 0.76, FLOOR2_Y_M + 1.04 + row * 0.56, loftZ - 0.92);
          mon.rotation.y = -col * 0.18;
          const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.38), crtMat);
          scr.position.set(-0.75 + col * 0.76, FLOOR2_Y_M + 1.04 + row * 0.56, loftZ - 0.67);
          scr.rotation.y = -col * 0.18;
          root.add(scr);
        }
      }
      // Cardboard storage boxes
      addBox(root, 0.62, 0.52, 0.62, trimWoodMat, -2.55, FLOOR2_Y_M + 0.26, loftZ - 0.65);
      addBox(root, 0.48, 0.44, 0.48, trimWoodMat, -2.48, FLOOR2_Y_M + 0.74, loftZ - 0.68);

      this.stations.push(
        {
          floor: 1, xM: -2.2, zM: 1.9,
          label: '一楼收银台 · 冰镇能量补给 (+40HP +20怒气)!', color: '#34D399',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 40); p.rage = Math.min(100, p.rage + 20); },
        },
        {
          floor: 2, xM: -0.75, zM: loftZ - 0.1,
          label: '二楼监控阁楼 · 洞悉反派破绽 (攻击+14% · 3秒护体)!', color: '#22D3EE',
          apply: (p) => { p.atkMult = Math.min(1.55, (p.atkMult || 1) + 0.14); p.invuln = Math.max(p.invuln, 3.0); p.hype += 280; },
        }
      );
      return;
    }

    if (type === 'bbq_restaurant' || type === 'milktea_cafe' || type === 'hotel_banquet') {
      // === 1F: Sizzling Izakaya Bar & Dining Tables ===
      addBox(root, 4.6, 1.05, 0.92, trimWoodMat, -1.6, 0.55, 0.05);
      addBox(root, 4.7, 0.10, 1.02, stoneMat, -1.6, 1.12, 0.05);
      this._spawnIndoorNpc(root, 'chef', -1.8, 0.10, -0.58, 1);
      for (const tx of [-3.2, 0.4]) {
        const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 10), redClothMat);
        tbl.position.set(tx, 0.78, 2.05);
        root.add(tbl);
        addBox(root, 0.18, 0.68, 0.18, trimWoodMat, tx, 0.40, 2.05);
        for (const sx of [-0.95, 0.95]) addBox(root, 0.38, 0.46, 0.38, trimWoodMat, tx + sx, 0.28, 2.05);
      }
      // === 2F: VIP Private Banquet Tatami / Tea Mezzanine ===
      addBox(root, 2.4, 0.48, 1.25, redClothMat, -2.2, FLOOR2_Y_M + 0.24, loftZ - 0.15);
      addBox(root, 1.6, 0.85, 0.65, goldMat, 0.8, FLOOR2_Y_M + 0.44, loftZ - 0.85);
      this._spawnIndoorNpc(root, 'vip', -0.4, FLOOR2_Y_M, loftZ - 0.45, 2);

      this.stations.push(
        {
          floor: 1, xM: -1.6, zM: 0.95,
          label: '一楼招牌现做 · 满血珍馐补给 (+52HP +18怒气)!', color: '#FACC15',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 52); p.rage = Math.min(100, p.rage + 18); },
        },
        {
          floor: 2, xM: -1.8, zM: loftZ + 0.1,
          label: '二楼贵宾雅座 · 豪门盛宴加持 (暴击+8% +320爽度)!', color: '#FB923C',
          apply: (p) => { p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.08); p.hype += 320; p.rage = Math.min(100, p.rage + 30); },
        }
      );
      return;
    }

    if (type === 'xianxia_palace' || type === 'alchemy_hall' || type === 'sword_forge' || type === 'scripture_library') {
      const scrollTex = createShelfTexture('scrolls');
      const scrollMat = pixelMat({ map: scrollTex, emissive: new THREE.Color('#FFFFFF'), emissiveMap: scrollTex, emissiveIntensity: 0.3 });
      const { map: brzMap, emissiveMap: brzEm } = createBronzeRuneTexture('#92400E', '#5EEAD4');
      const brzMat = pixelMat({ map: brzMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: brzEm, emissiveIntensity: 0.88 });

      // === 1F: Immortal Pill Cauldron / Blazing Sword Forge Anvil & Meditation Cushions ===
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.54, 1.15, 8), brzMat);
      pot.position.set(-1.6, 0.68, 0.65);
      pot.castShadow = true;
      root.add(pot);
      for (const cxOff of [-3.4, 0.2]) {
        const cush = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.16, 8), redClothMat);
        cush.position.set(cxOff, 0.18, 1.85);
        root.add(cush);
      }
      this._spawnIndoorNpc(root, 'elder', -1.6, 0.10, -0.35, 1);

      // === 2F: Forbidden Scripture Bookcases & Master's Jade Sword Altar ===
      for (const sx of [-3.6, -1.2]) {
        addBox(root, 1.85, 1.95, 0.58, [trimWoodMat, trimWoodMat, trimWoodMat, trimWoodMat, scrollMat, scrollMat], sx, FLOOR2_Y_M + 0.98, loftZ - 1.05);
      }
      addBox(root, 1.75, 0.78, 0.86, stoneMat, 1.05, FLOOR2_Y_M + 0.39, loftZ - 0.55);
      this._spawnIndoorNpc(root, 'elder', 0.1, FLOOR2_Y_M, loftZ - 0.35, 2);

      this.stations.push(
        {
          floor: 1, xM: -1.6, zM: 1.2,
          label: '一楼丹炉灵火 · 洗髓回春 (+48HP +26怒气)!', color: '#5EEAD4',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 48); p.rage = Math.min(100, p.rage + 26); },
        },
        {
          floor: 2, xM: -1.2, zM: loftZ + 0.1,
          label: '二楼秘传剑阁 · 灵火淬刃悟道 (攻击+15% +35怒气)!', color: '#38BDF8',
          apply: (p) => { p.atkMult = Math.min(1.6, (p.atkMult || 1) + 0.15); p.rage = Math.min(100, p.rage + 35); p.hype += 320; },
        }
      );
      return;
    }

    // Bank / Auction / Zoo Aquarium / 404 Apartment Multi-Floor Layout
    if (type === 'zoo_aquarium') {
      for (const [tx, col] of [[-3.4, '#22D3EE'], [-0.6, '#FB7185']]) {
        addBox(root, 1.32, 0.34, 1.32, metalMat, tx, 0.27, 0.85);
        const water = new THREE.Mesh(
          new THREE.CylinderGeometry(0.54, 0.54, 1.72, 10),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.46 })
        );
        water.position.set(tx, 1.28, 0.85);
        water.userData.skipNormalPass = true;
        root.add(water);
      }
    } else {
      addBox(root, 2.2, 0.05, 4.4, redClothMat, -1.4, 0.11, 1.2, false);
      addBox(root, 3.0, 1.0, 0.88, stoneMat, -1.4, 0.55, -0.15);
      addBox(root, 3.1, 0.12, 0.94, goldMat, -1.4, 1.10, -0.15);
    }
    // 2F Vault / Observation Deck
    addBox(root, 2.2, 0.88, 0.92, goldMat, -2.4, FLOOR2_Y_M + 0.44, loftZ - 0.55);
    this._spawnIndoorNpc(root, isHorror ? 'horror' : 'vip', -0.6, FLOOR2_Y_M, loftZ - 0.35, 2);

    this.stations.push(
      {
        floor: 1, xM: -1.4, zM: 1.1,
        label: isHorror ? '一楼夜光庇护 · 镇魂回血 (+42HP)!' : '一楼礼宾大堂 · 黑卡充能 (+32怒气 +260爽度)!',
        color: isHorror ? '#22D3EE' : '#FACC15',
        apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 42); p.rage = Math.min(100, p.rage + 32); p.hype += 260; },
      },
      {
        floor: 2, xM: -2.0, zM: loftZ + 0.1,
        label: isHorror ? '二楼404观测室 · 规则免疫护盾 (4秒无敌 · 攻击+14%)!' : '二楼至尊金库 · 千亿黑卡觉醒 (攻击+15% · 满怒)!',
        color: isHorror ? '#FB7185' : '#FDE047',
        apply: (p) => { p.atkMult = Math.min(1.6, (p.atkMult || 1) + 0.15); p.invuln = Math.max(p.invuln, 4.0); p.rage = 100; p.hype += 380; },
      }
    );
  }

  /**
   * Updates player floor movement, 3D staircase climbing (`1F <-> 2F <-> 3F`), bounds clamping, and automatic EXIT mat detection.
   * Returns `{ exited: true, returnPos }` when player steps out the 1F front exit mat.
   */
  updatePlayerInInterior(engine, dt) {
    if (!this.isActive() || !engine?.player) return null;
    if (this._entryGraceTimer > 0) this._entryGraceTimer = Math.max(0, this._entryGraceTimer - dt);

    const p = engine.player;
    const relXM = (p.x - INTERIOR_CENTER_X) / PX_PER_UNIT;
    const relZM = (p.y - INTERIOR_CENTER_Y) / PX_PER_UNIT;

    const halfW = ROOM_W_M * 0.5 - 0.68;
    const halfD = ROOM_D_M * 0.5 - 0.58;
    let clampedXM = Math.max(-halfW, Math.min(halfW, relXM));
    let clampedZM = Math.max(-halfD, Math.min(halfD, relZM));

    // Staircase 1F <-> 2F zone (`xM in [3.05, 5.05]`, `zM in [-1.25, 2.55]`)
    const onStair12 = clampedXM >= 3.05 && clampedZM >= -1.35 && clampedZM <= 2.65;
    const onLoft2 = clampedZM <= -0.65;
    const onStair23 = this.totalFloors >= 3 && this.playerFloor >= 2 && clampedXM >= 0.15 && clampedXM <= 2.25 && clampedZM <= -1.25;
    const onLoft3 = this.totalFloors >= 3 && this.playerFloor >= 2 && clampedXM <= 0.45 && clampedZM <= -1.55 && this.playerHeightM > FLOOR2_Y_M + 0.8;

    if (onLoft3) {
      this.playerFloor = 3;
      this.playerHeightM = FLOOR3_Y_M;
      clampedZM = Math.min(-1.65, clampedZM);
    } else if (onStair23) {
      const u23 = Math.max(0, Math.min(1, (2.10 - clampedXM) / 1.75));
      this.playerHeightM = FLOOR2_Y_M + u23 * (FLOOR3_Y_M - FLOOR2_Y_M);
      this.playerFloor = u23 > 0.55 ? 3 : 2;
    } else if (onStair12) {
      const u12 = Math.max(0, Math.min(1, (2.45 - clampedZM) / (2.45 - (-1.15))));
      this.playerHeightM = u12 * FLOOR2_Y_M;
      this.playerFloor = u12 > 0.55 ? 2 : 1;
    } else if (this.playerFloor >= 2) {
      // Keep player safely behind 2F mezzanine railing unless descending the East staircase!
      if (clampedZM > -0.78 && clampedXM < 3.05) {
        clampedZM = -0.78;
      }
      this.playerFloor = 2;
      this.playerHeightM = FLOOR2_Y_M;
    } else {
      this.playerFloor = 1;
      this.playerHeightM = 0;
    }

    p.x = INTERIOR_CENTER_X + clampedXM * PX_PER_UNIT;
    p.y = INTERIOR_CENTER_Y + clampedZM * PX_PER_UNIT;
    p.elevationPx = this.playerHeightM * PX_PER_UNIT;

    // Live-animate all 2D modular pixel indoor NPCs (turning to greet player + rich idle fidgets!)
    for (const npc of (this.indoorNpcs || [])) {
      const dxM = clampedXM - npc.group.position.x;
      if (Math.abs(dxM) > 0.25) npc.facing = dxM >= 0 ? 1 : -1;
      npc.rig.update(dt, { vx: 0, vy: 0, facing: npc.facing });
      npc.accum += dt;
      if (npc.accum >= 0.065) {
        npc.accum = 0;
        renderIndoorNpcCanvas(npc);
      }
    }

    // Check 1F Front Exit Doormat (`xM in [-1.35, 1.35], zM >= ROOM_D_M * 0.5 - 0.95`)
    if (this._entryGraceTimer <= 0 && this.playerFloor === 1 && Math.abs(clampedXM) < 1.35 && clampedZM >= ROOM_D_M * 0.5 - 0.92 && (p.vy || 0) >= -5) {
      const ret = this.exitBuilding();
      return { exited: true, ...ret };
    }
    return null;
  }

  tryInteractCurrentFloor(engine, manual = false) {
    if (!this.isActive() || !engine?.player) return false;
    const p = engine.player;
    const relXM = (p.x - INTERIOR_CENTER_X) / PX_PER_UNIT;
    const relZM = (p.y - INTERIOR_CENTER_Y) / PX_PER_UNIT;

    // Pressing [E] near 1F front exit mat also exits cleanly!
    if (manual && this.playerFloor === 1 && Math.abs(relXM) < 1.8 && relZM > ROOM_D_M * 0.5 - 1.65) {
      return 'EXIT_NOW';
    }

    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      if (st.floor !== this.playerFloor) continue;
      if (Math.hypot(relXM - st.xM, relZM - st.zM) <= (manual ? 2.6 : 1.7)) {
        const cdKey = `mf_${this.activeSpec?.id}_F${st.floor}_${i}`;
        if ((engine._loreCooldowns.get(cdKey) || 0) > 0) {
          if (manual) {
            engine.floatTexts.push({
              x: p.x, y: p.y - 46,
              text: `${st.floor}F 设施冷却中`,
              color: '#94A3B8', scale: 1.0, life: 0.8, maxLife: 0.8,
            });
          }
          return false;
        }
        engine._loreCooldowns.set(cdKey, 16.0);
        st.apply(p);
        engine.audio?.playChoiceConfirm?.();
        engine.effects.push({
          kind: 'shockwave',
          x: p.x, y: p.y,
          zPx: p.elevationPx || 0,
          radius: 76,
          color: st.color,
          life: 0.34, maxLife: 0.34,
        });
        engine.floatTexts.push({
          x: p.x, y: p.y - 58,
          text: st.label,
          color: st.color,
          scale: 1.22,
          life: 1.4, maxLife: 1.4,
        });
        engine._emitHud?.();
        return true;
      }
    }
    return false;
  }

  getLocationBadge() {
    if (!this.activeSpec) return '';
    return `${this.activeSpec.sign || '室内'} · ${this.playerFloor}F/${this.totalFloors}F`;
  }
}
