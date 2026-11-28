// Storage backend for runs. Supabase (JSONB row per run, service role, server only) when configured;
// local JSON files otherwise. Readback in store.ts always re-reads through this layer.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

const ROOT = process.env.SHIMI_DATA_DIR || (process.env.VERCEL ? "/tmp/shimi" : path.join(process.cwd(), ".data"));
const RUNS = path.join(ROOT, "runs");
const IDEM = path.join(ROOT, "idem");
const safe = (id: string) => id.replace(/[^a-zA-Z0-9-]/g, "");

export const backend = (): "supabase_jsonb" | "local_json_file" =>
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? "supabase_jsonb" : "local_json_file";

async function sb(pathAndQuery: string, init: RequestInit = {}) {
  const url = `${process.env.SUPABASE_URL!.replace(/\/$/, "")}/rest/v1/${pathAndQuery}`;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const res = await fetch(url, {
    ...init,
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`SUPABASE_${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res;
}

async function writeAtomic(file: string, data: string) {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  await writeFile(tmp, data, "utf8");
  await rename(tmp, file);
}

export async function readRun(id: string): Promise<unknown | null> {
  if (backend() === "supabase_jsonb") {
    const r = await sb(`shimi_runs?run_id=eq.${encodeURIComponent(safe(id))}&select=data`);
    const rows = (await r.json()) as { data: unknown }[];
    return rows[0]?.data ?? null;
  }
  try {
    return JSON.parse(await readFile(path.join(RUNS, `${safe(id)}.json`), "utf8"));
  } catch {
    return null;
  }
}

export async function writeRun(run: { run_id: string; version: number; status: string }) {
  if (backend() === "supabase_jsonb") {
    await sb("shimi_runs?on_conflict=run_id", {
      method: "POST",
      headers: { prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ run_id: run.run_id, version: run.version, status: run.status, data: run, updated_at: new Date().toISOString() }),
    });
    return;
  }
  await writeAtomic(path.join(RUNS, `${safe(run.run_id)}.json`), JSON.stringify(run, null, 2));
}

export async function readIdem(key: string): Promise<string | null> {
  if (backend() === "supabase_jsonb") {
    const r = await sb(`shimi_idem?idempotency_key=eq.${encodeURIComponent(key)}&select=run_id`);
    const rows = (await r.json()) as { run_id: string }[];
    return rows[0]?.run_id ?? null;
  }
  try {
    return (await readFile(path.join(IDEM, key), "utf8")).trim();
  } catch {
    return null;
  }
}

export async function writeIdem(key: string, runId: string) {
  if (backend() === "supabase_jsonb") {
    await sb("shimi_idem?on_conflict=idempotency_key", {
      method: "POST",
      headers: { prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ idempotency_key: key, run_id: runId }),
    });
    return;
  }
  await writeAtomic(path.join(IDEM, key), runId);
}
