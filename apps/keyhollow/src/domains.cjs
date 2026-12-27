'use strict';
// Base domains, URI match detection and equivalent domains, following the web
// vault's LoginUriView.matchesUri and its Utils.getDomain and getHost helpers.
const {binding} = require('./core/policies.cjs');

// A documented subset of the Public Suffix List, ICANN section only, which is also
// how keyhollow-sources/sites/sites.json computed its `domain` field. Any last label
// counts as a suffix (the list's default rule), so single-label TLDs need no entry:
// every suffix in sites.json (com, org, gov, edu, net, me, io, tv, us, app, so and
// barclays) is covered that way. The table holds multi-label suffixes: those in
// Bitwarden's global equivalent domains, common country suffixes, and the US state
// suffixes. A name missing here, such as com.be, falls back to its last label, so
// amazon.com.be has the base domain com.be, as with the full list.
const US_STATES = ['ak','al','ar','az','ca','co','ct','dc','de','fl','ga','hi','ia','id','il','in','ks','ky','la','ma','md','me','mi',
  'mn','mo','ms','mt','nc','nd','ne','nh','nj','nm','nv','ny','oh','ok','or','pa','ri','sc','sd','tn','tx','ut','va','vt','wa','wi','wv','wy'];
const MULTI_LABEL_SUFFIXES = new Set([
  'co.uk','org.uk','me.uk','ltd.uk','plc.uk','net.uk','ac.uk','gov.uk','nhs.uk','police.uk','sch.uk',
  'com.au','net.au','org.au','edu.au','gov.au','asn.au','id.au', 'co.nz','org.nz','net.nz','govt.nz','ac.nz','school.nz',
  'co.jp','ne.jp','or.jp','ac.jp','go.jp','ed.jp','gr.jp','lg.jp', 'com.br','net.br','org.br','gov.br','edu.br',
  'com.mx','org.mx','gob.mx','edu.mx','net.mx', 'co.in','net.in','org.in','firm.in','gen.in','ind.in','ac.in','edu.in','gov.in','res.in',
  'co.za','org.za','gov.za','ac.za','net.za', 'com.cn','net.cn','org.cn','gov.cn','edu.cn','ac.cn',
  'com.hk','org.hk','net.hk','edu.hk','gov.hk', 'com.tw','org.tw','net.tw','edu.tw','gov.tw',
  'com.sg','org.sg','net.sg','edu.sg','gov.sg', 'com.my','net.my','org.my','gov.my','edu.my',
  'co.kr','or.kr','ne.kr','go.kr','ac.kr','re.kr', 'co.id','or.id','ac.id','go.id','web.id',
  'co.il','org.il','net.il','ac.il','gov.il', 'co.th','or.th','ac.th','go.th','in.th',
  'com.tr','org.tr','net.tr','gov.tr','edu.tr', 'com.ar','org.ar','net.ar','gob.ar','edu.ar',
  'com.co','org.co','net.co','edu.co','gov.co', 'com.bo','com.bz','com.ec','com.gt','com.hn','com.mt','com.ni','com.pa','com.pe',
  'com.py','com.sv','com.uy','com.ve','co.ve','co.cr','com.do','com.am','com.ge','com.ua','com.ph','com.pk','com.ng','com.eg',
  'com.sa','com.vn','co.ke',
  ...US_STATES.map(s => s + '.us')]);

