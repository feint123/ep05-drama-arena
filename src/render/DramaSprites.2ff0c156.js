import {
  PixelGrid,
  bakePixelStateSet,
  createSpriteUrlCache,
} from '../../engine/index.bac09bba.js';

/**
 * 16-Bit Integer Pixel-Art Sprite Bank for EP05《像素短剧片场》
 * Directly powered by @vibegame/toy-engine's PixelGrid & bakePixelStateSet
 * (auto 1px dark outline + 2-frame animation + white hit-flash silhouette).
 */

function drawHumanoidEnemy(g, st, {
  coat = '#334155',
  coatShade = '#1E293B',
  accent = '#FACC15',
  skin = '#F6D3B8',
  hair = '#1E293B',
  eye = '#0F172A',
  prop = 'baton',
}) {
  const bob = st === 'idle1' ? 1 : st === 'windup' ? -1 : 0;
  const step = st === 'idle1' ? 1 : -1;
  const cx = 10;
  const cy = 11 + bob;

  // Legs
  g.rect(cx - 3 + (step > 0 ? 1 : 0), cy + 5, 2, 3, '#0F172A');
  g.rect(cx + 1 - (step > 0 ? 1 : 0), cy + 5, 2, 3, '#0F172A');

  // Torso / Coat
  g.bevelBox(cx - 4, cy, 8, 6, coat, accent, coatShade);
  g.rect(cx - 1, cy + 1, 2, 4, accent);

  // Head
  g.bevelBox(cx - 3, cy - 6, 6, 6, skin, '#FFF5EE', '#D19C7A');
  g.rect(cx - 4, cy - 7, 8, 2, hair);
  // Eyes
  const eyeCol = st === 'windup' || st === 'cast' ? '#EF4444' : eye;
  g.set(cx - 2, cy - 3, eyeCol);
  g.set(cx + 1, cy - 3, eyeCol);

  // Weapon / Prop
  const wx = st === 'windup' ? cx + 5 : cx + 4;
  const wy = st === 'windup' ? cy - 2 : cy + 1;
  if (prop === 'baton') {
    g.rect(wx, wy - 2, 2, 6, '#94A3B8');
    g.set(wx, wy - 2, '#38BDF8');
  } else if (prop === 'sword') {
    g.line(wx, wy + 2, wx + 3, wy - 5, '#E2E8F0');
    g.set(wx, wy + 2, '#FACC15');
  } else if (prop === 'taser') {
    g.rect(wx, wy, 4, 2, '#38BDF8');
    g.set(wx + 3, wy, '#FEF08A');
  } else if (prop === 'ghost') {
    g.rect(cx - 4, cy - 1, 8, 7, coat);
    g.rect(cx - 3, cy - 5, 6, 4, '#F8FAFC');
    g.set(cx - 1, cy - 3, '#F43F5E');
    g.set(cx + 1, cy - 3, '#F43F5E');
  }
}

function drawBossMech(g, st) {
  const bob = st === 'idle1' ? 1 : st === 'windup' ? -2 : 0;
  const cx = 16;
  const cy = 16 + bob;
  // Nano Banana Boss 1: Obsidian-Black Executive Long Coat + Crimson Lining + Heavy Golden Exoskeleton Pauldrons & Plasma Glaive!
  g.bevelBox(cx - 8, cy - 3, 16, 15, '#111827', '#374151', '#090D16');
  g.rect(cx - 2, cy - 2, 4, 14, '#991B1B'); // Crimson coat lining & tie
  g.bevelBox(cx - 12, cy - 5, 5, 5, '#F59E0B', '#FEF08A', '#92400E'); // Left golden exo-pauldron
  g.bevelBox(cx + 7, cy - 5, 5, 5, '#F59E0B', '#FEF08A', '#92400E');  // Right golden exo-pauldron
  const coreCol = st === 'windup' || st === 'cast' ? '#F43F5E' : '#F59E0B';
  g.bevelBox(cx - 2, cy, 4, 3, coreCol, '#FEF08A', '#78350F'); // Amber exo-core
  // Smug Chaebol Head + Golden Slick Hair + Glowing Crimson Cyber-Visor
  g.bevelBox(cx - 4, cy - 10, 8, 7, '#F3D2B8', '#FFF5EE', '#C98A63');
  g.bevelBox(cx - 5, cy - 13, 10, 4, '#FACC15', '#FEF9C3', '#B45309');
  g.rect(cx - 4, cy - 8, 8, 2, '#090D16');
  g.rect(cx - 3, cy - 8, 6, 1, '#F43F5E'); // Crimson cyber visor
  // Oversized Right Mecha Gauntlet + Black-Gold Plasma Glaive
  const armY = st === 'windup' ? cy - 7 : cy - 1;
  g.bevelBox(cx + 8, armY, 6, 8, '#F59E0B', '#FEF08A', '#78350F');
  g.line(cx + 13, armY + 10, cx + 13, armY - 9, '#FACC15');
  g.rect(cx + 12, armY - 11, 3, 5, '#F43F5E');
  // Golden Exo-Greave Boots
  g.bevelBox(cx - 6, cy + 11, 4, 4, '#D97706', '#FEF08A', '#78350F');
  g.bevelBox(cx + 2, cy + 11, 4, 4, '#D97706', '#FEF08A', '#78350F');
}

