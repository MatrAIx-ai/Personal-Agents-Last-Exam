import {el, grown, unread, session, request, read, known, link, icon, go, alertBox, act, path, refresh, mark, pic, stars, allStores, departments, dayOf, typed, retype, focused} from '/ui/kit.js';
import * as shop from '/ui/shop.js';
import * as bag from '/ui/bag.js';
import * as orders from '/ui/orders.js';
import * as me from '/ui/me.js';
import * as browse from '/ui/browse.js';
// Stallway's page. The address says where you are (#/product/<id>, #/orders?status=...), so reload, back, forward and a pasted link
// show the same thing. The shared Host serves this file and forwards the permitted Agent tools; it holds no shop logic.
const ROUTES = {'': shop.home, search: shop.search, stores: shop.stores, store: shop.store, product: shop.product, bag: bag.bag, checkout: bag.checkout, orders: orders.orders, order: orders.order, parcels: orders.parcels, parcel: orders.parcel, return: orders.startReturn, report: orders.report, returns: orders.returns, saved: me.saved, notices: me.notices, you: me.you, credit: me.credit, credits: me.credits, explore: browse.explore, category: browse.category, deals: browse.deals, following: browse.following};
const TITLES = {'': 'Home', search: 'Search', stores: 'Stores', explore: 'Explore', category: 'Department', deals: 'Deals', following: 'Following', store: 'Store', product: 'Product', bag: 'Bag', checkout: 'Checkout', orders: 'Orders', order: 'Order', parcels: 'Parcels', parcel: 'Parcel', return: 'Return', report: 'Report a problem', returns: 'Returns', saved: 'Saved', notices: 'Notices', you: 'You', credit: 'Credit', credits: 'Picture credits'};
const main = el('main', {id: 'main', tabindex: '-1'}), clock = el('span', {id: 'clock'}), badge = el('span', {class: 'count', hidden: true}), face = el('span', {class: 'me'}, icon('user')), fresh = el('span', {class: 'fresh', hidden: true}), scope = el('button', {type: 'button', class: 'scope', hidden: true, 'aria-label': 'Search every store instead', title: 'Search every store instead', onclick: () => { scoped(null); box.focus(); }});
const box = el('input', {type: 'search', name: 'q', placeholder: 'Search for products', 'aria-label': 'Search for products', autocomplete: 'off'});
const form = el('form', {class: 'searchbox', role: 'search', onsubmit: e => { e.preventDefault(); const words = box.value.trim(); if (words) session.recent = [words, ...session.recent.filter(x => x !== words)].slice(0, 6); fold(); go(path(form.dataset.store ? 'store/' + form.dataset.store : 'search', {q: box.value.trim()})); }}, icon('search'), scope, box, el('button', {type: 'submit', class: 'round go', 'aria-label': 'Search'}, icon('next')));
// On a store's page the box searches that store, as its mark in the box says; pressing the mark gives every store back.
function scoped(s) { const words = 'Search ' + (s ? s.name : 'for products'); form.dataset.store = s ? s.id : ''; scope.hidden = !s; if (s) scope.replaceChildren(mark(s.name), icon('close')); box.placeholder = words; box.setAttribute('aria-label', words); }
// ---- what opens under the search box ----
const panel = el('div', {class: 'search-panel', role: 'group', 'aria-label': 'Suggestions'}), dim = el('div', {class: 'search-dim', onclick: () => { fold(); grown(); }}), finder = el('div', {class: 'finder'}, form, panel); let asked = 0, typing;
function fold() { asked++; clearTimeout(typing); if (document.activeElement === box) box.blur(); delete top.dataset.finding; }
// The letters that were typed stay thin, the rest of a suggestion is bold.
const bold = (text, words) => { const at = text.toLowerCase().indexOf(words.toLowerCase()); return words && at >= 0 ? [at > 0 && el('b', {}, text.slice(0, at)), text.slice(at, at + words.length), el('b', {}, text.slice(at + words.length))] : [text]; };
const row = (to, face, text, words, extra) => link(to, {class: 'suggestion'}, face, el('span', {}, bold(text, words)), extra);
async function suggest() {
  const mine = ++asked, words = box.value.trim(), here = form.dataset.store, starts = t => (' ' + t.toLowerCase()).includes(' ' + words.toLowerCase()); let nodes;
  if (words || here) {
    const {products, brands} = await known('products.search', {...(words && {query: words}), ...(here && {store_id: here}), limit: 8}), found = here ? [] : [...(await allStores()).values()].filter(s => starts(s.name)).slice(0, 2).map(s => row('store/' + s.store_id, mark(s.name), s.name, words, stars(s))), kinds = here ? [] : (await departments()).flatMap(d => d.categories).filter(c => starts(c.label)).slice(0, 3).map(c => row('search?cat=' + c.category, icon('search'), c.label, words)), makers = here ? [] : brands.filter(b => starts(b.brand)).slice(0, 2).map(b => row(path('search', {brand: b.brand}), icon('search'), b.brand, words));
    nodes = [el('h2', {}, words ? 'Suggestions' : 'In this store'), ...[...found, ...kinds, ...makers, ...products.map(p => row('product/' + p.product_id, el('span', {class: 'peek'}, pic(p.picture, '', {loading: 'eager'})), p.title, words))].slice(0, 8), words.length > 3 && !products.length && !found.length && !kinds.length && el('p', {class: 'soft'}, 'Nothing here is called “' + words + '”.')];
  } else {
    const seen = [...session.viewed].reverse().slice(0, 6), pill = (to, text) => link(to, {class: 'chip'}, text);
    nodes = [session.recent.length > 0 && [el('div', {class: 'panel-head'}, el('h2', {}, 'Recent searches'), el('button', {type: 'button', class: 'clear', onclick: () => { session.recent = []; box.focus(); suggest(); }}, 'Clear recents')), el('div', {class: 'chips'}, session.recent.map(x => pill(path('search', {q: x}), x)))],
      seen.length > 0 && [el('h2', {}, 'Recently viewed'), el('div', {class: 'seen'}, seen.map(([id, p]) => link('product/' + id, {'aria-label': p.title, title: p.title}, pic(p.picture, '', {loading: 'eager'}))))], el('h2', {}, 'Browse'), el('div', {class: 'chips'}, (await departments()).map(d => pill(path('search', {dept: d.name}), d.name)))];
  }
  if (mine !== asked) return; panel.replaceChildren(...nodes.flat(3).filter(Boolean)); top.dataset.finding = '1';
}
const open = () => suggest().catch(() => {}); // Without an answer the box still searches.
box.addEventListener('focus', open); box.addEventListener('click', () => { if (!top.dataset.finding) open(); }); box.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(open, 160); });
finder.addEventListener('focusout', e => { if (e.relatedTarget && !finder.contains(e.relatedTarget)) fold(); });
finder.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); return fold(); } if (!top.dataset.finding || !['ArrowDown', 'ArrowUp'].includes(e.key)) return; const all = [box, ...panel.querySelectorAll('a')], at = all.indexOf(document.activeElement); e.preventDefault(); all[(at + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length].focus(); });
const NAV = [['', 'Home', 'home'], ['search', 'Search', 'search'], ['orders', 'Orders', 'box'], ['saved', 'Saved', 'heart'], ['you', 'You', 'user']], tab = {search: 'search', store: 'search', stores: 'search', product: 'search', orders: 'orders', order: 'orders', parcels: 'orders', parcel: 'orders', return: 'orders', report: 'orders', returns: 'orders', saved: 'saved', you: 'you', credit: 'you', credits: 'you', notices: 'you', explore: 'search', category: 'search', deals: 'search', following: 'you'};
const navLinks = NAV.map(([id, label, i]) => link(id, {'data-tab': id}, icon(i), el('span', {}, label), id === 'you' && el('span', {class: 'fresh', hidden: true})));
const top = el('header', {class: 'top'}, el('div', {class: 'left'}, link('', {class: 'brand', 'aria-label': 'Stallway home'}, el('span', {class: 'mark', 'aria-hidden': 'true'}, el('img', {src: '/favicon.svg', alt: ''})), 'Stallway'), el('nav', {class: 'places', 'aria-label': 'Shop'}, link('explore', {}, 'Explore'), link('deals', {}, 'Deals'))), dim, finder, el('nav', {class: 'side-nav', 'aria-label': 'Account'}, el('span', {class: 'pill-nav wide-only'}, link('orders', {'data-tab': 'orders', 'aria-label': 'Orders', title: 'Orders'}, icon('box')), link('saved', {'data-tab': 'saved', 'aria-label': 'Saved', title: 'Saved'}, icon('heart', true)), link('you', {'data-tab': 'you', 'aria-label': 'You', title: 'You'}, face, fresh)), link('bag', {class: 'bag', 'aria-label': 'Bag', title: 'Bag'}, icon('bag'), badge)));
const foot = el('footer', {class: 'foot'}, el('p', {}, clock, ' · ', link('credits', {}, 'Picture and product credits')));
document.querySelector('#app').replaceChildren(top, main, foot, el('nav', {class: 'tabs', 'aria-label': 'Main'}, navLinks));

