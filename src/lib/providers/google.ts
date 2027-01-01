import "server-only";
import { z } from "zod";
import { ActivityResultSchema, type ActivityProvider, type ActivityQuery, type ActivityResult, type LatLng } from "@/lib/contracts/provider";
import type { Kind } from "@/lib/contracts/enums";
import { parseJson, safeFetch, UpstreamError, type SafeFetch } from "@/lib/http/safe-fetch";
import { mapsLink } from "@/lib/security/links";
import { sanitizeText } from "@/lib/security/sanitize";
import { boundingBox } from "./geo";

const PRICE: Record<string, number> = {
  PRICE_LEVEL_FREE: 0, PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4,
};
const Place = z.object({
  id: z.string().regex(/^[\w-]{10,200}$/),
  displayName: z.object({ text: z.string() }),
  location: z.object({ latitude: z.number(), longitude: z.number() }).optional(),
  businessStatus: z.string().optional(),
  priceLevel: z.string().optional(),
  rating: z.number().min(0).max(5).optional(),
  userRatingCount: z.int().min(0).optional(),
  shortFormattedAddress: z.string().optional(),
  currentOpeningHours: z.object({ openNow: z.boolean().optional() }).optional(),
});
const FIELDS = ["id", "displayName", "location", "businessStatus", "priceLevel", "currentOpeningHours.openNow", "rating", "userRatingCount", "shortFormattedAddress"];

/**
 * Places API (New). Google forbids caching this content (place ids excepted), so
 * cacheable is false and the planner never writes these names to storage.
 */
export class GooglePlacesProvider implements ActivityProvider {
  readonly id = "google" as const;
  readonly cacheable = false;
  constructor(private apiKey: string | undefined, private http: SafeFetch = safeFetch) {}
  get canSearch() {
    return !!this.apiKey;
  }
  private headers(mask: string) {
    if (!this.apiKey) throw new UpstreamError("blocked");
    return { "x-goog-api-key": this.apiKey, "x-goog-fieldmask": mask };
  }
  async search(q: ActivityQuery, signal: AbortSignal): Promise<ActivityResult[]> {
    const b = boundingBox(q.center, q.radiusKm);
    const { text } = await this.http({
      host: "places.googleapis.com", path: "/v1/places:searchText", method: "POST", signal,
      headers: this.headers(FIELDS.map((f) => `places.${f}`).join(",")),
      json: {
        textQuery: q.searchText, pageSize: 15, languageCode: "en", regionCode: "IN",
        locationRestriction: { rectangle: { low: { latitude: b.south, longitude: b.west }, high: { latitude: b.north, longitude: b.east } } },
      },
    });
    const body = z.object({ places: z.array(z.unknown()).default([]) }).safeParse(parseJson(text));
    if (!body.success) throw new UpstreamError("bad_body");
    return body.data.places.flatMap((p) => toResult(p, q.kind) ?? []);
  }
  async getDetails(id: string, signal: AbortSignal) {
    if (!/^[\w-]{10,200}$/.test(id)) return null;
    const { text } = await this.http({
      host: "places.googleapis.com", path: `/v1/places/${id}`, signal, headers: this.headers(FIELDS.join(",")),
    });
    return toResult(parseJson(text), "cafe");
  }
  getDeepLink(id: string) {
    return mapsLink("Venue", id);
  }
}

function toResult(raw: unknown, kind: Kind): ActivityResult | null {
  const p = Place.safeParse(raw);
  if (!p.success || (p.data.businessStatus && p.data.businessStatus !== "OPERATIONAL")) return null;
  const { id, displayName, location, priceLevel, currentOpeningHours } = p.data;
  const out = ActivityResultSchema.safeParse({
    id, provider: "google", kind, name: sanitizeText(displayName.text, 80),
    location: location ? { lat: location.latitude, lng: location.longitude } : null,
    openNow: currentOpeningHours?.openNow ?? null,
    priceLevel: priceLevel && Object.hasOwn(PRICE, priceLevel) ? PRICE[priceLevel] : null,
    costForTwo: null, rating: p.data.rating ?? null, reviews: p.data.userRatingCount ?? 0,
    address: p.data.shortFormattedAddress ? sanitizeText(p.data.shortFormattedAddress, 120) || null : null,
  });
  return out.success ? out.data : null;
}

export interface TravelProvider {
  readonly id: "google_routes";
  driveMinutes(from: LatLng, to: LatLng, signal: AbortSignal): Promise<number>;
}
/** Traffic-aware driving time for leaving now. */
export class GoogleRoutesProvider implements TravelProvider {
  readonly id = "google_routes" as const;
  constructor(private apiKey: string, private http: SafeFetch = safeFetch) {}
  async driveMinutes(from: LatLng, to: LatLng, signal: AbortSignal) {
    const point = (p: LatLng) => ({ location: { latLng: { latitude: p.lat, longitude: p.lng } } });
    const { text } = await this.http({
      host: "routes.googleapis.com", path: "/directions/v2:computeRoutes", method: "POST", signal,
      headers: { "x-goog-api-key": this.apiKey, "x-goog-fieldmask": "routes.duration" },
      json: { origin: point(from), destination: point(to), travelMode: "DRIVE", routingPreference: "TRAFFIC_AWARE" },
    });
    const r = z.object({ routes: z.array(z.object({ duration: z.string().regex(/^\d+(\.\d+)?s$/) })).min(1) }).safeParse(parseJson(text));
    if (!r.success) throw new UpstreamError("bad_body");
    return Math.max(1, Math.round(parseFloat(r.data.routes[0]!.duration) / 60));
  }
}
