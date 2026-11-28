/* eslint-disable @typescript-eslint/no-explicit-any */
// Deterministic gates ported from contract/v0.6/11_validate_offline.py (verify()).
// A gate only says pass / fail; it never "fixes" model output and never throws.
// Fixture-specific checks of the Python script (10 evidences, 3/5/5/2...) live in tests, not here.
import { validateSchema, type GateError } from "./schemas";

export type GateResult = { ok: boolean; errors: GateError[] };

const DIMS = [
  "comprehension",
  "expression",
  "vocabulary",
  "functional_grammar",
  "discourse",
  "interaction",
  "communicative_strategies",
  "autonomy_transfer",
];

class Checker {
  errors: GateError[] = [];
  req(cond: unknown, code: string, path = "", message?: string): boolean {
    if (!cond) this.errors.push({ code, path, message: message ?? code.replace(/_/g, " ") });
    return !!cond;
  }
  uniq(xs: unknown[], label: string, path = "") {
    this.req(xs.length === new Set(xs).size, `duplicate_${label}`, path);
  }
}

type Idx = Map<string, { who: string; sid: string; v: any }>;
type Ctx = {
  c: Checker;
  idx: Idx;
  sessions: Set<string>;
  historical: Set<string>;
  currentIds: Set<string>;
  previous: Map<string, any>;
  students: Set<string>;
};

function newCtx(inp: any): Ctx {
  const students = new Set<string>(
    (inp.current?.participants ?? []).filter((p: any) => p.role === "student").map((p: any) => p.id),
  );
  return {
    c: new Checker(),
    idx: new Map(),
    sessions: new Set(),
    historical: new Set(),
    currentIds: new Set(),
    previous: new Map(),
    students,
  };
}

// Mirrors register(src, pack, prior). When pack is null only the source is checked (input stage).
function register(ctx: Ctx, inp: any, src: any, pack: any | null, prior: boolean, path: string) {
  const { c } = ctx;
  const current = inp.current;
  const sid = src.session_id;
  c.req(!ctx.sessions.has(sid), "duplicate_session", path, `duplicate session ${sid}`);
  ctx.sessions.add(sid);
  if (prior) c.req(src.synthetic_data === true, "history_not_synthetic", path);
  c.req(src.target_language === current.target_language, "history_language_mismatch", path);
  if (prior) c.req(src.session_order < current.session_order, "history_not_prior", path);
  const pids = src.participants.map((p: any) => p.id);
  c.uniq(pids, "participant", path);
  const roles = new Map<string, string>(src.participants.map((p: any) => [p.id, p.role]));
  c.uniq(src.turns.map((t: any) => t.id), "turn", path);
  const turns = new Map<string, any>(src.turns.map((t: any) => [t.id, t]));
  c.req(turns.size > 0, "empty_source", path);
  c.req(
    [...turns.values()].every((t) => roles.has(t.speaker_id) && String(t.text).trim()),
    "invalid_turn",
    path,
    "every turn needs a known speaker and non-empty text",
  );
  if (!pack) return;
  c.req(pack.session_id === sid, "session_mismatch", path);
  c.uniq(pack.students.map((s: any) => s.student_id), "student", path);
  const packStudents = new Set(pack.students.map((s: any) => s.student_id));
  const srcStudents = new Set([...roles].filter(([, r]) => r === "student").map(([p]) => p));
  c.req(
    packStudents.size === srcStudents.size && [...srcStudents].every((x) => packStudents.has(x)),
    "student_coverage",
    path,
    "evidence must include every student of the source exactly once",
  );
  pack.students.forEach((s: any, si: number) => {
    const who = s.student_id;
    c.req(ctx.students.has(who), "unrelated_student_history", `${path}/students/${si}`);
    s.evidence.forEach((v: any, vi: number) => {
      const p = `${path}/students/${si}/evidence/${vi}`;
      const eid = v.evidence_id;
      c.req(String(eid).startsWith(sid + ":") && !ctx.idx.has(eid), "bad_evidence_id", p, `bad evidence id ${eid}`);
      const turn = turns.get(v.turn_id);
      if (!c.req(turn, "bad_turn", p, `unknown turn ${v.turn_id}`)) return;
      c.req(turn.speaker_id === who, "speaker_mismatch", p, `${v.turn_id} was said by ${turn.speaker_id}, not ${who}`);
      c.req(String(v.quote).trim() && String(turn.text).includes(v.quote), "quote_mismatch", p, `quote not literal in ${v.turn_id}`);
      c.req(v.context_turn_ids.every((t: string) => turns.has(t)), "context_mismatch", p);
      ctx.idx.set(eid, { who, sid, v });
      (prior ? ctx.historical : ctx.currentIds).add(eid);
    });
  });
}

