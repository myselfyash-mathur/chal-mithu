"use client";
import { create } from "zustand";
import { isCustomError, postPlan, type ClientError } from "./api";
import type { Kind } from "@/lib/contracts/enums";
import type { PlanRequestInput } from "@/lib/contracts/plan-request";
import type { PlanResponse } from "@/lib/contracts/plan-response";

export type Draft = Omit<PlanRequestInput, "city" | "exclude" | "shuffle"> & { city: PlanRequestInput["city"] | null };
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
  want: [], city: null, locality: "", groupSize: 4, personalities: {}, budgetPerPerson: 1000, startsIn: "now", durationHours: 4, radiusKm: 5, setting: "either", energy: "balanced", vibe: "talk",
};

let latest = 0;
/** Held in memory only. Nothing about the group is written to browser storage. */
export const usePlanner = create<State>((set, get) => {
  const run = async () => {
    const { draft, seen, shuffles } = get();
    if (!draft.city) return;
    const ticket = ++latest;
    set({ status: "loading", error: null });
    try {
      const result = await postPlan({ ...draft, city: draft.city, exclude: seen, shuffle: shuffles });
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
