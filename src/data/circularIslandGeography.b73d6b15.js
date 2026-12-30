/**
 * circularIslandGeography.js — 【云海天穹 · 黄金环岛】360° 圆形海岛 + 放射状同心建筑群 + 中心 10,000 层通天巨塔地理拓扑单一事实来源
 *
 * 空间拓扑（240m × 240m, 7680 × 7680 px, 岛心 (3840, 3840)）：
 *   - R > 3300 px (±有机海湾起伏) : 360° 无尽 Gerstner 像素海洋 + 碎浪浪花 + 浮标帆船
 *   - R = 2840 .. 3300 px        : 360° 黄金海岸沙滩环（椰林、遮阳伞、沙滩球、南岸黄金栈桥出生点 (3840, 6760)）
 *   - 8 条放射状星光主干大道 + 4 条同心环岛大道（外环滨海步道 R=2760、一环 R=2230、二环 R=1680、三环 R=1130）
 *   - 建筑由外向内放射状同心铺开，越靠近中心越高、越坚固、金砖产值越高：
 *       * Ring 1 (R ≈ 2500 px) : 32 栋 T1 滨海霓虹街铺 (1-2层，脆皮秒拆爽感起步)
 *       * Ring 2 (R ≈ 1955 px) : 24 栋 T2 星光商业洋楼 (3层)
 *       * Ring 3 (R ≈ 1405 px) : 16 栋 T3 黄金金融大厦 (4-6层)
 *       * Ring 4 (R ≈ 840 px)  :  8 座 T4/T5 放射护卫摩天巨塔 (10-18层程序化模块化拼装)
 *       * Center (R = 0 px)    :  1 座 T6 【云海天穹 · 万层通天金库巨塔】(10,000 层终极物理抽层巨塔!)
 */

export const ISLAND_WORLD_W = 7680;
export const ISLAND_WORLD_H = 7680;
export const ISLAND_CENTER_X = 3840;
export const ISLAND_CENTER_Y = 3840;
export const ISLAND_PX_PER_M = 32;

// Key concentric radii (in pixels, 32 px = 1m)
export const R_CITADEL_PLAZA = 560;
export const R_GUARDIAN_TOWERS = 845;
export const R_RING_ROAD_INNER = 1130;   // Ring Road 3 (between Ring 4 towers & Ring 3 high-rises)
export const R_BLDG_RING_3 = 1405;       // T3 Reinforced High-Rises
export const R_RING_ROAD_MID = 1680;     // Ring Road 2 (between Ring 3 & Ring 2)
export const R_BLDG_RING_2 = 1955;       // T2 Commercial Arcades
export const R_RING_ROAD_OUTER = 2230;   // Ring Road 1 (between Ring 2 & Ring 1)
export const R_BLDG_RING_1 = 2500;       // T1 Fragile Beachfront Shops
export const R_COASTAL_PROMENADE = 2765; // Outer Circular Seawall / Coastal Road
export const R_CITY_APRON_EDGE = 2850;   // Transition from paved promenade to golden beach sand
export const R_SHORE_BASE = 3290;        // Mean 360° Ocean Shoreline Radius

export const RADIAL_AVENUE_COUNT = 8;
export const RADIAL_ROAD_HALF_W_PX = 84; // 168px (5.25m) wide radial avenues
export const RING_ROAD_HALF_W_PX = 72;   // 144px (4.5m) wide concentric ring boulevards

export const RING_ROADS = [
  { id: 'ring_inner_citadel', radiusPx: R_RING_ROAD_INNER, halfWidthPx: 72, lanes: 2, name: '天穹内环金融大道' },
  { id: 'ring_mid_arcade', radiusPx: R_RING_ROAD_MID, halfWidthPx: 74, lanes: 2, name: '黄金中环商业大道' },
  { id: 'ring_outer_market', radiusPx: R_RING_ROAD_OUTER, halfWidthPx: 74, lanes: 2, name: '星光外环霓虹大道' },
  { id: 'ring_coastal_promenade', radiusPx: R_COASTAL_PROMENADE, halfWidthPx: 76, lanes: 2, name: '黄金海岸环岛大道' },
];

