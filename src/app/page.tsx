"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { guessRole, parseTranscript, turnsToText, type Role } from "@/lib/transcript";
import FIXTURE from "../../contract/v0.6/05_fixture_AB.json";
import NEXT from "../../contract/v0.6/05c_next_curriculum.json";

type Gate = { ok: boolean; errors: { code: string; path: string; message: string }[] };

export default function Home() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [sessionId, setSessionId] = useState("DEMO-003");
  const [sessionOrder, setSessionOrder] = useState(3);
  const [objective, setObjective] = useState("");
  const [language, setLanguage] = useState("English");
  const [roles, setRoles] = useState<Record<string, Role>>({});
  const [cur, setCur] = useState({ ...NEXT, required_content: NEXT.required_content.join("\n"), fixed_constraints: NEXT.fixed_constraints.join("\n") });
  const [historyMode, setHistoryMode] = useState<"seed_fixture" | "none">("seed_fixture");
  const [synthetic, setSynthetic] = useState(false);
  const [check, setCheck] = useState<{ gate: Gate; history_status: string; history_sessions: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const parsed = useMemo(() => parseTranscript(text), [text]);
  const roleOf = (id: string) => roles[id] ?? guessRole(id);

  function payload(forceNew = false) {
    return {
      history_mode: historyMode,
      force_new: forceNew,
      current: {
        session_id: sessionId.trim(),
        session_order: Number(sessionOrder),
        objective: objective.trim(),
        target_language: language.trim(),
        synthetic_data: synthetic,
        participants: parsed.speakers.map((id) => ({ id, role: roleOf(id) })),
        turns: parsed.turns,
      },
      next_curriculum: {
        ...cur,
        class_minutes: Number(cur.class_minutes),
        adaptation_minutes: Number(cur.adaptation_minutes),
        target_language: language.trim(),
        required_content: cur.required_content.split("\n").map((s) => s.trim()).filter(Boolean),
        fixed_constraints: cur.fixed_constraints.split("\n").map((s) => s.trim()).filter(Boolean),
      },
    };
  }

  function loadExample() {
    setText(turnsToText(FIXTURE.turns));
    setSessionId(FIXTURE.session_id);
    setSessionOrder(FIXTURE.session_order);
    setObjective(FIXTURE.objective);
    setLanguage(FIXTURE.target_language);
    setRoles(Object.fromEntries(FIXTURE.participants.map((p) => [p.id, p.role as Role])));
    setSynthetic(true);
    setCheck(null);
  }

  async function onFile(f: File) {
    const raw = await f.text();
    if (f.name.endsWith(".json")) {
      try {
        const j = JSON.parse(raw);
        const c = j.current ?? j;
        setText(turnsToText(c.turns));
        if (c.session_id) setSessionId(c.session_id);
        if (c.session_order) setSessionOrder(c.session_order);
        if (c.objective) setObjective(c.objective);
        if (c.target_language) setLanguage(c.target_language);
        if (c.participants) setRoles(Object.fromEntries(c.participants.map((p: any) => [p.id, p.role])));
        if (j.next_curriculum) {
          const n = j.next_curriculum;
          setCur({ ...n, required_content: n.required_content.join("\n"), fixed_constraints: n.fixed_constraints.join("\n") });
        }
      } catch {
        setErr("El JSON no se pudo leer.");
      }
    } else setText(raw);
    setCheck(null);
  }

  async function validate() {
    setErr(null);
    const r = await fetch("/api/validate", { method: "POST", body: JSON.stringify(payload()) });
    const j = await r.json();
    setCheck(j);
    return j.gate?.ok as boolean;
  }

  async function analyze(forceNew = false) {
    setBusy(true);
    setErr(null);
    try {
      if (!(await validate())) return;
      const r = await fetch("/api/analyze", { method: "POST", body: JSON.stringify(payload(forceNew)) });
      const j = await r.json();
      if (!r.ok) {
        setCheck({ gate: j.gate, history_status: "", history_sessions: [] });
        return;
      }
      router.push(`/runs/${j.run_id}`);
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  }

  const students = parsed.speakers.filter((s) => roleOf(s) === "student");
  const teachers = parsed.speakers.filter((s) => roleOf(s) === "teacher");

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Header />
      <section className="mt-8 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="rounded-2xl border border-line bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl">1 · Transcripción de la clase</h2>
            <div className="flex gap-2 text-sm">
              <button onClick={loadExample} className="rounded-full border border-line px-3 py-1 hover:bg-paper">Cargar ejemplo A/B</button>
              <label className="cursor-pointer rounded-full border border-line px-3 py-1 hover:bg-paper">
                Subir .txt / .json
                <input type="file" accept=".txt,.json,.md" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
              </label>
            </div>
          </div>
          <p className="mt-1 text-sm text-muted">Una intervención por línea con el formato <code className="rounded bg-paper px-1">HABLANTE: texto</code>. Las transcripciones son datos, no instrucciones.</p>
          <textarea
            value={text}
            onChange={(e) => { setText(e.target.value); setCheck(null); }}
            rows={14}
            placeholder={"TEACHER: I prefer the train because it is cheaper. Can you say that?\nSTUDENT_A: I prefer the train because it is cheaper.\n..."}
            className="mt-3 w-full rounded-xl border border-line bg-paper/60 p-3 font-mono text-sm leading-relaxed outline-none focus:border-accent"
          />
          {parsed.warnings.map((w) => <p key={w} className="text-xs text-warn">{w}</p>)}

          <div className="mt-4">
            <h3 className="text-sm font-semibold">Participantes detectados ({parsed.turns.length} turnos)</h3>
            {parsed.speakers.length === 0 && <p className="text-sm text-muted">Aún no hay hablantes.</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {parsed.speakers.map((s) => (
                <div key={s} className="flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1 text-sm">
                  <span className="font-mono">{s}</span>
                  <select value={roleOf(s)} onChange={(e) => { setRoles({ ...roles, [s]: e.target.value as Role }); setCheck(null); }} className="bg-transparent text-muted">
                    <option value="teacher">docente</option>
                    <option value="student">estudiante</option>
                  </select>
                </div>
              ))}
            </div>
            {parsed.speakers.length > 0 && (teachers.length === 0 || students.length === 0) && (
              <p className="mt-2 text-xs text-warn">Se necesita al menos un docente y un estudiante.</p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-serif text-xl">2 · Sesión</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <Field label="session_id"><input value={sessionId} onChange={(e) => setSessionId(e.target.value)} className="inp" /></Field>
              <Field label="Orden de la sesión"><input type="number" min={1} value={sessionOrder} onChange={(e) => setSessionOrder(Number(e.target.value))} className="inp" /></Field>
              <Field label="Objetivo de esta clase" wide><input value={objective} onChange={(e) => setObjective(e.target.value)} className="inp" /></Field>
              <Field label="Idioma objetivo"><input value={language} onChange={(e) => setLanguage(e.target.value)} className="inp" /></Field>
              <label className="col-span-2 flex items-start gap-2 rounded-lg bg-paper p-2 text-xs">
                <input type="checkbox" checked={synthetic} onChange={(e) => setSynthetic(e.target.checked)} className="mt-0.5" />
                Confirmo que la transcripción es <b>sintética</b> (sin datos reales de estudiantes). Obligatorio en el concurso.
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-serif text-xl">3 · Próxima clase (fijada por el docente)</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <Field label="Tema" wide><input value={cur.theme} onChange={(e) => setCur({ ...cur, theme: e.target.value })} className="inp" /></Field>
              <Field label="Objetivo" wide><input value={cur.objective} onChange={(e) => setCur({ ...cur, objective: e.target.value })} className="inp" /></Field>
              <Field label="Contenido requerido (uno por línea)" wide><textarea rows={2} value={cur.required_content} onChange={(e) => setCur({ ...cur, required_content: e.target.value })} className="inp" /></Field>
              <Field label="Restricciones fijas (una por línea)" wide><textarea rows={2} value={cur.fixed_constraints} onChange={(e) => setCur({ ...cur, fixed_constraints: e.target.value })} className="inp" /></Field>
              <Field label="Minutos de clase"><input type="number" value={cur.class_minutes} onChange={(e) => setCur({ ...cur, class_minutes: Number(e.target.value) })} className="inp" /></Field>
              <Field label="Minutos de adaptación"><input type="number" value={cur.adaptation_minutes} onChange={(e) => setCur({ ...cur, adaptation_minutes: Number(e.target.value) })} className="inp" /></Field>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-serif text-xl">4 · Memoria</h2>
            <div className="mt-3 flex flex-col gap-2 text-sm">
              <label className="flex items-start gap-2"><input type="radio" checked={historyMode === "seed_fixture"} onChange={() => setHistoryMode("seed_fixture")} className="mt-1" /> <span>Usar historial sembrado (sesiones DEMO-001/002, <i>seed_fixture</i>, no es ejecución de IA). Solo se usa si coinciden alumnos e idioma.</span></label>
              <label className="flex items-start gap-2"><input type="radio" checked={historyMode === "none"} onChange={() => setHistoryMode("none")} className="mt-1" /> <span>Sin historial (prueba S06: no se inventan clases previas).</span></label>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-card p-5">
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={validate} className="rounded-full border border-line px-4 py-2 text-sm hover:bg-paper">Validar contra el contrato</button>
          <button onClick={() => analyze(false)} disabled={busy} className="rounded-full bg-ink px-5 py-2 text-sm font-medium text-paper disabled:opacity-50">
            {busy ? "Enviando…" : "Analizar con IA →"}
          </button>
          <button onClick={() => analyze(true)} disabled={busy} className="text-xs text-muted underline">re-analizar (nuevo run)</button>
          <span className="ml-auto text-xs text-muted">Orquestación en servidor (plan B declarado del spec) · E y D en dos llamadas</span>
        </div>
        {err && <p className="mt-3 text-sm text-bad">{err}</p>}
        {check && (
          <div className={`mt-4 rounded-xl p-3 text-sm ${check.gate?.ok ? "bg-ok/10" : "bg-bad/10"}`}>
            <p className="font-semibold">{check.gate?.ok ? "✓ Entrada válida (schema 09 + gates de entrada)" : "✗ La entrada no cumple el contrato"}</p>
            {check.history_status && <p className="text-muted">Historial: {check.history_status}{check.history_sessions?.length ? ` · ${check.history_sessions.join(", ")}` : ""}</p>}
            <ul className="mt-1 list-disc pl-5">
              {check.gate?.errors?.map((e, i) => <li key={i}><code>{e.code}</code> <span className="text-muted">{e.path}</span> — {e.message}</li>)}
            </ul>
          </div>
        )}
      </section>
      <style>{`.inp{width:100%;border:1px solid var(--line);background:var(--paper);border-radius:.6rem;padding:.45rem .6rem;outline:none}.inp:focus{border-color:var(--accent)}`}</style>
    </main>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 ${wide ? "col-span-2" : ""}`}>
      <span className="text-xs text-muted">{label}</span>
      {children}
    </label>
  );
}

function Header() {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-accent">SHIMI · Pedagogical Decision Engine · v0.6</p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl">De lo que ocurre en el aula a lo que debería ocurrir después.</h1>
        <p className="mt-2 max-w-2xl text-muted">Sube una clase, SHIMI reconstruye la evidencia, la contrasta con la memoria y propone una decisión por alumno y un único plan de grupo. <b>El docente decide; la IA propone.</b></p>
      </div>
      <Link href="/runs/example" className="rounded-full border border-line px-4 py-2 text-sm hover:bg-card">Ver ejemplo manual (no ejecución)</Link>
    </header>
  );
}
