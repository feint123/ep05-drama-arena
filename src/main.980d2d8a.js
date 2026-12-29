import {
  BiliToySDK,
  bindAutoPause,
  injectSafeAreaStyles,
  injectUiMotionStyles,
  animateOverlayOpen,
  loadOrCreatePlayerHero,
  rerollPlayerHero,
  renderHeroPortraitDataUrl,
  mountResultShareBar,
  createEngagementGate,
} from '../engine/index.bac09bba.js';
import {
  DRAMA_SERIES,
  EPISODES,
  getSeriesById,
  getEpisodeById,
  getNextEpisode,
} from './data/episodes.d4a69171.js';
import { DramaAudio } from './audio/DramaAudio.43d3d3e0.js';
import { DramaEngine } from './game/DramaEngine.bb40b641.js';
import { LobbyStage3D } from './render3d/LobbyStage3D.a35c3761.js';
import { svgIcon } from './ui/SvgIcons.023c6175.js';
import { createEndingProgressStore } from './ui/EndingProgressStore.cde2c512.js';
import { createSkitTheaterController } from './ui/SkitTheaterController.d3cc9c72.js';
import { createCinemaAndChoiceUi } from './ui/CinemaAndChoiceUi.c8a06601.js';
import { createHudController } from './ui/HudController.fa5d766b.js';
import { createBlueprintAndRankModal } from './ui/BlueprintAndRankModal.15edd339.js';
import { getShanghaiPackReadiness } from './render3d/models/BlenderShanghaiLandmarks3D.12ba2820.js';

const sdk = new BiliToySDK({ gameId: 'ep05-drama-arena', linkedVideos: [], authorMid: '' });
injectSafeAreaStyles();
injectUiMotionStyles();
sdk.bindSafeArea();

const audio = new DramaAudio();
const progressStore = createEndingProgressStore(sdk);

// Core Canvas & Lobby / Modal DOM References
const canvas = document.getElementById('gameCanvas');
const startOverlay = document.getElementById('startOverlay');
const lobbyPortalFlash = document.getElementById('lobbyPortalFlash');
const lobbyBrandIcon = document.getElementById('lobbyBrandIcon');
const lobbySoundBtn = document.getElementById('lobbySoundBtn');
const lobbyRerollBtn = document.getElementById('lobbyRerollBtn');
const lobbyBlueprintBtn = document.getElementById('lobbyBlueprintBtn');
const lobbyRankBtn = document.getElementById('lobbyRankBtn');
const lobbyCodexBtn = document.getElementById('lobbyCodexBtn');
const lobbyHeroAvatar = document.getElementById('lobbyHeroAvatar');
const lobbyHeroName = document.getElementById('lobbyHeroName');
const lobbyHeroSeed = document.getElementById('lobbyHeroSeed');
const lobbySeriesQuote = document.getElementById('lobbySeriesQuote');
const lobbyWeaponTag = document.getElementById('lobbyWeaponTag');
const lobbySeriesTabs = document.getElementById('lobbySeriesTabs');
const lobbyEpisodeDeck = document.getElementById('lobbyEpisodeDeck');
const lobbyFreeRoamBtn = document.getElementById('lobbyFreeRoamBtn');
const lobbyPlayNowBtn = document.getElementById('lobbyPlayNowBtn');

const pauseOverlay = document.getElementById('pauseOverlay');
const resultOverlay = document.getElementById('resultOverlay');
const nextEpBtn = document.getElementById('nextEpBtn');
const codexOverlay = document.getElementById('codexOverlay');
const closeCodexBtn = document.getElementById('closeCodexBtn');

// Static Lobby & Modal SVG Icons
closeCodexBtn.innerHTML = svgIcon('close');
lobbyBrandIcon.innerHTML = svgIcon('clapper');
document.getElementById('freeExplorePauseBtn').innerHTML = `${svgIcon('compass')} 自由漫游本世界（全建筑可进）`;
document.getElementById('codexHeading').innerHTML = `${svgIcon('trophy')} 三部爆款短剧 · 全 15 集杀青图鉴`;

let heroDna = loadOrCreatePlayerHero('toy_ep05_hero_seed_v1');
let heroPortraitUrl = renderHeroPortraitDataUrl(heroDna, 96);

let premiumUnlocked = false;
let selectedSeriesId = DRAMA_SERIES[0].id;
let activeEpisodeId = DRAMA_SERIES[0].episodes[0].id;
let shareBarHandle = null;

