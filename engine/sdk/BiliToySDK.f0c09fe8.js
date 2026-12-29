/**
 * Safe wrapper for Bilibili Toy JS SDK (window.toy).
 * Automatically falls back to localStorage mock when running on localhost/browser.
 *
 * Includes official Bilibili Toy compliance & growth-loop primitives (P0–P2 optimized):
 *   - Safe-area, half-screen detection & v1.7 container mode (`portrait` | `landscape` | `auto` + `immersive`)
 *   - Author relation (follow / veteran / fan-medal / monthly charge), dynamic `getAuthorVideos()` fallback
 *     so video triple-action (`like` / `coin` / `fav`) works even when `linkedVideos` is empty at build time
 *   - Personal Cloud Storage (`set/get/removeCloudStorage`) with 1024-byte UTF-8 guard, trailing-debounce
 *     write coalescing (zero dropped writes!), and `307044` exponential backoff
 *   - Cross-Toy Shared Storage (`set/get/removeSharedStorage`) + `syncUniversePassport()` for series linkage
 *   - 5-Board Leaderboards (`all`/`total`, `week`, `day`) with personal-best quota gate & 30s read cache
 *   - Result-card album save, native picture share, `getQrCode({ path, size })` (`base64` + `url` cached),
 *     `share({ path })` deep-linking, in-site `navigate`, and `checkInputSafety`
 */

const VALID_STORAGE_KEY_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_STORAGE_VALUE_BYTES = 1024;

function utf8ByteLength(str) {
  const s = String(str ?? '');
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(s).length;
  }
  return unescape(encodeURIComponent(s)).length;
}

export class BiliToySDK {
  constructor({
    gameId = 'vibegame',
    throttleMs = 1200,
    linkedVideos = [],
    authorMid = '',
    sharedStorageId = 'vibegame_universe_v1',
  } = {}) {
    this.gameId = gameId;
    this.throttleMs = throttleMs;
    this.linkedVideos = Array.isArray(linkedVideos) ? linkedVideos.filter(Boolean) : [];
    this.authorMid = String(authorMid || '');
    this.sharedStorageId = String(sharedStorageId || 'vibegame_universe_v1');

    this._lastCloudWrite = 0;
    this._backoffUntil = 0;
    this._cloudCache = null;
    this._pendingCloudItems = null;
    this._cloudFlushTimer = null;

    this._sharedCache = new Map();
    this._lastSharedWrite = 0;

    this._engagementCache = null;
    this._engagementCacheAt = 0;
    this._authorVideosCache = null;
    this._authorVideosCacheAt = 0;
    this._userIdentityKey = 'guest';

    this._qrCache = new Map();
    this._rankListCache = new Map();
    this._myRankCache = new Map();
    this._rankBackoffUntil = 0;
    this._supportCache = new Map();
  }

  get raw() {
    return typeof window !== 'undefined' ? window.toy || null : null;
  }

  get isAvailable() {
    return Boolean(this.raw);
  }

  /**
   * Async capability check (`window.toy.isSupport(ability)` returns `Promise<boolean>` in official toy-sdk.js).
   * Caches resolved booleans and swallows rejections cleanly on Web / older App builds.
   */
  async checkSupport(ability) {
    if (!this.raw || !ability) return false;
    if (this._supportCache.has(ability)) {
      return this._supportCache.get(ability);
    }
    const fn =
      typeof this.raw.isSupport === 'function'
        ? this.raw.isSupport
        : typeof this.raw.isSupported === 'function'
          ? this.raw.isSupported
          : null;
    if (!fn) {
      const ok = typeof this.raw[ability] === 'function';
      this._supportCache.set(ability, ok);
      return ok;
    }
    try {
      const out = fn.call(this.raw, ability);
      const ok =
        out && typeof out.then === 'function'
          ? Boolean(await out.catch(() => false))
          : Boolean(out);
      this._supportCache.set(ability, ok);
      return ok;
    } catch {
      this._supportCache.set(ability, false);
      return false;
    }
  }

  /**
   * Synchronous capability check helper (returns cached async result if known,
   * safely attaches `.catch` if `toy.isSupport` returns a Promise so it never leaks unhandled rejections).
   */
  isSupport(ability) {
    if (!this.raw || !ability) return false;
    if (this._supportCache.has(ability)) {
      return this._supportCache.get(ability);
    }
    const fn =
      typeof this.raw.isSupport === 'function'
        ? this.raw.isSupport
        : typeof this.raw.isSupported === 'function'
          ? this.raw.isSupported
          : null;
    if (fn) {
      try {
        const out = fn.call(this.raw, ability);
        if (out && typeof out.then === 'function') {
          out
            .then((v) => this._supportCache.set(ability, Boolean(v)))
            .catch(() => this._supportCache.set(ability, false));
          return typeof this.raw[ability] === 'function';
        }
        const ok = Boolean(out);
        this._supportCache.set(ability, ok);
        return ok;
      } catch {
        this._supportCache.set(ability, false);
        return false;
      }
    }
    return typeof this.raw[ability] === 'function';
  }

  async getContainerState() {
    if (!this.raw?.getContainerState || !(await this.checkSupport('getContainerState'))) {
      return {
        safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
        viewport: {
          width: typeof window !== 'undefined' ? window.innerWidth : 0,
          height: typeof window !== 'undefined' ? window.innerHeight : 0,
        },
        orientation: 'portrait',
        immersive: false,
        _fromSdk: false,
      };
    }
    try {
      const res = await this.raw.getContainerState();
      const data = res?.data || res || {};
      return {
        safeArea: { top: 0, right: 0, bottom: 0, left: 0, ...(data.safeArea || {}) },
        viewport: data.viewport || {
          width: typeof window !== 'undefined' ? window.innerWidth : 0,
          height: typeof window !== 'undefined' ? window.innerHeight : 0,
        },
        deviceType: data.deviceType || 'unknown',
        orientation: data.orientation || 'portrait',
        immersive: Boolean(data.immersive),
        changedFields: Array.isArray(data.changedFields) ? data.changedFields : [],
        _fromSdk: true,
      };
    } catch {
      return {
        safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
        viewport: {
          width: typeof window !== 'undefined' ? window.innerWidth : 0,
          height: typeof window !== 'undefined' ? window.innerHeight : 0,
        },
        orientation: 'portrait',
        immersive: false,
        _fromSdk: false,
      };
    }
  }

  /**
   * Queries Bilibili video player state when Toy is hosted in Video Half-Screen mode (App >= 9.9.0).
   */
  async getPlayerState() {
    if (!this.raw?.getPlayerState || !(await this.checkSupport('getPlayerState'))) {
      return { supported: false, active: false, playing: false, position: 0, duration: 0, muted: false, rate: 0 };
    }
    try {
      const res = await this.raw.getPlayerState();
      const data = res?.data || res || {};
      const duration = Math.max(0, Number(data.duration) || 0);
      const rate = Math.max(0, Number(data.rate) || 0);
      return {
        supported: true,
        active: duration > 0 || rate > 0 || Boolean(data.playing),
        position: Math.max(0, Number(data.position) || 0),
        duration,
        playing: Boolean(data.playing),
        muted: Boolean(data.muted),
        rate,
        timestamp: Math.max(0, Number(data.timestamp) || 0),
        changedFields: Array.isArray(data.changedFields) ? data.changedFields : [],
      };
    } catch {
      return { supported: false, active: false, playing: false, position: 0, duration: 0, muted: false, rate: 0 };
    }
  }

  onPlayerChange(cb) {
    if (!this.raw?.onPlayerChange || !this.isSupport('onPlayerChange')) return () => {};
    try {
      const unsub = this.raw.onPlayerChange((state) => {
        if (typeof cb === 'function') cb(state?.data || state || {});
      });
      return typeof unsub === 'function' ? unsub : () => {};
    } catch {
      return () => {};
    }
  }

