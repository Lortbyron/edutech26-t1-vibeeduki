/* eslint-disable @typescript-eslint/no-explicit-any */
// Lean persistence: one JSON file per run (local disk). Plays the role of the Supabase RPCs of the spec:
// create_run (idempotent), transition_run (optimistic), commit_analysis, verify_and_mark_ready (readback),
// commit_review, mark_failed. `ready` and `approved_verified` are ONLY set here, after re-reading from disk.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type RunStatus = "queued" | "running" | "ready" | "needs_review" | "failed";

export type RunEvent = {
  step: string;
  at: string;
  ok: boolean;
  latency_ms?: number;
  model?: string;
  tokens?: unknown;
  detail?: string;
};

export type Run = {
  run_id: string;
  idempotency_key: string;
  version: number;
  status: RunStatus;
  created_at: string;
  updated_at: string;
  orchestration: "server_fallback";
  persistence: "local_json_file";
  prompt_version: string;
  schema_version: string;
  model: string | null;
  input: any;
  history_provenance: string;
  E: any | null;
  D: any | null;
  evidence_hash: string | null;
  analysis_hash: string | null;
  lp_snapshot: any | null;
  gate_results: Record<string, { ok: boolean; errors: any[] }>;
  events: RunEvent[];
  error: { code: string; detail: string } | null;
  readback: { verified_at: string; evidence_hash: string; analysis_hash: string; students: number; evidences: number } | null;
  review: {
    status: "pending_review" | "approved_verified" | "rejected";
    versions: any[];
    readback: { verified_at: string; review_hash: string } | null;
  };
};

const ROOT = process.env.SHIMI_DATA_DIR || (process.env.VERCEL ? "/tmp/shimi" : path.join(process.cwd(), ".data"));
const RUNS = path.join(ROOT, "runs");
const IDEM = path.join(ROOT, "idem");

export const sha256 = (x: unknown) => createHash("sha256").update(typeof x === "string" ? x : canonical(x)).digest("hex");

export function canonical(x: unknown): string {
  if (Array.isArray(x)) return "[" + x.map(canonical).join(",") + "]";
  if (x && typeof x === "object") {
    return "{" + Object.keys(x).sort().map((k) => JSON.stringify(k) + ":" + canonical((x as any)[k])).join(",") + "}";
  }
  return JSON.stringify(x);
}

const locks = new Map<string, Promise<unknown>>();
async function withLock<T>(id: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(id) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(id, next.catch(() => {}));
  return next;
}

async function writeAtomic(file: string, data: string) {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  await writeFile(tmp, data, "utf8");
  await rename(tmp, file);
}

const runFile = (id: string) => path.join(RUNS, `${id.replace(/[^a-zA-Z0-9-]/g, "")}.json`);

export async function getRun(id: string): Promise<Run | null> {
  try {
    return JSON.parse(await readFile(runFile(id), "utf8")) as Run;
  } catch {
    return null;
  }
}

