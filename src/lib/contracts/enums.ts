import { z } from "zod";

export const PERSONALITIES = ["party", "sports", "bookish", "foodie", "culture", "gamer", "casual"] as const;
export const PersonalitySchema = z.enum(PERSONALITIES);
export type Personality = z.infer<typeof PersonalitySchema>;

export const BUDGETS = [300, 600, 1000, 2000, 3500] as const;
export const DURATIONS = [2, 3, 4, 6] as const;
export const RADII = [3, 5, 10, 20] as const;
/** Fixed times on the next day out. Before 5 am that is later the same date. */
export const LATER_STARTS = ["next_morning", "next_afternoon", "next_evening"] as const;
export type LaterStart = (typeof LATER_STARTS)[number];
export const STARTS = ["now", "1h", "2h", "3h", ...LATER_STARTS] as const;
export const isLater = (s: (typeof STARTS)[number]): s is LaterStart => (LATER_STARTS as readonly string[]).includes(s);
export const SETTINGS = ["indoor", "outdoor", "either"] as const;
export const ENERGIES = ["chill", "balanced", "high"] as const;
export const VIBES = ["talk", "laugh", "compete", "discover", "celebrate"] as const;
export type Vibe = (typeof VIBES)[number];
export const GROUP_MIN = 2;
export const GROUP_MAX = 20;

export const ACTIVITY_KINDS = [
  "bowling", "arcade", "board_games", "escape_room", "go_karting", "turf_football", "badminton", "pool_snooker",
  "movie", "standup_comedy", "live_music", "theatre", "club_night", "karaoke", "sports_screening",
  "bookstore", "museum", "art_gallery", "heritage_walk", "viewpoint", "park_picnic", "pottery", "food_crawl", "trampoline",
] as const;
export const FOOD_KINDS = [
  "street_food", "cafe", "casual_indian", "south_indian", "pizza_pasta", "rooftop", "bar_food", "buffet", "late_night", "dessert", "fine_dining",
] as const;
/** What people say they feel like doing, and the activities behind it. */
export const WANTS = {
  play: ["bowling", "arcade", "board_games", "escape_room", "pool_snooker"],
  move: ["turf_football", "badminton", "go_karting", "trampoline"],
  watch: ["movie", "standup_comedy", "theatre", "sports_screening"],
  party: ["live_music", "club_night", "karaoke"],
  explore: ["museum", "art_gallery", "heritage_walk", "viewpoint", "food_crawl"],
  unwind: ["bookstore", "park_picnic", "pottery"],
} as const satisfies Record<string, readonly (typeof ACTIVITY_KINDS)[number][]>;
export const ActivityKindSchema = z.enum(ACTIVITY_KINDS);
export const FoodKindSchema = z.enum(FOOD_KINDS);
export const KindSchema = z.enum([...ACTIVITY_KINDS, ...FOOD_KINDS]);
export type ActivityKind = z.infer<typeof ActivityKindSchema>;
export type FoodKind = z.infer<typeof FoodKindSchema>;
export type Kind = z.infer<typeof KindSchema>;

export const PROVIDER_IDS = ["bookmyshow", "district", "swiggy", "google", "geoapify", "catalog", "demo"] as const;
export const ProviderIdSchema = z.enum(PROVIDER_IDS);
export type ProviderId = z.infer<typeof ProviderIdSchema>;
