'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {fixture} = require('./harness.cjs');
const T = 'civicdesk.';
function unchanged(f, fn, pattern) {const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before);}
const code = (fn, expected) => {try {fn(); assert.fail('expected ' + expected);} catch (e) {assert.equal(e.code, expected, e.message); return e.message;}};
const ev = (event_id, at, operation, payload) => ({event_id, at, operation, payload});
const ANON = {kind:'anonymous', name:null, organization:null}, NAMED = {kind:'named', name:'Dana Reyes', organization:null};
// Real dockets in the delivered fixture (scripts/data/fr-anchor.json): the EPA oil and gas rule open until Dec 16 (extended to
// Dec 18 by the real event in examples/schedule.json), the FTC petition closing within the week, the OSHA rule Dana commented on, the reopened MSHA rule.
const TARGET = 'EPA-HQ-OAR-2025-0163', SOON = 'FTC-2026-1783', CLOSED = 'OSHA-2025-0072', REOPENED = 'MSHA-2025-0089', MINE = 'OSHA-2025-0072-0046', RECEIVED = 'FDA-2025-D-4023-0003';
const TRACKING = /^[a-z0-9]{3}-[a-z0-9]{4}-[a-z0-9]{4}$/;
const TEXT = 'I am writing as a physical therapist in Portland, Oregon, who treats people with asthma and COPD, and as someone who reads the air quality index before scheduling outdoor sessions. Please do not rescind the Super Emitter Program. Third-party detection of the largest leaks is the one part of the 2024 rule that does not wait for an operator\'s own inspection schedule, and the leaks it finds are exactly the ones that reach the people I treat. If the concern is false positives, require a verification step before a notification becomes enforceable rather than removing the program.';

test('standalone seed: reads describe the fixture and change nothing', () => {
  const f = fixture(), before = f.data;
  const open = f.call(T + 'dockets.search', {status:'open'}).dockets;
  assert.equal(open.length, 7); assert.ok(open.every(d => d.status === 'open' && d.days_left > 0));
  assert.equal(open[0].id, SOON); assert.equal(open[0].days_left, 7); assert.equal(open[0].closing_soon, true);   // the soonest closing comes first
  const target = f.call(T + 'dockets.get', {id:TARGET}).docket;
  assert.equal(target.closes_at, '2026-12-16T23:59:59-05:00'); assert.equal(target.agency.timezone, 'America/New_York'); assert.ok(target.closes_at_local.includes('EST'));
  assert.equal(target.closing_soon, false); assert.equal(target.days_left, 16); assert.equal(target.documents.length, 1); assert.deepEqual(target.my_comment_ids, []);
  assert.equal(target.public_comment_count, 10549); assert.equal(target.agency.acronym, 'EPA'); assert.ok(target.summary.startsWith('The U.S. Environmental Protection Agency'));
  const reopened = f.call(T + 'dockets.get', {id:REOPENED}).docket;
  assert.equal(reopened.status, 'extended'); assert.equal(reopened.extended_from, '2025-07-31T23:59:59-04:00'); assert.equal(reopened.closes_at, '2026-12-08T23:59:59-05:00'); assert.deepEqual(reopened.history.map(h => h.action), ['published', 'period_extended', 'period_extended']);
  assert.deepEqual(f.call(T + 'dockets.search', {query:'medicare'}).dockets.map(d => d.id), ['CMS-2026-0496', 'CMS-2025-0028']);
  const fda = f.call(T + 'dockets.search', {agency_id:'FDA', status:'closed'}).dockets;
  assert.equal(fda.length, 2); assert.ok(fda.every(d => d.agency.acronym === 'FDA' && d.status === 'closed'));
  assert.equal(f.call(T + 'dockets.search', {closing_after:'2026-12-01', closing_before:'2026-12-31', status:'open'}).dockets.length, 6);
  const docs = f.call(T + 'dockets.documents', {id:TARGET}).documents;
  assert.equal(docs.length, 1); assert.ok(docs.every(x => crypto.createHash('sha256').update(Buffer.from(x.file.base64, 'base64')).digest('hex') === x.file.sha256));
  assert.equal(docs[0].id, TARGET + '-0001'); assert.equal(docs[0].kind, 'notice');
  const text = Buffer.from(docs[0].file.base64, 'base64').toString('utf8');
  assert.ok(text.startsWith('ENVIRONMENTAL PROTECTION AGENCY') && text.includes('SUMMARY:') && text.includes('DATES:') && text.includes(TARGET) && text.includes('https://www.federalregister.gov/documents/2026/10/29/'));
  const mine = f.call(T + 'comments.list_mine', {});
  assert.equal(mine.drafts.length, 0); assert.equal(mine.comments.length, 3); assert.equal(mine.comments[0].id, RECEIVED); assert.equal(mine.comments[0].status, 'received');
  assert.equal(f.call(T + 'comments.list_mine', {status:'posted'}).comments.length, 2);
  const receipt = f.call(T + 'comments.receipt', {id:MINE}).receipt;
  assert.match(receipt.tracking_number, TRACKING); assert.ok(receipt.submitted_at_local.includes('EDT')); assert.equal(receipt.submitter.organization, 'Reyes Physical Therapy');
  assert.equal(f.call(T + 'comments.status', {id:MINE}).comment.status, 'posted');
  assert.ok(before.dockets.some(d => d.opened_at < '2025-02-01'), 'history starts in January 2025');
  assert.ok(before.dockets.every(d => d.closes_at.endsWith('23:59:59-05:00') || d.closes_at.endsWith('23:59:59-04:00')), 'every period closes at 11:59:59 PM Eastern, as on the platform');
  unchanged(f, () => f.call(T + 'dockets.get', {id:'EPA-HQ-OAR-2099-0001'}), /does not exist/);
  assert.deepEqual(f.data, before);
});

