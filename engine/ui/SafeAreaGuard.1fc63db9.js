/**
 * SafeAreaGuard.js — Bilibili Toy Mobile Safe-Area & Capsule Overlap Prevention
 * -----------------------------------------------------------------------------
 * Injects standardized CSS custom properties (--safe-top, --safe-bottom, --safe-left,
 * --safe-right) and layout helper classes so modals, overlays, and top HUDs never collide
 * with the iOS status bar or Bilibili Toy's native "+关注" / "[TOY|SHARE|X]" capsule bar.
 */

let _injected = false;

export function injectSafeAreaStyles({
  mobileBreakpoint = 720,
  mobileTopFloor = 108,
  mobileBottomFloor = 18,
  halfScreenTopFloor = 14,
  halfScreenBottomFloor = 12,
  desktopTopFloor = 12,
  desktopBottomFloor = 14,
} = {}) {
  if (_injected || typeof document === 'undefined') return;
  _injected = true;

  const style = document.createElement('style');
  style.id = 'toy-engine-safe-area-styles';
  style.textContent = `
:root {
  --safe-top: max(${desktopTopFloor}px, var(--toy-safe-top, env(safe-area-inset-top, 0px)));
  --safe-bottom: max(${desktopBottomFloor}px, var(--toy-safe-bottom, env(safe-area-inset-bottom, 0px)));
  --safe-left: max(10px, var(--toy-safe-left, env(safe-area-inset-left, 0px)));
  --safe-right: max(10px, var(--toy-safe-right, env(safe-area-inset-right, 0px)));
}

.toy-safe-top-bar {
  padding-top: var(--safe-top);
  padding-left: var(--safe-left);
  padding-right: var(--safe-right);
}

.toy-safe-bottom-bar {
  padding-bottom: var(--safe-bottom);
  padding-left: var(--safe-left);
  padding-right: var(--safe-right);
}

.toy-safe-modal-backdrop {
  box-sizing: border-box;
  padding:
    calc(var(--safe-top) + 8px)
    calc(var(--safe-right) + 6px)
    calc(var(--safe-bottom) + 8px)
    calc(var(--safe-left) + 6px);
}

.toy-safe-modal-shell {
  max-height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.toy-safe-modal-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

@media (max-width: ${mobileBreakpoint}px) {
  :root {
    --safe-top: max(${mobileTopFloor}px, var(--toy-safe-top, env(safe-area-inset-top, 0px)));
    --safe-bottom: max(${mobileBottomFloor}px, var(--toy-safe-bottom, env(safe-area-inset-bottom, 0px)));
  }
  :root.toy-sdk-safe-area {
    --safe-top: max(8px, var(--toy-safe-top, env(safe-area-inset-top, 0px)));
    --safe-bottom: max(18px, var(--toy-safe-bottom, env(safe-area-inset-bottom, 0px)));
  }
  :root.toy-immersive {
    --safe-bottom: max(28px, var(--toy-safe-bottom, env(safe-area-inset-bottom, 0px)));
  }
  :root.toy-half-screen {
    --safe-top: max(${halfScreenTopFloor}px, var(--toy-safe-top, env(safe-area-inset-top, 0px)));
    --safe-bottom: max(${halfScreenBottomFloor}px, var(--toy-safe-bottom, env(safe-area-inset-bottom, 0px)));
  }
  :root.toy-half-screen.toy-sdk-safe-area {
    --safe-top: max(6px, var(--toy-safe-top, 0px));
    --safe-bottom: max(8px, var(--toy-safe-bottom, 0px));
  }
  .toy-safe-modal-backdrop {
    align-items: flex-start;
    padding:
      calc(var(--safe-top) + 6px)
      var(--safe-right)
      calc(var(--safe-bottom) + 6px)
      var(--safe-left);
  }
}
`;
  document.head.appendChild(style);
}
