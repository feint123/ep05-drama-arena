/**
 * toy-engine/ui/ResultShareCard.js
 * B站 Toy 战绩小票 / 像素风战报海报生成器（自带评论区晒图引流钩子与像素冲印动效）
 * - 自动拉取 sdk.getUserProfile() 昵称与 sdk.getQrCode() 二维码（挂载即并行预热 + 超时保护）
 * - 支持将当前 Canvas 画面截屏合成到战报海报
 * - 修复长构筑文案与左侧标签重叠 bug，自动智能换行并动态撑高画布
 * - 支持 swiss / dark / gold / pixel / pixel_gold 五套主题（pixel 系列为纯正 16-bit 像素风）
 * - 点击“保存战绩海报”提供像素风加载进度动效，并确保首帧立即渲染不卡顿
 */

const THEMES = {
  swiss: {
    bg: '#F8F7F4',
    panel: '#FFFFFF',
    headerBg: '#121212',
    headerInk: '#F8F7F4',
    accentBg: '#D92B2B',
    accentInk: '#FFFFFF',
    ink: '#121212',
    muted: '#66645F',
    border: '#121212',
    frame: '#121212',
    isPixel: false,
  },
  dark: {
    bg: '#0E1117',
    panel: '#161B26',
    headerBg: '#1F2937',
    headerInk: '#F9FAFB',
    accentBg: '#FB7299',
    accentInk: '#FFFFFF',
    ink: '#F3F4F6',
    muted: '#9CA3AF',
    border: '#374151',
    frame: '#FB7299',
    isPixel: false,
  },
  gold: {
    bg: '#16120B',
    panel: '#221C11',
    headerBg: '#B45309',
    headerInk: '#FFFBEB',
    accentBg: '#FACC15',
    accentInk: '#1C1408',
    ink: '#FEF3C7',
    muted: '#D6B97E',
    border: '#78350F',
    frame: '#FACC15',
    isPixel: false,
  },
  pixel: {
    bg: '#090D18',
    panel: '#12192B',
    headerBg: '#FB7299',
    headerInk: '#090D18',
    accentBg: '#FACC15',
    accentInk: '#090D18',
    ink: '#F8FAFC',
    muted: '#94A3B8',
    border: '#2E3C5E',
    frame: '#22D3EE',
    shadow: '#04060B',
    isPixel: true,
  },
  pixel_gold: {
    bg: '#130F08',
    panel: '#1F180D',
    headerBg: '#D97706',
    headerInk: '#FFFBEB',
    accentBg: '#FACC15',
    accentInk: '#130F08',
    ink: '#FEF3C7',
    muted: '#D6B97E',
    border: '#5C441D',
    frame: '#FACC15',
    shadow: '#080603',
    isPixel: true,
  },
};

function withTimeout(promise, ms, fallback = null) {
  let timer = null;
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(fallback), ms);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function loadImg(src, timeoutMs = 600) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    let settled = false;
    const done = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const timer = setTimeout(() => done(null), timeoutMs);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      clearTimeout(timer);
      done(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 16-bit 像素切角矩形（四角各缺一个 4px 像素块） */
function pixelCutRect(ctx, x, y, w, h, cut = 4) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w - cut, y + cut);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x + cut, y + h - cut);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.lineTo(x + cut, y + cut);
  ctx.closePath();
}

