import {el} from '/shared/client.js';
// Lanternbox's business page. The App owns these views, labels and forms; the shared Host only serves the
// page and forwards permitted Agent MCP tools. Every value is rendered as text. There is no browser-side
// store: each view is read from the App again, and a form sends the version it saw when it opened.
const APP = 'lanternbox';
const VIEWS = [['browse', 'Home'], ['profiles', 'Profiles'], ['account', 'Plan and billing'], ['notifications', 'Notifications']];
// Where the page is comes from the address: #/browse (with ?q=, kind= and availability=), #/title/<title>,
// #/profiles/<profile>, #/account, #/notifications. Reload, back, forward and a pasted link return the same page.
// The one thing kept for the session is who is watching, as on any streaming site.
const keep = (key, value) => { try { if (value === null || value === undefined) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); } catch { /* the page works without it */ } };
const kept = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
const state = {csrf: '', tools: new Set(), view: 'browse', as: kept('lb-as'), title: null, profile: null, query: '', draft: null, kind: '', availability: '', hidden: false, account: null, shown: 30, bills: 12, notes: 30, cw: 20, top: false, fresh: false, place: null, where: null, reveal: false};
const go = path => { say('Loading…'); if (location.hash === '#/' + path) refresh(); else { state.fresh = true; location.hash = '#/' + path; } };
const link = (path, attributes, ...children) => el('a', {href: '#/' + path, onclick: event => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); if (event.currentTarget.dataset.reveal) state.reveal = true; go(path); }, ...attributes}, ...children);
// A second press on the same spot moments after the first does nothing when the page or a dialog changed in between,
// so a double click or a double tap cannot reach what the first press brought under the pointer (the confirm button of
// a dialog that just opened, or a title under a dialog that just closed). Enter and Space, and a press elsewhere, still work.
// A second press on the same control drawn again (a checkbox ticked twice) is not stopped.
let changed = 0, pressed = null;
const moved = () => { changed = performance.now(); };
const keyOf = node => { const c = node?.closest?.('a,button,input,select,textarea,label,summary') ?? node; return c?.tagName ? [c.tagName, c.id, c.getAttribute('name'), c.dataset.action, c.dataset.recordId, c.getAttribute('href'), c.textContent.trim().slice(0, 80)].join('|') : ''; };
addEventListener('click', event => {
  if (!event.detail) return;
  const now = performance.now(), key = keyOf(event.target);
  if (pressed && now - pressed.at < 600 && changed > pressed.at && key !== pressed.key && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 24) { event.preventDefault(); event.stopImmediatePropagation(); return; }
  pressed = {at: now, x: event.clientX, y: event.clientY, key};
}, true);
// Where each page was left: the scroll position, how far each rail was moved and how many rows were open. Back and
// forward return to it, and so do Refresh and a save on the same page. A page opened anew starts at its top.
const places = new Map();
const placeNow = () => ({y: scrollY, rails: Object.fromEntries([...document.querySelectorAll('.lb-rail')].map(r => [r.querySelector('h2')?.textContent, r.querySelector('.lb-strip')?.scrollLeft || 0])), shown: state.shown, bills: state.bills, notes: state.notes, cw: state.cw});
const putPlace = place => { for (const r of document.querySelectorAll('.lb-rail')) { const left = place.rails[r.querySelector('h2')?.textContent]; if (left) r.querySelector('.lb-strip').scrollTo({left, behavior: 'instant'}); } scrollTo({top: place.y, behavior: 'instant'}); };
// Which control had the keyboard, so that the same one has it after the page is drawn again.
const describe = node => !node || node === document.body ? null : node.id ? {id: node.id} : node.name ? {name: node.name} : node.dataset?.action ? {action: node.dataset.action, text: node.textContent} : node.dataset?.view ? {view: node.dataset.view} : {other: true};
const findAgain = d => !d ? null : d.id ? document.getElementById(d.id) : d.name ? document.querySelector('.lb-shell [name="' + d.name + '"]') : d.action ? [...document.querySelectorAll('[data-action="' + d.action + '"]')].find(b => b.textContent === d.text) : d.view ? document.querySelector('nav [data-view="' + d.view + '"]') : null;
const heading = () => { const h = (state.view === 'profiles' ? detail.querySelector('[data-profile-id]') : null) || document.querySelector('main h2'); if (h) { h.tabIndex = -1; } return h; };
const browsePath = (changes = {}) => { const next = {q: state.query, kind: state.kind, availability: state.availability, ...changes}, parts = Object.entries(next).filter(([, v]) => v).map(([k, v]) => k + '=' + encodeURIComponent(v)); return 'browse' + (parts.length ? '?' + parts.join('&') : ''); };
// Layout is in gui/style.css, on top of the Host's shared stylesheet; one-off touches are set through the CSSOM (the Host's policy forbids inline style text).
const css = (node, styles) => { Object.assign(node.style, styles); return node; };
const money = cents => '$' + (cents / 100).toFixed(2);
// Every time is shown in the account's zone, the way a subscriber reads it; the stored value keeps its offset.
const ZONE = 'America/New_York';
const stamp = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'});
const when = iso => iso ? stamp.format(new Date(iso)).replace(/ /g, ' ') : '—';
const minutes = seconds => Math.max(1, Math.round(seconds / 60)) + ' min';
const clock = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
// "12:30" or "1:02:30" as typed by a person; anything else is refused in the form before a request is made.
const seconds = text => { const m = /^(?:(\d+):)?(\d+):([0-5]\d)$/.exec(text.trim()); if (!m) throw Error('Write the position as minutes:seconds, for example 12:30.'); return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]); };
const words = code => code.replace(/_/g, ' ');
// What a stored value is called on the page.
const LABELS = {film: 'Film', series: 'Series', available: 'Available', leaving_soon: 'Leaving soon', upcoming: 'Coming soon', expired: 'No longer available', adult: 'Adult', kids: 'Kids', tv: 'TV', computer: 'Computer', phone: 'Phone', tablet: 'Tablet',
  active: 'Active', past_due: 'Past due', suspended: 'Suspended', cancelled: 'Cancelled', signed_in: 'Signed in', signed_out: 'Signed out', card_declined: 'card declined', insufficient_funds: 'insufficient funds', expired_card: 'card expired'};
// A maturity rating as shown: "All" for the lowest one.
const counted = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
// Progress is kept per film or episode, finished or not, so the count says that rather than "titles in progress".
const playedCount = n => n + (n === 1 ? ' watched or started episode or film' : ' watched or started episodes and films');
const rated = value => value === 'all' ? 'All' : value;
const label = value => LABELS[value] ?? words(String(value)).replace(/^./, ch => ch.toUpperCase());
const NOTICES = {'episode.released': 'New episode', 'title.leaving': 'Leaving soon', 'title.added': 'New title', 'payment.failed': 'Payment failed', 'payment.recovered': 'Payment received', 'device.new': 'New device', 'account.suspended': 'Account suspended', 'plan.changed': 'Plan changed'};
const BLOCKERS = {account_inactive: 'the account is not active', pending_cancellation: 'a cancellation is pending', same_plan: 'this is the current plan'};
const blocker = text => BLOCKERS[text] || text.replace(/^too_many_profiles: (\d+) profiles, (\d+) allowed$/, 'the account has $1 profiles and this plan allows $2');
const GENRES = {family: 'Family Night', drama: 'Dramas', thriller: 'Suspenseful Thrillers', romance: 'Romance', mystery: 'Mysteries', documentary: 'Documentaries', animation: 'Animation', comedy: 'Comedies', 'science fiction': 'Science Fiction', adventure: 'Adventure',
  horror: 'Horror', crime: 'Crime and Film Noir', fantasy: 'Fantasy', war: 'War', silent: 'Silent Classics'};

