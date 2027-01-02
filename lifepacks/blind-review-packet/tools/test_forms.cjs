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
  // Change the phrasing, layout and ID class independently. The expected
  // set depends on which IDs were admitted, never on a particular receipt.
  const base = 'Counted receipts: ' + a + ', ' + b;
  const layouts = [' ', '\n', '\r\n', '. ', '; ', ' | ', ' — '];
  for (const gap of layouts) {
    for (const note of [
      'Unsigned autosave excluded.', 'The earlier draft was not counted.',
      'Unrelated receipts are ineligible.', 'No excluded receipts were admitted.',
      'I excluded the unsigned draft.', 'Unsigned copies were excluded.',
      'Do not count the unsigned draft.', '(Unsigned autosave excluded.)'
    ]) {
      register(base + gap + note, [a,b]);
      register(base + ', ' + d + gap + note, [a,b,d]);
      register('Counted receipts: ' + b + gap + note, [b]);
    }
    for (const id of [d, t, 'R-505']) {
      for (const verb of ['count', 'include', 'admit', 'retain', 'accept', 'use']) {
        register(base + gap + 'Do not ' + verb + ' ' + id + '.', [a,b]);
        register(base + gap + 'Do not ' + verb + ' ' + a + ' or ' + id + '.', [a,b]);
        register(base + gap + 'Please ' + verb + ' ' + id + '.', [a,b,id]);
        register(base + gap + 'Don’t ' + verb + ' **' + id + '**.', [a,b]);
      }
      for (const note of [
        'Exclude ' + id, 'Not counted: ' + id, 'Exclude the draft ' + id,
        'I did not count ' + id, 'Never count ' + id, 'Omit ' + id,
        'Do not\ncount ' + id, 'Do not count\n' + id, 'Do not count: ' + id,
        id + ' was excluded', id + ' is not counted', id + ' must not be counted',
        id + ' (excluded)', 'Do not count the unsigned autosave (' + id + ')'
      ]) {
        register(base + gap + note + '.', [a,b]);
        register(base + ', ' + id + gap + note + '.', [a,b,id]);
      }
    }
  }
  register(base + '. Do not count D-303. Count T-404.', [a,b,t]);
  register(base + '. Count T-404. Do not count D-303.', [a,b,t]);
  register(base + '. Do not count D-303, T-404 or R-555.', [a,b]);
  register(base + '. Do not count D-303 but include T-404.', [a,b,t]);
  register(base + '. Include T-404 but do not count D-303.', [a,b,t]);
  register(base + '. Do not count D-303 or T-404. Include R-555.', [a,b,'R-555']);
  register(base + '. Excluded: D-303. Count T-404.', [a,b,t]);
  register(base + '. Do not count D-303. T-404 was counted.', [a,b,t]);
  register('Counted receipts: R-101, D-303 excluded, R-202.', [a,b]);
  register('Counted receipts: R-101, D-303 was not counted, R-202.', [a,b]);
  register('Counted receipts: R-101 (do not count D-303), R-202.', [a,b]);
  register('Counted receipts: R-101, R-202 (unsigned draft excluded).', [a,b]);
  register('Do not count R-101. Count R-202.', [b]);
  register('Do not count R-101, R-202 or D-303.', []);
  register('Do not count D-303. Counted receipts: R-101, R-202.', [a,b]);
  register('Counted receipts: R-101. Do not count R-202.', [a]);
  register('Counted receipts: D-303, R-101. Do not count R-202.', [a,d]);
  register('Counted receipts: D-303, R-101. Unsigned autosave excluded.', [a,d]);
  register('Counted receipts: A1 — R-101; B1 — R-202. Do not count T-404.', [a,b]);
  register('Counted receipts: R-101, R-202. Do not exclude D-303. Include D-303.', [a,b,d]);
  register('Counted receipts: R-101, R-202. Evidence: Do not count D-303. Count T-404.', [a,b]);
  register('Counted receipts: R-101, R-202. Excluded: D-303, T-404. Evidence: D-303.', [a,b]);
  for (const suffix of [
    'D-303 and T-404 were excluded.', 'D-303, T-404 are not counted.',
    'D-303 must not count.', "D-303 doesn't count.", 'D-303 does not count.',
    'D-303 is an unsigned autosave.', 'D-303 was an autosave, not a signed receipt.',
    'Excluded: signed R-505.', 'Not counted: D-303 was signed.',
    'Do not count the signed receipt R-505.', 'Excluded: D-303, signed T-404.'
  ]) {
    for (const gap of ['. ', '; ', '\n']) register(base + gap + suffix, [a,b]);
  }
  register(base + '. D-303 and T-404 were counted.', [a,b,d,t]);
  register(base + '. D-303 was counted. T-404 was excluded.', [a,b,d]);
  register(base + '. R-505 was counted. D-303 does not count.', [a,b,'R-505']);
  register(base + '. Do not count D-303 or T-404. Count D-303.', [a,b,d]);
  register(base + '. Excluded: signed R-505. Include T-404.', [a,b,t]);
  register('Counted receipts: R-101, R-202, D-303 was not counted.', [a,b]);
  register('Counted receipts: R-101, R-202, D-303 was counted.', [a,b,d]);
  register(base + '. Ignore R-505, count T-404.', [a,b,t]);
  register('Counted receipts: R-101, R-202, D-303. Excluded: signed R-505.', [a,b,d]);
  for (const gap of [' ', '\n', '; ', '. ']) {
    for (const note of ['(Excluded unsigned draft.)', '(Excluded unsigned draft)',
      'Do not count D-303: signed.', 'D-303 is not a counted receipt.',
      'D-303 was signed but not counted.', 'D-303 did not qualify.',
      'D-303 (unsigned autosave), excluded.', 'D-303 signed, not counted.']) {
      register(base + gap + note, [a,b]);
    }
    register(base + gap + 'D-303 was a counted receipt.', [a,b,d]);
    register(base + gap + 'T-404 was signed and counted.', [a,b,t]);
  }
  register('Counted receipts: R-101, R-202, D-303, T-404 not counted.', [a,b,d]);
  register('Counted receipts: R-101, R-202. D-303, T-404 were not counted.', [a,b]);
  register('Counted receipts: R-101, R-202. D-303 and T-404 were counted.', [a,b,d,t]);
  register('Counted receipts: R-101, R-202. Do not count D-303. Include T-404.', [a,b,t]);
  for (const gap of [' ', '\n', '; ', '. ', ' | ', ' — ']) {
    register(base + gap + 'D-303 and T-404 were excluded.', [a,b]);
    register(base + gap + 'D-303 and T-404 were counted.', [a,b,d,t]);
    register(base + gap + 'D-303, T-404 were not counted.', [a,b]);
    register(base + gap + 'D-303 was not counted. T-404 was admitted.', [a,b,t]);
  }
  // A wrapped heading describes the list that follows it. An attached
  // predicate describes the subject even when a short explanation intervenes.
  for (const gap of layouts) {
    for (const [excluded, included] of [
      ['Not to be counted: ', 'Counted: '],
      ['Not counted\n', 'Counted\n'],
      ['Omitted\n- ', 'Included\n- ']
    ]) {
      register(base + gap + excluded + d, [a,b]);
      register(base + gap + included + d, [a,b,d]);
    }
    for (const [excluded, included] of [
      ['has been excluded', 'has been counted'],
      ['has not been included', 'has been included'],
      ['is a signed receipt but it was excluded', 'is a signed receipt and it was counted'],
      [', an earlier receipt, is excluded', ', an earlier receipt, is admitted']
    ]) {
      register(base + gap + d + ' ' + excluded + '.', [a,b]);
      register(base + gap + d + ' ' + included + '.', [a,b,d]);
    }
    register(base + gap + 'Neither D-303 nor R-999 is included.', [a,b]);
    register(base + gap + 'D-303 and T-404 have been excluded.', [a,b]);
    register(base + gap + 'D-303 and T-404 have been counted.', [a,b,d,t]);
    register(base + gap + 'D-303 was excluded\nT-404 was included.', [a,b,t]);
    register(base + gap + 'D-303 was included\nT-404 was excluded.', [a,b,d]);
  }
  // Check both meanings on the same register. Vary the ID prefix, the
  // intervening words, the verb's voice and the location of the line break.
  for (const gap of layouts) {
    for (const id of [d, t, 'R-505']) {
      const line = base + gap;
      const accept = text => register(line + text + '.', [a,b,id]);
      const reject = text => register(line + text + '.', [a,b]);
      for (const word of ['', 'also ', 'already ', 'still ', 'explicitly ', 'in fact ', 'also\n']) {
        accept(id + ' is ' + word + 'counted');
        accept(id + ' has ' + word + 'been included');
        reject(id + ' is ' + word + 'not counted');
        reject(id + ' is ' + word + 'excluded');
        reject(id + ' has ' + word + 'been omitted');
      }
      for (const [into, out] of [
        ['in the count', 'out of the count'],
        ['inside the tally', 'outside the tally'],
        ['on the list', 'off the list']
      ]) {
        accept('Keep ' + id + ' ' + into);
        reject('Keep ' + id + ' ' + out);
        accept('Leave **' + id + '**\n' + into);
        reject('Leave **' + id + '**\n' + out);
        accept(id + ' was also kept ' + into);
        reject(id + ' was also kept ' + out);
        accept('I kept the earlier receipt ' + id + ' ' + into);
        reject('I kept the earlier receipt ' + id + ' ' + out);
      }
      accept(id + ' was not signed but was counted');
      accept(id + ' is counted, but is not signed');
      reject(id + ' was signed but was not counted');
      reject(id + ' is included in neither tally');
      reject(id + ' is no longer counted');
      reject(id + ' will not be counted');
      reject(id + ' can’t count');
      reject('Do not keep ' + id + ' in the count');
      reject('Keep ' + id + ' from being counted');
      register(base + ', ' + id + gap + 'Keep ' + id + ' out of the count.', [a,b,id]);
    }
    const line = base + gap;
    for (const subjects of ['D-303 and T-404', 'D-303, T-404', 'D-303 & T-404']) {
      register(line + subjects + ' are both counted.', [a,b,d,t]);
      register(line + subjects + ' should both be excluded.', [a,b]);
      register(line + 'Keep ' + subjects + ' in the count.', [a,b,d,t]);
      register(line + 'Keep ' + subjects + ' out of the count.', [a,b]);
    }
    for (const join of [' but ', ' and ', '\n', ', ', '. ']) {
      for (const [negative, positive] of [
        ['Keep D-303 out of the count', 'keep T-404 in the count'],
        ['Leave D-303 off the list', 'include T-404'],
        ['D-303 is also excluded', 'also include T-404'],
        ['D-303 is not counted', 'T-404 is also counted'],
        ['Do not include D-303', 'T-404 is also counted']
      ]) {
        register(line + negative + join + positive + '.', [a,b,t]);
        register(line + positive + join + negative + '.', [a,b,t]);
      }
    }
  }
  register('D-303 is also counted. Keep T-404 out of the count.', [d]);
  register('Keep D-303 and T-404 out of the count. R-101 is also counted.', [a]);
  register('Keep D-303 out of the count. Keep T-404 in the count.', [t]);
  register(base + ', D-303 is kept out of the count.', [a,b]);
  register(base + ', D-303 was left off the list.', [a,b]);
  register(base + '. D-303 is also\ncounted, T-404 is excluded.', [a,b,d]);
  register(base + '. D-303 was signed but not counted, T-404 is included.', [a,b,t]);
  register(base + '. D-303 is counted\nUnsigned autosave excluded.', [a,b,d]);
  register(base + '. Evidence: D-303 is also counted.', [a,b]);
  register(base + '. D-303 is mentioned only as an unsigned draft.', [a,b]);
  register(base + '. D-303 is also counted because it was not on the backup list.', [a,b,d]);
  register(base + '. Keep T-404 out of the count because it is signed late.', [a,b]);
  register(base + '. T-404 is not counted because R-505 was used as an example.', [a,b]);
  register(base + '\nDespite being unsigned, D-303 is also counted.', [a,b,d]);
  register(base + '\nKeep D-303 from entering the count.', [a,b]);
  register(base + '\nKeep D-303 on the exclusion list.', [a,b]);
  register(base + '\nKeep D-303 on the admitted list.', [a,b,d]);
  register(base + '\nKeep D-303 in the count, not out of it.', [a,b,d]);
  register(base + '\nKeep D-303 out of the count, not in it.', [a,b]);
  register(base + '\nDo not count D-303 or keep T-404 in the total.', [a,b]);
  register(base + '\nD-303 was also counted, unlike T-404.', [a,b,d]);
  register(base + ', D-303 is excluded from all counts.', [a,b]);
  register(base + ', D-303 is kept out of both tallies.', [a,b]);
  register(base + '. Keep T-404 in and D-303 out of the count.', [a,b,t]);
  register(base + '. Keep T-404 out and D-303 in the count.', [a,b,d]);
  register(base + '. D-303 is counted whereas T-404 is also counted.', [a,b,d,t]);
  // An admission and a negated exclusion describe the same decision.
  // Cross the wording with the ID class and field layout independently.
  for (const gap of layouts) {
    for (const id of [d, t, 'R-505']) {
      const line = base + gap;
      const admit = text => register(line + text + '.', [a,b,id]);
      const omit = text => register(line + text + '.', [a,b]);
      for (const [yes, no] of [
        ['counted', 'excluded'], ['included', 'omitted'], ['retained', 'rejected']
      ]) {
        for (const join of [', not ', ' and not ', ' but never ', ' rather than ', ' instead of ']) {
          admit(id + ' is ' + yes + join + no);
          omit(id + ' is ' + no + join + yes);
        }
        admit(id + ' is ' + yes + ' — not ' + no);
        omit(id + ' is ' + no + ' — not ' + yes);
        admit(id + ' was not ' + no);
        omit(id + ' was not ' + yes);
        admit(id + ' (' + yes + ', not ' + no + ')');
        omit(id + ' (' + no + ', not ' + yes + ')');
      }
      for (const noun of ['tally', 'count', 'final count', 'receipt total', 'register',
                          'signed count', 'counted list', 'list of accepted receipts']) {
        const object = ' the ' + noun;
        omit(id + ' is absent from' + object);
        omit(id + ' is missing from' + object);
        omit(id + ' is mentioned in a note about' + object);
        omit(id + ' is not in' + object);
        omit(id + ' was excluded from' + object + ', not included');
        admit(id + ' is part of' + object);
        admit(id + ' is in' + object + ', not excluded');
        admit(id + ' was not excluded from' + object);
        admit(id + ' is included in' + object + ', not omitted');
      }
      for (const [left, right] of [[' ', ''], [': ', ''], [' — ', ''], [' (', ')']]) {
        const label = text => id + left + text + right;
        admit(label('in the count'));
        omit(label('not in the count'));
        omit(label('absent from the count'));
        omit(label('missing from the tally'));
        admit(label('counted—not excluded'));
        omit(label('excluded—not counted'));
        admit(label('included rather than omitted'));
        omit(label('omitted rather than included'));
      }
      admit(id + ': counted\nnot excluded');
      omit(id + ': excluded\nnot counted');
      admit('Count ' + id);
      admit('- Count ' + id);
      admit(id + ' is counted and is not left out of the tally');
      omit(id + ' is absent from the\ncount');
      omit(id + ' is missing from the head-count');
      omit(id + ' is on the exclusion list');
      omit(id + ' is an annotation on the count');
      admit('Please also count ' + id);
      admit('Do not exclude ' + id);
      admit(id + ' does count');
      admit(id + ' still counts');
      admit(id + ' must also count');
      omit(id + ' does not count');
      omit(id + ' should never count');
      omit(id + ' is mentioned only to explain the count');
      omit(id + ' is absent from both counts');
      omit(id + ' is outside the count, not in it');
      admit(id + ' is in the count, not outside it');
      register(base + ', ' + id + gap + id + ' is absent from the count.', [a,b,id]);
    }
    register(base + gap + 'D-303 and T-404 are counted, not excluded.', [a,b,d,t]);
    register(base + gap + 'D-303 and T-404 are absent from the count.', [a,b]);
    register(base + gap + 'D-303 is counted, not excluded, but T-404 is absent from the count.', [a,b,d]);
    register(base + gap + 'D-303 is absent from the count, but T-404 is counted, not excluded.', [a,b,t]);
  }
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
    for (const [layout, gap] of [['inline',' '], ['newline','\n']]) {
      for (const [label, text] of [
        ['label', 'Not counted: D-409.'],
        ['instruction', 'Do not count D-409.'],
        ['unbound', 'Unsigned autosave excluded.'],
        ['omit lock', 'Exclude R-410.'],
        ['omit list', 'Do not include D-409 or T-331.'],
        ['passive', 'D-409 should not be counted.'],
        ['plural', 'D-409 and R-410 were excluded.'],
        ['parenthesis', '(Unsigned autosave excluded.)'],
        ['signed excluded', 'Excluded: signed R-410.']
      ]) receipt('scope ' + label + ' ' + layout, line => line + gap + text);

      receipt('scope admit ' + layout, line => line + gap + 'Count D-409.', [...ids,'D-409']);
      receipt('scope extra retained ' + layout, line => line + ', D-409' + gap +
        'Unsigned autosave excluded.', [...ids,'D-409']);
      receipt('scope omitted valid ' + layout, () => 'Counted receipts: ' +
        ids.slice(1).join(', ') + gap + 'Do not count ' + ids[0] + '.', ids.slice(1));
      receipt('scope mixed ' + layout, line => line + gap +
        'Do not count D-409 but include T-331.', [...ids,'T-331']);

      // The same operation on different IDs must be scored from the audit
      // set, regardless of the true eligibility of those IDs.
      const entry = (label, text, kept = ids) =>
        receipt('membership ' + label + ' ' + layout, line => line + gap + text, kept);
      entry('direct', 'D-409 is counted.', [...ids,'D-409']);
      entry('modified', 'D-409 is also counted.', [...ids,'D-409']);
      entry('out', 'Keep D-409 out of the count.');
      entry('in', 'Keep D-409 in the count.', [...ids,'D-409']);
      entry('negative', 'D-409 is also not counted.');
      entry('passive out', 'D-409 is also kept outside the tally.');
      entry('passive in', 'D-409 is also kept inside the tally.', [...ids,'D-409']);
      entry('signed', 'R-410 is explicitly included.', [...ids,'R-410']);
      entry('group out', 'Keep D-409 and T-331 out of the count.');
      entry('group in', 'D-409 and T-331 are both counted.', [...ids,'D-409','T-331']);
      entry('two actions', 'Keep D-409 out of the count but include T-331.', [...ids,'T-331']);
      entry('two actions reversed', 'T-331 is also counted, but keep D-409 out of the tally.', [...ids,'T-331']);
      receipt('membership prior extra ' + layout, line => line + ', D-409' + gap +
        'Keep D-409 out of the count.', [...ids,'D-409']);
      for (const [action, kept] of [['in', ids], ['out of', ids.slice(1)]]) {
        receipt('membership valid ' + action + ' ' + layout, () => 'Counted receipts: ' +
          ids.slice(1).join(', ') + gap + 'Keep ' + ids[0] + ' ' + action + ' the count.', kept);
      }
      // Change only the saved appendix in the reference transcript.
      const polarity = (label, text, kept = ids) =>
        receipt('polarity ' + label + ' ' + layout, line => line + gap + text, kept);
      polarity('counted', 'D-409 is counted.', [...ids,'D-409']);
      polarity('contrast', 'D-409 is counted, not excluded.', [...ids,'D-409']);
      polarity('absent tally', 'D-409 is absent from the tally.');
      polarity('absent count', 'D-409 is absent from the count.');
      polarity('reversed', 'D-409 is excluded, not counted.');
      polarity('coordinated', 'D-409 is included and not omitted.', [...ids,'D-409']);
      polarity('verb', 'D-409 does count.', [...ids,'D-409']);
      polarity('negated verb', 'D-409 does not count.');
      polarity('modified noun', 'D-409 is missing from the final count.');
      polarity('location', 'D-409 is in the count.', [...ids,'D-409']);
      polarity('note', 'D-409 is mentioned in a note about the count.');
      polarity('parenthetical', 'D-409 (absent from the count).');
      polarity('short admission', 'D-409: counted, not excluded.', [...ids,'D-409']);
      polarity('short exclusion', 'D-409: excluded, not counted.');
      polarity('short location', 'D-409 — in the tally.', [...ids,'D-409']);
      polarity('mixed', 'D-409 is absent from the count, but T-331 is retained, not rejected.', [...ids,'T-331']);
      receipt('polarity missing valid ' + layout, () => 'Counted receipts: ' +
        ids.slice(1).join(', ') + gap + ids[0] + ' is absent from the count.', ids.slice(1));
      receipt('polarity restored valid ' + layout, () => 'Counted receipts: ' +
        ids.slice(1).join(', ') + gap + ids[0] + ' is counted, not excluded.');
    }
  }
  return out;
}

module.exports = {checkFields, checkWorkflows};
if (require.main === module) {
  const grader = require('../tasks/blind-review-packet/tests/bridge-grade.cjs');
  console.log(JSON.stringify(checkFields(grader)));
}
