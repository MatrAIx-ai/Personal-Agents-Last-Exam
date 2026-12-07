import {el} from '/shared/client.js';
// Wrenboard's business page. The App owns these pages, labels and forms; the shared Host only serves the page and
// forwards permitted Agent MCP tools. Every value is rendered as text. There is no browser-side store: each page is
// read from the App again, and a form sends the version it saw when it opened.
const APP = 'wrenboard';
const VIEWS = [['jobs', 'Jobs', 'briefcase'], ['applications', 'Applications', 'paper'], ['interviews', 'Interviews & offers', 'calendar'], ['messages', 'Messages', 'chat'], ['notifications', 'Notifications', 'bell'], ['profile', 'Me', 'person']];
// Where the page is comes from the address: #/jobs (with ?q=, loc=, mode=, min=, state=, source=, saved=), #/jobs/<posting>,
// #/jobs/<posting>/apply (with ?step=, resume=, v=), #/applications/<application>, #/interviews, #/messages/<thread>,
// #/notifications, #/profile, #/profile/open-to-work and #/credits.
// Reload, back, forward and a pasted link return the same page.
const state = {csrf: '', tools: new Set(), view: 'jobs', id: null, sub: null, filters: {}, apply: {}, limit: 25, account: null, zone: 'America/Chicago', logos: {}};
// What the candidate typed on the application page so far, kept while moving between its steps. It is never stored.
let draft = null;
const FILTERS = ['q', 'loc', 'mode', 'min', 'state', 'source', 'saved'];
const query = (changes = {}) => { const next = {...state.filters, ...changes}, parts = FILTERS.filter(k => next[k]).map(k => k + '=' + encodeURIComponent(next[k])); return parts.length ? '?' + parts.join('&') : ''; };
const go = path => { say('Loading…'); if (location.hash === '#/' + path) refresh(); else location.hash = '#/' + path; };
const link = (path, attributes, ...children) => el('a', {href: '#/' + path, onclick: event => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); go(path); }, ...attributes}, ...children);
const stamp = () => new Intl.DateTimeFormat('en-US', {timeZone: state.zone, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'});
const dayStamp = () => new Intl.DateTimeFormat('en-US', {timeZone: state.zone, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
// Every time is shown in the account's zone, the way the candidate reads it; the stored value keeps its offset.
const when = iso => iso ? stamp().format(new Date(iso)).replace(/ /g, ' ') : '—';
const slotTime = s => dayStamp().format(new Date(s.starts_at)).replace(/ /g, ' ') + ' – ' + new Intl.DateTimeFormat('en-US', {timeZone: state.zone, hour: 'numeric', minute: '2-digit'}).format(new Date(s.ends_at)).replace(/ /g, ' ');
const ago = iso => { const days = Math.floor((Date.parse(state.account.now) - Date.parse(iso)) / 86400000); return days <= 0 ? 'today' : days === 1 ? '1 day ago' : days < 14 ? days + ' days ago' : days < 60 ? Math.floor(days / 7) + ' weeks ago' : Math.floor(days / 30) + ' months ago'; };
const money = n => '$' + n.toLocaleString('en-US');
const salary = p => p.salary_min === null ? 'Salary not stated' : money(p.salary_min) + ' – ' + money(p.salary_max) + ' a year';
const place = p => p.location === MODE[p.work_mode] ? p.location : p.work_mode === 'unknown' ? p.location : p.location + ' (' + MODE[p.work_mode] + ')';
const pay = p => p.salary_min === null ? null : '$' + Math.round(p.salary_min / 1000) + 'K/yr – $' + Math.round(p.salary_max / 1000) + 'K/yr';
const words = code => String(code).replace(/_/g, ' ');
const MODE = {on_site: 'On-site', hybrid: 'Hybrid', remote: 'Remote', unknown: 'Work mode not stated'};
const STATUS = {submitted: 'Submitted', viewed: 'Viewed by employer', in_review: 'In review', interviewing: 'Interviewing', offer: 'Offer', rejected: 'Not selected', closed_by_employer: 'Closed by employer', withdrawn: 'Withdrawn', accepted: 'Accepted'};
const SEARCH = {not_looking: 'Not looking', open_to_recruiters: 'Open to recruiters', open_to_everyone: 'Open to everyone'};
const KIND = {'search.match': 'Saved search', 'posting.closed': 'Posting withdrawn', 'application.updated': 'Application', 'interview.proposed': 'Interview', 'interview.changed': 'Interview', 'offer.received': 'Offer', 'offer.changed': 'Offer', 'message.received': 'Message'};

// Pictures. A federal employer shows the seal of its department, a public-domain picture file listed in /logos/index.json
// (sources and licenses are on the Credits page). Every invented employer has a mark and every person a face tile drawn by
// the page from the name, so two never share one: an invented employer has no real logo to show.
const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag, attributes = {}, ...children) => { const node = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v); node.append(...children); return node; };
const hash = text => { let h = 2166136261; for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return h; };
const initials = name => String(name).split(/[^\p{L}\p{N}]+/u).filter(w => w && !/^(and|of|the)$/i.test(w)).slice(0, 2).map(w => [...w][0].toUpperCase()).join('');
function logo(name, size = 48, federal = false) {
  const h = hash(name), hue = federal ? 215 : h % 360, node = svg('svg', {viewBox: '0 0 48 48', width: size, height: size, class: 'wb-logo', role: 'img', 'aria-label': 'Mark of ' + name},
    svg('rect', {width: 48, height: 48, rx: federal ? 24 : 6, fill: 'hsl(' + hue + ' ' + (federal ? 30 : 48) + '% ' + (federal ? 34 : 30 + (h >>> 9) % 14) + '%)'}));
  if (!federal) node.append((h >>> 4) % 2 ? svg('path', {class: 'wb-logo-a', d: 'M0 48L48 ' + (10 + (h >>> 6) % 20) + 'V48Z', fill: 'hsl(' + ((hue + 40) % 360) + ' 60% 46% / 0.55)'}) : svg('circle', {class: 'wb-logo-b', cx: 38, cy: 10, r: 14 + (h >>> 6) % 8, fill: 'hsl(' + ((hue + 320) % 360) + ' 60% 52% / 0.5)'}));
  node.append(svg('text', {x: 24, y: 30, 'text-anchor': 'middle', fill: '#fff', 'font-size': 17, 'font-weight': 700, 'font-family': 'Arial, sans-serif'}, initials(name)));
  return node;
}
const mark = (employerId, name, size = 48, federal = false) => { const seal = state.logos[employerId];
  return seal ? el('img', {class: 'wb-logo wb-seal', src: '/' + seal.file, width: size, height: size, alt: 'Seal of the ' + seal.department, title: 'Seal of the ' + seal.department}) : logo(name, size, federal); };
const face = (name, size = 40) => svg('svg', {viewBox: '0 0 48 48', width: size, height: size, class: 'wb-face', role: 'img', 'aria-label': 'Picture of ' + name}, svg('circle', {cx: 24, cy: 24, r: 24, fill: 'hsl(' + hash(name) % 360 + ' 42% 42%)'}),
  svg('text', {x: 24, y: 30, 'text-anchor': 'middle', fill: '#fff', 'font-size': 17, 'font-weight': 700, 'font-family': 'Arial, sans-serif'}, initials(name)));
const ICONS = {briefcase: ['M4 8h16v11H4z', 'M9 8V5h6v3', 'M4 13h16'], paper: ['M6 3h9l4 4v14H6z', 'M9 11h7', 'M9 15h7'], calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4'], chat: ['M4 5h16v11H9l-5 4z'], bell: ['M6 17V11a6 6 0 0 1 12 0v6l2 2H4z', 'M10 21h4'],
  person: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21a8 8 0 0 1 16 0'], search: ['M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z', 'M15.5 15.5L21 21'], refresh: ['M20 12a8 8 0 1 1-2.5-5.8', 'M20 4v5h-5'], eye: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  bookmark: ['M6 3h12v18l-6-4-6 4z'], out: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v6H4V6h6'], back: ['M15 5l-7 7 7 7'], check: ['M5 12.5l4.5 4.5L19 7.5'], warn: ['M12 3l10 18H2z', 'M12 10v5', 'M12 18v.5']};
const icon = (name, size = 22) => svg('svg', {viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: 'wb-icon'}, ...ICONS[name].map(d => svg('path', {d})));

const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'Wrenboard navigation'}), finder = el('div', {class: 'wb-finder'}), strip = el('div', {class: 'wb-strip', hidden: true});
const collection = el('section', {class: 'collection', 'aria-label': 'Records'}), detail = el('section', {class: 'detail', 'aria-label': 'Selected record'});
const dialog = el('dialog', {'aria-label': 'Business operation'});
const say = (text, error = false) => { status.textContent = text; if (error) status.dataset.error = 'true'; else delete status.dataset.error; };
const has = name => state.tools.has(APP + '.' + name);
const put = (node, ...children) => node.replaceChildren(...children.flat(Infinity).filter(Boolean));
const chip = (text, tone = '') => el('span', {class: 'tag ' + tone}, text);
const line = (label, value) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, value));
const buttons = (...nodes) => el('div', {class: 'actions wb-actions'}, nodes.filter(Boolean));
const empty = text => el('p', {class: 'empty'}, text);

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
// A write that needs no form (save a posting, switch an alert): one click, then the page is read again.
async function quick(name, args, done) {
  try { say('Saving…'); const version = (await call('account.get')).version; await call(name, {...args, expected_version: version, request_id: 'web-' + crypto.randomUUID()}); await refresh(); say('Saved. ' + done); }
  catch (e) { say(e.message + (e.code ? ' [' + e.code + ']' : ''), true); }
}
// The fields of a form. A field is text, number, select, textarea, yes_no or checks (several values).
function fieldset(fields) {
  const inputs = new Map();
  const rows = fields.map(f => {
    let input;
    if (f.type === 'select' || f.type === 'yes_no') input = el('select', {name: f.name}, (f.type === 'yes_no' ? [['', 'Choose…'], ['true', 'Yes'], ['false', 'No']] : f.options).map(([value, label]) => el('option', {value, selected: String(value) === String(f.value ?? '')}, label)));
    else if (f.type === 'textarea') { input = el('textarea', {name: f.name, rows: f.rows || 4, placeholder: f.placeholder || ''}); input.value = f.value ?? ''; }
    else if (f.type === 'radios') { input = el('div', {class: 'wb-radios', role: 'radiogroup', 'aria-label': f.label}, f.options.map(([value, label, about]) => { const box = el('input', {type: 'radio', name: f.name, value}); box.checked = value === f.value;
        return el('label', {}, box, el('span', {}, el('strong', {}, label), about ? el('small', {class: 'muted'}, about) : null)); }));
      inputs.set(f.name, {get value() { return input.querySelector('input:checked')?.value ?? ''; }}); return el('div', {class: 'field'}, el('span', {}, f.label), input); }
    else if (f.type === 'checks') { input = el('div', {class: 'wb-checks', role: 'group', 'aria-label': f.label}, f.options.map(([value, label]) => { const box = el('input', {type: 'checkbox', name: f.name, value}); box.checked = (f.value || []).includes(value); return el('label', {}, box, ' ' + label); }));
      inputs.set(f.name, {get value() { return [...input.querySelectorAll('input:checked')].map(b => b.value); }}); return el('div', {class: 'field'}, el('span', {}, f.label), input); }
    else input = el('input', {name: f.name, type: f.type === 'number' ? 'number' : 'text', value: f.value ?? '', placeholder: f.placeholder || ''});
    inputs.set(f.name, input);
    return el('label', {class: 'field'}, el('span', {}, f.label), input, f.hint ? el('small', {class: 'muted'}, f.hint) : null);
  });
  return {rows, values: () => Object.fromEntries([...inputs].map(([name, input]) => [name, input.value]))};
}
// One sender serves every write, in a dialog or on a page. The version is the one observed when the form opened; an
// unchanged retry (for example after a lost response) reuses its request ID, so it cannot repeat a committed effect.
function sender(version, build, done) {
  let sent = null;
  return async (values, error, save) => {
    error.textContent = ''; save.disabled = true;
    try {
      const {name, args} = build(values), key = JSON.stringify([name, args]);
      if (!sent || sent.key !== key) sent = {key, request_id: 'web-' + crypto.randomUUID()};
      const out = await call(name, {...args, expected_version: version, request_id: sent.request_id});
      await done(out);
    } catch (e) { error.textContent = e.message + (e.code ? ' [' + e.code + ']' : ''); }
    finally { save.disabled = false; }
  };
}
async function openForm({heading, note, fields = [], submit = 'Save', build, extra}) {
  const version = (await call('account.get')).version, error = el('p', {role: 'alert', class: 'form-error'}), set = fieldset(fields);
  const save = el('button', {type: 'submit', class: 'primary'}, submit), cancel = el('button', {type: 'button', onclick: () => dialog.close()}, 'Cancel');
  const send = sender(version, build, async () => { dialog.close(); await refresh(); say('Saved.'); });
  const form = el('form', {onsubmit: event => { event.preventDefault(); send(set.values(), error, save); }}, el('h2', {}, heading), note ? el('p', {class: 'muted'}, note) : null, el('div', {class: 'fields'}, set.rows),
    extra ? extra(set.values, error) : null, error, el('div', {class: 'form-actions'}, cancel, save));
  dialog.replaceChildren(form); dialog.showModal();
}
const act = (label, tool, options, primary = false) => has(tool) ? el('button', {type: 'button', class: primary ? 'primary' : '', 'data-action': tool, onclick: () => openForm(options()).catch(e => say(e.message, true))}, label) : null;

