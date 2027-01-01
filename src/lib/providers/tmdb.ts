import "server-only";
import { z } from "zod";
import { latestFrom, TitleSchema, POSTER_FILE, type Mood, type StayInRequest, type Title, type WATCH_LANGUAGES } from "@/lib/contracts/watch";
import { isNew, TITLE_RULE, topRated } from "@/lib/engine/rank";
import { parseJson, safeFetch, UpstreamError, type SafeFetch } from "@/lib/http/safe-fetch";
import { bookMyShowLink, justWatchLink } from "@/lib/security/links";
import { sanitizeText } from "@/lib/security/sanitize";
import type { CityId } from "@/lib/catalog/cities";
import { kv, type Kv } from "@/lib/store/kv";

/*
 * TMDB rules this file depends on: attribute TMDB, attribute JustWatch for "where to
 * watch", cache for under six months, and do not use the data with machine learning.
 * So nothing here is ever passed to the explanation model. Free for non-commercial use only.
 */
type MediaType = "movie" | "series";

/** Minimum age for a certificate. null means unknown, which is not the same as suitable. */
const AGES: Record<"IN" | "US", Record<string, number>> = {
  // "UA" asks for parental guidance under 12, so it is treated as 13.
  IN: { U: 0, "UA 7+": 7, "UA 13+": 13, UA: 13, "UA 16+": 16, A: 18, S: 18, ALL: 0, "7+": 7, "13+": 13, "16+": 16, "18+": 18 },
  US: { G: 0, PG: 7, "PG-13": 13, R: 18, "NC-17": 18, "TV-Y": 0, "TV-G": 0, "TV-Y7": 7, "TV-PG": 13, "TV-14": 16, "TV-MA": 18 },
};
export function certificateAge(country: string, raw: string): number | null {
  if (country !== "IN" && country !== "US") return null;
  const key = raw.trim().toUpperCase().replace("U/A", "UA").replace(/^UA(\d)/, "UA $1");
  return Object.hasOwn(AGES[country], key) ? AGES[country][key]! : null;
}
/** When countries disagree, the strictest one wins. */
export function strictest(certs: { country: string; certificate: string }[]): { minAge: number; label: string } | null {
  const known = certs.flatMap((c) => {
    const minAge = certificateAge(c.country, c.certificate);
    return minAge === null ? [] : [{ minAge, label: `${c.certificate.trim().slice(0, 10)} (${c.country === "IN" ? "India" : "US"})` }];
  });
  return known.sort((a, b) => b.minAge - a.minAge || a.label.localeCompare(b.label))[0] ?? null;
}

const GENRES: Record<MediaType, Record<Mood, number[]>> = {
  movie: { comfort: [10751, 16, 35], laugh: [35], thrill: [53, 9648, 28], adventure: [12, 14, 878], romance: [10749], learn: [99, 36] },
  series: { comfort: [10751, 35, 16], laugh: [35], thrill: [80, 9648], adventure: [10759, 10765], romance: [18], learn: [99] },
};
/** For under-13s, require a children's or family genre as well as a certificate, and never these. */
const KIDS = { movie: "16|10751", series: "10762|10751|16" } as const;
const NOT_FOR_KIDS = { movie: "27,53,80,10752", series: "80,10768" } as const;

const Listed = z.object({
  id: z.int().positive(), vote_average: z.number().min(0).max(10).default(0), vote_count: z.int().min(0).default(0), popularity: z.number().default(0),
  adult: z.boolean().optional(),
});
const Page = z.object({ results: z.array(z.unknown()) });
const Detail = Listed.extend({
  title: z.string().optional(), name: z.string().optional(), release_date: z.string().optional(), first_air_date: z.string().optional(),
  overview: z.string().default(""), poster_path: z.string().nullish(), runtime: z.number().nullish(), episode_run_time: z.array(z.number()).optional(),
  release_dates: z.object({ results: z.array(z.object({ iso_3166_1: z.string(), release_dates: z.array(z.object({ certification: z.string() })) })) }).optional(),
  content_ratings: z.object({ results: z.array(z.object({ iso_3166_1: z.string(), rating: z.string() })) }).optional(),
  "watch/providers": z.object({ results: z.record(z.string(), z.object({
    flatrate: z.array(z.object({ provider_name: z.string() })).optional(), free: z.array(z.object({ provider_name: z.string() })).optional(),
  })) }).optional(),
});
export type WatchQuery = { type: MediaType; mood: Mood; language: (typeof WATCH_LANGUAGES)[number]; cap: number; era: StayInRequest["era"]; shuffle: number };
type Ranked = Title & { buzz: number };

