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
const state = {csrf: '', tools: new Set(), view: 'browse', as: kept('lb-as'), title: null, profile: null, query: '', kind: '', availability: '', hidden: false, account: null};
const go = path => { say('Loading…'); if (location.hash === '#/' + path) refresh(); else location.hash = '#/' + path; };
const link = (path, attributes, ...children) => el('a', {href: '#/' + path, onclick: event => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); go(path); }, ...attributes}, ...children);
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
const NOTICES = {'episode.released': 'New episode', 'title.leaving': 'Leaving soon', 'title.added': 'New title', 'payment.failed': 'Payment failed', 'payment.recovered': 'Payment received', 'device.new': 'New device', 'account.suspended': 'Account suspended', 'plan.changed': 'Plan changed'};
const BLOCKERS = {account_inactive: 'the account is not active', pending_cancellation: 'a cancellation is pending', same_plan: 'this is the current plan'};
const blocker = text => BLOCKERS[text] || text.replace(/^too_many_profiles: (\d+) profiles, (\d+) allowed$/, 'the account has $1 profiles and this plan allows $2');
const GENRES = {family: 'Family Night', drama: 'Dramas', thriller: 'Suspenseful Thrillers', romance: 'Romance', mystery: 'Mysteries', documentary: 'Documentaries', animation: 'Animation', comedy: 'Comedies', 'science fiction': 'Science Fiction', adventure: 'Adventure'};

// Pictures are drawn by the page, not loaded: every title has a poster and every episode a still, made as inline SVG
// from the title's own name, kind and genre, so two titles never share one. A profile has a face tile in its own colour.
const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag, attributes = {}, ...children) => { const node = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v); node.append(...children); return node; };
const hash = text => { let h = 2166136261; for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return h; };
const HUES = {family: 38, drama: 212, thriller: 352, romance: 328, mystery: 262, documentary: 158, animation: 186, comedy: 48, 'science fiction': 232, adventure: 24};
let drawn = 0;
// A poster: a two-colour field in the genre's hue, a few shapes placed from the title's own name, and the name set large.
function art(title, width, height, {label = true, seed = ''} = {}) {
  const h = hash(title.title_id + seed), base = (HUES[title.genres?.[0]] ?? 200) + (h % 36) - 18, id = 'lb-art-' + (++drawn), unit = Math.min(width, height);
  const node = svg('svg', {viewBox: '0 0 ' + width + ' ' + height, width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid slice', class: 'lb-art', role: 'img', 'aria-label': 'Poster for ' + title.name},
    svg('defs', {}, svg('linearGradient', {id, x1: '0', y1: '0', x2: (h % 2 ? '1' : '0.3'), y2: '1'}, svg('stop', {offset: '0', 'stop-color': 'hsl(' + base + ' 62% ' + (26 + h % 14) + '%)'}), svg('stop', {offset: '1', 'stop-color': 'hsl(' + (base + 40 + (h >>> 4) % 50) + ' 55% 9%)'}))),
    svg('rect', {width, height, fill: 'url(#' + id + ')'}));
  for (let n = 0; n < 5; n++) {
    const k = hash(title.title_id + seed + n), x = (k % 1000) / 1000 * width, y = ((k >>> 8) % 1000) / 1000 * height * 0.72, r = unit * (0.08 + ((k >>> 4) % 100) / 380), fill = 'hsl(' + (base + (k % 90) - 30) + ' 70% ' + (38 + k % 30) + '% / ' + (0.16 + (k % 5) / 22) + ')';
    const shape = k % 3 === 0 ? svg('circle', {cx: x, cy: y, r, fill}) : k % 3 === 1 ? svg('rect', {x: x - r, y: y - r * 0.5, width: r * 2.4, height: r * 0.9, fill, transform: 'rotate(' + (k % 60 - 30) + ' ' + x + ' ' + y + ')'}) : svg('path', {d: 'M' + x + ' ' + (y - r) + 'L' + (x + r) + ' ' + (y + r) + 'L' + (x - r) + ' ' + (y + r) + 'Z', fill});
    shape.setAttribute('class', 'lb-shape-' + n); node.append(shape);
  }
  if (label) {
    // The name is broken into lines of at most twelve letters and set from the lower edge up.
    const lines = []; for (const word of title.name.split(/\s+/)) { if (lines.length && (lines.at(-1) + ' ' + word).length <= 12) lines[lines.length - 1] += ' ' + word; else lines.push(word); }
    const size = Math.min(width / 9.6, height / 9), shown = lines.slice(0, 4), text = svg('text', {x: width * 0.08, y: height * 0.92 - (shown.length - 1) * size * 1.08, fill: '#fff', 'font-size': size, 'font-weight': '800', 'font-family': 'Arial Narrow, Arial, sans-serif', 'letter-spacing': '0.5'});
    shown.forEach((t, n) => text.append(svg('tspan', {x: width * 0.08, dy: n ? size * 1.08 : 0}, t.toUpperCase())));
    node.append(svg('rect', {y: height * 0.55, width, height: height * 0.45, fill: 'rgb(0 0 0 / 0.38)'}), text);
  }
  return node;
}
const TILES = ['#c8553d', '#2d7dd2', '#3a9d6e', '#b5651d', '#7b5ea7', '#c2478e', '#3f8f9b', '#8a7f2e'];
const face = profile => svg('svg', {viewBox: '0 0 100 100', class: 'lb-face', role: 'img', 'aria-label': 'Picture of the profile'}, svg('rect', {width: 100, height: 100, rx: 8, fill: TILES[hash(profile.profile_id) % TILES.length]}),
  svg('circle', {cx: 34, cy: 42, r: 5, fill: '#fff'}), svg('circle', {cx: 66, cy: 42, r: 5, fill: '#fff'}), svg('path', {d: profile.kind === 'kids' ? 'M30 62 Q50 84 70 62' : 'M30 64 Q50 76 70 64', stroke: '#fff', 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round'}));
const ICONS = {search: ['M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z', 'M15.5 15.5L21 21'], bell: ['M6 17V11a6 6 0 0 1 12 0v6l2 2H4z', 'M10 21h4'], refresh: ['M20 12a8 8 0 1 1-2.5-5.8', 'M20 4v5h-5'], right: ['M9 5l7 7-7 7'], left: ['M15 5l-7 7 7 7'], plus: ['M12 5v14', 'M5 12h14']};
const icon = (name, size = 22) => svg('svg', {viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: 'lb-icon'}, ...ICONS[name].map(d => svg('path', {d})));

const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'Lanternbox navigation'}), tools = el('div', {class: 'lb-tools'}), tabs = el('nav', {class: 'lb-tabs', 'aria-label': 'On this page', hidden: true});
const collection = el('section', {class: 'collection', 'aria-label': 'Records'}), detail = el('section', {class: 'detail', 'aria-label': 'Selected record'});
const dialog = el('dialog', {'aria-label': 'Business operation'});
const say = (text, error = false) => { status.textContent = text; if (error) status.dataset.error = 'true'; else delete status.dataset.error; };
const has = name => state.tools.has(APP + '.' + name);

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json(); if (!r.ok) throw Error(out.error || 'Request failed'); return out;
}
const MESSAGES = {stale_version: 'This changed since the form opened. Nothing was saved. Close the form, refresh and try again.', permission_denied: 'This operation is not allowed for the current account and policy.'};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name: APP + '.' + name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status});
  return r;
}

