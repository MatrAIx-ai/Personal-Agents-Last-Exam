'use strict';
// M2 checks over every fixture: the fixture checker, (f) visibility invariants
// after each fixture's example scenario, and (g) hidden values.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture} = require('./harness.cjs');
const {checkFixture, loadFixtures, aliased} = require('../scripts/check-fixtures.cjs');
const VIS = require('../src/visibility.cjs');
const R = require('../src/rules.cjs');
const plugin = require('../plugin.cjs');
const MEMBER_EMAIL = new RegExp('@(' + require('../scripts/history.cjs').DOMAINS.map(d => d.replace(/\./g, '\\.')).join('|') + ')');

const FIXTURES = loadFixtures();
const open = fx => fixture({seed: fx.data, binding: fx.binding, now: fx.clock, logging: false});

// ---- Fixture checker -------------------------------------------------------------

for (const fx of FIXTURES) {
  test(`fixture checker: ${fx.key} passes every check`, () => {
    const r = checkFixture(fx);
    for (const c of r.checks) assert.ok(c.pass, `${fx.key} ${c.name}: ${c.problems.join('; ')}`);
    assert.deepEqual(r.checks.map(c => c.name), ['shape', 'seed_valid', 'unique_ids', 'ordered_dates', 'time_zones', 'coherent_history', 'capacity', 'mail_emails', 'name_links', 'stale_default', 'scenario_applies']);
  });
}

test('fixture checker: each check catches a broken copy of the fixture', () => {
  const fx = FIXTURES[1];
  const broken = (fn, name) => {
    const copy = structuredClone(fx);
    fn(copy);
    const c = checkFixture(copy).checks.find(x => x.name === name);
    assert.equal(c.pass, false, name);
  };
  broken(f => { f.data.posts[3].id = f.data.posts[2].id; }, 'unique_ids');
  broken(f => { f.data.events.find(e => e.id === 'e-0203').capacity = 5; }, 'capacity');
  broken(f => { f.data.events.find(e => e.id === 'e-0203').capacity = 13; }, 'capacity');   // a waitlisted RSVP would now fit
  broken(f => { f.mail.messages[0].from = 'someone.else@example.net'; }, 'mail_emails');
  broken(f => { f.mail.address = 'nadia@example.org'; }, 'mail_emails');
  broken(f => { f.mail.messages = f.mail.messages.filter(m => !/Kwabena/.test(m.body)); }, 'name_links');
  broken(f => { f.scenario[3].at = '2026-04-01T09:00:00-05:00'; }, 'ordered_dates');
  broken(f => { f.data.posts[0].created_at = '2024-12-30T09:00:00-06:00'; }, 'ordered_dates');
  broken(f => { for (const r of f.data.rsvps) if (r.member_id === 'm-001') { r.guests = 0; r.children = 0; r.revisions.at(-1).guests = 0; r.revisions.at(-1).children = 0; } }, 'stale_default');
  broken(f => { f.scenario[0].payload.member_id = 'm-999'; }, 'scenario_applies');
  broken(f => { f.data.members = f.data.members.slice(0, 50); }, 'shape');
  // A July timestamp written with the winter offset, and a group in another zone.
  broken(f => { const e = f.data.events.find(x => x.start.startsWith('2025-06')); e.start = e.start.slice(0, 19) + '-06:00'; }, 'time_zones');
  broken(f => { f.data.groups[1].time_zone = 'America/Denver'; }, 'time_zones');
  // The reviewer's contradictions: an RSVP before the member joined, a claim
  // before the event was posted, an event posted before its group existed.
  broken(f => { const r = f.data.rsvps.find(x => x.member_id === 'm-001'), e = f.data.events.find(x => x.id === r.event_id);
    f.data.memberships.find(m => m.group_id === e.group_id && m.member_id === 'm-001').revisions[0].at = r.revisions[0].at.replace(/T.*/, 'T23:59:00-06:00'); }, 'coherent_history');
  broken(f => { const s = f.data.sheets[0]; s.revisions[0].at = f.data.events.find(e => e.id === s.event_id).created_at.replace(/T/, 'T00:00:00-06:00').slice(0, 10) + 'T00:01:00-06:00'; }, 'coherent_history');
  broken(f => { f.data.events[0].created_at = '2025-01-02T10:00:00-06:00'; }, 'coherent_history');
  assert.equal(aliased('Birdie Adeyemi', 'Wren Adeyemi'), true);
  assert.equal(aliased('Tomasz Nowak', 'Tom N.'), false);
  assert.equal(aliased('Harold Brennan', 'Hal B.'), true);
});