function drawBossSectMaster(g, st) {
  const bob = st === 'idle1' ? 1 : st === 'windup' ? -2 : 0;
  const cx = 16;
  const cy = 16 + bob;
  // Nano Banana Boss 2: Orbiting 8-Sword Cyan-Jade Halo + Emerald-Jade & Gold Immortal Robes + Silver Hair & Curved Demon-Jade Horns!
  const swordOffsets = [[-13, -7], [-14, 1], [-11, -12], [-5, -15], [5, -15], [11, -12], [14, 1], [13, -7]];
  for (const [ox, oy] of swordOffsets) {
    g.line(cx + ox, cy + oy, cx + Math.round(ox * 0.78), cy + oy + 4, '#2DD4BF');
    g.set(cx + ox, cy + oy, '#ECFDF5');
  }
  g.bevelBox(cx - 10, cy - 4, 20, 16, '#064E3B', '#0F766E', '#022C22');
  g.rect(cx - 3, cy - 3, 6, 15, '#111827');
  g.rect(cx - 4, cy - 3, 1, 15, '#FACC15');
  g.rect(cx + 3, cy - 3, 1, 15, '#FACC15');
  // Flowing Silver-White Hair + Curved Demon-Jade Horns + Jade Flame Crown
  g.bevelBox(cx - 5, cy - 11, 10, 7, '#E2E8F0', '#FFFFFF', '#94A3B8');
  g.rect(cx - 6, cy - 13, 12, 3, '#F8FAFC');
  g.line(cx - 5, cy - 12, cx - 8, cy - 15, '#115E59');
  g.line(cx + 5, cy - 12, cx + 8, cy - 15, '#115E59');
  g.set(cx - 8, cy - 15, '#5EEAD4');
  g.set(cx + 8, cy - 15, '#5EEAD4');
  g.bevelBox(cx - 2, cy - 15, 4, 3, '#FACC15', '#FEF08A', '#B45309');
  const eyeCol = st === 'windup' || st === 'cast' ? '#FACC15' : '#2DD4BF';
  g.rect(cx - 3, cy - 8, 2, 2, eyeCol);
  g.rect(cx + 1, cy - 8, 2, 2, eyeCol);
}

function drawBossWarden(g, st) {
  const bob = st === 'idle1' ? 1 : st === 'windup' ? -2 : 0;
  const cx = 16;
  const cy = 16 + bob;
  // Nano Banana Boss 3: Brass CRT Monitor Crimson-Eye Head + Rear Clockwork Gears + Chained Talisman Trench Coat + Twin Red-Eye Censers + Hook Staff!
  g.oval(cx - 6, cy - 11, 2.5, 2.5, '#B45309', '#FACC15', '#78350F');
  g.oval(cx + 6, cy - 11, 2.5, 2.5, '#B45309', '#FACC15', '#78350F');
  g.bevelBox(cx - 9, cy - 3, 18, 16, '#27272A', '#52525B', '#090D16');
  g.line(cx - 7, cy - 2, cx + 7, cy + 8, '#94A3B8');
  g.line(cx + 7, cy - 2, cx - 7, cy + 8, '#94A3B8');
  g.rect(cx - 6, cy + 2, 2, 4, '#EF4444');
  g.rect(cx + 4, cy + 3, 2, 4, '#EF4444');
  g.bevelBox(cx - 6, cy - 13, 12, 10, '#B45309', '#F59E0B', '#451A03');
  g.rect(cx - 4, cy - 11, 8, 6, '#090D16');
  const eyeR = st === 'windup' || st === 'cast' ? 2.4 : 1.8;
  g.oval(cx, cy - 8, eyeR, eyeR, '#EF4444', '#FEF08A', '#991B1B');
  g.oval(cx - 12, cy - 6, 2.2, 2.2, '#D97706', '#FEF08A', '#78350F');
  g.set(cx - 12, cy - 6, '#EF4444');
  g.line(cx + 12, cy + 12, cx + 12, cy - 10, '#78350F');
  g.bevelBox(cx + 10, cy - 13, 5, 4, '#94A3B8', '#E2E8F0', '#334155');
}

