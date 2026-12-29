/**
 * worldMaps3D — V41 三大剧本完全差异化空间拓扑蓝图（彻底告别“城镇换皮”！）
 *
 * 1. 剧本一《外卖战神》-> 微缩魔都【小上海】(`WORLD_URBAN` / `world_mini_shanghai`)：
 *    - 真实“一江一河”水系分割：南北贯穿的【黄浦江主航道】(x=3072..3488) 与东西汇入的【苏州河】(y=1472..1632)；
 *    - 浦西三大风貌区：【南京东路霓虹步行街】（复古有轨铛铛车、永安百货、沈大成生煎、魔都闪送总站）、
 *      【外滩万国建筑博览群】（江海关大钟楼、和平饭店墨绿铜金字塔顶、亲水花岗岩江堤与黄浦江游轮、外白渡钢桁架桥）、
 *      【新天地石库门里弄与老城厢豫园】（红青砖石库门牌坊“步高里/兴业里”、九曲荷花池与湖心茶亭）；
 *    - 浦东摩天金融城：【东方明珠广播电视塔】、【陆家嘴三件套（上海中心/环球金融开瓶器/金茂大厦）】与江景天台停机坪！
 *
 * 2. 剧本二《逆袭仙尊》-> 腾云驾雾【九霄云海六大仙峰】(`WORLD_XIANXIA` / `world_xianxia_peaks`)：
 *    - 彻底取消平地城镇街道！底层为翻涌浩瀚的【九霄云海仙渊】(`base: 'cloud_sea'`)；
 *    - 六座高低错落的 3D 仙峰浮岛耸立云端，由云端飞虹玉桥与【祥云腾云渡口】相连，可脚踏 3D 祥云在山峰间自由飞行穿梭；
 *    - 五大核心修仙圣地齐全：【仙家坊市集市峰】、【百草灵药园峰】（可采摘仙草）、【太极九霄演武台主峰】、【凌霄宗门大殿主峰】、【七层万法藏经功法宝塔峰】+【镇妖渡劫雷渊峰】！
 *
 * 3. 剧本三《规则怪谈》->【404凶宅公寓楼中枢 ⇄ 四大独立规则副本周期传送】(`WORLD_HORROR` / `world_horror_404_dungeons`)：
 *    - 彻底取消开放街道！全图由深渊暗域隔离为 1 座封闭主公寓楼 + 4 个独立封闭剧情副本（仅能通过 404 血光升降电梯或周期性异变铃响传送切入）：
 *      * 主中枢：【404号午夜公寓楼】（回字走廊、401-404防盗铁门、信箱监控室、血字总守则墙、404血光副本电梯）；
 *      * 副本①：【404 午夜生鲜超市】（货架迷宫、幽蓝冷链冰柜墙、故障收银台）；
 *      * 副本②：【404 荒废怪谈动物园】（尖刺铁笼兽舍、红眼兔园、夜光水母安全庇护馆）；
 *      * 副本③：【404 第四中学教学楼】（墨绿巨型黑板讲台、倒走挂钟、12套木课桌椅阵列、走廊铁皮储物柜）；
 *      * 副本④：【404 雾海哥特旧教堂】（彩绘玫瑰花窗、猩红丝绒祭坛管风琴、双排祈祷长椅与银烛台）！
 */

import {
  SH_WORLD_W,
  SH_WORLD_H,
  HUANGPU_CENTERLINE,
  HUANGPU_HALF_W,
  SUZHOU_CREEK_CENTERLINE,
  SUZHOU_HALF_W,
  YUYUAN_POND_POLY,
} from './shanghaiGeography.1c588b3f.js';

export const WORLD_W = 5120;
export const WORLD_H = 3584;

