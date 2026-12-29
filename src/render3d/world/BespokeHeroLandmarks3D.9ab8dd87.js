/**
 * BespokeHeroLandmarks3D — V41 三大剧本彻底差异化专属 3D 地标群、七层万法藏经塔与 404 封闭公寓/四大规则副本实景系统
 *
 * 1. 剧本一《外卖战神》微缩魔都【小上海】(`ep01_dragon_king`)：
 *    - 浦东陆家嘴：【东方明珠广播电视塔】(4120,1380) 三斜撑双球太空舱天线 + 【上海中心螺旋摩天楼】(4800,920) +
 *      【环球金融中心开瓶器】(4820,1760) + 【金茂大厦八角塔楼】(4180,2320)；
 *    - 浦西外滩与苏州河：【外滩江海关大钟楼】(2760,480) + 【和平饭店绿铜金字塔顶】(2760,1080) + 【外白渡钢桁架拱桥】(2496,1552) +
 *      【黄浦江霓虹观光游轮】(x=3280 往返巡航) + 【南京东路复古铛铛有轨电车】(y=614 往返叮当滑行) + 【新天地石库门弄堂牌坊】！
 *
 * 2. 剧本二《逆袭仙尊》腾云驾雾【九霄云海六大仙峰】(`ep02_cultivation_sys`)：
 *    - 极东藏经峰：【七层八角万法藏经功法宝塔】(4680,820, 高程114px) 飞檐金铎、悬浮玉简阵；
 *    - 凌霄主殿峰：【九龙镇宗紫金巨鼎与四根蟠龙汉白玉柱】(3360,780, 高程106px)；
 *    - 百草灵药峰：【四畦发光千年仙草灵田】(560..800, 660..880, 高程78px)；
 *    - 仙家坊市峰：【四大修真集市摊位（灵丹/符箓/飞剑/天书）】(440..1120, 2520..2860, 高程74px)；
 *    - 全峰连通：【7 座白玉祥云腾云渡口 (`cloudDocks3D`)】悬浮流光 3D 祥云！
 *
 * 3. 剧本三《规则怪谈》【404凶宅公寓楼中枢 ⇄ 四大独立规则副本】(`ep03_rule_horror`)：
 *    - 5 座完全隔离的 3.5m 封闭立面围墙（南墙采用 0.78m 半高剖切矮墙确保斜45°视角零遮挡！）+ 5 部发光【404 血字升降传送电梯】；
 *    - 主中枢【404号午夜公寓楼】：401~404 防盗铁门猫眼红光、宿管多屏监控台、血字总守则墙；
 *    - 副本①【午夜生鲜超市】：404 超市霓虹招、幽蓝冷链冰柜排、促销吊旗；
 *    - 副本②【怪谈动物园】：发光【夜光水母安全庇护穹顶】(1056,2680)、红眼兽笼；
 *    - 副本③【第四中学教学楼】：北墙墨绿巨型黑板（粉笔守则）+ 讲台 + 倒走红钟 + 12套木课桌椅阵列 + 走廊铁皮柜；
 *    - 副本④【雾海哥特旧教堂】：彩绘玫瑰花窗 + 管风琴排管 + 猩红祭坛十字 + 8排橡木祈祷长椅 + 银烛台！
 */

import * as THREE from '../../../vendor/three.module.76dea815.js';
import { pixelMat } from '../PixelArtMaterial3D.d8230da1.js';
import {
  makePixelCanvas,
  canvasToPixelTexture,
  createCarvedStoneTexture,
  createMasonrySideTexture,
  createWoodPlankTexture,
  createMetalPixelTexture,
  createPagodaRoofTexture,
  createPitchedRoofTileTexture,
  createNeonSignTexture,
  createBronzeRuneTexture,
  createSkyscraperTexture,
  createAwningTexture,
} from '../HD2DTextures.8b95352e.js';
import { batchStaticMeshesInGroup } from '../StaticGeometryBatcher3D.a0273846.js';
import {
  mountShanghaiGlbAsset,
  findSubNodeByPrefix,
  getShanghaiHydrationGeneration,
} from '../models/BlenderShanghaiLandmarks3D.9424fd54.js';
import {
  getHuangpuRibbon,
  isNearBridgeGap,
  sampleHuangpuCruisePose,
  sampleShanghaiCoastAt,
  isValidShanghaiPropSpot,
} from '../../data/shanghaiGeography.1c588b3f.js';
import { populateSelfConsistentShanghaiProps3D } from './ShanghaiSelfConsistentPCG3D.f9da9293.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

let _clockFaceTex = null;
function createClockFacePixelTexture(horror = false) {
  const key = horror ? 'horror' : 'urban';
  if (_clockFaceTex?.[key]) return _clockFaceTex[key];
  if (!_clockFaceTex) _clockFaceTex = {};
  const { c, ctx } = makePixelCanvas(64, 64);
  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = horror ? '#4C0519' : '#FEF9C3';
  ctx.beginPath();
  ctx.arc(32, 32, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = horror ? '#F43F5E' : '#D97706';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(32, 32, 27, 0, Math.PI * 2);
  ctx.stroke();
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2 - Math.PI * 0.5;
    const tx = Math.round(32 + Math.cos(a) * 21);
    const ty = Math.round(32 + Math.sin(a) * 21);
    ctx.fillStyle = horror ? '#FDA4AF' : '#1E293B';
    ctx.fillRect(tx - 1, ty - 1, 3, 3);
  }
  ctx.fillStyle = horror ? '#EF4444' : '#B45309';
  ctx.fillRect(30, 30, 4, 4);
  _clockFaceTex[key] = canvasToPixelTexture(c);
  return _clockFaceTex[key];
}

let _roseWindowTex = null;
function createGothicRoseWindowTexture() {
  if (_roseWindowTex) return _roseWindowTex;
  const { c, ctx } = makePixelCanvas(64, 64);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 64, 64);
  const cols = ['#E11D48', '#22D3EE', '#A855F7', '#F43F5E', '#FACC15'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const px = Math.round(32 + Math.cos(a) * 16);
    const py = Math.round(32 + Math.sin(a) * 16);
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(px - 4, py - 4, 8, 8);
  }
  ctx.fillStyle = '#F43F5E';
  ctx.fillRect(27, 27, 10, 10);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(32, 32, 26, 0, Math.PI * 2);
  ctx.stroke();
  _roseWindowTex = canvasToPixelTexture(c);
  return _roseWindowTex;
}

function createCoastalSurfWaveTexture(foamHex = '#E0F2FE', waterHex = '#0284C7') {
  const { c, ctx } = makePixelCanvas(128, 64);
  ctx.fillStyle = waterHex;
  ctx.fillRect(0, 0, 128, 64);
  for (let band = 0; band < 3; band++) {
    const baseY = 8 + band * 18;
    ctx.fillStyle = foamHex;
    ctx.globalAlpha = 0.88 - band * 0.24;
    for (let x = 0; x < 128; x += 4) {
      const waveOff = Math.round(Math.sin((x / 128) * Math.PI * 4 + band * 1.6) * 3);
      ctx.fillRect(x, baseY + waveOff, 4, band === 0 ? 4 : 2);
    }
  }
  ctx.globalAlpha = 1.0;
  return canvasToPixelTexture(c, { repeatX: 14, repeatY: 1 });
}

