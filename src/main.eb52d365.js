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
} from '../engine/index.12c00f05.js';
import {
  DRAMA_SERIES,
  EPISODES,
  getSeriesById,
  getEpisodeById,
  getNextEpisode,
} from './data/episodes.cec169e1.js';
import { DramaAudio } from './audio/DramaAudio.b23faba1.js';
import { DramaEngine } from './game/DramaEngine.9978cd26.js';
import { LobbyStage3D } from './render3d/LobbyStage3D.802789d5.js';
import { svgIcon } from './ui/SvgIcons.0f93ccef.js';

function fmtClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function formatKineticText(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/【([^】]+)】/g, '<span class="kw-pop">【$1】</span>');
}

const sdk = new BiliToySDK({ gameId: 'ep05-drama-arena', linkedVideos: [], authorMid: '' });
injectSafeAreaStyles();
injectUiMotionStyles();
sdk.bindSafeArea();

const audio = new DramaAudio();

const STORAGE_KEY = 'ep05_drama_endings_v2';
function loadUnlockedEndings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}
let unlockedEndings = loadUnlockedEndings();

function recordEnding(epId, endingId) {
  if (!unlockedEndings[epId]) unlockedEndings[epId] = [];
  if (!unlockedEndings[epId].includes(endingId)) {
    unlockedEndings[epId].push(endingId);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(unlockedEndings));
    } catch {
      // ignore storage errors
    }
    sdk.setCloudStorage?.({ ep05_endings_v2: JSON.stringify(unlockedEndings) }).catch?.(() => {});
  }
}

function getTotalUnlockedCount() {
  return Object.values(unlockedEndings).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
}

// DOM References
const canvas = document.getElementById('gameCanvas');
const hudTop = document.getElementById('hudTop');
const hudActBadge = document.getElementById('hudActBadge');
const hudHpFill = document.getElementById('hudHpFill');
const hudHpText = document.getElementById('hudHpText');
const hudActName = document.getElementById('hudActName');
const hudTimer = document.getElementById('hudTimer');
const hudHype = document.getElementById('hudHype');
const hudWeather = document.getElementById('hudWeather');
const hudWaveChip = document.getElementById('hudWaveChip');
const hudKillChip = document.getElementById('hudKillChip');
const hudWaveFill = document.getElementById('hudWaveFill');
const hudRageFill = document.getElementById('hudRageFill');
const hudInlineRageFill = document.getElementById('hudInlineRageFill');
const hudRageText = document.getElementById('hudRageText');
const hudEcoDexChip = document.getElementById('hudEcoDexChip');
const hudGoldfingers = document.getElementById('hudGoldfingers');
const hudCombo = document.getElementById('hudCombo');

const ruleBanner = document.getElementById('ruleBanner');
const ruleBannerText = document.getElementById('ruleBannerText');
const freeRoamBar = document.getElementById('freeRoamBar');
const roamTagBadge = document.getElementById('roamTagBadge');
const roamSpotBtn = document.getElementById('roamSpotBtn');
const roamToStoryBtn = document.getElementById('roamToStoryBtn');

const bossHud = document.getElementById('bossHud');
const bossPortrait = document.getElementById('bossPortrait');
const bossName = document.getElementById('bossName');
const bossComicStamp = document.getElementById('bossComicStamp');
const bossPhasePips = document.getElementById('bossPhasePips');
const bossHpText = document.getElementById('bossHpText');
const bossHpFill = document.getElementById('bossHpFill');
const bossHpGhost = document.getElementById('bossHpGhost');
const bossPoiseRow = document.getElementById('bossPoiseRow');
const bossPoiseFill = document.getElementById('bossPoiseFill');
const bossPoiseText = document.getElementById('bossPoiseText');
const bossMiniHpFill = document.getElementById('bossMiniHpFill');
const bossMiniHpText = document.getElementById('bossMiniHpText');
const bossMiniRage = document.getElementById('bossMiniRage');
const bossPauseBtn = document.getElementById('bossPauseBtn');

const actBanner = document.getElementById('actBanner');
const actBannerTitle = document.getElementById('actBannerTitle');
const actBannerSub = document.getElementById('actBannerSub');

const dramaCutin = document.getElementById('dramaCutin');
const cutinImg = document.getElementById('cutinImg');
const cutinKicker = document.getElementById('cutinKicker');
const cutinTitle = document.getElementById('cutinTitle');
const cutinQuote = document.getElementById('cutinQuote');

const dramaSubtitle = document.getElementById('dramaSubtitle');
const subSpeaker = document.getElementById('subSpeaker');
const subText = document.getElementById('subText');