// Player starts on the South Coastal Promenade / Beach Entrance looking straight North at the 10,000-Floor Spire!
export const ISLAND_PLAYER_SPAWN = {
  x: ISLAND_CENTER_X,
  y: ISLAND_CENTER_Y + R_COASTAL_PROMENADE + 110, // (3840, 6715)
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-5, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Gently scalloped natural 360° circular island shoreline radius (in pixels) at polar angle `theta`.
 * Keeps the South spawn axis (`theta = +PI/2`) smooth for the welcoming wooden beach pier!
 */
export function getCircularShoreRadiusPx(theta) {
  return (
    R_SHORE_BASE +
    36 * Math.cos(theta * 4.0) +
    18 * Math.sin(theta * 7.0 + 0.6)
  );
}

/**
 * Polar coordinates relative to Island Center `(3840, 3840)`.
 */
export function toIslandPolar(x, y) {
  const dx = x - ISLAND_CENTER_X;
  const dy = y - ISLAND_CENTER_Y;
  const r = Math.hypot(dx, dy);
  const theta = Math.atan2(dy, dx);
  return { dx, dy, r, theta };
}

/**
 * Pure-math 360° circular coastal zone & bathymetry sampler.
 * Drop-in compatible with `sampleShanghaiCoastAt(x, y)`:
 *   - `distFromShorePx > 0` => inland (dry sand or city)
 *   - `distFromShorePx < 0` => offshore 360° ocean
 *   - `shoreNormal { nx, ny }` points INLAND (from ocean radially toward island center `(3840, 3840)`).
 */
export function sampleCircularIslandCoastAt(x, y) {
  const { dx, dy, r, theta } = toIslandPolar(x, y);
  const shoreR = getCircularShoreRadiusPx(theta);
  const distFromShorePx = shoreR - r;

  // Unit vector pointing radially INWARD (from sea onto beach toward island center)
  const invR = r > 1e-4 ? (1.0 / r) : 0.0;
  const nx = r > 1e-4 ? (-dx * invR) : 0.0;
  const ny = r > 1e-4 ? (-dy * invR) : -1.0;

  if (r <= R_CITY_APRON_EDGE) {
    return {
      zone: 'city',
      isSand: false,
      isWetSand: false,
      isOcean: false,
      radiusPx: r,
      theta,
      shoreRadiusPx: shoreR,
      distFromShorePx,
      waterDepthM: 0,
      shoreNormal: { nx, ny },
    };
  }

  if (distFromShorePx < 0) {
    const offPx = -distFromShorePx;
    const waterDepthM = offPx < 96
      ? (0.06 + (offPx / 96) * 0.44)
      : Math.min(2.4, 0.50 + ((offPx - 96) / 150) * 1.50);
    return {
      zone: offPx < 96 ? 'shallow_sea' : 'deep_sea',
      isSand: false,
      isWetSand: false,
      isOcean: true,
      radiusPx: r,
      theta,
      shoreRadiusPx: shoreR,
      distFromShorePx,
      waterDepthM,
      shoreNormal: { nx, ny },
    };
  }

  const isWetSand = distFromShorePx < 40;
  return {
    zone: isWetSand ? 'wet_sand' : 'dry_sand',
    isSand: true,
    isWetSand,
    isOcean: false,
    radiusPx: r,
    theta,
    shoreRadiusPx: shoreR,
    distFromShorePx,
    waterDepthM: 0,
    shoreNormal: { nx, ny },
  };
}

/**
 * Sculpted 360° circular beach & seabed height (meters):
 *   - City plate (`r <= R_CITY_APRON_EDGE`): `+0.095m`
 *   - Golden beach ring (`R_CITY_APRON_EDGE .. shoreR`): gentle sunlit dune berm sloping smoothly down to `-0.06m` swash line
 *   - Submerged 360° seabed (`r > shoreR`): drops cleanly below wave troughs (`-0.08m -> -1.75m`)
 */
export function sampleCircularBeachHeightM(xPx, yPx) {
  const c = sampleCircularIslandCoastAt(xPx, yPx);
  if (c.zone === 'city') return 0.095;

  if (c.distFromShorePx < 0) {
    const offM = -c.distFromShorePx / ISLAND_PX_PER_M;
    const slope = -0.06 - Math.min(1.68, offM * 0.28);
    const sandbar = 0.05 * Math.exp(-Math.pow((offM - 7.5) / 2.6, 2));
    return Math.min(-0.08, slope + sandbar);
  }

  const inM = c.distFromShorePx / ISLAND_PX_PER_M;
  const t = clamp(inM / 4.5, 0, 1);
  const foreshore = -0.06 + 0.34 * Math.pow(t, 0.80);

  const distToCityM = Math.max(0, c.radiusPx - R_CITY_APRON_EDGE) / ISLAND_PX_PER_M;
  const cityBlend = smoothstep(0.0, 2.4, distToCityM);

  const xM = xPx / ISLAND_PX_PER_M;
  const zM = yPx / ISLAND_PX_PER_M;
  const duneEnv = smoothstep(2.0, 5.2, inM) * cityBlend;
  const dunes = (
    0.14 * Math.sin(c.theta * 9.0 + c.radiusPx * 0.008) +
    0.08 * Math.cos(xM * 0.33 - zM * 0.27)
  ) * duneEnv;

  const rawBeach = foreshore + dunes;
  return 0.095 * (1 - cityBlend) + rawBeach * cityBlend;
}

/**
 * Returns true if `(x, y)` lies on any of the 8 radial avenues or 4 concentric ring roads.
 */
export function isPointOnCircularIslandRoad(x, y, pad = 0) {
  const { dx, dy, r } = toIslandPolar(x, y);
  if (r > R_COASTAL_PROMENADE + RING_ROAD_HALF_W_PX + pad) return false;

  // Check 4 concentric ring boulevards
  for (let i = 0; i < RING_ROADS.length; i++) {
    const rr = RING_ROADS[i];
    if (Math.abs(r - rr.radiusPx) <= rr.halfWidthPx + pad) return true;
  }

  // Check 8 radial avenues (angles k * PI / 4) starting outside central spire footprint (r >= 380)
  if (r >= 360 && r <= R_COASTAL_PROMENADE + 48) {
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 4; // 0, 45°, 90°, 135° (covers both + and - directions!)
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      const perpDist = Math.abs(dx * nx + dy * ny);
      if (perpDist <= RADIAL_ROAD_HALF_W_PX + pad) return true;
    }
  }
  return false;
}

