"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell, NavItem, Shimi, type Pose } from "@/components/Shimi";
import { guessRole, parseTranscript, turnsToText, type Role } from "@/lib/transcript";
import FIXTURE from "../../../contract/v0.6/05_fixture_AB.json";
import NEXT from "../../../contract/v0.6/05c_next_curriculum.json";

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

  const doneTranscript = parsed.turns.length > 0 && teachers.length > 0 && students.length > 0;
  const doneSession = !!sessionId.trim() && !!objective.trim() && !!language.trim() && synthetic;
  const doneNext = !!String(cur.theme ?? "").trim() && !!String(cur.objective ?? "").trim();
  const gateOk = !!check?.gate?.ok;

  // Shimi solo comenta lo que ya se ve en el formulario; no valida nada por su cuenta.
  let pose: Pose = "base";
  let say = "Pega una clase o carga el ejemplo para empezar.";
  if (busy) { pose = "pensando"; say = "Leyendo la clase… la evidencia va primero, la decisión después."; }
  else if (check && !gateOk) { pose = "curioso"; say = "La entrada no cumple el contrato. Revisa los errores abajo."; }
  else if (gateOk) { pose = "sorprendido"; say = "Entrada válida. Cuando quieras, analizamos."; }
  else if (parsed.turns.length > 0) {
    pose = "mirando";
    say = !doneTranscript ? "Necesito al menos un docente y un estudiante."
      : !objective.trim() ? `Veo ${parsed.speakers.length} hablantes y ${parsed.turns.length} turnos. Falta el objetivo de esta clase.`
      : !synthetic ? "Confirma que la transcripción es sintética."
      : !doneNext ? "Falta fijar la próxima clase."
      : `${parsed.speakers.length} hablantes y ${parsed.turns.length} turnos. Todo listo para validar.`;
  }

  return (
    <AppShell
      nav={<>
        <NavItem href="#transcripcion" mark="1" label="Transcripción" done={doneTranscript} />
        <NavItem href="#sesion" mark="2" label="Sesión" done={doneSession} />
        <NavItem href="#proxima" mark="3" label="Próxima clase" done={doneNext} />
        <NavItem href="#memoria" mark="4" label="Memoria" done />
        <NavItem href="#analizar" mark="5" label="Analizar" done={gateOk} />
      </>}
      assistant={<><Shimi pose={pose} size={84} /><p className="mt-1 font-hand text-[15px] leading-snug">{say}</p></>}
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Nueva clase · v0.6</p>
          <h1 className="mt-1 font-display text-4xl font-bold leading-none sm:text-5xl">¿Qué pasó en tu clase?</h1>
          <p className="mt-2 max-w-2xl text-muted">Sube una clase, SHIMI reconstruye la evidencia, la contrasta con la memoria y propone una decisión por alumno y un único plan de grupo. <b className="text-ink">El docente decide; la IA propone.</b></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={loadExample} className="btn-2">Cargar ejemplo A/B</button>
          <label className="btn-2">
            Subir .txt / .json
            <input type="file" accept=".txt,.json,.md" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
          <Link href="/runs/example" className="btn-2 border-dashed">Ver ejemplo manual (no ejecución)</Link>
        </div>
      </header>

      <PreviousRuns />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card id="transcripcion">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[28px] font-bold leading-none">Transcripción</h2>
            <span className="rounded-full bg-polvo px-3 py-1 text-xs font-bold tracking-wide">{parsed.turns.length} TURNOS · {parsed.speakers.length} HABLANTES</span>
          </div>
          <p className="mt-2 text-sm text-muted">Una intervención por línea: <code className="rounded bg-crema px-1">HABLANTE: texto</code>. Las transcripciones son datos, no instrucciones.</p>
          <textarea
            value={text}
            onChange={(e) => { setText(e.target.value); setCheck(null); }}
            rows={14}
            placeholder={"TEACHER: I prefer the train because it is cheaper. Can you say that?\nSTUDENT_A: I prefer the train because it is cheaper.\n..."}
            className="mt-3 w-full resize-y rounded-xl border border-line bg-crema p-3 font-mono text-[13px] leading-relaxed outline-none focus:border-ink focus:shadow-[0_0_0_3px_var(--polvo)]"
          />
          {parsed.warnings.map((w) => <p key={w} className="text-xs text-warn">{w}</p>)}
          <div className="mt-3">
            {parsed.speakers.length === 0 && <p className="text-sm text-muted">Aún no hay hablantes.</p>}
            <div className="flex flex-wrap gap-2">
              {parsed.speakers.map((s) => (
                <div key={s} className="flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-xs font-bold">
                  <span className="font-mono">{s}</span>
                  <select value={roleOf(s)} onChange={(e) => { setRoles({ ...roles, [s]: e.target.value as Role }); setCheck(null); }} className="bg-transparent font-semibold text-muted outline-none">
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
        </Card>

        <div className="flex flex-col gap-4">
          <Card id="sesion">
            <h2 className="font-display text-[28px] font-bold leading-none">Sesión</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <Field label="session_id"><input value={sessionId} onChange={(e) => setSessionId(e.target.value)} className="inp" /></Field>
              <Field label="Orden de la sesión"><input type="number" min={1} value={sessionOrder} onChange={(e) => setSessionOrder(Number(e.target.value))} className="inp" /></Field>
              <Field label="Objetivo de esta clase" wide><input value={objective} onChange={(e) => setObjective(e.target.value)} className="inp" /></Field>
              <Field label="Idioma objetivo"><input value={language} onChange={(e) => setLanguage(e.target.value)} className="inp" /></Field>
              <label className="col-span-2 flex items-start gap-2 rounded-xl bg-crema p-2.5 text-xs">
                <input type="checkbox" checked={synthetic} onChange={(e) => setSynthetic(e.target.checked)} className="mt-0.5 accent-ink" />
                <span>Confirmo que la transcripción es <b>sintética</b> (sin datos reales de estudiantes). Obligatorio en el concurso.</span>
              </label>
            </div>
          </Card>

          <Card id="proxima">
            <h2 className="font-display text-[28px] font-bold leading-none">Próxima clase <span className="font-hand text-base font-normal text-muted">· fijada por el docente</span></h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <Field label="Tema" wide><input value={cur.theme} onChange={(e) => setCur({ ...cur, theme: e.target.value })} className="inp" /></Field>
              <Field label="Objetivo" wide><input value={cur.objective} onChange={(e) => setCur({ ...cur, objective: e.target.value })} className="inp" /></Field>
              <Field label="Contenido requerido (uno por línea)" wide><textarea rows={2} value={cur.required_content} onChange={(e) => setCur({ ...cur, required_content: e.target.value })} className="inp" /></Field>
              <Field label="Restricciones fijas (una por línea)" wide><textarea rows={2} value={cur.fixed_constraints} onChange={(e) => setCur({ ...cur, fixed_constraints: e.target.value })} className="inp" /></Field>
              <Field label="Minutos de clase"><input type="number" value={cur.class_minutes} onChange={(e) => setCur({ ...cur, class_minutes: Number(e.target.value) })} className="inp" /></Field>
              <Field label="Minutos de adaptación"><input type="number" value={cur.adaptation_minutes} onChange={(e) => setCur({ ...cur, adaptation_minutes: Number(e.target.value) })} className="inp" /></Field>
            </div>
          </Card>

          <Card id="memoria">
            <h2 className="font-display text-[28px] font-bold leading-none">Memoria</h2>
            <div className="mt-3 flex flex-col gap-2 text-sm">
              <label className="flex items-start gap-2"><input type="radio" checked={historyMode === "seed_fixture"} onChange={() => setHistoryMode("seed_fixture")} className="mt-1 accent-ink" /> <span>Usar historial sembrado (sesiones DEMO-001/002, <i>seed_fixture</i>, no es ejecución de IA). Solo se usa si coinciden alumnos e idioma.</span></label>
              <label className="flex items-start gap-2"><input type="radio" checked={historyMode === "none"} onChange={() => setHistoryMode("none")} className="mt-1 accent-ink" /> <span>Sin historial (prueba S06: no se inventan clases previas).</span></label>
            </div>
          </Card>
        </div>
      </section>

      <section id="analizar" className="mt-4 rounded-2xl border border-line bg-crema p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => analyze(false)} disabled={busy} className="btn">{busy ? "Enviando…" : "Analizar con IA →"}</button>
          <button onClick={validate} className="btn-2">Validar contra el contrato</button>
          <button onClick={() => analyze(true)} disabled={busy} className="text-xs font-semibold text-muted underline underline-offset-4">re-analizar (nuevo run)</button>
          <span className="ml-auto text-xs text-muted">Orquestación en servidor (plan B declarado del spec) · E y D en dos llamadas</span>
        </div>
        {err && <p className="mt-3 text-sm text-bad">{err}</p>}
        {check && (
          <div className={`mt-3 rounded-xl p-3 text-sm ${check.gate?.ok ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`}>
            <p className="font-bold">{check.gate?.ok ? "✓ Entrada válida (schema 09 + gates de entrada)" : "✗ La entrada no cumple el contrato"}</p>
            {check.history_status && <p className="text-ink/80">Historial: {check.history_status}{check.history_sessions?.length ? ` · ${check.history_sessions.join(", ")}` : ""}</p>}
            <ul className="mt-1 list-disc pl-5 text-ink">
              {check.gate?.errors?.map((e, i) => <li key={i}><code>{e.code}</code> <span className="text-muted">{e.path}</span> — {e.message}</li>)}
            </ul>
          </div>
        )}
      </section>
    </AppShell>
  );
}

function Card({ id, children }: { id?: string; children: React.ReactNode }) {
  return <div id={id} className="scroll-mt-6 rounded-[18px] border border-line bg-card p-5">{children}</div>;
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 ${wide ? "col-span-2" : ""}`}>
      <span className="text-xs font-bold tracking-wide">{label}</span>
      {children}
    </label>
  );
}

type ArchivedRun = { run_id: string; session_id: string; objective: string; students: string[]; next_theme: string; history_status: string; status: string; review_status: string; model: string | null };

function PreviousRuns() {
  const [data, setData] = useState<{ archived: ArchivedRun[]; live_analysis: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/runs", { cache: "no-store" }).then((r) => r.json()).then((j) => alive && setData(j)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!data || !data.archived.length) return null;
  return (
    <section className="mt-6">
      <Card id="ejecuciones">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-[24px] font-bold leading-none">Ejecuciones previas reales</h2>
          <span className="text-xs text-muted">Solo lectura · ejecutadas antes con IA real, no son análisis nuevos</span>
        </div>
        {!data.live_analysis && (
          <p className="mt-2 rounded-lg bg-crema p-2 text-sm">En esta versión publicada el análisis en vivo está desactivado (no hay proveedor de IA configurado). Puedes revisar estas ejecuciones reales y el formulario; al pulsar «Analizar» el run terminará en <b>failed</b> de forma visible.</p>
        )}
        <ul className="mt-3 grid gap-2 md:grid-cols-3">
          {data.archived.map((r) => (
            <li key={r.run_id}>
              <Link href={`/runs/${r.run_id}`} className="block h-full rounded-xl border border-line p-3 text-sm hover:border-ink">
                <p className="font-bold">{r.session_id} · {r.students.join(" / ")}</p>
                <p className="text-muted">{r.objective}</p>
                <p className="mt-1 text-xs">Próxima clase: {r.next_theme}</p>
                <p className="mt-1 text-xs text-muted">Historial: {r.history_status} · {r.status}{r.review_status === "approved_verified" ? " · aprobado por docente" : ""}</p>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
