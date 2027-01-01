import type { Kind } from "@/lib/contracts/enums";
import type { LatLng } from "@/lib/contracts/provider";
import { INDIA } from "./india.generated";

/**
 * City allow-list: nine cities with hand-picked areas, and about 2,000 more from GeoNames.
 * About 1,400 of them have further areas, which load per city (see areas.server.ts).
 * A city or area is always chosen from these lists. The server accepts ids, never typed names.
 */
type LocalityDef = { name: string; lat: number; lng: number };
type CityDef = {
  name: string;
  state?: string;
  /** Partner pages known to exist. Without one, links go to the partner's front page, never to a guess. */
  bmsSlug?: string;
  swiggyPath?: string;
  districtPath?: string;
  /** Kinds that don't suit this city, so they are never suggested there. */
  notHere?: readonly Kind[];
  localities: Record<string, LocalityDef>;
};

export const CITIES = {
  jaipur: {
    name: "Jaipur", bmsSlug: "jaipur", swiggyPath: "/dineout/jaipur", districtPath: "/activities/things-to-do-in-jaipur",
    localities: {
      "c-scheme": { name: "C-Scheme", lat: 26.9095, lng: 75.8003 },
      "malviya-nagar": { name: "Malviya Nagar", lat: 26.8549, lng: 75.8243 },
      "vaishali-nagar": { name: "Vaishali Nagar", lat: 26.9116, lng: 75.7433 },
      "raja-park": { name: "Raja Park", lat: 26.8963, lng: 75.8298 },
      mansarovar: { name: "Mansarovar", lat: 26.8505, lng: 75.7628 },
      "pink-city": { name: "Pink City", lat: 26.9239, lng: 75.8267 },
    },
  },
  delhi: {
    name: "Delhi", bmsSlug: "national-capital-region-ncr", swiggyPath: "/dineout/delhi", districtPath: "/activities/things-to-do-in-new-delhi",
    localities: {
      "connaught-place": { name: "Connaught Place", lat: 28.6315, lng: 77.2167 },
      "hauz-khas": { name: "Hauz Khas", lat: 28.5494, lng: 77.2001 },
      saket: { name: "Saket", lat: 28.5245, lng: 77.2066 },
      "rajouri-garden": { name: "Rajouri Garden", lat: 28.6415, lng: 77.1209 },
      "karol-bagh": { name: "Karol Bagh", lat: 28.6514, lng: 77.1907 },
      dwarka: { name: "Dwarka", lat: 28.5921, lng: 77.046 },
    },
  },
  mumbai: {
    name: "Mumbai", bmsSlug: "mumbai", swiggyPath: "/dineout/mumbai", districtPath: "/activities/things-to-do-in-mumbai",
    localities: {
      "bandra-west": { name: "Bandra West", lat: 19.0596, lng: 72.8295 },
      "andheri-west": { name: "Andheri West", lat: 19.1364, lng: 72.8296 },
      "lower-parel": { name: "Lower Parel", lat: 18.9977, lng: 72.8302 },
      colaba: { name: "Colaba", lat: 18.9067, lng: 72.8147 },
      powai: { name: "Powai", lat: 19.1176, lng: 72.906 },
      juhu: { name: "Juhu", lat: 19.1075, lng: 72.8263 },
    },
  },
  bengaluru: {
    name: "Bengaluru", bmsSlug: "bengaluru", swiggyPath: "/dineout/bangalore", districtPath: "/activities/things-to-do-in-bengaluru",
    localities: {
      indiranagar: { name: "Indiranagar", lat: 12.9784, lng: 77.6408 },
      koramangala: { name: "Koramangala", lat: 12.9352, lng: 77.6245 },
      "hsr-layout": { name: "HSR Layout", lat: 12.9116, lng: 77.6389 },
      jayanagar: { name: "Jayanagar", lat: 12.9308, lng: 77.5838 },
      whitefield: { name: "Whitefield", lat: 12.9698, lng: 77.75 },
      malleshwaram: { name: "Malleshwaram", lat: 13.0055, lng: 77.5692 },
    },
  },
  hyderabad: {
    name: "Hyderabad", bmsSlug: "hyderabad", swiggyPath: "/dineout/hyderabad", districtPath: "/activities/things-to-do-in-hyderabad",
    localities: {
      "banjara-hills": { name: "Banjara Hills", lat: 17.4138, lng: 78.4398 },
      "jubilee-hills": { name: "Jubilee Hills", lat: 17.4326, lng: 78.4071 },
      gachibowli: { name: "Gachibowli", lat: 17.4401, lng: 78.3489 },
      madhapur: { name: "Madhapur", lat: 17.4483, lng: 78.3915 },
      himayatnagar: { name: "Himayatnagar", lat: 17.4011, lng: 78.4867 },
    },
  },
  pune: {
    name: "Pune", bmsSlug: "pune", swiggyPath: "/dineout/pune", districtPath: "/activities/things-to-do-in-pune",
    localities: {
      "koregaon-park": { name: "Koregaon Park", lat: 18.5362, lng: 73.8939 },
      "viman-nagar": { name: "Viman Nagar", lat: 18.5679, lng: 73.9143 },
      kothrud: { name: "Kothrud", lat: 18.5074, lng: 73.8077 },
      baner: { name: "Baner", lat: 18.559, lng: 73.7868 },
      shivajinagar: { name: "Shivajinagar", lat: 18.5308, lng: 73.8475 },
    },
  },
  chennai: {
    name: "Chennai", bmsSlug: "chennai", swiggyPath: "/dineout/chennai", districtPath: "/activities/things-to-do-in-chennai",
    localities: {
      "t-nagar": { name: "T. Nagar", lat: 13.0418, lng: 80.2341 },
      nungambakkam: { name: "Nungambakkam", lat: 13.0569, lng: 80.2425 },
      velachery: { name: "Velachery", lat: 12.9815, lng: 80.218 },
      adyar: { name: "Adyar", lat: 13.0012, lng: 80.2565 },
      "anna-nagar": { name: "Anna Nagar", lat: 13.085, lng: 80.2101 },
    },
  },
  kolkata: {
    name: "Kolkata", bmsSlug: "kolkata", swiggyPath: "/dineout/kolkata", districtPath: "/activities/kolkata-activity-tickets",
    localities: {
      "park-street": { name: "Park Street", lat: 22.5535, lng: 88.3525 },
      "salt-lake": { name: "Salt Lake", lat: 22.5868, lng: 88.4171 },
      ballygunge: { name: "Ballygunge", lat: 22.528, lng: 88.3659 },
      "new-town": { name: "New Town", lat: 22.5813, lng: 88.4593 },
      gariahat: { name: "Gariahat", lat: 22.5186, lng: 88.3653 },
    },
  },
  ahmedabad: {
    name: "Ahmedabad", bmsSlug: "ahmedabad", swiggyPath: "/dineout/ahmedabad", districtPath: "/activities/things-to-do-in-ahmedabad",
    // Gujarat restricts alcohol, so bars and clubs aren't a plan here.
    notHere: ["club_night", "sports_screening", "bar_food"],
    localities: {
      navrangpura: { name: "Navrangpura", lat: 23.0364, lng: 72.5611 },
      satellite: { name: "Satellite", lat: 23.0321, lng: 72.519 },
      bodakdev: { name: "Bodakdev", lat: 23.0404, lng: 72.5126 },
      "prahlad-nagar": { name: "Prahlad Nagar", lat: 23.012, lng: 72.5108 },
      maninagar: { name: "Maninagar", lat: 22.9995, lng: 72.6003 },
      bopal: { name: "Bopal", lat: 23.0322, lng: 72.4696 },
      "old-city": { name: "Old City", lat: 23.0258, lng: 72.5873 },
    },
  },
} as const satisfies Record<string, CityDef>;

