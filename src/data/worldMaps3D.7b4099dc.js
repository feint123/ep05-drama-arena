/**
 * worldMaps3D — V30 三大爆款短剧独立无缝多街区超大世界（5120×3584 = 160m×112m，160列×112行 @ 32px）
 *
 * V30 全面升级：
 * 1. 地图面积由 120m×84m 扩展至 160m×112m（5120×3584），每部短剧涵盖 6 大立体主题分区与 12 栋可推门进入的精细 3D 建筑；
 * 2. 新增 3D 立体高台、山头洞府与剧情专属地标 (elevatedPlateaus3D)：
 *    - 都市剧：东北高空【财阀天台停机坪 + 3D 旋转螺旋桨直升机】（契合第4集天台逼宫剧情）；
 *    - 修仙剧：三大 3D 仙峰高台 + 可步入山头洞府（【紫霄藏剑洞府】、【太虚丹火洞府】、【九霄雷劫仙窟】）+ 3D 飞瀑直泻深潭；
 *    - 怪谈剧：东南【404 末班地铁高架月台 + 3D 诡异末班列车】（契合第4集末班地铁规则剧情）；
 * 3. 新增全场景 3D 像素光追水池与灵泉河道 (waterPools3D)：酒店镜面喷泉池、翡翠湖心塘、山涧飞瀑深潭、九曲灵泉河、404 血月倒影池与猛兽护城河；
 * 4. 预设全地图 3D 坐骑停靠点 (initialMounts) 与神兵武器架补给点 (weaponSpawns)，15 集 × 3 幕共 45 场戏与真实 3D 场景严丝合缝！
 */

export const WORLD_W = 5120;
export const WORLD_H = 3584;

