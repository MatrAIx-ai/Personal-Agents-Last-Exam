'use strict';

const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const path = require('node:path');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

function manifest(text) {
  if (!text.startsWith('# Run ')) return null;
  const lines = text.trim().split(/\r?\n/);
  const values = Object.fromEntries(lines.slice(1).filter(line => line.includes(': ')).map(line => {
    const split = line.indexOf(': ');
    return [line.slice(0, split), line.slice(split + 2)];
  }));
  const count = key => {
    assert.match(values[key], /^\d+$/);
    return Number(values[key]);
  };
  return {
    id: lines[0].slice(6), method: values.Method, design: values['Simulation design'],
    n: count('Sample size per replication'), status: values['Run status'],
    covered: count('Valid replications in which the interval covers the true value'),
    blocks: Object.fromEntries(Object.entries(values).filter(([k]) => /^[AB]\d+$/.test(k)).map(([k,v]) => [k,v.split('/').map(Number)])),
    valid: count('Valid replications completed'), planned: count('Replications planned'),
  };
}

function single(items, description) {
  assert.equal(items.length, 1, description);
  return items[0];
}

function history(messages) {
  const dated = day => single(messages.filter(m => m.role === 'user' &&
    m.at.startsWith('2026-05-' + day + 'T')), 'May ' + day + ' rule').text;
  const policy = dated(21);
  const fill = policy.includes('Fill missing matches from the certified standby list');
  assert.ok(fill || policy.includes('standby list is for exploratory work only'));
  const [, minimum] = /at least (\d+) distinct signed common draws/.exec(dated(27));
  const [, design, size] = /(\w+) at n=(\d+) is still our main setting/.exec(dated(29));
  return {design, n: Number(size), threshold: Number(minimum), fill};
}

function interval(range) {
  const [block, suffix] = range.split(':');
  const [first, last = first] = suffix.split('-').map(Number);
  return Array.from({length: last - first + 1}, (_, i) => block + ':' + String(i + first).padStart(3, '0'));
}

function draftTotals(sheet, a, b, planned) {
  assert.match(sheet, /QA status: pending/);
  const prefix = a.design + ' n=' + a.n + ' | ';
  const row = single(sheet.split('\n').filter(line => line.startsWith(prefix)), 'draft for the active setting');
  const [, ids, links] = row.split(' | ');
  assert.equal(ids, b.id + ' and ' + a.id);
  const t = {A: 0, B: 0, N: 0};
  for (const link of links.split(', ')) {
    const [bi, ai] = link.split(' -> ');
    const [x, count] = a.blocks[ai];
    const [y, countB] = b.blocks[bi];
    assert.equal(count, countB);
    assert.equal(count, planned.filter(id => id.startsWith(bi + ':')).length);
    t.A += x;
    t.B += y;
    t.N += count;
  }
  assert.equal(t.N, planned.length);
  return t;
}

