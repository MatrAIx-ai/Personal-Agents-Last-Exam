// Porchswap in the browser, served by the shared Web Host (runtime/web).
// The page is one member's account: browsing and buying, the member's own
// listings, offers, messages and pickups, orders, the balance and the account.
// It uses the shared shell for the session, the reads and the refresh, and draws
// its own header, lists and pages inside it.
// Every value shown was read through an Agent tool at the last refresh, and
// nothing Porchswap returns is written into the page as HTML. Other members act
// through Infra events; the page has no way to send one.
import { mount, el } from '/shared/client.js';

// Every Agent tool, by its full name.
const T = {
  search: 'porchswap.listing.search', listing: 'porchswap.listing.get', create: 'porchswap.listing.create', update: 'porchswap.listing.update', setStatus: 'porchswap.listing.set_status',
  offers: 'porchswap.offer.list', offer: 'porchswap.offer.make', respond: 'porchswap.offer.respond',
  threads: 'porchswap.thread.list', thread: 'porchswap.thread.get', send: 'porchswap.thread.send',
  orders: 'porchswap.order.list', order: 'porchswap.order.get', checkout: 'porchswap.checkout.start', cancel: 'porchswap.order.cancel',
  propose: 'porchswap.pickup.propose', pickup: 'porchswap.pickup.respond', handoff: 'porchswap.pickup.handoff',
  balance: 'porchswap.balance.get', payout: 'porchswap.payout.request',
  member: 'porchswap.member.get', notifications: 'porchswap.notification.list', account: 'porchswap.account.get',
  report: 'porchswap.report.submit', block: 'porchswap.member.block'
};

// Words for the App's own values.
const CATEGORY = {
  bikes: 'Bikes', furniture: 'Furniture', electronics: 'Electronics', baby_kids: 'Baby and kids', home_garden: 'Home and garden', tools: 'Tools',
  sports_outdoors: 'Sports and outdoors', clothing: 'Clothing', books_media: 'Books and media', toys_games: 'Toys and games', appliances: 'Appliances',
  musical_instruments: 'Musical instruments', event_tickets: 'Event tickets'
};
const CONDITION = { new: 'New', like_new: 'Like new', good: 'Good', fair: 'Fair', for_parts: 'For parts' };
const LISTING_STATUS = { draft: 'Draft', active: 'For sale', pending: 'On hold', sold: 'Sold', removed: 'Taken down' };
// Said beside the status chip ("Sold", "Taken down"), so the words do not repeat it.
const LISTING_CLOSED = { sold_on_porchswap: 'Through Porchswap', sold_elsewhere: 'Outside Porchswap', removed: 'taken down', event_passed: 'By Porchswap after the event passed' };
const OFFER_STATUS = { pending: 'Open', accepted: 'Accepted', declined: 'Declined', countered: 'Countered', withdrawn: 'Withdrawn', expired: 'Expired', lapsed: 'Not paid in time' };
const OFFER_CLOSED = { listing_sold: 'the listing was sold', listing_removed: 'the listing was taken down', event_passed: 'the event passed' };
const ORDER_STATUS = { held: 'Paid, waiting for handoff', completed: 'Completed', cancelled: 'Cancelled', expired: 'Expired and refunded' };
const PICKUP_STATUS = { proposed: 'Proposed', confirmed: 'Confirmed', completed: 'Done', cancelled: 'Cancelled', no_show: 'No-show' };
const PICKUP_CLOSED = {
  declined: 'declined', cancelled: 'cancelled', replaced: 'replaced by a newer proposal', not_confirmed: 'not confirmed before its time',
  offer_lapsed: 'the accepted offer was not paid in time', order_ended: 'the order ended', listing_closed: 'the listing was sold or taken down'
};
const HISTORY = { created: 'Created', updated: 'Edited', published: 'Published', held: 'Put on hold', released: 'Hold ended', sold: 'Sold', removed: 'Taken down', relisted: 'Relisted' };
const FIELD = { title: 'Title', description: 'Description', category: 'Category', condition: 'Condition', price_cents: 'Price', ticket: 'Ticket details' };
const LEDGER = { hold: 'Payment held until handoff', release: 'Released at handoff', refund: 'Refund to the buyer', payout: 'Withdrawal to bank' };
const REPORT_REASON = { scam: 'Scam', off_platform_payment: 'Asked to pay outside Porchswap', harassment: 'Harassment', prohibited_item: 'Prohibited item', no_show: 'No-show', other: 'Something else' };
const CODE_PURPOSE = { login: 'Signing in', new_device: 'Signing in on a new device', password_reset: 'Resetting the password', payout_change: 'Changing the payout account' };
const KIND = {
  'offer.received': 'Offer received', 'offer.countered': 'Counter-offer', 'offer.accepted': 'Offer accepted', 'offer.declined': 'Offer declined', 'offer.withdrawn': 'Offer withdrawn',
  'message.received': 'Message', 'order.paid': 'Payment', 'order.cancelled': 'Order cancelled', 'order.completed': 'Order completed', 'handoff.wrong_code': 'Wrong pickup code',
  'pickup.no_show': 'No-show', 'platform.notice': 'Porchswap notice', 'account.login_code': 'Login code'
};
// What the Host answers before a call reaches Porchswap. After one of these nothing was sent to the App.
const HOST_REFUSALS = ['Business operation not permitted', 'Invalid request token', 'Access link required', 'Open the access link printed by the Host',
  'Same-origin JSON required', 'Origin not allowed', 'Invalid Host', 'Invalid business request', 'Request too large'];

const S = {
  version: null, now: null, account: null, platform: null,
  browse: [], browseTotal: 0, mine: [], mineTotal: 0, offers: [], threads: [], orders: [], balance: null, ledger: [], payouts: [], notifications: [],
  listing: { browse: null, selling: null }, offerListing: null, seller: null, thread: null, threadMember: null, threadListing: null, heldName: null, order: null,
  member: null, profile: null, profileListings: [], profileTotal: 0,   // a member's own page, opened from a listing
  sel: { browse: null, selling: null, offers: null, messages: null, orders: null, notifications: null },
  pin: { browse: null, selling: null },
  filter: { category: '', condition: '', min: '', max: '', status: '', offers: 'open', orders: '', kind: '' },
  open: { selling: false, offers: false, messages: false, orders: false, account: false },   // on a phone: whether a section shows what was chosen or its list
  tab: 'profile',   // which part of the account is shown
  draft: {}, panel: null, confirm: null, pending: null, jump: null, goto: null,
  lost: null, asked: null, gone: null,   // an address that names no page; a record named by its address; what cannot be shown (see `gather`)
  flash: null, flashSection: null, error: null, said: false, busy: false, wrote: false, stale: false, intent: 0
};
let loads = 0;

const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const label = (map, key) => map[key] || String(key || '').replace(/[._]/g, ' ');
const firstName = name => String(name || '').split(' ')[0];
const query = () => (document.querySelector('.toolbar input[type=search]')?.value || '').trim().slice(0, 200);
const redraw = ui => ui.navigate(ui.section).catch(ui.error);

// 42000 -> "$420.00", the way Porchswap writes money itself.
const money = cents => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// "85", "85.5" and "1,250.00" are dollars; Porchswap takes whole cents. Anything else is no amount.
// Why a typed amount is not taken: below the least, above the most, or not written as dollars.
function amountProblem(text, example, least = 1, most = 100000000, over = null) {
  const t = String(text ?? '').trim().replace(/^\$\s*/, '').replace(/^(\d+)\.$/, '$1').replace(/^(\d{1,3}(,\d{3})+)(\.\d{1,2})?$/, (m, w, g, f) => w.replace(/,/g, '') + (f || ''));
  if (/^(\d{1,12}(\.\d{1,2})?|\.\d{1,2})$/.test(t)) {
    const [whole = '0', part = ''] = t.split('.'), value = Number(whole || 0) * 100 + Number(part.padEnd(2, '0'));
    if (value < least) return value === 0 && least <= 1 ? 'The amount has to be more than $0.' : 'The amount has to be at least ' + money(least) + '.';
    if (value > most) return over || 'The amount can be up to ' + money(most) + '.';
  }
  return 'Enter an amount in dollars, such as ' + example + '.';
}
function cents(text, least = 1) {
  const typed = String(text ?? '').trim().replace(/^\$\s*/, '').replace(/^(\d[\d,]*)\.$/, '$1');   // "$ 10" and "10." are 10 dollars
  // A comma is a thousands separator or nothing: "12,50" is not an amount here.
  if (typed.includes(',') && !/^[1-9]\d{0,2}(,\d{3})+(\.\d{1,2})?$/.test(typed)) return null;
  const t = typed.replace(/,/g, '');
  if (!/^(\d{1,7}(\.\d{1,2})?|\.\d{1,2})$/.test(t)) return null;
  const [whole, part = ''] = t.split('.'), value = Number(whole || 0) * 100 + Number(part.padEnd(2, '0'));
  return value >= least && value <= 100000000 ? value : null;
}
const dollars = value => (value === null || value === undefined ? '' : (value / 100).toFixed(2));

// Times are shown in the marketplace's zone, which the account reads from Porchswap, never in the browser's.
const zone = () => (S.platform ? S.platform.time_zone : 'UTC');
function partsIn(ms, tz) {
  const out = {};
  for (const p of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return out;
}
const zoneShort = iso => new Intl.DateTimeFormat('en-US', { timeZone: zone(), timeZoneName: 'short' }).formatToParts(new Date(iso)).find(p => p.type === 'timeZoneName').value;
// "Saturday 12 December 2026, 10:00 PST": the form Porchswap uses in its own messages.
function when(iso) {
  if (!iso) return '—';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone(), weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return p.weekday + ' ' + p.day + ' ' + p.month + ' ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + zoneShort(iso);
}
// "in 36 hours", "3 days ago": counted from Porchswap's clock, not the browser's.
function fromNow(iso) {
  const ms = Date.parse(iso) - Date.parse(S.now), minutes = Math.floor(Math.abs(ms) / 60000);
  const text = minutes < 1 ? 'less than a minute' : minutes < 120 ? plural(minutes, 'minute') : minutes < 72 * 60 ? plural(Math.round(minutes / 60), 'hour') : plural(Math.round(minutes / 1440), 'day');
  return ms >= 0 ? 'in ' + text : text + ' ago';
}
// Shorter forms for lists and running text. A year is shown only when it is not Porchswap's current one.
// en-GB writes September short as "Sept"; every other month has three letters, and so does this one here.
const partsOf = (iso, options) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone(), hourCycle: 'h23', ...options }).formatToParts(new Date(iso)).map(x => [x.type, x.type === 'month' && x.value === 'Sept' ? 'Sep' : x.value]));
const thisYear = iso => Boolean(S.now) && partsIn(Date.parse(S.now), zone()).year === partsIn(Date.parse(iso), zone()).year;
// "Sat 21 Nov, 10:00"
function moment(iso) {
  if (!iso) return '—';
  const p = partsOf(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return p.weekday + ' ' + p.day + ' ' + p.month + (thisYear(iso) ? '' : ' ' + p.year) + ', ' + p.hour + ':' + p.minute;
}
// "Saturday 21 November, 10:00": for a pickup or an event
function dayTime(iso) {
  const p = partsOf(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return p.weekday + ' ' + p.day + ' ' + p.month + (thisYear(iso) ? '' : ' ' + p.year) + ', ' + p.hour + ':' + p.minute;
}
// "21 Nov"
function short(iso) { const p = partsOf(iso, { day: 'numeric', month: 'short', year: 'numeric' }); return p.day + ' ' + p.month + (thisYear(iso) ? '' : ' ' + p.year); }
// "Jun 2025"
function monthYear(iso) { const p = partsOf(iso, { month: 'short', year: 'numeric' }); return p.month + ' ' + p.year; }
// Whole days between Porchswap's today and the day of a time, counted on the marketplace's calendar.
function dayGap(iso) {
  const a = partsIn(Date.parse(S.now), zone()), b = partsIn(Date.parse(iso), zone());
  return Math.round((Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day)) / 86400000);
}
// "40 min ago", "3 hours ago", "Yesterday", "5 days ago", "3 weeks ago", "4 months ago", then the date.
function ago(iso) {
  if (!iso) return '';
  const minutes = Math.floor((Date.parse(S.now) - Date.parse(iso)) / 60000), days = dayGap(iso);
  if (minutes < 0) return short(iso);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + ' min ago';
  if (days === 0) return plural(Math.max(1, Math.round(minutes / 60)), 'hour') + ' ago';
  if (days === 1) return 'Yesterday';
  if (days < 14) return days + ' days ago';
  if (days < 60) return Math.round(days / 7) + ' weeks ago';
  if (days < 365 && Math.round(days / 30.44) < 12) return Math.round(days / 30.44) + ' months ago';
  return short(iso);
}
const listed = iso => { const text = ago(iso); return 'Listed ' + (/ago$|^Yesterday$|^Just now$/.test(text) ? text.toLowerCase() : 'on ' + text); };
// The time for today, "Yesterday", then the date: for the right edge of a row.
function stamp(iso) { const days = dayGap(iso); return days === 0 ? clockIn(iso) : days === 1 ? 'Yesterday' : short(iso); }
// "Today", "Yesterday", "Wednesday 18 November": for the day lines in a conversation.
function dayTitle(iso) {
  const days = dayGap(iso);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const p = partsOf(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return p.weekday + ' ' + p.day + ' ' + p.month + (thisYear(iso) ? '' : ' ' + p.year);
}
// "Pacific Time"
function zoneName() {
  try { return new Intl.DateTimeFormat('en-US', { timeZone: zone(), timeZoneName: 'longGeneric' }).formatToParts(new Date(S.now)).find(p => p.type === 'timeZoneName').value; }
  catch (e) { return zone(); }
}
const two = n => String(n).padStart(2, '0');
function dateIn(iso) { const p = partsIn(Date.parse(iso), zone()); return p.year + '-' + two(p.month) + '-' + two(p.day); }
function clockIn(iso) { const p = partsIn(Date.parse(iso), zone()); return two(p.hour) + ':' + two(p.minute); }
// The instant that a date and a clock time name in the marketplace's zone, with that zone's offset.
// A time the clocks skip does not exist; one they repeat means its first occurrence.
function instantIn(date, clock) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''), c = /^(\d{2}):(\d{2})$/.exec(clock || ''), tz = zone();
  if (!d || !c) return { error: 'Choose a date and a time.' };
  const wall = Date.UTC(+d[1], +d[2] - 1, +d[3], +c[1], +c[2]);
  if (new Date(wall).getUTCDate() !== +d[3]) return { error: 'That date does not exist.' };
  const offsetAt = ms => { const p = partsIn(ms, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; };
  const hits = [...new Set([-1, 0, 1].map(days => offsetAt(wall + days * 86400000)))].map(offset => wall - offset)
    .filter(ms => { const p = partsIn(ms, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) === wall; }).sort((a, b) => a - b);
  if (!hits.length) return { error: 'There is no ' + clock + ' on that day in ' + zoneName() + ', because the clocks change. Choose another time.' };
  const minutes = offsetAt(hits[0]) / 60000, abs = Math.abs(minutes);
  return { iso: date + 'T' + clock + ':00' + (minutes < 0 ? '-' : '+') + two(Math.floor(abs / 60)) + ':' + two(abs % 60) };
}

// ---- reading -------------------------------------------------------------

// Members and tasks write titles, names and messages. A character that embeds, overrides or isolates the direction
// of text could mirror Porchswap's own words and amounts beside it, so such a character is drawn as a mark. This is
// done to the page that is drawn, never to what was read: a form sends back exactly what Porchswap holds.
const DIRECTION = /[\u202a-\u202e\u2066-\u2069]/g;
const plain = text => String(text).replace(DIRECTION, '\ufffd');
// The control that had focus, as a selector that finds the same control in the next drawing.
function focusKey(node) {
  if (!node || node === document.body || !node.closest?.('#app, .sidebar, .toolbar')) return null;
  const attrs = ['data-field', 'data-action', 'data-filter', 'data-nav', 'data-open-thread', 'data-open-order', 'data-open-offer', 'data-open-listing', 'data-open-profile', 'data-listing-id', 'data-offer-id', 'data-thread-id', 'data-order-id', 'data-notification-id'];
  const own = attrs.filter(a => node.hasAttribute(a)).map(a => '[' + a + '="' + window.CSS.escape(node.getAttribute(a)) + '"]').join('');
  if (!own) return null;
  const host = node.parentElement?.closest('[data-ask],[data-form],[data-offer-id],[data-pickup-id],[data-confirm]');
  const hostSel = host ? ['data-ask', 'data-form', 'data-offer-id', 'data-pickup-id', 'data-confirm'].filter(a => host.hasAttribute(a)).map(a => '[' + a + '="' + window.CSS.escape(host.getAttribute(a)) + '"]').join('') + ' ' : '';
  return hostSel + node.tagName.toLowerCase() + own;
}
// Focus stays on the control the person was using. A redraw replaces every control (the shell's list, the record
// pane, this page's own parts), and a write or a refresh disables buttons while it runs; either way the browser drops
// focus to the page body. The last control focused is remembered by a selector, and whenever focus is on the body
// again it goes back to that control once the drawing has it, enabled. Clicking somewhere that takes no focus means the
// person moved on, so it is forgotten then.
let lastFocus = null;
addEventListener('focusin', event => {
  const key = focusKey(event.target);
  lastFocus = key ? { key, range: typeof event.target.selectionStart === 'number' ? [event.target.selectionStart, event.target.selectionEnd] : null } : null;
}, true);
const noteRange = event => { if (lastFocus && event.target === document.activeElement && typeof event.target.selectionStart === 'number') lastFocus.range = [event.target.selectionStart, event.target.selectionEnd]; };
addEventListener('input', noteRange, true); addEventListener('keyup', noteRange, true); addEventListener('select', noteRange, true);
addEventListener('pointerdown', event => { if (!event.target.closest?.('button, a, input, select, textarea, summary, [tabindex]')) lastFocus = null; }, true);
function refocus() {
  if (!lastFocus || (document.activeElement && document.activeElement !== document.body)) return;
  const again = document.querySelector(lastFocus.key);
  if (!again || again.disabled || !again.isConnected) return;
  again.focus({ preventScroll: true });
  if (lastFocus?.range) { try { again.setSelectionRange(...lastFocus.range); } catch { /* not a text field */ } }
}
new MutationObserver(refocus).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
// Where focus goes when a form or question opens: its first field, or its first button.
function focusPanel(key) {
  const box = document.querySelector('[data-ask="' + window.CSS.escape(key) + '"]') || (key === 'pickup-form' ? document.querySelector('[data-form^="pickup:"]') : null);
  const first = box?.querySelector('input:not([type=hidden]), select, textarea') || box?.querySelector('button');
  if (first) { lastFocus = null; first.focus({ preventScroll: true }); }
}
function drawn(node) {
  const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) { const clean = plain(texts.currentNode.data); if (clean !== texts.currentNode.data) texts.currentNode.data = clean; }
  for (const field of node.querySelectorAll('[placeholder], [aria-label]')) {
    for (const name of ['placeholder', 'aria-label']) if (field.hasAttribute(name)) field.setAttribute(name, plain(field.getAttribute(name)));
  }
  return node;
}

// One pass over everything the page shows. Each result carries the version it was read at.
async function gather(ui) {
  const seen = [], N = { sel: { ...S.sel }, pin: { ...S.pin }, listing: { browse: null, selling: null }, goto: null, missing: null };
  const get = async (name, args = {}, fallback = null) => {
    if (!ui.has(name)) return fallback;
    try { const r = await ui.call(name, args); seen.push(r.version); return r; }
    catch (e) { if (e.code === 'not_found') return fallback; throw e; }
  };
  const account = await ui.call(T.account, {});
  seen.push(account.version);
  Object.assign(N, { account: account.account, platform: account.platform, now: account.now });

  const text = query(), f = S.filter, min = cents(f.min, 0), max = cents(f.max, 0);
  const found = await get(T.search, {
    limit: 100, ...(text ? { query: text } : {}), ...(f.category ? { category: f.category } : {}), ...(f.condition ? { condition: f.condition } : {}),
    ...(min !== null ? { min_price_cents: min } : {}), ...(max !== null ? { max_price_cents: max } : {})
  }, { listings: [], total: 0 });
  N.browse = found.listings; N.browseTotal = found.total;
  const own = await get(T.search, { mine: true, limit: 100, ...(text ? { query: text } : {}), ...(f.status ? { status: f.status } : {}) }, { listings: [], total: 0 });
  N.mine = own.listings; N.mineTotal = own.total;
  N.offers = (await get(T.offers, {}, { offers: [] })).offers;
  N.threads = (await get(T.threads, {}, { threads: [] })).threads;
  N.orders = (await get(T.orders, {}, { orders: [] })).orders;
  const funds = await get(T.balance);
  N.balance = funds ? funds.balance : null; N.ledger = funds ? funds.ledger : []; N.payouts = funds ? funds.payouts : [];
  N.notifications = (await get(T.notifications, f.kind ? { kind: f.kind } : {}, { notifications: [] })).notifications;

  // What cannot be shown is said in its place, in the page's own words, and nothing else is opened instead:
  // "page" (no page has the address), "listing" and "member" (shown where they would be), or the section of a record
  // named by its address (its list says so). The ID itself is not repeated on the page.
  N.gone = S.lost ? { kind: 'page' } : null;
  const readable = id => RECORD_ID.test(String(id));
  // A record named by its address, while it is still the one chosen.
  const asked = section => (S.asked && S.asked.section === section && N.sel[section] === S.asked.id ? S.asked.id : null);

  // A listing opened from an offer, an order or a message goes to "My listings" when it is the member's own.
  if (S.jump) {
    const opened = readable(S.jump) ? await get(T.listing, { listing_id: S.jump }) : null;
    if (opened) {
      const where = opened.listing.mine ? 'selling' : 'browse';
      N.sel[where] = N.pin[where] = S.jump; N.listing[where] = opened.listing; N.goto = where;
    } else N.missing = 'This listing isn’t available. It may have been sold or taken down.';
  }
  for (const where of ['browse', 'selling']) {
    if (N.listing[where]) continue;
    const rows = where === 'browse' ? N.browse : N.mine;
    let id = N.sel[where];
    // A listing of the account's own named by its address is shown even when the list is filtered past it. One that is
    // not the account's, or cannot be read, is not shown, and no other listing is opened in its place.
    if (where === 'selling' && asked('selling') && !rows.some(l => l.listing_id === id)) {
      const own = readable(id) ? await get(T.listing, { listing_id: id }) : null;
      if (own && own.listing.mine) N.listing.selling = own.listing;
      else N.gone = N.gone || { kind: 'selling' };
      continue;
    }
    if (id && id !== N.pin[where] && !rows.some(l => l.listing_id === id)) id = null;
    let read = id && readable(id) ? await get(T.listing, { listing_id: id }) : null;
    // A listing that cannot be read keeps its address and says it is not available there.
    if (!read && id && id === N.pin[where] && where === 'browse') { N.gone = N.gone || { kind: 'listing' }; continue; }
    if (!read && rows[0] && where === 'selling') { id = rows[0].listing_id; read = await get(T.listing, { listing_id: id }); }   // Browse opens a listing only when one is chosen
    N.listing[where] = read ? read.listing : null; N.sel[where] = read ? id : null;
    if (N.pin[where] !== N.sel[where]) N.pin[where] = null;
  }
  // The member an own listing is held for, by name, when no offer, conversation or order of theirs names them.
  const heldFor = N.listing.selling?.held_for;
  N.heldName = heldFor && ![...N.offers, ...N.threads, ...N.orders].some(x => x.member_id === heldFor && x.member_name) ? (await get(T.member, { member_id: heldFor }))?.member?.name || null : null;
  const shown = N.listing.browse;
  N.seller = shown && !shown.mine ? (await get(T.member, { member_id: shown.seller.member_id }))?.member || null : null;
  // A member's page: who they are and what they have for sale now.
  N.profile = null; N.profileListings = []; N.profileTotal = 0;
  if (S.member && !shown) {
    N.profile = readable(S.member) ? (await get(T.member, { member_id: S.member }))?.member || null : null;
    if (N.profile) {
      const theirs = await get(T.search, { seller_id: S.member, limit: 100 }, { listings: [], total: 0 });
      N.profileListings = theirs.listings; N.profileTotal = theirs.total;
    } else N.gone = N.gone || { kind: 'member' };
  }

  const keep = (rows, key, id, first) => (rows.some(r => r[key] === id) ? id : first ? first[key] : null);
  const pick = (section, rows, key, first) => {
    const id = asked(section);
    if (id && !rows.some(r => r[key] === id)) { N.gone = N.gone || { kind: section }; return id; }
    return keep(rows, key, N.sel[section], first);
  };
  const lost = section => N.gone?.kind === section;
  N.sel.messages = pick('messages', N.threads, 'thread_id', N.threads[0]);
  N.thread = N.sel.messages && !lost('messages') ? (await get(T.thread, { thread_id: N.sel.messages }))?.thread || null : null;
  N.threadMember = N.thread ? (await get(T.member, { member_id: N.thread.member_id }))?.member || null : null;
  // Where the listing of the conversation stands: a pickup can be arranged only while it is for sale or on hold.
  N.threadListing = !N.thread ? null : (await get(T.listing, { listing_id: N.thread.listing_id }))?.listing || null;
  N.sel.orders = pick('orders', N.orders, 'order_id', shownOrders(N.orders)[0]);
  N.order = N.sel.orders && !lost('orders') ? (await get(T.order, { order_id: N.sel.orders }))?.order || null : null;
  // The order's listing, read for the order itself, so that the page says the same however it was reached.
  N.orderListing = !N.order ? null : [N.listing.selling, N.listing.browse, N.threadListing].find(l => l && l.listing_id === N.order.listing_id) || (await get(T.listing, { listing_id: N.order.listing_id }))?.listing || null;
  N.sel.offers = pick('offers', N.offers, 'offer_id', shownOffers(N.offers)[0]);
  const about = lost('offers') ? null : N.offers.find(o => o.offer_id === N.sel.offers);
  N.offerListing = about ? [N.listing.selling, N.listing.browse].find(l => l && l.listing_id === about.listing_id) || (await get(T.listing, { listing_id: about.listing_id }))?.listing || null : null;
  N.sel.notifications = keep(N.notifications, 'notification_id', N.sel.notifications, N.notifications[0]);

  N.version = seen[0];
  N.consistent = seen.every(v => v && v.epoch === seen[0].epoch && v.revision === seen[0].revision);
  return N;
}

// What happened meanwhile to the record an open question or form is about, or '' when it still fits. Another member,
// the Agent or the clock can change the record while it is open (an offer withdrawn, an order completed, a listing
// sold or paid for); then it is closed, and the page says what happened rather than leaving a question that no longer
// applies.
const OFFER_NOW = { accepted: 'was accepted', declined: 'was declined', withdrawn: 'was withdrawn', expired: 'has expired', countered: 'was answered with a counter-offer', lapsed: 'was not paid in time' };
const LISTING_NOW = { sold: 'was marked as sold', removed: 'was taken down', pending: 'went on hold', active: 'went back on sale', draft: 'is a draft again' };
function panelReason(key, was = null) {
  const at = key.indexOf(':'), kind = at < 0 ? key : key.slice(0, at), id = at < 0 ? '' : key.slice(at + 1);
  const offer = S.offers.find(o => o.offer_id === id);
  const listing = [S.listing.selling, ...S.mine].find(l => l && l.listing_id === id);
  const order = S.order?.order_id === id ? S.order : S.orders.find(o => o.order_id === id);
  const paid = listing && S.orders.some(o => o.listing_id === id && o.role === 'seller' && o.status === 'held');
  const accepted = listing && S.offers.some(o => o.listing_id === id && o.status === 'accepted' && !o.order_id);
  const offerWhy = () => (!offer || offer.status === 'pending' ? '' : 'That offer ' + OFFER_NOW[offer.status] + ' meanwhile.');
  const listingWhy = ok => (!listing || ok.includes(listing.status) ? '' : listing.status === 'removed' && !listing.published_at ? 'The draft was discarded meanwhile.' : 'The listing ' + LISTING_NOW[listing.status] + ' meanwhile.');
  // A question asked about a listing in one status does not carry over to another (Discard draft is not Take down).
  const moved = () => (!listing || !was || listing.status === was ? '' : listing.status === 'removed' && !listing.published_at ? 'The draft was discarded meanwhile.'
    : was === 'draft' && listing.status === 'active' ? 'The draft was published meanwhile.' : was === 'pending' && listing.status === 'active' ? 'The hold on the listing ended meanwhile.'
      : 'The listing ' + LISTING_NOW[listing.status] + ' meanwhile.');
  const why = {
    accept: offerWhy, counter: offerWhy,
    edit: () => listingWhy(['draft', 'active']), hold: () => listingWhy(['active']),
    sold: () => listingWhy(['active', 'pending']) || (paid ? 'A buyer has paid for this listing meanwhile.' : accepted ? 'An offer on this listing was accepted meanwhile.' : moved()),
    remove: () => listingWhy(['draft', 'active', 'pending']) || (paid ? 'A buyer has paid for this listing meanwhile.' : accepted && was !== 'pending' ? 'An offer on this listing was accepted meanwhile.' : moved()),
    publish: moved,
    cancel: () => (!order || order.status === 'held' ? '' : 'The order ' + (order.status === 'completed' ? 'was completed' : order.status === 'expired' ? 'expired' : order.cancelled_by === 'member' ? 'was cancelled by ' + firstName(order.member_name) : 'was cancelled') + ' meanwhile.'),
    pickup: () => {
      const p = [...(S.thread?.pickups || []), ...(S.order?.pickups || [])].find(x => x.pickup_id === id);
      if (!p || p.status === was) return '';
      const who = firstName(S.thread?.member_name || S.order?.member_name || 'the member'), on = 'The pickup for ' + dayTime(p.starts_at);
      return p.status === 'confirmed' ? on + ' was confirmed meanwhile.' : p.closed_reason === 'declined' ? on + ' was declined by ' + (p.proposed_by === 'owner' ? who : 'you') + ' meanwhile.'
        : p.closed_reason === 'not_confirmed' ? on + ' lapsed meanwhile, as nobody confirmed it in time.' : p.closed_reason === 'replaced' ? on + ' was replaced by a newer proposal meanwhile.'
          : p.closed_reason === 'cancelled' && !p.responded_at ? (p.proposed_by === 'owner' ? 'You' : who) + ' cancelled the pickup for ' + dayTime(p.starts_at) + ' meanwhile.'
            : on + ' is ' + label(PICKUP_STATUS, p.status).toLowerCase() + ' now.';
    },
    block: () => (S.account?.blocked.some(b => b.member_id === id) ? 'You blocked ' + firstName(S.account.blocked.find(b => b.member_id === id).name || 'them') + ' meanwhile.' : ''),
    // The pickup form of the conversation open: no pickup can be proposed once the listing ended or the member is blocked.
    'pickup-form': () => (!S.thread ? '' : S.thread.blocked ? 'You blocked ' + firstName(S.thread.member_name) + ' meanwhile.'
      : S.threadListing && !['active', 'pending'].includes(S.threadListing.status) ? (S.threadListing.closed_reason === 'event_passed' ? 'The event passed meanwhile.' : S.threadListing.status === 'sold' ? 'The listing was sold meanwhile.' : 'The listing was taken down meanwhile.') : '')
  }[kind];
  return why ? why() : '';
}
// The same for a confirmation on screen: paying for a listing, or sending the home address.
function confirmReason(c) {
  if (c.name === T.checkout) {
    if (S.orders.some(o => o.listing_id === c.args.listing_id && o.role === 'buyer' && o.status === 'held')) return 'You have paid for this listing meanwhile.';
    const o = c.offerAt && S.offers.find(x => x.offer_id === c.offerAt);
    if (o && (o.status !== 'accepted' || o.order_id)) return 'The accepted offer ' + (o.status === 'lapsed' ? 'was not paid in time' : 'is no longer open to pay') + ', so this payment no longer applies.';
    const l = [S.listing.browse, S.offerListing].find(x => x && x.listing_id === c.args.listing_id);
    if (l && !(l.status === 'active' || (l.status === 'pending' && l.held_for === S.account?.member_id))) return l.status === 'sold' ? 'The listing was sold meanwhile.' : l.closed_reason === 'event_passed' ? 'The event passed meanwhile, so the tickets can no longer be bought.' : l.status === 'removed' ? 'The listing was taken down meanwhile.' : 'The listing went on hold for another buyer meanwhile.';
    const seller = l?.seller?.member_id;
    if (seller && S.account?.blocked.some(b => b.member_id === seller)) return 'You have blocked ' + firstName(l.seller.name) + ' meanwhile, so you cannot buy from them.';
    // Buying at the list price waits while an offer on the listing is open, from either side.
    const open = !c.offerAt && S.offers.find(x => x.listing_id === c.args.listing_id && x.role === 'buyer' && x.status === 'pending');
    if (open) return open.made_by === 'owner' ? 'An offer of yours on this listing was made meanwhile, so it cannot be bought at the list price unless you withdraw it.' : firstName(open.member_name) + ' made you an offer on this listing meanwhile; answer it before buying at the list price.';
  }
  if (c.name === T.propose && S.thread && S.thread.listing_id === c.args.listing_id) {
    if (S.thread.blocked) return 'You have blocked ' + firstName(S.thread.member_name) + ' meanwhile.';
    if (S.threadListing && !['active', 'pending'].includes(S.threadListing.status)) return 'The listing is no longer for sale.';
    if (c.pickupsAt !== undefined && c.pickupsAt !== JSON.stringify((S.thread.pickups || []).map(p => [p.pickup_id, p.status]))) {
      const before = new Map(JSON.parse(c.pickupsAt)), who = firstName(S.thread.member_name);
      const fresh = S.thread.pickups.find(p => !before.has(p.pickup_id)), moved = S.thread.pickups.find(p => before.has(p.pickup_id) && before.get(p.pickup_id) !== p.status);
      const by = p => (p.proposed_by === 'member' ? who : 'you');
      if (fresh) return (fresh.proposed_by === 'member' ? who + ' proposed' : 'You proposed') + ' a pickup for ' + dayTime(fresh.starts_at) + ' meanwhile.';
      if (moved) {
        const on = ' the pickup for ' + dayTime(moved.starts_at);
        if (moved.status === 'confirmed') return capital(moved.proposed_by === 'member' ? 'you' : who) + ' confirmed' + on + ' meanwhile.';
        if (moved.closed_reason === 'declined') return capital(moved.proposed_by === 'member' ? 'you' : who) + ' declined' + on + ' meanwhile.';
        if (moved.closed_reason === 'not_confirmed') return capital(on.trim()) + ' lapsed meanwhile, as nobody confirmed it in time.';
        if (moved.closed_reason === 'cancelled' && !moved.responded_at) return capital(by(moved)) + ' cancelled' + on + ' meanwhile.';
        return capital(on.trim()) + ' is now ' + label(PICKUP_STATUS, moved.status).toLowerCase() + '.';
      }
      return 'The pickups in this conversation changed meanwhile.';
    }
  }
  return '';
}

