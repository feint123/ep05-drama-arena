import {
  HitStopController,
  TraumaShake,
  ScreenFlashOverlay,
  PixelModularPoseRig,
  buildModularHeroWardrobe,
  FullScreenDragController,
  SceneTransition,
} from '../../engine/index.cd099254.js';
import { createDramaSpriteBank } from '../render/DramaSprites.d2682ca8.js';
import { SceneRenderer } from '../render/SceneRenderer.b78aae25.js';
import { HD2DRenderer } from '../render3d/HD2DRenderer.981c8ad8.js';
import {
  ARENA_W,
  ARENA_H,
  resolveObstacleCollisions,
  pointHitsObstacle,
} from './PhysicsCollision.0f992049.js';
import {
  executePlayerAttack,
  executeDashOrParry,
  executeUltimate,
} from './CombatSystem.72b7fa03.js';
import {
  damageProp,
  explodeProp,
} from './PropDestructionSystem.f0889427.js';
import { renderDramaFrame } from './DramaWorldRenderer.c91580a0.js';
import { ImmersiveDirector } from './ImmersiveDirector.b2402985.js';
import { CinematicChoiceDirector } from './CinematicChoiceDirector.d4684382.js';
import { FinaleCinematicDirector } from './FinaleCinematicDirector.7a692899.js';
import { SeriesGameplayDirector } from './SeriesGameplayDirector.c30f4716.js';
import { BuildingDestructionSystem } from './BuildingDestructionSystem.18d31d44.js';
import {
  cyclePlayerWeapon,
  tryPickupNearbyWeapon,
} from './WeaponsLootAndEvents.ed335bff.js';
import { togglePlayerMount } from './MountSystem.71dd0758.js';
import {
  interactWorld,
  tryNearbyBeastBlessing,
  tryBuildingInteriorInteraction,
  onEnterOrExitBuilding,
  cycleFreeRoamSpot,
  checkWorldProximityLore,
} from './engine/PlayerInteractionSystem.29cef08d.js';
import {
  startFreeExplore,
  presentCinematicBranchChoice,
  presentCinematicGoldfingerChoice,
  openFirstChoice,
  startEpisode,
  rebuildPhysicalWorld,
  enterAct,
  startKineticCutscene,
  stepKineticCutscene,
  triggerOpeningSkitVisuals,
  applyBranchOption,
  advanceLiveRule,
  resolveEnding,
  beginFinale,
  pickGoldfingerCards,
  checkActProgress,
} from './engine/EpisodeFlowSystem.f70a7657.js';
import {
  spawnGarmentDebris,
  spawnActWave,
  makeEnemy,
  spawnBurstParticles,
  damageEnemy,
  damagePlayer,
  triggerRuleViolation,
  addBubble,
} from './engine/CombatDamageSystem.cca54058.js';
import {
  stepEngineUpdate,
  updateAmbientTimers,
  emitEngineHud,
} from './engine/EngineUpdateLoop.1e5b77a6.js';

export class DramaEngine {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = opts.audio;
    this.heroDna = opts.heroDna;
    this.callbacks = opts;

    this.sprites = createDramaSpriteBank();
    this.scene = new SceneRenderer(ARENA_W, ARENA_H);
    this.glCanvas = document.getElementById('glCanvas');
    this.hd2d = this.glCanvas ? new HD2DRenderer(this.glCanvas) : null;
    // Lightweight zero-canvas stub (eliminates 30+ unused offscreen snow/puddle/GI 2D canvases from Chrome GPU process)
    this.weatherSurface = { reset() {}, applyThermalImpact() {} };
    this.hitStop = new HitStopController({ defaultScale: 0.1, maxDuration: 0.3 });
    this.shake = new TraumaShake({ decayRate: 2.5, maxOffset: 16, maxRoll: 0.018 });
    this.screenFx = new ScreenFlashOverlay(document.getElementById('screenFx'));
    this.sceneTransition = new SceneTransition();
    this.dragCtrl = new FullScreenDragController(this.canvas, {
      maxRadius: 48,
      deadzone: 4,
      ignoreSelector: 'button, a, input, .thumb-upgrade-dock, .hud-top, .overlay-backdrop:not(.hidden)',
    });

