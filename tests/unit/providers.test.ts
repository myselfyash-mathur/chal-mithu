import { describe, expect, it, vi } from "vitest";
import { CircuitBreaker, ProviderGuard, Semaphore, SkippedCall } from "@/lib/http/resilience";
import type { ActivityQuery } from "@/lib/contracts/provider";
import { recommend } from "@/lib/plans/recommend";
import { storable } from "@/lib/plans/saved";
import { GooglePlacesProvider } from "@/lib/providers/google";
import { BookMyShowProvider, DistrictProvider } from "@/lib/providers/link-only";
import { GeoapifyProvider } from "@/lib/providers/geoapify";
import { SwiggyDineoutProvider } from "@/lib/providers/swiggy";
import { isAllowedLink } from "@/lib/security/links";
import { deps, http, jsonResponse, request, signal, source, venue } from "./helpers";

const q: ActivityQuery = { city: "jaipur", center: { lat: 26.9, lng: 75.8 }, radiusKm: 5, kind: "bowling", searchText: "bowling alley" };
const place = { id: "ChIJabcdefghij123", displayName: { text: "Lane\u202E Nine" }, location: { latitude: 26.9, longitude: 75.8 }, currentOpeningHours: { openNow: true } };

describe("retries", () => {
  const call = (method: "GET" | "POST", statuses: number[]) => {
    const t = vi.fn(async () => jsonResponse({}, statuses.shift() ?? 200));
    return { t, run: http(t)({ host: "places.googleapis.com", path: "/", method, signal: signal() }) };
  };
  it("retries a GET after a server error", async () => {
    const { t, run } = call("GET", [503, 500]);
    await run;
    expect(t).toHaveBeenCalledTimes(3);
  });
  it("never retries a POST", async () => {
    const { t, run } = call("POST", [503]);
    await expect(run).rejects.toMatchObject({ status: 503 });
    expect(t).toHaveBeenCalledTimes(1);
  });
  it.each([400, 403, 429])("does not retry a %i", async (s) => {
    const { t, run } = call("GET", [s]);
    await expect(run).rejects.toMatchObject({ status: s });
    expect(t).toHaveBeenCalledTimes(1);
  });
});

describe("circuit breaker and limits", () => {
  it("opens, refuses, lets one probe through, then closes", () => {
    let now = 0;
    const b = new CircuitBreaker({ threshold: 2, coolDownMs: 100 }, () => now);
    b.failure(); b.failure();
    expect(b.tryEnter()).toBe(false);
    now = 100;
    expect([b.tryEnter(), b.tryEnter()]).toEqual([true, false]);
    b.success();
    expect(b.state).toBe("closed");
  });
  it("times out a provider that ignores its signal, and stops calling it after repeated failures", async () => {
    const guard = new ProviderGuard(new Semaphore(5), 10);
    const never = vi.fn(() => new Promise<never>(() => {}));
    for (let i = 0; i < 4; i++) expect(await guard.run("p", "t", never)).toEqual({ ok: false, reason: "failed" });
    expect(await guard.run("p", "t", never)).toEqual({ ok: false, reason: "open" });
    expect(never).toHaveBeenCalledTimes(4);
  });
  it("does not blame the provider for a skipped call", async () => {
    const guard = new ProviderGuard(new Semaphore(5), 100);
    for (let i = 0; i < 10; i++) expect(await guard.run("p", "t", async () => { throw new SkippedCall(); })).toEqual({ ok: false, reason: "skipped" });
  });
  it("never runs more than the limit at once", async () => {
    const s = new Semaphore(3);
    let active = 0, peak = 0;
    await Promise.all(Array.from({ length: 20 }, () => s.run(signal(), async () => {
      peak = Math.max(peak, ++active);
      await new Promise((r) => setTimeout(r, 2));
      active--;
    })));
    expect(peak).toBe(3);
  });
});

