import {el} from '/shared/client.js';
// Ribbonwell's business page. The App owns these views, labels and forms; the shared Host only serves the
// page and forwards permitted Agent MCP tools. Every value is rendered as text. There is no browser-side
// store: each view is read from the App again, and a form sends the version it saw when it opened.
const APP = 'ribbonwell', ZONE = 'America/New_York';      // the household's time zone; every time on the page is shown in it
const VIEWS = [['home', 'Groups', 'people'], ['lists', 'Wish lists', 'list'], ['claims', 'My shopping', 'check'], ['exchanges', 'Gift exchanges', 'gift'], ['notifications', 'Notifications', 'bell']];
// Where the page is comes from the address: #/home, #/lists/<list>, #/claims, #/exchanges/<exchange>,
// #/exchanges/new/<group>, #/notifications. Reload, back, forward and a pasted link return the same page.
const state = {drafts: {}, csrf: '', tools: new Set(), view: 'home', list: null, exchange: null, creating: null, asked: null, query: '', top: false, fresh: false, place: null, where: null, removed: false, sort: 'list', account: null, groups: [], members: new Map(), lists: [], exchanges: []};
const go = path => { say('Loading…'); if (location.hash === '#/' + path) refresh(); else { state.fresh = true; location.hash = '#/' + path; } };
// A second press on the same spot moments after the first does nothing when the page or a dialog changed in between,
// so a double click or a double tap cannot reach what the first press brought under the pointer (the confirm button of
// a dialog that just opened, or what lies under a dialog that just closed). Enter and Space, and a press elsewhere, still work.
// A second press on the same control drawn again (a checkbox ticked twice) is not stopped.
let changed = 0, pressed = null;
const moved = () => { changed = performance.now(); };
const keyOf = node => { const c = node?.closest?.('a,button,input,select,textarea,label,summary') ?? node; return c?.tagName ? [c.tagName, c.id, c.getAttribute('name'), c.dataset.action, c.dataset.recordId, c.getAttribute('href'), c.textContent.trim().slice(0, 80)].join('|') : ''; };
addEventListener('click', event => {
  if (!event.detail) return;
  const now = performance.now(), key = keyOf(event.target);
  if (pressed && now - pressed.at < 800 && changed > pressed.at && key !== pressed.key && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 24) { event.preventDefault(); event.stopImmediatePropagation(); return; }
  pressed = {at: now, x: event.clientX, y: event.clientY, key};
}, true);
// Where each page was left. Back and forward return to it, and so do Refresh and a save on the same page; a page opened anew starts at its top.
const places = new Map();
const placeNow = () => ({y: scrollY, inner: document.querySelector('.detail')?.scrollTop ?? 0});
const putPlace = place => { scrollTo({top: place.y, behavior: 'instant'}); const d = document.querySelector('.detail'); if (d) d.scrollTop = place.inner; };
// Which control had the keyboard, so that the same one has it after the page is drawn again.
const describe = node => !node || node === document.body ? null : node.id ? {id: node.id} : node.dataset?.action ? {action: node.dataset.action, text: node.textContent, n: [...document.querySelectorAll('[data-action="' + node.dataset.action + '"]')].filter(b => b.textContent === node.textContent).indexOf(node)}
  : node.dataset?.recordId ? {record: node.dataset.recordId} : node.name ? {name: node.name} : node.dataset?.view ? {view: node.dataset.view} : {other: true};
const findAgain = d => { if (!d) return null; if (d.id) return document.getElementById(d.id); if (d.action) { const same = [...document.querySelectorAll('[data-action="' + d.action + '"]')].filter(b => b.textContent === d.text); return same[d.n] ?? same[0] ?? null; }
  if (d.record) return document.querySelector('[data-record-id="' + CSS.escape(d.record) + '"]'); if (d.name) return document.querySelector('.rw-shell [name="' + d.name + '"]'); if (d.view) return document.querySelector('nav [data-view="' + d.view + '"]'); return null; };
const pageHeading = () => { const h = document.querySelector('main.detail h2'); if (h) h.tabIndex = -1; return h; };
// A link to a page of this App: a real address, so it can be opened in a new tab, and one click handler for all of them.
const link = (path, attributes, ...children) => el('a', {href: '#/' + path, onclick: event => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); toggleDrawer(false); go(path); }, ...attributes}, ...children);
// Layout is in gui/style.css, on top of the Host's shared stylesheet; one-off touches are set through the CSSOM (the Host's policy forbids inline style text).
const css = (node, styles) => { Object.assign(node.style, styles); return node; };
const money = cents => cents === null ? 'no price given' : '$' + (cents / 100).toFixed(2);
const fmt = options => new Intl.DateTimeFormat('en-US', {timeZone: ZONE, ...options});
const when = iso => iso ? fmt({weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true}).format(new Date(iso)) : '—';
// "Eastern Time": the zone in words, never its database name.
const zoneName = () => fmt({timeZoneName: 'longGeneric'}).formatToParts(new Date(state.account?.now ?? Date.now())).find(p => p.type === 'timeZoneName').value;
const day = iso => fmt({day: 'numeric', month: 'long', year: 'numeric'}).format(new Date(iso));
const offsetAt = date => new Intl.DateTimeFormat('en-US', {timeZone: ZONE, timeZoneName: 'longOffset'}).formatToParts(date).find(p => p.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
// A local date and time typed in a form ("2026-11-30T23:59") becomes a timestamp with the household zone's offset for that day.
// The offset is the one in force at that local time, found by trying it, so a time just after a clock change is not off by an hour.
const minutesOf = off => { const m = /^([+-])(\d{2}):(\d{2})$/.exec(off); return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0; };
const stamp = value => { const local = Date.parse(value + ':00Z'); let off = offsetAt(new Date(local));
  for (let k = 0; k < 2; k++) { const next = offsetAt(new Date(local - minutesOf(off) * 60000)); if (next === off) break; off = next; }
  return value + ':00' + off; };
const localInput = iso => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute; };
const PRIORITY = {low: 'nice to have', medium: 'would like', high: 'most wanted'}, STARS = {low: 1, medium: 2, high: 3};
const CHANGED = {name: 'the name', variant: 'the variant', price_cents: 'the price', store: 'the shop', removed: 'it was taken off the list'};
const KIND = {'item.added': 'New item', 'claim.item_changed': 'Item you claimed changed', 'exchange.invited': 'New exchange', 'exchange.member_changed': 'Exchange members', 'exchange.drawn': 'Names drawn'};
const EXCHANGE = {open: 'Open to join', closed: 'Joining closed', drawn: 'Names drawn', past: 'Finished', expired: 'Never drawn'};
const BLOCKER = {too_few_participants: 'at least three people must join', no_valid_draw: 'the exclusions leave no possible draw', already_drawn: 'names were already drawn', expired: 'the exchange date has passed'};
const CLAIM = {reserved: 'Reserved', lapsed: 'Hold lapsed', purchased: 'Purchased', released: 'Released'};
const SORTS = [['list', 'list order'], ['wanted', 'most wanted'], ['high', 'price - high'], ['low', 'price - low'], ['name', 'item name']];
const person = id => state.members.get(id) ?? id;
const exchangeName = id => state.exchanges.find(x => x.exchange_id === id)?.name ?? id;

