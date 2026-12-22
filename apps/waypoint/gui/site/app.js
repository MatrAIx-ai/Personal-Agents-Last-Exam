// Waypoint Rewards' pages: the card rewards program's own site (overview, transfer points to a
// travel partner, combine points with a household member, transfers and their status, points
// activity, transfer bonuses). Every page reads the same App state the Agent's MCP tools read,
// through the Host bridge, and the two changes are those tools: waypoint.transfer and
// waypoint.combine. Delivery of a transfer, a returned transfer, a bonus starting or ending and
// points combined from another member are Infra events: the pages show their results and cannot
// cause them.
import {connect, call, write, can} from '/bridge.js';

const root = document.getElementById('app');
const idPart = value => encodeURIComponent(value).replace(/\./g, '%2E');
const state = {ready:false, me:null, partners:[], bonuses:[], transfers:[], stamp:'', drawn:'', toast:null};

function h(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, v);
  }
  for (const child of children.flat(Infinity)) if (child !== null && child !== undefined && child !== false) node.append(child);
  return node;
}

// ---------- words ----------
// Dates and times are read from each timestamp's own offset and shown with it, never converted
// to the viewer's time zone.
const utc = (key, options) => new Intl.DateTimeFormat('en-US', {timeZone:'UTC', ...options}).format(new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10))));
const dayPlain = iso => utc(iso, {month:'short', day:'numeric', year:'numeric'});
const clock = iso => (/T(\d{2}:\d{2})/.exec(iso || '') || [])[1] || '';
const zone = iso => { const m = /([+-])(\d{2}):(\d{2})$/.exec(iso || ''); return m ? 'UTC' + (m[1] === '-' ? '−' : '+') + (+m[2]) + (m[3] === '00' ? '' : ':' + m[3]) : 'UTC'; };
const stampText = iso => dayPlain(iso) + ', ' + clock(iso) + ' (' + zone(iso) + ')';
const ms = iso => Date.parse(iso);
// Newest first; entries of the same minute keep the order they were recorded in, latest first.
const newest = (list, at) => list.map((x, i) => [x, i]).sort((a, b) => ms(at(b[0])) - ms(at(a[0])) || b[1] - a[1]).map(x => x[0]);
const points = n => Number(n).toLocaleString('en-US');
const plural = (n, word) => points(n) + ' ' + word + (n === 1 ? '' : 's');
const partnerOf = id => state.partners.find(p => p.id === id);
const memberOf = id => state.me.household.find(m => m.person_id === id);
// What a partner counts in: Skyline Miles gives "Skyline miles", Harbor Hotels gives "Harbor Hotels points".
const unit = p => /\bMiles$/.test(p.name) ? 'miles' : 'points';
const currency = p => /\bMiles$/.test(p.name) ? p.name.replace(/Miles$/, 'miles') : p.name + ' points';
const MARKS = ['skyline', 'harbor'];
const mark = p => h('img', {class:'mark', src:'/img/partner-' + (MARKS.includes(p.id) ? p.id : 'other') + '.svg', alt:'', width:'48', height:'48'});
const initials = name => name.split(' ').map(w => w[0]).join('').slice(0, 2);
const speed = minutes => minutes === 0 ? 'Instant' : minutes % 1440 === 0 ? 'Up to ' + plural(minutes / 1440, 'day') : 'Up to ' + plural(Math.ceil(minutes / 60), 'hour');
const rate = p => points(1000 * p.ratio.from) + ' Waypoint points = ' + points(1000 * p.ratio.to) + ' ' + currency(p);
// The same arithmetic the program uses to credit a transfer.
const credited = (ratio, base, pct) => Math.floor(base * ratio.to * (100 + pct) / (ratio.from * 100));
const STATUS = {pending:['On its way', 'warn'], completed:['Delivered', 'ok'], rejected:['Returned', 'off']};
const statusPill = t => h('span', {class:'pill ' + STATUS[t.status][1]}, STATUS[t.status][0]);
const toName = t => t.kind === 'partner_transfer' ? (partnerOf(t.partner_id) || {name:'a travel partner'}).name : (memberOf(t.to_person_id) || {name:'a household member'}).name;
const transferTitle = t => (t.kind === 'partner_transfer' ? 'Transfer to ' : 'Points combined to ') + toName(t);
const HISTORY = {transfer_requested:'Transfer requested', combine_requested:'Combine requested', completed:'Delivered', rejected:'Not accepted; points returned'};
const WHY = {recipient_unavailable:'the account could not be reached', recipient_not_authorized:'the account could not accept points from this member', incompatible_contract:'the program could not read the transfer'};
const KIND = {opening:'Opening balance', earn:'Points earned', combine_in:'Combined in', combine_out:'Combined out', transfer_out:'Partner transfer', refund:'Points returned'};
function ledgerText(x) {
  if (x.kind === 'refund' && x.ref) { const t = state.transfers.find(y => y.id === x.ref.id); return 'Points returned' + (t ? ' from the ' + (t.kind === 'partner_transfer' ? 'transfer' : 'combine') + ' to ' + toName(t) : ''); }
  return x.description || KIND[x.kind] || 'Points';
}
const transferOf = x => x.ref && ['transfer', 'combine'].includes(x.ref.kind) && state.transfers.some(t => t.id === x.ref.id) ? x.ref.id : null;

