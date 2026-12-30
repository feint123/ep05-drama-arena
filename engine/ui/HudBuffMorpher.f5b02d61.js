/**
 * HudBuffMorpher.js
 * Modular DOM-reconciled HUD buff/synergy/debuff tag renderer that smoothly morphs
 * wide text pills into compact 16-bit pixel-icon badges when >= 3 tags are active,
 * preventing late-game HUD bloat while preserving animated transition clarity.
 */

const PIXEL_ICONS = {
  video: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="2" y="1" width="2" height="10" fill="currentColor"/><rect x="4" y="2" width="2" height="8" fill="currentColor"/><rect x="6" y="3" width="2" height="6" fill="currentColor"/><rect x="8" y="4" width="2" height="4" fill="currentColor"/><rect x="10" y="5" width="1" height="2" fill="currentColor"/></svg>`,
  event: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="6" y="1" width="3" height="2" fill="currentColor"/><rect x="4" y="3" width="4" height="2" fill="currentColor"/><rect x="3" y="5" width="6" height="2" fill="currentColor"/><rect x="5" y="7" width="3" height="2" fill="currentColor"/><rect x="3" y="9" width="3" height="2" fill="currentColor"/></svg>`,
  music: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="5" y="1" width="5" height="2" fill="currentColor"/><rect x="5" y="3" width="2" height="6" fill="currentColor"/><rect x="8" y="3" width="2" height="5" fill="currentColor"/><rect x="2" y="7" width="4" height="3" fill="currentColor"/><rect x="6" y="6" width="4" height="3" fill="currentColor"/></svg>`,
  truck: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="1" y="3" width="6" height="5" fill="currentColor"/><rect x="7" y="5" width="4" height="3" fill="currentColor"/><rect x="8" y="6" width="2" height="1" fill="#090d16"/><rect x="2" y="8" width="2" height="2" fill="currentColor"/><rect x="8" y="8" width="2" height="2" fill="currentColor"/></svg>`,
  summon: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="5" y="1" width="2" height="2" fill="currentColor"/><rect x="3" y="3" width="6" height="2" fill="currentColor"/><rect x="1" y="5" width="10" height="2" fill="currentColor"/><rect x="3" y="7" width="6" height="2" fill="currentColor"/><rect x="5" y="9" width="2" height="2" fill="currentColor"/></svg>`,
  synergy: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="5" y="1" width="2" height="10" fill="currentColor"/><rect x="1" y="5" width="10" height="2" fill="currentColor"/><rect x="3" y="3" width="6" height="6" fill="currentColor"/><rect x="5" y="5" width="2" height="2" fill="#090d16"/></svg>`,
  curse: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="3" y="1" width="6" height="2" fill="currentColor"/><rect x="2" y="3" width="8" height="5" fill="currentColor"/><rect x="3" y="4" width="2" height="2" fill="#090d16"/><rect x="7" y="4" width="2" height="2" fill="#090d16"/><rect x="3" y="8" width="6" height="2" fill="currentColor"/><rect x="4" y="10" width="1" height="1" fill="currentColor"/><rect x="7" y="10" width="1" height="1" fill="currentColor"/></svg>`,
  augment: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="3" y="3" width="6" height="6" fill="currentColor"/><rect x="5" y="5" width="2" height="2" fill="#090d16"/><rect x="4" y="1" width="1" height="2" fill="currentColor"/><rect x="7" y="1" width="1" height="2" fill="currentColor"/><rect x="4" y="9" width="1" height="2" fill="currentColor"/><rect x="7" y="9" width="1" height="2" fill="currentColor"/><rect x="1" y="4" width="2" height="1" fill="currentColor"/><rect x="1" y="7" width="2" height="1" fill="currentColor"/><rect x="9" y="4" width="2" height="1" fill="currentColor"/><rect x="9" y="7" width="2" height="1" fill="currentColor"/></svg>`,
  burn: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="5" y="1" width="2" height="2" fill="currentColor"/><rect x="4" y="3" width="4" height="2" fill="currentColor"/><rect x="2" y="5" width="8" height="4" fill="currentColor"/><rect x="4" y="9" width="4" height="2" fill="currentColor"/><rect x="5" y="6" width="2" height="3" fill="#FEF08A"/></svg>`,
  poison: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="5" y="1" width="2" height="2" fill="currentColor"/><rect x="4" y="3" width="4" height="2" fill="currentColor"/><rect x="3" y="5" width="6" height="4" fill="currentColor"/><rect x="4" y="9" width="4" height="2" fill="currentColor"/><rect x="4" y="6" width="2" height="1" fill="#090d16"/></svg>`,
  paralyze: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="6" y="1" width="3" height="2" fill="currentColor"/><rect x="4" y="3" width="4" height="2" fill="currentColor"/><rect x="2" y="5" width="7" height="2" fill="currentColor"/><rect x="5" y="7" width="3" height="2" fill="currentColor"/><rect x="3" y="9" width="3" height="2" fill="currentColor"/></svg>`,
  slow: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="5" y="1" width="2" height="10" fill="currentColor"/><rect x="1" y="5" width="10" height="2" fill="currentColor"/><rect x="2" y="2" width="2" height="2" fill="currentColor"/><rect x="8" y="2" width="2" height="2" fill="currentColor"/><rect x="2" y="8" width="2" height="2" fill="currentColor"/><rect x="8" y="8" width="2" height="2" fill="currentColor"/></svg>`,
};

