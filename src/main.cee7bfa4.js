/**
 * main.js — 【云海天穹：万层拆迁王】纯净增量物理破拆沙盒单入口主控
 *
 * 彻底移除旧版三部短剧选集、台词演出剧场、分支弹窗与杀青结算，
 * 保留唯一一键入口【立即登岛开拆】，直入 360° 黄金环岛 + 10,000 层通天金库巨塔！
 */

import {
  BiliToySDK,
  bindAutoPause,
  injectSafeAreaStyles,
  injectUiMotionStyles,
  animateOverlayOpen,
  loadOrCreatePlayerHero,
  rerollPlayerHero,
  renderHeroPortraitDataUrl,
} from '../engine/index.cd099254.js';
import { DRAMA_SERIES } from './data/episodes.d4a69171.js';
import { DramaAudio } from './audio/DramaAudio.ccaba3ce.js';
import { DramaEngine } from './game/DramaEngine.79cd0441.js';
import { LobbyStage3D } from './render3d/LobbyStage3D.1cde8dd4.js';
import { svgIcon, svgItemScene } from './ui/SvgIcons.ea8ef4e8.js';
import { createCinemaAndChoiceUi } from './ui/CinemaAndChoiceUi.7e372344.js';
import { createHudController, fmtCompactGold } from './ui/HudController.f24efc38.js';
import { createBlueprintAndRankModal } from './ui/BlueprintAndRankModal.b163e63b.js';
import { getShanghaiPackReadiness } from './render3d/models/BlenderShanghaiLandmarks3D.75f71b85.js';

const sdk = new BiliToySDK({ gameId: 'ep05-drama-arena', linkedVideos: [], authorMid: '' });
injectSafeAreaStyles();
injectUiMotionStyles();
sdk.bindSafeArea();

const audio = new DramaAudio();

const canvas = document.getElementById('gameCanvas');
const startOverlay = document.getElementById('startOverlay');
const lobbyPortalFlash = document.getElementById('lobbyPortalFlash');
const lobbyBrandIcon = document.getElementById('lobbyBrandIcon');
const lobbySoundBtn = document.getElementById('lobbySoundBtn');
const lobbyRerollBtn = document.getElementById('lobbyRerollBtn');
const lobbyBlueprintBtn = document.getElementById('lobbyBlueprintBtn');
const lobbyRankBtn = document.getElementById('lobbyRankBtn');
const lobbyHeroAvatar = document.getElementById('lobbyHeroAvatar');
const lobbyHeroName = document.getElementById('lobbyHeroName');
const lobbyHeroSeed = document.getElementById('lobbyHeroSeed');
const lobbyProgressTag = document.getElementById('lobbyProgressTag');
const lobbyStartBtn = document.getElementById('lobbyStartBtn');

const pauseOverlay = document.getElementById('pauseOverlay');
const openBpFromPauseBtn = document.getElementById('openBpFromPauseBtn');

if (lobbyBrandIcon) lobbyBrandIcon.innerHTML = svgItemScene('power');
if (openBpFromPauseBtn) openBpFromPauseBtn.innerHTML = `${svgIcon('blueprint')} 拆迁蓝图科技与五榜`;

let heroDna = loadOrCreatePlayerHero('toy_ep05_hero_seed_v1');
let heroPortraitUrl = renderHeroPortraitDataUrl(heroDna, 96);

const cinemaUi = createCinemaAndChoiceUi();
const hudUi = createHudController();

let blueprintRankModal = null;