function inputChecks(ctx: Ctx, inp: any, e: any | null) {
  const { c } = ctx;
  const current = inp.current;
  const cur = inp.next_curriculum;
  const history = inp.history;
  c.req(current.synthetic_data === true, "not_synthetic", "/current");
  c.req(cur.target_language === current.target_language, "language_mismatch", "/next_curriculum");
  c.req(cur.adaptation_minutes > 0 && cur.adaptation_minutes <= cur.class_minutes, "time_budget_invalid", "/next_curriculum");
  if (["unavailable", "no_prior_history"].includes(history.history_status)) {
    c.req(
      !history.sessions.length &&
        !history.previous_effective_decisions.length &&
        !history.language_progress.length &&
        !history.continuity_notes.notes.length,
      "history_status_mismatch",
      "/history",
    );
  }
  register(ctx, inp, current, e, false, "/current");
  history.sessions.forEach((h: any, i: number) => register(ctx, inp, h.source, h.evidence, true, `/history/sessions/${i}`));
  history.previous_effective_decisions.forEach((p: any, i: number) => {
    const path = `/history/previous_effective_decisions/${i}`;
    c.req(!ctx.previous.has(p.decision_id), "duplicate_previous_decision", path);
    ctx.previous.set(p.decision_id, p);
    c.req(ctx.sessions.has(p.session_id) && p.session_id !== current.session_id, "previous_decision_session", path);
    c.req(ctx.students.has(p.student_id), "previous_decision_student", path);
    refs(ctx, p.evidence_ids, p.student_id, ctx.historical, path);
  });
}

function refs(ctx: Ctx, xs: string[], who: string, scope: Set<string>, path: string) {
  const bad = xs.filter((i) => !scope.has(i) || ctx.idx.get(i)?.who !== who);
  ctx.c.req(!bad.length, "invalid_or_cross_student_ref", path, `invalid or cross-student evidence ref: ${bad.join(", ")}`);
}

function historyLP(ctx: Ctx, inp: any, records: Map<string, any>, keys: Map<string, string>, eventIds: Set<string>, orders: Map<string, number>) {
  const { c } = ctx;
  const current = inp.current;
  const history = inp.history;
  history.language_progress.forEach((r: any, ri: number) => {
    const path = `/history/language_progress/${ri}`;
    c.req(ctx.students.has(r.student_id) && r.target_language === current.target_language, "lp_identity_language_mismatch", path);
    c.req(!records.has(r.item_id) && !keys.has(lpKey(r)), "lp_duplicate_historical_construct", path);
    records.set(r.item_id, r);
    keys.set(lpKey(r), r.item_id);
    let prev: string | null = null;
    let last = -1;
    r.events.forEach((v: any, vi: number) => {
      c.req(v.session_order > last && v.session_order < current.session_order, "lp_event_chronology", `${path}/events/${vi}`);
      lpEvent(ctx, r, v, prev, ctx.historical, eventIds, orders, `${path}/events/${vi}`);
      prev = v.state_normalized;
      last = v.session_order;
    });
    c.req(
      r.first_session_id === r.events[0]?.session_id && r.first_session_order === r.events[0]?.session_order,
      "lp_first_appearance_mismatch",
      path,
    );
  });
  const notes = history.continuity_notes;
  c.req(notes.status === "available" || !notes.notes.length, "continuity_status_mismatch", "/history/continuity_notes");
  notes.notes.forEach((n: any, i: number) => refs(ctx, n.evidence_ids, n.student_id, ctx.historical, `/history/continuity_notes/notes/${i}`));
}

