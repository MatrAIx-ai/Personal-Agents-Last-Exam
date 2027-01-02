'use strict';
// The family-portal functions that follow the ShiftCare Family Portal: family members with their own access,
// the care log of a completed visit (tasks done, shared note and attachments), the Timeline, shared documents,
// requested visits and their update (Update Service), care plan requests, and messages with the agency's office.
const test = require('node:test');
const assert = require('node:assert/strict');
const {steady, ev, rejects, reads, STEADY_FILES} = require('./helpers.cjs');
const crypto = require('node:crypto');
const {pdf} = require('../scripts/simple-pdf.cjs');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
// A file as an event carries it: name, type, bytes in base64 and their SHA-256.
const upload = (filename, bytes, mime_type = 'application/pdf') => ({filename, mime_type, base64: bytes.toString('base64'), sha256: sha(bytes)});

const CALENDAR_ONLY = f => f.data.family.find(m => m.id === 'fm-2');
// Another invited member signs in to the same account: only account.member_id changes.
const binding = require('../fixtures/smoke/steady/binding.json');
function signedInAs(memberId, access = {}) {
  const {fixture} = require('./harness.cjs');
  const seed = structuredClone(require('../fixtures/smoke/steady/seed.json'));
  const m = seed.family.find(x => x.id === memberId);
  Object.assign(m.access, access);
  seed.account.member_id = m.id;
  return fixture({seed, binding, now: require('../fixtures/smoke/steady/clock.json').initial_time, files: STEADY_FILES()});
}

test('account.get: the signed-in member, every invited member with their access, and the profile card', () => {
  const f = steady();
  const account = reads(f, 'porchlight.account.get');
  assert.equal(account.account.member_id, 'fm-1');
  assert.equal(account.account.access.view_timeline, true);
  assert.deepEqual(account.family.map(m => [m.id, m.relationship, m.role]), [['fm-1', 'daughter', 'representative'], ['fm-2', 'son', 'scheduler']]);
  assert.deepEqual(account.client.profile, {email: null, phone: '+1-555-0117', gender: 'Male', date_of_birth: '1938-02-11', marital_status: 'Widowed', religion: 'Christianity - Lutheran', nationality: 'United States - American', language: 'English'});
  assert.deepEqual(account.agency.services.map(s => s.name), ['Personal Care', 'Companionship', 'Homemaking']);
  assert.equal(CALENDAR_ONLY(f).access.view_timeline, false);
});

test('a member with the calendar only sees the schedule and nothing the agency did not open to them', () => {
  const f = signedInAs('fm-2');
  const account = reads(f, 'porchlight.account.get');
  assert.equal(account.account.name, 'Soren Thorvaldsen');
  assert.equal(account.client.profile, null, 'no profile card without view_client_profile');
  assert.equal(reads(f, 'porchlight.visits.list', {from: '2027-05-24', to: '2027-06-20'}).items.length > 10, true, 'the calendar is always open');
  // What was recorded at v-6 (times, tasks, the shared note) is the Timeline's, which this member does not see.
  const v6 = reads(f, 'porchlight.visit.get', {id: 'v-6'}).visit;
  assert.equal(v6.status, 'completed');
  assert.equal(v6.care_log, null);
  assert.equal(v6.record_id, null);
  assert.equal(v6.billed_minutes, null, 'the billed time is what was recorded, too');
  rejects(f, () => f.call('porchlight.records.list', {}), 'access_not_granted');
  rejects(f, () => f.call('porchlight.dispute.withdraw', {id: 'dp-1', expected_version: f.version, request_id: 'r-dw'}), 'access_not_granted');
  // Nor can this member withdraw a request the family made: withdrawing needs the access that making it needs.
  rejects(f, () => f.call('porchlight.change.withdraw', {id: 'cr-3', expected_version: f.version, request_id: 'r-cw'}), 'access_not_granted');
  rejects(f, () => f.call('porchlight.plan_change.withdraw', {id: 'pc-1', expected_version: f.version, request_id: 'r-pw'}), 'access_not_granted');
  rejects(f, () => f.call('porchlight.timeline.list', {}), 'access_not_granted');
  rejects(f, () => f.call('porchlight.documents.list', {}), 'access_not_granted');
  rejects(f, () => f.call('porchlight.caregivers.list', {}), 'access_not_granted');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'add', start: '2027-06-19T10:00:00-05:00', end: '2027-06-19T12:00:00-05:00',
    expected_version: f.version, request_id: 'r-add'}), 'access_not_granted');
  rejects(f, () => f.call('porchlight.visit.cancel', {id: 'v-12', expected_version: f.version, request_id: 'r-cancel'}), 'access_not_granted');
  rejects(f, () => f.call('porchlight.plan_change.create', {description: 'More help', expected_version: f.version, request_id: 'r-plan'}), 'access_not_granted');
  // Every member has Messaging, with their own conversations.
  assert.equal(f.call('porchlight.message.send', {staff_id: 'st-1', text: 'Hello from Soren.', expected_version: f.version, request_id: 'r-msg'}).message.member_id, 'fm-2');
});

