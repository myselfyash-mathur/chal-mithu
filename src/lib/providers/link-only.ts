import "server-only";
import { z } from "zod";
import { findCity } from "@/lib/catalog/cities";
import type { ActivityProvider, ActivityQuery, ActivityResult } from "@/lib/contracts/provider";
import { bookMyShowLink, districtLink } from "@/lib/security/links";

const City = z.string().refine((id) => findCity(id) !== null);
const BmsId = z.tuple([City, z.enum(["home", "movies", "events", "plays", "sports", "activities"])]);
const DistrictId = z.tuple([City, z.enum(["activities", "dining"])]);

/** Plug point for a contracted partner feed. Nothing here scrapes or guesses. */
export type PartnerFeed = { search(query: ActivityQuery, signal: AbortSignal): Promise<ActivityResult[]> };

/** BookMyShow has no public API, so without a partner feed this adapter only builds links. */
export class BookMyShowProvider implements ActivityProvider {
  readonly id = "bookmyshow" as const;
  readonly cacheable = false;
  constructor(private feed?: PartnerFeed) {}
  get canSearch() {
    return !!this.feed;
  }
  async search(query: ActivityQuery, signal: AbortSignal) {
    return this.feed ? this.feed.search(query, signal) : [];
  }
  async getDetails() {
    return null;
  }
  /** id: "<city>:<section>", for example "jaipur:movies". */
  getDeepLink(id: string) {
    const [city, section] = BmsId.parse(id.split(":"));
    return bookMyShowLink(city, section);
  }
}

/** District lists no public API. Links only. */
export class DistrictProvider implements ActivityProvider {
  readonly id = "district" as const;
  readonly canSearch = false;
  readonly cacheable = false;
  async search() {
    return [];
  }
  async getDetails() {
    return null;
  }
  getDeepLink(id: string) {
    const [city, section] = DistrictId.parse(id.split(":"));
    return districtLink(city, section);
  }
}