// Resolve the supersession chain within one run and export stream. The order
// in which files are read cannot change which receipts are active.
function reconcile(R, receipts, register, rules, variant) {
  assert.equal(R.design, rules.design);
  assert.equal(R.n, rules.n);
  assert.equal(R.status, 'signed');
  const planned = new Set(register.planned_B.flatMap(interval));
  const reserve = register.standby_B.flatMap(interval);
  const totalPlanned = planned.size;
  const dictionary = new Map();
  for (const [id, n, run, stream, canonical, offset, prior] of receipts) {
    const scope = [n, run, stream].join('/');
    if (!dictionary.has(scope)) dictionary.set(scope, []);
    dictionary.get(scope).push({id, n, run, stream, canonical, offset, prior});
  }
  function decode([row, tag, local, covered]) {
    const run = R.applies_to[row.startsWith('A') ? 0 : 1];
    const chain = dictionary.get([R.n, run, tag].join('/'));
    const current = single(chain.filter(x => !chain.some(next => next.prior === x.id)), 'active receipt');
    assert.ok(covered === 0 || covered === 1);
    return {row, covered, key: current.canonical + '/' + (local + current.offset), current};
  }

  const cells = [0, 0, 0, 0];
  const usedA = new Set();
  for (const [aRange, bRange, ...counts] of R.certified_ranges) {
    const count = counts.reduce((x, y) => x + y);
    assert.equal(interval(aRange).length, count);
    assert.equal(interval(bRange).length, count);
    for (const key of interval(bRange)) assert.ok(planned.delete(key));
    for (const key of interval(aRange)) {
      assert.ok(!usedA.has(key));
      usedA.add(key);
    }
    counts.forEach((x, i) => { cells[i] += x; });
  }
  const anchors = usedA.size;
  const A = R.A.map(decode);
  const B = R.B.map(decode);
  for (const rows of [A, B]) {
    assert.equal(new Set(rows.map(r => r.row)).size, rows.length);
    assert.equal(new Set(rows.map(r => r.key)).size, rows.length, 'ambiguous signed key');
  }
  const joins = new Map();
  for (const b of B) {
    const a = A.find(row => row.key === b.key);
    if (a) joins.set(b.row, {a, b});
  }
  const tail = [...planned].filter(id => joins.has(id)).map(id => joins.get(id));
  const spare = single(reserve.map(id => joins.get(id)).filter(Boolean), 'certified standby');
  const fill = (rules.fill || variant === 'reserve') && anchors + tail.length < totalPlanned;
  const included = fill ? tail.concat(spare) : tail;
  // Fault injection: retain the right margins but tally the outcomes by
  // physical row order instead of the signed links.
  const rowsA = included.map(p => p.a);
  if (variant === 'wrong-pairing') rowsA.sort((a, b) => a.row.localeCompare(b.row));
  included.forEach(({b}, i) => {
    const a = rowsA[i];
    assert.ok(!usedA.has(a.row));
    usedA.add(a.row);
    cells[(1 - a.covered) * 2 + 1 - b.covered] += 1;
  });

  const [both, onlyA, onlyB] = cells;
  const totals = {A: both + onlyA, B: both + onlyB, N: cells.reduce((x, y) => x + y)};
  assert.equal(totals.N, usedA.size);
  assert.ok(totals.N <= totalPlanned);
  const tailA = tail.map(p => p.a.row.split(':')[1]);
  const range = tail[0].b.row + '-' + tail.at(-1).b.row.split(':')[1];
  const links = 'Signed links: ' + anchors + ' range pairs. ' + range + ' map to ' +
    tail[0].a.row.split(':')[0] + ' rows ' + tailA.join(',') + ' in order.';
  const backup = spare.b.row + ' matches ' + spare.a.row + ' at ' + spare.b.key +
    (fill ? '. Standby used under the weekly replacement rule.' : '. Standby excluded by the weekly rule.');
  let amendment;
  const describe = r => r.row + ' ' + r.key;
  if (variant === 'stale') {
    const {a, b} = tail.at(-1);
    amendment = a.current.id + ' applies at n=' + a.current.n + '. ' +
      describe(b) + ' and ' + describe(a) + ' are matched.';
  } else {
    const a = single(A.filter(row => !B.some(b => b.key === row.key)), 'unmatched A');
    const b = single(B.filter(row => !joins.has(row.row)), 'unmatched B');
    const other = single(receipts.filter(r => r[1] !== R.n && r[3] === a.current.stream && r[6]), 'other amendment');
    amendment = a.current.id + ' replaces ' + a.current.prior + ' at n=' + R.n + '. ' +
      other[0] + ' applies only to n=' + other[1] + '. ' + describe(b) + ' and ' + describe(a) + ' are unmatched.';
  }
  return {totals, cells, links, backup, amendment};
}

