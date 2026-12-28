/**
 * CritterDna — 16 种宝可梦风格生态小动物的 DNA 种子程序化花色与形态生成器
 */
export const ECOLOGY_SPECIES_LIST = [
  'cat', 'dog', 'bird', 'duck', 'koi', 'deer', 'rabbit',
  'squirrel', 'butterfly', 'frog', 'hedgehog', 'raccoon_tanuki',
  'flame_fox_cub', 'jade_spirit_slime', 'shadow_lamp_cat', 'capybara',
];
export const TOTAL_ECOLOGY_SPECIES = ECOLOGY_SPECIES_LIST.length;

function mulberry32(seed) {
  let a = (seed >>> 0) + 0x6D2B79F5;
  return function next() {
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    a = (a + 0x6D2B79F5) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CAT_BREEDS = [
  { label: '橘白虎斑', base: '#EA580C', patch: '#FDBA74', belly: '#FFFBEB', stripe: '#9A3412', eye: '#F59E0B', nose: '#FB7185' },
  { label: '街角三花', base: '#F8FAFC', patch: '#EA580C', patch2: '#1E293B', belly: '#FFFFFF', stripe: '#C2410C', eye: '#10B981', nose: '#FDA4AF' },
  { label: '燕尾黑猫', base: '#1E293B', patch: '#0F172A', belly: '#F8FAFC', stripe: '#334155', eye: '#FACC15', nose: '#475569' },
  { label: '奶牛花猫', base: '#F8FAFC', patch: '#1E293B', belly: '#FFFFFF', stripe: '#0F172A', eye: '#38BDF8', nose: '#FB7185' },
  { label: '焦糖暹罗', base: '#F3EAD8', patch: '#451A03', belly: '#FFFBEB', stripe: '#78350F', eye: '#38BDF8', nose: '#451A03' },
  { label: '雪白异瞳', base: '#F8FAFC', patch: '#E2E8F0', belly: '#FFFFFF', stripe: '#CBD5E1', eye: '#22D3EE', eye2: '#FACC15', nose: '#FDA4AF' },
  { label: '银渐层猫', base: '#94A3B8', patch: '#64748B', belly: '#F1F5F9', stripe: '#475569', eye: '#34D399', nose: '#FB7185' },
  { label: '琥珀玳瑁', base: '#292524', patch: '#D97706', patch2: '#B45309', belly: '#78350F', stripe: '#F59E0B', eye: '#FACC15', nose: '#F97316' },
];

const DOG_BREEDS = [
  { label: '元气赤柴', base: '#D97706', patch: '#B45309', belly: '#FEF3C7', collar: '#DC2626', eye: '#0F172A', tail: 'curl', legH: 4 },
  { label: '豆眉黑柴', base: '#1E293B', patch: '#B45309', belly: '#FEF3C7', collar: '#0284C7', eye: '#0F172A', tail: 'curl', legH: 4 },
  { label: '短腿柯基', base: '#EA580C', patch: '#F59E0B', belly: '#FFFFFF', collar: '#16A34A', eye: '#0F172A', tail: 'bob', legH: 2 },
  { label: '雪橇哈士奇', base: '#475569', patch: '#1E293B', belly: '#F8FAFC', collar: '#2563EB', eye: '#38BDF8', tail: 'plume', legH: 5 },
  { label: '斑点猎犬', base: '#F8FAFC', patch: '#1E293B', belly: '#FFFFFF', collar: '#E11D48', eye: '#0F172A', tail: 'plume', legH: 5, spotted: true },
  { label: '阳光金毛', base: '#EAB308', patch: '#CA8A04', belly: '#FEF9C3', collar: '#0D9488', eye: '#1C1917', tail: 'plume', legH: 5, floppyEar: true },
];

const BIRD_SPECIES = [
  { label: '街角麻雀', body: '#92400E', wing: '#78350F', belly: '#E7E5E4', head: '#7C2D12', beak: '#F59E0B', eye: '#090D16', size: 0.72 },
  { label: '珠灰广场鸽', body: '#94A3B8', wing: '#64748B', belly: '#CBD5E1', head: '#475569', neckSheen: '#10B981', beak: '#334155', eye: '#F97316', size: 0.88 },
  { label: '雪白和平鸽', body: '#F8FAFC', wing: '#E2E8F0', belly: '#FFFFFF', head: '#F8FAFC', beak: '#FB7185', eye: '#090D16', size: 0.88 },
  { label: '翠羽春燕', body: '#0F172A', wing: '#1E3A8A', belly: '#F8FAFC', head: '#0F172A', throat: '#DC2626', beak: '#1E293B', eye: '#090D16', size: 0.76 },
  { label: '404红眼渡鸦', body: '#18181B', wing: '#27272A', belly: '#09090B', head: '#090D16', beak: '#3F3F46', eye: '#F43F5E', size: 0.98 },
];

/**
 * Generates deterministic procedural DNA for any small creature species + integer seed.
 */
export function generateCritterDna(seed = 1, kind = 'calico_cat') {
  const rng = mulberry32(seed * 7919 + kind.length * 131);
  let species = 'cat';
  if (kind.includes('shadow_lamp_cat')) species = 'shadow_lamp_cat';
  else if (kind.includes('capybara')) species = 'capybara';
  else if (kind.includes('squirrel')) species = 'squirrel';
  else if (kind.includes('butterfly')) species = 'butterfly';
  else if (kind.includes('frog') || kind.includes('toad')) species = 'frog';
  else if (kind.includes('hedgehog')) species = 'hedgehog';
  else if (kind.includes('raccoon') || kind.includes('tanuki')) species = 'raccoon_tanuki';
  else if (kind.includes('fox_cub')) species = 'flame_fox_cub';
  else if (kind.includes('slime')) species = 'jade_spirit_slime';
  else if (kind.includes('dog') || kind === 'shiba_inu') species = 'dog';
  else if (kind.includes('pigeon') || kind.includes('raven') || kind.includes('sparrow') || kind === 'bird') species = 'bird';
  else if (kind.includes('duck')) species = 'duck';
  else if (kind.includes('koi')) species = 'koi';
  else if (kind.includes('deer')) species = 'deer';
  else if (kind.includes('rabbit')) species = 'rabbit';

  if (species === 'cat') {
    let idx = Math.floor(rng() * CAT_BREEDS.length);
    if (kind === 'calico_cat') idx = (seed % 3 === 0) ? 1 : (seed % 3 === 1 ? 3 : 7);
    else if (kind === 'orange_cat') idx = (seed % 2 === 0) ? 0 : 4;
    const b = CAT_BREEDS[idx];
    return {
      species: 'cat',
      archetypeKey: `cat_${idx}_${seed % 2}`,
      breedName: b.label,
      ...b,
      hasCollar: (seed % 2) === 0,
      collarColor: (seed % 3 === 0) ? '#E11D48' : '#0284C7',
      billboardMeters: 0.92 + (rng() * 0.12),
    };
  }

  if (species === 'dog') {
    const idx = kind === 'shiba_inu' ? (seed % 4 === 0 ? 1 : (seed % 4 === 2 ? 2 : 0)) : Math.floor(rng() * DOG_BREEDS.length);
    const b = DOG_BREEDS[idx];
    return {
      species: 'dog',
      archetypeKey: `dog_${idx}`,
      breedName: b.label,
      ...b,
      billboardMeters: b.legH <= 2 ? 0.96 : 1.12,
    };
  }

  if (species === 'bird') {
    let idx = Math.floor(rng() * 4);
    if (kind === 'midnight_raven') idx = 4;
    else if (kind === 'sparrow') idx = (seed % 3 === 0) ? 3 : 0;
    else if (kind === 'park_pigeon') idx = (seed % 3 === 0) ? 2 : 1;
    const b = BIRD_SPECIES[idx];
    return {
      species: 'bird',
      archetypeKey: `bird_${idx}`,
      breedName: b.label,
      ...b,
      billboardMeters: b.size,
    };
  }

  if (species === 'duck') {
    const v = seed % 3;
    return {
      species: 'duck',
      archetypeKey: `duck_${v}`,
      breedName: v === 1 ? '白羽灵凫' : '翡翠绿头鸭',
      head: v === 1 ? '#F8FAFC' : '#047857',
      breast: v === 1 ? '#E2E8F0' : '#7C2D12',
      body: v === 1 ? '#FFFFFF' : '#94A3B8',
      speculum: '#0284C7',
      bill: '#FACC15',
      foot: '#F97316',
      billboardMeters: 0.94,
    };
  }

  if (species === 'koi') {
    const v = seed % 4;
    const pals = [
      { label: '红白御三家', base: '#F8FAFC', spot: '#EF4444', spot2: '#DC2626' },
      { label: '大正三色鲤', base: '#F8FAFC', spot: '#EF4444', spot2: '#1E293B' },
      { label: '黄金锦鲤', base: '#FACC15', spot: '#F59E0B', spot2: '#FEF08A' },
      { label: '丹顶红鲤', base: '#FFFFFF', spot: '#E11D48', spot2: '#FFFFFF' },
    ];
    const p = pals[v];
    return {
      species: 'koi',
      archetypeKey: `koi_${v}`,
      breedName: p.label,
      ...p,
      billboardMeters: 0.96,
    };
  }

  if (species === 'deer') {
    const v = seed % 3;
    const pals = [
      { label: '九色星斑鹿', base: '#D97706', belly: '#FEF3C7', spot: '#FFFBEB', antler: '#5EEAD4' },
      { label: '瑶池瑞白鹿', base: '#F1F5F9', belly: '#FFFFFF', spot: '#BAE6FD', antler: '#38BDF8' },
      { label: '丹霞仙灵鹿', base: '#EA580C', belly: '#FFEDD5', spot: '#FDE047', antler: '#A7F3D0' },
    ];
    const p = pals[v];
    return {
      species: 'deer',
      archetypeKey: `deer_${v}`,
      breedName: p.label,
      ...p,
      billboardMeters: 1.48,
    };
  }

  if (species === 'squirrel') {
    const v = seed % 2;
    return {
      species: 'squirrel',
      archetypeKey: `squirrel_${v}`,
      breedName: v === 1 ? '雪松银栗鼠' : '松果花栗鼠',
      base: v === 1 ? '#94A3B8' : '#C2410C',
      belly: '#FEF3C7',
      stripe: v === 1 ? '#334155' : '#7C2D12',
      tailHi: v === 1 ? '#E2E8F0' : '#FB923C',
      billboardMeters: 0.84,
    };
  }
  if (species === 'butterfly') {
    const v = seed % 3;
    const pals = [
      { label: '幻彩蓝闪蝶', wing: '#38BDF8', wing2: '#1D4ED8', rim: '#0F172A', dot: '#FEF08A' },
      { label: '金凤灵蝶', wing: '#FACC15', wing2: '#EA580C', rim: '#1E293B', dot: '#FFFFFF' },
      { label: '绯樱彩蝶', wing: '#F472B6', wing2: '#A855F7', rim: '#1E1B4B', dot: '#A5F3FC' },
    ];
    const p = pals[v];
    return { species: 'butterfly', archetypeKey: `butterfly_${v}`, breedName: p.label, ...p, billboardMeters: 0.78 };
  }
  if (species === 'frog') {
    const v = seed % 3;
    const pals = [
      { label: '荷叶青蛙', base: '#22C55E', back: '#15803D', belly: '#FEF9C3', sac: '#FEF08A', eye: '#090D16' },
      { label: '瑶池招财金蟾', base: '#FACC15', back: '#CA8A04', belly: '#FEF08A', sac: '#FDE047', eye: '#DC2626' },
      { label: '404霓虹箭毒蛙', base: '#22D3EE', back: '#1E1B4B', belly: '#A5F3FC', sac: '#FB7185', eye: '#F43F5E' },
    ];
    const p = pals[v];
    return { species: 'frog', archetypeKey: `frog_${v}`, breedName: p.label, ...p, billboardMeters: 0.78 };
  }
  if (species === 'hedgehog') {
    const v = seed % 2;
    return {
      species: 'hedgehog',
      archetypeKey: `hedgehog_${v}`,
      breedName: v === 1 ? '仙草翠灵猬' : '刺球小刺猬',
      quill: v === 1 ? '#0F766E' : '#57534E',
      quillHi: v === 1 ? '#5EEAD4' : '#D6D3D1',
      face: '#FDE68A',
      nose: '#1E293B',
      billboardMeters: 0.80,
    };
  }
  if (species === 'raccoon_tanuki') {
    const v = seed % 2;
    return {
      species: 'raccoon_tanuki',
      archetypeKey: `tanuki_${v}`,
      breedName: v === 1 ? '招财小狸猫' : '干脆面小浣熊',
      base: v === 1 ? '#B45309' : '#64748B',
      mask: '#1E293B',
      muzzle: '#F8FAFC',
      ring: v === 1 ? '#451A03' : '#0F172A',
      billboardMeters: 0.96,
    };
  }
  if (species === 'flame_fox_cub') {
    const v = seed % 2;
    return {
      species: 'flame_fox_cub',
      archetypeKey: `fox_cub_${v}`,
      breedName: v === 1 ? '冰晶雪狐幼崽' : '赤焰灵狐幼崽',
      base: v === 1 ? '#BAE6FD' : '#F97316',
      tip: v === 1 ? '#FFFFFF' : '#FEF08A',
      accent: v === 1 ? '#38BDF8' : '#EF4444',
      eye: v === 1 ? '#0284C7' : '#7C2D12',
      billboardMeters: 0.92,
    };
  }
  if (species === 'jade_spirit_slime') {
    const v = seed % 2;
    return {
      species: 'jade_spirit_slime',
      archetypeKey: `slime_${v}`,
      breedName: v === 1 ? '金丹琼浆果冻团' : '瑶池灵露果冻团',
      base: v === 1 ? '#FBBF24' : '#2DD4BF',
      core: v === 1 ? '#FEF3C7' : '#CCFBF1',
      shade: v === 1 ? '#D97706' : '#0D9488',
      billboardMeters: 0.84,
    };
  }
  if (species === 'shadow_lamp_cat') {
    const v = seed % 2;
    return {
      species: 'shadow_lamp_cat',
      archetypeKey: `lamp_cat_${v}`,
      breedName: v === 1 ? '青灯引路幽猫' : '404提灯幽灵猫',
      base: '#1E1B4B',
      shade: '#0F172A',
      lamp: v === 1 ? '#22D3EE' : '#FB7185',
      eye: v === 1 ? '#FEF08A' : '#22D3EE',
      billboardMeters: 0.96,
    };
  }
  if (species === 'capybara') {
    const v = seed % 2;
    return {
      species: 'capybara',
      archetypeKey: `capybara_${v}`,
      breedName: v === 1 ? '温泉顶橘卡皮巴拉' : '佛系卡皮巴拉',
      base: '#92400E',
      snout: '#78350F',
      belly: '#B45309',
      hasOrange: true,
      billboardMeters: 1.08,
    };
  }

  const isGrey = (seed % 5) === 3;
  return {
    species: 'rabbit',
    archetypeKey: `rabbit_${isGrey ? 1 : 0}`,
    breedName: isGrey ? '404灰影诡兔' : '404红眼雪兔',
    base: isGrey ? '#CBD5E1' : '#F8FAFC',
    shadow: isGrey ? '#94A3B8' : '#E2E8F0',
    innerEar: '#FDA4AF',
    eye: '#E11D48',
    billboardMeters: 0.90,
  };
}