const engine = new DramaEngine(canvas, {
  audio,
  heroDna,
  onActBanner: cinemaUi.showActBanner,
  onCinemaOverlay: cinemaUi.handleCinemaOverlay,
  onHudUpdate: hudUi.updateHud,
  onOpenBlueprintModal: (tab = 'blueprint') => blueprintRankModal?.toggle(tab),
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

const lobbyStage3D = new LobbyStage3D(engine.hd2d, {
  audio,
  heroDna,
  onGtaStep: cinemaUi.handleCinemaOverlay,
  onLaunchReady: () => {
    startOverlay.classList.remove('is-gta-launching');
    lobbyPortalFlash?.classList.remove('is-active');
    launchIslandSandbox({ useGtaEntrance: true });
  },
});

function triggerIslandLaunch() {
  audio.unlock();
  audio.playClapperSlam?.();
  startOverlay.classList.add('is-gta-launching');
  lobbyStage3D.startGtaLaunch('series_urban_reborn', {
    mode: 'freeroam',
    district: '云海天穹 · 南岸金色沙滩',
    heroName: heroDna?.codename || '拆迁王',
  });
}

function renderLobby3DUi() {
  const incSnap = engine?.buildingDestruction?.getHudState?.();
  const permits = incSnap?.permits ?? 0;
  const demolished = incSnap?.totalDemolished ?? 0;
  const spireCleared = incSnap?.spireFloorsCleared ?? 0;
  const gold = incSnap?.goldBullion ?? 0;

  if (lobbySoundBtn) {
    lobbySoundBtn.innerHTML = audio.enabled
      ? `${svgIcon('soundOn')} 音效`
      : `${svgIcon('soundOff')} 静音`;
  }
  if (lobbyRerollBtn) {
    lobbyRerollBtn.innerHTML = `${svgIcon('reroll')} 换形象`;
  }

  // Progressive disclosure on start screen too: show Blueprints & Rankings chips once player has initial progress!
  if (lobbyBlueprintBtn) {
    const showBp = Boolean(incSnap?.showBlueprintBtn);
    lobbyBlueprintBtn.classList.toggle('hidden', !showBp);
    lobbyBlueprintBtn.classList.toggle('has-affordable', Boolean(incSnap?.canAffordAnyBlueprint));
    lobbyBlueprintBtn.innerHTML = `${svgIcon('blueprint')} 蓝图 (${permits})`;
  }
  if (lobbyRankBtn) {
    const showRank = Boolean(incSnap?.showRankBtn);
    lobbyRankBtn.classList.toggle('hidden', !showRank);
    lobbyRankBtn.innerHTML = `${svgIcon('leaderboard')} 排行榜`;
  }

  if (lobbyHeroAvatar) lobbyHeroAvatar.src = heroPortraitUrl;
  if (lobbyHeroName) lobbyHeroName.textContent = heroDna.codename || '像素拆迁王';
  if (lobbyHeroSeed) lobbyHeroSeed.textContent = `#${heroDna.seed}`;

  if (lobbyProgressTag) {
    if (demolished > 0 || spireCleared > 0 || gold > 0) {
      lobbyProgressTag.innerHTML = `${svgIcon('goldBar')} 金砖 ${fmtCompactGold(gold)} · 已削万层塔 ${spireCleared.toLocaleString()} 层`;
    } else {
      lobbyProgressTag.innerHTML = `${svgIcon('hammer')} 目标：推平环岛 · 轰塌岛心 10,000 层巨塔`;
    }
  }

  if (lobbyStartBtn) {
    const hasSave = demolished > 0 || gold > 0;
    lobbyStartBtn.innerHTML = `${svgIcon('hammer')} <span>${hasSave ? '继续登岛开拆' : '立即登岛开拆'}</span> ${svgIcon('play')}`;
  }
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

lobbySoundBtn?.addEventListener('click', handleToggleSound);
lobbyRerollBtn?.addEventListener('click', handleRerollHero);
lobbyBlueprintBtn?.addEventListener('click', () => blueprintRankModal?.open('blueprint'));
lobbyRankBtn?.addEventListener('click', () => blueprintRankModal?.open('leaderboard'));
lobbyStartBtn?.addEventListener('pointerenter', () => lobbyStage3D.setDiscHover(true));
lobbyStartBtn?.addEventListener('pointerleave', () => lobbyStage3D.setDiscHover(false));
lobbyStartBtn?.addEventListener('click', triggerIslandLaunch);

renderLobby3DUi();
lobbyStage3D.start();

function launchIslandSandbox(opts = {}) {
  const baseEp = DRAMA_SERIES[0].episodes[0];
  lobbyStage3D.stop();
  startOverlay.classList.remove('is-gta-launching');
  lobbyPortalFlash?.classList.remove('is-active');
  if (!opts.useGtaEntrance) cinemaUi.handleCinemaOverlay(null);

  audio.unlock();
  audio.startBgm('urban');

  cinemaUi.hideAll();
  startOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  hudUi.showHud();
  engine.startFreeExplore(baseEp, opts);
}

function backToIslandHome() {
  cinemaUi.handleCinemaOverlay(null);
  engine.stop();
  engine.ctx?.clearRect(0, 0, engine.viewW || 1920, engine.viewH || 1080);
  audio.startBgm('lobby');
  hudUi.hideHud();
  pauseOverlay.classList.add('hidden');
  cinemaUi.hideAll();
  startOverlay.classList.remove('is-gta-launching');
  renderLobby3DUi();
  startOverlay.classList.remove('hidden');
  lobbyStage3D.start();
}

// HUD & One-Finger Controls Event Bindings
const {
  btnMount,
  incBuyModeBtn,
  incArmadaStandbyBtn,
  incRebuildBtn,
  incUpgradeGrid,
  incBlueprintBtn,
  incRankBtn,
  radarBtn,
  soundBtn,
  pauseBtn,
} = hudUi.dom;

incBuyModeBtn?.addEventListener('click', (e) => {
  e.preventDefault();
  audio.unlock();
  audio.playUiClick();
  const nextMode = hudUi.getBuyMode() === 'max' ? '1' : 'max';
  hudUi.setBuyMode(nextMode);
  engine._emitHud?.();
});

incArmadaStandbyBtn?.addEventListener('click', (e) => {
  e.preventDefault();
  audio.unlock();
  audio.playUiClick();
  engine.buildingDestruction?.toggleArmadaStandby?.();
});

window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.code === 'KeyG' && engine.running && !engine.paused && !engine.modalPaused) {
    e.preventDefault();
    audio.unlock();
    audio.playUiClick();
    engine.buildingDestruction?.toggleArmadaStandby?.();
  }
});

