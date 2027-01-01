import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { env, sessionSecret } from "@/lib/env";

/** Keyed hash, so stored ids cannot be turned back into a cookie or an IP address. */
export function hashId(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("hex");
}
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
const FORMAT = /^[A-Za-z0-9_-]{43}$/;

/** The __Host- prefix makes browsers insist on Secure, Path=/ and no Domain. */
export const sessionCookieName = () => (env().NODE_ENV === "production" ? "__Host-lmpp_sid" : "lmpp_sid");
export const sessionCookieOptions = () =>
  ({ httpOnly: true, secure: env().NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE }) as const;

export const newSessionId = () => randomBytes(32).toString("base64url");
export const parseSessionId = (raw: string | undefined) => (raw && FORMAT.test(raw) ? raw : null);