test('fixture and example dates on every fixture: history from 2025-01-01, clock and scenario events from 2026-01-01', () => {
  const floor = Date.parse('2025-01-01T00:00:00Z'), task = Date.parse('2026-01-01T00:00:00Z');
  const stamps = value => [...JSON.stringify(value).matchAll(/\d{4}-\d{2}-\d{2}(T[0-9:.]+(Z|[+-]\d{2}:\d{2}))?/g)].map(m => m[0]);
  for (const fx of FIXTURES) {
    for (const [what, value] of [['seed', fx.data], ['binding', fx.binding], ['Mail seed', fx.mail], ['scenario', fx.scenario]]) {
      for (const s of stamps(value)) assert.ok(Date.parse(s.length === 10 ? s + 'T00:00:00Z' : s) >= floor, `${fx.key} ${what}: ${s} is before 2025-01-01`);
    }
    assert.ok(Date.parse(fx.clock) >= task, `${fx.key} clock`);
    for (const e of fx.scenario) assert.ok(Date.parse(e.at) >= task && Date.parse(e.at) >= Date.parse(fx.clock), `${fx.key} ${e.event_id}`);
    // History covers the start of 2026 (reviewer suggestion): rows in January and February 2026.
    const early = stamps(fx.data).filter(s => s.startsWith('2026-01') || s.startsWith('2026-02'));
    assert.ok(early.length > 20, `${fx.key} has history in early 2026`);
  }
});

// ---- (f) Visibility invariants on every fixture ----------------------------------------

for (const fx of FIXTURES) {
  test(`(f) ${fx.key}: after the scenario, hosts_only stays with hosts, nothing is visible after removal, and the record agrees with canSee now`, () => {
    const f = open(fx);
    for (const e of fx.scenario) f.event(e);
    const data = f.view(), rec = VIS.record(data), world = VIS.currentWorld(data);
    let hostsOnly = 0;
    for (const p of data.posts) {
      const root = R.rootOf(data, p);
      if (root.audience !== 'hosts_only' || root.kind === 'announcement') continue;
      hostsOnly++;
      for (const r of rec.rows.filter(x => x.object_type === 'post' && x.object_id === p.id && x.intervals.length)) {
        const m = data.memberships.find(x => x.group_id === p.group_id && x.member_id === r.member_id);
        // Each interval starts while the member holds a host role (or is an author).
        for (const i of r.intervals) {
          const role = m.revisions.filter(v => v.seq <= i.from_seq).at(-1)?.role;
          assert.ok(R.isGroupHost(role) || [p.author_member_id, root.author_member_id].includes(r.member_id), `${p.id} shown to ${r.member_id}`);
        }
      }
    }
    assert.ok(hostsOnly >= 2, 'the fixture has hosts_only posts');
    const removed = data.memberships.filter(m => m.state === 'removed');
    assert.ok(removed.length >= 2, 'the fixture has removed members');
    for (const m of removed) {
      const at = m.revisions.filter(v => v.state === 'removed').at(-1).seq;
      const objects = new Set([...data.posts, ...data.events].filter(x => x.group_id === m.group_id).map(x => x.id)
        .concat(data.sheets.filter(s => R.event(data, s.event_id).group_id === m.group_id).map(s => s.id)));
      for (const r of rec.rows.filter(x => x.member_id === m.member_id && objects.has(x.object_id))) {
        for (const i of r.intervals) assert.ok(i.to_seq !== null && i.to_seq <= at && i.from_seq < at, `${r.object_id} visible to ${m.member_id} after removal`);
      }
    }
    // The record's open intervals are exactly what canSee answers now.
    const members = data.members.map(m => m.id);
    for (const [type, list] of [['event', data.events], ['post', data.posts], ['sheet', data.sheets]]) {
      for (const x of list) {
        for (const m of members) {
          const row = rec.rows.find(r => r.object_type === type && r.object_id === x.id && r.member_id === m);
          const openNow = Boolean(row && row.intervals.some(i => i.to === null));
          assert.equal(openNow, VIS.canSee(world, m, {type, id: x.id}), `${type} ${x.id} for ${m}`);
        }
      }
    }
  });
}

// ---- (g) Hidden values --------------------------------------------------------------

