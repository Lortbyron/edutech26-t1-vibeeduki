"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell, NavItem, Shimi, type Pose } from "@/components/Shimi";
import { guessRole, parseTranscript, turnsToText, type Role } from "@/lib/transcript";
import { detectLanguage, LANGUAGE_ES, LANGUAGES } from "@/lib/language";
import FIXTURE from "../../../contract/v0.6/05_fixture_AB.json";
import NEXT from "../../../contract/v0.6/05c_next_curriculum.json";

type Gate = { ok: boolean; errors: { code: string; path: string; message: string }[] };

export default function Home() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [sessionId, setSessionId] = useState("CLASE-ACTUAL");
  const [sessionOrder, setSessionOrder] = useState(3);
  const [objective, setObjective] = useState("");
  const [languageInput, setLanguage] = useState("English");
  const [languageTouched, setLanguageTouched] = useState(false);
  const [roles, setRoles] = useState<Record<string, Role>>({});
  const [cur, setCur] = useState({ ...NEXT, required_content: NEXT.required_content.join("\n"), fixed_constraints: NEXT.fixed_constraints.join("\n") });
  const [historyMode, setHistoryMode] = useState<"seed_fixture" | "none">("seed_fixture");
  const [synthetic, setSynthetic] = useState(false);
  const [keepObjective, setKeepObjective] = useState(true);
  const [memory, setMemory] = useState<{ history_status: string; history_sessions: string[] } | null>(null);
  const [check, setCheck] = useState<{ gate: Gate; history_status: string; history_sessions: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const parsed = useMemo(() => parseTranscript(text), [text]);
  const roleOf = (id: string) => roles[id] ?? guessRole(id);
  // Idioma: detectado del texto salvo que el docente lo elija a mano. La próxima clase usa el mismo.
  const detectedLanguage = useMemo(() => detectLanguage(parsed.turns.map((t) => t.text)), [parsed]);
  const language = languageTouched ? languageInput : detectedLanguage ?? languageInput;
  const languageWarning = languageTouched && detectedLanguage && detectedLanguage !== languageInput;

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
        fixed_constraints: [
          ...(keepObjective ? ["Keep the teacher-selected curriculum theme and objective."] : []),
          ...cur.fixed_constraints.split("\n").map((s) => s.trim()).filter((s) => s && s !== "Keep the teacher-selected curriculum theme and objective."),
        ],
      },
    };
  }

  function loadExample() {
    setText(turnsToText(FIXTURE.turns));
    setSessionId(FIXTURE.session_id);
    setSessionOrder(FIXTURE.session_order);
    setObjective(FIXTURE.objective);
    setLanguage(FIXTURE.target_language);
    setLanguageTouched(false);
    setRoles(Object.fromEntries(FIXTURE.participants.map((p) => [p.id, p.role as Role])));
    setSynthetic(true);
    setHistoryMode("seed_fixture");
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
        if (c.target_language) {
          setLanguage(c.target_language);
          setLanguageTouched(true);
        }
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

  // Vista previa de la memoria: el servidor dice qué sesiones anteriores coinciden (alumnos e idioma).
  const previewKey = JSON.stringify([parsed.speakers, roles, language, historyMode, sessionOrder]);
  useEffect(() => {
    if (!parsed.speakers.length) return;
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/validate", { method: "POST", body: JSON.stringify(payload()) });
        const j = await r.json();
        setMemory({ history_status: j.history_status, history_sessions: j.history_sessions ?? [] });
      } catch {}
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey]);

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
  const doneNext = !!String(cur.theme ?? "").trim() && !!String(cur.objective ?? "").trim();
  const gateOk = !!check?.gate?.ok;

  // Shimi solo comenta lo que ya se ve en el formulario; no valida nada por su cuenta.
  let pose: Pose = "base";
  let say = "Pega una clase o carga el ejemplo para empezar.";
  if (busy) { pose = "pensando"; say = "Leyendo la clase… la evidencia va primero, la decisión después."; }
  else if (check && !gateOk) { pose = "curioso"; say = "Falta algo antes de analizar. Te lo indico abajo."; }
  else if (gateOk) { pose = "sorprendido"; say = "Entrada válida. Cuando quieras, analizamos."; }
  else if (parsed.turns.length > 0) {
    pose = "mirando";
    say = !doneTranscript ? "Necesito al menos un docente y un estudiante."
      : !objective.trim() ? `Veo ${parsed.speakers.length} hablantes y ${parsed.turns.length} turnos. Falta el objetivo de esta clase.`
      : !synthetic ? "Confirma que la transcripción es sintética."
      : !doneNext ? "Falta fijar la próxima clase."
      : `${parsed.speakers.length} hablantes y ${parsed.turns.length} turnos. Todo listo para preparar tu próxima clase.`;
  }

  const studentNames = students.join(" y ");
  const memoryText = historyMode === "none"
    ? "Empezarás sin memoria: SHIMI no inventa clases anteriores."
    : !parsed.speakers.length
      ? "Pega la clase para ver qué sabemos de tus estudiantes."
      : memory?.history_sessions?.length
        ? `${memory.history_sessions.length} ${memory.history_sessions.length === 1 ? "sesión anterior" : "sesiones anteriores"} · ${studentNames}`
        : `No hay clases anteriores de ${studentNames || "estos estudiantes"}. SHIMI trabajará solo con esta clase.`;

  return (
    <AppShell
      nav={<>
        <NavItem href="#clase" mark="1" label="Tu clase" done={doneTranscript && !!objective.trim() && synthetic} />
        <NavItem href="#proxima" mark="2" label="Próxima clase" done={doneNext} />
        <NavItem href="#memoria" mark="3" label="Memoria" done={!!parsed.speakers.length} />
        <NavItem href="#preparar" mark="4" label="Preparar" done={gateOk} />
      </>}
      assistant={<><Shimi pose={pose} size={84} /><p className="mt-1 font-hand text-[15px] leading-snug">{say}</p></>}
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Prepara tu próxima clase</p>
          <h1 className="mt-1 font-display text-4xl font-bold leading-none sm:text-5xl">¿Qué pasó en tu clase?</h1>
          <p className="mt-2 max-w-2xl text-muted">Tú das el contexto. SHIMI se encarga de reconstruir la evidencia, consultar la memoria y proponer una decisión por estudiante y un único plan para el grupo. <b className="text-ink">Tú decides; la IA propone.</b></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={loadExample} className="btn-2">Usar clase de ejemplo</button>
          <label className="btn-2">
            Subir archivo
            <input type="file" accept=".txt,.json,.md" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
        </div>
      </header>

      <PreviousRuns />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card id="clase">
          <Step n="01" q="¿Qué pasó en tu clase anterior?" />
          <p className="mt-2 text-sm text-muted">Pega la transcripción: una intervención por línea, <code className="rounded bg-crema px-1">NOMBRE: lo que dijo</code>.</p>
          <textarea
            value={text}
            onChange={(e) => { setText(e.target.value); setCheck(null); }}
            rows={12}
            placeholder={"TEACHER: I prefer the train because it is cheaper. Can you say that?\nSTUDENT_A: I prefer the train because it is cheaper.\n..."}
            className="mt-3 w-full resize-y rounded-xl border border-line bg-crema p-3 font-mono text-[13px] leading-relaxed outline-none focus:border-ink focus:shadow-[0_0_0_3px_var(--polvo)]"
          />
          {parsed.warnings.map((w) => <p key={w} className="text-xs text-warn">{w}</p>)}
          {parsed.speakers.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-bold">¿Quién es quién? <span className="font-normal text-muted">({parsed.turns.length} intervenciones)</span></p>
              <div className="mt-1.5 flex flex-wrap gap-2">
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
              {(teachers.length === 0 || students.length === 0) && <p className="mt-2 text-xs text-warn">Se necesita al menos un docente y un estudiante.</p>}
            </div>
          )}
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-[1fr_auto]">
            <Field label="¿Qué trabajaste en esa clase?"><input value={objective} onChange={(e) => setObjective(e.target.value)} placeholder="Ej.: Express and justify a travel preference" className="inp" /></Field>
            <Field label="Lengua de la clase">
              <select value={language} onChange={(e) => { setLanguage(e.target.value); setLanguageTouched(true); setCheck(null); }} className="inp sm:w-40">
                {[...new Set([...LANGUAGES, language])].map((l) => <option key={l} value={l}>{LANGUAGE_ES[l] ?? l}</option>)}
              </select>
              <span className={`text-[11px] ${languageWarning ? "font-bold text-warn" : "text-muted"}`}>
                {languageWarning
                  ? `El texto parece ${LANGUAGE_ES[detectedLanguage!] ?? detectedLanguage}. Revisa la lengua.`
                  : detectedLanguage && !languageTouched
                    ? "Detectada automáticamente"
                    : "La próxima clase usa esta misma lengua"}
              </span>
            </Field>
          </div>
          <label className="mt-3 flex items-start gap-2 rounded-xl bg-crema p-2.5 text-xs">
            <input type="checkbox" checked={synthetic} onChange={(e) => setSynthetic(e.target.checked)} className="mt-0.5 accent-ink" />
            <span>La transcripción es <b>sintética</b>: no contiene datos reales de estudiantes.</span>
          </label>
        </Card>

        <div className="flex flex-col gap-4">
          <Card id="proxima">
            <Step n="02" q="¿Qué vas a enseñar después?" />
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <Field label="Tema" wide><input value={cur.theme} onChange={(e) => setCur({ ...cur, theme: e.target.value })} className="inp" /></Field>
              <Field label="Objetivo" wide><input value={cur.objective} onChange={(e) => setCur({ ...cur, objective: e.target.value })} className="inp" /></Field>
              <Field label="Contenido que no puede faltar (uno por línea)" wide><textarea rows={2} value={cur.required_content} onChange={(e) => setCur({ ...cur, required_content: e.target.value })} className="inp" /></Field>
              <Field label="Duración de la clase (min)"><input type="number" value={cur.class_minutes} onChange={(e) => setCur({ ...cur, class_minutes: Number(e.target.value) })} className="inp" /></Field>
              <Field label="Minutos para adaptar"><input type="number" value={cur.adaptation_minutes} onChange={(e) => setCur({ ...cur, adaptation_minutes: Number(e.target.value) })} className="inp" /></Field>
              <label className="col-span-2 flex items-start gap-2 text-xs">
                <input type="checkbox" checked={keepObjective} onChange={(e) => setKeepObjective(e.target.checked)} className="mt-0.5 accent-ink" />
                <span><b>Mantener mi tema y objetivo curricular.</b> SHIMI adapta cómo se trabaja, no qué se enseña.</span>
              </label>
            </div>
          </Card>

          <Card id="memoria">
            <Step n="03" q="¿Qué sabemos de tus estudiantes?" />
            <p className="mt-3 rounded-xl bg-polvo/60 p-3 text-sm font-semibold">{memoryText}</p>
            <div className="mt-3 flex flex-col gap-2 text-sm">
              <label className="flex items-start gap-2"><input type="radio" checked={historyMode === "seed_fixture"} onChange={() => setHistoryMode("seed_fixture")} className="mt-1 accent-ink" /> <span>Consultar la memoria pedagógica <span className="text-muted">(en esta demo: clases anteriores de ejemplo, sintéticas)</span></span></label>
              <label className="flex items-start gap-2"><input type="radio" checked={historyMode === "none"} onChange={() => setHistoryMode("none")} className="mt-1 accent-ink" /> <span>Empezar sin memoria</span></label>
            </div>
          </Card>
        </div>
      </section>

      <section id="preparar" className="mt-4 rounded-2xl border border-line bg-crema p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => analyze(false)} disabled={busy} className="btn">{busy ? "Preparando…" : "Preparar mi próxima clase →"}</button>
          <span className="text-xs text-muted">SHIMI revisa automáticamente que la entrada esté completa antes de analizar.</span>
        </div>
        {err && <p className="mt-3 text-sm text-bad">{err}</p>}
        {check && !check.gate?.ok && (
          <div className="mt-3 rounded-xl bg-bad-soft p-3 text-sm text-bad">
            <p className="font-bold">Falta algo antes de analizar:</p>
            <ul className="mt-1 list-disc pl-5 text-ink">
              {check.gate?.errors?.map((e, i) => <li key={i}>{friendly(e.code)} <span className="text-xs text-muted">({e.code})</span></li>)}
            </ul>
          </div>
        )}
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-xs font-semibold text-muted">Opciones avanzadas e información técnica</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Field label="Identificador de la clase (session_id)"><input value={sessionId} onChange={(e) => setSessionId(e.target.value)} className="inp" /></Field>
            <Field label="Número de clase en la secuencia"><input type="number" min={1} value={sessionOrder} onChange={(e) => setSessionOrder(Number(e.target.value))} className="inp" /></Field>
            <Field label="Otras restricciones (una por línea)"><textarea rows={2} value={cur.fixed_constraints} onChange={(e) => setCur({ ...cur, fixed_constraints: e.target.value })} className="inp" /></Field>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button onClick={validate} className="btn-2 px-3 py-1 text-xs">Comprobar entrada (schema 09 + gates)</button>
            <button onClick={() => analyze(true)} disabled={busy} className="text-xs font-semibold text-muted underline underline-offset-4">re-analizar como nuevo run</button>
            <Link href="/runs/example" className="text-xs font-semibold text-muted underline underline-offset-4">ver ejemplo manual (no ejecución)</Link>
          </div>
          {check?.gate?.ok && <p className="mt-2 text-xs text-ok">✓ Entrada válida · historial: {check.history_status}{check.history_sessions?.length ? ` (${check.history_sessions.join(", ")})` : ""}</p>}
          <p className="mt-2 text-xs text-muted">Orquestación en servidor (plan B declarado del spec) · fase E (evidencia) y fase D (decisión) en dos llamadas · memoria de ejemplo: seed_fixture, no es ejecución de IA.</p>
        </details>
      </section>
    </AppShell>
  );
}

const FRIENDLY: Record<string, string> = {
  not_synthetic: "Confirma que la transcripción es sintética.",
  invalid_turn: "Hay líneas sin hablante o vacías.",
  empty_source: "Falta la transcripción.",
  language_mismatch: "La lengua de la clase y la de la próxima clase no coinciden.",
  lp_delta_identity_language: "La lengua declarada no coincide con la de la clase. Revisa «Lengua de la clase».",
  time_budget_invalid: "Los minutos para adaptar deben ser mayores que 0 y no superar la duración de la clase.",
  duplicate_session: "El identificador de la clase coincide con una clase anterior; cámbialo en opciones avanzadas.",
  missing_fields: "Faltan datos de la clase o de la próxima clase.",
  schema_input: "Falta completar algún campo obligatorio.",
};
const friendly = (code: string) => FRIENDLY[code] ?? "Revisa los datos de la clase.";

function Step({ n, q }: { n: string; q: string }) {
  return (
    <div>
      <p className="eyebrow">{n}</p>
      <h2 className="font-display text-[28px] font-bold leading-none">{q}</h2>
    </div>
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