// Read-only copies of real runs executed earlier (demo-runs/). Shown labelled as previous executions,
// never as a new run, and never writable (review is disabled on them).
const ARCHIVE = path.join(process.cwd(), "demo-runs");
export async function getArchivedRun(id: string): Promise<Run | null> {
  try {
    return JSON.parse(await readFile(path.join(ARCHIVE, `${id.replace(/[^a-zA-Z0-9-]/g, "")}.json`), "utf8")) as Run;
  } catch {
    return null;
  }
}
export async function listArchivedRuns() {
  const { readdir } = await import("node:fs/promises");
  let files: string[] = [];
  try {
    files = (await readdir(ARCHIVE)).filter((f) => f.endsWith(".json"));
  } catch {}
  const runs = await Promise.all(files.map((f) => getArchivedRun(f.replace(/\.json$/, ""))));
  return runs
    .filter((r): r is Run => !!r)
    .map((r) => ({
      run_id: r.run_id,
      session_id: r.input.current.session_id,
      objective: r.input.current.objective,
      students: r.input.current.participants.filter((p: any) => p.role === "student").map((p: any) => p.id),
      next_theme: r.input.next_curriculum.theme,
      history_status: r.input.history.history_status,
      status: r.status,
      review_status: r.review.status,
      model: r.model,
      created_at: r.created_at,
    }))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

async function save(run: Run) {
  run.updated_at = new Date().toISOString();
  await writeAtomic(runFile(run.run_id), JSON.stringify(run, null, 2));
}

/** create_run: same idempotency key returns the existing run instead of creating a second one. */
export async function createRun(input: any, idempotencyKey: string, historyProvenance: string): Promise<{ run: Run; created: boolean }> {
  return withLock(`idem:${idempotencyKey}`, async () => {
    const idemFile = path.join(IDEM, idempotencyKey);
    try {
      const existing = await getRun((await readFile(idemFile, "utf8")).trim());
      // a failed run is terminal: retrying creates a new run (the failed one is kept, never deleted)
      if (existing && existing.status !== "failed") return { run: existing, created: false };
    } catch {}
    const now = new Date().toISOString();
    const run: Run = {
      run_id: `run-${now.slice(0, 10)}-${randomUUID().slice(0, 8)}`,
      idempotency_key: idempotencyKey,
      version: 1,
      status: "queued",
      created_at: now,
      updated_at: now,
      orchestration: "server_fallback",
      persistence: "local_json_file",
      prompt_version: "0.6",
      schema_version: "0.6",
      model: null,
      input,
      history_provenance: historyProvenance,
      E: null,
      D: null,
      evidence_hash: null,
      analysis_hash: null,
      lp_snapshot: null,
      gate_results: {},
      events: [],
      error: null,
      readback: null,
      review: { status: "pending_review", versions: [], readback: null },
    };
    await save(run);
    await writeAtomic(idemFile, run.run_id);
    return { run, created: true };
  });
}

/** Generic locked mutation with optimistic version check. Never used to set ready/approved_verified. */
export async function mutateRun(id: string, fn: (r: Run) => void, expectedVersion?: number): Promise<Run> {
  return withLock(id, async () => {
    const r = await getRun(id);
    if (!r) throw new Error(`run ${id} not found`);
    if (expectedVersion !== undefined && r.version !== expectedVersion) throw new Error("VERSION_CONFLICT");
    fn(r);
    if ((r.status as string) === "ready" || r.review.status === "approved_verified") {
      // Only the readback functions below may produce these states.
      const before = await getRun(id);
      if (before?.status !== r.status || before?.review.status !== r.review.status) throw new Error("FORBIDDEN_STATE_TRANSITION");
    }
    r.version += 1;
    await save(r);
    return r;
  });
}

export async function transitionRun(id: string, from: RunStatus, to: Exclude<RunStatus, "ready">) {
  return mutateRun(id, (r) => {
    if (r.status !== from) throw new Error(`TRANSITION_REJECTED ${r.status}→${to}`);
    r.status = to;
  });
}

export async function appendEvent(id: string, ev: Omit<RunEvent, "at">) {
  return mutateRun(id, (r) => {
    r.events.push({ ...ev, at: new Date().toISOString() });
  });
}

export async function markFailed(id: string, code: string, detail: string) {
  return mutateRun(id, (r) => {
    r.status = "failed";
    r.error = { code, detail };
    r.events.push({ step: "mark_failed", at: new Date().toISOString(), ok: false, detail: `${code}: ${detail}` });
  });
}

/** commit_analysis: E, D, hashes and LP snapshot written together in one file write. */
export async function commitAnalysis(id: string, data: { E: any; D: any; lp_snapshot: any }) {
  return mutateRun(id, (r) => {
    if (r.status !== "running") throw new Error(`COMMIT_REJECTED status=${r.status}`);
    r.E = data.E;
    r.D = data.D;
    r.lp_snapshot = data.lp_snapshot;
    r.evidence_hash = sha256(data.E);
    r.analysis_hash = sha256(data.D);
  });
}

/** verify_and_mark_ready: re-reads the persisted run from disk and only marks ready if hashes and counts match. */
export async function verifyAndMarkReady(id: string, expected: { evidence_hash: string; analysis_hash: string; students: number; evidences: number }) {
  return withLock(id, async () => {
    const r = await getRun(id);
    if (!r) throw new Error("READBACK_MISSING");
    const evidences = (r.E?.students ?? []).reduce((a: number, s: any) => a + s.evidence.length, 0);
    const okHash = sha256(r.E) === expected.evidence_hash && sha256(r.D) === expected.analysis_hash;
    const okCounts = (r.D?.students?.length ?? -1) === expected.students && evidences === expected.evidences;
    if (!okHash || !okCounts || r.status !== "running") {
      r.status = "failed";
      r.error = { code: "READBACK_MISMATCH", detail: `hash=${okHash} counts=${okCounts} status=${r.status}` };
    } else {
      r.status = "ready";
      r.readback = { verified_at: new Date().toISOString(), ...expected };
      r.events.push({ step: "verify_and_mark_ready", at: new Date().toISOString(), ok: true, detail: "readback de disco: hashes y conteos coinciden" });
    }
    r.version += 1;
    await save(r);
    return r;
  });
}

/** commit_review: versions per-student decisions + group brief together, then readback before approved_verified. */
export async function commitReview(id: string, baseVersion: number, review: any, status: "approved_verified" | "rejected" | "pending_review") {
  return withLock(id, async () => {
    const r = await getRun(id);
    if (!r) throw new Error("RUN_NOT_FOUND");
    if (r.version !== baseVersion) throw new Error("VERSION_CONFLICT");
    if (r.status !== "ready") throw new Error(`REVIEW_REJECTED status=${r.status}`);
    const entry = { ...review, review_version: r.review.versions.length + 1, saved_at: new Date().toISOString() };
    r.review.versions.push(entry);
    r.review.status = status === "approved_verified" ? "pending_review" : status;
    r.review.readback = null;
    r.version += 1;
    await save(r);
    // readback
    const back = await getRun(id);
    const last = back?.review.versions.at(-1);
    if (status === "approved_verified" && back && sha256(last) === sha256(entry)) {
      back.review.status = "approved_verified";
      back.review.readback = { verified_at: new Date().toISOString(), review_hash: sha256(entry) };
      back.version += 1;
      await save(back);
      return back;
    }
    return back ?? r;
  });
}
