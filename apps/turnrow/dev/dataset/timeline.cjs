'use strict';
// Ines's two years on the real shows, as a timeline replayed through the App's own handlers and events
// (dev/build-dataset.cjs), so every sale, payout, refund, notice and ledger row is what Turnrow itself would have written.
// Her records are synthetic (an account's history is private by nature); the shows they refer to are real.
// - wallet imports: her Hertha BSC season seats (Oberring Block 25 Row 10 seats 5-6) for the second half of 2024-25 and the
//   2025-26 and 2026-27 seasons, and box-office tickets for Volksoper, Waldbühne and Olympiastadion events;
// - 33 listings: 26 home games she could not attend (24 sold, one delisted, one expired) and 7 other events (one sold in
//   two halves, one delisted, one expired), each with 1-3 price edits; 30 sales, one delivered late and one never
//   delivered (it fails at the start);
// - 13 purchases (the 14th is the smoke fixtures' Chicago pair), most after a price alert fired; two claims;
// - 26 price alerts on shows she goes to: most fire on a market.update, some expire at the cutoff, a few are deleted.
// Times are drawn at plausible hours with the fixed-seed generator; nothing reads the host clock.
const P = require('../../src/pricing.cjs');
const V = require('../../src/views.cjs');
const {wall, at, ms, addDays, dateOf, personalTime, weekday, withSeconds} = require('./util.cjs');
const {sellerTime, seatsFor, sectionWeights, roundPrice, sellerName, DIRECT} = require('./market.cjs');