const dramaTheater = document.getElementById('dramaTheater');
const theaterEpTag = document.getElementById('theaterEpTag');
const theaterProgress = document.getElementById('theaterProgress');
const theaterSkipBtn = document.getElementById('theaterSkipBtn');
const theaterLeft = document.getElementById('theaterLeft');
const theaterLeftImg = document.getElementById('theaterLeftImg');
const theaterLeftName = document.getElementById('theaterLeftName');
const theaterRight = document.getElementById('theaterRight');
const theaterRightImg = document.getElementById('theaterRightImg');
const theaterRightName = document.getElementById('theaterRightName');
const theaterStamp = document.getElementById('theaterStamp');
const theaterSpeaker = document.getElementById('theaterSpeaker');
const theaterVoicePill = document.getElementById('theaterVoicePill');
const theaterText = document.getElementById('theaterText');
const theaterNextHint = document.getElementById('theaterNextHint');

const controlsLayer = document.getElementById('controlsLayer');
const btnAutoAtk = document.getElementById('btnAutoAtk');
const btnInteract = document.getElementById('btnInteract');
const btnSwitchWeapon = document.getElementById('btnSwitchWeapon');
const btnMount = document.getElementById('btnMount');
const btnAttack = document.getElementById('btnAttack');
const btnDash = document.getElementById('btnDash');
const btnUlt = document.getElementById('btnUlt');
const btnAttackLabel = document.getElementById('btnAttackLabel');
const btnDashLabel = document.getElementById('btnDashLabel');
const btnUltLabel = document.getElementById('btnUltLabel');
const radarBtn = document.getElementById('radarBtn');
const soundBtn = document.getElementById('soundBtn');
const pauseBtn = document.getElementById('pauseBtn');

// V32 GTA5 Satellite Telemetry & Finale 3D Cinema Overlays
const gtaSwitchOverlay = document.getElementById('gtaSwitchOverlay');
const gtaReticleIcon = document.getElementById('gtaReticleIcon');
const gtaStatusBadge = document.getElementById('gtaStatusBadge');
const gtaAltBadge = document.getElementById('gtaAltBadge');
const gtaDistrictText = document.getElementById('gtaDistrictText');
const gtaCoordsText = document.getElementById('gtaCoordsText');

const finaleCinemaOverlay = document.getElementById('finaleCinemaOverlay');
const finaleKickerPill = document.getElementById('finaleKickerPill');
const finaleBannerTitle = document.getElementById('finaleBannerTitle');
const finaleBannerSub = document.getElementById('finaleBannerSub');

// Lobby 3D Overlay DOM
const startOverlay = document.getElementById('startOverlay');
const lobbyPortalFlash = document.getElementById('lobbyPortalFlash');
const lobbyBrandIcon = document.getElementById('lobbyBrandIcon');
const lobbySoundBtn = document.getElementById('lobbySoundBtn');
const lobbyRerollBtn = document.getElementById('lobbyRerollBtn');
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

const branchOverlay = document.getElementById('branchOverlay');
const branchCinemaTag = document.getElementById('branchCinemaTag');
const goldfingerOverlay = document.getElementById('goldfingerOverlay');
const gfCinemaTag = document.getElementById('gfCinemaTag');
const pauseOverlay = document.getElementById('pauseOverlay');
const resultOverlay = document.getElementById('resultOverlay');
const nextEpBtn = document.getElementById('nextEpBtn');
const codexOverlay = document.getElementById('codexOverlay');
const closeCodexBtn = document.getElementById('closeCodexBtn');

// Populate static 100% SVG Icons (ZERO EMOJIS!)
if (radarBtn) radarBtn.innerHTML = svgIcon('radar');
soundBtn.innerHTML = svgIcon('soundOn');
pauseBtn.innerHTML = svgIcon('pause');
bossPauseBtn.innerHTML = svgIcon('pause');
if (btnInteract) btnInteract.innerHTML = `${svgIcon('paw')} 互动 <span class="kbd-hint">[E]</span>`;
closeCodexBtn.innerHTML = svgIcon('close');
lobbyBrandIcon.innerHTML = svgIcon('clapper');
if (gtaReticleIcon) gtaReticleIcon.innerHTML = svgIcon('crosshair');
theaterSkipBtn.innerHTML = `跳过演出 ${svgIcon('skip')}`;
theaterVoicePill.innerHTML = `${svgIcon('camera3d')} 3D 实景片场运镜 · ${svgIcon('voice')} 语音演出`;
theaterNextHint.innerHTML = `点击屏幕任意位置 / 空格切换镜头 ${svgIcon('play')}`;
branchCinemaTag.innerHTML = `${svgIcon('camera3d')} BULLET-TIME · 3D 实景慢镜抉择`;
gfCinemaTag.innerHTML = `${svgIcon('sparkle')} SYSTEM AWAKEN · 3D 星盘外挂觉醒`;
roamTagBadge.innerHTML = `${svgIcon('compass')} 自由漫游`;
roamSpotBtn.innerHTML = `${svgIcon('door')} 进店/景点打卡`;
roamToStoryBtn.innerHTML = `${svgIcon('clapper')} 切回开拍`;
freeRoamBar?.querySelectorAll('[data-roam-world]').forEach((btn) => {
  const ico = btn.dataset.icon || 'pin';
  btn.innerHTML = `${svgIcon(ico)} ${btn.textContent.trim()}`;
});
document.getElementById('freeExplorePauseBtn').innerHTML = `${svgIcon('compass')} 自由漫游本世界（全建筑可进）`;
document.getElementById('codexHeading').innerHTML = `${svgIcon('trophy')} 三部爆款短剧 · 全 15 集杀青图鉴`;
btnAutoAtk.innerHTML = `${svgIcon('music')} 音游连招: 开`;

