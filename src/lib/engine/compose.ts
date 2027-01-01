import { ACTIVITIES, FOODS, visitMinutes } from "@/lib/catalog/kinds";
import { getCity } from "@/lib/catalog/cities";
import { ACTIVITY_KINDS, FOOD_KINDS, type ActivityKind, type FoodKind, type Kind } from "@/lib/contracts/enums";
import type { PlanRequest } from "@/lib/contracts/plan-request";
import type { Breakdown, PlanChoice } from "@/lib/contracts/plan-response";
import { driveEstimate, istMinutes, leaveAt, typicalKm } from "./clock";
import { scoreKind, withinHours } from "./score";

export type Scored<K extends Kind> = { kind: K; total: number; breakdown: Breakdown };
export type Draft = { activity: Scored<ActivityKind>; food: Scored<FoodKind>; backup: Scored<ActivityKind> | null; score: number };
/** Gap between the activity and food: they are assumed to be near each other. */
export const HOP_MINUTES = 15;

/** Everything after arriving at the activity. */
export const planMinutes = (a: ActivityKind, f: FoodKind, hours: number) => visitMinutes(ACTIVITIES[a], hours) + HOP_MINUTES + visitMinutes(FOODS[f], hours);

/** Small, repeatable nudge so a shuffle reorders close calls without beating a clearly better fit. */
function nudge(kind: string, shuffle: number): number {
  if (shuffle === 0) return 0;
  let h = 2166136261;
  for (const c of `${kind}:${shuffle}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (((h >>> 0) % 1000) / 1000 - 0.5) * 0.12;
}

type Composed = { drafts: Draft[]; looped: boolean; wantMissed: boolean };

/** Every activity that fits, with the meals that can follow it. Ignores what was asked for and what was already shown. */
export function choicesFor(r: PlanRequest, now: Date, closed: ReadonlySet<Kind> = new Set()): PlanChoice[] {
  const { pairs } = pairUp({ ...r, shuffle: 0 }, now, new Set([...closed, ...(getCity(r.city).notHere ?? [])]), []);
  const byActivity = new Map<ActivityKind, PlanChoice>();
  for (const p of pairs) {
    const c = byActivity.get(p.activity.kind);
    if (c) c.foods.push(p.food.kind);
    else byActivity.set(p.activity.kind, { kind: p.activity.kind, score: Math.round(Math.min(1, Math.max(0, p.score)) * 100), foods: [p.food.kind] });
  }
  return [...byActivity.values()];
}

export function compose(r: PlanRequest, now: Date, closed: ReadonlySet<Kind> = new Set()): Composed {
  const attempt = (want: readonly ActivityKind[], exclude: readonly Kind[]) => build(r, now, new Set([...closed, ...exclude, ...(getCity(r.city).notHere ?? [])]), want);
  const fresh = attempt(r.want, r.exclude);
  if (fresh.length) return { drafts: fresh, looped: false, wantMissed: false };
  // Everything that fits has been shown. Start again rather than return nothing.
  if (r.exclude.length) {
    const again = attempt(r.want, []);
    if (again.length) return { drafts: again, looped: true, wantMissed: false };
  }
  // What they asked for can't work tonight. Say so, and offer what can.
  return r.want.length || r.eat ? { drafts: build({ ...r, eat: undefined }, now, new Set([...closed, ...r.exclude, ...(getCity(r.city).notHere ?? [])]), []), looped: false, wantMissed: true } : { drafts: [], looped: false, wantMissed: false };
}

/** All workable pairs of activity and meal, best first. */
function pairUp(r: PlanRequest, now: Date, skip: ReadonlySet<Kind>, want: readonly ActivityKind[]) {
  const start = istMinutes(leaveAt(now, r.startsIn));
  const travelMinutes = driveEstimate(typicalKm(r));
  const windowMinutes = r.durationHours * 60;
  const settingOk = (s: string) => r.setting === "either" || s === "both" || s === r.setting;

  const score = <K extends Kind>(kind: K, def: (typeof ACTIVITIES)[ActivityKind], arriveAt: number, share: number): Scored<K> => {
    const s = scoreKind(def, r, { travelMinutes, openNow: null, arriveAt }, share);
    return { kind, total: s.total + nudge(kind, r.shuffle), breakdown: s.breakdown };
  };

  const arrive = start + travelMinutes;
  const activities = ACTIVITY_KINDS.filter((k) => {
    const d = ACTIVITIES[k];
    return !skip.has(k) && settingOk(d.setting) && r.groupSize >= d.group[0] && r.groupSize <= d.group[1] * 2 && withinHours(d, arrive);
  }).map((k) => score(k, ACTIVITIES[k], arrive, 0.55)).sort((a, b) => b.total - a.total);

  const wanted = want.length ? activities.filter((a) => want.includes(a.kind)) : activities;
  const pairs = wanted.flatMap((activity) => {
    const a = ACTIVITIES[activity.kind];
    const eatAt = arrive + visitMinutes(a, r.durationHours) + HOP_MINUTES;
    return FOOD_KINDS.flatMap((k) => {
      const f = FOODS[k];
      if (skip.has(k) || r.groupSize > f.group[1] * 2 || !withinHours(f, eatAt)) return [];
      if (a.cost[0] + f.cost[0] > r.budgetPerPerson) return [];
      if (travelMinutes + planMinutes(activity.kind, k, r.durationHours) > windowMinutes) return [];
      const food = score(k, f, eatAt, 0.55);
      // Two meals in a row is not a plan.
      const clash = activity.kind === "food_crawl" && k !== "dessert" && k !== "cafe" ? 0.15 : 0;
      const over = (a.cost[0] + a.cost[1] + f.cost[0] + f.cost[1]) / 2 > r.budgetPerPerson ? 0.08 : 0;
      return [{ activity, food, score: activity.total * 0.65 + food.total * 0.35 - clash - over }];
    });
  }).sort((x, y) => y.score - x.score);
  return { activities, pairs };
}

function build(r: PlanRequest, now: Date, skip: ReadonlySet<Kind>, want: readonly ActivityKind[]): Draft[] {
  const all = pairUp(r, now, skip, want);
  const { activities } = all;
  const pairs = r.eat ? all.pairs.filter((p) => p.food.kind === r.eat) : all.pairs;

  const picked: typeof pairs = [];
  for (const freshFood of [true, false])
    for (const p of pairs) {
      if (picked.length === 3) break;
      if (picked.some((q) => q.activity.kind === p.activity.kind || (freshFood && q.food.kind === p.food.kind))) continue;
      picked.push(p);
    }
  // Asked for only one or two things: offer the same activity with a different meal.
  if (want.length)
    for (const p of pairs) if (picked.length < 3 && !picked.some((q) => q.food.kind === p.food.kind)) picked.push(p);
  picked.sort((x, y) => y.score - x.score);

  return picked.map((p) => ({ ...p, backup: pickBackup(p.activity.kind, activities, p.food.kind, r) }));
}

/** A backup should not fail for the same reason: prefer walk-in over ticketed, and indoor if the first choice is outdoor. */
function pickBackup(primary: ActivityKind, pool: Scored<ActivityKind>[], food: FoodKind, r: PlanRequest) {
  const p = ACTIVITIES[primary];
  const rank = (s: Scored<ActivityKind>) => {
    const d = ACTIVITIES[s.kind];
    return s.total + (d.ticketed ? 0 : 0.1) + (p.setting === "outdoor" && d.setting !== "outdoor" ? 0.1 : 0);
  };
  return pool
    .filter((s) => s.kind !== primary && ACTIVITIES[s.kind].minutes <= p.minutes + 30 && ACTIVITIES[s.kind].cost[0] + FOODS[food].cost[0] <= r.budgetPerPerson)
    .sort((a, b) => rank(b) - rank(a))[0] ?? null;
}
