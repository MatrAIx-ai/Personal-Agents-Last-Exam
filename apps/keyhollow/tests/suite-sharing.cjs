'use strict';
// Share links and emergency access through the Agent tools.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, event} = require('./support.cjs');
const view = (id, at) => event('view-' + at, at, 'keyhollow.share_link.viewed', {link_id:id, viewer_label:'browser'});

test('share_link.create copies the current revision, with the plan\'s expiry and view-limit example', () => {
  const f = fixture();
  f.at('2026-06-01T09:00:00-04:00');
  const {link} = f.call('keyhollow.share_link.create', {item_id:'item-10', expiry_days:3, max_views:2, recipient:'anyone_with_link'});
  assert.deepEqual([link.id, link.revision, link.expires_at, link.status, link.views], ['link-2', 1, '2026-06-04T09:00:00-04:00', 'active', 0]);
  assert.match(link.url, /^https:\/\/share\.keyhollow\.example\/s\/[A-Za-z0-9_-]{22}$/);
  // Later changes to the item are not visible through the link.
  f.call('keyhollow.item.update', {id:'item-10', patch:{fields:{note:'New alarm code AC-9QK4MW2HZT.'}}});
  assert.equal(f.data.links[1].revision, 1);
  f.event(view('link-2', '2026-06-02T08:30:00-04:00'));
  f.event(view('link-2', '2026-06-02T09:30:00-04:00'));
  assert.equal(f.call('keyhollow.share_links.list').links[1].status, 'exhausted');
  rejects(f, () => f.event(view('link-2', '2026-06-02T10:30:00-04:00')), 'link_closed');
  // The default expiry is 7 days.
  assert.equal(f.call('keyhollow.share_link.create', {item_id:'item-7', max_views:1, recipient:'sitter@mail.example'}).link.expires_at,
    '2026-06-09T09:30:00-04:00');
  for (const args of [{expiry_days:0}, {expiry_days:31}, {max_views:0}, {max_views:11}, {recipient:'sitter@mail.com'}, {recipient:'everyone'}]) {
    rejects(f, () => f.call('keyhollow.share_link.create', {item_id:'item-10', expiry_days:3, max_views:2, recipient:'anyone_with_link', ...args}), 'invalid_value');
  }
  rejects(f, () => f.call('keyhollow.share_link.create', {item_id:'item-11', max_views:1, recipient:'anyone_with_link'}), 'item_trashed');
  rejects(f, () => f.call('keyhollow.share_link.create', {item_id:'item-12', max_views:1, recipient:'anyone_with_link'}), 'vault_access_denied');
});

test('share_link.revoke closes an active link once; expired and revoked links are closed', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.share_link.revoke', {id:'link-1'}), {id:'link-1', link_status:'revoked', revoked_at:'2026-03-01T09:00:00-05:00'});
  rejects(f, () => f.call('keyhollow.share_link.revoke', {id:'link-1'}), 'link_closed');
  rejects(f, () => f.call('keyhollow.share_link.revoke', {id:'link-404'}), 'not_found');
  const expired = fixture();
  expired.at('2026-03-06T18:00:00-05:00');
  rejects(expired, () => expired.call('keyhollow.share_link.revoke', {id:'link-1'}), 'link_closed');
  // Neither the creator nor a manager of the vault: denied.
  const other = fixture({seed:seedWith(s => { s.links[0].created_by_member_id = 'mem-2'; s.vaults[1].access_history[0].level = 'edit';
    s.vaults[1].access_history[1].level = 'manage'; })});
  rejects(other, () => other.call('keyhollow.share_link.revoke', {id:'link-1'}), 'vault_access_denied');
});

test('share_links.list shows own links and links in managed vaults, with the URL only for the creator', () => {
  const f = fixture({seed:seedWith(s => { s.links[0].created_by_member_id = 'mem-2'; })});
  f.call('keyhollow.share_link.create', {item_id:'item-6', max_views:1, recipient:'anyone_with_link'});
  const links = f.call('keyhollow.share_links.list').links;
  assert.deepEqual(links.map(l => [l.id, l.item_title, 'url' in l]), [['link-1', 'Alarm code', false], ['link-2', 'Northwind mail', true]]);
  const viewer = fixture({seed:seedWith(s => { s.links[0].created_by_member_id = 'mem-2'; s.vaults[1].access_history[0].level = 'edit';
    s.vaults[1].access_history[1].level = 'manage'; })});
  assert.deepEqual(viewer.call('keyhollow.share_links.list').links, []);
  assert.throws(() => f.call('keyhollow.share_links.list', {status:'active'}), /Input schema/);
});

