/**
 * EpisodeFlowSystem — 纯净增量环岛破拆沙盒启动流程（彻底移除剧情编排、台词剧场、分支弹窗与关底结算中断）
 *
 * 唯一核心模式：【云海天穹 · 黄金环岛】360° 环形海岛增量物理破拆沙盒
 * - 主角登岛点：南岸金色沙滩海滨栈桥 `(3840, 6715)`，面朝正北岛心 `10,000 层通天金库巨塔 (3840, 3840)`；
 * - 保留完整兼容函数签名以支持引擎内部调用与调试工具（`startFreeExplore` / `startEpisode` 均直入纯净增量沙盒）。
 */

import { DRAMA_SERIES } from '../../data/episodes.d4a69171.js';
import { clamp } from '../PhysicsCollision.87aab21e.js';
import { initPlayerWeaponArsenal } from '../WeaponsLootAndEvents.96b332b0.js';
import { initWorldMounts } from '../MountSystem.7f4b7832.js';
import { ISLAND_PLAYER_SPAWN } from '../../data/circularIslandGeography.ed83dbb1.js';

export function startFreeExplore(episode, opts = {}) {
  const baseEpisode = episode || DRAMA_SERIES[0].episodes[0];
  this.freeRoamMode = true;
  this.autoAttack = true;
  this.insideBuilding = null;
  this._roamSpotIdx = 0;
  this._loreCooldowns.clear();
  this._lastKillerName = '';
  this.episode = {
    ...baseEpisode,
    id: 'ep01_dragon_king',
    sceneBaseId: 'ep01_dragon_king',
    weaponKit: 'dragon_slap',
    themeColor: '#FACC15',
    accentColor: '#38BDF8',
    hasLiveRules: false,
  };
  this.actIndex = 0;
  this.waveStageIndex = 0;
  this.elapsed = 0;
  this.routeScores = { righteous: 0, dark: 0, meme: 0 };
  this.chosenGoldfingers = [];
  this.enemies = [];
  this.projectiles = [];
  this.enemyProjectiles = [];
  this.props = [];
  this.pedestrians = [];
  this.propDebris = [];
  this.effects = [];
  this.particles = [];
  this.garmentDebris = [];
  this.floatTexts = [];
  this.bubbles = [];
  this.afterimages = [];
  this.bossHazards = [];
  this.helicopters = [];
  this.skitPapers = [];
  this.cutscene = null;
  this.skitTimer = 0;
  this.finaleTimer = 0;
  this.endingResult = null;
  this.activeRule = null;
  this.camZoom = 1.0;

  this.stats = { kills: 0, parries: 0, maxCombo: 0, ultsUsed: 0, rulesObeyed: 0 };
  this.combo = 0;
  this.comboTimer = 0;
  this.bossDefeated = false;

  this.dragCtrl.reset();
  this.scene.clearDecals();
  this._worldBuildSeq += 1;
  this.weatherSurface.reset('ep01_dragon_king');

  this.player = this._makeFreshPlayer('dragon_slap');
  this.player.rage = 35;
  this.player.speed = 242;
  this.player.aimAngle = -Math.PI * 0.5; // Face due North toward the 10,000-Floor Spire!
  this.player.facing = 1;
  this._rebuildPhysicalWorld(0);

  this.ordnances = [];
  this.explosions3D = [];
  this.director?.skip?.();
  this.choiceDirector?.cancelImmediate?.();
  this.finaleDirector?.cancelImmediate?.();

  this.player.x = ISLAND_PLAYER_SPAWN.x;
  this.player.y = ISLAND_PLAYER_SPAWN.y;
  this._resolveObstacleCollisions(this.player);

  initPlayerWeaponArsenal(this, 'ep01_dragon_king');
  initWorldMounts(this, 'ep01_dragon_king');

  this.camX = clamp(this.player.x - (this.viewW || 800) * 0.5, 0, Math.max(0, this.scene.worldW - (this.viewW || 800)));
  this.camY = clamp(this.player.y - (this.viewH || 600) * 0.5, 0, Math.max(0, this.scene.worldH - (this.viewH || 600)));

  this.currentWeather = { surface: 'clear', fx: 'none', label: '黄金环岛晴空' };

  this.running = true;
  this.paused = false;
  this.modalPaused = false;
  this.callbacks.onRuleChange?.(null);

  if (opts.useGtaEntrance) {
    this.finaleDirector.beginGtaDescent({
      targetX: this.player.x,
      targetY: this.player.y,
      districtLabel: '南岸金色沙滩 · 望向岛心 10,000 层通天巨塔',
      heroName: this.heroDna?.codename || '拆迁王',
      onComplete: () => {
        this.callbacks.onActBanner?.(
          '单指拖动走位 · 靠近大楼与反派全自动破拆吸金！',
          '由外环街铺一路向内推进，轰塌岛心【10,000 层通天金库巨塔】！'
        );
      },
    });
  } else {
    this.sceneTransition.play('iris', {
      duration: 0.38,
      color: '#090D16',
      accent: '#FACC15',
      accent2: '#38BDF8',
    });
    this.callbacks.onActBanner?.(
      '单指拖动走位 · 靠近大楼与反派全自动破拆吸金！',
      '由外环街铺一路向内推进，轰塌岛心【10,000 层通天金库巨塔】！'
    );
  }

  this._layoutSyncAcc = 1.0;
  this._syncSafeAreaAndHudMetrics(0.2);
  this._emitHud();

  this.lastTs = performance.now();
  cancelAnimationFrame(this.rafId);
  this.rafId = requestAnimationFrame((ts) => this._loop(ts));
}

export function startEpisode(episode, opts = {}) {
  return startFreeExplore.call(this, episode, opts);
}

export function rebuildPhysicalWorld(actIdx) {
  const world = this.scene.buildEpisodeWorld('ep01_dragon_king', actIdx || 0, 'ep01_dragon_king');
  this.zones = world.zones || [
    { name: '南岸黄金沙滩登岛处', x: ISLAND_PLAYER_SPAWN.x, y: ISLAND_PLAYER_SPAWN.y },
    { name: '岛心万层通天巨塔', x: 3840, y: 3840 },
  ];
  this.obstacles = world.obstacles;
  this.lights = world.lights;
  this.props = world.props || [];
  this.pedestrians = world.pedestrians || [];
  this.buildingDestruction?.resetForNewWorld?.();
  this.buildingDestruction?.syncWithWorld?.({ force: true });
}

// Story-mode stubs preserved as no-ops so engine hooks remain zero-error:
export function presentCinematicBranchChoice(_choiceSpec, onResolved) { onResolved?.(null); }
export function presentCinematicGoldfingerChoice(_cards, onResolved) { onResolved?.(null); }
export function openFirstChoice() {}
export function enterAct() {}
export function startKineticCutscene() {}
export function stepKineticCutscene() { this.cutscene = null; }
export function triggerOpeningSkitVisuals() {}
export function applyBranchOption() {}
export function advanceLiveRule() {}
export function resolveEnding() { return null; }
export function beginFinale() {}
export function pickGoldfingerCards() { return []; }
export function checkActProgress() {}