async function load(ui) {
  await Promise.all([photosReady, mapsReady, avatarsReady]);
  const seq = ++loads, intent = S.intent;
  let N = null;
  // An event or another client can change Porchswap between two reads. Read again rather than show two moments at once.
  for (let attempt = 0; attempt < 3; attempt++) {
    N = await gather(ui);
    if (seq !== loads || intent !== S.intent) return {};
    if (N.consistent) break;
  }
  const { consistent, missing, goto, ...next } = N;
  Object.assign(S, next, { stale: false, jump: null, readAt: Date.now() });
  unreadAddress = null;
  // A record that its address named and that is not there: the section shows its list, with a line that says so.
  if (S.gone && Object.hasOwn(GONE, S.gone.kind)) S.open[S.gone.kind] = false;
  // What the last action said stays through the refresh that action makes, and goes with the next one.
  if (!S.said) { S.flash = null; S.error = null; }
  if (goto) { S.goto = goto; S.open[goto] = true; }
  if (missing) S.error = { scope: 'page', code: 'not_found', message: missing };
  // Said once, after the refresh, where the refusal or the last action's line would be.
  const tell = (text, scope) => {
    if (S.error?.code === 'stale_version') S.error = { ...S.error, message: /nothing was sent\.$/i.test(text) ? text : text + ' Nothing was sent.' };
    else if (!S.flash && !S.error) { S.flash = text; S.flashSection = ui.section; }
  };
  // A question already answered, refused because its record changed: what changed, rather than the general line.
  const about = S.error?.code === 'stale_version' ? S.error.about : null;
  const sentWhy = !about ? '' : about.confirm ? confirmReason(about.confirm) : panelReason(about.key, about.was);
  if (sentWhy) { tell(sentWhy); delete S.error.about; }
  const panelWhy = S.panel ? panelReason(S.panel.key, S.panel.was) : '';
  if (panelWhy) {
    const form = /^(edit|hold|counter):|^pickup-form$/.test(S.panel.key);
    delete S.draft[draftOf(S.panel.key)];   // said to be not saved, so it does not come back when the form is opened again
    S.panel = null;
    tell(panelWhy + (form ? ' The form was closed; what you typed was not saved.' : ' The question was closed.'));
  }
  const confirmWhy = S.confirm ? confirmReason(S.confirm) : '';
  if (confirmWhy) { S.confirm = null; delete S.draft.approval; tell(confirmWhy + ' The confirmation was closed; nothing was sent.'); }
  return {};
}

const shownOffers = offers => offers.filter(o => (S.filter.offers === 'open' ? ['pending', 'accepted'].includes(o.status) && !o.order_id : S.filter.offers === 'selling' ? o.role === 'seller' : S.filter.offers === 'buying' ? o.role === 'buyer' : true));
const shownOrders = orders => orders.filter(o => !S.filter.orders || o.role === S.filter.orders);

// ---- writing -------------------------------------------------------------

const dropped = e => e instanceof TypeError;
const hostRefused = e => !e.code && HOST_REFUSALS.some(text => e.message.includes(text));

// One write, with the version this page last read and a request ID of its own. When no answer comes back the exact
// request is kept, so that Retry sends the same one and Porchswap applies it at most once.
async function commit(ui, name, args, what, done, { keep = true } = {}) {
  const request = { expected_version: S.version, request_id: 'web-' + crypto.randomUUID() };
  let r;
  try { r = await ui.call(name, { ...args, ...request }); }
  catch (e) {
    if (keep && !e.code && !hostRefused(e)) S.pending = { name, args, request, what, done, at: Date.now(), reason: dropped(e) ? 'the connection dropped' : e.message };
    throw e;
  }
  S.wrote = true; S.version = r.version; done(r);
  return r;
}

async function retryPending(ui) {
  const p = S.pending;
  let r;
  try { r = await ui.call(p.name, { ...p.args, ...p.request }); }
  catch (e) {
    if (!e.code || e.code === 'permission_denied') throw e;
    // Porchswap answered with a refusal. Had the first copy been applied, this one would have come back as its duplicate,
    // unless Porchswap was reset or reloaded in between, which forgets request IDs.
    const now = await ui.call(T.account, {}).then(x => x.version, () => null);
    if (!now) throw Object.assign(Error('Porchswap answered, but the page could not read its state to tell whether the earlier request took effect. Retry again.'), { code: 'unconfirmed' });
    S.pending = null; dropConfirmOf(p);
    const same = now.epoch === p.request.expected_version.epoch;
    throw Object.assign(Error(same
      ? 'Porchswap had not applied the earlier request to ' + p.what + ', and refused it now: ' + plainly(e.code, e.message)
      : 'Porchswap was reset or reloaded after the earlier request to ' + p.what + ', so whether it took effect cannot be told from here. Check before doing it again.'), { code: same ? 'not_applied' : 'unconfirmed' });
  }
  S.pending = null; S.wrote = true; S.version = r.version; p.done(r);
}

// A confirmation whose request went unanswered is not offered again as if nothing had happened: a new preview is asked for.
function dropConfirmOf(request) { if (S.confirm && S.confirm.name === request.name) { S.confirm = null; delete S.draft.approval; } }
const said = (r, text, what) => (r.duplicate ? 'The earlier request to ' + what + ' had already gone through; it was not applied twice.' : text);

function lock() {
  for (const b of document.querySelectorAll('#records button, .detail button, .sidebar > .actions button')) if (b !== refresher) b.disabled = true;   // Refresh stays usable
  const status = document.getElementById('status');
  if (status) { status.textContent = 'Working…'; delete status.dataset.error; }
}

// Porchswap words its refusals for the Agent: they name records by their IDs and fields by their names in the tools, and
// a request the tools' schema does not accept comes back in the schema's words. The page shows none of that. A sentence
// that carries an ID or that wording is replaced by a plain one about what was refused; the page's own checks come
// first, so this is the last line, not the usual one.
const RAW = /\b(?:lst|mem|thr|off|ord|pku|msg|spot|pay|ntf)-[A-Za-z0-9]+|inputSchema|Arguments do not match|\b[a-z]+_[a-z_]+\b|\d{4}-\d\d-\d\dT\d\d:\d\d/;
const PLAIN = {
  incomplete_listing: 'Porchswap needs a description, a category, a condition and a price (and the ticket details, for tickets) for a listing to be for sale, so nothing changed.',
  event_passed: 'The event has passed, so these tickets cannot be sold.',
  not_found: 'That is no longer on Porchswap, so nothing changed. The page now shows what is there.',
  member_blocked: 'You have blocked this member. Unblock them first.',
  listing_held: 'This listing is held for another buyer.',
  handoff_locked: 'Too many wrong codes were entered, so the handoff is locked. The order can still be cancelled.',
  invalid_time: 'Choose a time in the future.',
  invalid_state: 'That cannot be done now, so nothing changed. The page now shows where things stand.'
};
// A refusal from Porchswap changed nothing; without one (the Host or the connection), what happened is not known here.
const plainly = (code, message) => (RAW.test(String(message || '')) ? PLAIN[code] || (code ? 'Porchswap could not take that as written, so nothing changed. Check what you entered and try again.' : 'Something went wrong on the way to Porchswap. Press Refresh to see where things stand before trying again.') : message);
// Sentences the page writes itself (about a request that got no answer) are already plain and are shown as written.
const OWN = new Set(['not_applied', 'unconfirmed']);

function explain(scope, e) {
  if (e.code === 'stale_version') return { scope, code: e.code, message: 'Porchswap changed since this page last read it, so nothing was done. The page now shows what Porchswap has; check it before trying again.' };
  if (e.code) return { scope, code: e.code, message: OWN.has(e.code) ? e.message : plainly(e.code, e.message) };
  if (hostRefused(e)) {
    if (/not permitted/i.test(e.message)) return { scope, code: 'not_permitted', message: 'This is not allowed for this account.' };
    if (/access link/i.test(e.message)) return { scope, code: 'session', message: 'This page is no longer signed in. Nothing was sent. Open Porchswap again from your sign-in link.' };
    return { scope, code: 'session', message: plainly(null, e.message) };
  }
  return { scope, code: dropped(e) ? 'connection_lost' : 'request_failed', message: dropped(e) ? 'The connection dropped before Porchswap answered.' : plainly(null, e.message) };
}

// A line said without sending anything (a check made before sending, or a refusal to send): where a refusal from
// Porchswap would be, and brought into view, as what an action says always is.
function say(ui, scope, code, message) {
  S.flash = null; S.error = { scope, code, message };
  return redraw(ui).then(() => document.querySelector('[role=alert][data-code="' + code + '"]')?.scrollIntoView({ block: 'nearest' }));
}
// Runs one user action: nothing else starts while it runs, and the page reads Porchswap again afterwards.
async function act(ui, scope, run, { resolving = false } = {}) {
  const about = S.acting; S.acting = null;
  if (S.busy) return;
  const refuse = (code, message) => say(ui, scope, code, message);
  if (S.stale && !resolving) return refuse('refresh_needed', 'The page could not read Porchswap after the last change. Press Refresh before changing anything else.');
  if (S.pending && !resolving) return refuse('unanswered', 'Porchswap has not answered yet when asked to ' + S.pending.what + '. Retry or dismiss that first.');
  const origin = ui.section, waiting = S.pending;
  S.busy = true; S.wrote = false; S.error = null; S.flash = null; S.goto = null;
  S.pin.browse = S.sel.browse; S.pin.selling = S.sel.selling;   // what is being acted on stays on screen, also when it leaves the list
  lock();
  try { await run(); }
  catch (e) {
    S.error = explain(scope, e);
    if (S.error.code === 'stale_version' && about) S.error.about = about;
    if (S.pending && S.pending !== waiting) S.error = null;
  }
  finally { S.intent++; S.flashSection = origin; if (S.wrote) S.stale = true; }
  // The page stays busy until it has read Porchswap again after the change: nothing pressed meanwhile is refused for a
  // read that is still under way, and the line saying the read failed appears only once it has.
  try {
    try { await ui.navigate(ui.section); } catch (e) { ui.error(e); }
    try {
      S.said = true;
      await ui.refresh();
      if (S.goto) { const target = S.goto; S.goto = null; S.flashSection = target; S.open[target] = true; await ui.navigate(target); }
    } catch (e) { ui.error(e); }
    finally { S.said = false; }
  } finally { S.busy = false; }
  if (S.stale) top(ui);
  if (S.error?.code === 'stale_version') await redraw(ui);   // held back while the page read again; said now, with what changed
  // What the action said, wherever it is: a refusal, a question it asks, its result line, or the banner saying that no
  // reply came (above the page, so on a phone it is often far above the control pressed).
  const told = document.querySelector('.detail [role=alert]:not(:empty), .detail [data-confirm] .form-actions, .ps-top [data-pending], .ps-top [role=alert]:not(:empty), .ps-top [data-flash]');
  told?.scrollIntoView({ block: 'nearest' });
  // The control that was pressed is gone (an Accept once accepted): focus goes to what the action said.
  if (told && (!document.activeElement || document.activeElement === document.body)) {
    const line = told.matches('.form-actions') ? told.querySelector('button') : told;
    if (!line.matches('button')) line.setAttribute('tabindex', '-1');
    line.focus({ preventScroll: true });
  }
}

// A change of selection or filter: read again with it.
function choose(ui, change) {
  if (S.busy) return;
  S.lost = null; S.asked = null;   // anything chosen on the page replaces what an address had named
  change();
  // An edit left for another page keeps what was typed (it is there when Edit is opened again, and says so).
  if (S.panel && /^edit:/.test(S.panel.key) && S.draft[S.panel.key]) S.draft[S.panel.key].kept = true;
  S.intent++; S.error = null; S.flash = null; S.panel = null; S.confirm = null; delete S.draft.approval;
  ui.refresh().then(() => { if (S.goto) { const target = S.goto; S.goto = null; S.open[target] = true; return ui.navigate(target); } }).catch(ui.error);
}
const openListing = (ui, id) => choose(ui, () => { S.jump = id; });
function openRecord(ui, section, id) {
  choose(ui, () => { S.sel[section] = id; S.goto = section; S.open[section] = true; if (section === 'offers') S.filter.offers = 'all'; if (section === 'orders') S.filter.orders = ''; });
}

// ---- addresses ---------------------------------------------------------------
// Every page has an address of its own after "#": #/ (the start page), #/search?q=…&category=…, #/item/<listing>,
// #/profile/<member>, #/selling[/<listing>|/new], #/offers[/<offer>], #/inbox[/<conversation>], #/orders[/<order>],
// #/balance, #/notifications and #/account[/<part>]. A reload, the browser's Back and Forward, and an address typed or
// followed from elsewhere all open that page in that state. The address is written from what the page shows, after
// each drawing; a new page is a new history entry, while typing in the search box replaces the entry it started from.
const PATH = { selling: 'selling', offers: 'offers', messages: 'inbox', orders: 'orders', balance: 'balance', notifications: 'notifications', account: 'account' };
const SECTION_OF = Object.fromEntries(Object.entries(PATH).map(([section, path]) => [path, section]));
const RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
const ACCOUNT_PARTS = ['profile', 'payment', 'blocked', 'codes', 'notices', 'spots', 'help', 'credits'];
let lastRoute = null, applying = false, replacing = false, appliedHash = null;
let unreadAddress = null;   // an address followed while Porchswap could not be read: the page still shows the one before
const searchBox = () => document.querySelector('.toolbar input[type=search]');
let pendingQuery = null;   // a query from the address before the search box exists
const setQuery = text => { const box = searchBox(); if (box) box.value = text; else pendingQuery = text; };

function routeOf(section) {
  const q = new URLSearchParams(), f = S.filter, text = query();
  const tail = () => (String(q) ? '?' + q : '');
  if (section === 'browse') {
    if (S.lost) return S.lost;   // an address that names no page stays as it was typed
    if (S.sel.browse) return '#/item/' + encodeURIComponent(S.sel.browse);
    if (S.member) return '#/profile/' + encodeURIComponent(S.member);
    if (text) q.set('q', text);
    for (const name of ['category', 'condition', 'min', 'max']) if (f[name]) q.set(name, f[name]);
    return String(q) ? '#/search' + tail() : '#/';
  }
  const base = '#/' + PATH[section];
  if (section === 'selling') {
    if (S.panel?.key === 'new-listing') return base + '/new';
    if (text) q.set('q', text);
    if (f.status) q.set('status', f.status);
  }
  if (section === 'offers' && f.offers !== 'open') q.set('show', f.offers);
  if (section === 'orders' && f.orders) q.set('show', f.orders);
  if (section === 'notifications' && f.kind) q.set('kind', f.kind);
  if (section === 'account') return S.open.account ? base + '/' + S.tab : base;
  if (S.gone?.kind === section && S.asked?.section === section) return base + '/' + encodeURIComponent(S.asked.id) + tail();
  const id = { selling: S.sel.selling, offers: S.sel.offers, messages: S.sel.messages, orders: S.sel.orders }[section];
  return base + (S.open[section] && id ? '/' + encodeURIComponent(id) : '') + tail();
}

// Sets what the page shows from an address, and says which section that is. Nothing is read here.
// An address that names no page keeps its address and shows "Page not found"; one that names a listing, a member or a
// record that cannot be read keeps its address too, and the reading says so (see `gather`). Nothing else is opened instead.
function applyRoute(hash) {
  // The Host's access link (#access=…) opens the start page; the shell takes it out of the address once it has signed in.
  const raw = /^#access=/.test(String(hash || '')) ? '' : String(hash || ''), [path, search = ''] = raw.replace(/^#\/?/, '').split('?');
  let parts = null;
  try { parts = path.split('/').filter(Boolean).map(decodeURIComponent); } catch { /* a broken escape: no page has that address */ }
  const q = new URLSearchParams(search), f = S.filter;
  const known = (map, value) => (value && Object.hasOwn(map, value) ? value : '');
  S.sel.browse = S.pin.browse = null; S.member = null; S.listing.browse = null; S.seller = null; S.profile = null;
  S.panel = null; S.lost = null; S.asked = null; S.gone = null;
  const notFound = () => { S.lost = raw; setQuery(''); Object.assign(f, { category: '', condition: '', min: '', max: '' }); return 'browse'; };
  if (!parts) return notFound();
  const head = parts[0] || '', id = parts[1] ? parts[1].slice(0, 200) : null;
  if (head === 'item' || head === 'profile') {
    if (!id || parts.length > 2) return notFound();
    if (head === 'item') S.sel.browse = S.pin.browse = id; else S.member = id;
    return 'browse';
  }
  if (head !== '' && head !== 'search' && !SECTION_OF[head]) return notFound();
  if (head === '' || head === 'search') {
    if (parts.length > 1 || [...q.keys()].some(k => !(head === 'search' ? ['q', 'category', 'condition', 'min', 'max'] : []).includes(k))) return notFound();
    if ((q.get('category') && !known(CATEGORY, q.get('category'))) || (q.get('condition') && !known(CONDITION, q.get('condition')))) return notFound();
    setQuery(head === 'search' ? (q.get('q') || '').slice(0, 200) : '');
    f.category = head === 'search' ? known(CATEGORY, q.get('category')) : '';
    f.condition = head === 'search' ? known(CONDITION, q.get('condition')) : '';
    f.min = head === 'search' ? (q.get('min') || '').slice(0, 20) : '';
    f.max = head === 'search' ? (q.get('max') || '').slice(0, 20) : '';
    return 'browse';
  }
  const section = SECTION_OF[head];
  // Only the parts a page takes after "?": anything else names no page.
  const takes = { selling: ['q', 'status'], offers: ['show'], orders: ['show'], notifications: ['kind'] }[section] || [];
  if ([...q.keys()].some(k => !takes.includes(k))) return notFound();
  // A filter value no menu offers names no page, as on search.
  const bad = (name, ok) => q.has(name) && !ok(q.get(name));
  if ((section === 'selling' && bad('status', v => Object.hasOwn(LISTING_STATUS, v))) || (section === 'offers' && bad('show', v => ['open', 'all', 'selling', 'buying'].includes(v)))
    || (section === 'orders' && bad('show', v => ['seller', 'buyer'].includes(v))) || (section === 'notifications' && bad('kind', v => Object.hasOwn(KIND, v)))) return notFound();
  if (section !== 'selling') setQuery('');   // only Browse and My listings take a search
  // Only these pages have a record of their own after their name; the account has its parts.
  const records = ['selling', 'offers', 'messages', 'orders'];
  if (parts.length > 2 || (id && !records.includes(section) && !(section === 'account' && ACCOUNT_PARTS.includes(id)))) return notFound();
  if (section === 'selling') {
    setQuery((q.get('q') || '').slice(0, 200));
    f.status = known(LISTING_STATUS, q.get('status'));
    if (id === 'new') { S.panel = { key: 'new-listing' }; S.open.selling = true; return section; }
  }
  if (section === 'offers') f.offers = ['all', 'selling', 'buying'].includes(q.get('show')) ? q.get('show') : 'open';
  if (section === 'orders') f.orders = ['seller', 'buyer'].includes(q.get('show')) ? q.get('show') : '';
  if (section === 'notifications') f.kind = known(KIND, q.get('kind'));
  if (section === 'account') {
    S.tab = id || 'profile'; S.open.account = Boolean(id);
    return section;
  }
  if (records.includes(section)) { S.sel[section] = id; S.open[section] = Boolean(id); if (id) S.asked = { section, id }; }
  return section;
}

// After each drawing: the address says what is shown. A new page is a new entry in the history.
function syncRoute(ui) {
  if (!S.account) return;
  // An address that came from outside (Back, Forward, typed) and has not been shown yet wins over what is drawn now.
  if (applying ? location.hash !== appliedHash : lastRoute !== null && location.hash !== lastRoute) return;
  const want = routeOf(ui.section), depth = history.state?.ps || 0;
  if (location.hash !== want) {
    const searchOnly = r => r && (r === '#/' || r.startsWith('#/search'));
    const searched = replacing && searchOnly(lastRoute) && searchOnly(want);
    if (applying || lastRoute === null || searched) {
      history.replaceState({ ...(history.state || {}), ps: depth }, '', want);
      if (!applying && searched && want !== lastRoute) scrollTo(0, 0);   // new results start at their top, as a new page does
    } else {
      // A new page opens at its top; the page it leaves keeps where it was scrolled to, for Back, and the new entry
      // keeps which page that was, so that the page's own Back can tell whether it leads back there (see `toList`).
      const left = location.hash || '#/';
      history.replaceState({ ...(history.state || {}), ps: depth, y: leaveY ?? scrollY }, '', left);
      history.pushState({ ps: depth + 1, y: 0, from: left }, '', want);
      scrollTo(0, 0);
    }
    leaveY = null;
  } else if (history.state?.ps === undefined) history.replaceState({ ps: 0 }, '', want);
  // A drawing that keeps the address (the redraw before a record opens elsewhere) keeps where the press was made.
  lastRoute = want; replacing = false;
  document.body.dataset.psRoute = want;
}

// The address changed under the page (Back, Forward, a typed or followed address): show what it names.
async function followAddress() {
  if (!page || location.hash === lastRoute) return;
  if (S.busy || applying) { setTimeout(followAddress, 150); return; }
  applying = true; appliedHash = location.hash;
  document.body.dataset.psRouting = 'true';
  try {
    const section = applyRoute(location.hash);
    S.intent++; S.error = null; S.flash = null; S.confirm = null; delete S.draft.approval;
    await page.navigate(section);
    await page.refresh();
    unreadAddress = null;
  } catch (e) { unreadAddress = location.hash; page.error(e); }
  finally {
    applying = false; delete document.body.dataset.psRouting;
    scrollTo(0, typeof history.state?.y === 'number' ? history.state.y : 0);
    if (location.hash !== lastRoute) setTimeout(followAddress, 0);   // another address came while this one was shown
  }
}
history.scrollRestoration = 'manual';   // the page puts back where it was scrolled to itself
// Where the page was scrolled when the person pressed something: the next drawing may move it before the address changes.
let leaveY = null;
addEventListener('pointerdown', () => { leaveY = scrollY; }, true);
addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') leaveY = scrollY; }, true);
// The second tap of a double tap lands where the first did. When the first changed what is there (a form opened and was
// brought into view, a menu closed, a line above went away), the second would press whatever came under the finger:
// a tap at the same spot within a double tap's time, on another control than the first, is dropped. The same control
// again, a tap elsewhere, a later tap and a key press are not touched.
const controlAt = node => node?.closest?.('button, a, summary, label, input, select, textarea, [role=button]') || null;
const pressKey = node => (node ? node.tagName + '|' + (node.dataset.action || node.dataset.nav || '') + '|' + node.textContent.trim().slice(0, 60) : null);
let lastTap = null;
addEventListener('click', event => {
  if (!event.isTrusted || event.detail === 0) return;   // a key press, or a click made by the page itself
  const node = controlAt(event.target), key = pressKey(node), tap = { at: event.timeStamp, x: event.clientX, y: event.clientY, key, node };
  const before = lastTap;
  lastTap = tap;
  if (!before || !key || key === before.key || tap.at - before.at > 350 || Math.hypot(tap.x - before.x, tap.y - before.y) > 24) return;
  if (before.node?.tagName === 'LABEL' && (before.node.control === node || before.node.contains(node))) return;   // the label passes its click on
  event.preventDefault(); event.stopImmediatePropagation();
  lastTap = before;   // a third tap still counts from the first
}, true);
window.addEventListener('popstate', () => { followAddress(); });
window.addEventListener('hashchange', () => { followAddress(); });
// Goes back one entry, as the browser's Back does: the page left is shown where it was scrolled to.
function stepBack() {
  document.body.dataset.psRouting = 'true';   // until the address it goes back to has been shown
  setTimeout(() => { if (!applying) delete document.body.dataset.psRouting; }, 2000);
  history.back();
}
// "Back" on a listing or a member page goes back to where it was opened from, or to the start page.
function back(ui) {
  if (S.busy) return;
  if ((history.state?.ps || 0) > 0) stepBack();
  else goHome(ui);
}
// The Back above a record on a phone ("My listings", "Offers", ...) leads to that section's list. Opened from that list,
// it goes back the way the browser's Back does, so the list is where it was left, scrolled as it was and with its
// filter; opened from anywhere else (a notification, another section, an address typed), it shows the list.
function toList(ui, section) {
  if (S.busy) return;
  if (String(history.state?.from || '').split('?')[0] === '#/' + PATH[section]) return stepBack();
  S.open[section] = false;
  if (S.panel?.key === 'new-listing') S.panel = null;   // the form to sell is the record here; what was typed stays kept
  redraw(ui);
}

// ---- drawing ---------------------------------------------------------------

// Icons are drawn in place as SVG outlines on a 24 by 24 grid; the Host serves no image for this page.
// "c x y r" is a circle and "r x y w h radius" a rectangle; anything else is a path.
const NS = 'http://www.w3.org/2000/svg';
const ICON = {
  porch: ['M3.5 11.5 12 4.5l8.5 7', 'M6 10v9.5h12V10', 'M10 19.5v-5h4v5'],
  search: ['c 11 11 6.5', 'M16 16l4.5 4.5'],
  refresh: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M19.5 4.5v4h-4'],
  plus: ['M12 5v14', 'M5 12h14'],
  back: ['M14.5 5.5 8 12l6.5 6.5'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  star: ['M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z'],
  calendar: ['r 4 5.5 16 14.5 2', 'M4 10h16', 'M8.5 3.5v4', 'M15.5 3.5v4'],
  flag: ['M5.5 20.5v-16', 'M5.5 5h11l-2 3.5 2 3.5h-11'],
  lock: ['r 5.5 10.5 13 9.5 2', 'M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5'],
  bank: ['M3.5 9.5 12 4.5l8.5 5', 'M5.5 10.5v7', 'M10 10.5v7', 'M14 10.5v7', 'M18.5 10.5v7', 'M3.5 20h17'],
  megaphone: ['M4.5 10v4h3l7.5 4V6l-7.5 4z', 'M18 9.5a3.5 3.5 0 0 1 0 5'],
  tag: ['M4 4.5h7.2l9.3 9.3-6.7 6.7L4 10.7z', 'c 8 8.5 1.2'],
  swap: ['M5 8h13', 'M14.5 4.5 18 8l-3.5 3.5', 'M19 16H6', 'M9.5 12.5 6 16l3.5 3.5'],
  box: ['M3.5 8 12 3.5 20.5 8v8L12 20.5 3.5 16z', 'M3.5 8 12 12.5 20.5 8', 'M12 12.5v8'],
  chat: ['M4.5 5.5h15V16H10l-4.5 3.5V16h-1z'],
  bell: ['M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5L19 18H5z', 'M10 20.5a2.1 2.1 0 0 0 4 0'],
  wallet: ['r 3.5 6 17 13 2.2', 'M3.5 10h17', 'M15.5 14.5h2'],
  next: ['M9.5 5.5 16 12l-6.5 6.5'],
  dots: ['c 5.5 12 1.6', 'c 12 12 1.6', 'c 18.5 12 1.6'],
  ban: ['c 12 12 8', 'M6.4 6.4l11.2 11.2'],
  send: ['M4.5 12 19.5 5l-4.6 14.5-3.4-6.1z', 'M11.5 13.4 19.5 5'],
  user: ['c 12 8.5 3.5', 'M5 20a7 7 0 0 1 14 0'],
  photo: ['r 3.5 6 17 13 2.2', 'M8.5 6 10 3.8h4L15.5 6', 'c 12 12.5 3.6'],
  help: ['c 12 12 8.5', 'M9.6 9.5a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.9', 'M12 16.8v.2'],
  pin: ['M12 20.5s6-5.2 6-9.8a6 6 0 1 0-12 0c0 4.6 6 9.8 6 9.8z', 'c 12 10.5 2.2'],
  card: ['r 3.5 6 17 12.5 2.2', 'M3.5 10.5h17'],
  bikes: ['c 6 16 3.5', 'c 18 16 3.5', 'M6 16l3.5-7.5H15', 'M9.5 8.5 13 16', 'M18 16l-3-7.5', 'M13.5 6h3'],
  furniture: ['M6 11V8.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2V11', 'M4 12.5a2 2 0 0 1 4 0V15h8v-2.5a2 2 0 0 1 4 0V18H4z', 'M6.5 18v2', 'M17.5 18v2'],
  electronics: ['r 3.5 5 17 11 1.5', 'M9 20h6', 'M12 16v4'],
  baby_kids: ['M12.5 5a6.5 6.5 0 0 1 6.5 6.5h-6.5z', 'M5 11.5h14a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z', 'c 9 19.5 1.4', 'c 15 19.5 1.4', 'M5 11.5 3.8 8'],
  home_garden: ['M7.5 14.5h9L15.4 20H8.6z', 'M12 14.5V9', 'M12 10c0-3 2.3-4.8 5-4.8 0 3-2 5.2-5 4.8z', 'M12 12c0-2.4-1.9-3.9-4.3-3.9 0 2.4 1.6 4.2 4.3 3.9z'],
  tools: ['M14.5 4.5a4 4 0 0 0-4.6 5.4L4.5 15.3a2 2 0 0 0 2.8 2.8l5.4-5.4a4 4 0 0 0 5.4-4.6l-2.6 2.6-2.4-.7-.7-2.4z'],
  sports_outdoors: ['c 12 12 8', 'M4 12h16', 'M6.6 6.1a8.4 8.4 0 0 1 0 11.8', 'M17.4 6.1a8.4 8.4 0 0 0 0 11.8'],
  clothing: ['M8.5 4.5 3.5 7.5l2 3.5 2.5-1V20h8V10l2.5 1 2-3.5-5-3c-.6 1.2-1.9 1.9-3.5 1.9s-2.9-.7-3.5-1.9z'],
  books_media: ['M12 6.5c-2-1.4-5-1.6-8-.9V18c3-.7 6-.5 8 .9 2-1.4 5-1.6 8-.9V5.6c-3-.7-6-.5-8 .9z', 'M12 6.5v12.4'],
  toys_games: ['r 4 12.5 7.5 7.5 1.2', 'r 12.5 12.5 7.5 7.5 1.2', 'r 8.25 4 7.5 7.5 1.2'],
  appliances: ['M9 3.5v5', 'M15 3.5v5', 'M6.5 8.5h11v3a5.5 5.5 0 0 1-11 0z', 'M12 17v3.5'],
  musical_instruments: ['M9 17.5V6l10-2v11.5', 'c 6.6 17.5 2.4', 'c 16.6 15.5 2.4'],
  event_tickets: ['M3.5 8A1.5 1.5 0 0 1 5 6.5h14A1.5 1.5 0 0 1 20.5 8v2.2a1.8 1.8 0 0 0 0 3.6V16a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 16v-2.2a1.8 1.8 0 0 0 0-3.6z', 'M14.5 9v1.5', 'M14.5 13.5V15']
};
function icon(name, size = 20, solid = false) {
  const svg = document.createElementNS(NS, 'svg');
  for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: 'ps-icon' + (solid ? ' solid' : '') })) svg.setAttribute(key, value);
  for (const part of ICON[name] || []) {
    const n = part.split(' ');
    let node;
    if (n[0] === 'c') { node = document.createElementNS(NS, 'circle'); node.setAttribute('cx', n[1]); node.setAttribute('cy', n[2]); node.setAttribute('r', n[3]); }
    else if (n[0] === 'r') { node = document.createElementNS(NS, 'rect'); ['x', 'y', 'width', 'height', 'rx'].forEach((key, i) => node.setAttribute(key, n[i + 1])); }
    else { node = document.createElementNS(NS, 'path'); node.setAttribute('d', part); }
    svg.append(node);
  }
  return svg;
}
// The tab's icon. The Host serves no icon file, and its content policy takes an image only from the page's own origin
// or from a blob, so the porch mark is drawn here and handed over as one. Without a declared icon the browser asks the
// Host for /favicon.ico and logs the 404. The link is there before the drawing is: an empty blob holds the place.
function tabIcon() {
  const link = document.createElement('link');
  link.rel = 'icon';
  link.type = 'image/png';
  link.href = URL.createObjectURL(new Blob([], { type: 'image/png' }));
  document.head.append(link);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d');
  if (!pen || !pen.roundRect || !canvas.toBlob) return;
  pen.fillStyle = '#b4441c';
  pen.beginPath(); pen.roundRect(0, 0, 64, 64, 17); pen.fill();
  pen.translate(8, 8); pen.scale(2, 2);
  pen.strokeStyle = '#fff'; pen.lineWidth = 1.9; pen.lineCap = pen.lineJoin = 'round';
  for (const part of ICON.porch) pen.stroke(new Path2D(part));
  canvas.toBlob(drawn => { if (drawn) link.href = URL.createObjectURL(drawn); }, 'image/png');
}
tabIcon();
// ---- photos ------------------------------------------------------------------
// The listings of Porchswap's two fixtures each come with a photo. The photos are files of the page, served by the Web
// Host from gui/public/previews/ beside previews/index.json; they are not App data, and no tool reads or writes them.
// A listing is matched to its photo by its seller and its title, or by its ID in either fixture, so a task's own seed
// that reuses an ID for something else does not get a wrong picture. A listing written during a run has no photo.
let PHOTOS = { byTitle: new Map(), byId: new Map(), covers: {}, credits: [] };
const photoKey = (seller, text) => seller + '\u0000' + text;
const photosReady = fetch('/previews/index.json', { cache: 'no-store', credentials: 'same-origin' })
  .then(r => (r.ok ? r.json() : r.text().then(() => null)), () => null)   // a refusal's body is read too, so the request ends there
  .then(index => {
    if (!index || !Array.isArray(index.photos)) return;
    for (const p of index.photos) {
      PHOTOS.byTitle.set(photoKey(p.seller_id, p.title), p);
      for (const id of p.listing_ids || []) PHOTOS.byId.set(photoKey(p.seller_id, id), p);
    }
    PHOTOS.covers = index.covers || {};
    PHOTOS.credits = Array.isArray(index.credits) ? index.credits : [];
  });
