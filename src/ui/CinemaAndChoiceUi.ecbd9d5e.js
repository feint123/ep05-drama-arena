import { svgIcon } from './SvgIcons.0f93ccef.js';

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

export function createCinemaAndChoiceUi({ getHeroPortraitUrl }) {
  const ruleBanner = document.getElementById('ruleBanner');
  const ruleBannerText = document.getElementById('ruleBannerText');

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

  const branchOverlay = document.getElementById('branchOverlay');
  const branchCinemaTag = document.getElementById('branchCinemaTag');
  const goldfingerOverlay = document.getElementById('goldfingerOverlay');
  const gfCinemaTag = document.getElementById('gfCinemaTag');

  if (gtaReticleIcon) gtaReticleIcon.innerHTML = svgIcon('crosshair');
  branchCinemaTag.innerHTML = `${svgIcon('camera3d')} BULLET-TIME · 3D 实景慢镜抉择`;
  gfCinemaTag.innerHTML = `${svgIcon('sparkle')} SYSTEM AWAKEN · 3D 星盘外挂觉醒`;

  let actBannerTimer = 0;
  let cutinTimer = 0;
  let subtitleTimer = 0;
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
    const heroPortraitUrl = getHeroPortraitUrl?.();
    cutinKicker.textContent = kicker || 'DRAMA CUT-IN';
    cutinTitle.textContent = title || '';
    cutinQuote.textContent = quote || '';
    cutinImg.src = isHero ? heroPortraitUrl : (iconUrl || heroPortraitUrl);
    dramaCutin.classList.remove('hidden');
    clearTimeout(cutinTimer);
    cutinTimer = setTimeout(() => dramaCutin.classList.add('hidden'), 1550);
  }

  function handleRuleChange(rule) {
    if (!rule) {
      ruleBanner.classList.add('hidden');
      return;
    }
    ruleBannerText.textContent = rule.short || rule.text;
    ruleBanner.classList.remove('hidden');
  }

  function showBranchChoice(choice, onPick, choiceDirector) {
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
  }

  function showGoldfingerPick(cards, onPick, choiceDirector) {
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
  }

  function hideAll() {
    dramaSubtitle?.classList.add('hidden');
    branchOverlay.classList.add('hidden');
    goldfingerOverlay.classList.add('hidden');
  }

  function bindFinaleSkip(onSkip) {
    finaleCinemaOverlay?.addEventListener('click', () => onSkip?.());
  }

  return {
    clearChoiceHotkeys,
    handleCinemaOverlay,
    showActBanner,
    showDramaSubtitle,
    showDramaCutin,
    handleRuleChange,
    showBranchChoice,
    showGoldfingerPick,
    hideAll,
    bindFinaleSkip,
  };
}