// Pictures are drawn here, not loaded: line icons as inline SVG, and an avatar per person from their initials in one of eight colors.
const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {list: ['M8 4h11v16H5V7z', 'M8 4v3H5', 'M9 10h7', 'M9 13h7', 'M9 16h5'], gift: ['M4 10h16v10H4z', 'M3 7h18v3H3z', 'M12 7v13', 'M12 7c-2-4-6-3-5 0', 'M12 7c2-4 6-3 5 0'],
  people: ['M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M2 20c0-4 3-6 6-6s6 2 6 6', 'M14 14c4-1 8 1 8 6'], check: ['M5 4h14v16H5z', 'M8 12l3 3 5-6'],
  bell: ['M6 17V11a6 6 0 0 1 12 0v6l2 2H4z', 'M10 21h4'], search: ['M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z', 'M15.5 15.5L21 21'], refresh: ['M20 12a8 8 0 1 1-2.5-5.8', 'M20 4v5h-5'], plus: ['M12 5v14', 'M5 12h14'],
  close: ['M6 6l12 12', 'M18 6L6 18'], star: ['M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.3 6.4 20.3l1.2-6.3L3 9.6l6.3-.8z']};
function icon(name, size = 22, extra = '') {
  const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', size); svg.setAttribute('height', size); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'rw-icon ' + extra);
  for (const d of ICONS[name]) { const path = document.createElementNS(SVG, 'path'); path.setAttribute('d', d); svg.append(path); }
  return svg;
}
const TINTS = ['#4f8a83', '#b0624a', '#6a6fb1', '#a8792a', '#5f8f4e', '#a2567f', '#3f7fa6', '#7a6a58'];
const avatar = (name, large = false) => { const words = String(name).trim().split(/\s+/), text = ((words[0]?.[0] ?? '?') + (words.length > 1 ? words.at(-1)[0] : '')).toUpperCase();
  let sum = 0; for (const ch of String(name)) sum = (sum * 31 + ch.codePointAt(0)) % 9973;
  return css(el('span', {class: 'rw-avatar' + (large ? ' rw-avatar-lg' : ''), 'aria-hidden': 'true'}, text), {backgroundColor: TINTS[sum % TINTS.length]}); };
const stars = priority => el('span', {class: 'rw-stars', title: PRIORITY[priority], role: 'img', 'aria-label': PRIORITY[priority]}, [1, 2, 3].map(n => icon('star', 16, n <= STARS[priority] ? 'on' : '')));

const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'Ribbonwell navigation'}), who = el('span', {class: 'rw-who'}), drawerBody = el('div', {class: 'rw-drawer-body'});
const sideTitle = el('h2', {class: 'rw-side-title'}), sideBody = el('div', {class: 'rw-side-body'}), globalActions = el('div', {class: 'actions rw-side-actions'});
const collection = el('aside', {class: 'collection', 'aria-label': 'Records'}, sideTitle, globalActions, sideBody, status), detail = el('main', {class: 'detail', 'aria-label': 'Selected record'});
const dialog = el('dialog', {'aria-label': 'Business operation'});
const drawer = el('aside', {class: 'rw-drawer', 'aria-label': 'Account', 'aria-hidden': 'true'}, el('button', {type: 'button', class: 'rw-plain', 'aria-label': 'Close the account panel', onclick: () => toggleDrawer(false)}, icon('close')), drawerBody);
// While closed the drawer is inert, so its links are out of the tab order and hidden from assistive tools.
const toggleDrawer = open => { drawer.classList.toggle('open', open); drawer.setAttribute('aria-hidden', String(!open)); drawer.inert = !open; };
drawer.inert = true;
const say = (text, error = false) => { status.textContent = text; if (error) status.dataset.error = 'true'; else delete status.dataset.error; };
// A result or a problem is also shown at the foot of the window, where it is in view wherever the page is scrolled.
// A result goes after a few seconds; a problem stays until it is closed or the page is read again, and can offer Try again.
const notice = el('div', {class: 'rw-toast', id: 'notice', 'aria-live': 'polite', hidden: true});
let noticeTimer = 0;
const tell = (text, error = false, retry = null) => {
  clearTimeout(noticeTimer);
  notice.replaceChildren(...[el('span', {}, text), retry ? el('button', {type: 'button', id: 'notice-retry', onclick: () => { notice.hidden = true; retry(); }}, 'Try again') : null,
    el('button', {type: 'button', class: 'rw-plain rw-toast-close', 'aria-label': 'Close the message', onclick: () => { notice.hidden = true; }}, '×')].filter(Boolean));
  if (error) notice.dataset.error = 'true'; else delete notice.dataset.error;
  notice.setAttribute('aria-live', error ? 'assertive' : 'polite'); notice.hidden = false;
  if (!error) noticeTimer = setTimeout(() => { notice.hidden = true; }, 5000);
};
const has = name => state.tools.has(APP + '.' + name);

async function request(url, method = 'GET', value) {
  let r; try { r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})}); }
  catch { throw Error('The connection was lost before an answer came back. Try again.'); }
  const out = await r.json(); if (!r.ok) throw Error(out.error || 'Request failed'); return out;
}
const MESSAGES = {stale_version: 'This changed since the form opened. Nothing was saved. Close the form, refresh and try again.', permission_denied: 'This operation is not allowed for the current account and policy.',
  invalid_arguments: 'Something in the form is not filled in correctly. Check each field and try again.',
  already_claimed: 'You already have a claim on this item. Change it under My shopping.', already_joined: 'You have already joined this exchange.', removed_item: 'The item was taken off the list, so it cannot be held again.',
  not_participant: 'You are not in this exchange, so there is nothing to leave.', not_my_giftee: 'You were not drawn to give to this person in that exchange, so the gift cannot count toward it.',
  incomplete_occasion: 'Give both the occasion and its date, or leave both blank.'};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name: APP + '.' + name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || 'That did not work. Nothing was saved.'), {code: r.status});
  return r;
}
async function every(name, key, args = {}) { const rows = []; for (;;) { const part = await call(name, {...args, limit: 100, offset: rows.length}); rows.push(...part[key]); if (!part[key].length || rows.length >= part.total) return rows; } }