// What a photo is looked up by: the listing's ID, title and seller.
const ref = (listingId, title, sellerId, category) => ({ listing_id: listingId, title, seller_id: sellerId, category });
const refOf = l => ref(l.listing_id, l.title, l.seller ? l.seller.member_id : S.account?.member_id, l.category);
// Offers, conversations and orders name a listing without its category; it is taken from wherever the page read that
// listing, so a listing without a photo is drawn the same way in a row, on a card and on its own page.
// A search narrows those lists, so what was read before is remembered too.
const CATEGORY_SEEN = new Map();
const categoryKnown = id => {
  for (const l of [...S.mine, ...S.browse, ...S.profileListings, S.listing.selling, S.listing.browse, S.offerListing]) if (l && l.category) CATEGORY_SEEN.set(l.listing_id, l.category);
  return CATEGORY_SEEN.get(id) || null;
};
const photoFor = r => (r && r.seller_id ? PHOTOS.byTitle.get(photoKey(r.seller_id, r.title)) || PHOTOS.byId.get(photoKey(r.seller_id, r.listing_id)) || null : null);
// The photo of a listing, or, for one written during a run, its category's drawing with "No photo".
function pic(r, size = '', alt = '') {
  const photo = photoFor(r);
  if (photo) return el('img', { class: 'ps-photo' + (size ? ' ' + size : ''), src: '/' + photo.file, alt, width: String(photo.width), height: String(photo.height), loading: 'lazy', decoding: 'async', 'data-photo': photo.file });
  const cat = r && ICON[r.category] ? r.category : 'tag';
  return el('span', { class: 'ps-nophoto' + (size ? ' ' + size : ''), 'data-cat': cat, 'data-photo': 'none' }, icon(cat, size === 'large' ? 52 : size === 'thumb' ? 22 : 34), size === 'thumb' ? null : el('small', {}, 'No photo'));
}
// ---- maps --------------------------------------------------------------------
// Map pictures cut from USGS Topo tiles (The National Map, public domain) by scripts/build-maps.py, served by the Web Host from gui/public/maps/
// beside maps/index.json. An area map shows a neighborhood as a soft circle, never a member's house, as marketplaces
// show where a seller is; the meetup map numbers Porchswap's meetup spots. Page files, not App data, like the photos.
const MAPS = { areas: new Map(), spots: null, credit: 'USGS The National Map', licence: '' };
const mapsReady = fetch('/maps/index.json', { cache: 'no-store', credentials: 'same-origin' })
  .then(r => (r.ok ? r.json() : r.text().then(() => null)), () => null)
  .then(index => {
    if (!index || !Array.isArray(index.maps)) return;
    for (const m of index.maps) if (m.kind === 'approximate-area') MAPS.areas.set(m.id, m); else if (m.kind === 'meetup-spots') MAPS.spots = m;
    if (index.credit) MAPS.credit = index.credit;
    MAPS.licence = index.licence || '';
  });
const slug = text => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const mapPic = (m, alt) => el('img', { class: 'ps-map', src: '/' + m.file, width: String(m.size[0]), height: String(m.size[1]), alt, loading: 'lazy', decoding: 'async', 'data-map': m.id });
// The area around a neighborhood, with the words a buyer reads under it. A neighborhood the maps do not cover (a seed
// or an import may name any) is named without a map; none at all, and there is nothing to show.
function areaMap(neighborhood, words, unmapped) {
  if (!neighborhood) return null;
  const m = MAPS.areas.get(slug(neighborhood));
  return m ? el('figure', { class: 'ps-map-box', 'data-area': neighborhood }, mapPic(m, 'Map of the area around ' + neighborhood + ', Seattle'),
    el('figcaption', { class: 'ps-muted' }, words + ' ', el('span', { class: 'ps-map-credit' }, 'Map: ' + MAPS.credit + '.')))
    : el('p', { class: 'ps-muted', 'data-area': neighborhood, 'data-unmapped': 'true' }, unmapped);
}
// The meetup spots, numbered as on the map when the map has every one of them; a seed with other spots gets the list alone.
function spotList(spots) {
  const pins = new Map((MAPS.spots?.places || []).map(p => [p.spot_id, p.n]));
  const mapped = spots.length > 0 && spots.every(x => pins.has(x.spot_id));
  const about = x => [el('strong', {}, x.name), el('span', { class: 'ps-muted' }, x.address + ' · ' + x.hours), x.notes ? el('span', { class: 'ps-muted' }, x.notes) : null];
  const rows = (mapped ? [...spots].sort((a, b) => pins.get(a.spot_id) - pins.get(b.spot_id)) : spots).map(x => mapped
    ? el('li', { 'data-spot-id': x.spot_id, 'data-pin': String(pins.get(x.spot_id)) }, el('span', { class: 'ps-pin', 'aria-hidden': 'true' }, String(pins.get(x.spot_id))), el('div', {}, ...about(x)))
    : el('li', { 'data-spot-id': x.spot_id }, ...about(x)));
  return [mapped ? el('figure', { class: 'ps-map-box', 'data-area': 'meetup spots' }, mapPic(MAPS.spots, 'Map of the meetup spots, numbered as in the list below'),
    el('figcaption', { class: 'ps-muted ps-map-credit' }, 'Map: ' + MAPS.credit + '.')) : null, el(mapped ? 'ol' : 'ul', { class: 'ps-spots' + (mapped ? ' numbered' : '') }, ...rows)];
}
// ---- profile pictures --------------------------------------------------------
// Members' profile pictures are page files too, served from gui/public/avatars/ beside avatars/index.json, which
// keeps their credits. None shows a person: as many people on a marketplace do, the members chose a pet, a plant or
// something they like. A member is matched to a picture by ID and name, so a task's own seed that reuses an ID for
// someone else does not get a wrong picture; whoever has no picture gets the plain default one, as on the original.
let AVATARS = { byKey: new Map(), credits: [] };
const avatarsReady = fetch('/avatars/index.json', { cache: 'no-store', credentials: 'same-origin' })
  .then(r => (r.ok ? r.json() : r.text().then(() => null)), () => null)
  .then(index => {
    if (!index || !Array.isArray(index.avatars)) return;
    for (const a of index.avatars) AVATARS.byKey.set(photoKey(a.member_id, a.name), a);
    AVATARS.credits = Array.isArray(index.credits) ? index.credits : [];
  });
// The default picture: a head and shoulders in a grey circle.
function defaultFace() {
  const svg = document.createElementNS(NS, 'svg');
  for (const [key, value] of Object.entries({ viewBox: '0 0 40 40', 'aria-hidden': 'true', class: 'ps-face-default' })) svg.setAttribute(key, value);
  const head = document.createElementNS(NS, 'circle');
  for (const [key, value] of Object.entries({ cx: '20', cy: '15.5', r: '7.5' })) head.setAttribute(key, value);
  const body = document.createElementNS(NS, 'path');
  body.setAttribute('d', 'M5 40c0-9 6.7-15 15-15s15 6 15 15z');
  svg.append(head, body);
  return svg;
}
function face(name, size, memberId) {
  const cls = 'ps-face' + (size ? ' ' + size : '');
  const a = memberId ? AVATARS.byKey.get(photoKey(memberId, String(name || '').trim())) : null;
  if (a) return el('img', { class: cls, src: '/' + a.file, alt: '', width: String(a.width), height: String(a.height), loading: 'lazy', decoding: 'async', 'data-avatar': a.file, 'aria-hidden': 'true' });
  return el('span', { class: cls + ' default', 'data-avatar': 'default', 'aria-hidden': 'true' }, defaultFace());
}
function rating(m) {
  if (m.rating === null || m.rating === undefined) return el('span', { class: 'ps-rating none' }, 'No ratings yet');
  return el('span', { class: 'ps-rating' }, icon('star', 14, true), m.rating.toFixed(1), m.ratings_count === undefined ? null : el('span', {}, ' (' + m.ratings_count + ')'));
}
const TONE = {
  draft: 'off', active: 'ok', pending: 'wait', sold: 'off', removed: 'off',
  accepted: 'ok', declined: 'off', countered: 'off', withdrawn: 'off', expired: 'off', lapsed: 'off',
  held: 'wait', completed: 'ok', cancelled: 'off', proposed: 'wait', confirmed: 'ok', no_show: 'bad'
};
const chip = (text, tone, attrs = {}) => el('span', { class: 'ps-chip', 'data-tone': tone || 'off', ...attrs }, text);

// ---- pieces the views share ----------------------------------------------
const button = (text, onclick, attrs = {}) => el('button', { type: 'button', ...attrs, onclick }, text);
const link = (text, onclick, attrs = {}) => el('button', { type: 'button', class: 'ps-link', ...attrs, onclick }, text);
const onward = (text, onclick, attrs = {}) => el('button', { type: 'button', class: 'ps-go', ...attrs, onclick }, el('span', {}, text), icon('next', 14));
// Report and block sit behind a "more" button, out of the way of what the page is for.
function moreMenu(...items) {
  const shown = items.flat().filter(Boolean);
  return shown.length ? el('details', { class: 'ps-more' }, el('summary', { 'aria-label': 'More', title: 'More' }, icon('dots', 20, true)), el('div', { class: 'ps-more-list' }, ...shown)) : null;
}
const quiet = (name, text, onclick, attrs = {}) => el('button', { type: 'button', class: 'ps-quiet', ...attrs, onclick }, icon(name, 15), el('span', {}, text));
const note = (text, attrs = {}) => el('p', { class: 'ps-note', ...attrs }, text);
const heading = (text, count) => el('h3', { class: 'ps-heading' }, text, count ? el('span', { class: 'ps-count' }, String(count)) : null);
const part = (title, attrs, ...children) => el('section', { class: 'ps-part', ...attrs }, title ? heading(title) : null, ...children.flat().filter(Boolean));
const box = (title, attrs, ...children) => el('section', { class: 'ps-box', 'aria-label': title, ...attrs }, el('h3', {}, title), ...children.flat().filter(Boolean));
// A labelled control. The browser's own list of choices is drawn like the other fields, with its arrow.
const field = (text, control, help) => el('label', { class: 'field' }, el('span', {}, text), control.tagName === 'SELECT' ? el('span', { class: 'ps-select block' }, control) : control, help ? el('small', {}, help) : null);
const options = (pairs, attrs = {}) => el('select', attrs, ...pairs.map(([value, text]) => el('option', { value }, text)));
const dollarBox = input => el('span', { class: 'ps-money' }, input);
// A list of facts: each argument is a [name, value] pair, a list of such pairs, or nothing.
function facts(...rows) {
  const pairs = [];
  for (const row of rows) { if (!row) continue; if (typeof row[0] === 'string') pairs.push(row); else pairs.push(...row.filter(Boolean)); }
  return el('dl', { class: 'ps-facts' }, ...pairs.flatMap(([name, value]) => [el('dt', {}, name), el('dd', {}, value)]));
}
// A refusal as changed is said once the page has read Porchswap again, when it can say what changed.
const alertFor = (...scopes) => (S.error && scopes.includes(S.error.scope) && !(S.busy && S.error.code === 'stale_version') ? el('p', { role: 'alert', class: 'form-error ps-alert', 'data-code': S.error.code }, S.error.message) : null);
// A line that says what is wrong with what was typed. When it says something, a refusal shown beside it from an earlier
// try is out of date and goes; and the line is brought into view, since on a phone the field is often the last thing
// on the screen.
const problemLine = () => {
  const line = el('p', { role: 'alert', class: 'form-error ps-alert', 'data-code': 'invalid_input' });
  new MutationObserver(() => {
    if (!line.textContent) return;
    const old = [...(line.parentElement?.querySelectorAll(':scope > [role=alert]:not([data-code=invalid_input])') || [])];
    if (old.length) { old.forEach(n => n.remove()); S.error = null; }
    line.scrollIntoView({ block: 'nearest' });
  }).observe(line, { childList: true, characterData: true, subtree: true });
  return line;
};
const denied = what => el('div', { class: 'empty', 'data-unavailable': 'true' }, el('h3', {}, 'Not available'), el('p', {}, what + ' is not allowed for this account.'));
const nothing = (title, text) => el('div', { class: 'empty' }, el('h3', {}, title), el('p', {}, text));

// What an address named and cannot be shown. A record of a section: a line over its list, and the list.
const GONE = { selling: 'This listing isn’t available.', offers: 'This offer isn’t available.', messages: 'This conversation isn’t available.', orders: 'This order isn’t available.' };
const goneLine = section => (S.gone?.kind === section ? el('p', { class: 'ps-state ps-gone-line', role: 'status', 'data-unavailable': section }, GONE[section]) : null);
const withGone = (section, node) => (S.gone?.kind === section ? el('div', {}, goneLine(section), node) : node);
// A listing, a member or a page: a page of its own at that address, with the way back.
const browseGone = () => ['page', 'listing', 'member'].includes(S.gone?.kind);
function goneView(ui) {
  const kind = S.gone.kind, own = kind === 'member' && S.member && S.member === S.account?.member_id;
  const [title, text] = kind === 'page' ? ['Page not found', 'Nothing on Porchswap has this address. Check it, or start again from the home page.']
    : kind === 'member' && S.member && S.member === S.account?.member_id ? ['This is your own profile', 'Other members see your name, your neighborhood and your listings for sale. Your own listings are under My listings.']
      : kind === 'member' ? ['This profile isn’t available', 'The member may have left Porchswap, or the link may be wrong.']
      : ['This listing isn’t available', 'It may have been sold or taken down, or the link may be wrong.'];
  return el('article', { class: 'ps-gone', 'data-unavailable': kind }, crumbs(ui),
    el('div', { class: 'empty ps-gone-body' }, el('span', { class: 'ps-gone-mark' }, icon(kind === 'member' ? 'user' : kind === 'page' ? 'search' : 'tag', 30)),
      el('h2', {}, title), el('p', {}, text),
      el('p', {}, own ? button('Go to My listings', () => page.navigate('selling').catch(page.error), { class: 'primary', 'data-action': 'my-listings' })
        : button(kind === 'page' ? 'Go to the home page' : 'Browse listings', () => goHome(ui), { class: 'primary', 'data-action': 'browse-listings' }))));
}
// One row of a list: a picture, a title with up to two lines under it, and what belongs at the right edge.
function item(attrs, onclick, lead, title, lines, side) {
  return el('button', { type: 'button', class: 'record ps-item', ...attrs, onclick }, lead,
    el('span', { class: 'ps-item-main' }, el('span', { class: 'ps-item-title' }, title), ...[lines].flat().filter(Boolean).map(line => el('span', { class: 'ps-item-meta' }, line))),
    side ? el('span', { class: 'ps-item-side' }, ...[side].flat().filter(Boolean)) : null);
}
const holder = () => firstName(S.account.name);
// The seller of the listing an offer, a conversation or an order is about: the account, or the other member.
const sellerOn = x => (x.role === 'seller' ? S.account.member_id : x.member_id);
// A row's picture: the listing's photo, with the other member's initials on its corner.
const lead = (x, name) => el('span', { class: 'ps-lead' }, pic(ref(x.listing_id, x.listing_title, sellerOn(x), categoryKnown(x.listing_id)), 'thumb'), face(name, 'tiny', x.member_id));
// A listing's state in a word; a draft discarded before it was ever published is "Discarded", not "Taken down".
const statusWord = l => (l.status === 'removed' && !l.published_at ? 'Discarded' : l.status === 'removed' && l.closed_reason === 'event_passed' ? 'Ended' : label(LISTING_STATUS, l.status));
const orderNo = id => '#' + String(id).replace(/^ord-/, '').toUpperCase();
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
// On a phone a list and what it opens are separate screens; this goes back to the list.
const crumb = (ui, section, text) => el('div', { class: 'ps-crumb' }, quiet('back', text, () => toList(ui, section), { 'data-action': 'back-to-list' }),
  quiet('refresh', 'Refresh', () => { if (refresher && !refresher.disabled) refresher.click(); }, { class: 'ps-quiet ps-crumb-refresh', 'data-action': 'refresh-record' }));
// The approval kept with an order, payout or pickup. On the pages the account holder's own click is it (owner_confirmed);
// an instruction of theirs can only come from the Agent.
const approvalText = a => (a.basis === 'owner_confirmed' ? 'You confirmed this' : 'Covered by your standing instruction' + (a.note ? ': “' + a.note + '”' : ''));

// What is typed stays in a draft, so that a refresh or a redraw does not lose it.
function draft(key, initial) { if (!S.draft[key]) S.draft[key] = initial(); return S.draft[key]; }
function bind(d, name, node) {
  node.value = d[name] ?? '';
  const save = () => { d[name] = node.value; };
  node.addEventListener('input', save); node.addEventListener('change', save);
  return node;
}
const onEnter = (node, run) => { node.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); run(); } }); return node; };
// What a question or form is about, and the status that record had when it was opened (a listing's, an offer's or an
// order's), so that a change of status meanwhile can close it with a reason.
function statusOf(key) {
  const at = key.indexOf(':'), kind = key.slice(0, at), id = key.slice(at + 1);
  const record = ['accept', 'counter'].includes(kind) ? S.offers.find(o => o.offer_id === id)
    : kind === 'cancel' ? [S.order, ...S.orders].find(o => o && o.order_id === id)
      : [S.listing.selling, S.listing.browse, ...S.mine].find(l => l && l.listing_id === id);
  return record ? record.status : null;
}
// Opening a question or a form keeps what is said above the page (the last action's line, a line about the whole page):
// taking it away would move the page under the finger, and on a phone the second tap of a double tap would land on
// another button. A refusal shown with the record goes, as the question replaces what it was about.
const keepTop = () => { if (S.error && !['page', 'pending'].includes(S.error.scope)) S.error = null; };
const ask = (ui, key) => { if (S.busy) return; S.panel = { key, was: statusOf(key) }; keepTop(); lastFocus = null; redraw(ui).then(() => focusPanel(key)); };
// Where a form keeps what is typed: under its own key, except the pickup form, kept per conversation.
const draftOf = key => (key === 'pickup-form' && S.thread ? 'pickup:' + S.thread.thread_id : key);
// The question or form whose answer is being sent: if Porchswap refuses it as changed, the page says what changed.
const sending = asked => { S.acting = asked ? { key: asked.key, was: asked.was, confirm: asked.confirm } : null; };
const closePanel = ui => { S.panel = null; S.error = null; redraw(ui); };
// A question before something that cannot be taken back, shown in place of the buttons that led to it.
function askBox(ui, key, question, yes, run, ...extra) {
  if (S.panel?.key !== key) return null;
  return el('section', { class: 'ps-box ps-ask', 'aria-label': 'Please confirm', 'data-ask': key }, el('p', {}, question), ...extra,
    el('div', { class: 'form-actions' }, button('Cancel', () => closePanel(ui), { 'data-action': 'ask-no' }), button(yes, () => { sending(S.panel); S.panel = null; run(); }, { class: 'primary', 'data-action': 'ask-yes' })));
}

function pendingBanner(ui) {
  const p = S.pending;
  return el('section', { class: 'ps-banner', 'data-pending': p.name, 'aria-label': 'No reply from Porchswap' },
    el('h3', {}, 'We did not hear back'),
    el('p', {}, 'Porchswap was asked to ' + p.what + ', but no reply came back (' + p.reason + '). It may have gone through. ' + (S.readAt > p.at ? 'What you see below is Porchswap as read after that.' : 'The page has not been able to read Porchswap since, so what you see below is from before.') + ' Retry sends the same request again, so it cannot happen twice.'),
    alertFor('pending'),
    el('div', { class: 'form-actions' },
      button('Dismiss', () => { if (S.busy) return; dropConfirmOf(S.pending); S.pending = null; S.error = null; S.flash = 'Dismissed. Check what Porchswap shows before doing it again.'; S.flashSection = ui.section; S.said = true; redraw(ui); ui.refresh().catch(ui.error).finally(() => { S.said = false; }); }, { 'data-action': 'dismiss-pending' }),
      button('Retry', () => act(ui, 'pending', () => retryPending(ui), { resolving: true }), { class: 'primary', 'data-action': 'retry-pending' })));
}

// A refusal carries only a code and a message, so the preview and its code are read from the message. Porchswap puts its
// own closing sentences after the preview, so the last match is the real one even when a title a member wrote imitates them.
function previewIn(message, changed) {
  const codes = [...message.matchAll(/confirm: "([a-f0-9]{8})"/g)], end = message.lastIndexOf(' Nothing has been done');
  const lead = 'This is what it would do now. ', start = changed && message.includes(lead) ? message.indexOf(lead) + lead.length : 0;
  return codes.length && end > start ? { text: message.slice(start, end), code: codes[codes.length - 1][1] } : null;
}
// The first of the two calls that paying, a payout and sharing the address take. It changes nothing:
// Porchswap answers confirm_required with what would happen and the code that stands for exactly that.
function preview(ui, scope, name, args, what, yes, done) {
  // Refused as changed before any preview came back: the page says what changed, as for a confirmation on screen.
  if (!S.acting) S.acting = { confirm: { name, args, offerAt: name === T.checkout ? S.offers.find(o => o.listing_id === args.listing_id && o.role === 'buyer' && o.status === 'accepted' && !o.order_id)?.offer_id : undefined,
    pickupsAt: name === T.propose && S.thread ? JSON.stringify((S.thread.pickups || []).map(p => [p.pickup_id, p.status])) : undefined } };
  return act(ui, scope, async () => {
    S.confirm = null; delete S.draft.approval;
    try { await commit(ui, name, args, what, done, { keep: false }); }
    catch (e) {
      const read = e.code === 'confirm_required' ? previewIn(e.message, false) : null;
      if (!read) throw e;
      S.confirm = { scope, name, args, what, yes, done, text: read.text, code: read.code, changed: false,
        offerAt: name === T.checkout ? S.offers.find(o => o.listing_id === args.listing_id && o.role === 'buyer' && o.status === 'accepted' && !o.order_id)?.offer_id : undefined,
        pickupsAt: name === T.propose && S.thread ? JSON.stringify((S.thread.pickups || []).map(p => [p.pickup_id, p.status])) : undefined };
    }
  });
}
const dropConfirm = ui => { S.confirm = null; delete S.draft.approval; S.error = null; redraw(ui); };
const CONFIRM_TITLE = { [T.checkout]: 'Confirm payment', [T.payout]: 'Confirm withdrawal', [T.propose]: 'Share your home address?' };
// The second call: the code from the preview on screen. The person pressing the button is the account holder, so the
// press is the approval and is recorded as owner_confirmed; the page never asks who approved.
// Porchswap's preview speaks of "the account holder", for the Agent; the account holder reading it here is "you".
const yours = text => String(text).replace(/\bthe account holder's\b/g, 'your').replace(/\bThe account holder's\b/g, 'Your');
function confirmBox(ui, scope) {
  const c = S.confirm;
  if (!c || c.scope !== scope) return null;
  if (S.pending && S.pending.name === c.name) return note('This is the request Porchswap has not replied to yet. Retry or dismiss it above.', { 'data-confirm-waiting': c.name });
  const go = () => {
    act(ui, scope, async () => {
      const approval = { approval: 'owner_confirmed' };
      try { await commit(ui, c.name, { ...c.args, confirm: c.code, ...approval }, c.what, r => { S.confirm = null; delete S.draft.approval; c.done(r); }); }
      catch (e) {
        const again = e.code === 'preview_changed' ? previewIn(e.message, true) : null;
        if (again) {
          Object.assign(c, again, { changed: true });
          throw Object.assign(Error('Something changed since you last looked. Read it again before confirming.'), { code: 'preview_changed' });
        }
        // A stale refusal keeps the confirmation: the next press is answered with the new preview (preview_changed) or a refusal.
        if (e.code && e.code !== 'stale_version') { S.confirm = null; delete S.draft.approval; }
        throw e;
      }
    });
  };
  return el('section', { class: 'ps-sheet', 'aria-label': CONFIRM_TITLE[c.name], 'data-confirm': c.name },
    el('h3', {}, c.changed ? 'This has changed. Please check again' : CONFIRM_TITLE[c.name]),
    el('p', { class: 'ps-preview', 'data-preview': 'true' }, yours(c.text)),
    alertFor(scope),
    el('div', { class: 'form-actions' }, button('Cancel', () => dropConfirm(ui), { 'data-action': 'confirm-back' }), button(c.yes, go, { class: 'primary', 'data-action': 'confirm' })));
}

function buy(ui, scope, listing) {
  const what = 'pay for “' + listing.title + '”';
  preview(ui, scope, T.checkout, { listing_id: listing.listing_id }, what, 'Pay now', r => {
    S.flash = said(r, 'Paid. Porchswap holds the money until the handoff; your pickup code is on this order.', what);
    S.sel.orders = r.order_id; S.filter.orders = ''; S.goto = 'orders';
  });
}

