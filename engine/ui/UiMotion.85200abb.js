/**
 * UiMotion — Reusable Spring & Kinetic UI Micro-Interaction Utilities for Bilibili Toy Games.
 * Adapted from botChatVideo/engine/core/math_easing.js & kinetic_type.js:
 * - injectUiMotionStyles(): standardized expo/back spring modal & card keyframes
 * - animateStaggerIn(): staggered spring entrance with subtle velocity skew
 * - animateCounter(): odometer-style smooth number roll-up for result cards & HUD
 * - animateOverlayOpen(): crisp tactile spring pop-in for overlays/modals
 */

let _stylesInjected = false;

export function injectUiMotionStyles() {
  if (_stylesInjected || typeof document === 'undefined') return;
  _stylesInjected = true;
  const style = document.createElement('style');
  style.id = 'vg-ui-motion-styles';
  style.textContent = `
    @keyframes vgSpringPopIn {
      0% { opacity: 0; transform: translateY(18px) scale(0.92); }
      65% { opacity: 1; transform: translateY(-3px) scale(1.015); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes vgStaggerSlide {
      0% { opacity: 0; transform: translateX(-20px) skewX(-5deg) scale(0.96); }
      70% { opacity: 1; transform: translateX(3px) skewX(1deg) scale(1.01); }
      100% { opacity: 1; transform: translateX(0) skewX(0deg) scale(1); }
    }
    @keyframes vgValuePop {
      0% { transform: scale(1); }
      40% { transform: scale(1.22); }
      100% { transform: scale(1); }
    }
    .vg-modal-pop {
      animation: vgSpringPopIn 0.34s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    .vg-stagger-in {
      animation: vgStaggerSlide 0.36s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    .vg-value-pop {
      animation: vgValuePop 0.26s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
  `;
  document.head.appendChild(style);
}

/**
 * Trigger spring pop-in on an overlay's inner card element.
 */
export function animateOverlayOpen(overlayEl, cardSelector = '.arcade-card') {
  injectUiMotionStyles();
  if (!overlayEl) return;
  const card = overlayEl.querySelector(cardSelector) || overlayEl;
  card.classList.remove('vg-modal-pop');
  void card.offsetWidth;
  card.classList.add('vg-modal-pop');
}

/**
 * Staggered spring entrance for lists of cards/tiles (e.g. Level-Up cards, Result metrics).
 */
export function animateStaggerIn(elements, { baseDelayMs = 30, staggerMs = 65 } = {}) {
  injectUiMotionStyles();
  const list = Array.from(elements || []);
  list.forEach((el, idx) => {
    el.classList.remove('vg-stagger-in');
    el.style.animationDelay = `${baseDelayMs + idx * staggerMs}ms`;
    void el.offsetWidth;
    el.classList.add('vg-stagger-in');
  });
}

/**
 * Smooth easeOutExpo odometer number roll-up for score / kills / crit displays.
 */
export function animateCounter(el, from, to, { durationMs = 680, formatter = null } = {}) {
  if (!el) return;
  const startVal = Number(from) || 0;
  const endVal = Number(to) || 0;
  const startAt = performance.now();
  const fmt = formatter || ((v) => Math.round(v).toLocaleString());

  function step(now) {
    const u = Math.min(1, Math.max(0, (now - startAt) / Math.max(16, durationMs)));
    const eased = u === 1 ? 1 : 1 - Math.pow(2, -10 * u);
    const val = startVal + (endVal - startVal) * eased;
    el.textContent = fmt(val);
    if (u < 1) {
      requestAnimationFrame(step);
    } else {
      el.textContent = fmt(endVal);
    }
  }
  requestAnimationFrame(step);
}
