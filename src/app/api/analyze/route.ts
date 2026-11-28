import { after } from "next/server";
import { randomUUID } from "node:crypto";
import { assembleInput } from "@/server/assemble";
import { runAnalysis } from "@/server/orchestrator";
import { continueDOptions } from "@/server/continue";
import { canonical, createRun, sha256 } from "@/server/store";

export const maxDuration = 300;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const { input, provenance, gate } = assembleInput(body);
  if (!input || !gate.ok) return Response.json({ error: "INPUT_INVALID", gate }, { status: 400 });
  // idempotency: same input (+ same history) = same run; "force_new" asks for an explicit re-analysis
  const key = sha256(canonical(input) + (body?.force_new ? randomUUID() : ""));
  const { run, created } = await createRun(input, key, provenance);
  if (created) after(() => runAnalysis(run.run_id, continueDOptions(req, run.run_id)));
  return Response.json({ run_id: run.run_id, status: run.status, created }, { status: created ? 202 : 200 });
}