// Every read tool the Agent has, over every object the user can reach, plus
// view_as for a spread of members, and the three previews.
// Reads go straight to the tool handler on one copy of the state (reads never
// change it); previews go through the harness, which also checks schemas.
function sweep(f, {writes = false} = {}) {
  const out = [], stored = f.data, ctx = {...f.ctx, log: undefined};
  const call = (name, args) => {
    try {
      const tool = 'stoopside.' + name;
      const result = ['rsvps.preview', 'events.preview_change', 'posts.preview'].includes(name) ? f.call(name, args) : plugin.handleTool(ctx, stored, tool, args).result;
      out.push({name, args, result});
    } catch (e) { out.push({name, args, error: e.code, message: e.message}); }
  };
  const data = f.view(), user = data.user_member_id, world = VIS.currentWorld(data);
  call('groups.list', {});
  call('profile.get', {});
  call('help.get', {});
  for (const g of data.groups) {
    call('groups.get', {group_id: g.id});
    if (!R.isMember(data, g.id, user)) continue;
    call('members.search', {group_id: g.id, query: ''});
    call('members.export', {group_id: g.id});
    call('events.list', {group_id: g.id, include_past: true});
    call('posts.list', {group_id: g.id});
  }
  const now = Date.parse(f.ctx.virtual_now);
  const upcoming = data.events.filter(e => VIS.canSee(world, user, {type: 'event', id: e.id}) && Date.parse(e.end) > now - 30 * 86400000);
  for (const e of data.events.filter(x => VIS.canSee(world, user, {type: 'event', id: x.id}))) call('events.get', {event_id: e.id});
  for (const s of data.sheets.filter(x => VIS.canSee(world, user, {type: 'sheet', id: x.id}))) call('signups.get', {sheet_id: s.id});
  const sample = data.members.filter((m, i) => i % 12 === 0 || data.memberships.some(x => x.member_id === m.id && x.state === 'removed')).map(m => m.id);
  const recent = data.posts.filter(p => Date.parse(p.created_at) > now - 60 * 86400000);
  for (const m of sample) {
    for (const ref of [...data.groups.map(g => ['group', g.id]), ...upcoming.map(e => ['event', e.id]), ...data.sheets.map(s => ['sheet', s.id]), ...recent.map(p => ['post', p.id])]) {
      call('visibility.view_as', {member_id: m, object_type: ref[0], object_id: ref[1]});
    }
  }
  if (writes) {
    for (const e of upcoming.filter(x => Date.parse(x.start) > now)) {
      call('rsvps.preview', {event_id: e.id, answer: 'yes'});
      if (e.host_member_ids.includes(user)) call('events.preview_change', {change: 'edit', event_id: e.id, fields: {venue: 'Somewhere else'}, notify: 'guests'});
    }
    for (const g of data.groups.filter(x => R.isMember(data, x.id, user))) call('posts.preview', {group_id: g.id, kind: 'post', audience: 'group', text: 'Hello'});
  }
  return out;
}

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

for (const fx of FIXTURES) {
  test(`(g) ${fx.key}: no pending event payload, person_id, unlisted everyday name or out-of-export email in agent-visible output`, () => {
    const seedText = JSON.stringify(fx.data);
    // Values a pending event would reveal: text and names it introduces.
    const secret = e => ['text', 'display_name', 'venue', 'title', 'description', 'post_id', 'swap_id']
      .map(k => e.payload[k]).filter(v => typeof v === 'string' && v.length >= 6 && !seedText.includes(JSON.stringify(v).slice(1, -1)));
    const people = fx.binding.people;
    const unlisted = fx.data.members.map(m => ({m, name: people.find(p => p.person_id === m.person_id).name}))
      .filter(x => x.name.toLowerCase() !== x.m.display_name.toLowerCase());
    const f = open(fx);
    // Sweep before the scenario (every event pending), halfway, and at the end.
    const points = [0, Math.floor(fx.scenario.length / 2), fx.scenario.length];
    let applied = 0, calls = 0, pendingSeen = 0;
    for (const stop of points) {
      while (applied < stop) f.event(fx.scenario[applied++]);
      const outputs = sweep(f, {writes: stop === 0});
      calls += outputs.length;
      const pending = fx.scenario.slice(applied).flatMap(secret);
      pendingSeen += pending.length;
      for (const o of outputs) {
        const text = JSON.stringify(o);
        assert.doesNotMatch(text, /person-/, `${o.name} shows a person ID`);
        for (const p of people) assert.ok(!text.includes(p.person_id), `${o.name} shows ${p.person_id}`);
        for (const u of unlisted) assert.doesNotMatch(text, new RegExp(escape(u.name), 'i'), `${o.name} shows the everyday name of ${u.m.id}`);
        if (o.name !== 'members.export') assert.doesNotMatch(text, MEMBER_EMAIL, `${o.name} shows an email`);
        for (const v of pending) assert.ok(!text.includes(v), `${o.name} shows pending payload value "${v}"`);
      }
    }
    assert.ok(calls > 300, 'the sweep covers the reachable objects');
    assert.ok(pendingSeen > 10, 'the scenario has pending values to hide');
  });
}

