'use strict';
// Business tests on the App-only harness (tests/harness.cjs): every call is checked against its input and output
// schema, a read may not change state, and the seed is validated again after every write and event.
//
// The seed holds the reference store's frames, chosen by a script, so no test names a frame by hand: each takes the
// records it needs from the seed by what they are (a saved color, a color on sale, a frame that is not saved).
const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const {fixture} = require('./harness.cjs');
const S = require('../fixtures/minimal.json');
const T = 'framewright.';
const code = fn => {try {fn();} catch (e) {return e.code;} return null;};
const at = '2027-01-13T09:00:00-05:00';
const frameOf = id => S.frames.find(f => f.frame_id === id);
const A = frameOf(S.favorites[0].frame_id), A_COLOR = S.favorites[0].color_id;   // saved as fav-1
const FREE = require('./cases.json').write.args, B = frameOf(FREE.frame_id);       // not saved, two colors or more
const SALE = (() => {for (const f of S.frames) for (const x of f.colors) if (x.price_cents < x.list_price_cents) return [f, x];})();
const NONE = 'frm-nothing-50', NO_COLOR = 'no-such-color';
const dollars = cents => '$' + (cents / 100).toFixed(2);
// Every page of a search.
const everyPage = (f, args = {}) => {const out = []; let page = 1, r; do {r = f.call(T + 'frames.search', {page_size:60, ...args, page}); out.push(...r.frames); page++;} while (page <= r.pages); return out;};
const ids = list => list.map(x => x.frame_id || x.id);
const tally = (list, key) => {const m = {}; for (const x of list) m[key(x)] = (m[key(x)] || 0) + 1; return m;};
const most = key => Object.entries(tally(S.frames, key)).sort((a, b) => b[1] - a[1])[0][0];
const SHAPE = most(f => f.shape), MATERIAL = most(f => f.material_family);

test('generated contract files and fixtures match their sources', () => {
  for (const script of ['build.cjs', 'generate-fixture.cjs']) execFileSync(process.execPath, [path.join(__dirname, '../scripts', script), '--check']);
});

test('the seed holds the records the tests rely on, and every frame carries what the store states', () => {
  assert.ok(S.frames.length >= 15);
  assert.ok(A.colors.length >= 3 && B.colors.length >= 2 && !S.favorites.some(v => v.frame_id === B.frame_id) && SALE);
  for (const f of S.frames) {
    assert.ok(f.brand && f.name && f.model_code && f.material, f.frame_id);
    for (const x of f.colors) {assert.match(x.gtin, /^\d{8,14}$/); assert.ok(x.price_cents > 0 && x.price_cents <= x.list_price_cents && x.lens_width_mm && x.bridge_mm && x.temple_mm);}
  }
  // No fact is made up where the store states none.
  assert.ok(S.frames.every(f => f.rating === null && f.review_count === 0 && f.rim === null && f.lens_height_mm === null && f.maker === null));
});

test('frames.search lists the whole catalogue in the store order, with a count for every filter value', () => {
  const f = fixture(), r = f.call(T + 'frames.search');
  assert.equal(r.total, S.frames.length);
  assert.equal(r.page_size, 24);
  assert.deepEqual(ids(r.frames), ids(S.frames.slice(0, 24)));
  assert.deepEqual(ids(everyPage(f, {page_size:5})), ids(S.frames));
  assert.equal(r.sort, 'recommended');
  for (const k of ['shape', 'material', 'color', 'size', 'brand']) assert.ok(r.facets[k].length > 1, k);
  for (const k of ['shape', 'material', 'size', 'brand']) assert.equal(r.facets[k].reduce((n, x) => n + x.count, 0), r.total, k);
  assert.deepEqual(Object.fromEntries(r.facets.brand.map(x => [x.value, x.count])), tally(S.frames, x => x.brand));
  // A frame shows the price and the badges of its first color, and its full price only while that color is on sale.
  for (const x of r.frames) {
    const s = frameOf(x.id), lead = s.colors[0];
    assert.equal(x.price_label, dollars(lead.price_cents)); assert.equal(x.on_sale, lead.price_cents < lead.list_price_cents);
    assert.equal(x.list_price_label, x.on_sale ? dollars(lead.list_price_cents) : null); assert.deepEqual(x.badges, s.badges);
  }
});

