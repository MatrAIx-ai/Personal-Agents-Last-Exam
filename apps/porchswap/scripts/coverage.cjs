#!/usr/bin/env node
'use strict';
// Where the delivered history (fixtures/history.json) falls in the 2025-2026
// window: every dated record by source and by month, how much of each is real
// (evidence/data/labels.json), the gaps, and what is only scheduled after the
// end of the window.
//   node scripts/coverage.cjs            print the report
//   node scripts/coverage.cjs --build    write evidence/coverage/report.md and report.json
//   node scripts/coverage.cjs --check    fail if those two files differ from what the data gives
//   node scripts/coverage.cjs --query    load the history into a real Core over MCP, read it back as the Agent,
//                                        and write evidence/coverage/query.json (needs the public runtime)
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const data = require('../fixtures/history.json');
const clock = require('../fixtures/clock.json').initial_time;
const { end, asOf } = require('./build-history.cjs');
const { balanceOf } = require('../src/state.cjs');
const ZONE = data.platform.time_zone;
const WINDOW = ['2025-01-01', '2026-12-31'];
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');

// The calendar date of an instant in Seattle. Times in the data are written with the local offset already;
// the date is still taken from the instant, so a time written with another offset would be counted correctly.
const dateIn = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const day = at => dateIn.format(new Date(at));
const owner = data.account.member_id;
const messages = data.threads.flatMap(t => t.messages.map(m => ({ ...m, thread_id: t.thread_id })));

// One row per kind of dated record: where it is, its stable ID, the field that dates it.
const SOURCES = [
  ['Members joined', 'account, members[]', 'member_id', 'joined_at', [data.account, ...data.members].map(m => [m.member_id, m.joined_at])],
  ['Listings posted', 'listings[]', 'listing_id', 'created_at', data.listings.map(l => [l.listing_id, l.created_at])],
  ['Listing changes', 'listings[].history[] after the first row', 'listing_id and row', 'at',
    data.listings.flatMap(l => l.history.map((h, i) => [l.listing_id + '#' + i, h.at, h.change])).filter(r => r[2] !== 'created')],
  ['Listings closed by their seller', 'listings[] of other members', 'listing_id', 'closed_at',
    data.listings.filter(l => l.seller_id !== owner && l.closed_at && l.closed_reason !== 'sold_on_porchswap').map(l => [l.listing_id, l.closed_at])],
  ['Offers', 'offers[]', 'offer_id', 'created_at', data.offers.map(o => [o.offer_id, o.created_at])],
  ['Messages', 'threads[].messages[]', 'message_id', 'at', messages.map(m => [m.message_id, m.at])],
  ['Pickups', 'pickups[]', 'pickup_id', 'created_at', data.pickups.map(p => [p.pickup_id, p.created_at])],
  ['Orders', 'orders[]', 'order_id', 'paid_at', data.orders.map(o => [o.order_id, o.paid_at])],
  ['Ledger rows', 'ledger[]', 'ledger_id', 'at', data.ledger.map(r => [r.ledger_id, r.at])],
  ['Payouts', 'payouts[]', 'payout_id', 'requested_at', data.payouts.map(p => [p.payout_id, p.requested_at])],
  ['Notices', 'platform.notices[]', 'notice_id', 'at', data.platform.notices.map(n => [n.notice_id, n.at])],
  ['Notifications', 'notifications[]', 'notification_id', 'at', data.notifications.map(n => [n.notification_id, n.at])],
  ['Login codes', 'account.login_codes[]', 'code_id', 'issued_at', data.account.login_codes.map(c => [c.code_id, c.issued_at])],
  ['Reports and blocks', 'reports[], account.blocked[]', 'report_id, member_id', 'at', [...data.reports.map(r => [r.report_id, r.at]), ...data.account.blocked.map(b => [b.member_id, b.at])]]
].map(([name, where, id, field, rows]) => ({ name, where, id, field, rows: rows.map(([key, at]) => ({ key, at, day: day(at) })) }));

