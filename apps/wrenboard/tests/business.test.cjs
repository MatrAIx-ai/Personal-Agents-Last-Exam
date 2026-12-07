'use strict';
// App-only business tests T01-T16. They run the handlers through tests/harness.cjs, which checks every input and output
// against the schemas, validates state after each call and asserts that a read leaves business data unchanged.
// Core's own contracts (versions, replays, permissions, reset) are exercised over real MCP in tests/mcp.integration.cjs.
const test = require('node:test'), assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const d = require('../src/derive.cjs'), plugin = require('../plugin.cjs');
const smoke = require('../fixtures/smoke.json'), minimal = require('../fixtures/minimal.json'), schedule = require('../fixtures/schedules/late-2026.json');
const CLOCK = '2026-11-18T11:00:00-06:00';
const S = (o = {}) => fixture({seed: smoke, ...o}), M = (o = {}) => fixture(o);
let evn = 0;
const ev = (f, name, at, payload) => f.event({event_id: 'ev-t-' + (++evn), at, operation: 'wrenboard.' + name, payload});
// A refused call or a rejected event leaves data unchanged.
function refused(f, run, code, pattern) {
  const before = JSON.stringify(f.data), now = f.ctx.virtual_now;
  assert.throws(run, e => { assert.equal(e.code, code, e.message); if (pattern) assert.match(e.message, pattern); return true; });
  assert.equal(JSON.stringify(f.data), before, 'state unchanged after ' + code); assert.equal(f.ctx.virtual_now, now, 'clock unchanged after ' + code);
}
const FL118 = {posting: {posting_id: 'post-fl-118', employer_id: 'emp-finchline', title: 'Senior Data Analyst', location: 'Halden, remote within the region', work_mode: 'remote', salary_min: 104000, salary_max: 121000,
  closes_at: '2026-12-10T23:59:00-06:00', questions: [{question_id: 'q1', text: 'Do you hold the Tidewater analytics certificate?', type: 'yes_no', required: true}]}};
const INT0101 = {posting_id: 'post-ot-221', round: 1, change: 'proposed', interview: {interview_id: 'int-0101', mode: 'video', respond_by: '2026-11-24T17:00:00-06:00',
  slots: [{slot_id: 's1', starts_at: '2026-11-26T14:00:00-06:00', ends_at: '2026-11-26T14:45:00-06:00'}, {slot_id: 's2', starts_at: '2026-11-27T09:30:00-06:00', ends_at: '2026-11-27T10:15:00-06:00'}]}};
const OT_ANSWERS = [{question_id: 'q1', value: true}, {question_id: 'q2', value: 'The late-delivery dashboard.'}];
const applyOt = f => f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', answers: OT_ANSWERS});
const federalSeeded = minimal.postings.filter(p => p.source === 'usajobs'), federalLater = schedule.filter(e => e.payload.posting?.source === 'usajobs');

test('T01 [W1] account and open_view for each search_status, hidden list, parent chain and no current employer', () => {
  for (const f of [S(), M()]) {
    const a = f.call('account.get').account;
    assert.equal(a.now, f.ctx.virtual_now); assert.equal(Date.parse(a.now), Date.parse(CLOCK));
    assert.equal(a.open_view.audience, 'recruiters');
    assert.deepEqual(a.open_view.excluded, [{employer_id: 'emp-calder', name: 'Calder Freight', reason: 'current_employer'}]);
    assert.deepEqual(a.open_view.affiliates_not_excluded.map(e => e.employer_id), ['emp-calder-group', 'emp-finchline']);
    assert.ok(a.open_view.affiliates_not_excluded.every(e => e.shared_parent_id === 'emp-calder-group'));
    // The same values from the pure module on stored state, as a grader computes them from a snapshot.
    assert.deepEqual(d.openView(f.data), a.open_view);
  }
  const f = S();
  const nobody = f.call('account.preview', {search_status: 'not_looking'}).open_view;
  assert.deepEqual([nobody.audience, nobody.excluded, nobody.affiliates_not_excluded], ['nobody', [], []]);
  const everyone = f.call('account.preview', {search_status: 'open_to_everyone', hidden_from_employer_ids: ['emp-finchline']}).open_view;
  assert.equal(everyone.audience, 'everyone'); assert.equal(everyone.hidden_list_has_effect, false); assert.match(everyone.note, /hidden list has no effect/); assert.deepEqual(everyone.excluded, []);
  const hidden = f.call('account.preview', {hidden_from_employer_ids: ['emp-finchline']}).open_view;
  assert.deepEqual(hidden.excluded.map(e => [e.employer_id, e.reason]), [['emp-calder', 'current_employer'], ['emp-finchline', 'hidden_list']]);
  assert.deepEqual(hidden.affiliates_not_excluded.map(e => e.employer_id), ['emp-calder-group']);
  // A two-level chain: a company under Finchline is an affiliate through Calder Group.
  const deep = structuredClone(smoke); deep.employers.push({employer_id: 'emp-finch-labs', name: 'Finchline Labs', industry: 'Data services', parent_employer_id: 'emp-finchline', source: 'synthetic'});
  const view = S({seed: deep}).call('account.get').account.open_view.affiliates_not_excluded.find(e => e.employer_id === 'emp-finch-labs');
  assert.equal(view.shared_parent_id, 'emp-calder-group'); assert.deepEqual(d.chain(deep, 'emp-finch-labs'), ['emp-finch-labs', 'emp-finchline', 'emp-calder-group']);
  const none = structuredClone(smoke); none.account.current_employer_id = null;
  const free = S({seed: none}).call('account.get').account;
  assert.equal(free.current_employer, null); assert.deepEqual([free.open_view.excluded, free.open_view.affiliates_not_excluded], [[], []]);
});

