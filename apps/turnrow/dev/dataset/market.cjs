'use strict';
// Other fans' market listings, kept in proportion to the real shows: a few for each show still ahead at the dataset clock
// (more for the examples' shows), and for a past show only where Ines bought straight from the market. They stay
// synthetic because no ticket site allows reusing its listings; sellers are labelled by an ordinary first name and initial.
// A listing appears between the show's on-sale date and its listing cutoff, more of them in the last weeks; sellers list
// at plausible hours on any day; prices start around face value scaled by the show's demand (never above the cap) and
// drift towards the show date: down for a slow show, up for a hot one. Some listings are taken down before the cutoff.
// Seats never repeat within a show, and seats the account holds or that the examples use are reserved.
const P = require('../../src/pricing.cjs');
const {wall, at, ms, addDays, dateOf, hhmm, weekday, withSeconds, generator} = require('./util.cjs');
const AFTER_WINDOW = '2027-01-01', AFTER_SEED = 20270101;

const HOUR = 3600000, DAY = 24 * HOUR, CLOCK = '2026-12-03T09:00:00+01:00';
// Listings per show: the examples' shows, two or three for every other show still ahead at the dataset clock, and for a
// past show Ines bought from directly (DIRECT, from dev/dataset/timeline.cjs) eight, none for other past shows.
const UPCOMING = {'show-hertha-darmstadt-1212': 18, 'show-haensel-und-gretel-1212': 9, 'show-chicago-1204': 6, 'show-ronja-raeubertochter-1218': 6};
const DIRECT = new Set();
// Shows announced for after the window take listings only within two months of the clock (January's home games).
const countFor = (g, s) => UPCOMING[s.show_id] ?? (ms(s.starts_at) > ms(CLOCK) + 60 * DAY ? 0 : ms(s.starts_at) >= ms(CLOCK) ? g.int(2, 3) : DIRECT.has(s.show_id) ? 8 : 0);
// Ordinary first names and initials for other fans (no numbers).
const FIRST = ['Anna', 'Ben', 'Clara', 'David', 'Elif', 'Finn', 'Greta', 'Hannah', 'Ilias', 'Jana', 'Jonas', 'Katharina', 'Lea', 'Lukas', 'Marie', 'Max', 'Mehmet', 'Nina',
  'Ole', 'Paula', 'Philipp', 'Sara', 'Simon', 'Sophie', 'Tim', 'Theresa', 'Valentina', 'Yusuf', 'Zoe', 'Moritz', 'Laura', 'Emil', 'Franziska', 'Georg', 'Ida', 'Karim'];
const sellerName = g => g.pick(FIRST) + ' ' + String.fromCharCode(65 + g.int(0, 25)).replace(/[QXY]/, 'K') + '.';

// A seller's local time on a date: early morning to past midnight, most in the evening.
function sellerTime(g, date) {
  const hour = g.weighted([[6, 0.4], [7, 1], [8, 1.4], [9, 1.5], [10, 1.5], [11, 1.6], [12, 2.2], [13, 1.8], [14, 1.4], [15, 1.4], [16, 1.6], [17, 2],
    [18, 2.6], [19, 3.2], [20, 3.4], [21, 3.2], [22, 2.4], [23, 1.4]]);
  return withSeconds(wall(date, hhmm(hour, g.int(0, 59))));
}
const roundPrice = (g, cents) => g.chance(0.82) ? Math.round(cents / 100) * 100 : Math.round(cents / 50) * 50;

function quantity(g) {return g.weighted([[2, 56], [4, 18], [1, 10], [3, 9], [5, 3], [6, 4]]);}
function splitFor(g, q) {
  if (q === 1) return 'any';
  if (q === 2) return g.weighted([['any', 60], ['all_together', 26], ['pairs_only', 14]]);
  if (q === 3) return g.weighted([['no_single_left', 48], ['any', 32], ['all_together', 20]]);
  if (q === 4) return g.weighted([['pairs_only', 36], ['any', 28], ['all_together', 20], ['no_single_left', 16]]);
  return g.weighted([['any', 50], ['no_single_left', 30], ['pairs_only', q % 2 ? 0 : 20]]);
}

