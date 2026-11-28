import { listArchivedRuns } from "@/server/store";

export async function GET() {
  return Response.json({ archived: await listArchivedRuns(), live_analysis: liveAnalysisAvailable() });
}

function liveAnalysisAvailable() {
  if (process.env.LLM_PROVIDER === "codex") return !process.env.VERCEL;
  if (process.env.LLM_PROVIDER === "anthropic") return !!process.env.ANTHROPIC_API_KEY || !process.env.VERCEL;
  if (process.env.LLM_PROVIDER === "openrouter") return !!process.env.OPENROUTER_API_KEY && !!process.env.OPENROUTER_MODEL;
  return !!process.env.OPENAI_API_KEY;
}
