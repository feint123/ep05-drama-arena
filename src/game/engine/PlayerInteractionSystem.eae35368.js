/**
 * PlayerInteractionSystem — 场景交互、建筑推门/多层室内、灵兽共鸣、自由漫游瞬移与奇珍近距离触发
 */
import { dist } from '../PhysicsCollision.ef83217f.js';
import { togglePlayerMount } from '../MountSystem.c178bdcb.js';
import { getElevationPxAt } from '../../render3d/MountainPeaks3D.79b5ef72.js';

export function interactWorld() {
  const mfi = this.hd2d?.builder?.multiFloorInterior;
  if (mfi?.isActive?.()) {
    const res = mfi.tryInteractCurrentFloor(this, true);
    if (res === 'EXIT_NOW') {
      const ret = mfi.exitBuilding();
      this.player.x = ret.x;
      this.player.y = ret.y;
      this.player.elevationPx = getElevationPxAt(this.scene?.activeBlueprint, ret.x, ret.y);
      this._doorExitCooldown = 0.55;
      this.sceneTransition.play('iris', { duration: 0.24, color: '#090D16', accent: this.episode?.themeColor || '#FACC15', accent2: '#38BDF8' });
      this.onEnterOrExitBuilding(null);
      return true;
    }
    return Boolean(res);
  }
  if (this.seriesGameplay?.tryInteract?.()) return true;
  if (this.pickupWeapon()) return true;
  if (this._tryBuildingInteriorInteraction(true)) return true;
  if (this.hd2d?.builder?.critterManager?.tryInteractNearby?.(this, 118)) return true;
  if (this._tryNearbyBeastBlessing()) return true;
  return false;
}

export function tryNearbyBeastBlessing() {
  const p = this.player;
  const bNodes = this.hd2d?.builder?.beastNodes || [];
  if (!p || !bNodes.length) return false;
  for (const bn of bNodes) {
    const cdKey = `beast_bless_${bn.spec.id}`;
    if ((this._loreCooldowns.get(cdKey) || 0) > 0) continue;
    if (dist(p.x, p.y, bn.x, bn.y) <= 135) {
      this._loreCooldowns.set(cdKey, 12.0);
      bn.excitedTimer = 2.6;
      p.rage = Math.min(100, p.rage + 22);
      p.hp = Math.min(p.maxHp, p.hp + 18);
      p.hype += 220;
      this.audio?.playChoiceConfirm?.();
      this.effects.push({
        kind: 'sword_rune',
        x: bn.x,
        y: bn.y,
        zPx: p.elevationPx || 0,
        radius: 96,
        color: '#5EEAD4',
        life: 0.45,
        maxLife: 0.45,
      });
      this.floatTexts.push({
        x: p.x,
        y: p.y - 54,
        text: `灵兽共鸣【${bn.spec.name}】+18HP +22怒气!`,
        color: '#5EEAD4',
        scale: 1.24,
        life: 1.2,
        maxLife: 1.2,
      });
      this._emitHud();
      return true;
    }
  }
  return false;
}

