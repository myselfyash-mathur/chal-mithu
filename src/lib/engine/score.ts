import type { KindDef } from "@/lib/catalog/kinds";
import type { Personality } from "@/lib/contracts/enums";
import type { PlanRequest } from "@/lib/contracts/plan-request";
import { CRITERIA, type Breakdown } from "@/lib/contracts/plan-response";

/** Sums to 1. Change these to change what the planner cares about. */
export const WEIGHTS: Breakdown = { personality: 0.27, group: 0.11, budget: 0.15, travel: 0.11, open: 0.1, setting: 0.08, energy: 0.11, mix: 0.07 };

export type Facts = {
  /** Worst-case one-way minutes. */
  travelMinutes: number;
  /** true/false only from a live provider. */
  openNow: boolean | null;
  /** Minutes after midnight on arrival. */
  arriveAt: number;
};
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ENERGY = { chill: 0.2, balanced: 0.5, high: 0.85 } as const;

export const selected = (r: PlanRequest) =>
  Object.entries(r.personalities).filter((e): e is [Personality, 1 | 2 | 3] => e[1] !== undefined);

/** True when a visit fits typical opening hours, including hours that run past midnight. */
export function withinHours(k: KindDef, arrive: number, minutes = k.minutes): boolean {
  const [open, close] = k.hours;
  return [0, 1440].some((shift) => arrive + shift >= open && arrive + shift + Math.min(minutes, 60) <= close);
}

/** Pure: the same inputs always give the same score. */
export function scoreKind(k: KindDef, r: PlanRequest, f: Facts, share: number): { total: number; breakdown: Breakdown } {
  const people = selected(r);
  const weight = people.reduce((s, [, w]) => s + w, 0);
  const fit = (p: Personality) => k.affinity[p] ?? 0.1;

  const personality = people.reduce((s, [p, w]) => s + fit(p) * w, 0) / weight;
  // The least-served part of the group matters as much as how easily everyone can join in.
  const mix = Math.min(...people.map(([p]) => fit(p))) * 0.5 + k.social * 0.5;

  const [gMin, gMax] = k.group;
  const group = r.groupSize < gMin ? r.groupSize / gMin - 0.3 : r.groupSize > gMax ? 1 - (r.groupSize - gMax) / gMax : 1;

  const mid = (k.cost[0] + k.cost[1]) / 2;
  const allowance = r.budgetPerPerson * share;
  const budget = k.cost[1] <= allowance ? 1 : mid <= allowance ? 0.8 : k.cost[0] <= allowance ? 0.5 : 0.15;

  const travel = 1 - f.travelMinutes / 75;
  const open = f.openNow === true ? 1 : f.openNow === false ? 0 : withinHours(k, f.arriveAt) ? 0.7 : 0;
  const setting = r.setting === "either" || k.setting === "both" || k.setting === r.setting ? 1 : 0;
  const energy = (1 - Math.abs(k.energy - ENERGY[r.energy])) * 0.6 + (k.vibes.includes(r.vibe) ? 0.4 : 0);

  const raw: Breakdown = { personality, group, budget, travel, open, setting, energy, mix };
  const breakdown = Object.fromEntries(CRITERIA.map((c) => [c, Math.round(clamp(raw[c]) * 100) / 100])) as Breakdown;
  return { total: CRITERIA.reduce((s, c) => s + breakdown[c] * WEIGHTS[c], 0), breakdown };
}
