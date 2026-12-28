/**
 * ProgressionStore.js — Generic Meta-Progression, Ranks, Currency & Tech-Tree Store
 * ---------------------------------------------------------------------------------
 * Persists player XP, currency (credits), multi-level upgrades, and unlocked collections
 * to localStorage with optional BiliToySDK cloud sync.
 */

export class ProgressionStore {
  constructor({
    storageKey = 'toy_progression_v1',
    ranks = [{ title: '见习玩家', minXp: 0 }],
    upgrades = [],
    sdk = null,
    initialCredits = 0,
    extraDefaults = {},
  } = {}) {
    this.storageKey = storageKey;
    this.ranks = ranks;
    this.upgrades = upgrades;
    this.sdk = sdk;
    this.initialCredits = initialCredits;
    this.extraDefaults = extraDefaults;
    this.state = this.load();
  }

  _defaultState() {
    const upgradesMap = {};
    for (const u of this.upgrades) upgradesMap[u.id] = 0;
    return {
      xp: 0,
      credits: this.initialCredits,
      upgrades: upgradesMap,
      collections: {},
      stats: { runs: 0, wins: 0, bestScore: 0, bestStreak: 0 },
      ...structuredClone(this.extraDefaults),
    };
  }

  load() {
    const base = this._defaultState();
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(this.storageKey) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...base,
          ...parsed,
          upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
          collections: { ...base.collections, ...(parsed.collections || {}) },
          stats: { ...base.stats, ...(parsed.stats || {}) },
        };
      }
    } catch {}
    return base;
  }

  save() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.storageKey, JSON.stringify(this.state));
      }
    } catch {}
    if (this.sdk?.saveCloud) {
      this.sdk.saveCloud({ [this.storageKey]: this.state }).catch?.(() => {});
    }
  }

  getRank() {
    let current = this.ranks[0] || { title: 'Lv.1', minXp: 0 };
    let next = null;
    for (let i = 0; i < this.ranks.length; i++) {
      if (this.state.xp >= this.ranks[i].minXp) {
        current = this.ranks[i];
        next = this.ranks[i + 1] || null;
      }
    }
    return { current, next };
  }

  addXp(amount) {
    const prevTitle = this.getRank().current.title;
    this.state.xp = Math.max(0, this.state.xp + Math.round(amount));
    const after = this.getRank();
    this.save();
    return { xp: this.state.xp, promoted: after.current.title !== prevTitle, rank: after.current };
  }

  addCredits(amount) {
    this.state.credits = Math.max(0, this.state.credits + Math.round(amount));
    this.save();
    return this.state.credits;
  }

  getUpgradeLevel(id) {
    return this.state.upgrades[id] || 0;
  }

  buyUpgrade(id) {
    const def = this.upgrades.find((u) => u.id === id);
    if (!def) return { ok: false, reason: 'not_found' };
    const lvl = this.getUpgradeLevel(id);
    const maxLevel = def.maxLevel ?? (def.costs ? def.costs.length : 1);
    if (lvl >= maxLevel) return { ok: false, reason: 'maxed' };
    const cost = Array.isArray(def.costs) ? def.costs[lvl] : Number(def.cost || 0);
    if (this.state.credits < cost) return { ok: false, reason: 'insufficient_credits', cost };

    this.state.credits -= cost;
    this.state.upgrades[id] = lvl + 1;
    this.save();
    return { ok: true, id, level: lvl + 1, cost, creditsLeft: this.state.credits };
  }

  unlockCollectionItem(collectionKey, itemId) {
    if (!this.state.collections[collectionKey]) {
      this.state.collections[collectionKey] = [];
    }
    const list = this.state.collections[collectionKey];
    if (!list.includes(itemId)) {
      list.push(itemId);
      this.save();
      return true;
    }
    return false;
  }

  getCollection(collectionKey) {
    return this.state.collections[collectionKey] || [];
  }
}