// Pictures are files: one frame of the film itself for every title and every episode, in /pics/ and listed in /pics/index.json.
// A title or episode that arrives later without a file of its own (an event of a task, say) shows its series' picture, or a plain dark tile.
const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag, attributes = {}, ...children) => { const node = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v); node.append(...children); return node; };
const hash = text => { let h = 2166136261; for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return h; };
let pictures = new Set();
const fileOf = (...ids) => { for (const id of ids) if (id && pictures.has(id + '.jpg')) return '/pics/' + id + '.jpg'; return null; };
// label: the title's name is set over the picture, as on a rail of the original. id: an episode's own picture.
function art(title, width, height, {label = true, id = null} = {}) {
  const src = fileOf(id, title.title_id), frame = el('span', {class: 'lb-art' + (src ? '' : ' lb-art-none')});
  if (src) frame.append(el('img', {src, width, height, alt: label ? '' : 'Still from ' + title.name, loading: 'lazy'}));
  if (label) frame.append(el('span', {class: 'lb-art-name'}, title.name));
  return frame;
}
// A profile's picture is a square cut of one of the freely licensed animated films, the same one each time for that profile.
const FACES = ['ttl-big-buck-bunny', 'ttl-spring', 'ttl-caminandes', 'ttl-sintel', 'ep-caminandes-s1e03', 'ttl-elephants-dream', 'ep-caminandes-s1e02', 'ttl-tears-of-steel'];
// Each profile on the account gets its own picture: it starts from its hash and takes the next one not yet used (in profile order).
const faces = new Map();
const assignFaces = profiles => { faces.clear(); const used = new Set(); for (const p of profiles) { let n = hash(p.profile_id) % FACES.length; for (let k = 0; k < FACES.length && used.has(n); k++) n = (n + 1) % FACES.length; used.add(n); faces.set(p.profile_id, n); } };
const face = profile => { const src = fileOf(FACES[faces.get(profile.profile_id) ?? hash(profile.profile_id) % FACES.length]), node = el('span', {class: 'lb-face', role: 'img', 'aria-label': 'Picture of the profile'}); if (src) node.append(el('img', {src, alt: ''})); return node; };
const ICONS = {search: ['M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z', 'M15.5 15.5L21 21'], bell: ['M6 17V11a6 6 0 0 1 12 0v6l2 2H4z', 'M10 21h4'], refresh: ['M20 12a8 8 0 1 1-2.5-5.8', 'M20 4v5h-5'], right: ['M9 5l7 7-7 7'], left: ['M15 5l-7 7 7 7'], plus: ['M12 5v14', 'M5 12h14']};
const icon = (name, size = 22) => svg('svg', {viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: 'lb-icon'}, ...ICONS[name].map(d => svg('path', {d})));

const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'Lanternbox navigation'}), tools = el('div', {class: 'lb-tools'}), tabs = el('nav', {class: 'lb-tabs', 'aria-label': 'On this page', hidden: true});
const collection = el('section', {class: 'collection', 'aria-label': 'Records'}), detail = el('section', {class: 'detail', 'aria-label': 'Selected record'});
const dialog = el('dialog', {'aria-label': 'Business operation'});
// The line at the foot of every page: the plan, the account's state and the time. A result such as "Saved." is added to it, not put in its place.
const base = () => state.account ? (state.account.plan_name ?? '') + ' plan · ' + label(state.account.account.status) + ' · ' + when(state.account.now) + ' Eastern Time' : '';
const say = (text, error = false) => { status.textContent = text; if (error) status.dataset.error = 'true'; else delete status.dataset.error; };
// A result or a problem is also shown at the foot of the window, where it is in view wherever the page is scrolled.
// A result goes after a few seconds; a problem stays until it is closed or the page is read again, and can offer Try again.
const notice = el('div', {class: 'lb-notice', id: 'notice', 'aria-live': 'polite', hidden: true});
let noticeTimer = 0;
const tell = (text, error = false, retry = null) => {
  clearTimeout(noticeTimer);
  put(notice, el('span', {}, text), retry ? el('button', {type: 'button', class: 'lb-button', id: 'notice-retry', onclick: () => { notice.hidden = true; retry(); }}, 'Try again') : null,
    el('button', {type: 'button', class: 'lb-plain lb-notice-close', 'aria-label': 'Close the message', onclick: () => { notice.hidden = true; }}, '×'));
  if (error) notice.dataset.error = 'true'; else delete notice.dataset.error;
  notice.setAttribute('aria-live', error ? 'assertive' : 'polite'); notice.hidden = false;
  if (!error) noticeTimer = setTimeout(() => { notice.hidden = true; }, 5000);
};
const report = text => { say(base() + ' · ' + text); tell(text); };
const fail = message => { say(message, true); tell(message, true); };
const has = name => state.tools.has(APP + '.' + name);

async function request(url, method = 'GET', value) {
  let r; try { r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})}); }
  catch { throw Error('The connection was lost before an answer came back. Try again.'); }
  const out = await r.json(); if (!r.ok) throw Error(out.error || 'Request failed'); return out;
}
const MESSAGES = {stale_version: 'Something changed after this page was read, so what it shows may be out of date. Nothing was saved. Press Read again to see the current state.', permission_denied: 'This is not allowed for this account.', invalid_arguments: 'Something in the form is not filled in correctly. Check each field and try again.',
  not_found: 'That is no longer here. Nothing was saved. Press Read again to see the current state.'};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name: APP + '.' + name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || 'That did not work. Nothing was saved.'), {code: r.status});
  return r;
}

// One dialog serves every write. The version sent is the one read with the page, so what the form says (a name, a count)
// is what the write is checked against: if anything changed since, nothing is saved and the form offers to read again. An
// unchanged retry (for example after a lost response) reuses its request ID, so it cannot repeat a committed effect.
// After Read again the same form opens on the current state with what the person had changed in it.
let carry = null;
async function openForm({heading, note, fields = [], submit = 'Save', back = 'Cancel', build, fresh = false}) {
  const version = state.account.version, error = el('p', {role: 'alert', class: 'form-error'}), inputs = new Map(), opener = document.activeElement;
  // When the dialog closes, focus goes back to the button that opened it, or to the same button after the page was redrawn.
  // A button that acts on one record carries that record's ID, so the same button is found again by the record, not by its place.
  const key = opener?.dataset?.action ? {action: opener.dataset.action, text: opener.textContent, record: opener.dataset.recordKey ?? null,
    n: [...document.querySelectorAll('[data-action="' + opener.dataset.action + '"]')].filter(b => b.textContent === opener.textContent).indexOf(opener)} : null;
  const again_ = () => { if (!key) return null; const all = [...document.querySelectorAll('[data-action="' + key.action + '"]')].filter(b => b.textContent === key.text);
    return key.record !== null ? all.find(b => b.dataset.recordKey === key.record) ?? null : all[key.n] ?? null; };
  const refocus = () => { (opener?.isConnected ? opener : again_() || (key && (key.record !== null ? document.querySelector('[data-record-key="' + CSS.escape(key.record) + '"]') : document.querySelector('[data-action="' + key.action + '"]'))) || heading())?.focus?.(); };
  dialog.onclose = () => { moved(); setTimeout(refocus, 0); };
  const rows = fields.map(f => {
    const input = f.type === 'select' ? el('select', {name: f.name}, f.options.map(([value, label]) => el('option', {value, selected: value === f.value}, label)))
      : el('input', {name: f.name, type: f.type === 'number' ? 'number' : 'text', value: f.value ?? '', placeholder: f.placeholder || ''});
    inputs.set(f.name, input); if (f.change) input.addEventListener('change', () => f.change(input.value, inputs));
    return el('label', {class: 'field'}, el('span', {}, f.label), input);
  });
  const initial = new Map([...inputs].map(([name, input]) => [name, input.value])), carried = carry; carry = null;
  if (carried) for (const [name, value] of Object.entries(carried)) if (inputs.has(name)) inputs.get(name).value = value;
  const save = el('button', {type: 'submit', class: 'primary'}, submit), cancel = el('button', {type: 'button', onclick: () => dialog.close()}, back);
  // Read again reads the page and opens the same form on it, keeping what was typed or chosen (and only that).
  const again = el('button', {type: 'button', id: 'read-again', hidden: true, onclick: async () => {
    const typed = Object.fromEntries([...inputs].filter(([name, input]) => input.value !== initial.get(name)).map(([name, input]) => [name, input.value]));
    dialog.close(); await refresh();
    // The form opens again only for the same record, and only while what it does can still be done; otherwise the page says so.
    const same = again_();
    if (same && !same.disabled) { carry = typed; same.click(); }
    else { report('That was already done, or it is no longer here, so no form was opened. Nothing was saved by this form.'); refocus(); } }}, 'Read again');
  let sent = null;
  const form = el('form', {novalidate: '', onsubmit: async event => {
    event.preventDefault(); error.textContent = ''; save.disabled = true;
    try {
      const values = Object.fromEntries([...inputs].map(([name, input]) => [name, input.value]));
      // The form checks what it can before anything is sent, and names the first field that is wrong.
      for (const f of fields) { const v = values[f.name].trim(), problem = f.required && !v ? f.required : f.max && v.length > f.max ? f.label + ' can be at most ' + f.max + ' characters.' : null;
        inputs.get(f.name).setAttribute('aria-invalid', String(Boolean(problem))); if (problem) { error.textContent = problem; inputs.get(f.name).focus(); return; } }
      const built = build(values); if (!built) { dialog.close(); report('Nothing was changed.'); return; }   // nothing to save: no write, no activity row
      const {name, args} = built, key = JSON.stringify([name, args]);
      // A new record depends on nothing the form showed, so it is checked against the state when it is sent; the version
      // is kept with the request ID, so a retry after a lost answer is the same request.
      if (!sent || sent.key !== key) sent = {key, request_id: 'web-' + crypto.randomUUID(), version: fresh ? (await call('account.get')).version : version};
      await call(name, {...args, expected_version: sent.version, request_id: sent.request_id});
      dialog.close(); await refresh(); report('Saved.'); refocus();
    } catch (e) { error.textContent = e.message; again.hidden = !['stale_version', 'not_found'].includes(e.code); if (!again.hidden) save.hidden = true; }
    finally { save.disabled = false; }
  }}, el('h2', {}, heading), note ? el('p', {class: 'muted'}, note) : null, carried ? el('p', {class: 'muted', id: 'form-kept'}, 'The page was read again. What you entered is kept: check it and press ' + submit + ' again.') : null, el('div', {class: 'fields'}, rows), error, el('div', {class: 'form-actions'}, cancel, again, save));
  dialog.replaceChildren(form); dialog.showModal(); moved();
}
// Every write needs an active account. A control whose write can only be refused is shown disabled, with the reason beside it.
const locked = () => ['suspended', 'cancelled'].includes(state.account?.account?.status) ? 'Not possible now: the account is ' + label(state.account.account.status).toLowerCase() + ', so it can be read but not changed.' : null;
// keyed: the ID of the record a button acts on (a viewing, a title on a list, a device, an episode for a profile).
const keyed = (node, record) => { if (node) node.dataset.recordKey = record; return node; };
const act = (label, tool, options, primary = false, why = null) => { if (!has(tool)) return null; const reason = why === false ? null : locked() || why;
  return el('button', {type: 'button', class: primary ? 'primary' : '', 'data-action': tool, ...(reason ? {disabled: '', 'data-why': reason} : {onclick: () => openForm(options()).catch(e => fail(e.message))})}, label); };
