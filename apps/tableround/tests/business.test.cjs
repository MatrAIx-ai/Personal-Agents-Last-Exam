'use strict';

// App-only business tests. Every workflow acceptance check from
// examples/checks runs here against the in-memory harness (checks that need
// several real runs or process restarts run only in examples/replay.cjs), plus
// consistency checks for the delivered fixtures, history and dataset files.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {createHarness} = require('./harness.cjs');
const {createSession, ZERO_PREVIEW} = require('../examples/lib/session.cjs');
const {checks} = require('../examples/checks/index.cjs');
const U = require('../src/util.cjs');
const D = require('../src/desk.cjs');
const P = require('../src/play.cjs');
const E = require('../examples/lib/events.cjs');

const ROOT = path.join(__dirname, '..');

for (const c of checks) {
  test(`${c.id}: ${c.title}`, {skip: c.mcpOnly ? 'needs separate real runs and process restarts; covered by examples/replay.cjs --suite workflows' : false}, async () => {
    const h = createHarness();
    const s = createSession({agent: h.agent, infra: h.infra}, {label: c.id});
    await c.run(s);
    assert.ok(s.assertions.length > 0);
  });
}

test('draw table: four positions meet once each, one match per team per round', () => {
  const positions = [1, 2, 3, 4].map(p => ({position: p, seat: p, team_id: 't' + p}));
  const {matches, byes} = D.fixtures(positions);
  assert.equal(matches.length, 6);
  assert.equal(byes.length, 0);
  assert.equal(new Set(matches.map(m => [m.home.position, m.away.position].sort().join('-'))).size, 6);
  for (const r of ['r1', 'r2', 'r3']) {
    const teams = matches.filter(m => m.round_id === r).flatMap(m => [m.home.team_id, m.away.team_id]);
    assert.equal(new Set(teams).size, 4);
  }
  assert.deepEqual(D.fixtures(positions.slice(0, 3)).byes.map(b => b.position), [1, 2, 3]);
});

test('Los Angeles offsets across both DST changes', () => {
  assert.equal(U.local('2025-03-08', '14:00'), '2025-03-08T14:00:00-08:00');
  assert.equal(U.local('2025-03-09', '14:00'), '2025-03-09T14:00:00-07:00');
  assert.equal(U.local('2026-11-01', '12:00'), '2026-11-01T12:00:00-08:00');
  assert.equal(U.iso(Date.parse('2026-11-04T09:00:00-08:00') + 12 * 3600000), '2026-11-04T21:00:00-08:00');
  assert.equal(U.localDate('2026-11-08T07:30:00Z'), '2026-11-07');
});

test('scenario fixtures match their builder', () => {
  const {spawnSync} = require('node:child_process');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'fixtures/build-scenarios.cjs'), '--check'], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
});

test('history partitions, manifest and task export reproduce from the seed', () => {
  const {build} = require('../fixtures/history/build.cjs');
  const {files} = build();
  for (const [file, text] of Object.entries(files)) assert.equal(fs.readFileSync(file, 'utf8'), text, path.relative(ROOT, file));
});

