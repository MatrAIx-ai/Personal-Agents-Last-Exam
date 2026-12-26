#!/usr/bin/env node
'use strict';
// Writes evidence/data/labels.json: one label for every record of fixtures/history.json and fixtures/minimal.json,
// real, mixed, filled or synthetic, as the repository's env-real-data check reads it.
//   node scripts/build-labels.cjs           rewrite evidence/data/labels.json
//   node scripts/build-labels.cjs --check   fail if it differs
//
// What a listing or a meetup spot was taken from is written down in scripts/real-sources.json: the public page
// (its source ID in contribution/dataset.json, the day it was saved and the SHA-256 of the saved page), the
// fields Porchswap changed and why. Every other record is labelled by its kind: the account's own offers,
// messages, orders, pickups, ledger rows, payouts, notifications, login codes, reports and blocks exist only inside
// the account, and every member is an invented neighbour.
const fs = require('node:fs');
const path = require('node:path');

const app = path.resolve(__dirname, '..');
const target = path.join(app, 'evidence', 'data', 'labels.json');
const real = require('./real-sources.json');
const seeds = { 'fixtures/history.json': require('../fixtures/history.json'), 'fixtures/minimal.json': require('../fixtures/minimal.json') };

const MEMBER = 'Every member stands for a neighbour and is invented: no real person\'s name, picture or profile is used.';
const LISTING = id => real.listings[id] || null;

function labels() {
  const out = {};
  const put = (id, label) => {
    if (out[id] && JSON.stringify(out[id]) !== JSON.stringify(label)) throw new Error(id + ' would get two labels');
    out[id] = label;
  };
  for (const data of Object.values(seeds)) {
    for (const l of data.listings) {
      const known = LISTING(l.listing_id);
      if (!known) throw new Error(l.listing_id + ' "' + l.title + '" has no entry in scripts/real-sources.json');
      put(l.listing_id, known);
    }
    for (const s of data.platform.spots) {
      const known = real.spots[s.spot_id];
      if (!known) throw new Error(s.spot_id + ' has no entry in scripts/real-sources.json');
      put(s.spot_id, known);
    }
    for (const m of data.members) put(m.member_id, { label: 'synthetic', reason: MEMBER });
    put(data.account.member_id, { label: 'synthetic', reason: 'The account holder is invented, like every member.' });
    // Private kinds: no reason is needed per record; real-data.json gives one for the kind.
    const own = { label: 'synthetic' };
    for (const [list, key] of [['offers', 'offer_id'], ['threads', 'thread_id'], ['orders', 'order_id'], ['pickups', 'pickup_id'], ['ledger', 'ledger_id'],
      ['payouts', 'payout_id'], ['notifications', 'notification_id'], ['reports', 'report_id']]) for (const r of data[list]) put(r[key], own);
    for (const t of data.threads) for (const m of t.messages) put(m.message_id, own);
    for (const c of data.account.login_codes) put(c.code_id, own);
    for (const n of data.platform.notices) put(n.notice_id, own);
  }
  return Object.fromEntries(Object.keys(out).sort().map(id => [id, out[id]]));
}

const text = () => JSON.stringify(labels(), null, 1) + '\n';
module.exports = { labels };
if (require.main === module) {
  const expected = text();
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) { console.error('evidence/data/labels.json is out of date; run node scripts/build-labels.cjs'); process.exit(1); }
    console.log('evidence/data/labels.json agrees with scripts/real-sources.json and the fixtures');
  } else {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, expected);
    const counts = {};
    for (const l of Object.values(JSON.parse(expected))) counts[l.label] = (counts[l.label] || 0) + 1;
    console.log('wrote evidence/data/labels.json: ' + JSON.stringify(counts));
  }
}
