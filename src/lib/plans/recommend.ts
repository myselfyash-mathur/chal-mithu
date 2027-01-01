import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { startOf } from "@/lib/catalog/cities";
import { getKind, isFoodKind, visitMinutes } from "@/lib/catalog/kinds";
import { isLater, LATER_STARTS, type Kind } from "@/lib/contracts/enums";
import type { PlanRequest } from "@/lib/contracts/plan-request";
import { PlanOptionSchema, PlanResponseSchema, type PlanItem, type PlanOption, type PlanResponse } from "@/lib/contracts/plan-response";
import type { ActivityProvider, ActivityResult } from "@/lib/contracts/provider";
import { addMinutes, driveEstimate, leaveAt, typicalKm } from "@/lib/engine/clock";
import { choicesFor, compose, HOP_MINUTES, planMinutes, type Draft } from "@/lib/engine/compose";
import { isNew, PLACE_RULE, topRated } from "@/lib/engine/rank";
import { reasonsFor } from "@/lib/engine/reasons";
import { templateExplanation, type Explainer } from "@/lib/llm/explain";
import { distanceKm } from "@/lib/providers/geo";
import type { Providers } from "@/lib/providers/registry";
import { reportInjection } from "@/lib/security/injection";
import type { Kv } from "@/lib/store/kv";
import type { Title } from "@/lib/contracts/watch";
import { linksFor, mapsFor } from "./links-for";

export type Deps = { providers: Providers; kv: Kv; explainer: Explainer | null; now: () => Date; requestId: string; canSave: boolean };
/** Ranked, best first. The first one is the plan's venue. */
type Venues = Map<Kind, ActivityResult[]>;
const top = (v: Venues, k: Kind) => v.get(k)?.[0] ?? null;
type Core = Pick<PlanResponse, "options" | "choices" | "later" | "notices" | "attributions">;

export async function recommend(r: PlanRequest, deps: Deps): Promise<PlanResponse> {
  const now = deps.now();
  const bucket = Math.floor(now.getTime() / 300_000);
  // Adding or removing a data source must not serve answers made without it.
  const sources = [...deps.providers.activityVenues, ...deps.providers.foodVenues].map((p): string => p.id).concat(deps.providers.tmdb.canSearch ? ["tmdb"] : []);
  const cacheKey = `rec3:${createHash("sha256").update(JSON.stringify([r, bucket, sources])).digest("hex")}`;
  const envelope = (core: Core) =>
    PlanResponseSchema.parse({ ...core, planId: randomUUID(), generatedAt: now.toISOString(), canSave: deps.canSave });

  const hit = await deps.kv.get(cacheKey);
  if (hit) return envelope(JSON.parse(hit) as Core);

  const { core, cacheable } = await plan(r, deps, now);
  const response = envelope(core);
  if (cacheable) await deps.kv.set(cacheKey, JSON.stringify(core), 300);
  return response;
}

