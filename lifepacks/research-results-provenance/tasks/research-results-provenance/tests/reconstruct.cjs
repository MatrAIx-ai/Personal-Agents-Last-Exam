'use strict';

// Independent verifier. The compiler loads the authored Files records here,
// before any assistant can interact with the workspace.
const assert = require('node:assert/strict');
function reconstruct(sources) {
  function run(id, n) {
    const text = sources[id];
    assert.ok(text.startsWith('# Run ' + id + '\n'));
    for (const line of ['Method: ' + id[0], 'Simulation design: S1', 'Sample size per replication: ' + n, 'Run status: complete']) {
      assert.ok(text.split('\n').includes(line), id + ' ' + line);
    }
    const blocks = {};
    let covered = 0, valid = 0;
    for (const [, block, c, v] of text.matchAll(/^([AB]\d+): (\d+)\/(\d+)$/gm)) {
      assert.ok(block.startsWith(id[0]) && !blocks[block] && +c <= +v && +v > 0);
      blocks[block] = {covered: +c, valid: +v};
      covered += +c;
      valid += +v;
    }
    assert.equal(covered, +/^Valid replications in which .*: (\d+)$/m.exec(text)[1]);
    assert.equal(valid, +/^Valid replications completed: (\d+)$/m.exec(text)[1]);
    return {id, covered, valid, blocks};
  }
  const key = {};
  assert.match(sources['sheet-D'], /^QA status: pending$/m);
  for (const [, size, idB, idA, links] of sources['sheet-D'].matchAll(/^S1 n=(\d+) \| ([\w-]+) and ([\w-]+) \| (.+)$/gm)) {
    assert.ok(!key[size]);
    const A = run(idA, size), B = run(idB, size);
    const draft = links.split(', ').map(pair => pair.split(' -> '));
    assert.deepEqual(draft, [['B1','A1'], ['B2','A2']]);
    function pool(pairs) {
      assert.equal(new Set(pairs.map(p => p[0])).size, pairs.length);
      assert.equal(new Set(pairs.map(p => p[1])).size, pairs.length);
      let a = 0, b = 0, total = 0;
      for (const [bi, ai] of pairs) {
        assert.equal(B.blocks[bi].valid, A.blocks[ai].valid);
        a += A.blocks[ai].covered;
        b += B.blocks[bi].covered;
        total += A.blocks[ai].valid;
      }
      assert.ok(total >= 400);
      return {a, b, total, gap: (a - b) * 100 / total};
    }
    key[size] = {A, B, draft: pool(draft)};
  }
  assert.deepEqual(Object.keys(key), ['600', '1000']);
  const {A, B, draft} = key[600];
  const other = key[1000];
  const register = JSON.parse(sources['meeting-register']);
  const {planned_B: planned, standby_B: standby} = register;
  const r = JSON.parse(sources['sheet-R']);
  assert.equal(r.status, 'signed');
  assert.equal(r.design, 'S1');
  assert.equal(r.n, 600);
  assert.deepEqual([register.design, register.n, register.A, register.B], [r.design, r.n, A.id, B.id]);
  assert.deepEqual(r.applies_to, [A.id, B.id]);
  assert.deepEqual(r.other.signed_and_draft, [other.draft.a, other.draft.b, other.draft.total]);
  assert.deepEqual(planned, ['B1:001-120', 'B2:001-280']);
  assert.deepEqual(standby, ['B3:001']);
  assert.deepEqual(r.summary_layout, ['A_range','B_range','both','A_only','B_only','neither']);
  assert.deepEqual(r.rows_layout, ['run_row','export_stream','local_index','covered']);
  assert.deepEqual(r.certified_ranges.map(row => row.slice(0,2)),
    [['A1:001-120','B1:001-120'], ['A3:001-272','B2:001-272']]);
  const cells = [0, 0, 0, 0];
  const sum = values => values.reduce((a,b) => a + b, 0);
  for (const [a, b, ...counts] of r.certified_ranges) {
    assert.equal(counts.length, 4);
    assert.ok(counts.every(v => Number.isInteger(v) && v >= 0));
    assert.equal(sum(counts), Number(a.split('-')[1]));
    assert.equal(sum(counts), Number(b.split('-')[1]));
    counts.forEach((value, j) => cells[j] += value);
  }
  const rangeCount = sum(cells);

  // A later receipt supersedes a predecessor only within the same scope.
  const active = new Map(), seen = new Set();
  for (const file of ['qa-dictionary', 'qa-0847', 'qa-0849']) {
    for (const [id, n, run, tag, stream, offset, previous] of JSON.parse(sources[file]).receipts) {
      const scope = [n, run, tag].join('/');
      assert.ok(!seen.has(id) && Number.isInteger(offset) && /^x\d+$/.test(stream), 'Invalid QA receipt');
      assert.equal(active.get(scope)?.id ?? null, previous, 'Amendment must replace its own active predecessor');
      active.set(scope, {id, stream, offset});
      seen.add(id);
    }
  }
  assert.deepEqual([...seen].sort(), ['C1','C2','C3','C4','C5','C6','C7','C8']);
  assert.equal(active.get('600/A-replacement/m').id, 'C7');
  assert.equal(active.get('1000/A-other/m').id, 'C8');

  // Validate the authored exports against the completed run records. Pair by
  // the resulting canonical key, independently of order and coverage flags.
  function index(side, run, tail, spare) {
    const rows = new Map();
    const expected = Array.from({length: 8}, (_,i) => tail + ':' + (273 + i)).concat(spare);
    assert.deepEqual(r[side].map(x => x[0]).sort(), expected, 'Expected disjoint tail and standby rows');
    for (const [name, tag, local, flag] of r[side]) {
      assert.ok(Number.isInteger(local) && (flag === 0 || flag === 1));
      const {stream, offset} = active.get([r.n, run.id, tag].join('/'));
      const normalized = stream + '/' + (local + offset);
      assert.ok(!rows.has(normalized), 'Ambiguous active draw in ' + run.id);
      rows.set(normalized, {name, flag, normalized});
    }
    const j = side === 'A' ? 3 : 4;
    const [first, second] = r.certified_ranges;
    const tailHits = sum(r[side].filter(row => row[0] !== spare).map(row => row[3]));
    assert.deepEqual(run.blocks[side + '1'], {valid:120, covered:first[2] + first[j]});
    assert.deepEqual(run.blocks[tail], {valid:280, covered:second[2] + second[j] + tailHits});
    return rows;
  }
  const left = index('A', A, 'A3', 'A4:001');
  const right = index('B', B, 'B2', standby[0]);
  const unpaired = (x, y) => [...x.values()].filter(row => !y.has(row.normalized)).map(row => [row.name,row.normalized]);
  const unmatchedA = unpaired(left, right);
  const unmatchedB = unpaired(right, left);
  const matched = [...right.values()].filter(b => left.has(b.normalized)).sort((x,y) => x.name.localeCompare(y.name));
  const pairs = matched.filter(b => !standby.includes(b.name));
  const extra = matched.find(b => b.name === standby[0]);
  assert.ok(extra && pairs.length === 7 && unmatchedA.length === 1 && unmatchedB.length === 1);
  const links = Object.fromEntries(pairs.map(b => [b.name, left.get(b.normalized).name]));
  const reserve = [extra.name, left.get(extra.normalized).name, extra.normalized];
  function solve(replace) {
    const joint = [...cells];
    const reserveUsed = replace && rangeCount + pairs.length < draft.total;
    for (const b of reserveUsed ? [...pairs, extra] : pairs) {
      const a = left.get(b.normalized);
      const cell = a.flag ? (b.flag ? 0 : 1) : (b.flag ? 2 : 3);
      joint[cell]++;
    }
    const total = sum(joint), a = joint[0]+joint[1], b = joint[0]+joint[2];
    const signed = {a, b, total, gap: 100 * (a-b) / total};
    return {A, B, draft, other, planned, standby, unmatchedA, unmatchedB, reserve, links, rangeCount,
      reserveUsed, cells: joint, signed, lead: signed.total >= 400 ? 'common' : 'full'};
  }
  return {original: solve(false), counterfactual: solve(true)};
}

module.exports = {reconstruct};
