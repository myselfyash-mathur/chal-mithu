import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { CITY_IDS, searchCities } from "@/lib/catalog/cities";
import { createSafeFetch } from "@/lib/http/safe-fetch";
import { buildCsp } from "@/lib/security/headers";
import { blinkitLink, bookMyShowLink, districtLink, instamartLink, isAllowedLink, mapsLink, routeLink, swiggyCityLink } from "@/lib/security/links";
import { checkRateLimit, LIMIT_BINDINGS, LIMITS } from "@/lib/security/rate-limit";
import { clientIp, corsHeaders, isTrustedOrigin } from "@/lib/security/request";
import { hashId, newSessionId, parseSessionId } from "@/lib/security/session";
import { MemoryKv } from "@/lib/store/kv";
import { http, jsonResponse, signal } from "./helpers";

describe("links", () => {
  it("builds an allowed link for every city and partner", () => {
    for (const c of CITY_IDS)
      for (const url of [bookMyShowLink(c, "home"), bookMyShowLink(c, "movies"), districtLink(c, "activities"), districtLink(c, "dining"), swiggyCityLink(c), mapsLink("bowling alley near Saket")])
        expect(isAllowedLink(url), url).toBe(true);
  });
  it("encodes quotes and other special characters in a Maps query", () => expect(isAllowedLink(mapsLink(`Joe's "Bar" & <Grill>`))).toBe(true));
  it.each([
    "http://in.bookmyshow.com/explore/home/jaipur", "https://in.bookmyshow.com.evil.com/explore/home/jaipur", "https://evil.com/?u=in.bookmyshow.com",
    "https://in.bookmyshow.com@evil.com/explore/home/jaipur", "https://www.google.com/url?q=https://evil.com", "https://www.google.com/maps/search/?api=1&query=x&continue=https://evil.com",
    "https://www.swiggy.com/checkout", "https://www.swiggy.com:8443/dineout/jaipur", "javascript:alert(1)", "data:text/html,x", "//evil.com", "https://www.district.in\\@evil.com/events/",
    "https://www.swiggy.com/dineout/jaipur?next=//evil.com",
  ])("refuses %s", (u) => expect(isAllowedLink(u)).toBe(false));
});

describe("links for cities, snacks and routes", () => {
  it("never guesses a partner page: a city without a known one goes to the front page", () => {
    expect(swiggyCityLink("surat-gj")).toBe("https://www.swiggy.com/city/surat");
    expect(districtLink("surat-gj", "activities")).toBe("https://www.district.in/events/");
    expect(bookMyShowLink("surat-gj", "movies")).toBe("https://in.bookmyshow.com/");
    expect(swiggyCityLink("bikaner-rj")).toBe("https://www.swiggy.com/");
    for (const { id } of searchCities("", 5000)) for (const u of [swiggyCityLink(id), districtLink(id, "activities"), bookMyShowLink(id, "movies")]) expect(isAllowedLink(u), u).toBe(true);
  });
  it("opens snack searches only", () => {
    expect(blinkitLink("Ice cream")).toBe("https://blinkit.com/s/?q=Ice+cream");
    expect(instamartLink("Ice cream")).toBe("https://www.swiggy.com/instamart/search?query=Ice+cream");
    for (const bad of ["https://blinkit.com/cart", "https://blinkit.com/s/?q=a&next=//evil.com", "https://www.swiggy.com/instamart/search?query=a&x=1", "https://www.swiggy.com/instamart/checkout"]) expect(isAllowedLink(bad)).toBe(false);
  });
  it("joins both stops into one route, with place ids and no starting point", () => {
    const u = new URL(routeLink(mapsLink("Bowling", "ChIJaaaaaaaaaaa"), mapsLink("Cafe, Jaipur"))!);
    expect(Object.fromEntries(u.searchParams)).toEqual({ api: "1", waypoints: "Bowling", destination: "Cafe, Jaipur", waypoint_place_ids: "ChIJaaaaaaaaaaa", travelmode: "driving" });
    expect(isAllowedLink("https://www.google.com/maps/dir/?api=1&destination=x&continue=https://evil.com")).toBe(false);
  });
});