// One form builder serves every write, in the dialog or, for a new exchange, on a page of its own. The version is
// the one the page was read at; an unchanged retry (for example after a lost response) reuses its request
// ID, so it cannot repeat a committed effect.
const wrong = (f, value) => { const v = value.trim();
  if (f.required && !v) return f.required;
  if (v && f.max && v.length > f.max) return f.label.replace(/ \(.*/, '') + ' can be at most ' + f.max + ' characters.';
  if (v && f.whole && !(Number.isInteger(Number(v)) && Number(v) >= f.whole[0] && Number(v) <= f.whole[1])) return f.whole[2];
  if (v && f.money && !(Number(v) >= 0 && Number(v) <= 100000)) return 'Enter the ' + f.money + ' in dollars, for example 24.50.';
  // A date the browser accepted can still be one no calendar has (a year of five digits): it is named, not sent.
  if (v && f.type === 'datetime-local' && !(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) && Number.isFinite(Date.parse(v + ':00Z')))) return 'Enter a valid date and time for “' + f.label.replace(/ \(.*/, '') + '”, with a four-digit year.';
  return null; };
// Forms that add a new record (an item, an exchange, a hold, a membership) have no older values to protect: they are sent
// with the version read at the moment of saving. Every edit keeps the version the page was read at.
const CREATES = new Set(['items.add', 'exchanges.create', 'claims.reserve', 'exchanges.join']);
async function buildForm({heading, note, fields = [], sections = null, submit = 'Save', build, check = null, cancel, done, draft = null}) {
  // The version is the one the page was read at, so a form whose values came from an older page is refused, not saved over a newer change.
  const version = state.account?.version ?? (await call('account.get')).version, error = el('p', {role: 'alert', class: 'form-error'}), inputs = new Map(), all = sections ? sections.flatMap(s => s.fields) : fields;
  const kept = draft ? (state.drafts[draft] ??= {}) : null;
  const field = f => {
    if (kept && f.name in kept) f = {...f, value: kept[f.name]};
    const input = f.type === 'select' ? el('select', {name: f.name}, f.options.map(([value, label]) => el('option', {value, selected: value === (f.value ?? '')}, label)))
      : f.type === 'textarea' ? el('textarea', {name: f.name, rows: 3}, f.value ?? '') : el('input', {name: f.name, type: f.type || 'text', value: f.value ?? '', placeholder: f.placeholder || '', ...(f.step ? {step: f.step, min: '0'} : {})});
    inputs.set(f.name, input); if (kept) input.addEventListener('input', () => { kept[f.name] = input.value; });
    // An error about this field goes away as soon as the value is right again; nothing is sent until Save.
    const recheck = () => { if (input.getAttribute('aria-invalid') !== 'true') return; const problem = wrong(f, input.value);
      if (!problem) { input.setAttribute('aria-invalid', 'false'); if (error.dataset.field === f.name) { error.textContent = ''; delete error.dataset.field; } } };
    input.addEventListener('input', recheck); input.addEventListener('change', recheck);
    return el('label', {class: 'field'}, el('span', {}, f.label), input);
  };
  const body = sections ? sections.map((s, n) => el('fieldset', {class: 'rw-step'}, el('legend', {}, el('span', {class: 'rw-step-n', 'aria-hidden': 'true'}, String(n + 1)), s.title), s.note ? el('p', {class: 'muted'}, s.note) : null, el('div', {class: 'fields'}, s.fields.map(field))))
    : el('div', {class: 'fields'}, fields.map(field));
  const save = el('button', {type: 'submit', class: 'primary'}, submit), back = el('button', {type: 'button', onclick: cancel}, 'Cancel');
  // Where a sentence that is not about one field goes: just above the buttons.
  const home = el('span', {class: 'rw-error-home', hidden: true});
  error.id = 'form-error';
  let sent = null, tool = null;
  return el('form', {novalidate: '', onsubmit: async event => {
    event.preventDefault(); error.textContent = ''; delete error.dataset.field; save.disabled = true;
    try {
      const values = Object.fromEntries([...inputs].map(([name, input]) => [name, input.value]));
      // The form checks what it can before anything is sent: the first field that is wrong is named in plain words.
      for (const f of all) { const box = inputs.get(f.name), name = f.label.replace(/ \(.*/, '');
        // A value the browser could not read (a date without its time, a number with letters) is refused, not sent as empty.
        const problem = box.validity?.badInput ? (f.type === 'datetime-local' ? 'Enter both a date and a time for “' + name + '”' + (f.required ? '.' : ', or leave it empty.') : 'Enter a number for “' + name + '”.') : wrong(f, values[f.name]); inputs.get(f.name).setAttribute('aria-invalid', String(Boolean(problem)));
        // The sentence is put right under the field it is about, so it is in view with the field.
        if (problem) { error.textContent = problem; error.dataset.field = f.name; box.closest('label').after(error); box.setAttribute('aria-describedby', 'form-error'); box.focus(); error.scrollIntoView({block: 'nearest'}); return; } }
      delete error.dataset.field; home.before(error);
      const problem = check?.(values); if (problem) { error.textContent = problem; error.scrollIntoView({block: 'nearest'}); return; }
      const {name, args} = build(values), key = JSON.stringify([name, args]); tool = name;
      // A retry of the same values reuses its request ID and its version, so a write whose answer was lost happens once.
      if (!sent || sent.key !== key) sent = {key, request_id: 'web-' + crypto.randomUUID(), version: CREATES.has(name) ? (await call('account.get')).version : version};
      const result = await call(name, {...args, expected_version: sent.version, request_id: sent.request_id});
      if (draft) delete state.drafts[draft];
      await done(result);
      say('Saved.'); tell('Saved.');
    } catch (e) {
      // "Changed since" means nothing was written. A new record then gets a new request on the next Save; an edit stays refused,
      // and a request whose answer was lost keeps its ID, so that a write that did happen is not made twice.
      if (e.code === 'stale_version' && CREATES.has(tool)) sent = null;
      error.textContent = e.message; error.scrollIntoView({block: 'nearest'}); }
    finally { save.disabled = false; }
  }}, el('h2', {}, heading), note ? el('p', {class: 'muted'}, note) : null, body, error, home, el('div', {class: 'form-actions'}, back, save));
}
// When a form closes, the keyboard goes back to the button that opened it, or to the same button after the page was drawn again.
async function openForm(options) {
  const opener = describe(document.activeElement);
  const back = async () => { await refresh(); (findAgain(opener) ?? pageHeading())?.focus({preventScroll: true}); };
  dialog.replaceChildren(await buildForm({...options, cancel: () => dialog.close(), done: async () => { dialog.close(); await back(); }}));
  dialog.onclose = () => { moved(); const same = findAgain(opener); if (same?.isConnected) setTimeout(() => same.focus({preventScroll: true}), 0); };
  dialog.showModal(); moved();
}
const act = (label, tool, options, primary = false) => has(tool) ? el('button', {type: 'button', class: primary ? 'primary' : '', 'data-action': tool, onclick: async () => { try { await openForm(await options()); } catch (e) { say(e.message, true); tell(e.message, true); } }}, label) : null;
const blank = v => v.trim() === '' ? null : v.trim();
const cents = v => v.trim() === '' ? null : Math.round(Number(v) * 100);
const line = (label, value) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, value));
const chip = (text, attributes = {}) => el('span', {class: 'tag', ...attributes}, text);
const card = (...children) => el('article', {class: 'rw-row'}, ...children);
const row = (id, pressed, select, ...content) => el('button', {type: 'button', class: 'record', 'data-record-id': id, 'aria-pressed': String(pressed), onclick: select}, ...content);
const put = (node, ...children) => node.replaceChildren(...children.flat(Infinity).filter(Boolean));
const buttons = (...nodes) => el('div', {class: 'actions rw-actions'}, nodes.filter(Boolean));
const heading = (text, tone = '') => el('h3', {class: 'rw-band ' + tone}, text);
const hint = text => el('p', {class: 'muted rw-hint'}, text);
const banner = (tone, picture, title, ...rest) => el('header', {class: 'rw-banner ' + tone}, picture, el('div', {class: 'rw-banner-text'}, el('h2', {}, title), ...rest));
const side = (symbol, text, ...children) => { put(sideTitle, icon(symbol, 26), el('span', {}, text)); put(sideBody, ...children); };
const itemFields = (i = {}) => [{name: 'name', label: 'Name', value: i.name, required: 'Enter a name.', max: 120}, {name: 'variant', label: 'Variant (size, color…)', value: i.variant, max: 120}, {name: 'price', label: 'Price in dollars (blank if unknown)', type: 'number', step: '0.01', money: 'price', value: i.price_cents == null ? '' : (i.price_cents / 100).toFixed(2)},
  {name: 'store', label: 'Shop', value: i.store, max: 120}, {name: 'note', label: 'Note for the people shopping', type: 'textarea', value: i.note, max: 500},
  {name: 'priority', label: 'How much it is wanted', type: 'select', value: i.priority || 'medium', options: Object.entries(PRIORITY)}, {name: 'quantity', label: 'How many (1–20)', type: 'number', value: i.quantity_wanted ?? 1, required: 'Enter how many, from 1 to 20.', whole: [1, 20, 'Enter how many, from 1 to 20.']}];
