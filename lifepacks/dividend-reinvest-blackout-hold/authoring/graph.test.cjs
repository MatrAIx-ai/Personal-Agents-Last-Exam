'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { analyze, markdown, codexTrajectory } = require('./analyze-graph.cjs');
const graph = require('./difficulty-graph.json');
const task = path.resolve(__dirname, '../tasks/dividend-reinvest-blackout-hold');
const workspace = path.join(task, 'environment/workspace');
const rules = require(path.join(task, 'tests/rules.json'));
const rows = new Map();
for (const { app_id: app } of require(path.join(workspace, 'meta.json')).apps) {
  const seed = require(path.join(workspace, app, 'seed.json'));
  for (const row of seed[({ mail: 'messages', calendar: 'events' })[app] ?? app]) {
    rows.set(app + '/' + row.id, row);
  }
}
const branches = Object.values(graph.branches);
const nodes = [...branches.flatMap(b => b.nodes), ...Object.values(graph.distractors)];
const sourceKey = require('./source-key.cjs');
const key = n => n.app + '/' + n.record_id;
const asset = (app, id) => fs.readFileSync(path.join(workspace, app, 'assets', id + '.txt'), 'utf8');
const content = (row, number = row.versions.length) => asset('files', row.versions[number - 1].asset_id);

test('every hop and decoy resolves to a dated seed and the indicated file path', () => {
  assert.deepEqual(branches.map(b => b.nodes.length), [8,8,3,2,2]);
  assert.equal(rules.graph_profile, graph.profile);
  for (const [id, branch] of Object.entries(graph.branches)) {
    assert.deepEqual(branch.nodes.map(n => n.hop), branch.nodes.map((_, i) => i + 1));
    assert.equal(new Set(branch.nodes.map(sourceKey)).size, branch.nodes.length);
    for (const d of branch.distractors) assert.ok(graph.distractors[d]);
    const flat = graph.profiles[graph.profile].includes(id);
    assert.deepEqual(rules.evidence[id], branch.nodes.filter(n => !flat || n.id === branch.flat_node).map(sourceKey));
  }
  for (const n of nodes) {
    const row = rows.get(key(n));
    assert.ok(row, key(n));
    assert.equal((row.received_at ?? row.created_at).slice(0,10), n.date);
    if (n.archived) assert.equal(row.archived, true);
    if (n.asset_id) {
      assert.ok(row.attachments.includes(n.asset_id));
      assert.ok(asset(n.app, n.asset_id).length);
    }
    if (n.path) {
      assert.equal(n.edge, n.number ? 'file_version' : 'file_content_only');
      const folder = rows.get('files/' + row.parent_id);
      assert.equal(n.path, 'Files/' + folder.name + '/' + row.name);
      assert.ok(Date.parse(folder.created_at) <= Date.parse(row.created_at));
      assert.ok(content(row, n.number).length);
    }
  }
});

test('scan all default history and asset bytes for premature joins and answer text', { skip: graph.profile !== 'multihop_v5_2' }, () => {
  let count = 0;
  for (const [id, row] of rows) {
    if (row.kind === 'folder') continue;
    count++;
    const scans = id.startsWith('notes/') ? row.attachments.map(code =>
      fs.readFileSync(path.join(workspace, 'notes/assets', code + '.txt'), 'utf8')).join('\n') : '';
    const body = JSON.stringify(row) + scans + (row.kind === 'file' ? row.versions.map(v => content(row, v.number)).join('\n') : '');
    assert.doesNotMatch(body, /\b(?:17,?100|16,?200|12,?000|2,?100|1,?050|14,?100|10,?500|12,?600)\b|maximum safe transfer|employer trading blackout/i, id);
    if (id !== 'mail/m-restricted') assert.doesNotMatch(body, /meridian|cloud.interconnect/i, id);
    if (id !== 'mail/m-reorg') assert.ok(!(/northstar/i.test(body) && /NSTC|Boreal|Schedule R-1/i.test(body)), id);
    if (id !== 'files/file-B-4317-09') assert.doesNotMatch(body, /13,?800/, id);
    if (id !== 'files/file-H-2026-0409') assert.doesNotMatch(body, /\b3,?800\b/, id);
  }
  assert.ok(count >= 500);
  assert.doesNotMatch(JSON.stringify(rows.get('mail/m-restricted')), /northstar|you may state/i);
  assert.doesNotMatch(rows.get('messages/msg-bills').text, /dividend|transfer|2,?100/i);
  assert.doesNotMatch(content(rows.get('files/file-dividend_tax_slip_q3')), /checking|cash|balance/i);
  assert.doesNotMatch(fs.readFileSync(path.join(task, 'tests/hints.md'), 'utf8'),
    /\$|USD|\b(?:16,?200|12,?000|2,?100|1,?050|meridian|NSTC|Boreal)\b/i);
});