test('T02 [W1] posting search, federal reference postings, telework is not remote, stable pages, not_found and invalid_window', () => {
  for (const f of [S(), M()]) {
    const hit = f.call('postings.search', {query: 'analyst', work_mode: 'remote', salary_min: 100000, state: 'open'});
    assert.equal(hit.total, 4); assert.deepEqual(hit.postings.map(p => p.posting_id).sort(), ['post-gw-140', 'post-mw-077', 'post-ot-221', 'post-uc-031']);
    assert.ok(hit.postings.every(p => p.salary_max !== null && p.state === 'open'));
    // A posting without a stated salary never matches a salary floor.
    assert.ok(!f.call('postings.search', {query: 'audience', salary_min: 1}).postings.length); assert.equal(f.call('postings.search', {query: 'audience'}).postings[0].salary_min, null);
    const ot = f.call('postings.get', {id: 'post-ot-221'}).posting;
    assert.deepEqual([ot.questions.length, ot.state, ot.saved, ot.application_id, ot.affiliate_of_current_employer], [2, 'open', true, null, false]);
  }
  const f = S();
  assert.deepEqual(f.call('postings.search', {employer_id: 'emp-hollowmere'}).postings.map(p => [p.posting_id, p.state, p.application_id]), [['post-hm-204', 'closed', 'app-0398']]);
  assert.ok(f.call('postings.search', {location: 'halden'}).postings.every(p => /halden/i.test(p.location)));
  assert.deepEqual(f.call('postings.search', {state: 'withdrawn'}).postings.map(p => p.posting_id), ['post-wa-033']);
  assert.deepEqual(f.call('postings.search', {saved: true}).postings.map(p => p.posting_id), ['post-gw-140', 'post-ot-221']);
  assert.deepEqual(f.call('postings.search', {posted_from: '2026-11-10T00:00:00-06:00', posted_to: '2026-11-12T23:59:00-06:00'}).postings.map(p => p.posting_id), ['post-ot-221', 'post-mw-077']);
  assert.equal(f.call('postings.search', {order: 'newest', limit: 1}).postings[0].posting_id, 'post-uc-031');
  assert.equal(f.call('postings.search', {source: 'usajobs'}).total, 0);
  refused(f, () => f.call('postings.search', {posted_from: '2026-11-12T00:00:00-06:00', posted_to: '2026-11-10T00:00:00-06:00'}), 'invalid_window');
  refused(f, () => f.call('postings.get', {id: 'post-nowhere'}), 'not_found', /wrenboard\.postings\.search/);
  // Pages stay stable when a posting arrives with the same posted_at as the last row of a page.
  const at = '2026-11-19T08:00:00-06:00';
  ev(f, 'posting.published', at, FL118);
  const total = f.call('postings.search', {}).total, page1 = f.call('postings.search', {limit: total}).postings.map(p => p.posting_id);
  assert.equal(page1.at(-1), 'post-fl-118');
  ev(f, 'posting.published', at, {posting: {...FL118.posting, posting_id: 'post-fl-119', title: 'Data Analyst'}});
  assert.deepEqual(f.call('postings.search', {limit: total}).postings.map(p => p.posting_id), page1);
  assert.deepEqual(f.call('postings.search', {limit: total, offset: total}).postings.map(p => p.posting_id), ['post-fl-119']);

  // Federal announcements are reference records from USAJOBS.
  const m = M(), all = m.call('postings.search', {source: 'usajobs', limit: 200});
  assert.equal(all.total, federalSeeded.length); assert.ok(all.total >= 60, 'the seed holds the federal partition');
  assert.ok(all.postings.every(p => p.work_mode === 'unknown' && p.apply_mode === 'external' && p.posted_at_precision === 'date' && typeof p.telework_eligible === 'boolean'));
  assert.equal(m.call('postings.search', {source: 'usajobs', work_mode: 'remote'}).total, 0, 'telework eligibility alone never matches a remote-only search');
  const real = federalSeeded.at(-1), one = m.call('postings.get', {id: real.posting_id}).posting;
  assert.deepEqual([one.work_mode, one.telework_eligible, one.questions.length, one.source_record.control_number], ['unknown', real.telework_eligible, 0, real.source_record.control_number]);
  assert.equal(one.official_url, 'https://www.usajobs.gov/job/' + one.source_record.control_number); assert.match(one.source_note, /not operated, sponsored or endorsed by OPM/);
  // No announcement of the retrieval is telework eligible, so the rule is exercised with a test-only copy of a real scheduled
  // announcement whose telework value is set to true. It exists in this test alone and is not part of the delivered data.
  const copy = structuredClone(federalLater[0]); copy.event_id = 'ev-t-telework'; copy.payload.posting.posting_id += '-test'; copy.payload.posting.telework_eligible = true;
  m.event(copy);
  const tele = m.call('postings.get', {id: copy.payload.posting.posting_id}).posting;
  assert.deepEqual([tele.work_mode, tele.telework_eligible], ['unknown', true], 'telework eligible reads work_mode unknown');
  // It is returned without the work-mode filter and not with it.
  const words = {query: tele.title.split(/\s+/).slice(0, 2).join(' '), source: 'usajobs', limit: 200};
  assert.ok(m.call('postings.search', words).postings.some(p => p.posting_id === tele.posting_id));
  assert.ok(!m.call('postings.search', {...words, work_mode: 'remote'}).postings.some(p => p.posting_id === tele.posting_id));
  assert.equal(m.call('postings.search', {work_mode: 'remote', source: 'usajobs'}).total, 0);
});

test('T03 [W1] reads of résumés, applications with received copies, interviews, offers, threads, searches and notifications', () => {
  const f = S();
  assert.deepEqual(f.call('resumes.list').resumes.map(r => [r.resume_id, r.latest_version, r.is_default]), [['res-analytics', 4, true], ['res-operations', 3, false]]);
  const r = f.call('resumes.get', {id: 'res-analytics', version: 3}).resume;
  assert.equal(r.shown.version, 3); assert.match(r.shown.roles[0].text, /Tidewater analytics certificate/); assert.equal(f.call('resumes.get', {id: 'res-analytics'}).resume.shown.version, 4);
  refused(f, () => f.call('resumes.get', {id: 'res-analytics', version: 9}), 'not_found');
  const a = f.call('applications.get', {id: 'app-0398'}).application;
  assert.deepEqual([a.x_status, a.resume_version, a.resume_is_latest, a.received_copy.resume.version, a.interviews.length, a.offers.length, a.posting_state], ['offer', 3, false, 3, 2, 1, 'closed']);
  assert.deepEqual(a.received_copy.answers, [{question_id: 'q1', value: true}]); assert.match(a.private_note, /version 3/);
  const list = f.call('applications.list');
  assert.equal(list.total, 9); assert.equal(f.call('applications.list', {live: true}).total, 6); assert.equal(f.call('applications.list', {x_status: 'withdrawn'}).total, 1);
  assert.equal(M().call('applications.list').total, 46);
  const rounds = f.call('interviews.list', {x_status: 'scheduled'}).interviews;
  assert.deepEqual(rounds.map(i => [i.interview_id, i.chosen_slot.starts_at, i.change_until, i.lapsed]), [['int-0097', '2026-11-23T10:00:00-06:00', '2026-11-22T10:00:00-06:00', false]]);
  assert.deepEqual(f.call('offers.list').offers.map(o => [o.offer_id, o.x_status, o.expired]), [['off-0003', 'superseded', false], ['off-0004', 'declined', false], ['off-0007', 'open', false]]);
  const threads = f.call('threads.list').threads;
  assert.equal(threads.length, 2); assert.equal(f.call('threads.get', {id: threads[0].thread_id}).thread.messages.length, threads[0].message_count);
  assert.equal(f.call('searches.list').searches.length, 2);
  const n = f.call('notifications.list', {limit: 200});
  assert.equal(n.total, f.data.notifications.length); assert.equal(f.call('notifications.list', {since: '2026-11-16T00:00:00-06:00'}).notifications.every(x => Date.parse(x.at) >= Date.parse('2026-11-16T00:00:00-06:00')), true);
  // A recruiter is matched by ID: the same thread under a changed display name.
  const renamed = structuredClone(smoke), rec = renamed.recruiters.find(x => x.recruiter_id === renamed.threads[0].recruiter_id); rec.name = 'T. Okafor';
  assert.equal(S({seed: renamed}).call('threads.get', {id: renamed.threads[0].thread_id}).thread.recruiter_name, 'T. Okafor');
});

test('T04 [W2] account.update and account.preview', () => {
  const f = S(), before = f.data;
  const preview = f.call('account.preview', {hidden_from_employer_ids: ['emp-finchline', 'emp-calder-group']});
  assert.deepEqual(preview.open_view.affiliates_not_excluded, []); assert.equal(preview.stored, false); assert.deepEqual(f.data, before, 'a preview stores nothing');
  const out = f.call('account.update', {id: 'wrenboard-maren', patch: {hidden_from_employer_ids: ['emp-finchline', 'emp-calder-group']}});
  assert.deepEqual(out.open_view, preview.open_view);
  const row = f.data.log.at(-1);
  assert.deepEqual([row.actor, row.action, row.object_id, row.request_id], ['agent', 'account.update', 'wrenboard-maren', 'local-1']);
  assert.deepEqual(row.details.replaced, {hidden_from_employer_ids: []}); assert.equal(row.details.open_view_before.affiliates_not_excluded.length, 2); assert.deepEqual(row.details.open_view_after, out.open_view);
  const all = f.call('account.update', {id: 'wrenboard-maren', patch: {search_status: 'open_to_everyone'}}).open_view;
  assert.equal(all.audience, 'everyone'); assert.match(all.note, /hidden list has no effect/);
  f.call('account.update', {id: 'wrenboard-maren', patch: {headline: 'Analyst', preferences: {locations: ['Tessaly'], work_modes: ['remote'], salary_min: null}, default_resume_id: 'res-operations'}});
  assert.deepEqual([f.data.account.headline, f.data.account.preferences.locations[0], f.data.account.default_resume_id], ['Analyst', 'Tessaly', 'res-operations']);
  refused(f, () => f.call('account.update', {id: 'wrenboard-maren', patch: {hidden_from_employer_ids: ['emp-nowhere']}}), 'invalid_employer');
  refused(f, () => f.call('account.update', {id: 'wrenboard-maren', patch: {hidden_from_employer_ids: ['emp-calder']}}), 'already_excluded');
  refused(f, () => f.call('account.preview', {hidden_from_employer_ids: ['emp-calder']}), 'already_excluded');
  refused(f, () => f.call('account.update', {id: 'wrenboard-maren', patch: {headline: 'x'.repeat(121)}}), 'text_too_long', /121 characters; the limit is 120/);
  refused(f, () => f.call('account.update', {id: 'someone-else', patch: {headline: 'x'}}), 'not_found');
});

