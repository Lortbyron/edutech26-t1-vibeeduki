// Live progress for a phase that is being streamed: detects which output section the model is writing
// by looking for the schema keys in the partial JSON. Informative only (shown as "aprox." in the UI).
import { mutateRun } from "./store";

const SECTIONS: Record<"E" | "D", [string, string][]> = {
  E: [
    ["\"students\"", "Leyendo la clase turno a turno"],
    ["\"evidence\"", "Anotando quién dijo qué y con qué apoyo"],
    ["\"limits\"", "Marcando límites de cada evidencia"],
    ["\"global_limits\"", "Cerrando la evidencia"],
  ],
  D: [
    ["\"language_profile\"", "Perfil comunicativo de cada estudiante"],
    ["\"priority\"", "Prioridad pedagógica y su razón"],
    ["\"teacher_guidance\"", "Retroalimentación para el profesor"],
    ["\"longitudinal_interpretation\"", "Lo que dice la memoria"],
    ["\"route_horizon\"", "Ruta NOW / NEXT / LATER"],
    ["\"group_teacher_brief\"", "Plan para todo el grupo"],
    ["\"material\"", "Material para la clase"],
    ["\"phases\"", "Fases y adaptaciones"],
    ["\"language_progress_transitions\"", "Language Progress"],
  ],
};
// Rough output size seen in real runs (characters of JSON); only for an approximate bar.
const EXPECTED: Record<"E" | "D", number> = { E: 9000, D: 44000 };

export function progressReporter(runId: string, phase: "E" | "D") {
  const started = new Date().toISOString();
  let last = 0;
  let writing = Promise.resolve();
  const report = (soFar: string) => {
    const now = Date.now();
    if (soFar && now - last < 2500) return; // throttle writes
    last = now;
    // current section = the schema key that appears last in the partial text (students repeat the same keys)
    const pos = SECTIONS[phase].map(([k, label]) => [soFar.lastIndexOf(k), label] as const).filter(([i]) => i >= 0);
    pos.sort((a, b) => a[0] - b[0]);
    const found = [...new Set(pos.map(([, label]) => label))];
    const latest = pos[pos.length - 1];
    const ids = [...soFar.matchAll(/"student_id"\s*:\s*"([^"]+)"/g)];
    const who = ids.length && latest && phase === "D" && !/grupo|Material|Fases|Language/.test(latest[1]) ? ` · ${ids[ids.length - 1][1]}` : "";
    const section = soFar ? (latest ? latest[1] + who : SECTIONS[phase][0][1]) : "Pensando antes de escribir";
    writing = writing.then(() =>
      mutateRun(runId, (r) => {
        if (r.status !== "running") return; // phase already finished: never touch a closed run
        r.progress = {
          phase,
          section,
          sections_done: found.filter((l) => l !== latest?.[1]),
          chars: soFar.length,
          expected_chars: EXPECTED[phase],
          started_at: started,
          updated_at: new Date().toISOString(),
        };
      })
        .then(() => undefined)
        .catch(() => undefined),
    );
  };
  report(""); // phase started: the model reasons before the first token
  return report;
}
