/* eslint-disable @typescript-eslint/no-explicit-any */
// Parity with contract/v0.6/11_validate_offline.py: same baseline, same 24 induced defects.
import { describe, expect, it } from "vitest";
import { gateD, gateE, gateInput, mergeLanguageProgress } from "./gates";
import I0 from "../../contract/v0.6/09_example_input.json";
import E0 from "../../contract/v0.6/07_example_E_NOT_EXECUTED.json";
import D0 from "../../contract/v0.6/08_example_D_NOT_EXECUTED.json";
import SNAP from "../../contract/v0.6/15_expected_memory_NOT_EXECUTED.json";

const clone = () => structuredClone({ i: I0 as any, e: E0 as any, d: D0 as any });
const all = (i: any, e: any, d: any) => {
  const r = [gateInput(i), gateE(i, e), gateD(i, e, d)];
  return { ok: r.every((x) => x.ok), errors: r.flatMap((x) => x.errors) };
};

describe("baseline (manual fixture, NOT an AI run)", () => {
  it("passes all gates", () => {
    const { i, e, d } = clone();
    const r = all(i, e, d);
    expect(r.errors).toEqual([]);
  });
  it("fixture-specific checks of the Python script", () => {
    const { e, d } = clone();
    const n = e.students.reduce((a: number, s: any) => a + s.evidence.length, 0) +
      (I0 as any).history.sessions.reduce((a: number, h: any) => a + h.evidence.students.reduce((b: number, s: any) => b + s.evidence.length, 0), 0);
    expect(n).toBe(10);
    expect(d.group_teacher_brief.phases.map((p: any) => p.minutes)).toEqual([3, 5, 5, 2]);
    expect(e.students[1].evidence[0].support).toBe("prior_teacher_exposure");
    expect(e.students[1].evidence[0].meaning_origin).toBe("learner");
  });
  it("LP merge equals expected snapshot 15", () => {
    const { i, d } = clone();
    expect(mergeLanguageProgress(i, d)).toEqual(SNAP);
  });
});

const mutations: [string, (i: any, e: any, d: any) => void][] = [
  ["fake quote", (i, e) => (e.students[0].evidence[0].quote = "Invented quote")],
  ["cross speaker", (i, e) => (e.students[0].evidence[0].turn_id = "T04")],
  ["cross student history", (i, e, d) => d.students[0].priority.historical_evidence_ids.push("DEMO-002:EV-B-01")],
  ["unknown history ref", (i, e, d) => d.students[0].priority.historical_evidence_ids.push("DEMO-999:EV-A-01")],
  ["duplicate dimension", (i, e, d) => (d.students[0].language_profile[1].dimension = "comprehension")],
  ["curriculum drift", (i, e, d) => (d.group_teacher_brief.curriculum_theme = "Past tense")],
  ["double time", (i, e, d) => (d.group_teacher_brief.phases[0].minutes = 18)],
  ["separate student plan", (i, e, d) => (d.students[0].teacher_brief = {})],
  ["invalid guidance turn", (i, e, d) => (d.students[0].teacher_guidance[0].teacher_turn_ids = ["T02"])],
  ["false prior session", (i) => (i.history.sessions[0].source.session_order = 4)],
  ["non synthetic", (i) => (i.current.synthetic_data = false)],
  ["mismatched previous decision", (i, e, d) => (d.students[0].longitudinal_interpretation.previous_decision_id = "HIST-B-002")],
  ["route curriculum drift", (i, e, d) => (d.students[0].route_horizon.trajectory_steps[0].task_theme = "Past tense")],
  ["reach/control cross student", (i, e, d) => (d.students[0].reach_control.current_evidence_ids = ["DEMO-003:EV-B-01"])],
  ["history unavailable with records", (i) => (i.history.history_status = "unavailable")],
  ["LP duplicate construct", (i, e, d) => (d.language_progress_transitions[0].item_id = "LP-A-NEW")],
  ["LP cross student", (i, e, d) => (d.language_progress_transitions[0].event.evidence_ids = ["DEMO-003:EV-B-01"])],
  ["LP history rewrite", (i, e, d) => (d.language_progress_transitions[0].first_session_id = "DEMO-003")],
  ["LP false previous state", (i, e, d) => (d.language_progress_transitions[0].event.from_state = "NEW")],
  ["LP auto consolidation", (i, e, d) => (d.language_progress_transitions[1].event.state_normalized = "CONSOLIDATED")],
  ["LP historical state chain", (i) => (i.history.language_progress[0].events[1].from_state = "NEW")],
  ["LP duplicate event", (i, e, d) => (d.language_progress_transitions[0].event.transition_id = "LP-A-REASON:DEMO-002")],
  ["LP wrong session refs", (i, e, d) => (d.language_progress_transitions[0].event.evidence_ids = ["DEMO-002:EV-A-01"])],
  ["LP model promoted", (i) => (i.history.language_progress[0].events[0].state_normalized = "NEW")],
];

describe("induced defects are rejected (24, same as Python)", () => {
  it("has 24 mutations", () => expect(mutations.length).toBe(24));
  for (const [name, mut] of mutations) {
    it(`rejects ${name}`, () => {
      const { i, e, d } = clone();
      mut(i, e, d);
      const r = all(i, e, d);
      expect(r.ok).toBe(false);
    });
  }
});
