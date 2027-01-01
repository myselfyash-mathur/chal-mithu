import "server-only";
import type { ActivityProvider } from "@/lib/contracts/provider";
import { env } from "@/lib/env";
import { CircuitBreaker, ProviderGuard, Semaphore, PROVIDER_TIMEOUT_MS } from "@/lib/http/resilience";
import { DemoVenueProvider } from "./demo";
import { GeoapifyProvider } from "./geoapify";
import { GooglePlacesProvider, GoogleRoutesProvider, type TravelProvider } from "./google";
import { BookMyShowProvider, DistrictProvider } from "./link-only";
import { SwiggyDineoutProvider } from "./swiggy";
import { TmdbProvider } from "./tmdb";

export type Providers = {
  bookmyshow: BookMyShowProvider;
  district: DistrictProvider;
  swiggy: SwiggyDineoutProvider;
  /** Venue sources, best first. The next one is tried only if the one before fails. */
  activityVenues: ActivityProvider[];
  foodVenues: ActivityProvider[];
  travel: TravelProvider | null;
  tmdb: TmdbProvider;
  guard: ProviderGuard;
};

let cached: Omit<Providers, "guard"> | undefined;
/** Breaker state is plain data, so it can be shared between requests on the same instance. */
const breakers = new Map<string, CircuitBreaker>();
export function providers(): Providers {
  const guard = new ProviderGuard(new Semaphore(6), PROVIDER_TIMEOUT_MS, undefined, breakers);
  if (cached) return { ...cached, guard };
  const e = env();
  const swiggy = new SwiggyDineoutProvider({ approved: e.SWIGGY_PARTNER_APPROVED, token: e.SWIGGY_MCP_ACCESS_TOKEN });
  const places = [
    ...(e.DEMO_VENUES ? [new DemoVenueProvider()] : []),
    new GooglePlacesProvider(e.GOOGLE_MAPS_API_KEY),
    new GeoapifyProvider(e.GEOAPIFY_API_KEY),
  ].filter((p) => p.canSearch);
  cached = {
    bookmyshow: new BookMyShowProvider(),
    district: new DistrictProvider(),
    swiggy,
    activityVenues: places,
    foodVenues: swiggy.canSearch ? [swiggy, ...places] : places,
    travel: e.GOOGLE_MAPS_API_KEY ? new GoogleRoutesProvider(e.GOOGLE_MAPS_API_KEY) : null,
    tmdb: new TmdbProvider(e.TMDB_READ_TOKEN),
  };
  return { ...cached, guard };
}