test('a notice is read only by a member who may read what it is about, on the bell and in outbound (the e-mails)', () => {
  const all = reads(steady(), 'porchlight.notifications.list', {limit: 50}).items;
  const note = all.find(n => n.object_type === 'note'), doc = all.find(n => n.object_type === 'document');
  assert.ok(note && doc, 'the steady seed has a care note notice and a document notice');
  const kinds = items => items.map(n => n.object_type).sort();
  const without = types => kinds(all.filter(n => !types.includes(n.object_type)));
  // Notifications only: no care note (it carries the note's text) and no document.
  let f = signedInAs('fm-2', {view_notifications: true});
  let bell = reads(f, 'porchlight.notifications.list', {limit: 50});
  assert.deepEqual(kinds(bell.items), without(['note', 'document']));
  assert.equal(bell.total, bell.items.length);
  let out = reads(f, 'porchlight.outbound', {});
  assert.equal(out.messages.length, bell.total);
  assert.equal(JSON.stringify(out).includes(note.id) || JSON.stringify(out).includes(doc.id), false);
  // The Timeline without the notes: still no care note; the documents access alone opens the document's notice.
  f = signedInAs('fm-2', {view_notifications: true, view_timeline: true, view_attachments: true});
  assert.deepEqual(kinds(reads(f, 'porchlight.notifications.list', {limit: 50}).items), without(['note']));
  // The notes access with the Timeline: the care note's notice too, as for the account owner.
  f = signedInAs('fm-2', {view_notifications: true, view_timeline: true, view_shift_notes: true, view_attachments: true});
  assert.deepEqual(kinds(reads(f, 'porchlight.notifications.list', {limit: 50}).items), kinds(all));
  assert.equal(reads(f, 'porchlight.outbound', {}).messages.length, all.length);
});

test('the care log of a completed visit: actual times, tasks done, the shared note and its attachments; a private note stays hidden', () => {
  const f = steady();
  const shared = reads(f, 'porchlight.visit.get', {id: 'v-6'}).visit;
  assert.equal(shared.service, 'Personal Care');
  assert.equal(shared.care_log.check_in, '2027-05-31T09:05:00-05:00');
  assert.ok(shared.care_log.tasks_done.every(t => t.done), 'all tasks done by default');
  assert.equal(shared.care_log.note.caregiver.display_name, 'Rosalind A');
  assert.deepEqual(shared.care_log.note.attachments.map(a => [a.asset_id, a.filename, a.mime_type]), [['nt-1-photo', 'p037.jpg', 'image/jpeg']]);
  const unshared = reads(f, 'porchlight.visit.get', {id: 'v-7'}).visit;
  assert.ok(unshared.care_log, 'the visit has a care log');
  assert.equal(unshared.care_log.note, null, 'a note the agency did not share is not shown');
  // Recording with tasks that are not the visit's own is refused.
  rejects(f, () => f.event(ev('2027-06-09T12:15:00-05:00', 'visit.recorded', {visit_id: 'v-12', result: 'completed', check_in: '2027-06-09T09:00:00-05:00',
    check_out: '2027-06-09T12:00:00-05:00', tasks_done: [{name: 'Mow the lawn', done: true}]})), 'invalid_value');
});

test('timeline.list: visits around today with their care logs and the shared documents, newest first', () => {
  const f = steady();
  const timeline = reads(f, 'porchlight.timeline.list', {});
  assert.equal(timeline.from, '2027-05-24');
  assert.equal(timeline.to, '2027-06-21');
  const times = timeline.entries.map(e => Date.parse(e.at));
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
  assert.ok(timeline.entries.some(e => e.kind === 'document' && e.document.id === 'doc-1'));
  assert.ok(timeline.entries.some(e => e.kind === 'visit' && e.visit.care_log && e.visit.care_log.note));
  rejects(f, () => f.call('porchlight.timeline.list', {from: '2027-01-01', to: '2027-06-01'}), 'invalid_window');
});

test('staff: the portal name is the first name and the initial, with the completed visits for this client', () => {
  const f = steady();
  const roster = reads(f, 'porchlight.caregivers.list', {}).items;
  const rosalind = roster.find(c => c.id === 'cg-1');
  assert.equal(rosalind.display_name, 'Rosalind A');
  assert.equal(roster.find(c => c.id === 'cg-4').display_name, 'Marguerite O');
  assert.equal(rosalind.services_completed, f.data.visits.filter(v => v.caregiver_id === 'cg-1' && v.status === 'completed').length);
  assert.ok(rosalind.services_completed > 0);
});

test('change.update (Update Service): a pending request for a new visit is checked again and keeps its ID', () => {
  const f = steady();
  const created = f.call('porchlight.change.create', {kind: 'add', start: '2027-06-20T10:00:00-05:00', end: '2027-06-20T12:00:00-05:00', service: 'Companionship',
    description: 'A walk in the park.', tasks: [{name: 'Walk or outing', mandatory: true}], caregiver_id: 'cg-6', expected_version: f.version, request_id: 'r1'}).change;
  assert.equal(created.service, 'Companionship');
  assert.equal(created.requested_by, 'fm-1');
  const updated = f.call('porchlight.change.update', {id: created.id, start: '2027-06-20T13:00:00-05:00', end: '2027-06-20T15:00:00-05:00',
    expected_version: f.version, request_id: 'r2'}).change;
  assert.equal(updated.id, created.id);
  assert.equal(updated.start, '2027-06-20T13:00:00-05:00');
  assert.equal(updated.service, 'Companionship', 'what is not given is kept');
  assert.equal(updated.history.at(-1).action, 'updated');
  rejects(f, () => f.call('porchlight.change.update', {id: created.id, service: 'Gardening', expected_version: f.version, request_id: 'r3'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.change.update', {id: created.id, start: '2027-06-07T20:00:00-05:00', end: '2027-06-07T22:00:00-05:00',
    expected_version: f.version, request_id: 'r4'}), 'too_late');
  rejects(f, () => f.call('porchlight.change.update', {id: 'cr-3', start: '2027-06-13T13:00:00-05:00', expected_version: f.version, request_id: 'r5'}), 'invalid_value');
  // The approved request makes a visit with the requested service, description and tasks, marked as family-requested.
  f.event(ev('2027-06-08T09:00:00-05:00', 'agency.change_decided', {change_id: created.id, decision: 'approved', caregiver_id: 'cg-6'}));
  const visitId = f.data.changes.find(c => c.id === created.id).result_visit_id;
  const visit = reads(f, 'porchlight.visit.get', {id: visitId}).visit;
  assert.equal(visit.service, 'Companionship');
  assert.equal(visit.description, 'A walk in the park.');
  assert.equal(visit.requested_by_family, created.id);
  rejects(f, () => f.call('porchlight.change.update', {id: created.id, start: '2027-06-20T14:00:00-05:00', end: '2027-06-20T16:00:00-05:00', expected_version: f.version, request_id: 'r6'}), 'change_closed');
  // Changing a requested service needs Allow Editing Shifts, as ShiftCare defines it; asking for one needs Allow Shift Requests.
  const asker = signedInAs('fm-1', {allow_editing_shifts: false}), editor = signedInAs('fm-2', {allow_editing_shifts: true});
  const asked = asker.call('porchlight.change.create', {kind: 'add', start: '2027-06-20T10:00:00-05:00', end: '2027-06-20T12:00:00-05:00', service: 'Companionship'}).change;
  rejects(asker, () => asker.call('porchlight.change.update', {id: asked.id, shift_name: 'Park'}), 'access_not_granted');
  const waiting = editor.data.changes.find(c => c.kind === 'add' && c.status === 'pending');
  if (waiting) assert.equal(editor.call('porchlight.change.update', {id: waiting.id, shift_name: 'Park'}).change.shift_name, 'Park');
});

