import {el as node} from '/shared/client.js';
import {plain, votes} from '/ui/plain.js';
// What every page shares: talking to the App, formatting, icons and small building blocks. Every value is put on the page as
// text. Nothing is stored in the browser: each page is read from the App again. The last searches and products looked at (`recent` and `viewed`) are
// only remembered until the page is reloaded.
export const el = (tag, attributes, ...children) => node(tag, attributes || {}, ...children.flat(6).filter(x => x !== false && x !== null && x !== undefined && x !== ''));
const APP = 'stallway';
// `page` is the page being read, `shown` the one on the screen. `seen` is the oldest version among the answers of a page, so what a
// form sends is never newer than what is shown next to it.
export const session = {recent: [], viewed: new Map(), csrf: '', tools: new Set(), version: null, page: {seen: null, late: []}, shown: {seen: null, late: []}};
export const older = (a, b) => a.epoch < b.epoch || a.epoch === b.epoch && a.revision < b.revision;
// ---- presses that were meant for what stood here before ----
// For half a second after another page or a dialog has come or gone, a press does nothing: it was meant for what stood there before. A press counts from
// the moment the finger goes down. After something was taken out of a list, the same place does nothing until the pointer moves or a little later, because
// the next thing of the list has moved there. Enter and Space are only held back right after another Enter or Space.
const QUIET = 500, SAME = 32, REST = 1200; let since = -QUIET, down = null, byHand = false, taken = null, route = null, address = null, spot = null, came = 0, menu = null, enter = 0, typing = true;
const timeOf = e => Math.min(e.timeStamp, performance.now()); // No press is later than now, whatever clock an engine gives its events.
const settle = page => { spot = down && byHand && down.at > came && performance.now() - down.at < 6000 ? {...down, page} : null; if (page) came = performance.now(); since = performance.now(); requestAnimationFrame(() => { since = performance.now(); }); };
const whatIs = x => { const c = x.closest?.('a,button,label,summary'); return c ? c.localName + (c.getAttribute('aria-label') || c.textContent.trim()) : null; };
// The control that was pressed still stands there: it may be pressed again, such as a tick that is taken back.
const still = e => taken.what && whatIs(e.target) === taken.what && down.at - taken.at > QUIET;
const near = e => taken && Math.hypot(e.clientX - taken.x, e.clientY - taken.y) <= SAME;
const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
addEventListener('input', () => { taken = null; }, true); // Who types has seen the page.
// After "Show more" new things stand where the button was.
export const grown = () => { settle(); taking(); if (taken) { taken.drawn = true; taken.until = performance.now() + REST; } };
// Called when the thing under the pointer was removed.
export const taking = () => { taken = byHand && down ? {x: down.x, y: down.y, until: performance.now() + 4000} : null; };
for (const kind of ['pointermove', 'pointerdown']) addEventListener(kind, e => { if (taken && !near(e)) taken = null; if (kind === 'pointerdown') { typing = true; down = {at: timeOf(e), x: e.clientX, y: e.clientY, what: whatIs(e.target)}; } }, true);
// Somebody who goes on pressing the same place has not seen the new page yet: the pause then starts again.
addEventListener('click', e => { byHand = e.isTrusted && (e.detail > 0 || !!e.pointerType); const same = byHand && spot && (spot.page || e.target.closest?.('.danger')) && Math.hypot(down.x - spot.x, down.y - spot.y) <= SAME && down.at < since + (e.target.closest?.('.danger') || spot.what !== whatIs(e.target) && e.target.closest?.('main button.button,main label') ? 2 : 1) * QUIET; if (same) since = performance.now(); if (byHand && down && (same || down.at < since + QUIET || taken && near(e) && !still(e) && down.at < taken.until)) stop(e); }, true);
addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') { typing = true; return; } const before = enter; if (!e.repeat) enter = timeOf(e);
  if (e.key === 'Enter' && !typing && timeOf(e) < before + 2 * QUIET && e.target.closest?.('dialog')?.querySelector('.danger')) return stop(e); // Pressing on never confirms.
  if ((e.key === 'Enter' || e.target.matches?.('button,a,summary')) && (e.repeat ? enter < since : !typing && timeOf(e) < since + QUIET)) stop(e); typing = false;
}, true);
addEventListener('beforetoggle', e => { if (e.target.popover) menu = e.newState === 'open' ? e.target : null; }, true);
addEventListener('drawn', () => {
  const now = document.querySelector('main').dataset.shown.split('?')[0], shown = route; if (now !== route || menu && !menu.isConnected) settle(now !== route); route = now; if (menu && !menu.isConnected) menu = null;
  // The same page with other things in it, such as the next page of a list: only the pressed place waits.
  const here = document.querySelector('main').dataset.shown; if (!taken && now === shown && here !== address && byHand && down && performance.now() - down.at < 5000) taken = {...down, drawn: true, until: performance.now() + QUIET}; address = here;
  if (taken && !taken.drawn) { taken.drawn = true; taken.until = performance.now() + REST; }
});
// A press beside an open menu closes the menu and does nothing else; only another choice of the same row is opened by it.
let beside = false; addEventListener('pointerdown', e => { const open = menu?.isConnected ? menu : document.querySelector('details.store-menu[open]'), chip = open?.previousElementSibling; beside = !!open && !open.contains(e.target) && !e.target.closest?.('.store-menu > summary') && !chip?.contains(e.target) && !(chip && e.target.closest?.('.chips') && chip.closest('.chips') === e.target.closest('.chips')); }, true);
addEventListener('click', e => { if (beside && e.detail > 0) stop(e); beside = false; }, true);
// Two quick presses on a switch are one.
let last = null; addEventListener('click', e => { const b = e.target.closest?.('.heart,button[aria-pressed],main .chip:not([popovertarget])'); if (!b || !byHand) return; if (last && last.b === b && timeOf(e) - last.at < QUIET) return stop(e); last = {b, at: timeOf(e)}; }, true);
// ---- the reader is faster than the App ----
// The address says what was chosen last, the page shows it a moment later. What is pressed or chosen on the same page in between waits for its turn and
// is then done on the new page, one after the other: so a choice builds on the one before, can be taken back, and a button never works with the size or
// the address that stood there earlier. `visit` counts the pages: what was asked for on one page never moves the reader away from the next.
const body = () => document.querySelector('main'), base = hash => hash.split('?')[0];
let visit = 0, at = base(location.hash), turns = []; addEventListener('hashchange', () => { if (base(location.hash) !== at) { at = base(location.hash); visit++; turns = []; } }, true);
addEventListener('popstate', e => { if (e.state?.stamp !== undefined) turns = []; }); // Back and Forward take back what still waits.
export const staying = () => { const from = visit, on = base(location.hash); return () => visit === from && base(location.hash) === on; };
const behind = () => body()?.dataset.shown !== undefined && body().dataset.shown !== location.hash && base(body().dataset.shown) === base(location.hash);
const wait = (e, x, turn) => { stop(e); x.setAttribute('aria-busy', 'true'); turns.push(turn); };
let prev = null;
addEventListener('click', e => {
  const hit = e.target.closest?.('a,button'), again = byHand && prev && hit && prev.hit === hit && timeOf(e) - prev.at < QUIET; prev = {hit, at: timeOf(e)};
  if (hit?.localName === 'a' && !hit.closest('main')) turns = []; if (!behind()) return; const x = e.target.closest?.('main a[href^="#/"], main button.button, main .stepper button, main button.chip:not([popovertarget])'); if (!x || x.localName === 'a' && base(x.getAttribute('href')) !== base(location.hash)) return;
  if (again) return stop(e); const key = keyOf(body(), FOCUS, x); wait(e, x, () => find(body(), FOCUS, key)?.click());
}, true);
addEventListener('change', e => {
  const x = e.target; if (!behind() || !x.closest?.('main') || !(isTick(x) || x.localName === 'select')) return; const key = keyOf(body(), CONTROLS, x), value = current(x);
  wait(e, x, () => { const y = find(body(), CONTROLS, key); if (!y || current(y) === value) return; if (isTick(y)) y.checked = value; else y.value = value; y.dispatchEvent(new Event('change', {bubbles: true})); });
}, true);
addEventListener('submit', e => { const x = e.target; if (!x.closest?.('main, dialog')) turns = []; if (!behind() || !x.closest?.('main') || !x.querySelector('input')) return; const key = keyOf(body(), CONTROLS, x.querySelector('input')); wait(e, x, () => find(body(), CONTROLS, key)?.form?.requestSubmit()); }, true);
addEventListener('drawn', () => { while (turns.length && !behind()) turns.shift()(); });
new MutationObserver(all => { if (all.some(m => [...m.addedNodes, ...m.removedNodes].some(x => x.localName === 'dialog'))) settle(); }).observe(document.body, {childList: true});

