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
  let msg;
  try {
    msg = await client.beta.messages
      .stream({
        model,
        max_tokens: opts.maxOutputTokens ?? 64000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: opts.instructions,
        messages: [{ role: "user", content: opts.input }],
        output_config: { effort, format: { type: "json_schema", schema: toStrict(opts.schema, ANTHROPIC_EXTRA_STRIPPED) } },
      })
      .finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new ModelError("MODEL_NOT_CONFIGURED", "credenciales de Anthropic inválidas o caducadas");
    if (e instanceof Anthropic.APIError) throw new ModelError("MODEL_ERROR", `Anthropic ${e.status}: ${e.message}`.slice(0, 500));
    throw new ModelError("MODEL_ERROR", e instanceof Error ? e.message : String(e));
  }
  if (msg.stop_reason === "refusal") throw new ModelError("MODEL_REFUSAL", `rechazo (${msg.stop_details?.category ?? "sin categoría"})`);
  if (msg.stop_reason === "max_tokens") throw new ModelError("MODEL_INCOMPLETE", "respuesta cortada por max_tokens");
  const raw_text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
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
    model: `anthropic:${msg.model}`,
    latency_ms: Date.now() - t0,
    usage: { input_tokens: msg.usage.input_tokens, output_tokens: msg.usage.output_tokens, total_tokens: msg.usage.input_tokens + msg.usage.output_tokens },
  };
}