// ==================== 剧本一：都市繁华商业街区大地图 (160m × 112m) ====================
export const WORLD_URBAN = {
  id: 'world_urban_cbd',
  sceneId: 'ep01_dragon_king',
  name: '江城繁华商业与财阀天际大地图',
  base: 'grass',
  districts: [
    { id: 'nw_market', name: '西北街区 · 夜猫24H市井美食街', x0: 0, y0: 0, x1: 1664, y1: 1024, spawn: { x: 640, y: 520 } },
    { id: 'ne_hotel', name: '东北街区 · 盛世大酒店与镜面婚宴广场', x0: 2176, y0: 0, x1: 3840, y1: 1024, spawn: { x: 2880, y: 520 } },
    { id: 'ne_helipad', name: '远东高台 · 财阀总部天台停机坪', x0: 3840, y0: 0, x1: 5120, y1: 1024, spawn: { x: 4320, y: 520 } },
    { id: 'center_cross', name: '中央枢纽 · 时代霓虹双向四车道十字街口', x0: 1568, y0: 768, x1: 2304, y1: 1792, spawn: { x: 1920, y: 1216 } },
    { id: 'sw_park', name: '西南街区 · 翡翠湖滨生态公园与城铁站', x0: 0, y0: 1536, x1: 1664, y1: 3584, spawn: { x: 820, y: 2040 } },
    { id: 'se_finance', name: '东南街区 · 环球金融港与鎏金机甲决战广场', x0: 2176, y0: 1536, x1: 5120, y1: 3584, spawn: { x: 3480, y: 2120 } },
  ],
  // 160 cols x 112 rows @ 32px
  rects: [
    // North building setback plazas & broad urban sidewalks (rows 2..28)
    { c: 1, r: 2, w: 50, h: 26, t: 'sidewalk' },
    { c: 69, r: 2, w: 90, h: 26, t: 'sidewalk' },
    // Royal Hotel & Wedding Marble Courtyard in NE District
    { c: 71, r: 10, w: 46, h: 17, t: 'marble' },
    // Helipad Approach VIP Marble Forecourt (cols 120..158)
    { c: 120, r: 3, w: 38, h: 24, t: 'marble' },

    // Realistic East-West 4-Lane Main Boulevard across entire 160m width (rows 28..48 => y = 896..1536)
    { c: 0, r: 28, w: 160, h: 20, t: 'asphalt' },
    // Realistic North-South Cross Avenue (cols 52..68 => x = 1664..2176) + Flanking Sidewalks
    { c: 49, r: 0, w: 3, h: 112, t: 'sidewalk' },
    { c: 52, r: 0, w: 16, h: 112, t: 'asphalt' },
    { c: 68, r: 0, w: 3, h: 112, t: 'sidewalk' },
    // Secondary East VIP North-South Avenue (cols 117..121 => x = 3744..3872)
    { c: 117, r: 48, w: 4, h: 62, t: 'sidewalk' },

    // Landscaped Green Median Strips along East-West Main Boulevard (with intersection break!)
    { c: 3, r: 37, w: 44, h: 2, t: 'grass' },
    { c: 73, r: 37, w: 42, h: 2, t: 'grass' },
    { c: 122, r: 37, w: 34, h: 2, t: 'grass' },

    // South Sidewalks along Main Boulevard (rows 48..53)
    { c: 1, r: 48, w: 48, h: 5, t: 'sidewalk' },
    { c: 71, r: 48, w: 88, h: 5, t: 'sidewalk' },

    // South-West Emerald Lake Park & Metro Cafe Plaza (rows 53..109, cols 2..48)
    { c: 2, r: 53, w: 47, h: 15, t: 'sidewalk' },
    { c: 3, r: 68, w: 45, h: 40, t: 'grass' },
    { c: 21, r: 68, w: 8, h: 40, t: 'stone_plaza' },

    // South-East Global Finance, Auction & Gilded Mecha VIP Arena (rows 53..109, cols 71..158)
    { c: 71, r: 53, w: 87, h: 54, t: 'marble' },
    { c: 84, r: 72, w: 26, h: 12, t: 'grass' },
    { c: 126, r: 58, w: 26, h: 22, t: 'carpet' },
  ],
  grassZones: [
    { c: 3, r: 37, w: 44, h: 2, dense: true },
    { c: 73, r: 37, w: 42, h: 2, dense: true },
    { c: 122, r: 37, w: 34, h: 2, dense: true },
    { c: 4, r: 70, w: 15, h: 34, dense: true },
    { c: 31, r: 70, w: 16, h: 34, dense: true },
    { c: 84, r: 72, w: 26, h: 12, dense: true },
  ],
  // 3D Pixel Ray-Traced Water Pools, Park Rockeries & Reflecting Basins!
  waterPools3D: [
    { id: 'urb_pool_hotel', x: 2720, y: 656, w: 416, h: 160, depthM: 0.85, style: 'urban_mirror' },
    {
      id: 'urb_pool_park',
      x: 352, y: 2368, w: 896, h: 512, depthM: 1.25,
      style: 'park_pond',
      waterfallImpact: { x: 800, y: 2394 },
    },
    { id: 'urb_pool_finance', x: 2560, y: 2784, w: 896, h: 352, depthM: 0.95, style: 'urban_mirror' },
  ],
  waterfalls3D: [
    {
      id: 'urb_wf_emerald_park',
      x: 800,
      y: 2368,
      widthPx: 128,
      heightPx: 84,
      style: 'park_pond',
      buildRockery: true,
    },
  ],
  // 3D Elevated Rooftop Helipad Terrace + Parked 3D Executive Helicopter (for urban_ep04!)
  elevatedPlateaus3D: [
    {
      id: 'urb_helipad_terrace',
      x: 3968,
      y: 128,
      w: 992,
      h: 544,
      heightPx: 68,
      style: 'urban_helipad',
      cliffColor: '#334155',
      topColor: '#475569',
      helipad: true,
      helicopterOffset: { relX: 736, relY: 208 },
      stairs: [
        { side: 'south', offsetPx: 0.36, widthPx: 224, lengthPx: 176 },
      ],
    },
  ],
  // 12 All-Enterable 3D Urban Buildings across all districts!
  buildings: [
    // NW Commercial & Night Market Row
    { id: 'urb_b1', x: 96, y: 96, w: 320, d: 192, floors: 2, wall: '#E2D4B7', sideWall: '#A89674', trim: '#0284C7', roof: '#334155', awning: '#0284C7', sign: '夜猫24H小卖铺', blade: '便利', signBg: '#0C4A6E', signFg: '#38BDF8', shopType: 'convenience', interiorType: 'convenience', npcGreeting: '店老板：冰镇快乐水刚补货，随便逛！' },
    { id: 'urb_b2', x: 480, y: 96, w: 336, d: 192, floors: 3, wall: '#C28B70', sideWall: '#8C5C46', trim: '#7C2D12', roof: '#334155', awning: '#DC2626', sign: '老街串串烧烤', blade: '烧烤', signBg: '#7F1D1D', signFg: '#FDE047', shopType: 'bbq', interiorType: 'bbq_restaurant', npcGreeting: '烧烤师傅：滋滋冒油的羊肉串出炉咯！' },
    { id: 'urb_b3', x: 880, y: 96, w: 304, d: 192, floors: 2, wall: '#F3EAD8', sideWall: '#B8A287', trim: '#B45309', roof: '#334155', awning: '#EAB308', sign: '暴打鲜果奶茶', blade: '奶茶', signBg: '#713F12', signFg: '#FEF08A', shopType: 'milktea', interiorType: 'cafe_florist', npcGreeting: '奶茶店员：第二杯半价，二楼阳光花房随便坐！' },
    { id: 'urb_b4', x: 1248, y: 96, w: 320, d: 192, floors: 3, wall: '#D97757', sideWall: '#9A4832', trim: '#7C2D12', roof: '#475569', awning: '#EA580C', sign: '闪送骑手驿站', blade: '驿站', signBg: '#431407', signFg: '#FDBA74', interiorType: 'rider_metro_hub', npcGreeting: '站长：单王回来啦？换电柜满格，二楼调度屏刚更新！' },

    // NE Luxury Hotel & Royal Wedding Row
    { id: 'urb_b5', x: 2272, y: 96, w: 416, d: 208, floors: 4, wall: '#F1E4D3', sideWall: '#B8A287', trim: '#B45309', roof: '#7F1D1D', awning: '#B91C1C', sign: '苏氏盛世大酒店', blade: '酒楼', signBg: '#7F1D1D', signFg: '#FACC15', interiorType: 'hotel_banquet', npcGreeting: '大堂经理：贵宾您好，双梯水晶大宴会厅已备妥！' },
    { id: 'urb_b6', x: 2768, y: 96, w: 448, d: 208, floors: 3, wall: '#F5ECE0', sideWall: '#C2AD90', trim: '#991B1B', roof: '#881337', awning: '#E11D48', sign: '皇家水晶婚宴厅', blade: '婚宴', signBg: '#881337', signFg: '#FEF08A', interiorType: 'hotel_banquet', npcGreeting: '司仪：吉时已到，恭迎龙王殿下登台入席！' },
    { id: 'urb_b7', x: 3296, y: 96, w: 384, d: 192, floors: 3, wall: '#D8B4E2', sideWall: '#9370A3', trim: '#581C87', roof: '#1E1B4B', awning: '#7C3AED', sign: '至尊黑卡俱乐部', blade: 'VIP', signBg: '#3B0764', signFg: '#FDE047', interiorType: 'arcade_vinyl_studio', npcGreeting: '侍酒师：黑胶雪茄与霓虹电音私享廊仅对百夫长黑卡开放！' },

    // SW Park & Metro Cafe Row
    { id: 'urb_b8', x: 160, y: 1728, w: 368, d: 192, floors: 2, wall: '#D5E8D4', sideWall: '#97B896', trim: '#166534', roof: '#1E3A2F', awning: '#16A34A', sign: '翡翠湖畔茶咖馆', blade: '咖啡', signBg: '#064E3B', signFg: '#A7F3D0', interiorType: 'cafe_florist', npcGreeting: '咖啡师：手冲瑰夏配玻璃花房绿植，绝配！' },
    { id: 'urb_b9', x: 1024, y: 1728, w: 400, d: 192, floors: 2, wall: '#CBD5E1', sideWall: '#94A3B8', trim: '#0369A1', roof: '#0F172A', awning: '#0284C7', sign: '中心城铁站务厅', blade: '地铁', signBg: '#0C4A6E', signFg: '#38BDF8', interiorType: 'rider_metro_hub', npcGreeting: '站务员：1号线闸机全线准点运营中，二楼是城铁总控台！' },

    // SE Global Financial, Royal Auction & Gilded Mecha HQ District
    { id: 'urb_b10', x: 2336, y: 1728, w: 448, d: 208, floors: 4, wall: '#CBD5E1', sideWall: '#94A3B8', trim: '#1E3A8A', roof: '#0F172A', awning: '#1D4ED8', sign: '环球资本总银行', blade: '资本', signBg: '#0C4A6E', signFg: '#38BDF8', interiorType: 'bank_auction', npcGreeting: '行长：二楼旋转精钢金库门已为您解锁！' },
    { id: 'urb_b11', x: 3008, y: 1728, w: 448, d: 208, floors: 3, wall: '#E5D3B3', sideWall: '#B09B78', trim: '#92400E', roof: '#451A03', awning: '#D97706', sign: '金茂皇冠拍卖行', blade: '拍卖', signBg: '#78350F', signFg: '#FEF08A', interiorType: 'bank_auction', npcGreeting: '首席拍卖师：压轴拍品【传国龙印】正在展柜聚光灯下！' },
    { id: 'urb_b12', x: 4160, y: 1632, w: 512, d: 224, floors: 4, wall: '#E2E8F0', sideWall: '#94A3B8', trim: '#B45309', roof: '#1E1B4B', awning: '#D97706', sign: '苏氏财阀重工大厦', blade: '重工', signBg: '#451A03', signFg: '#FACC15', interiorType: 'mecha_lab', npcGreeting: '研发总监：一楼机甲动力舱与二楼超算核心刚完成充能测试！' },
  ],
  props: [
    // NW Night Market Street Props
    { kind: 'banquet', x: 560, y: 420, cloth: '#DC2626' },
    { kind: 'banquet', x: 740, y: 420, cloth: '#DC2626' },
    { kind: 'scooter', x: 340, y: 450, color: '#FACC15', deliveryBox: true },
    { kind: 'scooter', x: 1320, y: 440, color: '#FACC15', deliveryBox: true },
    { kind: 'bicycle', x: 220, y: 830, color: '#38BDF8' },
    { kind: 'bicycle', x: 280, y: 830, color: '#22C55E' },
    { kind: 'bicycle', x: 340, y: 830, color: '#FACC15' },
    { kind: 'vending', x: 440, y: 340, color: '#0284C7' },
    { kind: 'vending', x: 1200, y: 340, color: '#E11D48' },
    { kind: 'streetlamp', x: 320, y: 848 },
    { kind: 'streetlamp', x: 960, y: 848 },
    { kind: 'streetlamp', x: 1500, y: 848 },
    { kind: 'hydrant', x: 780, y: 848 },

    // NE Royal Hotel Wedding Courtyard & Helipad Forecourt Props
    { kind: 'banquet', x: 2480, y: 460, cloth: '#E11D48' },
    { kind: 'banquet', x: 3320, y: 460, cloth: '#E11D48' },
    { kind: 'champagne', x: 2928, y: 460 },
    { kind: 'car', x: 2380, y: 740, color: '#0F172A' },
    { kind: 'car', x: 3460, y: 740, color: '#DC2626' },
    { kind: 'car', x: 4780, y: 810, color: '#FACC15', isTaxi: true },
    { kind: 'streetlamp', x: 2420, y: 848 },
    { kind: 'streetlamp', x: 3180, y: 848 },
    { kind: 'streetlamp', x: 4060, y: 848 },

    // SW Emerald Lake Park Props
    { kind: 'tree', x: 220, y: 2440 },
    { kind: 'tree', x: 220, y: 2920, sakura: true },
    { kind: 'tree', x: 1420, y: 2440, sakura: true },
    { kind: 'tree', x: 1420, y: 2920 },
    { kind: 'bush', x: 480, y: 2240 },
    { kind: 'bush', x: 1120, y: 2240 },
    { kind: 'streetlamp', x: 640, y: 1590 },
    { kind: 'streetlamp', x: 1280, y: 1590 },

    // SE Global Finance & Gilded Mecha Arena Props
    { kind: 'car', x: 2440, y: 2140, color: '#1E293B' },
    { kind: 'car', x: 3680, y: 2140, color: '#EAB308' },
    { kind: 'champagne', x: 4416, y: 2140 },
    { kind: 'banquet', x: 4180, y: 2240, cloth: '#B91C1C' },
    { kind: 'banquet', x: 4650, y: 2240, cloth: '#B91C1C' },
    { kind: 'tree', x: 2420, y: 3200 },
    { kind: 'tree', x: 3640, y: 3200 },
    { kind: 'streetlamp', x: 2520, y: 1590 },
    { kind: 'streetlamp', x: 3320, y: 1590 },
    { kind: 'streetlamp', x: 4320, y: 1590 },
  ],
  infrastructure3D: [
    { kind: 'traffic_gantry', x: 1616, y: 840, yaw: 0 },
    { kind: 'traffic_gantry', x: 2224, y: 1580, yaw: Math.PI },
    { kind: 'traffic_gantry', x: 1560, y: 1580, yaw: Math.PI * 0.5 },
    { kind: 'traffic_gantry', x: 2280, y: 840, yaw: -Math.PI * 0.5 },
    { kind: 'bus_shelter', x: 1120, y: 844 },
    { kind: 'bus_shelter', x: 2820, y: 1588 },
    { kind: 'arched_bridge', x: 800, y: 2624, wM: 4.8, dM: 16.5, style: 'jade', rotate90: true },
    { kind: 'bench_bin', x: 580, y: 2180 },
    { kind: 'bench_bin', x: 1020, y: 2180 },
    { kind: 'bench_bin', x: 3000, y: 2660 },
    { kind: 'grand_archway', x: 2928, y: 560, spanM: 7.8, label: '盛世豪门婚宴' },
    { kind: 'grand_archway', x: 4416, y: 1980, spanM: 8.2, label: '苏氏财阀重工' },
  ],
  // Parked Rideable 3D Mounts in the Open World!
  initialMounts: [
    { kind: 'flash_scooter', x: 820, y: 560 },
    { kind: 'flame_chopper', x: 2360, y: 560 },
    { kind: 'flash_scooter', x: 1760, y: 1320 },
    { kind: 'flame_chopper', x: 3920, y: 820 },
    { kind: 'flame_chopper', x: 4040, y: 2220 },
  ],
  // World Weapon Supply Racks / Drop Pedestals!
  weaponSpawns: [
    { weaponId: 'dragon_blade', x: 2928, y: 390 },
    { weaponId: 'smg_dual', x: 1460, y: 560 },
    { weaponId: 'gatling_gold', x: 4464, y: 380 },
    { weaponId: 'grenade_launcher', x: 3240, y: 2120 },
  ],
  lights: [
    { x: 680, y: 520, r: 360, color: '#FEF08A', intensity: 0.84 },
    { x: 1920, y: 1216, r: 400, color: '#38BDF8', intensity: 0.88 },
    { x: 2928, y: 520, r: 380, color: '#FACC15', intensity: 0.92 },
    { x: 4464, y: 400, r: 380, color: '#38BDF8', intensity: 0.88 },
    { x: 4416, y: 2260, r: 420, color: '#FB7185', intensity: 0.90 },
  ],
  pedestrianNetwork: {
    hLanes: [380, 540, 820, 1610, 1980, 2140, 3260],
    vLanes: [1612, 2228, 800, 1480, 3120, 3808],
  },
  // 5 Urban Episodes × 3 Acts = 15 Plot-Matched 3D Venues!
  episodeStages: {
    urban_ep01: {
      name: '江城大地图 · 闪送美食街至盛世皇家婚宴厅',
      zones: [
        { name: '一幕 · 闪送骑手驿站与夜猫美食街', x: 960, y: 540 },
        { name: '二幕 · 盛世大酒店迎宾豪车走廊', x: 2420, y: 560 },
        { name: '三幕 · 皇家水晶婚宴厅镜面池主舞台', x: 2928, y: 490 },
      ],
    },
    urban_ep02: {
      name: '江城大地图 · 暴雨夜霓虹十字街口至环球集团广场',
      zones: [
        { name: '一幕 · 暴雨夜西街非机动车道突围', x: 880, y: 1180 },
        { name: '二幕 · 时代霓虹双向四车道十字车阵', x: 1920, y: 1216 },
        { name: '三幕 · 环球资本总银行礼宾广场', x: 2620, y: 2120 },
      ],
    },
    urban_ep03: {
      name: '江城大地图 · 五星盛世大酒店与至尊黑卡俱乐部',
      zones: [
        { name: '一幕 · 苏氏盛世大酒店镜面喷泉前庭', x: 2520, y: 540 },
        { name: '二幕 · 皇家宴会中庭香槟塔长廊', x: 2960, y: 510 },
        { name: '三幕 · 至尊黑卡俱乐部总裁电梯厅前', x: 3480, y: 520 },
      ],
    },
    urban_ep04: {
      name: '江城大地图 · 财阀天台停机坪与武装直升机坪',
      zones: [
        { name: '一幕 · 财阀高台VIP迎宾前坪', x: 3920, y: 820 },
        { name: '二幕 · 天台停机坪汉白玉登云阶', x: 4416, y: 760 },
        { name: '三幕 · 财阀天台停机坪直升机决战区', x: 4360, y: 420 },
      ],
    },
    urban_ep05: {
      name: '江城大地图 · 金茂皇冠拍卖行与鎏金机甲决战坛',
      zones: [
        { name: '一幕 · 金茂皇冠拍卖行外围防线', x: 3240, y: 2140 },
        { name: '二幕 · 苏氏重工鎏金红毯迎宾大道', x: 3920, y: 2240 },
        { name: '三幕 · 苏氏财阀重工大厦机甲主擂台', x: 4416, y: 2280 },
      ],
    },
  },
};

