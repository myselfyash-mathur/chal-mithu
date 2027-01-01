"use client";
import { create } from "zustand";
import { isCustomError, postPlan, type ClientError } from "./api";
import type { Kind, Personality } from "@/lib/contracts/enums";
import type { PlanRequestInput } from "@/lib/contracts/plan-request";
import type { PlanResponse } from "@/lib/contracts/plan-response";

type Weight = 1 | 2 | 3;
type Answer = "city" | "groupSize" | "budgetPerPerson" | "startsIn" | "durationHours" | "radiusKm" | "setting" | "energy" | "vibe";
/** Nothing is chosen for people: every answer is null until they pick one. A ticked personality with no amount yet is null too. */
export type Draft = Pick<PlanRequestInput, "want" | "locality" | "near"> & { [K in Answer]: PlanRequestInput[K] | null } & { personalities: Partial<Record<Personality, Weight | null>> };

/** The first thing still to answer on a step, in the order it appears on screen, or null when the step is done. */
export function missing(d: Draft, step: 1 | 2 | 3 | 4): string | null {
  if (step === 1) return !d.groupSize ? "Say how many of you there are." : !d.city ? "Choose a city." : !d.locality ? "Choose an area." : null;
  if (step === 2) {
    const amounts = Object.values(d.personalities);
    if (!amounts.length) return "Pick at least one kind of person.";
    return amounts.includes(null) ? "Say roughly how many of each there are." : !d.energy ? "Choose how much energy there is." : !d.vibe ? "Choose what it should feel like." : null;
  }
  if (step === 3) return !d.budgetPerPerson ? "Choose a budget." : !d.startsIn ? "Choose when you can leave." : !d.durationHours ? "Choose how long you've got." : !d.radiusKm ? "Choose how far you'll travel." : !d.setting ? "Choose indoor or outdoor." : null;
  return missing(d, 1) ?? missing(d, 2) ?? missing(d, 3);
}
const isComplete = (d: Draft): d is Draft & Omit<PlanRequestInput, "exclude" | "shuffle"> => missing(d, 4) === null;
type State = {
  step: 1 | 2 | 3 | 4;
  draft: Draft;
  status: "editing" | "loading" | "ready" | "error";
  error: ClientError | null;
  result: PlanResponse | null;
  selected: number;
  /** What the shown result was made from, so the page never describes unsaved edits. */
  madeFor: Draft | null;
  seen: Kind[];
  shuffles: number;
  set: (patch: Partial<Draft>) => void;
  go: (step: State["step"]) => void;
  select: (i: number) => void;
  generate: () => Promise<void>;
  shuffle: () => Promise<void>;
  startOver: () => void;
};
const initial: Draft = {
  want: [], city: null, locality: "", groupSize: null, personalities: {}, budgetPerPerson: null, startsIn: null, durationHours: null, radiusKm: null, setting: null, energy: null, vibe: null,
};

let latest = 0;
/** Held in memory only. Nothing about the group is written to browser storage. */
export const usePlanner = create<State>((set, get) => {
  const run = async () => {
    const { draft, seen, shuffles } = get();
    if (!isComplete(draft)) return;
    const ticket = ++latest;
    set({ status: "loading", error: null });
    try {
      const result = await postPlan({ ...draft, exclude: seen, shuffle: shuffles });
      if (ticket === latest) set({ status: "ready", madeFor: draft, result, selected: 0, ...(result.notices.includes("shuffle_looped") ? { seen: [] } : {}) });
    } catch (e) {
      if (ticket === latest) set({ status: "error", error: isCustomError(e) ? e : { message: "Something went wrong. Try again.", retryAfter: null } });
    }
  };
  return {
    step: 1, draft: initial, status: "editing", error: null, result: null, selected: 0, madeFor: null, seen: [], shuffles: 0,
    set: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
    go: (step) => set({ step, status: "editing" }),
    select: (selected) => set({ selected }),
    generate: () => (set({ seen: [], shuffles: 0 }), run()),
    shuffle: () => {
      set((s) => ({
        seen: [...new Set([...s.seen, ...(s.result?.options.map((o) => o.activity.kind) ?? [])])].slice(-24), shuffles: (s.shuffles + 1) % 50,
      }));
      return run();
    },
    startOver: () => (latest++, set({ step: 1, draft: initial, status: "editing", result: null, seen: [], shuffles: 0, error: null })),
  };
});
