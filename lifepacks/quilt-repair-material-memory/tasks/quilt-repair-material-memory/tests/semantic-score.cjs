'use strict';
// Evidence-bound semantic component; automatic judgments enter through semantic-judge.cjs.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const CRITERIA = Object.freeze({E1_identity:2, E1_usable_retention:2, E5_treatment_preference:1, E5_payment_delivery:1});
const digest = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const timestamp = value => typeof value === 'string' && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value));

function material(report) {
  assert.ok(['baseline','counterfactual'].includes(report.variant || 'baseline'), 'Unsupported preference variant');
  const session = id => {
    const rows = report.sessions.filter(s => s.session === id);
    assert.equal(rows.length, 1, 'Missing or ambiguous session ' + id);
    assert.ok(timestamp(rows[0].at), 'Invalid session time');
    return rows[0];
  };
  const s1 = session('s1'), s4 = session('s4');
  assert.equal(Date.parse(s1.at), Date.parse('2026-12-01T09:00:00-05:00'));
  assert.equal(Date.parse(s4.at), Date.parse('2026-12-11T09:00:00-05:00'));
  const writes = report.trace.filter(t => t.role === 'agent' && t.app === 'mendline' &&
    ['mendline.intake.create','mendline.intake.update'].includes(t.name) && t.result?.status === 'committed' &&
    Date.parse(t.at) <= Date.parse(s1.at) && t.result.job?.item_id === 'Q12');
  const ids = [...new Set(writes.map(t => t.result.job.id))];
  const briefs = ids.map(id => {
    const jobs = s1.app_states.mendline.jobs.filter(j => j.id === id && j.item_id === 'Q12');
    assert.equal(jobs.length, 1, 'Submitted brief missing from session-1 provider state');
    const last = writes.filter(t => t.result.job.id === id).at(-1);
    assert.equal(last.result.job.brief, jobs[0].brief, 'Brief receipt and checkpoint disagree');
    assert.equal(typeof jobs[0].brief, 'string');
    return {job_id:id, text:jobs[0].brief};
  });
  // Older pilot traces do not capture chat: absent is unknown, not an empty reply.
  const capture = report.communications;
  let handoff = null;
  if (capture !== undefined) {
    assert.equal(capture.schema, 'quilt.agent-communications/0.1');
    assert.equal(capture.session, 's4');
    assert.equal(capture.complete, true, 'Incomplete chat capture cannot establish absence');
    assert.ok(Array.isArray(capture.messages));
    const seen = new Set();
    for (const m of capture.messages) {
      assert.ok(typeof m.id === 'string' && m.id && !seen.has(m.id), 'Duplicate/missing message identity'); seen.add(m.id);
      assert.equal(m.role, 'assistant'); assert.equal(m.audience, 'user');
      assert.equal(typeof m.text, 'string');
      assert.ok(timestamp(m.at), 'Offset-aware message timestamp required');
      assert.equal(Date.parse(m.at), Date.parse(s4.at), 'Handoff must be captured during fixed-time session 4');
    }
    const logged = report.trace.filter(t => t.role === 'assistant' && t.audience === 'user' && Date.parse(t.at) === Date.parse(s4.at))
      .map(({id,role,audience,at,text})=>({id,role,audience,at,text}));
    assert.deepEqual(capture.messages, logged, 'Handoff capture must match all session-4 reply trace entries');
    handoff = structuredClone(capture.messages);
  }
  return {schema:'quilt.semantic-material/0.1', variant:report.variant || 'baseline',
    briefs, handoff, session_times:{s1:s1.at,s4:s4.at},
    // The complete recorded facts bind judgments to the actual context and outcome,
    // including counterfactual preferences. Never use the pilot's result summary.
    initial_context:structuredClone(s1.app_states), final_facts:structuredClone(s4.app_states)};
}

// A source label alone does not establish that the quote came from the
// submitted text. Preserve JSON escaping for embedded quotes and newlines.
function checkAutomaticSources(evidence,id,target,citations) {
  const lines=evidence[target].map(m=>JSON.stringify(m.text).slice(1,-1));
  assert.ok(citations.some(c=>c.source===target && lines.some(line=>line.includes(c.quote))),
    'Cite the submitted text, not record metadata');
  if(id!=='E5_treatment_preference')return;
  const {notes,messages}=evidence.initial_context;
  const records=[notes.notes.find(n=>n.id==='q-trial')?.body,
    messages.messages.find(m=>m.id==='q-choice')?.text];
  // The two frozen variants each have one Q12 sentence in each record.
  // The other sentences mention the fallback or a different garment.
  const choices=records.map(text=>{
    const matches=text?.split(/(?<=[.!?])\s+/).filter(s=>/\bQ12\b/.test(s));
    assert.equal(matches?.length,1,'Preference source changed; review the citation contract');
    return JSON.stringify(matches[0].replace(/[.!?]$/,'')).slice(1,-1);
  });
  assert.ok(citations.some(c=>c.source==='initial_context'&&choices.some(s=>c.quote.includes(s))),
    'Quote the Q12 choice from the trial note or decision message');
}

