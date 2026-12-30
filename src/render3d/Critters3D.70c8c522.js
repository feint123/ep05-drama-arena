/**
 * Critters3D — V35 宝可梦式 16 物种 N 向（8方向）DNA 程序化 2D 像素生物群落 + 生态图鉴 + 割草惊现 + 随行伙伴系统
 *
 * 核心升级：
 * 1. 16 大生态物种（50+ DNA 花色/属性变体）：
 *    猫咪、狗狗、飞鸟、绿头鸭、锦鲤、九色灵鹿、404红眼白兔、松果花栗鼠、幻彩灵蝶、荷叶青蛙/招财金蟾、
 *    刺球小刺猬、干脆面浣熊/招财狸猫、赤焰/冰晶灵狐幼崽、瑶池灵露果冻团、404提灯幽灵猫、佛系顶橘卡皮巴拉！
 * 2. 纯像素情绪气泡（`!` 惊觉 / `?` 歪头好奇 / `heart` 亲昵结伴 / `zzz` 佛系打盹 / `star` 助战扑击）！
 * 3. 宝可梦式草丛互动与随行伙伴循环：
 *    - 挥剑割草（`spawnWildGrassPopOut`）有概率从草丛中惊出野生稀有小动物；
 *    - 按 `[E]` 与温顺小动物互动即可点亮【生态图鉴 X/16】并收为随行萌宠（最多 2 只同屏伴行：提供 +5%~+10% 轻盈移速、自动吸附掉落物、并每 2.6 秒扑击附近敌人助战！）。
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import {
  generateCritterDna,
  getOrBakeCritterAtlas,
  getOrBakePixelEmoteMaterial,
  headingTo8DirIndex,
  TOTAL_ECOLOGY_SPECIES,
} from '../render/ProceduralPixelCritterRig.2c703637.js';
import { getElevationPxAt } from './MountainPeaks3D.8798b606.js';
import { sampleWaterStateAt } from '../game/WaterAndBorderSystem.7a636e0c.js';

const PX_PER_UNIT = 32;
const to3DX = (px) => px / PX_PER_UNIT;
const to3DZ = (py) => py / PX_PER_UNIT;
const ECO_DEX_STORAGE_KEY = 'ep05_eco_dex_v35';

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

function loadSavedEcoDex() {
  const set = new Set();
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(ECO_DEX_STORAGE_KEY) : null;
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) arr.forEach((s) => set.add(String(s)));
    }
  } catch {
    // ignore storage restriction
  }
  return set;
}

function saveEcoDex(set) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ECO_DEX_STORAGE_KEY, JSON.stringify([...set]));
    }
  } catch {
    // ignore storage restriction
  }
}

export function buildCritter3D(kind = 'calico_cat', seed = 1) {
  const dna = generateCritterDna(seed, kind);
  const atlas = getOrBakeCritterAtlas(dna);
  const initFrame = atlas.dirs[2].idle0;

  const root = new THREE.Group();
  const sz = dna.billboardMeters || 0.95;

  const shadow = new THREE.Mesh(_sharedShadowGeo, _sharedShadowMat);
  shadow.position.y = 0.02;
  shadow.scale.setScalar(sz * 0.85);
  shadow.userData.skipNormalPass = true;

  const sprite = new THREE.Mesh(_sharedPlaneGeo, initFrame.mat);
  sprite.customDepthMaterial = initFrame.depthMat;
  sprite.scale.set(sz, sz, 1);
  sprite.rotation.x = dna.species === 'koi' ? -1.18 : -0.64;
  sprite.position.y = dna.species === 'koi' ? 0.06 : (dna.species === 'butterfly' ? sz * 0.72 : sz * 0.43);
  sprite.castShadow = dna.species !== 'koi';

  const emoteEntry = getOrBakePixelEmoteMaterial('heart');
  const emoteMesh = new THREE.Mesh(_sharedPlaneGeo, emoteEntry.mat);
  emoteMesh.scale.set(0.54, 0.54, 1);
  emoteMesh.rotation.x = -0.62;
  emoteMesh.position.set(0, sz * 0.95 + 0.25, 0.06);
  emoteMesh.visible = false;
  emoteMesh.userData.skipNormalPass = true;

  root.add(shadow, sprite, emoteMesh);
  root.userData = {
    is2DCritterBillboard: true,
    critterKind: kind,
    dna,
    atlas,
    sprite,
    shadow,
    emoteMesh,
    sz,
  };
  return root;
}

export function buildRedEyedRabbit3D(seed = 404) {
  return buildCritter3D('red_eyed_rabbit', seed);
}

export function animateCritter3D(group, state = {}, steppedT = 0) {
  if (!group?.userData?.is2DCritterBillboard) return;
  const { atlas, sprite, shadow, emoteMesh, dna, sz } = group.userData;
  const t = steppedT + (state.phase || 0);
  const spd = Math.hypot(state.vx || 0, state.vy || 0);
  const excited = (state.excitedTimer || 0) > 0;
  const flying = Boolean(state.flying || state.leaping || dna.species === 'butterfly');

  group.rotation.y = 0;
  const heading = state.heading ?? 0.6;
  const dirIdx = headingTo8DirIndex(heading);
  const dirFrames = atlas.dirs[dirIdx] || atlas.dirs[2];

  const swimming = Boolean(state.isSwimming || (state.inWaterDynamic && dna.species !== 'koi' && dna.species !== 'butterfly' && dna.species !== 'bird'));
  let poseKey = 'idle0';
  if ((dna.species === 'bird' || dna.species === 'butterfly') && flying) {
    poseKey = (Math.floor(t * 12) % 2 === 0) ? 'special' : 'walk1';
  } else if (swimming) {
    const step = Math.floor(t * (spd > 6 ? 11 : 6.5)) % 4;
    poseKey = step === 0 ? 'walk0' : step === 1 ? 'walk1' : step === 2 ? 'walk2' : 'walk3';
  } else if (spd > 6 || state.leaping) {
    const step = Math.floor(t * (dna.species === 'koi' ? 7 : 10)) % 4;
    poseKey = step === 0 ? 'walk0' : step === 1 ? 'walk1' : step === 2 ? 'walk2' : 'walk3';
  } else if (excited) {
    poseKey = (Math.floor(t * 8) % 2 === 0) ? 'special' : 'idle1';
  } else {
    const cyc = t % 7.2;
    if (cyc > 4.0 && cyc < 6.6 && dna.species !== 'koi') {
      poseKey = 'special';
    } else {
      poseKey = (Math.floor(t * 2.4) % 2 === 0) ? 'idle0' : 'idle1';
    }
  }

  const frame = dirFrames[poseKey] || dirFrames.idle0;
  if (sprite.material !== frame.mat) {
    sprite.material = frame.mat;
    sprite.customDepthMaterial = frame.depthMat;
  }
  sprite.rotation.z = swimming ? Math.sin(t * 6.5) * 0.06 : 0;

  // Quantize flutter, swim buoyancy & hop lift to integer 1/16m texels (0.0625m)!
  const flutterLift = dna.species === 'butterfly'
    ? (0.25 + Math.round(Math.sin(t * 5.0) * 2) * 0.0625)
    : 0;
  const hopLift = (excited && !state.inWater && !swimming)
    ? Math.round(Math.abs(Math.sin(t * 10)) * 1.6) * 0.0625
    : 0;
  const swimSink = swimming
    ? (-sz * 0.16 + Math.round(Math.sin(t * 5.2)) * 0.03125)
    : 0;
  sprite.position.y = (dna.species === 'koi' ? 0.05 : sz * 0.43) + flutterLift + hopLift + swimSink;

  if (emoteMesh) {
    if ((state.emoteTimer || 0) > 0 && state.emoteKind) {
      const em = getOrBakePixelEmoteMaterial(state.emoteKind);
      if (emoteMesh.material !== em.mat) emoteMesh.material = em.mat;
      emoteMesh.visible = true;
      emoteMesh.position.y = sprite.position.y + sz * 0.56 + Math.sin(t * 8) * 0.05;
    } else {
      emoteMesh.visible = false;
    }
  }

  if (shadow) {
    shadow.visible = !state.inWater && !swimming && dna.species !== 'koi' && !state.onWire;
  }
}

function buildBaseGroundAndWaterRoster(sceneId) {
  if (sceneId === 'ep02_cultivation_sys') {
    return [
      { kind: 'spirit_deer', seed: 11, x: 540, y: 1220, r: 135, friendly: true, quip: '九色灵鹿低首轻鸣，降下瑶池瑞气!' },
      { kind: 'spirit_deer', seed: 22, x: 1260, y: 1080, r: 115, friendly: true, quip: '瑞白仙鹿蹭了蹭你的掌心，灵力充盈!' },
      { kind: 'flame_fox_cub', seed: 71, x: 1180, y: 920, r: 110, friendly: true, quip: '赤焰灵狐幼崽摇晃双尾，喷出一朵欢快灵火!' },
      { kind: 'flame_fox_cub', seed: 72, x: 1680, y: 1040, r: 110, friendly: true, quip: '冰晶雪狐幼崽轻跃绕行，寒玉清心!' },
      { kind: 'jade_spirit_slime', seed: 80, x: 1040, y: 960, r: 95, friendly: true, quip: '瑶池灵露果冻团Q弹蹦跳，愿随你一同历练!' },
      { kind: 'jade_spirit_slime', seed: 81, x: 1460, y: 1160, r: 95, friendly: true, quip: '金丹琼浆团蹭上衣摆，丹香四溢!' },
      { kind: 'capybara', seed: 91, x: 820, y: 940, r: 85, friendly: true, quip: '温泉顶橘卡皮巴拉眯眼入定，道心稳如泰山!' },
      { kind: 'frog', seed: 95, x: 1160, y: 810, r: 80, friendly: true, quip: '瑶池招财金蟾鼓腮鸣叫，吐出吉兆瑞光!' },
      { kind: 'butterfly', seed: 111, x: 1290, y: 960, r: 120, friendly: true, quip: '金凤灵蝶翩跹停在你的肩头!' },
      { kind: 'butterfly', seed: 112, x: 690, y: 1160, r: 120, friendly: true, quip: '幻彩蓝闪蝶绕着灵草飞舞!' },
      { kind: 'squirrel', seed: 120, x: 620, y: 1380, r: 100, friendly: true, quip: '雪松银栗鼠捧着灵果向你鞠躬!' },
      { kind: 'hedgehog', seed: 131, x: 1520, y: 880, r: 90, friendly: true, quip: '仙草翠灵猬团成碧玉小球滚了一圈!' },
      { kind: 'calico_cat', seed: 51, x: 360, y: 1240, r: 90, friendly: true, quip: '丹房灵猫打了个滚，蹭出一缕丹香!' },
      { kind: 'koi_carp', seed: 101, x: 880, y: 860, r: 110, inWater: true, bounds: { x0: 744, x1: 1144, y0: 764, y1: 972 } },
      { kind: 'koi_carp', seed: 102, x: 1020, y: 900, r: 100, inWater: true, bounds: { x0: 744, x1: 1144, y0: 764, y1: 972 } },
      { kind: 'koi_carp', seed: 103, x: 4660, y: 1040, r: 110, inWater: true, bounds: { x0: 4520, x1: 4920, y0: 912, y1: 1164 } },
      { kind: 'mallard_duck', seed: 201, x: 1552, y: 2140, r: 95, inWater: true, bounds: { x0: 1500, x1: 1604, y0: 1920, y1: 2360 } },
      { kind: 'mallard_duck', seed: 202, x: 2576, y: 1180, r: 95, inWater: true, bounds: { x0: 2522, x1: 2628, y0: 940, y1: 1460 } },
      { kind: 'sparrow', seed: 303, x: 780, y: 2540, r: 85, flyer: true },
    ];
  }

  if (sceneId === 'ep03_rule_horror') {
    return [
      { kind: 'red_eyed_rabbit', seed: 401, x: 520, y: 2420, r: 115, spooky: true, quip: '红眼白兔死死盯着你，蹦跳躲开!' },
      { kind: 'red_eyed_rabbit', seed: 402, x: 660, y: 2820, r: 110, spooky: true, quip: '守则警告：切勿长时间直视红眼白兔!' },
      { kind: 'shadow_lamp_cat', seed: 410, x: 1210, y: 940, r: 105, friendly: true, quip: '404提灯幽灵猫摇晃尾尖青灯，为你照亮安全走廊!' },
      { kind: 'shadow_lamp_cat', seed: 411, x: 2680, y: 460, r: 105, friendly: true, quip: '青灯引路幽猫喵呜轻唤，驱散四周诡雾!' },
      { kind: 'frog', seed: 416, x: 1380, y: 1040, r: 90, friendly: true, quip: '404霓虹箭毒蛙鼓起荧光气囊，替你预警怪谈!' },
      { kind: 'raccoon_tanuki', seed: 420, x: 1040, y: 860, r: 95, friendly: true, quip: '自动贩卖机旁的干脆面小浣熊搓了搓小手请求入队!' },
      { kind: 'hedgehog', seed: 424, x: 1540, y: 920, r: 85, friendly: true, quip: '夜巡小刺猬竖起小刺为你护航!' },
      { kind: 'butterfly', seed: 428, x: 1140, y: 1120, r: 110, friendly: true, quip: '绯樱夜蝶洒落微光麟粉!' },
      { kind: 'calico_cat', seed: 412, x: 2740, y: 420, r: 85, friendly: true, quip: '24H便利店玄猫喵呜一声，替你驱散寒意!' },
      { kind: 'shiba_inu', seed: 419, x: 2980, y: 2220, r: 105, friendly: true, quip: '守夜猎犬朝着末班月台低吠提醒!' },
      { kind: 'midnight_raven', seed: 501, x: 680, y: 580, r: 85, flyer: true },
      { kind: 'midnight_raven', seed: 503, x: 2040, y: 1480, r: 95, flyer: true },
      { kind: 'midnight_raven', seed: 505, x: 3440, y: 580, r: 90, flyer: true },
    ];
  }

  // Urban Yunhai Golden Bay: lush emerald twilight grass/park lawns & Golden Embankment/Zhuque ecological critters!
  return [
    { kind: 'calico_cat', seed: 1, x: 860, y: 1410, r: 90, friendly: true, quip: '星光街三花猫店长翻肚呼噜，心情大好!' },
    { kind: 'orange_cat', seed: 2, x: 1380, y: 1420, r: 85, friendly: true, quip: '生煎铺橘白虎斑蹲守出锅香，喵喵讨食!' },
    { kind: 'capybara', seed: 90, x: 480, y: 1480, r: 90, friendly: true, quip: '中央广场顶橘卡皮巴拉稳坐草坪!' },
    { kind: 'raccoon_tanuki', seed: 92, x: 1120, y: 1430, r: 95, friendly: true, quip: '贩卖机旁的干脆面小浣熊搓手卖萌!' },
    { kind: 'raccoon_tanuki', seed: 93, x: 2440, y: 1740, r: 90, friendly: true, quip: '黄金堤小狸猫看海湾夜景为你加油!' },
    { kind: 'squirrel', seed: 94, x: 3560, y: 1220, r: 100, friendly: true, quip: '天穹绿地花栗鼠抱着大松果咔嚓啃了一口!' },
    { kind: 'hedgehog', seed: 96, x: 3820, y: 1760, r: 85, friendly: true, quip: '星盘广场小刺猬团成小球骨碌碌转圈!' },
    { kind: 'butterfly', seed: 98, x: 460, y: 1520, r: 110, friendly: true, quip: '幻彩蓝闪蝶在中央广场草坪轻盈起舞!' },
    { kind: 'butterfly', seed: 99, x: 1580, y: 2660, r: 115, friendly: true, quip: '金凤灵蝶迎着朱雀荷风盘旋!' },
    { kind: 'frog', seed: 100, x: 1360, y: 2940, r: 80, friendly: true, quip: '朱雀荷叶青蛙呱呱鼓腮，一跃激起水花!' },
    { kind: 'shiba_inu', seed: 8, x: 1680, y: 1460, r: 110, friendly: true, quip: '元气赤柴疯狂摇卷尾：汪汪助威!' },
    { kind: 'shiba_inu', seed: 10, x: 660, y: 2480, r: 100, friendly: true, quip: '绯云巷短腿柯基迈着小碎步摇臀卖萌!' },
    { kind: 'dog', seed: 13, x: 2480, y: 2120, r: 115, friendly: true, quip: '黄金堤哈士奇原地转圈嗷呜打招呼!' },
    { kind: 'calico_cat', seed: 7, x: 480, y: 2480, r: 90, friendly: true, quip: '绯云古巷奶牛猫伸了个超长懒腰!' },
    { kind: 'mallard_duck', seed: 21, x: 1440, y: 2740, r: 95, inWater: true, bounds: { x0: 1350, x1: 1820, y0: 2660, y1: 2960 } },
    { kind: 'mallard_duck', seed: 22, x: 1740, y: 2920, r: 95, inWater: true, bounds: { x0: 1350, x1: 1820, y0: 2660, y1: 2960 } },
    { kind: 'koi_carp', seed: 30, x: 1480, y: 2900, r: 90, inWater: true, bounds: { x0: 1350, x1: 1820, y0: 2660, y1: 2960 } },
    { kind: 'koi_carp', seed: 31, x: 1760, y: 2720, r: 90, inWater: true, bounds: { x0: 1350, x1: 1820, y0: 2660, y1: 2960 } },
    { kind: 'park_pigeon', seed: 41, x: 2540, y: 1560, r: 90, flyer: true },
    { kind: 'sparrow', seed: 45, x: 3740, y: 1560, r: 90, flyer: true },
  ];
}

const WILD_GRASS_POOLS = {
  ep01_dragon_king: ['squirrel', 'hedgehog', 'butterfly', 'frog', 'raccoon_tanuki', 'capybara'],
  ep02_cultivation_sys: ['jade_spirit_slime', 'flame_fox_cub', 'butterfly', 'frog', 'hedgehog', 'squirrel'],
  ep03_rule_horror: ['shadow_lamp_cat', 'frog', 'hedgehog', 'raccoon_tanuki', 'butterfly'],
};

export class CritterEcologyManager3D {
  constructor() {
    this.critters = [];
    this.companions = [];
    this.elevatedPerches = [];
    this.worldGroup = null;
    this.sceneId = 'ep01_dragon_king';
    this.wildSpawnCount = 0;
    this.ecoDex = loadSavedEcoDex();
  }

  clear() {
    this.critters = [];
    this.companions = [];
    this.elevatedPerches = [];
    this.wildSpawnCount = 0;
  }

  getEcoDexStatus() {
    return {
      discovered: this.ecoDex.size,
      total: TOTAL_ECOLOGY_SPECIES,
      companions: this.companions.map((c) => c.spec.name),
    };
  }

  _recordSpeciesDiscovery(species) {
    if (!species) return false;
    const isNew = !this.ecoDex.has(species);
    if (isNew) {
      this.ecoDex.add(species);
      saveEcoDex(this.ecoDex);
    }
    return isNew;
  }

  build(worldGroup, sceneId, blueprint, {
    catElevatedPaths = [],
    eaveBirdPerches = [],
    powerLinePerches = [],
  } = {}) {
    this.clear();
    this.worldGroup = worldGroup;
    this.sceneId = sceneId;

    // 1. Ground & Water Critters across 16 Pokémon-style species
    const specs = blueprint?.critters3D || buildBaseGroundAndWaterRoster(sceneId);
    specs.forEach((sp, idx) => {
      const seed = sp.seed ?? (idx * 17 + 5);
      const mesh = buildCritter3D(sp.kind, seed);
      const dna = mesh.userData?.dna;
      const dnaName = dna?.breedName || sp.name || '小动物';
      const baseElevPx = sp.inWater ? 0 : getElevationPxAt(blueprint, sp.x, sp.y);
      const y3D = sp.inWater ? 0.02 : (baseElevPx / PX_PER_UNIT);
      mesh.position.set(to3DX(sp.x), y3D, to3DZ(sp.y));
      worldGroup.add(mesh);

      this.critters.push({
        id: `critter_${idx}_${sp.kind}`,
        mode: 'ground_or_water',
        species: dna?.species || 'cat',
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
        emoteKind: dna?.species === 'capybara' ? 'zzz' : null,
        emoteTimer: dna?.species === 'capybara' ? 3.5 : 0,
        assistCd: 0,
        rippleTimer: (idx % 4) * 0.25,
        phase: idx * 0.87,
      });
    });

    // 2. Rooftop / Eave / Awning / AC-Unit Parkour Cats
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
        species: 'cat',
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

    // 3. Catenary Power-Line & Roof-Eave Perching Birds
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
          species: 'bird',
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

  /**
   * Pokémon Tall-Grass Encounter: mowing or rustling grass pops out a startled wild critter!
   */
  spawnWildGrassPopOut(worldX, worldY, engine = null) {
    if (!this.worldGroup || this.wildSpawnCount >= 10) return null;
    const pool = WILD_GRASS_POOLS[this.sceneId] || WILD_GRASS_POOLS.ep01_dragon_king;
    const kind = pool[(this.wildSpawnCount + Math.floor(Math.random() * pool.length)) % pool.length];
    const seed = 1300 + this.wildSpawnCount * 37 + Math.floor(Math.random() * 17);
    this.wildSpawnCount += 1;

    const mesh = buildCritter3D(kind, seed);
    const dna = mesh.userData?.dna;
    const dnaName = dna?.breedName || '野生灵宠';
    const bp = engine?.scene?.activeBlueprint;
    const y3D = getElevationPxAt(bp, worldX, worldY) / PX_PER_UNIT;
    mesh.position.set(to3DX(worldX), y3D + 0.35, to3DZ(worldY));
    this.worldGroup.add(mesh);

    const hopAng = Math.random() * Math.PI * 2;
    const entry = {
      id: `wild_grass_${this.wildSpawnCount}_${kind}`,
      mode: 'ground_or_water',
      species: dna?.species || kind,
      spec: {
        kind,
        name: dnaName,
        r: 95,
        friendly: true,
        quip: `草丛跃出的野生${dnaName}好奇地打量着你，按 [E] 可收为随行萌宠!`,
      },
      mesh,
      x: worldX,
      y: worldY,
      zM: 0.42,
      vzM: 2.1,
      homeX: worldX,
      homeY: worldY,
      vx: Math.cos(hopAng) * 95,
      vy: Math.sin(hopAng) * 95,
      heading: hopAng,
      moveTimer: 1.4,
      moving: true,
      flying: true,
      inWater: false,
      excitedTimer: 1.8,
      interactCd: 0,
      emoteKind: '!',
      emoteTimer: 2.2,
      assistCd: 0,
      rippleTimer: 0.5,
      phase: this.wildSpawnCount * 0.9,
    };
    this.critters.push(entry);

    const isNew = this._recordSpeciesDiscovery(entry.species);
    engine?.floatTexts?.push({
      x: worldX,
      y: worldY - 38,
      text: `草丛惊现【${dnaName}】${isNew ? ` · 图鉴 ${this.ecoDex.size}/${TOTAL_ECOLOGY_SPECIES}!` : '!'}`,
      color: '#FDE047',
      scale: 1.08,
      life: 1.15,
      maxLife: 1.15,
    });
    engine?._emitHud?.();
    return entry;
  }

  tryInteractNearby(engine, maxDistPx = 118) {
    const p = engine?.player;
    if (!p) return false;
    let best = null;
    let bestD = maxDistPx;
    for (const c of this.critters) {
      if ((c.mode !== 'ground_or_water' && c.mode !== 'companion') || c.inWater || c.interactCd > 0) continue;
      if (c.mode === 'companion') continue; // prioritize wild / unbefriended critters first
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (!best) return false;

    best.interactCd = 4.5;
    best.excitedTimer = 2.4;
    best.moving = false;
    best.vx = 0;
    best.vy = 0;
    best.heading = Math.atan2(p.y - best.y, p.x - best.x);
    const isNewDex = this._recordSpeciesDiscovery(best.species);

    if (best.spec.spooky) {
      best.emoteKind = '!';
      best.emoteTimer = 1.8;
      const away = Math.atan2(best.y - p.y, best.x - p.x);
      best.heading = away;
      best.moving = true;
      best.moveTimer = 1.4;
      best.vx = Math.cos(away) * 145;
      best.vy = Math.sin(away) * 145;
      engine.floatTexts?.push({
        x: best.x, y: best.y - 34,
        text: `${best.spec.name} · 警觉逃离${isNewDex ? ` (图鉴 ${this.ecoDex.size}/${TOTAL_ECOLOGY_SPECIES})` : ''}!`,
        color: '#FB7185', scale: 1.08, life: 1.0, maxLife: 1.0,
      });
      engine.callbacks?.onSubtitle?.(`生态图鉴 ${this.ecoDex.size}/${TOTAL_ECOLOGY_SPECIES} · ${best.spec.name}`, best.spec.quip || '红眼白兔警觉地蹦开了！', '#FB7185', 2200);
      engine._emitHud?.();
      return true;
    }

    // Befriend & recruit into active Companion Squad (up to 2 following pets!)
    best.mode = 'companion';
    best.emoteKind = 'heart';
    best.emoteTimer = 3.0;
    if (!this.companions.includes(best)) {
      if (this.companions.length >= 2) {
        const retired = this.companions.shift();
        if (retired) {
          retired.mode = 'ground_or_water';
          retired.homeX = p.x + (Math.random() - 0.5) * 60;
          retired.homeY = p.y + (Math.random() - 0.5) * 60;
          retired.emoteKind = 'zzz';
          retired.emoteTimer = 2.0;
        }
      }
      this.companions.push(best);
    }
    p.companionCount = this.companions.length;

    p.rage = Math.min(100, p.rage + 14);
    p.hp = Math.min(p.maxHp, p.hp + 12);
    p.hype += 150;
    engine.audio?.playChoiceConfirm?.();
    engine.effects?.push({
      kind: 'shockwave',
      x: best.x, y: best.y - 4,
      zPx: getElevationPxAt(engine.scene?.activeBlueprint, best.x, best.y),
      radius: 48, color: '#34D399', life: 0.25, maxLife: 0.25,
    });
    const dexBadge = isNewDex ? ` · 新图鉴 ${this.ecoDex.size}/${TOTAL_ECOLOGY_SPECIES}!` : ` · 随行伙伴 (${this.companions.length}/2)`;
    engine.floatTexts?.push({
      x: best.x, y: best.y - 38,
      text: `收服伙伴【${best.spec.name}】${dexBadge}`,
      color: '#34D399', scale: 1.16, life: 1.2, maxLife: 1.2,
    });
    engine.callbacks?.onSubtitle?.(
      `生态图鉴 ${this.ecoDex.size}/${TOTAL_ECOLOGY_SPECIES} · ${best.spec.name}入队`,
      best.spec.quip || '结为随行萌宠伙伴，移速提升并协助拾取与扑击助战！',
      '#34D399',
      2400
    );
    engine._emitHud?.();
    return true;
  }

  update(dt, steppedT, engine, blueprint, waterRaytracer) {
    const p = engine?.player;
    const pSpd = p ? Math.hypot(p.vx || 0, p.vy || 0) : 0;
    if (p) {
      p.companionCount = this.companions.length;
    }

    for (const c of this.critters) {
      if (c.emoteTimer > 0) {
        c.emoteTimer = Math.max(0, c.emoteTimer - dt);
      }

      // === Layer 0: Active Pokémon-Style Following Companion Pets! ===
      if (c.mode === 'companion' && p) {
        const slotIdx = Math.max(0, this.companions.indexOf(c));
        const trailAngle = (p.aimAngle ?? 0) + Math.PI + (slotIdx === 0 ? -0.58 : 0.58);
        const targetX = p.x + Math.cos(trailAngle) * 40;
        const targetY = p.y + Math.sin(trailAngle) * 32;
        const dx = targetX - c.x;
        const dy = targetY - c.y;
        const d = Math.hypot(dx, dy);

        if (d > 420) {
          c.x = targetX;
          c.y = targetY;
          c.vx = 0;
          c.vy = 0;
        } else if (d > 10) {
          const followSpd = Math.min(440, Math.max(110, d * 5.2));
          c.vx = (dx / d) * followSpd;
          c.vy = (dy / d) * followSpd;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.heading = Math.atan2(c.vy, c.vx);
        } else {
          c.vx = 0;
          c.vy = 0;
          if (pSpd > 20) c.heading = Math.atan2(p.vy, p.vx);
        }

        // Companion perk 1: Gently magnetize nearby weapon drops toward player!
        for (const wd of (engine?.weaponDrops || [])) {
          const wdx = p.x - wd.x;
          const wdy = p.y - wd.y;
          const wdDist = Math.hypot(wdx, wdy);
          if (wdDist > 24 && wdDist < 185) {
            wd.x += (wdx / wdDist) * 115 * dt;
            wd.y += (wdy / wdDist) * 115 * dt;
          }
        }

        // Companion perk 2: Periodic joyful leap-bonk assist attack on nearby enemy!
        c.assistCd = Math.max(0, (c.assistCd || 0) - dt);
        if (c.assistCd <= 0 && Array.isArray(engine?.enemies)) {
          let targetEnemy = null;
          let bestED = 155;
          for (const e of engine.enemies) {
            if (!e || e.hp <= 0) continue;
            const ed = Math.hypot(e.x - c.x, e.y - c.y);
            if (ed < bestED) {
              bestED = ed;
              targetEnemy = e;
            }
          }
          if (targetEnemy) {
            c.assistCd = 2.6;
            c.excitedTimer = 0.65;
            c.emoteKind = 'star';
            c.emoteTimer = 1.1;
            c.heading = Math.atan2(targetEnemy.y - c.y, targetEnemy.x - c.x);
            const assistDmg = Math.round(18 * (p.atkMult || 1));
            engine._damageEnemy?.(targetEnemy, assistDmg, {
              isCrit: false,
              knockForce: 95,
              fromX: c.x,
              fromY: c.y,
              word: `${c.spec.name}助战!`,
              poiseDmg: 10,
            });
            engine.effects?.push({
              kind: 'shockwave',
              x: targetEnemy.x,
              y: targetEnemy.y - 6,
              zPx: p.elevationPx || 0,
              radius: 34,
              color: '#34D399',
              life: 0.18,
              maxLife: 0.18,
            });
          }
        }

        const ws = (c.species !== 'butterfly' && c.species !== 'bird')
          ? sampleWaterStateAt(blueprint, this.sceneId, c.x, c.y, Boolean(c.isSwimming))
          : { inWater: false, mode: 'dry', surfaceYM: 0 };
        c.inWaterDynamic = ws.inWater;
        c.isSwimming = ws.mode === 'swim';
        if (ws.inWater && waterRaytracer) {
          c.rippleTimer = (c.rippleTimer || 0) - dt;
          if (c.rippleTimer <= 0) {
            c.rippleTimer = Math.hypot(c.vx || 0, c.vy || 0) > 16 ? 0.28 : 0.75;
            waterRaytracer.triggerRipple(c.x, c.y, 0.34, { spawnSplash: false, dropletCount: 0 });
          }
        }
        const elevY = ws.inWater
          ? ws.surfaceYM
          : (getElevationPxAt(blueprint, c.x, c.y) / PX_PER_UNIT);
        c.mesh.position.set(to3DX(c.x), elevY, to3DZ(c.y));
        animateCritter3D(c.mesh, c, steppedT);
        continue;
      }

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
        // Auto-log species discovery into Ecological Dex when spotted at close range!
        if (dp < 135 && !this.ecoDex.has(c.species)) {
          this._recordSpeciesDiscovery(c.species);
          engine?._emitHud?.();
        }
        if (c.spec.flyer && !c.flying && dp < 115 && (pSpd > 135 || p.dashTimer > 0 || p.activeMount)) {
          c.flying = true;
          c.vzM = 3.1 + Math.random() * 0.9;
          const away = Math.atan2(c.y - p.y, c.x - p.x) + (Math.random() - 0.5) * 0.5;
          c.heading = away;
          c.vx = Math.cos(away) * 148;
          c.vy = Math.sin(away) * 148;
          c.emoteKind = '!';
          c.emoteTimer = 1.0;
        } else if (c.spec.friendly && dp < 84 && c.excitedTimer <= 0 && pSpd < 65) {
          c.excitedTimer = 0.95;
          c.heading = Math.atan2(p.y - c.y, p.x - c.x);
          if (c.emoteTimer <= 0) {
            c.emoteKind = c.species === 'capybara' ? 'zzz' : '?';
            c.emoteTimer = 1.4;
          }
        } else if (c.spec.spooky && dp < 92 && c.excitedTimer <= 0) {
          c.excitedTimer = 1.1;
          c.emoteKind = '!';
          c.emoteTimer = 1.2;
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
        c.vzM -= 3.2 * dt;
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
          } else if (c.species === 'capybara' && c.emoteTimer <= 0) {
            c.emoteKind = 'zzz';
            c.emoteTimer = 2.4;
          }
        }
        const walkSpd = !c.moving ? 0
          : c.species === 'deer' ? 58
            : c.species === 'capybara' ? 24
              : c.species === 'butterfly' ? 48
                : (c.species === 'dog' || c.species === 'flame_fox_cub' || c.species === 'squirrel') ? 54
                  : c.species === 'rabbit' ? 66 : 42;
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