// ---- talking to the App ----
// What the Host says about itself is not for the reader. `lost` marks an answer that never came: what was asked for may have been done.
const LOST = 'The page could not reach the App. Check the connection and try again.', lost = () => Object.assign(Error(LOST), {lost: true});
export async function request(url, method = 'GET', value) {
  let r, out; try { r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': session.csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})}); out = await r.json(); } catch { throw lost(); }
  if (!r.ok) throw /not permitted/.test(out.error) ? Object.assign(Error(SAY.permission_denied), {code: 'permission_denied'}) : /access link|request token/i.test(out.error) ? Error('This page is no longer connected to the App. Open the access link again.') : lost(); return out;
}
const SAY = {stale_version: 'Something changed since this page was read. It has been read again; please check and repeat.', permission_denied: 'This account is not allowed to do that here.', invalid_arguments: 'The address or a field holds something that cannot be looked up.'};
async function call(name, args) {
  const r = await request('/api/call', 'POST', {name: APP + '.' + name, arguments: args}); if (r.version && !(session.version && older(r.version, session.version))) session.version = r.version;
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(SAY[r.status] || plain(r.message) || 'The App refused the request.'), {code: r.status}); return r;
}
// Answers are kept only while the App still has the version they were given for; one fresh read per page tells which version that is.
let kept = new Map(), keptFor = null;
export async function read(name, args = {}) {
  const page = session.page, r = await call(name, args); if (!page.seen || older(r.version, page.seen)) page.seen = r.version; page.fresh = true;
  if (!keptFor || older(keptFor, r.version)) { kept = new Map(); keptFor = r.version; } if (!older(r.version, keptFor)) kept.set(name + JSON.stringify(args), r); return r;
}
export const known = async (name, args = {}) => session.page.fresh && keptFor && !older(keptFor, session.version) && kept.get(name + JSON.stringify(args)) || read(name, args);
// Names, places and ratings of the stores and the departments do not change during a run. Sales and what you follow do, so they are not taken from here.
const once = new Map(), fixed = (key, load) => { if (!once.has(key)) once.set(key, load().catch(e => { once.delete(key); throw e; })); return once.get(key); };
export const allStores = () => fixed('stores', async () => new Map((await read('stores.search', {limit: 100})).stores.map(({store_id, name, rating, rating_count, review_count, picture}) => [store_id, {store_id, name, rating, rating_count, review_count, picture}])));
export const departments = given => fixed('departments', async () => given || (await read('home.get')).departments);
// A part of a page that is read after the rest is shown. app.js runs these one after the other and drops them when the reader moves on.
export function later(name, load) {
  const box = el('div', {class: 'later ' + name, 'data-later': name, 'aria-busy': 'true'});
  session.page.late.push(async () => { let nodes; try { nodes = await load(); } catch (e) { nodes = alertBox(e.message, el('button', {type: 'button', class: 'button small', onclick: () => refresh()}, 'Try again')); } return () => { const said = unread(box); box.replaceChildren(...[nodes].flat(6).filter(Boolean)); box.removeAttribute('aria-busy'); box.classList.toggle('bare', !box.firstChild); said(); }; }); return box;
}
// What opens low on the screen is brought above the bar at the bottom.
export const inView = (box, part = box) => box.addEventListener('toggle', () => { if (box.open || box.matches(':popover-open')) part.scrollIntoView({block: 'nearest'}); });
export const can = name => session.tools.has(APP + '.' + name);
// A write carries the version the page was read with. The same form sent again from the same page keeps its request ID, so a lost answer never
// orders twice. Once the page was read again it shows what came of the first try, and the same press is a new wish.
const pending = new Map();
const DONE = {'checkout.place': 'Your order was placed.', 'bag.add': 'Added to the bag.', 'returns.request': 'The return was started.', 'orders.report_problem': 'The problem was reported.'};
// `done` is called whenever the App has done it. When the reader has gone to another page by then, that page only says what came of it.
export async function write(name, args, done) {
  const here = staying(), away = text => { toast(text); return Object.assign(Error(text), {gone: true}); }; let out;
  try { out = await send(name, args); } catch (e) { if (here()) throw e; if (e.lost) throw away({'checkout.place': 'The App could not be reached, so it is not sure that your order was placed. Look in Orders before you order again.', 'bag.add': 'The App could not be reached, so it is not sure that this is in the bag. Please look there.', 'returns.request': 'The App could not be reached, so it is not sure that the return was started. Please look at the order.', 'orders.report_problem': 'The App could not be reached, so it is not sure that the problem was reported. Please look at the order.'}[name] || 'The App could not be reached, so it is not sure that the last change was made. Please look at it again.'); throw away((DONE[name] ? {'checkout.place': 'The order was not placed: ', 'bag.add': 'Nothing was added to the bag: ', 'returns.request': 'The return was not started: ', 'orders.report_problem': 'The problem was not reported: '}[name] : 'The last change was not made: ') + (e.code === 'stale_version' ? 'Something had changed in the meantime. Please look at it again.' : e.message)); }
  done?.(out); if (here()) return out; refresh(); throw Object.assign(away(DONE[name] || 'The last change was made.'), {done: true});
}
async function send(name, args) {
  const here = staying();
  const key = name + JSON.stringify(args), from = pressed, round = rounds, before = queue; let done; queue = new Promise(r => { done = r; }); await before; // One after the other: a second press never overtakes the first.
  try { if (round !== rounds) throw Object.assign(Error(SAY.stale_version), {code: 'stale_version', told: true}); const seen = session.shown.seen, tried = pending.get(key), ask = tried && tried.seen.epoch === seen.epoch && tried.seen.revision === seen.revision ? tried : {seen, id: 'web-' + crypto.randomUUID()}; pending.set(key, ask); const out = await call(name, {...args, expected_version: seen, request_id: ask.id}); pending.delete(key); if (from && !from.dataset.repeat) spent.add(from); const now = {...session.shown, seen: out.version}; if (session.page === session.shown) session.page = now; session.shown = now; return out; }
  catch (error) { if (error.code) pending.delete(key); if (error.code === 'stale_version' && !error.told && here()) await reread(error.message, from); throw error; }
  finally { done(); }
}

