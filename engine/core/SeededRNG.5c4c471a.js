/**
 * SeededRNG.js — Deterministic PRNG (Mulberry32), Daily Seed & Bit-Packed Share Code Utilities
 * --------------------------------------------------------------------------------------------
 * Extracted from ep03-booth-404 for universal reuse across Bilibili Toy games:
 *   - Deterministic random runs & global Daily Challenge seeds
 *   - Unambiguous 32-char Base32 alphabet for comment-section challenge codes
 */

export const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 unambiguous chars (5 bits each)

export function hashStringToSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRNG(seedInput) {
  let a = typeof seedInput === 'number' ? (seedInput >>> 0) : hashStringToSeed(String(seedInput));
  if (a === 0) a = 0x9e3779b9;

  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int(min, max) {
      return Math.floor(next() * (max - min + 1)) + min;
    },
    float(min, max, decimals = 1) {
      const val = min + next() * (max - min);
      const p = Math.pow(10, decimals);
      return Math.round(val * p) / p;
    },
    chance(prob) {
      return next() < prob;
    },
    pick(arr) {
      if (!arr || arr.length === 0) return undefined;
      return arr[Math.floor(next() * arr.length)];
    },
    shuffle(arr) {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
    sample(arr, count) {
      return this.shuffle(arr).slice(0, Math.min(count, arr.length));
    },
  };
}

export function getTodaySeedLabel(prefix = 'DAILY') {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${prefix}-${y}${m}${d}`;
}

export function makeRandomSeedLabel(prefix = 'SHIFT', length = 6) {
  let code = `${prefix}-`;
  for (let i = 0; i < length; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

/**
 * Encodes an unsigned integer (up to 5 * length bits, e.g. 20 bits for 4 chars)
 * into a compact human-readable share code like "B4-K9X2".
 */
export function encodePackedCode(packedInt, { prefix = 'G1', length = 4, alphabet = CODE_ALPHABET } = {}) {
  let body = '';
  for (let i = length - 1; i >= 0; i--) {
    body += alphabet[(packedInt >>> (i * 5)) & 31];
  }
  return prefix ? `${prefix}-${body}` : body;
}

/**
 * Decodes a share code back into `{ code, body, packed }`, or returns null if invalid.
 */
export function decodePackedCode(rawCode, { prefix = 'G1', length = 4, alphabet = CODE_ALPHABET } = {}) {
  const clean = String(rawCode || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const upperPrefix = String(prefix || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = upperPrefix && clean.startsWith(upperPrefix)
    ? clean.slice(upperPrefix.length, upperPrefix.length + length)
    : clean.slice(0, length);

  if (body.length !== length) return null;

  let packed = 0;
  for (let i = 0; i < length; i++) {
    const idx = alphabet.indexOf(body[i]);
    if (idx < 0) return null;
    packed = (packed << 5) | idx;
  }

  return {
    code: upperPrefix ? `${upperPrefix}-${body}` : body,
    body,
    packed: packed >>> 0,
  };
}
