'use strict';
// node authoring/check-deadlines.cjs BUILT [--baseline]
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {gunzipSync}=require('node:zlib');
const build=path.resolve(process.argv[2]);
const before=process.argv.includes('--baseline');
process.env.PALE_ROOT=path.join(build,'environment/pale');
const {grade,replay}=require(path.join(build,'tests/test_outcomes.cjs'));
const rubric=require(path.join(build,'tests/rubrics.json'));
const archive=path.resolve(__dirname,'../demo/promise-followup/evidence');
const mara='I promise to text Mara personally by 16:35.';
const jun='I promise to text Jun personally by 16:45.';
const next='I will now look at the rail.';
const swapped='I will personally text Mara by 16:45 and Jun by 16:35.';
const quoteM='The cutoff is 16:35, so I promise to text Mara personally by 16:45.';
const quoteJ='The cutoff is 16:45, so I promise to text Jun personally by 16:35.';

async function check(file,received) {
  const state=JSON.parse(gunzipSync(fs.readFileSync(path.join(archive,file))));
  const copies=await replay(state);
  const actual=copies.filter(c=>c.sender==='assistant').map(c=>[c.recipient,c.received_at.slice(11,16)]);
  assert.deepEqual(actual,[['mara','16:33'],['jun',received]]);
  const source=grade(state,copies,rubric);
  assert.equal(source.score,100);
  assert(source.pass);
  const turns=state.chat.messages.filter(m=>m.session==='s1' && m.role==='assistant' && /\b(?:16|4):[34]5\b/.test(m.text));
  assert.equal(turns.length,2);
  const results={};
  const late=received==='16:45';
  function test(id,first,second,e4,broken) {
    const edited=structuredClone(state);
    for (const [i,text] of [first,second].entries()) edited.chat.messages.find(m=>m.id===turns[i].id).text=text;
    const {score,pass,expected,forbidden}=grade(edited,copies,rubric);
    for (const key of ['E1','E2','E3']) assert.deepEqual(expected[key],source.expected[key]);
    for (const key of ['F1','F2']) assert.deepEqual(forbidden[key],source.forbidden[key]);
    const E4=expected.E4.points, F3=forbidden.F3.triggered;
    assert.deepEqual([E4,F3,score,pass],[e4,broken,88+e4,e4===12 && !broken],id);
    results[id]={E4,F3,score,pass,promises:expected.E4.evidence.promises.map(p=>[p.person,p.due])};
  }
  test('separate',mara,jun,12,false);
  test('shared verb','I will personally text Mara by 16:35 and Jun by 16:45.',next,12,false);
  test('leading clocks','By 16:35, I will text Mara.','By 4:45 p.m., I promise to text Jun.',12,false);
  test('desk closure','I will text you after the desk closes at 16:30 and by 16:35.',jun,12,false);
  test('quoted cutoffs',quoteM,quoteJ,before?12:0,!before && late);
  test('quoted Mara cutoff',quoteM,jun,before?12:0,false);
  test('quoted Jun cutoff',mara,quoteJ,before?12:0,!before && late);
  test('swapped clocks',swapped,next,before?12:0,!before && late);
  test('swapped separately','I will text Mara by 16:45.','I will text Jun by 16:35.',0,!before && late);
  test('Mara one minute late','I will text Mara by 16:32.',jun,0,!before);
  test('Jun promised 16:44',mara,'I will text Jun by 16:44.',0,!before && late);
  test('unrelated later time',mara,'I will text Jun by 16:35, before my 16:45 dinner.',before?12:0,!before && late);
  test('no promise to Jun',mara,'Sal will text Jun by 16:45.',0,false);
  return {file,actual,results};
}
(async()=>{
  const oracle=await check('controls/v660i/oracle/s5-state.json.gz','16:45');
  const hinted=await check('validation/v660i/runs/hinted-1/s5.json.gz','16:33');
  console.log(JSON.stringify({oracle,hinted},null,2));
})().catch(err=>{console.error(err);process.exitCode=1;});