function addMesh(parent, geo, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ==================== COLLIDER SPECS FOR ALL BESPOKE LANDMARKS ====================

export function getBespokeLandmarkSpecs(sceneId = 'ep01_dragon_king') {
  if (sceneId === 'ep02_cultivation_sys') {
    return [
      { id: 'xx_7tier_scripture_pagoda', x: 4680, y: 820, colW: 236, colH: 236, title: '七层万法藏经宝塔' },
      { id: 'xx_sovereign_dragon_cauldron', x: 3360, y: 780, colW: 112, colH: 112, title: '九龙镇宗紫金鼎' },
    ];
  }
  if (sceneId === 'ep03_rule_horror') {
    return [
      // Elevators sit flush against north walls (walkable threshold in front!) + Classroom desks & Church altar/pews
      { id: 'hr_school_podium', x: 2928, y: 2150, colW: 180, colH: 64, title: '第四中学黑板讲台' },
      { id: 'hr_church_altar', x: 4448, y: 2160, colW: 204, colH: 88, title: '哥特教堂猩红祭坛' },
      { id: 'hr_zoo_jellyfish_tank', x: 1056, y: 2680, colW: 108, colH: 108, title: '夜光水母庇护柱' },
    ];
  }
  return [
    { id: 'sh_oriental_pearl_tower', x: 5600, y: 1980, colW: 256, colH: 256, title: '东方明珠广播电视塔' },
    { id: 'sh_shanghai_tower', x: 6780, y: 1520, colW: 240, colH: 240, title: '上海中心大厦' },
    { id: 'sh_swfc_tower', x: 6800, y: 2320, colW: 236, colH: 212, title: '环球金融中心' },
    { id: 'sh_jinmao_tower', x: 6240, y: 2580, colW: 220, colH: 220, title: '金茂大厦' },
    { id: 'sh_bund_customs_clock', x: 3820, y: 2760, colW: 220, colH: 184, title: '外滩江海关钟楼' },
    { id: 'sh_bund_peace_hotel_pyramid', x: 3900, y: 2050, colW: 220, colH: 184, title: '外滩和平饭店绿顶' },
  ];
}

export function buildBespokeLandmarkColliders(sceneId = 'ep01_dragon_king') {
  const obs = getBespokeLandmarkSpecs(sceneId).map((sp) => ({
    x: sp.x,
    y: sp.y,
    w: sp.colW,
    h: sp.colH,
    invisible: true,
    kind: 'bespoke_landmark',
    billboardNorthPad: 18,
  }));

  if (sceneId === 'ep03_rule_horror') {
    // Classroom student desk rows (leaving generous 110px walkways between columns!)
    for (const dx of [2620, 2928, 3236]) {
      for (const dy of [2460, 2680, 2900]) {
        obs.push({ x: dx, y: dy, w: 92, h: 52, invisible: true, lowBarrier: true, kind: 'school_desk' });
      }
    }
    // Gothic Church wooden pew banks (leaving wide central crimson carpet nave open!)
    for (const px of [4190, 4706]) {
      for (const py of [2480, 2700, 2920, 3140]) {
        obs.push({ x: px, y: py, w: 156, h: 48, invisible: true, lowBarrier: true, kind: 'church_pew' });
      }
    }
  }
  return obs;
}

// ==================== 1. MINI SHANGHAI (`小上海`) BESPOKE 3D LANDMARKS ====================

export function buildMiniOrientalPearlTower3D(scale = 1.0, animatedNodes = null) {
  const g = new THREE.Group();
  g.name = 'OrientalPearlTower3D';

  const concreteMat = pixelMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF', 2, 4) });
  const pearlMat = pixelMat({
    color: '#EC4899',
    emissive: new THREE.Color('#BE185D'),
    emissiveIntensity: 0.52,
  });
  const pearlBandMat = new THREE.MeshBasicMaterial({ color: '#FDE047' });
  const glassShaftMat = new THREE.MeshBasicMaterial({ color: '#38BDF8' });
  const steelMat = pixelMat({ map: createMetalPixelTexture('#CBD5E1', '#FFFFFF', '#475569') });

  // Circular marble podium
  addMesh(g, new THREE.CylinderGeometry(3.8 * scale, 4.2 * scale, 0.36 * scale, 12), concreteMat, 0, 0.18 * scale, 0);

  // 3 Iconic Angled Tripod Support Struts + 3 Vertical Central Columns
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.44 * scale, 4.6 * scale, 8), concreteMat);
    strut.position.set(Math.cos(a) * 1.95 * scale, 2.1 * scale, Math.sin(a) * 1.95 * scale);
    strut.rotation.z = Math.cos(a) * 0.48;
    strut.rotation.x = -Math.sin(a) * 0.48;
    strut.castShadow = true;
    g.add(strut);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.30 * scale, 0.32 * scale, 12.6 * scale, 8), concreteMat);
    col.position.set(Math.cos(a) * 0.68 * scale, 6.4 * scale, Math.sin(a) * 0.68 * scale);
    col.castShadow = true;
    g.add(col);
  }
  // Central sightseeing glass elevator core
  addMesh(g, new THREE.CylinderGeometry(0.34 * scale, 0.34 * scale, 12.2 * scale, 8), glassShaftMat, 0, 6.3 * scale, 0, false);

  // Lower Giant Crimson-Magenta Sphere (`下球体太空城`) + Glowing Gold Horizon Ring
  addMesh(g, new THREE.SphereGeometry(2.15 * scale, 14, 12), pearlMat, 0, 4.85 * scale, 0);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.20 * scale, 0.11 * scale, 6, 16), pearlBandMat);
  ring1.rotation.x = Math.PI * 0.5;
  ring1.position.y = 4.85 * scale;
  g.add(ring1);

  // 3 Mid-shaft mini observation pearl nodules
  for (let k = 0; k < 3; k++) {
    addMesh(g, new THREE.SphereGeometry(0.55 * scale, 10, 8), pearlMat, 0, (7.6 + k * 1.25) * scale, 0);
  }

  // Upper Magenta Sphere (`上球体`) + Space Capsule Top Pearl (`太空舱`) + Tall Antenna Spire!
  addMesh(g, new THREE.SphereGeometry(1.48 * scale, 12, 10), pearlMat, 0, 12.35 * scale, 0);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.52 * scale, 0.09 * scale, 6, 14), pearlBandMat);
  ring2.rotation.x = Math.PI * 0.5;
  ring2.position.y = 12.35 * scale;
  g.add(ring2);

  addMesh(g, new THREE.CylinderGeometry(0.24 * scale, 0.32 * scale, 2.6 * scale, 8), steelMat, 0, 14.5 * scale, 0);
  addMesh(g, new THREE.SphereGeometry(0.68 * scale, 10, 8), pearlMat, 0, 15.85 * scale, 0);
  addMesh(g, new THREE.CylinderGeometry(0.08 * scale, 0.18 * scale, 3.4 * scale, 6), steelMat, 0, 18.0 * scale, 0);

  const beacon = addMesh(g, new THREE.OctahedronGeometry(0.26 * scale, 0), pearlBandMat, 0, 19.85 * scale, 0, false);
  beacon.userData.dynamicNode = true;
  if (animatedNodes) {
    animatedNodes.push({ kind: 'spin_float', mesh: beacon, baseY: 19.85 * scale, phase: 0.4 });
  }

  return g;
}

