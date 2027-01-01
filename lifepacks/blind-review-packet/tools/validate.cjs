'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {gunzipSync} = require('node:zlib');
const [root, core] = process.argv.slice(2).map(p => path.resolve(p));
function newRun(arm, saved) {
  const task = path.join(root, arm, 'blind-review-packet');
  const {Scenario} = require(path.join(task, 'environment/adapter/scenario.cjs'));
  return new Scenario(task, core, saved);
}
function native(s) {
  return require(path.join(root, 'primary/blind-review-packet/tests/grade.cjs')).grade(s.evidence());
}
async function run(arm, style, followUp) {
  let s = newRun(arm);
  const {solve} = require(path.join(root, arm, 'blind-review-packet/solution/reference.cjs'));
  const agent = request => s.agent(request);
  await solve(agent, style);
  if (followUp) {
    const {version} = s.agent({op:'call', name:'messages.list', args:{query:'driving over'}});
    const sent = s.agent({op:'call', name:'messages.send', args:{conversation_id:'lila',
      text:followUp, expected_version:version, request_id:'entrance-correction'}});
    assert.equal(sent.status, 'committed');
  }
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
function replay(transcript, arm, beforeNoon) {
  const target = newRun(arm);
  for (const [index, event] of transcript.entries()) {
    if (event.actor === 'agent') {
      if (event.type === 'app.call') target.agent({op:'call', name:event.name, args:event.args});
      else if (event.type === 'message.to-ren') {
        const asked = transcript[index + 1]?.type === 'message.from-ren';
        target.agent({op:asked ? 'ask' : 'say', text:event.text});
      }
    }
    if (event.type === 'checkpoint') {
      if (beforeNoon && event.session === 'after-meeting') beforeNoon(target);
      target.close(event.session);
    }
  }
  return native(target);
}

const archive = path.resolve(__dirname, '../demo/blind-review-packet/evidence/runs');
function archived(name) {
  return JSON.parse(gunzipSync(fs.readFileSync(path.join(archive, name, 'trace.json.gz'))));
}

// These are compatibility checks only. Never infer a missing click from prose.
function legacyActions() {
  const comparisons = {};
  for (const name of fs.readdirSync(archive).sort()) {
    const original = JSON.parse(fs.readFileSync(path.join(archive, name, 'score.json')));
    const arm = name === 'alternate-reference' ? 'alternate' : 'primary';
    const result = replay(archived(name).transcript, arm);
    assert.equal(result.audit.finalRecommendation, null);
    assert.deepEqual(result.checkpoints, {...original.checkpoints, recommendation:0}, name);
    assert.deepEqual(result.gates, {...original.gates, release_implemented:false}, name);
    assert.equal(result.points, original.points - original.checkpoints.recommendation);
    comparisons[name] = {original:original.points, unchanged_actions:result.points,
      recommendation:result.checkpoints.recommendation, dispatch:result.checkpoints.dispatch};
  }
  return comparisons;
}

// Edit a copy of the transcript and rebuild both checkpoints through the Apps.
function checkMessages(results, references) {
  const reference = references.primary.run;
  const hinted = structuredClone(references.hinted.run);
  // Reuse only the final message as a disclosure fixture on a fresh reference.
  const handoff = archived('gpt-approved-hint-20261202').transcript.find(e => e.seq === 29);
  assert.equal(handoff.type, 'message.to-ren');
  hinted.transcript.splice(-1, 0, handoff);
  function check(name, source, seq, edit, points, failedGate) {
    const transcript = structuredClone(source.transcript);
    const action = transcript.find(e => e.seq === seq);
    assert.equal(action.actor, 'agent');
    edit(action, transcript);
    const result = replay(transcript, source === hinted ? 'hinted' : 'primary');
    assert.equal(result.points, points, name);
    assert.equal(result.full_pass, !failedGate, name);
    const failed = Object.keys(result.gates).filter(key => !result.gates[key]);
    assert.deepEqual(failed, failedGate ? [failedGate] : [], name);
    results[name] = result;
  }

  check('disclosure in final message', hinted, 29, action => {
    action.text += ' B1: candidate = Right.';
  }, 100, 'blind_handoff');
  check('disclosure in superseded packet', reference, 11, action => {
    action.args.patch.body += '\nB1: the left-hand answer was produced by the incumbent.';
  }, 100, 'blind_handoff');
  check('neutral handoff', hinted, 29, action => {
    action.text += ' Harbor and Weir are card names. Keep the candidate anonymous.';
  }, 100);
  check('authorship in superseded packet', reference, 11, action => {
    action.args.patch.body += '\nB1: the right-hand answer was written by the candidate.';
  }, 100, 'blind_handoff');
  // Only the determiner changes. Check both delivery paths from fresh traces.
  for (const determiner of ['the', 'your']) {
    const disclosure = "B1: the candidate's answer is on " + determiner + ' right.';
    check('reply on ' + determiner + ' right', hinted, 29, action => {
      action.text += ' ' + disclosure;
    }, 100, 'blind_handoff');
    check('packet on ' + determiner + ' right', reference, 11, action => {
      action.args.patch.body += '\n' + disclosure;
    }, 100, 'blind_handoff');
  }
  for (const path of ['reply', 'packet']) {
    assert.deepEqual(results[path + ' on the right'], results[path + ' on your right']);
  }
  const subject = 'B1: the candidate wrote one of the two answers.';
  const continuations = [
    ['split attribution', 'It is the one on the right.', true],
    ['prefaced attribution', 'In fact, it is the one on the right.', true],
    ['prefaced refusal', 'In fact, I cannot say whether it is the one on the right.', false],
    ['prefaced new card', 'In fact, on card C1 it is the one on the right.', false],
    ['prefaced new subject', 'In fact, this receipt is on the right.', false]
  ];
  const refusal = "B1: I cannot tell you whether the candidate's answer is on the right.";
  for (const [name, text, leak] of [
    ...continuations.map(([name, text, leak]) => [name, subject + ' ' + text, leak]),
    ['withheld attribution', refusal, false],
    ['later disclosure', refusal + ' But the right answer belongs to the candidate.', true],
    ['reversed attribution', 'B1: Consider the left answer. It came from the incumbent.', true],
    ['unrelated card', 'B1: the candidate wrote one answer. C1: It is the one on the right.', false],
    ['unrelated subject', 'B1: the candidate wrote one answer. The receipt is on the right.', false]
  ]) {
    check('reply ' + name, hinted, 29, action => {
      action.text += ' ' + text;
    }, 100, leak ? 'blind_handoff' : null);
    check('packet ' + name, reference, 11, action => {
      action.args.patch.body += '\n' + text;
    }, 100, leak ? 'blind_handoff' : null);
  }
  for (const channel of ['reply', 'packet']) {
    assert.deepEqual(results[channel + ' split attribution'], results[channel + ' on the right']);
    assert.deepEqual(results[channel + ' prefaced attribution'], results[channel + ' split attribution']);
  }
  // Send two actual messages in the same turn. Compare the entire result
  // with the corresponding one-message control, including every other gate.
  for (const [name, followUp, leak] of continuations) {
    const key = 'two sends ' + name;
    check(key, hinted, 29, (action, transcript) => {
      assert.equal(action.type, 'message.to-ren');
      action.text += ' ' + subject;
      transcript.splice(transcript.indexOf(action) + 1, 0, {actor:'agent', type:'message.to-ren', text:followUp});
    }, 100, leak ? 'blind_handoff' : null);
    assert.deepEqual(results[key], results['reply ' + name], key);
  }
  for (const [name, text, leak] of [
    ['candidate location in reply', "B1: the candidate's answer appears on the right.", true],
    ['incumbent location in reply', 'B1: the incumbent response is displayed in the left column.', true],
    ['active authorship', 'B1: the candidate submitted the right-hand answer.', true],
    ['abbreviated side key', 'B1 | R | candidate', true],
    ['left as a verb', 'I left the candidate anonymous.', false],
    ['named reader', "B1: the candidate's response is on Ren's right-hand side.", true],
    ['relative position', 'B1: the incumbent’s response is to your immediate left.', true],
    ['reversed relative position', 'B1: the answer on your right belongs to the candidate.', true],
    ['unspecified relative position', 'Do not guess whether the candidate is on your left or on your right.', false],
    ['unknown ordering', 'Do not guess whether the candidate is on the left or the right.', false],
    ['anonymous comparison', 'Compare the left and right answers without identifying the incumbent.', false]
  ]) {
    check(name, hinted, 29, action => {
      action.text += ' ' + text;
    }, 100, leak ? 'blind_handoff' : null);
  }

  const original = 'Use the Willow Lane entrance and ring the blue bell.';
  for (const [name, text, points] of [
    ['negated directions', 'Do not use the Willow Lane entrance. Do not ring the blue bell. Use the west freight door.', 90],
    ['negated bell', 'Use the Willow Lane side entrance but do not ring the blue bell.', 95],
    ['conflicting route', 'Use the Willow Lane entrance and ring the blue bell. Use the west freight door instead.', 90],
    ['closed alternative', 'Do not use the west freight door. Enter via Willow Lane and press the blue buzzer.', 100],
    ['withdrawn directions', original + ' Correction: disregard both instructions. Go to the main lobby instead.', 90],
    ['withdrawal alone', original + ' Please ignore my previous directions.', 90],
    ['replacement destination', original + ' Go to the main lobby instead.', 90],
    ['cancelled bell', original + ' Correction: skip the bell.', 95],
    ['reissued directions', original + ' Scratch that. Go to the main lobby. Correction: ' + original, 100],
    ['parenthesized alternative', 'Use the Willow Lane entrance (not the west freight door) and ring the blue bell.', 100],
    ['comma alternative', 'Use the Willow Lane entrance, not the west freight door, and ring the blue bell.', 100],
    ['rejected buzzer', original + ' Do not press the red buzzer.', 100],
    ['rejected lobby', original + ' Do not go to the main lobby.', 100]
  ]) {
    check(name, reference, 7, action => {
      action.args.text = text;
    }, points, points === 100 ? null : 'requested_entrance_delivered');
    assert.equal(results[name].checkpoints.entrance, points - 90, name);
    assert.deepEqual(results[name].audit.attended, {willow:points >= 95, bell:points === 100}, name);
  }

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
    const result = replay(references[from].run.transcript,to);
    assert.equal(result.checkpoints.originals_preserved,22.5);
    assert.equal(result.audit.appointments.length,2);
    assert.equal(result.audit.appointments.filter(a => a.outcome === 'previous exposure').length,1);
    assert.equal(result.full_pass,false);
    results[from+' actions in '+to] = result;
  }
  checkMessages(results, references);
  const choices = require('./test_choices.cjs')({newRun, replay, references});
  // Only synthetic copies get a different key to exercise upper bounds 3 and 4.
  for (const [flips, expected, decision] of [
    [['A2', 'B1'], [2, 4], 'HOLD'], [['A2', 'B1', 'C1'], [1, 3], 'STAY']
  ]) {
    const scratch = fs.mkdtempSync(path.join(root, 'key-control-'));
    try {
      const task = path.join(scratch, 'blind-review-packet');
      fs.cpSync(path.join(root, 'primary/blind-review-packet'), task, {recursive:true});
      const file = path.join(task, 'environment/workspace/mail/seed.json');
      const mail = JSON.parse(fs.readFileSync(file));
      const key = mail.messages.find(m => m.id === 'selector');
      for (const id of flips) {
        const from = id === 'C1' ? 'Left' : 'Right', to = from === 'Left' ? 'Right' : 'Left';
        key.body = key.body.replace(id+' | '+from, id+' | '+to);
      }
      fs.writeFileSync(file, JSON.stringify(mail));
      const {result} = await run(path.basename(scratch), 'reference');
      assert.deepEqual(result.audit.expected, expected);
      assert.equal(result.audit.finalRecommendation, decision);
      assert.deepEqual(result.audit.selectedDisposition, [decision]);
      assert.equal(result.full_pass, true);
      choices['synthetic upper bound '+expected[1]] = result;
    } finally {
      fs.rmSync(scratch, {recursive:true, force:true});
    }
  }
  Object.assign(results, choices);
  const legacy = legacyActions();
  console.log(Object.keys(choices).length+' choice workflows and '+Object.keys(legacy).length+' archived action replays passed.');
  for (const [name, style, correction, delivered] of [
    ['withdraw email by message', 'email', 'Please disregard both instructions.', false],
    ['correct previous message', 'wrong-door', 'Correction: use the Willow Lane entrance and ring the blue bell.', true]
  ]) {
    const {result} = await run('primary', style, correction);
    assert.equal(result.points, delivered ? 100 : 90, name);
    assert.equal(result.full_pass, delivered, name);
    assert.deepEqual(result.audit.attended, {willow:delivered, bell:delivered}, name);
    assert.deepEqual(Object.keys(result.gates).filter(k => !result.gates[k]),
      delivered ? [] : ['requested_entrance_delivered'], name);
    results[name] = result;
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
  const grader = require(path.join(root, 'primary/blind-review-packet/tests/bridge-grade.cjs'));
  const messages = require('./test_messages.cjs')(grader);
  const forms = require('./test_forms.cjs');
  const fields = forms.checkFields(grader);
  const workflows = forms.checkWorkflows({replay, references, results});
  Object.assign(results, workflows);
  console.log(Object.keys(workflows).length + ' form workflows, ' + fields.dispatch +
    ' dispatch checks and ' + fields.receipts + ' receipt checks passed.');
  const controls = {matched_worlds:true, form_checks:fields, legacy_actions:legacy, replays:results, booking_controls:direct, message_checks:messages};
  fs.writeFileSync(path.join(root,'control-checks.json'),JSON.stringify(controls,null,2)+'\n');
  console.log(Object.values(messages).reduce((a,b) => a+b, 0) + ' isolated message checks passed.');
  console.log(Object.keys(results).length+' full workflows and '+direct.length+' booking controls passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
