// Provider "codex": local Codex CLI (`codex exec --output-schema`) using the ChatGPT login of this machine.
// Only works where the CLI is installed and logged in (local demo), not on Vercel.
// Runs read-only, ephemeral, in an empty temp dir: the model cannot touch the repo.
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { toStrict } from "@/contract/provider/toStrict";
import { ModelError, modelId, type LlmCall, type StructuredOpts } from "./llm";

const TIMEOUT_MS = Number(process.env.CODEX_TIMEOUT_MS ?? 600_000);

export async function callCodex(opts: StructuredOpts): Promise<LlmCall> {
  const dir = await mkdtemp(path.join(tmpdir(), "shimi-codex-"));
  const work = path.join(dir, "work");
  const schemaFile = path.join(dir, "schema.json");
  const outFile = path.join(dir, "out.json");
  await writeFile(schemaFile, JSON.stringify(toStrict(opts.schema)));
  const { mkdir } = await import("node:fs/promises");
  await mkdir(work);
  const prompt =
    `${opts.instructions}\n\n` +
    "IMPORTANTE: no ejecutes comandos ni leas archivos; trabaja solo con los datos de abajo y responde únicamente con el JSON del schema.\n\n" +
    opts.input;
  const args = ["exec", "--output-schema", schemaFile, "-o", outFile, "--sandbox", "read-only", "--ephemeral", "--skip-git-repo-check", "--color", "never", "-C", work];
  if (process.env.CODEX_MODEL) args.push("-m", process.env.CODEX_MODEL);
  if (process.env.CODEX_REASONING_EFFORT) args.push("-c", `model_reasoning_effort="${process.env.CODEX_REASONING_EFFORT}"`);
  args.push("-");
  const t0 = Date.now();
  try {
    const log = await new Promise<string>((resolve, reject) => {
      const child = spawn(process.env.CODEX_BIN || "codex", args, { stdio: ["pipe", "pipe", "pipe"] });
      let out = "";
      const timer = setTimeout(() => {
        child.kill("SIGTERM");
        reject(new ModelError("MODEL_ERROR", `codex exec superó ${TIMEOUT_MS / 1000}s`));
      }, TIMEOUT_MS);
      child.stdout.on("data", (d) => (out += d));
      child.stderr.on("data", (d) => (out += d));
      child.on("error", (e) => {
        clearTimeout(timer);
        reject(new ModelError("MODEL_NOT_CONFIGURED", `no se pudo ejecutar codex: ${e.message}`));
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        if (code === 0) resolve(out);
        else reject(new ModelError("MODEL_ERROR", `codex exec terminó con código ${code}: ${out.slice(-600)}`));
      });
      child.stdin.end(prompt);
    });
    const latency_ms = Date.now() - t0;
    let raw_text: string;
    try {
      raw_text = (await readFile(outFile, "utf8")).trim();
    } catch {
      throw new ModelError("MODEL_INCOMPLETE", "codex no escribió respuesta final");
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw_text);
    } catch {
      throw new ModelError("MODEL_PARSE_ERROR", "la salida de codex no es JSON válido");
    }
    const tok = log.match(/tokens used\s*\n?\s*([\d,]+)/i);
    return {
      parsed,
      raw_text,
      response_id: null,
      model: modelId(),
      latency_ms,
      usage: tok ? { total_tokens: Number(tok[1].replace(/,/g, "")) } : null,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