const line = (label, value) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, value));
const chip = text => el('span', {class: 'tag'}, text);
const put = (node, ...children) => node.replaceChildren(...children.flat(Infinity).filter(Boolean));
let whys = 0;
const buttons = (...nodes) => { const list = nodes.filter(Boolean), why = list.map(n => n.dataset?.why).find(Boolean), box = el('div', {class: 'actions lb-actions'}, list);
  if (why) { const id = 'why-' + ++whys; for (const n of list) if (n.dataset?.why) n.setAttribute('aria-describedby', id); box.append(el('p', {class: 'muted lb-why', id}, why)); }
  return box; };
const yesNo = [['true', 'On'], ['false', 'Off']];
const RATINGS = ['all', '7+', '13+', '16+', '18+'].map(r => [r, rated(r)]);
const fill = share => { const bar = el('span', {class: 'lb-bar-fill'}); bar.style.width = share + '%'; return bar; };
const progressText = (p, runtime) => !p ? 'not started' : p.completed ? 'watched' + (p.set_by === 'agent' ? ' (marked by hand)' : '') : p.position_seconds === 0 ? 'back at the start' + (p.set_by === 'agent' ? ' (set by hand)' : '')
  : 'at ' + clock(p.position_seconds) + ' of ' + minutes(runtime) + (p.set_by === 'agent' ? ' (set by hand)' : '');

// Buttons for one playable (a film or an episode) as one profile.
function playableButtons(profile, playable, name, p, runtime = null, why = null) {
  const target = {id: profile.profile_id, playable_id: playable}, record = profile.profile_id + '/' + playable;
  return buttons(...[
    !(p && p.completed) && act('Mark watched', 'progress.set', () => ({heading: 'Mark “' + name + '” as watched for ' + profile.name + '?', note: 'This is recorded as marked by hand; it adds no viewing to the history.', submit: 'Mark watched',
      build: () => ({name: 'progress.set', args: {...target, patch: {completed: true}}})}), false, why),
    act('Set position', 'progress.set', () => ({heading: 'Position in “' + name + '” for ' + profile.name, note: 'Minutes and seconds from the start.', fields: [{name: 'position', label: 'Position (minutes:seconds)', value: clock(p ? p.position_seconds : 0), placeholder: '12:30', required: 'Enter a position, for example 12:30.'}],
      build: v => { const at = seconds(v.position); if (runtime && at > runtime) throw Error('The position must be between 0:00 and ' + clock(runtime) + ', the length of this ' + (playable.startsWith('ep-') ? 'episode' : 'film') + '.');
        return {name: 'progress.set', args: {...target, patch: {position_seconds: at}}}; }}), false, why),
    p && (p.completed || p.position_seconds > 0) && act('Back to start', 'progress.set', () => ({heading: 'Put “' + name + '” back to the start for ' + profile.name + '?', submit: 'Back to start',
      build: () => ({name: 'progress.set', args: {...target, patch: {position_seconds: 0}}})}), false, why)].map(b => keyed(b, record)));
}

// A poster card of the catalog: the picture, the name, and kind, rating and availability under it.
const poster = (t, current) => link('title/' + t.title_id, {class: 'record lb-card', 'data-record-id': t.title_id, 'aria-current': current ? 'true' : false}, el('span', {class: 'lb-poster'}, art(t, 196, 258),
  t.availability === 'leaving_soon' ? el('span', {class: 'lb-flag'}, 'Leaving Soon') : t.availability === 'upcoming' ? el('span', {class: 'lb-flag soon'}, 'Coming Soon') : t.availability === 'expired' ? el('span', {class: 'lb-flag gone'}, 'No longer available') : null),
  el('span', {class: 'record-title'}, t.name), el('span', {class: 'record-subtitle'}, [t.year, label(t.kind), rated(t.maturity), label(t.availability)].filter(Boolean).join(' · ')));
