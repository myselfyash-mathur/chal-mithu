"use client";
import { Bookmark, ListFilter, MapPin, Shuffle, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Credits } from "@/components/cards";
import { Button, buttonVariants } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import type { ActivityKind, FoodKind } from "@/lib/contracts/enums";
import type { PlanResponse } from "@/lib/contracts/plan-response";
import { isCustomError, savePlan } from "./api";
import { PdfButton } from "@/components/pdf-button";
import { placeLabel } from "@/lib/catalog/cities";
import { outingContent, type PdfContent } from "@/lib/pdf/content";
import { FIRST, withPicks, type Picks } from "@/lib/plans/pick";
import { EnergyFields, LimitFields, PlaceFields, WantFields } from "./fields";
import { Loading, Message, Note } from "./status";
import { PlanCard } from "./plan-card";
import { NO_FILTERS, SideMenu } from "./side-menu";
import { startLabel } from "./labels";
import { missing, usePlanner, type Draft, type MenuPick } from "./store";

const NOTICE: Record<PlanResponse["notices"][number], string> = {
  ideas_only: "These are ideas, not live listings. Use the buttons to find a place and check it's open.",
  provider_down: "One of our data sources isn't responding, so some live details are missing. The links still work.",
  closed_swapped: "We skipped places that are closed right now.",
  shuffle_looped: "You've seen everything that fits, so we've started again from the top.",
  want_no_fit: "What you picked doesn't work with this time, budget or group size, so here's what does.",
  no_match: "",
};

export function Results() {
  const { status, result, error, selected, select, shuffle, startOver, generate, leaveAt, choose, pick, swapping, swapError, top } = usePlanner();
  const [browsing, setBrowsing] = useState(false);
  const [filters, setFilters] = useState(NO_FILTERS);
  const plan = useRef<HTMLDivElement>(null);
  const madeFor = usePlanner((s) => s.madeFor);
  const [refining, setRefining] = useState(false);
  const [picked, setPicked] = useState<{ key: string; picks: Picks }>({ key: "", picks: FIRST });
  const heading = useRef<HTMLHeadingElement>(null);
  // A new set of plans starts at its heading. Swapping from the side menu keeps focus where it was.
  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [status, top]);
  useEffect(() => {
    if (result && result !== top) plan.current?.scrollIntoView({ block: "start" });
  }, [result, top]);

  const sheet = <Sheet open={refining} onClose={() => setRefining(false)} title="Change the plan"><Refine onDone={() => setRefining(false)} /></Sheet>;
  if (status === "loading") return <Loading />;
  if (status === "error" || !result)
    return (
      <Message heading={heading} title="We couldn't make a plan" body={error?.message ?? "Something went wrong. Try again."}>
        <Button onClick={() => void generate()}>Try again</Button>
        <Button variant="outline" onClick={() => setRefining(true)}>Refine</Button>{sheet}
      </Message>
    );
  if (result.options.length === 0 && result.later.length > 0)
    return (
      <Message heading={heading} title="Most places are shut at this hour" body="Your answers are fine, it's just the time. Plan for when things open, or make a night of it at home.">
        {result.later.map((s, i) => <Button key={s} variant={i === 0 ? undefined : "outline"} onClick={() => void leaveAt(s)}>{startLabel(s)}</Button>)}
        <Link href="/stay-in" className={buttonVariants({ variant: "outline" })}>Stay in instead</Link>
        <Button variant="quiet" onClick={() => setRefining(true)}>Edit answers</Button>{sheet}
      </Message>
    );
  if (result.options.length === 0)
    return (
      <Message heading={heading} title="Nothing fits all of that" body="More time, a bigger budget or “either” for indoor and outdoor usually opens things up.">
        <Button onClick={() => setRefining(true)}>Refine the plan</Button>
        <Button variant="outline" onClick={startOver}>Start over</Button>{sheet}
      </Message>
    );

  const base = result.options[Math.min(selected, result.options.length - 1)]!;
  const key = `${result.planId}-${base.id}`;
  const picks = picked.key === key ? picked.picks : FIRST;
  const option = withPicks(base, picks);
  const place = madeFor?.city ? placeLabel(madeFor.city, madeFor.locality) : "";
  const swap = (p: MenuPick) => {
    setBrowsing(false);
    void choose(p);
  };
  const current = { activity: base.activity.kind as ActivityKind, food: base.food.kind as FoodKind };
  const menu = (id: string) => (
    <SideMenu id={id} choices={result.choices} current={current} picked={!!(pick.activity || pick.food)} busy={swapping} budget={madeFor?.budgetPerPerson ?? 0} filters={filters} setFilters={setFilters}
      onActivity={(activity) => swap({ activity, ...(pick.food && result.choices.find((c) => c.kind === activity)?.foods.includes(pick.food) ? { food: pick.food } : {}) })}
      onFood={(food) => swap({ activity: current.activity, food })} onReset={() => swap({})} onEdit={() => (setBrowsing(false), setRefining(true))} />
  );
  return (
    <div className="lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-10">
    <aside aria-label="More options" className="sticky top-4 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto border-r-2 border-dashed border-rule py-1 pr-5 pl-1 lg:block">
      <h2 className="mb-5 text-2xl">More options</h2>
      {menu("side")}
    </aside>
    <div className="mx-auto w-full max-w-2xl pb-6">
      <h1 ref={heading} tabIndex={-1} className="mb-4 text-4xl outline-none sm:text-5xl">Here&apos;s the move</h1>
      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="hand text-xl">{madeFor?.groupSize} people near {place.replace("your location", "you")}</p>
        <Button variant="outline" onClick={() => setRefining(true)}><MapPin aria-hidden className="size-5" />Change city or area</Button>
      </div>
      {result.notices.filter((n) => NOTICE[n]).map((n) => <Note key={n}>{NOTICE[n]}</Note>)}
      {result.options.length > 1 && (
        <fieldset className="my-5">
          <legend className="mb-2 font-medium">Your top {result.options.length}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {result.options.map((o, i) => <Choice key={o.id} name="option" value={i} checked={i === selected} onChange={() => select(i)}>{o.activity.title}{result.options.some((x) => x !== o && x.activity.kind === o.activity.kind) ? `, ${o.food.title.toLowerCase()}` : ""}</Choice>)}
          </div>
        </fieldset>
      )}
      <div ref={plan} aria-busy={swapping} className={swapping ? "scroll-mt-8 opacity-50 transition-opacity" : "scroll-mt-8 transition-opacity"}>
      <p role="status" className={swapError ? "mb-5 border-l-4 border-beak pl-3 font-medium" : "sr-only"}>{swapError ?? (swapping ? "Swapping the plan…" : pick.activity || pick.food ? `Now showing ${base.activity.title}, then ${base.food.title}` : "")}</p>
      <PlanCard option={option} picks={picks} onPick={(part, i) => setPicked({ key, picks: { ...picks, [part]: i } })} />
      </div>
      <SaveRow key={key} pdf={() => outingContent(option, picks, place, madeFor?.groupSize ?? 2)} planId={result.planId} optionId={option.id} canSave={result.canSave} onRestart={startOver} />
      <Credits sources={result.attributions} />

      <div className="fixed inset-x-0 bottom-0 border-t-2 border-ink bg-sheet">
        <div className="mx-auto flex max-w-2xl gap-3 lg:max-w-5xl lg:justify-end px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button variant="outline" className="flex-1 px-2 whitespace-nowrap lg:hidden" onClick={() => setBrowsing(true)}><ListFilter aria-hidden className="hidden size-5 sm:block" />More options ({result.choices.length})</Button>
          <Button variant="outline" className="hidden lg:inline-flex" onClick={() => setRefining(true)}><SlidersHorizontal aria-hidden className="size-5" />Refine</Button>
          <Button className="flex-1 lg:flex-none lg:px-10" onClick={() => void shuffle()}><Shuffle aria-hidden className="size-5" />Shuffle</Button>
        </div>
      </div>
      {sheet}
      <Sheet open={browsing} onClose={() => setBrowsing(false)} title="More options" side className="lg:hidden"><div className="overflow-y-auto px-5 pt-2 pb-8">{menu("drawer")}</div></Sheet>
    </div>
    </div>
  );
}