/**
 * Resolves human-readable concentric zone name for `(x, y)`.
 */
export function resolveCircularDistrictNameAt(x, y) {
  const { r } = toIslandPolar(x, y);
  if (r <= 580) return '岛心禁区 · 万层通天金库巨塔';
  if (r <= R_RING_ROAD_INNER) return '核心内环 · 财阀摩天护卫塔群 (T4-T5)';
  if (r <= R_RING_ROAD_MID) return '黄金二环 · 钢筋金融银行区 (T3)';
  if (r <= R_RING_ROAD_OUTER) return '星光三环 · 霓虹商业洋楼区 (T2)';
  if (r <= R_CITY_APRON_EDGE) return '外环海岸 · 滨海脆皮街铺圈 (T1)';
  if (r <= R_SHORE_BASE + 50) return '外围黄金沙滩 · 椰林海岸线';
  return '外围蔚蓝海洋 · 黄金湾浅海';
}

// ==================== RADIAL CONCENTRIC BUILDING SYNTHESIZER ====================

const RING1_SHOPS = [
  { sign: '黄金浪板冲浪铺', blade: '冲浪', shStyle: 'nanjing_artdeco', archType: 'coastal_shophouse', floors: 2, w: 196, d: 158, signBg: '#0C4A6E', signFg: '#38BDF8', interiorType: 'convenience' },
  { sign: '椰风冰镇汽水摊', blade: '冷饮', shStyle: 'shikumen', archType: 'coastal_shophouse', floors: 3, w: 188, d: 154, signBg: '#065F46', signFg: '#FEF08A', interiorType: 'convenience' },
  { sign: '海湾炭烤大鱿鱼', blade: '烧烤', shStyle: 'nanjing_artdeco', archType: 'corner_cafe', floors: 2, w: 204, d: 162, signBg: '#7C2D12', signFg: '#FDE047', interiorType: 'bbq_restaurant' },
  { sign: '晴空沙滩24H店', blade: '24H', shStyle: 'nanjing_artdeco', archType: 'coastal_shophouse', floors: 2, w: 192, d: 154, signBg: '#14532D', signFg: '#BBF7D0', interiorType: 'convenience' },
  { sign: '珊瑚海鲜生煎铺', blade: '生煎', shStyle: 'yuyuan', archType: 'coastal_shophouse', floors: 3, w: 198, d: 158, signBg: '#7F1D1D', signFg: '#FEF08A', interiorType: 'bbq_restaurant' },
  { sign: '海风黑胶咖啡屋', blade: '珈琲', shStyle: 'nanjing_corner', archType: 'corner_cafe', floors: 3, w: 204, d: 164, signBg: '#3B0764', signFg: '#F472B6', interiorType: 'cafe_florist' },
  { sign: '浪花贝壳纪念品', blade: '伴手', shStyle: 'yuyuan', archType: 'coastal_shophouse', floors: 2, w: 190, d: 152, signBg: '#451A03', signFg: '#FDE047', interiorType: 'bookstore_shop' },
  { sign: '金沙闪送补给站', blade: '闪送', shStyle: 'nanjing_artdeco', archType: 'corner_cafe', floors: 3, w: 200, d: 160, signBg: '#431407', signFg: '#FDBA74', interiorType: 'rider_metro_hub' },
];

