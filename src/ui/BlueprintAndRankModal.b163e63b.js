/**
 * BlueprintAndRankModal — 12 项拆迁工具 4 分支空间雾效科技树 + 3 槽质变镀金转生预览 + B站 Toy 云海拆迁五榜弹窗
 *
 * 严格遵循：
 * - 100% 几何像素 SVG 图标（零 Emoji）
 * - 100% 虚构短剧都会【云海市 · 黄金湾】世界观
 * - 空间技能树（破拆重器 / 爆破连锁 / 重工军团 / 终极天基，T1 → T2 → T3 战争迷雾前置解锁）
 * - 打开/关闭自动联动音频低通 Ducking（setMenuDucking）
 */

import { animateOverlayOpen } from '../../engine/index.cd099254.js';
import { svgIcon, svgItemScene } from './SvgIcons.ea8ef4e8.js';
import {
  TOY_DEMOLITION_BOARDS,
  BLUEPRINT_BRANCHES,
  fmtCompactNum,
} from '../game/BuildingDestructionSystem.18d31d44.js';

const YUNHAI_MOCK_RIVALS = {
  1: [
    { nickname: '云海龙王·叶辰', score: 36800 },
    { nickname: '黄金湾金牌骑手', score: 25400 },
    { nickname: '九霄剑尊·林玄', score: 18900 },
    { nickname: '404破局宿管', score: 13200 },
    { nickname: '星光街反杀王', score: 8600 },
  ],
  2: [
    { nickname: '天穹拆迁首富', score: 128000 },
    { nickname: '黑卡清空财阀', score: 64500 },
    { nickname: '黄金堤包租公', score: 29800 },
    { nickname: '绯云里推土机', score: 12400 },
    { nickname: '违建清算专员', score: 4800 },
  ],
  3: [
    { nickname: '摩天抽层狂魔', score: 142 },
    { nickname: '蓝翔金铲战神', score: 86 },
    { nickname: '多米诺塌楼师', score: 48 },
    { nickname: '天基轨道炮手', score: 24 },
    { nickname: '黄金湾破壁人', score: 9 },
  ],
  4: [
    { nickname: '防暴续秒战神', score: 42600 },
    { nickname: '电驴流星铁球王', score: 21800 },
    { nickname: '十字殉爆狂人', score: 11500 },
    { nickname: '金钟塔碎裂者', score: 5600 },
    { nickname: '星光街暴走族', score: 1950 },
  ],
  5: [
    { nickname: '十周目镀金大帝', score: 1260 },
    { nickname: '天穹违建总督', score: 780 },
    { nickname: '龙王批文收藏家', score: 435 },
    { nickname: '三周目拆迁办', score: 240 },
    { nickname: '见习拆迁队长', score: 95 },
  ],
};

