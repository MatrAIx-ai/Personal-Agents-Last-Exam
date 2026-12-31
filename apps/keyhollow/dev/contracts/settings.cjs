'use strict';
// Appearance, Session timeout and Domain rules.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, any, int, bool, tool} = c;
const {LANGUAGES, THEMES, TIMEOUTS} = require('../../src/areas/settings.cjs');
const {MATCHES} = require('../../src/domains.cjs');

const preferences = obj({theme:en(...THEMES), language:en('default', ...LANGUAGES), website_icons:bool, quick_copy:bool, default_uri_match:en(...MATCHES),
  session_timeout:obj({timeout:en(...TIMEOUTS), custom:nul(obj({hours:int(0, 9999), minutes:int(0, 59)})), action:en('lock', 'logout')})});
const domainRules = obj({custom:arr(arr(str(1, 253), {minItems:1, maxItems:200, uniqueItems:true}), {maxItems:200}),
  excluded_global:arr(int(0, 255), {uniqueItems:true})});
const seed = {preferences, domain_rules:domainRules};

const rulesView = obj({custom:arr(arr(any)), global:arr(obj({type:int(0), name:any, domains:arr(any), excluded:bool}))});
const tools = [
  tool('keyhollow.preferences.get', true, 'Read Appearance (theme, language, website icons, quick copy), the Session timeout tab (timeout and timeout action) and the default URI match detection.',
    {}, {preferences}),
  tool('keyhollow.preferences.set', false, 'Change one or more of those preferences; each saves at once, as on the page. A custom timeout takes hours and minutes.',
    {theme:any, language:any, website_icons:bool, quick_copy:bool, default_uri_match:any,
      session_timeout:obj({timeout:any, custom:nul(obj({hours:{type:'integer'}, minutes:{type:'integer'}})), action:any}, [])}, {preferences}),
  tool('keyhollow.domain_rules.get', true, 'Read Domain rules: the custom equivalent domain groups and Bitwarden\'s global groups with whether each is excluded.',
    {}, {domain_rules:rulesView}),
  tool('keyhollow.domain_rules.set', false, 'Save Domain rules: the full list of custom groups (each a list of base domains) and the excluded global groups by type number. Either part may be left out to keep it.',
    {custom:arr(arr(any, {maxItems:200}), {maxItems:200}), excluded_global:arr({type:'integer'}, {maxItems:100})}, {domain_rules:rulesView, ...c.message})
];
module.exports = {seed:{}, accountSeed:seed, tools, events:[]};
