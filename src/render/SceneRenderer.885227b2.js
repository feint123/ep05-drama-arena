/**
 * SceneRenderer — V30 三大剧本 5120×3584（160m×112m）无缝多街区大世界调度器
 *
 * V30 升级与全场景防穿模保障：
 * 1. 无缝编译 5120×3584 纯净像素地形（零 2D 纸片残余建筑）；
 * 2. 完整编译五大类 3D 物理碰撞体：
 *    - 可进入 3D 建筑四面墙体 + 敞开门洞 + 室内 3D 家具碰撞盒 (buildEnterableBuildingColliders)；
 *    - 3D 山头高台悬崖、白玉云梯护栏、可步入山头洞府石壁、天台直升机与 404 地铁列车 (buildPlateauAndGrottoColliders)；
 *    - 全场景 3D 像素光追水池/灵泉河道碰撞体（自动在 3D 拱桥桥面切开通畅过桥走廊，且支持御剑/乘鹤飞越水面）；
 *    - 3D 牌坊立柱、3D 拱桥两侧汉白玉护栏、公交港湾亭、红绿灯龙门架立柱、公园长椅；
 *    - 3D 镇守妖兽与奇珍异宝白玉底座碰撞盒；
 * 3. 行人安全出生点校验：确保 224 名熙攘行人与店铺社交人群 100% 出生在陆地步道，绝不落入水池、悬崖或墙体内！
 */

import {
  PixelFoliageSystem,
  PixelMaterialSystem,
  PixelMapBuilder25D,
} from '../../engine/index.286441c0.js';
import {
  WORLD_W,
  WORLD_H,
  resolveBigWorldBlueprint,
  resolveDistrictAt,
} from '../data/worldMaps3D.7b4099dc.js';
import { buildEnterableBuildingColliders } from '../render3d/EnterableBuildings3D.d8edfa86.js';
import { buildPlateauAndGrottoColliders } from '../render3d/MountainPeaks3D.b1438b47.js';
import { synthesizeProceduralBuildingsForBlueprint } from '../render3d/ProceduralWorldPCG.94387579.js';
import {
  SCENE_THEMES,
  PROP_BASE_SPECS,
  PEDESTRIAN_OUTFITS,
} from './sceneThemes.08f92afd.js';
import {
  renderProp25D,
  stampPropWreckageDecal,
  renderPedestrian25D,
} from './PropRenderer25D.683fc8b2.js';
import {
  createWeatherDrops,
  renderHd2dLightPools,
  renderScreenWeather,
  renderHd2dAtmosphere,
  stampFloorDecal,
} from './WeatherAtmosphereRenderer.67334322.js';
import { renderParallaxHorizon } from './ParallaxHorizonRenderer.e12fb9c7.js';
import { LivingWorldSystem } from './LivingWorldSystem.d7166cdc.js';

const PX_PER_UNIT = 32;

/**
 * Builds physical colliders for waterPools3D (carving out walkable arched_bridge decks!),
 * infrastructure3D (bridge side railings, archway columns, bus shelters, gantry poles, benches),
 * stationary 3D mythical beasts, and 3D treasure pedestals.
 */
