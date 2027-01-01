"use client";
import type { PlanRequestInput } from "@/lib/contracts/plan-request";
import type { StayInInput, StayInResponse } from "@/lib/contracts/watch";
import type { PlanResponse } from "@/lib/contracts/plan-response";

export type ClientError = { message: string; retryAfter: number | null };
export const isCustomError = (e: unknown): e is ClientError => typeof e === "object" && e !== null && "message" in e && "retryAfter" in e;

/** Talks to our own API only. The CSP's connect-src enforces the same thing. */
async function post<T>(path: "/api/recommendations" | "/api/plans" | "/api/stay-in", body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(25_000) });
  } catch {
    throw { message: "We couldn't reach the planner. Check your connection and try again.", retryAfter: null } satisfies ClientError;
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok || json === null) {
    const message = (json as { error?: { message?: unknown } } | null)?.error?.message;
    throw { message: typeof message === "string" ? message : "Something went wrong. Try again.", retryAfter: Number(res.headers.get("retry-after")) || null } satisfies ClientError;
  }
  return json as T;
}
/** One city's areas, or null if they couldn't be loaded. */
export async function getAreas(city: string): Promise<string | null> {
  try {
    const res = await fetch(`/api/areas/${encodeURIComponent(city)}`, { signal: AbortSignal.timeout(10_000) });
    const json = res.ok ? ((await res.json()) as { areas?: unknown }) : null;
    return typeof json?.areas === "string" ? json.areas : null;
  } catch {
    return null;
  }
}
export const postPlan = (body: PlanRequestInput) => post<PlanResponse>("/api/recommendations", body);
export const postStayIn = (body: StayInInput) => post<StayInResponse>("/api/stay-in", body);
export const savePlan = (planId: string, optionId: string) => post<{ id: string }>("/api/plans", { planId, optionId });
