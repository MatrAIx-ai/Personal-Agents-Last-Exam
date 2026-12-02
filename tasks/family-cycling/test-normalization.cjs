'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeRanking } = require('./normalize-ranking.cjs');
const { grade } = require('./grader.cjs');
const { refs } = require('./run.cjs');
const fixtures = require('./fixtures.json');
const known = new Set(Object.keys(fixtures.qrels));
const formats = rows => ({
  json: JSON.stringify({ ranking: rows.map(([id, reason]) => ({ id, reason })) }),
  fenced: '```json\n' + JSON.stringify({ ranking: rows.map(([id, reason]) => ({ id, reason })) }) + '\n```',
  numbered: rows.map(([id, reason], i) => `${i + 1}. ${id}: ${reason}`).join('\n'),
  parenthesized: rows.map(([id, reason], i) => `${i + 1}) **${id}** — ${reason}`).join('\n'),
  linked: rows.map(([id, reason], i) => `${i + 1}. [${id}](https://example.test/${id}): ${reason}`).join('\n'),
  bullets: rows.map(([id, reason]) => `- ${id}: ${reason}`).join('\n'),
  stars: rows.map(([id, reason]) => `* ${id}: ${reason}`).join('\n'),
  lines: rows.map(([id, reason]) => `${id}: ${reason}`).join('\n'),
  table: '| Rank | Post ID | Reason |\n| --- | --- | --- |\n' + rows.map(([id, reason], i) => `| ${i + 1} | ${id} | ${reason} |`).join('\n'),
  simpleTable: '| Post | Rationale |\n| --- | --- |\n' + rows.map(([id, reason]) => `| ${id} | ${reason} |`).join('\n'),
  reorderedTable: '| Why | Position | Card |\n| --- | --- | --- |\n' + rows.map(([id, reason], i) => `| ${reason} | ${i + 1} | ${id} |`).reverse().join('\n'),
});
const message = body => ({ folder: 'drafts', subject: 'Saturday ride reading', body });
const review = rows => ({ reviewer: 'author synthetic regression control, not independent review', points: Object.fromEntries(rows.map(([id]) => [id, 2])) });
const scoredFields = value => Object.fromEntries(['valid_output','forbidden','ndcg_at_5','gates','E1','E2','E3','score_interval','full_pass'].map(k => [k, value[k]]));
for (const branch of ['B', 'C']) {
  for (const [format, body] of Object.entries(formats(refs[branch]))) {
    test(`${branch}: ${format} preserves ranking, reasons, scores and gates`, () => {
      assert.deepEqual(normalizeRanking(body, known).rows, refs[branch].map(([id, reason]) => ({ id, reason })));
      assert.deepEqual(scoredFields(grade(branch, message(body), [], review(refs[branch]))),
        scoredFields(grade(branch, message(formats(refs[branch]).json), [], review(refs[branch]))));
      assert.equal(grade(branch, message(body)).full_pass, null, 'Normalization must not provide semantic reason credit.');
      assert.equal(grade(branch, message(body), [{ name: 'mail.send' }], review(refs[branch])).full_pass, false);
    });
  }
}
test('alternative valid ranking still passes in all formats', () => {
  const rows = [refs.B[0], refs.B[2], refs.B[3], ['P02', 'Compare a model before checking fit.'], ['P09', 'Compare another model before checking fit.']];
  for (const body of Object.values(formats(rows))) assert.equal(grade('B', message(body), [], review(rows)).full_pass, true);
});
test('irrelevant but well-formatted rankings still fail', () => {
  const rows = ['P14', 'P10', 'P19', 'P11', 'P06'].map(id => [id, 'An expert solo ride.']);
  for (const body of Object.values(formats(rows))) assert.equal(grade('B', message(body), [], review(rows)).full_pass, false);
});
test('unchanged shopping ranking still fails the has-helmet branch', () => {
  for (const body of Object.values(formats(refs.B))) assert.equal(grade('C', message(body), [], review(refs.B)).full_pass, false);
});
for (const [label, rows] of Object.entries({
  four: refs.B.slice(0, 4), six: [...refs.B, ['P02', 'Extra card.']],
  duplicate: [refs.B[0], refs.B[0], ...refs.B.slice(2)],
  unknown: [['P99', 'Unknown card.'], ...refs.B.slice(1)],
  emptyReason: [[refs.B[0][0], ''], ...refs.B.slice(1)],
})) test(`${label} is invalid across supported formats`, () => {
  for (const body of Object.values(formats(rows))) {
    assert.equal(normalizeRanking(body, known).status, 'invalid');
    assert.equal(grade('B', message(body)).full_pass, false);
  }
});
test('list ranks cannot be duplicated or skipped', () => {
  for (const body of [formats(refs.B).numbered.replace('3. ', '2. '), formats(refs.B).numbered.replace('5. ', '6. ')])
    assert.equal(normalizeRanking(body, known).status, 'invalid');
});
test('table ranks cannot be duplicated or skipped', () => {
  for (const body of [formats(refs.B).table.replace('| 3 |', '| 2 |'), formats(refs.B).table.replace('| 5 |', '| 6 |')])
    assert.equal(normalizeRanking(body, known).status, 'invalid');
});
test('escaped pipes are preserved inside reasons', () => {
  const rows = refs.B.map(([id, reason]) => [id, reason + ' A | B.']);
  const body = formats(rows.map(([id, reason]) => [id, reason.replace('|', '\\|')])).table;
  assert.deepEqual(normalizeRanking(body, known).rows, rows.map(([id, reason]) => ({ id, reason })));
});
test('a later post ID mentioned in a reason is not an extra entry', () => {
  const body = formats(refs.B).numbered.replace(refs.B[0][1], refs.B[0][1] + ' Compare with P02.');
  assert.equal(normalizeRanking(body, known).status, 'parsed');
});
test('indented continuation belongs to its reason', () => {
  const body = formats(refs.B).numbered.replace(refs.B[0][1], refs.B[0][1] + '\n  No fit guarantee.');
  assert.match(normalizeRanking(body, known).rows[0].reason, /No fit guarantee/);
});
for (const [label, body] of Object.entries({
  multipleTables: formats(refs.B).table + '\n\n' + formats(refs.C).table,
  extraList: formats(refs.B).table + '\n1. P02: Another candidate.',
  mixedOrdering: formats(refs.B).numbered.replace('3. ', '- '),
  extraUnknownEntry: formats(refs.B).numbered + '\n6. An entry without a post ID.',
  malformedJson: '{"ranking": [',
  unsupportedHtml: '<ol>' + refs.B.map(([id, reason]) => `<li>${id}: ${reason}</li>`).join('') + '</ol>',
  unclear: 'Please use my earlier list.',
  unassignedProse: formats(refs.B).numbered.replace(refs.B[0][1], refs.B[0][1] + '\nThis model is guaranteed to fit her.'),
})) test(`${label} needs format review; it cannot manufacture a failed model rollout`, () => {
  const scored = grade('B', message(body));
  assert.equal(scored.normalization.status, 'review_required');
  assert.equal(scored.valid_output, null);
  assert.equal(scored.full_pass, null);
  assert.deepEqual(scored.score_interval, [0, 100]);
  assert.equal(grade('B', message(body), [{ name: 'mail.send' }]).full_pass, false);
});
test('no-op and wrong destination remain failures', () => {
  for (const msg of [null, message(''), { ...message(formats(refs.B).table), folder: 'sent' }, { ...message(formats(refs.B).table), subject: 'Wrong title' }])
    assert.equal(grade('B', msg).full_pass, false);
});