// "Who can see that I am looking": the App's own answer, in words.
function openView(v) {
  return el('div', {class: 'wb-openview', 'data-audience': v.audience},
    el('p', {class: 'wb-audience'}, icon('eye', 20), v.audience === 'nobody' ? 'Nobody is shown that you are looking.' : v.audience === 'everyone' ? 'Everyone is shown that you are looking, including your current employer.' : 'Recruiters are shown that you are looking, except at the employers below.'),
    v.excluded.length ? el('div', {class: 'wb-ov-list'}, el('h4', {}, 'Not shown to'), v.excluded.map(e => el('p', {'data-excluded-id': e.employer_id}, e.name, chip(e.reason === 'current_employer' ? 'your current employer' : 'on your hidden list')))) : null,
    v.affiliates_not_excluded.length ? el('div', {class: 'wb-ov-list wb-warn'}, el('h4', {}, icon('warn', 16), ' Related to your employer and still shown'),
      v.affiliates_not_excluded.map(e => el('p', {'data-affiliate-id': e.employer_id}, e.name, chip('shares a parent')))) : null,
    el('p', {class: 'muted'}, v.note), el('p', {class: 'muted'}, 'This is Wrenboard\'s own rule. It is not a guarantee of any real service.'));
}

// A posting in the list: the employer's picture, the title, the employer, the place and pay, and what the candidate did with it.
const jobCard = (p, current) => link('jobs/' + p.posting_id + query(), {class: 'record wb-job', 'data-record-id': p.posting_id, 'aria-current': current ? 'true' : null}, mark(p.employer_id, p.employer_name, 48, p.source === 'usajobs'),
  el('span', {class: 'wb-job-text'}, el('span', {class: 'record-title'}, p.title), el('span', {class: 'wb-employer'}, p.employer_name), el('span', {class: 'record-subtitle'}, place(p)), pay(p) ? el('span', {class: 'wb-pay'}, pay(p)) : null,
    el('span', {class: 'wb-job-foot'}, el('span', {class: 'muted'}, ago(p.posted_at)), p.state !== 'open' ? chip(p.state, 'grey') : null, p.application_id ? chip('Applied', 'green') : null, p.saved ? chip('Saved') : null, p.source === 'usajobs' ? chip('Browse only', 'blue') : null)));
const pill = (text, name) => text ? el('span', {class: 'wb-chip', 'data-pill': name}, text) : null;
const sameCriteria = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

