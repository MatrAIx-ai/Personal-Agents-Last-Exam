'use strict';
// Settings that change at once without a confirmation: Appearance, the Session
// timeout tab, and Domain rules.
const {fail, copy} = require('../domain-utils.cjs');
const domains = require('../domains.cjs');
const {binding} = require('../core/policies.cjs');

// The Language select's 63 locales (apps/web/src/translation-constants.ts), after "Default".
const LANGUAGES = ['en','af','ar','az','be','bg','bn','bs','ca','cs','cy','da','de','el','en-GB','en-IN','eo','es','et','eu','fa','fi','fil','fr',
  'gl','he','hi','hr','hu','id','it','ja','ka','km','kn','ko','lv','ml','mr','my','nb','ne','nl','nn','or','pl','pt-PT','pt-BR','ro','ru','si',
  'sk','sl','sr','sv','ta','te','th','tr','uk','vi','zh-CN','zh-TW'];
const THEMES = ['light', 'dark', 'system'];
// The Timeout options the web vault offers: minutes, "On browser refresh" and "Custom".
const TIMEOUTS = ['1', '5', '15', '30', '60', '240', 'on_restart', 'custom'];

function checkTimeout(t) {
  if (!TIMEOUTS.includes(t.timeout)) fail('invalid_value', 'Timeout is one of ' + TIMEOUTS.join(', ') + '.');
  if (!['lock', 'logout'].includes(t.action)) fail('invalid_value', 'Timeout action is lock or logout.');
  if (t.timeout !== 'custom') { if (t.custom !== null) fail('invalid_value', 'Hours and minutes apply only to a custom timeout.'); return; }
  const {hours, minutes} = t.custom || {};
  if (!Number.isInteger(hours) || hours < 0) fail('invalid_value', 'Input value must be at least 0.');
  if (!Number.isInteger(minutes) || minutes > 59) fail('invalid_value', 'Input value must not exceed 59.');
  if (minutes < (hours === 0 ? 1 : 0)) fail('invalid_value', `Input value must be at least ${hours === 0 ? 1 : 0}.`);
}
// Session timeout policies spare owners only. A custom maximum caps the timeout at its
// minutes, the strictest one winning, and a set action fixes the timeout action.
function checkTimeoutPolicy(data, next, given) {
  const rules = binding(data, 9).map(p => p.data), caps = rules.filter(r => r.type === 'custom').map(r => r.minutes);
  const action = rules.find(r => r.action)?.action;
  if (action) {
    if (given.action !== undefined && given.action !== action) fail('invalid_value', 'This setting is managed by your organization.');
    next.action = action;
  }
  if (!caps.length) return;
  const max = Math.min(...caps), t = next.timeout;
  // "On browser refresh" is not offered under a maximum, as the page removes it.
  const minutes = t === 'custom' ? next.custom.hours * 60 + next.custom.minutes : t === 'on_restart' ? Infinity : Number(t);
  if (minutes <= max) return;
  fail('invalid_value', given.timeout !== undefined || given.custom !== undefined
    ? `Maximum timeout cannot exceed ${Math.floor(max / 60)} hour(s) and ${max % 60} minute(s)` : 'Your vault timeout exceeds the restrictions set by your organization.');
}
function rulesView(data) {
  return {custom:copy(data.domain_rules.custom), global:data.reference.equivalent_domains.map(g => ({type:g.type, name:g.id, domains:[...g.domains],
    excluded:data.domain_rules.excluded_global.includes(g.type)}))};
}

const READS = {
  'keyhollow.preferences.get'(ctx, data) {
    return {preferences:copy(data.preferences)};
  },
  'keyhollow.domain_rules.get'(ctx, data) {
    return {domain_rules:rulesView(data)};
  }
};

const WRITES = {
  'keyhollow.preferences.set'(ctx, data, args) {
    const next = copy(data.preferences);
    const keys = ['theme', 'language', 'website_icons', 'quick_copy', 'default_uri_match', 'session_timeout'].filter(k => args[k] !== undefined);
    if (!keys.length) fail('invalid_value', 'Give at least one preference to change.');
    for (const key of keys) next[key] = key === 'session_timeout' ? {...next.session_timeout, ...args.session_timeout} : args[key];
    if (!THEMES.includes(next.theme)) fail('invalid_value', 'Theme is light, dark or system.');
    if (next.language !== 'default' && !LANGUAGES.includes(next.language)) fail('invalid_value', 'Unknown language ' + next.language + '.');
    if (!domains.MATCHES.includes(next.default_uri_match)) fail('invalid_value', 'Default match detection is one of ' + domains.MATCHES.join(', ') + '.');
    if (next.session_timeout.timeout !== 'custom' && args.session_timeout?.custom === undefined) next.session_timeout.custom = null;
    checkTimeout(next.session_timeout);
    if (args.session_timeout !== undefined) checkTimeoutPolicy(data, next.session_timeout, args.session_timeout);
    data.preferences = next;
    return {preferences:copy(next)};
  },
  'keyhollow.domain_rules.set'(ctx, data, args) {
    // As on the page, each rule's domains are trimmed and empty rules are dropped; the
    // web vault does not check the domain format, so neither does the App.
    const custom = (args.custom ?? data.domain_rules.custom).map(rule => [...new Set(rule.map(d => String(d).trim().toLowerCase()).filter(Boolean))])
      .filter(rule => rule.length);
    const types = data.reference.equivalent_domains.map(g => g.type), excluded = args.excluded_global ?? data.domain_rules.excluded_global;
    for (const t of excluded) if (!types.includes(t)) fail('not_found', 'Global equivalent domain group ' + t + ' does not exist.');
    data.domain_rules = {custom, excluded_global:[...new Set(excluded)].sort((a, b) => a - b)};
    return {domain_rules:rulesView(data), message:'Domains saved'};
  }
};
function validate(data, bad, {checked}) {
  const p = data.preferences;
  if (p.language !== 'default' && !LANGUAGES.includes(p.language)) bad('Unknown language ' + p.language + '.');
  checked(() => checkTimeout(p.session_timeout), 'Session timeout');
  const types = data.reference.equivalent_domains.map(g => g.type);
  if (data.domain_rules.excluded_global.some(t => !types.includes(t))) bad('Domain rules exclude a global group that is not in the reference records.');
  if (data.domain_rules.custom.some(rule => rule.some(d => d !== d.trim().toLowerCase() || !d))) bad('Custom equivalent domains are trimmed, lower-case and not empty.');
}
module.exports = {READS, WRITES, LANGUAGES, THEMES, TIMEOUTS, validate};
