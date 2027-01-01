"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Choice, Field } from "@/components/ui/choice";
import { placeLabel } from "@/lib/catalog/cities";
import { ACTIVITIES } from "@/lib/catalog/kinds";
import { PERSONALITIES } from "@/lib/contracts/enums";
import { cn, inr } from "@/lib/utils";
import { EnergyFields, LimitFields, PlaceFields, WantFields } from "./fields";
import { ENERGY_LABEL, PEOPLE_CARDS, SETTING_LABEL, START_LABEL, VIBE_LABEL, WEIGHT_LABEL } from "./labels";
import { usePlanner } from "./store";

const TITLES = { 1: "Who and where", 2: "What's the group like?", 3: "Pick and set limits", 4: "Check and go" } as const;

export function Wizard() {
  const { step, draft, set, go, generate } = usePlanner();
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [step]);

  const hasPlace = !!draft.city && !!draft.locality;
  const hasPeople = Object.keys(draft.personalities).length > 0;
  const blocked = step === 1 && !hasPlace ? "Choose a city and an area to continue." : step === 2 && !hasPeople ? "Pick at least one kind of person to continue." : null;

  return (
    <form className="pb-6" onSubmit={(e) => {
      e.preventDefault();
      if (blocked) return;
      if (step === 4) void generate();
      else go((step + 1) as 2 | 3 | 4);
    }}>
      <p className="font-medium text-ink-soft">Step {step} of 4</p>
      <h1 ref={heading} tabIndex={-1} className="mt-1 mb-7 text-4xl outline-none sm:text-5xl">{TITLES[step]}</h1>
      <div className="grid gap-9">
        {step === 1 && <PlaceFields value={draft} set={set} id="w" />}
        {step === 2 && <PeopleStep />}
        {step === 3 && <><WantFields value={draft} set={set} id="w" /><LimitFields value={draft} set={set} id="w" /></>}
        {step === 4 && <Review />}
      </div>
      <div className="fixed inset-x-0 bottom-0 border-t-2 border-ink bg-sheet">
        <div className="mx-auto max-w-2xl px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <p id="step-help" role="status" className={cn("text-center text-ink-soft", blocked ? "mb-2" : "sr-only")}>{blocked}</p>
          <div className="flex gap-3">
            {step > 1 && <Button variant="outline" onClick={() => go((step - 1) as 1 | 2 | 3)}>Back</Button>}
            <Button type="submit" className="flex-1" disabled={!!blocked} aria-describedby="step-help">{step === 4 ? "Make our plan" : "Continue"}</Button>
          </div>
        </div>
      </div>
    </form>
  );
}

function PeopleStep() {
  const { draft, set } = usePlanner();
  return (
    <>
      <Field legend="Who's in the group?" hint="Pick all that apply, then say roughly how many." className="grid items-start gap-3 sm:grid-cols-2">
        {PERSONALITIES.map((p) => {
          const { label, note, icon: Icon } = PEOPLE_CARDS[p];
          const weight = draft.personalities[p];
          const setWeight = (w: 1 | 2 | 3 | undefined) => {
            const next = { ...draft.personalities };
            if (w) next[p] = w;
            else delete next[p];
            set({ personalities: next });
          };
          return (
            <div key={p} className={cn("paper-card border-2 transition-colors", weight ? "border-leaf" : "border-transparent")}>
              <label className="flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3 has-focus-visible:outline-3 has-focus-visible:outline-moss">
                <span className={cn("grid size-11 shrink-0 place-items-center rounded-full transition-colors", weight ? "bg-lime" : "bg-paper")}><Icon aria-hidden /></span>
                <span className="flex-1"><span className="block font-semibold leading-tight">{label}</span><span className="block text-ink-soft">{note}</span></span>
                <input type="checkbox" checked={!!weight} onChange={() => setWeight(weight ? undefined : 2)} className="size-6 accent-leaf" />
              </label>
              {weight && (
                <div role="radiogroup" aria-label={`How many are ${label.toLowerCase()}?`} className="grid grid-cols-3 gap-2 px-3 pb-3">
                  {([1, 2, 3] as const).map((w) => <Choice key={w} name={`w-${p}`} value={w} checked={weight === w} onChange={() => setWeight(w)} className="px-2">{WEIGHT_LABEL[w]}</Choice>)}
                </div>
              )}
            </div>
          );
        })}
      </Field>
      <EnergyFields value={draft} set={set} id="w" />
    </>
  );
}

function Review() {
  const { draft, go } = usePlanner();
  if (!draft.city) return null;
  const people = PERSONALITIES.filter((p) => draft.personalities[p]).map((p) => `${PEOPLE_CARDS[p].label} (${WEIGHT_LABEL[draft.personalities[p]!].toLowerCase()})`);
  return (
    <div className="paper-card grid divide-y-2 divide-rule px-5">
      <Row label="Who and where" onEdit={() => go(1)}>{draft.groupSize} people near {placeLabel(draft.city, draft.locality)}</Row>
      <Row label="The group" onEdit={() => go(2)}>{people.join(", ")}<br />{ENERGY_LABEL[draft.energy]}; {VIBE_LABEL[draft.vibe].toLowerCase()}</Row>
      <Row label="What you fancy" onEdit={() => go(3)}>{draft.want?.length ? draft.want.map((k) => ACTIVITIES[k].title).join(", ") : "Surprise us"}</Row>
      <Row label="The limits" onEdit={() => go(3)}>
        Up to {inr(draft.budgetPerPerson)} each, leaving {START_LABEL[draft.startsIn].toLowerCase()} for {draft.durationHours} hours<br />
        Within {draft.radiusKm} km; {draft.setting === "either" ? "indoor or outdoor" : SETTING_LABEL[draft.setting].toLowerCase()}
      </Row>
    </div>
  );
}
function Row({ label, onEdit, children }: { label: string; onEdit: () => void; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-4">
      <div><h2 className="mb-1 text-lg">{label}</h2><p>{children}</p></div>
      <Button variant="quiet" onClick={onEdit} aria-label={`Edit ${label.toLowerCase()}`}>Edit</Button>
    </div>
  );
}
