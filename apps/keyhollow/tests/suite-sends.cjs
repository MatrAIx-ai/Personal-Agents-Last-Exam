'use strict';
// Send: the list, the drawer, the public access page and the Infra event for a recipient.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const nodeCrypto = require('node:crypto');
const {fixture, rejects, seedWith, onPlan, event, file} = require('./support.cjs');

// The fixture's test password for its file Send, set in scripts/minimal-fixture.cjs.
const SEND_PASSWORD = 'kh-test-Porch-Light-2026';
const NOW = '2026-12-28T09:00:00-05:00';
const open = (f, id, extra = {}) => f.call('keyhollow.send.access', {url:f.call('keyhollow.send.get', {id}).send.link, ...extra});
// The household's organization on the Free plan and no other organization, so no Premium reaches the account.
const free = () => fixture({seed:seedWith(s => {
  const kept = ['member-1', 'member-2'];
  s.organizations = s.organizations.slice(0, 1);
  const org = s.organizations[0];
  Object.assign(org, {plan:'free', seats:2, subscription:null});
  org.members = org.members.filter(m => kept.includes(m.id));
  for (const c of org.collections) c.access = c.access.filter(a => a.member_id === null || kept.includes(a.member_id));
})});
// The fixture's organization on Enterprise with a "Manage Send and share" policy. The
// account holder becomes a plain user, because the policy spares owners and admins.
function withPolicy(options, {role = 'user'} = {}) {
  return fixture({seed:seedWith(s => {
    const org = s.organizations[0];
    org.plan = 'enterprise';
    org.members[0].role = role;
    org.members[1].role = 'owner';
    org.policies = [{type:21, enabled:true, revision_date:'2026-12-01T09:00:00-05:00', data:{disable_send:false, allowed_send_types:['text', 'file'],
      who_can_access:'any', allowed_domains:null, disable_hide_email:false, deletion_hours:null, ...options}}];
  })});
}
// The bundled file of the fixture's file Send, put into the harness's file store as Core would load it.
function withBundledFile(f) {
  const text = fs.readFileSync(path.resolve(__dirname, '../assets/lease-renewal-summary.txt'));
  f.ctx.assets.files.set('keyhollow-send-2-file', {filename:'lease-renewal-summary.txt', mime_type:'text/plain', base64:text.toString('base64'),
    sha256:nodeCrypto.createHash('sha256').update(text).digest('hex')});
  return text.toString();
}

test('sends.list shows every Send with its status flags, sorted by name, with search and the type filter', () => {
  const f = fixture(), list = args => f.call('keyhollow.sends.list', args);
  const all = list();
  assert.deepEqual(all.sends.map(s => [s.id, s.password_protected, s.pending_deletion, s.expired, s.max_access_count_reached, s.available]), [
    ['send-1', false, false, false, false, true], ['send-2', true, false, false, false, true],
    ['send-3', false, false, true, false, false], ['send-4', false, false, false, true, false]]);
  assert.deepEqual([all.count, all.send_removed, all.available_types], [4, false, ['text', 'file']]);
  assert.ok(!JSON.stringify(all).includes('laundry'), 'rows carry no content');
  // Search reaches the name, the private note, the text and the file name, ignoring case.
  for (const [search, ids] of [['PLUMBER', ['send-1']], ['laundry room', ['send-1']], ['concert', ['send-4']], ['renewal-summary', ['send-2']], ['nothing like it', []]]) {
    assert.deepEqual(list({search}).sends.map(s => s.id), ids, search);
  }
  assert.deepEqual(list({type:'file'}).sends.map(s => s.id), ['send-2']);
  assert.deepEqual(list({sort:'deletion_date'}).sends.map(s => s.id), ['send-4', 'send-2', 'send-1', 'send-3']);
  assert.deepEqual(list({sort:'name', direction:'desc'}).sends.map(s => s.id), ['send-4', 'send-3', 'send-2', 'send-1']);
  rejects(f, () => list({sort:'size'}), 'invalid_value');
  rejects(f, () => list({type:'item'}), 'invalid_value');
  // Without Premium the Create menu offers text only.
  assert.deepEqual(free().call('keyhollow.sends.list').available_types, ['text']);
});

