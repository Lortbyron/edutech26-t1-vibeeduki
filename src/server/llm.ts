// OpenAI Responses API with Structured Outputs strict. Server only: the key never reaches the browser.
import OpenAI from "openai";
import { toStrict } from "@/contract/provider/toStrict";

export class ModelError extends Error {
  constructor(
    public code: "MODEL_NOT_CONFIGURED" | "MODEL_ERROR" | "MODEL_INCOMPLETE" | "MODEL_REFUSAL" | "MODEL_PARSE_ERROR",
    message: string,
  ) {
    super(message);
  }
}

export type LlmCall = {
  parsed: unknown;
  raw_text: string;
  response_id: string | null;
  model: string;
  latency_ms: number;
  usage: { input_tokens?: number; output_tokens?: number; total_tokens?: number } | null;
};

let client: OpenAI | null = null;
function getClient() {
  if (!process.env.OPENAI_API_KEY) throw new ModelError("MODEL_NOT_CONFIGURED", "OPENAI_API_KEY no está configurada en el servidor");
  client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 300_000, maxRetries: 1 });
  return client;
}

export type Provider = "openai" | "codex" | "openrouter" | "anthropic";

export function provider(): Provider {
  const p = process.env.LLM_PROVIDER;
  return p === "codex" || p === "openrouter" || p === "anthropic" ? p : "openai";
}

export function modelId() {
  if (provider() === "codex") return `codex-cli:${process.env.CODEX_MODEL || "default"}`;
  if (provider() === "openrouter") return `openrouter:${process.env.OPENROUTER_MODEL || "?"}`;
  if (provider() === "anthropic") return `anthropic:${process.env.ANTHROPIC_MODEL || "claude-opus-5-5"}`;
  return process.env.OPENAI_MODEL || "gpt-5";
}

export type StructuredOpts = {
  name: string;
  schema: object;
  instructions: string;
  input: string;
  maxOutputTokens?: number;
  /** Called with the text generated so far (streaming providers only). Used for live progress, never for results. */
  onText?: (soFar: string) => void;
};

/** Provider switch (LLM_PROVIDER). Every provider returns raw JSON; the gates validate it afterwards. */
export async function callStructured(opts: StructuredOpts): Promise<LlmCall> {
  if (provider() === "codex") {
    const { callCodex } = await import("./llm-codex");
    return callCodex(opts);
  }
  if (provider() === "anthropic") {
    const { callAnthropic } = await import("./llm-anthropic");
    return callAnthropic(opts);
  }
  if (provider() === "openrouter") {
    const { callOpenRouter } = await import("./llm-openrouter");
    return callOpenRouter(opts);
  }
  return callOpenAI(opts);
}

async function callOpenAI(opts: StructuredOpts): Promise<LlmCall> {
  const c = getClient();
  const model = modelId();
  const effort = process.env.OPENAI_REASONING_EFFORT; // e.g. "low" | "medium"; omit for non-reasoning models
  const t0 = Date.now();
  let res;
  try {
    res = await c.responses.create({
      model,
      instructions: opts.instructions,
      input: opts.input,
      store: false,
      max_output_tokens: opts.maxOutputTokens ?? 32000,
      ...(effort ? { reasoning: { effort: effort as "low" | "medium" | "high" } } : {}),
      text: { format: { type: "json_schema", name: opts.name, schema: toStrict(opts.schema), strict: true } },
    });
  } catch (e) {
    throw new ModelError("MODEL_ERROR", e instanceof Error ? e.message : String(e));
  }
  const latency_ms = Date.now() - t0;
  if (res.status === "incomplete") {
    throw new ModelError("MODEL_INCOMPLETE", `respuesta incompleta: ${res.incomplete_details?.reason ?? "unknown"}`);
  }
  for (const item of res.output ?? []) {
    if (item.type === "message") {
      for (const part of item.content) {
        if (part.type === "refusal") throw new ModelError("MODEL_REFUSAL", part.refusal);
      }
    }
  }
  const raw_text = res.output_text ?? "";
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw_text);
  } catch {
    throw new ModelError("MODEL_PARSE_ERROR", "la salida del modelo no es JSON válido");
  }
  return {
    parsed,
    raw_text,
    response_id: res.id ?? null,
    model: res.model ?? model,
    latency_ms,
    usage: res.usage
      ? { input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens, total_tokens: res.usage.total_tokens }
      : null,
  };
}
