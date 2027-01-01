import "server-only";
/** The only hosts this server will ever contact. */
export const OUTBOUND_HOSTS = [
  "places.googleapis.com", "routes.googleapis.com", "api.geoapify.com", "mcp.swiggy.com", "api.anthropic.com",
  "api.themoviedb.org", "image.tmdb.org",
] as const;
export type OutboundHost = (typeof OUTBOUND_HOSTS)[number];

export class UpstreamError extends Error {
  constructor(readonly kind: "blocked" | "timeout" | "network" | "status" | "too_large" | "bad_body", readonly status?: number) {
    super(status ? `${kind} ${status}` : kind);
    this.name = "UpstreamError";
  }
}

/*
 * Private addresses are out of reach here: Workers run outside any private network, and the
 * global_fetch_strictly_public flag in wrangler.jsonc sends every fetch over the public internet.
 * Hosts are constants, so nobody can point a request at a name they control.
 */
export type Transport = (url: string, init: {
  method: string; headers: Record<string, string>; body?: string; redirect: "manual"; signal: AbortSignal;
}) => Promise<Response>;
// Called through an arrow function because Workers reject a detached fetch.
const defaultTransport: Transport = (url, init) => fetch(url, init);

type Options = {
  host: OutboundHost;
  path: string;
  query?: Record<string, string>;
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  json?: unknown;
  signal: AbortSignal;
  /** Extra attempts, GET only. */
  retries?: number;
  maxBytes?: number;
};
export type SafeFetch = (o: Options) => Promise<{ text: string; bytes: Buffer; contentType: string; headers: Headers }>;

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new UpstreamError("timeout"));
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new UpstreamError("timeout"))), { once: true });
  });

export function createSafeFetch(transport: Transport = defaultTransport, baseDelayMs = 200): SafeFetch {
  return async (o) => {
    if (!(OUTBOUND_HOSTS as readonly string[]).includes(o.host)) throw new UpstreamError("blocked");
    const url = new URL(`https://${o.host}`);
    url.pathname = o.path;
    // A path such as "//evil.example" must not be able to move the request to another host.
    if (url.hostname !== o.host || url.protocol !== "https:" || url.port || url.username) throw new UpstreamError("blocked");
    for (const [k, v] of Object.entries(o.query ?? {})) url.searchParams.set(k, v);

    const method = o.method ?? "GET";
    const attempts = method === "GET" ? 1 + (o.retries ?? 2) : 1;
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await transport(url.toString(), {
          method,
          headers: { accept: "application/json", ...(o.json === undefined ? {} : { "content-type": "application/json" }), ...o.headers },
          ...(o.json === undefined ? {} : { body: JSON.stringify(o.json) }),
          redirect: "manual",
          signal: o.signal,
        });
        // "manual" hands back the redirect itself, which is not ok, so it is refused here and never followed.
        if (!res.ok) {
          await res.body?.cancel();
          throw new UpstreamError("status", res.status);
        }
        const bytes = await readCapped(res, o.maxBytes ?? 512_000);
        return { bytes, text: bytes.toString("utf8"), contentType: res.headers.get("content-type") ?? "", headers: res.headers };
      } catch (e) {
        const err = o.signal.aborted ? new UpstreamError("timeout") : e instanceof UpstreamError ? e : new UpstreamError("network");
        const retryable = err.kind === "network" || (err.kind === "status" && (err.status ?? 0) >= 500);
        if (!retryable || attempt >= attempts) throw err;
        await sleep(baseDelayMs * 2 ** (attempt - 1) * (0.5 + Math.random()), o.signal);
      }
    }
  };
}

async function readCapped(res: Response, max: number): Promise<Buffer> {
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new UpstreamError("too_large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new UpstreamError("bad_body");
  }
}
export const safeFetch = createSafeFetch();
