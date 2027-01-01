import { z } from "zod";
import type { CityId } from "@/lib/catalog/cities";
import { KindSchema, ProviderIdSchema, type Kind } from "./enums";

export type LatLng = { lat: number; lng: number };

/** Built by the server from allow-listed values only. */
export type ActivityQuery = {
  city: CityId;
  center: LatLng;
  radiusKm: number;
  kind: Kind;
  /** Fixed search phrase from the catalogue, never user text. */
  searchText: string;
};

/** What an adapter may return. Anything that does not parse is dropped. */
export const ActivityResultSchema = z.strictObject({
  id: z.string().min(1).max(200).regex(/^[\w:.-]+$/),
  provider: ProviderIdSchema,
  kind: KindSchema,
  name: z.string().min(1).max(80),
  location: z.strictObject({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable(),
  /** null means unknown. Only an approved live API may set true or false. */
  openNow: z.boolean().nullable(),
  priceLevel: z.int().min(0).max(4).nullable(),
  costForTwo: z.number().min(0).max(100_000).nullable(),
  rating: z.number().min(0).max(5).nullable().default(null),
  /** How many people rated it. null when the source has no ratings at all. */
  reviews: z.int().min(0).nullable().default(null),
  address: z.string().max(120).nullable().default(null),
});
export type ActivityResult = z.infer<typeof ActivityResultSchema>;
export type ActivityDetails = ActivityResult;

export interface ActivityProvider {
  readonly id: z.infer<typeof ProviderIdSchema>;
  /** False when credentials or approval are missing: the adapter then only builds links. */
  readonly canSearch: boolean;
  /** Whether results may be cached. Google's terms forbid it. */
  readonly cacheable: boolean;
  search(query: ActivityQuery, signal: AbortSignal): Promise<ActivityResult[]>;
  getDetails(id: string, signal: AbortSignal): Promise<ActivityDetails | null>;
  getDeepLink(id: string): string;
}
