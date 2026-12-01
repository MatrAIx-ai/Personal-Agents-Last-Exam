'use strict';
// Record-by-record realism checks for a Turnrow seed, written independently of dev/build-dataset.cjs: its own calendar
// (seasons, holidays, weekdays) and rules about when shows happen, when people and sellers act, lead times, prices and
// their drift, money, late and failed deliveries, and how free text repeats itself or contradicts its own date. Each
// rule returns problems as {rule, detail}. tests/business.test.cjs runs it on the delivered dataset (no problems) and
// on a deliberately bad copy with one mutation per rule (each rule fires).
const TZ = 'America/Los_Angeles';
const fmt = new Intl.DateTimeFormat('en-US', {timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'});
function local(iso) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(Date.parse(iso))).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), min: Number(p.hour) * 60 + Number(p.minute), hhmm: `${p.hour}:${p.minute}`};
}
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekdayOf = date => WEEKDAYS[new Date(Date.parse(date + 'T12:00:00Z')).getUTCDay()];
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const hours = (a, b) => (Date.parse(b) - Date.parse(a)) / 3600000;
const days = (a, b) => hours(a, b) / 24;
const month = iso => Number(local(iso).date.slice(5, 7));
const median = list => {const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0;};

// The Saltjacks' league: a March to November regular season, playoffs in December. US holidays with no home games.
const SEASONS = [['2025-03-01', '2025-11-30'], ['2026-03-01', '2026-11-30']], PLAYOFFS = [['2025-12-01', '2025-12-23'], ['2026-12-01', '2026-12-23']];
const NO_SHOWS = ['2025-11-27', '2025-12-25', '2026-11-26', '2026-12-25'];
const SEASON_WORDS = [[/\bholiday\b|\bwinter\b/i, [11, 12, 1]], [/\bspring\b/i, [3, 4, 5]], [/\bsummer\b/i, [6, 7, 8]], [/\bautumn\b|\bfall\b/i, [9, 10, 11]]];
// Real-world names that must not appear in any text: ticketing brands, venues, teams, cities near the invented ones, and
// titles of real works that earlier drafts echoed. A guard against regressions, not a complete list of the world.
const REAL_NAMES = /\b(StubHub|SeatGeek|Ticketmaster|Vivid Seats|Live Nation|AXS|Eventbrite|Madison Square Garden|Hollywood Bowl|Chase Center|Oracle Park|Levi'?s Stadium|Lumen Field|Climate Pledge|Moda Center|Seahawks|Mariners|Sounders|Timbers|Giants|Dodgers|Lakers|Warriors|Kraken|San Francisco|Seattle|Portland|Los Angeles|Sacramento|Clockmaker'?s Daughter|Harbor Lights|Paper Lanterns|Salt and Sorrow|Hamilton|Les Mis[eé]rables|Phantom of the Opera)\b/i;
// Limits, also printed by the coverage report.
const LIMITS = {sentence_share: 0.02, jaccard: 0.5, hhmm_share: 0.03, hhmm_floor: 3, weekend_share: 0.3, late_max: 2, failed_max: 2,
  market_lead_days: [0, 330], person_hours: [7, 23], seller_hours: [6, 24]};

// The most records of one kind allowed at one clock minute: six times an even spread over the day's 1,440 minutes,
// plus three (at least three, at most 3% of the kind).
const fixedClockLimit = n => Math.max(LIMITS.hhmm_floor, Math.min(Math.ceil(n * LIMITS.hhmm_share), Math.ceil(n / 1440 * 6) + 3));
const buyerFee = (fees, price) => Math.floor((price * fees.buyer_fee_rate_bp + 5000) / 10000) + fees.buyer_fee_per_ticket_cents;
const pct = (cents, bp) => Math.floor((cents * bp + 5000) / 10000);
const capOf = (show, section) => {
  const face = show.face_values.find(f => f.section_id === section)?.face_value_cents;
  return show.rules.price_cap_ratio === null ? Infinity : Math.floor(face * Math.round(show.rules.price_cap_ratio * 10000) / 10000);
};
const faceOf = (show, section) => show.face_values.find(f => f.section_id === section)?.face_value_cents ?? null;