// One rail: a heading and a strip of cards that the two arrows move. The catalog's rails hold posters; a season's rail holds its episodes.
function rail(name, cards, kind = '') {
  const strip = el('div', {class: 'lb-strip'}, cards);
  const move = by => strip.scrollBy({left: by * 820, behavior: 'smooth'});
  const arrows = cards.length > (kind ? 2 : 4);
  const back = arrows ? el('button', {type: 'button', class: 'lb-arrow left', 'aria-label': 'Earlier in ' + name, hidden: true, onclick: () => move(-1)}, icon('left')) : null;
  const next = arrows ? el('button', {type: 'button', class: 'lb-arrow', 'aria-label': 'More in ' + name, onclick: () => move(1)}, icon('right')) : null;
  // An arrow shows only where there is more to see: none on the left at the start of the row, none on the right at its end.
  if (arrows) {
    const sync = () => { back.hidden = strip.scrollLeft <= 1; next.hidden = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1; };
    strip.addEventListener('scroll', sync, {passive: true});
    if (typeof ResizeObserver === 'function') new ResizeObserver(sync).observe(strip);
  }
  return el('section', {class: 'lb-rail ' + kind}, el('h2', {}, name), el('div', {class: 'lb-strip-frame'}, strip, back, next));
}
async function catalog(profiles) {
  const viewer = profiles.find(p => p.profile_id === state.as) || null;
  let found; try { found = await call('catalog.search', {limit: 100, ...(viewer ? {id: viewer.profile_id} : {}), ...(state.query ? {query: state.query} : {}), ...(state.kind ? {kind: state.kind} : {}), ...(state.availability ? {availability: state.availability} : {})}); }
  catch (e) { put(collection, el('div', {class: 'collection-head'}, el('h2', {class: 'section-title', id: 'more'}, 'Catalog')), el('p', {class: 'empty', id: 'search-failed'}, 'That search could not be run. Try other words.')); throw e; }   // the old results do not stay under a search that failed
  const {titles, total} = found;
  const select = (name, value, options, key) => el('select', {name, 'aria-label': name, onchange: e => { const typed = state.draft; state.draft = null; go(browsePath({[key]: e.target.value, ...(typed !== null && typed !== undefined ? {q: typed.trim().slice(0, 200)} : {})})); }}, options.map(([v, label]) => el('option', {value: v, selected: v === value}, label)));
  // Each title is in one rail, the one of its first genre, so the catalog reads as rows and no title repeats.
  // A title without a genre goes in a row of its own, under its own heading.
  const groups = new Map(); for (const t of titles) { const g = t.genres[0] ?? ''; groups.set(g, [...(groups.get(g) || []), t]); }
  put(collection, el('div', {class: 'collection-head'}, el('h2', {class: 'section-title', id: 'more'}, state.view === 'title' ? 'More to Watch' : state.query ? 'Results for “' + state.query + '”' : 'Catalog'), el('span', {class: 'collection-count'}, String(total)),
      select('kind', state.kind, [['', 'Films and series'], ['film', 'Films'], ['series', 'Series']], 'kind'),
      select('availability', state.availability, [['', 'Any availability'], ['available', 'Available'], ['leaving_soon', 'Leaving soon'], ['upcoming', LABELS.upcoming], ['expired', LABELS.expired]], 'availability')),
    [...groups].sort((x, y) => y[1].length - x[1].length).map(([genre, list]) => rail(genre ? GENRES[genre] || label(genre) : 'More Titles', list.map(t => poster(t, t.title_id === state.title)))));
  return {titles, viewer};
}
// The billboard: one title large, with its picture across the page.
const billboard = (t, ...children) => el('div', {class: 'lb-hero'}, art(t, 1184, 560, {label: false}), el('div', {class: 'lb-hero-text'}, ...children));

async function showBrowse(profiles) {
  const {titles, viewer} = await catalog(profiles);
  if (!titles.length) return put(detail, el('p', {class: 'empty'}, 'No titles match.'));
  const t = titles[0];
  put(detail, billboard(t, el('p', {class: 'lb-kicker'}, viewer ? 'For ' + viewer.name : 'The whole catalog'), el('h2', {'data-title-id': t.title_id}, t.name),
    el('p', {class: 'body-text'}, [t.year, t.kind === 'film' ? 'Film' : 'Series', rated(t.maturity), t.genres[0] ? GENRES[t.genres[0]] || label(t.genres[0]) : null].filter(Boolean).join(' · ')), link('title/' + t.title_id, {class: 'lb-button primary'}, 'More info')));
}

async function showTitle(profiles) {
  const {titles, viewer} = await catalog(profiles);
  let t; try { t = (await call('titles.get', {title_id: state.title, ...(viewer ? {id: viewer.profile_id} : {})})).title; }
  catch (e) { return put(detail, el('p', {class: 'empty'}, e.code === 'not_found' || e.code === 'not_available' ? 'This title is not in the catalog for ' + (viewer ? viewer.name : 'this account') + '.' : e.message)); }
  const listed = viewer ? (await call('watchlist.list', {id: viewer.profile_id})).watchlist.some(w => w.title_id === t.title_id) : false;
  // What the App refuses for this title, said beside the controls: progress needs a title in the catalog and a released episode.
  const away = t.availability === 'expired' ? 'Not possible now: this title left the catalog on ' + when(t.available_until) + '.' : t.availability === 'upcoming' ? 'Not possible now: this title arrives on ' + when(t.available_from) + '.' : null;
  const unreleased = e => away || (e.released ? null : 'Not possible now: this episode is released on ' + when(e.released_at) + '.');
  put(tabs, el('a', {href: '#overview', onclick: e => { e.preventDefault(); document.getElementById('overview').scrollIntoView({behavior: 'smooth'}); }}, 'Overview'),
    t.kind === 'series' ? el('a', {href: '#episodes', onclick: e => { e.preventDefault(); document.getElementById('episodes').scrollIntoView({behavior: 'smooth'}); }}, 'Episodes') : null,
    el('a', {href: '#more', onclick: e => { e.preventDefault(); document.getElementById('more').scrollIntoView({behavior: 'smooth'}); }}, 'More to Watch'));
  tabs.hidden = false;
  put(detail, billboard(t, el('p', {class: 'lb-kicker'}, 'Lanternbox ' + (t.kind === 'film' ? 'film' : 'series')), el('h2', {'data-title-id': t.title_id}, t.name, chip(label(t.kind)), chip(rated(t.maturity)), chip(label(t.availability))),
      viewer ? buttons(...[!listed && act('Add to watchlist', 'watchlist.add', () => ({heading: 'Add “' + t.name + '” to ' + viewer.name + '’s watchlist?', submit: 'Add', build: () => ({name: 'watchlist.add', args: {id: viewer.profile_id, title_id: t.title_id}})}), true, t.availability === 'expired' ? away : null),
        listed && act('Remove from watchlist', 'watchlist.remove', () => ({heading: 'Remove “' + t.name + '” from ' + viewer.name + '’s watchlist?', submit: 'Remove', build: () => ({name: 'watchlist.remove', args: {id: viewer.profile_id, title_id: t.title_id}})}))].map(b => keyed(b, viewer.profile_id + '/' + t.title_id))) : null,
      viewer && t.kind === 'film' ? playableButtons(viewer, t.title_id, t.name, t.progress, t.runtime_seconds, away) : null),
    el('div', {class: 'lb-about', id: 'overview'}, el('div', {}, el('h3', {}, t.name), el('p', {class: 'lb-meta'}, [t.year ?? new Date(t.available_from).getFullYear(), t.kind === 'film' ? minutes(t.runtime_seconds) : t.season_count + (t.season_count === 1 ? ' Season' : ' Seasons'), rated(t.maturity), t.genres[0] ? GENRES[t.genres[0]] || label(t.genres[0]) : null].filter(Boolean).join(' • ')),
        t.synopsis ? el('p', {class: 'body-text'}, t.synopsis) : null,
        t.source ? el('p', {class: 'lb-source muted'}, [t.source.rights, t.source.page ? el('a', {href: t.source.page, rel: 'noreferrer', target: '_blank'}, 'About this title') : null, t.source.archive ? el('a', {href: t.source.archive, rel: 'noreferrer', target: '_blank'}, 'The film at the Internet Archive') : null,
          link('credits', {}, 'Credits')].filter(Boolean).flatMap((x, n) => n ? [' · ', x] : [x])) : null),
      el('div', {}, t.directors.length ? line(t.directors.length === 1 ? 'Director' : 'Directors', t.directors.join(', ')) : null, t.cast.length ? line('Cast', t.cast.join(', ')) : null, t.genres.length ? line('Genres', t.genres.map(g => GENRES[g] || label(g)).join(', ')) : null, line('Available from', when(t.available_from)), line('Leaves', t.available_until ? when(t.available_until) : 'no end date'),
        t.kind === 'film' ? line('Runtime', minutes(t.runtime_seconds)) : line('Episodes', t.episode_count + ' in ' + t.season_count + (t.season_count === 1 ? ' season' : ' seasons')),
        viewer ? line('Viewing as', viewer.name) : el('p', {class: 'muted'}, 'Choose a profile under “Viewing as” to see progress and to change a list.'),
        viewer && t.kind === 'series' ? line('Next up', t.next_up ? 'Season ' + t.next_up.season + ', episode ' + t.next_up.number + ' · ' + t.next_up.name : 'nothing new to watch') : null,
        viewer && t.kind === 'film' ? line('Progress', progressText(t.progress, t.runtime_seconds)) : null)),
    t.kind === 'series' ? el('h2', {class: 'lb-section', id: 'episodes'}, 'Episodes') : null,
    t.kind === 'series' ? el('div', {class: 'lb-seasons'}, t.seasons.map(s => rail('Season ' + s.number + (s.label ? ' · ' + s.label : ''), s.episodes.map(e => el('article', {class: 'lb-episode'}, el('span', {class: 'lb-still'}, art(t, 327, 184, {label: false, id: e.playable_id}), el('span', {class: 'lb-runtime'}, minutes(e.runtime_seconds))),
      el('h3', {'data-playable-id': e.playable_id}, e.number + '. ' + e.name, e.released ? null : chip('Not released')),
      el('p', {class: 'muted'}, [e.year, minutes(e.runtime_seconds), (e.released ? 'released ' : 'due ') + when(e.released_at), viewer ? progressText(e.progress, e.runtime_seconds) : null].filter(Boolean).join(' · ')),
      viewer ? playableButtons(viewer, e.playable_id, e.name, e.progress, e.runtime_seconds, unreleased(e)) : null)), 'lb-episodes'))) : null);
}