// One dialog serves every write. The version is the one observed when the form opened; an unchanged
// retry (for example after a lost response) reuses its request ID, so it cannot repeat a committed effect.
async function openForm({heading, note, fields = [], submit = 'Save', build}) {
  const version = (await call('account.get')).version, error = el('p', {role: 'alert', class: 'form-error'}), inputs = new Map();
  const rows = fields.map(f => {
    const input = f.type === 'select' ? el('select', {name: f.name}, f.options.map(([value, label]) => el('option', {value, selected: value === f.value}, label)))
      : el('input', {name: f.name, type: f.type === 'number' ? 'number' : 'text', value: f.value ?? '', placeholder: f.placeholder || ''});
    inputs.set(f.name, input);
    return el('label', {class: 'field'}, el('span', {}, f.label), input);
  });
  const save = el('button', {type: 'submit', class: 'primary'}, submit), cancel = el('button', {type: 'button', onclick: () => dialog.close()}, 'Cancel');
  let sent = null;
  const form = el('form', {onsubmit: async event => {
    event.preventDefault(); error.textContent = ''; save.disabled = true;
    try {
      const values = Object.fromEntries([...inputs].map(([name, input]) => [name, input.value]));
      const {name, args} = build(values), key = JSON.stringify([name, args]);
      if (!sent || sent.key !== key) sent = {key, request_id: 'web-' + crypto.randomUUID()};
      await call(name, {...args, expected_version: version, request_id: sent.request_id});
      dialog.close(); await refresh(); say('Saved.');
    } catch (e) { error.textContent = e.message + (e.code ? ' [' + e.code + ']' : ''); }
    finally { save.disabled = false; }
  }}, el('h2', {}, heading), note ? el('p', {class: 'muted'}, note) : null, el('div', {class: 'fields'}, rows), error, el('div', {class: 'form-actions'}, cancel, save));
  dialog.replaceChildren(form); dialog.showModal();
}
const act = (label, tool, options, primary = false) => has(tool) ? el('button', {type: 'button', class: primary ? 'primary' : '', 'data-action': tool, onclick: () => openForm(options()).catch(e => say(e.message, true))}, label) : null;
const line = (label, value) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, value));
const chip = text => el('span', {class: 'tag'}, text);
const put = (node, ...children) => node.replaceChildren(...children.flat(Infinity).filter(Boolean));
const buttons = (...nodes) => el('div', {class: 'actions lb-actions'}, nodes.filter(Boolean));
const yesNo = [['true', 'On'], ['false', 'Off']];
const RATINGS = ['all', '7+', '13+', '16+', '18+'].map(r => [r, r]);
const progressText = (p, runtime) => !p ? 'not started' : p.completed ? 'watched' + (p.set_by === 'agent' ? ' (marked by hand)' : '') : p.position_seconds === 0 ? 'back at the start' + (p.set_by === 'agent' ? ' (set by hand)' : '')
  : 'at ' + clock(p.position_seconds) + ' of ' + minutes(runtime) + (p.set_by === 'agent' ? ' (set by hand)' : '');