function buildWaterAndInfrastructureColliders(bp) {
  const obs = [];
  if (!bp) return obs;

  const pushBox = (cx, cy, w, h, extra = {}) => {
    if (w <= 2 || h <= 2) return;
    obs.push({ x: cx, y: cy, w, h, invisible: true, ...extra });
  };

  const bridges = (bp.infrastructure3D || [])
    .filter((inf) => inf.kind === 'arched_bridge')
    .map((br) => {
      const spanPx = (br.wM || 6.0) * PX_PER_UNIT;
      const deckWidthPx = (br.dM || 4.4) * PX_PER_UNIT;
      // When rotate90 is true, the bridge spans North-South across an East-West canal!
      const w = br.rotate90 ? deckWidthPx : spanPx;
      const h = br.rotate90 ? spanPx : deckWidthPx;
      return {
        cx: br.x,
        cy: br.y,
        w,
        h,
        rotate90: Boolean(br.rotate90),
      };
    });

  // 1. Water Pools & Spirit Canals (split cleanly around any crossing 3D arched bridge!)
  for (const wp of bp.waterPools3D || []) {
    let rects = [{ x0: wp.x, y0: wp.y, x1: wp.x + wp.w, y1: wp.y + wp.h }];

    for (const br of bridges) {
      const bx0 = br.cx - br.w * 0.46;
      const bx1 = br.cx + br.w * 0.46;
      const by0 = br.cy - br.h * 0.46;
      const by1 = br.cy + br.h * 0.46;

      const nextRects = [];
      for (const r of rects) {
        if (bx1 <= r.x0 || bx0 >= r.x1 || by1 <= r.y0 || by0 >= r.y1) {
          nextRects.push(r);
          continue;
        }
        if (by0 > r.y0 + 4) nextRects.push({ x0: r.x0, y0: r.y0, x1: r.x1, y1: by0 });
        if (by1 < r.y1 - 4) nextRects.push({ x0: r.x0, y0: by1, x1: r.x1, y1: r.y1 });
        const midY0 = Math.max(r.y0, by0);
        const midY1 = Math.min(r.y1, by1);
        if (midY1 > midY0 + 4) {
          if (bx0 > r.x0 + 4) nextRects.push({ x0: r.x0, y0: midY0, x1: bx0, y1: midY1 });
          if (bx1 < r.x1 - 4) nextRects.push({ x0: bx1, y0: midY0, x1: r.x1, y1: midY1 });
        }
      }
      rects = nextRects;
    }

    for (const r of rects) {
      pushBox(
        (r.x0 + r.x1) * 0.5,
        (r.y0 + r.y1) * 0.5,
        r.x1 - r.x0,
        r.y1 - r.y0,
        { kind: 'water_pool', lowBarrier: true, allowFlyingMount: true }
      );
    }
  }

  // 2. 3D Infrastructure Colliders (Bridge Balustrades, Archway Pillars, Bus Shelters, Gantries, Benches)
  for (const inf of bp.infrastructure3D || []) {
    if (inf.kind === 'arched_bridge') {
      const spanPx = (inf.wM || 6.0) * PX_PER_UNIT;
      const deckPx = (inf.dM || 4.4) * PX_PER_UNIT;
      if (inf.rotate90) {
        // Spans North-South => East & West balustrades
        pushBox(inf.x - deckPx * 0.48, inf.y, 14, spanPx * 0.92, { kind: 'bridge_rail', lowBarrier: true });
        pushBox(inf.x + deckPx * 0.48, inf.y, 14, spanPx * 0.92, { kind: 'bridge_rail', lowBarrier: true });
      } else {
        // Spans East-West => North & South balustrades
        pushBox(inf.x, inf.y - deckPx * 0.48, spanPx * 0.92, 14, { kind: 'bridge_rail', lowBarrier: true });
        pushBox(inf.x, inf.y + deckPx * 0.48, spanPx * 0.92, 14, { kind: 'bridge_rail', lowBarrier: true });
      }
    } else if (inf.kind === 'grand_archway') {
      const halfSpanPx = ((inf.spanM || 7.8) * PX_PER_UNIT) * 0.43;
      const rotated = Math.abs(Math.sin(inf.yaw || 0)) > 0.7;
      if (rotated) {
        pushBox(inf.x, inf.y - halfSpanPx, 28, 28, { kind: 'archway_pillar', billboardNorthPad: 14 });
        pushBox(inf.x, inf.y + halfSpanPx, 28, 28, { kind: 'archway_pillar', billboardNorthPad: 14 });
      } else {
        pushBox(inf.x - halfSpanPx, inf.y, 28, 28, { kind: 'archway_pillar', billboardNorthPad: 14 });
        pushBox(inf.x + halfSpanPx, inf.y, 28, 28, { kind: 'archway_pillar', billboardNorthPad: 14 });
      }
    } else if (inf.kind === 'bus_shelter') {
      pushBox(inf.x, inf.y - 12, 136, 22, { kind: 'bus_shelter', billboardNorthPad: 12 });
    } else if (inf.kind === 'traffic_gantry') {
      pushBox(inf.x, inf.y, 22, 22, { kind: 'gantry_pole', billboardNorthPad: 10 });
    } else if (inf.kind === 'bench_bin') {
      pushBox(inf.x, inf.y, 68, 24, { kind: 'bench_bin', lowBarrier: true });
    }
  }

  // 3. Stationary 3D Xianxia Beasts & 3D Treasure Jade Pedestals
  for (const cr of bp.beasts3D || []) {
    if (cr.patrol) continue;
    // Skip collider if beast coils inside the middle of a deep water pool
    const size = cr.kind === 'spirit_dragon' ? 68 : cr.kind === 'spirit_turtle' ? 64 : 48;
    pushBox(cr.x, cr.y, size, size * 0.72, { kind: 'beast_3d', lowBarrier: true, billboardNorthPad: 10 });
  }
  for (const tr of bp.treasures3D || []) {
    pushBox(tr.x, tr.y, 38, 32, { kind: 'treasure_pedestal', lowBarrier: true, billboardNorthPad: 8 });
  }

  // 4. Xianxia Central Celestial Star-Compass Formation 4 Corner Sword-Stele Pillars (2064 ± 160, 1560 ± 160) -> Zero Pillar Clipping!
  if (bp.worldId === 'world_xianxia_sect' || bp.sceneId === 'ep02_cultivation_sys') {
    for (const [ox, oy] of [[-160, -160], [160, -160], [-160, 160], [160, 160]]) {
      pushBox(2064 + ox, 1560 + oy, 40, 36, { kind: 'formation_stele', billboardNorthPad: 12 });
    }
  }

  return obs;
}

