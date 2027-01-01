import type { PlanRequest } from "@/lib/contracts/plan-request";

/** Every listed city is on India Standard Time, which has no daylight saving. */
const IST_OFFSET_MIN = 330;
export const istMinutes = (d: Date) => (d.getUTCHours() * 60 + d.getUTCMinutes() + IST_OFFSET_MIN) % 1440;
export const addMinutes = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
/** Leaving time, rounded up to five minutes so the schedule reads naturally. */
export function leaveAt(now: Date, startsIn: PlanRequest["startsIn"]): Date {
  const offset = { now: 0, "1h": 60, "2h": 120, "3h": 180 }[startsIn];
  const step = 5 * 60_000;
  return new Date(Math.ceil((now.getTime() + offset * 60_000) / step) * step);
}
/** A rough city drive with traffic, for when no routing provider is available. */
export const driveEstimate = (km: number) => Math.round(8 + (km * 1.35 * 60) / 20);
/** The radius is a limit, not a target: with little time, assume the group stays closer. */
export const typicalKm = (r: Pick<PlanRequest, "radiusKm" | "durationHours">) => Math.min(r.radiusKm / 2, r.durationHours * 1.25);
