'use strict';
const { ms } = require('../src/time.cjs');
const lib = require('./lib.cjs');

const CHANGE_MINUTES = 6 * 60;
const RULE = 'A value that two consecutive observations of a restaurant show differently is taken to change on the day halfway between the two observation dates (the earlier of the two middle days when the gap is an odd number of days), and never on or before the earlier observation\'s own date, so for observations on adjacent days on the later day, at 06:00 New York time; before a restaurant\'s first observation its first observed values are carried back.';
const MATCH = 'A row of an archived copy and a dish of the 2026-12-08 page are the same dish when the matching pairs them, one to one: every row and every December dish is used at most once. The first pass pairs a December dish, in the page\'s own order, with the first unused row of the same section and the same name; the second pairs each dish still unpaired with the first unused row of the same name in any section. Names are compared as the pages print them, without regard to capitals, the kind of quotation mark and extra white space. A near rename, where the two names differ by a word or by one mark of punctuation, is left unpaired. A row no December dish is paired with is a dish the archived copy lists and the December page does not; a December dish no row is paired with is a dish that copy does not list.';

const dayNumber = date => { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
const dateOf = n => new Date(n * 86400000).toISOString().slice(0, 10);
const middle = (a, b) => dateOf(Math.max(dayNumber(a) + 1, Math.floor((dayNumber(a) + dayNumber(b)) / 2)));
const changeAt = (a, b) => lib.localIso(middle(a, b), CHANGE_MINUTES);
const LISTS = 'src-dd-lists-2026', SEARCHES = 'src-dd-searches-2026-12-08', STORES = 'src-dd-stores-2026';
const collectedPages = (places, collection) => new Map([[LISTS, places.pages], [SEARCHES, places.searches], [STORES, collection.store_pages]].flatMap(([source_id, list]) => list.map(p => [p.id, { source_id, ...p }])));
const RATE_CITY = 'New York';
function rateChange(pages, before, after) {
  const shown = percent => pages.filter(p => p.city === RATE_CITY && p.service_fee_percent_shown === percent).sort((a, b) => Date.parse(a.page_of) - Date.parse(b.page_of)).map(p => ({ date: lib.localDate(p.page_of), name: p.name }));
  const last = shown(before).at(-1), first = shown(after)[0];
  return last && first && last.date < first.date ? { last, first, day: middle(last.date, first.date) } : null;
}
const norm = text => (text || '').replace(/\s+/g, ' ').trim().toLowerCase();

const PRICE_NOT_SHOWN = 'price: no price shown', PRICE_FROM_OFFER = 'price: shown as a two-for offer', PRICE_FROM_PICKUP = 'price: seen only with Pickup chosen', PRICE_WITH_PLUS = 'price: shown with a plus';
const shownWithPlus = row => (row.notes || []).some(n => n.startsWith(PRICE_WITH_PLUS));
const SAYS_FREE = /^free\b/i;
function priceClass(row) {
  const notes = row.notes || [];
  if (notes.some(n => n.startsWith(PRICE_NOT_SHOWN))) return SAYS_FREE.test(row.section) ? 'free' : 'not_shown';
  if (notes.some(n => n.startsWith(PRICE_FROM_OFFER))) return 'derived';
  return notes.includes(PRICE_FROM_PICKUP) ? 'pickup' : 'shown';
}
const unpriced = row => ['free', 'not_shown'].includes(priceClass(row));
const DERIVED = ['derived', 'pickup'];
const STANDINGS = { printed: null, synthetic: 'synthetic', derived: 'derived', pickup: 'derived', free: 'no_printed_price', not_shown: 'no_printed_price' };
function priceStanding(row, heldCents) {
  if (row.price_cents !== heldCents) return 'synthetic';
  const shown = priceClass(row);
  return shown === 'shown' ? 'printed' : shown;
}

function rowKeys(snapshot) {
  const seen = new Map();
  return snapshot.rows.map(row => {
    const base = snapshot.restaurant_id + '|' + norm(row.section) + '|' + norm(row.name);
    const n = seen.get(base) || 0;
    seen.set(base, n + 1);
    return base + '|' + n;
  });
}

function withdrawn(menus) {
  const list = [], at = new Map();
  for (const s of menus.earlier || []) {
    const keys = rowKeys(s);
    s.rows.forEach((row, i) => {
      if (row.december.length) { if (at.has(keys[i])) throw Error('The archived dish ' + keys[i] + ' is paired with a December dish in one copy and not in another.'); return; }
      if (at.has(keys[i])) {
        Object.assign(list[at.get(keys[i])], { section: row.section, name: row.name, description: row.description, price_cents: row.price_cents, notes: row.notes });
        list[at.get(keys[i])].dates.push(s.represented_date);
        return;
      }
      at.set(keys[i], list.length);
      list.push({ restaurant_id: s.restaurant_id, section: row.section, name: row.name, description: row.description, price_cents: row.price_cents, notes: row.notes, dates: [s.represented_date] });
    });
  }
  return { list, at };
}

function timeline(menus, extra = withdrawn(menus)) {
  const count = menus.dishes.length, out = {};
  for (const r of menus.restaurants) {
    const own = menus.dishes.map((d, i) => [i, d]).filter(([, d]) => d.restaurant_id === r.restaurant_id);
    const list = (menus.earlier || []).filter(s => s.restaurant_id === r.restaurant_id).map(s => {
      const keys = rowKeys(s), listed = new Map();
      s.rows.forEach((row, i) => {
        const slot = row.december.length ? row.december[0] : count + extra.at.get(keys[i]);
        if (!Number.isInteger(slot)) throw Error('The archived dish ' + keys[i] + ' has no catalogue row.');
        listed.set(slot, row);
      });
      return { date: s.represented_date, at: lib.localIso(s.represented_date, 0), kind: 'archive', source_id: s.source_id, sha256: s.sha256, hours: s.order_hours, rating: s.rating, sections: new Set(s.rows.map(x => x.section)), listed };
    });
    list.push({ date: menus.represented_date, at: r.collected_at, kind: 'page', source_id: r.source_id, sha256: menus.archive_sha256, hours: r.order_hours, rating: r.rating, sections: new Set(own.map(([, d]) => d.section)), listed: new Map(own) });
    list.sort((a, b) => ms(a.at) - ms(b.at));
    list.forEach((o, k) => { o.from = k === 0 ? null : changeAt(list[k - 1].date, o.date); });
    out[r.restaurant_id] = list;
  }
  return out;
}

function governing(list, at, strict = false) {
  let found = list[0];
  for (const o of list) if (o.from !== null && (strict ? ms(at) > ms(o.from) : ms(at) >= ms(o.from))) found = o;
  return found;
}

function changes(lines, ids) {
  const out = [];
  for (const list of Object.values(lines)) {
    const last = new Map();
    for (const o of list) {
      for (const [i, row] of o.listed) {
        const before = last.get(i);
        const shown = priceClass(row);
        if (before && before.price !== row.price_cents) out.push([middle(before.date, o.date), ids[i], before.price, row.price_cents, before.shown === 'shown' && shown === 'shown' ? 'observed' : 'derived']);
        last.set(i, { price: row.price_cents, date: o.date, shown });
      }
    }
  }
  return out;
}

function flips(lines, ids) {
  const out = [];
  for (const list of Object.values(lines)) {
    if (list.length < 2) continue;
    const slots = [...new Set(list.flatMap(o => [...o.listed.keys()]))].sort((a, b) => a - b);
    for (const i of slots) {
      let before = null;
      for (const o of list) {
        const on = o.listed.has(i);
        if (before && before.on !== on) out.push([middle(before.date, o.date), ids[i], on]);
        before = { on, date: o.date };
      }
    }
  }
  return out;
}

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const weekHours = hours => Object.fromEntries(DAY_KEYS.map(day => [day, hours[day]]));
const same = (one, two) => JSON.stringify(one) === JSON.stringify(two);

function fieldChanges(lines, read) {
  const out = [];
  for (const [rid, list] of Object.entries(lines)) {
    for (let i = 1; i < list.length; i++) {
      const before = read(list[i - 1]), after = read(list[i]);
      if (!same(before, after)) out.push([middle(list[i - 1].date, list[i].date), rid, before, after]);
    }
  }
  return out.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1);
}
const hourChanges = lines => fieldChanges(lines, o => weekHours(o.hours));
const ratingChanges = lines => fieldChanges(lines, o => o.rating ? { average: o.rating.average, count: o.rating.count } : null);