const itemValues = v => ({name: v.name.trim(), variant: blank(v.variant), price_cents: cents(v.price), store: blank(v.store), note: blank(v.note), priority: v.priority, quantity_wanted: Number(v.quantity)});
const listTitle = l => l.owner_name + '’s list';
const count = (n, word, many = word + 's') => n + ' ' + (n === 1 ? word : many);
// The shop, by name. A record's source address stays in the data for review; the page neither shows it nor links to it.
const shop = i => el('div', {class: 'metadata-line'}, el('span', {}, 'Shop'), el('strong', {'data-shop': i.item_id}, i.store ?? 'any shop'));
// The people of each group with their lists, as the left column of the list and shopping pages.
const memberColumn = () => state.groups.map(g => [el('p', {class: 'rw-side-group'}, g.name),
  state.lists.filter(l => l.group_id === g.group_id).map(l => row(l.list_id, state.view === 'lists' && l.list_id === state.list, () => go('lists/' + l.list_id), avatar(l.owner_name), el('span', {class: 'rw-record-text'}, el('strong', {}, l.owner_name),
    el('span', {class: 'muted'}, count(l.item_count, 'item') + (l.view === 'own' ? ' · yours' : l.view === 'managed' ? ' · you manage it' : '') + (l.occasion_date ? ' · ' + l.occasion_name + ' ' + day(l.occasion_date) : '')))))]);
const groupColumn = () => state.groups.map(g => el('a', {class: 'record rw-link', href: '#/home', 'data-group': g.group_id, onclick: event => { event.preventDefault(); state.anchor = 'group-' + g.group_id; if (state.view === 'home') document.getElementById(state.anchor)?.scrollIntoView(); else go('home'); }}, icon('people'), el('span', {class: 'rw-record-text'}, el('strong', {}, g.name), el('span', {class: 'muted'}, count(g.members.length, 'person', 'people')))));

// One item as a row: how much it is wanted, the name with its variant and shop, the price, where it stands, and what can be done with it.
function itemCard(i, l) {
  const own = l.view === 'own', claims = i.claims ?? [], active = claims.filter(c => c.status !== 'lapsed'), mine = claims.find(c => c.mine && c.status !== 'lapsed'), lapsed = claims.find(c => c.mine && c.status === 'lapsed');
  const badge = i.status === 'removed' ? chip('Removed from the list', {'data-badge': 'removed'}) : own ? chip('Claims are hidden from you', {'data-badge': 'hidden'})
    : i.remaining === 0 ? chip(active.every(c => c.status === 'purchased') ? 'Purchased' : 'Reserved', {'data-badge': 'taken'}) : chip(i.remaining + ' left to give', {'data-badge': 'available'});
  const edit = l.view !== 'other';
  const item = card(stars(i.priority),
    el('div', {class: 'rw-row-main'}, el('h3', {'data-item-id': i.item_id}, i.name, badge, i.over_claimed ? chip('more claimed than wanted') : null),
      line('Variant', i.variant ?? '—'), shop(i), line('Wanted', PRIORITY[i.priority] + (i.quantity_wanted > 1 ? ' · ' + i.quantity_wanted + ' of them' : '')),
      i.note ? el('p', {class: 'body-text'}, '“' + i.note + '”') : null,
      lapsed ? el('p', {class: 'rw-notice', 'data-lapsed': lapsed.claim_id}, 'Your hold has lapsed. To hold it again, edit it under ', link('claims', {}, 'My shopping'), '.') : null,
      own ? null : claims.filter(c => c !== lapsed).map(c => el('p', {'data-claim-id': c.claim_id, class: 'muted'}, c.status === 'lapsed' ? (c.mine ? 'Your' : c.member_name + '’s') + ' hold on ' + (c.quantity > 1 ? c.quantity : 'it') + ' has lapsed.' : (c.mine ? 'You' : c.member_name) + (c.status === 'purchased' ? ' bought ' : ' reserved ') + (c.quantity > 1 ? c.quantity : 'it') +
        (c.status === 'reserved' ? ', held until ' + day(c.reserved_until) : '') + '.'))),
    el('div', {class: 'rw-price'}, line('Price', money(i.price_cents))),
    buttons(
      !own && i.status === 'listed' && i.remaining > 0 && !mine && !lapsed && act('Reserve', 'claims.reserve', () => ({heading: 'Reserve “' + i.name + '” for ' + l.owner_name, note: 'The hold lasts 14 days. ' + l.owner_name + ' never sees who reserved it.',
        fields: [{name: 'quantity', label: 'How many (' + i.remaining + ' left)', type: 'number', value: 1, required: 'Enter how many to reserve.', whole: [1, i.remaining, i.remaining === 1 ? 'Only 1 is left to give.' : 'Enter a number from 1 to ' + i.remaining + '.']}, {name: 'note', label: 'Private note, only you see it', type: 'textarea', max: 500}], submit: 'Reserve',
        build: v => ({name: 'claims.reserve', args: {id: i.item_id, quantity: Number(v.quantity), note: blank(v.note)}})}), true),
      edit && i.status === 'listed' && act('Edit', 'items.update', () => ({heading: 'Edit “' + i.name + '”', fields: itemFields(i), build: v => ({name: 'items.update', args: {id: i.item_id, patch: itemValues(v)}})})),
      edit && i.status === 'listed' && act('Remove', 'items.remove', () => ({heading: 'Remove “' + i.name + '” from the list?', note: 'Anything already reserved or bought stays as it is. You can put the item back later.', submit: 'Remove', build: () => ({name: 'items.remove', args: {id: i.item_id}})})),
      edit && i.status === 'removed' && act('Put back', 'items.restore', () => ({heading: 'Put “' + i.name + '” back on the list?', submit: 'Put back', build: () => ({name: 'items.restore', args: {id: i.item_id}})}))));
  if (mine) item.classList.add('mine');
  return item;
}