// ---- what was typed stays ----
// When a page is drawn again, what the reader typed, ticked or chose is put into the same controls of the new one. A control nobody touched follows the
// new state. A control is known by the things around it that have an ID, its kind and its name. An <output data-keep> is kept like a control.
const around = (x, root) => { const ids = []; for (let p = x.parentElement; p && p !== root; p = p.parentElement) for (const a of p.attributes) if (/^data-[a-z]+-id$/.test(a.name)) ids.push(a.name + a.value); return ids.join(' '); };
const isTick = x => x.type === 'radio' || x.type === 'checkbox', nameOf = x => x.dataset.opens || x.dataset.keep || x.name || x.id || x.getAttribute('aria-label') || (x.matches('button,a') ? x.textContent.trim() : '');
const named = (root, tags) => { const seen = new Map(); return [...root.querySelectorAll(tags)].map(x => { const k = [around(x, root), x.localName, x.type || '', nameOf(x), isTick(x) ? x.value : ''].join('|'), n = seen.get(k) || 0; seen.set(k, n + 1); return [k + '|' + n, x]; }); };
const CONTROLS = 'input,textarea,select,output[data-keep]', find = (root, tags, key) => named(root, tags).find(([k]) => k === key)?.[1], keyOf = (root, tags, x) => named(root, tags).find(([, y]) => y === x)?.[0];
const original = x => isTick(x) ? x.defaultChecked : x.localName === 'select' ? ([...x.options].find(o => o.defaultSelected) || x.options[0])?.value : x.defaultValue, current = x => isTick(x) ? x.checked : x.value;
export const typed = root => named(root, CONTROLS).filter(([, x]) => current(x) !== original(x) && !(x.type === 'radio' && !x.checked)).map(([key, x]) => ({key, value: current(x), was: original(x), form: x.form, kind: x.type || x.localName}));
// Gives back a sentence for every text that somebody else changed while it was being typed over.
export function retype(root, values) {
  const news = [];
  for (const {key, value, was} of values) {
    const x = find(root, CONTROLS, key); if (!x) continue; const now = original(x);
    if (isTick(x)) { if (x.disabled || x.checked === value) continue; x.checked = value; }
    else if (x.localName === 'select') { const all = [...x.options].map(o => o.value), most = all.at(-1); if (all.includes(value)) x.value = value; else if (Number(value) > Number(most)) x.value = most; else continue; }
    else { x.value = value; if (x.localName !== 'output') { if (now !== was && now && now !== value) news.push('“' + (x.closest('label')?.querySelector('span')?.textContent || x.getAttribute('aria-label') || 'It') + '” was changed to “' + now + '” in the meantime.'); continue; } }
    if (current(x) !== now) x.dispatchEvent(new Event('change', {bubbles: true}));
  }
  return news;
}
const FOCUS = CONTROLS + ',button,a[href]';
// The control the keyboard is at. A browser lets go of a button as soon as it is disabled or taken away, so the last one in <main> is remembered: it
// gets the focus back when it can be pressed again, when its dialog closes, and in the next drawing of the page.
let held = null; const nowhere = () => !document.activeElement || document.activeElement === document.body;
export const refocus = () => { if (nowhere() && held?.isConnected && !held.disabled) held.focus({preventScroll: true}); };
addEventListener('focusin', e => { if (!e.target.closest('dialog')) held = e.target.closest('main') && e.target.id !== 'main' ? e.target : null; }, true);
addEventListener('pointerdown', e => { if (!e.target.closest?.('dialog') && !held?.contains(e.target)) held = null; }, true);
new MutationObserver(all => { if (all.some(m => m.target === held && !held.disabled)) refocus(); }).observe(document, {subtree: true, attributes: true, attributeFilter: ['disabled']});
// Where the control itself is gone, as after removing something from a list, the next one of its kind takes its place; without one, the start of the page.
export function focused(root) {
  const x = nowhere() ? held : document.activeElement; if (!x || !root.contains(x) || x === root) return () => {}; const kind = x.localName + (x.classList[0] ? '.' + CSS.escape(x.classList[0]) : ''), place = [...root.querySelectorAll(kind)].indexOf(x), key = keyOf(root, FOCUS, x), at = 'selectionStart' in x ? [x.selectionStart, x.selectionEnd] : null; return () => { if (!nowhere() && !root.contains(document.activeElement)) return; const same = key && find(root, FOCUS, key), rest = same ? [] : [...root.querySelectorAll(kind)], y = same || rest[Math.min(place, rest.length - 1)] || root; y.focus({preventScroll: true}); if (!same) return; if (at && at[0] !== null) try { y.setSelectionRange(...at); } catch { /* not a text */ } }; }

