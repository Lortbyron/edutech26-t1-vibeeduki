// Nodo Code de n8n "Filtro de privacidad" (fuente versionada; se pega igual en WF01).
// Determinista, sin IA: bloquea la transcripción ANTES de enviarla al modelo si encuentra posibles datos personales.
// Regla del concurso y LOPDP: solo datos sintéticos; los estudiantes se identifican con códigos (EST-014, STUDENT_A, ALUMNO_1).
const f = $input.first().json;
const text = String(f["Transcripción"] ?? f.transcript ?? "");
const findings = [];
const add = (tipo, ejemplo) => { if (findings.length < 8) findings.push(`${tipo}: «${String(ejemplo).slice(0, 40)}»`); };

for (const m of text.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g)) add("Correo electrónico", m[0]);
for (const m of text.matchAll(/(?:\+?\d[\d\s-]{7,}\d)/g)) {
  const d = m[0].replace(/\D/g, "");
  if (d.length === 10 && /^[0-2]\d/.test(d)) add("Posible cédula o teléfono", m[0]);
  else if (d.length >= 9) add("Posible teléfono", m[0]);
}
for (const m of text.matchAll(/https?:\/\/\S+/g)) add("Enlace", m[0]);
for (const m of text.matchAll(/\b(?:me llamo|mi nombre es|my name is|soy)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)/g)) add("Nombre propio en el texto", m[1]);

// Hablantes: deben ser roles o códigos, no nombres de personas.
const allowed = /^(TEACHER|PROFESOR|PROFESORA|DOCENTE|MAESTRO|MAESTRA|T|STUDENT[_ -]?\w+|ALUMN[OA][_ -]?\w+|ESTUDIANTE[_ -]?\w+|EST[_ -]?\d+|S\d+|[A-Z])$/i;
const speakers = [...new Set([...text.matchAll(/^\s*([^:\n]{1,40}):/gm)].map((m) => m[1].trim()))];
for (const s of speakers) if (!allowed.test(s.replace(/\s+/g, "_"))) add("Hablante con posible nombre propio (usa un código como EST-014)", s);

return [{ json: { ...f, privacy_ok: findings.length === 0, privacy_findings: findings, privacy_summary: findings.join("\n") } }];