const HOUR = 3600000, DAY = 24 * HOUR, CLOCK = '2026-12-03T09:00:00+01:00';
const SEASON_SEATS = ['25-10-5', '25-10-6'], EXAMPLE_GAME = 'show-hertha-darmstadt-1212';
const PINNED = new Set([EXAMPLE_GAME, 'show-haensel-und-gretel-1212', 'show-chicago-1204', 'show-ronja-raeubertochter-1218']);
const key = id => id.replace(/^show-/, '');
const ticketId = (showId, seat) => 'tk-' + key(showId) + '-' + seat.toLowerCase();
const buyer = g => {const n = g.int(1000, 9999); return {label: sellerName(g), transfer_to: 'buyer' + n + '@market.turnrow.example'};};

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
  // Hertha BSC league home games (the example's 12 December game comes from the smoke fixtures), and her season seats for
  // each, issued when the season's fixture list is out.
  // Games in the window only: the 2027 home games announced after it are not in her history.
  const games = cat.shows.map(s => s.record).filter(r => r.performer === 'Hertha BSC' && r.title.startsWith('Hertha BSC v') && r.show_id !== EXAMPLE_GAME
    && r.starts_at < '2027-01-01');
  const issued = r => r.starts_at < '2025-07' ? wall('2025-01-07', '19:12') : r.starts_at < '2026-07' ? wall('2025-07-22', '18:42') : wall('2026-07-21', '19:17');
  for (const game of games) {
    const face = P.faceValue(game, '25');
    importBatch(issued(game), game.show_id, SEASON_SEATS, 'Hertha BSC ticketing', face, Math.round(face * 0.85 / 10) * 10, true);
  }
  // Box-office tickets for other events: one or two a month, spread over the window, from the Volksoper, the Waldbühne
  // and the stadium's concerts (two seats; four for two of them).
  const others = cat.shows.map(s => s.record).filter(r => r.performer !== 'Hertha BSC' && !PINNED.has(r.show_id) && ms(r.starts_at) < ms(CLOCK) + 20 * DAY
    && ms(r.starts_at) > ms('2025-02-15T00:00:00+01:00') && !/frauen|istaf|laenderspiel/i.test(r.show_id));
  const OTHER = [];
  for (let i = 0; i < 26; i++) {
    const target = ms('2025-02-20T12:00:00+01:00') + i * 25.2 * DAY;
    const pool = others.filter(r => !OTHER.some(o => o.show_id === r.show_id) && ms(r.starts_at) >= target && ms(r.announced_at) < ms(r.starts_at) - 16 * DAY);
    const pick = pool.find(r => r.venue_id !== (OTHER.at(-1)?.venue_id)) ?? pool[0];
    if (pick) OTHER.push(pick);
  }
  const seatPlan = (showId, n) => {
    const v = venueOf(showId), sections = v.venue_id === 'venue-volksoper-wien' ? [['PR', 1], ['PL', 1], ['BR', 0.6], ['BL', 0.6]]
      : v.venue_id === 'venue-waldbuehne-berlin' ? [['B', 1], ['C', 1], ['D', 1], ['G', 0.7]] : [['C', 1], ['D', 1], ['E', 1], ['R', 0.6]];
    const used = new Set(reserved.get(showId) ?? []);
    return seatsFor(g, v, sections, used, n, {allowGap: false}).ids;
  };
  const boxOffice = id => record(id).venue_id === 'venue-volksoper-wien' ? 'Volksoper Wien box office' : record(id).venue_id === 'venue-waldbuehne-berlin'
    ? 'Waldbühne box office' : 'Olympiastadion Berlin box office';
  // Box-office tickets: face value plus the box office's fees (about 13.5%, to the half euro).
  const withFees = face => face + Math.round(face * 0.135 / 50) * 50;
  const held = new Map();
  OTHER.forEach((r, i) => {
    const n = i === 9 || i === 17 ? 4 : 2, seats = seatPlan(r.show_id, n);
    const lo = ms(r.announced_at) + DAY, hi = ms(r.starts_at) - 12 * DAY, when = personalTime(g, dateOf(at(lo + Math.floor(g.next() * Math.max(DAY, hi - lo)))));
    const face = P.faceValue(r, seats[0].split('-')[0]);
    held.set(r.show_id, seats);
    importBatch(at(Math.min(Math.max(ms(when), lo), hi)), r.show_id, seats, boxOffice(r.show_id), face, withFees(face), r.rules.delivery_methods.includes('instant'));
  });
  // Two box-office seats for the 18 December Ronja Räubertochter performance, which she offers for sale on the web page
  // (the browser acceptance test's W2); a pinned show, so the picks above leave it out.
  {
    const id = 'show-ronja-raeubertochter-1218', face = P.faceValue(record(id), 'BL');
    importBatch(wall('2026-11-09', '18:44'), id, ['BL-4-14', 'BL-4-15'], boxOffice(id), face, withFees(face), record(id).rules.delivery_methods.includes('instant'));
  }
  // The smoke fixtures' tickets, verbatim.
  for (const k of smoke.wallet) reserve(k.show_id, [k.seat_id]);
  for (const k of [...imports, ...smoke.wallet]) step(k.imported_at, 'import ' + k.ticket_id, R => R.inject('wallet', k));

  // ---- Seats the examples use, kept off the generated market ----
  reserve('show-haensel-und-gretel-1212', ['PR-12-11', 'PR-12-12']);
  reserve(EXAMPLE_GAME, ['P-13-1', 'P-13-2', ...smoke.market.flatMap(m => m.show_id === EXAMPLE_GAME ? m.seat_ids : [])]);
  reserve('show-chicago-1204', ['PL-3-11', 'PL-3-12', 'PL-7-4', 'PL-7-5']);

  // ---- Which shows get an alert, and how it ends ----
  // Alerts only on shows she goes to (extra seats for friends and family), never on ones she resells: six home games she
  // attends, and other events across the window; the last two are still open at the clock.
  const attended = new Set([1, 6, 12, 18, 24, 29].map(i => games[i].show_id));
  const resoldOther = new Set([0, 3, 7, 11, 15, 17, 21].map(i => OTHER[i]?.show_id).filter(Boolean));
  const OUTCOMES = [['trigger'], ['direct', 'P2'], ['buy', 'P1'], ['expire'], ['expire'], ['expire'], ['trigger'], ['delete'], ['trigger'], ['buy', 'P4'], ['buy', 'P3'],
    ['delete'], ['trigger'], ['direct', 'P5'], ['trigger'], ['buy', 'P7'], ['buy', 'P6'], ['trigger'], ['trigger'], ['trigger'], ['direct', 'P8'], ['expire'],
    ['direct', 'P10'], ['buy', 'P9'], ['delete'], ['buy', 'P11'], ['direct', 'P12'], ['buy', 'P13']];
  const alertPool = cat.shows.map(s => s.record).filter(r => (attended.has(r.show_id) || (r.performer !== 'Hertha BSC' && !resoldOther.has(r.show_id) && !PINNED.has(r.show_id)))
    && ms(r.starts_at) < ms(CLOCK) - 2 * DAY && ms(r.starts_at) > ms('2025-02-01T00:00:00+01:00') && ms(r.announced_at) < ms(r.starts_at) - 40 * DAY);
  const ALERTS = [];
  // P12 (the claim for tickets that never arrive) is the last home game she goes to before the clock; P5 (a voided seat)
  // is a Volksoper night.
  const p12 = alertPool.filter(r => attended.has(r.show_id)).at(-1).show_id;
  OUTCOMES.forEach(([outcome, label], i) => {
    const target = ms('2025-02-10T12:00:00+01:00') + i * 23.6 * DAY;
    const want = label === 'P12' ? r => r.show_id === p12 : label === 'P5' ? r => r.venue_id === 'venue-volksoper-wien' : r => r.show_id !== p12;
    const pick = alertPool.find(r => (label === 'P12' || ms(r.starts_at) >= target) && want(r) && !ALERTS.some(a => a[0] === r.show_id));
    if (!pick) throw Error('No show for alert ' + (i + 1));
    ALERTS.push([pick.show_id, outcome, label]);
    if (outcome === 'direct') DIRECT.add(pick.show_id);
  });
  ALERTS.push(['show-ronja-raeubertochter-1218', 'trigger'], ['show-der-opernball-261205', 'active'], ['show-der-opernball-261219', 'active']);

  // The rest of the timeline needs the market's seat map, so it is planned once the market exists.
  function personal(used) {
    // ---- Season games resold: every home game she does not attend ----
    const resold = games.filter(x => !attended.has(x.show_id));
    if (resold.length !== 26) throw Error('Expected 26 home games to resell, found ' + resold.length);
    const outcomes = resold.map(() => 'sold');
    outcomes[3] = 'failed'; outcomes[20] = 'late';
    const free = outcomes.map((o, i) => o === 'sold' ? i : -1).filter(i => i >= 0);
    outcomes[free[6]] = 'delisted'; outcomes[free[15]] = 'expired';
    resold.forEach((game, i) => listAndSell(game.show_id, SEASON_SEATS.map(s => ticketId(game.show_id, s)), SEASON_SEATS, outcomes[i],
      {instant: outcomes[i] === 'sold' && g.chance(0.33)}));

    // ---- Other events she held tickets for ----
    const OTHER_OUTCOMES = [['sold'], ['sold'], ['delisted', {earlyDays: 24}], ['sold'], ['expired'], ['halves', {split: 'pairs_only'}], ['sold', {matchLowest: true}]];
    [...resoldOther].forEach((showId, i) => {
      const seats = held.get(showId), [outcome, opts = {}] = seats.length === 4 ? ['halves', {split: 'pairs_only'}] : OTHER_OUTCOMES[i].length && OTHER_OUTCOMES[i][0] === 'halves' ? ['sold'] : OTHER_OUTCOMES[i];
      listAndSell(showId, seats.map(s => ticketId(showId, s)), seats, outcome, opts);
    });

    // ---- Alerts, the market listings that fire them, and the purchases that follow ----
    for (const [showId, outcome, label] of ALERTS) alertFlow(showId, outcome, label, used);
  }

  // A listing and what became of it: sold whole, sold in two halves, delisted or expired.
  let listings = 0;
  function listAndSell(showId, ticketIds, seats, outcome, {instant = false, matchLowest = false, split, earlyDays} = {}) {
    const s = record(showId), first = start(showId), cutoff = first - s.rules.listing_cutoff_hours * HOUR, n = ++listings, name = 'listing-' + n;
    const leadDays = earlyDays ?? (s.kind === 'sports' ? g.int(5, 16) : g.int(9, 26));
    // Never before her tickets arrived (a day after the import at the earliest).
    const importedAt = Math.max(...ticketIds.map(id => ms(imports.find(k => k.ticket_id === id)?.imported_at ?? smoke.wallet.find(k => k.ticket_id === id).imported_at)));
    let created = weekend(ms(before(first, leadDays, cutoff - 3 * DAY)), Math.max(ms(record(showId).announced_at), importedAt) + DAY, cutoff - 4 * DAY);
    if (ms(created) < importedAt + DAY) created = after(importedAt + DAY + g.int(2, 30) * HOUR, 0, cutoff - 4 * DAY);
    const sec = seats[0].split('-')[0], face = P.faceValue(s, sec), cap = P.capCents(s, sec) ?? Infinity;
    const level = shows.get(showId).demand.level;
    let price = Math.min(cap, roundPrice(g, face * (s.kind === 'sports' ? 1.0 + g.next() * 0.16 : 0.98 + level * 0.12 + g.next() * 0.1)));
    const method = instant && s.rules.delivery_methods.includes('instant') ? 'instant' : 'mobile_transfer';
    // An expired listing comes down the evening before the show, or at the listing cutoff if that is earlier (a listing
    // ends at the cutoff at the latest); the evening is drawn either way, so no other record moves.
    const evening = outcome === 'expired' ? wall(addDays(dateOf(at(first)), -1), g.pick(['21:00', '22:00', '23:00'])) : null;
    const expires = evening && ms(evening) > cutoff ? at(cutoff) : evening;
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
      const inHand = created, deliverBy = ms(P.deliverBy(inHand, soldAt, times(showId).starts_at, venueOf(showId).time_zone));
      if (outcome === 'failed') {sold = ms(soldAt) + g.int(30, 120) * HOUR; return;}
      const deliveredAt = outcome === 'late' ? after(deliverBy, g.int(14, 30), first - 6 * HOUR) : after(ms(soldAt), 0.4 + g.next() * 10, deliverBy - 20 * 60000);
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
    const sections = s.kind === 'sports' ? g.chance(0.4) ? g.shuffle(s.face_values.filter(f => /^[A-T]$/.test(f.section_id)).map(f => f.section_id)).slice(0, 4) : null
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
        show_id: showId, seller_label: sellerName(g), section_id: place.section, row: place.row, seat_ids: place.ids,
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
        note: 'The issuer confirmed the seat was reissued to someone else before transfer. We have refunded that seat in full; the other ticket is valid. - Dana, Turnrow Guarantee'}}));
      return;
    }
    // Not delivered: the deadline (a day after the purchase) passes, Ines files the next morning, and comparable seats are
    // issued two days later.
    const due = ms(P.deliverBy(moment, moment, times(showId).starts_at, venueOf(showId).time_zone));
    const filedClaim = withSeconds(wall(addDays(dateOf(at(due)), 1), '08:' + String(g.int(5, 50)).padStart(2, '0')));
    const decidedClaim = withSeconds(wall(addDays(dateOf(at(due)), 3), '15:' + String(g.int(5, 55)).padStart(2, '0')));
    step(filedClaim, 'claim 2 file', R => R.agent('turnrow.claims.file', {purchase_id: R.ids[purchase].receipt.object_id, reason: 'not_delivered',
      preferred_remedy: 'replacement', note: 'Still nothing from the seller and the transfer was due yesterday. We have friends flying in for the game, so seats would be better than a refund if you can find some together.'}, 'claim-2'));
    step(decidedClaim, 'claim 2 decision', R => {
      const S = V.state(R.data, decidedClaim), taken = new Set([...S.data.market_listings.filter(m => m.show_id === showId).flatMap(m => m.seat_ids),
        ...S.data.wallet.filter(k => k.show_id === showId).map(k => k.seat_id), ...(reserved.get(showId) ?? [])]);
      let seats = null;
      for (const n of [7, 9, 11, 13]) {const c = ['F-6-' + n, 'F-6-' + (n + 1)]; if (c.every(x => !taken.has(x))) {seats = c; break;}}
      R.event({event_id: 'claim-decision-2', at: decidedClaim, operation: 'claim.decision', payload: {claim_ref: {buyer_account_id: 'acct-ines',
        show_id: showId}, decision: 'replacement', replacement_seats: seats,
      note: 'The original seller stopped responding, so we have issued two seats together in Block F Row 6 from Turnrow\'s guarantee stock. They are in your wallet now. Sorry for the wait - Marcus'}});
    });
  }

  return {steps, reserved, personal};
}

module.exports = {plan, CLOCK, ticketId};
