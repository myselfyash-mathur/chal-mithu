import type { ActivityKind, FoodKind, Kind, Personality, Vibe } from "@/lib/contracts/enums";

/**
 * Editorial catalogue: kinds of outing, not named businesses. It powers scoring and
 * works with no network at all. Costs and hours are typical ranges written by hand
 * and are always shown as estimates.
 */
export type KindDef = {
  title: string;
  blurb: string;
  /** Used in Maps links and provider searches. */
  searchText: string;
  affinity: Partial<Record<Personality, number>>;
  /** Comfortable group range. Outside it the score falls; outside twice the max it is dropped. */
  group: readonly [number, number];
  cost: readonly [number, number];
  minutes: number;
  /** A show or booked slot that cannot be cut short. */
  fixed?: true;
  setting: "indoor" | "outdoor" | "both";
  /** 0 = very calm, 1 = very active. */
  energy: number;
  vibes: readonly Vibe[];
  /** How easily a mixed group can talk and join in, 0 to 1. */
  social: number;
  /** Typical hours in minutes after midnight. A close above 1440 runs past midnight. */
  hours: readonly [number, number];
  ticketed?: { bms?: "movies" | "events" | "plays" | "sports" | "activities"; district?: true };
};
const h = (open: number, close: number) => [open * 60, close * 60] as const;