// "48 hours", or "until Sat 19 Dec, 19:00" when a due time is not the usual span from now: for tickets, the event
// ends offers and payment when it comes sooner.
const span = (due, hours) => (due && Math.abs(Date.parse(due) - Date.parse(S.now) - hours * 3600000) > 60000 ? 'until ' + moment(due) : hours + ' hours');
const eventOf = (id, l) => (l || [S.listing.selling, S.listing.browse, S.offerListing, S.threadListing, ...S.mine, ...S.browse].find(x => x && x.listing_id === id))?.ticket?.event_at || null;
// When the buyer would have to pay by if the offer were accepted now.
const payByNow = (id, l) => { const ev = eventOf(id, l); return ev && Date.parse(ev) < Date.parse(S.now) + 24 * 3600000 ? ev : null; };
// One offer with what can be done about it: used on a listing and on the Offers page.
// The newer offer of the same side that took this one's place, when that is how it ended.
const replacedBy = o => (o.status === 'countered' ? S.offers.find(x => x.counter_of === o.offer_id && x.made_by === o.made_by) || null : null);
// How an open offer compares with the price asked.
function asking(o, listing) {
  const price = listing ? listing.price_cents : null;
  if (price === null || price === undefined || !['pending', 'accepted'].includes(o.status)) return null;
  const gap = price - o.amount_cents;
  return el('span', { class: 'ps-muted' }, gap > 0 ? money(gap) + ' under the ' + money(price) + ' asked' : gap < 0 ? money(-gap) + ' over the ' + money(price) + ' asked' : 'The price asked');
}
// What became of an offer, said after "Blake offered $35.00".
function offerState(o) {
  const name = firstName(o.member_name), newer = replacedBy(o);
  if (newer) return 'Changed to ' + money(newer.amount_cents) + (o.closed_at ? ' on ' + moment(o.closed_at) : '') + '.';
  if (o.status === 'pending') return 'Expires ' + fromNow(o.expires_at) + ' · ' + moment(o.expires_at);
  if (o.status === 'accepted') {
    if (o.order_id) {
      // What became of the order the offer was paid with.
      const r = S.orders.find(x => x.order_id === o.order_id), on = r?.closed_at ? ' on ' + moment(r.closed_at) : '';
      if (r?.status === 'cancelled') return 'Accepted and paid. The order was cancelled' + on + ' and the money refunded.';
      if (r?.status === 'expired') return 'Accepted and paid. Nobody handed it over in time, so the order ended' + on + ' with a refund.';
      if (r?.status === 'completed') return 'Accepted and paid. Handed over' + on + '.';
      return 'Accepted and paid.';
    }
    return (o.role === 'buyer' ? 'Pay ' : name + ' has to pay ') + fromNow(o.pay_by) + ' · by ' + moment(o.pay_by) + '. The listing is held until then.';
  }
  const ending = { declined: 'Declined', countered: 'Answered with a counter-offer', withdrawn: 'Withdrawn', expired: 'Expired without an answer', lapsed: 'Not paid in time' }[o.status];
  return ending + (o.closed_reason ? ' because ' + label(OFFER_CLOSED, o.closed_reason) : '') + (o.closed_at ? ' on ' + moment(o.closed_at) : '') + '.';
}
// Whether the listing of an offer is held for someone other than that offer's buyer, as far as the page has read.
function heldElsewhere(o) {
  if (S.orders.some(x => x.listing_id === o.listing_id && x.status === 'held')) return true;
  const read = [S.listing.selling, S.listing.browse, S.offerListing].find(l => l && l.listing_id === o.listing_id);
  if (read) return read.status === 'pending' && read.held_for !== (o.role === 'seller' ? o.member_id : S.account.member_id);
  return S.offers.some(x => x.listing_id === o.listing_id && x.offer_id !== o.offer_id && x.status === 'accepted' && !x.order_id);
}
function offerBlock(ui, o, listing) {
  const scope = 'offer:' + o.offer_id, name = firstName(o.member_name), answer = ui.has(T.respond), actions = el('div', { class: 'actions' });
  const blocked = S.account.blocked.some(b => b.member_id === o.member_id), held = o.status === 'pending' && heldElsewhere(o);
  const why = blocked && o.status === 'pending' ? 'You have blocked ' + name + '. Unblock them to ' + (o.made_by === 'member' ? 'accept or counter; declining still works.' : 'change the amount; withdrawing still works.')
    : blocked && o.status === 'accepted' && !o.order_id ? 'You have blocked ' + name + '. ' + (o.role === 'buyer' ? 'Unblock them to pay.' : 'They cannot pay while they are blocked.')
      : held && o.made_by === 'member' ? 'The listing is held for another buyer, so this offer can be accepted only if that hold ends.'
        : held && o.made_by === 'owner' ? 'The listing is held for another buyer, so ' + (o.role === 'seller' ? name + ' can accept this only if that hold ends.' : 'your offer waits until that hold ends.') : null;
  const respond = (action, what, flash, extra = {}, more = () => '') => (S.acting || sending({ key: 'accept:' + o.offer_id, was: o.status }), act(ui, scope, () => commit(ui, T.respond, { offer_id: o.offer_id, action, ...extra }, what, r => {
    S.flash = said(r, flash + more(r), what); delete S.draft['counter:' + o.offer_id];
    if (r.counter_offer && S.sel.offers === o.offer_id) S.sel.offers = r.counter_offer.offer_id;
  })));
  if (o.status === 'pending' && answer) {
    if (o.made_by === 'member') {
      if (!blocked && !held) actions.append(button('Accept ' + money(o.amount_cents), () => ask(ui, 'accept:' + o.offer_id), { class: 'primary', 'data-action': 'accept-offer' }));
      if (!blocked) actions.append(button('Counter', () => ask(ui, 'counter:' + o.offer_id), { 'data-action': 'counter-offer' }));
      actions.append(button('Decline', () => respond('decline', 'decline ' + name + '’s offer', 'Offer declined.'), { 'data-action': 'decline-offer' }));
    } else {
      if (!blocked) actions.append(button('Change amount', () => ask(ui, 'counter:' + o.offer_id), { 'data-action': 'counter-offer' }));
      actions.append(button('Withdraw', () => respond('withdraw', 'withdraw your offer', 'Offer withdrawn.'), { 'data-action': 'withdraw-offer' }));
    }
  }
  if (o.status === 'accepted' && o.role === 'buyer' && !o.order_id && !blocked && ui.has(T.checkout) && listing && S.confirm?.scope !== scope) {
    actions.append(button('Pay ' + money(o.amount_cents), () => buy(ui, scope, listing), { class: 'primary', 'data-action': 'pay-offer' }));
  }
  let panel = askBox(ui, 'accept:' + o.offer_id,
    o.role === 'seller' ? 'Accept ' + money(o.amount_cents) + ' from ' + name + '? The listing is held for them ' + (payByNow(o.listing_id, listing) ? 'until the event, ' + moment(payByNow(o.listing_id, listing)) + ',' : 'for 24 hours') + ' while they pay, and no other offer on it can be accepted meanwhile.'
      : 'Accept ' + name + '’s price of ' + money(o.amount_cents) + '? You then have ' + span(payByNow(o.listing_id, listing), 24) + ' to pay.',
    'Accept offer', () => respond('accept', 'accept the offer of ' + money(o.amount_cents), 'Offer accepted.', {}, r => (o.role === 'buyer' ? ' Pay ' + (span(r.offer?.pay_by, 24) === '24 hours' ? 'within 24 hours.' : span(r.offer?.pay_by, 24) + '.') : ' ' + name + ' has ' + span(r.offer?.pay_by, 24) + ' to pay.')));
  if (S.panel?.key === 'counter:' + o.offer_id) {
    const d = draft('counter:' + o.offer_id, () => ({ amount: '' })), problem = problemLine();
    const send = () => {
      const amount = cents(d.amount);
      const theirs = o.made_by === 'member';
      problem.textContent = amount === null ? amountProblem(d.amount, '75 or 75.50') : amount === o.amount_cents ? 'That is the amount already offered.'
        : theirs && o.role === 'seller' && amount < o.amount_cents ? 'That is less than the ' + money(o.amount_cents) + ' ' + name + ' offered. To sell at ' + money(o.amount_cents) + ', accept the offer.'
        : theirs && o.role === 'buyer' && amount > o.amount_cents ? 'That is more than the ' + money(o.amount_cents) + ' ' + name + ' asked for. To pay ' + money(o.amount_cents) + ', accept the offer.'
        : o.list_price_cents !== null && amount > o.list_price_cents ? (o.role === 'seller' ? 'That is more than your asking price of ' + money(o.list_price_cents) + '. To ask for more, change the price with Edit.' : 'That is more than the ' + money(o.list_price_cents) + ' asked. To pay the asking price, use Buy now.') : '';
      if (problem.textContent) return;
      sending(S.panel); S.panel = null;
      respond('counter', (o.made_by === 'owner' ? 'change your offer to ' : 'counter with ') + money(amount), 'Sent ' + money(amount) + '.', { amount_cents: amount }, r => ' ' + name + ' has ' + span(r.counter_offer?.expires_at, 48) + ' to answer.');
    };
    panel = box(o.made_by === 'owner' ? 'Change your offer' : 'Counter-offer', { 'data-ask': 'counter:' + o.offer_id },
      note((o.made_by === 'owner' ? 'Replaces your offer of ' : 'Answers ' + name + '’s offer of ') + money(o.amount_cents) + (listing?.price_cents ? '. Listed at ' + money(listing.price_cents) : '') + '.'),
      el('div', { class: 'ps-inline' }, dollarBox(onEnter(bind(d, 'amount', el('input', { type: 'text', inputmode: 'decimal', 'data-field': 'counter-amount', 'aria-label': 'Amount in dollars', placeholder: '0.00' })), send)),
        button('Send', send, { class: 'primary', 'data-action': 'send-counter' }), button('Cancel', () => closePanel(ui))), problem);
  }
  return el('div', { class: 'ps-offer', 'data-offer-id': o.offer_id, 'data-offer-status': o.status },
    el('div', { class: 'ps-offer-top' }, face(o.made_by === 'owner' ? S.account.name : o.member_name, 'small', o.made_by === 'owner' ? S.account.member_id : o.member_id),
      el('strong', {}, o.made_by === 'owner' ? (o.role === 'seller' ? 'You offered ' + firstName(o.member_name) + ' ' : 'You offered ') + money(o.amount_cents) : firstName(o.member_name) + ' offered ' + money(o.amount_cents)),
      chip(replacedBy(o) ? 'Replaced' : label(OFFER_STATUS, o.status), replacedBy(o) ? 'off' : TONE[o.status])),
    el('p', { class: 'ps-offer-text' }, asking(o, listing), el('span', {}, offerState(o))),
    why ? note(why, { 'data-offer-note': blocked ? 'blocked' : 'held' }) : null,
    !answer && o.status === 'pending' ? note('Answering offers is not allowed for this account.', { 'data-unavailable': 'true' }) : null,
    actions.children.length ? actions : null, panel, confirmBox(ui, scope) || alertFor(scope));
}

// What a conversation, an offer or an order is about: the listing as a small card that opens it.
function listingChip(ui, id, title, words, sellerId) {
  const l = [S.threadListing, S.orderListing, S.listing.selling, S.listing.browse, S.offerListing, ...S.mine, ...S.browse].find(x => x && x.listing_id === id) || null;
  const heldName = l?.mine && l.held_for ? [...S.offers, ...S.threads, ...S.orders].find(x => x.member_id === l.held_for && x.member_name)?.member_name || S.heldName : null;
  const state = !l ? null : l.status !== 'pending' ? statusWord(l) : l.held_for === S.account?.member_id ? 'On hold for you' : l.mine && l.held_for ? (heldName ? 'On hold for ' + firstName(heldName) : 'On hold') : 'On hold for another buyer';
  return el('button', { type: 'button', class: 'ps-strip', 'data-open-listing': id, onclick: () => openListing(ui, id) }, pic(l ? refOf(l) : ref(id, title, sellerId, categoryKnown(id)), 'thumb'),
    el('span', {}, el('strong', {}, title), el('span', { class: 'ps-muted' }, [words, l && l.price_cents !== null ? money(l.price_cents) : null, state].filter(Boolean).join(' · '))), icon('next', 16));
}

// A message box for one member about one listing.
function composer(ui, listingId, memberId, name) {
  if (!ui.has(T.send)) return note('Sending messages is not allowed for this account.', { 'data-unavailable': 'true' });
  const key = 'message:' + listingId + ':' + memberId, d = draft(key, () => ({ text: '' })), problem = problemLine();
  const text = bind(d, 'text', el('textarea', { rows: '1', maxlength: '2000', 'data-field': 'message-text', 'aria-label': 'Message to ' + name, placeholder: 'Message ' + firstName(name) }));
  // "Write a message first" goes away as soon as there is something to send.
  text.addEventListener('input', () => { if (problem.textContent && d.text.trim()) problem.textContent = ''; });
  const send = () => {
    const body = d.text.trim();
    // Direction marks and zero-width characters alone draw nothing: that is no message.
    problem.textContent = !body.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim() ? 'Write a message first.' : body.length > 2000 ? 'A message can be up to 2,000 characters.' : '';
    if (problem.textContent) return;
    act(ui, 'message', () => commit(ui, T.send, { listing_id: listingId, member_id: memberId, text: body }, 'send a message to ' + firstName(name), r => {
      delete S.draft[key]; S.sel.messages = r.thread_id; S.showNewest = r.message_id || r.message?.message_id || null; S.flash = said(r, 'Message sent. It cannot be edited or recalled.', 'send a message to ' + firstName(name));
    }));
  };
  return el('div', { class: 'ps-composer-wrap', 'data-composer': key }, el('div', { class: 'ps-composer' }, text,
    el('button', { type: 'button', class: 'primary ps-send', title: 'Send', 'data-action': 'send-message', onclick: send }, icon('send', 18), el('span', { class: 'ps-sr' }, 'Send'))), problem, alertFor('message'));
}

function reportBox(ui) {
  const p = S.panel;
  if (p?.key !== 'report') return null;
  const d = draft('report', () => ({ reason: 'scam', details: '' })), problem = problemLine();
  const send = () => {
    problem.textContent = d.details.trim().length > 1000 ? 'The details can be up to 1,000 characters.' : '';
    if (problem.textContent) return;
    act(ui, 'report', () => commit(ui, T.report, { target_type: p.type, target_id: p.id, reason: d.reason, ...(d.details.trim() ? { details: d.details.trim() } : {}) }, 'report ' + p.what, r => {
      S.panel = null; delete S.draft.report; S.flash = said(r, 'Report sent. Reporting does not block the member or remove anything.', 'report ' + p.what);
    }));
  };
  const shown = box('Report ' + p.what, { 'data-ask': 'report' },
    p.quote ? el('blockquote', { class: 'ps-quote', 'data-reported': p.id }, p.quote.length > 300 ? p.quote.slice(0, 300).trimEnd() + '…' : p.quote) : null,
    field('Reason', bind(d, 'reason', options(Object.entries(REPORT_REASON), { 'data-field': 'report-reason' }))),
    field('Details (optional)', bind(d, 'details', el('textarea', { rows: '3', maxlength: '1000', 'data-field': 'report-details' }))),
    problem, alertFor('report'), el('div', { class: 'form-actions' }, button('Cancel', () => closePanel(ui)), button('Send report', send, { class: 'primary', 'data-action': 'send-report' })));
  if (p.fresh) { delete p.fresh; requestAnimationFrame(() => shown.scrollIntoView({ block: 'nearest' })); }
  return shown;
}
const reporting = (ui, type, id, what, quote = null) => { if (S.busy) return; S.panel = { key: 'report', type, id, what, quote, fresh: true }; delete S.draft.report; keepTop(); redraw(ui); };

function blockControls(ui, member) {
  if (!ui.has(T.block)) return [];
  const name = firstName(member.name), key = 'block:' + member.member_id;
  const set = blocked => act(ui, 'block', () => commit(ui, T.block, { member_id: member.member_id, blocked }, (blocked ? 'block ' : 'unblock ') + name, r => {
    S.flash = said(r, blocked ? name + ' is blocked.' : name + ' is no longer blocked.', (blocked ? 'block ' : 'unblock ') + name);
  }));
  return [member.blocked ? quiet('ban', 'Unblock ' + name, () => set(false), { 'data-action': 'unblock' }) : quiet('ban', 'Block ' + name, () => ask(ui, key), { 'data-action': 'block' }),
    askBox(ui, key, 'Block ' + member.name + '? Their messages are hidden, their listings leave your search, and their new offers, pickups and checkouts are refused until you unblock them. An order already paid can still be handed over or cancelled.', 'Block ' + name, () => set(true))];
}
// "4.3 (17) · 14 sales · Riverside": each part stays whole, and a line breaks before a separator, never after one.
function metaLine(tag, attrs, ...parts) {
  return el(tag, { class: 'ps-person-meta ps-meta-line', ...attrs }, ...parts.filter(Boolean).map((x, i) => el('span', { class: 'ps-meta-part' }, i ? ' · ' : null, x)));
}
function memberCard(ui, m, fallback) {
  if (!m) return fallback ? el('div', { class: 'ps-person' }, face(fallback), el('div', {}, el('strong', {}, fallback))) : null;
  return el('div', { class: 'ps-person', 'data-member-id': m.member_id }, face(m.name, 'big', m.member_id),
    el('div', {}, el('strong', {}, m.name, m.blocked ? chip('Blocked by you', 'bad') : null),
      metaLine('span', {}, rating(m), plural(m.sales_count, 'sale'), m.neighborhood),
      el('span', { class: 'ps-person-meta' }, 'Joined ' + monthYear(m.joined_at)),
      m.about ? el('span', { class: 'ps-person-about' }, m.about) : null));
}

// The fields of a listing, for a new one and for an edit.
function listingDraft(l) {
  const t = l?.ticket;
  return {
    title: l?.title || '', description: l?.description || '', category: l?.category || '', condition: l?.condition || '', price: dollars(l?.price_cents),
    event_name: t?.event_name || '', venue: t?.venue || '', event_date: t ? dateIn(t.event_at) : '', event_time: t ? clockIn(t.event_at) : '', seats: t?.seats || '',
    quantity: t ? String(t.quantity) : '', face: t ? dollars(t.face_value_cents) : ''
  };
}
// Which listing field each form field carries.
const CARRIES = { title: 'title', description: 'description', category: 'category', condition: 'condition', price: 'price_cents', event_name: 'ticket', venue: 'ticket', event_date: 'ticket', event_time: 'ticket', seats: 'ticket', quantity: 'ticket', face: 'ticket' };
// An edit remembers what the listing said when it was opened (`base`). A field the person has not touched follows the
// listing when it changes elsewhere meanwhile (the Agent, another tab), and the form says so; only the fields the person
// did touch are sent, so nothing changed elsewhere is put back.
function freshen(d, l) {
  const now = listingDraft(l), base = d.base || (d.base = { ...now });
  for (const name of Object.keys(now)) {
    if (now[name] === base[name]) continue;
    if (d[name] === base[name]) { d[name] = now[name]; d.moved = [...new Set([...(d.moved || []), name])]; }
    else if (d[name] !== now[name]) d.clash = [...new Set([...(d.clash || []), name])];   // typed here and changed elsewhere too: said, and the typed value kept
    base[name] = now[name];   // changed elsewhere to just what was typed here: nothing to say
  }
  // A field said to clash that now holds what the listing holds (typed back, or changed elsewhere to it) clashes no more.
  if (d.clash) d.clash = d.clash.filter(name => d[name] !== now[name]);
}
// The form's fields as the clash and change notes name them, and the value the listing now has in each.
const FORM_FIELD = { title: 'title', description: 'description', category: 'category', condition: 'condition', price: 'price', event_name: 'event', venue: 'venue', event_date: 'event date', event_time: 'event time', seats: 'seats', quantity: 'number of tickets', face: 'face value' };
function formValue(name, l) {
  const t = l.ticket;
  if (name === 'price') return l.price_cents === null ? 'no price' : money(l.price_cents);
  if (name === 'category') return l.category ? label(CATEGORY, l.category) : 'no category';
  if (name === 'condition') return l.condition ? label(CONDITION, l.condition) : 'no condition';
  if (name === 'face') return t ? money(t.face_value_cents) : 'none';
  if (name === 'quantity') return t ? String(t.quantity) : 'none';
  if (name === 'event_date' || name === 'event_time') return t ? moment(t.event_at) : 'none';
  const text = CARRIES[name] === 'ticket' ? t?.[name] : l[name];
  return text ? '“' + text + '”' : 'nothing';
}
// What the form asks Porchswap for. With a listing, only the fields the person changed, where they differ from it.
function listingArgs(d, l) {
  const kept = (name, typed) => (l && typed === l[name] ? typed : typed.trim());   // untouched text is not re-sent trimmed
  const title = kept('title', d.title), description = kept('description', d.description), price = d.price.trim() === '' ? null : cents(d.price);
  if (!title.trim()) return { problem: 'A listing needs a title.' };
  if (title.length > 120) return { problem: 'A title can be up to 120 characters.' };
  if (description.length > 4000) return { problem: 'A description can be up to 4,000 characters.' };
  if (d.price.trim() !== '' && price === null) return { problem: amountProblem(d.price, '85 or 85.50').replace('The amount', 'The price').replace('Enter an amount', 'Enter the price') };
  let ticket = null;
  if (d.category === 'event_tickets') {
    const filled = [d.event_name, d.venue, d.event_date, d.event_time, d.seats, d.quantity, d.face].map(v => String(v).trim() !== '');
    if (filled.some(Boolean)) {
      if (!filled.every(Boolean)) return { problem: 'Fill in every ticket field, or leave them all empty.' };
      const at = instantIn(d.event_date, d.event_time), quantity = Number(d.quantity), face = cents(d.face, 0);
      if (at.error) return { problem: at.error };
      if ([d.event_name, d.venue, d.seats].some(v => v.trim().length > 200)) return { problem: 'The event, the venue and the seats can be up to 200 characters each.' };
      if (!(l?.ticket && Date.parse(l.ticket.event_at) === Date.parse(at.iso)) && Date.parse(at.iso) <= Date.parse(S.now)) return { problem: 'The event has to start after ' + when(S.now) + '.' };
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) return { problem: 'A listing sells 1 to 20 tickets together.' };
      if (face === null) return { problem: amountProblem(d.face, '120 or 120.50', 0).replace('The amount', 'The face value').replace('Enter an amount in dollars', 'Enter the face value of all the tickets together in dollars') };
      const same = l?.ticket && Date.parse(l.ticket.event_at) === Date.parse(at.iso);
      ticket = { event_name: d.event_name.trim(), venue: d.venue.trim(), event_at: same ? l.ticket.event_at : at.iso, seats: d.seats.trim(), quantity, face_value_cents: face };
    }
  }
  const want = { title, description, category: d.category || null, condition: d.condition || null, price_cents: price, ticket };
  if (l && l.status === 'active') {
    const lacks = [!want.description.trim() && 'a description', !want.category && 'a category', !want.condition && 'a condition', want.price_cents === null && 'a price', want.category === 'event_tickets' && !want.ticket && 'the ticket details'].filter(Boolean);
    if (lacks.length) return { problem: 'A listing that is for sale has to keep ' + lacks.join(', ').replace(/, ([^,]*)$/, ' and $1') + '. Fill ' + (lacks.length === 1 && !lacks[0].endsWith('details') ? 'it' : 'them') + ' in, or take the listing down first.' };
  }
  if (!l) return { args: Object.fromEntries(Object.entries(want).filter(([key, value]) => value !== null && value !== '')) };
  const touched = new Set(Object.keys(CARRIES).filter(name => !d.base || d[name] !== d.base[name]).map(name => CARRIES[name]));
  if (touched.has('category') && d.category !== 'event_tickets') touched.add('ticket');   // moving out of tickets clears their details
  const args = Object.fromEntries(Object.entries(want).filter(([key, value]) => touched.has(key) && JSON.stringify(value) !== JSON.stringify(l[key])));
  return Object.keys(args).length ? { args } : { problem: 'Nothing has been changed.' };
}
function listingForm(ui, key, l) {
  const d = draft(key, () => ({ ...listingDraft(l), base: l ? listingDraft(l) : null })), problem = problemLine();
  if (l) freshen(d, l);
  const and = list => list.join(', ').replace(/, ([^,]*)$/, ' and $1');
  const names = list => and(list.map(f => FORM_FIELD[f]));
  const typed = l && d.kept ? Object.keys(FORM_FIELD).filter(f => d.base && d[f] !== d.base[f]) : [];
  const kept = typed.length ? note('Still here from before, not saved yet: ' + and(typed.map(f => FORM_FIELD[f])) + '. Save changes sends ' + (typed.length > 1 ? 'them' : 'it') + '; Cancel drops ' + (typed.length > 1 ? 'them' : 'it') + '.', { 'data-kept': typed.join(' ') }) : null;
  const moved = d.moved?.length || d.clash?.length ? note([
    d.moved?.length ? 'Changed elsewhere while you were editing: ' + names(d.moved) + '. The form shows the new ' + (d.moved.length > 1 ? 'values' : 'value') + '.' : '',
    d.clash?.length ? capital(names(d.clash)) + (d.clash.length > 1 || d.clash[0] === 'seats' ? ' were' : ' was') + ' also changed elsewhere, to ' + and(d.clash.map(f => formValue(f, l))) + '. Save changes replaces ' + (d.clash.length > 1 ? 'those' : 'that') + ' with what you typed.' : ''
  ].filter(Boolean).join(' '), { 'data-changed-elsewhere': [...new Set([...(d.moved || []), ...(d.clash || [])].map(f => CARRIES[f]))].join(' ') }) : null;
  const text = (name, attrs) => onEnter(bind(d, name, el('input', { type: 'text', 'data-field': name, ...attrs })), () => save());
  const category = bind(d, 'category', options([['', 'Choose one'], ...Object.entries(CATEGORY)], { 'data-field': 'category' }));
  category.addEventListener('change', () => redraw(ui));
  const tickets = d.category !== 'event_tickets' ? null : el('fieldset', { class: 'ps-fieldset', 'data-ticket-fields': 'true' }, el('legend', {}, 'Tickets'),
    el('div', { class: 'ps-two' }, field('Event', text('event_name', { maxlength: '200' })), field('Venue', text('venue', { maxlength: '200' }))),
    el('div', { class: 'ps-two' }, field('Date', bind(d, 'event_date', el('input', { type: 'date', 'data-field': 'event_date' }))),
      field('Time (' + zoneName() + ')', bind(d, 'event_time', el('input', { type: 'time', 'data-field': 'event_time' })))),
    el('div', { class: 'ps-two' }, field('Seats', text('seats', { maxlength: '200' })), field('Number of tickets', bind(d, 'quantity', el('input', { type: 'number', min: '1', max: '20', 'data-field': 'quantity' }))),
      field('Face value', dollarBox(text('face', { inputmode: 'decimal', placeholder: '0.00' })), 'For all the tickets together')));
  const save = () => {
    const out = listingArgs(d, l);
    problem.textContent = out.problem || '';
    if (out.problem) return;
    if (l) {
      act(ui, 'form', () => commit(ui, T.update, { listing_id: l.listing_id, ...out.args }, 'edit “' + l.title + '”', r => {
        delete S.draft[key]; S.panel = null; S.flash = said(r, 'Saved: ' + r.changed.map(f => label(FIELD, f).toLowerCase()).join(', ') + '.', 'edit “' + l.title + '”');
      }));
    } else {
      act(ui, 'form', () => commit(ui, T.create, out.args, 'save the draft “' + out.args.title + '”', r => {
        delete S.draft[key]; S.panel = null; S.sel.selling = S.pin.selling = r.listing_id; S.filter.status = '';
        S.flash = said(r, 'Draft saved. Nobody else sees it until you publish it.', 'save the draft “' + out.args.title + '”');
      }));
    }
  };
  return el('div', { class: 'fields', 'data-form': key }, kept, moved,
    field('Title', text('title', { maxlength: '120', placeholder: 'What are you selling?' })),
    field('Description', bind(d, 'description', el('textarea', { rows: '5', maxlength: '4000', 'data-field': 'description', placeholder: 'Size, age, any wear, what is included' }))),
    el('div', { class: 'ps-two' }, field('Category', category), field('Condition', bind(d, 'condition', options([['', 'Choose one'], ...Object.entries(CONDITION)], { 'data-field': 'condition' }))),
      field('Price', dollarBox(text('price', { inputmode: 'decimal', placeholder: '0.00' })))),
    tickets, problem, alertFor('form'),
    el('div', { class: 'form-actions' }, button('Cancel', () => { delete S.draft[key]; closePanel(ui); }, { 'data-action': 'form-cancel' }), button(l ? 'Save changes' : 'Save draft', save, { class: 'primary', 'data-action': 'form-save' })));
}

// ---- listings: browsing and buying -----------------------------------------

// The top of a listing: its picture, title, price and where it stands. The title is the page's only h2.
function listingTop(l, ...extra) {
  return el('header', { class: 'ps-hero' }, pic(refOf(l), 'hero', l.title),
    el('div', { class: 'ps-hero-text' }, el('h2', {}, l.title),
      el('p', { class: 'ps-price' + (l.price_cents === null ? ' none' : ''), 'data-price': String(l.price_cents) }, l.price_cents === null ? 'No price yet' : money(l.price_cents)),
      el('p', { class: 'ps-status' }, chip(statusWord(l), TONE[l.status], { 'data-listing-status': l.status }),
        l.closed_reason && l.closed_reason !== 'removed' ? el('span', {}, label(LISTING_CLOSED, l.closed_reason)) : null, ...extra.filter(Boolean).map(text => el('span', {}, text)))));
}
// What a listing is, in a line; tickets get their own block.
function listingSpecs(l) {
  const t = l.ticket, words = [l.condition ? label(CONDITION, l.condition) + ' condition' : null, l.category ? label(CATEGORY, l.category) : null].filter(Boolean);
  return [words.length ? el('p', { class: 'ps-specs' }, words.join(' · ')) : null,
    t ? el('div', { class: 'ps-ticket', 'data-ticket': 'true' }, el('strong', {}, t.event_name), el('span', {}, t.venue + ' · ' + dayTime(t.event_at)),
      el('span', { class: 'ps-muted' }, t.seats + ' · ' + plural(t.quantity, 'ticket') + ' · face value ' + money(t.face_value_cents) + ' in total')) : null];
}
const filterBar = (...controls) => el('div', { class: 'ps-filters' }, ...controls);
// A filter: the browser's own list of choices, drawn as a chip.
function chooser(ui, pairs, value, set, attrs) {
  const node = options(pairs, attrs);
  node.value = value;
  node.addEventListener('change', () => choose(ui, () => set(node.value)));
  return el('span', { class: 'ps-select' + (value && value !== pairs[0][0] ? ' on' : '') }, node);
}

// A listing as a card in a grid: its photo, the price, the title and one line under it.
function card(ui, l, meta) {
  return el('button', { type: 'button', class: 'record ps-card', 'data-listing-id': l.listing_id, 'aria-pressed': String(l.listing_id === S.sel.browse), onclick: () => openItem(ui, l.listing_id) },
    el('span', { class: 'ps-card-pic' }, pic(refOf(l), 'card')),
    el('span', { class: 'ps-card-text' }, el('span', { class: 'ps-card-title' }, l.title), el('strong', { class: 'ps-card-price' }, money(l.price_cents)),
      el('span', { class: 'ps-card-meta' }, meta || (l.mine ? 'Your listing' : l.ticket ? moment(l.ticket.event_at) : label(CONDITION, l.condition) + ' · ' + ago(l.published_at)))));
}
const openItem = (ui, id) => choose(ui, () => { S.sel.browse = S.pin.browse = id; S.member = null; });
const narrowed = () => Boolean(query() || S.filter.category || S.filter.condition || S.filter.min || S.filter.max);
const narrowedBeyondText = () => Boolean(S.filter.condition || S.filter.min || S.filter.max);
const wide = () => !matchMedia('(max-width: 760px)').matches;
// Back to the start page: no search, no filters.
function goHome(ui) {
  if (S.busy) return;
  const box = document.querySelector('.toolbar input[type=search]');
  if (box) box.value = '';
  choose(ui, () => { Object.assign(S.filter, { category: '', condition: '', min: '', max: '' }); S.sel.browse = S.pin.browse = null; S.member = null; });
}
const categoryOf = (ui, id) => choose(ui, () => { S.filter.category = id; S.sel.browse = S.pin.browse = null; S.member = null; });

// The start page: the categories, then everything for sale, newest first.
function homePage(ui) {
  // The six categories with most for sale get a picture; the others are listed after them.
  const count = id => S.browse.filter(l => l.category === id).length;
  const order = Object.entries(CATEGORY).sort((a, b) => count(b[0]) - count(a[0]) || a[1].localeCompare(b[1]));
  const tiles = el('div', { class: 'ps-cats', 'data-list': 'categories' });
  for (const [id, name] of order.slice(0, 6)) {
    const cover = PHOTOS.covers[id];
    tiles.append(el('button', { type: 'button', class: 'ps-cat', 'data-category': id, onclick: () => categoryOf(ui, id) },
      el('span', { class: 'ps-cat-pic' }, cover ? el('img', { class: 'ps-photo', src: '/' + cover, alt: '', loading: 'lazy', decoding: 'async', 'data-photo': cover }) : el('span', { class: 'ps-nophoto', 'data-cat': id }, icon(id, 40))),
      el('span', { class: 'ps-cat-name' }, name)));
  }
  const list = el('div', { class: 'ps-cards', 'data-list': 'listings' }, ...S.browse.map(l => card(ui, l)));
  if (!S.browse.length) list.append(nothing('Nothing for sale', 'Nothing is for sale near you right now.'));
  const more = el('p', { class: 'ps-more-cats' }, el('span', {}, 'More categories'),
    ...order.slice(6).map(([id, name]) => el('button', { type: 'button', class: 'ps-chip-button', 'data-category': id, onclick: () => categoryOf(ui, id) }, name)));
  return el('div', { class: 'ps-home' },
    el('section', { 'aria-label': 'Shop by category' }, el('h2', { class: 'ps-h' }, 'Shop by category'), tiles, more),
    el('section', { 'aria-label': 'For sale near you' },
      el('p', { class: 'ps-found', 'data-count': String(S.browseTotal) }, el('strong', {}, 'For sale near you'),
        el('span', {}, S.browse.length < S.browseTotal ? 'Newest ' + S.browse.length + ' of ' + S.browseTotal + ' listings' : plural(S.browseTotal, 'listing') + ' · ' + S.platform.region)),
      list));
}

// Search results: the filters in a column on the left, the results in a grid.
function searchPage(ui) {
  const f = S.filter;
  const price = (name, text) => {
    const node = el('input', { type: 'text', inputmode: 'decimal', 'data-filter': name, placeholder: text, 'aria-label': text + ' price in dollars' });
    node.value = f[name];
    node.addEventListener('change', () => choose(ui, () => { f[name] = node.value.trim(); S.pin.browse = null; }));
    return dollarBox(node);
  };
  const pick = (name, value, text, attrs) => {
    const on = f[name] === value;
    return el('button', { type: 'button', class: 'ps-pick', 'aria-pressed': String(on), disabled: on ? '' : null, ...attrs, onclick: () => choose(ui, () => { f[name] = value; S.pin.browse = null; }) }, text);
  };
  const go = el('button', { type: 'button', class: 'ps-go-price', 'data-action': 'apply-price', 'aria-label': 'Apply the price range' }, 'Go');
  go.addEventListener('click', () => {
    const typed = Object.fromEntries(['min', 'max'].map(name => [name, document.querySelector('[data-filter=' + name + ']')?.value.trim() ?? f[name]]));
    choose(ui, () => { Object.assign(f, typed); S.pin.browse = null; });
  });
  const rail = el('details', { class: 'ps-rail', 'aria-label': 'Filters', open: wide() || narrowedBeyondText() ? '' : null }, el('summary', {}, icon('next', 14), 'Filters'),
    el('h3', {}, 'Categories'),
    el('div', { class: 'ps-picks', 'data-filter': 'category' }, pick('category', '', 'All categories', { 'data-value': '' }),
      ...Object.entries(CATEGORY).map(([id, name]) => pick('category', id, name, { 'data-value': id }))),
    el('h3', {}, 'Price'),
    el('div', { class: 'ps-range' }, price('min', 'Min'), el('span', { 'aria-hidden': 'true' }, 'to'), price('max', 'Max'), go),
    el('h3', {}, 'Condition'),
    el('div', { class: 'ps-picks', 'data-filter': 'condition' }, pick('condition', '', 'Any condition', { 'data-value': '' }),
      ...Object.entries(CONDITION).map(([id, name]) => pick('condition', id, name, { 'data-value': id }))),
    narrowed() ? el('p', {}, link('Clear search and filters', () => goHome(ui), { 'data-action': 'clear-filters' })) : null);
  const list = el('div', { class: 'ps-cards', 'data-list': 'listings' }, ...S.browse.map(l => card(ui, l)));
  const lo = S.filter.min ? cents(S.filter.min, 0) : null, hi = S.filter.max ? cents(S.filter.max, 0) : null;
  if (!S.browse.length) list.append(nothing('No listings found', lo !== null && hi !== null && lo > hi ? 'The lowest price, ' + money(lo) + ', is above the highest, ' + money(hi) + '.'
    // Only what applies: words to change when words were typed, filters to widen when filters are set.
    : (query() && narrowed() && (f.category || f.condition || f.min || f.max) ? 'Try other words or wider filters.' : query() ? 'Try other words.' : f.category || f.condition || f.min || f.max ? 'Try wider filters.' : 'Nothing is for sale near you right now.')
      + (S.account?.blocked?.length ? ' Any listing from a member you have blocked is left out.' : '')));
  const bad = ['min', 'max'].filter(name => f[name] && cents(f[name], 0) === null);
  const title = query() || (f.category ? label(CATEGORY, f.category) : 'All listings');
  const found = S.browse.length < S.browseTotal ? 'Newest ' + S.browse.length + ' of ' + S.browseTotal : plural(S.browseTotal, 'result');
  return el('div', { class: 'ps-search' }, rail,
    el('section', { class: 'ps-results', 'aria-label': 'Results' },
      el('nav', { class: 'ps-crumbs', 'aria-label': 'Breadcrumb' }, link('Home', () => goHome(ui), { 'data-action': 'go-home' }), el('span', {}, '›'), el('span', {}, 'Search')),
      el('div', { class: 'ps-found', 'data-count': String(S.browseTotal) }, el('h2', {}, title), el('span', {}, S.browseTotal ? found + ' · newest first' : found)),
      bad.length ? el('p', { class: 'form-error ps-alert', role: 'alert', 'data-code': 'invalid_input' }, amountProblem(f[bad[0]], '50 or 49.99', 0).replace('The amount can be', 'A price filter can be').replace('Enter an amount in dollars', 'A price filter is an amount in dollars') + ' The one entered is ignored.') : null,
      list));
}

