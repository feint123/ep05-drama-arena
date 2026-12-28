/**
 * EngagementGate: Bilibili Toy follow / triple-action (一键三连) unlock gate
 * for bonus easter-egg items, skins, or ranked/endless modes.
 *
 * Compliance rule (Bilibili Toy official):
 *   NEVER lock core/base gameplay behind follow/triple/charge.
 *   Use this strictly for bonus items, skins, easter eggs, or ranked modes.
 */

const ICON_LOCK_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
const ICON_UNLOCK_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`;
const ICON_CHECK_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
const ICON_CIRCLE_SVG = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>`;
const ICON_REFRESH_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`;

let stylesInjected = false;

export function injectEngagementGateStyles() {
  if (stylesInjected || typeof document === 'undefined') return;
  stylesInjected = true;
  const style = document.createElement('style');
  style.id = 'vibegame-engagement-gate-styles';
  style.textContent = `
    .vg-gate-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9999;
      background: rgba(15, 23, 42, 0.72);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif;
    }
    .vg-gate-modal {
      width: 100%;
      max-width: 380px;
      background: #F7F6F2;
      color: #0F172A;
      border: 3px solid #0F172A;
      border-radius: 16px;
      box-shadow: 0 12px 0 #0F172A;
      padding: 20px;
      box-sizing: border-box;
    }
    .vg-gate-kicker {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #1D4ED8;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.06em;
      padding: 4px 10px;
      border-radius: 999px;
      margin-bottom: 10px;
    }
    .vg-gate-title {
      font-size: 20px;
      font-weight: 900;
      margin: 0 0 6px;
      line-height: 1.3;
    }
    .vg-gate-desc {
      font-size: 13px;
      color: #475569;
      margin: 0 0 14px;
      line-height: 1.5;
    }
    .vg-gate-checklist {
      background: #FFFFFF;
      border: 2px solid #D6D3C9;
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .vg-gate-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 13px;
      font-weight: 700;
    }
    .vg-gate-item-status {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      color: #64748B;
    }
    .vg-gate-item.is-done .vg-gate-item-status {
      color: #059669;
    }
    .vg-gate-actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .vg-gate-row {
      display: flex;
      gap: 8px;
    }
    .vg-gate-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 42px;
      padding: 0 14px;
      border-radius: 10px;
      border: 2px solid #0F172A;
      font-size: 13px;
      font-weight: 800;
      cursor: pointer;
      flex: 1;
      transition: transform 0.1s ease;
    }
    .vg-gate-btn:active { transform: translateY(2px); }
    .vg-gate-btn--primary {
      background: #FACC15;
      color: #0F172A;
      box-shadow: 0 3px 0 #0F172A;
    }
    .vg-gate-btn--bili {
      background: #FB7299;
      color: #FFFFFF;
      box-shadow: 0 3px 0 #0F172A;
    }
    .vg-gate-btn--ghost {
      background: #EAE7DF;
      color: #0F172A;
    }
    .vg-gate-btn--mock {
      background: #EEF0FA;
      color: #1D4ED8;
      border-style: dashed;
    }
    .vg-gate-msg {
      margin-top: 10px;
      font-size: 12px;
      color: #475569;
      text-align: center;
      min-height: 16px;
    }
    .vg-unlock-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      border: 2px solid #0F172A;
      background: #F7F6F2;
      color: #0F172A;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }
    .vg-unlock-badge.is-unlocked {
      background: #D1FAE5;
      border-color: #059669;
      color: #065F46;
    }
  `;
  document.head.appendChild(style);
}

const REQUIREMENT_LABELS = {
  follow: '关注 UP 主即可解锁',
  like: '给关联视频点个赞即可解锁',
  triple: '给关联视频一键三连即可解锁',
  follow_or_triple: '关注 UP 主 或 视频一键三连 任选其一即可解锁',
  follow_and_triple: '关注 UP 主并给视频一键三连解锁',
  charge: '包月充电专属福利',
};

/**
 * Creates a persistent engagement unlock gate for a bonus item, easter egg, or ranked mode.
 */
export function createEngagementGate({
  sdk,
  rewardId = 'bonus_ranked',
  rewardTitle = '隐藏彩蛋 / 排位模式',
  rewardDesc = '基础玩法完全免费开放；完成关注或三连即可永久解锁此专属内容。',
  requirement = 'follow_or_triple',
  videoBvid = '',
  authorMid = '',
  persistUnlock = true,
  onUnlock,
} = {}) {
  const storageKey = `toy_unlock_${sdk?.gameId || 'vibegame'}_${rewardId}`;

  const readPersisted = () => {
    if (!persistUnlock || typeof localStorage === 'undefined') return false;
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  };

  const writePersisted = () => {
    if (!persistUnlock || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(storageKey, '1');
    } catch {}
    if (sdk?.saveCloud) {
      sdk.saveCloud({ [`unlock_${rewardId}`]: '1' }).catch(() => {});
    }
  };

  async function verify({ force = false } = {}) {
    if (!force && readPersisted()) {
      return { unlocked: true, cached: true, requirement, missing: [] };
    }
    if (!sdk?.checkUnlock) {
      return { unlocked: false, requirement, missing: ['follow'] };
    }
    const targetVideos = videoBvid ? [videoBvid] : undefined;
    const res = await sdk.checkUnlock(requirement, { videos: targetVideos, force });
    if (res.unlocked) {
      writePersisted();
    }
    return res;
  }

  function openModal({ onUnlocked } = {}) {
    if (typeof document === 'undefined') return;
    injectEngagementGateStyles();

    const backdrop = document.createElement('div');
    backdrop.className = 'vg-gate-backdrop';

    const modal = document.createElement('div');
    modal.className = 'vg-gate-modal';
    modal.innerHTML = `
      <div class="vg-gate-kicker">${ICON_LOCK_SVG}<span>B站专属解锁</span></div>
      <h3 class="vg-gate-title"></h3>
      <p class="vg-gate-desc"></p>
      <div class="vg-gate-checklist"></div>
      <div class="vg-gate-actions"></div>
      <div class="vg-gate-msg"></div>
    `;
    modal.querySelector('.vg-gate-title').textContent = rewardTitle;
    modal.querySelector('.vg-gate-desc').textContent = `${rewardDesc}（${REQUIREMENT_LABELS[requirement] || REQUIREMENT_LABELS.follow_or_triple}）`;

    const checklistEl = modal.querySelector('.vg-gate-checklist');
    const actionsEl = modal.querySelector('.vg-gate-actions');
    const msgEl = modal.querySelector('.vg-gate-msg');

    const close = () => backdrop.remove();
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });

    const renderChecklist = (status) => {
      const items = [];
      if (requirement.includes('follow')) {
        items.push({ label: '关注 UP 主', done: Boolean(status?.isFollowing) });
      }
      if (requirement.includes('triple') || requirement === 'like') {
        items.push({ label: '视频点赞', done: Boolean(status?.liked) });
      }
      if (requirement.includes('triple')) {
        items.push({ label: '视频投币', done: (status?.coinCount || 0) > 0 });
        items.push({ label: '视频收藏', done: Boolean(status?.favorited) });
      }
      if (requirement === 'charge') {
        items.push({ label: '包月充电支持', done: Boolean(status?.isCharging) });
      }

      checklistEl.innerHTML = items
        .map(
          (it) => `
          <div class="vg-gate-item ${it.done ? 'is-done' : ''}">
            <span>${it.label}</span>
            <span class="vg-gate-item-status">${it.done ? `${ICON_CHECK_SVG} 已完成` : `${ICON_CIRCLE_SVG} 未完成`}</span>
          </div>`
        )
        .join('');
    };

    const handleVerified = (res) => {
      renderChecklist(res.status);
      if (res.unlocked) {
        msgEl.textContent = res.reason === 'author'
          ? '检测到 UP 主本人，已自动为你解锁！'
          : res.reason === 'preview'
            ? '检测到创作者预览模式，已自动为你解锁！'
            : '验证通过，已为你永久解锁！';
        if (typeof onUnlock === 'function') onUnlock(res);
        if (typeof onUnlocked === 'function') onUnlocked(res);
        setTimeout(close, 520);
      } else {
        msgEl.textContent = '暂未检测到对应状态，完成后点击“刷新验证”即可';
      }
    };

    // Navigation buttons row (in-site Bilibili only)
    const navRow = document.createElement('div');
    navRow.className = 'vg-gate-row';

    if (requirement.includes('follow') || requirement === 'charge') {
      const followBtn = document.createElement('button');
      followBtn.type = 'button';
      followBtn.className = 'vg-gate-btn vg-gate-btn--bili';
      followBtn.textContent = requirement === 'charge' ? '前往 UP 主页充电' : '去关注 UP 主';
      followBtn.addEventListener('click', async () => {
        const mid = authorMid || sdk?.authorMid || (await sdk?.getAuthorProfile?.())?.mid || '';
        const navRes = await sdk?.navigate?.('space', mid);
        if (!navRes?.ok) {
          msgEl.textContent = '请返回视频页点击 UP 主头像关注后再刷新验证';
        }
      });
      navRow.appendChild(followBtn);
    }

    if (requirement.includes('triple') || requirement === 'like') {
      const videoBtn = document.createElement('button');
      videoBtn.type = 'button';
      videoBtn.className = 'vg-gate-btn vg-gate-btn--bili';
      videoBtn.textContent = '去视频一键三连';
      videoBtn.addEventListener('click', async () => {
        const bvid = videoBvid || sdk?.linkedVideos?.[0] || '';
        const navRes = await sdk?.navigate?.('video', bvid);
        if (!navRes?.ok) {
          msgEl.textContent = '请向下滑回视频页长按点赞完成三连后，再点刷新验证';
        }
      });
      navRow.appendChild(videoBtn);
    }
    if (navRow.children.length > 0) actionsEl.appendChild(navRow);

    // Refresh verify button
    const verifyBtn = document.createElement('button');
    verifyBtn.type = 'button';
    verifyBtn.className = 'vg-gate-btn vg-gate-btn--primary';
    verifyBtn.innerHTML = `${ICON_REFRESH_SVG}<span>我已完成，刷新验证</span>`;
    verifyBtn.addEventListener('click', async () => {
      msgEl.textContent = '正在向 B站 同步状态...';
      const res = await verify({ force: true });
      handleVerified(res);
    });
    actionsEl.appendChild(verifyBtn);

    // Localhost-only dev helper to test locked/unlocked flows without deploying
    if (!sdk?.isAvailable && sdk?.setMockEngagement) {
      const mockBtn = document.createElement('button');
      mockBtn.type = 'button';
      mockBtn.className = 'vg-gate-btn vg-gate-btn--mock';
      mockBtn.textContent = '本地调试：模拟已关注/三连解锁';
      mockBtn.addEventListener('click', async () => {
        sdk.setMockEngagement({ isFollowing: true, liked: true, coinCount: 2, favorited: true, isCharging: true });
        const res = await verify({ force: true });
        handleVerified(res);
      });
      actionsEl.appendChild(mockBtn);
    }

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'vg-gate-btn vg-gate-btn--ghost';
    cancelBtn.textContent = '先玩基础模式';
    cancelBtn.addEventListener('click', close);
    actionsEl.appendChild(cancelBtn);

    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    // Initial live check
    verify({ force: true }).then((res) => {
      renderChecklist(res.status);
      if (res.unlocked) {
        handleVerified(res);
      }
    });
  }

  async function requireOrPrompt(onGranted) {
    const res = await verify({ force: false });
    if (res.unlocked) {
      if (typeof onGranted === 'function') onGranted(res);
      return true;
    }
    openModal({ onUnlocked: onGranted });
    return false;
  }

  return {
    rewardId,
    requirement,
    verify,
    openModal,
    requireOrPrompt,
  };
}

/**
 * Mounts a compact interactive lock/unlock badge button (e.g. on a Ranked Mode or Easter Egg slot).
 */
export function mountUnlockBadge(container, gateOptions = {}) {
  if (!container || typeof document === 'undefined') return null;
  injectEngagementGateStyles();

  const gate = createEngagementGate(gateOptions);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'vg-unlock-badge';

  const label = gateOptions.badgeLabel || gateOptions.rewardTitle || '彩蛋解锁';
  const unlockedLabel = gateOptions.unlockedLabel || '已解锁';

  const syncUi = (unlocked) => {
    btn.classList.toggle('is-unlocked', unlocked);
    btn.innerHTML = unlocked
      ? `${ICON_UNLOCK_SVG}<span>${unlockedLabel}</span>`
      : `${ICON_LOCK_SVG}<span>${label}</span>`;
  };

  syncUi(false);
  gate.verify({ force: false }).then((res) => syncUi(res.unlocked));

  btn.addEventListener('click', async () => {
    await gate.requireOrPrompt((res) => {
      syncUi(true);
      if (typeof gateOptions.onAction === 'function') gateOptions.onAction(res);
    });
  });

  container.appendChild(btn);
  return {
    el: btn,
    gate,
    refresh: async () => {
      const res = await gate.verify({ force: true });
      syncUi(res.unlocked);
      return res;
    },
    destroy: () => btn.remove(),
  };
}