describe("adapters", () => {
  it("BookMyShow and District never search and only build known links", async () => {
    const b = new BookMyShowProvider(), dist = new DistrictProvider();
    expect([b.canSearch, dist.canSearch, await b.search(q, signal()), await dist.search()]).toEqual([false, false, [], []]);
    expect(b.getDeepLink("jaipur:movies")).toBe("https://in.bookmyshow.com/explore/movies-jaipur");
    expect(() => b.getDeepLink("jaipur:../admin")).toThrow();
    expect(() => dist.getDeepLink("evil:activities")).toThrow();
  });
  it("Google: maps results, cleans names, skips bad rows and closed-down places", async () => {
    const t = vi.fn(async () => jsonResponse({ places: [place, { id: "bad" }, { ...place, businessStatus: "CLOSED_PERMANENTLY" }] }));
    const out = await new GooglePlacesProvider("key", http(t)).search(q, signal());
    expect(out).toEqual([expect.objectContaining({ name: "Lane Nine", openNow: true })]);
    const [url, init] = t.mock.calls[0] as unknown as [string, { headers: Record<string, string> }];
    expect(url).not.toContain("key"); // keys belong in headers, never in URLs
    expect(init.headers["x-goog-api-key"]).toBe("key");
  });
  it("Geoapify: finds named places nearby, claims no rating or opening status, and skips kinds it can't search", async () => {
    const t = vi.fn(async () => jsonResponse({ features: [{ properties: { name: "Lane\u202E One", place_id: "51abcdef0123456789abcdef", lat: 26.9, lon: 75.8, address_line2: "MI Road" } }, { properties: { place_id: "x" } }] }));
    const p = new GeoapifyProvider("key", http(t));
    const [one, ...rest] = await p.search(q, signal());
    expect(rest).toEqual([]);
    expect(one).toMatchObject({ name: "Lane One", rating: null, reviews: null, openNow: null, address: "MI Road" });
    expect(isAllowedLink(p.getDeepLink(one!.id))).toBe(true);
    expect(await p.search({ ...q, kind: "karaoke" }, signal())).toEqual([]);
    expect(t).toHaveBeenCalledTimes(1);
    expect(new GeoapifyProvider(undefined).canSearch).toBe(false);
  });
  it("Swiggy: needs both approval and a token, and otherwise only links", async () => {
    const t = vi.fn();
    for (const o of [{ approved: false, token: "t" }, { approved: true }]) {
      const p = new SwiggyDineoutProvider(o, http(t));
      expect(p.canSearch).toBe(false);
      expect(await p.search(q, signal())).toEqual([]);
      expect(p.getDeepLink("bengaluru")).toBe("https://www.swiggy.com/dineout/bangalore");
    }
    expect(t).not.toHaveBeenCalled();
  });
  it("Swiggy: reads JSON or event-stream answers and only calls the search tool", async () => {
    const tools: string[] = [];
    const p = new SwiggyDineoutProvider({ approved: true, token: "t" }, http(async (_, init) => {
      const m = JSON.parse(init.body!) as { id?: number; method: string; params?: { name?: string } };
      if (m.method !== "tools/call") return jsonResponse({ jsonrpc: "2.0", id: m.id, result: {} }, 200, { "mcp-session-id": "s1" });
      tools.push(m.params!.name!);
      expect(init.headers["mcp-session-id"]).toBe("s1");
      const msg = { jsonrpc: "2.0", id: m.id, result: { structuredContent: { success: true, data: { restaurants: [{ id: 7, name: "Thali Place", costForTwo: "₹600" }] } } } };
      return new Response(`event: message\ndata: ${JSON.stringify(msg)}\n\n`, { headers: { "content-type": "text/event-stream" } });
    }));
    expect(await p.search({ ...q, kind: "cafe" }, signal())).toEqual([expect.objectContaining({ id: "7", costForTwo: 600, openNow: null })]);
    expect(tools).toEqual(["search_restaurants_dineout"]);
  });
});