export function tryBuildingInteriorInteraction(manual = false) {
  const b = this.insideBuilding;
  const p = this.player;
  if (!b || !p) return false;
  const cdKey = `bldg_service_${b.id}`;
  if ((this._loreCooldowns.get(cdKey) || 0) > 0) {
    if (manual) {
      this.floatTexts.push({
        x: p.x,
        y: p.y - 46,
        text: `【${b.sign}】补给冷却中`,
        color: '#94A3B8',
        scale: 1.0,
        life: 0.8,
        maxLife: 0.8,
      });
    }
    return false;
  }
  this._loreCooldowns.set(cdKey, 18.0);
  const type = b.interiorType || 'convenience';
  let rewardLabel = '';
  let rewardColor = '#34D399';
  if (type === 'convenience' || type === 'bbq_restaurant' || type === 'milktea_cafe') {
    p.hp = Math.min(p.maxHp, p.hp + 36);
    p.rage = Math.min(100, p.rage + 16);
    rewardLabel = '招牌餐饮补给 +36HP +16怒气!';
    rewardColor = '#34D399';
  } else if (type === 'hotel_banquet' || type === 'bank_auction') {
    p.rage = Math.min(100, p.rage + 34);
    p.hype += 320;
    rewardLabel = '黑卡贵宾礼遇 +34怒气 +320爽度!';
    rewardColor = '#FACC15';
  } else if (type === 'sword_forge' || type === 'scripture_library') {
    p.atkMult = Math.min(1.45, (p.atkMult || 1.0) + 0.12);
    p.rage = Math.min(100, p.rage + 24);
    rewardLabel = '灵火淬刃悟道 攻击+12% +24怒气!';
    rewardColor = '#38BDF8';
  } else if (type === 'alchemy_hall' || type === 'xianxia_palace') {
    p.hp = Math.min(p.maxHp, p.hp + 44);
    p.rage = Math.min(100, p.rage + 28);
    rewardLabel = '九转灵丹洗髓 +44HP +28怒气!';
    rewardColor = '#5EEAD4';
  } else {
    p.hp = Math.min(p.maxHp, p.hp + 38);
    p.invuln = Math.max(p.invuln, 3.0);
    rewardLabel = '夜光庇护镇魂 +38HP · 3秒无敌护体!';
    rewardColor = '#22D3EE';
  }
  this.effects.push({
    kind: 'shockwave',
    x: p.x,
    y: p.y,
    zPx: p.elevationPx || 0,
    radius: 74,
    color: rewardColor,
    life: 0.32,
    maxLife: 0.32,
  });
  this.floatTexts.push({
    x: p.x,
    y: p.y - 62,
    text: rewardLabel,
    color: rewardColor,
    scale: 1.24,
    life: 1.35,
    maxLife: 1.35,
  });
  this._emitHud();
  return true;
}

export function onEnterOrExitBuilding(buildingSpec, opts = {}) {
  this.insideBuilding = buildingSpec || null;
  if (buildingSpec) {
    this.audio?.playChoiceConfirm();
    const title = buildingSpec.sign || '室内空间';
    if (opts?.seamless) {
      const msg = buildingSpec.npcGreeting || `欢迎进入【${title}】！随时可按 [E] 互动或直接出门回到街区。`;
      this.callbacks.onSubtitle?.(`室内 · ${title}`, msg, this.episode?.themeColor || '#34D399', 3400);
      this.floatTexts.push({
        x: this.player.x,
        y: this.player.y - 42,
        text: `进入 ${title}`,
        color: '#34D399',
        scale: 1.12,
        life: 1.1,
        maxLife: 1.1,
      });
    } else {
      const floors = buildingSpec?.cga?.interiorFloors || 2;
      const msg = buildingSpec.npcGreeting || `欢迎进入【${title}】（共 ${floors} 层空间，右侧楼梯可上二楼）！`;
      this.callbacks.onSubtitle?.(`多层室内 · ${title}`, msg, this.episode?.themeColor || '#34D399', 3800);
      this.floatTexts.push({
        x: this.player.x,
        y: this.player.y - 42,
        text: `进入 ${title} (1F~${floors}F 可上楼)`,
        color: '#34D399',
        scale: 1.15,
        life: 1.25,
        maxLife: 1.25,
      });
    }
  } else {
    this.floatTexts.push({
      x: this.player.x,
      y: this.player.y - 40,
      text: '回到街区',
      color: '#38BDF8',
      scale: 1.05,
      life: 0.85,
      maxLife: 0.85,
    });
  }
}

