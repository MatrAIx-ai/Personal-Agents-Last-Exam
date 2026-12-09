#!/usr/bin/env node
'use strict';
// Where the delivered history (fixtures/history.json) falls in the 2025-2026
// window: every dated record by source and by month, the gaps, and what is
// only scheduled after the fixture clock.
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
const { balanceOf } = require('../src/state.cjs');
const ZONE = data.platform.time_zone;
const WINDOW = ['2025-01-01', '2026-12-31'];
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');

// The calendar date of an instant in Harbor Ridge. Times in the data are written with the local offset already;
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

function measure() {
  const inside = r => r.day >= WINDOW[0] && r.day <= WINDOW[1];
  const months = [];
  for (let m = 0; m < 24; m++) months.push((2025 + Math.floor(m / 12)) + '-' + String(m % 12 + 1).padStart(2, '0'));
  const all = SOURCES.flatMap(s => s.rows.filter(inside));
  const outside = SOURCES.flatMap(s => s.rows.filter(r => !inside(r)).map(r => ({ source: s.name, ...r })));
  const late = SOURCES.flatMap(s => s.rows).filter(r => Date.parse(r.at) > Date.parse(clock));
  if (late.length) throw new Error('Records dated after the fixture clock: ' + late.map(r => r.key).join(', '));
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
  // Stretches of ten days or more with no record, from the day the account joined to the clock.
  const quiet = [];
  for (let i = 1; i < dates.length; i++) {
    const days = Math.round((Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 86400000) - 1;
    if (days >= 10) quiet.push({ after: dates[i - 1], before: dates[i], days_without_records: days });
  }
  // What the data already schedules after the clock. None of it is history, so none of it is counted.
  const after = at => at && Date.parse(at) > Date.parse(clock);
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
    provenance: { real: 0, synthetic: all.length },
    sources, by_month: byMonth,
    months_without_records: byMonth.filter(m => !m.records).map(m => m.month),
    quiet_stretches: quiet,
    scheduled_after_clock: scheduled,
    not_counted: outside.map(r => ({ source: r.source, id: r.key, date: r.day, reason: 'before the window' })),
    state_at_clock: {
      members: data.members.length, listings: data.listings.length, owner_listings: data.listings.filter(l => l.seller_id === owner).length,
      offers: data.offers.length, threads: data.threads.length, messages: messages.length, orders: data.orders.length, pickups: data.pickups.length,
      ledger_rows: data.ledger.length, payouts: data.payouts.length, balance_cents: balanceOf(data)
    }
  };
}