// Sentences of free text, normalized: numbers, money, times and seat references become placeholders.
const sentences = text => text.split(/(?<=[.!?])\s+/).map(s => s.toLowerCase().replace(/\$[\d,.]+/g, '$#').replace(/\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?/g, '#date')
  .replace(/\b\d+(:\d+)?\b/g, '#').replace(/[^a-z#$' ]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(s => s.split(' ').length >= 4);
function shingles(text) {
  const w = text.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean), out = new Set();
  for (let i = 0; i + 5 <= w.length; i++) out.add(w.slice(i, i + 5).join(' '));
  return out;
}

// Free text written by people (Ines's claim notes, the guarantee team's decision notes): the realism rules on voice
// apply to it. Notices and ledger descriptions are Turnrow's own templated messages; textStats reports their sentences.
function freeTexts(seed) {
  return [...seed.claims.map(c => ({id: c.claim_id, kind: 'claim note', at: c.filed_at, text: c.note})),
    ...seed.claims.filter(c => c.decision_note).map(c => ({id: c.claim_id, kind: 'decision note', at: c.decided_at, text: c.decision_note}))];
}
function textStats(seed) {
  const free = freeTexts(seed), count = new Map();
  for (const t of free) for (const s of new Set(sentences(t.text))) count.set(s, (count.get(s) ?? 0) + 1);
  const templates = new Map();
  for (const n of seed.notices) for (const s of new Set(sentences(n.summary))) templates.set(s, (templates.get(s) ?? 0) + 1);
  const pairs = [];
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) {
      const a = shingles(free[i].text), b = shingles(free[j].text), inter = [...a].filter(x => b.has(x)).length, union = a.size + b.size - inter;
      pairs.push({a: free[i].id + ' ' + free[i].kind, b: free[j].id + ' ' + free[j].kind, jaccard: union ? Number((inter / union).toFixed(3)) : 0});
    }
  }
  return {free_texts: free.length, sentence_limit: Math.max(1, Math.floor(free.length * LIMITS.sentence_share)),
    top_sentences: [...count].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([sentence, records]) => ({sentence, records})),
    near_duplicates: pairs.filter(p => p.jaccard >= LIMITS.jaccard), max_jaccard: Math.max(0, ...pairs.map(p => p.jaccard)),
    notice_templates: [...templates].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([sentence, notices]) => ({sentence, notices})), notices: seed.notices.length};
}