// ---- something changed since the page was read ----
// The page is read again with everything typed still in it, and says so beside what was pressed. Nothing is sent until the reader presses again, so
// a new price or refund is seen first. An open form is opened again by the same button, because what it says may have changed too.
let pressed = null, rounds = 0, queue = Promise.resolve();
// What was pressed and has been done cannot be pressed again before the page shows what came of it: a second press in between would do it twice.
let spent = new WeakSet(); addEventListener('drawn', () => { spent = new WeakSet(); });
const twice = (e, x) => { const main = document.querySelector('main'); if (!spent.has(x) || !main.contains(x) || main.dataset.shown === location.hash && main.getAttribute('aria-busy') !== 'true') return false; e.preventDefault(); e.stopImmediatePropagation(); return true; };
addEventListener('click', e => { const b = e.target.closest?.('button'); if (b && !twice(e, b)) pressed = b; }, true); addEventListener('submit', e => { if (!twice(e, e.target)) pressed = e.target; }, true);
// A refusal is said beside what was pressed. It stays there while the page is drawn again for something that was pressed earlier, and goes with the first
// drawing after the next press. Where the page was drawn before the answer came, it is said at the same place of the new one.
let asked = 0; for (const kind of ['click', 'submit', 'change']) addEventListener(kind, e => { if (e.isTrusted && (kind !== 'click' || e.target.closest?.('a,button,label,input,summary'))) asked = performance.now(); }, true);
const hostOf = x => x.closest('[data-errors]') || x.closest('[data-store-id]')?.querySelector('[data-errors]') || (acts.has(x) ? x.parentElement : null);
function stand(box) {
  const place = box.where() || document.querySelector('main'), old = [...place.querySelectorAll(':scope > .alert.live')]; if (old.some(x => x.textContent === box.textContent)) return;
  for (const x of old) x.remove(); if (place.localName !== 'main') return place.append(box);
  place.prepend(box); if (box.getBoundingClientRect().top < 70) { box.remove(); toast(box.textContent); } // What was pressed is gone, and the top of the page is out of sight.
}
export function refusal(from) {
  const here = staying(), main = document.querySelector('main'), home = from && hostOf(from), own = home?.matches('[data-errors]'), key = home && main.contains(home) ? own ? keyOf(main, '[data-errors]', home) : keyOf(main, 'button', from) : null;
  const where = () => home?.isConnected ? home : key && (own ? find(main, '[data-errors]', key) : find(main, 'button', key)?.parentElement);
  return error => { if (error.gone || !here()) return; const box = alertBox(error.message); box.classList.add('live'); box.where = where; box.at = performance.now(); stand(box); if (box.isConnected) box.scrollIntoView({block: 'nearest'}); };
}
export const unread = main => { const all = [...main.querySelectorAll('.alert.live')].filter(x => x.where && x.at > asked); return () => all.forEach(stand); };
export async function reread(message, from = pressed) {
  rounds++; dispatchEvent(new Event('reread')); const main = document.querySelector('main'), form = from?.closest('dialog'), home = !form && from && main.contains(from) && hostOf(from), tell = refusal(home ? from : null);
  if (form) session.again = {form, message, typed: typed(form)};
  if (!await session.redraw()) { session.again = null; if (home) tell({message}); return; }
  if (form) {
    const opener = form.opener && find(main, 'button', form.opener);
    if (opener) { const open = new Promise(r => { session.again.open = r; }); opener.click(); await Promise.race([open, new Promise(r => setTimeout(r, 8000))]); }
    if (session.again) { session.again = null; form.remove(); toast('This can no longer be done. Something changed since the page was read; it now shows the latest.'); } return;
  }
  if (from && !home) return toast(message);
  tell({message});
}