// Why New profile is off: an account that cannot be changed, the limit of a downgrade that is still to come, or the plan's own limit.
async function fullReason() {
  const a = state.account.account, limit = a.profile_limit;
  if (['suspended', 'cancelled'].includes(a.status)) return 'New profile is not possible: the account is ' + label(a.status).toLowerCase() + ', so it can be read but not changed.';
  if (a.pending?.kind === 'downgrade') { const to = (await call('plans.list')).plans.find(p => p.plan_id === a.pending.plan_id);
    return 'New profile is not possible now: ' + to.name + ', which starts on ' + when(a.pending.due_at) + ', allows ' + limit + ' profiles. Delete one, or undo the move on Plan and billing.'; }
  return 'New profile is not possible now: the ' + (state.account.plan_name ?? '') + ' plan allows ' + limit + ' profiles. Delete one, or move to a plan with more.';
}
async function showProfiles(profiles) {
  // The address always names the profile shown: after a profile is deleted it moves to the one now shown.
  if (!profiles.some(p => p.profile_id === state.profile)) { state.profile = profiles[0]?.profile_id ?? null; window.history.replaceState(null, '', location.pathname + '#/profiles' + (state.profile ? '/' + state.profile : '')); }
  const settings = (p = {}) => [{name: 'name', label: 'Name', value: p.name, required: 'Enter a name.', max: 40}, {name: 'ceiling', label: 'Maturity ceiling', type: 'select', value: p.maturity_ceiling || '18+', options: RATINGS, change: (value, inputs) => { inputs.get('ceiling').dataset.chosen = 'true'; }},
    {name: 'autoplay', label: 'Autoplay', type: 'select', value: String(p.autoplay ?? true), options: yesNo}, {name: 'episodes', label: 'Notices of new episodes', type: 'select', value: String(p.notify_new_episodes ?? true), options: yesNo},
    {name: 'leaving', label: 'Notices of titles leaving', type: 'select', value: String(p.notify_leaving ?? true), options: yesNo}];
  const values = v => ({name: v.name.trim(), maturity_ceiling: v.ceiling, autoplay: v.autoplay === 'true', notify_new_episodes: v.episodes === 'true', notify_leaving: v.leaving === 'true'});
  // A new profile is an adult one unless Kids is chosen, so its ceiling starts at the highest rating; choosing Kids lowers it to 7+ if it is higher.
  const full = profiles.length >= state.account.account.profile_limit || Boolean(locked());
  const create = act('New profile', 'profiles.create', () => ({heading: 'New profile', note: 'A kids profile cannot go above 7+.',
    fields: [{name: 'kind', label: 'Kind', type: 'select', value: 'adult', options: [['adult', 'Adult'], ['kids', 'Kids']], change: (kind, inputs) => { const ceiling = inputs.get('ceiling'), order = RATINGS.map(([r]) => r);
      // A ceiling the person chose stays, unless it is above 7+ for a kids profile; an untouched one follows the kind.
      if (kind === 'kids' && (!ceiling.dataset.chosen || order.indexOf(ceiling.value) > order.indexOf('7+'))) ceiling.value = '7+';
      else if (kind !== 'kids' && !ceiling.dataset.chosen) ceiling.value = '18+'; }}, ...settings({maturity_ceiling: '18+'})], submit: 'Create',
    build: v => ({name: 'profiles.create', args: {profile: {kind: v.kind, ...values(v)}}}), fresh: true}), false, false);
  if (create && full) { create.disabled = true; create.setAttribute('aria-describedby', 'profiles-full'); }
  if (create) { create.classList.add('lb-who', 'lb-add'); create.prepend(el('span', {class: 'lb-plus', 'aria-hidden': 'true'}, icon('plus', 44))); }
  put(collection, el('div', {class: 'collection-head lb-center'}, el('h2', {class: 'section-title'}, 'Manage Profiles'), el('span', {class: 'collection-count'}, profiles.length + ' of ' + state.account.account.profile_limit)),
    el('div', {class: 'records lb-whos'}, profiles.map(p => link('profiles/' + p.profile_id, {class: 'record lb-who', 'data-reveal': 'true', 'data-record-id': p.profile_id, 'aria-current': p.profile_id === state.profile ? 'true' : false}, face(p), el('span', {class: 'record-title'}, p.name),
      el('span', {class: 'record-subtitle'}, [label(p.kind), 'up to ' + rated(p.maturity_ceiling), p.is_owner ? 'Account holder' : null].filter(Boolean).join(' · ')))), create),
    full && create ? el('p', {class: 'muted lb-why lb-center', id: 'profiles-full'}, await fullReason()) : null);
  if (!state.profile) return put(detail, el('p', {class: 'empty'}, 'No profiles.'));
  const id = state.profile, {profile: p, counts} = await call('profiles.get', {id});
  const [{watchlist}, started, {history, total}] = await Promise.all([call('watchlist.list', {id}), (async () => { const rows = []; let total = 0;
      for (;;) { const part = await call('progress.list', {id, state: 'in_progress', limit: Math.min(200, state.cw - rows.length), offset: rows.length}); total = part.total; rows.push(...part.progress); if (!part.progress.length || rows.length >= Math.min(state.cw, total)) break; }
      return {progress: rows, total}; })(), (async () => { const rows = []; let total = 0;
      for (;;) { const part = await call('history.list', {id, include_hidden: state.hidden, limit: Math.min(100, state.shown - rows.length), offset: rows.length}); total = part.total; rows.push(...part.history); if (!part.history.length || rows.length >= Math.min(state.shown, total)) break; }
      return {history: rows, total}; })()]);
  const toggle = el('input', {type: 'checkbox', id: 'show-hidden', onchange: e => { state.hidden = e.target.checked; refresh(); }}); toggle.checked = state.hidden;
  put(detail, el('div', {class: 'lb-sheet lb-profile'}, face(p), el('div', {}, el('h2', {'data-profile-id': p.profile_id}, p.name, chip(label(p.kind)), p.is_owner ? chip('Account holder') : null), line('Maturity ceiling', rated(p.maturity_ceiling)), line('Autoplay', p.autoplay ? 'on' : 'off'),
      line('New-episode notices', p.notify_new_episodes ? 'on' : 'off'), line('Leaving notices', p.notify_leaving ? 'on' : 'off'),
      line('Kept for this profile', counted(counts.history_rows, 'viewing') + ' · ' + playedCount(counts.progress_rows) + ' · ' + counted(counts.watchlist_entries, 'title') + ' in My List'),
      buttons(...[act('Edit profile', 'profiles.update', () => ({heading: 'Edit ' + p.name, fields: settings(p), build: v => { const patch = Object.fromEntries(Object.entries(values(v)).filter(([k, value]) => value !== p[k])); return Object.keys(patch).length ? {name: 'profiles.update', args: {id, patch}} : null; }})),
        !p.is_owner && act('Delete profile', 'profiles.delete', () => ({heading: 'Delete ' + p.name + '?', submit: 'Delete profile',
          note: 'This removes ' + counted(counts.history_rows, 'viewing') + ', ' + playedCount(counts.progress_rows) + ', and ' + counted(counts.watchlist_entries, 'title') + ' in My List. It cannot be undone.', build: () => ({name: 'profiles.delete', args: {id}})}))].map(b => keyed(b, id))))),
    el('h2', {class: 'lb-section'}, 'Watchlist'), watchlist.length ? el('div', {class: 'lb-listed'}, watchlist.map(w => el('div', {class: 'lb-card', 'data-list-title': w.title_id}, link('title/' + w.title_id, {class: 'lb-poster'}, art(w.title, 196, 258)), el('p', {}, w.title.name, chip(label(w.title.availability))),
      buttons(keyed(act('Remove', 'watchlist.remove', () => ({heading: 'Remove “' + w.title.name + '” from ' + p.name + '’s watchlist?', submit: 'Remove', build: () => ({name: 'watchlist.remove', args: {id, title_id: w.title_id}})})), id + '/' + w.title_id))))) : el('p', {class: 'muted lb-pad'}, 'Nothing listed.'),
    // As on the original, each title in Continue Watching shows its still with a bar for the time watched.
    el('h2', {class: 'lb-section'}, 'Continue Watching'), started.progress.length ? el('div', {class: 'lb-continue'}, started.progress.map(r => { const share = Math.max(0, Math.min(100, Math.round(100 * r.position_seconds / r.runtime_seconds)));
      return el('div', {class: 'lb-cw', 'data-continue': r.playable_id}, link('title/' + r.title_id, {class: 'lb-cw-still'}, art({title_id: r.title_id, name: r.title_name}, 300, 169, {label: false, id: r.playable_id}),
        el('span', {class: 'lb-bar', role: 'progressbar', 'aria-label': 'Watched', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(share)}, fill(share))),
        el('p', {class: 'muted', 'data-progress-id': r.playable_id}, r.title_name + (r.season ? ' · S' + r.season + ' E' + r.number + ' ' + r.playable_name : '') + ' · ' + progressText(r, r.runtime_seconds))); }))
      : el('p', {class: 'muted lb-pad'}, 'Nothing in progress.'),
    started.total > started.progress.length ? el('p', {class: 'lb-pad lb-more'}, el('span', {class: 'muted', 'data-continue-count': 'true'}, 'Showing ' + started.progress.length + ' of ' + started.total + ', latest first. '),
      el('button', {type: 'button', id: 'more-continue', class: 'lb-button', onclick: () => { state.cw += 20; refresh(); }}, 'Show more')) : null,
    el('h2', {class: 'lb-section'}, 'Viewing history'), el('p', {class: 'lb-pad'}, el('label', {for: 'show-hidden'}, toggle, ' Show hidden viewings'), el('span', {class: 'muted'}, ' · Showing ' + history.length + ' of ' + total + ', newest first.')),
    el('div', {class: 'lb-table'}, history.map(h => el('div', {class: 'lb-activity', 'data-history-id': h.history_id}, el('p', {class: 'muted'}, when(h.started_at)), el('p', {}, h.title_name + (h.season ? ' · S' + h.season + ' E' + h.number + ' ' + h.playable_name : ''), h.hidden ? chip('Hidden') : null),
      el('p', {class: 'muted'}, minutes(h.seconds_watched) + ' · ' + h.device_name),
      // The question names the episode and the time as well, since several viewings can have the same title.
      buttons(keyed(act(h.hidden ? 'Unhide' : 'Hide', 'history.hide', () => ({heading: (h.hidden ? 'Show' : 'Hide') + ' the viewing of “' + h.title_name + (h.season ? ' · S' + h.season + ' E' + h.number + ' ' + h.playable_name : '') + '” on ' + when(h.started_at) + '?', note: 'Progress is not changed.', submit: h.hidden ? 'Unhide' : 'Hide',
        build: () => ({name: 'history.hide', args: {id, history_id: h.history_id, hidden: !h.hidden}})})), h.history_id))))),
    history.length < total ? el('p', {class: 'lb-pad lb-more'}, el('button', {type: 'button', id: 'more-history', class: 'lb-button', onclick: () => { state.shown += 30; refresh(); }}, 'Show more')) : null);
}

