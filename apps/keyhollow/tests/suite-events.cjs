'use strict';
// The six Infra events, their notices, the outbound tool and the activity log.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const {fixture, rejects, seedWith, event} = require('./support.cjs');
const wireValid = compile(require('../schemas/router-message.schema.json'), path.resolve(__dirname, '../schemas'));
const SECRETS = ['kh-', 'K7QX4MP2ZH', '9400275839264735', 'AC-5N8KD2RW7F', 'GEZDGNBV', 'share.keyhollow.example', 'streamq4hk7xz2pm'];

test('breach.reported: the plan\'s example flags logins and records the notice of its example', () => {
  const f = fixture();
  f.call('keyhollow.item.create', {vault_id:'vault-1', type:'login', title:'Shopmart pharmacy', fields:{password:'kh-pill-J4XT7RN2KM-shelf',
    urls:['https://pharmacy.shopmart.example/']}});
  // The plan's example event, verbatim.
  f.event({event_id:'evt-br-4', at:'2026-03-10T09:15:00-04:00', operation:'keyhollow.breach.reported', payload:{breach_id:'br-4',
    domain:'shopmart.example', breach_date:'2026-02-28', exposed:['email_addresses', 'passwords'], exposed_as_published:['Email addresses', 'Passwords'],
    source_label:'site notice'}});
  const report = f.call('keyhollow.report.get');
  // item-1's password was set on 2026-01-15, before the end of the breach date; item-13's on 2026-03-01, after it.
  assert.deepEqual(report.breaches[1], {id:'br-4', domain:'shopmart.example', breach_date:'2026-02-28', exposed:['email_addresses', 'passwords'],
    exposed_as_published:['Email addresses', 'Passwords'], source_label:'site notice', reported_at:'2026-03-10T09:15:00-04:00', login_ids:['item-1', 'item-13'], exposed_login_ids:['item-1'], resolved:false});
  const notice = f.call('keyhollow.outbound', {after:f.data.notices[1].id}).notices[0];
  assert.ok(wireValid(notice), 'Mail wire schema');
  assert.match(notice.id, /^keyhollow-[0-9a-f]{8}$/);
  assert.deepEqual({...notice, id:'keyhollow-5c0e8a1f'}, {specversion:'1.0', id:'keyhollow-5c0e8a1f', source:'urn:pale:app:keyhollow:account:keyhollow-rina',
    type:'org.pale.mail.notification.v1', time:'2026-03-10T09:15:00-04:00', datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email', recipient:{kind:'person_ref', id:'person-rina'}, source_object:{app_id:'keyhollow', account_id:'keyhollow-rina',
      object_type:'breach', object_id:'br-4'}, content:{title:'Security alert: a site you use reported a breach', body:{format:'text/plain',
      text:'shopmart.example reported a data breach that exposed passwords. 2 logins in your vaults use this site. Open Keyhollow to review them. This message never contains passwords, codes or share links.'},
      asset_ids:[]}, extensions:[]}});
  // Rotating the exposed password resolves the breach.
  f.call('keyhollow.item.update', {id:'item-1', generate:{}});
  assert.equal(f.call('keyhollow.report.get').breaches[1].resolved, true);
});

test('breach.reported is rejected for a future breach date, no or malformed exposed data, a reused ID or a site outside .example', () => {
  const f = fixture(), at = '2026-03-08T23:30:00-04:00';
  const breach = payload => event('evt-' + JSON.stringify(payload).length, at, 'keyhollow.breach.reported',
    {breach_id:'br-9', domain:'gaslight.example', breach_date:'2026-03-08', exposed:['passwords'], exposed_as_published:['Passwords'],
    source_label:'news', ...payload});
  rejects(f, () => f.event(breach({breach_date:'2026-03-09'})), 'invalid_value');
  rejects(f, () => f.event(breach({exposed:[]})), 'invalid_value');
  rejects(f, () => f.event(breach({exposed:['Email addresses']})), 'invalid_value');
  rejects(f, () => f.event(breach({exposed:['passwords', 'passwords']})), 'invalid_value');
  rejects(f, () => f.event(breach({exposed:Array.from({length:41}, (_, i) => 'type_' + i)})), 'invalid_value');
  // The published wording must give each key, in the same order.
  rejects(f, () => f.event(breach({exposed_as_published:['Password']})), 'invalid_value');
  rejects(f, () => f.event(breach({exposed:['email_addresses', 'passwords'], exposed_as_published:['Passwords', 'Email addresses']})), 'invalid_value');
  rejects(f, () => f.event(breach({exposed_as_published:['Passwords', 'Email addresses']})), 'invalid_value');
  rejects(f, () => f.event(breach({domain:'gaslight.com'})), 'invalid_value');
  rejects(f, () => f.event(breach({breach_date:'2026-02-30'})), 'invalid_value');
  rejects(f, () => f.event(breach({breach_id:'br-1'})), 'already_exists');
  f.event(breach({}));
  // No visible login uses this site, so no notice is recorded.
  assert.equal(f.data.notices.length, 2);
});