let heroDna = loadOrCreatePlayerHero('toy_ep05_hero_seed_v1');
let heroPortraitUrl = renderHeroPortraitDataUrl(heroDna, 96);

let premiumUnlocked = false;
let selectedSeriesId = DRAMA_SERIES[0].id;
let activeEpisodeId = DRAMA_SERIES[0].episodes[0].id;
let actBannerTimer = 0;
let cutinTimer = 0;
let subtitleTimer = 0;
let shareBarHandle = null;
let lastGoldfingerKey = '';
let theaterState = null;
let activeChoiceHotkeys = null;

function clearChoiceHotkeys() {
  if (activeChoiceHotkeys) {
    window.removeEventListener('keydown', activeChoiceHotkeys);
    activeChoiceHotkeys = null;
  }
}

function handleCinemaOverlay(state) {
  if (!state) {
    gtaSwitchOverlay?.classList.add('hidden');
    gtaSwitchOverlay?.classList.remove('is-step-pulse');
    finaleCinemaOverlay?.classList.add('hidden');
    return;
  }

  if (state.kind === 'gta_switch') {
    finaleCinemaOverlay?.classList.add('hidden');
    if (gtaSwitchOverlay) {
      gtaSwitchOverlay.classList.remove('hidden');
      if (gtaStatusBadge) gtaStatusBadge.innerHTML = `${svgIcon('crosshair')} ${state.statusText || 'SAT-LOCK'}`;
      if (gtaAltBadge) gtaAltBadge.textContent = `ALT ${state.altitudeM || 106}M`;
      if (gtaDistrictText) gtaDistrictText.textContent = `${state.district || '3D 实景片场'} · ${state.heroName || '主演'}`;
      if (gtaCoordsText) gtaCoordsText.textContent = state.coords || 'GPS LOCK';
      if (state.pulse) {
        gtaSwitchOverlay.classList.remove('is-step-pulse');
        void gtaSwitchOverlay.offsetWidth;
        gtaSwitchOverlay.classList.add('is-step-pulse');
      }
    }
    return;
  }

  if (state.kind === 'boss_victory' || state.kind === 'player_defeat') {
    gtaSwitchOverlay?.classList.add('hidden');
    if (finaleCinemaOverlay) {
      finaleCinemaOverlay.style.setProperty('--finale-accent', state.accent || '#FACC15');
      const ico = state.kind === 'boss_victory' ? 'crown' : 'skull';
      if (finaleKickerPill) finaleKickerPill.innerHTML = `${svgIcon(ico)} ${state.kicker || ''}`;
      if (finaleBannerTitle) finaleBannerTitle.textContent = state.title || '';
      if (finaleBannerSub) finaleBannerSub.textContent = state.sub || '';
      finaleCinemaOverlay.classList.remove('hidden');
    }
  }
}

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

function stopTheater(invokeDone = false) {
  if (!theaterState) {
    engine?.director?.skip?.();
    return;
  }
  const doneCb = theaterState.onDone;
  clearInterval(theaterState.typeTimer);
  theaterState = null;
  audio.stopVoice();
  engine?.director?.skip?.();
  dramaTheater.classList.add('hidden');
  dramaTheater.classList.remove('is-shake', 'is-flash');
  if (invokeDone) doneCb?.();
}