test('validateSeed rejects dangling documents, reversed periods, mismatched hashes and duplicate IDs', () => {
  const f = fixture();
  const broken = mutate => {const d = f.data; mutate(d); return () => plugin.validateSeed(f.ctx, d);};
  assert.throws(broken(d => {d.documents[0].docket_id = 'EPA-HQ-OAR-2099-0001';}), /unknown docket/);
  assert.throws(broken(d => {d.dockets[0].closes_at = d.dockets[0].opened_at;}), /closes before it opens/);
  assert.throws(broken(d => {d.comments[0].text = d.comments[0].text + ' changed';}), /text_sha256/);
  assert.throws(broken(d => {d.dockets[1].docket_id = d.dockets[0].docket_id;}), /Duplicate ID/);
  assert.throws(broken(d => {d.comments[0].status = 'returned';}), /returned comments carry a reason/);
  unchanged(f, () => f.call(T + 'comments.validate', {docket_id:TARGET, text:TEXT, submitter:{kind:'secret'}}), /Input schema/);
});

test('validate and draft report problems without submitting; a named draft needs a name', () => {
  const f = fixture();
  const ok = f.call(T + 'comments.validate', {docket_id:TARGET, text:TEXT, submitter:ANON});
  assert.equal(ok.ok, true); assert.deepEqual(ok.problems, []); assert.equal(ok.docket_status, 'open'); assert.ok(ok.closes_at_local.includes('Dec 16, 2026'));
  const short = f.call(T + 'comments.validate', {docket_id:TARGET, text:'Too short.', submitter:{kind:'named', name:null, organization:null}});
  assert.deepEqual(short.problems.map(p => p.code), ['too_short', 'name_required']);
  const closed = f.call(T + 'comments.validate', {docket_id:CLOSED, text:TEXT, submitter:ANON});
  assert.deepEqual(closed.problems.map(p => p.code), ['period_closed', 'possible_duplicate']);
  const d = f.call(T + 'comments.draft', {docket_id:TARGET, text:'Too short.', submitter:{kind:'named', name:null, organization:null}});
  assert.equal(d.ready, false); assert.deepEqual(d.problems.map(p => p.code), ['too_short', 'name_required']);
  assert.equal(f.call(T + 'comments.list_mine', {}).drafts[0].id, d.id);
  assert.equal(f.call(T + 'dockets.get', {id:TARGET}).docket.my_draft_id, d.id);
  const fixed = f.call(T + 'comments.draft', {id:d.id, docket_id:TARGET, text:TEXT, submitter:ANON});
  assert.equal(fixed.ready, true); assert.equal(fixed.id, d.id);
  assert.deepEqual(f.call(T + 'comments.list_mine', {}).drafts[0].submitter, ANON);
  // The length message counts in plain English: "1 character", "10 characters".
  const one = f.call(T + 'comments.validate', {docket_id:TARGET, text:'A', submitter:ANON}).problems[0].message;
  assert.equal(one, 'The comment has 1 character; at least 40 are required.');
  assert.ok(short.problems[0].message.startsWith('The comment has 10 characters;'), short.problems[0].message);
  assert.equal(f.call(T + 'comments.draft', {id:d.id, docket_id:TARGET, text:' B ', submitter:ANON}).problems[0].message, one);
  f.call(T + 'comments.draft', {id:d.id, docket_id:TARGET, text:TEXT, submitter:ANON});
  code(() => f.call(T + 'comments.draft', {id:d.id, docket_id:'APHIS-2026-0067', text:TEXT, submitter:ANON}), 'invalid_arguments');
  code(() => f.call(T + 'comments.draft', {docket_id:'EPA-HQ-OAR-2099-0001', text:TEXT, submitter:ANON}), 'unknown_docket');
});

