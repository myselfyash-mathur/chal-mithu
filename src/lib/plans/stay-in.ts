import "server-only";
import { HOME_IDEAS, SNACKS, STARTER_TITLES } from "@/lib/catalog/home";
import { ageCap, latestFrom, StayInResponseSchema, type StayInRequest, type StayInResponse, type Title } from "@/lib/contracts/watch";
import { fairScore, TITLE_RULE } from "@/lib/engine/rank";
import type { ProviderGuard } from "@/lib/http/resilience";
import { newestFirst, type TmdbProvider } from "@/lib/providers/tmdb";
import { blinkitLink, instamartLink, justWatchLink, swiggyHomeLink } from "@/lib/security/links";

const rotate = <T,>(xs: T[], by: number) => (xs.length ? [...xs.slice(by % xs.length), ...xs.slice(0, by % xs.length)] : xs);

export async function stayIn(r: StayInRequest, deps: { tmdb: TmdbProvider; guard: ProviderGuard; now: () => Date; requestId: string }): Promise<StayInResponse> {
  const cap = ageCap(r);
  const notices: StayInResponse["notices"] = [];
  let titles: Title[] = [];
  let rated = false;

  if (deps.tmdb.canSearch) {
    const types = r.type === "either" ? (["movie", "series"] as const) : [r.type];
    const res = await deps.guard.run("tmdb", deps.requestId, async (signal) =>
      Promise.all(types.map((type) => deps.tmdb.watch({ type, mood: r.mood, language: r.language, cap, era: r.era, shuffle: r.shuffle }, signal))));
    if (res.ok) {
      titles = merge(res.value, r.era);
      rated = titles.length > 0;
    } else notices.push("ratings_down");
  }
  if (!rated) {
    const picks = starters(r, cap, deps.now());
    titles = picks.titles;
    if (titles.length) notices.push("our_picks");
    if (picks.toppedUp) notices.push("topped_up");
  }
  // One last check in one place, whichever source the titles came from.
  titles = titles.filter((t) => (cap === 18 ? true : t.minAge !== null && t.minAge <= cap));
  if (titles.length < 3) notices.push("few_matches");

  const ideas = HOME_IDEAS.filter((i) => i.company.includes(r.company) && i.minAge <= cap);
  const sorted = [...ideas.filter((i) => i.moods.includes(r.mood)), ...ideas.filter((i) => !i.moods.includes(r.mood))];
  return StayInResponseSchema.parse({
    generatedAt: deps.now().toISOString(), ageCap: cap, titles,
    activities: rotate(sorted, r.shuffle * 3).slice(0, 3).map(({ id, title, blurb }) => ({ id, title, blurb })),
    snack: {
      title: SNACKS[r.mood].title, blurb: SNACKS[r.mood].blurb, link: { label: "Order on Swiggy", url: swiggyHomeLink() },
      items: SNACKS[r.mood].items.map((name) => ({ name, links: [{ label: "Blinkit", url: blinkitLink(name) }, { label: "Instamart", url: instamartLink(name) }] })),
    },
    notices, attributions: rated ? ["tmdb"] : [],
  } satisfies StayInResponse);
}

/** For "either", keep at least two of each when both have them. */
function merge(lists: Title[][], era: StayInRequest["era"]): Title[] {
  const score = (t: Title) => (t.rating === null ? 0 : fairScore(t.rating, t.votes ?? 0, TITLE_RULE));
  const order = era === "latest" ? newestFirst : (x: Title, y: Title) => score(y) - score(x);
  const [a = [], b = []] = lists;
  if (lists.length === 1) return a;
  const sure = [...a.slice(0, 2), ...b.slice(0, 2)];
  const rest = [...a.slice(2), ...b.slice(2)].sort(order);
  return [...sure, ...rest].slice(0, 5).sort(order);
}

function starters(r: StayInRequest, cap: number, now: Date): { titles: Title[]; toppedUp: boolean } {
  const cutoff = Number(latestFrom(now).slice(0, 4));
  const fits = STARTER_TITLES.filter((t) => t.minAge <= cap && (r.type === "either" || t.type === r.type) && (r.language === "any" || t.language === r.language));
  const pick = (era: StayInRequest["era"]) => {
    const pool = fits.filter((t) => (t.year >= cutoff) === (era === "latest"));
    return rotate([...pool.filter((t) => t.moods.includes(r.mood)), ...pool.filter((t) => !t.moods.includes(r.mood))], r.shuffle * 5);
  };
  const main = pick(r.era).slice(0, 5).sort((a, b) => (r.era === "latest" ? b.year - a.year : 0));
  // Few new releases suit very young children, so fill the gap with favourites and say so.
  const extra = r.era === "latest" ? pick("older").slice(0, 5 - main.length) : [];
  const titles = [...main, ...extra].map((t): Title => ({
    id: `pick-${t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 55)}`,
    type: t.type, name: t.name, year: t.year, released: null, rating: null, votes: null, isNew: false, minAge: t.minAge, certificate: null, runtime: null,
    overview: t.note, poster: null, streamingOn: [], link: { label: "Find where to watch", url: justWatchLink(t.name) },
  }));
  return { titles, toppedUp: extra.length > 0 };
}