test('each filter narrows the list, and filters combine', () => {
  const f = fixture(), all = S.frames;
  const found = args => ids(everyPage(f, args));
  const color = most(x => x.colors[0].family), size = most(x => x.size);
  assert.deepEqual(found({shape:SHAPE}), ids(all.filter(x => x.shape === SHAPE)));
  assert.deepEqual(found({material:MATERIAL}), ids(all.filter(x => x.material_family === MATERIAL)));
  assert.deepEqual(found({color}), ids(all.filter(x => x.colors.some(c => c.family === color))));
  assert.deepEqual(found({size}), ids(all.filter(x => x.size === size)));
  assert.deepEqual(found({brand:B.brand.toLowerCase()}), ids(all.filter(x => x.brand === B.brand)));
  assert.deepEqual(found({shape:SHAPE, material:MATERIAL}), ids(all.filter(x => x.shape === SHAPE && x.material_family === MATERIAL)));
  assert.deepEqual(found({shape:'cat_eye'}), ids(all.filter(x => x.shape === 'cat_eye')));
  assert.deepEqual(found({price_max_cents:20000}), ids(all.filter(x => x.price_cents <= 20000)));
  assert.deepEqual(found({price_min_cents:30000, price_max_cents:40000}), ids(all.filter(x => x.price_cents >= 30000 && x.price_cents <= 40000)));
  // Free text reads the brand, the name, the model code and the barcode of each color.
  assert.deepEqual(found({query:B.colors[1].gtin}), [B.frame_id]);
  const words = (B.brand + ' ' + B.model_code).toLowerCase().split(/\s+/);
  assert.deepEqual(found({query:B.brand + ' ' + B.model_code}), ids(all.filter(x => words.every(w => [x.brand, x.name, x.model_code, ...x.colors.map(c => c.gtin)].join(' ').toLowerCase().includes(w)))));
  assert.ok(found({query:B.brand + ' ' + B.model_code}).includes(B.frame_id));
  assert.deepEqual(found({query:'no such frame'}), []);
  // Shape, material and color are searched too, and spaces, hyphens and capitals do not matter (the searches of the review).
  const has = (q, keep) => {const got = found({query:q}); assert.ok(got.length > 0, q + ' finds frames'); for (const x of all.filter(keep)) assert.ok(got.includes(x.frame_id), q + ' finds ' + x.frame_id); return got;};
  const fam = v => x => x.colors.some(c => c.family === v), named = (x, re) => re.test(x.brand + ' ' + x.name);
  assert.deepEqual(has('round', x => x.shape === 'round'), ids(all.filter(x => x.shape === 'round' || named(x, /round/i))));
  has('tortoise', fam('tortoise'));
  assert.deepEqual(has('black square', x => x.shape === 'square' && fam('black')(x)), ids(all.filter(x => x.shape === 'square' && x.colors.some(c => c.family === 'black' || /black/i.test(c.name)))));
  assert.deepEqual(has('Miu Miu black', x => x.brand === 'Miu Miu' && fam('black')(x)), ids(all.filter(x => x.brand === 'Miu Miu' && fam('black')(x))));
  assert.deepEqual(has('rayban', x => x.brand === 'Ray-Ban'), ids(all.filter(x => x.brand === 'Ray-Ban')));
  assert.deepEqual(found({query:'RAY BAN'}), found({query:'rayban'}));
  assert.deepEqual(found({query:'VE-1287'}), ['frm-versace-ve1287']);
  assert.deepEqual(found({query:'ve 1287'}), ['frm-versace-ve1287']);
  has('metal', x => x.material_family === 'metal');
  assert.deepEqual(found({query:'round', shape:'round', color:'gold'}), ids(all.filter(x => x.shape === 'round' && fam('gold')(x))));   // a search and the filters combine
  assert.deepEqual(found({query:'- -'}), ids(all));                                                                                  // nothing to look for
  assert.equal(code(() => f.call(T + 'frames.search', {price_min_cents:20000, price_max_cents:10000})), 'invalid_arguments');
});

test('a filter value is counted with the other filters applied, not with its own', () => {
  const f = fixture(), r = f.call(T + 'frames.search', {shape:SHAPE, material:MATERIAL, page_size:60});
  assert.deepEqual(ids(r.frames), ids(S.frames.filter(x => x.shape === SHAPE && x.material_family === MATERIAL)));
  // Shape counts are over frames of that material in every shape; material counts are over frames of that shape in every material.
  assert.deepEqual(Object.fromEntries(r.facets.shape.map(x => [x.value, x.count])), tally(S.frames.filter(x => x.material_family === MATERIAL), x => x.shape));
  assert.deepEqual(Object.fromEntries(r.facets.material.map(x => [x.value, x.count])), tally(S.frames.filter(x => x.shape === SHAPE), x => x.material_family));
});