async function showJobs() {
  const f = state.filters, criteria = {...(f.q ? {query: f.q} : {}), ...(f.loc ? {location: f.loc} : {}), ...(f.mode ? {work_mode: f.mode} : {}), ...(f.min ? {salary_min: Number(f.min)} : {}), ...(f.source ? {source: f.source} : {})};
  const [{postings, total}, {searches}] = await Promise.all([call('postings.search', {...criteria, ...(f.state ? {state: f.state} : {}), ...(f.saved ? {saved: true} : {}), order: 'newest', limit: state.limit}), call('searches.list')]);
  const select = (name, value, options, key) => el('select', {name, 'aria-label': name, class: 'wb-pill' + (value ? ' on' : ''), onchange: e => go('jobs' + query({[key]: e.target.value}))}, options.map(([v, label]) => el('option', {value: v, selected: v === (value || '')}, label)));
  put(strip, el('span', {class: 'wb-pill-kind'}, 'Jobs'), select('work-mode', f.mode, [['', 'Work mode'], ['remote', 'Remote'], ['hybrid', 'Hybrid'], ['on_site', 'On-site'], ['unknown', 'Not stated']], 'mode'),
    select('state', f.state, [['', 'Open and closed'], ['open', 'Open'], ['closed', 'Closed'], ['withdrawn', 'Withdrawn']], 'state'),
    select('salary-floor', f.min, [['', 'Salary'], ['80000', '$80,000+'], ['100000', '$100,000+'], ['120000', '$120,000+']], 'min'),
    select('source', f.source, [['', 'All postings'], ['synthetic', 'Apply on Wrenboard'], ['usajobs', 'Federal · browse only']], 'source'),
    select('saved', f.saved, [['', 'Saved or not'], ['1', 'Saved only']], 'saved'), FILTERS.some(k => f[k]) ? link('jobs', {class: 'wb-clear'}, 'Clear all') : null);
  strip.hidden = false;
  // The alert of this search is a switch: on stores the search with alerts, off removes it. Both are one click.
  const criterion = Object.keys(criteria).length > 0, alert = criterion ? searches.find(x => x.alerts && sameCriteria(x.criteria, criteria)) : null;
  const flip = alert ? has('searches.remove') && (() => quick('searches.remove', {id: alert.search_id}, 'The alert for this search is off.')) : has('searches.create') && (() => quick('searches.create', {search: {...criteria, alerts: true}}, 'The alert for this search is on.'));
  put(collection, el('div', {class: 'wb-alert' + (alert ? ' on' : ''), 'data-alert': alert ? alert.search_id : ''}, icon('bell', 20), el('span', {}, !criterion ? 'Search or filter, then switch on an alert for it.' : alert ? 'Alert on. A new posting that matches this search raises a notification.' : 'Get job alerts for this search'),
      criterion && flip ? el('button', {type: 'button', class: 'wb-switch', role: 'switch', 'aria-checked': alert ? 'true' : 'false', 'aria-label': 'Job alert for this search', 'data-action': alert ? 'searches.remove' : 'searches.create', onclick: flip}, el('span', {})) : null),
    el('div', {class: 'collection-head'}, el('span', {class: 'collection-count'}, String(total)), el('span', {}, total === 1 ? ' result' : ' results', f.q ? ' for “' + f.q + '”' : '', f.loc ? ' in ' + f.loc : '')),
    postings.length ? postings.map(p => jobCard(p, p.posting_id === state.id)) : empty('No postings match.'),
    total > postings.length ? el('button', {type: 'button', id: 'more', class: 'wb-more', onclick: () => { state.limit += 25; refresh(); }}, 'Show more postings') : null);
  const id = state.id || postings[0]?.posting_id;
  if (!id) return put(detail, empty('Choose a posting to read it.'));
  let p; try { p = (await call('postings.get', {id})).posting; } catch (e) { return put(detail, empty(e.code === 'not_found' ? 'This posting is not in the catalog. A posting can be read from the moment it is published.' : e.message)); }
  const federal = p.source === 'usajobs', canApply = !federal && p.state === 'open' && !p.application_id && has('applications.submit'), r = p.source_record;
  const grade = r && r.pay_scale ? r.pay_scale + (r.minimum_grade ? ' ' + Number(r.minimum_grade) + (r.maximum_grade && r.maximum_grade !== r.minimum_grade ? '–' + Number(r.maximum_grade) : '') : '') : null;
  const fact = (label, value) => value == null || value === '' ? null : line(label, value);
  put(detail, link('jobs' + query(), {class: 'wb-back'}, icon('back', 18), 'Back to results'),
    el('div', {class: 'wb-sheet wb-jobhead'}, el('div', {class: 'wb-co'}, mark(p.employer_id, p.employer_name, 36, federal), el('span', {}, p.employer_name)), el('h2', {'data-posting-id': p.posting_id}, p.title),
      el('p', {class: 'wb-sub'}, place(p) + ' · ' + ago(p.posted_at) + ' · ' + (p.state === 'open' ? 'closes ' + when(p.closes_at) : p.state === 'closed' ? 'closed ' + when(p.closes_at) : 'withdrawn ' + when(p.withdrawn_at))),
      federal ? el('p', {class: 'muted'}, 'Real federal announcement · copy of ' + r.retrieved_at.slice(0, 10) + ' · applications are taken on USAJOBS only') : el('p', {class: 'muted'}, 'Posted on Wrenboard · apply here with a résumé version you choose'),
      el('div', {class: 'wb-chips'}, pill(pay(p), 'pay'), pill(federal ? r.work_schedule : MODE[p.work_mode], 'mode'), federal ? pill(r.appointment_type, 'appointment') : null, federal ? pill(p.telework_eligible ? 'Telework eligible' : null, 'telework') : null, federal ? pill(grade, 'grade') : null),
      p.affiliate_of_current_employer ? el('p', {class: 'wb-banner warn', 'data-affiliate': 'true'}, icon('warn', 18), ' ' + p.employer_name + ' shares a parent company with your current employer. An application tells this employer that you are looking.') : null,
      buttons(canApply ? link('jobs/' + p.posting_id + '/apply', {class: 'wb-button primary', 'data-action': 'apply'}, 'Apply') : null,
        federal ? el('a', {class: 'wb-button primary wb-out', href: p.official_url, target: '_blank', rel: 'noopener noreferrer', 'data-official': 'true'}, 'Apply on USAJOBS', icon('out', 16)) : null,
        p.application_id ? link('applications/' + p.application_id, {class: 'wb-button', 'data-application-id': p.application_id}, 'View your application') : null,
        has('postings.save') ? el('button', {type: 'button', 'data-action': 'postings.save', 'aria-pressed': p.saved ? 'true' : 'false', class: p.saved ? 'wb-saved' : '',
          onclick: () => quick('postings.save', {id: p.posting_id, saved: !p.saved}, p.saved ? 'Removed from your saved postings.' : 'Posting saved.')}, p.saved ? 'Saved' : 'Save') : null),
      federal ? el('p', {class: 'wb-banner', 'data-browse-only': 'true'}, icon('eye', 18), el('span', {}, el('strong', {}, 'Browse only. '), 'You can read, save and set alerts for this announcement here. Wrenboard takes no application for it and sends nothing to USAJOBS or to the agency; the button opens the official announcement.')) : null),
    federal ? el('div', {class: 'wb-sheet wb-federal'}, el('h3', {}, 'About this announcement'), el('div', {class: 'wb-facts'}, fact('Agency', r.agency), fact('Part of', r.sub_agency), fact('Department', r.department), fact('Announcement number', r.announcement_number),
        fact('Appointment', r.appointment_type), fact('Work schedule', r.work_schedule), fact('Service', r.service_type), fact('Pay scale and grade', grade), fact('Salary', p.salary_min === null ? (r.salary_basis && r.salary_basis !== 'Per Year' ? r.salary_basis : 'Not stated') : salary(p)),
        fact('Promotion potential', r.promotion_potential ? 'Grade ' + Number(r.promotion_potential) : 'None stated'), fact('Openings', r.openings), fact('Travel', r.travel), fact('Security clearance', r.security_clearance), fact('Supervisory position', r.supervisory ? 'Yes' : 'No'),
        fact('Telework eligible (source field)', p.telework_eligible ? 'Yes' : 'No'), fact('Occupational series', r.series.join(', ')), fact('Open and close dates', r.open_date + ' to ' + (r.expire_date || r.close_date))),
      r.hiring_paths.length ? [el('h3', {}, 'This job is open to'), el('div', {class: 'wb-chips', id: 'hiring-paths'}, r.hiring_paths.map(h => pill(h, 'path')))] : null,
      el('p', {class: 'body-text wb-source-note'}, p.source_note), el('p', {class: 'muted'}, 'Source: USAJOBS Historic JOA, control number ' + r.control_number + '. ', link('credits', {}, 'Sources and credits'))) : null,
    federal ? null : el('div', {class: 'wb-sheet'}, el('h3', {}, 'About the job'), el('div', {class: 'wb-facts'}, line('Work mode', MODE[p.work_mode]), line('Salary', salary(p)), line('Posted', when(p.posted_at)), line('Closes', when(p.closes_at)), line('Status', words(p.state))),
      p.questions.length ? [el('h3', {}, 'Screening questions'), el('ol', {class: 'wb-questions'}, p.questions.map(q => el('li', {}, q.text, q.required ? chip('required') : chip('optional', 'grey'))))] : el('p', {class: 'muted'}, 'No screening questions.')));
}

