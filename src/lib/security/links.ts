import { getCity, type CityId } from "@/lib/catalog/cities";

/**
 * Every outbound link is assembled here from a fixed base plus validated parts.
 * isAllowedLink is the independent check that runs again when a response is serialised.
 */
const LINK_RULES: Record<string, RegExp> = {
  "in.bookmyshow.com": /^\/(explore\/[a-z]+(-shows)?(\/|-)[a-z-]+)?$/,
  "www.district.in": /^\/(activities\/[a-z-]+|events\/|dining\/)$/,
  "www.swiggy.com": /^\/((dineout|city)\/[a-z-]+|dineout|instamart\/search)?$/,
  "blinkit.com": /^\/s\/$/,
  "www.justwatch.com": /^\/in\/search$/,
  "www.google.com": /^\/maps\/(search|dir)\/$/,
};

export function isAllowedLink(raw: string): boolean {
  // Reject characters that parsers disagree about before parsing at all.
  if (/[\s\\<>"'`]/.test(raw)) return false;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return false;
  const rule = Object.hasOwn(LINK_RULES, url.hostname) ? LINK_RULES[url.hostname] : undefined;
  if (!rule?.test(url.pathname)) return false;
  if (url.pathname === "/maps/dir/") {
    return url.searchParams.get("api") === "1" && !!url.searchParams.get("destination") &&
      [...url.searchParams.keys()].every((k) => ["api", "destination", "destination_place_id", "waypoints", "waypoint_place_ids", "travelmode"].includes(k));
  }
  if (url.hostname === "www.google.com") {
    return url.searchParams.get("api") === "1" && !!url.searchParams.get("query") &&
      [...url.searchParams.keys()].every((k) => ["api", "query", "query_place_id"].includes(k));
  }
  const only = (name: string) => !!url.searchParams.get(name) && [...url.searchParams.keys()].join() === name;
  if (url.hostname === "blinkit.com") return only("q");
  if (url.pathname === "/instamart/search") return only("query");
  if (url.hostname === "www.justwatch.com") return !!url.searchParams.get("q") && [...url.searchParams.keys()].join() === "q";
  return url.search === "";
}

function checked(url: URL): string {
  const s = url.toString().replaceAll("'", "%27");
  if (!isAllowedLink(s)) throw new Error("Built a link outside the allow-list");
  return s;
}

export type BmsSection = "home" | "movies" | "events" | "plays" | "sports" | "activities";
export function bookMyShowLink(city: CityId, section: BmsSection): string {
  const slug = getCity(city).bmsSlug;
  return checked(new URL(!slug ? "/" : section === "home" ? `/explore/home/${slug}` : `/explore/${section}-${slug}`, "https://in.bookmyshow.com"));
}
export function districtLink(city: CityId, section: "activities" | "dining"): string {
  return checked(new URL(section === "dining" ? "/dining/" : (getCity(city).districtPath ?? "/events/"), "https://www.district.in"));
}
export function swiggyCityLink(city: CityId): string {
  return checked(new URL(getCity(city).swiggyPath ?? "/", "https://www.swiggy.com"));
}
export function blinkitLink(item: string): string {
  const url = new URL("https://blinkit.com/s/");
  url.searchParams.set("q", item);
  return checked(url);
}
export function instamartLink(item: string): string {
  const url = new URL("https://www.swiggy.com/instamart/search");
  url.searchParams.set("query", item);
  return checked(url);
}
/** Activity then food as one route. No origin is set, so Maps starts from the person's own position, which we never see. */
export function routeLink(firstStop: string, lastStop: string): string | null {
  const [a, b] = [firstStop, lastStop].map((l) => new URL(l).searchParams);
  const from = a!.get("query"), to = b!.get("query");
  if (!from || !to) return null;
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("waypoints", from);
  url.searchParams.set("destination", to);
  const fromId = a!.get("query_place_id"), toId = b!.get("query_place_id");
  if (fromId) url.searchParams.set("waypoint_place_ids", fromId);
  if (toId) url.searchParams.set("destination_place_id", toId);
  url.searchParams.set("travelmode", "driving");
  return checked(url);
}
export const swiggyHomeLink = () => checked(new URL("https://www.swiggy.com/"));
export function justWatchLink(title: string): string {
  const url = new URL("https://www.justwatch.com/in/search");
  url.searchParams.set("q", title.slice(0, 120));
  return checked(url);
}
/** Google's documented Maps URLs scheme. It needs no API key. */
export function mapsLink(query: string, placeId?: string): string {
  const url = new URL("https://www.google.com/maps/search/");
  url.searchParams.set("api", "1");
  url.searchParams.set("query", query.slice(0, 200));
  if (placeId) {
    if (!/^[\w-]{10,200}$/.test(placeId)) throw new Error("Bad place id");
    url.searchParams.set("query_place_id", placeId);
  }
  return checked(url);
}