    this.running = false;
    this.paused = false;
    this.modalPaused = false;
    this.freeRoamMode = false;
    this.insideBuilding = null;
    this.currentDistrictName = '';
    this._worldBuildSeq = 0;
    this._loreCooldowns = new Map();

    this.hudBottomPx = 104;
    this.minimapCollapsed = false;
    this.safeInsets = { top: 12, right: 12, bottom: 14, left: 12 };
    this._layoutSyncAcc = 1.0;
    this._lastKillerName = '';

    this.rafId = 0;
    this.lastTs = 0;
    this.elapsed = 0;
    this.camX = 0;
    this.camY = 0;
    this.camZoom = 1.0;

    this.keys = new Set();
    this.joyVec = { x: 0, y: 0, active: false };
    this.autoAttack = true;

    this.episode = null;
    this.actIndex = 0;
    this.waveStageIndex = 0;
    this.waveTotalEnemies = 1;
    this.currentWeather = { surface: 'clear', fx: 'none', label: '晴朗' };
    this.routeScores = { righteous: 0, dark: 0, meme: 0 };
    this.chosenGoldfingers = [];

    this.zones = [];
    this.obstacles = [];
    this.lights = [];
    this.props = [];
    this.pedestrians = [];
    this.propDebris = [];
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.effects = [];
    this.particles = [];
    this.garmentDebris = [];
    this.floatTexts = [];
    this.bubbles = [];
    this.afterimages = [];
    this.bossHazards = [];
    this.helicopters = [];
    this.ordnances = [];
    this.explosions3D = [];
    this.weaponDrops = [];
    this.worldMounts = [];
    this.randomEventState = null;
    this.director = new ImmersiveDirector(this);
    this.choiceDirector = new CinematicChoiceDirector(this);
    this.finaleDirector = new FinaleCinematicDirector(this);
    this.seriesGameplay = new SeriesGameplayDirector(this);
    this.buildingDestruction = new BuildingDestructionSystem(this);

    this.skitTimer = 0;
    this.skitPhase = 0;
    this.skitPapers = [];
    this.cutscene = null;

    this.activeRule = null;
    this.ruleIndex = 0;
    this.ruleTimer = 0;
    this.standStillTimer = 0;
    this.ruleViolationCd = 0;
    this.ruleRewardAccum = 0;

    this.player = this._makeFreshPlayer();
    this.stats = { kills: 0, parries: 0, maxCombo: 0, ultsUsed: 0, rulesObeyed: 0 };
    this.combo = 0;
    this.comboTimer = 0;
    this.finaleTimer = 0;
    this.endingResult = null;
    this.bossDefeated = false;