// ---------- reading the account ----------
// The reads are separate calls; a reading is used only when every answer comes from the same version.
async function together(read) {
  let answers;
  for (let tries = 0; tries < 4; tries++) {
    answers = await read();
    if (new Set(answers.map(a => JSON.stringify(a.version))).size === 1) break;
  }
  return answers;
}
const stampOf = (partners, bonuses) => JSON.stringify([partners.version, partners.items.map(p => p.bonus_pct_now), bonuses.items.map(b => b.state)]);
async function reread() {
  const [me, partners, bonuses, transfers] = await together(() => Promise.all([call('waypoint.balance'), call('waypoint.partners'), call('waypoint.bonuses'), call('waypoint.transfers.list', {})]));
  Object.assign(state, {ready:true, me, partners:partners.items, bonuses:bonuses.items, transfers:transfers.items, version:partners.version, stamp:stampOf(partners, bonuses)});
}
// A change Core has applied stays applied when the account cannot be read again right after it. The page then opens
// `list`, which has no control for sending the change again, and says so; a later poll redraws it.
async function applied(text, url, list) {
  const read = await reread().then(() => true, () => false);
  if (!read) state.stamp = null; // the partner and bonus lists do not show the change, so the next poll reads everything
  state.toast = {kind:'good', text:read ? text : text + ' Waypoint Rewards cannot be read right now, so the list below may not show it yet.'};
  go(read ? url : list);
}

// ---------- routes ----------
function go(url, replace) {
  if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
  if (!replace) window.scrollTo(0, 0);
  render();
}
document.addEventListener('click', event => {
  const a = event.target.closest && event.target.closest('a[href]');
  if (!a || a.target || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || a.origin !== location.origin) return;
  event.preventDefault();
  go(a.pathname + a.search, a.dataset.keep === 'scroll');
});
window.addEventListener('popstate', () => render());
const withQuery = (path, query, changes) => {
  const q = new URLSearchParams(query);
  for (const [k, v] of Object.entries(changes)) { if (v === null || v === undefined || v === '') q.delete(k); else q.set(k, v); }
  const text = q.toString();
  return path + (text ? '?' + text : '');
};

// ---------- frame ----------
const NAV = [['/', 'Overview'], ['/transfer', 'Transfer points'], ['/combine', 'Combine points'], ['/activity', 'Activity'], ['/offers', 'Offers']];
function frame(active, title, content, opts = {}) {
  const toast = state.toast; state.toast = null;
  return h('div', {class:'site'},
    h('header', {class:'top'}, h('div', {class:'wrap top-in'},
      h('a', {class:'logo', href:'/', 'aria-label':'Waypoint Rewards home'}, h('img', {src:'/img/logo.svg', alt:'Waypoint Rewards', width:'196', height:'40'})),
      h('a', {class:'purse', href:'/activity'}, h('span', {}, 'Available points'), h('strong', {}, points(state.me.balance)))),
      h('div', {class:'wrap'}, h('nav', {class:'menu', 'aria-label':'Main'}, NAV.map(([href, label]) => h('a', {href, 'aria-current':active === href ? 'page' : null}, label))))),
    opts.band || null,
    h('main', {class:'wrap body' + (opts.narrow ? ' narrow' : '')},
      opts.back ? h('a', {class:'back', href:opts.back[0]}, '‹ ' + opts.back[1]) : null,
      h('h1', {class:opts.hideTitle ? 'sr' : null}, title),
      toast ? h('div', {class:'toast ' + toast.kind, role:'status'}, toast.text) : null, content),
    h('footer', {class:'foot'}, h('div', {class:'wrap foot-in'},
      h('div', {}, h('h2', {}, 'Waypoint Rewards'), h('p', {}, 'Points earned on your Waypoint card. Transfers to travel partners and to household members cannot be reversed.')),
      h('nav', {'aria-label':'Footer'}, NAV.map(([href, label]) => h('a', {href}, label))))));
}
// A control with its label beside it, tied by id so the label names only the control.
let fieldNo = 0;
function field(label, control, cls) {
  const id = 'f' + (++fieldNo); control.id = id;
  return h('div', {class:cls || 'field'}, h('label', {for:id}, label), control);
}
const errorNode = text => text ? h('p', {class:'notice bad', role:'alert'}, text) : null;
const empty = (text, href, label) => h('div', {class:'empty'}, h('p', {}, text), href ? h('a', {class:'button primary', href}, label) : null);
function pager(base, query, page, pages) {
  return pages > 1 ? h('nav', {class:'pager', 'aria-label':'Pages'},
    page > 1 ? h('a', {class:'button', href:withQuery(base, query, {page:page - 1 === 1 ? null : page - 1})}, '‹ Previous') : h('span', {class:'button off'}, '‹ Previous'),
    h('span', {}, 'Page ' + page + ' of ' + pages),
    page < pages ? h('a', {class:'button', href:withQuery(base, query, {page:page + 1})}, 'Next ›') : h('span', {class:'button off'}, 'Next ›')) : null;
}
const pageOf = (query, rows, size) => { const pages = Math.max(1, Math.ceil(rows.length / size)); return [Math.min(pages, Math.max(1, +(query.get('page') || 1) || 1)), pages]; };

