/**
 * toy-engine/core/AutoPause.js
 * 自动防暴毙暂停守护：监听切后台（visibilitychange）、窗口失焦（blur）与页面挂起（pagehide），
 * 在游戏进行中且未暂停时自动触发暂停回调，避免 B站 手机端切屏、来电或弹通知时角色白给。
 */

/**
 * 绑定自动暂停监听
 * @param {object} options
 * @param {() => boolean} options.isRunning - 当前是否处于对局进行中
 * @param {() => boolean} [options.isPaused] - 当前是否已暂停（已暂停则不重复触发）
 * @param {(reason: 'hidden' | 'blur' | 'pagehide') => void} options.onPause - 自动暂停回调
 * @param {boolean} [options.pauseOnBlur=true] - 是否在 window blur 时暂停
 * @returns {() => void} 卸载监听函数
 */
export function bindAutoPause({
  isRunning,
  isPaused = () => false,
  onPause,
  pauseOnBlur = true,
} = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof onPause !== 'function') {
    return () => {};
  }

  const triggerPause = (reason) => {
    try {
      if (typeof isRunning === 'function' && !isRunning()) return;
      if (typeof isPaused === 'function' && isPaused()) return;
      onPause(reason);
    } catch {
      // ignore listener errors
    }
  };

  const onVisibilityChange = () => {
    if (document.hidden || document.visibilityState === 'hidden') {
      triggerPause('hidden');
    }
  };

  const onBlur = () => {
    if (pauseOnBlur) triggerPause('blur');
  };

  const onPageHide = () => {
    triggerPause('pagehide');
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('blur', onBlur);
  window.addEventListener('pagehide', onPageHide);

  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('pagehide', onPageHide);
  };
}