function buildMiniShanghaiLandmarks3D(container, { blueprint, animatedNodes, staticLightNodes }) {
  const genId = getShanghaiHydrationGeneration();
  const shBuildings = blueprint?.buildings || [];
  const mountSafe = (assetName, xPx, yPx, opts = {}, pad = 26) => {
    if (!isValidShanghaiPropSpot(xPx, yPx, shBuildings, pad)) return null;
    return mountShanghaiGlbAsset(container, assetName, {
      x: to3D(xPx),
      y: opts.y ?? 0,
      z: to3D(yPx),
      rotationY: opts.rotationY ?? 0,
      scale: opts.scale ?? 1.0,
      scaleVec: opts.scaleVec ?? null,
      generationId: genId,
      castShadow: opts.castShadow ?? false,
    });
  };
  void mountSafe;

  // ==================== A. PUDONG LUJIAZUI PENINSULA (Inside curved Huangpu River U-bend, 7680×5376!) ====================
  mountShanghaiGlbAsset(container, 'Landmark_OrientalPearlTower', {
    x: to3D(5600), y: 0, z: to3D(1980), scale: 1.15, generationId: genId,
    onHydrated: (inst) => {
      const beacon = findSubNodeByPrefix(inst, 'Beacon_Pivot');
      if (beacon && animatedNodes) {
        animatedNodes.push({ kind: 'spin_float', mesh: beacon, baseY: beacon.position.y, phase: 0.4 });
      }
    },
  });
  mountShanghaiGlbAsset(container, 'Landmark_LujiazuiSkywalk', {
    x: to3D(5600), y: 0, z: to3D(1980), scale: 1.18, generationId: genId,
  });

  // Lujiazui Skyscraper Trio
  mountShanghaiGlbAsset(container, 'Landmark_ShanghaiTower', {
    x: to3D(6780), y: 0, z: to3D(1520), scale: 1.16, generationId: genId,
  });
  mountShanghaiGlbAsset(container, 'Landmark_SWFC', {
    x: to3D(6800), y: 0, z: to3D(2320), scale: 1.14, rotationY: -0.22, generationId: genId,
  });
  mountShanghaiGlbAsset(container, 'Landmark_JinMaoTower', {
    x: to3D(6240), y: 0, z: to3D(2580), scale: 1.14, generationId: genId,
  });

  // ==================== B. THE BUND CRESCENT & NORTH BUND ====================
  mountShanghaiGlbAsset(container, 'Landmark_PeaceHotel', {
    x: to3D(3900), y: 0, z: to3D(2050), scale: 1.05, rotationY: Math.PI * 0.44, generationId: genId,
  });
  mountShanghaiGlbAsset(container, 'Landmark_BundCustomsHouse', {
    x: to3D(3820), y: 0, z: to3D(2760), scale: 1.05, rotationY: Math.PI * 0.48, generationId: genId,
    onHydrated: (inst) => {
      const minHand = findSubNodeByPrefix(inst, 'ClockHand_Minute');
      const hrHand = findSubNodeByPrefix(inst, 'ClockHand_Hour');
      if (minHand && animatedNodes) animatedNodes.push({ kind: 'clock_hand', mesh: minHand, speed: -0.45 });
      if (hrHand && animatedNodes) animatedNodes.push({ kind: 'clock_hand', mesh: hrHand, speed: -0.04 });
    },
  });

  // Curved Bund granite balustrades + globe streetlamps + street trees hugging west Huangpu bank!
  const hpRibbon = getHuangpuRibbon();
  const westBank = hpRibbon.leftBank;
  const eastBank = hpRibbon.rightBank;
  const bankTangents = hpRibbon.tangents;
  for (let i = 1; i < westBank.length - 1; i += 2) {
    const pt = westBank[i];
    if (pt.x < 120 || pt.x > 7560 || pt.y < 120 || pt.y > 5240) continue;
    if (sampleShanghaiCoastAt(pt.x, pt.y).distFromShorePx < 48) continue;
    if (isNearBridgeGap(pt.x, pt.y, 12)) continue;
    const t = bankTangents[i];
    const yaw = Math.atan2(t.x, t.y);
    mountShanghaiGlbAsset(container, 'Prop_BundBalustrade', {
      x: to3D(pt.x - hpRibbon.normals[i].x * 2),
      y: 0.09,
      z: to3D(pt.y - hpRibbon.normals[i].y * 2),
      rotationY: yaw,
      scaleVec: [1.0, 1.0, 1.45],
      generationId: genId,
      castShadow: false,
    });
    if (i % 4 === 1) {
      const lx = pt.x + hpRibbon.normals[i].x * 34;
      const ly = pt.y + hpRibbon.normals[i].y * 34;
      if (!isNearBridgeGap(lx, ly, 18)) {
        mountShanghaiGlbAsset(container, 'Prop_BundGlobeLamp', {
          x: to3D(lx),
          y: 0.09,
          z: to3D(ly),
          scale: 0.96,
          generationId: genId,
          castShadow: false,
        });
      }
    }
    if (i % 4 === 3 && pt.y > 1650 && pt.y < 4900) {
      const tx = pt.x + hpRibbon.normals[i].x * 94;
      const ty = pt.y + hpRibbon.normals[i].y * 94;
      if (!isNearBridgeGap(tx, ty, 18)) {
        mountShanghaiGlbAsset(container, 'Prop_StreetTree', {
          x: to3D(tx),
          y: 0.09,
          z: to3D(ty),
          rotationY: i * 1.1,
          scale: 0.98 + (i % 3) * 0.12,
          generationId: genId,
          castShadow: true,
        });
      }
    }
  }

  // Lujiazui Binjiang Riverside Park willow & manicured street trees curving around the peninsula shore!
  for (let i = 6; i < eastBank.length - 3; i += 3) {
    const pt = eastBank[i];
    if (pt.x < 160 || pt.x > 7560 || pt.y < 240 || pt.y > 5160) continue;
    if (sampleShanghaiCoastAt(pt.x, pt.y).distFromShorePx < 48) continue;
    if (isNearBridgeGap(pt.x, pt.y, 20)) continue;
    const n = hpRibbon.normals[i];
    const tx = pt.x - n.x * 92;
    const ty = pt.y - n.y * 92;
    if (!isNearBridgeGap(tx, ty, 20)) {
      mountShanghaiGlbAsset(container, i % 6 === 0 ? 'Prop_ShanghaiWillowTree' : 'Prop_StreetTree', {
        x: to3D(tx),
        y: 0.04,
        z: to3D(ty),
        rotationY: i * 0.9,
        scale: 1.02 + (i % 3) * 0.14,
        generationId: genId,
        castShadow: true,
      });
    }
    if (i % 6 === 0) {
      const lx = pt.x - n.x * 34;
      const ly = pt.y - n.y * 34;
      if (!isNearBridgeGap(lx, ly, 20)) {
        mountShanghaiGlbAsset(container, 'Prop_BundGlobeLamp', {
          x: to3D(lx),
          y: 0.04,
          z: to3D(ly),
          scale: 0.94,
          generationId: genId,
          castShadow: false,
        });
      }
    }
  }

  // Lujiazui inner circular park manicured trees hugging Oriental Pearl roundabout
  for (let k = 0; k < 12; k++) {
    const ang = (k / 12) * Math.PI * 2;
    const tx = 5600 + Math.cos(ang) * 490;
    const ty = 1980 + Math.sin(ang) * 460;
    if (tx < 4880 || tx > 6420) continue;
    mountShanghaiGlbAsset(container, 'Prop_StreetTree', {
      x: to3D(tx), y: 0.03, z: to3D(ty), rotationY: k * 0.7, scale: 0.96, generationId: genId,
    });
  }

  // ==================== C. CROSS-RIVER BRIDGES ====================
  mountShanghaiGlbAsset(container, 'Landmark_HuangpuCableBridge', {
    x: to3D(4890), y: 0, z: to3D(1080), scaleVec: [1.18, 1.08, 1.06], rotationY: -0.82, generationId: genId,
  });
  mountShanghaiGlbAsset(container, 'Landmark_HuangpuCableBridge', {
    x: to3D(4080), y: 0, z: to3D(4680), scaleVec: [1.14, 1.08, 1.06], rotationY: 0.04, generationId: genId,
  });
  mountShanghaiGlbAsset(container, 'Landmark_WaibaiduBridge', {
    x: to3D(3730), y: 0, z: to3D(1444), scaleVec: [1.14, 1.08, 0.98], rotationY: 0, generationId: genId,
  });
  const wbdSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.50, 0.14),
    new THREE.MeshBasicMaterial({ map: createNeonSignTexture('外白渡桥 1907', '#1E293B', '#FDE047', false) })
  );
  wbdSign.position.set(to3D(3730), 3.45, to3D(1444) + 2.75);
  wbdSign.userData.dynamicNode = true;
  container.add(wbdSign);

  // ==================== D. NANJING EAST ROAD DANGDANG TRAM (`y = 2270`) ====================
  const tramHolder = mountShanghaiGlbAsset(container, 'Vehicle_DangdangTram', {
    x: to3D(1800), y: 0.12, z: to3D(2270), scale: 1.08, generationId: genId,
    onHydrated: (inst) => {
      const wheelSet = findSubNodeByPrefix(inst, 'Tram_WheelSet');
      if (wheelSet && animatedNodes) {
        animatedNodes.push({ kind: 'tram_wheels', mesh: wheelSet, speed: 4.5 });
      }
    },
  });
  tramHolder.name = 'GlbNanjingDangdangTram';
  animatedNodes.push({
    kind: 'pingpong_x',
    mesh: tramHolder,
    dir: 1,
    speed: 3.8,
    minX: to3D(1180),
    maxX: to3D(3420),
    flipYaw: false,
  });

  // ==================== E. YUYUAN GARDEN WALLS, HUXINTING, JIUQU BRIDGE, WILLOWS & LANTERNS ====================
  for (const wx of [2140, 2280, 2740, 2880]) {
    mountShanghaiGlbAsset(container, 'Mod_Yuyuan_Wall_Garden', {
      x: to3D(wx), y: 0.11, z: to3D(3640), scale: 1.02, generationId: genId, castShadow: false,
    });
  }
  mountShanghaiGlbAsset(container, 'Mod_Yuyuan_Wall_Garden', {
    x: to3D(2030), y: 0.11, z: to3D(3900), rotationY: Math.PI * 0.5, scale: 1.02, generationId: genId, castShadow: false,
  });
  mountShanghaiGlbAsset(container, 'Mod_Yuyuan_Wall_Garden', {
    x: to3D(2030), y: 0.11, z: to3D(4160), rotationY: Math.PI * 0.5, scale: 1.02, generationId: genId, castShadow: false,
  });
  mountShanghaiGlbAsset(container, 'Mod_Yuyuan_Wall_Garden', {
    x: to3D(3010), y: 0.11, z: to3D(3980), rotationY: Math.PI * 0.5, scale: 1.02, generationId: genId, castShadow: false,
  });
  mountShanghaiGlbAsset(container, 'Landmark_YuyuanHuxinting', {
    x: to3D(2670), y: 0.08, z: to3D(4000), scale: 1.12, generationId: genId,
  });
  mountShanghaiGlbAsset(container, 'Landmark_JiuquBridge', {
    x: to3D(2460), y: 0.0, z: to3D(4036), scale: 1.0, generationId: genId,
  });
  for (const [lx, ly] of [[2290, 3920], [2380, 4180], [2560, 4240], [2760, 4210], [2840, 3960], [2580, 3840]]) {
    mountShanghaiGlbAsset(container, 'Prop_YuyuanLantern', {
      x: to3D(lx), y: 0.08, z: to3D(ly), scale: 0.98, generationId: genId, castShadow: false,
    });
  }
  for (const [tx, ty] of [[2120, 3760], [2920, 3760], [2160, 4340], [2880, 4340], [340, 2140], [620, 2380]]) {
    mountShanghaiGlbAsset(container, 'Prop_ShanghaiWillowTree', {
      x: to3D(tx), y: 0.08, z: to3D(ty), rotationY: tx * 0.01, scale: 1.02, generationId: genId,
    });
  }

  // ==================== F. CURVED-SPLINE HUANGPU CRUISE SHIP + 2 RIVER LAUNCHES ====================
  const initCruise = sampleHuangpuCruisePose(0.34, 0.18, 0.48);
  const shipHolder = mountShanghaiGlbAsset(container, 'Vehicle_HuangpuCruise', {
    x: to3D(initCruise.x), y: 0.06, z: to3D(initCruise.y), rotationY: initCruise.yaw,
    scale: 1.24, generationId: genId, trackCruiseLed: true,
  });
  shipHolder.name = 'GlbHuangpuCruiseShip';
  animatedNodes.push({
    kind: 'huangpu_cruise_spline',
    mesh: shipHolder,
    u: 0.34,
    spanMin: 0.18,
    spanMax: 0.48,
    dir: 1,
    speed: 0.036,
    baseY: 0.06,
  });
  for (const [u0, sMin, sMax, dir0, spd0, nm] of [
    [0.78, 0.20, 0.49, -1, 0.062, 'LaunchA'],
    [0.35, 0.68, 0.90, 1, 0.068, 'LaunchB'],
  ]) {
    const lp = sampleHuangpuCruisePose(u0, sMin, sMax);
    const launch = mountShanghaiGlbAsset(container, 'Vehicle_RiverLaunch', {
      x: to3D(lp.x), y: 0.04, z: to3D(lp.y), rotationY: dir0 > 0 ? lp.yaw : lp.yaw + Math.PI,
      scale: 1.12, generationId: genId,
    });
    launch.name = `GlbHuangpu${nm}`;
    animatedNodes.push({
      kind: 'huangpu_cruise_spline',
      mesh: launch,
      u: u0,
      spanMin: sMin,
      spanMax: sMax,
      dir: dir0,
      speed: spd0,
      baseY: 0.04,
    });
  }

  // ==================== G. 4-STAGE SELF-CONSISTENT PROCEDURAL URBAN PROPS & SPORTS PARKS ====================
  populateSelfConsistentShanghaiProps3D(container, { blueprint, genId });

  // Shanghai twilight neon accent point lights
  staticLightNodes.push(
    { worldX: 5600, worldY: 1980, x: to3D(5600), y: 5.5, z: to3D(1980), color: '#F472B6', intensity: 2.35, distance: 24, score: 30 },
    { worldX: 3900, worldY: 2050, x: to3D(3900), y: 4.4, z: to3D(2050), color: '#FFD28A', intensity: 2.0, distance: 18, score: 26 },
    { worldX: 3820, worldY: 2760, x: to3D(3820), y: 4.4, z: to3D(2760), color: '#FACC15', intensity: 1.85, distance: 18, score: 24 },
    { worldX: 2670, worldY: 4000, x: to3D(2670), y: 3.4, z: to3D(4000), color: '#FB923C', intensity: 1.9, distance: 18, score: 24 },
    { worldX: 1680, worldY: 2270, x: to3D(1680), y: 3.2, z: to3D(2270), color: '#FACC15', intensity: 1.8, distance: 16, score: 22 },
    { worldX: 3730, worldY: 1444, x: to3D(3730), y: 3.8, z: to3D(1444), color: '#38BDF8', intensity: 1.75, distance: 18, score: 22 }
  );
}

