/**
 * ArcadeBanner — Non-Intrusive Single-Line Safe-Area Ticker Pill
 *
 * Built for fast-paced B站 Toy arcade/action games where big modal banners obstruct gameplay:
 * - Translucent single-line pill anchored safely below HUD & Toy safe-area top
 * - Automatic half-screen mode adaptation via `.toy-half-screen`
 * - Smart title/subtitle deduplication (`dedupeBannerSub`)
 * - Optional crisp pixel-art icon slot (`image-rendering: pixelated`)
 * - Zero pointer interception (`pointer-events: none`)
 */

let arcadeBannerStylesInjected = false;

export function dedupeBannerSub(title, sub) {
  const cleanTitle = String(title || '').trim();
  let cleanSub = String(sub || '').trim();
  const coreTitle = cleanTitle.replace(/^[【\[]|[】\]！!]+$/g, '').trim();
  if (coreTitle && cleanSub.startsWith(coreTitle)) {
    cleanSub = cleanSub
      .slice(coreTitle.length)
      .replace(/^[：:，,！!·\s]+|^(开启|触发|生效)[！!，,：\s]*/u, '')
      .trim();
  }
  return { title: cleanTitle, sub: cleanSub };
}

export function injectArcadeBannerStyles() {
  if (arcadeBannerStylesInjected || typeof document === 'undefined') return;
  arcadeBannerStylesInjected = true;
  const style = document.createElement('style');
  style.id = 'vg-arcade-banner-styles';
  style.textContent = `
.vg-arcade-banner {
  position: fixed;
  top: calc(var(--safe-top, 10px) + 98px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 25;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(88vw, 390px);
  padding: 5px 12px 5px 8px;
  border-radius: 3px;
  border: 2px solid rgba(250, 204, 21, 0.72);
  background: rgba(11, 16, 30, 0.72);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.34);
  pointer-events: none;
  white-space: nowrap;
  overflow: hidden;
  animation: vgArcadeTickerIn 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.vg-arcade-banner.hidden {
  display: none !important;
}
.vg-arcade-banner-ico {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  object-fit: contain;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  border-radius: 2px;
  background: rgba(15, 23, 42, 0.75);
  border: 1px solid rgba(255, 255, 255, 0.14);
  padding: 2px;
}
.vg-arcade-banner-ico.hidden {
  display: none !important;
}
.vg-arcade-banner-text {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}
.vg-arcade-banner-title {
  font-size: 12px;
  font-weight: 900;
  color: #facc15;
  letter-spacing: 0.2px;
  flex-shrink: 0;
}
.vg-arcade-banner-sub {
  font-size: 11px;
  font-weight: 600;
  color: rgba(241, 245, 249, 0.88);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vg-arcade-banner-sub.hidden {
  display: none !important;
}
html.toy-half-screen .vg-arcade-banner {
  top: calc(var(--safe-top, 10px) + 74px);
  padding: 4px 10px 4px 7px;
  max-width: min(86vw, 340px);
}
@keyframes vgArcadeTickerIn {
  from {
    opacity: 0;
    transform: translate(-50%, -8px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0) scale(1);
  }
}
`;
  document.head.appendChild(style);
}

/**
 * Mounts and controls a reusable single-line arcade ticker banner.
 */
export function createTickerBanner({
  parent = typeof document !== 'undefined' ? document.body : null,
  autoDedupe = true,
  defaultDurationMs = 1500,
  minDurationMs = 950,
  maxDurationMs = 1700,
  resolveIconUrl = null,
} = {}) {
  injectArcadeBannerStyles();

  const el = document.createElement('div');
  el.className = 'vg-arcade-banner hidden';
  el.setAttribute('aria-live', 'polite');

  const imgEl = document.createElement('img');
  imgEl.className = 'vg-arcade-banner-ico hidden';
  imgEl.alt = '';

  const textWrap = document.createElement('div');
  textWrap.className = 'vg-arcade-banner-text';

  const titleEl = document.createElement('span');
  titleEl.className = 'vg-arcade-banner-title';

  const subEl = document.createElement('span');
  subEl.className = 'vg-arcade-banner-sub hidden';

  textWrap.appendChild(titleEl);
  textWrap.appendChild(subEl);
  el.appendChild(imgEl);
  el.appendChild(textWrap);
  parent?.appendChild(el);

  let timer = 0;

  function show(title, sub = '', ms = defaultDurationMs, iconIdOrUrl = '') {
    const normalized = autoDedupe ? dedupeBannerSub(title, sub) : {
      title: String(title || '').trim(),
      sub: String(sub || '').trim(),
    };
    titleEl.textContent = normalized.title;
    subEl.textContent = normalized.sub;
    subEl.classList.toggle('hidden', !normalized.sub);

    let url = '';
    if (iconIdOrUrl) {
      url = typeof resolveIconUrl === 'function' ? (resolveIconUrl(iconIdOrUrl) || '') : String(iconIdOrUrl);
    }
    if (url) {
      imgEl.src = url;
      imgEl.classList.remove('hidden');
    } else {
      imgEl.classList.add('hidden');
    }

    el.classList.add('hidden');
    void el.offsetWidth;
    el.classList.remove('hidden');

    clearTimeout(timer);
    const duration = Math.max(minDurationMs, Math.min(Number(ms) || defaultDurationMs, maxDurationMs));
    timer = setTimeout(() => el.classList.add('hidden'), duration);
  }

  function hide() {
    clearTimeout(timer);
    el.classList.add('hidden');
  }

  function destroy() {
    hide();
    el.remove();
  }

  return { el, show, hide, destroy };
}