incUpgradeGrid?.querySelectorAll('[data-inc-upg]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    audio.unlock();
    if (hudUi.getBuyMode() === 'max') {
      engine.buildingDestruction?.buyUpgradeMax(btn.dataset.incUpg);
    } else {
      engine.buildingDestruction?.buyUpgrade(btn.dataset.incUpg);
    }
  });
});
btnMount?.addEventListener('click', (e) => {
  e.preventDefault();
  audio.playUiClick();
  engine.toggleMount();
});
incRebuildBtn?.addEventListener('click', (e) => {
  e.preventDefault();
  audio.unlock();
  const preview = engine.buildingDestruction?.getPrestigePreview?.();
  if (preview?.ready) {
    blueprintRankModal?.open('blueprint');
  } else {
    engine.buildingDestruction?.triggerCityPrestigeRebuild();
  }
});
incBlueprintBtn?.addEventListener('click', (e) => {
  e.preventDefault();
  blueprintRankModal?.open('blueprint');
});
incRankBtn?.addEventListener('click', (e) => {
  e.preventDefault();
  blueprintRankModal?.open('leaderboard');
});
radarBtn?.addEventListener('click', () => {
  audio.playUiClick();
  engine.toggleMinimap();
});
soundBtn?.addEventListener('click', handleToggleSound);

function openPause() {
  engine.setPaused(true);
  pauseOverlay.classList.remove('hidden');
  animateOverlayOpen(pauseOverlay);
}
pauseBtn?.addEventListener('click', openPause);

