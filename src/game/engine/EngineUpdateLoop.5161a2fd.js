/**
 * EngineUpdateLoop — 主循环每帧更新（主角移动/室内外切换/AI/弹幕/物理）、环境计时器与 HUD 状态同步
 */
import {
  clamp,
  dist,
  ARENA_W,
  ARENA_H,
  computeEnemySeparation,
} from '../PhysicsCollision.15d82c79.js';
import {
  WEAPON_CATALOG,
  updateWeaponDropsAndRandomEvents,
} from '../WeaponsLootAndEvents.1eb665ac.js';
import {
  togglePlayerMount,
  updateMountSystem,
} from '../MountSystem.7391f72e.js';
import {
  launchParabolicOrdnance,
  updateOrdnancesAndExplosions,
  getEnemyOrdnanceKind,
} from '../ExplosionAndRangedSystem.c002c2b1.js';
import { getElevationPxAt } from '../../render3d/MountainPeaks3D.3b4d48d1.js';
import { updateEntityWaterInteraction } from '../WaterAndBorderSystem.a7e4495b.js';
import { sampleShanghaiRiverAt, isPointOnShanghaiCarRoad } from '../../data/shanghaiGeography.e518aa23.js';

export function stepEngineUpdate(dt, rawDt) {
  this.elapsed += dt;
  const p = this.player;
  const wind = this._getWeatherWind();

  for (let i = this.skitPapers.length - 1; i >= 0; i--) {
    const sp = this.skitPapers[i];
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vx *= Math.exp(-dt * 2.2);
    sp.vy *= Math.exp(-dt * 2.2);
    sp.rot += sp.vrot * dt;
    sp.life -= dt;
    if (sp.life <= 0) this.skitPapers.splice(i, 1);
  }
  for (let i = this.helicopters.length - 1; i >= 0; i--) {
    const hc = this.helicopters[i];
    hc.x += hc.vx * dt;
    hc.life -= dt;
    if (hc.life <= 0) this.helicopters.splice(i, 1);
  }

  if (this.finaleDirector?.isActive?.()) {
    this.finaleDirector.update(rawDt);
    updateOrdnancesAndExplosions(this, dt);
    this._updateAmbientTimers(dt);
    return;
  }

  if (this.director?.isActive?.()) {
    this.director.update(rawDt);
    updateOrdnancesAndExplosions(this, dt);
    this._updateAmbientTimers(dt);
    return;
  }

  if (this.choiceDirector?.isActive?.()) {
    this.choiceDirector.update(rawDt);
    updateOrdnancesAndExplosions(this, dt);
    this._updateAmbientTimers(dt);
    return;
  }

  if (this.cutscene) {
    this._stepKineticCutscene(dt, rawDt, wind);
    return;
  }

  if (this.skitTimer > 0) {
    p.rig?.update(dt, { vx: 0, vy: 0, aimAngle: p.aimAngle, facing: p.facing, windX: wind.x, windY: wind.y });
    this.skitTimer -= rawDt;
    if (this.skitTimer <= 0) this._openFirstChoice();
    this._updateAmbientTimers(dt);
    return;
  }

  if (this.finaleTimer > 0) {
    return;
  }

  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
  if (p.attackCd > 0) p.attackCd = Math.max(0, p.attackCd - dt);
  if (p.attackRecoil > 0) p.attackRecoil = Math.max(0, p.attackRecoil - dt);
  if (p.attackLockTimer > 0) p.attackLockTimer = Math.max(0, p.attackLockTimer - dt);
  if (p.lockedTarget && (p.lockedTarget.hp <= 0 || dist(p.x, p.y, p.lockedTarget.x, p.lockedTarget.y) > 490)) {
    p.lockedTarget = null;
    p.attackLockTimer = 0;
  }
  if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
  if (p.ultActiveTimer > 0) p.ultActiveTimer = Math.max(0, p.ultActiveTimer - dt);
  if (p.comboResetTimer > 0) {
    p.comboResetTimer -= dt;
    if (p.comboResetTimer <= 0) p.comboStep = 0;
  }
  if (this.comboTimer > 0) {
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;
  }
  if (this.ruleViolationCd > 0) this.ruleViolationCd = Math.max(0, this.ruleViolationCd - dt);

  if (this.freeRoamMode && p.rage < 100) {
    p.rage = Math.min(100, p.rage + dt * 16);
  }

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.vx = p.dashDirX * 525;
    p.vy = p.dashDirY * 525;
  } else {
    let mx = 0;
    let my = 0;
    const drag = this.dragCtrl.getVector();
    if (drag.active) {
      mx = drag.x;
      my = drag.y;
    } else if (this.joyVec.active) {
      mx = this.joyVec.x;
      my = this.joyVec.y;
    } else {
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    }
    if (p.turnSquashTimer > 0) p.turnSquashTimer = Math.max(0, p.turnSquashTimer - dt);
    const len = Math.hypot(mx, my);
    p._moveInputX = len > 0.22 ? mx / len : 0;
    p._moveInputY = len > 0.22 ? my / len : 0;
    const petBoost = 1 + Math.min(2, p.companionCount || 0) * 0.03;
    const shiftSprint = Boolean((this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !p.activeMount && !p.isSwimming);
    const mountBase = p.activeMount
      ? (p.mountSprinting ? (p.activeMount.sprintSpeed || p.activeMount.speed * 1.24) : p.activeMount.speed)
      : (p.speed * (shiftSprint ? 1.26 : 1.0));
    const indoorMult = (this.insideBuilding || this.hd2d?.builder?.multiFloorInterior?.isActive?.()) ? 0.80 : 1.0;
    const waterMult = p.waterSpeedMult || 1.0;
    const sandMult = p.sandSpeedMult || 1.0;
    const seriesMult = this.seriesGameplay?.getMoveSpeedMultiplier?.() || 1.0;
    const nitroMult = this.buildingDestruction?.getMoveSpeedMultiplier?.() || 1.0;
    const moveSpd = mountBase * petBoost * indoorMult * waterMult * sandMult * seriesMult * nitroMult;
    if (len > 0.05) {
      const dirX = mx / len;
      const dirY = my / len;
      const targetVx = dirX * moveSpd;
      const targetVy = dirY * moveSpd;
      const curSpd = Math.hypot(p.vx || 0, p.vy || 0);
      const reversing = curSpd > 115 && ((p.vx * dirX + p.vy * dirY) / curSpd) < -0.35;
      if (reversing && (p.turnSquashTimer || 0) <= 0.02 && !p.inWater) {
        p.turnSquashTimer = 0.14;
        for (let k = 0; k < 3; k++) {
          this.particles.push({
            x: p.x + (Math.random() - 0.5) * 10,
            y: p.y + 4 + (Math.random() - 0.5) * 6,
            vx: -dirX * (45 + Math.random() * 45) + (Math.random() - 0.5) * 24,
            vy: -12 - Math.random() * 18,
            size: 3,
            color: '#E2E8F0',
            life: 0.22,
            maxLife: 0.22,
          });
        }
      }
      const accelRate = (p.onBeachSand && !p.onWetSand) ? (reversing ? 22 : 16) : (reversing ? 42 : 26);
      const alpha = 1 - Math.exp(-dt * accelRate);
      p.vx += (targetVx - p.vx) * alpha;
      p.vy += (targetVy - p.vy) * alpha;
      if ((p.attackLockTimer || 0) > 0 && p.lockedTarget && p.lockedTarget.hp > 0) {
        p.aimAngle = Math.atan2(p.lockedTarget.y - p.y, p.lockedTarget.x - p.x);
        p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
        if (p.activeMount) p.mountFacingYaw = p.aimAngle;
      } else {
        p.aimAngle = Math.atan2(dirY, dirX);
        if (Math.abs(targetVx) > 10) p.facing = targetVx > 0 ? 1 : -1;
      }
      p.animTime += dt * 1.32;
      if (!p.activeMount && !this.insideBuilding) {
        p.stepDustTimer = (p.stepDustTimer || 0) - dt;
        if (p.stepDustTimer <= 0 && curSpd > 140) {
          p.stepDustTimer = 0.20;
          this.particles.push({
            x: p.x - dirX * 8 + (Math.random() - 0.5) * 6,
            y: p.y + 5,
            vx: -dirX * 26,
            vy: -8 - Math.random() * 10,
            size: 2.5,
            color: '#CBD5E1',
            life: 0.18,
            maxLife: 0.18,
          });
        }
      }
    } else {
      const damp = Math.exp(-dt * 22);
      p.vx *= damp;
      p.vy *= damp;
      if (Math.hypot(p.vx, p.vy) < 8) {
        p.vx = 0;
        p.vy = 0;
      }
    }
  }

  // Discrete 16-Bit Pixel Afterimage Ghost Emitter (Dash, Fast Sprint & High-Speed Mount Riding)
  const liveSpeed = Math.hypot(p.vx || 0, p.vy || 0);
  p._afterimageCd = (p._afterimageCd || 0) - dt;
  const highSpeedActive = (p.dashTimer > 0) || Boolean(p.mountSprinting) || Boolean(p.isCloudSurfing && liveSpeed >= 185) || (liveSpeed >= 265 && !p.isSwimming);
  if (highSpeedActive && p._afterimageCd <= 0) {
    p._afterimageCd = p.dashTimer > 0 ? 0.038 : 0.052;
    p._ghostPaletteIdx = ((p._ghostPaletteIdx || 0) + 1) % 2;
    const ghostColor = p.activeMount
      ? (p._ghostPaletteIdx === 0 ? p.activeMount.color : (p.activeMount.accent || '#38BDF8'))
      : (p._ghostPaletteIdx === 0 ? '#38BDF8' : (this.episode?.themeColor || '#A855F7'));
    if (this.afterimages.length >= 8) this.afterimages.shift();
    this.afterimages.push({
      x: p.x,
      y: p.y,
      elevationPx: p.elevationPx || 0,
      zLiftPx: p.zLiftPx || 0,
      facing: p.facing,
      viewDir: p.rig?.viewDir || 'down_side',
      pose: p.rig?.curPose || (p.dashTimer > 0 ? 'dash' : 'run_2'),
      color: ghostColor,
      life: 0.21,
      maxLife: 0.21,
    });
  }

  if (this._doorExitCooldown > 0) this._doorExitCooldown = Math.max(0, this._doorExitCooldown - dt);
  const mfi = this.hd2d?.builder?.multiFloorInterior;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (mfi?.isActive?.()) {
    p.inWater = false;
    p.isSwimming = false;
    p.waterSubmergeRatio = 0;
    p.waterSpeedMult = 1.0;
    const exitRes = mfi.updatePlayerInInterior(this, dt);
    if (exitRes?.exited) {
      p.x = exitRes.x;
      p.y = exitRes.y;
      p.elevationPx = getElevationPxAt(this.scene?.activeBlueprint, p.x, p.y);
      this._doorExitCooldown = 0.55;
      this.sceneTransition.play('iris', {
        duration: 0.24,
        color: '#090D16',
        accent: this.episode?.themeColor || '#FACC15',
        accent2: '#38BDF8',
      });
      this.onEnterOrExitBuilding(null);
    }
  } else {
    this._resolveObstacleCollisions(p);
    updateMountSystem(this, dt);
    updateEntityWaterInteraction(p, dt, {
      blueprint: this.scene?.activeBlueprint,
      sceneId: this._sceneBaseId(),
      engine: this,
      isPlayer: true,
    });
    updateWeaponDropsAndRandomEvents(this, dt);
    updateOrdnancesAndExplosions(this, dt);
    this.seriesGameplay?.update?.(dt);
    this.buildingDestruction?.update?.(dt);
    this.currentDistrictName = this.scene.getDistrictNameAt(p.x, p.y);

    // Animal-Crossing doorway threshold entry into Multi-Floor Interior (Xianxia / Horror only — Mini Shanghai uses SEAMLESS walk-in!)
    if (this._sceneBaseId() !== 'ep01_dragon_king' && (this._doorExitCooldown || 0) <= 0 && mfi && this.hd2d?.builder?.buildingManager) {
      const hitDoor = this.hd2d.builder.buildingManager.checkDoorEntry(p.x, p.y, p.vy);
      if (hitDoor) {
        if (p.activeMount) togglePlayerMount(this);
        const { spawnX, spawnY } = mfi.enterBuilding(hitDoor.spec, this._sceneBaseId(), hitDoor.returnX, hitDoor.returnY);
        p.x = spawnX;
        p.y = spawnY;
        p.elevationPx = 0;
        this.sceneTransition.play('iris', {
          duration: 0.26,
          color: '#090D16',
          accent: '#34D399',
          accent2: this.episode?.themeColor || '#FACC15',
        });
        this.onEnterOrExitBuilding(hitDoor.spec);
      }
    }
  }

  this._checkWorldProximityLore(dt);

  if (this.autoAttack && p.attackCd <= 0 && p.dashTimer <= 0 && this.activeRule?.checkKind !== 'forbid_attack') {
    let triggered = false;
    if (!this.freeRoamMode) {
      const kit = this.episode?.weaponKit || 'dragon_slap';
      const engageRange = kit === 'cultivation_sword' ? 320 : kit === 'horror_exorcist' ? 255 : 178;
      for (const e of this.enemies) {
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= engageRange + e.radius) {
          this.triggerAttack({ isAuto: true });
          triggered = true;
          break;
        }
      }
    }
    // Pushing/dragging directly into any building facade or mega-landmark triggers rhythmic auto-demolition!
    if (!triggered && (Math.abs(p._moveInputX || 0) > 0.1 || Math.abs(p._moveInputY || 0) > 0.1)) {
      const pushBldg = this.buildingDestruction?.findNearestBuildingForAttack(
        p.x, p.y, p.aimAngle, 52, true, p._moveInputX, p._moveInputY
      );
      if (pushBldg) {
        this.triggerAttack({ isAuto: true });
      }
    }
  }

  p.rig?.update(dt, {
    vx: p.vx,
    vy: p.vy,
    aimAngle: p.aimAngle,
    facing: p.facing,
    windX: wind.x,
    windY: wind.y,
    hurt: p.hurtTimer > 0,
    dashing: p.dashTimer > 0,
    ult: p.ultActiveTimer > 0.5,
    mountedMode: p.activeMount?.poseMode || null,
    sprinting: Boolean(p.mountSprinting),
    swimming: Boolean(p.isSwimming),
    waterSubmergeRatio: p.waterSubmergeRatio || 0,
    waterFoamColor: p.waterFoamColor || '#E0F2FE',
  });

  if (!this.freeRoamMode && this.episode?.hasLiveRules && this.activeRule) {
    this.ruleTimer -= dt;
    if (this.activeRule.checkKind === 'must_move') {
      if (Math.hypot(p.vx, p.vy) < 25) {
        this.standStillTimer += dt;
        if (this.standStillTimer >= 1.25) {
          this.standStillTimer = 0.2;
          this._triggerRuleViolation('违背规则：走廊禁止原地站立！');
        }
      } else {
        this.standStillTimer = 0;
        this.ruleRewardAccum += dt;
        if (this.ruleRewardAccum >= 2.0) {
          this.ruleRewardAccum = 0;
          p.hype += Math.round((p.ruleMaster ? 75 : 45) * p.hypeMult);
          p.rage = Math.min(100, p.rage + (p.ruleMaster ? 10 : 6));
        }
      }
    }
    if (this.ruleTimer <= 0) this._advanceLiveRule();
  }

  // Player Projectiles
  for (let i = this.projectiles.length - 1; i >= 0; i--) {
    const pr = this.projectiles[i];
    if (pr.homing) {
      let best = null;
      let bestD = 320;
      for (const e of this.enemies) {
        if (e.hp > 0 && !pr.hitIds?.has(e.id)) {
          const d = dist(pr.x, pr.y, e.x, e.y);
          if (d < bestD) { bestD = d; best = e; }
        }
      }
      if (best) {
        const sp = Math.hypot(pr.vx, pr.vy) || 480;
        const desired = Math.atan2(best.y - pr.y, best.x - pr.x);
        const cur = Math.atan2(pr.vy, pr.vx);
        let diff = desired - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const nextA = cur + clamp(diff, -dt * 5.8, dt * 5.8);
        pr.vx = Math.cos(nextA) * sp;
        pr.vy = Math.sin(nextA) * sp;
        pr.angle = nextA;
      }
    }
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;

    const hitBldgObs = this._pointHitsObstacle(pr.x, pr.y, Math.max(4, (pr.radius || 10) * 0.45));
    if (hitBldgObs && (hitBldgObs.buildingId || hitBldgObs.landmarkId)) {
      const bKey = hitBldgObs.landmarkId || hitBldgObs.buildingId;
      if (!pr.hitIds?.has(bKey)) {
        pr.hitIds?.add(bKey);
        this.buildingDestruction?.applyObstacleHitDemolition?.(hitBldgObs, pr.dmg, pr.x, pr.y);
        pr.pierce = (pr.pierce || 1) - 1;
        if (pr.pierce <= 0) { this.projectiles.splice(i, 1); continue; }
      }
    }

    if (!this.freeRoamMode) {
      for (const prop of this.props) {
        if (prop.alive && !pr.hitIds?.has(prop.id) && dist(pr.x, pr.y, prop.x, prop.y) <= pr.radius + prop.radius) {
          pr.hitIds?.add(prop.id);
          this._damageProp(prop, pr.dmg, pr.x - pr.vx * 0.05, pr.y - pr.vy * 0.05);
          pr.pierce = (pr.pierce || 1) - 1;
          if (pr.pierce <= 0) { pr.life = 0; break; }
        }
      }
    }
    if (pr.life <= 0) { this.projectiles.splice(i, 1); continue; }
    for (const e of this.enemies) {
      if (e.hp > 0 && !pr.hitIds?.has(e.id) && dist(pr.x, pr.y, e.x, e.y) <= pr.radius + e.radius) {
        pr.hitIds?.add(e.id);
        const isCritHit = pr.kind === 'flying_sword';
        const hitWepId = pr.weaponId || (pr.kind === 'flying_sword' ? 'spirit_sword' : pr.kind === 'talisman' ? 'peach_wood_sword' : this.player.activeWeaponId);
        this.audio?.playWeaponHit?.(hitWepId, { isCrit: isCritHit, isFinisher: false, step: 1, combo: this.combo });
        this._damageEnemy(e, pr.dmg, {
          isCrit: isCritHit,
          knockForce: 135,
          fromX: pr.x - pr.vx * 0.05,
          fromY: pr.y - pr.vy * 0.05,
          word: pr.kind === 'talisman' ? '镇压!' : pr.kind === 'black_card' ? '砸钱!' : null,
        });
        pr.pierce = (pr.pierce || 1) - 1;
        if (pr.pierce <= 0) { pr.life = 0; break; }
      }
    }
    if (pr.life <= 0) this.projectiles.splice(i, 1);
  }

  // Enemies
  for (let ei = 0; ei < this.enemies.length; ei++) {
    const e = this.enemies[ei];
    if (e.hp <= 0) continue;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);

    e.x += e.knockX * dt;
    e.y += e.knockY * dt;
    e.knockX *= Math.exp(-dt * 9.5);
    e.knockY *= Math.exp(-dt * 9.5);

    const { sepX, sepY } = computeEnemySeparation(e, ei, this.enemies);
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.facing = dx >= 0 ? 1 : -1;
    e.vx = 0;
    e.vy = 0;

    if (e.isBoss && (e.staggerTimer || 0) > 0) {
      e.staggerTimer -= dt;
      if (e.staggerTimer <= 0) {
        e.staggerTimer = 0;
        e.poise = e.maxPoise || 240;
        e.attackCd = 0.85;
      }
    } else if (e.windup > 0) {
      e.windup -= dt;
      if (e.windup <= 0) {
        if (e.isBoss) {
          e.bossAtkIdx = (e.bossAtkIdx || 0) + 1;
          e.rig?.triggerBossAttack(e.bossPhase, e.bossAtkIdx, 0.46);
          const shots = e.bossPhase >= 3 ? 12 : e.bossPhase === 2 ? 9 : 6;
          const speed = e.bossPhase >= 3 ? 265 : e.bossPhase === 2 ? 230 : 195;
          const baseA = Math.atan2(dy, dx);
          for (let k = 0; k < shots; k++) {
            const a = baseA + (k / shots) * Math.PI * 2;
            this.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
              radius: 8, dmg: 14, color: e.color, life: 3.4, ownerName: e.name,
            });
          }
          if (e.bossPhase >= 2) {
            const mortarCount = e.bossPhase >= 3 ? 2 : 1;
            for (let m = 0; m < mortarCount; m++) {
              launchParabolicOrdnance(this, {
                kind: 'boss_mortar_shell',
                fromPlayer: false,
                startX: e.x,
                startY: e.y,
                startZPx: 42,
                targetX: p.x + (m === 0 ? 0 : (Math.random() - 0.5) * 160),
                targetY: p.y + (m === 0 ? 0 : (Math.random() - 0.5) * 140),
              });
            }
          } else {
            this.bossHazards.push({
              x: clamp(p.x, 90, this.scene.worldW - 90),
              y: clamp(p.y, 160, this.scene.worldH - 90),
              radius: 76,
              fuse: 0.92,
              maxFuse: 0.92,
              color: '#F43F5E',
              ownerName: e.name,
            });
          }
          e.attackCd = e.bossPhase >= 3 ? 1.45 : e.bossPhase === 2 ? 1.75 : 2.05;
        } else if (e.isExplosive) {
          e.rig?.triggerWeaponCombo(0, 0.42);
          const leadX = p.x + (p.vx || 0) * 0.28 + (Math.random() - 0.5) * 38;
          const leadY = p.y + (p.vy || 0) * 0.28 + (Math.random() - 0.5) * 38;
          launchParabolicOrdnance(this, {
            kind: getEnemyOrdnanceKind(e.type, this._sceneBaseId()),
            fromPlayer: false,
            startX: e.x,
            startY: e.y,
            startZPx: 30,
            targetX: leadX,
            targetY: leadY,
          });
          e.attackCd = e.isElite ? 1.85 : 2.45;
        } else if (e.isElite) {
          e.rig?.triggerWeaponCombo(1, 0.38);
          const baseA = Math.atan2(dy, dx);
          for (const off of [-0.24, 0, 0.24]) {
            const a = baseA + off;
            this.enemyProjectiles.push({ x: e.x, y: e.y, vx: Math.cos(a) * 245, vy: Math.sin(a) * 245, radius: 7, dmg: 13, color: this.episode.themeColor, life: 3.0, ownerName: e.eliteName });
          }
          e.attackCd = 1.65;
        } else if (e.isRanged) {
          e.rig?.triggerWeaponCombo(0, 0.36);
          this.enemyProjectiles.push({ x: e.x, y: e.y, vx: (dx / d) * 250, vy: (dy / d) * 250, radius: 7, dmg: 11, color: '#F43F5E', life: 3.0 });
          e.attackCd = 2.0;
        } else {
          e.rig?.triggerWeaponCombo(0, 0.34);
          e.knockX += (dx / d) * 220;
          e.knockY += (dy / d) * 220;
          if (d <= 68 + e.radius) this._damagePlayer(12, e);
          e.attackCd = 1.45;
        }
      }
    } else {
      e.attackCd -= dt;
      const moveSpeed = e.speed * (e.slowTimer > 0 ? 0.45 : 1.0) * (e.waterSpeedMult || 1.0);
      const desiredDist = e.isExplosive ? 265 : e.isRanged ? 220 : e.isBoss ? 125 : 48;
      if (d > desiredDist) {
        e.vx = (dx / d) * moveSpeed + sepX;
        e.vy = (dy / d) * moveSpeed + sepY;
      } else if (e.isExplosive && d < 135) {
        e.vx = -(dx / d) * (moveSpeed * 0.55) + sepX;
        e.vy = -(dy / d) * (moveSpeed * 0.55) + sepY;
      } else {
        e.vx = sepX;
        e.vy = sepY;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.attackCd <= 0 && d <= (e.isRanged || e.isBoss || e.isElite ? 450 : 94)) {
        e.windup = e.isBoss ? 0.58 : (e.isExplosive ? 0.56 : 0.5);
      }
    }

    this._resolveObstacleCollisions(e);
    updateEntityWaterInteraction(e, dt, {
      blueprint: this.scene?.activeBlueprint,
      sceneId: this._sceneBaseId(),
      engine: this,
      isPlayer: false,
    });
    e.elevationPx = getElevationPxAt(this.scene?.activeBlueprint, e.x, e.y);
    e.rig?.update(dt, {
      vx: e.vx + e.knockX,
      vy: e.vy + e.knockY,
      aimAngle: Math.atan2(dy, dx),
      facing: e.facing,
      windX: wind.x,
      windY: wind.y,
      windup: e.windup,
      hurt: e.hitFlash > 0,
      swimming: Boolean(e.isSwimming),
      waterSubmergeRatio: e.waterSubmergeRatio || 0,
      waterFoamColor: e.waterFoamColor || '#E0F2FE',
    });
  }

  for (let i = this.bossHazards.length - 1; i >= 0; i--) {
    const hz = this.bossHazards[i];
    hz.fuse -= dt;
    if (hz.fuse <= 0) {
      this.effects.push({ kind: 'shockwave', x: hz.x, y: hz.y, radius: hz.radius, color: hz.color, life: 0.3, maxLife: 0.3 });
      if (dist(p.x, p.y, hz.x, hz.y) <= hz.radius) {
        this._damagePlayer(16, hz.ownerName ? { name: hz.ownerName } : null);
      }
      this.bossHazards.splice(i, 1);
    }
  }
  for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
    const b = this.enemyProjectiles[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (this._pointHitsObstacle(b.x, b.y, b.radius * 0.6)) {
      this._spawnBurstParticles(b.x, b.y, b.color, 5);
      this.enemyProjectiles.splice(i, 1);
      continue;
    }
    if (dist(b.x, b.y, p.x, p.y) <= b.radius + p.radius) {
      this._damagePlayer(b.dmg, b.ownerName ? { name: b.ownerName } : null);
      this.enemyProjectiles.splice(i, 1);
      continue;
    }
    if (b.life <= 0 || b.x < 20 || b.x > (this.scene?.worldW || ARENA_W) - 20 || b.y < 20 || b.y > (this.scene?.worldH || ARENA_H) - 20) {
      this.enemyProjectiles.splice(i, 1);
    }
  }

  for (let i = this.garmentDebris.length - 1; i >= 0; i--) {
    const gd = this.garmentDebris[i];
    gd.x += gd.vx * dt;
    gd.y += gd.vy * dt;
    gd.vz -= 460 * dt;
    gd.z += gd.vz * dt;
    if (gd.z <= 0) { gd.z = 0; gd.vz = Math.abs(gd.vz) * 0.42; gd.bounces += 1; }
    gd.life -= dt;
    if (gd.life <= 0 || gd.bounces >= 3) this.garmentDebris.splice(i, 1);
  }

  this._updateAmbientTimers(dt);
  this._checkActProgress();
}

