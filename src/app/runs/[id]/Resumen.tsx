"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// Vista "Resumen": lo que el profesor necesita ver primero (evaluación de Luis/Yoshi, 28-nov).
// No genera contenido nuevo: reorganiza campos que ya vienen en D/E/LP. Lo técnico queda en las otras vistas.
import { Card, Refs, StudentTag } from "./parts";

type Color = (s: string) => string;
type Goto = (t: "Resumen" | "Comprender" | "Decidir" | "Implementar" | "Trazas") => void;

/** Estados RC2 de Language Progress → lenguaje del profesor. El enum original se guarda igual. */
const LP: Record<string, { label: string; tone: string }> = {
  NEW: { label: "Nueva aparición observada", tone: "bg-polvo" },
  NEGOTIATED: { label: "En desarrollo · negociado con ayuda", tone: "bg-miel" },
  CORRECTED: { label: "Corregido en clase", tone: "bg-miel" },
  RECYCLED: { label: "Lo reutiliza", tone: "bg-ok-soft" },
  REACTIVATED: { label: "Reaparece tras un tiempo", tone: "bg-ok-soft" },
  CONSOLIDATED_IN_NEW_CONTEXT: { label: "Consolidado en un contexto nuevo", tone: "bg-ok-soft" },
  CONSOLIDATED: { label: "Consolidado", tone: "bg-ok-soft" },
  "STORED/EXCLUDED": { label: "Registro interno", tone: "bg-pill" },
  PENDING_NOT_ACQUIRED: { label: "Presentado por el profesor · adquisición no demostrada", tone: "bg-pill" },
};
export const lpLabel = (state: string) => LP[state] ?? { label: state, tone: "bg-pill" };

export default function Resumen({ D, run, lp, color, openEv, goto }: { D: any; run: any; lp: any; color: Color; openEv: (id: string) => void; goto: Goto }) {
  const hasHistory = (run.input?.history?.sessions ?? []).length > 0;
  const brief = D.group_teacher_brief;
  return (
    <div className="space-y-10">
      <section>
        <SectionTitle eyebrow="Comprende a cada estudiante" title="Lo esencial, antes del detalle" />
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {D.students.map((s: any) => (
            <StudentOverview key={s.student_id} s={s} brief={brief} hasHistory={hasHistory} color={color} openEv={openEv} goto={goto} />
          ))}
        </div>
      </section>

      <section>
        <SectionTitle
          eyebrow="Memoria pedagógica"
          title="Evolución comunicativa"
          note={hasHistory ? "La decisión no parte de una dificultad aislada, sino de la relación entre varias experiencias comunicativas." : "No hay clases anteriores registradas para estos estudiantes: SHIMI no inventa historial."}
        />
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {D.students.map((s: any) => (
            <Evolution key={s.student_id} s={s} lp={lp} run={run} brief={brief} color={color} openEv={openEv} />
          ))}
        </div>
      </section>

      <section>
        <SectionTitle eyebrow="Teacher Guidance" title="Tu intervención pedagógica" note="Cómo tus intervenciones cambiaron lo que pudimos observar. No evalúa al profesor ni atribuye causalidad." />
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {D.students.flatMap((s: any) =>
            s.teacher_guidance.map((g: any, i: number) => <Intervention key={`${s.student_id}-${i}`} g={g} s={s} run={run} color={color} openEv={openEv} />),
          )}
          {D.students.every((s: any) => !s.teacher_guidance.length) && (
            <Card><p className="text-sm text-muted">No hay un movimiento docente verificable en esta clase; el modelo no inventa uno.</p></Card>
          )}
        </div>
      </section>

      <section>
        <SectionTitle eyebrow="Teacher Brief" title="Lista para tu próxima clase" note={`${brief.curriculum_theme} · ${brief.adaptation_minutes} de ${brief.class_minutes} min · una sola actividad para todo el grupo`} />
        <div className="mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
          <Material brief={brief} color={color} />
          <div className="space-y-4">
            <BriefChecklist brief={brief} students={D.students.map((s: any) => s.student_id)} />
            <button onClick={() => goto("Implementar")} className="btn-2 w-full">Ver el plan completo por fases →</button>
          </div>
        </div>
      </section>
    </div>
  );
}