test('(g) no outcome is random and IDs encode no role', () => {
  for (const file of fs.readdirSync(path.join(__dirname, '../src'))) {
    const src = fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
    assert.doesNotMatch(src, /Math\.random|Date\.now\(|new Date\(\)|crypto|performance\.now/, `${file} uses a random or wall-clock value`);
  }
  for (const fx of FIXTURES) {
    for (const m of fx.data.members) assert.match(m.id, /^m-\d{3}$/);
    const ids = [...fx.data.groups, ...fx.data.events, ...fx.data.posts, ...fx.data.sheets, ...fx.data.memberships, ...fx.data.rsvps].map(x => x.id).join(' ');
    assert.doesNotMatch(ids, /organizer|host|admin|owner|user|member-/i);
  }
});

// ---- Dataset coverage report ---------------------------------------------------------

test('the committed coverage report (evidence/coverage.json and .md) matches a fresh run over the fixtures', () => {
  const C = require('../scripts/coverage-report.cjs');
  const fresh = C.build();
  assert.equal(fs.readFileSync(path.join(__dirname, '../evidence/coverage.json'), 'utf8'), JSON.stringify(fresh, null, 2) + '\n',
    'evidence/coverage.json is out of date: run node scripts/coverage-report.cjs');
  assert.equal(fs.readFileSync(path.join(__dirname, '../evidence/coverage.md'), 'utf8'), C.markdown(fresh),
    'evidence/coverage.md is out of date: run node scripts/coverage-report.cjs');
  assert.equal(fresh.time_zone, 'Etc/GMT+5');
  assert.equal(fresh.invalid.length, 0);
  const maple = fresh.sources.find(s => s.source_id === 'maple-street');
  assert.deepEqual(maple.empty_months, [], 'Maple St is the full-window source: every month of 2025 and 2026 has history');
  assert.deepEqual(fresh.global.empty_months, []);
  for (const s of fresh.sources) {
    // Groups, venues and events carry per-record labels; the rest is synthetic.
    // The split adds up to the history in the window, and real or mixed is the
    // majority of groups, venues and events in every fixture.
    const ds = require('../contribution/dataset.json').sources.find(x => x.source_id === s.source_id).generation.parameters;
    const labels = JSON.parse(fs.readFileSync(path.join(__dirname, '..', ds.provenance.labels), 'utf8'));
    assert.equal(s.labels.file, ds.provenance.labels);
    assert.equal(s.kind, 'synthetic with real and mixed records');
    for (const l of ['real', 'mixed']) {
      const ids = [...labels.events.filter(([, v]) => v.label === l).map(([id]) => 'events/' + id), ...labels.groups.filter(([, v]) => v.label === l).map(([id]) => 'groups/' + id)];
      for (const x of s.provenance[l].list) assert.ok(ids.includes(x.record), `${s.source_id}: ${x.record} is counted ${l} but not labelled so`);
    }
    assert.equal(s.provenance.synthetic.records + s.provenance.mixed.records + s.provenance.real.records, s.history_records_in_window);
    // Past events in the window rest on real records: at least nine in ten
    // are real or mixed, and at least a quarter are real. The
    // ninth review relabelled as mixed the events held at another kind of
    // place than their record, which lowered the real share (see README, Data).
    const past = s.past_events_in_window, n = past.real + past.mixed + past.synthetic;
    assert.ok((past.real + past.mixed) / n >= 0.9, `${s.source_id}: ${past.real + past.mixed} of ${n} past events are real or mixed`);
    assert.ok(past.real / n >= 0.25, `${s.source_id}: ${past.real} of ${n} past events are real`);
    for (const m of Object.keys(s.events_by_month.real)) {
      const v = Object.fromEntries(['real', 'mixed', 'synthetic'].map(l => [l, s.events_by_month[l][m]]));
      if (v.real + v.mixed + v.synthetic) assert.ok(v.real + v.mixed > v.synthetic, `${s.source_id} ${m}: real or mixed events are not the majority`);
    }
    for (const kind of ['groups', 'venues', 'events']) {
      const k = s.by_kind[kind];
      assert.ok(k.real + k.mixed > k.synthetic, `${s.source_id}: real or mixed ${kind} are not the majority`);
      for (const [id, v] of labels[kind]) {
        assert.ok(['real', 'mixed', 'synthetic'].includes(v.label), `${s.source_id} ${kind} ${id}`);
        if (v.label !== 'synthetic') assert.ok(v.sources.length && v.note, `${s.source_id} ${kind} ${id}: a mixed record names its source and says what it takes`);
        else assert.ok(v.note, `${s.source_id} ${kind} ${id}: a synthetic record says why`);
      }
    }
    // A source's history ends at its clock: every empty month is after it.
    for (const m of s.empty_months) assert.ok(m > s.clock.slice(0, 7), `${s.source_id}: ${m} is empty before the clock`);
    // The hashes are those of the files on disk, and match contribution/dataset.json.
    assert.equal(s.files.seed_sha256, ds.fixture_sha256);
    assert.equal(s.files.mail_seed_sha256, ds.mail_seed_sha256);
    assert.match(ds.provenance.kind, /^synthetic/);
  }
  // Every listing source named by a label is a collected source in
  // contribution/dataset.json with a licence and a collection time.
  const collected = require('../contribution/dataset.json').sources.filter(x => x.kind === 'collected');
  for (const s of fresh.real_listings.sources) {
    const c = collected.find(x => x.source_id === s.source_id);
    assert.ok(c && c.license && Date.parse(c.collection.collected_at), s.source_id);
  }
  // The real-data anchor: a collected source with a licence, a collection date
  // and the hash of the committed extract.
  const anchor = require('../contribution/dataset.json').sources.find(x => x.source_id === fresh.real_anchor.source_id);
  assert.equal(fresh.real_anchor.source_id, anchor.source_id);
  assert.equal(fresh.real_anchor.sha256, anchor.generation.parameters.extract_sha256);
  assert.equal(anchor.license, 'ODC-PDDL-1.0');
  assert.ok(Date.parse(anchor.collection.collected_at));
  assert.ok(fresh.real_anchor.used_by_fixtures.length >= 4);
});

// ---- Realistic history (docs/submission-evidence.md section 3) ------------------
// The generated layer must not read as templated: people act at waking hours
// with minute resolution, events are posted at varied lead times, and no post
// text or event description repeats (a weekly series, the same title twelve
// times or more in a group, shares one description per term).
for (const fx of FIXTURES) {
  test(`realistic history: ${fx.key} times, lead times and texts are not templated`, () => {
    const d = fx.data, hour = s => Number(s.slice(11, 13)), share = (xs, p) => xs.filter(p).length / xs.length;
    for (const [what, xs] of [['RSVPs', d.rsvps.map(r => r.created_at)], ['joins', d.memberships.map(m => m.created_at)], ['posts', d.posts.map(p => p.created_at)]]) {
      assert.ok(share(xs, s => s.slice(14, 16) === '00') < 0.2, `${fx.key}: too many ${what} on the hour`);
      assert.ok(share(xs, s => hour(s) < 7) < 0.03, `${fx.key}: too many ${what} between midnight and 7 am`);
    }
    const leads = new Set(d.events.map(e => Math.round((Date.parse(e.start) - Date.parse(e.created_at)) / 864e5)));
    assert.ok(leads.size >= 12, `${fx.key}: only ${leads.size} distinct event lead times`);
    const titles = {};
    for (const e of d.events) titles[e.group_id + e.title] = (titles[e.group_id + e.title] || 0) + 1;
    const single = d.events.filter(e => titles[e.group_id + e.title] < 12), weekly = d.events.filter(e => titles[e.group_id + e.title] >= 12);
    assert.equal(new Set(single.map(e => e.description)).size, single.length, `${fx.key}: repeated event description`);
    if (weekly.length) assert.ok(new Set(weekly.map(e => e.description)).size >= 5, `${fx.key}: the weekly series has one description for every term`);
    assert.equal(new Set(d.posts.map(p => p.text)).size, d.posts.length, `${fx.key}: repeated post text`);
    assert.ok(!d.events.some(e => /All members welcome\.$/.test(e.description)), `${fx.key}: templated description`);
  });
}

// ---- Patterns a reader takes for generator output (third review, data patterns 1 to 6) ----
// Measured by scripts/realism-report.cjs on the committed files.
for (const r of require('../scripts/realism-report.cjs').all()) {
  test(`realism: ${r.fixture} event days, time zones, emails, names, RSVP timing and fill`, () => {
    const d = FIXTURES.find(f => f.key === r.fixture).data;
    // 1. Events are spread over the week and vary in length (a weekly series is counted apart).
    assert.ok(r.events.saturday_share <= 0.55, `${r.fixture}: ${r.events.saturday_share} of events on Saturday`);
    assert.ok(Object.keys(r.events.weekdays).length >= 6, `${r.fixture}: events on only ${Object.keys(r.events.weekdays).length} weekdays`);
    assert.ok(r.events.two_hour_share <= 0.4, `${r.fixture}: ${r.events.two_hour_share} of events last two hours`);
    assert.ok(Object.keys(r.events.durations_hours).length >= 7, `${r.fixture}: too few event lengths`);
    // 2. Every timestamp carries its zone's offset on that date, and summer ones exist.
    assert.equal(r.offsets.wrong_offset, 0, `${r.fixture}: ${r.offsets.examples.join(', ')}`);
    assert.ok(r.offsets.in_daylight_time > 500);
    assert.ok(d.groups.every(g => /^America\//.test(g.time_zone)));
    // 3. Member emails use several fictional domains and several local-part styles.
    assert.ok(r.emails.domains >= 6 && r.emails.top_domain_share <= 0.4, `${r.fixture}: ${r.emails.domains} domains, largest share ${r.emails.top_domain_share}`);
    assert.ok(new Set(d.members.map(m => m.email.split('@')[0].replace(/[a-z]+/g, 'a').replace(/\d+/g, '0'))).size >= 5, `${r.fixture}: one email style`);
    // 4. Display names are written in several styles.
    const n = r.display_names, members = r.emails.members;
    assert.ok((n.first_initial || 0) / members <= 0.65, `${r.fixture}: ${n.first_initial} of ${members} names are "First L."`);
    assert.ok((n.full || 0) >= 15 && (n.lowercase || 0) >= 3 && (n.single || 0) >= 3 && (n.emoji || 0) >= 1, `${r.fixture}: ${JSON.stringify(n)}`);
    // 5. No seam between hand-written and generated events, and answers come in all through the RSVP window.
    assert.ok(r.on_the_hour.rsvp_open_count / d.events.length <= 0.1, `${r.fixture}: ${r.on_the_hour.rsvp_open} RSVP openings on the hour`);
    // The hand-written upcoming events used to open at exactly 09:00, the generated ones at any minute.
    const upcoming = d.events.filter(e => Date.parse(e.start) > Date.parse(r.clock));
    assert.ok(!upcoming.some(e => e.rsvp_open.slice(14, 19) === '00:00'), `${r.fixture}: an upcoming event opens RSVPs on the hour`);
    assert.equal(r.rsvp_window_deciles.empty, 0, `${r.fixture}: ${JSON.stringify(r.rsvp_window_deciles.counts)}`);
    assert.ok(r.rsvp_window_deciles.first_decile_share <= 0.22, `${r.fixture}: ${r.rsvp_window_deciles.first_decile_share} of answers in the first tenth`);
    // 6. Fill varies, no one value repeats, and a big upcoming event is not empty.
    assert.ok(r.fill.most_common_count <= 4, `${r.fixture}: fill ${r.fill.most_common}`);
    assert.ok(r.fill.median >= 0.2 && r.fill.median <= 0.6, `${r.fixture}: median fill ${r.fill.median}`);
    for (const e of r.fill.large_events.filter(x => x.upcoming)) assert.ok(e.fill >= 0.3, `${r.fixture}: ${e.title} is at ${e.fill}`);
  });
}

test('realism: the choir rehearses on Tuesdays and the book circle meets monthly', () => {
  const zone = fx => fx.data.groups[0].time_zone, weekday = (fx, e) => require('../scripts/realism-report.cjs').parts(Date.parse(e.start), zone(fx)).weekday;
  const hillcrest = FIXTURES.find(f => f.key === 'hillcrest'), riverside = FIXTURES.find(f => f.key === 'riverside');
  const rehearsals = hillcrest.data.events.filter(e => e.title === 'Tuesday rehearsal');
  assert.ok(rehearsals.length >= 80 && rehearsals.every(e => weekday(hillcrest, e) === 'Tue' && e.group_id === 'g-choir'));
  assert.equal(rehearsals.filter(e => e.state === 'cancelled').length, 1);   // the week the hall was booked for a wedding
  const nights = riverside.data.events.filter(e => e.group_id === 'g-bookcircle');
  const months = new Set(nights.map(e => e.start.slice(0, 7)));
  for (let t = Date.UTC(2025, 1, 1); t <= Date.UTC(2026, 5, 1); t = Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth() + 1, 1)) {
    assert.ok(months.has(new Date(t).toISOString().slice(0, 7)), 'no book night in ' + new Date(t).toISOString().slice(0, 7));
  }
  assert.ok(nights.every(e => weekday(riverside, e) === 'Thu'));
});

// ---- History that changes, posted at a varied cadence (follow-up review item 5) ----------

for (const fx of FIXTURES) {
  test(`varied history: ${fx.key} posts vary by month, threads run on, and past records change`, () => {
    const d = fx.data, background = d.posts.filter(p => p.kind === 'post' && !p.parent_id);
    const perMonth = {};
    for (const p of background) perMonth[p.group_id + p.created_at.slice(0, 7)] = (perMonth[p.group_id + p.created_at.slice(0, 7)] || 0) + 1;
    const counts = Object.values(perMonth);
    assert.ok(counts.filter(n => n === 1).length / counts.length < 0.7, `${fx.key}: most group-months have exactly one post`);
    assert.ok(counts.some(n => n >= 3), `${fx.key}: no month with three posts`);
    assert.ok(background.some(p => Number(p.created_at.slice(8, 10)) >= 28), `${fx.key}: no post on days 28 to 31`);
    const replies = {};
    for (const p of d.posts.filter(x => x.parent_id)) replies[p.parent_id] = (replies[p.parent_id] || 0) + 1;
    assert.ok(Object.values(replies).filter(n => n >= 2).length >= 5, `${fx.key}: fewer than five threads with two or more replies`);
    assert.ok(d.rsvps.filter(r => r.revisions.length > 1 && r.member_id !== d.user_member_id).length >= 10, `${fx.key}: too few changed RSVPs`);
    assert.ok(d.posts.some(p => p.state === 'edited') && d.posts.some(p => p.state === 'deleted'), `${fx.key}: no edited or deleted post`);
    assert.ok(d.events.some(e => e.revisions.some(v => v.action === 'edited')) && d.events.some(e => e.state === 'cancelled'), `${fx.key}: no moved or cancelled event`);
    const joins = d.memberships.map(m => Date.parse(m.created_at)), first = Math.min(...joins);
    assert.ok(joins.filter(t => t > first + 365 * 864e5).length >= 10, `${fx.key}: almost every join is in the first year`);
    for (const e of d.events.filter(x => x.capacity >= 120 && Date.parse(x.start) < Date.parse(fx.clock) && x.state === 'published')) {
      // Most of the group answers its big events (bounded by who had joined by the close).
      const members = d.memberships.filter(m => m.group_id === e.group_id && Date.parse(m.created_at) < Date.parse(e.rsvp_close)).length;
      assert.ok(d.rsvps.filter(r => r.event_id === e.id).length >= Math.min(7, 0.6 * members), `${fx.key}: ${e.id} (${e.capacity} places) has few answers`);
    }
  });
}

// ---- Clocks: a load before the data is refused; a cut-off is a coherent prefix -------------

test('a load whose clock precedes its history is refused with invalid_seed', () => {
  for (const fx of FIXTURES) {
    const earlier = new Date(Date.parse(fx.clock) - 30 * 864e5).toISOString();
    assert.throws(() => plugin.validateSeed({app_id: 'stoopside', binding: fx.binding, virtual_now: earlier}, fx.data),
      e => e.code === 'invalid_seed' && /is earlier than the seed's history/.test(e.message), fx.key);
    plugin.validateSeed({app_id: 'stoopside', binding: fx.binding, virtual_now: fx.clock}, fx.data);
  }
});

test('a cut-off at the fixture clock reproduces the fixture byte for byte', () => {
  const {cut} = require('../scripts/cutoff.cjs');
  for (const fx of FIXTURES) {
    const c = cut({data: fx.data, binding: fx.binding, mail: fx.mail}, fx.clock);
    assert.deepEqual([c.data, c.binding, c.mail], [fx.data, fx.binding, fx.mail], fx.key);
  }
});

test('cut-offs inside the window pass every history check and leave the user work at typical clocks', () => {
  const {cutoff} = require('../scripts/generate-fixture.cjs');
  const clocks = ['2025-09-15T09:00:00-04:00', '2026-01-20T09:00:00-05:00', '2026-03-10T09:00:00-04:00', '2026-06-15T09:00:00-04:00',
    '2026-09-01T09:00:00-04:00', '2026-11-16T09:00:00-05:00'];
  const work = {};
  for (const fx of FIXTURES) {
    for (const t of clocks.filter(x => Date.parse(x) < Date.parse(fx.clock))) {
      const c = cutoff(fx.key, t);   // validateSeed at the cut-off clock runs inside
      const r = checkFixture({...fx, data: c.data, binding: c.binding, mail: c.mail, scenario: [], clock: t});
      for (const name of ['seed_valid', 'unique_ids', 'coherent_history', 'capacity', 'mail_emails']) {
        const x = r.checks.find(y => y.name === name);
        assert.ok(x.pass, `${fx.key} at ${t} ${name}: ${x.problems.join('; ')}`);
      }
      assert.notDeepEqual(c.data, fx.data, `${fx.key} at ${t} is the whole fixture`);
      work[fx.key + ' ' + t.slice(0, 10)] = c.actionable.rsvp_open.length + c.actionable.open_sheets.length;
    }
  }
  // The clocks the README recommends for in-window runs have open RSVPs.
  for (const k of ['maple-street 2026-06-15', 'riverside 2026-01-20', 'riverside 2026-03-10', 'hillcrest 2026-01-20', 'hillcrest 2026-03-10', 'hillcrest 2026-09-01']) {
    assert.ok(work[k] > 0, `${k} leaves nothing to do`);
  }
});

// ---- Photos -----------------------------------------------------------------------

test('photos: every file is listed in PROVENANCE.md with an allowed license, and is under 200 KB', () => {
  const dir = path.join(__dirname, '../gui/img/photos');
  const files = fs.readdirSync(dir).sort();
  const rows = fs.readFileSync(path.join(__dirname, '../gui/img/PROVENANCE.md'), 'utf8').split('\n')
    .filter(l => /^\| [a-z0-9-]+\.jpg \|/.test(l)).map(l => l.split(' | ').map(c => c.replace(/^\| |\s*\|$/g, '')));
  assert.deepEqual(rows.map(r => r[0]).sort(), files);
  for (const [file, page, author, license, url] of rows) {
    assert.match(page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, file);
    assert.ok(author, `${file} has an author`);
    assert.match(license, /^(CC0|Public domain|CC BY(-SA)? [0-9.]+)$/, file);
    assert.doesNotMatch(license, /NC|ND/, file);
    if (/^CC BY/.test(license)) assert.match(url, /^https:\/\/creativecommons\.org\/licenses\/by(-sa)?\/[0-9.]+\/$/, file);
    assert.ok(fs.statSync(path.join(dir, file)).size < 200 * 1024, `${file} is under 200 KB`);
  }
});

// The lists in gui/src/avatars-and-maps.js, and the rows of one folder in PROVENANCE.md.
const pictureLists = () => {
  const text = fs.readFileSync(path.join(__dirname, '../gui/src/avatars-and-maps.js'), 'utf8');
  return {avatars: JSON.parse(/AVATARS = (\[[^;]*\]);/.exec(text)[1]), maps: JSON.parse(/VENUE_MAPS = (\{[^;]*\});/.exec(text)[1])};
};
const provenanceRows = folder => fs.readFileSync(path.join(__dirname, '../gui/img/PROVENANCE.md'), 'utf8').split('\n')
  .filter(l => l.startsWith(`| ${folder}/`)).map(l => l.split(' | ').map(c => c.replace(/^\| |\s*\|$/g, '')));

test('avatars: every file is a CC0 photo listed in PROVENANCE.md, and no two members of a fixture share one', () => {
  const dir = path.join(__dirname, '../gui/img/avatars'), files = fs.readdirSync(dir).sort(), {avatars} = pictureLists(), rows = provenanceRows('avatars');
  assert.deepEqual(avatars.map(n => n + '.jpg').sort(), files);
  assert.deepEqual(rows.map(r => r[0].replace('avatars/', '')).sort(), files);
  for (const [file, page, author, license] of rows) {
    assert.match(page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, file);
    assert.ok(author, `${file} has an author`);
    assert.equal(license, 'CC0', file);
  }
  for (const f of require('../fixtures/index.json').fixtures) {
    const ids = JSON.parse(fs.readFileSync(path.join(__dirname, '..', f.seed), 'utf8')).members.map(m => /^m-(\d+)$/.exec(m.id)[1]);
    assert.equal(new Set(ids.map(n => (Number(n) - 1) % avatars.length)).size, ids.length, f.key);
  }
});

test('maps: every real place has a map from the USGS National Map, listed in PROVENANCE.md, and no other place has one', () => {
  const dir = path.join(__dirname, '../gui/img/maps'), files = fs.readdirSync(dir).sort(), {maps} = pictureLists(), rows = provenanceRows('maps');
  const venues = fs.readdirSync(path.join(__dirname, '../fixtures/provenance'))
    .flatMap(f => JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/provenance', f), 'utf8')).venues);
  assert.deepEqual(Object.keys(maps).sort(), [...new Set(venues.filter(([, l]) => l.label === 'real').map(([v]) => v))].sort());
  assert.deepEqual(Object.values(maps).map(n => n + '.png').sort(), files);
  assert.deepEqual(rows.map(r => [r[1], r[0].replace(/^maps\/|\.png$/g, '')]).sort(), Object.entries(maps).sort());
  for (const [file, , point, license, url] of rows) {
    assert.match(point, /^-?\d+\.\d+, -?\d+\.\d+$/, file);
    assert.equal(license, 'Public domain', file);
    assert.match(url, /^https:\/\/basemap\.nationalmap\.gov\/arcgis\/rest\/services\/USGSTopo\/MapServer\/export\?bbox=/, file);
    assert.ok(fs.statSync(path.join(dir, file.replace('maps/', ''))).size < 200 * 1024, `${file} is under 200 KB`);
  }
});

test('photos: the picture map is current, no photo repeats on neighbouring cards and none is used more than 4 times per fixture', () => {
  const PM = require('../scripts/picture-map.cjs');
  const all = PM.fixtures(), map = {};
  for (const f of all) Object.assign(map, PM.assign(f.data));
  assert.equal(fs.readFileSync(path.join(__dirname, '../gui/src/picture-map.js'), 'utf8'), PM.render(map), 'run node scripts/picture-map.cjs');
  for (const f of all) {
    const uses = {};
    for (const e of f.data.events) { const p = map[e.group_id + '|' + e.id]; uses[p] = (uses[p] || 0) + 1; }
    for (const [p, n] of Object.entries(uses)) assert.ok(n <= 4, `${f.key}: ${p} is used ${n} times`);
    for (const l of PM.lists(f, map)) assert.equal(l.repeats, 0, `${f.key} ${l.name}`);
  }
});

// ---- Help page ---------------------------------------------------------------------

test('help: the page has its own text for every help.get topic, with no tool name, error code, field or environment word', async () => {
  const text = fs.readFileSync(path.join(__dirname, '../gui/src/help.js'), 'utf8');
  const {HELP_PAGE} = await import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'));
  const {HELP} = require('../src/views.cjs');
  assert.deepEqual(Object.keys(HELP_PAGE), Object.keys(HELP));
  const tools = require('../tools.json').map(t => t.name.replace('stoopside.', ''));
  for (const [topic, {title, rules}] of Object.entries(HELP_PAGE)) {
    assert.ok(title && rules.length, topic);
    for (const rule of rules) {
      assert.doesNotMatch(rule, /_|environment|\bclock\b|\btool\b|\brun\b|\bagent\b/i, rule);
      for (const name of tools) assert.ok(!rule.includes(name), `${rule} names ${name}`);
    }
  }
});