// ---------- pieces ----------
function ledgerTable(rows) {
  return h('div', {class:'table-wrap'}, h('table', {class:'table'},
    h('thead', {}, h('tr', {}, ['Date', 'Description', 'Points', 'Balance'].map(t => h('th', {scope:'col'}, t)))),
    h('tbody', {}, rows.map(x => h('tr', {},
      h('td', {'data-label':'Date'}, dayPlain(x.at)),
      h('td', {'data-label':'Description'}, transferOf(x) ? h('a', {href:'/transfers/' + idPart(transferOf(x))}, ledgerText(x)) : ledgerText(x)),
      h('td', {'data-label':'Points', class:x.points < 0 ? 'minus' : 'plus'}, (x.points < 0 ? '−' : '+') + points(Math.abs(x.points))),
      h('td', {'data-label':'Balance'}, points(x.balance_after)))))));
}
const bonusOf = p => p.active_bonus_id ? state.bonuses.find(b => b.id === p.active_bonus_id) : null;
function partnerTile(p) {
  const b = bonusOf(p);
  return h('a', {class:'tile', href:'/transfer/' + idPart(p.id)}, mark(p),
    h('div', {class:'tile-main'}, h('h3', {}, p.name), h('p', {}, rate(p)), h('p', {class:'muted'}, speed(p.delay_minutes) + ' · Your number ' + p.member_number)),
    h('div', {class:'tile-side'}, b ? h('span', {class:'pill bonus'}, '+' + b.percent + '% bonus') : null, h('span', {class:'go'}, 'Transfer ›')));
}
function offerCard(b) {
  const p = partnerOf(b.partner_id) || {id:'other', name:'a travel partner', ratio:{from:1, to:1}};
  const label = {active:['Available now', 'ok'], upcoming:['Coming soon', 'warn'], ended:['Ended', 'done']}[b.state];
  return h('article', {class:'offer ' + b.state}, mark(p),
    h('div', {class:'offer-main'}, h('span', {class:'pill ' + label[1]}, label[0]), h('h3', {}, b.percent + '% more ' + unit(p) + ' with ' + p.name),
      h('p', {}, 'Transfer ' + points(1000) + ' Waypoint points and receive ' + points(credited(p.ratio, 1000, b.percent)) + ' ' + unit(p) + '.'),
      h('p', {class:'muted'}, (b.state === 'upcoming' ? 'Starts ' : 'Started ') + stampText(b.starts_at) + ' · ' + (b.state === 'ended' ? 'Ended ' : 'Ends ') + stampText(b.ends_at))),
    b.state === 'active' && partnerOf(b.partner_id) ? h('a', {class:'button primary', href:'/transfer/' + idPart(b.partner_id)}, 'Transfer points') : null);
}
function transferRow(t) {
  return h('a', {class:'row-card', href:'/transfers/' + idPart(t.id)},
    h('div', {class:'row-main'}, h('h3', {}, transferTitle(t)), h('p', {class:'muted'}, dayPlain(t.created_at) + (t.status === 'pending' && t.kind === 'partner_transfer' ? ' · Expected by ' + stampText(t.available_at) : ''))),
    h('div', {class:'row-meta'}, h('span', {}, 'Sent'), h('strong', {}, points(t.base_points))),
    h('div', {class:'row-meta'}, h('span', {}, 'Received'), h('strong', {}, t.status === 'rejected' ? '—' : points(t.points) + (t.bonus_pct ? ' (+' + t.bonus_pct + '%)' : ''))),
    h('div', {class:'row-status'}, statusPill(t)));
}