test('emergency.offer scopes the personal vault plus managed shared vaults, at most three open', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.emergency.offer', {contact_person_id:'person-kofi', waiting_hours:24, shared_vault_ids:['vault-2']}),
    {id:'em-2', arrangement_status:'offered', vault_ids:['vault-1', 'vault-2']});
  rejects(f, () => f.call('keyhollow.emergency.offer', {contact_person_id:'person-kofi', waiting_hours:36}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.emergency.offer', {contact_person_id:'person-rina', waiting_hours:24}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.emergency.offer', {contact_person_id:'person-kofi', waiting_hours:24, shared_vault_ids:['vault-3']}), 'vault_access_denied');
  rejects(f, () => f.call('keyhollow.emergency.offer', {contact_person_id:'person-nobody', waiting_hours:24}), 'not_found');
  f.call('keyhollow.emergency.offer', {contact_person_id:'person-dev', waiting_hours:168});
  rejects(f, () => f.call('keyhollow.emergency.offer', {contact_person_id:'person-sol', waiting_hours:48}), 'limit_reached');
  f.call('keyhollow.emergency.revoke', {id:'em-2'});
  assert.equal(f.call('keyhollow.emergency.offer', {contact_person_id:'person-sol', waiting_hours:48}).id, 'em-4');
});

test('emergency.respond approves or declines a pending request; at the grant instant it is too late', () => {
  const f = fixture();
  f.at('2026-08-03T20:00:00-04:00');
  f.event(event('evt-em-1', '2026-08-03T20:00:00-04:00', 'keyhollow.emergency.requested', {emergency_id:'em-1', message:'I am locked out of the utilities account.'}));
  f.at('2026-08-05T19:59:00-04:00');
  assert.deepEqual(f.call('keyhollow.emergency.respond', {id:'emr-1', answer:'decline'}),
    {id:'emr-1', arrangement_id:'em-1', request_status:'declined', access_opened_at:null});
  assert.equal(f.call('keyhollow.emergency.list').arrangements[0].status, 'ready');
  rejects(f, () => f.call('keyhollow.emergency.respond', {id:'emr-1', answer:'approve'}), 'request_closed');
  // A second request that nobody answers reads granted from its grant instant.
  f.event(event('evt-em-2', '2026-08-05T20:00:00-04:00', 'keyhollow.emergency.requested', {emergency_id:'em-1'}));
  f.at('2026-08-07T20:00:00-04:00');
  const request = f.call('keyhollow.emergency.list').arrangements[0].requests[1];
  assert.deepEqual([request.status, request.access_opened_at], ['granted', '2026-08-07T20:00:00-04:00']);
  rejects(f, () => f.call('keyhollow.emergency.respond', {id:'emr-2', answer:'decline'}), 'request_closed');
  rejects(f, () => f.call('keyhollow.emergency.respond', {id:'emr-9', answer:'decline'}), 'not_found');
  // Approval opens access at once.
  const early = fixture();
  early.event(event('evt-em-3', '2026-03-02T08:00:00-05:00', 'keyhollow.emergency.requested', {emergency_id:'em-1'}));
  assert.equal(early.call('keyhollow.emergency.respond', {id:'emr-1', answer:'approve'}).access_opened_at, '2026-03-02T08:00:00-05:00');
  assert.equal(early.call('keyhollow.emergency.list').arrangements[0].access_open, true);
});

test('emergency.revoke declines a pending request and ends open access', () => {
  const f = fixture();
  f.event(event('evt-em-4', '2026-03-02T08:00:00-05:00', 'keyhollow.emergency.requested', {emergency_id:'em-1'}));
  assert.deepEqual(f.call('keyhollow.emergency.revoke', {id:'em-1'}),
    {id:'em-1', arrangement_status:'revoked', declined_request_ids:['emr-1'], access_closed_at:null});
  rejects(f, () => f.call('keyhollow.emergency.revoke', {id:'em-1'}), 'arrangement_closed');
  rejects(f, () => f.call('keyhollow.emergency.revoke', {id:'em-9'}), 'not_found');
  const open = fixture();
  open.event(event('evt-em-5', '2026-03-02T08:00:00-05:00', 'keyhollow.emergency.requested', {emergency_id:'em-1'}));
  open.at('2026-03-04T08:00:00-05:00');
  assert.equal(open.call('keyhollow.emergency.revoke', {id:'em-1'}).access_closed_at, '2026-03-04T08:00:00-05:00');
  const request = open.call('keyhollow.emergency.list').arrangements[0].requests[0];
  assert.deepEqual([request.status, request.access_opened_at, request.access_closed_at],
    ['granted', '2026-03-04T08:00:00-05:00', '2026-03-04T08:00:00-05:00']);
  assert.throws(() => f.call('keyhollow.emergency.list', {id:'em-1'}), /Input schema/);
});
