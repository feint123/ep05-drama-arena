// ============================================================================
// TOY-ENGINE — AudioSessionGuard
// 统一解决两大 WebAudio 痛点：
// 1. Chrome / Safari Autoplay 警告：严格在真实用户手势后才创建/恢复 AudioContext
// 2. iOS Safari / WKWebView（含 B站 App WebView）玩着玩着突然无声：
//    - 处理 iOS 独有的 ctx.state === 'interrupted' 状态（不仅限于 'suspended'）
//    - 保持轻量常驻手势监听，切后台/来电/控制中心/分享弹窗返回后轻触即自动复活
//    - 手势内播放 1-sample 静音缓冲（iOS 硬件音频通道唤醒）
//    - 监听 statechange / visibilitychange / pageshow / pagehide / focus 全生命周期
//    - 支持 AudioContext 被系统强制 closed 后的自动重建与 BGM 时钟重同步回调
// ============================================================================

const GESTURE_EVENTS = ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'keydown', 'click'];

export class AudioSessionGuard {
  /**
   * @param {object} options
   * @param {() => boolean} [options.isEnabled]      当前是否允许出声（默认 true）
   * @param {(ctx: AudioContext) => void} [options.onCreate]  首次创建或重建 AudioContext 时构建音频图
   * @param {(ctx: AudioContext) => void} [options.onResume]  恢复到 running 后回调（用于重同步 BGM 节拍或恢复 <audio>）
   * @param {() => void} [options.onSuspend]         进入后台/挂起时回调
   * @param {boolean} [options.autoCreateOnGesture]  首次手势时自动创建 AudioContext（默认 true）
   */
  constructor({
    isEnabled = () => true,
    onCreate = null,
    onResume = null,
    onSuspend = null,
    autoCreateOnGesture = true,
  } = {}) {
    this._isEnabled = typeof isEnabled === 'function' ? isEnabled : () => true;
    this._onCreate = typeof onCreate === 'function' ? onCreate : null;
    this._onResume = typeof onResume === 'function' ? onResume : null;
    this._onSuspend = typeof onSuspend === 'function' ? onSuspend : null;
    this._autoCreateOnGesture = autoCreateOnGesture;

    this.ctx = null;
    this._hasUserGesture = false;
    this._pendingCreate = false;
    this._needsGestureKick = false;
    this._pausedByBg = false;
    this._manualSuspended = false;
    this._lastResumeAttemptAt = 0;
    this._silentBuf = null;
    this._lastObservedTime = -1;
    this._lastObservedPerf = 0;
    this._destroyed = false;

    this._onUserGesture = this._onUserGesture.bind(this);
    this._onVisibilityChange = this._onVisibilityChange.bind(this);
    this._onPageHide = this._onPageHide.bind(this);
    this._onPageShow = this._onPageShow.bind(this);
    this._onWindowFocus = this._onWindowFocus.bind(this);
    this._onCtxStateChange = this._onCtxStateChange.bind(this);

    this._bindLifecycle();
  }

