import "server-only";
import { z } from "zod";
import { ActivityResultSchema, type ActivityProvider, type ActivityQuery, type ActivityResult } from "@/lib/contracts/provider";
import { parseJson, safeFetch, UpstreamError, type SafeFetch } from "@/lib/http/safe-fetch";
import { swiggyCityLink } from "@/lib/security/links";
import { sanitizeText } from "@/lib/security/sanitize";

const Restaurant = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  name: z.string(),
  costForTwo: z.union([z.number(), z.string()]).optional(),
});
const ToolResult = z.object({
  result: z.object({
    isError: z.boolean().optional(),
    structuredContent: z.object({ data: z.object({ restaurants: z.array(z.unknown()) }) }).optional(),
  }),
});

/**
 * Swiggy Builders Club, Dineout server, over MCP (JSON-RPC on HTTP).
 *
 * Swiggy's documented login is per user: phone number plus OTP. This app has no login,
 * so it must not ask for one, and it must not run everyone on one person's token.
 * The live path therefore needs both an access token AND an explicit statement that
 * Swiggy approved it for shared, server-side use. Otherwise: deep links only.
 *
 * Only the read-only search tool is ever called. Booking tools are not reachable from here.
 */
export class SwiggyDineoutProvider implements ActivityProvider {
  readonly id = "swiggy" as const;
  readonly cacheable = false;
  constructor(private opts: { approved: boolean; token?: string }, private http: SafeFetch = safeFetch) {}
  get canSearch() {
    return this.opts.approved && !!this.opts.token;
  }

  async search(q: ActivityQuery, signal: AbortSignal): Promise<ActivityResult[]> {
    if (!this.canSearch) return [];
    const init = await this.rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "chal-mitthu", version: "1.0.0" } } }, signal);
    const session = init.headers.get("mcp-session-id") ?? undefined;
    await this.rpc({ jsonrpc: "2.0", method: "notifications/initialized" }, signal, session);
    const res = await this.rpc({
      jsonrpc: "2.0", id: 2, method: "tools/call",
      params: { name: "search_restaurants_dineout", arguments: { query: q.searchText.replace(/ restaurant$/, ""), latitude: q.center.lat, longitude: q.center.lng, limit: 8 } },
    }, signal, session);
    const parsed = ToolResult.safeParse(readRpc(res.text, res.contentType, 2));
    if (!parsed.success || parsed.data.result.isError) throw new UpstreamError("bad_body");
    return (parsed.data.result.structuredContent?.data.restaurants ?? []).flatMap((raw) => {
      const r = Restaurant.safeParse(raw);
      if (!r.success) return [];
      const cost = Number(String(r.data.costForTwo ?? "").replace(/[^\d.]/g, ""));
      const out = ActivityResultSchema.safeParse({
        id: r.data.id, provider: "swiggy", kind: q.kind, name: sanitizeText(r.data.name, 80),
        location: null, openNow: null, priceLevel: null, costForTwo: cost > 0 ? cost : null,
      });
      return out.success ? [out.data] : [];
    });
  }
  private rpc(json: unknown, signal: AbortSignal, session?: string) {
    return this.http({
      host: "mcp.swiggy.com", path: "/dineout", method: "POST", signal, json,
      headers: { authorization: `Bearer ${this.opts.token}`, accept: "application/json, text/event-stream", ...(session ? { "mcp-session-id": session } : {}) },
    });
  }
  async getDetails() {
    return null;
  }
  /** id: a city id. Swiggy documents no per-restaurant URL scheme, so none is guessed. */
  getDeepLink(id: string) {
    return swiggyCityLink(id);
  }
}

/** MCP servers may answer with plain JSON or a short event stream. */
export function readRpc(text: string, contentType: string, id: number): unknown {
  if (!contentType.includes("text/event-stream")) return parseJson(text);
  for (const event of text.split(/\r?\n\r?\n/)) {
    const data = event.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("\n");
    if (!data) continue;
    const msg = parseJson(data);
    if (typeof msg === "object" && msg !== null && "id" in msg && msg.id === id) return msg;
  }
  throw new UpstreamError("bad_body");
}
