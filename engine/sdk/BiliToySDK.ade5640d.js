/**
 * Safe wrapper for Bilibili Toy JS SDK (window.toy).
 * Automatically falls back to localStorage mock when running on localhost/browser.
 *
 * Includes official Bilibili Toy compliance & growth-loop primitives:
 *   - Safe-area & container orientation binding
 *   - Author relation (follow / charge), video triple-action (like / coin / fav) & unlock checks
 *   - Cloud storage (string-only values, single batched JSON keys, 307044 exponential backoff)
 *   - Leaderboards (boards 1..5, total/week/day)
 *   - Result-card album save, in-app share, QR code fallback & in-site navigation
 */
export class BiliToySDK {
  constructor({
    gameId = 'vibegame',
    throttleMs = 1200,
    linkedVideos = [],
    authorMid = '',
  } = {}) {
    this.gameId = gameId;
    this.throttleMs = throttleMs;
    this.linkedVideos = Array.isArray(linkedVideos) ? linkedVideos.filter(Boolean) : [];
    this.authorMid = String(authorMid || '');
    this._lastCloudWrite = 0;
    this._backoffUntil = 0;
    this._cloudCache = null;
    this._engagementCache = null;
    this._engagementCacheAt = 0;
  }

  get raw() {
    return typeof window !== 'undefined' ? window.toy || null : null;
  }

  get isAvailable() {
    return Boolean(this.raw);
  }

  isSupport(ability) {
    if (!this.raw) return false;
    if (typeof this.raw.isSupport === 'function') {
      try {
        return Boolean(this.raw.isSupport(ability));
      } catch {
        return false;
      }
    }
    if (typeof this.raw.isSupported === 'function') {
      try {
        return Boolean(this.raw.isSupported(ability));
      } catch {
        return false;
      }
    }
    return typeof this.raw[ability] === 'function';
  }