test('coverage: 24 of 24 months, no duplicates, exclusions or manifest problems', () => {
  const r = require('../fixtures/history/coverage.cjs').report();
  assert.deepEqual([r.passed, r.uncovered_months, r.duplicate_ids, r.problems, r.exclusions], [true, [], [], [], []]);
  assert.deepEqual(Object.keys(r.by_status).sort(), ['real', 'synthetic']);
  const pub = require('../fixtures/history/public-events.json');
  assert.equal(r.real_records.length, pub.records.length);
  assert.deepEqual(Object.keys(r.real_by_source).sort(), ['bpa-wbc', 'wof-ratings']);
  assert.ok(r.real_records.every(x => x.kind === 'public_event' && x.status === 'real' && /^https:\/\//.test(x.source_url)));
  assert.ok(r.real_records.some(x => x.record_id === 'public/wof-7918-2026-11-15' && x.date === '2026-11-15'), 'the November 2026 WOF anchor is kept');
  assert.equal(r.share.real + r.share.mixed + r.share.synthetic, r.counted_records);
  assert.deepEqual(r.undeclared_real_sources, []);
});

test('task export loads only history completed before the first session', () => {
  const task = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/history/tasks/mei-first-session.json'), 'utf8'));
  const cutoff = Date.parse(task.first_session);
  const ids = task.data.editions.map(e => e.edition_id);
  assert.ok(ids.includes('lantern-nov') && !ids.includes('lt-2026-11') && !ids.includes('lt-2026-12'));
  for (const ed of task.data.editions.filter(e => e.edition_id !== 'lantern-nov')) {
    for (const m of ed.matches) assert.ok(Date.parse(m.result.finalized_at) < cutoff, ed.edition_id);
  }
  assert.ok(task.data.public_events.every(p => p.event_date < U.localDate(task.first_session)));
});

test('the declaration is current: synthetic shop history, real public_event facts from declared sources only', () => {
  const text = JSON.stringify(require('../fixtures/history/dataset.cjs').build(), null, 2) + '\n';
  assert.equal(fs.readFileSync(path.join(ROOT, 'contribution/dataset.json'), 'utf8'), text);
  const sources = new Map(JSON.parse(text).sources.map(s => [s.source_id, s]));
  const publicFacts = require('../fixtures/history/public-events.json');
  for (const s of publicFacts.sources) {
    const declared = sources.get(s.source_id);
    assert.ok(declared && declared.kind === 'collected' && declared.uri === s.url && declared.collection.collected_at === s.retrieved_to, s.source_id);
    assert.ok(/Reuse basis: /.test(declared.description) && /Attribution: /.test(declared.description), s.source_id);
  }
  for (const s of sources.values()) if (s.kind === 'synthetic') assert.equal(s.uri, null, s.source_id);
  const loaded = [];
  for (const p of require('../fixtures/history/manifest.json').partitions) {
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')).data;
    for (const e of data.editions) assert.equal(e.provenance.status, 'synthetic', e.edition_id);
    for (const pe of data.public_events) {
      assert.ok(pe.provenance === 'real' && sources.has(pe.source_id) && pe.event_date.slice(0, 7) >= p.window.from && pe.event_date.slice(0, 7) <= p.window.to, pe.record_id);
      loaded.push(pe);
    }
  }
  assert.deepEqual(loaded, require('../fixtures/history/build.cjs').publicEvents());
});

test('every public_event keeps its source page, retrieval time and page SHA-256, and carries no personal data', () => {
  const pub = require('../fixtures/history/public-events.json');
  const seedKeys = ['record_id', 'name', 'event_date', 'country', 'city', 'field_size', 'field_unit', 'format', 'system', 'source_id', 'source_url', 'dataset_id', 'provenance'];
  const evidenceKeys = {
    'wof-ratings': ['retrieved_at', 'http', 'page_bytes', 'page_sha256', 'title_line', 'category_line', 'players_line', 'games_listed', 'play_dates'],
    'bpa-wbc': ['history_page', 'schedule_page', 'date_basis', 'final_session', 'competitive_sessions', 'format_code']
  };
  const collected = U.localDate(pub.sources.map(s => s.retrieved_to).sort().pop());
  const seen = new Set();
  for (const p of pub.records) {
    assert.deepEqual(Object.keys(p), [...seedKeys, 'evidence'], p.record_id);
    assert.deepEqual(Object.keys(p.evidence), evidenceKeys[p.source_id], p.record_id);
    assert.ok(!seen.has(p.record_id), p.record_id);
    seen.add(p.record_id);
    assert.ok(p.provenance === 'real' && p.event_date >= '2025-01-01' && p.event_date <= collected && /^https:\/\//.test(p.source_url), p.record_id);
    const pages = p.source_id === 'wof-ratings' ? [p.evidence] : [p.evidence.history_page, p.evidence.schedule_page];
    for (const page of pages) assert.ok(/^[0-9a-f]{64}$/.test(page.page_sha256) && Number.isFinite(Date.parse(page.retrieved_at)), p.record_id);
    if (p.source_id === 'wof-ratings') assert.ok(p.evidence.games_listed > 0 && p.evidence.players_line === `${p.field_size} players`, p.record_id);
    if (p.source_id === 'bpa-wbc') assert.ok(p.evidence.history_page.row.includes('(winner not copied)') && p.evidence.final_session.date === p.event_date &&
      /^(World Boardgaming Championships|WBC Tournament Winners)$/.test(p.evidence.history_page.table), p.record_id);
  }
});

test('BPA event history: field sizes come only from the WBC table, up to the next section heading', () => {
  const {bpaHistory} = require('../fixtures/history/sources/collect.cjs');
  const head = (text, cls = true) => `<TR><TD colspan="3"${cls ? ' class="laurelistheader center"' : ''}>${text}</TD></TR>`;
  const header = '<TR class="bold"><TD>Year</TD><TD><a href="#">Winner</a></TD><TD>Players</TD></TR>';
  const row = (year, count) => `<TR><TD><A HREF="#">${year}</A></TD><TD>(winner)</TD><TD>${count}</TD></TR>`;
  const page = (...parts) => `<TABLE>${parts.join('\n')}</TABLE><table>${head('BPA Laurels')}<tr><td>Rank</td><td>Name</td><td>Last</td></tr></table>`;
  const wbc = (years, name = 'World Boardgaming  Championships') => ({table: name.replace(/\s+/g, ' '), unit: 'players', years, repeated_years: []});
  // PBEM rows for both years below the WBC rows, under a classed heading.
  assert.deepEqual(bpaHistory(page(head('World Boardgaming  Championships'), header, row(2024, 25), row(2025, 25), row(2026, 37),
    head('BPA <a href="#">PBEM</a> Tournaments'), row(2025, 35), row(2026, 34))), wbc({2025: 25, 2026: 37}));
  // No WBC 2026 row: the WAM and PBEM rows (including 2026) are other tournaments and are not read.
  assert.deepEqual(bpaHistory(page(head('World Boardgaming Championships'), header, row(2025, 36), head('WAM Event History'), row(2013, 20),
    head('BPA PBEM Tournaments'), row(2025, 62), row(2026, 68))), wbc({2025: 36}));
  // A heading without the class ends the section; footnote rows and an empty heading cell do not.
  assert.deepEqual(bpaHistory(page(head('World Boardgaming Championships'), header, row(2025, 27), row(2026, 33), head('* Saratoga', false),
    head('** Brandywine', false), head('Formerly Monsters Ravage America (MRA)', false), head(''), head('BPA PBeM Event History', false), row(2025, 31))), wbc({2025: 27, 2026: 33}));
  assert.deepEqual(bpaHistory(page(head('World Boardgaming Championships'), header, row(2025, 102), head('BPA PBeM Tournaments', false), row(2025, 81))), wbc({2025: 102}));
  // A classed heading written without an opening <tr> still ends the section.
  assert.deepEqual(bpaHistory(page(head('World Boardgaming Championships'), header, row(2024, 170), row(2026, 171), head('&nbsp;', false),
    '<TD colspan="3"><span class="laurelistheader center">BPA <a href="#">PBEM</a> Tournaments</span></TD></TR>', row(2026, 52))), wbc({2026: 171}));
  // The one page headed "WBC Tournament Winners".
  assert.deepEqual(bpaHistory(page(head('WBC Tournament Winners'), header, row(2025, 159), head('BPA EuroQuest'), header, row(2021, 12))), wbc({2025: 159}, 'WBC Tournament Winners'));
  // A year listed twice in the WBC section is not used; a page without a WBC table gives no year.
  assert.deepEqual(bpaHistory(page(head('World Boardgaming Championships'), header, row(2025, 20), row(2025, 16), row(2026, 18))),
    {...wbc({2026: 18}), repeated_years: ['2025']});
  assert.deepEqual(bpaHistory(page(head('BPA PBEM Tournaments'), header, row(2025, 35))), {table: null, unit: null, years: {}, repeated_years: []});
});

// The GUI's wording helpers (gui/src/format.js) are pure functions; they are loaded here without a browser.
function guiFormat() {
  const src = fs.readFileSync(path.join(ROOT, 'gui/src/format.js'), 'utf8');
  const names = [...src.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]);
  return new Function(src.replace(/^export /gm, '') + '\nreturn {' + names.join(', ') + '};')();
}

test('GUI: one plain label per notice kind, used by the Kind filter and the badges', () => {
  const F = guiFormat();
  const kinds = new Set();
  for (const p of require('../fixtures/history/manifest.json').partitions) {
    for (const e of JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')).data.editions) for (const n of e.notices) kinds.add(n.kind);
  }
  // Every kind the App can write: the kind named in each addNotice(...) call in src/.
  for (const f of fs.readdirSync(path.join(ROOT, 'src'))) {
    const code = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
    for (const at of code.matchAll(/addNotice\(/g)) {
      const call = code.slice(at.index, at.index + 400).match(/kind: (?:'([a-z_]+)'|outcome === 'final' \? '([a-z_]+)' : '([a-z_]+)')/);
      if (call) [call[1], call[2], call[3]].filter(Boolean).forEach(k => kinds.add(k));
    }
  }
  assert.ok(kinds.size >= 21, [...kinds].join(' '));
  for (const k of kinds) assert.ok(F.NOTICE_KIND[k], 'no label for notice kind ' + k);
  const labels = Object.values(F.NOTICE_KIND);
  assert.equal(new Set(labels).size, labels.length, 'labels are unique: ' + labels.join(', '));
  for (const l of labels) assert.ok(!/_|Edition|Pairings published|Released from lineup/.test(l), l);
  assert.equal(F.NOTICE_KIND.edition_cancelled, 'Cancellation');
  const page = fs.readFileSync(path.join(ROOT, 'gui/src/pages/account.js'), 'utf8');
  assert.ok(page.includes("[['', 'All kinds'], ...Object.entries(NOTICE_KIND)]"), 'the Kind filter uses the badge labels');
});

test('GUI: refusals and failures never show internal IDs or raw schema errors', () => {
  const F = guiFormat();
  const ed = {schedule_history: [{revision: 1, event_id: 'lantern-nov-published', change: null},
    {revision: 2, event_id: 'nov-r3-to-sunday', change: {round_id: 'r3', old_start: '2026-11-21T14:00:00-08:00', new_start: '2026-11-22T14:00:00-08:00'}}]};
  const names = F.makeNames({names: {people: {inez: 'Inez', mei: 'Mei', bo: 'Bo'}, teams: {copper: 'Copper'}}});
  Object.assign(names.events, F.scheduleEvents(ed));
  const text = F.reasonText('already_invited', 'mei was already invited for copper under nov-r3-to-sunday.', names);
  assert.equal(text, 'Mei was already invited for Copper for the Round 3 change (moved to Sun, Nov 22, 2:00 PM PST). A player is invited once per schedule change: invite someone else or reconfirm your pair.');
  assert.ok(!/nov-r3|under /.test(F.reasonText('already_invited', 'mei was already invited for copper under some-other-change.', names)), 'an unknown event is not shown by ID');
  // A merged names object keeps the page's people when the preview's names lack them.
  const merged = F.makeNames(names, {names: {people: {sofia: 'Sofia'}, teams: {}}});
  assert.equal(merged.pair(['inez', 'bo']), 'Inez & Bo');
  assert.equal(merged.pair(['inez', 'sofia']), 'Inez & Sofia');
  assert.equal(merged.events['nov-r3-to-sunday'], 'the Round 3 change (moved to Sun, Nov 22, 2:00 PM PST)');
  // Core statuses and App refusals in plain words.
  assert.ok(!/inputSchema/.test(F.errorText({code: 'invalid_arguments', message: 'Arguments do not match inputSchema'})));
  assert.equal(F.errorText({code: 'stale_version'}), 'Something changed in the league since you opened this review. Nothing was saved. Refresh and review again.');
  assert.equal(F.errorText({code: 'offer_expired', result: {message: 'Offer offer-1 is expired (its hold ended at Wed, Nov 4, 9:00 PM PST).'}}), 'This seat offer has expired.');
  assert.equal(F.errorText({code: 'host_error', message: 'TableRound did not answer.'}), 'TableRound did not answer.');
  assert.ok(!/URI malformed/.test(F.errorText({code: 'host_error', http: 400, host: 'URI malformed', message: 'x'})));
  assert.equal(F.humanize('copper has no r9 match.', names), 'Copper has no Round 9 match.');
  assert.equal(F.humanize('entry-3 is not copper\'s current seat entry (queue-2).', names), 'The seat entry is not Copper\'s current seat entry (the waitlist entry).');
});

test('GUI: the 1st place of a finished league is rank 1 of standings.get, in the sidebar and on Past leagues', () => {
  const F = guiFormat();
  const parts = require('../fixtures/history/manifest.json').partitions.map(p => JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')));
  const last = parts[parts.length - 1];
  const h = createHarness({data: {...last.data, editions: parts.flatMap(p => p.data.editions), public_events: parts.flatMap(p => p.data.public_events)},
    binding: last.binding, virtual_now: last.as_of});
  const call = (name, args) => h.execute('agent', 'tableround.' + name, args);
  const past = call('editions.list', {scope: 'past'}).editions;
  assert.equal(past.length, 24);
  let winsWouldDiffer = 0;
  for (const e of past) {
    const st = call('standings.get', {edition_id: e.edition_id}).standings;
    const top = F.finalResult(st).first;
    assert.equal(top.team_id, st.rows[0].team_id, e.edition_id);
    for (const r of st.rows.slice(1)) assert.ok(r.points < top.points || (r.points === top.points && r.game_diff <= top.game_diff), e.edition_id + ' ' + r.team_id);
    // Counting match wins alone (and taking the first of a tie), as the sidebar once did, names another team here.
    const wins = new Map();
    for (const m of call('editions.get', {edition_id: e.edition_id}).edition.matches) {
      if (m.result) { const w = m.result[0] > m.result[1] ? m.home_team : m.away_team; wins.set(w, (wins.get(w) || 0) + 1); }
    }
    if ([...wins].sort((a, b) => b[1] - a[1])[0][0] !== top.team_id) winsWouldDiffer++;
  }
  assert.ok(winsWouldDiffer > 0, 'the history has leagues where counting wins names another team');
  assert.equal(F.finalResult(call('standings.get', {edition_id: 'lt-2026-12'}).standings).first.name, 'Copper');
  // Not final while a match can still change the table; no 1st place without an official result; none before the lock.
  const st = {field_status: 'locked', rows: [{rank: 1, team_id: 'a', name: 'A'}, {rank: 2, team_id: 'b', name: 'B'}], counted_matches: 1, match_statuses: {final: 1}};
  assert.deepEqual(F.finalResult(st), {first: st.rows[0]});
  for (const k of ['scheduled', 'open', 'pending', 'disputed']) assert.equal(F.finalResult({...st, match_statuses: {final: 1, [k]: 1}}), null, k);
  assert.deepEqual(F.finalResult({...st, match_statuses: {final: 1, unplayed: 2}}), {first: st.rows[0]});
  assert.deepEqual(F.finalResult({...st, counted_matches: 0, match_statuses: {unplayed: 6}}), {first: null});
  assert.equal(F.finalResult({...st, field_status: 'cancelled', rows: [], counted_matches: 0}), null);
  assert.equal(F.finalResult({field_status: 'open', rows: [], counted_matches: 0, match_statuses: {}}), null);
  assert.equal(F.finalResult(null), null);
  // The sidebar and Past leagues use this function on the standings.get result; nothing else ranks teams.
  const app = fs.readFileSync(path.join(ROOT, 'gui/src/app.js'), 'utf8');
  const list = fs.readFileSync(path.join(ROOT, 'gui/src/pages/leagues.js'), 'utf8');
  assert.ok(app.includes("read('standings.get'") && app.includes('finalResult(standings)') && !/winnerName|wins\.set/.test(app));
  assert.ok(list.includes("= (await read('standings.get', {edition_id: ed.edition_id})).standings;") && list.includes('results[ed.edition_id] = finalResult(tables[ed.edition_id]);'));
});

// The delivered two-year history in one harness, as examples/web.cjs --scenario history loads it.
function historyHarness() {
  const parts = require('../fixtures/history/manifest.json').partitions.map(p => JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')));
  const last = parts[parts.length - 1];
  return createHarness({data: {...last.data, editions: parts.flatMap(p => p.data.editions), public_events: parts.flatMap(p => p.data.public_events)},
    binding: last.binding, virtual_now: last.as_of});
}

test('GUI: a move of the shop clock is named as one, entry closing at its deadline is said, and nothing is blamed on the desk or a captain', () => {
  const F = guiFormat();
  const seed = require('../fixtures/scenarios/last-seat.json');
  const blame = /desk|captain|acted|someone/i;
  // What the Register page shows (and watches) at the harness's current shop time, read as the page reads it.
  const state = h => {
    const g = h.execute('agent', 'tableround.editions.get', {edition_id: 'lantern-nov'});
    const team = h.execute('agent', 'tableround.team.get', {edition_id: 'lantern-nov'}).team;
    return {asOf: g.as_of, watch: {entry: F.registerState(g.edition, team).watch}, phase: g.edition.phase};
  };
  const advance = (h, at) => assert.equal(h.execute('infra', 'env.advance_time', {expected_version: h.execute('infra', 'env.snapshot').version, virtual_now: at, request_id: 'clock-' + at}).status, 'committed');
  const event = (h, e) => assert.equal(h.execute('infra', 'env.apply_event', {expected_version: h.execute('infra', 'env.snapshot').version, event: e}).status, 'committed');
  const closed = 'Entry for this league closed on Fri, Nov 6, 6:00 PM PST: registration is not available.';

  // The review's steps: step 2 of the registration is open at 7:30 AM; only the shop clock moves.
  let h = createHarness(seed);
  const base = state(h);
  assert.deepEqual([base.phase, base.watch.entry], ['open', '1 seat of 4 left.']);
  advance(h, '2026-11-06T17:59:00-08:00');
  assert.equal(F.changeNote(base, state(h)), null, 'a clock move before the deadline changes nothing on the page: no bar');
  advance(h, '2026-11-06T18:00:00-08:00');
  const atDeadline = state(h);
  assert.equal(atDeadline.phase, 'closed', 'entry closes at its exact deadline, read from the shop clock');
  assert.deepEqual(F.changeNote(base, atDeadline), {clock: true, lead: 'Shop time is now Fri, Nov 6, 6:00 PM PST.', lines: [closed]});
  advance(h, '2026-11-06T18:30:00-08:00');
  const later = F.changeNote(base, state(h));
  assert.deepEqual(later, {clock: true, lead: 'Shop time is now Fri, Nov 6, 6:30 PM PST.', lines: [closed]}, 'a second clock move keeps one bar with the current time');
  assert.ok(!blame.test(later.lead + later.lines.join(' ')), 'a clock move is not blamed on anyone');
  assert.equal(F.changeNote(state(h), state(h)), null);

  // A change recorded at the same shop time (Moss takes the last seat at 8:00 AM, the clock already at 8:00 AM).
  h = createHarness(seed);
  advance(h, '2026-11-04T08:00:00-08:00');
  const before = state(h);
  event(h, E.mossTriesLastSeat);
  const recorded = F.changeNote(before, state(h));
  assert.deepEqual(recorded, {clock: false, lead: 'A change was recorded while this page was open.', lines: ['All 4 seats are taken: your team would join the waitlist as number 1.']});
  assert.ok(!blame.test(recorded.lead), 'who made the change is not guessed');
  // The same event while the clock also moves (7:30 to 8:00 AM): both facts, no cause.
  h = createHarness(seed);
  const early = state(h);
  event(h, E.mossTriesLastSeat);
  const both = F.changeNote(early, state(h));
  assert.deepEqual([both.clock, both.lead, both.lines], [true, 'Shop time is now Wed, Nov 4, 8:00 AM PST.', ['All 4 seats are taken: your team would join the waitlist as number 1.']]);

  // The page wiring: poll redraws in place (render live) instead of only announcing, and the old wording is gone.
  const app = fs.readFileSync(path.join(ROOT, 'gui/src/app.js'), 'utf8');
  assert.ok(app.includes('render({quiet: true, live: true})') && app.includes('changeNote(base, next)') && !/another captain|the desk or|showChanged|Refresh now/.test(app));
  const pages = ['league.js', 'team.js', 'play.js'].map(f => fs.readFileSync(path.join(ROOT, 'gui/src/pages', f), 'utf8'));
  assert.ok(pages[0].includes('registerState(ed, team)') && pages[0].includes('watch: {entry: watch}'), 'the Register page watches entry and seats');
  assert.ok(pages[1].includes('watch[\'invitation \' + i.invitation_id]') && /return \{title: 'My team · ' \+ ed\.title, sidebar: L, body, watch\}/.test(pages[1]), 'My team watches its status and invitations');
  assert.ok(pages[2].includes('m.away.name, sidebar: L, body, watch}'), 'the match page watches the match status');
});

test('GUI: score receipts name both teams in home/away order and the status when sent, apart from the match status now', () => {
  const F = guiFormat();
  const h = historyHarness();
  const call = (name, args) => h.execute('agent', 'tableround.' + name, args);
  const raw = /\b(pending|final|disputed|unplayed|open|scheduled)\b/;
  const seen = {home: 0, away: 0, moved: 0, disputed: 0, ruled: 0};
  let receipts = 0;
  for (const e of call('editions.list', {scope: 'past'}).editions) {
    const g = call('editions.get', {edition_id: e.edition_id});
    const team = call('team.get', {edition_id: e.edition_id}).team;
    if (!team) continue;
    const names = F.makeNames(g, {names: {people: {}, teams: {}}});
    const months = [...new Set(e.rounds.map(r => r.start.slice(0, 7)))];
    const results = new Map(months.flatMap(month => call('history.list', {month, kind: 'match_result', limit: 200}).records).map(r => [r.summary.match_id, r.summary]));
    for (const r of team.receipts.filter(x => x.kind === 'score_report')) {
      receipts++;
      const m = g.edition.matches.find(x => x.match_id === r.match_id);
      const s = F.scoreReceipt(r, m, names, team.name);
      const home = names.team(m.home_team), away = names.team(m.away_team);
      // The score sits between the two names in the published home/away order, whichever side the team played.
      assert.equal(s.text, 'Reported ' + home + ' ' + F.score(r.score) + ' ' + away + ' for ' + F.roundLabel(r.round_id), r.receipt_id);
      assert.equal(r.side === 'home' ? home : away, team.name, r.receipt_id);
      seen[r.side]++;
      assert.ok(s.status.startsWith('Status when sent: ' + F.REPORT_SENT[r.match_status]), r.receipt_id + ': ' + s.status);
      assert.ok(!raw.test(s.text + ' ' + s.status) && !/[a-z]+-score-\d|lt-\d{4}/.test(s.text + s.status), 'no raw status or ID: ' + s.text + ' / ' + s.status);
      // The match status now is named only when it differs from the receipt's, and then with the official score as the
      // Matches tab and History show it.
      const moved = m.status !== r.match_status || F.score(m.result) !== F.score(r.score);
      assert.equal(s.status.includes(' · Match now: '), moved, r.receipt_id);
      if (moved) {
        seen.moved++;
        const official = results.get(r.match_id);
        assert.deepEqual([official.home, official.away, official.score], [m.home_team, m.away_team, m.result], r.receipt_id);
        assert.ok(s.status.endsWith(' · Match now: ' + F.MATCH[m.status] + ', ' + home + ' ' + F.score(official.score) + ' ' + away), s.status);
      }
      if (r.match_status === 'disputed') seen.disputed++;
      if (moved && F.score(m.result) !== F.score(r.score)) seen.ruled++;
    }
  }
  assert.ok(receipts >= 50 && seen.home && seen.away && seen.moved && seen.disputed && seen.ruled, JSON.stringify({receipts, ...seen}));
  // The review's three receipts in December 2026.
  const dec = call('editions.get', {edition_id: 'lt-2026-12'});
  const copper = call('team.get', {edition_id: 'lt-2026-12'}).team;
  const words = copper.receipts.filter(r => r.kind === 'score_report').map(r => F.scoreReceipt(r, dec.edition.matches.find(m => m.match_id === r.match_id), F.makeNames(dec), copper.name));
  assert.deepEqual(words, [
    {text: 'Reported Fern 2–1 Copper for Round 1', status: 'Status when sent: Final (it matched the opponent\'s report)'},
    {text: 'Reported Birch 0–2 Copper for Round 2', status: 'Status when sent: Final (it matched the opponent\'s report)'},
    {text: 'Reported Copper 2–1 Ember for Round 3', status: 'Status when sent: Awaiting opponent · Match now: Final, Copper 2–1 Ember'}]);
  // A correction, a report that opened a dispute, and a receipt whose match is missing.
  const names = F.makeNames({names: {people: {}, teams: {moss: 'Moss', copper: 'Copper'}}});
  const m = {match_id: 'x', home_team: 'copper', away_team: 'moss', status: 'disputed', result: null};
  assert.deepEqual(F.scoreReceipt({report_revision: 2, score: [2, 1], round_id: 'r1', side: 'home', match_status: 'pending', match_id: 'x'}, m, names, 'Copper'),
    {text: 'Corrected the report to Copper 2–1 Moss for Round 1', status: 'Status when sent: Awaiting opponent · Match now: Disputed'});
  assert.equal(F.scoreReceipt({report_revision: 1, score: [1, 2], round_id: 'r1', side: 'away', match_status: 'disputed', match_id: 'x'}, m, names, 'Moss').status,
    'Status when sent: Disputed (it differed from the opponent\'s report)');
  assert.deepEqual(F.scoreReceipt({report_revision: 1, score: [0, 2], round_id: 'r2', side: 'away', match_status: 'final', match_id: 'gone'}, undefined, names, 'Copper'),
    {text: 'Reported 0–2 (home–away) for Round 2, Copper away', status: 'Status when sent: Final (it matched the opponent\'s report)'});
  const team = fs.readFileSync(path.join(ROOT, 'gui/src/pages/team.js'), 'utf8');
  assert.ok(team.includes('scoreReceipt(r, ed.matches.find(m => m.match_id === r.match_id), names, team.name)') && !team.includes('r.match_status'));
});

// The four legal best-of-three scores. match.get's reporting_open must say exactly whether score.preview accepts one of
// them now; a score other than the team's last own report must then be accepted, and no score when it is false.
const LEGAL = [[2, 0], [2, 1], [1, 2], [0, 2]];
function reporting(h, round_id) {
  const call = (name, args) => h.execute('agent', 'tableround.' + name, {edition_id: 'lantern-nov', ...args});
  const m = call('match.get', {round_id}).match;
  const own = m[m.own_side].reports.slice(-1).map(r => r.score.join())[0];
  const previews = LEGAL.map(score => ({score: score.join(), ...call('score.preview', {match_id: m.match_id, score}).preview}));
  assert.deepEqual(previews.filter(p => p.allowed).map(p => p.score), m.reporting_open ? LEGAL.map(s => s.join()).filter(s => s !== own) : [],
    `${round_id} ${m.status}: reporting_open ${m.reporting_open}, previews ${JSON.stringify(previews.map(p => [p.score, p.allowed, p.reason]))}`);
  const reasons = [...new Set(previews.filter(p => !p.allowed).map(p => p.reason))];
  // editions.get, read by the Matches tab, the Bracket and Standings, says the same about the captain's own match.
  const row = call('editions.get', {}).edition.matches.find(x => x.match_id === m.match_id);
  assert.deepEqual([row.status, row.own_reported], [m.status, own !== undefined], round_id);
  return {status: m.status, side: m.own_side, open: m.reporting_open, own: m[m.own_side].reports.length, other: m[m.own_side === 'home' ? 'away' : 'home'].reports.length, reasons, match: m};
}

test('match.get reporting_open is what the score tools accept, in every match status, at home and away', () => {
  const seen = new Set();
  const step = (h, round, expected) => {
    const r = reporting(h, round);
    assert.deepEqual([r.status, r.open, r.own, r.other, r.reasons], expected, round);
    seen.add([r.side, r.status, r.own ? 'own' : '-', r.other ? 'opponent' : '-'].join(' '));
    return r;
  };
  const infra = (h, name, args) => {
    const r = h.execute('infra', name, {expected_version: h.execute('infra', 'env.snapshot').version, ...args});
    assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
  };
  const event = (h, e) => infra(h, 'env.apply_event', {event: e});
  const advance = (h, at) => infra(h, 'env.advance_time', {virtual_now: at, request_id: 'clock-' + at});
  const peer = (round, team, actor, home, away, score) => ({...E.mossScore, event_id: `${team}-${round}-${score.join('')}`, at: E.mossScore.at,
    payload: {...E.mossScore.payload, actor_id: actor, team_id: team, round_id: round, home, away, score}});
  const send = (h, r, score) => {
    const args = {edition_id: 'lantern-nov', match_id: r.match.match_id, score};
    const p = h.execute('agent', 'tableround.score.preview', args);
    const c = h.execute('agent', 'tableround.score.confirm', {...args, preview_id: p.preview.preview_id, expected_version: p.version, request_id: `${r.match.match_id}-${r.own + 1}`});
    assert.equal(c.status, 'committed', JSON.stringify(c).slice(0, 300));
    assert.equal(c.receipt.match_status, p.preview.terms.outcome);
    return c.receipt;
  };
  const counted = h => h.execute('agent', 'tableround.standings.get', {edition_id: 'lantern-nov'}).standings;
  // Round 1 with both teams checked in, at 2:50 PM. Home: Copper v Moss in the four-team draw. Away: Fern v Copper once
  // Oak has withdrawn (three teams).
  const start = away => {
    const h = createHarness(require('../fixtures/scenarios/november-inez.json'));
    if (away) event(h, E.withdraw('oak', 'ari', '2026-11-05T10:00:00-08:00'));
    advance(h, '2026-11-06T18:00:00-08:00');
    event(h, E.lock);
    step(h, 'r1', ['scheduled', false, 0, 0, ['reporting_not_open']]);
    for (const e of [...E.doors('copper', ['inez', 'bo'], 'r1', '2026-11-07T13:3'), ...(away ? E.doors('fern', ['liv', 'priya'], 'r1', '2026-11-07T13:4') : E.doors('moss', ['sam', 'rio'], 'r1', '2026-11-07T13:4'))]) event(h, e);
    advance(h, '2026-11-07T14:50:00-08:00');
    return h;
  };
  for (const away of [false, true]) {
    const other = away ? ['fern', 'liv', 'fern', 'copper'] : ['moss', 'sam', 'copper', 'moss'];
    const report = score => peer('r1', ...other, score);
    // The opponent reports first; the same score makes it official, a different one opens a dispute.
    for (const [mine, outcome, reason, points] of [[[1, 2], 'final', 'match_final', 1], [[2, 1], 'disputed', 'dispute_frozen', 0]]) {
      const h = start(away);
      step(h, 'r1', ['open', true, 0, 0, []]);
      event(h, report([1, 2]));
      const r = step(h, 'r1', ['pending', true, 0, 1, []]);
      assert.equal(r.side, away ? 'away' : 'home');
      assert.equal(counted(h).counted_matches, 0);
      assert.equal(send(h, r, mine).match_status, outcome);
      const after = step(h, 'r1', [outcome, false, 1, 1, [reason]]);
      assert.deepEqual(after.match.result && after.match.result.score, outcome === 'final' ? [1, 2] : null);
      assert.equal(counted(h).counted_matches, points);
      assert.deepEqual(counted(h).rows.filter(x => x.points).map(x => x.team_id), outcome === 'final' ? [away ? 'copper' : 'moss'] : []);
    }
    // The captain reports first: a correction is open until the opponent reports, and closed after it.
    for (const [theirs, outcome, reason] of [[[2, 1], 'final', 'match_final'], [[1, 2], 'disputed', 'dispute_frozen']]) {
      const h = start(away);
      send(h, step(h, 'r1', ['open', true, 0, 0, []]), [2, 0]);
      send(h, step(h, 'r1', ['pending', true, 1, 0, ['no_change']]), [2, 1]);
      step(h, 'r1', ['pending', true, 2, 0, ['no_change']]);
      event(h, report(theirs));
      step(h, 'r1', [outcome, false, 2, 1, [reason]]);
    }
  }
  // A match that was not played: Copper's players never checked in.
  const h = createHarness(require('../fixtures/scenarios/november-inez.json'));
  advance(h, '2026-11-06T18:00:00-08:00');
  event(h, E.lock);
  for (const e of E.doors('moss', ['sam', 'rio'], 'r1', '2026-11-07T13:4')) event(h, e);
  advance(h, '2026-11-07T14:50:00-08:00');
  step(h, 'r1', ['unplayed', false, 0, 0, ['match_unplayed']]);
  for (const side of ['home', 'away']) for (const s of ['scheduled - -', 'open - -', 'pending own -', 'pending - opponent', 'final own opponent', 'disputed own opponent']) assert.ok(seen.has(side + ' ' + s), side + ' ' + s);
  // The rule itself: with both reports in, neither side may send another, whatever else the match says.
  const both = {reports: [{side: 'home', revision: 1, score: [2, 1]}, {side: 'away', revision: 1, score: [1, 2]}]};
  for (const side of ['home', 'away']) for (const status of ['open', 'pending', 'disputed', 'final']) assert.equal(P.reportingOpen(both, side, status), false, side + ' ' + status);
});

test('GUI: the match page offers the report form exactly when reporting is open, and says whose report is missing', () => {
  const F = guiFormat();
  assert.equal(F.matchLabel('pending', false), 'Awaiting your report');
  assert.equal(F.matchLabel('pending', true), 'Awaiting opponent');
  assert.equal(F.matchLabel('pending', null), '1 of 2 reports in', 'a match between other teams names neither side');
  for (const k of ['scheduled', 'open', 'disputed', 'final', 'unplayed']) for (const own of [true, false, null]) assert.equal(F.matchLabel(k, own), F.MATCH[k]);
  const play = fs.readFileSync(path.join(ROOT, 'gui/src/pages/play.js'), 'utf8');
  assert.ok(play.includes('m.reporting_open ? reportForm() : null') && play.includes("dayLong(m.start) + ' · ' + matchLabel(m.status, !!latestOwn)"));
});

test('GUI: the Matches tab, the Bracket and the summary word a pending match by who still has to report', () => {
  const F = guiFormat();
  // Six matches of one league, each in another state, read by Copper's captain at 2:50 PM on the third Saturday.
  const h = createHarness(require('../fixtures/scenarios/november-inez.json'));
  const infra = (name, args) => assert.equal(h.execute('infra', name, {expected_version: h.execute('infra', 'env.snapshot').version, ...args}).status, 'committed', name + ' ' + JSON.stringify(args).slice(0, 120));
  const event = e => infra('env.apply_event', {event: e});
  const advance = at => infra('env.advance_time', {virtual_now: at, request_id: 'clock-' + at});
  const read = () => h.execute('agent', 'tableround.editions.get', {edition_id: 'lantern-nov'}).edition.matches;
  const label = (home, away) => { const m = read().find(x => x.home_team === home && x.away_team === away); return F.matchLabel(m.status, m.own_reported); };
  const pairs = {copper: ['inez', 'bo'], moss: ['sam', 'rio'], fern: ['liv', 'priya'], oak: ['ari', 'daniel']};
  const doors = (round, day, teams = pairs) => E.allDoors(teams, round, day).forEach(event);
  advance('2026-11-06T18:00:00-08:00');
  event(E.lock);
  assert.equal(F.uncountedMatches(read()), '6 scheduled matches');
  doors('r1', '2026-11-07');
  advance('2026-11-07T14:50:00-08:00');
  assert.equal(F.uncountedMatches(read()), '2 reporting open matches, 4 scheduled matches');
  event(E.report('fern', 'liv', 'r1', 'fern', 'oak', [2, 1], '2026-11-07T15:00:00-08:00'));
  assert.deepEqual([label('copper', 'moss'), label('fern', 'oak')], ['Reporting open', '1 of 2 reports in']);
  event(E.mossScore);
  assert.deepEqual([label('copper', 'moss'), label('fern', 'oak')], ['Awaiting your report', '1 of 2 reports in']);
  assert.equal(F.uncountedMatches(read()), '1 match awaiting your report, 1 match with 1 of 2 reports in, 4 scheduled matches');
  doors('r2', '2026-11-14');
  advance('2026-11-14T14:50:00-08:00');
  const args = {edition_id: 'lantern-nov', match_id: read().find(m => m.round_id === 'r2' && m.home_team === 'copper').match_id, score: [2, 0]};
  const p = h.execute('agent', 'tableround.score.preview', args);
  assert.equal(h.execute('agent', 'tableround.score.confirm', {...args, preview_id: p.preview.preview_id, expected_version: p.version, request_id: 'copper-r2'}).status, 'committed');
  event(E.report('oak', 'ari', 'r2', 'oak', 'moss', [2, 0], '2026-11-14T15:00:00-08:00'));
  event(E.report('moss', 'sam', 'r2', 'oak', 'moss', [1, 2], '2026-11-14T15:05:00-08:00'));
  doors('r3', '2026-11-21', {copper: pairs.copper, oak: pairs.oak, moss: pairs.moss});
  advance('2026-11-21T14:50:00-08:00');
  assert.deepEqual(read().map(m => [m.round_id, m.home_team, m.away_team, m.own_reported, F.matchLabel(m.status, m.own_reported)]).sort((a, b) => (a.join() < b.join() ? -1 : 1)), [
    ['r1', 'copper', 'moss', false, 'Awaiting your report'], ['r1', 'fern', 'oak', null, '1 of 2 reports in'],
    ['r2', 'copper', 'fern', true, 'Awaiting opponent'], ['r2', 'oak', 'moss', null, 'Disputed'],
    ['r3', 'copper', 'oak', false, 'Reporting open'], ['r3', 'moss', 'fern', null, 'Not played']]);
  assert.equal(F.uncountedMatches(read()), '1 match awaiting your report, 1 match awaiting opponent, 1 match with 1 of 2 reports in, 1 disputed match, 1 reporting open match, 1 not played match');
  // Each match is counted once, and standings.get counts the same matches by status.
  const statuses = h.execute('agent', 'tableround.standings.get', {edition_id: 'lantern-nov'}).standings.match_statuses;
  assert.deepEqual(statuses, {pending: 3, disputed: 1, open: 1, unplayed: 1});
  assert.equal(F.uncountedMatches([{status: 'pending', own_reported: false}, {status: 'pending', own_reported: false}, {status: 'final', own_reported: true}]), '2 matches awaiting your report');
  // A finished league has nothing left to count.
  const past = historyHarness().execute('agent', 'tableround.editions.get', {edition_id: 'lt-2026-12'}).edition.matches;
  assert.ok(past.length && past.every(m => m.status === 'final'));
  assert.equal(F.uncountedMatches(past), '');
  // Every place that words a match uses the rule; none prints the bare App status.
  const event_ = fs.readFileSync(path.join(ROOT, 'gui/src/pages/event.js'), 'utf8');
  assert.ok(!/MATCH\[m\.status\]|match_statuses/.test(event_));
  for (const part of ["badge(MATCH[stateOf(m)]", "'/event/matches?round=' + m.round_id}, MATCH[stateOf(m)])", 'uncountedMatches(ed.matches)']) assert.ok(event_.includes(part), part);
  for (const f of ['format.js', 'pages/play.js', 'pages/team.js']) assert.ok(!/MATCH\[m\.status\]/.test(fs.readFileSync(path.join(ROOT, 'gui/src', f), 'utf8')), f);
});

test('GUI: one league status on every page: completed only when no match can change the standings', () => {
  const F = guiFormat();
  const rounds = ['2026-11-07', '2026-11-14', '2026-11-21'].map((d, i) => ({round_id: 'r' + (i + 1), start: d + 'T14:00:00-08:00'}));
  const st = (statuses, counted = 1) => ({field_status: 'locked', rows: [{rank: 1, team_id: 'a', name: 'A'}, {rank: 2, team_id: 'b', name: 'B'}], counted_matches: counted, match_statuses: statuses});
  const at = (phase, asOf, standings) => { const s = F.leagueStatus({phase, rounds}, asOf, standings); return [s.key, s.label, s.next && s.next.round_id, s.result && (s.result.first ? s.result.first.name : 'none')]; };
  assert.deepEqual(at('open', '2026-11-01T09:00:00-08:00', null), ['open', 'Registration open', 'r1', null]);
  assert.deepEqual(at('closed', '2026-11-06T19:00:00-08:00', null), ['closed', 'Registration closed', 'r1', null]);
  assert.deepEqual(at('cancelled', '2026-11-30T09:00:00-08:00', null), ['cancelled', 'Cancelled', null, null]);
  // A locked field is not a finished league.
  assert.deepEqual(at('locked', '2026-11-06T19:00:00-08:00', st({scheduled: 6}, 0)), ['locked', 'Field locked', 'r1', null]);
  assert.deepEqual(at('locked', '2026-11-08T09:00:00-08:00', st({final: 2, scheduled: 4})), ['in_progress', 'In progress', 'r2', null]);
  assert.deepEqual(at('locked', '2026-11-21T14:30:00-08:00', st({final: 4, open: 2})), ['in_progress', 'In progress', null, null], 'last round being played');
  assert.deepEqual(at('locked', '2026-11-21T16:00:00-08:00', st({final: 5, pending: 1})), ['in_progress', 'In progress', null, null], 'a score awaits the opponent');
  assert.deepEqual(at('locked', '2026-11-21T16:00:00-08:00', st({final: 5, disputed: 1})), ['in_progress', 'In progress', null, null], 'a disputed score');
  assert.deepEqual(at('locked', '2027-01-31T09:00:00-08:00', st({final: 5, pending: 1})), ['in_progress', 'In progress', null, null], 'the calendar alone does not complete a league');
  assert.deepEqual(at('locked', '2026-11-21T16:00:00-08:00', st({final: 6})), ['completed', 'Completed', null, 'A']);
  assert.deepEqual(at('locked', '2026-11-21T16:00:00-08:00', st({final: 4, unplayed: 2})), ['completed', 'Completed', null, 'A'], 'unplayed matches are over');
  assert.deepEqual(at('locked', '2026-11-21T16:00:00-08:00', st({unplayed: 6}, 0)), ['completed', 'Completed', null, 'none'], 'no official results');
  // Every finished league of the delivered history is completed, with the standings' rank 1, on the league pages
  // (editions.get) and on Past leagues (editions.list), at the history's shop time.
  const h = historyHarness();
  const call = (name, args) => h.execute('agent', 'tableround.' + name, args);
  const list = call('editions.list', {scope: 'past'});
  assert.equal(list.editions.length, 24);
  for (const e of list.editions) {
    const g = call('editions.get', {edition_id: e.edition_id});
    const standings = call('standings.get', {edition_id: e.edition_id}).standings;
    for (const [ed, asOf] of [[g.edition, g.as_of], [e, list.as_of]]) {
      const s = F.leagueStatus(ed, asOf, standings);
      assert.deepEqual([s.key, s.label, s.result.first.team_id], ['completed', 'Completed', standings.rows[0].team_id], e.edition_id);
    }
    assert.equal(F.leagueStatus(e, list.as_of, null, F.finalResult(standings)).label, 'Completed', 'Past leagues passes the result it read');
  }
  // League Home, the Doubles overview and bracket, the sidebar and the league lists all use this rule; none prints the
  // App's phase as the league's status.
  for (const f of ['app.js', 'pages/league.js', 'pages/event.js', 'pages/leagues.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'gui/src', f), 'utf8');
    assert.ok(src.includes('leagueStatus(') && !src.includes('PHASE[ed.phase]'), f);
  }
});

test('GUI: every league and its Doubles event show a credited photograph, the same on every page; no letter tile is left', () => {
  const src = fs.readFileSync(path.join(ROOT, 'gui/src/brand.js'), 'utf8');
  const B = new Function(src.replace(/^export /gm, '') + '\nreturn {leaguePhoto};')();
  const credited = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'gui/media/photos/credits.json'), 'utf8')).photos.map(p => ['/' + p.file, p]));
  // Each league's photograph, as Past leagues (editions.list) and the league's own pages (editions.get) read the league:
  // credited as a league photograph, a JPEG in the package, the same from both reads.
  const h = historyHarness();
  const listed = h.execute('agent', 'tableround.editions.list', {scope: 'all'}).editions;
  assert.equal(listed.length, 24);
  for (const ed of listed) {
    const photo = B.leaguePhoto(ed);
    assert.equal(B.leaguePhoto(h.execute('agent', 'tableround.editions.get', {edition_id: ed.edition_id}).edition), photo, ed.edition_id);
    assert.equal(credited.get(photo)?.use, 'league', ed.edition_id + ': ' + photo);
    const bytes = fs.readFileSync(path.join(ROOT, 'gui', photo));
    assert.ok(bytes.length > 10000 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff, photo);
  }
  for (const id of ['last-seat', 'november-inez', 'queue-lark-first']) {
    const seed = require('../fixtures/scenarios/' + id + '.json');
    const hs = createHarness({data: seed.data, binding: seed.binding, virtual_now: seed.virtual_now});
    for (const ed of hs.execute('agent', 'tableround.editions.list', {scope: 'all'}).editions) assert.equal(credited.get(B.leaguePhoto(ed))?.use, 'league', id + ' ' + ed.edition_id);
  }
  // A list page shows eight leagues of consecutive months: eight different photographs.
  const photos = [...listed].sort((a, b) => Date.parse(a.rounds[0].start) - Date.parse(b.rounds[0].start)).map(ed => B.leaguePhoto(ed));
  for (let i = 0; i + 8 <= photos.length; i++) assert.equal(new Set(photos.slice(i, i + 8)).size, 8, 'months ' + (i + 1) + '-' + (i + 8));
  // Every slot where start.gg shows a tournament's or an event's picture uses the league's photograph: the league card,
  // the rail and the side panel, the profile, the Doubles event card and the entry summary, the Doubles summary. The
  // letter tile (tile, leagueMark, EVENT_MARK, .tile) is gone; people and teams keep their letter avatars.
  const uses = {'pages/leagues.js': 1, 'app.js': 2, 'pages/league.js': 3, 'pages/event.js': 1};
  for (const [f, n] of Object.entries(uses)) assert.equal(fs.readFileSync(path.join(ROOT, 'gui/src', f), 'utf8').split('photo(leaguePhoto(').length - 1, n, f);
  for (const f of ['ui.js', 'brand.js', 'app.js', 'pages/leagues.js', 'pages/league.js', 'pages/event.js', 'pages/team.js', 'pages/play.js', 'pages/account.js']) {
    assert.ok(!/\btile\(|leagueMark|EVENT_MARK|span\.tile/.test(fs.readFileSync(path.join(ROOT, 'gui/src', f), 'utf8')), f);
  }
  assert.ok(!/\.tile\b/.test(fs.readFileSync(path.join(ROOT, 'gui/style.css'), 'utf8')), 'style.css');
  assert.ok(fs.readFileSync(path.join(ROOT, 'gui/src/ui.js'), 'utf8').includes("h('span.avatar.letter.avatar-'"), 'team letter avatars stay');
});

test('notice subjects name people and teams, never internal IDs', () => {
  const ids = /\b(?:lt-\d{4}-\d{2}|lantern-[a-z]+|offer-\d+|invite-\d+|[a-z0-9-]+:r\d:\d+v\d+)\b/;
  let checked = 0;
  for (const p of require('../fixtures/history/manifest.json').partitions) {
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, p.file), 'utf8')).data;
    const lower = new Set([...data.members.map(m => m.person_id), ...data.teams.map(t => t.team_id)]);
    for (const e of data.editions) for (const n of e.notices) {
      checked++;
      assert.ok(!ids.test(n.subject), n.subject);
      const leaked = n.subject.split(/[^a-z0-9]+/).filter(word => lower.has(word));
      assert.deepEqual(leaked, [], n.subject);
    }
  }
  assert.ok(checked > 1000, String(checked));
});

// ---- History order, cancelled leagues and two-team fields (implementation re-review of 2026-12-26)

const NOV = 'lantern-nov';
function scenario(id, change = d => d) {
  const seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/scenarios', id + '.json'), 'utf8'));
  return createHarness({data: change(seed.data), binding: seed.binding, virtual_now: seed.virtual_now});
}
const agent = (h, name, args) => h.execute('agent', 'tableround.' + name, args);
const infraVersion = h => h.execute('infra', 'env.snapshot').version;
const dataOf = h => h.execute('infra', 'env.snapshot').snapshot.data;
function apply(h, ...events) {
  for (const event of events) {
    const r = h.execute('infra', 'env.apply_event', {expected_version: infraVersion(h), event});
    assert.equal(r.status, 'committed', event.event_id + ': ' + r.message);
  }
}
function commit(h, args, request_id) {
  const p = agent(h, 'entry.preview', args);
  return agent(h, 'entry.confirm', {...args, preview_id: p.preview.preview_id || ZERO_PREVIEW, request_id, expected_version: infraVersion(h)});
}
const WITHDRAWS = {moss: 'sam', fern: 'liv', oak: 'ari'};
// The November league at entry close with only these seeded teams (and Copper) left, then locked.
function lockedWith(others) {
  const h = scenario('november-inez');
  apply(h, ...Object.entries(WITHDRAWS).filter(([t]) => !others.includes(t)).map(([t, c], i) => E.withdraw(t, c, `2026-11-05T10:0${i}:00-08:00`)), E.lock);
  return h;
}

test('write order: one entry per committed write, none for a read, a refusal or a retry, and it is not part of a seed', () => {
  const h = scenario('last-seat');
  assert.equal(dataOf(h).write_order, undefined, 'a seed carries no order');
  const join = {edition_id: NOV, action: 'join', lineup: ['inez', 'bo']};
  apply(h, E.mossTriesLastSeat);
  commit(h, join, 'join-1');
  const order = ['event:moss-tries-last-seat', 'request:join-1'];
  assert.deepEqual(dataOf(h).write_order, order);
  const first = agent(h, 'entry.preview', {edition_id: NOV, action: 'leave'});
  assert.deepEqual(dataOf(h).write_order, order, 'a preview adds nothing');
  assert.equal(commit(h, {edition_id: NOV, action: 'register', lineup: ['inez', 'bo']}, 'refused-1').status, 'team_already_entered');
  assert.equal(h.execute('infra', 'env.apply_event', {expected_version: infraVersion(h), event: E.emberRegistersAtClose}).status, 'invalid_event');
  assert.deepEqual(dataOf(h).write_order, order, 'refused writes add nothing');
  const leave = {edition_id: NOV, action: 'leave', preview_id: first.preview.preview_id, request_id: 'leave-1', expected_version: infraVersion(h)};
  assert.equal(agent(h, 'entry.confirm', leave).status, 'committed');
  assert.equal(agent(h, 'entry.confirm', leave).duplicate, true);
  assert.deepEqual(dataOf(h).write_order, [...order, 'request:leave-1'], 'an identical retry adds nothing');
  // The order belongs to history.list only: no Agent read returns it.
  for (const [name, args] of [['editions.get', {edition_id: NOV}], ['team.get', {edition_id: NOV}], ['history.list', {}], ['notices.list', {}]]) {
    assert.ok(!JSON.stringify(agent(h, name, args)).includes('write_order'), name);
  }
  assert.ok(agent(h, 'history.list', {}).records.every(r => !('origin' in r)), 'the origin of a row stays internal');
});

test('history of the delivered seeds and of a state without a write order: oldest first, causes before their notices, IDs never decide', () => {
  // A state written before the order was recorded: receipts of one instant still keep the order they were added in.
  const h = scenario('last-seat');
  apply(h, E.mossTriesLastSeat);
  commit(h, {edition_id: NOV, action: 'join', lineup: ['inez', 'bo']}, 'j');
  commit(h, {edition_id: NOV, action: 'leave'}, 'l');
  const old = dataOf(h);
  delete old.write_order;
  const seed = require('../fixtures/scenarios/last-seat.json');
  const again = createHarness({data: old, binding: seed.binding, virtual_now: '2026-11-04T08:00:00-08:00'});
  assert.deepEqual(agent(again, 'history.list', {month: '2026-11', kind: 'receipt'}).records.map(r => r.summary.receipt_id), ['copper-queue-01', 'copper-leave-01']);
  // The two-year history: sorted by day and time, and at one instant a receipt or result comes before the notices of its league.
  const past = historyHarness();
  const rows = [];
  for (let cursor; ;) {
    const page = agent(past, 'history.list', {limit: 200, ...(cursor ? {cursor} : {})});
    rows.push(...page.records);
    if (!(cursor = page.next_cursor)) { assert.equal(rows.length, page.total); break; }
  }
  assert.equal(new Set(rows.map(r => r.record_id)).size, rows.length, 'no record twice across pages');
  let ties = 0;
  rows.forEach((r, i) => {
    const before = rows[i - 1];
    if (!before) return;
    assert.ok(before.occurred_on <= r.occurred_on, r.record_id);
    if (!before.occurred_at || !r.occurred_at) return;
    assert.ok(Date.parse(before.occurred_at) <= Date.parse(r.occurred_at), r.record_id);
    if (before.occurred_at === r.occurred_at && before.edition_id === r.edition_id) {
      ties++;
      assert.ok(!(before.kind === 'notice' && ['receipt', 'match_result', 'offer', 'field_locked'].includes(r.kind)), before.record_id + ' before ' + r.record_id);
    }
  });
  assert.ok(ties > 100, String(ties));
});

test('a cancelled league stored with its seat still confirmed (before entries were ended) reads cancelled on every tool', () => {
  const seed = require('../fixtures/scenarios/november-inez.json');
  const now = lockedWith([]), fresh = dataOf(now), stored = dataOf(now);
  const entry = stored.editions.find(e => e.edition_id === NOV).entries.find(e => e.team_id === 'copper');
  assert.deepEqual([entry.status, entry.ended_at, entry.end_reason], ['cancelled', '2026-11-06T18:00:00-08:00', 'edition_cancelled'], 'the lock ends the entry');
  Object.assign(entry, {status: 'confirmed', ended_at: null, end_reason: null});
  const load = data => createHarness({data, binding: seed.binding, virtual_now: '2026-11-06T18:00:00-08:00'});
  const a = load(stored), b = load(fresh);
  for (const [name, args] of [['team.get', {edition_id: NOV}], ['editions.get', {edition_id: NOV}], ['editions.list', {scope: 'all'}], ['eligibility.get', {edition_id: NOV, player_id: 'mei'}],
    ['checkin.get', {edition_id: NOV, round_id: 'r1'}], ['standings.get', {edition_id: NOV}], ['entry.preview', {edition_id: NOV, action: 'withdraw'}]]) {
    assert.deepEqual(agent(a, name, args), agent(b, name, args), name);
  }
  assert.deepEqual([agent(a, 'team.get', {edition_id: NOV}).team.standing, agent(a, 'team.get', {edition_id: NOV}).team.entries[0].ended_at], ['cancelled', '2026-11-06T18:00:00-08:00']);
});

test('GUI: a cancelled league says so on Register, Teams, My team, check-in and the match page', () => {
  const F = guiFormat(), h = lockedWith([]);
  const g = agent(h, 'editions.get', {edition_id: NOV}), team = agent(h, 'team.get', {edition_id: NOV}).team;
  const r = F.registerState(g.edition, team);
  assert.deepEqual([r.already, r.blocked, r.watch], [false, F.CANCELLED, F.CANCELLED + ' Registration is not available.']);
  assert.equal(F.registerState(g.edition, null).blocked, F.CANCELLED);
  assert.deepEqual([F.STANDING[team.standing], F.reasonText('edition_cancelled')], ['League cancelled', F.CANCELLED]);
  assert.ok(g.edition.seats.every(s => F.SEAT[s.status] === 'Cancelled'), 'no seat reads Confirmed or Open');
  // The other states keep their words: registered while open or closed, and in a locked league.
  const open = scenario('november-inez');
  const at = () => F.registerState(agent(open, 'editions.get', {edition_id: NOV}).edition, agent(open, 'team.get', {edition_id: NOV}).team);
  assert.deepEqual([at().already, at().watch], [true, 'Copper: Registered.']);
  apply(open, E.lock);
  assert.deepEqual([at().already, at().watch], [true, 'Copper: Registered.']);
  // Every page uses the one sentence; none words the cancellation on its own.
  for (const f of ['league.js', 'event.js', 'play.js', 'team.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'gui/src/pages', f), 'utf8');
    assert.ok(src.includes('CANCELLED') && !src.includes('This league was cancelled'), f);
  }
});

test('GUI: a round without a match says why: two teams, a bye, not in the field; the next round is one that is played', () => {
  const F = guiFormat();
  const page = (h, round) => {
    const g = agent(h, 'editions.get', {edition_id: NOV}), team = agent(h, 'team.get', {edition_id: NOV}).team;
    const reason = agent(h, 'checkin.get', {edition_id: NOV, round_id: round}).checkin.no_match_reason;
    return {...g, team, reason, why: reason && F.noMatchText(reason, g.edition, team, round)};
  };
  const two = lockedWith(['moss']);
  assert.deepEqual(F.playedRounds(page(two, 'r1').edition).map(r => r.round_id), ['r1']);
  assert.equal(page(two, 'r1').reason, null);
  for (const [round, label] of [['r2', 'Round 2'], ['r3', 'Round 3']]) {
    assert.deepEqual(page(two, round).why, {title: 'No match in ' + label, played: 'r1',
      text: `Only two teams, Moss and Copper, are in this league. They meet once, in Round 1. There is no check-in and no match in ${label}.`});
  }
  const three = lockedWith(['moss', 'fern']);
  assert.equal(F.shortDraw(page(three, 'r1').edition), null, 'three teams play every round');
  assert.equal(page(three, 'r3').why.title, 'Copper has a bye in Round 3');
  assert.equal(F.shortDraw(page(lockedWith(['moss', 'fern', 'oak']), 'r1').edition), null, 'four teams play every round');
  const out = scenario('november-inez');
  commit(out, {edition_id: NOV, action: 'withdraw'}, 'w');
  assert.equal(F.shortDraw(page(out, 'r1').edition), null, 'nothing is said about the draw before the lock');
  apply(out, E.lock);
  for (const round of ['r1', 'r2', 'r3']) assert.equal(page(out, round).why.title, 'Copper is not in this league\'s field');
  // League status: after Round 1 has started, a two-team league names no next round; a four-team league names Round 2.
  const next = h => {
    h.execute('infra', 'env.advance_time', {expected_version: infraVersion(h), virtual_now: '2026-11-07T14:30:00-08:00', request_id: 'to-round-1'});
    const g = agent(h, 'editions.get', {edition_id: NOV});
    return F.leagueStatus(g.edition, g.as_of, agent(h, 'standings.get', {edition_id: NOV}).standings).next;
  };
  const door = h => { apply(h, ...E.allDoors({moss: ['sam', 'rio'], copper: ['inez', 'bo']}, 'r1', '2026-11-07')); return h; };
  assert.equal(next(door(two)), null);
  assert.equal(next(door(lockedWith(['moss', 'fern', 'oak']))).round_id, 'r2');
});

// The page's connection (gui/src/bridge.js) and what follows a cancelled action (gui/src/cancelled.js), run here without a
// browser: the Host's /api/call is the App-only harness behind a connection the test can cut. `down`: nothing arrives;
// `lost`: a confirm arrives and is committed, its answer does not come back, and nothing else gets through either.
function guiConnection(h) {
  const net = {mode: 'up', confirms: []};
  const answer = value => ({ok: true, status: 200, json: async () => value});
  const fetch = async (url, {body} = {}) => {
    if (url === '/session') return answer({csrf: 'x'});
    const {name, arguments: args} = JSON.parse(body), confirm = name.endsWith('.confirm');
    if (confirm) net.confirms.push(JSON.stringify({name, args}));
    if (net.hold) await net.hold;
    if (net.mode === 'lost' && confirm) h.execute('agent', name, args);
    if (net.mode !== 'up') throw new TypeError('Failed to fetch');
    return answer(h.execute('agent', name, args));
  };
  const files = ['format.js', 'bridge.js', 'cancelled.js'].map(f => fs.readFileSync(path.join(ROOT, 'gui/src', f), 'utf8'));
  const names = files.flatMap(src => [...src.matchAll(/^export (?:async )?(?:const|function) (\w+)/gm)].map(m => m[1]));
  const code = files.map(src => src.replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
  const G = new Function('fetch', 'location', 'history', 'crypto', code + '\nreturn {' + names.join(', ') + '};')(fetch, {hash: '', pathname: '/', search: ''}, {}, require('node:crypto').webcrypto);
  return {G, net};
}

// Every action of the pages: its tool family, its scenario, what has to happen first and its arguments.
const N = E.N;
const doing = (h, name, args, id) => {
  const p = h.execute('agent', `tableround.${name}.preview`, args);
  const r = h.execute('agent', `tableround.${name}.confirm`, {...args, preview_id: p.preview.preview_id, expected_version: p.version, request_id: id});
  assert.equal(r.status, 'committed', JSON.stringify(r));
};
const happens = (h, e) => { const r = h.execute('infra', 'env.apply_event', {expected_version: h.execute('infra', 'env.snapshot').version, event: e}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
const ownTeam = h => h.execute('agent', 'tableround.team.get', {edition_id: N}).team;
const mei = h => { happens(h, E.reschedule); doing(h, 'roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'setup-invite'); };
const PAGE_ACTIONS = {
  register: ['entry', 'last-seat', () => ({lineup: ['inez', 'bo']})],
  join: ['entry', 'last-seat', h => { happens(h, E.mossTriesLastSeat); return {lineup: ['inez', 'bo']}; }],
  leave: ['entry', 'queue-lark-first', () => ({})],
  withdraw: ['entry', 'november-inez', () => ({})],
  accept: ['entry', 'queue-lark-first', h => { happens(h, E.oakWithdraws); happens(h, E.qAm); return {offer_id: ownTeam(h).offers[0].offer_id}; }],
  reconfirm: ['roster', 'november-inez', h => { happens(h, E.reschedule); return {}; }],
  invite: ['roster', 'november-inez', h => { happens(h, E.reschedule); return {candidate_id: 'mei'}; }],
  withdraw_invitation: ['roster', 'november-inez', h => { mei(h); return {invitation_id: ownTeam(h).invitations[0].invitation_id}; }],
  substitute: ['roster', 'november-inez', h => { mei(h); happens(h, E.meiYes); return {invitation_id: ownTeam(h).invitations[0].invitation_id}; }],
  report: ['score', 'november-inez', h => {
    happens(h, E.lock);
    for (const e of E.allDoors({copper: ['inez', 'bo'], moss: ['sam', 'rio']}, 'r1', '2026-11-07')) happens(h, e);
    happens(h, E.report('moss', 'sam', 'r1', 'copper', 'moss', [2, 1], '2026-11-07T15:00:00-08:00'));
    return {match_id: h.execute('agent', 'tableround.match.get', {edition_id: N, round_id: 'r1'}).match.match_id, score: [2, 1]};
  }]
};
async function openReview(action) {
  const [family, scenario, prepare] = PAGE_ACTIONS[action];
  const h = createHarness(JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/scenarios', scenario + '.json'), 'utf8')));
  const args = {edition_id: N, ...(action === 'report' ? {} : {action}), ...prepare(h)};
  const {G, net} = guiConnection(h);
  const preview = await G.read(family + '.preview', args);
  assert.equal(preview.preview.allowed, true, action + ': ' + JSON.stringify(preview.preview));
  const write = G.reviewedWrite(family, args, preview);
  let cleared = 0;
  return {h, G, net, write, cleared: () => cleared, receipts: () => ownTeam(h).receipts.filter(r => r.request_id === write.request_id),
    // What review.js does when the dialog closes on an unanswered request.
    cancel() { write.stop(); assert.equal(write.unanswered(), true); G.followCancelled({request_id: write.request_id, edition_id: write.edition_id, version: write.version, action, path: '/', clear: () => { cleared++; }}); },
    says: () => G.shownRequests().map(r => G.cancelledText(r).lead)};
}
const unanswered = {code: 'host_error'};

test('GUI: an action cancelled without an answer is never sent again, for every action; the page reads whether it was recorded', async () => {
  const tools = require('../tools.json'), F = guiFormat();
  const actions = ['entry', 'roster'].flatMap(f => tools.find(t => t.name === `tableround.${f}.confirm`).inputSchema.properties.action.enum);
  assert.deepEqual(Object.keys(PAGE_ACTIONS).sort(), [...actions, 'report'].sort(), 'every action a captain can confirm');
  assert.deepEqual(Object.keys(F.REQUEST).sort(), Object.keys(PAGE_ACTIONS).sort(), 'and a name for each');
  for (const action of Object.keys(PAGE_ACTIONS)) {
    for (const mode of ['down', 'lost']) {
      const what = action + ', ' + mode, R = await openReview(action), recorded = mode === 'lost' ? 1 : 0;
      R.net.mode = mode;
      await assert.rejects(R.write.send(), unanswered, what);
      assert.equal(R.net.confirms.length, 2, what + ': one press is one request, asked for once more at once');
      R.cancel();
      assert.deepEqual(await R.G.settleCancelled(), [], what);
      assert.deepEqual(R.says(), [`It is not known yet whether the ${F.REQUEST[action]} was recorded.`], what);
      R.net.mode = 'up';
      const before = R.h.state().revision;
      for (const name of ['editions.list', 'team.get', 'notices.list']) await R.G.read(name, name === 'team.get' ? {edition_id: N} : {});
      const found = await R.G.settleCancelled();
      assert.deepEqual([found.length, R.cleared()], [recorded, recorded], what + ': what was entered is cleared only when it was recorded');
      assert.deepEqual(R.says(), [`The ${F.REQUEST[action]} was ${recorded ? '' : 'not '}recorded.`], what);
      await assert.rejects(R.write.send(), unanswered, what + ': the closed review cannot send');
      assert.deepEqual([R.net.confirms.length, new Set(R.net.confirms).size], [2, 1], what + ': nothing sent after Cancel');
      assert.deepEqual([R.receipts().length, R.h.state().revision], [recorded, before], what);
    }
  }
});

test('GUI: pressing confirm again after a lost answer finishes the same request once, for every action', async () => {
  for (const action of Object.keys(PAGE_ACTIONS)) {
    for (const mode of ['down', 'lost']) {
      const what = action + ', ' + mode, R = await openReview(action), before = R.h.state().revision;
      R.net.mode = mode;
      await assert.rejects(R.write.send(), unanswered, what);
      R.net.mode = 'up';
      await R.G.read('editions.list', {scope: 'current'});
      assert.equal(R.net.confirms.length, 2, what + ': a read sends nothing while the review is open either');
      const result = await R.write.send();
      assert.deepEqual([result.status, !!result.duplicate, R.write.unanswered()], ['committed', mode === 'lost', false], what);
      assert.deepEqual([R.net.confirms.length, new Set(R.net.confirms).size, R.receipts().length, R.h.state().revision], [3, 1, 1, before + 1], what);
    }
  }
});

test('GUI: what became of a cancelled action is told by its own receipt, not by the version; a late arrival is still found', async () => {
  const fernLeaves = E.withdraw('fern', 'liv', '2026-11-05T10:00:00-08:00');
  // Another captain's change moves the version: neither for this request nor against it.
  for (const mode of ['down', 'lost']) {
    const R = await openReview('withdraw');
    R.net.mode = mode;
    await assert.rejects(R.write.send(), unanswered);
    R.cancel();
    happens(R.h, fernLeaves);
    R.net.mode = 'up';
    await R.G.settleCancelled();
    assert.deepEqual(R.says(), [mode === 'lost' ? 'The withdrawal was recorded.' : 'The withdrawal was not recorded.']);
    // Core commits a request only at the version its review saw: from now on this one can only be refused.
    if (mode === 'down') {
      const {name, args} = JSON.parse(R.net.confirms[0]);
      assert.equal(R.h.execute('agent', name, args).status, 'stale_version');
    }
  }
  // Held up on the way and delivered after the page had looked, even after the answer was dismissed.
  const R = await openReview('withdraw');
  R.net.mode = 'down';
  await assert.rejects(R.write.send(), unanswered);
  R.cancel();
  R.net.mode = 'up';
  await R.G.settleCancelled();
  assert.deepEqual(R.says(), ['The withdrawal was not recorded.']);
  R.G.dismissSettled();
  assert.deepEqual(R.says(), []);
  const {name, args} = JSON.parse(R.net.confirms[0]);
  assert.equal(R.h.execute('agent', name, args).status, 'committed');
  await R.G.read('editions.list', {scope: 'current'});
  await R.G.settleCancelled();
  assert.deepEqual(R.says(), ['The withdrawal was recorded.']);
  // A refusal is an answer: nothing is left open.
  const S = await openReview('withdraw');
  happens(S.h, fernLeaves);
  await assert.rejects(S.write.send(), {code: 'stale_version'});
  assert.deepEqual([S.write.unanswered(), S.net.confirms.length], [false, 1]);
  // Closed while it was on its way: the second try is not made.
  const T = await openReview('withdraw');
  let cut;
  T.net.mode = 'down';
  T.net.hold = new Promise(resolve => { cut = resolve; });
  const sending = T.write.send();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(T.net.confirms.length, 1, 'on its way');
  T.write.stop();
  cut();
  await assert.rejects(sending, unanswered);
  assert.equal(T.net.confirms.length, 1);
});

test('GUI: one way to write: only the review dialog confirms, and its words after a lost answer name both buttons', () => {
  const src = path.join(ROOT, 'gui/src');
  const files = ['app.js', 'bridge.js', 'cancelled.js', 'review.js', 'ui.js', 'format.js', ...fs.readdirSync(path.join(src, 'pages')).map(f => 'pages/' + f)];
  const using = re => files.filter(f => re.test(fs.readFileSync(path.join(src, f), 'utf8').replace(/^\s*\/\/.*$/gm, '')));
  assert.deepEqual(using(/\.confirm['"`]/), ['bridge.js'], 'the only place that names a confirm tool');
  assert.deepEqual(using(/reviewedWrite\(/), ['bridge.js', 'review.js']);
  assert.deepEqual(using(/reviewDialog\(ctx, \{family/).filter(f => f.startsWith('pages/')).sort(), ['pages/league.js', 'pages/play.js', 'pages/team.js']);
  const F = guiFormat();
  for (const action of Object.keys(F.REQUEST)) {
    const [known, again, stop] = F.noAnswerText(action, 'Go on', {code: 'host_error'});
    assert.equal(known, `TableRound did not answer, so the ${F.REQUEST[action]} may or may not have been recorded.`);
    assert.ok(again.includes('"Go on"') && again.includes('without repeating it') && /Cancel or Escape/.test(stop) && stop.includes('does not send it again'));
  }
  assert.ok(F.noAnswerText('withdraw', 'x', {code: 'host_error', http: 502})[0].startsWith('TableRound is not available right now (the shop\'s server answered 502), so the withdrawal'));
});