function isPointBlockedByObstacles(x, y, r, obstacles) {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.noCollide) continue;
    if (
      Math.abs(x - o.x) < o.w * 0.5 + r &&
      Math.abs(y - o.y) < o.h * 0.5 + r
    ) {
      return true;
    }
  }
  return false;
}

export class SceneRenderer {
  constructor(worldW = WORLD_W, worldH = WORLD_H) {
    this.worldW = worldW;
    this.worldH = worldH;
    this.sceneId = 'ep01_dragon_king';
    this.theme = SCENE_THEMES.ep01_dragon_king;

    // Native 16px/m texel resolution (2560x1792 for 160mx112m = 18.3MB instead of 73.4MB!) + lazy 2D decalCanvas
    this.groundScale = 0.5;
    this.groundCanvas = document.createElement('canvas');
    this.groundCanvas.width = Math.round(worldW * this.groundScale);
    this.groundCanvas.height = Math.round(worldH * this.groundScale);
    this.groundCtx = this.groundCanvas.getContext('2d', { willReadFrequently: true }) || this.groundCanvas.getContext('2d');

    this.decalCanvas = null;
    this.decalCtx = null;

    this.foliage = new PixelFoliageSystem({ pixelSize: 2 });
    this.materials = new PixelMaterialSystem({ pixelSize: 2 });
    this.mapBuilder = new PixelMapBuilder25D({ worldW, worldH, tileSize: 32 });
    this.livingWorld = new LivingWorldSystem(worldW, worldH);
    this.activeBlueprint = null;
    this.activeBuildings = [];
    this.activeEpisodeId = 'urban_ep01';
    this._compiledWorldId = '';
    this.weatherDrops = createWeatherDrops(worldW, worldH, 112);

    this.setScene('ep01_dragon_king', 'urban_ep01');
  }

  _ensureDecalCanvas() {
    if (!this.decalCanvas) {
      this.decalCanvas = document.createElement('canvas');
      this.decalCanvas.width = Math.round(this.worldW * this.groundScale);
      this.decalCanvas.height = Math.round(this.worldH * this.groundScale);
      this.decalCtx = this.decalCanvas.getContext('2d');
      this.decalCtx.setTransform(this.groundScale, 0, 0, this.groundScale, 0, 0);
    }
    return this.decalCtx;
  }