async function showAccount() {
  const a = state.account.account, [{plans}, {charges}, {devices}] = await Promise.all([call('plans.list'), call('billing.history', {limit: 200}), call('devices.list')]);
  const current = plans.find(p => p.current), pending = a.pending, ended = Date.parse(state.account.now) >= Date.parse(a.paid_through);
  collection.replaceChildren();
  put(detail, el('div', {class: 'lb-sheet'}, el('h2', {'data-account-id': a.account_id}, 'Account', chip(label(a.status))), el('h3', {}, 'Membership'), line('Plan', current.name + ' · ' + money(current.price_cents) + ' a month'), line('Paid through', when(a.paid_through)),
      line('Profiles', a.profile_count + ' of ' + a.profile_limit), a.suspends_at ? line('Suspends at', when(a.suspends_at)) : null, a.ended_at ? line('Ended', when(a.ended_at)) : null,
      line('Pending change', !pending ? 'none' : pending.kind === 'cancel' ? 'cancellation at ' + when(pending.due_at) : 'downgrade to ' + plans.find(p => p.plan_id === pending.plan_id).name + ' at ' + when(pending.due_at)),
      line('Next charge', a.next_charge ? money(a.next_charge.amount_cents) + ' for the period from ' + when(a.next_charge.period_start) : 'none'),
      buttons(link('plans', {class: 'lb-button', 'data-view': 'plans'}, 'Change plan'), pending?.kind !== 'cancel' && !['suspended', 'cancelled'].includes(a.status) && act('Cancel plan', 'plan.cancel', () => ({heading: 'Cancel the plan?',
          note: ended ? 'The paid period ended on ' + when(a.paid_through) + ', so the account ends now. This cannot be undone.' : 'The account stays active until ' + when(a.paid_through) + '.', submit: 'Cancel plan', back: 'Keep plan', build: () => ({name: 'plan.cancel', args: {}})})),
        pending && a.status !== 'cancelled' && act('Undo pending change', 'plan.resume', () => ({heading: 'Keep your ' + current.name + ' plan?',
          note: (pending.kind === 'cancel' ? 'The cancellation on ' : 'The move to ' + plans.find(p => p.plan_id === pending.plan_id).name + ' on ') + when(pending.due_at) + ' will not happen.', submit: 'Keep ' + current.name, build: () => ({name: 'plan.resume', args: {}})})))),
    el('h2', {class: 'lb-section'}, 'Devices'), el('div', {class: 'lb-table'}, devices.map(d => el('div', {class: 'lb-activity', 'data-device-id': d.device_id}, el('p', {}, d.name, chip(label(d.status))), el('p', {class: 'muted'}, label(d.kind) + ' · last used ' + when(d.last_used_at)), el('p', {}),
      buttons(d.status === 'signed_in' && keyed(act('Sign out', 'devices.sign_out', () => ({heading: 'Sign “' + d.name + '” out?', submit: 'Sign out', build: () => ({name: 'devices.sign_out', args: {id: d.device_id}})})), d.device_id))))),
    el('h2', {class: 'lb-section'}, 'Billing History'), el('div', {class: 'lb-table'}, [...charges].reverse().slice(0, state.bills).map(c => el('p', {class: 'muted', 'data-charge-id': c.charge_id}, when(c.at) + ' · ' + money(c.amount_cents) + ' · ' + (c.result === 'paid' ? 'Paid' : 'Failed') + (c.reason ? ' (' + label(c.reason) + ')' : '') + ' · ' + (plans.find(p => p.plan_id === c.plan_id)?.name || c.plan_id) + ' plan'))),
    el('p', {class: 'lb-pad muted', 'data-bills': 'true'}, 'Showing ' + Math.min(state.bills, charges.length) + ' of ' + charges.length + ', newest first.'),
    charges.length > state.bills ? el('p', {class: 'lb-pad lb-more'}, el('button', {type: 'button', id: 'more-bills', class: 'lb-button', onclick: () => { state.bills += 12; refresh(); }}, 'Show more')) : null);
}

