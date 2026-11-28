/* eslint-disable @typescript-eslint/no-explicit-any */
// get_history_snapshot (lean): the only history source is the seeded fixture 05b, labelled seed_fixture.
// It is NOT an AI execution. Filters by student, language and session_order < current.
// Sessions that involve students not present in the current class are excluded (not mixed).
import { contractJson } from "./contract";

export type HistoryMode = "seed_fixture" | "none";

export function emptyHistory(status: "no_prior_history" | "unavailable" = "no_prior_history") {
  return {
    history_status: status,
    sessions: [],
    previous_effective_decisions: [],
    limitations: [
      status === "no_prior_history"
        ? "No hay clases previas registradas para estos estudiantes en este idioma; no se infiere pasado."
        : "Historial no disponible en esta ejecución.",
    ],
    language_progress: [],
    continuity_notes: { status: "not_documented", notes: [] },
  };
}

export function getHistorySnapshot(current: any, mode: HistoryMode) {
  if (mode === "none") return { history: emptyHistory(), provenance: "none" };
  const seed = structuredClone(contractJson<any>("05b_history_fixture.json"));
  const students = new Set(current.participants.filter((p: any) => p.role === "student").map((p: any) => p.id));
  const sessions = seed.sessions.filter((h: any) => {
    const src = h.source;
    const srcStudents = src.participants.filter((p: any) => p.role === "student").map((p: any) => p.id);
    return (
      src.target_language === current.target_language &&
      src.session_order < current.session_order &&
      src.session_id !== current.session_id &&
      srcStudents.length > 0 &&
      srcStudents.every((s: string) => students.has(s))
    );
  });
  const kept = new Set(sessions.map((h: any) => h.source.session_id));
  const keptEvidence = new Set(
    sessions.flatMap((h: any) => h.evidence.students.flatMap((s: any) => s.evidence.map((v: any) => v.evidence_id))),
  );
  const decisions = seed.previous_effective_decisions.filter(
    (p: any) => kept.has(p.session_id) && students.has(p.student_id) && p.evidence_ids.every((x: string) => keptEvidence.has(x)),
  );
  const lp = seed.language_progress.filter(
    (r: any) =>
      students.has(r.student_id) &&
      r.target_language === current.target_language &&
      r.events.every((v: any) => kept.has(v.session_id) && v.evidence_ids.every((x: string) => keptEvidence.has(x))),
  );
  const notes = seed.continuity_notes.notes.filter((n: any) => students.has(n.student_id) && n.evidence_ids.every((x: string) => keptEvidence.has(x)));
  if (!sessions.length) return { history: emptyHistory(), provenance: "seed_fixture_no_match" };
  return {
    history: {
      history_status: "available_fixture",
      sessions,
      previous_effective_decisions: decisions,
      limitations: [...seed.limitations, "Historial sembrado (seed_fixture) del paquete de contrato; no es una ejecución de IA."],
      language_progress: lp,
      continuity_notes: { status: notes.length ? seed.continuity_notes.status : "not_documented", notes },
    },
    provenance: "seed_fixture",
  };
}
