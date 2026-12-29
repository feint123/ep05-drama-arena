/**
 * HudController — 傻瓜式单指直观 HUD + 严苛渐进式披露 (Progressive Disclosure) + 高打击感金砖/破拆进度反馈控制器
 *
 * 设计准则：
 * 1. 92%+ 极净 3D 视野：移除旧版繁杂双层战斗条与 7 键手柄盘；
 * 2. 顶部中心视觉锚点：
 *    - 超大弹跳 3D 999.9 金砖计数器 (`is-pop` 吸收脉冲跳动) + 实时 `/s` 吸金速率胶囊；
 *    - 动态目标建筑物理断裂 / 10,000 层抽层打击条（仅在靠近或正在破拆时自动浮现，含白色延迟残影条 `targetGhostFill` 与 `-X 层!!` 抽层暴击标）；
 * 3. 底部拇指升级栏严守渐进式披露：
 *    - 开局 0 金砖时仅展示 **唯一 1 个超大按钮**【破拆威力 Lv.1】；
 *    - 随累计金砖与推平栋数逐级丝滑解锁【磁暴吸金】->【重工无人机】->【金砖溢价】；
 *    - 情境胶囊【下车】（仅骑乘时可见）、【镀金转生】、【蓝图科技】、【排行榜】均在达成对应里程碑后才渐进浮现！
 */

import { svgIcon, svgItemScene } from './SvgIcons.6bfaafd1.js';

export function fmtCompactGold(n) {
  const v = Math.max(0, Math.floor(Number(n) || 0));
  if (v >= 1000000000) return `${(v / 1000000000).toFixed(2)}B`;
  if (v >= 1000000) return `${(v / 1000000).toFixed(2)}M`;
  if (v >= 10000) return `${(v / 1000).toFixed(1)}K`;
  return v.toLocaleString();
}

