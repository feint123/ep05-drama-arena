import { svgIcon } from './SvgIcons.6bfaafd1.js';

export function createCinemaAndChoiceUi() {
  const actBanner = document.getElementById('actBanner');
  const actBannerTitle = document.getElementById('actBannerTitle');
  const actBannerSub = document.getElementById('actBannerSub');

  const gtaSwitchOverlay = document.getElementById('gtaSwitchOverlay');
  const gtaReticleIcon = document.getElementById('gtaReticleIcon');
  const gtaStatusBadge = document.getElementById('gtaStatusBadge');
  const gtaAltBadge = document.getElementById('gtaAltBadge');
  const gtaDistrictText = document.getElementById('gtaDistrictText');
  const gtaCoordsText = document.getElementById('gtaCoordsText');

  if (gtaReticleIcon) gtaReticleIcon.innerHTML = svgIcon('crosshair');

  let actBannerTimer = 0;

  function handleCinemaOverlay(state) {
    if (!state || state.kind !== 'gta_switch') {
      gtaSwitchOverlay?.classList.add('hidden');
      gtaSwitchOverlay?.classList.remove('is-step-pulse');
      return;
    }

    if (gtaSwitchOverlay) {
      gtaSwitchOverlay.classList.remove('hidden');
      if (gtaStatusBadge) gtaStatusBadge.innerHTML = `${svgIcon('crosshair')} ${state.statusText || 'SAT-LOCK'}`;
      if (gtaAltBadge) gtaAltBadge.textContent = `ALT ${state.altitudeM || 106}M`;
      if (gtaDistrictText) gtaDistrictText.textContent = `${state.district || '云海天穹 · 黄金环岛'} · ${state.heroName || '拆迁王'}`;
      if (gtaCoordsText) gtaCoordsText.textContent = state.coords || 'GPS LOCK';
      if (state.pulse) {
        gtaSwitchOverlay.classList.remove('is-step-pulse');
        void gtaSwitchOverlay.offsetWidth;
        gtaSwitchOverlay.classList.add('is-step-pulse');
      }
    }
  }

  function showActBanner(title, sub = '') {
    if (!actBanner) return;
    if (actBannerTitle) actBannerTitle.textContent = title || '';
    if (actBannerSub) actBannerSub.textContent = sub || '';
    actBanner.classList.remove('hidden');
    clearTimeout(actBannerTimer);
    actBannerTimer = setTimeout(() => actBanner.classList.add('hidden'), 2600);
  }

  function hideAll() {
    actBanner?.classList.add('hidden');
    gtaSwitchOverlay?.classList.add('hidden');
  }

  return {
    clearChoiceHotkeys() {},
    handleCinemaOverlay,
    showActBanner,
    showDramaSubtitle() {},
    showDramaCutin() {},
    handleRuleChange() {},
    showBranchChoice() {},
    showGoldfingerPick() {},
    hideAll,
    bindFinaleSkip() {},
  };
}
