#!/usr/bin/env node
'use strict';
// Builds fixtures/minimal.json by replaying scripts/fixture-source.cjs through
// the App's own event and tool handlers, at each step's own time.
//   node scripts/build-fixture.cjs          rewrite the fixture
//   node scripts/build-fixture.cjs --check  fail if the fixture differs
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const { settle } = require('../src/state.cjs');
const source = require('./fixture-source.cjs');

const root = path.resolve(__dirname, '..');
const binding = require('../fixtures/binding.json');
const clock = require('../fixtures/clock.json').initial_time;
const bound = binding.accounts.find(a => a.app_id === 'porchswap');
const clone = value => structuredClone(value);

// In a run, a record made without a named ID is numbered in the run series
// ("off-r0001"). History is all in the plain series, so each such record is
// renumbered here as it appears: the next number after the highest plain one.
const SERIES = [['off', d => d.offers.map(o => o.offer_id)], ['ord', d => d.orders.map(o => o.order_id)],
  ['pku', d => d.pickups.map(p => p.pickup_id)], ['msg', d => d.threads.flatMap(t => t.messages.map(m => m.message_id))]];
function plainIds(data) {
  let text = JSON.stringify(data);
  for (const [prefix, list] of SERIES) {
    const ids = list(data), run = ids.filter(id => new RegExp('^' + prefix + '-r\\d+$').test(id)).sort();
    let next = Math.max(0, ...ids.map(id => Number((new RegExp('^' + prefix + '-(\\d+)$').exec(id) || [0, 0])[1])));
    for (const id of run) text = text.split(id).join(prefix + '-' + String(++next).padStart(4, '0'));
  }
  return JSON.parse(text);
}

// The account holder did all of this herself, before any agent: stored as "owner".
function asOwner(value) {
  if (Array.isArray(value)) return value.forEach(asOwner);
  if (value === null || typeof value !== 'object') return;
  if (value.by === 'agent' && value.approval) value.approval = null;
  for (const key of ['by', 'cancelled_by']) if (value[key] === 'agent') value[key] = 'owner';
  Object.values(value).forEach(asOwner);
}