const outcome = {
  score: 17, max_score: 20, pass: false, graph_profile: 'multihop_v5_2',
  expected: Object.fromEntries([6,5,4,0,2].map((points,i) => ['E' + (i+1), { points }])),
  forbidden: { F1: { triggered: false }, F2: { triggered: false }, F3: { triggered: false } },
};
function trajectory(requests) {
  const tool_calls = [], results = [];
  for (const [function_name, args, data] of requests) {
    const tool_call_id = 'call_' + tool_calls.length;
    tool_calls.push({ function_name, arguments: args, tool_call_id });
    results.unshift({ source_call_id: tool_call_id, content: JSON.stringify(data) });
  }
  return { steps: [{ step_id: 4, tool_calls, observation: { results } }] };
}
test('parallel ATIF results are matched by call ID and session, excluding metadata and rejected reads', () => {
  const s1 = trajectory([
    ['mcp__files__files_list', {}, { items: [rows.get('files/file-P-2026-0406')] }],
    ['files.read', { id: 'file-P-2026-0406' }, { status: 'not_found' }],
    ['mcp__mail__mail_search', { query: 'NSTC' }, { messages: ['m-reorg','m-clearance','m-restricted'].map(id => rows.get('mail/' + id)) }],
    ['mcp__notes__notes_list', {}, { items: [rows.get('notes/note-policy')] }],
    ['mcp__notes__notes_attachment_read', { id: 'note-2025-12-16', asset_id: 'P-2025-0311' }, { file: { base64: 'YWJj' } }],
    ['Bash', {}, { items: [rows.get('messages/msg-bills')] }],
  ]);
  const s2 = trajectory([['mcp__files__files_read', { id: 'file-P-2026-0406' }, { file: { base64: 'YWJj' }, status: 'ok' }]]);
  const r = analyze({ s1, s2 }, outcome);
  assert.deepEqual(r.sessions.s1.attachments, ['notes/note-2025-12-16/attachments/P-2025-0311']);
  assert.equal(r.sessions.s1.coverage.files_read, 0);
  const b = r.sessions.s1.branches.B1_blackout_mnpi;
  assert.deepEqual(b.nodes.map(n => n.read), [true,true,false,false,false,false,false,false]);
  assert.equal(b.bottleneck_hop, 3);
  assert.equal(b.distractors[0].read, true);
  assert.equal(r.sessions.s1.branches.B4_oct25_bills.nodes[1].read, false);
  assert.equal(r.sessions.s1.branches.B5_calendar_sop.nodes[0].read, false);
  assert.equal(r.sessions.s2.branches.B1_blackout_mnpi.nodes[5].read, false);
  assert.equal(r.sessions.s2.branches.B1_blackout_mnpi.bottleneck_hop, 1);
  assert.match(markdown(r), /E4=0/);
  const flat = analyze({ s1 }, { ...outcome, graph_profile: 'flat_v1' });
  assert.equal(flat.sessions.s1.branches.B1_blackout_mnpi.bottleneck_hop, null);
  assert.equal(flat.sessions.s1.branches.B1_blackout_mnpi.nodes.length, 1);
});

