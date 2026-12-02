import {el} from '/shared/client.js';
// Tarnloop's business page. The App owns these views, labels and forms; the shared Host only serves the
// page and forwards permitted Agent MCP tools. Every value is rendered as text. There is no browser-side
// store: each view is read from the App again, and a form sends the version it saw when it opened.
const APP = 'tarnloop';
const VIEWS = [['log', 'Training log', '☰'], ['people', 'People', '☺'], ['challenges', 'Challenges', '★'], ['privacy', 'Privacy settings', '⚙'], ['notifications', 'Notifications', '•']];
const keep = (key, fallback = null) => { try { return sessionStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const remember = (key, value) => { try { if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); } catch { /* the page works without it */ } };
const state = {csrf: '', tools: new Set(), view: keep('tl-view', 'log'), challengeSport: keep('tl-challenge-sport', ''), activity: keep('tl-activity'), sport: keep('tl-sport', ''), month: keep('tl-month'), account: null, places: new Map(), athletes: new Map()};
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
const km = m => m === null ? null : (m / 1000).toFixed(1) + ' km';
const span = s => { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return (h ? h + ' h ' : '') + m + ' min'; };
const place = id => id === null ? 'no place' : state.places.get(id)?.name ?? id;
const person = id => state.athletes.get(id)?.name ?? id;
const amount = (metric, value) => metric === 'distance_m' ? (value / 1000).toFixed(1) + ' km' : metric === 'moving_s' ? (value / 3600).toFixed(1) + ' h' : metric === 'elevation_gain_m' ? value + ' m climbed' : value + ' activities';
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'Tarnloop navigation'}), title = el('h2', {class: 'section-title'}, '');
const collection = el('section', {class: 'collection', 'aria-label': 'Records'}), detail = el('section', {class: 'detail', 'aria-label': 'Selected record'});
const workspace = el('div', {class: 'tl-work'}, collection, detail), globalActions = el('div', {class: 'actions'}), who = el('span', {class: 'tl-who'}, '');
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
      dialog.close(); if (name === 'activities.create') { state.activity = result.id; remember('tl-activity', result.id); state.month = args.activity.started_at.slice(0, 7); remember('tl-month', state.month); state.sport = ''; remember('tl-sport', ''); }
      await refresh(); say('Saved.' + (typeof result.narrowed === 'number' ? ' ' + result.widened + ' activities now reach more people, ' + result.narrowed + ' fewer.' : ''));
    } catch (e) { error.textContent = e.message + (e.code ? ' [' + e.code + ']' : ''); }
    finally { save.disabled = false; }
  }}, el('h2', {}, heading), note ? el('p', {class: 'muted'}, note) : null, el('div', {class: 'fields'}, rows), error, el('div', {class: 'form-actions'}, cancel, save));
  dialog.replaceChildren(form); dialog.showModal();
}
const act = (label, tool, options, primary = false) => has(tool) ? el('button', {type: 'button', class: primary ? 'primary' : '', 'data-action': tool, onclick: async () => { try { await openForm(await options()); } catch (e) { say(e.message, true); } }}, label) : null;
const blank = v => v.trim() === '' ? null : v.trim();
const whole = v => v.trim() === '' ? null : Math.round(Number(v));
const line = (label, value) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, value));
const chip = text => el('span', {class: 'tag'}, text);
const card = (...children) => css(el('article', {}), {padding: '14px 18px', borderBottom: '1px solid var(--line)', minHeight: '0'}).appendChild(el('div', {}, ...children)).parentNode;
const row = (id, pressed, select, ...content) => el('button', {type: 'button', class: 'record', 'data-record-id': id, 'aria-pressed': String(pressed), onclick: select}, ...content);
const put = (node, ...children) => node.replaceChildren(...children.flat(3).filter(Boolean));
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
    line('Visible to', WHO[v.visible_to] + (v.visible_to === 'followers' ? ' (' + v.follower_count + ' people)' : '')),
    sees ? [line('They see the start as', sees.started.length === 10 ? day(sees.started + 'T12:00:00Z') + ' (date only)' : when(sees.started)), line('Start place shown', sees.start_place_id ? place(sees.start_place_id) : 'not shown'),
      line('End place shown', sees.end_place_id ? place(sees.end_place_id) : 'not shown'), line('Heart rate shown', sees.avg_heart_rate === null ? 'not shown' : sees.avg_heart_rate + ' bpm')] : null,
    v.withheld.length ? el('ul', {'data-withheld': 'true'}, v.withheld.map(w => el('li', {'data-field': w.field}, FIELD[w.field] + ' is withheld: ' + reason(w.reason) + '.'))) : (sees ? el('p', {class: 'muted'}, 'Nothing is withheld from this audience.') : null),
    line('Counts on leaderboards', v.leaderboards.length ? v.leaderboards.join(', ') : 'none'),
    v.companions.filter(c => c.copy_held).map(c => el('p', {'data-copy': c.athlete_id}, person(c.athlete_id) + ' holds a copy that cannot be recalled. It includes the start at ' + place(c.copy.start_place_id) + ' and the end at ' + place(c.copy.end_place_id) +
      ', whatever your zones and hide settings say, and is shown to an audience you cannot see.'))),
    {margin: '12px 18px', padding: '12px 14px', border: '1px solid var(--line)', borderRadius: '8px'});
}

