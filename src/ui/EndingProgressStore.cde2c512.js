const STORAGE_KEY = 'ep05_drama_endings_v2';

export function fmtClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function formatKineticText(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/【([^】]+)】/g, '<span class="kw-pop">【$1】</span>');
}

function loadUnlockedEndings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function createEndingProgressStore(sdk) {
  const unlockedEndings = loadUnlockedEndings();

  function recordEnding(epId, endingId) {
    if (!unlockedEndings[epId]) unlockedEndings[epId] = [];
    if (!unlockedEndings[epId].includes(endingId)) {
      unlockedEndings[epId].push(endingId);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(unlockedEndings));
      } catch {
        // ignore storage errors
      }
      sdk?.setCloudStorage?.({ ep05_endings_v2: JSON.stringify(unlockedEndings) }).catch?.(() => {});
    }
  }

  function getTotalUnlockedCount() {
    return Object.values(unlockedEndings).reduce(
      (acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0),
      0
    );
  }

  function getUnlockedForEpisode(epId) {
    return unlockedEndings[epId] || [];
  }

  return {
    unlockedEndings,
    recordEnding,
    getTotalUnlockedCount,
    getUnlockedForEpisode,
  };
}
