'use strict';
// Real public records and the household's private exposure facts.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, dt, date, int, bool} = c;
const {PLAN_IDS, SOURCES} = require('../../src/areas/reference.cjs');

const source = en(...SOURCES);
const text = str(0, 20000);
// Every field of Have I Been Pwned's breach model, in snake case.
const breach = obj({id:str(1, 200), source_id:source, name:str(1, 200), title:str(1, 200), domain:str(0, 253), breach_date:date, added_date:dt,
  modified_date:dt, pwn_count:int(0), description:text, logo_path:str(1, 500), attribution:nul(str(0, 500)), disclosure_url:nul(str(0, 500)),
  data_classes:arr(str(1, 100), {maxItems:100}), is_verified:bool, is_fabricated:bool, is_sensitive:bool, is_retired:bool, is_spam_list:bool,
  is_malware:bool, is_subscription_free:bool, is_stealer_log:bool});
const site = obj({id:str(1, 100), source_id:source, name:str(1, 200), category:str(1, 100), local:bool, domain:str(1, 253), login_url:str(1, 2000),
  other_domains:arr(str(1, 253), {maxItems:50})});
const group = obj({id:str(1, 100), source_id:source, type:int(0, 255), domains:arr(str(1, 253), {minItems:1, maxItems:200, uniqueItems:true})});
// Every field of a 2fa.directory TOTP entry, in snake case; lists a source entry leaves out are empty.
const twoFactor = obj({id:str(1, 200), source_id:source, name:str(1, 200), domain:str(1, 253), additional_domains:arr(str(1, 253), {maxItems:200}),
  url:nul(str(1, 2000)), tfa:arr(str(1, 50), {maxItems:20}), custom_software:arr(str(1, 200), {maxItems:20}), custom_hardware:arr(str(1, 200), {maxItems:20}),
  documentation:nul(str(1, 2000)), recovery:nul(str(1, 2000)), notes:nul(str(1, 2000)), img:nul(str(1, 200)), regions:arr(str(1, 20), {maxItems:300}),
  keywords:arr(str(1, 100), {maxItems:20})});
// A plan's price and the features its card on the pricing page lists, as published.
const plan = obj({id:en(...PLAN_IDS), source_id:source, name:str(1, 100), annual_price_cents:int(0), price_basis:en('flat', 'per_user'),
  users_included:nul(int(1)), max_users:nul(int(1)), trial_days:nul(int(0)), features:arr(str(1, 200), {maxItems:30})});
const seed = {
  reference:obj({sites:arr(site, {maxItems:1000}), breaches:arr(breach, {maxItems:2000}), equivalent_domains:arr(group, {maxItems:200}),
    two_factor_directory:arr(twoFactor, {maxItems:3000}), plans:arr(plan, {maxItems:10})}),
  exposure:obj({breached_accounts:arr(obj({account:str(1, 256), breach_ids:arr(str(1, 200), {minItems:1, uniqueItems:true})}), {maxItems:1000}),
    password_exposures:arr(obj({sha1:{type:'string', pattern:'^[0-9A-F]{40}$'}, count:int(1)}), {maxItems:10000})})
};
module.exports = {seed, tools:[], events:[], breach};
