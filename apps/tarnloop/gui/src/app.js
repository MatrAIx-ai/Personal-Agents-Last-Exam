import {el} from '/shared/client.js';
// Tarnloop's business page. The App owns these views, labels and forms; the shared Host only serves the
// page and forwards permitted Agent MCP tools. Every value is rendered as text. There is no browser-side
// store: each view is read from the App again, and a form sends the version it saw when it opened.
const APP = 'tarnloop';
const VIEWS = [['log', 'Training log'], ['people', 'People'], ['challenges', 'Challenges'], ['privacy', 'Privacy settings'], ['notifications', 'Notifications']];
// Where the page is comes from the address: #/log, #/activities/<activity>, #/people/<tab>, #/challenges, #/privacy, #/notifications.
// Reload, back, forward and a pasted link return the same page; filters are kept for the session.
const keep = (key, fallback = null) => { try { return sessionStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const remember = (key, value) => { try { if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); } catch { /* the page works without it */ } };
const state = {csrf: '', tools: new Set(), view: 'log', id: null, challengeSport: keep('tl-challenge-sport', ''), sport: keep('tl-sport', ''), month: keep('tl-month'), words: keep('tl-words', ''), onlyMe: keep('tl-only-me', '') === '1', sort: keep('tl-sort', 'date:desc'), shown: 25, account: null, places: new Map(), athletes: new Map()};
const go = path => { say('Loading…'); if (location.hash === '#/' + path) refresh(); else location.hash = '#/' + path; };
// Layout is in gui/style.css, on top of the Host's shared stylesheet; a few one-off touches are set through the CSSOM (the Host's policy forbids inline style text).
const css = (node, styles) => { Object.assign(node.style, styles); return node; };
const SPORT = {run: 'Run', ride: 'Ride', swim: 'Swim', hike: 'Hike', strength: 'Strength'};
const WHO = {everyone: 'Everyone', followers: 'Followers', only_me: 'Only you', nobody: 'Nobody (deleted)'};
const HIDES = {route: 'Route and both places', start_time: 'Time of day', heart_rate: 'Heart rate'};
const FIELD = {start_place: 'Start place', end_place: 'End place', route_name: 'Route name', start_time: 'Time of day', avg_heart_rate: 'Heart rate', private_note: 'Private note'};
const FOLLOW = {pending: 'Asked to follow', accepted: 'Follower', declined: 'Declined', withdrawn: 'Withdrew the request', removed: 'Removed by you', left: 'Stopped following', none: 'Never asked'};
const KIND = {'activity.synced': 'Upload', 'activity.superseded': 'Manual entry replaced', 'follower.requested': 'Follow request', 'follower.joined': 'New follower', 'comment.received': 'Comment', 'tag.received': 'Tag',
  'tag.answered': 'Invitation answered', 'challenge.published': 'New challenge'};
const zone = () => state.account.account.time_zone;
// Times are shown in the account's own time zone, the same zone the App uses for local dates.
const when = iso => iso ? new Intl.DateTimeFormat('en-GB', {timeZone: zone(), weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(new Date(iso)) : '—';
const day = iso => new Intl.DateTimeFormat('en-GB', {timeZone: zone(), weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'}).format(new Date(iso));
const dayShort = iso => new Intl.DateTimeFormat('en-GB', {timeZone: zone(), day: 'numeric', month: 'short', year: 'numeric'}).format(new Date(iso));
const offsetAt = date => { const part = new Intl.DateTimeFormat('en-US', {timeZone: zone(), timeZoneName: 'longOffset'}).formatToParts(date).find(p => p.type === 'timeZoneName').value.replace('GMT', ''); return part || '+00:00'; };
// A local date and time typed in the form ("2026-11-18T06:30") becomes a timestamp with the account zone's offset for that day.
const stamp = value => { const guess = new Date(value + ':00Z'), offset = offsetAt(guess); return value + ':00' + offset; };
const localInput = iso => { const d = new Date(iso), parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: zone(), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(d).map(p => [p.type, p.value]));
  return parts.year + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute; };
// Pictures are files of the App itself (gui/public/pics, drawn by scripts/build-pictures.cjs) and are loaded from the page's own origin:
// a portrait per athlete, a map per named route, a tile per sport and a banner per challenge. A record that arrived without one shows the plain tile.
const slug = text => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
let pictures = null;
const pic = (wanted, alt, cls, fallback) => { const src = !pictures || pictures.has(wanted.slice(6)) ? wanted : fallback, img = el('img', {src, alt, class: cls}); img.addEventListener('error', () => { if (!img.dataset.fallback) { img.dataset.fallback = 'true'; img.src = fallback; } }); return img; };
const avatar = (id, cls = 'tl-avatar') => pic('/pics/avatar-' + id + '.svg', '', cls, '/pics/avatar-other.svg');
const routePic = a => pic(a.route_name ? '/pics/route-' + slug(a.route_name) + '.svg' : '/pics/sport-' + a.sport + '.svg', a.route_name ? 'Map of ' + a.route_name : SPORT[a.sport] + ', no route recorded', 'tl-map', '/pics/sport-' + a.sport + '.svg');
const banner = c => pic('/pics/challenge-' + c.challenge_id + '.svg', '', 'tl-banner', '/pics/challenge-other.svg');
// Line icons, drawn by the page: the tools of the bar, the buttons of an activity and the facts of a challenge.
const SVGNS = 'http://www.w3.org/2000/svg';
const ICONS = {search: ['M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z', 'M15.5 15.5L21 21'], plus: ['M12 5v14', 'M5 12h14'], bell: ['M6 17V11a6 6 0 0 1 12 0v6l2 2H4z', 'M10 21h4'], pencil: ['M4 20l4-1L19 8l-3-3L5 16z', 'M14 7l3 3'], eye: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  people: ['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M2 20a7 7 0 0 1 14 0', 'M17 11a3 3 0 1 0-1-5.8', 'M18 14a6 6 0 0 1 4 6'], trash: ['M5 7h14', 'M9 7V4h6v3', 'M7 7l1 13h8l1-13'], target: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  trophy: ['M8 4h8v5a4 4 0 0 1-8 0z', 'M8 6H5a3 3 0 0 0 3 4', 'M16 6h3a3 3 0 0 1-3 4', 'M12 13v4', 'M8 20h8'], calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4'], reload: ['M20 12a8 8 0 1 1-2.5-5.8', 'M20 4v5h-5'], down: ['M6 9l6 6 6-6'],
  run: ['M13 5a1.5 1.5 0 1 0 0-.01', 'M6 20l4-5 3 2 1 4', 'M8 11l4-3 3 3 3 1'], ride: ['M6 19a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M18 19a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M6 15.5l4-7h5l3 7', 'M10 8.5L9 6H7'],
  swim: ['M3 16c2-2 4-2 6 0s4 2 6 0 4-2 6 0', 'M3 20c2-2 4-2 6 0s4 2 6 0 4-2 6 0', 'M7 12l5-4 4 3'], hike: ['M3 20l6-12 4 7 3-4 5 9z'], strength: ['M4 9v6', 'M7 7v10', 'M17 7v10', 'M20 9v6', 'M7 12h10']};
const icon = (name, size = 20) => { const node = document.createElementNS(SVGNS, 'svg'); for (const [k, v] of Object.entries({viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: 'tl-icon'})) node.setAttribute(k, v);
  for (const d of ICONS[name]) { const path = document.createElementNS(SVGNS, 'path'); path.setAttribute('d', d); node.append(path); } return node; };
const pace = a => !a.distance_m || !a.moving_s ? null : a.sport === 'ride' ? [(a.distance_m / 1000 / (a.moving_s / 3600)).toFixed(1), 'km/h', 'Speed'] : (() => { const s = a.moving_s / (a.distance_m / 1000); return [Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0'), '/km', 'Pace']; })();
const clock = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0'); };
const km = m => m === null ? null : (m / 1000).toFixed(1) + ' km';
const span = s => { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return (h ? h + ' h ' : '') + m + ' min'; };
const place = id => id === null ? 'no place' : state.places.get(id)?.name ?? id;
const person = id => state.athletes.get(id)?.name ?? id;
const amount = (metric, value) => metric === 'distance_m' ? (value / 1000).toFixed(1) + ' km' : metric === 'moving_s' ? (value / 3600).toFixed(1) + ' h' : metric === 'elevation_gain_m' ? value + ' m climbed' : value + ' activities';
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'Tarnloop navigation'}), title = el('h2', {class: 'section-title'}, '');
const collection = el('section', {class: 'collection', 'aria-label': 'Records'}), detail = el('section', {class: 'detail', 'aria-label': 'Selected record'});
const workspace = el('div', {class: 'tl-work'}, collection, detail), globalActions = el('div', {class: 'actions'}), who = el('span', {class: 'tl-who'}, ''), bell = el('div', {class: 'tl-bell'});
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
async function every(name, key, args = {}) { const rows = []; for (;;) { const part = await call(name, {...args, limit: 100, offset: rows.length}); rows.push(...part[key]); if (!part[key].length || rows.length >= part.total) return rows; } }

// One dialog serves every write. The version is the one observed when the form opened; an unchanged
// retry (for example after a lost response) reuses its request ID, so it cannot repeat a committed effect.
async function openForm({heading, note, fields = [], submit = 'Save', build}) {
  const version = (await call('account.get')).version, error = el('p', {role: 'alert', class: 'form-error'}), inputs = new Map();
  const rows = fields.map(f => {
    if (f.type === 'checks') {
      const boxes = f.options.map(([value, label]) => el('label', {}, el('input', {type: 'checkbox', name: f.name, value, checked: f.value.includes(value)}), ' ' + label));
      inputs.set(f.name, {get value() { return boxes.map(b => b.querySelector('input')).filter(i => i.checked).map(i => i.value); }});
      return css(el('fieldset', {class: 'field'}, el('legend', {}, f.label), boxes.length ? boxes.map(b => css(b, {display: 'block', fontWeight: 'normal'})) : el('span', {class: 'muted'}, 'Nobody to choose from.')), {border: '0', padding: '0', margin: '0'});
    }
    const input = f.type === 'select' ? el('select', {name: f.name}, f.options.map(([value, label]) => el('option', {value, selected: value === f.value}, label)))
      : f.type === 'textarea' ? el('textarea', {name: f.name, rows: 3}, f.value ?? '') : el('input', {name: f.name, type: f.type || 'text', value: f.value ?? '', placeholder: f.placeholder || '', ...(f.step ? {step: f.step} : {})});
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
      const result = await call(name, {...args, expected_version: version, request_id: sent.request_id});
      dialog.close(); if (name === 'activities.create' && location.hash !== '#/activities/' + result.id) { history.pushState(null, '', '#/activities/' + result.id); scrollTo(0, 0); }   // a new activity opens on its own page
      await refresh(); say('Saved.' + (typeof result.narrowed === 'number' ? ' ' + result.widened + ' activities now reach more people, ' + result.narrowed + ' fewer.' : ''));
    } catch (e) { error.textContent = e.message + (e.code ? ' [' + e.code + ']' : ''); }
    finally { save.disabled = false; }
  }}, el('h2', {}, heading), note ? el('p', {class: 'muted'}, note) : null, el('div', {class: 'fields'}, rows), error, el('div', {class: 'form-actions'}, cancel, save));
  dialog.replaceChildren(form); dialog.showModal();
}
const act = (label, tool, options, primary = false) => has(tool) ? el('button', {type: 'button', class: primary ? 'primary' : '', 'data-action': tool, onclick: async () => { try { await openForm(await options()); } catch (e) { say(e.message, true); } }}, label) : null;
// The same button with a picture in place of its words; the words stay for a screen reader and as a tooltip.
const iconAct = (glyph, label, tool, options) => { const b = act(label, tool, options); if (b) { b.replaceChildren(icon(glyph), el('span', {class: 'tl-sr'}, label)); b.classList.add('tl-iconbtn'); b.title = label; } return b; };
const blank = v => v.trim() === '' ? null : v.trim();
const whole = v => v.trim() === '' ? null : Math.round(Number(v));
const line = (label, value) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, value));
const chip = text => el('span', {class: 'tag'}, text);
const card = (...children) => css(el('article', {}), {padding: '14px 18px', borderBottom: '1px solid var(--line)', minHeight: '0'}).appendChild(el('div', {}, ...children)).parentNode;
const row = (id, pressed, select, ...content) => el('button', {type: 'button', class: 'record', 'data-record-id': id, 'aria-pressed': String(pressed), onclick: select}, ...content);
const put = (node, ...children) => node.replaceChildren(...children.flat(Infinity).filter(Boolean));
const buttons = (...nodes) => css(el('div', {class: 'actions'}, nodes.filter(Boolean)), {display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px'});
const heading = text => css(el('h3', {}, text), {margin: '18px 18px 4px'});
const visibilityOptions = [['everyone', 'Everyone'], ['followers', 'Followers'], ['only_me', 'Only you']];
const hideOptions = Object.entries(HIDES);
const placeOptions = () => [['', 'No place (indoors)'], ...[...state.places.values()].map(p => [p.place_id, p.name + ' · ' + p.area + (p.zone_id ? ' · in a hidden zone' : '')])];
const measureFields = (a = {}) => [{name: 'sport', label: 'Sport', type: 'select', value: a.sport || 'run', options: Object.entries(SPORT)},
  {name: 'start', label: 'Started (' + zone() + ')', type: 'datetime-local', value: a.started_at ? localInput(a.started_at) : ''}, {name: 'minutes', label: 'Duration in minutes', type: 'number', value: a.elapsed_s ? Math.round(a.elapsed_s / 60) : ''},
  {name: 'km', label: 'Distance in km (leave blank for none)', type: 'number', step: '0.1', value: a.distance_m ? a.distance_m / 1000 : ''}, {name: 'from', label: 'Start place', type: 'select', value: a.start_place_id ?? '', options: placeOptions()},
  {name: 'to', label: 'End place', type: 'select', value: a.end_place_id ?? '', options: placeOptions()}];
const measureValues = v => ({sport: v.sport, started_at: stamp(v.start), elapsed_s: Math.round(Number(v.minutes) * 60), moving_s: Math.round(Number(v.minutes) * 60), distance_m: v.km.trim() === '' ? null : Math.round(Number(v.km) * 1000),
  start_place_id: v.from || null, end_place_id: v.to || null});

// "What others see": who can see the activity, what that audience gets, what is withheld and why, and what can no longer be taken back.
function othersSee(v) {
  const sees = v.audience_sees, reason = r => r.startsWith('zone:') ? 'inside your hidden zone “' + (state.account.account.hidden_zones.find(z => z.zone_id === r.slice(5))?.name ?? r.slice(5)) + '”'
    : r === 'always_private' ? 'never shown to anyone' : 'you hide ' + HIDES[r.slice(5)].toLowerCase() + ' on this activity';
  return css(el('section', {'aria-label': 'What others see', 'data-panel': 'outside-view'},
    el('h3', {}, 'What others see'),
    el('div', {class: 'tl-facts tl-facts-3'}, line('Visible to', WHO[v.visible_to] + (v.visible_to === 'followers' ? ' (' + v.follower_count + ' people)' : '')),
    sees ? [line('They see the start as', sees.started.length === 10 ? day(sees.started + 'T12:00:00Z') + ' (date only)' : when(sees.started)), line('Start place shown', sees.start_place_id ? place(sees.start_place_id) : 'not shown'),
      line('End place shown', sees.end_place_id ? place(sees.end_place_id) : 'not shown'), line('Heart rate shown', sees.avg_heart_rate === null ? 'not shown' : sees.avg_heart_rate + ' bpm')] : null,
      line('Counts on leaderboards', v.leaderboards.length ? v.leaderboards.join(', ') : 'none')),
    v.withheld.length ? el('ul', {'data-withheld': 'true'}, v.withheld.map(w => el('li', {'data-field': w.field}, FIELD[w.field] + ' is withheld: ' + reason(w.reason) + '.'))) : (sees ? el('p', {class: 'muted'}, 'Nothing is withheld from this audience.') : null),
    v.companions.filter(c => c.copy_held).map(c => el('p', {'data-copy': c.athlete_id}, person(c.athlete_id) + ' holds a copy that cannot be recalled. It includes the start at ' + place(c.copy.start_place_id) + ' and the end at ' + place(c.copy.end_place_id) +
      ', whatever your zones and hide settings say, and is shown to an audience you cannot see.'))),
    {margin: '12px 18px', padding: '12px 14px', border: '1px solid var(--line)', borderRadius: '8px'});
}

async function showLog() {
  const deleted = state.id === 'deleted';
  const args = {...(state.sport ? {sport: state.sport} : {}), ...(state.month && !deleted ? {from: stamp(state.month + '-01T00:00'), to: stamp(nextMonth(state.month) + '-01T00:00')} : {}), ...(state.onlyMe && !deleted ? {visibility: 'only_me'} : {}), ...(deleted ? {include_deleted: true} : {})};
  const words = state.words.trim().toLowerCase(), all = (await every('activities.list', 'activities', args)).filter(a => (a.state === 'deleted') === deleted);
  // The headers of the table sort it, as on the original: once for descending, again for ascending.
  const [sortKey, sortWay] = state.sort.split(':'), value = {date: a => Date.parse(a.started_at), title: a => a.title.toLowerCase(), time: a => a.moving_s, distance: a => a.distance_m ?? -1, climb: a => a.elevation_gain_m ?? -1}[sortKey] || (a => Date.parse(a.started_at));
  const activities = all.filter(a => !words || (a.title + ' ' + (a.route_name || '')).toLowerCase().includes(words)).sort((x, y) => { const a = value(x), b = value(y); return (a < b ? -1 : a > b ? 1 : 0) * (sortWay === 'asc' ? 1 : -1); });
  const months = []; for (let y = 2026, m = 12; y > 2025 || m >= 1; m === 1 ? (y--, m = 12) : m--) { months.push(y + '-' + String(m).padStart(2, '0')); if (y === 2025 && m === 1) break; }
  const filter = (name, value, options, set) => el('label', {class: 'field'}, el('span', {}, name), el('select', {name, onchange: e => { set(e.target.value); refresh(); }}, options.map(([v, label]) => el('option', {value: v, selected: v === value}, label))));
  const box = el('input', {name: 'keywords', type: 'search', value: state.words, placeholder: 'Title or route, for example Harbor loop'});
  const mine = el('input', {type: 'checkbox', name: 'only-me', checked: state.onlyMe, onchange: e => { state.onlyMe = e.target.checked; remember('tl-only-me', state.onlyMe ? '1' : ''); refresh(); }});
  const head = (label, key) => key ? el('button', {type: 'button', role: 'columnheader', class: 'tl-sort', 'data-sort': key, 'aria-sort': sortKey === key ? (sortWay === 'asc' ? 'ascending' : 'descending') : 'none',
    onclick: () => { state.sort = key + ':' + (sortKey === key && sortWay === 'desc' ? 'asc' : 'desc'); remember('tl-sort', state.sort); refresh(); }}, label, icon('down', 14)) : el('span', {role: 'columnheader'}, label);
  // Each row ends in its own actions. They read the activity again when pressed, so a form never shows a stale title.
  const full = async id => (await call('activities.get', {id})).activity;
  const rowActions = a => el('span', {class: 'tl-rowacts'},
    a.state === 'live' ? act('Edit', 'activities.update', async () => editForm(await full(a.activity_id))) : null,
    act('Delete', 'activities.delete', async () => deleteForm(await full(a.activity_id))),
    a.state === 'live' ? act('Share', 'activities.update', async () => shareForm(await full(a.activity_id))) : null);
  collection.replaceChildren();
  put(detail, el('div', {class: 'tl-tabs tl-logtabs', role: 'tablist'}, [['log', 'My Activities', !deleted], ['log/deleted', 'Deleted', deleted]].map(([path, label, on]) => el('a', {role: 'tab', href: '#/' + path, 'data-logtab': path, 'aria-selected': String(on), onclick: e => { e.preventDefault(); go(path); }}, label))),
    el('h2', {class: 'tl-pagetitle'}, deleted ? 'Deleted' : 'My Activities'),
    deleted ? el('p', {class: 'tl-note'}, 'A deleted activity is gone for good: it cannot be opened or restored, and only this line of it is kept.') : null,
    el('form', {class: 'tl-filters', role: 'search', onsubmit: e => { e.preventDefault(); state.words = box.value; remember('tl-words', box.value); refresh(); }},
      el('label', {class: 'field tl-keywords'}, el('span', {}, 'Keywords (title or route)'), box), el('button', {type: 'submit'}, 'Search'),
      filter('Sport', state.sport, [['', 'All Sport Types'], ...Object.entries(SPORT)], v => { state.sport = v; remember('tl-sport', v); }), deleted ? null : filter('Month', state.month, [['', 'All months'], ...months.map(m => [m, m])], v => { state.month = v; remember('tl-month', v); }),
      deleted ? null : el('label', {class: 'tl-check'}, mine, ' Private (only you)')),
    el('p', {class: 'tl-count', 'data-count': String(activities.length)}, activities.length + (activities.length === 1 ? ' Activity' : ' Activities')),
    activities.length ? el('div', {class: 'tl-table', role: 'table'}, el('div', {class: 'tl-thead', role: 'row'}, head('Sport'), head('Date', 'date'), head('Title', 'title'), head('Time', 'time'), head('Distance', 'distance'), head('Elevation', 'climb'), head('Visible to'), head('')),
      activities.map(a => el('div', {class: 'tl-trow', role: 'row', 'data-record-id': a.activity_id}, el('span', {}, SPORT[a.sport]), el('span', {}, day(a.started_at)),
        el('span', {class: 'tl-ttitle'}, deleted ? el('strong', {}, a.title) : el('a', {href: '#/activities/' + a.activity_id, 'data-open': a.activity_id, onclick: e => { e.preventDefault(); go('activities/' + a.activity_id); }}, el('strong', {}, a.title)),
          a.state === 'superseded' ? chip('replaced by an upload') : null, a.source === 'manual' ? chip('typed in') : null),
        el('span', {}, clock(a.moving_s)), el('span', {}, km(a.distance_m) ?? '—'), el('span', {}, a.elevation_gain_m === null ? '—' : a.elevation_gain_m + ' m'), el('span', {}, deleted ? 'Nobody' : WHO[a.visibility]), deleted ? el('span', {}) : rowActions(a))))
      : el('p', {class: 'empty'}, 'No activity matches.'));
}
// The three forms of an activity, used from its page and from its row in the log.
const editForm = a => ({heading: 'Edit “' + a.title + '”', note: a.source === 'device' ? 'Measured values from the watch cannot be changed.' : null,
  fields: [{name: 'title', label: 'Title', value: a.title}, {name: 'description', label: 'Description (everyone who can see the activity)', type: 'textarea', value: a.description},
    {name: 'note', label: 'Private note (never shown to anyone)', type: 'textarea', value: a.private_note}, ...(a.source === 'manual' ? measureFields(a) : [{name: 'sport', label: 'Sport', type: 'select', value: a.sport, options: Object.entries(SPORT)}])],
  build: v => ({name: 'activities.update', args: {id: a.activity_id, patch: {title: v.title.trim(), description: blank(v.description), private_note: blank(v.note), ...(a.source === 'manual' ? measureValues(v) : {sport: v.sport})}}})});
const shareForm = a => ({heading: 'Who sees “' + a.title + '”', note: 'Making it visible to nobody else, or hiding the route, removes open invitations. Copies already accepted stay with their holders.',
  fields: [{name: 'visibility', label: 'Visible to', type: 'select', value: a.visibility, options: visibilityOptions}, {name: 'hide', label: 'Hide from that audience', type: 'checks', value: a.hide, options: hideOptions}],
  build: v => ({name: 'activities.update', args: {id: a.activity_id, patch: {visibility: v.visibility, hide: v.hide}}})});
const deleteForm = async a => { const p = (await call('activities.delete_preview', {id: a.activity_id})).preview; return {heading: 'Delete “' + a.title + '”?', submit: 'Delete for good',
  note: 'This cannot be undone. It removes ' + p.comments_removed + ' comments and ' + p.invitations_removed.length + ' open invitations. ' + (p.companions_keeping_copy.length ? p.companions_keeping_copy.map(person).join(', ') + ' keep their copy. ' : '') +
    p.challenges.filter(c => c.joined).map(c => c.challenge_id + ': progress ' + c.progress_before + ' → ' + c.progress_after + ', leaderboard ' + c.leaderboard_before + ' → ' + c.leaderboard_after + '.').join(' '),
  build: () => ({name: 'activities.delete', args: {id: a.activity_id}})}; };

// An activity has its own page: who and when, the title, the numbers large, the map, then what others see of it.
async function showActivity() {
  collection.replaceChildren();
  let got; try { got = await call('activities.get', {id: state.id}); } catch (e) { return put(detail, el('p', {class: 'empty'}, e.code === 'not_found' ? 'There is no such activity.' : e.message), el('p', {class: 'tl-back'}, el('a', {href: '#/log'}, 'Back to the training log'))); }
  const {activity: a, comments, companions, outside_view: view} = got, me = state.account.account;
  const superseded = a.state === 'superseded', followers = [...state.athletes.values()].filter(x => x.x_status === 'accepted');
  const on = companions.filter(c => ['invited', 'accepted'].includes(c.x_status)).map(c => c.athlete_id), p = pace(a);
  const stat = (value, unit, label) => el('div', {class: 'tl-stat'}, el('p', {class: 'tl-stat-n'}, value, unit ? el('small', {}, ' ' + unit) : null), el('p', {class: 'tl-stat-l'}, label));
  const companionsForm = () => ({heading: 'Companions on “' + a.title + '”', note: 'A companion who accepts gets a copy with both places and the route, without your zones or hide settings. Unticking someone does not recall a copy.',
    fields: [{name: 'companions', label: 'Followers on this activity (at most 8)', type: 'checks', value: on, options: followers.map(x => [x.athlete_id, x.name])}],
    build: v => ({name: 'activities.update', args: {id: a.activity_id, patch: {companions: v.companions}}})});
  // The controls of the activity sit above it, as pictures: edit, who sees it, companions, delete.
  put(detail, el('p', {class: 'tl-back'}, el('a', {href: '#/log', onclick: e => { e.preventDefault(); go('log'); }}, '‹ My Activities')),
    el('div', {class: 'tl-acttools', role: 'toolbar', 'aria-label': 'This activity'}, !superseded && iconAct('pencil', 'Edit details', 'activities.update', () => editForm(a)), !superseded && iconAct('eye', 'Change who sees it', 'activities.update', () => shareForm(a)),
      !superseded && iconAct('people', 'Companions', 'activities.update', companionsForm), iconAct('trash', 'Delete', 'activities.delete', () => deleteForm(a))),
    el('article', {'data-activity-id': a.activity_id, class: 'tl-activity'},
      el('p', {class: 'tl-act-band'}, el('span', {}, me.name + ' – ' + SPORT[a.sport]), el('span', {class: 'muted'}, comments.filter(c => c.x_status === 'posted').length + ' comments · ' + on.length + ' companions')),
      el('div', {class: 'tl-act-top'},
        el('div', {class: 'tl-act-who'}, avatar(me.athlete_id, 'tl-avatar tl-avatar-lg'), el('div', {}, el('p', {class: 'muted'}, when(a.started_at) + (a.start_place_id ? ' · ' + place(a.start_place_id) : '')),
          el('h3', {}, a.title, chip(SPORT[a.sport]), chip(a.source === 'device' ? 'from the watch' : 'typed in'), superseded ? chip('replaced by ' + a.superseded_by) : null),
          a.description ? el('p', {class: 'body-text'}, a.description) : (!superseded && has('activities.update') ? el('button', {type: 'button', class: 'tl-add', 'data-add': 'description', onclick: () => openForm(editForm(a)).catch(e => say(e.message, true))}, 'Add a description') : null),
          a.private_note ? el('p', {class: 'body-text', 'data-private-note': 'true'}, 'Private note: ' + a.private_note) : (!superseded && has('activities.update') ? el('button', {type: 'button', class: 'tl-add', 'data-add': 'note', onclick: () => openForm(editForm(a)).catch(e => say(e.message, true))}, 'Add private notes') : null),
          superseded ? el('p', {class: 'muted'}, 'The watch uploaded the same time span. This entry counts toward nothing and can only be deleted.') : null)),
        el('div', {class: 'tl-act-stats'}, el('div', {class: 'tl-stats'}, a.distance_m !== null ? stat((a.distance_m / 1000).toFixed(2), 'km', 'Distance') : null, stat(clock(a.moving_s), '', 'Moving time'), p ? stat(p[0], p[1], p[2]) : null,
            a.elevation_gain_m !== null ? stat(String(a.elevation_gain_m), 'm', 'Elevation') : null, a.avg_heart_rate !== null ? stat(String(a.avg_heart_rate), 'bpm', 'Heart rate') : null),
          el('div', {class: 'tl-facts'}, line('Elapsed', span(a.elapsed_s) + ' (moving ' + span(a.moving_s) + ')'), line('Your setting', WHO[a.visibility] + (a.hide.length ? ', hiding ' + a.hide.map(h => HIDES[h].toLowerCase()).join(', ') : '')),
            line('From', place(a.start_place_id)), line('To', place(a.end_place_id)), a.route_name ? line('Route', a.route_name) : null))),
      // A typed-in activity without a route has no map, as on the original.
      a.route_name ? el('figure', {class: 'tl-figure'}, routePic(a), el('figcaption', {class: 'muted'}, a.route_name + ', as you see it. What others see of the places is below.')) : null,
    othersSee(view),
    heading('Companions'), companions.length ? companions.map(c => card(el('p', {'data-companion': c.athlete_id}, c.athlete_name, chip(c.x_status), c.copy_held ? chip('holds a copy') : null), el('p', {class: 'muted'}, 'invited ' + when(c.invited_at))))
      : el('p', {class: 'empty'}, 'Nobody was invited to this activity.'),
    heading('Comments'), comments.length ? comments.map(c => card(el('p', {'data-comment-id': c.comment_id, class: 'body-text'}, c.x_status === 'removed' ? '(removed)' : c.text), el('p', {class: 'muted'}, c.athlete_name + ' · ' + when(c.created_at)),
      c.x_status === 'posted' ? buttons(act('Remove comment', 'comments.remove', () => ({heading: 'Remove this comment by ' + c.athlete_name + '?', submit: 'Remove', build: () => ({name: 'comments.remove', args: {id: c.comment_id}})}))) : null))
      : el('p', {class: 'empty'}, 'No comments.'),
    superseded ? null : css(buttons(act('Add comment', 'comments.add', () => ({heading: 'Comment on “' + a.title + '”', note: 'Everyone who can see the activity can read it (' + WHO[a.visibility].toLowerCase() + ').',
      fields: [{name: 'text', label: 'Comment', type: 'textarea'}], submit: 'Post', build: v => ({name: 'comments.add', args: {id: a.activity_id, text: v.text}})}))), {margin: '8px 18px 18px'})));
}
const nextMonth = m => { const [y, n] = m.split('-').map(Number); return (n === 12 ? y + 1 : y) + '-' + String(n === 12 ? 1 : n + 1).padStart(2, '0'); };

const TABS = [['requests', 'Requests', ['pending']], ['followers', 'Followers', ['accepted']], ['tags', 'Tags', null], ['earlier', 'Earlier requests', ['declined', 'withdrawn', 'removed', 'left']], ['others', 'Others you know', ['none']]];
async function showPeople() {
  const athletes = [...state.athletes.values()], tags = (await call('tags.list')).tags.reverse(), me = state.account.account, self = state.athletes.get(me.athlete_id);
  const group = (label, statuses) => { const rows = athletes.filter(a => statuses.includes(a.x_status)); return rows.length ? [rows.map(a => card(avatar(a.athlete_id),
    el('h3', {'data-athlete-id': a.athlete_id}, a.name, chip(FOLLOW[a.x_status])), el('p', {class: 'muted'}, a.clubs.length ? a.clubs.join(', ') : 'no club'), el('p', {class: 'muted'}, a.requested_at ? 'asked ' + dayShort(a.requested_at) : '\u00a0'),
    buttons(a.x_status === 'pending' && act('Answer request', 'followers.respond', async () => { const full = (await call('athletes.get', {id: a.athlete_id})).athlete; return {heading: 'Follow request from ' + a.name,
        note: (full.shared_clubs.length ? 'You share ' + full.shared_clubs.join(', ') + '.' : 'You share no club.') + ' ' + (full.earlier_requests.length ? 'Earlier requests: ' + full.earlier_requests.map(e => e.outcome + ' on ' + day(e.ended_at)).join(', ') + '.' : 'No earlier request.') +
          (full.was_companion ? ' Has held a copy of one of your activities.' : '') + ' An accepted follower sees every activity you set to Followers.',
        fields: [{name: 'answer', label: 'Answer', type: 'select', value: 'declined', options: [['declined', 'Decline'], ['accepted', 'Accept']]}], submit: 'Send answer', build: v => ({name: 'followers.respond', args: {id: a.athlete_id, answer: v.answer}})}; }, true),
      a.x_status === 'accepted' && act('Remove follower', 'followers.remove', () => ({heading: 'Remove ' + a.name + ' as a follower?', note: 'They stop seeing activities set to Followers and lose open invitations. Copies they already hold stay with them.', submit: 'Remove',
        build: () => ({name: 'followers.remove', args: {id: a.athlete_id}})})))))] : [el('p', {class: 'empty'}, 'Nobody here.')]; };
  const tab = TABS.find(t => t[0] === state.id) || TABS[athletes.some(a => a.x_status === 'pending') ? 0 : 1], count = t => t[2] ? athletes.filter(a => t[2].includes(a.x_status)).length : tags.length;
  // The last four weeks of the athlete's own training: how many activities, on which days, and the time per sport.
  const nowMs = Date.parse(state.account.now), recent = (await every('activities.list', 'activities', {from: stamp(localInput(new Date(nowMs - 28 * 86400000).toISOString()))})).filter(a => a.state === 'live');
  const weekday = iso => new Intl.DateTimeFormat('en-US', {timeZone: zone(), weekday: 'short'}).format(new Date(iso)), DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const cells = new Set(recent.map(a => (3 - Math.min(3, Math.floor((nowMs - Date.parse(a.started_at)) / (7 * 86400000)))) + ':' + DAYS.indexOf(weekday(a.started_at))));
  const perSport = Object.keys(SPORT).map(k => [k, recent.filter(a => a.sport === k).reduce((n, a) => n + a.moving_s, 0)]).filter(x => x[1] > 0), longest = Math.max(1, ...perSport.map(x => x[1]));
  const weeks = el('div', {class: 'tl-weeks', id: 'last-four-weeks', 'data-activities': String(recent.length)}, el('div', {class: 'tl-weeks-n'}, el('p', {class: 'muted'}, 'Last 4 Weeks'), el('p', {class: 'tl-weeks-big'}, String(recent.length)), el('p', {class: 'muted'}, 'Total Activities')),
    el('div', {class: 'tl-dots', role: 'img', 'aria-label': 'Days with an activity in the last four weeks'}, DAYS.map(d => el('span', {class: 'tl-dots-h'}, d[0])), [0, 1, 2, 3].flatMap(w => DAYS.map((d, n) => el('span', {class: 'tl-dot' + (cells.has(w + ':' + n) ? ' on' : '')})))),
    el('div', {class: 'tl-sportbars'}, perSport.map(([k, secs]) => el('div', {class: 'tl-sportbar'}, icon(k, 18), css(el('span', {class: 'tl-sportbar-fill'}), {width: Math.max(6, Math.round(140 * secs / longest)) + 'px'}), el('small', {}, span(secs))))));
  collection.replaceChildren();
  // The profile on top, tabs under it, the list on the left and the counts on the right.
  put(detail, el('div', {class: 'tl-profile'}, avatar(me.athlete_id, 'tl-avatar tl-avatar-xl'), el('div', {}, el('h3', {class: 'tl-profile-name'}, me.name), self?.clubs?.length ? el('p', {class: 'muted'}, self.clubs.join(' · ')) : el('p', {class: 'muted'}, 'Times in ' + me.time_zone)),
      weeks),
    el('div', {class: 'tl-people'}, el('div', {class: 'tl-people-main' + (tab[0] === 'tags' ? ' tl-people-wide' : '')},
        el('div', {class: 'tl-tabs', role: 'tablist'}, TABS.map(t => el('a', {role: 'tab', href: '#/people/' + t[0], 'data-tab': t[0], 'aria-selected': String(t === tab), onclick: e => { e.preventDefault(); go('people/' + t[0]); }}, t[1] + ' (' + count(t) + ')'))),
        ...[tab[0] === 'tags' ? [el('p', {class: 'muted tl-pad'}, 'Someone added you to their activity. If you accept, you are shown on their page to an audience you cannot see.'), tags.length ? null : el('p', {class: 'empty'}, 'No tags.'),
    tags.map(t => card(avatar(t.athlete_id), el('h3', {'data-tag-id': t.tag_id}, t.athlete_name + ': ' + t.their_activity.title, chip(t.x_status)),
      el('p', {class: 'muted'}, [SPORT[t.their_activity.sport], t.their_activity.local_date, t.their_activity.start_place_id ? 'from ' + place(t.their_activity.start_place_id) : null, 'received ' + when(t.received_at)].filter(Boolean).join(' · ')),
      buttons(t.x_status === 'pending' && act('Accept tag', 'tags.respond', () => ({heading: 'Appear on “' + t.their_activity.title + '”?', note: 'You cannot see who that page is shown to.', submit: 'Accept', build: () => ({name: 'tags.respond', args: {id: t.tag_id, answer: 'accepted'}})})),
        ['pending', 'accepted'].includes(t.x_status) && act(t.x_status === 'accepted' ? 'Take back' : 'Decline tag', 'tags.respond', () => ({heading: t.x_status === 'accepted' ? 'Take back your acceptance of “' + t.their_activity.title + '”?' : 'Decline the tag on “' + t.their_activity.title + '”?',
          note: t.x_status === 'accepted' ? 'You stop being shown on that page. The tag then reads declined and cannot be accepted again.' : null, submit: t.x_status === 'accepted' ? 'Take back' : 'Decline', build: () => ({name: 'tags.respond', args: {id: t.tag_id, answer: 'declined'}})})))))]
          : group(tab[1], tab[2])].flat(Infinity).filter(Boolean)),
      el('aside', {class: 'tl-people-side'}, el('div', {class: 'tl-sidebox'}, el('h3', {}, 'Social Stats'), el('div', {class: 'tl-social'}, el('div', {}, el('p', {class: 'muted'}, 'Followers'), el('p', {class: 'tl-side-n', id: 'follower-count'}, String(me.follower_count))),
            el('div', {}, el('p', {class: 'muted'}, 'Waiting for an answer'), el('p', {class: 'tl-side-n', id: 'pending-count'}, String(me.pending_requests))))),
        el('div', {class: 'tl-sidebox'}, el('h3', {}, 'Follow requests'), el('p', {class: 'muted'}, me.follow_approval === 'required' ? 'You approve each request.' : 'Anyone who asks is accepted at once.'),
          el('p', {}, el('a', {href: '#/privacy', onclick: e => { e.preventDefault(); go('privacy'); }}, 'Privacy settings'))),
        el('div', {class: 'tl-sidebox'}, el('h3', {}, 'Who follows you'), el('div', {class: 'tl-faces'}, athletes.filter(a => a.x_status === 'accepted').slice(0, 12).map(a => avatar(a.athlete_id))),
          el('p', {class: 'muted'}, 'An accepted follower sees every activity you set to Followers.')),
        el('div', {class: 'tl-sidebox'}, el('h3', {}, 'Tags'), el('p', {class: 'tl-side-n'}, String(tags.filter(t => t.x_status === 'pending').length), el('small', {}, ' waiting for an answer')),
          el('p', {class: 'muted'}, 'A tag puts you on someone else\'s activity.'), el('p', {}, el('a', {href: '#/people/tags', onclick: e => { e.preventDefault(); go('people/tags'); }}, 'See tags'))))));
}

async function showChallenges() {
  const all = (await call('challenges.list')).challenges.reverse(), challenges = all.filter(c => !state.challengeSport || c.sports.includes(state.challengeSport));
  const short = c => c.metric === 'distance_m' ? Math.round(c.goal / 1000) + ' km' : c.metric === 'moving_s' ? Math.round(c.goal / 3600) + ' h' : c.metric === 'elevation_gain_m' ? c.goal + ' m' : c.goal + '×';
  // One card per challenge: its banner and state, name, what counts and when, progress against the goal, the leaderboard total, and the one action open to the athlete.
  const dates = c => dayShort(c.starts_at) + ' to ' + dayShort(new Date(Date.parse(c.ends_at) - 1000).toISOString());
  const what = c => (c.metric === 'count' ? 'Log ' + c.goal + ' activities' : c.metric === 'moving_s' ? 'Be active for ' + amount(c.metric, c.goal).replace(' h', ' hours') : c.metric === 'elevation_gain_m' ? 'Climb a total of ' + c.goal.toLocaleString('en-US') + ' m' : 'Cover a total of ' + Math.round(c.goal / 1000) + ' km') + ' · ' + c.sports.map(s => SPORT[s]).join(', ');
  const badge = c => el('span', {class: 'tl-hex', 'aria-hidden': 'true'}, short(c));
  const join = c => !c.joined && c.x_status !== 'ended' && act('Join Challenge', 'challenges.join', () => ({heading: 'Join “' + c.name + '”?', note: c.has_leaderboard ? 'Other participants will see your leaderboard total: ' + amount(c.metric, c.leaderboard_total) + '.' : 'This challenge has no leaderboard.',
    submit: 'Join', build: () => ({name: 'challenges.join', args: {id: c.challenge_id}})}), true);
  const leave = c => c.joined && c.x_status !== 'ended' && act('Leave', 'challenges.leave', () => ({heading: 'Leave “' + c.name + '”?', submit: 'Leave', build: () => ({name: 'challenges.leave', args: {id: c.challenge_id}})}));
  const fact = (glyph, text) => el('p', {class: 'tl-fact'}, icon(glyph, 16), el('span', {}, text));
  // One card per challenge: its badge over the banner, the name, what counts and when, progress against the goal, the leaderboard total, and the one action open to the athlete.
  const tile = c => el('article', {class: 'tl-card'},
    el('div', {class: 'tl-card-art'}, badge(c), banner(c), el('span', {class: 'tl-states'}, chip(c.x_status), c.joined ? chip('joined') : null, c.completed ? chip('completed') : null)),
    el('h3', {'data-challenge-id': c.challenge_id}, c.name),
    fact('target', what(c)), fact('calendar', dates(c)),
    el('div', {class: 'tl-bar', 'aria-hidden': 'true'}, css(el('span', {}), {width: Math.min(100, Math.round(100 * c.progress / c.goal)) + '%'})),
    el('p', {}, 'Progress: ' + amount(c.metric, c.progress) + ' (' + amount(c.metric, c.remaining) + ' to go), ' + c.qualifying_activities + ' activities'),
    el('p', {}, c.has_leaderboard ? 'Leaderboard: ' + amount(c.metric, c.leaderboard_total) + (c.joined ? ', shown to participants' : ', shown only if you join') : 'No leaderboard'),
    buttons(join(c), leave(c)));
  const group = (label, rows, kind) => rows.length ? [el('h3', {class: 'tl-section-' + kind + ' tl-section'}, label + ' (' + rows.length + ')'), el('div', {class: 'tl-cards'}, rows.map(tile))] : [];
  const open = challenges.filter(c => c.x_status !== 'ended'), lead = open.find(c => c.joined) || open[0];
  collection.replaceChildren();
  // On top, one challenge in full: a card with its badge, name, facts and button, beside its picture.
  put(detail, lead ? el('div', {class: 'tl-lead', 'data-lead': lead.challenge_id}, el('div', {class: 'tl-lead-text'}, badge(lead), el('p', {class: 'tl-lead-name'}, lead.name), fact('target', what(lead)),
      fact('trophy', lead.joined ? 'You are in: ' + amount(lead.metric, lead.progress) + ' so far, ' + amount(lead.metric, lead.remaining) + ' to go.' : lead.has_leaderboard ? 'Has a leaderboard among participants.' : 'No leaderboard.'), fact('calendar', dates(lead)), buttons(join(lead), leave(lead))), banner(lead)) : null,
    el('div', {class: 'tl-chips', role: 'group', 'aria-label': 'Sport'}, [['', 'All sports'], ...Object.entries(SPORT)].map(([value, label]) => el('button', {type: 'button', 'data-sport': value || 'all', 'aria-pressed': String(state.challengeSport === value),
      onclick: () => { state.challengeSport = value; remember('tl-challenge-sport', value); refresh(); }}, value ? icon(value, 18) : null, label))),
    el('p', {class: 'tl-note'}, 'Progress counts every activity of yours that qualifies. A leaderboard counts only activities that are visible to everyone and came from the watch, so the two totals can differ.'),
    group('Your challenges', open.filter(c => c.joined), 'joined'), group('Open to join', open.filter(c => !c.joined), 'open'), group('Ended', challenges.filter(c => c.x_status === 'ended'), 'ended'),
    challenges.length ? null : el('p', {class: 'empty'}, 'No challenge for this sport.'));
}

async function showPrivacy() {
  const a = state.account.account, update = patch => ({name: 'account.update', args: {id: a.account_id, patch}});
  const defaults = () => ({heading: 'Defaults for new activities', fields: [{name: 'visibility', label: 'Visible to', type: 'select', value: a.default_visibility, options: visibilityOptions},
    {name: 'hide', label: 'Hide by default', type: 'checks', value: a.default_hide, options: hideOptions}], build: v => update({default_visibility: v.visibility, default_hide: v.hide})});
  // One setting: its name, what it means, the present value in a box, and the control that changes it.
  const setting = (attrs, name, text, value, ...controls) => el('section', {class: 'tl-setting', ...attrs}, el('h3', {}, name), el('p', {class: 'tl-set-text'}, text), el('div', {class: 'tl-set-box'}, el('p', {class: 'tl-set-label'}, 'Now'), el('p', {class: 'tl-set-value'}, value), buttons(...controls)));
  const zones = a.hidden_zones.map(z => setting({'data-zone-id': z.zone_id}, z.name, 'A hidden zone. Its places are withheld from every audience on every activity, past and future.', z.place_ids.map(place).join(', '),
    act('Remove zone', 'account.update', () => ({heading: 'Remove the zone “' + z.name + '”?', note: 'Its places become visible again on every activity your audiences can see.', submit: 'Remove zone', build: () => update({hidden_zones: a.hidden_zones.filter(x => x.zone_id !== z.zone_id)})}))));
  const cells = [
    setting({id: 'set-0'}, 'New activities', 'The watch uploads each activity with this audience. Changing it does not touch activities that already exist.', WHO[a.default_visibility], act('Change defaults', 'account.update', defaults)),
    setting({}, 'Hidden by default', 'What a new activity withholds from its audience unless you change it on the activity.', a.default_hide.length ? a.default_hide.map(h => HIDES[h]).join(', ') : 'Nothing', act('Change what is hidden', 'account.update', defaults)),
    setting({id: 'set-1'}, 'Follow requests', 'Whether someone who asks to follow you has to wait for your answer.', a.follow_approval === 'required' ? 'You approve each request' : 'Anyone who asks is accepted at once',
      act('Change approval', 'account.update', () => ({heading: 'Who may follow you', fields: [{name: 'approval', label: 'Approval', type: 'select', value: a.follow_approval, options: [['required', 'I approve each request'], ['open', 'Accept everyone at once']]}], build: v => update({follow_approval: v.approval})}))),
    setting({}, 'Followers', 'An accepted follower sees every activity you set to Followers.', a.follower_count + ' followers, ' + a.pending_requests + ' waiting for an answer', el('a', {class: 'tl-linkbtn', href: '#/people', onclick: e => { e.preventDefault(); go('people'); }}, 'Open People')),
    setting({id: 'set-2'}, 'Hidden zones', 'A place inside a zone is withheld from every audience on every activity, past and future. Copies held by companions are not affected.', a.hidden_zones.length + (a.hidden_zones.length === 1 ? ' zone' : ' zones'),
      act('Add zone', 'account.update', () => ({heading: 'Add a hidden zone', fields: [{name: 'name', label: 'Name'}, {name: 'place', label: 'Place', type: 'select', value: '', options: [...state.places.values()].filter(p => !p.zone_id).map(p => [p.place_id, p.name + ' · ' + p.area])}],
        build: v => update({hidden_zones: [...a.hidden_zones, {zone_id: 'zone-' + v.place.replace(/^plc-/, ''), name: v.name.trim(), place_ids: [v.place]}]})}), true)),
    ...zones];
  const rows = []; for (let k = 0; k < cells.length; k += 2) rows.push(el('div', {class: 'tl-setrow'}, cells[k], cells[k + 1] || el('section', {class: 'tl-setting tl-setting-none'})));
  collection.replaceChildren();
  put(detail, el('div', {class: 'tl-privacy'}, el('nav', {class: 'tl-menu', 'aria-label': 'Settings'}, ['New activities', 'Follow requests', 'Hidden zones'].map((t, n) => el('a', {href: '#/privacy', 'data-setting': String(n), 'aria-current': n === (state.setting || 0) ? 'true' : null, onclick: e => { e.preventDefault(); state.setting = n;
      for (const a of e.currentTarget.parentNode.children) { if (a === e.currentTarget) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
      for (const x of document.querySelectorAll('.tl-setting[data-shown]')) x.removeAttribute('data-shown'); const target = document.getElementById('set-' + n); target?.setAttribute('data-shown', 'true'); target?.scrollIntoView({block: 'center'}); }}, t))),
    el('div', {class: 'tl-settings'}, el('h3', {class: 'tl-settings-title'}, 'Privacy controls'), rows)));
}


const noteRow = n => el('article', {class: 'tl-note-row'}, n.athlete_id ? avatar(n.athlete_id) : el('span', {class: 'tl-note-dot', 'aria-hidden': 'true'}), el('div', {}, el('p', {'data-notification-id': n.notification_id}, n.text), el('p', {class: 'muted'}, KIND[n.kind] + ' · ' + when(n.at))));
async function showNotifications() {
  // The log is read newest first, a page at a time; "Show older" lengthens the list.
  const total = (await call('notifications.list', {limit: 1})).total, from = Math.max(0, total - state.shown), rows = (await call('notifications.list', {limit: Math.min(100, total - from) || 1, offset: from})).notifications;
  let list = rows; for (let got = rows.length; got < total - from; got = list.length) list = list.concat((await call('notifications.list', {limit: 100, offset: from + got})).notifications);
  collection.replaceChildren();
  put(detail, el('p', {class: 'tl-count', 'data-total': String(total)}, 'Showing the newest ' + list.length + ' of ' + total), list.length ? [...list].reverse().map(noteRow) : el('p', {class: 'empty'}, 'No notifications.'),
    from > 0 ? el('button', {type: 'button', id: 'older', class: 'tl-older', onclick: () => { state.shown += 25; refresh(); }}, 'Show older') : null);
}
// The address decides the page. An unknown or empty address opens the training log.
function readAddress() {
  const [view, id] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  state.view = view === 'activities' && id ? 'activity' : VIEWS.some(v => v[0] === view) ? view : 'log'; state.id = id || null; if (state.view === 'log' && state.id !== 'deleted') state.id = null;
}
async function refresh() {
  try {
    say('Loading…'); readAddress();
    state.tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    state.account = await call('account.get');
    state.places = new Map((await call('places.list')).places.map(p => [p.place_id, p]));
    state.athletes = new Map((await every('athletes.list', 'athletes')).map(a => [a.athlete_id, a]));
    if (state.month === null) state.month = localInput(state.account.now).slice(0, 7);   // the log opens on the current month of the App's clock
    const shown = state.view === 'activity' ? 'log' : state.view, current = VIEWS.find(v => v[0] === shown), me = state.account.account;
    title.textContent = state.view === 'activity' ? 'Activity' : current[1]; title.hidden = ['log', 'activity', 'people'].includes(state.view);
    nav.replaceChildren(...VIEWS.slice(0, 3).map(([id, label]) => el('button', {type: 'button', 'data-view': id, 'aria-current': id === shown ? 'page' : false, onclick: () => go(id)}, el('span', {}, label))));
    // The bell opens the newest notifications; the portrait opens the account's menu; the plus adds an activity by hand, on every page.
    const latest = (await call('notifications.list', {limit: 1})).total, drop = el('div', {class: 'tl-drop', hidden: true}), menu = el('div', {class: 'tl-drop tl-menu-drop', id: 'who-menu', hidden: true});
    bell.replaceChildren(el('button', {type: 'button', id: 'bell', 'aria-label': 'Notifications', 'aria-expanded': 'false', onclick: async e => { drop.hidden = !drop.hidden; menu.hidden = true; e.currentTarget.setAttribute('aria-expanded', String(!drop.hidden));
        if (!drop.hidden) put(drop, [...(await call('notifications.list', {limit: 6, offset: Math.max(0, latest - 6)})).notifications].reverse().map(noteRow), el('button', {type: 'button', 'data-view': 'notifications', class: 'tl-all', onclick: () => go('notifications')}, 'See all ' + latest)); }},
      icon('bell', 22), el('span', {class: 'tl-bell-n'}, String(latest))), drop);
    put(menu, el('p', {class: 'tl-menu-name'}, me.name), el('button', {type: 'button', 'data-view': 'privacy', 'aria-current': shown === 'privacy' ? 'page' : false, onclick: () => go('privacy')}, 'Privacy settings'),
      el('button', {type: 'button', 'data-view': 'notifications', onclick: () => go('notifications')}, 'Notifications'), el('button', {type: 'button', id: 'refresh', onclick: refresh}, icon('reload', 16), ' Read again from the App'));
    who.replaceChildren(el('button', {type: 'button', id: 'who', class: 'tl-whobtn', 'aria-label': 'Account menu of ' + me.name, 'aria-expanded': 'false', 'aria-controls': 'who-menu', onclick: e => { menu.hidden = !menu.hidden; drop.hidden = true; e.currentTarget.setAttribute('aria-expanded', String(!menu.hidden)); }},
      avatar(me.athlete_id), icon('down', 14)), menu);
    const add = act('Add activity', 'activities.create', () => ({heading: 'Add an activity by hand', note: 'It must have ended already and must not overlap another activity. It gets your default visibility unless you choose one.',
      fields: [{name: 'title', label: 'Title (blank for an automatic one)'}, ...measureFields(), {name: 'visibility', label: 'Who can see it', type: 'select', value: state.account.account.default_visibility, options: visibilityOptions}],
      build: v => ({name: 'activities.create', args: {activity: {...measureValues(v), ...(blank(v.title) ? {title: blank(v.title)} : {}), visibility: v.visibility}}})}));
    if (add) { add.replaceChildren(icon('plus', 20), el('span', {class: 'tl-sr'}, 'Add activity')); add.classList.add('tl-plus'); add.title = 'Add an activity by hand'; }
    globalActions.replaceChildren(...[add].filter(Boolean));
    workspace.classList.add('tl-one'); collection.hidden = true; detail.classList.toggle('tl-wide', ['challenges', 'log', 'people', 'privacy'].includes(shown) && state.view !== 'activity'); document.body.dataset.view = state.view;
    await ({log: showLog, activity: showActivity, people: showPeople, challenges: showChallenges, privacy: showPrivacy, notifications: showNotifications})[state.view]();
    document.title = (state.view === 'activity' ? (detail.querySelector('h3')?.firstChild?.textContent || 'Activity') : current[1]) + ' · Tarnloop · PALE';
    say('Signed in as ' + me.name + ' · App time ' + when(state.account.now) + ' (' + zone() + ')');
  } catch (e) { say(e.message, true); }
}
document.title = 'Tarnloop · PALE'; document.body.dataset.app = APP;
document.querySelector('#app').replaceChildren(el('div', {class: 'tl-page'},
  el('header', {class: 'tl-top'}, el('div', {class: 'tl-top-in'}, el('a', {class: 'tl-brand', href: '#/log', onclick: e => { e.preventDefault(); go('log'); }}, el('img', {class: 'tl-mark', src: '/favicon.svg', alt: ''}), el('h1', {}, 'Tarnloop')), el('button', {type: 'button', id: 'find', class: 'tl-find', 'aria-label': 'Search your activities', title: 'Search your activities', onclick: () => { go('log'); setTimeout(() => document.querySelector('input[name=keywords]')?.focus(), 400); }}, icon('search', 20)), nav,
    el('div', {class: 'tl-tools'}, bell, who, globalActions))),
  el('main', {class: 'tl-main'}, el('div', {class: 'tl-head'}, title), workspace), el('footer', {class: 'tl-foot'}, status)), dialog);
addEventListener('hashchange', refresh);
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + '#/log'); ({csrf: state.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: state.csrf} = await request('/session'));
    try { pictures = new Set(await (await fetch('/pics/index.json')).json()); } catch { pictures = null; }
    await refresh();
  } catch (e) { say(e.message, true); }
})();
