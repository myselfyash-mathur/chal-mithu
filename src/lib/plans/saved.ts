import "server-only";
import { z } from "zod";
import "@/lib/catalog/areas.server"; // saved plans name their area
import { findCity, getLocality, HERE, placeLabel } from "@/lib/catalog/cities";
import { getKind } from "@/lib/catalog/kinds";
import { PlanOptionSchema, type PlanItem, type PlanOption, type PlanResponse } from "@/lib/contracts/plan-response";
import type { PlanRequest } from "@/lib/contracts/plan-request";
import { AppError } from "@/lib/errors";
import { platform } from "@/lib/platform";
import { hashId, SESSION_MAX_AGE } from "@/lib/security/session";
import type { Kv } from "@/lib/store/kv";

export const savingEnabled = () => !!platform().DB;
function db(): D1Database {
  const { DB } = platform();
  if (!DB) throw new AppError("not_found", "Saving is not configured");
  return DB;
}

const MAX_SAVED = 20;
const Pending = z.array(z.strictObject({
  planId: z.uuid(), city: z.string().max(60), locality: z.string().max(48), options: z.array(PlanOptionSchema),
}));
const pendingKey = (sid: string) => `pending:${hashId(sid)}`;

/**
 * Google content may not be stored, and Swiggy's terms for it are not public, so names,
 * prices, live status and traffic time from both are removed here. Google Maps links keep
 * working because place ids may be kept. Geoapify's data is OpenStreetMap's, which may be stored with credit.
 */
export function storable(o: PlanOption): PlanOption {
  const item = (i: PlanItem): PlanItem => {
    const keep = i.venue === null || i.venue.provider === "geoapify";
    const [min, max] = getKind(i.kind).cost;
    return {
      ...i, availability: { status: "check_partner" }, venue: keep ? i.venue : null, cost: keep ? i.cost : { min, max },
      spots: i.spots.filter((s) => s.provider === "geoapify"),
      titles: [], // TMDB data may not be kept past six months, and a saved plan can be
      // This Maps link has the restaurant's name in it. The Dineout link does not.
      links: i.venue?.provider === "swiggy" ? i.links.filter((l) => l.label !== "Open in Maps") : i.links,
    };
  };
  const activity = item(o.activity), food = item(o.food);
  return {
    ...o, activity, food, backup: o.backup ? item(o.backup) : null,
    costPerPerson: { min: activity.cost.min + food.cost.min, max: activity.cost.max + food.cost.max },
    reasons: o.reasons.filter((r) => !r.includes("open right now")),
    travel: { ...o.travel, basis: "estimate" },
  };
}

/** Holds the last few plans for 30 minutes so "save" can refer to one by id. */
export async function rememberPending(kv: Kv, sid: string, r: PlanRequest, res: PlanResponse) {
  if (!res.canSave || res.options.length === 0) return;
  const before = await readPending(kv, sid);
  const entry = { planId: res.planId, city: r.city, locality: r.locality, options: res.options.map(storable) };
  await kv.set(pendingKey(sid), JSON.stringify([entry, ...before].slice(0, 5)), 1800);
}
async function readPending(kv: Kv, sid: string) {
  const raw = await kv.get(pendingKey(sid));
  const parsed = Pending.safeParse(raw ? JSON.parse(raw) : []);
  return parsed.success ? parsed.data : [];
}

export async function savePlan(kv: Kv, sid: string, planId: string, optionId: string): Promise<string> {
  const entry = (await readPending(kv, sid)).find((e) => e.planId === planId);
  const option = entry?.options.find((o) => o.id === optionId);
  if (!entry || !option) throw new AppError("not_found", "Pending plan missing");
  const session = hashId(sid), id = crypto.randomUUID(), now = Date.now();
  // batch() is one transaction: all of it happens or none of it does.
  await db().batch([
    db().prepare("INSERT INTO session (id, created_at, expires_at) VALUES (?1, ?2, ?3) ON CONFLICT (id) DO UPDATE SET expires_at = ?3").bind(session, now, now + SESSION_MAX_AGE * 1000),
    db().prepare("INSERT INTO saved_plan (id, session_id, city, locality, plan, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(id, session, entry.city, entry.locality, JSON.stringify(option), now),
    db().prepare("DELETE FROM saved_plan WHERE session_id = ?1 AND id NOT IN (SELECT id FROM saved_plan WHERE session_id = ?1 ORDER BY created_at DESC LIMIT ?2)").bind(session, MAX_SAVED),
  ]);
  return id;
}

export type SavedView = { id: string; place: string; option: PlanOption };
export async function listSaved(sid: string): Promise<SavedView[]> {
  const { results } = await db().prepare(
    "SELECT p.id, p.city, p.locality, p.plan FROM saved_plan p JOIN session s ON s.id = p.session_id WHERE p.session_id = ?1 AND s.expires_at > ?2 ORDER BY p.created_at DESC LIMIT ?3",
  ).bind(hashId(sid), Date.now(), MAX_SAVED).all<{ id: string; city: string; locality: string; plan: string }>();
  return results.flatMap((row) => {
    // Stored JSON is re-validated, links included: the database is not trusted to be clean.
    const option = PlanOptionSchema.safeParse(JSON.parse(row.plan));
    if (!option.success || !findCity(row.city) || (row.locality !== HERE && !getLocality(row.city, row.locality))) return [];
    return [{ id: row.id, place: placeLabel(row.city, row.locality), option: option.data }];
  });
}
/** Scoped to the caller's session, so another person's plan id does nothing. */
export async function deleteSaved(sid: string, planId: string): Promise<boolean> {
  const { meta } = await db().prepare("DELETE FROM saved_plan WHERE id = ?1 AND session_id = ?2").bind(planId, hashId(sid)).run();
  return meta.changes > 0;
}
export async function clearSession(kv: Kv, sid: string) {
  if (savingEnabled()) await db().batch([
    db().prepare("DELETE FROM saved_plan WHERE session_id = ?1").bind(hashId(sid)),
    db().prepare("DELETE FROM session WHERE id = ?1").bind(hashId(sid)),
  ]);
  await kv.del(pendingKey(sid));
}