function renderTheaterBeat(idx) {
  if (!theaterState) return;
  const beat = theaterState.beats[idx];
  if (!beat) {
    stopTheater(true);
    return;
  }

  if (idx > 0) {
    engine?.director?.goToLine?.(idx);
  }

  theaterState.idx = idx;
  theaterState.fullText = beat.text || '';
  theaterState.charPos = 0;
  theaterState.typing = true;

  theaterProgress.innerHTML = theaterState.beats
    .map((_, i) => `<span class="theater-dot ${i < idx ? 'is-done' : i === idx ? 'is-cur' : ''}"></span>`)
    .join('');

  const isLeft = beat.side === 'left';
  theaterLeft.classList.toggle('is-active', isLeft);
  theaterRight.classList.toggle('is-active', !isLeft);
  theaterLeftImg.src = heroPortraitUrl;
  theaterLeftName.textContent = isLeft ? beat.speaker : (heroDna?.codename || '主角');
  const enemySpriteKey = beat.sprite || theaterState.series.previewSprite || 'boss_young_master';
  theaterRightImg.src = engine.getSpriteUrl(enemySpriteKey);
  theaterRightName.textContent = !isLeft ? beat.speaker : theaterState.series.title.slice(0, 8);

  if (beat.stamp) {
    theaterStamp.textContent = beat.stamp;
    theaterStamp.classList.remove('hidden');
    theaterStamp.style.animation = 'none';
    void theaterStamp.offsetWidth;
    theaterStamp.style.animation = '';
    audio.playStampSlam();
  } else {
    theaterStamp.classList.add('hidden');
  }

  dramaTheater.classList.remove('is-shake', 'is-flash');
  void dramaTheater.offsetWidth;
  if (beat.fx === 'slap' || beat.fx === 'shake') {
    dramaTheater.classList.add('is-shake');
    if (beat.fx === 'slap') audio.playSlap(1);
  } else if (beat.fx === 'flash') {
    dramaTheater.classList.add('is-flash');
  }

  theaterSpeaker.textContent = beat.speaker || '旁白';
  theaterText.innerHTML = '';
  audio.speakLine(beat.text, beat.role || 'hero');

  clearInterval(theaterState.typeTimer);
  theaterState.typeTimer = setInterval(() => {
    if (!theaterState) return;
    theaterState.charPos += 2;
    if (theaterState.charPos >= theaterState.fullText.length) {
      theaterText.innerHTML = formatKineticText(theaterState.fullText);
      theaterState.typing = false;
      clearInterval(theaterState.typeTimer);
    } else {
      theaterText.textContent = theaterState.fullText.slice(0, theaterState.charPos);
    }
  }, 26);
}

function advanceTheater() {
  if (!theaterState) return;
  if (theaterState.typing) {
    clearInterval(theaterState.typeTimer);
    theaterText.innerHTML = formatKineticText(theaterState.fullText);
    theaterState.typing = false;
    return;
  }
  audio.playUiClick();
  renderTheaterBeat(theaterState.idx + 1);
}

function startSkitTheater(episode, onDone) {
  const series = getSeriesById(episode.seriesId);
  theaterEpTag.textContent = `${series.channel} · ${episode.num}《${episode.title}》`;
  theaterState = {
    episode,
    series,
    beats: episode.skitBeats || [],
    idx: 0,
    typing: false,
    fullText: '',
    charPos: 0,
    typeTimer: 0,
    onDone,
  };
  dramaTheater.classList.remove('hidden');
  renderTheaterBeat(0);
}

dramaTheater.addEventListener('click', (e) => {
  if (e.target.closest('#theaterSkipBtn')) return;
  advanceTheater();
});
theaterSkipBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  audio.playUiClick();
  stopTheater(true);
});
window.addEventListener('keydown', (e) => {
  if (!theaterState) return;
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    advanceTheater();
  } else if (e.code === 'Escape') {
    e.preventDefault();
    stopTheater(true);
  }
});

function showActBanner(title, sub = '') {
  actBannerTitle.textContent = title;
  actBannerSub.textContent = sub;
  actBanner.classList.remove('hidden');
  clearTimeout(actBannerTimer);
  actBannerTimer = setTimeout(() => actBanner.classList.add('hidden'), 2600);
}

function showDramaSubtitle(speaker, text, color = '#FACC15', ms = 3200) {
  if (!dramaSubtitle) return;
  dramaSubtitle.style.setProperty('--sub-color', color);
  subSpeaker.textContent = speaker || '剧情';
  subText.textContent = text || '';
  dramaSubtitle.classList.remove('hidden');
  clearTimeout(subtitleTimer);
  subtitleTimer = setTimeout(() => dramaSubtitle.classList.add('hidden'), ms);
}

function showDramaCutin({ kicker, title, quote, iconUrl, isHero }) {
  cutinKicker.textContent = kicker || 'DRAMA CUT-IN';
  cutinTitle.textContent = title || '';
  cutinQuote.textContent = quote || '';
  cutinImg.src = isHero ? heroPortraitUrl : (iconUrl || heroPortraitUrl);
  dramaCutin.classList.remove('hidden');
  clearTimeout(cutinTimer);
  cutinTimer = setTimeout(() => dramaCutin.classList.add('hidden'), 1550);
}