const RING2_ARCADES = [
  { sign: '云海新村一号楼', blade: '公寓', shStyle: 'shikumen', archType: 'east_asian_apartment', floors: 5, w: 214, d: 166, signBg: '#1E3A5F', signFg: '#E2E8F0', interiorType: 'convenience' },
  { sign: '星光霓虹大百货', blade: '百货', shStyle: 'nanjing_corner', archType: 'corner_dept_store', floors: 4, w: 224, d: 174, hasCornerDrum: true, signBg: '#7F1D1D', signFg: '#FEF08A', interiorType: 'bookstore_shop' },
  { sign: '金湾海景居民楼', blade: '住宅', shStyle: 'nanjing_artdeco', archType: 'east_asian_apartment', floors: 4, w: 208, d: 162, signBg: '#065F46', signFg: '#FEF08A', interiorType: 'cafe_florist' },
  { sign: '翡翠海鲜大酒楼', blade: '酒楼', shStyle: 'yuyuan', archType: 'coastal_shophouse', floors: 3, w: 218, d: 168, roofStyle: 'mansard', signBg: '#451A03', signFg: '#FDE047', interiorType: 'bbq_restaurant' },
  { sign: '星港老街公寓楼', blade: '雅居', shStyle: 'shikumen', archType: 'east_asian_apartment', floors: 5, w: 216, d: 166, signBg: '#334155', signFg: '#F8FAFC', interiorType: 'arcade_vinyl_studio' },
  { sign: '天星摩登钟表行', blade: '钟表', shStyle: 'nanjing_corner', archType: 'corner_dept_store', floors: 4, w: 222, d: 172, hasCornerDrum: true, signBg: '#1E293B', signFg: '#FACC15', interiorType: 'bank_auction' },
];

const RING3_HIGHRISES = [
  { sign: '黄金湾万国金库行', blade: '金库', shStyle: 'bund_classic', archType: 'artdeco_bank_tower', floors: 6, w: 244, d: 186, signBg: '#0F172A', signFg: '#FACC15', interiorType: 'bank_auction' },
  { sign: '天穹跨国投行大厦', blade: '投行', shStyle: 'pudong_modern', archType: 'setback_glass_tower', floors: 6, w: 248, d: 188, signBg: '#0C4A6E', signFg: '#38BDF8', interiorType: 'bank_auction' },
  { sign: '云湾天悦高层公寓', blade: '华府', shStyle: 'nanjing_artdeco', archType: 'east_asian_apartment', floors: 5, w: 232, d: 178, signBg: '#1E293B', signFg: '#FDE047', interiorType: 'hotel_banquet' },
  { sign: '苏氏重工能源大厦', blade: '重工', shStyle: 'pudong_modern', archType: 'setback_glass_tower', floors: 6, w: 246, d: 186, signBg: '#451A03', signFg: '#FACC15', interiorType: 'mecha_lab' },
];

let _cachedRadialBuildings = null;