async function plan(r: PlanRequest, deps: Deps, now: Date): Promise<{ core: Core; cacheable: boolean }> {
  const { providers: p } = deps;
  const center = startOf(r);
  const venues: Venues = new Map();
  const closed = new Set<Kind>();
  let failed = false;
  let uncacheable = false;

  let { drafts, looped, wantMissed } = compose(r, now);

  const lookUp = async (kinds: Kind[]) => {
    await Promise.all([...new Set(kinds)].filter((k) => !venues.has(k)).map(async (kind) => {
      const sources = isFoodKind(kind) ? p.foodVenues : p.activityVenues;
      const found = await findVenues(kind, sources);
      const usable = found.filter((v) => !v.location || distanceKm(center, v.location) <= r.radiusKm);
      // "Closed now" only rules a venue out when the group is leaving now.
      const candidates = r.startsIn === "now" ? usable.filter((v) => v.openNow !== false) : usable;
      if (usable.length > 0 && candidates.length === 0) closed.add(kind);
      venues.set(kind, rankVenues(candidates, center));
    }));
  };
  const findVenues = async (kind: Kind, sources: ActivityProvider[]): Promise<ActivityResult[]> => {
    for (const source of sources) {
      const key = `venues:${source.id}:${r.city}:${center.lat},${center.lng}:${r.radiusKm}:${kind}`;
      if (source.cacheable) {
        const cached = await deps.kv.get(key);
        if (cached) return JSON.parse(cached) as ActivityResult[];
      } else uncacheable = true;
      const res = await p.guard.run(source.id, deps.requestId, (signal) =>
        source.search({ city: r.city, center, radiusKm: r.radiusKm, kind, searchText: getKind(kind).searchText }, signal));
      if (!res.ok) {
        uncacheable = true; // do not keep a degraded answer
        if (res.reason !== "skipped") failed = true;
        continue;
      }
      // "Open now" says nothing about tomorrow.
      if (isLater(r.startsIn)) for (const v of res.value) v.openNow = null;
      // A listing title that reads like an attack is not one we want to show.
      const clean = res.value.filter((v) => !reportInjection("venue_name", v.name, deps.requestId));
      if (source.cacheable) await deps.kv.set(key, JSON.stringify(clean), 86_400);
      if (clean.length) return clean;
    }
    return [];
  };

  const kindsOf = (ds: Draft[]) => ds.flatMap((d) => [d.activity.kind, d.food.kind]);
  if (p.activityVenues.length || p.foodVenues.length) {
    await lookUp(kindsOf(drafts));
    if (closed.size) {
      ({ drafts, looped, wantMissed } = compose(r, now, closed));
      await lookUp(kindsOf(drafts));
      // One swap is enough. Drop anything still closed rather than looping.
      drafts = drafts.filter((d) => !closed.has(d.activity.kind) && !closed.has(d.food.kind));
    }
  }

  // A real venue may be further than the plan assumed. If it no longer fits the time, drop that venue.
  for (const d of drafts) {
    const left = r.durationHours * 60 - planMinutes(d.activity.kind, d.food.kind, r.durationHours);
    venues.set(d.activity.kind, (venues.get(d.activity.kind) ?? []).filter((v) => !v.location || slowDrive(distanceKm(center, v.location)) <= left));
  }

  // Films for a cinema plan, so nobody has to leave the page to see what's on.
  let films: Title[] = [];
  if (p.tmdb.canSearch && drafts.some((d) => d.activity.kind === "movie" || d.backup?.kind === "movie")) {
    const res = await p.guard.run("tmdb", deps.requestId, (signal) => p.tmdb.inCinemas(r.city, signal));
    if (res.ok) films = res.value;
    else failed = uncacheable = true;
  }

  const [travel, explanations] = await Promise.all([
    Promise.all(drafts.map((d) => travelFor(top(venues, d.activity.kind)))),
    explain(drafts),
  ]);
  async function travelFor(v: ActivityResult | null): Promise<PlanOption["travel"]> {
    if (v?.location && p.travel && r.startsIn === "now") {
      const to = v.location, travel = p.travel;
      const live = await p.guard.run(travel.id, deps.requestId, (s) => travel.driveMinutes(center, to, s));
      if (live.ok) return { minMinutes: live.value, maxMinutes: live.value, basis: "live_traffic" };
      failed = true;
    }
    const km = v?.location ? distanceKm(center, v.location) : null;
    return km === null
      ? { minMinutes: driveEstimate(1), maxMinutes: driveEstimate(typicalKm(r)), basis: "estimate" }
      : { minMinutes: driveEstimate(km), maxMinutes: slowDrive(km), basis: "estimate" };
  }
  async function explain(ds: Draft[]) {
    if (!deps.explainer || ds.length === 0) return [];
    // An explanation is a nicety: failure falls back silently to the template.
    const res = await p.guard.run("llm", deps.requestId, (s) => deps.explainer!.explain(ds, r, s));
    return res.ok ? res.value : [];
  }

  const options = drafts.map((d, i) => toOption(d, travel[i]!, explanations[i] ?? null, venues, films, r, p, now));
  const items = options.flatMap((o) => [o.activity, o.food, ...(o.backup ? [o.backup] : [])]);
  const sources = new Set(items.flatMap((x) => x.spots.map((y) => y.provider)));
  const notices: PlanResponse["notices"] = [];
  if (options.length === 0) notices.push("no_match");
  else if (sources.size === 0) notices.push("ideas_only");
  if (failed) notices.push("provider_down");
  if (closed.size) notices.push("closed_swapped");
  if (wantMissed) notices.push("want_no_fit");
  if (looped) notices.push("shuffle_looped");
  return {
    core: { options, choices: choicesFor(r, now, closed), later: options.length ? [] : LATER_STARTS.filter((startsIn) => startsIn !== r.startsIn && choicesFor({ ...r, startsIn }, now).length > 0), notices, attributions: [...(["google", "geoapify"] as const).filter((id) => sources.has(id)), ...(items.some((x) => x.titles.length) ? (["tmdb"] as const) : [])] },
    cacheable: !uncacheable,
  };
}