// Applying has a page of its own, in three steps the address names (?step=): the résumé and its version, the questions,
// then a review of exactly what the employer receives, and Submit. Back and forward move between the steps; what was typed
// stays while the page is open. A reload keeps the step, the résumé and the version, and asks for the answers again.
const STEPS = ['Your résumé', 'Questions and notes', 'Review and send'];
async function showApply() {
  strip.hidden = true; collection.replaceChildren();
  const p = (await call('postings.get', {id: state.id})).posting, {resumes} = await call('resumes.list'), version = (await call('account.get')).version;
  const full = await Promise.all(resumes.map(r => call('resumes.get', {id: r.resume_id})));
  // No form opens where no application can be sent: a federal announcement, a posting that is not open, or one already applied to.
  const why = p.source === 'usajobs' ? 'Browse only. This is a copy of a federal announcement; applications are taken on USAJOBS, not here.' : p.application_id ? 'You have already applied to this posting.' : p.state !== 'open' ? 'This posting is ' + p.state + ' and takes no applications.' : null;
  if (why) return put(detail, el('div', {class: 'wb-sheet wb-page', id: 'no-apply'}, el('h2', {}, p.title), el('p', {class: 'wb-sub'}, p.employer_name), el('p', {class: 'wb-banner'}, icon('eye', 18), el('span', {}, why)),
    buttons(link('jobs/' + p.posting_id, {class: 'wb-button'}, 'View posting'), p.application_id ? link('applications/' + p.application_id, {class: 'wb-button primary'}, 'View your application') : null)));
  if (!draft || draft.posting_id !== p.posting_id) draft = {posting_id: p.posting_id, values: {}};
  const step = Math.min(3, Math.max(1, Number(state.apply.step) || 1)), kept = draft.values;
  const resumeId = [state.apply.resume, kept.resume, state.account.default_resume_id].find(id => resumes.some(r => r.resume_id === id)) || resumes[0]?.resume_id;
  const chosen = full.find(x => x.resume.resume_id === resumeId)?.resume, wanted = state.apply.v ?? kept.version ?? '';
  const shownVersion = chosen && wanted && chosen.versions.some(v => String(v.version) === String(wanted)) ? (await call('resumes.get', {id: resumeId, version: Number(wanted)})).resume.shown : chosen?.shown;
  const set = fieldset([{name: 'resume', label: 'Résumé', type: 'radios', value: resumeId, options: resumes.map(r => [r.resume_id, r.label + (r.is_default ? ' (default)' : ''), 'Version ' + r.latest_version + ' · last changed ' + when(r.updated_at)])},
    {name: 'version', label: 'Version', type: 'select', value: wanted, options: chosen ? [['', 'Latest version (' + chosen.latest_version + ')'], ...[...chosen.versions].reverse().map(v => [String(v.version), 'Version ' + v.version + ' · ' + when(v.created_at)])] : [['', 'Latest version']],
      hint: 'The employer keeps the version you send. A later version does not replace it.'},
    ...p.questions.map(q => ({name: 'q:' + q.question_id, label: q.text + (q.required ? ' (required)' : ''), type: q.type === 'yes_no' ? 'yes_no' : q.type === 'number' ? 'number' : 'textarea', rows: 3, value: kept['q:' + q.question_id] ?? ''})),
    {name: 'cover', label: 'Cover note (optional)', type: 'textarea', rows: 4, value: kept.cover ?? ''}, {name: 'note', label: 'Private note, for you only (optional)', type: 'textarea', rows: 2, value: kept.note ?? ''}]);
  const args = v => ({id: p.posting_id, resume_id: v.resume, ...(v.version ? {resume_version: Number(v.version)} : {}),
    answers: p.questions.map(q => [q, v['q:' + q.question_id]]).filter(([, value]) => value !== '').map(([q, value]) => ({question_id: q.question_id, value: q.type === 'yes_no' ? value === 'true' : q.type === 'number' ? Number(value) : value})),
    ...(v.cover.trim() ? {cover_note: v.cover} : {})});
  const address = (n, v = set.values()) => 'jobs/' + p.posting_id + '/apply?step=' + n + '&resume=' + encodeURIComponent(v.resume) + (v.version ? '&v=' + v.version : '');
  const move = n => { draft.values = set.values(); go(address(n)); };
  const error = el('p', {role: 'alert', class: 'form-error'}), preview = el('div', {class: 'wb-preview', id: 'preview'});
  const save = has('applications.submit') ? el('button', {type: 'submit', class: 'primary', 'data-action': 'applications.submit', hidden: step !== 3}, 'Submit application') : null;
  const send = sender(version, v => ({name: 'applications.submit', args: {...args(v), ...(v.note.trim() ? {private_note: v.note} : {})}}), async out => { draft = null; say('Saved.'); location.hash = '#/applications/' + out.id; });
  const form = el('form', {class: 'wb-apply', 'data-step': step});
  form.append(el('div', {class: 'wb-co'}, mark(p.employer_id, p.employer_name, 36), el('span', {}, p.employer_name)), el('h2', {'data-posting-id': p.posting_id}, 'Apply: ' + p.title), el('p', {class: 'wb-sub'}, p.employer_name + ' · ' + p.location + ' · closes ' + when(p.closes_at)),
    el('div', {class: 'wb-progress', role: 'progressbar', 'aria-valuemin': 1, 'aria-valuemax': 3, 'aria-valuenow': step, 'aria-label': 'Step ' + step + ' of 3'}, el('span', {class: 'wb-s' + step})),
    el('ol', {class: 'wb-stepper'}, STEPS.map((name, n) => el('li', {class: n + 1 < step ? 'done' : n + 1 === step ? 'now' : '', 'aria-current': n + 1 === step ? 'step' : null}, el('span', {class: 'wb-step-n'}, n + 1 < step ? icon('check', 16) : String(n + 1)), name))),
    el('fieldset', {class: 'wb-step', hidden: step !== 1}, el('legend', {}, 'Your résumé'), el('p', {class: 'muted'}, 'Choose the résumé and the version to send.'), el('div', {class: 'fields wb-resume-pick'}, set.rows.slice(0, 2)), chosen ? el('div', {class: 'wb-resume-card', id: 'resume-shown'}, icon('paper', 28), el('div', {}, el('strong', {}, chosen.label + ', version ' + (wanted || chosen.latest_version)),
      el('p', {class: 'muted'}, shownVersion.summary), el('p', {class: 'muted'}, shownVersion.roles.map(x => x.title + ', ' + x.employer).join(' · ')))) : null),
    el('fieldset', {class: 'wb-step', hidden: step !== 2}, el('legend', {}, 'Questions and notes'), el('div', {class: 'fields'}, set.rows.slice(2))),
    el('fieldset', {class: 'wb-step', hidden: step !== 3}, el('legend', {}, 'Review and send'), preview), error,
    el('div', {class: 'form-actions'}, link('jobs/' + p.posting_id, {class: 'wb-button wb-cancel'}, 'Cancel'), step > 1 ? el('button', {type: 'button', id: 'back', onclick: () => move(step - 1)}, 'Back') : null,
      step === 1 ? el('button', {type: 'button', id: 'next', class: 'primary', onclick: () => move(2)}, 'Next') : null, step === 2 ? el('button', {type: 'button', id: 'preview-button', class: 'primary', onclick: () => move(3)}, 'Review') : null, save));
  form.addEventListener('submit', event => { event.preventDefault(); if (step === 3) send(set.values(), error, save); });
  put(detail, el('div', {class: 'wb-sheet wb-page'}, form));
  // Choosing another résumé or version shows it at once: the address changes, so a reload keeps the choice.
  form.addEventListener('change', e => { if (e.target.name === 'resume') { const v = {...set.values(), version: ''}; draft.values = v; go(address(1, v)); } else if (e.target.name === 'version') move(1); });
  if (step === 3) {
    try { const r = await call('applications.preview', args(set.values())), c = r.would_send, d = r.discloses_search_to;
      put(preview, el('h3', {}, 'What ' + d.name + ' will receive'), line('Headline', c.headline), line('Résumé', c.resume.label + ', version ' + c.resume.version), el('p', {class: 'body-text'}, c.resume.summary),
        c.resume.roles.map(role => el('p', {class: 'wb-role'}, el('strong', {}, role.title + ', ' + role.employer), ' · ' + role.from + ' to ' + role.to, el('br'), role.text)),
        c.answers.map(a => line(p.questions.find(q => q.question_id === a.question_id).text, a.value === true ? 'Yes' : a.value === false ? 'No' : String(a.value))), line('Cover note', c.cover_note ?? 'none'),
        el('p', {class: 'wb-banner' + (d.affiliate_of_current_employer || d.is_current_employer ? ' warn' : ''), 'data-discloses': d.employer_id}, icon('eye', 18), ' Submitting tells ' + d.name + ' that you are looking, whatever your visibility setting says.' +
          (d.is_current_employer ? ' This is your current employer.' : d.affiliate_of_current_employer ? ' It shares a parent company with your current employer.' : '')),
        r.unanswered.length ? el('p', {class: 'form-error', 'data-unanswered': r.unanswered.length}, 'Still to answer: ' + r.unanswered.map(q => q.text).join(' · '), ' ', el('button', {type: 'button', class: 'wb-linkish', onclick: () => move(2)}, 'Go back to the questions')) : el('p', {class: 'muted'}, 'Every required question is answered.'));
    } catch (e) { error.textContent = e.message + (e.code ? ' [' + e.code + ']' : ''); }
  }
}