const plain = (t: Ranked): Title => TitleSchema.strip().parse(t);
export const newestFirst = (a: Title, b: Title) => (b.released ?? `${b.year ?? 0}`).localeCompare(a.released ?? `${a.year ?? 0}`);

export class TmdbProvider {
  readonly id = "tmdb" as const;
  constructor(private token: string | undefined, private http: SafeFetch = safeFetch, private store: () => Kv = kv, private now: () => Date = () => new Date()) {}
  get canSearch() {
    return !!this.token;
  }
  private async get(path: string, query: Record<string, string>, signal: AbortSignal): Promise<unknown> {
    if (!this.token) throw new UpstreamError("blocked");
    const { text } = await this.http({ host: "api.themoviedb.org", path: `/3${path}`, query: { language: "en-IN", ...query }, signal, retries: 1, headers: { authorization: `Bearer ${this.token}` } });
    return parseJson(text);
  }
  private async list(path: string, query: Record<string, string>, signal: AbortSignal) {
    const page = Page.safeParse(await this.get(path, query, signal));
    if (!page.success) throw new UpstreamError("bad_body");
    return page.data.results.flatMap((r) => {
      const x = Listed.safeParse(r);
      return x.success && !x.data.adult ? [x.data] : [];
    });
  }

  /**
   * Latest: well rated and recent, newest first. Older: before that, best rated first.
   * Both stay within the age cap.
   */
  async watch(q: WatchQuery, signal: AbortSignal): Promise<Title[]> {
    const path = q.type === "movie" ? "/discover/movie" : "/discover/tv";
    const kids = q.cap < 13;
    const base: Record<string, string> = {
      include_adult: "false", watch_region: "IN", with_watch_monetization_types: "flatrate|free|ads|rent",
      with_genres: kids ? KIDS[q.type] : GENRES[q.type][q.mood].join("|"),
      ...(kids ? { without_genres: NOT_FOR_KIDS[q.type] } : q.cap < 18 ? { without_genres: "27" } : {}),
      ...(q.language === "any" ? {} : { with_original_language: q.language }),
      ...(q.type === "movie" ? certificateFilter(q) : {}),
    };
    const latest = q.era === "latest";
    const from = latestFrom(this.now());
    const today = this.now().toISOString().slice(0, 10);
    const date = q.type === "movie" ? "primary_release_date" : "first_air_date";
    const regional = q.language !== "any" && q.language !== "en";
    const query: Record<string, string> = latest
      ? { ...base, sort_by: `${date}.desc`, [`${date}.gte`]: from, [`${date}.lte`]: today, "vote_average.gte": "6.5", "vote_count.gte": regional ? "8" : kids ? "30" : "80" }
      : { ...base, sort_by: "vote_average.desc", [`${date}.lte`]: `${Number(from.slice(0, 4)) - 1}-12-31`, "vote_count.gte": regional ? "60" : "500" };
    // Each shuffle moves ten titles down the list.
    const page = async (n: number) => this.list(path, { ...query, page: String(1 + Math.floor(n / 2)) }, signal);
    const step = q.shuffle % 8;
    let found = (await page(step)).slice((step % 2) * 10, (step % 2) * 10 + 10);
    if (found.length < 3 && step > 0) found = (await page(0)).slice(0, 10);
    const ids = [...new Set(found.map((x) => x.id))];
    const full = await this.details(q.type, ids, signal);
    const suitable = full.filter((t) => q.cap === 18 || (t.minAge !== null && t.minAge <= q.cap));
    return latest ? suitable.sort(newestFirst).slice(0, 5).map(plain) : this.pick(suitable);
  }

