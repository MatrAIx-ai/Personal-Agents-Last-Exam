'use strict';
// Builds seed records from the saved public sources, keeping every published field.
// scripts/minimal-fixture.cjs and scripts/dataset-sources.cjs share these builders, so
// the smoke fixture and the evaluation datasets hold the same records in the same form.
// Each builder takes the source as it was saved; none reads the network.
const {GLOBAL_TYPES} = require('../src/domains.cjs');
const {breachRecord} = require('../src/areas/reference.cjs');

// The two collections of sites and their source IDs. The first holds sites a Philadelphia
// household signs in to; the second adds sites used across the United States, most of
// them national services, so that many households need not keep the same ones.
const SITE_SOURCES = {'sites/sites.json':'sites-philadelphia', 'sites/sites-2.json':'sites-united-states'};

// A site as the file it was read from lists it, named by that file's collection. The
// check log stays in the raw folder.
function site(s, file = 'sites/sites.json') {
  if (!SITE_SOURCES[file]) throw Error('No site collection is read from ' + file + '.');
  return {id:s.id, source_id:SITE_SOURCES[file], name:s.name, category:s.category, local:s.local,
    domain:s.domain, login_url:s.login_url, other_domains:s.other_domains};
}

// A Have I Been Pwned breach, every field in the order its API publishes them.
const breach = published => breachRecord(published);

// A 2fa.directory TOTP entry: [name, entry] as totp.json lists it. Lists the entry leaves out are empty.
const twoFactor = ([name, e]) => ({id:name, source_id:'2fa-directory', name, domain:e.domain, additional_domains:e['additional-domains'] || [],
  url:e.url ?? null, tfa:e.tfa, custom_software:e['custom-software'] || [], custom_hardware:e['custom-hardware'] || [],
  documentation:e.documentation ?? null, recovery:e.recovery ?? null, notes:e.notes ?? null, img:e.img ?? null, regions:e.regions || [],
  keywords:e.keywords || []});

// Bitwarden's global equivalent domains, read from StaticStore.cs as saved, in its order.
function equivalentDomains(staticStore) {
  return [...staticStore.matchAll(/GlobalEquivalentDomainsType\.(\w+), new List<string> \{([^}]*)\}/g)].map(([, name, list]) => {
    const type = Number(Object.keys(GLOBAL_TYPES).find(k => GLOBAL_TYPES[k] === name));
    return {id:name, source_id:'bitwarden-server', type, domains:[...list.matchAll(/"([^"]+)"/g)].map(m => m[1])};
  });
}

// The visible text of a saved page, one line per text node.
function pageLines(html) {
  const entities = {amp:'&', lt:'<', gt:'>', quot:'"', apos:'\'', nbsp:' '};
  return html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, '\n')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      : entities[e.toLowerCase()] ?? m)
    // The check marks on a card are icon-font glyphs in the private use area, so they are dropped.
    .split('\n').map(l => l.replace(/[\u200B-\u200D\u2060\uFEFF\uE000-\uF8FF]/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
}
// The lines after `start` up to, not including, the first line in `stops`.
function section(lines, start, stops, from = 0) {
  const i = lines.indexOf(start, from);
  if (i < 0) throw Error('The pricing page has no line "' + start + '".');
  const end = lines.findIndex((l, j) => j > i && stops.includes(l));
  return lines.slice(i + 1, end < 0 ? undefined : end);
}
const cents = text => { const m = /^\$?([\d,]+(?:\.\d{2})?)$/.exec(text); if (!m) throw Error('Not a price: ' + text); return Math.round(Number(m[1].replace(/,/g, '')) * 100); };
// The price that follows a plan's name: "$", amount, unit, and for annual plans "Billed annually at", total.
function price(lines, name, from) {
  const i = lines.indexOf(name, from);
  if (lines[i + 1] !== '$' && lines[i + 2] !== '$') throw Error('No price after ' + name + ' on the pricing page.');
  const at = lines[i + 1] === '$' ? i + 2 : i + 3, annual = lines.indexOf('Billed annually at', at);
  return {monthly:cents(lines[at]), unit:lines[at + 1], annual:annual > 0 && annual < at + 5 ? cents(lines[annual + 1]) : null, line:at};
}

// Bitwarden's plans as the two saved pricing pages publish them: the price and the
// list of features on each plan's card. Free has no card list; the page's list of
// core features included in every account stands for it. The page gives no trial
// length or seat counts beyond "Up to 6 users", so those come from the web vault's
// plan table (users_included, max_users and the 7-day trials of the paid
// organization plans), as the smoke fixture has always held them.
function plans(personalHtml, businessHtml) {
  const p = pageLines(personalHtml), b = pageLines(businessHtml);
  const premium = price(p, 'Premium', p.indexOf('Choose the plan that fits your needs')), families = price(p, 'Families', premium.line);
  const teams = price(b, 'Teams', b.indexOf('Get powerful, trusted password security now. Pick your plan.')), enterprise = price(b, 'Enterprise', teams.line);
  if (!/per month \/ per user/.test(teams.unit) || !/per month \/ per user/.test(enterprise.unit)) throw Error('Teams and Enterprise are priced per user.');
  const premiumFeatures = [...section(p, 'Enjoy premium features', ['Families'], premium.line)];
  const familiesFeatures = section(p, 'Secure your family logins', ['Pricing shown in USD and based on an annual subscription. Taxes not included.'], families.line);
  const teamsFeatures = section(b, 'Basic business features', ['Enterprise'], teams.line).map(l => l.replace(/, plus:$/, ''));
  const enterpriseFeatures = section(b, 'Maximum protection', ['Request a quote'], enterprise.line).filter(l => l !== 'new')
    .map(l => l.replace(/, plus enterprise-level capabilities like:$/, ''));
  const core = section(p, 'Core features included in every Bitwarden account:', ['Compare individual plans and features'])
    .filter(l => !['Security and protection', 'Credential Management', 'Access and Sharing'].includes(l));
  const plan = (id, name, annual, basis, users, max, trial, features) => ({id, source_id:'bitwarden-pricing', name, annual_price_cents:annual,
    price_basis:basis, users_included:users, max_users:max, trial_days:trial, features});
  return [plan('free', 'Free', 0, 'flat', 2, 2, null, core), plan('premium', 'Premium', premium.annual, 'flat', 1, 1, null, premiumFeatures),
    plan('families', 'Families', families.annual, 'flat', 6, 6, 7, familiesFeatures),
    plan('teams', 'Teams', teams.monthly * 12, 'per_user', null, null, 7, teamsFeatures),
    plan('enterprise', 'Enterprise', enterprise.monthly * 12, 'per_user', null, null, 7, enterpriseFeatures)];
}
module.exports = {SITE_SOURCES, site, breach, twoFactor, equivalentDomains, plans, pageLines};