test('send.get opens the drawer with the link and the options, never the password', () => {
  const f = fixture(), s = f.call('keyhollow.send.get', {id:'send-2'}).send;
  assert.match(s.link, /^https:\/\/vault\.keyhollow\.example\/#\/send\/[A-Za-z0-9_-]{22}\/[A-Za-z0-9_-]{22}$/);
  assert.deepEqual([s.type, s.file, s.text, s.password_protected, s.notes, s.views_left], ['file', {file_name:'lease-renewal-summary.txt', size:169}, null, true,
    'Dev signs the renewal too.', null]);
  assert.ok(!JSON.stringify(s).includes(f.data.sends[1].password.hash));
  assert.equal(f.call('keyhollow.send.get', {id:'send-1'}).send.views_left, 2);
  assert.deepEqual(f.call('keyhollow.send.get', {id:'send-4'}).send.text, {text:'Jollof rice for twenty: four cups of rice, two tins of tomatoes, three peppers, one onion.', hidden:true});
  rejects(f, () => f.call('keyhollow.send.get', {id:'send-9'}), 'not_found');
});

test('send.create: a text Send takes the drawer\'s defaults, and the deletion date also ends it', () => {
  const f = fixture();
  const out = f.call('keyhollow.send.create', {type:'text', name:'  Gate code  ', text:'Use the side gate.', hide_text:true});
  assert.deepEqual([out.send.id, out.send.name, out.send.deletion_date, out.send.expiration_date, out.send.text, out.send.max_access_count, out.send.hide_email],
    ['send-5', 'Gate code', '2027-01-04T09:00:00-05:00', '2027-01-04T09:00:00-05:00', {text:'Use the side gate.', hidden:true}, null, false]);
  assert.deepEqual([out.message, out.availability], ['Send created successfully!',
    'Copy and share this Send link. The Send will be available to anyone with the link for the next 7 days.']);
  assert.match(f.data.sends.at(-1).access_id, /^[A-Za-z0-9_-]{22}$/);
  const protectedOne = f.call('keyhollow.send.create', {type:'text', name:'Alarm', text:'Call first.', password:'porch', deletion:'1 hour', max_access_count:1});
  assert.equal(protectedOne.availability, 'Copy and share this Send link. The Send will be available to anyone with the link and password you set for the next 1 hour.');
  assert.ok(!JSON.stringify(f.data.sends).includes('"porch"'), 'only a salted hash is kept');
  rejects(f, () => f.call('keyhollow.send.create', {type:'text', name:' ', text:'x'}), 'invalid_value', /Send name: Input is required/);
  rejects(f, () => f.call('keyhollow.send.create', {type:'text', name:'x', text:''}), 'invalid_value', /Text to share/);
  rejects(f, () => f.call('keyhollow.send.create', {type:'text', name:'x', text:'y', max_access_count:0}), 'invalid_value', /at least 1/);
  rejects(f, () => f.call('keyhollow.send.create', {type:'text', name:'x', text:'y', file:file('a.txt', 'a')}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.send.create', {type:'file', name:'x', text:'y'}), 'invalid_value');
});

test('send.create: every deletion option sets the deletion and expiration dates that many hours ahead', () => {
  const table = [['1 hour', '2026-12-28T10:00:00-05:00', '1 hour'], ['1 day', '2026-12-29T09:00:00-05:00', '1 day'], ['2 days', '2026-12-30T09:00:00-05:00', '2 days'],
    ['3 days', '2026-12-31T09:00:00-05:00', '3 days'], ['7 days', '2027-01-04T09:00:00-05:00', '7 days'], ['14 days', '2027-01-11T09:00:00-05:00', '14 days'],
    ['30 days', '2027-01-27T09:00:00-05:00', '30 days']];
  const f = fixture();
  for (const [deletion, date, left] of table) {
    const out = f.call('keyhollow.send.create', {type:'text', name:deletion, text:'x', deletion});
    assert.deepEqual([out.send.deletion_date, out.send.expiration_date], [date, date], deletion);
    assert.ok(out.availability.endsWith('for the next ' + left + '.'), out.availability);
  }
});

test('send.create: a file Send needs Premium, keeps its bytes in Core\'s file storage and returns them to the recipient', () => {
  const g = free();
  rejects(g, () => g.call('keyhollow.send.create', {type:'file', name:'Scan', file:file('scan.txt', 'scan')}), 'plan_required', /Premium/);
  const f = fixture();
  rejects(f, () => f.call('keyhollow.send.create', {type:'file', name:'Scan'}), 'invalid_value', /File to share/);
  const out = f.call('keyhollow.send.create', {type:'file', name:'Scan', file:file('scan.txt', 'page one')});
  assert.deepEqual(out.send.file, {file_name:'scan.txt', size:8});
  const opened = open(f, out.send.id);
  assert.equal(Buffer.from(opened.send.file.base64, 'base64').toString(), 'page one');
  assert.equal(f.data.sends.at(-1).access_count, 1);
});

test('send.update edits the options the drawer allows and keeps the access count\'s floor', () => {
  const f = fixture();
  f.at('2026-12-28T12:00:00-05:00');
  const out = f.call('keyhollow.send.update', {id:'send-1', name:'Directions', deletion:'2 days', max_access_count:1, notes:'For Tuesday', hide_email:true});
  assert.deepEqual([out.message, out.send.name, out.send.deletion_date, out.send.expiration_date, out.send.notes, out.send.hide_email, out.send.revision_date],
    ['Item saved', 'Directions', '2026-12-30T12:00:00-05:00', '2026-12-30T12:00:00-05:00', 'For Tuesday', true, '2026-12-28T12:00:00-05:00']);
  assert.equal(f.call('keyhollow.send.update', {id:'send-1', max_access_count:null}).send.max_access_count, null);
  f.call('keyhollow.send.update', {id:'send-1', password:'new-one'});
  assert.equal(f.call('keyhollow.send.get', {id:'send-1'}).send.password_protected, true);
  rejects(f, () => f.call('keyhollow.send.update', {id:'send-1', password:'another'}), 'not_allowed_for_status', /Remove it first/);
  rejects(f, () => f.call('keyhollow.send.update', {id:'send-4', max_access_count:1}), 'invalid_value', /opened 2 times/);
  rejects(f, () => f.call('keyhollow.send.update', {id:'send-2', text:'x'}), 'invalid_value', /file Send has no text/);
  rejects(f, () => f.call('keyhollow.send.update', {id:'send-1', name:'Directions'}), 'invalid_value', /changes nothing/);
  rejects(f, () => f.call('keyhollow.send.update', {id:'send-9', name:'x'}), 'not_found');
  // The drawer's deletion date also sets the expiration date, so an expired Send given a new date is reachable again.
  assert.equal(f.call('keyhollow.send.update', {id:'send-3', deletion:'1 day'}).send.available, true);
});

test('send.delete and send.remove_password follow the row menu', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.send.remove_password', {id:'send-2'}).send.password_protected, false);
  assert.equal(f.data.sends[1].password, null);
  rejects(f, () => f.call('keyhollow.send.remove_password', {id:'send-2'}), 'not_allowed_for_status', /no password/);
  assert.deepEqual(f.call('keyhollow.send.delete', {id:'send-2'}), {id:'send-2', message:'Send deleted'});
  assert.deepEqual(f.data.sends.map(s => s.id), ['send-1', 'send-3', 'send-4']);
  rejects(f, () => f.call('keyhollow.send.delete', {id:'send-2'}), 'not_found');
  const g = fixture({seed:seedWith(s => { s.sends[1].disabled = true; })});
  rejects(g, () => g.call('keyhollow.send.remove_password', {id:'send-2'}), 'not_allowed_for_status', /disabled/);
});

test('send.access opens a link as the public page does: password, sender email and the access count', () => {
  const f = fixture();
  const text = open(f, 'send-1');
  assert.deepEqual(text, {send:{name:'Directions for the plumber', type:'text', text:{text:'Ring the side door. The water shut-off is behind the laundry room panel.', hidden:false},
    file:null, sender_email:'rina.okafor@mail.example', expiration_date:null, warning:null}, message:'Keyhollow member rina.okafor@mail.example shared the following with you'});
  assert.equal(f.data.sends[0].access_count, 2);
  // The fixture's file Send asks for its password and returns the bundled file.
  const bundled = withBundledFile(f), url = f.call('keyhollow.send.get', {id:'send-2'}).send.link;
  rejects(f, () => f.call('keyhollow.send.access', {url}), 'invalid_value', /Enter the password/);
  rejects(f, () => f.call('keyhollow.send.access', {url, password:'wrong'}), 'invalid_value', /^Invalid password\. Ask the sender/);
  const got = f.call('keyhollow.send.access', {url, password:SEND_PASSWORD}).send;
  assert.equal(Buffer.from(got.file.base64, 'base64').toString(), bundled);
  assert.equal(got.file.size, bundled.length);
  // A hidden email leaves only the warning.
  const id = f.call('keyhollow.send.create', {type:'text', name:'Quiet', text:'x', hide_email:true}).send.id;
  const quiet = open(f, id);
  assert.deepEqual([quiet.send.sender_email, quiet.message], [null, 'View Send']);
  assert.match(quiet.send.warning, /chosen to hide their email address/);
  // Wrong links.
  const good = f.call('keyhollow.send.get', {id:'send-1'}).send.link;
  rejects(f, () => f.call('keyhollow.send.access', {url:good.slice(0, -1) + (good.endsWith('A') ? 'B' : 'A')}), 'invalid_value', /unexpected error/);
  rejects(f, () => f.call('keyhollow.send.access', {url:good.replace(/send\/[^/]+/, 'send/' + 'Z'.repeat(22))}), 'not_found', /does not exist or is no longer available/);
  rejects(f, () => f.call('keyhollow.send.access', {url:'https://example.com/#/send/x/y'}), 'invalid_value', /whole Send link/);
  // Closed Sends: past the expiration date, and at the maximum access count.
  rejects(f, () => open(f, 'send-3'), 'send_closed', /no longer available/);
  rejects(f, () => open(f, 'send-4'), 'send_closed');
});

test('send.access boundaries: deletion date, expiration date, maximum access count and disabled', () => {
  // Deletion date 2027-01-03 10:00: open one millisecond before, closed at the instant.
  const del = fixture();
  del.at('2027-01-03T09:59:59.999-05:00');
  open(del, 'send-1');
  del.at('2027-01-03T10:00:00-05:00');
  rejects(del, () => open(del, 'send-1'), 'send_closed');
  // An expiration date before the deletion date ends access first.
  const exp = fixture({seed:seedWith(s => { s.sends[0].expiration_date = '2026-12-30T12:00:00-05:00'; })});
  exp.at('2026-12-30T11:59:59.999-05:00');
  assert.equal(exp.call('keyhollow.sends.list').sends[0].expired, false);
  open(exp, 'send-1');
  exp.at('2026-12-30T12:00:00-05:00');
  assert.equal(exp.call('keyhollow.sends.list').sends[0].expired, true);
  rejects(exp, () => open(exp, 'send-1'), 'send_closed');
  // A maximum of 3 with one opening so far: two more, then closed.
  const max = fixture();
  for (const count of [2, 3]) { open(max, 'send-1'); assert.equal(max.data.sends[0].access_count, count); }
  assert.equal(max.call('keyhollow.send.get', {id:'send-1'}).send.views_left, 0);
  rejects(max, () => open(max, 'send-1'), 'send_closed');
  // A disabled Send stays closed.
  const off = fixture({seed:seedWith(s => { s.sends[0].disabled = true; })});
  rejects(off, () => open(off, 'send-1'), 'send_closed');
});

test('A Send past its deletion date is listed as pending deletion until the five-minute cleanup removes it', () => {
  // send-4's deletion date is 2026-12-29 19:30; Bitwarden's cleanup runs every five minutes.
  const f = onPlan('teams'), ids = () => f.call('keyhollow.sends.list').sends.map(s => s.id);
  f.at('2026-12-29T19:34:59.999-05:00');
  assert.equal(f.call('keyhollow.send.get', {id:'send-4'}).send.pending_deletion, true);
  f.at('2026-12-29T19:35:00-05:00');
  assert.deepEqual(ids(), ['send-1', 'send-2', 'send-3']);
  rejects(f, () => f.call('keyhollow.send.get', {id:'send-4'}), 'not_found');
  // A read leaves the stored record; the next write removes it, and the cleanup records no event.
  assert.ok(f.data.sends.some(s => s.id === 'send-4'));
  f.call('keyhollow.send.create', {type:'text', name:'Gate code', text:'4471'});
  assert.ok(!f.data.sends.some(s => s.id === 'send-4'));
  assert.ok(!f.data.organizations.flatMap(o => o.events).some(e => e.send_id === 'send-4' && e.type === 2508));
});

test('keyhollow.send.accessed counts an outside opening and records "Accessed" where event logs are kept', () => {
  const f = onPlan('teams');
  f.event(event('ev-1', '2026-12-28T10:00:00-05:00', 'keyhollow.send.accessed', {send_id:'send-1'}));
  assert.equal(f.data.sends[0].access_count, 2);
  const e = f.data.organizations[0].events.at(-1);
  assert.deepEqual([e.type, e.send_id, e.member_id, e.acting_member_id, e.at], [2510, 'send-1', 'member-1', null, '2026-12-28T10:00:00-05:00']);
  rejects(f, () => f.event(event('ev-2', '2026-12-28T10:01:00-05:00', 'keyhollow.send.accessed', {send_id:'send-4'})), 'send_closed');
  rejects(f, () => f.event(event('ev-3', '2026-12-28T10:01:00-05:00', 'keyhollow.send.accessed', {send_id:'send-9'})), 'not_found');
});

test('creating, editing and deleting a Send records Bitwarden\'s Send events in organizations that keep event logs', () => {
  const f = onPlan('teams');
  const text = f.call('keyhollow.send.create', {type:'text', name:'A', text:'x'}).send.id;
  const fileSend = f.call('keyhollow.send.create', {type:'file', name:'B', file:file('b.txt', 'b'), password:'pw'}).send.id;
  f.call('keyhollow.send.update', {id:text, name:'A2'});
  f.call('keyhollow.send.remove_password', {id:fileSend});
  f.call('keyhollow.send.delete', {id:text});
  assert.deepEqual(f.data.organizations[0].events.map(e => [e.type, e.send_id, e.acting_member_id]),
    [[2500, text, 'member-1'], [2505, fileSend, 'member-1'], [2506, text, 'member-1'], [2507, fileSend, 'member-1'], [2508, text, 'member-1']]);
  assert.deepEqual(fixture().data.organizations[0].events, []);
});

test('"Manage Send and share" limits types, access, the deletion date and hiding the email, and owners are spared', () => {
  const f = withPolicy({allowed_send_types:['text'], who_can_access:'password', disable_hide_email:true, deletion_hours:72});
  const list = f.call('keyhollow.sends.list');
  assert.deepEqual([list.available_types, list.sends.find(s => s.id === 'send-2').policy_disabled], [['text'], true]);
  assert.equal(f.call('keyhollow.send.get', {id:'send-2'}).send.link, null);
  rejects(f, () => f.call('keyhollow.send.create', {type:'file', name:'x', file:file('a.txt', 'a'), password:'p'}), 'organization_access_denied', /File Sends are not allowed/);
  rejects(f, () => f.call('keyhollow.send.create', {type:'text', name:'x', text:'y'}), 'invalid_value', /Password: Input is required/);
  rejects(f, () => f.call('keyhollow.send.create', {type:'text', name:'x', text:'y', password:'p', hide_email:true}), 'organization_access_denied', /requires email visibility/);
  rejects(f, () => f.call('keyhollow.send.create', {type:'text', name:'x', text:'y', password:'p', deletion:'7 days'}), 'organization_access_denied', /Okafor Family has set this deletion date/);
  assert.equal(f.call('keyhollow.send.create', {type:'text', name:'x', text:'y', password:'p'}).send.deletion_date, '2026-12-31T09:00:00-05:00');
  rejects(f, () => f.call('keyhollow.send.update', {id:'send-2', name:'x'}), 'organization_access_denied', /File Sends are not allowed/);
  rejects(f, () => f.call('keyhollow.send.update', {id:'send-1', deletion:'1 day'}), 'organization_access_denied', /deletion date/);
  rejects(f, () => f.call('keyhollow.send.update', {id:'send-4', hide_email:true, name:'Recipe'}), 'organization_access_denied', /email visibility/);
  const pw = f.call('keyhollow.send.create', {type:'text', name:'z', text:'y', password:'p'}).send.id;
  rejects(f, () => f.call('keyhollow.send.remove_password', {id:pw}), 'organization_access_denied', /requires a password/);
  assert.equal(f.call('keyhollow.send.delete', {id:'send-2'}).message, 'Send deleted');
  // "Enable Send" off removes Send: nothing can be created or changed, but Sends can still be deleted.
  const off = withPolicy({disable_send:true});
  assert.deepEqual([off.call('keyhollow.sends.list').send_removed, off.call('keyhollow.sends.list').available_types], [true, []]);
  rejects(off, () => off.call('keyhollow.send.create', {type:'text', name:'x', text:'y'}), 'organization_access_denied', /only able to delete/);
  rejects(off, () => off.call('keyhollow.send.update', {id:'send-1', name:'x'}), 'organization_access_denied', /only able to delete/);
  off.call('keyhollow.send.delete', {id:'send-1'});
  // Specific people need email codes the App cannot send.
  const people = withPolicy({who_can_access:'email_verification', allowed_domains:'mail.example'});
  rejects(people, () => people.call('keyhollow.send.create', {type:'text', name:'x', text:'y'}), 'not_supported', /specific people/);
  // The policy spares owners and admins.
  const owner = withPolicy({disable_send:true}, {role:'owner'});
  assert.equal(owner.call('keyhollow.send.create', {type:'text', name:'x', text:'y'}).send.id, 'send-5');
});
