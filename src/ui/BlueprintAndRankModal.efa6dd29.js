/**
 * BlueprintAndRankModal — 第四步【龙王拆迁批文 · 六大蓝图黑科技】永久元成长树 & B站 Toy 官方【云海拆迁五榜】双页签体素弹窗
 *
 * 严格遵循：
 * - 100% 几何像素 SVG 图标（零 Emoji）
 * - 100% 虚构短剧都会【云海市 · 黄金湾】世界观
 * - 原生对接 `@vibegame/toy-engine` 的 `BiliToySDK.submitScore / getRankList / getMyRank`（5 个独立榜单 × 总榜/周榜/日榜）
 */

import { animateOverlayOpen } from '../../engine/index.bac09bba.js';
import { svgIcon, svgItemScene } from './SvgIcons.6bfaafd1.js';
import { TOY_DEMOLITION_BOARDS } from '../game/BuildingDestructionSystem.cbf2a05a.js';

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
  let activeBoard = 2; // Default to Wealth / Demolition Gold Board!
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
    if (tabBlueprintBtn) {
      tabBlueprintBtn.classList.toggle('is-active', activeTab === 'blueprint');
      tabBlueprintBtn.innerHTML = `${svgIcon('blueprint')} 龙王拆迁蓝图 <span class="bp-tab-pill">${permitCount} 批文</span>`;
    }
    if (tabRankBtn) {
      tabRankBtn.classList.toggle('is-active', activeTab === 'leaderboard');
      tabRankBtn.innerHTML = `${svgIcon('leaderboard')} 云海拆迁五榜`;
    }
    bpPanel?.classList.toggle('hidden', activeTab !== 'blueprint');
    rankPanel?.classList.toggle('hidden', activeTab !== 'leaderboard');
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
          <strong class="bp-stat-val">${fmtScore(hud.lifetimeGold)}</strong>
        </div>
      `;
    }

    bpCardsGrid.innerHTML = hud.blueprints.map((bp, bpIdx) => {
      const pips = Array.from({ length: bp.maxLevel }, (_, idx) => (
        `<i class="bp-lv-pip ${idx < bp.level ? 'is-on' : ''}"></i>`
      )).join('');
      const figCode = `FIG.0${bpIdx + 1}`;
      const btnLabel = bp.isMax
        ? `${svgIcon('star')} 已盖章满阶 MAX`
        : `${svgIcon('blueprint')} 盖章批准 · -${bp.cost} 批文`;
      return `
        <article class="bp-tech-card ${bp.level > 0 ? 'is-unlocked' : ''} ${bp.canAfford ? 'can-afford' : ''}" style="--bp-col:${bp.accent}">
          <div class="bp-visual-stage">
            <span class="bp-fig-code">${figCode}</span>
            <div class="bp-lv-overlay">
              <span class="bp-lv-txt">Lv.${bp.level}/${bp.maxLevel}</span>
              <div class="bp-lv-pips">${pips}</div>
            </div>
            ${svgItemScene(bp.id)}
          </div>
          <div class="bp-card-head">
            <div class="bp-card-titles">
              <strong>${bp.name}</strong>
              <span class="bp-effect-tag">${bp.effectText}</span>
            </div>
          </div>
          <p class="bp-card-desc">${bp.desc}</p>
          <button
            type="button"
            class="bp-buy-btn voxel-btn ${bp.isMax ? 'is-max' : bp.canAfford ? 'is-ready' : 'is-locked'}"
            data-buy-bp="${bp.id}"
            ${bp.isMax ? 'disabled' : ''}
          >${btnLabel}</button>
        </article>
      `;
    }).join('');

    bpCardsGrid.querySelectorAll('[data-buy-bp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio?.unlock?.();
        const id = btn.dataset.buyBp;
        const ok = bd.buyBlueprint(id);
        if (ok) {
          syncTabHeaders();
          renderBlueprints();
          onStateChanged?.();
        }
      });
    });

    if (bpFooterBar) {
      const showPrestigeBtn = Boolean(engine?.running && hud.canRebuild);
      const prestigeBtnHtml = showPrestigeBtn
        ? `<button type="button" id="bpModalPrestigeBtn" class="btn-voxel ${hud.prestigeReady ? 'gold-primary' : 'emerald'}">
            ${svgIcon('rebuild')} ${hud.prestigeReady ? '立即镀金转生 (+50%估值 & 获拆迁批文 & 摩天加盖!)' : '翻新重建受损建筑'}
          </button>`
        : '';
      bpFooterBar.innerHTML = `
        <span class="bp-earn-tip">
          ${svgIcon('sparkle')} 批文获取：万层巨塔每破百层 <b>+2枚</b> · 推平内环摩天塔 <b>+2~3枚</b> · 狂拆续秒结算 <b>+1~3枚</b> · 镀金转生(推平>=4栋) <b>+2~10枚</b>
        </span>
        ${prestigeBtnHtml}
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

    // In localhost / browser mock preview (`listRes.mocked === true`), replace generic mock seeds with Yunhai Chaebol rivals!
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