export type CityId = string;
export const CITY_IDS = Object.keys(CITIES) as (keyof typeof CITIES)[];

export const STATES: Record<string, string> = {
  AN: "Andaman and Nicobar", AP: "Andhra Pradesh", AR: "Arunachal Pradesh", AS: "Assam", BR: "Bihar", CG: "Chhattisgarh", CH: "Chandigarh", DL: "Delhi",
  DN: "Dadra, Daman and Diu", GA: "Goa", GJ: "Gujarat", HP: "Himachal Pradesh", HR: "Haryana", JH: "Jharkhand", JK: "Jammu and Kashmir", KA: "Karnataka", KL: "Kerala",
  LA: "Ladakh", LD: "Lakshadweep", MH: "Maharashtra", ML: "Meghalaya", MN: "Manipur", MP: "Madhya Pradesh", MZ: "Mizoram", NL: "Nagaland", OD: "Odisha", PB: "Punjab",
  PY: "Puducherry", RJ: "Rajasthan", SK: "Sikkim", TN: "Tamil Nadu", TR: "Tripura", TS: "Telangana", UK: "Uttarakhand", UP: "Uttar Pradesh", WB: "West Bengal",
};
/** States that restrict or ban alcohol, where bars and clubs aren't a sensible suggestion. */
const DRY_STATES = new Set(["GJ", "BR", "NL", "MZ", "LD"]);
const NO_BARS: readonly Kind[] = ["club_night", "sports_screening", "bar_food"];