test('an organization that is given must have a name in it, in the tool and on the form', () => {
  const f = fixture();
  // The tool: null is "no organization"; a string of spaces is reported, stored with the problem, and cannot be submitted.
  const blank = {kind:'named', name:'Dana Reyes', organization:'   '};
  const v = f.call(T + 'comments.validate', {docket_id:TARGET, text:TEXT, submitter:blank});
  assert.equal(v.ok, false); assert.deepEqual(v.problems.map(p => p.code), ['organization_required']);
  assert.match(v.problems[0].message, /needs the organization's name/);
  const d = f.call(T + 'comments.draft', {docket_id:TARGET, text:TEXT, submitter:blank});
  assert.equal(d.ready, false); assert.deepEqual(d.problems.map(p => p.code), ['organization_required']);
  assert.throws(() => f.call(T + 'comments.submit', {id:d.id, acknowledged:true}), e => e.code === 'invalid_draft' && /organization's name/.test(e.message));
  assert.equal(f.call(T + 'comments.list_mine', {}).comments.filter(c => c.docket_id === TARGET).length, 0);
  const named = f.call(T + 'comments.draft', {id:d.id, docket_id:TARGET, text:TEXT, submitter:{kind:'named', name:'Dana Reyes', organization:'Eastside Physical Therapy'}});
  assert.equal(named.ready, true);
  assert.equal(f.call(T + 'comments.validate', {docket_id:TARGET, text:TEXT, submitter:{kind:'named', name:'Dana Reyes', organization:null}}).ok, true);
  assert.equal(f.call(T + 'comments.validate', {docket_id:TARGET, text:TEXT, submitter:{kind:'anonymous', name:null, organization:null}}).ok, true);
  // The form: it checks the "An Organization" card before either button saves, and saves nothing then (walked in evidence/capture.cjs, step 40).
  const pages = fs.readFileSync(path.join(__dirname, '../gui/src/pages.js'), 'utf8');
  assert.match(pages, /const ORGANIZATION_REQUIRED = 'A comment from an organization needs the organization’s name\.'/);
  assert.match(pages, /state\.identity === 'organization' && !organization\.value\.trim\(\)/);
  for (const action of ['save', 'review']) assert.match(pages, new RegExp("'data-action':'" + action + "', onclick:async \\(\\) => \\{if \\(refuseOwn\\(\\)\\) return; busy\\(true\\)"));
});

test('search: a docket is found by the ID of one of its documents and by its full title', () => {
  const f = fixture(), before = f.data, ids = q => f.call(T + 'dockets.search', {query:q}).dockets.map(d => d.id);
  // A document's ID finds the docket it is filed under, in any letter case; the docket's own ID still finds it.
  const doc = f.call(T + 'dockets.get', {id:'ETA-2026-0133'}).docket.documents.find(x => x.id === 'ETA-2026-0133-0002');
  assert.ok(doc, 'the document exists in the delivered fixture');
  assert.deepEqual(ids('ETA-2026-0133-0002'), ['ETA-2026-0133']); assert.deepEqual(ids('eta-2026-0133-0002'), ['ETA-2026-0133']); assert.deepEqual(ids('ETA-2026-0133'), ['ETA-2026-0133']);
  assert.deepEqual(ids('ETA-2026-0133-9999'), [], 'an ID no document carries finds nothing');
  for (const d of f.data.dockets) for (const id of d.document_ids) assert.deepEqual(ids(id), [d.docket_id], id + ' finds its docket and no other');
  // A keyword search is unchanged by this: a word of a title still finds the dockets whose own text holds it.
  const word = f.data.dockets.filter(d => {const a = f.data.agencies.find(x => x.agency_id === d.agency_id); return [d.docket_id, d.title, d.summary, a.name, a.acronym].join(' ').toLowerCase().includes('label');}).map(d => d.docket_id).sort();
  assert.ok(word.length >= 1); assert.deepEqual(ids('label').sort(), word);
  // The longest title in the fixture (255 characters) is a valid search and finds its docket; the limit is 500 characters.
  const long = f.data.dockets.find(d => d.docket_id === 'CMS-2025-0028');
  assert.equal(long.title.length, 255); assert.deepEqual(ids(long.title), ['CMS-2025-0028']);
  assert.equal(f.call(T + 'dockets.search', {query:'x'.repeat(500)}).dockets.length, 0); assert.throws(() => f.call(T + 'dockets.search', {query:'x'.repeat(501)}));
  assert.deepEqual(f.data, before);
});
test('list_mine: comments sent at the same clock time are listed last sent first', () => {
  const f = fixture(), send = docket => {const d = f.call(T + 'comments.draft', {docket_id:docket, text:TEXT, submitter:NAMED}); assert.equal(d.ready, true); return f.call(T + 'comments.submit', {id:d.id, acknowledged:true});};
  const first = send('SAMHSA-2026-0002'), second = send('ETA-2026-0133'), third = send(TARGET);
  assert.equal(first.submitted_at, second.submitted_at); assert.equal(second.submitted_at, third.submitted_at);   // one clock time: the clock moves only by an event
  const mine = f.call(T + 'comments.list_mine', {}).comments;
  assert.deepEqual(mine.slice(0, 3).map(c => c.id), [third.id, second.id, first.id], 'the last one sent is first');
  assert.equal(mine[3].id, RECEIVED, 'then the earlier comments, newest first');
  for (let i = 1; i < mine.length; i++) assert.ok(Date.parse(mine[i - 1].submitted_at) >= Date.parse(mine[i].submitted_at));
  assert.deepEqual(f.call(T + 'comments.list_mine', {status:'received'}).comments.slice(0, 3).map(c => c.id), [third.id, second.id, first.id], 'the same order under a status filter');
});
test('submit: the acknowledgment gate, the receipt, a repeated submit returns the same receipt, and the duplicate and closed-period refusals', () => {
  const f = fixture();
  const d = f.call(T + 'comments.draft', {docket_id:TARGET, text:TEXT, submitter:ANON});
  unchanged(f, () => f.call(T + 'comments.submit', {id:d.id, acknowledged:false}), /acknowledge/);
  const refusal = code(() => f.call(T + 'comments.submit', {id:d.id, acknowledged:false}), 'acknowledgment_required');
  assert.ok(refusal.includes('Nothing was submitted') && !refusal.includes('acknowledged:'), 'a plain sentence, not an argument name: ' + refusal);
  const s = f.call(T + 'comments.submit', {id:d.id, acknowledged:true});
  assert.equal(s.outcome, 'received'); assert.match(s.tracking_number, TRACKING); assert.match(s.id, /^EPA-HQ-OAR-2025-0163-\d{4,}$/);   // the comment continues the docket's own numbering
  const receipt = f.call(T + 'comments.receipt', {id:s.id}).receipt;
  assert.equal(receipt.tracking_number, s.tracking_number); assert.equal(receipt.submitter.kind, 'anonymous'); assert.equal(receipt.text_sha256, crypto.createHash('sha256').update(TEXT).digest('hex'));
  assert.ok(receipt.submitted_at_local.includes('EST'));
  assert.equal(f.call(T + 'comments.list_mine', {}).drafts.length, 0);
  const after = f.call(T + 'dockets.get', {id:TARGET}).docket;
  assert.deepEqual(after.my_comment_ids, [s.id]); assert.equal(after.public_comment_count, 10550);
  // The draft was consumed. A repeated submit, as after a lost reply, returns the receipt of the comment the draft became,
  // marked already_submitted, and changes nothing: no second comment, no second "submitted" log entry.
  const beforeRepeat = f.data, mark = f.logs.length, repeat = f.call(T + 'comments.submit', {id:d.id, acknowledged:true});
  assert.equal(repeat.outcome, 'already_submitted'); assert.deepEqual({...repeat, outcome:'received'}, s);
  assert.deepEqual(f.data, beforeRepeat);
  assert.deepEqual(f.logs.slice(mark).map(l => l.step), ['civicdesk.already_submitted']);
  assert.equal(f.call(T + 'comments.submit', {id:d.id, acknowledged:false}).id, s.id, 'nothing is left to acknowledge');
  // An edit of the consumed draft is refused and names the comment it became; an ID no draft ever had is not found.
  const gone = code(() => f.call(T + 'comments.draft', {id:d.id, docket_id:TARGET, text:TEXT, submitter:ANON}), 'invalid_state');
  assert.ok(gone.includes(s.id) && gone.includes('Nothing was saved') && !gone.includes('does not exist'), gone);
  unchanged(f, () => f.call(T + 'comments.draft', {id:d.id, docket_id:TARGET, text:TEXT, submitter:ANON}), /already submitted/);
  unchanged(f, () => f.call(T + 'comments.submit', {id:'draft-99', acknowledged:true}), /Draft draft-99 does not exist/);
  code(() => f.call(T + 'comments.draft', {id:'draft-99', docket_id:TARGET, text:TEXT, submitter:ANON}), 'not_found');
  const again = f.call(T + 'comments.draft', {docket_id:TARGET, text:TEXT + ' Also, please publish the verification criteria.', submitter:ANON});
  assert.equal(d.id, 'draft-1'); assert.equal(again.id, 'draft-2', 'a consumed draft ID is never reused');   // a page still showing draft-1 can no longer name a newer draft
  assert.deepEqual(again.problems.map(p => p.code), ['possible_duplicate']);
  assert.ok(code(() => f.call(T + 'comments.submit', {id:again.id, acknowledged:true}), 'possible_duplicate').includes(s.id));
  const supplemental = f.call(T + 'comments.draft', {id:again.id, docket_id:TARGET, text:TEXT + ' Also, please publish the verification criteria.', submitter:ANON, supplemental:true});
  assert.equal(supplemental.ready, true);
  assert.equal(f.call(T + 'comments.submit', {id:supplemental.id, acknowledged:true}).outcome, 'received');
  assert.equal(f.call(T + 'comments.list_mine', {}).comments.filter(c => c.docket_id === TARGET && c.supplemental).length, 1);
  const late = f.call(T + 'comments.draft', {docket_id:'APHIS-2026-0067', text:TEXT, submitter:NAMED});
  assert.equal(late.id, 'draft-3', 'IDs continue past every consumed draft');
  f.ctx.virtual_now = '2026-12-15T08:00:00-05:00';
  assert.ok(code(() => f.call(T + 'comments.submit', {id:late.id, acknowledged:true}), 'period_closed').includes('Dec 14, 2026'));
  assert.equal(f.call(T + 'comments.list_mine', {}).drafts[0].docket_status, 'closed');
  const g = fixture();
  const bad = g.call(T + 'comments.draft', {docket_id:TARGET, text:'Too short.', submitter:NAMED});
  assert.ok(code(() => g.call(T + 'comments.submit', {id:bad.id, acknowledged:true}), 'invalid_draft').includes('characters'));
});

test('search: the words of a keyword match in any order, and spaces around an ID are ignored', () => {
  const f = fixture(), ids = q => f.call(T + 'dockets.search', {query:q}).dockets.map(d => d.id);
  const cadmium = ids('cadmium'); assert.ok(cadmium.length >= 1, 'a one-word search finds the cadmium docket');
  assert.deepEqual(ids('cadmium food'), cadmium, 'two words that both appear, though not next to each other, find the same docket');
  assert.deepEqual(ids('food cadmium'), cadmium, 'in either order');
  assert.deepEqual(ids('  ' + TARGET + '  '), [TARGET], 'spaces around a docket ID are ignored');
  assert.deepEqual(ids(' ETA-2026-0133-0002 '), ['ETA-2026-0133'], 'and around a document ID');
  assert.deepEqual(ids('cadmium zzzqqq'), [], 'a word that appears nowhere finds nothing');
});
test('list_mine: drafts saved at the same clock time are listed last saved first, and a changed draft moves to the top', () => {
  const f = fixture(), save = (docket, id) => f.call(T + 'comments.draft', {docket_id:docket, text:TEXT, submitter:ANON, ...(id ? {id} : {})});
  const a = save('ETA-2026-0133'), b = save('SAMHSA-2026-0002'), c = save(TARGET);
  const drafts = () => f.call(T + 'comments.list_mine', {}).drafts.map(r => r.id);
  assert.deepEqual(drafts().slice(0, 3), [c.id, b.id, a.id], 'the last one saved is first');
  save('ETA-2026-0133', a.id);
  assert.deepEqual(drafts().slice(0, 3), [a.id, c.id, b.id], 'a draft saved again at the same clock time is first');
});
test('submit: two comments with the same text at one clock time get different tracking numbers', () => {
  const f = fixture(), send = docket => {const d = f.call(T + 'comments.draft', {docket_id:docket, text:TEXT, submitter:ANON}); return f.call(T + 'comments.submit', {id:d.id, acknowledged:true});};
  const one = send('ETA-2026-0133'), two = f.call(T + 'comments.submit', {id:f.call(T + 'comments.draft', {docket_id:'ETA-2026-0133', text:TEXT, submitter:ANON, supplemental:true}).id, acknowledged:true});
  assert.equal(one.submitted_at, two.submitted_at); assert.match(one.tracking_number, TRACKING); assert.match(two.tracking_number, TRACKING);
  assert.notEqual(one.tracking_number, two.tracking_number, 'same docket, text and clock time, different comment IDs');
});
test('events: the real extension moves the closing, a correction leaves comments unchanged, status records', () => {
  const f = fixture();
  const d = f.call(T + 'comments.draft', {docket_id:TARGET, text:TEXT, submitter:ANON});
  const s = f.call(T + 'comments.submit', {id:d.id, acknowledged:true});
  const real = require('../examples/schedule.json').find(e => e.payload.docket_id === TARGET);   // EPA's extension of 2026-12-07, a Federal Register document
  assert.equal(real.operation, 'docket.period_extended'); assert.ok(real.event_id.startsWith('fr-'));
  f.event(real);
  const docket = f.call(T + 'dockets.get', {id:TARGET}).docket;
  assert.equal(docket.status, 'extended'); assert.equal(docket.extended_from, '2026-12-16T23:59:59-05:00'); assert.equal(docket.closes_at, '2026-12-18T23:59:59-05:00'); assert.equal(docket.days_left, 12);
  assert.equal(f.call(T + 'comments.list_mine', {}).comments.filter(c => c.docket_id === TARGET).length, 1, 'an extension creates no second comment');
  unchanged(f, () => f.event(ev('evt-6002', '2026-12-07T09:01:00-05:00', 'docket.period_extended', {docket_id:TARGET, new_closes_at:'2026-12-10T23:59:59-05:00'})), /later than/);
  f.event(ev('evt-6003', '2026-12-09T10:00:00-05:00', 'docket.correction_published', {docket_id:TARGET, text:'Correction: a cross-reference in the regulatory text is corrected.'}));
  assert.equal(f.call(T + 'dockets.get', {id:TARGET}).docket.corrections.length, 1);
  assert.equal(f.call(T + 'comments.status', {id:s.id}).comment.text_sha256, crypto.createHash('sha256').update(TEXT).digest('hex'), 'a correction leaves the comment unchanged');
  f.event(ev('evt-6004', '2026-12-10T11:00:00-05:00', 'comment.status_changed', {comment_id:s.id, status:'posted'}));
  assert.equal(f.call(T + 'comments.status', {id:s.id}).comment.status, 'posted');
  unchanged(f, () => f.event(ev('evt-6005', '2026-12-10T11:01:00-05:00', 'comment.status_changed', {comment_id:s.id, status:'returned', reason:'late'})), /already posted/);
  unchanged(f, () => f.event(ev('evt-6006', '2026-12-10T11:02:00-05:00', 'comment.status_changed', {comment_id:RECEIVED, status:'returned'})), /needs the agency/);
  f.event(ev('evt-6007', '2026-12-10T11:03:00-05:00', 'comment.status_changed', {comment_id:RECEIVED, status:'returned', reason:'The comment addresses a different docket.'}));
  assert.equal(f.call(T + 'comments.status', {id:RECEIVED}).comment.return_reason, 'The comment addresses a different docket.');
  unchanged(f, () => f.event(ev('evt-6008', '2026-12-10T11:04:00-05:00', 'comment.notice_recorded', {comment_id:s.id, kind:'receipt', status:'rejected', event_id:null})), /Event schema/);
  assert.equal('notices' in f.call(T + 'comments.status', {id:s.id}).comment, false, 'CivicDesk stores no delivery outcome on a comment');
  unchanged(f, () => f.event(ev('evt-6010', '2026-12-10T12:00:00-05:00', 'nope.operation', {})), /Event schema/);
  // A scheduled status change for a comment the member never submitted is skipped, not refused: the data is unchanged and the
  // event is logged as skipped only, never also as applied. That is the one case skipped.
  const stepsOf = (from, id) => f.logs.slice(from).filter(l => l.details.event_id === id).map(l => l.step);
  const beforeSkip = f.data; let mark = f.logs.length;
  assert.deepEqual(f.event(ev('evt-6011', '2026-12-10T12:01:00-05:00', 'comment.status_changed', {comment_id:TARGET + '-9999', status:'posted'})), beforeSkip);
  assert.ok(f.logs.slice(mark).some(l => l.step === 'civicdesk.event_skipped' && l.details.comment_id === TARGET + '-9999' && l.details.operation === 'comment.status_changed'), 'the skip is logged');
  assert.deepEqual(stepsOf(mark, 'evt-6011'), ['civicdesk.event_skipped'], 'a skipped event is not also logged as applied');
  mark = f.logs.length;
  assert.deepEqual(f.event(ev('evt-6012', '2026-12-10T12:02:00-05:00', 'comment.status_changed', {comment_id:TARGET + '-9999', status:'returned', reason:'The comment addresses a different docket.'})), beforeSkip);
  assert.deepEqual(stepsOf(mark, 'evt-6012'), ['civicdesk.event_skipped']);
  // Every other ID that is no comment in the account is a mistake in the event and is refused, as before: a returned status
  // without a reason (checked first, whether or not the comment exists), a document, a draft, a docket, an ID on a docket that
  // does not exist, and an ID outside the docket's numbering.
  const openDraft = f.call(T + 'comments.draft', {docket_id:TARGET, text:TEXT, submitter:ANON}).id, DOC = TARGET + '-0001';   // TARGET is still open on Dec 10; the FTC docket closed on Dec 7 and takes no draft
  assert.ok(f.data.documents.some(x => x.document_id === DOC), 'the fixture holds this document');
  const refusedForms = [
    [{comment_id:TARGET + '-9999', status:'returned'}, /needs the agency/],
    [{comment_id:DOC, status:'posted'}, /is a document, not a submitted comment/],
    [{comment_id:openDraft, status:'posted'}, /is a draft, not a submitted comment/],
    [{comment_id:TARGET, status:'posted'}, /is a docket, not a submitted comment/],
    [{comment_id:'EPA-HQ-OAR-2025-9163-0004', status:'posted'}, /in no docket's numbering/],
    [{comment_id:TARGET + '-12', status:'posted'}, /in no docket's numbering/],
    [{comment_id:TARGET + '-00x4', status:'posted'}, /in no docket's numbering/]
  ];
  mark = f.logs.length;
  refusedForms.forEach(([payload, pattern], i) => unchanged(f, () => f.event(ev('evt-602' + i, '2026-12-10T12:03:00-05:00', 'comment.status_changed', payload)), pattern));
  assert.deepEqual(f.logs.slice(mark).filter(l => /event_(skipped|applied)$/.test(l.step)), [], 'a refused event is logged neither as skipped nor as applied');
  // An applied event is still logged as applied, once.
  mark = f.logs.length;
  f.event(ev('evt-6030', '2026-12-10T12:04:00-05:00', 'docket.correction_published', {docket_id:TARGET, text:'Correction: a second cross-reference is corrected.'}));
  assert.deepEqual(stepsOf(mark, 'evt-6030'), ['civicdesk.event_applied']);
});

test('periods close by the clock at 11:59:59 PM Eastern, not by an event', () => {
  const f = fixture();
  f.ctx.virtual_now = '2026-12-16T20:30:00-08:00';                       // 11:30 PM Eastern on the closing day: still open
  assert.equal(f.call(T + 'dockets.get', {id:TARGET}).docket.status, 'open');
  f.ctx.virtual_now = '2026-12-16T21:30:00-08:00';                       // 12:30 AM Eastern the next day: closed
  assert.equal(f.call(T + 'dockets.get', {id:TARGET}).docket.status, 'closed');
  assert.equal(f.call(T + 'dockets.search', {status:'open'}).dockets.some(d => d.id === TARGET), false);
  assert.deepEqual(f.call(T + 'comments.validate', {docket_id:TARGET, text:TEXT, submitter:ANON}).problems.map(p => p.code), ['period_closed']);
  unchanged(f, () => f.call(T + 'comments.draft', {docket_id:TARGET, text:TEXT, submitter:ANON}), /closed on Dec 16, 2026.*Nothing was saved\.$/);
});

test('a closed docket takes no draft: nothing new is saved there, and a draft saved earlier stays as it was', () => {
  const f = fixture();
  const kept = f.call(T + 'comments.draft', {docket_id:SOON, text:TEXT, submitter:ANON});
  assert.equal(kept.ready, true);
  f.ctx.virtual_now = '2026-12-08T09:00:00-05:00';                       // the FTC period ended Dec 7 at 11:59 PM Eastern
  const before = f.data, logged = f.logs.length;
  const edit = code(() => f.call(T + 'comments.draft', {id:kept.id, docket_id:SOON, text:TEXT + ' One more point.', submitter:NAMED}), 'period_closed');
  assert.ok(edit.startsWith('The comment period for ' + SOON + ' closed on Dec 7, 2026') && edit.includes('EST') && edit.endsWith('Nothing was saved.'), edit);
  assert.equal(code(() => f.call(T + 'comments.draft', {docket_id:SOON, text:TEXT, submitter:ANON}), 'period_closed'), edit, 'a new draft gets the same answer');
  assert.deepEqual(f.data, before); assert.equal(f.logs.length, logged);
  const mine = f.call(T + 'comments.list_mine', {}).drafts;
  assert.equal(mine.length, 1); assert.equal(mine[0].text, TEXT); assert.equal(mine[0].updated_at, before.drafts[0].updated_at);
  assert.equal(mine[0].docket_status, 'closed'); assert.deepEqual(mine[0].problems.map(p => p.code), ['period_closed']);
  // The checks on the draft itself answer first: a draft that does not exist, and a draft that is on another docket.
  code(() => f.call(T + 'comments.draft', {id:'draft-99', docket_id:SOON, text:TEXT, submitter:ANON}), 'not_found');
  code(() => f.call(T + 'comments.draft', {id:kept.id, docket_id:TARGET, text:TEXT, submitter:ANON}), 'invalid_arguments');
  // An extension opens the docket again. The draft can then be changed and submitted.
  f.event(ev('evt-6101', '2026-12-08T10:00:00-05:00', 'docket.period_extended', {docket_id:SOON, new_closes_at:'2026-12-21T23:59:59-05:00'}));
  const again = f.call(T + 'comments.draft', {id:kept.id, docket_id:SOON, text:TEXT + ' One more point.', submitter:ANON});
  assert.equal(again.id, kept.id); assert.equal(again.ready, true);
  assert.equal(f.call(T + 'comments.submit', {id:kept.id, acknowledged:true}).outcome, 'received');
});

test('notices: each kind builds a valid, deterministic Mail wire message from public views only', () => {
  const {compile} = require('./schema-validator.cjs');
  const dir = path.resolve(__dirname, '../schemas');
  const wire = compile(require('../schemas/router-message.schema.json'), dir), payload = compile(require('../schemas/email-payload.schema.json'), dir);
  const notices = require('../src/notices.cjs');
  const f = fixture(), bind = {account:'acct-dana', person:'person-dana'};
  const s = f.call(T + 'comments.submit', {id:f.call(T + 'comments.draft', {docket_id:TARGET, text:TEXT, submitter:ANON}).id, acknowledged:true});
  f.event(ev('evt-6020', '2026-12-10T11:00:00-05:00', 'comment.status_changed', {comment_id:s.id, status:'posted'}));
  const views = {receipt:{receipt:f.call(T + 'comments.receipt', {id:s.id}).receipt}, status:{comment:f.call(T + 'comments.status', {id:s.id}).comment}};
  assert.deepEqual(Object.keys(views).sort(), [...notices.KINDS].sort());
  for (const kind of notices.KINDS) {
    const m = notices.build(kind, views[kind], bind);
    assert.ok(wire(m), kind + ': wire message'); assert.ok(payload(m.data), kind + ': payload');
    assert.deepEqual(notices.build(kind, views[kind], bind), m, kind + ': deterministic');
    assert.equal(m.source, 'urn:pale:app:civicdesk:account:acct-dana'); assert.deepEqual(m.data.recipient, {kind:'person_ref', id:'person-dana'});
  }
  const r = notices.build('receipt', views.receipt, bind);
  assert.equal(r.id, 'civicdesk-notice-receipt-' + s.id); assert.ok(r.data.content.body.text.includes(s.tracking_number) && r.data.content.body.text.includes('anonymous'));
  assert.throws(() => notices.build('status', {comment:{...views.status.comment, status:'received'}}, bind), /no status change/);
  assert.throws(() => notices.build('nope', views.receipt, bind), /Unknown notice kind/);
});

test('optional diagnostics cannot change business results', () => {
  const on = fixture(), off = fixture({logging:false});
  const scenario = require('../examples/scenario.json');
  on.event(scenario); off.event(scenario); assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.length); assert.equal(off.logs.length, 0);
  assert.ok(on.logs.every(l => l.step.startsWith('civicdesk.')));
  const broken = fixture(); broken.ctx.log = () => {throw Error('logger offline');};
  broken.event(scenario); assert.deepEqual(broken.data, off.data);
});

test('generated contract files match scripts/contracts.cjs', () => {
  require('../scripts/build.cjs').build({check:true});
  const tools = require('../tools.json');
  assert.equal(tools.length, 9); assert.equal(tools.filter(t => t.read_only).length, 7);
  assert.ok(tools.every(t => t.name.startsWith('civicdesk.')));
  assert.ok(tools.filter(t => !t.read_only).every(t => t.inputSchema.required.includes('expected_version') && t.inputSchema.required.includes('request_id')));
});

test('reviewer renderer escapes untrusted content', () => {
  const view = require('../gui/src/view.js');
  const html = view.render([{id:'test', title:'<img src=x onerror=alert(1)>', text:'<script>bad</script>'}]);
  assert.ok(!html.includes('<img')); assert.ok(!html.includes('<script>')); assert.ok(html.includes('&lt;'));
});