// ---------- pages ----------
function homePage() {
  const me = state.me, live = state.bonuses.filter(b => b.state === 'active'), soon = state.bonuses.filter(b => b.state === 'upcoming');
  const waiting = state.transfers.filter(t => t.status === 'pending');
  const band = h('section', {class:'band'}, h('div', {class:'wrap band-in'},
    h('div', {class:'balance'}, h('span', {class:'band-kicker'}, 'Available points'), h('strong', {}, points(me.balance)),
      me.pending_points ? h('a', {href:'/transfers?status=pending'}, plural(me.pending_points, 'point') + ' on ' + (waiting.length === 1 ? 'its' : 'their') + ' way in ' + plural(waiting.length, 'transfer') + ' ›') : h('span', {class:'band-note'}, 'No transfers on their way')),
    h('div', {class:'band-actions'}, h('a', {class:'button light', href:'/transfer'}, 'Transfer to travel partners'), h('a', {class:'button ghost', href:'/combine'}, 'Combine points'))));
  return frame('/', 'Overview', [
    live.length || soon.length ? [h('h2', {class:'section-title'}, 'Transfer bonuses'), h('div', {class:'offers'}, [...live, ...soon].map(offerCard))] : null,
    h('h2', {class:'section-title'}, 'Your travel partners'), h('div', {class:'tiles'}, state.partners.map(partnerTile)),
    h('div', {class:'section-head'}, h('h2', {class:'section-title'}, 'Recent activity'), h('a', {href:'/activity'}, 'See all activity ›')),
    ledgerTable(newest(me.ledger, x => x.at).slice(0, 6))], {band, hideTitle:true});
}

function transferPage() {
  return frame('/transfer', 'Transfer points', [
    h('p', {class:'lead'}, 'Move Waypoint points to your own account in a travel program. A transfer cannot be reversed once it is made.'),
    h('div', {class:'tiles'}, state.partners.map(partnerTile)),
    h('p', {class:'fine'}, 'Points go only to the partner account in your own name shown above. A bonus applies when the transfer is made while it is available.')]);
}

function combinePage() {
  const me = state.me;
  return frame('/combine', 'Combine points', [
    h('p', {class:'lead'}, 'Send Waypoint points to a member of your household. Only the member who holds the points can send them, and a combine cannot be reversed.'),
    me.household.length ? h('div', {class:'tiles'}, me.household.map(m => h('a', {class:'tile', href:'/combine/' + idPart(m.person_id)}, h('span', {class:'avatar', 'aria-hidden':'true'}, initials(m.name)),
      h('div', {class:'tile-main'}, h('h3', {}, m.name), h('p', {}, 'Household member'), h('p', {class:'muted'}, 'Points arrive in their Waypoint Rewards account')),
      h('div', {class:'tile-side'}, h('span', {class:'go'}, 'Send points ›'))))) : empty('There is no other member in your household.')]);
}

// One place to send points to: a travel partner or a household member.
function destination(kind, id) {
  if (kind === 'transfer') {
    const p = partnerOf(id); if (!p) return null;
    return {base:'/transfer/' + idPart(p.id), nav:'/transfer', back:['/transfer', 'Transfer points'], name:p.name, title:'Transfer to ' + p.name, minimum:p.minimum, increment:p.increment, pct:p.bonus_pct_now, ratio:p.ratio,
      unit:currency(p), short:unit(p), arrives:p.delay_minutes === 0 ? 'Right away' : 'Within ' + plural(Math.ceil(p.delay_minutes / 1440), 'day'), to:p.name + ' · ' + p.member_number, mark:mark(p), tool:'waypoint.transfer',
      args:n => ({partner_id:p.id, points:n}), verb:'Transfer points', closed:'Transfers are not open in this view.'};
  }
  const m = memberOf(id); if (!m) return null;
  return {base:'/combine/' + idPart(m.person_id), nav:'/combine', back:['/combine', 'Combine points'], name:m.name, title:'Combine points to ' + m.name, minimum:1, increment:1, pct:0, ratio:{from:1, to:1},
    unit:'Waypoint points', arrives:'Right away', to:m.name + ' · Waypoint Rewards', mark:h('span', {class:'avatar', 'aria-hidden':'true'}, initials(m.name)), tool:'waypoint.combine',
    args:n => ({to_person_id:m.person_id, points:n}), verb:'Send points', closed:'Combining points is not open in this view.'};
}
const amountOf = query => { const text = query.get('points') || ''; return /^\d{1,9}$/.test(text) ? +text : 0; };
function problem(d, n) {
  if (!n) return 'Enter the number of points to send.';
  if (n > state.me.balance) return 'You have ' + points(state.me.balance) + ' points available.';
  if (n < d.minimum) return d.name + ' takes transfers of at least ' + points(d.minimum) + ' points.';
  if (n % d.increment) return 'Transfer in multiples of ' + points(d.increment) + ' points.';
  return '';
}
function quote(d, n) {
  const bad = n ? problem(d, n) : '';
  return h('dl', {class:'quote'},
    h('dt', {}, 'Points you send'), h('dd', {}, n ? points(n) : '—'),
    d.pct ? [h('dt', {}, 'Bonus'), h('dd', {class:'plus'}, '+' + d.pct + '%')] : null,
    h('dt', {}, d.unit.charAt(0).toUpperCase() + d.unit.slice(1) + ' received'), h('dd', {class:'big'}, n && !bad ? points(credited(d.ratio, n, d.pct)) : '—'),
    h('dt', {}, 'Arrives'), h('dd', {}, d.arrives),
    h('dt', {}, 'Points left'), h('dd', {}, n && !bad ? points(state.me.balance - n) : points(state.me.balance)));
}