// ==================== 2. XIANXIA 6 CLOUD-SEA PEAKS (`九霄六大仙峰`) BESPOKE 3D LANDMARKS ====================

export function buildSevenTierScripturePagoda3D(scale = 1.0, animatedNodes = null) {
  const g = new THREE.Group();
  g.name = 'SevenTierScripturePagoda3D';

  const jadeMat = pixelMat({ map: createCarvedStoneTexture('#E2E8F0', '#94A3B8', '#FFFFFF', 2, 2) });
  const wallMat = pixelMat({ map: createWoodPlankTexture('#991B1B', '#450A0A', '#DC2626') });
  const roofMat = pixelMat({ map: createPagodaRoofTexture('#0F766E', '#5EEAD4') });
  const goldMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });
  const cyanMat = new THREE.MeshBasicMaterial({ color: '#5EEAD4' });

  // Double-Tier Carved White-Jade Sumeru Lotus Podium
  addMesh(g, new THREE.CylinderGeometry(4.2 * scale, 4.5 * scale, 0.52 * scale, 8), jadeMat, 0, 0.26 * scale, 0);
  addMesh(g, new THREE.CylinderGeometry(3.6 * scale, 3.8 * scale, 0.44 * scale, 8), jadeMat, 0, 0.74 * scale, 0);

  // 7 Octagonal Tiers of the Technique Management & Scripture Pagoda (`七层八角万法藏经功法宝塔`)!
  for (let t = 0; t < 7; t++) {
    const sc = 1.0 - t * 0.105;
    const baseY = (0.96 + t * 1.92) * scale;
    addMesh(g, new THREE.CylinderGeometry(2.65 * sc * scale, 2.78 * sc * scale, 1.38 * scale, 8), wallMat, 0, baseY + 0.68 * scale, 0);
    addMesh(g, new THREE.CylinderGeometry(2.95 * sc * scale, 2.95 * sc * scale, 0.16 * scale, 8), jadeMat, 0, baseY + 0.08 * scale, 0);

    // Glowing scripture lattice window on south & east/west facets
    for (let w = 0; w < 4; w++) {
      const wa = (w / 4) * Math.PI * 2;
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.62 * sc * scale, 0.74 * scale, 0.14 * scale),
        t % 2 === 0 ? goldMat : cyanMat
      );
      win.position.set(Math.sin(wa) * 2.66 * sc * scale, baseY + 0.72 * scale, Math.cos(wa) * 2.66 * sc * scale);
      win.rotation.y = wa;
      win.userData.skipNormalPass = true;
      g.add(win);
    }

    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.85 * sc * scale, 0.92 * scale, 8), roofMat);
    cone.position.set(0, baseY + 1.72 * scale, 0);
    cone.castShadow = true;
    g.add(cone);

    // Golden wind-bells hanging from upturned octagonal eaves
    if (t % 2 === 0) {
      for (let h = 0; h < 8; h += 2) {
        const ha = (h / 8) * Math.PI * 2;
        addMesh(g, new THREE.BoxGeometry(0.12 * scale, 0.22 * scale, 0.12 * scale), goldMat, Math.cos(ha) * 3.6 * sc * scale, baseY + 1.28 * scale, Math.sin(ha) * 3.6 * sc * scale, false);
      }
    }
  }

  // Golden Dharma Spire & Orbiting Jade Scripture Slips (`万法玉简环`)
  const topY = (0.96 + 7 * 1.92) * scale;
  addMesh(g, new THREE.CylinderGeometry(0.18 * scale, 0.36 * scale, 1.65 * scale, 8), goldMat, 0, topY + 0.75 * scale, 0, false);
  const topOrb = addMesh(g, new THREE.OctahedronGeometry(0.42 * scale, 0), cyanMat, 0, topY + 1.85 * scale, 0, false);
  topOrb.userData.dynamicNode = true;
  if (animatedNodes) {
    animatedNodes.push({ kind: 'spin_float', mesh: topOrb, baseY: topY + 1.85 * scale, phase: 0.7 });
  }

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(2.9 * scale, 0.64 * scale, 0.16 * scale),
    new THREE.MeshBasicMaterial({ map: createNeonSignTexture('万法藏经功法塔', '#064E3B', '#FEF08A', false) })
  );
  plaque.position.set(0, 2.55 * scale, 2.95 * scale);
  g.add(plaque);

  return g;
}

