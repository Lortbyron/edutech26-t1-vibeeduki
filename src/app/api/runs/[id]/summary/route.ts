/* eslint-disable @typescript-eslint/no-explicit-any */
// Compact, teacher-facing summary of a run (for notifications). Only returns priorities when the run is
// ready (verified); otherwise it reports the real status, never a made-up result.
import { getArchivedRun, getRun } from "@/server/store";

export async function GET(req: Request, ctx: RouteContext<"/api/runs/[id]/summary">) {
  const { id } = await ctx.params;
  const run: any = (await getRun(id)) ?? (await getArchivedRun(id));
  if (!run) return Response.json({ error: "NOT_FOUND" }, { status: 404 });
  const origin = new URL(req.url).origin;
  const base = { run_id: run.run_id, status: run.status, view_url: `${origin}/runs/${run.run_id}?vista=ruta`, memory_url: `${origin}/runs/${run.run_id}?vista=memoria` };
  if (run.status !== "ready") {
    return Response.json({ ...base, done: !["queued", "running"].includes(run.status), error: run.error ?? null, progress: run.progress?.section ?? null });
  }
  const D = run.D;
  const g = D.group_teacher_brief;
  return Response.json({
    ...base,
    done: true,
    verified: !!run.readback,
    next_class: { theme: g.curriculum_theme, objective: g.curriculum_objective, minutes: `${g.adaptation_minutes} de ${g.class_minutes}` },
    material_title: g.material.title,
    students: D.students.map((s: any) => {
      const a = g.phases.flatMap((p: any) => p.adaptations).find((x: any) => x.student_id === s.student_id);
      return { student_id: s.student_id, priority: s.priority.statement, say: a?.exact_language ?? null, observe: a?.expected_evidence ?? s.priority.milestone };
    }),
  });
}
