import { getArchivedRun, getRun } from "@/server/store";

export async function GET(_req: Request, ctx: RouteContext<"/api/runs/[id]">) {
  const { id } = await ctx.params;
  const live = await getRun(id);
  if (live) return Response.json({ ...live, executed: true, archived: false });
  const archived = await getArchivedRun(id);
  if (archived) return Response.json({ ...archived, executed: true, archived: true });
  return Response.json({ error: "NOT_FOUND" }, { status: 404 });
}