function resolveBranchRouteStyle(opt, idx) {
  const rd = opt?.routeDelta || {};
  if ((rd.dark || 0) >= 2) {
    return { tag: '狠辣镇压线', color: '#F43F5E', icon: 'sword', pose: 'sword_iaido_draw' };
  }
  if ((rd.meme || 0) >= 2) {
    return { tag: '高能整活线', color: '#22D3EE', icon: 'sparkle', pose: 'victory' };
  }
  return {
    tag: idx === 0 ? '王道反杀线' : '奇招破局线',
    color: idx === 0 ? '#FACC15' : '#38BDF8',
    icon: idx === 0 ? 'bolt' : 'branch',
    pose: idx === 0 ? 'palm_forehand' : 'sword_iaido_draw',
  };
}

const engine = new DramaEngine(canvas, {
  audio,
  heroDna,
  onStartSkit: startSkitTheater,
  onActBanner: showActBanner,
  onSubtitle: showDramaSubtitle,
  onCutin: showDramaCutin,
  onCinemaOverlay: handleCinemaOverlay,
  onRuleChange: (rule) => {
    if (!rule) {
      ruleBanner.classList.add('hidden');
      return;
    }
    ruleBannerText.textContent = rule.short || rule.text;
    ruleBanner.classList.remove('hidden');
  },
  onBranchChoice: (choice, onPick, choiceDirector) => {
    clearChoiceHotkeys();
    document.getElementById('branchKicker').innerHTML = `${svgIcon('branch')} ${choice.kicker}`;
    document.getElementById('branchPrompt').textContent = choice.prompt;
    const list = document.getElementById('branchOptions');
    list.innerHTML = '';

    let lockedPick = false;
    const buttons = [];
    const pickOptionAt = (idx) => {
      if (lockedPick) return;
      const opt = choice.options[idx];
      if (!opt) return;
      lockedPick = true;
      clearChoiceHotkeys();
      const st = resolveBranchRouteStyle(opt, idx);
      buttons.forEach((b, bi) => {
        b.classList.toggle('is-chosen', bi === idx);
        b.classList.toggle('is-dimmed', bi !== idx);
      });
      setTimeout(() => {
        branchOverlay.classList.add('hidden');
      }, 240);
      onPick(opt, st.color);
    };

    choice.options.forEach((opt, idx) => {
      const st = resolveBranchRouteStyle(opt, idx);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-monolith';
      btn.style.setProperty('--mono-col', st.color);
      btn.innerHTML = `
        <div class="monolith-top-row">
          <span class="monolith-badge">${svgIcon(st.icon)} ${st.tag}</span>
          <span class="monolith-keycap">[${idx + 1}]</span>
        </div>
        <strong class="monolith-title">${opt.label}</strong>
        <span class="monolith-desc">${opt.sub}</span>
      `;
      btn.addEventListener('pointerenter', () => {
        if (!lockedPick) choiceDirector?.previewOption?.(idx, { color: st.color, pose: st.pose });
      });
      btn.addEventListener('click', () => pickOptionAt(idx));
      buttons.push(btn);
      list.appendChild(btn);
    });

    activeChoiceHotkeys = (e) => {
      if (e.code === 'Digit1' || e.code === 'Numpad1') pickOptionAt(0);
      else if (e.code === 'Digit2' || e.code === 'Numpad2') pickOptionAt(1);
    };
    window.addEventListener('keydown', activeChoiceHotkeys);

    branchOverlay.classList.remove('hidden');
  },
  onGoldfingerPick: (cards, onPick, choiceDirector) => {
    clearChoiceHotkeys();
    const list = document.getElementById('goldfingerOptions');
    list.innerHTML = '';

    let lockedPick = false;
    const buttons = [];
    const pickCardAt = (idx) => {
      if (lockedPick) return;
      const c = cards[idx];
      if (!c) return;
      lockedPick = true;
      clearChoiceHotkeys();
      buttons.forEach((b, bi) => {
        b.classList.toggle('is-chosen', bi === idx);
        b.classList.toggle('is-dimmed', bi !== idx);
      });
      setTimeout(() => {
        goldfingerOverlay.classList.add('hidden');
      }, 240);
      onPick(c);
    };

    const icons = ['bolt', 'sword', 'sparkle'];
    cards.forEach((c, idx) => {
      const col = c.color || '#22D3EE';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-monolith';
      btn.style.setProperty('--mono-col', col);
      btn.innerHTML = `
        <div class="monolith-top-row">
          <span class="monolith-badge">${svgIcon(icons[idx % icons.length])} ${c.tag}</span>
          <span class="monolith-keycap">[${idx + 1}]</span>
        </div>
        <strong class="monolith-title" style="color:${col}">${c.name}</strong>
        <span class="monolith-desc">${c.desc}</span>
      `;
      btn.addEventListener('pointerenter', () => {
        if (!lockedPick) choiceDirector?.previewOption?.(idx, { color: col });
      });
      btn.addEventListener('click', () => pickCardAt(idx));
      buttons.push(btn);
      list.appendChild(btn);
    });

    activeChoiceHotkeys = (e) => {
      if (e.code === 'Digit1' || e.code === 'Numpad1') pickCardAt(0);
      else if (e.code === 'Digit2' || e.code === 'Numpad2') pickCardAt(1);
      else if (e.code === 'Digit3' || e.code === 'Numpad3') pickCardAt(2);
    };
    window.addEventListener('keydown', activeChoiceHotkeys);

    goldfingerOverlay.classList.remove('hidden');
  },
  onHudUpdate: (h) => {
    const hpPct = `${Math.max(0, (h.hp / Math.max(1, h.maxHp)) * 100)}%`;
    hudActBadge.textContent = h.freeRoamMode ? 'ROAM' : `EP ${String(h.epNum || 1).padStart(2, '0')}`;
    hudHpFill.style.width = hpPct;
    hudHpText.textContent = `${h.hp} / ${h.maxHp}`;
    if (h.insideBuildingName) {
      hudActName.innerHTML = `${svgIcon('home')} 室内 · ${h.insideBuildingName}`;
    } else {
      hudActName.innerHTML = h.freeRoamMode ? `${svgIcon('pin')} ${h.actName}` : h.actName;
    }
    hudTimer.textContent = fmtClock(h.elapsed);
    hudHype.textContent = h.hype.toLocaleString();
    if (h.weatherLabel) {
      hudWeather.innerHTML = h.insideBuildingName
        ? `${svgIcon('home')} ${h.insideBuildingName}`
        : h.weatherLabel;
    }
    hudWaveChip.innerHTML = h.freeRoamMode ? `${svgIcon('compass')} 自由漫游` : (h.waveText || '');
    hudKillChip.innerHTML = `${svgIcon('kill')} ${h.kills || 0}`;
    hudWaveFill.style.width = `${Math.round((h.waveProgress || 0) * 100)}%`;

    if (freeRoamBar) {
      freeRoamBar.classList.toggle('hidden', !h.freeRoamMode);
      if (h.freeRoamMode) {
        freeRoamBar.querySelectorAll('[data-roam-world]').forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.roamWorld === selectedSeriesId);
        });
      }
    }

    const ragePct = `${Math.min(100, h.rage)}%`;
    hudRageFill.style.width = ragePct;
    hudRageFill.classList.toggle('is-ready', Boolean(h.ultReady));
    if (hudInlineRageFill) {
      hudInlineRageFill.style.width = ragePct;
      hudInlineRageFill.classList.toggle('is-ready', Boolean(h.ultReady));
    }
    hudRageText.textContent = h.ultReady ? '满怒可放!' : `${h.rage}%`;
    if (hudEcoDexChip && h.ecoDex) {
      const petCnt = h.ecoDex.companions?.length || 0;
      const petBadge = petCnt > 0 ? `+${petCnt}` : '';
      hudEcoDexChip.innerHTML = `${svgIcon('paw')} ${h.ecoDex.discovered}/${h.ecoDex.total}${petBadge}`;
    }
    if (radarBtn) {
      radarBtn.innerHTML = h.minimapCollapsed ? svgIcon('radarOff') : svgIcon('radar');
    }

    const gfKey = (h.goldfingers || []).join('|');
    if (gfKey !== lastGoldfingerKey) {
      lastGoldfingerKey = gfKey;
      hudGoldfingers.innerHTML = (h.goldfingers || [])
        .map((name) => `<span class="gf-chip">${svgIcon('sparkle')} ${name}</span>`)
        .join('');
    }

    if (h.combo >= 3) {
      hudCombo.textContent = `${h.combo} HIT`;
      hudCombo.classList.remove('hidden', 'is-tier2', 'is-tier3');
      if (h.combo >= 20) hudCombo.classList.add('is-tier3');
      else if (h.combo >= 10) hudCombo.classList.add('is-tier2');
    } else {
      hudCombo.classList.add('hidden');
    }

    btnUlt.classList.toggle('disabled', !h.ultReady);
    btnDash.style.opacity = h.dashReady ? '1' : '0.55';
    btnDash.classList.toggle('is-parry-now', Boolean(h.parryHint && h.dashReady));

    if (btnSwitchWeapon && h.activeWeaponName) {
      const bagSuffix = (h.weaponBagCount || 1) > 1 ? `(${h.weaponBagCount})` : '';
      btnSwitchWeapon.innerHTML = `${svgIcon('sword')} ${h.activeWeaponName}${bagSuffix} <span class="kbd-hint">[Tab]</span>`;
      btnSwitchWeapon.style.setProperty('--wep-color', h.activeWeaponColor || '#FACC15');
    }
    if (btnMount) {
      const mounted = Boolean(h.activeMountName);
      btnMount.classList.toggle('is-mounted', mounted);
      btnMount.innerHTML = mounted
        ? `${svgIcon('beast')} 下骑 <span class="kbd-hint">${h.activeMountName} [F]</span>`
        : `${svgIcon('mount')} 坐骑 <span class="kbd-hint">[F]</span>`;
    }

    if (h.boss) {
      hudTop.classList.add('is-boss-takeover');
      bossHud.classList.remove('hidden');
      bossName.textContent = h.boss.name;
      const bossPct = `${Math.max(0, (h.boss.hp / Math.max(1, h.boss.maxHp)) * 100)}%`;
      bossHpFill.style.width = bossPct;
      bossHpGhost.style.width = bossPct;
      bossHpText.textContent = `${h.boss.hp} / ${h.boss.maxHp}`;

      if (bossPoiseRow && bossPoiseFill && bossPoiseText) {
        const poisePct = `${Math.max(0, (h.boss.poise / Math.max(1, h.boss.maxPoise)) * 100)}%`;
        bossPoiseRow.classList.toggle('is-broken', Boolean(h.boss.staggered));
        bossPoiseFill.style.width = poisePct;
        bossPoiseText.innerHTML = h.boss.staggered
          ? `${svgIcon('shieldBreak')} BREAK 1.65x!`
          : `${h.boss.poise} / ${h.boss.maxPoise}`;
      }

      if (h.boss.staggered) {
        bossComicStamp.innerHTML = `${svgIcon('shieldBreak')} 破防硬直!`;
      } else if (h.boss.casting) {
        bossComicStamp.innerHTML = `${svgIcon('alert')} 红光预警!`;
      } else if (h.boss.phase >= 3) {
        bossComicStamp.textContent = '三阶段狂暴!';
      } else if (h.boss.phase === 2) {
        bossComicStamp.textContent = '二阶段摇人!';
      } else {
        bossComicStamp.textContent = 'BOSS 来袭!';
      }
      bossComicStamp.classList.toggle('is-danger', Boolean(h.boss.staggered || h.boss.casting || h.boss.phase >= 3));

      const pips = bossPhasePips.querySelectorAll('.pip');
      pips.forEach((el) => {
        const pNum = Number(el.dataset.p);
        el.classList.toggle('is-active', pNum <= h.boss.phase);
      });

      bossMiniHpFill.style.width = hpPct;
      bossMiniHpText.textContent = `${h.hp}/${h.maxHp}`;
      bossMiniRage.textContent = h.ultReady ? '满怒可放!' : `怒气 ${h.rage}%`;

      if (h.boss.iconUrl && bossPortrait.src !== h.boss.iconUrl) {
        bossPortrait.src = h.boss.iconUrl;
      }
    } else {
      hudTop.classList.remove('is-boss-takeover');
      bossHud.classList.add('hidden');
    }
  },
  onEpisodeComplete: (res) => showResultScreen(res),
});

