import "server-only";
import { getCity, HERE, placeLabel } from "@/lib/catalog/cities";
import { getKind, isFoodKind } from "@/lib/catalog/kinds";
import type { Kind } from "@/lib/contracts/enums";
import type { PlanRequest } from "@/lib/contracts/plan-request";
import type { PlanLink } from "@/lib/contracts/plan-response";
import type { ActivityResult } from "@/lib/contracts/provider";
import type { Providers } from "@/lib/providers/registry";
import { mapsLink } from "@/lib/security/links";

export function mapsFor(kind: Kind, r: PlanRequest, venue: ActivityResult | null): PlanLink {
  const def = getKind(kind);
  const area = r.locality === HERE ? getCity(r.city).name : placeLabel(r.city, r.locality);
  return {
    label: "Open in Maps",
    // For Google venues the link holds only the place id, which may be stored. The name may not.
    url: venue?.provider === "google" ? mapsLink(`${def.searchText} ${area}`, venue.id)
      : venue && venue.provider !== "demo" ? mapsLink(`${venue.name}, ${getCity(r.city).name}`)
      : mapsLink(`${def.searchText} near ${area}`),
  };
}
/** Always at least one link, and always one that needs no provider to be up. */
export function linksFor(kind: Kind, r: PlanRequest, venue: ActivityResult | null, p: Providers): PlanLink[] {
  const def = getKind(kind);
  const maps = mapsFor(kind, r, venue);
  if (isFoodKind(kind)) {
    const swiggy: PlanLink = { label: getCity(r.city).swiggyPath?.startsWith("/dineout/") ? "Open on Swiggy Dineout" : "Open on Swiggy", url: p.swiggy.getDeepLink(r.city) };
    // Street stalls and late counters are rarely listed for table booking.
    return kind === "street_food" || kind === "late_night" || kind === "dessert" ? [maps, swiggy] : venue && venue.provider !== "swiggy" ? [maps, swiggy] : [swiggy, maps];
  }
  const partner: PlanLink[] = [];
  if (def.ticketed?.bms) partner.push({ label: "Open on BookMyShow", url: p.bookmyshow.getDeepLink(`${r.city}:${def.ticketed.bms}`) });
  if (def.ticketed?.district) partner.push({ label: "Open on District", url: p.district.getDeepLink(`${r.city}:activities`) });
  return venue ? [maps, ...partner] : [...partner, maps];
}
