'use strict';
// Reports: the vault health reports, Data breach, member access, and the event that
// adds a new Have I Been Pwned breach.
const c = require('./common.cjs');
const {obj, arr, nul, en, any, int, bool, tool} = c;
const {KINDS, VAULT_KINDS} = require('../../src/areas/reports.cjs');
const {HIBP_FIELDS, snake} = require('../../src/areas/reference.cjs');
const {breach} = require('./reference.cjs');

const banner = obj({variant:en('success', 'danger'), title:any, text:any});
// A column a report does not show is null in its rows.
const row = obj({item_id:any, name:any, subtitle:nul(any), organization_id:nul(any), vault_name:nul(any), has_attachments:bool, reprompt:bool,
  can_open:bool, times_exposed:nul(int(1)), times_reused:nul(int(2)),
  weakness:nul(obj({score:int(0, 2), label:en('Very Weak', 'Weak'), variant:en('danger', 'warning')})), instructions_url:nul(any)});
const vaultReport = obj({kind:en(...VAULT_KINDS), title:any, organization_id:nul(any), banner,
  owner_filter:nul(arr(obj({id:any, label:any, count:int(1)}), {minItems:3})), rows:arr(row), count:int(0)});
const breachReport = obj({kind:{const:'data_breach'}, title:any, organization_id:{type:'null'}, email:any, banner, breaches:arr(breach), count:int(0)});
const member = obj({member_id:any, name:any, email:any, groups:int(0), shared_folders:int(0), items:int(0)});
const exportRow = obj({email:any, name:any, two_step_login:en('On', 'Off'), account_recovery:en('On', 'Off'), group:any, shared_folder:any,
  permission:any, total_items:any});

const tools = [
  tool('keyhollow.report.get', true, 'Run one report from Reports, or from an organization\'s Reporting with organization_id. kind is ' + KINDS.join(', ') + '. ' +
    'The five vault reports check logins outside the trash, archived ones included, and need Premium; for an organization they read all of its items and need a paid plan and the "Access reports" right. ' +
    'Personal reports skip items the user cannot edit, and every report but Unsecure websites skips items whose password the user may not see. ' +
    'Rows carry no secrets: the name, username, vault, and the report\'s own column (times exposed, times reused, the weakness label with its zxcvbn score, or the two-step setup instructions link). ' +
    'Rows come in name order, except Exposed passwords (most exposed first) and Weak passwords ("Very Weak" first). A re-prompt item opens only with the master password. ' +
    'data_breach is free: it checks one email address (the account email when none is given) and returns each Have I Been Pwned breach that holds it, with every published field.',
    {kind:en(...KINDS), organization_id:any, email:any}, {report:{oneOf:[vaultReport, breachReport]}}, ['kind']),
  tool('keyhollow.member_access.report', true, 'The Member access report of an Enterprise organization (Owners, Admins and Custom members with "Access reports"). ' +
    'Each member, sorted by email, with the number of groups that give them a shared folder, the shared folders they reach directly or through a group, and the items in those folders; ' +
    'export_rows are the rows of the report\'s CSV export, one per member, shared folder and access path.',
    {organization_id:any}, {organization_id:any, members:arr(member), export_rows:arr(exportRow)}, ['organization_id'])
];
// The breach exactly as Have I Been Pwned's API publishes it, field names included.
const published = obj(Object.fromEntries(HIBP_FIELDS.map(k => [k, breach.properties[snake(k)]])));
const events = [c.envelope('keyhollow.breach.reported', obj({breach:published, accounts:arr(c.email, {maxItems:100})}))];
module.exports = {seed:{}, tools, events};
