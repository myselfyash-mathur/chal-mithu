import "server-only";
import { kv } from "@/lib/store/kv";
/**
 * Daily totals only: no IP address, no session, no city, no third party. There is
 * nothing here to anonymise, sell or share.
 */
export async function count(event: "plan_generated" | "stay_in_generated" | "plan_saved" | "no_match") {
  await kv().hit(`stat:${new Date().toISOString().slice(0, 10)}:${event}`, 60 * 60 * 24 * 40).catch(() => undefined);
}
