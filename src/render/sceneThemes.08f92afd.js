/**
 * sceneThemes — 2.5D 场景配色、建筑立面预设、可破坏物理道具规格与行人外观表
 */

export const SCENE_THEMES = {
  ep01_dragon_king: {
    id: 'ep01_dragon_king',
    grassBase: '#2B6A37',
    grassLight: '#3F8C4B',
    grassHi: '#86EFAC',
    grassDark: '#1A4523',
    flowerColors: ['#FDE68A', '#FDA4AF', '#F8FAFC'],
    sidewalkA: '#CFC5B4',
    sidewalkB: '#BFB39F',
    sidewalkBorder: '#948878',
    curbTop: '#E5DDD0',
    curbFace: '#6E655A',
    roadBase: '#262E3F',
    roadSpeckA: '#2F394D',
    roadSpeckB: '#1E2534',
    laneColor: '#E5B84B',
    crosswalkColor: '#EDE6D8',
    carpetColor: '#7A1A28',
    carpetGold: '#E5B84B',
    treePalette: ['#1B4B2A', '#2B6E3D', '#479655', '#88C98C'],
    buildings: [
      { x: 34, w: 224, h: 126, wall: '#D97757', sideWall: '#9A4832', trim: '#7C2D12', roof: '#475569', roofDeck: '#334155', awning: '#DC2626', sign: '苏氏大酒店', blade: '酒楼', signBg: '#7F1D1D', signFg: '#FDE047', floors: 3 },
      { x: 286, w: 210, h: 112, wall: '#E2D4B7', sideWall: '#A89674', trim: '#85704E', roof: '#334155', roofDeck: '#1E293B', awning: '#0284C7', sign: '24H 小卖铺', blade: '便利', signBg: '#0C4A6E', signFg: '#38BDF8', floors: 2, shopType: 'convenience' },
      { x: 522, w: 224, h: 118, wall: '#C28B70', sideWall: '#8C5C46', trim: '#6B3410', roof: '#334155', roofDeck: '#1E293B', awning: '#DC2626', sign: '串串烧烤档', blade: '烧烤', signBg: '#7F1D1D', signFg: '#FDE047', floors: 3, shopType: 'bbq' },
      { x: 774, w: 258, h: 136, wall: '#F1E4D3', sideWall: '#B8A287', trim: '#B45309', roof: '#7F1D1D', roofDeck: '#581313', awning: '#B91C1C', sign: '盛世婚宴厅', blade: '婚宴', signBg: '#991B1B', signFg: '#FACC15', floors: 3, grandEntrance: true },
      { x: 1060, w: 214, h: 112, wall: '#F3EAD8', sideWall: '#B8A287', trim: '#78350F', roof: '#334155', roofDeck: '#1E293B', awning: '#EAB308', sign: '手作奶茶铺', blade: '奶茶', signBg: '#713F12', signFg: '#FEF08A', floors: 2, shopType: 'milktea' },
      { x: 1300, w: 248, h: 124, wall: '#D97757', sideWall: '#9A4832', trim: '#7C2D12', roof: '#334155', roofDeck: '#1E293B', awning: '#7C3AED', sign: '黑卡俱乐部', blade: 'VIP', signBg: '#3B0764', signFg: '#FDE047', floors: 3 },
      { x: 1576, w: 226, h: 118, wall: '#CBD5E1', sideWall: '#94A3B8', trim: '#334155', roof: '#1E293B', roofDeck: '#0F172A', awning: '#0284C7', sign: '环球资本行', blade: '资本', signBg: '#0C4A6E', signFg: '#38BDF8', floors: 3 },
      { x: 1830, w: 254, h: 136, wall: '#F1E4D3', sideWall: '#B8A287', trim: '#B45309', roof: '#7F1D1D', roofDeck: '#581313', awning: '#B91C1C', sign: '龙王贵宾阁', blade: '龙王', signBg: '#7F1D1D', signFg: '#FACC15', floors: 3, grandEntrance: true },
      { x: 2112, w: 242, h: 124, wall: '#C28B70', sideWall: '#8C5C46', trim: '#6B3410', roof: '#334155', roofDeck: '#1E293B', awning: '#D97706', sign: '金茂拍卖行', blade: '拍卖', signBg: '#78350F', signFg: '#FEF08A', floors: 3 },
    ],
    carColors: [
      { archetype: 'luxury_sedan', body: '#1E293B', bodyDark: '#0F172A', roof: '#334155', accent: '#FACC15', name: '黑金迈巴赫' },
      { archetype: 'sports_coupe', body: '#DC2626', bodyDark: '#991B1B', roof: '#EF4444', accent: '#FEF08A', name: '婚车超跑' },
      { archetype: 'executive_limo', body: '#F1F5F9', bodyDark: '#94A3B8', roof: '#FFFFFF', accent: '#38BDF8', name: '白色礼宾车' },
    ],
  },
  ep02_cultivation_sys: {
    id: 'ep02_cultivation_sys',
    grassBase: '#245E45',
    grassLight: '#388261',
    grassHi: '#6EE7B7',
    grassDark: '#163D2C',
    flowerColors: ['#F9A8D4', '#FDE68A', '#7DD3FC'],
    sidewalkA: '#DDD8CC',
    sidewalkB: '#CCC5B6',
    sidewalkBorder: '#969184',
    curbTop: '#EFECE2',
    curbFace: '#747065',
    roadBase: '#414D5C',
    roadSpeckA: '#4E5B6C',
    roadSpeckB: '#343E4B',
    laneColor: '#E2E8E2',
    crosswalkColor: '#EAE6DB',
    carpetColor: '#0F6275',
    carpetGold: '#5EEAD4',
    treePalette: ['#0E6B63', '#159E8E', '#5EEAD4', '#CCFBF1'],
    buildings: [
      { x: 34, w: 224, h: 124, wall: '#E7DEC8', sideWall: '#B5A88F', trim: '#7C2D12', roof: '#1E3A5F', roofDeck: '#142842', awning: '#B91C1C', sign: '青云山门牌', blade: '山门', signBg: '#1E3A8A', signFg: '#93C5FD', floors: 3, pagoda: true },
      { x: 286, w: 210, h: 112, wall: '#DFD3BE', sideWall: '#ABA08A', trim: '#92400E', roof: '#334155', roofDeck: '#1E293B', awning: '#0369A1', sign: '丹药百宝斋', blade: '丹药', signBg: '#064E3B', signFg: '#6EE7B7', floors: 2, pagoda: true },
      { x: 522, w: 224, h: 118, wall: '#D6C7B2', sideWall: '#9E8F7A', trim: '#78350F', roof: '#1E3A5F', roofDeck: '#142842', awning: '#D97706', sign: '灵剑锻造坊', blade: '灵剑', signBg: '#7C2D12', signFg: '#FDE68A', floors: 2, pagoda: true },
      { x: 774, w: 258, h: 136, wall: '#F3EAD8', sideWall: '#BFB39C', trim: '#991B1B', roof: '#0F172A', roofDeck: '#1E293B', awning: '#0284C7', sign: '九重仙宗殿', blade: '仙宗', signBg: '#1E293B', signFg: '#FDE047', floors: 3, pagoda: true, grandEntrance: true },
      { x: 1060, w: 214, h: 114, wall: '#E5DAC4', sideWall: '#B0A48E', trim: '#7F1D1D', roof: '#334155', roofDeck: '#1E293B', awning: '#0D9488', sign: '藏经传功阁', blade: '藏经', signBg: '#134E4A', signFg: '#5EEAD4', floors: 3, pagoda: true },
      { x: 1300, w: 248, h: 122, wall: '#DFD3BE', sideWall: '#ABA08A', trim: '#7C2D12', roof: '#1E3A5F', roofDeck: '#142842', awning: '#9333EA', sign: '天雷渡劫塔', blade: '渡劫', signBg: '#3B0764', signFg: '#C084FC', floors: 3, pagoda: true },
      { x: 1576, w: 224, h: 118, wall: '#E7DEC8', sideWall: '#B5A88F', trim: '#78350F', roof: '#1E3A5F', roofDeck: '#142842', awning: '#B91C1C', sign: '万剑归宗亭', blade: '剑亭', signBg: '#7F1D1D', signFg: '#FDE047', floors: 2, pagoda: true },
      { x: 1830, w: 254, h: 136, wall: '#F3EAD8', sideWall: '#BFB39C', trim: '#991B1B', roof: '#0F172A', roofDeck: '#1E293B', awning: '#0369A1', sign: '青云掌门殿', blade: '掌门', signBg: '#1E3A8A', signFg: '#FACC15', floors: 3, pagoda: true, grandEntrance: true },
      { x: 2112, w: 242, h: 122, wall: '#DFD3BE', sideWall: '#ABA08A', trim: '#7C2D12', roof: '#1E3A5F', roofDeck: '#142842', awning: '#0D9488', sign: '灵脉镇妖塔', blade: '镇妖', signBg: '#134E4A', signFg: '#5EEAD4', floors: 3, pagoda: true },
    ],
    carColors: [
      { archetype: 'sports_coupe', body: '#0284C7', bodyDark: '#0369A1', roof: '#38BDF8', accent: '#FEF08A', name: '灵能浮空车' },
      { archetype: 'luxury_sedan', body: '#7C2D12', bodyDark: '#451A03', roof: '#B45309', accent: '#FACC15', name: '宗门机关辇' },
      { archetype: 'executive_limo', body: '#1E293B', bodyDark: '#0F172A', roof: '#475569', accent: '#38BDF8', name: '执事玄铁车' },
    ],
  },
  ep03_rule_horror: {
    id: 'ep03_rule_horror',
    grassBase: '#16382E',
    grassLight: '#235243',
    grassHi: '#5EEAD4',
    grassDark: '#0D241D',
    flowerColors: ['#FB7185', '#C084FC', '#38BDF8'],
    sidewalkA: '#3A4556',
    sidewalkB: '#303A49',
    sidewalkBorder: '#18202E',
    curbTop: '#526075',
    curbFace: '#18202E',
    roadBase: '#161C28',
    roadSpeckA: '#1F2736',
    roadSpeckB: '#0F141D',
    laneColor: '#D97706',
    crosswalkColor: '#7E8CA0',
    carpetColor: '#6E1423',
    carpetGold: '#FB7185',
    treePalette: ['#102328', '#19383E', '#26595B', '#5EEAD4'],
    buildings: [
      { x: 34, w: 224, h: 126, wall: '#334155', sideWall: '#1E293B', trim: '#0F172A', roof: '#0F172A', roofDeck: '#090D16', awning: '#BE123C', sign: '404 午夜公寓', blade: '404', signBg: '#4C0519', signFg: '#FB7185', floors: 3 },
      { x: 286, w: 210, h: 112, wall: '#2B3548', sideWall: '#171F2E', trim: '#1E293B', roof: '#090D16', roofDeck: '#05080F', awning: '#0E7490', sign: '24H 规则便利', blade: '规则', signBg: '#083344', signFg: '#22D3EE', floors: 2 },
      { x: 522, w: 224, h: 118, wall: '#293545', sideWall: '#151E29', trim: '#0F172A', roof: '#0F172A', roofDeck: '#090D16', awning: '#B45309', sign: '末班车站点', blade: '末班', signBg: '#451A03', signFg: '#FBBF24', floors: 2 },
      { x: 774, w: 258, h: 136, wall: '#3B2F4A', sideWall: '#241B30', trim: '#1E1B4B', roof: '#090D16', roofDeck: '#05080F', awning: '#9F1239', sign: '红字录像厅', blade: '录像', signBg: '#500724', signFg: '#F43F5E', floors: 3, grandEntrance: true },
      { x: 1060, w: 214, h: 114, wall: '#313B4E', sideWall: '#1C2433', trim: '#1E293B', roof: '#090D16', roofDeck: '#05080F', awning: '#6D28D9', sign: '404 物业处', blade: '物业', signBg: '#2E1065', signFg: '#C084FC', floors: 3 },
      { x: 1300, w: 248, h: 124, wall: '#262F3F', sideWall: '#141B26', trim: '#0F172A', roof: '#090D16', roofDeck: '#05080F', awning: '#BE123C', sign: '红雾禁区门', blade: '禁区', signBg: '#4C0519', signFg: '#FCA5A5', floors: 3 },
      { x: 1576, w: 224, h: 118, wall: '#2B3548', sideWall: '#171F2E', trim: '#0F172A', roof: '#090D16', roofDeck: '#05080F', awning: '#0E7490', sign: '402 镜面间', blade: '402', signBg: '#083344', signFg: '#22D3EE', floors: 3 },
      { x: 1830, w: 254, h: 136, wall: '#3B2F4A', sideWall: '#241B30', trim: '#1E1B4B', roof: '#090D16', roofDeck: '#05080F', awning: '#9F1239', sign: '宿管值班室', blade: '宿管', signBg: '#500724', signFg: '#F43F5E', floors: 3, grandEntrance: true },
      { x: 2112, w: 242, h: 124, wall: '#262F3F', sideWall: '#141B26', trim: '#0F172A', roof: '#090D16', roofDeck: '#05080F', awning: '#B45309', sign: '午夜锅炉房', blade: '锅炉', signBg: '#451A03', signFg: '#FBBF24', floors: 2 },
    ],
    carColors: [
      { archetype: 'executive_limo', body: '#EAB308', bodyDark: '#A16207', roof: '#FACC15', accent: '#0F172A', name: '午夜出租车' },
      { archetype: 'luxury_sedan', body: '#1E293B', bodyDark: '#090D16', roof: '#334155', accent: '#F43F5E', name: '巡逻黑车' },
      { archetype: 'sports_coupe', body: '#475569', bodyDark: '#1E293B', roof: '#64748B', accent: '#22D3EE', name: '夜巡改装车' },
    ],
  },
};