function fmtScore(n) {
  return Math.max(0, Math.floor(Number(n) || 0)).toLocaleString();
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createBlueprintAndRankModal({ getEngine, sdk, audio, onStateChanged }) {
  const overlay = document.getElementById('blueprintRankOverlay');
  const closeBtn = document.getElementById('closeBpRankBtn');
  const tabBlueprintBtn = document.getElementById('tabBlueprintBtn');
  const tabRankBtn = document.getElementById('tabRankBtn');
  const bpPanel = document.getElementById('bpTechPanel');
  const rankPanel = document.getElementById('rankBoardPanel');

  const bpSummaryBar = document.getElementById('bpSummaryBar');
  const bpCardsGrid = document.getElementById('bpCardsGrid');
  const bpFooterBar = document.getElementById('bpFooterBar');

  const rankBoardTabs = document.getElementById('rankBoardTabs');
  const rankPeriodTabs = document.getElementById('rankPeriodTabs');
  const rankMyBanner = document.getElementById('rankMyBanner');
  const rankListBody = document.getElementById('rankListBody');

  let activeTab = 'blueprint';
  let activeBoard = 2;
  let activePeriod = 'all';
  let rankFetchSeq = 0;

  if (closeBtn) closeBtn.innerHTML = svgIcon('close');

  function isOpen() {
    return Boolean(overlay && !overlay.classList.contains('hidden'));
  }

  function syncTabHeaders() {
    const engine = getEngine?.();
    const inc = engine?.buildingDestruction?.getHudState?.();
    const permitCount = inc?.permits ?? 0;
    const affCnt = inc?.affordableBlueprintCount ?? 0;
    if (tabBlueprintBtn) {
      tabBlueprintBtn.classList.toggle('is-active', activeTab === 'blueprint');
      const badge = affCnt > 0 ? `可解锁 ${affCnt}` : `${permitCount} 批文`;
      tabBlueprintBtn.innerHTML = `${svgIcon('blueprint')} 拆迁蓝图科技树 <span class="bp-tab-pill">${badge}</span>`;
    }
    if (tabRankBtn) {
      tabRankBtn.classList.toggle('is-active', activeTab === 'leaderboard');
      tabRankBtn.innerHTML = `${svgIcon('leaderboard')} 云海拆迁五榜`;
    }
    bpPanel?.classList.toggle('hidden', activeTab !== 'blueprint');
    rankPanel?.classList.toggle('hidden', activeTab !== 'leaderboard');
  }

  const _mountedBpCards = new Map();
  const _mountedOcCards = new Map();
  let ocContainer = null;

  function ensureBlueprintTreeMounted(blueprints) {
    if (!bpCardsGrid || _mountedBpCards.size === blueprints.length) return;
    bpCardsGrid.innerHTML = '';
    bpCardsGrid.className = 'bp-tree-layout';
    _mountedBpCards.clear();

    BLUEPRINT_BRANCHES.forEach((branch) => {
      const col = document.createElement('div');
      col.className = 'bp-branch-col';
      col.style.setProperty('--branch-col', branch.accent);

      const head = document.createElement('div');
      head.className = 'bp-branch-head';
      head.innerHTML = `
        <strong class="bp-branch-title">${escapeHtml(branch.title)}</strong>
        <span class="bp-branch-sub">${escapeHtml(branch.subtitle)}</span>
      `;
      col.appendChild(head);

      const branchNodes = blueprints
        .filter((b) => b.branch === branch.id)
        .sort((a, b) => (a.tier || 1) - (b.tier || 1));

      branchNodes.forEach((bpItem, idx) => {
        if (idx > 0) {
          const arrow = document.createElement('div');
          arrow.className = 'bp-tree-arrow';
          arrow.innerHTML = '<span></span>';
          col.appendChild(arrow);
        }

        const article = document.createElement('article');
        article.className = 'bp-tech-card';
        article.style.setProperty('--bp-col', bpItem.accent);
        article.innerHTML = `
          <div class="bp-visual-stage">
            <span class="bp-fig-code">T${bpItem.tier || 1}</span>
            <div class="bp-lv-overlay">
              <span class="bp-lv-txt"></span>
              <div class="bp-lv-pips"></div>
            </div>
            ${svgItemScene(bpItem.id)}
          </div>
          <div class="bp-card-head">
            <div class="bp-card-titles">
              <strong class="bp-title-el"></strong>
              <span class="bp-effect-tag"></span>
            </div>
          </div>
          <p class="bp-card-desc"></p>
          <button type="button" class="bp-buy-btn voxel-btn" data-buy-bp="${bpItem.id}"></button>
        `;

        const pipsWrap = article.querySelector('.bp-lv-pips');
        const pipEls = [];
        for (let pIdx = 0; pIdx < bpItem.maxLevel; pIdx++) {
          const pip = document.createElement('i');
          pip.className = 'bp-lv-pip';
          pipsWrap.appendChild(pip);
          pipEls.push(pip);
        }

        const buyBtn = article.querySelector('[data-buy-bp]');
        buyBtn.addEventListener('click', () => {
          audio?.unlock?.();
          const bd = getEngine?.()?.buildingDestruction;
          if (bd?.buyBlueprint(bpItem.id)) {
            syncTabHeaders();
            renderBlueprints();
            onStateChanged?.();
          }
        });

        col.appendChild(article);
        _mountedBpCards.set(bpItem.id, {
          article,
          lvTxt: article.querySelector('.bp-lv-txt'),
          pipEls,
          titleEl: article.querySelector('.bp-title-el'),
          effectEl: article.querySelector('.bp-effect-tag'),
          descEl: article.querySelector('.bp-card-desc'),
          buyBtn,
          lastBtnKey: '',
        });
      });

      bpCardsGrid.appendChild(col);
    });
  }

  function ensureOverclockSectionMounted(overclocks) {
    if (!bpCardsGrid?.parentElement || !Array.isArray(overclocks) || overclocks.length === 0) return;
    if (_mountedOcCards.size === overclocks.length && ocContainer?.isConnected) return;
    if (!ocContainer) {
      ocContainer = document.createElement('div');
      ocContainer.id = 'bpOverclockSection';
      ocContainer.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1px solid rgba(250,204,21,0.28);';
      bpCardsGrid.insertAdjacentElement('afterend', ocContainer);
    }
    ocContainer.innerHTML = `
      <div class="bp-branch-head" style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
        <strong class="bp-branch-title" style="color:#FDE047;">无限超频科研 · 批文永久强化</strong>
        <span class="bp-branch-sub">无等级上限 · 跨周目永久保留 · 消耗多余批文持续突破战力天花板</span>
      </div>
      <div class="bp-oc-grid" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;"></div>
    `;
    const grid = ocContainer.querySelector('.bp-oc-grid');
    _mountedOcCards.clear();
    overclocks.forEach((oc) => {
      const card = document.createElement('article');
      card.className = 'bp-tech-card is-unlocked';
      card.style.setProperty('--bp-col', oc.accent);
      card.innerHTML = `
        <div class="bp-card-head">
          <div class="bp-card-titles">
            <strong class="bp-title-el">${escapeHtml(oc.name)}</strong>
            <span class="bp-effect-tag"></span>
          </div>
          <span class="bp-lv-txt" style="font-weight:700;color:#FDE047;"></span>
        </div>
        <p class="bp-card-desc"></p>
        <button type="button" class="bp-buy-btn voxel-btn" data-buy-oc="${oc.id}"></button>
      `;
      const buyBtn = card.querySelector('[data-buy-oc]');
      buyBtn.addEventListener('click', () => {
        audio?.unlock?.();
        const bd = getEngine?.()?.buildingDestruction;
        if (bd?.buyOverclock?.(oc.id)) {
          syncTabHeaders();
          renderBlueprints();
          onStateChanged?.();
        }
      });
      grid.appendChild(card);
      _mountedOcCards.set(oc.id, {
        card,
        lvTxt: card.querySelector('.bp-lv-txt'),
        effectEl: card.querySelector('.bp-effect-tag'),
        descEl: card.querySelector('.bp-card-desc'),
        buyBtn,
      });
    });
  }

  function renderBlueprints() {
    const engine = getEngine?.();
    const bd = engine?.buildingDestruction;
    if (!bd || !bpCardsGrid) return;
    const hud = bd.getHudState();

    if (bpSummaryBar) {
      bpSummaryBar.innerHTML = `
        <div class="bp-stat-chip gold">
          <span class="bp-stat-lbl">${svgIcon('blueprint')} 龙王拆迁批文</span>
          <strong class="bp-stat-val">${hud.permits} 枚</strong>
        </div>
        <div class="bp-stat-chip purple">
          <span class="bp-stat-lbl">${svgIcon('rebuild')} 镀金转生周目</span>
          <strong class="bp-stat-val">第 ${hud.cityPrestigeLevel} 周目 (${hud.valuationMultText})</strong>
        </div>
        <div class="bp-stat-chip cyan">
          <span class="bp-stat-lbl">${svgIcon('city')} 累计夷平建筑</span>
          <strong class="bp-stat-val">${fmtScore(hud.totalDemolished)} 栋</strong>
        </div>
        <div class="bp-stat-chip emerald">
          <span class="bp-stat-lbl">${svgIcon('goldBar')} 累计黑卡金砖</span>
          <strong class="bp-stat-val">${fmtCompactNum(hud.lifetimeGold)}</strong>
        </div>
      `;
    }

    ensureBlueprintTreeMounted(hud.blueprints);

    hud.blueprints.forEach((bpItem) => {
      const refs = _mountedBpCards.get(bpItem.id);
      if (!refs) return;

      const vis = bpItem.visibility || 'visible';
      const isVeiled = vis === 'veiled';
      const isHidden = vis === 'hidden';

      refs.article.className = [
        'bp-tech-card',
        bpItem.level > 0 ? 'is-unlocked' : '',
        bpItem.canAfford ? 'can-afford' : '',
        bpItem.isMax ? 'is-max-node' : '',
        isVeiled ? 'is-veiled' : '',
        isHidden ? 'is-hidden' : '',
      ].filter(Boolean).join(' ');

      refs.lvTxt.textContent = isHidden ? '机密' : `Lv.${bpItem.level}/${bpItem.maxLevel}`;
      refs.pipEls.forEach((pip, idx) => {
        pip.classList.toggle('is-on', idx < bpItem.level);
      });

      if (isHidden) {
        refs.titleEl.textContent = '??? 机密终极工具';
        refs.effectEl.textContent = '待解锁前置';
        refs.descEl.textContent = `解锁同分支【${bpItem.requiresName || '前置蓝图'}】后揭晓图纸细节。`;
      } else if (isVeiled) {
        refs.titleEl.textContent = bpItem.name;
        refs.effectEl.textContent = `需前置：${bpItem.requiresName}`;
        refs.descEl.textContent = bpItem.desc;
      } else {
        refs.titleEl.textContent = bpItem.name;
        refs.effectEl.textContent = bpItem.effectText;
        refs.descEl.textContent = bpItem.desc;
      }

      const btnLocked = Boolean(bpItem.isMax || !bpItem.reqMet || isHidden || isVeiled);
      refs.buyBtn.className = `bp-buy-btn voxel-btn ${bpItem.isMax ? 'is-max' : bpItem.canAfford ? 'is-ready' : 'is-locked'}`;
      refs.buyBtn.disabled = btnLocked;

      const btnKey = `${bpItem.isMax ? 1 : 0}_${bpItem.reqMet ? 1 : 0}_${vis}_${bpItem.cost}`;
      if (refs.lastBtnKey !== btnKey) {
        refs.lastBtnKey = btnKey;
        if (bpItem.isMax) {
          refs.buyBtn.innerHTML = `${svgIcon('star')} 已盖章满阶 MAX`;
        } else if (!bpItem.reqMet) {
          refs.buyBtn.innerHTML = `需先激活【${escapeHtml(bpItem.requiresName)}】`;
        } else {
          refs.buyBtn.innerHTML = `${svgIcon('blueprint')} 盖章批准 · -${bpItem.cost} 批文`;
        }
      }
    });

    if (Array.isArray(hud.overclocks) && hud.overclocks.length > 0) {
      ensureOverclockSectionMounted(hud.overclocks);
      hud.overclocks.forEach((oc) => {
        const refs = _mountedOcCards.get(oc.id);
        if (!refs) return;
        refs.card.classList.toggle('can-afford', Boolean(oc.canAfford));
        refs.lvTxt.textContent = `Lv.${oc.level} · ∞`;
        refs.effectEl.textContent = oc.effectText;
        refs.descEl.textContent = oc.desc;
        refs.buyBtn.className = `bp-buy-btn voxel-btn ${oc.canAfford ? 'is-ready' : 'is-locked'}`;
        refs.buyBtn.disabled = !oc.canAfford;
        refs.buyBtn.innerHTML = `${svgIcon('blueprint')} 永久超频 · -${oc.cost} 批文`;
      });
    }

    if (bpFooterBar) {
      const p = hud.prestigePreview || {};
      const showActionBtn = Boolean(engine?.running && hud.canRebuild);
      const actionBtnHtml = showActionBtn
        ? `<button type="button" id="bpModalPrestigeBtn" class="btn-voxel ${p.ready ? 'gold-primary' : 'emerald'}">
            ${svgIcon('rebuild')} ${p.ready ? `立即镀金转生 → 第 ${p.nextLevel} 周目 (${p.nextMultText})` : '翻新重建受损建筑'}
          </button>`
        : '';

      bpFooterBar.innerHTML = `
        <div class="prestige-preview-card ${p.ready ? 'is-ready' : ''}">
          <div class="prestige-slot">
            <span class="prestige-slot-lbl">金砖产值倍率</span>
            <strong class="prestige-slot-val">${escapeHtml(p.currentMultText || '1.00x')} → <em>${escapeHtml(p.nextMultText || '2.85x')}</em></strong>
          </div>
          <div class="prestige-slot">
            <span class="prestige-slot-lbl">本次转生批文</span>
            <strong class="prestige-slot-val">${p.ready ? `+${p.permitGain} 枚批文` : `再拆 ${p.needCount ?? 4} 栋解锁`}</strong>
          </div>
          <div class="prestige-slot">
            <span class="prestige-slot-lbl">下周目永久特权</span>
            <strong class="prestige-slot-val">${escapeHtml(p.qolUnlock || '基础等级永久保留')}</strong>
          </div>
        </div>
        <div class="bp-footer-actions">
          <span class="bp-earn-tip">
            ${svgIcon('bounty')} 批文来源：完成悬赏合约 · 万层塔破百层 <b>+2枚</b> · 夷平摩天塔 <b>+2~3枚</b> · 镀金转生 <b>+2~10枚</b>
          </span>
          ${actionBtnHtml}
        </div>
      `;

      document.getElementById('bpModalPrestigeBtn')?.addEventListener('click', () => {
        audio?.unlock?.();
        if (bd.triggerCityPrestigeRebuild()) {
          close();
          onStateChanged?.();
        }
      });
    }
  }

  try {
    renderBlueprints();
  } catch {
    // Engine initializes immediately after
  }

  function renderLeaderboardControls() {
    if (rankBoardTabs) {
      rankBoardTabs.innerHTML = TOY_DEMOLITION_BOARDS.map((b) => `
        <button
          type="button"
          class="rank-board-pill voxel-btn ${b.board === activeBoard ? 'is-active' : ''}"
          data-board-id="${b.board}"
        >#${b.board} ${b.title}</button>
      `).join('');
      rankBoardTabs.querySelectorAll('[data-board-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          audio?.playUiClick?.();
          activeBoard = Number(btn.dataset.boardId) || 1;
          renderLeaderboardControls();
          loadAndRenderLeaderboard(false);
        });
      });
    }

    if (rankPeriodTabs) {
      const periods = [
        { id: 'all', label: '总榜' },
        { id: 'week', label: '周榜' },
        { id: 'day', label: '日榜' },
      ];
      const boardMeta = TOY_DEMOLITION_BOARDS.find((x) => x.board === activeBoard) || TOY_DEMOLITION_BOARDS[0];
      rankPeriodTabs.innerHTML = `
        <span class="rank-board-desc">${svgIcon('trophy')} ${boardMeta.desc}</span>
        <div class="rank-period-group">
          ${periods.map((p) => `
            <button
              type="button"
              class="rank-period-btn voxel-btn ${p.id === activePeriod ? 'is-active' : ''}"
              data-period-id="${p.id}"
            >${p.label}</button>
          `).join('')}
          <button type="button" id="rankRefreshBtn" class="rank-period-btn voxel-btn" title="同步并刷新榜单">${svgIcon('reroll')}</button>
        </div>
      `;
      rankPeriodTabs.querySelectorAll('[data-period-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          audio?.playUiClick?.();
          activePeriod = btn.dataset.periodId || 'all';
          renderLeaderboardControls();
          loadAndRenderLeaderboard(false);
        });
      });
      document.getElementById('rankRefreshBtn')?.addEventListener('click', () => {
        audio?.playUiClick?.();
        loadAndRenderLeaderboard(true);
      });
    }
  }

  async function loadAndRenderLeaderboard(force = false) {
    if (!rankListBody || !sdk) return;
    const seq = ++rankFetchSeq;
    const engine = getEngine?.();
    const bd = engine?.buildingDestruction;
    bd?.syncLeaderboards?.();

    const boardMeta = TOY_DEMOLITION_BOARDS.find((x) => x.board === activeBoard) || TOY_DEMOLITION_BOARDS[0];
    const localScores = bd?.getLeaderboardScores?.() || {};
    const myLocalScore = localScores[activeBoard] || 0;

    rankListBody.innerHTML = `<div class="rank-loading">正在同步 B站 Toy 云海拆迁榜数据...</div>`;

    const [myRes, listRes] = await Promise.all([
      sdk.getMyRank({ board: activeBoard, period: activePeriod, force }),
      sdk.getRankList({ board: activeBoard, period: activePeriod, limit: 15, force }),
    ]);
    if (seq !== rankFetchSeq) return;

    let rows = Array.isArray(listRes?.list) ? listRes.list.slice() : [];
    let myRankNum = myRes?.ranked ? myRes.rank : 0;
    let myDisplayScore = Math.max(myLocalScore, Number(myRes?.score) || 0);

    if (listRes?.mocked) {
      const periodScale = activePeriod === 'day' ? 0.42 : activePeriod === 'week' ? 0.72 : 1.0;
      const rivals = (YUNHAI_MOCK_RIVALS[activeBoard] || YUNHAI_MOCK_RIVALS[1]).map((r) => ({
        nickname: r.nickname,
        avatar: '',
        score: Math.max(1, Math.round(r.score * periodScale)),
        isSelf: false,
      }));
      if (myDisplayScore > 0) {
        const heroCodename = engine?.heroDna?.codename || '我（主演）';
        rivals.push({
          nickname: `${heroCodename}（我）`,
          avatar: '',
          score: myDisplayScore,
          isSelf: true,
        });
      }
      rivals.sort((a, b) => b.score - a.score);
      rows = rivals.map((item, idx) => ({
        rank: idx + 1,
        nickname: item.nickname,
        avatar: item.avatar,
        score: item.score,
        isSelf: item.isSelf,
      }));
      const selfRow = rows.find((r) => r.isSelf);
      myRankNum = selfRow ? selfRow.rank : 0;
    }

    if (rankMyBanner) {
      const modeBadge = listRes?.mocked ? '本地沙盘榜 (上线B站自动切换全服实时榜)' : 'B站 Toy 全服实时榜';
      rankMyBanner.innerHTML = `
        <div class="my-rank-left">
          <span class="my-rank-pos">${myRankNum > 0 ? `NO.${myRankNum}` : '未上榜'}</span>
          <span class="my-rank-title">我的最高纪录：<b>${fmtScore(myDisplayScore)}</b> ${boardMeta.unit}</span>
        </div>
        <span class="my-rank-env">${modeBadge}</span>
      `;
    }

    if (rows.length === 0) {
      rankListBody.innerHTML = `<div class="rank-loading">暂无上榜记录，快去云海市破拆大楼冲上榜首吧！</div>`;
      return;
    }

    rankListBody.innerHTML = rows.map((row) => {
      const topClass = row.rank === 1 ? 'top-1' : row.rank === 2 ? 'top-2' : row.rank === 3 ? 'top-3' : '';
      const medalHtml = row.rank <= 3
        ? `<span class="rank-medal ${topClass}">${svgIcon('crown')} ${row.rank}</span>`
        : `<span class="rank-num">#${row.rank}</span>`;
      return `
        <div class="rank-row ${row.isSelf ? 'is-self' : ''} ${topClass}">
          ${medalHtml}
          <span class="rank-name">${escapeHtml(row.nickname)}</span>
          <strong class="rank-score">${fmtScore(row.score)} <small>${boardMeta.unit}</small></strong>
        </div>
      `;
    }).join('');
  }

  function switchTab(tab) {
    activeTab = tab === 'leaderboard' ? 'leaderboard' : 'blueprint';
    syncTabHeaders();
    if (activeTab === 'blueprint') {
      renderBlueprints();
    } else {
      renderLeaderboardControls();
      loadAndRenderLeaderboard(false);
    }
  }

  function open(tab = 'blueprint') {
    if (!overlay) return;
    audio?.unlock?.();
    audio?.playUiClick?.();
    audio?.setMenuDucking?.(true);
    const engine = getEngine?.();
    if (engine?.running) {
      engine.modalPaused = true;
    }
    overlay.classList.remove('hidden');
    animateOverlayOpen(overlay);
    switchTab(tab);
  }

  function close() {
    if (!overlay || overlay.classList.contains('hidden')) return;
    audio?.playUiClick?.();
    audio?.setMenuDucking?.(false);
    overlay.classList.add('hidden');
    const engine = getEngine?.();
    if (engine) {
      engine.modalPaused = false;
    }
    onStateChanged?.();
  }

  function toggle(tab = 'blueprint') {
    if (isOpen()) {
      if (activeTab !== tab) {
        switchTab(tab);
      } else {
        close();
      }
    } else {
      open(tab);
    }
  }

  closeBtn?.addEventListener('click', close);
  tabBlueprintBtn?.addEventListener('click', () => {
    audio?.playUiClick?.();
    switchTab('blueprint');
  });
  tabRankBtn?.addEventListener('click', () => {
    audio?.playUiClick?.();
    switchTab('leaderboard');
  });
  overlay?.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  window.addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.code === 'Escape' || (!e.altKey && e.code === 'KeyB')) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }, true);

  return {
    open,
    close,
    toggle,
    isOpen,
    refreshIfOpen: () => {
      if (!isOpen()) return;
      syncTabHeaders();
      if (activeTab === 'blueprint') renderBlueprints();
    },
  };
}
