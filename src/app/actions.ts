"use server";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { EmptyActionSchema, SavedPlanIdSchema } from "@/lib/contracts/saved";
import { errorMessage, logger } from "@/lib/logger";
import { clearSession, deleteSaved } from "@/lib/plans/saved";
import { enforceLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/lib/security/request";
import { parseSessionId, sessionCookieName, sessionCookieOptions } from "@/lib/security/session";
import { kv } from "@/lib/store/kv";

export type ActionResult = { ok: boolean; message: string };
const FAILED: ActionResult = { ok: false, message: "That didn't work. Try again in a moment." };

/** Next.js checks Origin against Host for server actions. Rate limit and validation are ours. */
async function guarded(run: (sid: string | null) => Promise<ActionResult>): Promise<ActionResult> {
  try {
    const sid = parseSessionId((await cookies()).get(sessionCookieName())?.value);
    const allowed = await enforceLimit("write", { ip: clientIp(await headers()), session: sid ?? undefined });
    if (!allowed.ok) return { ok: false, message: "Too many requests. Wait a minute, then try again." };
    return await run(sid);
  } catch (e) {
    logger.error("action.failed", { requestId: randomUUID(), error: errorMessage(e) });
    return FAILED;
  }
}

export async function deletePlanAction(input: unknown): Promise<ActionResult> {
  return guarded(async (sid) => {
    const id = SavedPlanIdSchema.safeParse(input);
    if (!id.success || !sid) return FAILED;
    const done = await deleteSaved(sid, id.data);
    revalidatePath("/saved");
    return done ? { ok: true, message: "Plan deleted." } : FAILED;
  });
}

export async function clearMyDataAction(input: unknown): Promise<ActionResult> {
  return guarded(async (sid) => {
    if (!EmptyActionSchema.safeParse(input).success) return FAILED;
    if (sid) await clearSession(kv(), sid);
    // __Host- cookies are only replaced by one with matching attributes.
    (await cookies()).set(sessionCookieName(), "", { ...sessionCookieOptions(), maxAge: 0 });
    revalidatePath("/saved");
    return { ok: true, message: "Your saved plans and session are deleted." };
  });
}
