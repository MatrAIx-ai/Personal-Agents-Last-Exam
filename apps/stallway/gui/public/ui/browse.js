import {el, inView, read, write, can, toast, link, path, pic, icon, money, when, count, stars, productCard, alertBox} from '/ui/kit.js';
// Ways into the shop: Explore, a department, the deals, the stores you follow; and the parts these pages share with the account pages.
const slug = name => name.toLowerCase().replace(/[^a-z]+/g, '-');
// Departments as they are shown: color of the tile, its two pictures, and three banners [title, line below, address, picture].
// A picture marked "cut" is a product on white and stands on the department's color; the others are photographs of a room.
const cat = c => path('search', {cat: c}), PARTS = [
  {name: 'Furniture', color: '#b95d1f', pics: ['halden-fir-17-a', 'pell-ostler-02-a'], banners: [['Sofas for long evenings', 'Two-seaters, sleepers and sectionals.', cat('sofas'), 'marrow-lane-02-x'], ['A desk of your own', 'Writing desks and work tables.', cat('desks'), 'pell-ostler-15-x'], ['The chair by the window', 'Armchairs, recliners and side chairs.', cat('chairs'), 'halden-fir-25-x']]},
  {name: 'Lighting', color: '#14397f', pics: ['lumenwright-02-a', 'lumenwright-06-a'], banners: [['Light for late work', 'Desk and table lamps.', cat('table-lamps'), 'lumenwright-05-x'], ['A glow by the door', 'Wall lights for inside and out.', cat('wall-lights'), 'lumenwright-03-y'], ['Look up', 'Pendants, chandeliers and flush lights.', cat('ceiling-lights'), 'lumenwright-06-x']]},
  {name: 'Decor', color: '#a84a5c', pics: ['terrapot-01-a', 'mirrorworks-09-a'], banners: [['Down the hallway', 'Runners, wool rugs and flatweaves.', cat('rugs'), 'kettle-weft-21-b'], ['Room for green', 'Pots and planters for every sill.', cat('planters'), 'terrapot-04-x'], ['Small shapes, big shelf', 'Vases in glass and stoneware.', cat('vases'), 'terrapot-18-x']]},
  {name: 'Bed & bath', color: '#6d7984', pics: ['nightjar-25-a', 'dovecote-02-a'], banners: [['Turn down the bed', 'Duvet covers, quilts and shams.', cat('bedding'), 'nightjar-16-b'], ['More pillows, please', 'Stripes, tassels and plain ones.', cat('pillows'), 'dovecote-04-x'], ['Fresh from the bath', 'Towels by the set.', cat('towels'), 'nightjar-25-x']]},
  {name: 'Outdoor', color: '#64805a', pics: ['porchlight-00-a', 'porchlight-13-a'], banners: [['Lunch outside', 'Tables, benches and folding sets.', cat('outdoor-furniture'), 'porchlight-11-a', 'cut'], ['Softer seats', 'Cushions for loungers and chairs.', cat('outdoor-cushions'), 'porchlight-12-a', 'cut'], ['Feet up', 'Everything to lie back on.', path('search', {dept: 'Outdoor', q: 'chaise'}), 'porchlight-20-x', 'cut']]},
  {name: 'Shoes & bags', color: '#5b4d99', pics: ['copperheel-01-a', 'copperheel-26-a'], banners: [['Boots and heels', 'For the office and after it.', cat('womens-shoes'), 'tilde-09-y'], ['Polished pairs', 'Loafers, lace-ups and boots.', cat('mens-shoes'), 'tilde-06-y'], ['Carry it well', 'Clutches, satchels and crossbody bags.', cat('bags'), 'copperheel-10-b', 'cut']]},
  {name: 'Jewelry', color: '#2a6338', pics: ['small-planet-00-a', 'orrery-02-a'], banners: [['Close to the heart', 'Pendants and chains.', cat('necklaces'), 'small-planet-02-a', 'cut'], ['On the hand', 'Bands, stones and solitaires.', cat('rings'), 'orrery-28-a', 'cut'], ['A little sparkle', 'Hoops, drops and studs.', cat('earrings'), 'small-planet-16-a', 'cut']]}];
