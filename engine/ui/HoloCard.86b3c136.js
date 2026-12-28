/**
 * HoloCard — Reusable 3D Layered Parallax Holographic Foil Card Widget
 * Inspired by Pokemon TCG Pocket / Hearthstone Golden / Balatro Foil shaders.
 * Zero external dependencies; auto-injects scoped CSS once per document.
 *
 * Anti-Jitter Architecture:
 * - Pointer listeners are bound to the STATIC outer `.toy-holo-scene` container
 *   (never the rotating `.toy-holo-card`), eliminating the 3D bounding-box feedback loop.
 * - All tilt & parallax values are smoothed through a single rAF exponential damper
 *   with zero competing CSS transform transitions.
 */

let _holoStylesInjected = false;

export function injectHoloCardStyles() {
  if (_holoStylesInjected || typeof document === 'undefined') return;
  _holoStylesInjected = true;
  const style = document.createElement('style');
  style.id = 'toy-engine-holo-card-styles';
  style.textContent = `
.toy-holo-scene {
  perspective: 960px;
  position: relative;
  user-select: none;
  -webkit-user-select: none;
  touch-action: pan-y;
  cursor: pointer;
}

.toy-holo-card {
  --rx: 0deg;
  --ry: 0deg;
  --scale: 1;
  --mx: 50%;
  --my: 50%;
  --px: 0px;
  --py: 0px;
  --holo-opacity: 0.48;
  --glare-opacity: 0.22;
  --rarity-glow: rgba(92, 235, 255, 0.55);
  --rarity-border: rgba(255, 212, 102, 0.72);
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  border-radius: 16px;
  transform-style: preserve-3d;
  transform: rotateX(var(--rx)) rotateY(var(--ry)) scale3d(var(--scale), var(--scale), 1);
  will-change: transform;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  background: linear-gradient(150deg, #1b2236, #0d1220);
  border: 1.5px solid var(--rarity-border);
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.5), 0 0 20px var(--rarity-glow);
  overflow: visible;
  pointer-events: none;
}

.toy-holo-card.is-locked {
  filter: saturate(0.18) brightness(0.62);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.42);
  border-color: rgba(255, 255, 255, 0.16);
}

.toy-holo-clip {
  position: absolute;
  inset: 0;
  border-radius: 15px;
  overflow: hidden;
  transform: translateZ(0);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

/* Layer 0: Deep Parallax Artwork (zero competing CSS transition) */
.toy-holo-art {
  position: absolute;
  inset: -8%;
  width: 116%;
  height: 116%;
  object-fit: cover;
  transform: translate3d(calc(var(--px) * -1), calc(var(--py) * -1), 0px) scale(1.04);
  will-change: transform;
  pointer-events: none;
}

/* Layer 1: Iridescent Prismatic Rainbow Foil */
.toy-holo-foil {
  position: absolute;
  inset: 0;
  pointer-events: none;
  mix-blend-mode: color-dodge;
  opacity: var(--holo-opacity);
  background:
    repeating-linear-gradient(
      125deg,
      rgba(255, 92, 155, 0.42) 0%,
      rgba(255, 214, 102, 0.44) 16%,
      rgba(92, 245, 255, 0.48) 34%,
      rgba(154, 118, 255, 0.46) 52%,
      rgba(98, 255, 198, 0.42) 70%,
      rgba(255, 92, 155, 0.42) 100%
    );
  background-size: 260% 260%;
  background-position: var(--mx) var(--my);
}

/* Layer 2: Micro-Sparkle Foil Grain + Specular Glare */
.toy-holo-glare {
  position: absolute;
  inset: 0;
  pointer-events: none;
  mix-blend-mode: overlay;
  opacity: var(--glare-opacity);
  background:
    radial-gradient(circle at var(--mx) var(--my), rgba(255, 255, 255, 0.85) 0%, rgba(255, 245, 210, 0.28) 28%, transparent 64%),
    repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.06) 0 2px, transparent 2px 6px);
}

/* Layer 3: Midground Ornamental Frame (Floating Parallax) */
.toy-holo-frame {
  position: absolute;
  inset: 8px;
  border-radius: 11px;
  border: 1px solid rgba(255, 226, 150, 0.46);
  box-shadow: inset 0 0 16px rgba(255, 212, 102, 0.16);
  pointer-events: none;
  transform: translate3d(calc(var(--px) * 0.42), calc(var(--py) * 0.42), 14px);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

/* Layer 4: Foreground Floating Header & Title Plaque */
.toy-holo-top {
  position: absolute;
  top: 12px;
  left: 12px;
  right: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  pointer-events: none;
  transform: translate3d(calc(var(--px) * 0.72), calc(var(--py) * 0.72), 22px);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.toy-holo-rarity {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.1em;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(10, 14, 24, 0.8);
  border: 1px solid var(--rarity-border);
  color: #ffe699;
  backdrop-filter: blur(6px);
}

.toy-holo-serial {
  font-size: 10px;
  font-weight: 800;
  color: rgba(244, 247, 252, 0.85);
  background: rgba(10, 14, 24, 0.7);
  padding: 3px 7px;
  border-radius: 999px;
}

.toy-holo-bottom {
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 10px;
  padding: 9px 10px;
  border-radius: 11px;
  background: linear-gradient(180deg, rgba(12, 16, 28, 0.74), rgba(10, 13, 22, 0.94));
  border: 1px solid rgba(255, 220, 140, 0.28);
  backdrop-filter: blur(8px);
  pointer-events: none;
  transform: translate3d(calc(var(--px) * 0.88), calc(var(--py) * 0.88), 26px);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.toy-holo-title {
  font-size: 12.5px;
  font-weight: 900;
  color: #fff6dc;
  letter-spacing: 0.03em;
  line-height: 1.25;
}

.toy-holo-sub {
  font-size: 10px;
  color: #a9d8ef;
  margin-top: 3px;
  line-height: 1.35;
}

.toy-holo-lock-badge {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: rgba(8, 12, 20, 0.56);
  color: #e6edf8;
  font-size: 11.5px;
  font-weight: 800;
  text-align: center;
  padding: 14px;
  transform: translateZ(30px);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

/* Rarity Color Presets */
.toy-holo-card[data-rarity="SSR"] {
  --rarity-glow: rgba(255, 206, 86, 0.56);
  --rarity-border: rgba(255, 222, 122, 0.92);
}
.toy-holo-card[data-rarity="SR"] {
  --rarity-glow: rgba(186, 120, 255, 0.5);
  --rarity-border: rgba(206, 152, 255, 0.85);
}
.toy-holo-card[data-rarity="R"] {
  --rarity-glow: rgba(92, 235, 255, 0.44);
  --rarity-border: rgba(118, 236, 255, 0.78);
}
`;
  document.head.appendChild(style);
}