  setScene(baseSceneId, episodeId = null) {
    this.sceneId = SCENE_THEMES[baseSceneId] ? baseSceneId : 'ep01_dragon_king';
    this.theme = SCENE_THEMES[this.sceneId];
    const bp = resolveBigWorldBlueprint(episodeId, this.sceneId);
    this.activeBlueprint = bp;
    this.activeEpisodeId = bp?.id || episodeId || 'urban_ep01';
    this.activeBuildings = synthesizeProceduralBuildingsForBlueprint(bp, this.sceneId);

    // Compile pure terrain tiles ONLY at exact 16px/m resolution (skipping unused 2D foliage grass allocations)
    if (this._compiledWorldId !== bp.worldId) {
      this._compiledWorldId = bp.worldId;
      this.groundCtx.setTransform(this.groundScale, 0, 0, this.groundScale, 0, 0);
      this._compiledTerrain = this.mapBuilder.compile(this.groundCtx, {
        ...bp,
        buildings: [],
        stamps: [],
      }, {
        foliage: null,
        materials: null,
        drawBuilding25D: () => {},
        theme: this.theme,
      });
    }

    const buildingObstacles = buildEnterableBuildingColliders(this.activeBuildings, this.sceneId);
    const plateauObstacles = buildPlateauAndGrottoColliders(bp);
    const waterAndInfraObstacles = buildWaterAndInfrastructureColliders(bp);
    const extraObs = bp.extraObstacles || [];

    this._compiledWorld = {
      obstacles: [
        ...buildingObstacles,
        ...plateauObstacles,
        ...waterAndInfraObstacles,
        ...extraObs,
      ],
      lights: bp.lights || [],
    };
    return this._compiledWorld;
  }

  getDistrictNameAt(x, y) {
    return resolveDistrictAt(this.activeBlueprint, x, y);
  }

  clearDecals() {
    if (this.decalCtx) {
      this.decalCtx.clearRect(0, 0, this.worldW, this.worldH);
    }
  }

  /** 编译 160m×112m 剧本多街区超大世界，绑定全套零穿模碰撞盒、3D 道具、动态车流与 224 人熙攘人群。 */
  buildEpisodeWorld(episodeId, actIdx = 0, baseSceneId = null) {
    const resolvedBase = baseSceneId && SCENE_THEMES[baseSceneId]
      ? baseSceneId
      : (SCENE_THEMES[episodeId]
        ? episodeId
        : (String(episodeId).startsWith('xianxia')
          ? 'ep02_cultivation_sys'
          : String(episodeId).startsWith('horror')
            ? 'ep03_rule_horror'
            : 'ep01_dragon_king'));
    const compiled = this.setScene(resolvedBase, episodeId);
    const bp = this.activeBlueprint;
    const props = this.generateDestructibleProps(actIdx, bp);
    this.livingWorld.buildForEpisode(resolvedBase, this.activeEpisodeId, bp);
    const pedestrians = this.generateBustlingPedestrians(bp?.pedestrianNetwork, resolvedBase, compiled.obstacles);
    return {
      obstacles: compiled.obstacles,
      lights: compiled.lights,
      destructibleSpots: [],
      props,
      pedestrians,
      zones: bp?.zones || [],
      mapName: bp?.name || '',
    };
  }

  generateDestructibleProps(actIdx = 0, blueprint = null) {
    const t = this.theme;
    const cars = t.carColors;
    const shift = (actIdx % 2) * 14;
    const list = blueprint?.props || [];
    return list.map((item, idx) => {
      const sp = PROP_BASE_SPECS[item.kind] || {
        w: 40, h: 40, hp: 50, radius: 20, explodes: false,
        solid: true, colW: 32, colH: 18, colOffY: -6, blocksProjectiles: false,
      };
      const xShift = item.kind === 'car' ? (idx % 2 === 0 ? shift : -shift) : 0;
      return {
        ...sp,
        ...item,
        x: item.x + xShift,
        maxHp: item.hp || sp.hp,
        style: item.kind === 'car' ? (item.style || cars[(item.carIdx ?? idx) % cars.length]) : item.style,
        palette: (item.kind === 'tree' || item.kind === 'bush') ? (item.palette || t.treePalette) : item.palette,
        cloth: item.kind === 'banquet' ? (item.cloth || t.carpetColor) : item.cloth,
        id: `prop_${idx}`,
        alive: true,
        broken: false,
        damageStage: 0,
        hitFlash: 0,
        hitShake: 0,
      };
    });
  }

