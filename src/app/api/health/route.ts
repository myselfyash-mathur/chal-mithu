import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
/** Liveness only. It says nothing about versions, hosts or dependencies. */
export function GET() {
  return NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
