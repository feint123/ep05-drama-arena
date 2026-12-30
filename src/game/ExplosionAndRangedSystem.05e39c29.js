/**
 * ExplosionAndRangedSystem — V30 有趣的敌人远程抛物线重武器 + 统一 3D 像素爆炸与全场景物理耦合系统
 *
 * 核心机制：
 * 1. 多样化远程抛物线重武器弹药 (ordnances)：
 *    - grenade_40mm：都市【重装榴弹佣兵】与主角【六联重型榴弹炮】发射的 40mm 高爆榴弹，真实 3D 重力抛物线 + 落地弹跳引信闪烁；
 *    - alchemy_pill_bomb：修仙【爆炎丹修】投掷的九转爆炎丹炉弹，高抛弧线拖曳丹火像素尾迹，落地炸裂紫金丹火；
 *    - cursed_crt_bomb：怪谈【404掷弹诡影】抛投的诅咒雪花显像管电视炸弹，空中翻滚闪烁红蓝噪波，炸出电磁怪谈冲击波；
 *    - boss_mortar_shell：关底 Boss 二/三阶段空袭迫击炮齐射，带地面收缩红圈预警！
 * 2. 极爽交互【本垒打完美弹反】：
 *    - 当敌方榴弹/爆炎丹/诅咒电视飞近主角时，触发闪避防反（或挥动近战武器迎击）可直接将炸弹“本垒打”抽飞回敌群并造成 2.2 倍暴击大爆炸！
 * 3. 统一 3D 像素大爆炸系统 (triggerPixelExplosion)：
 *    - 生成多层 3D 体素火球核 + 翻滚升腾的 3D 像素蘑菇烟云 + 14 颗受重力弹跳的 3D 像素弹片 + 动态 3D 强光点光源闪烁；
 *    - 全场景物理联动：压弯 3D 交互草丛、激起 3D 像素光追水池巨浪与水花、引爆周围豪车/炼丹炉/冰柜实现爽快连环殉爆！
 */

import { dist } from './PhysicsCollision.0f992049.js';
import { damageProp, panicNearbyPedestrians } from './PropDestructionSystem.f0889427.js';
import { getElevationPxAt } from '../render3d/MountainPeaks3D.7e94e009.js';

export const ORDNANCE_SPECS = {
  grenade_40mm: {
    label: '40mm高爆榴弹',
    flightDur: 0.92,
    arcHeightPx: 112,
    blastRadius: 118,
    damage: 34,
    playerDamage: 118,
    bounces: 1,
    fuseAfterBounce: 0.34,
    coreColor: '#FEF08A',
    fireColor: '#F97316',
    smokeColor: '#334155',
    meshStyle: 'grenade',
  },
  alchemy_pill_bomb: {
    label: '九转爆炎丹',
    flightDur: 1.04,
    arcHeightPx: 142,
    blastRadius: 124,
    damage: 32,
    playerDamage: 124,
    bounces: 0,
    fuseAfterBounce: 0,
    coreColor: '#FFFBEB',
    fireColor: '#FB923C',
    smokeColor: '#4C1D95',
    meshStyle: 'pill_orb',
  },
  cursed_crt_bomb: {
    label: '404诅咒显像管',
    flightDur: 1.08,
    arcHeightPx: 128,
    blastRadius: 122,
    damage: 33,
    playerDamage: 120,
    bounces: 1,
    fuseAfterBounce: 0.28,
    coreColor: '#E0F2FE',
    fireColor: '#22D3EE',
    smokeColor: '#881337',
    meshStyle: 'crt_tv',
  },
  boss_mortar_shell: {
    label: '重型迫击重炮',
    flightDur: 1.18,
    arcHeightPx: 185,
    blastRadius: 136,
    damage: 38,
    playerDamage: 135,
    bounces: 0,
    fuseAfterBounce: 0,
    coreColor: '#FEF08A',
    fireColor: '#EF4444',
    smokeColor: '#1E293B',
    meshStyle: 'mortar',
  },
};

/**
 * Fires a 3D parabolic explosive ordnance from (startX, startY) toward (targetX, targetY).
 */