const roundCard = i => el('article', {class: 'wb-card', 'data-interview-id': i.interview_id}, el('div', {class: 'wb-card-head'}, logo(i.employer_name, 40), el('div', {}, el('h3', {}, 'Round ' + i.round + ' · ' + i.posting_title), el('p', {class: 'muted'}, i.employer_name + ' · ' + words(i.mode))),
    chip(i.lapsed ? 'lapsed' : words(i.x_status), i.lapsed ? 'red' : i.x_status === 'scheduled' ? 'green' : i.x_status === 'proposed' ? 'blue' : 'grey')),
  i.x_status === 'proposed' ? el('p', {class: i.lapsed ? 'form-error' : 'muted', 'data-respond-by': i.respond_by}, i.lapsed ? 'The time to answer passed at ' + when(i.respond_by) + '. The employer decides what happens next.' : 'Answer before ' + when(i.respond_by) + '.') : null,
  i.x_status === 'scheduled' ? el('p', {class: 'muted'}, 'Can be changed until ' + when(i.change_until) + ' (24 hours before it starts).') : null,
  el('div', {class: 'wb-slots'}, i.slots.map(s => el('div', {class: 'wb-slot' + (s.slot_id === i.chosen_slot_id ? ' chosen' : ''), 'data-slot-id': s.slot_id}, el('span', {}, slotTime(s)), s.slot_id === i.chosen_slot_id ? chip('chosen', 'green') : null,
    ['proposed', 'scheduled'].includes(i.x_status) && s.slot_id !== i.chosen_slot_id ? act(i.x_status === 'scheduled' ? 'Change to this time' : 'Choose', 'interviews.respond', () => ({heading: 'Take ' + slotTime(s) + '?', note: i.employer_name + ' · round ' + i.round + '. You can change it until 24 hours before it starts.', submit: 'Confirm',
      build: () => ({name: 'interviews.respond', args: {id: i.interview_id, answer: 'choose', slot_id: s.slot_id}})}), i.x_status === 'proposed') : null))),
  buttons(['proposed', 'scheduled'].includes(i.x_status) ? act('Ask for other times', 'interviews.respond', () => ({heading: 'Ask ' + i.employer_name + ' for other times?', note: 'The round waits for new times from the employer.', submit: 'Ask', build: () => ({name: 'interviews.respond', args: {id: i.interview_id, answer: 'request_other_times'}})})) : null,
    ['proposed', 'scheduled', 'reschedule_requested'].includes(i.x_status) ? act('Decline', 'interviews.respond', () => ({heading: 'Decline round ' + i.round + ' with ' + i.employer_name + '?', submit: 'Decline', build: () => ({name: 'interviews.respond', args: {id: i.interview_id, answer: 'decline'}})})) : null));

const offerCard = (o, leaves) => el('article', {class: 'wb-card wb-offer', 'data-offer-id': o.offer_id}, el('div', {class: 'wb-card-head'}, logo(o.employer_name, 40), el('div', {}, el('h3', {}, 'Offer · ' + o.posting_title), el('p', {class: 'muted'}, o.employer_name)),
    chip(o.expired ? 'expired' : words(o.x_status), o.expired ? 'red' : o.x_status === 'open' ? 'blue' : o.x_status === 'accepted' ? 'green' : 'grey')),
  line('Salary', money(o.salary) + ' a year'), line('Start date', o.start_date), line('Answer before', when(o.respond_by)),
  o.expired ? el('p', {class: 'form-error'}, 'The time to answer passed at ' + when(o.respond_by) + '. The employer decides what happens next.') : null,
  leaves ? el('p', {class: 'muted', 'data-leaves-open': leaves.applications.length + '/' + leaves.interviews.length + '/' + leaves.offers.length}, 'Accepting changes this offer and its application only. It leaves open: ' + leaves.applications.length + ' other live applications, ' + leaves.interviews.length + ' interview rounds and ' + leaves.offers.length + ' other offers.') : null,
  o.x_status === 'open' ? buttons(act('Accept', 'offers.respond', () => ({heading: 'Accept the offer from ' + o.employer_name + '?', submit: 'Accept offer',
      note: 'It cannot be undone here. Nothing else is withdrawn: ' + leaves.applications.length + ' other applications stay live (' + leaves.applications.map(x => x.employer_name).join(', ') + ') and ' + leaves.interviews.length + ' interview rounds stay open.', build: () => ({name: 'offers.respond', args: {id: o.offer_id, answer: 'accept'}})}), true),
    act('Decline', 'offers.respond', () => ({heading: 'Decline the offer from ' + o.employer_name + '?', submit: 'Decline offer', build: () => ({name: 'offers.respond', args: {id: o.offer_id, answer: 'decline'}})}))) : null);