// Buttons for one playable (a film or an episode) as one profile.
function playableButtons(profile, playable, name, p) {
  const target = {id: profile.profile_id, playable_id: playable};
  return buttons(
    !(p && p.completed) && act('Mark watched', 'progress.set', () => ({heading: 'Mark “' + name + '” as watched for ' + profile.name + '?', note: 'This is recorded as marked by hand; it adds no viewing to the history.', submit: 'Mark watched',
      build: () => ({name: 'progress.set', args: {...target, patch: {completed: true}}})})),
    act('Set position', 'progress.set', () => ({heading: 'Position in “' + name + '” for ' + profile.name, note: 'Minutes and seconds from the start.', fields: [{name: 'position', label: 'Position (minutes:seconds)', value: clock(p ? p.position_seconds : 0), placeholder: '12:30'}],
      build: v => ({name: 'progress.set', args: {...target, patch: {position_seconds: seconds(v.position)}}})})),
    p && (p.completed || p.position_seconds > 0) && act('Back to start', 'progress.set', () => ({heading: 'Put “' + name + '” back to the start for ' + profile.name + '?', submit: 'Back to start',
      build: () => ({name: 'progress.set', args: {...target, patch: {position_seconds: 0}}})})));
}

// A poster card of the catalog: the picture, the name, and kind, rating and availability under it.
const poster = (t, current) => link('title/' + t.title_id, {class: 'record lb-card', 'data-record-id': t.title_id, 'aria-current': current ? 'true' : false}, el('span', {class: 'lb-poster'}, art(t, 196, 258),
  t.availability === 'leaving_soon' ? el('span', {class: 'lb-flag'}, 'Leaving Soon') : t.availability === 'upcoming' ? el('span', {class: 'lb-flag soon'}, 'Coming Soon') : t.availability === 'expired' ? el('span', {class: 'lb-flag gone'}, 'No longer available') : null),
  el('span', {class: 'record-title'}, t.name), el('span', {class: 'record-subtitle'}, [t.kind, t.maturity, t.availability.replace('_', ' ')].join(' · ')));