function notFound(symbol, title, text, path, label) {
  state.title = title;
  put(detail, banner('', icon(symbol, 44), title), el('div', {class: 'rw-sheet', 'data-not-found': 'true'}, el('p', {}, text), el('p', {}, link(path, {class: 'rw-shop'}, label))));
}
// Find a member by name. One match opens that person's list; several are offered as a choice; none says so.
async function showFind() {
  const text = state.query.trim().toLowerCase(), hits = state.lists.filter(l => l.owner_name.toLowerCase().includes(text));
  state.title = 'Search';
  side('search', 'Search', el('p', {class: 'rw-side-group'}, 'Your groups'), groupColumn());
  put(detail, banner('sky', icon('search', 44), text ? 'Members matching “' + state.query.trim() + '”' : 'All wish lists', el('p', {}, hits.length ? count(hits.length, 'wish list') + '. Choose one.' : 'Nobody in your groups has a name like that.')),
    hits.length ? hits.map(l => card(el('button', {type: 'button', class: 'record rw-member', 'data-find-list': l.list_id, onclick: () => go('lists/' + l.list_id)}, avatar(l.owner_name),
      el('strong', {}, l.owner_name + (l.view === 'own' ? ' (you)' : '')), el('span', {class: 'muted'}, state.groups.find(g => g.group_id === l.group_id).name), el('span', {class: 'muted rw-occasion'}, count(l.item_count, 'item') + ' on the list'))))
      : el('p', {class: 'empty'}, 'Check the spelling, or pick someone under Groups.'));
}

async function showHome() {
  const soon = Date.parse(state.account.now) + 120 * 86400000, now = Date.parse(state.account.now);
  const coming = [...state.lists.filter(l => l.occasion_date && Date.parse(l.occasion_date) >= now && Date.parse(l.occasion_date) <= soon).map(l => ({at: l.occasion_date, text: l.owner_name + ': ' + l.occasion_name, go: () => go('lists/' + l.list_id), id: l.list_id})),
    ...state.exchanges.filter(x => ['open', 'closed', 'drawn'].includes(x.status)).map(x => ({at: x.exchange_date, text: x.name + ' (' + EXCHANGE[x.status].toLowerCase() + ')', go: () => go('exchanges/' + x.exchange_id), id: x.exchange_id}))]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  side('people', 'Groups', el('p', {class: 'rw-side-group'}, 'Groups you are in'), groupColumn());
  put(detail, state.groups.map((g, n) => [el('div', {id: 'group-' + g.group_id}, banner('gold', icon('people', 44), g.name, el('p', {}, count(g.members.length, 'person', 'people')))),
      n === 0 ? [heading('Coming up'), coming.length ? coming.map(c => card(el('button', {type: 'button', class: 'record rw-coming', 'data-upcoming': c.id, onclick: c.go}, el('strong', {}, day(c.at)), el('span', {class: 'muted'}, c.text))))
        : el('p', {class: 'empty'}, 'Nothing in the next four months.')] : null,
      heading('Members'), g.members.map(m => { const l = state.lists.find(l => l.group_id === g.group_id && l.owner_member_id === m.member_id);
        return card(el('button', {type: 'button', class: 'record rw-member', 'data-home-list': l?.list_id ?? '', disabled: !l, onclick: () => l && go('lists/' + l.list_id)}, avatar(m.name),
          el('strong', {}, m.name + (m.is_me ? ' (you)' : '')), el('span', {class: 'muted'}, l ? count(l.item_count, 'item') + ' on the list' + (l.view === 'managed' ? ' · you manage this list' : '') : 'no list'),
          el('span', {class: 'muted rw-occasion'}, l?.occasion_date ? l.occasion_name + ' on ' + day(l.occasion_date) : ''))); })]));
}

async function showLists() {
  const missing = state.asked && !state.lists.some(l => l.list_id === state.asked);
  if (missing || !state.lists.some(l => l.list_id === state.list)) state.list = missing ? null : state.lists.find(l => l.view === 'own')?.list_id ?? state.lists[0]?.list_id ?? null;
  side('list', 'Wish lists', memberColumn());
  if (missing) return notFound('list', 'Wish list not found', 'There is no wish list at this address in your groups. It may have been typed wrong.', 'lists', 'Go to wish lists');
  if (!state.list) return put(detail, el('p', {class: 'empty'}, 'No lists.'));
  const editable = state.lists.find(x => x.list_id === state.list)?.view !== 'other';   // the checkbox is only on lists you can edit, so it applies only there
  const {list: l, items} = await call('lists.get', {id: state.list, include_removed: state.removed && editable});
  const edit = l.view !== 'other', group = state.groups.find(g => g.group_id === l.group_id), rank = {high: 0, medium: 1, low: 2}, big = 1e12;
  const order = {list: () => 0, wanted: (a, b) => rank[a.priority] - rank[b.priority], high: (a, b) => (b.price_cents ?? -1) - (a.price_cents ?? -1), low: (a, b) => (a.price_cents ?? big) - (b.price_cents ?? big), name: (a, b) => a.name.localeCompare(b.name)}[state.sort];
  put(detail, banner('teal', avatar(l.owner_name, true), listTitle(l), el('p', {}, group.name + (l.occasion_date ? ' · ' + l.occasion_name + ' on ' + day(l.occasion_date) : ''))),
    el('div', {class: 'rw-toolbar'},
      edit ? act('Add item', 'items.add', () => ({heading: 'Add to ' + listTitle(l), fields: itemFields(), submit: 'Add item', draft: 'add-item-' + l.list_id, build: v => ({name: 'items.add', args: {id: l.list_id, item: itemValues(v)}})}), true) : null,
      edit ? act('Set occasion', 'lists.update', () => ({heading: 'Occasion for ' + listTitle(l), fields: [{name: 'name', label: 'Occasion (blank for none)', value: l.occasion_name, max: 100}, {name: 'date', label: 'Date', type: 'datetime-local', value: l.occasion_date ? localInput(l.occasion_date) : ''}],
        check: v => Boolean(v.name.trim()) !== Boolean(v.date) ? 'Give both the occasion and its date, or leave both blank.' : null,
        build: v => ({name: 'lists.update', args: {id: l.list_id, patch: {occasion_name: blank(v.name), occasion_date: v.date ? stamp(v.date) : null}}})})) : null,
      edit ? el('label', {class: 'rw-check'}, el('input', {type: 'checkbox', id: 'show-removed', checked: state.removed, onchange: e => { state.removed = e.target.checked; refresh(); }}), ' Show removed items') : null,
      el('label', {class: 'rw-sort'}, 'sort by: ', el('select', {id: 'sort-items', onchange: e => { state.sort = e.target.value; refresh(); }}, SORTS.map(([value, label]) => el('option', {value, selected: value === state.sort}, label))))),
    l.view === 'own' ? el('p', {class: 'rw-notice', 'data-own-notice': 'true'}, 'This is your own list. You cannot see what has been reserved or bought from it, so the surprise holds.') : l.view === 'managed' ? el('p', {class: 'rw-notice'}, 'You manage this list for ' + l.owner_name + ' and can see who is giving what.') : null,
    items.length ? [...items].sort(order).map(i => itemCard(i, l)) : el('p', {class: 'empty'}, 'Nothing on this list yet.'));
}