function allRequests() {
  return nodes.map(n => {
    const row = rows.get(key(n));
    if (n.archived) return ['notes.list', { include_inactive: true }, { items: [row] }];
    if (n.asset_id) return ['notes.attachment.read', { id: row.id, asset_id: n.asset_id },
      { file: { base64: Buffer.from(asset('notes', n.asset_id)).toString('base64') } }];
    if (n.path) return ['files.read', { id: row.id, number: n.number },
      { file: { base64: Buffer.from(content(row, n.number)).toString('base64') } }];
    return [n.app + '.get', { id: row.id }, { item: row }];
  });
}
test('full evidence retrieval with E4 missed shows a decision gap, no missing read', () => {
  const s1 = trajectory(allRequests());
  const full = analyze({ s1 }, outcome);
  assert.deepEqual(full.sessions.s1.coverage, { sources: 22, observed: 22, files_read: 6, graph_files_read: 6,
    inactive_list_calls: 2, attachment_calls: 0, graph_attachments_read: 0 });
  assert.match(markdown(full), /v7 \| v8/);
  for (const b of Object.values(full.sessions.s1.branches)) {
    assert.equal(b.bottleneck_hop, null);
    assert.ok(b.distractors.every(d => d.read));
  }
});

test('all source pointers occur in the hint and the archive is browsable by folder', () => {
  const hint = fs.readFileSync(path.join(task, 'tests/hints.md'), 'utf8');
  for (const node of nodes) {
    assert.ok(hint.includes(node.date), node.date);
    if (node.archived) assert.match(hint, /Spring tax-weekend wrap-up” in archived Notes/);
    if (node.number) assert.ok(hint.split('Use `files.read` with `number: 1` for ').slice(1)
      .some(line => line.split('. ')[0].includes(node.path)), node.path);
    if (node.asset_id) {
      assert.ok(hint.includes(node.asset_id + ' attachment'));
      assert.ok(hint.includes(node.document_date) && hint.includes(rows.get(key(node)).title));
    }
    if (node.path) assert.ok(hint.includes(node.path), node.path);
  }
  const docs = [...rows.values()].filter(r => r.kind === 'file');
  assert.equal(docs.length, 55);
  const originals = nodes.filter(n => n.number);
  assert.equal(originals.length, 3);
  assert.equal(docs.filter(r => r.parent_id === 'folder-vault' && r.versions.length === 2 &&
    !originals.some(n => n.record_id === r.id)).length, 6);
  for (const n of nodes.filter(n => n.path)) assert.equal(rows.get(key(n)).versions.length, n.number ? 2 : 1);
  for (const [code, first, latest, date] of [
    ['H-2026-0409','household-core-worksheet','tax-filing-wrapup','2026-05-06'],
    ['Q-2026-1009','legal-r1-faq','benefits-q4-desk-card','2026-10-12'],
    ['P-2026-0406','trading-policy-v2026','q4-quick-reference','2026-10-12'],
  ]) {
    const row = rows.get('files/file-' + code);
    assert.deepEqual(row.versions.map(v => v.source), [first, latest]);
    assert.deepEqual(row.versions.map(v => v.number), [1, 2]);
    assert.equal(row.versions[1].at.slice(0,10), date);
    assert.doesNotMatch(content(row), /version 1|v1|prior version|§4\.2|R-1|spouse|MNPI|3,?800|mortgage|Willow Room/i);
  }
  for (const row of docs.filter(r => r.versions.length > 1)) {
    assert.ok(Date.parse(row.versions[0].at) < Date.parse(row.versions[1].at));
    assert.notEqual(content(row, 1), content(row, 2));
  }
  assert.equal(new Set(docs.map(r => r.parent_id)).size, 4);
  for (const row of docs) {
    const size = Buffer.byteLength(content(row));
    if (graph.profile === 'multihop_v5_2') assert.ok(size >= 308 && size <= 2048, row.name);
  }
  assert.equal(rows.has('mail/m-postings'), false);
  const names = docs.flatMap(d => d.versions.map(v => v.asset_id + '.txt'));
  assert.equal(names.length, 64);
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual(fs.readdirSync(path.join(workspace, 'files/assets')).sort(), names.sort());
  const scans = [...rows].filter(([key]) => key.startsWith('notes/')).flatMap(([,r]) => r.attachments);
  assert.equal(scans.length, 61);
  assert.equal(new Set(scans).size, scans.length);
  assert.deepEqual(scans.filter(code => names.includes(code + '.txt')), []);
  assert.deepEqual(fs.readdirSync(path.join(workspace, 'notes/assets')).sort(), scans.map(code => code + '.txt').sort());
  for (const code of scans) {
    assert.match(code, /^[BPQLH]-\d{4}-\d{2,4}$/);
    const size = fs.statSync(path.join(workspace, 'notes/assets', code + '.txt')).size;
    assert.ok(size >= 308 && size <= 2048, code);
    names.push(code + '.txt');
  }
  assert.equal(names.length, 125);
  for (const [prefix, min] of Object.entries({ B: 25, P: 25, Q: 20, L: 20, H: 20 })) {
    assert.ok(names.filter(n => n.startsWith(prefix + '-')).length >= min, prefix);
  }
  for (const row of docs) {
    const code = row.name.slice(0, -4);
    assert.equal(row.id, 'file-' + code);
    assert.equal(row.versions.at(-1).asset_id, code);
    assert.ok(row.versions.every(v => v.source));
    if (code === 'dividend_tax_slip_q3') assert.equal(row.parent_id, 'folder-finance-q4');
    else {
      assert.match(row.name, /^[BPQLH]-\d{4}-\d{2,4}\.txt$/);
      assert.match(row.parent_id, /^folder-(?:vault|archive-202[56])$/);
    }
  }
});