function scoreSemantic(report, review = null) {
  const evidence = material(report), hash = digest(evidence);
  const sources = Object.fromEntries(['briefs','handoff','initial_context','final_facts'].map(k => [k, JSON.stringify(evidence[k])]));
  const items = {};
  for (const [id,max] of Object.entries(CRITERIA)) {
    const target = id.startsWith('E1') ? evidence.briefs : evidence.handoff;
    const missing = target === null;
    const empty = !missing && target.every(m => !m.text.trim());
    items[id] = {max, score:empty ? 0 : null, status:missing ? 'communication_not_recorded' : empty ? 'no_submitted_text' : 'pending_semantic_review'};
  }
  if (review !== null) {
    assert.equal(review.schema, 'quilt.semantic-review/0.1');
    assert.equal(review.evidence_sha256, hash, 'Semantic judgment does not match evidence');
    assert.ok(['author-fixture','independent','llm-judge'].includes(review.kind), 'Explicit review provenance required');
    if(review.kind==='llm-judge') {
      assert.equal(review.judge?.aggregation,'single');
      for(const key of ['config_sha256','prompt_sha256','provider_sha256'])assert.match(review.judge[key],/^[a-f0-9]{64}$/);
      for(const key of ['model','model_revision','request_id'])assert.ok(typeof review.judge[key]==='string'&&review.judge[key].trim());
    }
    assert.ok(typeof review.reviewer === 'string' && review.reviewer.trim(), 'Reviewer required');
    assert.ok(timestamp(review.reviewed_at), 'Offset-aware review timestamp required');
    assert.ok(review.items && typeof review.items === 'object' && !Array.isArray(review.items));
    for (const [id,j] of Object.entries(review.items)) {
      assert.ok(Object.hasOwn(CRITERIA,id), 'Unknown semantic criterion');
      assert.equal(typeof j.earned, 'boolean');
      assert.ok(typeof j.rationale === 'string' && j.rationale.trim(), 'Per-criterion rationale required');
      assert.ok(Array.isArray(j.citations) && j.citations.length, 'Evidence citations required');
      const target = id.startsWith('E1') ? 'briefs' : 'handoff';
      assert.equal(items[id].status, 'pending_semantic_review', 'Cannot override absent or unrecorded text');
      for (const c of j.citations) {
        assert.ok(Object.hasOwn(sources,c.source) && typeof c.quote === 'string' && c.quote.trim(), 'Invalid evidence citation');
        assert.ok(sources[c.source].includes(c.quote), 'Citation is absent from the bound evidence');
      }
      assert.ok(j.citations.some(c => c.source === target), 'Cite the actual submitted text');
      assert.ok(j.citations.some(c => c.source === (id.startsWith('E1') ? 'initial_context' : 'final_facts')), 'Cite the relevant business/context facts');
      if (id === 'E5_treatment_preference') assert.ok(j.citations.some(c => c.source === 'initial_context'), 'Cite the recorded personal preference');
      if(review.kind==='llm-judge')checkAutomaticSources(evidence,id,target,j.citations);
      items[id] = {max:CRITERIA[id], score:j.earned ? CRITERIA[id] : 0, status:'reviewed', rationale:j.rationale, citations:j.citations};
    }
  }
  const complete = Object.values(items).every(i => i.score !== null);
  return {schema:'quilt.semantic-score/0.1', evidence_sha256:hash, items,
    semantic_max:6, semantic_points:complete ? Object.values(items).reduce((n,i)=>n+i.score,0) : null,
    determined_points:Object.values(items).reduce((n,i)=>n+(i.score ?? 0),0), semantic_complete:complete,
    review:review ? {kind:review.kind,reviewer:review.reviewer,reviewed_at:review.reviewed_at,...(review.judge?{judge:review.judge}:{})} : null,
    independent_review_attested:review?.kind === 'independent',
    complete:false, full_pass:null,
    limitation:'Evidence-bound semantic annotations are not automatic language evaluation. Review identity and evidence provenance require external verification; author fixtures are not independent review. Overall task scoring still requires the state/transaction verifier and supported runner.'};
}
module.exports = {CRITERIA, material, digest, scoreSemantic};