function SectionTitle({ eyebrow, title, note }: { eyebrow: string; title: string; note?: string }) {
  return (
    <div>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-1 font-display text-[34px] font-bold leading-none">{title}</h2>
      {note && <p className="mt-1 max-w-3xl text-sm text-muted">{note}</p>}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-dashed border-gris pt-3">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-0.5 text-sm leading-relaxed">{children}</div>
    </div>
  );
}

function firstAdaptation(brief: any, sid: string) {
  for (const p of brief.phases) {
    const a = p.adaptations.find((x: any) => x.student_id === sid);
    if (a) return { ...a, phase: p.name };
  }
  return null;
}

function StudentOverview({ s, brief, hasHistory, color, openEv, goto }: any) {
  const lo = s.longitudinal_interpretation;
  const a = firstAdaptation(brief, s.student_id);
  return (
    <Card className={color(s.student_id) === "a" ? "border-t-4 border-t-arcilla" : "border-t-4 border-t-miel"}>
      <div className="flex items-center justify-between gap-2">
        <StudentTag id={s.student_id} color={color} />
        <span className="rounded-full bg-pill px-2 py-0.5 text-[11px] font-bold">propuesta · tú decides</span>
      </div>
      <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wide text-muted">Prioridad pedagógica propuesta</p>
      <p className="mt-1 text-lg font-bold leading-snug">{s.priority.statement}</p>
      <div className="mt-3 space-y-3">
        <Row label="Qué puede hacer">{s.reach_control.reach}</Row>
        <Row label="Qué necesita">{s.reach_control.control}</Row>
        <Row label="Qué nos dice la memoria">
          {hasHistory ? lo.summary : <span className="text-muted">Primera clase registrada para este estudiante. Sin historial no se infieren clases previas.</span>}
        </Row>
        <Row label="Qué hacer en la próxima clase">
          {a ? (
            <>
              <span>{a.when} → {a.teacher_move}</span>
              <span className="mt-1 block rounded-lg bg-crema px-2 py-1 font-mono text-[13px]">“{a.exact_language}”</span>
            </>
          ) : (
            s.priority.milestone
          )}
        </Row>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Refs cur={s.priority.evidence_ids} hist={s.priority.historical_evidence_ids} openEv={openEv} />
        <span className="ml-auto flex gap-2">
          <button onClick={() => goto("Comprender")} className="text-xs font-bold underline">Evidencia y perfil</button>
          <button onClick={() => goto("Decidir")} className="text-xs font-bold underline">Por qué esta decisión</button>
        </span>
      </div>
    </Card>
  );
}

function sessionLabel(run: any, sid: string) {
  const cur = run.input.current;
  if (sid === cur.session_id) return { title: `Clase ${cur.session_order} · esta clase`, objective: cur.objective };
  const h = (run.input.history?.sessions ?? []).find((x: any) => x.source.session_id === sid);
  return { title: `Clase ${h?.source.session_order ?? "?"}`, objective: h?.source.objective ?? "" };
}