const KINDS = {sofas: 'marrow-lane-06-a', chairs: 'halden-fir-06-a', ottomans: 'halden-fir-01-a', stools: 'halden-fir-24-a', tables: 'pell-ostler-16-a', desks: 'pell-ostler-28-a', storage: 'pell-ostler-07-a', beds: 'thistledown-15-a', headboards: 'thistledown-02-a', 'table-lamps': 'lumenwright-07-a', 'floor-lamps': 'lumenwright-00-a', 'wall-lights': 'lumenwright-24-a', 'ceiling-lights': 'brass-acorn-02-a', rugs: 'loomhaven-06-a', 'wall-art': 'gallery-nine-01-a', mirrors: 'mirrorworks-10-a', clocks: 'mirrorworks-09-a', vases: 'terrapot-01-a', planters: 'terrapot-15-a', pillows: 'dovecote-02-a', throws: 'nightjar-15-a', sheets: 'nightjar-18-a', bedding: 'nightjar-08-a', towels: 'nightjar-25-a', 'outdoor-furniture': 'porchlight-00-a', 'outdoor-cushions': 'porchlight-08-a', 'womens-shoes': 'copperheel-01-a', 'mens-shoes': 'field-ferrule-05-a', bags: 'copperheel-06-a', rings: 'orrery-00-a', earrings: 'small-planet-00-a', necklaces: 'small-planet-02-a', bracelets: 'small-planet-11-a'};
const HUES = ['#8f7638', '#2f5583', '#1f5a55', '#5b4d99', '#a84a5c', '#b95d1f', '#6d7984', '#64805a', '#14397f'];
// A photograph with goods of the store in it. Stores without one show their own picture on a color.
const ROOMS = {'halden-fir': 'halden-fir-25-x', 'marrow-lane': 'marrow-lane-26-x', 'old-quarry': 'old-quarry-04-x', thistledown: 'thistledown-07-x', 'pell-ostler': 'pell-ostler-07-x', corriedale: 'corriedale-13-x', tuffet: 'slipware-24-x', lumenwright: 'lumenwright-27-x', 'brass-acorn': 'brass-acorn-18-x', wickfield: 'wickfield-22-x', loomhaven: 'loomhaven-06-b', 'kettle-weft': 'kettle-weft-03-b', 'gallery-nine': 'gallery-nine-10-x', barnowl: 'barnowl-01-x', terrapot: 'terrapot-02-x', mirrorworks: 'mirrorworks-15-x', dovecote: 'dovecote-04-x', nightjar: 'nightjar-03-b', tilde: 'tilde-07-y'};
let fixed; const departments = async () => fixed ||= (await read('home.get')).departments; // the same during a whole run

// One photograph of its goods for every store: a room where there is one, else a picture of the goods themselves.
const GOODS = {porchlight: 'porchlight-11-x', copperheel: 'copperheel-16-y', 'field-ferrule': 'field-ferrule-14-x', orrery: 'orrery-02-a', 'small-planet': 'small-planet-02-a'};
// The low card on a product page shows only a strip of a photo; these stores have one, and a height in it, where their goods are in the strip.
const STRIP = {mirrorworks: ['mirrorworks-00-x', 10], lumenwright: ['lumenwright-06-x', 10], 'brass-acorn': ['brass-acorn-23-x', 35], wickfield: ['wickfield-22-x', 10]};
export const strip = id => { const [name, y] = STRIP[id] || [ROOMS[id] || GOODS[id], 60]; return {file: name + '.webp', style: 'object-position:50% ' + y + '%'}; };

