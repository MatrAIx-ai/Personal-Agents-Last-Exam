#!/usr/bin/env node
'use strict';
// Builds fixtures/minimal.json by replaying a fixed, seeded history through the App's own
// handlers (tools for the bound member, events for everyone else), so every stored record,
// notification and activity row is something the App itself produced.
// Run with --check to rebuild in memory and compare byte for byte.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const plugin = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');
const CLOCK = require('../fixtures/clock.json').initial_time;
const APP = 'ribbonwell';

// ---- deterministic helpers ----
let state = 0x5eed1e;
const rand = () => { state |= 0; state = state + 0x6D2B79F5 | 0; let t = Math.imul(state ^ state >>> 15, 1 | state); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = rows => rows[int(0, rows.length - 1)];
const shuffle = rows => { const a = [...rows]; for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Local times are Eastern; the offset follows the calendar (Node's built-in Intl), so both yearly changes are right.
const zone = new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', timeZoneName: 'longOffset'});
function iso(utcMs) {
  const offset = zone.formatToParts(new Date(utcMs)).find(p => p.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
  const minutes = (offset[0] === '-' ? -1 : 1) * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  return new Date(utcMs + minutes * 60000).toISOString().slice(0, 19) + offset;
}
const at = text => Date.parse(text);                       // '2026-11-15T10:30:00-05:00'
const between = (from, to) => { const day = at(from) + int(0, Math.floor((at(to) - at(from)) / 86400000)) * 86400000; return day + int(8, 20) * 3600000 + int(0, 59) * 60000 - 12 * 3600000; };

// ---- people, groups, lists ----
const M = (id, name, person) => ({member_id: 'mem-' + id, name, person_id: person ? 'person-' + id : null});
const members = [M('priya', 'Priya Raman', true), M('tomas', 'Tomas Varga', true), M('leela', 'Leela Raman-Varga'), M('arun', 'Arun Raman-Varga'), M('kamala', 'Kamala Raman', true),
  M('dev', 'Dev Raman', true), M('meera', 'Meera Raman'), M('ravi', 'Ravi Raman'), M('anika', 'Anika Raman'), M('jo', 'Jo Okafor', true), M('santi', 'Santi Morales', true), M('noor', 'Noor Haddad'), M('wen', 'Wen Zhao')];
const family = ['priya', 'tomas', 'leela', 'arun', 'kamala', 'dev', 'meera', 'ravi', 'anika'], friends = ['priya', 'tomas', 'jo', 'santi', 'noor', 'wen'];
const groups = [{group_id: 'grp-family', name: 'Raman family', member_ids: family.map(x => 'mem-' + x)}, {group_id: 'grp-friends', name: 'Tuesday supper club', member_ids: friends.map(x => 'mem-' + x)}];
const managers = {leela: 'mem-priya', arun: 'mem-tomas'};
const occasions = {priya: ['Birthday', '2027-02-11T00:00:00-05:00'], tomas: ['Birthday', '2026-12-19T00:00:00-05:00'], leela: ['Birthday', '2027-01-09T00:00:00-05:00'], kamala: ['Birthday', '2027-03-02T00:00:00-05:00']};
const lists = [];
// People set their lists up when they got round to it: most in the first weeks of January 2025, a few months later.
const OPENED = {'priya-family': '2025-01-04T19:42:00-05:00', 'tomas-family': '2025-01-04T20:15:00-05:00', 'leela-family': '2025-01-05T09:31:00-05:00', 'arun-family': '2025-01-05T09:48:00-05:00', 'kamala-family': '2025-01-11T16:07:00-05:00',
  'meera-family': '2025-01-19T21:26:00-05:00', 'ravi-family': '2025-02-08T11:53:00-05:00', 'dev-family': '2025-03-09T18:40:00-04:00', 'anika-family': '2025-06-14T10:22:00-04:00', 'jo-friends': '2025-01-07T22:05:00-05:00',
  'priya-friends': '2025-01-08T07:50:00-05:00', 'tomas-friends': '2025-01-12T13:14:00-05:00', 'santi-friends': '2025-02-02T17:33:00-05:00', 'noor-friends': '2025-04-19T12:08:00-04:00', 'wen-friends': '2025-09-27T20:46:00-04:00'};
for (const [suffix, people] of [['family', family], ['friends', friends]])
  people.forEach(p => lists.push({list_id: 'lst-' + p + '-' + suffix, owner_member_id: 'mem-' + p, group_id: 'grp-' + suffix, managed_by: suffix === 'family' ? managers[p] || null : null,
    occasion_name: suffix === 'family' && occasions[p] ? occasions[p][0] : null, occasion_date: suffix === 'family' && occasions[p] ? occasions[p][1] : null, created_at: OPENED[p + '-' + suffix]}));

let data = {account_id: 'ribbonwell-priya', settings: {notify_item_added: true, notify_exchange_activity: true, draw_salt: 'rw-salt-7f3a9c1e5b2d4860'}, members, groups, lists: [],
  items: [], claims: [], exchanges: [], notifications: [], activity: [], counters: {item: 0, claim: 0, exchange: 0, notification: 0}};

// ---- replay through the App ----
let calls = 0, events = 0;
const ctx = (ms, role = 'agent') => ({app_id: APP, role, virtual_now: iso(ms), binding});
function tool(ms, name, args) {
  const out = plugin.handleTool(ctx(ms), structuredClone(data), APP + '.' + name, {...args, request_id: 'hist-' + String(++calls).padStart(4, '0'), expected_version: {epoch: 1, revision: calls}});
  plugin.validateSeed(ctx(ms), out.data); data = out.data; return out.result;
}
function event(ms, name, payload) {
  const e = {event_id: 'hist-ev-' + String(++events).padStart(4, '0'), at: iso(ms), operation: APP + '.' + name, payload};
  const next = plugin.applyEvent(ctx(ms, 'infra'), structuredClone(data), e); plugin.validateSeed(ctx(ms), next); data = next;
}
const queue = [];
let order = 0;
const plan = (ms, run) => queue.push({ms, order: order++, run});

// ---- item pools (all invented; no brand, product line or real shop) ----
const STORES = ['Fennel & Rye', 'Copperleaf Books', 'Tumble & Thread', 'Larkspur Outfitters', 'Hobb & Marrow Kitchen', 'Pinwheel Toyworks', 'Quillfeather Paper', 'Saltmeadow Home', 'Brambleworks Hardware', 'Mossgate Garden'];
// [name, kind, typical price in cents, two variants]. A name is used on at most two lists, and then in its other variant.
// The things on the lists are real products of real retailers: name, variant, price, shop and link come from
// data/sources/retailers/listings.json (scripts/select-listings.cjs). A product is used once, and it is put on a list no
// earlier than the day its retailer published the listing. Who wants it, when, how many and the note are invented.
const LISTINGS = JSON.parse(fs.readFileSync(path.join(root, 'data/sources/retailers/listings.json'), 'utf8')).listings;
const usedProducts = new Set();
// A product for a list at a time: fit for the owner (a child's list takes children's things), already published, not yet used.
function product(child, ms, test = () => true) {
  const free = LISTINGS.filter(x => x.child === child && !usedProducts.has(x.product_id) && Date.parse(x.published_at) <= ms && test(x));
  if (!free.length) throw Error('No real product is left for ' + (child ? 'a child' : 'an adult') + ' at ' + iso(ms));
  const x = pick(free); usedProducts.add(x.product_id); return x;
}
const wish = x => ({name: x.name, variant: x.variant, price_cents: x.price_cents, store: x.shop, url: x.url});
// What owners write for the people shopping: a note written for that product, so it fits the thing it is on.
// A product with no note of its own gets a plain one. The draw of a note index keeps the random sequence of the history.
const NOTE_FOR = {'Square Hand Hoe': 'The old hoe rusted through.', 'Frontier Cotton Blanket': 'For the guest bed.', "I'm A Little Crabby": 'For game nights with the kids.',
  'Dreamweave Waffle Hand Towels Set of 2': 'White, to match the bathroom.', 'Carter Carry Travel Mug': 'Hazy Blue if they still have it.', 'Elqui 18L Daypack': 'For the coast path in spring.',
  'Happy Salmon (Small Version)': 'For Tuesday suppers.', 'Cast Iron Seasoning Oil': 'For the old skillet.', 'Confidant Hardcover Notebook': 'Dot grid, not lined.',
  'Edison Pendant Light': 'For over the kitchen table.', 'Natural Fiber Cleaning Brush': 'For the cast iron pans.', 'Allpa Getaway 70L Duffel': 'Big enough for a week away.',
  'Block Block Burrito - The Throw Throw Expansion': 'We have the base game already.', 'The Great Gatsby': 'Not the film cover if you can avoid it.', 'Dutch Baby': 'For weekend pancakes.',
  'Carter Slide Mug': 'For the drive to work.', 'Happy Salmon Grab & Game Edition': 'To take on trips.', 'Cowboy Wok': 'Our old wok lost its handle.', 'Dinner at Our Place': 'A signed copy if you see one.',
  'No.10 Cast Iron Skillet Lid': 'To fit the No.10 skillet we have.', "Pacaya 2.0 Insulated Hooded Jacket - Women's": 'XS fits; the S is too long in the sleeves.', 'Square One': 'Broccoli green, please.',
  'Forest Lantern': 'For the camping trip in June.', 'Creative Collage': 'For the art club.', 'American Flag Wool Throw': 'For the porch swing.', "You've Got Crabs: Imitation Crab Expansion": 'Only with the base game, which we have.',
  'Kurt Sasquatch Beanie': 'One size is fine.', 'Night + Day Mugs': 'A set for the office.', 'Pure & Simple Wool Blanket - Camel': 'Twin size, for the spare room.', 'Grit to Grind': 'Paperback is fine.',
  'Enamelware Dining Collection - Slate Gray': 'For picnics; nothing breakable.', 'Cookware Duo': 'The Steam color, to match what we have.', 'Super-Plush Robe': 'XS, please.',
  'Pantone Color Spectrum 1000-Piece Puzzle': 'For the holiday break.', 'Luxe Sateen Fitted Sheet': 'Twin, for the bunk bed.', 'Spout': 'The green one.', 'Global Travel Duffel': 'Black shows less dirt.',
  'Venture Backpack Straps': 'To fit the backpack I already have.', 'Botanica Throw Pillow': 'Just the cover; we have inserts.', "Bravo's Top Chef - Essential": 'For the new apartment.', 'Mente 22L Tote': 'For the farmers market.'};
const noteFor = (x, n) => NOTE_FOR[x.name] ?? (x.variant ? 'The ' + x.variant + ' one, please.' : ['Any version is fine.', 'No rush on this one.'][n % 2]);
const ownerOf = l => l.owner_member_id.slice(4);
const counts = {};
const itemId = owner => { let id; do { id = 'itm-' + owner + '-' + String(counts[owner] = (counts[owner] || 0) + 1).padStart(3, '0'); } while (FIXED_IDS.has(id)); return id; };
// The records the acceptance plan names, each a real product chosen by rule: the first listing that matches, published before the wish.
const fixedProduct = (test, when) => { const x = LISTINGS.find(x => test.test(x.name) && !usedProducts.has(x.product_id) && Date.parse(x.published_at) <= at(when)); if (!x) throw Error('No listing matches ' + test); usedProducts.add(x.product_id); return wish(x); };
const FIXED = {
  'lst-tomas-family': [{id: 'itm-tomas-006', ...fixedProduct(/^No\.8 Cast Iron Skillet$/, '2026-09-12T09:15:00-04:00'), q: 1, when: '2026-09-12T09:15:00-04:00'},
    {id: 'itm-tomas-014', ...fixedProduct(/Hooded Jacket - Men's$/, '2026-10-03T18:40:00-04:00'), q: 1, when: '2026-10-03T18:40:00-04:00'}],
  'lst-priya-family': [{...fixedProduct(/^Home Cook Apron$/, '2026-08-20T08:05:00-04:00'), q: 1, when: '2026-08-20T08:05:00-04:00'}],
  'lst-leela-family': [{...fixedProduct(/Train Rug$/, '2026-10-18T16:20:00-04:00'), q: 2, when: '2026-10-18T16:20:00-04:00'}],
  'lst-santi-friends': [{id: 'itm-santi-007', ...fixedProduct(/Grinder/, '2026-10-25T11:00:00-04:00'), q: 1, when: '2026-10-25T11:00:00-04:00'}]
};
const NAMED = {skillet: FIXED['lst-tomas-family'][0].name, jacket: FIXED['lst-tomas-family'][1].name, apron: FIXED['lst-priya-family'][0].name, train: FIXED['lst-leela-family'][0].name, grinder: FIXED['lst-santi-friends'][0].name};
const FIXED_IDS = new Set(Object.values(FIXED).flat().map(f => f.id).filter(Boolean));
// Some people keep long lists and some barely use theirs.
const TARGET = {'lst-priya-family': 9, 'lst-tomas-family': 12, 'lst-leela-family': 7, 'lst-arun-family': 5, 'lst-kamala-family': 15, 'lst-dev-family': 4, 'lst-meera-family': 11, 'lst-ravi-family': 3, 'lst-anika-family': 8,
  'lst-priya-friends': 7, 'lst-tomas-friends': 5, 'lst-jo-friends': 16, 'lst-santi-friends': 13, 'lst-noor-friends': 6, 'lst-wen-friends': 9};
function addItem(l, ms, f) {
  const owner = ownerOf(l), mine = l.owner_member_id === 'mem-priya' || l.managed_by === 'mem-priya';
  const item = {name: f.name, variant: f.variant ?? null, price_cents: f.price_cents ?? null, store: f.store ?? null, url: f.url ?? null, ...(f.note ? {note: f.note} : {}), priority: f.priority || 'medium', quantity_wanted: f.q || 1};
  if (mine) plan(ms, () => { const id = tool(ms, 'items.add', {id: l.list_id, item}).id; rename[id] = f.id || itemId(owner); });
  else { const id = f.id || itemId(owner); plan(ms, () => event(ms, 'item.added', {actor_member_id: l.managed_by || l.owner_member_id, list_id: l.list_id, item: {item_id: id, ...item}})); }
}
const rename = {};
for (const l of lists) plan(at(l.created_at), () => { data.lists.push(structuredClone(l)); });     // a list exists from the moment its owner opened it
for (const l of lists) {
  const fixed = FIXED[l.list_id] || [], child = ['leela', 'arun'].includes(ownerOf(l)), wanted = TARGET[l.list_id] - fixed.length, opened = at(l.created_at);
  for (let i = 0; i < wanted; i++) {
    // Lists fill up from their first weeks: a couple of items early, more through 2025, the rest up to autumn 2026, the last one this month.
    const planned = i < 2 ? between('2025-01-29T12:00:00-05:00', '2025-04-30T12:00:00-04:00') : i < 5 ? between('2025-03-15T12:00:00-04:00', '2025-12-10T12:00:00-05:00') : i >= wanted - 1 && wanted > 3 ? between('2026-11-02T12:00:00-05:00', '2026-11-16T12:00:00-05:00') : between('2025-06-01T12:00:00-04:00', '2026-10-30T12:00:00-04:00');
    const ms = planned > opened + 86400000 ? planned : opened + int(1, 25) * 86400000 + int(-180, 240) * 60000, x = product(child, ms);
    addItem(l, ms, {...wish(x), note: rand() < 0.3 ? noteFor(x, int(0, 2)) : null, priority: pick(['low', 'medium', 'medium', 'high']), q: (many => x.price_cents <= 4500 ? many : 1)(rand() < 0.14 ? int(2, 4) : 1)});   // nobody asks for four jackets: only small things are wanted in numbers
  }
  for (const f of fixed) addItem(l, at(f.when), f);
}

// ---- exchanges ----
const fam = groups[0].member_ids;
// 1. Last year's family draw, organized by the bound member (reads past).
plan(at('2025-11-10T19:30:00-05:00'), () => { const id = tool(at('2025-11-10T19:30:00-05:00'), 'exchanges.create', {id: 'grp-family', exchange: {name: 'Family draw 2025', budget_cents: 3500,
  join_by: '2025-11-30T23:59:00-05:00', exchange_date: '2025-12-24T18:00:00-05:00', exclusions: [['mem-priya', 'mem-tomas'], ['mem-kamala', 'mem-ravi']]}}).id; rename[id] = 'exc-family-2025';
  tool(at('2025-11-10T19:32:00-05:00'), 'exchanges.join', {id}); });
['tomas', 'kamala', 'dev', 'meera', 'ravi', 'anika'].forEach((p, i) => plan(at('2025-11-12T08:00:00-05:00') + i * 26 * 3600000, () =>
  event(at('2025-11-12T08:00:00-05:00') + i * 26 * 3600000, 'exchange.member_changed', {actor_member_id: 'mem-' + p, exchange_match: {group_id: 'grp-family', name: 'Family draw 2025'}, change: 'joined'})));
plan(at('2025-11-19T21:10:00-05:00'), () => event(at('2025-11-19T21:10:00-05:00'), 'exchange.member_changed', {actor_member_id: 'mem-anika', exchange_match: {group_id: 'grp-family', name: 'Family draw 2025'}, change: 'left'}));
plan(at('2025-11-21T07:45:00-05:00'), () => event(at('2025-11-21T07:45:00-05:00'), 'exchange.member_changed', {actor_member_id: 'mem-anika', exchange_match: {group_id: 'grp-family', name: 'Family draw 2025'}, change: 'joined'}));
plan(at('2025-12-01T09:00:00-05:00'), () => tool(at('2025-12-01T09:00:00-05:00'), 'exchanges.draw', {id: data.exchanges[0].exchange_id}));
// 2. A friends' swap nobody drew (reads expired).
plan(at('2026-03-14T10:00:00-04:00'), () => event(at('2026-03-14T10:00:00-04:00'), 'exchange.opened', {actor_member_id: 'mem-wen', exchange: {exchange_id: 'exc-friends-plants', group_id: 'grp-friends', name: 'Spring plant swap',
  budget_cents: 2000, join_by: '2026-04-05T23:59:00-04:00', exchange_date: '2026-04-18T15:00:00-04:00', exclusions: []}}));
plan(at('2026-03-16T12:20:00-04:00'), () => event(at('2026-03-16T12:20:00-04:00'), 'exchange.member_changed', {actor_member_id: 'mem-noor', exchange_id: 'exc-friends-plants', change: 'joined'}));
// 3. A friends' exchange drawn by its organizer (reads drawn); the bound member takes part.
plan(at('2026-10-20T17:00:00-04:00'), () => event(at('2026-10-20T17:00:00-04:00'), 'exchange.opened', {actor_member_id: 'mem-jo', exchange: {exchange_id: 'exc-friends-potluck', group_id: 'grp-friends', name: 'Autumn potluck gifts',
  budget_cents: 3000, join_by: '2026-11-10T23:59:00-05:00', exchange_date: '2026-12-05T18:30:00-05:00', exclusions: [['mem-priya', 'mem-tomas']]}}));
plan(at('2026-10-21T08:10:00-04:00'), () => tool(at('2026-10-21T08:10:00-04:00'), 'exchanges.join', {id: 'exc-friends-potluck'}));
['tomas', 'noor', 'wen'].forEach((p, i) => plan(at('2026-10-22T09:00:00-04:00') + i * 30 * 3600000, () =>
  event(at('2026-10-22T09:00:00-04:00') + i * 30 * 3600000, 'exchange.member_changed', {actor_member_id: 'mem-' + p, exchange_id: 'exc-friends-potluck', change: 'joined'})));
plan(at('2026-11-11T08:30:00-05:00'), () => event(at('2026-11-11T08:30:00-05:00'), 'exchange.drawn', {exchange_id: 'exc-friends-potluck', assignments: [
  {giver: 'mem-jo', receiver: 'mem-tomas'}, {giver: 'mem-tomas', receiver: 'mem-wen'}, {giver: 'mem-wen', receiver: 'mem-priya'}, {giver: 'mem-priya', receiver: 'mem-noor'}, {giver: 'mem-noor', receiver: 'mem-jo'}]}));
// 4. A family exchange still open for December 2026; the bound member has not joined.
plan(at('2026-11-12T20:15:00-05:00'), () => event(at('2026-11-12T20:15:00-05:00'), 'exchange.opened', {actor_member_id: 'mem-meera', exchange: {exchange_id: 'exc-family-cookies', group_id: 'grp-family', name: 'Cousins\' cookie tin exchange',
  budget_cents: 1500, join_by: '2026-12-01T23:59:00-05:00', exchange_date: '2026-12-20T14:00:00-05:00', exclusions: []}}));
plan(at('2026-11-13T07:50:00-05:00'), () => event(at('2026-11-13T07:50:00-05:00'), 'exchange.member_changed', {actor_member_id: 'mem-anika', exchange_id: 'exc-family-cookies', change: 'joined'}));

// ---- claims ----
const sharedGroups = (a, b) => groups.filter(g => g.member_ids.includes(a) && g.member_ids.includes(b)).map(g => g.group_id);
function eligible(ms, claimer, filter = () => true) {
  const now = iso(ms);
  return data.items.filter(i => { const l = data.lists.find(l => l.list_id === i.list_id);
    return i.status === 'listed' && l.owner_member_id !== claimer && data.groups.find(g => g.group_id === l.group_id).member_ids.includes(claimer) && filter(i, l) &&
      !data.claims.some(c => c.item_id === i.item_id && c.member_id === claimer && c.status !== 'released') &&
      i.quantity_wanted - data.claims.filter(c => c.item_id === i.item_id && (c.status === 'purchased' || c.status === 'reserved' && Date.parse(c.reserved_until) > ms)).reduce((s, c) => s + c.quantity, 0) >= 1; });
}
const adults = members.filter(m => !['mem-leela', 'mem-arun'].includes(m.member_id)).map(m => m.member_id);
// kind: purchased (reserve, then buy), released (reserve, then release), lapsed (reserve long ago), held (reserve this month)
// What the bound member writes on her own claims, which only she can read.
// Each note names the person and the shop of the claimed thing, so it fits whatever it is on.
const CLAIM_NOTES = [(o, i) => 'Check with ' + o + ' that it is still wanted.', (o, i) => 'Order from ' + i.store + ' by the end of the month.', (o, i) => 'Wrap it before giving it to ' + o + '.',
  (o, i) => 'Pick it up at ' + i.store + ' on the weekend.', (o, i) => 'Keep the receipt in case ' + o + ' wants to swap it.', (o, i) => i.variant ? 'Get the ' + i.variant + ', as on the list.' : 'Get the one on the list, nothing else.',
  (o, i) => 'Collect it from ' + i.store + ', do not have it shipped.', () => 'The receipt is in the kitchen drawer.', (o, i) => 'Wait for a sale at ' + i.store + '.', () => 'Hide it in the hall closet until the day.'];
// Notes about a receipt fit only a bought gift; on any other claim the same draw takes a neighboring note, so the random sequence is unchanged.
const RECEIPT = {4: 3, 7: 9};
const claimNote = (item, n, kind) => { if (kind !== 'purchased' && n in RECEIPT) n = RECEIPT[n]; const l = data.lists.find(l => l.list_id === item.list_id), o = members.find(m => m.member_id === l.owner_member_id).name.split(' ')[0]; return CLAIM_NOTES[n](o, item); };
// People shop between seven in the morning and eleven at night; a time that falls in the night moves to the next morning.
const waking = ms => { const hour = Number(iso(ms).slice(11, 13)); return hour >= 7 && hour < 23 ? ms : ms + ((hour < 7 ? 7 - hour : 31 - hour) * 3600000) + int(0, 50) * 60000; };
function claim(ms, claimer, kind, filter, extra = {}) {
  plan(ms, () => {
    const options = eligible(ms, claimer, filter); if (!options.length) throw Error('No eligible item for a planned claim: ' + claimer + ' ' + kind + ' ' + iso(ms));
    const item = extra.first ? options[0] : pick(options), mine = claimer === 'mem-priya', later = waking(ms + int(1, 6) * 86400000 + int(11, 530) * 60000);
    const left = item.quantity_wanted - data.claims.filter(c => c.item_id === item.item_id && c.status !== 'released').reduce((n, c) => n + c.quantity, 0), quantity = left >= 2 && rand() < 0.6 ? 2 : 1;
    const note = extra.note ?? (mine && rand() < 0.75 ? claimNote(item, int(0, CLAIM_NOTES.length - 1), kind) : null);
    let id;
    if (mine) { id = tool(ms, 'claims.reserve', {id: item.item_id, quantity, ...(note ? {note} : {}), ...(extra.tag ? {for_exchange_id: extra.tag()} : {})}).id; rename[id] = 'clm-priya-' + String(counts.claims = (counts.claims || 0) + 1).padStart(3, '0'); }
    else { id = 'clm-' + claimer.slice(4) + '-' + String(counts['c' + claimer] = (counts['c' + claimer] || 0) + 1).padStart(3, '0'); event(ms, 'claim.recorded', {actor_member_id: claimer, item_id: item.item_id, claim_id: id, status: 'reserved', quantity}); }
    if (kind === 'purchased') plan(later, () => mine ? tool(later, 'claims.update', {id, patch: {status: 'purchased'}}) : event(later, 'claim.recorded', {actor_member_id: claimer, item_id: item.item_id, status: 'purchased'}));
    if (kind === 'released') plan(later, () => mine ? tool(later, 'claims.release', {id}) : event(later, 'claim.recorded', {actor_member_id: claimer, item_id: item.item_id, status: 'released'}));
  });
}
// n dates spread evenly over a period: the period is cut into n equal parts and one day is drawn in each.
const spread = (from, to, n, i) => { const a = at(from), step = Math.floor((at(to) - a) / n / 86400000); return between(iso(a + step * i * 86400000), iso(a + (step * (i + 1) - 1) * 86400000)); };
const named = (list, name) => (i, l) => l.list_id === list && i.name === name;
const onList = list => (i, l) => l.list_id === list;
const notOn = (...lists) => (i, l) => !lists.includes(l.list_id) && !Object.values(FIXED).flat().some(f => f.name === i.name);
const others = adults.filter(m => m !== 'mem-priya');
// The six claims on the bound member's own family list (she never sees them).
claim(at('2026-11-08T13:10:00-05:00'), 'mem-tomas', 'purchased', named('lst-priya-family', NAMED.apron));
claim(at('2025-12-05T10:00:00-05:00'), 'mem-kamala', 'purchased', onList('lst-priya-family'));
claim(at('2026-11-12T19:00:00-05:00'), 'mem-dev', 'held', onList('lst-priya-family'));
claim(at('2026-09-28T09:30:00-04:00'), 'mem-meera', 'lapsed', onList('lst-priya-family'));
claim(at('2026-06-03T15:45:00-04:00'), 'mem-ravi', 'released', onList('lst-priya-family'));
claim(at('2026-02-01T11:20:00-05:00'), 'mem-anika', 'purchased', onList('lst-priya-family'));
// Named in the acceptance plan.
claim(at('2026-11-15T10:30:00-05:00'), 'mem-kamala', 'held', named('lst-tomas-family', NAMED.skillet));
claim(at('2026-11-14T20:05:00-05:00'), 'mem-priya', 'held', named('lst-tomas-family', NAMED.jacket), {note: 'Check the size with Tomas\'s sister before buying.'});
plan(at('2026-11-10T14:00:00-05:00'), () => { const item = data.items.find(i => i.name === NAMED.train);
  event(at('2026-11-10T14:00:00-05:00'), 'claim.recorded', {actor_member_id: 'mem-kamala', item_id: item.item_id, claim_id: 'clm-kamala-train', status: 'purchased', quantity: 1}); });
// The bound member's own shopping: one gift for last year's draw, tagged with the exchange.
claim(at('2025-12-06T12:00:00-05:00'), 'mem-priya', 'purchased', (i, l) => { const x = data.exchanges[0], a = x.assignments.find(a => a.giver === 'mem-priya'); return l.owner_member_id === a.receiver && l.group_id === 'grp-family'; },
  {first: true, tag: () => data.exchanges[0].exchange_id, note: 'For the 2025 family draw.'});
// And one for this year's potluck exchange, where she drew a friend.
claim(at('2026-11-13T12:45:00-05:00'), 'mem-priya', 'held', (i, l) => { const x = data.exchanges.find(x => x.exchange_id === 'exc-friends-potluck'), a = x.assignments.find(a => a.giver === 'mem-priya');
  return l.owner_member_id === a.receiver && l.group_id === 'grp-friends' && i.price_cents !== null && i.price_cents <= 3000; }, {first: true, tag: () => 'exc-friends-potluck', note: 'For the potluck exchange. Under the budget.'});
const free = notOn('lst-priya-family', 'lst-priya-friends');
for (const [kind, n, from, to] of [['purchased', 5, '2025-03-20T12:00:00-04:00', '2026-10-20T12:00:00-04:00'], ['released', 2, '2025-05-10T12:00:00-04:00', '2026-09-30T12:00:00-04:00'],
  ['lapsed', 2, '2026-09-05T12:00:00-04:00', '2026-10-28T12:00:00-04:00'], ['held', 2, '2026-11-06T12:00:00-05:00', '2026-11-16T12:00:00-05:00']])
  for (let i = 0; i < n; i++) claim(spread(from, to, n, i), 'mem-priya', kind, free);
// Everybody else's claims on each other's lists.
// Birthdays fall all through the year, so people reserve and buy from the first spring on.
for (const [kind, n, from, to] of [['purchased', 22, '2025-02-03T12:00:00-05:00', '2026-10-31T12:00:00-04:00'], ['purchased', 8, '2025-11-22T12:00:00-05:00', '2025-12-21T12:00:00-05:00'], ['purchased', 3, '2026-01-20T12:00:00-05:00', '2026-02-09T12:00:00-05:00'], ['purchased', 1, '2025-10-04T12:00:00-04:00', '2025-10-26T12:00:00-04:00'], ['released', 7, '2025-02-12T12:00:00-05:00', '2026-10-15T12:00:00-04:00'],
  ['lapsed', 6, '2026-08-20T12:00:00-04:00', '2026-10-30T12:00:00-04:00'], ['held', 7, '2026-11-05T12:00:00-05:00', '2026-11-16T12:00:00-05:00']])
  for (let i = 0; i < n; i++) claim(spread(from, to, n, i), pick(others), kind, free);

// ---- later changes by list owners ----
// Two material changes and one removal hit items the bound member has claimed (three claim.item_changed notifications at most).
function ownerChange(ms, select, change) {
  plan(ms, () => { const item = select(); if (!item) return; const l = data.lists.find(l => l.list_id === item.list_id), actor = l.managed_by || l.owner_member_id;
    if (actor === 'mem-priya') return; event(ms, 'item.changed', {actor_member_id: actor, item_id: item.item_id, ...change(item)}); });
}
const priyaClaimed = (status, also = () => true) => () => { const c = data.claims.filter(c => c.member_id === 'mem-priya' && c.status === status && !FIXED['lst-tomas-family'].some(f => f.id === c.item_id || rename[c.item_id] === f.id))
  .map(c => data.items.find(i => i.item_id === c.item_id)).filter(i => i.status === 'listed' && i.name !== NAMED.jacket && also(i)); return c[0]; };
// Each of these is an owner correcting what they first typed, so the item ends on the listing's own value:
// the wish starts with a rounded price or without the color, and the change sets the real one.
const correct = (field, first) => i => { const real = i[field]; i[field] = first(real); return {patch: {[field]: real}}; };
ownerChange(at('2025-10-06T19:20:00-04:00'), priyaClaimed('purchased'), correct('price_cents', v => Math.max(500, Math.round(v / 500) * 500 - 500)));
ownerChange(at('2026-10-12T09:00:00-04:00'), priyaClaimed('purchased', i => i.variant !== null), correct('variant', () => null));
ownerChange(at('2026-11-09T18:30:00-05:00'), priyaClaimed('reserved'), correct('price_cents', v => Math.max(500, Math.round(v / 500) * 500 - 500)));
const unclaimed = () => shuffle(data.items.filter(i => i.status === 'listed' && !Object.values(FIXED).flat().some(f => f.name === i.name) && !data.claims.some(c => c.item_id === i.item_id) &&
  !['mem-priya'].includes(data.lists.find(l => l.list_id === i.list_id).owner_member_id) && data.lists.find(l => l.list_id === i.list_id).managed_by !== 'mem-priya'));
for (let i = 0; i < 5; i++) ownerChange(between('2026-03-01T12:00:00-05:00', '2026-10-25T12:00:00-04:00'), () => unclaimed()[0], () => ({removed: true}));
for (let i = 0; i < 4; i++) ownerChange(between('2026-04-01T12:00:00-04:00', '2026-10-25T12:00:00-04:00'), () => unclaimed()[0], it => ({patch: {note: ['We could use one more.', 'One more would be welcome.', 'A second one for visitors.', 'Now wanted for both of us.'][i], quantity_wanted: Math.min(20, it.quantity_wanted + 1)}}));
// The bound member tidies her own list once: removes an item and restores it, and removes another for good.
plan(at('2026-07-19T10:00:00-04:00'), () => { const mine = data.items.filter(i => i.list_id === 'lst-priya-friends' && i.status === 'listed'); tool(at('2026-07-19T10:00:00-04:00'), 'items.remove', {id: mine[0].item_id});
  tool(at('2026-07-19T10:06:00-04:00'), 'items.restore', {id: mine[0].item_id}); tool(at('2026-07-19T10:09:00-04:00'), 'items.remove', {id: mine[1].item_id}); });

// ---- run ----
// With --at <timestamp> --out <file> the history stops at that time and is written as a seed for a run that starts then
// (for a task set earlier than the fixture clock). Without it, the whole history is replayed and the delivered files are written.
const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; };
const TRIM = arg('--at'), LIMIT = TRIM ? at(TRIM) : at(CLOCK);
if (TRIM && (Number.isNaN(LIMIT) || LIMIT > at(CLOCK) || LIMIT < at('2025-01-04T19:42:00-05:00') || !arg('--out'))) throw Error('Use --at <a time with its offset, from 2025-01-04T19:42:00-05:00 to the fixture clock> --out <file>.');
while (queue.length) { queue.sort((a, b) => a.ms - b.ms || a.order - b.order); const next = queue.shift();
  if (next.ms >= LIMIT) { if (TRIM) break; throw Error('History reaches past the fixture clock.'); } next.run(); }

// ---- history IDs replace the run counters, which start again from zero ----
let n = 0;
for (const note of data.notifications) rename[note.notification_id] = 'ntf-' + String(++n).padStart(3, '0');
let text = JSON.stringify(data);
for (const [from, to] of Object.entries(rename).sort((a, b) => b[0].length - a[0].length)) text = text.split('"' + from + '"').join('"' + to + '"');
data = JSON.parse(text);
data.counters = {item: 0, claim: 0, exchange: 0, notification: 0};
plugin.validateSeed({app_id: APP, virtual_now: TRIM || CLOCK, binding}, data);
const ids = [...data.items.map(i => i.item_id), ...data.claims.map(c => c.claim_id)];
if (new Set(ids).size !== ids.length) throw Error('Renamed IDs collide.');
if (TRIM) { fs.writeFileSync(path.resolve(arg('--out')), JSON.stringify(data, null, 1) + '\n');
  console.log(JSON.stringify({seed_for_clock: TRIM, written: arg('--out'), lists: data.lists.length, items: data.items.length, claims: data.claims.length, exchanges: data.exchanges.length, notifications: data.notifications.length}, null, 1)); return; }

const summary = {lists: data.lists.length, items: data.items.length, removed_items: data.items.filter(i => i.status === 'removed').length, claims: data.claims.length,
  claims_by_status: Object.fromEntries(['reserved', 'purchased', 'released'].map(s => [s, data.claims.filter(c => c.status === s).length])),
  lapsed_at_clock: data.claims.filter(c => c.status === 'reserved' && Date.parse(c.reserved_until) <= Date.parse(CLOCK)).length,
  claims_on_bound_member_family_list: data.claims.filter(c => data.items.find(i => i.item_id === c.item_id).list_id === 'lst-priya-family').length,
  exchanges: data.exchanges.length, notifications: data.notifications.length, activity: data.activity.length,
  first_record: data.lists.map(l => l.created_at).sort()[0], last_record: data.activity[data.activity.length - 1].at};
// ---- what happens after the clock: 18 November to 31 December 2026 ----
// These records are not in the seed. Each exists only once its event is applied, so nothing dated after the clock can be read before its time.
// The events are built by applying them, in order, to a copy of the finished seed, so each one is valid when the ones before it have run.
const seed = structuredClone(data);
state = 0x1a7e2026;
const later = [], sch = {};
let sn = 0;
const stage = (ms, name, payload) => later.push({ms, name, payload});
const day = (d, h, m) => at(d + 'T' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':00-05:00');
const theirs = lists.filter(l => l.owner_member_id !== 'mem-priya' && l.managed_by !== 'mem-priya');
const days = ['2026-11-19', '2026-11-21', '2026-11-23', '2026-11-27', '2026-11-28', '2026-11-30', '2026-12-02', '2026-12-04', '2026-12-06', '2026-12-09', '2026-12-11', '2026-12-13', '2026-12-16', '2026-12-19', '2026-12-26', '2026-12-29'];
days.forEach(d => stage(day(d, int(8, 21), int(0, 59)), 'add', null));
['dev', 'kamala', 'ravi', 'tomas'].forEach((p, i) => stage(day(['2026-11-20', '2026-11-22', '2026-11-25', '2026-11-29'][i], 9 + 3 * i, 12 * i + 5), 'exchange.member_changed', {actor_member_id: 'mem-' + p, exchange_id: 'exc-family-cookies', change: 'joined'}));
stage(day('2026-12-02', 8, 30), 'exchange.drawn', {exchange_id: 'exc-family-cookies', assignments: 'cycle'});
// Holiday shopping: holds and purchases on other people's lists, chosen when the event is built from what is free at that moment.
const shopDays = ['2026-11-20', '2026-11-24', '2026-11-27', '2026-11-28', '2026-11-30', '2026-12-01', '2026-12-03', '2026-12-05', '2026-12-07', '2026-12-08', '2026-12-10', '2026-12-12', '2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18', '2026-12-20', '2026-12-22', '2026-12-27', '2026-12-30'];
shopDays.forEach((d, i) => stage(day(d, int(9, 20), int(0, 59)), 'hold', {claimer: pick(others), buy: i % 4 !== 3}));
['2026-11-26', '2026-12-10', '2026-12-21', '2026-12-28', '2026-12-31'].forEach((d, i) => stage(day(d, 11 + i % 3, 10 * i + 4), 'owner', {removed: i === 3}));
const schedule = [];
const emit = (ms, name, payload) => { const e = {event_id: 'sch-rw-' + String(++sn).padStart(3, '0'), at: iso(ms), operation: APP + '.' + name, payload};
  const next = plugin.applyEvent(ctx(ms, 'infra'), structuredClone(data), e); plugin.validateSeed(ctx(ms), next); data = next; schedule.push(e); };
while (later.length) { later.sort((a, b) => a.ms - b.ms); const e = later.shift(), ms = e.ms;
  if (ms < at(CLOCK) || ms > at('2026-12-31T23:59:00-05:00')) throw Error('A scheduled event falls outside 18 November to 31 December 2026.');
  if (e.name === 'add') { const l = pick(theirs), owner = ownerOf(l), x = product(['leela', 'arun'].includes(owner), ms);
    emit(ms, 'item.added', {actor_member_id: l.managed_by || l.owner_member_id, list_id: l.list_id, item: {item_id: 'itm-' + owner + '-s' + String(sch[owner] = (sch[owner] || 0) + 1).padStart(2, '0'),
      ...wish(x), priority: pick(['low', 'medium', 'high']), quantity_wanted: 1}});
  } else if (e.name === 'hold') { const options = eligible(ms, e.payload.claimer, (i, l) => l.list_id !== 'lst-priya-family' && !Object.values(FIXED).flat().some(f => f.name === i.name));
    const item = pick(options), id = 'clm-' + e.payload.claimer.slice(4) + '-s' + String(sch['c' + e.payload.claimer] = (sch['c' + e.payload.claimer] || 0) + 1).padStart(2, '0');
    emit(ms, 'claim.recorded', {actor_member_id: e.payload.claimer, item_id: item.item_id, claim_id: id, status: 'reserved'});
    const bought = ms + int(1, 4) * 86400000 + int(1, 6) * 1800000;
    if (e.payload.buy && bought < at('2026-12-31T22:00:00-05:00')) stage(bought, 'claim.recorded', {actor_member_id: e.payload.claimer, item_id: item.item_id, status: 'purchased'});
  } else if (e.name === 'owner') { const item = unclaimed()[0], l = data.lists.find(l => l.list_id === item.list_id);
    emit(ms, 'item.changed', {actor_member_id: l.managed_by || l.owner_member_id, item_id: item.item_id, ...(e.payload.removed ? {removed: true} : {patch: {note: pick(['No rush on this one.', 'Still wanted for the holidays.', 'Any version is fine.'])}})});
  } else if (e.name === 'exchange.drawn') { const ids = data.exchanges.find(x => x.exchange_id === 'exc-family-cookies').participant_ids;
    emit(ms, e.name, {exchange_id: 'exc-family-cookies', assignments: ids.map((giver, i) => ({giver, receiver: ids[(i + 1) % ids.length]}))});
  } else emit(ms, e.name, e.payload);
}
const after = data; data = seed;
const summaryLater = {events: schedule.length, first: schedule[0].at, last: schedule.at(-1).at, items_added: after.items.length - seed.items.length, claims_added: after.claims.length - seed.claims.length,
  notifications_added: after.notifications.length - seed.notifications.length, activity_added: after.activity.length - seed.activity.length};
const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
dataset.expected_counts = {records: plugin.records(data).length, assets: 0};
const files = {'fixtures/schedules/late-2026.json': JSON.stringify(schedule, null, 1) + '\n', 'fixtures/minimal.json': JSON.stringify(data, null, 1) + '\n', 'contribution/dataset.json': JSON.stringify(dataset, null, 2) + '\n'};
let drift = false;
for (const [name, body] of Object.entries(files)) {
  const file = path.join(root, name); fs.mkdirSync(path.dirname(file), {recursive: true});
  if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) { drift = true; console.error('Generated file drift: ' + name); } }
  else fs.writeFileSync(file, body);
}
if (drift) process.exitCode = 1; else console.log(JSON.stringify({...summary, scheduled_after_clock: summaryLater}, null, 1));