// One rail: a heading and a strip of cards that the two arrows move. The catalog's rails hold posters; a season's rail holds its episodes.
function rail(name, cards, kind = '') {
  const strip = el('div', {class: 'lb-strip'}, cards);
  const move = by => strip.scrollBy({left: by * 820, behavior: 'smooth'});
  return el('section', {class: 'lb-rail ' + kind}, el('h2', {}, name), el('div', {class: 'lb-strip-frame'}, strip,
    cards.length > (kind ? 2 : 4) ? el('button', {type: 'button', class: 'lb-arrow left', 'aria-label': 'Earlier in ' + name, onclick: () => move(-1)}, icon('left')) : null,
    cards.length > (kind ? 2 : 4) ? el('button', {type: 'button', class: 'lb-arrow', 'aria-label': 'More in ' + name, onclick: () => move(1)}, icon('right')) : null));
}
async function catalog(profiles) {
  const viewer = profiles.find(p => p.profile_id === state.as) || null;
  const {titles, total} = await call('catalog.search', {limit: 100, ...(viewer ? {id: viewer.profile_id} : {}), ...(state.query ? {query: state.query} : {}), ...(state.kind ? {kind: state.kind} : {}), ...(state.availability ? {availability: state.availability} : {})});
  const select = (name, value, options, key) => el('select', {name, 'aria-label': name, onchange: e => go(browsePath({[key]: e.target.value}))}, options.map(([v, label]) => el('option', {value: v, selected: v === value}, label)));
  // Each title is in one rail, the one of its first genre, so the catalog reads as rows and no title repeats.
  const groups = new Map(); for (const t of titles) { const g = t.genres[0]; groups.set(g, [...(groups.get(g) || []), t]); }
  put(collection, el('div', {class: 'collection-head'}, el('h2', {class: 'section-title', id: 'more'}, state.view === 'title' ? 'More to Watch' : state.query ? 'Results for “' + state.query + '”' : 'Catalog'), el('span', {class: 'collection-count'}, String(total)),
      select('kind', state.kind, [['', 'Films and series'], ['film', 'Films'], ['series', 'Series']], 'kind'),
      select('availability', state.availability, [['', 'Any availability'], ['available', 'Available'], ['leaving_soon', 'Leaving soon'], ['upcoming', 'Upcoming'], ['expired', 'Expired']], 'availability')),
    [...groups].sort((x, y) => y[1].length - x[1].length).map(([genre, list]) => rail(GENRES[genre] || genre, list.map(t => poster(t, t.title_id === state.title)))));
  return {titles, viewer};
}
// The billboard: one title large, with its picture across the page.
const billboard = (t, ...children) => el('div', {class: 'lb-hero'}, art(t, 1184, 560, {label: false, seed: 'wide'}), el('div', {class: 'lb-hero-text'}, ...children));

async function showBrowse(profiles) {
  const {titles, viewer} = await catalog(profiles);
  if (!titles.length) return put(detail, el('p', {class: 'empty'}, 'No titles match.'));
  const t = titles[0];
  put(detail, billboard(t, el('p', {class: 'lb-kicker'}, viewer ? 'For ' + viewer.name : 'The whole catalog'), el('h2', {'data-title-id': t.title_id}, t.name),
    el('p', {class: 'body-text'}, [t.kind === 'film' ? 'Film' : 'Series', t.maturity, GENRES[t.genres[0]] || t.genres[0]].join(' · ')), link('title/' + t.title_id, {class: 'lb-button primary'}, 'More info')));
}

