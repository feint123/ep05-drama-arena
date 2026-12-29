/**
 * EpisodeFlowSystem — 剧本/自由漫游启动、幕次切换、剧情分支与金手指选择、过场动画与结局结算流程
 */
import { GOLDFINGER_CARDS } from '../../data/episodes.d4a69171.js';
import { clamp } from '../PhysicsCollision.15d82c79.js';
import { initPlayerWeaponArsenal } from '../WeaponsLootAndEvents.1eb665ac.js';
import { initWorldMounts } from '../MountSystem.7391f72e.js';

export function startFreeExplore(episode, opts = {}) {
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
  this.player.speed = 236;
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
  this.seriesGameplay?.initForSession?.();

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

  const worldTitle = bp?.worldId === 'world_xianxia_peaks' || bp?.worldId === 'world_xianxia_sect'
    ? '九霄云海六大仙峰'
    : bp?.worldId === 'world_horror_404_dungeons' || bp?.worldId === 'world_horror_404'
      ? '404号午夜公寓与异度副本'
      : '云海市 · 黄金湾';

  const roamSub = bp?.worldId === 'world_xianxia_peaks'
    ? '踏上【祥云渡口】或按[E]即可腾云驾雾穿梭六大仙峰 · 采药炼丹与藏经塔悟道全开放！'
    : bp?.worldId === 'world_horror_404_dungeons'
      ? '404血光电梯每32秒自动传送（或按[E]主动选层）穿梭超市/动物园/学校/教堂四大规则副本！'
      : '黄金湾主航道与玉带河实景分割 · 星光街/黄金堤/绯云里弄/天穹星盘塔与云海金牌闪送全开放！';

  if (opts.useGtaEntrance) {
    this.finaleDirector.beginGtaDescent({
      targetX: this.player.x,
      targetY: this.player.y,
      districtLabel: bp?.districts?.[0]?.name || worldTitle,
      heroName: this.heroDna?.codename || '主演',
      onComplete: () => {
        this.callbacks.onActBanner?.(`自由漫游 · ${worldTitle}`, roamSub);
      },
    });
  } else {
    this.sceneTransition.play('iris', {
      duration: 0.45,
      color: '#090D16',
      accent: '#34D399',
      accent2: episode.themeColor || '#FACC15',
    });
    this.callbacks.onActBanner?.(`自由漫游 · ${worldTitle}`, roamSub);
  }

  this._layoutSyncAcc = 1.0;
  this._syncSafeAreaAndHudMetrics(0.2);
  this._emitHud();

  this.lastTs = performance.now();
  cancelAnimationFrame(this.rafId);
  this.rafId = requestAnimationFrame((ts) => this._loop(ts));
}

export function presentCinematicBranchChoice(choiceSpec, onResolved) {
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

export function presentCinematicGoldfingerChoice(cards, onResolved) {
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

export function openFirstChoice() {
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

export function startEpisode(episode, opts = {}) {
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
  this.seriesGameplay?.initForSession?.();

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

export function rebuildPhysicalWorld(actIdx) {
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
  this.buildingDestruction?.resetForNewWorld?.();
}

export function enterAct(actIdx, opts = {}) {
  this.actIndex = actIdx;
  this.waveStageIndex = 0;
  const act = this.episode.acts[actIdx];
  if (!act) return;
  this.currentWeather = act.weather || { surface: 'clear', fx: 'none', label: '片场实景' };
  this.seriesGameplay?.onEnterAct?.(actIdx);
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

export function startKineticCutscene(cfg) {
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

export function stepKineticCutscene(dt, rawDt, wind) {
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

export function triggerOpeningSkitVisuals() {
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

export function applyBranchOption(opt) {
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

export function advanceLiveRule(forceIdx = null) {
  if (this.freeRoamMode || !this.episode?.hasLiveRules || !this.episode.liveRules?.length) return;
  const rules = this.episode.liveRules;
  this.ruleIndex = forceIdx !== null ? forceIdx % rules.length : (this.ruleIndex + 1) % rules.length;
  this.activeRule = rules[this.ruleIndex];
  this.ruleTimer = 14.0;
  this.standStillTimer = 0;
  this.callbacks.onRuleChange?.(this.activeRule);
  this.callbacks.onSubtitle?.('404 墙面血字更新', this.activeRule.text, '#F43F5E', 3500);
}

export function resolveEnding(victory) {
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

export function beginFinale(victory, extra = {}) {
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

export function pickGoldfingerCards() {
  const pool = this.episode.goldfingerPool.map((id) => GOLDFINGER_CARDS[id]).filter(Boolean);
  return pool.sort(() => Math.random() - 0.5).slice(0, 3);
}

export function checkActProgress() {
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