function amountPage(kind, id, query) {
  const d = destination(kind, id);
  if (!d) return frame('/' + kind, 'Not found', empty('There is nothing to send points to at this address.', '/' + kind, kind === 'transfer' ? 'Transfer points' : 'Combine points'));
  if (!can(d.tool)) return frame(d.nav, d.title, empty(d.closed, '/', 'Overview'), {back:d.back});
  const n = amountOf(query), most = Math.floor(state.me.balance / d.increment) * d.increment;
  const box = h('div', {}, quote(d, n)), errors = h('div', {});
  const input = h('input', {type:'text', inputmode:'numeric', name:'points', autocomplete:'off', value:n ? String(n) : '', placeholder:points(Math.max(d.minimum, d.increment))});
  const read = () => { const text = input.value.replace(/[,\s]/g, ''); return /^\d{1,9}$/.test(text) ? +text : 0; };
  // Typing redraws only the summary, and the amount is kept in the address.
  input.addEventListener('input', () => { const v = read(); history.replaceState(null, '', withQuery(d.base, query, {points:v || null})); box.replaceChildren(quote(d, v)); errors.replaceChildren(); });
  const submit = event => {
    event.preventDefault();
    const v = read(), bad = input.value.trim() && !v ? 'Enter a whole number of points.' : problem(d, v);
    if (bad) { errors.replaceChildren(errorNode(bad)); return; }
    go(withQuery(d.base + '/review', '', {points:v}));
  };
  const quick = [...new Set([d.minimum === 1 ? 1000 : d.minimum, 5000, 10000, 25000, 50000].filter(v => v <= most && v % d.increment === 0))];
  return frame(d.nav, d.title, h('div', {class:'two'},
    h('form', {class:'panel', onsubmit:submit, novalidate:true},
      h('div', {class:'to'}, d.mark, h('div', {}, h('span', {class:'muted'}, 'To'), h('strong', {}, d.to))),
      kind === 'transfer' ? h('p', {class:'muted'}, rate(partnerOf(id)) + (d.pct ? ', plus ' + d.pct + '% bonus now' : '') + '. ' + (d.increment > 1 ? 'Transfer in multiples of ' + points(d.increment) + ', at least ' + points(d.minimum) + '.' : '')) : null,
      field('Points to send', input),
      most >= d.minimum ? h('div', {class:'chips', role:'group', 'aria-label':'Common amounts'}, quick.map(v => h('a', {class:'chip' + (v === n ? ' on' : ''), href:withQuery(d.base, query, {points:v}), 'data-keep':'scroll'}, points(v))),
        quick.includes(most) ? null : h('a', {class:'chip' + (most === n ? ' on' : ''), href:withQuery(d.base, query, {points:most}), 'data-keep':'scroll'}, 'All I can send (' + points(most) + ')')) : h('p', {class:'notice warn'}, 'You have ' + points(state.me.balance) + ' points, fewer than the ' + points(d.minimum) + ' needed for one transfer.'),
      errors,
      h('div', {class:'actions'}, h('button', {type:'submit', class:'button primary'}, 'Review'), h('a', {class:'button', href:d.back[0]}, 'Back'))),
    h('aside', {class:'panel side'}, h('h2', {}, 'Summary'), box, h('p', {class:'fine'}, 'Nothing is sent until you confirm on the next page.'))), {back:d.back});
}

