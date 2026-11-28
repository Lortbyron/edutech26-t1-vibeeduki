"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell, NavItem, POSE_BY_STATUS, Shimi } from "@/components/Shimi";
import { Card, DIM_ES, Refs, STATUS_ES, StudentTag } from "./parts";
import Resumen, { lpLabel } from "./Resumen";
import { Icon, MemoryPage, RoutePage, type SimplePage } from "./SimpleView";
import POLICY from "../../../../contract/v0.6/16_pedagogical_policy.json";

const RUN_STATUS: Record<string, { label: string; cls: string; note: string }> = {
  queued: { label: "En cola", cls: "bg-pill text-ink", note: "El run está creado; el análisis empezará en segundos." },
  running: { label: "Analizando…", cls: "bg-miel text-warn", note: "Leyendo la clase y escribiendo el análisis. Suele tardar 3–4 min." },
  ready: { label: "Listo · verificado", cls: "bg-ok-soft text-ok", note: "E y D pasaron los gates y se releyeron del almacenamiento antes de marcar listo." },
  needs_review: { label: "Requiere revisión", cls: "bg-warn-soft text-warn", note: "La propuesta del modelo no pasó los gates deterministas. Se muestra marcada como NO validada." },
  failed: { label: "Falló", cls: "bg-bad-soft text-bad", note: "Error real del modelo o del servidor. No se sustituye por ningún ejemplo." },
  example_not_executed: { label: "Ejemplo manual · no ejecución", cls: "bg-pill text-muted", note: "Datos escritos a mano en el paquete de contrato. No es una salida de IA." },
};
const RULES = POLICY.decision_rules as Record<string, string>;
const TABS = ["Resumen", "Comprender", "Decidir", "Implementar", "Trazas"] as const;
type Tab = (typeof TABS)[number];
const tabFromVista = (v?: string): Tab => TABS.find((t) => t.toLowerCase() === (v ?? "").toLowerCase()) ?? "Resumen";
// Vista simple (por defecto, para el profesor) vs. vista completa (todas las pestañas con nomenclatura técnica).
const isFullVista = (v?: string) => TABS.some((t) => t.toLowerCase() === (v ?? "").toLowerCase());

type EvRef = { id: string; who: string; session: any; turn: any; ev: any; historical: boolean };