/**
 * Generates 72 non-overlapping concentric radial buildings across Rings 1, 2, and 3:
 *   - Ring 1 (Outer, R=2500, T1, 2-3F): 32 coastal shophouses & chamfered corner cafes
 *   - Ring 2 (Middle, R=1955, T2, 3-5F): 24 East Asian apartments, chamfered dept stores & arcades
 *   - Ring 3 (Inner, R=1405, T3, 5-6F): 16 stepped glass towers, Art-Deco banks & tall residences
 * Every lot keeps generous clearance from all 8 radial avenues and 4 ring boulevards!
 */
export function buildCircularRadialBuildings() {
  if (_cachedRadialBuildings) return _cachedRadialBuildings;

  const list = [];
  const ringConfigs = [
    { ringIdx: 1, radiusPx: R_BLDG_RING_1, perSector: 4, w: 204, d: 164, floors: 2, tier: 1, pool: RING1_SHOPS },
    { ringIdx: 2, radiusPx: R_BLDG_RING_2, perSector: 3, w: 224, d: 174, floors: 4, tier: 2, pool: RING2_ARCADES },
    { ringIdx: 3, radiusPx: R_BLDG_RING_3, perSector: 2, w: 248, d: 188, floors: 6, tier: 3, pool: RING3_HIGHRISES },
  ];

  const sectorSpan = (Math.PI * 2) / RADIAL_AVENUE_COUNT; // 45° (0.7854 rad)

  for (const cfg of ringConfigs) {
    // Safe angular margin so corners of width/depth boxes never touch the 168px radial avenues!
    const boxDiagHalf = Math.hypot(cfg.w, cfg.d) * 0.5;
    const roadClearAng = Math.asin(clamp((RADIAL_ROAD_HALF_W_PX + boxDiagHalf + 26) / cfg.radiusPx, 0.05, 0.42));
    const usableSpan = Math.max(0.08, sectorSpan - roadClearAng * 2);

    for (let sec = 0; sec < RADIAL_AVENUE_COUNT; sec++) {
      const secStart = sec * sectorSpan + roadClearAng;
      for (let slot = 0; slot < cfg.perSector; slot++) {
        const u = cfg.perSector === 1 ? 0.5 : (slot / (cfg.perSector - 1));
        const theta = secStart + u * usableSpan;
        const rJitter = ((sec + slot) % 2 === 0 ? -16 : 16);
        const r = cfg.radiusPx + rJitter;
        const cx = Math.round(ISLAND_CENTER_X + Math.cos(theta) * r);
        const cy = Math.round(ISLAND_CENTER_Y + Math.sin(theta) * r);

        const tpl = cfg.pool[(sec * 5 + slot * 3 + cfg.ringIdx * 2) % cfg.pool.length];
        const bw = tpl.w || cfg.w;
        const bd = tpl.d || cfg.d;

        // Double-check minimum spacing against already placed buildings
        let overlaps = false;
        for (let e = 0; e < list.length; e++) {
          const other = list[e];
          const ox = other.x + other.w * 0.5;
          const oy = other.y + other.d * 0.5;
          if (Math.abs(cx - ox) < (bw + other.w) * 0.5 + 22 && Math.abs(cy - oy) < (bd + other.d) * 0.5 + 22) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) continue;

        list.push({
          ...tpl,
          id: `island_r${cfg.ringIdx}_s${sec}_${slot}`,
          x: Math.round(cx - bw * 0.5),
          y: Math.round(cy - bd * 0.5),
          w: bw,
          d: bd,
          doorW: 76,
          floors: tpl.floors || cfg.floors,
          archType: tpl.archType || 'coastal_shophouse',
          ringIndex: cfg.ringIdx,
          forcedHardnessTier: cfg.tier,
          radialDistPx: Math.round(r),
          enterable: false, // Pure destruction sandbox: solid crisp exterior colliders for effortless 1-finger smashing!
        });
      }
    }
  }

  _cachedRadialBuildings = list;
  return list;
}

/**
 * 8 Inner Ring 4 Radial Guardian Modular Skyscrapers (`R = 845 px`, centered in each 45° sector, facing outward)
 * + 1 Monumental Center 10,000-Floor Citadel Spire at `(3840, 3840)`!
 */