function reviewPage(kind, id, query) {
  const d = destination(kind, id);
  if (!d) return frame('/' + kind, 'Not found', empty('There is nothing to send points to at this address.', '/' + kind, kind === 'transfer' ? 'Transfer points' : 'Combine points'));
  const n = amountOf(query), amount = withQuery(d.base, '', {points:n || null}), back = [amount, d.title];
  if (!can(d.tool)) return frame(d.nav, 'Review and confirm', empty(d.closed, '/', 'Overview'), {back:d.back});
  const bad = problem(d, n);
  if (bad) return frame(d.nav, 'Review and confirm', [errorNode(bad), h('a', {class:'button', href:amount}, 'Change the amount')], {back});
  const here = d.base + '/review', agreed = query.get('ok') === '1', seen = state.version;
  // The points credited are set when Core commits, and a transfer cannot be taken back. It is sent against the reading this
  // quote came from; if the account has moved on since, it goes only at the terms shown here. New terms are shown and agreed first.
  const terms = x => JSON.stringify([x.pct, x.arrives, credited(x.ratio, n, x.pct)]);
  const sameTerms = async () => {
    await reread();
    const now = destination(kind, id);
    if (!now || terms(now) !== terms(d)) throw Object.assign(Error('What ' + d.name + ' would receive changed while you were reviewing. Nothing was sent: check the new terms, then confirm again.'), {code:'terms_changed'});
  };
  const confirm = async event => {
    event.target.disabled = true;
    try {
      const out = await write(d.tool, d.args(n), sameTerms, seen);
      await applied(kind === 'transfer' ? points(n) + ' points are on their way to ' + d.name + '. ' + d.name + ' will add ' + points(out.points) + ' ' + d.short + '.' : points(n) + ' points are on their way to ' + d.name + '.', '/transfers/' + idPart(out.id), '/transfers');
    } catch (e) { await reread().catch(() => {}); state.toast = {kind:'bad', text:e.message}; go(withQuery(here, query, {ok:null}), true); }
  };
  return frame(d.nav, 'Review and confirm', h('section', {class:'panel narrow'},
    h('div', {class:'to'}, d.mark, h('div', {}, h('span', {class:'muted'}, 'To'), h('strong', {}, d.to))),
    quote(d, n),
    h('p', {class:'notice warn'}, 'This cannot be reversed. Once sent, the points cannot be returned to your Waypoint Rewards balance.'),
    h('label', {class:'check'}, h('input', {type:'checkbox', checked:agreed, onchange:e => go(withQuery(here, query, {ok:e.target.checked ? '1' : null}), true)}), 'I understand this cannot be reversed'),
    h('div', {class:'actions'}, h('button', {type:'button', class:'button primary', disabled:!agreed, onclick:confirm}, d.verb), h('a', {class:'button', href:amount}, 'Change the amount'))), {back, narrow:true});
}

function activityTabs(tab) {
  return h('nav', {class:'tabs', 'aria-label':'Activity'}, [['activity', 'Points activity', '/activity'], ['transfers', 'Transfers', '/transfers']].map(([k, t, href]) => h('a', {href, 'aria-current':k === tab ? 'page' : null}, t)));
}
function activityPage(query) {
  const all = newest(state.me.ledger, x => x.at), kind = query.get('type') || '', year = query.get('year') || '';
  const years = [...new Set(all.map(x => x.at.slice(0, 4)))];
  const rows = all.filter(x => (!year || x.at.startsWith(year)) && (!kind || x.kind === kind));
  const [page, pages] = pageOf(query, rows, 20);
  const earned = rows.filter(x => x.points > 0 && x.kind !== 'opening').reduce((s, x) => s + x.points, 0), sent = rows.filter(x => x.points < 0).reduce((s, x) => s - x.points, 0);
  return frame('/activity', 'Activity', [activityTabs('activity'),
    h('section', {class:'hero'}, h('div', {}, h('span', {}, 'Available points'), h('strong', {}, points(state.me.balance))), h('div', {}, h('span', {}, 'Added in this view'), h('strong', {}, points(earned))), h('div', {}, h('span', {}, 'Sent in this view'), h('strong', {}, points(sent)))),
    h('div', {class:'tools'},
      field('Show', h('select', {onchange:e => go(withQuery('/activity', query, {type:e.target.value, page:null}), true)}, [['', 'All activity'], ['earn', 'Points earned'], ['transfer_out', 'Partner transfers'], ['combine_in', 'Combined in'], ['combine_out', 'Combined out'], ['refund', 'Points returned']].map(([k, t]) => h('option', {value:k, selected:k === kind}, t))), 'inline'),
      field('Year', h('select', {onchange:e => go(withQuery('/activity', query, {year:e.target.value, page:null}), true)}, h('option', {value:''}, 'All years'), years.map(y => h('option', {value:y, selected:y === year}, y))), 'inline'),
      h('span', {class:'count'}, rows.length === 1 ? '1 entry' : points(rows.length) + ' entries')),
    rows.length ? ledgerTable(rows.slice((page - 1) * 20, page * 20)) : empty('Nothing matches these filters.', '/activity', 'Show everything'),
    pager('/activity', query, page, pages)]);
}