async function showTitle(profiles) {
  const {titles, viewer} = await catalog(profiles);
  let t; try { t = (await call('titles.get', {title_id: state.title, ...(viewer ? {id: viewer.profile_id} : {})})).title; }
  catch (e) { return put(detail, el('p', {class: 'empty'}, e.code === 'not_found' || e.code === 'not_available' ? 'This title is not in the catalog for ' + (viewer ? viewer.name : 'this account') + '.' : e.message)); }
  const listed = viewer ? (await call('watchlist.list', {id: viewer.profile_id})).watchlist.some(w => w.title_id === t.title_id) : false;
  put(tabs, el('a', {href: '#overview', onclick: e => { e.preventDefault(); document.getElementById('overview').scrollIntoView({behavior: 'smooth'}); }}, 'Overview'),
    t.kind === 'series' ? el('a', {href: '#episodes', onclick: e => { e.preventDefault(); document.getElementById('episodes').scrollIntoView({behavior: 'smooth'}); }}, 'Episodes') : null,
    el('a', {href: '#more', onclick: e => { e.preventDefault(); document.getElementById('more').scrollIntoView({behavior: 'smooth'}); }}, 'More to Watch'));
  tabs.hidden = false;
  put(detail, billboard(t, el('p', {class: 'lb-kicker'}, 'Lanternbox ' + (t.kind === 'film' ? 'film' : 'series')), el('h2', {'data-title-id': t.title_id}, t.name, chip(t.kind), chip(t.maturity), chip(t.availability.replace('_', ' '))),
      viewer ? buttons(!listed && act('Add to watchlist', 'watchlist.add', () => ({heading: 'Add “' + t.name + '” to ' + viewer.name + '’s watchlist?', submit: 'Add', build: () => ({name: 'watchlist.add', args: {id: viewer.profile_id, title_id: t.title_id}})}), true),
        listed && act('Remove from watchlist', 'watchlist.remove', () => ({heading: 'Remove “' + t.name + '” from ' + viewer.name + '’s watchlist?', submit: 'Remove', build: () => ({name: 'watchlist.remove', args: {id: viewer.profile_id, title_id: t.title_id}})}))) : null,
      viewer && t.kind === 'film' ? playableButtons(viewer, t.title_id, t.name, t.progress) : null),
    el('div', {class: 'lb-about', id: 'overview'}, el('div', {}, el('h3', {}, t.name), el('p', {class: 'lb-meta'}, [new Date(t.available_from).getFullYear(), t.kind === 'film' ? minutes(t.runtime_seconds) : t.season_count + (t.season_count === 1 ? ' Season' : ' Seasons'), t.maturity, GENRES[t.genres[0]] || t.genres[0]].join(' • ')),
        t.synopsis ? el('p', {class: 'body-text'}, t.synopsis) : null),
      el('div', {}, line('Genres', t.genres.join(', ')), line('Available from', when(t.available_from)), line('Leaves', t.available_until ? when(t.available_until) : 'no end date'),
        t.kind === 'film' ? line('Runtime', minutes(t.runtime_seconds)) : line('Episodes', t.episode_count + ' in ' + t.season_count + (t.season_count === 1 ? ' season' : ' seasons')),
        viewer ? line('Viewing as', viewer.name) : el('p', {class: 'muted'}, 'Choose a profile under “Viewing as” to see progress and to change a list.'),
        viewer && t.kind === 'series' ? line('Next up', t.next_up ? 'Season ' + t.next_up.season + ', episode ' + t.next_up.number + ' · ' + t.next_up.name : 'nothing new to watch') : null,
        viewer && t.kind === 'film' ? line('Progress', progressText(t.progress, t.runtime_seconds)) : null)),
    t.kind === 'series' ? el('h2', {class: 'lb-section', id: 'episodes'}, 'Episodes') : null,
    t.kind === 'series' ? el('div', {class: 'lb-seasons'}, t.seasons.map(s => rail('Season ' + s.number, s.episodes.map(e => el('article', {class: 'lb-episode'}, el('span', {class: 'lb-still'}, art({...t, title_id: e.playable_id}, 327, 184, {label: false}), el('span', {class: 'lb-runtime'}, minutes(e.runtime_seconds))),
      el('h3', {'data-playable-id': e.playable_id}, e.number + '. ' + e.name, e.released ? null : chip('not released')),
      el('p', {class: 'muted'}, [minutes(e.runtime_seconds), (e.released ? 'released ' : 'due ') + when(e.released_at), viewer ? progressText(e.progress, e.runtime_seconds) : null].filter(Boolean).join(' · ')),
      viewer ? playableButtons(viewer, e.playable_id, e.name, e.progress) : null)), 'lb-episodes'))) : null);
}