export const FACADE_PRESETS = {
  zoo: [
    { x: 34, w: 226, h: 122, wall: '#2D3A3A', sideWall: '#1A2424', trim: '#0F172A', roof: '#142620', roofDeck: '#0B1612', awning: '#0F766E', sign: '怪谈动物园', blade: '售票', signBg: '#134E4A', signFg: '#5EEAD4', floors: 2 },
    { x: 288, w: 216, h: 114, wall: '#334155', sideWall: '#1E293B', trim: '#0F172A', roof: '#0F172A', roofDeck: '#090D16', awning: '#B45309', sign: '兔子园规则', blade: '兔园', signBg: '#451A03', signFg: '#FACC15', floors: 2 },
    { x: 530, w: 228, h: 120, wall: '#2A3642', sideWall: '#16202A', trim: '#0F172A', roof: '#142620', roofDeck: '#0B1612', awning: '#BE123C', sign: '白狮猛兽馆', blade: '猛兽', signBg: '#4C0519', signFg: '#FB7185', floors: 3 },
    { x: 784, w: 256, h: 136, wall: '#1E3A5F', sideWall: '#10243D', trim: '#090D16', roof: '#082F49', roofDeck: '#041B2B', awning: '#0284C7', sign: '水母夜光馆', blade: '海洋', signBg: '#083344', signFg: '#22D3EE', floors: 3, grandEntrance: true },
    { x: 1068, w: 216, h: 114, wall: '#313B4E', sideWall: '#1C2433', trim: '#0F172A', roof: '#1E293B', roofDeck: '#0F172A', awning: '#7C2D12', sign: '猿猴观测站', blade: '猿猴', signBg: '#451A03', signFg: '#FDE047', floors: 2 },
    { x: 1310, w: 244, h: 122, wall: '#2B3548', sideWall: '#171F2E', trim: '#0F172A', roof: '#090D16', roofDeck: '#05080F', awning: '#BE123C', sign: '黑衣保安亭', blade: '安保', signBg: '#4C0519', signFg: '#F43F5E', floors: 2 },
    { x: 1580, w: 224, h: 118, wall: '#263832', sideWall: '#14211D', trim: '#0F172A', roof: '#142620', roofDeck: '#0B1612', awning: '#0D9488', sign: '大象饲料库', blade: '饲料', signBg: '#134E4A', signFg: '#6EE7B7', floors: 2 },
    { x: 1830, w: 254, h: 136, wall: '#3B2F4A', sideWall: '#241B30', trim: '#1E1B4B', roof: '#090D16', roofDeck: '#05080F', awning: '#9F1239', sign: '园区园长室', blade: '园长', signBg: '#500724', signFg: '#F43F5E', floors: 3, grandEntrance: true },
    { x: 2112, w: 242, h: 120, wall: '#293545', sideWall: '#151E29', trim: '#0F172A', roof: '#0F172A', roofDeck: '#090D16', awning: '#B45309', sign: '后门逃生口', blade: '出口', signBg: '#451A03', signFg: '#FBBF24', floors: 2 },
  ],
  supermarket: [
    { x: 34, w: 226, h: 120, wall: '#334155', sideWall: '#1E293B', trim: '#0F172A', roof: '#0F172A', roofDeck: '#090D16', awning: '#0E7490', sign: '24H 规则超市', blade: '24H', signBg: '#083344', signFg: '#22D3EE', floors: 2 },
    { x: 288, w: 216, h: 114, wall: '#2B3548', sideWall: '#171F2E', trim: '#1E293B', roof: '#090D16', roofDeck: '#05080F', awning: '#BE123C', sign: '红标禁售区', blade: '禁售', signBg: '#4C0519', signFg: '#FB7185', floors: 2 },
    { x: 530, w: 228, h: 118, wall: '#293545', sideWall: '#151E29', trim: '#0F172A', roof: '#0F172A', roofDeck: '#090D16', awning: '#0284C7', sign: '生鲜速冻库', blade: '冷库', signBg: '#0C4A6E', signFg: '#38BDF8', floors: 2 },
    { x: 784, w: 256, h: 132, wall: '#313B4E', sideWall: '#1C2433', trim: '#1E293B', roof: '#090D16', roofDeck: '#05080F', awning: '#B45309', sign: '午夜总收银', blade: '收银', signBg: '#451A03', signFg: '#FACC15', floors: 3, grandEntrance: true },
    { x: 1068, w: 216, h: 114, wall: '#2B3548', sideWall: '#171F2E', trim: '#0F172A', roof: '#0F172A', roofDeck: '#090D16', awning: '#059669', sign: '日用百货墙', blade: '百货', signBg: '#064E3B', signFg: '#6EE7B7', floors: 2 },
    { x: 1310, w: 244, h: 120, wall: '#3B2F4A', sideWall: '#241B30', trim: '#1E1B4B', roof: '#090D16', roofDeck: '#05080F', awning: '#9F1239', sign: '员工更衣室', blade: '员工', signBg: '#500724', signFg: '#F43F5E', floors: 2 },
    { x: 1580, w: 224, h: 118, wall: '#262F3F', sideWall: '#141B26', trim: '#0F172A', roof: '#090D16', roofDeck: '#05080F', awning: '#0E7490', sign: '防盗监控室', blade: '监控', signBg: '#083344', signFg: '#22D3EE', floors: 2 },
    { x: 1830, w: 254, h: 132, wall: '#3B2F4A', sideWall: '#241B30', trim: '#1E1B4B', roof: '#090D16', roofDeck: '#05080F', awning: '#BE123C', sign: '店长结算间', blade: '店长', signBg: '#4C0519', signFg: '#FCA5A5', floors: 3, grandEntrance: true },
    { x: 2112, w: 242, h: 120, wall: '#2B3548', sideWall: '#171F2E', trim: '#0F172A', roof: '#0F172A', roofDeck: '#090D16', awning: '#6D28D9', sign: '卸货卷帘门', blade: '卸货', signBg: '#2E1065', signFg: '#C084FC', floors: 2 },
  ],
};

