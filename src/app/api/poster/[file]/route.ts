import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { POSTER_FILE } from "@/lib/contracts/watch";
import { safeFetch } from "@/lib/http/safe-fetch";
import { providers } from "@/lib/providers/registry";
import { enforceLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/lib/security/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serves TMDB posters from our own origin. The CSP stays closed to other hosts, visitors'
 * addresses aren't shared with an image host, and it works on networks that block it.
 * Only a bare file name in TMDB's format is accepted; host, folder and size are fixed.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const { tmdb, guard } = providers();
  const fail = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!tmdb.canSearch || !POSTER_FILE.test(file)) return fail(404);
  if (!(await enforceLimit("poster", { ip: clientIp(req.headers) })).ok) return fail(429);
  const res = await guard.run("tmdb_images", randomUUID(), (signal) => safeFetch({ host: "image.tmdb.org", path: `/t/p/w342/${file}`, signal, retries: 1, maxBytes: 400_000 }));
  if (!res.ok || !res.value.contentType.startsWith("image/jpeg")) return fail(502);
  return new NextResponse(new Uint8Array(res.value.bytes), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=604800, immutable", "Content-Security-Policy": "default-src 'none'" },
  });
}