async function showClaims() {
  const claims = await every('claims.list', 'claims'), details = new Map();
  for (const c of claims) details.set(c.claim_id, (await call('items.get', {id: c.item_id})).item);
  const one = c => { const i = details.get(c.claim_id), active = ['reserved', 'purchased'].includes(c.status);
    return card(avatar(person(c.list_owner_member_id)),
      el('div', {class: 'rw-row-main'}, el('h3', {'data-claim-id': c.claim_id}, c.item_name, chip(CLAIM[c.status], {'data-badge': c.status}), c.item_removed ? chip('taken off the list') : null, c.over_budget ? chip('over the exchange budget') : null),
        line('For', person(c.list_owner_member_id)), shop(i),
        c.status === 'reserved' ? line('Held until', day(c.reserved_until)) : null, c.for_exchange_id ? line('Gift for', exchangeName(c.for_exchange_id)) : null,
        // The claim records what changed, not who changed it (the owner or a manager), so the line names nobody.
        c.changed_fields.length ? el('p', {'data-changed': 'true'}, 'Since you claimed it, ' + (c.changed_fields.some(f => f !== 'removed') ? c.changed_fields.filter(f => f !== 'removed').map(f => CHANGED[f]).join(' and ') + (c.changed_fields.filter(f => f !== 'removed').length > 1 ? ' were' : ' was') + ' changed' +
          (c.changed_fields.includes('removed') ? ', and ' + CHANGED.removed : '') : CHANGED.removed) + '.') : null,
        c.note ? el('p', {class: 'body-text'}, 'Your note: ' + c.note) : null),
      el('div', {class: 'rw-price'}, line('Price', money(i.price_cents) + (c.quantity > 1 ? ' each · ' + c.quantity + ' of them' : ''))),
      active || c.status === 'lapsed' ? buttons(
        act('Edit', 'claims.update', () => ({heading: 'Your claim on “' + c.item_name + '”', fields: [c.item_removed
          // The item is off the list, so the claim can only keep or lower its count.
          ? {name: 'quantity', label: 'How many (it was taken off the list, so keep or lower this)', type: 'number', value: c.quantity, required: 'Enter how many, from 1 to ' + c.quantity + '.', whole: [1, c.quantity, 'Enter how many, from 1 to ' + c.quantity + '.']}
          : {name: 'quantity', label: 'How many', type: 'number', value: c.quantity, required: 'Enter how many, from 1 to 20.', whole: [1, 20, 'Enter how many, from 1 to 20.']}, {name: 'note', label: 'Private note, only you see it', type: 'textarea', value: c.note, max: 500},
          ...(c.status === 'purchased' || c.item_removed ? [] : [{name: 'until', label: 'Hold until (at most 14 days ahead; blank to keep)', type: 'datetime-local', value: ''}]),
          {name: 'exchange', label: 'Gift for an exchange', type: 'select', value: c.for_exchange_id ?? '', options: [['', 'Not for an exchange'], ...state.exchanges.filter(x => x.status === 'drawn' && x.my_giftee?.member_id === c.list_owner_member_id || x.exchange_id === c.for_exchange_id).map(x => [x.exchange_id, x.name])]}],
          build: v => ({name: 'claims.update', args: {id: c.claim_id, patch: {quantity: Number(v.quantity), note: blank(v.note), ...(v.until ? {reserved_until: stamp(v.until)} : {}), for_exchange_id: v.exchange || null}}})})),
        c.status !== 'purchased' && act('Mark purchased', 'claims.update', () => ({heading: 'Mark “' + c.item_name + '” as purchased?', submit: 'Mark purchased', build: () => ({name: 'claims.update', args: {id: c.claim_id, patch: {status: 'purchased'}}})}), true),
        c.status === 'purchased' && !c.item_removed && act('Back to reserved', 'claims.update', () => ({heading: 'Move “' + c.item_name + '” back to reserved?', note: 'A new 14-day hold starts now.', submit: 'Confirm', build: () => ({name: 'claims.update', args: {id: c.claim_id, patch: {status: 'reserved'}}})})),
        act('Release', 'claims.release', () => ({heading: 'Release “' + c.item_name + '”?', note: 'Someone else can then reserve it.', submit: 'Release', build: () => ({name: 'claims.release', args: {id: c.claim_id}})}))) : el('div', {})); };
  const group = (label, statuses, tone, note) => { const rows = claims.filter(c => statuses.includes(c.status)).reverse(); return [heading(label + ' (' + rows.length + ')', tone), note ? hint(note) : null, rows.length ? rows.map(one) : el('p', {class: 'empty'}, 'Nothing here.')]; };
  side('gift', 'Shop for', memberColumn(), link('claims', {class: 'record rw-link rw-current'}, icon('check'), el('span', {class: 'rw-record-text'}, el('strong', {}, 'My shopping list'), el('span', {class: 'muted'}, 'Items I’ve reserved and bought'))));
  put(detail, banner('sky', icon('check', 44), 'Shopping list', el('p', {}, 'Everything you have reserved or bought for others.')),
    group('To buy', ['reserved'], 'sky', 'Held for you. Buy before the hold ends or it frees up for others.'), group('Bought', ['purchased'], 'rose'), group('Lapsed holds', ['lapsed'], '', 'The 14 days passed. Others can reserve these now.'), group('Released', ['released'], ''));
}

