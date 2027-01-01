import "server-only";
import { env } from "@/lib/env";
import { platform } from "@/lib/platform";
import { MemoryKv, type Kv } from "@/lib/store/kv";
import { hashId } from "./session";

export type LimitName = "page" | "poster" | "recommend" | "write";
type Rule = { limit: number; windowSeconds: number };
/**
 * IP limits are looser than session limits because Indian mobile networks put many
 * people behind one address. Session limits alone are not enough: a client can
 * throw its cookie away, so both always apply.
 */
export const LIMITS: Record<LimitName, { ip: Rule; session?: Rule }> = {
  page: { ip: { limit: 240, windowSeconds: 60 } },
  poster: { ip: { limit: 300, windowSeconds: 60 } },
  recommend: { ip: { limit: 40, windowSeconds: 60 }, session: { limit: 12, windowSeconds: 60 } },
  write: { ip: { limit: 40, windowSeconds: 60 }, session: { limit: 20, windowSeconds: 60 } },
};

export async function checkRateLimit(kv: Kv, name: LimitName, who: { ip: string; session?: string }) {
  const rules = LIMITS[name];
  const hits = [
    kv.hit(`rl:${name}:ip:${hashId(who.ip)}`, rules.ip.windowSeconds).then((r) => ({ ...r, limit: rules.ip.limit })),
    ...(rules.session && who.session
      ? [kv.hit(`rl:${name}:s:${hashId(who.session)}`, rules.session.windowSeconds).then((r) => ({ ...r, limit: rules.session!.limit }))]
      : []),
  ];
  const blocked = (await Promise.all(hits)).filter((h) => h.count > h.limit);
  return blocked.length === 0 ? { ok: true as const } : { ok: false as const, retryAfter: Math.max(...blocked.map((b) => b.resetIn)) };
}

const local = new MemoryKv();
/** The same limits are declared in wrangler.jsonc; a unit test keeps the two in step. */
export const LIMIT_BINDINGS = {
  page: { ip: "RL_PAGE" }, poster: { ip: "RL_POSTER" }, recommend: { ip: "RL_RECOMMEND_IP", session: "RL_RECOMMEND_SESSION" }, write: { ip: "RL_WRITE_IP", session: "RL_WRITE_SESSION" },
} as const satisfies Record<LimitName, { ip: string; session?: string }>;

/** Uses Cloudflare's rate limiter in production and memory in development. */
export async function enforceLimit(name: LimitName, who: { ip: string; session?: string }): Promise<{ ok: true } | { ok: false; retryAfter: number }> {
  const names: { ip: string; session?: string } = LIMIT_BINDINGS[name];
  const bindings = platform() as Record<string, RateLimit | undefined>;
  const byIp = bindings[names.ip];
  if (!byIp) {
    // Fail closed: a deployment without its limiter is misconfigured.
    if (env().NODE_ENV === "production") throw new Error(`Missing rate limit binding ${names.ip}`);
    return checkRateLimit(local, name, who);
  }
  const bySession = names.session && who.session ? bindings[names.session] : undefined;
  const results = await Promise.all([byIp.limit({ key: hashId(who.ip) }), ...(bySession ? [bySession.limit({ key: hashId(who.session!) })] : [])]);
  return results.every((r) => r.success) ? { ok: true } : { ok: false, retryAfter: 60 };
}