export const money = cents => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
export const price = cents => cents % 100 ? money(cents) : '$' + (cents / 100).toLocaleString('en-US');
// Every time is shown in the account's zone, wherever the page is opened.
const ZONE = 'America/Chicago', dateF = (options, timeZone = ZONE) => new Intl.DateTimeFormat('en-US', {timeZone, ...options});
const F = {day: dateF({weekday: 'short', month: 'short', day: 'numeric'}), year: dateF({month: 'short', day: 'numeric', year: 'numeric'}), time: dateF({month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}), full: dateF({month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'}), dDay: dateF({weekday: 'short', month: 'short', day: 'numeric'}, 'UTC'), dYear: dateF({month: 'short', day: 'numeric', year: 'numeric'}, 'UTC')};
// A day of another year than the App's own says its year.
const dated = (iso, plain, zone) => { const at = new Date(iso), y = d => dayOf(d).slice(0, 4), other = session.now && (zone === 'UTC' ? at.toISOString().slice(0, 4) : y(at)) !== y(session.now); return plain.format(at) + (other ? ', ' + (zone === 'UTC' ? at.toISOString().slice(0, 4) : y(at)) : ''); };
export const when = {day: iso => dated(iso, F.day), year: iso => F.year.format(new Date(iso)), time: iso => session.now && dayOf(iso).slice(0, 4) !== dayOf(session.now).slice(0, 4) ? F.full.format(new Date(iso)) : F.time.format(new Date(iso)), full: iso => F.full.format(new Date(iso)) + ' CT', date: d => dated(d + 'T00:00:00Z', F.dDay, 'UTC'), dateYear: d => F.dYear.format(new Date(d + 'T00:00:00Z')), last: iso => dated(Date.parse(iso) - 1000, F.day)};
const iso = dateF({year: 'numeric', month: '2-digit', day: '2-digit'});
export const dayOf = at => { const p = Object.fromEntries(iso.formatToParts(new Date(at)).map(x => [x.type, x.value])); return p.year + '-' + p.month + '-' + p.day; };
export const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
export const count = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
export const options = x => [x.color, x.size && 'Size ' + x.size].filter(Boolean).join(' · ');

export const go = path => { const to = '#/' + path; if (location.hash === to) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = to; };
export const link = (path, attributes, ...children) => el('a', {href: '#/' + path, ...attributes}, ...children);
export const path = (base, query) => { const q = Object.entries(query).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false).map(([k, v]) => k + '=' + encodeURIComponent(v)); return base + (q.length ? '?' + q.join('&') : ''); };
export const pic = (file, alt = '', attributes = {}) => el('img', {src: '/pics/' + file, alt, loading: 'lazy', decoding: 'async', ...attributes});

const NS = 'http://www.w3.org/2000/svg', ICONS = {
  search: 'M10.5 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500 20 20', home: 'M4 11 12 4l8 7v8.500a.5.5 0 0 1-.5.5H15v-6H9v6H4.500a.5.5 0 0 1-.5-.5z', bag: 'M6 8h12l1 12H5zM9 8V7a3 3 0 0 1 6 0v1', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', heart: 'M12 20s-7.500-4.700-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.300-7.500 10-7.500 10z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6', bell: 'M6 16.500V11a6 6 0 1 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4', check: 'M5 12.500l4.500 4.500L19 7.500', truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-7zM7 18.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM17.500 18.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z', back: 'M14.500 5l-7 7 7 7', back2: 'M4 10h10a5 5 0 0 1 0 10H9M4 10l4-4M4 10l4 4', star: 'M12 4l2.500 5.200 5.600.7-4.100 3.900 1 5.600-5-2.700-5 2.700 1-5.600L3.900 9.900l5.600-.7z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', tag: 'M4 4h8l8 8-8 8-8-8zM8.500 8.500h.01', alert: 'M12 4l9 16H3zM12 10v4.500M12 17.300h.01', pin: 'M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', filter: 'M4 8h9M19 8h1M4 16h1M11 16h9M16 5.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM8 13.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z', down: 'M7 10l5 5 5-5', next: 'M9.500 5l7 7-7 7', trash: 'M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 11v5M13.500 11v5', close: 'M6 6l12 12M18 6L6 18', chat: 'M4 5h16v11H10l-4 4v-4H4z', menu: 'M4 7h16M4 12h16M4 17h16', store: 'M4 9l1.500-5h13L20 9v1.500a2.600 2.600 0 0 1-5.300 0 2.600 2.600 0 0 1-5.300 0 2.600 2.600 0 0 1-5.300 0zM5.500 13.500V20h13v-6.500'};
export function icon(name, filled = false) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon' + (filled ? ' filled' : '')); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', ICONS[name]); s.append(p); return s; }
// The average of the ratings with their number, or that of the written reviews where nobody only gave stars. `words` spells out which.
export function stars(x, words) {
  if (x.rating === null) return el('span', {class: 'stars none'}, 'No ratings yet');
  const n = x.rating_count || x.review_count, by = votes(x); return el('span', {class: 'stars', 'aria-label': x.rating + ' out of 5, ' + by}, icon('star', true), x.rating.toFixed(1), el('span', {class: 'soft'}, '(' + (words ? by : n.toLocaleString('en-US')) + ')'));
}

