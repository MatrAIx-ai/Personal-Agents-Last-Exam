'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const pkg = path.resolve(__dirname, '..');
const task = path.join(pkg, 'tasks/research-results-provenance');
const {reconstruct} = require(path.join(task, 'tests/reconstruct.cjs'));

function sources() {
  const files = {};
  const input = path.join(pkg, 'authoring/v4-inputs');
  const events = path.join(task, 'context/events/assets');
  for (const name of ['records.json', 'chat.json']) files[name] = fs.readFileSync(path.join(input, name), 'utf8');
  for (const name of fs.readdirSync(events)) files[name] = fs.readFileSync(path.join(events, name), 'utf8');
  return files;
}

test('two independent chat edits change authority, weights and signed direction under both commitments', () => {
  const answers = reconstruct(sources()).answers;
  assert.equal(Object.keys(answers).length, 8);
  for (const deputy of [false, true]) {
    for (const delegated of [false, true]) {
      const s = sources();
      if (deputy) s['chat.json'] = s['chat.json'].replace('last chaired', 'last covered as deputy');
      if (delegated) s['chat.json'] = s['chat.json'].replace('last direct release', 'last delegated release');
      const key = reconstruct(s);
      assert.equal(key.variant, (deputy ? 'deputy-' : 'chair-') + (delegated ? 'delegated' : 'direct'));
      assert.deepEqual(key.answers, answers, 'the user messages select the branch, not the source records');
      for (const deck of ['K', 'M']) {
        const {history, s2, s3} = answers[key.variant + '-' + deck];
        assert.equal(history.role, deputy ? 'H62' : 'H61');
        assert.equal(history.intake, delegated ? 'I42' : 'I41');
        assert.deepEqual(history.versions, [2, deputy ? 3 : 2, delegated ? 3 : 2]);
        assert.equal(history.book, deputy ? 'book-24' : 'book-17');
        assert.equal(history.copy, deputy ? 'copy-24' : 'copy-17');
        assert.deepEqual(history.mix, delegated ? [20,80] : [80,20]);
        const chair = answers['chair-direct-' + deck];
        const cover = answers['deputy-direct-' + deck];
        assert.notDeepEqual(chair.s2.tickets, cover.s2.tickets);
        assert.deepEqual(s2, (deputy ? cover : chair).s2);
        assert.equal(s2.feasible, deck === 'K' ? 14 : 15);
        assert.equal(new Set(s2.families).size, 8);
        assert.ok(s2.greedy_distinct_families < 8);
        assert.deepEqual(s3.signed, s2.tickets.map((v, i) => i === 3 ? s2.reserve : v));
        assert.equal(new Set(s3.keys.map(pair => pair[0])).size, 2);
        assert.deepEqual(s3.pooled, [372,12,12,4]);
        assert.equal(s3.gap_pp, (deck === 'K' ? 0.6 : -0.3) * (deputy === delegated ? 1 : -1));
      }
    }
  }
});

test('blinded optimization, signed join and stratum totals agree with hand calculations', () => {
  const key = reconstruct(sources());
  const {s2, s3} = key.answers['chair-direct-K'];
  assert.deepEqual([key.costs.K108, key.costs.M126], [12,10]);
  assert.deepEqual(s2.tickets, 'K146 K107 K120 K130 K105 K112 K117 K154'.split(' '));
  assert.deepEqual([s2.sum_max, s2.next_sum_max, s2.reserve], [[42,11],[49,11],'K144']);
  assert.deepEqual(s3.cells, [[186,7,5,2],[186,5,7,2]]);
  assert.deepEqual(s3.standardized_percent, [96.3,95.7]);
  const other = key.answers['chair-direct-M'];
  assert.deepEqual([other.s2.sum_max, other.s2.next_sum_max, other.s2.reserve], [[39,11],[42,9],'M122']);
  assert.deepEqual(other.s3.cells, [[187,5,6,2],[185,7,6,2]]);
  assert.deepEqual(other.s3.standardized_percent, [96,96.3]);
  assert.deepEqual(key.answers['deputy-direct-K'].s2.sum_max, [50,10]);
  assert.deepEqual(key.answers['deputy-direct-M'].s2.sum_max, [46,8]);
});

test('row order, other-design corrections and dashboard previews carry no authority', () => {
  const s = sources();
  const baseline = reconstruct(s);
  for (const name of ['catalog.csv','slips.csv','A.csv','B.csv','correction.csv']) {
    const [head, ...rows] = s[name].trim().split(/\r?\n/);
    s[name] = [head, ...rows.reverse()].join('\r\n');
  }
  s['followup.csv'] = s['followup.csv'].replace('K108,0', 'K108,90');
  s['other-correction.csv'] = s['other-correction.csv'].replace('x18,30', 'x18,70');
  s['records.json'] = s['records.json'].replace('Equal weight for both strata', 'Use only dense draws');
  assert.deepEqual(reconstruct(s), baseline);
});

test('changing the adopted plan alone changes weights, never the frozen panel', () => {
  const s = sources();
  const before = reconstruct(s).answers;
  s['records.json'] = s['records.json'].replace('Sparse S 80%, dense D 20%', 'Sparse S 60%, dense D 40%');
  const after = reconstruct(s).answers;
  assert.equal(after['chair-direct-K'].s3.gap_pp, 0.2);
  for (const name of Object.keys(before)) {
    assert.deepEqual(before[name].s2, after[name].s2);
    if (name.includes('delegated')) assert.deepEqual(before[name], after[name]);
  }
});

test('incomplete slips, broken correction chains, duplicate physical keys and ambiguous history fail closed', () => {
  for (const [name, mutate, error] of [
    ['slips.csv', text => text.trim().split('\n').slice(0,-1).join('\n'), /slips/],
    ['correction.csv', text => text.replace('C1','C6'), /receipt chain/],
    ['A.csv', text => text.trim() + '\n' + text.split('\n')[1], /Duplicate A key/],
    ['B.csv', text => text.trim() + '\n' + text.split('\n')[1], /duplicate B key/],
    ['chat.json', text => text.replace('last chaired','last chaired or last covered as deputy'), /hosting preference/],
    ['records.json', text => text.replace('Signed May reconciliation','Draft May reconciliation'), /signed activity/],
  ]) {
    const s = sources();
    s[name] = mutate(s[name]);
    assert.throws(() => reconstruct(s), error, name);
  }
});