/** From Swiggy's own city list. "Name|State" to the path it uses. */
const SWIGGY: Record<string, string> = {
  "Gurugram|HR": "gurgaon", "Chandigarh|CH": "chandigarh", "Kochi|KL": "kochi", "Coimbatore|TN": "coimbatore", "Lucknow|UP": "lucknow", "Nagpur|MH": "nagpur",
  "Vadodara|GJ": "vadodara", "Indore|MP": "indore", "Guwahati|AS": "guwahati", "Visakhapatnam|AP": "vizag", "Surat|GJ": "surat", "Dehradun|UK": "dehradun", "Noida|UP": "noida",
  "Ludhiana|PB": "ludhiana", "Vijayawada|AP": "vijayawada", "Kanpur|UP": "kanpur", "Mysuru|KA": "mysore", "Nashik|MH": "nashik", "Udaipur|RJ": "udaipur", "Puducherry|PY": "pondicherry",
  "Agra|UP": "agra", "Jalandhar|PB": "jalandhar", "Amritsar|PB": "amritsar", "Bhopal|MP": "bhopal", "Bhubaneswar|OD": "bhubaneswar", "Raipur|CG": "raipur", "Rajkot|GJ": "rajkot",
  "Panaji|GA": "central-goa", "Varanasi|UP": "varanasi", "Mangaluru|KA": "mangaluru", "Patna|BR": "patna", "Ranchi|JH": "ranchi", "Faridabad|HR": "faridabad", "Patiala|PB": "patiala",
  "Jamshedpur|JH": "jamshedpur", "Shillong|ML": "shillong", "Jodhpur|RJ": "jodhpur", "Ajmer|RJ": "ajmer", "Shimla|HP": "shimla", "Mussoorie|UK": "mussoorie", "Panchkula|HR": "panchkula",
  "Siliguri|WB": "siliguri", "Kanchipuram|TN": "kanchipuram",
};
const DISTRICT: Record<string, string> = { "Noida|UP": "things-to-do-in-noida", "Gurugram|HR": "things-to-do-in-gurgaon" };

let other: Map<string, CityDef> | undefined;
function others(): Map<string, CityDef> {
  return (other ??= new Map(INDIA.split(";").map((row) => {
    const [name = "", state = "", lat = "", lng = ""] = row.split("|");
    const key = `${name}|${state}`;
    const id = `${name}-${state}`.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-+/, "");
    const swiggy = SWIGGY[key], district = DISTRICT[key];
    return [id, {
      name, state, ...(swiggy ? { swiggyPath: `/city/${swiggy}` } : {}), ...(district ? { districtPath: `/activities/${district}` } : {}),
      ...(DRY_STATES.has(state) ? { notHere: NO_BARS } : {}), localities: { centre: { name: "City centre", lat: Number(lat), lng: Number(lng) } },
    }] as const;
  })));
}

/** Own-property lookups, so "__proto__" and "constructor" are not cities or areas. */
export function findCity(id: string): CityDef | null {
  return Object.hasOwn(CITIES, id) ? (CITIES as Record<string, CityDef>)[id]! : (others().get(id) ?? null);
}
export function getCity(id: CityId): CityDef {
  const city = findCity(id);
  if (!city) throw new Error("Unknown city");
  return city;
}
export type Areas = ReadonlyMap<string, LocalityDef>;
const NONE: Areas = new Map();
let areaSource: (city: CityId) => Areas = () => NONE;
/** The server reads the whole list. The browser registers each city as it is fetched. */
export const setAreaSource = (source: (city: CityId) => Areas) => void (areaSource = source);
export const moreAreas = (city: CityId): Areas => areaSource(city);
/** "Name|lat|lng;Name|lat|lng" to areas by id. */
export function parseAreas(row: string): Areas {
  const areas = new Map<string, LocalityDef>();
  for (const part of row ? row.split(";") : []) {
    const [name = "", lat, lng] = part.split("|");
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
    if (id && id !== HERE && id !== "centre" && !areas.has(id)) areas.set(id, { name, lat: Number(lat), lng: Number(lng) });
  }
  return areas;
}

