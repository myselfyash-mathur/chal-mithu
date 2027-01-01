import { describe, expect, it, vi } from "vitest";
import { STARTER_TITLES } from "@/lib/catalog/home";
import { ageCap, COMPANY, MOODS, POSTER_FILE, StayInRequestSchema, StayInResponseSchema, WATCH_LANGUAGES, WATCH_TYPES, YOUNGEST, type StayInRequest } from "@/lib/contracts/watch";
import { fairScore, isNew, PLACE_RULE, topRated } from "@/lib/engine/rank";
import { ProviderGuard, Semaphore } from "@/lib/http/resilience";
import type { Transport } from "@/lib/http/safe-fetch";
import { recommend } from "@/lib/plans/recommend";
import { storable } from "@/lib/plans/saved";
import { stayIn } from "@/lib/plans/stay-in";
import { certificateAge, strictest, TmdbProvider } from "@/lib/providers/tmdb";
import { isAllowedLink } from "@/lib/security/links";
import { MemoryKv } from "@/lib/store/kv";
import { deps, evening, http, jsonResponse, request, signal, source, venue } from "./helpers";

const ask: StayInRequest = { company: "family", youngest: "7to12", familySafe: true, type: "movie", language: "any", mood: "comfort", era: "older", shuffle: 0 };

describe("ranking", () => {
  const p = (name: string, rating: number | null, votes: number | null) => ({ name, rating, votes });
  const order = (xs: ReturnType<typeof p>[]) => topRated(xs, PLACE_RULE, 5, (_, i) => -i).map((x) => x.name);
  it("trusts many good reviews over a few perfect ones", () => expect(fairScore(4.6, 2000, PLACE_RULE)).toBeGreaterThan(fairScore(5, 25, PLACE_RULE)));
  it("keeps one place for a newcomer, in the source's own order", () => {
    const xs = [p("a", 4.6, 900), p("b", 4.5, 900), p("c", 4.4, 900), p("d", 4.3, 900), p("e", 4.2, 900), p("new1", null, 0), p("new2", 5, 3)];
    expect(order(xs)).toEqual(["a", "b", "c", "d", "new1"]);
  });
  it("does not call a place new when the source has no ratings", () => {
    expect(isNew(p("x", null, null), PLACE_RULE)).toBe(false);
    expect(order([p("x", null, null), p("y", null, null)])).toEqual(["x", "y"]);
  });
});

describe("place cards", () => {
  const five = source(async (q) => [["Low", 3.2, 900], ["Best", 4.7, 1500], ["Lucky", 5, 21], ["Fresh", 5, 2], ["Good", 4.5, 800], ["Okay", 4.0, 300], ["Fine", 4.1, 300]].map(([name, rating, reviews], i) =>
    venue({ kind: q.kind, id: `ChIJabcdefghij12${i}`, name: String(name), rating: Number(rating), reviews: Number(reviews) })));
  it("shows up to five, best first, and leads with the top one", async () => {
    const o = (await recommend(request, deps({ activityVenues: [five], foodVenues: [five] }))).options[0]!;
    expect(o.activity.spots.map((s) => s.name)).toEqual(["Best", "Good", "Lucky", "Fine", "Fresh"]);
    expect(o.activity.venue?.name).toBe("Best");
    expect(o.activity.spots.at(-1)?.isNew).toBe(true);
    expect(o.activity.spots.every((s) => isAllowedLink(s.link.url))).toBe(true);
  });
  it("never stores Google's ratings or names", async () => {
    const res = await recommend(request, deps({ activityVenues: [five], foodVenues: [five] }));
    for (const o of res.options.map(storable)) expect([...o.activity.spots, ...o.food.spots]).toEqual([]);
  });
});