test('care plan requests: create, decide by event, withdraw only while pending', () => {
  const f = steady();
  const pending = reads(f, 'porchlight.plan_changes.list', {status: 'pending'}).items;
  assert.deepEqual(pending.map(p => p.id), ['pc-1']);
  const made = f.call('porchlight.plan_change.create', {description: 'Could the Thursday visit include laundry?', expected_version: f.version, request_id: 'p1'}).plan_change;
  assert.equal(made.status, 'pending');
  f.event(ev('2027-06-08T10:00:00-05:00', 'agency.plan_change_decided', {plan_change_id: made.id, decision: 'declined', reason: 'Laundry is part of Homemaking visits.'}));
  const decided = f.data.plan_changes.find(p => p.id === made.id);
  assert.equal(decided.status, 'declined');
  assert.equal(f.data.notices.at(-1).type, 'plan_change_decided');
  rejects(f, () => f.call('porchlight.plan_change.withdraw', {id: made.id, expected_version: f.version, request_id: 'p2'}), 'change_closed');
  assert.equal(f.call('porchlight.plan_change.withdraw', {id: 'pc-1', expected_version: f.version, request_id: 'p3'}).plan_change.status, 'withdrawn');
  rejects(f, () => f.event(ev('2027-06-08T11:00:00-05:00', 'agency.plan_change_decided', {plan_change_id: 'pc-1', decision: 'approved'})), 'invalid_transition');
});

test('messages: the family writes to an office staff member, the agency answers by event with a notice', () => {
  const f = steady();
  const before = reads(f, 'porchlight.messages.list', {staff_id: 'st-1'}).items;
  assert.deepEqual(before.map(m => [m.sender, m.attachments.length]), [['family', 0], ['family', 1], ['agency', 0]]);
  const sent = f.call('porchlight.message.send', {staff_id: 'st-2', text: 'Is Hana free on Saturday?', expected_version: f.version, request_id: 'm1'}).message;
  assert.equal(sent.sender_name, 'Mei Thorvaldsen');
  rejects(f, () => f.call('porchlight.message.send', {staff_id: 'st-9', text: 'Hello', expected_version: f.version, request_id: 'm2'}), 'not_found');
  rejects(f, () => f.call('porchlight.message.send', {staff_id: 'st-2', text: '   ', expected_version: f.version, request_id: 'm3'}), 'invalid_value');
  f.event(ev('2027-06-08T12:00:00-05:00', 'agency.message_sent', {message_id: 'msg-b1', staff_id: 'st-2', text: 'Yes, she is.'}));
  assert.equal(reads(f, 'porchlight.messages.list', {staff_id: 'st-2'}).items.at(-1).text, 'Yes, she is.');
  assert.equal(f.data.notices.at(-1).type, 'message_received');
  rejects(f, () => f.event(ev('2027-06-08T12:05:00-05:00', 'agency.message_sent', {message_id: 'msg-b1', staff_id: 'st-2', text: 'Again'})), 'already_exists');
});