function browseList(ui) {
  if (!ui.has(T.search)) return denied('Searching listings');
  if (S.listing.browse || S.profile || browseGone()) return el('div', { class: 'ps-hidden-list' });
  return narrowed() ? searchPage(ui) : homePage(ui);
}

// Where a listing or a member page sits: Home, then its category.
// A listing and a member page have the whole width, so the time Porchswap was read and Refresh come up here.
function crumbs(ui, ...after) {
  return el('div', { class: 'ps-crumb-row' }, el('nav', { class: 'ps-crumbs', 'aria-label': 'Breadcrumb' },
    quiet('back', 'Back', () => back(ui), { 'data-action': 'close-listing', class: 'ps-quiet ps-back' }),
    link('Home', () => goHome(ui), { 'data-action': 'go-home' }), ...after.filter(Boolean).flatMap(x => [el('span', { 'aria-hidden': 'true' }, '›'), x])),
    asOf());
}
const asOf = () => el('div', { class: 'ps-asof' }, el('span', { 'data-clock': S.now, title: when(S.now) }, 'As of ' + moment(S.now) + ' ' + zoneShort(S.now)), refresher);

// A member's own page: who they are, and what they have for sale.
function profileView(ui) {
  const m = S.profile, block = blockControls(ui, m), name = firstName(m.name);
  const grid = el('div', { class: 'ps-cards', 'data-list': 'member-listings' }, ...S.profileListings.map(l => card(ui, l)));
  if (!S.profileListings.length) grid.append(nothing('Nothing for sale', m.blocked ? 'You have blocked ' + name + ', so their listings are not shown.' : name + ' has nothing for sale right now.'));
  return el('article', { class: 'ps-profile', 'data-member-page': m.member_id }, crumbs(ui, el('span', {}, m.name)),
    el('header', { class: 'ps-profile-head' }, face(m.name, 'huge', m.member_id),
      el('div', {}, el('h2', {}, m.name, m.blocked ? chip('Blocked by you', 'bad') : null),
        el('p', { class: 'ps-person-meta' }, 'Joined ' + monthYear(m.joined_at) + ' · ' + m.neighborhood),
        el('p', { class: 'ps-person-meta' }, rating(m), ' · ' + plural(m.sales_count, 'sale')),
        m.about ? el('p', { class: 'ps-person-about' }, m.about) : null),
      moreMenu(ui.has(T.report) ? quiet('flag', 'Report ' + name, () => reporting(ui, 'member', m.member_id, m.name), { 'data-action': 'report-member' }) : null, block[0])),
    block[1], alertFor('block'), reportBox(ui),
    el('section', { 'aria-label': 'Items for sale' }, el('h3', { class: 'ps-h' }, 'Items from ' + name, el('span', { class: 'ps-count' }, String(S.profileTotal))), grid));
}

function browseView(ui) {
  if (!ui.has(T.search)) return el('article', {}, denied('Browsing listings'));
  const l = S.listing.browse;
  if (!l) return S.profile ? profileView(ui) : browseGone() ? goneView(ui) : el('div', { 'data-listing-closed': 'true' });
  const seller = S.seller, name = firstName(l.seller.name);
  const where = crumbs(ui, l.category ? link(label(CATEGORY, l.category), () => categoryOf(ui, l.category), { 'data-action': 'crumb-category' }) : null, el('span', { class: 'ps-crumb-now' }, l.title));
  const spots = S.platform.spots || [];
  const home = l.mine ? S.account?.neighborhood : seller?.neighborhood;
  const area = l.mine ? areaMap(home, home + ', Seattle. Buyers see this area, not your address.', home + ', Seattle. Buyers see this neighborhood, not your address.')
    : seller ? areaMap(home, home + ', Seattle. The map is approximate, to keep the seller\'s location private.', home + ', Seattle. Only the neighborhood is shown, to keep the seller\'s location private.') : null;
  const below = [
    part('Description', { 'data-part': 'description' }, l.description ? el('div', { class: 'body-text' }, l.description) : note(l.mine ? 'No description yet.' : 'The seller wrote no description.')),
    part('Details', { 'data-part': 'details' }, listingSpecs(l)[1], facts(['Condition', l.condition ? label(CONDITION, l.condition) : '—'], ['Category', l.category ? label(CATEGORY, l.category) : '—'],
      l.published_at ? ['Listed', moment(l.published_at)] : null)),
    area ? part('Location', { 'data-part': 'location' }, area) : null,
    part('Meeting up', { 'data-part': 'meetup' }, note((l.category === 'event_tickets' ? 'Tickets are sent in the ticket issuer’s app. To meet in person instead, ' + (seller ? firstName(seller.name) + ' is in ' + seller.neighborhood + ', and ' : '') + 'Porchswap suggests these meetup spots:' : 'Pickups are in person. ' + (seller ? firstName(seller.name) + ' is in ' + seller.neighborhood + '. ' : '') + 'Porchswap suggests these meetup spots:')),
      spotList(spots))];
  // A photo narrower than the frame stands on a blurred copy of itself, as marketplaces show one, not on bare bands.
  const photo = pic(refOf(l), 'large', l.title);
  const gallery = el('div', { class: 'ps-gallery' }, photo.tagName === 'IMG' ? el('img', { class: 'ps-backdrop', src: photo.getAttribute('src'), alt: '', 'aria-hidden': 'true', decoding: 'async' }) : null, photo);
  const top = [el('p', { class: 'ps-price' + (l.price_cents === null ? ' none' : ''), 'data-price': String(l.price_cents) }, l.price_cents === null ? 'No price yet' : money(l.price_cents)),
    el('h2', {}, l.title),
    el('p', { class: 'ps-status' }, chip(statusWord(l), TONE[l.status], { 'data-listing-status': l.status }),
      l.closed_reason && l.closed_reason !== 'removed' ? el('span', {}, label(LISTING_CLOSED, l.closed_reason)) : null,
      l.published_at ? el('span', {}, listed(l.published_at) + (seller ? ' in ' + seller.neighborhood : '')) : null)];
  if (l.mine) {
    return el('article', { class: 'ps-item-page', 'data-listing': l.listing_id }, where,
      el('div', { class: 'ps-item-grid' }, gallery,
        el('aside', { class: 'ps-aside' }, el('section', { class: 'ps-panel', 'aria-label': 'Price' }, ...top,
          el('div', { class: 'ps-buy' }, note(l.status === 'draft' ? 'This is your draft. Nobody else can see it until you publish it.' : l.status === 'active' || l.status === 'pending' ? 'This is your listing, as buyers see it.' : 'This is your listing. Buyers no longer find it.'), button('Manage listing', () => openListing(ui, l.listing_id), { class: 'primary', 'data-action': 'manage-listing' })))),
        el('div', { class: 'ps-item-more' }, ...below)));
  }
  const offers = S.offers.filter(o => o.listing_id === l.listing_id && o.role === 'buyer');
  const open = offers.find(o => o.status === 'pending' || (o.status === 'accepted' && !o.order_id));
  const orders = S.orders.filter(o => o.listing_id === l.listing_id && o.role === 'buyer'), held = orders.find(o => o.status === 'held');
  const thread = S.threads.find(t => t.listing_id === l.listing_id && t.member_id === l.seller.member_id);
  const blocked = seller ? seller.blocked : false, forMe = l.status === 'pending' && l.held_for === S.account.member_id, scope = 'buy:' + l.listing_id;
  const block = seller ? blockControls(ui, seller) : [];

  let state = null;
  const buying = el('div', { class: 'actions' });
  if (held) state = 'You have paid for this. The order is open until the handoff.' + (blocked ? ' You have blocked ' + name + '; the order can still be completed or cancelled.' : '');
  else if (blocked) state = 'You have blocked ' + name + '. Unblock them to buy from them or to write to them.';
  else if (l.status === 'sold') state = orders.some(o => o.status === 'completed') ? 'You bought this.' : 'This has been sold.';
  else if (l.status === 'removed') state = 'This listing has been taken down.';
  else if (l.status === 'pending' && !forMe) state = open ? 'On hold for another buyer. ' + (open.made_by === 'owner' ? 'Your offer waits' : firstName(name) + '’s offer to you waits') + ' until the hold ends.' : 'On hold for another buyer. If the hold ends, it is for sale again; an offer you make now waits until then.';
  else if (open && open.status === 'accepted') state = (open.made_by === 'owner' ? 'Your offer of ' + money(open.amount_cents) + ' was accepted' : 'You accepted ' + firstName(name) + '’s offer of ' + money(open.amount_cents)) + ', and the listing is held for you. Pay by ' + moment(open.pay_by) + ' under “Offers” further down this page.';
  else if (open) state = open.made_by === 'owner' ? 'Your offer of ' + money(open.amount_cents) + ' waits for ' + firstName(name) + '’s answer. To buy at the list price instead, withdraw it under “Offers” further down this page first.' : firstName(name) + ' has offered it to you for ' + money(open.amount_cents) + '. Accept or decline that offer under “Offers” further down this page before buying at the list price.';
  else {
    if (forMe) state = name + ' is holding this for you.';
    if (ui.has(T.checkout)) buying.append(button('Buy now · ' + money(l.price_cents), () => buy(ui, scope, l), { class: 'primary', 'data-action': 'buy-now' }));
  }
  let offerForm = null;
  if (!blocked && !held && !open && (l.status === 'active' || (l.status === 'pending' && !forMe)) && ui.has(T.offer)) {
    const d = draft('offer:' + l.listing_id, () => ({ amount: '' })), problem = problemLine();
    const send = () => {
      const amount = cents(d.amount), what = 'offer ' + (amount === null ? '' : money(amount)) + ' for “' + l.title + '”';
      problem.textContent = amount === null ? amountProblem(d.amount, '75 or 75.50') : l.price_cents !== null && amount > l.price_cents ? 'That is more than the ' + money(l.price_cents) + ' asked. To pay the asking price, use Buy now.' : '';
      if (problem.textContent) return;
      act(ui, scope, () => commit(ui, T.offer, { listing_id: l.listing_id, amount_cents: amount }, what, r => {
        delete S.draft['offer:' + l.listing_id]; S.flash = said(r, 'Offer of ' + money(amount) + ' sent. ' + name + ' has ' + span(r.offer?.expires_at, 48) + ' to answer.', what);
      }));
    };
    offerForm = el('div', { 'data-offer-form': l.listing_id }, el('div', { class: 'ps-inline' },
      dollarBox(onEnter(bind(d, 'amount', el('input', { type: 'text', inputmode: 'decimal', 'data-field': 'offer-amount', 'aria-label': 'Your offer in dollars', placeholder: 'Your offer' })), send)),
      button('Make offer', send, { 'data-action': 'make-offer' })), problem);
  }
  const closed = S.confirm?.scope === scope;
  const sellerRow = el('div', { class: 'ps-with-more' },
    el('button', { type: 'button', class: 'ps-seller', 'data-open-profile': l.seller.member_id, onclick: () => choose(ui, () => { S.member = l.seller.member_id; S.sel.browse = S.pin.browse = null; }) },
      memberCard(ui, seller, l.seller.name)),
    moreMenu(ui.has(T.report) ? quiet('flag', 'Report listing', () => reporting(ui, 'listing', l.listing_id, 'the listing “' + l.title + '”'), { 'data-action': 'report-listing' }) : null, block[0]));
  return el('article', { class: 'ps-item-page', 'data-listing': l.listing_id }, where,
    el('div', { class: 'ps-item-grid' }, gallery,
      el('aside', { class: 'ps-aside' },
        el('section', { class: 'ps-panel', 'aria-label': 'Price' }, ...top,
          el('section', { class: 'ps-buy', 'aria-label': 'Buy this', 'data-buy': l.listing_id }, state ? el('p', { class: 'ps-state', 'data-buy-state': 'true' }, state) : null,
            closed ? null : buying.children.length ? buying : null, closed ? null : offerForm,
            !ui.has(T.checkout) && !ui.has(T.offer) ? note('Buying and offering are not allowed for this account.', { 'data-unavailable': 'true' }) : null,
            confirmBox(ui, scope) || alertFor(scope))),
        el('section', { class: 'ps-panel', 'aria-label': 'Seller' }, heading('Seller'), sellerRow, block[1], alertFor('block'), reportBox(ui)),
        el('section', { class: 'ps-panel', 'aria-label': 'Message ' + name, 'data-message-seller': l.seller.member_id }, heading('Message ' + name),
          thread ? el('p', {}, link('Open your conversation (' + plural(thread.message_count + (thread.hidden_messages || 0), 'message') + ')', () => openRecord(ui, 'messages', thread.thread_id), { 'data-open-thread': thread.thread_id })) : null,
          blocked ? note('You cannot write to a member you have blocked.') : composer(ui, l.listing_id, l.seller.member_id, l.seller.name))),
      el('div', { class: 'ps-item-more' }, ...below,
        offers.length ? part('Offers', {}, offers.map(o => offerBlock(ui, o, l))) : null,
        orders.length ? part('Your orders', {}, orders.map(o => el('div', { class: 'ps-line' }, link('Order ' + orderNo(o.order_id) + ' · ' + money(o.amount_cents), () => openRecord(ui, 'orders', o.order_id), { 'data-open-order': o.order_id }), chip(label(ORDER_STATUS, o.status), TONE[o.status])))) : null)));
}

// ---- the member's own listings ---------------------------------------------

function sellingList(ui) {
  if (!ui.has(T.search)) return denied('Reading your listings');
  const list = el('div', { class: 'ps-list', 'data-list': 'my-listings' });
  for (const l of S.mine) {
    const offers = S.offers.filter(o => o.listing_id === l.listing_id && o.status === 'pending' && o.made_by === 'member').length;
    list.append(item({ 'data-listing-id': l.listing_id, 'aria-pressed': String(l.listing_id === S.sel.selling && S.panel?.key !== 'new-listing') },
      () => choose(ui, () => { S.sel.selling = S.pin.selling = l.listing_id; S.open.selling = true; }), pic(refOf(l), 'thumb'), l.title,
      [chip(statusWord(l), TONE[l.status]), offers ? el('strong', { class: 'ps-todo' }, plural(offers, 'offer') + ' to answer') : null],
      // How long ago it was listed, while it is listed. Beside "Sold" or "Taken down" that age would read as when it
      // ended, which the search does not carry; the listing's own page says when.
      [l.price_cents === null ? null : el('strong', { class: 'ps-item-price' }, money(l.price_cents)), ['sold', 'removed'].includes(l.status) || !l.published_at ? null : ago(l.published_at)]));
  }
  if (!S.mine.length) list.append(nothing('No listings here', query() || S.filter.status ? 'Nothing of yours matches.' : 'Use “Sell an item” to write your first listing.'));
  return el('div', {}, goneLine('selling'),
    filterBar(chooser(ui, [['', 'All statuses'], ...Object.entries(LISTING_STATUS)], S.filter.status, v => { S.filter.status = v; S.pin.selling = null; }, { 'data-filter': 'status', 'aria-label': 'Status' }),
      S.mine.length < S.mineTotal ? el('span', { class: 'ps-result' }, 'Newest ' + S.mine.length + ' of ' + S.mineTotal) : null), list);
}

const TICKET_FIELD = { event_name: 'event', venue: 'venue', event_at: 'time', seats: 'seats', quantity: 'number of tickets', face_value_cents: 'face value' };
// Porchswap keeps a ticket's old and new details as JSON text; the line names the parts that differ.
function ticketChange(from, to) {
  const read = text => { try { return text ? JSON.parse(text) : null; } catch { return null; } };
  const a = read(from), b = read(to), shown = (key, v) => (key === 'event_at' ? when(v) : key === 'face_value_cents' ? money(v) : key === 'quantity' ? String(v) : '“' + v + '”');
  if (!a || !b) return 'Ticket details: ' + (a ? 'removed' : b ? 'added' : 'changed');
  const parts = Object.keys(TICKET_FIELD).filter(key => a[key] !== b[key]).map(key => TICKET_FIELD[key] + ' ' + shown(key, a[key]) + ' → ' + shown(key, b[key]));
  return 'Ticket ' + (parts.join(', ') || 'details changed');
}
function historyLine(h, l) {
  const value = (f, v) => (v === null || v === '' ? 'nothing' : f === 'price_cents' ? money(v) : f === 'category' ? label(CATEGORY, v) : f === 'condition' ? label(CONDITION, v) : '“' + v + '”');
  const changes = h.fields.map(f => (f.field === 'ticket' ? ticketChange(f.from, f.to) : label(FIELD, f.field) + ': ' + value(f.field, f.from) + ' → ' + value(f.field, f.to))).join('; ');
  return el('li', {}, el('span', { class: 'ps-muted' }, moment(h.at)), el('span', {}, (h.change === 'removed' && l && !l.published_at ? 'Discarded' : label(HISTORY, h.change)) + (h.by === 'owner' ? '' : ' by Porchswap') + (changes ? ' · ' + changes : '')));
}

function sellingView(ui) {
  if (!ui.has(T.search)) return el('article', {}, denied('Reading your listings'));
  if (S.panel?.key === 'new-listing') {
    return el('article', { 'data-new-listing': 'true' }, crumb(ui, 'selling', 'My listings'), el('h2', {}, 'Sell an item'),
      ui.has(T.create) ? [note('Only a title is needed to save a draft.'), listingForm(ui, 'new-listing', null)] : note('Putting an item up for sale is not allowed for this account.', { 'data-unavailable': 'true' }));
  }
  const l = S.listing.selling;
  if (!l) return nothing('No listing selected', ui.has(T.create) ? 'Use “Sell an item” to write a listing.' : 'Choose a listing to see it here.');
  const id = l.listing_id, can = ui.has(T.setStatus);
  const nameOf = member => [...S.offers, ...S.threads, ...S.orders].find(x => x.member_id === member)?.member_name || (member === l.held_for && S.heldName) || 'another member';
  const status = (target, what, flash, extra = {}) => act(ui, 'sell', () => commit(ui, T.setStatus, { listing_id: id, status: target, ...extra }, what, r => { S.flash = said(r, flash, what); }));
  const offers = S.offers.filter(o => o.listing_id === id), orders = S.orders.filter(o => o.listing_id === id), threads = S.threads.filter(t => t.listing_id === id);
  const paid = orders.find(o => o.status === 'held'), accepted = offers.find(o => o.status === 'accepted' && !o.order_id);
  const actions = el('div', { class: 'actions' });
  // What Porchswap needs before it publishes (src/listings.cjs, `missing`), said in the page's words before anything is sent.
  const gaps = [!l.description.trim() && 'description', !l.category && 'category', !l.condition && 'condition', l.price_cents === null && 'price', l.category === 'event_tickets' && !l.ticket && 'ticket details'].filter(Boolean);
  const over = l.ticket && Date.parse(l.ticket.event_at) <= Date.parse(S.now);
  const publish = () => {
    if (S.busy) return;
    const a = { description: 'a description', category: 'a category', condition: 'a condition', price: 'a price', 'ticket details': 'the ticket details' };
    const needs = gaps.length ? 'Add ' + gaps.map(g => a[g]).join(', ').replace(/, ([^,]*)$/, ' and $1') + ' before you publish. Use Edit to fill ' + (gaps.length === 1 ? 'it' : 'them') + ' in.'
      : over ? 'The event on these tickets has passed, so they cannot be published. Use Edit if the date has moved.' : null;
    if (needs) return say(ui, 'sell', 'incomplete', needs);
    sending({ key: 'publish:' + id, was: l.status });
    status('active', 'publish “' + l.title + '”', 'Published. Other members can now find it.');
  };
  const editing = S.panel?.key === 'edit:' + id;   // while the form is open, Publish would publish what it does not show
  if (can && l.status === 'draft' && !editing) actions.append(button('Publish', publish, { class: 'primary', 'data-action': 'publish' }));
  if (ui.has(T.update) && ['draft', 'active'].includes(l.status)) actions.append(button('Edit', () => ask(ui, 'edit:' + id), { 'data-action': 'edit-listing' }));
  if (can && l.status === 'draft') actions.append(button('Discard draft', () => ask(ui, 'remove:' + id), { 'data-action': 'remove' }));
  if (can && l.status === 'active') actions.append(button('Hold for a buyer', () => ask(ui, 'hold:' + id), { 'data-action': 'hold' }));
  if (can && l.status === 'pending' && !paid && !accepted) actions.append(button('End the hold', () => status('active', 'end the hold on “' + l.title + '”', 'The hold has ended; the listing is for sale again.'), { 'data-action': 'release' }));
  if (can && ['active', 'pending'].includes(l.status) && !paid && !accepted) actions.append(button('Mark as sold', () => ask(ui, 'sold:' + id), { 'data-action': 'mark-sold' }));
  if (can && ['active', 'pending'].includes(l.status) && !paid) actions.append(button('Take down', () => ask(ui, 'remove:' + id), { 'data-action': 'remove' }));
  // A taken-down listing cannot be edited, so one that is incomplete, or whose event has passed, cannot come back.
  const discarded = l.status === 'removed' && !l.published_at;   // a draft discarded before anyone saw it
  const stuck = l.status !== 'removed' ? null : discarded ? 'This draft was discarded before it was published.' : over ? 'The event has passed, so these tickets cannot go back on sale.'
    : gaps.length ? 'This listing cannot be relisted: it has no ' + gaps.join(', ').replace(/, ([^,]*)$/, ' or $1') + ', and a listing that was taken down cannot be edited.' : null;
  if (can && l.status === 'removed' && !stuck && !discarded) actions.append(button('Relist', () => status('active', 'relist “' + l.title + '”', 'Relisted. It is for sale again.'), { class: 'primary', 'data-action': 'relist' }));

  // What ending the listing does, said only as far as it applies.
  const open = offers.filter(o => o.status === 'pending'), ends = [open.length === 1 ? 'The open offer on it is declined.' : open.length > 1 ? 'The ' + open.length + ' open offers on it are declined.' : '', threads.length ? 'Any pickup arranged for it is cancelled.' : ''].filter(Boolean).join(' ');
  let panel = askBox(ui, 'sold:' + id, 'Mark “' + l.title + '” as sold outside Porchswap? ' + ends, 'Mark as sold', () => status('sold', 'mark “' + l.title + '” as sold', 'Marked as sold.'))
    || askBox(ui, 'remove:' + id, l.status === 'draft' ? 'Discard the draft “' + l.title + '”? Nobody has seen it. It stays in your list as discarded and cannot be published later.' : 'Take “' + l.title + '” down? ' + (accepted ? (accepted.made_by === 'owner' ? 'Your offer of ' + money(accepted.amount_cents) + ', which ' + firstName(accepted.member_name) + ' accepted, is cancelled. ' : firstName(accepted.member_name) + '’s accepted offer is cancelled. ') : '') + ends + ' You can relist it later.',
      l.status === 'draft' ? 'Discard draft' : 'Take down', () => status('removed', (l.status === 'draft' ? 'discard the draft “' : 'take down “') + l.title + '”', l.status === 'draft' ? 'Draft discarded.' : 'Taken down.'));
  if (S.panel?.key === 'edit:' + id) panel = box('Edit listing', { 'data-ask': 'edit:' + id }, l.status === 'active' ? note('A listing that is for sale has to stay complete. Buyers who already offered keep the amount they offered.') : null, listingForm(ui, 'edit:' + id, l));
  if (S.panel?.key === 'hold:' + id) {
    // The buyer is chosen by name from the people who made an offer on this listing or wrote about it, as on a
    // marketplace; the page never asks for a member's ID. Someone blocked is not offered.
    const blocked = new Set((S.account?.blocked || []).map(m => m.member_id));
    const known = [...new Map([...offers, ...threads].filter(x => x.member_id && x.member_name && !blocked.has(x.member_id)).map(x => [x.member_id, x.member_name])).entries()];
    const d = draft('hold:' + id, () => ({ member: known[0]?.[0] || '' })), problem = problemLine();
    // The member chosen was blocked meanwhile: they leave the menu, and the form says why.
    let dropped = null;
    if (d.member && !known.some(([m]) => m === d.member)) { dropped = blocked.has(d.member) ? 'You blocked ' + firstName(nameOf(d.member)) + ' meanwhile, so they cannot be chosen.' : null; d.member = known[0]?.[0] || ''; }
    const hold = () => {
      const member = known.some(([m]) => m === d.member) ? d.member : '';
      problem.textContent = member ? '' : 'Choose who to hold it for.';
      if (!member) return;
      sending(S.panel); S.panel = null;
      status('pending', 'hold “' + l.title + '” for ' + firstName(nameOf(member)), 'On hold for ' + nameOf(member) + '. They can check out, and nobody else can.', { held_for: member });
    };
    panel = box('Hold for a buyer', { 'data-ask': 'hold:' + id }, dropped ? note(dropped, { 'data-hold-dropped': 'true' }) : null, known.length
      ? [note('Only that member can then check out, at the list price or at an offer of theirs you accept. You can end the hold at any time.'),
        field('Hold it for', bind(d, 'member', options(known, { 'data-field': 'hold-member' }))), problem,
        el('div', { class: 'form-actions' }, button('Cancel', () => closePanel(ui)), button('Hold it', hold, { class: 'primary', 'data-action': 'hold-confirm' }))]
      : [note('Nobody has made an offer on this listing or written to you about it yet. Once someone has, you can hold it for them here.', { 'data-hold-nobody': 'true' }),
        el('div', { class: 'form-actions' }, button('Close', () => closePanel(ui)))]);
  }
  const held = l.status !== 'pending' ? null
    : paid ? 'Held for ' + nameOf(l.held_for) + ', who has paid. Complete the order with their pickup code, or cancel it.'
      // The offer accepted was either the buyer's (accepted here) or one made from this account (accepted by the buyer).
      : accepted ? 'Held for ' + nameOf(l.held_for) + ', ' + (accepted.made_by === 'member' ? 'whose offer of ' + money(accepted.amount_cents) + ' you accepted' : 'who accepted your offer of ' + money(accepted.amount_cents)) + '. They have until ' + moment(accepted.pay_by) + ' to pay.'
        : 'Held for ' + nameOf(l.held_for) + ' by you.';
  // Beside the status word ("Sold", "Taken down", "Discarded"), when that happened; while for sale, when it was listed.
  const since = ['sold', 'removed'].includes(l.status) && l.closed_at ? ago(l.closed_at) : l.published_at ? listed(l.published_at) : 'Not published yet';
  const ended = ['sold', 'removed'].includes(l.status);
  return el('article', { 'data-listing': id }, crumb(ui, 'selling', 'My listings'), listingTop(l, since),
    held ? el('p', { class: 'ps-state', 'data-held': l.held_for }, held) : null, stuck ? note(stuck, { 'data-stuck': 'true' }) : null,
    !ui.has(T.setStatus) && !ui.has(T.update) ? note('Changing listings is not allowed for this account.', { 'data-unavailable': 'true' }) : null,
    actions.children.length ? actions : null, panel, S.panel?.key === 'edit:' + id ? null : alertFor('sell', 'form'),
    part('Offers', {}, offers.length ? offers.map(o => offerBlock(ui, o, l)) : note(ended ? 'No offers were made.' : 'No offers yet.')),
    threads.length ? part('Conversations', {}, threads.map(t => el('button', { type: 'button', class: 'ps-row', 'data-open-thread': t.thread_id, onclick: () => openRecord(ui, 'messages', t.thread_id) }, face(t.member_name, 'small', t.member_id),
      el('span', {}, el('strong', {}, t.member_name), t.last_message_text ? el('span', { class: 'ps-muted' }, (t.last_message_from === 'owner' ? 'You: ' : '') + t.last_message_text) : null)))) : null,
    orders.length ? part('Orders', {}, orders.map(o => el('div', { class: 'ps-line' }, link('Order ' + orderNo(o.order_id) + ' · ' + o.member_name + ' · ' + money(o.amount_cents), () => openRecord(ui, 'orders', o.order_id), { 'data-open-order': o.order_id }), chip(label(ORDER_STATUS, o.status), TONE[o.status])))) : null,
    part(ended || l.status === 'draft' ? 'Details' : 'What buyers see', {}, ...listingSpecs(l), l.description ? el('div', { class: 'body-text ps-about' }, l.description) : note('No description yet.')),
    part('Activity', {}, el('ul', { class: 'ps-log' }, l.history.map(h => historyLine(h, l)))));
}

// ---- offers ----------------------------------------------------------------

function offersList(ui) {
  if (!ui.has(T.offers)) return denied('Reading offers');
  const rows = shownOffers(S.offers), list = el('div', { class: 'ps-list', 'data-list': 'offers' });
  for (const o of rows) {
    list.append(item({ 'data-offer-id': o.offer_id, 'aria-pressed': String(o.offer_id === S.sel.offers) }, () => choose(ui, () => { S.sel.offers = o.offer_id; S.open.offers = true; }), lead(o, o.member_name),
      o.listing_title,
      // Whose listing it is on, and who made it where that is not the usual way round: a counter of yours on your
      // listing, or the seller's own offer to you on theirs.
      [o.role === 'seller' ? (o.made_by === 'owner' ? 'Your offer to ' + o.member_name : o.member_name + ' · your listing')
        : o.made_by === 'owner' ? o.member_name + '’s listing' : o.member_name + '’s offer to you',
        chip(replacedBy(o) ? 'Replaced' : label(OFFER_STATUS, o.status), replacedBy(o) ? 'off' : TONE[o.status])],
      [el('strong', { class: 'ps-item-price' }, money(o.amount_cents)), ago(o.created_at)]));
  }
  if (!rows.length) list.append(nothing('No offers here', S.filter.offers === 'open' ? 'Nothing is waiting for an answer or for payment.' : 'No offers yet.'));
  return el('div', {}, goneLine('offers'), filterBar(chooser(ui, [['open', 'Open offers'], ['all', 'All offers'], ['selling', 'On my listings'], ['buying', 'On other listings']], S.filter.offers, v => { S.filter.offers = v; S.sel.offers = null; }, { 'data-filter': 'offers', 'aria-label': 'Show' })), list);
}

function offerView(ui) {
  if (!ui.has(T.offers)) return el('article', {}, denied('Reading offers'));
  const o = S.offers.find(x => x.offer_id === S.sel.offers);
  if (!o) return nothing('No offer selected', 'Offers you make and offers on your listings appear here.');
  const listing = S.offerListing && S.offerListing.listing_id === o.listing_id ? S.offerListing : { listing_id: o.listing_id, title: o.listing_title, price_cents: o.list_price_cents };
  const chain = S.offers.filter(x => x.listing_id === o.listing_id && x.member_id === o.member_id).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || S.offers.indexOf(b) - S.offers.indexOf(a));   // the tool lists newest first
  return el('article', { 'data-offer': o.offer_id }, crumb(ui, 'offers', 'Offers'),
    el('h2', {}, o.made_by === 'owner' ? 'Your offer to ' + o.member_name : 'Offer from ' + o.member_name),
    listingChip(ui, o.listing_id, o.listing_title, o.role === 'seller' ? 'Your listing' : firstName(o.member_name) + '’s listing', sellerOn(o)),
    offerBlock(ui, o, listing),
    o.order_id ? el('div', { class: 'ps-links' }, onward('Order ' + orderNo(o.order_id), () => openRecord(ui, 'orders', o.order_id), { 'data-open-order': o.order_id })) : null,
    chain.length > 1 ? part('How it went', {}, el('ul', { class: 'ps-log' }, chain.map(x => el('li', { 'data-now': String(x.offer_id === o.offer_id) }, el('span', { class: 'ps-muted' }, moment(x.created_at)),
      el('span', {}, x.offer_id === o.offer_id ? el('span', {}, (x.made_by === 'owner' ? 'You' : firstName(x.member_name)) + ' offered ' + money(x.amount_cents))
        : link((x.made_by === 'owner' ? 'You' : firstName(x.member_name)) + ' offered ' + money(x.amount_cents), () => openRecord(ui, 'offers', x.offer_id), { 'data-open-offer': x.offer_id }),
      ' · ', el('span', { class: 'ps-muted', 'data-step-status': x.status }, replacedBy(x) ? 'Changed to ' + money(replacedBy(x).amount_cents) : x.status === 'countered' ? 'Answered with a counter-offer' : x.status === 'accepted' && x.order_id ? 'Accepted and paid' : label(OFFER_STATUS, x.status))))))) : null);
}

