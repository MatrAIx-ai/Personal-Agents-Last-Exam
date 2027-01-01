'use strict';
// validateSeed: what the seed schema cannot express, for every record kind of the
// whole App, including the Send, emergency, organization and reference records that
// later stages build tools on. Each variant passes the schema and fails one check.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, invalidSeed, raw} = require('./support.cjs');

const org = s => s.organizations[0];
const cases = {
  // s.seed is the whole seed behind the bound account's view.
  binding:[[s => { s.seed.account_id = 'keyhollow-someone'; }, /binding/],
    [s => { s.seed.accounts[1].owner_person_id = 'person-ama'; }, /Account keyhollow-dev and its owner/]],
  accounts:[
    [s => { s.seed.accounts[1].account.email = 'Rina.Okafor@mail.example'; }, /same email/],
    [raw(s => { s.session.account_id = 'keyhollow-nobody'; }), /session names an account/],
    [s => { s.seed.accounts[1].account_id = 'keyhollow-rina'; }, /share one ID/],
    [s => { s.seed.accounts[1].items[0].id = 'item-1'; }, /Duplicate item ID/],
    [s => { s.seed.accounts[1].folders[0].id = 'folder-1'; s.seed.accounts[1].items.forEach(i => { i.folder_id = 'folder-1'; }); }, /Duplicate folder ID/]],
  account:[
    [s => { s.account.time_zone = 'Mars/Olympus'; }, /time zone/],
    [s => { s.account.deleted_at = '2026-12-01T00:00:00-05:00'; }, /linked to an account the seed does not have/],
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
    [raw(s => { s.organizations[0].items[0].favorite = true; }), /favourite of its own/],
    [raw(s => { s.accounts[0].organization_item_settings.push({item_id:'item-17', folder_id:null, favorite:true}); }), /organization items must each name/],
    [raw(s => { s.accounts[0].items.push(s.organizations[0].items.pop()); }), /keeps an organization item among its own/],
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
    [s => { s.sends.push({...s.sends[0], id:'send-5'}); s.counters.send = 5; }, /access ID/],
    [s => { s.seed.accounts[1].sends.push({...s.sends[0], id:'send-5'}); s.counters.send = 5; }, /access ID/]],
  emergency:[
    [s => { s.emergency.trusted[0].recovery_initiated_at = '2026-12-20T00:00:00-05:00'; }, /recovery time/],
    [s => { s.emergency.granted[0].vault_snapshot = {taken_at:'2026-12-27T00:00:00-05:00', items:[]}; }, /holds a vault/],
    [s => { s.emergency.trusted[0].grantee.email = 'Rina.Okafor@mail.example'; }, /their own contact/],
    [s => { s.emergency.trusted.push({...s.emergency.trusted[0], id:'emergency-11'}); s.counters.emergency = 11; }, /listed twice/],
    [s => { s.emergency.trusted[1].grantee.name = 'Devendra Patel'; }, /does not match it/],
    [s => { s.emergency.granted[0].grantor.email = 'dev.patel@mail.example'; }, /keeps it in its own trusted list/]],
  organizations:[
    [s => { org(s).members[0].account_id = null; }, /only a member linked to an account/],
    [s => { org(s).members[0].email = 'someone@mail.example'; }, /does not match its account/],
    [s => { org(s).members[1].two_step_enabled = true; }, /keeps its own two-step login/],
    [s => { org(s).members[2].account_id = 'keyhollow-dev'; org(s).members[2].in_other_organizations = null; }, /one account as two members/],
    [raw(s => { s.accounts[0].pinned_shared_folders = ['collection-99']; }), /pinned shared folder/],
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
    title:'t', text:'x', to:'rina.okafor@mail.example', account_id:'keyhollow-rina', person_id:'person-rina'}]; }, /match its content/],
    [s => { const n = {type:'two_step_code', at:'2026-12-27T00:00:00-05:00', object_type:'account', object_id:'x', seq:1, title:'t', text:'x',
      to:'rina.okafor@mail.example', account_id:'keyhollow-rina', person_id:'person-nobody'}; s.notices = [{...n, id:require('../src/core/notices.cjs').noticeId(n)}]; }, /outside the binding/]],
  counters:[[s => { s.counters.item = 17; }, /Counter item is behind ID item-18/]]
};

for (const [area, variants] of Object.entries(cases)) {
  test('validateSeed rejects inconsistent ' + area + ' records', () => {
    for (const [edit, pattern] of variants) invalidSeed(edit, pattern);
  });
}

test('the packaged seed is consistent and its counters are tight', () => {
  const data = fixture().data, state = fixture().state;
  assert.deepEqual([data.items.length, data.counters.item, data.counters.collection, data.organizations[0].members.length], [16, 18, 6, 5]);
  assert.deepEqual(state.accounts.map(a => [a.account_id, a.owner_person_id, a.items.length]), [['keyhollow-rina', 'person-rina', 11], ['keyhollow-dev', 'person-dev', 2]]);
});