// ==================== 剧本一：真实微缩魔都【小上海】(240m × 168m, 7680 × 5376 px — V5 2.25× 面积大地图 + 58栋全可进入街区建筑 + 双运动公园) ====================
export const WORLD_URBAN = {
  id: 'world_mini_shanghai',
  sceneId: 'ep01_dragon_king',
  worldW: SH_WORLD_W,
  worldH: SH_WORLD_H,
  name: '微缩魔都 · 小上海（黄浦江大U弯 / 外滩弧岸 / 陆家嘴半岛 / 石库门 / 豫园 / 滨江运动公园）',
  base: 'urban_slate',
  districts: [
    { id: 'north_bund', name: '浦西 · 北外滩滨江与四川北路', x0: 0, y0: 0, x1: 4200, y1: 1380, spawn: { x: 2220, y: 1016 } },
    { id: 'nanjing_peoples_sq', name: '浦西 · 人民广场与南京东路步行街', x0: 0, y0: 1680, x1: 3680, y1: 2700, spawn: { x: 1660, y: 2270 } },
    { id: 'puxi_sports_park', name: '浦西 · 滨江网球篮球运动公园', x0: 0, y0: 2900, x1: 920, y1: 4860, spawn: { x: 760, y: 3440 } },
    { id: 'bund_crescent', name: '浦西 · 外滩弧形江堤与万国建筑群', x0: 3160, y0: 1620, x1: 4040, y1: 5000, spawn: { x: 3720, y: 2420 } },
    { id: 'xintiandi_yuyuan', name: '浦西 · 新天地石库门里弄与豫园老城厢', x0: 980, y0: 2900, x1: 3200, y1: 5376, spawn: { x: 1520, y: 3620 } },
    { id: 'pudong_lujiazui', name: '浦东 · 陆家嘴半岛与滨江运动城', x0: 4580, y0: 800, x1: 7680, y1: 5376, spawn: { x: 5600, y: 2560 } },
  ],
  rects: [
    { c: 32, r: 62, w: 78, h: 12, t: 'marble' },      // Nanjing East Rd
    { c: 4, r: 84, w: 108, h: 8, t: 'asphalt' },      // Yan'an East Rd
    { c: 148, r: 100, w: 88, h: 8, t: 'asphalt' },    // Pudong Century Blvd
    { c: 30, r: 94, w: 30, h: 48, t: 'sidewalk' },    // Xintiandi Shikumen
    { c: 62, r: 94, w: 36, h: 48, t: 'stone_plaza' }, // Yuyuan Old Town
    { c: 148, r: 36, w: 76, h: 52, t: 'marble' },     // Lujiazui Core Peninsula
  ],
  grassZones: [
    { c: 8, r: 62, w: 14, h: 14 },     // People's Square lawn
    { c: 156, r: 40, w: 38, h: 24 },   // Lujiazui Central Park North
    { c: 156, r: 66, w: 28, h: 14 },   // Lujiazui Central Park South
    { c: 186, r: 68, w: 20, h: 12 },   // Jin Mao garden plaza lawn
    { c: 174, r: 28, w: 24, h: 8 },    // Binjiang north green strip
  ],
  waterPools3D: [
    {
      id: 'urb_huangpu_river',
      kind: 'spline_river',
      centerline: HUANGPU_CENTERLINE,
      halfWidthPx: HUANGPU_HALF_W,
      samplesPerSeg: 8,
      x: 3740, y: 40, w: 3980, h: 5340,
      depthM: 1.65,
      style: 'urban_mirror',
      hasCurb: true,
    },
    {
      id: 'urb_suzhou_creek',
      kind: 'spline_river',
      centerline: SUZHOU_CREEK_CENTERLINE,
      halfWidthPx: SUZHOU_HALF_W,
      samplesPerSeg: 7,
      x: 0, y: 1320, w: 4600, h: 380,
      depthM: 1.25,
      style: 'urban_mirror',
      hasCurb: true,
    },
    {
      id: 'urb_yuyuan_pond',
      kind: 'poly_pond',
      polygon: YUYUAN_POND_POLY,
      x: 2100, y: 3740, w: 840, h: 620,
      depthM: 1.05,
      style: 'park_pond',
      hasCurb: true,
    },
  ],
  waterfalls3D: [],
  elevatedPlateaus3D: [
    // Compact realistic rooftop helipad in SE Pudong beside Sports Park!
    {
      id: 'urb_lujiazui_helipad',
      x: 4860,
      y: 4180,
      w: 680,
      h: 440,
      heightPx: 38,
      style: 'urban_helipad',
      cliffColor: '#2B3748',
      topColor: '#3B485A',
      helipad: true,
      helicopterOffset: { relX: 460, relY: 190 },
      stairs: [
        { side: 'north', offsetPx: 0.34, widthPx: 192, lengthPx: 112 },
      ],
    },
  ],
  // 58 Cohesive ALL-ENTERABLE Modular Shanghai Buildings (EVERY building can be walked into seamlessly!)
  buildings: [
    // ---- North Bund Heritage Terrace (北外滩, y = 760..1040, north of North Bund Ave) ----
    { id: 'sh_nb_1', x: 260, y: 780, w: 256, d: 192, floors: 3, shStyle: 'nanjing_corner', hasCornerDrum: true, cornerSide: 'right', enterable: true, sign: '四川北路老商厦', blade: '商厦', signBg: '#7F1D1D', signFg: '#FEF08A', interiorType: 'bookstore_shop', npcGreeting: '书局掌柜：四川北路老字号，海派旧书与文创随便逛！' },
    { id: 'sh_nb_2', x: 560, y: 790, w: 224, d: 184, floors: 2, shStyle: 'nanjing_artdeco', enterable: true, sign: '虹口光明茶坊', blade: '茶坊', signBg: '#14532D', signFg: '#BBF7D0', interiorType: 'cafe_florist', npcGreeting: '茶博士：坐下来歇歇脚，桂花龙井刚泡好！' },
    { id: 'sh_nb_3', x: 1020, y: 790, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '山阴路文学弄堂', blade: '里弄', signBg: '#450A0A', signFg: '#FDE68A', interiorType: 'shikumen_home', npcGreeting: '老街坊：鲁迅故居旁的老弄堂，进来喝杯热茶！' },
    { id: 'sh_nb_4', x: 1320, y: 780, w: 256, d: 192, floors: 3, shStyle: 'nanjing_artdeco', enterable: true, sign: '多伦路胶片书屋', blade: '胶片', signBg: '#0C4A6E', signFg: '#BAE6FD', interiorType: 'bookstore_shop', npcGreeting: '店长：黑白胶片与复古文学期刊全在里面书架上！' },
    { id: 'sh_nb_5', x: 1620, y: 780, w: 256, d: 192, floors: 3, shStyle: 'bund_classic', enterable: true, sign: '河滨大楼咖啡厅', blade: '珈琲', signBg: '#042F2E', signFg: '#99F6E4', interiorType: 'cafe_florist', npcGreeting: '咖啡师：苏州河畔河滨大楼，窗边位置最出片！' },
    { id: 'sh_nb_6', x: 1920, y: 790, w: 256, d: 184, floors: 2, shStyle: 'nanjing_artdeco', enterable: true, sign: '阿婆葱油拌面馆', blade: '拌面', signBg: '#451A03', signFg: '#FDE047', interiorType: 'bbq_restaurant', npcGreeting: '老板娘：现炸开洋葱油拌面，快找张桌子坐下！' },
    { id: 'sh_nb_7', x: 2220, y: 780, w: 256, d: 192, floors: 3, shStyle: 'nanjing_artdeco', enterable: true, sign: '全家24H北外滩店', blade: '24H', signBg: '#065F46', signFg: '#FEF08A', shopType: 'convenience', interiorType: 'convenience', npcGreeting: '店员：热腾腾关东煮和饭团刚补满货架！' },
    { id: 'sh_nb_8', x: 2900, y: 760, w: 264, d: 196, floors: 3, shStyle: 'bund_classic', enterable: true, sign: '北外滩海事公馆', blade: '海事', signBg: '#064E3B', signFg: '#FDE047', interiorType: 'hotel_banquet', npcGreeting: '老船长：南望陆家嘴大弯，这才是老上海最绝的江景！' },
    { id: 'sh_nb_9', x: 3200, y: 760, w: 256, d: 196, floors: 4, shStyle: 'nanjing_corner', hasCornerDrum: true, cornerSide: 'left', hasTurret: true, enterable: true, sign: '上海大厦江景厅', blade: '大厦', signBg: '#7F1D1D', signFg: '#FEF08A', interiorType: 'hotel_banquet', npcGreeting: '门童：欢迎光临苏州河口百年地标上海大厦！' },
    { id: 'sh_nb_10', x: 3490, y: 770, w: 248, d: 192, floors: 3, shStyle: 'bund_classic', enterable: true, sign: '浦江饭店礼查厅', blade: '浦江', signBg: '#1E3A8A', signFg: '#FDE047', interiorType: 'bank_auction', npcGreeting: '大堂经理：外白渡桥北端，百年礼查厅欢迎参观！' },

    // ---- Nanjing East Road Pedestrian Mall North Row (`y = 1880..2092`, flanking mall at y=2270) ----
    { id: 'sh_nj_n1', x: 1020, y: 1884, w: 256, d: 196, floors: 3, shStyle: 'nanjing_corner', hasCornerDrum: true, cornerSide: 'left', hasTurret: true, enterable: true, sign: '南京路永安百货', blade: '百货', signBg: '#7F1D1D', signFg: '#FEF08A', interiorType: 'bank_auction', npcGreeting: '老百货经理：南京路百年霓虹不夜城，请进大厅选购！' },
    { id: 'sh_nj_n2', x: 1300, y: 1892, w: 224, d: 188, floors: 3, shStyle: 'nanjing_artdeco', roofStyle: 'mansard', enterable: true, sign: '泰康食品老字号', blade: '泰康', signBg: '#7C2D12', signFg: '#FEF08A', interiorType: 'convenience', npcGreeting: '售货员：鲜肉月饼、万年青饼干满满一货架！' },
    { id: 'sh_nj_n3', x: 1550, y: 1892, w: 256, d: 188, floors: 2, shStyle: 'nanjing_artdeco', enterable: true, sign: '沈大成蟹粉生煎', blade: '生煎', signBg: '#451A03', signFg: '#FDE047', shopType: 'bbq', interiorType: 'bbq_restaurant', npcGreeting: '生煎大师傅：刚出锅的爆汁蟹粉生煎，找座开吃！' },
    { id: 'sh_nj_n4', x: 1830, y: 1892, w: 224, d: 188, floors: 3, shStyle: 'nanjing_artdeco', enterable: true, sign: '老凤祥银楼旗舰', blade: '银楼', signBg: '#450A0A', signFg: '#FACC15', interiorType: 'bank_auction', npcGreeting: '大掌柜：百年金银首饰，欢迎进店鉴赏！' },
    { id: 'sh_nj_n5', x: 2080, y: 1892, w: 256, d: 188, floors: 2, shStyle: 'nanjing_artdeco', enterable: true, sign: '好德24H便利店', blade: '24H', signBg: '#065F46', signFg: '#FEF08A', shopType: 'convenience', interiorType: 'convenience', npcGreeting: '店员：光明冰砖、冰镇汽水和零食刚补满货架！' },
    { id: 'sh_nj_n6', x: 2360, y: 1884, w: 256, d: 196, floors: 3, shStyle: 'nanjing_artdeco', roofStyle: 'mansard', enterable: true, sign: '魔都闪送总驿站', blade: '闪送', signBg: '#431407', signFg: '#FDBA74', interiorType: 'rider_metro_hub', npcGreeting: '调度站长：外滩弧岸和陆家嘴半岛的加急单刚派下来！' },
    { id: 'sh_nj_n7', x: 2900, y: 1884, w: 256, d: 196, floors: 3, shStyle: 'nanjing_corner', hasCornerDrum: true, cornerSide: 'right', hasTurret: true, enterable: true, sign: '第一百货商店', blade: '一商', signBg: '#881337', signFg: '#FEF08A', interiorType: 'bookstore_shop', npcGreeting: '柜长：欢迎光临南京东路第一百货！' },
    { id: 'sh_nj_n8', x: 3180, y: 1892, w: 224, d: 188, floors: 3, shStyle: 'nanjing_artdeco', enterable: true, sign: '黑胶电玩唱片行', blade: '黑胶', signBg: '#083344', signFg: '#22D3EE', interiorType: 'arcade_vinyl_studio', npcGreeting: '店长：复古黑胶与咖啡吧台全天开放！' },
    { id: 'sh_nj_n9', x: 3420, y: 1888, w: 212, d: 192, floors: 4, shStyle: 'bund_classic', enterable: true, sign: '和平饭店北楼', blade: '和平', signBg: '#064E3B', signFg: '#FDE047', interiorType: 'hotel_banquet', npcGreeting: '领班：爵士乐响起来了，请进大厅歇脚！' },

    // ---- Nanjing East Road South Row (`y = 2428..2616`) ----
    { id: 'sh_nj_s1', x: 1020, y: 2430, w: 256, d: 184, floors: 2, shStyle: 'nanjing_artdeco', enterable: true, sign: '新雅粤菜酒楼', blade: '新雅', signBg: '#7F1D1D', signFg: '#FEF08A', interiorType: 'bbq_restaurant', npcGreeting: '大厨：广式叉烧与滑蛋虾仁马上上桌！' },
    { id: 'sh_nj_s2', x: 1300, y: 2430, w: 224, d: 184, floors: 3, shStyle: 'nanjing_artdeco', roofStyle: 'mansard', enterable: true, sign: '朵云轩书画斋', blade: '书画', signBg: '#1E293B', signFg: '#FDE68A', interiorType: 'bookstore_shop', npcGreeting: '掌柜：笔墨纸砚、古籍书画满架皆是！' },
    { id: 'sh_nj_s3', x: 1550, y: 2430, w: 256, d: 184, floors: 2, shStyle: 'nanjing_artdeco', enterable: true, sign: '邵万生糟醉铺', blade: '糟醉', signBg: '#451A03', signFg: '#FDE047', interiorType: 'convenience', npcGreeting: '伙计：正宗黄泥螺和醉蟹刚启封！' },
    { id: 'sh_nj_s4', x: 1830, y: 2430, w: 224, d: 184, floors: 3, shStyle: 'nanjing_corner', hasCornerDrum: true, cornerSide: 'right', enterable: true, sign: '中央商场咖啡屋', blade: '珈琲', signBg: '#14532D', signFg: '#BBF7D0', interiorType: 'cafe_florist', npcGreeting: '店长：手冲拿铁配上现烤司康，请进！' },
    { id: 'sh_nj_s5', x: 2080, y: 2430, w: 256, d: 184, floors: 2, shStyle: 'nanjing_artdeco', enterable: true, sign: '老正兴本帮菜', blade: '本帮', signBg: '#7C2D12', signFg: '#FDE047', interiorType: 'bbq_restaurant', npcGreeting: '主厨：浓油赤酱红烧肉出锅喽！' },
    { id: 'sh_nj_s6', x: 2360, y: 2430, w: 256, d: 184, floors: 3, shStyle: 'nanjing_artdeco', enterable: true, sign: '罗森24H南京路店', blade: '24H', signBg: '#0C4A6E', signFg: '#BAE6FD', shopType: 'convenience', interiorType: 'convenience', npcGreeting: '店员：冰镇饮料在最里面冷柜里！' },
    { id: 'sh_nj_s7', x: 2900, y: 2430, w: 256, d: 184, floors: 3, shStyle: 'nanjing_artdeco', enterable: true, sign: '外滩源汇丰楼', blade: '汇丰', signBg: '#0F172A', signFg: '#FACC15', interiorType: 'bank_auction', npcGreeting: '顾问：请进大厅贵宾区休憩！' },
    { id: 'sh_nj_s8', x: 3180, y: 2430, w: 224, d: 184, floors: 3, shStyle: 'bund_classic', enterable: true, sign: '外滩二十号花坊', blade: '花坊', signBg: '#831843', signFg: '#FBCFE8', interiorType: 'cafe_florist', npcGreeting: '花艺师：新鲜白兰花与玫瑰刚送达！' },
    { id: 'sh_nj_s9', x: 3420, y: 2430, w: 212, d: 184, floors: 4, shStyle: 'bund_classic', enterable: true, sign: '沙逊洋行旧址', blade: '洋行', signBg: '#1E3A8A', signFg: '#FEF08A', interiorType: 'bookstore_shop', npcGreeting: '讲解员：欢迎走进外滩百年老建筑内部！' },

    // ---- The Bund Crescent Neoclassical Row (外滩万国建筑博览群, x = 3240..3560, y = 2960..4560) ----
    { id: 'sh_bd_1', x: 3250, y: 2980, w: 280, d: 192, floors: 4, shStyle: 'bund_classic', enterable: true, sign: '外滩十八号婚宴厅', blade: '外滩', signBg: '#881337', signFg: '#FEF08A', interiorType: 'hotel_banquet', npcGreeting: '宴会总管：推窗即是黄浦江大弯与东方明珠夜景！' },
    { id: 'sh_bd_2', x: 3250, y: 3240, w: 280, d: 192, floors: 3, shStyle: 'bund_classic', enterable: true, sign: '外滩十四号书局', blade: '书局', signBg: '#172554', signFg: '#FDE047', interiorType: 'bookstore_shop', npcGreeting: '店员：海派建筑画册与绝版老地图尽在书架！' },
    { id: 'sh_bd_3', x: 3250, y: 3500, w: 280, d: 192, floors: 4, shStyle: 'bund_classic', enterable: true, sign: '外滩十二号银行', blade: '金融', signBg: '#0C4A6E', signFg: '#38BDF8', interiorType: 'bank_auction', npcGreeting: '行长：经典花岗岩穹顶大厅向公众开放！' },
    { id: 'sh_bd_4', x: 3250, y: 3760, w: 280, d: 192, floors: 3, shStyle: 'bund_classic', enterable: true, sign: '百乐门爵士公馆', blade: '爵士', signBg: '#3B0764', signFg: '#FDE047', interiorType: 'arcade_vinyl_studio', npcGreeting: '领班：夜上海黑胶舞池与沙发卡座今夜满座！' },
    { id: 'sh_bd_5', x: 3250, y: 4020, w: 280, d: 192, floors: 3, shStyle: 'bund_classic', enterable: true, sign: '外滩三号画廊咖啡', blade: '珈琲', signBg: '#064E3B', signFg: '#A7F3D0', interiorType: 'cafe_florist', npcGreeting: '侍者：临窗眺望黄浦江游轮，来一杯手冲吧！' },
    { id: 'sh_bd_6', x: 3250, y: 4280, w: 280, d: 192, floors: 3, shStyle: 'bund_classic', enterable: true, sign: '十六铺码头小卖铺', blade: '码头', signBg: '#065F46', signFg: '#FEF08A', shopType: 'convenience', interiorType: 'convenience', npcGreeting: '老板：十六铺老码头汽水雪糕全天不断货！' },

    // ---- Xintiandi Shikumen Lilong Courtyard Blocks (红青砖石库门里弄, x = 1040..1920) ----
    { id: 'sh_sk_1', x: 1050, y: 3020, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '新天地石库门茶馆', blade: '茶馆', signBg: '#450A0A', signFg: '#FDE68A', interiorType: 'cafe_florist', npcGreeting: '弄堂阿婆：乌漆大门石库门里厢请，桂花酒酿圆子甜得很！' },
    { id: 'sh_sk_2', x: 1340, y: 3020, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '步高里老宅人家', blade: '步高', signBg: '#7F1D1D', signFg: '#FEF08A', interiorType: 'shikumen_home', npcGreeting: '阿叔：欢迎来老上海客堂间坐坐，木桌板凳刚擦干净！' },
    { id: 'sh_sk_3', x: 1630, y: 3020, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '兴业里手作咖啡', blade: '珈琲', signBg: '#064E3B', signFg: '#A7F3D0', interiorType: 'cafe_florist', npcGreeting: '店长：青砖红瓦老宅里的精品烘豆屋！' },
    { id: 'sh_sk_4', x: 1050, y: 3440, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '张园烟纸杂货铺', blade: '杂货', signBg: '#451A03', signFg: '#FDE047', shopType: 'convenience', interiorType: 'convenience', npcGreeting: '爷叔：老式糖果、饮料、日用百货啥都有！' },
    { id: 'sh_sk_5', x: 1340, y: 3440, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '田子坊复古书屋', blade: '书屋', signBg: '#1E3A8A', signFg: '#BAE6FD', interiorType: 'bookstore_shop', npcGreeting: '店主：阁楼老书与明信片欢迎随手翻阅！' },
    { id: 'sh_sk_6', x: 1630, y: 3440, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '阿娘黄鱼面馆', blade: '面馆', signBg: '#7C2D12', signFg: '#FDE047', interiorType: 'bbq_restaurant', npcGreeting: '面师傅：奶白汤雪菜黄鱼面，乘热吃！' },
    { id: 'sh_sk_7', x: 1050, y: 3860, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '老弄堂客堂间', blade: '里弄', signBg: '#450A0A', signFg: '#FDE68A', interiorType: 'shikumen_home', npcGreeting: '奶奶：进来乘凉吧，风扇开着呢！' },
    { id: 'sh_sk_8', x: 1340, y: 3860, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '泰康路黑胶酒吧', blade: '黑胶', signBg: '#3B0764', signFg: '#F472B6', interiorType: 'arcade_vinyl_studio', npcGreeting: 'DJ：爵士唱片正在转，沙发区请坐！' },
    { id: 'sh_sk_9', x: 1630, y: 3860, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '一大会址纪念轩', blade: '纪念', signBg: '#7F1D1D', signFg: '#FDE047', interiorType: 'shikumen_home', npcGreeting: '馆员：红青砖石库门原貌保存至今！' },
    { id: 'sh_sk_10', x: 1050, y: 4280, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '复兴里点心铺', blade: '点心', signBg: '#451A03', signFg: '#FEF08A', interiorType: 'bbq_restaurant', npcGreeting: '师傅：刚出炉的条头糕和双酿团！' },
    { id: 'sh_sk_11', x: 1340, y: 4280, w: 256, d: 184, floors: 2, shStyle: 'shikumen', enterable: true, sign: '老城厢五金杂货', blade: '杂货', signBg: '#065F46', signFg: '#FEF08A', interiorType: 'convenience', npcGreeting: '老板：缺啥小物件随便挑！' },

    // ---- Yuyuan Old Town Jiangnan Classical Wings (豫园粉墙黛瓦, surrounding lotus pond at 2520,4040) ----
    { id: 'sh_yy_1', x: 2040, y: 3020, w: 256, d: 184, floors: 2, shStyle: 'yuyuan', enterable: true, sign: '绿波廊本帮酒楼', blade: '绿波', signBg: '#7F1D1D', signFg: '#FEF08A', interiorType: 'bbq_restaurant', npcGreeting: '跑堂：招牌八宝鸭、眉毛酥热腾腾上桌！' },
    { id: 'sh_yy_2', x: 2380, y: 3010, w: 280, d: 188, floors: 2, shStyle: 'yuyuan', enterable: true, sign: '豫园南翔馒头殿', blade: '小笼', signBg: '#7F1D1D', signFg: '#FEF08A', interiorType: 'bbq_restaurant', npcGreeting: '点心掌柜：九曲桥畔皮薄汁多的南翔灌汤小笼包出笼喽！' },
    { id: 'sh_yy_3', x: 2740, y: 3020, w: 256, d: 184, floors: 2, shStyle: 'yuyuan', enterable: true, sign: '城隍庙点心楼', blade: '点心', signBg: '#451A03', signFg: '#FDE047', interiorType: 'bbq_restaurant', npcGreeting: '掌柜：五香豆与梨膏糖就在收银台旁！' },
    { id: 'sh_yy_4', x: 2040, y: 3360, w: 248, d: 184, floors: 2, shStyle: 'yuyuan', enterable: true, sign: '九曲桥茶肆书房', blade: '茶肆', signBg: '#064E3B', signFg: '#A7F3D0', interiorType: 'cafe_florist', npcGreeting: '茶女：碧螺春配绿豆糕，临池慢品！' },
    { id: 'sh_yy_5', x: 2750, y: 3360, w: 248, d: 184, floors: 2, shStyle: 'yuyuan', enterable: true, sign: '老庙古玩工艺铺', blade: '工艺', signBg: '#450A0A', signFg: '#FACC15', interiorType: 'bookstore_shop', npcGreeting: '店主：剪纸、折扇、青花瓷器满架琳琅！' },
    { id: 'sh_yy_6', x: 2380, y: 4380, w: 280, d: 180, floors: 2, shStyle: 'yuyuan', enterable: true, sign: '豫园南苑茶楼', blade: '茶楼', signBg: '#14532D', signFg: '#FEF08A', interiorType: 'cafe_florist', npcGreeting: '掌柜：穿过荷花池便是安静雅致的南苑茶楼！' },

    // ---- Pudong Lujiazui Modern Financial District (浦东陆家嘴, 4800..7260) ----
    { id: 'sh_pd_1', x: 4860, y: 2820, w: 288, d: 196, floors: 4, shStyle: 'pudong_modern', enterable: true, sign: '陆家嘴环球银行', blade: '金融', signBg: '#0C4A6E', signFg: '#38BDF8', interiorType: 'bank_auction', npcGreeting: '投行总裁：百亿跨国并购黑卡结算中心已就绪！' },
    { id: 'sh_pd_2', x: 5220, y: 2820, w: 260, d: 192, floors: 3, shStyle: 'pudong_modern', enterable: true, sign: '正大广场咖啡厅', blade: '正大', signBg: '#064E3B', signFg: '#A7F3D0', interiorType: 'cafe_florist', npcGreeting: '咖啡师：面向明珠大圆环的落地窗咖啡馆！' },
    { id: 'sh_pd_3', x: 5560, y: 2820, w: 260, d: 192, floors: 3, shStyle: 'pudong_modern', enterable: true, sign: '7-11陆家嘴旗舰店', blade: '24H', signBg: '#065F46', signFg: '#FEF08A', shopType: 'convenience', interiorType: 'convenience', npcGreeting: '店员：白领最爱的三明治、美式和饮料都在冷柜！' },
    { id: 'sh_pd_4', x: 6420, y: 2820, w: 280, d: 196, floors: 4, shStyle: 'pudong_modern', enterable: true, sign: '国金中心精品廊', blade: '国金', signBg: '#1E3A8A', signFg: '#FDE047', interiorType: 'bookstore_shop', npcGreeting: '经理：欢迎光临陆家嘴国金中心！' },
    { id: 'sh_pd_5', x: 6780, y: 2820, w: 260, d: 192, floors: 3, shStyle: 'pudong_modern', enterable: true, sign: '震旦国际艺术厅', blade: '震旦', signBg: '#3B0764', signFg: '#BAE6FD', interiorType: 'arcade_vinyl_studio', npcGreeting: '策展人：江景落地窗艺术 Lounge 开放中！' },
    { id: 'sh_pd_6', x: 4860, y: 3520, w: 304, d: 196, floors: 4, shStyle: 'pudong_modern', enterable: true, sign: '苏氏陆家嘴重工', blade: '重工', signBg: '#451A03', signFg: '#FACC15', interiorType: 'mecha_lab', npcGreeting: '机甲总师：鎏金财阀机甲正在陆家嘴地下核芯充能！' },
    { id: 'sh_pd_7', x: 5260, y: 3520, w: 260, d: 192, floors: 3, shStyle: 'pudong_modern', enterable: true, sign: '花旗大厦白领食堂', blade: '食堂', signBg: '#7C2D12', signFg: '#FDE047', interiorType: 'bbq_restaurant', npcGreeting: '厨师：现炒小碗菜与商务套餐，请坐！' },
    { id: 'sh_pd_8', x: 5600, y: 3520, w: 260, d: 192, floors: 3, shStyle: 'pudong_modern', enterable: true, sign: '世纪大道运动补给站', blade: '24H', signBg: '#065F46', signFg: '#FEF08A', shopType: 'convenience', interiorType: 'convenience', npcGreeting: '店员：运动饮料、毛巾和能量棒货架全满！' },
    { id: 'sh_pd_9', x: 6420, y: 3520, w: 280, d: 192, floors: 4, shStyle: 'pudong_modern', enterable: true, sign: '浦东滨江金融书局', blade: '书局', signBg: '#172554', signFg: '#BAE6FD', interiorType: 'bookstore_shop', npcGreeting: '书店员：整面墙落地书架与阅读长凳请自便！' },
    { id: 'sh_pd_10', x: 6780, y: 3520, w: 260, d: 192, floors: 3, shStyle: 'pudong_modern', enterable: true, sign: '滨江运动俱乐部', blade: '运动', signBg: '#0C4A6E', signFg: '#38BDF8', interiorType: 'cafe_florist', npcGreeting: '教练：网球场与篮球场就在马路对面！' },

    // ---- 2 Sculptural Organic Curved Glass Pavilions inside Lujiazui Park ----
    { id: 'sh_pd_pav1', x: 5980, y: 1320, w: 240, d: 168, shStyle: 'pudong_pavilion', isFluidPavilion: true, rotY: 0.28, enterable: false },
    { id: 'sh_pd_pav2', x: 5140, y: 2320, w: 248, d: 168, shStyle: 'pudong_pavilion', isFluidPavilion: true, rotY: -0.22, enterable: false },
  ],
  props: [
    // Interactive street flavor props placed safely outside water & car road lanes (Nanjing East Rd pedestrian mall)
    { kind: 'scooter', x: 1640, y: 2290, color: '#FACC15', deliveryBox: true },
    { kind: 'scooter', x: 2560, y: 2290, color: '#38BDF8', deliveryBox: true },
  ],
  infrastructure3D: [
    // 2 Iconic Huangpu Cable-Stayed Bridges (North Bend + South Bund) — exact GLB deck/ramp profiles
    {
      kind: 'arched_bridge', x: 4890, y: 1080,
      wM: 19.2 * 1.18, dM: 4.8 * 1.06,
      rotationY: -0.82,
      style: 'jade',
      bridgeProfile: 'cable_bridge',
      mainHalfSpanM: 7.8 * 1.18,
      rampLenM: 1.8 * 1.18,
      deckBaseTopM: 0.56 * 1.08,
      archRiseM: 0.24 * 1.08,
      rampEndTopM: 0.08 * 1.08,
      visualHandledByGlb: true,
    },
    {
      kind: 'arched_bridge', x: 4080, y: 4680,
      wM: 19.2 * 1.14, dM: 4.8 * 1.06,
      rotationY: 0.04,
      style: 'jade',
      bridgeProfile: 'cable_bridge',
      mainHalfSpanM: 7.8 * 1.14,
      rampLenM: 1.8 * 1.14,
      deckBaseTopM: 0.56 * 1.08,
      archRiseM: 0.24 * 1.08,
      rampEndTopM: 0.08 * 1.08,
      visualHandledByGlb: true,
    },
    // 4 Suzhou Creek Bridges: Waibaidu (`外白渡桥`), Henan Rd, Tibet Rd (east & west!)
    {
      kind: 'arched_bridge', x: 3730, y: 1444,
      wM: 4.4 * 1.14, dM: 12.0 * 0.98,
      rotate90: true,
      rotationY: 0,
      style: 'wood',
      bridgeProfile: 'flat_ramp',
      mainHalfSpanM: 4.6 * 0.98,
      rampLenM: 1.4 * 0.98,
      deckBaseTopM: 0.68 * 1.08,
      rampEndTopM: 0.08 * 1.08,
      visualHandledByGlb: true,
    },
    { kind: 'arched_bridge', x: 2780, y: 1545, wM: 5.2, dM: 7.4, style: 'jade', rotate90: true },
    { kind: 'arched_bridge', x: 1680, y: 1500, wM: 5.2, dM: 7.4, style: 'jade', rotate90: true },
    { kind: 'arched_bridge', x: 900, y: 1540, wM: 5.4, dM: 7.4, style: 'jade', rotate90: true },
    // Yuyuan Jiuqu Zigzag Lotus Bridge — exact 1:1 mitered polyline deck & N/S ramps
    {
      kind: 'arched_bridge', x: 2460, y: 4036,
      wM: 4.6, dM: 18.4,
      rotate90: true,
      style: 'jade',
      bridgeProfile: 'jiuqu_zigzag',
      mainHalfSpanM: 8.1,
      rampLenM: 1.1,
      deckBaseTopM: 0.44,
      rampEndTopM: 0.08,
      halfWalkM: 0.92,
      zigzagPtsM: [
        [0.0, -9.2],
        [0.0, -8.1],
        [0.0, -6.5],
        [1.35, -4.5],
        [-1.35, -2.1],
        [1.35, 0.3],
        [-1.35, 2.7],
        [1.35, 5.0],
        [0.0, 6.6],
        [0.0, 8.1],
        [0.0, 9.2],
      ],
      visualHandledByGlb: true,
    },
  ],
  initialMounts: [
    { kind: 'flash_scooter', x: 1680, y: 2270 },
    { kind: 'flash_scooter', x: 3680, y: 2400 },
    { kind: 'flame_chopper', x: 3680, y: 3440 },
    { kind: 'flash_scooter', x: 5400, y: 2500 },
    { kind: 'flame_chopper', x: 5600, y: 3620 },
  ],
  weaponSpawns: [
    { weaponId: 'dragon_blade', x: 3680, y: 2180 },
    { weaponId: 'smg_dual', x: 2260, y: 2270 },
    { weaponId: 'gatling_gold', x: 5200, y: 4400 },
    { weaponId: 'grenade_launcher', x: 5600, y: 2560 },
  ],
  lights: [
    { x: 1660, y: 2270, r: 440, color: '#FEF08A', intensity: 0.88 },
    { x: 3680, y: 2380, r: 480, color: '#FFD28A', intensity: 0.92 },
    { x: 3730, y: 1444, r: 420, color: '#38BDF8', intensity: 0.86 },
    { x: 5600, y: 1980, r: 540, color: '#F472B6', intensity: 0.94 },
    { x: 2520, y: 4040, r: 420, color: '#FB923C', intensity: 0.88 },
    { x: 460, y: 3740, r: 460, color: '#FEF3C7', intensity: 0.82 },
    { x: 6440, y: 4420, r: 480, color: '#FEF3C7', intensity: 0.84 },
  ],
  pedestrianNetwork: {
    hLanes: [1080, 2180, 2360, 3360, 4920],
    vLanes: [760, 3600, 4800, 6240],
  },
  episodeStages: {
    urban_ep01: {
      name: '小上海 · 南京路步行街至外滩和平饭店弧岸婚宴',
      zones: [
        { name: '一幕 · 南京东路沈大成生煎与闪送总站', x: 1680, y: 2270 },
        { name: '二幕 · 外滩弧形江堤与海关钟楼', x: 3660, y: 2660 },
        { name: '三幕 · 外滩十八号黄浦江景婚宴厅', x: 3600, y: 3140 },
      ],
    },
    urban_ep02: {
      name: '小上海 · 暴雨夜苏州河外白渡桥至陆家嘴环球银行',
      zones: [
        { name: '一幕 · 南京路步行街暴雨护单突围', x: 2220, y: 2270 },
        { name: '二幕 · 苏州河【外白渡钢桥】汇流防线', x: 3730, y: 1444 },
        { name: '三幕 · 跨斜拉桥直抵陆家嘴环球银行', x: 5000, y: 3060 },
      ],
    },
    urban_ep03: {
      name: '小上海 · 新天地石库门里弄至豫园与百乐门夜宴',
      zones: [
        { name: '一幕 · 新天地石库门鱼骨里弄', x: 1460, y: 3320 },
        { name: '二幕 · 豫园九曲荷花池与南翔小笼殿', x: 2520, y: 3320 },
        { name: '三幕 · 南外滩百乐门爵士公馆黑卡对决', x: 3580, y: 3900 },
      ],
    },
    urban_ep04: {
      name: '小上海 · 黄浦江斜拉大桥至陆家嘴运动公园与停机坪',
      zones: [
        { name: '一幕 · 黄浦江北斜拉跨江大桥拦截线', x: 4890, y: 1080 },
        { name: '二幕 · 陆家嘴滨江大道网球篮球公园', x: 6080, y: 4120 },
        { name: '三幕 · 陆家嘴高空天台停机坪决战', x: 5200, y: 4400 },
      ],
    },
    urban_ep05: {
      name: '小上海 · 东方明珠环形天桥至摩天三件套机甲终战',
      zones: [
        { name: '一幕 · 东方明珠明珠环形天桥广场', x: 5600, y: 2520 },
        { name: '二幕 · 上海中心与金茂大厦金融核芯', x: 6320, y: 2280 },
        { name: '三幕 · 苏氏陆家嘴重工鎏金机甲终战', x: 5040, y: 3780 },
      ],
    },
  },
};