// Free seats for a listing: consecutive numbers in one row (now and then a pair with one seat between).
function seatsFor(g, venue, sectionWeights, used, q, {allowGap = true} = {}) {
  for (let tries = 0; tries < 400; tries++) {
    const section = g.weighted(sectionWeights), gap = allowGap && q === 2 && g.chance(0.04), span = gap ? 3 : q;
    // Only rows wide enough for the seats (some Volksoper rows hold five or six).
    const rows = venue.rows.filter(r => r.section_id === section && r.last_seat - r.first_seat + 1 >= span);
    if (!rows.length) continue;
    const row = g.pick(rows), first = g.int(row.first_seat, row.last_seat - span + 1);
    const numbers = gap ? [first, first + 2] : Array.from({length: q}, (_, i) => first + i);
    const ids = numbers.map(n => section + '-' + row.row + '-' + n);
    if (ids.every(id => !used.has(id))) {ids.forEach(id => used.add(id)); return {section, row: row.row, ids};}
  }
  throw Error('No free seats in ' + venue.venue_id);
}

function sectionWeights(show) {
  // More resale where there are more seats and where demand is highest: lower levels for games, the stage end for concerts.
  return show.face_values.map(f => [f.section_id, f.face_value_cents >= 8000 ? 1.4 : f.face_value_cents >= 5000 ? 1.2 : 1]);
}

function generateMarket(g0, catalog, reserved) {
  const {venues, shows, finalTimes} = catalog, window = [], later = [], used = new Map(), onSales = new Map();
  // Shows announced for after the window (2027) draw from their own stream, after the window's shows, so every record of
  // the window is the same with or without them.
  const g1 = generator(AFTER_SEED);
  for (const {record: s, demand} of shows) {
    const afterWindow = s.starts_at >= AFTER_WINDOW, g = afterWindow ? g1 : g0, out = afterWindow ? later : window;
    const venue = venues.find(v => v.venue_id === s.venue_id), times = finalTimes(s), seats = new Set(reserved.get(s.show_id) ?? []);
    used.set(s.show_id, seats);
    // Fans list from a few days after the announcement, and at most four months ahead.
    const start = ms(times.starts_at), cutoff = start - s.rules.listing_cutoff_hours * HOUR, onSale = Math.max(ms(s.announced_at) + g.int(1, 5) * DAY, start - 120 * DAY);
    onSales.set(s.show_id, onSale);
    // A cancelled performance stops taking listings when it is cancelled.
    const last = times.cancelled ? Math.min(cutoff, ms(times.cancelled_at)) - HOUR : cutoff - HOUR;
    const n = countFor(g, s), key = s.show_id.replace(/^show-/, '');
    const weights = sectionWeights(s), cap = sec => P.capCents(s, sec), face = sec => P.faceValue(s, sec);
    for (let i = 0; i < n; i++) {
      const q = quantity(g), place = seatsFor(g, venue, weights, seats, q);
      // Days before the cutoff, weighted towards the last weeks.
      const span = Math.max(1, (last - onSale) / DAY), daysBefore = Math.floor(span * Math.pow(g.next(), 2.2));
      // A seller's time on that day; if it falls after the cutoff or before the on-sale date, a day nearer the middle.
      let created = sellerTime(g, dateOf(at(last - daysBefore * DAY)));
      for (let d = 1; ms(created) > last && d < 10; d++) created = sellerTime(g, dateOf(at(last - (daysBefore + d) * DAY)));
      for (let d = 1; ms(created) < onSale && d < 10; d++) created = sellerTime(g, dateOf(at(onSale + d * DAY)));
      const split = q === 1 ? 'any' : splitFor(g, q), instant = s.rules.delivery_methods.includes('instant') && g.chance(0.3);
      let inHand = created;
      // Example 2's game: most fans get their tickets on the phone the day before (after Ines's flight on the 11th); a few
      // lower-ring sellers hold them earlier and price them near the cap, above €75 all-in. Only a block whose cap allows that
      // (€65.00 or more per ticket) can hold an early seller; the condition comes after the draw, so the draws are unchanged.
      const playoffEarly = s.show_id === EXAMPLE_GAME && /^[A-T]$/.test(place.section) && g.chance(0.16) && (cap(place.section) ?? Infinity) >= 6500;
      if (s.show_id === EXAMPLE_GAME && !playoffEarly && ms(created) < ms(GAME_RELEASE)) inHand = GAME_RELEASE;
      // Price: face value times the show's demand, with each seller's own view; at most the cap.
      const ceiling = cap(place.section) ?? Infinity;
      let price = Math.min(ceiling, roundPrice(g, face(place.section) * demand.level * (0.86 + g.next() * 0.28)));
      // Example 2: the early-transfer seats in the lower ring are priced near the cap, above €75.00 all-in for two.
      if (playoffEarly) price = Math.min(ceiling, 6500 + g.int(0, 2) * 50);
      const history = [{at: created, price_per_ticket_cents: price, event_id: null}];
      const hot = demand.level >= 1.1, edits = playoffEarly ? 0 : g.weighted([[0, 40], [1, 32], [2, 18], [3, 10]]);
      let t = ms(created);
      for (let e = 0; e < edits; e++) {
        const room = last - t - 18 * HOUR;
        if (room < 12 * HOUR) break;
        t += 18 * HOUR + Math.floor(g.next() * Math.min(room, 9 * DAY));
        const step = hot ? 1 + 0.03 + g.next() * 0.05 : 1 - 0.04 - g.next() * 0.08;
        const next = Math.max(500, Math.min(ceiling, roundPrice(g, price * step)));
        if (next === price) continue;
        // A reprice comes at least 12 hours after the one before, at a seller's hour, before the cutoff.
        const when = sellerTime(g, dateOf(at(t)));
        if (ms(when) < ms(history.at(-1).at) + 12 * HOUR || ms(when) > last) break;
        price = next;
        history.push({at: when, price_per_ticket_cents: price, event_id: null});
        t = ms(when);
      }
      let removed = null;
      if (g.chance(0.11) && last - t > 2 * DAY) {
        removed = sellerTime(g, dateOf(at(t + DAY + Math.floor(g.next() * (last - t - 2 * DAY)))));
        if (ms(removed) <= t || ms(removed) > last) removed = null;
      }
      out.push({listing_id: 'mkt-' + key + '-' + String(i + 1).padStart(3, '0'), show_id: s.show_id, seller_label: sellerName(g),
        section_id: place.section, row: place.row, seat_ids: place.ids, split_rule: split, delivery_method: instant ? 'instant' : 'mobile_transfer',
        in_hand_at: inHand, created_at: created, created_event_id: null, price_history: history, removed_at: removed, removed_event_id: null});
    }
  }
  spread(window, onSales);
  spread(later, onSales, window);
  return {listings: [...window, ...later], used};
}

