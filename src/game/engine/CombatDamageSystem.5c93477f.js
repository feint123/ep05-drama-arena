/**
 * CombatDamageSystem — 波次/Boss 生成、受击伤害/韧性破防结算、规则惩罚、爆衣碎片与对白气泡系统
 */
import {
  PixelModularPoseRig,
  buildModularEnemyWardrobe,
} from '../../../engine/index.bac09bba.js';
import { clamp, ARENA_W, ARENA_H } from '../PhysicsCollision.15d82c79.js';
import { spawnWeaponDrop } from '../WeaponsLootAndEvents.1eb665ac.js';
import { isExplosiveRangedEnemy } from '../ExplosionAndRangedSystem.c002c2b1.js';

export function spawnGarmentDebris(x, y, items, fromDir = 1) {
  for (const item of items) {
    this.garmentDebris.push({
      kind: item.kind,
      color: item.color || '#FACC15',
      trim: item.trim || '#FFFFFF',
      x,
      y: y - 22,
      z: 18 + Math.random() * 12,
      vx: fromDir * (95 + Math.random() * 145) + (Math.random() - 0.5) * 70,
      vy: (Math.random() - 0.5) * 95,
      vz: 135 + Math.random() * 85,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 18,
      bounces: 0,
      life: 1.8,
    });
  }
}

export function spawnActWave(actIdx, waveIdx) {
  if (this.freeRoamMode) return;
  const act = this.episode.acts[actIdx];
  if (!act) return;
  if (waveIdx === 0) {
    this.enemies = [];
    this.enemyProjectiles = [];
    this.bossHazards = [];
  }

  const zone = this.zones[Math.min(actIdx, Math.max(0, this.zones.length - 1))] || { x: this.player.x + 260, y: this.player.y };

  if (act.waveStages && act.waveStages[waveIdx]) {
    const stage = act.waveStages[waveIdx];
    if (waveIdx > 0 && stage.banner) {
      this.callbacks.onActBanner?.(stage.label, stage.banner);
      this.callbacks.onSubtitle?.(act.name, stage.banner, this.episode.accentColor, 2800);
      this.audio?.playChoiceConfirm();
    }
    let idx = 0;
    const total = stage.spawns.reduce((s, w) => s + w.count, 0);
    this.waveTotalEnemies = Math.max(1, total);
    for (const sp of stage.spawns) {
      for (let i = 0; i < sp.count; i++) {
        const angle = (idx / Math.max(1, total)) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const radX = 160 + (idx % 3) * 58 + Math.random() * 42;
        const radY = 125 + (idx % 2) * 55 + Math.random() * 40;
        const anchorX = actIdx === 0 && waveIdx === 0 ? Math.max(zone.x + 110, this.player.x + 220) : zone.x;
        const anchorY = zone.y;
        const rawRx = clamp(anchorX + Math.cos(angle) * radX, 120, (this.scene?.worldW || ARENA_W) - 120);
        const rawRy = clamp(anchorY + Math.sin(angle) * radY, 180, (this.scene?.worldH || ARENA_H) - 140);
        const clampedPt = this.seriesGameplay?.clampSpawnPointToTopology?.(rawRx, rawRy, anchorX, anchorY) || { x: rawRx, y: rawRy };
        const enemy = this._makeEnemy(sp.type, clampedPt.x, clampedPt.y, actIdx, { elite: sp.elite, eliteName: sp.eliteName });
        this._resolveObstacleCollisions(enemy);
        this.enemies.push(enemy);
        if (sp.elite) {
          this.addBubble(enemy, `${sp.eliteName}：休想过我这关！`, 3.4, this.episode.themeColor);
          this.effects.push({ kind: 'shockwave', x: enemy.x, y: enemy.y, radius: 130, color: this.episode.themeColor, life: 0.45, maxLife: 0.45 });
        }
        idx += 1;
      }
    }
  }

  if (act.boss && waveIdx === 0) {
    const b = act.boss;
    const rawBx = clamp(zone.x + 60, 220, (this.scene?.worldW || ARENA_W) - 220);
    const rawBy = clamp(zone.y, 200, (this.scene?.worldH || ARENA_H) - 220);
    const bossPt = this.seriesGameplay?.clampSpawnPointToTopology?.(rawBx, rawBy, zone.x, zone.y) || { x: rawBx, y: rawBy };
    const bx = bossPt.x;
    const by = bossPt.y;
    const boss = {
      id: `boss_${actIdx}`,
      type: b.type,
      name: b.name,
      isBoss: true,
      isElite: false,
      x: bx,
      y: by,
      vx: 0,
      vy: 0,
      facing: -1,
      hp: Math.round(b.hp * 2.45),
      maxHp: Math.round(b.hp * 2.45),
      speed: b.speed,
      radius: Math.round((b.radius || 32) * 0.78),
      color: b.color,
      bossPhase: 1,
      maxPhases: b.maxPhases || 3,
      poise: 240,
      maxPoise: 240,
      staggerTimer: 0,
      summonType: b.summonType || 'security_guard',
      phase2Quote: b.phase2Quote,
      phase3Quote: b.phase3Quote,
      windup: 0,
      attackCd: 1.35,
      hitFlash: 0,
      knockX: 0,
      knockY: 0,
      slowTimer: 0,
      spec: { isBoss: true },
      rig: (() => {
        const spec = buildModularEnemyWardrobe(b.type, { isBoss: true });
        return new PixelModularPoseRig({ wardrobe: spec.wardrobe, ribbons: spec.ribbons, pixelScale: 2, scaleMult: 0.88 });
      })(),
    };
    this._resolveObstacleCollisions(boss);
    this.enemies.push(boss);
    this.addBubble(boss, b.quote, 3.8, b.color);
    this.callbacks.onCutin?.({
      kicker: `FINAL ACT // ${boss.maxPhases}阶段反派 BOSS 登场`,
      title: b.name,
      quote: b.quote,
      color: b.color,
      iconUrl: this.getSpriteUrl(b.type),
    });
  }
}

