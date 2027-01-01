import { BookOpen, Coffee, Gamepad2, Landmark, Martini, Trophy, UtensilsCrossed, type LucideIcon } from "lucide-react";
import type { Personality, Vibe } from "@/lib/contracts/enums";
import type { Criterion } from "@/lib/contracts/plan-response";

export const PEOPLE_CARDS: Record<Personality, { label: string; note: string; icon: LucideIcon }> = {
  party: { label: "Party people", note: "Loud, late, up for dancing", icon: Martini },
  sports: { label: "Sports fans", note: "Playing or watching", icon: Trophy },
  bookish: { label: "Bookish or introverted", note: "Small tables, low noise", icon: BookOpen },
  foodie: { label: "Foodies", note: "The meal is the plan", icon: UtensilsCrossed },
  culture: { label: "Culture and arts", note: "Museums, plays, old streets", icon: Landmark },
  gamer: { label: "Gamers", note: "Board, arcade or console", icon: Gamepad2 },
  casual: { label: "Easygoing", note: "Happy with most things", icon: Coffee },
};
export const WEIGHT_LABEL = { 1: "A few", 2: "Half", 3: "Most" } as const;
export const START_LABEL = { now: "Right now", "1h": "In 1 hour", "2h": "In 2 hours", "3h": "In 3 hours" } as const;
export const SETTING_LABEL = { either: "Either", indoor: "Indoor", outdoor: "Outdoor" } as const;
export const ENERGY_LABEL = { chill: "Take it easy", balanced: "Somewhere between", high: "Get moving" } as const;
export const VIBE_LABEL: Record<Vibe, string> = { talk: "Catch up", laugh: "Laugh a lot", compete: "Compete", discover: "See something new", celebrate: "Celebrate" };
export const WANT_LABEL = { play: "Play games", move: "Get sporty", watch: "Watch something", party: "Party", explore: "Explore", unwind: "Unwind" } as const;
export const CRITERION_LABEL: Record<Criterion, string> = {
  personality: "Suits your people", group: "Group size", budget: "Budget", travel: "Travel time", open: "Opening hours", setting: "Indoor or outdoor", energy: "Energy and vibe", mix: "Nobody left out",
};
