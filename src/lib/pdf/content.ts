import type { PlanLink } from "@/lib/contracts/link";
import type { PlanItem, PlanOption, Spot } from "@/lib/contracts/plan-response";
import type { StayInResponse } from "@/lib/contracts/watch";
import { clock, dayMonth } from "@/lib/format";
import type { Picks } from "@/lib/plans/pick";

export type PdfRow = { time?: string; title: string; lines: string[]; links: { label: string; url: string }[] };
export type PdfContent = { fileName: string; title: string; subtitle: string; facts: { label: string; value: string }[]; rows: PdfRow[]; extras: { heading: string; rows: PdfRow[] }[]; notes: string[] };

const money = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;
const range = (a: number, b: number) => (a === b ? money(a) : `${a === 0 ? "Free" : money(a)} to ${money(b)}`);
const day = (iso: string) => new Date(new Date(iso).getTime() + 330 * 60_000).toISOString().slice(0, 10);

/**
 * Google does not allow its place names, ratings or addresses to be exported, and Swiggy's
 * terms are not public. A PDF is an export, so for both it carries the kind of place and a
 * link that opens the exact one. OpenStreetMap names may be printed, with credit.
 */
function stop(item: PlanItem, spot: Spot | undefined, time?: string): PdfRow {
  const printable = item.venue && (item.venue.provider === "geoapify" || item.venue.provider === "demo");
  const links: PlanLink[] = [...(spot ? [spot.link] : []), ...item.links.filter((l) => !spot || l.label !== spot.link.label)].filter((l) => printable || item.venue?.provider !== "swiggy" || l.label !== "Open in Maps");
  return {
    time, title: printable ? item.venue!.name : item.title,
    lines: [`${printable ? `${item.title}. ` : ""}${item.blurb}`, `Usually ${range(item.cost.min, item.cost.max).replace(/^Free/, "free")} each`],
    links: links.slice(0, 2).map((l) => ({ label: spot && !printable && l === spot.link ? "Open the place you picked in Maps" : l.label, url: l.url })),
  };
}

export function outingContent(o: PlanOption, picks: Picks, place: string, people: number): PdfContent {
  const at = (i: PlanItem, n: number) => i.spots[n];
  const osm = [o.activity, o.food, ...(o.backup ? [o.backup] : [])].some((i) => i.venue?.provider === "geoapify");
  return {
    fileName: `chal-mitthu-plan-${day(o.schedule.leave)}.pdf`,
    title: `${o.activity.title}, then ${/^(North|South) /.test(o.food.title) ? o.food.title : o.food.title.toLowerCase()}`, subtitle: `${dayMonth(o.schedule.leave)}, near ${place}`,
    facts: [
      { label: "Who", value: `${people} people` },
      { label: "Each person", value: range(o.costPerPerson.min, o.costPerPerson.max) },
      { label: "Travel each way", value: o.travel.minMinutes === o.travel.maxMinutes ? `${o.travel.maxMinutes} min` : `${o.travel.minMinutes} to ${o.travel.maxMinutes} min` },
    ],
    rows: [
      { time: clock(o.schedule.leave), title: "Leave", lines: [], links: [] },
      stop(o.activity, at(o.activity, picks.activity), clock(o.schedule.activity)),
      stop(o.food, at(o.food, picks.food), clock(o.schedule.food)),
      { time: clock(o.schedule.end), title: "Home time", lines: [], links: [] },
    ],
    extras: o.backup ? [{ heading: "Plan B", rows: [stop(o.backup, at(o.backup, 0))] }] : [],
    notes: ["Costs and times are estimates. Check opening hours and availability before you leave. Nothing has been booked.", ...(osm ? ["Place data: Geoapify, (c) OpenStreetMap contributors."] : [])],
  };
}

export function stayInContent(d: StayInResponse, who: string): PdfContent {
  return {
    fileName: `chal-mitthu-night-in-${day(d.generatedAt)}.pdf`, title: "Your night in", subtitle: `${dayMonth(d.generatedAt)}, ${who}`,
    facts: [{ label: "Watching", value: d.ageCap === 18 ? "Everyone's 18+" : d.ageCap === 0 ? "All ages" : `Nothing above ${d.ageCap}+` }, { label: "Eating", value: d.snack.title }, { label: "Snacks", value: d.snack.items.map((s) => s.name).join(", ") }],
    rows: [],
    extras: [
      { heading: "Watch", rows: d.titles.map((t) => ({
        title: `${t.name}${t.year ? ` (${t.year})` : ""}`,
        lines: [[t.type === "movie" ? "Movie" : "Series", t.rating !== null && t.votes ? `${t.rating.toFixed(1)} out of 10` : null, t.minAge === null ? "no age certificate listed" : t.minAge === 0 ? "all ages" : `ages ${t.minAge} and up`].filter(Boolean).join(", "), t.overview, t.streamingOn.length ? `On ${t.streamingOn.join(", ")}` : ""].filter(Boolean),
        links: t.link ? [{ label: t.link.label, url: t.link.url }] : [],
      })) },
      { heading: "Or do something", rows: [{ title: d.activities.map((a) => a.title).join(", "), lines: d.activities.map((a) => `${a.title}: ${a.blurb}`), links: [] }] },
    ],
    notes: ["Check the age rating in your streaming app before you press play.", ...(d.attributions.includes("tmdb") ? ["This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming information from JustWatch."] : [])],
  };
}