  _bindLifecycle() {
    if (typeof window === 'undefined') return;
    for (let i = 0; i < GESTURE_EVENTS.length; i++) {
      window.addEventListener(GESTURE_EVENTS[i], this._onUserGesture, { capture: true, passive: true });
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibilityChange);
    }
    window.addEventListener('pagehide', this._onPageHide);
    window.addEventListener('pageshow', this._onPageShow);
    window.addEventListener('focus', this._onWindowFocus);
  }

  _hasActiveGesture(fromGesture = false) {
    if (fromGesture || this._hasUserGesture) return true;
    if (typeof navigator !== 'undefined' && navigator.userActivation) {
      if (navigator.userActivation.isActive || navigator.userActivation.hasBeenActive) {
        this._hasUserGesture = true;
        return true;
      }
    }
    return false;
  }

  _createContext() {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      const ctx = new AC();
      this.ctx = ctx;
      this._silentBuf = null;
      this._lastObservedTime = -1;
      this._lastObservedPerf = 0;
      if (typeof ctx.addEventListener === 'function') {
        ctx.addEventListener('statechange', this._onCtxStateChange);
      } else {
        ctx.onstatechange = this._onCtxStateChange;
      }
      if (this._onCreate) this._onCreate(ctx);
      return ctx;
    } catch {
      return null;
    }
  }

  /**
   * iOS Safari / WKWebView 硬件音频通道唤醒：
   * 在用户手势同步栈内播放 1 采样静音缓冲，防止 resume() 后依然哑音。
   */
  _playSilentKick(ctx) {
    if (!ctx || ctx.state === 'closed') return;
    try {
      if (!this._silentBuf || this._silentBuf.sampleRate !== ctx.sampleRate) {
        this._silentBuf = ctx.createBuffer(1, 1, Math.min(44100, ctx.sampleRate || 22050));
      }
      const src = ctx.createBufferSource();
      src.buffer = this._silentBuf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // 静默忽略某些浏览器的瞬态异常
    }
  }

  _attemptResume(ctx, { fromGesture = false } = {}) {
    if (!ctx || ctx.state === 'closed') return;
    if (!this._isEnabled() || this._manualSuspended) return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!fromGesture && nowMs - this._lastResumeAttemptAt < 240) return;
    this._lastResumeAttemptAt = nowMs;

    if (fromGesture) {
      this._playSilentKick(ctx);
    }

    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      try {
        const p = ctx.resume();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (this.ctx === ctx && ctx.state === 'running') {
              this._needsGestureKick = false;
              this._pausedByBg = false;
              if (this._onResume) this._onResume(ctx);
            }
          }).catch(() => {
            // 非手势恢复被 iOS 拦截时，标记待下次手势瞬间唤醒
            this._needsGestureKick = true;
          });
        }
      } catch {
        this._needsGestureKick = true;
      }
    } else if (ctx.state === 'running' && fromGesture && this._needsGestureKick) {
      this._needsGestureKick = false;
      this._pausedByBg = false;
      if (this._onResume) this._onResume(ctx);
    }
  }

  /**
   * 外部显式调用（例如按钮点击或游戏逻辑尝试解锁）：
   * - 若尚未发生过真实用户手势，则仅记录待创建标记并返回 null，杜绝 Chrome Autoplay 控制台报错。
   * - 若已发生用户手势（或处于用户激活态），则立即创建/恢复并返回 AudioContext。
   */
  unlock({ fromGesture = false } = {}) {
    if (this._destroyed) return null;
    if (fromGesture) this._hasUserGesture = true;
    if (!this._isEnabled()) return this.ctx;

    this._manualSuspended = false;

    if (!this._hasActiveGesture(fromGesture)) {
      this._pendingCreate = true;
      return null;
    }

    if (!this.ctx || this.ctx.state === 'closed') {
      this._pendingCreate = false;
      this._createContext();
    }
    if (!this.ctx) return null;

    if (this.ctx.state !== 'running' || this._needsGestureKick) {
      this._attemptResume(this.ctx, { fromGesture: fromGesture || this._isInLiveActivation() });
    }
    return this.ctx;
  }

  _isInLiveActivation() {
    return typeof navigator !== 'undefined' && Boolean(navigator.userActivation?.isActive);
  }

  /**
   * 播放音效前调用：返回可用的 AudioContext；
   * 若尚未完成手势解锁则返回 null，绝不触发浏览器自动播放警告。
   */
  getReadyContext({ allowSuspended = false } = {}) {
    if (this._destroyed || !this._isEnabled() || this._manualSuspended) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      if (!this._hasActiveGesture(false)) return null;
      this._createContext();
    }
    const ctx = this.ctx;
    if (!ctx) return null;

    if (ctx.state === 'running') {
      // iOS 极少数情况下状态为 running 但硬件时钟卡死：检测超过 1.5s 零推进时标记需要手势唤醒
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (this._lastObservedPerf > 0 && nowMs - this._lastObservedPerf > 1500) {
        if (ctx.currentTime === this._lastObservedTime) {
          this._needsGestureKick = true;
        }
        this._lastObservedTime = ctx.currentTime;
        this._lastObservedPerf = nowMs;
      } else if (this._lastObservedPerf === 0) {
        this._lastObservedTime = ctx.currentTime;
        this._lastObservedPerf = nowMs;
      }
      return ctx;
    }

    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      this._needsGestureKick = true;
      if (this._hasActiveGesture(false)) {
        this._attemptResume(ctx, { fromGesture: this._isInLiveActivation() });
      }
      return allowSuspended ? ctx : null;
    }

    return null;
  }

  isRunning() {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  hasUserGesture() {
    return this._hasUserGesture;
  }

  suspendForBackground() {
    this._pausedByBg = true;
    this._needsGestureKick = true;
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
    if (this._onSuspend) this._onSuspend();
  }

  resumeFromBackground() {
    this._pausedByBg = false;
    if (!this._isEnabled() || this._manualSuspended || !this._hasUserGesture) return;
    if (this.ctx && this.ctx.state !== 'running') {
      this._needsGestureKick = true;
      this._attemptResume(this.ctx, { fromGesture: this._isInLiveActivation() });
    } else if (this.ctx && this.ctx.state === 'running' && this._onResume) {
      this._onResume(this.ctx);
    }
  }

  setManualSuspended(flag) {
    this._manualSuspended = Boolean(flag);
    if (this._manualSuspended) {
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this._hasUserGesture && this._isEnabled()) {
      this.unlock({ fromGesture: this._isInLiveActivation() });
    }
  }

  _onUserGesture() {
    if (this._destroyed) return;
    const isFirst = !this._hasUserGesture;
    this._hasUserGesture = true;

    // 常规游戏中快速通道：AudioContext 正常运行且无待唤醒标记时 O(1) 返回
    if (this.ctx && this.ctx.state === 'running' && !this._needsGestureKick && !this._pausedByBg) {
      return;
    }

    if (!this._isEnabled() || this._manualSuspended) return;

    if (!this.ctx || this.ctx.state === 'closed') {
      if (this._pendingCreate || this._autoCreateOnGesture || isFirst) {
        this._pendingCreate = false;
        this._createContext();
      }
    }

    if (!this.ctx) return;

    if (this.ctx.state !== 'running' || this._needsGestureKick || this._pausedByBg) {
      this._attemptResume(this.ctx, { fromGesture: true });
    }
  }

  _onCtxStateChange() {
    if (this._destroyed || !this.ctx) return;
    const st = this.ctx.state;
    if (st === 'interrupted' || st === 'suspended') {
      if (!this._manualSuspended && (typeof document === 'undefined' || !document.hidden)) {
        this._needsGestureKick = true;
        if (this._hasUserGesture && this._isEnabled()) {
          this._attemptResume(this.ctx, { fromGesture: false });
        }
      }
    } else if (st === 'running') {
      this._needsGestureKick = false;
      this._pausedByBg = false;
      this._lastObservedTime = this.ctx.currentTime;
      this._lastObservedPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (this._isEnabled() && this._onResume) {
        this._onResume(this.ctx);
      }
    }
  }

  _onVisibilityChange() {
    if (this._destroyed || typeof document === 'undefined') return;
    if (document.hidden) {
      this.suspendForBackground();
    } else {
      this.resumeFromBackground();
    }
  }

  _onPageHide() {
    if (this._destroyed) return;
    this.suspendForBackground();
  }

  _onPageShow() {
    if (this._destroyed) return;
    this.resumeFromBackground();
  }

  _onWindowFocus() {
    if (this._destroyed) return;
    if (this._pausedByBg || (this.ctx && this.ctx.state !== 'running')) {
      this.resumeFromBackground();
    }
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    if (typeof window !== 'undefined') {
      for (let i = 0; i < GESTURE_EVENTS.length; i++) {
        window.removeEventListener(GESTURE_EVENTS[i], this._onUserGesture, { capture: true });
      }
      window.removeEventListener('pagehide', this._onPageHide);
      window.removeEventListener('pageshow', this._onPageShow);
      window.removeEventListener('focus', this._onWindowFocus);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
    }
    if (this.ctx && typeof this.ctx.removeEventListener === 'function') {
      this.ctx.removeEventListener('statechange', this._onCtxStateChange);
    }
  }
}

export function createAudioSessionGuard(options) {
  return new AudioSessionGuard(options);
}