document.getElementById('resumeBtn')?.addEventListener('click', () => {
  pauseOverlay.classList.add('hidden');
  engine.setPaused(false);
});
openBpFromPauseBtn?.addEventListener('click', () => {
  pauseOverlay.classList.add('hidden');
  engine.setPaused(false);
  blueprintRankModal?.open('blueprint');
});
document.getElementById('homeFromPauseBtn')?.addEventListener('click', backToIslandHome);

bindAutoPause({
  isRunning: () => engine.running,
  isPaused: () => engine.paused || engine.modalPaused || engine.finaleDirector?.isActive?.(),
  onPause: () => {
    engine.setPaused(true);
    pauseOverlay.classList.remove('hidden');
  },
});

// QA / Aerial Inspection Keyboard Shortcuts for Circular Island & 10,000-Floor Spire
window.addEventListener('keydown', (e) => {
  if (!e.altKey) return;
  const dbg = window.__ep05Debug;
  if (!dbg) return;
  if (e.code === 'Digit1') { e.preventDefault(); dbg.setAerialShot('island_panorama'); }
  else if (e.code === 'Digit2') { e.preventDefault(); dbg.setAerialShot('island_topdown'); }
  else if (e.code === 'Digit3') { e.preventDefault(); dbg.setAerialShot('spire_citadel_closeup'); }
  else if (e.code === 'Digit4') { e.preventDefault(); dbg.setAerialShot('south_beach_arrival'); }
  else if (e.code === 'Digit0') { e.preventDefault(); dbg.setAerialShot('gameplay_default'); }
});

const _initialShotParam = new URLSearchParams(window.location.search).get('shot');
if (_initialShotParam) {
  setTimeout(() => {
    launchIslandSandbox({ useGtaEntrance: false });
    setTimeout(() => window.__ep05Debug.setAerialShot(_initialShotParam), 1400);
  }, 350);
}

window.__ep05Debug = {
  engine,
  audio,
  lobby: lobbyStage3D,
  launchIslandSandbox,
  launchFreeExplore: (_id, opts) => launchIslandSandbox(opts),
  launchEpisode: (_id, opts) => launchIslandSandbox(opts),
  backToTheater: backToIslandHome,
  setAerialShot: (presetOrOpts = 'gameplay_default') => {
    const hd = engine.hd2d;
    if (!hd) return { ok: false, reason: 'no_hd2d' };
    // World is 7680x7680px -> 240m x 240m in 3D space (center = 120m, 0, 120m)!
    const PRESETS = {
      island_panorama: { camX: 120, camY: 168, camZ: 310, targetX: 120, targetY: 12, targetZ: 120, fov: 36, hideHud: true },
      island_topdown: { camX: 120, camY: 315, camZ: 132, targetX: 120, targetY: 0, targetZ: 120, fov: 38, hideHud: true },
      spire_citadel_closeup: { camX: 102, camY: 44, camZ: 168, targetX: 120, targetY: 14, targetZ: 120, fov: 36, hideHud: true },
      south_beach_arrival: { camX: 120, camY: 36, camZ: 256, targetX: 120, targetY: 3, targetZ: 196, fov: 36, hideHud: true },
    };
    const hideEls = () => document.querySelectorAll('#hudTop, #actBanner, #controlsLayer, #incrementalDock, #gameCanvas, #screenFx');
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
      fov: cfg.fov ?? 36,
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
    return {
      glbReady: pack.allReady,
      pack,
      buildingCount: bm?.buildings?.length || 0,
      destructibleTargetCount: engine.buildingDestruction?.targets?.length || 0,
      incrementalHud: engine.buildingDestruction?.getHudState?.() || null,
      landmarkOccluderCount: bm?.landmarkOccluders?.length || 0,
      activeChunkCount: hd?.builder?.chunkStreamer?.activeChunkCount || 0,
      playerPos: engine.player ? { x: Math.round(engine.player.x), y: Math.round(engine.player.y) } : null,
    };
  },
};