test('messages carry files both ways: stored through Core, read back with message.get, refused when they do not fit', () => {
  const f = steady(), photo = require('node:fs').readFileSync(require('node:path').join(__dirname, '../datasets/photos/p001.jpg'));
  const letter = pdf({title: 'Clinic letter', lines: [{text: 'Please bring the medication list.'}]});
  const sent = f.call('porchlight.message.send', {staff_id: 'st-1', text: 'From the clinic.', attachments: [upload('clinic-letter.pdf', letter), upload('porch.jpg', photo, 'image/jpeg')]}).message;
  assert.deepEqual(sent.attachments.map(a => [a.filename, a.mime_type, a.size_bytes]), [['clinic-letter.pdf', 'application/pdf', letter.length], ['porch.jpg', 'image/jpeg', photo.length]]);
  const got = reads(f, 'porchlight.message.get', {id: sent.id});
  assert.deepEqual([got.message, got.files.map(x => x.sha256)], [sent, [sha(letter), sha(photo)]]);
  // The seed's own file, and a file alone, without a text.
  assert.equal(reads(f, 'porchlight.message.get', {id: 'msg-2'}).files[0].sha256, STEADY_FILES()['msg-2-pdf'].sha256);
  assert.equal(f.call('porchlight.message.send', {staff_id: 'st-1', attachments: [upload('again.pdf', letter)]}).message.text, '');
  rejects(f, () => f.call('porchlight.message.send', {staff_id: 'st-1'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.message.send', {staff_id: 'st-1', text: 'x', attachments: [{...upload('a.pdf', letter), sha256: sha(photo)}]}), 'invalid_attachment');
  rejects(f, () => f.call('porchlight.message.send', {staff_id: 'st-1', text: 'x', attachments: Array(6).fill(upload('a.pdf', letter))}), 'invalid_arguments');
  rejects(f, () => f.call('porchlight.message.send', {staff_id: 'st-1', text: 'x', attachments: [{...upload('a.txt', letter), mime_type: 'text/plain'}]}), 'invalid_arguments');
  rejects(f, () => f.call('porchlight.message.get', {id: 'msg-404'}), 'not_found');
  // A file above 256 KiB, and the family's own limit of 16 files and 512 KiB in all its messages, so that the agency's
  // files always find room. Nothing of a refused message is kept.
  const big = kib => Buffer.concat([letter, Buffer.alloc(kib * 1024 - letter.length, 32)]), before = f.data.messages.length;
  rejects(f, () => f.call('porchlight.message.send', {staff_id: 'st-1', text: 'x', attachments: [upload('a.pdf', big(257))]}), 'invalid_arguments');
  f.call('porchlight.message.send', {staff_id: 'st-1', text: 'x', attachments: [upload('a.pdf', big(256)), upload('b.pdf', big(200))]});
  rejects(f, () => f.call('porchlight.message.send', {staff_id: 'st-1', text: 'x', attachments: [upload('c.pdf', big(100))]}), 'files_full');
  assert.equal(f.data.messages.length, before + 1);
  const many = steady(), own = many.data.messages.filter(m => m.sender === 'family').flatMap(m => m.attachments ?? []).length;
  for (let k = own; k < 16; k++) many.call('porchlight.message.send', {staff_id: 'st-1', attachments: [upload('f.pdf', letter)]});
  rejects(many, () => many.call('porchlight.message.send', {staff_id: 'st-1', attachments: [upload('f.pdf', letter)]}), 'files_full');
  many.event(ev('2027-06-08T12:00:00-05:00', 'agency.message_sent', {message_id: 'msg-b9', staff_id: 'st-1', text: 'The agency can still send one.', attachments: [upload('form.pdf', letter)]}));
  // The agency's answer with a file: the notice says there is one.
  f.event(ev('2027-06-08T12:00:00-05:00', 'agency.message_sent', {message_id: 'msg-b2', staff_id: 'st-1', text: 'Here is the form.', attachments: [upload('form.pdf', letter)]}));
  assert.equal(reads(f, 'porchlight.message.get', {id: 'msg-b2'}).files[0].sha256, sha(letter));
  assert.match(f.data.notices.at(-1).text, /1 attachment in the portal/);
  assert.equal(reads(f, 'porchlight.message.get', {id: 'msg-2'}).files.length, 1);
});

test('messages: a conversation is private between one family member and one staff member', () => {
  // Another member signed in to the same account sees none of the owner's messages, files or unread numbers.
  const other = signedInAs('fm-2'), own = steady();
  assert.ok(reads(own, 'porchlight.messages.list', {}).items.length > 0);
  assert.deepEqual([reads(other, 'porchlight.messages.list', {}).items, reads(other, 'porchlight.messages.list', {}).unread, reads(other, 'porchlight.account.get', {}).account.unread_messages], [[], [], 0]);
  rejects(other, () => other.call('porchlight.message.get', {id: 'msg-2'}), 'not_found');
  rejects(other, () => other.call('porchlight.message.react', {id: 'msg-a1', reaction: 'thumbs_up'}), 'not_found');
  const files = data => require('../src/model.cjs').assetReferences(data).filter(r => r.object_type === 'message');
  assert.deepEqual([files(own.data).length > 0, files(other.data)], [true, []]);
  // The agency writes to that member: the owner gets neither the message nor a notice; the member gets both.
  const letter = {event: 'agency.message_sent', payload: {message_id: 'msg-p1', staff_id: 'st-1', member_id: 'fm-2', text: 'Only for you.'}};
  const before = [own.data.notices.length, reads(own, 'porchlight.messages.list', {})];
  for (const f of [own, other]) f.event(ev('2027-06-08T12:00:00-05:00', letter.event, letter.payload));
  assert.deepEqual([own.data.notices.length, reads(own, 'porchlight.messages.list', {})], before);
  assert.deepEqual(reads(other, 'porchlight.messages.list', {}).items.map(m => [m.id, m.member_id, m.read_by]), [['msg-p1', 'fm-2', []]]);
  assert.deepEqual([other.data.notices.at(-1).object_id, reads(other, 'porchlight.account.get', {}).account.unread_messages], ['msg-p1', 1]);
  other.call('porchlight.messages.mark_read', {staff_id: 'st-1'});
  assert.deepEqual(reads(other, 'porchlight.message.get', {id: 'msg-p1'}).message.read_by.map(r => r.id), ['fm-2']);
  rejects(own, () => own.event(ev('2027-06-08T12:05:00-05:00', 'agency.message_sent', {message_id: 'msg-p2', staff_id: 'st-1', member_id: 'fm-9', text: 'To nobody.'})), 'not_found');
});

// A PNG as a browser would send it: signature, IHDR with the size, and the rest of the file.
const png = (width, height, fill = 0) => Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]), Buffer.from('IHDR'), (b => { b.writeUInt32BE(width, 0); b.writeUInt32BE(height, 4); return b; })(Buffer.alloc(8)), Buffer.alloc(40, fill)]);