test('sorting and paging', () => {
  const f = fixture(), by = cmp => [...S.frames].sort((a, b) => cmp(a, b) || a.frame_id.localeCompare(b.frame_id));
  assert.deepEqual(ids(everyPage(f, {sort:'price_low'})), ids(by((a, b) => a.price_cents - b.price_cents)));
  assert.deepEqual(ids(everyPage(f, {sort:'price_high'})), ids(by((a, b) => b.price_cents - a.price_cents)));
  assert.deepEqual(ids(everyPage(f, {sort:'newest'})), ids(by((a, b) => b.listed_on.localeCompare(a.listed_on))));
  const pages = Math.ceil(S.frames.length / 5);
  const p1 = f.call(T + 'frames.search', {page_size:5}), last = f.call(T + 'frames.search', {page_size:5, page:pages}), beyond = f.call(T + 'frames.search', {page_size:5, page:pages + 7});
  assert.equal(p1.pages, pages); assert.equal(p1.frames.length, 5); assert.equal(last.frames.length, S.frames.length - 5 * (pages - 1));
  assert.equal(beyond.page, pages, 'a page past the end is the last page');
  assert.deepEqual(ids(beyond.frames), ids(last.frames));
});

test('in_stock_only leaves out a frame only when none of its colors is in stock', () => {
  const f = fixture();
  assert.equal(f.call(T + 'frames.search', {in_stock_only:true}).total, S.frames.length);
  B.colors.slice(1).forEach((x, i) => f.event({event_id:'evt-a' + i, at, operation:'catalog.stock_changed', payload:{frame_id:B.frame_id, color_id:x.color_id, state:'discontinued'}}));
  assert.ok(ids(everyPage(f, {in_stock_only:true})).includes(B.frame_id), 'one color in stock keeps the frame in the list');
  f.event({event_id:'evt-b', at, operation:'catalog.stock_changed', payload:{frame_id:B.frame_id, color_id:B.colors[0].color_id, state:'backordered', available_on:'2027-02-22'}});
  const left = ids(everyPage(f, {in_stock_only:true}));
  assert.equal(left.length, S.frames.length - 1);
  assert.ok(!left.includes(B.frame_id));
  assert.equal(f.call(T + 'frames.search', {query:B.colors[0].gtin}).frames[0].available, false);
});

test('frames.get shows what the store states: material, and for each color its size numbers, price, barcode and stock', () => {
  const f = fixture(), get = id => f.call(T + 'frames.get', {id}).frame;
  const a = get(A.frame_id);
  assert.equal(a.model_code, A.model_code); assert.equal(a.material_label, A.material); assert.equal(a.shape_label.toLowerCase().replace(' ', '_'), A.shape);
  assert.deepEqual(a.colors.map(x => [x.name, x.gtin, x.measurements_label, x.price_label]), A.colors.map(x => [x.name, x.gtin, x.lens_width_mm + '-' + x.bridge_mm + '-' + x.temple_mm, dollars(x.price_cents)]));
  assert.equal(a.measurements_label, a.colors[0].measurements_label); assert.equal(a.price_label, a.colors[0].price_label);
  // A color on sale shows both prices; a color at full price shows one.
  const [sf, sx] = SALE, sale = get(sf.frame_id).colors.find(x => x.color_id === sx.color_id);
  assert.equal(sale.on_sale, true); assert.equal(sale.price_label, dollars(sx.price_cents)); assert.equal(sale.list_price_label, dollars(sx.list_price_cents));
  const full = S.frames.flatMap(x => x.colors.map(c => [x, c])).find(([, c]) => c.price_cents === c.list_price_cents);
  assert.equal(get(full[0].frame_id).colors.find(x => x.color_id === full[1].color_id).list_price_label, null);
  // What the store does not state is shown as not stated, never filled in.
  assert.equal(a.rating_label, 'No ratings yet'); assert.equal(a.rim_label, 'Not stated'); assert.equal(a.lens_height_mm, null);
  assert.equal(a.rx_range_label, 'Sphere -20.00 to +20.00, cylinder up to 20.00');
  f.event({event_id:'evt-1', at, operation:'catalog.stock_changed', payload:{frame_id:A.frame_id, color_id:A.colors[1].color_id, state:'backordered', available_on:'2027-02-08'}});
  f.event({event_id:'evt-2', at, operation:'catalog.stock_changed', payload:{frame_id:A.frame_id, color_id:A.colors[2].color_id, state:'discontinued'}});
  const after = get(A.frame_id).colors;
  assert.equal(after[1].stock_label, 'Backordered until Feb 8, 2027'); assert.equal(after[1].available, false);
  assert.equal(after[2].stock_label, 'No longer available'); assert.equal(after[0].stock_label, 'In stock');
  // A frame whose source states no material says so, and is under no material value.
  const bare = fixture({patch:d => {const x = d.frames[0]; x.material = x.material_family = x.material_note = null;}});
  assert.equal(bare.call(T + 'frames.get', {id:S.frames[0].frame_id}).frame.material_label, 'Material not stated');
  const r = bare.call(T + 'frames.search');
  assert.equal(r.facets.material.reduce((n, x) => n + x.count, 0), r.total - 1);
  assert.equal(code(() => get(NONE)), 'not_found');
});