  async setPlayerState({ position, playing, muted } = {}) {
    const payload = {};
    if (typeof position === 'number' && Number.isInteger(position) && position >= 0) payload.position = position;
    if (typeof playing === 'boolean') payload.playing = playing;
    if (typeof muted === 'boolean') payload.muted = muted;
    if (Object.keys(payload).length === 0) return { ok: false, unsupported: false };
    if (!this.raw?.setPlayerState || !this.isSupport('setPlayerState')) {
      return { ok: false, unsupported: true };
    }
    try {
      await this.raw.setPlayerState(payload);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err };
    }
  }

  hasActiveVideoPlayer(playerState = null) {
    const p = playerState || this._playerSnapshot;
    if (p?.active) return true;
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location?.search || '');
        if (
          params.get('halfScreen') === '1' ||
          params.get('half_screen') === '1' ||
          params.get('scene') === 'half' ||
          params.get('displayMode') === 'half'
        ) {
          return true;
        }
      } catch {}
    }
    return false;
  }

  detectHalfScreen(state = null, playerState = null) {
    if (typeof window === 'undefined') return false;
    const s = state || this._containerSnapshot || {};
    if (s.immersive) return false;

    const vw = Number(s.viewport?.width) || window.innerWidth || 0;
    const vh = Number(s.viewport?.height) || window.innerHeight || 0;
    const isMobileFrame = s.deviceType === 'phone' || (vw > 0 && vw <= 720);
    if (!isMobileFrame || vw <= 0 || vh <= 0) return false;

    if (s.orientation === 'landscape' && vw > vh * 1.15) return false;

    const p = playerState || this._playerSnapshot;
    if (this.hasActiveVideoPlayer(p) && vh < vw * 1.68) return true;

    // When running inside a real v1.7 SDK container with player state telemetry and NO active video,
    // never misclassify a normal non-immersive portrait phone (e.g. vh=580..680) as half-screen!
    if (s._fromSdk && p && p.supported && !p.active) {
      return false;
    }

    const aspect = vh / vw;
    if (vh < 500) return true;
    if (aspect >= 0.72 && aspect < 1.38) return true;
    return false;
  }

  isHalfScreen() {
    return Boolean(this._containerSnapshot?.isHalfScreen ?? this.detectHalfScreen());
  }

  getDisplayMode() {
    if (this._containerSnapshot?.displayMode) return this._containerSnapshot.displayMode;
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerWidth > 720) return 'desktop';
    return this.isHalfScreen() ? 'half-screen' : 'fullscreen';
  }

  getContainerSnapshot() {
    return this._containerSnapshot ? { ...this._containerSnapshot } : null;
  }

  /**
   * Switches Bilibili Toy container orientation ('portrait' | 'landscape' | 'auto')
   * and immersive full-screen mode (Bilibili App >= 9.9.0; unsupported on Web preview).
   * Awaits async `toy.isSupport('setContainerMode')`, sends atomic payload, and reconciles
   * via both `onContainerChange` and a 140ms `getContainerState()` check.
   */
  async setContainerMode({ orientation, immersive } = {}) {
    const payload = {};
    if (orientation === 'portrait' || orientation === 'landscape' || orientation === 'auto') {
      payload.orientation = orientation;
    }
    if (typeof immersive === 'boolean') {
      payload.immersive = immersive;
    }
    if (Object.keys(payload).length === 0) {
      return { ok: false, unsupported: false };
    }
    if (!this.raw?.setContainerMode || !(await this.checkSupport('setContainerMode'))) {
      return { ok: false, unsupported: true, mocked: !this.raw };
    }
    try {
      const res = await this.raw.setContainerMode(payload);
      setTimeout(async () => {
        try {
          const nextState = await this.getContainerState();
          if (nextState?._fromSdk) {
            this._applySafeArea?.(nextState);
            if (typeof window !== 'undefined') window.dispatchEvent(new Event('resize'));
          }
        } catch {}
      }, 140);
      return { ok: true, requested: payload, raw: res };
    } catch (err) {
      return { ok: false, error: err };
    }
  }

  enterImmersive(orientation = undefined) {
    return this.setContainerMode(
      orientation ? { orientation, immersive: true } : { immersive: true }
    );
  }

  exitImmersive(orientation = undefined) {
    return this.setContainerMode(
      orientation ? { orientation, immersive: false } : { immersive: false }
    );
  }

  onContainerChange(cb) {
    if (!this.raw?.onContainerChange) return () => {};
    if (this._supportCache.get('onContainerChange') === false) return () => {};
    try {
      const unsub = this.raw.onContainerChange((state) => {
        this._supportCache.set('onContainerChange', true);
        if (typeof cb === 'function') cb({ ...(state?.data || state || {}), _fromSdk: true });
      });
      return typeof unsub === 'function' ? unsub : () => {};
    } catch {
      this._supportCache.set('onContainerChange', false);
      return () => {};
    }
  }

  async bindSafeArea(onStateUpdate) {
    let lastSdkState = null;

    const isBiliToyHost = () => {
      if (typeof window === 'undefined') return false;
      const host = (window.location?.hostname || '').toLowerCase();
      const ref = (document.referrer || '').toLowerCase();
      return (
        Boolean(this.raw) ||
        host.includes('bilibilitoy') ||
        host.includes('bilibili') ||
        ref.includes('bilibili') ||
        window.self !== window.top
      );
    };

    let cachedCssBottomInset = -1;
    const readCssEnvBottom = () => {
      if (typeof document === 'undefined' || !document.body) return 0;
      if (cachedCssBottomInset >= 0) return cachedCssBottomInset;
      try {
        const probe = document.createElement('div');
        probe.style.cssText =
          'position:fixed;bottom:0;left:0;width:0;height:env(safe-area-inset-bottom,0px);pointer-events:none;visibility:hidden;';
        document.body.appendChild(probe);
        cachedCssBottomInset = Math.max(0, Math.round(probe.getBoundingClientRect().height || 0));
        probe.remove();
      } catch {
        cachedCssBottomInset = 0;
      }
      return cachedCssBottomInset;
    };

    const apply = (state) => {
      if (typeof document === 'undefined') return;
      if (state && typeof state === 'object') {
        const mergedSafeArea =
          state.safeArea && typeof state.safeArea === 'object'
            ? { ...(lastSdkState?.safeArea || {}), ...state.safeArea }
            : lastSdkState?.safeArea;
        lastSdkState = lastSdkState ? { ...lastSdkState, ...state } : { ...state };
        if (mergedSafeArea) lastSdkState.safeArea = mergedSafeArea;
      }
      const s = lastSdkState || {};
      const sa = s.safeArea || {};
      const hasSdkSafeArea = Boolean(s._fromSdk);
      const rootEl = document.documentElement;
      const root = rootEl.style;

      let top = Math.max(0, Number(sa.top) || 0);
      let right = Math.max(0, Number(sa.right) || 0);
      let bottom = Math.max(0, Number(sa.bottom) || 0, readCssEnvBottom());
      let left = Math.max(0, Number(sa.left) || 0);

      const vw = Number(s.viewport?.width) || window.innerWidth || 0;
      const isMobileFrame = s.deviceType === 'phone' || (vw > 0 && vw <= 720);
      const isHalfScreen = this.detectHalfScreen(s, this._playerSnapshot);
      const displayMode = !isMobileFrame ? 'desktop' : isHalfScreen ? 'half-screen' : 'fullscreen';

      rootEl.classList.toggle('toy-half-screen', isHalfScreen);
      rootEl.classList.toggle('toy-immersive', Boolean(s.immersive));
      rootEl.classList.toggle('toy-sdk-safe-area', hasSdkSafeArea);
      rootEl.dataset.toyDisplayMode = displayMode;

      if (isBiliToyHost() && isMobileFrame) {
        if (isHalfScreen) {
          if (!hasSdkSafeArea) {
            if (top < 12) top = 12;
            if (bottom < 12) bottom = 12;
          }
        } else if (s.immersive) {
          // In OS immersive fullscreen, system bottom bar hides and WebView stretches to physical screen bezel/Home bar;
          // many Android/WebView builds report safeArea.bottom=0, so preserve >=28px bottom clearance!
          if (bottom < 28) bottom = 28;
        } else {
          if (!hasSdkSafeArea || top === 0) {
            if (top < 104) top = 104;
          }
          if (bottom < 18) bottom = 18;
        }
      }

      root.setProperty('--toy-safe-top', `${top}px`);
      root.setProperty('--toy-safe-right', `${right}px`);
      root.setProperty('--toy-safe-bottom', `${bottom}px`);
      root.setProperty('--toy-safe-left', `${left}px`);

      const snapshot = {
        ...s,
        safeArea: { top, right, bottom, left },
        isHalfScreen,
        displayMode,
        hasVideoPlayer: Boolean(this._playerSnapshot?.active),
        hasSdkSafeArea,
      };
      this._containerSnapshot = snapshot;

      if (typeof onStateUpdate === 'function') {
        onStateUpdate(snapshot);
      }
    };

    this._applySafeArea = apply;
    // Apply baseline safe area synchronously on frame 0 so first paint has zero jump
    apply(null);

    const [canListenContainer, canListenPlayer] = await Promise.all([
      this.checkSupport('onContainerChange'),
      this.checkSupport('onPlayerChange'),
    ]);
    const unsubContainer = canListenContainer
      ? this.onContainerChange((nextState) => {
          apply(nextState);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('resize'));
          }
        })
      : () => {};
    const unsubPlayer = canListenPlayer
      ? this.onPlayerChange((playerState) => {
          this._playerSnapshot = {
            supported: true,
            active:
              (Number(playerState?.duration) || 0) > 0 ||
              (Number(playerState?.rate) || 0) > 0 ||
              Boolean(playerState?.playing),
            ...playerState,
          };
          apply(null);
        })
      : () => {};

    const [initial, initialPlayer] = await Promise.all([
      this.getContainerState(),
      this.getPlayerState(),
    ]);
    this._playerSnapshot = initialPlayer;
    apply(initial);

    const onViewportResize = () => apply(null);
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', onViewportResize);
      window.visualViewport?.addEventListener('resize', onViewportResize);
    }

    return () => {
      unsubContainer();
      unsubPlayer();
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', onViewportResize);
        window.visualViewport?.removeEventListener('resize', onViewportResize);
      }
    };
  }

  isPreviewMode() {
    if (typeof window === 'undefined') return false;
    try {
      const path = (window.location?.pathname || '').toLowerCase();
      const params = new URLSearchParams(window.location?.search || '');
      return path.includes('/toy/preview/') || params.get('preview') === '1';
    } catch {
      return false;
    }
  }

  async getUserProfile() {
    if (!this.raw?.getUserProfile || !this.isSupport('getUserProfile')) {
      return { isLogin: true, mid: '', nickname: '本地测试员', avatar: '', mocked: true };
    }
    try {
      const res = await this.raw.getUserProfile();
      const data = res?.data?.data || res?.data || res || {};
      const nickname = String(data.nickname || data.uname || data.name || '').trim();
      const avatar = String(data.avatar || data.face || '').trim();
      const mid = String(data.mid || data.uid || '').trim();
      const toyOpenId = String(data.toyOpenId || data.toy_open_id || '').trim();
      const isLogin = data.isLogin !== undefined
        ? Boolean(data.isLogin)
        : (res?.status === 'ok' || Boolean(nickname || mid || toyOpenId));
      this._userIdentityKey = mid || toyOpenId || (isLogin && nickname ? nickname : 'guest');
      return {
        isLogin,
        mid,
        nickname: nickname || 'B站玩家',
        avatar,
        toyOpenId,
        raw: res,
        mocked: false,
      };
    } catch {
      return { isLogin: false, mid: '', nickname: 'B站玩家', avatar: '', mocked: false };
    }
  }

  async getAuthorProfile() {
    if (!this.raw?.getAuthorProfile || !this.isSupport('getAuthorProfile')) {
      return { mid: this.authorMid || '', nickname: 'UP主', avatar: '', mocked: true };
    }
    try {
      const res = await this.raw.getAuthorProfile();
      const data = res?.data?.data || res?.data || res || {};
      const mid = String(data.mid || data.uid || this.authorMid || '').trim();
      if (mid && !this.authorMid) this.authorMid = mid;
      return {
        mid,
        nickname: String(data.nickname || data.name || data.uname || 'UP主').trim(),
        avatar: String(data.avatar || data.face || '').trim(),
        raw: res,
        mocked: false,
      };
    } catch {
      return { mid: this.authorMid || '', nickname: 'UP主', avatar: '', mocked: false };
    }
  }

  /**
   * Dynamically fetches the author's published/bound Bilibili videos so triple-action (`点赞/投币/收藏`)
   * verification works automatically even when `linkedVideos` was empty at ZIP build time!
   */
  async getAuthorVideos({ limit = 10, force = false } = {}) {
    const now = Date.now();
    if (!force && this._authorVideosCache && now - this._authorVideosCacheAt < 60000) {
      return this._authorVideosCache;
    }

    const discovered = [];
    const seen = new Set();
    const pushVideo = (bvid, aid, title = '') => {
      const cleanBv = String(bvid || '').trim();
      const cleanAid = aid ? String(aid).trim() : '';
      const key = cleanBv || cleanAid;
      if (!key || seen.has(key)) return;
      seen.add(key);
      discovered.push({ bvid: cleanBv, aid: cleanAid, title: String(title || '') });
    };

    for (const bv of this.linkedVideos) pushVideo(bv, '');

    // Check host URL params or __TOY_META__ for bound video context
    if (typeof window !== 'undefined') {
      try {
        const meta = window.__TOY_META__ || {};
        if (meta.bvid || meta.aid) pushVideo(meta.bvid, meta.aid);
        const params = new URLSearchParams(window.location?.search || '');
        if (params.get('bvid') || params.get('aid')) pushVideo(params.get('bvid'), params.get('aid'));
      } catch {}
    }

    if (this.raw?.getAuthorVideos && this.isSupport('getAuthorVideos')) {
      try {
        let res = null;
        try {
          res = await this.raw.getAuthorVideos({ limit });
        } catch {
          res = await this.raw.getAuthorVideos();
        }
        const payload = res?.data?.data || res?.data || res;
        const rawList = Array.isArray(payload)
          ? payload
          : (payload?.list || payload?.videos || payload?.items || payload?.archives || []);
        for (const v of rawList) {
          if (typeof v === 'string') {
            pushVideo(v.startsWith('BV') ? v : '', v.startsWith('BV') ? '' : v);
          } else if (v && typeof v === 'object') {
            pushVideo(v.bvid || v.bv_id || (String(v.id || '').startsWith('BV') ? v.id : ''), v.aid || v.avid || '', v.title || '');
          }
          if (discovered.length >= limit) break;
        }
      } catch {
        // silent fallback
      }
    }

    this._authorVideosCache = discovered;
    this._authorVideosCacheAt = now;
    return discovered;
  }

  getMockEngagement() {
    const fallback = {
      isFollowing: false,
      isCharging: false,
      isOldFan: false,
      fanMedalLevel: 0,
      liked: false,
      coinCount: 0,
      favorited: false,
    };
    if (typeof localStorage === 'undefined') return fallback;
    try {
      const stored = JSON.parse(localStorage.getItem(`toy_mock_engagement_${this.gameId}`) || '{}');
      return {
        isFollowing: Boolean(stored.isFollowing),
        isCharging: Boolean(stored.isCharging),
        isOldFan: Boolean(stored.isOldFan),
        fanMedalLevel: Math.max(0, Number(stored.fanMedalLevel) || 0),
        liked: Boolean(stored.liked),
        coinCount: Math.max(0, Number(stored.coinCount) || 0),
        favorited: Boolean(stored.favorited),
      };
    } catch {
      return fallback;
    }
  }

  setMockEngagement(patch = {}) {
    const next = { ...this.getMockEngagement(), ...patch };
    try {
      localStorage.setItem(`toy_mock_engagement_${this.gameId}`, JSON.stringify(next));
    } catch {}
    this._engagementCache = null;
    this._engagementCacheAt = 0;
    return next;
  }

  async getAuthorRelation() {
    if (!this.raw?.getAuthorRelation || !this.isSupport('getAuthorRelation')) {
      const mock = this.getMockEngagement();
      return {
        isFollowing: mock.isFollowing,
        isCharging: mock.isCharging,
        isOldFan: mock.isOldFan,
        fanMedalLevel: mock.fanMedalLevel,
        fanMedalName: '',
        isAuthor: Boolean(mock.isAuthor),
        attribute: mock.isFollowing ? 2 : 0,
        mocked: true,
      };
    }
    try {
      const res = await this.raw.getAuthorRelation();
      const data = res?.data?.data || res?.data || res || {};
      const attr = Number(data.attribute ?? data.relation ?? res?.attribute ?? 0);
      const isAuthor = Boolean(
        data.isAuthor ??
        data.is_author ??
        data.isSelf ??
        data.is_self ??
        data.isOwner ??
        res?.isAuthor ??
        res?.isSelf ??
        data.relation === 'self'
      );
      const isFollowing = Boolean(
        isAuthor ||
        data.isFollowing ||
        data.is_following ||
        data.following ||
        data.followed ||
        data.isFollowed ||
        data.isMutual ||
        res?.isFollowing ||
        res?.following ||
        attr === 2 ||
        attr === 6
      );
      const isCharging = Boolean(
        data.isCharging ||
        data.isCharged ||
        data.is_charging ||
        data.is_charged ||
        data.charging ||
        data.charged ||
        data.isMonthlyCharge ||
        res?.isCharging ||
        res?.isCharged ||
        false
      );
      const followDays = Math.max(0, Number(data.followDays ?? data.follow_days ?? 0) || 0);
      const fanMedalLevel = Math.max(
        0,
        Number(data.fanMedalLevel ?? data.medalLevel ?? data.medal_level ?? data.fanMedal?.level ?? 0) || 0
      );
      const fanMedalName = String(data.medalName ?? data.medal_name ?? data.fanMedal?.name ?? '').trim();
      const isOldFan = Boolean(
        data.isOldFan ||
        data.is_old_fan ||
        data.oldFan ||
        followDays >= 90 ||
        fanMedalLevel >= 5
      );
      return {
        isFollowing,
        isCharging,
        isOldFan,
        followDays,
        fanMedalLevel,
        fanMedalName,
        isAuthor,
        attribute: attr,
        raw: res,
        mocked: false,
      };
    } catch {
      return {
        isFollowing: false,
        isCharging: false,
        isOldFan: false,
        followDays: 0,
        fanMedalLevel: 0,
        fanMedalName: '',
        isAuthor: false,
        attribute: 0,
        mocked: false,
      };
    }
  }

  async getChargeUnlock() {
    if (!this.raw) {
      const mock = this.getMockEngagement();
      return { unlocked: mock.isCharging, mocked: true };
    }
    if (typeof this.raw.getChargeUnlock === 'function') {
      try {
        const res = await this.raw.getChargeUnlock();
        const data = res?.data || res || {};
        return { unlocked: Boolean(data.unlocked ?? res?.unlocked), raw: res, mocked: false };
      } catch {}
    }
    const rel = await this.getAuthorRelation();
    return { unlocked: Boolean(rel.isCharging), mocked: false };
  }

  /**
   * Queries user's like/coin/favorite status on linked or dynamically discovered author videos.
   */
  async getVideoUserActions({ videos, aids } = {}) {
    let bvList = (Array.isArray(videos) ? videos : videos ? [videos] : this.linkedVideos).filter(Boolean);
    let aidList = (Array.isArray(aids) ? aids : aids ? [aids] : []).filter(Boolean);

    if (!this.raw?.getVideoUserActions || !this.isSupport('getVideoUserActions')) {
      const mock = this.getMockEngagement();
      const isTriple = Boolean(mock.liked && mock.coinCount > 0 && mock.favorited);
      return {
        liked: mock.liked,
        coinCount: mock.coinCount,
        favorited: mock.favorited,
        isTriple,
        checkedVideos: bvList,
        mocked: true,
      };
    }

    // Dynamic fallback: when build-time linkedVideos is empty, query author's published/bound videos!
    if (bvList.length === 0 && aidList.length === 0) {
      const autoVideos = await this.getAuthorVideos({ limit: 8 });
      bvList = autoVideos.map((v) => v.bvid).filter(Boolean);
      aidList = autoVideos.filter((v) => !v.bvid && v.aid).map((v) => v.aid);
    }

    if (bvList.length === 0 && aidList.length === 0) {
      return {
        liked: false,
        coinCount: 0,
        favorited: false,
        isTriple: false,
        checkedVideos: [],
        mocked: false,
      };
    }

    try {
      const req = {};
      if (bvList.length > 0) req.videos = bvList;
      if (aidList.length > 0) req.aids = aidList;
      const res = await this.raw.getVideoUserActions(req);
      const records = this._extractVideoActionRecords(res);

      let liked = false;
      let coinCount = 0;
      let favorited = false;
      let isTriple = false;

      for (const item of records) {
        const itemLiked = Boolean(item?.liked ?? item?.like ?? item?.isLiked);
        const rawCoinVal = item?.coinCount ?? item?.coin ?? item?.coins ?? (item?.isCoined ? 1 : 0);
        const itemCoins = Math.max(0, Number(rawCoinVal === true ? 1 : rawCoinVal) || 0);
        const itemFav = Boolean(item?.favorited ?? item?.fav ?? item?.favorite ?? item?.isFavorited ?? item?.favored);
        if (itemLiked) liked = true;
        if (itemCoins > coinCount) coinCount = itemCoins;
        if (itemFav) favorited = true;
        if (itemLiked && itemCoins > 0 && itemFav) isTriple = true;
      }

      return {
        liked,
        coinCount,
        favorited,
        isTriple: isTriple || (liked && coinCount > 0 && favorited),
        checkedVideos: bvList,
        raw: res,
        mocked: false,
      };
    } catch (err) {
      return {
        liked: false,
        coinCount: 0,
        favorited: false,
        isTriple: false,
        checkedVideos: bvList,
        error: err,
        mocked: false,
      };
    }
  }

  _extractVideoActionRecords(res) {
    if (!res) return [];
    const payload = res.data ?? res;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload.list)) return payload.list;
    if (Array.isArray(payload.items)) return payload.items;
    if (Array.isArray(payload.videos)) return payload.videos;
    if (typeof payload === 'object') {
      if (
        'liked' in payload ||
        'isLiked' in payload ||
        'coinCount' in payload ||
        'isCoined' in payload ||
        'favorited' in payload ||
        'isFavorited' in payload ||
        'like' in payload ||
        'coin' in payload
      ) {
        return [payload];
      }
      const values = Object.values(payload).filter((v) => v && typeof v === 'object');
      if (values.length > 0) return values;
    }
    return [];
  }

  async getEngagementStatus({ videos, aids, force = false } = {}) {
    const now = Date.now();
    if (!force && this._engagementCache && now - this._engagementCacheAt < 5000 && !videos && !aids) {
      return { ...this._engagementCache };
    }

    const [profile, author, relation, charge, videoActions] = await Promise.all([
      this.getUserProfile(),
      this.getAuthorProfile(),
      this.getAuthorRelation(),
      this.getChargeUnlock(),
      this.getVideoUserActions({ videos, aids }),
    ]);

    const sameMid = Boolean(profile.mid && author.mid && profile.mid === author.mid);
    const sameProfile = Boolean(
      !profile.mocked &&
      !author.mocked &&
      profile.isLogin &&
      profile.nickname &&
      profile.nickname !== 'B站玩家' &&
      author.nickname &&
      author.nickname !== 'UP主' &&
      profile.nickname === author.nickname &&
      (!profile.avatar || !author.avatar || profile.avatar === author.avatar)
    );
    const isPreview = this.isPreviewMode();
    const isAuthor = Boolean(relation.isAuthor || sameMid || sameProfile);

    const status = {
      isToyContainer: this.isAvailable,
      isLogin: Boolean(profile.isLogin),
      nickname: profile.nickname,
      avatar: profile.avatar || '',
      isAuthor,
      isPreview,
      isFollowing: Boolean(isAuthor || relation.isFollowing),
      isCharging: Boolean(isAuthor || relation.isCharging || charge.unlocked),
      isOldFan: Boolean(isAuthor || relation.isOldFan),
      fanMedalLevel: Number(relation.fanMedalLevel) || 0,
      fanMedalName: relation.fanMedalName || '',
      liked: Boolean(videoActions.liked),
      coinCount: Number(videoActions.coinCount) || 0,
      favorited: Boolean(videoActions.favorited),
      isTriple: Boolean(videoActions.isTriple),
      checkedVideos: videoActions.checkedVideos || [],
      mocked: !this.isAvailable,
    };

    if (!videos && !aids) {
      this._engagementCache = status;
      this._engagementCacheAt = now;
    }
    return status;
  }

  async checkUnlock(requirement = 'follow_or_triple', opts = {}) {
    const status = opts.status || (await this.getEngagementStatus(opts));
    if (status.isAuthor || status.isPreview) {
      return {
        unlocked: true,
        reason: status.isAuthor ? 'author' : 'preview',
        requirement,
        missing: [],
        status,
      };
    }

    const missing = [];
    let unlocked = false;

    switch (requirement) {
      case 'follow':
        unlocked = status.isFollowing;
        if (!unlocked) missing.push('follow');
        break;
      case 'like':
        unlocked = status.liked;
        if (!unlocked) missing.push('like');
        break;
      case 'triple':
        unlocked = status.isTriple;
        if (!status.liked) missing.push('like');
        if (status.coinCount <= 0) missing.push('coin');
        if (!status.favorited) missing.push('favorite');
        break;
      case 'follow_and_triple':
        unlocked = status.isFollowing && status.isTriple;
        if (!status.isFollowing) missing.push('follow');
        if (!status.liked) missing.push('like');
        if (status.coinCount <= 0) missing.push('coin');
        if (!status.favorited) missing.push('favorite');
        break;
      case 'charge':
        unlocked = status.isCharging;
        if (!unlocked) missing.push('charge');
        break;
      case 'follow_or_triple':
      default:
        unlocked = status.isFollowing || status.isTriple;
        if (!unlocked) {
          missing.push('follow');
          if (!status.liked) missing.push('like');
          if (status.coinCount <= 0) missing.push('coin');
          if (!status.favorited) missing.push('favorite');
        }
        break;
    }

    return { unlocked, requirement, missing, status };
  }

  _sanitizeStorageBatch(items) {
    const valid = {};
    const oversizedKeys = [];
    for (const [k, v] of Object.entries(items || {})) {
      const cleanKey = String(k || '').trim();
      if (!VALID_STORAGE_KEY_RE.test(cleanKey)) continue;
      const strVal = typeof v === 'string' ? v : JSON.stringify(v);
      if (utf8ByteLength(strVal) > MAX_STORAGE_VALUE_BYTES) {
        oversizedKeys.push(cleanKey);
        continue;
      }
      valid[cleanKey] = strVal;
    }
    return { valid, oversizedKeys };
  }

  /**
   * Coalescing, trailing-debounced Cloud Storage writer (never silently drops throttled writes!).
   * Enforces <= 1024 UTF-8 bytes per value and 307044 exponential backoff.
   */
  async saveCloud(keyOrItems, valOrOpts = {}, maybeOpts = undefined) {
    const isSingleKey = typeof keyOrItems === 'string';
    const items = isSingleKey ? { [keyOrItems]: valOrOpts } : keyOrItems;
    const opts = (isSingleKey ? maybeOpts : valOrOpts) || {};
    const retries = opts.retries ?? 2;
    const immediate = Boolean(opts.immediate);

    const { valid: stringItems, oversizedKeys } = this._sanitizeStorageBatch(items);
    if (Object.keys(stringItems).length === 0) {
      return { ok: false, oversizedKeys };
    }

    const localKey = `toy_mock_cloud_${this.gameId}`;
    try {
      const prev = JSON.parse(localStorage.getItem(localKey) || '{}');
      localStorage.setItem(localKey, JSON.stringify({ ...prev, ...stringItems }));
    } catch {}

    this._cloudCache = { ...(this._cloudCache || {}), ...stringItems };

    if (!this.raw?.setCloudStorage || !this.isSupport('setCloudStorage')) {
      return { ok: false, cached: true, mocked: true, oversizedKeys };
    }

    this._pendingCloudItems = { ...(this._pendingCloudItems || {}), ...stringItems };

    const now = Date.now();
    const waitBackoff = Math.max(0, this._backoffUntil - now);
    // 60ms micro-batch floor coalesces same-tick multi-store writes into a single setCloudStorage RPC
    const waitThrottle = immediate ? 0 : Math.max(60, this.throttleMs - (now - this._lastCloudWrite));
    const waitMs = Math.max(waitBackoff, waitThrottle);

    if (waitMs > 0) {
      if (!this._cloudFlushTimer) {
        this._cloudFlushTimer = setTimeout(() => {
          this._cloudFlushTimer = null;
          this.flushCloudNow({ retries }).catch(() => {});
        }, waitMs + 25);
      }
      return { ok: true, queued: true, flushInMs: waitMs, oversizedKeys };
    }

    return this.flushCloudNow({ retries, oversizedKeys });
  }

  async flushCloudNow({ retries = 2, oversizedKeys = [] } = {}) {
    if (this._cloudFlushTimer) {
      clearTimeout(this._cloudFlushTimer);
      this._cloudFlushTimer = null;
    }
    const batch = this._pendingCloudItems;
    if (!batch || Object.keys(batch).length === 0) {
      return { ok: true, noop: true };
    }
    if (!this.raw?.setCloudStorage || !this.isSupport('setCloudStorage')) {
      this._pendingCloudItems = null;
      return { ok: false, mocked: true };
    }
    if (Date.now() < this._backoffUntil) {
      return { ok: false, rateLimited: true };
    }

    this._pendingCloudItems = null;
    this._lastCloudWrite = Date.now();

    let attempt = 0;
    while (attempt <= retries) {
      try {
        await this.raw.setCloudStorage(batch);
        this._backoffUntil = 0;
        return { ok: true, mocked: false, oversizedKeys };
      } catch (err) {
        const isRateLimit = err?.type === 'http_error' && Number(err?.code) === 307044;
        if (!isRateLimit || attempt >= retries) {
          // Put unsaved batch back so next checkpoint can retry cleanly
          this._pendingCloudItems = { ...batch, ...(this._pendingCloudItems || {}) };
          if (isRateLimit) this._backoffUntil = Date.now() + 8000;
          return { ok: false, rateLimited: isRateLimit, error: err };
        }
        const delayMs = 900 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        attempt += 1;
      }
    }
    return { ok: false };
  }

  async loadCloud(keys, { force = false } = {}) {
    const keyList = (Array.isArray(keys) ? keys : [keys]).filter((k) => VALID_STORAGE_KEY_RE.test(String(k || '')));
    if (keyList.length === 0) return {};

    if (!force && this._cloudCache) {
      const hasAll = keyList.every((k) => Object.prototype.hasOwnProperty.call(this._cloudCache, k));
      if (hasAll) return { ...this._cloudCache };
    }

    let localData = {};
    try {
      localData = JSON.parse(localStorage.getItem(`toy_mock_cloud_${this.gameId}`) || '{}');
    } catch {}

    if (this.raw?.getCloudStorage && this.isSupport('getCloudStorage')) {
      try {
        const res = await this.raw.getCloudStorage(keyList);
        const remote = (res && typeof res.data === 'object' && !Array.isArray(res.data)) ? res.data : res;
        if (remote && typeof remote === 'object' && Object.keys(remote).length > 0) {
          this._cloudCache = { ...localData, ...remote };
          try {
            localStorage.setItem(`toy_mock_cloud_${this.gameId}`, JSON.stringify(this._cloudCache));
          } catch {}
          return { ...this._cloudCache };
        }
      } catch {}
    }

    this._cloudCache = { ...localData };
    return { ...localData };
  }

  async removeCloud(keys) {
    const keyList = (Array.isArray(keys) ? keys : [keys]).filter(Boolean);
    const localKey = `toy_mock_cloud_${this.gameId}`;
    try {
      const prev = JSON.parse(localStorage.getItem(localKey) || '{}');
      for (const k of keyList) delete prev[k];
      localStorage.setItem(localKey, JSON.stringify(prev));
    } catch {}
    if (this._cloudCache) {
      for (const k of keyList) delete this._cloudCache[k];
    }
    if (this.raw?.removeCloudStorage && this.isSupport('removeCloudStorage')) {
      try {
        await this.raw.removeCloudStorage(keyList);
        return { ok: true, mocked: false };
      } catch (err) {
        return { ok: false, mocked: false, error: err };
      }
    }
    return { ok: true, mocked: true };
  }

  /**
   * Cross-Toy Shared Storage (`getSharedStorage` / `setSharedStorage` / `removeSharedStorage`).
   * Enables the same B站 player to share universe progress across multiple Toys by the same author!
   */
  async loadShared(storageId = this.sharedStorageId, keys = []) {
    const sid = String(storageId || this.sharedStorageId).trim();
    const keyList = (Array.isArray(keys) ? keys : [keys]).filter((k) => VALID_STORAGE_KEY_RE.test(String(k || '')));
    if (!sid || keyList.length === 0) return {};

    let localData = {};
    try {
      localData = JSON.parse(localStorage.getItem(`toy_mock_shared_${sid}`) || '{}');
    } catch {}

    if (this.raw?.getSharedStorage && this.isSupport('getSharedStorage') && Date.now() >= this._backoffUntil) {
      try {
        let res = null;
        try {
          res = await this.raw.getSharedStorage(sid, keyList);
        } catch {
          res = await this.raw.getSharedStorage({ storageId: sid, keys: keyList });
        }
        const remote = (res && typeof res.data === 'object' && !Array.isArray(res.data)) ? res.data : res;
        if (remote && typeof remote === 'object') {
          const merged = { ...localData, ...remote };
          this._sharedCache.set(sid, merged);
          try {
            localStorage.setItem(`toy_mock_shared_${sid}`, JSON.stringify(merged));
          } catch {}
          return { ...merged };
        }
      } catch (err) {
        if (err?.type === 'http_error' && Number(err?.code) === 307044) {
          this._backoffUntil = Date.now() + 8000;
        }
      }
    }

    this._sharedCache.set(sid, localData);
    return { ...localData };
  }

  async saveShared(storageId = this.sharedStorageId, items = {}) {
    const sid = String(storageId || this.sharedStorageId).trim();
    const { valid: stringItems, oversizedKeys } = this._sanitizeStorageBatch(items);
    if (!sid || Object.keys(stringItems).length === 0) {
      return { ok: false, oversizedKeys };
    }

    const localKey = `toy_mock_shared_${sid}`;
    try {
      const prev = JSON.parse(localStorage.getItem(localKey) || '{}');
      const next = { ...prev, ...stringItems };
      localStorage.setItem(localKey, JSON.stringify(next));
      this._sharedCache.set(sid, next);
    } catch {}

    if (!this.raw?.setSharedStorage || !this.isSupport('setSharedStorage')) {
      return { ok: false, cached: true, mocked: true };
    }
    const now = Date.now();
    if (now < this._backoffUntil || now - this._lastSharedWrite < this.throttleMs) {
      return { ok: false, throttled: true };
    }
    this._lastSharedWrite = now;

    try {
      try {
        await this.raw.setSharedStorage(sid, stringItems);
      } catch {
        await this.raw.setSharedStorage({ storageId: sid, items: stringItems });
      }
      return { ok: true, mocked: false };
    } catch (err) {
      const isRateLimit = err?.type === 'http_error' && Number(err?.code) === 307044;
      if (isRateLimit) this._backoffUntil = Date.now() + 8000;
      return { ok: false, rateLimited: isRateLimit, error: err };
    }
  }

  async removeShared(storageId = this.sharedStorageId, keys = []) {
    const sid = String(storageId || this.sharedStorageId).trim();
    const keyList = (Array.isArray(keys) ? keys : [keys]).filter(Boolean);
    try {
      const prev = JSON.parse(localStorage.getItem(`toy_mock_shared_${sid}`) || '{}');
      for (const k of keyList) delete prev[k];
      localStorage.setItem(`toy_mock_shared_${sid}`, JSON.stringify(prev));
    } catch {}
    if (this.raw?.removeSharedStorage && this.isSupport('removeSharedStorage')) {
      try {
        await this.raw.removeSharedStorage(sid, keyList);
        return { ok: true, mocked: false };
      } catch (err) {
        return { ok: false, error: err };
      }
    }
    return { ok: true, mocked: true };
  }

  /**
   * Synchronizes the player's cross-episode VibeGame Universe Passport (`EP01`..`EP05`),
   * unlocking series-veteran recognition & crossover perks across all games by the author!
   */
  async syncUniversePassport({
    storageId = this.sharedStorageId,
    episodeId = this.gameId,
    cleared = false,
    Cleared = false,
    bestScore = 0,
  } = {}) {
    const isCleared = Boolean(cleared || Cleared);
    const cleanScore = Math.max(0, Math.floor(Number(bestScore) || 0));
    const key = 'vg_passport_v1';
    const rawMap = await this.loadShared(storageId, [key]);
    let passport = { eps: {}, updatedAt: 0 };
    try {
      if (rawMap[key]) {
        const parsed = typeof rawMap[key] === 'string' ? JSON.parse(rawMap[key]) : rawMap[key];
        if (parsed && typeof parsed.eps === 'object') passport = parsed;
      }
    } catch {}

    const prevEp = passport.eps[episodeId];
    const nextCleared = Boolean(prevEp?.c || isCleared);
    const nextScore = Math.max(Number(prevEp?.s) || 0, cleanScore);
    const changed = !prevEp || (isCleared && !prevEp.c) || nextScore > (Number(prevEp?.s) || 0);

    passport.eps[episodeId] = {
      p: 1,
      c: nextCleared ? 1 : 0,
      s: nextScore,
      t: Math.floor(Date.now() / 1000),
    };
    passport.updatedAt = Math.floor(Date.now() / 1000);

    if (changed) {
      await this.saveShared(storageId, { [key]: JSON.stringify(passport) });
    }

    const episodes = Object.keys(passport.eps);
    const otherEpisodes = episodes.filter((id) => id !== episodeId);
    const clearedCount = Object.values(passport.eps).filter((x) => Boolean(x?.c)).length;
    return {
      episodes,
      episodeMap: passport.eps,
      otherEpisodes,
      episodeCount: episodes.length,
      clearedCount,
      isSeriesVeteran: otherEpisodes.length > 0,
    };
  }

  _normalizeRankPeriod(period) {
    if (period === 'total' || !period) return 'all';
    if (period === 'week' || period === 'day' || period === 'all') return period;
    return 'all';
  }

  /**
   * Submits score to Bilibili Toy Leaderboard (boards 1..5).
   * Protects against `307044` quota exhaustion by skipping network calls when score does not exceed
   * the current account's cached personal best on that board (unless `force: true`).
   */
  async submitScore(board = 1, score = 0, { force = false } = {}) {
    const safeBoard = Math.max(1, Math.min(5, Math.floor(Number(board) || 1)));
    const safeScore = Math.max(0, Math.min(16777215, Math.floor(Number(score) || 0)));
    if (safeScore <= 0 && !force) {
      return { ok: true, skippedZero: true, board: safeBoard, score: 0 };
    }

    const localKey = `toy_mock_rank_${this.gameId}_${safeBoard}`;
    try {
      const prev = Number(localStorage.getItem(localKey) || '0');
      if (safeScore > prev) localStorage.setItem(localKey, String(safeScore));
    } catch {}

    // Invalidate read caches for this board
    for (const k of this._rankListCache.keys()) {
      if (k.startsWith(`${safeBoard}|`)) this._rankListCache.delete(k);
    }
    for (const k of this._myRankCache.keys()) {
      if (k.startsWith(`${safeBoard}|`)) this._myRankCache.delete(k);
    }

    if (!this.raw?.submitScore || !this.isSupport('submitScore')) {
      return { ok: true, mocked: true, board: safeBoard, score: safeScore };
    }

    const subBestKey = `toy_sub_best_${this.gameId}_${this._userIdentityKey}_${safeBoard}`;
    let prevSubmitted = 0;
    try {
      prevSubmitted = Number(localStorage.getItem(subBestKey) || '0');
    } catch {}
    if (!force && safeScore <= prevSubmitted) {
      return { ok: true, mocked: false, skippedDuplicate: true, board: safeBoard, score: prevSubmitted };
    }

    if (Date.now() < this._rankBackoffUntil) {
      return { ok: false, rateLimited: true, board: safeBoard, score: safeScore };
    }

    try {
      const res = await this.raw.submitScore({ board: safeBoard, score: safeScore });
      try {
        localStorage.setItem(subBestKey, String(safeScore));
      } catch {}
      return { ok: true, mocked: false, board: safeBoard, score: res?.score ?? safeScore };
    } catch (err) {
      if (err?.type === 'http_error' && Number(err?.code) === 307044) {
        this._rankBackoffUntil = Date.now() + 8000;
      }
      return { ok: false, mocked: false, board: safeBoard, score: safeScore, error: err };
    }
  }

  async getRankList({ board = 1, period = 'all', limit = 20, force = false } = {}) {
    const safeBoard = Math.max(1, Math.min(5, Math.floor(Number(board) || 1)));
    const safePeriod = this._normalizeRankPeriod(period);
    const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(limit) || 20)));
    const cacheKey = `${safeBoard}|${safePeriod}|${safeLimit}`;

    if (!force && this._rankListCache.has(cacheKey)) {
      const hit = this._rankListCache.get(cacheKey);
      if (Date.now() - hit.at < 30000) {
        return { ...hit.res, cached: true };
      }
    }

    if (this.raw?.getRankList && this.isSupport('getRankList') && Date.now() >= this._rankBackoffUntil) {
      try {
        const res = await this.raw.getRankList({ board: safeBoard, period: safePeriod, limit: safeLimit });
        const payload = res?.data || res;
        const rawList = Array.isArray(payload) ? payload : (payload?.list || payload?.items || payload?.ranks || []);
        const list = rawList.map((item, idx) => ({
          rank: Number(item?.rank) || idx + 1,
          nickname: String(item?.nickname || item?.uname || item?.name || 'B站玩家'),
          avatar: String(item?.avatar || item?.face || ''),
          score: Number(item?.score) || 0,
          isSelf: Boolean(item?.isSelf || item?.is_self),
        }));
        const out = { ok: true, mocked: false, period: safePeriod, list };
        this._rankListCache.set(cacheKey, { at: Date.now(), res: out });
        return out;
      } catch (err) {
        if (err?.type === 'http_error' && Number(err?.code) === 307044) {
          this._rankBackoffUntil = Date.now() + 8000;
        }
        return { ok: false, mocked: false, period: safePeriod, list: [], error: err };
      }
    }

    const localKey = `toy_mock_rank_${this.gameId}_${safeBoard}`;
    let localBest = 0;
    try {
      localBest = Number(localStorage.getItem(localKey) || '0');
    } catch {}
    const seedsByBoard = {
      1: [
        { nickname: '星环构筑师', score: 24800 },
        { nickname: '午夜值班员', score: 18650 },
        { nickname: '碎甲重炮手', score: 14200 },
        { nickname: '冰霜折射派', score: 9800 },
        { nickname: '浮空哨兵', score: 6400 },
      ],
      2: [
        { nickname: '无尽守夜人', score: 46200 },
        { nickname: '午夜值班员', score: 31800 },
        { nickname: '星环构筑师', score: 22400 },
        { nickname: '碎甲重炮手', score: 15900 },
      ],
      3: [
        { nickname: '全勤打卡王', score: 21500 },
        { nickname: '今日懂王', score: 16800 },
        { nickname: '摸鱼老手', score: 11200 },
      ],
      4: [
        { nickname: '热搜六百斩', score: 688 },
        { nickname: '弹幕机关枪', score: 462 },
        { nickname: '鬼畜节拍器', score: 315 },
      ],
      5: [
        { nickname: '全息集卡王', score: 148 },
        { nickname: '热梗博物学家', score: 116 },
        { nickname: '白嫖收藏家', score: 84 },
      ],
    };
    const merged = [...(seedsByBoard[safeBoard] || seedsByBoard[1])];
    if (localBest > 0) {
      merged.push({ nickname: '我（本地最佳）', score: localBest, isSelf: true });
    }
    merged.sort((a, b) => b.score - a.score);
    const list = merged.slice(0, safeLimit).map((item, idx) => ({
      rank: idx + 1,
      nickname: item.nickname,
      avatar: '',
      score: item.score,
      isSelf: Boolean(item.isSelf),
    }));
    return { ok: true, mocked: true, period: safePeriod, list };
  }

  async getMyRank({ board = 1, period = 'all', force = false } = {}) {
    const safeBoard = Math.max(1, Math.min(5, Math.floor(Number(board) || 1)));
    const safePeriod = this._normalizeRankPeriod(period);
    const cacheKey = `${safeBoard}|${safePeriod}`;

    if (!force && this._myRankCache.has(cacheKey)) {
      const hit = this._myRankCache.get(cacheKey);
      if (Date.now() - hit.at < 30000) {
        return { ...hit.res, cached: true };
      }
    }

    if (this.raw?.getMyRank && this.isSupport('getMyRank') && Date.now() >= this._rankBackoffUntil) {
      try {
        const rawRes = await this.raw.getMyRank({ board: safeBoard, period: safePeriod });
        const res = rawRes?.data || rawRes;
        const ranked = Boolean(res?.ranked);
        const rankScore = Number(res?.score) || 0;
        if (ranked && rankScore > 0) {
          const subBestKey = `toy_sub_best_${this.gameId}_${this._userIdentityKey}_${safeBoard}`;
          try {
            const prev = Number(localStorage.getItem(subBestKey) || '0');
            if (rankScore > prev) localStorage.setItem(subBestKey, String(rankScore));
          } catch {}
        }
        const out = {
          ok: true,
          mocked: false,
          period: safePeriod,
          ranked,
          rank: Number(res?.rank) || 0,
          score: rankScore,
        };
        this._myRankCache.set(cacheKey, { at: Date.now(), res: out });
        return out;
      } catch (err) {
        if (err?.type === 'http_error' && Number(err?.code) === 307044) {
          this._rankBackoffUntil = Date.now() + 8000;
        }
        return { ok: false, mocked: false, period: safePeriod, ranked: false, guest: true, rank: 0, score: 0 };
      }
    }
    const localKey = `toy_mock_rank_${this.gameId}_${safeBoard}`;
    let localBest = 0;
    try {
      localBest = Number(localStorage.getItem(localKey) || '0');
    } catch {}
    return {
      ok: true,
      mocked: true,
      period: safePeriod,
      ranked: localBest > 0,
      rank: localBest > 0 ? 1 : 0,
      score: localBest,
    };
  }

  _isMobileOrWebView() {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    if (/iphone|ipad|ipod|android|biliapp|bilibili|micromessenger|qq\//i.test(ua)) return true;
    return window.innerWidth <= 720 && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
  }

  async saveImageToAlbum(base64DataUrl, hintMsg = '战绩图已保存，快去评论区晒图吧！', { allowDesktopDownload = true } = {}) {
    if (!base64DataUrl) return { ok: false, method: 'none' };

    if (this.raw?.saveImageToAlbum && this.isSupport('saveImageToAlbum')) {
      try {
        await this.raw.saveImageToAlbum({ base64Data: base64DataUrl, hintMsg });
        return { ok: true, method: 'album' };
      } catch (err) {
        if (this._isMobileOrWebView()) {
          return { ok: false, method: 'long_press', error: err };
        }
      }
    }

    if (this._isMobileOrWebView() || !allowDesktopDownload) {
      return { ok: false, method: 'long_press', unsupported: true };
    }

    if (typeof document !== 'undefined') {
      try {
        const res = await fetch(base64DataUrl);
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = `${this.gameId}-card-${Date.now().toString(36)}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
        return { ok: true, method: 'download' };
      } catch (err) {
        return { ok: false, method: 'download', error: err };
      }
    }
    return { ok: false, method: 'none' };
  }

  async sharePicture(base64DataUrl) {
    if (!base64DataUrl) return { ok: false, method: 'none' };
    if (this.raw?.sharePicture && this.isSupport('sharePicture')) {
      try {
        await this.raw.sharePicture({ base64Data: base64DataUrl });
        return { ok: true, method: 'toy_share_picture' };
      } catch (err) {
        return { ok: false, method: 'toy_share_picture', error: err };
      }
    }
    return { ok: false, unsupported: true, method: 'none' };
  }

  /**
   * Generates official in-site Toy QR code (`{ base64, url }`) for relative deep-link paths
   * (e.g. `index.html?pk=SEED@WEAPON&card=ach_id`). Prefers `base64` so Canvas draws never taint CORS!
   */
  async getQrCode(path = '', size = 220) {
    const cleanPath = String(path || '').trim();
    const safeSize = Math.max(80, Math.min(1024, Math.round(Number(size) || 220)));
    const cacheKey = `${cleanPath}|${safeSize}`;
    if (this._qrCache.has(cacheKey)) {
      return this._qrCache.get(cacheKey);
    }
    if (!this.raw?.getQrCode || !this.isSupport('getQrCode')) return null;
    try {
      const req = cleanPath ? { path: cleanPath, size: safeSize } : { size: safeSize };
      const res = await this.raw.getQrCode(req);
      if (typeof res === 'string') {
        this._qrCache.set(cacheKey, res);
        return res;
      }
      const data = res?.data || res || {};
      const rawB64 = data.base64 || res?.base64 || '';
      if (rawB64 && typeof rawB64 === 'string') {
        const dataUrl = rawB64.startsWith('data:') ? rawB64 : `data:image/png;base64,${rawB64}`;
        this._qrCache.set(cacheKey, dataUrl);
        return dataUrl;
      }
      const url = data.url || res?.url || res?.qrCode || null;
      if (url) this._qrCache.set(cacheKey, url);
      return url;
    } catch {
      return null;
    }
  }

  async share(pathOrOpts) {
    const resolvedPath = typeof pathOrOpts === 'string'
      ? pathOrOpts
      : (typeof pathOrOpts?.path === 'string' ? pathOrOpts.path : '');
    const shareTitle = typeof pathOrOpts === 'object' && pathOrOpts?.title
      ? String(pathOrOpts.title)
      : (typeof document !== 'undefined' ? document.title || this.gameId : this.gameId);

    if (this.raw?.share && this.isSupport('share')) {
      try {
        await this.raw.share(resolvedPath ? { path: resolvedPath } : {});
        return { ok: true, method: 'toy_share' };
      } catch {}
    }

    const shareUrl = (() => {
      if (typeof window === 'undefined') return '';
      if (!resolvedPath) return window.location?.href || '';
      try {
        return new URL(resolvedPath, window.location.href).href;
      } catch {
        return window.location?.href || '';
      }
    })();

    if (typeof navigator !== 'undefined' && navigator.share && shareUrl) {
      try {
        await navigator.share({ title: shareTitle, url: shareUrl });
        return { ok: true, method: 'web_share' };
      } catch {}
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard && shareUrl) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        return { ok: true, method: 'clipboard' };
      } catch {}
    }
    return { ok: false, method: 'none' };
  }

  async navigate(pageType, targetId = '', extra = undefined) {
    if (!this.raw?.navigate || !pageType || !this.isSupport('navigate')) {
      return { ok: false, mocked: !this.raw?.navigate };
    }
    try {
      await this.raw.navigate({
        pageType,
        targetId: targetId || undefined,
        extra,
      });
      return { ok: true, mocked: false };
    } catch {
      try {
        await this.raw.navigate(pageType, targetId, extra);
        return { ok: true, mocked: false };
      } catch (err) {
        return { ok: false, mocked: false, error: err };
      }
    }
  }

  /**
   * Checks player-supplied text via official Toy Content Safety API (`checkInputSafety`).
   */
  async checkInputSafety(text, scene = 'default') {
    const clean = String(text ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (!clean) return { safe: true, text: '', mocked: true };

    if (this.raw?.checkInputSafety && this.isSupport('checkInputSafety')) {
      try {
        let res = null;
        try {
          res = await this.raw.checkInputSafety({ text: clean, scene });
        } catch {
          res = await this.raw.checkInputSafety(clean, scene);
        }
        const data = res?.data || res || {};
        const passed = Boolean(
          data.safe ?? data.pass ?? data.passed ?? data.ok ?? (res?.status === 'ok' && data.safe !== false)
        );
        return { safe: passed, text: passed ? clean : '', raw: res, mocked: false };
      } catch (err) {
        return { safe: false, text: '', error: err, mocked: false };
      }
    }
    return { safe: true, text: clean, mocked: true };
  }
}
