import { z } from "zod";
import { ActivityKindSchema, FoodKindSchema, LATER_STARTS, KindSchema, ProviderIdSchema } from "./enums";
import { LinkSchema } from "./link";
import { TitleSchema } from "./watch";

export type { PlanLink } from "./link";

export const CRITERIA = ["personality", "group", "budget", "travel", "open", "setting", "energy", "mix"] as const;
export type Criterion = (typeof CRITERIA)[number];
const Unit = z.number().min(0).max(1);
export const BreakdownSchema = z.strictObject({
  personality: Unit, group: Unit, budget: Unit, travel: Unit, open: Unit, setting: Unit, energy: Unit, mix: Unit,
});
export type Breakdown = z.infer<typeof BreakdownSchema>;

export const AvailabilitySchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("open_now"), checkedAt: z.iso.datetime(), source: ProviderIdSchema }),
  z.strictObject({ status: z.literal("check_partner") }),
]);

/** One real place, shown as a card on our page. */
export const SpotSchema = z.strictObject({
  name: z.string().min(1).max(80),
  provider: ProviderIdSchema,
  /** Out of 5, as the source gave it. */
  rating: z.number().min(0).max(5).nullable(),
  reviews: z.int().min(0).nullable(),
  isNew: z.boolean(),
  priceLevel: z.int().min(0).max(4).nullable(),
  address: z.string().max(120).nullable(),
  distanceKm: z.number().min(0).nullable(),
  openNow: z.boolean().nullable(),
  link: LinkSchema,
});
export type Spot = z.infer<typeof SpotSchema>;

export const PlanItemSchema = z.strictObject({
  kind: KindSchema,
  title: z.string().max(80),
  blurb: z.string().max(160),
  /** Set only from a venue provider. null means the item is an idea, not a listing. */
  venue: z.strictObject({ name: z.string().max(80), provider: ProviderIdSchema }).nullable(),
  cost: z.strictObject({ min: z.number(), max: z.number() }),
  availability: AvailabilitySchema,
  links: z.array(LinkSchema).min(1).max(3),
  /** Best rated first. Empty without a venue source. Defaults keep plans saved before this existed readable. */
  spots: z.array(SpotSchema).max(5).default([]),
  /** Films in cinemas, for a movie plan. */
  titles: z.array(TitleSchema).max(5).default([]),
});
export type PlanItem = z.infer<typeof PlanItemSchema>;

export const PlanOptionSchema = z.strictObject({
  id: z.string().regex(/^[a-z_-]{1,120}$/),
  score: z.int().min(0).max(100),
  breakdown: BreakdownSchema,
  activity: PlanItemSchema,
  food: PlanItemSchema,
  backup: PlanItemSchema.nullable(),
  /** Always an estimate. No provider here quotes a price. */
  costPerPerson: z.strictObject({ min: z.number(), max: z.number() }),
  travel: z.strictObject({ minMinutes: z.int(), maxMinutes: z.int(), basis: z.enum(["live_traffic", "estimate"]) }),
  schedule: z.strictObject({ leave: z.iso.datetime(), activity: z.iso.datetime(), food: z.iso.datetime(), end: z.iso.datetime() }),
  reasons: z.array(z.string().max(160)).min(1).max(5),
  explanation: z.strictObject({ text: z.string().max(400), source: z.enum(["llm", "template"]) }),
});
export type PlanOption = z.infer<typeof PlanOptionSchema>;

/** Everything that fits the answers, not only the plans shown: the side menu. Best first. */
export const ChoiceSchema = z.strictObject({ kind: ActivityKindSchema, score: z.int().min(0).max(100), foods: z.array(FoodKindSchema).min(1).max(11) });
export type PlanChoice = z.infer<typeof ChoiceSchema>;

export const NOTICES = ["ideas_only", "provider_down", "closed_swapped", "shuffle_looped", "want_no_fit", "no_match"] as const;
export const PlanResponseSchema = z.strictObject({
  planId: z.uuid(),
  generatedAt: z.iso.datetime(),
  options: z.array(PlanOptionSchema).max(3),
  choices: z.array(ChoiceSchema).max(24),
  /** When nothing fits only because of the hour: the times that would work. */
  later: z.array(z.enum(LATER_STARTS)),
  notices: z.array(z.enum(NOTICES)),
  attributions: z.array(z.enum(["google", "geoapify", "tmdb"])),
  canSave: z.boolean(),
});
export type PlanResponse = z.infer<typeof PlanResponseSchema>;

export const ErrorResponseSchema = z.strictObject({
  error: z.strictObject({
    code: z.enum(["invalid_request", "forbidden", "not_found", "too_large", "rate_limited", "partner_unavailable", "server_error"]),
    message: z.string(),
    requestId: z.string(),
  }),
});
export type ErrorCode = z.infer<typeof ErrorResponseSchema>["error"]["code"];