/**
 * Create an interactive 3D-tilt layered parallax holographic foil card DOM element.
 */
export function createHoloCard({
  img,
  title,
  subtitle = '',
  rarity = 'SR',
  serial = '#01',
  unlocked = true,
  lockHint = '待解锁',
  maxTilt = 13,
  onClick = null,
} = {}) {
  injectHoloCardStyles();

  const scene = document.createElement('div');
  scene.className = 'toy-holo-scene';

  const card = document.createElement('div');
  card.className = `toy-holo-card${unlocked ? '' : ' is-locked'}`;
  card.dataset.rarity = rarity;

  const clip = document.createElement('div');
  clip.className = 'toy-holo-clip';

  const art = document.createElement('img');
  art.className = 'toy-holo-art';
  art.src = img;
  art.alt = title || '';
  art.loading = 'lazy';
  art.draggable = false;

  const foil = document.createElement('div');
  foil.className = 'toy-holo-foil';

  const glare = document.createElement('div');
  glare.className = 'toy-holo-glare';

  clip.append(art, foil, glare);

  const frame = document.createElement('div');
  frame.className = 'toy-holo-frame';

  const top = document.createElement('div');
  top.className = 'toy-holo-top';
  top.innerHTML = `<span class="toy-holo-rarity">${rarity}</span><span class="toy-holo-serial">${serial}</span>`;

  const bottom = document.createElement('div');
  bottom.className = 'toy-holo-bottom';
  bottom.innerHTML = `<div class="toy-holo-title">${title}</div><div class="toy-holo-sub">${subtitle}</div>`;

  card.append(clip, frame, top, bottom);

  if (!unlocked) {
    const lock = document.createElement('div');
    lock.className = 'toy-holo-lock-badge';
    lock.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
      <span>${lockHint}</span>
    `;
    card.appendChild(lock);
  }

  scene.appendChild(card);

  // Smooth rAF critically damped state (zero jitter, zero CSS transition conflicts)
  let targetX = 0;
  let targetY = 0;
  let targetActive = 0;
  let curX = 0;
  let curY = 0;
  let curActive = 0;
  let rafId = 0;
  let lastTs = 0;
  let cachedRect = null;

  const baseFoil = unlocked ? 0.46 : 0.14;
  const activeFoil = unlocked ? 0.86 : 0.22;

  const applyVars = () => {
    const rx = (-curY * maxTilt).toFixed(2);
    const ry = (curX * maxTilt).toFixed(2);
    const scale = (1 + curActive * 0.025).toFixed(4);
    const mx = ((curX * 0.5 + 0.5) * 100).toFixed(2);
    const my = ((curY * 0.5 + 0.5) * 100).toFixed(2);
    const px = (curX * 7).toFixed(2);
    const py = (curY * 7).toFixed(2);
    const holoOp = (baseFoil + (activeFoil - baseFoil) * curActive).toFixed(3);
    const glareOp = (0.18 + curActive * 0.72).toFixed(3);

    card.style.setProperty('--rx', `${rx}deg`);
    card.style.setProperty('--ry', `${ry}deg`);
    card.style.setProperty('--scale', scale);
    card.style.setProperty('--mx', `${mx}%`);
    card.style.setProperty('--my', `${my}%`);
    card.style.setProperty('--px', `${px}px`);
    card.style.setProperty('--py', `${py}px`);
    card.style.setProperty('--holo-opacity', holoOp);
    card.style.setProperty('--glare-opacity', glareOp);
  };

  const tick = (now) => {
    if (!scene.isConnected) {
      rafId = 0;
      return;
    }
    const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 0.016;
    lastTs = now;

    const speed = targetActive > 0.5 ? 11.5 : 7.5;
    const alpha = 1 - Math.exp(-speed * dt);
    curX += (targetX - curX) * alpha;
    curY += (targetY - curY) * alpha;
    curActive += (targetActive - curActive) * alpha;

    const settled =
      Math.abs(targetX - curX) < 0.0008 &&
      Math.abs(targetY - curY) < 0.0008 &&
      Math.abs(targetActive - curActive) < 0.002;

    if (settled) {
      curX = targetX;
      curY = targetY;
      curActive = targetActive;
      applyVars();
      rafId = 0;
      lastTs = 0;
      return;
    }

    applyVars();
    rafId = requestAnimationFrame(tick);
  };

  const ensureLoop = () => {
    if (!rafId) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  const updateTargetFromPointer = (e) => {
    const rect = cachedRect || scene.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    targetX = nx;
    targetY = ny;
    targetActive = 1;
    ensureLoop();
  };

  const resetTarget = () => {
    cachedRect = null;
    targetX = 0;
    targetY = 0;
    targetActive = 0;
    ensureLoop();
  };

  scene.addEventListener('pointerenter', (e) => {
    cachedRect = scene.getBoundingClientRect();
    updateTargetFromPointer(e);
  });
  scene.addEventListener('pointerdown', (e) => {
    cachedRect = scene.getBoundingClientRect();
    updateTargetFromPointer(e);
  });
  scene.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || e.buttons > 0) {
      updateTargetFromPointer(e);
    }
  });
  scene.addEventListener('pointerleave', resetTarget);
  scene.addEventListener('pointerup', resetTarget);
  scene.addEventListener('pointercancel', resetTarget);

  if (typeof onClick === 'function') {
    scene.addEventListener('click', () => onClick());
  }

  return scene;
}