function pickSynergyIcon(idOrName = '') {
  const s = String(idOrName);
  if (s.includes('音') || s.includes('music') || s.includes('sound') || s.includes('audio')) return PIXEL_ICONS.music;
  if (s.includes('百吨') || s.includes('推土') || s.includes('truck') || s.includes('tank')) return PIXEL_ICONS.truck;
  if (s.includes('召唤') || s.includes('电') || s.includes('summon') || s.includes('volt')) return PIXEL_ICONS.summon;
  return PIXEL_ICONS.synergy;
}

function pickDebuffIcon(id = '') {
  if (id === 'burn') return PIXEL_ICONS.burn;
  if (id === 'poison') return PIXEL_ICONS.poison;
  if (id === 'paralyze') return PIXEL_ICONS.paralyze;
  return PIXEL_ICONS.slow;
}

export class HudBuffMorpher {
  constructor({ synergyBarEl, debuffBarEl, compactThreshold = 3 } = {}) {
    this.synergyBarEl = synergyBarEl;
    this.debuffBarEl = debuffBarEl;
    this.compactThreshold = compactThreshold;
    this._wasSynergyCompact = false;
    this._wasDebuffCompact = false;
    this._morphTimer = null;
    this._debuffMorphTimer = null;

    // Allow tapping any compact icon chip to briefly peek its full label
    if (this.synergyBarEl) {
      this.synergyBarEl.addEventListener('click', (ev) => {
        const chip = ev.target.closest('.synergy-chip');
        if (!chip || !this.synergyBarEl.classList.contains('is-compact-icons')) return;
        chip.classList.add('is-peek');
        clearTimeout(chip._peekTimer);
        chip._peekTimer = setTimeout(() => chip.classList.remove('is-peek'), 1800);
      });
    }
  }

  reset() {
    this._wasSynergyCompact = false;
    this._wasDebuffCompact = false;
    clearTimeout(this._morphTimer);
    clearTimeout(this._debuffMorphTimer);
    if (this.synergyBarEl) {
      this.synergyBarEl.classList.remove('is-compact-icons', 'is-morphing-icons');
      this.synergyBarEl.classList.add('hidden');
      this.synergyBarEl.innerHTML = '';
    }
    if (this.debuffBarEl) {
      this.debuffBarEl.classList.remove('is-compact-icons', 'is-morphing-icons');
      this.debuffBarEl.classList.add('hidden');
      this.debuffBarEl.innerHTML = '';
    }
  }

  /**
   * Reconcile synergy/curse/augment/event chips in-place so CSS morph transitions
   * smoothly animate text-pills -> compact pixel-icon badges when count >= compactThreshold.
   */
  updateSynergyBar(items = []) {
    const bar = this.synergyBarEl;
    if (!bar) return;

    if (!items.length) {
      bar.classList.add('hidden');
      bar.classList.remove('is-compact-icons', 'is-morphing-icons');
      bar.innerHTML = '';
      this._wasSynergyCompact = false;
      return;
    }

    bar.classList.remove('hidden');

    // Index existing DOM chips by stable data-chip-id
    const existing = new Map();
    for (const el of Array.from(bar.children)) {
      const cid = el.getAttribute('data-chip-id');
      if (cid) existing.set(cid, el);
    }

    const nextIds = new Set();
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      nextIds.add(it.id);
      let el = existing.get(it.id);
      const isNew = !el;
      if (!el) {
        el = document.createElement('span');
        el.setAttribute('data-chip-id', it.id);
        el.innerHTML = `<span class="syn-ico" aria-hidden="true"></span><span class="syn-label"></span><span class="syn-badge"></span>`;
      }

      const baseCls = `synergy-chip ${it.cls || ''}${el.classList.contains('is-peek') ? ' is-peek' : ''}${isNew ? ' is-entering' : ''}`;
      if (el.className !== baseCls) el.className = baseCls;
      el.setAttribute('aria-label', it.badge ? `${it.label} ${it.badge}` : it.label);

      const icoEl = el.querySelector('.syn-ico');
      const labelEl = el.querySelector('.syn-label');
      const badgeEl = el.querySelector('.syn-badge');
      const svg = it.icon === 'synergy' ? pickSynergyIcon(`${it.id} ${it.label}`) : (PIXEL_ICONS[it.icon] || PIXEL_ICONS.synergy);
      if (icoEl && icoEl.dataset.icoKey !== it.icon + it.id) {
        icoEl.innerHTML = svg;
        icoEl.dataset.icoKey = it.icon + it.id;
      }
      if (labelEl && labelEl.textContent !== it.label) labelEl.textContent = it.label;
      if (badgeEl) {
        const bText = it.badge || '';
        if (badgeEl.textContent !== bText) badgeEl.textContent = bText;
        badgeEl.classList.toggle('hidden', !bText);
      }

      if (bar.children[i] !== el) {
        bar.insertBefore(el, bar.children[i] || null);
      }
      if (isNew) {
        setTimeout(() => el.classList.remove('is-entering'), 360);
      }
    }