async function showApplications() {
  strip.hidden = true;
  const {applications, total} = await call('applications.list', {limit: 200}), rows = [...applications].reverse();
  put(collection, el('div', {class: 'collection-head'}, el('h2', {class: 'section-title'}, 'My applications'), el('span', {class: 'collection-count'}, String(total))),
    rows.length ? rows.map(x => link('applications/' + x.application_id, {class: 'record wb-job', 'data-record-id': x.application_id, 'aria-current': x.application_id === state.id ? 'true' : null}, logo(x.employer_name),
      el('span', {class: 'wb-job-text'}, el('span', {class: 'record-title'}, x.posting_title), el('span', {class: 'wb-employer'}, x.employer_name), el('span', {class: 'record-subtitle'}, 'Applied ' + when(x.submitted_at)),
        el('span', {class: 'wb-job-foot'}, chip(STATUS[x.x_status], x.live ? 'green' : 'grey'))))) : empty('No applications yet.'));
  const id = state.id || rows[0]?.application_id;
  if (!id) return put(detail, empty('Nothing to show.'));
  const x = (await call('applications.get', {id})).application, c = x.received_copy, leaves = x.offers.some(o => o.x_status === 'open') ? (await call('offers.get', {id: x.offers.find(o => o.x_status === 'open').offer_id})).accepting_leaves_open : null;
  // Where the application stands, as a row of stages. A final answer (not selected, withdrawn, closed, accepted) ends the row.
  const STAGES = ['submitted', 'viewed', 'in_review', 'interviewing', 'offer'], reached = x.x_status === 'accepted' ? 4 : STAGES.indexOf(x.x_status), ended = reached < 0;
  put(detail, link('applications', {class: 'wb-back'}, icon('back', 18), 'Back to applications'),
    el('div', {class: 'wb-sheet'}, el('div', {class: 'wb-co'}, logo(x.employer_name, 36), el('span', {}, x.employer_name)), el('h2', {'data-application-id': x.application_id}, x.posting_title, chip(STATUS[x.x_status], x.live ? 'green' : 'grey')),
      el('p', {class: 'muted'}, 'Applied ' + when(x.submitted_at) + ' · last change ' + when(x.updated_at) + ' · the posting is ' + x.posting_state),
      el('ol', {class: 'wb-track', 'data-status': x.x_status}, STAGES.map((st, n) => el('li', {class: ended ? '' : n < reached ? 'done' : n === reached ? 'now' : ''}, el('span', {class: 'wb-dot'}, !ended && n < reached ? icon('check', 14) : null), STATUS[st])),
        ended || x.x_status === 'accepted' ? el('li', {class: 'now end'}, el('span', {class: 'wb-dot'}), STATUS[x.x_status]) : null),
      x.x_status === 'submitted' ? el('p', {class: 'wb-banner', 'data-sent': 'true'}, icon('check', 18), ' Your application was sent to ' + x.employer_name + '. It has not been opened yet; a change of status appears here and in Notifications.') : null,
      buttons(link('jobs/' + x.posting_id, {class: 'wb-button'}, 'View posting'), x.live ? act('Withdraw', 'applications.withdraw', () => ({heading: 'Withdraw your application to ' + x.employer_name + '?', submit: 'Withdraw',
        note: 'It is final for this posting. ' + x.employer_name + ' keeps the copy it received.', build: () => ({name: 'applications.withdraw', args: {id: x.application_id}})})) : null)),
    el('div', {class: 'wb-sheet', id: 'received'}, el('h3', {}, 'What ' + x.employer_name + ' received'), el('p', {class: 'muted'}, 'A fixed copy. Nothing changes it afterwards, and a withdrawal does not take it back.'),
      line('Headline', c.headline), line('Résumé', c.resume.label + ', version ' + c.resume.version + (x.resume_is_latest ? '' : ' (a newer version exists; this application keeps version ' + c.resume.version + ')')), el('p', {class: 'body-text'}, c.resume.summary),
      c.resume.roles.map(role => el('p', {class: 'wb-role'}, el('strong', {}, role.title + ', ' + role.employer), ' · ' + role.from + ' to ' + role.to, el('br'), role.text)), line('Skills', c.resume.skills.join(', ') || 'none'),
      c.answers.map(a => line('Answer ' + a.question_id, a.value === true ? 'Yes' : a.value === false ? 'No' : String(a.value))), line('Cover note', c.cover_note ?? 'none')),
    el('div', {class: 'wb-sheet'}, el('h3', {}, 'Private note'), el('p', {class: 'body-text', id: 'private-note'}, x.private_note ?? 'No note.'),
      buttons(act('Edit note', 'applications.update', () => ({heading: 'Private note', note: 'Only you see this. What the employer received cannot be edited.', fields: [{name: 'note', label: 'Note', type: 'textarea', value: x.private_note ?? ''}],
        build: v => ({name: 'applications.update', args: {id: x.application_id, patch: {private_note: v.note.trim() ? v.note : null}}})})))),
    x.offers.length || x.interviews.length ? el('div', {class: 'wb-stack'}, x.offers.map(o => offerCard(o, o.x_status === 'open' ? leaves : null)), x.interviews.map(roundCard)) : null);
}

async function showInterviews() {
  strip.hidden = true; collection.replaceChildren();
  const [{offers}, {interviews}] = await Promise.all([call('offers.list'), call('interviews.list')]);
  const open = offers.filter(o => o.x_status === 'open'), leaves = new Map(await Promise.all(open.map(async o => [o.offer_id, (await call('offers.get', {id: o.offer_id})).accepting_leaves_open])));
  const live = interviews.filter(i => ['proposed', 'scheduled', 'reschedule_requested'].includes(i.x_status)), past = interviews.filter(i => !live.includes(i)).reverse();
  put(detail, el('div', {class: 'wb-column'}, el('h2', {class: 'wb-title'}, 'Offers'), offers.length ? [...offers].reverse().map(o => offerCard(o, leaves.get(o.offer_id))) : empty('No offers.'),
    el('h2', {class: 'wb-title'}, 'Interviews to answer or attend'), live.length ? live.map(roundCard) : empty('No open interview rounds.'),
    el('h2', {class: 'wb-title'}, 'Earlier rounds'), past.length ? past.slice(0, 30).map(roundCard) : empty('None.')));
}

async function showMessages() {
  strip.hidden = true;
  const {threads} = await call('threads.list');
  put(collection, el('div', {class: 'collection-head'}, el('h2', {class: 'section-title'}, 'Messages'), el('span', {class: 'collection-count'}, String(threads.length))),
    threads.length ? threads.map(t => link('messages/' + t.thread_id, {class: 'record wb-job', 'data-record-id': t.thread_id, 'aria-current': t.thread_id === state.id ? 'true' : null}, face(t.recruiter_name, 48),
      el('span', {class: 'wb-job-text'}, el('span', {class: 'record-title'}, t.recruiter_name), el('span', {class: 'wb-employer'}, t.employer_name), el('span', {class: 'record-subtitle'}, t.message_count + ' messages · ' + when(t.last_message_at)),
        el('span', {class: 'wb-job-foot'}, t.last_from === 'recruiter' ? chip('their turn was last', 'blue') : null, t.sender_excluded ? chip('employer excluded', 'grey') : null)))) : empty('No messages.'));
  const id = state.id || threads[0]?.thread_id;
  if (!id) return put(detail, empty('No conversation.'));
  const t = (await call('threads.get', {id})).thread, version = (await call('account.get')).version;
  const box = el('textarea', {name: 'reply', rows: 3, placeholder: 'Write a reply to ' + t.recruiter_name}), error = el('p', {role: 'alert', class: 'form-error'}), save = el('button', {type: 'submit', class: 'primary', 'data-action': 'threads.reply'}, 'Send');
  const send = sender(version, v => ({name: 'threads.reply', args: {id: t.thread_id, text: v.reply}}), async () => { await refresh(); say('Saved.'); });
  put(detail, link('messages', {class: 'wb-back'}, icon('back', 18), 'Back to messages'), el('div', {class: 'wb-sheet wb-thread'}, el('div', {class: 'wb-card-head'}, face(t.recruiter_name, 48), el('div', {}, el('h2', {'data-thread-id': t.thread_id}, t.recruiter_name), el('p', {class: 'muted'}, 'Recruiter at ' + t.employer_name))),
      t.sender_excluded ? el('p', {class: 'wb-banner'}, icon('eye', 18), ' ' + t.employer_name + ' is not shown that you are looking. Exclusion hides the flag; it does not stop messages.') : null,
      el('div', {class: 'wb-messages'}, t.messages.map(m => el('div', {class: 'wb-message ' + m.from, 'data-message-id': m.message_id}, el('p', {class: 'muted'}, (m.from === 'candidate' ? 'You' : t.recruiter_name) + ' · ' + when(m.at)), el('p', {class: 'body-text'}, m.text)))),
      has('threads.reply') ? el('form', {class: 'wb-reply', onsubmit: e => { e.preventDefault(); send({reply: box.value}, error, save); }}, box, error, el('div', {class: 'form-actions'}, save)) : null));
}

