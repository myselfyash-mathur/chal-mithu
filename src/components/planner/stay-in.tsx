"use client";
import { Shuffle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Credits, TitleList } from "@/components/cards";
import { LinkButton } from "@/components/link-button";
import { PdfButton } from "@/components/pdf-button";
import { stayInContent } from "@/lib/pdf/content";
import { Button } from "@/components/ui/button";
import { Choice, Field } from "@/components/ui/choice";
import { ageCap, type StayInInput, type StayInResponse } from "@/lib/contracts/watch";
import { isCustomError, postStayIn } from "./api";
import { Loading, Message, Note } from "./status";

const COMPANY = { solo: "Just me", friends: "Friends", family: "Family" } as const;
const YOUNGEST = { under7: "Under 7", "7to12": "7 to 12", "13to15": "13 to 15", "16to17": "16 or 17", adult: "Everyone's 18+" } as const;
const MOOD = { comfort: "Comfort watch", laugh: "Make us laugh", thrill: "Edge of the seat", adventure: "Take us somewhere", romance: "In our feelings", learn: "Teach me something" } as const;
const TYPE = { either: "Either", movie: "Movie", series: "Series" } as const;
const LANGUAGE = { any: "Any", hi: "Hindi", en: "English", ta: "Tamil", te: "Telugu", ml: "Malayalam", ko: "Korean" } as const;
const NOTICE: Record<StayInResponse["notices"][number], string> = {
  our_picks: "These are our own picks, so there are no ratings to show. Check the age rating in your streaming app before you press play.",
  ratings_down: "The ratings service isn't responding right now.",
  topped_up: "Only a few new releases fit, so we've added some older favourites.",
  few_matches: "Not many titles fit all of that. Try another mood or “Any” language.",
};
/** Every question starts unanswered. */
type Form = Partial<StayInInput>;
const SAFE = { yes: "Keep it to 13+", no: "Anything for our ages" } as const;
const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];