// ==================== 剧本二：青云九霄仙宗大地图 (160m × 112m) ====================
export const WORLD_XIANXIA = {
  id: 'world_xianxia_sect',
  sceneId: 'ep02_cultivation_sys',
  name: '青云九霄群峰洞府仙宗大地图',
  base: 'grass',
  districts: [
    { id: 'nw_alchemy', name: '西北丹霞峰 · 太虚丹火洞府与百草灵泉园', x0: 0, y0: 0, x1: 1472, y1: 1664, spawn: { x: 640, y: 1120 } },
    { id: 'center_bagua', name: '中央仙境 · 太极八卦护宗演武仙岛', x0: 1632, y0: 0, x1: 2496, y1: 3584, spawn: { x: 2064, y: 1560 } },
    { id: 'ne_palace', name: '东北紫金庭 · 九重掌门大殿与藏经阁', x0: 2656, y0: 0, x1: 3808, y1: 1664, spawn: { x: 3180, y: 780 } },
    { id: 'ne_sword_peak', name: '极东天剑峰 · 紫霄藏剑洞府与飞瀑剑潭', x0: 3808, y0: 0, x1: 5120, y1: 1664, spawn: { x: 4320, y: 1180 } },
    { id: 'sw_gate', name: '西南山门 · 青云迎仙玉阶与奇珍百宝斋', x0: 0, y0: 1824, x1: 1472, y1: 3584, spawn: { x: 760, y: 2480 } },
    { id: 'se_beast_peak', name: '东南镇妖渊 · 锁妖灵潭与九霄雷劫仙窟', x0: 2656, y0: 1824, x1: 5120, y1: 3584, spawn: { x: 3260, y: 2320 } },
  ],
  rects: [
    // NW Alchemy Valley & Hundred-Herb Terrace
    { c: 2, r: 28, w: 42, h: 22, t: 'jade_plaza' },
    { c: 29, r: 4, w: 15, h: 24, t: 'wood_deck' },

    // Central Grand Bagua Immortal Martial Island (cols 51..78 => x = 1632..2496)
    { c: 51, r: 3, w: 27, h: 106, t: 'bagua_plaza' },

    // NE Nine-Tier Sect Master Palace & Scripture Library Terrace
    { c: 84, r: 3, w: 35, h: 32, t: 'jade_plaza' },
    { c: 86, r: 36, w: 32, h: 14, t: 'bagua_plaza' },
    // Far-East Sword Peak Foot Plaza & Plunge Pool Terrace (cols 119..158)
    { c: 119, r: 28, w: 38, h: 22, t: 'stone_plaza' },

    // SW Mountain Gate & Welcoming Jade Terrace
    { c: 3, r: 58, w: 41, h: 34, t: 'jade_plaza' },
    { c: 10, r: 93, w: 28, h: 15, t: 'stone_plaza' },

    // SE Mythical Beast Sanctuary & Tribulation Peak Foot Terrace
    { c: 84, r: 58, w: 73, h: 48, t: 'stone_plaza' },
  ],
  grassZones: [
    { c: 3, r: 44, w: 16, h: 7, dense: true },
    { c: 85, r: 44, w: 14, h: 7, dense: true },
    { c: 3, r: 94, w: 8, h: 14, dense: true },
    { c: 38, r: 94, w: 7, h: 14, dense: true },
    { c: 85, r: 92, w: 32, h: 14, dense: true },
  ],
  // 3D Pixel Ray-Traced Spirit Canals, Waterfall Plunge Pools & Immortal Springs!
  waterPools3D: [
    // Winding Sect Spirit Canals (spanned by 7 White-Jade Arched Bridges + flyable on Flying Sword / Spirit Crane!)
    { id: 'xx_canal_west', x: 1472, y: 64, w: 160, h: 3456, depthM: 1.35, style: 'spirit_canal', hasCurb: true },
    { id: 'xx_canal_east', x: 2496, y: 64, w: 160, h: 3456, depthM: 1.35, style: 'spirit_canal', hasCurb: true },
    { id: 'xx_canal_hw', x: 64, y: 1664, w: 1408, h: 160, depthM: 1.25, style: 'spirit_canal', hasCurb: true },
    { id: 'xx_canal_he', x: 2656, y: 1664, w: 2368, h: 160, depthM: 1.25, style: 'spirit_canal', hasCurb: true },
    // NW Alchemy Mountain Waterfall Jade Spring (flush under peak_alchemy_grotto waterfall x=832, y=736!)
    {
      id: 'xx_pool_herb_spring',
      x: 704, y: 724, w: 480, h: 288, depthM: 1.18,
      style: 'jade_spring',
      waterfallImpact: { x: 832, y: 752 },
    },
    // Far-East Sword-Peak Waterfall Plunge Pool (flush under peak_sword_grotto waterfall x=4720, y=880!)
    {
      id: 'xx_pool_sword_plunge',
      x: 4480, y: 868, w: 480, h: 336, depthM: 1.45,
      style: 'waterfall_plunge',
      waterfallImpact: { x: 4720, y: 898 },
    },
    // SE Demon-Sealing Dragon Abyss Pool!
    {
      id: 'xx_pool_dragon_abyss',
      x: 2944, y: 2496, w: 736, h: 416, depthM: 1.55,
      style: 'jade_spring',
    },
  ],
  // 3 Real 3D Mountain Peaks with Walkable Jade Cloud-Stairs, Cascading Waterfalls & Walk-In 3D Cave Grottoes (山头洞府)!
  elevatedPlateaus3D: [
    {
      id: 'peak_alchemy_grotto',
      x: 96,
      y: 96,
      w: 832,
      h: 640,
      heightPx: 92,
      style: 'xianxia_peak',
      cliffColor: '#3B4C5E',
      topColor: '#CBD5E1',
      stairs: [
        { side: 'south', offsetPx: 0.38, widthPx: 192, lengthPx: 176 },
      ],
      waterfall: { side: 'south', offsetPx: 736, widthPx: 96 },
      grotto: {
        id: 'grotto_alchemy',
        relX: 176,
        relY: 64,
        w: 480,
        h: 336,
        zHeight: 118,
        doorWidthPx: 128,
        title: '太虚丹火洞府',
        style: 'alchemy_cave',
        rockColor: '#3F3A4D',
        crystalColor: '#FB923C',
      },
    },
    {
      id: 'peak_sword_grotto',
      x: 3872,
      y: 96,
      w: 1120,
      h: 784,
      heightPx: 108,
      style: 'xianxia_peak',
      cliffColor: '#334155',
      topColor: '#E2E8F0',
      stairs: [
        { side: 'south', offsetPx: 0.25, widthPx: 208, lengthPx: 192 },
      ],
      waterfall: { side: 'south', offsetPx: 848, widthPx: 128 },
      grotto: {
        id: 'grotto_sword_tomb',
        relX: 288,
        relY: 72,
        w: 544,
        h: 368,
        zHeight: 126,
        doorWidthPx: 136,
        title: '紫霄藏剑洞府',
        style: 'sword_cave',
        rockColor: '#2E3B4E',
        crystalColor: '#38BDF8',
      },
    },
    {
      id: 'peak_tribulation_grotto',
      x: 3936,
      y: 2112,
      w: 1056,
      h: 864,
      heightPx: 112,
      style: 'xianxia_peak',
      cliffColor: '#2D2A4A',
      topColor: '#CBD5E1',
      stairs: [
        { side: 'west', offsetPx: 0.44, widthPx: 208, lengthPx: 192 },
      ],
      grotto: {
        id: 'grotto_tribulation',
        relX: 288,
        relY: 96,
        w: 512,
        h: 368,
        zHeight: 124,
        doorWidthPx: 132,
        title: '九霄雷劫仙窟',
        style: 'sword_cave',
        rockColor: '#312E52',
        crystalColor: '#A855F7',
      },
    },
  ],
  // 10 All-Enterable 3D Immortal Palaces, Alchemy Halls, Libraries & Demon Towers (plus 3 Walk-In 3D Mountain Cave Grottoes above = 13 enterable interiors!)
  buildings: [
    // NW Alchemy & Herb Valley (South of Alchemy Mountain Peak)
    { id: 'xx_b1', x: 144, y: 960, w: 384, d: 208, floors: 3, pagoda: true, wall: '#EFE7D6', trim: '#0F766E', roof: '#0F766E', sign: '紫阳九转神丹阁', blade: '丹阁', signBg: '#064E3B', signFg: '#6EE7B7', interiorType: 'alchemy_hall', npcGreeting: '炼丹长老：百草药柜与九转神丹鼎皆在殿内！' },
    { id: 'xx_b2', x: 960, y: 128, w: 384, d: 192, floors: 2, pagoda: true, wall: '#E5DAC4', trim: '#92400E', roof: '#115E59', sign: '瑶池百草灵药庐', blade: '灵药', signBg: '#134E4A', signFg: '#5EEAD4', interiorType: 'tea_chess_pavilion', npcGreeting: '药童：灵泉烹茶对弈，二楼瑶琴清心养神！' },

    // Central Bagua Martial Island North & South Halls
    { id: 'xx_b3', x: 1856, y: 160, w: 416, d: 208, floors: 3, pagoda: true, wall: '#F5EFE0', trim: '#991B1B', roof: '#1E3A5F', sign: '太极护宗传功殿', blade: '传功', signBg: '#1E3A8A', signFg: '#FDE047', interiorType: 'xianxia_palace', npcGreeting: '传功首座：大道至简，心剑合一自可破万法！' },

    // NE Sect Master Grand Palace, Scripture Library & Sword Forge
    { id: 'xx_b4', x: 2752, y: 144, w: 480, d: 224, floors: 4, pagoda: true, wall: '#FAF3E3', trim: '#991B1B', roof: '#0F172A', sign: '青云九重掌门殿', blade: '掌门', signBg: '#1E293B', signFg: '#FACC15', interiorType: 'xianxia_palace', npcGreeting: '青云掌门：双阶白玉皇座直通三层镇宗剑坛！' },
    { id: 'xx_b5', x: 3328, y: 144, w: 400, d: 208, floors: 3, pagoda: true, wall: '#E7DEC8', trim: '#7F1D1D', roof: '#134E4A', sign: '万卷天书藏经阁', blade: '藏经', signBg: '#0F172A', signFg: '#38BDF8', interiorType: 'scripture_library', npcGreeting: '守阁老祖：三层浑天星象台唯有天命剑修方可登临！' },
    { id: 'xx_b6', x: 3936, y: 1248, w: 384, d: 192, floors: 2, pagoda: true, wall: '#DFD3BE', trim: '#7C2D12', roof: '#1E3A5F', sign: '万剑灵火铸剑坊', blade: '铸剑', signBg: '#7C2D12', signFg: '#FDE68A', interiorType: 'sword_forge', npcGreeting: '铸剑大师：一楼地火熔岩铸剑池正旺，天外重阙巨剑已出炉！' },

    // SW Mountain Gate & Outer Sect Treasures Hall
    { id: 'xx_b7', x: 176, y: 1920, w: 400, d: 208, floors: 3, pagoda: true, wall: '#EFE7D6', trim: '#991B1B', roof: '#1E3A5F', sign: '青云迎仙山门殿', blade: '山门', signBg: '#1E3A8A', signFg: '#93C5FD', interiorType: 'tea_chess_pavilion', npcGreeting: '迎客执事：入殿奉仙茶观棋局，门前可御剑横渡灵河！' },
    { id: 'xx_b8', x: 896, y: 1920, w: 384, d: 192, floors: 2, pagoda: true, wall: '#E5DAC4', trim: '#B45309', roof: '#0F766E', sign: '外门奇珍百宝斋', blade: '百宝', signBg: '#451A03', signFg: '#FACC15', interiorType: 'alchemy_hall', npcGreeting: '百宝掌柜：灵石丹药、仙葫法器应有尽有！' },

    // SE Beast Sanctuary & Demon-Sealing Tower
    { id: 'xx_b9', x: 2784, y: 1920, w: 400, d: 208, floors: 3, pagoda: true, wall: '#E2E8F0', trim: '#0F766E', roof: '#115E59', sign: '御兽灵犀栖仙阁', blade: '御兽', signBg: '#064E3B', signFg: '#5EEAD4', interiorType: 'xianxia_palace', npcGreeting: '御兽真君：玉麒麟与丹顶灵鹤皆可契约骑乘！' },
    { id: 'xx_b10', x: 3328, y: 1920, w: 416, d: 208, floors: 4, pagoda: true, wall: '#CBD5E1', trim: '#4C1D95', roof: '#1E1B4B', sign: '九幽锁灵镇妖塔', blade: '镇妖', signBg: '#3B0764', signFg: '#C084FC', interiorType: 'sword_forge', npcGreeting: '镇塔长老：玄铁镇妖锁链与地火淬兵炉镇守塔底！' },
  ],
  props: [
    // NW Alchemy Cauldron Array & Herb Valley
    { kind: 'cauldron', x: 340, y: 1320 },
    { kind: 'cauldron', x: 740, y: 1320 },
    { kind: 'incense_burner', x: 1140, y: 420 },
    { kind: 'spirit_crystal', x: 1340, y: 920 },
    { kind: 'jade_pavilion', x: 1140, y: 1160 },

    // Central Bagua Martial Plaza (centered around x=2064, y=1560)
    { kind: 'incense_burner', x: 1840, y: 1220 },
    { kind: 'incense_burner', x: 2288, y: 1220 },
    { kind: 'stone_lantern', x: 1800, y: 760 },
    { kind: 'stone_lantern', x: 2328, y: 760 },
    { kind: 'stone_lantern', x: 1800, y: 2060 },
    { kind: 'stone_lantern', x: 2328, y: 2060 },
    { kind: 'spirit_stele', x: 1820, y: 2740 },
    { kind: 'spirit_stele', x: 2308, y: 2740 },

    // NE Grand Palace & Sword Peak Foot
    { kind: 'sword_rack', x: 2880, y: 620 },
    { kind: 'sword_rack', x: 4120, y: 1520 },
    { kind: 'incense_burner', x: 3180, y: 640 },
    { kind: 'cauldron', x: 3560, y: 980 },
    { kind: 'spirit_crystal', x: 4960, y: 1360 },

    // SW Mountain Gate & Welcoming Terrace
    { kind: 'stone_lantern', x: 420, y: 2420 },
    { kind: 'stone_lantern', x: 1060, y: 2420 },
    { kind: 'spirit_stele', x: 540, y: 2860 },
    { kind: 'sword_rack', x: 980, y: 2860 },
    { kind: 'tree', x: 220, y: 3200, sakura: true },
    { kind: 'tree', x: 1280, y: 3200, sakura: true },

    // SE Beast Sanctuary & Tribulation Cliff Foot
    { kind: 'jade_pavilion', x: 2820, y: 3120 },
    { kind: 'spirit_crystal', x: 2760, y: 2420 },
    { kind: 'spirit_crystal', x: 3760, y: 3180 },
    { kind: 'tree', x: 2760, y: 3360 },
    { kind: 'tree', x: 4820, y: 3360, sakura: true },
  ],
  // 7 Carved 3D White-Jade Arched Bridges over all Spirit Canals + Grand Sect Archways!
  infrastructure3D: [
    { kind: 'arched_bridge', x: 1552, y: 768, wM: 6.6, dM: 4.6, style: 'jade' },
    { kind: 'arched_bridge', x: 1552, y: 2464, wM: 6.6, dM: 4.6, style: 'jade' },
    { kind: 'arched_bridge', x: 2576, y: 768, wM: 6.6, dM: 4.6, style: 'jade' },
    { kind: 'arched_bridge', x: 2576, y: 2464, wM: 6.6, dM: 4.6, style: 'jade' },
    { kind: 'arched_bridge', x: 768, y: 1744, wM: 4.8, dM: 6.6, style: 'jade', rotate90: true },
    { kind: 'arched_bridge', x: 3200, y: 1744, wM: 4.8, dM: 6.6, style: 'jade', rotate90: true },
    { kind: 'arched_bridge', x: 4224, y: 1744, wM: 4.8, dM: 6.6, style: 'jade', rotate90: true },
    { kind: 'grand_archway', x: 736, y: 3040, spanM: 8.4, label: '青云九霄山门' },
    { kind: 'grand_archway', x: 2064, y: 920, spanM: 8.0, label: '太极演武仙坛' },
    { kind: 'grand_archway', x: 3180, y: 920, spanM: 8.4, label: '紫金掌门圣殿' },
  ],
  // 12 Articulated 3D Xianxia Mythical Beasts (`妖兽/瑞兽`)!
  beasts3D: [
    { id: 'bst_dragon_1', kind: 'spirit_dragon', name: '九幽赤炎魔蛟', x: 3320, y: 2700, facing: -1, lore: '上古赤炎魔蛟：盘踞镇妖灵潭中央，连续S型龙脊破水翻腾！' },
    { id: 'bst_dragon_2', kind: 'spirit_dragon', name: '沧海青冥灵蛟', x: 2064, y: 3040, facing: 1, lore: '青冥护山灵蛟：守护太极南渊水脉！' },
    { id: 'bst_fox_1', kind: 'spirit_fox', name: '瑶池九尾天狐', x: 1180, y: 1020, facing: -1, patrol: true, patrolSpeed: 28, patrolRange: 85, lore: '九尾天狐：九尾摇曳漫步丹霞飞瀑灵泉畔！' },
    { id: 'bst_fox_2', kind: 'spirit_fox', name: '紫霞九尾仙狐', x: 3040, y: 1140, facing: -1, lore: '紫霞灵狐：常伴掌门紫金殿左右！' },
    { id: 'bst_qilin_1', kind: 'spirit_qilin', name: '踏云瑞兽玉麒麟', x: 2064, y: 1980, facing: 1, lore: '踏云玉麒麟：U型金甲护肩，脚踏祥云瑞气护佑太极星盘剑阵！' },
    { id: 'bst_qilin_2', kind: 'spirit_qilin', name: '金鳞火鬃瑞麒麟', x: 2920, y: 2320, facing: 1, patrol: true, patrolSpeed: 26, patrolRange: 95, lore: '金鳞麒麟：踱步栖息于御兽灵犀阁前！' },
    { id: 'bst_turtle_1', kind: 'spirit_turtle', name: '玄武镇渊古灵龟', x: 3560, y: 3040, facing: -1, patrol: true, patrolSpeed: 12, patrolRange: 65, lore: '千年玄武灵龟：六角八卦发光符甲，灵蛇盘尾吐信镇渊！' },
    { id: 'bst_crane_1', kind: 'spirit_crane', name: '青云丹顶灵鹤', x: 640, y: 2560, facing: 1, patrol: true },
    { id: 'bst_crane_2', kind: 'spirit_crane', name: '瑶池迎客仙鹤', x: 980, y: 2540, facing: -1, patrol: true },
    { id: 'bst_crane_3', kind: 'spirit_crane', name: '太极巡天灵鹤', x: 1860, y: 1760, facing: 1, patrol: true },
    { id: 'bst_crane_4', kind: 'spirit_crane', name: '天剑凌霄仙鹤', x: 4380, y: 620, facing: -1, patrol: true },
    { id: 'bst_crane_5', kind: 'spirit_crane', name: '紫金凌霄灵鹤', x: 3420, y: 740, facing: -1, patrol: true },
  ],
  // 8 Floating 3D Immortal Treasures (`奇珍异宝`)!
  treasures3D: [
    { id: 'tr_gourd', style: 'immortal_gourd', name: '混元紫金仙葫芦', color: '#FACC15', x: 480, y: 560, lore: '奇珍【混元紫金葫芦】：供奉于丹霞峰太虚洞府前！' },
    { id: 'tr_lotus_1', style: 'spirit_lotus', name: '瑶池九品紫金莲', color: '#F472B6', x: 1136, y: 688, lore: '奇珍【瑶池九品仙莲】：盛开于飞瀑灵泉中央！' },
    { id: 'tr_swords', style: 'sword_array', name: '诛仙七星古剑阵', color: '#38BDF8', x: 2064, y: 1180, lore: '至宝【诛仙七星剑阵】：五剑悬空，剑气纵横！' },
    { id: 'tr_pagoda', style: 'linglong_pagoda', name: '七宝玲珑浮屠塔', color: '#5EEAD4', x: 2980, y: 680, lore: '至宝【七宝玲珑宝塔】：四重金檐，镇压诸邪！' },
    { id: 'tr_disc_1', style: 'jade_disc', name: '紫霄剑冢镇峰璧', color: '#2DD4BF', x: 4540, y: 620, lore: '奇珍【紫霄镇峰玉璧】：高悬于天剑峰藏剑洞府外！' },
    { id: 'tr_disc_2', style: 'jade_disc', name: '先天太极定灵璧', color: '#38BDF8', x: 740, y: 2360, lore: '奇珍【太极定灵玉璧】：山门镇气灵宝！' },
    { id: 'tr_gourd_2', style: 'immortal_gourd', name: '九霄紫雷镇魔葫', color: '#A855F7', x: 4480, y: 2720, lore: '奇珍【紫雷镇魔葫】：悬于东南九霄雷劫仙窟之上！' },
    { id: 'tr_lotus_2', style: 'spirit_lotus', name: '碧水净世青莲', color: '#5EEAD4', x: 3312, y: 2704, lore: '奇珍【净世青莲】：生于锁妖魔蛟深潭！' },
  ],
  // Rideable Immortal 3D Mounts (Flying Giant Sword, Jade Qilin, Immortal Spirit Crane — Sword & Crane glide freely over all Spirit Canals!)
  initialMounts: [
    { kind: 'flying_sword', x: 860, y: 2480 },
    { kind: 'jade_qilin', x: 2064, y: 1840 },
    { kind: 'spirit_crane_mount', x: 1180, y: 1260 },
    { kind: 'flying_sword', x: 3960, y: 1140 },
    { kind: 'jade_qilin', x: 3040, y: 2240 },
  ],
  weaponSpawns: [
    { weaponId: 'greatsword_heavy', x: 4320, y: 640 },
    { weaponId: 'thunder_halberd', x: 2064, y: 1080 },
    { weaponId: 'dragon_blade', x: 480, y: 600 },
    { weaponId: 'thunder_halberd', x: 4420, y: 2680 },
  ],
  lights: [
    { x: 520, y: 560, r: 380, color: '#FB923C', intensity: 0.88 },
    { x: 2064, y: 1560, r: 460, color: '#38BDF8', intensity: 0.94 },
    { x: 3180, y: 680, r: 400, color: '#FACC15', intensity: 0.90 },
    { x: 4440, y: 560, r: 420, color: '#5EEAD4', intensity: 0.92 },
    { x: 4460, y: 2560, r: 400, color: '#A855F7', intensity: 0.90 },
  ],
  pedestrianNetwork: {
    hLanes: [768, 2464, 1320, 2240],
    vLanes: [768, 2064, 3200, 4224],
  },
  // 5 Xianxia Episodes × 3 Acts = 15 Plot-Matched 3D Immortal Venues (including Mountain Peaks & Cave Grottoes!)
  episodeStages: {
    xianxia_ep01: {
      name: '青云仙宗大地图 · 迎仙山门玉阶至东境太极演武坛',
      zones: [
        { name: '一幕 · 西南青云迎仙山门殿前坪', x: 740, y: 2540 },
        { name: '二幕 · 跨河汉白玉拱桥仙竹道', x: 1552, y: 2464 },
        { name: '三幕 · 中央太极八卦护宗演武坛', x: 2064, y: 1620 },
      ],
    },
    xianxia_ep02: {
      name: '青云仙宗大地图 · 百草飞瀑灵泉至丹霞山头洞府',
      zones: [
        { name: '一幕 · 瑶池百草灵药庐与飞瀑泉畔', x: 1160, y: 980 },
        { name: '二幕 · 紫阳神丹阁与登峰白玉云梯', x: 520, y: 1020 },
        { name: '三幕 · 丹霞峰顶【太虚丹火洞府】前坛', x: 480, y: 560 },
      ],
    },
    xianxia_ep03: {
      name: '青云仙宗大地图 · 先天太极八卦护宗大阵',
      zones: [
        { name: '一幕 · 太极坎位南渊双碑剑阵', x: 2064, y: 2520 },
        { name: '二幕 · 太极离位阴阳八卦主阵心', x: 2064, y: 1560 },
        { name: '三幕 · 太极乾位护宗传功圣殿坛', x: 2064, y: 680 },
      ],
    },
    xianxia_ep04: {
      name: '青云仙宗大地图 · 天剑绝峰云梯与【紫霄藏剑洞府】',
      zones: [
        { name: '一幕 · 极东万剑铸剑坊与飞瀑深潭', x: 4220, y: 1180 },
        { name: '二幕 · 天剑峰白玉云梯栈道', x: 4260, y: 920 },
        { name: '三幕 · 天剑山头【紫霄藏剑洞府】剑冢坛', x: 4420, y: 620 },
      ],
    },
    xianxia_ep05: {
      name: '青云仙宗大地图 · 九霄雷劫仙窟至九重紫金掌门殿',
      zones: [
        { name: '一幕 · 东南镇妖灵潭与雷劫峰云梯', x: 3680, y: 2540 },
        { name: '二幕 · 雷劫峰顶【九霄雷劫仙窟】渡劫台', x: 4420, y: 2640 },
        { name: '三幕 · 青云九重掌门圣殿紫金主坛', x: 3120, y: 740 },
      ],
    },
  },
};

