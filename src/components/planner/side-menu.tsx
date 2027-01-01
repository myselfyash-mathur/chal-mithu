"use client";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Choice, Field } from "@/components/ui/choice";
import { ACTIVITIES, FOODS } from "@/lib/catalog/kinds";
import { BUDGETS, WANTS, type ActivityKind, type FoodKind } from "@/lib/contracts/enums";
import type { PlanChoice } from "@/lib/contracts/plan-response";
import { cn, inr } from "@/lib/utils";
import { SETTING_LABEL, WANT_LABEL } from "./labels";

type Mood = keyof typeof WANTS;
/** Filters only narrow the list on screen. They never ask the server, so they're instant. */
export type MenuFilters = { moods: Mood[]; places: ("indoor" | "outdoor")[]; max: number | null };
export const NO_FILTERS: MenuFilters = { moods: [], places: [], max: null };

export function filterChoices(choices: PlanChoice[], f: MenuFilters): PlanChoice[] {
  return choices.filter(({ kind }) => {
    const d = ACTIVITIES[kind];
    return (!f.moods.length || f.moods.some((m) => (WANTS[m] as readonly ActivityKind[]).includes(kind)))
      && (!f.places.length || d.setting === "both" || f.places.includes(d.setting))
      && (f.max === null || d.cost[1] <= f.max);
  });
}
const price = ([min, max]: readonly [number, number]) => (min === 0 ? `Free to ${inr(max)}` : `${inr(min)} to ${inr(max)}`);
const flip = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

type Props = {
  id: string; choices: PlanChoice[]; current: { activity: ActivityKind; food: FoodKind }; picked: boolean; busy: boolean; budget: number;
  filters: MenuFilters; setFilters: (f: MenuFilters) => void;
  onActivity: (k: ActivityKind) => void; onFood: (k: FoodKind) => void; onReset: () => void; onEdit: () => void;
};

/** Everything that fits the group, to browse and pick from instead of shuffling. */
export function SideMenu({ id, choices, current, picked, busy, budget, filters: f, setFilters, onActivity, onFood, onReset, onEdit }: Props) {
  const shown = filterChoices(choices, f);
  const has = (test: (k: ActivityKind) => boolean) => choices.some((c) => test(c.kind));
  const moods = (Object.keys(WANTS) as Mood[]).filter((m) => has((k) => (WANTS[m] as readonly ActivityKind[]).includes(k)));
  const limits = BUDGETS.filter((b) => b < budget && has((k) => ACTIVITIES[k].cost[1] <= b) && has((k) => ACTIVITIES[k].cost[1] > b));
  const foods = choices.find((c) => c.kind === current.activity)?.foods ?? [];
  const filtering = f.moods.length + f.places.length > 0 || f.max !== null;
  return (
    <div className="grid gap-6">
      {picked && <Button variant="outline" onClick={onReset} disabled={busy}><RotateCcw aria-hidden className="size-5" />Back to our top picks</Button>}
      <div className="grid gap-4">
        <Field legend="Filter by type">
          {moods.map((m) => <Choice key={m} type="checkbox" name={`${id}-mood`} value={m} checked={f.moods.includes(m)} onChange={() => setFilters({ ...f, moods: flip(f.moods, m) })} className="px-3">{WANT_LABEL[m]}</Choice>)}
        </Field>
        <Field legend="Indoor or outdoor">
          {(["indoor", "outdoor"] as const).map((s) => <Choice key={s} type="checkbox" name={`${id}-place`} value={s} checked={f.places.includes(s)} onChange={() => setFilters({ ...f, places: flip(f.places, s) })} className="px-3">{SETTING_LABEL[s]}</Choice>)}
        </Field>
        {limits.length > 0 && (
          <Field legend="Activity cost each">
            {limits.map((b) => <Choice key={b} type="checkbox" name={`${id}-max`} value={b} checked={f.max === b} onChange={() => setFilters({ ...f, max: f.max === b ? null : b })} className="px-3">Up to {inr(b)}</Choice>)}
          </Field>
        )}
      </div>

      <section aria-labelledby={`${id}-do`}>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h3 id={`${id}-do`} className="text-xl">Things to do</h3>
          <p role="status" className="text-ink-soft">{filtering ? `${shown.length} of ${choices.length}` : `${choices.length} fit`}</p>
        </div>
        {shown.length === 0 && <p>Nothing matches those filters.</p>}
        {filtering && <button type="button" onClick={() => setFilters(NO_FILTERS)} className="min-h-12 underline underline-offset-4">Clear filters</button>}
        <ul className="grid gap-2">
          {shown.map((c) => <Row key={c.kind} title={ACTIVITIES[c.kind].title} note={`${price(ACTIVITIES[c.kind].cost)}, ${c.score}% match`} on={c.kind === current.activity} busy={busy} onPick={() => onActivity(c.kind)} />)}
        </ul>
      </section>

      <section aria-labelledby={`${id}-eat`}>
        <h3 id={`${id}-eat`} className="mb-3 text-xl">Then eat</h3>
        <ul className="grid gap-2">
          {foods.map((k) => <Row key={k} title={FOODS[k].title} note={price(FOODS[k].cost)} on={k === current.food} busy={busy} onPick={() => onFood(k)} />)}
        </ul>
      </section>
      <Button variant="outline" onClick={onEdit}><SlidersHorizontal aria-hidden className="size-5" />Edit all answers</Button>
    </div>
  );
}

function Row({ title, note, on, busy, onPick }: { title: string; note: string; on: boolean; busy: boolean; onPick: () => void }) {
  return (
    <li>
      <button type="button" aria-pressed={on} disabled={busy && !on} onClick={() => !on && onPick()}
        className={cn("drawn flex min-h-14 w-full items-center justify-between gap-3 border-2 bg-sheet px-4 py-2 text-left transition-colors", on ? "border-ink bg-marker" : "border-rule hover:border-ink")}>
        <span><span className="block font-semibold leading-tight">{title}</span><span className={on ? "block" : "block text-ink-soft"}>{note}</span></span>
        {on && <span className="hand shrink-0 font-bold">Showing</span>}
      </button>
    </li>
  );
}