export function launchParabolicOrdnance(engine, {
  kind = 'grenade_40mm',
  fromPlayer = false,
  startX,
  startY,
  startZPx = 28,
  targetX,
  targetY,
  damage = null,
  blastRadius = null,
} = {}) {
  const spec = ORDNANCE_SPECS[kind] || ORDNANCE_SPECS.grenade_40mm;
  const bp = engine.scene?.activeBlueprint;
  const clampedTX = Math.max(80, Math.min((engine.scene?.worldW || 5120) - 80, targetX));
  const clampedTY = Math.max(110, Math.min((engine.scene?.worldH || 3584) - 80, targetY));
  const startElev = getElevationPxAt(bp, startX, startY);
  const endElev = getElevationPxAt(bp, clampedTX, clampedTY);

  if (!engine.ordnances) engine.ordnances = [];
  engine.ordnances.push({
    id: `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind,
    spec,
    fromPlayer,
    startX,
    startY,
    startZ: startElev + startZPx,
    targetX: clampedTX,
    targetY: clampedTY,
    endZ: endElev,
    x: startX,
    y: startY,
    z: startElev + startZPx,
    elapsed: 0,
    flightDur: fromPlayer ? spec.flightDur * 0.68 : spec.flightDur,
    arcHeightPx: fromPlayer ? spec.arcHeightPx * 0.72 : spec.arcHeightPx,
    bounced: false,
    fuseTimer: 0,
    deflected: false,
    spin: Math.random() * 6.28,
    trailTimer: 0,
    blastRadius: blastRadius || (fromPlayer ? spec.blastRadius * 1.12 : spec.blastRadius),
    damage: damage ?? (fromPlayer ? Math.round(spec.playerDamage * (engine.player?.atkMult || 1)) : spec.damage),
  });
}

/**
 * Attempt to deflect nearby incoming enemy grenades/bombs back at enemies (Home-Run Parry / Melee Bat!).
 */
export function tryDeflectNearbyOrdnance(engine, centerX, centerY, reachPx = 92) {
  if (!engine.ordnances?.length) return 0;
  let deflectedCount = 0;

  for (const ord of engine.ordnances) {
    if (ord.fromPlayer || ord.deflected) continue;
    const altitudeAboveActor = Math.abs((ord.z || 0) - ((engine.player?.elevationPx || 0) + 24));
    if (dist(centerX, centerY, ord.x, ord.y) <= reachPx && altitudeAboveActor < 92) {
      // Pick closest living enemy as home-run target!
      let bestE = null;
      let bestD = 1e9;
      for (const e of engine.enemies || []) {
        if (e.hp <= 0) continue;
        const d = dist(ord.x, ord.y, e.x, e.y);
        if (d < bestD) {
          bestD = d;
          bestE = e;
        }
      }
      const aimAngle = engine.player?.aimAngle || 0;
      const tx = bestE ? bestE.x : ord.x + Math.cos(aimAngle) * 280;
      const ty = bestE ? bestE.y : ord.y + Math.sin(aimAngle) * 280;

      ord.fromPlayer = true;
      ord.deflected = true;
      ord.bounced = false;
      ord.startX = ord.x;
      ord.startY = ord.y;
      ord.startZ = Math.max(24, ord.z);
      ord.targetX = tx;
      ord.targetY = ty;
      ord.endZ = getElevationPxAt(engine.scene?.activeBlueprint, tx, ty);
      ord.elapsed = 0;
      ord.flightDur = 0.46;
      ord.arcHeightPx = 68;
      ord.damage = Math.round(165 * (engine.player?.atkMult || 1));
      ord.blastRadius = (ord.blastRadius || 120) * 1.28;

      deflectedCount++;
      engine.hitStop?.trigger?.(0.14, 0.08);
      engine.shake?.add(0.35);
      engine.audio?.playPerfectParry?.();
      engine.floatTexts?.push({
        x: ord.x,
        y: ord.y - 36,
        text: '本垒打弹反榴弹!!',
        color: '#FACC15',
        scale: 1.38,
        life: 1.0,
        maxLife: 1.0,
      });
      engine.effects?.push({
        kind: 'parry_flash',
        x: ord.x,
        y: ord.y - 18,
        radius: 64,
        color: '#FACC15',
        life: 0.24,
        maxLife: 0.24,
      });
    }
  }
  return deflectedCount;
}

/**
 * Unified 3D Pixel Explosion System!
 * Spawns multi-stage 3D voxel fireball, rising 3D mushroom smoke, bouncing 3D shrapnel,
 * dynamic 3D blast lighting, grass flattening, ray-traced water shockwaves, and chain prop explosions!
 */
export function triggerPixelExplosion(engine, {
  x,
  y,
  zPx = null,
  radius = 124,
  damage = 95,
  fromPlayer = true,
  fromEnemy = false,
  coreColor = '#FEF08A',
  fireColor = '#F97316',
  smokeColor = '#334155',
  label = '轰隆!!',
  chainDepth = 0,
} = {}) {
  if (!engine) return;
  const bp = engine.scene?.activeBlueprint;
  const elevPx = zPx !== null ? zPx : getElevationPxAt(bp, x, y);

  // 1. Camera trauma, directional hit-stop & punchy 3-stage 3D explosion SFX
  const shakeMag = Math.min(0.95, 0.44 + (radius / 240));
  engine.shake?.add(shakeMag);
  const expScale = Math.min(1.3, Math.max(0.55, radius / 120));
  const expStyle = smokeColor === '#4C1D95' ? 'alchemy_pill_bomb' : (smokeColor === '#881337' ? 'cursed_crt_bomb' : 'grenade');
  engine.audio?.playExplosion?.(expScale, expStyle);
  if (fromPlayer && chainDepth === 0) {
    engine.hitStop?.trigger?.(0.06, 0.12);
  }

  // 2. Register rich 3D Voxel Explosion Cluster rendered natively in 3D space by HD2DRenderer!
  if (!engine.explosions3D) engine.explosions3D = [];
  const shrapnel = [];
  const shrapnelCount = 14;
  for (let i = 0; i < shrapnelCount; i++) {
    const ang = (Math.PI * 2 * i) / shrapnelCount + (Math.random() - 0.5) * 0.35;
    const spd = 95 + Math.random() * 210;
    shrapnel.push({
      x,
      y,
      z: elevPx + 14 + Math.random() * 18,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      vz: 155 + Math.random() * 165,
      floorZ: elevPx,
      sizeM: i % 3 === 0 ? 0.22 : 0.15,
      color: i % 3 === 0 ? coreColor : (i % 2 === 0 ? fireColor : '#475569'),
    });
  }

  const smokePuffs = [];
  for (let s = 0; s < 7; s++) {
    const a = (Math.PI * 2 * s) / 7 + Math.random() * 0.4;
    const rr = (s === 0 ? 0 : 16 + Math.random() * (radius * 0.34));
    smokePuffs.push({
      ox: Math.cos(a) * rr,
      oy: Math.sin(a) * rr,
      oz: 12 + s * 6,
      riseSpd: 38 + Math.random() * 34,
      scaleM: 0.45 + (s % 3) * 0.22,
      color: s < 2 ? fireColor : smokeColor,
    });
  }

  engine.explosions3D.push({
    id: `exp3d_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    x,
    y,
    z: elevPx,
    radius,
    coreColor,
    fireColor,
    smokeColor,
    age: 0,
    maxAge: 0.95,
    shrapnel,
    smokePuffs,
  });

  // 3. Coupled Ground Scorch Decal + Grass Flattening Shockwave + Ray-Traced Water Blast Waves!
  engine.scene?.stampDecal?.('scorch', x, y, '#0F172A');
  engine.effects?.push({
    kind: 'gold_boom',
    x,
    y,
    zPx: elevPx,
    radius,
    color: fireColor,
    life: 0.42,
    maxLife: 0.42,
  });
  engine.effects?.push({
    kind: 'shockwave',
    x,
    y,
    zPx: elevPx,
    radius: radius * 1.28,
    color: coreColor,
    life: 0.38,
    maxLife: 0.38,
  });
  engine._spawnBurstParticles?.(x, y - 8, fireColor, 20);
  panicNearbyPedestrians(engine.pedestrians || [], x, y, radius * 2.6);
  engine.scene?.onCombatImpulse?.(x, y, radius * 2.1, 0, -65);
  engine.cutGrass?.(x, y, radius * 1.16);

  // Couple directly into 3D Pixel Ray-Traced Water Pools!
  engine.hd2d?.waterRaytracer?.triggerExplosionWave?.(x, y, radius * 1.35, 1.85);

  if (label) {
    engine.floatTexts?.push({
      x,
      y: y - 34,
      text: label,
      color: coreColor,
      scale: 1.26,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  // 4. Damage & Knockback Enemies (including heavy Boss Poise/Toughness destruction!)
  if ((fromPlayer || chainDepth > 0) && damage > 0) {
    for (const e of engine.enemies || []) {
      if (e.hp <= 0) continue;
      const d = dist(x, y, e.x, e.y);
      if (d <= radius + (e.radius || 16)) {
        const falloff = Math.max(0.45, 1 - d / (radius * 1.35));
        const finalDmg = Math.round(damage * falloff);
        engine._damageEnemy?.(e, finalDmg, {
          isCrit: falloff > 0.72,
          knockForce: Math.round(380 * falloff),
          fromX: x,
          fromY: y,
          word: '炸飞!!',
          poiseDmg: 46 * falloff,
        });
      }
    }
    engine.buildingDestruction?.applyExplosionDemolition?.(x, y, radius, damage, { fromChain: chainDepth > 0 });
  } else {
    engine.buildingDestruction?.carveWorldGroundAndProps?.(x, y, {
      radiusM: Math.max(1.4, Math.min(3.4, (radius / 32) * 0.58)),
      maxDepthLayers: chainDepth > 0 ? 4 : 5,
      scorchRim: true,
      propRadiusPx: radius * 0.95,
      propDmg: 120,
      fromX: x,
      fromY: y,
      fromGasChain: chainDepth > 0,
    });
  }

  // 5. Damage Player if enemy ordnance (reduced by 55% if armored on a mount, 100% immune during dash/invuln!)
  if (fromEnemy && engine.player && engine.player.hp > 0) {
    const p = engine.player;
    const dP = dist(x, y, p.x, p.y);
    if (dP <= radius * 0.88 + (p.radius || 14)) {
      if ((p.dashTimer || 0) > 0) {
        engine._triggerPerfectParry?.(null, x, y);
      } else if ((p.invuln || 0) <= 0 && !engine.cutscene && !engine.director?.isActive?.()) {
        const falloff = Math.max(0.4, 1 - dP / (radius * 1.15));
        const mountMitigation = p.activeMount ? 0.55 : 1.0;
        engine._damagePlayer?.(Math.max(6, Math.round(damage * falloff * mountMitigation)), { x, y });
      }
    }
  }

  // 6. Chain-Detonate Nearby Destructible 3D Props (Cars, Alchemy Cauldrons, Freezers, Vending Machines!)
  if (chainDepth < 2) {
    for (const pr of engine.props || []) {
      if (!pr.alive) continue;
      const dp = dist(x, y, pr.x, pr.y);
      if (dp <= radius + (pr.radius || 22)) {
        const wasExplosive = pr.explodes || pr.kind === 'car' || pr.kind === 'cauldron' || pr.kind === 'freezer';
        const prevAlive = pr.alive;
        damageProp(engine, pr, 95, x, y);
        if (prevAlive && !pr.alive && wasExplosive) {
          triggerPixelExplosion(engine, {
            x: pr.x,
            y: pr.y,
            radius: 132,
            damage: Math.round(105 * (engine.player?.atkMult || 1)),
            fromPlayer: true,
            fromEnemy: false,
            coreColor: '#FEF08A',
            fireColor: pr.kind === 'cauldron' ? '#A855F7' : (pr.kind === 'freezer' ? '#22D3EE' : '#FB923C'),
            smokeColor: '#1E293B',
            label: '连环殉爆!!',
            chainDepth: chainDepth + 1,
          });
        }
      }
    }
  }
}

/**
 * Steps all active parabolic 3D ordnances & 3D voxel explosions each frame.
 */
export function updateOrdnancesAndExplosions(engine, dt) {
  // 1. Update parabolic ordnances
  if (engine.ordnances?.length) {
    for (let i = engine.ordnances.length - 1; i >= 0; i--) {
      const ord = engine.ordnances[i];

      // Auto-check player parry aura deflection!
      if (!ord.fromPlayer && (engine.player?.dashTimer || 0) > 0) {
        if (dist(engine.player.x, engine.player.y, ord.x, ord.y) <= 88) {
          tryDeflectNearbyOrdnance(engine, engine.player.x, engine.player.y, 94);
        }
      }

      if (!ord.bounced) {
        ord.elapsed += dt;
        const u = Math.min(1, ord.elapsed / Math.max(0.15, ord.flightDur));
        ord.x = ord.startX + (ord.targetX - ord.startX) * u;
        ord.y = ord.startY + (ord.targetY - ord.startY) * u;
        const baseZ = ord.startZ + (ord.endZ - ord.startZ) * u;
        ord.z = baseZ + 4 * ord.arcHeightPx * u * (1 - u);
        ord.spin += dt * 9.5;

        ord.trailTimer -= dt;
        if (ord.trailTimer <= 0) {
          ord.trailTimer = 0.045;
          engine.particles?.push({
            x: ord.x,
            y: ord.y - ord.z * 0.65,
            vx: (Math.random() - 0.5) * 18,
            vy: -12 - Math.random() * 18,
            size: 3,
            color: ord.fromPlayer ? '#FACC15' : ord.spec.fireColor,
            life: 0.24,
            maxLife: 0.24,
          });
        }

        // Player-launched grenades detonate immediately on direct enemy impact near ground!
        if (ord.fromPlayer && u > 0.35) {
          let directHit = false;
          for (const e of engine.enemies || []) {
            if (e.hp > 0 && dist(ord.x, ord.y, e.x, e.y) <= (e.radius || 16) + 22) {
              directHit = true;
              break;
            }
          }
          if (directHit) {
            triggerPixelExplosion(engine, {
              x: ord.x,
              y: ord.y,
              zPx: ord.endZ,
              radius: ord.blastRadius,
              damage: ord.damage,
              fromPlayer: true,
              fromEnemy: false,
              coreColor: ord.spec.coreColor,
              fireColor: ord.spec.fireColor,
              smokeColor: ord.spec.smokeColor,
              label: ord.deflected ? '弹反核爆!!' : '直击轰炸!!',
            });
            engine.ordnances.splice(i, 1);
            continue;
          }
        }

        if (u >= 1) {
          if (!ord.fromPlayer && ord.spec.bounces > 0) {
            ord.bounced = true;
            ord.fuseTimer = ord.spec.fuseAfterBounce || 0.32;
            ord.z = ord.endZ + 6;
            // Small bounce hop ripple if landing on water!
            engine.hd2d?.waterRaytracer?.triggerRipple?.(ord.x, ord.y, 0.7, { spawnSplash: true, dropletCount: 4 });
          } else {
            triggerPixelExplosion(engine, {
              x: ord.x,
              y: ord.y,
              zPx: ord.endZ,
              radius: ord.blastRadius,
              damage: ord.damage,
              fromPlayer: ord.fromPlayer,
              fromEnemy: !ord.fromPlayer,
              coreColor: ord.spec.coreColor,
              fireColor: ord.spec.fireColor,
              smokeColor: ord.spec.smokeColor,
              label: ord.fromPlayer ? '榴弹轰炸!!' : '轰隆!!',
            });
            engine.ordnances.splice(i, 1);
          }
        }
      } else {
        // Post-bounce short fuse hopped state (gives player a dramatic split-second window to dash or bat it back!)
        ord.fuseTimer -= dt;
        const hopFrac = Math.max(0, ord.fuseTimer / Math.max(0.05, ord.spec.fuseAfterBounce || 0.32));
        ord.z = ord.endZ + Math.sin(hopFrac * Math.PI) * 22;
        ord.spin += dt * 14;
        if (ord.fuseTimer <= 0) {
          triggerPixelExplosion(engine, {
            x: ord.x,
            y: ord.y,
            zPx: ord.endZ,
            radius: ord.blastRadius,
            damage: ord.damage,
            fromPlayer: ord.fromPlayer,
            fromEnemy: !ord.fromPlayer,
            coreColor: ord.spec.coreColor,
            fireColor: ord.spec.fireColor,
            smokeColor: ord.spec.smokeColor,
            label: '高爆破片!!',
          });
          engine.ordnances.splice(i, 1);
        }
      }
    }
  }

  // 2. Update 3D Voxel Explosion Clusters & Physics Shrapnel
  if (engine.explosions3D?.length) {
    for (let i = engine.explosions3D.length - 1; i >= 0; i--) {
      const ex = engine.explosions3D[i];
      ex.age += dt;
      if (ex.age >= ex.maxAge) {
        engine.explosions3D.splice(i, 1);
        continue;
      }
      for (const sh of ex.shrapnel) {
        sh.vz -= 520 * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.z += sh.vz * dt;
        if (sh.z <= sh.floorZ + 2) {
          sh.z = sh.floorZ + 2;
          sh.vz = Math.abs(sh.vz) * 0.42;
          sh.vx *= 0.68;
          sh.vy *= 0.68;
        }
      }
    }
  }
}

/**
 * Enemy AI helper for ranged explosive specialist archetypes & Boss Phase 2/3 mortar barrages!
 */
export function isExplosiveRangedEnemy(type) {
  return type === 'grenade_merc' || type === 'mortar_alchemist' || type === 'cursed_bomber';
}

export function getEnemyOrdnanceKind(type, sceneId = '') {
  if (type === 'mortar_alchemist' || sceneId === 'ep02_cultivation_sys') return 'alchemy_pill_bomb';
  if (type === 'cursed_bomber' || sceneId === 'ep03_rule_horror') return 'cursed_crt_bomb';
  return 'grenade_40mm';
}
