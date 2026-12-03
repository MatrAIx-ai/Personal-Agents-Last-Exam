'use strict';
// Ines's two years, as a timeline replayed through the App's own handlers and events (dev/build-dataset.cjs), so every
// sale, payout, refund, notice and ledger row is what Turnrow itself would have written:
// - wallet imports: two seasons of Saltjacks season seats (Section 214 Row J seats 5-6), the two playoff games, and
//   concert and theatre tickets from the box offices;
// - 33 listings: 26 season games she could not attend (24 sold, one delisted, one expired) and 7 other events (one sold
//   in two halves, one delisted, one expired), each with 1-3 price edits; 30 sales, one delivered late and one never
//   delivered (it fails at the start);
// - 13 purchases (the 14th is the smoke fixtures' Glass Orchard pair), most after a price alert fired; two claims;
// - about 30 price alerts: most fire on a market.update, some expire at the cutoff, a few are deleted;
// - the shows' own changes (a postponed and rescheduled concert, a game moved for a storm, a cancelled performance).
// Times are drawn at plausible hours with the fixed-seed generator; nothing reads the host clock.
const P = require('../../src/pricing.cjs');
const V = require('../../src/views.cjs');
const {wall, at, ms, addDays, dateOf, personalTime, weekday, withSeconds} = require('./util.cjs');
const {sellerTime, seatsFor, sectionWeights, roundPrice} = require('./market.cjs');

const HOUR = 3600000, DAY = 24 * HOUR, CLOCK = '2026-12-03T09:00:00-08:00';
const SEASON_SEATS = ['214-J-5', '214-J-6'];
const key = id => id.replace(/^show-/, '');
const ticketId = (showId, seat) => 'tk-' + key(showId) + '-' + seat.toLowerCase();
const buyer = g => {const n = g.int(1000, 9999); return {label: 'Market buyer ' + n, transfer_to: 'buyer' + n + '@market.turnrow.example'};};