const lpKey = (r: any) => `${r.student_id}\u0000${r.target_language}\u0000${r.construct_key}`;

function lpEvent(ctx: Ctx, r: any, v: any, prev: string | null, scope: Set<string>, eventIds: Set<string>, orders: Map<string, number>, path: string) {
  const { c } = ctx;
  c.req(!eventIds.has(v.transition_id), "lp_duplicate_event", path, `duplicate LP event ${v.transition_id}`);
  eventIds.add(v.transition_id);
  c.req(orders.has(v.session_id) && orders.get(v.session_id) === v.session_order, "lp_session_order_mismatch", path);
  c.req(v.from_state === prev, "lp_state_discontinuity", path, `from_state ${v.from_state} but previous state is ${prev}`);
  refs(ctx, v.evidence_ids, r.student_id, scope, path);
  c.req(v.evidence_ids.every((x: string) => ctx.idx.get(x)?.sid === v.session_id), "lp_wrong_session", path);
  c.req(
    ["state_detail", "autonomy", "consolidation_basis", "limitations"].every((k) => String(v[k] ?? "").trim()),
    "lp_missing_rationale",
    path,
  );
  if (["CONSOLIDATED", "CONSOLIDATED_IN_NEW_CONTEXT"].includes(v.state_normalized)) {
    c.req(scope === ctx.historical, "lp_automatic_consolidation_prohibited", path);
  }
  if (prev === null) {
    const onlyModel = v.evidence_ids.every((x: string) => {
      const ev = ctx.idx.get(x)?.v;
      return ev && ev.meaning_origin === "teacher" && ev.form_origin === "teacher";
    });
    c.req(!onlyModel || ["PENDING_NOT_ACQUIRED", "STORED/EXCLUDED"].includes(v.state_normalized), "lp_modeled_language_promoted", path);
  }
}

function result(c: Checker, schemaErrors: GateError[] = []): GateResult {
  const errors = [...schemaErrors, ...c.errors];
  return { ok: errors.length === 0, errors };
}

/** Input gate: schema 09 + identity, timing, history provenance and historical LP chain. */
export function gateInput(inp: any): GateResult {
  const s = validateSchema("input", inp);
  if (s.length) return result(new Checker(), s);
  const ctx = newCtx(inp);
  inputChecks(ctx, inp, null);
  const orders = sessionOrders(inp);
  historyLP(ctx, inp, new Map(), new Map(), new Set(), orders);
  return result(ctx.c);
}

function sessionOrders(inp: any) {
  const orders = new Map<string, number>([[inp.current.session_id, inp.current.session_order]]);
  for (const h of inp.history.sessions) orders.set(h.source.session_id, h.source.session_order);
  return orders;
}

/** E gate: schema 03 + literal quotes, speaker, context turns, evidence ids, student coverage. */
export function gateE(inp: any, e: any): GateResult {
  const s = [...validateSchema("input", inp), ...validateSchema("E", e)];
  if (s.length) return result(new Checker(), s);
  const ctx = newCtx(inp);
  inputChecks(ctx, inp, e);
  return result(ctx.c);
}

