/**
 * ProceduralWorldPCG — V41 基于学术论文与开源算法的【CGA 无重叠建筑语法 + 三大剧本差异化地块拓扑 + 47-Tile Blob 地形自动拼接】引擎
 *
 * V41 三大世界差异化规则：
 * 1. 剧本一《外卖战神》微缩魔都【小上海】：沿浦西南京东路步行街、石库门里弄与浦东陆家嘴世纪大道细分海派商铺地块，严格避让黄浦江、苏州河、外滩钟楼、东方明珠与摩天三件套；
 * 2. 剧本二《逆袭仙尊》【九霄云海六大仙峰】：所有宫殿丹阁 100% 坐落于六大浮空仙峰高台之上（自动挂载 `elevationPx`），绝不在云海深渊生成任何平地街铺、路缘石或电线杆；
 * 3. 剧本三《规则怪谈》【404凶宅公寓楼 ⇄ 四大独立副本】：严格保持封闭公寓与超市/动物园/学校/教堂四大孤立副本边界，零街道填充、零路缘石、零室外电线杆！
 */

import * as THREE from '../../vendor/three.module.76dea815.js';
import { pixelMat } from './PixelArtMaterial3D.d8230da1.js';
import {
  createCarvedStoneTexture,
  createMetalPixelTexture,
} from './HD2DTextures.8b95352e.js';
import { sampleShanghaiRiverAt } from '../data/shanghaiGeography.1c588b3f.js';

const PX_PER_UNIT = 32;
const to3D = (px) => px / PX_PER_UNIT;

