import { assembleInput } from "@/server/assemble";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const { input, provenance, gate } = assembleInput(body);
  return Response.json({ gate, provenance, history_status: input?.history.history_status ?? null, history_sessions: input?.history.sessions.map((s: { source: { session_id: string } }) => s.source.session_id) ?? [] });
}