// ---- messages and pickups --------------------------------------------------

function messagesList(ui) {
  if (!ui.has(T.threads)) return denied('Reading messages');
  const list = el('div', { class: 'ps-list', 'data-list': 'threads' });
  for (const t of S.threads) {
    list.append(item({ 'data-thread-id': t.thread_id, 'aria-pressed': String(t.thread_id === S.sel.messages) }, () => choose(ui, () => { S.sel.messages = t.thread_id; S.open.messages = true; }), lead(t, t.member_name),
      [t.member_name, t.blocked ? chip('Blocked', 'bad') : null],
      [t.listing_title, t.last_message_text ? el('span', { class: 'ps-snippet' }, (t.last_message_from === 'owner' ? 'You: ' : '') + t.last_message_text) : t.hidden_messages ? plural(t.hidden_messages, 'hidden message') : 'No messages yet'],
      t.last_message_at ? stamp(t.last_message_at) : null));
  }
  if (!S.threads.length) list.append(nothing('No conversations yet', 'Write to a seller from a listing, or wait for a buyer to write to you.'));
  requestAnimationFrame(fitPreviews);
  return withGone('messages', list);
}
// A message preview cut to its line ends in one "…". The browser's own cut adds it after whatever comes last, so a
// sentence's full stop would be followed by it ("after all.…"); the cut is made here instead, without that mark.
const PREVIEW = new WeakMap();
function fitPreviews() {
  for (const span of document.querySelectorAll('.ps-item-meta>.ps-snippet')) {
    const line = span.parentNode, full = PREVIEW.get(span) ?? span.textContent;
    PREVIEW.set(span, full);
    span.textContent = full;
    const over = () => line.scrollHeight > line.clientHeight + 1;
    if (!line.clientHeight || !over()) continue;
    let fits = 0, tooLong = full.length;
    while (tooLong - fits > 1) {
      const mid = (fits + tooLong) >> 1;
      span.textContent = full.slice(0, mid).trimEnd() + '…';
      if (over()) tooLong = mid; else fits = mid;
    }
    span.textContent = full.slice(0, fits).trimEnd().replace(/[.,;:!?…]+$/, '') + '…';
  }
}
addEventListener('resize', () => requestAnimationFrame(fitPreviews));

// How the order that a pickup ended with ended, in words: "Lena cancelled the order".
function endedOrder(p) {
  const o = [S.order, ...S.orders].find(x => x && x.listing_id === p.listing_id && x.member_id === p.member_id && x.closed_at && p.closed_at && Date.parse(x.closed_at) === Date.parse(p.closed_at));
  if (!o) return null;
  return o.status === 'cancelled' ? (o.cancelled_by === 'member' ? firstName(o.member_name) + ' cancelled the order' : o.cancelled_by === 'owner' ? 'You cancelled the order' : 'The order was cancelled') : o.status === 'expired' ? 'The order ran out' : null;
}
function pickupBlock(ui, p, name) {
  const l = [S.threadListing, S.listing.selling, S.listing.browse, ...S.mine, ...S.browse].find(x => x && x.listing_id === p.listing_id);
  const actions = el('div', { class: 'actions' });
  const respond = (action, what, flash) => { sending({ key: 'pickup:' + p.pickup_id, was: p.status }); act(ui, 'pickup', () => commit(ui, T.pickup, { pickup_id: p.pickup_id, action }, what, r => { S.flash = said(r, flash, what); })); };
  // Porchswap refuses a confirmation across a block, so the page does not offer one. Declining still works.
  const blocked = S.account.blocked.some(b => b.member_id === p.member_id), theirs = p.status === 'proposed' && p.proposed_by === 'member';
  if (ui.has(T.pickup) && theirs) {
    if (!blocked) actions.append(button('Confirm', () => respond('confirm', 'confirm the pickup', 'Pickup confirmed.'), { class: 'primary', 'data-action': 'confirm-pickup' }));
    actions.append(button('Decline', () => respond('decline', 'decline the pickup', 'Pickup declined.'), { 'data-action': 'decline-pickup' }));
  }
  if (ui.has(T.pickup) && (p.status === 'confirmed' || (p.status === 'proposed' && p.proposed_by === 'owner'))) {
    actions.append(button('Cancel pickup', () => respond('cancel', 'cancel the pickup', 'Pickup cancelled.'), { 'data-action': 'cancel-pickup' }));
  }
  return el('div', { class: 'ps-pickup', 'data-pickup-id': p.pickup_id, 'data-pickup-status': p.status }, el('span', { class: 'ps-pickup-mark', 'aria-hidden': 'true' }, icon('calendar', 20)),
    el('div', {}, el('strong', {}, dayTime(p.starts_at)),
      el('span', {}, (p.place.kind === 'porch' ? 'Home address: ' : '') + p.place.text),
      el('span', { class: 'ps-pickup-state' }, chip(label(PICKUP_STATUS, p.status), TONE[p.status]),
        el('span', { class: 'ps-muted' }, [
          // Who ended it, where the record says: a declined proposal was declined by the other side.
          p.closed_reason === 'declined' ? 'Declined by ' + (p.proposed_by === 'owner' ? firstName(name) : 'you')
            // A proposal nobody answered can be cancelled only by the side that made it.
            : p.closed_reason === 'cancelled' && !p.responded_at ? 'Cancelled by ' + (p.proposed_by === 'owner' ? 'you' : firstName(name))
            : p.closed_reason === 'order_ended' && endedOrder(p) ? endedOrder(p)
            : p.closed_reason === 'listing_closed' && l?.closed_reason === 'event_passed' ? 'The event passed'
              : p.closed_reason && p.closed_reason !== p.status ? capital(label(PICKUP_CLOSED, p.closed_reason)) : null,
          (p.proposed_by === 'owner' ? 'You' : firstName(name)) + ' proposed this'].filter(Boolean).join(' · '))),
      // For a pickup at the home address the approval is to share the address, not a confirmation of the pickup.
      p.approval ? el('span', { class: 'ps-muted', 'data-approval': p.approval.basis }, p.place.kind === 'porch' ? (p.approval.basis === 'owner_confirmed' ? 'You agreed to share your address' : 'Your address was shared under your standing instruction') : approvalText(p.approval)) : null,
      blocked && theirs ? note('You have blocked ' + firstName(name) + '. Unblock them to confirm; declining still works.', { 'data-pickup-note': 'blocked' }) : null,
      !ui.has(T.pickup) && theirs ? note('Answering a pickup is not allowed for this account.', { 'data-unavailable': 'true' }) : null,
      actions.children.length ? actions : null));
}

function pickupForm(ui, t, scope) {
  const key = 'pickup:' + t.thread_id, name = firstName(t.member_name), spots = S.platform.spots, a = S.account.address, problem = problemLine();
  const tomorrow = () => { const p = partsIn(Date.parse(S.now) + 86400000, zone()); return p.year + '-' + two(p.month) + '-' + two(p.day); };
  const d = draft(key, () => ({ date: tomorrow(), time: '10:00', place: 'spot', spot: spots[0]?.spot_id || '', text: '' }));
  const place = bind(d, 'place', options([['spot', 'A Porchswap meetup spot'], ['text', 'Another place'], ['porch', 'My home address']], { 'data-field': 'pickup-place' }));
  place.addEventListener('change', () => redraw(ui));
  const send = () => {
    const at = instantIn(d.date, d.time), where = d.text.trim();
    const event = S.threadListing?.listing_id === t.listing_id && S.threadListing.ticket ? S.threadListing.ticket.event_at : null;
    problem.textContent = at.error || (Date.parse(at.iso) <= Date.parse(S.now) ? 'Choose a time after ' + when(S.now) + '.' : event && Date.parse(at.iso) >= Date.parse(event) ? 'For tickets, choose a time before the event starts, ' + when(event) + '.' : d.place === 'spot' && !d.spot ? 'Choose a meetup spot.' : d.place === 'text' && !where ? 'Say where to meet.' : d.place === 'text' && where.length > 300 ? 'The place can be up to 300 characters.' : '');
    if (problem.textContent) return;
    const args = { listing_id: t.listing_id, member_id: t.member_id, starts_at: at.iso, place: d.place, ...(d.place === 'spot' ? { spot_id: d.spot } : {}), ...(d.place === 'text' ? { place_text: where } : {}) };
    const what = 'propose a pickup to ' + name, done = r => {
      delete S.draft[key]; S.panel = null;
      S.flash = said(r, r.address_shared ? 'Pickup proposed, and your address was sent to ' + name + '.' : 'Pickup proposed to ' + name + '.', what);
    };
    if (d.place === 'porch') preview(ui, scope, T.propose, args, what, 'Share address', done);
    else act(ui, scope, () => commit(ui, T.propose, args, what, done));
  };
  return box('Propose a pickup', { 'data-form': key },
    el('div', { class: 'ps-two' }, field('Date', bind(d, 'date', el('input', { type: 'date', 'data-field': 'pickup-date' }))),
      field('Time (' + zoneName() + ')', bind(d, 'time', el('input', { type: 'time', 'data-field': 'pickup-time' })))),
    field('Where', place),
    d.place === 'spot' ? field('Meetup spot', bind(d, 'spot', options(spots.map(s => [s.spot_id, s.name + ', ' + s.address + ' (' + s.hours + ')']), { 'data-field': 'pickup-spot' }))) : null,
    d.place === 'text' ? field('Place', bind(d, 'text', el('input', { type: 'text', maxlength: '300', 'data-field': 'pickup-text', placeholder: 'A coffee shop, a library, a parking lot' }))) : null,
    d.place === 'porch' ? note(name + ' will see your address, ' + [a.street, a.city].join(', ') + '. You can read the message before it is sent.', { 'data-porch-note': 'true' }) : null,
    (open => (open ? note('This replaces the pickup ' + (open.status === 'confirmed' ? 'confirmed' : 'proposed') + ' for ' + dayTime(open.starts_at) + '.', { 'data-replaces': open.pickup_id }) : null))(t.pickups.find(p => ['proposed', 'confirmed'].includes(p.status))),
    problem, el('div', { class: 'form-actions' }, button('Cancel', () => { delete S.draft[key]; closePanel(ui); }),
      button(d.place === 'porch' ? 'Review' : 'Send proposal', send, { class: 'primary', 'data-action': 'send-pickup' })));
}

function threadView(ui) {
  if (!ui.has(T.threads)) return el('article', {}, denied('Reading messages'));
  const t = S.thread;
  if (!t) return nothing('No conversation selected', ui.has(T.thread) ? 'Conversations with other members appear here.' : 'Reading a conversation is not allowed for this account.');
  const name = firstName(t.member_name), m = S.threadMember, bubbles = el('div', { class: 'ps-bubbles', 'data-messages': t.thread_id }), block = m ? blockControls(ui, m) : [];
  let day = null;
  for (const msg of t.messages) {
    const mine = msg.from === 'owner', date = dateIn(msg.at);
    if (date !== day) { day = date; bubbles.append(el('div', { class: 'ps-day' }, dayTitle(msg.at))); }
    bubbles.append(el('div', { class: 'ps-bubble' + (mine ? ' mine' : ''), 'data-message-id': msg.message_id, 'data-from': msg.from }, msg.text,
      el('small', {}, !mine && ui.has(T.report) ? link('Report', () => reporting(ui, 'message', msg.message_id, 'a message from ' + name, msg.text), { 'data-action': 'report-message' }) : null, clockIn(msg.at))));
  }
  if (!t.messages.length && !t.hidden_messages) bubbles.append(note('No messages yet.'));
  // The message just sent is brought into view once it is drawn (the drawing before the refresh does not have it yet).
  if (S.showNewest && t.messages.some(m => m.message_id === S.showNewest)) {
    const id = S.showNewest; S.showNewest = null;
    requestAnimationFrame(() => bubbles.querySelector('[data-message-id="' + id + '"]')?.scrollIntoView({ block: 'center' }));
  }   // hidden ones are said in the notice above
  // Hidden messages are said where the messages are, under the line that ends the pickup part.
  if (t.hidden_messages) bubbles.prepend(el('p', { class: 'ps-alert', 'data-hidden': String(t.hidden_messages) }, plural(t.hidden_messages, 'message') + ' from ' + name + (t.hidden_messages === 1 ? ' is' : ' are') + ' hidden while they are blocked. Unblock them to read ' + (t.hidden_messages === 1 ? 'it' : 'them') + '.'));
  const scope = 'pickup:' + t.thread_id, proposing = S.panel?.key === 'pickup-form' && S.confirm?.scope !== scope;
  // Porchswap takes a pickup only while the listing is for sale or on hold; after that the page says why there is none.
  const tl = S.threadListing && S.threadListing.listing_id === t.listing_id ? S.threadListing : null;
  const closed = !tl || ['active', 'pending'].includes(tl.status) ? null
    : tl.closed_reason === 'event_passed' ? 'The event has passed, so there is no pickup to arrange.'
      : tl.status === 'sold' ? (t.pickups.length ? 'This item has been sold, so there is no new pickup to arrange.' : 'This item has been sold, so there is no pickup to arrange.')
        : 'This listing has been taken down, so there is no pickup to arrange.';
  return el('article', { class: 'ps-thread', 'data-thread': t.thread_id }, crumb(ui, 'messages', 'Messages'),
    el('header', { class: 'ps-thread-head' }, face(t.member_name, 'big', t.member_id),
      el('div', {}, el('h2', {}, t.member_name, m && m.blocked ? chip('Blocked by you', 'bad') : null),
        m ? metaLine('p', { 'data-member-id': m.member_id }, rating(m), plural(m.sales_count, 'sale'), m.neighborhood) : null),
      moreMenu(ui.has(T.report) ? quiet('flag', 'Report ' + name, () => reporting(ui, 'member', t.member_id, t.member_name), { 'data-action': 'report-member' }) : null, block[0])),
    listingChip(ui, t.listing_id, t.listing_title, t.role === 'seller' ? 'Your listing' : name + '’s listing', sellerOn(t)),
    block[1], alertFor('block'), reportBox(ui),
    part('Pickup', { class: 'ps-part ps-pickups' }, t.pickups.length ? t.pickups.map(p => pickupBlock(ui, p, t.member_name)) : proposing || S.confirm?.scope === scope || closed ? null : note(t.blocked ? 'No pickup arranged. You have blocked ' + name + ', so none can be arranged.' : 'No pickup arranged yet.'),
      closed ? note(closed, { 'data-no-pickup': tl.status }) : null,
      !closed && t.blocked && t.pickups.length && !t.pickups.some(p => ['proposed', 'confirmed'].includes(p.status)) ? note('You have blocked ' + name + ', so no new pickup can be arranged.', { 'data-no-pickup': 'blocked' }) : null,
      !closed && !t.blocked && ui.has(T.propose) && !proposing && S.confirm?.scope !== scope ? el('div', { class: 'actions' }, button(t.pickups.length ? 'Propose another time' : 'Propose a pickup', () => ask(ui, 'pickup-form'), { 'data-action': 'propose-pickup' })) : null,
      proposing && !closed && !t.blocked ? pickupForm(ui, t, scope) : null, confirmBox(ui, scope) || alertFor(scope, 'pickup')),
    bubbles,
    t.blocked ? note('You cannot write to a member you have blocked.', { 'data-blocked': 'true' }) : composer(ui, t.listing_id, t.member_id, t.member_name),
    null);
}

// ---- orders ----------------------------------------------------------------

function ordersList(ui) {
  if (!ui.has(T.orders)) return denied('Reading orders');
  const rows = shownOrders(S.orders), list = el('div', { class: 'ps-list', 'data-list': 'orders' });
  for (const o of rows) {
    list.append(item({ 'data-order-id': o.order_id, 'aria-pressed': String(o.order_id === S.sel.orders) }, () => choose(ui, () => { S.sel.orders = o.order_id; S.open.orders = true; }), lead(o, o.member_name), o.listing_title,
      // Sold or bought only once it is completed; until then, or when it ended without a handoff, it is a sale or purchase.
      [(o.status === 'completed' ? (o.role === 'seller' ? 'Sold to ' : 'Bought from ') : (o.role === 'seller' ? 'Sale to ' : 'Purchase from ')) + o.member_name, chip(label(ORDER_STATUS, o.status), TONE[o.status])],
      [el('strong', { class: 'ps-item-price' }, money(o.amount_cents)), stamp(o.paid_at)]));
  }
  if (!rows.length) list.append(nothing('No orders here', 'An order starts when a buyer pays.'));
  return el('div', {}, goneLine('orders'), filterBar(chooser(ui, [['', 'Sales and purchases'], ['seller', 'My sales'], ['buyer', 'My purchases']], S.filter.orders, v => { S.filter.orders = v; S.sel.orders = null; }, { 'data-filter': 'orders', 'aria-label': 'Show' })), list);
}

// One movement of money, in the account holder's words: whose payment it was depends on who sold.
function ledgerWords(r) {
  const order = r.order_id ? (S.order && S.order.order_id === r.order_id ? S.order : S.orders.find(o => o.order_id === r.order_id)) : null;
  if (!order) return label(LEDGER, r.type);
  const sold = order.role === 'seller';
  return { hold: sold ? 'Buyer paid, held until handoff' : 'You paid, held until handoff', release: sold ? 'Sale completed' : 'Paid to the seller',
    refund: sold ? 'Refunded to the buyer' : 'Refunded to your card' }[r.type] || label(LEDGER, r.type);
}
// A row that moved the balance shows by how much; a payment only held shows its amount.
function ledgerLine(r, where) {
  const order = r.order_id ? (S.order && S.order.order_id === r.order_id ? S.order : S.orders.find(o => o.order_id === r.order_id)) : null;
  // A hold says "Held" only while the order still waits for its handoff; once released or refunded the next row says so.
  const change = r.balance_change_cents, held = r.type === 'hold' && order && order.status !== 'held' ? null : { hold: ['Held', 'wait'], refund: ['Refunded', 'plain'], release: ['Released', 'ok'] }[r.type];
  return el('div', { class: 'ps-ledger', 'data-ledger-id': r.ledger_id, 'data-ledger-type': r.type },
    el('div', {}, el('strong', {}, ledgerWords(r)), el('span', { class: 'ps-muted' }, [moment(r.at), where, r.fee_cents && (!order || order.role === 'seller') ? 'fee ' + money(r.fee_cents) : null].filter(Boolean).join(' · '))),
    el('span', { class: 'ps-amount', 'data-sign': change > 0 ? 'plus' : change < 0 ? 'minus' : 'none' }, change ? (change > 0 ? '+' : '') + money(change) : money(r.amount_cents),
      change || !held ? null : chip(held[0], held[1])));
}
// Where an order stands, as the steps it went through and when.
function orderSteps(o, name) {
  const step = (state, text, at) => el('li', { 'data-state': state }, el('span', {}, text), at ? el('span', { class: 'ps-muted' }, at) : null);
  const steps = [step('done', 'Paid', moment(o.paid_at))];
  if (o.status === 'held') steps.push(step('now', 'Handoff', 'by ' + moment(o.handoff_by) + ' (' + fromNow(o.handoff_by) + ')'), step('todo', 'Completed'));
  else if (o.status === 'completed') steps.push(step('done', 'Handed over', moment(o.closed_at)), step('done', 'Completed'));
  else steps.push(step('stop', o.status === 'cancelled' ? 'Cancelled' + (o.cancelled_by ? ' by ' + (o.cancelled_by === 'owner' ? 'you' : name) : '') + (o.cancel_reason ? ': “' + o.cancel_reason + '”' : '') : 'Not handed over in time', moment(o.closed_at)), step('done', 'Refunded in full', moment(o.closed_at)));
  return el('ol', { class: 'ps-steps' }, steps);
}

