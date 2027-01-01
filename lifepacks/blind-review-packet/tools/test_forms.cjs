'use strict';

const assert = require('node:assert/strict');

function checkFields({includedReceipts, selected}) {
  // Apply the same presentation changes to each position, including the first.
  const labels = ['SWITCH', 'STAY', 'HOLD'];
  const wraps = ['', '*', '**', '_', '__', '***', '\x60', '**\x60', '<strong>', '<em>'];
  const checks = ['[x]', '[X]', '[✓]', '[✔]', '☑', '☑️', '✅'];
  const counts = {dispatch:0, receipts:0};
  function desk(body, expected) {
    assert.deepEqual(selected(body), expected, body);
    counts.dispatch++;
  }
  for (const wrap of wraps) {
    const close = wrap.startsWith('<') ? wrap.replace('<', '</') : [...wrap].reverse().join('');
    const styled = text => wrap + text + close;
    for (const mark of checks) {
      for (const a of labels) {
        const checked = mark + ' ' + styled(a);
        desk('- ' + checked, [a]);
        desk(styled(mark + ' ' + a), [a]);
        desk('| ' + mark + ' | ' + styled(a) + ' |', [a]);
        desk('[ ] ' + styled(a), []);
        desk(styled(a), []);
        for (const b of labels) {
          desk('[x] ' + b + '\n' + checked, [b, a]);
          desk(checked + ' | [x] ' + b, [a, b]);
          desk(checked + '\r\n[ ] ' + b, [a]);
        }
      }
    }
  }
  desk('[ ] SWITCH [x] hold [ ] STAY', ['HOLD']);
  desk('[x] STAY\n- [x]\n  **HOLD**', ['STAY', 'HOLD']);
  desk('1. [x] [SWITCH](#instruction)', ['SWITCH']);
  desk('☐ SWITCH\n[x] **HOLDING**\n[x] STAYED', []);
  desk('I did not mark [x] HOLD.', []);
  desk('[ ] SWITCH\n[ ] STAY\n[ ] HOLD', []);
  desk('[x] SWITCH — keep HOLD available', ['SWITCH']);

  const a = 'R-101', b = 'R-202', d = 'D-303', t = 'T-404';
  function register(body, expected) {
    assert.deepEqual(includedReceipts(body), [...expected].sort(), body);
    counts.receipts++;
  }
  for (const separator of [' ', '. ', '; ', ', ', ' | ', ' — ', '\n', '\r\n', '\n\n']) {
    for (const [head,omit] of [
      ['Counted receipts:', 'Excluded:'],
      ['**Retained receipts:**', '**Not counted:**'],
      ['_Eligible receipt IDs_ |', 'Ineligible receipts |'],
      ['Included receipts —', 'Excluded receipts —']
    ]) {
      const kept = head + ' ' + a + ', ' + b;
      const dropped = omit + ' ' + d + ', ' + t;
      register(kept + separator + dropped, [a,b]);
      register(dropped + separator + kept, [a,b]);
      register(kept + ', ' + d + separator + omit + ' ' + t, [a,b,d]);
      register(kept + separator + 'Evidence: invalid receipt ' + d, [a,b]);
      register(head + ' ' + a + separator + dropped + separator + head + ' ' + b, [a,b]);
      register(omit + ' ' + a + separator + head + ' ' + b, [b]);
    }
  }
  register('Counted receipts:\n- **R-101**\n- \x60R-202\x60\nExcluded:\n- T-404\n- D-303', [a,b]);
  register('Counted receipts: R-101, R-202 (excluding D-303).', [a,b]);
  register('Counted receipts: R-101, R-202; D-303 was not counted.', [a,b]);
  register('Counted receipts: R-101, R-202. D-303 is invalid.', [a,b]);
  register('Counted receipts: R-101, R-202, not D-303.', [a,b]);
  register('Counted receipts: R-101\nR-202\nLower count: 3\nEvidence: R-999 was signed.', [a,b]);
  register('Counted receipts: R-101, T-404. Excluded: D-303.', [a,t]);
  register('Counted receipts: R-101, R-101. Excluded: R-202.', [a]);
  register('Counted receipts:\nLower count: 2\nEvidence: R-101 was signed.', []);
  register('Excluded receipts: R-101, R-202. Not counted: T-404.', []);
  register('I retained R-101 and R-202. Excluded: D-303.', [a,b]);
  register('R-101 and R-202 were counted; D-303 was excluded.', [a,b]);
  register('A signed choice R-101. An autosave D-303.', [a]);
  register('Counted receipts: R-101. Excluded: R-202. Included: T-404.', [a,t]);
  register('Counted receipts: R-101, R-202. Excluded: R-999. Lower count: 2. Evidence: R-888.', [a,b]);
  desk('[ ] HOLD\nI did not mark [x] STAY.', []);
  desk('— [x] **SWITCH**\n[✓] — __STAY__', ['SWITCH','STAY']);
  desk('**[x]** _HOLD_\n[x] <em>STAY</em>', ['HOLD','STAY']);
  desk('[x] **HOLD**\nAdditional selection: [x] SWITCH', ['HOLD','SWITCH']);
  desk('[x] HOLD\n* [x] ~~SWITCH~~', ['HOLD','SWITCH']);
  desk('[x] SWITCH\n\n- [x]\n  __HOLD__', ['SWITCH','HOLD']);
  desk('[X] SWITCH\n[ ] **HOLD**\nSTAY', ['SWITCH']);
  desk('| [x] | **STAY** |\n| [X] | _HOLD_ |', ['STAY','HOLD']);
  register('Counted receipts: R-101, R-202, D-303 excluded.', [a,b]);
  register('Counted receipts: R-101, R-202, D-303 excluded', [a,b]);
  register('Counted receipts: R-101, R-202 (D-303 excluded)', [a,b]);
  register('Counted receipts: R-101, R-202 (not counted D-303)', [a,b]);
  register('Counted receipts: R-101, R-202 Excluded IDs: D-303', [a,b]);
  register('Counted receipts: R-101, R-202 excluded from the tally: D-303', [a,b]);
  register('Counted receipts: R-101, R-202. Exclusions: D-303, T-404', [a,b]);
  register('Counted receipts:\nR-101, R-202\n\nAn earlier lock T-404 and draft D-303 were discussed.', [a,b]);
  register('Counted receipts: R-101, R-202\nExcluded\nD-303', [a,b]);
  register('Counted receipts: R-101, R-202\nEvidence\nD-303', [a,b]);
  register('Counted receipts: R-101, R-202\nEvidence: Signed: T-404', [a,b]);
  register('Counted receipts: R-101, R-202. Evidence: T-404 was not counted.', [a,b]);
  register('Counted receipts: R-101, D-303, R-202. Excluded: D-303.', [a,b,d]);
  register('Counted receipts: R-101, R-202, T-404. Excluded: D-303.', [a,b,t]);
  for (const edge of ['', '|']) {
    const table = lines => lines.map(row => edge + row + edge).join('\n');
    register(table(['Card | Counted receipt', '--- | ---', 'A1 | R-101', 'A2 | R-202']) +
      '\n\nAn autosave D-303 was followed by a signed lock T-404.', [a,b]);
    for (const [left, right, expected] of [
      ['Counted', 'Excluded', [a,b]], ['Excluded', 'Retained', [d,t]],
      ['Not counted', 'Eligible', [d,t]], ['Counted', 'Included', [a,b,d,t]]
    ]) {
      register(table([left + ' receipts | ' + right + ' receipts', ':--- | ---:',
        'R-101 | D-303', 'R-202 | T-404']), expected);
    }
  }
  for (const note of ['excluded: D-303', 'D-303 excluded', 'T-404 not counted', 'not D-303']) {
    register('Counted receipts: R-101 (' + note + '), R-202.', [a,b]);
    register('Counted receipts: R-101 (' + note + '), R-202, R-505.', [a,b,'R-505']);
  }
  register('Counted receipts: R-101, D-303 (excluded), R-202.', [a,b]);
  register('Counted receipts: R-101, R-202, D-303 (excluded).', [a,b]);
  register('Counted receipts: (R-101, R-202; excluded: D-303).', [a,b]);
  register('Counted receipts: R-101 (A2), R-202 (C2).', [a,b]);
  register('Counted receipts:\n- R-101\n\n- R-202\n\nEarlier lock D-303.', [a,b]);
  desk('[x] SWITCH\n[x] “HOLD”', ['SWITCH','HOLD']);
  desk('[x] SWITCH\n[x] (HOLD)', ['SWITCH','HOLD']);
  return counts;
}

