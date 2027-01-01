import { NextResponse, type NextRequest } from "next/server";
import { areaRow } from "@/lib/catalog/areas.server";
import { findCity } from "@/lib/catalog/cities";
import { enforceLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/lib/security/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The areas of one city from our own list. Public data, no session, nothing looked up elsewhere. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const fail = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!(await enforceLimit("poster", { ip: clientIp(req.headers) })).ok) return fail(429);
  if (city.length > 60 || !findCity(city)) return fail(404);
  return NextResponse.json({ areas: areaRow(city) }, { headers: { "Cache-Control": "public, max-age=86400", "Content-Security-Policy": "default-src 'none'" } });
}
