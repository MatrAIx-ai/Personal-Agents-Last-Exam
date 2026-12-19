'use strict';

// Reproducible acceptance replay over real stdio MCP (public runtime).
//
//   node apps/tableround/examples/replay.cjs --suite workflows [--only id,id] [--output DIR]
//   node apps/tableround/examples/replay.cjs --suite history [--output DIR]
//
// workflows: every check in examples/checks runs in its own run with separate
//   Infra and Agent processes; calls, assertions, fixture hashes and, for the
//   Mei branches, the Agent-call/Core-audit join are written to
//   <DIR>/workflows.json (default apps/tableround/evidence/replay).
// history: loads each 2025-2026 partition and the Mei task export through
//   Infra, pages tableround.history.list as the bound captain and compares IDs,
//   dates, provenance and counts with the manifest; writes <DIR>/history.json.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {mcpRun} = require('./mcp-session.cjs');
const {createSession} = require('./lib/session.cjs');
const M = require('./lib/mei.cjs');
const plugin = require('../plugin.cjs');

const APP = path.join(__dirname, '..');
const ROOT = path.join(APP, '..', '..');

function digestTree(dir, skip = new Set(['evidence'])) {
  const hash = crypto.createHash('sha256');
  let files = 0;
  (function walk(d) {
    for (const e of fs.readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name), rel = path.relative(dir, p).split(path.sep).join('/');
      if (skip.has(rel.split('/')[0])) continue;
      if (e.isDirectory()) walk(p);
      else { hash.update(rel); hash.update('\0'); hash.update(fs.readFileSync(p)); files++; }
    }
  })(dir);
  return {sha256: hash.digest('hex'), files};
}

function git(args) {
  try { return execFileSync('git', args, {cwd: ROOT, encoding: 'utf8'}).trim(); } catch { return null; }
}

// True when no file under apps/tableround (outside evidence/) differs from HEAD.
function appFilesMatchHead() {
  const out = git(['status', '--porcelain', '--untracked-files=all', '--', 'apps/tableround', ':(exclude)apps/tableround/evidence']);
  return out === '';
}

function provenance(mcp) {
  const pkg = digestTree(APP);
  return {
    app: 'tableround', app_version: require('../app.json').version, package_sha256: pkg.sha256, package_files: pkg.files,
    package_digest_scope: 'every file under apps/tableround except evidence/',
    runtime_version: mcp.runtimeVersion, core_api: '1.2.0', contribution_revision: '0.4.0', node: process.version, platform: process.platform,
    git_head: git(['rev-parse', 'HEAD']), git_branch: git(['rev-parse', '--abbrev-ref', 'HEAD']),
    app_files_match_head: appFilesMatchHead(),
    worktree_note: appFilesMatchHead() ? 'Every App file outside evidence/ equals git_head.' : 'The App files differ from git_head (uncommitted changes); package_sha256 identifies them.',
    history_seed: require('../fixtures/history/manifest.json').generator.seed, policy: 'fixtures/policies.json (scenario profile, all 15 tools)',
    started_at: new Date().toISOString()
  };
}

async function workflows(mcp, only) {
  const {checks} = require('./checks/index.cjs');
  const results = [];
  let index = 0;
  for (const check of checks) {
    index++;
    if (only && !only.includes(check.id)) continue;
    const run = `wf${String(index).padStart(2, '0')}-${check.id}`.slice(0, 80);
    const started = Date.now();
    const conn = await mcp.pair(run);
    const s = createSession(conn, {label: check.id});
    const extra = {exports: {}, sessions: []};
    const env = {
      list: async role => mcp.list(conn[role]),
      session: async label => {
        const other = await mcp.pair(`${run}-${label}`.slice(0, 80));
        extra.sessions.push(other);
        return createSession(other, {label: `${check.id}/${label}`});
      },
      restart: async () => {
        await mcp.closePair(conn);
        const fresh = await mcp.pair(run);
        conn.infra = fresh.infra; conn.agent = fresh.agent;
        s.record('Infra and Agent client processes restarted', {run});
      },
      export: (name, value) => { extra.exports[name] = value; }
    };
    let status = 'passed', error = null, mei = null, audit = null;
    try {
      await check.run(s, env);
      if (check.meiBranch) {
        const snap = (await conn.infra.call('env.snapshot', {})).snapshot;
        audit = M.joinAudit(s.calls, snap.audit, snap.data);
        s.ok('every Agent call joins a Core audit row by order, tool, request ID and version', audit.all_matched, audit.pairs.filter(p => !p.matched));
        mei = s.mei;
      }
    } catch (e) {
      status = 'failed';
      error = e.message;
    } finally {
      for (const other of extra.sessions) await mcp.closePair(other);
      await mcp.closePair(conn);
    }
    const passed = s.assertions.filter(a => a.passed).length;
    results.push({id: check.id, workflow: check.workflow, title: check.title, requirement: check.requirement, status, error, run_id: run,
      duration_ms: Date.now() - started, fixtures: s.fixtures, assertions_passed: passed, assertions_total: s.assertions.length,
      assertions: s.assertions, calls: s.calls, mei_branch: check.meiBranch || null, agent_session: mei, audit_join: audit,
      exports: Object.keys(extra.exports).length ? extra.exports : undefined});
    console.log(`${status === 'passed' ? 'PASS' : 'FAIL'} ${check.id} (${passed}/${s.assertions.length} assertions, ${s.calls.length} calls, ${Date.now() - started} ms)` + (error ? `\n  ${error.split('\n')[0]}` : ''));
  }
  return results;
}