/** 智能文本换行（优先在 " + " / "、" / 空格处断行，超出则按字符精准折行） */
function wrapCanvasText(ctx, text, maxWidth, maxLines = 3) {
  const str = String(text ?? '');
  if (!str) return [''];
  if (ctx.measureText(str).width <= maxWidth) return [str];

  const tokens = str.includes(' + ')
    ? str.split(' + ').map((part, idx, arr) => (idx < arr.length - 1 ? `${part} + ` : part))
    : Array.from(str);

  const lines = [];
  let current = '';

  const pushWrappedPiece = (piece) => {
    for (const ch of Array.from(piece)) {
      if (ctx.measureText(current + ch).width <= maxWidth) {
        current += ch;
      } else {
        if (current) lines.push(current.trimEnd());
        current = ch.trimStart();
      }
    }
  };

  for (const token of tokens) {
    if (ctx.measureText(current + token).width <= maxWidth) {
      current += token;
    } else if (current) {
      lines.push(current.trimEnd());
      current = '';
      if (ctx.measureText(token).width <= maxWidth) {
        current = token.trimStart();
      } else {
        pushWrappedPiece(token);
      }
    } else {
      pushWrappedPiece(token);
    }
  }
  if (current) lines.push(current.trimEnd());

  if (lines.length > maxLines) {
    const trimmed = lines.slice(0, maxLines);
    let last = trimmed[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}...`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    trimmed[maxLines - 1] = `${last}...`;
    return trimmed;
  }
  return lines;
}

export function injectResultShareStyles() {
  if (document.getElementById('vg-result-share-style')) return;
  const style = document.createElement('style');
  style.id = 'vg-result-share-style';
  style.textContent = `
    .vg-share-bar {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      width: 100%;
      margin-top: 10px;
    }
    .vg-share-btn {
      flex: 1 1 130px;
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 11px 14px;
      border-radius: 10px;
      border: 1px solid rgba(255,255,255,0.2);
      background: rgba(255,255,255,0.08);
      color: #fff;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
      overflow: hidden;
      transition: transform 0.12s ease, background 0.15s ease, box-shadow 0.12s ease;
    }
    .vg-share-btn:hover { background: rgba(255,255,255,0.14); }
    .vg-share-btn:active { transform: scale(0.97); }
    .vg-share-btn.primary {
      background: #FB7299;
      border-color: #FB7299;
      color: #fff;
    }
    .vg-share-btn.primary:hover { background: #FF85A8; }

    /* 16-bit 像素街机按钮皮肤 */
    .vg-share-bar.is-pixel .vg-share-btn {
      border-radius: 2px;
      border: 2px solid #22D3EE;
      background: #141E36;
      color: #F8FAFC;
      font-family: "Courier New", "PingFang SC", monospace;
      letter-spacing: 0.4px;
      box-shadow: 0 4px 0 #05070D, inset 0 2px 0 rgba(255,255,255,0.14);
    }
    .vg-share-bar.is-pixel .vg-share-btn:hover {
      background: #1B2948;
      transform: translateY(-2px);
      box-shadow: 0 6px 0 #05070D, inset 0 2px 0 rgba(255,255,255,0.22);
    }
    .vg-share-bar.is-pixel .vg-share-btn:active {
      transform: translateY(2px);
      box-shadow: 0 2px 0 #05070D;
    }
    .vg-share-bar.is-pixel .vg-share-btn.primary {
      background: #FB7299;
      border-color: #FFF0F5;
      color: #090D18;
      box-shadow: 0 4px 0 #6B1430, inset 0 2px 0 rgba(255,255,255,0.35);
    }
    .vg-share-bar.is-pixel .vg-share-btn.primary:hover {
      background: #FF87AA;
      box-shadow: 0 6px 0 #6B1430, inset 0 2px 0 rgba(255,255,255,0.45);
    }
    .vg-share-bar.is-pixel .vg-share-btn.primary:active {
      transform: translateY(2px);
      box-shadow: 0 2px 0 #6B1430;
    }

    /* 像素风海报生成中动效 */
    .vg-share-btn.is-generating {
      pointer-events: none;
      background: #1C2540 !important;
      border-color: #FACC15 !important;
      color: #FACC15 !important;
      box-shadow: 0 4px 0 #05070D, 0 0 14px rgba(250, 204, 21, 0.35) !important;
    }
    .vg-share-btn.is-generating::after {
      content: "";
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        -45deg,
        rgba(250, 204, 21, 0.14) 0px,
        rgba(250, 204, 21, 0.14) 6px,
        transparent 6px,
        transparent 12px
      );
      background-size: 24px 24px;
      animation: vg-px-stripe 0.45s linear infinite;
      pointer-events: none;
    }
    .vg-px-loader {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      position: relative;
      z-index: 1;
    }
    .vg-px-loader i {
      display: block;
      width: 6px;
      height: 10px;
      background: #FACC15;
      box-shadow: 1px 1px 0 #05070D;
      opacity: 0.25;
      animation: vg-px-step 0.56s steps(2, end) infinite;
    }
    .vg-px-loader i:nth-child(2) { animation-delay: 0.12s; background: #22D3EE; }
    .vg-px-loader i:nth-child(3) { animation-delay: 0.24s; background: #FB7299; }
    .vg-px-loader i:nth-child(4) { animation-delay: 0.36s; background: #4ADE80; }
    .vg-btn-label {
      position: relative;
      z-index: 1;
    }
    @keyframes vg-px-step {
      0%, 100% { opacity: 0.25; transform: translateY(0); }
      50% { opacity: 1; transform: translateY(-2px); }
    }
    @keyframes vg-px-stripe {
      from { background-position: 0 0; }
      to { background-position: 24px 0; }
    }

    .vg-share-modal {
      position: fixed;
      inset: 0;
      z-index: 9999;
      box-sizing: border-box;
      background: rgba(5, 8, 16, 0.9);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding:
        calc(var(--safe-top, max(12px, var(--toy-safe-top, env(safe-area-inset-top, 0px)))) + 6px)
        calc(var(--safe-right, max(12px, var(--toy-safe-right, env(safe-area-inset-right, 0px)))) + 6px)
        calc(var(--safe-bottom, max(14px, var(--toy-safe-bottom, env(safe-area-inset-bottom, 0px)))) + 6px)
        calc(var(--safe-left, max(12px, var(--toy-safe-left, env(safe-area-inset-left, 0px)))) + 6px);
      gap: 10px;
      backdrop-filter: blur(5px);
      overflow: hidden;
    }
    .vg-share-modal-head {
      width: 100%;
      max-width: 400px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .vg-share-modal-title {
      color: #F8FAFC;
      font-size: 13px;
      font-weight: 800;
      font-family: "Courier New", "PingFang SC", monospace;
    }
    .vg-share-modal-x {
      min-width: 32px;
      height: 32px;
      padding: 0 10px;
      border-radius: 2px;
      border: 2px solid #22D3EE;
      background: #141E36;
      color: #F8FAFC;
      font-size: 13px;
      font-weight: 900;
      cursor: pointer;
      box-shadow: 0 3px 0 #05070D;
    }
    .vg-share-modal-x:active {
      transform: translateY(2px);
      box-shadow: 0 1px 0 #05070D;
    }
    .vg-share-modal-stage {
      flex: 1 1 auto;
      min-height: 0;
      width: 100%;
      max-width: 400px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .vg-share-modal img {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      object-fit: contain;
      border-radius: 2px;
      border: 3px solid #22D3EE;
      box-shadow: 0 6px 0 #05070D, 0 16px 36px rgba(0,0,0,0.65);
      image-rendering: pixelated;
      user-select: auto;
      -webkit-user-select: auto;
      -webkit-touch-callout: default;
      touch-action: auto;
    }
    .vg-share-modal-foot {
      width: 100%;
      max-width: 400px;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }
    .vg-share-modal-tip {
      color: #FACC15;
      font-size: 12px;
      font-weight: 700;
      font-family: "Courier New", "PingFang SC", monospace;
      text-align: center;
      text-shadow: 2px 2px 0 #05070D;
    }
    .vg-share-modal-actions {
      width: 100%;
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      justify-content: center;
    }
    .vg-share-modal-btn {
      flex: 1 1 110px;
      padding: 9px 12px;
      border-radius: 2px;
      border: 2px solid #22D3EE;
      background: #141E36;
      color: #F8FAFC;
      font-size: 12px;
      font-weight: 800;
      font-family: "Courier New", "PingFang SC", monospace;
      cursor: pointer;
      box-shadow: 0 3px 0 #05070D;
    }
    .vg-share-modal-btn.is-primary {
      background: #FACC15;
      border-color: #FFFBEB;
      color: #090D18;
      box-shadow: 0 3px 0 #713F12;
    }
    .vg-share-modal-btn.is-close {
      border-color: #FB7299;
      background: #231429;
      color: #FDA4AF;
    }
    .vg-share-modal-btn:active {
      transform: translateY(2px);
      box-shadow: 0 1px 0 #05070D;
    }
  `;
  document.head.appendChild(style);
}

/**
 * 渲染高质感 / 16-bit 像素风战报海报，返回 PNG dataURL
 */
export async function renderResultCardDataUrl(options = {}) {
  const {
    sdk = null,
    theme = 'pixel',
    gameTitle = 'B站 Toy',
    subtitle = '',
    rankLabel: rawRankLabel,
    rankBadge,
    stats: rawStats,
    metrics,
    commentHook: rawCommentHook,
    commentPrompt,
    footerNote = 'B站 Toy · 视频下方即点即玩',
    snapshotCanvas = null,
    playerName = '',
    avatarDataUrl = '',
    dnaTag = '',
    seedCode = '',
    sharePath = '',
    quip = '',
    prefetchedProfile = undefined,
    prefetchedQrImg = undefined,
  } = options;
  const rankLabel = rawRankLabel || rankBadge || 'S';
  const stats = rawStats || metrics || [];
  const commentHook = rawCommentHook || commentPrompt || '截图发评论区，扫码即可同图PK挑战!';
  const resolvedQrPath = sharePath || (seedCode ? `index.html?pk=${encodeURIComponent(seedCode)}` : '');

  const palette = THEMES[theme] || THEMES.pixel;
  const isPixel = !!palette.isPixel;

  // 若未预取则并发拉取（带 450ms 超时保护，防止 SDK 阻塞海报生成）
  let resolvedName = playerName;
  let qrImg = prefetchedQrImg ?? null;
  let avatarImg = null;

  const tasks = [];
  if (!resolvedName && prefetchedProfile === undefined && sdk && typeof sdk.getUserProfile === 'function') {
    tasks.push(
      withTimeout(sdk.getUserProfile(), 450, null).then((profile) => {
        if (profile && profile.nickname) resolvedName = profile.nickname;
      })
    );
  } else if (!resolvedName && prefetchedProfile && prefetchedProfile.nickname) {
    resolvedName = prefetchedProfile.nickname;
  }

  if (prefetchedQrImg === undefined && sdk && typeof sdk.getQrCode === 'function') {
    tasks.push(
      withTimeout(sdk.getQrCode(resolvedQrPath, 200), 450, null).then(async (qrUrl) => {
        if (qrUrl) qrImg = await loadImg(qrUrl, 450);
      })
    );
  }
  if (avatarDataUrl) {
    tasks.push(
      loadImg(avatarDataUrl, 450).then((img) => {
        avatarImg = img;
      })
    );
  }
  if (tasks.length) await Promise.all(tasks);
  if (!resolvedName) resolvedName = 'B站玩家';

  const w = isPixel ? 540 : 640;
  const pad = isPixel ? 24 : 32;
  const contentW = w - pad * 2;
  const hasSnapshot = !!snapshotCanvas && snapshotCanvas.width > 0 && snapshotCanvas.height > 0;
  const snapH = hasSnapshot ? (isPixel ? 176 : 210) : 0;
  const headerH = isPixel ? 86 : 104;
  const rankH = isPixel ? 62 : 76;
  const footerH = isPixel ? 108 : 132;

  // 预测量每一行数据高度，彻底杜绝标签与长数值文字重叠
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  const labelFont = isPixel
    ? '700 17px "Courier New", "PingFang SC", "Microsoft YaHei", monospace'
    : '600 19px "PingFang SC", "Microsoft YaHei", sans-serif';
  const valueFont = isPixel
    ? '800 18px "Courier New", "PingFang SC", "Microsoft YaHei", monospace'
    : '800 22px "SF Mono", "PingFang SC", monospace';
  const wrappedValFont = isPixel
    ? '700 16px "Courier New", "PingFang SC", "Microsoft YaHei", monospace'
    : '700 18px "SF Mono", "PingFang SC", monospace';

  const rowLayouts = stats.map((row) => {
    const labelStr = String(row.label ?? '');
    const valStr = String(row.value ?? '');
    mctx.font = labelFont;
    const labelW = mctx.measureText(labelStr).width;
    mctx.font = valueFont;
    const valW = mctx.measureText(valStr).width;

    // 当左右文字宽度和超过可用宽度，自动切换为上下两段式 + 多行智能折行
    if (labelW + valW > contentW - 22) {
      mctx.font = wrappedValFont;
      const lines = wrapCanvasText(mctx, valStr, contentW - 8, 3);
      const lineH = isPixel ? 22 : 26;
      const rowH = (isPixel ? 32 : 36) + lines.length * lineH + 10;
      return { label: labelStr, value: valStr, stacked: true, lines, lineH, rowH };
    }
    return { label: labelStr, value: valStr, stacked: false, lines: [valStr], lineH: 0, rowH: isPixel ? 44 : 52 };
  });

  const quipFont = isPixel
    ? '700 14px "Courier New", "PingFang SC", "Microsoft YaHei", monospace'
    : '700 16px "PingFang SC", "Microsoft YaHei", sans-serif';
  mctx.font = quipFont;
  const quipLines = quip ? wrapCanvasText(mctx, quip, contentW - 22, 2) : [];
  const quipBoxH = quipLines.length > 0 ? quipLines.length * (isPixel ? 20 : 24) + 18 : 0;
  const playerRowH = avatarImg ? (isPixel ? 54 : 60) : (isPixel ? 44 : 52);

  const statsTotalH = rowLayouts.reduce((acc, r) => acc + r.rowH, 0);
  const h = headerH
    + (hasSnapshot ? snapH + 22 : 16)
    + playerRowH
    + rankH
    + (quipBoxH ? quipBoxH + 14 : 0)
    + 20
    + statsTotalH
    + footerH
    + 24;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (isPixel) ctx.imageSmoothingEnabled = false;

  // 1. 背景层
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, w, h);

  if (isPixel) {
    // 16-bit 像素点阵网格背景
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let gx = 16; gx < w - 16; gx += 16) {
      for (let gy = 16; gy < h - 16; gy += 16) {
        ctx.fillRect(gx, gy, 2, 2);
      }
    }
    // 像素双层外框 + 四角铆钉
    ctx.fillStyle = palette.frame;
    ctx.fillRect(8, 8, w - 16, 4);
    ctx.fillRect(8, h - 12, w - 16, 4);
    ctx.fillRect(8, 8, 4, h - 16);
    ctx.fillRect(w - 12, 8, 4, h - 16);

    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(15, 15, w - 30, h - 30);

    // 四角 6x6 像素高亮铆钉
    const rivets = [[14, 14], [w - 20, 14], [14, h - 20], [w - 20, h - 20]];
    ctx.fillStyle = palette.accentBg;
    for (const [rx, ry] of rivets) {
      ctx.fillRect(rx, ry, 6, 6);
    }
  } else {
    ctx.strokeStyle = palette.frame;
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, w - 24, h - 24);
  }

  // 2. 顶部标题区
  if (isPixel) {
    const hx = 18;
    const hy = 18;
    const hw = w - 36;
    const hh = headerH - 12;
    // 硬边像素阴影
    ctx.fillStyle = palette.shadow;
    ctx.fillRect(hx + 4, hy + 4, hw, hh);
    ctx.fillStyle = palette.headerBg;
    ctx.fillRect(hx, hy, hw, hh);
    // 顶部 3px 高光条
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(hx, hy, hw, 3);
    // 底部 3px 深色边
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(hx, hy + hh - 3, hw, 3);

    // 右上角 3 颗街机像素状态灯
    const leds = ['#090D18', '#FACC15', '#22D3EE'];
    leds.forEach((c, idx) => {
      const lx = hx + hw - 18 - idx * 14;
      ctx.fillStyle = '#090D18';
      ctx.fillRect(lx - 1, hy + 11, 10, 10);
      ctx.fillStyle = c;
      ctx.fillRect(lx, hy + 12, 8, 8);
    });

    ctx.fillStyle = palette.headerInk;
    ctx.font = '900 26px "Courier New", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(gameTitle, pad + 6, hy + 38);

    if (subtitle) {
      ctx.font = '700 13px "Courier New", "PingFang SC", "Microsoft YaHei", monospace';
      ctx.fillStyle = palette.headerInk;
      ctx.globalAlpha = 0.88;
      ctx.fillText(subtitle, pad + 6, hy + 60);
      ctx.globalAlpha = 1;
    }
  } else {
    ctx.fillStyle = palette.headerBg;
    ctx.fillRect(15, 15, w - 30, headerH);
    ctx.fillStyle = palette.headerInk;
    ctx.font = '800 30px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(gameTitle, pad, 62);
    if (subtitle) {
      ctx.font = '600 15px "SF Mono", "PingFang SC", monospace';
      ctx.fillStyle = palette.headerInk;
      ctx.globalAlpha = 0.82;
      ctx.fillText(subtitle, pad, 92);
      ctx.globalAlpha = 1;
    }
  }

  let y = headerH + (isPixel ? 20 : 28);

  // 3. 游戏实况截屏
  if (hasSnapshot) {
    const sx = pad;
    const sw = contentW;
    const sh = snapH;
    const srcRatio = snapshotCanvas.width / snapshotCanvas.height;
    const dstRatio = sw / sh;
    let cropX = 0;
    let cropY = 0;
    let cropW = snapshotCanvas.width;
    let cropH = snapshotCanvas.height;
    if (srcRatio > dstRatio) {
      cropW = snapshotCanvas.height * dstRatio;
      cropX = (snapshotCanvas.width - cropW) / 2;
    } else {
      cropH = snapshotCanvas.width / dstRatio;
      cropY = (snapshotCanvas.height - cropH) / 2;
    }

    if (isPixel) {
      // 硬边像素阴影 + 截屏
      ctx.fillStyle = palette.shadow;
      ctx.fillRect(sx + 4, y + 4, sw, sh);
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, y, sw, sh);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(snapshotCanvas, cropX, cropY, cropW, cropH, sx, y, sw, sh);
      // 复古 CRT 像素扫描线
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      for (let ly = y; ly < y + sh; ly += 4) {
        ctx.fillRect(sx, ly, sw, 1);
      }
      ctx.restore();

      // 像素相框边 + 角落 "LIVE REC" 标记
      ctx.strokeStyle = palette.frame;
      ctx.lineWidth = 3;
      ctx.strokeRect(sx + 1, y + 1, sw - 2, sh - 2);
      ctx.fillStyle = 'rgba(9, 13, 24, 0.82)';
      ctx.fillRect(sx + 8, y + 8, 78, 20);
      ctx.fillStyle = '#FB7299';
      ctx.fillRect(sx + 14, y + 14, 7, 7);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '800 11px "Courier New", monospace';
      ctx.fillText('REC 16B', sx + 26, y + 22);
    } else {
      ctx.save();
      roundRect(ctx, sx, y, sw, sh, 12);
      ctx.clip();
      ctx.drawImage(snapshotCanvas, cropX, cropY, cropW, cropH, sx, y, sw, sh);
      ctx.restore();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      roundRect(ctx, sx, y, sw, sh, 12);
      ctx.stroke();
    }
    y += sh + 18;
  }

  // 4. 玩家头像 + DNA / 种子标签 + 评级徽章
  let textStartX = pad;
  if (avatarImg) {
    const avSize = isPixel ? 42 : 46;
    ctx.fillStyle = palette.panel;
    ctx.fillRect(pad, y, avSize, avSize);
    ctx.save();
    if (isPixel) ctx.imageSmoothingEnabled = false;
    ctx.drawImage(avatarImg, pad + 2, y + 2, avSize - 4, avSize - 4);
    ctx.restore();
    ctx.strokeStyle = palette.frame;
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, y, avSize, avSize);
    textStartX = pad + avSize + 10;
  }

  ctx.fillStyle = palette.muted;
  ctx.font = isPixel
    ? '800 14px "Courier New", "PingFang SC", monospace'
    : '700 16px "SF Mono", "PingFang SC", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`PLAYER // ${resolvedName}`, textStartX, y + (avatarImg ? 17 : 14));

  if (dnaTag || seedCode) {
    const subMeta = [dnaTag ? `DNA ${dnaTag}` : '', seedCode ? `SEED ${seedCode}` : ''].filter(Boolean).join('  ·  ');
    ctx.fillStyle = palette.frame;
    ctx.font = isPixel
      ? '700 12px "Courier New", monospace'
      : '700 13px "SF Mono", monospace';
    if (avatarImg) {
      ctx.fillText(subMeta, textStartX, y + 36);
    } else {
      ctx.textAlign = 'right';
      ctx.fillText(subMeta, w - pad, y + 14);
      ctx.textAlign = 'left';
    }
  }
  y += playerRowH - (isPixel ? 6 : 8);

  if (isPixel) {
    ctx.fillStyle = palette.shadow;
    pixelCutRect(ctx, pad + 4, y + 4, contentW, rankH, 4);
    ctx.fill();

    ctx.fillStyle = palette.accentBg;
    pixelCutRect(ctx, pad, y, contentW, rankH, 4);
    ctx.fill();

    // 顶部像素亮条
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.fillRect(pad + 6, y + 2, contentW - 12, 3);

    // 右侧装饰像素条纹
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(pad + contentW - 22 - i * 10, y + 10, 5, rankH - 20);
    }

    ctx.fillStyle = palette.accentInk;
    ctx.font = '900 27px "Courier New", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(rankLabel, pad + 18, y + 40);
  } else {
    ctx.fillStyle = palette.accentBg;
    roundRect(ctx, pad, y, contentW, rankH, 12);
    ctx.fill();
    ctx.fillStyle = palette.accentInk;
    ctx.font = '900 32px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(rankLabel, pad + 20, y + 49);
  }
  y += rankH + 14;

  // 4b. 动态构筑评语条
  if (quipBoxH > 0) {
    ctx.fillStyle = palette.panel;
    ctx.fillRect(pad, y, contentW, quipBoxH);
    ctx.fillStyle = palette.headerBg;
    ctx.fillRect(pad, y, 4, quipBoxH);
    ctx.fillStyle = palette.ink;
    ctx.font = quipFont;
    ctx.textAlign = 'left';
    let qy = y + (isPixel ? 21 : 24);
    for (const ql of quipLines) {
      ctx.fillText(ql, pad + 12, qy);
      qy += isPixel ? 20 : 24;
    }
    y += quipBoxH + 12;
  }

  // 5. 数据小票行（智能防重叠：单行左右对齐 或 上下两段自动折行）
  for (let i = 0; i < rowLayouts.length; i++) {
    const row = rowLayouts[i];

    if (row.stacked) {
      // 上排：标签
      ctx.fillStyle = palette.muted;
      ctx.font = labelFont;
      ctx.textAlign = 'left';
      ctx.fillText(row.label, pad, y + (isPixel ? 18 : 22));

      // 下排：折行数值（左对齐像素高亮块包裹，彻底杜绝挤压与遮挡）
      let ly = y + (isPixel ? 42 : 48);
      if (isPixel) {
        const boxH = row.lines.length * row.lineH + 10;
        ctx.fillStyle = palette.panel;
        ctx.fillRect(pad, y + 24, contentW, boxH);
        ctx.fillStyle = palette.frame;
        ctx.fillRect(pad, y + 24, 3, boxH);
      }
      ctx.fillStyle = palette.ink;
      ctx.font = wrappedValFont;
      ctx.textAlign = 'left';
      for (const line of row.lines) {
        ctx.fillText(line, pad + (isPixel ? 10 : 0), ly);
        ly += row.lineH;
      }
    } else {
      ctx.fillStyle = palette.muted;
      ctx.font = labelFont;
      ctx.textAlign = 'left';
      ctx.fillText(row.label, pad, y + (isPixel ? 26 : 32));

      ctx.fillStyle = palette.ink;
      ctx.font = valueFont;
      ctx.textAlign = 'right';
      ctx.fillText(row.value, w - pad, y + (isPixel ? 26 : 32));
    }

    ctx.textAlign = 'left';
    const lineY = y + row.rowH - 4;
    if (isPixel) {
      // 像素虚线分隔符
      ctx.fillStyle = palette.border;
      for (let dx = pad; dx < w - pad - 4; dx += 8) {
        ctx.fillRect(dx, lineY, 4, 2);
      }
    } else {
      ctx.strokeStyle = palette.border;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad, lineY);
      ctx.lineTo(w - pad, lineY);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    y += row.rowH;
  }

  // 6. 底部晒图钩子 + 二维码 + 像素条形码
  y += 14;
  const qrSize = isPixel ? 78 : 94;
  const hookMaxW = qrImg ? contentW - qrSize - 16 : contentW;

  ctx.fillStyle = isPixel ? palette.accentBg : palette.ink;
  ctx.font = isPixel
    ? '800 15px "Courier New", "PingFang SC", "Microsoft YaHei", sans-serif'
    : '800 17px "PingFang SC", "Microsoft YaHei", sans-serif';
  const hookLines = wrapCanvasText(ctx, commentHook, hookMaxW, 2);
  let hy = y + 20;
  for (const hl of hookLines) {
    ctx.fillText(hl, pad, hy);
    hy += 22;
  }

  ctx.fillStyle = palette.muted;
  ctx.font = isPixel
    ? '700 12px "Courier New", "PingFang SC", monospace'
    : '600 14px "SF Mono", "PingFang SC", monospace';
  ctx.fillText(footerNote, pad, hy + 6);

  if (qrImg) {
    const qx = w - pad - qrSize;
    const qy = y + 4;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(qx - 4, qy - 4, qrSize + 8, qrSize + 8);
    if (isPixel) {
      ctx.strokeStyle = palette.frame;
      ctx.lineWidth = 2;
      ctx.strokeRect(qx - 5, qy - 5, qrSize + 10, qrSize + 10);
    }
    ctx.drawImage(qrImg, qx, qy, qrSize, qrSize);
  }

  // 像素风小票条形码
  const barY = h - 34;
  ctx.fillStyle = palette.ink;
  ctx.globalAlpha = isPixel ? 0.55 : 0.35;
  const barLimit = qrImg ? w - pad - qrSize - 24 : w - pad - 12;
  for (let bx = pad; bx < barLimit; bx += 7) {
    const bw = ((bx * 13) % 3) + 2;
    ctx.fillRect(bx, barY, bw, 12);
  }
  ctx.globalAlpha = 1;

  return canvas.toDataURL('image/png');
}

/**
 * 在结算面板挂载“保存战绩海报 + 一键分享给B友”双按钮条
 * - 挂载后立即并行预热玩家信息与二维码（带超时保护），大幅缩短点击生成耗时
 * - 点击生成时立即切入像素风加载动效，双 rAF 让出主线程确保首帧动效丝滑渲染
 */
export function mountResultShareBar(container, options = {}) {
  injectResultShareStyles();
  if (!container) return null;

  const {
    sdk = null,
    cardOptions = {},
    getCardOptions = () => ({}),
    sharePath = '',
    shareTitle = '我在B站 Toy 打出了离谱战绩，来挑战！',
    shareDesc = '视频下方即点即玩',
    saveBtnText: rawSaveBtnText,
    primaryLabel,
    shareBtnText = '分享给B友',
    pixelStyle = false,
    onGenerating = null,
    onSaved = null,
    onShared = null,
  } = options;
  const saveBtnText = rawSaveBtnText || primaryLabel || '保存战绩海报';
  const resolvedSharePath =
    sharePath ||
    cardOptions.sharePath ||
    (cardOptions.seedCode ? `index.html?pk=${encodeURIComponent(cardOptions.seedCode)}` : '');

  // 后台提前并行预热 SDK 昵称与带同图挑战码参数的官方二维码，点击“保存战绩海报”时零网络等待
  let prefetchedProfile = null;
  let prefetchedQrImg = null;
  const prefetchPromise = (async () => {
    const jobs = [];
    if (sdk && typeof sdk.getUserProfile === 'function') {
      jobs.push(
        withTimeout(sdk.getUserProfile(), 450, null).then((p) => {
          prefetchedProfile = p;
        })
      );
    }
    if (sdk && typeof sdk.getQrCode === 'function') {
      jobs.push(
        withTimeout(sdk.getQrCode(resolvedSharePath, 200), 450, null).then(async (url) => {
          if (url) prefetchedQrImg = await loadImg(url, 450);
        })
      );
    }
    await Promise.all(jobs);
  })();

  const bar = document.createElement('div');
  bar.className = pixelStyle ? 'vg-share-bar is-pixel' : 'vg-share-bar';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'vg-share-btn primary';
  saveBtn.innerHTML = `<span class="vg-btn-label">${saveBtnText}</span>`;

  const shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'vg-share-btn';
  shareBtn.innerHTML = `<span class="vg-btn-label">${shareBtnText}</span>`;

  let generating = false;

  saveBtn.addEventListener('click', async () => {
    if (generating) return;
    generating = true;
    saveBtn.disabled = true;
    saveBtn.classList.add('is-generating');
    saveBtn.innerHTML = '<span class="vg-px-loader" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="vg-btn-label">像素冲印中...</span>';
    if (typeof onGenerating === 'function') onGenerating();

    try {
      // 让出两帧，确保像素加载条动效先在界面上真实绘制出来，再执行同步 Canvas 渲染与 PNG 编码
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await withTimeout(prefetchPromise, 300, null);

      const cardOpts = {
        sdk,
        prefetchedProfile,
        prefetchedQrImg,
        ...cardOptions,
        ...getCardOptions(),
      };
      const dataUrl = await renderResultCardDataUrl(cardOpts);

      const canAlbumSave = Boolean(sdk && typeof sdk.isSupport === 'function' && sdk.isSupport('saveImageToAlbum'));
      const canSharePic = Boolean(sdk && typeof sdk.isSupport === 'function' && sdk.isSupport('sharePicture'));
      const isMobileLike = typeof window !== 'undefined' && (
        /iphone|ipad|ipod|android|biliapp|bilibili/i.test(navigator.userAgent || '') ||
        (window.innerWidth <= 720 && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0))
      );

      // 优先走 B站 Toy 原生保存相册；仅在桌面非 WebView 浏览器触发安全 Blob 下载，严禁移动端 <a href="data:..."> 跳转导致无法返回
      let saveResult = { ok: false, method: 'long_press' };
      if (sdk && typeof sdk.saveImageToAlbum === 'function') {
        if (canAlbumSave || !isMobileLike) {
          saveResult = await sdk.saveImageToAlbum(dataUrl, '战绩海报已存入相册，快去B站评论区晒图吧！');
        }
      }

      const tipText = saveResult.method === 'album'
        ? '已自动存入手机相册 · 快去B站评论区晒战绩'
        : saveResult.method === 'download'
          ? '海报已下载到本地 · 也可右键复制发评论区'
          : '长按上方海报保存至相册 · 点击下方返回结算页';

      const existing = document.querySelector('.vg-share-modal');
      if (existing) existing.remove();

      const modal = document.createElement('div');
      modal.className = 'vg-share-modal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.innerHTML = `
        <div class="vg-share-modal-head">
          <span class="vg-share-modal-title">像素战绩海报</span>
          <button type="button" class="vg-share-modal-x vg-share-modal-close" aria-label="关闭预览">返回</button>
        </div>
        <div class="vg-share-modal-stage">
          <img src="${dataUrl}" alt="战绩海报" />
        </div>
        <div class="vg-share-modal-foot">
          <div class="vg-share-modal-tip">${tipText}</div>
          <div class="vg-share-modal-actions">
            ${canAlbumSave ? '<button type="button" class="vg-share-modal-btn is-primary" data-act="album">再存一次相册</button>' : (!isMobileLike ? '<button type="button" class="vg-share-modal-btn is-primary" data-act="download">下载 PNG</button>' : '')}
            ${canSharePic ? '<button type="button" class="vg-share-modal-btn" data-act="share-pic">分享给B友</button>' : ''}
            <button type="button" class="vg-share-modal-btn is-close vg-share-modal-close">返回结算页</button>
          </div>
        </div>
      `;

      const tipEl = modal.querySelector('.vg-share-modal-tip');
      const closeModal = () => {
        document.removeEventListener('keydown', onEsc);
        modal.remove();
      };
      const onEsc = (ev) => {
        if (ev.key === 'Escape') closeModal();
      };
      document.addEventListener('keydown', onEsc);

      modal.addEventListener('click', async (e) => {
        const target = e.target;
        if (target === modal || target.closest('.vg-share-modal-close')) {
          closeModal();
          return;
        }
        const actBtn = target.closest('[data-act]');
        if (!actBtn) return;
        const act = actBtn.dataset.act;
        if (act === 'album' || act === 'download') {
          const r = await sdk.saveImageToAlbum(dataUrl, '战绩海报已存入相册，快去B站评论区晒图吧！');
          if (tipEl) {
            tipEl.textContent = r.ok
              ? (r.method === 'album' ? '已再次保存到手机相册！' : '已触发 PNG 下载！')
              : '请长按上方海报保存到相册';
          }
        } else if (act === 'share-pic' && sdk && typeof sdk.sharePicture === 'function') {
          const r = await sdk.sharePicture(dataUrl);
          if (tipEl) {
            tipEl.textContent = r.ok ? '已唤起 B站 原生图片分享！' : '长按上方海报保存后发给B友';
          }
        }
      });
      document.body.appendChild(modal);

      if (typeof onSaved === 'function') onSaved(dataUrl);
    } finally {
      generating = false;
      saveBtn.disabled = false;
      saveBtn.classList.remove('is-generating');
      saveBtn.innerHTML = `<span class="vg-btn-label">${saveBtnText}</span>`;
    }
  });

  shareBtn.addEventListener('click', async () => {
    if (typeof onShared === 'function') onShared();
    if (sdk && typeof sdk.share === 'function') {
      await sdk.share({ path: resolvedSharePath, title: shareTitle, desc: shareDesc });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(`${shareTitle} ${shareDesc}`).catch(() => {});
    }
    shareBtn.innerHTML = '<span class="vg-btn-label">已唤起分享!</span>';
    setTimeout(() => {
      shareBtn.innerHTML = `<span class="vg-btn-label">${shareBtnText}</span>`;
    }, 1800);
  });

  bar.appendChild(saveBtn);
  bar.appendChild(shareBtn);
  container.innerHTML = '';
  container.appendChild(bar);
  return { bar, destroy() { bar.remove(); } };
}
