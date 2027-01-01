import { describe, expect, it } from "vitest";
import { MAX_BODY_BYTES, readBody } from "@/lib/api";
import { PlanRequestSchema } from "@/lib/contracts/plan-request";
import { SavePlanRequestSchema } from "@/lib/contracts/saved";
import { EnvSchema } from "@/lib/env";
import { sanitizeText } from "@/lib/security/sanitize";
import { request } from "./helpers";

const ok = (v: unknown) => PlanRequestSchema.safeParse(v).success;

describe("plan request", () => {
  it("accepts a valid request", () => expect(ok(request)).toBe(true));
  it.each([
    ["unknown field", { ...request, note: "hi" }],
    ["unknown nested field", { ...request, personalities: { party: 1, admin: 3 } }],
    ["city off the list", { ...request, city: "atlantis" }],
    ["prototype key as city", { ...request, city: "__proto__" }],
    ["prototype key as locality", { ...request, locality: "constructor" }],
    ["locality from another city", { ...request, locality: "koramangala" }],
    ["path traversal", { ...request, locality: "../../etc/passwd" }],
    ["position with no area", { ...request, near: { lat: 26.9, lng: 75.8 } }],
    ["area without its position", { ...request, locality: "here" }],
    ["position far from the city", { ...request, locality: "here", near: { lat: 19.07, lng: 72.87 } }],
    ["position outside India", { ...request, locality: "here", near: { lat: 51.5, lng: 75 } }],
    ["URL in a field", { ...request, locality: "http://169.254.169.254/" }],
    ["SQL in a field", { ...request, city: "jaipur'; DROP TABLE x;--" }],
    ["group too large", { ...request, groupSize: 21 }],
    ["fractional group", { ...request, groupSize: 4.5 }],
    ["group as string", { ...request, groupSize: "4" }],
    ["budget off the list", { ...request, budgetPerPerson: 999 }],
    ["no personality", { ...request, personalities: {} }],
    ["weight out of range", { ...request, personalities: { party: 9 } }],
    ["unknown excluded kind", { ...request, exclude: ["heist"] }],
    ["too many exclusions", { ...request, exclude: Array(25).fill("movie") }],
    ["array body", [request]],
    ["null", null],
  ])("rejects %s", (_, body) => expect(ok(body)).toBe(false));
  it("accepts any listed city, and rounds a shared position to about a kilometre", () => {
    expect(ok({ ...request, city: "surat-gj", locality: "centre" })).toBe(true);
    const r = PlanRequestSchema.parse({ ...request, locality: "here", near: { lat: 26.912434, lng: 75.787271 } });
    expect(r.near).toEqual({ lat: 26.91, lng: 75.79 });
  });
  it("does not let a client submit plan content when saving", () => {
    const planId = "3f0f9a52-6b1c-4d2e-8f6a-0a1b2c3d4e5f";
    expect(SavePlanRequestSchema.safeParse({ planId, optionId: "bowling-cafe" }).success).toBe(true);
    expect(SavePlanRequestSchema.safeParse({ planId, optionId: "bowling-cafe", plan: {} }).success).toBe(false);
  });
});

describe("request body", () => {
  const req = (body: string, type = "application/json") => new Request("http://localhost/api", { method: "POST", body, headers: { "content-type": type } });
  it("stops reading an oversized body, even with no Content-Length", async () => {
    const stream = new ReadableStream({ pull: (c) => c.enqueue(new Uint8Array(1024).fill(97)) });
    const r = new Request("http://localhost", { method: "POST", body: stream, duplex: "half", headers: { "content-type": "application/json" } } as RequestInit);
    await expect(readBody(r, PlanRequestSchema, "t")).rejects.toMatchObject({ code: "too_large" });
    await expect(readBody(req("x".repeat(MAX_BODY_BYTES + 1)), PlanRequestSchema, "t")).rejects.toMatchObject({ code: "too_large" });
  });
  it("rejects other content types and broken JSON", async () => {
    await expect(readBody(req(JSON.stringify(request), "text/plain"), PlanRequestSchema, "t")).rejects.toMatchObject({ code: "invalid_request" });
    await expect(readBody(req("{"), PlanRequestSchema, "t")).rejects.toMatchObject({ code: "invalid_request" });
  });
  it("keeps submitted values out of the error detail", async () => {
    const err = await readBody(req(JSON.stringify({ ...request, city: "secret-value", mykey: 1 })), PlanRequestSchema, "t").catch((e) => e);
    expect(err.detail).not.toMatch(/secret-value|mykey/);
  });
});

describe("text and environment", () => {
  it("removes markup, control, zero-width and bidi characters", () =>
    expect(sanitizeText("  <b>Ca\u0000fé\u200b</b>\u202Egnp.exe \n One ", 80)).toBe("bCafé/bgnp.exe One"));
  it("refuses an unsafe production configuration", () => {
    const base = { NODE_ENV: "production", APP_ORIGIN: "https://example.com", SESSION_SECRET: "x".repeat(32) };
    expect(EnvSchema.safeParse(base).success).toBe(true);
    for (const bad of [{ SESSION_SECRET: "" }, { SESSION_SECRET: "short" }, { DEMO_VENUES: "true" }, { APP_ORIGIN: "http://example.com" }, { ALLOWED_ORIGINS: "*" }])
      expect(EnvSchema.safeParse({ ...base, ...bad }).success, JSON.stringify(bad)).toBe(false);
  });
});
