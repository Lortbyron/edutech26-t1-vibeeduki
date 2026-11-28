"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// Vista simple para el profesor (inspirada en el prototipo de Luis "SHIMI_UI_2_Pantallas"):
// dos pantallas, Memoria pedagógica y Ruta pedagógica. Todo el texto sale del run real (D/E/LP);
// la vista completa con nomenclatura técnica sigue disponible con el botón "Vista completa".
import { useState } from "react";
import { Card, DIM_ES, Refs, STATUS_ES, StudentTag } from "./parts";
import { lpLabel } from "./Resumen";

type Color = (s: string) => string;
export type SimplePage = "memoria" | "ruta";

/* ---------- iconos SVG (trazo en tinta, relleno polvo) ---------- */
const S = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const FILL = "var(--polvo)";
export const Icon = {
  memory: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.4 4.3 3 5.5V19h8v-3.5c1.6-1.2 3-2.9 3-5.5a7 7 0 0 0-7-7z" fill={FILL} /><path d="M9 21h6M12 7v4l2 2" /></svg>
  ),
  route: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><circle cx="5" cy="18" r="2.5" fill={FILL} /><circle cx="19" cy="6" r="2.5" fill={FILL} /><path d="M7.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7.5" /></svg>
  ),
  can: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><circle cx="12" cy="12" r="9" fill={FILL} /><path d="M8 12.5l2.7 2.7L16.5 9" /></svg>
  ),
  need: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><path d="M12 20V6M6 12l6-6 6 6" /><path d="M5 20h14" /></svg>
  ),
  unknown: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><circle cx="12" cy="12" r="9" fill={FILL} /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01" /></svg>
  ),
  quote: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><path d="M4 5h16v11H9l-5 4z" fill={FILL} /><path d="M8 9h8M8 12h5" /></svg>
  ),
  teacher: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><circle cx="9" cy="7" r="3" fill={FILL} /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14 4h7v7h-4" /></svg>
  ),
  idea: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" fill={FILL} /></svg>
  ),
  clock: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><circle cx="12" cy="12" r="9" fill={FILL} /><path d="M12 7v5l3 2" /></svg>
  ),
  eye: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" fill={FILL} /></svg>
  ),
  book: (c = "h-5 w-5") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" fill={FILL} /><path d="M4 19V5M9 7h6" /></svg>
  ),
  print: (c = "h-4 w-4") => (
    <svg viewBox="0 0 24 24" className={c} {...S}><path d="M7 9V3h10v6M7 17H4v-7h16v7h-3" /><rect x="7" y="14" width="10" height="7" fill={FILL} /></svg>
  ),
};

/** Ilustración para una opción del material según palabras clave (no inventa contenido, solo el dibujo). */
function optionArt(label: string) {
  const t = label.toLowerCase();
  const box = "mx-auto h-14 w-24 text-ink";
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (/museum|museo|gallery|galer/.test(t))
    return <svg viewBox="0 0 100 56" className={box} {...p}><path d="M14 20L50 6l36 14H14zM18 46h64M14 51h72M26 22v22M40 22v22M60 22v22M74 22v22" /><rect x="44" y="26" width="12" height="18" fill={FILL} /></svg>;
  if (/hik|park|garden|jard|parque|walk|paseo|camin|nature|natur|lake|lago|picnic/.test(t))
    return <svg viewBox="0 0 100 56" className={box} {...p}><path d="M10 48h80M50 48V22M50 36l-14-8M50 31l12-9" /><circle cx="50" cy="19" r="14" fill={FILL} /><path d="M16 48l7-9 6 9M76 48l6-8 6 8" /></svg>;
  if (/libr|bibliot|read|lectur|book|libro/.test(t))
    return <svg viewBox="0 0 100 56" className={box} {...p}><path d="M12 18L50 5l38 13H12zM16 47h68M12 52h76M23 20v25M36 20v25M64 20v25M77 20v25" /><path d="M44 23h12v22H44z" fill={FILL} /></svg>;
  if (/bike|bici|cycl/.test(t))
    return <svg viewBox="0 0 100 56" className={box} {...p}><circle cx="28" cy="38" r="12" fill={FILL} /><circle cx="72" cy="38" r="12" fill={FILL} /><path d="M28 38l14-18h16l14 18M42 20l8 18h-22M56 14h8" /></svg>;
  if (/cine|movie|film|pel/.test(t))
    return <svg viewBox="0 0 100 56" className={box} {...p}><rect x="18" y="8" width="64" height="34" rx="3" fill={FILL} /><path d="M44 18l14 7-14 7z" /><path d="M30 50h40" /></svg>;
  if (/restaur|food|comid|caf|lunch|cena|dinner/.test(t))
    return <svg viewBox="0 0 100 56" className={box} {...p}><circle cx="50" cy="30" r="16" fill={FILL} /><path d="M24 14v32M20 14v10a4 4 0 0 0 8 0V14M78 14c-5 0-6 8-6 14h6v18" /></svg>;
  if (/beach|playa|swim|nad|pool|pisc/.test(t))
    return <svg viewBox="0 0 100 56" className={box} {...p}><circle cx="74" cy="16" r="8" fill={FILL} /><path d="M8 40c8-6 14-6 22 0s14 6 22 0 14-6 22 0 14 6 18 2M8 50c8-6 14-6 22 0s14 6 22 0 14-6 22 0" /></svg>;
  if (/bowl|sport|deport|fútbol|futbol|football|game|juego/.test(t))
    return <svg viewBox="0 0 100 56" className={box} {...p}><circle cx="50" cy="28" r="18" fill={FILL} /><circle cx="44" cy="22" r="2.5" /><circle cx="54" cy="21" r="2.5" /><circle cx="50" cy="30" r="2.5" /></svg>;
  return <svg viewBox="0 0 100 56" className={box} {...p}><rect x="17" y="10" width="66" height="38" rx="3" /><path d="M23 42l14-16 10 10 12-14 18 20H23z" fill={FILL} /><circle cx="37" cy="21" r="4" /></svg>;
}