// ==================== 剧本三：404 午夜规则怪谈社区大地图 (160m × 112m) ====================
export const WORLD_HORROR = {
  id: 'world_horror_404',
  sceneId: 'ep03_rule_horror',
  name: '404 午夜规则怪谈禁区大地图',
  base: 'grass',
  districts: [
    { id: 'nw_apt', name: '西北禁区 · 404 老旧筒子楼与倒影天井', x0: 0, y0: 0, x1: 1760, y1: 1408, spawn: { x: 760, y: 620 } },
    { id: 'center_clock', name: '中央禁区 · 404 宿管血月钟楼祭坛', x0: 1760, y0: 0, x1: 2560, y1: 3584, spawn: { x: 2160, y: 1560 } },
    { id: 'ne_market', name: '东北禁区 · 24H 午夜规则超市与冷库街', x0: 2560, y0: 0, x1: 5120, y1: 1408, spawn: { x: 3360, y: 640 } },
    { id: 'sw_zoo', name: '西南禁区 · 怪谈动物园与夜光水母馆', x0: 0, y0: 1792, x1: 1760, y1: 3584, spawn: { x: 820, y: 2320 } },
    { id: 'se_concourse', name: '东南禁区 · 404 地铁换乘站厅广场', x0: 2560, y0: 1792, x1: 3680, y1: 3584, spawn: { x: 3120, y: 2360 } },
    { id: 'se_platform', name: '极东月台 · 404 末班地铁高架站台与诡异列车', x0: 3680, y0: 1792, x1: 5120, y1: 3584, spawn: { x: 4280, y: 2560 } },
  ],
  rects: [
    // NW 404 Retro Terrazzo Apartment Courtyard
    { c: 2, r: 2, w: 52, h: 36, t: 'terrazzo_corridor' },
    { c: 8, r: 12, w: 40, h: 14, t: 'checkered_floor' },
    // NE 24H Rule Supermarket Tile Plaza (cols 80..157)
    { c: 80, r: 2, w: 77, h: 36, t: 'supermarket_tile' },
    // Connecting Midnight Community Crossways (rows 40..54 & cols 55..80)
    { c: 0, r: 40, w: 160, h: 14, t: 'sidewalk' },
    { c: 55, r: 0, w: 25, h: 112, t: 'checkered_floor' },
    { c: 61, r: 38, w: 13, h: 20, t: 'carpet' },
    // SW Haunted Zoo Dirt Paths
    { c: 2, r: 56, w: 51, h: 52, t: 'dirt_path' },
    // SE Midnight 404 Subway Station Concourse & Track Bed (cols 80..158)
    { c: 80, r: 56, w: 77, h: 48, t: 'metal_deck' },
    { c: 114, r: 66, w: 42, h: 5, t: 'subway_track' },
  ],
  grassZones: [
    { c: 3, r: 80, w: 18, h: 26, dense: true },
    { c: 35, r: 80, w: 17, h: 26, dense: true },
    { c: 82, r: 96, w: 30, h: 10, dense: true },
  ],
  // 3D Pixel Ray-Traced Blood-Moon Moats & Eerie Apartment Mirror Basins!
  waterPools3D: [
    { id: 'hr_pool_courtyard', x: 576, y: 864, w: 544, h: 224, depthM: 0.9, style: 'blood_moat' },
    { id: 'hr_pool_zoo_moat', x: 736, y: 2560, w: 320, h: 832, depthM: 1.35, style: 'blood_moat' },
    { id: 'hr_pool_clock_west', x: 1824, y: 1888, w: 224, h: 448, depthM: 1.05, style: 'blood_moat' },
    { id: 'hr_pool_clock_east', x: 2272, y: 1888, w: 224, h: 448, depthM: 1.05, style: 'blood_moat' },
  ],
  // Raised 3D 404 Midnight Subway Train Platform + Parked 3D Ghost Subway Train (for horror_ep04!)
  elevatedPlateaus3D: [
    {
      id: 'hr_subway_platform',
      x: 3712,
      y: 2304,
      w: 1184,
      h: 544,
      heightPx: 54,
      style: 'horror_platform',
      cliffColor: '#1E293B',
      topColor: '#334155',
      subwayTrain: true,
      stairs: [
        { side: 'west', offsetPx: 0.42, widthPx: 192, lengthPx: 160 },
        { side: 'south', offsetPx: 0.45, widthPx: 224, lengthPx: 160 },
      ],
    },
  ],
  // 13 All-Enterable 3D Horror Venues across the 6 Forbidden Districts!
  buildings: [
    // NW 404 Apartment Compound
    { id: 'hr_b1', x: 128, y: 112, w: 384, d: 208, floors: 4, wall: '#334155', sideWall: '#1E293B', trim: '#0F172A', roof: '#090D16', awning: '#BE123C', sign: '404 午夜筒子楼A栋', blade: '404', signBg: '#4C0519', signFg: '#FB7185', interiorType: 'horror_apartment', npcGreeting: '401住户：嘘……半夜千万别给穿红雨衣的人开门！' },
    { id: 'hr_b2', x: 640, y: 112, w: 384, d: 208, floors: 4, wall: '#2B3548', sideWall: '#171F2E', trim: '#0F172A', roof: '#090D16', awning: '#0284C7', sign: '402 镜面筒子楼B栋', blade: '镜面', signBg: '#083344', signFg: '#22D3EE', interiorType: 'tailor_clock_atelier', npcGreeting: '走廊镜子：【若摆钟倒走三秒，请勿直视人偶与穿衣镜】' },
    { id: 'hr_b3', x: 1152, y: 112, w: 384, d: 192, floors: 2, wall: '#3B2F4A', sideWall: '#241B30', trim: '#1E1B4B', roof: '#090D16', awning: '#9F1239', sign: '红字午夜录像厅', blade: '录像', signBg: '#500724', signFg: '#F43F5E', interiorType: 'darkroom_cinema', npcGreeting: '放映员：第404号录像带正在一楼银幕放映，千万别按暂停……' },

    // Central 404 Warden Clock Tower Hall
    { id: 'hr_b4', x: 1952, y: 112, w: 416, d: 208, floors: 4, wall: '#31263E', sideWall: '#1E1629', trim: '#881337', roof: '#090D16', awning: '#E11D48', sign: '404 宿管物业总楼', blade: '宿管', signBg: '#4C0519', signFg: '#F43F5E', interiorType: 'horror_apartment', npcGreeting: '值班登记簿：【凌晨三点后，本楼不存在第四层】' },

    // NE 24H Rule Supermarket Alley
    { id: 'hr_b5', x: 2688, y: 112, w: 448, d: 208, floors: 2, wall: '#2B3548', sideWall: '#1E293B', trim: '#0E7490', roof: '#090D16', awning: '#0891B2', sign: '24H 规则便利总店', blade: '24H', signBg: '#083344', signFg: '#22D3EE', interiorType: 'horror_supermarket', npcGreeting: '夜班店员：如果货架出现紫色饮料，请立刻结账离开。' },
    { id: 'hr_b6', x: 3264, y: 112, w: 416, d: 208, floors: 2, wall: '#293545', sideWall: '#151E29', trim: '#0284C7', roof: '#090D16', awning: '#0369A1', sign: '午夜生鲜速冻冷库', blade: '冷库', signBg: '#0C4A6E', signFg: '#7DD3FC', interiorType: 'horror_clinic', npcGreeting: '冷库告示：【听见冰柜敲门声时严禁掀盖查看】' },
    { id: 'hr_b7', x: 3808, y: 112, w: 400, d: 192, floors: 2, wall: '#3B2F4A', sideWall: '#241B30', trim: '#6D28D9', roof: '#090D16', awning: '#7C3AED', sign: '员工防盗监控室', blade: '监控', signBg: '#2E1065', signFg: '#C084FC', interiorType: 'darkroom_cinema', npcGreeting: '监控屏幕：3号通道明明没人，显影灯却自己亮了……' },
    { id: 'hr_b13', x: 4352, y: 112, w: 416, d: 192, floors: 2, wall: '#24343B', sideWall: '#131D22', trim: '#0D9488', roof: '#090D16', awning: '#0F766E', sign: '404 午夜急诊药房', blade: '药房', signBg: '#042F2E', signFg: '#5EEAD4', interiorType: 'horror_clinic', npcGreeting: '值班药师：红色镇静剂只能在钟声响起前服用！' },

    // SW Haunted Zoo & Bioluminescent Jellyfish Aquarium
    { id: 'hr_b8', x: 144, y: 1856, w: 384, d: 208, floors: 2, wall: '#2D3A3A', sideWall: '#1A2424', trim: '#B45309', roof: '#142620', awning: '#D97706', sign: '兔子园游客守则馆', blade: '兔园', signBg: '#451A03', signFg: '#FACC15', interiorType: 'tailor_clock_atelier', npcGreeting: '园区广播：若看见红眼白兔玩偶，请快步走向水母馆！' },
    { id: 'hr_b9', x: 640, y: 1856, w: 432, d: 208, floors: 3, wall: '#1E3A5F', sideWall: '#10243D', trim: '#0284C7', roof: '#082F49', awning: '#0284C7', sign: '夜光水母海洋分馆', blade: '水母', signBg: '#083344', signFg: '#22D3EE', interiorType: 'zoo_aquarium', npcGreeting: '水母馆守则：【水母夜光开启时，这里是最安全的庇护所】' },
    { id: 'hr_b10', x: 1184, y: 1856, w: 400, d: 192, floors: 2, wall: '#2A3642', sideWall: '#16202A', trim: '#BE123C', roof: '#142620', awning: '#E11D48', sign: '白狮猛兽观测馆', blade: '白狮', signBg: '#4C0519', signFg: '#FB7185', interiorType: 'zoo_aquarium', npcGreeting: '观测员笔记：破笼而出的银鬃白狮竟愿意载着守夜人冲锋！' },

    // SE Midnight 404 Subway Station Hall
    { id: 'hr_b11', x: 2656, y: 1856, w: 448, d: 208, floors: 2, wall: '#262F3F', sideWall: '#141B26', trim: '#0E7490', roof: '#090D16', awning: '#0284C7', sign: '404 末班地铁站务厅', blade: '末班', signBg: '#083344', signFg: '#22D3EE', interiorType: 'rider_metro_hub', npcGreeting: '站台广播：开往【无归路】的404次末班列车已停靠东侧高架月台……' },
    { id: 'hr_b12', x: 3200, y: 1856, w: 416, d: 208, floors: 2, wall: '#31263E', sideWall: '#1A1423', trim: '#B45309', roof: '#090D16', awning: '#D97706', sign: '午夜轨道调度室', blade: '调度', signBg: '#451A03', signFg: '#FBBF24', interiorType: 'rider_metro_hub', npcGreeting: '调度日志：东侧月台停着的那列地铁根本不在时刻表上！' },
  ],
  props: [
    // NW 404 Apartment Courtyard Props
    { kind: 'rule_board', x: 320, y: 520 },
    { kind: 'mailbox', x: 540, y: 460 },
    { kind: 'mailbox', x: 1080, y: 460 },
    { kind: 'counter', x: 848, y: 660 },
    { kind: 'vending', x: 1580, y: 420, color: '#22D3EE' },
    { kind: 'car', x: 420, y: 1380, isTaxi: true },

    // Central 404 Clock Plaza Props
    { kind: 'rule_board', x: 1940, y: 1320 },
    { kind: 'rule_board', x: 2380, y: 1320 },
    { kind: 'streetlamp', x: 1880, y: 1120 },
    { kind: 'streetlamp', x: 2440, y: 1120 },
    { kind: 'streetlamp', x: 1880, y: 1760 },
    { kind: 'streetlamp', x: 2440, y: 1760 },

    // NE 24H Rule Supermarket Props
    { kind: 'shelf', x: 2880, y: 620 },
    { kind: 'shelf', x: 3320, y: 620 },
    { kind: 'freezer', x: 3760, y: 620 },
    { kind: 'freezer', x: 4160, y: 620 },
    { kind: 'counter', x: 2920, y: 920 },
    { kind: 'rule_board', x: 3620, y: 920 },
    { kind: 'vending', x: 4680, y: 460, color: '#F43F5E' },

    // SW Haunted Zoo Cages & Props
    { kind: 'rule_board', x: 340, y: 2240 },
    { kind: 'zoo_cage', x: 360, y: 2620 },
    { kind: 'zoo_cage', x: 520, y: 3040 },
    { kind: 'zoo_cage', x: 1260, y: 2620 },
    { kind: 'zoo_cage', x: 1440, y: 3040 },
    { kind: 'tree', x: 200, y: 3320 },
    { kind: 'tree', x: 1580, y: 3320 },

    // SE Midnight 404 Subway Concourse Props
    { kind: 'vending', x: 2680, y: 2240, color: '#22D3EE' },
    { kind: 'vending', x: 3460, y: 2240, color: '#F43F5E' },
    { kind: 'counter', x: 2960, y: 2460 },
    { kind: 'rule_board', x: 3360, y: 2460 },
    { kind: 'streetlamp', x: 2760, y: 2960 },
    { kind: 'streetlamp', x: 3360, y: 2960 },
  ],
  infrastructure3D: [
    { kind: 'arched_bridge', x: 896, y: 2944, wM: 12.2, dM: 4.2, style: 'wood' },
    { kind: 'grand_archway', x: 2160, y: 980, spanM: 7.8, label: '404 午夜禁区' },
    { kind: 'grand_archway', x: 1680, y: 2320, spanM: 7.6, yaw: Math.PI * 0.5, label: '怪谈动物园区' },
  ],
  initialMounts: [
    { kind: 'night_patrol_bike', x: 1220, y: 620 },
    { kind: 'ghost_white_lion', x: 1280, y: 2360 },
    { kind: 'night_patrol_bike', x: 2160, y: 1240 },
    { kind: 'night_patrol_bike', x: 3120, y: 2320 },
  ],
  weaponSpawns: [
    { weaponId: 'peach_wood_sword', x: 848, y: 520 },
    { weaponId: 'crimson_chainsaw', x: 3560, y: 540 },
    { weaponId: 'grenade_launcher', x: 4320, y: 2560 },
    { weaponId: 'peach_wood_sword', x: 2160, y: 1760 },
  ],
  lights: [
    { x: 848, y: 620, r: 360, color: '#F43F5E', intensity: 0.86 },
    { x: 2160, y: 1520, r: 420, color: '#F43F5E', intensity: 0.92 },
    { x: 3480, y: 640, r: 380, color: '#22D3EE', intensity: 0.88 },
    { x: 896, y: 2320, r: 380, color: '#22D3EE', intensity: 0.86 },
    { x: 4280, y: 2560, r: 400, color: '#22D3EE', intensity: 0.90 },
  ],
  pedestrianNetwork: {
    hLanes: [520, 1440, 2240],
    vLanes: [1920, 2400, 896, 3120],
  },
  // 5 Horror Episodes × 3 Acts = 15 Plot-Matched 3D Forbidden Venues!
  episodeStages: {
    horror_ep01: {
      name: '404 怪谈社区大地图 · 老旧筒子楼公寓与血水倒影天井',
      zones: [
        { name: '一幕 · 404 筒子楼A栋信箱门厅前', x: 380, y: 560 },
        { name: '二幕 · 402 镜面公寓倒影水池中庭', x: 848, y: 680 },
        { name: '三幕 · 404 宿管物业总楼频闪前广场', x: 2160, y: 640 },
      ],
    },
    horror_ep02: {
      name: '404 怪谈社区大地图 · 午夜怪谈动物园与白狮护城河',
      zones: [
        { name: '一幕 · 兔子园游客守则馆与铁笼区', x: 420, y: 2320 },
        { name: '二幕 · 夜光水母海洋庇护馆与木拱桥', x: 896, y: 2320 },
        { name: '三幕 · 白狮猛兽观测馆禁区广场', x: 1380, y: 2380 },
      ],
    },
    horror_ep03: {
      name: '404 怪谈社区大地图 · 24H 午夜规则超市与速冻冷库街',
      zones: [
        { name: '一幕 · 24H 规则便利总店货架坪', x: 2920, y: 620 },
        { name: '二幕 · 午夜生鲜速冻冷库冰雾巷', x: 3560, y: 640 },
        { name: '三幕 · 员工防盗监控室与急诊药房坪', x: 4160, y: 640 },
      ],
    },
    horror_ep04: {
      name: '404 怪谈社区大地图 · 404 末班地铁站厅与高架诡异列车',
      zones: [
        { name: '一幕 · 404 末班地铁站务检票广场', x: 2880, y: 2360 },
        { name: '二幕 · 午夜轨道调度室与血雾换乘廊', x: 3420, y: 2540 },
        { name: '三幕 · 404 高架末班地铁月台诡异列车前', x: 4280, y: 2560 },
      ],
    },
    horror_ep05: {
      name: '404 怪谈社区大地图 · 宿管血月钟楼双池祭坛终战',
      zones: [
        { name: '一幕 · 十字街口血字守则封锁线', x: 1560, y: 1480 },
        { name: '二幕 · 404 宿管血月钟楼双池祭坛', x: 2160, y: 1560 },
        { name: '三幕 · 404 宿管物业总楼终审门厅', x: 2160, y: 620 },
      ],
    },
  },
};