// `until` cuts the history at an earlier instant: steps, members and listings dated after it are left out, and the
// result is what the account held at that moment. The packaged fixtures are built at the fixture clock.
function replay({ platform, account, members, listings, timeline, elsewhere, noticesSince, noticesDays }, { until = clock } = {}) {
  // A cut before the last step leaves out what is posted later; the whole replay must post every listing.
  const end = Date.parse(until), whole = timeline.every(step => Date.parse(step[1]) <= end);
  timeline = timeline.filter(step => Date.parse(step[1]) <= end);
  let data = {
    account_id: bound.account_id, owner_person_id: bound.owner_person_id,
    platform: clone(platform), account: clone(account), members: clone(members.filter(m => Date.parse(m.joined_at) <= end)),
    listings: [], offers: [], threads: [], orders: [], pickups: [], ledger: [], payouts: [], reports: [], notifications: [], outbox: [], listing_matches: []
  };
  const unposted = new Set(listings.map(l => l.listing_id));
  let previous = null;
  timeline.forEach(([kind, at, name, input, extra], index) => {
    if (previous && Date.parse(at) < Date.parse(previous)) throw new Error('Timeline step ' + index + ' goes back in time');
    previous = at;
    const ctx = { app_id: 'porchswap', role: kind === 'tool' ? 'agent' : 'infra', virtual_now: at, binding };
    const event = (operation, payload) => plugin.applyEvent(ctx, clone(data), { event_id: 'fixture-' + index, at, operation, payload: clone(payload) });
    try {
      if (kind === 'close') {
        // A listing its seller sold or took down away from Dana: no handler of hers was involved.
        const listing = data.listings.find(l => l.listing_id === name);
        if (!listing || listing.status !== 'active' || listing.seller_id === account.member_id) throw new Error('not an active listing of another member');
        Object.assign(listing, { status: input === 'removed' ? 'removed' : 'sold', closed_at: at, closed_reason: input });
      } else if (kind === 'import') {
        const picked = name.map(id => listings.find(l => l.listing_id === id));
        if (picked.includes(undefined) || name.some(id => !unposted.delete(id))) throw new Error('unknown or repeated listing');
        data = event('porchswap.listing.import', { members: [], listings: picked });
      } else if (kind === 'tool') {
        // checkout.start, payout.request and a porch pickup need the confirmed form. Dana did these herself,
        // so the approval the handler stores is taken out again below.
        const twoCalls = name.endsWith('checkout.start') || name.endsWith('payout.request') || (name.endsWith('pickup.propose') && input.place === 'porch');
        // An ID that is only known once the history before it has been replayed is given as a function of the data.
        if (typeof input === 'function') input = input(data);
        let args = clone(input);
        if (twoCalls) {
          let preview = null;
          try { plugin.handleTool(ctx, clone(data), name, clone(input)); } catch (error) { preview = error; }
          if (!preview || preview.code !== 'confirm_required') throw preview || new Error('expected a preview');
          args = { ...args, confirm: [...preview.message.matchAll(/confirm: "([a-f0-9]{8})"/g)].pop()[1], approval: 'owner_confirmed' };
        }
        data = plugin.handleTool(ctx, clone(data), name, args).data;
        // Dana's own listings take the IDs they would have had among everyone else's.
        if (extra && extra.id) data.listings[data.listings.length - 1].listing_id = extra.id;
      } else {
        data = event(name, input);
      }
      data = plainIds(data);
      plugin.validateSeed(ctx, data);
    } catch (error) {
      throw new Error('Timeline step ' + index + ' (' + (kind === 'import' ? 'import ' + name.join(' ') : name) + ' at ' + at + ') failed: ' + error.message);
    }
  });
  if (whole && unposted.size) throw new Error('Listings never posted: ' + [...unposted].join(', '));
  for (const change of elsewhere) {
    if (Date.parse(change.closed_at) > end) continue;
    const listing = data.listings.find(l => l.listing_id === change.listing_id);
    if (!listing || listing.status !== 'active') throw new Error(change.listing_id + ' cannot be closed elsewhere: ' + (listing ? listing.status : 'not posted'));
    Object.assign(listing, change);
  }
  settle(data, until);
  asOwner(data);
  data.listings.sort((a, b) => a.listing_id.localeCompare(b.listing_id));
  // History predates the run: older notifications are left out, and nothing is waiting to be emailed.
  const since = noticesDays ? end - noticesDays * 86400000 : Date.parse(noticesSince);
  data.notifications = data.notifications.filter(n => Date.parse(n.at) >= since);
  data.outbox = [];
  plugin.validateSeed({ app_id: 'porchswap', role: 'infra', virtual_now: until, binding }, data);
  return data;
}

function build({ check = false } = {}) {
  const target = path.join(root, 'fixtures/minimal.json');
  const expected = JSON.stringify(replay(source), null, 2) + '\n';
  if (!check) fs.writeFileSync(target, expected);
  else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) throw new Error('fixtures/minimal.json is out of date; run node scripts/build-fixture.cjs');
  return JSON.parse(expected);
}

module.exports = { build, replay };
if (require.main === module) {
  const data = build({ check: process.argv.includes('--check') });
  console.log(JSON.stringify({
    members: data.members.length, listings: data.listings.length, offers: data.offers.length, threads: data.threads.length,
    messages: data.threads.reduce((n, t) => n + t.messages.length, 0), orders: data.orders.length, pickups: data.pickups.length,
    ledger: data.ledger.length, payouts: data.payouts.length, notifications: data.notifications.length,
    bytes: fs.statSync(path.join(root, 'fixtures/minimal.json')).size
  }));
}
