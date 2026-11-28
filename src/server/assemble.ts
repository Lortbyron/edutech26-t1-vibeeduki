/* eslint-disable @typescript-eslint/no-explicit-any */
// Builds the contract input (09) from what the browser sends. History is ALWAYS resolved here,
// never trusted from the client (contract §Request).
import { gateInput } from "@/contract/gates";
import { getHistorySnapshot, type HistoryMode } from "./history";

export function assembleInput(body: any) {
  const mode: HistoryMode = body?.history_mode === "none" ? "none" : "seed_fixture";
  const current = body?.current;
  const next_curriculum = body?.next_curriculum;
  if (!current || !next_curriculum) {
    return { input: null, provenance: "none", gate: { ok: false, errors: [{ code: "missing_fields", path: "/", message: "faltan current o next_curriculum" }] } };
  }
  const { history, provenance } = getHistorySnapshot(current, mode);
  const input = { current, next_curriculum, history };
  return { input, provenance, gate: gateInput(input) };
}