// The web vault adds http:// to a saved URI that has no scheme but looks like a host.
function parseUri(uri) {
  if (typeof uri !== 'string' || !uri.trim()) return null;
  const text = uri.trim();
  try { return new URL(text); } catch { /* fall through */ }
  if (!text.includes('://') && text.includes('.')) {
    try { return new URL('http://' + text); } catch { return null; }
  }
  return null;
}
const hostOf = uri => parseUri(uri)?.host.toLowerCase() || null;
const isIp = host => /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[');
function baseDomainOfHost(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (host === 'localhost' || isIp(host)) return host;
  const labels = host.split('.');
  if (labels.length < 2 || labels.some(l => !l)) return null;
  const suffixLength = MULTI_LABEL_SUFFIXES.has(labels.slice(-2).join('.')) ? 2 : 1;
  return labels.length > suffixLength ? labels.slice(-suffixLength - 1).join('.') : null;
}
function baseDomain(uri) {
  if (typeof uri === 'string' && /^(data|about):/i.test(uri.trim())) return null;
  const url = parseUri(uri);
  return url && url.hostname ? baseDomainOfHost(url.hostname) : null;
}

// Bitwarden's GlobalEquivalentDomainsType numbers for the groups StaticStore.cs still
// defines (bitwarden/server at 5b1d1c0b); the other numbers in the enum are deprecated.
const GLOBAL_TYPES = {0:'Google', 1:'Apple', 6:'Merrill', 10:'Microsoft', 14:'PayPal', 18:'Amazon', 36:'Comcast', 41:'Alibaba',
  45:'Autodesk', 51:'Facebook', 54:'Disney', 62:'Turbotax', 64:'Ebay', 69:'MorganStanley', 72:'Airbnb', 74:'StackExchange',
  75:'Docusign', 80:'Ubiquiti', 83:'Yandex', 85:'Proton', 89:'Atlassian', 91:'Twitter'};

// Every domain equivalent to `domain`, itself included: the groups that contain it among
// the global groups the account has not excluded and the account's custom groups.
function equivalentDomains(data, domain) {
  const out = new Set(domain ? [domain] : []);
  if (!domain) return out;
  const groups = [...data.reference.equivalent_domains.filter(g => !data.domain_rules.excluded_global.includes(g.type)).map(g => g.domains),
    ...data.domain_rules.custom];
  for (const group of groups) if (group.includes(domain)) for (const d of group) out.add(d);
  return out;
}

// Stored values of the "Match detection" select; null means "Default".
const MATCHES = ['domain', 'host', 'starts_with', 'exact', 'regex', 'never'];
// The web vault never matches script.google.com by base domain, so Apps Script pages
// cannot pick up a saved google.com login.
const DOMAIN_MATCH_BLOCKLIST = new Map([['google.com', new Set(['script.google.com'])]]);

// Whether one saved URI matches the page `target`. `domains` is the target's
// equivalent domain set; `fallback` is the account's default for "Default".
function uriMatches(saved, match, target, domains, fallback) {
  if (!saved || !target) return false;
  switch (match ?? fallback ?? 'domain') {
    case 'domain': {
      const domain = baseDomain(saved);
      if (!domain || !domains.has(domain)) return false;
      return !DOMAIN_MATCH_BLOCKLIST.get(domain)?.has(parseUri(target)?.hostname.toLowerCase());
    }
    case 'host': { const host = hostOf(target); return host !== null && host === hostOf(saved); }
    case 'exact': return target === saved;
    case 'starts_with': return target.startsWith(saved);
    case 'regex':
      try { return new RegExp(saved, 'i').test(target); } catch { return false; }
    default: return false;
  }
}
// A "Default URI match detection" policy replaces the account's default where it binds the account holder.
const defaultMatch = data => binding(data, 16)[0]?.data.uri_match_detection ?? data.preferences.default_uri_match;
// Each login with at least one saved URI that matches `target`, with the matching URI indexes.
function matchLogins(data, items, target) {
  const domains = equivalentDomains(data, baseDomain(target)), fallback = defaultMatch(data);
  return items.filter(i => i.type === 'login').map(item => ({item,
    uris:item.login.uris.map((u, index) => ({index, strategy:u.match ?? fallback, matched:uriMatches(u.uri, u.match, target, domains, fallback)}))
      .filter(u => u.matched).map(({index, strategy}) => ({index, strategy}))})).filter(row => row.uris.length);
}
module.exports = {MULTI_LABEL_SUFFIXES, parseUri, hostOf, baseDomain, baseDomainOfHost, GLOBAL_TYPES, equivalentDomains, MATCHES,
  DOMAIN_MATCH_BLOCKLIST, uriMatches, defaultMatch, matchLogins};