// ---- messages ----
let toastTimer; export function toast(text, action) { document.querySelector('.toast')?.remove(); const t = el('div', {class: 'toast', role: 'status'}, el('span', {}, text), action); document.body.append(t); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 6000); }
export function alertBox(text, action) { return el('div', {class: 'alert', role: 'alert'}, icon('alert'), el('div', {}, text), action); }
// A button that runs a write: it cannot be pressed twice, and a refusal is shown in words next to it.
const acts = new WeakSet();
export function act(label, run, attributes = {}) {
  const b = el('button', {type: 'button', class: 'button', ...attributes}, label); acts.add(b);
  b.addEventListener('click', async () => { if (b.disabled) return; b.disabled = true; const tell = refusal(b), host = b.closest('[data-errors]') || b.parentElement; host.querySelector(':scope > .alert.live')?.remove(); try { await run(); } catch (e) { tell(e); } finally { b.disabled = false; } }); return b;
}
export const refresh = () => dispatchEvent(new HashChangeEvent('hashchange'));
export function dialog(title, body, run, label = 'Save', danger = false) {
  const again = session.again, main = document.querySelector('main'), d = el('dialog', {'aria-label': title}), form = el('form', {'data-errors': true}), submit = el('button', {type: 'submit', class: 'button primary' + (danger ? ' danger' : '')}, label), close = () => { d.close(); d.remove(); refocus(); };
  form.append(el('div', {class: 'dialog-head'}, el('h2', {}, title), el('button', {type: 'button', class: 'round', 'aria-label': 'Close', onclick: close}, icon('close'))), body, el('div', {class: 'dialog-foot'}, el('button', {type: 'button', class: 'button', onclick: close}, 'Cancel'), submit));
  form.addEventListener('submit', async e => { e.preventDefault(); submit.disabled = true; d.sending = typed(form).map(({form, ...v}) => v); form.querySelector('.alert.live')?.remove(); try { await run(new FormData(form)); close(); } catch (error) { const box = alertBox(error.message); box.classList.add('live'); form.insertBefore(box, form.lastChild); if (!d.isConnected && !error.gone && error.code !== 'stale_version') toast(error.lost ? 'The App could not be reached, so it is not sure that this was done. Please look at it again.' : 'It was not done: ' + error.message); if (!d.isConnected && !error.done && d.sending.length) session.drafts.set(d.draft, {values: d.sending}); } finally { submit.disabled = false; } });
  d.append(form); d.addEventListener('cancel', e => { e.preventDefault(); close(); }); d.opener = pressed && main.contains(pressed) ? keyOf(main, 'button', pressed) : null; document.body.append(d);
  // Left by Back or a link, not by Cancel: what was typed is there when the form is opened again.
  d.draft = 'dialog|' + base(location.hash) + '|' + (d.opener || title); d.typed = () => submit.disabled ? [] : typed(form); // What is being sent is kept only if it does not arrive.
  d.sending = []; const kept = !again && session.drafts.get(d.draft); session.drafts.delete(d.draft); if (kept) retype(d, kept.values);
  if (again) { session.again = null; const news = retype(d, again.typed), box = alertBox([again.message, ...news].join(' ')); box.classList.add('live'); form.insertBefore(box, form.lastChild); again.form.remove(); again.open?.(); }
  d.showModal(); if (!d.contains(document.activeElement) || document.activeElement.matches('.round')) (form.querySelector('.fields input:not([type=radio],[type=checkbox]),.fields textarea') || document.activeElement).focus(); return d;
}
// A panel from the side of the window, as long as the window. It closes on Escape, the cross or a press beside it.
export function drawer(title, side, ...body) {
  const d = el('dialog', {class: 'drawer at-' + side, 'aria-label': title}, el('button', {type: 'button', class: 'round', 'aria-label': 'Close', onclick: () => d.close()}, icon('close')), body);
  d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.addEventListener('close', () => { d.remove(); refocus(); }); document.body.append(d); d.showModal(); return d;
}
export const field = (label, input, hint) => el('label', {class: 'field'}, el('span', {}, label), input, hint && el('small', {}, hint));
export const empty = (title, text, ...actions) => el('div', {class: 'empty'}, el('h2', {}, title), el('p', {}, text), el('div', {class: 'actions'}, actions));
export const head = (title, ...rest) => el('div', {class: 'page-head'}, el('h1', {}, title), ...rest);
export const crumb = (to, label) => link(to, {class: 'crumb'}, icon('back'), label);
// A long list: one small page first, and "Show more" asks for the next rows only. The address keeps how many are shown (`param`), so a
// reload or Back shows as many. If something changed in between, the list is read again as a whole: no row is missed or shown twice.
export async function pages({q, at, load, key, id, size, param = 'show', total = 'total'}) {
  const want = Math.max(size, Math.min(Number(q[param]) || 0, 1000)), rows = new Map(), add = r => r[key].filter(x => !rows.has(x[id]) && rows.set(x[id], x)), first = await load({limit: Math.min(100, want)}); add(first);
  while (rows.size < Math.min(want, first[total]) && add(await load({limit: Math.min(100, want - rows.size), offset: rows.size})).length);
  return {first, rows: [...rows.values()], more: (box, draw) => {
    if (rows.size >= first[total]) return null;
    const say = el('p', {class: 'soft'}, rows.size + ' of ' + first[total]), foot = el('div', {class: 'more'}, say, act('Show more', async () => {
      const from = location.hash;      const r = await load({limit: size, offset: rows.size}); if (location.hash !== from) return; const here = '#/' + at({...q, [param]: rows.size + size}); history.replaceState(history.state, '', here); if (older(first.version, r.version)) return refresh();
      const nodes = add(r).map(draw); box.append(...nodes); document.querySelector('main').dataset.shown = here; grown(); say.textContent = rows.size + ' of ' + first[total]; if (rows.size >= first[total]) foot.remove(); nodes[0]?.querySelector('a')?.focus({preventScroll: true});
    })); return foot;
  }};
}