test('favorites: list newest first, save once, remove, and the frame shows what is saved', () => {
  const f = fixture(), first = B.colors[0];
  assert.deepEqual(f.call(T + 'favorites.list').favorites.map(v => v.id), ['fav-2', 'fav-1']);
  const saved = f.call(T + 'favorites.add', FREE);
  assert.equal(saved.outcome, 'saved'); assert.equal(saved.id, 'fav-3'); assert.equal(saved.favorite.color_name, first.name); assert.equal(saved.favorite.brand, B.brand);
  assert.equal(saved.favorite.price_cents, first.price_cents, 'a saved color shows its own price');
  assert.equal(f.call(T + 'frames.get', {id:B.frame_id}).frame.colors.find(x => x.color_id === first.color_id).favorite_id, 'fav-3');
  const again = f.call(T + 'favorites.add', FREE);
  assert.equal(again.outcome, 'already_saved'); assert.equal(again.id, 'fav-3'); assert.equal(f.data.favorites.length, 3);
  assert.equal(code(() => f.call(T + 'favorites.add', {frame_id:B.frame_id, color_id:NO_COLOR})), 'unknown_color');
  assert.equal(code(() => f.call(T + 'favorites.add', {frame_id:NONE, color_id:first.color_id})), 'not_found');
  assert.equal(f.call(T + 'favorites.remove', {id:'fav-1'}).outcome, 'removed');
  assert.deepEqual(f.call(T + 'favorites.list').favorites.map(v => v.id), ['fav-3', 'fav-2']);
  assert.equal(code(() => f.call(T + 'favorites.remove', {id:'fav-1'})), 'not_found');
  assert.equal(f.call(T + 'account.get').account.favorites, 2);
  // A new favorite after a removal takes the first free number, so IDs never repeat while a record holds them.
  assert.equal(f.call(T + 'favorites.add', {frame_id:B.frame_id, color_id:B.colors[1].color_id}).id, 'fav-1');
  // A color on sale keeps both prices in the saved list.
  const [sf, sx] = SALE, v = f.call(T + 'favorites.add', {frame_id:sf.frame_id, color_id:sx.color_id}).favorite;
  assert.equal(v.on_sale, true); assert.equal(v.list_price_label, dollars(sx.list_price_cents));
});

test('a saved color keeps showing its current stock', () => {
  const f = fixture(), target = {frame_id:A.frame_id, color_id:A_COLOR};
  f.event({event_id:'evt-1', at, operation:'catalog.stock_changed', payload:{...target, state:'backordered', available_on:'2027-02-22'}});
  const v = f.call(T + 'favorites.list').favorites.find(x => x.id === 'fav-1');
  assert.equal(v.stock_label, 'Backordered until Feb 22, 2027'); assert.equal(v.available, false);
  f.event({event_id:'evt-2', at:'2027-01-20T09:00:00-05:00', operation:'catalog.stock_changed', payload:{...target, state:'in_stock'}});
  assert.equal(f.call(T + 'favorites.list').favorites.find(x => x.id === 'fav-1').stock_label, 'In stock');
});