const cinemaUi = createCinemaAndChoiceUi({
  getHeroPortraitUrl: () => heroPortraitUrl,
});

const hudUi = createHudController({
  getSelectedSeriesId: () => selectedSeriesId,
});

let engine = null;

const theaterUi = createSkitTheaterController({
  audio,
  getEngine: () => engine,
  getHeroDna: () => heroDna,
  getHeroPortraitUrl: () => heroPortraitUrl,
});

const seriesGate = createEngagementGate({
  sdk,
  rewardId: 'ep05_series_finale_pass',
  rewardTitle: '解锁全部短剧 第 4~5 集高能大结局',
  rewardDesc: '每部短剧前 3 集永久免费！关注或一键三连，立刻解锁全部 3 部爆款短剧的第 4 集高潮与第 5 集 BOSS 大结局。',
  requirement: 'follow_or_triple',
  onUnlock: () => {
    premiumUnlocked = true;
    renderLobby3DUi();
  },
});
seriesGate.verify({ force: false }).then((r) => {
  premiumUnlocked = Boolean(r?.unlocked);
  renderLobby3DUi();
});

let blueprintRankModal = null;

engine = new DramaEngine(canvas, {
  audio,
  heroDna,
  onStartSkit: theaterUi.startSkitTheater,
  onActBanner: cinemaUi.showActBanner,
  onSubtitle: cinemaUi.showDramaSubtitle,
  onCutin: cinemaUi.showDramaCutin,
  onCinemaOverlay: cinemaUi.handleCinemaOverlay,
  onRuleChange: cinemaUi.handleRuleChange,
  onBranchChoice: cinemaUi.showBranchChoice,
  onGoldfingerPick: cinemaUi.showGoldfingerPick,
  onHudUpdate: hudUi.updateHud,
  onOpenBlueprintModal: (tab = 'blueprint') => blueprintRankModal?.toggle(tab),
  onEpisodeComplete: (res) => showResultScreen(res),
});

engine.buildingDestruction?.attachSdk(sdk);
blueprintRankModal = createBlueprintAndRankModal({
  getEngine: () => engine,
  sdk,
  audio,
  onStateChanged: () => {
    if (!startOverlay.classList.contains('hidden')) renderLobby3DUi();
    engine?._emitHud?.();
  },
});
engine.buildingDestruction?.syncLeaderboards();

cinemaUi.bindFinaleSkip(() => {
  engine?.finaleDirector?.skipIfAllowed?.();
});

// ==================== V32 God's-Eye Diorama Soundstage + GTA5 Satellite Switch Controller ====================
const lobbyStage3D = new LobbyStage3D(engine.hd2d, {
  audio,
  seriesList: DRAMA_SERIES,
  selectedSeriesId,
  heroDna,
  onGtaStep: cinemaUi.handleCinemaOverlay,
  onLaunchReady: (payloadId, mode = 'episode') => {
    startOverlay.classList.remove('is-gta-launching');
    lobbyPortalFlash.classList.remove('is-active');
    if (mode === 'freeroam') {
      launchFreeExplore(payloadId, { useGtaEntrance: true });
    } else {
      launchEpisode(payloadId, { useGtaEntrance: true });
    }
  },
});

function triggerPortalDiveToEpisode(epId) {
  audio.unlock();
  audio.playClapperSlam?.();
  audio.playDiscInsert();
  const ep = getEpisodeById(epId);
  startOverlay.classList.add('is-gta-launching');
  lobbyStage3D.startGtaLaunch(epId, {
    mode: 'episode',
    district: ep ? `${ep.num} · ${ep.title}` : '3D 实景片场',
    heroName: heroDna?.codename || '主演',
  });
}

function triggerGtaDiveToFreeRoam(seriesId = selectedSeriesId) {
  audio.unlock();
  audio.playClapperSlam?.();
  const s = getSeriesById(seriesId) || DRAMA_SERIES[0];
  startOverlay.classList.add('is-gta-launching');
  lobbyStage3D.startGtaLaunch(s.id, {
    mode: 'freeroam',
    district: `自由漫游 · ${s.title}`,
    heroName: heroDna?.codename || '主演',
  });
}