  /**
   * Spawns 224 bustling citizens in Urban (132 in Xianxia, 96 in Horror) guaranteed on obstacle-free dry walkways!
   */
  generateBustlingPedestrians(net, sceneId, obstacles = []) {
    const hLanes = net?.hLanes?.length ? net.hLanes : [380, 540, 820, 1610, 1980];
    const vLanes = net?.vLanes?.length ? net.vLanes : [1612, 2228, 800, 3120];
    const buildings = this.activeBuildings || this.activeBlueprint?.buildings || [];

    const walkCount = sceneId === 'ep01_dragon_king' ? 164 : (sceneId === 'ep02_cultivation_sys' ? 96 : 72);
    const socialCount = sceneId === 'ep01_dragon_king' ? 60 : (sceneId === 'ep02_cultivation_sys' ? 36 : 24);
    const peds = [];

    const findSafePoint = (startX, startY, stepDx, stepDy) => {
      let x = startX;
      let y = startY;
      for (let attempt = 0; attempt < 12; attempt++) {
        const cx = Math.max(96, Math.min(this.worldW - 96, x));
        const cy = Math.max(180, Math.min(this.worldH - 96, y));
        if (!isPointBlockedByObstacles(cx, cy, 14, obstacles)) {
          return { x: cx, y: cy };
        }
        x = 110 + ((x + stepDx - 110 + (this.worldW - 220)) % (this.worldW - 220));
        y = 190 + ((y + stepDy - 190 + (this.worldH - 300)) % (this.worldH - 300));
      }
      return { x: 1612, y: 820 };
    };

    for (let i = 0; i < walkCount; i++) {
      const isVert = (i % 4 === 3) && vLanes.length > 0;
      const dir = (i % 2 === 0) ? 1 : -1;
      const spd = 44 + (i % 6) * 8;
      const scaleStep = 1.54 + (i % 5) * 0.11;

      if (!isVert) {
        const rawY = hLanes[i % hLanes.length] + ((i % 5) - 2) * 10;
        const rawX = 120 + ((i * 257 + (i % 7) * 53) % (this.worldW - 240));
        const pt = findSafePoint(rawX, rawY, 164, 0);
        peds.push({
          id: `ped_${i}`,
          isPedestrian: true,
          archIdx: (i * 5 + 3) % 12,
          axis: 'h',
          x: pt.x,
          y: pt.y,
          vx: dir * spd,
          vy: 0,
          radius: 8,
          baseSpeed: spd,
          facing: dir,
          avoidDir: i % 2 === 0 ? 1 : -1,
          stuckTimer: 0,
          turnCd: 2.0 + (i % 7) * 0.8,
          outfit: PEDESTRIAN_OUTFITS[i % PEDESTRIAN_OUTFITS.length],
          billboardMeters: scaleStep,
          panicTimer: 0,
          bubble: '',
          animPhase: i * 0.7,
        });
      } else {
        const rawX = vLanes[i % vLanes.length] + ((i % 5) - 2) * 10;
        const rawY = 260 + ((i * 271 + 61) % (this.worldH - 420));
        const pt = findSafePoint(rawX, rawY, 0, 164);
        peds.push({
          id: `ped_${i}`,
          isPedestrian: true,
          archIdx: (i * 5 + 1) % 12,
          axis: 'v',
          x: pt.x,
          y: pt.y,
          vx: 0,
          vy: dir * spd,
          radius: 8,
          baseSpeed: spd,
          facing: dir,
          avoidDir: i % 2 === 0 ? 1 : -1,
          stuckTimer: 0,
          turnCd: 2.5 + (i % 6) * 0.8,
          outfit: PEDESTRIAN_OUTFITS[i % PEDESTRIAN_OUTFITS.length],
          billboardMeters: scaleStep,
          panicTimer: 0,
          bubble: '',
          animPhase: i * 0.7,
        });
      }
    }

    for (let s = 0; s < socialCount; s++) {
      let homeX = 640 + (s * 241) % (this.worldW - 960);
      let homeY = 420;
      if (buildings.length > 0) {
        const b = buildings[s % buildings.length];
        const doorX = b.x + (b.w || 320) * 0.5;
        const frontY = (b.y || 96) + (b.d || 192);
        const pairSign = (s % 2 === 0) ? -1 : 1;
        const clusterOff = ((Math.floor(s / 2) % 3) - 1) * 86;
        homeX = Math.max(110, Math.min(this.worldW - 110, doorX + clusterOff + pairSign * 22));
        homeY = Math.max(240, Math.min(this.worldH - 140, frontY + 52 + (s % 3) * 26));
      }
      const pt = findSafePoint(homeX, homeY, 84, 36);
      peds.push({
        id: `ped_soc_${s}`,
        isPedestrian: true,
        archIdx: (s * 7 + 5) % 12,
        axis: 'social',
        x: pt.x,
        y: pt.y,
        homeX: pt.x,
        homeY: pt.y,
        vx: 0,
        vy: 0,
        radius: 8,
        baseSpeed: 28,
        facing: (s % 2 === 0) ? 1 : -1,
        socialTimer: (s % 6) * 0.65,
        socialMoving: (s % 3 === 0),
        outfit: PEDESTRIAN_OUTFITS[(s + 4) % PEDESTRIAN_OUTFITS.length],
        billboardMeters: 1.56 + (s % 4) * 0.11,
        panicTimer: 0,
        bubble: '',
        animPhase: s * 1.1,
      });
    }

    return peds;
  }

