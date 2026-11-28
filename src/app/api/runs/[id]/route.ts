import { getRun } from "@/server/store";

export async function GET(_req: Request, ctx: RouteContext<"/api/runs/[id]">) {
  const { id } = await ctx.params;
  const run = await getRun(id);
  if (!run) return Response.json({ error: "NOT_FOUND" }, { status: 404 });
  return Response.json({ ...run, executed: true });
}