export const ACTIVITIES: Record<ActivityKind, KindDef> = {
  bowling: { title: "Bowling", blurb: "A couple of games, easy to learn and good for teams.", searchText: "bowling alley", affinity: { party: 0.7, sports: 0.8, gamer: 0.8, casual: 0.9, foodie: 0.4 }, group: [2, 12], cost: [300, 700], minutes: 75, setting: "indoor", energy: 0.6, vibes: ["compete", "laugh", "celebrate"], social: 0.9, hours: h(11, 23), ticketed: { district: true } },
  arcade: { title: "Arcade games", blurb: "Load a card, split up, then settle it on air hockey.", searchText: "arcade gaming zone", affinity: { gamer: 1, party: 0.6, sports: 0.6, casual: 0.8 }, group: [2, 12], cost: [300, 800], minutes: 75, setting: "indoor", energy: 0.65, vibes: ["compete", "laugh"], social: 0.75, hours: h(11, 22), ticketed: { district: true } },
  board_games: { title: "Board game café", blurb: "Pick a table, pick a box, and let the staff explain the rules.", searchText: "board game cafe", affinity: { gamer: 0.9, bookish: 0.9, casual: 0.8, foodie: 0.5, culture: 0.4 }, group: [2, 8], cost: [200, 500], minutes: 90, setting: "indoor", energy: 0.3, vibes: ["talk", "compete", "laugh"], social: 1, hours: h(11, 23) },
  escape_room: { title: "Escape room", blurb: "An hour of puzzles against the clock. Call ahead for a slot.", searchText: "escape room", affinity: { gamer: 1, bookish: 0.8, party: 0.5, casual: 0.6, culture: 0.4 }, group: [2, 8], cost: [600, 1200], minutes: 75, fixed: true, setting: "indoor", energy: 0.55, vibes: ["compete", "discover"], social: 0.85, hours: h(11, 22), ticketed: { district: true } },
  go_karting: { title: "Go-karting", blurb: "Timed laps and a leaderboard to argue about.", searchText: "go karting", affinity: { sports: 1, gamer: 0.8, party: 0.7, casual: 0.5 }, group: [2, 12], cost: [500, 1200], minutes: 60, fixed: true, setting: "outdoor", energy: 0.9, vibes: ["compete"], social: 0.6, hours: h(11, 22), ticketed: { district: true } },
  turf_football: { title: "Turf football", blurb: "Book a turf by the hour and split the cost.", searchText: "football turf", affinity: { sports: 1, party: 0.4, casual: 0.4, gamer: 0.4 }, group: [6, 14], cost: [100, 300], minutes: 60, fixed: true, setting: "outdoor", energy: 1, vibes: ["compete"], social: 0.6, hours: h(6, 24) },
  badminton: { title: "Badminton court", blurb: "Doubles, rotating in. Most courts rent rackets.", searchText: "badminton court", affinity: { sports: 1, casual: 0.6, gamer: 0.3 }, group: [2, 6], cost: [100, 300], minutes: 60, setting: "indoor", energy: 0.9, vibes: ["compete"], social: 0.6, hours: h(6, 23) },
  pool_snooker: { title: "Pool and snooker", blurb: "Low effort, long conversations, a little rivalry.", searchText: "pool snooker club", affinity: { gamer: 0.8, sports: 0.7, party: 0.6, casual: 0.7 }, group: [2, 6], cost: [150, 400], minutes: 75, setting: "indoor", energy: 0.4, vibes: ["compete", "talk"], social: 0.85, hours: h(11, 24) },
  movie: { title: "Movie", blurb: "Whatever is showing next. Check showtimes before you set off.", searchText: "cinema", affinity: { casual: 0.9, culture: 0.6, party: 0.4, bookish: 0.6, gamer: 0.6, foodie: 0.3 }, group: [2, 14], cost: [200, 500], minutes: 160, fixed: true, setting: "indoor", energy: 0.15, vibes: ["discover", "laugh"], social: 0.35, hours: h(9, 26), ticketed: { bms: "movies" } },
  standup_comedy: { title: "Stand-up comedy", blurb: "An open mic or a touring set, if one is on.", searchText: "comedy club", affinity: { party: 0.7, casual: 0.9, culture: 0.7, bookish: 0.5, foodie: 0.4 }, group: [2, 10], cost: [250, 800], minutes: 90, fixed: true, setting: "indoor", energy: 0.4, vibes: ["laugh"], social: 0.55, hours: h(17, 23), ticketed: { bms: "events", district: true } },
  live_music: { title: "Live music", blurb: "A gig or a venue with a band on.", searchText: "live music venue", affinity: { party: 0.9, culture: 0.8, foodie: 0.5, casual: 0.7 }, group: [2, 12], cost: [300, 1200], minutes: 120, setting: "both", energy: 0.65, vibes: ["celebrate", "discover"], social: 0.55, hours: h(18, 25), ticketed: { bms: "events", district: true } },
  theatre: { title: "A play", blurb: "Local theatre, often in small rooms and good value.", searchText: "theatre auditorium", affinity: { culture: 1, bookish: 0.9, casual: 0.4 }, group: [2, 10], cost: [200, 700], minutes: 110, fixed: true, setting: "indoor", energy: 0.2, vibes: ["discover"], social: 0.4, hours: h(16, 22), ticketed: { bms: "plays" } },
  club_night: { title: "Dancing", blurb: "A lounge or club. Check entry age and cover charge first.", searchText: "night club lounge", affinity: { party: 1, casual: 0.3 }, group: [2, 14], cost: [800, 2500], minutes: 150, setting: "indoor", energy: 0.95, vibes: ["celebrate"], social: 0.4, hours: h(20, 25), ticketed: { district: true } },
  karaoke: { title: "Karaoke", blurb: "Private room or open mic. Terrible singing encouraged.", searchText: "karaoke", affinity: { party: 0.95, casual: 0.8, gamer: 0.5, foodie: 0.5 }, group: [3, 12], cost: [400, 1000], minutes: 90, setting: "indoor", energy: 0.75, vibes: ["laugh", "celebrate"], social: 0.85, hours: h(16, 24) },
  sports_screening: { title: "Match screening", blurb: "A sports bar with a big screen, if there is a match on.", searchText: "sports bar live screening", affinity: { sports: 1, party: 0.7, casual: 0.7, foodie: 0.6 }, group: [2, 14], cost: [400, 1000], minutes: 120, setting: "indoor", energy: 0.5, vibes: ["celebrate", "talk"], social: 0.8, hours: h(12, 25) },
  bookstore: { title: "Bookshop browse", blurb: "Everyone picks one book for someone else.", searchText: "bookstore cafe", affinity: { bookish: 1, culture: 0.7, casual: 0.5, foodie: 0.3 }, group: [2, 6], cost: [0, 400], minutes: 60, setting: "indoor", energy: 0.1, vibes: ["talk", "discover"], social: 0.75, hours: h(10, 21) },
  museum: { title: "Museum visit", blurb: "Two galleries, not all of them.", searchText: "museum", affinity: { culture: 1, bookish: 0.9, casual: 0.4 }, group: [2, 10], cost: [50, 300], minutes: 90, setting: "indoor", energy: 0.25, vibes: ["discover", "talk"], social: 0.7, hours: h(10, 17), ticketed: { district: true } },
  art_gallery: { title: "Art gallery", blurb: "Usually free, and quiet enough to talk.", searchText: "art gallery", affinity: { culture: 1, bookish: 0.7, casual: 0.3 }, group: [2, 8], cost: [0, 150], minutes: 60, setting: "indoor", energy: 0.15, vibes: ["discover", "talk"], social: 0.75, hours: h(11, 19) },
  heritage_walk: { title: "Old city walk", blurb: "Pick one street, one monument, one snack.", searchText: "heritage monument", affinity: { culture: 1, bookish: 0.7, foodie: 0.6, casual: 0.7, sports: 0.3 }, group: [2, 10], cost: [0, 250], minutes: 90, setting: "outdoor", energy: 0.45, vibes: ["discover", "talk"], social: 0.9, hours: h(8, 18) },
  viewpoint: { title: "City viewpoint", blurb: "Best from an hour before sunset.", searchText: "sunset viewpoint", affinity: { casual: 0.9, culture: 0.6, bookish: 0.6, foodie: 0.4, party: 0.4 }, group: [2, 12], cost: [0, 150], minutes: 60, setting: "outdoor", energy: 0.25, vibes: ["talk", "discover"], social: 0.95, hours: h(6, 20) },
  park_picnic: { title: "Park and a picnic", blurb: "Pick up snacks on the way. Bring a frisbee or a deck of cards.", searchText: "public park", affinity: { casual: 1, bookish: 0.7, sports: 0.5, foodie: 0.5, culture: 0.3 }, group: [2, 16], cost: [0, 200], minutes: 75, setting: "outdoor", energy: 0.3, vibes: ["talk", "laugh"], social: 1, hours: h(6, 20) },
  pottery: { title: "Pottery workshop", blurb: "Hands-on and calm. Studios often need a call first.", searchText: "pottery studio", affinity: { culture: 0.95, bookish: 0.8, casual: 0.6, foodie: 0.3 }, group: [2, 8], cost: [600, 1500], minutes: 120, fixed: true, setting: "indoor", energy: 0.3, vibes: ["discover", "talk"], social: 0.8, hours: h(10, 20), ticketed: { district: true } },
  food_crawl: { title: "Food crawl", blurb: "Three stops, one thing to share at each.", searchText: "food street", affinity: { foodie: 1, casual: 0.8, culture: 0.6, party: 0.5 }, group: [2, 8], cost: [200, 500], minutes: 90, setting: "outdoor", energy: 0.45, vibes: ["discover", "talk", "laugh"], social: 0.95, hours: h(16, 24) },
  trampoline: { title: "Trampoline park", blurb: "An hour is plenty. Grip socks are usually sold there.", searchText: "trampoline park", affinity: { sports: 0.8, party: 0.7, gamer: 0.6, casual: 0.6 }, group: [2, 12], cost: [500, 1000], minutes: 60, fixed: true, setting: "indoor", energy: 1, vibes: ["laugh", "compete"], social: 0.6, hours: h(11, 21), ticketed: { district: true } },
};