export function makeEnemy(type, x, y, actIdx, opts = {}) {
  const isExplosive = isExplosiveRangedEnemy(type);
  const isRanged = isExplosive || type === 'taser_merc' || type === 'sword_elder' || type === 'red_shadow';
  const isElite = Boolean(opts.elite);
  const baseHp = isRanged ? 340 : 420;
  const hp = Math.round(baseHp * (1 + actIdx * 0.45) * (isElite ? 3.2 : 1.0));
  return {
    id: `${type}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    isBoss: false,
    isElite,
    eliteName: opts.eliteName || '',
    isRanged,
    isExplosive,
    elevationPx: 0,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: -1,
    hp,
    maxHp: hp,
    speed: (isRanged ? 80 : 106) * (isElite ? 1.10 : 1.0),
    radius: isElite ? 17 : 13,
    windup: 0,
    attackCd: 0.9 + Math.random() * 1.1,
    hitFlash: 0,
    knockX: 0,
    knockY: 0,
    slowTimer: 0,
    spec: { isBoss: isElite },
    rig: (() => {
      const spec = buildModularEnemyWardrobe(type, { isBoss: false, isElite });
      return new PixelModularPoseRig({ wardrobe: spec.wardrobe, ribbons: spec.ribbons, pixelScale: 2, scaleMult: isElite ? 0.72 : 0.62 });
    })(),
  };
}

export function spawnBurstParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 85 + Math.random() * 220;
    this.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: 3 + Math.floor(Math.random() * 4),
      color,
      life: 0.25 + Math.random() * 0.28,
      maxLife: 0.53,
    });
  }
}

export function damageEnemy(e, rawDmg, { isCrit = false, knockForce = 120, fromX = 0, fromY = 0, word = null, poiseDmg = 18 } = {}) {
  const isBrokenBoss = Boolean(e.isBoss && (e.staggerTimer || 0) > 0);
  const dmg = isBrokenBoss ? Math.round(rawDmg * 1.65) : rawDmg;
  if (isBrokenBoss) isCrit = true;

  e.hp -= dmg;
  e.hitFlash = 0.14;
  const dx = e.x - fromX;
  const dy = e.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  const fromDir = dx >= 0 ? 1 : -1;
  const kbResist = e.isBoss ? (isBrokenBoss ? 0.42 : 0.16) : e.isElite ? 0.45 : 1.0;
  e.knockX += (dx / d) * knockForce * kbResist;
  e.knockY += (dy / d) * knockForce * kbResist;

  if (e.isBoss && e.hp > 0 && (e.staggerTimer || 0) <= 0) {
    e.poise = Math.max(0, (e.poise ?? 240) - poiseDmg);
    if (e.poise <= 0) {
      e.staggerTimer = 3.2;
      e.windup = 0;
      e.rig?.triggerAction('stagger_break', 3.2);
      this.hitStop.trigger(0.18, 0.06);
      this.shake.add(0.9);
      this.screenFx.trigger('crit');
      this.audio?.playBossBreak ? this.audio.playBossBreak() : this.audio?.playPerfectParry?.();
      this.effects.push({ kind: 'gold_boom', x: e.x, y: e.y, zPx: e.elevationPx || 0, radius: 165, color: '#FACC15', life: 0.45, maxLife: 0.45 });
      this.floatTexts.push({ x: e.x, y: e.y - 62, text: 'BOSS 破防硬直!! (1.65x暴击)', color: '#FACC15', scale: 1.5, life: 1.3, maxLife: 1.3 });
      this.callbacks.onActBanner?.('BOSS 韧性击破 · BREAK!!', '3.2秒内全招式必定 1.65 倍暴击倾泻火力！');
    }
  }
  this._spawnBurstParticles(e.x, e.y - 18, isCrit ? this.episode.themeColor : '#F8FAFC', isCrit ? 12 : 6);
  this.effects.push({
    kind: 'hit_spark',
    x: e.x + (Math.random() - 0.5) * 12,
    y: e.y - 22 + (Math.random() - 0.5) * 10,
    size: isCrit ? 44 : 26,
    color: isCrit ? '#FACC15' : this.episode.themeColor,
    life: isCrit ? 0.22 : 0.16,
    maxLife: isCrit ? 0.22 : 0.16,
  });

  if (!(e.isBoss && (e.staggerTimer || 0) > 0)) e.rig?.triggerAction('hurt', 0.22);
  if (e.rig) {
    const debris = e.rig.applyBattleDamage(Math.max(0, e.hp) / Math.max(1, e.maxHp), { isCrit, fromDir });
    if (debris.length) this._spawnGarmentDebris(e.x, e.y, debris, fromDir);
  }

  this.combo += 1;
  this.comboTimer = 3.6;
  if (this.combo > this.stats.maxCombo) this.stats.maxCombo = this.combo;
  this.player.rage = Math.min(100, this.player.rage + (isCrit ? 1.8 : 1.1) * this.player.rageGainMult);
  this.player.hype += Math.round((isCrit ? 36 : 18) * this.player.hypeMult * (1 + Math.min(1.8, this.combo * 0.045)));

  this.floatTexts.push({
    x: e.x + (Math.random() - 0.5) * 18,
    y: e.y - e.radius - 14,
    text: word ? `${word} ${dmg}` : String(dmg),
    color: isCrit ? '#FACC15' : '#F8FAFC',
    scale: isCrit ? 1.32 : 0.98,
    life: 0.72,
    maxLife: 0.72,
  });

  if (e.isBoss && e.hp > 0) {
    const p2Thresh = e.maxPhases >= 3 ? 0.66 : 0.5;
    if (e.bossPhase === 1 && e.hp <= e.maxHp * p2Thresh) {
      e.bossPhase = 2;
      e.speed *= 1.15;
      e.attackCd = 0.8;
      this.shake.add(0.85);
      this.screenFx.trigger('damage');
      this.addBubble(e, e.phase2Quote || '二阶段！全员给我上！', 3.6, '#F43F5E');
      this.callbacks.onSubtitle?.(e.name, e.phase2Quote || '二阶段破防摇人！', '#F43F5E', 3400);
      this.callbacks.onActBanner?.('BOSS 二阶段 · 破防摇人！', e.phase2Quote || '清理增援小弟，抓红光反杀！');
      for (let s = 0; s < 3; s++) {
        const a = (s / 3) * Math.PI * 2 + 0.4;
        const sx = clamp(e.x + Math.cos(a) * 145, 90, (this.scene?.worldW || ARENA_W) - 90);
        const sy = clamp(e.y + Math.sin(a) * 120, 180, (this.scene?.worldH || ARENA_H) - 90);
        const add = this._makeEnemy(e.summonType || 'security_guard', sx, sy, 2);
        this._resolveObstacleCollisions(add);
        this.enemies.push(add);
        this.effects.push({ kind: 'shockwave', x: add.x, y: add.y, radius: 75, color: e.color, life: 0.35, maxLife: 0.35 });
      }
    } else if (e.maxPhases >= 3 && e.bossPhase === 2 && e.hp <= e.maxHp * 0.33) {
      e.bossPhase = 3;
      e.speed *= 1.18;
      e.attackCd = 0.65;
      this.shake.add(1.0);
      this.screenFx.trigger('fever');
      this.addBubble(e, e.phase3Quote || '终极形态！绝不认输！！', 3.8, '#FACC15');
      this.callbacks.onSubtitle?.(e.name, e.phase3Quote || '三阶段终极狂暴！', '#FACC15', 3600);
      this.callbacks.onActBanner?.('BOSS 三阶段 · 终极红温狂暴！', '全屏弹幕与红圈风暴来袭！');
    }
  }

  if (e.hp <= 0) {
    this.stats.kills += 1;
    this.seriesGameplay?.onEnemyDefeated?.(e);
    this.audio?.playKill(this.combo);
    this._spawnBurstParticles(e.x, e.y, e.isBoss ? '#FACC15' : e.isElite ? '#38BDF8' : '#FB7299', e.isBoss ? 42 : e.isElite ? 22 : 14);
    this.effects.push({
      kind: 'shockwave',
      x: e.x,
      y: e.y,
      radius: e.isBoss ? 250 : e.isElite ? 115 : 54,
      color: e.isBoss ? this.episode.themeColor : e.isElite ? '#38BDF8' : '#FB7299',
      life: e.isBoss ? 0.65 : 0.28,
      maxLife: e.isBoss ? 0.65 : 0.28,
    });
    if (this.buildingDestruction) {
      const valMult = this.buildingDestruction.goldValueMult || 1;
      const baseDrop = e.isBoss ? 55 : e.isElite ? 16 : 4;
      const vfx = this.buildingDestruction._ensureVfx3D?.();
      if (vfx) {
        vfx.spawnGoldFountain({
          x: e.x,
          y: e.y,
          zM: 0.95,
          barCount: e.isBoss ? 18 : e.isElite ? 6 : 2,
          totalValue: Math.max(2, Math.round(baseDrop * valMult)),
          fountainBoost: e.isBoss ? 1.35 : 0.9,
        });
      } else {
        this.buildingDestruction.addGoldBullion(Math.max(2, Math.round(baseDrop * valMult)), e.x, e.y, { silent: true });
      }
    }
    if (e.isElite) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 22);
      this.player.hype += Math.round(220 * this.player.hypeMult);
      this.floatTexts.push({ x: e.x, y: e.y - 32, text: '击溃精英! +22HP', color: '#34D399', scale: 1.35, life: 1.1, maxLife: 1.1 });
      if (!e.isEventGuard && Math.random() < 0.78) {
        spawnWeaponDrop(this, e.x, e.y, null, { popHop: true });
      }
    }
    if (e.isBoss) {
      this.bossDefeated = true;
      this.player.hype += Math.round(680 * this.player.hypeMult);
      this._beginFinale(true, { boss: e });
    }
  }
}

export function damagePlayer(dmg, sourceEnemy = null) {
  if (this.freeRoamMode || this.choiceDirector?.isActive?.() || this.finaleDirector?.isActive?.()) return;
  const p = this.player;
  if (p.invuln > 0 || this.finaleTimer > 0 || this.cutscene) return;

  if (sourceEnemy?.name || sourceEnemy?.eliteName) {
    this._lastKillerName = sourceEnemy.name || sourceEnemy.eliteName;
  }

  if (p.tenfoldThorns && sourceEnemy && sourceEnemy.hp > 0) {
    this.effects.push({ kind: 'lightning', x: sourceEnemy.x, y: sourceEnemy.y, radius: 95, color: '#38BDF8', life: 0.4, maxLife: 0.4 });
    this.callbacks.onSubtitle?.('十倍返还系统', '【叮！宿主受击，紫金天雷十倍反劈！】', '#38BDF8', 1800);
    this._damageEnemy(sourceEnemy, Math.round(98 * p.atkMult), { isCrit: true, knockForce: 310, fromX: p.x, fromY: p.y, word: '十倍返还!' });
  }

  p.hp = Math.max(0, p.hp - dmg);
  this.seriesGameplay?.onPlayerDamaged?.();
  p.invuln = 0.72;
  p.hurtTimer = 0.35;
  p.hitFlash = 0.14;
  p.rage = Math.min(100, p.rage + 13 * p.rageGainMult);
  this.combo = 0;
  this.shake.add(0.5);
  this.screenFx.trigger('damage');
  this.audio?.playHurt();

  p.rig?.triggerAction('hurt', 0.3);
  this.floatTexts.push({ x: p.x, y: p.y - 28, text: `-${dmg}`, color: '#F43F5E', scale: 1.15, life: 0.75, maxLife: 0.75 });
  if (p.hp <= 0) this._beginFinale(false, { killerName: this._lastKillerName });
}

export function triggerRuleViolation(msg) {
  if (this.freeRoamMode || this.ruleViolationCd > 0 || this.choiceDirector?.isActive?.() || this.finaleDirector?.isActive?.()) return;
  this.ruleViolationCd = 1.4;
  const dmg = this.player.ruleMaster ? 6 : 12;
  this.audio?.playRuleViolation();
  this.screenFx.trigger('damage');
  this.shake.add(0.45);
  this.player.hp = Math.max(1, this.player.hp - dmg);
  this.seriesGameplay?.onPlayerDamaged?.();
  this.addBubble(this.player, msg, 2.2, '#F43F5E');
  this.floatTexts.push({ x: this.player.x, y: this.player.y - 38, text: `违规 -${dmg}`, color: '#F43F5E', scale: 1.25, life: 0.9, maxLife: 0.9 });
}

export function addBubble(target, text, duration = 2.6, color = '#FACC15') {
  this.bubbles = this.bubbles.filter((b) => b.target !== target);
  this.bubbles.push({ target, text, life: duration, maxLife: duration, color });
}
