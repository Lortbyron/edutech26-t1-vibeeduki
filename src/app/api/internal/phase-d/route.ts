// Internal: run phase D for a run whose E is frozen. Only callable with the server secret.
import { after } from "next/server";
import { hasSecret } from "@/server/continue";
import { runPhaseD } from "@/server/orchestrator";

export const maxDuration = 300;

export async function POST(req: Request) {
  if (!hasSecret(req)) return Response.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const runId = String(body?.run_id ?? "");
  if (!runId) return Response.json({ error: "MISSING_RUN_ID" }, { status: 400 });
  after(() => runPhaseD(runId));
  return Response.json({ run_id: runId, phase: "D", started: true }, { status: 202 });
}
