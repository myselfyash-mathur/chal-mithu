import { describe, expect, it } from "vitest";
import { LATER_STARTS } from "@/lib/contracts/enums";
import { leaveAt } from "@/lib/engine/clock";
import { recommend } from "@/lib/plans/recommend";
import { deps, request, source, venue } from "./helpers";

const ist = (s: string) => new Date(`${s}+05:30`);
describe("planning for later", () => {
  it("means the next date in the evening, and the same date in the small hours", () => {
    expect(leaveAt(ist("2027-01-02T22:10:00"), "next_morning")).toEqual(ist("2027-01-03T11:00:00"));
    expect(leaveAt(ist("2027-01-02T01:32:00"), "next_morning")).toEqual(ist("2027-01-02T11:00:00"));
    expect(leaveAt(ist("2027-01-02T04:59:00"), "next_evening")).toEqual(ist("2027-01-02T19:00:00"));
    expect(leaveAt(ist("2027-01-02T05:00:00"), "next_afternoon")).toEqual(ist("2027-01-03T15:00:00"));
    expect(leaveAt(ist("2026-12-31T23:30:00"), "next_morning")).toEqual(ist("2027-01-01T11:00:00"));
  });
  it("gives a plan at any hour, and says when the hour is the only problem", async () => {
    for (let h = 0; h < 24; h++) {
      const now = () => ist(`2027-01-02T${String(h).padStart(2, "0")}:32:00`);
      for (const startsIn of LATER_STARTS) expect((await recommend({ ...request, startsIn }, deps({}, { now }))).options.length, `${h} ${startsIn}`).toBe(3);
      const res = await recommend(request, deps({}, { now }));
      expect(res.later).toEqual(res.options.length ? [] : [...LATER_STARTS]);
    }
  });
  it("does not blame the hour when the answers can't work at any time", async () => {
    const res = await recommend({ ...request, groupSize: 20, budgetPerPerson: 300, durationHours: 2, setting: "indoor" }, deps({}, { now: () => ist("2027-01-02T01:32:00") }));
    expect(res).toMatchObject({ options: [], later: [], notices: ["no_match"] });
  });
  it("ignores \"closed now\" and never claims \"open now\" for another day", async () => {
    const s = source(async (q) => [venue({ kind: q.kind, openNow: q.kind === "bowling" })]);
    const res = await recommend({ ...request, startsIn: "next_afternoon" }, deps({ activityVenues: [s], foodVenues: [s] }, { now: () => ist("2027-01-02T01:32:00") }));
    expect(res.options.length).toBeGreaterThan(0);
    for (const o of res.options) for (const i of [o.activity, o.food]) {
      expect(i.venue).not.toBeNull();
      expect(i.availability.status).toBe("check_partner");
      expect(i.spots.every((x) => x.openNow === null)).toBe(true);
    }
  });
});
