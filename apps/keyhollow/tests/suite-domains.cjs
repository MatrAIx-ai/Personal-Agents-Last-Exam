'use strict';
// Base domains, URI match detection and equivalent domains, as boundary tables.
const test = require('node:test');
const assert = require('node:assert/strict');
const domains = require('../src/domains.cjs');
const {seedWith} = require('./support.cjs');

test('base domains follow the documented public suffix subset, and cover every site in the list', () => {
  const table = [['https://secure.chase.com/web/auth/dashboard', 'chase.com'], ['https://banking.us.barclays/', 'us.barclays'],
    ['https://www.amazon.co.uk/ap/signin', 'amazon.co.uk'], ['amazon.com.be', 'com.be'], ['https://co.uk/', null], ['net.cn', null],
    ['https://cloud.microsoft/', 'cloud.microsoft'], ['https://www.phila.gov/', 'phila.gov'], ['https://a.b.pa.us/', 'b.pa.us'],
    ['mail.google.com', 'google.com'], ['http://192.168.1.10:8080/admin', '192.168.1.10'], ['http://localhost:3000/', 'localhost'],
    ['data:text/plain,hi', null], ['about:blank', null], ['not a url', null], ['https://intranet/', null]];
  for (const [uri, expected] of table) assert.equal(domains.baseDomain(uri), expected, uri);
  for (const site of require('../fixtures/minimal.json').reference.sites) assert.equal(domains.baseDomain(site.login_url), site.domain, site.id);
  assert.deepEqual([domains.hostOf('https://Secure.Chase.com:8443/x'), domains.hostOf('chase.com/login')], ['secure.chase.com:8443', 'chase.com']);
});

test('URI match detection: each of the six options and Default, as a boundary table', () => {
  const base = new Set(['chase.com']);
  // [saved URI, match, page, matches]
  const table = [
    ['https://secure.chase.com/login', 'domain', 'https://www.chase.com/', true],
    ['https://secure.chase.com/login', 'domain', 'https://chase.com.evil.example/', false],
    ['https://secure.chase.com/login', null, 'https://www.chase.com/', true],
    ['https://secure.chase.com/login', 'host', 'https://secure.chase.com/other', true],
    ['https://secure.chase.com/login', 'host', 'https://www.chase.com/', false],
    ['https://secure.chase.com:8443/', 'host', 'https://secure.chase.com/', false],
    ['https://secure.chase.com/login', 'starts_with', 'https://secure.chase.com/login?next=1', true],
    ['https://secure.chase.com/login', 'starts_with', 'https://secure.chase.com/logout', false],
    ['https://secure.chase.com/login', 'exact', 'https://secure.chase.com/login', true],
    ['https://secure.chase.com/login', 'exact', 'https://secure.chase.com/login/', false],
    ['^https://[a-z]+\\.chase\\.com/', 'regex', 'https://SECURE.chase.com/x', true],
    ['^https://[a-z]+\\.chase\\.com/', 'regex', 'https://chase.com/x', false],
    ['([unclosed', 'regex', 'https://chase.com/', false],
    ['https://secure.chase.com/login', 'never', 'https://secure.chase.com/login', false],
    ['', 'domain', 'https://chase.com/', false]];
  for (const [saved, match, page, expected] of table) {
    assert.equal(domains.uriMatches(saved, match, page, new Set([domains.baseDomain(page)].filter(Boolean)), 'domain'), expected, `${match} ${saved} ${page}`);
  }
  // "Default" follows the account's default; script.google.com never matches by base domain.
  assert.equal(domains.uriMatches('https://secure.chase.com/login', null, 'https://www.chase.com/', base, 'host'), false);
  assert.equal(domains.uriMatches('https://mail.google.com/', 'domain', 'https://script.google.com/', new Set(['google.com']), 'domain'), false);
  assert.equal(domains.uriMatches('https://mail.google.com/', 'host', 'https://mail.google.com/x', new Set(['google.com']), 'domain'), true);
});

test('equivalent domains join global groups the account has not excluded and its custom groups', () => {
  const data = seedWith(() => {});
  const eq = domain => [...domains.equivalentDomains(data, domain)].sort();
  assert.deepEqual(eq('xfinity.com'), ['comcast.com', 'comcast.net', 'xfinity.com']);
  assert.deepEqual(eq('septakey.org'), ['septa.org', 'septakey.org']);
  assert.deepEqual(eq('x.com'), ['x.com'], 'the Twitter group is excluded in the fixture');
  assert.deepEqual(eq('chase.com'), ['chase.com']);
  assert.deepEqual(eq(null), []);
  data.domain_rules = {custom:[['chase.com', 'jpmorgan.com'], ['chase.com', 'chasebank.example']], excluded_global:[]};
  assert.deepEqual(eq('chase.com'), ['chase.com', 'chasebank.example', 'jpmorgan.com']);
  assert.deepEqual(eq('x.com'), ['twitter.com', 'x.com']);
  assert.equal(data.reference.equivalent_domains.length, Object.keys(domains.GLOBAL_TYPES).length);
});