  /** What Indian cinemas are showing. TMDB lists films nationally, not by city. */
  async inCinemas(city: CityId, signal: AbortSignal): Promise<Title[]> {
    const listed = await this.list("/movie/now_playing", { region: "IN", page: "1" }, signal);
    const full = await this.details("movie", listed.slice(0, 12).map((x) => x.id), signal);
    return this.pick(full).map((t) => ({ ...t, streamingOn: [], link: { label: "Open on BookMyShow", url: bookMyShowLink(city, "movies") } }));
  }
  private pick(items: Ranked[]): Title[] {
    return topRated(items, TITLE_RULE, 5, (t) => t.buzz).map(plain);
  }

  private async details(type: MediaType, ids: number[], signal: AbortSignal): Promise<Ranked[]> {
    const all = await Promise.all(ids.map(async (id) => {
      const key = `tmdb:${type}:${id}`;
      const cached = await this.store().get(key);
      if (cached) return JSON.parse(cached) as Ranked;
      try {
        const raw = await this.get(`/${type === "movie" ? "movie" : "tv"}/${id}`, { append_to_response: `${type === "movie" ? "release_dates" : "content_ratings"},watch/providers` }, signal);
        const t = toTitle(type, raw);
        if (t) await this.store().set(key, JSON.stringify(t), 86_400);
        return t;
      } catch (e) {
        if (signal.aborted) throw e;
        return null; // one bad title shouldn't cost the whole list
      }
    }));
    return all.filter((t) => t !== null);
  }
}

/** Narrows the search. The per-title certificate check in watch() is what decides. */
function certificateFilter(q: WatchQuery): Record<string, string> {
  if (q.cap === 18) return {};
  if (q.language === "any" || q.language === "en" || q.language === "ko") return { certification_country: "US", "certification.lte": q.cap === 0 ? "G" : q.cap === 7 ? "PG" : "PG-13" };
  return q.cap < 13 ? { certification_country: "IN", certification: "U" } : {};
}

function toTitle(type: MediaType, raw: unknown): Ranked | null {
  const d = Detail.safeParse(raw);
  if (!d.success || d.data.adult) return null;
  const x = d.data;
  const certs = type === "movie"
    ? (x.release_dates?.results ?? []).flatMap((r) => r.release_dates.map((c) => ({ country: r.iso_3166_1, certificate: c.certification })))
    : (x.content_ratings?.results ?? []).map((r) => ({ country: r.iso_3166_1, certificate: r.rating }));
  const cert = strictest(certs);
  const name = sanitizeText(x.title ?? x.name ?? "", 120);
  const released = z.iso.date().safeParse(x.release_date ?? x.first_air_date);
  const year = released.success ? Number(released.data.slice(0, 4)) : null;
  const poster = x.poster_path?.replace(/^\//, "") ?? "";
  const runtime = Math.round(x.runtime ?? x.episode_run_time?.[0] ?? 0) || null;
  const india = x["watch/providers"]?.results.IN;
  const overview = sanitizeText(x.overview, 400);
  const parsed = TitleSchema.safeParse({
    id: `${type}-${x.id}`, type, name, year, released: released.success ? released.data : null,
    rating: x.vote_count > 0 ? Math.round(x.vote_average * 10) / 10 : null, votes: x.vote_count,
    isNew: isNew({ rating: x.vote_average, votes: x.vote_count }, TITLE_RULE),
    minAge: cert?.minAge ?? null, certificate: cert?.label ?? null, runtime,
    overview: overview.length > 180 ? `${overview.slice(0, 180).replace(/\s+\S*$/, "")}…` : overview,
    poster: POSTER_FILE.test(poster) ? poster : null,
    streamingOn: [...new Set([...(india?.flatrate ?? []), ...(india?.free ?? [])].map((p) => sanitizeText(p.provider_name, 40)))].slice(0, 3),
    link: { label: "Find where to watch", url: justWatchLink(name) },
  });
  return parsed.success ? { ...parsed.data, buzz: x.popularity } : null;
}