function drawProp(g, kind) {
  if (kind === 'champagne_tower') {
    g.bevelBox(3, 12, 14, 5, '#881337', '#F43F5E', '#4C0519');
    g.rect(5, 8, 10, 4, '#FEF08A');
    g.rect(7, 4, 6, 4, '#FACC15');
    g.rect(9, 2, 2, 2, '#FFFFFF');
  } else if (kind === 'alchemy_furnace') {
    g.bevelBox(4, 5, 12, 10, '#B45309', '#FACC15', '#78350F');
    g.rect(7, 8, 6, 4, '#22D3EE');
    g.rect(5, 15, 3, 3, '#451A03');
    g.rect(12, 15, 3, 3, '#451A03');
  } else if (kind === 'cursed_clock') {
    g.bevelBox(5, 2, 10, 16, '#334155', '#64748B', '#0F172A');
    g.oval(10, 7, 3.5, 3.5, '#F8FAFC', '#FFFFFF', '#CBD5E1');
    g.set(10, 7, '#F43F5E');
    g.set(10, 5, '#0F172A');
    g.rect(9, 12, 2, 4, '#FACC15');
  } else {
    // supply_crate
    g.bevelBox(3, 4, 14, 13, '#059669', '#34D399', '#065F46');
    g.hazard(4, 9, 12, 3, '#FACC15', '#0F172A');
  }
}

export function createDramaSpriteBank() {
  const bank = {
    // Minions
    security_guard: bakePixelStateSet(20, 22, 3, (g, st) =>
      drawHumanoidEnemy(g, st, { coat: '#1E293B', coatShade: '#0F172A', accent: '#38BDF8', hair: '#0F172A', prop: 'baton' })
    ),
    snob_relative: bakePixelStateSet(20, 22, 3, (g, st) =>
      drawHumanoidEnemy(g, st, { coat: '#9D174D', coatShade: '#500724', accent: '#FACC15', hair: '#78350F', prop: 'baton' })
    ),
    taser_merc: bakePixelStateSet(20, 22, 3, (g, st) =>
      drawHumanoidEnemy(g, st, { coat: '#374151', coatShade: '#111827', accent: '#F97316', hair: '#475569', prop: 'taser' })
    ),
    sect_disciple: bakePixelStateSet(20, 22, 3, (g, st) =>
      drawHumanoidEnemy(g, st, { coat: '#E2E8F0', coatShade: '#94A3B8', accent: '#38BDF8', hair: '#1E293B', prop: 'sword' })
    ),
    sword_elder: bakePixelStateSet(20, 22, 3, (g, st) =>
      drawHumanoidEnemy(g, st, { coat: '#5B21B6', coatShade: '#2E1065', accent: '#FACC15', hair: '#CBD5E1', prop: 'sword' })
    ),
    fake_neighbor: bakePixelStateSet(20, 22, 3, (g, st) =>
      drawHumanoidEnemy(g, st, { coat: '#334155', coatShade: '#0F172A', accent: '#F43F5E', skin: '#E2E8F0', hair: '#090D16', eye: '#F43F5E', prop: 'baton' })
    ),
    red_shadow: bakePixelStateSet(20, 22, 3, (g, st) =>
      drawHumanoidEnemy(g, st, { coat: '#881337', coatShade: '#4C0519', accent: '#F43F5E', prop: 'ghost' })
    ),
    grenade_merc: bakePixelStateSet(20, 22, 3, (g, st) =>
      drawHumanoidEnemy(g, st, { coat: '#3F6212', coatShade: '#1A2E05', accent: '#F97316', hair: '#1E293B', prop: 'taser' })
    ),
    mortar_alchemist: bakePixelStateSet(20, 22, 3, (g, st) =>
      drawHumanoidEnemy(g, st, { coat: '#9A3412', coatShade: '#431407', accent: '#FACC15', hair: '#7C2D12', prop: 'sword' })
    ),
    cursed_bomber: bakePixelStateSet(20, 22, 3, (g, st) =>
      drawHumanoidEnemy(g, st, { coat: '#1E1B4B', coatShade: '#090D16', accent: '#22D3EE', skin: '#CBD5E1', eye: '#F43F5E', prop: 'ghost' })
    ),

    // Multi-phase Bosses (32x32 grid * 3 = 96x96 crisp sprites)
    boss_young_master: bakePixelStateSet(32, 32, 3, drawBossMech),
    boss_sect_master: bakePixelStateSet(32, 32, 3, drawBossSectMaster),
    boss_warden: bakePixelStateSet(32, 32, 3, drawBossWarden),

    // Interactive Scene Props
    champagne_tower: bakePixelStateSet(20, 20, 3, (g) => drawProp(g, 'champagne_tower'), { states: ['idle0'] }),
    alchemy_furnace: bakePixelStateSet(20, 20, 3, (g) => drawProp(g, 'alchemy_furnace'), { states: ['idle0'] }),
    cursed_clock: bakePixelStateSet(20, 20, 3, (g) => drawProp(g, 'cursed_clock'), { states: ['idle0'] }),
    supply_crate: bakePixelStateSet(20, 20, 3, (g) => drawProp(g, 'supply_crate'), { states: ['idle0'] }),
  };

  const rawGetUrl = createSpriteUrlCache(bank);
  const getUrl = (key, state = 'idle0') => rawGetUrl(bank[key] ? key : 'security_guard', state);
  return { bank, getUrl };
}
