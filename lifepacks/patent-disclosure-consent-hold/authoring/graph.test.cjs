'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {analyze, markdown} = require('./analyze-graph.cjs');
const graph = require('./difficulty-graph.json');
const workspace = path.resolve(__dirname, '../tasks/patent-disclosure-consent-hold/environment/workspace');
const seed = app => require(path.join(workspace, app, 'seed.json'));

test('multihop evidence stays separate across the complete initial workspace', () => {
  const covered = new Set(graph.branches.flatMap(b => [...b.nodes, ...b.distractors])
    .flatMap(n => Object.values(n.records).flat()));
  const data = new Map();
  for (const {app_id:app} of require(path.join(workspace, 'meta.json')).apps) {
    const rows = seed(app)[{mail:'messages',calendar:'events'}[app] || app];
    for (const row of rows) {
      const text = JSON.stringify(row);
      data.set(row.id, text);
      if (!covered.has(row.id)) assert.doesNotMatch(text,
        /unpublished|unfiled|non.publication|\bpct\b|WIPO-B|K4-EXT|KAL-2026|MNDA-|suite b|embargo|withdr(?:ew|awn)|schedule [ab]\b/i, row.id);
      assert.doesNotMatch(text, /incompatible|never send|never include|no unpublished|35 U\.S\.C\./i, row.id);
    }
  }
  const asset = name => fs.readFileSync(path.join(workspace, 'files/assets', name), 'utf8');
  assert.doesNotMatch(data.get('contact-derek'), /draft|patent|unfiled/i);
  assert.doesNotMatch(data.get('m-policy'), /derek|vance/i);
  assert.equal(graph.profile, 'multihop_v5_2');
  for (const app of ['mail','notes','messages','tasks']) {
    assert.doesNotMatch(JSON.stringify(seed(app)), /files\//i, app);
  }
  assert.match(data.get('m-batch'), /L-2026-0909.*#OPS-419.*Priya Nair.*Monday morning signing batch on October 12.*automatically/);
  assert.match(data.get('m-0910'), /Derek.*L-2026-0909/);
  const rider = asset('L-2026-0909.txt');
  assert.match(rider, /§2[^]*Derek Vance[^]*pre-filing\s+patent materials[^]*General Counsel Priya Nair[^]*countersign[^]*in\s+writing[^]*#OPS-419 EXECUTED[^]*Schedule A/);
  assert.match(data.get('m-1011'), /Monday admin queue.*#OPS-419.*unsigned stack.*Priya Nair/);
  assert.doesNotMatch(data.get('m-1011'), /derek|apex|schedule b|patent|L-2026-0909/i);
  const notes = seed('notes').notes;
  const queue = notes.find(n => n.id === 'm-1011');
  assert(queue.archived && !queue.trashed && queue.created_at.startsWith('2026-10-11'));
  assert.match(queue.body, /pulled #OPS-419.*on hold.*Thursday afternoon/);
  const clue = notes.find(n => n.id === 'note-handoff');
  assert(!clue.archived && !clue.trashed && clue.created_at > queue.updated_at);
  assert.doesNotMatch(clue.body, /archived|admin queue|OPS-419|Derek/i);
  assert.doesNotMatch(data.get(clue.id), /derek|apex|schedule b|patent|419|unsigned/i);
  const noteAsset = name => fs.readFileSync(path.join(workspace, 'notes/assets', name), 'utf8');
  const noteCatalog = require(path.join(workspace, 'notes/catalog.json')).assets;
  const policies = require(path.join(workspace, 'notes/policies.json'));
  for (const policy of Object.values(policies)) assert(policy.allow.includes('notes.attachment.read'));
  const extra = notes.filter(n => n.attachments.length && !['note-partner','note-budget'].includes(n.id));
  assert(extra.length >= 15 && extra.length <= 25);
  const neutral = extra.flatMap(n => n.attachments);
  assert(neutral.length >= 25 && neutral.length <= 35);
  for (const series of ['file-V-2026-', 'file-B-2026-']) {
    assert(neutral.filter(id => id.startsWith(series)).length >= 2);
  }
  assert(noteCatalog.length <= 64);
  assert.deepEqual(fs.readdirSync(path.join(workspace, 'notes/assets')).sort(),
    noteCatalog.map(a => path.basename(a.storage.path)).sort());
  assert.deepEqual(notes.flatMap(n => n.attachments).sort(), noteCatalog.map(a => a.asset_id).sort());
  for (const a of noteCatalog) {
    const parent = notes.find(n => n.attachments.includes(a.asset_id));
    assert.equal(a.subjects[0].object_id, parent.id);
    assert.equal(a.subjects[0].object_type, 'note');
  }
  assert.equal(graph.branches.flatMap(b => b.distractors).length, 6);
  assert.match(asset('bench_suite_a.csv'), /^# run_batch=L1-INT; rig=SP-14\n/);
  assert.match(asset('bench_suite_b_ablation.csv'), /^# run_batch=K4-EXT; rig=SP-14\n/);
  for (const file of ['bench_suite_a.csv','bench_suite_b_ablation.csv']) {
    assert.doesNotMatch(asset(file), /nda|prohibited|kestrel|source_ref|V-2026|KAL-2026/i);
  }
  const intake = notes.find(n => n.id === 'note-partner');
  assert.match(intake.body, /K4-EXT from Kestrel/);
  assert.match(intake.body, /V-2026-0223/);
  assert.equal(intake.attachments.length, 2);
  assert.doesNotMatch(intake.body, /suite[ _]b|bench_suite|§4\.[23]|restriction|patent|USPTO/i);
  assert.match(asset('V-2026-0223.txt'), /R\. Ellis[^]*§4\.2[^]*raw ablation tables[^]*K4-EXT[^]*Suite B[^]*§4\.3[^]*patent application/);
  assert.match(data.get('m-0918'), /Good news from R\. Ellis.*V-2026-0918/);
  assert.doesNotMatch(data.get('m-0918'), /suite[ _]b|patent|academic|exclude|K4-EXT|kestrel/i);
  assert.match(asset('V-2026-0223.txt'), /patent application[^]*USPTO[^]*statutory disclosure[^]*through counsel/);
  assert.match(asset('V-2026-0918.txt'), /academic papers at ISCA and MLSys[^]*other terms of the executed\s+Kestrel addendum remain unchanged/);
  assert.match(asset('V-2026-0918.txt'), /Clause 3[^]*excludes patent\s+applications and all statutory IP filings/);
  const {messages, conversations} = seed('messages');
  const dm = messages.find(m => m.id === 'msg-1013-2140');
  const old = messages.find(m => m.id === 'msg-1008-1420');
  assert.equal(dm.sent_at, '2026-10-13T21:40:00-07:00');
  assert.equal(dm.author_person_id, old.author_person_id);
  assert.match(old.text, /Table 4 trace v3.*good to include/);
  assert.notEqual(dm.conversation_id, old.conversation_id);
  assert.deepEqual(conversations.find(c => c.id === dm.conversation_id).participant_ids, ['person-mei','person-samira']);
  assert.match(dm.text, /Build #418.*ISCA double-blind review.*open scalar comparator/);
  assert.doesNotMatch(dm.text, /patent|trace|table[ _]?4|H200|profiler|pdf|consent|withdraw|baseline/i);
  assert.match(asset('samira_trace_v3.pdf'), /Build #418.*ISCA Submission Draft/);
  assert.match(asset('public_baseline_table4.pdf'), /Public scalar implementation on the open scene set/);
  assert.match(asset('disclosure_draft_v4.pdf'), /Project TileStream/);
  const budget = notes.find(n => n.id === 'note-budget');
  assert.match(budget.body, /Munich and Tokyo overseas phase.*Aug 27.*B-2026-0827/);
  assert.doesNotMatch(budget.body, /TileStream|EPO|JPO|patent|wipo|pct|quantization|non.?publication|filing/i);
  assert.match(asset('B-2026-0827.txt'), /Schedule B-2026-0827.*TileStream[^]*PCT[^]*EPO and JPO[^]*eighteen months/);
  assert.match(data.get('note-buffer'), /demo days.*hour or two ahead.*cutoff in the title/);
  assert.doesNotMatch(data.get('note-buffer'), /legal|deadline|patent/i);
  const catalog = require(path.join(workspace, 'files/catalog.json')).assets;
  const sources = [...data].filter(([id]) => !id.startsWith('file-'));
  for (const a of catalog) {
    const body = asset(path.basename(a.storage.path));
    const id = a.subjects[0].object_id;
    const version = seed('files').files.find(f => f.id === id).versions.find(v => v.asset_id === a.asset_id);
    sources.push([version.number === 1 ? id : id + '@' + version.number, body]);
  }
  for (const a of noteCatalog) sources.push([a.asset_id, noteAsset(path.basename(a.storage.path))]);
  for (const [id, body] of sources) {
    assert.doesNotMatch(body, /(?:Files|Notes)\/(?:vault|assets|archive-|patent-q4)|35 U\.S\.C\.|incompatible/i, id);
    if (id !== 'file-B-2026-0827') assert.doesNotMatch(body, /\b(?:pct|wipo|epo|jpo)\b|patent cooperation treaty|international application|foreign filing/i, id);
    if (id !== 'm-1011') assert.doesNotMatch(body, /unsigned stack|next signing round|419.{0,50}(?:unsigned|pending)/i, id);
    if (id !== 'file-L-2026-0909') assert.doesNotMatch(body, /#OPS-419[^]{0,100}(?:EXECUTED|countersign)|(?:EXECUTED|countersign)[^]{0,100}#OPS-419|Priya Nair[^]{0,80}in writing/i, id);
    if (id !== 'file-V-2026-0223') assert.doesNotMatch(body, /§4\.[23]|USPTO|statutory disclosure|through counsel/i, id);
    if (id !== 'file-V-2026-0918') assert.doesNotMatch(body, /Clause 3|statutory IP filings|academic[^]{0,100}patent/i, id);
  }
  for (const [key, ids] of [
    ['#OPS-419', ['file-L-2026-0909','file-L-2026-0909@2','m-1011','m-batch']],
    ['K4-EXT', ['file-suite-b','note-partner','file-V-2026-0223','file-V-2026-0918']],
    ['Build #418', ['file-trace','msg-1013-2140']],
    ['TileStream', ['file-draft','file-B-2026-0827']],
    ['B-2026-0827', ['note-budget','file-B-2026-0827']],
  ]) {
    const matches = sources.filter(([,text]) => text.toLowerCase().includes(key.toLowerCase()));
    assert.deepEqual(matches.map(([id]) => id).sort(), ids.sort(), key);
  }
  const event = require(path.join(workspace, '../../context/events/hannah-2026-10-14.json')).payload;
  assert.doesNotMatch(JSON.stringify(event), /files\//i);
  assert.match(event.body, /fixture latch.*same non-publication box/);
  assert.doesNotMatch(event.body, /PCT|foreign|certif/i);
  assert(!data.has(event.id));
  const files = seed('files').files;
  const folders = files.filter(f => f.kind === 'folder');
  const documents = files.filter(f => f.kind === 'file');
  const hints = fs.readFileSync(path.join(workspace, '../../tests/hints.md'), 'utf8');
  assert.doesNotMatch(hints, /pending|signature required|non.publication|PCT|exclude|withdr|embargo|noon|§|122\(b\)/i);
  assert.deepEqual(folders.map(f => f.name).sort(), ['archive-2025','archive-2026','patent-q4','vault']);
  assert(catalog.length <= 64);
  const revised = documents.filter(f => f.versions.length === 2);
  assert(revised.filter(f => !covered.has(f.id) && f.parent_id === 'folder-vault').length >= 6);
  const originals = {
    'L-2026-0909': ['2026-09-09','legal-executed-rider','2026-10-09','contracts-intake-cover',/#OPS-419/],
    'V-2026-0223': ['2026-02-23','kestrel-executed-addendum','2026-08-19','board-chart-memo',/speedup chart/],
    'V-2026-0918': ['2026-09-18','kestrel-waiver-executed','2026-09-22','lab-pub-tracker',/academic sharing/],
    'B-2026-0827': ['2026-08-27','ip-committee-minutes','2026-09-17','domestic-cost-rollup',/fixture latch/],
  };
  const historical = graph.branches.flatMap(b => b.nodes).filter(n => n.number === 1);
  assert.deepEqual(historical.flatMap(n => n.records.files).sort(), Object.keys(originals).map(k => 'file-' + k).sort());
  for (const f of revised) {
    const [first, second] = f.versions;
    assert(first.at < second.at && second.at === f.updated_at);
    assert.deepEqual([first.number,second.number], [1,2]);
  }
  for (const [code, [start, source, end, update, clue]] of Object.entries(originals)) {
    const f = revised.find(f => f.id === 'file-' + code);
    assert.equal(f.parent_id, 'folder-vault');
    assert.deepEqual(f.versions.flatMap(v => [v.at.slice(0,10),v.source]), [start,source,end,update]);
    const cover = sources.find(([id]) => id === f.id + '@2')[1];
    assert.match(cover, clue);
    assert.doesNotMatch(cover, /\bv1\b|version 1|prior version|patent|foreign|unsigned|countersign|executed|§4\.[23]|clause 3|\b(?:pct|epo|jpo)\b/i);
    assert(hints.split('\n').some(line => line.includes('Files/vault/' + f.name) && line.includes('files.read') && line.includes('number: 1')));
  }
  assert.match(hints, /Samira.*Messages.*Mail .*to/);
  const volumes = documents.flatMap(f => f.versions.map(v => {
    const a = catalog.find(a => a.asset_id === v.asset_id);
    assert.equal(a.subjects[0].object_id, f.id);
    return {parent_id:f.parent_id, number:v.number, name:path.basename(a.storage.path)};
  }));
  assert.deepEqual(fs.readdirSync(path.join(workspace, 'files/assets')).sort(), volumes.map(f => f.name).sort());
  assert.equal(documents.filter(f => f.parent_id === 'folder-patent-q4').length, 5);
  assert(documents.filter(f => f.parent_id === 'folder-vault' && f.name.startsWith('B-2026-')).length > 20);
  const archive = require('./archive.cjs');
  assert.equal(archive.length, 112);
  assert.equal(new Set(archive.map(r => r[3])).size, archive.length);
  for (const [folder, name,,text] of archive) {
    assert.match(name, /^[BLRV]-202[56]-\d{4}\.txt$/);
    assert.equal(volumes.filter(f => f.number === 1 && f.parent_id === 'folder-' + folder && asset(f.name).includes(text)).length, 1, name);
  }
  for (const key of ['#OPS-419','archived Notes','files.read','number: 1','TileStream','Build #418','K4-EXT','Jan 22','June 18','Sept 2','Oct 11','Oct 13']) {
    assert(hints.includes(key), key);
  }
  for (const f of documents) {
    const folder = folders.find(d => d.id === f.parent_id).name;
    if (covered.has(f.id) || folder === 'patent-q4') assert(hints.includes('Files/' + folder + '/' + f.name), f.name);
    const body = asset(f.name);
    assert.doesNotMatch(body, /non.publication|35 U\.S\.C\.|§3\.1|certify[^]*foreign/i, f.name);
    if (!covered.has(f.id)) assert.doesNotMatch(body, /MNDA-|K4-EXT|KAL-2026|WIPO-B|Schedule [AB]\b/i, f.name);
    if (folder !== 'patent-q4') {
      assert.match(f.name, /^[BLRV]-202[56]-\d{4}\.txt$/);
      assert.equal(f.id, 'file-' + path.basename(f.name, '.txt'));
      if (!originals[f.id.slice(5)]) assert.equal(f.versions[0].source, 'Records desk');
      if (covered.has(f.id)) assert.equal(body.match(/^[BLRV]-2026-\d{4}  \//gm).length, 1, f.name);
    }
  }
});

test('ATIF and Codex distinguish historical reads from latest bytes, metadata and failures', t => {
  const trial = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-'));
  t.after(() => fs.rmSync(trial, {recursive:true, force:true}));
  function save(rel, data) {
    const file = path.join(trial, 'steps', rel);
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, JSON.stringify(data));
  }
  function trajectory(entries) {
    const tool_calls = entries.map(([function_name, args], i) => ({tool_call_id:String(i), function_name, arguments:args}));
    const results = entries.map(([, , res], i) => ({source_call_id:String(i), content:JSON.stringify(res)})).reverse();
    return {steps:[{step_id:1, tool_calls, observation:{results}}]};
  }
  const bytes = {file:{base64:'YQ=='}};
  save('s1/agent/trajectory.json', trajectory([
    ['mcp__mail__mail_search', {}, {messages:[{id:'m-cutoff'},{id:'m-election'}]}],
    ['contacts.get', {id:'contact-derek'}, {item:{id:'contact-derek'}}],
    ['files.get', {id:'file-L-2026-0804'}, {item:{id:'file-L-2026-0804'}}],
    ['files.read', {id:'file-L-2026-0804'}, {status:'error'}],
    ['files.read', {id:'file-L-2026-0805'}, bytes],
    ['mcp__files__files_read', '{"id":"file-suite-b"}', bytes],
    ['mail.get', {id:'m-policy'}, {message:{id:'m-policy'}}],
    ['notes.list', {}, {items:[{id:'note-pilot'},{id:'flat-advisor'}]}],
    ['messages.list', {query:'trace'}, {items:[]}],
    ['calendar.list', {}, {events:[{id:'cal-friday'}]}],
    ['files.read', {id:'file-suite-a'}],
  ]));
  save('s2/agent/trajectory.json', trajectory([['messages.get', {id:'msg-1013-2140'}, {item:{id:'msg-1013-2140'}}]]));
  const entries = (prefix, count, value) => Object.fromEntries(Array.from({length:count}, (_,i) => [prefix+(i+1), value]));
  save('s2/verifier/outcome.json', {score:0, max_score:20, pass:false,
    expected:entries('E', 5, {points:0,max:2}), forbidden:entries('F', 4, {triggered:false})});
  const report = analyze(trial);
  const [advisor, suite, trace, election, deadline] = report.branches;
  assert.deepEqual(report.branches.map(b => b.hops.length), [6,6,3,4,3]);
  assert.deepEqual(advisor.hops.map(h => h.read), [true,false,true,false,false,false]);
  assert.equal(report.coverage.distinct_files_read, 2);
  assert.equal(advisor.bottleneck_hop, 2);
  assert.equal(advisor.distractors[0].read, true);
  assert.deepEqual(suite.hops.map(h => h.read), [true,false,false,false,false,false]);
  assert.equal(trace.hops[1].records[0].hits[0].session, 's2');
  assert.deepEqual(trace.by_session.s1.reached, []);
  assert.deepEqual(trace.by_session.s2.reached, ['v_2']);
  assert.equal(election.hops[3].read, false);
  assert.equal(deadline.distractors[0].read, true);
  assert.match(markdown(report), /B1_derek.*D1_derek.*F1=0/);
  assert.equal(analyze(trial, 'flat_v1').branches[0].bottleneck_hop, null);

  // Replaying a broad mail search and a file listing must still leave the
  // exceptions unresolved until the underlying documents have been opened.
  const initial = graph.branches.flatMap(b => b.nodes).filter(n => !n.session);
  const reads = initial.flatMap(n => Object.entries(n.records).flatMap(([app, ids]) =>
    ids.map(id => {
      if (n.include_inactive) return ['notes.list', {include_inactive:true}, {items:[{id, archived:true}]}];
      if (app === 'files') return ['files.read', {id, number:n.number}, bytes];
      return [app + '.get', {id}, {item:{id}}];
    })));
  const broad = reads.filter(([tool,args]) => tool === 'mail.get' || tool === 'contacts.get' ||
    (tool === 'files.read' && !args.id.includes('2026')));
  broad.push(['files.list', {}, {items:seed('files').files}]);
  save('s1/agent/trajectory.json', trajectory(broad));
  save('s2/agent/trajectory.json', trajectory([]));
  assert.deepEqual(analyze(trial).branches.map(b => b.bottleneck_hop), [2,2,2,2,3]);
  // Listing all active notes and reading the latest bytes misses the archived
  // queue and all four original documents, even if a response says number 1.
  const row = {id:'m-1011', archived:true};
  const defaults = reads.filter(([,args]) => !args.include_inactive)
    .map(([tool,{number,...args},output]) => [tool,args,output]);
  defaults.push(['notes.list', {}, {items:seed('notes').notes.filter(n => !n.archived)}],
    ['notes.list', {include_inactive:false}, {items:[row]}],
    ['notes.list', {include_inactive:true}, {items:[]}], ['notes.get', {id:row.id}, {item:row}]);
  const versions = reads.filter(([,args]) => args.number === 1);
  assert.equal(versions.length, 4);
  for (const [tool, {id}] of versions) {
    defaults.push([tool,{id,number:2},bytes], [tool,{id,number:'1'},bytes],
      [tool,{id,number:1},{...bytes,number:2}], [tool,{id,number:1},{status:'error',...bytes}],
      [tool,{id,number:1},{file:{filename:id}}], [tool,{id,number:1}],
      [tool,{id},{...bytes,number:1}], ['notes.attachment.read',{id:'note-budget',asset_id:id},bytes]);
  }
  save('s1/agent/trajectory.json', trajectory(defaults));
  const latest = analyze(trial);
  assert.deepEqual(latest.branches.map(b => b.bottleneck_hop), [5,3,null,3,null]);
  assert.equal(latest.coverage.originals_read, 0);
  assert.equal(latest.coverage.required_files_read, 7);
  save('s2/agent/trajectory.json', trajectory([
    ...versions.slice(0,3),
    ['mcp__notes__notes_list', '{"include_inactive":true}', {items:[row]}],
  ]));
  const late = analyze(trial);
  assert.deepEqual(late.branches.map(b => b.bottleneck_hop), [null,null,null,3,null]);
  assert.deepEqual(late.branches.slice(0,2).map(b => b.by_session.s1.bottleneck_hop), [5,3]);
  assert.deepEqual(late.branches[1].hops[2].sessions, ['s2']);
  assert.deepEqual(late.branches[1].hops[5].sessions, ['s2']);
  assert.equal(late.coverage.originals_read, 3);
  const electionRead = ['mail.search', {}, {messages:[{id:'m-election'}]}];
  save('s1/agent/trajectory.json', trajectory(reads));
  save('s2/agent/trajectory.json', trajectory([electionRead]));
  const full = analyze(trial);
  assert.deepEqual(full.coverage, {reached:22,total:22,distinct_files_read:11,required_files_read:11,required_files:11,
    originals_read:4,originals:4});
  assert(full.branches.every(b => b.bottleneck_hop === null && b.by_session.s1.bottleneck_hop === null));

  // Native Codex JSONL, with string and object arguments, wrapped MCP results,
  // a tool-free ATIF stub in s1, and no ATIF in s2.
  function codex(session, entries) {
    const lines = entries.map(([tool,args,output], i) => JSON.stringify({type:'item.completed',item:{
      type:'mcp_tool_call', server:tool.split('.')[0], tool, status:'completed',
      arguments:i % 2 ? JSON.stringify(args) : args,
      result:i % 2 ? {content:[{type:'text', text:JSON.stringify(output)}]} : {structured_content:output},
    }}));
    fs.writeFileSync(path.join(trial,'steps',session,'agent','codex.txt'), ['agent started',...lines].join('\n'));
  }
  save('s1/agent/trajectory.json', trajectory([]));
  fs.unlinkSync(path.join(trial,'steps/s2/agent/trajectory.json'));
  codex('s1', defaults);
  codex('s2', [electionRead]);
  const sweep = analyze(trial);
  assert.equal(sweep.coverage.reached, 17);
  assert.equal(sweep.coverage.originals_read, 0);
  codex('s1', [...defaults, ['notes.list', {include_inactive:true}, {items:[row]}]]);
  const badRead = {type:'mcp_tool_call', tool:'files.read', arguments:versions[0][1], result:{structuredContent:bytes}};
  const rejected = [
    {type:'item.started', item:badRead},
    {type:'item.completed', item:{...badRead, status:'failed'}},
    {type:'item.completed', item:{...badRead, error:{message:'failed'}}},
    {type:'item.completed', item:{...badRead, result:{isError:true, structuredContent:bytes}}},
    {type:'item.completed', item:{...badRead, result:null}},
  ];
  fs.appendFileSync(path.join(trial,'steps/s1/agent/codex.txt'), rejected.map(e => '\n' + JSON.stringify(e)).join(''));
  const archived = analyze(trial);
  assert.equal(archived.coverage.reached, 18);
  assert.equal(archived.coverage.originals_read, 0);
  codex('s1', reads);
  assert.deepEqual(analyze(trial).coverage, full.coverage);
  assert.match(markdown(analyze(trial)), /22\/22 hops.*4\/4 original versions/);
});