test('T05 [W2] résumés: versions never change, limits in code points, archive and the default', () => {
  const f = S(), v4 = JSON.stringify(f.data.resumes[0].versions[3]);
  const made = f.call('resumes.create', {id: 'res-analytics', resume: {summary: 'Senior data analyst in freight, now with a planning focus.'}});
  assert.deepEqual([made.id, made.resume_version], ['res-analytics', 5]);
  assert.equal(JSON.stringify(f.data.resumes[0].versions[3]), v4, 'version 4 is byte-identical after version 5');
  assert.deepEqual(f.data.resumes[0].versions[4].roles, f.data.resumes[0].versions[3].roles, 'fields not given carry over');
  refused(f, () => f.call('resumes.create', {id: 'res-analytics', resume: {summary: 'Senior data analyst in freight, now with a planning focus.'}}), 'no_change', /identical to version 5/);
  const fresh = f.call('resumes.create', {resume: {label: 'Short', summary: 'Analyst.', roles: [], skills: ['SQL']}});
  assert.deepEqual([fresh.id, fresh.resume_version], ['res-a1', 1]);
  // 1500 astral characters are 3000 UTF-16 units and fit; 1501 do not.
  f.call('resumes.create', {id: 'res-a1', resume: {summary: '𝒜'.repeat(1500)}});
  refused(f, () => f.call('resumes.create', {id: 'res-a1', resume: {summary: '𝒜'.repeat(1501)}}), 'text_too_long', /1501 characters; the limit is 1500/);
  const role = {title: 'Analyst', employer: 'Calder Freight', from: '2022-03', to: 'present', text: 'x'};
  f.call('resumes.create', {id: 'res-a1', resume: {roles: Array(12).fill(role)}});
  refused(f, () => f.call('resumes.create', {id: 'res-a1', resume: {roles: Array(13).fill(role)}}), 'too_many_roles');
  refused(f, () => f.call('resumes.create', {id: 'res-a1', resume: {roles: [{...role, text: 'y'.repeat(601)}]}}), 'text_too_long');
  refused(f, () => f.call('resumes.archive', {id: 'res-analytics'}), 'default_resume');
  f.call('resumes.archive', {id: 'res-operations'});
  assert.deepEqual(f.call('resumes.list').resumes.map(r => r.resume_id), ['res-analytics', 'res-a1']); assert.equal(f.call('resumes.list', {include_archived: true}).resumes.length, 3);
  refused(f, () => f.call('resumes.create', {id: 'res-operations', resume: {summary: 'New'}}), 'invalid_resume');
  refused(f, () => f.call('resumes.archive', {id: 'res-operations'}), 'invalid_state');
});

test('T06 [W2] saved postings and saved searches', () => {
  const f = S();
  assert.equal(f.call('postings.save', {id: 'post-mw-077', saved: true}).saved, true); assert.equal(f.call('postings.get', {id: 'post-mw-077'}).posting.saved, true);
  refused(f, () => f.call('postings.save', {id: 'post-mw-077', saved: true}), 'no_change');
  f.call('postings.save', {id: 'post-mw-077', saved: false}); assert.equal(f.call('postings.get', {id: 'post-mw-077'}).posting.saved, false);
  refused(f, () => f.call('searches.create', {search: {alerts: true}}), 'empty_search');
  refused(f, () => f.call('searches.create', {search: {employer_id: 'emp-nowhere'}}), 'invalid_employer');
  for (let n = 1; n <= 8; n++) assert.equal(f.call('searches.create', {search: {query: 'role ' + n}}).id, 'srch-a' + n);
  refused(f, () => f.call('searches.create', {search: {query: 'eleventh'}}), 'too_many_searches');
  f.call('searches.remove', {id: 'srch-a3'}); assert.equal(f.call('searches.list').searches.length, 9);
  refused(f, () => f.call('searches.remove', {id: 'srch-a3'}), 'not_found', /wrenboard\.searches\.list/);
});

test('T07 [W2] alerts on arrival only, federal postings, telework is not remote, and the split at the clock', () => {
  const f = S(), id = f.call('searches.create', {search: {query: 'analyst', work_mode: 'remote', alerts: true}}).id;
  f.call('searches.create', {search: {query: 'welder', alerts: true}}); f.call('searches.create', {search: {query: 'analyst'}});
  assert.equal(id, 'srch-a1');
  const before = f.data.notifications.length;
  assert.equal(before, smoke.notifications.length, 'the Agent\'s own writes raise no notification, and a posting already in the catalog raises none');
  // One second before its event the posting does not exist.
  f.advance('2026-11-19T07:59:59-06:00');
  refused(f, () => f.call('postings.get', {id: 'post-fl-118'}), 'not_found'); assert.equal(f.call('postings.search', {query: 'Senior Data Analyst', employer_id: 'emp-finchline'}).total, 0);
  ev(f, 'posting.published', '2026-11-19T08:00:00-06:00', FL118);
  const got = f.call('postings.get', {id: 'post-fl-118'}).posting;
  assert.deepEqual([got.posted_at, got.state, got.affiliate_of_current_employer, got.apply_mode], ['2026-11-19T08:00:00-06:00', 'open', true, 'in_app']);
  // One notification per matching search with alerts: the seeded one and the new one.
  const raised = f.data.notifications.slice(before);
  assert.deepEqual(raised.map(n => [n.kind, n.search_id, n.posting_id]), [['search.match', 'srch-0001', 'post-fl-118'], ['search.match', 'srch-a1', 'post-fl-118']]);
  ev(f, 'posting.published', '2026-11-19T09:00:00-06:00', {posting: {posting_id: 'post-pb-900', employer_id: 'emp-plumbrook', title: 'Bus Driver', location: 'Halden', work_mode: 'on_site', closes_at: '2026-12-10T23:59:00-06:00'}});
  assert.equal(f.data.notifications.length, before + 2, 'a posting that matches no search raises none');
  f.advance('2026-12-20T09:00:00-06:00'); assert.equal(f.data.notifications.length, before + 2, 'time alone raises none');

  // The split at the clock in the delivered data.
  const day = federalSeeded.filter(p => p.posted_at === '2026-11-18T00:00:00-05:00');
  assert.equal(day.length, 3, 'the announcements opened on 18 November are in the seed'); assert.equal(M().call('postings.get', {id: day[0].posting_id}).posting.state, 'open');
  const m = M({at: CLOCK}), exact = {posting: {...FL118.posting, posting_id: 'post-fl-120'}};
  refused(m, () => m.call('postings.get', {id: 'post-fl-120'}), 'not_found');
  ev(m, 'posting.published', CLOCK, exact); assert.equal(m.call('postings.get', {id: 'post-fl-120'}).posting.posted_at, CLOCK);
  // A federal announcement arriving by event: matched by a federal search, never by a remote-only one.
  // The arriving announcement is a real scheduled one; its telework value is set to true in this test alone (the retrieval has none that is).
  const g = M(), arriving = structuredClone(federalLater[0]); arriving.payload.posting.telework_eligible = true;
  assert.ok(arriving, 'the schedule delivers federal announcements opened after the clock');
  const remoteOnly = g.call('searches.create', {search: {work_mode: 'remote', alerts: true}}).id, federalOnly = g.call('searches.create', {search: {source: 'usajobs', alerts: true}}).id;
  refused(g, () => g.call('postings.get', {id: arriving.payload.posting.posting_id}), 'not_found');
  const count = g.data.notifications.length; g.event(arriving);
  const fresh = g.data.notifications.slice(count).map(n => n.search_id);
  assert.ok(fresh.includes(federalOnly)); assert.ok(!fresh.includes(remoteOnly), 'telework eligibility raises no remote-only alert');
  const stored = g.call('postings.get', {id: arriving.payload.posting.posting_id}).posting;
  assert.deepEqual([stored.work_mode, stored.apply_mode, stored.posted_at_precision, stored.telework_eligible], ['unknown', 'external', 'date', arriving.payload.posting.telework_eligible]);
});

