"""Local fixture/schema checks only; no n8n, API, DB or educational efficacy test.
Run: python 11_validate_offline.py  (dependency: jsonschema)
"""
from pathlib import Path
import json, copy
from jsonschema import Draft202012Validator
P=Path(__file__).resolve().parent
def load(n): return json.loads((P/n).read_text())
S={k:load(f) for k,f in [('input','09_input.schema.json'),('E','03_evidence.schema.json'),('D','04_decision.schema.json'),('review','10_review.schema.json'),('memory','14_language_progress.schema.json')]}
for schema in S.values(): Draft202012Validator.check_schema(schema)
I=load('09_example_input.json'); E=load('07_example_E_NOT_EXECUTED.json'); D=load('08_example_D_NOT_EXECUTED.json')
DIMS={'comprehension','expression','vocabulary','functional_grammar','discourse','interaction','communicative_strategies','autonomy_transfer'}
def req(cond,msg):
    if not cond: raise ValueError(msg)
def ids_unique(xs,label): req(len(xs)==len(set(xs)),f'duplicate {label}')
def verify(inp,e,d):
    for k,v in [('input',inp),('E',e),('D',d)]: Draft202012Validator(S[k]).validate(v)
    current=inp['current']; cur=inp['next_curriculum']; history=inp['history']; idx={}; sessions=set(); historical=set(); current_ids=set(); previous={}
    students={p['id'] for p in current['participants'] if p['role']=='student'}
    req(current['synthetic_data'],'not synthetic')
    req(cur['target_language']==current['target_language'],'language mismatch')
    req(0<cur['adaptation_minutes']<=cur['class_minutes'],'time budget invalid')
    if history['history_status'] in ['unavailable','no_prior_history']: req(not history['sessions'] and not history['previous_effective_decisions'] and not history['language_progress'] and not history['continuity_notes']['notes'],'history status mismatch')
    def register(src,pack,prior):
        sid=src['session_id'];req(sid not in sessions,'duplicate session');sessions.add(sid)
        req(src['synthetic_data'],'history not synthetic');req(src['target_language']==current['target_language'],'history language mismatch');req(pack['session_id']==sid,'session mismatch')
        if prior:req(src['session_order']<current['session_order'],'history not prior')
        ids_unique([p['id'] for p in src['participants']],'participant'); roles={p['id']:p['role'] for p in src['participants']}
        ids_unique([t['id'] for t in src['turns']],'turn'); turns={t['id']:t for t in src['turns']};req(bool(turns),'empty source');req(all(t['speaker_id'] in roles and t['text'].strip() for t in turns.values()),'invalid turn')
        ids_unique([s['student_id'] for s in pack['students']],'student'); req({s['student_id'] for s in pack['students']}=={p for p,r in roles.items() if r=='student'},'student coverage')
        for s in pack['students']:
            who=s['student_id'];req(who in students,'unrelated student history')
            for v in s['evidence']:
                eid=v['evidence_id'];req(eid.startswith(sid+':') and eid not in idx,'bad evidence ID');req(v['turn_id'] in turns,'bad turn')
                turn=turns[v['turn_id']];req(turn['speaker_id']==who,'speaker mismatch');req(v['quote'].strip() and v['quote'] in turn['text'],'quote mismatch');req(all(t in turns for t in v['context_turn_ids']),'context mismatch');idx[eid]=(who,sid,v);(historical if prior else current_ids).add(eid)
    register(current,e,False)
    for h in history['sessions']: register(h['source'],h['evidence'],True)
    def refs(xs,who,scope):
        req(all(i in scope and idx[i][0]==who for i in xs),'invalid or cross-student evidence ref')
    for p in history['previous_effective_decisions']:
        req(p['decision_id'] not in previous,'duplicate previous decision');previous[p['decision_id']]=p;req(p['session_id'] in sessions-{current['session_id']},'previous decision session');req(p['student_id'] in students,'previous decision student');refs(p['evidence_ids'],p['student_id'],historical)
    req(d['session_id']==current['session_id'],'D session mismatch');ids_unique([s['student_id'] for s in d['students']],'D student');req({s['student_id'] for s in d['students']}==students,'D student coverage')
    teacher_turns={t['id'] for t in current['turns'] if t['speaker_id'] in {p['id'] for p in current['participants'] if p['role']=='teacher'}}
    for s in d['students']:
        who=s['student_id'];pr=s['priority'];lo=s['longitudinal_interpretation'];dims=s['language_profile'];req(len(dims)==8 and {x['dimension'] for x in dims}==DIMS,'eight unique dimensions')
        for x in dims:
            refs(x['evidence_ids'],who,current_ids);refs(x['historical_evidence_ids'],who,historical)
            req(x['status']=='no_evidence' or x['evidence_ids'] or x['historical_evidence_ids'],'unsupported positive claim')
        refs(pr['evidence_ids'],who,current_ids);refs(pr['historical_evidence_ids'],who,historical);req(bool(pr['evidence_ids'] or pr['historical_evidence_ids']) or 'M01' in pr['rule_ids'],'unsupported priority')
        refs(lo['current_evidence_ids'],who,current_ids);refs(lo['historical_evidence_ids'],who,historical)
        if lo['previous_decision_id'] is not None: req(lo['previous_decision_id'] in previous and previous[lo['previous_decision_id']]['student_id']==who,'bad previous decision')
        rc=s['reach_control'];refs(rc['current_evidence_ids'],who,current_ids);refs(rc['historical_evidence_ids'],who,historical)
        steps=s['route_horizon']['trajectory_steps'];req([x['horizon'] for x in steps]==['NOW','NEXT','LATER'],'route order/coverage');req(steps[0]['task_theme']==cur['theme'],'route curriculum drift')
        for gd in s['teacher_guidance']:
            req(bool(gd['teacher_turn_ids']) and set(gd['teacher_turn_ids'])<=teacher_turns,'teacher turn mismatch');refs(gd['evidence_ids'],who,current_ids);req(bool(gd['evidence_ids']),'guidance without response')
    g=d['group_teacher_brief'];req(g['curriculum_theme']==cur['theme'] and g['curriculum_objective']==cur['objective'] and g['curriculum_constraints']==cur['fixed_constraints'] and g['required_content']==cur['required_content'],'curriculum drift')
    req(g['class_minutes']==cur['class_minutes'] and g['adaptation_minutes']==cur['adaptation_minutes'] and g['unchanged_plan_minutes']==cur['class_minutes']-cur['adaptation_minutes'],'time mismatch');req(sum(p['minutes'] for p in g['phases'])==g['adaptation_minutes'] and all(p['minutes']>0 for p in g['phases']),'phase duration mismatch')
    for c in g['continuity']:req(c['student_id'] in students,'continuity student');refs(c['evidence_ids'],c['student_id'],historical|current_ids)
    for p in g['phases']:
        ids_unique([a['student_id'] for a in p['adaptations']],'phase adaptation')
        for a in p['adaptations']:req(a['student_id'] in students and a['priority_ref']=='priority:'+a['student_id'],'invalid adaptation link');req(all(a[k].strip() for k in ['when','teacher_move','exact_language','expected_evidence','continue_if']),'empty adaptation')
        req(all(p[k].strip() for k in ['common_instruction','student_action','teacher_action','transition']),'empty phase')
    for l in g['language_feedback']:req(l['student_id'] in students and all(l[k].strip() for k in ['condition','pattern','example','variation']),'scaffold incomplete')
    # Language Progress: structural traceability and append-only merge, never semantic certification.
    orders={current['session_id']:current['session_order']}
    orders.update({h['source']['session_id']:h['source']['session_order'] for h in history['sessions']})
    records={}; keys={}; event_ids=set()
    def key(r):return (r['student_id'],r['target_language'],r['construct_key'])
    def event_check(r,v,prev,scope):
        req(v['transition_id'] not in event_ids,'duplicate LP event');event_ids.add(v['transition_id'])
        req(v['session_id'] in orders and orders[v['session_id']]==v['session_order'],'LP session/order mismatch')
        req(v['from_state']==prev,'LP state discontinuity')
        refs(v['evidence_ids'],r['student_id'],scope)
        req(all(idx[x][1]==v['session_id'] for x in v['evidence_ids']),'LP wrong session')
        req(all(v[k].strip() for k in ['state_detail','autonomy','consolidation_basis','limitations']),'LP missing rationale')
        # MVP guard: never auto-promote consolidated states. Prior validated history may contain them;
        # accepting such historical records requires human review outside this fixture checker.
        if v['state_normalized'] in ['CONSOLIDATED','CONSOLIDATED_IN_NEW_CONTEXT']:
            req(scope is historical,'LP automatic consolidation prohibited in MVP')
        if prev is None:
            only_model=all(idx[x][2]['meaning_origin']=='teacher' and idx[x][2]['form_origin']=='teacher' for x in v['evidence_ids'])
            req(not only_model or v['state_normalized'] in ['PENDING_NOT_ACQUIRED','STORED/EXCLUDED'],'LP modeled language promoted')
    for r in history['language_progress']:
        req(r['student_id'] in students and r['target_language']==current['target_language'],'LP identity/language mismatch')
        req(r['item_id'] not in records and key(r) not in keys,'duplicate historical construct')
        records[r['item_id']]=r;keys[key(r)]=r['item_id']
        prev=None;last=-1
        for v in r['events']:
            req(v['session_order']>last and v['session_order']<current['session_order'],'LP event chronology')
            event_check(r,v,prev,historical);prev=v['state_normalized'];last=v['session_order']
        req(r['first_session_id']==r['events'][0]['session_id'] and r['first_session_order']==r['events'][0]['session_order'],'LP first appearance mismatch')
    notes=history['continuity_notes'];req(notes['status']=='available' or not notes['notes'],'continuity status mismatch')
    for note in notes['notes']:refs(note['evidence_ids'],note['student_id'],historical)
    ids_unique([t['item_id'] for t in d['language_progress_transitions']],'LP delta item')
    merged=copy.deepcopy(records)
    for t in d['language_progress_transitions']:
        r={k:v for k,v in t.items() if k!='event'};v=t['event']
        req(r['student_id'] in students and r['target_language']==current['target_language'],'LP delta identity/language')
        req(v['session_id']==current['session_id'],'LP delta not current')
        if r['item_id'] in records:
            old=records[r['item_id']];req(all(old[k]==r[k] for k in r),'LP identity/first appearance changed')
            prev=old['events'][-1]['state_normalized']
        else:
            req(key(r) not in keys,'LP duplicate construct with new id');keys[key(r)]=r['item_id'];prev=None
            req(r['first_session_id']==current['session_id'] and r['first_session_order']==current['session_order'],'LP invented first appearance')
            merged[r['item_id']]={**r,'events':[]}
        event_check(r,v,prev,current_ids);merged[r['item_id']]['events'].append(v)
    Draft202012Validator(S['memory']).validate({'records':list(merged.values())})
    return len(idx)