function renderLobby3DUi() {
  const activeSeries = getSeriesById(selectedSeriesId) || DRAMA_SERIES[0];
  const totalGot = progressStore.getTotalUnlockedCount();
  const totalMax = EPISODES.length * 3;

  const incSnap = engine?.buildingDestruction?.getHudState?.();
  const permits = incSnap?.permits ?? 0;
  lobbySoundBtn.innerHTML = audio.enabled
    ? `${svgIcon('soundOn')} 音效: 开`
    : `${svgIcon('soundOff')} 静音`;
  lobbyRerollBtn.innerHTML = `${svgIcon('reroll')} 换主演`;
  if (lobbyBlueprintBtn) {
    lobbyBlueprintBtn.classList.toggle('has-affordable', Boolean(incSnap?.canAffordAnyBlueprint));
    lobbyBlueprintBtn.innerHTML = `${svgIcon('blueprint')} 拆迁蓝图 (${permits})`;
  }
  if (lobbyRankBtn) {
    lobbyRankBtn.innerHTML = `${svgIcon('leaderboard')} 拆迁五榜`;
  }
  lobbyCodexBtn.innerHTML = `${svgIcon('trophy')} 杀青图鉴 ${totalGot}/${totalMax}`;

  lobbyHeroAvatar.src = heroPortraitUrl;
  lobbyHeroName.textContent = heroDna.codename || '像素主角';
  lobbyHeroSeed.textContent = `#${heroDna.seed}`;
  lobbySeriesQuote.textContent = activeSeries.previewQuote || '';
  lobbyWeaponTag.innerHTML = `${svgIcon('sword')} 流派装备：${activeSeries.weaponSummary}`;

  lobbyFreeRoamBtn.innerHTML = `${svgIcon('compass')} 自由漫游大世界`;
  lobbyPlayNowBtn.innerHTML = `${svgIcon('clapper')} 立即开拍 EP01`;

  // 1. Render 3D Voxel VHS Cartridge Series Tabs
  const seriesIcons = {
    series_urban_reborn: 'city',
    series_xianxia_sys: 'mountain',
    series_rule_horror: 'lantern',
  };
  lobbySeriesTabs.innerHTML = '';
  DRAMA_SERIES.forEach((s) => {
    const isSel = s.id === selectedSeriesId;
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = `series-vhs-tab ${isSel ? 'is-active' : ''}`;
    tab.style.setProperty('--series-col', s.boxColor || '#FACC15');
    tab.innerHTML = `
      <div class="vhs-tab-head">
        <span class="vhs-ch-tag">${svgIcon(seriesIcons[s.id] || 'clapper')} ${s.channel}</span>
        <span class="vhs-shelf-badge">${s.genre}</span>
      </div>
      <strong class="vhs-tab-title">《${s.title}》</strong>
      <span class="vhs-tab-sub">${s.shelfTag}</span>
    `;
    tab.addEventListener('pointerenter', () => {
      if (s.id !== selectedSeriesId) audio.playUiHover?.();
    });
    tab.addEventListener('click', () => {
      if (s.id === selectedSeriesId) return;
      audio.unlock();
      audio.playShelfSlide();
      if (!audio.bgmTimer && audio.enabled) audio.startBgm('lobby');
      selectedSeriesId = s.id;
      lobbyStage3D.setSelectedSeries(s.id);
      renderLobby3DUi();
    });
    lobbySeriesTabs.appendChild(tab);
  });

  // 2. Render 5 Mechanical 3D Laserdisc Episode Cards
  lobbyEpisodeDeck.innerHTML = '';
  (activeSeries.episodes || []).forEach((ep) => {
    const locked = !ep.free && !premiumUnlocked;
    const gotCount = progressStore.getUnlockedForEpisode(ep.id).length;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `ep-voxel-disc ${locked ? 'is-locked' : ''}`;
    card.style.setProperty('--ep-col', activeSeries.boxColor || '#FACC15');

    let pillHtml = `<span class="ep-status-pill">免费</span>`;
    if (locked) {
      pillHtml = `<span class="ep-status-pill locked">${svgIcon('lock')} 解锁</span>`;
    } else if (gotCount > 0) {
      pillHtml = `<span class="ep-status-pill cleared">${svgIcon('star')} ${gotCount}/3</span>`;
    }

    card.innerHTML = `
      <div class="ep-disc-row1">
        <span class="ep-num-tag"><i class="disc-spin-ico">${svgIcon('disc')}</i> EP0${ep.epNum}</span>
        ${pillHtml}
      </div>
      <strong class="ep-voxel-title">${ep.title}</strong>
      <div class="ep-voxel-cta">
        <span>${locked ? '关注/三连开启' : '3D实景片场'}</span>
        ${svgIcon('chevronRight')}
      </div>
    `;
    card.addEventListener('pointerenter', () => {
      audio.playUiHover?.();
      lobbyStage3D.setDiscHover(true);
    });
    card.addEventListener('pointerleave', () => {
      lobbyStage3D.setDiscHover(false);
    });
    card.addEventListener('click', () => {
      audio.unlock();
      if (locked) {
        audio.playUiClick();
        seriesGate.requireOrPrompt(() => {
          premiumUnlocked = true;
          renderLobby3DUi();
          triggerPortalDiveToEpisode(ep.id);
        });
      } else {
        triggerPortalDiveToEpisode(ep.id);
      }
    });
    lobbyEpisodeDeck.appendChild(card);
  });
}

