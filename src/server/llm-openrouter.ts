// Provider "openrouter": OpenAI-compatible chat completions with response_format json_schema strict.
// `provider.require_parameters` makes OpenRouter route only to endpoints that support structured outputs.
// Server only: OPENROUTER_API_KEY never reaches the browser.
import { toStrict } from "@/contract/provider/toStrict";
import { ModelError, type LlmCall, type StructuredOpts } from "./llm";

export function openrouterModel() {
  return process.env.OPENROUTER_MODEL || "";
}

export async function callOpenRouter(opts: StructuredOpts): Promise<LlmCall> {
  const key = process.env.OPENROUTER_API_KEY;
  const model = openrouterModel();
  if (!key || !model) throw new ModelError("MODEL_NOT_CONFIGURED", "faltan OPENROUTER_API_KEY u OPENROUTER_MODEL en el servidor");
  const t0 = Date.now();
  let res: Response;
  try {
    res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "x-title": "SHIMI demo" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: opts.instructions },
          { role: "user", content: opts.input },
        ],
        max_tokens: opts.maxOutputTokens ?? 32000,
        response_format: { type: "json_schema", json_schema: { name: opts.name, strict: true, schema: toStrict(opts.schema) } },
        provider: { require_parameters: true, data_collection: "deny" },
        ...(process.env.OPENROUTER_REASONING_EFFORT ? { reasoning: { effort: process.env.OPENROUTER_REASONING_EFFORT } } : {}),
      }),
      signal: AbortSignal.timeout(Number(process.env.OPENROUTER_TIMEOUT_MS ?? 600_000)),
    });
  } catch (e) {
    throw new ModelError("MODEL_ERROR", e instanceof Error ? e.message : String(e));
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new ModelError("MODEL_ERROR", `OpenRouter ${res.status}: ${JSON.stringify(body?.error ?? body).slice(0, 400)}`);
  const choice = body.choices?.[0];
  if (choice?.message?.refusal) throw new ModelError("MODEL_REFUSAL", choice.message.refusal);
  if (choice?.finish_reason === "length") throw new ModelError("MODEL_INCOMPLETE", "respuesta cortada por longitud");
  const raw_text: string = choice?.message?.content ?? "";
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw_text);
  } catch {
    throw new ModelError("MODEL_PARSE_ERROR", "la salida del modelo no es JSON válido");
  }
  return {
    parsed,
    raw_text,
    response_id: body.id ?? null,
    model: `openrouter:${body.model ?? model}`,
    latency_ms: Date.now() - t0,
    usage: body.usage ? { input_tokens: body.usage.prompt_tokens, output_tokens: body.usage.completion_tokens, total_tokens: body.usage.total_tokens } : null,
  };
}