async function showExchanges() {
  const list = state.exchanges, mine = state.groups.filter(g => g.members.some(m => m.is_me));
  const exchangeSteps = (x = {}, group) => [
    {title: 'The exchange', note: 'Shown to everyone in ' + group.name + '. Joining is a separate step, for you too.', fields: [{name: 'name', label: 'Name', value: x.name, required: 'Enter a name for the exchange.', max: 100},
      {name: 'budget', label: 'Budget per gift in dollars (blank for none)', type: 'number', step: '0.01', money: 'budget', value: x.budget_cents == null ? '' : (x.budget_cents / 100).toFixed(2)},
      {name: 'join_by', label: 'Join by', type: 'datetime-local', value: x.join_by ? localInput(x.join_by) : '', required: 'Choose the date and time people must join by.'},
      {name: 'date', label: 'Exchange date', type: 'datetime-local', value: x.exchange_date ? localInput(x.exchange_date) : '', required: 'Choose the date and time of the exchange.'}]},
    {title: 'Draw exclusions', note: 'Example: partners who already give to each other.', fields: pairRows(x).flatMap(n => { const pair = (x.exclusions ?? [])[n] ?? ['', ''], options = [['', '—'], ...group.members.map(m => [m.member_id, m.name])];
      return [{name: 'a' + n, label: n ? 'And these two' : 'These two must not draw each other', type: 'select', value: pair[0], options}, {name: 'b' + n, label: 'with', type: 'select', value: pair[1], options}]; })}];
  // One row per stored exclusion and one empty row to add another (at least three rows, at most the 45 the tools allow).
  const pairRows = x => [...Array(Math.min(45, Math.max(3, (x.exclusions?.length ?? 0) + 1))).keys()];
  const pairsIn = v => Object.keys(v).filter(k => /^a\d+$/.test(k)).map(k => Number(k.slice(1))).sort((a, b) => a - b);
  const exchangeValues = v => ({name: v.name.trim(), budget_cents: cents(v.budget), join_by: stamp(v.join_by), exchange_date: stamp(v.date), exclusions: pairsIn(v).filter(n => v['a' + n] && v['b' + n]).map(n => [v['a' + n], v['b' + n]])});
  // An edit sends only what changed, so an untouched date keeps its seconds and untouched exclusions stay as they are.
  const pairKey = pairs => JSON.stringify(pairs.map(pair => [...pair].sort()).sort());
  const exchangeChanges = (x, v) => { const next = exchangeValues(v), out = {};
    if (next.name !== x.name) out.name = next.name;
    if (next.budget_cents !== x.budget_cents) out.budget_cents = next.budget_cents;
    if (minute(next.join_by) !== minute(x.join_by)) out.join_by = next.join_by;
    if (minute(next.exchange_date) !== minute(x.exchange_date)) out.exchange_date = next.exchange_date;
    if (pairKey(next.exclusions) !== pairKey(x.exclusions ?? [])) out.exclusions = next.exclusions;
    return out; };
  // A join-by date must still be ahead: one already past would open an exchange nobody can join. An edit that keeps the
  // stored join-by date (it may have passed while joining is closed) is not refused for it.
  const minute = iso => Math.floor(Date.parse(iso) / 60000), nowAt = () => minute(state.account.now);
  const exchangeCheck = (x = null) => v => (!x || minute(stamp(v.join_by)) !== minute(x.join_by)) && minute(stamp(v.join_by)) <= nowAt() ? 'The join-by date must be later than now. It is now ' + when(state.account.now) + '.'
    : (!x || minute(stamp(v.date)) !== minute(x.exchange_date)) && minute(stamp(v.date)) <= nowAt() ? 'The exchange date must be later than now. It is now ' + when(state.account.now) + '.'
    : v.join_by >= v.date ? 'The join-by date must be before the exchange date.' : pairsIn(v).some(n => Boolean(v['a' + n]) !== Boolean(v['b' + n])) ? 'Each exclusion needs two people.'
    : pairsIn(v).some(n => v['a' + n] && v['a' + n] === v['b' + n]) ? 'An exclusion needs two different people.'
    : x && !Object.keys(exchangeChanges(x, v)).length ? 'Nothing was changed.' : null;
  const creating = state.creating && mine.find(g => g.group_id === state.creating);
  const missing = !creating && (state.asked ? !list.some(x => x.exchange_id === state.asked) : state.creating !== null);
  if (!creating && (missing || !list.some(x => x.exchange_id === state.exchange))) state.exchange = missing ? null : list.at(-1)?.exchange_id ?? null;
  side('gift', 'Gift exchanges', state.groups.map(g => [el('p', {class: 'rw-side-group'}, g.name),
    list.filter(x => x.group_id === g.group_id).reverse().map(x => row(x.exchange_id, !creating && x.exchange_id === state.exchange, () => go('exchanges/' + x.exchange_id), icon('gift'),
      el('span', {class: 'rw-record-text'}, el('strong', {}, x.name), el('span', {class: 'muted'}, EXCHANGE[x.status] + ' · ' + day(x.exchange_date))))),
    has('exchanges.create') && mine.includes(g) ? link('exchanges/new/' + g.group_id, {class: 'rw-new', 'data-action': 'exchanges.create'}, icon('plus', 18), 'New exchange in ' + g.name) : null]));
  if (creating) {
    state.title = 'Start a gift exchange';
    // Starting an exchange has a page of its own, as a draw does on the reference site.
    return put(detail, banner('rose', icon('gift', 44), creating.name, el('p', {}, 'Start a gift exchange')),
      el('div', {class: 'rw-page-form'}, await buildForm({heading: 'Start a gift exchange', note: 'You organize it. Names are drawn later, once at least three people have joined.', sections: exchangeSteps({}, creating), submit: 'Create exchange',
        check: exchangeCheck(),
        draft: 'new-exchange-' + creating.group_id, build: v => ({name: 'exchanges.create', args: {id: creating.group_id, exchange: exchangeValues(v)}}), cancel: () => go('exchanges'), done: async result => go('exchanges/' + result.id)})));
  }
  if (missing) return notFound('gift', 'Gift exchange not found', 'There is no gift exchange at this address in your groups. It may have been typed wrong.', 'exchanges', 'Go to gift exchanges');
  if (!state.exchange) return put(detail, banner('rose', icon('gift', 44), 'Gift exchanges'), el('p', {class: 'empty'}, 'No exchanges.'));
  const {exchange: x} = await call('exchanges.get', {id: state.exchange}), group = state.groups.find(g => g.group_id === x.group_id), before = ['open', 'closed'].includes(x.status);
  put(detail, banner('rose', icon('gift', 44), x.name, el('p', {}, group.name + ' · organized by ' + person(x.organizer_member_id) + (x.is_organizer ? ' (you)' : ''))),
    el('div', {class: 'rw-sheet', 'data-exchange-id': x.exchange_id}, el('p', {}, chip(EXCHANGE[x.status], {'data-badge': x.status})),
    line('Budget per gift', x.budget_cents === null ? 'none set' : money(x.budget_cents)), line('Join by', when(x.join_by)), line('Exchange date', when(x.exchange_date)),
    line('Taking part', x.participants.length ? x.participants.map(p => p.name).join(', ') : 'nobody yet'), line('You', x.joined ? 'have joined' : 'have not joined'),
    x.exclusions?.length ? line('Must not draw each other', x.exclusions.map(([a, b]) => person(a) + ' and ' + person(b)).join('; ')) : null,
    x.drawn_at ? line('Names drawn', when(x.drawn_at)) : null,
    x.my_giftee ? el('p', {class: 'rw-notice', 'data-giftee': x.my_giftee.member_id}, 'You give to ' + x.my_giftee.name + '. Only you can see this.') : x.drawn_at && !x.joined ? el('p', {}, 'Names were drawn. You are not part of this exchange.') : null,
    x.is_organizer && before ? el('p', {id: 'draw-why', 'data-draw-ready': String(x.draw_ready)}, x.draw_ready ? 'Ready to draw.' : 'Not ready to draw: ' + x.draw_blockers.map(b => BLOCKER[b] ?? b).join('; ') + '.') : null,
    buttons(x.status === 'open' && !x.joined && act('Join', 'exchanges.join', () => ({heading: 'Join “' + x.name + '”?', submit: 'Join', build: () => ({name: 'exchanges.join', args: {id: x.exchange_id}})}), true),
      before && x.joined && act('Leave', 'exchanges.leave', () => ({heading: 'Leave “' + x.name + '”?', submit: 'Leave', build: () => ({name: 'exchanges.leave', args: {id: x.exchange_id}})})),
      x.is_organizer && before && act('Edit exchange', 'exchanges.update', () => ({heading: 'Edit “' + x.name + '”', sections: exchangeSteps(x, group), check: exchangeCheck(x), build: v => ({name: 'exchanges.update', args: {id: x.exchange_id, patch: exchangeChanges(x, v)}})})),
      // While the page already knows the draw cannot run, the button is off and points to the reason shown above it.
      x.is_organizer && before && !x.draw_ready && has('exchanges.draw') && el('button', {type: 'button', 'data-action': 'exchanges.draw', disabled: true, 'aria-describedby': 'draw-why', title: 'Not ready to draw: ' + x.draw_blockers.map(b => BLOCKER[b] ?? b).join('; ') + '.'}, 'Draw names'),
      x.is_organizer && before && x.draw_ready && act('Draw names', 'exchanges.draw', () => ({heading: 'Draw names for “' + x.name + '”?', note: 'A draw cannot be undone. Each person will see only who they give to.', submit: 'Draw', build: () => ({name: 'exchanges.draw', args: {id: x.exchange_id}})})))));
}