function handleToggleSound() {
  audio.unlock();
  const on = audio.toggle();
  hudUi.setSoundIcon(on);
  renderLobby3DUi();
}

function handleRerollHero() {
  audio.unlock();
  audio.playClapperSlam?.();
  heroDna = rerollPlayerHero('toy_ep05_hero_seed_v1');
  heroPortraitUrl = renderHeroPortraitDataUrl(heroDna, 96);
  engine.setHeroDna(heroDna);
  lobbyStage3D.setHeroDna(heroDna);
  renderLobby3DUi();
}

lobbySoundBtn.addEventListener('click', handleToggleSound);
lobbyRerollBtn.addEventListener('click', handleRerollHero);
lobbyBlueprintBtn?.addEventListener('click', () => blueprintRankModal?.open('blueprint'));
lobbyRankBtn?.addEventListener('click', () => blueprintRankModal?.open('leaderboard'));
lobbyCodexBtn.addEventListener('click', () => {
  audio.unlock();
  audio.playUiClick();
  openCodex();
});
lobbyFreeRoamBtn.addEventListener('click', () => {
  triggerGtaDiveToFreeRoam(selectedSeriesId);
});
lobbyPlayNowBtn.addEventListener('click', () => {
  const s = getSeriesById(selectedSeriesId) || DRAMA_SERIES[0];
  const ep = s.episodes?.[0];
  if (ep) triggerPortalDiveToEpisode(ep.id);
});

renderLobby3DUi();
lobbyStage3D.start();

function preparePlayTransition(ep, opts) {
  hudUi.resetGoldfingers();
  cinemaUi.clearChoiceHotkeys();
  theaterUi.stopTheater(false);
  lobbyStage3D.stop();
  startOverlay.classList.remove('is-gta-launching');
  lobbyPortalFlash.classList.remove('is-active');
  if (!opts.useGtaEntrance) cinemaUi.handleCinemaOverlay(null);

  hudUi.setButtonLabels(ep.buttonLabels);
  audio.unlock();
  audio.startBgm(ep.bgmMode || 'urban');

  cinemaUi.hideAll();
  startOverlay.classList.add('hidden');
  resultOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  hudUi.showHud();
}

function launchFreeExplore(seriesIdOrEpId = selectedSeriesId, opts = {}) {
  const series = DRAMA_SERIES.find((s) => s.id === seriesIdOrEpId)
    || DRAMA_SERIES.find((s) => s.episodes.some((e) => e.id === seriesIdOrEpId))
    || DRAMA_SERIES[0];
  selectedSeriesId = series.id;
  const ep = series.episodes[0];
  activeEpisodeId = ep.id;
  preparePlayTransition(ep, opts);
  engine.startFreeExplore(ep, opts);
}

function launchEpisode(epId, opts = {}) {
  activeEpisodeId = epId;
  const ep = getEpisodeById(epId);
  selectedSeriesId = ep.seriesId;
  preparePlayTransition(ep, opts);
  engine.startEpisode(ep, opts);
}

function backToTheater() {
  cinemaUi.clearChoiceHotkeys();
  theaterUi.stopTheater(false);
  cinemaUi.handleCinemaOverlay(null);
  engine.stop();
  engine.ctx?.clearRect(0, 0, engine.viewW || 1920, engine.viewH || 1080);
  audio.startBgm('lobby');
  hudUi.hideHud();
  pauseOverlay.classList.add('hidden');
  resultOverlay.classList.add('hidden');
  cinemaUi.hideAll();
  startOverlay.classList.remove('is-gta-launching');
  lobbyStage3D.setSelectedSeries(selectedSeriesId);
  renderLobby3DUi();
  startOverlay.classList.remove('hidden');
  lobbyStage3D.start();
}

