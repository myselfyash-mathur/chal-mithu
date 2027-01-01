import { NextResponse } from "next/server";
import { count } from "@/lib/analytics";
import { api, preflight, readBody } from "@/lib/api";
import { PlanRequestSchema } from "@/lib/contracts/plan-request";
import { env } from "@/lib/env";
import { ClaudeExplainer } from "@/lib/llm/explain";
import { recommend } from "@/lib/plans/recommend";
import { rememberPending, savingEnabled } from "@/lib/plans/saved";
import { providers } from "@/lib/providers/registry";
import { kv } from "@/lib/store/kv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = api("recommend", async (req, { requestId, sid }) => {
  const input = await readBody(req, PlanRequestSchema, requestId);
  const e = env();
  const result = await recommend(input, {
    providers: providers(), kv: kv(), requestId, now: () => new Date(), canSave: savingEnabled(),
    explainer: e.ANTHROPIC_API_KEY ? new ClaudeExplainer({ apiKey: e.ANTHROPIC_API_KEY, model: e.LLM_MODEL }) : null,
  });
  await rememberPending(kv(), sid, input, result);
  await count(result.options.length ? "plan_generated" : "no_match");
  return NextResponse.json(result);
});
export const OPTIONS = preflight;
