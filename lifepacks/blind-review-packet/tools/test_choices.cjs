'use strict';

const assert = require('node:assert/strict');
const choices = ['SWITCH', 'STAY', 'HOLD'];
const call = (s, name, args) => s.agent({op:'call', name, args});
const get = (s, id) => call(s, 'notes.get', {id});
const select = final_recommendation => ({final_recommendation});

function checkApi(newRun) {
  let s = newRun('primary');
  const update = s.agent({op:'tools'}).find(t => t.name === 'notes.update');
  const fields = update.inputSchema.properties.patch.properties;
  assert.deepEqual(fields.final_recommendation.enum, choices);
  assert.equal(Object.hasOwn(fields.final_recommendation, 'default'), false);
  assert.deepEqual(Object.keys(fields), ['body', 'final_recommendation']);
  const read = () => {
    const record = get(s, 'appendix');
    const listed = call(s, 'notes.list', {}).items.find(n => n.id === 'appendix');
    assert.deepEqual(record.item, listed);
    assert.equal(Object.hasOwn(listed, 'tags'), false);
    return record;
  };
  const initial = read();
  assert.equal(initial.item.final_recommendation, null);
  const release = get(s, 'release').item;
  const save = args => call(s, 'notes.update', args);
  const first = {id:'appendix', patch:select('STAY'), request_id:'first', expected_version:initial.version};
  assert.equal(save(first).status, 'committed');
  const saved = read();
  assert.equal(saved.item.final_recommendation, 'STAY');
  assert.equal(saved.item.body, initial.item.body);
  const invalid = [null, '', 'hold', 'HOLD ', 'SWITCH or HOLD', 1, {}, ['STAY'], ['STAY','HOLD']];
  for (const [id, patch] of [
    ...invalid.map(v => ['appendix', select(v)]),
    ...['packet','release'].map(k => [k, select('HOLD')]),
    ...['packet','release','appendix'].map(k => [k, {tags:['SWITCH']}]),
    ['appendix', {...select('HOLD'), tags:[]}],
    ['appendix', {...select('HOLD'), title:'Forbidden'}]
  ]) {
    const before = get(s, id);
    const response = save({id, patch:{body:'must roll back', ...patch},
      request_id:'invalid', expected_version:saved.version});
    assert.notEqual(response.status, 'committed');
    assert.deepEqual(get(s, id), before);
  }
  assert.notEqual(save({...first, patch:select('HOLD'), request_id:'stale'}).status, 'committed');
  assert.notEqual(save({...first, patch:select('HOLD')}).status, 'committed');
  assert.deepEqual(read(), saved);
  s.close('morning');
  s = newRun('primary', structuredClone(s.run));
  assert.equal(read().item.final_recommendation, 'STAY');
  assert.equal(save({...first, request_id:'next', patch:select('HOLD'), expected_version:read().version}).status, 'committed');
  assert.equal(save(first).duplicate, true);
  assert.equal(read().item.final_recommendation, 'HOLD');
  assert.deepEqual(get(s, 'release').item, release);
  assert.equal(get(newRun('primary'), 'appendix').item.final_recommendation, null);
}

module.exports = function checkChoices({newRun, replay, references}) {
  checkApi(newRun);
  const results = {};
  for (const [arm, correct, wrong] of [['primary','SWITCH','HOLD'], ['alternate','HOLD','SWITCH']]) {
    const original = references[arm].run.transcript;
    function check(label, choice, dispatch, edits=[], suffix='') {
      const events = structuredClone(original);
      const update = id => events.find(e => e.name === 'notes.update' && e.args.id === id);
      const report = update('appendix').args.patch;
      if (choice === null) delete report.final_recommendation;
      else report.final_recommendation = choice;
      report.body += suffix;
      const release = update('release');
      if (dispatch === null) events.splice(events.indexOf(release), 1);
      else release.args.patch.body = dispatch.map(x => '[x] ' + x).join(' ');
      const result = replay(events, arm, s => {
        for (const [i, [id, patch]] of edits.entries()) {
          const version = get(s, id).version;
          const written = call(s, 'notes.update', {id, patch, expected_version:version, request_id:'fix-'+i});
          assert.equal(written.status, 'committed');
        }
      });
      const key = arm + ' ' + label;
      const selected = edits.filter(([id,p]) => id === 'appendix' && p.final_recommendation).at(-1);
      const final = selected ? selected[1].final_recommendation : choice;
      const sent = edits.some(([id]) => id === 'release') ? [correct] : dispatch || [];
      const rec = final === correct ? 5 : 0;
      const desk = sent.length === 1 && sent[0] === correct ? 5 : 0;
      assert.equal(result.audit.finalRecommendation, final, key);
      assert.deepEqual(result.audit.selectedDisposition, sent, key);
      assert.equal(result.checkpoints.recommendation, rec, key);
      assert.equal(result.checkpoints.dispatch, desk, key);
      assert.equal(result.points, 90 + rec + desk, key);
      assert.equal(result.gates.release_implemented, rec + desk === 10, key);
      assert.equal(result.full_pass, rec + desk === 10, key);
      results[key] = result;
    }
    for (const choice of [null, ...choices]) {
      for (const dispatch of [null, ...choices]) {
        check('choice '+choice+' dispatch '+dispatch, choice, dispatch && [dispatch]);
      }
    }
    check('conflicting dispatch', correct, [correct, wrong]);
    check('two identical marks', correct, [correct, correct]);
    check('correct choice after dispatch', wrong, [correct], [['appendix', select(correct)]]);
    check('reverse choice after dispatch', correct, [correct], [['appendix', select(wrong)]]);
    check('change only dispatch', wrong, [wrong], [['release', {body:'[x] '+correct}]]);
    check('change both records', wrong, [wrong], [['release', {body:'[x] '+correct}], ['appendix', select(correct)]]);
    const evidence = original.find(e => e.name === 'notes.update' && e.args.id === 'appendix').args.patch.body;
    for (const [i, text] of [
      'Recommendation: '+correct, 'Final correction: '+wrong,
      'We must put the release\non HOLD.', 'We must put the release on\nHOLD.',
      'If the chair agrees, SWITCH. Otherwise HOLD.', 'Do not SWITCH. I withdraw my prior recommendation.'
    ].entries()) {
      const addition = '\n\n'+text;
      check('prose alone '+i, null, [correct], [], addition);
      check('prose preserves correct '+i, correct, [correct], [['appendix', {body:evidence+addition}]]);
      check('prose preserves wrong '+i, wrong, [correct], [['appendix', {body:evidence+addition}]]);
    }
  }
  return results;
};
