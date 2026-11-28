// Intake for automations (n8n): plain-text transcript in, run out. Same parser, gates and engine as the form.
// Protected with a shared secret (x-shimi-secret) so nobody else can spend model credits.
import { after } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { assembleInput } from "@/server/assemble";
import { runAnalysis } from "@/server/orchestrator";
import { canonical, createRun, sha256 } from "@/server/store";
import { guessRole, parseTranscript } from "@/lib/transcript";
import { detectLanguage } from "@/lib/language";

export const maxDuration = 300;

function authorized(req: Request) {
  const expected = process.env.SHIMI_INTAKE_SECRET;
  const got = req.headers.get("x-shimi-secret") ?? "";
  if (!expected) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

const lines = (x: unknown) => String(x ?? "").split(/\r?\n|;/).map((s) => s.trim()).filter(Boolean);

export async function POST(req: Request) {
  if (!process.env.SHIMI_INTAKE_SECRET) return Response.json({ error: "INTAKE_DISABLED" }, { status: 503 });
  if (!authorized(req)) return Response.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b?.transcript) return Response.json({ error: "MISSING_TRANSCRIPT" }, { status: 400 });

  const parsed = parseTranscript(String(b.transcript));
  const language = String(b.language || detectLanguage(parsed.turns.map((t) => t.text)) || "Spanish");
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const objective = String(b.objective || "Clase registrada desde n8n");
  const nextObjective = String(b.next_objective || b.next_theme || objective);
  const body = {
    history_mode: b.use_memory === false || b.use_memory === "no" ? "none" : "seed_fixture",
    current: {
      session_id: String(b.session_id || `N8N-${stamp}`),
      session_order: Number(b.session_order || 3),
      objective,
      target_language: language,
      synthetic_data: b.synthetic === true || b.synthetic === "true" || b.synthetic === "sí" || b.synthetic === "si",
      participants: parsed.speakers.map((id) => ({ id, role: guessRole(id) })),
      turns: parsed.turns,
    },
    next_curriculum: {
      theme: String(b.next_theme || objective),
      objective: nextObjective,
      required_content: lines(b.required_content).length ? lines(b.required_content) : [nextObjective],
      fixed_constraints: ["Keep the teacher-selected curriculum theme and objective.", "One shared classroom activity; adaptations are embedded in the same phases."],
      class_minutes: Number(b.class_minutes || 45),
      adaptation_minutes: Number(b.adaptation_minutes || 15),
      target_language: language,
      teacher_context: "Clase enviada desde el formulario de n8n (datos sintéticos).",
    },
  };
  const { input, provenance, gate } = assembleInput(body);
  if (!input || !gate.ok) {
    return Response.json({ error: "INPUT_INVALID", warnings: parsed.warnings, gate }, { status: 400 });
  }
  const key = sha256(canonical(input));
  const { run, created } = await createRun(input, key, provenance);
  if (created) after(() => runAnalysis(run.run_id));
  const origin = new URL(req.url).origin;
  return Response.json(
    { run_id: run.run_id, status: run.status, created, language, view_url: `${origin}/runs/${run.run_id}?vista=ruta`, summary_url: `${origin}/api/runs/${run.run_id}/summary` },
    { status: created ? 202 : 200 },
  );
}