test('messages: unread until the conversation is opened, read by, and one reaction a person', () => {
  const f = steady(), of = id => reads(f, 'porchlight.message.get', {id}).message, unread = () => reads(f, 'porchlight.account.get').account.unread_messages;
  // The steady seed: the office read and answered the family's two messages; the member has not opened the answer.
  assert.deepEqual([unread(), reads(f, 'porchlight.messages.list', {}).unread], [1, [{staff_id: 'st-1', count: 1}]]);
  assert.deepEqual([of('msg-1').read_by, of('msg-a1').read_by], [[{id: 'st-1', name: 'Dana Whitcombe'}], []]);
  assert.deepEqual(f.call('porchlight.messages.mark_read', {staff_id: 'st-1'}), {staff_id: 'st-1', unread_messages: 0});
  assert.deepEqual([unread(), reads(f, 'porchlight.messages.list', {}).unread, of('msg-a1').read_by], [0, [], [{id: 'fm-1', name: 'Mei Thorvaldsen'}]]);
  const marks = structuredClone(f.data.message_reads);
  f.call('porchlight.messages.mark_read', {staff_id: 'st-1'});
  f.call('porchlight.messages.mark_read', {staff_id: 'st-2'});
  assert.deepEqual(f.data.message_reads, marks, 'read already, or nothing to read: no marker changes');
  rejects(f, () => f.call('porchlight.messages.mark_read', {staff_id: 'st-9'}), 'not_found');
  // A new answer in each conversation: two unread; writing in one reads that one. The other member has their own count.
  f.event(ev('2027-06-08T12:00:00-05:00', 'agency.message_sent', {message_id: 'msg-c1', staff_id: 'st-1', text: 'One.'}));
  f.event(ev('2027-06-08T12:01:00-05:00', 'agency.message_sent', {message_id: 'msg-c2', staff_id: 'st-2', text: 'Two.'}));
  assert.equal(unread(), 2);
  assert.deepEqual(reads(f, 'porchlight.messages.list', {staff_id: 'st-2'}).unread, [{staff_id: 'st-2', count: 1}]);
  const sent = f.call('porchlight.message.send', {staff_id: 'st-2', text: 'Thanks.'}).message;
  assert.deepEqual([unread(), sent.read_by, sent.reactions], [1, [], []]);
  // The office reads it (Infra event), then again: nothing left to read.
  f.event(ev('2027-06-08T12:10:00-05:00', 'agency.message_read', {message_id: sent.id}));
  assert.deepEqual(of(sent.id).read_by, [{id: 'st-2', name: 'Oluwaseun Brandvold'}]);
  const notices = f.data.notices.length;
  rejects(f, () => f.event(ev('2027-06-08T12:11:00-05:00', 'agency.message_read', {message_id: sent.id})), 'invalid_transition');
  rejects(f, () => f.event(ev('2027-06-08T12:11:00-05:00', 'agency.message_read', {message_id: 'msg-404'})), 'not_found');
  f.event(ev('2027-06-08T12:12:00-05:00', 'agency.message_read', {message_id: sent.id, reaction: 'thumbs_up'}));
  assert.equal(f.data.notices.length, notices, 'reading and reacting are no notices');
  // The member's reaction: set, replaced, taken back; the same twice, or none to take back, is refused.
  assert.deepEqual(f.call('porchlight.message.react', {id: 'msg-c1', reaction: 'laughing'}).message.reactions.map(r => [r.by, r.name, r.reaction]), [['fm-1', 'Mei Thorvaldsen', 'laughing']]);
  rejects(f, () => f.call('porchlight.message.react', {id: 'msg-c1', reaction: 'laughing'}), 'invalid_value');
  f.call('porchlight.message.react', {id: sent.id, reaction: 'heart_eyes'});
  assert.deepEqual(of(sent.id).reactions.map(r => [r.by, r.reaction]), [['st-2', 'thumbs_up'], ['fm-1', 'heart_eyes']]);
  assert.deepEqual(f.call('porchlight.message.react', {id: sent.id, reaction: 'star_struck'}).message.reactions.map(r => r.reaction), ['thumbs_up', 'star_struck']);
  assert.deepEqual(f.call('porchlight.message.react', {id: 'msg-c1', reaction: null}).message.reactions, []);
  assert.equal(f.data.messages.find(m => m.id === 'msg-c1').reactions, undefined);
  rejects(f, () => f.call('porchlight.message.react', {id: 'msg-c1', reaction: null}), 'invalid_value');
  rejects(f, () => f.call('porchlight.message.react', {id: 'msg-404', reaction: 'laughing'}), 'not_found');
  rejects(f, () => f.call('porchlight.message.react', {id: 'msg-c1', reaction: 'fire'}), 'invalid_arguments');
});

