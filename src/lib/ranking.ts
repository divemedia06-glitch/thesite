export interface RankableGame {
  plays: number;
  rating: number;
  reviewCount: number;
  released: string;
}

/**
 * Deterministic popularity score where real play count dominates.
 * Higher rating/review count and newer release date act only as tie-breakers
 * when play counts are equal or still at zero.
 */
export function getPopularityScore(game: RankableGame): number {
  const plays = Math.max(0, Number(game.plays) || 0);
  const rating = Math.max(0, Math.min(5, Number(game.rating) || 0));
  const reviews = Math.max(0, Number(game.reviewCount) || 0);
  const ratingTieBreak = rating > 0 ? (rating / 5) * Math.log1p(reviews + 1) * 0.1 : 0;
  const releasedMs = Date.parse(game.released || '') || 0;
  // Normalize release date to a tiny fraction (< 0.001) so even 1 play beats recency
  const recencyTieBreak = releasedMs > 0 ? (releasedMs / 1e16) : 0;
  return plays + ratingTieBreak + recencyTieBreak;
}

/**
 * Trending score that properly rewards play count even when a game has no ratings yet.
 * Fixes the old `plays * rating` bug where 0-rated games always scored 0.
 */
export function getTrendingScore(game: RankableGame): number {
  const plays = Math.max(0, Number(game.plays) || 0);
  const rating = Math.max(0, Math.min(5, Number(game.rating) || 0));
  const reviews = Math.max(0, Number(game.reviewCount) || 0);
  const qualityMultiplier = 1 + (rating > 0 ? (rating / 5) * 0.5 : 0);
  const reviewBonus = Math.log1p(reviews) * 0.25;
  const releasedMs = Date.parse(game.released || '') || 0;
  const recencyTieBreak = releasedMs > 0 ? (releasedMs / 1e16) : 0;
  return plays * qualityMultiplier + reviewBonus + recencyTieBreak;
}

export function sortByMostPlayed<T extends RankableGame>(games: T[]): T[] {
  return [...games].sort((a, b) => {
    const playDiff = (b.plays || 0) - (a.plays || 0);
    if (playDiff !== 0) return playDiff;
    const scoreDiff = getPopularityScore(b) - getPopularityScore(a);
    if (scoreDiff !== 0) return scoreDiff;
    return (b.released || '').localeCompare(a.released || '');
  });
}

export function sortByTrending<T extends RankableGame>(games: T[]): T[] {
  return [...games].sort((a, b) => {
    const diff = getTrendingScore(b) - getTrendingScore(a);
    if (diff !== 0) return diff;
    return (b.released || '').localeCompare(a.released || '');
  });
}
