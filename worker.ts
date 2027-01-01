/**
 * The Worker's front door. Every page and API call passes through here before Next.js,
 * and every response passes back through it. There is no Next.js middleware, so bugs that
 * skip middleware have nothing to skip.
 */
import app from "./.open-next/worker.js";
import { buildCsp, STATIC_SECURITY_HEADERS } from "./src/lib/security/headers";

const METHODS = new Set(["GET", "HEAD", "POST", "OPTIONS"]);
/** Headers with special meaning to Next.js or a proxy. A visitor has no reason to send them. */
const INTERNAL = /^(x-middleware-|x-nextjs-|x-invoke-|x-matched-path|x-now-|x-vercel-|x-forwarded-|x-nonce|x-original-url|x-rewrite-url|content-security-policy|forwarded$)/i;

const plain = (status: number, text: string, extra: Record<string, string> = {}) =>
  secure(new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...extra } }), "default-src 'none'; frame-ancestors 'none'");

function secure(res: Response, csp: string): Response {
  const headers = new Headers(res.headers);
  for (const { key, value } of STATIC_SECURITY_HEADERS) headers.set(key, value);
  // API routes set a stricter policy of their own.
  if (!headers.has("Content-Security-Policy")) headers.set("Content-Security-Policy", csp);
  for (const name of ["x-powered-by", "x-opennext", "server"]) headers.delete(name);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

const worker = {
  async fetch(req: Request, env: CloudflareEnv, ctx: unknown): Promise<Response> {
    const url = new URL(req.url);
    const origin = new URL(env.APP_ORIGIN);
    // Answer only to our own name. This closes off Host-header tricks.
    if (url.host !== origin.host) return plain(421, "Wrong host");
    if (origin.protocol === "https:" && url.protocol === "http:") return plain(301, "", { Location: `${origin.origin}${url.pathname}${url.search}` });
    if (!METHODS.has(req.method)) return plain(405, "Method not allowed", { Allow: [...METHODS].join(", ") });

    const isApi = url.pathname.startsWith("/api/");
    if (!isApi) {
      const { success } = await env.RL_PAGE.limit({ key: req.headers.get("cf-connecting-ip") ?? "unknown" });
      if (!success) return plain(429, "Too many requests. Wait a minute, then reload.", { "Retry-After": "60" });
    }

    const nonce = btoa(crypto.randomUUID());
    const csp = buildCsp(nonce, { dev: false, https: origin.protocol === "https:" });
    const headers = new Headers(req.headers);
    for (const name of [...headers.keys()]) if (INTERNAL.test(name)) headers.delete(name);
    // Next.js reads the nonce from here and puts it on its own scripts.
    if (!isApi) headers.set("Content-Security-Policy", csp);
    return secure(await app.fetch(new Request(req, { headers }), env, ctx), csp);
  },

  /** Daily clean-up: expired sessions, their plans and the cache. */
  async scheduled(_event: unknown, env: CloudflareEnv): Promise<void> {
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM saved_plan WHERE session_id IN (SELECT id FROM session WHERE expires_at <= ?1)").bind(now),
      env.DB.prepare("DELETE FROM session WHERE expires_at <= ?1").bind(now),
      env.DB.prepare("DELETE FROM kv WHERE expires_at <= ?1").bind(now),
    ]);
  },
};
export default worker;