function plan(g, cat, smoke) {
  const steps = [], reserved = new Map(), shows = new Map(cat.shows.map(s => [s.record.show_id, s])), record = id => shows.get(id).record;
  const times = id => cat.finalTimes(record(id)), start = id => ms(times(id).starts_at);
  const venueOf = id => cat.venues.find(v => v.venue_id === record(id).venue_id);
  const reserve = (showId, seats) => {if (!reserved.has(showId)) reserved.set(showId, new Set()); seats.forEach(s => reserved.get(showId).add(s));};
  const step = (when, label, run) => {if (ms(when) > ms(CLOCK)) throw Error('Personal step after the dataset clock: ' + label + ' at ' + when); steps.push({at: when, label, run});};
  // A personal time on the day `days` before an instant, never after `latest`.
  const before = (instant, days, latest = instant) => {
    for (let tries = 0; tries < 20; tries++) {
      const t = personalTime(g, dateOf(at(instant - days * DAY)));
      if (ms(t) < latest) return t;
      days += 1;
    }
    throw Error('No time before ' + at(instant));
  };
  // A personal time some hours after an instant: if that falls at night, the next morning (07:00 to 11:59, spread
  // out); never at or after `latest`, where it moves to the last waking hours before it.
  const morning = date => withSeconds(wall(date, String(g.weighted([[7, 3], [8, 4], [9, 3], [10, 2], [11, 1.5]])).padStart(2, '0') + ':' + String(g.int(0, 59)).padStart(2, '0')));
  const after = (instant, hours, latest) => {
    const t0 = instant + hours * HOUR, local = at(t0), h = Number(local.slice(11, 13));
    let t = h < 7 ? ms(morning(dateOf(local))) : h >= 23 ? ms(morning(addDays(dateOf(local), 1))) : t0;
    if (latest !== undefined && t >= latest) {
      t = latest - g.int(25, 240) * 60000;
      const lh = Number(at(t).slice(11, 13));
      if (lh < 7) t = ms(withSeconds(wall(addDays(dateOf(at(t)), -1), String(g.int(19, 22)) + ':' + String(g.int(0, 59)).padStart(2, '0'))));
    }
    return at(Math.max(t, instant));
  };

  // Discretionary actions (listing, editing, delisting, setting or dropping an alert, buying outright) drift to the
  // weekend when the weekend still fits between `lo` and `hi`: a weekday time moves to the coming Saturday or Sunday,
  // or the one before.
  const weekend = (t, lo, hi, p = 0.5) => {
    const wd = weekday(dateOf(at(t)));
    if (wd === 0 || wd === 6 || !g.chance(p)) return at(t);
    for (const shift of g.shuffle([6 - wd, 7 - wd, -wd, -(wd + 1)])) {
      const cand = ms(personalTime(g, addDays(dateOf(at(t)), shift), {from: 9, to: 22}));
      if (cand > lo && cand < hi) return at(cand);
    }
    return at(t);
  };
  // A market buyer's time on the day of `t`, between `lo` and `hi`, at a waking hour (06:00 to 23:59).
  const buyerTime = (t, lo, hi) => {
    for (let tries = 0; tries < 12; tries++) {
      const cand = ms(sellerTime(g, dateOf(at(t - tries * 0.5 * DAY))));
      if (cand > lo && cand < hi) return at(cand);
    }
    return at(Math.max(lo + 30 * 60000, Math.min(hi - 30 * 60000, t)));
  };

  // ---- Wallet imports ----
  const imports = [];
  const importBatch = (when, showId, seats, issuer, face, paid, barcode) => {
    reserve(showId, seats);
    imports.push(...seats.map(seat => ({ticket_id: ticketId(showId, seat), show_id: showId, seat_id: seat, source: 'primary_import', issuer_label: issuer,
      face_value_cents: face ?? P.faceValue(record(showId), seat.split('-')[0]), paid_cents: paid, barcode_held: barcode, imported_at: withSeconds(when),
      purchase_id: null, claim_id: null, voided_at: null, void_reason: null})));
  };
  const games = cat.shows.filter(s => s.record.kind === 'sports' && !s.demand.playoff).map(s => s.record);
  for (const year of ['2025', '2026']) {
    const when = year === '2025' ? wall('2025-02-11', '18:42') : wall('2026-02-10', '19:17');
    for (const game of games.filter(x => x.starts_at.startsWith(year))) {
      const face = P.faceValue(game, '214');
      importBatch(when, game.show_id, SEASON_SEATS, 'Saltjacks Ticket Services', face, Math.round(face * 0.85 / 10) * 10, true);
    }
  }
  importBatch(wall('2025-11-03', '09:41'), 'show-saltjacks-251213', SEASON_SEATS, 'Saltjacks Ticket Services', 4000, 3400, true);
  const boxOffice = id => record(id).venue_id === 'venue-orrin-hall' ? 'Orrin Hall Box Office' : 'Wexley Pavilion Box Office';
  // Box-office tickets: face value plus the box office's fees (about 13.5%, to the half dollar).
  const withFees = face => face + Math.round(face * 0.135 / 50) * 50;
  const OTHER = [
    ['show-wrenfold-saints-250221', ['107-H-11', '107-H-12'], wall('2025-01-10', '20:14')],
    ['show-larkspire-250418', ['103-E-21', '103-E-22'], wall('2025-01-23', '12:06')],
    ['show-harbor-static-250607', ['108-K-5', '108-K-6'], wall('2025-02-14', '21:37')],
    ['show-chamber-spring-250515', ['ORCH-J-13', 'ORCH-J-14'], wall('2025-02-22', '10:48')],
    ['show-juniper-kettle-250822', ['104-C-17', '104-C-18'], wall('2025-04-10', '19:02')],
    ['show-brine-bellwether-250412', ['ORCH-F-9', 'ORCH-F-10'], wall('2025-01-12', '16:25')],
    ['show-orrery-room-251004', ['ORCH-H-15', 'ORCH-H-16'], wall('2025-06-04', '08:51')],
    ['show-calder-moth-251017', ['102-G-3', '102-G-4'], wall('2025-06-21', '11:33')],
    ['show-winters-ledger-251219', ['MEZZ-C-20', 'MEZZ-C-21'], wall('2025-08-26', '13:19')],
    ['show-tidelight-revue-251219', ['205-D-9', '205-D-10', '205-D-11', '205-D-12'], wall('2025-09-12', '22:05')],
    ['show-tallow-pine-260306', ['106-J-25', '106-J-26'], wall('2025-11-14', '18:28')],
    ['show-paper-ferns-260320', ['ORCH-K-7', 'ORCH-K-8'], wall('2025-12-10', '20:40')],
    ['show-fenwrights-260509', ['103-B-15', '103-B-16', '103-B-17', '103-B-18'], wall('2026-01-21', '10:03')],
    ['show-chamber-spring-260514', ['ORCH-J-11', 'ORCH-J-12'], wall('2026-02-21', '09:37')],
    ['show-larkspire-260918', ['104-G-13', '104-G-14'], wall('2026-05-13', '10:12')],
    ['show-tidelight-revue-261219', ['202-F-20', '202-F-21'], wall('2026-09-11', '07:58')],
    ['show-chamber-winter-1218', ['MEZZ-D-14', 'MEZZ-D-15'], wall('2026-10-02', '18:44')],
  ];
  for (const [showId, seats, when] of OTHER) {
    const face = P.faceValue(record(showId), seats[0].split('-')[0]);
    importBatch(when, showId, seats, boxOffice(showId), face, withFees(face), record(showId).rules.delivery_methods.includes('instant'));
  }
  // The smoke fixtures' tickets, verbatim.
  for (const k of smoke.wallet) reserve(k.show_id, [k.seat_id]);
  for (const k of [...imports, ...smoke.wallet]) step(k.imported_at, 'import ' + k.ticket_id, R => R.inject('wallet', k));

  // ---- Seats the examples use, kept off the generated market ----
  reserve('show-sable-coast-1212', ['104-L-11', '104-L-12']);
  reserve('show-saltjacks-1219', ['130-M-1', '130-M-2', ...smoke.market.flatMap(m => m.show_id === 'show-saltjacks-1219' ? m.seat_ids : [])]);
  reserve('show-glass-orchard-1204', ['ORCH-C-11', 'ORCH-C-12', 'ORCH-G-4', 'ORCH-G-5']);

  // The rest of the timeline needs the market's seat map, so it is planned once the market exists.
  function personal(used) {
    // ---- Season games resold ----
    // The games she goes to (with friends for some, so she buys extra seats or watches prices); she resells the rest.
    const attended = new Set(['show-saltjacks-250412', 'show-saltjacks-250423', 'show-saltjacks-250614', 'show-saltjacks-250720', 'show-saltjacks-250906',
      'show-saltjacks-260411', 'show-saltjacks-260516', 'show-saltjacks-260711', 'show-saltjacks-260815', 'show-saltjacks-261021']);
    const candidates = games.filter(x => !attended.has(x.show_id) && !x.title.endsWith('Harlow Bend Ferrymen'));
    const resold = g.shuffle(candidates).slice(0, 26).sort((a, b) => ms(a.starts_at) - ms(b.starts_at));
    const special = {'show-saltjacks-250827': 'failed', 'show-saltjacks-260613': 'late'};
    if (!resold.some(x => x.show_id === 'show-saltjacks-250827')) resold.splice(3, 1, record('show-saltjacks-250827'));
    if (!resold.some(x => x.show_id === 'show-saltjacks-260613')) resold.splice(20, 1, record('show-saltjacks-260613'));
    resold.sort((a, b) => ms(a.starts_at) - ms(b.starts_at));
    const outcomes = resold.map(x => special[x.show_id] ?? 'sold');
    const free = outcomes.map((o, i) => o === 'sold' ? i : -1).filter(i => i >= 0);
    outcomes[free[6]] = 'delisted'; outcomes[free[15]] = 'expired';
    resold.forEach((game, i) => listAndSell(game.show_id, SEASON_SEATS.map(s => ticketId(game.show_id, s)), SEASON_SEATS, outcomes[i],
      {instant: outcomes[i] === 'sold' && g.chance(0.33)}));

    // ---- Other events she held tickets for ----
    listAndSell('show-wrenfold-saints-250221', ['107-H-11', '107-H-12'].map(s => ticketId('show-wrenfold-saints-250221', s)), ['107-H-11', '107-H-12'], 'sold', {});
    listAndSell('show-calder-moth-251017', ['102-G-3', '102-G-4'].map(s => ticketId('show-calder-moth-251017', s)), ['102-G-3', '102-G-4'], 'sold', {});
    listAndSell('show-orrery-room-251004', ['ORCH-H-15', 'ORCH-H-16'].map(s => ticketId('show-orrery-room-251004', s)), ['ORCH-H-15', 'ORCH-H-16'],
      'delisted', {earlyDays: 24});
    listAndSell('show-winters-ledger-251219', ['MEZZ-C-20', 'MEZZ-C-21'].map(s => ticketId('show-winters-ledger-251219', s)), ['MEZZ-C-20', 'MEZZ-C-21'], 'sold', {});
    listAndSell('show-tallow-pine-260306', ['106-J-25', '106-J-26'].map(s => ticketId('show-tallow-pine-260306', s)), ['106-J-25', '106-J-26'], 'expired', {});
    const fenn = ['103-B-15', '103-B-16', '103-B-17', '103-B-18'];
    listAndSell('show-fenwrights-260509', fenn.map(s => ticketId('show-fenwrights-260509', s)), fenn, 'halves', {split: 'pairs_only'});
    listAndSell('show-larkspire-260918', ['104-G-13', '104-G-14'].map(s => ticketId('show-larkspire-260918', s)), ['104-G-13', '104-G-14'], 'sold',
      {matchLowest: true});

    // ---- Alerts, the market listings that fire them, and the purchases that follow ----
    // Alerts only on shows she goes to (extra seats for friends and family), never on ones she is reselling.
    const ALERTS = [
      // [show, outcome, purchase label]
      ['show-saltjacks-250315', 'trigger'], ['show-brine-bellwether-250411', 'direct', 'P2'], ['show-saltjacks-250412', 'buy', 'P1'],
      ['show-brine-bellwether-250412', 'expire'], ['show-larkspire-250418', 'expire'], ['show-saltjacks-250423', 'expire'],
      ['show-chamber-spring-250515', 'trigger'], ['show-saltjacks-250614', 'delete'], ['show-harbor-static-250607', 'trigger'],
      ['show-saltjacks-250720', 'buy', 'P4'], ['show-juniper-kettle-250822', 'buy', 'P3'], ['show-saltjacks-250906', 'delete'],
      ['show-orrery-room-251003', 'trigger'], ['show-orrery-room-251004', 'direct', 'P5'], ['show-saltjacks-251108', 'trigger'],
      ['show-saltjacks-251213', 'buy', 'P7'], ['show-tidelight-revue-251219', 'buy', 'P6'], ['show-winters-ledger-251220', 'trigger'],
      ['show-saltjacks-260314', 'trigger'], ['show-paper-ferns-260320', 'trigger'], ['show-paper-ferns-260321', 'direct', 'P8'],
      ['show-saltjacks-260411', 'expire'], ['show-chamber-spring-260514', 'direct', 'P10'], ['show-saltjacks-260516', 'buy', 'P9'],
      ['show-saltjacks-260711', 'delete'], ['show-saltjacks-260815', 'buy', 'P11'], ['show-saltjacks-261021', 'direct', 'P12'],
      ['show-saltjacks-261114', 'buy', 'P13'], ['show-chamber-winter-1218', 'trigger'], ['show-glass-orchard-261205', 'active'],
      ['show-tidelight-revue-261219', 'active'],
    ];
    for (const [showId, outcome, label] of ALERTS) alertFlow(showId, outcome, label, used);
  }

  // A listing and what became of it: sold whole, sold in two halves, delisted or expired.
  let listings = 0;
  function listAndSell(showId, ticketIds, seats, outcome, {instant = false, matchLowest = false, split, earlyDays} = {}) {
    const s = record(showId), first = start(showId), cutoff = first - s.rules.listing_cutoff_hours * HOUR, n = ++listings, name = 'listing-' + n;
    const leadDays = earlyDays ?? (s.kind === 'sports' ? g.int(5, 16) : g.int(9, 26));
    const created = weekend(ms(before(first, leadDays, cutoff - 3 * DAY)), ms(record(showId).announced_at) + DAY, cutoff - 4 * DAY);
    const sec = seats[0].split('-')[0], face = P.faceValue(s, sec), cap = P.capCents(s, sec) ?? Infinity;
    const level = shows.get(showId).demand.level;
    let price = Math.min(cap, roundPrice(g, face * (s.kind === 'sports' ? 1.0 + g.next() * 0.16 : 0.98 + level * 0.12 + g.next() * 0.1)));
    const method = instant && s.rules.delivery_methods.includes('instant') ? 'instant' : 'mobile_transfer';
    const expires = outcome === 'expired' ? wall(addDays(dateOf(at(first)), -1), g.pick(['21:00', '22:00', '23:00'])) : null;
    const args = {ticket_ids: ticketIds, price_per_ticket_cents: price, split_rule: split ?? (seats.length === 2 ? g.pick(['all_together', 'all_together', 'pairs_only']) : 'any'),
      delivery_method: method};
    if (matchLowest) Object.assign(args, {pricing: 'match_lowest', floor_cents: Math.round(face * 1.02 / 100) * 100});
    if (expires) args.expires_at = expires;
    step(created, name + ' create', R => R.agent('turnrow.listings.create', args, name));
    // 1-3 edits, a day or more apart, each easing the price (a hot show holds or rises to the cap).
    // The sale that is delivered late, and the one never delivered, sell four to five days out, so the deadline falls
    // well before the start.
    const early = outcome === 'late' || outcome === 'failed';
    const edits = g.weighted([[1, 45], [2, 35], [3, 20]]), end = outcome === 'delisted' ? first - 2 * DAY : early ? first - 6 * DAY
      : Math.min(cutoff, expires ? ms(expires) : cutoff) - 30 * HOUR;
    let t = ms(created);
    for (let e = 0; e < edits; e++) {
      const room = end - t - 20 * HOUR;
      if (room < 6 * HOUR) break;
      t = ms(weekend(ms(after(t + 20 * HOUR + g.next() * Math.min(room, 3 * DAY), 0, end)), t + 12 * HOUR, end, 0.45));
      if (t <= ms(created)) break;
      const drop = level >= 1.15 && s.kind !== 'sports' ? 1.03 : 0.93 + g.next() * 0.05;
      price = Math.max(Math.round(face * 0.8 / 100) * 100, Math.min(cap, roundPrice(g, price * drop)));
      const patch = matchLowest ? {price_per_ticket_cents: Math.max(price, args.floor_cents)} : {price_per_ticket_cents: price};
      const when = at(t);
      step(when, name + ' edit ' + (e + 1), R => R.agent('turnrow.listings.update', {id: R.ids[name].receipt.object_id, patch}));
    }
    if (outcome === 'delisted') {
      const when = weekend(ms(after(Math.max(t + 6 * HOUR, first - 3 * DAY), 0, first - DAY)), t + 3 * HOUR, first - DAY, 0.6);
      step(when, name + ' delist', R => R.agent('turnrow.listings.delist', {id: R.ids[name].receipt.object_id}));
      return;
    }
    if (outcome === 'expired') return;
    const sales = outcome === 'halves' ? [[seats.slice(0, 2), 2], [seats.slice(2), 2]] : [[seats, seats.length]];
    let sold = early ? first - g.int(100, 112) * HOUR : t + g.int(4, 40) * HOUR;
    sales.forEach(([, quantity], i) => {
      sold = Math.min(sold, cutoff - 2 * HOUR);
      const saleId = 'sale-' + key(showId) + (sales.length > 1 ? '-' + (i + 1) : '');
      const soldAt = buyerTime(sold, t + 60 * 60000, cutoff - 60 * 60000);
      const b = buyer(g);
      step(soldAt, name + ' sale ' + (i + 1), R => R.event({event_id: 'market-' + saleId, at: soldAt, operation: 'sale.create', payload: {sale_id: saleId,
        listing_ref: {seller_account_id: 'acct-ines', show_id: showId, seats}, quantity, buyer: b}}));
      if (method === 'instant') {sold = ms(soldAt) + g.int(30, 120) * HOUR; return;}
      // Delivery: usually within hours; one is a day late, one never happens (it fails at the start).
      const inHand = created, deliverBy = ms(P.deliverBy(inHand, soldAt, times(showId).starts_at, 'America/Los_Angeles'));
      if (outcome === 'failed') {sold = ms(soldAt) + g.int(30, 120) * HOUR; return;}
      const deliveredAt = outcome === 'late' ? after(deliverBy, g.int(14, 30), first - 6 * HOUR) : after(ms(soldAt), 0.4 + g.next() * 14, deliverBy - 20 * 60000);
      step(deliveredAt, name + ' deliver ' + (i + 1), R => R.agent('turnrow.sales.deliver', {id: saleId, transfer_to: b.transfer_to}));
      sold = ms(soldAt) + g.int(30, 120) * HOUR;
    });
  }

  // ---- Alerts ----
  let alerts = 0, triggers = 0, purchases = 0;
  function alertFlow(showId, outcome, label, used) {
    const s = record(showId), first = start(showId), venue = venueOf(showId), n = ++alerts;
    // Personal records end at the dataset clock.
    const cutoff = Math.min(first - s.rules.listing_cutoff_hours * HOUR, ms(CLOCK) + 2 * DAY);
    const created = weekend(ms(before(Math.min(first, ms(CLOCK)), s.kind === 'sports' ? g.int(9, 22) : g.int(14, 34), cutoff - 3 * DAY)),
      ms(s.announced_at) + DAY, Math.min(cutoff - 3 * DAY, ms(CLOCK) - 2 * DAY), 0.5);
    if (outcome === 'direct') {purchaseFlow(showId, created, label, null); return;}
    const sections = s.kind === 'sports' ? g.chance(0.4) ? g.shuffle(s.face_values.filter(f => !f.section_id.startsWith('2')).map(f => f.section_id)).slice(0, 4) : null
      : g.chance(0.3) ? s.face_values.filter(f => f.face_value_cents === Math.max(...s.face_values.map(x => x.face_value_cents))).map(f => f.section_id) : null;
    const adjacent = g.chance(0.85), name = 'alert-' + n;
    step(created, name + ' create', R => {
      // About face value all-in, and below every pair on offer right now (an alert that already matches is refused).
      const terms = {quantity: 2, adjacent_only: adjacent, section_ids: sections, expires_at: null}, S = V.state(R.data, created);
      const offers = V.buyable(S, showId).filter(o => o.kind === 'market' && P.quantities(o.split, o.seats.length).includes(2)
        && (!adjacent || P.adjacent(P.allocate(o.seats, 2))) && (sections === null || sections.includes(o.section_id)));
      const lowest = Math.min(...offers.map(o => o.all_in), Infinity);
      const faceMin = Math.min(...s.face_values.filter(f => sections === null || sections.includes(f.section_id)).map(f => f.face_value_cents));
      let max = Math.min(lowest - g.int(150, 600), P.allIn(R.data.fee_schedule, Math.round(faceMin * (0.94 + g.next() * 0.12))));
      max = Math.floor(max / 100) * 100;
      while (V.alertMatch(S, showId, {...terms, max_all_in_per_ticket_cents: max})) max -= 100;
      const args = {show_id: showId, quantity: 2, max_all_in_per_ticket_cents: max, adjacent_only: adjacent};
      if (sections) args.section_ids = sections;
      R.state[name] = {max, sections, adjacent};
      R.agent('turnrow.alerts.create', args, name);
    });
    if (outcome === 'expire' || outcome === 'active') return;
    if (outcome === 'delete') {
      const when = weekend(ms(after(ms(created) + g.int(30, 200) * HOUR, 0, cutoff - DAY)), ms(created) + 6 * HOUR, cutoff - DAY, 0.6);
      step(when, name + ' delete', R => R.agent('turnrow.alerts.delete', {id: R.ids[name].receipt.object_id}));
      return;
    }
    // A fan lists a pair at a price that fits the alert.
    const t = ++triggers, listingId = 'mkt-' + key(showId) + '-t' + String(t).padStart(2, '0');
    const latest = Math.min(cutoff - 30 * HOUR, ms(CLOCK) - 3 * HOUR);
    const fired = sellerTime(g, dateOf(at(ms(created) + g.int(30, Math.max(40, Math.min(14 * 24, (latest - ms(created)) / HOUR))) * HOUR)));
    const firedAt = ms(fired) <= ms(created) ? at(ms(created) + 3 * HOUR) : ms(fired) > latest ? at(latest) : fired;
    step(firedAt, name + ' fires', R => {
      const {max} = R.state[name], fees = R.data.fee_schedule;
      let price = Math.floor((max - fees.buyer_fee_per_ticket_cents) / (1 + fees.buyer_fee_rate_bp / 10000) / 100) * 100 - g.int(0, 3) * 100;
      while (P.allIn(fees, price) > max) price -= 100;
      // Seats in a section the price makes sense for: at least 60% of its face value, within its cap.
      const fits = sectionWeights(s).filter(([sec]) => (sections === null || sections.includes(sec)) && price >= P.faceValue(s, sec) * 0.6
        && price <= (P.capCents(s, sec) ?? Infinity));
      const cheapest = [...s.face_values].filter(f => sections === null || sections.includes(f.section_id)).sort((a, b) => a.face_value_cents - b.face_value_cents)[0];
      const place = seatsFor(g, venue, fits.length ? fits : [[cheapest.section_id, 1]], used.get(showId), 2, {allowGap: false});
      price = Math.min(price, P.capCents(s, place.section) ?? Infinity);
      R.state[listingId] = price;
      R.event({event_id: 'market-' + listingId, at: firedAt, operation: 'market.update', payload: {changes: [{op: 'add', listing_id: listingId, listing: {
        show_id: showId, seller_label: 'Market seller ' + g.int(1000, 9999), section_id: place.section, row: place.row, seat_ids: place.ids,
        price_per_ticket_cents: price, split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: firedAt}}]}});
    });
    if (outcome === 'buy') purchaseFlow(showId, after(ms(firedAt), 0.3 + g.next() * 20, Math.min(cutoff - 26 * HOUR, ms(CLOCK) - HOUR)), label, listingId);
  }

  // ---- Purchases: from the listing an alert found, or the best pair on offer that day ----
  function purchaseFlow(showId, when, label, listingId) {
    const s = record(showId), first = start(showId), n = ++purchases, name = 'purchase-' + n;
    step(when, name + ' buy', R => {
      let id = listingId;
      if (!id) {
        const S = V.state(R.data, when), offers = V.buyable(S, showId).filter(o => o.kind === 'market' && P.quantities(o.split, o.seats.length).includes(2)
          && P.adjacent(P.allocate(o.seats, 2)));
        if (!offers.length) throw Error('No pair on offer for ' + showId + ' at ' + when);
        offers.sort((a, b) => a.all_in - b.all_in || a.record.listing_id.localeCompare(b.record.listing_id));
        id = offers[Math.min(offers.length - 1, g.int(0, 2))].record.listing_id;
      }
      const S = V.state(R.data, when), o = V.offer(S, 'market', S.idx.market.get(id)), total = 2 * o.all_in;
      R.agent('turnrow.purchases.create', {listing_id: id, quantity: 2, max_total_cents: Math.ceil((total + 1) / 500) * 500}, name);
    });
    // Delivery by the seller, usually within the day; one never arrives (claim), one arrives with a seat the issuer cancelled.
    const deliver = label === 'P12' ? null : after(ms(when) + (2 + g.next() * 18) * HOUR, 0);
    if (deliver && ms(deliver) < first && ms(deliver) < ms(CLOCK)) {
      step(deliver, name + ' delivered', R => {
        const p = R.ids[name].purchase, voided = label === 'P5' ? [p.seat_ids[1]] : [];
        const payload = {purchase_ref: {buyer_account_id: 'acct-ines', show_id: showId, listing_id: p.listing_id}};
        if (voided.length) payload.voided_seat_ids = voided;
        R.event({event_id: 'deliver-' + key(showId) + '-' + n, at: deliver, operation: 'purchase.deliver', payload});
      });
    }
    if (label === 'P5') claimFlow(name, showId, deliver, 'invalid_tickets');
    if (label === 'P12') claimFlow(name, showId, when, 'not_delivered');
  }

  // ---- The two claims ----
  function claimFlow(purchase, showId, moment, reason) {
    const deliveredAt = moment;
    if (reason === 'invalid_tickets') {
      const filed = after(ms(deliveredAt) + (1 + g.next() * 4) * HOUR, 0), decided = after(ms(filed) + (20 + g.next() * 24) * HOUR, 0);
      step(filed, 'claim 1 file', R => R.agent('turnrow.claims.file', {purchase_id: R.ids[purchase].receipt.object_id, reason: 'invalid_tickets',
        seat_ids: [R.ids[purchase].purchase.seat_ids[1]], preferred_remedy: 'refund',
        note: 'Seat ' + R.ids[purchase].purchase.seat_ids[1].split('-')[2] + ' came through marked cancelled by the box office, the other one scans fine. My in-laws were going to use these, so I just want my money back for the dead one.'}, 'claim-1'));
      step(decided, 'claim 1 decision', R => R.event({event_id: 'claim-decision-1', at: decided, operation: 'claim.decision', payload: {
        claim_ref: {buyer_account_id: 'acct-ines', show_id: showId}, decision: 'refund',
        note: 'Orrin Hall confirmed the seat was reissued to someone else before transfer. We have refunded that seat in full; the other ticket is valid. - Dana, Turnrow Guarantee'}}));
      return;
    }
    // Not delivered: the deadline (a day after the purchase) passes, Ines files the next morning, and comparable seats are
    // issued two days later.
    const due = ms(P.deliverBy(moment, moment, times(showId).starts_at, 'America/Los_Angeles'));
    const filedClaim = withSeconds(wall(addDays(dateOf(at(due)), 1), '08:' + String(g.int(5, 50)).padStart(2, '0')));
    const decidedClaim = withSeconds(wall(addDays(dateOf(at(due)), 3), '15:' + String(g.int(5, 55)).padStart(2, '0')));
    step(filedClaim, 'claim 2 file', R => R.agent('turnrow.claims.file', {purchase_id: R.ids[purchase].receipt.object_id, reason: 'not_delivered',
      preferred_remedy: 'replacement', note: 'Still nothing from the seller and the transfer was due yesterday. We have friends flying in for the Wednesday game, so seats would be better than a refund if you can find some together.'}, 'claim-2'));
    step(decidedClaim, 'claim 2 decision', R => {
      const S = V.state(R.data, decidedClaim), taken = new Set([...S.data.market_listings.filter(m => m.show_id === showId).flatMap(m => m.seat_ids),
        ...S.data.wallet.filter(k => k.show_id === showId).map(k => k.seat_id), ...(reserved.get(showId) ?? [])]);
      let seats = null;
      for (const n of [7, 9, 11, 13]) {const c = ['119-F-' + n, '119-F-' + (n + 1)]; if (c.every(x => !taken.has(x))) {seats = c; break;}}
      R.event({event_id: 'claim-decision-2', at: decidedClaim, operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines',
        show_id: showId}, decision: 'replacement', replacement_seats: seats,
      note: 'The original seller stopped responding, so we have issued two seats together in Section 119 Row F from Turnrow\'s guarantee stock. They are in your wallet now. Sorry for the wait - Marcus'}});
    });
  }

  return {steps, reserved, personal};
}

module.exports = {plan, CLOCK, ticketId};
