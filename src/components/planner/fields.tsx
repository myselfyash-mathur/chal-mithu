"use client";
import { Minus, Plus } from "lucide-react";
import { Choice, Field } from "@/components/ui/choice";
import { ACTIVITIES } from "@/lib/catalog/kinds";
import { ACTIVITY_KINDS, BUDGETS, DURATIONS, ENERGIES, GROUP_MAX, GROUP_MIN, RADII, SETTINGS, STARTS, VIBES, WANTS, type ActivityKind } from "@/lib/contracts/enums";
import { inr } from "@/lib/utils";
import { CityPicker } from "./city-picker";
import { ENERGY_LABEL, SETTING_LABEL, START_LABEL, VIBE_LABEL, WANT_LABEL } from "./labels";
import type { Draft } from "./store";

type Props = { value: Draft; set: (p: Partial<Draft>) => void; id: string };

/** Shared by the wizard and the refine sheet. The id keeps radio groups separate when both are mounted. */
export function EnergyFields({ value, set, id }: Props) {
  return (
    <>
      <Field legend="How much energy is there?" className="grid grid-cols-1 min-[420px]:grid-cols-3">
        {ENERGIES.map((e) => <Choice key={e} name={`${id}-energy`} value={e} checked={value.energy === e} onChange={() => set({ energy: e })}>{ENERGY_LABEL[e]}</Choice>)}
      </Field>
      <Field legend="What should it feel like?">
        {VIBES.map((v) => <Choice key={v} name={`${id}-vibe`} value={v} checked={value.vibe === v} onChange={() => set({ vibe: v })}>{VIBE_LABEL[v]}</Choice>)}
      </Field>
    </>
  );
}
export function LimitFields({ value, set, id }: Props) {
  return (
    <>
      <Field legend="Budget for each person" hint="For the activity and food together.">
        {BUDGETS.map((b) => <Choice key={b} name={`${id}-budget`} value={b} checked={value.budgetPerPerson === b} onChange={() => set({ budgetPerPerson: b })}>{inr(b)}</Choice>)}
      </Field>
      <Field legend="When can you leave?">
        {STARTS.map((s) => <Choice key={s} name={`${id}-start`} value={s} checked={value.startsIn === s} onChange={() => set({ startsIn: s })}>{START_LABEL[s]}</Choice>)}
      </Field>
      <Field legend="How long have you got?">
        {DURATIONS.map((d) => <Choice key={d} name={`${id}-duration`} value={d} checked={value.durationHours === d} onChange={() => set({ durationHours: d })}>{d} hours</Choice>)}
      </Field>
      <Field legend="How far will you travel?">
        {RADII.map((r) => <Choice key={r} name={`${id}-radius`} value={r} checked={value.radiusKm === r} onChange={() => set({ radiusKm: r })}>{r} km</Choice>)}
      </Field>
      <Field legend="Indoor or outdoor?">
        {SETTINGS.map((s) => <Choice key={s} name={`${id}-setting`} value={s} checked={value.setting === s} onChange={() => set({ setting: s })}>{SETTING_LABEL[s]}</Choice>)}
      </Field>
    </>
  );
}

export function PlaceFields({ value: draft, set, id: scope }: Props) {
  const n = draft.groupSize ?? 0;
  const size = (to: number) => set({ groupSize: Math.min(GROUP_MAX, Math.max(GROUP_MIN, to)) });
  return (
    <>
      <Field legend="How many of you?" hint={`Tap plus to start. Anywhere from ${GROUP_MIN} to ${GROUP_MAX} people works.`} className="items-center">
        <button type="button" onClick={() => size(n - 1)} disabled={n <= GROUP_MIN} aria-label="One fewer" className="grid size-14 place-items-center rounded-full border-2 border-ink bg-sheet disabled:opacity-40"><Minus aria-hidden /></button>
        <output aria-live="polite" className="w-20 text-center font-display text-5xl font-bold tabular-nums">{n}</output>
        <button type="button" onClick={() => size(n + 1)} disabled={n >= GROUP_MAX} aria-label="One more" className="grid size-14 place-items-center rounded-full border-2 border-ink bg-sheet disabled:opacity-40"><Plus aria-hidden /></button>
      </Field>
      <CityPicker value={draft} set={set} scope={scope} />
    </>
  );
}

export function WantFields({ value, set, id }: Props) {
  const want = value.want ?? [];
  const toggle = (kinds: readonly ActivityKind[], on: boolean) => set({ want: on ? [...new Set([...want, ...kinds])] : want.filter((k) => !kinds.includes(k)) });
  return (
    <Field legend="What do you fancy doing?" hint="Pick as many as you like, or leave it blank and we'll surprise you.">
      {(Object.keys(WANTS) as (keyof typeof WANTS)[]).map((w) => {
        const on = WANTS[w].every((k) => want.includes(k));
        return <Choice key={w} type="checkbox" name={`${id}-want`} value={w} checked={on} onChange={() => toggle(WANTS[w], !on)}>{WANT_LABEL[w]}</Choice>;
      })}
      <details className="w-full">
        <summary className="inline-flex min-h-12 items-center font-medium underline underline-offset-4">Pick exact activities{want.length ? ` (${want.length} picked)` : ""}</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          {ACTIVITY_KINDS.map((k) => <Choice key={k} type="checkbox" name={`${id}-kind`} value={k} checked={want.includes(k)} onChange={() => toggle([k], !want.includes(k))}>{ACTIVITIES[k].title}</Choice>)}
        </div>
      </details>
      {want.length > 0 && <button type="button" onClick={() => set({ want: [] })} className="min-h-12 px-2 underline underline-offset-4">Clear picks</button>}
    </Field>
  );
}