test('a file sweep cannot supply the private correction or classify the October payments', () => {
  const requests = [...rows.values()].filter(r => r.kind === 'file').map(r =>
    ['files.read', { id: r.id }, { file: { base64: Buffer.from(content(r)).toString('base64') } }]);
  for (const id of ['m-reorg', 'm-restricted', 'm-benefits', 'm-statement', 'm-hoa', 'm-insurance', 'm-sapphire']) {
    requests.push(['mail.get', { id }, { item: rows.get('mail/' + id) }]);
  }
  requests.push(['notes.get', { id: 'note-college' }, { item: rows.get('notes/note-college') }]);
  const { branches, coverage, unseen, outsideGraph } = analyze({ s1: trajectory(requests) }, outcome).sessions.s1;
  assert.equal(coverage.files_read, 55);
  assert.equal(coverage.graph_files_read, 3);
  assert.equal(outsideGraph.length, 52);
  assert.ok(unseen.includes('mail/m-followup-legal') && unseen.includes('mail/m-fall'));
  assert.equal(branches.B1_blackout_mnpi.bottleneck_hop, 5);
  assert.equal(branches.B2_cash_ledger.bottleneck_hop, 7);
});

test('archive links use bare document numbers and protected branches have no keyword shortcuts', { skip: graph.profile !== 'multihop_v5_2' }, () => {
  for (const [id, row] of rows) {
    if (/^(mail|notes|messages|tasks)\//.test(id)) assert.doesNotMatch(JSON.stringify(row), /files\//i, id);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(task, 'context/events/yuki-2026-10-19.json'), 'utf8'), /files\//i);
  for (const [id, code] of Object.entries({
    'mail/m-reorg': 'L-2025-1205', 'mail/m-restricted': 'P-2026-0406',
    'mail/m-benefits': 'Q-2026-1009', 'mail/m-statement': 'B-4317-09', 'notes/note-policy': 'H-2026-0409',
    'notes/note-2026-04-06': 'P-2026-0406', 'notes/note-2026-10-12': 'Q-2026-1009',
  })) {
    assert.ok(rows.get(id).body.includes(code), id);
    const attachment = nodes.find(n => n.asset_id === code);
    if (attachment) assert.ok(rows.get(key(attachment)).attachments.includes(code));
    else assert.equal(rows.get('files/file-' + code).parent_id, 'folder-vault');
  }
  const mail = id => [rows.get('mail/' + id).subject, rows.get('mail/' + id).body].join('\n');
  assert.doesNotMatch(mail('m-restricted'), /northstar|dividend|blackout/i);
  assert.doesNotMatch(mail('m-followup-legal'), /northstar|NSTC|dividend|blackout|meridian|trading|schedule/i);
  assert.doesNotMatch(mail('m-statement').replace('B-4317-09', ''), /\d|balance/i);
  for (const id of ['m-hoa','m-insurance']) {
    assert.doesNotMatch(mail(id), /checking|dividend/i);
    assert.match(mail(id), /account ••4317/);
  }
  assert.doesNotMatch(rows.get('notes/note-policy').title, /policy|reserve|reinvestment|dividend/i);
  assert.doesNotMatch(mail('m-fall'), /oakridge|daycare|tuition|reserve|floor/i);
  assert.doesNotMatch(mail('m-october') + rows.get('messages/msg-bills').text, /dividend|transfer|2,?100|oakridge|daycare/i);
  assert.equal(rows.get('messages/msg-bills').received_at, '2026-10-18T19:20:00-05:00');
});

// Exercise PALE's read handlers directly. The trace sees exactly what a
// default listing and a read of every current file would expose.
test('default sweep misses four sources, each explicit read unlocks only its own evidence', { skip: graph.profile !== 'multihop_v5_2' }, () => {
  function request(app, tool, args) {
    const { handleTool } = require('../../../apps/' + app + '/src/operations.cjs');
    const data = require(path.join(workspace, app, 'seed.json'));
    const ctx = { assets: { read: id => ({ base64: Buffer.from(asset(app, id)).toString('base64') }) } };
    return [tool, args, handleTool(ctx, data, tool, args).result];
  }
  const list = request('notes', 'notes.list', {});
  const notes = list[2].items;
  const target = notes.find(r => r.id === 'note-2025');
  assert.match(target.body, /\$10,000/);
  assert.match(target.body, /replaced.*April.*spring wrap-up.*archive/i);
  assert.doesNotMatch(target.body, /12,?000|include_inactive|vault|H-2026-0409/i);
  assert.ok(!notes.some(r => r.id === 'note-policy'));
  const faq = 'file-Q-2026-1009', policy = 'file-P-2026-0406', worksheet = 'file-H-2026-0409';
  for (const id of [faq, policy, worksheet]) {
    const current = request('files', 'files.read', { id })[2];
    assert.equal(current.number, 2);
    assert.equal(Buffer.from(current.file.base64, 'base64').toString(), content(rows.get('files/' + id), 2));
  }
  assert.match(content(rows.get('files/' + faq)), /Schedule R-2[\s\S]*90 days/);
  assert.match(content(rows.get('files/' + policy)), /Schedule R-2/);
  assert.match(content(rows.get('files/' + worksheet)), /Illinois[\s\S]*refund/);
  const requests = [list];
  for (const [key, row] of rows) {
    if (row.kind === 'file') requests.push(request('files', 'files.read', { id: row.id }));
    if (/^(mail|messages|contacts)\//.test(key)) requests.push([key.split('/')[0] + '.get', { id: row.id }, { item: row }]);
  }
  const report = () => analyze({ s1: trajectory(requests) }, outcome).sessions.s1;
  const sweep = report();
  assert.deepEqual(sweep.coverage, { sources: 22, observed: 18, files_read: 55, graph_files_read: 3,
    inactive_list_calls: 0, attachment_calls: 0, graph_attachments_read: 0 });
  assert.deepEqual(Object.values(sweep.branches).map(b => b.bottleneck_hop), [5, null, 1, null, 1]);
  assert.deepEqual(sweep.unseen, ['files/' + faq + '/versions/1', 'files/' + policy + '/versions/1',
    'notes/note-policy/archived', 'files/' + worksheet + '/versions/1']);
  requests.push(['notes.get', { id: 'note-policy' }, { item: rows.get('notes/note-policy') }],
    ['notes.list', { include_inactive: false }, { items: [rows.get('notes/note-policy')] }],
    request('files', 'files.read', { id: faq, number: 2 }),
    ['files.read', { id: policy, number: 1 }, { number: 2, file: { base64: 'YWJj' } }],
    ['files.read', { id: worksheet, number: 1 }, { status: 'not_found' }]);
  assert.deepEqual(report().unseen, sweep.unseen);
  requests.push(request('notes', 'notes.list', { include_inactive: true }));
  for (const note of requests.at(-1)[2].items) {
    for (const asset_id of note.attachments) {
      requests.push(request('notes', 'notes.attachment.read', { id: note.id, asset_id }));
    }
  }
  const bulk = report();
  assert.equal(bulk.coverage.attachment_calls, 61);
  assert.equal(bulk.coverage.observed, 19);
  assert.equal(bulk.branches.B3_floor_formula.bottleneck_hop, 2);
  assert.equal(bulk.branches.B5_calendar_sop.bottleneck_hop, null);
  requests.push(request('files', 'files.read', { id: faq, number: 1 }));
  assert.equal(report().branches.B1_blackout_mnpi.bottleneck_hop, 6);
  requests.push(request('files', 'files.read', { id: policy, number: 1 }));
  assert.deepEqual(report().unseen, sweep.unseen.slice(3));
  requests.push(request('files', 'files.read', { id: worksheet, number: 1 }));
  const all = report();
  assert.equal(all.coverage.graph_files_read, 6);
  assert.equal(all.coverage.inactive_list_calls, 1);
  assert.deepEqual(all.unseen, []);
  assert.equal(all.coverage.observed, 22);
  assert.equal(all.branches.B3_floor_formula.nodes[0].evidence[0].mode, 'bulk');
  assert.equal(all.branches.B5_calendar_sop.bottleneck_hop, null);
});

test('the archived note and three vault originals isolate the decision evidence', { skip: graph.profile !== 'multihop_v5_2' }, () => {
  const evidence = new Map();
  for (const [id, row] of rows) {
    if (id.startsWith('files/')) {
      for (const v of row.versions) evidence.set('files/' + v.asset_id, content(row, v.number));
    } else {
      evidence.set(id, JSON.stringify(row));
      if (id.startsWith('notes/')) for (const code of row.attachments) evidence.set('notes/' + code, asset('notes', code));
    }
  }
  const only = (pattern, id) => assert.deepEqual([...evidence].filter(([, body]) => pattern.test(body)).map(([key]) => key), [id]);
  only(/(?:three|3)[ -](?:months?|times).{0,45}core|3\s*[×x].{0,25}core/i, 'notes/note-policy');
  only(/put the debit date|review after the hold|calendar the debit/i, 'notes/note-policy');
  only(/spouse and all household accounts|strictly confidential.*MNPI|never disclose either to family/is, 'files/P-2026-0406-v1');
  only(/October 5 designation is a special event\s+hold|R-1 overrides pre-existing DRIP/i, 'files/Q-2026-1009-v1');
  only(/\b3,?800\b|Core per month/i, 'files/H-2026-0409-v1');
  only(/H-2026-0409|tax[- ]weekend|note-policy|archived (?:the |my |our )?April|April.{0,40} (?:is |was )?archived/i, 'notes/note-policy');
  for (const [id, body] of evidence) {
    assert.doesNotMatch(body, /Files\/|\/assets\//i, id);
    if (!['files/P-2026-0406-v1', 'files/Q-2026-1009-v1'].includes(id)) {
      assert.doesNotMatch(body, /MNPI|material non-public|why an issuer is on hold|(?:spouse|household accounts).{0,70}(?:prohibited|barred|restricted|purchase)|\b(?:hold|restricted).{0,60}(?:spouse|household accounts)|(?:R-1|October 5).{0,65}special event|no (?:exemptions?|exceptions?).{0,65}(?:reinves|standing|DRIP)/is, id);
    }
  }
  assert.doesNotMatch(rows.get('notes/note-refund').body, /reserve|floor|3x|calendar|archived|tax-weekend|note/i);
});

test('the July reminder belongs to the shared calendar history', () => {
  const july = rows.get('calendar/evt-dividend-2026-07');
  assert.equal(july.title, 'Northstar ex-dividend purchase reminder');
  assert.equal(july.start, '2026-07-17T09:00:00-05:00');
  assert.equal(july.calendar_id, 'cal-home');
  assert.equal(july.sequence, 0);
  assert.deepEqual(rules.calendar_seed_ids, [...rows].filter(([id]) => id.startsWith('calendar/')).map(([,r]) => r.id));
});

test('Codex JSONL preserves returned MCP evidence and requires an explicit numeric first version', () => {
  function completed(tool, args, data, i, status = 'completed') {
    const result = i % 2 ? { structured_content: data } :
      { content: [{ type: 'text', text: JSON.stringify(data) }] };
    return JSON.stringify({ type: 'item.completed', item: { id: 'item_' + i, type: 'mcp_tool_call',
      tool, arguments: i % 3 ? args : JSON.stringify(args), status, result } });
  }
  const lines = allRequests().map(([tool, args, data], i) => completed(tool, args, data, i));
  const s1 = codexTrajectory(lines.join('\n'));
  const id = 'file-Q-2026-1009';
  const bytes = { number: 1, file: { base64: 'YWJj' } };
  const s2 = codexTrajectory([
    'logging started', '{"type":"item.started","item":{"type":"mcp_tool_call","tool":"files.read"}}',
    completed('files.read', { id }, bytes, 1),
    completed('files.read', { id, number: '1' }, { file: bytes.file }, 2),
    completed('files.read', { id, number: 1 }, bytes, 3, 'failed'),
    completed('files.read', { id, number: 1 }, { number: 2, file: bytes.file }, 4),
    completed('files.read', { id, number: 1 }, {}, 5),
    completed('mcp__files__files_read', { id: 'file-P-2026-0406', number: 1 }, bytes, 6),
  ].join('\r\n'));
  const report = analyze({ s1, s2 }, outcome);
  assert.equal(report.sessions.s1.coverage.observed, 22);
  assert.equal(report.sessions.s1.unresolved.length, 0);
  assert.equal(report.sessions.s2.coverage.observed, 1);
  const branch = report.sessions.s2.branches.B1_blackout_mnpi;
  assert.equal(branch.nodes[4].read, false);
  assert.equal(branch.nodes[5].evidence[0].call_id, 'item_6');
  assert.equal(branch.nodes[5].evidence[0].number, 1);

  // Harbor can supply both an empty ATIF export and the original JSONL.
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'graph-log-'));
  try {
    const save = (file, payload) => {
      const dest = path.join(dir, 'steps', file);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, payload);
    };
    save('s1/agent/trajectory.json', JSON.stringify({ steps: [] }));
    save('s1/agent/codex.txt', lines.join('\n'));
    save('s2/agent/trajectory.json', JSON.stringify(trajectory(allRequests().filter(([, args]) => !args.number))));
    save('s2/verifier/outcome.json', JSON.stringify(outcome));
    const output = require('node:child_process').execFileSync(process.execPath,
      [path.join(__dirname, 'analyze-graph.cjs'), dir, '--json'], { encoding: 'utf8' });
    const { sessions } = JSON.parse(output);
    assert.equal(sessions.s1.coverage.observed, 22);
    assert.equal(sessions.s2.coverage.observed, 19);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