describe("age certificates", () => {
  it.each([["IN", "U", 0], ["IN", "U/A 7+", 7], ["IN", "UA13+", 13], ["IN", "UA", 13], ["IN", "A", 18], ["US", "PG-13", 13], ["US", "TV-MA", 18], ["US", "tv-14", 16]])("%s %s means %i", (c, r, n) => expect(certificateAge(c, r)).toBe(n));
  it.each([["US", "NR"], ["US", ""], ["FR", "U"], ["IN", "constructor"], ["IN", "__proto__"]])("treats %s '%s' as unknown", (c, r) => expect(certificateAge(c, r)).toBeNull());
  it("takes the strictest when countries disagree", () => expect(strictest([{ country: "US", certificate: "PG" }, { country: "IN", certificate: "A" }])).toEqual({ minAge: 18, label: "A (India)" }));
  it("caps family viewing at 13 unless that is turned off, and never above the youngest", () => {
    expect(ageCap({ company: "family", youngest: "adult", familySafe: true })).toBe(13);
    expect(ageCap({ company: "family", youngest: "adult", familySafe: false })).toBe(18);
    expect(ageCap({ company: "family", youngest: "under7", familySafe: false })).toBe(0);
    expect(ageCap({ company: "friends", youngest: "16to17", familySafe: false })).toBe(16);
  });
  it("requires the youngest age rather than guessing", () => {
    const { youngest: _, ...rest } = ask;
    void _;
    expect(StayInRequestSchema.safeParse(rest).success).toBe(false);
    expect(StayInRequestSchema.safeParse({ ...ask, note: "x" }).success).toBe(false);
  });
});

/** A pretend TMDB where ids map to certificates. */
const CERTS: Record<number, [string, string][]> = { 1: [["US", "G"]], 2: [["US", "PG"]], 3: [["US", "PG-13"]], 4: [["US", "R"]], 5: [], 6: [["US", "PG"], ["IN", "A"]], 7: [["US", "NR"]], 8: [["IN", "U"]] };
const fake = (seen: string[] = []): Transport => async (url) => {
  seen.push(url);
  const u = new URL(url);
  const id = Number(/\/(?:movie|tv)\/(\d+)$/.exec(u.pathname)?.[1]);
  const one = (n: number) => ({ id: n, vote_average: 8 - n / 10, vote_count: 3000, popularity: n });
  if (!id) return jsonResponse({ results: [...Object.keys(CERTS).map((n) => one(Number(n))), { id: 99, adult: true, vote_average: 9, vote_count: 999 }] });
  const tv = u.pathname.includes("/tv/");
  return jsonResponse({
    ...one(id), [tv ? "name" : "title"]: `Film ${id}`, release_date: "2020-01-01", overview: "o", poster_path: "/abcdefghijklmnopqrst.jpg", runtime: 100,
    release_dates: { results: CERTS[id]!.map(([c, r]) => ({ iso_3166_1: c, release_dates: [{ certification: r }] })) },
    content_ratings: { results: CERTS[id]!.map(([c, r]) => ({ iso_3166_1: c, rating: r })) },
    "watch/providers": { results: { IN: { flatrate: [{ provider_name: "Streamer" }] } } },
  });
};
const tmdb = (t: Transport) => { const kv = new MemoryKv(); return new TmdbProvider("secret-token", http(t), () => kv, () => evening); };
const run = (r: StayInRequest, p = new TmdbProvider(undefined)) => stayIn(r, { tmdb: p, guard: new ProviderGuard(new Semaphore(5), 500), now: () => evening, requestId: "t" });