function showResultScreen(res) {
  cinemaUi.handleCinemaOverlay(null);
  hudUi.hideHud();

  if (res.victory) {
    progressStore.recordEnding(res.episode.id, res.ending.id);
    engine.buildingDestruction?.awardPermits?.(2, '');
    engine.buildingDestruction?.syncLeaderboards?.(res.hype);
  } else {
    engine.buildingDestruction?.syncLeaderboards?.(res.hype);
  }

  document.getElementById('resultTypeTag').textContent = res.ending.type;
  document.getElementById('resultBadge').textContent = res.ending.badge;
  document.getElementById('resultTitle').textContent = res.ending.title;
  document.getElementById('resultDesc').textContent = res.ending.desc;

  const curPermits = engine.buildingDestruction?.state?.permits ?? 0;
  const metricsData = [
    { label: '本集爽度', value: res.hype.toLocaleString() },
    { label: '击倒反派', value: String(res.kills) },
    { label: '完美防反', value: String(res.parries) },
    { label: res.victory ? '拆迁批文(+2)' : '最高连击', value: res.victory ? `${curPermits} 枚` : String(res.maxCombo) },
  ];
  document.getElementById('resultMetrics').innerHTML = metricsData
    .map((m) => `<div class="metric-box"><span>${m.label}</span><strong>${m.value}</strong></div>`)
    .join('');

  const nextEp = getNextEpisode(res.episode.id);
  if (nextEp) {
    const nextLocked = !nextEp.free && !premiumUnlocked;
    nextEpBtn.classList.remove('hidden');
    nextEpBtn.innerHTML = nextLocked
      ? `${svgIcon('lock')} 解锁第 ${nextEp.epNum} 集 ${svgIcon('play')}`
      : `下一集：EP0${nextEp.epNum} ${svgIcon('play')}`;
    nextEpBtn.onclick = () => {
      audio.unlock();
      if (nextLocked) {
        seriesGate.requireOrPrompt(() => {
          premiumUnlocked = true;
          launchEpisode(nextEp.id, { useGtaEntrance: true });
        });
      } else {
        audio.playDiscInsert();
        launchEpisode(nextEp.id, { useGtaEntrance: true });
      }
    };
  } else {
    nextEpBtn.classList.add('hidden');
  }

  const shareSlot = document.getElementById('resultShareSlot');
  shareSlot.innerHTML = '';
  shareBarHandle?.destroy?.();
  shareBarHandle = mountResultShareBar(shareSlot, {
    sdk,
    pixelStyle: true,
    primaryLabel: '保存杀青剧照海报',
    cardOptions: {
      gameTitle: `${res.episode.seriesTitle} · ${res.episode.num}`,
      subtitle: res.episode.title,
      rankBadge: res.ending.badge,
      theme: res.victory ? 'pixel_gold' : 'pixel',
      snapshotCanvas: res.snapshotCanvas,
      avatarDataUrl: heroPortraitUrl,
      dnaTag: `${heroDna.codename} #${heroDna.seed}`,
      quip: `达成结局【${res.ending.title}】`,
      metrics: metricsData,
      commentPrompt: '去 B站 评论区晒出你的杀青剧照，看看谁先打通全部 15 集！',
      footerNote: 'B站 Toy · 像素短剧片场 EP05 · 视频下方即点即玩',
    },
  });

  resultOverlay.classList.remove('hidden');
  animateOverlayOpen(resultOverlay);
}

function openCodex() {
  const body = document.getElementById('codexBody');
  body.innerHTML = DRAMA_SERIES.map((series) => {
    const epHtml = series.episodes.map((ep) => {
      const got = progressStore.getUnlockedForEpisode(ep.id);
      return `<div class="ending-chip ${got.length > 0 ? 'unlocked' : ''}">
        <strong>EP0${ep.epNum} · ${ep.title}</strong>
        <span>${got.length > 0 ? `已通关 (${got.length}/3 结局)` : ep.free ? '免费 · 未拍摄' : '关注/三连解锁'}</span>
      </div>`;
    }).join('');
    return `<div class="codex-group"><h4>${series.channel}《${series.title}》</h4><div class="codex-endings">${epHtml}</div></div>`;
  }).join('');
  codexOverlay.classList.remove('hidden');
  animateOverlayOpen(codexOverlay);
}

// HUD & Controls Event Bindings
const {
  freeRoamBar,
  roamSpotBtn,
  roamToStoryBtn,
  incRebuildBtn,
  incUpgradeGrid,
  incBlueprintBtn,
  incRankBtn,
  btnAutoAtk,
  btnInteract,
  btnSwitchWeapon,
  btnMount,
  btnAttack,
  btnDash,
  btnUlt,
  radarBtn,
  soundBtn,
  pauseBtn,
  bossPauseBtn,
} = hudUi.dom;