test('My Profile: a member changes their own name, contact number, email and photo; a PNG is stored with its size', () => {
  const f = steady(), profile = () => reads(f, 'porchlight.profile.get'), notice = f.data.notices[0].id;
  assert.deepEqual(profile(), {profile: {member_id: 'fm-1', name: 'Mei Thorvaldsen', phone: '+1-555-0119', email: 'mei.thorvaldsen@mail.example', relationship: 'daughter', role: 'representative', photo: null}, photo: null});
  const mail = reads(f, 'porchlight.outbound', {}).messages;
  const saved = f.call('porchlight.profile.update', {name: ' Mei Reyes ', phone: '+1-555-0123', email: 'mei.reyes@mail.example', photo: upload('me.png', png(160, 120), 'image/png')}).profile;
  assert.deepEqual([saved.name, saved.phone, saved.email, saved.photo.filename, saved.photo.mime_type], ['Mei Reyes', '+1-555-0123', 'mei.reyes@mail.example', 'me.png', 'image/png']);
  assert.equal(profile().photo.sha256, sha(png(160, 120)));
  const account = reads(f, 'porchlight.account.get');
  assert.deepEqual([account.account.name, account.account.phone, account.account.email, account.account.photo, account.family[0].name], ['Mei Reyes', '+1-555-0123', 'mei.reyes@mail.example', saved.photo, 'Mei Reyes']);
  assert.equal(reads(f, 'porchlight.message.get', {id: 'msg-1'}).message.sender_name, 'Mei Reyes');
  assert.deepEqual(reads(f, 'porchlight.outbound', {}).messages, mail, 'the notices already recorded, and whom they go to, stay');
  assert.equal(f.data.notices[0].id, notice);
  // What is not given is kept; a phone can be removed; nothing changed, an empty name or a wrong value is refused.
  assert.deepEqual([f.call('porchlight.profile.update', {phone: ''}).profile.phone, profile().profile.email], ['', 'mei.reyes@mail.example']);
  for (const [args, code] of [[{}, 'invalid_value'], [{name: 'Mei Reyes'}, 'invalid_value'], [{name: '  '}, 'invalid_value'], [{email: 'nowhere'}, 'invalid_arguments'], [{phone: 'call me'}, 'invalid_arguments'],
    [{photo: upload('me.pdf', pdf({title: 'x', lines: [{text: 'x'}]}))}, 'invalid_arguments'], [{photo: {...upload('me.png', png(9, 9), 'image/png'), sha256: sha(Buffer.from('x'))}}, 'invalid_attachment']]) rejects(f, () => f.call('porchlight.profile.update', args), code);
  // Another photo, then none. Core keeps the bytes of the earlier ones, so they still count toward the family's files.
  f.call('porchlight.profile.update', {photo: upload('me2.png', png(80, 80, 1), 'image/png')});
  assert.equal(f.call('porchlight.profile.update', {photo: null}).profile.photo, null);
  assert.deepEqual([profile().photo, f.data.family[0].photo, f.data.family[0].replaced_photos], [null, undefined, {files: 2, size_bytes: 2 * png(1, 1).length}]);
  rejects(f, () => f.call('porchlight.profile.update', {photo: null}), 'invalid_value');
  const own = f.data.messages.filter(m => m.sender === 'family').flatMap(m => m.attachments ?? []).length + 2;
  for (let k = own; k < 16; k++) f.call('porchlight.message.send', {staff_id: 'st-1', attachments: [upload('f.png', png(4, 4, k), 'image/png')]});
  rejects(f, () => f.call('porchlight.profile.update', {photo: upload('me3.png', png(5, 5, 2), 'image/png')}), 'files_full');
  // A member with no access setting at all still has a profile of their own, and changes only that.
  const other = signedInAs('fm-2');
  assert.equal(other.call('porchlight.profile.update', {phone: '+1-555-0124'}).profile.member_id, 'fm-2');
  assert.equal(other.data.family[0].phone, '+1-555-0119');
});

test('notifications: one can be deleted, a type turned off and on; the emails already handed to Mail stay', () => {
  const f = steady(), all = reads(f, 'porchlight.notifications.list', {limit: 50}), sent = reads(f, 'porchlight.outbound', {}).total;
  assert.deepEqual(all.turned_off_types, []);
  const first = all.items[0];
  assert.deepEqual(f.call('porchlight.notification.delete', {id: first.id}), {deleted_id: first.id, total: all.total - 1});
  assert.ok(!reads(f, 'porchlight.notifications.list', {limit: 50}).items.some(n => n.id === first.id));
  assert.equal(reads(f, 'porchlight.outbound', {}).total, sent, 'deleting takes it off the bell only');
  rejects(f, () => f.call('porchlight.notification.delete', {id: first.id}), 'not_found');
  // Messages turned off: the agency's message arrives, with no notification and no email; another type still arrives.
  assert.deepEqual(f.call('porchlight.notification.set_type', {type: 'message_received', on: false}), {turned_off_types: ['message_received']});
  rejects(f, () => f.call('porchlight.notification.set_type', {type: 'message_received', on: false}), 'invalid_value');
  f.event(ev('2027-06-08T12:00:00-05:00', 'agency.message_sent', {message_id: 'msg-b3', staff_id: 'st-1', text: 'Quiet one.'}));
  assert.equal(reads(f, 'porchlight.messages.list', {}).items.at(-1).id, 'msg-b3');
  assert.deepEqual([reads(f, 'porchlight.notifications.list', {}).total, reads(f, 'porchlight.outbound', {}).total], [all.total - 1, sent]);
  f.event(ev('2027-06-08T12:10:00-05:00', 'agency.plan_change_decided', {plan_change_id: 'pc-1', decision: 'approved'}));
  assert.equal(reads(f, 'porchlight.notifications.list', {limit: 1}).items[0].type, 'plan_change_decided');
  assert.deepEqual(f.call('porchlight.notification.set_type', {type: 'message_received', on: true}), {turned_off_types: []});
  f.event(ev('2027-06-08T12:20:00-05:00', 'agency.message_sent', {message_id: 'msg-b4', staff_id: 'st-1', text: 'Loud one.'}));
  assert.equal(reads(f, 'porchlight.notifications.list', {limit: 1}).items[0].type, 'message_received');
  const calendarOnly = signedInAs('fm-2');
  rejects(calendarOnly, () => calendarOnly.call('porchlight.notification.set_type', {type: 'visit_changed', on: false}), 'access_not_granted');
  rejects(calendarOnly, () => calendarOnly.call('porchlight.notification.delete', {id: first.id}), 'access_not_granted');
});

