// Deterministic transcript parser: "SPEAKER: text" lines -> contract `current` turns.
// No AI involved. Lines without "NAME:" are appended to the previous turn.
export type Role = "teacher" | "student";
export type Turn = { id: string; speaker_id: string; text: string };
export type Participant = { id: string; role: Role };

const TEACHER_HINT = /^(teacher|profesor|profesora|maestro|maestra|docente|t)$/i;

export function normalizeSpeaker(raw: string): string {
  return raw
    .trim()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .toUpperCase();
}

export function guessRole(id: string): Role {
  return TEACHER_HINT.test(id) || id.startsWith("TEACHER") || id.startsWith("PROFESOR") || id.startsWith("DOCENTE") ? "teacher" : "student";
}

export function parseTranscript(text: string): { turns: Turn[]; speakers: string[]; warnings: string[] } {
  const turns: Turn[] = [];
  const warnings: string[] = [];
  const speakers: string[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const l = line.trim();
    if (!l) return;
    const m = l.match(/^(?:\[?T?\d+\]?\s*[-.)]?\s*)?([^:]{1,40}):\s*(.+)$/);
    if (m && /[A-Za-zÀ-ÿ]/.test(m[1])) {
      const sp = normalizeSpeaker(m[1]);
      if (!speakers.includes(sp)) speakers.push(sp);
      turns.push({ id: `T${String(turns.length + 1).padStart(2, "0")}`, speaker_id: sp, text: m[2].trim() });
    } else if (turns.length) {
      turns[turns.length - 1].text += " " + l;
    } else {
      warnings.push(`Línea ${i + 1} sin hablante ("NOMBRE: texto"): se ignoró.`);
    }
  });
  return { turns, speakers, warnings };
}

export function turnsToText(turns: { speaker_id: string; text: string }[]) {
  return turns.map((t) => `${t.speaker_id}: ${t.text}`).join("\n");
}