finaleCinemaOverlay?.addEventListener('click', () => {
  engine?.finaleDirector?.skipIfAllowed?.();
});

// ==================== V32 God's-Eye Diorama Soundstage + GTA5 Satellite Switch Controller ====================
const lobbyStage3D = new LobbyStage3D(engine.hd2d, {
  audio,
  seriesList: DRAMA_SERIES,
  selectedSeriesId,
  heroDna,
  onGtaStep: handleCinemaOverlay,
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
  const totalGot = getTotalUnlockedCount();
  const totalMax = EPISODES.length * 3;

  lobbySoundBtn.innerHTML = audio.enabled
    ? `${svgIcon('soundOn')} 音效: 开`
    : `${svgIcon('soundOff')} 静音`;
  lobbyRerollBtn.innerHTML = `${svgIcon('reroll')} 换主演`;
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
    const gotCount = (unlockedEndings[ep.id] || []).length;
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
  soundBtn.innerHTML = on ? svgIcon('soundOn') : svgIcon('soundOff');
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

function launchFreeExplore(seriesIdOrEpId = selectedSeriesId, opts = {}) {
  const series = DRAMA_SERIES.find((s) => s.id === seriesIdOrEpId)
    || DRAMA_SERIES.find((s) => s.episodes.some((e) => e.id === seriesIdOrEpId))
    || DRAMA_SERIES[0];
  selectedSeriesId = series.id;
  const ep = series.episodes[0];
  activeEpisodeId = ep.id;
  lastGoldfingerKey = '';
  hudGoldfingers.innerHTML = '';
  clearChoiceHotkeys();
  stopTheater(false);
  lobbyStage3D.stop();
  startOverlay.classList.remove('is-gta-launching');
  lobbyPortalFlash.classList.remove('is-active');
  if (!opts.useGtaEntrance) handleCinemaOverlay(null);

  if (ep.buttonLabels) {
    btnAttackLabel.textContent = ep.buttonLabels.atk;
    btnDashLabel.textContent = ep.buttonLabels.dash;
    btnUltLabel.textContent = ep.buttonLabels.ult;
  }

  audio.unlock();
  audio.startBgm(ep.bgmMode || 'urban');

  dramaSubtitle?.classList.add('hidden');
  startOverlay.classList.add('hidden');
  resultOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  branchOverlay.classList.add('hidden');
  goldfingerOverlay.classList.add('hidden');
  hudTop.classList.remove('hidden', 'is-boss-takeover');
  controlsLayer.classList.remove('hidden');
  engine.startFreeExplore(ep, opts);
}

function launchEpisode(epId, opts = {}) {
  activeEpisodeId = epId;
  lastGoldfingerKey = '';
  hudGoldfingers.innerHTML = '';
  clearChoiceHotkeys();
  stopTheater(false);
  lobbyStage3D.stop();
  startOverlay.classList.remove('is-gta-launching');
  lobbyPortalFlash.classList.remove('is-active');
  if (!opts.useGtaEntrance) handleCinemaOverlay(null);

  const ep = getEpisodeById(epId);
  selectedSeriesId = ep.seriesId;
  if (ep.buttonLabels) {
    btnAttackLabel.textContent = ep.buttonLabels.atk;
    btnDashLabel.textContent = ep.buttonLabels.dash;
    btnUltLabel.textContent = ep.buttonLabels.ult;
  }

  audio.unlock();
  audio.startBgm(ep.bgmMode || 'urban');

  dramaSubtitle?.classList.add('hidden');
  startOverlay.classList.add('hidden');
  resultOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  branchOverlay.classList.add('hidden');
  goldfingerOverlay.classList.add('hidden');
  hudTop.classList.remove('hidden', 'is-boss-takeover');
  controlsLayer.classList.remove('hidden');
  engine.startEpisode(ep, opts);
}

function backToTheater() {
  clearChoiceHotkeys();
  stopTheater(false);
  handleCinemaOverlay(null);
  engine.stop();
  // Clear 2D HUD canvas so live 3D LobbyStage3D on #glCanvas is crystal clear!
  engine.ctx?.clearRect(0, 0, engine.viewW || 1920, engine.viewH || 1080);
  audio.startBgm('lobby');
  hudTop.classList.add('hidden');
  controlsLayer.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  resultOverlay.classList.add('hidden');
  branchOverlay.classList.add('hidden');
  goldfingerOverlay.classList.add('hidden');
  startOverlay.classList.remove('is-gta-launching');
  lobbyStage3D.setSelectedSeries(selectedSeriesId);
  renderLobby3DUi();
  startOverlay.classList.remove('hidden');
  lobbyStage3D.start();
}

function showResultScreen(res) {
  handleCinemaOverlay(null);
  hudTop.classList.add('hidden');
  controlsLayer.classList.add('hidden');

  if (res.victory) {
    recordEnding(res.episode.id, res.ending.id);
    sdk.submitScore?.(1, res.hype);
  }

  document.getElementById('resultTypeTag').textContent = res.ending.type;
  document.getElementById('resultBadge').textContent = res.ending.badge;
  document.getElementById('resultTitle').textContent = res.ending.title;
  document.getElementById('resultDesc').textContent = res.ending.desc;

  const metricsData = [
    { label: '本集爽度', value: res.hype.toLocaleString() },
    { label: '击倒反派', value: String(res.kills) },
    { label: '完美防反', value: String(res.parries) },
    { label: '最高连击', value: String(res.maxCombo) },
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
      const got = unlockedEndings[ep.id] || [];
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

// Free-Roam Navigation Bar Bindings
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
  btnAutoAtk.classList.toggle('is-on', next);
  btnAutoAtk.innerHTML = next
    ? `${svgIcon('music')} 音游连招: 开`
    : `${svgIcon('hand')} 自动连招: 关`;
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

window.__ep05Debug = {
  engine,
  audio,
  lobby: lobbyStage3D,
  launchEpisode,
  launchFreeExplore,
  triggerPortalDiveToEpisode,
  triggerGtaDiveToFreeRoam,
  backToTheater,
  stopTheater,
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
};