test('the bell reminds of a service the family asked for, from 72 hours before it starts until it starts; it is never an email', () => {
  const f = steady();
  const made = f.call('porchlight.change.create', {kind: 'add', start: '2027-06-13T10:00:00-05:00', end: '2027-06-13T12:00:00-05:00', service: 'Companionship', accept_private_pay: true}).change;
  const reminders = () => reads(f, 'porchlight.notifications.list', {limit: 50}).items.filter(n => n.type === 'upcoming_service');
  assert.deepEqual(reminders(), []);
  f.advance('2027-06-10T10:00:00-05:00');
  const sent = reads(f, 'porchlight.outbound', {}).total;
  assert.deepEqual(reminders().map(n => [n.id, n.title, n.at, n.object_type]), [['upcoming-' + made.id, 'Upcoming Service happens in 3 days', '2027-06-10T10:00:00-05:00', 'change_request']]);
  assert.equal(reads(f, 'porchlight.outbound', {}).total, sent);
  // Approved, the reminder is the visit's. It goes when it is deleted, when its type is off, and when the visit starts or is cancelled.
  f.event(ev('2027-06-10T11:00:00-05:00', 'agency.change_decided', {change_id: made.id, decision: 'approved', caregiver_id: 'cg-6'}));
  const visitId = f.data.changes.find(c => c.id === made.id).result_visit_id;
  assert.deepEqual(reminders().map(n => [n.id, n.object_type, n.object_id]), [['upcoming-' + made.id, 'visit', visitId]]);
  f.call('porchlight.notification.set_type', {type: 'upcoming_service', on: false});
  assert.deepEqual(reminders(), []);
  f.call('porchlight.notification.set_type', {type: 'upcoming_service', on: true});
  assert.equal(reminders().length, 1);
  f.advance('2027-06-13T10:00:00-05:00');
  assert.deepEqual(reminders(), []);
  // Deleted while the request was pending, it does not come back with the approval.
  const add = g => g.call('porchlight.change.create', {kind: 'add', start: '2027-06-13T10:00:00-05:00', end: '2027-06-13T12:00:00-05:00', service: 'Companionship', accept_private_pay: true}).change;
  const seen = g => reads(g, 'porchlight.notifications.list', {limit: 50}).items.filter(n => n.type === 'upcoming_service').map(n => n.id);
  const deleted = steady(), one = add(deleted);
  deleted.advance('2027-06-10T10:00:00-05:00');
  deleted.call('porchlight.notification.delete', {id: 'upcoming-' + one.id});
  assert.deepEqual(seen(deleted), []);
  deleted.event(ev('2027-06-10T11:00:00-05:00', 'agency.change_decided', {change_id: one.id, decision: 'approved', caregiver_id: 'cg-6'}));
  assert.deepEqual(seen(deleted), []);
  // It goes when the visit is cancelled.
  const cancelled = steady(), two = add(cancelled);
  cancelled.advance('2027-06-10T10:00:00-05:00');
  cancelled.event(ev('2027-06-10T11:00:00-05:00', 'agency.change_decided', {change_id: two.id, decision: 'approved', caregiver_id: 'cg-6'}));
  assert.deepEqual(seen(cancelled), ['upcoming-' + two.id]);
  cancelled.call('porchlight.visit.cancel', {id: cancelled.data.changes.find(c => c.id === two.id).result_visit_id});
  assert.deepEqual(seen(cancelled), []);
});

test('a new service may have a shift name and another address; the approved visit keeps both, and Update Service can take them back', () => {
  const f = steady(), home = f.data.client.address;
  const make = extra => f.call('porchlight.change.create', {kind: 'add', start: '2027-06-20T10:00:00-05:00', end: '2027-06-20T12:00:00-05:00', service: 'Companionship', ...extra}).change;
  const made = make({shift_name: 'Garden morning', address: '27 Juniper Loop, Larkspur Valley'});
  assert.deepEqual([made.shift_name, made.address], ['Garden morning', '27 Juniper Loop, Larkspur Valley']);
  const back = f.call('porchlight.change.update', {id: made.id, address: null, shift_name: 'Garden'}).change;
  assert.deepEqual([back.shift_name, back.address], ['Garden', home]);
  f.call('porchlight.change.update', {id: made.id, address: 'Willow Park, Plot 12'});
  f.event(ev('2027-06-08T09:00:00-05:00', 'agency.change_decided', {change_id: made.id, decision: 'approved', caregiver_id: 'cg-6'}));
  const visit = reads(f, 'porchlight.visit.get', {id: f.data.changes.find(c => c.id === made.id).result_visit_id}).visit;
  assert.deepEqual([visit.shift_name, visit.address], ['Garden', 'Willow Park, Plot 12']);
  assert.equal(reads(f, 'porchlight.visit.get', {id: 'v-13'}).visit.address, home, 'any other visit is at the care recipient\'s address');
  // They belong to a new service only: a move or an extension keeps the visit's own.
  rejects(f, () => f.call('porchlight.change.create', {kind: 'extend', visit_id: 'v-13', end: '2027-06-10T18:00:00-05:00', address: 'Elsewhere 1'}), 'invalid_value');
});

test('documents: the agency shares a file by event; the list is newest first and filters by category; document.get returns the bytes', () => {
  const f = steady(), consent = pdf({title: 'Consent to share information', lines: [{text: 'Consent to share information with the family.'}]});
  f.event(ev('2027-06-08T11:00:00-05:00', 'agency.document_shared', {document_id: 'doc-9', title: 'Consent to share information', category: 'consent',
    file: upload('consent.pdf', consent)}));
  const all = reads(f, 'porchlight.documents.list', {}).items;
  assert.deepEqual(all.map(d => d.id), ['doc-9', 'doc-1']);
  assert.deepEqual([all[0].asset_id, all[0].filename, all[0].size_bytes], ['doc-9-pdf', 'consent.pdf', consent.length]);
  assert.deepEqual(reads(f, 'porchlight.documents.list', {category: 'care_plan'}).items.map(d => d.id), ['doc-1']);
  assert.equal(f.data.notices.at(-1).type, 'document_shared');
  // The bytes come back as they were shared, for the new document and for the seed's care plan.
  const got = reads(f, 'porchlight.document.get', {id: 'doc-9'});
  assert.deepEqual([got.document.id, got.file.filename, got.file.mime_type, got.file.sha256], ['doc-9', 'consent.pdf', 'application/pdf', sha(consent)]);
  assert.ok(Buffer.from(got.file.base64, 'base64').equals(consent));
  const plan = reads(f, 'porchlight.document.get', {id: 'doc-1'}).file;
  assert.equal(plan.sha256, STEADY_FILES()['doc-1-pdf'].sha256);
  rejects(f, () => f.call('porchlight.document.get', {id: 'doc-404'}), 'not_found');
  // A refused event stores no file; a file whose hash does not match its bytes is refused.
  const files = Object.keys(f.files);
  rejects(f, () => f.event(ev('2027-06-08T11:05:00-05:00', 'agency.document_shared', {document_id: 'doc-10', title: 'x', category: 'receipt',
    file: upload('x.pdf', consent), visit_id: 'v-999'})), 'not_found');
  rejects(f, () => f.event(ev('2027-06-08T11:05:00-05:00', 'agency.document_shared', {document_id: 'doc-10', title: 'x', category: 'receipt',
    file: {...upload('x.pdf', consent), sha256: sha(Buffer.from('other'))}})), 'invalid_attachment');
  assert.deepEqual(Object.keys(f.files), files);
});