export function cycleFreeRoamSpot() {
  const bp = this.scene?.activeBlueprint;
  if (!bp) return;
  const mfi = this.hd2d?.builder?.multiFloorInterior;
  if (mfi?.isActive?.()) {
    mfi.exitBuilding();
    this.insideBuilding = null;
  }
  const spots = [];
  for (const d of bp.districts || []) {
    spots.push({ label: d.name, x: d.spawn.x, y: d.spawn.y });
  }
  for (const pl of (bp.elevatedPlateaus3D || [])) {
    if (pl.grotto) {
      spots.push({
        label: `山头洞府 · ${pl.grotto.title}`,
        x: pl.x + pl.grotto.relX + pl.grotto.w * 0.5,
        y: pl.y + pl.grotto.relY + pl.grotto.h * 0.65,
      });
    } else {
      spots.push({
        label: pl.helipad ? '浦东陆家嘴江景天台停机坪' : '九霄云海仙峰之巅',
        x: pl.x + pl.w * 0.48,
        y: pl.y + pl.h * 0.58,
      });
    }
  }
  const pcgBuildings = this.scene?.activeBuildings || bp.buildings || [];
  for (const b of pcgBuildings.slice(0, 6)) {
    spots.push({
      label: `推门入内 · ${b.sign}`,
      x: b.x + (b.w || 184) * 0.5,
      y: (b.y || 96) + (b.d || 156) + 26,
      enterSpec: b,
    });
  }
  if (!spots.length) return;
  this._roamSpotIdx = ((this._roamSpotIdx || 0) + 1) % spots.length;
  const target = spots[this._roamSpotIdx];
  this.player.x = target.x;
  this.player.y = target.y;
  this.player.isCloudSurfing = false;
  this.player.zLiftPx = 0;
  this.player.elevationPx = getElevationPxAt(bp, target.x, target.y);
  if (this._sceneBaseId() === 'ep03_rule_horror' && this.seriesGameplay) {
    const hz = this.seriesGameplay.findHorrorZoneAt?.(target.x, target.y);
    if (hz) this.seriesGameplay._enterHorrorZoneState?.(hz, { silent: true });
  }
  if (target.enterSpec && mfi && this._sceneBaseId() !== 'ep01_dragon_king') {
    if (this.player.activeMount) togglePlayerMount(this);
    const { spawnX, spawnY } = mfi.enterBuilding(target.enterSpec, this._sceneBaseId(), target.x, target.y);
    this.player.x = spawnX;
    this.player.y = spawnY;
    this.onEnterOrExitBuilding(target.enterSpec);
  } else if (target.enterSpec && this._sceneBaseId() === 'ep01_dragon_king') {
    // Seamless walk-in: drop right inside the open doorway threshold!
    this.player.x = target.enterSpec.x + (target.enterSpec.w || 256) * 0.5;
    this.player.y = (target.enterSpec.y || 96) + (target.enterSpec.d || 184) - 42;
    this._resolveObstacleCollisions(this.player);
  } else {
    this._resolveObstacleCollisions(this.player);
  }
  this.effects.push({ kind: 'shockwave', x: target.x, y: target.y, radius: 110, color: '#34D399', life: 0.36, maxLife: 0.36 });
  this.callbacks.onActBanner?.('自由漫游 · 瞬移打卡', target.label);
}

export function checkWorldProximityLore(dt) {
  for (const [k, cd] of this._loreCooldowns.entries()) {
    if (cd > 0) this._loreCooldowns.set(k, Math.max(0, cd - dt));
  }
  const bp = this.scene?.activeBlueprint;
  if (!bp) return;
  const p = this.player;

  for (const tr of bp.treasures3D || []) {
    if (!tr.lore) continue;
    if (dist(p.x, p.y, tr.x, tr.y) < 125 && !(this._loreCooldowns.get(tr.id) > 0)) {
      this._loreCooldowns.set(tr.id, 14.0);
      this.callbacks.onSubtitle?.(`奇珍 · ${tr.name}`, tr.lore, tr.color || '#FACC15', 3400);
      return;
    }
  }
  for (const bst of bp.beasts3D || []) {
    if (!bst.lore) continue;
    if (dist(p.x, p.y, bst.x, bst.y) < 145 && !(this._loreCooldowns.get(bst.id) > 0)) {
      this._loreCooldowns.set(bst.id, 16.0);
      this.callbacks.onSubtitle?.(`灵兽 · ${bst.name}`, bst.lore, '#5EEAD4', 3600);
      return;
    }
  }
}