export function createSeededRng(seed = 1) {
  let a = (seed >>> 0) + 0x9E3779B9;
  return function rng() {
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    a = (a + 0x6D2B79F5) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str = '') {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const INFILL_SHOPS = {
  ep01_dragon_king: [
    { sign: '老正兴本帮菜馆', blade: '本帮', wall: '#EADBC8', sideWall: '#B8A287', awning: '#DC2626', signBg: '#7F1D1D', signFg: '#FEF08A', interiorType: 'bbq_restaurant', npcGreeting: '本帮大厨：浓油赤酱红烧肉刚收汁，闪送保温箱请上二楼雅座！' },
    { sign: '外白渡胶片相馆', blade: '写真', wall: '#D6E4E5', sideWall: '#9CB4B8', awning: '#0284C7', signBg: '#0C4A6E', signFg: '#BAE6FD', interiorType: 'arcade_vinyl_studio', npcGreeting: '老法师摄影师：推开二楼飘窗就能拍到外白渡桥与东方明珠同框！' },
    { sign: '新天地海派花坊', blade: '白兰', wall: '#F4EAE0', sideWall: '#C4B29F', awning: '#16A34A', signBg: '#14532D', signFg: '#BBF7D0', interiorType: 'cafe_florist', npcGreeting: '花艺师：清晨刚摘的白兰花与手冲桂花拿铁正香！' },
    { sign: '光明邨鲜肉月饼', blade: '点心', wall: '#DEC3A5', sideWall: '#A38362', awning: '#B45309', signBg: '#451A03', signFg: '#FDE047', interiorType: 'bbq_restaurant', npcGreeting: '点心师傅：酥皮鲜肉月饼刚出炉，门口排长队也要给闪送骑士留一盒！' },
    { sign: '良友24H便利铺', blade: '24H', wall: '#F8FAFC', sideWall: '#CBD5E1', awning: '#16A34A', signBg: '#065F46', signFg: '#FEF08A', shopType: 'convenience', interiorType: 'convenience', npcGreeting: '店员：盐水棒冰、关东煮和冰镇咖啡随时补给！' },
    { sign: '外滩源手冲珈琲', blade: '珈琲', wall: '#E5D3B3', sideWall: '#AD9773', awning: '#0F766E', signBg: '#042F2E', signFg: '#99F6E4', interiorType: 'cafe_florist', npcGreeting: '咖啡师：二楼阳光露台直面黄浦江万国建筑群！' },
    { sign: '老凤祥银楼典当', blade: '银楼', wall: '#E2E8F0', sideWall: '#94A3B8', awning: '#B91C1C', signBg: '#450A0A', signFg: '#FACC15', interiorType: 'bank_auction', npcGreeting: '大掌柜：百年足金龙凤镯皆藏于二楼精钢金库！' },
    { sign: '南京路黑胶电玩', blade: '黑胶', wall: '#D8B4E2', sideWall: '#9B75A6', awning: '#0891B2', signBg: '#083344', signFg: '#22D3EE', interiorType: 'arcade_vinyl_studio', npcGreeting: '店长：夜上海老唱片与街机格斗台全天开放！' },
  ],
  ep02_cultivation_sys: [
    { sign: '云海松风灵茶阁', blade: '灵茶', wall: '#EFE7D6', trim: '#0F766E', roof: '#0F766E', signBg: '#064E3B', signFg: '#A7F3D0', interiorType: 'tea_chess_pavilion', npcGreeting: '茶道童：峰顶云雾仙茶刚沸，饮一杯神清气爽！' },
    { sign: '天工符箓丹青轩', blade: '符箓', wall: '#F5EFE0', trim: '#991B1B', roof: '#1E3A5F', signBg: '#1E3A8A', signFg: '#FDE047', interiorType: 'scripture_library', npcGreeting: '符师：九霄御风符与紫雷破魔符皆出自本轩！' },
    { sign: '流云淬剑铸器庐', blade: '剑庐', wall: '#DFD3BE', trim: '#7C2D12', roof: '#115E59', signBg: '#451A03', signFg: '#5EEAD4', interiorType: 'sword_forge', npcGreeting: '铸剑长老：引峰顶地火入炉，百炼仙剑锋芒毕露！' },
    { sign: '百宝乾坤灵玉斋', blade: '灵玉', wall: '#E7DEC8', trim: '#B45309', roof: '#134E4A', signBg: '#0F172A', signFg: '#FACC15', interiorType: 'xianxia_palace', npcGreeting: '坊市掌柜：上品储物玉佩与极品灵石今日开市！' },
  ],
  ep03_rule_horror: [],
};

function findContainingPlateau(x, y, w, d, bp, margin = 28) {
  const cx = x + w * 0.5;
  const cy = y + d * 0.5;
  for (const pl of bp?.elevatedPlateaus3D || []) {
    if (
      cx >= pl.x + margin &&
      cx <= pl.x + pl.w - margin &&
      cy >= pl.y + margin &&
      cy <= pl.y + pl.h - margin
    ) {
      return pl;
    }
  }
  return null;
}

function overlapsAnyFeature(x, y, w, d, bp, existing) {
  const pad = 26;
  const x0 = x - pad;
  const y0 = y - pad;
  const x1 = x + w + pad;
  const y1 = y + d + pad;

  if (x < 72 || x + w > 5048 || y < 72 || y + d > 3460) return true;

  for (const b of existing) {
    const bx1 = b.x + b.w;
    const by1 = (b.y || 96) + b.d;
    if (!(x1 <= b.x + 8 || x0 >= bx1 - 8 || y1 <= (b.y || 96) + 8 || y0 >= by1 - 8)) return true;
  }
  for (const wp of bp.waterPools3D || []) {
    if (!(x1 <= wp.x - 16 || x0 >= wp.x + wp.w + 16 || y1 <= wp.y - 16 || y0 >= wp.y + wp.h + 16)) return true;
  }
  for (const inf of bp.infrastructure3D || []) {
    if (Math.hypot((x + w * 0.5) - inf.x, (y + d * 0.5) - inf.y) < 165) return true;
  }

  if (bp.sceneId === 'ep02_cultivation_sys') {
    // In Xianxia Cloud-Sea Peaks, every building MUST sit squarely atop one of the 6 floating mountain peaks!
    const pl = findContainingPlateau(x, y, w, d, bp, 42);
    if (!pl) return true;
    if (x < pl.x + 36 || x + w > pl.x + pl.w - 36 || y < pl.y + 36 || y + d > pl.y + pl.h - 42) return true;
    if (pl.grotto) {
      const gx0 = pl.x + pl.grotto.relX - 32;
      const gy0 = pl.y + pl.grotto.relY - 32;
      const gx1 = gx0 + pl.grotto.w + 64;
      const gy1 = gy0 + pl.grotto.h + 72;
      if (!(x1 <= gx0 || x0 >= gx1 || y1 <= gy0 || y0 >= gy1)) return true;
    }
    // Keep clear of Peak 3 Taiji Bagua Arena (2144, 1720), Peak 4 Cauldron Plaza (3360, 780), Peak 5 7-Tier Scripture Pagoda (4680, 820), and Cloud Docks!
    const cx = x + w * 0.5;
    const cy = y + d * 0.5;
    if (Math.hypot(cx - 2144, cy - 1720) < 310) return true;
    if (Math.hypot(cx - 3360, cy - 780) < 230) return true;
    if (Math.hypot(cx - 4680, cy - 820) < 270) return true;
    if (cx >= 480 && cx <= 880 && cy >= 560 && cy <= 980) return true; // Herb Garden Spirit Plots!
    for (const cd of bp.cloudDocks3D || []) {
      if (Math.hypot(cx - cd.x, cy - cd.y) < 170) return true;
    }
    return false;
  }

  for (const pl of bp.elevatedPlateaus3D || []) {
    if (!(x1 <= pl.x - 24 || x0 >= pl.x + pl.w + 24 || y1 <= pl.y - 24 || y0 >= pl.y + pl.h + 24)) return true;
  }

  if (bp.sceneId === 'ep01_dragon_king') {
    const cx = x + w * 0.5;
    const cy = y + d * 0.5;
    if (sampleShanghaiRiverAt(cx, cy, 48).inWater) return true;
    // Keep clear of Oriental Pearl Skywalk (3740, 1460) and Lujiazui Trio
    if (Math.hypot(cx - 3740, cy - 1460) < 360) return true;
    if (Math.hypot(cx - 4520, cy - 1180) < 220) return true;
    if (Math.hypot(cx - 4560, cy - 1860) < 220) return true;
    if (Math.hypot(cx - 4140, cy - 2180) < 210) return true;
    return false;
  }

  if (bp.sceneId === 'ep03_rule_horror') {
    return true;
  }
  return false;
}

export function synthesizeProceduralBuildingsForBlueprint(blueprint, sceneId = 'ep01_dragon_king') {
  if (!blueprint) return [];
  if (blueprint._pcgCompiledBuildings) return blueprint._pcgCompiledBuildings;

  const baseList = blueprint.buildings || [];
  const pool = INFILL_SHOPS[sceneId] || [];
  const result = [];

  // Mini Shanghai: preserve exact modular grid lot footprints & metadata (`shStyle`, `enterable`, `hasTurret`, etc.)!
  if (sceneId === 'ep01_dragon_king') {
    baseList.forEach((orig) => {
      result.push({
        ...orig,
        doorW: orig.doorW || 72,
        elevationPx: orig.elevationPx || 0,
      });
    });
    blueprint._pcgCompiledBuildings = result;
    return result;
  }

  // Horror 404 Apartment + 4 Isolated Dungeons: keep exact authored sub-rooms with ZERO street subdivision or infill!
  if (sceneId === 'ep03_rule_horror') {
    baseList.forEach((orig, idx) => {
      const seed = hashString(`${blueprint.worldId || sceneId}_${orig.id}_${idx}`);
      result.push(enrichBuildingWithCgaGrammar({
        ...orig,
        w: Math.min(orig.w || 280, 240),
        d: Math.min(orig.d || 168, 156),
        doorW: 74,
        elevationPx: 0,
        cga: { ...(orig.cga || {}), hasResidentPeeking: false, hasArcadeColonnade: false },
      }, seed, sceneId));
    });
    blueprint._pcgCompiledBuildings = result;
    return result;
  }

  baseList.forEach((orig, idx) => {
    const seed = hashString(`${blueprint.worldId || sceneId}_${orig.id}_${idx}`);
    const rng = createSeededRng(seed);

    const origW = orig.w || 320;
    const origD = orig.d || 184;
    const compactD = Math.min(origD, 152 + Math.floor(rng() * 18));
    const pl = findContainingPlateau(orig.x, orig.y || 96, origW, origD, blueprint, 8);
    const elevPx = orig.elevationPx !== undefined ? orig.elevationPx : (pl ? (pl.heightPx || 0) : 0);

    if (origW >= 356 && pool.length > 0) {
      const alley = 34;
      const wPrimary = Math.round(Math.min(212, Math.max(176, origW * 0.54)));
      const wNeighbor = origW - wPrimary - alley;

      const primaryLot = enrichBuildingWithCgaGrammar({
        ...orig,
        x: orig.x,
        y: (orig.y || 96) + (origD - compactD),
        w: wPrimary,
        d: compactD,
        doorW: 76,
        elevationPx: elevPx,
      }, seed, sceneId);
      result.push(primaryLot);

      if (wNeighbor >= 148) {
        const tpl = pool[(idx * 3 + 1) % pool.length];
        const infillCandidate = {
          ...tpl,
          id: `${orig.id}_pcg_sub`,
          x: orig.x + wPrimary + alley,
          y: (orig.y || 96) + (origD - compactD) + ((idx % 2) * 6),
          w: Math.min(192, wNeighbor),
          d: compactD - 4,
          doorW: 72,
          floors: 2 + ((idx + 1) % 2),
          pagoda: sceneId === 'ep02_cultivation_sys',
          elevationPx: elevPx,
        };
        if (!overlapsAnyFeature(infillCandidate.x, infillCandidate.y, infillCandidate.w, infillCandidate.d, blueprint, result)) {
          result.push(enrichBuildingWithCgaGrammar(infillCandidate, seed ^ 0x55AA55AA, sceneId));
        }
      }
    } else {
      const targetW = Math.min(origW, 184 + (idx % 3) * 12);
      const shiftX = Math.round((origW - targetW) * 0.2);
      const primaryLot = enrichBuildingWithCgaGrammar({
        ...orig,
        x: orig.x + shiftX,
        y: (orig.y || 96) + (origD - compactD),
        w: targetW,
        d: compactD,
        doorW: 74,
        elevationPx: elevPx,
      }, seed, sceneId);
      result.push(primaryLot);
    }
  });

  const candidateAnchors = sceneId === 'ep01_dragon_king'
    ? [] // Mini Shanghai districts are dressed with bespoke Blender GLB architecture & streetkit!
    : [
        { x: 920, y: 2820 }, { x: 240, y: 2820 },
        { x: 2960, y: 540 }, { x: 3560, y: 540 },
      ];

  candidateAnchors.forEach((pt, k) => {
    if (!pool.length) return;
    const seed = hashString(`infill_${sceneId}_${k}_${pt.x}_${pt.y}`);
    const rng = createSeededRng(seed);
    const tpl = pool[(k * 2 + 3) % pool.length];
    const w = 166 + Math.floor(rng() * 24);
    const d = 150 + Math.floor(rng() * 12);
    const pl = findContainingPlateau(pt.x, pt.y, w, d, blueprint, 24);
    const lot = {
      ...tpl,
      id: `pcg_lot_${sceneId}_${k}`,
      x: pt.x,
      y: pt.y,
      w,
      d,
      doorW: 72,
      floors: 2 + (k % 2),
      pagoda: sceneId === 'ep02_cultivation_sys',
      elevationPx: pl ? (pl.heightPx || 0) : 0,
    };
    if (!overlapsAnyFeature(lot.x, lot.y, lot.w, lot.d, blueprint, result)) {
      result.push(enrichBuildingWithCgaGrammar(lot, seed, sceneId));
    }
  });

  blueprint._pcgCompiledBuildings = result;
  return result;
}

/**
 * CGA Shape Grammar Rule Derivation (`Müller et al. SIGGRAPH 2006`).
 */
export function enrichBuildingWithCgaGrammar(b, seed = 101, sceneId = 'ep01_dragon_king') {
  const rng = createSeededRng(seed);
  const isXianxia = sceneId === 'ep02_cultivation_sys' || Boolean(b.pagoda);
  const isHorror = sceneId === 'ep03_rule_horror';
  const isUrban = !isXianxia && !isHorror;

  const floors = Math.max(2, Math.min(4, b.floors || (2 + Math.floor(rng() * 2))));
  const supports3F = (
    b.interiorType === 'scripture_library'
    || b.interiorType === 'xianxia_palace'
    || b.interiorType === 'hotel_banquet'
    || b.interiorType === 'horror_apartment'
    || b.interiorType === 'mecha_lab'
  );
  const interiorFloors = supports3F && floors >= 3 ? 3 : 2;
  const roofStyle = isXianxia
    ? (interiorFloors >= 3 ? 'pagoda_3tier' : 'curved_gable')
    : isHorror
      ? 'parapet_penthouse'
      : (rng() < 0.48 ? 'ceramic_pitched' : 'parapet_watertank');

  const isConvenience = b.shopType === 'convenience' || b.interiorType === 'convenience' || /24H|便利|好德|良友/.test(b.sign || '');
  const isClinic = b.interiorType === 'horror_clinic' || /药房|门诊|诊所|冷库/.test(b.sign || '');

  const grammar = {
    seed,
    floors,
    interiorFloors,
    bayCount: (b.w || 184) >= 196 ? 3 : 2,
    roofStyle,
    hasArcadeColonnade: isUrban && (b.w || 184) >= 176 && rng() < 0.46,
    hasOrielBayWindow: !isXianxia && rng() < 0.44,
    hasMansardDormer: roofStyle === 'ceramic_pitched' && rng() < 0.72,
    hasCornerTurret: isUrban && floors >= 3 && rng() < 0.36,
    hasRooftopGreenhouse: isUrban && roofStyle !== 'ceramic_pitched' && rng() < 0.38,
    hasBalcony2F: !isHorror ? (rng() < 0.74) : (rng() < 0.25),
    hasCornerWrapBalcony: isUrban && floors >= 3 && rng() < 0.55,
    hasFlowerPlanter: !isHorror && rng() < 0.78,
    hasTriStripeFascia: isUrban && (isConvenience || rng() < 0.20),
    hasRoofClothesline: isUrban && roofStyle !== 'ceramic_pitched' && rng() < 0.62,
    hasBurglarCages: isHorror && rng() < 0.80,
    hasLaundryRack: isHorror && rng() < 0.35,
    hasFireEscape: isHorror && floors >= 3 && rng() < 0.75,
    hasBoardedWindows: isHorror && rng() < 0.68,
    hasClinicCross: isHorror && isClinic,
    hasJadeCourtyardApron: isXianxia,
    hasWaterTank: isUrban && rng() < 0.64,
    hasLeanToForge: isXianxia && (b.interiorType === 'sword_forge' || b.interiorType === 'alchemy_hall') && rng() < 0.82,
    hasNorenCurtain: isUrban && (b.interiorType === 'bbq_restaurant' || isConvenience || rng() < 0.48),
    hasLanterns: isXianxia || b.interiorType === 'bbq_restaurant' || rng() < 0.46,
    acCount: isXianxia ? 0 : (1 + Math.floor(rng() * 2)),
    hasResidentPeeking: !isHorror && rng() < 0.76,
    residentSeed: (seed >>> 3) ^ 0x13579BDF,
    ...(b.cga || {}),
  };

  return {
    ...b,
    floors,
    cga: grammar,
  };
}

// ==================== 2. 47-TILE BLOB & CORNER-WANG PROCEDURAL TERRAIN AUTOTILER ====================

function getTerrainCategory(t) {
  if (!t || t === 'grass') return 'grass';
  if (t === 'cloud_sea' || t === 'void_dark') return 'void';
  if (t === 'asphalt' || t === 'subway_track') return 'road';
  if (t === 'dirt_path') return 'dirt';
  return 'paved';
}

export function paintProceduralAutotiledTerrain(ctx, blueprint, sceneId, worldW = 5120, worldH = 3584) {
  // Skip grass-edge autotiling in Horror isolated void & Xianxia cloud-sea abyss so room/peak boundaries stay crisp!
  if (sceneId === 'ep02_cultivation_sys' || sceneId === 'ep03_rule_horror') return;

  const cols = Math.round(worldW / 32) || 160;
  const rows = Math.round(worldH / 32) || 112;
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(blueprint?.base || 'grass'));

  for (const r of blueprint?.rects || []) {
    const c0 = Math.max(0, Math.floor(r.c));
    const r0 = Math.max(0, Math.floor(r.r));
    const c1 = Math.min(cols, Math.ceil(r.c + r.w));
    const r1 = Math.min(rows, Math.ceil(r.r + r.h));
    for (let rr = r0; rr < r1; rr++) {
      for (let cc = c0; cc < c1; cc++) grid[rr][cc] = r.t;
    }
  }
  for (const gz of blueprint?.grassZones || []) {
    const c0 = Math.max(0, Math.floor(gz.c));
    const r0 = Math.max(0, Math.floor(gz.r));
    const c1 = Math.min(cols, Math.ceil(gz.c + gz.w));
    const r1 = Math.min(rows, Math.ceil(gz.r + gz.h));
    for (let rr = r0; rr < r1; rr++) {
      for (let cc = c0; cc < c1; cc++) grid[rr][cc] = 'grass';
    }
  }

  const grassPal = { edge: '#22642D', blade: '#43A047', hi: '#81C784', flower: '#FEF08A', pebble: '#CBD5E1' };
  const brickPal = ['#C97B5D', '#D88D6F', '#8D4732'];

  const catAt = (c, r) => {
    if (c < 0 || c >= cols || r < 0 || r >= rows) return 'grass';
    return getTerrainCategory(grid[r][c]);
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const t = grid[r][c];
      const cat = getTerrainCategory(t);
      const x = c * 32;
      const y = r * 32;
      const wangHash = ((c * 374761393 + r * 668265263) ^ (c * r * 1274126177)) >>> 0;

      if (t === 'sidewalk') {
        ctx.fillStyle = brickPal[wangHash % 2];
        ctx.globalAlpha = 0.26;
        if ((c + r) % 2 === 0) {
          ctx.fillRect(x + 2, y + 4, 12, 6);
          ctx.fillRect(x + 16, y + 18, 12, 6);
        } else {
          ctx.fillRect(x + 6, y + 2, 6, 12);
          ctx.fillRect(x + 20, y + 16, 6, 12);
        }
        ctx.fillStyle = brickPal[2];
        ctx.fillRect(x, y + 15, 32, 2);
        ctx.fillRect(x + 15, y, 2, 32);
        ctx.globalAlpha = 1.0;
      } else if (t === 'stone_plaza' || t === 'marble') {
        ctx.fillStyle = '#94A3B8';
        ctx.globalAlpha = 0.16;
        ctx.fillRect(x + 2, y + 2, 28, 2);
        ctx.fillRect(x + 2, y + 2, 2, 28);
        ctx.globalAlpha = 1.0;
      }

      if (cat !== 'grass') {
        const nG = catAt(c, r - 1) === 'grass';
        const eG = catAt(c + 1, r) === 'grass';
        const sG = catAt(c, r + 1) === 'grass';
        const wG = catAt(c - 1, r) === 'grass';

        if (nG) {
          for (let ox = 0; ox < 32; ox += 4) {
            const jut = 4 + (((wangHash >> (ox >> 2)) & 3) * 2);
            ctx.fillStyle = grassPal.edge;
            ctx.fillRect(x + ox, y, 4, jut);
            ctx.fillStyle = grassPal.blade;
            ctx.fillRect(x + ox, y, 4, Math.max(2, jut - 2));
          }
        }
        if (sG) {
          for (let ox = 0; ox < 32; ox += 4) {
            const jut = 4 + (((wangHash >> ((ox >> 2) + 3)) & 3) * 2);
            ctx.fillStyle = grassPal.edge;
            ctx.fillRect(x + ox, y + 32 - jut, 4, jut);
            ctx.fillStyle = grassPal.hi;
            ctx.fillRect(x + ox, y + 34 - jut, 2, Math.max(2, jut - 2));
          }
        }
        if (wG) {
          for (let oy = 0; oy < 32; oy += 4) {
            const jut = 4 + (((wangHash >> (oy >> 2)) & 3) * 2);
            ctx.fillStyle = grassPal.edge;
            ctx.fillRect(x, y + oy, jut, 4);
            ctx.fillStyle = grassPal.blade;
            ctx.fillRect(x, y + oy, Math.max(2, jut - 2), 4);
          }
        }
        if (eG) {
          for (let oy = 0; oy < 32; oy += 4) {
            const jut = 4 + (((wangHash >> ((oy >> 2) + 2)) & 3) * 2);
            ctx.fillStyle = grassPal.edge;
            ctx.fillRect(x + 32 - jut, y + oy, jut, 4);
            ctx.fillStyle = grassPal.blade;
            ctx.fillRect(x + 34 - jut, y + oy, Math.max(2, jut - 2), 4);
          }
        }
      }
    }
  }
}