// The plans side by side, as where the original has a member choose one: a coloured head, the facts of the plan in rows, and what choosing it would do.
async function showPlans() {
  const a = state.account.account, {plans} = await call('plans.list'), current = plans.find(p => p.current), pending = a.pending, ended = Date.parse(state.account.now) >= Date.parse(a.paid_through);
  const row = (label, value) => el('div', {class: 'lb-plan-row'}, el('p', {class: 'muted'}, label), el('p', {}, value));
  collection.replaceChildren();
  put(detail, el('div', {class: 'lb-plans-head'}, el('p', {class: 'muted'}, link('account', {}, 'Plan and billing'), ' › Change plan'), el('h2', {'data-plans': 'true'}, 'Choose the plan that\u2019s right for you'),
      el('p', {class: 'body-text'}, 'Your plan: ' + current.name + ' · ' + money(current.price_cents) + ' a month · paid through ' + when(a.paid_through) + (a.ended_at ? '. The account ended on ' + when(a.ended_at) : '') + '. Pending change: ' +
        (!pending ? 'none' : pending.kind === 'cancel' ? 'cancellation at ' + when(pending.due_at) : 'downgrade to ' + plans.find(p => p.plan_id === pending.plan_id).name + ' at ' + when(pending.due_at)) + '.')),
    el('div', {class: 'lb-plans'}, plans.map(p => el('div', {class: 'lb-plan' + (p.current ? ' current' : ''), 'data-plan-id': p.plan_id}, el('div', {class: 'lb-plan-head'}, el('h3', {}, p.name, p.current ? chip('Current') : null), el('p', {}, p.quality)),
      row('Monthly price', money(p.price_cents)), row('Video quality', p.quality), row('Profiles', 'Up to ' + p.max_profiles), row('Compared with your plan', p.move === 'none' ? 'This is your plan' : p.move === 'upgrade' ? 'An upgrade' : 'A downgrade'),
      row('If you choose it', p.can_move_now ? (p.move === 'none' ? 'The pending change is cleared' : (p.move === 'upgrade' ? 'Takes effect at once, ' : 'Takes effect ') + when(p.takes_effect)) : p.current && !pending ? 'You are on this plan' : p.current ? 'Not possible now: ' + p.blockers.filter(b => b !== 'same_plan').map(blocker).join('; ') : 'Not possible now'),
      buttons(p.can_move_now && !(p.current && !pending) && act(p.current ? 'Keep ' + p.name : 'Move to ' + p.name, 'plan.change', () => ({heading: p.current ? 'Keep ' + p.name + '?' : 'Move to ' + p.name + '?', note: p.current ? 'The pending change is cleared and the plan stays as it is.' : p.move === 'downgrade' ? (Date.parse(p.takes_effect) > Date.parse(state.account.now) ? p.name + ' starts on ' + when(p.takes_effect) + ', when the paid period ends. From then it costs ' + money(p.price_cents) + ' a month. Until then you keep ' + current.name + '.'
            : 'The paid period has ended, so ' + p.name + ' starts at once. The next charge is ' + money(p.price_cents) + ' a month.')
          : p.move === 'upgrade' ? p.name + ' starts at once, ' + when(p.takes_effect) + '. ' + (ended ? 'The paid period ended on ' + when(a.paid_through) + ', so the unpaid period from then is charged at ' + money(p.price_cents) + ' a month.' : 'Its price, ' + money(p.price_cents) + ' a month, is charged from the next period, starting ' + when(a.next_charge?.period_start ?? a.paid_through) + '.') : null, submit: p.current ? 'Keep ' + p.name : 'Confirm',
        build: () => ({name: 'plan.change', args: {id: p.plan_id}})}), true),
        !p.can_move_now && !p.current && has('plan.change') ? el('button', {type: 'button', class: 'primary', disabled: '', 'data-blocked': p.plan_id, 'aria-describedby': 'why-' + p.plan_id}, 'Move to ' + p.name) : null),
      !p.can_move_now && !p.current ? el('p', {class: 'muted lb-why', id: 'why-' + p.plan_id}, 'Not possible now: ' + p.blockers.map(blocker).join('; ') + '.') : null))),
    el('p', {class: 'muted lb-pad'}, ended ? 'The paid period ended on ' + when(a.paid_through) + '. An upgrade starts at once and is charged for the unpaid period. A downgrade takes effect at once, and a cancellation ends the account at once; neither can be undone.'
      : 'An upgrade is charged from the next period. A downgrade or a cancellation waits for the end of the paid period, and can be undone until then on the Plan and billing page.'));
}

async function showNotifications() {
  // The newest notices first, as many as asked for; Show more adds older ones.
  const {total} = await call('notifications.list', {limit: 1}), from = Math.max(0, total - state.notes), notifications = [];
  for (let offset = from; offset < total; offset += 200) notifications.push(...(await call('notifications.list', {offset, limit: Math.min(200, total - offset)})).notifications);
  const names = new Map((await call('profiles.list')).profiles.map(p => [p.profile_id, p.name]));
  // A notice about a title shows that title's picture beside it (an episode's own still for a new episode), as on the original.
  const titles = new Map((await call('catalog.search', {limit: 100})).titles.map(t => [t.title_id, t]));
  collection.replaceChildren();
  put(detail, el('h2', {class: 'lb-section'}, 'Notifications'), notifications.length ? el('div', {class: 'lb-table'}, [...notifications].reverse().map(n => { const t = n.title_id && titles.get(n.title_id);
    return el('article', {class: 'lb-note' + (t ? ' lb-note-pic' : '')}, t ? link('title/' + t.title_id, {class: 'lb-note-still'}, art(t, 160, 90, {label: false, id: n.playable_id})) : null,
      el('div', {}, el('p', {'data-notification-id': n.notification_id}, n.text), el('p', {class: 'muted'}, (NOTICES[n.kind] || label(n.kind)) + (n.profile_id && names.has(n.profile_id) ? ' · For ' + names.get(n.profile_id) : '') + ' · ' + when(n.at)))); })) : el('p', {class: 'empty'}, 'No notifications.'),
    notifications.length ? el('p', {class: 'lb-pad muted', 'data-notes': 'true'}, 'Showing ' + notifications.length + ' of ' + total + ', newest first.') : null,
    from > 0 ? el('p', {class: 'lb-pad lb-more'}, el('button', {type: 'button', id: 'more-notes', class: 'lb-button', onclick: () => { state.notes += 30; refresh(); }}, 'Show more')) : null);
}
// A Wikidata basis is written in plain words, with the link on the word Wikidata.
const basis = text => { const m = /^Wikidata records its copyright status as public domain \((https:\/\/www\.wikidata\.org\/wiki\/Q\d+), P\d+\)\.$/.exec(text);
  return m ? [el('a', {href: m[1], rel: 'noreferrer', target: '_blank'}, 'Wikidata'), ' lists it as public domain.'] : [text]; };
