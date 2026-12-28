/**
 * CodexStore — Persistent Collection Codex & Meta-Progression Store
 *
 * Generic localStorage-backed store for roguelike / arcade games that track:
 * - Multi-category discovered entries (weapons, enemies, synergies, cards, endings, etc.)
 * - Run statistics (runs, victories, bestScore)
 * - Persistent player settings (e.g. shakeMode, sfxVolume)
 *
 * Safe against private-browsing / storage quota failures and supports deferred saves
 * during high-frequency combat events to prevent main-thread IO stutter.
 */
export class CodexStore {
  constructor({
    storageKey,
    categories = ['items'],
    defaultSettings = { shakeMode: 'mild' },
  } = {}) {
    if (!storageKey) {
      throw new Error('CodexStore requires a storageKey');
    }
    this.storageKey = storageKey;
    this.categories = Array.isArray(categories) ? categories.slice() : ['items'];
    this.defaultSettings = { ...defaultSettings };
    this.state = this._load();
  }

  _createDefaultState() {
    const base = {
      runs: 0,
      victories: 0,
      bestScore: 0,
      ...this.defaultSettings,
    };
    for (const cat of this.categories) {
      base[cat] = {};
    }
    return base;
  }

  _load() {
    const fallback = this._createDefaultState();
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      const merged = { ...fallback, ...parsed };
      for (const cat of this.categories) {
        merged[cat] = parsed && typeof parsed[cat] === 'object' && parsed[cat] !== null
          ? parsed[cat]
          : {};
      }
      return merged;
    } catch {
      return fallback;
    }
  }

  save() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch {
      // Ignore quota / privacy-mode errors
    }
  }

  getCategory(category) {
    if (!this.state[category] || typeof this.state[category] !== 'object') {
      this.state[category] = {};
    }
    return this.state[category];
  }

  getEntry(category, id) {
    return this.getCategory(category)[id] || null;
  }

  getCategoryCount(category) {
    return Object.keys(this.getCategory(category)).length;
  }

  /**
   * Records or updates a codex entry.
   * Returns `true` if this was a brand-new discovery.
   * When `deferSave: true`, only persists immediately on brand-new discovery to avoid combat IO stutter.
   */
  recordDiscovery(category, id, updater, { deferSave = false } = {}) {
    const bucket = this.getCategory(category);
    const prev = bucket[id];
    const isNew = !prev;
    bucket[id] = typeof updater === 'function' ? updater(prev) : { ...(prev || {}), ...(updater || {}) };
    if (!deferSave || isNew) {
      this.save();
    }
    return isNew;
  }

  getSetting(key, fallback = undefined) {
    if (this.state[key] !== undefined) return this.state[key];
    return fallback !== undefined ? fallback : this.defaultSettings[key];
  }

  setSetting(key, value) {
    this.state[key] = value;
    this.save();
    return value;
  }

  toggleSetting(key, valueA, valueB) {
    const next = this.getSetting(key, valueA) === valueB ? valueA : valueB;
    return this.setSetting(key, next);
  }

  recordRunEnd({ victory = false, score = 0 } = {}) {
    this.state.runs = (this.state.runs || 0) + 1;
    if (victory) this.state.victories = (this.state.victories || 0) + 1;
    if (score > (this.state.bestScore || 0)) this.state.bestScore = score;
    this.save();
  }

  /**
   * Computes collection counts against a `{ [category]: totalPossible }` map.
   */
  getCollectionSummary(totalsMap = {}) {
    const counts = {};
    let collected = 0;
    let totalPossible = 0;
    for (const cat of this.categories) {
      const count = this.getCategoryCount(cat);
      counts[cat] = count;
      collected += count;
      totalPossible += Number(totalsMap[cat] || 0);
    }
    return { collected, totalPossible, counts };
  }
}