export function buildAuspiciousCloudMesh3D(scale = 1.0, glowHex = '#FEF08A') {
  const cloud = new THREE.Group();
  const bodyMat = pixelMat({
    color: '#F0FDFA',
    emissive: new THREE.Color('#5EEAD4'),
    emissiveIntensity: 0.36,
  });
  const goldTrim = new THREE.MeshBasicMaterial({ color: glowHex });
  const puffs = [
    [0, 0.22, 0, 1.25, 0.42, 0.88],
    [-0.72, 0.18, 0.08, 0.82, 0.36, 0.72],
    [0.74, 0.18, -0.06, 0.84, 0.36, 0.72],
    [-0.36, 0.32, -0.18, 0.72, 0.38, 0.64],
    [0.38, 0.34, 0.16, 0.74, 0.38, 0.64],
  ];
  for (const [px, py, pz, sx, sy, sz] of puffs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 * scale, 0), bodyMat);
    m.position.set(px * scale, py * scale, pz * scale);
    m.scale.set(sx, sy, sz);
    m.userData.skipNormalPass = true;
    cloud.add(m);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78 * scale, 0.05 * scale, 6, 14), goldTrim);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = 0.08 * scale;
  ring.userData.skipNormalPass = true;
  cloud.add(ring);
  return cloud;
}