// ==================== 剧本二：腾云驾雾【九霄云海六大仙峰】(160m × 112m) ====================
export const WORLD_XIANXIA = {
  id: 'world_xianxia_peaks',
  sceneId: 'ep02_cultivation_sys',
  name: '九霄云海六大仙峰（药园/集市/演武台/大殿/万法藏经塔）',
  base: 'cloud_sea',
  districts: [
    { id: 'peak_herb', name: '西北仙峰 · 百草灵药园与太虚丹火洞府', x0: 0, y0: 0, x1: 1536, y1: 1664, spawn: { x: 780, y: 1060 } },
    { id: 'peak_bazaar', name: '西南仙峰 · 修真仙家集市与迎仙山门', x0: 0, y0: 1760, x1: 1536, y1: 3584, spawn: { x: 780, y: 2560 } },
    { id: 'peak_arena', name: '中央主峰 · 太极八卦九霄演武台', x0: 1600, y0: 640, x1: 2688, y1: 2944, spawn: { x: 2144, y: 1720 } },
    { id: 'peak_palace', name: '中北主峰 · 凌霄宗门大殿与九龙鼎坛', x0: 2752, y0: 0, x1: 3968, y1: 1664, spawn: { x: 3360, y: 960 } },
    { id: 'peak_pagoda', name: '极东圣峰 · 七层万法藏经功法宝塔', x0: 4000, y0: 0, x1: 5120, y1: 1728, spawn: { x: 4544, y: 1180 } },
    { id: 'peak_tribulation', name: '东南雷峰 · 镇妖灵渊与九霄渡劫仙窟', x0: 2752, y0: 1824, x1: 5120, y1: 3584, spawn: { x: 3560, y: 2480 } },
  ],
  // Only summit plazas & cloud-sea abyssal reefs (base terrain is rolling celestial cloud sea!)
  rects: [
    { c: 4, r: 4, w: 41, h: 42, t: 'jade_plaza' },
    { c: 4, r: 58, w: 41, h: 48, t: 'wood_deck' },
    { c: 52, r: 24, w: 30, h: 64, t: 'bagua_plaza' },
    { c: 88, r: 4, w: 34, h: 43, t: 'jade_plaza' },
    { c: 127, r: 5, w: 30, h: 46, t: 'jade_plaza' },
    { c: 88, r: 60, w: 68, h: 46, t: 'stone_plaza' },
  ],
  grassZones: [],
  // High-Altitude Mountain Summit Spirit Springs (elevated RIGHT ON TOP of the Mountain Peaks!)
  waterPools3D: [
    {
      id: 'xx_pool_herb_spring',
      x: 864, y: 768, w: 448, h: 256, depthM: 0.95,
      elevationPx: 78,
      style: 'jade_spring',
    },
    {
      id: 'xx_pool_dragon_abyss',
      x: 3040, y: 2560, w: 640, h: 384, depthM: 1.35,
      elevationPx: 86,
      style: 'jade_spring',
    },
  ],
  // 6 Towering 3D Immortal Mountain Peaks floating above the Celestial Cloud Sea!
  elevatedPlateaus3D: [
    // Peak 1 (NW): 百草灵药园峰
    {
      id: 'peak_herb_garden',
      x: 128,
      y: 128,
      w: 1312,
      h: 1344,
      heightPx: 78,
      style: 'xianxia_peak',
      cliffColor: '#2E4C5C',
      topColor: '#CFE5DF',
      stairs: [],
      waterfall: { side: 'south', offsetPx: 980, widthPx: 112 },
      grotto: {
        id: 'grotto_alchemy',
        relX: 128,
        relY: 56,
        w: 448,
        h: 320,
        zHeight: 116,
        doorWidthPx: 128,
        title: '太虚丹火洞府',
        style: 'alchemy_cave',
        rockColor: '#3F3A4D',
        crystalColor: '#FB923C',
      },
    },
    // Peak 2 (SW): 仙家坊市集市峰
    {
      id: 'peak_bazaar_market',
      x: 128,
      y: 1856,
      w: 1312,
      h: 1536,
      heightPx: 74,
      style: 'xianxia_peak',
      cliffColor: '#334E5E',
      topColor: '#E2DCCB',
      stairs: [],
    },
    // Peak 3 (Center): 太极九霄演武台主峰
    {
      id: 'peak_martial_arena',
      x: 1664,
      y: 768,
      w: 960,
      h: 2048,
      heightPx: 88,
      style: 'xianxia_peak',
      cliffColor: '#284556',
      topColor: '#D8ECE8',
      stairs: [],
    },
    // Peak 4 (North-Center/NE): 凌霄宗门大殿主峰
    {
      id: 'peak_sovereign_hall',
      x: 2816,
      y: 128,
      w: 1088,
      h: 1376,
      heightPx: 106,
      style: 'xianxia_peak',
      cliffColor: '#2B3F54',
      topColor: '#EFECE1',
      stairs: [],
    },
    // Peak 5 (Far-East): 七层万法藏经功法宝塔峰
    {
      id: 'peak_scripture_pagoda',
      x: 4064,
      y: 160,
      w: 960,
      h: 1472,
      heightPx: 114,
      style: 'xianxia_peak',
      cliffColor: '#2A3A4E',
      topColor: '#E2E8F0',
      stairs: [],
      waterfall: { side: 'south', offsetPx: 680, widthPx: 112 },
      grotto: {
        id: 'grotto_sword_tomb',
        relX: 224,
        relY: 56,
        w: 480,
        h: 320,
        zHeight: 122,
        doorWidthPx: 132,
        title: '紫霄藏剑洞府',
        style: 'sword_cave',
        rockColor: '#2E3B4E',
        crystalColor: '#38BDF8',
      },
    },
    // Peak 6 (SE): 镇妖渡劫雷渊峰
    {
      id: 'peak_tribulation_abyss',
      x: 2816,
      y: 1920,
      w: 2176,
      h: 1472,
      heightPx: 86,
      style: 'xianxia_peak',
      cliffColor: '#2D2A4A',
      topColor: '#CBD5E1',
      stairs: [],
      grotto: {
        id: 'grotto_tribulation',
        relX: 1440,
        relY: 224,
        w: 512,
        h: 352,
        zHeight: 124,
        doorWidthPx: 132,
        title: '九霄雷劫仙窟',
        style: 'sword_cave',
        rockColor: '#312E52',
        crystalColor: '#A855F7',
      },
    },
  ],
  // 8 Cloud-Surfing Launch Docks (`祥云腾云渡口` — step on or press [E]/[F] to soar across the Cloud Sea between ANY peaks!)
  cloudDocks3D: [
    { id: 'cd_herb', name: '百草峰·祥云渡', x: 1360, y: 1120, elevationPx: 78 },
    { id: 'cd_bazaar', name: '坊市峰·祥云渡', x: 1360, y: 2360, elevationPx: 74 },
    { id: 'cd_arena_w', name: '演武峰·西云台', x: 1744, y: 1720, elevationPx: 88 },
    { id: 'cd_arena_e', name: '演武峰·东云台', x: 2544, y: 1720, elevationPx: 88 },
    { id: 'cd_palace', name: '凌霄殿·祥云渡', x: 3360, y: 1400, elevationPx: 106 },
    { id: 'cd_pagoda', name: '藏经塔·祥云渡', x: 4160, y: 1360, elevationPx: 114 },
    { id: 'cd_trib', name: '渡劫峰·祥云渡', x: 3360, y: 2020, elevationPx: 86 },
  ],
  // Enterable Immortal Halls perched atop the 6 Floating Mountain Peaks!
  buildings: [
    // Peak 1 (Herb Garden Peak): 瑶池百草灵药庐 & 紫阳九转神丹阁
    { id: 'xx_b1', x: 192, y: 1024, w: 352, d: 184, floors: 2, pagoda: true, wall: '#E5DAC4', trim: '#0F766E', roof: '#0F766E', sign: '瑶池百草灵药庐', blade: '药园', signBg: '#064E3B', signFg: '#6EE7B7', interiorType: 'alchemy_hall', npcGreeting: '药园长老：峰上四畦千年仙草已成熟，采满两株即可开炉炼金丹！' },
    { id: 'xx_b2', x: 896, y: 192, w: 368, d: 184, floors: 3, pagoda: true, wall: '#EFE7D6', trim: '#92400E', roof: '#115E59', sign: '紫阳九转神丹阁', blade: '炼丹', signBg: '#134E4A', signFg: '#FDE047', interiorType: 'alchemy_hall', npcGreeting: '丹鼎宗师：九转神丹鼎火正旺，灵草入鼎立破大境界！' },

    // Peak 2 (Immortal Bazaar Peak): 修真坊市百宝斋 & 青云迎仙山门殿
    { id: 'xx_b3', x: 208, y: 1920, w: 368, d: 192, floors: 3, pagoda: true, wall: '#EFE7D6', trim: '#991B1B', roof: '#1E3A5F', sign: '青云迎仙山门殿', blade: '山门', signBg: '#1E3A8A', signFg: '#93C5FD', interiorType: 'tea_chess_pavilion', npcGreeting: '迎仙执事：踏上崖边【祥云渡口】或按[E]，即可腾云驾雾飞往任意仙峰！' },
    { id: 'xx_b4', x: 896, y: 1920, w: 368, d: 184, floors: 2, pagoda: true, wall: '#E5DAC4', trim: '#B45309', roof: '#0F766E', sign: '仙家坊市百宝斋', blade: '集市', signBg: '#451A03', signFg: '#FACC15', interiorType: 'alchemy_hall', npcGreeting: '坊市大掌柜：符箓、灵丹、飞剑奇珍今日集市大开！' },

    // Peak 3 (Central Martial Arena Peak): 太极九霄演武殿
    { id: 'xx_b5', x: 1936, y: 832, w: 416, d: 192, floors: 3, pagoda: true, wall: '#F5EFE0', trim: '#991B1B', roof: '#1E3A5F', sign: '九霄演武传功殿', blade: '演武', signBg: '#1E3A8A', signFg: '#FDE047', interiorType: 'xianxia_palace', npcGreeting: '演武首座：八角太极擂台之上，以剑证道横扫天骄！' },

    // Peak 4 (Sovereign Hall Main Peak): 凌霄宗门主大殿
    { id: 'xx_b6', x: 3104, y: 192, w: 512, d: 224, floors: 4, pagoda: true, wall: '#FAF3E3', trim: '#991B1B', roof: '#0F172A', sign: '凌霄九重宗主大殿', blade: '大殿', signBg: '#1E293B', signFg: '#FACC15', interiorType: 'xianxia_palace', npcGreeting: '青云宗主：登临九重金顶主殿，俯瞰云海万峰朝宗！' },

    // Peak 5 (Scripture Pagoda Peak): 万法功法管理司
    { id: 'xx_b7', x: 4160, y: 1120, w: 384, d: 184, floors: 3, pagoda: true, wall: '#E7DEC8', trim: '#7F1D1D', roof: '#134E4A', sign: '万法功法执事司', blade: '功法', signBg: '#0F172A', signFg: '#38BDF8', interiorType: 'scripture_library', npcGreeting: '守塔长老：北侧七层【万法藏经宝塔】可参悟护体剑阵与紫霄神雷！' },

    // Peak 6 (Tribulation & Beast Peak): 御兽灵犀阁 & 九幽镇妖塔
    { id: 'xx_b8', x: 2912, y: 1984, w: 384, d: 192, floors: 3, pagoda: true, wall: '#E2E8F0', trim: '#0F766E', roof: '#115E59', sign: '御兽灵犀栖仙阁', blade: '御兽', signBg: '#064E3B', signFg: '#5EEAD4', interiorType: 'xianxia_palace', npcGreeting: '御兽真君：玉麒麟与丹顶仙鹤皆可踏云穿峰！' },
    { id: 'xx_b9', x: 3680, y: 1984, w: 400, d: 192, floors: 4, pagoda: true, wall: '#CBD5E1', trim: '#4C1D95', roof: '#1E1B4B', sign: '九幽锁灵镇妖塔', blade: '镇妖', signBg: '#3B0764', signFg: '#C084FC', interiorType: 'sword_forge', npcGreeting: '镇狱长老：渡劫台天雷滚滚，重剑破尽万魔！' },
  ],
  props: [
    // Alchemy Cauldrons on Herb Peak & Bazaar Peak
    { kind: 'cauldron', x: 640, y: 1180 },
    { kind: 'cauldron', x: 780, y: 2320 },
    { kind: 'incense_burner', x: 3360, y: 680 },
    { kind: 'incense_burner', x: 1920, y: 1420 },
    { kind: 'incense_burner', x: 2368, y: 1420 },
    { kind: 'stone_lantern', x: 1840, y: 2120 },
    { kind: 'stone_lantern', x: 2448, y: 2120 },
    { kind: 'sword_rack', x: 4320, y: 920 },
    { kind: 'spirit_crystal', x: 3840, y: 2820 },
  ],
  // High-Altitude Peak-to-Peak Rainbow Jade Arched Bridges (`云端飞虹仙桥`) spanning directly across the Cloud Sea!
  infrastructure3D: [
    // Peak 1 (Herb) <-> Peak 2 (Bazaar) vertical cloud bridge (`x=780, y=1664`)
    { kind: 'arched_bridge', x: 780, y: 1664, wM: 4.8, dM: 14.2, style: 'jade', rotate90: true, elevationPx: 76 },
    // Peak 1 (Herb) <-> Peak 3 (Martial Arena) horizontal cloud bridge (`x=1552, y=1120`)
    { kind: 'arched_bridge', x: 1552, y: 1120, wM: 9.2, dM: 4.8, style: 'jade', elevationPx: 84 },
    // Peak 2 (Bazaar) <-> Peak 3 (Martial Arena) horizontal cloud bridge (`x=1552, y=2360`)
    { kind: 'arched_bridge', x: 1552, y: 2360, wM: 9.2, dM: 4.8, style: 'jade', elevationPx: 82 },
    // Peak 3 (Martial Arena) <-> Peak 4 (Sovereign Hall) horizontal cloud bridge (`x=2720, y=1120`)
    { kind: 'arched_bridge', x: 2720, y: 1120, wM: 8.6, dM: 4.8, style: 'jade', elevationPx: 98 },
    // Peak 3 (Martial Arena) <-> Peak 6 (Tribulation Peak) horizontal cloud bridge (`x=2720, y=2360`)
    { kind: 'arched_bridge', x: 2720, y: 2360, wM: 8.6, dM: 4.8, style: 'jade', elevationPx: 87 },
    // Peak 4 (Sovereign Hall) <-> Peak 5 (Scripture Pagoda) horizontal cloud bridge (`x=3984, y=860`)
    { kind: 'arched_bridge', x: 3984, y: 860, wM: 7.6, dM: 4.8, style: 'jade', elevationPx: 110 },
    // Peak 5 (Scripture Pagoda) <-> Peak 6 (Tribulation Peak) vertical cloud bridge (`x=4544, y=1776`)
    { kind: 'arched_bridge', x: 4544, y: 1776, wM: 4.8, dM: 11.4, style: 'jade', rotate90: true, elevationPx: 100 },

    { kind: 'grand_archway', x: 780, y: 3120, spanM: 8.2, label: '仙家云海坊市', elevationPx: 74 },
    { kind: 'grand_archway', x: 2144, y: 1220, spanM: 8.0, label: '九霄太极演武台', elevationPx: 88 },
    { kind: 'grand_archway', x: 3360, y: 1140, spanM: 8.4, label: '凌霄九重主殿', elevationPx: 106 },
  ],
  beasts3D: [
    { id: 'bst_dragon_1', kind: 'spirit_dragon', name: '九幽赤炎魔蛟', x: 3360, y: 2740, facing: -1, lore: '镇妖灵潭赤炎魔蛟：盘踞云峰深潭，吐纳雷火灵气！' },
    { id: 'bst_fox_1', kind: 'spirit_fox', name: '百草九尾灵狐', x: 1080, y: 1120, facing: -1, patrol: true, patrolSpeed: 26, patrolRange: 75, lore: '百草仙狐：守护药园千年紫芝与九阳朱果！' },
    { id: 'bst_qilin_1', kind: 'spirit_qilin', name: '踏云瑞兽玉麒麟', x: 2144, y: 2240, facing: 1, lore: '踏云玉麒麟：护佑九霄演武台！' },
    { id: 'bst_crane_1', kind: 'spirit_crane', name: '坊市迎客仙鹤', x: 620, y: 2780, facing: 1, patrol: true },
    { id: 'bst_crane_2', kind: 'spirit_crane', name: '演武巡天灵鹤', x: 1960, y: 1860, facing: 1, patrol: true },
    { id: 'bst_crane_3', kind: 'spirit_crane', name: '藏经塔凌霄鹤', x: 4680, y: 740, facing: -1, patrol: true },
  ],
  treasures3D: [
    { id: 'tr_gourd', style: 'immortal_gourd', name: '混元紫金丹葫', color: '#FACC15', x: 360, y: 540, lore: '太虚丹火洞府至宝：助炼九转金丹！' },
    { id: 'tr_swords', style: 'sword_array', name: '诛仙七星古剑阵', color: '#38BDF8', x: 2144, y: 1360, lore: '九霄演武台镇坛剑阵！' },
    { id: 'tr_pagoda', style: 'linglong_pagoda', name: '万法天书玉简', color: '#5EEAD4', x: 4544, y: 1020, lore: '万法藏经塔外悬天书：靠近按[E]参悟镇宗神通！' },
    { id: 'tr_gourd_2', style: 'immortal_gourd', name: '九霄紫雷镇魔葫', color: '#A855F7', x: 4460, y: 2780, lore: '九霄雷劫仙窟镇窟法宝！' },
  ],
  initialMounts: [
    { kind: 'flying_sword', x: 880, y: 2680 },
    { kind: 'spirit_crane_mount', x: 960, y: 1180 },
    { kind: 'jade_qilin', x: 2144, y: 2040 },
    { kind: 'flying_sword', x: 3360, y: 1020 },
    { kind: 'spirit_crane_mount', x: 4380, y: 1360 },
  ],
  weaponSpawns: [
    { weaponId: 'greatsword_heavy', x: 4460, y: 640 },
    { weaponId: 'thunder_halberd', x: 2144, y: 1460 },
    { weaponId: 'dragon_blade', x: 520, y: 640 },
    { weaponId: 'thunder_halberd', x: 4220, y: 2680 },
  ],
  lights: [
    { x: 780, y: 880, r: 400, color: '#6EE7B7', intensity: 0.88 },
    { x: 780, y: 2620, r: 400, color: '#FACC15', intensity: 0.88 },
    { x: 2144, y: 1720, r: 460, color: '#38BDF8', intensity: 0.94 },
    { x: 3360, y: 780, r: 420, color: '#FDE047', intensity: 0.92 },
    { x: 4544, y: 860, r: 440, color: '#5EEAD4', intensity: 0.92 },
  ],
  pedestrianNetwork: {
    hLanes: [1120, 2360],
    vLanes: [780, 2144, 3360],
  },
  episodeStages: {
    xianxia_ep01: {
      name: '九霄群峰 · 仙家坊市集市峰腾云飞渡九霄演武台',
      zones: [
        { name: '一幕 · 西南仙峰【修真仙家坊市集市】', x: 780, y: 2640 },
        { name: '二幕 · 腾云驾雾飞越云海仙虹桥', x: 1552, y: 2360 },
        { name: '三幕 · 中央主峰【太极八卦九霄演武台】', x: 2144, y: 1720 },
      ],
    },
    xianxia_ep02: {
      name: '九霄群峰 · 百草灵药园采药炼丹至太虚丹火洞府',
      zones: [
        { name: '一幕 · 西北仙峰【百草灵药园】灵田药畦', x: 760, y: 1080 },
        { name: '二幕 · 紫阳九转神丹阁丹鼎台', x: 960, y: 520 },
        { name: '三幕 · 丹霞绝顶【太虚丹火洞府】', x: 360, y: 560 },
      ],
    },
    xianxia_ep03: {
      name: '九霄群峰 · 太极演武台大比至凌霄宗门主大殿',
      zones: [
        { name: '一幕 · 太极演武台四方飞剑碑阵', x: 2144, y: 2180 },
        { name: '二幕 · 九霄演武传功殿前广场', x: 2144, y: 1280 },
        { name: '三幕 · 腾云登临【凌霄九重宗主大殿】', x: 3360, y: 780 },
      ],
    },
    xianxia_ep04: {
      name: '九霄群峰 · 七层【万法藏经功法宝塔】与紫霄剑窟',
      zones: [
        { name: '一幕 · 飞渡极东【万法功法执事司】', x: 4380, y: 1360 },
        { name: '二幕 · 七层琉璃【万法藏经功法宝塔】悟道坛', x: 4680, y: 920 },
        { name: '三幕 · 绝峰【紫霄藏剑洞府】万剑冢', x: 4320, y: 580 },
      ],
    },
    xianxia_ep05: {
      name: '九霄群峰 · 镇妖渡劫雷台至凌霄金顶仙尊终战',
      zones: [
        { name: '一幕 · 东南雷峰【锁妖魔蛟深潭】', x: 3360, y: 2420 },
        { name: '二幕 · 【九霄雷劫仙窟】九重雷罚台', x: 4460, y: 2740 },
        { name: '三幕 · 腾云决战【凌霄九重宗主大殿】金顶', x: 3360, y: 760 },
      ],
    },
  },
};

