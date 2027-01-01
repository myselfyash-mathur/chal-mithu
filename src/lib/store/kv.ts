import "server-only";
import { errorMessage, logger } from "@/lib/logger";
import { platform } from "@/lib/platform";

export interface Kv {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Fixed-window counter. Returns the new count and the seconds left. */
  hit(key: string, windowSeconds: number): Promise<{ count: number; resetIn: number }>;
}

export class MemoryKv implements Kv {
  private map = new Map<string, { value: string; expires: number }>();
  constructor(private now: () => number = Date.now, private maxEntries = 20_000) {}
  private live(key: string) {
    const e = this.map.get(key);
    if (e && e.expires <= this.now()) {
      this.map.delete(key);
      return undefined;
    }
    return e;
  }
  private put(key: string, value: string, expires: number) {
    if (!this.map.has(key) && this.map.size >= this.maxEntries) {
      for (const [k, e] of this.map) if (e.expires <= this.now()) this.map.delete(k);
      if (this.map.size >= this.maxEntries) this.map.delete(this.map.keys().next().value!);
    }
    this.map.set(key, { value, expires });
  }
  async get(key: string) {
    return this.live(key)?.value ?? null;
  }
  async set(key: string, value: string, ttl: number) {
    this.put(key, value, this.now() + ttl * 1000);
  }
  async del(key: string) {
    this.map.delete(key);
  }
  async hit(key: string, windowSeconds: number) {
    const e = this.live(key);
    const expires = e?.expires ?? this.now() + windowSeconds * 1000;
    const count = Number(e?.value ?? 0) + 1;
    this.put(key, String(count), expires);
    return { count, resetIn: Math.max(1, Math.ceil((expires - this.now()) / 1000)) };
  }
}

/**
 * Cloudflare D1. A cache failure is a cache miss, never a failed plan. Deleting is a
 * privacy promise, so del() lets the caller know if it did not happen.
 */
export class D1Kv implements Kv {
  constructor(private db: D1Database, private now: () => number = Date.now) {}
  private async attempt<T>(op: () => Promise<T>, otherwise: T): Promise<T> {
    try {
      return await op();
    } catch (e) {
      logger.error("store.unavailable", { error: errorMessage(e) });
      return otherwise;
    }
  }
  get = (key: string) =>
    this.attempt(async () => (await this.db.prepare("SELECT value FROM kv WHERE key = ?1 AND expires_at > ?2").bind(key, this.now()).first<{ value: string }>())?.value ?? null, null);
  set = (key: string, value: string, ttl: number) =>
    this.attempt(async () => void (await this.db.prepare("INSERT INTO kv (key, value, expires_at) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET value = ?2, expires_at = ?3").bind(key, value, this.now() + ttl * 1000).run()), undefined);
  del = async (key: string) => void (await this.db.prepare("DELETE FROM kv WHERE key = ?1").bind(key).run());
  hit = async (key: string, windowSeconds: number) => {
    const now = this.now();
    const row = await this.db.prepare(
      "INSERT INTO kv (key, value, expires_at) VALUES (?1, '1', ?2) ON CONFLICT (key) DO UPDATE SET value = CASE WHEN expires_at <= ?3 THEN '1' ELSE CAST(CAST(value AS INTEGER) + 1 AS TEXT) END, expires_at = CASE WHEN expires_at <= ?3 THEN ?2 ELSE expires_at END RETURNING value, expires_at",
    ).bind(key, now + windowSeconds * 1000, now).first<{ value: string; expires_at: number }>();
    return { count: Number(row?.value ?? 1), resetIn: Math.max(1, Math.ceil(((row?.expires_at ?? now) - now) / 1000)) };
  };
}

const memory = new MemoryKv();
export function kv(): Kv {
  const { DB } = platform();
  return DB ? new D1Kv(DB) : memory;
}
