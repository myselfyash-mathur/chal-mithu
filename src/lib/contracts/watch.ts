import { z } from "zod";
import { LinkSchema } from "./link";

export const COMPANY = ["solo", "friends", "family"] as const;
export const YOUNGEST = ["under7", "7to12", "13to15", "16to17", "adult"] as const;
export const WATCH_TYPES = ["movie", "series", "either"] as const;
export const WATCH_LANGUAGES = ["any", "hi", "en", "ta", "te", "ml", "ko"] as const;
export const MOODS = ["comfort", "laugh", "thrill", "adventure", "romance", "learn"] as const;
export type Mood = (typeof MOODS)[number];
export type Company = (typeof COMPANY)[number];

export const StayInRequestSchema = z.strictObject({
  company: z.enum(COMPANY),
  /** Always asked, never assumed. */
  youngest: z.enum(YOUNGEST),
  /** With family, hold everything to 13+ unless the person turns this off. */
  familySafe: z.boolean().default(true),
  type: z.enum(WATCH_TYPES),
  language: z.enum(WATCH_LANGUAGES),
  mood: z.enum(MOODS),
  era: z.enum(["latest", "older"]).default("latest"),
  shuffle: z.int().min(0).max(50).default(0),
});
export type StayInRequest = z.infer<typeof StayInRequestSchema>;
export type StayInInput = z.input<typeof StayInRequestSchema>;

const AGE_CAP = { under7: 0, "7to12": 7, "13to15": 13, "16to17": 16, adult: 18 } as const;
/** Latest covers this year and the two before it. */
export const latestFrom = (now: Date) => `${now.getUTCFullYear() - 2}-01-01`;
/** The highest minimum age a title may carry for this room. */
export const ageCap = (r: Pick<StayInRequest, "company" | "youngest" | "familySafe">) =>
  Math.min(AGE_CAP[r.youngest], r.company === "family" && r.familySafe ? 13 : 18);

export const POSTER_FILE = /^[A-Za-z0-9]{16,48}\.jpg$/;
export const TitleSchema = z.strictObject({
  id: z.string().regex(/^(movie|series|pick)-[a-z0-9-]{1,60}$/),
  type: z.enum(["movie", "series"]),
  name: z.string().min(1).max(120),
  year: z.int().min(1900).max(2100).nullable(),
  released: z.iso.date().nullable(),
  /** Out of 10. null for our own picks, which never show an invented rating. */
  rating: z.number().min(0).max(10).nullable(),
  votes: z.int().min(0).nullable(),
  isNew: z.boolean(),
  minAge: z.int().min(0).max(18).nullable(),
  certificate: z.string().max(24).nullable(),
  runtime: z.int().positive().max(1000).nullable(),
  overview: z.string().max(280),
  poster: z.string().regex(POSTER_FILE).nullable(),
  streamingOn: z.array(z.string().max(40)).max(4),
  link: LinkSchema.nullable(),
});
export type Title = z.infer<typeof TitleSchema>;

export const StayInResponseSchema = z.strictObject({
  generatedAt: z.iso.datetime(),
  ageCap: z.int().min(0).max(18),
  titles: z.array(TitleSchema).max(5),
  activities: z.array(z.strictObject({ id: z.string().max(40), title: z.string().max(80), blurb: z.string().max(200) })).max(3),
  snack: z.strictObject({
    title: z.string().max(80), blurb: z.string().max(200), link: LinkSchema,
    items: z.array(z.strictObject({ name: z.string().max(40), links: z.array(LinkSchema).length(2) })).max(6),
  }),
  notices: z.array(z.enum(["our_picks", "ratings_down", "few_matches", "topped_up"])),
  attributions: z.array(z.enum(["tmdb"])),
});
export type StayInResponse = z.infer<typeof StayInResponseSchema>;
