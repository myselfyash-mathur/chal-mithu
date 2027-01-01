import { inflateSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { compose } from "@/lib/engine/compose";
import { outingContent, stayInContent } from "@/lib/pdf/content";
import { latin, renderPdf } from "@/lib/pdf/render";
import { withPicks } from "@/lib/plans/pick";
import { stayIn } from "@/lib/plans/stay-in";
import { recommend } from "@/lib/plans/recommend";
import { deps, evening, request, source, venue } from "./helpers";

describe("asking for an activity", () => {
  const kinds = (r: Partial<typeof request>) => compose({ ...request, durationHours: 6, ...r }, evening);
  it("offers only what was asked for, with different meals if it's one thing", () => {
    const { drafts, wantMissed } = kinds({ want: ["karaoke"] });
    expect(wantMissed).toBe(false);
    expect(drafts).toHaveLength(3);
    expect(new Set(drafts.map((d) => d.activity.kind))).toEqual(new Set(["karaoke"]));
    expect(new Set(drafts.map((d) => d.food.kind)).size).toBe(3);
  });
  it("says so when the request can't work, and still helps", () => {
    const r = kinds({ want: ["museum"] }); // shut by 7 pm
    expect(r.wantMissed).toBe(true);
    expect(r.drafts.length).toBeGreaterThan(0);
  });
  it("goes round again within the request when shuffling", () =>
    expect(kinds({ want: ["bowling"], exclude: ["bowling"], shuffle: 1 })).toMatchObject({ looped: true, wantMissed: false }));
});

describe("Ahmedabad", () => {
  it("never suggests bars or clubs, even as a backup or on request", () => {
    for (const energy of ["chill", "balanced", "high"] as const) for (const vibe of ["celebrate", "laugh", "talk"] as const) for (const want of [[], ["club_night"], ["sports_screening"]] as const)
      for (let shuffle = 0; shuffle < 10; shuffle++) {
        const { drafts, wantMissed } = compose({ ...request, city: "ahmedabad", locality: "bodakdev", personalities: { party: 3, sports: 2 }, budgetPerPerson: 3500, durationHours: 6, startsIn: "2h", energy, vibe, want: [...want], shuffle }, evening);
        expect(drafts.length).toBeGreaterThan(0);
        expect(wantMissed).toBe(want.length > 0);
        for (const d of drafts) for (const k of [d.activity.kind, d.food.kind, d.backup?.kind]) expect(["club_night", "sports_screening", "bar_food"]).not.toContain(k);
      }
  });
});

const make = async (provider: "google" | "geoapify") => {
  const s = source(async (q) => [0, 1, 2].map((i) => venue({ kind: q.kind, provider, id: provider === "google" ? `ChIJabcdefghij12${i}` : `abc${i}:26.91:75.80`, name: `Named Place ${i}`, rating: 4.8 - i / 10, location: { lat: 26.91 + i / 100, lng: 75.8 } })));
  return (await recommend({ ...request, durationHours: 6 }, deps({ activityVenues: [s], foodVenues: [s] }))).options[0]!;
};
const strings = (bytes: Uint8Array) => {
  const raw = Buffer.from(bytes).toString("latin1");
  const streams = [...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].map((m) => { try { return inflateSync(Buffer.from(m[1]!, "latin1")).toString("latin1"); } catch { return ""; } }).join("\n");
  return streams + [...streams.matchAll(/<([0-9A-F]+)>/g)].map((m) => Buffer.from(m[1]!, "hex").toString("latin1")).join(" ");
};

describe("choosing a place", () => {
  it("moves the drive and everything after it", async () => {
    const o = await make("geoapify");
    const p = withPicks(o, { activity: 2, food: 1 });
    expect([p.activity.venue?.name, p.food.venue?.name]).toEqual(["Named Place 2", "Named Place 1"]);
    expect(p.travel.maxMinutes).toBeGreaterThan(o.travel.maxMinutes);
    expect(Date.parse(p.schedule.end) - Date.parse(o.schedule.end)).toBe((p.travel.maxMinutes - o.travel.maxMinutes) * 60_000);
    expect(p.schedule.leave).toBe(o.schedule.leave);
  });
});

describe("PDF", () => {
  it("keeps Google's place names out but links to the picked place", async () => {
    const o = withPicks(await make("google"), { activity: 1, food: 0 });
    const c = outingContent(o, { activity: 1, food: 0 }, "C-Scheme, Jaipur", 5);
    expect(JSON.stringify(c)).not.toContain("Named Place");
    const text = strings(await renderPdf(c));
    expect(text).not.toContain("Named Place");
    expect(text).toContain("query_place_id=ChIJabcdefghij121");
  });
  it("prints OpenStreetMap names with credit, as a valid document", async () => {
    const c = outingContent(await make("geoapify"), { activity: 0, food: 0 }, "C-Scheme, Jaipur", 5);
    const bytes = await renderPdf(c);
    expect(strings(bytes)).toContain("Named Place 0");
    expect(c.notes.join()).toContain("OpenStreetMap");
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
  it("fits a night in on one page", async () => {
    const r = { company: "friends", youngest: "adult", familySafe: true, type: "either", language: "any", mood: "comfort", era: "latest", shuffle: 0 } as const;
    const d = deps();
    const night = await stayIn(r, { tmdb: d.providers.tmdb, guard: d.providers.guard, now: () => evening, requestId: "t" });
    expect((await PDFDocument.load(await renderPdf(stayInContent(night, "with friends")))).getPageCount()).toBe(1);
  });
  it("survives text its fonts can't draw, runs to a second page, and drops links off the list", async () => {
    expect(latin("₹500 “Café” चाय 🎉")).toBe('Rs 500 "Café"');
    const row = { title: "चाय 🎉", lines: ["word ".repeat(120)], links: [{ label: "x", url: "https://evil.example" }] };
    const bytes = await renderPdf({ fileName: "a.pdf", title: "T", subtitle: "", facts: [{ label: "a", value: "b" }], rows: [], extras: [{ heading: "H", rows: Array(12).fill(row) }], notes: [] });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(1);
    expect(strings(bytes)).not.toContain("evil");
  });
});