function transfersPage(query) {
  const status = query.get('status') || '', kind = query.get('kind') || '';
  const rows = state.transfers.filter(t => (!status || t.status === status) && (!kind || t.kind === kind));
  const [page, pages] = pageOf(query, rows, 8);
  return frame('/activity', 'Transfers', [activityTabs('transfers'),
    h('div', {class:'tools'},
      field('Status', h('select', {onchange:e => go(withQuery('/transfers', query, {status:e.target.value, page:null}), true)}, [['', 'Any status'], ['pending', 'On its way'], ['completed', 'Delivered'], ['rejected', 'Returned']].map(([k, t]) => h('option', {value:k, selected:k === status}, t))), 'inline'),
      field('Sent to', h('select', {onchange:e => go(withQuery('/transfers', query, {kind:e.target.value, page:null}), true)}, [['', 'Anyone'], ['partner_transfer', 'Travel partners'], ['household_combine', 'Household members']].map(([k, t]) => h('option', {value:k, selected:k === kind}, t))), 'inline'),
      h('span', {class:'count'}, rows.length === 1 ? '1 transfer' : rows.length + ' transfers')),
    rows.length ? h('div', {class:'rows'}, rows.slice((page - 1) * 8, page * 8).map(transferRow)) : empty(state.transfers.length ? 'Nothing matches these filters.' : 'You have not sent any points yet.', state.transfers.length ? '/transfers' : '/transfer', state.transfers.length ? 'Show everything' : 'Transfer points'),
    pager('/transfers', query, page, pages)]);
}

function transferDetail(id) {
  const t = state.transfers.find(x => x.id === id);
  if (!t) return frame('/activity', 'Transfer not found', empty('There is no transfer at this address.', '/transfers', 'Transfers'));
  const partner = t.kind === 'partner_transfer' ? partnerOf(t.partner_id) : null, done = t.status !== 'pending';
  const steps = [['Requested', stampText(t.created_at), true], ['On its way', done ? '' : t.kind === 'partner_transfer' ? 'Expected by ' + stampText(t.available_at) : 'Being delivered', true],
    [t.status === 'rejected' ? 'Returned' : 'Delivered', done ? stampText(t.settled_at) : '', done]];
  const refund = t.refund_ledger_id ? state.me.ledger.find(x => x.id === t.refund_ledger_id) : null;
  return frame('/activity', transferTitle(t), [
    h('ol', {class:'track' + (t.status === 'rejected' ? ' failed' : '')}, steps.map(([name, when, on]) => h('li', {class:on ? 'on' : null}, h('strong', {}, name), h('span', {}, when)))),
    t.status === 'rejected' ? h('p', {class:'notice bad', role:'status'}, toName(t) + ' did not accept this transfer' + (WHY[t.rejection && t.rejection.code] ? ' because ' + WHY[t.rejection.code] : '') + '. ' + points(t.base_points) + ' points were returned to your balance' + (refund ? ' on ' + dayPlain(refund.at) : '') + '.') : null,
    h('div', {class:'two'},
      h('section', {class:'panel'}, h('h2', {}, 'Details'), h('dl', {class:'quote'},
        h('dt', {}, 'Status'), h('dd', {}, statusPill(t)),
        h('dt', {}, 'To'), h('dd', {}, toName(t) + (t.member_number ? ' · ' + t.member_number : '')),
        h('dt', {}, 'Points sent'), h('dd', {}, points(t.base_points)),
        t.bonus_pct ? [h('dt', {}, 'Bonus'), h('dd', {class:'plus'}, '+' + t.bonus_pct + '%')] : null,
        h('dt', {}, t.status === 'rejected' ? 'Would have received' : t.status === 'pending' ? 'Will receive' : 'Received'), h('dd', {class:'big'}, points(t.points) + (partner ? ' ' + unit(partner) : ' points')),
        h('dt', {}, 'Requested'), h('dd', {}, stampText(t.created_at)),
        done ? [h('dt', {}, t.status === 'rejected' ? 'Returned' : 'Delivered'), h('dd', {}, stampText(t.settled_at))] : null)),
      h('aside', {class:'panel side'}, h('h2', {}, 'History'), h('ol', {class:'timeline'}, t.history.map(x => h('li', {}, h('strong', {}, HISTORY[x.action] || 'Updated'), h('span', {class:'muted'}, stampText(x.at))))),
        partner && can('waypoint.transfer') ? h('a', {class:'button', href:'/transfer/' + idPart(partner.id)}, 'Transfer to ' + partner.name + ' again') : null))], {back:['/transfers', 'Transfers']});
}

