import { istMinutes, leaveAt } from "@/lib/engine/clock";
import { describe, expect, it } from "vitest";
import { getKind } from "@/lib/catalog/kinds";
import { CITY_IDS, getCity } from "@/lib/catalog/cities";
import { ACTIVITY_KINDS, BUDGETS, DURATIONS, ENERGIES, PERSONALITIES, RADII, SETTINGS, STARTS, VIBES } from "@/lib/contracts/enums";
import { PlanRequestSchema, type PlanRequest } from "@/lib/contracts/plan-request";
import { PlanResponseSchema } from "@/lib/contracts/plan-response";
import { compose } from "@/lib/engine/compose";
import { scoreKind, WEIGHTS, withinHours } from "@/lib/engine/score";
import { recommend } from "@/lib/plans/recommend";
import { deps, evening, request } from "./helpers";

const facts = { travelMinutes: 15, openNow: null, arriveAt: 19 * 60 };

describe("scoring", () => {
  it("has weights that sum to 1", () => expect(Object.values(WEIGHTS).reduce((a, b) => a + b)).toBeCloseTo(1));
  it("is deterministic", () => expect(compose(request, evening)).toEqual(compose(request, evening)));
  it("prefers what the group is like", () => {
    const top = (p: PlanRequest["personalities"], r: Partial<PlanRequest>) => compose({ ...request, personalities: p, budgetPerPerson: 3500, durationHours: 6, startsIn: "2h", ...r }, evening).drafts.map((d) => d.activity.kind);
    expect(top({ party: 3 }, { energy: "high", vibe: "celebrate" })).toContain("club_night");
    expect(top({ bookish: 3 }, { energy: "chill", vibe: "talk" })).not.toContain("club_night");
  });
  it("lowers the score for over budget, closed and far", () => {
    const k = getKind("bowling");
    const base = scoreKind(k, request, facts, 0.6).total;
    expect(scoreKind(k, { ...request, budgetPerPerson: 300 }, facts, 0.6).total).toBeLessThan(base);
    expect(scoreKind(k, request, { ...facts, openNow: false }, 0.6).total).toBeLessThan(base);
    expect(scoreKind(k, request, { ...facts, travelMinutes: 60 }, 0.6).total).toBeLessThan(base);
  });
  it("handles hours that run past midnight", () => {
    expect(withinHours(getKind("late_night"), 25 * 60)).toBe(true);
    expect(withinHours(getKind("late_night"), 60)).toBe(true);
    expect(withinHours(getKind("museum"), 19 * 60)).toBe(false);
  });
  it("shuffle moves on, then loops instead of coming back empty", () => {
    const everything = compose({ ...request, exclude: [...ACTIVITY_KINDS].slice(0, 24) }, evening);
    expect(everything).toMatchObject({ looped: true });
    expect(everything.drafts.length).toBeGreaterThan(0);
    const first = compose(request, evening).drafts.map((d) => d.activity.kind);
    const next = compose({ ...request, exclude: first, shuffle: 1 }, evening);
    expect(next.drafts.some((d) => first.includes(d.activity.kind))).toBe(false);
  });
});

describe("every plan, over 4,000 varied requests", () => {
  it("fits the time and budget, has links and claims nothing live", async () => {
    let seed = 7;
    const random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
    };
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)]!;
    let empty = 0, daytime = 0;
    for (let i = 0; i < 4000; i++) {
      const city = pick([...CITY_IDS, "surat-gj", "kochi-kl", "patna-br"]);
      const r = PlanRequestSchema.parse({
        city, locality: pick(Object.keys(getCity(city).localities)), groupSize: pick([2, 3, 4, 6, 9, 14, 20]),
        personalities: { [pick(PERSONALITIES)]: pick([1, 2, 3]), [pick(PERSONALITIES)]: 1 },
        budgetPerPerson: pick(BUDGETS), startsIn: pick(STARTS), durationHours: pick(DURATIONS), radiusKm: pick(RADII),
        setting: pick(SETTINGS), energy: pick(ENERGIES), vibe: pick(VIBES),
      });
      const now = new Date(evening.getTime() + pick([-9, -6, -3, 0, 2, 4]) * 3_600_000);
      const res = await recommend(r, deps({}, { now: () => now }));
      expect(PlanResponseSchema.safeParse(res).success).toBe(true);
      const leaving = istMinutes(leaveAt(now, r.startsIn)) / 60;
      const sociable = leaving >= 11 && leaving <= 20.5 && r.groupSize <= 14;
      if (sociable) daytime++;
      if (res.options.length === 0) {
        if (sociable) empty++;
        expect(res.notices).toContain("no_match");
      }
      for (const o of res.options) {
        expect(o.costPerPerson.min).toBeLessThanOrEqual(r.budgetPerPerson);
        const span = (Date.parse(o.schedule.end) - Date.parse(o.schedule.leave)) / 60_000;
        expect(span).toBeLessThanOrEqual(r.durationHours * 60);
        for (const item of [o.activity, o.food, ...(o.backup ? [o.backup] : [])]) {
          expect(item.links.length).toBeGreaterThan(0);
          expect(item.availability.status).toBe("check_partner");
          expect(item.venue).toBeNull();
        }
        expect(o.backup?.kind).not.toBe(o.activity.kind);
      }
    }
    console.info(`No match in ${empty} of ${daytime} requests leaving between 11 am and 8:30 pm`);
    expect(empty / daytime).toBeLessThan(0.05);
  }, 60_000);
});
