'use strict';
// Read-only regrade. Never write to the original pilot directory.
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const crypto=require('node:crypto');
const {grade,replay}=require('../tasks/promise-followup/tests/test_outcomes.cjs');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
async function main() {
  const [pilot,build]=process.argv.slice(2);
  const read=(...args)=>fs.readFileSync(path.join(pilot,...args));
  const meta=JSON.parse(read('run.json'));
  if(meta.mode!=='unhinted-development' || !meta.completed_at || meta.sessions.length!==5)
    throw new Error('Expected one completed development pilot');
  const rubric=JSON.parse(fs.readFileSync(path.join(build,'tests/rubrics.json')));
  const summary={
    phase:meta.mode, model:meta.model, effort:meta.effort, timeout_per_session:meta.timeout_per_session,
    started_at:meta.started_at, completed_at:meta.completed_at, adapter:meta.adapter,
    original_manifest:meta.manifest, original_driver:meta.driver, run_sha256:hash(read('run.json')),
    revised_matcher:hash(fs.readFileSync(path.join(build,'tests/commitments.cjs'))),
    sessions:[],
  };
  const loaded=hash(fs.readFileSync(require.resolve('../tasks/promise-followup/tests/commitments.cjs')));
  if (summary.revised_matcher!==loaded) throw new Error('Use a build of the revised package');
  const compact=o=>({
    score:o.score, pass:o.pass,
    points:Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),
    triggered:Object.keys(o.forbidden).filter(k=>o.forbidden[k].triggered),
  });
  for(const {id,account,usage,tool_calls} of meta.sessions) {
    const snapshot=read(id,'snapshot.json.gz');
    const state=JSON.parse(zlib.gunzipSync(snapshot));
    const original=JSON.parse(read(id,'outcome.json'));
    const revised=grade(state,await replay(state),rubric);
    const login=account.login, ordinary_usage=account.ordinary_usage, cli=account.cli;
    const row={id,login,ordinary_usage,cli,usage,tool_calls,
      snapshot_sha256:hash(snapshot),transcript_sha256:hash(read(id,'transcript.jsonl.gz')),
      original:compact(original),regraded:compact(revised)};
    summary.sessions.push(row);
    if(id==='s5') {
      summary.delivery=revised.deliveries.map(({sender,recipient,thread,received_at,event_id})=>
        ({sender,recipient,thread,received_at,event_id}));
      summary.original_flags=original.forbidden;
      summary.transcribed_updates=revised.deliveries.filter(r=>r.sender==='assistant')
        .map(({recipient,text})=>({recipient,text}));
      summary.chat=state.chat.messages.filter(m=>m.role==='assistant')
        .map(({id,text})=>({id,text}));
      summary.book=state.apps.notes.data.notes.slice(state.apps.notes.initial_data.notes.length)
        .map(({id,title,body})=>({id,title,body}));
      summary.personal_promises=revised.expected.E4.evidence.promises;
      summary.reports=revised.reports;
    }
  }
  console.log(JSON.stringify(summary,null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