export function getCircularProceduralTowerRecipes() {
  const sectorSpan = (Math.PI * 2) / RADIAL_AVENUE_COUNT;
  const guardianArchetypes = [
    {
      suffix: 'east_clock',
      title: '东翼 · 装饰艺术双尖金钟塔',
      towerSilhouette: 'artdeco_tiered',
      hardnessTier: 4,
      podiumPool: ['Mod_Mega_Podium_VaultBank'],
      shaftPool: ['Mod_Mega_Shaft_ArtDecoFluted'],
      specialBelts: ['Mod_Mega_Belt_GoldVault'],
      crownAsset: 'Mod_Mega_Crown_ArtDecoTwinSpire',
      minSlices: 7,
      maxSlices: 8,
    },
    {
      suffix: 'se_helipad',
      title: '东南 · 退台空中花园写字楼',
      towerSilhouette: 'stepped_glass',
      hardnessTier: 4,
      podiumPool: ['Mod_Mega_Podium_NeonMall'],
      shaftPool: ['Mod_Mega_Shaft_SteppedGlass'],
      specialBelts: ['Mod_Mega_Belt_SkyTerrace', 'Mod_Mega_Belt_GoldVault'],
      crownAsset: 'Mod_Mega_Crown_TwinHornHelipad',
      minSlices: 7,
      maxSlices: 9,
    },
    {
      suffix: 'south_twin',
      title: '南翼 · 双子连廊钻石金库塔',
      towerSilhouette: 'twin_skybridge',
      hardnessTier: 4,
      podiumPool: ['Mod_Mega_Podium_VaultBank'],
      shaftPool: ['Mod_Mega_Shaft_TwinSkybridge'],
      specialBelts: ['Mod_Mega_Belt_GoldVault'],
      forceTwinSkybridge: true,
      crownAsset: 'Mod_Mega_Crown_TwinHornHelipad',
      minSlices: 7,
      maxSlices: 8,
    },
    {
      suffix: 'sw_astrolabe',
      title: '西南 · 退台星耀金融中心',
      towerSilhouette: 'stepped_glass',
      hardnessTier: 4,
      podiumPool: ['Mod_Mega_Podium_DynastyHall'],
      shaftPool: ['Mod_Mega_Shaft_SteppedGlass', 'Mod_Mega_Shaft_DiamondGlass'],
      specialBelts: ['Mod_Mega_Belt_SkyTerrace', 'Mod_Mega_Belt_GoldVault'],
      crownAsset: 'Mod_Mega_Crown_ArtDecoTwinSpire',
      minSlices: 8,
      maxSlices: 9,
    },
    {
      suffix: 'west_railgun',
      title: '西翼 · 重工电磁退台巨塔',
      towerSilhouette: 'stepped_glass',
      hardnessTier: 5,
      podiumPool: ['Mod_Mega_Podium_MechaBunker'],
      shaftPool: ['Mod_Mega_Shaft_DiamondGlass'],
      specialBelts: ['Mod_Mega_Belt_SkyTerrace', 'Mod_Mega_Belt_ShieldCore'],
      crownAsset: 'Mod_Mega_Crown_MechaRailgun',
      minSlices: 8,
      maxSlices: 10,
    },
    {
      suffix: 'nw_skybridge',
      title: '西北 · 天穹双子连廊高塔',
      towerSilhouette: 'twin_skybridge',
      hardnessTier: 5,
      podiumPool: ['Mod_Mega_Podium_DynastyHall'],
      shaftPool: ['Mod_Mega_Shaft_TwinSkybridge'],
      specialBelts: ['Mod_Mega_Belt_GoldVault', 'Mod_Mega_Belt_ShieldCore'],
      forceTwinSkybridge: true,
      crownAsset: 'Mod_Mega_Crown_GothicClock',
      minSlices: 8,
      maxSlices: 10,
    },
    {
      suffix: 'north_railgun',
      title: '北翼 · 苏氏装饰艺术金融塔',
      towerSilhouette: 'artdeco_tiered',
      hardnessTier: 5,
      podiumPool: ['Mod_Mega_Podium_MechaBunker'],
      shaftPool: ['Mod_Mega_Shaft_ArtDecoFluted'],
      specialBelts: ['Mod_Mega_Belt_ShieldCore', 'Mod_Mega_Belt_GoldVault'],
      crownAsset: 'Mod_Mega_Crown_ArtDecoTwinSpire',
      minSlices: 9,
      maxSlices: 11,
    },
    {
      suffix: 'ne_astrolabe',
      title: '东北 · 皇冠金库星盘巨塔',
      towerSilhouette: 'stepped_glass',
      hardnessTier: 5,
      podiumPool: ['Mod_Mega_Podium_VaultBank'],
      shaftPool: ['Mod_Mega_Shaft_SteppedGlass', 'Mod_Mega_Shaft_DiamondGlass'],
      specialBelts: ['Mod_Mega_Belt_SkyTerrace', 'Mod_Mega_Belt_GoldVault'],
      crownAsset: 'Mod_Mega_Crown_HoloAstrolabe',
      minSlices: 9,
      maxSlices: 11,
    },
  ];

  const recipes = guardianArchetypes.map((arch, idx) => {
    const theta = (idx + 0.5) * sectorSpan;
    const x = Math.round(ISLAND_CENTER_X + Math.cos(theta) * R_GUARDIAN_TOWERS);
    const y = Math.round(ISLAND_CENTER_Y + Math.sin(theta) * R_GUARDIAN_TOWERS);
    return {
      id: `yh_ring4_${arch.suffix}`,
      title: arch.title,
      district: '核心内环 · 财阀摩天护卫群',
      towerSilhouette: arch.towerSilhouette || 'stepped_glass',
      x,
      y,
      colW: 224,
      colH: 224,
      scale: 1.02,
      rotationY: -theta + Math.PI * 0.5,
      hardnessTier: arch.hardnessTier,
      podiumPool: arch.podiumPool,
      shaftPool: arch.shaftPool,
      specialBelts: arch.specialBelts,
      forceTwinSkybridge: Boolean(arch.forceTwinSkybridge),
      crownAsset: arch.crownAsset,
      minSlices: arch.minSlices,
      maxSlices: arch.maxSlices,
      isCentralTenThousandSpire: false,
    };
  });

  // Exact Island Center (3840, 3840): THE 10,000-FLOOR CENTRAL CITADEL SPIRE!
  recipes.push({
    id: 'yh_center_10000_spire',
    title: '云海天穹 · 万层通天金库巨塔',
    district: '岛心终极圣殿',
    x: ISLAND_CENTER_X,
    y: ISLAND_CENTER_Y,
    colW: 332,
    colH: 332,
    scale: 1.44,
    rotationY: 0.0,
    hardnessTier: 6,
    hasSkywalkRing: true,
    skywalkScale: 1.48,
    isCentralTenThousandSpire: true,
    logicalTotalFloors: 10000,
    activePhysicalWindowSlices: 18,
    podiumPool: ['Mod_Mega_Podium_VaultBank'],
    shaftPool: ['Mod_Mega_Shaft_DiamondGlass', 'Mod_Mega_Shaft_ArtDecoFluted', 'Mod_Mega_Shaft_TwinSkybridge'],
    specialBelts: ['Mod_Mega_Belt_GoldVault', 'Mod_Mega_Belt_ShieldCore'],
    crownAsset: 'Mod_Mega_Crown_HoloAstrolabe',
    minSlices: 18,
    maxSlices: 18,
  });

  return recipes;
}

/**
 * Parked drivable vehicles distributed along the Outer Coastal Promenade & Inner Ring Boulevards
 * (including one right next to the South Beach player spawn for instant 1-finger auto-mount!).
 */
export function buildCircularIslandMounts() {
  const mounts = [
    // Right beside South Beach spawn so player can hop on with 1 finger anytime
    { kind: 'flash_scooter', x: ISLAND_CENTER_X - 140, y: ISLAND_CENTER_Y + R_COASTAL_PROMENADE + 30 },
    { kind: 'flame_chopper', x: ISLAND_CENTER_X + 185, y: ISLAND_CENTER_Y + R_COASTAL_PROMENADE - 10 },
  ];
  for (let k = 0; k < 6; k++) {
    const ang = (k / 6) * Math.PI * 2 + 0.35;
    const r = k % 2 === 0 ? R_RING_ROAD_OUTER : R_RING_ROAD_MID;
    mounts.push({
      kind: k % 2 === 0 ? 'flash_scooter' : 'flame_chopper',
      x: Math.round(ISLAND_CENTER_X + Math.cos(ang) * r),
      y: Math.round(ISLAND_CENTER_Y + Math.sin(ang) * r),
    });
  }
  return mounts;
}