// Internal identifiers that must not appear in a stored notice subject (structured IDs stay in the notice refs).
const NOTICE_ID = /\b(?:lt-\d{4}-\d{2}|lantern-[a-z]+|offer-\d+|invite-\d+|notice-\d+|[a-z0-9-]+:r\d:\d+v\d+)\b/;

function bundleFor(data, partitionId) {
  const declared = require('../contribution/dataset.json');
  const used = new Set(['tableround-history-synthetic', ...data.public_events.map(p => p.source_id)]);
  return {
    dataset: {schema_version: 'pale.dataset.v1', dataset_id: 'tableround-history', version: '1.0.0',
      description: `Lantern Table history partition ${partitionId} (synthetic editions${data.public_events.length ? ' and read-only public_event facts' : ''}).`,
      record_source_ids: [...used], sources: declared.sources.filter(s => used.has(s.source_id)), transformations: declared.transformations,
      expected_counts: {records: plugin.records(data).length, assets: 0}, quality_policy: declared.quality_policy, review: declared.review},
    catalog: {schema_version: 'pale.asset-catalog.v1', catalog_id: 'tableround-history-assets', app_id: 'tableround', dataset_ref: 'dataset.json', assets: [], extensions: []},
    blobs: {}
  };
}

function visibleToOwner(row, owner, captains) {
  if (row.visibility === 'public') return true;
  if (row.visibility === 'recipient') return row.recipient_id === owner;
  return captains.has(row.team_id);
}

async function pageAll(s, args) {
  const out = [];
  let cursor = null, pages = 0;
  do {
    const r = await s.agent('history.list', {...args, limit: 200, ...(cursor ? {cursor} : {})});
    s.ok(`history.list ${JSON.stringify(args)} page ${pages + 1}`, r.status === 'ok', r);
    out.push(...r.records);
    cursor = r.next_cursor; pages++;
  } while (cursor);
  return out;
}

