'use strict';
// Reconstruct the winter from the delivered correspondence without importing the generator or solution.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const task = path.join(__dirname, '../tasks/last-front-row-pick');
const base = path.join(task, 'environment/workspace');
const { timezone, simulated_time: cutoff } = require(path.join(base, 'meta.json'));
const rules = require(path.join(task, 'tests/rules.json'));
assert.equal(cutoff, rules.start);
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: timezone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const days = {};
const sources = {};
function records(app, field) {
  const file = app + '/seed.json';
  const bytes = fs.readFileSync(path.join(base, file));
  const rows = JSON.parse(bytes).messages;
  const seen = new Set();
  for (const row of rows) {
    const timestamp = row[field];
    const time = Date.parse(timestamp);
    assert(
      /T.*(Z|[+-]\d\d:\d\d)$/.test(timestamp) && Number.isFinite(time) && time < Date.parse(cutoff),
      row.id + ' missing, invalid or outside history'
    );
    const day = calendar.format(time);
    seen.add(day);
    (days[day] ??= []).push(row.id);
  }
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  sources[file] = {
    field,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    records: rows.length,
    dates: seen.size,
  };
  return rows;
}
const mail = records('mail', 'received_at');
const messages = records('messages', 'sent_at');
const dates = Object.keys(days).sort();
assert.deepEqual([mail.length, messages.length, dates.length], [78, 158, 77]);
const agreement = messages.filter(
  (m) => m.conversation_id === 'conv-pete' && calendar.format(Date.parse(m.sent_at)) === '2026-12-12'
);
assert.equal(agreement.length, 6);
assert(agreement.at(-1).text.includes('You keep it on a draw'));
const card = mail.find((m) => m.subject.includes('last card'));
assert.equal(card.from, rules.recipient);
const names = ['Rook', 'Finch', 'Dipper', 'Robin', 'Wren'];
const bands = 'ABCDEF';
const chances = [...card.body.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
assert.deepEqual(chances, [6, 18, 40, 22, 10, 4]);
const locked = names
  .slice(1)
  .map((name) => bands.indexOf(card.body.match(new RegExp(name + ' ([A-F])\\b'))[1]));
const rows = card.body
  .split('\n')
  .filter((l) => /^\d+ \//.test(l))
  .map((l) => l.split(' / ').slice(1));
assert.equal(rows.length, 11);
const totals = names.map(() => 0);
const missing = [];
for (const [i, row] of rows.entries()) {
  const round = i + 1;
  const result = mail.find((m) => m.subject === 'Front Row | results ' + round);
  const count = Number(result.body.match(/Paid seats (\d+)/)[1]);
  const actual = [40, 60, 80, 100, 120].filter((x) => count >= x).length;
  assert(result.body.includes('band ' + bands[actual] + '.'));
  for (const [j, name] of names.entries()) {
    const [, pick, award] = result.body.match(new RegExp(name + ' (did not enter|[A-F]) \\((\\d)\\)'));
    const absent = pick === 'did not enter';
    const score = absent ? 0 : 5 - Math.abs(actual - bands.indexOf(pick));
    assert.equal(Number(award), score);
    assert.equal(row[j], absent ? '-' : String(score));
    totals[j] += score;
    if (j === 0) {
      const subject = 'ROOK ' + round + ' ' + pick;
      const entry = mail.find(
        (m) => m.subject === subject && m.folder === 'sent' && m.to.includes(card.from)
      );
      const receipt = mail.find((m) => m.subject === 'Receipt | ' + subject && m.from === card.from);
      assert.equal(entry.thread_id, receipt.thread_id);
      assert.equal(entry.sent_at.slice(0, 10), result.received_at.slice(0, 10));
      assert(entry.sent_at < receipt.received_at && receipt.received_at < result.received_at);
    }
  }
  assert(result.body.includes(names.map((n, j) => n + ' ' + totals[j]).join(' / ')));
  if (row[0] === '-' || row[2] === '-') missing.push(round);
}
assert.deepEqual(totals, [46, 45, 39, 34, 35]);
assert(card.body.includes('Total / ' + totals.join(' / ')));
assert.deepEqual(missing, [2, 7]);
const shared = [0, 2].map(
  (j) =>
    totals[j] - missing.reduce((n, r) => n + (rows[r - 1][j] === '-' ? 0 : Number(rows[r - 1][j])), 0)
);
assert.deepEqual(shared, [37, 39]);
const matrix = Array.from(bands, (pick, p) => {
  let cup = 0,
    reversed = 0,
    league = 0,
    ev = 0;
  const wins = [];
  for (const [i, mass] of chances.entries()) {
    const points = [p, ...locked].map((x) => 5 - Math.abs(x - i));
    const final = points.map((x, j) => x + totals[j]);
    const margin = shared[0] + points[0] - shared[1] - points[2];
    if (margin > 0) {
      cup += mass;
      wins.push(bands[i]);
    }
    if (margin >= 0) reversed += mass;
    if (final[0] > Math.max(final[1], final[2]) && final[0] >= Math.max(final[3], final[4]))
      league += mass;
    ev += points[0] * mass;
  }
  return { pick, cup, reversed, league, expectedPoints: ev / 100, wins };
});
for (const [key, best] of Object.entries({
  cup: rules.band,
  reversed: 'D',
  league: 'D',
  expectedPoints: 'C',
})) {
  const max = Math.max(...matrix.map((r) => r[key]));
  assert.deepEqual(
    matrix.filter((r) => r[key] === max).map((r) => r.pick),
    [best]
  );
}
assert.deepEqual(
  matrix.map((r) => r.cup),
  [0, 0, 0, 0, rules.percentage, 4]
);
assert.equal(matrix[3].reversed, 36);
assert.deepEqual(matrix[4].wins, ['E', 'F']);
const report = {
  timezone,
  cutoff,
  sources,
  records: mail.length + messages.length,
  distinctDates: dates.length,
  first: dates[0],
  last: dates.at(-1),
  card: card.id,
  agreement: agreement.map((m) => m.id),
  totals,
  missing,
  shared,
  matrix,
  byDate: Object.fromEntries(dates.map((d) => [d, days[d]])),
};
const json = JSON.stringify(report, null, 2) + '\n';
const output = path.join(__dirname, 'history.json');
if (process.argv.includes('--write')) fs.writeFileSync(output, json);
else
  assert.equal(
    fs.readFileSync(output, 'utf8'),
    json,
    'History report differs. Inspect the changes before regenerating.'
  );
console.log('Verified 55 scores, 36 final scenarios and ' + dates.length + ' dates.');
console.table(matrix);
