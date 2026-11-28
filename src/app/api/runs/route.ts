import { listArchivedRuns } from "@/server/store";

export async function GET() {
  return Response.json({ archived: await listArchivedRuns(), live_analysis: liveAnalysisAvailable() });
}

function liveAnalysisAvailable() {
  if (process.env.LLM_PROVIDER === "codex") return !process.env.VERCEL;
  return !!process.env.OPENAI_API_KEY;
}
