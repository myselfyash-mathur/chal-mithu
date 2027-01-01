import { describe, expect, it } from "vitest";
import { areaRow } from "@/lib/catalog/areas.server";
import { AREAS } from "@/lib/catalog/areas.generated";
import { CITY_IDS, distanceKm, findCity, getLocality, kmFromCity, moreAreas, placeLabel, searchAreas } from "@/lib/catalog/cities";
import { PlanRequestSchema } from "@/lib/contracts/plan-request";
import { choicesFor, compose } from "@/lib/engine/compose";
import { NO_FILTERS, filterChoices } from "@/components/planner/side-menu";
import { request } from "./helpers";

const afternoon = new Date("2026-07-11T10:30:00Z"); // 4 pm in India

describe("city areas", () => {
  it("belong to a real city and sit close to it", () => {
    for (const row of AREAS.split("\n")) {
      const city = row.slice(0, row.indexOf(":"));
      expect(findCity(city), city).not.toBeNull();
      for (const [id, a] of moreAreas(city)) {
        expect(id).toMatch(/^[a-z0-9-]{1,48}$/);
        expect(a.name).toMatch(/^[A-Z][A-Za-z0-9 .'-]{2,31}$/);
        expect(kmFromCity(city, a), `${a.name}, ${city}`).toBeLessThan(40);
      }
    }
  });
  it("give every main city a real choice, and keep hand-picked positions", () => {
    for (const c of CITY_IDS) expect(searchAreas(c, "").length, c).toBeGreaterThan(60);
    expect(searchAreas("jaipur", "jhot").map((a) => a.name)).toEqual(["Jhotwara"]);
    expect(getLocality("jaipur", "c-scheme")).toMatchObject({ lat: 26.9095 });
    expect(distanceKm(getLocality("gurugram-hr", "sector-29")!, { lat: 28.469, lng: 77.066 })).toBeLessThan(2);
    expect(placeLabel("jaipur", "jhotwara")).toBe("Jhotwara, Jaipur");
  });
  it("are checked on the server", () => {
    const body = { ...request, city: "jaipur", locality: "jhotwara" };
    expect(PlanRequestSchema.safeParse(body).success).toBe(true);
    for (const locality of ["bandra-east", "__proto__", "constructor", "jhotwara ", "Jhotwara"]) expect(PlanRequestSchema.safeParse({ ...body, locality }).success, locality).toBe(false);
    expect(areaRow("__proto__")).toBe("");
  });
});

describe("the side menu", () => {
  const r = { ...request, budgetPerPerson: 2000 as const, durationHours: 6 as const };
  const choices = choicesFor(r, afternoon);
  it("lists everything that fits, best first, whatever was asked for", () => {
    expect(choices.length).toBeGreaterThan(8);
    expect(choices.map((c) => c.score)).toEqual(choices.map((c) => c.score).sort((a, b) => b - a));
    expect(choicesFor({ ...r, want: ["bowling"], eat: "cafe", exclude: ["movie"] }, afternoon)).toEqual(choices);
    expect(choicesFor(r, afternoon, new Set(["bowling" as const])).map((c) => c.kind)).not.toContain("bowling");
  });
  it("only offers picks that make a plan", () => {
    for (const c of choices) for (const eat of c.foods) {
      const { drafts, wantMissed } = compose({ ...r, want: [c.kind], eat }, afternoon);
      expect(wantMissed).toBe(false);
      expect(drafts.map((d) => [d.activity.kind, d.food.kind])).toEqual([[c.kind, eat]]);
    }
  });
  it("says so when a meal can't work, and never offers bars where they aren't a plan", () => {
    expect(compose({ ...r, budgetPerPerson: 300, eat: "fine_dining" }, afternoon)).toMatchObject({ wantMissed: true });
    const inAhmedabad = choicesFor({ ...r, city: "ahmedabad", locality: "bodakdev", startsIn: "3h" }, afternoon);
    expect(inAhmedabad.flatMap((c) => [c.kind, ...c.foods])).not.toEqual(expect.arrayContaining(["bar_food"]));
    expect(inAhmedabad.map((c) => c.kind)).not.toContain("club_night");
  });
  it("narrows by type, place and cost", () => {
    expect(filterChoices(choices, NO_FILTERS)).toEqual(choices);
    const cheap = filterChoices(choicesFor(r, new Date("2026-07-11T06:00:00Z")), { moods: ["explore"], places: ["indoor"], max: 300 }).map((c) => c.kind);
    expect(cheap).toEqual(expect.arrayContaining(["museum", "art_gallery"]));
    expect(cheap).not.toContain("viewpoint");
    expect(cheap).not.toContain("bowling");
  });
});