incUpgradeGrid?.querySelectorAll('[data-inc-upg]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    audio.unlock();
    engine.buildingDestruction?.buyUpgrade(btn.dataset.incUpg);
  });
});
incRebuildBtn?.addEventListener('click', (e) => {
  e.preventDefault();
  audio.unlock();
  engine.buildingDestruction?.triggerCityPrestigeRebuild();
});
incBlueprintBtn?.addEventListener('click', (e) => {
  e.preventDefault();
  blueprintRankModal?.open('blueprint');
});
incRankBtn?.addEventListener('click', (e) => {
  e.preventDefault();
  blueprintRankModal?.open('leaderboard');
});

freeRoamBar?.querySelectorAll('[data-roam-world]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playUiClick();
    launchFreeExplore(btn.dataset.roamWorld, { useGtaEntrance: true });
  });
});
roamSpotBtn?.addEventListener('click', () => {
  audio.playUiClick();
  engine.cycleFreeRoamSpot();
});
roamToStoryBtn?.addEventListener('click', () => {
  audio.playDiscInsert();
  launchEpisode(activeEpisodeId, { useGtaEntrance: true });
});

btnAutoAtk.addEventListener('click', () => {
  const next = !engine.autoAttack;
  engine.setAutoAttack(next);
  hudUi.setAutoAttackState(next);
  audio.playUiClick();
});

btnInteract?.addEventListener('click', () => {
  audio.playUiClick();
  engine.interactWorld();
});
btnSwitchWeapon?.addEventListener('click', () => {
  audio.playUiClick();
  engine.switchWeapon();
});
btnMount?.addEventListener('click', () => {
  audio.playUiClick();
  engine.toggleMount();
});
radarBtn?.addEventListener('click', () => {
  audio.playUiClick();
  engine.toggleMinimap();
});

btnAttack.addEventListener('pointerdown', (e) => { e.preventDefault(); engine.triggerAttack({ isAuto: false }); });
btnDash.addEventListener('pointerdown', (e) => { e.preventDefault(); engine.triggerDashOrParry(); });
btnUlt.addEventListener('pointerdown', (e) => { e.preventDefault(); engine.triggerUltimate(); });

closeCodexBtn.addEventListener('click', () => codexOverlay.classList.add('hidden'));
soundBtn.addEventListener('click', handleToggleSound);

function openPause() {
  engine.setPaused(true);
  pauseOverlay.classList.remove('hidden');
  animateOverlayOpen(pauseOverlay);
}
pauseBtn.addEventListener('click', openPause);
bossPauseBtn.addEventListener('click', openPause);

document.getElementById('resumeBtn').addEventListener('click', () => {
  pauseOverlay.classList.add('hidden');
  engine.setPaused(false);
});
document.getElementById('freeExplorePauseBtn')?.addEventListener('click', () => {
  launchFreeExplore(selectedSeriesId, { useGtaEntrance: true });
});
document.getElementById('restartBtn').addEventListener('click', () => launchEpisode(activeEpisodeId));
document.getElementById('homeFromPauseBtn').addEventListener('click', backToTheater);
document.getElementById('replayEpBtn').addEventListener('click', () => launchEpisode(activeEpisodeId));
document.getElementById('backTheaterBtn').addEventListener('click', backToTheater);

bindAutoPause({
  isRunning: () => engine.running,
  isPaused: () => engine.paused || engine.modalPaused || engine.choiceDirector?.isActive?.() || engine.finaleDirector?.isActive?.(),
  onPause: () => {
    engine.setPaused(true);
    pauseOverlay.classList.remove('hidden');
  },
});