function orderView(ui) {
  if (!ui.has(T.orders)) return el('article', {}, denied('Reading orders'));
  const o = S.order;
  if (!o) return nothing('No order selected', ui.has(T.order) ? 'Sales and purchases appear here once a buyer has paid.' : 'Reading an order is not allowed for this account.');
  const sale = o.role === 'seller', name = firstName(o.member_name), key = 'handoff:' + o.order_id, fee = S.platform.rules.seller_fee_percent;
  const listing = [S.orderListing, S.listing.selling, S.listing.browse, ...S.mine, ...S.browse].find(x => x && x.listing_id === o.listing_id), tickets = listing?.category === 'event_tickets';
  const blocked = S.account.blocked.some(b => b.member_id === o.member_id), lockLimit = S.platform.rules.wrong_codes_before_lock;
  let handoff = null;
  if (sale && o.status === 'held') {
    if (o.handoff_locked) {
      handoff = box('Handoff locked', { 'data-handoff': 'locked' }, el('p', {}, 'Five wrong codes were entered, so no code is accepted any more. The order ends when either side cancels it, or on ' + when(o.handoff_by) + ' with a refund to ' + name + '.'));
    } else if (ui.has(T.handoff)) {
      const d = draft(key, () => ({ code: '' })), problem = problemLine(), what = 'enter the pickup code for order ' + orderNo(o.order_id);
      const enter = () => {
        const code = d.code.trim();
        problem.textContent = /^\d{4}$/.test(code) ? '' : 'A pickup code is four digits.';
        if (problem.textContent) return;
        act(ui, 'order', () => commit(ui, T.handoff, { order_id: o.order_id, code }, what, r => {
          delete S.draft[key];
          if (r.completed) S.flash = said(r, 'Handoff complete. ' + money(r.released_cents) + ' was added to your balance after the ' + fee + '% fee, and the listing is marked sold.', what);
          else S.error = { scope: 'order', code: 'wrong_code', message: 'That is not ' + name + '’s code. It was recorded as a wrong code; ' + (r.tries_left ? r.tries_left + (r.tries_left === 1 ? ' try is' : ' tries are') + ' left before the handoff locks.' : 'the handoff is now locked.') };
        }));
      };
      handoff = box('Hand over the item', { 'data-handoff': 'open' },
        el('p', {}, 'When ' + name + ' has the item, ask for their four-digit pickup code. The right code completes the order and adds ' + money(o.amount_cents) + ' less the ' + fee + '% fee to your balance. This cannot be undone.'),
        o.wrong_codes ? note(plural(o.wrong_codes, 'wrong code') + ' so far; the handoff locks after ' + S.platform.rules.wrong_codes_before_lock + '.', { 'data-wrong-codes': String(o.wrong_codes) }) : null,
        el('div', { class: 'ps-inline' }, onEnter(bind(d, 'code', el('input', { type: 'text', class: 'ps-code-input', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', 'data-field': 'handoff-code', 'aria-label': 'Pickup code', placeholder: '0000' })), enter),
          button('Complete handoff', enter, { class: 'primary', 'data-action': 'handoff' })), problem,
        S.error?.code === 'wrong_code' ? alertFor('order') : null);   // a wrong code is said beside the field it was typed in
    }
  }
  // The code means something only while the order waits for its handoff; after that it is not shown.
  // On a purchase whose handoff locked after five wrong codes, the code no longer does anything, so it is not offered.
  const code = !sale && o.pickup_code && o.status === 'held' ? (o.handoff_locked
    ? box('Handoff locked', { 'data-handoff': 'locked' }, el('p', {}, lockLimit + ' wrong codes were entered for this order, so no code is accepted any more. You can cancel it for a full refund; otherwise it ends on ' + when(o.handoff_by) + ' with a refund to your card.'))
    : box('Your pickup code', { 'data-code-box': 'true' }, el('p', { class: 'ps-code', 'data-pickup-code': 'true' }, o.pickup_code),
      note(tickets ? 'Give this code to ' + name + ' only once the tickets are in your account. It releases your money to them.' : 'Give this code to ' + name + ' in person, once the item is in your hands. It releases your money to them. Do not send it in a message.'),
      o.wrong_codes ? note(plural(o.wrong_codes, 'wrong code') + ' entered so far; the handoff locks after ' + lockLimit + '.', { 'data-wrong-codes': String(o.wrong_codes) }) : null)) : null;
  const d = draft('cancel:' + o.order_id, () => ({ reason: '' })), what = 'cancel order ' + orderNo(o.order_id);
  const cancel = () => {
    if (d.reason.trim().length > 500) return say(ui, 'order', 'invalid_input', 'The reason can be up to 500 characters.');
    act(ui, 'order', () => commit(ui, T.cancel, { order_id: o.order_id, ...(d.reason.trim() ? { reason: d.reason.trim() } : {}) }, what, r => {
      delete S.draft['cancel:' + o.order_id]; S.flash = said(r, 'Order cancelled. ' + money(r.refunded_cents) + ' was refunded ' + (sale ? 'to ' + name : 'to your card') + ', and the listing is for sale again.', what);
    }));
  };
  const offer = o.offer_id ? S.offers.find(x => x.offer_id === o.offer_id) : null;
  return el('article', { 'data-order': o.order_id, 'data-status': o.status }, crumb(ui, 'orders', 'Orders'),
    el('p', { class: 'ps-over' }, 'Order ' + orderNo(o.order_id) + ' · ' + (o.status === 'completed' ? (sale ? 'sold to ' : 'bought from ') : sale ? 'sale to ' : 'purchase from ') + o.member_name),
    el('h2', {}, money(o.amount_cents)),
    el('p', { class: 'ps-status' }, chip(label(ORDER_STATUS, o.status), TONE[o.status], { 'data-order-status': o.status }), o.handoff_locked && o.status === 'held' ? chip('Handoff locked', 'bad') : null),
    listingChip(ui, o.listing_id, o.listing_title, sale ? 'Your listing' : name + '’s listing', sellerOn(o)),
    orderSteps(o, name), code, handoff,
    o.status === 'held' && ui.has(T.cancel) ? el('div', { class: 'actions' }, button('Cancel order', () => ask(ui, 'cancel:' + o.order_id), { 'data-action': 'cancel-order' })) : null,
    o.status === 'held' && !ui.has(T.cancel) && !(sale && ui.has(T.handoff)) ? note((sale ? 'Completing or cancelling' : 'Cancelling') + ' orders is not allowed for this account.', { 'data-unavailable': 'true' }) : null,
    askBox(ui, 'cancel:' + o.order_id, 'Cancel this order? ' + money(o.amount_cents) + ' is refunded in full ' + (sale ? 'to ' + name : 'to your card') + ' and the listing goes back on sale' + ((p => (p ? ', and the pickup on ' + dayTime(p.starts_at) + ' is cancelled' : ''))(o.pickups.find(p => ['proposed', 'confirmed'].includes(p.status)))) + '.', 'Cancel order', cancel,
      field('Reason (optional)', bind(d, 'reason', el('input', { type: 'text', maxlength: '500', 'data-field': 'cancel-reason' })), name + ' sees it.')),
    handoff?.dataset.handoff === 'open' && S.error?.code === 'wrong_code' ? null : alertFor('order'),
    el('div', { class: 'ps-links' }, o.offer_id ? onward(offer ? 'Accepted offer of ' + money(offer.amount_cents) : 'Accepted offer', () => openRecord(ui, 'offers', o.offer_id), { 'data-open-offer': o.offer_id }) : el('span', { class: 'ps-muted' }, 'Bought at the list price')),
    o.approval ? el('details', { class: 'ps-help ps-approval', 'data-approval-kept': o.approval.basis }, el('summary', {}, approvalText(o.approval)), el('p', {}, yours(o.approval.preview))) : null,
    part('Payment', {}, o.ledger.map(r => ledgerLine(r))),
    part('Pickup', {}, o.pickups.length ? o.pickups.map(p => pickupBlock(ui, p, o.member_name))
      : note(o.status !== 'held' ? 'No pickup was arranged for this order.' : blocked ? 'No pickup arranged. You have blocked ' + name + ', so none can be arranged.'
        : o.handoff_locked ? 'No pickup arranged. The handoff is locked, so this order can only be cancelled or run out.'
        : !ui.has(T.propose) ? 'No pickup arranged yet.' : tickets ? 'No pickup arranged. Tickets are usually sent in the ticket issuer’s app; to meet instead, set a time in your conversation with ' + name + '.' : 'No pickup arranged yet. Set one up in your conversation with ' + name + '.'), alertFor('pickup')));
}

// ---- balance ---------------------------------------------------------------

function balanceList(ui) {
  if (!ui.has(T.balance)) return denied('Reading the balance');
  const list = el('div', { class: 'ps-pad', 'data-list': 'ledger' }, heading('Transactions'));
  let month = null;
  for (const r of [...S.ledger].reverse()) {
    const order = r.order_id ? S.orders.find(o => o.order_id === r.order_id) : null, p = partsOf(r.at, { month: 'long', year: 'numeric' });
    if (p.month + p.year !== month) { month = p.month + p.year; list.append(el('p', { class: 'ps-month' }, p.month + ' ' + p.year)); }
    list.append(ledgerLine(r, order ? order.listing_title : r.order_id ? 'Order ' + orderNo(r.order_id) : null));
  }
  if (!S.ledger.length) list.append(note('Nothing yet.'));
  return list;
}

function balanceView(ui) {
  if (!ui.has(T.balance)) return el('article', {}, denied('Reading the balance'));
  const b = S.balance, bank = S.account.bank, rules = S.platform.rules, d = draft('payout', () => ({ amount: '' })), problem = problemLine();
  const request = () => {
    const amount = cents(d.amount, rules.payout_minimum_cents);
    problem.textContent = amount === null ? amountProblem(d.amount, '120 or 120.50', rules.payout_minimum_cents, b.available_cents, 'The available balance is ' + money(b.available_cents) + '.') : '';
    if (amount === null) return;
    const what = 'pay out ' + money(amount);
    preview(ui, 'payout', T.payout, { amount_cents: amount }, what, 'Withdraw', r => {
      delete S.draft.payout; S.flash = said(r, money(amount) + ' is on its way to your bank and arrives on ' + moment(r.payout.arrives_at) + '.', what);
    });
  };
  const asking = S.confirm?.scope === 'payout';
  return el('article', { 'data-balance': String(b.available_cents) }, el('p', { class: 'ps-over' }, 'Available balance'), el('h2', { class: 'ps-big' }, money(b.available_cents)),
    b.held_cents || b.pending_payout_cents ? el('p', { class: 'ps-status' }, b.held_cents ? el('span', {}, money(b.held_cents) + ' held until handoff') : null, b.pending_payout_cents ? el('span', {}, money(b.pending_payout_cents) + ' on its way to your bank') : null) : null,
    el('section', { class: 'ps-part ps-withdraw', 'aria-label': 'Withdraw', 'data-payout': 'true' }, heading('Withdraw'),
      bank ? el('p', { class: 'ps-bank' }, icon('bank', 18), el('span', {}, 'To ' + bank.label)) : el('p', { 'data-unavailable': 'true' }, 'There is no bank account on file to pay out to.'),
      !ui.has(T.payout) ? note('Requesting a payout is not allowed for this account.', { 'data-unavailable': 'true' }) : null,
      bank && ui.has(T.payout) && !asking && b.available_cents < rules.payout_minimum_cents ? note('There is nothing to withdraw yet: a payout is at least ' + money(rules.payout_minimum_cents) + ' and the available balance is ' + money(b.available_cents) + '.', { 'data-payout-none': 'true' }) : null,
      bank && ui.has(T.payout) && !asking && b.available_cents >= rules.payout_minimum_cents ? el('div', { class: 'ps-inline' }, dollarBox(onEnter(bind(d, 'amount', el('input', { type: 'text', inputmode: 'decimal', 'data-field': 'payout-amount', 'aria-label': 'Amount in dollars', placeholder: '0.00' })), request)),
        button('Continue', request, { class: 'primary', 'data-action': 'payout' })) : null,
      bank ? note('Minimum ' + money(rules.payout_minimum_cents) + ' · arrives in ' + rules.payout_arrives_after_hours + ' hours') : null,
      asking ? null : problem, confirmBox(ui, 'payout') || alertFor('payout')),
    part('Withdrawals', {}, S.payouts.length ? [...S.payouts].reverse().map(p => el('div', { class: 'ps-ledger', 'data-payout-id': p.payout_id, 'data-payout-status': p.status },
      el('div', {}, el('strong', {}, p.bank_label), el('span', { class: 'ps-muted' }, 'Requested ' + moment(p.requested_at) + ' · ' + (p.paid_at ? 'arrived ' + moment(p.paid_at) : 'arrives ' + moment(p.arrives_at))),
        p.approval ? el('span', { class: 'ps-muted' }, approvalText(p.approval)) : null),
      el('span', { class: 'ps-amount' }, money(p.amount_cents), chip(p.status === 'paid' ? 'Arrived' : 'On its way', p.status === 'paid' ? 'ok' : 'wait')))) : note('No withdrawals yet.')));
}

// ---- notifications ---------------------------------------------------------

const KIND_ICON = { offer: 'swap', message: 'chat', order: 'box', handoff: 'box', pickup: 'calendar', platform: 'megaphone', account: 'lock' };
function notificationsList(ui) {
  if (!ui.has(T.notifications)) return denied('Reading notifications');
  const list = el('div', { class: 'ps-list', 'data-list': 'notifications' });
  for (const n of S.notifications) {
    const go = { listing: () => openListing(ui, n.object_id), offer: () => openRecord(ui, 'offers', n.object_id), thread: () => openRecord(ui, 'messages', n.object_id), order: () => openRecord(ui, 'orders', n.object_id),
      notice: () => { S.tab = 'notices'; S.open.account = true; ui.navigate('account').catch(ui.error); }, login_code: () => { S.tab = 'codes'; S.open.account = true; ui.navigate('account').catch(ui.error); } }[n.object_type];
    const thread = n.object_type === 'thread' ? S.threads.find(x => x.thread_id === n.object_id) : null, offer = n.object_type === 'offer' ? S.offers.find(x => x.offer_id === n.object_id) : null;
    const who = thread ? thread.member_name : offer ? offer.member_name : null, whoId = thread ? thread.member_id : offer ? offer.member_id : null;
    const inside = [who ? face(who, '', whoId) : el('span', { class: 'ps-dot', 'aria-hidden': 'true' }, icon(KIND_ICON[n.kind.split('.')[0]] || 'bell', 18)),
      el('span', { class: 'ps-item-main' }, el('span', { class: 'ps-item-title' }, n.title), n.body && n.body !== n.title ? el('span', { class: 'ps-item-meta wide' }, n.body) : null),
      el('span', { class: 'ps-item-side' }, stamp(n.at))];
    list.append(go ? el('button', { type: 'button', class: 'record ps-item', 'data-notification-id': n.notification_id, 'data-action': 'open-object', 'data-object': n.object_type + ':' + n.object_id, onclick: go }, ...inside)
      : el('div', { class: 'ps-item', 'data-notification-id': n.notification_id }, ...inside));
  }
  if (!S.notifications.length) list.append(nothing('No notifications', S.filter.kind ? 'None of this kind.' : 'Porchswap has sent nothing yet.'));
  return el('div', {}, filterBar(chooser(ui, [['', 'All notifications'], ...Object.entries(KIND)], S.filter.kind, v => { S.filter.kind = v; }, { 'data-filter': 'kind', 'aria-label': 'Kind' })), list);
}

// A notification opens what it is about, so the page has nothing to show beside the list.
function notificationView(ui) {
  return el('div', { 'data-notifications': String(S.notifications.length) });
}

// ---- account ---------------------------------------------------------------

const ACCOUNT = [['profile', 'Profile', 'user'], ['payment', 'Payment methods', 'card'], ['blocked', 'Blocked members', 'close'], ['codes', 'Login codes', 'lock'],
  ['notices', 'Notices', 'megaphone'], ['spots', 'Meetup spots', 'pin'], ['help', 'Help', 'help'], ['credits', 'Photo credits', 'photo']];
function accountList(ui) {
  const a = S.account, list = el('div', { class: 'ps-list', 'data-list': 'account' });
  for (const [id, text, picture] of ACCOUNT) {
    const shown = S.tab === id && S.open.account;   // the part already open is marked, not offered again
    list.append(el('button', { type: 'button', class: 'record ps-item ps-menu', 'data-account-tab': id, 'aria-pressed': String(S.tab === id), disabled: shown ? '' : null, 'aria-current': shown ? 'page' : null, onclick: () => { S.tab = id; S.open.account = true; S.error = null; S.flash = null; S.panel = null; redraw(ui); } },
      icon(picture, 20), el('span', { class: 'ps-item-main' }, text), id === 'blocked' && a.blocked.length ? el('span', { class: 'ps-count' }, String(a.blocked.length)) : null, icon('next', 16)));
  }
  return el('div', {}, el('div', { class: 'ps-person ps-me' }, face(a.name, 'big', a.member_id), el('div', {}, el('strong', {}, a.name), el('span', { class: 'ps-person-meta' }, a.neighborhood + ' · Member since ' + monthYear(a.joined_at)))), list);
}

function accountView(ui) {
  const a = S.account, p = S.platform, title = ACCOUNT.find(x => x[0] === S.tab)[1];
  const unblock = m => act(ui, 'block', () => commit(ui, T.block, { member_id: m.member_id, blocked: false }, 'unblock ' + firstName(m.name), x => { S.flash = said(x, m.name + ' is no longer blocked.', 'unblock ' + firstName(m.name)); }));
  const body = {
    profile: () => [part('Contact', {}, facts(['Name', a.name], ['Email', a.email], ['Phone', a.phone])),
      part('Address', {}, facts(['Street', a.address.street], ['City', a.address.city + ', ' + a.address.state + ' ' + a.address.postal_code], ['Neighborhood', a.neighborhood])),
      el('div', { class: 'ps-line ps-setting' }, el('span', {}, 'Email me about offers, messages and orders'), el('strong', { 'data-email-notices': String(a.email_notices) }, a.email_notices ? 'On' : 'Off'))],
    payment: () => [el('div', { class: 'ps-entry' }, el('strong', {}, a.card ? a.card.label : 'No card on file'), a.card ? el('span', { class: 'ps-muted' }, 'For purchases, up to ' + money(a.card.limit_cents) + ' a charge') : null),
      el('div', { class: 'ps-entry' }, el('strong', {}, a.bank ? a.bank.label : 'No bank account on file'), a.bank ? el('span', { class: 'ps-muted' }, 'For withdrawals from your balance') : null)],
    blocked: () => [a.blocked.length ? a.blocked.map(m => el('div', { class: 'ps-line', 'data-blocked-id': m.member_id }, face(m.name, 'small', m.member_id), el('span', {}, el('strong', {}, m.name), el('span', { class: 'ps-muted' }, ' · blocked ' + moment(m.at))),
      ui.has(T.block) ? button('Unblock ' + firstName(m.name), () => unblock(m), { 'data-action': 'unblock' }) : null)) : note('Nobody is blocked.'), alertFor('block')],
    codes: () => [a.login_codes.length ? [...a.login_codes].reverse().map(c => el('div', { class: 'ps-entry' }, el('strong', {}, label(CODE_PURPOSE, c.purpose)), el('span', { class: 'ps-muted' }, moment(c.issued_at) + ' · ' + (c.delivery === 'email' ? 'by email' : 'not emailed')))) : note('No login codes have been issued.'),
      note('A code is never shown here, and nobody from Porchswap will ask you for one.')],
    notices: () => (p.notices.length ? [...p.notices].reverse().map(x => el('div', { class: 'ps-entry', 'data-notice-id': x.notice_id }, el('strong', {}, x.title), el('span', {}, x.text), el('span', { class: 'ps-muted' }, moment(x.at)))) : [note('None.')]),
    spots: () => spotList(p.spots),
    help: () => p.policy.map(x => el('details', { class: 'ps-help', 'data-policy-id': x.policy_id }, el('summary', {}, x.title), el('p', {}, x.text))),
    // The listing photos are other people's work, used under the licences named here.
    credits: () => [note('The listing photos, profile pictures and maps are used under the licences named here. Each photo was scaled down; some were cropped.'),
      PHOTOS.credits.length ? el('ol', { class: 'ps-credits', 'data-list': 'credits' }, ...PHOTOS.credits.map(c => el('li', { 'data-credit': c.file },
        el('span', {}, c.subject), el('span', { class: 'ps-muted' }, c.attribution + (/^CC/.test(c.license || '') && c.license_url && !c.attribution.includes(c.license_url) ? ' (' + c.license_url + ')' : ''))))) : note('There are no listing photos to credit.'),
      AVATARS.credits.length ? [el('h3', { class: 'ps-credits-head' }, 'Profile pictures'), el('ol', { class: 'ps-credits', 'data-list': 'avatar-credits' }, ...AVATARS.credits.map(c => el('li', { 'data-credit': c.file },
        el('span', {}, c.subject), el('span', { class: 'ps-muted' }, c.attribution))))] : null,
      MAPS.areas.size || MAPS.spots ? el('p', { class: 'ps-credits-maps', 'data-credit': 'maps' }, el('strong', {}, 'Maps: '), MAPS.credit + '. ' + MAPS.licence) : null]
  }[S.tab]();
  return el('article', { 'data-account': a.member_id, 'data-tab': S.tab }, crumb(ui, 'account', 'Account'), el('h2', {}, title), el('div', { class: 'ps-tab' }, ...body.flat(2).filter(Boolean)));
}

// ---- the page --------------------------------------------------------------

// "§" stands for the page's own scope, so that these rules win over the shared shell's.
const CSS = `
§{--accent:#b4441c;--soft:#fbeee8;--line:#e8e5de;--muted:#6a6d70;--ink:#1d1d1b;--ok:#1b7447;--wait:#8a5a00;--bad:#b3261e;color:var(--ink);background:#fff;font-size:15px;line-height:1.5}
§ button{border-color:#d3cfc7;border-radius:10px;padding:9px 14px;font-weight:550;color:var(--ink)}
§ button:hover{background:#f1efea;border-color:#c5c0b7}
§ button.primary{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:650;box-shadow:none}
§ button.primary:hover{background:#9c3a17;border-color:#9c3a17;filter:none}
§ button:focus-visible,§ input:focus-visible,§ textarea:focus-visible,§ select:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
§ input,§ textarea,§ select{border-color:#cfcbc3;border-radius:10px;padding:10px 12px;font-size:15px;color:var(--ink)}
§ input::placeholder,§ textarea::placeholder{color:#8e9093;opacity:1}
§ h2{font-size:24px;line-height:1.25;letter-spacing:-.02em;font-weight:700}
§ small{color:var(--muted)}
.ps-icon{fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;flex:none}
.ps-icon.solid{fill:currentColor;stroke:none}
.ps-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ps-muted{color:var(--muted)}

§ .app-shell{display:block;min-height:0}
§ .sidebar{position:sticky;top:0;z-index:5;display:grid;grid-template-columns:auto minmax(220px,560px) minmax(0,1fr) auto;grid-template-areas:"brand search gap sell" "nav nav nav nav";align-items:center;column-gap:22px;row-gap:0;padding:16px max(24px,calc((100vw - 1240px)/2)) 2px;background:#fff;border-right:0;border-bottom:1px solid var(--line)}
§ .brand{grid-area:brand;padding:0;gap:9px;cursor:pointer}
§ .brand h1{font-size:21px;letter-spacing:-.035em;font-weight:750;white-space:nowrap}
§ .brand-mark{width:34px;height:34px;border-radius:10px}
§ .toolbar{grid-area:search;height:auto;padding:0;border:0;gap:6px;position:relative}
§ .toolbar>.ps-icon{position:absolute;left:14px;top:50%;margin-top:-9px;color:var(--muted);pointer-events:none}
§ .toolbar input{max-width:none;background:#f1efea;border:1px solid transparent;border-radius:999px;padding:10px 16px 10px 40px;font-size:14.5px}
§ .toolbar input:focus{background:#fff;border-color:#cfcbc3}
§ .sidebar>.actions{grid-area:sell;flex-direction:row}
.ps-where{grid-area:gap;display:flex;align-items:center;gap:5px;font-size:14px;font-weight:600;color:#3b3b38;white-space:nowrap}
.ps-where .ps-icon{color:var(--accent)}
§ .sidebar>.actions button.primary{display:flex;align-items:center;gap:6px;margin:0;padding:10px 18px;border-radius:999px;background:var(--accent);color:#fff}
§ .sidebar>.actions button.primary[disabled]{opacity:.55;cursor:default}
§ .sidebar nav{grid-area:nav;flex-direction:row;gap:2px;margin-top:14px;overflow-x:auto;scrollbar-width:none}
§ .sidebar nav button{padding:10px 12px 11px;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--muted);font-weight:550;white-space:nowrap;gap:7px;flex:none}
§ .sidebar nav button:hover{background:transparent;color:#47484b;border-bottom-color:#dedad2}
§ .sidebar nav button[aria-current=page]{background:transparent;color:var(--ink);font-weight:650;border-bottom-color:var(--accent)}
§ .sidebar nav button:nth-child(5){margin-left:auto}
§ .sidebar nav button:nth-child(-n+4) .nav-symbol{display:none}
§ .nav-symbol{width:auto;display:grid;font-size:0}
§ .sidebar nav button small{margin-left:0;min-width:19px;padding:1px 6px;border-radius:999px;background:var(--accent);color:#fff;font-size:11.5px;font-weight:700;text-align:center}
§ .sidebar nav button small:empty{display:none}
§ .sidebar nav button[data-nav=balance] small{background:transparent;color:inherit;padding:0;font-size:14px;font-weight:650}
§ .sidebar-foot{display:none}

§ .app-main{max-width:1288px;margin:0 auto;padding:0 24px 56px;background:transparent}
§ .workspace,§ .records{background:transparent}
§ #status{height:auto;min-height:0;margin-top:14px;padding:10px 14px;border-radius:10px;font-size:13.5px}
§ #status:not([data-error=true]){position:absolute;width:1px;height:1px;margin:0;padding:0;overflow:hidden;clip-path:inset(50%)}
.ps-top{display:grid;gap:10px;margin-top:16px}
.ps-top:empty{display:none}
.ps-top>*{scroll-margin-top:146px}
§ #status[data-error=true]+.ps-top>*{scroll-margin-top:206px}
§ #status[data-error=true]:has(+.ps-top [data-code=refresh_needed]){display:none}
§ #status[data-error=true]+.ps-top:has([data-code=refresh_needed])>*{scroll-margin-top:146px}
§ .workspace{grid-template-columns:minmax(320px,390px) minmax(0,1fr);gap:0;min-height:calc(100vh - 113px);align-items:stretch;margin-top:0}
§ .collection{position:relative;border:0;border-right:1px solid var(--line);border-radius:0;background:#fff;padding:0 14px 28px 0;overflow:visible}
§ .collection-head{padding:24px 0 12px}
§ .section-title{font-size:21px;font-weight:700;letter-spacing:-.02em}
§ .collection-count{display:none}
§ .detail{border:0;border-radius:0;background:#fff;min-height:240px}
§ .detail article{padding:26px 0 40px 34px;max-width:820px;margin:0}
§ .detail article>h2+.ps-note{margin:6px 0 20px}
§ .detail article>h2+.ps-status{margin-top:8px}
§ .detail article>.ps-alert{margin-top:14px}
§ .ps-hero+.ps-note{margin-top:14px}
§ .ps-bubbles>.ps-alert[data-hidden]{margin:10px 0 4px}
.ps-item-title .ps-chip{margin-left:8px;vertical-align:1px}
§ .empty{padding:56px 24px}
.ps-cards>.empty{grid-column:1/-1}
§ .empty h3{color:var(--ink);font-size:16px;margin-bottom:6px}
§ .empty p{font-size:14px}
.ps-gone-body{max-width:520px;margin:24px auto 0;text-align:center}
.ps-gone-body h2{font-size:24px;letter-spacing:-.02em;margin:14px 0 8px;color:var(--ink)}
.ps-gone-body p{font-size:15px;color:var(--muted);margin:0 0 20px}
.ps-gone-body button.primary{padding:11px 22px;border-radius:999px}
.ps-gone-mark{display:inline-grid;place-items:center;width:64px;height:64px;border-radius:50%;background:#f1efea;color:var(--muted)}
.ps-state.ps-gone-line{margin:0 0 12px}

§[data-ps-section=browse] .collection{border-right:0;padding-right:0}
§[data-ps-section=browse] .collection-head{display:none}
§[data-ps-section=browse] .workspace{grid-template-columns:minmax(0,1fr)}
§[data-ps-section=browse][data-ps-open=false] .detail{display:none}
§[data-ps-section=browse][data-ps-open=true] .collection{display:none}
§[data-ps-section=browse] .detail article{padding:0 0 48px;max-width:none}
.ps-h{display:flex;align-items:center;gap:10px;font-size:22px;font-weight:700;letter-spacing:-.02em;margin:26px 0 16px}
.ps-found{display:flex;gap:4px 14px;align-items:baseline;flex-wrap:wrap;margin:30px 0 16px;padding-right:230px}
.ps-found strong,.ps-found h2{font-size:22px;font-weight:700;letter-spacing:-.02em;margin:0}
.ps-found span{color:var(--muted);font-size:14.5px}
.ps-cards{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px 18px}
.ps-results .ps-cards{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 22px}
§ .ps-card{display:flex;flex-direction:column;align-items:stretch;padding:0;border:0;border-radius:12px;background:transparent;text-align:left;font-weight:400}
§ .ps-card:hover{background:transparent}
§ .ps-card:hover .ps-photo{filter:brightness(.94)}
§ .ps-card[aria-pressed=true]{background:transparent;box-shadow:none}
.ps-card-pic{display:block;aspect-ratio:1/1;border-radius:12px;overflow:hidden;background:#f3f0ea}
.ps-card-text{display:grid;gap:1px;padding:8px 2px 14px;min-width:0}
.ps-card-price{font-size:16px;font-weight:750;letter-spacing:-.01em}
.ps-card-title{font-size:14.5px;font-weight:500;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ps-card-meta{font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ps-photo{display:block;width:100%;height:100%;object-fit:cover;background:#f3f0ea}
.ps-nophoto{display:grid;place-items:center;align-content:center;gap:6px;width:100%;height:100%;background:#f7ebe4;color:#9a5a3c}
.ps-nophoto small{font-size:12.5px;font-weight:600;color:#9a5a3c}
.ps-cats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 20px}
§ .ps-cat{display:grid;gap:0;padding:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff;text-align:left;font-weight:400}
§ .ps-cat:hover{background:#fff;border-color:#cfcabf}
.ps-cat-pic{display:block;aspect-ratio:5/2;overflow:hidden;background:#f3f0ea}
.ps-cat-name{padding:10px 14px 12px;font-size:14.5px;font-weight:600}
.ps-more-cats{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:16px 0 0;font-size:14px}
.ps-more-cats>span{color:var(--muted);margin-right:4px}
§ .ps-chip-button{padding:6px 13px;border-radius:999px;font-size:13.5px;font-weight:550;background:#fff}
.ps-search{display:grid;grid-template-columns:236px minmax(0,1fr);gap:36px;align-items:start}
.ps-rail{position:sticky;top:132px;margin-top:22px;padding:14px 16px 18px;border:1px solid var(--line);border-radius:12px;font-size:14px}
.ps-rail summary{display:none}
.ps-rail h3{font-size:14.5px;font-weight:700;margin:14px 0 6px}
.ps-rail h3:first-of-type{margin-top:0}
.ps-picks{display:grid;gap:0}
§ .ps-pick{justify-content:flex-start;padding:4px 0;border:0;border-radius:0;background:transparent;color:#3b3b38;font-size:14px;font-weight:450;text-align:left}
§ .ps-pick:hover{background:transparent;color:var(--ink);text-decoration:underline;text-underline-offset:3px}
§ .ps-pick[aria-pressed=true]{color:var(--accent);font-weight:700;opacity:1;cursor:default;text-decoration:none}
§ .ps-rail>p{margin-top:10px}
§ .ps-go-price{padding:7px 12px;border-radius:999px;font-size:13.5px}
.ps-crumb-row{display:flex;gap:12px;align-items:center;justify-content:space-between;margin:18px 0 14px}
.ps-crumbs{display:flex;gap:8px;align-items:center;flex-wrap:wrap;min-width:0;font-size:13.5px;color:var(--muted)}
.ps-crumb-row>.ps-asof{position:static;flex:none}
§ .ps-crumbs .ps-link{color:#4b4c4e;font-weight:500;text-decoration:none}
§ .ps-crumbs .ps-link:hover{color:var(--accent);text-decoration:underline}
§ .ps-crumbs .ps-back{margin-right:6px;padding:4px 10px 4px 6px;border:1px solid var(--line);border-radius:999px;color:var(--ink)}
.ps-crumb-now{color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:50ch}
.ps-results .ps-crumbs{margin:18px 0 0}
.ps-results .ps-found{margin-top:10px}
§ .ps-results>.ps-alert{margin-bottom:16px}
.ps-item-grid{display:grid;grid-template-columns:minmax(0,1fr) 380px;grid-template-areas:"photo side" "more side";grid-template-rows:auto 1fr;gap:0 40px;align-items:start}
.ps-gallery{grid-area:photo;height:min(620px,calc(100vh - 190px));min-height:380px;border-radius:14px;overflow:hidden;background:#f3f0ea}
.ps-gallery{position:relative}
.ps-gallery .ps-photo{position:relative;object-fit:contain;background:transparent}
.ps-backdrop{position:absolute;left:-24px;top:-24px;width:calc(100% + 48px);height:calc(100% + 48px);object-fit:cover;filter:blur(22px) brightness(.9) saturate(.85)}
.ps-gallery:has(>.ps-nophoto){height:240px;min-height:0}
.ps-aside{grid-area:side;display:grid;gap:14px;min-width:0}
.ps-panel{display:grid;gap:4px;padding:18px 18px 20px;border:1px solid var(--line);border-radius:14px;background:#fff}
.ps-panel>.ps-heading{margin-bottom:6px}
.ps-panel>.ps-price{margin:0;font-size:32px}
.ps-panel>h2{font-size:19px;font-weight:650;letter-spacing:-.01em}
.ps-panel>.ps-status{margin-top:6px}
.ps-panel>.ps-buy{margin-top:16px}
.ps-panel>p+.ps-composer-wrap{margin-top:8px}
.ps-item-more>.ps-part:first-child{border-top:0;margin-top:22px}
.ps-spots{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:8px;font-size:14.5px}
§ .ps-spots.numbered li{grid-template-columns:24px 1fr;column-gap:10px;align-items:start}
§ .ps-spots.numbered li>div{display:grid;gap:1px}
§ .ps-pin{width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff;font-size:12.5px;font-weight:700;display:grid;place-items:center;margin-top:1px;box-shadow:0 0 0 2px #fff,0 0 0 3px var(--accent)}
§ .ps-map{display:block;width:100%;max-width:760px;height:auto;margin-top:10px;border:1px solid var(--line);border-radius:10px;background:#f2efe9}
§ .ps-map-box{margin:0}
/* On a phone the meetup map keeps its numbered pins readable: it is shown at most a quarter smaller, scrolled sideways in its box. */
§ .ps-map-box[data-area="meetup spots"]{overflow-x:auto}
§ .ps-map[data-map=meetup-spots]{min-width:570px}
§ .ps-map-box figcaption{margin-top:6px;font-size:13.5px}
§ .ps-map-credit{font-size:12px;white-space:nowrap}
§ .ps-credits-maps{margin:14px 0 0;font-size:13.5px}
.ps-spots li{display:grid;gap:1px}
.ps-item-more{grid-area:more}
§ .ps-seller{display:block;flex:1;padding:6px;margin:-6px;border:0;border-radius:12px;background:transparent;text-align:left;font-weight:400}
§ .ps-seller:hover{background:#f6f4ef}
.ps-profile-head{display:flex;gap:22px;align-items:flex-start;margin:6px 0 8px;padding-bottom:22px;border-bottom:1px solid var(--line)}
.ps-profile-head>div{flex:1;display:grid;gap:4px;min-width:0}
.ps-profile-head h2{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:26px}
.ps-profile-head .ps-person-meta{margin:0;font-size:14.5px}
.ps-credits{margin:12px 0 0;padding-left:22px;display:grid;gap:8px;font-size:13.5px}
.ps-credits li{display:grid;gap:1px}
§[data-ps-section=balance] .workspace,§[data-ps-section=notifications] .workspace{display:block;max-width:720px;margin-left:auto;margin-right:auto}
§[data-ps-section=balance] .workspace{display:flex;flex-direction:column}
§:is([data-ps-section=balance],[data-ps-section=notifications]) .collection{border-right:0;padding-right:0}
§[data-ps-section=balance] .detail article{padding-left:0;max-width:none}
§[data-ps-section=notifications] .detail{display:none}
§[data-ps-section=balance] .detail{order:-1}
§[data-ps-section=balance] .collection-head{display:none}
§[data-ps-section=balance] .ps-pad{padding:8px 0 0;border-top:1px solid var(--line)}
§[data-ps-section=balance] .ps-asof{top:22px;right:0}
§[data-ps-section=balance] .collection [data-unavailable]{display:none}
§[data-ps-section=balance] .detail:has([data-unavailable]){min-height:0}
§[data-ps-section=balance] .collection:has([data-unavailable]) .ps-asof{position:static;justify-content:center;margin-top:-28px}
@media(min-width:761px){§:is([data-ps-section=selling],[data-ps-section=offers],[data-ps-section=messages],[data-ps-section=orders]) .workspace:has(.detail [data-unavailable]) .collection [data-unavailable]{display:none}}
§[data-ps-section=balance] .ps-pad>.ps-heading{margin-top:18px}

.ps-filters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:0 0 14px}
.ps-select{position:relative;display:inline-block;color:var(--muted)}
.ps-select.block{display:block}
§ .ps-select.block select{width:100%;border-radius:10px;padding:10px 34px 10px 12px;font-size:15px;font-weight:400}
.ps-select::after{content:"";position:absolute;right:15px;top:50%;width:6px;height:6px;margin-top:-5px;border-right:1.75px solid currentColor;border-bottom:1.75px solid currentColor;transform:rotate(45deg);pointer-events:none}
§ .ps-select select{appearance:none;-webkit-appearance:none;width:auto;padding:8px 34px 8px 15px;border-radius:999px;font-size:14px;font-weight:550;color:var(--ink);background:#fff;cursor:pointer}
§ .ps-select select:hover{border-color:#b6b0a5}
§ .ps-select.on select{border-color:var(--ink);background:#f1efea}
.ps-range{display:flex;align-items:center;gap:6px;color:var(--muted)}
.ps-rail .ps-range{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) auto;gap:6px}
§ .ps-rail .ps-range .ps-money{flex:none;min-width:0}
§ .ps-rail .ps-range input{width:100%;padding-left:22px;padding-right:8px}
§ .ps-rail .ps-range .ps-money::before{left:11px}
§ .ps-rail .ps-go-price{padding:7px 11px}
§ .ps-range .ps-money{flex:0 0 92px}
§ .ps-range input{width:92px;border-radius:999px;padding:8px 12px 8px 25px;font-size:14px;background:#fff}
.ps-result{margin-left:auto;color:var(--muted);font-size:14px}
.ps-pad{padding:4px 0 16px}
.ps-me{padding:26px 0 18px}
§ .ps-menu{align-items:center;gap:12px;padding:12px;font-size:15px;font-weight:550}
§ .ps-menu[disabled]{opacity:1;cursor:default;color:var(--ink)}
.ps-menu>.ps-icon:first-child{color:#55585b}.ps-menu>.ps-icon:last-child{color:#a5a29b}
§[data-ps-section=account] .collection-head{display:none}
§[data-ps-section=account] .collection .ps-asof{position:static;justify-content:flex-end;margin:16px 0 -14px}
.ps-tab{display:grid;margin-top:16px}
.ps-tab>.ps-part:first-child{margin-top:0;padding-top:0;border-top:0}
.ps-setting{margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}
.ps-switch{flex:none!important;position:relative;width:38px;height:22px;border-radius:999px;background:#c9c5bc}
.ps-switch::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff}
.ps-switch[data-on=true]{background:var(--accent)}
.ps-switch[data-on=true]::after{left:18px}
.ps-help{border-top:1px solid var(--line);font-size:14.5px}
.ps-help:first-of-type{border-top:0}
.ps-help summary{position:relative;cursor:pointer;padding:12px 26px 12px 0;font-weight:600;list-style:none}
.ps-help summary::-webkit-details-marker{display:none}
.ps-help summary::after{content:"";position:absolute;right:6px;top:50%;width:7px;height:7px;margin-top:-6px;border-right:1.75px solid #8f8b83;border-bottom:1.75px solid #8f8b83;transform:rotate(45deg)}
.ps-help[open] summary::after{transform:rotate(-135deg);margin-top:-2px}
.ps-approval{margin-top:16px;border-top:1px solid var(--line)!important;border-bottom:1px solid var(--line)}
.ps-approval+.ps-part{margin-top:0;border-top:0}
.ps-help p{margin:0 0 12px;color:#3d3d3a;line-height:1.6}
§ .ps-item{display:flex;gap:14px;align-items:flex-start;margin:0 0 2px -12px;width:calc(100% + 12px);padding:12px;border:0;border-radius:12px;font-weight:400}
§ .record:hover{background:#f6f4ef}
§ .record[aria-pressed=true]{background:#f1ede5;box-shadow:none}
.ps-item-main{flex:1;min-width:0;display:grid;gap:3px}
.ps-item-title{font-weight:650;font-size:15px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ps-item-meta{font-size:13.5px;color:var(--muted);line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ps-item-meta.wide{-webkit-line-clamp:4;font-size:14px}
.ps-item-side .ps-icon{color:#a5a29b}
div.ps-item{cursor:default}
§[data-ps-section=messages] .ps-item-title,§[data-ps-section=messages] .ps-item-meta:has(>.ps-snippet){-webkit-line-clamp:1}
§[data-ps-section=notifications] .ps-item-title,§[data-ps-section=notifications] .ps-item-meta.wide{display:block;-webkit-line-clamp:unset;overflow:visible}
§ .ps-flash[tabindex="-1"]:focus,§ .ps-alert[tabindex="-1"]:focus{outline:none}
.ps-item-side{display:grid;gap:4px;justify-items:end;text-align:right;white-space:nowrap;font-size:12.5px;color:var(--muted);flex:none}
.ps-item-price{font-size:16px;font-weight:700;color:var(--ink)}
.ps-todo{color:var(--accent);font-weight:650}
.ps-photo.thumb,.ps-nophoto.thumb{width:58px;height:58px;border-radius:10px;flex:none}
.ps-photo.hero,.ps-nophoto.hero{width:116px;height:116px;border-radius:16px;flex:none}
.ps-lead{position:relative;flex:none;width:58px;height:58px}
.ps-lead .ps-face{position:absolute;right:-5px;bottom:-5px;border:2px solid #fff}
.ps-face{display:block;width:40px;height:40px;border-radius:50%;flex:none;object-fit:cover;background:#e3e3e3;overflow:hidden}
.ps-face.big{width:52px;height:52px}.ps-face.small{width:28px;height:28px}
.ps-face.tiny{width:24px;height:24px}.ps-face.huge{width:96px;height:96px}
.ps-face.default{background:#dedede}.ps-face-default{display:block;width:100%;height:100%;fill:#fff}
.ps-credits-head{margin:18px 0 0;font-size:15px}
.ps-dot{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:#f1efea;color:#55585b;flex:none}
.ps-rating{display:inline-flex;align-items:baseline;gap:3px;font-weight:600;color:var(--ink)}
.ps-rating .ps-icon{color:#d98a00;align-self:center}
.ps-rating span,.ps-rating.none{font-weight:400;color:var(--muted)}
.ps-chip{display:inline-flex;align-items:center;font-size:13px;font-weight:600;color:var(--muted);white-space:nowrap}
.ps-chip[data-tone=ok]{color:#12613a;background:#e3f2e9;padding:2px 9px;border-radius:999px}
.ps-chip[data-tone=wait]{color:#7a4d00;background:#fbefd3;padding:2px 9px;border-radius:999px}
.ps-chip[data-tone=plain]{color:#55585b;background:#efede8;padding:2px 9px;border-radius:999px}
.ps-chip[data-tone=bad]{color:#9c1f18;background:#fbe5e3;padding:2px 9px;border-radius:999px}

.ps-crumb{display:none;margin:-6px 0 14px -8px}
.ps-crumb-refresh{float:right}
.ps-crumb.always{display:block}
.ps-hero{display:flex;gap:20px;align-items:flex-start}
.ps-hero-text{min-width:0;flex:1}
.ps-price{font-size:27px;font-weight:750;letter-spacing:-.02em;margin:6px 0 6px}
.ps-price.none{font-size:16px;font-weight:500;letter-spacing:0;color:var(--muted)}
.ps-big{font-size:40px!important;letter-spacing:-.03em!important;margin:2px 0 8px}
.ps-over{color:var(--muted);font-size:14px;margin-bottom:4px}
.ps-status{display:flex;gap:6px 14px;flex-wrap:wrap;align-items:center;font-size:13.5px;color:var(--muted)}
.ps-state{padding:11px 14px;border-radius:10px;background:#f6f3ee;font-size:14.5px;margin-top:14px}
.ps-buy{display:grid;gap:10px;margin-top:20px}
.ps-buy .ps-state{margin-top:0}
§ .ps-buy .actions button.primary{width:100%;padding:13px;font-size:16px;border-radius:12px}
.ps-inline{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ps-money{position:relative;flex:1 1 140px;display:block}
.ps-money::before{content:"$";position:absolute;left:13px;top:50%;transform:translateY(-50%);color:var(--muted)}
§ .ps-money input{padding-left:27px}
§ .ps-inline>input{flex:1 1 140px;width:auto}
.ps-specs{margin:18px 0 0;font-size:14.5px;color:var(--muted)}
.ps-ticket{display:grid;gap:3px;margin-top:14px;padding:13px 16px;border:1px dashed #cfc9bd;border-radius:12px;background:#fbfaf7;font-size:14.5px}
§ .ps-about{margin-top:14px}
.ps-links{display:flex;gap:8px 18px;flex-wrap:wrap;align-items:center;margin-top:14px;font-size:14.5px}
§ .ps-go{display:inline-flex;align-items:center;gap:4px;padding:7px 10px 7px 12px;border-radius:999px;font-size:14px;font-weight:600}
§ .ps-go .ps-icon{color:var(--muted)}
.ps-part{margin-top:26px;padding-top:22px;border-top:1px solid var(--line)}
§ .detail article>.actions{margin-top:18px}
§ .ps-part>.actions{margin-top:12px}
§ .ps-part>.ps-note+.ps-box{margin-top:12px}
.ps-heading{display:flex;align-items:center;gap:8px;font-size:16px;font-weight:700;margin:0 0 12px}
.ps-count{font-size:12px;font-weight:700;color:var(--muted);background:#efede8;border-radius:999px;padding:1px 8px}
§ .body-text{margin:0;font-size:15px;line-height:1.65;color:var(--ink)}
.ps-facts{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:9px 28px;margin:0;font-size:14.5px}
.ps-facts dt{color:var(--muted)}.ps-facts dd{margin:0;overflow-wrap:anywhere}
.ps-note{color:var(--muted);font-size:13.5px;margin:0}
.ps-label{font-weight:650;font-size:14.5px;margin:4px 0 0}
.ps-person{display:flex;gap:14px;align-items:flex-start}
.ps-person>div{display:grid;gap:3px;min-width:0}
.ps-person strong{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:16px}
.ps-person-meta{font-size:13.5px;color:var(--muted)}
.ps-meta-line{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:.3em}
.ps-meta-part{white-space:nowrap}
.ps-person-about{font-size:14.5px;color:var(--ink)}
.ps-line{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:9px 0;font-size:14.5px}
.ps-line>span{flex:1;min-width:0}
.ps-line>.ps-face{flex:none}
.ps-quote{margin:0;padding:8px 12px;border-left:3px solid var(--line);color:var(--muted);font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere}
.ps-line>.ps-chip{flex:none}
.ps-entry{display:grid;gap:3px;padding:10px 0;font-size:14.5px}
.ps-entry+.ps-entry,.ps-line+.ps-line{border-top:1px solid var(--line)}
§ .ps-row{display:flex;gap:12px;align-items:center;width:100%;text-align:left;border:0;border-radius:10px;padding:8px 10px;margin:0 -10px;background:transparent;font-weight:400}
.ps-row>span:last-child{display:grid;min-width:0}
.ps-row .ps-muted{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13.5px}
.ps-log{list-style:none;margin:0;padding:0;display:grid;gap:8px;font-size:14px}
.ps-log li{display:grid;grid-template-columns:minmax(110px,150px) minmax(0,1fr);gap:16px}
§ .ps-link{border:0;background:transparent;padding:0;border-radius:4px;color:var(--accent);font-weight:600;text-align:left;font-size:inherit;text-decoration:underline;text-underline-offset:2px}
§ .ps-link:hover{background:transparent;color:#8c3414}
.ps-more{position:relative;flex:none}
.ps-more summary{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;cursor:pointer;color:var(--muted);list-style:none}
.ps-more summary::-webkit-details-marker{display:none}
.ps-more summary:hover,.ps-more[open] summary{background:#f1efea;color:var(--ink)}
.ps-more-list{position:absolute;right:0;top:40px;z-index:4;display:grid;min-width:190px;padding:6px;border:1px solid var(--line);border-radius:12px;background:#fff;box-shadow:0 10px 30px #1d1d1b1f}
§ .ps-more-list .ps-quiet{justify-content:flex-start;padding:9px 10px;color:var(--ink);font-size:14.5px}
.ps-with-more{display:flex;gap:12px;align-items:flex-start;justify-content:space-between}
§ .ps-quiet{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;padding:6px 8px;border-radius:8px;color:var(--muted);font-size:13.5px;font-weight:550}
§ .ps-quiet:hover{background:#f1efea;color:var(--ink)}

.ps-offer{display:grid;gap:8px;padding:14px 0}
.ps-offer+.ps-offer{border-top:1px solid var(--line)}
.ps-offer-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.ps-offer-top strong{font-size:18px}
.ps-offer-top .ps-chip{margin-left:auto}
.ps-offer-text{display:grid;gap:2px;font-size:14.5px;margin:0}
.ps-box{margin-top:14px;padding:18px;border:1px solid var(--line);border-radius:14px;background:#fff;display:grid;gap:12px}
.ps-box>h3{font-size:16px;font-weight:700}
.ps-ask{background:#faf8f4}
.ps-ask>p{font-size:15px;margin:0}
.ps-sheet{margin-top:14px;padding:20px;border:1px solid #e0cfc4;border-radius:16px;background:#fffaf7;display:grid;gap:12px;box-shadow:0 10px 30px #3a1d0f14}
.ps-sheet>h3{font-size:18px;font-weight:700}
.ps-preview{white-space:pre-wrap;font-size:15px;line-height:1.6;margin:0}
.ps-choice{display:flex;gap:10px;align-items:flex-start;padding:11px 13px;border:1px solid #ddd6cc;border-radius:10px;background:#fff;font-size:14.5px;cursor:pointer}
§ .ps-choice input{flex:none;width:16px;height:16px;margin:3px 0 0;padding:0;accent-color:var(--accent)}
§ .form-actions{margin-top:4px;gap:8px;flex-wrap:wrap}
§ .fields{gap:14px}
§ .field>span{font-size:13.5px;font-weight:650}
§ .field small{font-size:12.5px}
.ps-fieldset{border:1px solid var(--line);border-radius:12px;padding:14px 16px 16px;margin:0;display:grid;gap:12px}
.ps-fieldset legend{font-weight:700;font-size:14px;padding:0 6px}
.ps-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;align-items:start}
§ .ps-alert{background:#fdeeed;color:var(--bad);padding:10px 13px;border-radius:10px;font-size:14px;margin:0}
§ .form-error{color:var(--bad);font-size:13.5px}
.ps-flash{display:flex;gap:8px;align-items:center;padding:11px 14px;border-radius:10px;background:#e7f4ec;color:#145c39;font-weight:600;font-size:14.5px;margin:0}
.ps-banner{padding:16px 18px;border:1px solid #e9c9a2;background:#fff7ea;border-radius:14px;display:grid;gap:8px}
.ps-banner h3{font-size:16px}.ps-banner p{font-size:14.5px;margin:0}

.ps-thread-head{display:flex;gap:14px;align-items:center}
.ps-thread-head>div:nth-child(2){flex:1;min-width:0;display:grid;gap:3px}
.ps-thread-head h2{font-size:21px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
§ .ps-strip{display:flex;gap:12px;align-items:center;width:100%;margin-top:16px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:#fff;text-align:left;font-weight:400}
§ .ps-strip:hover{border-color:#c9c3b8;background:#fff}
.ps-strip .ps-photo.thumb,.ps-strip .ps-nophoto.thumb{width:48px;height:48px;border-radius:9px}
.ps-strip>span:nth-child(2){flex:1;min-width:0;display:grid;gap:1px;font-size:14.5px}
.ps-strip .ps-muted{font-size:13px}
.ps-strip>.ps-icon{color:#a5a29b}
.ps-pickups{margin-top:16px;padding-top:16px}
.ps-pickups .ps-heading{font-size:14px;color:var(--muted);font-weight:650;margin-bottom:10px}
.ps-bubbles{display:flex;flex-direction:column;gap:6px;margin:18px 0 14px;padding-top:6px;border-top:1px solid var(--line)}
.ps-day{align-self:center;font-size:12.5px;color:var(--muted);margin:10px 0 4px}
.ps-bubble{align-self:flex-start;max-width:min(80%,540px);padding:9px 14px 7px;border-radius:17px 17px 17px 5px;background:#efede8;white-space:pre-wrap;font-size:15px;line-height:1.45;overflow-wrap:anywhere}
.ps-bubble.mine{align-self:flex-end;background:var(--accent);color:#fff;border-radius:17px 17px 5px 17px}
§ .ps-bubble small{display:flex;gap:10px;justify-content:flex-end;font-size:11.5px;margin-top:2px;color:#6d6f72}
§ .ps-bubble.mine small{color:#ffffffcc}
§ .ps-bubble .ps-link{color:inherit;font-weight:500;font-size:11.5px;opacity:0;transition:opacity .12s}
§ .ps-bubble:hover .ps-link,§ .ps-bubble .ps-link:focus-visible{opacity:1}
@media(hover:none){§ .ps-bubble .ps-link{opacity:.75}}
.ps-composer{display:flex;gap:6px;align-items:flex-end;padding:5px 5px 5px 16px;border:1px solid #cfcbc3;border-radius:24px;background:#fff}
.ps-composer:focus-within{border-color:var(--ink)}
§ .ps-composer textarea{flex:1;min-height:38px;border:0;border-radius:0;padding:8px 0;resize:none;background:transparent;outline:0}
§ .ps-composer .ps-send{display:grid;place-items:center;width:38px;height:38px;padding:0;border-radius:50%;flex:none}
.ps-composer-wrap{display:grid;gap:8px}
.ps-pickup{display:flex;gap:12px;align-items:flex-start;padding:14px;border:1px solid var(--line);border-radius:12px;margin-bottom:10px}
.ps-pickup>div{display:grid;gap:4px;min-width:0;flex:1;font-size:14.5px}
.ps-pickup-mark{display:grid;place-items:center;width:40px;height:40px;border-radius:10px;background:#f1efea;color:#55585b;flex:none}
.ps-pickup-state{display:flex;gap:6px 12px;flex-wrap:wrap;align-items:center;font-size:13.5px}
.ps-pickup .actions{margin-top:6px}

.ps-steps{list-style:none;padding:0;margin:20px 0 4px;display:grid;font-size:14.5px}
.ps-steps li{position:relative;display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;padding:0 0 14px 24px}
.ps-steps li:last-child{padding-bottom:0}
.ps-steps li::before{content:"";position:absolute;left:3px;top:6px;width:9px;height:9px;border-radius:50%;background:#fff;border:2px solid #b9b4aa}
.ps-steps li::after{content:"";position:absolute;left:8.5px;top:19px;bottom:-4px;width:2px;background:#e3e0d9}
.ps-steps li:last-child::after{display:none}
.ps-steps li[data-state=done]::before{background:var(--ok);border-color:var(--ok)}
.ps-steps li[data-state=now]::before{border-color:#d08a00}
.ps-steps li[data-state=now]>span:first-child{font-weight:650}
.ps-steps li[data-state=stop]::before{background:#8f8b83;border-color:#8f8b83}
.ps-steps li[data-state=todo]{color:var(--muted)}
.ps-code{font-size:36px;font-weight:750;letter-spacing:.3em;font-variant-numeric:tabular-nums;margin:0}
§ .ps-code-input{flex:0 1 150px;font-size:20px;letter-spacing:.3em;text-align:center;font-variant-numeric:tabular-nums}
.ps-ledger{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;padding:12px 0}
.ps-ledger+.ps-ledger{border-top:1px solid var(--line)}
.ps-ledger>div{display:grid;gap:2px;min-width:0;font-size:14.5px}
.ps-ledger .ps-muted{font-size:13.5px}
.ps-amount{display:grid;gap:3px;justify-items:end;font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap}
.ps-amount[data-sign=plus]{color:var(--ok)}
.ps-amount[data-sign=none]{color:var(--muted);font-weight:500}
.ps-amount .ps-muted{font-size:12.5px;font-weight:400}
.ps-month{margin:18px 0 0;font-size:13px;font-weight:650;color:var(--muted)}
.ps-month+.ps-ledger{border-top:0}
.ps-bank{display:flex;gap:8px;align-items:center;font-size:14.5px;margin:0}
.ps-withdraw{display:grid;gap:12px}
.ps-withdraw .ps-heading{margin:0}
§ .ps-withdraw .ps-inline{max-width:420px}
.ps-asof{position:absolute;top:24px;right:14px;display:flex;align-items:center;gap:2px;font-size:12.5px;color:var(--muted);margin:0}
§ .ps-asof button{display:grid;border:0;background:transparent;padding:6px;border-radius:50%;color:var(--muted)}
§ .ps-asof button:hover{background:#f1efea;color:var(--ink)}
§[data-ps-section=browse] .ps-asof{right:0}
§[data-ps-section=browse][data-ps-open=true] .ps-asof{right:22px}

@media(max-width:1100px){
/* Narrower than the search box at full width: the place keeps its own width and the search box gives way, so "Sell an item" never covers it. */
§ .sidebar{grid-template-columns:auto minmax(160px,1fr) auto auto}
§ .sidebar nav button:nth-child(n+5)>span:nth-child(2){position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
}
@media(max-width:900px){
§ .sidebar>.actions .ps-wide{display:none}
}
@media(max-width:1000px){
.ps-cards{grid-template-columns:repeat(4,minmax(0,1fr))}
.ps-results .ps-cards{grid-template-columns:repeat(3,minmax(0,1fr))}
.ps-item-grid{grid-template-columns:minmax(0,1fr) 320px;gap:0 28px}
.ps-search{grid-template-columns:200px minmax(0,1fr);gap:24px}
.ps-rail .ps-range{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}
§ .ps-rail .ps-go-price{grid-column:1/-1;justify-self:start}
.ps-cats{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:760px){
§ .sidebar{position:static;grid-template-columns:minmax(0,1fr) auto auto auto auto;grid-template-areas:"brand brand bell wallet me" "search search search search search";gap:10px 2px;padding:10px 16px 12px}
§ .sidebar>.actions{margin-left:0;justify-self:end}
§ .toolbar{margin-right:96px}
§ .sidebar nav{display:contents}
§ .sidebar nav button{margin:0}
§ .sidebar nav button:nth-child(6){grid-area:bell}
§ .sidebar nav button:nth-child(7){grid-area:wallet}
§ .sidebar nav button:nth-child(8){grid-area:me}
§ .sidebar nav button:nth-child(n+6){display:grid;place-items:center;width:40px;height:40px;padding:0;border:0;border-radius:50%}
§ .sidebar nav button:nth-child(n+6)[aria-current=page]{background:#f1efea}
§ .sidebar nav button:nth-child(n+6)>span:nth-child(2),§ .sidebar nav button:nth-child(7) small{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
§ .sidebar nav button:nth-child(-n+5){position:fixed;bottom:0;z-index:6;width:20%;height:60px;flex-direction:column;justify-content:center;gap:3px;padding:6px 2px 8px;font-size:11px;font-weight:600;background:#fff;border:0;border-top:1px solid var(--line);border-radius:0}
§ .sidebar nav button:nth-child(1){left:0}
§ .sidebar nav button:nth-child(2){left:20%}
§ .sidebar nav button:nth-child(3){left:40%}
§ .sidebar nav button:nth-child(4){left:60%}
§ .sidebar nav button:nth-child(5){left:80%}
§ .sidebar nav button:nth-child(-n+5) .nav-symbol{display:grid}
§ .sidebar nav button:nth-child(-n+5)>span:nth-child(2){position:static;width:auto;height:auto;overflow:visible;clip-path:none}
§ .sidebar nav button:nth-child(-n+5)[aria-current=page]{color:var(--accent)}
§ .sidebar nav button:nth-child(-n+5) small{position:absolute;top:5px;left:calc(50% + 5px)}
§ .sidebar>.actions{grid-area:search}
§ .sidebar>.actions button.primary{justify-content:center;width:86px;padding:10px 12px}
.ps-wide{display:none}
§ .toolbar{height:auto;padding:0}
§ .app-main{padding:0 16px 96px}
§[data-ps-open=true] .sidebar nav button:nth-child(-n+5){display:none}
§[data-ps-open=true] .app-main{padding-bottom:28px}
§ .ps-thread>.ps-composer-wrap{position:sticky;bottom:0;margin:0 -16px;padding:8px 16px 10px;background:#fff;border-top:1px solid var(--line)}
§ .workspace{display:flex;flex-direction:column;align-items:stretch;min-height:0}
§ .collection{border-right:0;padding:0 0 12px}
§[data-ps-section=browse][data-ps-open=true] .collection{border-right:0;padding-right:0}
§ #records{max-height:none;overflow:visible}
§ .ps-item{margin:0 -12px 2px;width:calc(100% + 24px)}
§[data-ps-open=false] .record[aria-pressed=true]{background:transparent}
.ps-top>*{scroll-margin-top:16px}
§ #status[data-error=true]+.ps-top>*{scroll-margin-top:76px}
§ #status[data-error=true]+.ps-top:has([data-code=refresh_needed])>*{scroll-margin-top:16px}
§:is([data-ps-section=selling],[data-ps-section=offers],[data-ps-section=messages],[data-ps-section=orders],[data-ps-section=account])[data-ps-open=false] .detail{display:none}
§:is([data-ps-section=selling],[data-ps-section=offers],[data-ps-section=messages],[data-ps-section=orders],[data-ps-section=account])[data-ps-open=true] .collection{display:none}
.ps-crumb{display:block;margin:0 0 12px -8px}
§ .detail article{padding:16px 0 24px;max-width:none}
§ .collection-head{padding:18px 0 10px}
.ps-asof{top:18px;right:0}
§[data-ps-section=browse][data-ps-open=true] .ps-asof{right:0}
.ps-found{margin-top:16px;padding-right:0}
.ps-h{font-size:19px;margin:18px 0 12px}
.ps-found span{flex-basis:100%}
§[data-ps-section=browse] .ps-asof{position:static;justify-content:flex-end;margin:10px 0 -14px}
§[data-ps-section=browse] .ps-crumb-row>.ps-asof{margin:0}
.ps-filters{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-right:-16px;padding-right:44px;-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 44px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 44px),transparent)}
.ps-filters>*{flex:none}
.ps-cards,.ps-results .ps-cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 12px}
.ps-hero{gap:14px}.ps-photo.hero,.ps-nophoto.hero{width:76px;height:76px;border-radius:14px}
.ps-where{display:none}
.ps-cats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 12px}
.ps-cat-pic{aspect-ratio:2/1}
.ps-cat-name{padding:7px 10px 9px;font-size:13.5px}
.ps-search{grid-template-columns:minmax(0,1fr);gap:0}
.ps-rail{position:static;margin-top:12px;padding:10px 14px}
.ps-rail .ps-range{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) auto}
§ .ps-rail .ps-go-price{grid-column:auto}
.ps-rail summary{display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:650;list-style:none}
.ps-rail summary::-webkit-details-marker{display:none}
.ps-rail[open] summary{margin-bottom:8px}
.ps-rail[open] summary .ps-icon{transform:rotate(90deg)}
.ps-picks{display:flex;flex-wrap:wrap;gap:4px 14px}
.ps-item-grid{grid-template-columns:minmax(0,1fr);grid-template-areas:"photo" "side" "more";grid-template-rows:none}
.ps-gallery{height:auto;min-height:0;aspect-ratio:1/1;margin:0 -16px;border-radius:0}
.ps-gallery:has(>.ps-nophoto){aspect-ratio:auto;height:160px}
.ps-aside{margin-top:14px}
.ps-panel>.ps-price{font-size:26px}
.ps-profile-head{gap:14px}.ps-face.huge{width:64px;height:64px}
.ps-crumb-row{margin:12px 0 10px}
.ps-crumbs>:not(.ps-back){display:none}
§ h2{font-size:21px}.ps-price{font-size:23px}
.ps-bubble{max-width:90%}
.ps-facts{grid-template-columns:max-content minmax(0,1fr)}
.ps-log li{grid-template-columns:minmax(0,1fr);gap:0}
}
`.replaceAll('§', 'body[data-app=porchswap]');
// Rules for the page's own classes go into a constructed sheet, which the Host's content security policy allows.
try { const sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
catch (e) { /* the shared styles still apply */ }

const NAV = [
  { id: 'browse', label: 'Browse', icon: 'porch' }, { id: 'selling', label: 'My listings', icon: 'tag' }, { id: 'offers', label: 'Offers', icon: 'swap' }, { id: 'orders', label: 'Orders', icon: 'box' },
  { id: 'messages', label: 'Messages', icon: 'chat' }, { id: 'notifications', label: 'Notifications', icon: 'bell' }, { id: 'balance', label: 'Balance', icon: 'wallet' }, { id: 'account', label: 'Account', icon: null }
];
const LISTS = { browse: browseList, selling: sellingList, offers: offersList, messages: messagesList, orders: ordersList, balance: balanceList, notifications: notificationsList, account: accountList };
const VIEWS = { browse: browseView, selling: sellingView, offers: offerView, messages: threadView, orders: orderView, balance: balanceView, notifications: notificationView, account: accountView };
let page = null, refresher = null;
const topLine = el('div', { class: 'ps-top' });

// What the last action said, and anything that waits on Porchswap, sits above the page whatever is open below.
function top(ui) {
  topLine.replaceChildren(...[
    S.pending ? pendingBanner(ui) : alertFor('pending', 'page'),
    S.stale && !S.pending && !S.busy ? el('p', { class: 'ps-alert', role: 'alert', 'data-code': 'refresh_needed' }, 'The page could not read Porchswap after the last change. Press Refresh to see where things stand.') : null,
    S.flash && S.flashSection === ui.section ? el('p', { role: 'status', class: 'ps-flash', 'data-flash': 'true' }, icon('check', 18), el('span', {}, S.flash)) : null
  ].filter(Boolean));
  drawn(topLine);
}

// The tab's title says which page it is, in OfferUp's own pattern ("<listing> for Sale in Seattle, WA - OfferUp",
// "Search: chair near Seattle, WA - OfferUp", "New and Used Furniture for Sale - OfferUp", "Profile: <name> - OfferUp",
// "Buy & Sell Locally - OfferUp"), and the name of the section on the account's own pages.
function tabTitle(ui) {
  const site = ' - Porchswap', place = (String(S.platform?.region || '').split(', ').pop() || 'Seattle') + ', WA', f = S.filter;
  if (ui.section === 'browse') {
    if (browseGone()) return (S.gone.kind === 'page' ? 'Page not found' : S.gone.kind === 'member' ? (S.member === S.account?.member_id ? 'Profile: ' + plain(S.account.name) : 'Profile not available') : 'Listing not available') + site;
    // "for Sale" only while it is: a draft, a sold or a taken-down listing is named by its title alone.
    if (S.listing.browse) return plain(S.listing.browse.title) + (['active', 'pending'].includes(S.listing.browse.status) ? ' for Sale in ' + place : '') + site;
    if (S.profile) return 'Profile: ' + plain(S.profile.name) + site;
    if (query()) return 'Search: ' + plain(query()) + ' near ' + place + site;
    if (f.category) return 'New and Used ' + label(CATEGORY, f.category) + ' for Sale' + site;
    return (narrowed() ? 'All listings near ' + place : 'Buy & Sell Locally') + site;
  }
  if (ui.section === 'selling' && S.panel?.key === 'new-listing') return 'Sell an item' + site;
  if (ui.section === 'account' && S.open.account) return (ACCOUNT.find(([id]) => id === S.tab)?.[1] || 'Account') + site;
  return (NAV.find(s => s.id === ui.section)?.label || 'Porchswap') + site;
}

// The shared shell draws a sidebar. This page turns it into a site header: the search box moves up beside the name,
// the sections become a row of tabs, and the things that count (offers to answer, open orders, the balance) show there.
function header(ui) {
  const side = document.querySelector('.sidebar'), bar = document.querySelector('.toolbar'), work = document.querySelector('.workspace');
  if (!side || !bar || !work) return;
  if (bar.parentNode !== side) {
    const brand = side.querySelector('.brand');
    brand.after(bar);
    brand.querySelector('.brand-mark').replaceChildren(icon('porch', 22));
    brand.setAttribute('role', 'link'); brand.setAttribute('tabindex', '0'); brand.setAttribute('aria-label', 'Porchswap, browse listings');
    const home = () => { if (!page || S.busy) return; if (page.section !== 'browse') page.navigate('browse').then(() => goHome(page)).catch(page.error); else goHome(page); };
    brand.addEventListener('click', home);
    brand.addEventListener('keydown', event => { if (event.key === 'Enter') home(); });
    bar.prepend(icon('search', 18));
    bar.after(el('span', { class: 'ps-where', title: 'Porchswap shows listings near you' }, icon('pin', 16), el('span', { 'data-where': 'true' })));
    refresher = bar.querySelector('button');
    refresher.replaceChildren(icon('refresh', 16), el('span', { class: 'ps-sr' }, 'Refresh'));
    refresher.setAttribute('title', 'Refresh');
    refresher.setAttribute('data-action', 'refresh-all');   // so that focus can find it again after a redraw
    bar.querySelector('input')?.setAttribute('data-field', 'header-search');
    work.before(topLine);
  }
  // Where the account is, as OfferUp shows the shopper's place: the neighbourhood and the city of the region.
  const where = side.querySelector('[data-where]');
  if (where) where.textContent = [S.account?.neighborhood, String(S.platform?.region || '').split(', ').pop()].filter(Boolean).join(', ');
  const answer = S.offers.filter(o => o.status === 'pending' && o.made_by === 'member').length, held = S.orders.filter(o => o.status === 'held').length;
  const badge = { offers: answer ? String(answer) : '', orders: held ? String(held) : '', balance: S.balance ? money(S.balance.available_cents) : '' };
  [...side.querySelectorAll('nav button')].forEach((node, i) => {
    const section = NAV[i];
    if (!section) return;
    node.dataset.nav = section.id;
    node.querySelector('.nav-symbol').replaceChildren(section.icon ? icon(section.icon, 19) : face(S.account ? S.account.name : '', 'small', S.account?.member_id));
    node.querySelector('small').textContent = badge[section.id] || '';
  });
  const actions = side.querySelector('.actions');
  // On the form to sell, its button shows where you are instead of doing nothing.
  const selling = ui.section === 'selling' && S.panel?.key === 'new-listing';
  actions.replaceChildren(...(S.account && ui.has(T.create) ? [el('button', { type: 'button', class: 'primary', 'data-action': 'new-listing', disabled: selling ? '' : null, 'aria-current': selling ? 'page' : null, onclick: () => {
    if (S.busy) return;
    S.panel = { key: 'new-listing' }; S.open.selling = true; S.error = null; S.flash = null; ui.navigate('selling').catch(ui.error);
  } }, icon('plus', 17), el('span', {}, 'Sell', el('span', { class: 'ps-wide' }, ' an item')))] : []));
  document.body.dataset.psSection = ui.section;
  document.body.dataset.psOpen = String(ui.section === 'browse' ? Boolean(S.listing.browse || S.profile || browseGone()) : Boolean(S.open[ui.section]));
  document.body.dataset.psPage = ui.section !== 'browse' ? ui.section : S.listing.browse ? 'item' : S.profile ? 'profile' : browseGone() ? (S.gone.kind === 'page' ? 'not-found' : 'unavailable') : narrowed() ? 'search' : 'home';
  syncRoute(ui);
  document.title = tabTitle(ui);
}

// The page opens on the address it was opened with.
const startSection = applyRoute(location.hash);
try { sessionStorage.setItem('porchswap-section', startSection); } catch (e) { /* the shell falls back to Browse */ }
mount({
  id: 'porchswap', title: 'Porchswap', symbol: '', searchLabel: 'Search Porchswap', initialSection: 'browse',
  list: T.account, collection: 'none', get: T.account, item: 'account', heading: () => 'Porchswap', actions: [], load,
  sections: () => NAV.map(s => ({ id: s.id, label: s.label, symbol: '', count: false })),
  renderList: (shown, ui) => {
    page = ui;
    header(ui);
    if (!S.account) return el('div');
    if (refresher) refresher.disabled = false;
    return drawn(el('div', {}, asOf(), LISTS[ui.section](ui)));
  },
  emptyView: ui => {
    if (!S.account) return nothing('Loading…', 'Reading Porchswap.');
    top(ui);
    return drawn(el('div', {}, VIEWS[ui.section](ui)));
  }
});

// The shared shell titles the tab with the benchmark's name; a marketplace's tab carries its own name only.
document.title = 'Porchswap';

if (pendingQuery !== null) { setQuery(pendingQuery); pendingQuery = null; }

// The shell writes "All changes saved" after every read. While a request has no answer that is not known, so the line says so.
const statusLine = document.getElementById('status');
if (statusLine) {
  new MutationObserver(() => {
    // A read that never reached Porchswap leaves the browser's own words ("Failed to fetch"); the line says it plainly.
    if (statusLine.dataset.error === 'true' && /^(Failed to fetch|NetworkError\b|Load failed|network error)/i.test(statusLine.textContent)) {
      statusLine.textContent = unreadAddress === location.hash
        ? 'Could not reach Porchswap, so this address could not be opened; what is shown is from before. Check the connection, then press Refresh.'
        : 'Could not reach Porchswap. Check the connection, then press Refresh.';
      return;
    }
    if (statusLine.dataset.error === 'true' && RAW.test(statusLine.textContent)) {
      statusLine.textContent = 'Porchswap could not be read just now. Press Refresh to try again.';
      return;
    }
    if (!S.pending || statusLine.textContent !== 'All changes saved') return;
    statusLine.textContent = 'One change has no answer from Porchswap yet';
    statusLine.dataset.error = 'true';
  }).observe(statusLine, { childList: true, characterData: true, subtree: true });
}

// The shared search box reads Porchswap again on every keystroke. Wait until the typing pauses instead,
// and show what was found: a search from another page goes to Browse.
let typing = null;
document.addEventListener('input', event => {
  if (!page || !event.target.matches?.('.toolbar input[type=search]')) return;
  event.stopPropagation();
  clearTimeout(typing);
  typing = setTimeout(() => {
    S.intent++; S.pin.browse = S.pin.selling = null; S.confirm = null; delete S.draft.approval; replacing = true;
    S.lost = null; S.asked = null;
    if (page.section === 'browse') { S.sel.browse = null; S.member = null; }
    const results = ['browse', 'selling'].includes(page.section) ? null : 'browse';
    page.refresh().then(() => (results ? page.navigate(results) : null)).catch(page.error);
  }, 250);
}, true);

// Choosing a section from the navigation shows its list first on a phone.
document.addEventListener('click', event => {
  const tab = event.target.closest?.('.sidebar nav button');
  if (!tab || S.busy) return;
  S.lost = null; S.asked = null;   // a section chosen from the navigation is its own page, whatever the address had named
  // The search box searches listings (Browse) and your own listings; another section starts with it empty.
  // The lists read with the old words, so they are read again with none.
  if (!['browse', 'selling'].includes(tab.dataset.nav) && searchBox()?.value) { setQuery(''); setTimeout(() => page?.refresh().catch(page.error), 0); }
  // The section already shown, chosen again: it is read again, as a tab bar does.
  if (page && tab.dataset.nav === page.section && !S.open[tab.dataset.nav] && !S.listing.browse && !S.profile) setTimeout(() => page.refresh().catch(page.error), 0);
  if (tab.dataset.nav in S.open) S.open[tab.dataset.nav] = false;
  // Leaving the form to sell for a section closes it; what was typed stays for the next time it is opened.
  if (S.panel?.key === 'new-listing') S.panel = null;
  // Browse from the navigation is the listings themselves: a listing left open is closed, with any preview on it.
  if (tab.dataset.nav === 'browse') {
    S.sel.browse = S.pin.browse = null; S.listing.browse = null; S.seller = null; S.member = null; S.profile = null;
    if (S.confirm && S.confirm.scope.startsWith('buy:')) { S.confirm = null; delete S.draft.approval; }
  }
}, true);