export function updateAmbientTimers(dt) {
  this.scene.updateLivingWorld(dt, this.player, this.elapsed, this.enemies);
  for (const pr of this.props) {
    if (pr.hitFlash > 0) pr.hitFlash = Math.max(0, pr.hitFlash - dt);
    if (pr.hitShake > 0) pr.hitShake = Math.max(0, pr.hitShake - dt);
  }

  const worldW = this.scene.worldW;
  const worldH = this.scene.worldH;

  const px = this.player.x;
  const py = this.player.y;
  for (let i = 0; i < this.pedestrians.length; i++) {
    const ped = this.pedestrians[i];
    const isPanic = ped.panicTimer > 0;
    const spd = isPanic ? 150 : ped.baseSpeed;
    if (isPanic) ped.panicTimer = Math.max(0, ped.panicTimer - dt);

    const prevX = ped.x;
    const prevY = ped.y;

    if (ped.axis === 'social' && !isPanic) {
      ped.socialTimer = (ped.socialTimer || 0) - dt;
      if (ped.socialTimer <= 0) {
        ped.socialMoving = !ped.socialMoving;
        ped.socialTimer = ped.socialMoving ? (0.9 + (i % 4) * 0.35) : (1.8 + (i % 5) * 0.6);
        if (ped.socialMoving) {
          ped.facing = (ped.x > ped.homeX + 26) ? -1 : (ped.x < ped.homeX - 26) ? 1 : -ped.facing;
        }
      }
      ped.vx = ped.socialMoving ? ped.facing * spd : 0;
      ped.vy = 0;
      ped.x += ped.vx * dt;
    } else if (ped.axis === 'v') {
      ped.vx = ped.vx * Math.exp(-dt * 6);
      ped.vy = ped.facing * spd;
      ped.x += ped.vx * dt;
      ped.y += ped.vy * dt;
      if (ped.y < 140) { ped.y = 140; ped.facing = 1; }
      if (ped.y > worldH - 96) { ped.y = worldH - 96; ped.facing = -1; }
    } else {
      ped.vx = ped.facing * spd;
      ped.vy = (ped.vy || 0) * Math.exp(-dt * 6);
      ped.x += ped.vx * dt;
      ped.y += ped.vy * dt;
      if (ped.x < 96) { ped.x = 96; ped.facing = 1; }
      if (ped.x > worldW - 96) { ped.x = worldW - 96; ped.facing = -1; }
    }

    if (this.scene?.sceneId === 'ep01_dragon_king') {
      if (sampleShanghaiRiverAt(ped.x, ped.y, 28).inWater || isPointOnShanghaiCarRoad(ped.x, ped.y, 6)) {
        ped.x = prevX;
        ped.y = prevY;
        ped.facing = -ped.facing;
        ped.avoidDir = -(ped.avoidDir || 1);
      }
    }

    if (isPanic || (Math.abs(ped.x - px) < 1050 && Math.abs(ped.y - py) < 880)) {
      this._resolveObstacleCollisions(ped);
      const moved = Math.hypot(ped.x - prevX, ped.y - prevY);
      const expected = Math.hypot(ped.vx, ped.vy) * dt;
      if (expected > 0.12 && moved < expected * 0.35) {
        ped.stuckTimer = (ped.stuckTimer || 0) + dt;
        if (ped.axis === 'v') ped.vx = (ped.avoidDir || 1) * 64;
        else ped.vy = (ped.avoidDir || 1) * 64;
        if (ped.stuckTimer > 0.28) {
          ped.facing = -ped.facing;
          ped.avoidDir = -(ped.avoidDir || 1);
          ped.stuckTimer = 0;
        }
      } else {
        ped.stuckTimer = 0;
      }
    }
  }

  for (let i = this.propDebris.length - 1; i >= 0; i--) {
    const db = this.propDebris[i];
    db.x += db.vx * dt;
    db.y += db.vy * dt;
    db.vz -= 540 * dt;
    db.z += db.vz * dt;
    if (db.z <= 0) { db.z = 0; db.vz = Math.abs(db.vz) * 0.45; db.bounces += 1; }
    db.life -= dt;
    if (db.life <= 0 || db.bounces >= 3) this.propDebris.splice(i, 1);
  }
  for (let i = this.effects.length - 1; i >= 0; i--) {
    this.effects[i].life -= dt;
    if (this.effects[i].life <= 0) this.effects.splice(i, 1);
  }
  for (let i = this.particles.length - 1; i >= 0; i--) {
    const pt = this.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.exp(-dt * 6);
    pt.vy *= Math.exp(-dt * 6);
    pt.life -= dt;
    if (pt.life <= 0) this.particles.splice(i, 1);
  }
  for (let i = this.afterimages.length - 1; i >= 0; i--) {
    this.afterimages[i].life -= dt;
    if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
  }
  for (let i = this.floatTexts.length - 1; i >= 0; i--) {
    const ft = this.floatTexts[i];
    ft.life -= dt;
    ft.y -= 38 * dt;
    if (ft.life <= 0) this.floatTexts.splice(i, 1);
  }
  for (let i = this.bubbles.length - 1; i >= 0; i--) {
    this.bubbles[i].life -= dt;
    if (this.bubbles[i].life <= 0) this.bubbles.splice(i, 1);
  }
}