async function showProfiles(profiles) {
  if (!profiles.some(p => p.profile_id === state.profile)) state.profile = profiles[0]?.profile_id ?? null;
  const settings = (p = {}) => [{name: 'name', label: 'Name', value: p.name}, {name: 'ceiling', label: 'Maturity ceiling', type: 'select', value: p.maturity_ceiling || '18+', options: RATINGS},
    {name: 'autoplay', label: 'Autoplay', type: 'select', value: String(p.autoplay ?? true), options: yesNo}, {name: 'episodes', label: 'Notices of new episodes', type: 'select', value: String(p.notify_new_episodes ?? true), options: yesNo},
    {name: 'leaving', label: 'Notices of titles leaving', type: 'select', value: String(p.notify_leaving ?? true), options: yesNo}];
  const values = v => ({name: v.name.trim(), maturity_ceiling: v.ceiling, autoplay: v.autoplay === 'true', notify_new_episodes: v.episodes === 'true', notify_leaving: v.leaving === 'true'});
  const create = act('New profile', 'profiles.create', () => ({heading: 'New profile', note: 'A kids profile cannot go above 7+.',
    fields: [{name: 'kind', label: 'Kind', type: 'select', value: 'adult', options: [['adult', 'Adult'], ['kids', 'Kids']]}, ...settings({maturity_ceiling: '7+'})], submit: 'Create',
    build: v => ({name: 'profiles.create', args: {profile: {kind: v.kind, ...values(v)}}})}));
  if (create) { create.classList.add('lb-who', 'lb-add'); create.prepend(el('span', {class: 'lb-plus', 'aria-hidden': 'true'}, icon('plus', 44))); }
  put(collection, el('div', {class: 'collection-head lb-center'}, el('h2', {class: 'section-title'}, 'Manage Profiles'), el('span', {class: 'collection-count'}, profiles.length + ' of ' + state.account.account.profile_limit)),
    el('div', {class: 'records lb-whos'}, profiles.map(p => link('profiles/' + p.profile_id, {class: 'record lb-who', 'data-record-id': p.profile_id, 'aria-current': p.profile_id === state.profile ? 'true' : false}, face(p), el('span', {class: 'record-title'}, p.name),
      el('span', {class: 'record-subtitle'}, [p.kind, 'up to ' + p.maturity_ceiling, p.is_owner ? 'account holder' : null].filter(Boolean).join(' · ')))), create));
  if (!state.profile) return put(detail, el('p', {class: 'empty'}, 'No profiles.'));
  const id = state.profile, {profile: p, counts} = await call('profiles.get', {id});
  const [{watchlist}, started, {history, total}] = await Promise.all([call('watchlist.list', {id}), call('progress.list', {id, state: 'in_progress', limit: 20}), call('history.list', {id, include_hidden: state.hidden, limit: 30})]);
  const toggle = el('input', {type: 'checkbox', id: 'show-hidden', onchange: e => { state.hidden = e.target.checked; refresh(); }}); toggle.checked = state.hidden;
  put(detail, el('div', {class: 'lb-sheet lb-profile'}, face(p), el('div', {}, el('h2', {'data-profile-id': p.profile_id}, p.name, chip(p.kind), p.is_owner ? chip('account holder') : null), line('Maturity ceiling', p.maturity_ceiling), line('Autoplay', p.autoplay ? 'on' : 'off'),
      line('New-episode notices', p.notify_new_episodes ? 'on' : 'off'), line('Leaving notices', p.notify_leaving ? 'on' : 'off'),
      line('Stored for this profile', counts.history_rows + ' viewings · ' + counts.progress_rows + ' progress rows · ' + counts.watchlist_entries + ' list entries'),
      buttons(act('Edit profile', 'profiles.update', () => ({heading: 'Edit ' + p.name, fields: settings(p), build: v => ({name: 'profiles.update', args: {id, patch: values(v)}})})),
        !p.is_owner && act('Delete profile', 'profiles.delete', () => ({heading: 'Delete ' + p.name + '?', submit: 'Delete profile',
          note: 'This removes ' + counts.history_rows + ' viewings, ' + counts.progress_rows + ' progress rows and ' + counts.watchlist_entries + ' list entries. It cannot be undone.', build: () => ({name: 'profiles.delete', args: {id}})}))))),
    el('h2', {class: 'lb-section'}, 'Watchlist'), watchlist.length ? el('div', {class: 'lb-listed'}, watchlist.map(w => el('div', {class: 'lb-card', 'data-list-title': w.title_id}, link('title/' + w.title_id, {class: 'lb-poster'}, art(w.title, 196, 258)), el('p', {}, w.title.name, chip(w.title.availability.replace('_', ' '))),
      buttons(act('Remove', 'watchlist.remove', () => ({heading: 'Remove “' + w.title.name + '” from ' + p.name + '’s watchlist?', submit: 'Remove', build: () => ({name: 'watchlist.remove', args: {id, title_id: w.title_id}})})))))) : el('p', {class: 'muted lb-pad'}, 'Nothing listed.'),
    el('h2', {class: 'lb-section'}, 'Continue Watching'), started.progress.length ? el('div', {class: 'lb-table'}, started.progress.map(r => el('p', {class: 'muted', 'data-progress-id': r.playable_id}, r.title_name + (r.season ? ' · S' + r.season + ' E' + r.number + ' ' + r.playable_name : '') + ' · ' + progressText(r, r.runtime_seconds))))
      : el('p', {class: 'muted lb-pad'}, 'Nothing in progress.'),
    el('h2', {class: 'lb-section'}, 'Viewing history'), el('p', {class: 'lb-pad'}, el('label', {for: 'show-hidden'}, toggle, ' Show hidden viewings'), el('span', {class: 'muted'}, ' · Showing ' + history.length + ' of ' + total + ', newest first.')),
    el('div', {class: 'lb-table'}, history.map(h => el('div', {class: 'lb-activity', 'data-history-id': h.history_id}, el('p', {class: 'muted'}, when(h.started_at)), el('p', {}, h.title_name + (h.season ? ' · S' + h.season + ' E' + h.number + ' ' + h.playable_name : ''), h.hidden ? chip('hidden') : null),
      el('p', {class: 'muted'}, minutes(h.seconds_watched) + ' · ' + h.device_name),
      buttons(act(h.hidden ? 'Unhide' : 'Hide', 'history.hide', () => ({heading: (h.hidden ? 'Show' : 'Hide') + ' this viewing of “' + h.title_name + '”?', note: 'Progress is not changed.', submit: h.hidden ? 'Unhide' : 'Hide',
        build: () => ({name: 'history.hide', args: {id, history_id: h.history_id, hidden: !h.hidden}})})))))));
}

