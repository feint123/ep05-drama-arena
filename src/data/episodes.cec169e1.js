/**
 * EP05《像素短剧片场：反杀时刻》剧本总索引
 * 汇总三大热门短剧频道（都市重生 / 玄幻修仙 / 规则怪谈）共 15 集，保持原有公开导出不变。
 */

import { GOLDFINGER_CARDS } from './episodeHelpers.cdeb9054.js';
import { URBAN_SERIES_ENTRY } from './seriesUrban.51d7f013.js';
import { XIANXIA_SERIES_ENTRY } from './seriesXianxia.6d519998.js';
import { HORROR_SERIES_ENTRY } from './seriesHorror.4f29bbd5.js';

export { GOLDFINGER_CARDS };

export const DRAMA_SERIES = [
  URBAN_SERIES_ENTRY,
  XIANXIA_SERIES_ENTRY,
  HORROR_SERIES_ENTRY,
];

// Flat list for backward compatibility & codex lookups
export const EPISODES = DRAMA_SERIES.flatMap((s) => s.episodes);

export function getSeriesById(seriesId) {
  return DRAMA_SERIES.find((s) => s.id === seriesId) || DRAMA_SERIES[0];
}

export function getEpisodeById(id) {
  return EPISODES.find((ep) => ep.id === id) || EPISODES[0];
}

export function getNextEpisode(epId) {
  const cur = getEpisodeById(epId);
  const series = getSeriesById(cur.seriesId);
  const idx = series.episodes.findIndex((e) => e.id === epId);
  if (idx >= 0 && idx + 1 < series.episodes.length) {
    return series.episodes[idx + 1];
  }
  return null;
}
