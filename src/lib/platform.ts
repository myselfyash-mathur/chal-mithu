import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/** Cloudflare bindings, or nothing when running without them (unit tests). */
export function platform(): Partial<CloudflareEnv> {
  try {
    return getCloudflareContext().env;
  } catch {
    return {};
  }
}