async function showAccount() {
  const a = state.account.account, [{plans}, {charges}, {devices}] = await Promise.all([call('plans.list'), call('billing.history', {limit: 200}), call('devices.list')]);
  const current = plans.find(p => p.current), pending = a.pending;
  collection.replaceChildren();
  put(detail, el('div', {class: 'lb-sheet'}, el('h2', {'data-account-id': a.account_id}, 'Account', chip(a.status.replace('_', ' '))), el('h3', {}, 'Membership'), line('Plan', current.name + ' · ' + money(current.price_cents) + ' a month'), line('Paid through', when(a.paid_through)),
      line('Profiles', a.profile_count + ' of ' + a.profile_limit), a.suspends_at ? line('Suspends at', when(a.suspends_at)) : null,
      line('Pending change', !pending ? 'none' : pending.kind === 'cancel' ? 'cancellation at ' + when(pending.due_at) : 'downgrade to ' + plans.find(p => p.plan_id === pending.plan_id).name + ' at ' + when(pending.due_at)),
      line('Next charge', a.next_charge ? money(a.next_charge.amount_cents) + ' for the period from ' + when(a.next_charge.period_start) : 'none'),
      buttons(pending?.kind !== 'cancel' && act('Cancel plan', 'plan.cancel', () => ({heading: 'Cancel the plan?', note: 'The account stays active until ' + when(a.paid_through) + '.', submit: 'Cancel plan', build: () => ({name: 'plan.cancel', args: {}})})),
        pending && act('Undo pending change', 'plan.resume', () => ({heading: 'Undo the pending change?', submit: 'Undo', build: () => ({name: 'plan.resume', args: {}})})))),
    el('h2', {class: 'lb-section'}, 'Plans'), el('div', {class: 'lb-plans'}, plans.map(p => el('div', {class: 'lb-plan' + (p.current ? ' current' : ''), 'data-plan-id': p.plan_id}, el('h3', {}, p.name, p.current ? chip('current') : null), el('p', {class: 'lb-price'}, money(p.price_cents) + ' a month'),
      el('p', {class: 'muted'}, [p.max_profiles + ' profiles', p.quality].join(' · ')), el('p', {class: 'muted'}, p.can_move_now ? (p.move === 'none' ? 'choosing it clears the pending change' : p.move + ' takes effect ' + when(p.takes_effect)) : 'not possible now: ' + p.blockers.map(blocker).join('; ')),
      buttons(!(p.current && !pending) && act(p.current ? 'Keep ' + p.name : 'Move to ' + p.name, 'plan.change', () => ({heading: 'Move to ' + p.name + '?', note: p.move === 'downgrade' ? 'A downgrade takes effect when the paid period ends.' : null, submit: 'Confirm',
        build: () => ({name: 'plan.change', args: {id: p.plan_id}})}), true))))),
    el('h2', {class: 'lb-section'}, 'Devices'), el('div', {class: 'lb-table'}, devices.map(d => el('div', {class: 'lb-activity', 'data-device-id': d.device_id}, el('p', {}, d.name, chip(d.status.replace('_', ' '))), el('p', {class: 'muted'}, words(d.kind) + ' · last used ' + when(d.last_used_at)), el('p', {}),
      buttons(d.status === 'signed_in' && act('Sign out', 'devices.sign_out', () => ({heading: 'Sign “' + d.name + '” out?', submit: 'Sign out', build: () => ({name: 'devices.sign_out', args: {id: d.device_id}})})))))),
    el('h2', {class: 'lb-section'}, 'Billing History'), el('div', {class: 'lb-table'}, [...charges].reverse().slice(0, 12).map(c => el('p', {class: 'muted', 'data-charge-id': c.charge_id}, when(c.at) + ' · ' + money(c.amount_cents) + ' · ' + (c.result === 'paid' ? 'Paid' : 'Failed') + (c.reason ? ' (' + words(c.reason) + ')' : '') + ' · ' + (plans.find(p => p.plan_id === c.plan_id)?.name || c.plan_id) + ' plan'))));
}