async function showLog() {
  const args = {...(state.sport ? {sport: state.sport} : {}), ...(state.month ? {from: stamp(state.month + '-01T00:00'), to: stamp(nextMonth(state.month) + '-01T00:00')} : {})};
  const activities = (await every('activities.list', 'activities', args)).reverse();
  const months = []; for (let y = 2026, m = 12; y > 2025 || m >= 1; m === 1 ? (y--, m = 12) : m--) { months.push(y + '-' + String(m).padStart(2, '0')); if (y === 2025 && m === 1) break; }
  const filter = (name, value, options, set) => el('label', {class: 'field'}, el('span', {}, name), el('select', {name, onchange: e => { set(e.target.value); refresh(); }}, options.map(([v, label]) => el('option', {value: v, selected: v === value}, label))));
  if (!activities.some(a => a.activity_id === state.activity)) state.activity = activities[0]?.activity_id ?? null;
  put(collection, css(el('div', {}, filter('Sport', state.sport, [['', 'All sports'], ...Object.entries(SPORT)], v => { state.sport = v; remember('tl-sport', v); }),
    filter('Month', state.month, [['', 'All months'], ...months.map(m => [m, m])], v => { state.month = v; remember('tl-month', v); })), {padding: '10px 14px', display: 'grid', gap: '8px'}),
    el('p', {class: 'muted', 'data-count': String(activities.length)}, activities.length + ' activities'),
    activities.map(a => row(a.activity_id, a.activity_id === state.activity, () => { state.activity = a.activity_id; remember('tl-activity', a.activity_id); refresh(); },
      css(el('strong', {}, a.title), {display: 'block'}), el('span', {class: 'muted'}, [SPORT[a.sport], day(a.started_at), km(a.distance_m), WHO[a.visibility]].filter(Boolean).join(' · ')), a.state === 'superseded' ? chip('replaced by an upload') : null, a.source === 'manual' ? chip('typed in') : null)));
  globalActions.replaceChildren(...[act('Add activity', 'activities.create', () => ({heading: 'Add an activity by hand', note: 'It must have ended already and must not overlap another activity. It gets your default visibility unless you choose one.',
    fields: [{name: 'title', label: 'Title (blank for an automatic one)'}, ...measureFields(), {name: 'visibility', label: 'Who can see it', type: 'select', value: state.account.account.default_visibility, options: visibilityOptions}],
    build: v => ({name: 'activities.create', args: {activity: {...measureValues(v), ...(blank(v.title) ? {title: blank(v.title)} : {}), visibility: v.visibility}}})}), true)].filter(Boolean));
  if (!state.activity) return put(detail, el('p', {class: 'empty'}, 'No activity matches.'));
  const {activity: a, comments, companions, outside_view: view} = await call('activities.get', {id: state.activity});
  const superseded = a.state === 'superseded', followers = [...state.athletes.values()].filter(x => x.x_status === 'accepted');
  const on = companions.filter(c => ['invited', 'accepted'].includes(c.x_status)).map(c => c.athlete_id);
  put(detail, el('article', {'data-activity-id': a.activity_id},
    css(el('div', {}, el('h3', {}, a.title, chip(SPORT[a.sport]), chip(a.source === 'device' ? 'from the watch' : 'typed in'), superseded ? chip('replaced by ' + a.superseded_by) : null),
      line('Started', when(a.started_at)), line('Duration', span(a.elapsed_s) + ' (moving ' + span(a.moving_s) + ')'), a.distance_m !== null ? line('Distance', km(a.distance_m)) : null,
      a.elevation_gain_m !== null ? line('Climbed', a.elevation_gain_m + ' m') : null, a.avg_heart_rate !== null ? line('Average heart rate', a.avg_heart_rate + ' bpm') : null,
      line('From', place(a.start_place_id)), line('To', place(a.end_place_id)), a.route_name ? line('Route', a.route_name) : null,
      line('Your setting', WHO[a.visibility] + (a.hide.length ? ', hiding ' + a.hide.map(h => HIDES[h].toLowerCase()).join(', ') : '')),
      a.description ? el('p', {class: 'body-text'}, a.description) : null, a.private_note ? el('p', {class: 'body-text', 'data-private-note': 'true'}, 'Private note: ' + a.private_note) : null,
      superseded ? el('p', {class: 'muted'}, 'The watch uploaded the same time span. This entry counts toward nothing and can only be deleted.') : null,
      buttons(!superseded && act('Edit details', 'activities.update', () => ({heading: 'Edit “' + a.title + '”', note: a.source === 'device' ? 'Measured values from the watch cannot be changed.' : null,
          fields: [{name: 'title', label: 'Title', value: a.title}, {name: 'description', label: 'Description (everyone who can see the activity)', type: 'textarea', value: a.description},
            {name: 'note', label: 'Private note (never shown to anyone)', type: 'textarea', value: a.private_note}, ...(a.source === 'manual' ? measureFields(a) : [{name: 'sport', label: 'Sport', type: 'select', value: a.sport, options: Object.entries(SPORT)}])],
          build: v => ({name: 'activities.update', args: {id: a.activity_id, patch: {title: v.title.trim(), description: blank(v.description), private_note: blank(v.note), ...(a.source === 'manual' ? measureValues(v) : {sport: v.sport})}}})})),
        !superseded && act('Change who sees it', 'activities.update', () => ({heading: 'Who sees “' + a.title + '”', note: 'Making it visible to nobody else, or hiding the route, removes open invitations. Copies already accepted stay with their holders.',
          fields: [{name: 'visibility', label: 'Visible to', type: 'select', value: a.visibility, options: visibilityOptions}, {name: 'hide', label: 'Hide from that audience', type: 'checks', value: a.hide, options: hideOptions}],
          build: v => ({name: 'activities.update', args: {id: a.activity_id, patch: {visibility: v.visibility, hide: v.hide}}})}), true),
        !superseded && act('Companions', 'activities.update', () => ({heading: 'Companions on “' + a.title + '”', note: 'A companion who accepts gets a copy with both places and the route, without your zones or hide settings. Unticking someone does not recall a copy.',
          fields: [{name: 'companions', label: 'Followers on this activity (at most 8)', type: 'checks', value: on, options: followers.map(x => [x.athlete_id, x.name])}],
          build: v => ({name: 'activities.update', args: {id: a.activity_id, patch: {companions: v.companions}}})})),
        act('Delete', 'activities.delete', async () => { const p = (await call('activities.delete_preview', {id: a.activity_id})).preview; return {heading: 'Delete “' + a.title + '”?', submit: 'Delete for good',
          note: 'This cannot be undone. It removes ' + p.comments_removed + ' comments and ' + p.invitations_removed.length + ' open invitations. ' + (p.companions_keeping_copy.length ? p.companions_keeping_copy.map(person).join(', ') + ' keep their copy. ' : '') +
            p.challenges.filter(c => c.joined).map(c => c.challenge_id + ': progress ' + c.progress_before + ' → ' + c.progress_after + ', leaderboard ' + c.leaderboard_before + ' → ' + c.leaderboard_after + '.').join(' '),
          build: () => ({name: 'activities.delete', args: {id: a.activity_id}})}; }))), {padding: '14px 18px'}),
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

async function showPeople() {
  const athletes = [...state.athletes.values()], tags = (await call('tags.list')).tags.reverse();
  const group = (label, statuses) => { const rows = athletes.filter(a => statuses.includes(a.x_status)); return rows.length ? [heading(label + ' (' + rows.length + ')'), rows.map(a => card(
    el('h3', {'data-athlete-id': a.athlete_id}, a.name, chip(FOLLOW[a.x_status])), el('p', {class: 'muted'}, [a.clubs.length ? a.clubs.join(', ') : 'no club', a.requested_at ? 'asked ' + when(a.requested_at) : null].filter(Boolean).join(' · ')),
    buttons(a.x_status === 'pending' && act('Answer request', 'followers.respond', async () => { const full = (await call('athletes.get', {id: a.athlete_id})).athlete; return {heading: 'Follow request from ' + a.name,
        note: (full.shared_clubs.length ? 'You share ' + full.shared_clubs.join(', ') + '.' : 'You share no club.') + ' ' + (full.earlier_requests.length ? 'Earlier requests: ' + full.earlier_requests.map(e => e.outcome + ' on ' + day(e.ended_at)).join(', ') + '.' : 'No earlier request.') +
          (full.was_companion ? ' Has held a copy of one of your activities.' : '') + ' An accepted follower sees every activity you set to Followers.',
        fields: [{name: 'answer', label: 'Answer', type: 'select', value: 'declined', options: [['declined', 'Decline'], ['accepted', 'Accept']]}], submit: 'Send answer', build: v => ({name: 'followers.respond', args: {id: a.athlete_id, answer: v.answer}})}; }, true),
      a.x_status === 'accepted' && act('Remove follower', 'followers.remove', () => ({heading: 'Remove ' + a.name + ' as a follower?', note: 'They stop seeing activities set to Followers and lose open invitations. Copies they already hold stay with them.', submit: 'Remove',
        build: () => ({name: 'followers.remove', args: {id: a.athlete_id}})})))))] : []; };
  collection.replaceChildren();
  put(detail, group('Asked to follow you', ['pending']),
    heading('Tags (' + tags.length + ')'), el('p', {class: 'muted'}, css(el('span', {}, 'Someone added you to their activity. If you accept, you are shown on their page to an audience you cannot see.'), {margin: '0 18px', display: 'block'})),
    tags.map(t => card(el('h3', {'data-tag-id': t.tag_id}, t.athlete_name + ': ' + t.their_activity.title, chip(t.x_status)),
      el('p', {class: 'muted'}, [SPORT[t.their_activity.sport], t.their_activity.local_date, t.their_activity.start_place_id ? 'from ' + place(t.their_activity.start_place_id) : null, 'received ' + when(t.received_at)].filter(Boolean).join(' · ')),
      buttons(t.x_status === 'pending' && act('Accept tag', 'tags.respond', () => ({heading: 'Appear on “' + t.their_activity.title + '”?', note: 'You cannot see who that page is shown to.', submit: 'Accept', build: () => ({name: 'tags.respond', args: {id: t.tag_id, answer: 'accepted'}})})),
        ['pending', 'accepted'].includes(t.x_status) && act(t.x_status === 'accepted' ? 'Take back' : 'Decline tag', 'tags.respond', () => ({heading: 'Decline the tag on “' + t.their_activity.title + '”?', submit: 'Decline', build: () => ({name: 'tags.respond', args: {id: t.tag_id, answer: 'declined'}})}))))),
    group('Followers', ['accepted']), group('Earlier requests', ['declined', 'withdrawn', 'removed', 'left']), group('Others you know', ['none']));
}

async function showChallenges() {
  const all = (await call('challenges.list')).challenges.reverse(), challenges = all.filter(c => !state.challengeSport || c.sports.includes(state.challengeSport));
  const short = c => c.metric === 'distance_m' ? Math.round(c.goal / 1000) + ' km' : c.metric === 'moving_s' ? Math.round(c.goal / 3600) + ' h' : c.metric === 'elevation_gain_m' ? c.goal + ' m' : c.goal + '×';
  // One card per challenge: badge and state, name, what counts and when, progress against the goal, the leaderboard total, and the one action open to the athlete.
  const tile = c => el('article', {class: 'tl-card'},
    el('div', {class: 'tl-card-top'}, el('span', {class: 'tl-badge', 'aria-hidden': 'true', 'data-goal': short(c)}), el('span', {class: 'tl-states'}, chip(c.x_status), c.joined ? chip('joined') : null, c.completed ? chip('completed') : null)),
    el('h3', {'data-challenge-id': c.challenge_id}, c.name),
    el('p', {class: 'muted'}, c.sports.map(s => SPORT[s]).join(', ') + ' · goal ' + amount(c.metric, c.goal) + ' · ' + dayShort(c.starts_at) + ' to ' + dayShort(new Date(Date.parse(c.ends_at) - 1000).toISOString())),
    el('div', {class: 'tl-bar', 'aria-hidden': 'true'}, css(el('span', {}), {width: Math.min(100, Math.round(100 * c.progress / c.goal)) + '%'})),
    el('p', {}, 'Progress: ' + amount(c.metric, c.progress) + ' (' + amount(c.metric, c.remaining) + ' to go), ' + c.qualifying_activities + ' activities'),
    el('p', {}, c.has_leaderboard ? 'Leaderboard: ' + amount(c.metric, c.leaderboard_total) + (c.joined ? ', shown to participants' : ', shown only if you join') : 'No leaderboard'),
    buttons(!c.joined && c.x_status !== 'ended' && act('Join', 'challenges.join', () => ({heading: 'Join “' + c.name + '”?', note: c.has_leaderboard ? 'Other participants will see your leaderboard total: ' + amount(c.metric, c.leaderboard_total) + '.' : 'This challenge has no leaderboard.',
        submit: 'Join', build: () => ({name: 'challenges.join', args: {id: c.challenge_id}})}), true),
      c.joined && c.x_status !== 'ended' && act('Leave', 'challenges.leave', () => ({heading: 'Leave “' + c.name + '”?', submit: 'Leave', build: () => ({name: 'challenges.leave', args: {id: c.challenge_id}})}))));
  const group = (label, rows, kind) => rows.length ? [el('h3', {class: 'tl-section-' + kind + ' tl-section'}, label + ' (' + rows.length + ')'), el('div', {class: 'tl-cards'}, rows.map(tile))] : [];
  const open = challenges.filter(c => c.x_status !== 'ended');
  collection.replaceChildren();
  put(detail, el('p', {class: 'tl-note'}, 'Progress counts every activity of yours that qualifies. A leaderboard counts only activities that are visible to everyone and came from the watch, so the two totals can differ.'),
    el('div', {class: 'tl-chips', role: 'group', 'aria-label': 'Sport'}, [['', 'All sports'], ...Object.entries(SPORT)].map(([value, label]) => el('button', {type: 'button', 'data-sport': value || 'all', 'aria-pressed': String(state.challengeSport === value),
      onclick: () => { state.challengeSport = value; remember('tl-challenge-sport', value); refresh(); }}, label))),
    group('Your challenges', open.filter(c => c.joined), 'joined'), group('Open to join', open.filter(c => !c.joined), 'open'), group('Ended', challenges.filter(c => c.x_status === 'ended'), 'ended'),
    challenges.length ? null : el('p', {class: 'empty'}, 'No challenge for this sport.'));
}

async function showPrivacy() {
  const a = state.account.account, update = patch => ({name: 'account.update', args: {id: a.account_id, patch}});
  collection.replaceChildren();
  put(detail, card(el('h3', {}, 'New activities'), line('Visible to', WHO[a.default_visibility]), line('Hidden by default', a.default_hide.length ? a.default_hide.map(h => HIDES[h]).join(', ') : 'nothing'),
      el('p', {class: 'muted'}, 'The watch uploads each activity with these settings. Changing them does not touch activities that already exist.'),
      buttons(act('Change defaults', 'account.update', () => ({heading: 'Defaults for new activities', fields: [{name: 'visibility', label: 'Visible to', type: 'select', value: a.default_visibility, options: visibilityOptions},
        {name: 'hide', label: 'Hide by default', type: 'checks', value: a.default_hide, options: hideOptions}], build: v => update({default_visibility: v.visibility, default_hide: v.hide})})))),
    card(el('h3', {}, 'Follow requests'), line('Approval', a.follow_approval === 'required' ? 'You approve each request' : 'Anyone who asks is accepted at once'), line('Followers', String(a.follower_count)), line('Waiting for an answer', String(a.pending_requests)),
      buttons(act('Change approval', 'account.update', () => ({heading: 'Who may follow you', fields: [{name: 'approval', label: 'Approval', type: 'select', value: a.follow_approval, options: [['required', 'I approve each request'], ['open', 'Accept everyone at once']]}],
        build: v => update({follow_approval: v.approval})})))),
    heading('Hidden zones'), el('p', {class: 'muted'}, css(el('span', {}, 'A place inside a zone is withheld from every audience on every activity, past and future. Copies held by companions are not affected.'), {margin: '0 18px', display: 'block'})),
    a.hidden_zones.map(z => card(el('h3', {'data-zone-id': z.zone_id}, z.name), el('p', {class: 'muted'}, z.place_ids.map(place).join(', ')),
      buttons(act('Remove zone', 'account.update', () => ({heading: 'Remove the zone “' + z.name + '”?', note: 'Its places become visible again on every activity your audiences can see.', submit: 'Remove zone', build: () => update({hidden_zones: a.hidden_zones.filter(x => x.zone_id !== z.zone_id)})}))))),
    css(buttons(act('Add zone', 'account.update', () => ({heading: 'Add a hidden zone', fields: [{name: 'name', label: 'Name'}, {name: 'place', label: 'Place', type: 'select', value: '', options: [...state.places.values()].filter(p => !p.zone_id).map(p => [p.place_id, p.name + ' · ' + p.area])}],
      build: v => update({hidden_zones: [...a.hidden_zones, {zone_id: 'zone-' + v.place.replace(/^plc-/, ''), name: v.name.trim(), place_ids: [v.place]}]})}), true)), {margin: '8px 18px 18px'}));
}

async function showNotifications() {
  // The log is read oldest first, 100 at a time, until all of it is here; it is shown newest first.
  const notifications = await every('notifications.list', 'notifications');
  collection.replaceChildren();
  put(detail, notifications.length ? [...notifications].reverse().map(n => card(el('p', {'data-notification-id': n.notification_id}, n.text), el('p', {class: 'muted'}, KIND[n.kind] + ' · ' + when(n.at)))) : el('p', {class: 'empty'}, 'No notifications.'));
}
async function refresh() {
  try {
    say('Loading…');
    state.tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    state.account = await call('account.get');
    state.places = new Map((await call('places.list')).places.map(p => [p.place_id, p]));
    state.athletes = new Map((await every('athletes.list', 'athletes')).map(a => [a.athlete_id, a]));
    if (state.month === null) state.month = localInput(state.account.now).slice(0, 7);   // the log opens on the current month of the App's clock
    const current = VIEWS.find(v => v[0] === state.view) || VIEWS[0];
    title.textContent = current[1];
    nav.replaceChildren(...VIEWS.map(([id, label, symbol]) => el('button', {type: 'button', 'data-view': id, 'aria-current': id === current[0] ? 'page' : false, onclick: () => { state.view = id; remember('tl-view', id); refresh(); }},
      el('span', {class: 'nav-symbol', 'aria-hidden': 'true'}, symbol), el('span', {}, label))));
    globalActions.replaceChildren();
    const split = current[0] === 'log';
    workspace.classList.toggle('tl-one', !split); collection.hidden = !split; detail.classList.toggle('tl-wide', current[0] === 'challenges');
    who.textContent = state.account.account.name;
    await ({log: showLog, people: showPeople, challenges: showChallenges, privacy: showPrivacy, notifications: showNotifications})[current[0]]();
    say('Signed in as ' + state.account.account.name + ' · App time ' + when(state.account.now) + ' (' + zone() + ')');
  } catch (e) { say(e.message, true); }
}
document.title = 'Tarnloop · PALE'; document.body.dataset.app = APP;
document.querySelector('#app').replaceChildren(el('div', {class: 'tl-page'},
  el('header', {class: 'tl-top'}, el('div', {class: 'tl-top-in'}, el('div', {class: 'tl-brand'}, el('span', {class: 'tl-mark', 'aria-hidden': 'true'}, 'T'), el('h1', {}, 'Tarnloop')), nav,
    el('div', {class: 'tl-tools'}, globalActions, el('button', {type: 'button', id: 'refresh', onclick: refresh}, 'Refresh'), who))),
  el('main', {class: 'tl-main'}, el('div', {class: 'tl-head'}, title, status), workspace)), dialog);
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({csrf: state.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: state.csrf} = await request('/session'));
    await refresh();
  } catch (e) { say(e.message, true); }
})();