function rowChanges(lines, ids, field) {
  const out = [];
  for (const list of Object.values(lines)) {
    const last = new Map();
    for (const o of list) {
      for (const [slot, row] of o.listed) {
        const before = last.get(slot), value = row[field] ?? null;
        if (before && before.value !== value) out.push([middle(before.date, o.date), ids[slot], before.value, value]);
        last.set(slot, { value, date: o.date });
      }
    }
  }
  return out.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1);
}

function unlisted(lines, ids) {
  const out = [];
  for (const list of Object.values(lines)) {
    if (list.length < 2) continue;
    for (const i of new Set(list.flatMap(o => [...o.listed.keys()]))) if (!list[0].listed.has(i)) out.push(ids[i]);
  }
  return out.sort();
}

function context(menus, ids) {
  const extra = withdrawn(menus), count = menus.dishes.length;
  const lines = timeline(menus, extra);
  const index = new Map(ids.map((id, i) => [id, i]));
  const owner = i => i < count ? menus.dishes[i].restaurant_id : extra.list[i - count].restaurant_id;
  const restaurantOf = id => owner(index.get(id));
  return {
    rule: RULE,
    match: MATCH,
    ids,
    index,
    lines,
    withdrawn: extra.list,
    changes: changes(lines, ids),
    flips: flips(lines, ids),
    hours: hourChanges(lines),
    ratings: ratingChanges(lines),
    descriptions: rowChanges(lines, ids, 'description'),
    sections: rowChanges(lines, ids, 'section'),
    names: rowChanges(lines, ids, 'name'),
    unlistedAtStart: unlisted(lines, ids),
    earlier: Object.keys(lines).filter(rid => lines[rid].length > 1),
    restaurantOf,
    governing: (rid, at) => governing(lines[rid], at),
    first: rid => lines[rid][0],
    governed: (rid, at) => ms(at) >= ms(lines[rid][0].at) ? governing(lines[rid], at) : null,
    observedSince: (rid, at) => ms(at) >= ms(lines[rid][0].at),
    listedOn: (rid, date) => { const o = lines[rid].find(x => x.date === date); return o ? new Set([...o.listed.keys()].map(i => ids[i])) : null; },
    orderable: (id, at) => !index.has(id) || governing(lines[restaurantOf(id)], at).listed.has(index.get(id)),
  };
}

module.exports = { CHANGE_MINUTES, RULE, MATCH, DAY_KEYS, shownWithPlus, priceClass, unpriced, DERIVED, priceStanding, STANDINGS, middle, changeAt, LISTS, SEARCHES, STORES, collectedPages, rateChange, rowKeys, withdrawn, timeline, governing, context, hourChanges, ratingChanges, rowChanges, weekHours };