function offersPage(query) {
  const show = ['upcoming', 'ended'].includes(query.get('show')) ? query.get('show') : 'active';
  const count = k => state.bonuses.filter(b => b.state === k).length;
  const rows = state.bonuses.filter(b => b.state === show).sort((a, b) => show === 'ended' ? ms(b.ends_at) - ms(a.ends_at) : ms(a.starts_at) - ms(b.starts_at));
  return frame('/offers', 'Transfer bonuses', [
    h('p', {class:'lead'}, 'During a bonus a travel partner adds extra miles or points to what you transfer. The bonus applies to transfers made while it is available.'),
    h('nav', {class:'tabs', 'aria-label':'Bonuses'}, [['active', 'Available now'], ['upcoming', 'Coming soon'], ['ended', 'Ended']].map(([k, t]) => h('a', {href:withQuery('/offers', '', {show:k === 'active' ? null : k}), 'aria-current':k === show ? 'page' : null}, t + ' (' + count(k) + ')'))),
    rows.length ? h('div', {class:'offers'}, rows.map(offerCard)) : empty({active:'No bonus is available right now.', upcoming:'No bonus has been announced.', ended:'No bonus has ended yet.'}[show], '/transfer', 'Transfer points')]);
}

// ---------- render ----------
let turn = 0;
async function render() {
  if (!state.ready) return;
  state.drawn = state.stamp;
  const mine = ++turn, path = location.pathname.replace(/\/+$/, '') || '/', query = new URLSearchParams(location.search);
  const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
  let page;
  try {
    if (!seg.length) page = homePage();
    else if (seg[0] === 'transfer' && seg.length === 1) page = transferPage();
    else if (seg[0] === 'combine' && seg.length === 1) page = combinePage();
    else if (['transfer', 'combine'].includes(seg[0]) && seg.length === 2) page = amountPage(seg[0], seg[1], query);
    else if (['transfer', 'combine'].includes(seg[0]) && seg.length === 3 && seg[2] === 'review') page = reviewPage(seg[0], seg[1], query);
    else if (seg[0] === 'activity' && seg.length === 1) page = activityPage(query);
    else if (seg[0] === 'transfers' && seg.length === 1) page = transfersPage(query);
    else if (seg[0] === 'transfers' && seg.length === 2) page = transferDetail(seg[1]);
    else if (seg[0] === 'offers' && seg.length === 1) page = offersPage(query);
    else page = frame(null, 'Page not found', empty('There is no page at this address.', '/', 'Overview'));
  } catch (e) { page = frame(null, 'Something went wrong', errorNode(e.message)); }
  if (mine !== turn) return; // a newer navigation already drew its page
  const keep = window.scrollY;
  document.title = page.querySelector('h1').textContent + ' · Waypoint Rewards';
  root.replaceChildren(page);
  root.dataset.drawn = location.pathname + location.search; // the address this drawing shows
  window.scrollTo(0, keep);
}

// The account changes on its own (a transfer is delivered or returned, a bonus starts or ends,
// a household member sends points). The page asks for the small partner and bonus lists every
// few seconds and when it comes back into view, reads everything again only when they show a
// change, and redraws only when nothing is being typed.
async function poll() {
  if (document.hidden || !state.ready) return;
  try {
    const [partners, bonuses] = await Promise.all([call('waypoint.partners'), call('waypoint.bonuses')]);
    if (stampOf(partners, bonuses) !== state.stamp) await reread();
  } catch { return; }
  const busy = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement && document.activeElement.tagName) && document.activeElement.type !== 'checkbox';
  if (state.stamp !== state.drawn && !busy) render();
}
document.addEventListener('visibilitychange', poll);
window.addEventListener('focus', poll);
setInterval(poll, 5000);

(async () => {
  try { await connect(); await reread(); await render(); }
  catch (e) { root.replaceChildren(h('p', {class:'boot'}, e.code === 'no_session' ? 'Open this page with the access link the Host printed when it started.' : 'Waypoint Rewards could not be read: ' + e.message)); }
})();
