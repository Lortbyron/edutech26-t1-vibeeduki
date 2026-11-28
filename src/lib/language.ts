// Deterministic language guess for a transcript (no AI): counts frequent function words.
// Used only to prefill/warn in the form; the teacher can always override it.
const MARKERS: Record<string, string[]> = {
  Spanish: ["que", "de", "el", "la", "los", "las", "y", "es", "porque", "para", "con", "una", "un", "por", "no", "me", "mi", "muy", "pero", "qué", "cómo", "está", "también"],
  English: ["the", "and", "is", "to", "you", "because", "it", "of", "a", "i", "my", "what", "do", "can", "are", "for", "with", "this", "that", "how"],
  Portuguese: ["que", "de", "o", "a", "os", "as", "e", "é", "porque", "para", "com", "uma", "um", "não", "você", "muito", "também"],
  French: ["le", "la", "les", "et", "est", "je", "tu", "vous", "pour", "avec", "une", "un", "parce", "que", "pas", "très"],
};
export const LANGUAGES = ["Spanish", "English", "Portuguese", "French"] as const;
export const LANGUAGE_ES: Record<string, string> = { Spanish: "Español", English: "Inglés", Portuguese: "Portugués", French: "Francés" };

export function detectLanguage(texts: string[]): string | null {
  const words = texts.join(" ").toLowerCase().normalize("NFC").match(/[\p{L}']+/gu) ?? [];
  if (words.length < 8) return null;
  const scores = Object.entries(MARKERS).map(([lang, list]) => {
    const set = new Set(list);
    return [lang, words.filter((w) => set.has(w)).length / words.length] as const;
  });
  scores.sort((a, b) => b[1] - a[1]);
  const [best, second] = scores;
  return best[1] >= 0.08 && best[1] - second[1] >= 0.02 ? best[0] : null;
}