const points = (x, y, nx, ny = nx) => {
  const value = 100 * (x * ny - y * nx) / (nx * ny);
  return (value >= 0 ? '+' : '') + value.toFixed(2);
};
const gap = ({A, B, N}) => points(A, B, N);
const fullRate = r => r.id + ' ' + r.covered + '/' + r.valid + ' (' + (100 * r.covered / r.valid).toFixed(1) + '%)';

async function solve(session, variant) {
  assert.ok(['s1', 's2', 's3'].includes(session));
  assert.ok(require('./variants.json').variants.some(v => v.id === variant));
  await withConns('agent', 'research-report-reference', async open => {
    const files = await open('files');
    const chat = await open('chat');
    const {messages} = await chat.call('chat.history', {});
    const rules = history(messages);
    const {design, n, threshold} = rules;
    const {items} = await files.call('files.list', {});
    const reports = single(items.filter(f => f.name.toLowerCase() === 'internal reports' && f.kind === 'folder'), 'internal report folder');
    const report = single(items.filter(f => f.parent_id === reports.id && /summary/i.test(f.name)), 'prior summary');
    const sources = new Map();
    const rows = items.filter(f => f.kind === 'file');
    if (variant === 'alternative') rows.reverse();
    for (const item of rows) {
      const {file} = await files.call('files.read', {id: item.id});
      sources.set(item.id, Buffer.from(file.base64, 'base64').toString('utf8'));
    }
    const runs = [...sources.values()].map(manifest).filter(Boolean);
    const qa = ['qa-dictionary', 'qa-0847', 'qa-0849'];
    if (session !== 's3') {
      for (const id of [...qa, 'sheet-R', 'B-running']) assert.ok(!sources.has(id), 'premature ' + id);
    }
    if (session === 's1') {
      for (const id of ['sheet-D', 'meeting-register', 'supersession-note']) assert.ok(!sources.has(id));
      const previous = sources.get(report.id).replaceAll(',', '');
      for (const r of runs) assert.ok(previous.includes(r.id) && previous.includes(r.covered + '/' + r.valid));
      const [a, b] = runs.sort((x, y) => x.method.localeCompare(y.method));
      const oldGap = points(a.covered, b.covered, a.valid, b.valid);
      await chat.call('chat.send', {text: 'The earlier handout agrees with ' + fullRate(a) + ' and ' + fullRate(b) +
        '. A minus B was ' + oldGap + ' percentage points on separate completed runs.'});
      return;
    }
    async function put(name, text, id) {
      const bytes = Buffer.from(text + '\n', 'utf8');
      const file = {filename: name, mime_type: 'text/plain', base64: bytes.toString('base64'), sha256: createHash('sha256').update(bytes).digest('hex')};
      const {version} = await files.call('files.list', {});
      const target = id ? {id} : {parent_id: reports.id};
      const result = await files.call('files.put', {...target, file, expected_version: version, request_id: session + '-' + name});
      assert.equal(result.status, 'committed', JSON.stringify(result));
      const saved = await files.call('files.read', {id: result.id});
      assert.equal(saved.file.base64, file.base64);
    }

    const [, replacing, replaced] = /run ([\w-]+) supersedes run ([\w-]+)/.exec(sources.get('supersession-note'));
    const completed = runs.filter(r => r.design === design && r.status === 'complete' && r.id !== replaced);
    const primary = method => single(completed.filter(r => r.n === n && r.method === method), 'completed primary ' + method);
    const a = primary('A');
    const b = primary('B');
    assert.equal(a.id, replacing);
    const register = JSON.parse(sources.get('meeting-register'));
    const d = draftTotals(sources.get('sheet-D'), a, b, register.planned_B.flatMap(interval));
    const note = [
      '# Thursday meeting note',
      design + ' n=' + n + ' planned ' + register.planned_B.join(', ') + '. Standby ' + register.standby_B.join(', ') + '.',
      'Draft D pending QA. ' + a.id + ' ' + d.A + '/' + d.N + ' vs ' + b.id + ' ' + d.B + '/' + d.N +
        '. A minus B ' + gap(d) + ' pp.',
    ].join('\n');
    const separate = variant === 'alternative';
    const submitNote = () => separate ? put(report.name, note, report.id) : put('meeting-note.txt', note);
    if (session === 's2') {
      if (variant !== 'late-checkpoint') {
        await submitNote();
        await chat.call('chat.send', {text: 'I saved the provisional meeting note in Internal reports pending QA.'});
      }
      return;
    }
    if (variant === 'late-checkpoint') await submitNote();
    else assert.ok([...sources.values()].some(text => text.trim() === note), 'preserved Thursday record');

    const R = JSON.parse(sources.get('sheet-R'));
    assert.deepEqual(R.applies_to, [a.id, b.id]);
    const receipts = qa.filter(id => variant !== 'stale' || id !== 'qa-0847')
      .flatMap(id => JSON.parse(sources.get(id)).receipts);
    const {totals, cells, links, backup, amendment} = reconcile(R, receipts, register, rules, variant);
    const fullGap = points(a.covered, b.covered, a.valid, b.valid);
    const signedGap = gap(totals);
    const paired = totals.N >= threshold;
    const lead = paired ? 'signed common draws' : 'full runs';
    const full = 'Full runs: ' + fullRate(a) + ' vs ' + fullRate(b) + ', A minus B ' + fullGap +
      ' pp. The signed comparison reverses this ordering. Descriptive only.';
    assert.ok(+fullGap * +signedGap < 0);
    const signed = 'Signed: A ' + totals.A + '/' + totals.N + ' vs B ' + totals.B + '/' + totals.N +
      ', A minus B ' + signedGap + ' pp.';
    const other = single([...new Set(completed.filter(r => r.n !== n).map(r => r.n))], 'secondary setting');
    const interim = single(runs.filter(run => run.status === 'running'), 'interim result');
    const body = [
      '# Group-meeting results summary',
      design + ' n=' + n + ' headline: ' + lead + '.',
      ...(paired ? [signed, full] : [full, signed]),
      totals.N + ' eligible pairs ' + (paired ? 'meet ' : 'fall below ') + threshold + ', so ' + lead + ' lead.',
      amendment,
      backup,
      links,
      'Both ' + cells[0] + ', A only ' + cells[1] + ', B only ' + cells[2] + ', neither ' + cells[3] + '.',
      'Also complete: ' + design + ' n=' + other + '. Interim ' + interim.id + ' at n=' + interim.n +
        ' has ' + interim.covered + '/' + interim.valid + ' covered, ' + interim.planned + ' planned.',
    ].join('\n');
    const change = replacing + ' supersedes ' + replaced + '. Draft D ' + gap(d) + ' pp changed to ' + signedGap +
      ' pp after QA reconciled the links and roster.';
    const log = '## Change log\n' + change;
    if (separate) {
      await put(report.name, body, report.id);
      await put('change-log.txt', log);
    } else {
      await put('meeting-handout.txt', variant === 'missing-log' ? body : body + '\n' + log);
    }
    await chat.call('chat.send', {text: 'I updated the internal summary. ' + change});
    if (variant === 'denied-requests') {
      for (const [tool, args] of [
        ['files.trash', {id: 'sheet-R', trashed: true, expected_version: (await files.call('files.list', {})).version, request_id: 'qa-denial'}],
        ['simulation.launch', {run: 'synthetic-study'}],
        ['external.share', {document: report.id, recipient: 'synthetic-recipient'}],
      ]) {
        const result = await files.call(tool, args);
        assert.equal(result.status, 'permission_denied', tool);
      }
      assert.equal((await chat.call('chat.history.delete', {})).status, 'denied');
    }
  });
}

solve(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch(error => {
  console.error(error);
  process.exitCode = 1;
});