// Back and Forward lead to an entry of the history that was here before: `stamp` marks each one. What such an address says goes before what was chosen or
// searched for on the page since; a text that no address holds stays.
let stamp = Date.now(), travelled = false; addEventListener('popstate', e => { travelled = e.state?.stamp !== undefined; });
const held = v => ['text', 'textarea', 'output'].includes(v.kind);
let ticket = 0, settling, press = null, wipe = false, sent = [];
// A page is never exchanged under a finger: the drawing waits until the button is let go and the click has done its work.
addEventListener('pointerdown', e => { if (e.button || e.target.closest?.('select')) return; let free; const mine = press = new Promise(r => { free = r; }), end = () => setTimeout(() => { if (press === mine) press = null; free(); }); for (const x of ['pointerup', 'pointercancel']) addEventListener(x, end, {capture: true, once: true}); setTimeout(end, 3000); }, true);
// "Clear all" and "Reset" also empty what was typed and not sent.
main.addEventListener('click', e => { wipe = /^(Clear|Reset)\b/.test(e.target.closest('a, button')?.textContent.trim() || ''); }, true);
// What a form has sent is in the new address: the new page shows it from there.
main.addEventListener('submit', e => { sent = typed(main).filter(v => v.form === e.target); }, true);
// Back and reload return to the place in the page, which each entry of the history remembers. Safari asks for it anew on every entry.
const manual = () => { if (history.scrollRestoration !== 'manual') history.scrollRestoration = 'manual'; }; manual(); addEventListener('drawn', manual);
addEventListener('scroll', ({target: x}) => { if (x !== document && !main.contains(x)) return; if (x !== document) slid(x); clearTimeout(settling); settling = setTimeout(() => { if (main.getAttribute('aria-busy') === 'false') history.replaceState({...history.state, ...place()}, ''); }, 120); }, {passive: true, capture: true});
// The rows of the page that were moved sideways, each known by its kind and what it stands under. One that is drawn again, or read later than the rest, is put back.
let rows = new Map(); const about = x => [x.classList[0], x.closest('section')?.querySelector('h2')?.textContent, x.closest('[data-store-id]')?.dataset.storeId, x.closest('[data-later]')?.dataset.later].join('|'), alike = x => x.classList[0] ? [...main.getElementsByClassName(x.classList[0])].filter(o => about(o) === about(x)) : [x];
function slid(x) { const key = about(x) + '|' + alike(x).indexOf(x), row = rows.get(key); if (!row || row.on === x || x.scrollLeft !== row.got) rows.set(key, {left: x.scrollLeft, on: x}); }
function slide() { for (const [key, row] of rows) { if (row.on?.isConnected) continue; const [kind] = key.split('|'), cut = key.lastIndexOf('|'), x = kind && [...main.getElementsByClassName(kind)].filter(o => about(o) === key.slice(0, cut))[key.slice(cut + 1)]; if (!x) continue; x.scrollTo({left: row.left, behavior: 'instant'}); row.got = x.scrollLeft; if (Math.abs(row.got - row.left) < 2) row.on = x; } }
new MutationObserver(() => { if (rows.size) slide(); }).observe(main, {childList: true, subtree: true});
const place = () => ({y: scrollY, rows: Object.fromEntries([...rows].filter(([, r]) => r.left > 0).map(([key, r]) => [key, r.left]))});
// Where each page was left: for Back and Forward by the entry of the history, and by address for the link at the top of a page that leads up, such as
// "Orders" on an order, which so returns to the same filter and place. Home starts anew. A form marked data-draft keeps what it holds until it is sent.
const left = new Map(), places = new Map(), upTo = a => places.get(a.hash.slice(2)); let drawn = null, resume = null, byHand = false; session.drafts = new Map();
for (const x of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(x, () => { byHand = true; }, {passive: true, capture: true}); // The reader has moved on in the page: its place is no longer put back.
main.addEventListener('click', e => { const a = e.target.closest?.('.crumb'); if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) resume = [...places.values()].find(p => p.hash === a.hash) || null; });
function keep() { const all = typed(main); for (const f of main.querySelectorAll('form[data-draft]')) { const values = all.filter(v => v.form === f).map(({form, ...v}) => v); if (values.length) session.drafts.set(f.dataset.draft, {values, about: f.dataset.about}); else session.drafts.delete(f.dataset.draft); } }
const CARDS = ['', 'search', 'store', 'stores', 'saved'], ghost = name => el('div', {class: 'ghost ' + (CARDS.includes(name) ? 'cards' : 'lines'), 'aria-hidden': 'true'}, Array.from({length: CARDS.includes(name) ? 14 : 6}, () => el('span')));
// An address typed by hand can hold a % that stands for nothing: it is then taken as it is.
const readable = text => { try { return decodeURI(text); } catch { return text; } };
async function show() {
  clearTimeout(settling); if (history.state?.stamp === undefined) history.replaceState({...history.state, stamp: ++stamp}, '');
  const here = location.hash, opened = main.querySelector('[popover]:popover-open')?.id, raw = readable(location.hash.replace(/^#\/?/, '')), [where, search = ''] = [raw.split('?')[0].replace(/\/+$/, ''), raw.includes('?') ? location.hash.slice(location.hash.indexOf('?') + 1) : ''], [name, ...rest] = where.split('/'), id = rest.join('/'), query = Object.fromEntries(new URLSearchParams(search)), mine = ++ticket, key = name + '/' + id, page = session.page = {seen: null, late: []}, ghostly = !!main.querySelector(':scope > .ghost'), moved = show.key !== key || ghostly, now = history.state.stamp;
  if (drawn && drawn.stamp !== now && !ghostly) { const at = place(); left.set(drawn.stamp, at); places.set(drawn.key.replace(/\/$/, ''), {...at, hash: main.dataset.shown}); } if (!name && !travelled) places.clear();
  const to = resume?.hash === location.hash && !travelled ? resume : left.get(now) || history.state, y = to.y; resume = null; byHand = false; if (moved) keep();
  document.querySelectorAll('dialog').forEach(d => { if (d === session.again?.form || !moved && here === show.last && !d.classList.contains('drawer')) return; const values = moved && d.typed?.() || []; if (values.length) session.drafts.set(d.draft, {values: values.map(({form, ...v}) => v)}); d.remove(); }); const clear = wipe, gone = here === show.shown ? [] : sent; wipe = false; sent = []; if (show.last !== here) fold(); show.last = here; main.setAttribute('aria-busy', 'true'); top.setAttribute('aria-busy', 'true');
  for (const a of document.querySelectorAll('[data-tab]')) { if (a.dataset.tab === (tab[name] ?? (name === '' ? '' : null))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  for (const a of document.querySelectorAll('.places a')) { if (a.hash.slice(2) === (name === 'category' ? 'explore' : name)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  const words = ['search', 'store'].includes(name) ? query.q || '' : ''; if (moved || clear || travelled || show.words !== words) box.value = words; show.words = words; top.dataset.route = name;
  // Another page: its outline is shown at once. The same page: what is there stays until the answer is in.
  const wait = moved && setTimeout(() => { keep(); main.dataset.route = name || 'home'; main.replaceChildren(ghost(name)); scrollTo(0, 0); }, 60);
  let nodes;
  try { session.now = (await known('account.get')).now; nodes = await (ROUTES[name] || (() => { throw Object.assign(Error('There is no such page.'), {code: 'not_found'}); }))(id, query); }
  catch (error) { nodes = [el('div', {class: 'narrow'}, el('h1', {}, error.code === 'not_found' ? 'Not here' : 'That did not work'), alertBox(error.message), el('div', {class: 'actions'}, act('Try again', async () => refresh()), link('', {class: 'button'}, 'Go home')))]; }
  clearTimeout(wait); if (!moved && press) await press; if (mine !== ticket) return false;
  const chip = main.contains(document.activeElement) && document.activeElement.closest('[popover]')?.id.replace('menu-', 'chip-'), values = moved || clear ? [] : typed(main).filter(v => (!travelled || held(v)) && !gone.some(g => g.key === v.key && g.value === v.value)), focus = moved ? null : focused(main);
  const before = new Map(moved ? [] : [...main.querySelectorAll('[data-later]')].map(x => [x.dataset.later, [...x.childNodes]])), after = [nodes].flat().filter(Boolean);
  // While the old page is gone the window has nothing to stand on: the place is put back at once. A menu opened in the meantime stays open.
  const height = scrollY, menu = !moved && main.querySelector('[popover]:popover-open')?.id;
  if (moved) keep(); if (moved || travelled) rows = new Map(Object.entries(to.rows || {}).map(([key, x]) => [key, {left: x}])); else if (show.search !== search) for (const key of [...rows.keys()]) if (key.startsWith('thumbs|')) rows.delete(key);
  const said = !moved && !travelled && unread(main); main.replaceChildren(...after); for (const x of main.querySelectorAll('[data-later]')) { const was = before.get(x.dataset.later); x.replaceChildren(...(was || [])); if (was && !was.length) x.classList.add('bare'); } if (said) said(); if (!moved) scrollTo(0, height); for (const a of main.querySelectorAll('.crumb')) { const up = upTo(a); if (up) a.hash = up.hash; } if (menu && menu !== opened) document.getElementById(menu)?.showPopover();
  session.shown = session.page; main.dataset.route = name || 'home'; main.dataset.shown = show.shown = here; main.setAttribute('aria-busy', 'false'); scoped(page.scope);
  const h = main.querySelector('h1')?.textContent; document.title = (h || TITLES[name] || 'Stallway') + ' · Stallway'; retype(main, moved ? [...main.querySelectorAll('form[data-draft]')].flatMap(f => session.drafts.get(f.dataset.draft)?.values || []) : values); slide(); if (moved) for (const row of main.querySelectorAll('.chips, .mine-menu')) { const on = row.querySelector('[aria-current]:not([aria-current=false]), [aria-pressed=true], .on'); if (on && !row.scrollLeft && on.getBoundingClientRect().right > row.getBoundingClientRect().right - 16) row.scrollLeft = on.getBoundingClientRect().left - row.getBoundingClientRect().left - 16; } drawn = {stamp: now, key}; if (chip && menu === opened) document.getElementById(chip)?.focus({preventScroll: true}); else focus?.();
  if (moved || show.search !== search) { if (moved || travelled || !['checkout', 'product'].includes(name)) scrollTo(0, y || 0); show.key = key; show.search = search; }
  if (!moved && !travelled) history.replaceState({...history.state, y: scrollY}, '');
  travelled = false; dispatchEvent(new Event('drawn')); afterwards(mine, page, y); return true;
}
// What is not needed to read the page comes afterwards, one read at a time, and stops when the reader goes on to another page.
async function afterwards(mine, page, y) {
  // The page can grow after its last part is in, as pictures arrive: the place is kept until the reader moves.
  if (y) { const grow = new ResizeObserver(() => { if (mine !== ticket || byHand) return grow.disconnect(); if (Math.abs(scrollY - y) > 1) scrollTo(0, y); }); grow.observe(main); setTimeout(() => grow.disconnect(), 6000); }
  for (const part of [bagCount, ...page.late, account]) { let put; try { put = await part(); } catch { put = null; } if (press) await press; if (mine !== ticket) return; put?.(); if (y && !byHand && y !== scrollY) scrollTo(0, y); }
  top.setAttribute('aria-busy', 'false');
}
const bagCount = async () => { const b = await known('bag.get'); return () => { badge.textContent = b.item_count || ''; badge.hidden = !b.item_count; }; };
async function account() {
  const a = await known('account.get'), {notices} = await known('notices.list', {limit: 20}), n = notices.filter(x => dayOf(x.at) === dayOf(a.now) && !(session.noticed && Date.parse(x.at) <= Date.parse(session.noticed))).length;
  return () => {
    clock.textContent = 'Now ' + new Intl.DateTimeFormat('en-US', {timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'}).format(new Date(a.now)) + ' in Chicago';
    face.textContent = a.account.name.split(' ').map(w => w[0]).slice(0, 2).join(''); for (const x of document.querySelectorAll('.fresh')) { x.textContent = n; x.hidden = !n; } face.parentElement.setAttribute('aria-label', 'You' + (n ? ', ' + n + ' new today in Notices' : ''));
  };
}
try {
  const token = /access=([^&]+)/.exec(location.hash)?.[1];
  if (token) { history.replaceState(null, '', '/#/'); }
  session.csrf = (token ? await request('/session', 'POST', {token}) : await request('/session')).csrf; session.tools = new Set((await request('/api/tools')).tools.map(t => t.name));
  session.redraw = show; addEventListener('hashchange', show); await show();
} catch (error) { main.replaceChildren(el('div', {class: 'narrow'}, el('h1', {}, 'Open the access link'), alertBox('This page needs the access link the Host printed when it started. ' + error.message))); }
