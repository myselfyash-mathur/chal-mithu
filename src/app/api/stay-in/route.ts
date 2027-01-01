import { NextResponse } from "next/server";
import { count } from "@/lib/analytics";
import { api, preflight, readBody } from "@/lib/api";
import { StayInRequestSchema } from "@/lib/contracts/watch";
import { stayIn } from "@/lib/plans/stay-in";
import { providers } from "@/lib/providers/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = api("recommend", async (req, { requestId }) => {
  const input = await readBody(req, StayInRequestSchema, requestId);
  const { tmdb, guard } = providers();
  const result = await stayIn(input, { tmdb, guard, requestId, now: () => new Date() });
  await count("stay_in_generated");
  return NextResponse.json(result);
});
export const OPTIONS = preflight;