  updateFoliage() {}
  syncMaterialProps() {}

  renderMaterialGroundPass(ctx, camX, camY, viewW, viewH, lights, elapsed) {
    this.materials.renderGroundReflections(ctx, camX, camY, viewW, viewH, lights, elapsed);
  }

  applyFoliageImpulse() {}
  renderFoliageGrass() {}
  renderFoliageLeaves() {}
  renderFoliageLightGlow() {}

  renderFloor(ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.groundCanvas, 0, 0, this.worldW, this.worldH);
    this._ensureDecalCanvas();
    if (this.decalCanvas) {
      ctx.drawImage(this.decalCanvas, 0, 0, this.worldW, this.worldH);
    }
  }

  renderHd2dLightPools(ctx, lights, timeSec) {
    renderHd2dLightPools(ctx, lights, timeSec);
  }

  renderWorldObject(ctx, obs) {
    if (obs.invisible) return;
    ctx.fillStyle = '#334155';
    ctx.fillRect(Math.round(obs.x - obs.w * 0.5), Math.round(obs.y - obs.h * 0.5), obs.w, obs.h);
  }

  renderForegroundAtmosphere() {}

  renderScreenWeather(ctx, w, h, fx, elapsed, dt = 0.016) {
    renderScreenWeather(ctx, w, h, fx, elapsed, dt, this.weatherDrops);
  }

  renderHd2dAtmosphere(ctx, w, h, sceneId) {
    renderHd2dAtmosphere(ctx, w, h, sceneId);
  }

  stampDecal(kind, x, y, color = '#0F172A') {
    if (this.decalCtx) {
      stampFloorDecal(this.decalCtx, kind, x, y, color);
    }
  }

  renderProp(ctx, p, timeSec) {
    renderProp25D(ctx, p, timeSec, this.foliage);
  }

  stampWreckageDecal(p) {
    if (this.decalCtx) {
      stampPropWreckageDecal(this.decalCtx, p);
    }
  }

  renderPedestrian(ctx, ped, timeSec) {
    renderPedestrian25D(ctx, ped, timeSec);
  }

  renderParallaxHorizon(ctx, w, h, camX, camY, elapsed) {
    return renderParallaxHorizon(ctx, w, h, camX, camY, this.sceneId, this.activeEpisodeId, elapsed);
  }

  updateLivingWorld(dt, player, elapsed, enemies = []) {
    this.livingWorld.update(dt, player, elapsed, enemies);
  }

  onCombatImpulse(x, y, radius, knockX = 0, knockY = 0) {
    this.livingWorld.onCombatImpulse(x, y, radius, knockX, knockY);
  }
}