// Nothing arrives in batches: no local day holds more than 4 of the generated listings. The excess of a crowded day (the
// last days before the December shows, when most holders list) moves to the nearest earlier day with room, at the same
// seller time, never before the show's on-sale date; a listing's later edits stay where they were. Listings are taken in
// ID order. This draws nothing from the generator, so every other value is unchanged.
const EXAMPLE_GAME = 'show-hertha-darmstadt-1212', GAME_RELEASE = '2026-12-11T12:00:00+01:00', PLAYOFF_RELEASE = GAME_RELEASE;
function spread(out, onSales, before = []) {
  const cap = 4, count = new Map();
  for (const m of [...before, ...out]) count.set(dateOf(m.created_at), (count.get(dateOf(m.created_at)) ?? 0) + 1);
  for (const day of [...count.keys()].sort()) {
    let excess = count.get(day) - cap;
    for (const m of out.filter(x => dateOf(x.created_at) === day).sort((a, b) => a.listing_id.localeCompare(b.listing_id))) {
      if (excess <= 0) break;
      for (let back = 1; back <= 21; back++) {
        const date = addDays(day, -back), moved = wall(date, m.created_at.slice(11, 16)).slice(0, 17) + m.created_at.slice(17, 19) + wall(date, m.created_at.slice(11, 16)).slice(19);
        if (ms(moved) < onSales.get(m.show_id)) break;
        if ((count.get(date) ?? 0) >= cap) continue;
        const old = m.created_at;
        m.created_at = moved; m.price_history[0].at = moved;
        // Example 2's tickets reach phones the day before the game.
        if (m.in_hand_at === old) m.in_hand_at = m.show_id === EXAMPLE_GAME && ms(moved) < ms(PLAYOFF_RELEASE) ? PLAYOFF_RELEASE : moved;
        count.set(day, count.get(day) - 1); count.set(date, (count.get(date) ?? 0) + 1); excess--;
        break;
      }
    }
  }
}

module.exports = {generateMarket, sellerTime, seatsFor, sectionWeights, roundPrice, sellerName, UPCOMING, DIRECT, weekday, addDays};