export function getLocality(city: CityId, locality: string): LocalityDef | null {
  const main = findCity(city)?.localities;
  if (!main) return null;
  return Object.hasOwn(main, locality) ? (main[locality] ?? null) : (moreAreas(city).get(locality) ?? null);
}

/** The area id used when someone shares a rough position instead of picking an area. */
export const HERE = "here";
export const MAX_KM_FROM_CITY = 60;
/** About one kilometre, so a shared position is a neighbourhood and not an address. */
export const coarse = (p: LatLng): LatLng => ({ lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100 });

const rad = (d: number) => (d * Math.PI) / 180;
export function distanceKm(a: LatLng, b: LatLng): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const kmFromCity = (city: CityId, p: LatLng) => Math.min(...Object.values(findCity(city)?.localities ?? {}).map((l) => distanceKm(l, p)), Infinity);

/** Where a request starts from. The request schema guarantees one of the two exists. */
export function startOf(r: { city: CityId; locality: string; near?: LatLng | undefined }): LocalityDef {
  const at = r.locality === HERE && r.near ? { name: "your location", ...r.near } : getLocality(r.city, r.locality);
  if (!at) throw new Error("Unknown area");
  return at;
}
export function placeLabel(city: CityId, locality: string): string {
  const c = getCity(city);
  const area = locality === HERE ? "your location" : locality === "centre" ? "the centre" : getLocality(city, locality)?.name;
  return area ? (locality === "centre" ? c.name : `${area}, ${c.name}`) : c.name;
}

export type CityOption = { id: string; name: string; state: string };
const plain = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
/** Older names people still type. */
const ALIASES: Record<string, string> = { bangalore: "bengaluru", bombay: "mumbai", madras: "chennai", calcutta: "kolkata", gurgaon: "gurugram", mysore: "mysuru", allahabad: "prayagraj", vizag: "visakhapatnam", pondicherry: "puducherry", goa: "panaji", cochin: "kochi", trivandrum: "thiruvananthapuram", baroda: "vadodara", benaras: "varanasi", banaras: "varanasi", mangalore: "mangaluru", calicut: "kozhikode", poona: "pune", newdelhi: "delhi" };
/** Runs in the browser, so nothing typed here is sent anywhere. */
export function searchCities(text: string, limit = 40): CityOption[] {
  const typed = plain(text);
  const wanted = [typed, ...Object.entries(ALIASES).filter(([old]) => typed.length > 2 && old.startsWith(typed)).map(([, now]) => now)];
  const all = [...CITY_IDS.map((id) => ({ id: id as string, name: CITIES[id].name as string, state: "" })), ...[...others()].map(([id, c]) => ({ id, name: c.name, state: STATES[c.state!] ?? "" }))];
  if (!typed) return all.slice(0, limit);
  const starts = all.filter((c) => wanted.some((w) => plain(c.name).startsWith(w)));
  const inside = all.filter((c) => !starts.includes(c) && (plain(c.name).includes(typed) || plain(c.state).startsWith(typed)));
  return [...starts, ...inside].slice(0, limit);
}
export function nearestCity(p: LatLng): CityId | null {
  const near = CITY_IDS.map((id) => ({ id: id as string, km: kmFromCity(id, p) })).filter((c) => c.km < 15).sort((a, b) => a.km - b.km)[0];
  if (near) return near.id;
  const best = [...others()].map(([id, c]) => ({ id, km: distanceKm(c.localities.centre!, p) })).sort((a, b) => a.km - b.km)[0];
  return best && best.km <= MAX_KM_FROM_CITY ? best.id : null;
}
export type AreaOption = { id: string; name: string; state: string };
/** Every area of a city, hand-picked ones included, filtered by what is typed. Also runs in the browser. */
export function searchAreas(city: CityId, text: string): AreaOption[] {
  const typed = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const all = new Map([...Object.entries(findCity(city)?.localities ?? {}).filter(([id]) => id !== "centre"), ...moreAreas(city)].map(([id, a]) => [id, a.name]));
  const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return [...all].map(([id, name]) => ({ id, name, state: "" })).filter((a) => flat(a.name).includes(typed))
    .sort((a, b) => Number(flat(b.name).startsWith(typed)) - Number(flat(a.name).startsWith(typed)) || a.name.localeCompare(b.name, "en", { numeric: true }));
}
