'use strict';
// The User-Agent of the maintainer scripts that read public sources (dev/import-real-events.cjs, dev/collect-pictures.cjs).
// The contact URL (TURNROW_CONTACT, by default https://github.com/byshail) is sent only to the hosts it is approved for
// and that these scripts read: the Wikimedia sources (Wikimedia Commons and upload.wikimedia.org, Wikidata, Wikipedia).
// Every other host they read (the Internet Archive, raw.githubusercontent.com, the DFL's bundesliga.com, the venues' own
// sites) gets a generic User-Agent with no contact details.
const GENERIC = 'Turnrow-import/1.0';
const CONTACT_HOSTS = /(^|\.)(wikimedia\.org|wikidata\.org|wikipedia\.org)$/i;
const userAgent = (host, contact = process.env.TURNROW_CONTACT || 'https://github.com/byshail') =>
  CONTACT_HOSTS.test(String(host)) ? GENERIC + ' (+' + contact + ')' : GENERIC;
module.exports = {userAgent, GENERIC, CONTACT_HOSTS};