export const FOODS: Record<FoodKind, KindDef> = {
  street_food: { title: "Street food", blurb: "Order one of everything and share.", searchText: "street food", affinity: { foodie: 1, casual: 0.9, culture: 0.7, party: 0.6, sports: 0.6, gamer: 0.6 }, group: [2, 8], cost: [100, 250], minutes: 45, setting: "outdoor", energy: 0.5, vibes: ["talk", "laugh", "discover"], social: 0.9, hours: h(11, 24) },
  cafe: { title: "Café", blurb: "Coffee, sandwiches and nobody rushing you.", searchText: "cafe", affinity: { bookish: 1, culture: 0.8, casual: 0.9, gamer: 0.6, foodie: 0.6 }, group: [2, 6], cost: [250, 500], minutes: 60, setting: "indoor", energy: 0.2, vibes: ["talk"], social: 1, hours: h(9, 23) },
  casual_indian: { title: "North Indian dinner", blurb: "Big table, shared curries, something for everyone.", searchText: "north indian restaurant", affinity: { foodie: 0.8, casual: 0.9, sports: 0.7, party: 0.6, culture: 0.6, gamer: 0.6, bookish: 0.5 }, group: [2, 14], cost: [300, 700], minutes: 75, setting: "indoor", energy: 0.4, vibes: ["talk", "celebrate"], social: 0.9, hours: h(12, 23) },
  south_indian: { title: "South Indian meal", blurb: "Fast, filling and kind to the budget.", searchText: "south indian restaurant", affinity: { foodie: 0.8, casual: 0.9, bookish: 0.7, culture: 0.6, sports: 0.6, gamer: 0.5 }, group: [2, 10], cost: [150, 350], minutes: 45, setting: "indoor", energy: 0.3, vibes: ["talk"], social: 0.8, hours: h(8, 23) },
  pizza_pasta: { title: "Pizza and pasta", blurb: "The easiest order for a group that can't agree.", searchText: "pizza restaurant", affinity: { gamer: 0.9, casual: 0.9, sports: 0.7, party: 0.7, foodie: 0.6, bookish: 0.5 }, group: [2, 12], cost: [350, 700], minutes: 60, setting: "indoor", energy: 0.4, vibes: ["talk", "laugh"], social: 0.9, hours: h(11, 23) },
  rooftop: { title: "Rooftop restaurant", blurb: "Go for the view, order to share.", searchText: "rooftop restaurant", affinity: { party: 0.9, foodie: 0.8, culture: 0.7, casual: 0.7 }, group: [2, 10], cost: [700, 1500], minutes: 90, setting: "outdoor", energy: 0.5, vibes: ["celebrate", "talk"], social: 0.8, hours: h(17, 24) },
  bar_food: { title: "Bar and small plates", blurb: "Snacks and drinks. Check the legal drinking age locally.", searchText: "gastropub", affinity: { party: 1, sports: 0.9, foodie: 0.6, gamer: 0.5, casual: 0.5 }, group: [2, 12], cost: [700, 1600], minutes: 90, setting: "indoor", energy: 0.7, vibes: ["celebrate", "laugh"], social: 0.75, hours: h(12, 25) },
  buffet: { title: "Buffet", blurb: "Fixed price, no splitting the bill.", searchText: "buffet restaurant", affinity: { foodie: 0.9, sports: 0.7, casual: 0.7, party: 0.6 }, group: [4, 20], cost: [700, 1400], minutes: 90, setting: "indoor", energy: 0.4, vibes: ["celebrate", "talk"], social: 0.8, hours: h(12, 23) },
  late_night: { title: "Late-night bites", blurb: "Rolls, momos or parathas after everything else shuts.", searchText: "late night food", affinity: { party: 0.9, gamer: 0.8, casual: 0.8, foodie: 0.7, sports: 0.6 }, group: [2, 8], cost: [150, 400], minutes: 45, setting: "both", energy: 0.5, vibes: ["laugh", "talk"], social: 0.85, hours: h(20, 27) },
  dessert: { title: "Dessert stop", blurb: "Kulfi, waffles or cake when nobody wants a full meal.", searchText: "dessert parlour", affinity: { casual: 0.9, foodie: 0.8, bookish: 0.7, culture: 0.6, gamer: 0.5, party: 0.5 }, group: [2, 8], cost: [150, 350], minutes: 40, setting: "indoor", energy: 0.3, vibes: ["talk", "laugh"], social: 0.9, hours: h(11, 24) },
  fine_dining: { title: "Fine dining", blurb: "Call ahead for a table at short notice.", searchText: "fine dining restaurant", affinity: { foodie: 1, culture: 0.8, party: 0.5, bookish: 0.5 }, group: [2, 6], cost: [1500, 3000], minutes: 105, setting: "indoor", energy: 0.2, vibes: ["celebrate", "talk"], social: 0.7, hours: h(12, 23) },
};

/** With only two or three hours, people stay a little less at each place. */
export function visitMinutes(k: KindDef, windowHours: number): number {
  const pace = k.fixed ? 1 : windowHours <= 2 ? 0.65 : windowHours <= 3 ? 0.85 : 1;
  return Math.max(Math.min(k.minutes, 30), Math.round((k.minutes * pace) / 5) * 5);
}
export const isFoodKind = (k: Kind): k is FoodKind => Object.hasOwn(FOODS, k);
export const getKind = (k: Kind): KindDef => (isFoodKind(k) ? FOODS[k] : ACTIVITIES[k]);