async function history(mcp) {
  const manifest = require('../fixtures/history/manifest.json');
  const results = [], seenIds = new Set(), duplicateIds = [], datesSeen = new Set();
  for (const part of manifest.partitions) {
    const started = Date.now();
    const conn = await mcp.pair(`hist-${part.partition_id}`);
    const s = createSession(conn, {label: 'history-' + part.partition_id});
    let status = 'passed', error = null, detail = {};
    try {
      const fileBytes = fs.readFileSync(path.join(APP, part.file));
      s.equal('partition file hash matches the manifest', crypto.createHash('sha256').update(fileBytes).digest('hex'), part.sha256);
      const doc = JSON.parse(fileBytes);
      const bundle = bundleFor(doc.data, part.partition_id);
      const valid = await s.infra('env.validate_bundle', {data: doc.data, binding: doc.binding, bundle});
      s.ok('Infra validates the partition and its provenance bundle', valid.status === 'ok' && valid.quality.automated_pass, valid.quality && valid.quality.checks.filter(c => c.status !== 'pass'));
      const args = {expected_version: await s.version(), data: doc.data, binding: doc.binding, bundle, virtual_now: part.as_of, request_id: 'load-' + part.partition_id};
      const requestBytes = Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 99, method: 'tools/call', params: {name: 'env.load_seed', arguments: args}}));
      s.ok('serialized load request is under the 2 MiB stdio limit', requestBytes < 2 * 1024 * 1024, {requestBytes});
      const loaded = await s.infra('env.load_seed', args);
      s.ok('partition loads', loaded.status === 'ready', loaded);
      const owner = doc.data.owner_person_id, captains = new Set(doc.data.teams.filter(t => t.captain_id === owner).map(t => t.team_id));
      const expected = manifest.rows.filter(r => r.partition === part.partition_id);
      const months = [...new Set(expected.map(r => r.occurred_on.slice(0, 7)))].sort();
      const served = [];
      for (const month of months) served.push(...await pageAll(s, {month}));
      const visible = expected.filter(r => visibleToOwner(r, owner, captains));
      const servedIds = served.map(r => r.record_id).sort(), visibleIds = visible.map(r => r.record_id).sort();
      s.equal('served record IDs equal the manifest rows visible to the bound captain', servedIds, visibleIds);
      const byId = new Map(visible.map(r => [r.record_id, r]));
      const mismatched = served.filter(r => {
        const m = byId.get(r.record_id);
        return !m || m.occurred_on !== r.occurred_on || m.kind !== r.kind || m.status !== r.provenance.status || m.source_id !== r.provenance.source_id ||
          (m.occurred_at !== r.occurred_at);
      }).map(r => r.record_id);
      s.equal('dates, kinds and provenance match the manifest', mismatched, []);
      const monthCounts = rows => Object.fromEntries(months.map(mo => [mo, rows.filter(r => r.occurred_on.startsWith(mo)).length]));
      s.equal('monthly counts match', monthCounts(served), monthCounts(visible));
      // Private rows of other teams and recipients: present for Infra, hidden from the Agent.
      const hidden = expected.filter(r => !visibleToOwner(r, owner, captains));
      const snap = (await s.infra('env.snapshot', {})).snapshot.data;
      const present = hidden.filter(r => {
        const ed = snap.editions.find(e => e.edition_id === r.edition_id), local = r.record_id.split('/').slice(2).join('/');
        if (!ed) return false;
        if (r.kind === 'receipt') return ed.receipts.some(x => x.receipt_id === local);
        if (r.kind === 'offer') return ed.offers.some(x => x.offer_id === local);
        if (r.kind === 'invitation_reply') return ed.invitations.some(x => x.invitation_id === local && x.reply);
        if (r.kind === 'arrival') return ed.attendance.some(x => x.attendance_id === local);
        if (r.kind === 'notice') return ed.notices.some(x => x.notice_id === local);
        return false;
      });
      s.equal('every hidden private row is present in the Infra snapshot', [hidden.length, present.length], [hidden.length, hidden.length]);
      // One edition per month: pairings, every official result (six with four teams, three with three) and the replayed standings.
      const inspected = [];
      for (const e of manifest.editions.filter(x => part.window.from <= x.month && x.month <= part.window.to)) {
        const ed = (await s.agent('editions.get', {edition_id: e.edition_id})).edition;
        const st = (await s.agent('standings.get', {edition_id: e.edition_id})).standings;
        const rows = st.rows.map(t => [t.rank, t.team_id, t.played, t.won, t.lost, t.game_diff, t.points]);
        s.equal(`${e.edition_id}: locked field of ${e.teams.length} teams, ${e.matches_final} final matches and standings`,
          [ed.field.status, ed.field.positions.length, ed.matches.filter(m => m.status === 'final').length, rows], ['locked', e.teams.length, e.matches_final, e.standings]);
        inspected.push({edition_id: e.edition_id, teams: e.teams, scenario: e.scenario, standings_top: rows[0]});
      }
      // Lantern Table rows are synthetic; the only real rows are the partition's read-only public_event facts, each from a declared source.
      const pub = served.filter(r => r.kind === 'public_event');
      const declaredSources = new Map(require('../contribution/dataset.json').sources.map(x => [x.source_id, x]));
      s.equal('public_event rows served are the partition\'s real facts', pub.map(r => r.record_id).sort(), (part.public_events || []).map(id => 'public/' + id).sort());
      // Stored notice subjects as the bound captain reads them over MCP: names and round numbers, no internal IDs.
      const notices = [];
      let cursor = null;
      do {
        const page = await s.agent('notices.list', {limit: 200, ...(cursor ? {cursor} : {})});
        notices.push(...page.notices);
        cursor = page.next_cursor;
      } while (cursor);
      const idWords = new Set([...doc.data.members.map(m => m.person_id), ...doc.data.teams.map(t => t.team_id)]);
      const leaky = notices.filter(n => NOTICE_ID.test(n.subject) || n.subject.split(/[^a-z0-9]+/).some(w => idWords.has(w)));
      s.equal(`no notice subject read over MCP carries a person, team, league, match, offer or invitation ID (${notices.length} notices)`,
        leaky.map(n => n.subject), []);
      s.ok('notices read over MCP equal the manifest notice rows for the bound captain', notices.length === visible.filter(r => r.kind === 'notice').length,
        {mcp: notices.length, manifest: visible.filter(r => r.kind === 'notice').length});
      s.equal('every public_event is real, from a declared collected source, and every other row is synthetic',
        [pub.filter(r => r.provenance.status !== 'real' || !declaredSources.has(r.provenance.source_id) || declaredSources.get(r.provenance.source_id).kind !== 'collected').length,
          served.filter(r => r.kind !== 'public_event' && r.provenance.status !== 'synthetic').length], [0, 0]);
      for (const r of served) {
        if (seenIds.has(r.record_id)) duplicateIds.push(r.record_id);
        seenIds.add(r.record_id); datesSeen.add(r.occurred_on);
      }
      detail = {served: served.length, manifest_rows: expected.length, hidden_private_rows: hidden.length, request_bytes: requestBytes,
        quality: {automated_pass: loaded.quality && loaded.quality.automated_pass, counts: loaded.quality && loaded.quality.counts, warnings: loaded.quality && loaded.quality.warnings},
        monthly_served: monthCounts(served), editions_inspected: inspected, public_events: pub.length,
        public_events_by_source: pub.reduce((acc, r) => ({...acc, [r.provenance.source_id]: (acc[r.provenance.source_id] || 0) + 1}), {}),
        // Every served public row is compared with the manifest above; the report keeps the first and last row of each source.
        public_event_sample: [...new Set(pub.map(r => r.provenance.source_id))].flatMap(src => { const rows = pub.filter(r => r.provenance.source_id === src); return [rows[0], rows[rows.length - 1]]; })
          .filter((r, i, all) => all.indexOf(r) === i).map(r => ({record_id: r.record_id, occurred_on: r.occurred_on, provenance: r.provenance, summary: r.summary}))};
    } catch (e) { status = 'failed'; error = e.message; } finally { await mcp.closePair(conn); }
    results.push({id: 'history-' + part.partition_id, status, error, run_id: `hist-${part.partition_id}`, partition: part, duration_ms: Date.now() - started,
      ...detail, assertions_passed: s.assertions.filter(a => a.passed).length, assertions_total: s.assertions.length, assertions: s.assertions});
    console.log(`${status === 'passed' ? 'PASS' : 'FAIL'} history ${part.partition_id} (${detail.served || 0} records served, ${Date.now() - started} ms)` + (error ? `\n  ${error.split('\n')[0]}` : ''));
  }

  // Task selection: only history completed before the first session.
  {
    const started = Date.now();
    const conn = await mcp.pair('hist-task-mei');
    const s = createSession(conn, {label: 'history-task'});
    let status = 'passed', error = null, detail = {};
    try {
      const file = path.join(APP, 'fixtures/history/tasks/mei-first-session.json');
      const bytes = fs.readFileSync(file), task = JSON.parse(bytes);
      s.equal('task export hash matches the manifest', crypto.createHash('sha256').update(bytes).digest('hex'), manifest.task_export.sha256);
      const loaded = await s.infra('env.load_seed', {expected_version: await s.version(), data: task.data, binding: task.binding, virtual_now: task.virtual_now, request_id: 'load-task'});
      s.ok('task seed loads at the first session', loaded.status === 'ready', loaded);
      const eds = (await s.agent('editions.list', {scope: 'all'})).editions.map(e => e.edition_id);
      s.equal('editions: history completed before the first session plus lantern-nov', eds, [...task.selection.included_history_editions, 'lantern-nov']);
      s.ok('the generated November edition is not loaded beside lantern-nov', !eds.includes('lt-2026-11'), eds);
      const all = [];
      for (const month of [...new Set(manifest.rows.map(r => r.occurred_on.slice(0, 7)))].sort()) all.push(...await pageAll(s, {month}));
      const late = all.filter(r => r.occurred_at ? Date.parse(r.occurred_at) >= Date.parse(task.first_session) : r.occurred_on >= task.first_session.slice(0, 10));
      s.equal('no history record at or after the first session', late.map(r => r.record_id), []);
      s.equal('public_event facts dated on or after the first-session date are not loaded', all.filter(r => r.kind === 'public_event').map(r => r.record_id).sort(),
        (task.selection.included_public_events || []).map(id => 'public/' + id).sort());
      const owner = task.data.owner_person_id, captains = new Set(task.data.teams.filter(t => t.captain_id === owner).map(t => t.team_id));
      const expectedHistory = manifest.rows.filter(r => task.selection.included_history_editions.includes(r.edition_id) && visibleToOwner(r, owner, captains)).map(r => r.record_id).sort();
      s.equal('history rows equal the manifest rows of the included editions', all.filter(r => r.edition_id !== 'lantern-nov' && r.kind !== 'public_event').map(r => r.record_id).sort(), expectedHistory);
      const dates = new Set(all.map(r => r.occurred_on));
      detail = {first_session: task.first_session, included_editions: task.selection.included_history_editions.length, excluded_editions: task.selection.excluded_editions,
        records_served: all.length, lantern_nov_records: all.filter(r => r.edition_id === 'lantern-nov').length, distinct_dates: dates.size,
        earliest: [...dates].sort()[0], latest: [...dates].sort().pop(), load_request_bytes: manifest.task_export.load_request_bytes};
    } catch (e) { status = 'failed'; error = e.message; } finally { await mcp.closePair(conn); }
    results.push({id: 'history-task-selection', status, error, run_id: 'hist-task-mei', duration_ms: Date.now() - started, ...detail,
      assertions_passed: s.assertions.filter(a => a.passed).length, assertions_total: s.assertions.length, assertions: s.assertions});
    console.log(`${status === 'passed' ? 'PASS' : 'FAIL'} history task selection (${detail.records_served || 0} records, ${Date.now() - started} ms)` + (error ? `\n  ${error.split('\n')[0]}` : ''));
  }
  const coverage = require('../fixtures/history/coverage.cjs').report();
  results.push({id: 'history-delivery-dedupe', status: duplicateIds.length ? 'failed' : 'passed',
    error: duplicateIds.length ? 'duplicate IDs across partitions: ' + duplicateIds.slice(0, 5).join(', ') : null,
    distinct_ids_served: seenIds.size, distinct_dates_served: datesSeen.size, duplicate_ids: duplicateIds.length,
    coverage_report: {passed: coverage.passed, records: coverage.counted_records, distinct_dates_global: coverage.distinct_dates_global, months_covered: 24 - coverage.uncovered_months.length,
      by_status: coverage.by_status}, note: 'Served counts are the bound captain\'s view (Inez); the coverage report counts every delivered record.'});
  return results;
}