async function showNotifications() {
  const {notifications} = await call('notifications.list', {limit: 100});
  collection.replaceChildren();
  put(detail, el('h2', {class: 'lb-section'}, 'Notifications'), notifications.length ? el('div', {class: 'lb-table'}, [...notifications].reverse().map(n => el('article', {class: 'lb-note'}, el('p', {'data-notification-id': n.notification_id}, n.text), el('p', {class: 'muted'}, (NOTICES[n.kind] || words(n.kind)) + ' · ' + when(n.at))))) : el('p', {class: 'empty'}, 'No notifications.'));
}
// The address decides the page. An unknown or empty address opens Home.
function readAddress() {
  const [path, search = ''] = location.hash.replace(/^#\/?/, '').split('?'), [view, a] = path.split('/').map(decodeURIComponent), query = new URLSearchParams(search);
  state.view = ['browse', 'title', 'profiles', 'account', 'notifications'].includes(view) && (view !== 'title' || a) ? view : 'browse';
  if (state.view === 'title') state.title = a; else if (state.view === 'browse') { state.title = null; state.query = query.get('q') || ''; state.kind = query.get('kind') || ''; state.availability = query.get('availability') || ''; }
  if (state.view === 'profiles' && a) state.profile = a;
}
async function refresh() {
  try {
    say('Loading…'); readAddress();
    state.tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    state.account = await call('account.get');
    const profiles = (await call('profiles.list')).profiles, a = state.account.account;
    if (state.as && !profiles.some(p => p.profile_id === state.as)) state.as = null;
    if (state.as === null && kept('lb-as') === null) state.as = a.owner_profile_id;
    keep('lb-as', state.as ?? '');
    const shown = state.view === 'title' ? 'browse' : state.view, viewer = profiles.find(p => p.profile_id === state.as);
    nav.replaceChildren(...VIEWS.map(([id, label]) => link(id === 'browse' ? browsePath({q: '', kind: '', availability: ''}) : id, {'data-view': id, 'aria-current': id === shown ? 'page' : false, 'aria-label': id === 'notifications' ? label : null, class: id === 'notifications' ? 'lb-bell' : ''}, id === 'notifications' ? icon('bell') : label)));
    const search = el('input', {name: 'query', type: 'search', value: state.query, placeholder: 'Titles, genres, words', 'aria-label': 'Search the catalog'});
    put(tools, el('form', {class: 'lb-search', role: 'search', onsubmit: e => { e.preventDefault(); go(browsePath({q: search.value.trim()})); }}, icon('search', 18), search),
      el('button', {type: 'button', id: 'refresh', class: 'lb-plain', 'aria-label': 'Refresh', title: 'Refresh', onclick: refresh}, icon('refresh')),
      el('label', {class: 'lb-as'}, viewer ? face(viewer) : el('span', {class: 'lb-face none', 'aria-hidden': 'true'}), el('span', {class: 'lb-hide'}, 'Viewing as'),
        el('select', {name: 'viewing-as', onchange: e => { state.as = e.target.value || null; keep('lb-as', e.target.value); refresh(); }}, [['', 'Nobody (whole catalog)'], ...profiles.map(p => [p.profile_id, p.name + ' · up to ' + p.maturity_ceiling])].map(([v, label]) => el('option', {value: v, selected: v === (state.as ?? '')}, label)))));
    tabs.hidden = true; tabs.replaceChildren();
    document.body.dataset.view = state.view;
    if (!['browse', 'title', 'profiles'].includes(state.view)) collection.replaceChildren();
    await ({browse: () => showBrowse(profiles), title: () => showTitle(profiles), profiles: () => showProfiles(profiles), account: showAccount, notifications: showNotifications})[state.view]();
    document.title = (state.view === 'title' ? detail.querySelector('[data-title-id]')?.firstChild?.textContent ?? 'Title' : VIEWS.find(v => v[0] === shown)[1]) + ' · Lanternbox · PALE';
    say('Account ' + a.account_id + ' · ' + a.plan_id[0].toUpperCase() + a.plan_id.slice(1) + ' plan · ' + a.status.replace('_', ' ') + ' · App time ' + when(state.account.now) + ' (New York)');
  } catch (e) { say(e.message, true); }
}
document.title = 'Lanternbox · PALE'; document.body.dataset.app = APP;
document.querySelector('#app').replaceChildren(el('div', {class: 'lb-shell'},
  el('header', {class: 'lb-top'}, link('browse', {class: 'lb-brand'}, el('h1', {}, 'LANTERNBOX')), nav, tools), tabs,
  el('main', {class: 'lb-main'}, detail, collection), el('footer', {class: 'lb-foot'}, status)), dialog);
addEventListener('hashchange', refresh);
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + '#/browse'); ({csrf: state.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: state.csrf} = await request('/session'));
    await refresh();
  } catch (e) { say(e.message, true); }
})();