// ==================== 剧本三：【404凶宅公寓中枢 ⇄ 四大独立规则副本】(160m × 112m) ====================
export const WORLD_HORROR = {
  id: 'world_horror_404_dungeons',
  sceneId: 'ep03_rule_horror',
  name: '404号午夜公寓楼 ⇄ 异度规则副本（超市/动物园/学校/教堂）',
  base: 'void_dark',
  districts: [
    { id: 'apt_hub', name: '主中枢 · 404号午夜凶宅公寓楼（电梯大厅）', x0: 256, y0: 192, x1: 1600, y1: 1312, spawn: { x: 928, y: 820 } },
    { id: 'dungeon_supermarket', name: '副本① · 404 午夜生鲜超市（冷柜卖场）', x0: 2816, y0: 192, x1: 4864, y1: 1344, spawn: { x: 3840, y: 880 } },
    { id: 'dungeon_zoo', name: '副本② · 404 荒废怪谈动物园（水母庇护区）', x0: 224, y0: 1952, x1: 1888, y1: 3392, spawn: { x: 1056, y: 2680 } },
    { id: 'dungeon_school', name: '副本③ · 404 第四中学教学楼（晚自习教室）', x0: 2240, y0: 1952, x1: 3616, y1: 3392, spawn: { x: 2928, y: 2820 } },
    { id: 'dungeon_church', name: '副本④ · 404 雾海哥特旧教堂（猩红祭坛）', x0: 3904, y0: 1952, x1: 4992, y1: 3392, spawn: { x: 4448, y: 2880 } },
  ],
  // 5 Completely Isolated Architectural Floor Slabs floating in Abyssal Void (ZERO town streets!)
  rects: [
    // 0. 404 Haunted Apartment Hub Corridor & Elevator Lobby (`x=256..1600, y=192..1312`)
    { c: 8, r: 6, w: 42, h: 35, t: 'terrazzo_corridor' },
    { c: 24, r: 10, w: 10, h: 24, t: 'carpet' },

    // 1. Dungeon ①: 404 Midnight Fresh Supermarket (`x=2816..4864, y=192..1344`)
    { c: 88, r: 6, w: 64, h: 36, t: 'supermarket_tile' },

    // 2. Dungeon ②: 404 Haunted Zoo Compound (`x=224..1888, y=1952..3392`)
    { c: 7, r: 61, w: 52, h: 45, t: 'dirt_path' },
    { c: 27, r: 74, w: 12, h: 14, t: 'marble' }, // Jellyfish Sanctuary Safe Zone Floor

    // 3. Dungeon ③: 404 No.4 Middle School Classroom & Corridor (`x=2240..3616, y=1952..3392`)
    { c: 70, r: 61, w: 43, h: 45, t: 'terrazzo_corridor' },
    { c: 74, r: 68, w: 35, h: 28, t: 'checkered_floor' },

    // 4. Dungeon ④: 404 Fog-Sea Gothic Old Church (`x=3904..4992, y=1952..3392`)
    { c: 122, r: 61, w: 34, h: 45, t: 'checkered_floor' },
    { c: 135, r: 64, w: 8, h: 38, t: 'carpet' }, // Crimson Nave Aisle Runner!
  ],
  grassZones: [],
  // Eerie Dark Water / Blood Reflection Pools strictly inside Zoo Moat
  waterPools3D: [
    { id: 'hr_pool_zoo_moat', x: 352, y: 2880, w: 416, h: 384, depthM: 1.15, style: 'blood_moat' },
  ],
  elevatedPlateaus3D: [],
  // Hard Physical Enclosure Walls keeping the Apartment Hub and each of the 4 Dungeons 100% isolated (teleportation-only!)
  extraObstacles: [
    // Apartment Hub Perimeter Walls (x=256..1600, y=192..1312)
    { x: 928, y: 192, w: 1368, h: 28, invisible: true, kind: 'apt_wall', billboardNorthPad: 16 },
    { x: 928, y: 1312, w: 1368, h: 28, invisible: true, kind: 'apt_wall' },
    { x: 256, y: 752, w: 28, h: 1148, invisible: true, kind: 'apt_wall' },
    { x: 1600, y: 752, w: 28, h: 1148, invisible: true, kind: 'apt_wall' },

    // Dungeon 1: Supermarket Perimeter Walls (x=2816..4864, y=192..1344)
    { x: 3840, y: 192, w: 2076, h: 28, invisible: true, kind: 'dungeon_wall', billboardNorthPad: 16 },
    { x: 3840, y: 1344, w: 2076, h: 28, invisible: true, kind: 'dungeon_wall' },
    { x: 2816, y: 768, w: 28, h: 1180, invisible: true, kind: 'dungeon_wall' },
    { x: 4864, y: 768, w: 28, h: 1180, invisible: true, kind: 'dungeon_wall' },

    // Dungeon 2: Haunted Zoo Perimeter Walls (x=224..1888, y=1952..3392)
    { x: 1056, y: 1952, w: 1692, h: 28, invisible: true, kind: 'dungeon_wall', billboardNorthPad: 16 },
    { x: 1056, y: 3392, w: 1692, h: 28, invisible: true, kind: 'dungeon_wall' },
    { x: 224, y: 2672, w: 28, h: 1468, invisible: true, kind: 'dungeon_wall' },
    { x: 1888, y: 2672, w: 28, h: 1468, invisible: true, kind: 'dungeon_wall' },

    // Dungeon 3: No.4 Middle School Perimeter Walls (x=2240..3616, y=1952..3392)
    { x: 2928, y: 1952, w: 1404, h: 28, invisible: true, kind: 'dungeon_wall', billboardNorthPad: 16 },
    { x: 2928, y: 3392, w: 1404, h: 28, invisible: true, kind: 'dungeon_wall' },
    { x: 2240, y: 2672, w: 28, h: 1468, invisible: true, kind: 'dungeon_wall' },
    { x: 3616, y: 2672, w: 28, h: 1468, invisible: true, kind: 'dungeon_wall' },

    // Dungeon 4: Gothic Church Perimeter Walls (x=3904..4992, y=1952..3392)
    { x: 4448, y: 1952, w: 1116, h: 28, invisible: true, kind: 'dungeon_wall', billboardNorthPad: 16 },
    { x: 4448, y: 3392, w: 1116, h: 28, invisible: true, kind: 'dungeon_wall' },
    { x: 3904, y: 2672, w: 28, h: 1468, invisible: true, kind: 'dungeon_wall' },
    { x: 4992, y: 2672, w: 28, h: 1468, invisible: true, kind: 'dungeon_wall' },
  ],
  // Focused Sub-Rooms / Buildings inside the Apartment Hub & Dungeons (still enterable for extra exploration!)
  buildings: [
    { id: 'hr_apt_office', x: 336, y: 240, w: 320, d: 168, floors: 2, wall: '#2B3548', sideWall: '#171F2E', trim: '#881337', roof: '#090D16', awning: '#BE123C', sign: '404 公寓宿管室', blade: '宿管', signBg: '#4C0519', signFg: '#FB7185', interiorType: 'horror_apartment', npcGreeting: '宿管日志：【每隔半分钟血光电梯便会通往异度副本，集齐3张封条方可逃回公寓！】' },
    { id: 'hr_apt_room404', x: 1200, y: 240, w: 320, d: 168, floors: 2, wall: '#31263E', sideWall: '#1E1629', trim: '#0E7490', roof: '#090D16', awning: '#0891B2', sign: '404 凶宅主卧门', blade: '404', signBg: '#083344', signFg: '#22D3EE', interiorType: 'tailor_clock_atelier', npcGreeting: '门缝纸条：【电梯铃响时千万别留在门外，带好手电与镇魂符！】' },
    { id: 'hr_mkt_coldroom', x: 4320, y: 240, w: 384, d: 176, floors: 2, wall: '#293545', sideWall: '#151E29', trim: '#0284C7', roof: '#090D16', awning: '#0369A1', sign: '生鲜速冻屠宰冷库', blade: '冷库', signBg: '#0C4A6E', signFg: '#7DD3FC', interiorType: 'horror_clinic', npcGreeting: '冷库守则：【听见冰柜异响请按[E]贴封条，红灯亮时勿挥刀！】' },
    { id: 'hr_zoo_jelly', x: 864, y: 2360, w: 384, d: 184, floors: 2, wall: '#1E3A5F', sideWall: '#10243D', trim: '#0284C7', roof: '#082F49', awning: '#0284C7', sign: '夜光水母安全馆', blade: '水母', signBg: '#083344', signFg: '#22D3EE', interiorType: 'zoo_aquarium', npcGreeting: '动物园守则：【水母蓝光笼罩范围内可快速恢复理智值(SAN)！】' },
  ],
  props: [
    // 404 Apartment Hub Props
    { kind: 'rule_board', x: 720, y: 520 },
    { kind: 'mailbox', x: 460, y: 680 },
    { kind: 'mailbox', x: 1380, y: 680 },
    { kind: 'counter', x: 620, y: 1080 },
    { kind: 'vending', x: 1260, y: 1080, color: '#22D3EE' },

    // Dungeon 1: Supermarket Props
    { kind: 'shelf', x: 3260, y: 640 },
    { kind: 'shelf', x: 3620, y: 640 },
    { kind: 'shelf', x: 4060, y: 640 },
    { kind: 'shelf', x: 3260, y: 980 },
    { kind: 'shelf', x: 4060, y: 980 },
    { kind: 'freezer', x: 3420, y: 380 },
    { kind: 'freezer', x: 4160, y: 380 },
    { kind: 'counter', x: 3560, y: 1160 },
    { kind: 'counter', x: 4120, y: 1160 },
    { kind: 'rule_board', x: 3840, y: 560 },

    // Dungeon 2: Haunted Zoo Props
    { kind: 'zoo_cage', x: 480, y: 2360 },
    { kind: 'zoo_cage', x: 1620, y: 2360 },
    { kind: 'zoo_cage', x: 1580, y: 3020 },
    { kind: 'rule_board', x: 760, y: 2740 },
    { kind: 'tree', x: 420, y: 3260 },
    { kind: 'tree', x: 1720, y: 3260 },

    // Dungeon 3: No.4 Middle School Props
    { kind: 'rule_board', x: 2680, y: 2340 },
    { kind: 'vending', x: 2420, y: 3180, color: '#22D3EE' },

    // Dungeon 4: Gothic Church Props
    { kind: 'rule_board', x: 4240, y: 2360 },
  ],
  infrastructure3D: [],
  initialMounts: [
    { kind: 'night_patrol_bike', x: 1180, y: 860 },
    { kind: 'ghost_white_lion', x: 1320, y: 2760 },
  ],
  weaponSpawns: [
    { weaponId: 'peach_wood_sword', x: 1120, y: 580 },
    { weaponId: 'crimson_chainsaw', x: 3840, y: 740 },
    { weaponId: 'smg_dual', x: 2928, y: 2560 },
    { weaponId: 'grenade_launcher', x: 4448, y: 2560 },
  ],
  lights: [
    { x: 928, y: 680, r: 380, color: '#F43F5E', intensity: 0.85 },
    { x: 3840, y: 760, r: 440, color: '#22D3EE', intensity: 0.86 },
    { x: 1056, y: 2660, r: 420, color: '#22D3EE', intensity: 0.86 },
    { x: 2928, y: 2660, r: 400, color: '#67E8F9', intensity: 0.84 },
    { x: 4448, y: 2620, r: 420, color: '#FB7185', intensity: 0.88 },
  ],
  pedestrianNetwork: {
    hLanes: [860],
    vLanes: [928],
  },
  // 5 Horror Episodes: Every Episode starts in the 404 Apartment Building Hub & teleports via the 404 Elevator into its signature Dungeon!
  episodeStages: {
    horror_ep01: {
      name: '404号午夜公寓楼 ⇄ 午夜超市与晚自习异度裂隙',
      targetDungeon: 'dungeon_supermarket',
      zones: [
        { name: '一幕 · 404号午夜公寓楼（电梯血字厅）', x: 928, y: 820 },
        { name: '二幕 · 电梯传送【副本①：午夜生鲜超市】', x: 3840, y: 880 },
        { name: '三幕 · 裂隙轮换【副本③：第四中学教室】', x: 2928, y: 2820 },
      ],
    },
    horror_ep02: {
      name: '404号午夜公寓楼 ⇄ 【副本②：荒废怪谈动物园】',
      targetDungeon: 'dungeon_zoo',
      zones: [
        { name: '一幕 · 404公寓电梯厅 · 领取动物园巡夜守则', x: 928, y: 820 },
        { name: '二幕 · 传送切入【怪谈动物园 · 兔园与铁笼区】', x: 1056, y: 2820 },
        { name: '三幕 · 怪谈动物园 · 夜光水母庇护馆决战', x: 1056, y: 2640 },
      ],
    },
    horror_ep03: {
      name: '404号午夜公寓楼 ⇄ 【副本①：24H午夜生鲜超市】',
      targetDungeon: 'dungeon_supermarket',
      zones: [
        { name: '一幕 · 404公寓电梯厅 · 午夜排班铃响', x: 928, y: 820 },
        { name: '二幕 · 传送切入【午夜生鲜超市 · 货架迷宫】', x: 3680, y: 880 },
        { name: '三幕 · 午夜生鲜超市 · 速冻冷库收银台终审', x: 4020, y: 760 },
      ],
    },
    horror_ep04: {
      name: '404号午夜公寓楼 ⇄ 【副本③：第四中学晚自习教学楼】',
      targetDungeon: 'dungeon_school',
      zones: [
        { name: '一幕 · 404公寓电梯厅 · 晚自习上课铃响', x: 928, y: 820 },
        { name: '二幕 · 传送切入【第四中学 · 课桌黑板教室】', x: 2928, y: 2840 },
        { name: '三幕 · 第四中学 · 滴血讲台红字点名终战', x: 2928, y: 2560 },
      ],
    },
    horror_ep05: {
      name: '404号午夜公寓楼 ⇄ 【副本④：雾海哥特旧教堂】终审',
      targetDungeon: 'dungeon_church',
      zones: [
        { name: '一幕 · 404公寓电梯厅 · 午夜零点钟声', x: 928, y: 820 },
        { name: '二幕 · 传送切入【哥特旧教堂 · 祈祷长椅圣殿】', x: 4448, y: 2920 },
        { name: '三幕 · 哥特旧教堂 · 彩绘玫瑰花窗猩红祭坛', x: 4448, y: 2540 },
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
    targetDungeon: stage?.targetDungeon || 'dungeon_supermarket',
    zones: stage?.zones || [
      { name: world.districts[0].name, x: world.districts[0].spawn.x, y: world.districts[0].spawn.y },
      { name: world.districts[1].name, x: world.districts[1].spawn.x, y: world.districts[1].spawn.y },
      { name: world.districts[2].name, x: world.districts[2].spawn.x, y: world.districts[2].spawn.y },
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