    // Remove stale chips
    for (const [cid, el] of existing.entries()) {
      if (!nextIds.has(cid)) el.remove();
    }

    // Trigger animated morph transition when crossing compactThreshold
    const shouldCompact = items.length >= this.compactThreshold;
    if (shouldCompact !== this._wasSynergyCompact) {
      this._wasSynergyCompact = shouldCompact;
      bar.classList.remove('is-morphing-icons');
      void bar.offsetWidth;
      bar.classList.toggle('is-compact-icons', shouldCompact);
      bar.classList.add('is-morphing-icons');
      clearTimeout(this._morphTimer);
      this._morphTimer = setTimeout(() => bar.classList.remove('is-morphing-icons'), 480);
    } else {
      bar.classList.toggle('is-compact-icons', shouldCompact);
    }
  }

  /**
   * Reconcile active debuff pills with the same smooth icon-morph when >= compactThreshold.
   */
  updateDebuffBar(debuffs = []) {
    const bar = this.debuffBarEl;
    if (!bar) return;

    if (!debuffs.length) {
      bar.classList.add('hidden');
      bar.classList.remove('is-compact-icons', 'is-morphing-icons');
      bar.innerHTML = '';
      this._wasDebuffCompact = false;
      return;
    }

    bar.classList.remove('hidden');

    const existing = new Map();
    for (const el of Array.from(bar.children)) {
      const did = el.getAttribute('data-debuff-id');
      if (did) existing.set(did, el);
    }

    const nextIds = new Set();
    for (let i = 0; i < debuffs.length; i++) {
      const d = debuffs[i];
      const did = String(d.id || i);
      nextIds.add(did);
      let el = existing.get(did);
      if (!el) {
        el = document.createElement('span');
        el.className = 'debuff-pill';
        el.setAttribute('data-debuff-id', did);
        el.innerHTML = `<span class="db-ico" aria-hidden="true">${pickDebuffIcon(did)}</span><span class="db-label"></span><span class="db-time"></span>`;
      }
      el.style.setProperty('--db-col', d.color);
      el.style.setProperty('--db-bg', d.bg);
      el.setAttribute('aria-label', `${d.label} (${d.remaining.toFixed(1)}s)`);

      const lbl = el.querySelector('.db-label');
      const tm = el.querySelector('.db-time');
      if (lbl && lbl.textContent !== d.label) lbl.textContent = d.label;
      if (tm) tm.textContent = `${d.remaining.toFixed(1)}s`;

      if (bar.children[i] !== el) {
        bar.insertBefore(el, bar.children[i] || null);
      }
    }

    for (const [did, el] of existing.entries()) {
      if (!nextIds.has(did)) el.remove();
    }

    const shouldCompact = debuffs.length >= this.compactThreshold;
    if (shouldCompact !== this._wasDebuffCompact) {
      this._wasDebuffCompact = shouldCompact;
      bar.classList.remove('is-morphing-icons');
      void bar.offsetWidth;
      bar.classList.toggle('is-compact-icons', shouldCompact);
      bar.classList.add('is-morphing-icons');
      clearTimeout(this._debuffMorphTimer);
      this._debuffMorphTimer = setTimeout(() => bar.classList.remove('is-morphing-icons'), 480);
    } else {
      bar.classList.toggle('is-compact-icons', shouldCompact);
    }
  }
}