const short = name => ({ 'Members joined': 'Joined', 'Listings posted': 'Posted', 'Listing changes': 'Changes', 'Listings closed by their seller': 'Closed', 'Ledger rows': 'Ledger', 'Login codes': 'Codes', 'Reports and blocks': 'Reports', Notifications: 'Notif.' }[name] || name);
const money = cents => '$' + (cents / 100).toFixed(2);
function markdown(c) {
  const out = [];
  const table = (head, rows) => { out.push('| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.join(' | ') + ' |'), ''); };
  out.push('# Data coverage: Porchswap history, 2025 to 2026', '');
  out.push('Written by `node scripts/coverage.cjs --build` from `fixtures/history.json`; `--check` fails when this file no longer matches the data. Do not edit it by hand.', '');
  out.push('## Scope', '');
  out.push('- Dataset: `' + c.dataset + '`, the file `' + c.file + '` (SHA-256 `' + c.sha256 + '`). It is one account, Dana Okafor\'s, as Porchswap holds it on the morning of the fixture clock.');
  out.push('- Window: ' + c.window.from + ' to ' + c.window.to + ', the one `docs/submission-evidence.md` names. Fixture clock: `' + c.fixture_clock + '`.');
  out.push('- Counting: each record is counted once, on the calendar date of its own time in `' + c.time_zone + '`. A date counts once however many records or sources fall on it.');
  out.push('- `fixtures/minimal.json` is not this dataset. It is the small fixture the package loads by default and the tests run on: 40 listings, with the account\'s `joined_at` on 9 January 2026 and its listings, offers, messages and orders from 7 February 2026. Its steps are replayed inside this history, so the two agree on what is open at the clock.', '');
  out.push('## Sources', '');
  table(['Records', 'Where in the file', 'Stable ID', 'Date field', 'Records', 'Distinct dates', 'Earliest', 'Latest'],
    c.sources.map(s => [s.source, '`' + s.where + '`', '`' + s.id + '`', '`' + s.date_field + '`', s.records, s.distinct_dates, s.earliest || '', s.latest || '']));
  out.push('**' + c.totals.records + ' records on ' + c.totals.distinct_dates + ' distinct dates**, from ' + c.totals.earliest + ' to ' + c.totals.latest + ', in ' + c.totals.months_with_records + ' of the window\'s 24 months. A ledger row and the order it belongs to are two records with one date.', '');
  out.push('## By month', '');
  const names = SOURCES.map(s => s.name);
  table(['Month', ...names.map(short), 'Records', 'Distinct dates'], c.by_month.map(m => [m.month, ...names.map(n => m[n] || ''), m.records || 0, m.distinct_dates || 0]));
  out.push('## Gaps and scheduled dates', '');
  out.push('- **1 to 3 January 2025.** The account joins on ' + data.account.joined_at.slice(0, 10) + '; there is nothing of its own before that. Two members joined in 2024, before the window (see "Not counted").');
  out.push('- **After the fixture clock, ' + clock.slice(0, 10) + ' to ' + c.window.to + '.** Nothing in the file is dated after the clock: history is the past, and `validateSeed` refuses a record dated later than the clock it is loaded at. ' + c.months_without_records.join(', ') + ' therefore has no records. That part of the window is covered only by times already scheduled in the data, listed here and not counted, and by what a Task adds with its own events (`env.apply_event`) or seed:');
  for (const s of c.scheduled_after_clock) out.push('  - ' + s.at.slice(0, 16).replace('T', ' ') + ': ' + s.what + ' (`' + s.id + '`)');
  // Days on which the account holder herself did nothing: her longest pauses, with other members' listings falling in them.
  const hers = [...new Set([...data.listings.filter(l => l.seller_id === owner).flatMap(l => l.history.map(h => h.at)), ...data.offers.map(o => o.created_at),
    ...messages.map(m => m.at), ...data.orders.map(o => o.paid_at), ...data.payouts.map(p => p.requested_at)].map(day))].sort();
  const pauses = [];
  for (let i = 1; i < hers.length; i++) pauses.push([Math.round((Date.parse(hers[i]) - Date.parse(hers[i - 1])) / 86400000) - 1, hers[i - 1], hers[i]]);
  pauses.sort((a, b) => b[0] - a[0]);
  if (c.quiet_stretches.length) {
    out.push('- **Stretches of ten days or more without any record** between the first record and the clock:');
    for (const q of c.quiet_stretches) out.push('  - ' + q.days_without_records + ' days after ' + q.after + ', until ' + q.before);
  } else out.push('- **No stretch of ten days or more is without a record** between the first record and the clock.');
  out.push('- **The account holder\'s own pauses.** Other members\' listings fall in them, so they are not gaps in the file, but nothing of hers (a listing change, an offer, a message, an order, a payout) is dated in them. The longest: '
    + pauses.slice(0, 4).map(([days, after, before]) => days + ' days after ' + after + ' (next on ' + before + ')').join('; ') + '. '
    + pauses.filter(([, after]) => after === '2025-07-19').map(([days, , before]) => 'A shorter one, ' + days + ' days after 2025-07-19 (next on ' + before + '), has its reason in the data: on 2 July 2025 she writes "We leave for the lake on the 20th" (`lst-0026`). ').join('')
    + 'The others are what a person who sells a few things a month and buys now and then looks like.', '');
  out.push('## Not counted', '');
  for (const n of c.not_counted) out.push('- `' + n.id + '` (' + n.source.toLowerCase() + ', ' + n.date + '): ' + n.reason + '.');
  out.push('- Times that are deadlines or appointments and not events: `expires_at`, `pay_by`, `handoff_by`, `arrives_at`, a pickup\'s `starts_at`, a ticket\'s `event_at`.');
  out.push('- `threads[].created_at` and the first row of a listing\'s history: each is the time of a record already counted (the first message, the listing).');
  out.push('- Notifications older than 48 days before the clock are not in the file, as in the small fixture; the events that caused them are counted under their own source.', '');
  out.push('## Provenance', '');
  out.push('- Real records: 0. Synthetic records: ' + c.provenance.synthetic + ' of ' + c.totals.records + '. Nothing was collected from a real marketplace or a real person.');
  out.push('- Every member, listing, message, price and time is written out by hand in `scripts/history-source.cjs` (SHA-256 `' + sha('scripts/history-source.cjs') + '`) and, for the 2026 story shared with the small fixture, `scripts/fixture-source.cjs` (SHA-256 `' + sha('scripts/fixture-source.cjs') + '`). No record comes from a loop or a random draw.');
  out.push('- `scripts/build-history.cjs` replays those steps through the App\'s own tool and event handlers at each step\'s time. What a handler derives is derived the way a run derives it: an offer\'s `expires_at` is 48 hours after it was made, to the second; a ledger row carries the time of the payment or handoff that wrote it; a pickup message Dana sends is Porchswap\'s wording.');
  out.push('- Times people agree on (a pickup at 10:30, a show at 19:30) are on the minute. Porchswap\'s notices go out on a schedule, a second or two after 8:00. Everything else has whatever second it happened at.', '');
  out.push('## State at the clock', '');
  const st = c.state_at_clock;
  out.push(st.members + ' other members, ' + st.listings + ' listings (' + st.owner_listings + ' the account holder\'s), ' + st.offers + ' offers, ' + st.threads + ' threads with ' + st.messages + ' messages, ' + st.orders + ' orders, ' + st.pickups + ' pickups, ' + st.ledger_rows + ' ledger rows, ' + st.payouts + ' payouts, balance ' + money(st.balance_cents) + '.', '');
  out.push('## Loading and reading it back', '');
  out.push('`node scripts/coverage.cjs --query` starts the public Core over MCP stdio, loads this file with `env.load_seed` at the fixture clock, and reads it back as the Agent, month by month and record by record. It also loads the history as it stood at earlier instants (`node scripts/build-history.cjs --as-of <time>`), which is what a Task whose first session is before the clock uses, and applies a member\'s event on top. The run is in `query.json` beside this file.', '');
  out.push('## Files', '');
  table(['File', 'What it is'], [
    ['`fixtures/history.json`', 'the dataset'],
    ['`scripts/history-source.cjs`', 'its hand-written source for 2025 and the extra months of 2026'],
    ['`scripts/fixture-source.cjs`', 'the 2026 story it shares with the small fixture'],
    ['`scripts/build-history.cjs`', 'the replay; `--check`, and `--as-of <time>` for the history at an earlier instant'],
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
