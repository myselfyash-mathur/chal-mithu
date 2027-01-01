import { NextResponse } from "next/server";
import { count } from "@/lib/analytics";
import { api, preflight, readBody } from "@/lib/api";
import { SavePlanRequestSchema, SavePlanResponseSchema } from "@/lib/contracts/saved";
import { savePlan } from "@/lib/plans/saved";
import { kv } from "@/lib/store/kv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = api("write", async (req, { requestId, sid }) => {
  const { planId, optionId } = await readBody(req, SavePlanRequestSchema, requestId);
  const id = await savePlan(kv(), sid, planId, optionId);
  await count("plan_saved");
  return NextResponse.json(SavePlanResponseSchema.parse({ id }), { status: 201 });
});
export const OPTIONS = preflight;