// QA / Aerial Inspection Keyboard Shortcuts (Alt+1..6 aerial views, Alt+0 gameplay default, Alt+7 convenience interior, Alt+8 restaurant interior, Alt+9 cutaway test)
window.addEventListener('keydown', (e) => {
  if (!e.altKey) return;
  const dbg = window.__ep05Debug;
  if (!dbg) return;
  if (e.code === 'Digit1') { e.preventDefault(); dbg.setAerialShot('god_diorama'); }
  else if (e.code === 'Digit2') { e.preventDefault(); dbg.setAerialShot('god_topdown'); }
  else if (e.code === 'Digit3') { e.preventDefault(); dbg.setAerialShot('aerial_nanjing_shikumen'); }
  else if (e.code === 'Digit4') { e.preventDefault(); dbg.setAerialShot('aerial_yuyuan_bund'); }
  else if (e.code === 'Digit5') { e.preventDefault(); dbg.setAerialShot('aerial_pudong'); }
  else if (e.code === 'Digit6') { e.preventDefault(); dbg.setAerialShot('aerial_sports_park'); }
  else if (e.code === 'KeyB') { e.preventDefault(); dbg.setAerialShot('coastal_beach_surf'); }
  else if (e.code === 'KeyR') { e.preventDefault(); dbg.setAerialShot('roof_uv_closeup'); }
  else if (e.code === 'KeyN') {
    e.preventDefault();
    dbg.setAerialShot('gameplay_default');
    if (engine.player.activeMount) engine.toggleMount();
    engine.player.x = 2220;
    engine.player.y = 480;
    engine._resolveObstacleCollisions(engine.player);
  }
  else if (e.code === 'Digit0') { e.preventDefault(); dbg.setAerialShot('gameplay_default'); }
  else if (e.code === 'Digit9') {
    e.preventDefault();
    dbg.setAerialShot('gameplay_default');
    engine.player.x = 1678; engine.player.y = 1838;
  } else if (e.code === 'Digit7') {
    e.preventDefault();
    dbg.setAerialShot('gameplay_default');
    const b = (engine.scene?.activeBuildings || []).find((x) => x.id === 'sh_nj_n5');
    if (b) {
      if (engine.player.activeMount) engine.toggleMount();
      engine.player.x = b.x + (b.w || 256) * 0.5;
      engine.player.y = (b.y || 1892) + (b.d || 188) - 46;
      engine._resolveObstacleCollisions(engine.player);
    }
  } else if (e.code === 'Digit8') {
    e.preventDefault();
    dbg.setAerialShot('gameplay_default');
    const b = (engine.scene?.activeBuildings || []).find((x) => x.id === 'sh_nj_n3') || (engine.scene?.activeBuildings || []).find((x) => x.id === 'sh_b3') || engine.scene?.activeBuildings?.[0];
    if (engine._sceneBaseId() === 'ep01_dragon_king' && b) {
      if (engine.player.activeMount) engine.toggleMount();
      engine.player.x = b.x + (b.w || 256) * 0.5;
      engine.player.y = (b.y || 1892) + (b.d || 188) - 46;
      engine._resolveObstacleCollisions(engine.player);
    } else if (b) {
      const mfi = engine.hd2d?.builder?.multiFloorInterior;
      if (mfi) {
        if (engine.player.activeMount) engine.toggleMount();
        const { spawnX, spawnY } = mfi.enterBuilding(b, engine._sceneBaseId(), b.x + (b.w || 256) * 0.5, (b.y || 1184) + (b.d || 160) + 34);
        engine.player.x = spawnX;
        engine.player.y = spawnY;
        engine.onEnterOrExitBuilding(b);
      }
    }
  }
});

// Auto-apply optional URL `?shot=<preset>` once free-roam starts
const _initialShotParam = new URLSearchParams(window.location.search).get('shot');
if (_initialShotParam) {
  setTimeout(() => {
    window.__ep05Debug.launchFreeExplore('ep01_dragon_king', { useGtaEntrance: false });
    setTimeout(() => window.__ep05Debug.setAerialShot(_initialShotParam), 1600);
  }, 400);
}

