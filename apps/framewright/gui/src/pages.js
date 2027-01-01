// Framewright pages. Each page function receives the client context (call, write, el, navigate, render, query,
// account) and returns the DOM of the page body; shell() wraps it in the header and footer shared by every page.
// Everything shown comes from the App's own tools; the browser keeps no business state of its own.
//
// The layout follows the reference store's pages: a slim grey bar with the account links, a white header with the
// name on the left and the sections in capitals in the middle, a dark strip with one message, a list of large grey
// tiles three across (badges at the top of the tile, a bookmark in its corner, the colours under it, the brand and
// "Frame $price" below), and a frame page with the picture on a grey stage beside a narrow buying panel.
const T = 'framewright.';
const PAGE_SIZE = 24;
const PRICE_BANDS = [['under-100', 'Under $100', {price_max_cents:9999}], ['100-200', '$100 to $200', {price_min_cents:10000, price_max_cents:20000}], ['200-300', '$200 to $300', {price_min_cents:20001, price_max_cents:30000}],
  ['300-500', '$300 to $500', {price_min_cents:30001, price_max_cents:50000}], ['over-500', 'Over $500', {price_min_cents:50001}]];
// Every frame was listed on the day of collection and the store's reviews were not taken, so the list offers no
// "newest" or "top rated" order: neither would tell two frames apart.
const SORTS = [['recommended', 'Recommended'], ['price_low', 'Price: low to high'], ['price_high', 'Price: high to low']];
const FILTERS = [['shape', 'Frame shape'], ['color', 'Color'], ['size', 'Size'], ['material', 'Material'], ['brand', 'Brand']];
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
// The store writes a whole-dollar price without cents ("$141") and any other with them ("$70.50").
const usd = cents => '$' + (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const off = x => Math.round((1 - x.price_cents / x.list_price_cents) * 100) + '% Off';
// A frame's own page writes its prices with cents ("$188.00").
const usd2 = cents => '$' + (cents / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// One message shown once at the top of the next page drawn: what a write did, or why it was refused.
let flash = null;
const say = (kind, text) => {flash = {kind, text};};
function takeFlash(el) {
  if (!flash) return null;
  const f = flash; flash = null;
  return el('div', {class:'notice ' + f.kind, role:f.kind === 'warn' ? 'alert' : 'status', 'data-flash':'1', tabindex:'-1'}, f.text);
}
// The address of the frame list with some filters changed. Changing a filter returns to the first page.
function listHref(query, changes = {}) {
  const q = {...query, ...changes};
  if (!('page' in changes)) delete q.page;
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') p.set(k, v);
  return '/eyeglasses' + (p.toString() ? '?' + p : '');
}
// The frame photographs are GUI files under gui/public/frames/open: openly licensed photographs of real frames, one per
// colour, named by the colour's `picture` field. They are not the reference store's photographs and are not stated to
// show the listed model (README, "Pictures"). index.json beside them gives the second view some colours have and the
// credit of every picture: its title, author, licence and source page, which the "Photo credits" page lists.
export const photos = {views:{}, credits:[]};
// The views on file for a colour: its photograph, and a second view where there is one, which a tile shows under the pointer.
const shots = (frame, color) => color.picture ? {main:color.picture, second:(photos.views[(frame.frame_id || frame.id) + '/' + color.color_id] || {}).second || null} : null;
// A colour's photograph, filling its box. A seed whose colour names no photograph gets a plain box that says so; nothing
// is drawn in its place.
function picture(el, frame, color, cls = '') {
  const s = shots(frame, color), alt = frame.brand + ' ' + frame.name + ' in ' + color.name;
  if (s) return el('span', {class:'photo shots ' + cls + (s.second ? ' two' : '')}, el('img', {class:'shot shot-main', src:'/frames/' + s.main, alt, loading:'lazy'}),
    s.second ? el('img', {class:'shot shot-second', src:'/frames/' + s.second, alt:'', loading:'lazy'}) : null);
  return el('div', {class:'photo photo-none ' + cls, role:'img', 'aria-label':alt + ': no photograph'}, el('span', {class:'photo-note'}, 'No photograph'));
}
// Who took a colour's photograph, under it: the licences ask for the author's name, and the customer should know that
// the picture shows a frame of this shape and colour, not this exact model.
const creditLine = (el, frame, color) => {
  const c = photos.credits.find(x => x.frame_id === (frame.frame_id || frame.id) && x.color_id === color.color_id);
  return c ? el('p', {class:'credit'}, 'Photograph: ' + c.author + ', ' + c.licence + '. It shows a frame of this shape and color, not this exact model. ', el('a', {href:'/credits'}, 'Photo credits')) : null;
};
// The frame page shows every view on file, one under the other, with the credit below.
function gallery(el, frame, color) {
  const s = shots(frame, color), alt = frame.brand + ' ' + frame.name + ' in ' + color.name;
  if (!s) return picture(el, frame, color, 'large');
  return el('div', {class:'gallery'}, el('img', {class:'view', src:'/frames/' + s.main, alt}), s.second ? el('img', {class:'view', src:'/frames/' + s.second, alt:alt + ', second view'}) : null, creditLine(el, frame, color));
}
// The small box of one colour under a picture: its photograph, or its colour dot where a seed names none.
const mini = (el, frame, x) => {const s = shots(frame, x); return s ? el('img', {class:'thumb-shot', src:'/frames/' + s.main, alt:'', loading:'lazy'}) : swatch(el, x);};
const swatch = (el, c, attrs = {}) => el('span', {class:'swatch sw-' + c.family + (c.available === false ? ' swatch-out' : ''), title:c.name + (c.available === false ? ' (' + c.stock_label + ')' : ''), ...attrs});
// x is a frame, a color or a saved color: "Frame $141", or the current price, the full price struck through and the cut.
const price = (el, x, cls = '') => x.on_sale
  ? el('p', {class:'price ' + cls}, usd(x.price_cents), el('s', {class:'was', 'aria-label':'full price ' + usd(x.list_price_cents)}, usd(x.list_price_cents)), el('span', {class:'sale'}, off(x)))
  : el('p', {class:'price ' + cls}, el('span', {class:'price-word'}, 'Frame '), usd(x.price_cents));
// The store's own badges, as it shows them: the words on one line with a bar between them, and the delivery promise as a grey pill.
const PILL = '2-Day Delivery';
const badges = (el, f, cls = '') => {
  const words = f.badges.filter(b => b !== PILL);
  return f.badges.length ? el('div', {class:'badges ' + cls}, words.length ? el('span', {class:'badge-text'}, words.join(' | ')) : null, f.badges.includes(PILL) ? el('span', {class:'badge-pill'}, PILL) : null) : null;
};
async function toggleFavorite(ctx, frame, color) {
  try {
    if (color.favorite_id) {await ctx.write(T + 'favorites.remove', {id:color.favorite_id}); say('ok', frame.brand + ' ' + frame.name + ' in ' + color.name + ' was removed from your saved items.');}
    else {await ctx.write(T + 'favorites.add', {frame_id:frame.frame_id, color_id:color.color_id}); say('ok', frame.brand + ' ' + frame.name + ' in ' + color.name + ' was added to your saved items.');}
  } catch (e) {say('warn', e.message);}
  return ctx.render();
}
// The bookmark in the corner of a tile and of the buying panel: hollow, or filled once the colour is saved.
const save = (ctx, frame, color) => ctx.el('button', {type:'button', class:'save' + (color.favorite_id ? ' saved' : ''), 'aria-pressed':color.favorite_id ? 'true' : 'false',
  'aria-label':(color.favorite_id ? 'Remove ' : 'Save ') + frame.brand + ' ' + frame.name + ' in ' + color.name + (color.favorite_id ? ' from saved items' : ' to saved items'), onclick:() => toggleFavorite(ctx, frame, color)},
  ctx.el('span', {class:'bm', 'aria-hidden':'true'}));
// The colour a tile or a frame page opens on: the one asked for, else the first in stock, else the first.
const pick = (frame, colorId) => frame.colors.find(c => c.color_id === colorId) || frame.colors.find(c => c.available) || frame.colors[0];
// The row of colours under a picture: one small box per colour, the chosen one outlined; "+N" past the fourth.
function thumbs(el, frame, chosen, href, keep) {
  const shown = frame.colors.slice(0, 4), more = frame.colors.length - shown.length;
  return el('div', {class:'thumbs'}, shown.map(x => el('a', {class:'thumb' + (x.color_id === chosen.color_id ? ' chosen' : '') + (x.available ? '' : ' out'), href:href(x), ...(keep ? {'data-keep':'place'} : {}),
    'aria-label':x.name + ', ' + x.stock_label, 'aria-current':x.color_id === chosen.color_id ? 'true' : null, title:x.name}, mini(el, frame, x))), more > 0 ? el('span', {class:'thumb-more'}, '+' + more) : null);
}

function tile(ctx, f) {
  const {el} = ctx, c = pick(f), href = '/frame/' + encodeURIComponent(f.id);
  return el('li', {class:'tile'},
    el('div', {class:'tile-stage'}, badges(el, f), save(ctx, f, c), el('a', {class:'tile-photo', href, 'aria-label':f.brand + ' ' + f.name}, picture(el, f, c))),
    el('div', {class:'tile-line'}, el('span', {})),
    thumbs(el, f, c, x => href + '?color=' + encodeURIComponent(x.color_id), false),
    el('h3', {class:'tile-name'}, el('a', {href}, f.brand), el('span', {class:'tile-model'}, f.name)),
    c.on_sale ? price(el, c) : price(el, f),
    f.available ? null : el('p', {class:'stock out'}, 'Not in stock'));
}

export function shell(ctx, body) {
  const {el, account} = ctx, q = (ctx.query && ctx.query.query) || '';
  return el('div', {class:'site'},
    el('div', {class:'utility'}, el('div', {class:'container utility-row'},
      el('span', {class:'utility-left'}, 'Practice store'),
      el('span', {class:'utility-mid'}, 'Free shipping & returns'),
      el('span', {class:'utility-right'},
        el('a', {href:'/favorites'}, el('span', {class:'bm small', 'aria-hidden':'true'}), ' Saved items', account ? el('span', {class:'count'}, String(account.favorites)) : null),
        el('a', {href:'/bag'}, 'Bag', account ? el('span', {class:'count'}, String(account.bag)) : null),
        el('a', {href:'/orders'}, 'Orders', account && account.open_orders ? el('span', {class:'count'}, String(account.open_orders)) : null),
        el('a', {href:'/account'}, account ? 'My account' : 'Account')))),
    el('header', {class:'top'},
      el('div', {class:'container top-row'},
        el('a', {class:'logo', href:'/'}, 'Framewright'),
        el('nav', {'aria-label':'Main'}, el('a', {href:'/eyeglasses'}, 'Eyeglasses'), el('a', {href:'/#brands'}, 'Brands'), el('a', {href:'/eyeglasses?sort=price_low'}, 'Lowest price'), el('a', {href:'/insurance'}, 'Insurance'), el('a', {href:'/favorites'}, 'Saved items')),
        el('form', {class:'search', action:'/eyeglasses', 'data-navigate':'1', role:'search'}, el('input', {type:'search', name:'query', value:q, placeholder:'Search', 'aria-label':'Search frames'}), el('button', {type:'submit', 'aria-label':'Search'}, el('span', {class:'lens', 'aria-hidden':'true'}))))),
    el('div', {class:'strip'}, el('strong', {}, '30 day returns'), ' online & in store ', el('a', {href:'/eyeglasses'}, 'Shop now')),
    el('main', {}, takeFlash(el), body),
    el('footer', {class:'foot'}, el('div', {class:'container foot-cols'},
      el('div', {}, el('h2', {}, 'Eyecare'), el('a', {href:'/eyeglasses'}, 'Our eyeglasses'), el('a', {href:'/#brands'}, 'Brands'), el('a', {href:'/eyeglasses?sort=price_low'}, 'Lowest price'), el('a', {href:'/insurance'}, 'Insurance')),
      el('div', {}, el('h2', {}, 'Your account'), el('a', {href:'/orders'}, 'Online order status'), el('a', {href:'/favorites'}, 'Saved items'), el('a', {href:'/prescriptions'}, 'Prescriptions'), el('a', {href:'/bag'}, 'Bag'), el('a', {href:'/account'}, 'My account')),
      el('div', {class:'foot-note'}, el('h2', {}, 'About this store'),
        el('p', {}, 'Framewright Optical is a practice store. No order placed here reaches a real shop, and no payment is taken.'),
        el('p', {}, 'The frames, their colors, sizes and prices are those a large US eyewear store listed on December 30, 2026 and January 1, 2027. Ratings and stock levels were not taken from it. The vision plans, the customer and the orders are invented.'),
        el('p', {}, 'The photographs are openly licensed pictures of real frames of the same shape and color, not of the listed models. ', el('a', {href:'/credits'}, 'Photo credits'))))));
}

async function home(ctx) {
  const {el} = ctx, all = await ctx.call(T + 'frames.search', {page_size:60});
  const popular = all.frames.filter(f => f.badges.includes('Most popular')).slice(0, 6), shown = popular.length ? popular : all.frames.slice(0, 6);
  return el('div', {},
    el('section', {class:'hero'}, el('div', {class:'container hero-row'}, el('div', {class:'hero-text'}, el('p', {class:'eyebrow'}, 'Online & in store'), el('h1', {}, 'Prescription glasses, made for your eyes'),
      el('p', {}, 'Pick a frame, add your prescription and your vision plan, and choose your lenses.'), el('a', {class:'pill dark', href:'/eyeglasses'}, 'Shop now')))),
    el('section', {class:'container band'}, el('div', {class:'row-head'}, el('h2', {}, popular.length ? 'Framewright best sellers' : 'Eyeglasses'), el('a', {class:'more', href:'/eyeglasses'}, 'View all')), el('ul', {class:'grid'}, shown.map(f => tile(ctx, f)))),
    el('section', {class:'container band', id:'brands'}, el('h2', {}, 'Shop by brand'),
      el('ul', {class:'pills'}, [...all.facets.brand].sort((x, y) => x.label.localeCompare(y.label)).map(s => el('li', {}, el('a', {class:'pill', href:listHref({}, {brand:s.value})}, s.label))))),
    el('section', {class:'container band'}, el('h2', {}, 'Shop by frame shape'),
      el('ul', {class:'pills'}, all.facets.shape.map(s => el('li', {}, el('a', {class:'pill', href:listHref({}, {shape:s.value})}, s.label, el('span', {class:'muted'}, ' ' + s.count)))))));
}

async function eyeglasses(ctx) {
  const {el, query} = ctx;
  const band = PRICE_BANDS.find(b => b[0] === query.price);
  const args = {page_size:PAGE_SIZE, page:Math.max(1, parseInt(query.page, 10) || 1), sort:SORTS.some(s => s[0] === query.sort) ? query.sort : 'recommended', ...(band ? band[2] : {})};
  if (query.query) args.query = query.query.slice(0, 100);
  if (query.in_stock === '1') args.in_stock_only = true;
  // A filter value the store does not know (a hand-edited address) is dropped, so the page still draws.
  let r;
  for (const [k] of FILTERS) if (query[k]) args[k] = query[k];
  try {r = await ctx.call(T + 'frames.search', args);}
  catch (e) {if (e.code !== 'invalid_arguments') throw e; for (const [k] of FILTERS) delete args[k]; r = await ctx.call(T + 'frames.search', args);}
  const menu = ([k, label]) => el('details', {class:'filter' + (query[k] ? ' on' : '')},
    el('summary', {}, label, query[k] ? el('span', {class:'count'}, '1') : null),
    el('ul', {}, r.facets[k].length ? r.facets[k].map(v => el('li', {}, el('a', {href:listHref(query, {[k]:query[k] === v.value ? '' : v.value}), class:query[k] === v.value ? 'chosen' : '', 'aria-current':query[k] === v.value ? 'true' : null},
      k === 'color' ? swatch(el, {family:v.value, name:v.label}) : null, el('span', {}, v.label), el('span', {class:'muted'}, ' (' + v.count + ')')))) : el('li', {class:'muted'}, 'No values match the other filters.')));
  const priceMenu = el('details', {class:'filter' + (band ? ' on' : '')}, el('summary', {}, 'Price', band ? el('span', {class:'count'}, '1') : null),
    el('ul', {}, PRICE_BANDS.map(([key, label]) => el('li', {}, el('a', {href:listHref(query, {price:query.price === key ? '' : key}), class:query.price === key ? 'chosen' : ''}, label)))));
  const chips = [...FILTERS.filter(([k]) => query[k]).map(([k, label]) => [k, label + ': ' + ((r.facets[k].find(v => v.value === query[k]) || {}).label || query[k])]),
    ...(band ? [['price', 'Price: ' + band[1]]] : []), ...(query.in_stock === '1' ? [['in_stock', 'In stock only']] : []), ...(query.query ? [['query', 'Search: ' + query.query]] : [])];
  const pager = r.pages > 1 ? el('nav', {class:'pager', 'aria-label':'Pages'},
    r.page > 1 ? el('a', {href:listHref(query, {page:r.page - 1}), 'aria-label':'Previous page'}, '‹') : null,
    Array.from({length:r.pages}, (_, i) => i + 1).map(n => n === r.page ? el('span', {class:'here', 'aria-current':'page'}, String(n)) : el('a', {href:listHref(query, {page:n})}, String(n))),
    r.page < r.pages ? el('a', {href:listHref(query, {page:r.page + 1}), 'aria-label':'Next page'}, '›') : null) : null;
  return el('div', {class:'list-page'},
    el('div', {class:'container'},
      el('h1', {class:'page-title'}, query.query ? 'Results for "' + query.query + '"' : 'Prescription Eyeglasses'),
      el('div', {class:'toolbar'},
        el('div', {class:'filters'}, FILTERS.map(menu), priceMenu,
          el('a', {class:'toggle' + (query.in_stock === '1' ? ' on' : ''), href:listHref(query, {in_stock:query.in_stock === '1' ? '' : '1'}), role:'switch', 'aria-checked':query.in_stock === '1' ? 'true' : 'false'}, 'In stock only')),
        el('div', {class:'toolbar-right'},
          el('span', {class:'result-count'}, r.total ? plural(r.total, 'result') : 'No results'),
          el('form', {class:'sort', action:'/eyeglasses', 'data-navigate':'1', 'data-auto':'1'},
            Object.entries(query).filter(([k]) => k !== 'sort' && k !== 'page').map(([k, v]) => el('input', {type:'hidden', name:k, value:v})),
            el('label', {}, 'Sort by ', el('select', {name:'sort'}, SORTS.map(([v, label]) => el('option', {value:v === 'recommended' ? '' : v, selected:r.sort === v ? 'selected' : null}, label))))))),
      chips.length ? el('p', {class:'chips'}, chips.map(([k, text]) => el('a', {class:'chip', href:listHref(query, {[k]:''}), 'aria-label':'Remove filter ' + text}, text, el('span', {'aria-hidden':'true'}, ' ×'))), el('a', {href:listHref({sort:query.sort})}, 'Clear all')) : null,
      r.total ? el('ul', {class:'grid'}, r.frames.map(f => tile(ctx, f))) : el('div', {class:'empty'}, el('h2', {}, 'No frames match these filters'), el('p', {}, 'Remove a filter, or ', el('a', {href:'/eyeglasses'}, 'see every frame'), '.')),
      pager));
}

async function frame(ctx, id) {
  const {el, query} = ctx;
  let f;
  try {f = (await ctx.call(T + 'frames.get', {id})).frame;} catch (e) {if (e.code === 'not_found') return notFound(ctx); throw e;}
  const c = pick(f, query.color), here = '/frame/' + encodeURIComponent(f.id);
  const row = (k, v) => el('p', {class:'point'}, el('span', {class:'key'}, k + ': '), v);
  return el('div', {class:'pdp'},
    el('div', {class:'pdp-top'},
      el('div', {class:'pdp-stage'},
        el('nav', {class:'crumbs', 'aria-label':'Breadcrumb'}, el('a', {href:'/'}, 'Home'), ' / ', el('a', {href:'/#brands'}, 'Brands'), ' / ', el('a', {href:listHref({}, {brand:f.brand})}, f.brand), ' / ', el('span', {}, f.name)),
        badges(el, f, 'pdp-badges'),
        gallery(el, f, c)),
      el('aside', {class:'pdp-panel'},
        el('div', {class:'pdp-head'}, el('p', {class:'pdp-brand'}, f.brand), save(ctx, f, c)),
        el('div', {class:'pdp-model'}, el('h1', {}, f.name), el('a', {href:'#details', class:'under'}, 'Product details')),
        el('div', {class:'pdp-block'},
          el('p', {class:'pdp-row'}, el('strong', {}, plural(f.colors.length, 'color')), el('a', {href:'#colors', class:'under'}, 'See all')),
          el('p', {class:'pdp-color'}, el('strong', {}, 'Frame color: '), c.name),
          thumbs(el, f, c, x => here + '?color=' + encodeURIComponent(x.color_id), true)),
        el('a', {class:'pdp-block pdp-row pdp-size', href:'#details'}, el('span', {}, el('strong', {}, 'Size '), '(' + c.lens_width_mm + ' - ' + c.bridge_mm + ')'), el('span', {class:'under small'}, 'Size guide')),
        el('p', {class:'stock ' + (c.available ? 'in' : 'out')}, c.stock_label),
        el('div', {class:'buybar'},
          el('p', {class:'pdp-row buy-price'}, el('strong', {}, 'Frame:'), c.on_sale ? el('span', {}, el('span', {class:'off'}, off(c)), el('s', {class:'was'}, usd2(c.list_price_cents)), el('strong', {}, usd2(c.price_cents))) : el('strong', {}, usd2(c.price_cents))),
          el('button', {type:'button', class:'pill dark wide', disabled:c.stock.state === 'discontinued' ? 'disabled' : false, onclick:async e => {
            // A pair starts as a draft with this frame and color; the lens steps fill it in, and their last button adds it
            // to the bag. Nothing is in the bag before that. A second press finds the same draft.
            e.currentTarget.disabled = true;
            try {ctx.navigate('/lenses/' + encodeURIComponent((await ctx.write(T + 'cart.set_frame', {frame_id:f.frame_id, color_id:c.color_id})).id));} catch (x) {say('warn', x.message); ctx.render();}
          }}, 'Select lenses'),
          el('p', {class:'fine'}, 'Choose your vision need, add your prescription and pick your lenses. The pair goes into your bag when you add it at the end. Nothing is charged until you place the order at checkout.')))),
    el('div', {class:'container pdp-rest'},
      el('section', {class:'details', id:'details'},
        el('h2', {}, 'Product details'),
        el('details', {class:'acc', open:'open'}, el('summary', {}, 'Frame & lens information'),
          el('div', {class:'detail-cols'},
            el('div', {}, el('h3', {}, 'Frame'), row('Material', f.material_label), row('Shape', f.shape_label), row('Color', c.name), f.rim === null ? null : row('Rim', f.rim_label), f.gender_label ? row('Made for', f.gender_label) : null),
            el('div', {}, el('h3', {}, 'Product measurements'), row('Size', c.lens_width_mm + ' - ' + c.bridge_mm), row('Lens width', c.lens_width_mm + ' mm'), row('Bridge width', c.bridge_mm + ' mm'), row('Temple length', c.temple_mm + ' mm'),
              f.lens_height_mm === null ? null : row('Lens height', f.lens_height_mm + ' mm')),
            el('div', {}, el('h3', {}, 'Model'), f.model_code ? row('Model code', f.model_code) : null, f.maker ? row('Maker', f.maker) : null, c.code ? row('Color code', c.code) : null, c.gtin ? row('Barcode', c.gtin) : null))),
        el('details', {class:'acc', open:'open', id:'colors'}, el('summary', {}, 'Colors and availability'),
          el('ul', {class:'plain'}, f.colors.map(x => el('li', {}, swatch(el, x), ' ', el('a', {href:here + '?color=' + encodeURIComponent(x.color_id), 'data-keep':'place'}, x.name),
            el('span', {class:'muted'}, ' · ' + x.lens_width_mm + ' - ' + x.bridge_mm + ' · ' + usd(x.price_cents) + (x.on_sale ? ', was ' + usd(x.list_price_cents) : '')), el('span', {class:'stock ' + (x.available ? 'in' : 'out')}, ' ' + x.stock_label), x.favorite_id ? el('span', {class:'muted'}, ' · saved') : null)))),
        el('details', {class:'acc'}, el('summary', {}, 'Prescriptions we fill online'), el('p', {}, f.rx_range_label + '. A stronger prescription, or one with prism, is filled in a store.')))));
}

async function favorites(ctx) {
  const {el} = ctx, list = (await ctx.call(T + 'favorites.list', {})).favorites;
  const remove = v => async () => {
    try {await ctx.write(T + 'favorites.remove', {id:v.id}); say('ok', v.brand + ' ' + v.name + ' in ' + v.color_name + ' was removed from your saved items.');} catch (e) {say('warn', e.message);}
    return ctx.render();
  };
  return el('div', {class:'container list-page'},
    el('h1', {class:'page-title'}, 'Saved items'),
    el('p', {class:'result-count'}, list.length ? plural(list.length, 'saved color') : ''),
    list.length ? el('ul', {class:'grid'}, list.map(v => {
      const f = {frame_id:v.frame_id, brand:v.brand, name:v.name, shape:null}, c = {color_id:v.color_id, name:v.color_name, family:v.color_family, picture:v.picture}, href = '/frame/' + encodeURIComponent(v.frame_id) + '?color=' + encodeURIComponent(v.color_id);
      return el('li', {class:'tile'}, el('div', {class:'tile-stage'}, el('a', {class:'tile-photo', href, 'aria-label':v.brand + ' ' + v.name}, picture(el, f, c))),
        el('h3', {class:'tile-name'}, el('a', {href}, v.brand), el('span', {class:'tile-model'}, v.name + ' · ' + v.color_name)), price(el, v), el('p', {class:'stock ' + (v.available ? 'in' : 'out')}, v.stock_label),
        el('button', {type:'button', class:'link', onclick:remove(v)}, 'Remove'));
    })) : el('div', {class:'empty'}, el('h2', {}, 'Nothing saved yet'), el('p', {}, 'Tap the bookmark on a frame to save it here. ', el('a', {href:'/eyeglasses'}, 'Browse eyeglasses'), '.')));
}

async function account(ctx) {
  const {el, account:a} = ctx, methods = (await ctx.call(T + 'payment_methods.list', {})).payment_methods;
  return el('div', {class:'container narrow'},
    el('h1', {class:'page-title'}, 'My account'),
    el('section', {class:'panel'}, el('h2', {}, 'Your details'), el('p', {}, a.customer.name), el('p', {class:'muted'}, a.customer.email)),
    el('section', {class:'panel'}, el('h2', {}, 'Payment methods'), methods.length ? el('ul', {class:'plain'}, methods.map(m => el('li', {}, m.label, m.status === 'declined' ? el('span', {class:'stock out'}, ' · Declined at the last attempt') : null))) : el('p', {class:'muted'}, 'No payment method on file.')),
    el('section', {class:'panel'}, el('h2', {}, 'Orders'), el('p', {}, el('a', {href:'/orders'}, plural(a.orders, 'order')), a.open_orders ? ', ' + a.open_orders + ' on the way' : '', a.returns ? ' · ' + plural(a.returns, 'return') : '', '.')),
    el('section', {class:'panel'}, el('h2', {}, 'Vision insurance'), a.insurance ? el('p', {}, a.insurance + '. ', el('a', {href:'/insurance'}, 'See your benefits')) : el('p', {}, 'No insurance benefits are applied in this session. ', el('a', {href:'/insurance'}, 'Apply your benefits'))),
    el('section', {class:'panel'}, el('h2', {}, 'Prescriptions'), el('p', {}, el('a', {href:'/prescriptions'}, plural(a.prescriptions, 'saved prescription')), ' for ' + a.wearers.map(w => w.name).join(', ') + '.')),
    el('section', {class:'panel'}, el('h2', {}, 'Bag'), el('p', {}, el('a', {href:'/bag'}, plural(a.bag, 'pair')), a.drafts ? ' · ' + plural(a.drafts, 'unfinished pair') + ' not in the bag' : '')),
    el('section', {class:'panel'}, el('h2', {}, 'Saved items'), el('p', {}, el('a', {href:'/favorites'}, plural(a.favorites, 'saved color')))));
}

// Every photograph with its author, licence and source, as the licences ask.
async function credits(ctx) {
  const {el} = ctx, list = photos.credits;
  return el('div', {class:'container narrow credits-page'},
    el('h1', {class:'page-title'}, 'Photo credits'),
    el('p', {}, 'Every frame photograph in this store is an openly licensed picture of a real frame, found on Wikimedia Commons. A picture shows a frame of the listing\'s shape and color. It is not stated to show the listed model, and the colors of one listing are mostly pictures of different frames.'),
    el('p', {}, 'Each picture was cropped to the frame and scaled. A cropped picture is offered under the same licence as its original. The photographs of the store this practice store is modelled on are not used.'),
    list.length ? el('ul', {class:'credit-list'}, list.map(c => el('li', {class:'credit-item'},
      el('a', {class:'credit-thumb', href:'/frame/' + encodeURIComponent(c.frame_id) + '?color=' + encodeURIComponent(c.color_id), 'aria-label':c.shown_as}, el('img', {src:'/frames/' + c.file, alt:'', loading:'lazy'})),
      el('div', {class:'credit-text'},
        el('p', {class:'credit-shown'}, c.shown_as),
        el('p', {}, '"' + c.title + '" by ' + c.author + '. ', c.licence_url ? el('a', {href:c.licence_url, target:'_blank', rel:'noopener'}, c.licence) : c.licence, '. ', el('a', {href:c.source_page, target:'_blank', rel:'noopener'}, 'Source on Wikimedia Commons')),
        el('p', {class:'muted'}, c.changes + (c.note ? ' ' + c.note : '')))))) : el('p', {class:'muted'}, 'This seed names no photograph.'));
}

const notFound = ({el}) => el('div', {class:'container error-page'}, el('h1', {}, 'Sorry, the page you\'re looking for can\'t be found.'), el('p', {}, 'Please check the address. ', el('a', {href:'/'}, 'Go to the home page'), ' or ', el('a', {href:'/eyeglasses'}, 'browse eyeglasses'), '.'));
const error = ({el}, e) => e.code === 'signed_out'
  ? el('div', {class:'container error-page'}, el('h1', {}, 'You have been signed out'), el('p', {}, 'Your session has expired. Sign in again to continue.'))
  : el('div', {class:'container error-page'}, el('h1', {}, 'Something went wrong'), el('p', {}, e.message), el('p', {}, el('a', {href:'/'}, 'Go to the home page')));

export const PAGES = {home, eyeglasses, frame, favorites, account, credits, notFound, error};
export {say, takeFlash, picture, usd2, plural};