// ---- what an address asks for ----
// Addresses can be typed, so a value may be impossible. It is left out, the page says so in a sentence, and the rest is shown.
const ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,149}$/;
export const isId = v => ID.test(v || ''), brief = v => v.length <= 200, whole = v => /^\d{1,6}$/.test(v);
export const mustBe = (id, what) => { if (!isId(id)) throw Object.assign(Error('No such ' + what + '.'), {code: 'not_found'}); };
// `rules` names each value and tells which are possible: {cat: ['category', v => ...]}. A rule without a name leaves the value out in silence.
export function tidy(q, rules) {
  const out = {...q}, said = []; if (out.q) out.q = out.q.slice(0, 200);
  for (const [key, [name, fits]] of Object.entries({show: [null, whole], ...rules})) if (out[key] && !fits(out[key])) { if (name) said.push('The ' + name + ' “' + (out[key].length > 40 ? out[key].slice(0, 40) + '…' : out[key]) + '” is not known here and was left out.'); delete out[key]; }
  return {q: out, said};
}
export const notes = said => said.map(x => el('p', {class: 'address-note', role: 'status'}, icon('alert'), el('span', {}, x)));

// ---- parts ----
const glyph = d => { const s = icon('back'); s.firstChild.setAttribute('d', d); return s; }, arrow = () => glyph('M5 12h14M13 6l6 6-6 6');
export const chevron = () => glyph('M9 5l7 7-7 7');
const file = name => name + '.webp', tint = (node, color) => { node.style.setProperty('--tint', color); return node; };
// Reads that can wait go one after the other, start when their place comes near the window, and stop when the reader has left the page.
let line = Promise.resolve();
const near = box => new Promise(done => { const o = new IntersectionObserver(seen => { if (seen.some(x => x.isIntersecting)) { o.disconnect(); done(); } }, {rootMargin: '400px'}); o.observe(box); });
const inTurn = (box, load) => line = line.catch(() => {}).then(() => box.isConnected ? load() : null);
export function later(name, load) {
  const box = el('div', {class: 'wait ' + name});
  near(box).then(() => { box.setAttribute('aria-busy', 'true'); return inTurn(box, load); }).catch(e => alertBox(e.message)).then(nodes => { box.replaceChildren(...[nodes].flat(6).filter(Boolean)); box.removeAttribute('aria-busy'); box.classList.add(box.firstChild ? 'done' : 'bare'); }); return box;
}
// A photograph of a room fills its card; a product on white keeps a margin. The corners of the picture tell which it is.
const small = Object.assign(document.createElement('canvas'), {width: 8, height: 8}).getContext('2d', {willReadFrequently: true});
export function squares(cards, kind = 'squares') {
  const box = el('div', {class: 'sq ' + kind}, cards);
  box.addEventListener('load', ({target: i}) => { if (!i.closest('.tile') || Math.abs(i.naturalWidth / i.naturalHeight - 1) > .05) return; small.drawImage(i, 0, 0, 8, 8); const d = small.getImageData(0, 0, 8, 8).data; i.closest('.tile').classList.toggle('photo', [0, 7, 56, 63].filter(n => Math.min(d[n * 4], d[n * 4 + 1], d[n * 4 + 2]) < 235).length === 4); }, true); return box;
}
// A row that goes on past the edge, with a button at each end that has more.
export function rail(cards, words) {
  const row = el('div', {class: 'slides'}, cards), end = (side, text, n) => el('button', {type: 'button', class: 'slide ' + side, 'aria-label': text + ': ' + words, hidden: true, onclick: () => row.scrollBy({left: n * row.clientWidth * .85, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'})}, chevron()), back = end('prev', 'Back', -1), on = end('next', 'More', 1);
  const set = () => { back.hidden = row.scrollLeft < 4; on.hidden = row.scrollLeft + row.clientWidth > row.scrollWidth - 4; }; row.addEventListener('scroll', set, {passive: true}); new ResizeObserver(set).observe(row); return squares([row, back, on], 'rail');
}
const section = (title, to, ...body) => el('section', {class: 'strip'}, el('h2', {}, to ? link(to, {}, title, chevron()) : title), body);
const scenes = rows => el('div', {class: 'scenes'}, rows.map(([title, words, to, picture, cut, color]) => tint(link(to, {class: 'scene' + (cut ? ' cut' : '')}, pic(file(picture), '', {loading: 'eager'}), el('span', {}, el('strong', {}, title), el('small', {}, words)), arrow()), color)));
const disc = name => tint(el('span', {class: 'disc', 'aria-hidden': 'true'}, name.split(/\s+/).filter(w => /^[A-Z]/i.test(w)).slice(0, 2).map(w => w[0]).join('')), 'hsl(' + [...name].reduce((n, x) => (n * 31 + x.charCodeAt(0)) % 360, 11) + ' 40% 25%)');
// A store you follow: its mark and name, and a button that ends it or starts it again.
function storeTile(s, changed) {
  let on = true; const face = () => { button.replaceChildren(icon(on ? 'check' : 'plus')); button.setAttribute('aria-pressed', String(on)); button.title = on ? 'Following' : 'Follow'; };
  const button = el('button', {type: 'button', class: 'follow-pill', 'aria-label': 'Following ' + s.name, onclick: async () => { button.disabled = true; try { await write('stores.follow', {id: s.store_id, follow: !on}); on = !on; face(); changed(on); toast(on ? 'You follow ' + s.name : 'You no longer follow ' + s.name); } catch (e) { toast(e.message); } finally { button.disabled = false; } }}); face();
  return el('article', {class: 'store-tile', 'data-store-id': s.store_id}, link('store/' + s.store_id, {}, disc(s.name), el('span', {}, el('h3', {}, s.name), el('small', {}, s.rating === null ? 'No ratings yet' : s.rating.toFixed(1) + ' ★ (' + (s.rating_count || s.review_count).toLocaleString('en-US') + ')', s.sale && el('b', {}, ' · ' + s.sale.percent + '% off')))), can('stores.follow') && button);
}
const ringed = s => s.sale ? el('span', {class: 'ring'}, disc(s.name)) : disc(s.name), short = s => s.rating === null ? null : el('span', {class: 'mark-of', 'aria-label': s.rating + ' out of 5'}, s.rating.toFixed(1), icon('star', true)), off = s => s.sale && el('span', {class: 'badge sale'}, s.sale.percent + '% off');
const storeShot = s => link('store/' + s.store_id, {class: 'store-shot', 'data-store-id': s.store_id}, el('div', {class: 'tile'}, pic(s.picture, ''), off(s)), el('div', {class: 'under'}, ringed(s), el('h3', {}, s.name), short(s)));
// A tall or a square card of a store over a photograph; the tall one also shows three of its products.
const poster = (s, i, goods) => tint(el('article', {class: 'poster' + (goods ? ' tall-one' : '') + (ROOMS[s.store_id] ? '' : ' cut'), 'data-store-id': s.store_id}, pic(ROOMS[s.store_id] ? file(ROOMS[s.store_id]) : s.picture, ''), link('store/' + s.store_id, {class: 'cover'}, el('span', {class: 'word', 'aria-hidden': 'true'}, s.name), el('span', {class: 'who'}, off(s), el('strong', {}, s.name), el('small', {}, icon('star', true), s.rating === null ? 'No ratings yet' : s.rating.toFixed(1) + ' (' + (s.rating_count || s.review_count).toLocaleString('en-US') + ')'))),
  goods && later('three', async () => (await goods(s)).map(p => link('product/' + p.product_id, {'aria-label': p.title}, pic(p.picture, ''))))), HUES[i % HUES.length]);
// An empty page: large words in the middle, one main way on and up to two others.
export const bare = (title, words, main, ...others) => el('div', {class: 'bare'}, title.nodeType ? title : el('h2', {}, title), el('p', {}, words), el('div', {class: 'actions'}, link(main[0], {class: 'button primary'}, main[1]), others.map(([to, text]) => link(to, {class: 'button'}, text))));
export const keepShopping = () => later('tall', async () => section('Keep shopping', 'explore', rail((await read('products.search', {sort: 'rating', in_stock: true, limit: 12})).products.map(p => productCard(p)), 'well rated products')));
const MENU = [['you', 'Account'], ['saved', 'Saved'], ['following', 'Following'], ['notices', 'Notices'], ['credit', 'Credit']];
export const mine = (here, ...body) => el('div', {class: 'mine'}, el('nav', {class: 'mine-menu', 'aria-label': 'Account pages'}, MENU.map(([to, text]) => link(to, {'aria-current': to === here ? 'page' : false}, text))), el('div', {class: 'mine-body'}, body));

// ---- pages ----
export async function explore() {
  const pick = (name, n) => [...PARTS.find(p => p.name === name).banners[n].slice(0, 4), '', ''];
  return [el('h1', {}, 'Explore'), scenes([pick('Decor', 1), pick('Furniture', 2), pick('Bed & bath', 0)]),
    section('Browse categories', null, el('nav', {class: 'kinds', 'aria-label': 'Departments'}, tint(link('deals', {class: 'kind offers'}, el('strong', {}, 'Deals'), glyph('M3 10.500 7 7h13a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7l-4-3.500zM6.600 11a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1z')), '#1c0b66'), PARTS.map(p => tint(link('category/' + slug(p.name), {class: 'kind'}, el('strong', {}, p.name), el('span', {class: 'duo'}, p.pics.map(x => pic(file(x), '', {loading: 'eager'})))), p.color)))),
    ...PARTS.map(p => later('tall', async () => section('Top rated in ' + p.name.toLowerCase(), path('search', {dept: p.name, sort: 'rating'}), rail((await read('products.search', {department: p.name, sort: 'rating', in_stock: true, limit: 14})).products.map(x => productCard(x)), 'top rated in ' + p.name.toLowerCase())))),
    later('tall', async () => { const r = await read('stores.search', {limit: 100}); return section('All ' + count(r.total, 'store'), 'stores', squares(r.stores.map(storeShot), 'store-shots')); })];
}
export async function category(id) {
  const part = PARTS.find(p => slug(p.name) === id); if (!part) throw Object.assign(Error('There is no such category.'), {code: 'not_found'});
  const {name} = part, low = name.toLowerCase(), {categories} = (await departments()).find(d => d.name === name), find = a => read('products.search', {department: name, in_stock: true, limit: 10, ...a});
  const panel = (title, to, r) => el('section', {class: 'panel-box'}, el('h2', {}, link(to, {}, title, el('span', {class: 'go-on'}, arrow()))), rail(r.products.map(p => productCard(p)), title.toLowerCase() + ' in ' + low));
  const every = read.bind(null, 'stores.search', {limit: 100}), kinds = new Set(categories.map(c => c.category));
  return [el('h1', {}, name), el('nav', {class: 'trail', 'aria-label': 'Where you are'}, link('explore', {}, 'All categories'), chevron(), el('span', {'aria-current': 'page'}, name)),
    el('nav', {class: 'dept-pills', 'aria-label': 'Categories in ' + low}, categories.map(c => link(cat(c.category), {class: 'pill-link'}, pic(file(KINDS[c.category]), '', {loading: 'eager'}), c.label))),
    scenes(part.banners.map(b => [...b.slice(0, 4), b[4] || '', part.color])),
    el('div', {class: 'panels'}, later('panel-wait', async () => panel('Best rated', path('search', {dept: name, sort: 'rating'}), await find({sort: 'rating'}))),
      later('panel-wait', async () => { const r = await find({on_sale: true}); return r.total ? panel('On sale', path('search', {dept: name, sale: 1}), r) : panel('Easy on the budget', path('search', {dept: name, sort: 'price_low'}), await find({sort: 'price_low'})); })),
    section('Shop by type', null, el('div', {class: 'types' + (categories.length === 9 ? ' by-three' : categories.length === 5 ? ' by-five' : '')}, categories.map((c, i) => tint(link(cat(c.category), {class: 'type' + (/^(throws|bedding)$/.test(c.category) ? ' full' : '')}, pic(file(KINDS[c.category]), ''), el('strong', {}, c.label)), HUES[i % HUES.length])))),
    later('tall', async () => { const own = (await every()).stores.filter(s => s.categories.some(c => kinds.has(c))); return section(own.length > 1 ? 'In the spotlight' : 'The store for ' + low, null, el('div', {class: 'posters'}, rail(own.map((s, i) => poster(s, i, async () => (await find({store_id: s.store_id, sort: 'rating', limit: 3})).products)), 'stores for ' + low))); }),
    later('tall', async () => section('Popular in ' + low, path('search', {dept: name}), rail((await find({limit: 14})).products.map(p => productCard(p)), 'popular in ' + low))),
    later('tall', async () => { const now = (await every()).stores.filter(s => s.sale); return now.length ? section('Sweet deals', 'deals', el('div', {class: 'posters low'}, rail(now.map((s, i) => poster(s, i)), 'stores with a sale'))) : null; })];
}
// What can be done with a store in the list of deals.
function choices(s, to) {
  const follow = can('stores.follow') && el('button', {type: 'button', onclick: async () => { follow.disabled = true; try { await write('stores.follow', {id: s.store_id, follow: !s.followed}); s.followed = !s.followed; say(); toast(s.followed ? 'You follow ' + s.name : 'You no longer follow ' + s.name); box.open = false; box.firstChild.focus(); } catch (e) { toast(e.message); } finally { follow.disabled = false; } }}), say = () => follow && follow.replaceChildren(icon('heart', s.followed), s.followed ? 'Stop following' : 'Follow store');
  const box = el('details', {class: 'store-menu'}, el('summary', {'aria-label': 'Choices for ' + s.name, title: 'Choices'}, glyph('M6 12h.01M12 12h.01M18 12h.01')), el('div', {class: 'choice-list'}, link(to, {}, icon('store'), 'Visit store'), follow)); say();
  box.addEventListener('keydown', e => { if (e.key === 'Escape' && box.open) { box.open = false; box.firstChild.focus(); } }); box.addEventListener('focusout', e => { if (e.relatedTarget && !box.contains(e.relatedTarget)) box.open = false; });
  inView(box, box.lastChild); box.addEventListener('toggle', () => { if (!box.open) return; const shut = e => { if (!box.isConnected || !box.open || !box.contains(e.target)) { box.open = false; removeEventListener('pointerdown', shut, true); } }; addEventListener('pointerdown', shut, true); }); return box;
}
export const codeWords = c => [c.description, c.min_subtotal_cents && !/over/.test(c.description) ? 'on ' + money(c.min_subtotal_cents) + ' or more' : null, c.excludes_sale && !/sale/.test(c.description) ? 'not on sale items' : null, c.first_order_only && !/first/.test(c.description) ? 'for a first order there' : null, c.once ? 'one use' : null, c.ends_at ? 'until ' + when.last(c.ends_at) : null].filter(Boolean).join(', ');
export async function deals(_, q) {
  const h = await read('home.get'), all = {on_sale: true, in_stock: true}, r = await read('products.search', {...all, limit: 100}), part = PARTS.find(p => slug(p.name) === q.dept), whole = r.total <= 100;
  const of = new Map(h.departments.flatMap(d => d.categories.map(c => [c.category, d.name]))), here = part ? r.products.filter(p => of.get(p.category) === part.name) : r.products, reduced = h.departments.filter(d => r.categories.some(c => of.get(c.category) === d.name)), only = part ? {department: part.name} : {}, onSale = new Set(h.sales.map(s => s.store_id));
  const block = (s, to, offer, goods) => el('section', {class: 'deal', 'data-deal': s.store_id}, el('header', {}, link(to, {class: 'deal-store'}, el('span', {class: 'ring'}, disc(s.name)), el('span', {}, el('h2', {}, s.name), el('small', {}, offer))), choices(s, to)), goods);
  const codes = s => s.codes.filter(c => c.usable).map(c => el('span', {class: 'code-words'}, el('b', {}, 'Code ' + c.code), ' ' + codeWords(c))), goods = (name, load, none = 'Nothing of it is in stock now.') => later('deal-wait', async () => { const {products} = await load(); return products.length ? rail(products.map(p => productCard(p)), name) : el('p', {class: 'soft'}, none); });
  const sale = s => { const its = p => p.store_id === s.store_id && p.sale_percent === s.percent, rows = here.filter(its); if (part && whole && !rows.length) return null;
    return block({store_id: s.store_id, name: s.store_name, followed: s.followed}, path('store/' + s.store_id, {sale: s.whole_store ? '' : 1}), [el('b', {}, s.percent + '% off'), (s.whole_store ? ' everything' : ' selected items') + ' · ' + s.label + (s.ends_at ? ' until ' + when.last(s.ends_at) : ''), later('codes-of', async () => codes((await read('stores.get', {id: s.store_id})).store))], rows.length ? rail(rows.slice(0, 14).map(p => productCard(p)), s.store_name) : goods(s.store_name, async () => ({products: (await read('products.search', {...all, ...only, store_id: s.store_id, limit: 100})).products.filter(its).slice(0, 14)}), 'What this sale covers is sold out, or another sale of the store takes more off.')); };
  // Codes are only told by the store itself, so the other stores are asked one by one while the end of the page is in sight.
  const more = el('div', {}), say = el('p', {class: 'soft center', role: 'status'}, 'Looking for codes at the other stores…');
  (async () => { await near(say); const {stores} = await inTurn(say, () => read('stores.search', {limit: 100})) || {stores: []};
    for (const x of stores.filter(s => !onSale.has(s.store_id) && (!part || s.categories.some(c => of.get(c) === part.name)))) { await near(say); const out = await inTurn(say, () => read('stores.get', {id: x.store_id})); if (!out) return; const words = codes(out.store); if (words.length) more.append(block(x, 'store/' + x.store_id, words, goods(x.name, () => read('products.search', {...only, in_stock: true, store_id: x.store_id, limit: 14})))); }
    say.textContent = 'These are all the sales and codes you can use now.'; })().catch(e => { say.textContent = e.message; });
  // The departments stay in sight below the header once the title has gone.
  const title = el('h1', {}, 'Deals'), chips = el('nav', {class: 'dept-pills stay', 'aria-label': 'Deals by department'}, reduced.map(d => link(path('deals', {dept: d.name === part?.name ? '' : slug(d.name)}), {class: 'pill-link plain', 'aria-current': d.name === part?.name ? 'true' : false}, d.name)));
  new IntersectionObserver(([x]) => chips.classList.toggle('stuck', !x.isIntersecting && x.boundingClientRect.height > 0 && x.boundingClientRect.top < 200), {rootMargin: '-68px 0px 0px'}).observe(title);
  return [el('nav', {class: 'deps', 'aria-label': 'Departments'}, PARTS.map(p => link('category/' + slug(p.name), {}, el('span', {}, pic(file(p.pics[0]), '', {loading: 'eager'})), p.name))), title, chips, ...h.sales.map(sale), more, say];
}
export async function following() {
  const r = await read('stores.search', {followed: true, limit: 100});
  // A store that was just left stays in its place until the page is read again, so that it can be taken back; the number follows at once.
  let n = r.total; const total = el('p', {class: 'soft'}, count(n, 'store')), changed = on => { n += on ? 1 : -1; total.textContent = count(n, 'store'); };
  return mine('following', r.total ? [el('div', {class: 'mine-head'}, el('h1', {}, 'Following'), total), el('div', {class: 'store-tiles'}, r.stores.map(s => storeTile(s, changed)))] : el('div', {class: 'quiet-empty'}, el('h1', {}, 'Following'), el('p', {}, 'Follow a store and it will be listed here.'), link('stores', {class: 'button primary'}, 'Find stores')));
}