// ---- products ----
export async function toggleSave(p) { const saved = !p.saved; await write('saved.set', {id: p.product_id, saved}); toast(saved ? 'Saved' : 'Removed from saved', saved ? link('saved', {}, 'See saved') : null); return saved; }
// The same product can stand on a page more than once; all its hearts show the same.
const heartOf = (heart, saved) => { const title = heart.dataset.title; heart.classList.toggle('on', saved); heart.setAttribute('aria-pressed', String(saved)); heart.setAttribute('aria-label', (saved ? 'Remove from saved: ' : 'Save: ') + title); heart.replaceChildren(icon('heart', saved)); };
export function productCard(p, note) {
  const heart = el('button', {type: 'button', class: 'heart', 'data-title': p.title, 'data-opens': 'heart'}); heartOf(heart, p.saved);
  if (can('saved.set')) heart.addEventListener('click', async e => { e.preventDefault(); const all = () => [...document.querySelectorAll('.product[data-product-id="' + CSS.escape(p.product_id) + '"] > .heart')], busy = all();
    for (const x of busy) x.disabled = true;
    try { const saved = await toggleSave({...p, saved: heart.getAttribute('aria-pressed') === 'true'}); for (const x of all()) heartOf(x, saved); if (document.querySelector('main').dataset.route === 'saved') { if (!saved) taking(); refresh(); } } catch (error) { toast(error.message); } finally { for (const x of busy) x.disabled = false; }
  }); else heart.hidden = true;
  const range = p.price_from_cents !== p.price_to_cents, asked = p.asked_cents ?? null; // A search by price shows the price that fits, not the lowest of all options.
  return el('article', {class: 'product', 'data-product-id': p.product_id}, link('product/' + p.product_id, {class: 'product-link'}, el('div', {class: 'tile'}, pic(p.picture, ''), p.sale_percent && el('span', {class: 'badge sale'}, p.sale_percent + '% off'), !p.in_stock && el('span', {class: 'badge out'}, 'Sold out')),
    el('p', {class: 'by'}, p.store_name), el('h3', {title: p.title}, p.title), el('p', {class: 'price'}, el('strong', {class: p.sale_percent ? 'cut' : ''}, (asked !== null ? '' : range ? 'From ' : '') + price(asked ?? p.price_from_cents)), p.sale_percent && (asked === null || asked === p.price_from_cents) && el('s', {}, price(p.regular_from_cents)), gauge(p.rating), stars(p)), note && el('p', {class: 'card-note'}, note)), heart);
}
// Five stars filled as far as the rating goes; the number stands beside it.
export const gauge = rating => { if (rating === null) return null; const five = c => el('span', {class: c}, [1, 2, 3, 4, 5].map(() => icon('star', true))), on = five('on'); on.style.width = rating * 20 + '%'; return el('span', {class: 'gauge', 'aria-hidden': 'true'}, five('off'), on); };
// Stores have no logo: a round mark with initials, in a dark color made from the name.
export const shade = name => 'hsl(' + [...name].reduce((n, x) => (n * 31 + x.charCodeAt(0)) % 360, 11) + ' 40% 25%)';
export const mark = name => { const m = el('span', {class: 'store-mark', 'aria-hidden': 'true'}, name.split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).slice(0, 2).map(w => w[0]).join('')); m.style.background = shade(name); return m; };
export const grid = (rows, note) => el('div', {class: 'grid'}, rows.map(p => productCard(p, note && note(p))));
export const shelf = (title, rows, more) => rows.length ? el('section', {class: 'shelf'}, el('div', {class: 'shelf-head'}, el('h2', {}, more ? link(more.getAttribute('href').slice(2), {title: more.textContent}, title, icon('next')) : title)), el('div', {class: 'row'}, rows)) : null;
export const STATUS = {in_transit: 'On its way', delayed: 'Delayed', out_for_delivery: 'Out for delivery', delivery_attempted: 'Delivery attempted', available_for_pickup: 'Ready to pick up', delivered: 'Delivered', returned_to_sender: 'Going back to the store', lost: 'Lost by the carrier', damaged: 'Damaged on the way'};
export const ORDER = {preparing: 'Preparing', partly_shipped: 'Partly shipped', shipped: 'On its way', partly_delivered: 'Partly delivered', problem_reported: 'Problem reported', delivered: 'Delivered', refunded: 'Refunded', cancelled: 'Cancelled'};
export function parcelLine(p) { if (p.status === 'delivered') return 'Delivered ' + when.day(p.delivered_at); if (p.problem) return STATUS[p.status]; if (p.settled) return 'Did not arrive: ' + p.settled; if (p.status === 'available_for_pickup') return STATUS[p.status] + ' in ' + p.scans[p.scans.length - 1].place; if (p.late) return 'Late: ' + (['in_transit', 'delayed'].includes(p.status) ? '' : STATUS[p.status].toLowerCase() + ', ') + 'expected ' + when.date(p.eta_date); if (p.status === 'delivery_attempted') return STATUS[p.status]; return STATUS[p.status] + ', expected ' + when.date(p.eta_date); }
export const tone = p => p.status === 'delivered' ? 'good' : p.problem || p.late || p.status === 'delayed' || p.status === 'delivery_attempted' ? 'warn' : 'move';
export function track(p) { const step = {in_transit: 2, delayed: 2, out_for_delivery: 3, delivery_attempted: 3, available_for_pickup: 3, delivered: 4}[p.status] || 2, names = ['Shipped', 'In transit', 'Out for delivery', 'Delivered']; return el('div', {class: 'track ' + tone(p), role: 'img', 'aria-label': STATUS[p.status]}, names.map((n, i) => el('span', {class: i < step ? 'on' : '', title: n}))); }
export const orderOf = new Map(); // which order a parcel belongs to, so that its page needs no search
export function parcelCard(p) { orderOf.set(p.parcel_id, p.order_id); return link('parcel/' + p.parcel_id, {class: 'parcel-card', 'data-parcel-id': p.parcel_id}, el('div', {class: 'stack'}, p.items.slice(0, 2).map(i => pic(i.picture, ''))), el('div', {}, el('p', {class: 'parcel-line ' + tone(p)}, parcelLine(p)), el('h3', {}, p.items[0].title + (p.items.length > 1 ? ' + ' + (p.items.length - 1) + ' more' : '')), el('p', {class: 'soft'}, p.store_name + ' · for ' + p.recipient.split(' ')[0]), track(p))); }
export const TERMS = {label: r => r.label === 'free' ? 'free return label' : r.label === 'flat_fee' ? money(r.label_fee_cents) + ' taken off for the label' : 'you pay the carrier', returns: r => r.window_days === 0 ? 'No returns' : count(r.window_days, 'day') + ', ' + TERMS.label(r)};
export function returnWords(r, categories = {}) {
  if (r.window_days === 0) return ['This store does not take returns. Problems with an item can still be reported.'];
  return [count(r.window_days, 'day') + ' from delivery: ' + TERMS.label(r) + '.', r.restocking_percent ? r.restocking_percent + '% restocking fee.' : null, r.refund_to === 'store_credit' ? 'Refunds are store credit, not money.' : 'Refunds go back to how you paid.', r.final_sale.on_sale ? 'Items bought on sale are final.' : null, r.final_sale.categories.length ? r.final_sale.categories.map(c => categories[c] || c.replace(/-/g, ' ')).join(' and ').replace(/^./, x => x.toUpperCase()) + ' cannot come back.' : null,
    r.holiday ? 'Orders from ' + when.date(r.holiday.placed_from) + ' to ' + when.date(r.holiday.placed_to) + ' can come back until ' + when.dateYear(r.holiday.return_until) + '.' : null].filter(Boolean);
}