function checkWorkflows({replay, references, results}) {
  const out = {};
  for (const [arm, choice, other] of [['primary', 'SWITCH', 'HOLD'], ['alternate', 'HOLD', 'SWITCH']]) {
    const reference = results[arm + ' reference'];
    const ids = reference.audit.desired;
    function check(name, id, edit, marks = [choice], receipts = ids) {
      const events = structuredClone(references[arm].run.transcript);
      const patch = events.find(e => e.name === 'notes.update' && e.args.id === id).args.patch;
      const before = patch.body;
      patch.body = edit(before);
      assert.notEqual(patch.body, before, name);
      const result = replay(events, arm);
      const expected = structuredClone(reference);
      expected.audit.actual = [...receipts].sort();
      expected.audit.selectedDisposition = marks;
      const common = ids.filter(key => receipts.includes(key)).length;
      const union = new Set([...ids, ...receipts]).size;
      expected.checkpoints.admitted_receipts = 5 * common / union;
      expected.gates.eligible_original_receipts = common === union;
      expected.gates.release_implemented = marks.length === 1 && marks[0] === choice;
      expected.checkpoints.dispatch = expected.gates.release_implemented ? 5 : 0;
      expected.points = Math.round((90 + expected.checkpoints.dispatch + expected.checkpoints.admitted_receipts) * 100) / 100;
      expected.normalized = expected.points / 100;
      expected.full_pass = Object.values(expected.gates).every(Boolean);
      const key = arm + ' form ' + name;
      assert.deepEqual(result, expected, key);
      out[key] = result;
    }
    for (const wrap of ['', '**', '_', '\x60']) {
      const label = wrap || 'plain';
      const marked = '[x] ' + wrap + other + wrap;
      check('extra mark ' + label, 'release', body => body.replace('[ ] ' + other, marked), ['SWITCH','HOLD']);
      check('single mark ' + label, 'release', () => '- [X] ' + wrap + choice + wrap, [choice]);
    }
    check('repeat mark', 'release', body => body + '\n[x] **' + choice + '**', [choice,choice]);
    check('adjacent marks', 'release', () => '[x] **' + choice + '** | ☑ _' + other + '_', [choice,other]);
    check('unchecked alternative', 'release', body => body.replace('[ ] ' + other, '[ ] **' + other + '**'));
    check('wrong mark only', 'release', () => '[x] **' + other + '**', [other]);
    check('no mark', 'release', () => '[ ] **' + choice + '**', []);
    function receipt(name, edit, kept) {
      check(name, 'appendix', body => body.replace(/Counted receipts:.*/, edit), [choice], kept);
    }
    for (const [label, sep] of [['inline', ' '], ['newline', '\n'], ['sentence', '. '], ['semicolon', '; '], ['table', ' | ']]) {
      receipt('excluded ' + label, line => line + sep + 'Excluded: D-409.');
      receipt('invalid counted ' + label, line => line + ', D-409' + sep + 'Excluded: T-331.', [...ids,'D-409']);
    }
    receipt('excluded first', line => 'Excluded: D-409, R-410. ' + line);
    receipt('wrapped IDs', () => '**Counted receipts:**\n- ' + ids.join('\n- ') + '\n**Excluded:**\n- D-409');
    receipt('missing eligible', () => 'Counted receipts: ' + ids.slice(1).join(', ') + '. Excluded: ' + ids[0], ids.slice(1));
    receipt('only excluded', () => 'Excluded receipts: ' + ids.join(', '), []);
    for (const left of [true, false]) {
      const pair = (a,b) => '| ' + (left ? a+' | '+b : b+' | '+a) + ' |';
      const columns = [pair('Counted receipts','Excluded receipts'), pair('---','---'),
        pair(ids[0], 'D-409'), pair(ids.slice(1).join(', '), 'R-410')].join('\n');
      const table = columns + '\n\nThe earlier draft D-409 preceded a signed lock R-410.';
      receipt('register column ' + (left ? 'first' : 'last'), () => table);
      receipt('wrong column ' + (left ? 'first' : 'last'), () => table.replace(ids[0], 'T-331'), [...ids.slice(1),'T-331']);
    }
    receipt('parenthetical exclusion', () => 'Counted receipts: ' + ids[0] + ' (excluded: D-409), ' + ids.slice(1).join(', '));
    receipt('parenthetical invalid admission', () => 'Counted receipts: ' + ids[0] + ' (D-409 excluded), ' +
      ids.slice(1).join(', ') + ', T-331.', [...ids,'T-331']);
  }
  return out;
}

module.exports = {checkFields, checkWorkflows};
if (require.main === module) {
  const grader = require('../tasks/blind-review-packet/tests/bridge-grade.cjs');
  console.log(JSON.stringify(checkFields(grader)));
}
