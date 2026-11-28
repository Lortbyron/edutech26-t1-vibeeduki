/* eslint-disable @typescript-eslint/no-explicit-any */
// Teacher review (schema 10). Lean scope (spec F6 recorte): approve as-is → approved_verified after readback;
// reject → rejected; adjust → stays pending_review (Brief regeneration 02b is specified, not executed yet).
import { validateSchema } from "@/contract/schemas";
import { commitReview, getArchivedRun, getRun } from "@/server/store";

export async function POST(req: Request, ctx: RouteContext<"/api/runs/[id]/review">) {
  const { id } = await ctx.params;
  const review = await req.json().catch(() => null);
  const errors = validateSchema("review", review);
  if (errors.length) return Response.json({ error: "REVIEW_INVALID", errors }, { status: 400 });
  const run = await getRun(id);
  if (!run) {
    if (await getArchivedRun(id)) return Response.json({ error: "ARCHIVED_READ_ONLY" }, { status: 403 });
    return Response.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  if (review.run_id !== id) return Response.json({ error: "RUN_MISMATCH" }, { status: 400 });
  const students = new Set((run.D?.students ?? []).map((s: any) => s.student_id));
  const reviewed = new Set(review.student_reviews.map((s: any) => s.student_id));
  if (students.size !== reviewed.size || [...students].some((s) => !reviewed.has(s))) {
    return Response.json({ error: "REVIEW_MUST_COVER_ALL_STUDENTS" }, { status: 400 });
  }
  const allApproved = review.group_action === "approve" && review.student_reviews.every((s: any) => s.action === "approve");
  const anyReject = review.group_action === "reject" || review.student_reviews.some((s: any) => s.action === "reject");
  const status = allApproved ? "approved_verified" : anyReject ? "rejected" : "pending_review";
  try {
    const saved = await commitReview(id, review.base_version, review, status);
    return Response.json({ review_status: saved.review.status, version: saved.version, readback: saved.review.readback });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return Response.json({ error: msg }, { status: msg === "VERSION_CONFLICT" ? 409 : 400 });
  }
}