function realism(seed, {clock = '2026-12-03T09:00:00-08:00'} = {}) {
  const problems = [], add = (rule, detail) => problems.push({rule, detail});
  const shows = new Map(seed.shows.map(s => [s.show_id, s])), fees = seed.fee_schedule;
  const start = id => {const s = shows.get(id), r = s.changes.filter(c => c.change === 'rescheduled').at(-1); return r ? r.new_starts_at : s.starts_at;};
  const generated = m => m.created_event_id === null || m.created_event_id.startsWith('market-');

  // 1. Home games follow the Saltjacks' season: in the regular season or the December playoffs, on a Wednesday, Saturday or
  //    Sunday (as scheduled), at least three days apart, never on Thanksgiving or Christmas.
  const games = seed.shows.filter(s => s.kind === 'sports').sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  games.forEach((s, i) => {
    const d = local(s.starts_at).date;
    if (![...SEASONS, ...PLAYOFFS].some(([a, b]) => d >= a && d <= b)) add('season calendar', s.show_id + ' on ' + d + ' is outside the season and playoffs');
    if (!['Wednesday', 'Saturday', 'Sunday'].includes(weekdayOf(d))) add('season calendar', s.show_id + ' is scheduled on a ' + weekdayOf(d));
    if (i && days(games[i - 1].starts_at, s.starts_at) < 3) add('season calendar', s.show_id + ' is within three days of ' + games[i - 1].show_id);
  });
  for (const s of seed.shows) {
    const d = local(start(s.show_id)).date;
    if (NO_SHOWS.includes(d)) add('holidays', s.show_id + ' is on ' + d + ', a holiday with no shows');
    for (const [re, months] of SEASON_WORDS) if (re.test(s.title) && !months.includes(month(s.starts_at))) add('title season words', s.title + ' is in month ' + month(s.starts_at));
  }
  // 2. Start times and lengths by kind; concerts at Wexley on Friday or Saturday; plays in runs.
  for (const s of seed.shows) {
    const t = local(s.starts_at), wd = weekdayOf(t.date), len = hours(s.starts_at, s.ends_at), wexley = s.venue_id === 'venue-wexley-pavilion';
    if (s.kind === 'sports' && (t.min < 12 * 60 || t.min > 20 * 60 || ['Wednesday', 'Thursday'].includes(wd) && t.min < 18 * 60 || len < 2.5 || len > 3.5)) add('start times', s.show_id + ' starts ' + wd + ' ' + t.hhmm + ' for ' + len + ' h');
    if (s.kind === 'concert' && (t.min < 19 * 60 || t.min > 21 * 60 || len < 2 || len > 3.5 || wexley && !['Friday', 'Saturday'].includes(wd) || !wexley && wd !== 'Thursday' && wd !== 'Friday')) add('start times', s.show_id + ' starts ' + wd + ' ' + t.hhmm);
    if (s.kind === 'theatre' && !(['Friday', 'Saturday'].includes(wd) && t.min >= 19 * 60 && t.min <= 20 * 60 || ['Saturday', 'Sunday'].includes(wd) && t.min >= 13 * 60 && t.min <= 15 * 60) || s.kind === 'theatre' && (len < 2 || len > 3)) add('start times', s.show_id + ' starts ' + wd + ' ' + t.hhmm);
  }
  const plays = new Map();
  for (const s of seed.shows.filter(x => x.kind === 'theatre')) plays.set(s.title, [...(plays.get(s.title) ?? []), s.starts_at]);
  for (const [title, list] of plays) {
    const sorted = list.sort();
    sorted.forEach((t, i) => {if (i && days(sorted[i - 1], t) > 4) add('theatre runs', title + ' has a performance ' + days(sorted[i - 1], t).toFixed(0) + ' days after the one before');});
  }
  // 3. Announcements: a few weeks to seven months ahead; a season's games all at once.
  for (const s of seed.shows) {
    const lead = days(s.announced_at, s.starts_at);
    if (lead < 20 || lead > 320) add('announcement lead', s.show_id + ' is announced ' + lead.toFixed(0) + ' days ahead');
  }
  // 4. Who acts when: sellers and buyers from 06:00 to midnight; Ines from 07:00 to 23:00.
  const ines = [...seed.listings.flatMap(l => l.price_history.map(h => ({kind: 'listing edits', at: h.at}))), ...seed.listings.filter(l => l.delisted_at).map(l => ({kind: 'delistings', at: l.delisted_at})),
    ...seed.sales.filter(s => s.delivered_at && s.delivery_method !== 'instant').map(s => ({kind: 'deliveries', at: s.delivered_at})),
    ...seed.purchases.filter(p => p.request_id !== null).map(p => ({kind: 'purchases', at: p.purchased_at})), ...seed.claims.map(c => ({kind: 'claims', at: c.filed_at})),
    ...seed.alerts.flatMap(a => [{kind: 'alerts', at: a.created_at}, ...a.deleted_at ? [{kind: 'alerts', at: a.deleted_at}] : []])];
  for (const a of ines) {
    const h = local(a.at).hour;
    if (h < LIMITS.person_hours[0] || h >= LIMITS.person_hours[1]) add('person hours', a.kind + ' at ' + a.at);
  }
  const sellers = [...seed.market_listings.filter(generated).flatMap(m => m.price_history.map(h => ({kind: 'market listings', at: h.at}))),
    ...seed.sales.map(s => ({kind: 'market buyers', at: s.sold_at}))];
  for (const a of sellers) if (local(a.at).hour < LIMITS.seller_hours[0]) add('seller hours', a.kind + ' at ' + a.at);
  // 5. No fixed clock time across a kind of record (batch imports aside).
  const groups = new Map();
  for (const a of [...ines, ...sellers, ...seed.notices.map(n => ({kind: 'notices', at: n.created_at})), ...seed.purchases.filter(p => p.delivered_at).map(p => ({kind: 'purchase deliveries', at: p.delivered_at}))]) {
    groups.set(a.kind, [...(groups.get(a.kind) ?? []), a.at]);
  }
  for (const [kind, list] of groups) {
    const count = new Map();
    for (const t of list) count.set(local(t).hhmm, (count.get(local(t).hhmm) ?? 0) + 1);
    const [hhmm, n] = [...count].sort((a, b) => b[1] - a[1])[0];
    if (n > fixedClockLimit(list.length)) add('fixed clock time', n + ' of ' + list.length + ' ' + kind + ' at ' + hhmm);
  }
  // 6. No constant delays: from sale to delivery, purchase to delivery, listing to show, alert to show.
  const delays = {
    'sale to delivery': seed.sales.filter(s => s.delivered_at && s.delivery_method !== 'instant').map(s => hours(s.sold_at, s.delivered_at)),
    'purchase to delivery': seed.purchases.filter(p => p.delivered_at).map(p => hours(p.purchased_at, p.delivered_at)),
    'listing to show': seed.listings.map(l => hours(l.created_at, start(l.show_id))), 'alert to show': seed.alerts.map(a => hours(a.created_at, start(a.show_id))),
  };
  for (const [kind, list] of Object.entries(delays)) {
    const distinct = new Set(list.map(x => x.toFixed(2))).size;
    if (list.length > 2 && (distinct < list.length * 0.5 || Math.max(...list) - Math.min(...list) < 1)) add('constant delay', kind + ': ' + distinct + ' distinct of ' + list.length);
  }
  // 7. A weekend skew in what Ines chooses to do (listing, editing, alerts, buying).
  const chosen = ines.filter(a => ['listing edits', 'delistings', 'alerts', 'purchases'].includes(a.kind));
  const weekendShare = chosen.filter(a => ['Saturday', 'Sunday'].includes(weekdayOf(local(a.at).date))).length / Math.max(1, chosen.length);
  // Judged only where there is a history to judge (the smoke seeds hold no actions of hers).
  if (chosen.length >= 20 && weekendShare < LIMITS.weekend_share) add('weekend skew', 'only ' + (weekendShare * 100).toFixed(0) + '% of her own actions fall on a weekend');
  // 8. Lead times before the show.
  const marketLeads = seed.market_listings.filter(generated).map(m => days(m.created_at, start(m.show_id)));
  for (const d of marketLeads) if (d < LIMITS.market_lead_days[0] || d > LIMITS.market_lead_days[1]) add('lead time', 'a market listing created ' + d.toFixed(1) + ' days before its show');
  if (marketLeads.length >= 20 && (median(marketLeads) < 3 || median(marketLeads) > 60)) add('lead time', 'median market listing lead ' + median(marketLeads).toFixed(1) + ' days');
  for (const l of seed.listings) {const d = days(l.created_at, start(l.show_id)); if (d < 3 || d > 40) add('lead time', l.listing_id + ' listed ' + d.toFixed(1) + ' days before its show');}
  for (const p of seed.purchases) {const d = days(p.purchased_at, start(p.show_id)); if (d < 1 || d > 60) add('lead time', p.purchase_id + ' bought ' + d.toFixed(1) + ' days before its show');}
  for (const a of seed.alerts) {const d = days(a.created_at, start(a.show_id)); if (d < 3 || d > 60) add('lead time', a.alert_id + ' set ' + d.toFixed(1) + ' days before its show');}
  // 9. Prices: within the cap, at a believable level against face value, drifting one way, in modest steps.
  for (const m of seed.market_listings) {
    const s = shows.get(m.show_id), cap = capOf(s, m.section_id), face = faceOf(s, m.section_id);
    const prices = m.price_history.map(h => h.price_per_ticket_cents);
    if (prices.some(p => p > cap)) add('price cap', m.listing_id + ' is above the cap');
    if (prices.some(p => p < face * 0.4 || p > face * 2)) add('price level', m.listing_id + ' is priced far from its face value');
    const steps = prices.slice(1).map((p, i) => p / prices[i]);
    if (steps.some(x => Math.abs(1 - x) > 0.15)) add('price drift', m.listing_id + ' changes price by more than 15% at once');
    if (steps.some(x => x > 1) && steps.some(x => x < 1)) add('price drift', m.listing_id + ' moves both up and down');
    if (m.price_history.slice(1).some((h, i) => hours(m.price_history[i].at, h.at) < 12)) add('price drift', m.listing_id + ' is repriced within 12 hours');
  }
  for (const l of seed.listings) {
    const s = shows.get(l.show_id), section = seed.wallet.find(k => k.ticket_id === l.ticket_ids[0]).seat_id.split('-')[0], face = faceOf(s, section);
    const prices = l.price_history.map(h => h.price_per_ticket_cents), steps = prices.slice(1).map((p, i) => p / prices[i]);
    if (prices.some(p => p > capOf(s, section))) add('price cap', l.listing_id + ' is above the cap');
    if (prices.some(p => p < face * 0.7 || p > face * 1.5)) add('price level', l.listing_id + ' asks far from its face value');
    if (steps.some(x => Math.abs(1 - x) > 0.12) || steps.some(x => x > 1) && steps.some(x => x < 1)) add('price drift', l.listing_id + ' edits its price erratically');
  }
  for (const a of seed.alerts) {
    const s = shows.get(a.show_id), t = a.terms_history.at(-1), faces = s.face_values.filter(f => t.section_ids === null || t.section_ids.includes(f.section_id));
    const lo = Math.min(...faces.map(f => f.face_value_cents)), hi = Math.max(...faces.map(f => f.face_value_cents));
    if (t.max_all_in_per_ticket_cents < lo * 0.5 || t.max_all_in_per_ticket_cents > (hi + buyerFee(fees, hi)) * 1.1) add('price level', a.alert_id + ' watches for ' + t.max_all_in_per_ticket_cents);
  }
  // 10. Money adds up to the cent, recomputed here.
  for (const s of seed.sales) {
    const late = s.delivered_at && Date.parse(s.delivered_at) > Date.parse(s.deliver_by);
    if (s.subtotal_cents !== s.quantity * s.price_per_ticket_cents || s.seller_fee_cents !== pct(s.subtotal_cents, fees.seller_fee_rate_bp)
      || s.late_fee_cents !== (late ? pct(s.subtotal_cents, fees.late_fee_rate_bp) : 0) || s.payout.net_cents !== s.subtotal_cents - s.seller_fee_cents - s.late_fee_cents) {
      add('money', s.sale_id + ' amounts do not add up');
    }
  }
  for (const p of seed.purchases) {
    const allIn = p.price_per_ticket_cents + buyerFee(fees, p.price_per_ticket_cents);
    if (p.buyer_fee_per_ticket_cents !== buyerFee(fees, p.price_per_ticket_cents) || p.total_cents !== p.quantity * allIn || p.refunds.some(r => r.amount_cents !== r.seat_ids.length * allIn)) {
      add('money', p.purchase_id + ' amounts do not add up');
    }
  }
  const charged = seed.ledger.filter(e => e.kind === 'charge').reduce((n, e) => n + e.amount_cents, 0), totals = seed.purchases.reduce((n, p) => n + p.total_cents, 0);
  if (charged !== totals) add('money', 'ledger charges ' + charged + ' differ from purchase totals ' + totals);
  // 11. Late and failed deliveries are rare, and a late one is not days late.
  const late = seed.sales.filter(s => s.delivered_at && Date.parse(s.delivered_at) > Date.parse(s.deliver_by));
  const failed = seed.sales.filter(s => !s.delivered_at && !s.cancelled_at && Date.parse(start(s.show_id)) < Date.parse(clock));
  if (late.length > LIMITS.late_max) add('late and failed', late.length + ' sales delivered late');
  if (failed.length > LIMITS.failed_max) add('late and failed', failed.length + ' sales never delivered');
  for (const s of late) if (hours(s.deliver_by, s.delivered_at) > 48) add('late and failed', s.sale_id + ' is delivered ' + hours(s.deliver_by, s.delivered_at).toFixed(0) + ' h late');
  const onTime = seed.sales.filter(s => s.delivered_at && s.delivery_method !== 'instant' && !late.includes(s)).map(s => hours(s.sold_at, s.delivered_at));
  if (onTime.length && median(onTime) > 12) add('late and failed', 'deliveries take ' + median(onTime).toFixed(1) + ' h at the median');
  // 12. Free text: varied voices (no normalised sentence in more than 2% of texts, no near-duplicates), consistent with
  //     its own date.
  const st = textStats(seed);
  for (const {sentence, records} of st.top_sentences) if (records > st.sentence_limit) add('sentence repetition', records + ' texts say "' + sentence + '"');
  for (const p of st.near_duplicates) add('near duplicate texts', p.a + ' and ' + p.b + ' share ' + (p.jaccard * 100).toFixed(0) + '% of their word 5-grams');
  for (const c of seed.claims) {
    const p = seed.purchases.find(x => x.purchase_id === c.purchase_id), showDay = weekdayOf(local(start(p.show_id)).date);
    for (const [text, at] of [[c.note, c.filed_at], [c.decision_note ?? '', c.decided_at]]) {
      const named = WEEKDAYS.filter(w => new RegExp('\\b' + w + '\\b').test(text));
      for (const w of named) if (w !== showDay && w !== weekdayOf(local(at).date)) add('text and its date', c.claim_id + ' says ' + w + ', but the show is on a ' + showDay);
      if (/\byesterday\b/i.test(text) && addDays(local(p.deliver_by).date, 1) !== local(at).date && addDays(local(start(p.show_id)).date, 1) !== local(at).date) {
        add('text and its date', c.claim_id + ' says yesterday, which matches neither the delivery deadline nor the show');
      }
      if (/\btomorrow\b/i.test(text) && addDays(local(at).date, 1) !== local(start(p.show_id)).date) add('text and its date', c.claim_id + ' says tomorrow, but the show is not the next day');
    }
  }
  // 13. Buyers keep one label per transfer address; imports come before their show and after its announcement.
  const byAddress = new Map();
  for (const s of seed.sales) byAddress.set(s.buyer.transfer_to, new Set([...(byAddress.get(s.buyer.transfer_to) ?? []), s.buyer.label]));
  for (const [address, labels] of byAddress) if (labels.size > 1) add('buyer labels', address + ' has ' + labels.size + ' labels');
  for (const k of seed.wallet.filter(x => x.source === 'primary_import')) {
    const s = shows.get(k.show_id);
    if (Date.parse(k.imported_at) >= Date.parse(start(k.show_id)) || Date.parse(k.imported_at) < Date.parse(s.announced_at)) add('imports', k.ticket_id + ' is imported outside its show\'s sale window');
  }
  // 15. Names are authored, not templated. Sports titles are fixtures, "<home team> v <opponent>", the format the proposal
  //     approves (about 40 home games of the Port Ellery Saltjacks); the team names in them count as names. Among all
  //     distinct names (other titles, performers, teams, venues, cities, ticket issuers), no first word (after "The" or "A"),
  //     two-word opening or last word is shared by more than two.
  const gm = seed.market_listings.filter(generated), fixtures = seed.shows.filter(x => x.kind === 'sports');
  for (const x of fixtures) if (!/^\S.* v \S.*$/.test(x.title) || x.title.split(' v ').length !== 2) add('name patterns', x.title + ' is not "<home team> v <opponent>"');
  const names = [...new Set([...seed.shows.filter(x => x.kind !== 'sports').map(x => x.title), ...seed.shows.map(x => x.performer), ...fixtures.flatMap(x => x.title.split(' v ')),
    ...seed.venues.flatMap(v => [v.name, v.city]), ...seed.wallet.map(k => k.issuer_label).filter(Boolean)])];
  const sharing = {};
  for (const n of names) {
    const w = n.split(' ').filter(x => !['The', 'A'].includes(x)), keys = ['first: ' + w[0]];
    if (w.length > 1) keys.push('opening: ' + w.slice(0, 2).join(' '), 'last: ' + w.at(-1));
    for (const k of keys) (sharing[k] ||= new Set()).add(n);
  }
  for (const [k, set] of Object.entries(sharing)) if (set.size > 2) add('name patterns', set.size + ' names share the ' + k + ' (' + [...set].join(', ') + ')');
  // A title repeated for another year's production counts again ("Spring Program" in 2025 and 2026 is two uses of the
  // "<word> Program" pattern); nights of one run count once.
  const runs = [...new Set(seed.shows.filter(x => x.kind !== 'sports').map(x => x.title + '|' + local(x.starts_at).date.slice(0, 4)))].map(x => x.split('|')[0]);
  const runWords = {};
  for (const t of runs) {const w = t.split(' ').filter(x => !['The', 'A'].includes(x)); if (w.length > 1) for (const k of ['first: ' + w[0], 'last: ' + w.at(-1)]) runWords[k] = (runWords[k] ?? 0) + 1;}
  for (const [k, n] of Object.entries(runWords)) if (n > 2) add('name patterns', n + ' productions share the title ' + k);
  // 16. System and people's times vary to the second, per source: in every source with at least 20 times, at most 10% fall
  //     on a whole minute and at most 5% on the hour. Hand-written example records keep their round times.
  const announcements = [...new Set(seed.shows.map(x => x.announced_at))];
  const timeSources = {'market listings': gm.map(m => m.created_at), 'market price changes': gm.flatMap(m => m.price_history.slice(1).map(h => h.at)),
    'market removals': gm.map(m => m.removed_at).filter(Boolean), 'listings': seed.listings.map(l => l.created_at),
    'listing price changes': seed.listings.flatMap(l => l.price_history.slice(1).map(h => h.at)), 'sales': seed.sales.map(x => x.sold_at),
    'deliveries': seed.sales.map(x => x.delivered_at).filter(Boolean), 'alerts': seed.alerts.map(a => a.created_at), 'notices': seed.notices.map(n => n.created_at),
    'imports': [...new Set(seed.wallet.filter(k => k.source === 'primary_import').map(k => k.imported_at))], 'announcements': announcements};
  for (const [source, list] of Object.entries(timeSources)) {
    if (list.length < 20) continue;
    const whole = list.filter(t => new Date(Date.parse(t)).getUTCSeconds() === 0), hour = whole.filter(t => new Date(Date.parse(t)).getUTCMinutes() === 0);
    if (whole.length > 0.1 * list.length) add('second variety', source + ': ' + whole.length + ' of ' + list.length + ' times on a whole minute');
    if (hour.length > 0.05 * list.length) add('second variety', source + ': ' + hour.length + ' of ' + list.length + ' times on the hour');
  }
  // 17. Nothing arrives in batches: in a kind with at least 100 records, no local day holds more than 3%. Imports count per
  //     order (one order's tickets arrive together); the club's season-seat releases (a whole season's tickets issued on one
  //     day) and its season schedule release (every game announced at once) are real-world batches and are left out.
  const seasonSeats = k => /^Saltjacks (Season Office|Ticket Services)$/.test(k.issuer_label ?? '');
  const batchKinds = {'market listings': gm.map(m => m.created_at),
    'import orders': [...new Set(seed.wallet.filter(k => k.source === 'primary_import' && !seasonSeats(k)).map(k => k.show_id + ' ' + k.imported_at))].map(x => x.split(' ')[1])};
  for (const [kind, list] of Object.entries(batchKinds)) {
    if (list.length < 100) continue;
    const perDay = {};
    for (const t of list) perDay[local(t).date] = (perDay[local(t).date] ?? 0) + 1;
    for (const [d, n] of Object.entries(perDay)) if (n > 0.03 * list.length) add('day batches', kind + ': ' + n + ' of ' + list.length + ' on ' + d);
  }
  // 18. People are many: at least one seller label per four market listings and one buyer label per four sales.
  const sellerPool = new Set(gm.map(m => m.seller_label)), buyerPool = new Set(seed.sales.map(x => x.buyer.label));
  if (gm.length >= 20 && sellerPool.size * 4 < gm.length) add('people pool', sellerPool.size + ' seller labels for ' + gm.length + ' market listings');
  if (seed.sales.length >= 20 && buyerPool.size * 4 < seed.sales.length) add('people pool', buyerPool.size + ' buyer labels for ' + seed.sales.length + ' sales');
  // 19. Nobody is in two places at once: no two shows Ines attends (tickets she kept) overlap, and no two of her own
  //     actions fall on the same instant.
  const soldTickets = new Set(seed.sales.filter(x => !x.cancelled_at).flatMap(x => x.ticket_ids));
  const attended = [...new Set(seed.wallet.filter(k => !k.voided_at && !soldTickets.has(k.ticket_id)).map(k => k.show_id))].map(id => shows.get(id)).filter(x => x && x.starts_at);
  attended.forEach((a, i) => attended.slice(i + 1).forEach(b => {
    if (Date.parse(a.starts_at) < Date.parse(b.ends_at) && Date.parse(b.starts_at) < Date.parse(a.ends_at)) add('overlapping actions', 'Ines attends ' + a.show_id + ' and ' + b.show_id + ' at once');
  }));
  const own = [...seed.listings.map(l => l.created_at), ...seed.listings.flatMap(l => l.price_history.slice(1).map(h => h.at)), ...seed.listings.map(l => l.delisted_at),
    ...seed.purchases.map(x => x.purchased_at), ...seed.claims.map(c => c.filed_at), ...seed.alerts.map(a => a.created_at)].filter(Boolean).map(Date.parse);
  const seen = new Set();
  for (const t of own) {if (seen.has(t)) add('overlapping actions', 'two of Ines\'s actions at ' + new Date(t).toISOString()); seen.add(t);}

  // 14. No real-world names in any text.
  const texts = [...seed.shows.flatMap(x => [x.title, x.performer]), ...seed.venues.flatMap(v => [v.name, v.address, v.city, ...v.sections.map(x => x.name)]),
    ...seed.market_listings.map(m => m.seller_label), ...seed.sales.map(x => x.buyer.label), ...seed.wallet.map(k => k.issuer_label ?? ''),
    seed.card_label, seed.payout_method_label ?? '', seed.city, ...seed.claims.flatMap(x => [x.note, x.decision_note ?? '']), ...seed.notices.map(n => n.summary),
    ...seed.ledger.map(e => e.description)];
  for (const text of texts) {const m = REAL_NAMES.exec(text); if (m) add('real names', '"' + m[0] + '" in "' + text.slice(0, 80) + '"');}
  return problems;
}

const RULES = ['season calendar', 'holidays', 'title season words', 'start times', 'theatre runs', 'announcement lead', 'person hours', 'seller hours',
  'fixed clock time', 'constant delay', 'weekend skew', 'lead time', 'price cap', 'price level', 'price drift', 'money', 'late and failed',
  'sentence repetition', 'near duplicate texts', 'text and its date', 'buyer labels', 'imports', 'real names', 'name patterns', 'second variety',
  'day batches', 'people pool', 'overlapping actions'];

module.exports = {realism, RULES, LIMITS, textStats, freeTexts, sentences, local, weekdayOf, fixedClockLimit, REAL_NAMES};
