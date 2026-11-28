// Provider "anthropic": Claude via the official SDK, JSON outputs (output_config.format) + streaming.
// Credentials: ANTHROPIC_API_KEY (server only) or the local `ant auth login` profile.
// Server-side refusal fallback ("default") is enabled: if Opus declines on policy, the API re-runs the
// request on a fallback model inside the same call; the served model is recorded in run_events.
import Anthropic from "@anthropic-ai/sdk";
import { ANTHROPIC_EXTRA_STRIPPED, toStrict } from "@/contract/provider/toStrict";
import { ModelError, type LlmCall, type StructuredOpts } from "./llm";

let client: Anthropic | null = null;
export const anthropicModel = () => process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export async function callAnthropic(opts: StructuredOpts): Promise<LlmCall> {
  client ??= new Anthropic({ timeout: 900_000, maxRetries: 1 });
  const model = anthropicModel();
  const effort = (process.env.ANTHROPIC_EFFORT || "medium") as "low" | "medium" | "high" | "xhigh" | "max";
  const t0 = Date.now();
  const strictSchema = toStrict(opts.schema, ANTHROPIC_EXTRA_STRIPPED);
  const request = (constrained: boolean) => {
    let soFar = "";
    const st = client!.beta.messages.stream({
        model,
        max_tokens: opts.maxOutputTokens ?? 64000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: constrained
          ? opts.instructions
          : `${opts.instructions}\n\nFORMATO DE SALIDA: responde únicamente con un objeto JSON válido (sin texto ni bloques de código alrededor) que cumpla exactamente este JSON Schema:\n${JSON.stringify(strictSchema)}`,
        messages: [{ role: "user", content: opts.input }],
        output_config: constrained ? { effort, format: { type: "json_schema", schema: strictSchema } } : { effort },
      });
    if (opts.onText) {
      st.on("text", (delta: string) => {
        soFar += delta;
        opts.onText!(soFar);
      });
    }
    return st.finalMessage();
  };
  let msg;
  let mode = "json_schema estricto";
  try {
    try {
      msg = await request(true);
    } catch (e) {
      // Schemas too large for constrained decoding (D v0.6): ask for JSON with the schema in the prompt.
      // The full contract schema + gates still validate the output afterwards (ADR-006).
      if (e instanceof Anthropic.BadRequestError && /grammar is too large/i.test(e.message)) {
        mode = "schema en instrucciones (gramática demasiado grande para modo estricto)";
        msg = await request(false);
      } else throw e;
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new ModelError("MODEL_NOT_CONFIGURED", "credenciales de Anthropic inválidas o caducadas");
    if (e instanceof Anthropic.APIError) throw new ModelError("MODEL_ERROR", `Anthropic ${e.status}: ${e.message}`.slice(0, 500));
    throw new ModelError("MODEL_ERROR", e instanceof Error ? e.message : String(e));
  }
  if (msg.stop_reason === "refusal") throw new ModelError("MODEL_REFUSAL", `rechazo (${msg.stop_details?.category ?? "sin categoría"})`);
  if (msg.stop_reason === "max_tokens") throw new ModelError("MODEL_INCOMPLETE", "respuesta cortada por max_tokens");
  const raw_text = msg.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw_text);
  } catch {
    throw new ModelError("MODEL_PARSE_ERROR", "la salida del modelo no es JSON válido");
  }
  return {
    parsed,
    raw_text,
    response_id: msg.id,
    model: `anthropic:${msg.model} · ${mode}`,
    latency_ms: Date.now() - t0,
    usage: { input_tokens: msg.usage.input_tokens, output_tokens: msg.usage.output_tokens, total_tokens: msg.usage.input_tokens + msg.usage.output_tokens },
  };
}
