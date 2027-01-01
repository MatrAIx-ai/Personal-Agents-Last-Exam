'use strict';
// Agent tools. Each area module owns its handlers; this file only dispatches.
// Every write takes expected_version and request_id, which Core checks first.
//
// A tool acts for one account of the seed, as the web vault acts for the signed-in user:
// the account of the session, which keeps naming the last account that signed in after it
// logs out or locks. The tools that start from an address or a link act for the account
// that address or link names: a log in, a hint request, "Log in with device" and opening
// a Send link.
const {fail} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const AREAS = require('./areas/index.cjs');
const {sweep} = require('./core/cleanup.cjs');
const accounts = require('./accounts.cjs');

const READS = Object.assign({}, ...AREAS.map(a => a.READS || {}));
const WRITES = Object.assign({}, ...AREAS.map(a => a.WRITES || {}));

const byEmail = (seed, args) => typeof args.email === 'string' ? accounts.accountByEmail(seed, args.email)?.account_id : null;
const SEND_LINK = /\/#\/send\/([^/]+)\//;
const ACCOUNT_OF = {
  'keyhollow.session.login':byEmail, 'keyhollow.session.login_with_device':byEmail, 'keyhollow.session.request_hint':byEmail,
  'keyhollow.send.access':(seed, args) => {
    const access = SEND_LINK.exec(String(args.url ?? ''))?.[1];
    return access ? seed.accounts.find(a => a.sends.some(s => s.access_id === access))?.account_id : null;
  }
};
// Tools that start outside any signed-in account, so a deleted session account does not stop them.
const OUTSIDE_ACCOUNT = new Set(['keyhollow.session.login', 'keyhollow.session.login_with_device', 'keyhollow.session.request_hint',
  'keyhollow.send.access', 'keyhollow.signup.start', 'keyhollow.signup.finish']);

// A script that replays a story stands for a person's other devices by naming their account
// in ctx.acting_account_id. Core never sets that field, so an agent cannot.
const actingAccount = (ctx, seed, name, args) => ctx.acting_account_id ?? ACCOUNT_OF[name]?.(seed, args) ?? seed.session.account_id;

function handleTool(ctx, data, name, args) {
  if (READS[name]) {
    const copy = sweep(structuredClone(data), ctx.virtual_now);
    return {data, result:accounts.peek(copy, actingAccount(ctx, copy, name, args), view => READS[name](ctx, view, args))};
  }
  if (!WRITES[name]) fail('unknown_tool', 'Unknown Keyhollow operation.');
  sweep(data, ctx.virtual_now);
  const result = accounts.run(data, actingAccount(ctx, data, name, args), view => {
    if (view.account.deleted_at && !OUTSIDE_ACCOUNT.has(name)) fail('not_allowed_for_status', 'This account has been deleted.');
    return WRITES[name](ctx, view, args);
  });
  // Identifiers only: never a value, a password, a code or a file.
  log(ctx, name, {object_id:args.id ?? args.organization_id ?? null, ...(args.field ? {field:args.field} : {}),
    ...(result.item?.id ? {result_id:result.item.id} : {})});
  return {data, result};
}
module.exports = {handleTool, READS, WRITES};
