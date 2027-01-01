import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import type { ErrorCode } from "@/lib/contracts/plan-response";
import { AppError, publicError } from "@/lib/errors";
import { errorMessage, logger } from "@/lib/logger";
import { API_CSP } from "@/lib/security/headers";
import { collectStrings, reportInjection } from "@/lib/security/injection";
import { enforceLimit, type LimitName } from "@/lib/security/rate-limit";
import { clientIp, corsHeaders, isTrustedOrigin } from "@/lib/security/request";
import { newSessionId, parseSessionId, sessionCookieName, sessionCookieOptions } from "@/lib/security/session";

export const MAX_BODY_BYTES = 4096;
export type ApiContext = { requestId: string; sid: string };

/** The one path into every API route: origin, rate limit, session, errors, headers. */
export function api<P = unknown>(limit: LimitName, handler: (req: NextRequest, ctx: ApiContext, params: P) => Promise<NextResponse>) {
  return async (req: NextRequest, route: { params: Promise<P> }): Promise<NextResponse> => {
    const requestId = randomUUID();
    let res: NextResponse;
    try {
      if (!isTrustedOrigin(req.headers)) throw new AppError("forbidden", "Origin not allowed");
      const existing = parseSessionId(req.cookies.get(sessionCookieName())?.value);
      const sid = existing ?? newSessionId();
      const allowed = await enforceLimit(limit, { ip: clientIp(req.headers), session: existing ?? undefined });
      if (!allowed.ok) throw new AppError("rate_limited", "", allowed.retryAfter);
      res = await handler(req, { requestId, sid }, await route.params);
      if (!existing) res.cookies.set(sessionCookieName(), sid, sessionCookieOptions());
    } catch (e) {
      res = errorResponse(e, requestId);
    }
    for (const [k, v] of Object.entries(corsHeaders(req.headers))) res.headers.set(k, v);
    return finish(res, requestId);
  };
}
export function preflight(req: NextRequest) {
  return finish(new NextResponse(null, { status: 204, headers: corsHeaders(req.headers) }), randomUUID());
}
function finish(res: NextResponse, requestId: string) {
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Content-Security-Policy", API_CSP);
  res.headers.set("X-Request-Id", requestId);
  return res;
}
function errorResponse(e: unknown, requestId: string) {
  const err = e instanceof AppError ? e : null;
  const code: ErrorCode = err?.code ?? "server_error";
  const { status, message } = publicError(code);
  // Three kinds in the log: the caller's mistake, a partner's failure, ours.
  const fault = code === "server_error" ? "server" : code === "partner_unavailable" ? "provider" : "user";
  (fault === "user" ? logger.info : logger.error)("request.failed", { requestId, code, fault, detail: err ? err.detail : errorMessage(e) });
  return NextResponse.json({ error: { code, message, requestId } }, { status, headers: err?.retryAfter ? { "Retry-After": String(err.retryAfter) } : {} });
}

/** Reads at most MAX_BODY_BYTES, whatever Content-Length claims, then validates. */
export async function readBody<S extends z.ZodType>(req: Request, schema: S, requestId: string): Promise<z.output<S>> {
  if (req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") throw new AppError("invalid_request", "Content type");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) throw new AppError("too_large");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.byteLength) > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new AppError("too_large");
    }
    chunks.push(value);
  }
  let json: unknown;
  try {
    json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new AppError("invalid_request", "Not JSON");
  }
  const parsed = schema.safeParse(json);
  if (parsed.success) return parsed.data;
  reportInjection("request", collectStrings(json).join("\n"), requestId);
  // Field names from our schema and rule codes only. Submitted values stay out of the log.
  throw new AppError("invalid_request", parsed.error.issues.slice(0, 5).map((i) => `${i.code}@${i.code === "unrecognized_keys" ? "root" : i.path.join(".")}`).join(" "));
}