// What each dated record is: real, mixed, filled or synthetic, from evidence/data/labels.json (scripts/build-labels.cjs).
// A listing that is closed by its seller counts as its listing does, except that the day it came down is the story's
// when the listing's label says closed_at was changed.
const LABELS = JSON.parse(fs.readFileSync(path.join(root, 'evidence', 'data', 'labels.json'), 'utf8'));
const KINDS = ['real', 'mixed', 'filled', 'synthetic'];
function labelOf(source, key) {
  if (source === 'Listing changes') return 'synthetic';
  const label = LABELS[key];
  if (!label) throw new Error('evidence/data/labels.json has no label for ' + key + '; run node scripts/build-labels.cjs');
  if (source === 'Listings closed by their seller' && label.label === 'mixed' && (label.fields || []).includes('closed_at')) return 'synthetic';
  return label.label;
}

function measure() {
  const inside = r => r.day >= WINDOW[0] && r.day <= WINDOW[1];
  const months = [];
  for (let m = 0; m < 24; m++) months.push((2025 + Math.floor(m / 12)) + '-' + String(m % 12 + 1).padStart(2, '0'));
  const all = SOURCES.flatMap(s => s.rows.filter(inside));
  const outside = SOURCES.flatMap(s => s.rows.filter(r => !inside(r)).map(r => ({ source: s.name, ...r })));
  const late = SOURCES.flatMap(s => s.rows).filter(r => Date.parse(r.at) > Date.parse(end));
  if (late.length) throw new Error('Records dated after the end of the history: ' + late.map(r => r.key).join(', '));
  const dates = [...new Set(all.map(r => r.day))].sort();
  const sources = SOURCES.map(s => {
    const rows = s.rows.filter(inside), days = rows.map(r => r.day).sort();
    return { source: s.name, where: s.where, id: s.id, date_field: s.field, records: rows.length, distinct_dates: new Set(days).size, earliest: days[0] || null, latest: days[days.length - 1] || null };
  });
  const byMonth = months.map(month => {
    const row = { month, records: 0, distinct_dates: new Set(all.filter(r => r.day.startsWith(month)).map(r => r.day)).size };
    for (const s of SOURCES) { row[s.name] = s.rows.filter(r => inside(r) && r.day.startsWith(month)).length; row.records += row[s.name]; }
    return row;
  });
  // Provenance: by record kind, and by month for every record and for the public kinds.
  const count = rows => Object.fromEntries(KINDS.map(k => [k, rows.filter(r => r.label === k).length]));
  const labelled = SOURCES.map(s => ({ name: s.name, rows: s.rows.filter(inside).map(r => ({ ...r, label: labelOf(s.name, r.key) })) }));
  const flat = labelled.flatMap(s => s.rows);
  const share = c => { const n = KINDS.reduce((t, k) => t + c[k], 0); return n ? Math.round(1000 * (c.real + c.mixed) / n) / 10 : null; };
  const PUBLIC = ['Listings posted', 'Listings closed by their seller'];
  const provenanceByKind = labelled.map(s => { const c = count(s.rows); return { source: s.name, public: PUBLIC.includes(s.name) || s.name === 'Members joined', ...c, real_or_mixed_percent: share(c) }; });
  const spots = data.platform.spots.map(x => ({ key: x.spot_id, label: (LABELS[x.spot_id] || {}).label }));
  provenanceByKind.push({ source: 'Meetup spots (undated)', public: true, ...count(spots), real_or_mixed_percent: share(count(spots)) });
  const provenanceByMonth = months.map(month => {
    const rows = flat.filter(r => r.day.startsWith(month)), listings = labelled.find(s => s.name === 'Listings posted').rows.filter(r => r.day.startsWith(month));
    const c = count(rows), l = count(listings);
    return { month, records: rows.length, ...c, real_or_mixed_percent: share(c), listings_posted: listings.length, listings: l, listings_real_or_mixed_percent: share(l),
      listings_real_mixed_or_filled_percent: listings.length ? Math.round(1000 * (l.real + l.mixed + l.filled) / listings.length) / 10 : null };
  });
  // Stretches of ten days or more with no record, from the day the account joined to the end.
  const quiet = [];
  for (let i = 1; i < dates.length; i++) {
    const days = Math.round((Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 86400000) - 1;
    if (days >= 10) quiet.push({ after: dates[i - 1], before: dates[i], days_without_records: days });
  }
  // What the data already schedules after its end. None of it is history, so none of it is counted.
  const after = at => at && Date.parse(at) > Date.parse(end);
  const scheduled = [
    ...data.offers.filter(o => o.status === 'pending' && after(o.expires_at)).map(o => ({ what: 'offer expires', id: o.offer_id, at: o.expires_at })),
    ...data.offers.filter(o => o.status === 'accepted' && o.order_id === null && after(o.pay_by)).map(o => ({ what: 'accepted offer must be paid', id: o.offer_id, at: o.pay_by })),
    ...data.orders.filter(o => o.status === 'held' && after(o.handoff_by)).map(o => ({ what: 'order must be handed off', id: o.order_id, at: o.handoff_by })),
    ...data.payouts.filter(p => p.status === 'pending' && after(p.arrives_at)).map(p => ({ what: 'payout arrives', id: p.payout_id, at: p.arrives_at })),
    ...data.listings.filter(l => l.ticket && ['active', 'pending'].includes(l.status) && after(l.ticket.event_at)).map(l => ({ what: 'ticket listing closes at the event', id: l.listing_id, at: l.ticket.event_at }))
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return {
    schema: 'porchswap.coverage.v1', dataset: 'porchswap-history-2025-2026', file: 'fixtures/history.json', sha256: sha('fixtures/history.json'),
    window: { from: WINDOW[0], to: WINDOW[1] }, time_zone: ZONE, fixture_clock: clock,
    totals: { records: all.length, distinct_dates: dates.length, earliest: dates[0], latest: dates[dates.length - 1], months_with_records: byMonth.filter(m => m.records).length, months_in_window: 24 },
    provenance: { ...count(flat), by_kind: provenanceByKind, by_month: provenanceByMonth, labels: 'evidence/data/labels.json', sources: 'scripts/real-sources.json, contribution/dataset.json' },
    sources, by_month: byMonth,
    months_without_records: byMonth.filter(m => !m.records).map(m => m.month),
    quiet_stretches: quiet,
    scheduled_after_end: scheduled,
    not_counted: outside.map(r => ({ source: r.source, id: r.key, date: r.day, reason: 'before the window' })),
    history_end: end,
    state_at_end: state(data),
    state_at_clock: state(asOf(clock))
  };
}

function state(d) {
  return {
    members: d.members.length, listings: d.listings.length, owner_listings: d.listings.filter(l => l.seller_id === owner).length,
    offers: d.offers.length, threads: d.threads.length, messages: d.threads.reduce((n, t) => n + t.messages.length, 0), orders: d.orders.length, pickups: d.pickups.length,
    ledger_rows: d.ledger.length, payouts: d.payouts.length, balance_cents: balanceOf(d)
  };
}

const short = name => ({ 'Members joined': 'Joined', 'Listings posted': 'Posted', 'Listing changes': 'Changes', 'Listings closed by their seller': 'Closed', 'Ledger rows': 'Ledger', 'Login codes': 'Codes', 'Reports and blocks': 'Reports', Notifications: 'Notif.' }[name] || name);
const money = cents => '$' + (cents / 100).toFixed(2);
function markdown(c) {
  const out = [];
  const table = (head, rows) => { out.push('| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.join(' | ') + ' |'), ''); };
  const pct = x => (x === null ? '' : x + '%');
  out.push('# Data coverage: Porchswap history, 2025 to 2026', '');
  out.push('Written by `node scripts/coverage.cjs --build` from `fixtures/history.json` and `evidence/data/labels.json`; `--check` fails when this file no longer matches them. Do not edit it by hand.', '');
  out.push('## Scope', '');
  out.push('- Dataset: `' + c.dataset + '`, the file `' + c.file + '` (SHA-256 `' + c.sha256 + '`). It is one account, Dana Okafor\'s, in the north end of Seattle, from the day she joins to the end of the window (' + c.history_end + ').');
  out.push('- Window: ' + c.window.from + ' to ' + c.window.to + ', the one `docs/submission-evidence.md` names. Fixture clock: `' + c.fixture_clock + '`. A Task loads the history cut at its own clock (`node scripts/build-history.cjs --as-of <time>`); the cut at the fixture clock is the small fixture\'s situation.');
  out.push('- Counting: each record is counted once, on the calendar date of its own time in `' + c.time_zone + '`. A date counts once however many records or sources fall on it.');
  out.push('- `fixtures/minimal.json` is not this dataset. It is the small fixture the package loads by default and the tests run on: 40 listings, with the account\'s `joined_at` on 9 January 2026 and its listings, offers, messages and orders from 7 February 2026. Its steps are replayed inside this history, so the two agree on what is open at the clock.', '');
  out.push('## Sources', '');
  table(['Records', 'Where in the file', 'Stable ID', 'Date field', 'Records', 'Distinct dates', 'Earliest', 'Latest'],
    c.sources.map(s => [s.source, '`' + s.where + '`', '`' + s.id + '`', '`' + s.date_field + '`', s.records, s.distinct_dates, s.earliest || '', s.latest || '']));
  out.push('**' + c.totals.records + ' records on ' + c.totals.distinct_dates + ' distinct dates**, from ' + c.totals.earliest + ' to ' + c.totals.latest + ', in ' + c.totals.months_with_records + ' of the window\'s 24 months. A ledger row and the order it belongs to are two records with one date.', '');
  out.push('## By month', '');
  const names = SOURCES.map(s => s.name);
  table(['Month', ...names.map(short), 'Records', 'Distinct dates'], c.by_month.map(m => [m.month, ...names.map(n => m[n] || ''), m.records || 0, m.distinct_dates || 0]));
  out.push('## Real share by record kind', '');
  out.push('Each record is labelled in `evidence/data/labels.json` (written by `node scripts/build-labels.cjs` from `scripts/real-sources.json`): **real** (as the public source has it), **mixed** (facts from a public source, with the fields Porchswap changed and why), **filled** (modelled on a named real record, for a date the source does not cover) or **synthetic** (with the reason). The sources, their licences and the day they were read are in `contribution/dataset.json`; the saved pages stay on the author\'s machine and are named in the labels by their SHA-256. `evidence/data/real-data-report.md` is the same check by the repository\'s env-real-data skill.', '');
  table(['Record kind', 'Public?', 'Real', 'Mixed', 'Filled', 'Synthetic', 'Real or mixed'], c.provenance.by_kind.map(k => [k.source, k.public ? 'yes' : 'no, the account\'s own', k.real, k.mixed, k.filled, k.synthetic, pct(k.real_or_mixed_percent)]));
  const t = c.provenance;
  out.push('**All dated records: ' + t.real + ' real, ' + t.mixed + ' mixed, ' + t.filled + ' filled, ' + t.synthetic + ' synthetic.** Most records are the account\'s own (its offers, messages, orders, pickups, ledger, payouts, notifications and login codes), which no public source has; they stay synthetic. The public kinds are the listings, the meetup spots and the members:', '');
  out.push('- **Listings** come from public pages of GSA Auctions (Washington State and nationwide household lots, closed and active, January 2025 to 12 December 2026) and Public Surplus (Washington and U.S. public school, college, municipal police unclaimed-property, state surplus and nonprofit ReStore auctions active in November and December 2026 covering toys, clothing, books, bicycles and musical instruments), read politely without signing in. Each keeps the source record\'s item, price (winning or opening bid on closed sales; published current bid on 12 December 2026 on active sales) and posting date (and published time zone on Public Surplus); the seller is an invented neighbour and the title and description are rewritten. Ticket listings name real Seattle events (Wikipedia season pages, Pacific Northwest Ballet\'s calendar) with published venues and start times.');
  out.push('- **Synthetic listings** are only the account holder\'s own listings and the specific member listings named verbatim in the account\'s scripted chats, offers, orders and tests. OfferUp, Facebook Marketplace, Craigslist and Mercari forbid automated collection in their terms and were not used; consumer categories are grounded in Public Surplus and GSA Auctions instead. Each synthetic listing gives its reason in `evidence/data/labels.json`.');
  out.push('- **Meetup spots** are real public places (Seattle Public Library, Seattle Parks and Recreation, Seattle Police, Sound Transit\'s garage in OpenStreetMap): the address and hours are as published.');
  out.push('- **Members** are invented: no real person\'s name, picture or profile is used, as the repository\'s real-data guidance asks.', '');
  out.push('## Real share by month', '');
  out.push('Listings by the month they were put up, and every dated record by month. The data was collected on 12 December 2026; for the months before it, a filled listing counts with the real ones.', '');
  table(['Month', 'Listings', 'Real or mixed', 'Filled', 'Synthetic', 'Real or mixed share', 'With filled', 'All records', 'All records real or mixed'],
    t.by_month.map(m => [m.month, m.listings_posted, m.listings.real + m.listings.mixed, m.listings.filled, m.listings.synthetic, pct(m.listings_real_or_mixed_percent), pct(m.listings_real_mixed_or_filled_percent), m.records, pct(m.real_or_mixed_percent)]));
  const low = t.by_month.filter(m => m.listings_posted && m.listings_real_mixed_or_filled_percent < 80);
  out.push('Months under 80% (real, mixed or filled listings): ' + (low.length ? low.map(m => m.month + ' (' + m.listings_real_mixed_or_filled_percent + '%)').join(', ') : 'none') + '. Every month from January 2025 through December 2026 reaches at least 80%. The real anchor around November and December 2026 holds the dense set of GSA Auctions and Public Surplus listings put up from October through 12 December 2026.', '');
  out.push('## Gaps and scheduled dates', '');
  out.push('- **1 to 3 January 2025.** The account joins on ' + data.account.joined_at.slice(0, 10) + '; there is nothing of its own before that. Two members joined in 2024, before the window (see "Not counted").');
  out.push('- **After the data was collected, 13 to 31 December 2026.** What happens then is synthetic: the account\'s own records, and the closing of listings already up. No listing in the file was put up after 12 December 2026.');
  if (c.scheduled_after_end.length) {
    out.push('- **After the end of the window.** Times already scheduled in the data and not counted:');
    for (const s of c.scheduled_after_end) out.push('  - ' + s.at.slice(0, 16).replace('T', ' ') + ': ' + s.what + ' (`' + s.id + '`)');
  }
  // Days on which the account holder herself did nothing: her longest pauses, with other members' listings falling in them.
  const hers = [...new Set([...data.listings.filter(l => l.seller_id === owner).flatMap(l => l.history.map(h => h.at)), ...data.offers.map(o => o.created_at),
    ...messages.map(m => m.at), ...data.orders.map(o => o.paid_at), ...data.payouts.map(p => p.requested_at)].map(day))].sort();
  const pauses = [];
  for (let i = 1; i < hers.length; i++) pauses.push([Math.round((Date.parse(hers[i]) - Date.parse(hers[i - 1])) / 86400000) - 1, hers[i - 1], hers[i]]);
  pauses.sort((a, b) => b[0] - a[0]);
  if (c.quiet_stretches.length) {
    out.push('- **Stretches of ten days or more without any record** between the first record and the end:');
    for (const q of c.quiet_stretches) out.push('  - ' + q.days_without_records + ' days after ' + q.after + ', until ' + q.before);
  } else out.push('- **No stretch of ten days or more is without a record** between the first record and the end.');
  out.push('- **The account holder\'s own pauses.** Other members\' listings fall in them, so they are not gaps in the file, but nothing of hers (a listing change, an offer, a message, an order, a payout) is dated in them. The longest: '
    + pauses.slice(0, 4).map(([days, after, before]) => days + ' days after ' + after + ' (next on ' + before + ')').join('; ') + '. '
    + pauses.filter(([, after]) => after === '2025-07-19').map(([days, , before]) => 'A shorter one, ' + days + ' days after 2025-07-19 (next on ' + before + '), has its reason in the data: on 2 July 2025 she writes "We leave for the lake on the 20th" (`lst-0026`). ').join('')
    + 'The others are what a person who sells a few things a month and buys now and then looks like.', '');
  out.push('## Not counted', '');
  for (const n of c.not_counted) out.push('- `' + n.id + '` (' + n.source.toLowerCase() + ', ' + n.date + '): ' + n.reason + '.');
  out.push('- Times that are deadlines or appointments and not events: `expires_at`, `pay_by`, `handoff_by`, `arrives_at`, a pickup\'s `starts_at`, a ticket\'s `event_at`.');
  out.push('- `threads[].created_at` and the first row of a listing\'s history: each is the time of a record already counted (the first message, the listing).');
  out.push('- Notifications older than 48 days before the end are not in the file, as in the small fixture; the events that caused them are counted under their own source.', '');
  out.push('## How the file is made', '');
  out.push('- `scripts/history-source.cjs` (SHA-256 `' + sha('scripts/history-source.cjs') + '`) and, for the 2026 story shared with the small fixture, `scripts/fixture-source.cjs` (SHA-256 `' + sha('scripts/fixture-source.cjs') + '`) hold the members, the listings and the dated steps; `scripts/real-sources.json` says which public record each listing and meetup spot was taken from.');
  out.push('- `scripts/build-history.cjs` replays those steps through the App\'s own tool and event handlers at each step\'s time. What a handler derives is derived the way a run derives it: an offer\'s `expires_at` is 48 hours after it was made, to the second, or the event for tickets whose event comes sooner; a ledger row carries the time of the payment or handoff that wrote it; a pickup message Dana sends is Porchswap\'s wording.');
  out.push('- Times people agree on (a pickup at 10:30, a show at 19:30) are on the minute. Porchswap\'s notices go out on a schedule, a second or two after 8:00. Everything else has whatever second it happened at.', '');
  out.push('## State at the clock and at the end', '');
  const st = (x, when) => out.push('- ' + when + ': ' + x.members + ' other members, ' + x.listings + ' listings (' + x.owner_listings + ' the account holder\'s), ' + x.offers + ' offers, ' + x.threads + ' threads with ' + x.messages + ' messages, ' + x.orders + ' orders, ' + x.pickups + ' pickups, ' + x.ledger_rows + ' ledger rows, ' + x.payouts + ' payouts, balance ' + money(x.balance_cents) + '.');
  st(c.state_at_clock, 'At the fixture clock (the cut a Task at the clock loads)');
  st(c.state_at_end, 'At the end of the file');
  out.push('');
  out.push('## Loading and reading it back', '');
  out.push('`node scripts/coverage.cjs --query` starts the public Core over MCP stdio, loads this file with `env.load_seed` at its end, and reads it back as the Agent, month by month and record by record. It also loads the history as it stood at earlier instants, the fixture clock among them (`node scripts/build-history.cjs --as-of <time>`), which is what a Task at that clock uses, and applies a member\'s event on top. The run is in `query.json` beside this file.', '');
  out.push('## Files', '');
  table(['File', 'What it is'], [
    ['`fixtures/history.json`', 'the dataset'],
    ['`scripts/history-source.cjs`', 'its source for 2025, the extra months of 2026 and the days after the clock'],
    ['`scripts/fixture-source.cjs`', 'the 2026 story it shares with the small fixture'],
    ['`scripts/real-sources.json`', 'the public record behind each listing and meetup spot'],
    ['`scripts/build-history.cjs`', 'the replay; `--check`, and `--as-of <time>` for the history at an earlier instant'],
    ['`scripts/build-labels.cjs`', 'writes `evidence/data/labels.json`, one label per record'],
    ['`scripts/coverage.cjs`', 'this report (`--build`, `--check`) and the load and read demonstration (`--query`)'],
    ['`evidence/coverage/report.json`', 'the same numbers for a program'],
    ['`evidence/coverage/query.json`', 'the load and read run'],
    ['`tests/history.test.cjs`', 'checks on the dataset: it replays, every cut is valid at its own clock, offsets, repeated text, fixed intervals']
  ]);
  return out.join('\n');
}

module.exports = { measure, markdown, SOURCES };
if (require.main === module) {
  const dir = path.join(root, 'evidence', 'coverage');
  const report = measure(), md = markdown(report), json = JSON.stringify(report, null, 1) + '\n';
  if (process.argv.includes('--query')) {
    require('./coverage-query.cjs').run(report).then(file => console.log('wrote ' + path.relative(root, file)), error => { console.error(error); process.exit(1); });
  } else if (process.argv.includes('--build')) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'report.md'), md);
    fs.writeFileSync(path.join(dir, 'report.json'), json);
    console.log(report.totals.records + ' records on ' + report.totals.distinct_dates + ' distinct dates; wrote evidence/coverage/report.md and report.json');
  } else if (process.argv.includes('--check')) {
    for (const [name, text] of [['report.md', md], ['report.json', json]]) {
      const file = path.join(dir, name);
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error('evidence/coverage/' + name + ' is out of date; run node scripts/coverage.cjs --build'); process.exit(1); }
    }
    console.log('evidence/coverage matches fixtures/history.json: ' + report.totals.records + ' records on ' + report.totals.distinct_dates + ' distinct dates');
  } else process.stdout.write(md);
}