export function createHudController() {
  const hudTop = document.getElementById('hudTop');
  const hudSpireGoalIcon = document.getElementById('hudSpireGoalIcon');
  const hudSpireGoalText = document.getElementById('hudSpireGoalText');
  const incBlitzBar = document.getElementById('incBlitzBar');
  const incBlitzFill = document.getElementById('incBlitzFill');
  const incBlitzText = document.getElementById('incBlitzText');

  const hudGoldBox = document.getElementById('hudGoldBox');
  const incGoldIcon = document.getElementById('incGoldIcon');
  const incGoldVal = document.getElementById('incGoldVal');
  const incRateChip = document.getElementById('incRateChip');

  const targetProgressCard = document.getElementById('targetProgressCard');
  const targetElevBox = document.getElementById('targetElevBox');
  const targetTierBadge = document.getElementById('targetTierBadge');
  const targetNameText = document.getElementById('targetNameText');
  const targetShearPop = document.getElementById('targetShearPop');
  const targetFloorBadge = document.getElementById('targetFloorBadge');
  const targetGhostFill = document.getElementById('targetGhostFill');
  const targetHpFill = document.getElementById('targetHpFill');

  const controlsLayer = document.getElementById('controlsLayer');
  const incrementalDock = document.getElementById('incrementalDock');
  const btnMount = document.getElementById('btnMount');
  const incRebuildBtn = document.getElementById('incRebuildBtn');
  const incBlueprintBtn = document.getElementById('incBlueprintBtn');
  const incRankBtn = document.getElementById('incRankBtn');
  const incUpgradeGrid = document.getElementById('incUpgradeGrid');
  const oneFingerHint = document.getElementById('oneFingerHint');

  const radarBtn = document.getElementById('radarBtn');
  const soundBtn = document.getElementById('soundBtn');
  const pauseBtn = document.getElementById('pauseBtn');

  if (hudSpireGoalIcon) hudSpireGoalIcon.innerHTML = svgIcon('city');
  if (incGoldIcon) incGoldIcon.innerHTML = svgItemScene('gold_stack_hero');
  if (radarBtn) radarBtn.innerHTML = svgIcon('radar');
  if (soundBtn) soundBtn.innerHTML = svgIcon('soundOn');
  if (pauseBtn) pauseBtn.innerHTML = svgIcon('pause');
  if (incRankBtn) incRankBtn.innerHTML = `${svgIcon('leaderboard')} 排行榜`;

  let lastDisplayedGold = -1;
  let lastPopTs = 0;
  let lastTargetUid = '';
  let ghostPct = 100;
  let lastShearVal = 0;

  function setSoundIcon(on) {
    if (soundBtn) soundBtn.innerHTML = on ? svgIcon('soundOn') : svgIcon('soundOff');
  }

  function showHud() {
    hudTop?.classList.remove('hidden');
    controlsLayer?.classList.remove('hidden');
  }

  function hideHud() {
    hudTop?.classList.add('hidden');
    controlsLayer?.classList.add('hidden');
  }

  function updateHud(h) {
    if (!h) return;
    if (radarBtn) {
      const rKey = h.minimapCollapsed ? '0' : '1';
      if (radarBtn.dataset.rKey !== rKey) {
        radarBtn.dataset.rKey = rKey;
        radarBtn.innerHTML = h.minimapCollapsed ? svgIcon('radarOff') : svgIcon('radar');
      }
    }

    const inc = h.incrementalHud;
    if (!inc) return;

    // 1. Top-Left: 10,000-Floor Central Spire Macro Goal + Active Demolition Streak Pill
    if (hudSpireGoalText) {
      const rem = Number(inc.spireFloorsRemaining ?? 10000);
      hudSpireGoalText.textContent = rem > 0
        ? `万层塔 余 ${rem.toLocaleString()} 层`
        : '万层巨塔已夷平!';
    }

    if (incBlitzBar) {
      const bz = inc.blitz;
      const showBlitz = Boolean(bz && bz.heatMult > 1.01);
      incBlitzBar.classList.toggle('hidden', !showBlitz);
      if (showBlitz && bz) {
        incBlitzBar.classList.toggle('is-urgent', bz.timer <= 10);
        if (incBlitzFill) incBlitzFill.style.width = `${Math.max(0, Math.min(100, bz.pct))}%`;
        if (incBlitzText) {
          const bKey = `${bz.heatMult.toFixed(1)}_${Math.ceil(bz.timer)}`;
          if (incBlitzText.dataset.bKey !== bKey) {
            incBlitzText.dataset.bKey = bKey;
            incBlitzText.innerHTML = `${svgIcon('bolt')} 狂拆 ${bz.heatMult.toFixed(1)}x · ${Math.ceil(bz.timer)}s`;
          }
        }
      }
    }

    // 2. Top-Center: Popping 3D Gold Bullion Odometer + Live `/s` Rate Pill
    if (incGoldVal) {
      const curGold = inc.goldBullion || 0;
      if (curGold !== lastDisplayedGold) {
        const gained = curGold > lastDisplayedGold && lastDisplayedGold >= 0;
        lastDisplayedGold = curGold;
        incGoldVal.textContent = fmtCompactGold(curGold);
        if (gained && hudGoldBox) {
          const nowMs = performance.now();
          if (nowMs - lastPopTs > 110) {
            lastPopTs = nowMs;
            hudGoldBox.classList.add('is-pop');
          }
        }
      } else if (hudGoldBox && !inc.goldPopActive) {
        hudGoldBox.classList.remove('is-pop');
      }
    }

    if (incRateChip) {
      const showRate = (inc.incomePerSec || 0) > 0;
      incRateChip.classList.toggle('hidden', !showRate);
      if (showRate) {
        incRateChip.textContent = `+${fmtCompactGold(inc.incomePerSec)}/s`;
      }
    }

    // 3. Dynamic Target Fracture & 10,000-Floor Demolition Progress Card
    if (targetProgressCard) {
      const ft = inc.focusedTarget;
      targetProgressCard.classList.toggle('hidden', !ft);
      if (ft) {
        targetProgressCard.classList.toggle('is-hit-flash', Boolean(ft.hitFlash));
        targetProgressCard.classList.toggle('is-spire', Boolean(ft.isTenThousandSpire));
        targetProgressCard.style.setProperty('--target-col', ft.canCrush ? ft.tierColor : '#FB7185');
        if (targetElevBox) {
          const elevKind = ft.isTenThousandSpire
            ? 'bldg_spire10000'
            : (ft.totalFloors >= 6 ? 'bldg_skyscraper' : (ft.totalFloors >= 3 ? 'bldg_midrise' : 'bldg_shop'));
          if (targetElevBox.dataset.elevKind !== elevKind) {
            targetElevBox.dataset.elevKind = elevKind;
            targetElevBox.innerHTML = svgItemScene(elevKind);
          }
        }

        if (targetTierBadge) {
          targetTierBadge.textContent = ft.canCrush ? ft.tierTag : `${ft.tierTag} 坚固`;
          targetTierBadge.style.background = ft.canCrush ? ft.tierColor : '#E11D48';
        }
        if (targetNameText) {
          targetNameText.textContent = ft.title;
        }
        if (targetFloorBadge) {
          if (ft.isTenThousandSpire) {
            targetFloorBadge.textContent = `剩余 ${Number(ft.floorsRemaining).toLocaleString()} / 10,000 层`;
          } else if (ft.totalFloors > 2) {
            targetFloorBadge.textContent = `剩余 ${ft.floorsRemaining} / ${ft.totalFloors} 层`;
          } else {
            targetFloorBadge.textContent = `结构 ${Math.ceil(ft.hpPct)}%`;
          }
        }

        const showShear = (ft.shearedPop || 0) > 0;
        if (targetShearPop) {
          targetShearPop.classList.toggle('hidden', !showShear);
          if (showShear && ft.shearedPop !== lastShearVal) {
            lastShearVal = ft.shearedPop;
            targetShearPop.textContent = `-${ft.shearedPop} 层!!`;
          } else if (!showShear) {
            lastShearVal = 0;
          }
        }

        const livePct = Math.max(0, Math.min(100, ft.hpPct));
        if (ft.uid !== lastTargetUid) {
          lastTargetUid = ft.uid;
          ghostPct = livePct;
        } else if (livePct > ghostPct) {
          ghostPct = livePct;
        } else {
          ghostPct += (livePct - ghostPct) * 0.14;
        }

        if (targetHpFill) targetHpFill.style.width = `${livePct.toFixed(1)}%`;
        if (targetGhostFill) targetGhostFill.style.width = `${Math.max(livePct, ghostPct).toFixed(1)}%`;
      }
    }

    // 4. Contextual Floating Pills (Strictly Progressive & Contextual!)
    if (btnMount) {
      const mounted = Boolean(h.activeMountName);
      btnMount.classList.toggle('hidden', !mounted);
      if (mounted) {
        const key = h.activeMountName;
        if (btnMount.dataset.mountKey !== key) {
          btnMount.dataset.mountKey = key;
          btnMount.innerHTML = `<span class="veh-pill-art">${svgItemScene('vehicle_scooter')}</span> 下车 · ${h.activeMountName}`;
        }
      }
    }

    if (incRebuildBtn) {
      const showPrestige = Boolean(inc.showPrestigeBtn && inc.canRebuild);
      incRebuildBtn.classList.toggle('hidden', !showPrestige);
      incRebuildBtn.classList.toggle('is-prestige', Boolean(inc.prestigeReady));
      if (showPrestige) {
        const pKey = `${inc.prestigeReady ? 1 : 0}_${inc.cityPrestigeLevel}`;
        if (incRebuildBtn.dataset.pKey !== pKey) {
          incRebuildBtn.dataset.pKey = pKey;
          incRebuildBtn.innerHTML = inc.prestigeReady
            ? `${svgIcon('rebuild')} 镀金转生 +65%`
            : `${svgIcon('rebuild')} 重铸全岛`;
        }
      }
    }

    if (incBlueprintBtn) {
      const showBp = Boolean(inc.showBlueprintBtn);
      incBlueprintBtn.classList.toggle('hidden', !showBp);
      incBlueprintBtn.classList.toggle('has-affordable', Boolean(inc.canAffordAnyBlueprint));
      if (showBp) {
        const bpKey = `${inc.permits}_${inc.canAffordAnyBlueprint ? 1 : 0}`;
        if (incBlueprintBtn.dataset.bpKey !== bpKey) {
          incBlueprintBtn.dataset.bpKey = bpKey;
          incBlueprintBtn.innerHTML = `${svgIcon('blueprint')} 蓝图科技 <b>${inc.permits}</b>`;
        }
      }
    }

    if (incRankBtn) {
      incRankBtn.classList.toggle('hidden', !inc.showRankBtn);
    }

    // 5. Progressive Disclosure Bottom Thumb Upgrade Cards (`1 -> 2 -> 3 -> 4`)
    if (incUpgradeGrid && inc.upgrades) {
      let visibleCount = 0;
      const btns = incUpgradeGrid.querySelectorAll('[data-inc-upg]');
      btns.forEach((btn) => {
        const u = inc.upgrades.find((x) => x.id === btn.dataset.incUpg);
        if (!u) return;
        const isUnlocked = Boolean(u.unlocked);
        btn.classList.toggle('hidden', !isUnlocked);
        if (!isUnlocked) return;

        visibleCount += 1;
        btn.style.setProperty('--upg-col', u.accent);
        btn.classList.toggle('can-afford', Boolean(u.canAfford));
        btn.classList.toggle('is-max', Boolean(u.isMax));

        const renderKey = `${u.level}_${u.cost}_${u.canAfford ? 1 : 0}_${u.statText}_${u.isMax ? 1 : 0}`;
        if (btn.dataset.renderKey !== renderKey) {
          btn.dataset.renderKey = renderKey;
          if (!btn._sceneMounted) {
            btn._sceneMounted = true;
            btn.innerHTML = `
              <div class="upg-visual-stage">
                <span class="upg-lv-stamp"></span>
                ${svgItemScene(u.id)}
              </div>
              <div class="upg-meta-row">
                <strong class="upg-card-title"></strong>
                <span class="upg-card-stat"></span>
              </div>
              <div class="upg-card-price">
                <span class="upg-price-ico">${svgIcon('goldBar')}</span>
                <span class="upg-price-txt"></span>
              </div>
            `;
            btn._elLv = btn.querySelector('.upg-lv-stamp');
            btn._elTitle = btn.querySelector('.upg-card-title');
            btn._elStat = btn.querySelector('.upg-card-stat');
            btn._elPriceIco = btn.querySelector('.upg-price-ico');
            btn._elPriceTxt = btn.querySelector('.upg-price-txt');
          }
          if (btn._elLv) btn._elLv.textContent = `Lv.${u.level}`;
          if (btn._elTitle) btn._elTitle.textContent = u.name;
          if (btn._elStat) btn._elStat.textContent = u.statText;
          if (btn._elPriceIco) btn._elPriceIco.classList.toggle('hidden', Boolean(u.isMax));
          if (btn._elPriceTxt) btn._elPriceTxt.textContent = u.isMax ? '已满阶 MAX' : fmtCompactGold(u.cost);
        }
      });

      const colsClass = `cols-${Math.max(1, Math.min(4, visibleCount))}`;
      if (incUpgradeGrid.dataset.cols !== colsClass) {
        incUpgradeGrid.dataset.cols = colsClass;
        incUpgradeGrid.className = `thumb-upgrade-grid ${colsClass}`;
      }
    }

    // Fade out the beginner 1-finger tip once player has demolished >= 3 buildings so viewport is even cleaner!
    if (oneFingerHint) {
      oneFingerHint.classList.toggle('hidden', (inc.totalDemolished || 0) >= 3);
    }
  }

  return {
    updateHud,
    resetGoldfingers() {},
    setButtonLabels() {},
    setSoundIcon,
    setAutoAttackState() {},
    showHud,
    hideHud,
    dom: {
      incrementalDock,
      btnMount,
      incRebuildBtn,
      incUpgradeGrid,
      incBlueprintBtn,
      incRankBtn,
      radarBtn,
      soundBtn,
      pauseBtn,
    },
  };
}