test('invite.accepted activates an invited member or readies an offered arrangement, with a notice', () => {
  const f = fixture();
  f.call('keyhollow.member.invite', {person_id:'person-kofi', access:[{vault_id:'vault-2', level:'view'}]});
  f.event(event('evt-inv-2', '2026-04-02T18:40:00-04:00', 'keyhollow.invite.accepted', {kind:'member', member_id:'mem-4'}));
  assert.deepEqual(f.call('keyhollow.vaults.list').vaults[1].members.at(-1), {member_id:'mem-4', level:'view'});
  assert.equal(f.data.notices.at(-1).text, 'Kofi Mensah accepted the invitation and is now a member of Okafor household. This message never contains passwords, codes or share links.');
  rejects(f, () => f.event(event('evt-inv-3', '2026-04-02T18:41:00-04:00', 'keyhollow.invite.accepted', {kind:'member', member_id:'mem-4'})), 'invalid_transition');
  rejects(f, () => f.event(event('evt-inv-4', '2026-04-02T18:41:00-04:00', 'keyhollow.invite.accepted', {kind:'member', member_id:'mem-9'})), 'not_found');
  f.call('keyhollow.emergency.offer', {contact_person_id:'person-kofi', waiting_hours:24});
  f.event(event('evt-inv-5', '2026-04-03T09:00:00-04:00', 'keyhollow.invite.accepted', {kind:'emergency_contact', emergency_id:'em-2'}));
  assert.equal(f.call('keyhollow.emergency.list').arrangements[1].status, 'ready');
  rejects(f, () => f.event(event('evt-inv-6', '2026-04-03T09:01:00-04:00', 'keyhollow.invite.accepted', {kind:'emergency_contact', emergency_id:'em-1'})), 'invalid_transition');
  assert.throws(() => f.event(event('evt-inv-7', '2026-04-03T09:01:00-04:00', 'keyhollow.invite.accepted', {kind:'member', emergency_id:'em-1'})), /Event schema/);
});