test('files are read through Core: without the policy\'s permission the file is null and no bytes are returned', () => {
  const f = steady({files: 'denied'});
  const got = reads(f, 'porchlight.document.get', {id: 'doc-1'});
  assert.equal(got.document.id, 'doc-1');
  assert.equal(got.file, null);
  assert.deepEqual(reads(f, 'porchlight.note.get', {id: 'nt-1'}).files, []);
});

test('note.get: a shared care note with its photo; its files need view_attachments; a note kept for the office is not the family\'s', () => {
  const f = steady();
  const got = reads(f, 'porchlight.note.get', {id: 'nt-1'});
  assert.deepEqual([got.note.id, got.visit_id, got.note.attachments.length, got.note.attachments_hidden], ['nt-1', 'v-6', 1, 0]);
  assert.deepEqual(got.files.map(x => [x.asset_id, x.filename, x.mime_type, x.sha256]), [['nt-1-photo', 'p037.jpg', 'image/jpeg', STEADY_FILES()['nt-1-photo'].sha256]]);
  rejects(f, () => f.call('porchlight.note.get', {id: 'nt-2'}), 'not_found');
  rejects(f, () => f.call('porchlight.note.get', {id: 'nt-404'}), 'not_found');
  // Without view_attachments: the note, no files, and how many are hidden.
  const noFiles = reads(signedInAs('fm-1', {view_attachments: false}), 'porchlight.note.get', {id: 'nt-1'});
  assert.deepEqual([noFiles.files, noFiles.note.attachments, noFiles.note.attachments_hidden], [[], [], 1]);
  const noAccess = signedInAs('fm-1', {view_attachments: false});
  rejects(noAccess, () => noAccess.call('porchlight.document.get', {id: 'doc-1'}), 'access_not_granted');
  for (const flag of ['view_timeline', 'view_shift_notes']) { const g = signedInAs('fm-1', {[flag]: false}); rejects(g, () => g.call('porchlight.note.get', {id: 'nt-1'}), 'access_not_granted'); }
  // A care note recorded with a photo stores the photo as the note's file.
  const photo = require('node:fs').readFileSync(require('node:path').join(__dirname, '../datasets/photos/p001.jpg'));
  f.event(ev('2027-06-09T12:15:00-05:00', 'visit.recorded', {visit_id: 'v-12', result: 'completed', check_in: '2027-06-09T09:05:00-05:00', check_out: '2027-06-09T12:10:00-05:00',
    note: {text: 'Lunch together on the porch.', shared: true, attachments: [{title: 'Lunch', file: upload('p001.jpg', photo, 'image/jpeg')}]}}));
  const note = f.data.notes.at(-1), read = reads(f, 'porchlight.note.get', {id: note.id});
  assert.deepEqual([note.attachments[0].asset_id, read.files[0].sha256], [note.id + '-photo', sha(photo)]);
});

test('portraits.list: the photos of caregivers, office staff and the client, for every member; someone without one is not listed', () => {
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '../datasets/portraits'), index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const {fixture} = require('./harness.cjs'), [one, two] = index.portraits, bytes = [one, two].map(p => fs.readFileSync(path.join(dir, p.file)));
  const seed = structuredClone(require('../fixtures/smoke/steady/seed.json')), people = [seed.caregivers[0].id, seed.client.person_id];
  seed.portraits = people.map((person_id, k) => ({id: 'pt-' + (k + 1), person_id, asset_id: 'pt-' + (k + 1) + '-photo', filename: [one, two][k].file, mime_type: 'image/jpeg', size_bytes: bytes[k].length}));
  const files = Object.fromEntries(people.map((_, k) => ['pt-' + (k + 1) + '-photo', {object_type: 'portrait', object_id: 'pt-' + (k + 1), filename: [one, two][k].file, mime_type: 'image/jpeg', base64: bytes[k].toString('base64'), sha256: sha(bytes[k])}]));
  for (const member of ['fm-1', 'fm-2']) {
    seed.account.member_id = member;
    const f = fixture({seed: structuredClone(seed), binding: require('../fixtures/smoke/steady/binding.json'), now: '2027-06-07T08:00:00-05:00', files}), {items} = reads(f, 'porchlight.portraits.list', {});
    assert.deepEqual(items.map(p => [p.person_id, p.photo.sha256]), people.map((id, k) => [id, sha(bytes[k])]));
    assert.deepEqual(reads(f, 'porchlight.portraits.list', {person_id: people[1]}).items.map(p => p.person_id), [people[1]]);
    assert.deepEqual(reads(f, 'porchlight.portraits.list', {person_id: seed.caregivers[1].id}).items, []);
  }
  const wrong = change => { const copy = structuredClone(seed); change(copy.portraits); assert.throws(() => fixture({seed: copy, binding: require('../fixtures/smoke/steady/binding.json'), now: '2027-06-07T08:00:00-05:00', files}), {code: 'invalid_seed'}); };
  wrong(list => { list[0].person_id = 'nobody'; });
  wrong(list => { list[1].person_id = list[0].person_id; });
});

test('every invited member can be the signed-in account of the same seed', () => {
  for (const id of ['fm-1', 'fm-2']) assert.equal(signedInAs(id).call('porchlight.account.get', {}).account.member_id, id);
});