describe("planner when providers misbehave", () => {
  const down = source(async () => { throw new Error("ECONNREFUSED 10.0.0.3 internal-host"); });
  it("still returns a full plan with a notice, and leaks nothing", async () => {
    const res = await recommend(request, deps({ activityVenues: [down], foodVenues: [down] }));
    expect(res.options).toHaveLength(3);
    expect(res.notices).toEqual(expect.arrayContaining(["ideas_only", "provider_down"]));
    expect(JSON.stringify(res)).not.toMatch(/ECONN|internal-host|10\.0/);
  });
  it("survives a provider that hangs", async () => {
    const hang = source(() => new Promise(() => {}));
    const res = await recommend(request, deps({ activityVenues: [hang], foodVenues: [hang] }));
    expect(res.options.length).toBeGreaterThan(0);
    expect(res.notices).toContain("provider_down");
  });
  it("falls through to the next venue source", async () => {
    const osm = source(async (x) => [venue({ kind: x.kind, provider: "geoapify", id: "abc:26.91:75.80", openNow: null })], { id: "geoapify" });
    const res = await recommend(request, deps({ activityVenues: [down, osm], foodVenues: [down, osm] }));
    expect(res.options[0]!.activity.venue?.provider).toBe("geoapify");
    expect(res.attributions).toEqual(["geoapify"]);
  });
  it("says open now only when a live source said so", async () => {
    for (const [openNow, status] of [[true, "open_now"], [null, "check_partner"]] as const) {
      const s = source(async (x) => [venue({ kind: x.kind, openNow })]);
      const res = await recommend(request, deps({ activityVenues: [s], foodVenues: [s] }));
      expect(res.options[0]!.activity.availability.status).toBe(status);
    }
  });
  it("swaps out an activity whose venues are all closed", async () => {
    const first = (await recommend(request, deps())).options[0]!.activity.kind;
    const s = source(async (x) => [venue({ kind: x.kind, openNow: x.kind !== first })]);
    const res = await recommend(request, deps({ activityVenues: [s], foodVenues: [s] }));
    expect(res.options.map((o) => o.activity.kind)).not.toContain(first);
    expect(res.notices).toContain("closed_swapped");
  });
  it("ignores venues outside the travel radius", async () => {
    const s = source(async (x) => [venue({ kind: x.kind, location: { lat: 28.6, lng: 77.2 } })]);
    const res = await recommend(request, deps({ activityVenues: [s], foodVenues: [s] }));
    expect(res.options.every((o) => o.activity.venue === null)).toBe(true);
  });
  it("uses live traffic only when leaving now", async () => {
    const s = source(async (x) => [venue({ kind: x.kind })]);
    const travel = { id: "google_routes" as const, driveMinutes: vi.fn(async () => 17) };
    const run = (startsIn: "now" | "2h") => recommend({ ...request, startsIn }, deps({ activityVenues: [s], foodVenues: [s], travel }));
    expect((await run("now")).options[0]!.travel).toEqual({ minMinutes: 17, maxMinutes: 17, basis: "live_traffic" });
    expect((await run("2h")).options[0]!.travel.basis).toBe("estimate");
  });
});

describe("storage rules", () => {
  it("never caches Google content, and strips it before saving", async () => {
    const s = source(async (x) => [venue({ kind: x.kind, name: "Google Named Place" })]);
    const d = deps({ activityVenues: [s], foodVenues: [s] });
    const res = await recommend(request, d);
    expect(JSON.stringify([...(d.kv as unknown as { map: Map<string, unknown> }).map])).not.toContain("Google Named Place");
    expect(JSON.stringify(res.options)).toContain("Google Named Place");
    const kept = JSON.stringify(res.options.map(storable));
    expect(kept).not.toMatch(/Google Named Place|open_now|live_traffic/);
    expect(kept).toContain("query_place_id");
  });
  it("caches a plan that used no restricted data, with a new plan id each time", async () => {
    const d = deps();
    const [a, b] = [await recommend(request, d), await recommend(request, d)];
    expect(b.options).toEqual(a.options);
    expect(b.planId).not.toBe(a.planId);
  });
});