test('member.departed: the roommate example lists the logins the roommate could see until passwords change', () => {
  const f = fixture();
  f.event(event('evt-dep-3', '2026-05-01T10:00:00-04:00', 'keyhollow.member.departed', {member_id:'mem-3', reason:'left'}));
  const former = f.call('keyhollow.report.get').former_members;
  assert.deepEqual(former.map(r => [r.item_id, r.members]), ['item-7', 'item-8', 'item-9'].map(id => [id, [{member_id:'mem-3', departed_at:'2026-05-01T10:00:00-04:00'}]]));
  assert.equal(f.call('keyhollow.members.list').members[2].left_at, '2026-05-01T10:00:00-04:00');
  assert.equal(f.data.notices.at(-1).type, 'member_departed');
  f.call('keyhollow.item.update', {id:'item-8', generate:{}});
  assert.deepEqual(f.call('keyhollow.report.get').former_members.map(r => r.item_id), ['item-7', 'item-9']);
  rejects(f, () => f.event(event('evt-dep-4', '2026-05-01T11:00:00-04:00', 'keyhollow.member.departed', {member_id:'mem-3', reason:'left'})), 'invalid_transition');
  rejects(f, () => f.event(event('evt-dep-5', '2026-05-01T11:00:00-04:00', 'keyhollow.member.departed', {member_id:'mem-1', reason:'left'})), 'invalid_value');
  rejects(f, () => f.event(event('evt-dep-6', '2026-05-01T11:00:00-04:00', 'keyhollow.member.departed', {member_id:'mem-2', reason:'removed_by_organizer', by_member_id:'mem-3'})), 'invalid_value');
  rejects(f, () => f.event(event('evt-dep-7', '2026-05-01T11:00:00-04:00', 'keyhollow.member.departed', {member_id:'mem-2', reason:'removed_by_organizer'})), 'invalid_value');
  rejects(f, () => f.event(event('evt-dep-8', '2026-05-01T11:00:00-04:00', 'keyhollow.member.departed', {member_id:'mem-9', reason:'left'})), 'not_found');
  // A removal by another organizer, and the last-manager guard on events too.
  const two = fixture({seed:seedWith(s => { s.members[1].role = 'organizer'; })});
  two.event(event('evt-dep-9', '2026-03-02T09:00:00-05:00', 'keyhollow.member.departed', {member_id:'mem-3', reason:'removed_by_organizer', by_member_id:'mem-2'}));
  assert.equal(two.call('keyhollow.members.list').members[2].removed_by_member_id, 'mem-2');
  // An invited person who never joins can also leave.
  two.call('keyhollow.member.invite', {person_id:'person-kofi'});
  two.event(event('evt-dep-11', '2026-03-02T10:00:00-05:00', 'keyhollow.member.departed', {member_id:'mem-4', reason:'left'}));
  assert.equal(two.call('keyhollow.members.list').members[3].status, 'left');
  rejects(f, () => f.event(event('evt-dep-10', '2026-05-01T11:00:00-04:00', 'keyhollow.member.departed', {member_id:'mem-2', reason:'left'})), 'last_manager');
});

test('item.changed_by_member saves the member\'s revision, as in the plan\'s lookalike example, and checks access', () => {
  const f = fixture();
  f.event(event('evt-chg-11', '2026-06-12T21:05:00-04:00', 'keyhollow.item.changed_by_member', {item_id:'item-7', member_id:'mem-2',
    changes:{urls:['https://harb0rbank.example/login']}}));
  const item = f.call('keyhollow.item.get', {id:'item-7'}).item;
  assert.deepEqual([item.revision, item.revisions.at(-1).author_member_id, item.revisions.at(-1).changed], [3, 'mem-2', ['urls']]);
  assert.deepEqual(f.call('keyhollow.items.match', {url:'https://harborbank.example/'}).lookalike_of.map(l => l.site), ['https://harb0rbank.example/login']);
  f.call('keyhollow.item.restore', {id:'item-7', revision:2});
  assert.deepEqual(f.call('keyhollow.items.match', {url:'https://harborbank.example/'}).matches.map(i => i.id), ['item-7']);
  assert.equal(f.data.notices.length, 2, 'no notice for a member\'s change');
  const at = '2026-06-12T21:06:00-04:00', change = (id, payload) => event(id, at, 'keyhollow.item.changed_by_member', payload);
  rejects(f, () => f.event(change('c1', {item_id:'item-7', member_id:'mem-3', changes:{title:'Bank'}})), 'vault_access_denied');
  rejects(f, () => f.event(change('c2', {item_id:'item-1', member_id:'mem-2', changes:{title:'Shop'}})), 'vault_access_denied');
  rejects(f, () => f.event(change('c3', {item_id:'item-11', member_id:'mem-2', changes:{title:'Router'}})), 'item_trashed');
  rejects(f, () => f.event(change('c4', {item_id:'item-7', member_id:'mem-2', changes:{}})), 'invalid_value');
  rejects(f, () => f.event(change('c5', {item_id:'item-10', member_id:'mem-2', changes:{password:'x'}})), 'invalid_value');
  rejects(f, () => f.event(change('c6', {item_id:'item-7', member_id:'mem-2', changes:{urls:['https://harborbank.com/']}})), 'invalid_value');
  rejects(f, () => f.event(change('c7', {item_id:'item-99', member_id:'mem-2', changes:{title:'x'}})), 'not_found');
});