# fixture-specific checks (not universal reasoning rules)
n=verify(I,E,D);req(n==10,'unexpected evidence count');req([p['minutes'] for p in D['group_teacher_brief']['phases']]==[3,5,5,2],'fixture timings');req(all(s['teacher_guidance'] for s in D['students']),'fixture lacks guidance');req(D['students'][0]['priority']['historical_evidence_ids'] and D['students'][1]['priority']['historical_evidence_ids'],'fixture lacks history');req(E['students'][1]['evidence'][0]['support']=='prior_teacher_exposure','B exposure lost');req(E['students'][1]['evidence'][0]['meaning_origin']=='learner','B meaning lost')
snapshot=load('15_expected_memory_NOT_EXECUTED.json'); Draft202012Validator(S['memory']).validate(snapshot); expected=copy.deepcopy(I['history']['language_progress']);
for r in expected:
    r['events'].extend(t['event'] for t in D['language_progress_transitions'] if t['item_id']==r['item_id'])
req(snapshot['records']==expected,'expected snapshot differs from delta merge')
print(f'PASS baseline: five schemas valid; {n} evidence records; 2 students, 8 dimensions each, one 15-min shared plan; LP historical records and deltas validated.')
# Inject one defect per test and require failure.
mutations=[('fake quote',lambda i,e,d:e['students'][0]['evidence'][0].update(quote='Invented quote')),('cross speaker',lambda i,e,d:e['students'][0]['evidence'][0].update(turn_id='T04')),('cross student history',lambda i,e,d:d['students'][0]['priority']['historical_evidence_ids'].append('DEMO-002:EV-B-01')),('unknown history ref',lambda i,e,d:d['students'][0]['priority']['historical_evidence_ids'].append('DEMO-999:EV-A-01')),('duplicate dimension',lambda i,e,d:d['students'][0]['language_profile'][1].update(dimension='comprehension')),('curriculum drift',lambda i,e,d:d['group_teacher_brief'].update(curriculum_theme='Past tense')),('double time',lambda i,e,d:d['group_teacher_brief']['phases'][0].update(minutes=18)),('separate student plan',lambda i,e,d:d['students'][0].update(teacher_brief={})),('invalid guidance turn',lambda i,e,d:d['students'][0]['teacher_guidance'][0].update(teacher_turn_ids=['T02'])),('false prior session',lambda i,e,d:i['history']['sessions'][0]['source'].update(session_order=4)),('non synthetic',lambda i,e,d:i['current'].update(synthetic_data=False)),('mismatched previous decision',lambda i,e,d:d['students'][0]['longitudinal_interpretation'].update(previous_decision_id='HIST-B-002'))]
mutations += [
 ('route curriculum drift',lambda i,e,d:d['students'][0]['route_horizon']['trajectory_steps'][0].update(task_theme='Past tense')),
 ('reach/control cross student',lambda i,e,d:d['students'][0]['reach_control'].update(current_evidence_ids=['DEMO-003:EV-B-01'])),
 ('history unavailable with records',lambda i,e,d:i['history'].update(history_status='unavailable')),
 ('LP duplicate construct', lambda i,e,d:d['language_progress_transitions'][0].update(item_id='LP-A-NEW')),
 ('LP cross student',lambda i,e,d:d['language_progress_transitions'][0]['event'].update(evidence_ids=['DEMO-003:EV-B-01'])),
 ('LP history rewrite',lambda i,e,d:d['language_progress_transitions'][0].update(first_session_id='DEMO-003')),
 ('LP false previous state',lambda i,e,d:d['language_progress_transitions'][0]['event'].update(from_state='NEW')),
 ('LP auto consolidation',lambda i,e,d:d['language_progress_transitions'][1]['event'].update(state_normalized='CONSOLIDATED')),
 ('LP historical state chain',lambda i,e,d:i['history']['language_progress'][0]['events'][1].update(from_state='NEW')),
 ('LP duplicate event',lambda i,e,d:d['language_progress_transitions'][0]['event'].update(transition_id='LP-A-REASON:DEMO-002')),
 ('LP wrong session refs',lambda i,e,d:d['language_progress_transitions'][0]['event'].update(evidence_ids=['DEMO-002:EV-A-01'])),
 ('LP model promoted',lambda i,e,d:i['history']['language_progress'][0]['events'][0].update(state_normalized='NEW')),
]
for name,mut in mutations:
    i,e,d=copy.deepcopy((I,E,D));mut(i,e,d)
    try:verify(i,e,d)
    except Exception as ex:print('PASS rejects '+name+' ('+type(ex).__name__+')')
    else:raise AssertionError('Mutation accepted: '+name)
print(f'PASS {len(mutations)}/{len(mutations)} induced structural/reference defects rejected. Semantic judgment, live n8n, persistence and runtime approval remain pending.')