export default function RunView({ id, vista }: { id: string; vista?: string }) {
  const [run, setRun] = useState<any>(null);
  const [tab, setTabState] = useState<Tab>(tabFromVista(vista));
  const [full, setFull] = useState(isFullVista(vista));
  const [page, setPageState] = useState<SimplePage>(vista === "ruta" ? "ruta" : "memoria");
  const [student, setStudent] = useState<string | null>(null);
  const go = (v: string) => {
    try {
      window.history.replaceState(null, "", `?vista=${v}`);
    } catch {}
    window.scrollTo({ top: 0 });
  };
  const setTab = (t: Tab) => {
    setTabState(t);
    setFull(true);
    go(t.toLowerCase());
  };
  const setPage = (p: SimplePage) => {
    setPageState(p);
    setFull(false);
    go(p);
  };
  const [open, setOpen] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [refresh, setRefresh] = useState(0);
  const load = () => setRefresh((k) => k + 1);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      const r = await fetch(id === "example" ? "/api/example" : `/api/runs/${id}`, { cache: "no-store" });
      if (!alive) return;
      if (r.status === 404) return setNotFound(true);
      const j = await r.json();
      if (!alive) return;
      setRun(j);
      if (["queued", "running"].includes(j.status)) timer = setTimeout(tick, 2500);
    };
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [id, refresh]);

  const index = useMemo(() => buildIndex(run), [run]);
  const participants = run?.input?.current?.participants;
  const students: string[] = useMemo(
    () => (participants ?? []).filter((p: any) => p.role === "student").map((p: any) => p.id),
    [participants],
  );
  const color = (sid: string) => (students.indexOf(sid) % 2 === 0 ? "a" : "b");

  if (notFound) return <Shell><p className="mt-10">Run no encontrado. <Link className="underline" href="/nueva">Volver</Link></p></Shell>;
  if (!run) return <Shell><p className="mt-10 text-muted">Cargando…</p></Shell>;

  const st = RUN_STATUS[run.status] ?? RUN_STATUS.failed;
  const validated = run.status === "ready";
  const D = run.D;
  const shownStatus = run.executed ? run.status : "example_not_executed";
  const histSessions: string[] = (run.input?.history?.sessions ?? []).map((s: any) => s.source.session_id);
  const currentRefs = [...index.values()].filter((r) => !r.historical).length;
  const brief = D?.group_teacher_brief;

  return (
    <AppShell
      nav={<>
        <NavItem href="/nueva" mark="←" label="Nueva clase" />
        {D && !full && <>
          <TabLink mark="" icon={Icon.memory("h-[15px] w-[15px]")} label="Memoria pedagógica" vista="memoria" active={page === "memoria"} onSelect={() => setPage("memoria")} />
          <TabLink mark="" icon={Icon.route("h-[15px] w-[15px]")} label="Ruta pedagógica" vista="ruta" active={page === "ruta"} onSelect={() => setPage("ruta")} />
        </>}
        {D && full && TABS.map((t, i) => <TabLink key={t} mark={TAB_MARK[i]} label={t} active={tab === t} onSelect={() => setTab(t)} />)}
      </>}
      assistant={<>
        <Shimi pose={POSE_BY_STATUS[shownStatus] ?? "base"} size={84} float={run.status !== "failed"} />
        <span className={`mt-1 inline-block rounded-full px-3 py-1 text-xs font-extrabold tracking-wide ${st.cls}`}>{st.label}</span>
        <p className="mt-2 font-hand text-[15px] leading-snug">{st.note}</p>
      </>}
    >
      {!run.executed && (
        <div className="sticky top-0 z-30 -mx-4 -mt-5 mb-5 bg-ink px-4 py-2 text-center text-sm font-semibold text-crema sm:-mx-8 sm:-mt-7">
          EJEMPLO MANUAL · NO ES UNA EJECUCIÓN DE IA — datos escritos a mano del paquete v0.6 (07/08_NOT_EXECUTED)
        </div>
      )}
      {run.archived && (
        <div className="sticky top-0 z-30 -mx-4 -mt-5 mb-5 bg-ink px-4 py-2 text-center text-sm font-semibold text-crema sm:-mx-8 sm:-mt-7">
          EJECUCIÓN PREVIA REAL · SOLO LECTURA — ejecutada el {new Date(run.created_at).toLocaleString()} con {run.model}; no es un análisis nuevo
        </div>
      )}
      {run.executed && run.status === "needs_review" && (
        <div className="sticky top-0 z-30 -mx-4 -mt-5 mb-5 bg-warn px-4 py-2 text-center text-sm font-semibold text-crema sm:-mx-8 sm:-mt-7">
          PROPUESTA NO VALIDADA — no pasó los gates; revisar antes de usar
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">{run.input?.current?.session_id} · sesión {run.input?.current?.session_order} · próxima: {run.input?.next_curriculum?.theme}</p>
          <h1 className="mt-1 font-display text-4xl font-bold leading-none sm:text-5xl">{run.input?.current?.objective}</h1>
          <p className="mt-2 text-sm text-muted">
            Historial: {run.input?.history?.history_status}{histSessions.length ? ` (${histSessions.join(", ")})` : ""}
            {run.executed && <> · Orquestación en servidor (plan B) · {run.model ?? "—"}</>}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-extrabold tracking-wide lg:hidden ${st.cls}`}>{st.label}</span>
          {D && (
            <button onClick={() => (full ? setPage(page) : setTab(tab))} className="btn-2 px-3 py-1.5 text-xs" aria-pressed={full}>
              {full ? "← Vista simple" : "Vista completa →"}
            </button>
          )}
        </div>
      </div>

      {["queued", "running"].includes(run.status) && <Progress run={run} />}
      {run.status === "failed" && (
        <div className="mt-6 rounded-xl border border-bad/30 bg-bad-soft p-4 text-sm text-bad">
          <b>{run.error?.code}</b> — {run.error?.detail}
          {run.error?.code === "MODEL_NOT_CONFIGURED" && <p className="mt-1">Añade <code>OPENAI_API_KEY</code> en <code>.env.local</code> y reinicia el servidor.</p>}
        </div>
      )}

      {D && (
        <>
          {!full && (
            <div className="mt-5">
              {page === "memoria" ? (
                <MemoryPage run={run} student={student ?? students[0]} setStudent={setStudent} color={color} openEv={setOpen} goRoute={() => setPage("ruta")} />
              ) : (
                <RoutePage run={run} color={color} openEv={setOpen} goMemory={(sid) => { setStudent(sid); setPage("memoria"); }} />
              )}
            </div>
          )}
          {full && <>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Kpi value={D.students.length} label="Decisiones por alumno" />
            <Kpi value={currentRefs} label="Evidencias de esta clase" />
            <Kpi value={histSessions.length} label="Sesiones en memoria" />
            {brief && <Kpi value={`${brief.adaptation_minutes}′`} label={`Adaptación de ${brief.class_minutes} min`} />}
          </div>
          <div className="mt-5">
            {tab === "Resumen" && <Resumen D={D} run={run} lp={run.lp_snapshot} color={color} openEv={setOpen} goto={setTab} />}
            {tab === "Comprender" && <Comprender D={D} lp={run.lp_snapshot} color={color} openEv={setOpen} />}
            {tab === "Decidir" && <Decidir D={D} run={run} color={color} openEv={setOpen} />}
            {tab === "Implementar" && <Implementar D={D} color={color} openEv={setOpen} />}
            {tab === "Trazas" && <Trazas run={run} />}
          </div>
          </>}
          {run.executed && <Review run={run} validated={validated && !run.archived} onDone={load} />}
        </>
      )}
      {!D && run.E && run.status === "needs_review" && <div className="mt-6"><Trazas run={run} /></div>}
      {open && <Explorer refId={open} index={index} run={run} onClose={() => setOpen(null)} color={color} />}
    </AppShell>
  );
}

const TAB_MARK = ["R", "C", "D", "I", "T"];

/** Real link (?vista=…) so each view is shareable and readable without JS clicks; client switch when JS runs. */
function TabLink({ mark, label, active, onSelect, icon, vista }: { mark: string; label: string; active: boolean; onSelect: () => void; icon?: React.ReactNode; vista?: string }) {
  return (
    <a
      href={`?vista=${vista ?? label.toLowerCase()}`}
      onClick={(e) => {
        e.preventDefault();
        onSelect();
      }}
      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors hover:bg-polvo/60 ${active ? "bg-polvo" : ""}`}
    >
      <span className="grid h-[22px] w-[22px] flex-none place-items-center rounded-full border-[1.5px] border-ink text-[11px] font-extrabold">{icon ?? mark}</span>
      {label}
    </a>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <AppShell nav={<NavItem href="/nueva" mark="←" label="Nueva clase" />} assistant={<Shimi pose="mirando" size={84} />}>{children}</AppShell>;
}

function Kpi({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card px-4 py-3">
      <b className="block font-display text-[34px] leading-none">{value}</b>
      <span className="text-[11px] font-extrabold uppercase tracking-wide">{label}</span>
    </div>
  );
}

function buildIndex(run: any): Map<string, EvRef> {
  const m = new Map<string, EvRef>();
  if (!run?.input) return m;
  const add = (session: any, pack: any, historical: boolean) => {
    for (const s of pack?.students ?? []) {
      for (const ev of s.evidence) {
        m.set(ev.evidence_id, { id: ev.evidence_id, who: s.student_id, session, turn: session.turns.find((t: any) => t.id === ev.turn_id), ev, historical });
      }
    }
  };
  if (run.E) add(run.input.current, run.E, false);
  for (const h of run.input.history?.sessions ?? []) add(h.source, h.evidence, true);
  return m;
}

function Elapsed({ since }: { since?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!since) return null;
  const sec = Math.max(0, Math.round((now - new Date(since).getTime()) / 1000));
  return <span className="font-mono text-xs text-muted">{Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}</span>;
}

function Progress({ run }: { run: any }) {
  const events: any[] = run.events ?? [];
  const steps: [string, string, "E" | "D" | null][] = [
    ["llm_E", "Leyendo tu clase: quién dijo qué y con qué apoyo", "E"],
    ["gate_E", "Comprobando citas literales y autoría", null],
    ["history_snapshot", "Consultando la memoria de clases anteriores", null],
    ["llm_D", "Escribiendo el perfil, la decisión y el plan de grupo", "D"],
    ["gate_D", "Comprobando referencias, currículo y tiempos", null],
    ["verify_and_mark_ready", "Guardando y releyendo antes de marcarlo listo", null],
  ];
  const lastOf = (k: string) => [...events].reverse().find((e) => e.step.startsWith(k));
  const currentIdx = steps.findIndex(([k]) => !lastOf(k));
  const regen = events.some((e) => /^gate_[ED]$/.test(e.step) && !e.ok);
  const prevAt = events.length ? events[events.length - 1].at : run.created_at;
  const pr = run.progress;
  return (
    <div className="mt-6 rounded-2xl border border-line bg-card p-5">
      <div className="mb-3 flex items-center gap-3">
        <Shimi pose="pensando" size={56} />
        <div>
          <p className="font-display text-2xl font-bold leading-none">Shimi está preparando tu clase…</p>
          <p className="mt-1 text-xs text-muted">Suele tardar 3–4 minutos: la mayor parte es escribir el análisis con sus evidencias.</p>
        </div>
      </div>
      <ol className="space-y-2">
        {steps.map(([k, label, phase], i) => {
          const ev = lastOf(k);
          const active = i === currentIdx && run.status === "running";
          const live = active && phase && pr?.phase === phase ? pr : null;
          const pct = live ? Math.min(95, Math.round((live.chars / live.expected_chars) * 100)) : 0;
          return (
            <li key={k} className={`rounded-xl px-3 py-2 ${active ? "bg-polvo/50" : ""}`}>
              <div className="flex items-center gap-3 text-sm">
                <span className={`flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs ${ev ? (ev.ok ? "bg-ok text-crema" : "bg-warn text-crema") : active ? "animate-pulse bg-ink text-crema" : "border border-line text-muted"}`}>{ev ? (ev.ok ? "✓" : "!") : active ? "…" : "·"}</span>
                <span className={ev || active ? "font-semibold" : "text-muted"}>{label}{active && regen && phase ? " (segundo intento, corrigiendo)" : ""}</span>
                <span className="ml-auto">
                  {ev?.latency_ms ? <span className="text-xs text-muted">{(ev.latency_ms / 1000).toFixed(0)} s</span> : active ? <Elapsed since={prevAt} /> : null}
                </span>
              </div>
              {live && live.chars === 0 && (
                <p className="mt-2 animate-pulse pl-9 text-sm">Pensando antes de escribir: relaciona la evidencia con la memoria y el currículo…</p>
              )}
              {live && live.chars > 0 && (
                <div className="mt-2 pl-9">
                  <p className="text-sm">Ahora: <b>{live.section}</b></p>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line" aria-label="avance aproximado">
                    <div className="h-full rounded-full bg-ink transition-all duration-700" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-muted">Avance aproximado · {Math.round(live.chars / 1000)} mil caracteres escritos</p>
                  {live.sections_done.length > 0 && (
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {live.sections_done.map((x: string) => <li key={x} className="rounded-full bg-ok-soft px-2 py-0.5 text-[11px] font-bold text-ok">✓ {x}</li>)}
                    </ul>
                  )}
                </div>
              )}
              {ev && !ev.ok && <p className="mt-1 pl-9 text-xs text-warn">{ev.detail}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}




function Comprender({ D, lp, color, openEv }: any) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {D.students.map((s: any) => (
        <Card key={s.student_id}>
          <div className="flex items-center justify-between"><StudentTag id={s.student_id} color={color} /><span className="text-xs text-muted">Perfil comunicativo · condiciones, no puntuaciones</span></div>
          <div className="mt-4 space-y-3">
            {s.language_profile.map((d: any) => {
              const st = STATUS_ES[d.status] ?? STATUS_ES.no_evidence;
              return (
                <div key={d.dimension} className="border-b border-line/70 pb-3 last:border-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{DIM_ES[d.dimension]}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] ${st.cls}`}>{st.label}</span>
                    <span className="ml-auto"><Refs cur={d.evidence_ids} hist={d.historical_evidence_ids} openEv={openEv} /></span>
                  </div>
                  <p className="mt-1 text-sm">{d.observed}</p>
                  {d.observed_difficulty && <p className="text-xs text-warn">Dificultad situada: {d.observed_difficulty}</p>}
                  <p className="text-xs text-muted">Aún no sabemos: {d.still_unknown}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-4 rounded-xl bg-paper p-3 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Alcance y control</p>
            <p className="mt-1"><b>Alcance:</b> {s.reach_control.reach}</p>
            <p><b>Control:</b> {s.reach_control.control}</p>
            <p className="text-xs text-muted">Límite: {s.reach_control.limitations}</p>
            <div className="mt-1"><Refs cur={s.reach_control.current_evidence_ids} hist={s.reach_control.historical_evidence_ids} openEv={openEv} /></div>
          </div>
          <LPTimeline lp={lp} student={s.student_id} openEv={openEv} />
        </Card>
      ))}
    </div>
  );
}

function LPTimeline({ lp, student, openEv }: any) {
  const recs = (lp?.records ?? []).filter((r: any) => r.student_id === student);
  if (!recs.length) return null;
  return (
    <div className="mt-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Repertorio comunicativo · trayectoria de cada recurso</p>
      {recs.map((r: any) => (
        <div key={r.item_id} className="mt-2 rounded-xl border border-line p-3">
          <p className="text-sm"><span className="font-mono">{r.item}</span> <span className="text-xs text-muted">· {r.communicative_function} · desde {r.first_session_id}</span></p>
          <ol className="mt-2 flex flex-wrap items-stretch gap-2">
            {r.events.map((v: any) => (
              <li key={v.transition_id} className="min-w-[9rem] flex-1 rounded-lg bg-paper p-2 text-xs">
                <p className="font-mono text-[10px] text-muted">{v.session_id}</p>
                <p className="font-semibold">{lpLabel(v.state_normalized).label}</p>
                <p className="font-mono text-[9px] text-muted">{v.state_normalized}</p>
                <p className="mt-0.5">{v.state_detail}</p>
                <div className="mt-1"><Refs cur={v.evidence_ids} openEv={openEv} /></div>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

function Decidir({ D, run, color, openEv }: any) {
  const prev = new Map<string, any>((run.input?.history?.previous_effective_decisions ?? []).map((p: any) => [p.decision_id, p]));
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {D.students.map((s: any) => {
        const lo = s.longitudinal_interpretation;
        const pd = lo.previous_decision_id ? prev.get(lo.previous_decision_id) : null;
        return (
          <Card key={s.student_id}>
            <div className="flex items-center justify-between"><StudentTag id={s.student_id} color={color} /><span className="rounded-full bg-paper px-2 py-0.5 text-xs text-muted">propuesta · el docente decide</span></div>
            <p className="mt-3 text-lg font-bold leading-snug">{s.priority.statement}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {s.priority.rule_ids.map((r: string) => <span key={r} className="rounded-md bg-ink px-2 py-0.5 text-[11px] text-crema" title={RULES[r]}>{r} · {RULES[r]}</span>)}
            </div>
            <p className="mt-3 text-sm"><b>Por qué:</b> {s.priority.reason}</p>
            <div className="mt-1"><Refs cur={s.priority.evidence_ids} hist={s.priority.historical_evidence_ids} openEv={openEv} /></div>
            <p className="mt-3 text-sm"><b>Alternativa descartada por ahora:</b> {s.priority.alternative}</p>
            <p className="mt-1 text-sm"><b>Hito observable:</b> {s.priority.milestone}</p>

            <div className="mt-4 rounded-xl bg-paper p-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Lo que cambia con la memoria</p>
              <p className="mt-1">{lo.summary}</p>
              {pd && <p className="mt-1 text-xs">Decisión previa ({pd.session_id}, {pd.status}): <i>{pd.priority}</i> — seguimiento: <b>{lo.followup_status}</b>. {lo.followup_reason}</p>}
              {lo.discovery && <p className="mt-1 text-xs"><b>Hallazgo:</b> {lo.discovery}</p>}
              {lo.counterevidence && <p className="text-xs"><b>Contraevidencia:</b> {lo.counterevidence}</p>}
              <p className="text-xs text-muted">Comparabilidad: {lo.comparability_limit}</p>
              <div className="mt-1"><Refs cur={lo.current_evidence_ids} hist={lo.historical_evidence_ids} openEv={openEv} /></div>
            </div>

            {s.teacher_guidance.map((g: any, i: number) => (
              <div key={i} className="mt-4 rounded-xl border border-line p-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Teacher Guidance · turnos {g.teacher_turn_ids.join(", ")}</p>
                <p className="mt-1"><b>Movimiento observado:</b> {g.observed_move}</p>
                <p><b>Respuesta:</b> {g.observed_response}</p>
                <p><b>Recomendación:</b> {g.recommendation} <span className="text-muted">({g.timing})</span></p>
                <p className="mt-1 rounded-lg bg-paper p-2 font-mono text-xs">“{g.example}”</p>
                <p className="text-xs text-muted">Si… {g.adapt_if} · Límite: {g.evidence_limit}</p>
                <div className="mt-1"><Refs cur={g.evidence_ids} openEv={openEv} /></div>
              </div>
            ))}

            <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
              {s.route_horizon.trajectory_steps.map((t: any) => (
                <div key={t.horizon} className="rounded-lg border border-line p-2">
                  <p className="eyebrow tracking-[0.18em]">{t.horizon}</p>
                  <p className="font-medium">{t.task_theme}</p>
                  <p className="text-muted">{t.communicative_function}</p>
                  <p className="mt-1">{t.observable_milestone}</p>
                </div>
              ))}
            </div>
          </Card>
        );
      })}
      {D.global_limits?.length > 0 && (
        <Card className="lg:col-span-2"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Límites globales</p><ul className="mt-1 list-disc pl-5 text-sm">{D.global_limits.map((l: string, i: number) => <li key={i}>{l}</li>)}</ul></Card>
      )}
    </div>
  );
}

function Implementar({ D, color, openEv }: any) {
  const g = D.group_teacher_brief;
  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Teacher Brief · un único plan de grupo · {g.status}</p>
            <h2 className="mt-1 font-display text-[34px] font-bold leading-none">{g.curriculum_theme}</h2>
            <p className="text-sm text-muted">{g.curriculum_objective}</p>
          </div>
          <div className="text-right text-sm">
            <p><b>{g.adaptation_minutes} min</b> compartidos de {g.class_minutes}</p>
            <p className="text-xs text-muted">{g.unchanged_plan_minutes} min del plan del docente intactos</p>
            <button onClick={() => window.print()} className="btn-2 no-print mt-2 px-3 py-1 text-xs">Imprimir material</button>
          </div>
        </div>
        <p className="mt-3 text-sm">{g.quick_view}</p>
        <p className="mt-1 text-sm"><b>Objetivo observable:</b> {g.observable_objective}</p>
        <p className="mt-1 text-xs text-muted">Contenido requerido: {g.required_content.join(" · ")}</p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card className="border-2 border-dashed border-gris bg-papel">
          <p className="text-xs uppercase tracking-wide text-muted">Material para toda la clase</p>
          <h3 className="mt-1 font-display text-[28px] font-bold leading-none">{g.material.title}</h3>
          <p className="mt-2 text-sm">{g.material.student_instruction}</p>
          <div className="mt-3 space-y-2">
            {g.material.options.map((o: any) => (
              <div key={o.label} className="flex items-start justify-between gap-3 rounded-lg bg-paper p-2 text-sm">
                <div><p className="font-semibold">{o.label}</p><p className="text-xs text-muted">{o.details}</p></div>
                <span className="font-mono text-base">${o.cost_usd}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm"><b>Condición:</b> {g.material.constraint}</p>
          <p className="mt-1 text-sm"><b>Pregunta de seguimiento:</b> {g.material.followup_prompt}</p>
        </Card>

        <Card>
          <p className="text-xs uppercase tracking-wide text-muted">Fases ({g.phases.map((p: any) => p.minutes).join("/")} min)</p>
          <ol className="mt-3 space-y-4">
            {g.phases.map((p: any, i: number) => (
              <li key={i} className="border-l-2 border-ink pl-4">
                <p className="text-sm font-semibold">{p.minutes} min · {p.name}</p>
                <p className="mt-1 text-sm">“{p.common_instruction}”</p>
                <p className="text-xs text-muted">Alumnos: {p.student_action} · Docente: {p.teacher_action}</p>
                {p.adaptations.map((a: any) => (
                  <div key={a.student_id} className={`mt-2 rounded-lg p-2 text-xs ${color(a.student_id) === "a" ? "bg-sa-soft" : "bg-sb-soft"}`}>
                    <StudentTag id={a.student_id} color={color} /> {a.when} → {a.teacher_move}
                    <p className="mt-1 font-mono">“{a.exact_language}”</p>
                    <p className="text-muted">Evidencia esperada: {a.expected_evidence} · Continuar si: {a.continue_if}</p>
                  </div>
                ))}
                <p className="mt-1 text-xs text-muted">Transición: {p.transition}</p>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <p className="text-xs uppercase tracking-wide text-muted">Apoyos de lengua (después del intento)</p>
          {g.language_feedback.map((l: any, i: number) => (
            <div key={i} className="mt-2 text-sm"><StudentTag id={l.student_id} color={color} /> <span className="text-xs">{l.condition}</span><p className="font-mono text-xs">{l.pattern}</p><p className="text-xs">Ej.: {l.example} · Variación: {l.variation}</p></div>
          ))}
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wide text-muted">Continuidad</p>
          {g.continuity.map((c: any, i: number) => (
            <div key={i} className="mt-2 text-sm"><StudentTag id={c.student_id} color={color} /> {c.summary} <div><Refs cur={c.evidence_ids} openEv={openEv} /></div></div>
          ))}
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wide text-muted">Preparación y pendientes</p>
          <ul className="mt-2 list-disc pl-5 text-sm">{g.preparation.map((p: string, i: number) => <li key={i}>{p}</li>)}</ul>
          <p className="mt-2 text-xs text-muted">{g.route_and_pending}</p>
        </Card>
      </div>
    </div>
  );
}

function Trazas({ run }: any) {
  return (
    <div className="space-y-6">
      <Card>
        <p className="text-xs uppercase tracking-wide text-muted">Eventos del run</p>
        {!run.events?.length && <p className="text-sm text-muted">Sin eventos (ejemplo manual).</p>}
        <table className="mt-2 w-full text-left text-xs">
          <tbody>
            {run.events?.map((e: any, i: number) => (
              <tr key={i} className="border-b border-line/60 align-top">
                <td className="py-1 pr-2">{e.ok ? "✓" : "✗"}</td>
                <td className="py-1 pr-2 font-mono">{e.step}</td>
                <td className="py-1 pr-2">{e.latency_ms ? `${(e.latency_ms / 1000).toFixed(1)} s` : ""}</td>
                <td className="py-1 pr-2 font-mono">{e.tokens ? `${e.tokens.input_tokens ?? "?"}→${e.tokens.output_tokens ?? "?"} tok` : ""}</td>
                <td className="py-1 text-muted">{e.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {Object.entries(run.gate_results ?? {}).map(([k, g]: any) => (
        <Card key={k}>
          <p className="text-sm font-semibold">Gate {k}: {g.ok ? "PASS" : `${g.errors.length} errores`}</p>
          <ul className="mt-1 list-disc pl-5 text-xs">{g.errors.map((e: any, i: number) => <li key={i}><code>{e.code}</code> {e.path} — {e.message}</li>)}</ul>
        </Card>
      ))}
      {run.executed && (
        <Card>
          <p className="text-xs uppercase tracking-wide text-muted">Persistencia</p>
          <p className="text-xs font-mono">evidence_hash {run.evidence_hash ?? "—"}</p>
          <p className="text-xs font-mono">analysis_hash {run.analysis_hash ?? "—"}</p>
          <p className="text-xs">Readback: {run.readback ? `verificado ${run.readback.verified_at}` : "no realizado"} · almacenamiento: {run.persistence} · versión {run.version}</p>
        </Card>
      )}
    </div>
  );
}

function Explorer({ refId, index, run, onClose, color }: any) {
  const r: EvRef | undefined = index.get(refId);
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/25" onClick={onClose}>
      <aside className="h-full w-full max-w-lg overflow-y-auto bg-card p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="eyebrow">Evidence Explorer</p>
          <button onClick={onClose} className="text-sm text-muted">Cerrar ✕</button>
        </div>
        {!r ? (
          <p className="mt-4 text-sm text-bad">La referencia <code>{refId}</code> no existe en la fuente cargada.</p>
        ) : (
          <>
            <p className="mt-2 font-mono text-xs text-muted">{r.id}</p>
            <h3 className="font-display text-[28px] font-bold leading-none">{r.historical ? "Clase anterior" : "Clase actual"} · {r.session.session_id}</h3>
            <p className="text-xs text-muted">{r.session.objective} · sesión {r.session.session_order}{r.historical ? ` · procedencia: ${run.history_provenance ?? "fixture"}` : ""}</p>
            <div className="mt-4 space-y-1.5">
              {r.session.turns.map((t: any) => {
                const isTurn = t.id === r.turn?.id;
                const isCtx = r.ev.context_turn_ids.includes(t.id);
                return (
                  <div key={t.id} className={`rounded-lg p-2 text-sm ${isTurn ? "bg-miel ring-2 ring-warn/60" : isCtx ? "bg-paper" : "opacity-40"}`}>
                    <span className="mr-2 font-mono text-[10px] text-muted">{t.id}</span>
                    <span className="text-xs font-semibold">{t.speaker_id}</span>: {isTurn ? highlight(t.text, r.ev.quote) : t.text}
                  </div>
                );
              })}
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <dt className="text-xs text-muted">Estudiante</dt><dd><StudentTag id={r.who} color={color} /></dd>
              <dt className="text-xs text-muted">Significado de</dt><dd>{r.ev.meaning_origin}</dd>
              <dt className="text-xs text-muted">Forma de</dt><dd>{r.ev.form_origin}</dd>
              <dt className="text-xs text-muted">Modo</dt><dd>{r.ev.production_mode}</dd>
              <dt className="text-xs text-muted">Apoyo</dt><dd>{r.ev.support}</dd>
            </dl>
            <div className="mt-4 space-y-2 text-sm">
              <p><b>Observado:</b> {r.ev.observed}</p>
              <p><b>Fenómeno:</b> {r.ev.phenomenon}</p>
              <p><b>Interpretación:</b> {r.ev.interpretation}</p>
              <p><b>Derivación:</b> {r.ev.derivation}</p>
              <p className="rounded-lg bg-warn-soft p-2"><b>Límite:</b> {r.ev.limits}</p>
              {r.ev.counterevidence?.length > 0 && <p><b>Contraevidencia:</b> {r.ev.counterevidence.join(" · ")}</p>}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function highlight(text: string, quote: string) {
  const i = text.indexOf(quote);
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-warn-soft px-0.5 text-ink ring-1 ring-warn/50">{quote}</mark>
      {text.slice(i + quote.length)}
    </>
  );
}

function Review({ run, validated, onDone }: any) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const status = run.review?.status;
  async function send(action: "approve" | "reject") {
    setBusy(true);
    setMsg(null);
    const body = {
      run_id: run.run_id,
      base_version: run.version,
      teacher_id: "TEACHER_DEMO",
      student_reviews: run.D.students.map((s: any) => ({ student_id: s.student_id, action, effective_priority: action === "approve" ? s.priority.statement : null, rationale: note || (action === "approve" ? "Aprobado tal cual por el docente." : "Rechazado por el docente.") })),
      group_action: action,
      group_curriculum_theme: run.D.group_teacher_brief.curriculum_theme,
      group_curriculum_objective: run.D.group_teacher_brief.curriculum_objective,
      teacher_note: note,
    };
    const r = await fetch(`/api/runs/${run.run_id}/review`, { method: "POST", body: JSON.stringify(body) });
    const j = await r.json();
    setMsg(r.ok ? `Guardado · estado ${j.review_status}${j.readback ? " (releído y verificado)" : ""}` : `Error: ${j.error}`);
    setBusy(false);
    onDone();
  }
  return (
    <div className="no-print mt-8 rounded-[18px] border border-line bg-crema p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-[28px] font-bold leading-none">Revisión docente del conjunto</p>
          <p className="text-xs text-muted">La IA propone; solo el docente aprueba. «Aprobado» se marca únicamente tras guardar y releer.</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm ${status === "approved_verified" ? "bg-ok-soft text-ok" : status === "rejected" ? "bg-bad-soft text-bad" : "bg-pill text-muted"}`}>
          {status === "approved_verified" ? "Aprobado y verificado" : status === "rejected" ? "Rechazado" : "Pendiente de revisión"}
        </span>
      </div>
      {status === "approved_verified" ? (
        <p className="mt-3 text-sm text-ok">Plan y prioridades aprobados por el docente; versión guardada y releída {run.review.readback?.verified_at ? `(${new Date(run.review.readback.verified_at).toLocaleString()})` : ""}.</p>
      ) : validated ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota del docente (opcional)" className="inp min-w-0 flex-1 text-sm" />
          <button disabled={busy} onClick={() => send("approve")} className="btn">Aprobar plan y prioridades</button>
          <button disabled={busy} onClick={() => send("reject")} className="btn-2 border-bad text-bad">Rechazar</button>
        </div>
      ) : (
        <p className="mt-3 text-sm text-warn">{run.archived ? "Ejecución previa en solo lectura: la revisión no se puede modificar desde esta copia." : `No se puede aprobar: la propuesta no está validada (estado ${run.status}).`}</p>
      )}
      {msg && <p className="mt-2 text-sm">{msg}</p>}
      <p className="mt-2 text-xs text-muted">Ajustar una prioridad y regenerar el Brief (prompt 02b) está especificado en el contrato, aún no ejecutado en esta demo.</p>
    </div>
  );
}