export const BIG_WORLD_MAPS = {
  ep01_dragon_king: WORLD_URBAN,
  ep02_cultivation_sys: WORLD_XIANXIA,
  ep03_rule_horror: WORLD_HORROR,
};

export function getBigWorldForSeries(sceneIdOrEpisodeId = 'ep01_dragon_king') {
  const s = String(sceneIdOrEpisodeId || '');
  if (s === 'ep02_cultivation_sys' || s === 'series_xianxia_sys' || s.startsWith('xianxia')) {
    return WORLD_XIANXIA;
  }
  if (s === 'ep03_rule_horror' || s === 'series_rule_horror' || s.startsWith('horror')) {
    return WORLD_HORROR;
  }
  return WORLD_URBAN;
}

export function resolveBigWorldBlueprint(episodeId, fallbackBaseId = 'ep01_dragon_king') {
  const world = getBigWorldForSeries(episodeId || fallbackBaseId);
  const stage = (episodeId && world.episodeStages?.[episodeId]) || Object.values(world.episodeStages)[0];
  return {
    ...world,
    id: episodeId || world.id,
    worldId: world.id,
    name: stage?.name || world.name,
    zones: stage?.zones || [
      { name: world.districts[0].name, x: world.districts[0].spawn.x, y: world.districts[0].spawn.y },
      { name: world.districts[2].name, x: world.districts[2].spawn.x, y: world.districts[2].spawn.y },
      { name: world.districts[1].name, x: world.districts[1].spawn.x, y: world.districts[1].spawn.y },
    ],
    useThemeBuildings: false,
    stamps: [],
  };
}

/** Finds the human-readable district name containing (x, y) on the active Big World map. */
export function resolveDistrictAt(world, x, y) {
  if (!world?.districts) return '';
  for (const d of world.districts) {
    if (x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1) return d.name;
  }
  return world.name || '';
}