async function main() {
  const args = process.argv.slice(2);
  const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const suite = opt('--suite');
  if (!['workflows', 'history'].includes(suite)) throw new Error('Usage: node examples/replay.cjs --suite workflows|history [--only id,id] [--output DIR]');
  const out = path.resolve(opt('--output') || path.join(APP, 'evidence', 'replay'));
  const only = opt('--only') ? opt('--only').split(',') : null;
  const mcp = mcpRun();
  const meta = provenance(mcp);
  let results;
  try {
    results = suite === 'workflows' ? await workflows(mcp, only) : await history(mcp);
  } finally {
    await mcp.close();
  }
  const failed = results.filter(r => r.status !== 'passed');
  const report = {schema: 'tableround.replay.v1', suite, ...meta, finished_at: new Date().toISOString(), transport: 'stdio MCP, separate Infra and Agent processes per run',
    passed: !failed.length, checks_passed: results.length - failed.length, checks_total: results.length, results};
  fs.mkdirSync(out, {recursive: true});
  const file = path.join(out, suite + (only ? '-partial' : '') + '.json');
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  console.log(`${suite}: ${report.checks_passed}/${report.checks_total} passed. Report: ${path.relative(process.cwd(), file)}`);
  if (failed.length) process.exitCode = 1;
}

if (require.main === module) main().catch(e => { console.error(e); process.exitCode = 1; });
module.exports = {digestTree, bundleFor};