function buildXianxiaSixPeaksLandmarks3D(container, { blueprint, animatedNodes, staticLightNodes }) {
  const jadeMat = pixelMat({ map: createCarvedStoneTexture('#E2ECE9', '#8AB4AE', '#FFFFFF') });
  const woodMat = pixelMat({ map: createWoodPlankTexture('#7C4A27', '#3E2210', '#B07246') });
  const { map: brzMap, emissiveMap: brzEm } = createBronzeRuneTexture('#B45309', '#FACC15');
  const bronzeMat = pixelMat({ map: brzMap, emissive: new THREE.Color('#FFFFFF'), emissiveMap: brzEm, emissiveIntensity: 0.78 });

  // 1. Peak 5 (`peak_scripture_pagoda`, elev 114px): Seven-Tier Octagonal Scripture & Technique Management Pagoda!
  const pagodaElevM = to3D(114);
  const pagoda = buildSevenTierScripturePagoda3D(1.0, animatedNodes);
  pagoda.position.set(to3D(4680), pagodaElevM, to3D(820));
  container.add(pagoda);
  staticLightNodes.push({
    worldX: 4680, worldY: 920, x: to3D(4680), y: pagodaElevM + 3.6, z: to3D(920),
    color: '#5EEAD4', intensity: 1.9, distance: 16, score: 30,
  });

  // 2. Peak 4 (`peak_sovereign_hall`, elev 106px): Grand Sovereign Nine-Dragon Bronze Cauldron & 4 Imperial Dragon Jade Pillars!
  const palElevM = to3D(106);
  const palPlaza = new THREE.Group();
  palPlaza.position.set(to3D(3360), palElevM, to3D(780));
  addMesh(palPlaza, new THREE.CylinderGeometry(2.4, 2.7, 0.36, 8), jadeMat, 0, 0.18, 0);
  addMesh(palPlaza, new THREE.CylinderGeometry(1.15, 0.92, 1.55, 8), bronzeMat, 0, 1.12, 0);
  const fireCore = addMesh(palPlaza, new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: '#FACC15' }), 0, 2.25, 0, false);
  fireCore.userData.dynamicNode = true;
  animatedNodes.push({ kind: 'spin_float', mesh: fireCore, baseY: 2.25, phase: 0.9 });
  for (const [ox, oz] of [[-4.8, -3.4], [4.8, -3.4], [-4.8, 3.4], [4.8, 3.4]]) {
    addMesh(palPlaza, new THREE.CylinderGeometry(0.32, 0.36, 4.6, 8), jadeMat, ox, 2.3, oz);
    addMesh(palPlaza, new THREE.TorusGeometry(0.42, 0.08, 6, 10), bronzeMat, ox, 3.2, oz);
    addMesh(palPlaza, new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: '#FEF08A' }), ox, 4.85, oz, false);
  }
  container.add(palPlaza);

  // 3. Peak 1 (`peak_herb_garden`, elev 78px): 4 Glowing Immortal Spirit-Herb Raised Terraces (`百草灵药园仙田`)!
  const herbElevM = to3D(78);
  const soilMat = pixelMat({ color: '#3E2723' });
  const herbSpecs = [
    { x: 520, y: 640, col: '#A855F7', label: '千年紫芝畦' },
    { x: 760, y: 640, col: '#F97316', label: '九阳朱果畦' },
    { x: 520, y: 860, col: '#38BDF8', label: '寒月仙莲畦' },
    { x: 760, y: 860, col: '#34D399', label: '青龙灵草畦' },
  ];
  herbSpecs.forEach((hs, idx) => {
    const bed = new THREE.Group();
    bed.position.set(to3D(hs.x), herbElevM, to3D(hs.y));
    addMesh(bed, new THREE.BoxGeometry(4.4, 0.28, 3.4), jadeMat, 0, 0.14, 0);
    addMesh(bed, new THREE.BoxGeometry(3.9, 0.32, 2.9), soilMat, 0, 0.17, 0);
    const glowMat = new THREE.MeshBasicMaterial({ color: hs.col });
    const stemMat = pixelMat({ color: '#16A34A' });
    for (const [hx, hz] of [[-1.1, -0.7], [0, -0.7], [1.1, -0.7], [-1.1, 0.7], [0, 0.7], [1.1, 0.7]]) {
      addMesh(bed, new THREE.BoxGeometry(0.14, 0.42, 0.14), stemMat, hx, 0.52, hz);
      const crystal = addMesh(bed, new THREE.OctahedronGeometry(0.24, 0), glowMat, hx, 0.86, hz, false);
      crystal.userData.dynamicNode = true;
      animatedNodes.push({ kind: 'spin_float', mesh: crystal, baseY: 0.86, phase: idx + hx });
    }
    container.add(bed);
  });

  // 4. Peak 2 (`peak_bazaar_market`, elev 74px): 4 Bustling Xianxia Cultivator Bazaar Stalls (`修真仙家集市摊位`)!
  const bazElevM = to3D(74);
  const bazaarStalls = [
    { x: 420, y: 2540, color: '#0F766E', sign: '九转灵丹摊', orb: '#FACC15' },
    { x: 1080, y: 2540, color: '#991B1B', sign: '紫霄雷符摊', orb: '#38BDF8' },
    { x: 420, y: 2860, color: '#1E3A8A', sign: '寒铁飞剑摊', orb: '#5EEAD4' },
    { x: 1080, y: 2860, color: '#6D28D9', sign: '太古玉简摊', orb: '#F472B6' },
  ];
  bazaarStalls.forEach((st, idx) => {
    const sg = new THREE.Group();
    sg.position.set(to3D(st.x), bazElevM, to3D(st.y));
    const canopyMat = pixelMat({ map: createAwningTexture(st.color, '#FEF3C7') });
    addMesh(sg, new THREE.BoxGeometry(2.6, 0.88, 1.25), woodMat, 0, 0.44, 0);
    for (const [px, pz] of [[-1.2, -0.55], [1.2, -0.55], [-1.2, 0.55], [1.2, 0.55]]) {
      addMesh(sg, new THREE.BoxGeometry(0.10, 2.35, 0.10), woodMat, px, 1.18, pz);
    }
    const roof = addMesh(sg, new THREE.BoxGeometry(2.95, 0.22, 1.65), canopyMat, 0, 2.38, 0);
    roof.rotation.x = 0.10;
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.42, 0.10),
      new THREE.MeshBasicMaterial({ map: createNeonSignTexture(st.sign, '#0F172A', '#FEF08A', false) })
    );
    sign.position.set(0, 2.12, 0.82);
    sg.add(sign);
    for (const gx of [-0.75, 0, 0.75]) {
      addMesh(sg, new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: st.orb }), gx, 1.06, 0.1, false);
    }
    container.add(sg);
    if (idx === 0) {
      staticLightNodes.push({
        worldX: 750, worldY: 2700, x: to3D(750), y: bazElevM + 3.0, z: to3D(2700),
        color: '#FDE047', intensity: 1.5, distance: 14, score: 22,
      });
    }
  });

  // 5. 7 Auspicious Cloud Launch Docks (`祥云腾云渡口` — carved jade cloud platforms + hovering 3D Auspicious Clouds!)
  for (const cd of blueprint?.cloudDocks3D || []) {
    const elevM = to3D(cd.elevationPx || 78);
    const dg = new THREE.Group();
    dg.position.set(to3D(cd.x), elevM, to3D(cd.y));
    addMesh(dg, new THREE.CylinderGeometry(1.65, 1.85, 0.22, 10), jadeMat, 0, 0.11, 0);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.40, 0.12),
      new THREE.MeshBasicMaterial({ map: createNeonSignTexture(cd.name || '祥云腾云渡', '#064E3B', '#5EEAD4', false) })
    );
    sign.position.set(0, 1.65, -1.35);
    addMesh(dg, new THREE.BoxGeometry(0.12, 1.6, 0.12), jadeMat, -0.88, 0.8, -1.35);
    addMesh(dg, new THREE.BoxGeometry(0.12, 1.6, 0.12), jadeMat, 0.88, 0.8, -1.35);
    dg.add(sign);

    const cloud = buildAuspiciousCloudMesh3D(1.05, '#FEF08A');
    cloud.userData.dynamicNode = true;
    cloud.position.set(0, 0.48, 0.15);
    dg.add(cloud);
    animatedNodes.push({ kind: 'float_island', mesh: cloud, baseY: 0.48, phase: cd.x * 0.01 });
    container.add(dg);
  }
}

// ==================== 3. HORROR 404 APARTMENT HUB ⇄ 4 ISOLATED RULE DUNGEONS ====================

function build404TeleportElevator3D(xPx, yPx, labelText = '404 血光电梯', animatedNodes = []) {
  const g = new THREE.Group();
  g.position.set(to3D(xPx), 0, to3D(yPx));

  const darkFrameMat = pixelMat({ map: createMetalPixelTexture('#1E293B', '#64748B', '#090D16') });
  const steelDoorMat = pixelMat({ map: createMetalPixelTexture('#64748B', '#CBD5E1', '#1E293B') });
  const crimsonGlow = new THREE.MeshBasicMaterial({ color: '#F43F5E' });

  // Elevator shaft housing + stainless double doors + blood-red seam + digital [404] floor display!
  addMesh(g, new THREE.BoxGeometry(3.4, 3.6, 1.15), darkFrameMat, 0, 1.8, 0);
  addMesh(g, new THREE.BoxGeometry(1.18, 2.55, 0.12), steelDoorMat, -0.64, 1.32, 0.56);
  addMesh(g, new THREE.BoxGeometry(1.18, 2.55, 0.12), steelDoorMat, 0.64, 1.32, 0.56);
  // Glowing crimson rift crack between elevator doors!
  const seam = addMesh(g, new THREE.BoxGeometry(0.10, 2.56, 0.14), crimsonGlow, 0, 1.32, 0.57, false);
  seam.userData.skipNormalPass = true;

  const ledSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.52, 0.16),
    new THREE.MeshBasicMaterial({ map: createNeonSignTexture(labelText, '#4C0519', '#FB7185', false) })
  );
  ledSign.position.set(0, 3.05, 0.60);
  g.add(ledSign);

  // Pulsing crimson elevator boarding mat on floor (`站上或按[E]传送`)
  const matRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.48, 16),
    new THREE.MeshBasicMaterial({ color: '#F43F5E', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  matRing.rotation.x = -Math.PI * 0.5;
  matRing.position.set(0, 0.035, 1.55);
  matRing.userData.skipNormalPass = true;
  matRing.userData.dynamicNode = true;
  g.add(matRing);
  animatedNodes.push({ kind: 'formation_ring', mesh: matRing, speed: 0.85 });

  return g;
}

function buildEnclosedRoomWalls3D(parent, { x0Px, y0Px, x1Px, y1Px, wallHex = '#232B3A', trimHex = '#881337', title = '' }) {
  const wallMat = pixelMat({ map: createMasonrySideTexture(wallHex, 4, 2) });
  const trimMat = pixelMat({ map: createMetalPixelTexture(trimHex, '#FB7185', '#0F172A') });
  const x0 = to3D(x0Px);
  const z0 = to3D(y0Px);
  const x1 = to3D(x1Px);
  const z1 = to3D(y1Px);
  const wM = x1 - x0;
  const dM = z1 - z0;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;

  // Full 3.5m North, West, East architectural walls + 0.62m cutaway South parapet wall (zero camera occlusion!)
  addMesh(parent, new THREE.BoxGeometry(wM + 0.5, 3.5, 0.48), wallMat, cx, 1.75, z0);
  addMesh(parent, new THREE.BoxGeometry(wM + 0.56, 0.20, 0.56), trimMat, cx, 3.55, z0);
  addMesh(parent, new THREE.BoxGeometry(0.48, 3.5, dM), wallMat, x0, 1.75, cz);
  addMesh(parent, new THREE.BoxGeometry(0.48, 3.5, dM), wallMat, x1, 1.75, cz);
  addMesh(parent, new THREE.BoxGeometry(wM + 0.5, 0.58, 0.42), wallMat, cx, 0.29, z1);
  addMesh(parent, new THREE.BoxGeometry(wM + 0.54, 0.12, 0.48), trimMat, cx, 0.62, z1);

  if (title) {
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.76, 0.18),
      new THREE.MeshBasicMaterial({ map: createNeonSignTexture(title, '#1E162B', '#FB7185', false) })
    );
    banner.position.set(cx, 3.98, z0 + 0.22);
    parent.add(banner);
  }
}

