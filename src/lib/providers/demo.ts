import "server-only";
import { getKind } from "@/lib/catalog/kinds";
import type { ActivityProvider, ActivityQuery, ActivityResult } from "@/lib/contracts/provider";
import { mapsLink } from "@/lib/security/links";

/**
 * Seed venues for local development. Every name is fictional and says so.
 * env.ts refuses to start production with DEMO_VENUES=true.
 */
export class DemoVenueProvider implements ActivityProvider {
  readonly id = "demo" as const;
  readonly canSearch = true;
  readonly cacheable = false;
  async search(q: ActivityQuery): Promise<ActivityResult[]> {
    const title = getKind(q.kind).title;
    // name, offset in degrees, rating, reviews, open, price
    const rows = [["A", 0.012, 4.6, 2310, true, 2], ["B", 0.02, 4.4, 860, true, 1], ["C", 0.008, 5, 6, true, 2], ["D", 0.026, 4.1, 145, null, 3], ["E", 0.016, 4.7, 90, false, 1], ["F", 0.03, 3.6, 510, true, 2]] as const;
    return rows.map(([n, d, rating, reviews, openNow, priceLevel]) => ({
      id: `demo-${q.kind}-${n}`, provider: "demo", kind: q.kind, name: `Sample venue ${n} (${title})`, location: { lat: q.center.lat + d, lng: q.center.lng + d / 2 },
      openNow, priceLevel, costForTwo: null, rating, reviews, address: "Sample street, not a real place",
    }));
  }
  async getDetails() {
    return null;
  }
  getDeepLink() {
    return mapsLink("India");
  }
}
