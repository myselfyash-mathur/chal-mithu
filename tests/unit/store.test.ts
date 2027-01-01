import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nearestCity, searchCities } from "@/lib/catalog/cities";
import { recommend } from "@/lib/plans/recommend";
import { clearSession, deleteSaved, listSaved, rememberPending, savePlan } from "@/lib/plans/saved";
import { D1Kv } from "@/lib/store/kv";
import { deps, request } from "./helpers";

/** Runs the real migration and the real SQL on SQLite, the engine behind D1. */
function d1() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(readFileSync("migrations/0001_init.sql", "utf8"));
  const prepare = (sql: string) => {
    let args: SQLInputValue[] = [];
    const self = {
      bind: (...a: SQLInputValue[]) => ((args = a), self),
      first: async () => db.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...args) }),
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    };
    return self;
  };
  const batch = async (all: { run: () => Promise<unknown> }[]) => {
    db.exec("BEGIN");
    try {
      for (const s of all) await s.run();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  return { raw: db, binding: { prepare, batch } as unknown as D1Database };
}
const env: { DB?: D1Database } = {};
vi.mock("@/lib/platform", () => ({ platform: () => env }));

describe("D1 store", () => {
  let db: ReturnType<typeof d1>;
  beforeEach(() => {
    db = d1();
    env.DB = db.binding;
  });
  it("expires values and counts within a window", async () => {
    let now = 1000;
    const kv = new D1Kv(db.binding, () => now);
    await kv.set("a", "1", 10);
    expect(await kv.get("a")).toBe("1");
    expect([(await kv.hit("h", 10)).count, (await kv.hit("h", 10)).count]).toEqual([1, 2]);
    now += 10_001;
    expect(await kv.get("a")).toBeNull();
    expect((await kv.hit("h", 10)).count).toBe(1);
  });
  it("treats a broken cache as a miss", async () => {
    const kv = new D1Kv({ prepare: () => { throw new Error("down"); } } as unknown as D1Database);
    expect(await kv.get("a")).toBeNull();
    await expect(kv.set("a", "1", 1)).resolves.toBeUndefined();
    await expect(kv.del("a")).rejects.toThrow();
  });
  it("saves, lists, deletes and clears, and keeps sessions apart", async () => {
    const kv = new D1Kv(db.binding);
    const res = await recommend(request, deps({}, { kv, canSave: true }));
    await rememberPending(kv, "alice", request, res);
    const [planId, optionId] = [res.planId, res.options[0]!.id];
    await expect(savePlan(kv, "mallory", planId, optionId)).rejects.toMatchObject({ code: "not_found" });
    const id = await savePlan(kv, "alice", planId, optionId);
    expect((await listSaved("alice")).map((p) => [p.id, p.place])).toEqual([[id, "C-Scheme, Jaipur"]]);
    expect(await listSaved("mallory")).toEqual([]);
    expect(await deleteSaved("mallory", id)).toBe(false);
    expect(JSON.stringify(db.raw.prepare("SELECT * FROM session").all())).not.toContain("alice");
    for (let i = 0; i < 25; i++) await savePlan(kv, "alice", planId, optionId);
    expect(db.raw.prepare("SELECT count(*) n FROM saved_plan").get()).toMatchObject({ n: 20 });
    await clearSession(kv, "alice");
    expect(db.raw.prepare("SELECT (SELECT count(*) FROM saved_plan) + (SELECT count(*) FROM session) + (SELECT count(*) FROM kv WHERE key LIKE 'pending:%') n").get()).toMatchObject({ n: 0 });
  });
  it("treats SQL in an id as text", async () => {
    expect(await deleteSaved("a", "' OR 1=1 --")).toBe(false);
  });
});

describe("city search", () => {
  const first = (t: string) => searchCities(t)[0]?.id;
  it("finds cities by name, older name and part of a name", () => {
    expect([first("surat"), first("Banga"), first("goa"), first("vizag"), first("gorakh")]).toEqual(["surat-gj", "bengaluru", "panaji-ga", "visakhapatnam-ap", "gorakhpur-up"]);
    expect(searchCities("", 5000).length).toBeGreaterThan(2000);
    expect(new Set(searchCities("", 5000).map((c) => c.id)).size).toBe(searchCities("", 5000).length);
    expect(searchCities("zzzz")).toEqual([]);
  });
  it("finds the nearest city to a position, or none", () => {
    expect(nearestCity({ lat: 26.9, lng: 75.8 })).toBe("jaipur");
    expect(nearestCity({ lat: 24.58, lng: 73.69 })).toBe("udaipur-rj");
    expect(nearestCity({ lat: 10, lng: 90 })).toBeNull();
  });
});
