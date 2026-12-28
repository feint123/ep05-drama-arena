/**
 * Critters3D — V34 N 向（8方向）DNA 程序化 2D 像素生物群落 + 四维立体生态（街巷/水面/屋檐空调外机跑酷猫/电线杆悬链线栖鸟）
 *
 * 核心升级：
 * 1. 全面切换为 N 向（8 朝向）DNA 种子程序化 2D 模块化像素动画立牌（`ProceduralPixelCritterRig`），
 *    自动派生橘猫、三花、燕尾黑猫、暹罗、奶牛猫、赤柴、黑柴、短腿柯基、哈士奇、斑点狗、麻雀、白鸽、春燕、404渡鸦、绿头鸭、红白/三色/黄金锦鲤、九色灵鹿、红眼白兔等数十种灵动个体；
 * 2. 四层立体动态生态：
 *    - 地面街巷与草甸漫步/追逐/讨食/撸宠互动；
 *    - 光追湖面与灵泉划水绿头鸭 + 水下游弋锦鲤（实时激发 `waterRaytracer` 物理涟漪）；
 *    - 建筑立体跑酷猫咪：沿【一楼空调外机 -> 条纹遮阳棚 -> 二楼空调外机/木阳台 -> 屋檐瓦脊】奔跑、抛物线跳跃与揣手舔爪；
 *    - 电线与屋檐栖鸟：麻雀、白鸽、渡鸦停留在街边 3D 悬链线电线与飞檐翘角上歪头踱步，受惊或定时成群振翅飞往相邻电线/屋檐！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import {
  generateCritterDna,
  getOrBakeCritterAtlas,
  headingTo8DirIndex,
} from '../render/ProceduralPixelCritterRig.b7cb274c.js';
import { getElevationPxAt } from './MountainPeaks3D.f542cc07.js';

const PX_PER_UNIT = 32;
const to3DX = (px) => px / PX_PER_UNIT;
const to3DZ = (py) => py / PX_PER_UNIT;

const _sharedPlaneGeo = new THREE.PlaneGeometry(1, 1);
const _sharedShadowGeo = new THREE.CircleGeometry(0.34, 8);
_sharedShadowGeo.rotateX(-Math.PI * 0.5);
const _sharedShadowMat = new THREE.MeshBasicMaterial({
  color: '#090D1C',
  transparent: true,
  opacity: 0.25,
  depthWrite: false,
});
_sharedShadowMat.userData.sharedPixelMat = true;

export function buildCritter3D(kind = 'calico_cat', seed = 1) {
  const dna = generateCritterDna(seed, kind);
  const atlas = getOrBakeCritterAtlas(dna);
  const initFrame = atlas.dirs[2].idle0; // S-facing default

  const root = new THREE.Group();
  const sz = dna.billboardMeters || 0.95;

  const shadow = new THREE.Mesh(_sharedShadowGeo, _sharedShadowMat);
  shadow.position.y = 0.02;
  shadow.scale.setScalar(sz * 0.85);
  shadow.userData.skipNormalPass = true;

  const sprite = new THREE.Mesh(_sharedPlaneGeo, initFrame.mat);
  sprite.customDepthMaterial = initFrame.depthMat;
  sprite.scale.set(sz, sz, 1);
  // Perpendicular to straightened 0° front-facing top-down oblique camera!
  sprite.rotation.x = dna.species === 'koi' ? -1.18 : -0.68;
  sprite.position.y = dna.species === 'koi' ? 0.06 : sz * 0.43;
  sprite.castShadow = dna.species !== 'koi';

  root.add(shadow, sprite);
  root.userData = {
    is2DCritterBillboard: true,
    critterKind: kind,
    dna,
    atlas,
    sprite,
    shadow,
    sz,
  };
  return root;
}

export function buildRedEyedRabbit3D(seed = 404) {
  return buildCritter3D('red_eyed_rabbit', seed);
}

export function animateCritter3D(group, state = {}, steppedT = 0) {
  if (!group?.userData?.is2DCritterBillboard) return;
  const { atlas, sprite, shadow, dna, sz } = group.userData;
  const t = steppedT + (state.phase || 0);
  const spd = Math.hypot(state.vx || 0, state.vy || 0);
  const excited = (state.excitedTimer || 0) > 0;
  const flying = Boolean(state.flying || state.leaping);

  // Convert heading into 8-direction index (since billboard faces camera directly, group.rotation.y stays 0!)
  group.rotation.y = 0;
  const heading = state.heading ?? 0.6;
  const dirIdx = headingTo8DirIndex(heading);
  const dirFrames = atlas.dirs[dirIdx] || atlas.dirs[2];

  let poseKey = 'idle0';
  if (dna.species === 'bird' && flying) {
    poseKey = (Math.floor(t * 14) % 2 === 0) ? 'special' : 'walk2';
  } else if (spd > 6 || state.leaping) {
    const step = Math.floor(t * (dna.species === 'koi' ? 7 : 10)) % 3;
    poseKey = step === 0 ? 'walk0' : (step === 1 ? 'walk1' : 'walk2');
  } else if (excited) {
    poseKey = (Math.floor(t * 8) % 2 === 0) ? 'special' : 'idle1';
  } else {
    const cyc = t % 7.5;
    if (cyc > 4.2 && cyc < 6.8 && dna.species !== 'koi') {
      poseKey = 'special'; // Cat licking paw / Dog play-bow / Deer grazing / Bird pecking!
    } else {
      poseKey = (Math.floor(t * 2.4) % 2 === 0) ? 'idle0' : 'idle1';
    }
  }

  const frame = dirFrames[poseKey] || dirFrames.idle0;
  if (sprite.material !== frame.mat) {
    sprite.material = frame.mat;
    sprite.customDepthMaterial = frame.depthMat;
  }

  const hopLift = (excited && !flying) ? Math.abs(Math.sin(t * 11)) * 0.08 : 0;
  sprite.position.y = (dna.species === 'koi' ? 0.05 : sz * 0.43) + hopLift;
  if (shadow) {
    shadow.visible = !state.inWater && dna.species !== 'koi' && !state.onWire;
  }
}

function buildBaseGroundAndWaterRoster(sceneId) {
  if (sceneId === 'ep02_cultivation_sys') {
    return [
      { kind: 'spirit_deer', seed: 11, x: 540, y: 1220, r: 135, friendly: true, quip: '灵鹿轻鸣，降下瑶池瑞气!' },
      { kind: 'spirit_deer', seed: 22, x: 1260, y: 1080, r: 115, friendly: true, quip: '白鹿低首蹭手，灵力充盈!' },
      { kind: 'spirit_deer', seed: 33, x: 560, y: 2620, r: 125, friendly: true, quip: '九色灵鹿踏草生花!' },
      { kind: 'spirit_deer', seed: 44, x: 3120, y: 3160, r: 140, friendly: true, quip: '仙鹿回眸，仙韵流转!' },
      { kind: 'calico_cat', seed: 51, x: 360, y: 1240, r: 90, friendly: true, quip: '丹房灵猫打了个滚，蹭出一缕丹香!' },
      { kind: 'orange_cat', seed: 62, x: 1020, y: 2220, r: 90, friendly: true, quip: '百宝斋招财橘猫喵呜招手!' },
      { kind: 'koi_carp', seed: 101, x: 880, y: 860, r: 110, inWater: true, bounds: { x0: 744, x1: 1144, y0: 764, y1: 972 } },
      { kind: 'koi_carp', seed: 102, x: 1020, y: 900, r: 100, inWater: true, bounds: { x0: 744, x1: 1144, y0: 764, y1: 972 } },
      { kind: 'koi_carp', seed: 103, x: 4660, y: 1040, r: 110, inWater: true, bounds: { x0: 4520, x1: 4920, y0: 912, y1: 1164 } },
      { kind: 'koi_carp', seed: 104, x: 4810, y: 1080, r: 100, inWater: true, bounds: { x0: 4520, x1: 4920, y0: 912, y1: 1164 } },
      { kind: 'koi_carp', seed: 105, x: 1552, y: 1620, r: 90, inWater: true, bounds: { x0: 1500, x1: 1604, y0: 1320, y1: 1960 } },
      { kind: 'mallard_duck', seed: 201, x: 1552, y: 2140, r: 95, inWater: true, bounds: { x0: 1500, x1: 1604, y0: 1920, y1: 2360 } },
      { kind: 'mallard_duck', seed: 202, x: 2576, y: 1180, r: 95, inWater: true, bounds: { x0: 2522, x1: 2628, y0: 940, y1: 1460 } },
      { kind: 'sparrow', seed: 303, x: 780, y: 2540, r: 85, flyer: true },
      { kind: 'sparrow', seed: 306, x: 2040, y: 1480, r: 85, flyer: true },
    ];
  }

  if (sceneId === 'ep03_rule_horror') {
    return [
      { kind: 'red_eyed_rabbit', seed: 401, x: 520, y: 2420, r: 115, spooky: true, quip: '红眼白兔死死盯着你，蹦跳躲开!' },
      { kind: 'red_eyed_rabbit', seed: 402, x: 660, y: 2820, r: 110, spooky: true, quip: '守则警告：切勿长时间直视红眼白兔!' },
      { kind: 'red_eyed_rabbit', seed: 403, x: 1120, y: 2440, r: 110, spooky: true, quip: '灰影诡兔双耳高频抽动，转向水母馆!' },
      { kind: 'calico_cat', seed: 412, x: 2740, y: 420, r: 85, friendly: true, quip: '24H便利店玄猫喵呜一声，替你驱散寒意!' },
      { kind: 'calico_cat', seed: 414, x: 880, y: 430, r: 85, friendly: true, quip: '筒子楼黑猫弓背警惕着四楼楼梯口!' },
      { kind: 'shiba_inu', seed: 419, x: 2980, y: 2220, r: 105, friendly: true, quip: '守夜猎犬朝着末班月台低吠提醒!' },
      { kind: 'midnight_raven', seed: 501, x: 680, y: 580, r: 85, flyer: true },
      { kind: 'midnight_raven', seed: 502, x: 960, y: 610, r: 85, flyer: true },
      { kind: 'midnight_raven', seed: 503, x: 2040, y: 1480, r: 95, flyer: true },
      { kind: 'midnight_raven', seed: 504, x: 2280, y: 1520, r: 95, flyer: true },
      { kind: 'midnight_raven', seed: 505, x: 3440, y: 580, r: 90, flyer: true },
      { kind: 'midnight_raven', seed: 506, x: 3060, y: 2380, r: 90, flyer: true },
    ];
  }

  // Urban Rich Procedural Variety (Cats of 6 coats, Shiba/Corgi/Husky/Dalmatian dogs, Ducks, Koi, Pigeons, Sparrows!)
  return [
    { kind: 'calico_cat', seed: 1, x: 250, y: 360, r: 95, friendly: true, quip: '夜猫三花店长翻肚呼噜~ 心情大好!' },
    { kind: 'orange_cat', seed: 2, x: 640, y: 365, r: 85, friendly: true, quip: '烧烤摊橘白虎斑蹲守烤串香，喵喵讨食!' },
    { kind: 'calico_cat', seed: 4, x: 1390, y: 380, r: 90, friendly: true, quip: '暹罗小猫歪头蹭了蹭你的裤脚~' },
    { kind: 'shiba_inu', seed: 8, x: 1010, y: 450, r: 120, friendly: true, quip: '元气赤柴疯狂摇卷尾：汪汪助威!' },
    { kind: 'shiba_inu', seed: 10, x: 480, y: 780, r: 115, friendly: true, quip: '短腿柯基迈着小碎步摇臀卖萌!' },
    { kind: 'dog', seed: 13, x: 620, y: 2040, r: 135, friendly: true, quip: '雪橇哈士奇原地转圈嗷呜打招呼!' },
    { kind: 'dog', seed: 16, x: 2520, y: 430, r: 120, friendly: true, quip: '斑点猎犬礼貌蹲坐摇尾!' },
    { kind: 'calico_cat', seed: 7, x: 380, y: 1990, r: 90, friendly: true, quip: '茶咖馆奶牛猫伸了个超长懒腰!' },
    { kind: 'orange_cat', seed: 12, x: 3120, y: 2040, r: 95, friendly: true, quip: '拍卖行招财橘座揣手眯眼打盹!' },
    { kind: 'mallard_duck', seed: 21, x: 560, y: 2560, r: 120, inWater: true, bounds: { x0: 400, x1: 730, y0: 2420, y1: 2820 } },
    { kind: 'mallard_duck', seed: 22, x: 1020, y: 2660, r: 120, inWater: true, bounds: { x0: 880, x1: 1190, y0: 2420, y1: 2820 } },
    { kind: 'mallard_duck', seed: 23, x: 680, y: 2290, r: 85, inWater: false },
    { kind: 'koi_carp', seed: 30, x: 520, y: 2680, r: 110, inWater: true, bounds: { x0: 400, x1: 730, y0: 2420, y1: 2820 } },
    { kind: 'koi_carp', seed: 31, x: 960, y: 2520, r: 110, inWater: true, bounds: { x0: 880, x1: 1190, y0: 2420, y1: 2820 } },
    { kind: 'koi_carp', seed: 32, x: 2980, y: 2940, r: 140, inWater: true, bounds: { x0: 2620, x1: 3380, y0: 2830, y1: 3090 } },
    { kind: 'park_pigeon', seed: 41, x: 2640, y: 520, r: 90, flyer: true },
    { kind: 'park_pigeon', seed: 42, x: 2710, y: 548, r: 90, flyer: true },
    { kind: 'park_pigeon', seed: 43, x: 3110, y: 530, r: 90, flyer: true },
    { kind: 'park_pigeon', seed: 44, x: 820, y: 2140, r: 90, flyer: true },
    { kind: 'sparrow', seed: 45, x: 880, y: 2168, r: 90, flyer: true },
  ];
}

export class CritterEcologyManager3D {
  constructor() {
    this.critters = [];
    this.elevatedPerches = [];
  }

  clear() {
    this.critters = [];
    this.elevatedPerches = [];
  }

  build(worldGroup, sceneId, blueprint, {
    catElevatedPaths = [],
    eaveBirdPerches = [],
    powerLinePerches = [],
  } = {}) {
    this.clear();

    // 1. Ground & Water Critters
    const specs = blueprint?.critters3D || buildBaseGroundAndWaterRoster(sceneId);
    specs.forEach((sp, idx) => {
      const seed = sp.seed ?? (idx * 17 + 5);
      const mesh = buildCritter3D(sp.kind, seed);
      const dnaName = mesh.userData?.dna?.breedName || sp.name || '小动物';
      const baseElevPx = sp.inWater ? 0 : getElevationPxAt(blueprint, sp.x, sp.y);
      const y3D = sp.inWater ? 0.02 : (baseElevPx / PX_PER_UNIT);
      mesh.position.set(to3DX(sp.x), y3D, to3DZ(sp.y));
      worldGroup.add(mesh);

      this.critters.push({
        id: `critter_${idx}_${sp.kind}`,
        mode: 'ground_or_water',
        spec: { ...sp, name: sp.name || dnaName },
        mesh,
        x: sp.x,
        y: sp.y,
        zM: 0,
        vzM: 0,
        homeX: sp.x,
        homeY: sp.y,
        vx: 0,
        vy: 0,
        heading: (idx * 1.3) % (Math.PI * 2),
        moveTimer: 0.9 + (idx % 5) * 0.5,
        moving: sp.inWater || (idx % 2 === 0),
        flying: false,
        inWater: Boolean(sp.inWater),
        excitedTimer: 0,
        interactCd: 0,
        rippleTimer: (idx % 4) * 0.25,
        phase: idx * 0.87,
      });
    });

    // 2. Rooftop / Eave / Awning / AC-Unit Parkour Cats (`屋檐与空调外机跑动猫咪`)!
    const maxRoofCats = Math.min(catElevatedPaths.length, 14);
    for (let i = 0; i < maxRoofCats; i++) {
      const pathObj = catElevatedPaths[(i * 2) % catElevatedPaths.length];
      if (!pathObj?.points?.length) continue;
      const startIdx = i % pathObj.points.length;
      const pt = pathObj.points[startIdx];
      const seed = 700 + i * 19;
      const mesh = buildCritter3D(i % 2 === 0 ? 'calico_cat' : 'orange_cat', seed);
      mesh.position.set(to3DX(pt.x), pt.yM, to3DZ(pt.y));
      worldGroup.add(mesh);

      this.critters.push({
        id: `roof_cat_${i}`,
        mode: 'roof_cat',
        spec: { kind: 'cat', name: `飞檐${mesh.userData.dna.breedName}` },
        mesh,
        waypoints: pathObj.points,
        wpIdx: startIdx,
        targetWpIdx: (startIdx + 1) % pathObj.points.length,
        leapT: 0,
        leaping: false,
        restTimer: 0.6 + (i % 4) * 0.8,
        x: pt.x,
        y: pt.y,
        yM: pt.yM,
        vx: 0,
        vy: 0,
        heading: i % 2 === 0 ? 0.2 : 2.9,
        phase: i * 1.15,
      });
    }

    // 3. Catenary Power-Line & Roof-Eave Perching Birds (`电线与屋檐停留惊飞小鸟`)!
    this.elevatedPerches = [...powerLinePerches, ...eaveBirdPerches];
    if (this.elevatedPerches.length > 0) {
      const birdKind = sceneId === 'ep03_rule_horror' ? 'midnight_raven' : 'sparrow';
      const birdCount = Math.min(this.elevatedPerches.length, 26);
      for (let b = 0; b < birdCount; b++) {
        const pIdx = Math.floor((b / birdCount) * this.elevatedPerches.length);
        const perch = this.elevatedPerches[pIdx];
        const kind = (sceneId === 'ep01_dragon_king' && b % 4 === 0) ? 'park_pigeon' : birdKind;
        const mesh = buildCritter3D(kind, 900 + b * 23);
        mesh.position.set(to3DX(perch.x), perch.yM, to3DZ(perch.y));
        worldGroup.add(mesh);

        this.critters.push({
          id: `wire_bird_${b}`,
          mode: 'perch_bird',
          spec: { kind, name: mesh.userData.dna.breedName, flyer: true },
          mesh,
          perchIdx: pIdx,
          targetPerchIdx: pIdx,
          onWire: perch.kind === 'wire',
          x: perch.x,
          y: perch.y,
          yM: perch.yM,
          startX: perch.x,
          startY: perch.y,
          startYM: perch.yM,
          flightT: 0,
          flightDur: 1.2,
          flying: false,
          perchTimer: 2.2 + (b % 7) * 0.9,
          vx: 0,
          vy: 0,
          heading: (b % 2 === 0) ? 0.35 : 2.75,
          phase: b * 0.73,
        });
      }
    }
  }

  tryInteractNearby(engine, maxDistPx = 110) {
    const p = engine?.player;
    if (!p) return false;
    let best = null;
    let bestD = maxDistPx;
    for (const c of this.critters) {
      if (c.mode !== 'ground_or_water' || c.inWater || c.flying || c.interactCd > 0) continue;
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (!best) return false;

    best.interactCd = 6.5;
    best.excitedTimer = 2.4;
    best.moving = false;
    best.vx = 0;
    best.vy = 0;
    best.heading = Math.atan2(p.y - best.y, p.x - best.x);

    if (best.spec.spooky) {
      const away = Math.atan2(best.y - p.y, best.x - p.x);
      best.heading = away;
      best.moving = true;
      best.moveTimer = 1.4;
      best.vx = Math.cos(away) * 145;
      best.vy = Math.sin(away) * 145;
      engine.floatTexts?.push({
        x: best.x, y: best.y - 34,
        text: `${best.spec.name} · 警觉蹦跳逃离!`,
        color: '#FB7185', scale: 1.08, life: 1.0, maxLife: 1.0,
      });
      engine.callbacks?.onSubtitle?.(`怪谈生态 · ${best.spec.name}`, best.spec.quip || '红眼白兔警觉地蹦开了！', '#FB7185', 2400);
      return true;
    }

    p.rage = Math.min(100, p.rage + 12);
    p.hp = Math.min(p.maxHp, p.hp + 10);
    p.hype += 120;
    engine.audio?.playChoiceConfirm?.();
    engine.effects?.push({
      kind: 'shockwave',
      x: best.x, y: best.y - 4,
      zPx: getElevationPxAt(engine.scene?.activeBlueprint, best.x, best.y),
      radius: 44, color: '#34D399', life: 0.25, maxLife: 0.25,
    });
    engine.floatTexts?.push({
      x: best.x, y: best.y - 36,
      text: `撸宠互动【${best.spec.name}】+10HP +12怒气!`,
      color: '#34D399', scale: 1.16, life: 1.1, maxLife: 1.1,
    });
    engine.callbacks?.onSubtitle?.(`萌宠互动 · ${best.spec.name}`, best.spec.quip || '好感度上升！', '#34D399', 2600);
    engine._emitHud?.();
    return true;
  }

  update(dt, steppedT, engine, blueprint, waterRaytracer) {
    const p = engine?.player;
    const pSpd = p ? Math.hypot(p.vx || 0, p.vy || 0) : 0;

    for (const c of this.critters) {
      // === Layer C: Rooftop / Eave / Awning / AC-Unit Parkour Cats! ===
      if (c.mode === 'roof_cat') {
        if (c.leaping) {
          c.leapT += dt * 1.45;
          const u = Math.min(1, c.leapT);
          const a = c.waypoints[c.wpIdx];
          const b = c.waypoints[c.targetWpIdx];
          c.x = a.x + (b.x - a.x) * u;
          c.y = a.y + (b.y - a.y) * u;
          const arcLift = Math.sin(u * Math.PI) * 0.62;
          c.yM = a.yM + (b.yM - a.yM) * u + arcLift;
          c.vx = (b.x - a.x);
          c.vy = (b.y - a.y);
          c.heading = Math.atan2(c.vy, c.vx);
          if (u >= 1) {
            c.leaping = false;
            c.wpIdx = c.targetWpIdx;
            c.vx = 0;
            c.vy = 0;
            c.restTimer = 2.0 + Math.random() * 2.8;
          }
        } else {
          c.restTimer -= dt;
          if (c.restTimer <= 0 && c.waypoints.length > 1) {
            c.targetWpIdx = (c.wpIdx + 1) % c.waypoints.length;
            c.leapT = 0;
            c.leaping = true;
          }
        }
        c.mesh.position.set(to3DX(c.x), c.yM, to3DZ(c.y));
        animateCritter3D(c.mesh, c, steppedT);
        continue;
      }

      // === Layer D: Power-Line & Roof-Eave Perching / Flocking Birds! ===
      if (c.mode === 'perch_bird') {
        if (c.flying) {
          c.flightT += dt / Math.max(0.4, c.flightDur);
          const u = Math.min(1, c.flightT);
          const dest = this.elevatedPerches[c.targetPerchIdx] || { x: c.startX, y: c.startY, yM: c.startYM };
          c.x = c.startX + (dest.x - c.startX) * u;
          c.y = c.startY + (dest.y - c.startY) * u;
          c.yM = c.startYM + (dest.yM - c.startYM) * u + Math.sin(u * Math.PI) * 1.45;
          c.vx = dest.x - c.startX;
          c.vy = dest.y - c.startY;
          c.heading = Math.atan2(c.vy, c.vx);
          if (u >= 1) {
            c.flying = false;
            c.perchIdx = c.targetPerchIdx;
            c.onWire = dest.kind === 'wire';
            c.vx = 0;
            c.vy = 0;
            c.perchTimer = 3.2 + Math.random() * 4.5;
          }
        } else {
          c.perchTimer -= dt;
          const startled = p && Math.hypot(p.x - c.x, p.y - c.y) < 150 && (pSpd > 165 || p.dashTimer > 0 || p.attackCd > 0.08);
          if ((startled || c.perchTimer <= 0) && this.elevatedPerches.length > 1) {
            const hopSpan = 1 + Math.floor(Math.random() * Math.min(5, this.elevatedPerches.length - 1));
            c.targetPerchIdx = (c.perchIdx + hopSpan) % this.elevatedPerches.length;
            const dest = this.elevatedPerches[c.targetPerchIdx];
            c.startX = c.x;
            c.startY = c.y;
            c.startYM = c.yM;
            c.flightT = 0;
            c.flightDur = Math.max(0.65, Math.min(1.8, Math.hypot(dest.x - c.x, dest.y - c.y) / 260));
            c.flying = true;
          } else if (c.onWire && Math.sin(steppedT * 3.1 + c.phase) > 0.92) {
            // Tiny sideways wire hop!
            c.heading = (Math.floor(steppedT + c.phase) % 2 === 0) ? 0.3 : 2.8;
          }
        }
        c.mesh.position.set(to3DX(c.x), c.yM, to3DZ(c.y));
        animateCritter3D(c.mesh, c, steppedT);
        continue;
      }

      // === Layer A & B: Ground & Water Critters ===
      if (c.excitedTimer > 0) c.excitedTimer = Math.max(0, c.excitedTimer - dt);
      if (c.interactCd > 0) c.interactCd = Math.max(0, c.interactCd - dt);

      if (p) {
        const dp = Math.hypot(p.x - c.x, p.y - c.y);
        if (c.spec.flyer && !c.flying && dp < 115 && (pSpd > 135 || p.dashTimer > 0 || p.activeMount)) {
          c.flying = true;
          c.vzM = 3.1 + Math.random() * 0.9;
          const away = Math.atan2(c.y - p.y, c.x - p.x) + (Math.random() - 0.5) * 0.5;
          c.heading = away;
          c.vx = Math.cos(away) * 148;
          c.vy = Math.sin(away) * 148;
        } else if (c.spec.friendly && dp < 76 && c.excitedTimer <= 0 && pSpd < 45) {
          c.excitedTimer = 0.85;
          c.heading = Math.atan2(p.y - c.y, p.x - c.x);
        } else if (c.spec.spooky && dp < 92 && c.excitedTimer <= 0) {
          c.excitedTimer = 1.1;
          const away = Math.atan2(c.y - p.y, c.x - p.x);
          c.heading = away;
          c.moving = true;
          c.moveTimer = 1.1;
          c.vx = Math.cos(away) * 128;
          c.vy = Math.sin(away) * 128;
        }
      }

      if (c.flying) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.zM += c.vzM * dt;
        c.vzM -= 1.85 * dt;
        if (c.zM <= 0) {
          c.zM = 0;
          c.vzM = 0;
          c.flying = false;
          c.vx = 0;
          c.vy = 0;
          c.moving = false;
          c.moveTimer = 1.6;
        }
      } else if (c.inWater) {
        c.moveTimer -= dt;
        const baseSpd = c.spec.kind === 'koi_carp' ? 42 : 34;
        if (c.moveTimer <= 0) {
          c.moveTimer = 1.8 + Math.random() * 2.2;
          const toHome = Math.atan2(c.homeY - c.y, c.homeX - c.x);
          const distHome = Math.hypot(c.x - c.homeX, c.y - c.homeY);
          c.heading = distHome > (c.spec.r || 100) ? toHome : (c.heading + (Math.random() - 0.5) * 1.6);
        }
        c.vx = Math.cos(c.heading) * baseSpd;
        c.vy = Math.sin(c.heading) * baseSpd;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        const b = c.spec.bounds;
        if (b) {
          if (c.x < b.x0 || c.x > b.x1) {
            c.x = Math.max(b.x0, Math.min(b.x1, c.x));
            c.heading = Math.PI - c.heading;
          }
          if (c.y < b.y0 || c.y > b.y1) {
            c.y = Math.max(b.y0, Math.min(b.y1, c.y));
            c.heading = -c.heading;
          }
        }
        c.rippleTimer -= dt;
        if (c.rippleTimer <= 0 && waterRaytracer) {
          c.rippleTimer = c.spec.kind === 'mallard_duck' ? 0.85 : 1.45;
          if (!p || Math.abs(p.x - c.x) < 1100) {
            waterRaytracer.triggerRipple(c.x, c.y, c.spec.kind === 'mallard_duck' ? 0.34 : 0.24, {
              spawnSplash: false,
              dropletCount: 0,
            });
          }
        }
      } else {
        c.moveTimer -= dt;
        if (c.moveTimer <= 0) {
          c.moving = !c.moving;
          c.moveTimer = c.moving ? (1.3 + Math.random() * 1.8) : (1.8 + Math.random() * 2.6);
          if (c.moving) {
            const distHome = Math.hypot(c.x - c.homeX, c.y - c.homeY);
            if (distHome > (c.spec.r || 95)) {
              c.heading = Math.atan2(c.homeY - c.y, c.homeX - c.x) + (Math.random() - 0.5) * 0.5;
            } else {
              c.heading += (Math.random() - 0.5) * 2.2;
            }
          }
        }
        const walkSpd = !c.moving ? 0
          : c.spec.kind === 'spirit_deer' ? 58
            : (c.spec.kind === 'shiba_inu' || c.spec.kind === 'dog') ? 54
              : c.spec.kind === 'red_eyed_rabbit' ? 66 : 40;
        c.vx = Math.cos(c.heading) * walkSpd;
        c.vy = Math.sin(c.heading) * walkSpd;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
      }

      const elevY = c.inWater
        ? (c.spec.kind === 'koi_carp' ? 0.01 : 0.06)
        : (getElevationPxAt(blueprint, c.x, c.y) / PX_PER_UNIT) + (c.zM || 0);
      c.mesh.position.set(to3DX(c.x), elevY, to3DZ(c.y));
      animateCritter3D(c.mesh, c, steppedT);
    }
  }
}