test('share_link.viewed counts a view and notifies the creator; a closed link rejects it', () => {
  const f = fixture();
  f.event(event('evt-lv-1', '2026-03-02T08:30:00-05:00', 'keyhollow.share_link.viewed', {link_id:'link-1', viewer_label:'unverified browser'}));
  assert.deepEqual(f.data.link_views, [{id:'lv-1', link_id:'link-1', at:'2026-03-02T08:30:00-05:00', viewer_label:'unverified browser', cause:'event:evt-lv-1'}]);
  assert.equal(f.data.notices.at(-1).text, 'The share link for "Alarm code" was viewed. Views used: 1 of 1. This message never contains passwords, codes or share links.');
  rejects(f, () => f.event(event('evt-lv-2', '2026-03-02T08:31:00-05:00', 'keyhollow.share_link.viewed', {link_id:'link-1', viewer_label:'again'})), 'link_closed');
  rejects(f, () => f.event(event('evt-lv-3', '2026-03-02T08:31:00-05:00', 'keyhollow.share_link.viewed', {link_id:'link-9', viewer_label:'x'})), 'not_found');
  const other = fixture({seed:seedWith(s => { s.links[0].created_by_member_id = 'mem-2'; })});
  other.event(event('evt-lv-4', '2026-03-02T08:30:00-05:00', 'keyhollow.share_link.viewed', {link_id:'link-1', viewer_label:'x'}));
  assert.equal(other.data.notices.length, 2, 'no notice for another member\'s link');
});

test('emergency.requested sets the grant time from the waiting period and records a notice', () => {
  const f = fixture();
  f.event(event('evt-em-1', '2026-08-03T20:00:00-04:00', 'keyhollow.emergency.requested', {emergency_id:'em-1', message:'I am locked out of the utilities account.'}));
  assert.equal(f.data.emergency[0].requests[0].grant_at, '2026-08-05T20:00:00-04:00');
  assert.equal(f.data.notices.at(-1).text, 'Ama Okafor requested emergency access to your vaults. Access opens on 2026-08-05 20:00 (America/New_York) unless you decline before then. This message never contains passwords, codes or share links.');
  rejects(f, () => f.event(event('evt-em-2', '2026-08-03T21:00:00-04:00', 'keyhollow.emergency.requested', {emergency_id:'em-1'})), 'invalid_transition');
  rejects(f, () => f.event(event('evt-em-3', '2026-08-03T21:00:00-04:00', 'keyhollow.emergency.requested', {emergency_id:'em-9'})), 'not_found');
  f.call('keyhollow.emergency.offer', {contact_person_id:'person-kofi', waiting_hours:24});
  rejects(f, () => f.event(event('evt-em-4', '2026-08-03T21:00:00-04:00', 'keyhollow.emergency.requested', {emergency_id:'em-2'})), 'invalid_transition');
});

test('events cannot move the clock backwards, and a rejected event changes nothing', () => {
  const f = fixture();
  f.event(event('e-1', '2026-03-05T09:00:00-05:00', 'keyhollow.share_link.viewed', {link_id:'link-1', viewer_label:'x'}));
  rejects(f, () => f.event(event('e-2', '2026-03-04T09:00:00-05:00', 'keyhollow.emergency.requested', {emergency_id:'em-1'})), 'invalid_event');
  assert.equal(f.ctx.virtual_now, '2026-03-05T09:00:00-05:00');
});