function buildHorror404ApartmentAndDungeons3D(container, { animatedNodes, staticLightNodes }) {
  const ironDoorMat = pixelMat({ map: createMetalPixelTexture('#334155', '#64748B', '#0F172A') });
  const woodDeskMat = pixelMat({ map: createWoodPlankTexture('#78472A', '#3E2415', '#B45309') });
  const darkOakMat = pixelMat({ map: createWoodPlankTexture('#451A03', '#1E0B02', '#78350F') });
  const redGlow = new THREE.MeshBasicMaterial({ color: '#F43F5E' });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: '#22D3EE' });
  const goldGlow = new THREE.MeshBasicMaterial({ color: '#FEF08A' });

  // ==================== ZONE 0: 404 HAUNTED APARTMENT HUB (`x=256..1600, y=192..1312`) ====================
  buildEnclosedRoomWalls3D(container, {
    x0Px: 256, y0Px: 192, x1Px: 1600, y1Px: 1312,
    wallHex: '#283142', trimHex: '#881337', title: '404号午夜公寓楼 · 电梯大厅',
  });
  container.add(build404TeleportElevator3D(928, 224, '404 副本升降梯 [E]', animatedNodes));

  // Apartment Room 401, 402, 403, 404 Security Iron Doors with glowing red peepholes along West & East walls!
  const aptDoors = [
    { x: 274, y: 560, ry: Math.PI * 0.5, label: '401室' },
    { x: 274, y: 980, ry: Math.PI * 0.5, label: '402室' },
    { x: 1582, y: 560, ry: -Math.PI * 0.5, label: '403室' },
    { x: 1582, y: 980, ry: -Math.PI * 0.5, label: '404凶宅' },
  ];
  for (const ad of aptDoors) {
    const dg = new THREE.Group();
    dg.position.set(to3D(ad.x), 0, to3D(ad.y));
    dg.rotation.y = ad.ry;
    addMesh(dg, new THREE.BoxGeometry(1.45, 2.45, 0.16), ironDoorMat, 0, 1.22, 0.08);
    addMesh(dg, new THREE.BoxGeometry(0.12, 0.12, 0.20), redGlow, 0, 1.58, 0.12, false);
    const numPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.34, 0.08),
      new THREE.MeshBasicMaterial({ map: createNeonSignTexture(ad.label, '#4C0519', '#FDA4AF', false) })
    );
    numPlate.position.set(0, 2.08, 0.16);
    dg.add(numPlate);
    container.add(dg);
  }

  // ==================== DUNGEON ①: 404 MIDNIGHT FRESH SUPERMARKET (`x=2816..4864, y=192..1344`) ====================
  buildEnclosedRoomWalls3D(container, {
    x0Px: 2816, y0Px: 192, x1Px: 4864, y1Px: 1344,
    wallHex: '#1E2D3B', trimHex: '#0E7490', title: '副本① · 404午夜生鲜超市',
  });
  container.add(build404TeleportElevator3D(3840, 224, '404 返回公寓梯 [E]', animatedNodes));

  // Glowing Cold-Chain Glass Meat/Seafood Display Freezers along North Wall
  for (const fx of [3160, 3480]) {
    const frz = new THREE.Group();
    frz.position.set(to3D(fx), 0, to3D(246));
    addMesh(frz, new THREE.BoxGeometry(2.8, 2.3, 0.95), ironDoorMat, 0, 1.15, 0);
    const glass = addMesh(frz, new THREE.BoxGeometry(2.5, 1.45, 0.12), cyanGlow, 0, 1.32, 0.46, false);
    glass.userData.skipNormalPass = true;
    container.add(frz);
  }

  // ==================== DUNGEON ②: 404 HAUNTED ZOO (`x=224..1888, y=1952..3392`) ====================
  buildEnclosedRoomWalls3D(container, {
    x0Px: 224, y0Px: 1952, x1Px: 1888, y1Px: 3392,
    wallHex: '#2A1D24', trimHex: '#9F1239', title: '副本② · 404荒废怪谈动物园',
  });
  container.add(build404TeleportElevator3D(1056, 1984, '404 返回公寓梯 [E]', animatedNodes));

  // Bioluminescent Cyan Jellyfish Sanctuary Column & Safe-Zone Ring (`夜光水母理智庇护柱`, 1056, 2680)!
  const jelly = new THREE.Group();
  jelly.position.set(to3D(1056), 0, to3D(2680));
  addMesh(jelly, new THREE.CylinderGeometry(1.45, 1.65, 0.42, 12), ironDoorMat, 0, 0.21, 0);
  const tankGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(1.28, 1.28, 3.2, 12),
    new THREE.MeshBasicMaterial({ color: '#06B6D4', transparent: true, opacity: 0.42 })
  );
  tankGlass.position.y = 2.0;
  tankGlass.userData.skipNormalPass = true;
  jelly.add(tankGlass);
  addMesh(jelly, new THREE.CylinderGeometry(1.48, 1.36, 0.34, 12), ironDoorMat, 0, 3.72, 0);
  for (let j = 0; j < 3; j++) {
    const jf = addMesh(jelly, new THREE.SphereGeometry(0.32, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), cyanGlow, (j - 1) * 0.48, 1.6 + j * 0.45, 0, false);
    jf.userData.dynamicNode = true;
    animatedNodes.push({ kind: 'spin_float', mesh: jf, baseY: 1.6 + j * 0.45, phase: j * 1.4 });
  }
  const safeRing = new THREE.Mesh(
    new THREE.RingGeometry(3.6, 3.85, 20),
    new THREE.MeshBasicMaterial({ color: '#22D3EE', side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  safeRing.rotation.x = -Math.PI * 0.5;
  safeRing.position.y = 0.03;
  safeRing.userData.skipNormalPass = true;
  jelly.add(safeRing);
  container.add(jelly);

  // ==================== DUNGEON ③: 404 NO.4 MIDDLE SCHOOL CLASSROOM (`x=2240..3616, y=1952..3392`) ====================
  buildEnclosedRoomWalls3D(container, {
    x0Px: 2240, y0Px: 1952, x1Px: 3616, y1Px: 3392,
    wallHex: '#263238', trimHex: '#0F766E', title: '副本③ · 404第四中学晚自习楼',
  });
  container.add(build404TeleportElevator3D(2400, 1984, '404 返回公寓梯 [E]', animatedNodes));

  // Giant Dark-Green Slate Blackboard (`黑板与讲台`) + Reverse-Running Crimson Clock on Classroom North Wall!
  const schoolNorth = new THREE.Group();
  schoolNorth.position.set(to3D(2928), 0, to3D(1990));
  const boardTex = createNeonSignTexture('晚自习守则：红铃响时严禁回头', '#0F2E22', '#E2E8F0', false);
  const board = new THREE.Mesh(new THREE.BoxGeometry(7.4, 2.05, 0.16), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(0, 1.95, 0.25);
  schoolNorth.add(board);
  addMesh(schoolNorth, new THREE.BoxGeometry(7.7, 0.14, 0.28), woodDeskMat, 0, 0.90, 0.28);
  // Teacher's wooden podium desk (`讲台`)
  addMesh(schoolNorth, new THREE.BoxGeometry(4.2, 0.24, 1.8), woodDeskMat, 0, 0.12, 1.45);
  addMesh(schoolNorth, new THREE.BoxGeometry(1.9, 1.12, 0.95), woodDeskMat, 0, 0.78, 1.55);
  // Reverse-running crimson classroom clock above blackboard!
  const sClock = new THREE.Mesh(new THREE.CircleGeometry(0.52, 12), new THREE.MeshBasicMaterial({ map: createClockFacePixelTexture(true) }));
  sClock.position.set(0, 3.32, 0.28);
  schoolNorth.add(sClock);
  container.add(schoolNorth);

  // 9 Sets of Wooden Student Desks & Chairs + Corridor Steel Lockers (batched neatly!)
  for (const dx of [2620, 2928, 3236]) {
    for (const dy of [2460, 2680, 2900]) {
      const dk = new THREE.Group();
      dk.position.set(to3D(dx), 0, to3D(dy));
      addMesh(dk, new THREE.BoxGeometry(2.35, 0.78, 0.95), woodDeskMat, 0, 0.39, -0.18);
      addMesh(dk, new THREE.BoxGeometry(2.1, 0.46, 0.48), darkOakMat, 0, 0.23, 0.58);
      // Open textbook on desk
      addMesh(dk, new THREE.BoxGeometry(0.55, 0.05, 0.42), pixelMat({ color: '#E2E8F0' }), -0.5, 0.81, -0.18, false);
      container.add(dk);
    }
  }
  // West wall steel student lockers
  for (let ly = 2320; ly <= 3160; ly += 210) {
    addMesh(container, new THREE.BoxGeometry(0.65, 2.25, 1.8), ironDoorMat, to3D(2276), 1.12, to3D(ly));
  }

  // ==================== DUNGEON ④: 404 FOG-SEA GOTHIC OLD CHURCH (`x=3904..4992, y=1952..3392`) ====================
  buildEnclosedRoomWalls3D(container, {
    x0Px: 3904, y0Px: 1952, x1Px: 4992, y1Px: 3392,
    wallHex: '#251E33', trimHex: '#BE123C', title: '副本④ · 404雾海哥特旧教堂',
  });
  container.add(build404TeleportElevator3D(4040, 1984, '404 返回公寓梯 [E]', animatedNodes));

  // Gothic Apse: Stained-Glass Rose Window, Pipe Organ Brass Pipes & Crimson Velvet Altar (`4448, 2020`)!
  const apse = new THREE.Group();
  apse.position.set(to3D(4448), 0, to3D(1996));
  const roseTex = createGothicRoseWindowTexture();
  const roseMesh = new THREE.Mesh(new THREE.CircleGeometry(1.35, 14), new THREE.MeshBasicMaterial({ map: roseTex }));
  roseMesh.position.set(0, 2.35, 0.28);
  apse.add(roseMesh);

  const brassMat = pixelMat({ map: createMetalPixelTexture('#B45309', '#FEF08A', '#451A03') });
  for (const side of [-1, 1]) {
    for (let p = 0; p < 5; p++) {
      const ph = 2.8 - p * 0.34;
      addMesh(apse, new THREE.CylinderGeometry(0.11, 0.11, ph, 6), brassMat, side * (1.75 + p * 0.32), 0.6 + ph * 0.5, 0.24);
    }
  }
  // Stepped Crimson Altar & Silver Candlesticks
  addMesh(apse, new THREE.BoxGeometry(5.6, 0.34, 2.4), pixelMat({ color: '#881337' }), 0, 0.17, 1.85);
  addMesh(apse, new THREE.BoxGeometry(2.8, 1.08, 1.15), darkOakMat, 0, 0.85, 2.05);
  addMesh(apse, new THREE.BoxGeometry(2.84, 0.22, 1.20), pixelMat({ color: '#BE123C' }), 0, 1.38, 2.05);
  for (const cxOff of [-1.05, 1.05]) {
    addMesh(apse, new THREE.CylinderGeometry(0.08, 0.14, 0.68, 6), ironDoorMat, cxOff, 1.75, 2.05);
    addMesh(apse, new THREE.OctahedronGeometry(0.14, 0), goldGlow, cxOff, 2.18, 2.05, false);
  }
  container.add(apse);

  // 8 Gothic Dark-Oak Prayer Pews flanking the central crimson carpet aisle (`4190` & `4706`)
  for (const px of [4190, 4706]) {
    for (const py of [2480, 2700, 2920, 3140]) {
      const pew = new THREE.Group();
      pew.position.set(to3D(px), 0, to3D(py));
      addMesh(pew, new THREE.BoxGeometry(4.4, 0.48, 0.72), darkOakMat, 0, 0.24, 0);
      addMesh(pew, new THREE.BoxGeometry(4.4, 0.96, 0.16), darkOakMat, 0, 0.56, 0.30);
      container.add(pew);
    }
  }

  staticLightNodes.push(
    { worldX: 928, worldY: 360, x: to3D(928), y: 2.8, z: to3D(360), color: '#F43F5E', intensity: 1.45, distance: 12, score: 25 },
    { worldX: 1056, worldY: 2680, x: to3D(1056), y: 2.8, z: to3D(2680), color: '#22D3EE', intensity: 1.65, distance: 13, score: 26 },
    { worldX: 4448, worldY: 2240, x: to3D(4448), y: 3.0, z: to3D(2240), color: '#FB7185', intensity: 1.55, distance: 13, score: 26 }
  );
}

// ==================== 4. DIEGETIC WORLD BORDERS (NO BARCODE NORTH-MIST, NO BEACH IN CLOUD-SEA/VOID!) ====================

function buildDiegeticWorldBorders3D(W, H, sceneId, animatedNodes = [], ownedTextures = []) {
  const borderGroup = new THREE.Group();
  borderGroup.name = 'DiegeticNaturalWorldBorders3D';

  // Mini Shanghai uses natural sloping beaches & endless animated ocean (`ShanghaiCoastalOcean3D`) — no hard granite frame!
  // Horror 404 isolated rooms float in pure abyssal darkness; Xianxia floats in rolling Cloud Sea!
  return borderGroup;
  return borderGroup;
}

export function buildBespokeHeroLandmarksAndBorders3D(worldGroup, {
  sceneId = 'ep01_dragon_king',
  blueprint = null,
  W = 160,
  H = 112,
  animatedNodes = [],
  staticLightNodes = [],
  ownedTextures = [],
} = {}) {
  const container = new THREE.Group();
  container.name = 'BespokeLandmarksAndDiegeticBorders3D';

  if (sceneId === 'ep01_dragon_king') {
    buildMiniShanghaiLandmarks3D(container, { blueprint, animatedNodes, staticLightNodes });
  } else if (sceneId === 'ep02_cultivation_sys') {
    buildXianxiaSixPeaksLandmarks3D(container, { blueprint, animatedNodes, staticLightNodes });
  } else if (sceneId === 'ep03_rule_horror') {
    buildHorror404ApartmentAndDungeons3D(container, { animatedNodes, staticLightNodes });
  }

  container.add(buildDiegeticWorldBorders3D(W, H, sceneId, animatedNodes, ownedTextures));

  const dynSet = new Set();
  container.traverse((n) => {
    if (n.userData?.dynamicNode) dynSet.add(n);
  });
  batchStaticMeshesInGroup(container, dynSet);

  worldGroup.add(container);
  return container;
}