window.__ep05Debug = {
  engine,
  audio,
  lobby: lobbyStage3D,
  launchEpisode,
  launchFreeExplore,
  triggerPortalDiveToEpisode,
  triggerGtaDiveToFreeRoam,
  backToTheater,
  stopTheater: theaterUi.stopTheater,
  selectSeries: (id) => {
    selectedSeriesId = id;
    lobbyStage3D.setSelectedSeries(id);
    renderLobby3DUi();
  },
  teleportInsideBuilding: (idx = 0) => {
    const b = engine.scene?.activeBuildings?.[idx];
    if (!b) return null;
    engine.player.x = b.x + (b.w || 320) * 0.5;
    engine.player.y = (b.y || 96) + (b.d || 192) * 0.58;
    engine._resolveObstacleCollisions(engine.player);
    return b.sign;
  },
  setAerialShot: (presetOrOpts = 'gameplay_default') => {
    const hd = engine.hd2d;
    if (!hd) return { ok: false, reason: 'no_hd2d' };
    const PRESETS = {
      god_diorama: { camX: 88, camY: 146, camZ: 288, targetX: 122, targetY: 2.0, targetZ: 82, fov: 32, hideHud: true },
      god_topdown: { camX: 120, camY: 288, camZ: 132, targetX: 120, targetY: 0, targetZ: 84, fov: 36, hideHud: true },
      aerial_nanjing_shikumen: { camX: 52, camY: 56, camZ: 142, targetX: 62, targetY: 1.5, targetZ: 80, fov: 34, hideHud: true },
      aerial_yuyuan_bund: { camX: 98, camY: 56, camZ: 178, targetX: 98, targetY: 1.5, targetZ: 112, fov: 34, hideHud: true },
      aerial_pudong: { camX: 172, camY: 68, camZ: 168, targetX: 186, targetY: 5.0, targetZ: 74, fov: 36, hideHud: true },
      aerial_sports_park: { camX: 30, camY: 36, camZ: 162, targetX: 18, targetY: 1.0, targetZ: 118, fov: 34, hideHud: true },
      coastal_beach_surf: { camX: 84, camY: 28, camZ: 46, targetX: 69, targetY: 0.5, targetZ: 8, fov: 36, hideHud: true },
      roof_uv_closeup: { camX: 48, camY: 32, camZ: 126, targetX: 48, targetY: 4.5, targetZ: 102, fov: 32, hideHud: true },
    };
    const hideEls = () => document.querySelectorAll('#hudTop, #bossHud, #seriesGameplayBar, #freeRoamBar, #actBanner, #dramaSubtitle, #incrementalDock, #mobileControls, #gameCanvas, #screenFx, .hud-top, .hud-bottom, .series-gameplay-bar, .free-roam-bar, .act-banner, .incremental-dock, .action-dock, .controls-wrap, .bottom-controls');
    if (!presetOrOpts || presetOrOpts === 'gameplay_default') {
      hd.debugCameraOverride = null;
      document.body.classList.remove('aerial-qa-hide-hud');
      hideEls().forEach((el) => { el.style.visibility = ''; });
      return { ok: true, preset: 'gameplay_default' };
    }
    const cfg = typeof presetOrOpts === 'string' ? PRESETS[presetOrOpts] : presetOrOpts;
    if (!cfg) return { ok: false, reason: 'unknown_preset' };
    hd.debugCameraOverride = {
      camX: cfg.camX, camY: cfg.camY, camZ: cfg.camZ,
      targetX: cfg.targetX, targetY: cfg.targetY, targetZ: cfg.targetZ,
      fov: cfg.fov ?? 32,
    };
    const shouldHide = cfg.hideHud !== false;
    document.body.classList.toggle('aerial-qa-hide-hud', shouldHide);
    hideEls().forEach((el) => { el.style.visibility = shouldHide ? 'hidden' : ''; });
    return { ok: true, preset: typeof presetOrOpts === 'string' ? presetOrOpts : 'custom', cfg };
  },
  getMapDiagnostics: () => {
    const hd = engine.hd2d;
    const bm = hd?.builder?.buildingManager;
    const pack = getShanghaiPackReadiness();
    const enterableCount = (bm?.buildings || []).filter((e) => e.spec?.enterable !== false).length;
    const modularFillerCount = (bm?.buildings || []).filter((e) => e.spec?.enterable === false).length;
    const cutawayCount = (bm?.buildings || []).filter((e) => e.isCutawayActive).length;
    return {
      glbReady: pack.allReady,
      pack,
      buildingCount: bm?.buildings?.length || 0,
      destructibleTargetCount: engine.buildingDestruction?.targets?.length || 0,
      incrementalHud: engine.buildingDestruction?.getHudState?.() || null,
      enterableCount,
      modularFillerCount,
      cutawayCount,
      landmarkOccluderCount: bm?.landmarkOccluders?.length || 0,
      catElevatedPathCount: bm?.catElevatedPaths?.length || 0,
      eaveBirdPerchCount: bm?.eaveBirdPerches?.length || 0,
      grassTuftCount: hd?.builder?.interactiveGrass?.tuftCount || 0,
      activeChunkCount: hd?.builder?.chunkStreamer?.activeChunkCount || 0,
      propCount: engine.props?.length || 0,
      alivePropCount: (engine.props || []).filter((p) => p.alive).length,
      critterCount: hd?.builder?.critterManager?.critters?.length || 0,
      inInterior: Boolean(hd?.builder?.multiFloorInterior?.isActive?.()),
      interiorSign: hd?.builder?.multiFloorInterior?.activeSpec?.sign || null,
      playerPos: engine.player ? { x: Math.round(engine.player.x), y: Math.round(engine.player.y) } : null,
    };
  },
};