function SaveRow({ planId, optionId, canSave, onRestart, pdf }: { pdf: () => PdfContent; planId: string; optionId: string; canSave: boolean; onRestart: () => void }) {
  const [state, setState] = useState<{ s: "idle" | "saving" | "saved" | "error"; msg?: string }>({ s: "idle" });
  return (
    <div className="mt-6 flex flex-wrap items-center gap-2">
      <PdfButton content={pdf} />
      {canSave && state.s !== "saved" && (
        <Button variant="outline" disabled={state.s === "saving"} onClick={async () => {
          setState({ s: "saving" });
          try {
            await savePlan(planId, optionId);
            setState({ s: "saved" });
          } catch (e) {
            setState({ s: "error", msg: isCustomError(e) ? e.message : "The plan wasn't saved. Try again." });
          }
        }}><Bookmark aria-hidden className="size-5" />Save plan</Button>
      )}
      <Button variant="quiet" onClick={onRestart}>Start over</Button>
      <p role="status" className="w-full">{state.s === "saved" ? <>Plan saved. <Link href="/saved" className="underline underline-offset-4">See saved plans</Link></> : state.msg}</p>
    </div>
  );
}

function Refine({ onDone }: { onDone: () => void }) {
  const { draft, set, generate } = usePlanner();
  const [local, setLocal] = useState<Draft>(draft);
  const patch = (p: Partial<Draft>) => setLocal((d) => ({ ...d, ...p }));
  const blocked = missing(local, 4);
  return (
    <form className="flex min-h-0 flex-col" onSubmit={(e) => {
      e.preventDefault();
      if (blocked) return;
      set(local);
      onDone();
      void generate();
    }}>
      <div className="grid gap-7 overflow-y-auto px-5 pt-2 pb-6 sm:px-7">
      <PlaceFields value={local} set={patch} id="r" />
      <WantFields value={local} set={patch} id="r" />
      <LimitFields value={local} set={patch} id="r" />
      <EnergyFields value={local} set={patch} id="r" />
      </div>
      <div className="border-t-2 border-rule bg-sheet px-5 py-3 sm:px-7">
        {blocked && <p role="status" className="mb-2 text-center text-ink-soft">{blocked}</p>}
        <Button type="submit" className="w-full" disabled={!!blocked}>Update the plan</Button>
      </div>
    </form>
  );
}
