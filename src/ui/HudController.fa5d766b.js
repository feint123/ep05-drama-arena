import { svgIcon } from './SvgIcons.023c6175.js';
import { fmtClock } from './EndingProgressStore.cde2c512.js';

export function createHudController({ getSelectedSeriesId }) {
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

  const seriesGameplayBar = document.getElementById('seriesGameplayBar');
  const sgpBadge = document.getElementById('sgpBadge');
  const sgpPrimary = document.getElementById('sgpPrimary');
  const sgpMeterLabel = document.getElementById('sgpMeterLabel');
  const sgpMeterFill = document.getElementById('sgpMeterFill');
  const sgpMeterVal = document.getElementById('sgpMeterVal');
  const sgpSubBadge = document.getElementById('sgpSubBadge');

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

  const controlsLayer = document.getElementById('controlsLayer');
  const incrementalDock = document.getElementById('incrementalDock');
  const incBlitzBar = document.getElementById('incBlitzBar');
  const incBlitzFill = document.getElementById('incBlitzFill');
  const incBlitzText = document.getElementById('incBlitzText');
  const incGoldIcon = document.getElementById('incGoldIcon');
  const incGoldVal = document.getElementById('incGoldVal');
  const incRateChip = document.getElementById('incRateChip');
  const incTierBadge = document.getElementById('incTierBadge');
  const incRebuildBtn = document.getElementById('incRebuildBtn');
  const incUpgradeGrid = document.getElementById('incUpgradeGrid');
  const incBlueprintBtn = document.getElementById('incBlueprintBtn');
  const incRankBtn = document.getElementById('incRankBtn');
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

  function fmtCompactGold(n) {
    const v = Math.max(0, Math.floor(n || 0));
    if (v >= 1000000) return `${(v / 1000000).toFixed(2)}M`;
    if (v >= 10000) return `${(v / 1000).toFixed(1)}K`;
    return v.toLocaleString();
  }

  // Populate static HUD SVG Icons
  if (incGoldIcon) incGoldIcon.innerHTML = svgIcon('goldBar');
  if (incRankBtn) incRankBtn.innerHTML = `${svgIcon('leaderboard')} 拆迁五榜`;
  if (radarBtn) radarBtn.innerHTML = svgIcon('radar');
  soundBtn.innerHTML = svgIcon('soundOn');
  pauseBtn.innerHTML = svgIcon('pause');
  bossPauseBtn.innerHTML = svgIcon('pause');
  if (btnInteract) btnInteract.innerHTML = `${svgIcon('paw')} 互动 <span class="kbd-hint">[E]</span>`;
  roamTagBadge.innerHTML = `${svgIcon('compass')} 自由漫游`;
  roamSpotBtn.innerHTML = `${svgIcon('door')} 进店/景点打卡`;
  roamToStoryBtn.innerHTML = `${svgIcon('clapper')} 切回开拍`;
  freeRoamBar?.querySelectorAll('[data-roam-world]').forEach((btn) => {
    const ico = btn.dataset.icon || 'pin';
    btn.innerHTML = `${svgIcon(ico)} ${btn.textContent.trim()}`;
  });
  btnAutoAtk.innerHTML = `${svgIcon('music')} 音游连招: 开`;

  let lastGoldfingerKey = '';

  function resetGoldfingers() {
    lastGoldfingerKey = '';
    hudGoldfingers.innerHTML = '';
  }

  function setButtonLabels(buttonLabels) {
    if (!buttonLabels) return;
    btnAttackLabel.textContent = buttonLabels.atk;
    btnDashLabel.textContent = buttonLabels.dash;
    btnUltLabel.textContent = buttonLabels.ult;
  }

  function setSoundIcon(on) {
    soundBtn.innerHTML = on ? svgIcon('soundOn') : svgIcon('soundOff');
  }

  function setAutoAttackState(next) {
    btnAutoAtk.classList.toggle('is-on', next);
    btnAutoAtk.innerHTML = next
      ? `${svgIcon('music')} 音游连招: 开`
      : `${svgIcon('hand')} 自动连招: 关`;
  }

  function showHud() {
    hudTop.classList.remove('hidden', 'is-boss-takeover');
    controlsLayer.classList.remove('hidden');
  }

  function hideHud() {
    hudTop.classList.add('hidden');
    controlsLayer.classList.add('hidden');
  }

  function updateHud(h) {
    const selectedSeriesId = getSelectedSeriesId?.();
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

    if (seriesGameplayBar) {
      const sgp = h.seriesGameplayHud;
      const hideSgp = !sgp || Boolean(h.insideBuildingName);
      seriesGameplayBar.classList.toggle('hidden', hideSgp);
      if (!hideSgp && sgp) {
        seriesGameplayBar.style.setProperty('--sgp-accent', sgp.accent || '#FACC15');
        if (sgpBadge) sgpBadge.textContent = sgp.badge || '';
        if (sgpPrimary) sgpPrimary.textContent = sgp.primaryText || '';
        if (sgpMeterLabel) sgpMeterLabel.textContent = sgp.meterLabel || '';
        if (sgpMeterFill) {
          sgpMeterFill.style.width = `${Math.max(0, Math.min(100, sgp.meterPct ?? 100))}%`;
          sgpMeterFill.style.background = sgp.meterColor || '#34D399';
        }
        if (sgpMeterVal) sgpMeterVal.textContent = `${Math.round(sgp.meterPct ?? 100)}%`;
        if (sgpSubBadge) sgpSubBadge.textContent = sgp.subBadge || '';
      }
    }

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

    // Live Incremental Demolition, Riot Blitz & Blueprint Tech Tree Dock Sync
    if (incrementalDock && h.incrementalHud) {
      const inc = h.incrementalHud;
      if (incBlitzBar) {
        const bz = inc.blitz;
        incBlitzBar.classList.toggle('hidden', !bz);
        if (bz) {
          const urgent = bz.timer <= 12;
          incBlitzBar.classList.toggle('is-urgent', urgent);
          if (incBlitzFill) incBlitzFill.style.width = `${Math.max(0, Math.min(100, bz.pct))}%`;
          if (incBlitzText) {
            incBlitzText.innerHTML = `${svgIcon('timer')} 防暴 ${bz.timer.toFixed(1)}s · 狂拆 ${bz.heatMult.toFixed(1)}x · +${fmtCompactGold(bz.roundGold)}`;
          }
        }
      }
      if (incGoldVal) incGoldVal.textContent = fmtCompactGold(inc.goldBullion);
      if (incRateChip) {
        incRateChip.textContent = inc.incomePerSec > 0 ? `+${fmtCompactGold(inc.incomePerSec)}/s` : `估值 ${inc.valuationMultText}`;
      }
      if (incTierBadge) {
        incTierBadge.textContent = inc.craterNitroActive ? `${inc.tierTag} 氮气+32%` : `${inc.tierTag} ${inc.tierName}`;
        incTierBadge.style.setProperty('--tier-col', inc.craterNitroActive ? '#38BDF8' : (inc.tierColor || '#94A3B8'));
      }
      if (incRebuildBtn) {
        incRebuildBtn.classList.toggle('hidden', !inc.canRebuild);
        incRebuildBtn.classList.toggle('is-prestige', Boolean(inc.prestigeReady));
        incRebuildBtn.innerHTML = inc.prestigeReady
          ? `${svgIcon('rebuild')} 镀金+50%`
          : `${svgIcon('rebuild')} 重建`;
      }
      if (incBlueprintBtn) {
        const bpKey = `${inc.permits}_${inc.canAffordAnyBlueprint ? 1 : 0}`;
        incBlueprintBtn.classList.toggle('has-affordable', Boolean(inc.canAffordAnyBlueprint));
        if (incBlueprintBtn.dataset.bpKey !== bpKey) {
          incBlueprintBtn.dataset.bpKey = bpKey;
          incBlueprintBtn.innerHTML = `${svgIcon('blueprint')} 蓝图 <span class="kbd-hint">[B]</span> <b>${inc.permits}</b>`;
        }
      }
      if (incUpgradeGrid && inc.upgrades) {
        const btns = incUpgradeGrid.querySelectorAll('[data-inc-upg]');
        btns.forEach((btn) => {
          const u = inc.upgrades.find((x) => x.id === btn.dataset.incUpg);
          if (!u) return;
          btn.style.setProperty('--upg-col', u.accent);
          btn.classList.toggle('can-afford', Boolean(u.canAfford));
          btn.classList.toggle('is-max', Boolean(u.isMax));
          const renderKey = `${u.level}_${u.cost}_${u.canAfford ? 1 : 0}_${u.statText}`;
          if (btn.dataset.renderKey !== renderKey) {
            btn.dataset.renderKey = renderKey;
            btn.innerHTML = `
              <div class="inc-upg-top">
                <span class="inc-upg-name">${svgIcon(u.icon)}${u.name}</span>
                <span class="inc-upg-lv">[${u.hotkey}] Lv.${u.level}</span>
              </div>
              <div class="inc-upg-bottom">
                <span class="inc-upg-stat">${u.statText}</span>
                <span class="inc-upg-cost">${u.isMax ? 'MAX' : fmtCompactGold(u.cost)}</span>
              </div>
            `;
          }
        });
      }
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
  }

  return {
    updateHud,
    resetGoldfingers,
    setButtonLabels,
    setSoundIcon,
    setAutoAttackState,
    showHud,
    hideHud,
    dom: {
      freeRoamBar,
      roamSpotBtn,
      roamToStoryBtn,
      incrementalDock,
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
    },
  };
}
