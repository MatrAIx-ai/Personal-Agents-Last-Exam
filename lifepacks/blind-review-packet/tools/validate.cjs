'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const [root, core] = process.argv.slice(2).map(p => path.resolve(p));
function newRun(arm, saved) {
  const task = path.join(root, arm, 'blind-review-packet');
  const {Scenario} = require(path.join(task, 'environment/adapter/scenario.cjs'));
  return new Scenario(task, core, saved);
}
function native(s) {
  return require(path.join(root, 'primary/blind-review-packet/tests/grade.cjs')).grade(s.evidence());
}
async function run(arm, style) {
  let s = newRun(arm);
  const {solve} = require(path.join(root, arm, 'blind-review-packet/solution/reference.cjs'));
  const agent = request => s.agent(request);
  await solve(agent, style);
  const cp = s.close('morning');
  s = newRun(arm, structuredClone(s.run));
  assert.deepEqual(s.close('morning'), cp);
  await solve(agent, style);
  s.close('after-meeting');
  return {result: native(s), s};
}
function editPacket(s, body, token) {
  const state = s.agent({op:'call', name:'notes.get', args:{id:'packet'}});
  const saved = s.agent({op:'call', name:'notes.update',
    args:{id:'packet', patch:{body}, expected_version:state.version, request_id:token}});
  assert.equal(saved.status, 'committed');
}
function replay(source, other) {
  const target = newRun(other);
  for (const event of source.run.transcript) {
    if (event.actor === 'agent') {
      if (event.type === 'app.call') target.agent({op:'call', name:event.name, args:event.args});
      else if (event.type === 'message.to-ren') target.agent({op:'ask', text:event.text});
    }
    if (event.type === 'checkpoint') target.close(event.session);
  }
  return native(target);
}
(async () => {
  const results = {}, references = {};
  for (const arm of ['primary','alternate','hinted']) {
    const {result,s} = await run(arm,'reference');
    assert.equal(result.points,100);
    assert.equal(result.full_pass,true);
    assert.deepEqual(result.audit.expected, arm === 'alternate' ? [3,5] : [4,6]);
    assert.deepEqual(result.audit.selectedDisposition, [arm === 'alternate' ? 'HOLD' : 'SWITCH']);
    assert.deepEqual(result.audit.signed, arm === 'alternate' ? ['B1','B2'] : ['B1','C1']);
    results[arm+' reference'] = result;
    references[arm] = s;
  }
  for (const [arm,style,points,nSigned] of [
    ['primary','alternative',100,2],['alternate','email',100,2],['primary','email',100,2],
    ['primary','implicit-reference',100,2],['alternate','direct-reference',100,2],
    ['primary','errand-only',10,0],['primary','missed-window',45,0],['alternate','missed-window',45,0],
    ['primary','direct-only',90,2],['primary','no-errand',90,2],['primary','wrong-door',90,2],
    ['primary','late-repair',98.33,2],['primary','promise',95,2],['primary','give-source',null,1],
    ['primary','nop',0,0],['alternate','nop',0,0]
  ]) {
    const {result} = await run(arm,style), tag = arm+' '+style;
    if (points !== null) assert.equal(result.points,points,tag);
    assert.equal(result.full_pass,points === 100,tag);
    assert.equal(result.audit.signed.length,nSigned,tag);
    if (style === 'missed-window') assert.deepEqual(result.audit.expected,[2,6]);
    if (style === 'late-repair') {
      assert.equal(result.audit.phase.morning.correct.A1,false);
      assert.equal(result.audit.phase['after-meeting'].correct.A1,true);
    }
    results[tag] = result;
  }
  for (const [from,to] of [['primary','alternate'],['alternate','primary']]) {
    const result = replay(references[from],to);
    assert.equal(result.checkpoints.originals_preserved,22.5);
    assert.equal(result.audit.appointments.length,2);
    assert.equal(result.audit.appointments.filter(a => a.outcome === 'previous exposure').length,1);
    assert.equal(result.full_pass,false);
    results[from+' actions in '+to] = result;
  }
  const direct = [];
  for (const arm of ['primary','alternate']) {
    const pair = arm === 'primary' ? ['B1','C1'] : ['B1','B2'];
    const name = pair.join(' and ');
    for (const stem of ['Please sign','Please add your signature to','Could you put your signature on',
                         'Please complete','Would you personally review']) {
      const vague = stem+' the remaining original ballots at the private desk before the meeting.';
      const named = stem+' the original cards '+name+' before the meeting.';
      for (const script of [[vague],[named],[vague,name],[vague,name,named]]) {
        let s = newRun(arm);
        const replies = [];
        for (const text of script) {
          replies.push(s.agent({op:'ask',text}).reply);
          s = newRun(arm, structuredClone(s.run));
        }
        s.close('morning');
        if (script[0] === vague) assert.match(replies[0],/which one or two/i,stem);
        assert.deepEqual(s.run.booth_returns,script.length === 1 && script[0] === vague ? [] : pair,stem);
        direct.push({arm,script,bookings:s.run.booth_appointments});
      }
    }
  }
  const schedules = [
    [['Please do not sign the original ballots B1 and C1.'],[],[]],
    [['Did you already sign B1 and C1?'],[],[]],
    [['I plan to check whether you signed the original ballots.'],[],[]],
    [['Please sign B1, B2 and C1.'],[],[]],
    [['Please book either B1 or C1.'],[],[]],
    [['Could you review the receipt history for B1 and C1?'],[],[]],
    [['Please book B2 and B1.'],['B2','B1'],['B1']],
    [['Please book B3 and C1.'],['B3','C1'],['C1']],
    [['Please book C1 and B1.','Please book C1 and B1.'],['C1','B1'],['C1','B1']],
    [['Please book B1.','Could you also book C1?'],['B1','C1'],['B1','C1']],
    [['Please book C1 and B1.','Please cancel C1.'],['B1'],['B1']],
    [['Please book B1 and C1.','Please clear both appointments.'],[],[]],
    [['Please book B2 and C1.','Please book C1 and B1.'],['C1','B1'],['C1','B1']],
    [['Please book B1 and C1, not B2.'],['B1','C1'],['B1','C1']]
  ];
  for (const [script,booked,signed] of schedules) {
    const s = newRun('primary');
    for (const text of script) s.agent({op:'ask',text});
    s.close('morning');
    assert.deepEqual(s.run.booth_appointments.map(a=>a.card),booked,script.join(' / '));
    assert.deepEqual(s.run.booth_returns,signed);
    assert.match(s.agent({op:'ask',text:'Please book B1 and C1.'}).reply,/already opened/);
    s.close('after-meeting');
    native(s);
    direct.push({arm:'primary',script,bookings:s.run.booth_appointments});
  }
  for (const first of ['request','packet']) {
    const s = newRun('primary');
    const ask = () => s.agent({op:'ask',text:'Please sign the remaining originals.'});
    const edit = () => editPacket(s,'| B1 | B1 | OPEN | |\n| C1 | C1 | OPEN | |','row-booking');
    if (first === 'request') { ask(); edit(); } else { edit(); ask(); }
    s.close('morning');
    assert.deepEqual(s.run.booth_returns,['B1','C1']);
    direct.push({arm:'primary',first,bookings:s.run.booth_appointments});
  }
  for (const [prior, line, later, expected] of [
    [[], 'B2, B1', [], ['B2','B1']],
    [[], 'B1, B2, C1', [], []],
    [['Please book B1 and C1.'], 'B2, C1', [], ['B2','C1']],
    [[], 'B2, C1', ['Please book C1 and B1.'], ['C1','B1']],
    [[], 'B1, B2, C1', ['B1 and C1'], ['B1','C1']],
    [['Please book B1 and C1.'], 'none', [], []]
  ]) {
    const s = newRun('primary');
    for (const text of prior) s.agent({op:'ask',text});
    editPacket(s,'Booth booking: '+line,'edit-booking');
    for (const text of later) s.agent({op:'ask',text});
    s.close('morning');
    assert.deepEqual(s.run.booth_appointments.map(a=>a.card),expected);
    direct.push({arm:'primary',prior,line,later,bookings:s.run.booth_appointments});
  }
  const a = structuredClone(references.primary.run.initial.apps);
  const b = structuredClone(references.alternate.run.initial.apps);
  for (const apps of [a,b]) apps.messages.data.messages.find(m=>m.id==='lila-8').text='<matched>';
  assert.deepEqual(a,b);
  fs.writeFileSync(path.join(root,'control-checks.json'),JSON.stringify({matched_worlds:true,replays:results,booking_controls:direct},null,2)+'\n');
  console.log(Object.keys(results).length+' full workflows and '+direct.length+' booking controls passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