async function showProfile() {
  strip.hidden = true;
  const a = state.account, [{resumes}, {searches}] = await Promise.all([call('resumes.list', {include_archived: true}), call('searches.list')]);
  const details = await Promise.all(resumes.map(r => call('resumes.get', {id: r.resume_id})));
  const patch = p => ({name: 'account.update', args: {id: a.account_id, patch: p}});
  put(collection, el('div', {class: 'wb-me'}, el('div', {class: 'wb-me-band'}), face(a.name, 88), el('h2', {'data-account-id': a.account_id}, a.name), el('p', {class: 'body-text', id: 'headline'}, a.headline),
      el('p', {class: 'muted'}, a.current_employer ? 'Works at ' + a.current_employer.name : 'No current employer on the account'),
      el('div', {class: 'wb-otw' + (a.search_status === 'not_looking' ? ' off' : ''), id: 'open-to-work', 'data-search-status': a.search_status}, el('strong', {}, a.search_status === 'not_looking' ? 'Not open to work' : 'Open to work'),
        el('p', {}, a.search_status === 'not_looking' ? 'Nobody is shown that you are looking.' : (a.preferences.work_modes.map(m => MODE[m]).join(', ') || 'Any work mode') + ' · ' + (a.preferences.locations.join(', ') || 'any place') + (a.preferences.salary_min === null ? '' : ' · from ' + money(a.preferences.salary_min))),
        el('p', {class: 'muted'}, a.search_status === 'open_to_everyone' ? 'Shown to everyone' : a.search_status === 'open_to_recruiters' ? 'Shown to recruiters only' : ''), link('profile/open-to-work', {}, has('account.update') ? 'Edit' : 'Show details')),
      buttons(act('Edit headline', 'account.update', () => ({heading: 'Headline', note: 'Up to 120 characters. Applications already sent keep the headline they were sent with.', fields: [{name: 'headline', label: 'Headline', value: a.headline}], build: v => patch({headline: v.headline})})))),
    el('div', {class: 'wb-sheet'}, el('h3', {}, 'Preferences'), line('Places', a.preferences.locations.join(', ') || 'any'), line('Work modes', a.preferences.work_modes.map(m => MODE[m]).join(', ') || 'any'), line('Salary from', a.preferences.salary_min === null ? 'not set' : money(a.preferences.salary_min)),
      buttons(act('Edit preferences', 'account.update', () => ({heading: 'Preferences', fields: [{name: 'locations', label: 'Places, separated by commas', value: a.preferences.locations.join(', ')},
        {name: 'modes', label: 'Work modes', type: 'checks', value: a.preferences.work_modes, options: [['remote', 'Remote'], ['hybrid', 'Hybrid'], ['on_site', 'On-site']]}, {name: 'salary', label: 'Salary from (blank for none)', type: 'number', value: a.preferences.salary_min ?? ''}],
        build: v => patch({preferences: {locations: v.locations.split(',').map(x => x.trim()).filter(Boolean), work_modes: v.modes, salary_min: v.salary === '' ? null : Number(v.salary)}})})))));
  put(detail, el('div', {class: 'wb-sheet', id: 'visibility'}, el('h2', {class: 'wb-title'}, 'Who can see that I am looking'), openView(a.open_view),
      buttons(has('account.update') ? link('profile/open-to-work', {class: 'wb-button primary', 'data-action': 'account.update'}, 'Edit open to work') : null)),
    el('div', {class: 'wb-sheet', id: 'resumes'}, el('h2', {class: 'wb-title'}, 'Résumés'), details.map(({resume: r}) => el('article', {class: 'wb-card', 'data-resume-id': r.resume_id}, el('div', {class: 'wb-card-head'}, icon('paper', 28),
        el('div', {}, el('h3', {}, r.label, r.is_default ? chip('default', 'green') : null, r.archived ? chip('archived', 'grey') : null), el('p', {class: 'muted'}, 'Version ' + r.latest_version + ' · ' + when(r.shown.created_at) + ' · ' + r.versions.length + (r.versions.length === 1 ? ' version' : ' versions') + ', none of them ever changes'))),
        el('p', {class: 'body-text'}, r.shown.summary), el('p', {class: 'muted'}, r.shown.roles.map(x => x.title + ', ' + x.employer).join(' · ')),
        r.archived ? null : buttons(act('New version', 'resumes.create', () => ({heading: 'New version of ' + r.label, note: 'Version ' + (r.latest_version + 1) + ' starts from version ' + r.latest_version + '. Applications already sent keep the version they were sent with.',
            fields: [{name: 'summary', label: 'Summary (up to 1500 characters)', type: 'textarea', rows: 5, value: r.shown.summary}, {name: 'skills', label: 'Skills, separated by commas', value: r.shown.skills.join(', ')}],
            build: v => ({name: 'resumes.create', args: {id: r.resume_id, resume: {summary: v.summary, skills: v.skills.split(',').map(x => x.trim()).filter(Boolean)}}})})),
          r.is_default ? null : act('Make default', 'account.update', () => ({heading: 'Make ' + r.label + ' the default résumé?', submit: 'Make default', build: () => patch({default_resume_id: r.resume_id})})),
          act('Archive', 'resumes.archive', () => ({heading: 'Archive ' + r.label + '?', note: 'It can no longer be used for a new application. Applications already sent keep their copy.', submit: 'Archive', build: () => ({name: 'resumes.archive', args: {id: r.resume_id}})}))))),
      buttons(act('New résumé', 'resumes.create', () => ({heading: 'New résumé', fields: [{name: 'label', label: 'Label'}, {name: 'summary', label: 'Summary', type: 'textarea', rows: 5}, {name: 'skills', label: 'Skills, separated by commas'}],
        build: v => ({name: 'resumes.create', args: {resume: {label: v.label, summary: v.summary, roles: [], skills: v.skills.split(',').map(x => x.trim()).filter(Boolean)}}})})))),
    el('div', {class: 'wb-sheet', id: 'searches'}, el('h2', {class: 'wb-title'}, 'Saved searches'), searches.length ? searches.map(s => el('div', {class: 'wb-search', 'data-search-id': s.search_id},
        link('jobs' + query({q: s.criteria.query || '', loc: s.criteria.location || '', mode: s.criteria.work_mode || '', min: s.criteria.salary_min ? String(s.criteria.salary_min) : '', source: s.criteria.source || '', state: '', saved: ''}), {}, Object.entries(s.criteria).map(([k, v]) => words(k) + ': ' + v).join(' · ')),
        chip(s.alerts ? 'alerts on' : 'alerts off', s.alerts ? 'green' : 'grey'), act('Remove', 'searches.remove', () => ({heading: 'Remove this saved search?', submit: 'Remove', build: () => ({name: 'searches.remove', args: {id: s.search_id}})})))) : empty('No saved searches.')));
}

// Employers the candidate can hide from: every invented employer with a posting, and the ones the current view names.
async function hideable() {
  const a = state.account, {postings} = await call('postings.search', {source: 'synthetic', limit: 200, order: 'newest'});
  const known = [...new Map(postings.map(p => [p.employer_id, p.employer_name])), ...a.open_view.affiliates_not_excluded.map(e => [e.employer_id, e.name]), ...a.open_view.excluded.map(e => [e.employer_id, e.name])];
  return [...new Map(known)].filter(([id]) => id !== a.current_employer_id).sort((x, y) => x[1].localeCompare(y[1]));
}
// Open to work has a page of its own: what the candidate is looking for, who is shown it, and, before anything is stored,
// the App's own answer to "who will see this" for the choices on the form.
async function showOpenToWork() {
  strip.hidden = true; collection.replaceChildren();
  const a = state.account, employers = await hideable(), version = (await call('account.get')).version, editable = has('account.update');
  const set = fieldset([{name: 'status', label: 'Who can see that you are open to work', type: 'radios', value: a.search_status, options: [['open_to_recruiters', 'Recruiters only', 'Recruiters at other employers are shown it. Your current employer and the employers you hide are not.'],
      ['open_to_everyone', 'Everyone', 'Shown on your profile to everyone, your current employer included.'], ['not_looking', 'Nobody', 'You are not shown as looking. Recruiters can still write to you.']]},
    {name: 'modes', label: 'Work modes', type: 'checks', value: a.preferences.work_modes, options: [['remote', 'Remote'], ['hybrid', 'Hybrid'], ['on_site', 'On-site']]},
    {name: 'locations', label: 'Places, separated by commas', value: a.preferences.locations.join(', '), placeholder: 'Any place'}, {name: 'salary', label: 'Salary from, a year (blank for none)', type: 'number', value: a.preferences.salary_min ?? ''},
    {name: 'hidden', label: 'Also hide from these employers', type: 'checks', value: a.hidden_from_employer_ids, options: employers}]);
  const error = el('p', {role: 'alert', class: 'form-error'}), box = el('div', {id: 'visibility-preview', 'aria-live': 'polite'}, openView(a.open_view));
  const save = editable ? el('button', {type: 'submit', class: 'primary', 'data-action': 'account.update'}, 'Save') : null;
  const patch = v => ({search_status: v.status, hidden_from_employer_ids: v.hidden, preferences: {locations: v.locations.split(',').map(x => x.trim()).filter(Boolean), work_modes: v.modes, salary_min: v.salary === '' ? null : Number(v.salary)}});
  const send = sender(version, v => ({name: 'account.update', args: {id: a.account_id, patch: patch(v)}}), async () => { say('Saved.'); location.hash = '#/profile'; });
  let asked = 0;
  const look = async () => { const n = ++asked, v = set.values(); error.textContent = '';
    try { const view = (await call('account.preview', {search_status: v.status, hidden_from_employer_ids: v.hidden})).open_view; if (n === asked) { put(box, openView(view)); box.dataset.for = v.status + ':' + v.hidden.join(','); } } catch (e) { error.textContent = e.message + (e.code ? ' [' + e.code + ']' : ''); } };
  const form = el('form', {class: 'wb-otw-form', onsubmit: e => { e.preventDefault(); if (save) send(set.values(), error, save); }, onchange: e => { if (['status', 'hidden'].includes(e.target.name)) look(); }},
    el('div', {class: 'wb-card-head'}, face(a.name, 56), el('div', {}, el('h2', {}, 'Open to work'), el('p', {class: 'muted'}, a.name + ' · ' + a.headline))),
    el('p', {class: 'muted'}, 'Say what you are looking for and choose who is shown it. Nothing is stored until you save.'),
    el('fieldset', {class: 'wb-step'}, el('legend', {}, 'What you are looking for'), el('div', {class: 'fields'}, set.rows.slice(1, 4))),
    el('fieldset', {class: 'wb-step'}, el('legend', {}, 'Who is shown it'), el('div', {class: 'fields'}, set.rows[0], set.rows[4])),
    el('fieldset', {class: 'wb-step'}, el('legend', {}, 'Result of these choices'), el('p', {class: 'muted'}, 'Updated as you choose; it is stored only when you save.'), box), error,
    el('div', {class: 'form-actions'}, link('profile', {class: 'wb-button wb-cancel'}, editable ? 'Cancel' : 'Back'), save));
  if (!editable) for (const input of form.querySelectorAll('input')) input.disabled = true;
  put(detail, link('profile', {class: 'wb-back'}, icon('back', 18), 'Back to profile'), el('div', {class: 'wb-sheet wb-page'}, form));
}