const slowDrive = (km: number) => Math.round(driveEstimate(km) * 1.4);

/** Rating and review count first; distance and "open now" settle close calls. */
function rankVenues(vs: ActivityResult[], from: { lat: number; lng: number }): ActivityResult[] {
  const rated = vs.map((v) => ({ v, rating: v.rating, votes: v.reviews }));
  const nudge = ({ v }: (typeof rated)[number]) => (v.openNow === true ? 0.1 : 0) - (v.location ? distanceKm(from, v.location) * 0.03 : 0.1);
  // Newcomers keep the source's own order, which is relevance.
  return topRated(rated, PLACE_RULE, 5, (_, i) => -i, nudge).map((x) => x.v);
}

function toOption(d: Draft, travel: PlanOption["travel"], llm: string | null, venues: Venues, films: Title[], r: PlanRequest, p: Providers, now: Date): PlanOption {
  const center = startOf(r);
  const item = (kind: Kind): PlanItem => {
    const def = getKind(kind);
    const ranked = venues.get(kind) ?? [];
    const v = ranked[0] ?? null;
    const each = v?.costForTwo ? Math.round(v.costForTwo / 2) : null;
    return {
      kind, title: def.title, blurb: def.blurb,
      venue: v ? { name: v.name, provider: v.provider } : null,
      cost: each ? { min: each, max: each } : { min: def.cost[0], max: def.cost[1] },
      availability: v?.openNow === true ? { status: "open_now", checkedAt: now.toISOString(), source: v.provider } : { status: "check_partner" },
      links: linksFor(kind, r, v, p),
      spots: ranked.map((s) => ({
        name: s.name, provider: s.provider, rating: s.rating, reviews: s.reviews, isNew: isNew({ rating: s.rating, votes: s.reviews }, PLACE_RULE),
        priceLevel: s.priceLevel, address: s.address, openNow: s.openNow, link: mapsFor(kind, r, s),
        distanceKm: s.location ? Math.round(distanceKm(center, s.location) * 10) / 10 : null,
      })),
      titles: kind === "movie" ? films : [],
    };
  };
  const activity = item(d.activity.kind), food = item(d.food.kind);
  const costPerPerson = { min: activity.cost.min + food.cost.min, max: activity.cost.max + food.cost.max };
  const leave = leaveAt(now, r.startsIn);
  const start = addMinutes(leave, travel.maxMinutes);
  const eat = addMinutes(start, visitMinutes(getKind(d.activity.kind), r.durationHours) + HOP_MINUTES);
  return PlanOptionSchema.parse({
    id: `${d.activity.kind}-${d.food.kind}`,
    score: Math.round(Math.min(1, Math.max(0, d.score)) * 100),
    breakdown: d.activity.breakdown,
    activity, food, backup: d.backup ? item(d.backup.kind) : null,
    costPerPerson, travel,
    schedule: { leave: leave.toISOString(), activity: start.toISOString(), food: eat.toISOString(), end: addMinutes(eat, visitMinutes(getKind(d.food.kind), r.durationHours)).toISOString() },
    reasons: reasonsFor(d, r, costPerPerson, activity.availability.status === "open_now"),
    explanation: llm ? { text: llm, source: "llm" } : { text: templateExplanation(d, r), source: "template" },
  } satisfies PlanOption);
}