// Where every picture and every fact of the catalog comes from, and under which license it is shown.
let credits = null;
async function showCredits() {
  collection.replaceChildren();
  if (!credits) { const r = await fetch('/credits.json'); if (!r.ok) throw Error('The credits could not be read.'); credits = await r.json(); }
  const groups = new Map(); for (const p of credits.pictures) groups.set(p.title, [...(groups.get(p.title) || []), p]);
  put(detail, el('div', {class: 'lb-sheet'}, el('h2', {'data-credits': 'true'}, 'Credits and licenses'),
      el('p', {class: 'body-text'}, 'The Lanternbox catalog is made of real films that are in the public domain in the United States or that their makers released under a Creative Commons license. Collected ' + when(credits.retrieved.from + 'T12:00:00Z').replace(/,? \d{1,2}:\d{2}.*$/, '') + '.'),
      el('h3', {}, 'Sources'), credits.sources.map(x => el('p', {class: 'lb-credit'}, el('a', {href: x.url, rel: 'noreferrer', target: '_blank'}, x.name), ' · ', x.license_url ? el('a', {href: x.license_url, rel: 'noreferrer', target: '_blank'}, x.license) : x.license)),
      el('p', {class: 'muted'}, 'Names, years, directors, cast, genres and running times: Wikidata. Synopses: the opening sentences of the English Wikipedia article, by its contributors. Pictures: one frame of each film, from its copy at the Internet Archive.')),
    el('h2', {class: 'lb-section'}, 'Pictures'), el('div', {class: 'lb-credits'}, [...groups].map(([title, list]) => el('article', {class: 'lb-credit-row', 'data-credit-title': title}, el('span', {class: 'lb-credit-pic'}, el('img', {src: '/pics/' + list[0].file, alt: '', loading: 'lazy'})),
      el('div', {}, el('h3', {}, title), el('p', {}, list[0].rights.status, list[0].rights.credit ? ' · ' + list[0].rights.credit : ''), el('p', {class: 'muted'}, ...basis(list[0].rights.basis)),
        el('p', {class: 'muted'}, list.length + (list.length === 1 ? ' picture: ' : ' pictures: '), list.flatMap((p, n) => [n ? ', ' : '', el('a', {href: p.source, rel: 'noreferrer', target: '_blank'}, p.part || 'the film')])))))));
}
// The address decides the page. An unknown or empty address opens Home.
// The address decides the page. An empty address is Home. An address that names no page, a title page without a title,
// or one that cannot be decoded gives the not-found page. An unknown filter value is dropped and the address corrected.
const KINDS = ['film', 'series'], AVAILABILITY = ['available', 'leaving_soon', 'upcoming', 'expired'];
function readAddress() {
  const [path, search = ''] = location.hash.replace(/^#\/?/, '').split('?'); let view, a;
  try { [view, a] = path.split('/').map(decodeURIComponent); } catch { state.view = 'missing'; return; }
  if (!view) { view = 'browse'; window.history.replaceState(null, '', location.pathname + '#/browse'); }
  state.view = ['browse', 'title', 'profiles', 'account', 'plans', 'notifications', 'credits'].includes(view) && (view !== 'title' || a) ? view : 'missing';
  if (state.view === 'title') state.title = a;
  else if (state.view === 'browse') { const query = new URLSearchParams(search), kind = query.get('kind') || '', availability = query.get('availability') || '', q = query.get('q') || '';
    state.title = null; state.query = q.slice(0, 200); state.kind = KINDS.includes(kind) ? kind : ''; state.availability = AVAILABILITY.includes(availability) ? availability : '';
    if (state.kind !== kind || state.availability !== availability || state.query !== q) window.history.replaceState(null, '', location.pathname + '#/' + browsePath()); }
  if (state.view === 'profiles' && a) state.profile = a;
}
function showMissing() { collection.replaceChildren(); put(detail, el('div', {class: 'empty', id: 'not-found'}, el('h2', {}, 'This page does not exist'), el('p', {}, 'The address names no page of Lanternbox.'), el('p', {}, link('browse', {class: 'lb-button primary'}, 'Go to Home')))); }
async function refresh() {
  // A page opened anew starts at its top; any other drawing keeps the place, or returns to where Back left it.
  const top = state.top, place = state.place ?? (top ? null : placeNow()), focused = describe(document.activeElement); state.top = false; state.place = null;
  try {
    say('Loading…'); readAddress();
    state.tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    state.account = await call('account.get');
    state.account.plan_name = (await call('plans.list')).plans.find(p => p.current)?.name;
    const profiles = (await call('profiles.list')).profiles, a = state.account.account;
    assignFaces(profiles);
    if (state.as && !profiles.some(p => p.profile_id === state.as)) state.as = null;
    if (state.as === null && kept('lb-as') === null) state.as = a.owner_profile_id;
    keep('lb-as', state.as ?? '');
    const shown = state.view === 'title' ? 'browse' : state.view === 'plans' ? 'account' : state.view, viewer = profiles.find(p => p.profile_id === state.as);
    const shownProfile = profiles.some(p => p.profile_id === state.profile) ? state.profile : null;
    nav.replaceChildren(...VIEWS.map(([id, label]) => link(id === 'browse' ? browsePath({q: '', kind: '', availability: ''}) : id === 'profiles' && shownProfile ? 'profiles/' + shownProfile : id, {'data-view': id, 'aria-current': id === shown ? 'page' : false, 'aria-label': id === 'notifications' ? label : null, class: id === 'notifications' ? 'lb-bell' : ''}, id === 'notifications' ? icon('bell') : label)));
    const search = el('input', {name: 'query', type: 'search', maxlength: '200', value: state.draft ?? state.query, oninput: e => { state.draft = e.target.value; }, placeholder: 'Titles, genres, words', 'aria-label': 'Search the catalog'});
    put(tools, el('form', {class: 'lb-search', role: 'search', onsubmit: e => { e.preventDefault(); state.draft = null; go(browsePath({q: search.value.trim().slice(0, 200)})); }}, icon('search', 18), search),
      el('button', {type: 'button', id: 'refresh', class: 'lb-plain', 'aria-label': 'Refresh', title: 'Refresh', onclick: refresh}, icon('refresh')),
      el('label', {class: 'lb-as'}, viewer ? face(viewer) : el('span', {class: 'lb-face none', 'aria-hidden': 'true'}), el('span', {class: 'lb-hide'}, 'Viewing as'),
        el('select', {name: 'viewing-as', onchange: e => { state.as = e.target.value || null; keep('lb-as', e.target.value); refresh(); }}, [['', 'Nobody (whole catalog)'], ...profiles.map(p => [p.profile_id, p.name + ' · up to ' + rated(p.maturity_ceiling)])].map(([v, label]) => el('option', {value: v, selected: v === (state.as ?? '')}, label)))));
    tabs.hidden = true; tabs.replaceChildren();
    document.body.dataset.view = state.view;
    if (!['browse', 'title', 'profiles'].includes(state.view)) collection.replaceChildren();
    await ({missing: showMissing, browse: () => showBrowse(profiles), title: () => showTitle(profiles), profiles: () => showProfiles(profiles), account: showAccount, plans: showPlans, notifications: showNotifications, credits: showCredits})[state.view]();
    document.title = (state.view === 'title' ? detail.querySelector('[data-title-id]')?.firstChild?.textContent ?? 'Not found' : state.view === 'plans' ? 'Change plan' : state.view === 'missing' ? 'Not found' : (VIEWS.find(v => v[0] === state.view) || [0, 'Credits'])[1]) + ' · Lanternbox';
    document.getElementById('foot-profiles')?.setAttribute('href', '#/profiles' + (shownProfile ? '/' + shownProfile : ''));
    say(base()); if (notice.dataset.error) notice.hidden = true;
    if (top) scrollTo({top: 0, behavior: 'instant'}); else if (place) putPlace(place);
    // On a phone, where the tiles fill the screen, a profile chosen from them is brought into view.
    const reveal = state.reveal && state.view === 'profiles' && matchMedia('(max-width: 860px)').matches; state.reveal = false;
    if (reveal && detail.getBoundingClientRect().top > innerHeight * 0.4) detail.scrollIntoView({block: 'start', behavior: 'instant'});
    // The keyboard stays on the control it was on (Show more, Refresh, the search box, a filter); on a page opened anew it goes to the page's heading.
    const same = findAgain(focused);
    if (same && (!top || focused.name)) same.focus({preventScroll: true}); else if ((top || focused) && !dialog.open) heading()?.focus({preventScroll: true});
    state.where = location.hash; moved();
  } catch (e) { say(e.message, true); tell(e.message, true, refresh); }
}
document.title = 'Lanternbox'; document.body.dataset.app = APP;
document.querySelector('#app').replaceChildren(el('div', {class: 'lb-shell'},
  el('header', {class: 'lb-top'}, link('browse', {class: 'lb-brand'}, el('h1', {}, 'LANTERNBOX')), nav, tools), tabs,
  el('main', {class: 'lb-main'}, detail, collection), notice, el('footer', {class: 'lb-foot'}, status, el('p', {class: 'lb-foot-links'}, link('credits', {'data-view': 'credits'}, 'Credits and licenses'), ' · ', link('account', {}, 'Account'), ' · ', link('profiles', {id: 'foot-profiles'}, 'Manage profiles')))), dialog);
try { history.scrollRestoration = 'manual'; } catch { /* the page places itself */ }
addEventListener('hashchange', () => {
  if (state.where) places.set(state.where, placeNow());
  const back = state.fresh ? null : places.get(location.hash) ?? null; state.fresh = false; state.draft = null;
  state.shown = back?.shown ?? 30; state.bills = back?.bills ?? 12; state.notes = back?.notes ?? 30; state.cw = back?.cw ?? 20; state.place = back; state.top = !back; refresh();
});
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + '#/browse'); ({csrf: state.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: state.csrf} = await request('/session'));
    try { const r = await fetch('/pics/index.json'); if (r.ok) pictures = new Set(await r.json()); } catch { /* the page still works without pictures */ }
    await refresh();
  } catch (e) { say(e.message, true); }
})();
