import {
  PixelGrid,
  bakePixelStateSet,
  createSpriteUrlCache,
} from '../../engine/index.12c00f05.js';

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
  // Golden Mech Shoulders & Torso
  g.bevelBox(cx - 10, cy - 4, 20, 13, '#D97706', '#FEF08A', '#78350F');
  g.hazard(cx - 8, cy + 5, 16, 3, '#FACC15', '#0F172A');
  // Core Reactor
  const coreCol = st === 'windup' || st === 'cast' ? '#F43F5E' : '#22D3EE';
  g.bevelBox(cx - 3, cy - 1, 6, 5, coreCol, '#FFFFFF', '#0369A1');
  // Cockpit Head (Smug Young Master)
  g.bevelBox(cx - 5, cy - 11, 10, 7, '#1E293B', '#64748B', '#090D16');
  g.rect(cx - 3, cy - 9, 6, 4, '#F6D3B8');
  g.rect(cx - 4, cy - 11, 8, 2, '#FACC15'); // Gold slick hair
  g.set(cx - 2, cy - 7, '#0F172A');
  g.set(cx + 1, cy - 7, '#0F172A');
  // Mech Arms
  const armY = st === 'windup' ? cy - 7 : cy - 1;
  g.bevelBox(cx - 14, armY, 4, 9, '#F59E0B', '#FEF08A', '#92400E');
  g.bevelBox(cx + 10, armY, 4, 9, '#F59E0B', '#FEF08A', '#92400E');
  // Legs
  g.rect(cx - 7, cy + 9, 5, 5, '#334155');
  g.rect(cx + 2, cy + 9, 5, 5, '#334155');
}

function drawBossSectMaster(g, st) {
  const bob = st === 'idle1' ? 1 : st === 'windup' ? -2 : 0;
  const cx = 16;
  const cy = 16 + bob;
  // Floating Demon Aura Cape
  g.bevelBox(cx - 11, cy - 5, 22, 16, '#4C1D95', '#A855F7', '#1E1B4B');
  g.rect(cx - 6, cy - 2, 12, 12, '#0F172A');
  g.rect(cx - 1, cy - 2, 2, 12, '#F43F5E');
  // Head + Crown
  g.bevelBox(cx - 5, cy - 11, 10, 8, '#E2E8F0', '#FFFFFF', '#94A3B8');
  g.rect(cx - 6, cy - 13, 12, 3, '#1E1B4B');
  g.rect(cx - 2, cy - 15, 4, 3, '#FACC15'); // Golden Tao Crown
  // Glowing Demon Eyes
  const eyeCol = st === 'windup' || st === 'cast' ? '#FACC15' : '#F43F5E';
  g.rect(cx - 3, cy - 7, 2, 2, eyeCol);
  g.rect(cx + 1, cy - 7, 2, 2, eyeCol);
  // Floating Flying Swords
  const swY = st === 'windup' ? cy - 11 : cy - 5;
  g.line(cx - 13, swY + 6, cx - 13, swY - 3, '#38BDF8');
  g.line(cx + 13, swY + 6, cx + 13, swY - 3, '#F43F5E');
}

function drawBossWarden(g, st) {
  const bob = st === 'idle1' ? 1 : st === 'windup' ? -2 : 0;
  const cx = 16;
  const cy = 15 + bob;
  // Tall Eerie Trenchcoat + Red Armband
  g.bevelBox(cx - 9, cy - 3, 18, 16, '#1E293B', '#475569', '#090D16');
  g.rect(cx - 9, cy + 2, 18, 2, '#F43F5E'); // Red rule ribbon
  // Faceless White Mask Head with Glitch Red Eye
  g.oval(cx, cy - 8, 5, 6, '#F8FAFC', '#FFFFFF', '#CBD5E1');
  if (st === 'windup' || st === 'cast') {
    g.rect(cx - 3, cy - 9, 6, 3, '#0F172A');
    g.rect(cx - 1, cy - 8, 2, 2, '#F43F5E');
  } else {
    g.line(cx - 3, cy - 8, cx + 3, cy - 8, '#F43F5E');
  }
  // Floating Red Rule Scroll & Keys
  g.bevelBox(cx + 9, cy - 6, 5, 9, '#F43F5E', '#FDA4AF', '#881337');
  g.rect(cx + 10, cy - 4, 3, 1, '#FEF08A');
  g.rect(cx + 10, cy - 1, 3, 1, '#FEF08A');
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