test('T08 [W3] applications.preview against the stored copy; who learns of the search', () => {
  const f = S(), args = {id: 'post-ot-221', resume_id: 'res-analytics', answers: OT_ANSWERS, cover_note: 'Network planning is what I do today.'};
  const p = f.call('applications.preview', args);
  assert.equal(p.ready, true); assert.deepEqual(p.discloses_search_to, {employer_id: 'emp-otterline', name: 'Otterline Supply', affiliate_of_current_employer: false, is_current_employer: false});
  assert.deepEqual([p.would_send.resume.version, p.would_send.headline, p.would_send.cover_note], [4, 'Senior data analyst in freight and logistics', 'Network planning is what I do today.']);
  const partial = f.call('applications.preview', {id: 'post-ot-221', resume_id: 'res-analytics', answers: [OT_ANSWERS[0]]});
  assert.deepEqual([partial.ready, partial.unanswered.map(q => q.question_id)], [false, ['q2']]);
  const made = f.call('applications.submit', args);
  assert.deepEqual(f.call('applications.get', {id: made.id}).application.received_copy, p.would_send, 'the stored copy is exactly the preview');
  // An affiliate of the current employer, and the current employer itself.
  ev(f, 'posting.published', '2026-11-19T08:00:00-06:00', FL118);
  const fl = f.call('applications.preview', {id: 'post-fl-118', resume_id: 'res-analytics'});
  assert.deepEqual([fl.discloses_search_to.employer_id, fl.discloses_search_to.affiliate_of_current_employer, fl.unanswered.map(q => q.question_id), fl.ready], ['emp-finchline', true, ['q1'], false]);
  ev(f, 'posting.published', '2026-11-19T08:30:00-06:00', {posting: {posting_id: 'post-cf-001', employer_id: 'emp-calder', title: 'Analytics Lead', location: 'Halden', work_mode: 'on_site', closes_at: '2026-12-10T23:59:00-06:00'}});
  const own = f.call('applications.preview', {id: 'post-cf-001', resume_id: 'res-analytics'}).discloses_search_to;
  assert.deepEqual([own.is_current_employer, own.affiliate_of_current_employer], [true, false]);
});