describe("films and series", () => {
  it("fails closed: unrated and stricter-elsewhere titles never reach children", async () => {
    const got = await tmdb(fake()).watch({ type: "movie", mood: "comfort", language: "any", cap: 7, era: "older", shuffle: 0 }, signal());
    expect(got.map((t) => t.name).sort()).toEqual(["Film 1", "Film 2", "Film 8"]);
    const little = await tmdb(fake()).watch({ type: "movie", mood: "comfort", language: "any", cap: 0, era: "older", shuffle: 0 }, signal());
    expect(little.map((t) => t.name).sort()).toEqual(["Film 1", "Film 8"]);
  });
  it("sends the token in a header, asks for no adult titles, and narrows by certificate", async () => {
    const seen: string[] = [];
    const t = vi.fn(fake(seen));
    await tmdb(t).watch({ type: "movie", mood: "laugh", language: "any", cap: 7, era: "older", shuffle: 0 }, signal());
    expect(seen.join()).not.toContain("secret-token");
    expect(t.mock.calls[0]![1].headers.authorization).toBe("Bearer secret-token");
    const q = new URL(seen[0]!).searchParams;
    expect([q.get("include_adult"), q.get("certification.lte"), q.get("watch_region")]).toEqual(["false", "PG", "IN"]);
  });
  it("shows what's in cinemas on a movie plan, with a BookMyShow link and TMDB credit", async () => {
    const everythingElse = (await import("@/lib/contracts/enums")).ACTIVITY_KINDS.filter((k) => k !== "movie");
    const res = await recommend({ ...request, exclude: [...everythingElse], durationHours: 6 }, deps({ tmdb: tmdb(fake()) }));
    const item = res.options[0]!.activity;
    expect(item.kind).toBe("movie");
    expect(item.titles).toHaveLength(5);
    expect(item.titles[0]!.link?.url).toContain("in.bookmyshow.com");
    expect(res.attributions).toContain("tmdb");
  });
  it("falls back to our own picks, without ratings, when the service is missing or down", async () => {
    const none = await run(ask);
    expect(none.notices).toContain("our_picks");
    expect(none.titles.length).toBeGreaterThan(2);
    expect(none.titles.every((t) => t.rating === null && t.votes === null)).toBe(true);
    const down = await run(ask, tmdb(async () => { throw new Error("boom internal"); }));
    expect(down.notices).toEqual(expect.arrayContaining(["ratings_down", "our_picks"]));
    expect(JSON.stringify(down)).not.toContain("boom");
  });
  it("respects the age cap for every possible answer, from both sources", async () => {
    let checked = 0;
    for (const company of COMPANY) for (const youngest of YOUNGEST) for (const familySafe of [true, false]) for (const type of WATCH_TYPES) for (const language of WATCH_LANGUAGES) for (const mood of MOODS) {
      const r = { company, youngest, familySafe, type, language, mood, era: checked % 2 ? ("latest" as const) : ("older" as const), shuffle: checked % 7 };
      const res = await run(r);
      expect(StayInResponseSchema.safeParse(res).success).toBe(true);
      const cap = ageCap(r);
      for (const t of res.titles) expect(t.minAge!).toBeLessThanOrEqual(cap);
      expect(res.activities.length).toBeGreaterThan(0);
      checked++;
    }
    for (const youngest of YOUNGEST) for (const company of COMPANY) {
      const r = { ...ask, youngest, company, type: "either" as const, familySafe: false };
      const res = await run(r, tmdb(fake()));
      expect(res.attributions).toEqual(["tmdb"]);
      if (ageCap(r) < 18) for (const t of res.titles) expect(t.minAge ?? 99).toBeLessThanOrEqual(ageCap(r));
    }
    expect(checked).toBe(3 * 5 * 2 * 3 * 7 * 6);
  });
  it("has enough of our own picks for young children", () => expect(STARTER_TITLES.filter((t) => t.minAge === 0).length).toBeGreaterThanOrEqual(5));
  it("accepts only plain poster file names", () => {
    expect(POSTER_FILE.test("abcdefghijklmnopqrst.jpg")).toBe(true);
    for (const bad of ["../../etc/passwd", "a.jpg", "abcdefghijklmnopqrst.svg", "abcdefghijklmnopqrst.jpg?x", "https://evil.com/abcdefghijklmnopqrst.jpg"]) expect(POSTER_FILE.test(bad)).toBe(false);
  });
  it("Latest is recent, well rated and newest first; Older ends where Latest starts", async () => {
    const seen: string[] = [];
    await tmdb(fake(seen)).watch({ type: "movie", mood: "laugh", language: "hi", cap: 18, era: "latest", shuffle: 0 }, signal());
    await tmdb(fake(seen)).watch({ type: "movie", mood: "laugh", language: "hi", cap: 18, era: "older", shuffle: 0 }, signal());
    const [a, b] = seen.filter((u) => u.includes("/discover/")).map((u) => new URL(u).searchParams);
    expect([a!.get("sort_by"), a!.get("primary_release_date.gte"), a!.get("primary_release_date.lte"), a!.get("vote_average.gte")]).toEqual(["primary_release_date.desc", "2024-01-01", "2026-06-05", "6.5"]);
    expect([b!.get("sort_by"), b!.get("primary_release_date.lte")]).toEqual(["vote_average.desc", "2023-12-31"]);
  });
  it("orders our own latest picks by year and tops up honestly for small children", async () => {
    const latest = await run({ ...ask, youngest: "adult", company: "friends", era: "latest" });
    const years = latest.titles.map((t) => t.year!);
    expect(years).toEqual([...years].sort((a, b) => b - a));
    expect(Math.min(...years)).toBeGreaterThanOrEqual(2024);
    const little = await run({ ...ask, youngest: "under7", era: "latest" });
    expect(little.notices).toContain("topped_up");
    const older = await run({ ...ask, youngest: "adult", company: "friends", era: "older" });
    expect(older.titles.every((t) => t.year! < 2024)).toBe(true);
  });
});
