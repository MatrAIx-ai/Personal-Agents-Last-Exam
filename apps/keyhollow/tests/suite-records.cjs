'use strict';
// validateSeed: what the seed schema cannot express, for every record kind of the
// whole App, including the Send, emergency, organization and reference records that
// later stages build tools on. Each variant passes the schema and fails one check.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, invalidSeed} = require('./support.cjs');

const org = s => s.organizations[0];
const cases = {
  binding:[[s => { s.account_id = 'keyhollow-someone'; }, /binding/]],
  account:[
    [s => { s.account.time_zone = 'Mars/Olympus'; }, /time zone/],
    [s => { s.account.deleted_at = '2026-12-01T00:00:00-05:00'; }, /deleted account/],
    [s => { s.account.two_step.authenticator.enabled = true; }, /half set up/],
    [s => { Object.assign(s.account.two_step.email, {enabled:true, email:'r@mail.example', since:'2026-01-01T00:00:00-05:00'}); }, /recovery code/],
    [s => { s.account.kdf.iterations = 1000; }, /KDF/],
    [s => { s.account.devices[1].last_activity_at = '2024-01-01T00:00:00-05:00'; }, /before its first login/],
    [s => { s.account.premium.status = 'active'; }, /Premium since/],
    [s => { s.account.billing.invoices = [1, 2].map(n => ({id:'invoice-' + n, number:'KH-0009', date:'2026-01-01T00:00:00-05:00', amount_cents:1, status:'paid', description:'x'})); }, /one number/]],
  session:[
    [s => { s.session.challenge = {started_at:'2026-12-27T00:00:00-05:00', providers:['email'], email_code:'123456'}; }, /turned off/],
    [s => { s.session.status = 'unlocked'; s.session.challenge = {started_at:'2026-12-27T00:00:00-05:00', providers:['email'], email_code:'123456'}; }, /not finished/],
    [s => { s.session.device_id = 'device-3'; s.session.auth_requests = [{id:'auth_request-1', device_id:'device-3', requested_at:'2026-12-27T00:00:00-05:00', fingerprint_phrase:'a-b-c-d-e',
      status:'approved', answered_at:'2026-12-27T00:01:00-05:00', approving_device_id:'device-3'}]; s.counters.auth_request = 1; }, /by itself/],
    [s => { s.session.auth_requests = [{id:'auth_request-1', device_id:'device-1', requested_at:'2026-12-27T00:00:00-05:00', fingerprint_phrase:'a-b-c-d-e', status:'pending',
      answered_at:'2026-12-27T00:01:00-05:00', approving_device_id:null}]; s.counters.auth_request = 1; }, /does not match its status/]],
  settings:[
    [s => { s.preferences.session_timeout = {timeout:'custom', custom:{hours:0, minutes:0}, action:'lock'}; }, /Session timeout/],
    [s => { s.domain_rules.excluded_global = [2]; }, /exclude a global group/],
    [s => { s.domain_rules.custom = [['Septa.org']]; }, /lower-case/]],
  generator:[
    [s => { s.generator.options.password = {...s.generator.options.password, uppercase:false, lowercase:false, numbers:false, special:false}; }, /Generator options/],
    [s => { s.generator.history.push({id:'generated-2', value:'x', kind:'password', at:'2025-01-01T00:00:00-05:00'}); s.counters.generated = 2; }, /time order/]],
  folders:[[s => { s.folders[0].name = 'Finance//Bills'; }, /empty part/]],
  items:[
    [s => { s.items[13].login = s.items[0].login; }, /exactly the details/],
    [s => { s.items[0].collection_ids = ['collection-1']; }, /outside its organization/],
    [s => { s.items[0].folder_id = 'folder-9'; s.counters.folder = 9; }, /folder that does not exist/],
    [s => { s.items[2].login.password = 'changed-without-revision'; }, /newest revision/],
    [s => { s.items[0].revisions[1].changed = ['login.username']; }, /exactly what it changed/],
    [s => { s.items[2].revisions[0].actor_member_id = 'member-2'; }, /outside the item/],
    [s => { s.items[4].archived_at = '2024-01-01T00:00:00-05:00'; }, /outside its life/],
    [s => { const f = {name:'Paperless', value:'yes', type:'boolean', linked_id:null}; s.items[10].fields = [f]; s.items[10].revisions[0].content.fields = [f];
      s.items[10].revisions[0].changed = ['name', 'fields', ...s.items[10].revisions[0].changed.slice(1)]; }, /checkbox field/],
    [s => { const f = {name:'x', value:null, type:'linked', linked_id:'password'}; s.items[13].fields = [f]; s.items[13].revisions[0].content.fields = [f];
      s.items[13].revisions[0].changed = ['name', 'notes', 'fields']; }, /Linked fields/]],
  sends:[
    [s => { s.sends[0].text = null; }, /block of its type/],
    [s => { s.sends[0].access_count = 4; }, /more often than its limit/],
    [s => { s.sends[0].deletion_date = '2026-12-01T00:00:00-05:00'; }, /end after/],
    [s => { s.sends.push({...s.sends[0], id:'send-5'}); s.counters.send = 5; }, /access ID/]],
  emergency:[
    [s => { s.emergency.trusted[0].recovery_initiated_at = '2026-12-20T00:00:00-05:00'; }, /recovery time/],
    [s => { s.emergency.granted[0].vault_snapshot = {taken_at:'2026-12-27T00:00:00-05:00', items:[]}; }, /holds a vault/],
    [s => { s.emergency.trusted[0].grantee.email = 'Rina.Okafor@mail.example'; }, /their own contact/],
    [s => { s.emergency.trusted.push({...s.emergency.trusted[0], id:'emergency-11'}); s.counters.emergency = 11; }, /listed twice/]],
  organizations:[
    [s => { org(s).my_member_id = 'member-9'; s.counters.member = 9; }, /does not list the account holder/],
    [s => { org(s).members[0].email = 'someone@mail.example'; }, /names someone else/],
    [s => { org(s).members[0].role = 'admin'; }, /no confirmed owner/],
    [s => { org(s).seats = 2; }, /more seats/],
    [s => { org(s).groups = [{id:'group-3', name:'Kids', external_id:null, member_ids:[]}]; s.counters.group = 3; }, /no groups/],
    [s => { org(s).collections[0].access[1].group_id = 'group-1'; }, /one member or one group/],
    [s => { org(s).collections[0].access.push({member_id:'member-9', group_id:null, level:'view'}); s.counters.member = 9; }, /outside the organization/],
    [s => { org(s).events = [{id:'event-' + (s.counters.event + 1), type:1000, at:'2026-12-27T00:00:00-05:00', acting_member_id:'member-1', member_id:null, item_id:null,
      collection_id:null, group_id:null, policy_type:null, send_id:null, device_type:null, ip_address:null}]; s.counters.event += 1; }, /no event logs/],
    [s => { org(s).policies = [{type:0, enabled:true, data:{}, revision_date:'2026-01-01T00:00:00-05:00'}]; }, /no policies/],
    [s => { org(s).subscription = null; }, /subscription/],
    [s => { org(s).members[2].accepted_at = null; }, /do not match its status/],
    [s => { org(s).members[1].role = 'custom'; }, /custom role/]],
  reference:[
    [s => { s.reference.equivalent_domains[0].type = 1; }, /type number/],
    [s => { s.reference.sites[0].source_id = 'bitwarden-server'; s.reference.breaches[0].added_date = '2011-01-01T00:00:00Z'; }, /added on or after/],
    [s => { s.exposure.breached_accounts[0].breach_ids = ['Adobe']; }, /not in the reference records/],
    [s => { s.exposure.password_exposures.push({...s.exposure.password_exposures[0]}); }, /listed twice/]],
  notices:[[s => { s.notices = [{id:'keyhollow-00000000', type:'two_step_code', at:'2026-12-27T00:00:00-05:00', object_type:'account', object_id:'x', seq:1,
    title:'t', text:'x'}]; }, /match its content/]],
  counters:[[s => { s.counters.item = 15; }, /Counter item is behind ID item-16/]]
};

for (const [area, variants] of Object.entries(cases)) {
  test('validateSeed rejects inconsistent ' + area + ' records', () => {
    for (const [edit, pattern] of variants) invalidSeed(edit, pattern);
  });
}

test('the packaged seed is consistent and its counters are tight', () => {
  const data = fixture().data;
  assert.deepEqual([data.items.length, data.counters.item, data.counters.collection, data.organizations[0].members.length], [16, 16, 6, 5]);
});
