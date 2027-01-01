import { Star } from "lucide-react";
import type { Spot } from "@/lib/contracts/plan-response";
import type { Title } from "@/lib/contracts/watch";
import { cn } from "@/lib/utils";
import { LinkButton } from "./link-button";

const people = (n: number) => new Intl.NumberFormat("en-IN").format(n);

function Rating({ value, outOf, count, noun, fresh }: { value: number | null; outOf: 5 | 10; count: number | null; noun: string; fresh: boolean }) {
  if (value === null && !fresh) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {value !== null && count !== 0 && (
        <span className="sticker -rotate-3 bg-marker"><Star aria-hidden className="size-4 fill-ink" />{value.toFixed(1)}<span className="sr-only"> out of {outOf}</span></span>
      )}
      {fresh && <span className="sticker rotate-2 bg-mint">New</span>}
      <span className="text-ink-soft">{count ? `${people(count)} ${count === 1 ? noun : `${noun}s`}` : `No ${noun}s yet`}</span>
    </p>
  );
}

const PRICE = ["Free", "Cheap", "Mid-range", "Pricey", "Very pricey"];

export function SpotList({ spots, label, show = 3, chosen = 0, onPick }: { spots: Spot[]; label: string; show?: number; chosen?: number; onPick?: (i: number) => void }) {
  const card = (s: Spot, i: number) => (
    <li key={`${s.name}-${i}`} className="paper-card p-4">
      <div className="flex gap-3">
        <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink font-display text-lg font-bold", i === chosen && onPick ? "bg-marker" : i === 0 ? "bg-lime" : "bg-sheet")}>{i + 1}</span>
        <div className="min-w-0 flex-1">
          <h4 className="font-display text-xl font-semibold leading-snug break-words"><span className="sr-only">Number {i + 1}: </span>{s.name}</h4>
          <div className="mt-1"><Rating value={s.rating} outOf={5} count={s.reviews} noun="review" fresh={s.isNew} /></div>
          <p className="mt-2">{[s.priceLevel === null ? null : PRICE[s.priceLevel], s.distanceKm === null ? null : `${s.distanceKm} km away`].filter(Boolean).join(", ")}</p>
          {s.address && <p className="text-ink-soft break-words">{s.address}</p>}
          <p className="mt-1 font-medium text-moss">{s.openNow === true ? "Listed as open now" : s.openNow === false ? "Listed as closed now" : "Opening hours not listed"}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {onPick && <button type="button" aria-pressed={i === chosen} onClick={() => onPick(i)} className="drawn min-h-12 border-2 border-ink px-4 py-2 font-semibold hover:bg-lime-soft aria-pressed:bg-marker">{i === chosen ? "In your plan" : "Pick this one"}<span className="sr-only">: {s.name}</span></button>}
            <LinkButton link={s.link} about={s.name} />
          </div>
        </div>
      </div>
    </li>
  );
  return (
    <>
      <ol className="grid gap-3" aria-label={label}>{spots.slice(0, show).map(card)}</ol>
      {spots.length > show && (
        <details className="mt-3">
          <summary className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">Show {spots.length - show} more</summary>
          <ol start={show + 1} className="mt-2 grid gap-3" aria-label={`${label}, continued`}>{spots.slice(show).map((s, i) => card(s, i + show))}</ol>
        </details>
      )}
    </>
  );
}

const length = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);
const month = (d: string) => new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d));
const TILE = ["bg-lime", "bg-marker", "bg-mint", "bg-fern", "bg-lime-soft"];

export function TitleList({ titles, label, showLinks = true }: { titles: Title[]; label: string; showLinks?: boolean }) {
  return (
    <ol className="grid gap-3" aria-label={label}>
      {titles.map((t, i) => (
        <li key={t.id} className="paper-card flex gap-4 p-4">
          {t.poster ? (
            // Served from our own origin; next/image would add inline styles the CSP blocks.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/poster/${t.poster}`} alt="" width={96} height={144} loading="lazy" className="h-36 w-24 shrink-0 rounded-[3px] border border-ink bg-paper object-cover" />
          ) : (
            <span aria-hidden className={cn("grid h-36 w-24 shrink-0 place-items-center rounded-[3px] border border-ink font-display text-5xl font-extrabold", TILE[i % TILE.length])}>{Array.from(t.name)[0]}</span>
          )}
          <div className="min-w-0 flex-1">
            <h4 className="font-display text-xl font-semibold leading-snug break-words">{t.name}</h4>
            <p className="text-ink-soft">{[t.type === "movie" ? "Movie" : "Series", t.released ? month(t.released) : t.year, t.runtime ? `${length(t.runtime)}${t.type === "series" ? " an episode" : ""}` : null].filter(Boolean).join(", ")}</p>
            <div className="mt-2"><Rating value={t.rating} outOf={10} count={t.votes} noun="rating" fresh={t.isNew} /></div>
            <p className="mt-2 font-medium text-moss">{t.minAge === null ? "No age certificate listed" : t.minAge === 0 ? "Fine for all ages" : `Ages ${t.minAge} and up`}{t.certificate ? `, rated ${t.certificate}` : ""}</p>
            {t.overview && <p className="mt-1">{t.overview}</p>}
            {t.streamingOn.length > 0 && <p className="mt-1 text-ink-soft">On {t.streamingOn.join(", ")}</p>}
            {showLinks && t.link && <div className="mt-3"><LinkButton link={t.link} about={t.name} /></div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

const OUT = { target: "_blank", rel: "noopener noreferrer", className: "underline underline-offset-4" } as const;

/**
 * TMDB's own logo file, unaltered: their rules forbid recolouring, stretching or rotating it,
 * and ask for it to be less prominent than the app's own logo.
 */
export function TmdbCredit() {
  return (
    <div className="paper-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer" className="shrink-0 self-start sm:self-center"><img src="/brand/tmdb.svg" alt="TMDB, opens in a new tab" width={84} height={36} className="h-9 w-auto" /></a>
      <div>
        <p className="font-semibold">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        <p className="mt-1 text-ink-soft">Film and series details, ratings, posters and age certificates come from <a href="https://www.themoviedb.org" {...OUT}>TMDB</a>. Where to stream them comes from <a href="https://www.justwatch.com/in" {...OUT}>JustWatch</a>.</p>
      </div>
    </div>
  );
}

export function Credits({ sources }: { sources: readonly ("google" | "geoapify" | "tmdb")[] }) {
  return (
    <div className="mt-6 grid gap-3 text-ink-soft">
      {sources.includes("google") && <p>Ratings, reviews and hours from <span translate="no">Google Maps</span>. We rank by rating and number of reviews, then distance.</p>}
      {sources.includes("geoapify") && <p>Places powered by <a href="https://www.geoapify.com/" {...OUT}>Geoapify</a>, © <a href="https://www.openstreetmap.org/copyright" {...OUT}>OpenStreetMap contributors</a>. Nearest first.</p>}
      {sources.includes("tmdb") && <div className="text-ink"><TmdbCredit /></div>}
    </div>
  );
}