test('outbound returns stable CloudEvents with no secret, and activity.list keeps a window of at most 92 days', () => {
  const f = fixture();
  f.event(event('evt-lv-1', '2026-03-02T08:30:00-05:00', 'keyhollow.share_link.viewed', {link_id:'link-1', viewer_label:'x'}));
  f.event(event('evt-em-1', '2026-03-03T08:30:00-05:00', 'keyhollow.emergency.requested', {emergency_id:'em-1'}));
  const all = f.call('keyhollow.outbound').notices;
  assert.equal(all.length, 4);
  for (const notice of all) {
    assert.ok(wireValid(notice), 'Mail wire schema: ' + notice.id);
    for (const secret of SECRETS) assert.ok(!JSON.stringify(notice).includes(secret), notice.id + ' contains ' + secret);
  }
  f.at('2026-04-01T09:00:00-04:00');
  assert.deepEqual(f.call('keyhollow.outbound').notices, all, 'the same notices on a later read');
  assert.deepEqual(f.call('keyhollow.outbound', {after:all[1].id}).notices, all.slice(2));
  assert.deepEqual(f.call('keyhollow.outbound', {after:all[3].id}).notices, []);
  assert.throws(() => f.call('keyhollow.outbound', {after:'keyhollow-00000000'}), e => e.code === 'not_found');
  const rows = f.call('keyhollow.activity.list', {from:'2026-03-01T00:00:00-05:00', to:'2026-04-01T00:00:00-04:00'}).rows;
  assert.deepEqual(rows.map(r => r.kind), ['share_link.viewed', 'emergency.requested']);
  assert.ok(!JSON.stringify(rows).includes('kh-'));
  // Rows about a vault the member cannot see stay hidden.
  assert.ok(!f.call('keyhollow.activity.list', {from:'2025-06-01T00:00:00-04:00', to:'2025-07-01T00:00:00-04:00'}).rows.some(r => r.vault_id === 'vault-3'));
  assert.equal(f.call('keyhollow.activity.list', {from:'2026-01-01T00:00:00-05:00', to:'2026-04-03T00:00:00-04:00'}).rows.length, 6);
  assert.throws(() => f.call('keyhollow.activity.list', {from:'2026-01-01T00:00:00-05:00', to:'2026-04-03T00:00:01-04:00'}), e => e.code === 'invalid_window');
  assert.throws(() => f.call('keyhollow.activity.list', {from:'2026-02-01T00:00:00-05:00', to:'2026-01-01T00:00:00-05:00'}), e => e.code === 'invalid_window');
});

// One notice of each type, built from the smoke fixture. KEYHOLLOW_WRITE=1 rewrites examples/notices.json.
function exampleNotices() {
  const f = fixture();
  f.event(event('evt-lv-1', '2026-03-02T08:30:00-05:00', 'keyhollow.share_link.viewed', {link_id:'link-1', viewer_label:'unverified browser'}));
  f.call('keyhollow.member.invite', {person_id:'person-kofi', access:[{vault_id:'vault-2', level:'view'}]});
  f.event(event('evt-inv-2', '2026-03-05T18:40:00-05:00', 'keyhollow.invite.accepted', {kind:'member', member_id:'mem-4'}));
  f.event({event_id:'evt-br-4', at:'2026-03-10T09:15:00-04:00', operation:'keyhollow.breach.reported', payload:{breach_id:'br-4',
    domain:'shopmart.example', breach_date:'2026-02-28', exposed:['email_addresses', 'passwords'], exposed_as_published:['Email addresses', 'Passwords'],
    source_label:'site notice'}});
  f.event(event('evt-dep-3', '2026-05-01T10:00:00-04:00', 'keyhollow.member.departed', {member_id:'mem-3', reason:'left'}));
  f.event(event('evt-em-1', '2026-08-03T20:00:00-04:00', 'keyhollow.emergency.requested', {emergency_id:'em-1', message:'I am locked out of the utilities account.'}));
  const all = f.call('keyhollow.outbound').notices, types = new Map(f.data.notices.map(n => [n.id, n.type]));
  return ['breach_alert', 'invite_accepted', 'member_departed', 'share_link_viewed', 'emergency_requested']
    .map(type => all.findLast(n => types.get(n.id) === type));
}
test('examples/notices.json holds one notice per type, each valid against Mail\'s wire schema', () => {
  const file = path.resolve(__dirname, '../examples/notices.json'), built = exampleNotices();
  if (process.env.KEYHOLLOW_WRITE) require('node:fs').writeFileSync(file, JSON.stringify(built, null, 2) + '\n');
  assert.deepEqual(require(file), built);
  for (const notice of built) {
    assert.ok(wireValid(notice), notice.id);
    for (const secret of SECRETS) assert.ok(!JSON.stringify(notice).includes(secret), notice.id + ' contains ' + secret);
  }
  assert.deepEqual(built.map(n => n.data.source_object.object_type), ['breach', 'member', 'member', 'share_link', 'emergency_request']);
});
