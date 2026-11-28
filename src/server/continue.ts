// On Vercel (Hobby: max 300 s per function) phase E and phase D run in separate invocations:
// after E is frozen and gated, we call /api/internal/phase-d, which answers at once and runs D in its own budget.
// Locally (no VERCEL) everything runs inline.
import { timingSafeEqual } from "node:crypto";

export function continueDOptions(req: Request, runId: string) {
  const secret = process.env.SHIMI_INTAKE_SECRET;
  if (!process.env.VERCEL || !secret) return undefined;
  const origin = new URL(req.url).origin;
  return {
    continueD: async () => {
      const r = await fetch(`${origin}/api/internal/phase-d`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-shimi-secret": secret },
        body: JSON.stringify({ run_id: runId }),
      });
      if (!r.ok) throw new Error(`no se pudo iniciar la fase D (${r.status})`);
    },
  };
}

export function hasSecret(req: Request) {
  const expected = process.env.SHIMI_INTAKE_SECRET ?? "";
  const got = req.headers.get("x-shimi-secret") ?? "";
  const a = Buffer.from(expected);
  const b = Buffer.from(got);
  return expected.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}
