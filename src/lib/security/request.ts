import "server-only";
import { isIP } from "node:net";
import { env } from "@/lib/env";

/** Cloudflare sets this header itself and replaces anything a client sends. */
export function clientIp(headers: Headers): string {
  const ip = headers.get("cf-connecting-ip") ?? "";
  return isIP(ip) ? ip : "unknown";
}

export const allowedOrigins = () => new Set([env().APP_ORIGIN, ...env().ALLOWED_ORIGINS]);

/** For state-changing or costly requests: the Origin header must be present and listed. */
export function isTrustedOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  return origin !== null && allowedOrigins().has(origin);
}
export function corsHeaders(headers: Headers): Record<string, string> {
  const origin = headers.get("origin");
  if (!origin || !allowedOrigins().has(origin)) return { Vary: "Origin" };
  return {
    Vary: "Origin", "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS", "Access-Control-Allow-Headers": "content-type", "Access-Control-Max-Age": "600",
  };
}
