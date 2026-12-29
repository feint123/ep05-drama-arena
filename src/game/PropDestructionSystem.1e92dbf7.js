/**
 * PropDestructionSystem — 2.5D 物理道具受击破损、碎片弹跳、爆破溅射与路人惊慌系统
 */

import { dist, HALF_W, HALF_H } from './PhysicsCollision.87aab21e.js';

export function panicNearbyPedestrians(pedestrians, x, y, radius = 260) {
  for (const ped of pedestrians) {
    const d = dist(x, y, ped.x, ped.y);
    if (d <= radius) {
      ped.panicTimer = 2.8;
      ped.facing = ped.x >= x ? 1 : -1;
      ped.bubble = d < 130 ? '!?' : '!';
    }
  }
}

export const PROP_DESTROY_LABELS = {
  car: '砸爆豪车!',
  scooter: '撞飞电驴!',
  tree: '拦腰斩断!',
  vending: '砸爆贩卖机!',
  streetlamp: '劈倒路灯!',
  hydrant: '冲爆消防栓!',
  banquet: '掀翻宴席!',
  bush: '劈碎花坛!',
  cauldron: '炸毁炼丹炉!',
  sword_rack: '劈断剑架!',
  incense_burner: '轰翻香炉!',
  stone_lantern: '击碎石灯!',
  spirit_stele: '斩裂灵碑!',
  zoo_cage: '砸开铁笼!',
  rule_board: '撕碎规则牌!',
  shelf: '掀翻货架!',
  freezer: '砸爆冰柜!',
  counter: '劈碎收银台!',
  mailbox: '砸烂信箱!',
  shared_bike_row: '撞翻共享单车排!',
  spirit_crystal: '震碎灵脉晶簇!',
  cave_grotto: '轰塌仙人洞府!',
  jade_pavilion: '劈裂飞檐玉亭!',
};

export function spawnPropDebris(engine, pr, count, fromX, fromY) {
  const dx = pr.x - (fromX ?? pr.x);
  const dy = pr.y - (fromY ?? pr.y);
  const baseAng = Math.atan2(dy, dx);
  const palettes = {
    car: [pr.style?.body || '#DC2626', '#94A3B8', '#7DD3FC', '#1E293B'],
    scooter: [pr.color || '#FACC15', '#334155', '#E2E8F0'],
    tree: ['#78350F', '#2E7D32', '#4CAF50', '#81C784'],
    vending: [pr.color || '#38BDF8', '#E2E8F0', '#EF4444', '#FACC15'],
    streetlamp: ['#475569', '#FEF08A', '#94A3B8'],
    hydrant: ['#DC2626', '#38BDF8', '#E0F2FE'],
    banquet: ['#F8FAFC', pr.cloth || '#B91C1C', '#FACC15'],
    bush: ['#1E5631', '#4CAF50', '#FB7185'],
    cauldron: ['#B45309', '#F59E0B', '#38BDF8', '#FEF08A'],
    sword_rack: ['#78350F', '#E2E8F0', '#38BDF8', '#FACC15'],
    incense_burner: ['#92400E', '#F59E0B', '#CBD5E1'],
    stone_lantern: ['#64748B', '#94A3B8', '#FEF08A'],
    spirit_stele: ['#475569', '#38BDF8', '#CBD5E1'],
    zoo_cage: ['#64748B', '#334155', '#FACC15'],
    rule_board: ['#7F1D1D', '#F43F5E', '#F8FAFC'],
    shelf: ['#94A3B8', '#EF4444', '#FACC15', '#38BDF8'],
    freezer: ['#E2E8F0', '#38BDF8', '#BAE6FD'],
    counter: ['#475569', '#94A3B8', '#22D3EE'],
    mailbox: ['#166534', '#F8FAFC', '#F43F5E'],
    shared_bike_row: ['#FACC15', '#38BDF8', '#1E293B', '#E2E8F0'],
    spirit_crystal: ['#22D3EE', '#5EEAD4', '#E0F2FE', '#38BDF8'],
    cave_grotto: ['#475569', '#38BDF8', '#CBD5E1', '#FACC15'],
    jade_pavilion: ['#0F766E', '#5EEAD4', '#B91C1C', '#FACC15'],
  };
  const cols = palettes[pr.kind] || ['#94A3B8', '#FACC15'];
  for (let i = 0; i < count; i++) {
    const spread = baseAng + (Math.random() - 0.5) * 2.4;
    const spd = 85 + Math.random() * 195;
    engine.propDebris.push({
      x: pr.x + (Math.random() - 0.5) * (pr.w * 0.5),
      y: pr.y - 8 + (Math.random() - 0.5) * 14,
      z: 10 + Math.random() * 22,
      vx: Math.cos(spread) * spd,
      vy: Math.sin(spread) * spd * 0.72,
      vz: 140 + Math.random() * 130,
      size: i % 3 === 0 ? 6 : 4,
      color: cols[i % cols.length],
      bounces: 0,
      life: 1.5 + Math.random() * 0.7,
    });
  }
}

