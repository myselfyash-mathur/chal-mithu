import { ACTIVITIES } from "@/lib/catalog/kinds";
import type { Personality } from "@/lib/contracts/enums";
import type { PlanRequest } from "@/lib/contracts/plan-request";
import { inr } from "@/lib/utils";
import type { Draft } from "./compose";
import { selected } from "./score";

export const PEOPLE: Record<Personality, string> = {
  party: "party people", sports: "sports fans", bookish: "quieter, bookish friends", foodie: "foodies", culture: "culture lovers", gamer: "gamers", casual: "easygoing friends",
};
export const listWords = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** Plain statements that can each be traced to a score or a rule. */
export function reasonsFor(d: Draft, r: PlanRequest, cost: { min: number; max: number }, openNow: boolean): string[] {
  const def = ACTIVITIES[d.activity.kind];
  const served = selected(r).filter(([p]) => (def.affinity[p] ?? 0) >= 0.6).map(([p]) => PEOPLE[p]);
  const b = d.activity.breakdown;
  const out: string[] = [];
  if (served.length) out.push(`${def.title} suits the ${listWords(served)} in your group.`);
  if (b.group === 1) out.push(`It works well with ${r.groupSize} people.`);
  if (cost.max <= r.budgetPerPerson) out.push(`Typical costs stay within ${inr(r.budgetPerPerson)} each.`);
  else out.push(`It can fit ${inr(r.budgetPerPerson)} each if you keep to the lower end.`);
  if (openNow) out.push("The venue is listed as open right now.");
  if (def.vibes.includes(r.vibe) && out.length < 4)
    out.push({ talk: "There's room to talk.", laugh: "It's good for a laugh.", compete: "There's something to win.", discover: "There's something new to see.", celebrate: "It feels like an occasion." }[r.vibe]);
  if (r.setting !== "either" && out.length < 5) out.push(`It's ${r.setting}, as you asked.`);
  return out.slice(0, 5);
}