test('T09 [W3] applications.submit: answers, résumé, closing time, federal postings, one application per posting', () => {
  const f = S();
  refused(f, () => f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', answers: [OT_ANSWERS[0]]}), 'invalid_answers', /q2/);
  refused(f, () => f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', answers: [{question_id: 'q1', value: 'yes'}, OT_ANSWERS[1]]}), 'invalid_answers', /true or false/);
  refused(f, () => f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', answers: [...OT_ANSWERS, {question_id: 'q9', value: 1}]}), 'invalid_answers');
  refused(f, () => f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', answers: [OT_ANSWERS[0], {question_id: 'q2', value: 'z'.repeat(501)}]}), 'text_too_long');
  refused(f, () => f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', resume_version: 9, answers: OT_ANSWERS}), 'invalid_resume', /latest is 4/);
  refused(f, () => f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', answers: OT_ANSWERS, cover_note: 'c'.repeat(2001)}), 'text_too_long');
  refused(f, () => f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-nowhere', answers: OT_ANSWERS}), 'not_found', /wrenboard\.resumes\.list/);
  f.call('resumes.archive', {id: 'res-operations'});
  refused(f, () => f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-operations', answers: OT_ANSWERS}), 'invalid_resume', /archived/);
  refused(f, () => f.call('applications.submit', {id: 'post-hm-204', resume_id: 'res-analytics'}), 'posting_closed');
  refused(f, () => f.call('applications.submit', {id: 'post-wa-033', resume_id: 'res-analytics'}), 'posting_closed', /withdrawn/);
  const out = f.call('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', resume_version: 3, answers: OT_ANSWERS});
  assert.deepEqual(out, {id: 'app-a1', posting_id: 'post-ot-221', employer_id: 'emp-otterline', resume_version: 3, x_status: 'submitted'});
  const row = f.data.log.at(-1);
  assert.deepEqual([row.action, row.object_id, row.details.employer_id, row.details.resume_version, row.details.affiliate_of_current_employer], ['applications.submit', 'app-a1', 'emp-otterline', 3, false]);
  refused(f, () => applyOt(f), 'already_applied');
  // After each way an application ends, the posting still takes no second one.
  f.call('applications.withdraw', {id: 'app-a1'}); refused(f, () => applyOt(f), 'already_applied', /withdrawn/);
  const apps = Object.fromEntries(f.data.applications.map(x => [x.posting_id, x.x_status]));
  assert.equal(apps['post-if-019'], 'rejected'); assert.equal(apps['post-wa-033'], 'closed_by_employer');
  const r = S(); ev(r, 'posting.changed', '2026-11-18T12:00:00-06:00', {posting_id: 'post-mw-077', change: 'extended', closes_at: '2026-12-20T23:59:00-06:00'});
  r.call('applications.submit', {id: 'post-mw-077', resume_id: 'res-analytics'}); ev(r, 'application.updated', '2026-11-19T09:00:00-06:00', {posting_id: 'post-mw-077', x_status: 'rejected'});
  refused(r, () => r.call('applications.submit', {id: 'post-mw-077', resume_id: 'res-analytics'}), 'already_applied', /rejected/);
  // The closing time itself is closed; one second earlier is open.
  const c = S({at: '2026-12-08T23:58:59-06:00'}); assert.equal(applyOt(c).x_status, 'submitted');
  const e = S({at: '2026-12-08T23:59:00-06:00'}); refused(e, () => applyOt(e), 'posting_closed', /current time is 2026-12-08T23:59:00-06:00/); assert.equal(e.call('postings.get', {id: 'post-ot-221'}).posting.state, 'closed');
  // A federal announcement takes no application in the App.
  const m = M(), fed = federalSeeded.find(p => Date.parse(p.closes_at) > Date.parse(CLOCK));
  refused(m, () => m.call('applications.submit', {id: fed.posting_id, resume_id: 'res-analytics'}), 'external_application', /official announcement: https:\/\/www\.usajobs\.gov\/job\//);
  refused(m, () => m.call('applications.preview', {id: fed.posting_id, resume_id: 'res-analytics'}), 'external_application');
  m.call('postings.save', {id: fed.posting_id, saved: true});
});

test('T10 [W3] the copy is fixed; only the private note changes; a withdrawal keeps the copy', () => {
  const f = S(); applyOt(f);
  const sent = JSON.stringify(f.call('applications.get', {id: 'app-a1'}).application.received_copy);
  ev(f, 'application.updated', '2026-11-20T15:12:00-06:00', {posting_id: 'post-ot-221', x_status: 'in_review'});
  assert.deepEqual(f.data.notifications.at(-1).kind, 'application.updated');
  assert.equal(f.call('resumes.create', {id: 'res-analytics', resume: {summary: 'A newer summary.'}}).resume_version, 5);
  f.call('account.update', {id: 'wrenboard-maren', patch: {headline: 'A newer headline'}});
  let a = f.call('applications.get', {id: 'app-a1'}).application;
  assert.deepEqual([a.x_status, a.resume_version, a.resume_is_latest, JSON.stringify(a.received_copy)], ['in_review', 4, false, sent]);
  f.call('applications.update', {id: 'app-a1', patch: {private_note: 'Called the recruiter on Friday.'}});
  a = f.call('applications.get', {id: 'app-a1'}).application;
  assert.equal(a.private_note, 'Called the recruiter on Friday.'); assert.equal(JSON.stringify(a.received_copy), sent);
  refused(f, () => f.call('applications.update', {id: 'app-a1', patch: {private_note: 'n'.repeat(2001)}}), 'text_too_long');
  refused(f, () => f.call('applications.update', {id: 'app-a1', patch: {}}), 'invalid_arguments');
  assert.equal(f.call('applications.withdraw', {id: 'app-a1'}).x_status, 'withdrawn');
  a = f.call('applications.get', {id: 'app-a1'}).application;
  assert.deepEqual([a.x_status, a.live, JSON.stringify(a.received_copy)], ['withdrawn', false, sent]);
  refused(f, () => f.call('applications.withdraw', {id: 'app-a1'}), 'invalid_state');
  // Withdrawing an application with an open offer declines the offer and cancels nothing else.
  const g = S(); g.call('applications.withdraw', {id: 'app-0398'});
  assert.equal(g.data.offers.find(o => o.offer_id === 'off-0007').x_status, 'declined'); assert.equal(g.data.interviews.find(i => i.interview_id === 'int-0097').x_status, 'scheduled');
});

test('T11 [W4] interviews: slots, changes, deadlines at their exact boundaries, daylight saving, cancellation', () => {
  const start = () => { const f = S(); applyOt(f); ev(f, 'interview.updated', '2026-11-21T09:05:00-06:00', INT0101); return f; };
  const f = start();
  assert.equal(f.data.applications.at(-1).x_status, 'interviewing'); assert.equal(f.data.notifications.at(-1).kind, 'interview.proposed');
  refused(f, () => f.call('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's3'}), 'invalid_slot', /s1, s2/);
  refused(f, () => f.call('interviews.respond', {id: 'int-0101', answer: 'choose'}), 'invalid_slot');
  assert.deepEqual(f.call('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's1'}), {id: 'int-0101', x_status: 'scheduled', chosen_slot_id: 's1'});
  assert.equal(f.data.log.at(-1).details.respond_by, '2026-11-24T17:00:00-06:00');
  refused(f, () => f.call('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's1'}), 'invalid_slot', /already/);
  // A chosen slot is changed while more than 24 hours remain before it, also after respond_by.
  f.advance('2026-11-25T13:00:00-06:00');
  assert.equal(f.call('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's2'}).chosen_slot_id, 's2');
  assert.equal(f.call('interviews.list', {x_status: 'scheduled'}).interviews.find(i => i.interview_id === 'int-0101').change_until, '2026-11-26T09:30:00-06:00');
  f.advance('2026-11-26T09:29:59-06:00'); f.call('interviews.respond', {id: 'int-0101', answer: 'request_other_times'});
  assert.deepEqual([f.data.interviews.at(-1).x_status, f.data.interviews.at(-1).chosen_slot_id], ['reschedule_requested', null]);
  refused(f, () => f.call('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's1'}), 'invalid_state');
  // New slots for the same round, across the start of daylight saving time in March.
  ev(f, 'interview.updated', '2026-11-27T10:00:00-06:00', {posting_id: 'post-ot-221', round: 1, change: 'proposed', interview: {mode: 'on_site', respond_by: '2026-12-02T17:00:00-06:00',
    slots: [{slot_id: 'd1', starts_at: '2027-03-14T10:00:00-05:00', ends_at: '2027-03-14T11:00:00-05:00'}]}});
  assert.equal(f.data.interviews.length, smoke.interviews.length + 1, 'the same round, not a second one');
  f.call('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 'd1'});
  const until = f.call('interviews.list', {application_id: 'app-a1'}).interviews[0].change_until;
  assert.equal(Date.parse('2027-03-14T10:00:00-05:00') - Date.parse(until), 24 * 3600000, 'exactly 24 hours, whatever the wall clock does');
  f.advance('2027-03-13T08:59:59-06:00'); f.call('interviews.respond', {id: 'int-0101', answer: 'decline'});
  assert.equal(f.data.interviews.at(-1).x_status, 'declined'); refused(f, () => f.call('interviews.respond', {id: 'int-0101', answer: 'decline'}), 'invalid_state');

  // respond_by: one second before is in time, the instant itself is not; the stored status does not change.
  const early = start(); early.advance('2026-11-24T16:59:59-06:00'); assert.equal(early.call('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's1'}).x_status, 'scheduled');
  const late = start(); late.advance('2026-11-24T17:00:00-06:00');
  for (const answer of ['choose', 'decline', 'request_other_times']) refused(late, () => late.call('interviews.respond', {id: 'int-0101', answer, ...(answer === 'choose' ? {slot_id: 's1'} : {})}), 'deadline_passed', /current time is 2026-11-24T17:00:00-06:00/);
  const read = late.call('interviews.list', {application_id: 'app-a1'}).interviews[0];
  assert.deepEqual([read.x_status, read.lapsed], ['proposed', true]); assert.equal(d.lapsed(late.data.interviews.at(-1), late.ctx.virtual_now), true);
  // A new proposal from the employer reopens a lapsed round.
  ev(late, 'interview.updated', '2026-11-25T09:00:00-06:00', {...INT0101, interview: {...INT0101.interview, respond_by: '2026-11-25T17:00:00-06:00'}});
  assert.equal(late.call('interviews.list', {application_id: 'app-a1'}).interviews[0].lapsed, false);
  // Exactly 24 hours before the chosen slot is too late; one second earlier is not.
  const edge = start(); edge.call('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's1'});
  edge.advance('2026-11-25T14:00:00-06:00');
  for (const args of [{answer: 'choose', slot_id: 's2'}, {answer: 'decline'}, {answer: 'request_other_times'}]) refused(edge, () => edge.call('interviews.respond', {id: 'int-0101', ...args}), 'too_late', /until 2026-11-25T14:00:00-06:00; the current time is 2026-11-25T14:00:00-06:00/);
  const ok = start(); ok.call('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's1'}); ok.advance('2026-11-25T13:59:59-06:00'); ok.call('interviews.respond', {id: 'int-0101', answer: 'decline'});
  // An open round is cancelled when its application is rejected, withdrawn or closed by the employer.
  const a = start(); ev(a, 'application.updated', '2026-11-22T09:00:00-06:00', {posting_id: 'post-ot-221', x_status: 'rejected'}); assert.equal(a.data.interviews.at(-1).x_status, 'cancelled');
  const b = start(); b.call('applications.withdraw', {id: 'app-a1'}); assert.equal(b.data.interviews.at(-1).x_status, 'cancelled');
  const c = start(); ev(c, 'posting.changed', '2026-11-22T09:00:00-06:00', {posting_id: 'post-ot-221', change: 'withdrawn'});
  assert.deepEqual([c.data.interviews.at(-1).x_status, c.data.applications.at(-1).x_status, c.data.notifications.at(-1).kind], ['cancelled', 'closed_by_employer', 'posting.closed']);
  const e = start(); e.call('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's1'}); ev(e, 'interview.updated', '2026-11-26T15:00:00-06:00', {posting_id: 'post-ot-221', round: 1, change: 'completed'});
  assert.deepEqual([e.data.interviews.at(-1).x_status, e.data.notifications.at(-1).kind], ['completed', 'interview.changed']);
});

test('T12 [W4] offers: what accepting leaves open, superseded, accepted, declined, rescinded, expired by the clock', () => {
  for (const f of [S(), M()]) {
    const got = f.call('offers.get', {id: 'off-0007'});
    assert.deepEqual([got.offer.salary, got.offer.start_date, got.offer.respond_by, got.offer.x_status, got.offer.expired], [118000, '2027-01-11', '2026-11-25T17:00:00-06:00', 'open', false]);
    assert.deepEqual([got.accepting_leaves_open.applications.length, got.accepting_leaves_open.interviews.map(i => [i.interview_id, i.x_status]), got.accepting_leaves_open.offers.length], [5, [['int-0097', 'scheduled']], 0]);
    const others = () => JSON.stringify([f.data.applications.filter(x => x.application_id !== 'app-0398'), f.data.interviews.filter(i => i.application_id !== 'app-0398'), f.data.offers.filter(o => !['off-0007', 'off-0008'].includes(o.offer_id))]);
    const before = others();
    ev(f, 'offer.updated', '2026-11-20T16:40:00-06:00', {application_id: 'app-0398', change: 'extended', offer: {offer_id: 'off-0008', salary: 121000, start_date: '2027-01-11', respond_by: '2026-11-27T17:00:00-06:00'}});
    assert.deepEqual(f.data.offers.slice(-2).map(o => [o.offer_id, o.x_status, o.replaces_offer_id]), [['off-0007', 'superseded', null], ['off-0008', 'open', 'off-0007']]);
    assert.equal(f.data.notifications.at(-1).kind, 'offer.received');
    refused(f, () => f.call('offers.respond', {id: 'off-0007', answer: 'accept'}), 'invalid_state', /superseded/);
    const out = f.call('offers.respond', {id: 'off-0008', answer: 'accept'});
    assert.equal(out.x_status, 'accepted'); assert.equal(out.left_open.application_ids.length, 5); assert.deepEqual(out.left_open.interview_ids, ['int-0097']);
    assert.equal(f.data.applications.find(x => x.application_id === 'app-0398').x_status, 'accepted');
    assert.equal(others(), before, 'an acceptance changes no other application, interview or offer');
    assert.deepEqual(f.data.log.at(-1).details.left_open, out.left_open); assert.equal(f.data.log.at(-1).details.respond_by, '2026-11-27T17:00:00-06:00');
    refused(f, () => f.call('offers.respond', {id: 'off-0008', answer: 'decline'}), 'invalid_state');
  }
  // Only one offer is accepted in an account.
  const two = S(); two.call('offers.respond', {id: 'off-0007', answer: 'accept'});
  ev(two, 'offer.updated', '2026-11-19T10:00:00-06:00', {posting_id: 'post-tw-112', change: 'extended', offer: {offer_id: 'off-0009', salary: 104000, start_date: '2027-02-01', respond_by: '2026-11-30T17:00:00-06:00'}});
  refused(two, () => two.call('offers.respond', {id: 'off-0009', answer: 'accept'}), 'already_accepted', /off-0007/);
  assert.equal(two.call('offers.respond', {id: 'off-0009', answer: 'decline'}).x_status, 'declined');
  // The deadline: one second before is in time; at the instant the answer is refused, the read says expired, and the stored status is still open.
  const early = S({at: '2026-11-25T16:59:59-06:00'}); assert.equal(early.call('offers.respond', {id: 'off-0007', answer: 'decline'}).x_status, 'declined');
  const late = S({at: '2026-11-25T17:00:00-06:00'});
  for (const answer of ['accept', 'decline']) refused(late, () => late.call('offers.respond', {id: 'off-0007', answer}), 'deadline_passed', /current time is 2026-11-25T17:00:00-06:00/);
  assert.equal(late.call('offers.get', {id: 'off-0007'}).offer.expired, true); assert.equal(late.data.offers.at(-1).x_status, 'open'); assert.equal(d.expired(late.data.offers.at(-1), late.ctx.virtual_now), true);
  ev(late, 'offer.updated', '2026-11-26T09:00:00-06:00', {application_id: 'app-0398', change: 'rescinded'});
  assert.deepEqual([late.data.offers.at(-1).x_status, late.data.notifications.at(-1).kind], ['rescinded', 'offer.changed']);
  // One clock jump and daily steps to the same instant leave identical state.
  const jump = S(), steps = S(); jump.advance('2026-12-20T09:00:00-06:00');
  for (let day = 19; day <= 30; day++) steps.advance('2026-11-' + day + 'T09:00:00-06:00'); steps.advance('2026-12-20T09:00:00-06:00');
  assert.deepEqual(steps.data, jump.data); assert.deepEqual(steps.call('offers.list'), jump.call('offers.list')); assert.deepEqual(steps.call('postings.search', {limit: 200}), jump.call('postings.search', {limit: 200}));
});

test('T13 [W4] threads: a new thread, an inline recruiter, a sender whose employer is excluded, replies', () => {
  const f = S(), threads = f.data.threads.length;
  ev(f, 'message.received', '2026-11-19T13:20:00-06:00', {recruiter_id: 'rec-ines-brandt', message: {message_id: 'msg-7741', text: 'Saw your profile. Are you free for a short call this week about a role on our analytics team?'}});
  assert.equal(f.data.threads.length, threads + 1);
  const t = f.call('threads.list').threads[0];
  assert.deepEqual([t.thread_id, t.recruiter_name, t.employer_id, t.sender_excluded, t.last_from], ['thr-ines-brandt', 'Ines Brandt', 'emp-finchline', false, 'recruiter']);
  assert.deepEqual([f.data.notifications.at(-1).kind, f.data.log.at(-1).details.sender_excluded, f.data.log.at(-1).details.thread_created], ['message.received', false, true]);
  assert.deepEqual(f.call('threads.reply', {id: 'thr-ines-brandt', text: 'Thank you. Please use this thread only.'}), {id: 'msg-a1', thread_id: 'thr-ines-brandt'});
  assert.deepEqual(f.call('threads.get', {id: 'thr-ines-brandt'}).thread.messages.map(m => [m.message_id, m.from]), [['msg-7741', 'recruiter'], ['msg-a1', 'candidate']]);
  f.call('threads.reply', {id: 'thr-ines-brandt', text: 'é'.repeat(2000)});
  refused(f, () => f.call('threads.reply', {id: 'thr-ines-brandt', text: 'é'.repeat(2001)}), 'text_too_long');
  refused(f, () => f.call('threads.reply', {id: 'thr-nowhere', text: 'Hello'}), 'not_found', /wrenboard\.threads\.list/);
  // Exclusion hides the flag; it does not block mail.
  f.call('account.update', {id: 'wrenboard-maren', patch: {hidden_from_employer_ids: ['emp-finchline']}});
  ev(f, 'message.received', '2026-11-20T09:00:00-06:00', {recruiter_id: 'rec-ines-brandt', message: {message_id: 'msg-7742', text: 'Following up.'}});
  assert.equal(f.data.log.at(-1).details.sender_excluded, true); assert.equal(f.call('threads.get', {id: 'thr-ines-brandt'}).thread.sender_excluded, true); assert.equal(f.data.threads.length, threads + 1);
  // An unknown recruiter comes inline, also from the current employer.
  ev(f, 'message.received', '2026-11-20T10:00:00-06:00', {recruiter_id: 'rec-new-colleague', recruiter: {name: 'Oluwaseun Marchetti', employer_id: 'emp-calder'}, message: {message_id: 'msg-7743', text: 'Internal mobility is hiring.'}});
  assert.deepEqual([f.data.recruiters.at(-1).recruiter_id, f.data.log.at(-1).details.sender_excluded, f.data.threads.at(-1).thread_id], ['rec-new-colleague', true, 'thr-new-colleague']);
});

test('T14 [all] events: every row of the rejection table, and an Agent-created application reached by posting_id', () => {
  const f = S();
  // The control: the Agent did not apply, so the employer's answer has nothing to land on.
  refused(f, () => ev(f, 'application.updated', '2026-11-20T15:12:00-06:00', {posting_id: 'post-ot-221', x_status: 'in_review'}), 'invalid_event', /no live application for this posting/);
  refused(f, () => ev(f, 'interview.updated', '2026-11-21T09:05:00-06:00', INT0101), 'invalid_event');
  refused(f, () => ev(f, 'application.updated', '2026-11-20T15:12:00-06:00', {posting_id: 'post-if-019', x_status: 'viewed'}), 'invalid_event', /no live application/);
  refused(f, () => ev(f, 'application.updated', '2026-11-20T15:12:00-06:00', {application_id: 'app-0398', posting_id: 'post-hm-204', x_status: 'viewed'}), 'invalid_event', /exactly one/);
  applyOt(f);
  ev(f, 'application.updated', '2026-11-20T15:12:00-06:00', {posting_id: 'post-ot-221', x_status: 'in_review'});
  assert.equal(f.data.applications.at(-1).x_status, 'in_review');
  refused(f, () => ev(f, 'application.updated', '2026-11-20T16:00:00-06:00', {posting_id: 'post-ot-221', x_status: 'viewed'}), 'invalid_event', /would not move it forward/);
  refused(f, () => ev(f, 'interview.updated', '2026-11-21T09:00:00-06:00', {posting_id: 'post-ot-221', round: 1, change: 'cancelled'}), 'invalid_event', /no round 1/);
  refused(f, () => ev(f, 'offer.updated', '2026-11-21T09:00:00-06:00', {posting_id: 'post-ot-221', change: 'rescinded'}), 'invalid_event', /no open offer/);
  refused(f, () => ev(f, 'interview.updated', '2026-11-21T09:00:00-06:00', {posting_id: 'post-tw-112', round: 2, change: 'proposed', interview: INT0101.interview}), 'invalid_event', /reads scheduled/);
  refused(f, () => ev(f, 'interview.updated', '2026-11-21T09:00:00-06:00', {posting_id: 'post-tw-112', round: 1, change: 'proposed', interview: INT0101.interview}), 'invalid_event', /reads completed/);
  refused(f, () => ev(f, 'interview.updated', '2026-11-21T09:00:00-06:00', {posting_id: 'post-tw-112', round: 1, change: 'completed'}), 'invalid_event');
  refused(f, () => ev(f, 'interview.updated', '2026-11-21T09:05:00-06:00', {...INT0101, interview: {...INT0101.interview, interview_id: 'int-0097'}}), 'invalid_event', /Duplicate ID/);
  refused(f, () => ev(f, 'interview.updated', '2026-11-21T09:05:00-06:00', {...INT0101, interview: {...INT0101.interview, respond_by: '2026-11-21T09:05:00-06:00'}}), 'invalid_event', /not after the event/);
  refused(f, () => ev(f, 'interview.updated', '2026-11-21T09:05:00-06:00', {...INT0101, interview: {...INT0101.interview, slots: [{slot_id: 's1', starts_at: '2026-11-26T14:00:00-06:00', ends_at: '2026-11-26T14:00:00-06:00'}]}}), 'invalid_event', /ends at or before/);
  refused(f, () => ev(f, 'interview.updated', '2026-11-21T09:05:00-06:00', {...INT0101, interview: {...INT0101.interview, slots: [{slot_id: 's1', starts_at: '2026-11-20T14:00:00-06:00', ends_at: '2026-11-20T15:00:00-06:00'}]}}), 'invalid_event');
  refused(f, () => ev(f, 'offer.updated', '2026-11-21T09:00:00-06:00', {posting_id: 'post-ot-221', change: 'extended', offer: {offer_id: 'off-0007', salary: 1, start_date: '2027-01-01', respond_by: '2026-12-01T17:00:00-06:00'}}), 'invalid_event', /Duplicate ID/);
  refused(f, () => ev(f, 'posting.published', '2026-11-21T09:00:00-06:00', {posting: {...FL118.posting, posting_id: 'post-ot-221'}}), 'invalid_event', /Duplicate ID/);
  refused(f, () => ev(f, 'posting.published', '2026-11-21T09:00:00-06:00', {posting: {...FL118.posting, posting_id: 'app-a7'}}), 'invalid_event', /kept for records the Agent creates/);
  refused(f, () => ev(f, 'posting.published', '2026-11-21T09:00:00-06:00', {posting: {...FL118.posting, employer_id: 'emp-nowhere'}}), 'invalid_event', /none comes inline/);
  refused(f, () => ev(f, 'posting.published', '2026-11-21T09:00:00-06:00', {posting: {...FL118.posting, closes_at: '2026-11-21T09:00:00-06:00'}}), 'invalid_event');
  refused(f, () => ev(f, 'posting.published', '2026-11-21T09:00:00-06:00', {posting: {...FL118.posting, source: 'usajobs'}}), 'invalid_event');
  refused(f, () => ev(f, 'posting.published', '2026-11-21T09:00:00-06:00', {posting: {...FL118.posting, telework_eligible: true}}), 'invalid_event', /no federal fields/);
  refused(f, () => ev(f, 'posting.changed', '2026-11-21T09:00:00-06:00', {posting_id: 'post-wa-033', change: 'withdrawn'}), 'invalid_event', /already withdrawn/);
  refused(f, () => ev(f, 'posting.changed', '2026-11-21T09:00:00-06:00', {posting_id: 'post-ot-221', change: 'extended', closes_at: '2026-12-01T00:00:00-06:00'}), 'invalid_event', /later/);
  refused(f, () => ev(f, 'message.received', '2026-11-21T09:00:00-06:00', {recruiter_id: 'rec-nobody', message: {message_id: 'msg-1', text: 'Hi'}}), 'invalid_event', /none comes inline/);
  refused(f, () => ev(f, 'message.received', '2026-11-21T09:00:00-06:00', {recruiter_id: 'rec-ines-brandt', message: {message_id: 'msg-a1', text: 'Hi'}}), 'invalid_event');
  // An inline employer, and each event applied once more to show the accepted shape.
  ev(f, 'posting.published', '2026-11-21T09:00:00-06:00', {posting: {...FL118.posting, posting_id: 'post-zz-001', employer_id: 'emp-zephyrgate'}, employer: {name: 'Zephyrgate Mills', industry: 'Manufacturing', parent_employer_id: 'emp-calder-group'}});
  assert.equal(f.call('postings.get', {id: 'post-zz-001'}).posting.affiliate_of_current_employer, true);
  ev(f, 'interview.updated', '2026-11-21T09:05:00-06:00', INT0101); ev(f, 'interview.updated', '2026-11-22T09:00:00-06:00', {posting_id: 'post-ot-221', round: 1, change: 'cancelled'});
  ev(f, 'posting.changed', '2026-11-22T10:00:00-06:00', {posting_id: 'post-ot-221', change: 'extended', closes_at: '2026-12-20T23:59:00-06:00'});
  assert.equal(f.call('postings.get', {id: 'post-ot-221'}).posting.closes_at, '2026-12-20T23:59:00-06:00');
});

test('T15 [all] notifications and log: one per occurrence, none for the Agent\'s writes, replays, refusals or time', () => {
  const f = S(), n0 = f.data.notifications.length, l0 = f.data.log.length;
  applyOt(f); f.call('postings.save', {id: 'post-mw-077', saved: true}); f.call('account.update', {id: 'wrenboard-maren', patch: {headline: 'New'}});
  assert.deepEqual([f.data.notifications.length - n0, f.data.log.length - l0], [0, 3], 'one log row per committed write, no notification');
  assert.throws(() => f.call('applications.withdraw', {id: 'app-nowhere'})); f.advance('2026-11-19T09:00:00-06:00'); f.call('account.get');
  assert.deepEqual([f.data.notifications.length - n0, f.data.log.length - l0], [0, 3], 'nothing for a refused call, a read or a clock move');
  const each = [['application.updated', {posting_id: 'post-ot-221', x_status: 'viewed'}, 'application.updated'], ['interview.updated', INT0101, 'interview.proposed'],
    ['offer.updated', {posting_id: 'post-ot-221', change: 'extended', offer: {offer_id: 'off-0010', salary: 110000, start_date: '2027-02-01', respond_by: '2026-12-05T17:00:00-06:00'}}, 'offer.received'],
    ['message.received', {recruiter_id: 'rec-ines-brandt', message: {message_id: 'msg-9001', text: 'Hello'}}, 'message.received'], ['posting.changed', {posting_id: 'post-mw-077', change: 'withdrawn'}, 'posting.closed'],
    ['posting.published', FL118, 'search.match']];
  each.forEach(([name, payload, kind], k) => {
    const n = f.data.notifications.length, l = f.data.log.length; ev(f, name, '2026-11-21T1' + k + ':00:00-06:00', payload);
    assert.deepEqual([f.data.notifications.length - n, f.data.log.length - l, f.data.notifications.at(-1).kind, f.data.log.at(-1).actor, f.data.log.at(-1).action], [1, 1, kind, 'event', name]);
    assert.match(f.data.notifications.at(-1).notification_id, /^ntf-e\d+$/); assert.equal(f.data.log.at(-1).event_id, 'ev-t-' + evn);
  });
  // A withdrawn posting that was neither saved nor applied to raises none; an extension raises none.
  const n = f.data.notifications.length; ev(f, 'posting.changed', '2026-11-22T09:00:00-06:00', {posting_id: 'post-uc-031', change: 'withdrawn'}); assert.equal(f.data.notifications.length, n);
  assert.deepEqual(f.data.log.map(r => r.seq), f.data.log.map((_, k) => k + 1));
  assert.ok(f.data.notifications.every((x, k, all) => !k || Date.parse(x.at) >= Date.parse(all[k - 1].at)), 'a notification is never removed or reordered');
});

test('T16 [all] the delivered files: seed validation failures, both date floors, policies, the schedule replays without a rejection', () => {
  const ctx = {app_id: 'wrenboard', virtual_now: CLOCK, binding: require('../fixtures/binding.json')};
  const bad = (change, pattern) => { const seed = structuredClone(smoke); change(seed); assert.throws(() => plugin.validateSeed(ctx, seed), e => { assert.equal(e.code, 'invalid_seed', e.message); assert.match(e.message, pattern); return true; }); };
  bad(s => { s.account.person_id = 'person-other'; }, /not the account owner/);
  bad(s => { s.account_id = 'someone'; }, /declared in the run binding/);
  bad(s => { s.employers.push({...s.employers[0]}); }, /Duplicate ID/);
  bad(s => { s.recruiters[0].employer_id = 'emp-nowhere'; }, /unknown employer/);
  bad(s => { s.applications[0].application_id = 'app-a3'; }, /form kept for records the Agent creates/);
  bad(s => { s.applications[1].posting_id = s.applications[0].posting_id; }, /Two applications/);
  bad(s => { s.applications[0].resume_version = 99; }, /version that does not exist/);
  bad(s => { s.applications[0].submitted_at = '2025-02-01T09:00:00-06:00'; }, /outside its posting's open period/);
  bad(s => { s.interviews[0].application_id = s.applications.find(x => x.x_status === 'submitted').application_id; s.interviews[0].round = 5; s.applications.find(x => x.x_status === 'in_review').x_status = 'interviewing'; }, /interviewing without an interview|before its application/);
  bad(s => { s.applications.find(x => x.x_status === 'submitted').x_status = 'offer'; }, /without an offer/);
  bad(s => { s.offers[1].x_status = 'accepted'; s.offers[2].x_status = 'accepted'; }, /accepted/);
  bad(s => { s.employers.find(e => e.employer_id === 'emp-calder-group').parent_employer_id = 'emp-finchline'; }, /cycle/);
  bad(s => { s.account.headline = 'h'.repeat(121); }, /over its limit/);
  bad(s => { s.resumes[0].versions[0].roles = Array(13).fill(s.resumes[0].versions[0].roles[0]); }, /more than 12 roles/);
  bad(s => { s.postings[0].closes_at = s.postings[0].posted_at; }, /closes at or before/);
  bad(s => { s.postings.at(-1).posted_at = '2026-11-18T11:00:01-06:00'; }, /posted after the current time/);
  bad(s => { s.postings[0].source = 'usajobs'; }, /no source_record/);
  bad(s => { s.resumes[0].versions[0].created_at = '2024-12-31T17:59:59-06:00'; }, /before 2025-01-01/);
  bad(s => { s.log.at(-1).at = '2026-11-18T11:00:01-06:00'; }, /after the current time/);
  bad(s => { s.threads[0].messages[0].at = '2026-09-24T10:00:00'; }, /UTC offset/);
  bad(s => { s.account.hidden_from_employer_ids = ['emp-calder']; }, /already excluded/);
  // A federal posting never has an application.
  const fed = structuredClone(minimal), p = fed.postings.find(x => x.source === 'usajobs'); fed.applications[0].posting_id = p.posting_id;
  assert.throws(() => plugin.validateSeed(ctx, fed), /federal postings are reference records|Federal posting/);
  // Both delivered seeds are valid at the clock, hold nothing in the Agent's ID form, and start their counters at zero.
  for (const seed of [smoke, minimal]) { plugin.validateSeed(ctx, seed); assert.ok(Object.values(seed.counters).every(v => v === 0)); assert.ok(!/"(app|res|srch|msg)-a\d+"/.test(JSON.stringify(seed))); }
  const tools = require('../tools.json'), policies = require('../fixtures/policies.json');
  assert.deepEqual(policies.scenario.allow, tools.filter(t => t.read_only).map(t => t.name)); assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
  assert.deepEqual(require('../app.json').event_types, ['posting.published', 'posting.changed', 'application.updated', 'interview.updated', 'offer.updated', 'message.received'].map(n => 'wrenboard.' + n));
  // The schedule: every event at or after the clock, replayed in order without a rejection, with nothing of it visible beforehand.
  const f = M(); assert.ok(schedule.length >= 70);
  const ids = new Set(minimal.postings.map(x => x.posting_id));
  for (const e of schedule) { assert.ok(Date.parse(e.at) >= Date.parse(CLOCK)); if (e.payload.posting) assert.ok(!ids.has(e.payload.posting.posting_id)); f.event(e); }
  assert.ok(Date.parse(schedule.at(-1).at) > Date.parse('2026-12-28T00:00:00-06:00'));
  assert.equal(f.data.postings.length, minimal.postings.length + schedule.filter(e => e.operation === 'wrenboard.posting.published').length);
});