export function emitEngineHud() {
  const boss = this.enemies.find((e) => e.isBoss && e.hp > 0) || null;
  const act = this.episode?.acts?.[this.actIndex];
  const aliveCount = this.enemies.filter((e) => e.hp > 0).length;
  const waveProgress = this.freeRoamMode
    ? 1.0
    : boss
      ? Math.max(0, Math.min(1, 1 - boss.hp / Math.max(1, boss.maxHp)))
      : Math.max(0, Math.min(1, 1 - aliveCount / Math.max(1, this.waveTotalEnemies)));

  const waveText = this.freeRoamMode
    ? '自由漫游'
    : boss
      ? `终局 BOSS · 阶段 ${boss.bossPhase}/${boss.maxPhases || 3}`
      : act?.waveStages
        ? `第 ${this.waveStageIndex + 1}/${act.waveStages.length} 波 · 余 ${aliveCount}`
        : '';

  const mfiHud = this.hd2d?.builder?.multiFloorInterior;
  const locationLabel = mfiHud?.isActive?.()
    ? `室内 · ${mfiHud.getLocationBadge()}`
    : (this.insideBuilding
      ? `室内 · ${this.insideBuilding.sign}`
      : (this.currentDistrictName || this.scene?.activeBlueprint?.name || ''));

  const parryRange = 230 * (this.player.parryWindowMult || 1);
  const parryHint = !this.freeRoamMode && (
    this.enemies.some((e) => e.hp > 0 && e.windup > 0 && dist(this.player.x, this.player.y, e.x, e.y) <= parryRange + e.radius)
    || this.enemyProjectiles.some((b) => dist(this.player.x, this.player.y, b.x, b.y) <= 135 * (this.player.parryWindowMult || 1))
    || (this.ordnances || []).some((o) => !o.fromPlayer && dist(this.player.x, this.player.y, o.x, o.y) <= 135 * (this.player.parryWindowMult || 1))
  );
  const activeWepSpec = WEAPON_CATALOG[this.player.activeWeaponId] || WEAPON_CATALOG.palm;

  this.callbacks.onHudUpdate?.({
    activeWeaponName: activeWepSpec.shortName || activeWepSpec.name,
    activeWeaponColor: activeWepSpec.color,
    weaponBagCount: this.player.weaponBag?.length || 1,
    activeMountName: this.player.activeMount?.name || '',
    activeMountColor: this.player.activeMount?.color || '#38BDF8',
    minimapCollapsed: Boolean(this.minimapCollapsed),
    ecoDex: this.hd2d?.builder?.critterManager?.getEcoDexStatus?.() || { discovered: 0, total: 16, companions: [] },
    seriesGameplayHud: this.seriesGameplay?.getHudState?.() || null,
    incrementalHud: this.buildingDestruction?.getHudState?.() || null,
    freeRoamMode: this.freeRoamMode,
    choiceActive: Boolean(this.choiceDirector?.isActive?.()),
    cinemaActive: Boolean(this.finaleDirector?.isActive?.()),
    sceneBaseId: this._sceneBaseId(),
    locationLabel,
    insideBuildingName: this.insideBuilding?.sign || '',
    hp: Math.ceil(this.player.hp),
    maxHp: this.player.maxHp,
    rage: Math.floor(this.player.rage),
    hype: Math.floor(this.player.hype),
    kills: this.stats.kills,
    combo: this.combo,
    elapsed: this.elapsed,
    actIndex: this.actIndex,
    totalActs: this.episode?.acts?.length || 1,
    epNum: this.episode?.epNum || 1,
    seriesTitle: this.episode?.seriesTitle || '',
    actName: this.freeRoamMode ? locationLabel : (act?.name || ''),
    waveText,
    waveProgress,
    weatherLabel: this.insideBuilding ? `室内 · ${this.insideBuilding.sign}` : (this.currentWeather?.label || ''),
    goldfingers: this.chosenGoldfingers,
    dashReady: this.player.dashCd <= 0,
    ultReady: this.player.rage >= 100,
    parryHint,
    autoAttack: this.autoAttack,
    boss: boss
      ? {
          name: boss.name,
          hp: Math.max(0, Math.ceil(boss.hp)),
          maxHp: boss.maxHp,
          poise: Math.max(0, Math.ceil(boss.poise ?? 240)),
          maxPoise: boss.maxPoise || 240,
          staggered: (boss.staggerTimer || 0) > 0,
          phase: boss.bossPhase,
          casting: boss.windup > 0,
          iconUrl: this.getSpriteUrl(boss.type),
        }
      : null,
  });
}