function Evolution({ s, lp, run, brief, color, openEv }: any) {
  const recs = (lp?.records ?? []).filter((r: any) => r.student_id === s.student_id);
  const main = [...recs].sort((a: any, b: any) => b.events.length - a.events.length)[0];
  const now = s.route_horizon.trajectory_steps.find((t: any) => t.horizon === "NOW");
  const planText = JSON.stringify(brief).toLowerCase();
  const inPlan = (item: string) => {
    const k = item.replace(/\[[^\]]*\]/g, "").replace(/\.\.\./g, "").trim().toLowerCase();
    return k.length > 2 && planText.includes(k);
  };
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <StudentTag id={s.student_id} color={color} />
        {main && <span className="text-xs text-muted">{main.communicative_function}</span>}
      </div>
      {main ? (
        <ol className="relative mt-4 space-y-4 border-l-2 border-ink pl-5">
          {main.events.map((v: any) => {
            const ses = sessionLabel(run, v.session_id);
            const l = lpLabel(v.state_normalized);
            return (
              <li key={v.transition_id} className="relative">
                <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-ink bg-card" />
                <p className="text-sm font-bold">{ses.title} <span className="font-normal text-muted">· {ses.objective}</span></p>
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${l.tone}`} title={v.state_normalized}>{l.label}</span>
                <p className="mt-1 text-sm">{v.state_detail}</p>
                <p className="text-xs text-muted">{v.autonomy}</p>
                <div className="mt-1"><Refs cur={v.evidence_ids} openEv={openEv} /></div>
              </li>
            );
          })}
          {now && (
            <li className="relative">
              <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-ink" />
              <p className="text-sm font-bold">Próxima oportunidad propuesta <span className="font-normal text-muted">· {now.task_theme}</span></p>
              <p className="mt-1 text-sm">{now.observable_milestone}</p>
            </li>
          )}
        </ol>
      ) : (
        <p className="mt-3 text-sm text-muted">Sin recursos registrados para este estudiante.</p>
      )}
      {recs.length > 1 && (
        <div className="mt-5">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted">Repertorio comunicativo</p>
          <ul className="mt-2 space-y-1.5">
            {recs.map((r: any) => {
              const last = r.events[r.events.length - 1];
              const l = lpLabel(last.state_normalized);
              return (
                <li key={r.item_id} className="flex flex-wrap items-baseline gap-2 text-sm">
                  <span className="font-mono font-bold">{r.item}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${l.tone}`} title={last.state_normalized}>{l.label}</span>
                  {inPlan(r.item) && <span className="rounded-full border border-ink px-2 py-0.5 text-[11px] font-bold">aparece en el plan</span>}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[11px] text-muted">«Aparece en el plan»: el recurso figura literalmente en el material o las consignas de la próxima clase (coincidencia de texto, no juicio pedagógico).</p>
        </div>
      )}
    </Card>
  );
}

function Intervention({ g, s, run, color, openEv }: any) {
  const turns = run.input.current.turns;
  const evTurns = (run.E?.students ?? []).flatMap((x: any) => x.evidence).filter((v: any) => g.evidence_ids.includes(v.evidence_id)).map((v: any) => v.turn_id);
  const ids = [...g.teacher_turn_ids, ...evTurns];
  const idx = ids.map((t: string) => turns.findIndex((x: any) => x.id === t)).filter((i: number) => i >= 0);
  const shown = idx.length ? turns.slice(Math.min(...idx), Math.max(...idx) + 1) : [];
  const teacherIds = new Set(run.input.current.participants.filter((p: any) => p.role === "teacher").map((p: any) => p.id));
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <StudentTag id={s.student_id} color={color} />
        <span className="font-mono text-xs text-muted">turnos {shown.map((t: any) => t.id).join("–") || g.teacher_turn_ids.join(", ")}</span>
      </div>
      <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wide text-muted">Lo que ocurrió</p>
      <div className="mt-1 space-y-1 rounded-xl bg-crema p-3 text-sm">
        {shown.map((t: any) => (
          <p key={t.id}>
            <b>{teacherIds.has(t.speaker_id) ? "Profesor" : t.speaker_id === s.student_id ? "Estudiante" : t.speaker_id}:</b> {t.text}
          </p>
        ))}
      </div>
      <div className="mt-3 space-y-3">
        <Row label="Lo que facilitaste">{g.pedagogical_value}</Row>
        <Row label="Lo que todavía no podemos observar">{g.evidence_limit}</Row>
        <Row label="Una alternativa para tu próxima clase">
          {g.recommendation} <span className="text-muted">({g.timing})</span>
          <span className="mt-1 block rounded-lg bg-polvo px-2 py-1 font-mono text-[13px]">“{g.example}”</span>
          <span className="mt-1 block text-xs text-muted">Si {g.adapt_if}</span>
        </Row>
        <Row label="Qué observar después">{g.next_evidence}</Row>
      </div>
      <div className="mt-3"><Refs cur={g.evidence_ids} openEv={openEv} /></div>
    </Card>
  );
}

