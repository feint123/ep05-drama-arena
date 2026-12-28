import {
  HitStopController,
  TraumaShake,
  ScreenFlashOverlay,
  PixelModularPoseRig,
  buildModularHeroWardrobe,
  buildModularEnemyWardrobe,
  FullScreenDragController,
  SceneTransition,
} from '../../engine/index.12c00f05.js';
import { GOLDFINGER_CARDS } from '../data/episodes.cec169e1.js';
import { createDramaSpriteBank } from '../render/DramaSprites.62878e3c.js';
import { SceneRenderer } from '../render/SceneRenderer.dc1a2452.js';
import { HD2DRenderer } from '../render3d/HD2DRenderer.91dd179d.js';
import {
  clamp,
  dist,
  ARENA_W,
  ARENA_H,
  resolveObstacleCollisions,
  pointHitsObstacle,
  computeEnemySeparation,
} from './PhysicsCollision.c4551176.js';
import {
  executePlayerAttack,
  executeDashOrParry,
  executeUltimate,
} from './CombatSystem.684d0567.js';
import {
  damageProp,
  explodeProp,
} from './PropDestructionSystem.bd7ba014.js';
import { renderDramaFrame } from './DramaWorldRenderer.40df6eda.js';
import { ImmersiveDirector } from './ImmersiveDirector.5cbcf6d0.js';
import { CinematicChoiceDirector } from './CinematicChoiceDirector.d4684382.js';
import { FinaleCinematicDirector } from './FinaleCinematicDirector.fcb46971.js';
import {
  WEAPON_CATALOG,
  initPlayerWeaponArsenal,
  cyclePlayerWeapon,
  spawnWeaponDrop,
  tryPickupNearbyWeapon,
  updateWeaponDropsAndRandomEvents,
} from './WeaponsLootAndEvents.f87d70aa.js';
import {
  initWorldMounts,
  togglePlayerMount,
  updateMountSystem,
} from './MountSystem.8fe8c353.js';
import {
  launchParabolicOrdnance,
  updateOrdnancesAndExplosions,
  isExplosiveRangedEnemy,
  getEnemyOrdnanceKind,
} from './ExplosionAndRangedSystem.3f7ba1cb.js';
import { getElevationPxAt } from '../render3d/MountainPeaks3D.f542cc07.js';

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
      ignoreSelector: 'button, a, input, .action-pad, .hud-top, .free-roam-bar, .overlay-backdrop:not(.hidden), .drama-theater:not(.hidden), .cinema-choice-backdrop:not(.hidden), .finale-cinema-overlay:not(.hidden)',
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
    if (this._layoutSyncAcc < 0.16) return;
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
      activeMount: null,
      activeWeaponId: 'palm',
      weaponBag: ['palm'],
      hp: 165,
      maxHp: 165,
      rage: 30,
      hype: 0,
      speed: 324,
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

  interactWorld() {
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
    if (this.pickupWeapon()) return true;
    if (this._tryBuildingInteriorInteraction(true)) return true;
    if (this.hd2d?.builder?.critterManager?.tryInteractNearby?.(this, 118)) return true;
    if (this._tryNearbyBeastBlessing()) return true;
    return false;
  }

  _tryNearbyBeastBlessing() {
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

  _tryBuildingInteriorInteraction(manual = false) {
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

  onEnterOrExitBuilding(buildingSpec) {
    this.insideBuilding = buildingSpec || null;
    if (buildingSpec) {
      this.audio?.playChoiceConfirm();
      const title = buildingSpec.sign || '室内空间';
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

  cycleFreeRoamSpot() {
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
          label: pl.helipad ? '财阀天台停机坪' : '404末班地铁月台',
          x: pl.x + pl.w * 0.45,
          y: pl.y + pl.h * 0.55,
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
    this.player.elevationPx = 0;
    if (target.enterSpec && mfi) {
      if (this.player.activeMount) togglePlayerMount(this);
      const { spawnX, spawnY } = mfi.enterBuilding(target.enterSpec, this._sceneBaseId(), target.x, target.y);
      this.player.x = spawnX;
      this.player.y = spawnY;
      this.onEnterOrExitBuilding(target.enterSpec);
    } else {
      this._resolveObstacleCollisions(this.player);
    }
    this.effects.push({ kind: 'shockwave', x: target.x, y: target.y, radius: 110, color: '#34D399', life: 0.36, maxLife: 0.36 });
    this.callbacks.onActBanner?.('自由漫游 · 瞬移打卡', target.label);
  }

  startFreeExplore(episode, opts = {}) {
    this.freeRoamMode = true;
    this.insideBuilding = null;
    this._roamSpotIdx = 0;
    this._loreCooldowns.clear();
    this._lastKillerName = '';
    this.episode = episode;
    this.actIndex = 0;
    this.waveStageIndex = 0;
    this.elapsed = 0;
    this.routeScores = { righteous: 0, dark: 0, meme: 0 };
    this.chosenGoldfingers = ['自由漫游模式'];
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

    this.dragCtrl.reset();
    this.scene.clearDecals();
    this._worldBuildSeq += 1;
    this.weatherSurface.reset(this._sceneBaseId());

    this.player = this._makeFreshPlayer(episode.weaponKit);
    this.player.rage = 100;
    this.player.speed = 348;
    this._rebuildPhysicalWorld(0);

    const bp = this.scene.activeBlueprint;
    const spawn = bp?.districts?.[0]?.spawn || { x: 660, y: 520 };
    this.ordnances = [];
    this.explosions3D = [];
    this.director.skip();
    this.choiceDirector.cancelImmediate();
    this.finaleDirector.cancelImmediate();
    this.player.x = spawn.x;
    this.player.y = spawn.y;
    this._resolveObstacleCollisions(this.player);
    initPlayerWeaponArsenal(this, this._sceneBaseId());
    initWorldMounts(this, this._sceneBaseId());

    const weatherMap = {
      ep01_dragon_king: { surface: 'clear', fx: 'petals', label: '晚霞漫游' },
      ep02_cultivation_sys: { surface: 'clear', fx: 'petals', label: '灵雾仙境' },
      ep03_rule_horror: { surface: 'clear', fx: 'blood_mist', label: '午夜迷雾' },
    };
    this.currentWeather = weatherMap[this._sceneBaseId()] || { surface: 'clear', fx: 'none', label: '自由漫游' };

    this.running = true;
    this.paused = false;
    this.modalPaused = false;
    this.callbacks.onRuleChange?.(null);

    const worldTitle = bp?.worldId === 'world_xianxia_sect'
      ? '青云九霄仙宗'
      : bp?.worldId === 'world_horror_404'
        ? '404 午夜怪谈社区'
        : '江城繁华商业街区';

    if (opts.useGtaEntrance) {
      this.finaleDirector.beginGtaDescent({
        targetX: this.player.x,
        targetY: this.player.y,
        districtLabel: bp?.districts?.[0]?.name || worldTitle,
        heroName: this.heroDna?.codename || '主演',
        onComplete: () => {
          this.callbacks.onActBanner?.(
            `自由漫游 · ${worldTitle}`,
            '五大街区无缝连通 · 所有 3D 建筑均可直接推门走入室内探索！'
          );
        },
      });
    } else {
      this.sceneTransition.play('iris', {
        duration: 0.45,
        color: '#090D16',
        accent: '#34D399',
        accent2: episode.themeColor || '#FACC15',
      });
      this.callbacks.onActBanner?.(
        `自由漫游 · ${worldTitle}`,
        '五大街区无缝连通 · 所有 3D 建筑均可直接推门走入室内探索！'
      );
    }

    this._layoutSyncAcc = 1.0;
    this._syncSafeAreaAndHudMetrics(0.2);
    this._emitHud();

    this.lastTs = performance.now();
    cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  _presentCinematicBranchChoice(choiceSpec, onResolved) {
    if (!choiceSpec) {
      onResolved?.(null);
      return;
    }
    this.modalPaused = false;
    this.choiceDirector.beginChoice({
      mode: 'branch',
      count: choiceSpec.options?.length || 2,
      defaultColor: this.episode?.themeColor || '#FACC15',
    });
    this.callbacks.onBranchChoice?.(choiceSpec, (opt, color) => {
      this.choiceDirector.confirmChoice({
        color: color || this.episode?.themeColor || '#FACC15',
        onComplete: () => {
          this._applyBranchOption(opt);
          onResolved?.(opt);
        },
      });
    }, this.choiceDirector);
  }

  _presentCinematicGoldfingerChoice(cards, onResolved) {
    this.modalPaused = false;
    this.choiceDirector.beginChoice({
      mode: 'goldfinger',
      count: cards?.length || 3,
      defaultColor: cards?.[0]?.color || '#22D3EE',
    });
    this.callbacks.onGoldfingerPick?.(cards, (card) => {
      this.choiceDirector.confirmChoice({
        color: card?.color || '#22D3EE',
        onComplete: () => {
          card.apply(this.player);
          this.chosenGoldfingers.push(card.name);
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 40);
          onResolved?.(card);
        },
      });
    }, this.choiceDirector);
  }

  _openFirstChoice() {
    if (!this.episode?.choice1) {
      this.modalPaused = false;
      if (this.episode?.hasLiveRules) this._advanceLiveRule(0);
      return;
    }
    this._presentCinematicBranchChoice(this.episode.choice1, () => {
      if (this.episode?.hasLiveRules) this._advanceLiveRule(0);
      this._startKineticCutscene({
        duration: 1.55,
        focusX: this.enemies[0]?.x || this.player.x + 220,
        focusY: this.enemies[0]?.y || this.player.y,
        zoom: 1.12,
        stamp: this.episode.acts?.[0]?.kineticStamp || 'ACTION!! 开拍反杀',
        color: this.episode.themeColor || '#FACC15',
        kind: 'act_open',
      });
    });
  }

  startEpisode(episode, opts = {}) {
    this.freeRoamMode = false;
    this.insideBuilding = null;
    this._loreCooldowns.clear();
    this._lastKillerName = '';
    this.episode = episode;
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
    this.camZoom = 1.0;
    this.dragCtrl.reset();
    this.scene.clearDecals();
    this._worldBuildSeq += 1;
    this.weatherSurface.reset(this._sceneBaseId());

    this.stats = { kills: 0, parries: 0, maxCombo: 0, ultsUsed: 0, rulesObeyed: 0 };
    this.combo = 0;
    this.comboTimer = 0;
    this.finaleTimer = 0;
    this.endingResult = null;
    this.bossDefeated = false;
    this.activeRule = null;
    this.ruleIndex = 0;
    this.ruleTimer = 0;
    this.standStillTimer = 0;

    this.player = this._makeFreshPlayer(episode.weaponKit);
    this._rebuildPhysicalWorld(0);
    this.ordnances = [];
    this.explosions3D = [];
    this.director.skip();
    this.choiceDirector.cancelImmediate();
    this.finaleDirector.cancelImmediate();
    const z0 = this.zones[0] || { x: 660, y: 520 };
    this.player.x = clamp(z0.x - 120, 120, this.scene.worldW - 120);
    this.player.y = clamp(z0.y, 160, this.scene.worldH - 160);
    this._resolveObstacleCollisions(this.player);
    initPlayerWeaponArsenal(this, this._sceneBaseId());
    initWorldMounts(this, this._sceneBaseId());

    this.camX = clamp(this.player.x - (this.viewW || 800) * 0.5, 0, Math.max(0, this.scene.worldW - (this.viewW || 800)));
    this.camY = clamp(this.player.y - (this.viewH || 600) * 0.5, 0, Math.max(0, this.scene.worldH - (this.viewH || 600)));

    this._enterAct(0, { initial: true, suppressBanner: Boolean(opts.useGtaEntrance) });

    this.running = true;
    this.paused = false;
    this.modalPaused = false;

    this.callbacks.onRuleChange?.(null);

    const beginEpisodeOpening = () => {
      if (episode.skitBeats?.length && this.callbacks.onStartSkit) {
        this.skitTimer = 0;
        this.modalPaused = false;
        this.director.playScene({
          lines: episode.skitBeats.map((b) => ({
            speaker: b.speaker,
            text: b.text,
            side: b.side,
            portrait: b.sprite || '',
          })),
          header: `${episode.num} · ${episode.title}`,
        });
        this.callbacks.onStartSkit(episode, () => {
          this.director.skip();
          this._openFirstChoice();
        });
      } else if (episode.openingSkit) {
        this.skitTimer = 2.2;
        this.skitPhase = 0;
        this._triggerOpeningSkitVisuals();
      } else {
        this.skitTimer = 0;
        this._openFirstChoice();
      }
    };

    if (opts.useGtaEntrance) {
      this.skitTimer = 0;
      this.finaleDirector.beginGtaDescent({
        targetX: this.player.x,
        targetY: this.player.y,
        districtLabel: z0?.name || `${episode.num} · ${episode.title}`,
        heroName: this.heroDna?.codename || '主演',
        onComplete: beginEpisodeOpening,
      });
    } else {
      this.sceneTransition.play('iris', {
        duration: 0.48,
        color: '#090D16',
        accent: episode.themeColor || '#FACC15',
        accent2: episode.accentColor || '#22D3EE',
      });
      beginEpisodeOpening();
    }

    this._layoutSyncAcc = 1.0;
    this._syncSafeAreaAndHudMetrics(0.2);
    this._emitHud();

    this.lastTs = performance.now();
    cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  _rebuildPhysicalWorld(actIdx) {
    const world = this.scene.buildEpisodeWorld(this.episode?.id || this._sceneBaseId(), actIdx, this._sceneBaseId());
    this.zones = world.zones || [
      { name: '一区 · 前哨街区', x: 660, y: 520 },
      { name: '二区 · 中央街口', x: 1920, y: 1120 },
      { name: '三区 · 终极广场', x: 2980, y: 520 },
    ];
    this.obstacles = world.obstacles;
    this.lights = world.lights;
    this.props = world.props || [];
    this.pedestrians = world.pedestrians || [];
  }

  _enterAct(actIdx, opts = {}) {
    this.actIndex = actIdx;
    this.waveStageIndex = 0;
    const act = this.episode.acts[actIdx];
    if (!act) return;
    this.currentWeather = act.weather || { surface: 'clear', fx: 'none', label: '片场实景' };
    this._resolveObstacleCollisions(this.player);
    this._spawnActWave(actIdx, 0);
    const zone = this.zones[Math.min(actIdx, this.zones.length - 1)];
    if (!opts.suppressBanner) {
      this.callbacks.onActBanner?.(act.name, act.sub || (zone ? `前往 ${zone.name}` : ''));
      if (act.bannerLine) {
        this.callbacks.onSubtitle?.(act.name, act.bannerLine, this.episode.themeColor, 3400);
      }
    }

    if (!opts.initial && actIdx > 0) {
      const focal = this.enemies.find((e) => e.isBoss) || this.enemies.find((e) => e.isElite) || this.enemies[0];
      const fx = focal ? focal.x : (zone?.x || this.player.x + 260);
      const fy = focal ? focal.y : (zone?.y || this.player.y);
      this._startKineticCutscene({
        duration: focal?.isBoss ? 2.6 : 2.1,
        focusX: fx,
        focusY: fy,
        zoom: focal?.isBoss ? 1.15 : 1.1,
        stamp: act.kineticStamp || (focal?.isBoss ? 'BOSS 降临!!' : '二幕高能转折!!'),
        quote: act.kineticQuote || act.bannerLine || '',
        speaker: focal?.name || focal?.eliteName || act.name,
        color: focal?.color || this.episode.themeColor || '#FACC15',
        kind: focal?.isBoss ? 'boss_entrance' : 'act_twist',
        actor: focal || null,
      });
    }
  }

  _startKineticCutscene(cfg) {
    this.cutscene = {
      timer: cfg.duration || 2.0,
      maxDuration: cfg.duration || 2.0,
      focusX: cfg.focusX ?? this.player.x,
      focusY: cfg.focusY ?? this.player.y,
      zoom: cfg.zoom || 1.12,
      stamp: cfg.stamp || '',
      quote: cfg.quote || '',
      speaker: cfg.speaker || '',
      color: cfg.color || this.episode?.themeColor || '#FACC15',
      kind: cfg.kind || 'act_twist',
      actor: cfg.actor || null,
      safeTop: this.safeInsets?.top || 12,
      beatFired: false,
      beat2Fired: false,
    };
    this.player.invuln = Math.max(this.player.invuln, (cfg.duration || 2.0) + 0.5);
    this.shake.add(0.42);
    this.audio?.playChoiceConfirm();
    if (cfg.quote) {
      this.callbacks.onSubtitle?.(cfg.speaker || '片场高能', cfg.quote, cfg.color, Math.round((cfg.duration || 2.0) * 1000));
    }
  }

  _stepKineticCutscene(dt, rawDt, wind) {
    const cs = this.cutscene;
    if (!cs) return;
    cs.timer -= rawDt;
    const progress = 1 - Math.max(0, cs.timer / Math.max(0.01, cs.maxDuration));

    if (!cs.beatFired && progress >= 0.16) {
      cs.beatFired = true;
      const ax = cs.actor?.x ?? cs.focusX;
      const ay = cs.actor?.y ?? cs.focusY;
      this.shake.add(cs.kind === 'boss_entrance' ? 0.82 : 0.52);
      this.screenFx.trigger(cs.kind === 'boss_entrance' ? 'damage' : 'fever');
      this.effects.push({ kind: 'shockwave', x: ax, y: ay, radius: cs.kind === 'boss_entrance' ? 220 : 155, color: cs.color, life: 0.55, maxLife: 0.55 });
      this.effects.push({ kind: 'lightning', x: ax, y: ay, radius: 130, color: cs.color, life: 0.52, maxLife: 0.52 });
      this._spawnBurstParticles(ax, ay - 20, cs.color, 20);
      if (cs.actor) {
        if (cs.actor.isBoss) cs.actor.rig?.triggerBossAttack(1, 1, 0.65);
        else cs.actor.rig?.triggerWeaponCombo(2, 0.55);
        if (cs.quote) this.addBubble(cs.actor, cs.quote, 2.4, cs.color);
      }
      this.audio?.playSlap(2);
    }

    if (!cs.beat2Fired && progress >= 0.55) {
      cs.beat2Fired = true;
      const p = this.player;
      p.facing = (cs.focusX >= p.x) ? 1 : -1;
      const ang = Math.atan2(cs.focusY - p.y, cs.focusX - p.x);
      p.rig?.triggerWeaponCombo(2, 0.45);
      this.effects.push({
        kind: 'crescent_slash',
        x: p.x + Math.cos(ang) * 20,
        y: p.y - 18 + Math.sin(ang) * 14,
        angle: ang,
        radius: 108,
        arcSpan: 2.5,
        thickness: 26,
        flip: false,
        color: this.episode?.themeColor || '#FACC15',
        coreColor: '#FFFFFF',
        life: 0.34,
        maxLife: 0.34,
      });
      this.floatTexts.push({
        x: cs.focusX,
        y: cs.focusY - 64,
        text: cs.stamp || '高能开战!!',
        color: cs.color,
        scale: 1.48,
        life: 1.2,
        maxLife: 1.2,
      });
      this.audio?.playDash();
    }

    this.player.rig?.update(dt, { vx: 0, vy: 0, aimAngle: this.player.aimAngle, facing: this.player.facing, windX: wind.x, windY: wind.y });
    for (const e of this.enemies) {
      if (e.hp > 0) {
        e.rig?.update(dt, { vx: 0, vy: 0, aimAngle: Math.atan2(this.player.y - e.y, this.player.x - e.x), facing: e.facing, windX: wind.x, windY: wind.y });
      }
    }
    this._updateAmbientTimers(dt);

    if (cs.timer <= 0) {
      this.cutscene = null;
    }
  }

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

  _spawnGarmentDebris(x, y, items, fromDir = 1) {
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

  _triggerOpeningSkitVisuals() {
    const ep = this.episode;
    const skit = ep.openingSkit;
    if (!skit) return;
    const leadEnemy = this.enemies[0];
    const line1 = skit.lines?.[0];
    if (line1) {
      this.callbacks.onSubtitle?.(skit.speaker, line1.text, ep.themeColor, 2600);
      if (leadEnemy) this.addBubble(leadEnemy, line1.text, 2.5, ep.themeColor);
    }
  }

  stop() {
    this.running = false;
    this.choiceDirector?.cancelImmediate?.();
    this.finaleDirector?.cancelImmediate?.();
    cancelAnimationFrame(this.rafId);
  }

  _spawnActWave(actIdx, waveIdx) {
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
          const rx = clamp(anchorX + Math.cos(angle) * radX, 120, ARENA_W - 120);
          const ry = clamp(anchorY + Math.sin(angle) * radY, 180, ARENA_H - 140);
          const enemy = this._makeEnemy(sp.type, rx, ry, actIdx, { elite: sp.elite, eliteName: sp.eliteName });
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
      const bx = clamp(zone.x + 60, 220, ARENA_W - 220);
      const by = clamp(zone.y, 200, ARENA_H - 220);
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

  _makeEnemy(type, x, y, actIdx, opts = {}) {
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
      speed: (isRanged ? 94 : 128) * (isElite ? 1.12 : 1.0),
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

  _applyBranchOption(opt) {
    if (!opt) return;
    this.routeScores.righteous += opt.routeDelta?.righteous || 0;
    this.routeScores.dark += opt.routeDelta?.dark || 0;
    this.routeScores.meme += opt.routeDelta?.meme || 0;
    opt.effect?.(this.player);
    if (opt.quip) {
      this.addBubble(this.player, opt.quip, 1.35, this.episode.themeColor);
      this.callbacks.onSubtitle?.(this.heroDna?.codename || '主角', opt.quip, this.episode.themeColor, 2200);
    }
    this.screenFx.trigger('fever');
  }

  _advanceLiveRule(forceIdx = null) {
    if (this.freeRoamMode || !this.episode?.hasLiveRules || !this.episode.liveRules?.length) return;
    const rules = this.episode.liveRules;
    this.ruleIndex = forceIdx !== null ? forceIdx % rules.length : (this.ruleIndex + 1) % rules.length;
    this.activeRule = rules[this.ruleIndex];
    this.ruleTimer = 14.0;
    this.standStillTimer = 0;
    this.callbacks.onRuleChange?.(this.activeRule);
    this.callbacks.onSubtitle?.('404 墙面血字更新', this.activeRule.text, '#F43F5E', 3500);
  }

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

  _spawnBurstParticles(x, y, color, count = 10) {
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

  _damageEnemy(e, rawDmg, { isCrit = false, knockForce = 120, fromX = 0, fromY = 0, word = null, poiseDmg = 18 } = {}) {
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
          const sx = clamp(e.x + Math.cos(a) * 145, 90, ARENA_W - 90);
          const sy = clamp(e.y + Math.sin(a) * 120, 180, ARENA_H - 90);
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

  _damagePlayer(dmg, sourceEnemy = null) {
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

  _triggerRuleViolation(msg) {
    if (this.freeRoamMode || this.ruleViolationCd > 0 || this.choiceDirector?.isActive?.() || this.finaleDirector?.isActive?.()) return;
    this.ruleViolationCd = 1.4;
    const dmg = this.player.ruleMaster ? 6 : 12;
    this.audio?.playRuleViolation();
    this.screenFx.trigger('damage');
    this.shake.add(0.45);
    this.player.hp = Math.max(1, this.player.hp - dmg);
    this.addBubble(this.player, msg, 2.2, '#F43F5E');
    this.floatTexts.push({ x: this.player.x, y: this.player.y - 38, text: `违规 -${dmg}`, color: '#F43F5E', scale: 1.25, life: 0.9, maxLife: 0.9 });
  }

  addBubble(target, text, duration = 2.6, color = '#FACC15') {
    this.bubbles = this.bubbles.filter((b) => b.target !== target);
    this.bubbles.push({ target, text, life: duration, maxLife: duration, color });
  }

  _resolveEnding(victory) {
    if (!victory) {
      return {
        id: 'ng_retake',
        type: '剧组 NG 结局',
        title: 'NG 重拍 · 差点就反杀了',
        desc: '反派这集太猖狂，导演喊卡！抓准红光 ! 按防反键触发子弹时间反杀，再拍一条！',
        badge: 'NG 重拍',
      };
    }
    const { righteous, dark, meme } = this.routeScores;
    if (meme >= 3) return this.episode.endings.meme;
    if (dark > righteous) return this.episode.endings.dark;
    return this.episode.endings.righteous;
  }

  _beginFinale(victory, extra = {}) {
    if (this.freeRoamMode || this.finaleTimer > 0 || this.finaleDirector?.isFinaleActive?.()) return;
    const ending = this._resolveEnding(victory);
    this.cutscene = null;
    this.enemyProjectiles = [];
    this.ordnances = [];
    this.bossHazards = [];
    this.finaleTimer = 99.0;
    this.endingResult = {
      victory,
      episode: this.episode,
      ending,
      hype: Math.round(this.player.hype),
      kills: this.stats.kills,
      parries: this.stats.parries,
      maxCombo: this.stats.maxCombo,
      ultsUsed: this.stats.ultsUsed,
      elapsed: this.elapsed,
      goldfingers: this.chosenGoldfingers.slice(),
    };

    const finishToResult = () => {
      if (!this.endingResult) return;
      const res = this.endingResult;
      this.endingResult = null;
      this.finaleTimer = 0;
      this.running = false;
      res.snapshotCanvas = this.canvas;
      this.callbacks.onEpisodeComplete?.(res);
    };

    if (victory) {
      const bossRef = extra.boss || this.enemies.find((en) => en.isBoss) || this.enemies.find((en) => en.isElite) || null;
      this.finaleDirector.beginBossVictoryFinale({
        boss: bossRef,
        ending,
        onComplete: finishToResult,
      });
    } else {
      this.finaleDirector.beginPlayerDefeatFinale({
        killerName: extra.killerName || this._lastKillerName || '',
        onComplete: finishToResult,
      });
    }
  }

  _pickGoldfingerCards() {
    const pool = this.episode.goldfingerPool.map((id) => GOLDFINGER_CARDS[id]).filter(Boolean);
    return pool.sort(() => Math.random() - 0.5).slice(0, 3);
  }

  _checkActProgress() {
    if (
      this.freeRoamMode
      || this.finaleTimer > 0
      || this.modalPaused
      || this.skitTimer > 0
      || this.cutscene
      || this.director?.isActive?.()
      || this.choiceDirector?.isActive?.()
      || this.finaleDirector?.isActive?.()
    ) return;
    const aliveEnemies = this.enemies.filter((e) => e.hp > 0);
    if (aliveEnemies.length > 0) return;

    const act = this.episode.acts[this.actIndex];
    if (act?.waveStages && this.waveStageIndex + 1 < act.waveStages.length) {
      this.waveStageIndex += 1;
      this._spawnActWave(this.actIndex, this.waveStageIndex);
      return;
    }

    const totalActs = this.episode?.acts?.length || 1;
    if (this.actIndex + 1 >= totalActs) {
      this.player.hype += Math.round(420 * this.player.hypeMult);
      this._beginFinale(true);
      return;
    }

    if (this.actIndex === 0) {
      this._presentCinematicGoldfingerChoice(this._pickGoldfingerCards(), () => {
        if (this.episode.choice2) {
          this._presentCinematicBranchChoice(this.episode.choice2, () => {
            this._enterAct(1);
          });
        } else {
          this._enterAct(1);
        }
      });
    } else if (this.actIndex === 1) {
      this._presentCinematicGoldfingerChoice(this._pickGoldfingerCards(), () => {
        this._enterAct(2);
      });
    }
  }

  _loop(ts) {
    if (!this.running) return;
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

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
    this._emitHud();
    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  _update(dt, rawDt) {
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
      p.vx = p.dashDirX * 680;
      p.vy = p.dashDirY * 680;
      this.afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.2, maxLife: 0.2 });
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
      const petBoost = 1 + Math.min(2, p.companionCount || 0) * 0.05;
      const mountBase = p.activeMount
        ? (p.mountSprinting ? (p.activeMount.sprintSpeed || p.activeMount.speed * 1.24) : p.activeMount.speed)
        : p.speed;
      const moveSpd = mountBase * petBoost;
      if (len > 0.05) {
        const dirX = mx / len;
        const dirY = my / len;
        const targetVx = dirX * moveSpd;
        const targetVy = dirY * moveSpd;
        const curSpd = Math.hypot(p.vx || 0, p.vy || 0);
        const reversing = curSpd > 145 && ((p.vx * dirX + p.vy * dirY) / curSpd) < -0.35;
        if (reversing && (p.turnSquashTimer || 0) <= 0.02) {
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
        const accelRate = reversing ? 42 : 26;
        const alpha = 1 - Math.exp(-dt * accelRate);
        p.vx += (targetVx - p.vx) * alpha;
        p.vy += (targetVy - p.vy) * alpha;
        p.aimAngle = Math.atan2(dirY, dirX);
        if (Math.abs(targetVx) > 10) p.facing = targetVx > 0 ? 1 : -1;
        p.animTime += dt * 1.78;
        if (!p.activeMount && !this.insideBuilding) {
          p.stepDustTimer = (p.stepDustTimer || 0) - dt;
          if (p.stepDustTimer <= 0 && curSpd > 180) {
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

    if (this._doorExitCooldown > 0) this._doorExitCooldown = Math.max(0, this._doorExitCooldown - dt);
    const mfi = this.hd2d?.builder?.multiFloorInterior;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (mfi?.isActive?.()) {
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
      updateWeaponDropsAndRandomEvents(this, dt);
      updateOrdnancesAndExplosions(this, dt);
      this.currentDistrictName = this.scene.getDistrictNameAt(p.x, p.y);

      // Animal-Crossing doorway threshold entry into spacious Multi-Floor Interior!
      if ((this._doorExitCooldown || 0) <= 0 && mfi && this.hd2d?.builder?.buildingManager) {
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

    if (!this.freeRoamMode && this.autoAttack && p.attackCd <= 0 && p.dashTimer <= 0 && this.activeRule?.checkKind !== 'forbid_attack') {
      const kit = this.episode?.weaponKit || 'dragon_slap';
      const engageRange = kit === 'cultivation_sword' ? 320 : kit === 'horror_exorcist' ? 255 : 178;
      for (const e of this.enemies) {
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= engageRange + e.radius) {
          this.triggerAttack({ isAuto: true });
          break;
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
        const moveSpeed = e.speed * (e.slowTimer > 0 ? 0.45 : 1.0);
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
      if (b.life <= 0 || b.x < 20 || b.x > ARENA_W - 20 || b.y < 20 || b.y > ARENA_H - 20) {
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

  _checkWorldProximityLore(dt) {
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

  _updateAmbientTimers(dt) {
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

  _render(rawDt = 0.016) {
    renderDramaFrame(this, rawDt);
  }

  _emitHud() {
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
}