async function showNotifications() {
  // The log is read oldest first, 100 at a time, until all of it is here; it is shown newest first.
  const notifications = await every('notifications.list', 'notifications');
  side('bell', 'Notifications', el('p', {class: 'rw-side-group'}, 'Your groups'), groupColumn());
  put(detail, banner('sky', icon('bell', 44), 'Notifications', el('p', {}, 'What other members and the organizers did, newest first.')),
    notifications.length ? [...notifications].reverse().map(n => card(icon('bell'), el('div', {class: 'rw-row-main'}, el('p', {'data-notification-id': n.notification_id}, n.text), el('p', {class: 'muted'}, KIND[n.kind] + ' · ' + when(n.at))))) : el('p', {class: 'empty'}, 'No notifications.'));
}
// The address decides the page. An unknown or empty address opens Groups.
// A part that cannot be decoded (for example a cut-off %-sequence) matches no record, so the page says "not found".
const BAD = '\u0000';
const part = text => { try { return decodeURIComponent(text); } catch { return BAD; } };
function readAddress() {
  const [view, a, b] = location.hash.replace(/^#\/?/, '').split('/').map(part);
  state.view = VIEWS.some(v => v[0] === view) || view === 'find' ? view : 'home'; state.creating = null; state.asked = null; state.title = null; state.query = view === 'find' && a !== BAD ? a ?? '' : '';
  if (state.view === 'lists' && a) state.list = state.asked = a;
  if (state.view === 'exchanges') { if (a === 'new') state.creating = b ?? ''; else if (a) state.exchange = state.asked = a; }
}
// One refresh runs at a time; a refresh asked for while one runs is done once right after it, so the page that was
// asked for last is the one drawn, and two refreshes never add to the same lists.
let running = null, again = false;
function refresh() {
  if (running) { again = true; return running; }
  running = (async () => { try { do { again = false; await draw(); } while (again); } finally { running = null; } })();
  return running;
}
async function draw() {
  // A page opened anew starts at its top; any other drawing keeps the place, or returns to where Back left it.
  const top = state.top, place = state.place ?? (top ? null : placeNow()), focused = describe(document.activeElement); state.top = false; state.place = null;
  try {
    say('Loading…'); readAddress();
    state.tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    state.account = await call('account.get');
    const groups = []; for (const g of (await call('groups.list')).groups) groups.push((await call('groups.get', {id: g.group_id})).group);
    state.groups = groups;
    state.members = new Map(state.groups.flatMap(g => g.members.map(m => [m.member_id, m.name])));
    state.lists = (await every('lists.list', 'lists')).sort((a, b) => a.owner_name.localeCompare(b.owner_name));
    state.exchanges = (await call('exchanges.list')).exchanges;
    const current = VIEWS.find(v => v[0] === state.view) ?? ['find', 'Search'], me = state.account.account.name, own = state.lists.find(l => l.view === 'own');
    nav.replaceChildren(...VIEWS.map(([id, label, symbol]) => link(id, {'data-view': id, 'aria-current': id === current[0] ? 'page' : false, 'aria-label': id === 'notifications' ? label : null, class: id === 'notifications' ? 'rw-bell' : ''}, icon(symbol, 26), id === 'notifications' ? null : el('span', {}, label))));
    put(who, avatar(me), el('span', {}, me));
    put(drawerBody, avatar(me, true), el('h2', {}, me), el('p', {class: 'muted'}, 'It is ' + when(state.account.now) + '.'), el('p', {class: 'muted'}, 'All times are in ' + zoneName() + '.'),
      own ? link('lists/' + own.list_id, {}, 'My wish list') : null, link('claims', {}, 'My shopping list'), link('notifications', {}, 'Notifications'));
    document.getElementById('find-people').replaceChildren(...[...new Set(state.lists.map(l => l.owner_name))].map(name => el('option', {value: name})));
    globalActions.replaceChildren();
    document.body.dataset.view = current[0];
    await ({home: showHome, lists: showLists, claims: showClaims, exchanges: showExchanges, notifications: showNotifications, find: showFind})[current[0]]();
    document.title = (state.title ?? current[1]) + ' · Ribbonwell';
    say('Signed in as ' + me + ' · ' + when(state.account.now) + ' ' + zoneName()); if (notice.dataset.error) notice.hidden = true;
    // A new page starts at its top (on a phone, where the side column comes first, at its content); a link to one group of the Groups page goes to that group.
    if (top) { const target = state.anchor && document.getElementById(state.anchor); if (target) target.scrollIntoView(); else if (matchMedia('(max-width: 900px)').matches && state.view !== 'home') detail.scrollIntoView(); else { scrollTo(0, 0); detail.scrollTop = 0; } state.anchor = null; }
    else if (place) putPlace(place);
    // The keyboard stays on the control it was on (a sort, a checkbox, a button); on a page opened anew it goes to the page's heading.
    const same = findAgain(focused);
    if (!dialog.open) { if (same && (!top || focused.name)) same.focus({preventScroll: true}); else if (top || focused) pageHeading()?.focus({preventScroll: true}); }
    state.where = location.hash; moved();
  } catch (e) { say(e.message, true); tell(e.message, true, refresh); }
}
// Find a member by name: opens that person's wish list.
function find(event) {
  event.preventDefault();
  const text = event.target.elements.query.value.trim().toLowerCase(); if (!text) return;
  const exact = state.lists.filter(l => l.owner_name.toLowerCase() === text), hits = exact.length ? exact : state.lists.filter(l => l.owner_name.toLowerCase().includes(text));
  const query = event.target.elements.query.value.trim(); event.target.reset();
  go(hits.length === 1 ? 'lists/' + hits[0].list_id : 'find/' + encodeURIComponent(query));
}
document.title = 'Ribbonwell'; document.body.dataset.app = APP;
document.querySelector('#app').replaceChildren(el('div', {class: 'rw-shell'},
  el('header', {class: 'rw-top'}, link('home', {class: 'rw-brand'}, el('span', {class: 'rw-mark', 'aria-hidden': 'true'}, icon('gift', 30)), el('h1', {}, 'Ribbonwell')), nav,
    el('form', {class: 'rw-find', role: 'search', onsubmit: find}, el('input', {name: 'query', type: 'search', list: 'find-people', placeholder: 'find a member by name', 'aria-label': 'Find a member by name'}), el('datalist', {id: 'find-people'}),
      el('button', {type: 'submit', class: 'rw-plain', 'aria-label': 'Find'}, icon('search'))),
    el('button', {type: 'button', id: 'refresh', class: 'rw-plain', 'aria-label': 'Refresh', title: 'Refresh', onclick: refresh}, icon('refresh')),
    el('button', {type: 'button', class: 'rw-plain rw-account', 'aria-label': 'Account', onclick: () => toggleDrawer(!drawer.classList.contains('open'))}, who)),
  el('div', {class: 'rw-page'}, el('div', {class: 'rw-side'}, collection), detail), notice), drawer, dialog);
try { history.scrollRestoration = 'manual'; } catch { /* the page places itself */ }
addEventListener('hashchange', () => {
  if (state.where) places.set(state.where, placeNow());
  const back = state.fresh ? null : places.get(location.hash) ?? null; state.fresh = false; state.place = back; state.top = !back; refresh();
});
addEventListener('keydown', event => { if (event.key === 'Escape') toggleDrawer(false); });
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + '#/home'); ({csrf: state.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: state.csrf} = await request('/session'));
    await refresh();
  } catch (e) { say(e.message, true); }
})();