test('events: a stock change needs its date, the user saves between sessions, a mistake in the schedule is rejected', () => {
  const f = fixture(), target = {frame_id:A.frame_id, color_id:A_COLOR};
  assert.equal(code(() => f.event({event_id:'evt-1', at, operation:'catalog.stock_changed', payload:{...target, state:'backordered'}})), 'invalid_event');
  assert.equal(code(() => f.event({event_id:'evt-2', at, operation:'catalog.stock_changed', payload:{...target, state:'in_stock', available_on:'2027-02-22'}})), 'invalid_event');
  assert.equal(code(() => f.event({event_id:'evt-3', at, operation:'catalog.stock_changed', payload:{frame_id:A.frame_id, color_id:NO_COLOR, state:'discontinued'}})), 'unknown_frame');
  f.event({event_id:'evt-4', at, operation:'user.favorite_added', payload:FREE});
  assert.equal(f.data.favorites.at(-1).added_at, at);
  f.event({event_id:'evt-5', at, operation:'user.favorite_added', payload:FREE});
  assert.equal(f.data.favorites.length, 3, 'a color that is already saved is left as it is');
  assert.equal(code(() => f.event({event_id:'evt-6', at, operation:'user.favorite_added', payload:{frame_id:NONE, color_id:FREE.color_id}})), 'unknown_frame');
});

test('an expired session answers signed_out on every operation until it is restored', () => {
  const f = fixture();
  f.event({event_id:'evt-1', at, operation:'account.session_expired', payload:{account_id:'acct-tamsin'}});
  for (const [name, args] of [['account.get', {}], ['frames.search', {}], ['frames.get', {id:A.frame_id}], ['favorites.list', {}], ['favorites.add', FREE], ['favorites.remove', {id:'fav-1'}]]) {
    assert.equal(code(() => f.call(T + name, args)), 'signed_out', name);
  }
  assert.equal(f.data.favorites.length, 2);
  assert.equal(code(() => f.event({event_id:'evt-2', at, operation:'account.session_restored', payload:{account_id:'acct-other'}})), 'invalid_event');
  f.event({event_id:'evt-3', at:'2027-01-13T09:10:00-05:00', operation:'account.session_restored', payload:{account_id:'acct-tamsin'}});
  assert.equal(f.call(T + 'account.get').account.signed_out, false);
});

test('the seed check refuses broken records', () => {
  const broken = patch => code(() => fixture({patch}));
  const multi = d => d.frames.find(x => x.colors.length > 1);
  assert.equal(broken(d => {d.frames[0].colors[0].stock = {state:'backordered', available_on:null};}), 'invalid_seed');
  assert.equal(broken(d => {d.frames[0].colors[0].stock = {state:'in_stock', available_on:'2027-02-01'};}), 'invalid_seed');
  assert.equal(broken(d => {d.frames[1].frame_id = d.frames[0].frame_id;}), 'invalid_seed');
  assert.equal(broken(d => {const x = multi(d); x.colors[1].color_id = x.colors[0].color_id;}), 'invalid_seed');
  assert.equal(broken(d => {d.frames[0].rating = 4.5;}), 'invalid_seed', 'a rating with no reviews');
  assert.equal(broken(d => {d.frames[0].material_family = null;}), 'invalid_seed');
  // A frame carries the size numbers and prices of its first color, and no color costs more than its full price.
  assert.equal(broken(d => {d.frames[0].price_cents += 100;}), 'invalid_seed');
  assert.equal(broken(d => {d.frames[0].lens_width_mm += 1;}), 'invalid_seed');
  assert.equal(broken(d => {const x = multi(d).colors[1]; x.price_cents = x.list_price_cents + 100;}), 'invalid_seed');
  // A barcode that is not digits is refused by the seed schema, before the App's own check.
  assert.ok(broken(d => {d.frames[0].colors[0].gtin = 'not-a-barcode';}));
  assert.equal(broken(d => {d.favorites[0].color_id = NO_COLOR;}), 'invalid_seed');
  assert.equal(broken(d => {d.favorites[1].frame_id = d.favorites[0].frame_id; d.favorites[1].color_id = d.favorites[0].color_id;}), 'invalid_seed');
  assert.equal(broken(d => {d.favorites[0].frame_id = NONE;}), 'invalid_seed');
});

// The public verifier runs this file alone, so it brings the other test files with it: prescriptions, lenses and the bag;
// insurance, checkout, orders, returns and notices.
require('./lenses.test.cjs');
require('./orders.test.cjs');