/** D gate: everything in E gate + profile, refs, priority, guidance, single group brief, curriculum, time, LP merge. */
export function gateD(inp: any, e: any, d: any): GateResult {
  const s = [...validateSchema("input", inp), ...validateSchema("E", e), ...validateSchema("D", d)];
  if (s.length) return result(new Checker(), s);
  const ctx = newCtx(inp);
  const { c, students } = ctx;
  inputChecks(ctx, inp, e);
  const current = inp.current;
  const cur = inp.next_curriculum;
  const H = ctx.historical;
  const C = ctx.currentIds;

  c.req(d.session_id === current.session_id, "d_session_mismatch", "/session_id");
  const dStudents = d.students.map((s: any) => s.student_id);
  c.uniq(dStudents, "d_student", "/students");
  c.req(dStudents.length === students.size && dStudents.every((x: string) => students.has(x)), "d_student_coverage", "/students");
  const teacherIds = new Set(current.participants.filter((p: any) => p.role === "teacher").map((p: any) => p.id));
  const teacherTurns = new Set(current.turns.filter((t: any) => teacherIds.has(t.speaker_id)).map((t: any) => t.id));

  d.students.forEach((s: any, si: number) => {
    const who = s.student_id;
    const p = `/students/${si}`;
    const dims = s.language_profile;
    const dimSet = new Set(dims.map((x: any) => x.dimension));
    c.req(dims.length === 8 && DIMS.every((x) => dimSet.has(x)), "eight_unique_dimensions", `${p}/language_profile`);
    dims.forEach((x: any, xi: number) => {
      const dp = `${p}/language_profile/${xi}`;
      refs(ctx, x.evidence_ids, who, C, dp);
      refs(ctx, x.historical_evidence_ids, who, H, dp);
      c.req(x.status === "no_evidence" || x.evidence_ids.length || x.historical_evidence_ids.length, "unsupported_positive_claim", dp);
    });
    const pr = s.priority;
    refs(ctx, pr.evidence_ids, who, C, `${p}/priority`);
    refs(ctx, pr.historical_evidence_ids, who, H, `${p}/priority`);
    c.req(pr.evidence_ids.length || pr.historical_evidence_ids.length || pr.rule_ids.includes("M01"), "unsupported_priority", `${p}/priority`);
    const lo = s.longitudinal_interpretation;
    refs(ctx, lo.current_evidence_ids, who, C, `${p}/longitudinal_interpretation`);
    refs(ctx, lo.historical_evidence_ids, who, H, `${p}/longitudinal_interpretation`);
    if (lo.previous_decision_id !== null) {
      c.req(
        ctx.previous.has(lo.previous_decision_id) && ctx.previous.get(lo.previous_decision_id).student_id === who,
        "bad_previous_decision",
        `${p}/longitudinal_interpretation`,
      );
    }
    const rc = s.reach_control;
    refs(ctx, rc.current_evidence_ids, who, C, `${p}/reach_control`);
    refs(ctx, rc.historical_evidence_ids, who, H, `${p}/reach_control`);
    const steps = s.route_horizon.trajectory_steps;
    c.req(steps.map((x: any) => x.horizon).join() === "NOW,NEXT,LATER", "route_order_coverage", `${p}/route_horizon`);
    c.req(steps[0]?.task_theme === cur.theme, "route_curriculum_drift", `${p}/route_horizon`, `NOW must keep theme "${cur.theme}"`);
    s.teacher_guidance.forEach((gd: any, gi: number) => {
      const gp = `${p}/teacher_guidance/${gi}`;
      c.req(gd.teacher_turn_ids.length && gd.teacher_turn_ids.every((t: string) => teacherTurns.has(t)), "teacher_turn_mismatch", gp);
      refs(ctx, gd.evidence_ids, who, C, gp);
      c.req(gd.evidence_ids.length, "guidance_without_response", gp);
    });
  });

  const g = d.group_teacher_brief;
  const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  c.req(
    g.curriculum_theme === cur.theme &&
      g.curriculum_objective === cur.objective &&
      eq(g.curriculum_constraints, cur.fixed_constraints) &&
      eq(g.required_content, cur.required_content),
    "curriculum_drift",
    "/group_teacher_brief",
    "theme, objective, constraints and required_content must be copied exactly from next_curriculum",
  );
  c.req(
    g.class_minutes === cur.class_minutes &&
      g.adaptation_minutes === cur.adaptation_minutes &&
      g.unchanged_plan_minutes === cur.class_minutes - cur.adaptation_minutes,
    "time_mismatch",
    "/group_teacher_brief",
  );
  c.req(
    g.phases.reduce((a: number, x: any) => a + x.minutes, 0) === g.adaptation_minutes && g.phases.every((x: any) => x.minutes > 0),
    "phase_duration_mismatch",
    "/group_teacher_brief/phases",
  );
  g.continuity.forEach((x: any, i: number) => {
    c.req(students.has(x.student_id), "continuity_student", `/group_teacher_brief/continuity/${i}`);
    refs(ctx, x.evidence_ids, x.student_id, new Set([...H, ...C]), `/group_teacher_brief/continuity/${i}`);
  });
  g.phases.forEach((ph: any, pi: number) => {
    const pp = `/group_teacher_brief/phases/${pi}`;
    c.uniq(ph.adaptations.map((a: any) => a.student_id), "phase_adaptation", pp);
    ph.adaptations.forEach((a: any) => {
      c.req(students.has(a.student_id) && a.priority_ref === "priority:" + a.student_id, "invalid_adaptation_link", pp);
      c.req(["when", "teacher_move", "exact_language", "expected_evidence", "continue_if"].every((k) => String(a[k]).trim()), "empty_adaptation", pp);
    });
    c.req(["common_instruction", "student_action", "teacher_action", "transition"].every((k) => String(ph[k]).trim()), "empty_phase", pp);
  });
  g.language_feedback.forEach((l: any, i: number) => {
    c.req(
      students.has(l.student_id) && ["condition", "pattern", "example", "variation"].every((k) => String(l[k]).trim()),
      "scaffold_incomplete",
      `/group_teacher_brief/language_feedback/${i}`,
    );
  });

  // Language Progress: structural traceability and append-only merge, never semantic certification.
  const orders = sessionOrders(inp);
  const records = new Map<string, any>();
  const keys = new Map<string, string>();
  const eventIds = new Set<string>();
  historyLP(ctx, inp, records, keys, eventIds, orders);
  c.uniq(d.language_progress_transitions.map((t: any) => t.item_id), "lp_delta_item", "/language_progress_transitions");
  const merged = new Map<string, any>([...records].map(([k, v]) => [k, structuredClone(v)]));
  d.language_progress_transitions.forEach((t: any, ti: number) => {
    const tp = `/language_progress_transitions/${ti}`;
    const { event: v, ...r } = t;
    c.req(students.has(r.student_id) && r.target_language === current.target_language, "lp_delta_identity_language", tp);
    c.req(v.session_id === current.session_id, "lp_delta_not_current", tp);
    let prev: string | null = null;
    if (records.has(r.item_id)) {
      const old = records.get(r.item_id);
      c.req(Object.keys(r).every((k) => eq(old[k], r[k])), "lp_identity_or_first_appearance_changed", tp);
      prev = old.events[old.events.length - 1]?.state_normalized ?? null;
    } else {
      c.req(!keys.has(lpKey(r)), "lp_duplicate_construct_with_new_id", tp);
      keys.set(lpKey(r), r.item_id);
      c.req(r.first_session_id === current.session_id && r.first_session_order === current.session_order, "lp_invented_first_appearance", tp);
      merged.set(r.item_id, { ...r, events: [] });
    }
    lpEvent(ctx, r, v, prev, C, eventIds, orders, `${tp}/event`);
    merged.get(r.item_id)?.events.push(v);
  });
  const mem = validateSchema("memory", { records: [...merged.values()] });
  return result(ctx.c, mem);
}

/** Merged Language Progress snapshot (history + current deltas). Only meaningful after gateD passes. */
export function mergeLanguageProgress(inp: any, d: any) {
  const merged = new Map<string, any>(inp.history.language_progress.map((r: any) => [r.item_id, structuredClone(r)]));
  for (const t of d.language_progress_transitions) {
    const { event, ...r } = t;
    if (!merged.has(r.item_id)) merged.set(r.item_id, { ...r, events: [] });
    merged.get(r.item_id).events.push(event);
  }
  return { records: [...merged.values()] };
}