export function damageProp(engine, pr, dmg, fromX, fromY) {
  if (!pr || !pr.alive) return;
  pr.hp -= dmg;
  pr.hitFlash = 0.14;
  pr.hitShake = 0.24;
  spawnPropDebris(engine, pr, 5, fromX, fromY);
  panicNearbyPedestrians(engine.pedestrians, pr.x, pr.y, 240);
  engine.scene.onCombatImpulse(pr.x, pr.y, 180, (pr.x - (fromX ?? pr.x)) * 1.4, -40);
  engine.hd2d?.builder?.buildingManager?.triggerBuildingImpact?.(pr.x, pr.y, 175);
  if (pr.damageStage === 0 && pr.hp > 0 && pr.hp <= pr.maxHp * 0.55) {
    pr.damageStage = 1;
    engine.shake.add(0.2);
    engine.effects.push({ kind: 'hit_spark', x: pr.x, y: pr.y - 16, radius: 24, color: '#FACC15', life: 0.22, maxLife: 0.22 });
    engine.floatTexts.push({ x: pr.x, y: pr.y - pr.h, text: '破损!', color: '#FACC15', scale: 1.0, life: 0.65, maxLife: 0.65 });
  }
  if (pr.hp <= 0) explodeProp(engine, pr, fromX, fromY);
}

export function explodeProp(engine, pr, fromX = null, fromY = null) {
  pr.alive = false;
  pr.broken = true;
  engine.shake.add(pr.explodes ? 0.62 : 0.36);
  engine.audio?.playSlap(2);
  spawnPropDebris(engine, pr, pr.explodes ? 20 : 12, fromX ?? engine.player.x, fromY ?? engine.player.y);
  engine._spawnBurstParticles(pr.x, pr.y - 10, pr.explodes ? '#FB923C' : engine.episode.themeColor, pr.explodes ? 22 : 12);
  engine.scene.stampWreckageDecal(pr);
  engine.scene.applyFoliageImpulse(pr.x, pr.y, pr.explodes ? 190 : 120, pr.explodes ? 1.65 : 1.0, engine.props);
  engine.scene.onCombatImpulse(pr.x, pr.y, pr.explodes ? 280 : 200, (pr.x - (fromX ?? engine.player.x)) * 1.8, -60);
  engine.hd2d?.builder?.buildingManager?.triggerBuildingImpact?.(pr.x, pr.y, pr.explodes ? 260 : 185);
  engine.weatherSurface.applyThermalImpact(pr.x - HALF_W, pr.y - HALF_H, 120);
  panicNearbyPedestrians(engine.pedestrians, pr.x, pr.y, 360);
  engine.effects.push({
    kind: pr.explodes ? 'gold_boom' : 'shockwave',
    x: pr.x,
    y: pr.y - 8,
    radius: pr.explodes ? 155 : 92,
    color: pr.explodes ? '#FB923C' : engine.episode.themeColor,
    life: 0.4,
    maxLife: 0.4,
  });
  const heal = pr.explodes ? 20 : 10;
  engine.player.hp = Math.min(engine.player.maxHp, engine.player.hp + heal);
  engine.player.hype += Math.round((pr.explodes ? 140 : 75) * engine.player.hypeMult);
  engine.floatTexts.push({
    x: pr.x,
    y: pr.y - 26,
    text: `${PROP_DESTROY_LABELS[pr.kind] || '破坏场景!'} +${heal}HP`,
    color: '#34D399',
    scale: 1.18,
    life: 0.95,
    maxLife: 0.95,
  });
  if (pr.explodes) {
    for (const e of engine.enemies) {
      if (e.hp > 0 && dist(pr.x, pr.y, e.x, e.y) <= 165) {
        engine._damageEnemy(e, Math.round(72 * engine.player.atkMult), {
          isCrit: true,
          knockForce: 360,
          fromX: pr.x,
          fromY: pr.y,
          word: '爆破砸飞!',
        });
      }
    }
  }
}
