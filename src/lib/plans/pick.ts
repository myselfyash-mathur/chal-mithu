import type { PlanItem, PlanOption } from "@/lib/contracts/plan-response";
import { addMinutes, driveEstimate } from "@/lib/engine/clock";

export type Picks = { activity: number; food: number };
export const FIRST: Picks = { activity: 0, food: 0 };

/** The plan with the places someone chose from the cards. Pure, so the page and the PDF agree. */
export function withPicks(o: PlanOption, picks: Picks): PlanOption {
  const choose = (item: PlanItem, i: number): PlanItem => {
    const s = i > 0 ? item.spots[i] : undefined;
    return s ? { ...item, venue: { name: s.name, provider: s.provider } } : item;
  };
  const spot = picks.activity > 0 ? o.activity.spots[picks.activity] : undefined;
  const changed = { ...o, activity: choose(o.activity, picks.activity), food: choose(o.food, picks.food) };
  if (!spot || spot.distanceKm === null) return changed;
  // A different place is a different drive, so move the rest of the schedule with it.
  const min = driveEstimate(spot.distanceKm), max = Math.round(min * 1.4);
  const shift = max - o.travel.maxMinutes;
  const move = (t: string) => addMinutes(new Date(t), shift).toISOString();
  return {
    ...changed, travel: { minMinutes: min, maxMinutes: max, basis: "estimate" },
    schedule: { leave: o.schedule.leave, activity: move(o.schedule.activity), food: move(o.schedule.food), end: move(o.schedule.end) },
  };
}