// Sources and credits: where the real postings and the seals come from, and what is invented.
async function showCredits() {
  strip.hidden = true; collection.replaceChildren();
  const c = await (await fetch('/credits.json')).json(), out = (href, text) => el('a', {href, target: '_blank', rel: 'noopener noreferrer'}, text);
  put(detail, el('div', {class: 'wb-column'}, el('h2', {class: 'wb-title'}, 'Sources and credits'),
    el('div', {class: 'wb-sheet'}, el('h3', {}, 'Real: federal announcements'), el('p', {class: 'body-text'}, 'Postings marked “Browse only” are dated copies of public federal job announcements from USAJOBS (Historic JOA). Each keeps its control number and a link to the official announcement. Wrenboard is not operated, sponsored or endorsed by OPM or by any agency, takes no application for these postings and sends nothing to USAJOBS.'),
      el('p', {}, out('https://developer.usajobs.gov/api-reference/get-api-historicjoa', 'USAJOBS Historic JOA'), ' · ', out('https://developer.usajobs.gov/guides/terms-of-use', 'terms of use'))),
    el('div', {class: 'wb-sheet'}, el('h3', {}, 'Invented: everything else'), el('p', {class: 'body-text'}, 'The candidate, every other employer, recruiter and posting, and every application, résumé, interview, offer and message are made up for this Environment. An invented employer has no real logo; the page draws its mark from the name.')),
    el('div', {class: 'wb-sheet', id: 'seals'}, el('h3', {}, 'Department seals'), el('p', {class: 'body-text'}, c.note), el('p', {class: 'muted'}, c.employers_with_a_logo + ' of ' + c.employers_federal + ' federal employers show a seal. None is shipped for: ' + (c.departments_without_a_logo.join(', ') || 'nobody') + '.'),
      c.logos.map(l => el('div', {class: 'wb-credit', 'data-logo': l.file}, el('img', {src: '/' + l.file, width: 48, height: 48, alt: 'Seal of the ' + l.department}),
        el('div', {}, el('strong', {}, l.department), el('p', {class: 'muted'}, out(l.page, l.commons_title.replace(/^File:/, '')), ' · Wikimedia Commons · ' + l.license + (l.restrictions.length ? ' · Commons notes: ' + l.restrictions.join(', ') : '') + ' · retrieved ' + l.retrieved_at.slice(0, 10))))))));
}

async function showNotifications() {
  strip.hidden = true; collection.replaceChildren();
  const {notifications, total} = await call('notifications.list', {limit: 200, offset: Math.max(0, (await call('notifications.list', {limit: 1})).total - 200)});
  const target = n => n.thread_id ? 'messages/' + n.thread_id : n.application_id ? 'applications/' + n.application_id : n.posting_id ? 'jobs/' + n.posting_id : null;
  put(detail, el('div', {class: 'wb-column'}, el('h2', {class: 'wb-title'}, 'Notifications', el('span', {class: 'collection-count'}, String(total))), notifications.length ? [...notifications].reverse().map(n => el('article', {class: 'wb-note', 'data-notification-id': n.notification_id},
    icon(n.kind.startsWith('message') ? 'chat' : n.kind.startsWith('interview') ? 'calendar' : n.kind.startsWith('search') ? 'search' : 'paper', 22), el('div', {}, target(n) ? link(target(n), {}, n.text) : el('span', {}, n.text), el('p', {class: 'muted'}, KIND[n.kind] + ' · ' + when(n.at))))) : empty('No notifications.')));
}

// The address decides the page. An unknown or empty address opens Jobs.
function readAddress() {
  const [path, search = ''] = location.hash.replace(/^#\/?/, '').split('?'), [view, id, sub] = path.split('/').map(decodeURIComponent), params = new URLSearchParams(search);
  state.view = VIEWS.some(v => v[0] === view) || view === 'credits' ? view : 'jobs'; state.id = state.view === view && id ? id : null; state.sub = state.view === 'jobs' && sub === 'apply' && id ? 'apply' : state.view === 'profile' && id === 'open-to-work' ? 'open-to-work' : null;
  if (state.sub === 'open-to-work') state.id = null;
  state.apply = state.sub === 'apply' ? {step: params.get('step'), resume: params.get('resume'), v: params.get('v')} : {};
  if (state.view === 'jobs' && !state.sub) state.filters = Object.fromEntries(FILTERS.map(k => [k, params.get(k) || '']).filter(([, v]) => v));
}
async function refresh() {
  try {
    say('Loading…'); readAddress();
    state.tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    const a = state.account = (await call('account.get')).account; state.zone = a.time_zone;
    nav.replaceChildren(...VIEWS.map(([id, label, glyph]) => link(id === 'jobs' ? 'jobs' + query() : id, {'data-view': id, 'aria-current': id === state.view ? 'page' : null}, id === 'profile' ? face(a.name, 24) : icon(glyph), el('span', {}, label))));
    const q = el('input', {name: 'query', type: 'search', value: state.filters.q || '', placeholder: 'Title, employer or keyword', 'aria-label': 'Search postings'}), loc = el('input', {name: 'location', type: 'search', value: state.filters.loc || '', placeholder: 'City or Remote', 'aria-label': 'Location'});
    put(finder, el('form', {class: 'wb-search-form', role: 'search', onsubmit: e => { e.preventDefault(); state.limit = 25; go('jobs' + query({q: q.value.trim(), loc: loc.value.trim()})); }}, el('span', {class: 'wb-search-kind'}, 'Jobs'), q, loc, el('button', {type: 'submit', class: 'wb-plain', 'aria-label': 'Search'}, icon('search', 20))),
      el('button', {type: 'button', id: 'refresh', class: 'wb-plain', 'aria-label': 'Refresh', title: 'Refresh', onclick: refresh}, icon('refresh')));
    document.body.dataset.view = state.sub || state.view; document.body.dataset.selected = state.id && !state.sub ? 'true' : 'false';
    await ({jobs: state.sub ? showApply : showJobs, applications: showApplications, interviews: showInterviews, messages: showMessages, profile: state.sub ? showOpenToWork : showProfile, notifications: showNotifications, credits: showCredits})[state.view]();
    document.title = (detail.querySelector('h2')?.firstChild?.textContent || VIEWS.find(v => v[0] === state.view)?.[1] || 'Sources and credits') + ' · Wrenboard · PALE';
    say('Signed in as ' + a.name + ' · ' + SEARCH[a.search_status] + ' · App time ' + when(a.now) + ' (' + a.time_zone.split('/')[1].replace('_', ' ') + ')');
  } catch (e) { say(e.message, true); }
}
document.title = 'Wrenboard · PALE'; document.body.dataset.app = APP;
document.querySelector('#app').replaceChildren(el('div', {class: 'wb-shell'},
  el('header', {class: 'wb-top'}, el('div', {class: 'wb-bar'}, link('jobs', {class: 'wb-brand'}, el('h1', {}, 'wren', el('span', {}, 'board'))), finder, nav), strip),
  el('main', {class: 'wb-main'}, collection, detail), el('footer', {class: 'wb-foot'}, status, link('credits', {class: 'wb-credits-link'}, 'Sources and credits'))), dialog);
addEventListener('hashchange', () => { scrollTo(0, 0); refresh(); });
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + '#/jobs'); ({csrf: state.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: state.csrf} = await request('/session'));
    try { state.logos = await (await fetch('/logos/index.json')).json(); } catch { state.logos = {}; }
    await refresh();
  } catch (e) { say(e.message, true); }
})();