function Material({ brief, color }: { brief: any; color: Color }) {
  const m = brief.material;
  const students: string[] = [...new Set<string>(brief.phases.flatMap((p: any) => p.adaptations.map((a: any) => a.student_id)))];
  return (
    <div className="print-area relative rounded-[18px] border-2 border-dashed border-gris bg-papel p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow">Material para la clase</p>
        <button onClick={() => window.print()} className="btn-2 no-print px-3 py-1 text-xs">Imprimir</button>
      </div>
      <h3 className="mt-1 font-display text-[40px] font-bold leading-none">{m.title}</h3>
      <p className="mt-2 text-base">{m.student_instruction}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {m.options.map((o: any) => (
          <div key={o.label} className="rounded-2xl border border-line bg-card p-4 text-center">
            <p className="font-display text-[40px] font-bold leading-none">${o.cost_usd}</p>
            <p className="mt-1 font-bold">{o.label}</p>
            <p className="text-xs text-muted">{o.details}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm"><b>Condición:</b> {m.constraint}</p>
      <div className="mt-4 rounded-xl bg-card p-3">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted">Adaptaciones docentes (dentro de la misma actividad)</p>
        <ul className="mt-1 space-y-1 text-sm">
          {students.map((sid) => {
            const a = firstAdaptation(brief, sid);
            return a ? (
              <li key={sid}><StudentTag id={sid} color={color} /> <span className="font-mono">“{a.exact_language}”</span></li>
            ) : null;
          })}
        </ul>
      </div>
      <div className="mt-3 rounded-xl bg-ink p-3 text-crema">
        <p className="text-[11px] font-extrabold uppercase tracking-wide opacity-80">Nueva situación</p>
        <p className="mt-0.5 font-semibold">{m.followup_prompt}</p>
      </div>
    </div>
  );
}

/** Criterios de aceptación del Teacher Brief (Luis). Comprobación estructural automática, no pedagógica. */
export function BriefChecklist({ brief, students }: { brief: any; students: string[] }) {
  const ads = brief.phases.flatMap((p: any) => p.adaptations);
  const filled = (k: string) => ads.length > 0 && ads.every((a: any) => String(a[k] ?? "").trim());
  const checks: [string, boolean][] = [
    ["Tema y objetivo curricular preservados", !!brief.curriculum_theme && !!brief.curriculum_objective],
    ["Una única experiencia para todo el grupo", brief.phases.length > 0 && brief.phases.reduce((a: number, p: any) => a + p.minutes, 0) === brief.adaptation_minutes],
    ["Material directamente utilizable", !!brief.material?.student_instruction && brief.material.options.length > 0],
    ["Preguntas concretas para el profesor", brief.phases.some((p: any) => p.common_instruction.includes("?")) || !!brief.material.followup_prompt],
    ["Modelos lingüísticos y ejemplos completos", brief.language_feedback.length > 0 && brief.language_feedback.every((l: any) => l.example.trim())],
    ["Adaptaciones para cada estudiante dentro de la actividad común", students.every((sid) => ads.some((a: any) => a.student_id === sid))],
    ["Apoyo ajustado según la respuesta", filled("when")],
    ["Criterios para continuar o cambiar la intervención", filled("continue_if")],
    ["Evidencia que alimentará la siguiente decisión", filled("expected_evidence")],
  ];
  const ok = checks.filter(([, v]) => v).length;
  return (
    <Card>
      <div className="flex items-baseline justify-between">
        <p className="text-[11px] font-extrabold uppercase tracking-wide">Criterios del Teacher Brief</p>
        <b className="font-display text-[28px] leading-none">{ok}/{checks.length}</b>
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {checks.map(([label, v]) => (
          <li key={label} className="flex gap-2"><span className={v ? "text-ok" : "text-bad"}>{v ? "✓" : "✗"}</span>{label}</li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-muted">Comprobación automática de que cada elemento está presente. La calidad pedagógica la valida el docente.</p>
    </Card>
  );
}