export function buildProcedural3DCurbs(worldGroup, sceneId) {
  // Mini Shanghai uses curved embankment curbs generated along the spline rivers in WaterGeometryBuilder3D!
  if (sceneId === 'ep01_dragon_king' || sceneId !== 'ep01_dragon_king') return;

  const curbMat = pixelMat({
    map: createCarvedStoneTexture('#E2DDD2', '#334155', '#F8FAFC'),
  });
  const segments = [
    // Puxi Yan'an East Rd North & South curbs (stopping cleanly before Tibet Rd & Huangpu River)
    { x: 832, z: 864, w: 1620, d: 10 },
    { x: 2560, z: 864, w: 880, d: 10 },
    { x: 832, z: 1440, w: 1620, d: 10 },
    { x: 2560, z: 1440, w: 880, d: 10 },
    // Puxi Tibet Middle Rd East & West curbs (broken at Yan'an Rd & Suzhou Creek)
    { x: 1664, z: 432, w: 10, d: 820 },
    { x: 2112, z: 432, w: 10, d: 820 },
    { x: 1664, z: 2580, w: 10, d: 1840 },
    { x: 2112, z: 2580, w: 10, d: 1840 },
  ];

  const boxGeo = new THREE.BoxGeometry(1, 0.13, 1);
  const inst = new THREE.InstancedMesh(boxGeo, curbMat, segments.length);
  inst.receiveShadow = true;
  inst.castShadow = true;
  const dummy = new THREE.Object3D();
  segments.forEach((s, i) => {
    dummy.position.set(to3D(s.x), 0.065, to3D(s.z));
    dummy.scale.set(to3D(s.w), 1, to3D(s.d));
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  worldGroup.add(inst);
}

export function buildUtilityPolesAndPowerLines3D(worldGroup, sceneId, buildings = []) {
  const powerLinePerches = [];
  // Only Old Shanghai Puxi lanes feature nostalgia overhead utility poles & sparrow power lines!
  if (sceneId !== 'ep01_dragon_king') return { powerLinePerches, poleColliders: [] };

  const poleMat = pixelMat({ map: createCarvedStoneTexture('#94A3B8', '#475569', '#CBD5E1') });
  const metalMat = pixelMat({ map: createMetalPixelTexture('#475569', '#94A3B8', '#1E293B') });
  const ceramicMat = new THREE.MeshBasicMaterial({ color: '#F8FAFC' });
  const wireMat = new THREE.MeshBasicMaterial({ color: '#0F172A' });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });

  const poleRows = [
    [220, 2560, 500, 2560, 780, 2560, 1040, 2560],
  ];

  const g = new THREE.Group();
  g.name = 'UtilityPolesAndPowerLines3D';
  const poleColliders = [];

  for (const row of poleRows) {
    const pts = [];
    for (let i = 0; i < row.length; i += 2) {
      let px = row[i];
      const py = row[i + 1];
      for (const b of buildings) {
        const doorCenter = b.x + b.w * 0.5;
        if (Math.abs(px - doorCenter) < 58 && Math.abs(py - ((b.y || 96) + b.d)) < 48) {
          px += 64;
        }
      }
      pts.push({ x: px, y: py });
      poleColliders.push({ x: px, y: py, w: 18, h: 18, invisible: true, kind: 'utility_pole', billboardNorthPad: 10 });

      const x3 = to3D(px);
      const z3 = to3D(py);
      const poleG = new THREE.Group();
      poleG.position.set(x3, 0, z3);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 5.3, 6), poleMat);
      shaft.position.y = 2.65;
      shaft.castShadow = true;
      poleG.add(shaft);

      const band = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.45, 0.26), new THREE.MeshBasicMaterial({ color: '#EAB308' }));
      band.position.y = 0.72;
      poleG.add(band);

      for (const cy of [4.55, 5.05]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 1.32), metalMat);
        arm.position.set(0, cy, 0);
        poleG.add(arm);
        for (const iz of [-0.52, 0, 0.52]) {
          const ins = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.08), ceramicMat);
          ins.position.set(0, cy + 0.11, iz);
          poleG.add(ins);
        }
      }

      const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.75), metalMat);
      lampArm.position.set(0, 3.35, 0.36);
      lampArm.rotation.x = -0.18;
      const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.32), lampGlowMat);
      lampHead.position.set(0, 3.40, 0.72);
      poleG.add(lampArm, lampHead);

      g.add(poleG);
    }

    for (let p = 0; p < pts.length - 1; p++) {
      const a = pts[p];
      const b = pts[p + 1];
      const ax = to3D(a.x);
      const az = to3D(a.y);
      const bx = to3D(b.x);
      const bz = to3D(b.y);
      const spanM = Math.hypot(bx - ax, bz - az);
      const segs = 7;

      for (const [wireY, wireZOff] of [[5.12, -0.48], [5.12, 0.48], [4.62, 0.0]]) {
        const sagM = Math.min(0.52, spanM * 0.032);
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const x0 = ax + (bx - ax) * t0;
          const z0 = az + (bz - az) * t0 + wireZOff;
          const y0 = wireY - sagM * 4 * t0 * (1 - t0);
          const x1 = ax + (bx - ax) * t1;
          const z1 = az + (bz - az) * t1 + wireZOff;
          const y1 = wireY - sagM * 4 * t1 * (1 - t1);

          const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
          const segMesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.035, 0.035), wireMat);
          segMesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
          segMesh.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
          segMesh.rotation.z = Math.asin((y1 - y0) / Math.max(0.01, len));
          segMesh.userData.skipNormalPass = true;
          g.add(segMesh);
        }

        for (const tPerch of [0.34, 0.66]) {
          const wx = a.x + (b.x - a.x) * tPerch;
          const wy = a.y + (b.y - a.y) * tPerch + wireZOff * PX_PER_UNIT;
          const perchYM = wireY - sagM * 4 * tPerch * (1 - tPerch);
          powerLinePerches.push({ kind: 'wire', x: wx, y: wy, yM: perchYM });
        }
      }
    }
  }

  worldGroup.add(g);
  return { powerLinePerches, poleColliders };
}