  async getContainerState() {
    if (!this.raw?.getContainerState || !this.isSupport('getContainerState')) {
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
   * Returns `{ supported: false }` on Web or standalone non-video Toy containers.
   */
  async getPlayerState() {
    if (!this.raw?.getPlayerState || !this.isSupport('getPlayerState')) {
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

  /**
   * Detects whether the Toy is currently displayed in Bilibili's Video Half-Screen sheet mode.
   * Official Toy JS SDK does not expose an explicit `isHalfScreen` boolean in `getContainerState()`,
   * so we combine:
   *   1) Active host video player state (`getPlayerState()` with duration > 0)
   *   2) Container geometry (`viewport` / `window.innerHeight` aspect ratio < 1.52 in mobile portrait)
   *   3) Explicit URL preview query hints (`halfScreen=1` / `scene=half` / `displayMode=half`)
   */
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
    if (p?.active && vh < vw * 1.65) return true;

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

    const aspect = vh / vw;
    const screenH = typeof window.screen?.height === 'number' ? window.screen.height : 0;
    const heightRatioToScreen = screenH > 0 ? vh / screenH : 1;

    // Portrait full-screen phones are >= 1.75 aspect (SE 1.78, iPhone 15 2.16, Android 2.22).
    // Video half-screen sheets sit below the 16:9 video player, yielding aspect ~0.95–1.50.
    if (vh < 560) return true;
    if (aspect >= 0.72 && aspect < 1.52) return true;
    if (s._fromSdk && heightRatioToScreen < 0.74 && vh < 680) return true;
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
   * Switches Bilibili Toy container orientation and immersive full-screen mode (App >= 9.9.0).
   * Automatically refreshes container safe-area CSS variables and triggers window resize.
   */
  async setContainerMode({ orientation, immersive } = {}) {
    const payload = {};
    if (orientation === 'portrait' || orientation === 'landscape') payload.orientation = orientation;
    if (typeof immersive === 'boolean') payload.immersive = immersive;
    if (Object.keys(payload).length === 0) {
      return { ok: false, unsupported: false };
    }
    if (!this.raw?.setContainerMode || !this.isSupport('setContainerMode')) {
      return { ok: false, unsupported: true, mocked: !this.raw };
    }
    try {
      const res = await this.raw.setContainerMode(payload);
      const nextState = await this.getContainerState();
      if (typeof this._applySafeArea === 'function') {
        this._applySafeArea(nextState);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('resize'));
      }
      return { ok: true, state: nextState, raw: res };
    } catch (err) {
      return { ok: false, error: err };
    }
  }

  enterImmersive(orientation = 'portrait') {
    return this.setContainerMode({ orientation, immersive: true });
  }

  exitImmersive(orientation = 'portrait') {
    return this.setContainerMode({ orientation, immersive: false });
  }

  onContainerChange(cb) {
    if (!this.raw?.onContainerChange || !this.isSupport('onContainerChange')) return () => {};
    try {
      const unsub = this.raw.onContainerChange((state) => {
        if (typeof cb === 'function') cb({ ...(state?.data || state || {}), _fromSdk: true });
      });
      return typeof unsub === 'function' ? unsub : () => {};
    } catch {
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

    const apply = (state) => {
      if (typeof document === 'undefined') return;
      if (state && typeof state === 'object') {
        lastSdkState = lastSdkState ? { ...lastSdkState, ...state } : state;
      }
      const s = lastSdkState || {};
      const sa = s.safeArea || {};
      const hasSdkSafeArea = Boolean(s._fromSdk);
      const rootEl = document.documentElement;
      const root = rootEl.style;

      let top = Math.max(0, Number(sa.top) || 0);
      let right = Math.max(0, Number(sa.right) || 0);
      let bottom = Math.max(0, Number(sa.bottom) || 0);
      let left = Math.max(0, Number(sa.left) || 0);

      const vw = Number(s.viewport?.width) || window.innerWidth || 0;
      const isMobileFrame = s.deviceType === 'phone' || (vw > 0 && vw <= 720);
      const isHalfScreen = this.detectHalfScreen(s, this._playerSnapshot);
      const displayMode = !isMobileFrame ? 'desktop' : isHalfScreen ? 'half-screen' : 'fullscreen';

      rootEl.classList.toggle('toy-half-screen', isHalfScreen);
      rootEl.classList.toggle('toy-sdk-safe-area', hasSdkSafeArea);
      rootEl.dataset.toyDisplayMode = displayMode;

      if (isBiliToyHost() && isMobileFrame && !s.immersive) {
        if (isHalfScreen) {
          // Video half-screen mode sits below the video player (no iOS status bar above Toy).
          // Trust SDK safeArea when available; only apply a minimal cushion on Web preview.
          if (!hasSdkSafeArea) {
            if (top < 12) top = 12;
            if (bottom < 12) bottom = 12;
          }
        } else {
          // Full-screen non-immersive mobile Toy has status bar + [+关注]/[🎮|↗|✕] capsules.
          if (!hasSdkSafeArea || top === 0) {
            if (top < 104) top = 104;
            if (bottom < 16) bottom = 16;
          }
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
    const unsubContainer = this.onContainerChange((nextState) => {
      apply(nextState);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('resize'));
      }
    });
    const unsubPlayer = this.onPlayerChange((playerState) => {
      this._playerSnapshot = {
        supported: true,
        active: (Number(playerState?.duration) || 0) > 0 || (Number(playerState?.rate) || 0) > 0 || Boolean(playerState?.playing),
        ...playerState,
      };
      apply(null);
    });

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
    if (!this.raw?.getUserProfile) {
      return { isLogin: true, mid: '', nickname: '本地测试员', avatar: '', mocked: true };
    }
    try {
      const res = await this.raw.getUserProfile();
      const data = res?.data?.data || res?.data || res || {};
      const nickname = String(data.nickname || data.uname || data.name || '').trim();
      const avatar = String(data.avatar || data.face || '').trim();
      const mid = String(data.mid || data.uid || '').trim();
      const isLogin = data.isLogin !== undefined
        ? Boolean(data.isLogin)
        : (res?.status === 'ok' || Boolean(nickname || mid || data.toyOpenId));
      return {
        isLogin,
        mid,
        nickname: nickname || 'B站玩家',
        avatar,
        toyOpenId: String(data.toyOpenId || data.toy_open_id || ''),
        raw: res,
        mocked: false,
      };
    } catch {
      return { isLogin: false, mid: '', nickname: 'B站玩家', avatar: '', mocked: false };
    }
  }

  async getAuthorProfile() {
    if (!this.raw?.getAuthorProfile) {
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

  getMockEngagement() {
    const fallback = {
      isFollowing: false,
      isCharging: false,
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
    if (!this.raw?.getAuthorRelation) {
      const mock = this.getMockEngagement();
      return {
        isFollowing: mock.isFollowing,
        isCharging: mock.isCharging,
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
        data.is_charging ||
        data.charging ||
        data.isMonthlyCharge ||
        res?.isCharging ||
        false
      );
      return { isFollowing, isCharging, isAuthor, attribute: attr, raw: res, mocked: false };
    } catch {
      return { isFollowing: false, isCharging: false, isAuthor: false, attribute: 0, mocked: false };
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
   * Queries user's like/coin/favorite status on one or more linked Bilibili videos.
   * Accepts BV IDs (`videos`) and/or AV IDs (`aids`). Falls back to `this.linkedVideos`.
   */
  async getVideoUserActions({ videos, aids } = {}) {
    const bvList = (Array.isArray(videos) ? videos : videos ? [videos] : this.linkedVideos).filter(Boolean);
    const aidList = (Array.isArray(aids) ? aids : aids ? [aids] : []).filter(Boolean);

    if (!this.raw?.getVideoUserActions) {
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
        const itemCoins = Math.max(0, Number(item?.coinCount ?? item?.coin ?? item?.coins ?? 0) || 0);
        const itemFav = Boolean(item?.favorited ?? item?.fav ?? item?.favorite ?? item?.isFavorited);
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
      if ('liked' in payload || 'coinCount' in payload || 'favorited' in payload || 'like' in payload) {
        return [payload];
      }
      const values = Object.values(payload).filter((v) => v && typeof v === 'object');
      if (values.length > 0) return values;
    }
    return [];
  }

  /**
   * Unified snapshot of follow, charge, and video triple-action status.
   * Cached briefly (5s) unless `force: true` is passed (e.g. after user clicks "刷新验证").
   */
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
      isAuthor,
      isPreview,
      isFollowing: Boolean(isAuthor || relation.isFollowing),
      isCharging: Boolean(isAuthor || relation.isCharging || charge.unlocked),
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

  /**
   * Declarative unlock evaluator for bonus items, easter eggs, or ranked modes.
   * Author self-play (`isAuthor`) and Bilibili creator preview (`isPreview`) auto-unlock.
   * Requirements:
   *   - 'follow'
   *   - 'like'
   *   - 'triple' (liked + coinCount > 0 + favorited)
   *   - 'follow_or_triple' (recommended: Potato Epic / 土豆史诗 pattern)
   *   - 'follow_and_triple'
   *   - 'charge'
   */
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

  async saveCloud(items, { retries = 2 } = {}) {
    const stringItems = {};
    for (const [k, v] of Object.entries(items || {})) {
      stringItems[k] = typeof v === 'string' ? v : JSON.stringify(v);
    }

    const localKey = `toy_mock_cloud_${this.gameId}`;
    try {
      const prev = JSON.parse(localStorage.getItem(localKey) || '{}');
      localStorage.setItem(localKey, JSON.stringify({ ...prev, ...stringItems }));
    } catch {}

    this._cloudCache = { ...(this._cloudCache || {}), ...stringItems };

    const now = Date.now();
    if (!this.raw?.setCloudStorage || now < this._backoffUntil) {
      return { ok: false, cached: true, mocked: !this.raw?.setCloudStorage };
    }
    if (now - this._lastCloudWrite < this.throttleMs) {
      return { ok: false, throttled: true };
    }
    this._lastCloudWrite = now;

    let attempt = 0;
    while (attempt <= retries) {
      try {
        await this.raw.setCloudStorage(stringItems);
        this._backoffUntil = 0;
        return { ok: true, mocked: false };
      } catch (err) {
        const isRateLimit = err?.type === 'http_error' && Number(err?.code) === 307044;
        if (!isRateLimit || attempt >= retries) {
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
    const keyList = Array.isArray(keys) ? keys : [keys];
    if (!force && this._cloudCache) {
      const hasAll = keyList.every((k) => Object.prototype.hasOwnProperty.call(this._cloudCache, k));
      if (hasAll) return { ...this._cloudCache };
    }

    let localData = {};
    try {
      localData = JSON.parse(localStorage.getItem(`toy_mock_cloud_${this.gameId}`) || '{}');
    } catch {}

    if (this.raw?.getCloudStorage) {
      try {
        const remote = await this.raw.getCloudStorage(keyList);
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

  async submitScore(board = 1, score = 0) {
    const safeBoard = Math.max(1, Math.min(5, Math.floor(Number(board) || 1)));
    const safeScore = Math.max(0, Math.min(16777215, Math.floor(Number(score) || 0)));
    const localKey = `toy_mock_rank_${this.gameId}_${safeBoard}`;
    try {
      const prev = Number(localStorage.getItem(localKey) || '0');
      if (safeScore > prev) localStorage.setItem(localKey, String(safeScore));
    } catch {}

    if (!this.raw?.submitScore) {
      return { ok: true, mocked: true, board: safeBoard, score: safeScore };
    }
    try {
      const res = await this.raw.submitScore({ board: safeBoard, score: safeScore });
      return { ok: true, mocked: false, board: safeBoard, score: res?.score ?? safeScore };
    } catch (err) {
      return { ok: false, mocked: false, board: safeBoard, score: safeScore, error: err };
    }
  }

  async getRankList({ board = 1, period = 'all', limit = 20 } = {}) {
    const safeBoard = Math.max(1, Math.min(5, Math.floor(Number(board) || 1)));
    const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(limit) || 20)));
    if (this.raw?.getRankList) {
      try {
        const res = await this.raw.getRankList({ board: safeBoard, period, limit: safeLimit });
        const rawList = Array.isArray(res) ? res : (res?.list || res?.items || res?.ranks || []);
        const list = rawList.map((item, idx) => ({
          rank: Number(item?.rank) || idx + 1,
          nickname: String(item?.nickname || item?.uname || item?.name || 'B站玩家'),
          avatar: String(item?.avatar || item?.face || ''),
          score: Number(item?.score) || 0,
          isSelf: Boolean(item?.isSelf || item?.is_self),
        }));
        return { ok: true, mocked: false, list };
      } catch (err) {
        return { ok: false, mocked: false, list: [], error: err };
      }
    }

    const localKey = `toy_mock_rank_${this.gameId}_${safeBoard}`;
    let localBest = 0;
    try {
      localBest = Number(localStorage.getItem(localKey) || '0');
    } catch {}
    const seeds = safeBoard === 1
      ? [
          { nickname: '星环构筑师', score: 24800 },
          { nickname: '午夜值班员', score: 18650 },
          { nickname: '碎甲重炮手', score: 14200 },
          { nickname: '冰霜折射派', score: 9800 },
          { nickname: '浮空哨兵', score: 6400 },
        ]
      : [
          { nickname: '无尽守夜人', score: 18 },
          { nickname: '午夜值班员', score: 14 },
          { nickname: '星环构筑师', score: 11 },
          { nickname: '碎甲重炮手', score: 8 },
          { nickname: '浮空哨兵', score: 5 },
        ];
    const merged = [...seeds];
    if (localBest > 0) {
      merged.push({ nickname: '我（本地战绩）', score: localBest, isSelf: true });
    }
    merged.sort((a, b) => b.score - a.score);
    const list = merged.slice(0, safeLimit).map((item, idx) => ({
      rank: idx + 1,
      nickname: item.nickname,
      avatar: '',
      score: item.score,
      isSelf: Boolean(item.isSelf),
    }));
    return { ok: true, mocked: true, list };
  }

  async getMyRank({ board = 1, period = 'all' } = {}) {
    const safeBoard = Math.max(1, Math.min(5, Math.floor(Number(board) || 1)));
    if (this.raw?.getMyRank) {
      try {
        const res = await this.raw.getMyRank({ board: safeBoard, period });
        return {
          ok: true,
          mocked: false,
          ranked: Boolean(res?.ranked),
          rank: Number(res?.rank) || 0,
          score: Number(res?.score) || 0,
        };
      } catch {
        return { ok: false, mocked: false, ranked: false, guest: true, rank: 0, score: 0 };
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
      ranked: localBest > 0,
      rank: localBest > 0 ? 1 : 0,
      score: localBest,
    };
  }

  /**
   * Saves a base64 PNG result card to Bilibili App album (with browser download fallback).
   * Respects the 5 MB base64 ceiling on Bilibili Toy App.
   */
  _isMobileOrWebView() {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    if (/iphone|ipad|ipod|android|biliapp|bilibili|micromessenger|qq\//i.test(ua)) return true;
    return window.innerWidth <= 720 && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
  }

  /**
   * Saves a base64 PNG result card to Bilibili App album (with safe Desktop-only Blob download).
   * Respects the 5 MB base64 ceiling on Bilibili Toy App.
   * Never triggers `<a href="data:..." download>` on mobile/WebView (which navigates away from the game!).
   */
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
        a.download = `${this.gameId}-result-${Date.now().toString(36)}.png`;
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

  /**
   * Invokes Bilibili App's native picture share panel (WeChat/QQ/Dynamic/Album) for a base64 poster.
   */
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

  async getQrCode(path = '', size = 220) {
    if (!this.raw?.getQrCode) return null;
    try {
      const res = await this.raw.getQrCode({ path, size });
      if (typeof res === 'string') return res;
      return res?.url || res?.qrCode || res?.data?.url || null;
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
      : (document?.title || this.gameId);

    if (this.raw?.share && this.isSupport('share')) {
      try {
        await this.raw.share(resolvedPath ? { path: resolvedPath } : undefined);
        return { ok: true, method: 'toy_share' };
      } catch {}
    }
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: shareTitle, url: window?.location?.href });
        return { ok: true, method: 'web_share' };
      } catch {}
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof window !== 'undefined') {
      try {
        await navigator.clipboard.writeText(window.location.href);
        return { ok: true, method: 'clipboard' };
      } catch {}
    }
    return { ok: false, method: 'none' };
  }

  /**
   * In-site Bilibili navigation only (strictly no external URLs per Toy compliance).
   * Common pageType values: 'space' (UP主主页), 'video' (视频页), 'toy' (其他Toy).
   */
  async navigate(pageType, targetId = '', extra = undefined) {
    if (!this.raw?.navigate || !pageType) {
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
}
