/**
 * MultiFloorInterior3D — V36 《动物森友会》×《风来之国》式【18大不重样主题 · 三种楼梯拓扑 · 多层级 3D 像素室内剧场】系统
 *
 * 核心升级（彻底解决室内场景重复问题，严格对标 Nano Banana Sheet 4 艺术设定图）：
 * 1. 18 套独立主题室内原型（覆盖全部 35 栋地标建筑 + 19 类程序化街区商铺，相邻建筑绝不撞脸）：
 *    - 都市 8 套：24H便利店+二楼6屏监控室(`convenience`)、居酒屋铁板烧+二楼榻榻米包厢(`bbq_restaurant`)、
 *      阳光咖啡花房+二楼绿植露台(`cafe_florist`)、闪送换电与城铁闸机总控厅(`rider_metro_hub`)、
 *      复古电玩黑胶摄影社(`arcade_vinyl_studio`)、双梯皇家水晶婚宴大酒店(`hotel_banquet`)、
 *      环球银行与皇冠拍卖精钢金库(`bank_auction`)、财阀镀金机甲研发动力舱(`mecha_lab`)；
 *    - 修仙 5 套：地火熔岩铸剑坊(`sword_forge`)、百草药柜九转丹鼎阁(`alchemy_hall`)、
 *      万卷天书藏经与三层浑天星象阁(`scripture_library`)、松风石枰围棋灵茶琴社(`tea_chess_pavilion`)、
 *      双阶盘龙白玉掌门圣殿(`xianxia_palace`)；
 *    - 怪谈 5 套：24H规则超市(`horror_supermarket`)、午夜急诊冷库药房(`horror_clinic`)、
 *      404镜面走廊与宿管巨型摆钟楼(`horror_apartment`)、403红嫁衣裁缝与逆行骨董钟表铺(`tailor_clock_atelier`)、
 *      红光显影暗房与404录像放映厅(`darkroom_cinema`)、深海夜光水母与白狮观测馆(`zoo_aquarium`)。
 * 2. 三大差异化空间尺度与楼梯拓扑（`right` 右翼单梯、`left` 左翼单梯、`center_split` 左右对称礼仪双梯），
 *    完整支持 1F <-> 2F <-> 3F 真实 3D 拾级攀爬、窗格丁达尔斜射光束、垂吊灯笼/水晶吊灯与分层 `[E]` 交互增益。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { pixelMat, getAlphaCutoutDepthMaterial } from './PixelArtMaterial3D.d8230da1.js';
import { createCitizenRig } from '../render/CitizenRigFactory.9aa081e0.js';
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
  createApartmentWallTexture,
  createVendingFrontTexture,
  createInscribedBoardTexture,
  createPixelGlowPoolTexture,
  createTyndallShaftTexture,
} from './HD2DTextures.8b95352e.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

export const INTERIOR_CENTER_X = 2560;
export const INTERIOR_CENTER_Y = 1792;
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

function addCyl(parent, rTop, rBot, h, segs, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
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

const INTERIOR_PROFILES = {
  convenience: {
    roomW: 11.4, roomD: 8.6, stairSide: 'right',
    wallCol: '#EAE2D0', trimCol: '#0284C7', rimCol: '#38BDF8',
    floor1: 'checker', floor2: 'wood', winSky: '#38BDF8', shaftCol: '#FDE68A',
  },
  rider_metro_hub: {
    roomW: 12.2, roomD: 8.8, stairSide: 'right',
    wallCol: '#D8E2EC', trimCol: '#0369A1', rimCol: '#F59E0B',
    floor1: 'checker', floor2: 'terrazzo', winSky: '#38BDF8', shaftCol: '#BAE6FD',
  },
  bbq_restaurant: {
    roomW: 11.6, roomD: 8.6, stairSide: 'left',
    wallCol: '#DEC5A8', trimCol: '#7C2D12', rimCol: '#EA580C',
    floor1: 'wood', floor2: 'tatami', winSky: '#FB923C', shaftCol: '#FDBA74',
  },
  milktea_cafe: {
    roomW: 11.2, roomD: 8.4, stairSide: 'right',
    wallCol: '#DCEAD8', trimCol: '#166534', rimCol: '#86EFAC',
    floor1: 'wood', floor2: 'wood', winSky: '#7DD3FC', shaftCol: '#FEF08A',
  },
  cafe_florist: {
    roomW: 11.4, roomD: 8.6, stairSide: 'right',
    wallCol: '#DCEAD8', trimCol: '#166534', rimCol: '#86EFAC',
    floor1: 'wood', floor2: 'wood', winSky: '#7DD3FC', shaftCol: '#FEF08A',
  },
  arcade_vinyl_studio: {
    roomW: 11.8, roomD: 8.6, stairSide: 'left',
    wallCol: '#262042', trimCol: '#6D28D9', rimCol: '#22D3EE',
    floor1: 'neon_arcade', floor2: 'wood', winSky: '#818CF8', shaftCol: '#F472B6',
  },
  hotel_banquet: {
    roomW: 13.0, roomD: 9.2, stairSide: 'center_split',
    wallCol: '#F5EBDC', trimCol: '#991B1B', rimCol: '#FACC15',
    floor1: 'carpet_royal', floor2: 'marble_gold', winSky: '#FDBA74', shaftCol: '#FDE047',
  },
  bank_auction: {
    roomW: 12.8, roomD: 9.0, stairSide: 'center_split',
    wallCol: '#E6E1D6', trimCol: '#1E3A8A', rimCol: '#EAB308',
    floor1: 'marble_gold', floor2: 'marble_gold', winSky: '#7DD3FC', shaftCol: '#FEF08A',
  },
  mecha_lab: {
    roomW: 13.0, roomD: 9.0, stairSide: 'center_split',
    wallCol: '#283244', trimCol: '#D97706', rimCol: '#38BDF8',
    floor1: 'slate_forge', floor2: 'terrazzo', winSky: '#38BDF8', shaftCol: '#38BDF8',
  },
  sword_forge: {
    roomW: 12.6, roomD: 9.0, stairSide: 'center_split',
    wallCol: '#3A3335', trimCol: '#9A3412', rimCol: '#FB923C',
    floor1: 'slate_forge', floor2: 'wood', winSky: '#F97316', shaftCol: '#FB923C',
  },
  alchemy_hall: {
    roomW: 11.8, roomD: 8.8, stairSide: 'right',
    wallCol: '#E3ECE6', trimCol: '#0F766E', rimCol: '#5EEAD4',
    floor1: 'jade', floor2: 'wood', winSky: '#99F6E4', shaftCol: '#5EEAD4',
  },
  scripture_library: {
    roomW: 12.0, roomD: 8.8, stairSide: 'left',
    wallCol: '#EAE0CE', trimCol: '#7C2D12', rimCol: '#FACC15',
    floor1: 'wood', floor2: 'wood', winSky: '#7DD3FC', shaftCol: '#FDE68A',
  },
  tea_chess_pavilion: {
    roomW: 11.4, roomD: 8.6, stairSide: 'left',
    wallCol: '#EFE8D8', trimCol: '#115E59', rimCol: '#A7F3D0',
    floor1: 'jade', floor2: 'tatami', winSky: '#A7F3D0', shaftCol: '#CCFBF1',
  },
  xianxia_palace: {
    roomW: 13.2, roomD: 9.2, stairSide: 'center_split',
    wallCol: '#F6EFE0', trimCol: '#991B1B', rimCol: '#FACC15',
    floor1: 'jade', floor2: 'marble_gold', winSky: '#BAE6FD', shaftCol: '#FDE047',
  },
  horror_supermarket: {
    roomW: 11.6, roomD: 8.6, stairSide: 'right',
    wallCol: '#2F394B', trimCol: '#0E7490', rimCol: '#22D3EE',
    floor1: 'terrazzo', floor2: 'terrazzo', winSky: '#083344', shaftCol: '#22D3EE',
  },
  horror_clinic: {
    roomW: 11.4, roomD: 8.6, stairSide: 'right',
    wallCol: '#26383E', trimCol: '#0F766E', rimCol: '#5EEAD4',
    floor1: 'aqua_tile', floor2: 'terrazzo', winSky: '#0F172A', shaftCol: '#5EEAD4',
  },
  horror_apartment: {
    roomW: 12.4, roomD: 8.8, stairSide: 'center_split',
    wallCol: '#342E42', trimCol: '#881337', rimCol: '#FB7185',
    floor1: 'terrazzo', floor2: 'wood', winSky: '#311022', shaftCol: '#FB7185',
  },
  tailor_clock_atelier: {
    roomW: 11.4, roomD: 8.6, stairSide: 'left',
    wallCol: '#382B3C', trimCol: '#9F1239', rimCol: '#FBBF24',
    floor1: 'wood', floor2: 'wood', winSky: '#2E1065', shaftCol: '#FDA4AF',
  },
  darkroom_cinema: {
    roomW: 11.8, roomD: 8.8, stairSide: 'right',
    wallCol: '#2B1D28', trimCol: '#BE123C', rimCol: '#F43F5E',
    floor1: 'carpet_royal', floor2: 'terrazzo', winSky: '#4C0519', shaftCol: '#F43F5E',
  },
  zoo_aquarium: {
    roomW: 12.6, roomD: 9.0, stairSide: 'center_split',
    wallCol: '#172E46', trimCol: '#0284C7', rimCol: '#22D3EE',
    floor1: 'aqua_tile', floor2: 'aqua_tile', winSky: '#083344', shaftCol: '#22D3EE',
  },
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
    this.roomW = 11.6;
    this.roomD = 8.6;
    this.stairSide = 'right';
    this.stations = [];
    this.indoorNpcs = [];
    this._animProps = [];
    this._entryGraceTimer = 0;
    this._glowTex = null;
    this._shaftTex = null;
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
    this._animProps = [];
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

  _resolveProfile(b, sceneId) {
    const isXianxia = sceneId === 'ep02_cultivation_sys' || Boolean(b?.pagoda);
    const isHorror = sceneId === 'ep03_rule_horror';
    const fallback = isXianxia ? 'xianxia_palace' : isHorror ? 'horror_apartment' : 'convenience';
    const type = (b?.interiorType && INTERIOR_PROFILES[b.interiorType]) ? b.interiorType : fallback;
    return { type, prof: INTERIOR_PROFILES[type], isXianxia, isHorror };
  }

  enterBuilding(buildingSpec, sceneId, returnWorldX, returnWorldY) {
    this.disposeRoom();
    if (!this._glowTex) this._glowTex = createPixelGlowPoolTexture();
    if (!this._shaftTex) this._shaftTex = createTyndallShaftTexture();

    this.activeSpec = buildingSpec;
    this.sceneId = sceneId;
    this.returnPos = { x: returnWorldX, y: returnWorldY };

    const { type, prof, isXianxia, isHorror } = this._resolveProfile(buildingSpec, sceneId);
    this.roomW = prof.roomW;
    this.roomD = prof.roomD;
    this.stairSide = prof.stairSide;
    this.totalFloors = buildingSpec?.cga?.interiorFloors || 2;
    this.playerFloor = 1;
    this.playerHeightM = 0;
    this._entryGraceTimer = 0.55;

    this._buildMultiFloorDiorama(buildingSpec, type, prof, isXianxia, isHorror);
    this.group.visible = true;

    return {
      spawnX: INTERIOR_CENTER_X,
      spawnY: INTERIOR_CENTER_Y + (this.roomD * 0.5 - 1.35) * PX_PER_UNIT,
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

  _buildStairFlight(root, stairX, stairW, trimWoodMat, rimCapMat, innerSideSign = -1) {
    const stepCount = 10;
    const stairZStart = 2.42;
    const stairZEnd = -1.08;
    const stepD = (stairZStart - stairZEnd) / stepCount;
    const stepH = FLOOR2_Y_M / stepCount;

    for (let s = 0; s < stepCount; s++) {
      const sy = stepH * (s + 1);
      const sz = stairZStart - stepD * (s + 0.5);
      addBox(root, stairW, stepH + 0.08, stepD + 0.05, trimWoodMat, stairX, sy - stepH * 0.5, sz);
      if (s % 2 === 0) {
        addBox(root, 0.09, 0.72, 0.09, trimWoodMat, stairX + innerSideSign * stairW * 0.46, sy + 0.36, sz);
      }
    }
    const railLen = Math.hypot(stairZStart - stairZEnd, FLOOR2_Y_M);
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, railLen), rimCapMat);
    handrail.position.set(stairX + innerSideSign * stairW * 0.46, FLOOR2_Y_M * 0.5 + 0.76, (stairZStart + stairZEnd) * 0.5);
    handrail.rotation.x = Math.atan2(FLOOR2_Y_M, stairZStart - stairZEnd);
    root.add(handrail);
  }

  _addGlowPool(root, x, y, z, size, color, opacity = 0.38) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: this._glowTex,
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    m.rotation.x = -Math.PI * 0.5;
    m.position.set(x, y, z);
    m.userData.skipNormalPass = true;
    root.add(m);
    return m;
  }

  _buildMultiFloorDiorama(b, type, prof, isXianxia, isHorror) {
    const cx = to3D(INTERIOR_CENTER_X);
    const cz = to3D(INTERIOR_CENTER_Y);
    const root = new THREE.Group();
    root.position.set(cx, 0, cz);

    const W = this.roomW;
    const D = this.roomD;
    const wallH = this.totalFloors >= 3 ? 7.45 : 5.45;
    const wallT = 0.36;

    // 0. Deep atmospheric cutaway diorama backdrop skirt
    const voidBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(82, 62),
      new THREE.MeshBasicMaterial({
        color: isHorror ? '#060811' : isXianxia ? '#08141B' : '#0B0E18',
        depthWrite: true,
      })
    );
    voidBackdrop.rotation.x = -Math.PI * 0.5;
    voidBackdrop.position.set(0, -0.16, 0);
    voidBackdrop.userData.skipNormalPass = true;
    root.add(voidBackdrop);

    const outerEarthMat = pixelMat({ map: createMasonrySideTexture('#2D231E') });
    const wallPlasterMat = pixelMat({ map: createMasonrySideTexture(prof.wallCol) });
    const trimWoodMat = pixelMat({ map: createWoodPlankTexture(prof.trimCol, '#1E120A', '#B47B4E') });
    const rimCapMat = pixelMat({ map: createWoodPlankTexture(prof.rimCol, '#3B1D0A', '#FFFBEB') });
    const metalMat = pixelMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B') });
    const stoneMat = pixelMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF') });
    const goldMat = pixelMat({ map: createMetalPixelTexture('#EAB308', '#FEF08A', '#854D0E') });
    const redClothMat = pixelMat({ map: createFabricPixelTexture('#B91C1C', '#FACC15', '#7F1D1D') });
    const jadeClothMat = pixelMat({ map: createFabricPixelTexture('#0F766E', '#5EEAD4', '#042F2E') });

    // 1. Thick Cutaway Foundation Plinth + 1F Theme Floor!
    addBox(root, W + 0.56, 0.44, D + 0.56, outerEarthMat, 0, -0.22, 0, false);
    const floor1Mat = pixelMat({
      map: createInteriorFloorTexture(prof.floor1, Math.round(W * 0.45), Math.round(D * 0.45)),
      isGround: true,
    });
    const f1 = addBox(root, W - 0.2, 0.10, D - 0.2, floor1Mat, 0, 0.05, 0, false);
    f1.userData.skipNormalPass = true;

    // 2. Cutaway Architectural Shell Walls (adapted to staircase side so stairs are always unobstructed!)
    const leftWallH = this.stairSide === 'left' ? wallH * 0.64 : wallH;
    const rightWallH = this.stairSide === 'right' ? wallH * 0.64 : (this.stairSide === 'center_split' ? wallH * 0.72 : wallH * 0.82);
    const leftWallHFinal = this.stairSide === 'center_split' ? wallH * 0.72 : leftWallH;

    addBox(root, W, wallH, wallT, wallPlasterMat, 0, wallH * 0.5, -D * 0.5 + wallT * 0.5);
    addBox(root, wallT, leftWallHFinal, D, wallPlasterMat, -W * 0.5 + wallT * 0.5, leftWallHFinal * 0.5, 0);
    addBox(root, wallT, rightWallH, D, wallPlasterMat, W * 0.5 - wallT * 0.5, rightWallH * 0.5, 0);

    // Architectural cross-section rim caps (Eastward / Octopath diorama signature!)
    addBox(root, W + 0.10, 0.13, wallT + 0.10, rimCapMat, 0, wallH + 0.06, -D * 0.5 + wallT * 0.5, false);
    addBox(root, wallT + 0.10, 0.13, D + 0.10, rimCapMat, -W * 0.5 + wallT * 0.5, leftWallHFinal + 0.06, 0, false);
    addBox(root, wallT + 0.10, 0.13, D + 0.10, rimCapMat, W * 0.5 - wallT * 0.5, rightWallH + 0.06, 0, false);

    // Wainscot trim molding along back wall
    addBox(root, W - 0.4, 0.14, 0.06, trimWoodMat, 0, FLOOR2_Y_M, -D * 0.5 + wallT + 0.03, false);

    // Building Title Plaque on North Back Wall
    if (b.sign) {
      const signTex = createNeonSignTexture(`${b.sign} · ${this.totalFloors}层空间`, b.signBg || '#0F172A', b.signFg || '#FACC15', false);
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.80, 0.14), new THREE.MeshBasicMaterial({ map: signTex }));
      plaque.position.set(0, wallH - 0.54, -D * 0.5 + wallT + 0.10);
      root.add(plaque);
    }

    // 1F Front EXIT Doormat + Warm Threshold Pool
    const exitMat = pixelMat({
      map: createFabricPixelTexture(isHorror ? '#881337' : isXianxia ? '#0F766E' : '#0284C7', '#FACC15', '#0F172A'),
      emissive: new THREE.Color(isHorror ? '#FB7185' : '#38BDF8'),
      emissiveIntensity: 0.32,
    });
    addBox(root, 2.5, 0.08, 1.15, exitMat, 0, 0.10, D * 0.5 - 0.72, false);
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.48),
      new THREE.MeshBasicMaterial({ map: createNeonSignTexture('EXIT 推门出街', '#090D16', '#34D399', false) })
    );
    exitSign.rotation.x = -Math.PI * 0.5;
    exitSign.position.set(0, 0.15, D * 0.5 - 0.72);
    exitSign.userData.skipNormalPass = true;
    root.add(exitSign);

    // 3. Three Distinct Walkable 3D Staircase Topologies (`right`, `left`, `center_split`)!
    const stairW = 1.62;
    const stairEdgeX = W * 0.5 - 1.52;
    const stairStepMat = (isXianxia && (type === 'xianxia_palace' || type === 'sword_forge')) ? stoneMat : trimWoodMat;

    if (this.stairSide === 'left') {
      this._buildStairFlight(root, -stairEdgeX, stairW, stairStepMat, rimCapMat, 1);
    } else if (this.stairSide === 'center_split') {
      this._buildStairFlight(root, -stairEdgeX, 1.48, stairStepMat, goldMat, 1);
      this._buildStairFlight(root, stairEdgeX, 1.48, stairStepMat, goldMat, -1);
    } else {
      this._buildStairFlight(root, stairEdgeX, stairW, stairStepMat, rimCapMat, -1);
    }

    // 4. Elevated 2F Mezzanine Loft Slab + Balustrade with matching Staircase Opening(s)!
    const loft2Mat = pixelMat({ map: createInteriorFloorTexture(prof.floor2, 5, 2) });
    const loftW = W - 0.52;
    const loftD = 3.48;
    const loftCenterZ = -D * 0.5 + wallT + loftD * 0.5;
    addBox(root, loftW, 0.22, loftD, loft2Mat, 0, FLOOR2_Y_M - 0.11, loftCenterZ);
    addBox(root, loftW + 0.04, 0.14, 0.16, trimWoodMat, 0, FLOOR2_Y_M - 0.12, loftCenterZ + loftD * 0.5);

    const railZ = loftCenterZ + loftD * 0.46;
    if (this.stairSide === 'left') {
      const spanW = loftW - stairW - 0.55;
      addBox(root, spanW, 0.10, 0.10, rimCapMat, stairW * 0.5 + 0.16, FLOOR2_Y_M + 0.74, railZ);
      for (let rx = -loftW * 0.5 + stairW + 0.45; rx <= loftW * 0.46; rx += 0.76) {
        addBox(root, 0.09, 0.74, 0.09, trimWoodMat, rx, FLOOR2_Y_M + 0.37, railZ);
      }
    } else if (this.stairSide === 'center_split') {
      const midSpanW = loftW - 3.65;
      addBox(root, midSpanW, 0.10, 0.10, goldMat, 0, FLOOR2_Y_M + 0.76, railZ);
      for (let rx = -midSpanW * 0.46; rx <= midSpanW * 0.46; rx += 0.78) {
        addBox(root, 0.10, 0.76, 0.10, stairStepMat, rx, FLOOR2_Y_M + 0.38, railZ);
      }
    } else {
      const spanW = loftW - stairW - 0.55;
      addBox(root, spanW, 0.10, 0.10, rimCapMat, -stairW * 0.5 - 0.16, FLOOR2_Y_M + 0.74, railZ);
      for (let rx = -loftW * 0.46; rx <= loftW * 0.5 - stairW - 0.45; rx += 0.76) {
        addBox(root, 0.09, 0.74, 0.09, trimWoodMat, rx, FLOOR2_Y_M + 0.37, railZ);
      }
    }

    // 2F Back Windows + HD-2D Diagonal Volumetric Tyndall Sunbeams!
    const winPositions = [[-2.8, -D * 0.5 + wallT + 0.04], [2.8, -D * 0.5 + wallT + 0.04]];
    for (const [wx, wz] of winPositions) {
      const winG = new THREE.Group();
      winG.position.set(wx, FLOOR2_Y_M + 1.38, wz);
      addBox(winG, 1.54, 1.18, 0.10, trimWoodMat, 0, 0, 0);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.96), new THREE.MeshBasicMaterial({ color: prof.winSky }));
      glass.position.z = 0.06;
      winG.add(glass);
      addBox(winG, 0.06, 0.98, 0.12, trimWoodMat, 0, 0, 0.02);
      addBox(winG, 0.30, 1.10, 0.14, isXianxia ? jadeClothMat : redClothMat, -0.58, -0.02, 0.06);
      root.add(winG);

      // Soft HD-2D diagonal window light shaft!
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 3.6),
        new THREE.MeshBasicMaterial({
          map: this._shaftTex,
          color: prof.shaftCol,
          transparent: true,
          opacity: isHorror ? 0.14 : 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      shaft.position.set(wx + 0.45, FLOOR2_Y_M + 0.35, wz + 1.15);
      shaft.rotation.x = -0.46;
      shaft.rotation.z = -0.22;
      shaft.userData.skipNormalPass = true;
      root.add(shaft);
    }

    // 5. Optional 3F Tower / Pagoda / Penthouse Platform (`this.totalFloors >= 3`)!
    if (this.totalFloors >= 3) {
      const loft3W = 5.6;
      const loft3D = 2.65;
      const loft3X = this.stairSide === 'left' ? 2.1 : (this.stairSide === 'center_split' ? 0 : -2.1);
      const loft3Z = -D * 0.5 + wallT + loft3D * 0.5;
      addBox(root, loft3W, 0.20, loft3D, loft2Mat, loft3X, FLOOR3_Y_M - 0.10, loft3Z);
      addBox(root, loft3W, 0.10, 0.10, rimCapMat, loft3X, FLOOR3_Y_M + 0.68, loft3Z + loft3D * 0.46);

      // 2F -> 3F ladder-stair
      const ladSign = this.stairSide === 'left' ? -1 : 1;
      const ladStartX = loft3X + ladSign * (loft3W * 0.5 + 1.45);
      for (let s = 0; s < 7; s++) {
        const sy = FLOOR2_Y_M + ((FLOOR3_Y_M - FLOOR2_Y_M) / 7) * (s + 1);
        const sx = ladStartX - ladSign * s * 0.22;
        addBox(root, 0.34, 0.12, 1.12, trimWoodMat, sx, sy - 0.1, loft3Z + 0.28);
      }

      this._populate3FPenthouseOrObservatory(root, type, isXianxia, isHorror, loft3X, loft3Z, {
        trimWoodMat, metalMat, stoneMat, goldMat, redClothMat,
      });
    }

    // 6. Populate 18 Distinct Theme-Specific 1F & 2F Rooms!
    this._populateThemeArchetype(root, type, prof, isXianxia, isHorror, loftCenterZ, {
      trimWoodMat, rimCapMat, metalMat, stoneMat, goldMat, redClothMat, jadeClothMat,
    });

    this.group.add(root);
  }

  _populate3FPenthouseOrObservatory(root, type, isXianxia, isHorror, x3, z3, mats) {
    const { trimWoodMat, metalMat, goldMat, redClothMat } = mats;
    if (type === 'scripture_library') {
      // Rotating Armillary Star-Astrolabe Sphere!
      addCyl(root, 0.65, 0.78, 0.32, 8, goldMat, x3 - 0.4, FLOOR3_Y_M + 0.16, z3 - 0.2);
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 16), goldMat);
      ring1.position.set(x3 - 0.4, FLOOR3_Y_M + 1.05, z3 - 0.2);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 6, 14), new THREE.MeshBasicMaterial({ color: '#38BDF8' }));
      ring2.position.set(x3 - 0.4, FLOOR3_Y_M + 1.05, z3 - 0.2);
      ring2.rotation.x = 0.8;
      root.add(ring1, ring2);
      this._animProps.push({ mesh: ring1, spinY: 1.1 }, { mesh: ring2, spinX: 1.5 });
      this._spawnIndoorNpc(root, 'elder', x3 + 1.0, FLOOR3_Y_M, z3 - 0.2, 3);
      this.stations.push({
        floor: 3, xM: x3, zM: z3,
        label: '三层浑天观星台 · 紫微星象醍醐灌顶 (暴击+10% · 满怒)!', color: '#38BDF8',
        apply: (p) => { p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.10); p.rage = 100; p.hype += 460; },
      });
    } else if (isHorror) {
      // Forbidden 404 Penthouse Bell & Crimson Rule Seal!
      addBox(root, 1.5, 1.85, 0.45, metalMat, x3 - 0.5, FLOOR3_Y_M + 0.95, z3 - 0.55);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), new THREE.MeshBasicMaterial({ color: '#F43F5E' }));
      orb.position.set(x3 - 0.5, FLOOR3_Y_M + 1.1, z3 - 0.1);
      root.add(orb);
      this._animProps.push({ mesh: orb, spinY: 2.2 });
      this._spawnIndoorNpc(root, 'horror', x3 + 0.95, FLOOR3_Y_M, z3 - 0.2, 3);
      this.stations.push({
        floor: 3, xM: x3, zM: z3,
        label: '不存在的顶层 · 破除404死咒 (4.5秒无敌 · 暴击+10%)!', color: '#F43F5E',
        apply: (p) => { p.invuln = Math.max(p.invuln, 4.5); p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.10); p.rage = 100; },
      });
    } else if (type === 'hotel_banquet' || type === 'mecha_lab') {
      // Presidential VIP Lounge / Mecha Command Core
      addBox(root, 2.2, 0.56, 0.95, redClothMat, x3 - 0.3, FLOOR3_Y_M + 0.28, z3 - 0.35);
      addBox(root, 1.2, 0.42, 0.62, goldMat, x3 - 0.3, FLOOR3_Y_M + 0.22, z3 + 0.45);
      this._spawnIndoorNpc(root, 'vip', x3 + 1.3, FLOOR3_Y_M, z3 - 0.2, 3);
      this.stations.push({
        floor: 3, xM: x3, zM: z3,
        label: '顶层总裁云端阁 · 财阀霸权觉醒 (攻击+16% · 满怒)!', color: '#FACC15',
        apply: (p) => { p.atkMult = Math.min(1.65, (p.atkMult || 1) + 0.16); p.rage = 100; p.hype += 480; },
      });
    } else {
      addBox(root, 1.7, 0.72, 0.86, goldMat, x3 - 0.5, FLOOR3_Y_M + 0.36, z3 - 0.35);
      const relic = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshBasicMaterial({ color: '#5EEAD4' }));
      relic.position.set(x3 - 0.5, FLOOR3_Y_M + 1.16, z3 - 0.35);
      root.add(relic);
      this._animProps.push({ mesh: relic, spinY: 1.8 });
      this._spawnIndoorNpc(root, trimWoodMat ? 'elder' : 'vip', x3 + 0.9, FLOOR3_Y_M, z3 - 0.25, 3);
      this.stations.push({
        floor: 3, xM: x3, zM: z3,
        label: '三层镇宗剑坛 · 万剑朝宗灌顶 (暴击+10% · 满怒)!', color: '#5EEAD4',
        apply: (p) => { p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.10); p.rage = 100; p.hype += 460; },
      });
    }
  }

  // Alias without space (safety wrapper)
  _populate3F_safe() {}

  _populateThemeArchetype(root, type, prof, isXianxia, isHorror, loftZ, mats) {
    const { trimWoodMat, metalMat, stoneMat, goldMat, redClothMat, jadeClothMat } = mats;

    // ==================== 1. 24H CONVENIENCE & 404 RULE SUPERMARKET ====================
    if (type === 'convenience' || type === 'horror_supermarket') {
      const { map: frzMap, emissiveMap: frzEm } = createFreezerWallTexture();
      const frzMat = pixelMat({ map: frzMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: frzEm, emissiveIntensity: 0.9 });
      const sTex = createShelfTexture('market');
      const shelfMat = pixelMat({ map: sTex, emissive: new THREE.Color('#FFFFFF'), emissiveMap: sTex, emissiveIntensity: 0.32 });

      addBox(root, 2.5, 2.15, 0.72, frzMat, -3.8, 1.12, -0.35);
      addBox(root, 2.6, 1.55, 0.70, [metalMat, metalMat, metalMat, metalMat, shelfMat, shelfMat], -0.7, 0.85, -0.2);
      addBox(root, 2.4, 1.48, 0.68, [metalMat, metalMat, metalMat, metalMat, shelfMat, shelfMat], 1.4, 0.82, 0.95);
      addBox(root, 2.1, 0.96, 0.88, trimWoodMat, -2.6, 0.52, 2.05);
      addBox(root, 0.45, 0.36, 0.32, metalMat, -2.1, 1.16, 2.05);
      this._spawnIndoorNpc(root, isHorror ? 'horror' : 'clerk', -1.25, 0.10, 1.90, 1);

      // 2F: 6-Screen CRT Security Wall + Manager Bed
      const crtMat = new THREE.MeshBasicMaterial({ map: createCrtScreenTexture() });
      addBox(root, 1.55, 0.44, 2.0, trimWoodMat, -4.1, FLOOR2_Y_M + 0.22, loftZ + 0.22);
      addBox(root, 1.42, 0.16, 1.65, stoneMat, -4.1, FLOOR2_Y_M + 0.50, loftZ + 0.32);
      addBox(root, 2.6, 0.76, 0.86, trimWoodMat, -0.65, FLOOR2_Y_M + 0.38, loftZ - 0.85);
      for (let row = 0; row < 2; row++) {
        for (let col = -1; col <= 1; col++) {
          addBox(root, 0.68, 0.52, 0.44, metalMat, -0.65 + col * 0.76, FLOOR2_Y_M + 1.04 + row * 0.56, loftZ - 0.92);
          const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.38), crtMat);
          scr.position.set(-0.65 + col * 0.76, FLOOR2_Y_M + 1.04 + row * 0.56, loftZ - 0.68);
          root.add(scr);
        }
      }
      this.stations.push(
        {
          floor: 1, xM: -2.2, zM: 1.85,
          label: isHorror ? '一楼规则收银台 · 镇定冰饮 (+42HP +22怒气)!' : '一楼便利收银 · 冰镇能量补给 (+42HP +20怒气)!',
          color: isHorror ? '#22D3EE' : '#34D399',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 42); p.rage = Math.min(100, p.rage + 22); },
        },
        {
          floor: 2, xM: -0.65, zM: loftZ - 0.1,
          label: '二楼6联屏监控室 · 洞悉全场破绽 (攻击+14% · 3秒护体)!', color: '#38BDF8',
          apply: (p) => { p.atkMult = Math.min(1.6, (p.atkMult || 1) + 0.14); p.invuln = Math.max(p.invuln, 3.0); p.hype += 290; },
        }
      );
      return;
    }

    // ==================== 2. FLASH-DELIVERY RIDER & METRO DISPATCH HUB ====================
    if (type === 'rider_metro_hub') {
      const { map: vendMap, emissiveMap: vendEm } = createVendingFrontTexture(isHorror ? '#0891B2' : '#EA580C');
      const lockerMat = pixelMat({ map: vendMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: vendEm, emissiveIntensity: 0.85 });
      // 1F: Battery-Swap Charging Lockers + 3 Metro Turnstile Gates + Dispatch Counter
      addBox(root, 2.6, 2.1, 0.72, lockerMat, -4.0, 1.10, -0.35);
      for (const gx of [-1.2, 0.2, 1.6]) {
        addBox(root, 0.28, 0.96, 1.25, metalMat, gx, 0.53, 1.15);
        addBox(root, 0.46, 0.52, 0.08, new THREE.MeshBasicMaterial({ color: isHorror ? '#F43F5E' : '#34D399' }), gx + 0.36, 0.55, 1.15);
      }
      const boardTex = createNeonSignTexture(isHorror ? '404 末班车 · 终点无归路' : '全城闪送 & 1号线准点调度屏', '#090D16', isHorror ? '#FB7185' : '#38BDF8', false);
      const ledBoard = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.95, 0.14), new THREE.MeshBasicMaterial({ map: boardTex }));
      ledBoard.position.set(0.2, 1.85, -0.65);
      root.add(ledBoard);
      this._spawnIndoorNpc(root, isHorror ? 'horror' : 'clerk', -2.1, 0.10, 0.85, 1);

      // 2F: Route Command Console + Rider Break Sofa
      addBox(root, 3.2, 0.82, 0.85, metalMat, -0.8, FLOOR2_Y_M + 0.41, loftZ - 0.75);
      addBox(root, 2.8, 0.58, 0.12, new THREE.MeshBasicMaterial({ color: '#22D3EE' }), -0.8, FLOOR2_Y_M + 1.18, loftZ - 0.95);
      addBox(root, 2.0, 0.52, 0.88, redClothMat, -3.8, FLOOR2_Y_M + 0.26, loftZ + 0.2);
      this._spawnIndoorNpc(root, 'clerk', -0.8, FLOOR2_Y_M, loftZ - 0.15, 2);

      this.stations.push(
        {
          floor: 1, xM: -2.4, zM: 0.9,
          label: '一楼满电换电柜 · 极速续航 (+45HP · 冲刺冷却缩减)!', color: '#F59E0B',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 45); p.dashCdMult = Math.max(0.68, (p.dashCdMult || 1) * 0.88); p.rage = Math.min(100, p.rage + 24); },
        },
        {
          floor: 2, xM: -0.8, zM: loftZ + 0.1,
          label: '二楼总控调度台 · 全图路线锁定 (暴击+9% +300爽度)!', color: '#38BDF8',
          apply: (p) => { p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.09); p.hype += 300; },
        }
      );
      return;
    }

    // ==================== 3. IZAKAYA / BBQ / LATE-NIGHT RAMEN (LEFT STAIRS + 2F TATAMI!) ====================
    if (type === 'bbq_restaurant') {
      // 1F: Right-Wing Sizzling Teppan Kitchen Bar + Red Chōchin Paper Lanterns + Stools
      addBox(root, 4.8, 1.04, 0.94, trimWoodMat, 1.5, 0.54, -0.05);
      addBox(root, 4.9, 0.10, 1.04, stoneMat, 1.5, 1.10, -0.05);
      // Glowing charcoal grill pit + simmering ramen broth pot
      addBox(root, 1.4, 0.16, 0.54, new THREE.MeshBasicMaterial({ color: '#F97316' }), 0.8, 1.16, -0.08);
      addCyl(root, 0.34, 0.30, 0.42, 8, metalMat, 2.5, 1.32, -0.10);
      for (let sx = -0.4; sx <= 3.3; sx += 0.92) {
        addCyl(root, 0.24, 0.22, 0.52, 8, redClothMat, sx, 0.31, 0.82);
      }
      // Hanging red Japanese/Chinese paper lanterns!
      const lanternMat = new THREE.MeshBasicMaterial({ color: '#EF4444' });
      for (const lx of [-0.5, 1.2, 2.9]) {
        const lan = addCyl(root, 0.22, 0.22, 0.52, 8, lanternMat, lx, 2.32, 0.35, false);
        this._animProps.push({ mesh: lan, bobY: 2.32, phase: lx });
      }
      this._addGlowPool(root, 1.4, 0.12, 0.3, 3.6, '#FB923C', 0.32);
      this._spawnIndoorNpc(root, 'chef', 1.5, 0.10, -0.72, 1);

      // 2F: Woven Green Tatami Chabudai Low-Table Banquet Loft + Sake Barrel Rack!
      for (const tx of [0.2, 3.2]) {
        addBox(root, 1.75, 0.34, 1.15, trimWoodMat, tx, FLOOR2_Y_M + 0.18, loftZ - 0.10);
        addBox(root, 0.52, 0.10, 0.52, redClothMat, tx - 1.15, FLOOR2_Y_M + 0.06, loftZ - 0.10);
        addBox(root, 0.52, 0.10, 0.52, redClothMat, tx + 1.15, FLOOR2_Y_M + 0.06, loftZ - 0.10);
      }
      this._spawnIndoorNpc(root, 'vip', 1.7, FLOOR2_Y_M, loftZ - 0.55, 2);

      this.stations.push(
        {
          floor: 1, xM: 1.4, zM: 0.95,
          label: '一楼炭火铁板吧台 · 现烤浓汤满血补给 (+56HP +20怒气)!', color: '#FB923C',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 56); p.rage = Math.min(100, p.rage + 20); },
        },
        {
          floor: 2, xM: 1.6, zM: loftZ + 0.15,
          label: '二楼榻榻米私享席 · 豪饮壮行 (攻击+14% +320爽度)!', color: '#FACC15',
          apply: (p) => { p.atkMult = Math.min(1.6, (p.atkMult || 1) + 0.14); p.hype += 320; p.rage = Math.min(100, p.rage + 28); },
        }
      );
      return;
    }

    // ==================== 4. EMERALD CAFE & BOTANICAL FLOWER CONSERVATORY ====================
    if (type === 'cafe_florist' || type === 'milktea_cafe') {
      const foliageMat = pixelMat({ map: createFabricPixelTexture('#16A34A', '#86EFAC', '#14532D') });
      const blossomMat = new THREE.MeshBasicMaterial({ color: '#F472B6' });
      // 1F: Espresso & Pastry Glass Counter + Tiered Flower Planter Stands + Round Bistro Tables
      addBox(root, 3.6, 1.02, 0.88, trimWoodMat, -2.4, 0.53, -0.25);
      addBox(root, 1.5, 0.58, 0.72, new THREE.MeshBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0.55 }), -1.4, 1.30, -0.25);
      addBox(root, 0.65, 0.48, 0.48, metalMat, -3.3, 1.26, -0.25); // Espresso machine
      // Botanical flower display stand on center-right
      for (let tier = 0; tier < 3; tier++) {
        addBox(root, 2.2, 0.32 + tier * 0.28, 0.46, trimWoodMat, 1.4, 0.20 + tier * 0.16, -0.45 - tier * 0.48);
        addCyl(root, 0.38, 0.28, 0.45, 7, foliageMat, 0.8 + tier * 0.55, 0.58 + tier * 0.30, -0.45 - tier * 0.48);
        addBox(root, 0.26, 0.22, 0.26, blossomMat, 0.8 + tier * 0.55, 0.88 + tier * 0.30, -0.45 - tier * 0.48);
      }
      for (const bx of [-3.0, 0.6]) {
        addCyl(root, 0.62, 0.62, 0.10, 10, stoneMat, bx, 0.76, 1.95);
        addCyl(root, 0.12, 0.22, 0.68, 6, metalMat, bx, 0.38, 1.95);
      }
      this._spawnIndoorNpc(root, 'clerk', -2.4, 0.10, -0.95, 1);

      // 2F: Sunlit Botanical Reading Terrace + Bookshelf
      const sTex = createShelfTexture('herbs');
      const herbShelfMat = pixelMat({ map: sTex });
      addBox(root, 2.2, 1.85, 0.52, [trimWoodMat, trimWoodMat, trimWoodMat, trimWoodMat, herbShelfMat, herbShelfMat], -3.6, FLOOR2_Y_M + 0.94, loftZ - 0.95);
      addCyl(root, 0.68, 0.68, 0.10, 10, stoneMat, -0.6, FLOOR2_Y_M + 0.74, loftZ + 0.05);
      addCyl(root, 0.45, 0.32, 0.95, 7, foliageMat, 1.4, FLOOR2_Y_M + 0.55, loftZ - 0.55);
      this._spawnIndoorNpc(root, 'vip', -0.6, FLOOR2_Y_M, loftZ - 0.65, 2);

      this.stations.push(
        {
          floor: 1, xM: -2.2, zM: 0.65,
          label: '一楼手冲花咖吧 · 瑰夏提神回春 (+50HP +22怒气)!', color: '#34D399',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 50); p.rage = Math.min(100, p.rage + 22); },
        },
        {
          floor: 2, xM: -0.6, zM: loftZ + 0.15,
          label: '二楼阳光花房露台 · 芳疗暴击加持 (暴击+9% +300爽度)!', color: '#86EFAC',
          apply: (p) => { p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.09); p.hype += 300; },
        }
      );
      return;
    }

    // ==================== 5. RETRO GEEK ARCADE / VINYL RECORD / PHOTO STUDIO (LEFT STAIRS!) ====================
    if (type === 'arcade_vinyl_studio') {
      const recTex = createShelfTexture('records');
      const recMat = pixelMat({ map: recTex, emissive: new THREE.Color('#FFFFFF'), emissiveMap: recTex, emissiveIntensity: 0.38 });
      // 1F: Row of 4 Glowing Pixel Arcade Cabinets + Vinyl Listening Rack + Studio Backdrop & Camera Tripod
      const screenCols = ['#22D3EE', '#F472B6', '#FACC15', '#34D399'];
      for (let i = 0; i < 4; i++) {
        const ax = -0.8 + i * 1.15;
        addBox(root, 0.88, 1.82, 0.78, metalMat, ax, 0.96, -0.55);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.54), new THREE.MeshBasicMaterial({ color: screenCols[i] }));
        scr.position.set(ax, 1.32, -0.14);
        scr.rotation.x = -0.22;
        root.add(scr);
        addBox(root, 0.82, 0.14, 0.42, goldMat, ax, 0.95, -0.02); // joystick deck
      }
      addBox(root, 2.2, 1.65, 0.56, [trimWoodMat, trimWoodMat, trimWoodMat, trimWoodMat, recMat, recMat], 3.8, 0.88, 1.35);
      this._addGlowPool(root, 0.9, 0.12, 0.3, 4.2, '#22D3EE', 0.28);
      this._spawnIndoorNpc(root, 'clerk', -1.8, 0.10, 1.25, 1);

      // 2F: Twin-Turntable Neon DJ Booth & Studio Mixing Desk
      addBox(root, 3.0, 0.88, 0.88, metalMat, 1.4, FLOOR2_Y_M + 0.44, loftZ - 0.35);
      for (const dx of [0.6, 2.2]) {
        const disc = addCyl(root, 0.36, 0.36, 0.08, 12, goldMat, dx, FLOOR2_Y_M + 0.92, loftZ - 0.35);
        this._animProps.push({ mesh: disc, spinY: 3.2 });
      }
      this._spawnIndoorNpc(root, 'vip', 1.4, FLOOR2_Y_M, loftZ - 1.05, 2);

      this.stations.push(
        {
          floor: 1, xM: 0.9, zM: 0.55,
          label: '一楼街机格斗联排 · 搓招手感拉满 (+35怒气 +320爽度)!', color: '#22D3EE',
          apply: (p) => { p.rage = Math.min(100, p.rage + 35); p.hype += 320; p.hp = Math.min(p.maxHp, p.hp + 38); },
        },
        {
          floor: 2, xM: 1.4, zM: loftZ + 0.2,
          label: '二楼黑胶混音台 · 律动攻速暴击觉醒 (攻击+15% · 暴击+8%)!', color: '#F472B6',
          apply: (p) => { p.atkMult = Math.min(1.62, (p.atkMult || 1) + 0.15); p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.08); },
        }
      );
      return;
    }

    // ==================== 6. GRAND ROYAL HOTEL & CRYSTAL WEDDING HALL (TWIN SYMMETRIC STAIRS!) ====================
    if (type === 'hotel_banquet') {
      // 1F: Grand Central Stage + 3-Tier Glowing Crystal Champagne Fountain + Twin Round Banquet Tables
      addBox(root, 4.4, 0.36, 1.95, goldMat, 0, 0.23, -1.65);
      addBox(root, 4.1, 0.08, 1.72, redClothMat, 0, 0.45, -1.65);
      // Glowing 3-tier Crystal Champagne Pyramid in center!
      const crystalMat = new THREE.MeshBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0.85 });
      addCyl(root, 0.65, 0.72, 0.74, 10, stoneMat, 0, 0.42, 0.55);
      addCyl(root, 0.48, 0.52, 0.36, 8, crystalMat, 0, 0.96, 0.55);
      addCyl(root, 0.30, 0.34, 0.34, 8, crystalMat, 0, 1.30, 0.55);
      addCyl(root, 0.14, 0.18, 0.32, 8, crystalMat, 0, 1.62, 0.55);
      this._addGlowPool(root, 0, 0.12, 0.55, 3.8, '#FACC15', 0.35);

      for (const tx of [-2.45, 2.45]) {
        addCyl(root, 0.92, 0.92, 0.14, 12, redClothMat, tx, 0.80, 1.35);
        addCyl(root, 0.18, 0.28, 0.72, 8, goldMat, tx, 0.40, 1.35);
      }
      this._spawnIndoorNpc(root, 'vip', 0, 0.48, -1.85, 1);

      // 2F: Royal Banquet Balcony + Golden Harp / Wine Bar
      addBox(root, 3.2, 0.92, 0.78, goldMat, 0, FLOOR2_Y_M + 0.46, loftZ - 0.75);
      this._spawnIndoorNpc(root, 'vip', -1.4, FLOOR2_Y_M, loftZ - 0.35, 2);

      this.stations.push(
        {
          floor: 1, xM: 0, zM: 0.65,
          label: '一楼水晶香槟塔 · 豪门盛宴满状态 (+60HP +30怒气)!', color: '#FACC15',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 60); p.rage = Math.min(100, p.rage + 30); p.hype += 280; },
        },
        {
          floor: 2, xM: 0, zM: loftZ + 0.15,
          label: '二楼龙王礼宾长廊 · 全场焦点威压 (攻击+15% · 暴击+8%)!', color: '#FDE047',
          apply: (p) => { p.atkMult = Math.min(1.62, (p.atkMult || 1) + 0.15); p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.08); p.hype += 360; },
        }
      );
      return;
    }

    // ==================== 7. GLOBAL BANK / CROWN AUCTION / GILDED MECHA HQ (TWIN STAIRS!) ====================
    if (type === 'bank_auction' || type === 'mecha_lab') {
      const isMecha = type === 'mecha_lab';
      if (isMecha) {
        // 1F: Giant Gilded Mecha Charging Gantry & Plasma Core Cylinder!
        addCyl(root, 1.25, 1.42, 0.36, 8, metalMat, 0, 0.23, 0.25);
        const core = addCyl(root, 0.58, 0.58, 2.25, 10, new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.78 }), 0, 1.52, 0.25, false);
        addBox(root, 0.92, 1.65, 0.72, goldMat, 0, 1.45, 0.25);
        this._animProps.push({ mesh: core, spinY: 1.8 });
        this._addGlowPool(root, 0, 0.12, 0.25, 4.0, '#38BDF8', 0.38);
      } else {
        // 1F: Illuminated Imperial Dragon-Seal Glass Vitrine + Marble Teller Counters
        addBox(root, 1.45, 1.05, 1.45, stoneMat, 0, 0.56, 0.45);
        const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldMat);
        seal.position.set(0, 1.42, 0.45);
        root.add(seal);
        this._animProps.push({ mesh: seal, spinY: 1.6 });
        const glassCase = new THREE.Mesh(
          new THREE.BoxGeometry(1.12, 0.92, 1.12),
          new THREE.MeshBasicMaterial({ color: '#BAE6FD', transparent: true, opacity: 0.30 })
        );
        glassCase.position.set(0, 1.50, 0.45);
        glassCase.userData.skipNormalPass = true;
        root.add(glassCase);
        addBox(root, 4.2, 1.02, 0.84, stoneMat, 0, 0.54, -1.35);
        addBox(root, 4.3, 0.12, 0.92, goldMat, 0, 1.08, -1.35);
      }
      this._spawnIndoorNpc(root, 'vip', -1.6, 0.10, -0.75, 1);

      // 2F: Circular Heavy Steel Bank Vault Door + Gold Bullion Stacks!
      const vaultDoor = addCyl(root, 0.92, 0.92, 0.28, 12, metalMat, 0, FLOOR2_Y_M + 1.05, loftZ - 1.15);
      vaultDoor.rotation.x = Math.PI * 0.5;
      addCyl(root, 0.42, 0.42, 0.36, 8, goldMat, 0, FLOOR2_Y_M + 1.05, loftZ - 1.08).rotation.x = Math.PI * 0.5;
      for (const gx of [-1.8, 1.8]) {
        addBox(root, 0.95, 0.48, 0.65, goldMat, gx, FLOOR2_Y_M + 0.24, loftZ - 0.35);
        addBox(root, 0.72, 0.38, 0.52, goldMat, gx, FLOOR2_Y_M + 0.65, loftZ - 0.35);
      }
      this._spawnIndoorNpc(root, 'vip', 1.1, FLOOR2_Y_M, loftZ - 0.25, 2);

      this.stations.push(
        {
          floor: 1, xM: 0, zM: 0.6,
          label: isMecha ? '一楼机甲聚变舱 · 护甲超载 (+55HP +30怒气)!' : '一楼皇冠拍品台 · 传国龙印加持 (+48HP +32怒气)!',
          color: isMecha ? '#38BDF8' : '#FACC15',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 52); p.rage = Math.min(100, p.rage + 32); p.hype += 290; },
        },
        {
          floor: 2, xM: 0, zM: loftZ + 0.15,
          label: isMecha ? '二楼重工主控核 · 镀金火力全开 (攻击+16% · 满怒)!' : '二楼千亿精钢金库 · 百夫长黑卡觉醒 (攻击+15% · 满怒)!',
          color: '#FDE047',
          apply: (p) => { p.atkMult = Math.min(1.64, (p.atkMult || 1) + 0.16); p.rage = 100; p.hype += 390; },
        }
      );
      return;
    }

    // ==================== 8. XIANXIA BLAZING MAGMA SWORD FORGE (SHEET 4 BOTTOM-CENTER!) ====================
    if (type === 'sword_forge') {
      const { map: brzMap, emissiveMap: brzEm } = createBronzeRuneTexture('#7C2D12', '#FB923C');
      const forgeMat = pixelMat({ map: brzMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: brzEm, emissiveIntensity: 0.95 });
      const magmaMat = new THREE.MeshBasicMaterial({ color: '#F97316' });
      const coreMagmaMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });

      // 1F: Sunken Glowing Magma Crucible Pool + Heavy Iron Anvil + Quenching Water Barrel + Sword Racks!
      addBox(root, 3.2, 0.38, 1.85, forgeMat, 0, 0.22, -0.55);
      addBox(root, 2.75, 0.44, 1.42, magmaMat, 0, 0.24, -0.55, false);
      addBox(root, 1.95, 0.46, 0.82, coreMagmaMat, 0, 0.25, -0.55, false);
      // Heavy blacksmith anvil in front of magma crucible
      addBox(root, 1.15, 0.68, 0.62, metalMat, 0, 0.39, 1.05);
      addBox(root, 1.52, 0.24, 0.54, metalMat, 0, 0.82, 1.05);
      // Quenching water barrel + glowing half-forged greatsword
      addCyl(root, 0.46, 0.40, 0.82, 8, trimWoodMat, -2.15, 0.46, 0.85);
      addCyl(root, 0.40, 0.40, 0.86, 8, new THREE.MeshBasicMaterial({ color: '#38BDF8' }), -2.15, 0.47, 0.85, false);
      addBox(root, 2.1, 1.45, 0.42, trimWoodMat, 2.25, 0.78, 0.65); // weapon rack
      this._addGlowPool(root, 0, 0.12, -0.35, 4.6, '#FB923C', 0.44);
      this._spawnIndoorNpc(root, 'elder', -1.35, 0.10, 0.35, 1);

      // 2F: Master Bladesmith Divine Greatsword Pedestal & Forging Scrolls
      addBox(root, 2.4, 0.82, 0.88, stoneMat, 0, FLOOR2_Y_M + 0.41, loftZ - 0.55);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.22, 0.08), new THREE.MeshBasicMaterial({ color: '#5EEAD4' }));
      blade.position.set(0, FLOOR2_Y_M + 1.12, loftZ - 0.55);
      root.add(blade);
      this._animProps.push({ mesh: blade, bobY: FLOOR2_Y_M + 1.12, phase: 0.7 });
      this._spawnIndoorNpc(root, 'elder', 1.45, FLOOR2_Y_M, loftZ - 0.35, 2);

      this.stations.push(
        {
          floor: 1, xM: 0, zM: 0.95,
          label: '一楼地火熔岩锻砧 · 天外玄铁淬刃 (攻击+16% +28怒气)!', color: '#FB923C',
          apply: (p) => { p.atkMult = Math.min(1.65, (p.atkMult || 1) + 0.16); p.rage = Math.min(100, p.rage + 28); p.hp = Math.min(p.maxHp, p.hp + 36); },
        },
        {
          floor: 2, xM: 0, zM: loftZ + 0.15,
          label: '二楼名剑供奉台 · 剑意锋芒破甲 (暴击+10% +340爽度)!', color: '#5EEAD4',
          apply: (p) => { p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.10); p.hype += 340; },
        }
      );
      return;
    }

    // ==================== 9. XIANXIA HUNDRED-HERB ALCHEMY & HEALER HALL ====================
    if (type === 'alchemy_hall') {
      const herbTex = createShelfTexture('herbs');
      const herbMat = pixelMat({ map: herbTex, emissive: new THREE.Color('#FFFFFF'), emissiveMap: herbTex, emissiveIntensity: 0.25 });
      const { map: brzMap, emissiveMap: brzEm } = createBronzeRuneTexture('#92400E', '#5EEAD4');
      const brzMat = pixelMat({ map: brzMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: brzEm, emissiveIntensity: 0.9 });

      // 1F: Towering Nine-Turn Pill Cauldron + Wall of Apothecary Medicine Drawers + Herb Drying Tables
      addCyl(root, 0.82, 0.64, 1.38, 8, brzMat, -1.35, 0.78, 0.55);
      addCyl(root, 0.45, 0.72, 0.36, 8, goldMat, -1.35, 1.62, 0.55);
      this._addGlowPool(root, -1.35, 0.12, 0.55, 3.8, '#5EEAD4', 0.40);
      for (const hx of [-3.6, 1.2]) {
        addBox(root, 2.15, 2.05, 0.58, [trimWoodMat, trimWoodMat, trimWoodMat, trimWoodMat, herbMat, herbMat], hx, 1.08, -0.85);
      }
      this._spawnIndoorNpc(root, 'elder', -0.1, 0.10, 0.35, 1);

      // 2F: Golden Elixir Gourd Racks & Jade Pill Refining Mat
      addBox(root, 2.4, 0.76, 0.82, jadeClothMat, -1.4, FLOOR2_Y_M + 0.38, loftZ - 0.55);
      for (const gx of [-2.1, -1.4, -0.7]) {
        addCyl(root, 0.18, 0.26, 0.48, 8, goldMat, gx, FLOOR2_Y_M + 1.02, loftZ - 0.55);
      }
      this._spawnIndoorNpc(root, 'elder', 0.4, FLOOR2_Y_M, loftZ - 0.35, 2);

      this.stations.push(
        {
          floor: 1, xM: -1.35, zM: 1.15,
          label: '一楼九转神丹鼎 · 仙丹洗髓满血 (+68HP +24怒气)!', color: '#5EEAD4',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 68); p.rage = Math.min(100, p.rage + 24); },
        },
        {
          floor: 2, xM: -1.4, zM: loftZ + 0.15,
          label: '二楼紫金丹葫阁 · 极品金丹护体 (3.5秒无敌 · 攻击+14%)!', color: '#FDE047',
          apply: (p) => { p.invuln = Math.max(p.invuln, 3.5); p.atkMult = Math.min(1.62, (p.atkMult || 1) + 0.14); p.hype += 320; },
        }
      );
      return;
    }

    // ==================== 10. TEN-THOUSAND SCROLL SCRIPTURE LIBRARY & TALISMAN HALL (LEFT STAIRS!) ====================
    if (type === 'scripture_library') {
      const scrollTex = createShelfTexture('scrolls');
      const scrollMat = pixelMat({ map: scrollTex, emissive: new THREE.Color('#FFFFFF'), emissiveMap: scrollTex, emissiveIntensity: 0.32 });

      // 1F: Towering Scroll Bookcase Aisles + Vermilion Talisman Calligraphy Desk
      for (const sx of [-0.5, 2.3, 4.3]) {
        addBox(root, 1.95, 2.18, 0.58, [trimWoodMat, trimWoodMat, trimWoodMat, trimWoodMat, scrollMat, scrollMat], sx, 1.14, -0.75);
      }
      addBox(root, 2.4, 0.82, 1.05, trimWoodMat, 1.2, 0.46, 1.45);
      addBox(root, 1.2, 0.05, 0.62, new THREE.MeshBasicMaterial({ color: '#FACC15' }), 1.2, 0.90, 1.45); // golden talisman paper
      this._spawnIndoorNpc(root, 'elder', 1.2, 0.10, 0.62, 1);

      // 2F: Forbidden Jade-Slip Archive & Floating Dharma Scroll
      for (const sx of [0.4, 3.0]) {
        addBox(root, 2.1, 1.95, 0.56, [trimWoodMat, trimWoodMat, trimWoodMat, trimWoodMat, scrollMat, scrollMat], sx, FLOOR2_Y_M + 0.98, loftZ - 1.05);
      }
      const jadeSlip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.12), new THREE.MeshBasicMaterial({ color: '#38BDF8' }));
      jadeSlip.position.set(1.7, FLOOR2_Y_M + 1.25, loftZ + 0.05);
      root.add(jadeSlip);
      this._animProps.push({ mesh: jadeSlip, bobY: FLOOR2_Y_M + 1.25, spinY: 0.9 });

      this.stations.push(
        {
          floor: 1, xM: 1.2, zM: 1.45,
          label: '一楼天工符箓案 · 朱砂破邪加持 (+46HP +28怒气)!', color: '#FACC15',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 46); p.rage = Math.min(100, p.rage + 28); },
        },
        {
          floor: 2, xM: 1.7, zM: loftZ + 0.2,
          label: '二楼秘传玉简阁 · 天书剑诀参悟 (攻击+15% +330爽度)!', color: '#38BDF8',
          apply: (p) => { p.atkMult = Math.min(1.62, (p.atkMult || 1) + 0.15); p.hype += 330; },
        }
      );
      return;
    }

    // ==================== 11. PINE-WIND SPIRIT TEA & GO-CHESS PAVILION (LEFT STAIRS!) ====================
    if (type === 'tea_chess_pavilion') {
      // 1F: Carved Stone Go-Chess (Weiqi) Table + Simmering Spirit-Tea Stove + Folding Landscape Screen
      addCyl(root, 0.88, 0.76, 0.74, 8, stoneMat, 1.2, 0.42, 0.85);
      addBox(root, 0.96, 0.06, 0.96, goldMat, 1.2, 0.82, 0.85); // Weiqi grid board
      for (const sx of [0.1, 2.3]) {
        addCyl(root, 0.32, 0.36, 0.42, 8, stoneMat, sx, 0.26, 0.85);
      }
      // Folding painted screen behind Go table
      addBox(root, 3.4, 2.05, 0.14, jadeClothMat, 1.4, 1.08, -1.15);
      addCyl(root, 0.34, 0.28, 0.62, 8, goldMat, 3.4, 0.38, 0.65); // spirit tea brazier
      this._spawnIndoorNpc(root, 'elder', 1.2, 0.10, -0.15, 1);

      // 2F: Cloud-Viewing Guqin Zither Tatami Terrace
      addBox(root, 2.1, 0.42, 0.74, trimWoodMat, 1.5, FLOOR2_Y_M + 0.22, loftZ - 0.15);
      addBox(root, 1.45, 0.10, 0.34, goldMat, 1.5, FLOOR2_Y_M + 0.48, loftZ - 0.15); // Guqin zither
      this._spawnIndoorNpc(root, 'elder', 1.5, FLOOR2_Y_M, loftZ - 0.82, 2);

      this.stations.push(
        {
          floor: 1, xM: 1.2, zM: 0.95,
          label: '一楼松风石枰局 · 云雾仙茶清心 (+54HP +24怒气)!', color: '#A7F3D0',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 54); p.rage = Math.min(100, p.rage + 24); },
        },
        {
          floor: 2, xM: 1.5, zM: loftZ + 0.2,
          label: '二楼听松瑶琴台 · 琴心剑胆通明 (暴击+10% +310爽度)!', color: '#5EEAD4',
          apply: (p) => { p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.10); p.hype += 310; },
        }
      );
      return;
    }

    // ==================== 12. SOVEREIGN NINE-TIER JADE SECT PALACE (TWIN STAIRS!) ====================
    if (type === 'xianxia_palace') {
      const { map: brzMap, emissiveMap: brzEm } = createBronzeRuneTexture('#92400E', '#FACC15');
      const brzMat = pixelMat({ map: brzMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: brzEm, emissiveIntensity: 0.85 });

      // 1F: Twin Golden Coiled-Dragon Pillars + Royal Incense Brazier + Formation Cushions
      for (const px of [-2.6, 2.6]) {
        addCyl(root, 0.34, 0.38, 4.6, 8, goldMat, px, 2.35, -0.35);
      }
      addCyl(root, 0.68, 0.56, 1.18, 8, brzMat, 0, 0.66, 0.35);
      this._addGlowPool(root, 0, 0.12, 0.35, 4.2, '#FACC15', 0.34);
      for (const cxOff of [-1.6, 1.6]) {
        addCyl(root, 0.48, 0.52, 0.16, 8, redClothMat, cxOff, 0.18, 1.75);
      }
      this._spawnIndoorNpc(root, 'elder', 0, 0.10, -0.75, 1);

      // 2F: Sovereign White-Jade & Gold Sect Master Throne!
      addBox(root, 2.8, 0.34, 1.45, stoneMat, 0, FLOOR2_Y_M + 0.17, loftZ - 0.55);
      addBox(root, 1.65, 1.45, 0.32, goldMat, 0, FLOOR2_Y_M + 1.05, loftZ - 1.05);
      addBox(root, 1.52, 0.42, 0.82, redClothMat, 0, FLOOR2_Y_M + 0.52, loftZ - 0.58);
      this._spawnIndoorNpc(root, 'elder', -1.5, FLOOR2_Y_M, loftZ - 0.35, 2);

      this.stations.push(
        {
          floor: 1, xM: 0, zM: 0.9,
          label: '一楼紫金龙纹鼎 · 浩然仙气护体 (+55HP +28怒气)!', color: '#FACC15',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 55); p.rage = Math.min(100, p.rage + 28); },
        },
        {
          floor: 2, xM: 0, zM: loftZ + 0.15,
          label: '二楼掌门白玉御座 · 九霄圣威加持 (攻击+16% +350爽度)!', color: '#5EEAD4',
          apply: (p) => { p.atkMult = Math.min(1.64, (p.atkMult || 1) + 0.16); p.hype += 350; },
        }
      );
      return;
    }

    // ==================== 13. 404 MIDNIGHT CLINIC & COLD STORAGE ====================
    if (type === 'horror_clinic') {
      const { map: frzMap, emissiveMap: frzEm } = createFreezerWallTexture();
      const frzMat = pixelMat({ map: frzMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: frzEm, emissiveIntensity: 0.82 });
      // 1F: Frosty Cryo Lockers + Emergency Gurney Beds + IV Stands & Pharmacy Counter
      addBox(root, 2.8, 2.1, 0.72, frzMat, -3.6, 1.10, -0.55);
      for (const bx of [-0.6, 1.6]) {
        addBox(root, 1.35, 0.62, 2.1, stoneMat, bx, 0.38, 0.65);
        addBox(root, 1.22, 0.14, 0.48, jadeClothMat, bx, 0.75, -0.10);
      }
      this._addGlowPool(root, 0.5, 0.12, 0.65, 3.8, '#5EEAD4', 0.28);
      this._spawnIndoorNpc(root, 'horror', -2.1, 0.10, 1.35, 1);

      // 2F: Apothecary Antidote Lab & Microscope Desk
      addBox(root, 2.8, 0.82, 0.86, metalMat, -1.0, FLOOR2_Y_M + 0.41, loftZ - 0.65);
      addCyl(root, 0.24, 0.24, 0.68, 8, new THREE.MeshBasicMaterial({ color: '#F43F5E' }), -1.5, FLOOR2_Y_M + 1.16, loftZ - 0.65);
      addCyl(root, 0.24, 0.24, 0.68, 8, new THREE.MeshBasicMaterial({ color: '#5EEAD4' }), -0.5, FLOOR2_Y_M + 1.16, loftZ - 0.65);

      this.stations.push(
        {
          floor: 1, xM: -0.6, zM: 0.95,
          label: '一楼急诊镇静台 · 红色镇静剂急救 (+64HP +20怒气)!', color: '#5EEAD4',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 64); p.rage = Math.min(100, p.rage + 20); },
        },
        {
          floor: 2, xM: -1.0, zM: loftZ + 0.15,
          label: '二楼血清实验台 · 肾上腺素爆发 (4秒护体 · 攻击+14%)!', color: '#22D3EE',
          apply: (p) => { p.invuln = Math.max(p.invuln, 4.0); p.atkMult = Math.min(1.6, (p.atkMult || 1) + 0.14); },
        }
      );
      return;
    }

    // ==================== 14. 403 MIDNIGHT TAILOR & ANTIQUE CLOCKMAKER (LEFT STAIRS!) ====================
    if (type === 'tailor_clock_atelier') {
      const { map: ruleMap, emissiveMap: ruleEm } = createInscribedBoardTexture('rule');
      const ruleMat = pixelMat({ map: ruleMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: ruleEm, emissiveIntensity: 0.85 });

      // 1F: 3 Crimson Wedding-Robe Mannequins + Standing Grandfather Pendulum Clocks + Cutting Table
      for (const mx of [0.2, 1.6, 3.0]) {
        addCyl(root, 0.08, 0.28, 0.52, 6, metalMat, mx, 0.31, -0.35);
        addCyl(root, 0.26, 0.38, 1.08, 8, redClothMat, mx, 1.08, -0.35);
      }
      addBox(root, 0.86, 2.25, 0.52, trimWoodMat, 4.1, 1.18, -0.85); // Grandfather clock
      addCyl(root, 0.26, 0.26, 0.08, 10, goldMat, 4.1, 1.82, -0.56).rotation.x = Math.PI * 0.5;
      addBox(root, 2.4, 0.84, 1.02, trimWoodMat, 1.5, 0.47, 1.55);
      addBox(root, 0.82, 1.25, 0.12, ruleMat, -1.5, 0.95, -0.85);
      this._spawnIndoorNpc(root, 'horror', 1.5, 0.10, 0.72, 1);

      // 2F: Vintage Brass Sewing Machine & Giant Reverse-Ticking Clock Gear!
      addBox(root, 2.4, 0.78, 0.86, trimWoodMat, 1.6, FLOOR2_Y_M + 0.39, loftZ - 0.45);
      const gear = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.09, 6, 12), goldMat);
      gear.position.set(3.4, FLOOR2_Y_M + 1.18, loftZ - 0.95);
      root.add(gear);
      this._animProps.push({ mesh: gear, spinZ: -1.4 });

      this.stations.push(
        {
          floor: 1, xM: 1.5, zM: 1.45,
          label: '一楼红嫁衣裁衣案 · 金缕护甲缝合 (+48HP +26怒气)!', color: '#FDA4AF',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 48); p.rage = Math.min(100, p.rage + 26); },
        },
        {
          floor: 2, xM: 1.6, zM: loftZ + 0.15,
          label: '二楼逆行摆钟阁 · 时停防反敏锐觉醒 (暴击+10% · 防反范围提升)!', color: '#FBBF24',
          apply: (p) => { p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.10); p.parryWindowMult = Math.min(1.5, (p.parryWindowMult || 1) + 0.15); p.hype += 330; },
        }
      );
      return;
    }

    // ==================== 15. RED-LANTERN PHOTO DARKROOM & 404 VHS CINEMA ====================
    if (type === 'darkroom_cinema') {
      const crtMat = new THREE.MeshBasicMaterial({ map: createCrtScreenTexture() });
      // 1F: Giant Flickering 404 Cinema Screen + Velvet Cinema Rows + VHS Projector Stand
      const screenFrame = addBox(root, 4.2, 2.25, 0.18, metalMat, -1.5, 1.45, -1.55);
      void screenFrame;
      const bigScr = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 1.92), crtMat);
      bigScr.position.set(-1.5, 1.45, -1.44);
      root.add(bigScr);
      for (const rz of [0.15, 1.25]) {
        addBox(root, 3.2, 0.56, 0.54, redClothMat, -1.5, 0.34, rz);
      }
      addBox(root, 0.72, 1.18, 0.72, metalMat, 1.45, 0.65, 1.25); // Projector pedestal
      this._addGlowPool(root, -1.5, 0.12, -0.4, 4.4, '#F43F5E', 0.36);
      this._spawnIndoorNpc(root, 'horror', 1.2, 0.10, 0.45, 1);

      // 2F: Crimson Safelight Chemical Developing Trays & Hanging Film Strips
      addBox(root, 3.2, 0.78, 0.92, metalMat, -1.4, FLOOR2_Y_M + 0.39, loftZ - 0.55);
      for (const tx of [-2.3, -1.4, -0.5]) {
        addBox(root, 0.72, 0.12, 0.58, new THREE.MeshBasicMaterial({ color: '#E11D48' }), tx, FLOOR2_Y_M + 0.84, loftZ - 0.55);
      }

      this.stations.push(
        {
          floor: 1, xM: -1.5, zM: 0.65,
          label: '一楼404放映席 · 看穿怪谈底片 (+46HP +30怒气)!', color: '#F43F5E',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 46); p.rage = Math.min(100, p.rage + 30); },
        },
        {
          floor: 2, xM: -1.4, zM: loftZ + 0.15,
          label: '二楼红光显影暗房 · 诡影暴击显形 (攻击+15% · 暴击+8%)!', color: '#FB7185',
          apply: (p) => { p.atkMult = Math.min(1.62, (p.atkMult || 1) + 0.15); p.critChance = Math.min(0.65, (p.critChance || 0.18) + 0.08); p.hype += 320; },
        }
      );
      return;
    }

    // ==================== 16. BIOLUMINESCENT JELLYFISH AQUARIUM & WHITE-LION OBSERVATORY ====================
    if (type === 'zoo_aquarium') {
      // 1F: Three Towering Glowing Cyan/Magenta/Emerald Jellyfish Cylinder Tanks (Twin Stairs!)
      for (const [tx, col] of [[-2.2, '#22D3EE'], [0, '#F472B6'], [2.2, '#34D399']]) {
        addCyl(root, 0.76, 0.82, 0.36, 10, metalMat, tx, 0.24, 0.35);
        const water = new THREE.Mesh(
          new THREE.CylinderGeometry(0.66, 0.66, 2.05, 12),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.46 })
        );
        water.position.set(tx, 1.44, 0.35);
        water.userData.skipNormalPass = true;
        root.add(water);
        addCyl(root, 0.74, 0.74, 0.18, 10, metalMat, tx, 2.52, 0.35);
        // Floating glowing pixel jellyfish core inside tank!
        const jelly = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
        jelly.position.set(tx, 1.50, 0.35);
        root.add(jelly);
        this._animProps.push({ mesh: jelly, bobY: 1.50, phase: tx });
      }
      this._addGlowPool(root, 0, 0.12, 0.35, 5.0, '#22D3EE', 0.36);
      this._spawnIndoorNpc(root, 'horror', -1.1, 0.10, 1.65, 1);

      // 2F: Upper Marine Radar & Sanctuary Observation Console
      addBox(root, 3.0, 0.84, 0.88, metalMat, 0, FLOOR2_Y_M + 0.42, loftZ - 0.55);
      addBox(root, 2.4, 0.48, 0.12, new THREE.MeshBasicMaterial({ color: '#22D3EE' }), 0, FLOOR2_Y_M + 1.12, loftZ - 0.82);
      this._spawnIndoorNpc(root, 'horror', 1.3, FLOOR2_Y_M, loftZ - 0.35, 2);

      this.stations.push(
        {
          floor: 1, xM: 0, zM: 1.25,
          label: '一楼夜光水母庇护柱 · 净心安神满血 (+58HP +24怒气)!', color: '#22D3EE',
          apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 58); p.rage = Math.min(100, p.rage + 24); },
        },
        {
          floor: 2, xM: 0, zM: loftZ + 0.15,
          label: '二楼白狮生态观测台 · 规则免疫护盾 (4秒无敌 · 攻击+15%)!', color: '#34D399',
          apply: (p) => { p.invuln = Math.max(p.invuln, 4.0); p.atkMult = Math.min(1.62, (p.atkMult || 1) + 0.15); p.hype += 350; },
        }
      );
      return;
    }

    // ==================== 17. 404 MIRROR CORRIDOR APARTMENT & WARDEN CLOCK HALL (TWIN STAIRS!) ====================
    const { map: apt401, emissiveMap: em401 } = createApartmentWallTexture('401', false);
    const { map: apt404, emissiveMap: em404 } = createApartmentWallTexture('404', false);
    const doorMat401 = pixelMat({ map: apt401, emissive: new THREE.Color('#FFFFFF'), emissiveMap: em401, emissiveIntensity: 0.85 });
    const doorMat404 = pixelMat({ map: apt404, emissive: new THREE.Color('#FFFFFF'), emissiveMap: em404, emissiveIntensity: 0.95 });

    // 1F: Numbered 401 & 404 Apartment Doors with Blood Rule Notes + Standing Corridor Mirror + Warden Desk
    addBox(root, 2.2, 2.35, 0.24, doorMat401, -2.1, 1.22, -1.25);
    addBox(root, 2.2, 2.35, 0.24, doorMat404, 2.1, 1.22, -1.25);
    // Tall standing corridor mirror in center
    addBox(root, 1.15, 2.05, 0.18, trimWoodMat, 0, 1.08, -1.15);
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.78), new THREE.MeshBasicMaterial({ color: '#67E8F9', transparent: true, opacity: 0.62 }));
    mirror.position.set(0, 1.08, -1.04);
    root.add(mirror);
    addBox(root, 2.4, 0.92, 0.88, trimWoodMat, 0, 0.50, 1.15); // Warden check-in ledger desk
    this._addGlowPool(root, 0, 0.12, 0.4, 4.0, '#FB7185', 0.30);
    this._spawnIndoorNpc(root, 'horror', -1.25, 0.10, 1.05, 1);

    // 2F: Warden Brass Pendulum Clockwork & Rule Archive
    addBox(root, 2.4, 0.88, 0.86, trimWoodMat, 0, FLOOR2_Y_M + 0.44, loftZ - 0.55);
    const pend = addBox(root, 0.16, 1.25, 0.12, goldMat, 0, FLOOR2_Y_M + 1.45, loftZ - 0.95);
    this._animProps.push({ mesh: pend, swingZ: 0.35 });
    this._spawnIndoorNpc(root, 'horror', 1.35, FLOOR2_Y_M, loftZ - 0.35, 2);

    this.stations.push(
      {
        floor: 1, xM: 0, zM: 1.15,
        label: '一楼宿管核验台 · 签字豁免回血 (+48HP +28怒气)!', color: '#22D3EE',
        apply: (p) => { p.hp = Math.min(p.maxHp, p.hp + 48); p.rage = Math.min(100, p.rage + 28); },
      },
      {
        floor: 2, xM: 0, zM: loftZ + 0.15,
        label: '二楼404钟摆禁室 · 规则主宰觉醒 (4秒无敌 · 攻击+15% · 满怒)!', color: '#FB7185',
        apply: (p) => { p.atkMult = Math.min(1.62, (p.atkMult || 1) + 0.15); p.invuln = Math.max(p.invuln, 4.0); p.rage = 100; p.hype += 380; },
      }
    );
  }

  /**
   * Updates player floor movement, 3-topology staircase climbing (`right`, `left`, `center_split`),
   * bounds clamping, animated props, and 1F front EXIT mat detection.
   */
  updatePlayerInInterior(engine, dt) {
    if (!this.isActive() || !engine?.player) return null;
    if (this._entryGraceTimer > 0) this._entryGraceTimer = Math.max(0, this._entryGraceTimer - dt);

    const p = engine.player;
    const relXM = (p.x - INTERIOR_CENTER_X) / PX_PER_UNIT;
    const relZM = (p.y - INTERIOR_CENTER_Y) / PX_PER_UNIT;

    const halfW = this.roomW * 0.5 - 0.68;
    const halfD = this.roomD * 0.5 - 0.58;
    let clampedXM = Math.max(-halfW, Math.min(halfW, relXM));
    let clampedZM = Math.max(-halfD, Math.min(halfD, relZM));

    const stairThresholdX = this.roomW * 0.5 - 2.58;
    const inRightStairX = clampedXM >= stairThresholdX;
    const inLeftStairX = clampedXM <= -stairThresholdX;
    const onStairX = this.stairSide === 'left'
      ? inLeftStairX
      : this.stairSide === 'center_split'
        ? (inLeftStairX || inRightStairX)
        : inRightStairX;
    const onStair12 = onStairX && clampedZM >= -1.28 && clampedZM <= 2.62;

    const loftFrontRailZ = -this.roomD * 0.5 + 0.36 + 3.48 - 0.16; // ~ -0.78m to -0.46m depending on roomD
    const ladSign = this.stairSide === 'left' ? -1 : 1;
    const loft3X = this.stairSide === 'left' ? 2.1 : (this.stairSide === 'center_split' ? 0 : -2.1);
    const ladMaxX = loft3X + ladSign * (2.8 + 1.55);
    const ladMinX = loft3X + ladSign * 2.55;
    const inLadderX = clampedXM >= Math.min(ladMinX, ladMaxX) && clampedXM <= Math.max(ladMinX, ladMaxX);

    const onStair23 = this.totalFloors >= 3 && this.playerFloor >= 2 && inLadderX && clampedZM <= loftFrontRailZ - 0.35;
    const onLoft3 = this.totalFloors >= 3
      && this.playerFloor >= 2
      && Math.abs(clampedXM - loft3X) <= 2.75
      && clampedZM <= loftFrontRailZ - 0.55
      && this.playerHeightM > FLOOR2_Y_M + 0.8;

    if (onLoft3) {
      this.playerFloor = 3;
      this.playerHeightM = FLOOR3_Y_M;
      clampedZM = Math.min(loftFrontRailZ - 0.62, clampedZM);
    } else if (onStair23) {
      const span = Math.max(0.5, Math.abs(ladMaxX - ladMinX));
      const u23 = Math.max(0, Math.min(1, Math.abs(ladMaxX - clampedXM) / span));
      this.playerHeightM = FLOOR2_Y_M + u23 * (FLOOR3_Y_M - FLOOR2_Y_M);
      this.playerFloor = u23 > 0.55 ? 3 : 2;
    } else if (onStair12) {
      const u12 = Math.max(0, Math.min(1, (2.42 - clampedZM) / (2.42 - (-1.08))));
      this.playerHeightM = u12 * FLOOR2_Y_M;
      this.playerFloor = u12 > 0.55 ? 2 : 1;
    } else if (this.playerFloor >= 2) {
      if (clampedZM > loftFrontRailZ && !onStairX) {
        clampedZM = loftFrontRailZ;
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

    const t = engine.elapsed || 0;
    for (const ap of this._animProps) {
      if (!ap.mesh) continue;
      if (ap.spinY) ap.mesh.rotation.y = t * ap.spinY;
      if (ap.spinX) ap.mesh.rotation.x = t * ap.spinX;
      if (ap.spinZ) ap.mesh.rotation.z = t * ap.spinZ;
      if (ap.swingZ) ap.mesh.rotation.z = Math.sin(t * 2.8) * ap.swingZ;
      if (ap.bobY !== undefined) {
        ap.mesh.position.y = ap.bobY + Math.round(Math.sin(t * 2.6 + (ap.phase || 0)) * 1.5) * 0.0625;
      }
    }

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

    if (this._entryGraceTimer <= 0 && this.playerFloor === 1 && Math.abs(clampedXM) < 1.38 && clampedZM >= this.roomD * 0.5 - 0.92 && (p.vy || 0) >= -5) {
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

    if (manual && this.playerFloor === 1 && Math.abs(relXM) < 1.8 && relZM > this.roomD * 0.5 - 1.65) {
      return 'EXIT_NOW';
    }

    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      if (st.floor !== this.playerFloor) continue;
      if (Math.hypot(relXM - st.xM, relZM - st.zM) <= (manual ? 2.65 : 1.75)) {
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
