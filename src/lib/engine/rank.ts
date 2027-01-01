/**
 * Ranks by rating AND how many people rated. A lone 5-star review should not beat 4.6
 * from two thousand people, so each score is pulled towards the average until enough
 * votes arrive (a Bayesian average).
 */
export type RankRule = { average: number; weight: number; newBelow: number };
export const PLACE_RULE: RankRule = { average: 4, weight: 50, newBelow: 20 };
export const TITLE_RULE: RankRule = { average: 6.7, weight: 150, newBelow: 40 };

export const fairScore = (rating: number, votes: number, r: RankRule) => (votes * rating + r.weight * r.average) / (votes + r.weight);

type Rated = { rating: number | null; votes: number | null };
/** New means the source counts ratings and there are only a few. Unknown is not new. */
export const isNew = (x: Rated, r: RankRule) => x.votes !== null && x.votes < r.newBelow;

/**
 * Best-rated first, with one place kept for a newcomer so new listings get seen.
 * Newcomers are ordered by `buzz`: the source's own popularity or relevance.
 */
export function topRated<T extends Rated>(items: T[], rule: RankRule, limit: number, buzz: (x: T, i: number) => number, adjust: (x: T) => number = () => 0): T[] {
  const buzzOf = new Map(items.map((x, i) => [x, buzz(x, i)]));
  const byBuzz = (a: T, b: T) => buzzOf.get(b)! - buzzOf.get(a)!;
  const fresh = items.filter((x) => isNew(x, rule)).sort(byBuzz);
  const known = items.filter((x) => !isNew(x, rule) && x.rating !== null && x.votes !== null)
    .sort((a, b) => fairScore(b.rating!, b.votes!, rule) + adjust(b) - (fairScore(a.rating!, a.votes!, rule) + adjust(a)));
  const unrated = items.filter((x) => !isNew(x, rule) && (x.rating === null || x.votes === null)).sort(byBuzz);
  const head = known.slice(0, fresh.length ? limit - 1 : limit);
  return [...head, ...fresh, ...known.slice(head.length), ...unrated].slice(0, limit);
}
