import { SpotList, TitleList } from "@/components/cards";
import { LinkButton } from "@/components/link-button";
import { routeLink } from "@/lib/security/links";
import { CRITERIA, type PlanItem, type PlanOption } from "@/lib/contracts/plan-response";
import type { Picks } from "@/lib/plans/pick";
import { clock, dayMonth } from "@/lib/format";
import { inr } from "@/lib/utils";
import { CRITERION_LABEL } from "./labels";

const range = (a: number, b: number) => (a === b ? inr(a) : `${a === 0 ? "Free" : inr(a)} to ${inr(b)}`);
const lower = (s: string) => s.replace(/^(?!North|South|Indian)./, (c) => c.toLowerCase());

/** No hooks, so it renders on the server for saved plans and in the browser for new ones. */
export function PlanCard({ option: o, picks, onPick }: { option: PlanOption; picks?: Picks; onPick?: (part: keyof Picks, i: number) => void }) {
  const t = o.travel;
  const mapOf = (i: PlanItem, n = 0) => i.spots[n]?.link.url ?? null;
  const first = mapOf(o.activity, picks?.activity), last = mapOf(o.food, picks?.food);
  const route = first && last ? routeLink(first, last) : null;
  const at = (i: PlanItem) => (i.venue ? <><p className="font-display text-xl font-semibold leading-snug">{i.venue.name}</p><p className="text-ink-soft">{i.title}</p></> : <p className="font-display text-xl font-semibold leading-snug">{i.title}</p>);
  return (
    <article>
      <div className="paper-card taped p-5 pt-8 sm:p-8 sm:pt-10">
        <h2 className="text-3xl sm:text-4xl">{o.activity.title}, then {lower(o.food.title)}</h2>
        <p className="mt-3 max-w-prose text-lg">{o.explanation.text}</p>

        <dl className="my-6 grid grid-cols-2 gap-3">
          <div className="rounded-[3px] bg-mint p-3 sm:p-4">
            <dt>Each person</dt>
            <dd className="font-display text-xl font-bold leading-tight sm:text-2xl">{range(o.costPerPerson.min, o.costPerPerson.max)}</dd>
            <dd>Estimate, before travel</dd>
          </div>
          <div className="rounded-[3px] bg-lime-soft p-3 sm:p-4">
            <dt>Getting there</dt>
            <dd className="font-display text-xl font-bold leading-tight sm:text-2xl">{t.minMinutes === t.maxMinutes ? `${t.maxMinutes} min` : `${t.minMinutes} to ${t.maxMinutes} min`}</dd>
            <dd>{t.basis === "live_traffic" ? "Driving, traffic now" : "Rough drive time"}</dd>
          </div>
        </dl>

        <p className="hand mb-4 text-xl font-bold">{dayMonth(o.schedule.leave)}</p>
        <div className="rail">
          <div className="rail-time">{clock(o.schedule.leave)}</div>
          <div className="rail-stop"><p className="font-display text-lg font-semibold">Leave</p></div>
          <div className="rail-time">{clock(o.schedule.activity)}</div>
          <div className="rail-stop">{at(o.activity)}</div>
          <div className="rail-time">{clock(o.schedule.food)}</div>
          <div className="rail-stop">{at(o.food)}</div>
          <div className="rail-time">{clock(o.schedule.end)}</div>
          <div className="rail-stop"><p className="font-display text-lg font-semibold">Home time</p></div>
        </div>
        {route && <div className="mt-6"><LinkButton link={{ label: "Open the full route", url: route }} about="the activity, then the food stop, in Google Maps" variant="dark" /></div>}
      </div>

      <Section item={o.activity} chosen={picks?.activity} onPick={onPick && ((i) => onPick("activity", i))} />
      <Section item={o.food} chosen={picks?.food} onPick={onPick && ((i) => onPick("food", i))} />
      {o.backup && <Section item={o.backup} backup />}

      <section className="mt-10" aria-label="Why this fits the group">
        <h3 className="mb-2 text-2xl">Why this fits your group</h3>
        <ul className="grid list-disc gap-1 pl-5 marker:text-beak">{o.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        <details className="mt-3">
          <summary className="inline-flex min-h-12 items-center font-medium underline underline-offset-4">See how it scored: {o.score} out of 100</summary>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-x-8">
            {CRITERIA.map((c) => (
              <div key={c}>
                <dt className="flex justify-between"><span>{CRITERION_LABEL[c]}</span><span className="tabular-nums">{Math.round(o.breakdown[c] * 100)}</span></dt>
                <dd><meter min={0} max={1} value={o.breakdown[c]} aria-label={CRITERION_LABEL[c]}>{Math.round(o.breakdown[c] * 100)}</meter></dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-ink-soft">These are the activity&apos;s scores. The total also counts the food choice.</p>
        </details>
      </section>
    </article>
  );
}

/** What's worth knowing about one stop, on our page, with the partner links after it. */
function Section({ item, backup = false, chosen, onPick }: { item: PlanItem; backup?: boolean; chosen?: number; onPick?: (i: number) => void }) {
  const { spots, titles } = item;
  const heading = `${backup ? "Plan B: " : ""}${backup ? lower(item.title) : item.title}`;
  // Each place card already has its own Maps link.
  const links = spots.length ? item.links.filter((l) => l.label !== "Open in Maps") : item.links;
  return (
    <section className="mt-10" aria-label={backup ? "Backup option" : item.title}>
      <h3 className="text-2xl sm:text-3xl">{heading}</h3>
      <p className="mt-1">{item.blurb} Usually {lower(range(item.cost.min, item.cost.max))} each.</p>
      {titles.length > 0 && <><h4 className="mt-4 mb-2 font-display text-lg font-semibold">In Indian cinemas now</h4><TitleList titles={titles} label="In Indian cinemas now" showLinks={false} /></>}
      {spots.length > 0 && <><h4 className="mt-4 mb-2 font-display text-lg font-semibold">{spots.some((s) => s.rating !== null) ? "Best rated near you" : "Near you"}</h4><SpotList chosen={chosen} onPick={onPick} spots={spots} show={backup ? 1 : 3} label={`Places for ${lower(item.title)}`} /></>}
      {item.availability.status === "check_partner" && <p className="mt-3 font-medium text-moss">Check availability on the partner site</p>}
      {links.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{links.map((l, i) => <LinkButton key={l.label} link={l} about={item.title} variant={i === 0 && !backup && !spots.length ? "dark" : "outline"} />)}</div>}
    </section>
  );
}