export function StayIn() {
  const [form, setForm] = useState<Form>({});
  const [state, setState] = useState<{ s: "form" | "loading" | "error" } | { s: "ready"; data: StayInResponse }>({ s: "form" });
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [state]);

  const set = (p: Partial<Form>) => setForm((f) => ({ ...f, ...p }));
  const asksSafe = form.company === "family" && !!form.youngest && ageCap({ company: "family", youngest: form.youngest, familySafe: false }) > 13;
  const run = async (shuffle: number, era = form.era) => {
    const { company, youngest, mood, type, language } = form;
    if (!company || !youngest || !mood || !type || !language || (asksSafe && form.familySafe === undefined)) return;
    set({ shuffle, era });
    setState({ s: "loading" });
    try {
      setState({ s: "ready", data: await postStayIn({ company, youngest, mood, type, language, shuffle, era, familySafe: asksSafe ? form.familySafe : true }) });
    } catch (e) {
      setError(isCustomError(e) ? e.message : "Something went wrong. Try again.");
      setState({ s: "error" });
    }
  };

  if (state.s === "loading") return <Loading />;
  if (state.s === "error")
    return <Message heading={heading} title="We couldn't load that" body={error}><Button onClick={() => void run(form.shuffle ?? 0)}>Try again</Button><Button variant="outline" onClick={() => setState({ s: "form" })}>Change answers</Button></Message>;
  if (state.s === "ready") {
    const { data } = state;
    return (
      <div className="pb-6">
        <h1 ref={heading} tabIndex={-1} className="mb-4 text-4xl outline-none sm:text-5xl">Your night in</h1>
        {data.notices.map((n) => <Note key={n}>{NOTICE[n]}</Note>)}
        <section className="mt-6" aria-labelledby="watch">
            <h2 id="watch" className="text-3xl">Watch</h2>
            <p className="mt-1 mb-4">{data.ageCap === 18 ? "Picked for a room of adults." : data.ageCap === 0 ? "Only titles rated for all ages." : `Nothing rated above ${data.ageCap}+.`}</p>
            <fieldset className="mb-5">
              <legend className="sr-only">Which films and series?</legend>
              <div className="grid grid-cols-2 gap-2">
                {(["latest", "older"] as const).map((e) => <Choice key={e} name="era" value={e} checked={(form.era ?? "latest") === e} onChange={() => void run(0, e)}>{e === "latest" ? "Latest first" : "Older favourites"}</Choice>)}
              </div>
            </fieldset>
            <TitleList titles={data.titles} label="Watch" />
          </section>
        <section className="mt-10" aria-labelledby="do">
          <h2 id="do" className="mb-4 text-3xl">Or do something</h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {data.activities.map((a) => <li key={a.id} className="paper-card p-4"><h3 className="text-xl">{a.title}</h3><p className="mt-1">{a.blurb}</p></li>)}
          </ul>
        </section>
        <section className="mt-10 grain paper-card bg-marker p-5" aria-labelledby="eat">
          <h2 id="eat" className="text-3xl">Eat</h2>
          <p className="mt-2 font-display text-xl font-semibold">{data.snack.title}</p>
          <p>{data.snack.blurb}</p>
          <ul className="my-4 grid gap-2">
            {data.snack.items.map((s) => (
              <li key={s.name} className="grain flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[3px] bg-sheet p-3">
                <span className="hand text-lg font-bold">{s.name}</span>
                <span className="flex gap-2">{s.links.map((l) => <LinkButton key={l.label} link={l} about={s.name} />)}</span>
              </li>
            ))}
          </ul>
          <p className="mb-3">Each button opens a search on that site. Delivery depends on your area. Rather have a hot meal?</p>
          <LinkButton link={data.snack.link} about="a hot meal" variant="dark" />
        </section>
        <div className="mt-6"><PdfButton content={() => stayInContent(data, form.company === "solo" ? "just me" : `with ${form.company}`)} /></div>
        <Credits sources={data.attributions} />
        <Bar>
          <Button variant="outline" className="flex-1" onClick={() => setState({ s: "form" })}>Change answers</Button>
          <Button className="flex-1" onClick={() => void run(((form.shuffle ?? 0) + 1) % 50)}><Shuffle aria-hidden className="size-5" />Shuffle</Button>
        </Bar>
      </div>
    );
  }

  const blocked = !form.company ? "Say who's in to continue." : !form.youngest ? "Say how old the youngest person is. It decides what we suggest."
    : asksSafe && form.familySafe === undefined ? "Say what's OK for the family sofa." : !form.mood ? "Choose a mood." : !form.type ? "Choose movie, series or either." : !form.language ? "Choose a language, or Any." : null;
  return (
    <form className="pb-6" onSubmit={(e) => {
      e.preventDefault();
      if (!blocked) void run(0);
    }}>
      <h1 ref={heading} tabIndex={-1} className="mb-2 text-4xl outline-none sm:text-5xl">Staying in? Elite choice.</h1>
      <p className="mb-7 text-lg">Something to watch, something to do and something to eat.</p>
      <div className="grid gap-9">
        <Field legend="Who's in?" className="grid grid-cols-3">
          {keys(COMPANY).map((k) => <Choice key={k} name="company" value={k} checked={form.company === k} onChange={() => set({ company: k })} className="px-2">{COMPANY[k]}</Choice>)}
        </Field>
        <Field legend="How old is the youngest person watching?" hint="We only suggest titles rated for them.">
          {keys(YOUNGEST).map((k) => <Choice key={k} name="youngest" value={k} checked={form.youngest === k} onChange={() => set({ youngest: k })}>{YOUNGEST[k]}</Choice>)}
        </Field>
        {asksSafe && (
          <Field legend="What's OK for the family sofa?" hint="Everyone's older, so this one is up to you.">
            {keys(SAFE).map((k) => <Choice key={k} name="safe" value={k} checked={form.familySafe === (k === "yes")} onChange={() => set({ familySafe: k === "yes" })}>{SAFE[k]}</Choice>)}
          </Field>
        )}
        <Field legend="What's the mood?">
          {keys(MOOD).map((k) => <Choice key={k} name="mood" value={k} checked={form.mood === k} onChange={() => set({ mood: k })}>{MOOD[k]}</Choice>)}
        </Field>
        <Field legend="Movie or series?" className="grid grid-cols-3">
          {keys(TYPE).map((k) => <Choice key={k} name="type" value={k} checked={form.type === k} onChange={() => set({ type: k })}>{TYPE[k]}</Choice>)}
        </Field>
        <Field legend="Language">
          {keys(LANGUAGE).map((k) => <Choice key={k} name="language" value={k} checked={form.language === k} onChange={() => set({ language: k })}>{LANGUAGE[k]}</Choice>)}
        </Field>
      </div>
      <Bar help={blocked}><Button type="submit" className="flex-1" disabled={!!blocked} aria-describedby="bar-help">Plan our night in</Button></Bar>
    </form>
  );
}

function Bar({ children, help }: { children: React.ReactNode; help?: string | null }) {
  return (
    <div className="fixed inset-x-0 bottom-0 border-t-2 border-ink bg-sheet">
      <div className="mx-auto max-w-2xl px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p id="bar-help" role="status" className={help ? "mb-2 text-center text-ink-soft" : "sr-only"}>{help}</p>
        <div className="flex gap-3">{children}</div>
      </div>
    </div>
  );
}
