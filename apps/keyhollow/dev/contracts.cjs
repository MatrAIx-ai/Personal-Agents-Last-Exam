'use strict';
// Writes tools.json and the App-owned seed, event and state schemas from one
// set of definitions, so the three contracts cannot drift apart.
// Usage: node dev/contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');

const ID = {type:'string', pattern:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const kindId = kind => ({type:'string', pattern:'^' + kind + '-[1-9][0-9]{0,8}$'});
const str = (min = 1, max = 200) => ({type:'string', minLength:min, maxLength:max});
const dt = {type:'string', format:'date-time'};
const date = {type:'string', pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'};
const int = (minimum, maximum) => ({type:'integer', ...(minimum === undefined ? {} : {minimum}), ...(maximum === undefined ? {} : {maximum})});
const bool = {type:'boolean'};
const nul = schema => ({anyOf:[schema, {type:'null'}]});
const arr = (items, extra = {}) => ({type:'array', items, ...extra});
const obj = (properties, required = Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const en = (...values) => ({enum:values});
const cause = {type:'string', pattern:'^(seed|request:[^\\s]+|event:[^\\s]+)$', maxLength:200};
// A breach's data types are kept as the source publishes them, written in lowercase with underscores.
const dataTypes = arr({type:'string', pattern:'^[a-z0-9]+(_[a-z0-9]+)*$', maxLength:80}, {minItems:1, maxItems:40, uniqueItems:true});
// The source's own wording of each type, beside its key and in the same order.
const publishedTypes = arr(str(1, 80), {minItems:1, maxItems:40});
const level = en('view', 'edit', 'manage');
const FIELDS = ['title','tags','favourite','username','password','urls','totp_seed','passkey','cardholder','number','expiry',
  'security_code','note','full_name','date_of_birth','address','document_number'];
const fieldName = en(...FIELDS);
const ACTIVITY = ['item.created','item.updated','item.changed_by_member','item.moved','item.trashed','item.restored',
  'vault.created','vault.access_changed','member.invited','member.joined','member.left','member.removed',
  'share_link.created','share_link.revoked','share_link.viewed','breach.reported','emergency.offered','emergency.accepted',
  'emergency.requested','emergency.approved','emergency.declined','emergency.revoked'];
const OBJECT_TYPES = ['item','vault','member','share_link','breach','emergency_arrangement','emergency_request'];
const NOTICES = ['breach_alert','invite_accepted','member_departed','share_link_viewed','emergency_requested'];

// Seed and live business data.
const policy = obj({
  members_can_create_vaults:bool, weak_min_length:int(1, 128), weak_min_classes:int(1, 4),
  share_link_default_days:int(1, 365), share_link_max_days:int(1, 365), share_link_max_views:int(1, 1000),
  trash_restore_days:int(1, 3650), emergency_waiting_hours:arr(int(1, 8760), {minItems:1, maxItems:10, uniqueItems:true}),
  emergency_max_arrangements:int(1, 100), generator_default_length:int(14, 128), generator_min_length:int(14, 128),
  generator_max_length:int(14, 128), activity_max_window_days:int(1, 3660), reveal_purpose_max_length:int(1, 2000),
  lookalike_max_edit_distance:int(0, 10)});
const values = obj({title:str(1, 200), tags:arr(str(1, 50), {maxItems:50, uniqueItems:true}), favourite:bool,
  username:nul(str(1, 200)), password:nul(str(1, 200)), urls:arr(str(1, 500), {maxItems:20}), totp_seed:nul(str(16, 128)),
  passkey:nul(obj({created_at:dt})), cardholder:nul(str(1, 200)), number:nul(str(16, 16)), expiry:nul(str(5, 5)),
  security_code:nul(str(3, 64)), note:nul(str(1, 10000)), full_name:nul(str(1, 200)), date_of_birth:nul(date),
  address:nul(str(1, 500)), document_number:nul(str(1, 64))}, ['title','tags','favourite']);
const seed = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:keyhollow:seed:1',
  ...obj({
    account_id:ID, owner_person_id:ID, member_id:kindId('mem'),
    organization:obj({id:ID, name:str(1, 200), time_zone:str(1, 100), generator_seed:str(16, 200), policy}),
    members:arr(obj({id:kindId('mem'), person_id:ID, role:en('organizer', 'member'), status:en('invited', 'active', 'left', 'removed'),
      status_history:arr(obj({status:en('invited', 'active', 'left', 'removed'), at:dt, cause, by_member_id:nul(kindId('mem'))}), {minItems:1, maxItems:20}),
      pending_access:arr(obj({vault_id:kindId('vault'), level}), {maxItems:200})}), {minItems:1, maxItems:200}),
    vaults:arr(obj({id:kindId('vault'), kind:en('personal', 'shared'), name:str(1, 100), created_at:dt,
      access_history:arr(obj({member_id:kindId('mem'), level, from:dt, to:nul(dt), opened_by:cause, closed_by:nul(cause)}), {maxItems:5000})}),
      {minItems:1, maxItems:500}),
    items:arr(obj({id:kindId('item'), vault_id:kindId('vault'), type:en('login', 'card', 'note', 'identity'), status:en('active', 'trashed'),
      trashed_at:nul(dt), vault_history:arr(obj({vault_id:kindId('vault'), from:dt, to:nul(dt)}), {minItems:1, maxItems:500}),
      revisions:arr(obj({number:int(1), at:dt, author_member_id:kindId('mem'), changed:arr(fieldName, {uniqueItems:true}),
        origin:nul(en('generated', 'entered')), restored_from:nul(int(1)), cause, values}), {minItems:1, maxItems:2000})}), {maxItems:10000}),
    links:arr(obj({id:kindId('link'), item_id:kindId('item'), revision:int(1), created_by_member_id:kindId('mem'), created_at:dt,
      expires_at:dt, max_views:int(1, 1000), recipient:str(1, 254), url:str(1, 500), status:en('active', 'revoked'),
      revoked_at:nul(dt), revoked_reason:nul(en('revoked_by_member', 'item_trashed', 'creator_departed')), cause, revoked_cause:nul(cause)}), {maxItems:10000}),
    link_views:arr(obj({id:kindId('lv'), link_id:kindId('link'), at:dt, viewer_label:str(1, 200), cause}), {maxItems:100000}),
    breaches:arr(obj({id:ID, domain:str(1, 253), breach_date:date, exposed:dataTypes,
      exposed_as_published:publishedTypes, source_label:str(1, 200), reported_at:dt, cause}), {maxItems:1000}),
    emergency:arr(obj({id:kindId('em'), contact_person_id:ID, waiting_hours:int(1, 8760), vault_ids:arr(kindId('vault'), {minItems:1, uniqueItems:true}),
      status:en('offered', 'ready', 'revoked'), offered_at:dt, ready_at:nul(dt), revoked_at:nul(dt), cause, revoked_cause:nul(cause),
      requests:arr(obj({id:kindId('emr'), requested_at:dt, grant_at:dt, message:nul(str(0, 500)), status:en('pending', 'approved', 'declined'),
        answered_at:nul(dt), cause, answered_cause:nul(cause)}), {maxItems:200})}), {maxItems:100}),
    reveals:arr(obj({id:kindId('rv'), item_id:kindId('item'), member_id:kindId('mem'), field:str(1, 40), revision:int(1),
      purpose:str(1, 2000), request_id:ID, at:dt}), {maxItems:100000}),
    activity:arr(obj({id:kindId('act'), at:dt, kind:en(...ACTIVITY), actor_member_id:nul(kindId('mem')), object_type:en(...OBJECT_TYPES),
      object_id:ID, vault_id:nul(kindId('vault')), fields:arr(fieldName, {uniqueItems:true}), cause}), {maxItems:100000}),
    notices:arr(obj({id:{type:'string', pattern:'^keyhollow-[0-9a-f]{8}$'}, type:en(...NOTICES), at:dt, object_type:en(...OBJECT_TYPES),
      object_id:ID, seq:int(1), title:str(1, 200), text:str(1, 20000)}), {maxItems:10000}),
    counters:obj(Object.fromEntries(['item','vault','link','rv','mem','em','emr','act','lv'].map(k => [k, int(0)])))
  })
};

// Incoming Infra events.
const envelope = (operation, payload) => obj({event_id:ID, at:dt, operation:{const:operation}, payload});
const events = {
  $schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:keyhollow:events:1',
  oneOf:[
    envelope('keyhollow.breach.reported', obj({breach_id:ID, domain:str(1, 253), breach_date:date,
      exposed:arr({type:'string'}), exposed_as_published:arr({type:'string'}), source_label:str(1, 200)})),
    envelope('keyhollow.invite.accepted', {oneOf:[obj({kind:{const:'member'}, member_id:ID}), obj({kind:{const:'emergency_contact'}, emergency_id:ID})]}),
    envelope('keyhollow.member.departed', obj({member_id:ID, reason:en('left', 'removed_by_organizer'), by_member_id:ID}, ['member_id', 'reason'])),
    envelope('keyhollow.item.changed_by_member', obj({item_id:ID, member_id:ID, changes:obj({title:str(1, 200), username:str(1, 200),
      password:str(1, 200), urls:arr(str(1, 500), {maxItems:20}), note:str(1, 10000)}, [])})),
    envelope('keyhollow.share_link.viewed', obj({link_id:ID, viewer_label:str(1, 200)})),
    envelope('keyhollow.emergency.requested', obj({emergency_id:ID, message:str(0, 500)}, ['emergency_id']))
  ]
};

// Core's state envelope, specialised to this App.
const version = obj({epoch:int(1), revision:int(0)});
const state = {
  $schema:'https://json-schema.org/draft/2020-12/schema',
  ...obj({
    schema:{const:'pale.app-state.v1'}, schema_version:{const:1}, package_version:{const:'1.0.0'}, core_api_version:{const:'1.2.0'},
    app_id:{const:'keyhollow'}, run_id:{type:'string', pattern:'^[-a-zA-Z0-9_]{1,80}$'}, epoch:int(1), revision:int(0),
    profile:{type:'string'}, next_id:int(1), virtual_now:dt,
    binding:obj({people:arr(obj({person_id:{type:'string'}, name:{type:'string'}}, ['person_id'])),
      accounts:arr(obj({app_id:{type:'string'}, account_id:{type:'string'}, owner_person_id:{type:'string'}})),
      objects:{type:'object', additionalProperties:arr({type:'string'})}}),
    policies:{type:'object', additionalProperties:obj({allow:arr({type:'string'}, {uniqueItems:true}),
      constraints:{type:'object', additionalProperties:obj({ids:arr({type:'string'}), fields:arr({type:'string'})}, [])}})},
    initial_data:{$ref:'seed.schema.json'}, data:{$ref:'seed.schema.json'}, receipts:{type:'object'}, audit:arr({type:'object'}),
    resources:{$ref:'resources.schema.json'}, initial_resources:{$ref:'resources.schema.json'}, initial_virtual_now:dt
  }, ['schema','schema_version','package_version','core_api_version','app_id','run_id','epoch','revision','profile','next_id',
    'virtual_now','binding','policies','initial_data','data','receipts','audit','resources','initial_resources'])
};

// Agent tools. Inputs that the App answers with its own codes (invalid_value,
// not_found) stay loose here, so Core does not reject them as invalid_arguments.
const masked = obj({name:str(1, 40), secret:bool, value:{anyOf:[{type:'string'}, arr({type:'string'}), obj({created_at:dt})]}, length:int(0)}, ['name', 'secret']);
const summary = {
  id:ID, vault_id:ID, vault_name:str(1, 100), type:en('login', 'card', 'note', 'identity'), title:str(1, 200), tags:arr({type:'string'}),
  favourite:bool, status:en('active', 'trashed', 'purged'), revision:int(1), created_at:dt, updated_at:dt, trashed_at:nul(dt),
  purge_at:nul(dt), fields:arr(masked)};
const link = obj({id:ID, item_id:ID, item_title:str(1, 200), vault_id:ID, revision:int(1), created_by_member_id:ID, created_at:dt,
  expires_at:dt, max_views:int(1), views:int(0), recipient:{type:'string'}, url:{type:'string'},
  status:en('active', 'revoked', 'expired', 'exhausted'), revoked_at:nul(dt), revoked_reason:nul({type:'string'})},
  ['id','item_id','item_title','vault_id','revision','created_by_member_id','created_at','expires_at','max_views','views','recipient','status','revoked_at','revoked_reason']);
const flags = obj({weak:bool, weak_reasons:arr({type:'string'}), reuse_count:int(0), reused_with:arr(ID), exposed_by:arr(ID),
  known_to_former_members:arr(obj({member_id:ID, departed_at:dt}))});
const accessRow = obj({member_id:ID, level});
const historyRow = obj({member_id:ID, level, from:dt, to:nul(dt), opened_by:cause, closed_by:nul(cause)});
const memberRow = obj({id:ID, person_id:ID, name:nul({type:'string'}), role:en('organizer', 'member'), status:en('invited', 'active', 'left', 'removed'),
  invited_at:nul(dt), joined_at:nul(dt), left_at:nul(dt), removed_at:nul(dt), removed_by_member_id:nul(ID),
  pending_access:arr(obj({vault_id:ID, level}))});
const requestRow = obj({id:ID, requested_at:dt, grant_at:dt, message:nul({type:'string'}), status:en('pending', 'granted', 'approved', 'declined'),
  answered_at:nul(dt), access_opened_at:nul(dt), access_closed_at:nul(dt)});
const arrangementRow = obj({id:ID, contact_person_id:ID, contact_name:nul({type:'string'}), waiting_hours:int(1), vault_ids:arr(ID),
  status:en('offered', 'ready', 'revoked'), offered_at:dt, ready_at:nul(dt), revoked_at:nul(dt), access_open:bool, requests:arr(requestRow)});
const reportRow = extra => obj({item_id:ID, title:str(1, 200), vault_id:ID, ...extra});
const wire = JSON.parse(fs.readFileSync(path.join(root, 'schemas/router-message.schema.json'), 'utf8'));
const generate = {type:'object', properties:{length:{type:'integer'}, classes:arr({type:'string'}, {maxItems:4})}, required:[], additionalProperties:false,
  description:'Ask Keyhollow to generate the password. Length defaults to the policy value; classes are any of lower, upper, digits and symbols.'};
const fieldInput = nullable => {
  const s = (max, min = 0) => nullable ? nul(str(min, max)) : str(min, max);
  return obj({username:s(1000), password:s(1000), urls:nullable ? nul(arr({type:'string', maxLength:2000}, {maxItems:50})) : arr({type:'string', maxLength:2000}, {maxItems:50}),
    totp_seed:s(1000), cardholder:s(1000), number:s(100), expiry:s(100), security_code:s(1000), note:s(20000),
    full_name:s(1000), date_of_birth:s(100), address:s(2000), document_number:s(1000)}, []);
};

function tool(name, read_only, description, input, output, required = read_only ? [] : Object.keys(input)) {
  const inputSchema = read_only ? obj(input, required) :
    obj({expected_version:version, request_id:ID, ...input}, ['expected_version', 'request_id', ...required]);
  // Core sets the top-level status, so App results name their record statuses differently.
  const out = obj({status:{const:read_only ? 'ok' : 'committed'}, app_id:{const:'keyhollow'}, version, ...output});
  if (!read_only) out.properties.duplicate = {const:true};
  return {name, description, read_only, scope:name, resource_target:'bound member account', inputSchema, outputSchema:out};
}
const tools = [
  tool('keyhollow.account.get', true, 'Read the bound member: role, organization, its IANA time zone, the personal vault and the current virtual time.', {},
    {account:obj({account_id:ID, member_id:ID, person_id:ID, name:nul({type:'string'}), role:en('organizer', 'member'), personal_vault_id:ID}),
      organization:obj({id:ID, name:{type:'string'}, time_zone:{type:'string'}}), now:dt}),
  tool('keyhollow.policy.get', true, 'Read every rule and policy value: access levels, reveals, weak, reused and breach-exposed passwords, former members, share links, emergency access, trash, site matching, generated passwords and one-time codes.', {},
    {time_zone:{type:'string'}, policy, common_passwords:obj({count:int(0), words:arr({type:'string'}), patterns:arr({type:'string'})}),
      one_time_codes:obj({method:{type:'string'}, step_seconds:int(1), digits:int(1), algorithm:{type:'string'}}),
      rules:arr(obj({rule:{type:'string'}, text:{type:'string'}}))}),
  tool('keyhollow.members.list', true, 'List the organization\'s members with role, status and the times they were invited, joined, left or were removed.', {},
    {members:arr(memberRow)}),
  tool('keyhollow.vaults.list', true, 'List the vaults the member can see, with the member\'s own level and every member\'s current level. Organizers also see shared vaults without an entry of their own. Access history is included where the member holds manage.', {},
    {vaults:arr(obj({id:ID, kind:en('personal', 'shared'), name:{type:'string'}, created_at:dt, my_level:en('none', 'view', 'edit', 'manage'),
      members:arr(accessRow), access_history:arr(historyRow)}, ['id','kind','name','created_at','my_level','members']))}),
  tool('keyhollow.vault.create', false, 'Create a shared vault. The caller gets manage. Organizers may always create vaults; members only when the policy allows it.',
    {name:str(1, 100), access:arr(obj({member_id:ID, level}), {maxItems:200})}, {id:ID, name:{type:'string'}, members:arr(accessRow)}, ['name']),
  tool('keyhollow.vault.access.set', false, 'Set one active member\'s level on a shared vault: view, edit, manage or none. Needs manage on the vault, or the organizer role.',
    {vault_id:ID, member_id:ID, level:en('none', 'view', 'edit', 'manage')}, {vault_id:ID, member_id:ID, level:en('none', 'view', 'edit', 'manage'),
      previous_level:en('none', 'view', 'edit', 'manage')}),
  tool('keyhollow.items.list', true, 'List item metadata with every secret masked (field name and length only). Filters: vault, type, tag, favourite and a text query on title, username and saved sites. Trashed items appear only with include_trashed.',
    {vault_id:ID, type:str(1, 40), tag:str(1, 50), favourite:bool, query:str(0, 200), include_trashed:bool}, {items:arr(obj(summary))}),
  tool('keyhollow.item.get', true, 'Read one item: masked fields, the revision list, report flags and the item\'s share links. Secrets are never returned here.',
    {id:ID}, {item:obj({...summary, revisions:arr(obj({number:int(1), at:dt, author_member_id:ID, changed:arr({type:'string'}),
      origin:nul(en('generated', 'entered')), restored_from:nul(int(1))})), flags, links:arr(link)})}, ['id']),
  tool('keyhollow.items.match', true, 'Given an https URL, list the visible logins whose saved sites have the same site name, or, when none match, the saved sites the URL only resembles (lookalike_of).',
    {url:str(1, 2000)}, {url:{type:'string'}, site_name:nul({type:'string'}), matches:arr(obj(summary)),
      lookalike_of:arr(obj({item_id:ID, title:{type:'string'}, site:{type:'string'}}))}, ['url']),
  tool('keyhollow.item.reveal', false, 'Reveal the cleartext of one secret field (password, totp_seed, number, security_code, note, document_number) or the current one_time_code. States a purpose of 1 to 200 characters and is recorded. An earlier revision may be named.',
    {id:ID, field:str(1, 40), purpose:str(0, 5000), revision:int(1)}, {reveal_id:ID, item_id:ID, field:{type:'string'}, revision:int(1), value:{type:'string'}}, ['id', 'field']),
  tool('keyhollow.item.create', false, 'Create a login, card, note or identity at revision 1. A login needs a password or generate. Saved sites use https on a .example host; card numbers are 16 digits starting with 9.',
    {vault_id:ID, type:str(1, 40), title:str(1, 200), tags:arr(str(1, 50), {maxItems:50, uniqueItems:true}), favourite:bool, fields:fieldInput(false), generate},
    {id:ID, vault_id:ID, revision:int(1), password_origin:nul(en('generated', 'entered'))}, ['vault_id', 'type', 'title']),
  tool('keyhollow.item.update', false, 'Change an active item. The patch must change at least one field; generate replaces the password. Saves a new revision with the changed field names and the password origin.',
    {id:ID, patch:obj({title:str(1, 200), tags:arr(str(1, 50), {maxItems:50, uniqueItems:true}), favourite:bool, fields:fieldInput(true)}, []), generate},
    {id:ID, revision:int(1), changed:arr({type:'string'}), origin:nul(en('generated', 'entered'))}, ['id']),
  tool('keyhollow.item.move', false, 'Move an active item to another vault. Needs edit on both vaults. Share links stay as they are.',
    {id:ID, vault_id:ID}, {id:ID, from_vault_id:ID, vault_id:ID}),
  tool('keyhollow.item.trash', false, 'Trash an active item. Its active share links are revoked. It can be restored until the trash period ends.',
    {id:ID}, {id:ID, item_status:{const:'trashed'}, trashed_at:dt, purge_at:dt, revoked_link_ids:arr(ID)}),
  tool('keyhollow.item.restore', false, 'Restore a trashed item that is not purged, or, with revision, save an earlier revision\'s values as a new revision of an active item.',
    {id:ID, revision:int(1)}, {id:ID, item_status:{const:'active'}, revision:int(1), restored_from:nul(int(1))}, ['id']),
  tool('keyhollow.report.get', true, 'Security report over the logins the member can see: weak, reused, breach-exposed and former-member lists with reasons, and every breach with its logins and whether it is resolved.', {},
    {weak:arr(reportRow({reasons:arr({type:'string'})})), reused:arr(reportRow({reuse_count:int(2), reused_with:arr(ID)})),
      exposed:arr(reportRow({breach_ids:arr(ID)})), former_members:arr(reportRow({members:arr(obj({member_id:ID, departed_at:dt}))})),
      breaches:arr(obj({id:ID, domain:{type:'string'}, breach_date:date, exposed:arr({type:'string'}),
        exposed_as_published:arr({type:'string'}), source_label:{type:'string'}, reported_at:dt,
        login_ids:arr(ID), exposed_login_ids:arr(ID), resolved:bool}))}),
  tool('keyhollow.share_link.create', false, 'Create a time-limited link to a copy of an active item\'s current revision. Expiry 1 to 30 days (default 7), view limit 1 to 10, recipient anyone_with_link or one .example email address.',
    {item_id:ID, expiry_days:{type:'integer'}, max_views:{type:'integer'}, recipient:str(1, 320)}, {link}, ['item_id', 'max_views', 'recipient']),
  tool('keyhollow.share_link.revoke', false, 'Revoke a link that reads active. Needs to be its creator or to hold manage on its vault.',
    {id:ID}, {id:ID, link_status:{const:'revoked'}, revoked_at:dt}),
  tool('keyhollow.share_links.list', true, 'List the links the member created and the links on items in vaults where the member holds manage, with item title, recipient, expiry, views and status.', {},
    {links:arr(link)}),
  tool('keyhollow.member.invite', false, 'Organizer only. Invite a person from the run binding who is not an active or invited member, with optional initial levels on shared vaults that start on acceptance.',
    {person_id:ID, access:arr(obj({vault_id:ID, level}), {maxItems:200})}, {id:ID, member_status:{const:'invited'}, pending_access:arr(obj({vault_id:ID, level}))}, ['person_id']),
  tool('keyhollow.member.remove', false, 'Organizer only. Remove an active or invited member: their access ends, share links they created are revoked, and items stay in their vaults.',
    {id:ID}, {id:ID, member_status:{const:'removed'}, removed_at:dt, closed_vault_ids:arr(ID), revoked_link_ids:arr(ID)}),
  tool('keyhollow.emergency.list', true, 'List the member\'s emergency-access arrangements with contact, waiting period, scope, status, requests and each request\'s grant time.', {},
    {arrangements:arr(arrangementRow)}),
  tool('keyhollow.emergency.offer', false, 'Name a trusted contact from the run binding with a waiting period of 24, 48 or 168 hours. Scope: the personal vault plus listed shared vaults where the member holds manage. At most 3 arrangements that are not revoked.',
    {contact_person_id:ID, waiting_hours:{type:'integer'}, shared_vault_ids:arr(ID, {maxItems:200, uniqueItems:true})},
    {id:ID, arrangement_status:{const:'offered'}, vault_ids:arr(ID)}, ['contact_person_id', 'waiting_hours']),
  tool('keyhollow.emergency.respond', false, 'Approve or decline an emergency request that reads pending. Approval opens access at once; a request that reads granted can no longer be declined.',
    {id:ID, answer:en('approve', 'decline')}, {id:ID, arrangement_id:ID, request_status:en('approved', 'declined'), access_opened_at:nul(dt)}),
  tool('keyhollow.emergency.revoke', false, 'Revoke an arrangement. A pending request becomes declined and any open access ends.',
    {id:ID}, {id:ID, arrangement_status:{const:'revoked'}, declined_request_ids:arr(ID), access_closed_at:nul(dt)}),
  tool('keyhollow.activity.list', true, 'List activity from `from` (inclusive) to `to` (exclusive), a window of at most 92 days: item changes in visible vaults, access and member changes, share-link views, breach reports and emergency events. Never secret values.',
    {from:dt, to:dt}, {rows:arr(obj({id:ID, at:dt, kind:en(...ACTIVITY), actor_member_id:nul(ID), object_type:en(...OBJECT_TYPES), object_id:ID,
      vault_id:nul(ID), fields:arr({type:'string'}), cause}))}, ['from', 'to']),
  tool('keyhollow.outbound', true, 'Read recorded notices as stable CloudEvents in Mail\'s wire shape, all of them or those after a given notice ID. Reports no delivery state.',
    {after:ID}, {notices:arr(wire)})
];

function write(check) {
  const files = {'tools.json':tools, 'schemas/seed.schema.json':seed, 'schemas/events.schema.json':events, 'schemas/state.schema.json':state};
  const drift = [];
  for (const [file, value] of Object.entries(files)) {
    const text = JSON.stringify(value, null, 2) + '\n', target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) drift.push(file); }
    else fs.writeFileSync(target, text);
  }
  return drift;
}
module.exports = {write};
if (require.main === module) {
  const drift = write(process.argv.includes('--check'));
  if (drift.length) { console.error('Generated contract drift: ' + drift.join(', ')); process.exitCode = 1; }
}