describe("outbound requests", () => {
  it("refuses hosts off the list and never calls the network for them", async () => {
    const t = vi.fn();
    await expect(createSafeFetch(t)({ host: "169.254.169.254" as never, path: "/", signal: signal() })).rejects.toMatchObject({ kind: "blocked" });
    expect(t).not.toHaveBeenCalled();
  });
  it("cannot be moved to another host by its path, and refuses redirects", async () => {
    const t = vi.fn(async () => jsonResponse({}));
    for (const path of ["//evil.com/x", "/\\evil.com", "@evil.com", "/../../x"]) await http(t)({ host: "mcp.swiggy.com", path, signal: signal() });
    for (const [url, init] of t.mock.calls as unknown as [string, { redirect: string }][]) {
      expect(new URL(url).hostname).toBe("mcp.swiggy.com");
      expect(init.redirect).toBe("manual");
    }
  });
  it("refuses a redirect and never follows it", async () => {
    const t = vi.fn(async () => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }));
    await expect(http(t)({ host: "mcp.swiggy.com", path: "/", signal: signal() })).rejects.toMatchObject({ kind: "status", status: 302 });
    expect(t).toHaveBeenCalledTimes(1);
  });
  it("caps the response size", async () =>
    await expect(http(async () => jsonResponse("x".repeat(5000)))({ host: "mcp.swiggy.com", path: "/", signal: signal(), maxBytes: 1000 })).rejects.toMatchObject({ kind: "too_large" }));
});

describe("rate limiting", () => {
  it("blocks after the session limit and recovers when the window ends", async () => {
    let now = 0;
    const kv = new MemoryKv(() => now);
    const who = { ip: "203.0.113.9", session: "a" };
    for (let i = 0; i < LIMITS.recommend.session!.limit; i++) expect((await checkRateLimit(kv, "recommend", who)).ok).toBe(true);
    const blocked = await checkRateLimit(kv, "recommend", who);
    expect(blocked).toMatchObject({ ok: false });
    if (!blocked.ok) expect(blocked.retryAfter).toBeGreaterThan(0);
    now += 61_000;
    expect((await checkRateLimit(kv, "recommend", who)).ok).toBe(true);
  });
  it("still blocks by address when a client drops its cookie each time", async () => {
    const kv = new MemoryKv(() => 0);
    let allowed = 0;
    for (let i = 0; i < 100; i++) if ((await checkRateLimit(kv, "recommend", { ip: "203.0.113.9", session: `new-${i}` })).ok) allowed++;
    expect(allowed).toBe(LIMITS.recommend.ip.limit);
  });
  it("is stricter for recommendations than pages", () => expect(LIMITS.recommend.ip.limit).toBeLessThan(LIMITS.page.ip.limit));
  it("caps its own memory", async () => {
    const kv = new MemoryKv(() => 0, 100);
    for (let i = 0; i < 1000; i++) await kv.hit(`k${i}`, 60);
    expect((kv as unknown as { map: Map<string, unknown> }).map.size).toBeLessThanOrEqual(100);
  });
});

describe("sessions, origins and headers", () => {
  it("uses unguessable ids and stores only a keyed hash", () => {
    const id = newSessionId();
    expect(parseSessionId(id)).toBe(id);
    expect(hashId(id)).not.toContain(id);
    expect([undefined, "", "abc", "../x", id + "a"].map(parseSessionId)).toEqual([null, null, null, null, null]);
  });
  it("requires a listed origin and never answers with a wildcard", () => {
    const h = (o?: string) => new Headers(o ? { origin: o } : {});
    expect(isTrustedOrigin(h("http://localhost:3000"))).toBe(true);
    for (const bad of [undefined, "null", "https://evil.com", "http://localhost:3000.evil.com"]) {
      expect(isTrustedOrigin(h(bad))).toBe(false);
      expect(corsHeaders(h(bad))["Access-Control-Allow-Origin"]).toBeUndefined();
    }
  });
  it("has no unsafe source in the production CSP", () => {
    const csp = buildCsp("abc", { dev: false, https: true });
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
    expect(csp).toContain("frame-ancestors 'none'");
  });
});

describe("client address", () => {
  it("uses only the header Cloudflare sets", () => {
    expect(clientIp(new Headers({ "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "6.6.6.6", "x-real-ip": "6.6.6.6" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6" }))).toBe("unknown");
    expect(clientIp(new Headers({ "cf-connecting-ip": "not-an-ip" }))).toBe("unknown");
  });
});

describe("deployment config", () => {
  const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, "")) as { ratelimits: { name: string; simple: { limit: number; period: number } }[]; vars: Record<string, string>; compatibility_flags: string[]; preview_urls: boolean };
  it("declares the same rate limits as the code", () => {
    for (const [name, bindings] of Object.entries(LIMIT_BINDINGS) as [keyof typeof LIMITS, { ip: string; session?: string }][])
      for (const kind of ["ip", "session"] as const) {
        const rule = LIMITS[name][kind];
        if (rule) expect(config.ratelimits.find((r) => r.name === bindings[kind])?.simple, `${name} ${kind}`).toEqual({ limit: rule.limit, period: rule.windowSeconds });
      }
  });
  it("holds no secret, and keeps outbound requests public", () => {
    expect(Object.keys(config.vars)).toEqual(["APP_ORIGIN"]);
    expect(config.compatibility_flags).toContain("global_fetch_strictly_public");
    expect(config.preview_urls).toBe(false);
  });
});
