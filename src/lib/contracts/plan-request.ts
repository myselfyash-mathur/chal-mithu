import { z } from "zod";
import "@/lib/catalog/areas.server"; // so area ids are checked against the full list
import { coarse, findCity, getLocality, HERE, kmFromCity, MAX_KM_FROM_CITY } from "@/lib/catalog/cities";
import { ActivityKindSchema, FoodKindSchema, BUDGETS, DURATIONS, ENERGIES, GROUP_MAX, GROUP_MIN, KindSchema, RADII, SETTINGS, STARTS, VIBES } from "./enums";

const Weight = z.union([z.literal(1), z.literal(2), z.literal(3)]);

/**
 * The only body the recommendation endpoint accepts. Every field is an enum or a
 * bounded integer: there is deliberately no free-text field anywhere in it.
 */
export const PlanRequestSchema = z
  .strictObject({
    city: z.string().max(60).regex(/^[a-z-]+$/).refine((id) => findCity(id) !== null, "Unknown city"),
    locality: z.string().min(1).max(48).regex(/^[a-z0-9-]+$/),
    /** Only with locality "here". Rounded to about 1 km here too, whatever the browser sent. */
    near: z.strictObject({ lat: z.number().min(6).max(38), lng: z.number().min(68).max(98) }).transform(coarse).optional(),
    groupSize: z.int().min(GROUP_MIN).max(GROUP_MAX),
    /** 1 = a few of us, 2 = about half, 3 = most of us. */
    personalities: z
      .strictObject({
        party: Weight.optional(), sports: Weight.optional(), bookish: Weight.optional(), foodie: Weight.optional(),
        culture: Weight.optional(), gamer: Weight.optional(), casual: Weight.optional(),
      })
      .refine((p) => Object.values(p).some((v) => v !== undefined), "Pick at least one personality"),
    budgetPerPerson: z.literal([...BUDGETS]),
    startsIn: z.enum(STARTS),
    durationHours: z.literal([...DURATIONS]),
    radiusKm: z.literal([...RADII]),
    setting: z.enum(SETTINGS),
    energy: z.enum(ENERGIES),
    vibe: z.enum(VIBES),
    /** Activities people asked for. Empty means surprise us. */
    want: z.array(ActivityKindSchema).max(24).default([]),
    /** A kind of meal picked from the side menu. */
    eat: FoodKindSchema.optional(),
    /** Kinds already shown, so a shuffle moves on. */
    exclude: z.array(KindSchema).max(24).default([]),
    shuffle: z.int().min(0).max(50).default(0),
  })
  .refine((r) => (r.locality === HERE ? !!r.near && kmFromCity(r.city, r.near) <= MAX_KM_FROM_CITY : !r.near && getLocality(r.city, r.locality) !== null), { path: ["locality"], message: "Unknown locality for this city" });

export type PlanRequest = z.infer<typeof PlanRequestSchema>;
export type PlanRequestInput = z.input<typeof PlanRequestSchema>;
