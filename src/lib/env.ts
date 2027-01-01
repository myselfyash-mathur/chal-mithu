import "server-only";
import { z } from "zod";
import { platform } from "./platform";

const flag = z.enum(["true", "false"]).default("false").transform((v) => v === "true");
const optional = z.string().trim().transform((v) => v || undefined).optional();
const origin = z.string().refine((v) => URL.canParse(v) && /^https?:$/.test(new URL(v).protocol) && new URL(v).origin === v, "Must be an origin with no path");

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    APP_ORIGIN: origin.default("http://localhost:3000"),
    SESSION_SECRET: optional,
    ALLOWED_ORIGINS: z.string().default("").transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean)).pipe(z.array(origin)),
    GOOGLE_MAPS_API_KEY: optional,
    GEOAPIFY_API_KEY: optional,
    SWIGGY_PARTNER_APPROVED: flag,
    SWIGGY_MCP_ACCESS_TOKEN: optional,
    ANTHROPIC_API_KEY: optional,
    LLM_MODEL: z.string().regex(/^[a-z0-9.-]{3,64}$/).default("claude-haiku-5-5"),
    TMDB_READ_TOKEN: optional,
    DEMO_VENUES: flag,
  })
  .superRefine((e, ctx) => {
    const need = (ok: unknown, path: string, message: string) => {
      if (!ok) ctx.addIssue({ code: "custom", path: [path], message });
    };
    if (e.SESSION_SECRET) need(e.SESSION_SECRET.length >= 32, "SESSION_SECRET", "Use at least 32 characters");
    if (e.NODE_ENV !== "production") return;
    need(e.SESSION_SECRET, "SESSION_SECRET", "Required in production");
    need(!e.DEMO_VENUES, "DEMO_VENUES", "Fictional venues are not allowed in production");
    const host = new URL(e.APP_ORIGIN); // already validated above
    need(host.protocol === "https:" || host.hostname === "localhost", "APP_ORIGIN", "Must be https in production");
  });
export type Env = z.infer<typeof EnvSchema>;

let cached: Env | undefined;
export function env(): Env {
  if (cached) return cached;
  // Settings and secrets arrive as Worker bindings. Keep only the text ones.
  const bound = Object.fromEntries(Object.entries(platform()).filter(([, v]) => typeof v === "string"));
  // In "next dev" the production address from wrangler.jsonc would reject every local request.
  if (process.env.NODE_ENV === "development" && !String(bound.APP_ORIGIN).startsWith("http://localhost")) delete bound.APP_ORIGIN;
  const parsed = EnvSchema.safeParse({ ...process.env, ...bound, NODE_ENV: process.env.NODE_ENV });
  if (!parsed.success) {
    // Names and rules only, never values.
    throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => `${i.path.join(".")} (${i.message})`).join("; ")}`);
  }
  return (cached = parsed.data);
}
export function sessionSecret(): string {
  return env().SESSION_SECRET ?? "development-only-secret-not-for-production";
}