/* ---------- helpers ---------- */
function Section({ icon, eyebrow, title, children }: { icon?: React.ReactNode; eyebrow?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mt-8 mb-3 flex items-end gap-3">
      {icon && <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-polvo text-ink">{icon}</span>}
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="font-display text-[30px] font-bold leading-none">{title}</h2>
      </div>
      {children && <div className="ml-auto">{children}</div>}
    </div>
  );
}

function Block({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 border-t border-dashed border-gris pt-3 first:border-0 first:pt-0">
      <span className="mt-0.5 flex-none text-ink">{icon}</span>
      <div className="min-w-0">
        <h3 className="text-sm font-extrabold">{title}</h3>
        <div className="mt-0.5 text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

function firstSentence(t: string, max = 220) {
  if (!t) return "";
  const m = t.match(/^(.+?[.!?])(\s|$)/);
  const s = m ? m[1] : t;
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

const evFor = (run: any, sid: string, who: string) => {
  const pack = sid === run.input.current.session_id ? run.E : run.input.history?.sessions?.find((h: any) => h.source.session_id === sid)?.evidence;
  return (pack?.students ?? []).find((s: any) => s.student_id === who)?.evidence ?? [];
};

/* ---------- pantalla 1: Memoria pedagógica ---------- */
export function MemoryPage({ run, student, setStudent, color, openEv, goRoute }: { run: any; student: string; setStudent: (s: string) => void; color: Color; openEv: (id: string) => void; goRoute: () => void }) {
  const D = run.D;
  const s = D.students.find((x: any) => x.student_id === student) ?? D.students[0];
  const sessions = [...(run.input.history?.sessions ?? []).map((h: any) => h.source), run.input.current];
  const histCount = (who: string) => (run.input.history?.sessions ?? []).filter((h: any) => evFor(run, h.source.session_id, who).length).length;
  const lo = s.longitudinal_interpretation;
  const unknowns = s.language_profile.map((d: any) => d.still_unknown).filter(Boolean);
  const recs = (run.lp_snapshot?.records ?? []).filter((r: any) => r.student_id === s.student_id);
  const firstEv = [...s.priority.evidence_ids, ...s.priority.historical_evidence_ids][0];

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {D.students.map((x: any) => {
          const active = x.student_id === s.student_id;
          return (
            <button
              key={x.student_id}
              onClick={() => setStudent(x.student_id)}
              aria-pressed={active}
              className={`rounded-[18px] border bg-card p-4 text-left transition ${active ? "border-2 border-ink bg-papel" : "border-line hover:border-ink"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <StudentTag id={x.student_id} color={color} />
                <span className="text-[11px] text-muted">{histCount(x.student_id)} clases anteriores</span>
              </div>
              <p className="mt-2 font-bold leading-snug">{x.priority.statement}</p>
              <p className="mt-1 text-xs text-muted">{firstSentence(x.reach_control.reach, 140)}</p>
              <p className="mt-2 text-xs font-bold">{active ? "Perfil seleccionado" : "Ver perfil →"}</p>
            </button>
          );
        })}
      </div>

      <Section icon={Icon.memory()} eyebrow="Perfil comunicativo" title={`${s.student_id}`}>
        <button onClick={goRoute} className="btn-2 px-3 py-1 text-xs">Ver ruta →</button>
      </Section>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <Card>
            <p className="eyebrow">Comprensión global</p>
            <div className="mt-3 space-y-3">
              <Block icon={Icon.can()} title="Qué puede hacer">{s.reach_control.reach}</Block>
              <Block icon={Icon.need()} title="Qué necesita desarrollar">{s.reach_control.control}</Block>
              <Block icon={Icon.unknown()} title="Qué todavía no sabemos">
                {unknowns[0] ?? lo.comparability_limit} <span className="text-muted">No se asigna una calificación.</span>
              </Block>
            </div>
            {firstEv && (
              <button onClick={() => openEv(firstEv)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold underline">
                {Icon.quote("h-4 w-4")} Ver la evidencia original
              </button>
            )}
          </Card>

          <Card>
            <h3 className="font-display text-[24px] font-bold leading-none">Perfil comunicativo detallado</h3>
            <p className="mt-1 text-xs text-muted">Abre cada dimensión para ver la interpretación y su fuente.</p>
            <div className="mt-2 divide-y divide-line">
              {s.language_profile.map((d: any) => {
                const st = STATUS_ES[d.status] ?? STATUS_ES.no_evidence;
                return (
                  <details key={d.dimension} className="group py-2">
                    <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold">
                      <span className="text-muted transition group-open:rotate-90">›</span>
                      {DIM_ES[d.dimension]}
                      <span className={`ml-auto rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>{st.label}</span>
                    </summary>
                    <p className="mt-1 pl-4 text-sm">{d.observed}</p>
                    {d.observed_difficulty && <p className="pl-4 text-xs text-warn">{d.observed_difficulty}</p>}
                    <div className="mt-1 pl-4"><Refs cur={d.evidence_ids} hist={d.historical_evidence_ids} openEv={openEv} /></div>
                  </details>
                );
              })}
            </div>
          </Card>

          {recs.length > 0 && (
            <Card>
              <h3 className="font-display text-[24px] font-bold leading-none">Repertorio lingüístico</h3>
              <p className="mt-1 text-xs text-muted">Recursos registrados y cómo los usa.</p>
              <div className="mt-2 divide-y divide-line">
                {recs.map((r: any) => {
                  const last = r.events[r.events.length - 1];
                  const l = lpLabel(last.state_normalized);
                  return (
                    <details key={r.item_id} className="group py-2">
                      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm">
                        <span className="text-muted transition group-open:rotate-90">›</span>
                        <span className="font-mono font-bold">{r.item}</span>
                        <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${l.tone}`}>{l.label}</span>
                      </summary>
                      {r.events.map((v: any) => (
                        <p key={v.transition_id} className="mt-1 pl-4 text-xs">
                          <b>Clase {v.session_order} · {lpLabel(v.state_normalized).label}.</b> {v.state_detail}
                        </p>
                      ))}
                    </details>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <h3 className="font-display text-[24px] font-bold leading-none">Evolución comunicativa</h3>
            <p className="mt-1 text-xs text-muted">Acontecimientos, no puntuaciones.</p>
            <ol className="mt-3 space-y-3">
              {sessions.map((ses: any) => {
                const evs = evFor(run, ses.session_id, s.student_id);
                const isNow = ses.session_id === run.input.current.session_id;
                return (
                  <li key={ses.session_id} className="grid grid-cols-[72px_1fr] gap-3">
                    <div>
                      <p className="text-sm font-extrabold">Clase {ses.session_order}</p>
                      <p className={`text-[10px] font-bold uppercase tracking-wide ${isNow ? "text-ink" : "text-muted"}`}>{isNow ? "Esta clase" : "Anterior"}</p>
                    </div>
                    <div className={`rounded-xl p-2.5 ${isNow ? "bg-polvo/60" : "bg-crema"}`}>
                      {evs.length ? (
                        evs.slice(0, 2).map((v: any) => (
                          <div key={v.evidence_id} className="mb-1 last:mb-0">
                            <p className="text-sm font-bold">{v.observed}</p>
                            <button onClick={() => openEv(v.evidence_id)} className="text-left text-xs text-muted hover:text-ink hover:underline">“{v.quote}”</button>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted">Sin evidencia de este estudiante en esta clase.</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          <div className="rounded-[18px] border border-polvo bg-polvo/50 p-5">
            <p className="eyebrow">Qué nos dice la memoria</p>
            <p className="mt-1 text-sm leading-relaxed">{(run.input.history?.sessions ?? []).length ? lo.summary : "Primera clase registrada: sin historial, SHIMI no infiere clases anteriores."}</p>
            <div className="mt-3 border-t border-dashed border-gris pt-3">
              <h3 className="text-sm font-extrabold">Prioridad propuesta</h3>
              <p className="mt-0.5 text-sm">{s.priority.statement}</p>
            </div>
            <button onClick={goRoute} className="btn mt-4">Cómo llevarlo a clase →</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- pantalla 2: Ruta pedagógica ---------- */
export function RoutePage({ run, color, openEv, goMemory }: { run: any; color: Color; openEv: (id: string) => void; goMemory: (sid: string) => void }) {
  const D = run.D;
  const g = D.group_teacher_brief;
  const students: string[] = D.students.map((x: any) => x.student_id);
  const [tab, setTab] = useState(students[0]);
  const s = D.students.find((x: any) => x.student_id === tab) ?? D.students[0];
  const turns = run.input.current.turns;
  const teacherIds = new Set(run.input.current.participants.filter((p: any) => p.role === "teacher").map((p: any) => p.id));
  const guide = D.students.flatMap((x: any) => x.teacher_guidance.map((gd: any) => ({ ...gd, student: x.student_id })))[0];
  const guideTurns = guide
    ? (() => {
        const evTurns = (run.E?.students ?? []).flatMap((x: any) => x.evidence).filter((v: any) => guide.evidence_ids.includes(v.evidence_id)).map((v: any) => v.turn_id);
        const idx = [...guide.teacher_turn_ids, ...evTurns].map((t: string) => turns.findIndex((x: any) => x.id === t)).filter((i: number) => i >= 0);
        return idx.length ? turns.slice(Math.min(...idx), Math.max(...idx) + 1) : [];
      })()
    : [];
  const adaptations = g.phases.flatMap((p: any) => p.adaptations.filter((a: any) => a.student_id === s.student_id).map((a: any) => ({ ...a, phase: p.name })));
  const a0 = adaptations[0];
  const tools = g.language_feedback.filter((l: any) => l.student_id === s.student_id);

  return (
    <div>
      <div className="rounded-[18px] border border-polvo bg-polvo/50 p-5">
        <p className="eyebrow">Próxima clase · objetivo curricular conservado</p>
        <h2 className="mt-1 font-display text-[32px] font-bold leading-none">{g.curriculum_theme}</h2>
        <p className="mt-1 text-sm">{g.curriculum_objective}</p>
        <p className="mt-1 text-xs text-muted">El currículo fija el objetivo. SHIMI propone cómo abordarlo con el grupo en {g.adaptation_minutes} de {g.class_minutes} minutos.</p>
      </div>

      <Section icon={Icon.route()} eyebrow="01" title="Prioridades dentro del grupo" />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {D.students.map((x: any) => (
          <Card key={x.student_id}>
            <StudentTag id={x.student_id} color={color} />
            <p className="mt-2 font-bold leading-snug">{x.priority.statement}</p>
            <p className="mt-1 text-xs text-muted">{firstSentence(x.priority.reason, 180)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-bold">
              {x.priority.evidence_ids[0] && <button onClick={() => openEv(x.priority.evidence_ids[0])} className="underline">Fuente actual</button>}
              <button onClick={() => goMemory(x.student_id)} className="underline">Ver memoria</button>
            </div>
          </Card>
        ))}
      </div>

      {guide && (
        <>
          <Section icon={Icon.teacher()} eyebrow="02" title="Retroalimentación para el profesor" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <p className="eyebrow">Intervención observada · esta clase</p>
              <h3 className="mt-1 font-bold">{firstSentence(guide.observed_move, 160)}</h3>
              <div className="mt-2 space-y-1 rounded-xl bg-crema p-3 text-sm">
                {guideTurns.map((t: any) => (
                  <p key={t.id}><b>{teacherIds.has(t.speaker_id) ? "Profesor" : t.speaker_id}:</b> {t.text}</p>
                ))}
              </div>
              <p className="mt-2 text-sm">{guide.pedagogical_value}</p>
              <button onClick={() => guide.evidence_ids[0] && openEv(guide.evidence_ids[0])} className="mt-2 text-xs font-bold underline">Ver intercambio original</button>
            </Card>
            <div className="rounded-[18px] border border-miel bg-miel/60 p-5">
              <p className="eyebrow">Estrategia para la próxima clase</p>
              <h3 className="mt-1 font-bold">{firstSentence(guide.recommendation, 160)}</h3>
              <div className="mt-2 rounded-xl bg-card p-3 font-mono text-[13px]">“{guide.example}”</div>
              <p className="mt-2 text-sm"><b>Qué observar:</b> {guide.next_evidence}</p>
            </div>
          </div>
        </>
      )}

      <Section icon={Icon.book()} eyebrow="03" title="Tu próxima clase">
        <button onClick={() => window.print()} className="btn-2 inline-flex items-center gap-1.5 px-3 py-1 text-xs">{Icon.print()} Imprimir</button>
      </Section>
      <div className="print-area rounded-[18px] border-2 border-dashed border-gris bg-papel p-6">
        <p className="eyebrow">Material compartido · listo para proyectar</p>
        <h3 className="mt-1 font-display text-[38px] font-bold leading-none">{g.material.title}</h3>
        <p className="mt-2">{g.material.student_instruction}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {g.material.options.map((o: any) => (
            <div key={o.label} className="rounded-2xl border border-line bg-card p-3 text-center">
              {optionArt(`${o.label} ${o.details}`)}
              <p className="mt-1 font-bold leading-tight">{o.label}</p>
              <p className="font-display text-[26px] font-bold leading-none">${o.cost_usd}</p>
              <p className="mt-1 text-[11px] text-muted">{o.details}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm"><b>Condición:</b> {g.material.constraint}</p>
        <p className="mt-1 font-bold">{g.material.followup_prompt}</p>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex items-center gap-2"><span className="text-ink">{Icon.clock()}</span><h3 className="font-display text-[24px] font-bold leading-none">Secuencia compartida</h3></div>
          <p className="mt-1 text-xs text-muted">{g.adaptation_minutes} minutos integrables en tu actividad; el resto de tu plan ({g.unchanged_plan_minutes} min) no cambia.</p>
          <ol className="mt-3 space-y-3">
            {g.phases.map((p: any, i: number) => (
              <li key={i} className="grid grid-cols-[56px_1fr] gap-3">
                <span className="grid h-10 place-items-center rounded-xl bg-ink text-sm font-extrabold text-crema">{p.minutes}′</span>
                <div>
                  <h4 className="text-sm font-extrabold">{p.name}</h4>
                  <p className="text-sm">{firstSentence(p.common_instruction, 170)}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <Card>
          <div className="flex items-center gap-2"><span className="text-ink">{Icon.idea()}</span><h3 className="font-display text-[24px] font-bold leading-none">Adaptaciones para cada estudiante</h3></div>
          <p className="mt-1 text-xs text-muted">Misma clase. Distintas oportunidades.</p>
          <div className="mt-3 flex flex-wrap gap-1.5" role="tablist">
            {students.map((sid) => (
              <button key={sid} role="tab" aria-selected={sid === s.student_id} onClick={() => setTab(sid)} className={`rounded-full px-3 py-1 text-xs font-extrabold ${sid === s.student_id ? "bg-ink text-crema" : "bg-pill"}`}>{sid}</button>
            ))}
          </div>
          <p className="mt-3 font-bold leading-snug">{s.priority.statement}</p>
          {a0 && <div className="mt-2 rounded-xl bg-crema p-3 font-mono text-[13px]">“{a0.exact_language}”</div>}
          {tools.length > 0 && (
            <>
              <h4 className="mt-3 text-sm font-extrabold">Andamiajes listos</h4>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {tools.map((l: any, i: number) => <span key={i} className="rounded-full bg-polvo px-2.5 py-1 font-mono text-[12px]">{l.pattern}</span>)}
              </div>
            </>
          )}
          {a0 && <p className="mt-3 text-sm"><b>Cuándo:</b> {a0.when}</p>}
          <div className="mt-3 border-t border-dashed border-gris pt-3">
            <div className="flex items-center gap-2"><span className="text-ink">{Icon.eye("h-4 w-4")}</span><h4 className="text-sm font-extrabold">Próxima evidencia</h4></div>
            <p className="mt-0.5 text-sm">{a0?.expected_evidence ?? s.priority.milestone}</p>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold">Continuidad pedagógica</h3>
          <span className="rounded-full bg-pill px-2.5 py-0.5 text-[11px] font-bold">
            {run.review?.status === "approved_verified" ? "Aprobado por el docente" : "Propuesta · revisión docente pendiente"}
          </span>
        </div>
        <p className="mt-1 text-sm">{g.route_and_pending}</p>
      </Card>
    </div>
  );
}