export function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const PROP_BASE_SPECS = {
  // Urban & shared
  car: { w: 146, h: 70, hp: 145, radius: 58, explodes: true, solid: true, colW: 126, colH: 34, colOffY: -12, blocksProjectiles: true },
  scooter: { w: 68, h: 44, hp: 60, radius: 28, explodes: false, solid: true, colW: 52, colH: 20, colOffY: -8, blocksProjectiles: false },
  tree: { w: 94, h: 116, hp: 90, radius: 34, explodes: false, solid: true, colW: 28, colH: 18, colOffY: -6, blocksProjectiles: true },
  vending: { w: 42, h: 56, hp: 75, radius: 24, explodes: true, solid: true, colW: 36, colH: 22, colOffY: -8, blocksProjectiles: true },
  streetlamp: { w: 24, h: 86, hp: 50, radius: 16, explodes: false, solid: true, colW: 14, colH: 12, colOffY: -4, blocksProjectiles: false },
  hydrant: { w: 22, h: 30, hp: 40, radius: 15, explodes: false, solid: true, colW: 16, colH: 12, colOffY: -4, blocksProjectiles: false },
  banquet: { w: 72, h: 38, hp: 55, radius: 28, explodes: false, solid: true, colW: 62, colH: 24, colOffY: -8, blocksProjectiles: false },
  bush: { w: 62, h: 36, hp: 36, radius: 24, explodes: false, solid: false, colW: 0, colH: 0, colOffY: 0, blocksProjectiles: false },
  shared_bike_row: { w: 128, h: 42, hp: 55, radius: 42, explodes: false, solid: true, colW: 112, colH: 20, colOffY: -8, blocksProjectiles: false },
  // Xianxia exclusive
  cauldron: { w: 58, h: 66, hp: 110, radius: 30, explodes: true, solid: true, colW: 48, colH: 26, colOffY: -10, blocksProjectiles: true },
  sword_rack: { w: 64, h: 52, hp: 65, radius: 26, explodes: false, solid: true, colW: 54, colH: 18, colOffY: -6, blocksProjectiles: false },
  incense_burner: { w: 54, h: 60, hp: 95, radius: 26, explodes: true, solid: true, colW: 44, colH: 22, colOffY: -8, blocksProjectiles: true },
  stone_lantern: { w: 28, h: 64, hp: 55, radius: 16, explodes: false, solid: true, colW: 20, colH: 14, colOffY: -6, blocksProjectiles: false },
  spirit_stele: { w: 46, h: 86, hp: 125, radius: 26, explodes: false, solid: true, colW: 38, colH: 22, colOffY: -8, blocksProjectiles: true },
  spirit_crystal: { w: 52, h: 62, hp: 85, radius: 26, explodes: true, solid: true, colW: 40, colH: 22, colOffY: -8, blocksProjectiles: true },
  cave_grotto: { w: 136, h: 108, hp: 9999, radius: 56, explodes: false, solid: true, colW: 116, colH: 42, colOffY: -14, blocksProjectiles: true },
  jade_pavilion: { w: 132, h: 112, hp: 9999, radius: 54, explodes: false, solid: true, colW: 112, colH: 40, colOffY: -14, blocksProjectiles: true },
  // Horror exclusive (Zoo / Supermarket / Apartment)
  zoo_cage: { w: 116, h: 78, hp: 140, radius: 48, explodes: false, solid: true, colW: 104, colH: 38, colOffY: -14, blocksProjectiles: true },
  rule_board: { w: 54, h: 68, hp: 60, radius: 24, explodes: false, solid: true, colW: 42, colH: 16, colOffY: -6, blocksProjectiles: false },
  shelf: { w: 112, h: 68, hp: 95, radius: 44, explodes: false, solid: true, colW: 102, colH: 28, colOffY: -10, blocksProjectiles: true },
  freezer: { w: 96, h: 50, hp: 115, radius: 40, explodes: true, solid: true, colW: 88, colH: 32, colOffY: -10, blocksProjectiles: true },
  counter: { w: 108, h: 52, hp: 100, radius: 42, explodes: false, solid: true, colW: 98, colH: 30, colOffY: -10, blocksProjectiles: true },
  mailbox: { w: 58, h: 58, hp: 68, radius: 24, explodes: false, solid: true, colW: 48, colH: 20, colOffY: -8, blocksProjectiles: true },
};

export const PEDESTRIAN_OUTFITS = [
  { shirt: '#38BDF8', pants: '#1E293B', hair: '#1C1917', skin: '#FDE2C8' },
  { shirt: '#F43F5E', pants: '#334155', hair: '#451A03', skin: '#FAD6B8' },
  { shirt: '#FACC15', pants: '#1E293B', hair: '#0F172A', skin: '#FDE2C8' },
  { shirt: '#A855F7', pants: '#1E1B4B', hair: '#78350F', skin: '#FCE7D2' },
  { shirt: '#10B981', pants: '#1E293B', hair: '#1C1917', skin: '#F5CBA7' },
  { shirt: '#FB923C', pants: '#334155', hair: '#292524', skin: '#FDE2C8' },
];