    this._bindKeyboard();
    this._handleResize = this._resize.bind(this);
    window.addEventListener('resize', this._handleResize);
    this._resize();
  }

  _syncSafeAreaAndHudMetrics(rawDt = 0.2) {
    this._layoutSyncAcc = (this._layoutSyncAcc || 0) + rawDt;
    if (this.safeInsets && this._layoutSyncAcc < 2.5) return;
    this._layoutSyncAcc = 0;

    const root = document.documentElement;
    if (root && typeof window.getComputedStyle === 'function') {
      const cs = window.getComputedStyle(root);
      const top = parseFloat(cs.getPropertyValue('--safe-top')) || 12;
      const right = parseFloat(cs.getPropertyValue('--safe-right')) || 12;
      const bottom = parseFloat(cs.getPropertyValue('--safe-bottom')) || 14;
      const left = parseFloat(cs.getPropertyValue('--safe-left')) || 12;
      this.safeInsets = { top, right, bottom, left };
    }
    const hudEl = document.getElementById('hudTop');
    if (hudEl && !hudEl.classList.contains('hidden')) {
      const rect = hudEl.getBoundingClientRect();
      if (rect && rect.height > 0) {
        this.hudBottomPx = Math.max((this.safeInsets?.top || 12) + 8, Math.round(rect.bottom));
      }
    } else {
      this.hudBottomPx = Math.max(78, (this.safeInsets?.top || 12) + 64);
    }
  }

  cutGrass(worldX, worldY, radiusPx = 128, opts = {}) {
    return this.hd2d?.builder?.cutGrass?.(worldX, worldY, radiusPx, { ...opts, engine: this }) || 0;
  }

  _makeFreshPlayer(weaponKit = 'dragon_slap') {
    return {
      x: 640,
      y: 520,
      vx: 0,
      vy: 0,
      facing: 1,
      aimAngle: 0,
      radius: 13,
      elevationPx: 0,
      zLiftPx: 0,
      canFlyOverWater: false,
      isCloudSurfing: false,
      cultivationOrbitSwords: 0,
      activeMount: null,
      activeWeaponId: 'palm',
      weaponBag: ['palm'],
      hp: 165,
      maxHp: 165,
      rage: 30,
      hype: 0,
      speed: 228,
      companionCount: 0,
      turnSquashTimer: 0,
      stepDustTimer: 0,
      animTime: 0,
      invuln: 0,
      hurtTimer: 0,
      hitFlash: 0,
      atkMult: 1.0,
      finisherRadiusMult: 1.0,
      parryWindowMult: 1.0,
      parryDmgMult: 1.0,
      parryRageBonus: 0,
      rageGainMult: 1.0,
      ultDmgMult: 1.0,
      hypeMult: 1.0,
      dashCdMult: 1.0,
      critChance: 0.18,
      chainArcs: 0,
      extraSwords: 0,
      tenfoldThorns: false,
      ruleMaster: false,
      comboStep: 0,
      comboResetTimer: 0,
      attackCd: 0,
      attackRecoil: 0,
      dashCd: 0,
      dashTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      ultActiveTimer: 0,
      rig: this._createHeroRig(this.heroDna, weaponKit),
    };
  }

  _createHeroRig(dna, weaponKit = 'dragon_slap') {
    const spec = buildModularHeroWardrobe(dna, weaponKit);
    return new PixelModularPoseRig({
      wardrobe: spec.wardrobe,
      ribbons: spec.ribbons,
      pixelScale: 2,
      scaleMult: 0.62,
    });
  }

  setHeroDna(dna) {
    this.heroDna = dna;
    if (this.player) {
      this.player.rig = this._createHeroRig(dna, this.episode?.weaponKit || 'dragon_slap');
    }
  }

  getSpriteUrl(key) {
    return this.sprites.getUrl(key);
  }

  _resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.hd2d?.resize(w, h);
    this._layoutSyncAcc = 1.0;
    this._syncSafeAreaAndHudMetrics(0.2);
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      this.keys.add(code);
      if (this.finaleDirector?.isActive?.()) {
        if (code === 'Escape' || code === 'Space' || code === 'Enter') {
          e.preventDefault();
          this.finaleDirector.skipIfAllowed();
        }
        return;
      }
      if (this.director?.isActive?.()) {
        if (code === 'Escape') {
          e.preventDefault();
          this.director.skip();
        }
        return;
      }
      if (this.choiceDirector?.isActive?.()) return;
      if (!this.running || this.paused || this.modalPaused || this.skitTimer > 0 || this.cutscene) return;
      if (code === 'KeyJ') {
        e.preventDefault();
        this.triggerAttack({ isAuto: false });
      } else if (code === 'KeyK' || code === 'Space') {
        e.preventDefault();
        this.triggerDashOrParry();
      } else if (code === 'KeyL' || code === 'KeyQ') {
        e.preventDefault();
        this.triggerUltimate();
      } else if (code === 'KeyF') {
        e.preventDefault();
        this.toggleMount();
      } else if (code === 'Tab' || code === 'KeyR') {
        e.preventDefault();
        this.switchWeapon();
      } else if (code === 'KeyE') {
        e.preventDefault();
        this.interactWorld();
      } else if (code === 'KeyM') {
        e.preventDefault();
        this.toggleMinimap();
      } else if (!e.altKey && code === 'Digit1') {
        e.preventDefault();
        this.buildingDestruction?.buyUpgrade('power');
      } else if (!e.altKey && code === 'Digit2') {
        e.preventDefault();
        this.buildingDestruction?.buyUpgrade('magnet');
      } else if (!e.altKey && code === 'Digit3') {
        e.preventDefault();
        this.buildingDestruction?.buyUpgrade('drones');
      } else if (!e.altKey && code === 'Digit4') {
        e.preventDefault();
        this.buildingDestruction?.buyUpgrade('valuation');
      } else if (!e.altKey && code === 'KeyG') {
        e.preventDefault();
        this.buildingDestruction?.triggerCityPrestigeRebuild();
      } else if (!e.altKey && code === 'KeyB') {
        e.preventDefault();
        this.callbacks?.onOpenBlueprintModal?.('blueprint');
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  toggleMount() {
    return togglePlayerMount(this);
  }

  toggleMinimap() {
    this.minimapCollapsed = !this.minimapCollapsed;
    this._emitHud?.();
    return this.minimapCollapsed;
  }

  switchWeapon() {
    return cyclePlayerWeapon(this, 1);
  }

  pickupWeapon() {
    return tryPickupNearbyWeapon(this, true);
  }


  interactWorld() { return interactWorld.call(this); }
  _tryNearbyBeastBlessing() { return tryNearbyBeastBlessing.call(this); }
  _tryBuildingInteriorInteraction(manual = false) { return tryBuildingInteriorInteraction.call(this, manual); }

  setJoystick(x, y, active) {
    this.joyVec.x = x;
    this.joyVec.y = y;
    this.joyVec.active = active;
  }

  setPaused(p) {
    this.paused = Boolean(p);
  }

  setAutoAttack(v) {
    this.autoAttack = Boolean(v);
  }

  _sceneBaseId() {
    return this.episode?.sceneBaseId || this.episode?.id || 'ep01_dragon_king';
  }

  _sceneEpisodeProxy() {
    if (!this.episode) return null;
    return { ...this.episode, id: this._sceneBaseId() };
  }


  onEnterOrExitBuilding(buildingSpec) { return onEnterOrExitBuilding.call(this, buildingSpec); }
  cycleFreeRoamSpot() { return cycleFreeRoamSpot.call(this); }
  startFreeExplore(episode, opts = {}) { return startFreeExplore.call(this, episode, opts); }
  _presentCinematicBranchChoice(choiceSpec, onResolved) { return presentCinematicBranchChoice.call(this, choiceSpec, onResolved); }
  _presentCinematicGoldfingerChoice(cards, onResolved) { return presentCinematicGoldfingerChoice.call(this, cards, onResolved); }
  _openFirstChoice() { return openFirstChoice.call(this); }
  startEpisode(episode, opts = {}) { return startEpisode.call(this, episode, opts); }
  _rebuildPhysicalWorld(actIdx) { return rebuildPhysicalWorld.call(this, actIdx); }
  _enterAct(actIdx, opts = {}) { return enterAct.call(this, actIdx, opts); }
  _startKineticCutscene(cfg) { return startKineticCutscene.call(this, cfg); }
  _stepKineticCutscene(dt, rawDt, wind) { return stepKineticCutscene.call(this, dt, rawDt, wind); }

  _resolveObstacleCollisions(ent) {
    resolveObstacleCollisions(ent, this.obstacles, this.props, this.scene.worldW, this.scene.worldH);
  }

  _pointHitsObstacle(x, y, r = 5) {
    return pointHitsObstacle(x, y, r, this.obstacles, this.props);
  }

  _getWeatherWind() {
    const fx = this.currentWeather?.fx || 'none';
    if (fx === 'blizzard') return { x: -34 + Math.sin(this.elapsed * 2.5) * 10, y: 8 };
    if (fx === 'rain' || fx === 'thunder_rain') return { x: -24 + Math.sin(this.elapsed * 3.1) * 8, y: 12 };
    if (fx === 'petals') return { x: 10 + Math.sin(this.elapsed * 1.4) * 6, y: 4 };
    if (fx === 'leaves') return { x: 14 + Math.sin(this.elapsed * 1.8) * 7, y: 3 };
    if (fx === 'blood_mist') return { x: Math.sin(this.elapsed * 1.2) * 11, y: -6 };
    return { x: Math.sin(this.elapsed * 1.1) * 5, y: 2 };
  }


  _spawnGarmentDebris(x, y, items, fromDir = 1) { return spawnGarmentDebris.call(this, x, y, items, fromDir); }
  _triggerOpeningSkitVisuals() { return triggerOpeningSkitVisuals.call(this); }

  stop() {
    this.running = false;
    this.choiceDirector?.cancelImmediate?.();
    this.finaleDirector?.cancelImmediate?.();
    cancelAnimationFrame(this.rafId);
  }


  _spawnActWave(actIdx, waveIdx) { return spawnActWave.call(this, actIdx, waveIdx); }
  _makeEnemy(type, x, y, actIdx, opts = {}) { return makeEnemy.call(this, type, x, y, actIdx, opts); }
  _applyBranchOption(opt) { return applyBranchOption.call(this, opt); }
  _advanceLiveRule(forceIdx = null) { return advanceLiveRule.call(this, forceIdx); }

  triggerAttack(opts = {}) {
    executePlayerAttack(this, opts);
    this.hd2d?.builder?.onCombatImpulse3D(this.player.x, this.player.y, 180);
  }

  triggerDashOrParry() {
    executeDashOrParry(this);
    this.hd2d?.builder?.onCombatImpulse3D(this.player.x, this.player.y, 140);
  }

  triggerUltimate() {
    executeUltimate(this);
    this.hd2d?.builder?.onCombatImpulse3D(this.player.x, this.player.y, 420);
  }

  _damageProp(pr, dmg, fromX, fromY) {
    damageProp(this, pr, dmg, fromX, fromY);
  }

  _explodeProp(pr, fromX = null, fromY = null) {
    explodeProp(this, pr, fromX, fromY);
  }


  _spawnBurstParticles(x, y, color, count = 10) { return spawnBurstParticles.call(this, x, y, color, count); }
  _damageEnemy(e, rawDmg, opts = {}) { return damageEnemy.call(this, e, rawDmg, opts); }
  _damagePlayer(dmg, sourceEnemy = null) { return damagePlayer.call(this, dmg, sourceEnemy); }
  _triggerRuleViolation(msg) { return triggerRuleViolation.call(this, msg); }
  addBubble(target, text, duration = 2.6, color = '#FACC15') { return addBubble.call(this, target, text, duration, color); }
  _resolveEnding(victory) { return resolveEnding.call(this, victory); }
  _beginFinale(victory, extra = {}) { return beginFinale.call(this, victory, extra); }
  _pickGoldfingerCards() { return pickGoldfingerCards.call(this); }
  _checkActProgress() { return checkActProgress.call(this); }

  _loop(ts) {
    if (!this.running) return;
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    try {
      this._syncSafeAreaAndHudMetrics(rawDt);
      this.sceneTransition.update(rawDt);
      if (!this.paused && !this.modalPaused) {
        const choiceScale = this.choiceDirector?.isActive?.() ? this.choiceDirector.getTimeScale() : 1.0;
        const finaleScale = this.finaleDirector?.isActive?.() ? this.finaleDirector.getTimeScale() : 1.0;
        const scale = this.hitStop.step(rawDt) * choiceScale * finaleScale;
        const dt = rawDt * scale;
        this._update(dt, rawDt);
      }

      this._render(rawDt);
      if ((ts - (this._lastAutoHudTs || 0)) >= 48) {
        this._lastAutoHudTs = ts;
        this._emitHud();
      }
    } catch (err) {
      console.error('[DramaEngine] Uncaught frame error recovered:', err);
    } finally {
      if (this.running) {
        this.rafId = requestAnimationFrame((t) => this._loop(t));
      }
    }
  }


  _update(dt, rawDt) { return stepEngineUpdate.call(this, dt, rawDt); }
  _checkWorldProximityLore(dt) { return checkWorldProximityLore.call(this, dt); }
  _updateAmbientTimers(dt) { return updateAmbientTimers.call(this, dt); }

  _render(rawDt = 0.016) {
    renderDramaFrame(this, rawDt);
  }


  _emitHud() { return emitEngineHud.call(this); }
}
