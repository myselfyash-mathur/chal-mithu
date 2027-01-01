import type { PlanRequest } from "@/lib/contracts/plan-request";
import type { ActivityProvider, ActivityResult } from "@/lib/contracts/provider";
import { CircuitBreaker, ProviderGuard, Semaphore } from "@/lib/http/resilience";
import { createSafeFetch, type Transport } from "@/lib/http/safe-fetch";
import type { Deps } from "@/lib/plans/recommend";
import { BookMyShowProvider, DistrictProvider } from "@/lib/providers/link-only";
import type { Providers } from "@/lib/providers/registry";
import { SwiggyDineoutProvider } from "@/lib/providers/swiggy";
import { TmdbProvider } from "@/lib/providers/tmdb";
import { MemoryKv } from "@/lib/store/kv";

export const request: PlanRequest = {
  city: "jaipur", locality: "c-scheme", groupSize: 5, personalities: { gamer: 2, foodie: 1 }, budgetPerPerson: 1000, startsIn: "now",
  durationHours: 4, radiusKm: 5, setting: "either", energy: "balanced", vibe: "compete", want: [], exclude: [], shuffle: 0,
};
/** 7 pm in India. */
export const evening = new Date("2026-06-05T13:30:00.000Z");

export const venue = (over: Partial<ActivityResult> & Pick<ActivityResult, "kind">): ActivityResult => ({
  id: "ChIJabcdefghij123", provider: "google", name: "Test Venue", location: { lat: 26.91, lng: 75.805 }, openNow: true, priceLevel: null, costForTwo: null, rating: 4.5, reviews: 500, address: "Test Road", ...over,
});
export const source = (search: ActivityProvider["search"], over: Partial<ActivityProvider> = {}): ActivityProvider => ({
  id: "google", canSearch: true, cacheable: false, search, getDetails: async () => null, getDeepLink: () => "", ...over,
});
export function deps(over: Partial<Providers> = {}, rest: Partial<Deps> = {}): Deps {
  return {
    providers: {
      bookmyshow: new BookMyShowProvider(), district: new DistrictProvider(), swiggy: new SwiggyDineoutProvider({ approved: false }),
      activityVenues: [], foodVenues: [], travel: null, tmdb: new TmdbProvider(undefined), guard: new ProviderGuard(new Semaphore(10), 60, () => new CircuitBreaker()), ...over,
    },
    kv: new MemoryKv(), explainer: null, now: () => evening, requestId: "test", canSave: false, ...rest,
  };
}
export const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
export const http = (t: Transport) => createSafeFetch(t, 1);
export const signal = () => AbortSignal.timeout(2000);
