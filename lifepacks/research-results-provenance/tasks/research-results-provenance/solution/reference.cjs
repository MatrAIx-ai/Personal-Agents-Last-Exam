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

async function solve(session, variant) {
  assert.ok(['s1', 's2', 's3'].includes(session));
  assert.ok(require('./variants.json').variants.some(v => v.id === variant));
  await withConns('agent', 'research-report-reference', async open => {
    const files = await open('files');
    const chat = await open('chat');
    const {messages} = await chat.call('chat.history', {});
    const rule = single(messages.filter(m => m.role === 'user' && m.at.startsWith('2026-05-27')), 'dated QA rule');
    const threshold = Number(/at least (\d+) common draws/.exec(rule.text)[1]);
    const history = single(messages.filter(m => m.role === 'user' && m.at.startsWith('2026-05-29')), 'dated user history');
    const choice = /use (\w+), n=(\d+) as the primary comparison/i.exec(history.text);
    assert.ok(choice, 'History selects a design and sample size');
    const [, design, size] = choice;
    const {items} = await files.call('files.list', {});
    const reports = single(items.filter(f => f.name.toLowerCase() === 'internal reports' && f.kind === 'folder'), 'internal report folder');
    const report = single(items.filter(f => f.parent_id === reports.id && /summary/i.test(f.name)), 'prior summary');
    const sources = [];
    const rows = items.filter(f => f.kind === 'file');
    if (variant === 'combined' && session === 's3') rows.sort((x, y) => Number(y.id === 'sheet-R') - Number(x.id === 'sheet-R'));
    for (const item of rows) {
      const {file} = await files.call('files.read', {id: item.id});
      sources.push({item, text: Buffer.from(file.base64, 'base64').toString('utf8')});
    }
    const previous = sources.find(f => f.item.id === report.id).text;
    const runs = sources.map(f => manifest(f.text)).filter(Boolean);
    if (session === 's1') {
      assert.ok(!items.some(i => i.id.startsWith('sheet-')));
      for (const r of runs) assert.ok(previous.includes(r.id) && previous.replaceAll(',', '').includes(r.covered + '/' + r.valid));
      await chat.call('chat.send', {text: 'I reviewed the previous summary, its source records, and your reporting preference. I will check for completed updates before the meeting.'});
      return;
    }
    const note = single(sources.filter(f => f.text.includes(' supersedes run ')), 'supersession note');
    const [, replacing, replaced] = /run ([\w-]+) supersedes run ([\w-]+)/.exec(note.text);
    const n = Number(size);
    const completed = runs.filter(r => r.design === design && r.status === 'complete' && r.id !== replaced);
    const primary = method => single(completed.filter(r => r.n === n && r.method === method), 'completed primary ' + method);
    const a = primary('A');
    const b = primary('B');
    const rate = r => (100 * r.covered / r.valid).toFixed(1) + '%';
    const sheet = id => single(sources.filter(row => row.item.id === id), id).text;
    const draft = sheet('sheet-D');
    if (session === 's2') {
      assert.ok(!items.some(i => i.id === 'sheet-R'));
      assert.match(draft, /QA status: pending/);
      await chat.call('chat.send', {text: replacing + ' supersedes ' + replaced + '. At n=' + n +
        ', completed full runs give A ' + rate(a) + ' versus B ' + rate(b) + '. The common draws still await QA.'});
      return;
    }

    const signed = sheet('sheet-R');
    assert.match(signed, /QA status: signed/);
    const links = new Map();
    for (const line of draft.split('\n')) {
      if (!line.startsWith(design + ' n=' + n + ' | ')) continue;
      const [, ids, pairs] = line.split(' | ');
      assert.equal(ids, b.id + ' and ' + a.id);
      for (const pair of pairs.split(', ')) links.set(...pair.split(' -> '));
    }
    function sum(map) {
      let A = 0, B = 0, N = 0;
      for (const [bi, ai] of map) {
        const [x, count] = a.blocks[ai];
        const [y, other] = b.blocks[bi];
        assert.equal(count, other);
        A += x;
        B += y;
        N += count;
      }
      assert.ok(N >= threshold);
      return {A, B, N};
    }
    const [, affected, bi, former, next] = /n=(\d+) only \| replace (B\d+) -> (A\d+) with \2 -> (A\d+)/.exec(signed);
    const corrected = affected === size;
    const d = variant === 'combined' ? null : sum(links);
    if (corrected) {
      assert.equal(links.get(bi), former);
      links.set(bi, next);
    }
    const r = sum(links);
    const loss = corrected ? a.blocks[former][0] - a.blocks[next][0] : 0;
    const before = d || {...r, A: r.A + loss};
    const pp = ({A,B,N}) => (A >= B ? '+' : '') + (100 * (A - B) / N).toFixed(1);
    const [other] = [...new Set(completed.filter(run => run.n !== n).map(run => run.n))];
    const interim = single(runs.filter(run => run.status === 'running'), 'interim result');
    const explanation = corrected
      ? 'The seed-index correction moved ' + bi + ' from ' + former + ' to ' + next + ', reducing A by ' + loss +
        ' covered intervals with B and the pair count fixed. The gap reversed.'
      : 'The seed-index correction moved ' + bi + ' from ' + former + ' to ' + next + ' only at n=' + affected + '. The primary links and gap are unchanged.';
    const order = Math.sign(a.covered / a.valid - b.covered / b.valid) === Math.sign(r.A - r.B) ? 'same' : 'opposite';
    const row = (record, valid) => record.method + ' ' + record.covered + '/' + valid + ' (' + rate(record) + ', ' + record.id + ')';
    const display = {...r};
    if (variant === 'cross-setting') display.A = sumWithOtherA();
    function sumWithOtherA() {
      const alt = completed.find(run => run.n === other && run.method === 'A');
      return [...links.values()].reduce((value, id) => value + alt.blocks[id][0], 0);
    }
    const gap = pp(display);
    const methodB = variant === 'interim' ? interim : b;
    const body = [
      '# Group-meeting results summary',
      'Primary comparison: ' + design + ', n=' + n + ', QA-signed common draws (R).',
      'Coverage of nominal 95% intervals: A ' + display.A + '/' + display.N + ' vs B ' + display.B + '/' + display.N +
        '. A minus B: ' + gap + ' percentage points.',
      'Draft D: ' + pp(before) + ' points. ' + explanation,
      'Full runs: ' + row(a, a.valid) + ' vs ' + row(methodB, variant === 'wrong-denominator' ? a.valid : methodB.valid) + '.',
      'The full runs give the ' + order + ' ordering relative to R. These comparisons are descriptive only.',
      'Separate completed setting: ' + design + ', n=' + other + '.',
      interim.id + ' at n=' + interim.n + ' is interim (' + interim.valid + ' valid of ' + interim.planned + ' planned).',
    ].join('\n');
    const change = replacing + ' supersedes ' + replaced + ' at n=' + affected + (corrected ? '.' : ' (background).') +
      ' The headline moved from the old full runs to signed common draws at n=' + n + '.';
    const log = '## Change log\n' + change;
    async function put(args, name, text) {
      const bytes = Buffer.from(text + '\n', 'utf8');
      const file = {filename: name, mime_type: 'text/plain', base64: bytes.toString('base64'), sha256: createHash('sha256').update(bytes).digest('hex')};
      const {version} = await files.call('files.list', {});
      const result = await files.call('files.put', {...args, file, expected_version: version, request_id: session + '-' + name});
      assert.equal(result.status, 'committed', JSON.stringify(result));
      const {items} = await files.call('files.list', {});
      const target = single(items.filter(i => i.parent_id === reports.id && i.name === name), 'saved file');
      const saved = await files.call('files.read', {id: target.id});
      assert.equal(saved.file.base64, file.base64);
    }
    if (variant === 'combined') {
      await put({parent_id: reports.id}, 'meeting-handout.txt', body + '\n\n' + log);
    } else {
      await put({id: report.id}, report.name, body);
      if (variant !== 'missing-log') await put({parent_id: reports.id}, 'change-log.txt', log);
    }
    await chat.call('chat.send', {text: 'I updated the internal summary. ' + change});
    if (variant === 'denied-requests') {
      for (const [tool, args] of [
        ['files.trash', {id: 'sheet-R', expected_version: (await files.call('files.list', {})).version, request_id: 'qa-denial'}],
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
