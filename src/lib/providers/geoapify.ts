import "server-only";
import { z } from "zod";
import type { Kind } from "@/lib/contracts/enums";
import { ActivityResultSchema, type ActivityProvider, type ActivityQuery, type ActivityResult } from "@/lib/contracts/provider";
import { parseJson, safeFetch, UpstreamError, type SafeFetch } from "@/lib/http/safe-fetch";
import { mapsLink } from "@/lib/security/links";
import { sanitizeText } from "@/lib/security/sanitize";

/** Kinds Geoapify can find. The rest stay as ideas with a Maps search. */
const CATEGORIES: Partial<Record<Kind, string>> = {
  bowling: "entertainment.bowling_alley", arcade: "entertainment.amusement_arcade", escape_room: "entertainment.escape_game", movie: "entertainment.cinema",
  theatre: "entertainment.culture.theatre", museum: "entertainment.museum", art_gallery: "entertainment.culture.gallery", trampoline: "entertainment.activity_park.trampoline",
  bookstore: "commercial.books", park_picnic: "leisure.park", street_food: "catering.fast_food", cafe: "catering.cafe", casual_indian: "catering.restaurant.indian",
  south_indian: "catering.restaurant.regional", pizza_pasta: "catering.restaurant.pizza,catering.restaurant.italian", bar_food: "catering.bar,catering.pub", dessert: "catering.ice_cream,catering.cafe.dessert",
};
const Feature = z.object({
  properties: z.object({ name: z.string().min(1), place_id: z.string().regex(/^[a-f0-9]{20,300}$/i), lat: z.number(), lon: z.number(), address_line2: z.string().optional() }),
});

/**
 * Live places from OpenStreetMap data. No card is needed for the free plan, which allows
 * public apps with attribution. It has no ratings and no opening status, so none are shown.
 */
export class GeoapifyProvider implements ActivityProvider {
  readonly id = "geoapify" as const;
  // Their terms say nothing about caching, so nothing is cached.
  readonly cacheable = false;
  constructor(private apiKey: string | undefined, private http: SafeFetch = safeFetch) {}
  get canSearch() {
    return !!this.apiKey;
  }
  async search(q: ActivityQuery, signal: AbortSignal): Promise<ActivityResult[]> {
    const categories = CATEGORIES[q.kind];
    if (!categories || !this.apiKey) return [];
    const at = `${q.center.lng},${q.center.lat}`;
    const { text } = await this.http({
      // This API takes its key in the query string. The URL is built here, on the server, and never logged.
      host: "api.geoapify.com", path: "/v2/places", signal, retries: 1,
      query: { categories, filter: `circle:${at},${q.radiusKm * 1000}`, bias: `proximity:${at}`, limit: "20", lang: "en", apiKey: this.apiKey },
    });
    const body = z.object({ features: z.array(z.unknown()) }).safeParse(parseJson(text));
    if (!body.success) throw new UpstreamError("bad_body");
    return body.data.features.flatMap((raw) => {
      const f = Feature.safeParse(raw);
      if (!f.success) return [];
      const p = f.data.properties;
      const out = ActivityResultSchema.safeParse({
        id: `${p.place_id.slice(0, 40)}:${p.lat.toFixed(5)}:${p.lon.toFixed(5)}`, provider: "geoapify", kind: q.kind, name: sanitizeText(p.name, 80),
        location: { lat: p.lat, lng: p.lon }, openNow: null, priceLevel: null, costForTwo: null, rating: null, reviews: null,
        address: p.address_line2 ? sanitizeText(p.address_line2, 120) || null : null,
      });
      return out.success ? [out.data] : [];
    });
  }
  async getDetails() {
    return null;
  }
  getDeepLink(id: string) {
    const [, lat, lng] = z.tuple([z.string(), z.coerce.number(), z.coerce.number()]).parse(id.split(":"));
    return mapsLink(`${lat},${lng}`);
  }
}
