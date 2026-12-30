// CivicDesk pages. Each page function receives the client context (call, has, write, el, navigate, query, fmt) and
// returns the DOM of the page body; shell() wraps it in the notice strip, header and footer shared by every page.
// Everything shown comes from the App's own tools; the browser keeps no business state of its own.
const T = 'civicdesk.';
const PAGE_SIZE = 10, MAX_CHARS = 5000, MIN_CHARS = 40;
const MAX_NAME = 200, MAX_QUERY = 500;   // the limits of the tools (scripts/contracts.cjs): a name or organization, and a search keyword
const KIND = {notice:'Proposed Rule', extension:'Proposed Rule: Comment Period Extension', correction:'Proposed Rule: Correction', supporting:'Supporting & Related Material', analysis:'Regulatory Analysis'};
const KIND_BADGE = {notice:'P', extension:'E', correction:'C', supporting:'S', analysis:'A'};
const ACTION = {published:'Published', period_extended:'Comment period extended', correction_published:'Correction published', submitted:'Submitted', posted:'Posted', returned:'Returned', created:'Created', updated:'Updated'};
const STATUS = {open:'Open for Comments', extended:'Open for Comments', closed:'Closed'};
const CSTATUS = {received:'Received', posted:'Posted', returned:'Returned', draft:'Draft'};
const NETWORK = 'network';   // the code app.js gives a request that never reached the portal or whose answer was lost
// An answer that does not say what happened: the request never came back (network) or the Host failed (a 5xx status, code "http").
// Either way a write may or may not have gone through, so the pages read the portal before they report (the same rule as app.js).
const unknownOutcome = e => e.code === NETWORK || e.code === 'http';

export const fmt = {
  date:(v, tz) => v ? new Intl.DateTimeFormat('en-US', {timeZone:tz, month:'short', day:'numeric', year:'numeric'}).format(new Date(v)) : '—',
  dateTime:(v, tz) => {if (!v) return '—'; const d = new Date(v); return fmt.date(v, tz) + ' at ' + new Intl.DateTimeFormat('en-US', {timeZone:tz, hour:'numeric', minute:'2-digit', timeZoneName:'short'}).format(d);},
  num:n => Number(n || 0).toLocaleString('en-US'),
  bytes:n => n < 1024 ? n + ' bytes' : (n / 1024).toFixed(1) + ' KB',
  days:n => n + (n === 1 ? ' Day' : ' Days'),
  plural:(n, one, many) => fmt.num(n) + ' ' + (n === 1 ? one : many)
};
const list = v => (v || '').split(',').filter(Boolean);
const qs = (query, patch) => {const q = new URLSearchParams(); for (const [k, v] of Object.entries({...query, ...patch})) if (v !== '' && v != null && v !== false) q.set(k, v); const s = q.toString(); return s ? '?' + s : '';};
const dayMs = 86400000;

// ---- shared chrome ----
export function shell({el}, body) {
  const frag = document.createDocumentFragment();
  frag.append(
    el('div', {class:'gov-banner'}, el('div', {class:'container'}, el('span', {}, 'CivicDesk · Public comments on proposed rules from federal agencies'))),
    el('header', {class:'site-header'}, el('div', {class:'container header-row'},
      el('a', {class:'brand', href:'/', 'aria-label':'CivicDesk home'}, el('span', {class:'brand-name'}, 'CivicDesk'), el('span', {class:'brand-tag'}, 'Your voice on proposed rules')),
      el('nav', {class:'header-nav', 'aria-label':'Site'}, el('a', {class:'btn btn-outline-light', href:'/comments'}, 'My Comments')))),
    el('main', {id:'main', class:'page-main'}, body),
    el('footer', {class:'site-footer'},
      el('div', {class:'container footer-main'}, el('span', {class:'brand brand-footer'}, el('span', {class:'brand-name'}, 'CivicDesk'), el('span', {class:'brand-tag'}, 'Your voice on proposed rules')),
        el('ul', {class:'footer-links'}, [['Open dockets', '/search?status=open'], ['Closing soon', '/search?status=open&due=7'], ['All dockets', '/search'], ['Documents', '/search/document'], ['My comments', '/comments'], ['Commenting guidance', '/guidance']].map(([t, h]) => el('li', {}, el('a', {href:h}, t))))),
      el('div', {class:'footer-strip'}, el('div', {class:'container'},
        el('ul', {}, el('li', {}, el('a', {href:'/guidance#privacy'}, 'Privacy & public record notice')), el('li', {}, el('a', {href:'/guidance#checklist'}, 'Commenter’s checklist')), el('li', {}, el('a', {href:'/guidance#rules'}, 'Portal rules'))),
        el('a', {href:'/guidance'}, 'Help')))));
  return frag;
}
const badge = (letter, cls = '') => ({el}) => el('span', {class:'type-badge ' + cls, 'aria-hidden':'true'}, letter);
function searchBand({el, query}, current, {placeholder, action, value}) {
  return el('section', {class:'search-band', 'aria-label':'Search'}, el('div', {class:'container'},
    el('form', {class:'search-form', action, 'data-navigate':'1', role:'search'}, el('input', {type:'search', name:'q', placeholder, value:value || '', 'aria-label':placeholder, maxlength:String(MAX_QUERY)}), el('button', {class:'btn btn-search', type:'submit'}, 'Search')),
    el('ul', {class:'tabs', role:'tablist'},
      [['dockets', 'Dockets', '/search'], ['documents', 'Documents', '/search/document'], ['comments', 'My Comments', '/comments']].map(([id, label, href]) =>
        el('li', {}, el('a', {href:href + (value ? '?q=' + encodeURIComponent(value) : ''), 'aria-current':id === current ? 'page' : false}, el('span', {class:'tab-ico', 'aria-hidden':'true'}), label))))));
}
const infoBox = (el, cls, label, value, extra) => el('div', {class:'info-box ' + cls}, el('strong', {}, label), el('span', {}, value), extra || null);
const bar = (el, title) => el('h3', {class:'bar'}, title);
// A facet group folds on its heading (the sign beside it is the control: − open, + folded).
const facetGroup = (el, title, items) => {
  const list = el('ul', {}, items), sign = el('span', {class:'facet-sign', 'aria-hidden':'true'}, '−');
  const toggle = el('button', {type:'button', class:'facet-toggle', 'aria-expanded':'true', onclick:() => {const open = list.hidden; list.hidden = !open; toggle.setAttribute('aria-expanded', String(open)); sign.textContent = open ? '−' : '+';}}, title, sign);
  return el('div', {class:'facet'}, el('h3', {}, toggle), list);
};
// Below 1,100 px the pages are one column and the refine column would stand above every result, so there it folds behind a
// "Filters" button (the number of filters in force in its label). Whether it is open is remembered for the session, and a
// filter applied from the open panel brings the results into view (navigate(..., {results:true})).
const refinePanel = (el, aside, active) => {
  let open = false; try {open = sessionStorage.getItem('civicdesk.filters.open') === '1';} catch {}
  const wrap = el('div', {class:'refine-wrap' + (open ? ' open' : ''), 'data-refine':'1'});
  const button = el('button', {type:'button', class:'btn btn-outline refine-toggle', 'aria-expanded':String(open), 'aria-controls':'refine-panel', onclick:() => {const now = !wrap.classList.contains('open'); wrap.classList.toggle('open', now); button.setAttribute('aria-expanded', String(now)); try {sessionStorage.setItem('civicdesk.filters.open', now ? '1' : '0');} catch {}}}, 'Filters' + (active ? ' (' + fmt.num(active) + ')' : ''));
  aside.id = 'refine-panel';
  wrap.append(button, aside); return wrap;
};
const facetId = (group, value) => 'facet-' + group + '-' + String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-');
const facetItem = (el, {label, count, checked, onchange, id}) => el('li', {}, el('label', {}, el('input', {type:'checkbox', checked:checked, onchange, id:id || false}), el('span', {}, label, ' ', el('span', {class:'n'}, '(' + fmt.num(count) + ')'))));
function pager(el, query, page, total) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE)); if (pages < 2 || page > pages) return null;
  // Every link is a full path. A bare query would be empty for page 1 with no filter, and an empty link stays on the page it is on.
  const link = (n, label = String(n)) => n === page ? el('span', {'aria-current':'page'}, label) : el('a', {href:location.pathname + qs(query, {page:n === 1 ? '' : n})}, label);
  const items = []; if (page > 1) items.push(link(page - 1, '‹ Previous'));
  for (let n = 1; n <= pages; n++) items.push(link(n));
  if (page < pages) items.push(link(page + 1, 'Next ›'));
  return el('nav', {class:'pager', 'aria-label':'Pagination'}, ...items);
}
// Pages run from 1 to the last page that holds a result. A page number past the last page is told so in plain words, with links
// back; it is never reported as "nothing matches", because the filters did match.
function paging(query, total) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE)), asked = Number(query.page), page = Number.isFinite(asked) && asked >= 1 ? Math.floor(asked) : 1;
  return {page, pages, past:total > 0 && page > pages, slice:items => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)};
}
const showing = ({page, pages, past}, total, one, many) => past ? fmt.plural(total, one, many) + ' on ' + fmt.plural(pages, 'page', 'pages')
  : 'Showing ' + fmt.num((page - 1) * PAGE_SIZE + 1) + '–' + fmt.num(Math.min(page * PAGE_SIZE, total)) + ' of ' + fmt.plural(total, one, many);
const pastEnd = (el, query, {page, pages}) => el('div', {class:'empty-results', 'data-past-end':'1'}, 'Page ' + fmt.num(page) + ' does not exist. ', el('a', {href:location.pathname + qs(query, {page:''})}, 'Go to page 1'),
  ...(pages > 1 ? [' or ', el('a', {href:location.pathname + qs(query, {page:pages})}, 'go to the last page, page ' + fmt.num(pages))] : []), '.');
const sortSelect = (el, query, options, current) => el('div', {class:'sort-by'}, el('label', {for:'sort'}, 'Sort by'), el('select', {id:'sort', onchange:e => {location.href !== null; e.target.dispatchEvent(new CustomEvent('navigate', {bubbles:true}));}, 'data-sort':'1'}, ...options.map(([v, t]) => el('option', {value:v, selected:v === current}, t))));

function docketCard(ctx, d) {
  const {el} = ctx, open = d.status !== 'closed';
  return el('article', {class:'result', 'data-id':d.docket_id, 'data-kind':'docket'}, badge('R')(ctx),
    el('div', {class:'result-kind'}, 'Rulemaking'),
    el('h3', {class:'result-title'}, el('a', {href:'/docket/' + encodeURIComponent(d.docket_id)}, d.title)),
    el('div', {class:'result-meta'}, el('span', {}, el('strong', {}, 'Agency'), d.agency.name), el('span', {}, el('strong', {}, 'Docket ID'), d.docket_id), el('span', {}, el('strong', {}, 'Comments'), fmt.num(d.public_comment_count))),
    el('div', {class:'result-foot'},
      open ? el('span', {class:'status-badge'}, 'Open for Comments') : el('span', {class:'status-badge closed'}, 'Closed'),
      el('span', {class:'period-box' + (open ? '' : ' muted')}, el('span', {}, open ? 'Comment Period Ends:' : 'Comment Period Ended:'), el('strong', {}, fmt.dateTime(d.closes_at, d.agency.timezone))),
      d.extended_from ? el('span', {class:'status-badge extended'}, 'Extended') : null,
      d.my_comment_ids.length ? el('span', {class:'status-badge posted'}, 'You commented') : d.my_draft_id ? el('span', {class:'status-badge draft'}, 'Draft saved') : null,
      open ? el('a', {class:'btn btn-primary', href:'/commenton/' + encodeURIComponent(d.docket_id)}, d.my_draft_id ? 'Continue Draft' : 'Comment') : null));
}
function documentCard(ctx, d, x) {
  const {el} = ctx, open = d.status !== 'closed';
  return el('article', {class:'result', 'data-id':x.document_id, 'data-kind':'document'}, badge(KIND_BADGE[x.kind] || 'D', 'doc')(ctx),
    el('div', {class:'result-kind'}, KIND[x.kind] || x.kind),
    el('h3', {class:'result-title'}, el('a', {href:'/document/' + encodeURIComponent(d.docket_id) + '/' + encodeURIComponent(x.document_id)}, x.title)),
    el('div', {class:'result-meta'}, el('span', {}, el('strong', {}, 'Agency'), d.agency.name), el('span', {}, el('strong', {}, 'Posted'), fmt.date(x.published_at, d.agency.timezone)), el('span', {}, el('strong', {}, 'ID'), x.document_id), el('span', {}, el('strong', {}, 'Docket'), d.docket_id), el('span', {}, (x.mime_type === 'application/pdf' ? 'PDF' : 'Text') + ', ' + fmt.bytes(x.bytes))),
    el('div', {class:'result-foot'},
      open ? el('span', {class:'status-badge'}, 'Open for Comments') : el('span', {class:'status-badge closed'}, 'Closed'),
      el('span', {class:'period-box' + (open ? '' : ' muted')}, el('span', {}, open ? 'Comment Period Ends:' : 'Comment Period Ended:'), el('strong', {}, fmt.dateTime(d.closes_at, d.agency.timezone))),
      el('button', {type:'button', class:'btn btn-outline', onclick:e => downloadDocument(ctx, d.docket_id, x.document_id, e.target)}, 'Download'),
      open ? el('a', {class:'btn btn-primary', href:'/commenton/' + encodeURIComponent(d.docket_id)}, 'Comment') : null));
}
async function downloadDocument(ctx, docketId, documentId, button) {
  if (button) {button.disabled = true; button.parentNode.querySelectorAll('.inline-alert').forEach(n => n.remove());}
  try {
    const r = await ctx.call(T + 'dockets.documents', {id:docketId});
    const x = r.documents.find(y => y.document_id === documentId); if (!x) throw Object.assign(new Error('This document is no longer listed on the docket.'), {code:'not_found'});
    ctx.download(x.file.filename || documentId + (x.mime_type === 'application/pdf' ? '.pdf' : '.txt'), x.file.mime_type, Uint8Array.from(atob(x.file.base64), ch => ch.charCodeAt(0)));
  } catch (e) {
    // A download that did not happen says so where the button is, instead of doing nothing.
    if (button) button.insertAdjacentElement('afterend', ctx.el('span', {class:'inline-alert', role:'alert', 'data-code':e.code || 'error'}, e.code === NETWORK ? 'Not downloaded: the portal could not be reached. Try again.' : 'Not downloaded: ' + (PLAIN[e.code] || e.message) + ' Try again.'));
  } finally {if (button) button.disabled = false;}
}
const notice = (el, cls, title, text) => el('div', {class:'notice ' + cls, role:cls === 'warn' ? 'alert' : 'status'}, title ? el('h3', {}, title) : null, text ? el('p', {}, text) : null);
// A refused save or submit is shown as plain sentences for the commenter, never an argument name or an internal ID. A page
// that is out of date (its version is no longer current, or its draft is gone) is told so and pointed to the current state:
// the review page offers My Comments and a reload (nothing typed there can be lost); the comment form passes its own
// links and never a reload, because a reload would discard the text the commenter typed.
const PLAIN = {
  acknowledgment_required:'Check the acknowledgment box to submit.',
  not_found:'This draft was already submitted or removed.',
  stale_version:'This page is out of date: your drafts or comments changed after it was opened. Nothing was changed.',
  draft_changed:'Your draft on this docket was changed elsewhere (another tab, or your agent) after this page was opened. Nothing was changed.',
  network:'The portal could not be reached.',
  session:'Your session has ended: open the access link the Web Host printed, then try again.',
  http:'The portal answered with an error, so it is not known whether this went through.'
};
const link = (el, label, href, onclick) => el('a', {href, ...(onclick ? {onclick} : {})}, label);
// Where the lists were left: "Back to Search" and "Back to My Comments" return to the filters and the page the commenter came from.
const BACK = {search:'/search', comments:'/comments'};
const rememberBack = key => {try {sessionStorage.setItem('civicdesk.back.' + key, location.pathname + location.search);} catch {}};
const backTo = key => {try {return sessionStorage.getItem('civicdesk.back.' + key) || BACK[key];} catch {return BACK[key];}};
// What was typed into the comment form stays in the browser until it is saved: leaving the form by any link, by Back or by Reload
// and coming back finds the text again. One rule for the whole form.
const FORM_KEY = id => 'civicdesk.form.' + id;
const storedForm = id => {try {return JSON.parse(sessionStorage.getItem(FORM_KEY(id)) || 'null');} catch {return null;}};
const storeForm = (id, v) => {try {sessionStorage.setItem(FORM_KEY(id), JSON.stringify(v));} catch {}};
const forgetForm = id => {try {sessionStorage.removeItem(FORM_KEY(id));} catch {}};
// A keyword is a list of words; each has to appear somewhere in the text, in any order. The search tool matches the same way.
const words = q => (q || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
const matchesWords = (text, ws) => {const t = String(text).toLowerCase(); return ws.every(w => t.includes(w));};
function refusal(el, e, {title = 'Not submitted', note = null, links = null} = {}) {
  const outdated = e.code === 'not_found' || e.code === 'stale_version';
  const shown = links || (outdated ? [link(el, 'Go to My Comments', '/comments'), (a => {a.setAttribute('data-reload', '1'); return a;})(link(el, 'Reload this page', location.pathname + location.search, ev => {ev.preventDefault(); location.reload();}))] : []);
  return el('div', {class:'notice warn', role:'alert', 'data-code':e.code || ''}, el('h3', {}, title), el('p', {}, (PLAIN[e.code] || e.message) + (note ? ' ' + note : '')),
    shown.length ? el('p', {class:'notice-links'}, ...shown.flatMap((a, i) => i ? [' · ', a] : [a])) : null);
}

// ---- home ----
async function home(ctx) {
  const {el, call} = ctx;
  const [found, mine] = await Promise.all([call(T + 'dockets.search', {status:'all'}), call(T + 'comments.list_mine', {})]);
  const open = found.dockets.filter(d => d.status !== 'closed');
  const due = n => open.filter(d => d.days_left != null && d.days_left <= n).length;
  const agencies = new Map(); for (const d of found.dockets) agencies.set(d.agency.agency_id, {name:d.agency.name, n:(agencies.get(d.agency.agency_id)?.n || 0) + 1});
  const box = (title, items) => el('div', {class:'explore-box'}, el('h3', {}, title), el('ul', {class:'explore-list'}, ...items.map(([label, href, n, cls]) => el('li', {}, el('a', {href}, label), el('span', {class:'count-badge ' + (cls || '')}, fmt.num(n))))));
  return el('div', {},
    el('section', {class:'hero'}, el('div', {class:'container'},
      el('h1', {class:'hero-title'}, 'Make a difference. Submit your comments on proposed rules and let your voice be heard.'),
      el('form', {class:'hero-search', action:'/search', 'data-navigate':'1', role:'search'}, el('input', {type:'search', name:'q', placeholder:'Search for dockets and documents on agency actions', 'aria-label':'Search dockets and documents', maxlength:String(MAX_QUERY)}), el('button', {class:'btn btn-search', type:'submit'}, 'Search')),
      el('p', {class:'hero-links'}, 'Or view all recently added', el('a', {class:'pill', href:'/search?sort=opened'}, 'Dockets'), el('a', {class:'pill', href:'/search/document'}, 'Documents'), el('a', {class:'pill', href:'/comments'}, 'Comments')))),
    el('div', {class:'container home-grid'},
      el('div', {class:'home-main'}, el('section', {class:'tips-card', 'aria-labelledby':'tips'}, el('div', {},
        el('h2', {id:'tips'}, 'Tips on Writing an Effective Comment'),
        el('p', {}, 'Learn how to write an effective comment to make your voice heard in the rulemaking process. Read the ', el('a', {href:'/guidance'}, 'Commenting Guidance'), ' for what agencies weigh: evidence and examples from your own experience, a clear position on the specific proposal, and alternatives the agency could adopt.'),
        el('p', {}, 'Comments are ' + MIN_CHARS + ' to ' + fmt.num(MAX_CHARS) + ' characters, may be anonymous, and become part of the public record once submitted. Deadlines are end of day in the agency’s own time zone.')),
        el('img', {src:'/tips.jpg', alt:'A person writing notes in a notebook at a desk', width:'137', height:'96'})),
        el('section', {class:'due-section', 'aria-labelledby':'due'}, el('h2', {id:'due'}, 'Comment Periods Closing Soon'),
          open.length ? el('div', {class:'due-grid'}, ...sortDockets(open.slice(), 'closing').slice(0, 6).map(d => el('article', {class:'due-card', 'data-id':d.docket_id},
            el('span', {class:'agency'}, badge('R')(ctx), d.agency.name), el('h3', {}, el('a', {href:'/docket/' + encodeURIComponent(d.docket_id)}, d.title)),
            el('span', {class:'due'}, el('strong', {}, 'Comments Due'), ' - ' + fmt.date(d.closes_at, d.agency.timezone) + (d.days_left != null ? ' (' + fmt.days(d.days_left) + ')' : '')))))
            : el('p', {class:'empty-results', 'data-empty':'closing-soon'}, 'No comment period is open at the moment. ', el('a', {href:'/search'}, 'Browse all dockets'), '.'))),
      el('aside', {class:'explore', 'aria-labelledby':'explore'}, el('h2', {id:'explore'}, 'Explore'),
        box('Comments Due Soon', [['Next 3 Days', '/search?status=open&due=3', due(3)], ['Next 7 Days', '/search?status=open&due=7', due(7)], ['Next 15 Days', '/search?status=open&due=15', due(15)], ['Next 30 Days', '/search?status=open&due=30', due(30)]]),
        box('Browse by Agency', [...agencies].map(([id, a]) => [a.name, '/search?agency=' + encodeURIComponent(id), a.n, 'blue'])),
        box('Your Activity', [['Drafts', '/comments?status=draft', mine.drafts.length, 'blue'], ['Submitted comments', '/comments?status=received,posted,returned', mine.comments.length, 'blue'], ['Posted', '/comments?status=posted', mine.comments.filter(c => c.status === 'posted').length, 'blue']]))));
}

// ---- docket search ----
const bucket = d => ({open:d.status !== 'closed', closing:d.status !== 'closed' && d.closing_soon, extended:!!d.extended_from && d.status !== 'closed', closed:d.status === 'closed'});
const SORTS = [['closing', 'Comment period ends (Soonest-Latest)'], ['closing_desc', 'Comment period ends (Latest-Soonest)'], ['opened', 'Opened (Newer-Older)'], ['title', 'Title (A-Z)']];
function sortDockets(items, sort) {
  const byClose = (a, b) => Date.parse(a.closes_at) - Date.parse(b.closes_at);
  if (sort === 'closing_desc') return items.sort((a, b) => byClose(b, a));
  if (sort === 'opened') return items.sort((a, b) => Date.parse(b.opened_at) - Date.parse(a.opened_at));
  if (sort === 'title') return items.sort((a, b) => a.title.localeCompare(b.title));
  return items.sort((a, b) => (a.status === 'closed') - (b.status === 'closed') || (a.status === 'closed' ? byClose(b, a) : byClose(a, b)));
}
function applyFilters(dockets, query) {
  const statuses = list(query.status), agencies = list(query.agency), due = Number(query.due) || 0;
  return dockets.filter(d => {const b = bucket(d); return (!statuses.length || statuses.some(s => b[s])) && (!agencies.length || agencies.includes(d.agency.agency_id)) && (!due || (d.status !== 'closed' && d.days_left != null && d.days_left <= due));});
}
function refineColumn(ctx, dockets, {heading, extra, counts}) {
  const {el, navigate, query} = ctx, statuses = list(query.status), agencies = list(query.agency);
  // Each number is what the box lists when it is ticked: the filters of the other groups, the keyword and the dates stay in
  // force, the group's own filter does not. A page of documents passes its own counter and counts documents.
  const without = group => {const q = {...query}; delete q[group]; return q;};
  const count = counts || ((group, f) => applyFilters(dockets, without(group)).filter(f).length);
  const agencyMap = new Map(); for (const d of dockets) agencyMap.set(d.agency.agency_id, d.agency.name);
  const afterIn = el('input', {type:'date', name:'after', id:'closes-after', value:dayOf(query.after)}), beforeIn = el('input', {type:'date', name:'before', id:'closes-before', value:dayOf(query.before)});
  const dateMessage = el('p', {class:'field-error', role:'alert', 'data-date-error':'1'}); dateMessage.hidden = true;
  // A date the filter cannot use (part of a date, a year of more than four digits) is said at the field, and the results and the
  // filter stay as they were until the date is complete or cleared. A complete date typed but not yet applied travels along when a
  // filter box is ticked, so nothing typed is lost.
  const validDay = inp => !inp.validity.badInput && (inp.value === '' || !!dayOf(inp.value));
  const typedDates = () => ({after:validDay(afterIn) ? afterIn.value : (query.after || ''), before:validDay(beforeIn) ? beforeIn.value : (query.before || '')});
  const toggle = (key, value) => () => {const cur = list(query[key]); const next = cur.includes(value) ? cur.filter(x => x !== value) : [...cur, value]; navigate('/' + location.pathname.slice(1) + qs(query, {...typedDates(), [key]:next.join(','), page:''}), {results:true});};
  const apply = () => {
    const bad = [[afterIn, 'on or after'], [beforeIn, 'on or before']].filter(([inp]) => !validDay(inp));
    if (bad.length) {dateMessage.textContent = 'The "closes ' + bad.map(([, what]) => what).join('" and "closes ') + '" date is not a complete date (a year of four digits, a month and a day). Enter it in full or clear it; the results are unchanged.'; dateMessage.hidden = false; bad[0][0].focus(); return;}
    dateMessage.hidden = true;
    navigate('/' + location.pathname.slice(1) + qs(query, {after:afterIn.value, before:beforeIn.value, page:''}), {results:true});
  };
  const dates = el('div', {class:'date-row'}, el('label', {}, 'Closes on or after', afterIn), el('label', {}, 'Closes on or before', beforeIn), dateMessage, el('button', {type:'button', class:'btn btn-outline', id:'apply-dates', onclick:apply}, 'Apply dates'));
  return el('aside', {class:'refine', 'aria-labelledby':'refine'}, el('h2', {id:'refine'}, heading), extra || null,
    facetGroup(el, 'Comment Period', [['open', 'Open for comment'], ['closing', 'Closing within 7 days'], ['extended', 'Extended'], ['closed', 'Closed']].map(([k, label]) => facetItem(el, {id:facetId('status', k), label, count:count('status', d => bucket(d)[k]), checked:statuses.includes(k), onchange:toggle('status', k)}))),
    facetGroup(el, 'Agency', [...agencyMap].map(([id, name]) => facetItem(el, {id:facetId('agency', id), label:name, count:count('agency', d => d.agency.agency_id === id), checked:agencies.includes(id), onchange:toggle('agency', id)}))),
    el('div', {class:'facet'}, el('h3', {}, 'Comment Period Closes'), dates));
}
function resultsHead(ctx, title, sortOptions) {
  const {el, navigate, query} = ctx;
  return el('div', {class:'results-head'}, el('h2', {}, title), el('div', {class:'sort-by'}, el('label', {for:'sort'}, 'Sort by'), el('select', {id:'sort', onchange:e => navigate('/' + location.pathname.slice(1) + qs(query, {sort:e.target.value, page:''}))}, ...sortOptions.map(([v, t]) => el('option', {value:v, selected:v === (query.sort || sortOptions[0][0])}, t)))));
}
function chips(ctx, labels) {
  const {el, query} = ctx; if (!labels.length) return null;
  return el('div', {class:'results-summary'}, el('div', {}, ...labels.map(([text, patch]) => el('span', {class:'chip'}, text, el('a', {href:'/' + location.pathname.slice(1) + qs(query, {...patch, page:''}), 'aria-label':'Remove ' + text}, '✕')))), el('a', {href:location.pathname}, 'Clear Filters'));
}
// A filter date is a real calendar day written YYYY-MM-DD. Anything else in the address is ignored, like an unknown status,
// and a real one is shown like every other date on the pages.
const dayOf = v => {const d = new Date((v || '') + 'T00:00:00Z'); return /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : '';};
const dayLabel = v => fmt.date(v + 'T00:00:00Z', 'UTC');
const closingArgs = query => ({...(dayOf(query.after) ? {closing_after:query.after} : {}), ...(dayOf(query.before) ? {closing_before:query.before} : {})});
function activeChips(query) {
  const out = [];
  if (query.q) out.push(['“' + query.q + '”', {q:''}]);
  for (const s of list(query.status)) out.push([{open:'Open for comment', closing:'Closing within 7 days', extended:'Extended', closed:'Closed'}[s] || s, {status:list(query.status).filter(x => x !== s).join(',')}]);
  for (const a of list(query.agency)) out.push([a, {agency:list(query.agency).filter(x => x !== a).join(',')}]);
  if (query.due) out.push(['Due within ' + (Number(query.due) === 1 ? '1 day' : query.due + ' days'), {due:''}]);
  if (dayOf(query.after)) out.push(['Closes on or after ' + dayLabel(query.after), {after:''}]);
  if (dayOf(query.before)) out.push(['Closes on or before ' + dayLabel(query.before), {before:''}]);
  return out;
}
// A search longer than the tool accepts can only come from a hand-made address, because the boxes stop at the limit. It is
// answered on the search page in plain words, never with the general error page.
const tooLong = query => (query.q || '').length > MAX_QUERY;
function searchTooLong(ctx, current, band) {
  const {el, query} = ctx;
  return el('div', {}, searchBand(ctx, current, {...band, value:''}), el('div', {class:'container'}, el('a', {class:'back-link', href:'/'}, 'Back to Homepage'),
    el('div', {class:'notice warn', role:'alert', 'data-code':'search_too_long'}, el('h3', {}, 'Your search is too long'), el('p', {}, 'A search can be up to ' + MAX_QUERY + ' characters, and this one has ' + fmt.num(query.q.length) + '. Shorten it and search again.'))));
}
async function search(ctx) {
  const {el, call, query} = ctx;
  if (tooLong(query)) return searchTooLong(ctx, 'dockets', {placeholder:'Search dockets by title, agency or ID', action:'/search'});
  rememberBack('search');
  const found = await call(T + 'dockets.search', {status:'all', query:query.q || '', ...closingArgs(query)});
  const shown = sortDockets(applyFilters(found.dockets, query), query.sort), pg = paging(query, shown.length), slice = pg.slice(shown);
  return el('div', {}, searchBand(ctx, 'dockets', {placeholder:'Search dockets by title, agency or ID', action:'/search', value:query.q}),
    el('div', {class:'container'}, el('a', {class:'back-link', href:'/'}, 'Back to Homepage'),
      el('div', {class:'two-col'}, refinePanel(el, refineColumn(ctx, found.dockets, {heading:'Refine Dockets Results'}), activeChips(query).length),
        el('section', {'aria-label':'Search results', 'data-results':'1'}, resultsHead(ctx, 'Search Results', SORTS), chips(ctx, activeChips(query)),
          el('p', {class:'results-summary'}, el('span', {}, shown.length ? showing(pg, shown.length, 'docket', 'dockets') : 'No dockets match')),
          ...(pg.past ? [pastEnd(el, query, pg)] : slice.length ? slice.map(d => docketCard(ctx, d)) : [el('div', {class:'empty-results'}, 'No dockets match these filters. ', el('a', {href:'/search'}, 'Clear the filters'), ' or search for another term.')]),
          pager(el, query, pg.page, shown.length)))));
}
async function searchDocuments(ctx) {
  const {el, call, query} = ctx;
  if (tooLong(query)) return searchTooLong(ctx, 'documents', {placeholder:'Search documents by docket title, agency or ID', action:'/search/document'});
  rememberBack('search');
  const found = await call(T + 'dockets.search', {status:'all', query:query.q || '', ...closingArgs(query)});
  const types = list(query.type);
  // Every docket the keyword and the dates find is read, so that each filter box can count what it would list under the other
  // groups' filters. A docket found by its own title, agency or ID lists all its documents. A docket found only through a
  // document's ID lists the documents whose ID matches, so a search for one document's ID shows that document.
  const full = await Promise.all(found.dockets.map(d => call(T + 'dockets.get', {id:d.docket_id}).then(r => r.docket)));
  const ws = words(query.q), whole = d => !ws.length || matchesWords([d.docket_id, d.title, d.summary, d.agency.name, d.agency.acronym].join(' '), ws);
  const matched = full.flatMap(d => {const all = whole(d); return d.documents.filter(x => all || matchesWords(x.id, ws)).map(x => ({d, x}));});
  const under = (docketQuery, typeList, openOnly) => matched.filter(({d, x}) => applyFilters([d], docketQuery).length && (!typeList.length || typeList.includes(x.kind)) && (!openOnly || d.status !== 'closed'));
  const without = group => {const q = {...query}; delete q[group]; return q;};
  const docs = under(query, types, !!query.openonly);
  const sort = query.sort || 'posted';
  docs.sort((a, b) => sort === 'posted_asc' ? Date.parse(a.x.published_at) - Date.parse(b.x.published_at) : sort === 'title' ? a.x.title.localeCompare(b.x.title) : Date.parse(b.x.published_at) - Date.parse(a.x.published_at));
  const pg = paging(query, docs.length), slice = pg.slice(docs);
  const extra = el('div', {}, el('div', {class:'facet-note'}, el('input', {type:'checkbox', id:'openonly', checked:!!query.openonly, onchange:e => ctx.navigate('/search/document' + qs(query, {openonly:e.target.checked ? '1' : '', page:''}), {results:true})}), el('label', {for:'openonly'}, 'Only show documents open for comment (' + fmt.num(under(query, types, true).length) + ')')),
    facetGroup(el, 'Document Type', Object.keys(KIND).map(k => facetItem(el, {id:facetId('type', k), label:KIND[k], count:under(query, [], !!query.openonly).filter(({x}) => x.kind === k).length, checked:types.includes(k), onchange:() => {const next = types.includes(k) ? types.filter(x => x !== k) : [...types, k]; ctx.navigate('/search/document' + qs(query, {type:next.join(','), page:''}), {results:true});}}))));
  const active = activeChips(query).length + types.length + (query.openonly ? 1 : 0);
  return el('div', {}, searchBand(ctx, 'documents', {placeholder:'Search documents by docket title, agency or ID', action:'/search/document', value:query.q}),
    el('div', {class:'container'}, el('a', {class:'back-link', href:'/'}, 'Back to Homepage'),
      el('div', {class:'two-col'}, refinePanel(el, refineColumn(ctx, found.dockets, {heading:'Refine Documents Results', extra, counts:(group, f) => under(without(group), types, !!query.openonly).filter(({d}) => f(d)).length}), active),
        el('section', {'aria-label':'Search results', 'data-results':'1'}, resultsHead(ctx, 'Search Results', [['posted', 'Posted (Newer-Older)'], ['posted_asc', 'Posted (Older-Newer)'], ['title', 'Title (A-Z)']]), chips(ctx, [...activeChips(query), ...types.map(t => [KIND[t], {type:types.filter(x => x !== t).join(',')}]), ...(query.openonly ? [['Open for comment only', {openonly:''}]] : [])]),
          el('p', {class:'results-summary'}, el('span', {}, docs.length ? showing(pg, docs.length, 'document', 'documents') : 'No documents match')),
          ...(pg.past ? [pastEnd(el, query, pg)] : slice.length ? slice.map(({d, x}) => documentCard(ctx, d, x)) : [el('div', {class:'empty-results'}, 'No documents match these filters.')]),
          pager(el, query, pg.page, docs.length)))));
}

// ---- docket ----
function docketHead(ctx, d, tab) {
  const {el} = ctx, open = d.status !== 'closed', id = encodeURIComponent(d.docket_id);
  return el('div', {class:'page-head'}, el('div', {class:'container'},
    el('a', {class:'back-link', href:backTo('search')}, 'Back to Search'),
    el('div', {class:'kind-line'}, badge('R')(ctx), 'Rulemaking Docket'),
    el('h1', {class:'page-title'}, d.title),
    el('p', {class:'page-sub'}, 'Created by the ', el('strong', {}, d.agency.name)),
    el('div', {class:'head-actions'},
      open ? el('a', {class:'btn btn-primary', href:'/commenton/' + id, 'data-action':'comment'}, d.my_draft_id ? 'Continue Your Draft' : 'Open for Comments') : el('span', {class:'status-badge closed', 'data-closed':'1'}, 'Comment Period Closed'),
      el('span', {class:'period-box' + (open ? '' : ' muted')}, el('span', {}, open ? 'Comment Period Ends:' : 'Comment Period Ended:'), el('strong', {}, fmt.dateTime(d.closes_at, d.agency.timezone)), d.extended_from ? el('span', {class:'status-badge extended'}, 'Extended from ' + fmt.date(d.extended_from, d.agency.timezone)) : null)),
    el('ul', {class:'page-tabs', role:'tablist'},
      el('li', {}, el('a', {href:'/docket/' + id, 'aria-current':tab === 'details' ? 'page' : false}, 'Docket Details')),
      el('li', {}, el('a', {href:'/docket/' + id + '/document', 'aria-current':tab === 'documents' ? 'page' : false}, 'Docket Documents', el('span', {class:'n'}, d.documents.length))),
      d.my_comment_ids.length ? el('li', {}, el('a', {href:'/comments?docket=' + id + '&status=received,posted,returned'}, 'Your Comments', el('span', {class:'n'}, d.my_comment_ids.length))) : null)));
}
// The docket page shows a short summary, as the original does; the full Federal Register abstract opens below it.
function summaryBlocks(el, summary) {
  if (summary.length <= 600) return [el('div', {class:'section-text'}, summary)];
  const cut = summary.slice(0, 600).replace(/\s+\S*$/, '');
  return [el('div', {class:'section-text'}, cut + '…'), el('details', {class:'more'}, el('summary', {}, 'Full summary'), el('div', {class:'section-text'}, summary))];
}
async function docket(ctx, id) {
  const {el, call} = ctx, d = (await call(T + 'dockets.get', {id})).docket, tz = d.agency.timezone;
  return el('div', {'data-docket':d.docket_id}, docketHead(ctx, d, 'details'),
    el('div', {class:'container detail-grid'},
      el('div', {},
        infoBox(el, '', 'Docket ID', d.docket_id),
        infoBox(el, 'n', 'Number of submissions received', fmt.num(d.public_comment_count), d.my_comment_ids.length ? el('span', {class:'info-extra'}, ' ', el('a', {href:'/comments?docket=' + encodeURIComponent(d.docket_id) + '&status=received,posted,returned'}, 'Your comments ▾')) : null),
        el('div', {class:'details-card'}, el('div', {class:'card-tabs'}, el('span', {class:'card-tab-only', role:'heading', 'aria-level':'2'}, 'Docket Details')),
          el('dl', {}, el('dt', {}, 'Agency'), el('dd', {}, d.agency.name + ' (' + d.agency.acronym + ')'), el('dt', {}, 'Comment period'), el('dd', {}, fmt.date(d.opened_at, tz) + ' to ' + fmt.dateTime(d.closes_at, tz)),
            el('dt', {}, 'Status'), el('dd', {}, STATUS[d.status] + (d.status !== 'closed' && d.days_left != null ? ', ' + fmt.days(d.days_left) + ' left' : '') + (d.extended_from ? '; extended from ' + fmt.date(d.extended_from, tz) : '') + (d.corrections.length ? '; ' + fmt.plural(d.corrections.length, 'correction', 'corrections') : ''))))),
      el('div', {},
        bar(el, 'Summary'), ...summaryBlocks(el, d.summary),
        d.supplementary_information ? el('details', {class:'more'}, el('summary', {}, 'Supplementary information (opening portion of the proposed rule)'), el('div', {class:'section-text'}, d.supplementary_information)) : null,
        d.corrections.length ? bar(el, 'Corrections') : null, d.corrections.length ? el('ol', {class:'history'}, ...d.corrections.map(c => el('li', {}, el('time', {datetime:c.at}, fmt.dateTime(c.at, tz)), c.text))) : null)));
}
async function docketDocuments(ctx, id) {
  const {el, call, query} = ctx, d = (await call(T + 'dockets.get', {id})).docket, types = list(query.type), formats = list(query.format);
  const formatOf = x => (x.mime_type === 'application/pdf' ? 'pdf' : 'text');
  // Each box counts what it lists under the other groups' filters (version 0.2.0 round of 2026-12-30).
  const under = (typeList, formatList, openOnly) => d.documents.filter(x => (!typeList.length || typeList.includes(x.kind)) && (!formatList.length || formatList.includes(formatOf(x))) && (!openOnly || d.status !== 'closed'));
  const docs = under(types, formats, !!query.openonly);
  const sort = query.sort || 'posted';
  docs.sort((a, b) => sort === 'posted_asc' ? Date.parse(a.published_at) - Date.parse(b.published_at) : sort === 'title' ? a.title.localeCompare(b.title) : Date.parse(b.published_at) - Date.parse(a.published_at));
  const toggleType = k => () => {const next = types.includes(k) ? types.filter(x => x !== k) : [...types, k]; ctx.navigate(location.pathname + qs(query, {type:next.join(',')}), {results:true});};
  const active = types.length + formats.length + (query.openonly ? 1 : 0);
  return el('div', {'data-docket':d.docket_id}, docketHead(ctx, d, 'documents'),
    el('div', {class:'container detail-grid'},
      refinePanel(el, el('aside', {class:'refine', 'aria-labelledby':'refine'}, el('h2', {id:'refine'}, 'Refine Results'),
        el('div', {class:'facet'}, el('div', {class:'facet-note'}, el('input', {type:'checkbox', id:'openonly', checked:!!query.openonly, onchange:e => ctx.navigate(location.pathname + qs(query, {openonly:e.target.checked ? '1' : ''}), {results:true})}), el('label', {for:'openonly'}, 'Only show documents open for comment (' + fmt.num(under(types, formats, true).length) + ')'))),
        facetGroup(el, 'Document Type', Object.keys(KIND).map(k => facetItem(el, {id:facetId('type', k), label:KIND[k], count:under([], formats, !!query.openonly).filter(x => x.kind === k).length, checked:types.includes(k), onchange:toggleType(k)}))),
        facetGroup(el, 'Format', [['pdf', 'PDF'], ['text', 'Text']].map(([k, label]) => facetItem(el, {id:facetId('format', k), label, count:under(types, [], !!query.openonly).filter(x => formatOf(x) === k).length, checked:formats.includes(k), onchange:() => {const next = formats.includes(k) ? formats.filter(x => x !== k) : [...formats, k]; ctx.navigate(location.pathname + qs(query, {format:next.join(',')}), {results:true});}}))),
        el('div', {class:'facet'}, el('h3', {}, 'Posted'), el('ul', {}, ...[...new Set(d.documents.map(x => fmt.date(x.published_at, d.agency.timezone)))].map(day => el('li', {}, el('span', {}, day, ' ', el('span', {class:'n'}, '(' + d.documents.filter(x => fmt.date(x.published_at, d.agency.timezone) === day).length + ')'))))))), active),
      el('section', {'aria-label':'Documents', 'data-results':'1'}, resultsHead(ctx, 'Search Results', [['posted', 'Posted (Newer-Older)'], ['posted_asc', 'Posted (Older-Newer)'], ['title', 'Title (A-Z)']]),
        el('p', {class:'results-summary'}, el('span', {}, fmt.plural(docs.length, 'document', 'documents') + ' in docket ' + d.docket_id)),
        ...(docs.length ? docs.map(x => documentCard(ctx, d, x)) : [el('div', {class:'empty-results'}, 'No documents match these filters.')]))));
}

// ---- document ----
function pdfLines(bytes) {
  const s = Array.from(bytes, b => String.fromCharCode(b)).join(''), m = s.match(/stream\r?\n([\s\S]*?)\r?\nendstream/);
  if (!m) return null;
  const lines = [], re = /\((?:\\.|[^\\)])*\)\s*Tj/g; let x;
  while ((x = re.exec(m[1]))) lines.push(x[0].slice(1, x[0].lastIndexOf(')')).replace(/\\([()\\])/g, '$1'));
  return lines;
}
async function documentPage(ctx, docketId, documentId) {
  const {el, call} = ctx;
  const [d, docs] = await Promise.all([call(T + 'dockets.get', {id:docketId}).then(r => r.docket), call(T + 'dockets.documents', {id:docketId}).then(r => r.documents)]);
  const x = docs.find(y => y.document_id === documentId); if (!x) throw Object.assign(new Error('Document ' + documentId + ' is not in docket ' + docketId + '.'), {code:'not_found'});
  const tz = d.agency.timezone, open = d.status !== 'closed', bytes = Uint8Array.from(atob(x.file.base64), ch => ch.charCodeAt(0)), isPdf = x.mime_type === 'application/pdf';
  const text = isPdf ? pdfLines(bytes) : new TextDecoder().decode(bytes);
  const downloadBtn = el('button', {type:'button', class:'btn btn-outline', 'data-action':'download', onclick:() => ctx.download(x.file.filename || documentId + (isPdf ? '.pdf' : '.txt'), x.file.mime_type, bytes)}, 'Download ' + (isPdf ? 'PDF' : 'text'));
  return el('div', {'data-docket':d.docket_id, 'data-document':x.document_id},
    el('div', {class:'page-head'}, el('div', {class:'container'},
      el('a', {class:'back-link', href:'/docket/' + encodeURIComponent(d.docket_id)}, 'View Docket'),
      el('div', {class:'kind-line'}, badge(KIND_BADGE[x.kind] || 'D', 'doc')(ctx), KIND[x.kind] || x.kind),
      el('h1', {class:'page-title'}, x.title),
      el('p', {class:'page-sub'}, 'Posted by the ', el('strong', {}, d.agency.name), ' on ' + fmt.date(x.published_at, tz)),
      el('div', {class:'head-actions'},
        open ? el('a', {class:'btn btn-primary', href:'/commenton/' + encodeURIComponent(d.docket_id)}, 'Comment') : el('span', {class:'status-badge closed'}, 'Comment Period Closed'),
        el('span', {class:'period-box' + (open ? '' : ' muted')}, el('span', {}, open ? 'Comment Period Ends:' : 'Comment Period Ended:'), el('strong', {}, fmt.dateTime(d.closes_at, tz)))),
      el('ul', {class:'page-tabs', role:'tablist'}, el('li', {}, el('a', {href:location.pathname, 'aria-current':'page'}, 'Document Details'))))),
    el('div', {class:'container'},
      el('p', {class:'crumbs'}, el('a', {href:'/docket/' + encodeURIComponent(d.docket_id)}, 'Docket (' + d.docket_id + ')'), el('span', {}, '/'), 'Document'),
      el('div', {class:'detail-grid', style:null},
        el('div', {},
          infoBox(el, '', 'Document ID', x.document_id),
          infoBox(el, 'n', 'Submissions received', fmt.num(d.public_comment_count)),
          el('div', {class:'details-card'}, el('div', {class:'card-tabs'}, el('span', {class:'card-tab-only', role:'heading', 'aria-level':'2'}, 'Document Details')),
            el('dl', {}, el('dt', {}, 'Comment Due Date'), el('dd', {}, fmt.date(d.closes_at, tz)), el('dt', {}, 'Document Type'), el('dd', {}, KIND[x.kind] || x.kind), el('dt', {}, 'Format'), el('dd', {}, isPdf ? 'PDF (text-based)' : 'UTF-8 text'),
              el('dt', {}, 'Size'), el('dd', {}, fmt.bytes(x.bytes)), el('dt', {}, 'Posted'), el('dd', {}, fmt.dateTime(x.published_at, tz))),
            el('div', {class:'card-foot'}, downloadBtn))),
        el('div', {},
          bar(el, 'Content'),
          isPdf ? el('p', {class:'help'}, 'Text of the PDF, read from the file. Download it for the original bytes.') : null,
          el('div', {class:'doc-body'}, ...(isPdf ? (text || []).join('\n') : text).split(/\n\s*\n/).map(par => el('p', {class:'doc-par' + (isPdf ? ' mono' : '')}, isPdf ? par.trim() : par.trim().replace(/\s*\n\s*/g, ' '))))))));
}

// ---- comment form, review, receipt ----
const ORGANIZATION_REQUIRED = 'A comment from an organization needs the organization’s name.';   // the tool says the same of a blank name (src/common.cjs)
const identityOf = s => !s || s.kind === 'anonymous' ? 'anonymous' : s.organization ? 'organization' : 'individual';
function commentingBand(ctx, d, verb) {
  const {el} = ctx, open = d.status !== 'closed';
  return el('section', {class:'commenting-band'}, el('div', {class:'container'},
    el('div', {class:'row'}, el('p', {}, 'You are ' + verb + ' a ', el('strong', {}, 'Proposed Rule'), ' by the ', el('strong', {}, d.agency.name)),
      el('span', {class:'period-box' + (open ? '' : ' muted')}, el('span', {}, open ? 'Comment Period Ends:' : 'Comment Period Ended:'), el('strong', {}, open && d.days_left != null ? fmt.days(d.days_left) : fmt.dateTime(d.closes_at, d.agency.timezone)))),
    el('a', {class:'title-link', href:'/docket/' + encodeURIComponent(d.docket_id)}, d.title)));
}
const piiBlock = el => el('p', {class:'pii'}, el('span', {class:'mark', 'aria-hidden':'true'}, '!'), el('span', {}, 'Do not submit personal information you do not want on the public record. Anything in a submitted comment is published under the docket, with the name you give or as an anonymous submission, and a submitted comment cannot be withdrawn.'));
// The draft a form or review page shows: the one the address names when it is on this docket, otherwise the member's draft on it.
const draftOn = (mine, d, id) => mine.drafts.find(r => r.draft_id === id && r.docket_id === d.docket_id) || mine.drafts.find(r => r.docket_id === d.docket_id) || null;
const submitterLine = s => s.kind === 'anonymous' ? 'Anonymous' : (s.name || 'No name given') + (s.organization ? ', ' + s.organization : '');
// A draft on a docket whose period has closed can no longer be changed or submitted, but it is still the member's text. The form
// address and the review address both show it read-only, and My Comments links here with "View Draft". The tools follow the
// same rule: comments.draft and comments.submit both refuse a closed docket with period_closed.
const closedNotice = (ctx, d, {el} = ctx) => el('div', {'data-docket':d.docket_id}, commentingBand(ctx, d, 'viewing'), el('div', {class:'container form-page'}, notice(el, 'warn', 'The comment period has closed', 'The comment period for ' + d.docket_id + ' ended on ' + fmt.dateTime(d.closes_at, d.agency.timezone) + '. Comments can no longer be submitted on this docket.'), el('p', {}, el('a', {class:'btn btn-outline', href:'/docket/' + encodeURIComponent(d.docket_id)}, 'Back to the docket'))));
function closedDraft(ctx, d, draft) {
  const {el} = ctx, tz = d.agency.timezone;
  return el('div', {'data-docket':d.docket_id, 'data-draft':draft.draft_id, 'data-closed-draft':'1'}, commentingBand(ctx, d, 'viewing'),
    el('div', {class:'container form-page'},
      el('h1', {}, 'Your Draft Comment'), el('hr'),
      notice(el, 'warn', 'The comment period has closed', 'The comment period for ' + d.docket_id + ' ended on ' + fmt.dateTime(d.closes_at, tz) + '. This draft was not submitted, and it can no longer be changed or submitted on this docket.'),
      el('div', {class:'review-facts'}, el('div', {}, el('strong', {}, 'Saved as'), submitterLine(draft.submitter)), el('div', {}, el('strong', {}, 'Comment period ended'), fmt.dateTime(d.closes_at, tz)), el('div', {}, el('strong', {}, 'Last saved'), fmt.dateTime(draft.updated_at, tz))),
      el('div', {class:'field'}, el('span', {class:'label'}, 'Draft text (' + fmt.plural(draft.text.trim().length, 'character', 'characters') + (draft.supplemental ? ', marked supplemental' : '') + ')'), el('div', {class:'review-box', 'data-review':'1'}, draft.text)),
      el('div', {class:'form-actions'}, el('a', {class:'btn btn-outline', href:'/docket/' + encodeURIComponent(d.docket_id)}, 'Back to the docket'), el('a', {class:'btn btn-primary', href:'/comments'}, 'Go to My Comments'))));
}
async function commentForm(ctx, docketId) {
  const {el, call, write, navigate, query} = ctx;
  const [d, mine] = await Promise.all([call(T + 'dockets.get', {id:docketId}).then(r => r.docket), call(T + 'comments.list_mine', {})]);
  const existing = draftOn(mine, d, query.draft);
  if (d.status === 'closed') return existing ? closedDraft(ctx, d, existing) : closedNotice(ctx, d);
  // The version this page was rendered with, and what this form last saw saved on this docket (text, identity, supplemental),
  // so that a refused save can tell an unrelated change elsewhere from a change to the draft this form shows.
  const seen = r => JSON.stringify({text:r.text, submitter:{kind:r.submitter.kind, name:r.submitter.name ?? null, organization:r.submitter.organization ?? null}, supplemental:!!r.supplemental});
  // What the form starts with: text typed earlier and not yet saved, kept in this browser, else the saved draft, else nothing.
  // The kept text records the draft it was typed on (its ID and how many times it had been saved), so a draft saved from
  // outside since then (another tab, the agent) is told apart from the one the text belongs to (re-review of 2026-12-30).
  const kept = storedForm(d.docket_id);
  const savedTimes = r => (r && r.history ? r.history.length : 0);
  // The kept text is behind the saved draft when the draft it was typed on was saved again since, when it was typed on no draft
  // and one exists now, or when it was typed on a draft that is gone and another one now stands on the docket.
  const behind = !!kept && (kept.draftId ? (!!existing && (existing.draft_id !== kept.draftId || savedTimes(existing) > (kept.saves || 0))) : !!existing);
  const gone = !!kept && !!kept.draftId && !existing;   // the draft the text was typed on was submitted or removed elsewhere
  const start = kept || (existing ? {text:existing.text, name:existing.submitter.name || '', organization:existing.submitter.organization || '', supplemental:!!existing.supplemental, identity:identityOf(existing.submitter)} : {text:'', name:'', organization:'', supplemental:false, identity:identityOf(null)});
  const state = {draftId:existing ? existing.draft_id : null, identity:start.identity, version:mine.version, saved:existing ? seen(existing) : null, saves:savedTimes(existing), conflict:behind};
  const text = el('textarea', {'data-field':'text', id:'comment-text', placeholder:'Start typing comment here...', maxlength:String(MAX_CHARS), required:true}, start.text);
  const counter = el('div', {class:'counter', 'aria-live':'polite'}, String(MAX_CHARS - text.value.length));
  text.addEventListener('input', () => {counter.textContent = String(MAX_CHARS - text.value.length);});
  const name = el('input', {type:'text', 'data-field':'name', id:'name', placeholder:'Name as it will appear on the public record', maxlength:String(MAX_NAME), value:start.name});
  const organization = el('input', {type:'text', 'data-field':'organization', id:'organization', placeholder:'Organization name', maxlength:String(MAX_NAME), value:start.organization});
  const supplemental = el('input', {type:'checkbox', 'data-field':'supplemental', id:'supplemental', checked:start.supplemental});
  // Every change is kept in this browser (sessionStorage) until a save takes it; so the logo, My Comments, the footer, Back and
  // Reload never lose the typed text. One rule for the whole form.
  const persist = () => storeForm(d.docket_id, {text:text.value, name:name.value, organization:organization.value, supplemental:supplemental.checked, identity:state.identity, draftId:state.draftId, saves:state.saves});
  for (const field of [text, name, organization]) field.addEventListener('input', persist);
  supplemental.addEventListener('change', persist);
  const nameField = el('div', {class:'field-name field', 'data-for':'named'}, el('label', {for:'name'}, 'Name', el('span', {class:'req'}, '*')), name);
  const orgField = el('div', {class:'field-org field', 'data-for':'organization'}, el('label', {for:'organization'}, 'Organization', el('span', {class:'req'}, '*')), organization);
  const anonNote = el('p', {class:'help', 'data-for':'anonymous'}, 'Note: an anonymous comment is published without a name; the agency still receives it in full.');
  const cards = [['individual', 'An Individual', 'Yourself or another person whom you represent with their consent', '/individual.jpg'], ['organization', 'An Organization', 'A company, organization or government agency', '/organization.jpg'], ['anonymous', 'Anonymous', 'A person who does not want their name associated with the comment', '/anonymous.jpg']];
  const identity = el('div', {class:'identity', role:'radiogroup', 'aria-label':'Identity'});
  const syncIdentity = () => {
    for (const b of identity.children) b.setAttribute('aria-pressed', String(b.dataset.kind === state.identity));
    nameField.hidden = state.identity === 'anonymous'; orgField.hidden = state.identity !== 'organization'; anonNote.hidden = state.identity !== 'anonymous';
  };
  for (const [kind, title, help, img] of cards) identity.append(el('button', {type:'button', 'data-kind':kind, role:'radio', onclick:() => {state.identity = kind; syncIdentity(); persist();}}, el('img', {src:img, alt:'', width:'96', height:'96'}), el('strong', {}, title), el('em', {}, help)));
  syncIdentity();
  const submitter = () => state.identity === 'anonymous' ? {kind:'anonymous', name:null, organization:null} : {kind:'named', name:name.value.trim() || null, organization:state.identity === 'organization' ? (organization.value.trim() || null) : null};
  const feedback = el('div', {'data-feedback':'1'});
  // The saved submitter is a name with an optional organization: it does not record that "An Organization" was chosen. A draft
  // saved from that card without the organization's name would therefore be stored, reviewed and published as an individual's
  // comment. So the form checks this itself and saves nothing until the name is there; the typed text stays in the form.
  // The name fields stop typing and pasting at the tool's limit. A longer value that arrives another way is refused here in
  // plain words, before the tool would answer with a message about its arguments.
  const over = (field, what) => field.value.trim().length > MAX_NAME ? [{code:what + '_too_long', message:(what === 'name' ? 'A name' : 'An organization’s name') + ' can be up to ' + MAX_NAME + ' characters, and this one has ' + fmt.num(field.value.trim().length) + '.'}] : [];
  const ownProblems = () => [...(state.identity === 'organization' && !organization.value.trim() ? [{code:'organization_required', message:ORGANIZATION_REQUIRED}] : []),
    ...(state.identity !== 'anonymous' ? over(name, 'name') : []), ...(state.identity === 'organization' ? over(organization, 'organization') : [])];
  const refuseOwn = () => {
    const own = ownProblems(), has = code => own.some(p => p.code === code), orgBad = has('organization_required') || has('organization_too_long'), nameBad = has('name_too_long');
    for (const [field, bad] of [[organization, orgBad], [name, nameBad]]) {if (bad) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid');}
    if (!own.length) return false;
    showProblems(own, 'Not saved'); feedback.firstChild.append(el('p', {class:'help'}, (has('organization_required') ? 'Enter the organization’s name, or choose “An Individual” to comment as yourself.' : 'Shorten it and save again.') + ' The text you typed is still here.'));
    (orgBad ? organization : name).focus(); return true;
  };
  organization.addEventListener('input', () => {if (organization.value.trim() && organization.value.trim().length <= MAX_NAME) organization.removeAttribute('aria-invalid');});
  name.addEventListener('input', () => {if (name.value.trim().length <= MAX_NAME) name.removeAttribute('aria-invalid');});
  const showProblems = (problems, headline) => {feedback.replaceChildren(el('div', {class:'notice warn', role:'alert'}, el('h3', {}, headline), el('ul', {class:'problems'}, ...problems.map(p => el('li', {'data-code':p.code}, p.message)))));};
  // A save carries the version this page was rendered with. Core refuses it when anything in the account changed since, so the
  // form then reads its own draft again: if the draft this form shows (or, with no draft yet, this docket) is unchanged, the
  // change was elsewhere and the save goes through against the current version; if the draft itself changed, or is gone because
  // it was submitted or removed elsewhere, the save is refused and the typed text stays in the form. Either way nothing the
  // commenter typed is lost.
  const save = async () => {
    const args = {docket_id:d.docket_id, text:text.value, submitter:submitter(), supplemental:supplemental.checked, ...(state.draftId ? {id:state.draftId} : {})};
    // Kept text typed on an older version of the draft: the first save is refused with the same warning an open form gets
    // (the draft changed elsewhere; press again to save over it, or show the latest), and the second press saves over it.
    if (state.conflict) {state.conflict = false; throw Object.assign(new Error(PLAIN.draft_changed), {code:'draft_changed', latest:existing});}
    let out;
    try {out = await write(T + 'comments.draft', args, {version:state.version});}
    catch (e) {
      // The draft was submitted (invalid_state) or removed (not_found) elsewhere; the next save starts a new one.
      if (e.code === 'not_found' || e.code === 'invalid_state') {state.draftId = null; state.saved = null; throw Object.assign(new Error(PLAIN.not_found), {code:'not_found'});}
      if (unknownOutcome(e)) {
        // The answer was lost on the way, or the Host failed. When the portal now holds exactly what was sent, the save went through and is reported as
        // such; otherwise nothing is known, the text stays in the form, and the next press repeats the same request.
        const latest = await call(T + 'comments.list_mine', {}).catch(() => null);
        const current = latest && (state.draftId ? latest.drafts.find(r => r.draft_id === state.draftId) : latest.drafts.find(r => r.docket_id === d.docket_id));
        if (!(current && seen(current) === seen({text:args.text, submitter:args.submitter, supplemental:args.supplemental}))) throw e;
        out = {id:current.draft_id, version:latest.version, problems:current.problems, ready:current.ready, late:e.code};
      } else {
      if (e.code !== 'stale_version') throw e;
      const latest = await call(T + 'comments.list_mine', {});
      const current = state.draftId ? latest.drafts.find(r => r.draft_id === state.draftId) : latest.drafts.find(r => r.docket_id === d.docket_id);
      const unchanged = state.draftId ? (!!current && seen(current) === state.saved) : !current;
      state.version = latest.version;
      // The draft this form shows is gone: it was submitted or removed elsewhere. Say that, not "changed": there is no latest
      // draft to show, and the next save starts a new one.
      if (state.draftId && !current) {state.draftId = null; state.saved = null; throw Object.assign(new Error(PLAIN.not_found), {code:'not_found'});}
      if (!unchanged) {
        state.draftId = current.draft_id; state.saved = seen(current);
        throw Object.assign(new Error(PLAIN.draft_changed), {code:'draft_changed', latest:current});
      }
      out = await write(T + 'comments.draft', {...args, ...(state.draftId ? {id:state.draftId} : {})}, {version:state.version});
      }
    }
    state.draftId = out.id; state.version = out.version; state.saved = seen({text:args.text, submitter:args.submitter, supplemental:args.supplemental}); state.saves += 1;
    forgetForm(d.docket_id);   // the saved draft now holds what was typed
    savedNotice.replaceChildren(); savedNotice.hidden = true;   // the result of this save is shown below; the notice above described the draft before it
    if (keptNotice) {keptNotice.replaceChildren(); keptNotice.hidden = true;}
    if (!query.draft || query.draft !== out.id) history.replaceState(null, '', location.pathname + qs(query, {draft:out.id}));
    return out;
  };
  // Refusals on the form keep the typed text and say what to do next; none of them reloads the page. A save that arrives after
  // the period ended (the form was opened while it was still open) is refused by the tool, like a submission: nothing is saved.
  const formRefusal = e => {
    if (e.code === 'period_closed') return refusal(el, e, {title:'Not saved', note:'The text you typed is still here, but it can no longer be saved or submitted on this docket.', links:[link(el, 'Back to the docket', '/docket/' + encodeURIComponent(d.docket_id)), link(el, 'Go to My Comments', '/comments')]});
    // The shared wording of a server error already says the outcome is unknown; the lost connection's does not.
    if (unknownOutcome(e)) return refusal(el, e, {title:e.code === NETWORK ? 'Connection lost' : 'Not saved', note:(e.code === NETWORK ? 'It is not known whether this save went through. ' : '') + 'The text you typed is still here: press Save Draft again' + (e.code === NETWORK ? ' when the connection is back' : '') + '. A repeated save never makes a second draft.', links:[]});
    const latestHref = '/commenton/' + encodeURIComponent(d.docket_id) + (e.latest ? '?draft=' + encodeURIComponent(e.latest.draft_id) : '');
    const note = {draft_changed:'The text you typed is kept: press Save Draft again to save it over the latest version, or show the latest saved draft.', not_found:'The text you typed is kept: press Save Draft again to save it as a new draft.', stale_version:'The text you typed is kept: press Save Draft again.'}[e.code] || null;
    const showLatest = link(el, 'Show the latest saved draft (replaces the text here)', latestHref, ev => {ev.preventDefault(); forgetForm(d.docket_id); navigate(latestHref, {replace:true});});
    const links = e.code === 'draft_changed' ? [showLatest, link(el, 'Go to My Comments', '/comments')] : e.code === 'not_found' || e.code === 'stale_version' ? [link(el, 'Go to My Comments', '/comments')] : [];
    return refusal(el, e, {title:'Not saved', note, links});
  };
  // The refusal names the closing time the way every page does, read from the docket as it is now (an extension may have moved it).
  const closedNow = async e => {
    if (e.code !== 'period_closed') return e;
    const now = await call(T + 'dockets.get', {id:d.docket_id}).then(r => r.docket).catch(() => d);
    return Object.assign(new Error('The comment period for ' + now.docket_id + ' ended on ' + fmt.dateTime(now.closes_at, now.agency.timezone) + '. Nothing was saved.'), {code:'period_closed'});
  };
  const busy = (on) => {for (const b of form.querySelectorAll('button[data-action]')) b.disabled = on;};
  // After a save or a refusal the keyboard focus moves to the answer under the form, so Tab continues from there.
  const settle = () => {const n = feedback.firstElementChild; if (n) {n.tabIndex = -1; n.focus({preventScroll:true});}};
  // A save whose answer never came (late = the code of what went wrong) is reported as saved once the portal was read, with the cause named.
  const lateNote = out => !out.late ? '' : out.late === NETWORK ? ' The portal’s answer was lost on the way, but the draft is there.' : ' The portal answered with an error, but the draft is there.';
  const saveBtn = el('button', {type:'button', class:'btn btn-outline', 'data-action':'save', onclick:async () => {if (refuseOwn()) return; busy(true); try {const out = await save(); if (out.ready) feedback.replaceChildren(notice(el, 'ok', 'Draft saved', 'Your draft is saved and ready to review.' + lateNote(out))); else {showProblems(out.problems, 'Your draft is saved with ' + fmt.plural(out.problems.length, 'problem', 'problems') + ' to fix before it can be submitted'); if (out.late) feedback.firstChild.append(el('p', {class:'help'}, lateNote(out).trim()));}} catch (e) {feedback.replaceChildren(formRefusal(await closedNow(e)));} finally {busy(false); settle();}}}, 'Save Draft');
  const reviewBtn = el('button', {type:'button', class:'btn btn-primary', 'data-action':'review', onclick:async () => {if (refuseOwn()) return; busy(true); let left = false; try {const out = await save(); if (!out.ready) {showProblems(out.problems, 'Fix ' + (out.problems.length === 1 ? 'this problem' : 'these problems') + ' before reviewing'); return;} left = true; await navigate('/commenton/' + encodeURIComponent(d.docket_id) + '/review?draft=' + encodeURIComponent(out.id));} catch (e) {feedback.replaceChildren(formRefusal(await closedNow(e)));} finally {busy(false); if (!left) settle();}}}, 'Review Comment');
  // What the saved draft looked like when this page opened. A save replaces it with that save's own result (the feedback block
  // above the buttons), so the form never says "has 1 problem" at the top and "ready to review" below.
  const stale = existing && existing.problems.length ? notice(el, '', 'Your saved draft has ' + fmt.plural(existing.problems.length, 'problem', 'problems'), existing.problems.map(p => p.message).join(' ')) : null;
  const savedNotice = el('div', {'data-saved-notice':'1'}, stale); savedNotice.hidden = !stale;
  // Text kept from an earlier visit is said so, with the choice to drop it and see the saved draft instead. When the draft was
  // saved from outside after the text was typed, the notice is a warning: Save Draft would replace that newer draft.
  const discard = el('a', {href:location.pathname + location.search, 'data-discard':'1', onclick:ev => {ev.preventDefault(); forgetForm(d.docket_id); navigate(location.pathname + location.search, {replace:true});}}, existing ? 'discard it and show the saved draft' : 'discard it');
  const keptNotice = !kept ? null
    : behind ? el('div', {class:'notice warn', role:'alert', 'data-kept':'behind'}, el('h3', {}, 'Your unsaved text is still here, but the saved draft changed after you typed it'),
        el('p', {}, 'The draft on this docket was saved from elsewhere (another tab, or your agent) after this text was typed. Save Draft would replace that newer draft with this text; it asks once before it does. To see the newer draft instead, ', discard, '.'))
    : gone ? el('div', {class:'notice', role:'status', 'data-kept':'gone'}, el('h3', {}, 'Your unsaved text is still here'),
        el('p', {}, 'The draft it was typed on was submitted or removed elsewhere. Save Draft saves this text as a new draft, or ', discard, '.'))
    : el('div', {class:'notice', role:'status', 'data-kept':'1'}, el('h3', {}, 'Your unsaved text is still here'),
        el('p', {}, 'What you typed earlier was kept in this browser and is not saved yet' + (existing ? '; the saved draft has not changed since. ' : '. ') + 'Save Draft keeps it, or ', discard, '.'));
  // The help links open in a new tab: following one in this tab would replace the form and lose the text typed into it.
  const NEW_TAB = {target:'_blank', rel:'noopener'};
  const form = el('form', {class:'form-page container', onsubmit:e => e.preventDefault(), 'data-draft':state.draftId || ''},
    el('h1', {}, existing ? 'Continue Your Comment' : 'Write a Comment'),
    el('div', {class:'links'}, el('a', {href:'/guidance#checklist', ...NEW_TAB}, 'Commenter’s Checklist'), el('a', {href:'/guidance', ...NEW_TAB}, 'Public Comments on Proposed Rules')),
    el('hr'),
    savedNotice, keptNotice,
    el('div', {class:'field-comment field'}, el('label', {for:'comment-text'}, 'Comment', el('span', {class:'req'}, '*')), text, counter),
    el('div', {class:'field-attach field'}, el('span', {class:'label'}, 'Attach Files'), el('p', {class:'help'}, 'This portal accepts the comment text only. Attachments are not accepted; put everything the agency should read in the comment itself.'), el('div', {class:'attach-box', 'aria-disabled':'true'}, 'No file attachments on this portal')),
    el('div', {class:'field-receipt field'}, el('span', {class:'label'}, 'Receipt'), el('p', {class:'help'}, 'After submission a receipt with your tracking number appears here under My Comments and is delivered to your mailbox by the portal’s notice service.')),
    el('fieldset', {class:'field-identity field'}, el('legend', {class:'label'}, 'Tell us about yourself! I am...', el('span', {class:'req'}, '*')), el('p', {class:'help'}, '(Select an identity below)'), identity),
    nameField, orgField, anonNote,
    el('div', {class:'field-supplemental field'}, el('label', {class:'check', for:'supplemental'}, supplemental, el('span', {}, 'This is a supplemental comment that adds to a comment I already submitted on this docket.'))),
    feedback, piiBlock(el),
    el('div', {class:'form-actions'}, saveBtn, reviewBtn),
    el('p', {class:'fine-print'}, 'Comments are ' + MIN_CHARS + ' to ' + fmt.num(MAX_CHARS) + ' characters. A named submission needs a name. Saving a draft changes nothing on the public record; only an acknowledged submission does. See the ', el('a', {href:'/guidance#privacy', ...NEW_TAB}, 'public record notice'), '.'));
  return el('div', {'data-docket':d.docket_id}, commentingBand(ctx, d, 'commenting on'), form);
}
async function review(ctx, docketId) {
  const {el, call, write, navigate, query} = ctx;
  const [d, mine] = await Promise.all([call(T + 'dockets.get', {id:docketId}).then(r => r.docket), call(T + 'comments.list_mine', {})]);
  const draft = draftOn(mine, d, query.draft), version = mine.version;   // this page submits only the draft it shows, at the version it showed
  if (d.status === 'closed') return draft ? closedDraft(ctx, d, draft) : closedNotice(ctx, d);
  if (!draft) return el('div', {}, commentingBand(ctx, d, 'reviewing a comment on'), el('div', {class:'container form-page'}, notice(el, 'warn', 'Nothing to review', 'There is no saved draft on ' + d.docket_id + '.'), el('a', {class:'btn btn-primary', href:'/commenton/' + encodeURIComponent(d.docket_id)}, 'Write a comment')));
  const ack = el('input', {type:'checkbox', 'data-field':'acknowledged', id:'acknowledged'});
  const feedback = el('div', {'data-feedback':'1'});
  // Text typed into the form after this draft was last saved (and kept there, unsaved) is not what this page shows. The page
  // says so, and Submit sends nothing until the text is saved from the form or discarded (re-review of 2026-12-30).
  const formHref = '/commenton/' + encodeURIComponent(d.docket_id) + '?draft=' + encodeURIComponent(draft.draft_id);
  const unsaved = () => {const k = storedForm(d.docket_id); return !!k && (k.text !== draft.text || (k.identity === 'anonymous') !== (draft.submitter.kind === 'anonymous') || (k.identity !== 'anonymous' && ((k.name || '') !== (draft.submitter.name || '') || (k.identity === 'organization' ? k.organization || '' : '') !== (draft.submitter.organization || ''))) || !!k.supplemental !== !!draft.supplemental);};
  const unsavedNotice = () => el('div', {class:'notice warn', role:'alert', 'data-unsaved':'1'}, el('h3', {}, 'The form holds text that is not in this draft'),
    el('p', {}, 'You typed into the comment form after this draft was last saved, and that text was not saved. This page shows the saved draft; submitting it would leave the new text out. ',
      el('a', {href:formHref}, 'Back to the form to save it'), ' · ', el('a', {href:location.pathname + location.search, 'data-discard':'1', onclick:ev => {ev.preventDefault(); forgetForm(d.docket_id); navigate(location.pathname + location.search, {replace:true});}}, 'Discard the unsaved text and keep this draft'), '.'));
  const submit = el('button', {type:'button', class:'btn btn-primary', 'data-action':'submit', onclick:async () => {
    if (unsaved()) {feedback.replaceChildren(unsavedNotice()); const n = feedback.firstElementChild; n.tabIndex = -1; n.focus({preventScroll:true}); return;}
    submit.disabled = true; feedback.replaceChildren();
    try {const out = await write(T + 'comments.submit', {id:draft.draft_id, acknowledged:ack.checked}, {version}); await navigate('/comment/' + encodeURIComponent(out.id) + (out.outcome === 'already_submitted' ? '' : '?submitted=1'));}
    catch (e) {
      if (unknownOutcome(e)) {
        // The answer was lost on the way, or the Host failed. When the portal lists a comment made from this draft, the submission went through and its
        // receipt is shown; otherwise nothing is known yet, and the next press repeats the same request, which never submits twice.
        const latest = await call(T + 'comments.list_mine', {}).catch(() => null), done = latest && latest.comments.find(x => x.draft_id === draft.draft_id);
        if (done) {await navigate('/comment/' + encodeURIComponent(done.id) + '?submitted=1'); return;}
        feedback.replaceChildren(refusal(el, e, {title:e.code === NETWORK ? 'Connection lost' : 'Not submitted', note:(e.code === NETWORK ? 'It is not known whether the comment went in. ' : '') + 'Press Submit Comment again' + (e.code === NETWORK ? ' when the connection is back' : '') + ': a repeated submission returns the same receipt and never submits twice.', links:[]}));
      } else feedback.replaceChildren(refusal(el, e));
      const n = feedback.firstElementChild; if (n) {n.tabIndex = -1; n.focus({preventScroll:true});}
    }
    finally {submit.disabled = false;}
  }}, 'Submit Comment');
  const who = submitterLine(draft.submitter);
  return el('div', {'data-docket':d.docket_id, 'data-draft':draft.draft_id}, commentingBand(ctx, d, 'reviewing your comment on'),
    el('div', {class:'container form-page'},
      el('h1', {}, 'Review Your Comment'), el('div', {class:'links'}, el('a', {href:'/guidance#checklist'}, 'Commenter’s Checklist')), el('hr'),
      unsaved() ? unsavedNotice() : null,
      draft.problems.length ? notice(el, 'warn', 'This draft cannot be submitted yet', draft.problems.map(p => p.message).join(' ')) : null,
      el('div', {class:'review-facts'}, el('div', {}, el('strong', {}, 'Submitting as'), who), el('div', {}, el('strong', {}, 'Docket'), d.docket_id + (draft.supplemental ? ' (supplemental)' : '')), el('div', {}, el('strong', {}, 'Comment period ends'), fmt.dateTime(d.closes_at, d.agency.timezone))),
      el('div', {class:'field'}, el('span', {class:'label'}, 'Comment as it will be submitted (' + fmt.plural(draft.text.trim().length, 'character', 'characters') + ')'), el('div', {class:'review-box', 'data-review':'1'}, draft.text)),
      el('label', {class:'check', for:'acknowledged'}, ack, el('span', {}, 'I acknowledge that this comment becomes part of the public record for docket ' + d.docket_id + ', is published ' + (draft.submitter.kind === 'anonymous' ? 'anonymously' : 'under the name given') + ', and cannot be withdrawn after submission.')),
      feedback, piiBlock(el),
      el('div', {class:'form-actions'}, el('a', {class:'btn btn-outline', href:'/commenton/' + encodeURIComponent(d.docket_id) + '?draft=' + encodeURIComponent(draft.draft_id)}, 'Edit Comment'), submit),
      el('p', {class:'fine-print'}, 'Submitting sends the comment to the ' + d.agency.name + ' and returns a tracking number. Receipts are listed under My Comments.')));
}
async function comment(ctx, id) {
  const {el, call, query} = ctx;
  const [x, receipt] = await Promise.all([call(T + 'comments.status', {id}).then(r => r.comment), call(T + 'comments.receipt', {id}).then(r => r.receipt)]);
  const tz = x.agency.timezone, who = x.submitter.kind === 'anonymous' ? 'Anonymous public comment' : 'Comment from ' + x.submitter.name + (x.submitter.organization ? ', ' + x.submitter.organization : '');
  const card = el('div', {class:'details-card'}), tabs = el('div', {class:'card-tabs'}), body = el('dl', {});
  const panels = {
    details:[['Received Date', receipt.submitted_at_local || fmt.dateTime(x.submitted_at, tz)], ['Status', CSTATUS[x.status] + (x.return_reason ? ': ' + x.return_reason : '')], ['Characters', fmt.num(x.text.trim().length)], ['Supplemental', x.supplemental ? 'Yes' : 'No']],
    submitter:[['Submitter', x.submitter.kind === 'anonymous' ? 'Anonymous' : 'Named'], ['Name', x.submitter.name || '—'], ['Organization', x.submitter.organization || '—'], ['Docket', x.docket_title]]
  };
  const show = key => {for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.tab === key)); body.replaceChildren(...panels[key].flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));};
  for (const [key, label] of [['details', 'Comment Details'], ['submitter', 'Submitter Info']]) tabs.append(el('button', {type:'button', 'data-tab':key, role:'tab', onclick:() => show(key)}, label));
  card.append(tabs, body); show('details');
  return el('div', {'data-comment':x.comment_id, 'data-status':x.status},
    el('div', {class:'page-head shaded'}, el('div', {class:'container'},
      el('a', {class:'back-link', href:backTo('comments')}, 'Back to My Comments'),
      el('div', {class:'kind-line'}, badge('C', 'cmt')(ctx), 'Public Submission'),
      el('h1', {class:'page-title'}, who),
      el('p', {class:'page-sub'}, 'Submitted to the ', el('strong', {}, x.agency.name), ' on ' + (receipt.submitted_at_local || fmt.dateTime(x.submitted_at, tz))))),
    el('div', {class:'container'},
      query.submitted ? el('div', {class:'notice ok', role:'status', 'data-submitted':'1'}, el('h3', {}, 'Your comment was submitted successfully!'), el('p', {}, 'Comment tracking number: ', el('strong', {}, x.tracking_number), '. Keep this number to check the status of your comment. A receipt notice is sent to your mailbox by the portal.')) : null,
      el('p', {class:'crumbs'}, el('a', {href:'/docket/' + encodeURIComponent(x.docket_id)}, 'Docket (' + x.docket_id + ')'), el('span', {}, '/'), 'Comment'),
      el('div', {class:'detail-grid'},
        el('div', {}, infoBox(el, '', 'Comment ID', x.comment_id), infoBox(el, 't', 'Tracking Number', x.tracking_number), infoBox(el, 's', 'Status', CSTATUS[x.status], x.return_reason ? el('span', {}, ' — ' + x.return_reason) : null), card),
        el('div', {},
          el('section', {class:'block'}, bar(el, 'Comment'), el('div', {class:'section-text', 'data-text':'1'}, x.text)),
          el('section', {class:'block'}, bar(el, 'History'), el('ol', {class:'history'}, ...x.history.map(h => el('li', {}, el('time', {datetime:h.at}, fmt.dateTime(h.at, tz)), el('strong', {}, ACTION[h.action] || h.action), h.detail ? ' — ' + h.detail : '')))),
          el('section', {class:'block'}, bar(el, 'Docket'), el('p', {class:'section-text'}, el('a', {href:'/docket/' + encodeURIComponent(x.docket_id)}, x.docket_id + ': ' + x.docket_title), ' — ' + x.agency.name + '.'))))));
}

// ---- my comments ----
async function myComments(ctx) {
  const {el, call, query} = ctx, [mine, found] = await Promise.all([call(T + 'comments.list_mine', {}), call(T + 'dockets.search', {status:'all'})]);
  rememberBack('comments');
  const zone = new Map(found.dockets.map(d => [d.docket_id, d.agency.timezone]));   // a draft's times are shown in its agency's time zone, like every other time
  const statuses = list(query.status), ws = words(query.q), any = mine.drafts.length + mine.comments.length > 0;
  // The tool lists comments newest first, and comments of the same time last sent first. The sort below is stable, so entries of
  // the same time keep the order they are given in; for "oldest" the comments are therefore given the other way round.
  const comments = query.sort === 'oldest' ? [...mine.comments].reverse() : mine.comments;
  // The docket and the keyword narrow the list first; the status boxes then count what is in that list, so each number says
  // how many entries ticking the box shows.
  const scoped = [...mine.drafts.map(r => ({kind:'draft', r, at:r.updated_at, status:'draft'})), ...comments.map(x => ({kind:'comment', r:x, at:x.submitted_at, status:x.status}))]
    .filter(i => (!query.docket || i.r.docket_id === query.docket) && (!ws.length || matchesWords(i.r.text + ' ' + i.r.docket_title + ' ' + i.r.docket_id + ' ' + (i.r.tracking_number || ''), ws)));
  const items = scoped.filter(i => !statuses.length || statuses.includes(i.status));
  items.sort((a, b) => query.sort === 'oldest' ? Date.parse(a.at) - Date.parse(b.at) : Date.parse(b.at) - Date.parse(a.at));
  const pg = paging(query, items.length), slice = pg.slice(items);
  const count = s => scoped.filter(i => i.status === s).length;
  const toggle = s => () => {const next = statuses.includes(s) ? statuses.filter(x => x !== s) : [...statuses, s]; ctx.navigate('/comments' + qs(query, {status:next.join(','), page:''}), {results:true});};
  // A draft on a closed docket can only be read: its card says so and offers "View Draft", never "Continue Draft".
  const draftCard = (r, closed = r.docket_status === 'closed', href = '/commenton/' + encodeURIComponent(r.docket_id) + '?draft=' + encodeURIComponent(r.draft_id)) =>
      el('article', {class:'result', 'data-id':r.draft_id, 'data-kind':'draft'}, badge('D', 'draft')(ctx), el('div', {class:'result-kind'}, 'Draft comment'),
        el('h3', {class:'result-title'}, el('a', {href}, 'Draft comment on ' + r.docket_title)),
        el('div', {class:'result-meta'}, el('span', {}, el('strong', {}, 'Docket ID'), r.docket_id), el('span', {}, el('strong', {}, 'Last saved'), fmt.dateTime(r.updated_at, zone.get(r.docket_id))), el('span', {}, el('strong', {}, 'Ready'), closed ? 'No, the comment period has closed' : r.ready ? 'Yes' : fmt.plural(r.problems.length, 'problem', 'problems') + ' to fix')),
        el('div', {class:'result-foot'}, el('span', {class:'status-badge draft'}, 'Draft'), closed ? el('span', {class:'status-badge closed'}, 'Docket closed') : null, el('a', {class:closed ? 'btn btn-outline' : 'btn btn-primary', href, 'data-action':closed ? 'view-draft' : 'continue-draft'}, closed ? 'View Draft' : 'Continue Draft')));
  const card = i => i.kind === 'draft' ? draftCard(i.r)
    : el('article', {class:'result', 'data-id':i.r.comment_id, 'data-kind':'comment'}, badge('C', 'cmt')(ctx), el('div', {class:'result-kind'}, 'Public submission'),
        el('h3', {class:'result-title'}, el('a', {href:'/comment/' + encodeURIComponent(i.r.comment_id)}, (i.r.submitter.kind === 'anonymous' ? 'Anonymous comment on ' : 'Comment on ') + i.r.docket_title)),
        el('div', {class:'result-meta'}, el('span', {}, el('strong', {}, 'Docket ID'), i.r.docket_id), el('span', {}, el('strong', {}, 'Tracking Number'), i.r.tracking_number), el('span', {}, el('strong', {}, 'Received'), fmt.dateTime(i.r.submitted_at, i.r.agency.timezone))),
        el('div', {class:'result-foot'}, el('span', {class:'status-badge ' + i.r.status}, CSTATUS[i.r.status]), i.r.supplemental ? el('span', {class:'status-badge extended'}, 'Supplemental') : null, el('a', {class:'btn btn-outline', href:'/comment/' + encodeURIComponent(i.r.comment_id)}, 'View Receipt')));
  return el('div', {}, searchBand(ctx, 'comments', {placeholder:'Search your comments by text, docket or tracking number', action:'/comments', value:query.q}),
    el('div', {class:'container'}, el('a', {class:'back-link', href:'/'}, 'Back to Homepage'),
      el('div', {class:'two-col'},
        refinePanel(el, el('aside', {class:'refine', 'aria-labelledby':'refine'}, el('h2', {id:'refine'}, 'Refine My Comments'),
          facetGroup(el, 'Status', ['draft', 'received', 'posted', 'returned'].map(s => facetItem(el, {id:facetId('status', s), label:CSTATUS[s], count:count(s), checked:statuses.includes(s), onchange:toggle(s)}))),
          query.docket ? el('div', {class:'facet'}, el('h3', {}, 'Docket'), el('p', {}, query.docket, ' ', el('a', {href:'/comments' + qs(query, {docket:'', page:''})}, '✕ clear'))) : null), statuses.length + (query.docket ? 1 : 0) + (query.q ? 1 : 0)),
        el('section', {'aria-label':'Your comments', 'data-results':'1'}, resultsHead(ctx, 'Your Comments', [['newest', 'Date (Newer-Older)'], ['oldest', 'Date (Older-Newer)']]),
          chips(ctx, [...(query.q ? [['“' + query.q + '”', {q:''}]] : []), ...statuses.map(s => [CSTATUS[s], {status:statuses.filter(x => x !== s).join(',')}]), ...(query.docket ? [[query.docket, {docket:''}]] : [])]),
          el('p', {class:'results-summary'}, el('span', {}, items.length ? showing(pg, items.length, 'item', 'items') : any ? 'No comments or drafts match' : 'No comments or drafts yet')),
          // "No comments yet" is only true for a member with no drafts and no comments; a filter that hides them says so and offers to clear it.
          ...(pg.past ? [pastEnd(el, query, pg)] : slice.length ? slice.map(card) : any ? [el('div', {class:'empty-results', 'data-empty':'filtered'}, 'No comments or drafts match these filters. ', el('a', {href:'/comments'}, 'Clear the filters'), ' or search for another term.')]
            : [el('div', {class:'empty-results', 'data-empty':'none'}, 'No comments yet. ', el('a', {href:'/search?status=open'}, 'Find a docket open for comment'), '.')]),
          pager(el, query, pg.page, items.length)))));
}

// ---- guidance, errors ----
function guidance({el}) {
  return el('div', {class:'container prose'},
    el('h1', {}, 'Commenting Guidance'),
    el('p', {}, 'CivicDesk is a portal for public comments on proposed federal rules. Agencies publish their proposed rules as dockets with a comment period; you can read a rule and its documents and submit a comment before the period closes. These are the rules the portal applies.'),
    el('h2', {id:'checklist'}, 'Commenter’s checklist'),
    el('ul', {}, el('li', {}, 'Read the docket’s summary and supplementary information, and the proposed rule under Docket Documents.'), el('li', {}, 'Say which part of the proposal you address and what you would change.'), el('li', {}, 'Give facts and examples from your own experience; the agency weighs reasoning, not volume.'), el('li', {}, 'Check the deadline: comment periods close at the end of the day in the agency’s own time zone.')),
    el('h2', {id:'rules'}, 'Portal rules'),
    el('ul', {}, el('li', {}, 'A comment is ' + MIN_CHARS + ' to ' + fmt.num(MAX_CHARS) + ' characters of text. Attachments are not accepted.'), el('li', {}, 'You may comment under your name (with an optional organization) or anonymously. A named submission needs a name.'), el('li', {}, 'One comment per docket; a further comment must be marked supplemental and is labelled as such.'), el('li', {}, 'A draft can be saved and changed while the docket’s comment period is open; nothing reaches the agency until you acknowledge the public-record notice and submit. After the period closes, a saved draft can still be read, but it can no longer be changed or submitted.'), el('li', {}, 'A submission returns a tracking number. Its status is received, then posted by the agency, or returned with the agency’s reason.')),
    el('h2', {id:'privacy'}, 'Privacy and public record notice'),
    el('p', {}, 'A submitted comment is public and cannot be withdrawn. It is published under the docket with the name and organization you gave, or as an anonymous submission. Do not include personal information you do not want on the public record. Receipts and status notices are delivered to your mailbox by the portal’s notice service.'));
}
// Error pages follow the reference platform: one general page for an unknown address, docket, document or comment (it names no
// record and shows no internal message), and a second page for a comment link to a docket that cannot take comments.
const sorry = (el, code, title, lead, ...body) => el('div', {class:'container error-page', role:'alert', 'data-error':code}, el('h1', {}, title), el('p', {class:'error-lead'}, lead), el('div', {class:'error-body'}, ...body));
const general = (el, code) => sorry(el, code, 'We’re sorry, an error has occurred', 'The portal could not complete your request.',
  el('h2', {}, 'What could have caused this?'), el('p', {}, 'The link may be out of date or mistyped.'), el('p', {}, 'The docket, document or comment you are looking for was not found.'),
  el('h2', {}, 'What can you do?'), el('p', {}, 'Check the address and try again, or return to the ', el('a', {href:'/'}, 'homepage'), '.'), el('p', {}, 'For help with finding a docket or submitting a comment, see the ', el('a', {href:'/guidance'}, 'Commenting Guidance'), '.'));
const notAccepting = (el, code) => sorry(el, code, 'We’re sorry.', 'This docket is not currently accepting comments on CivicDesk.',
  el('h2', {}, 'Reasons a docket may not accept comments:'), el('ul', {}, el('li', {}, 'The link is out of date or the docket number is mistyped.'), el('li', {}, 'The docket’s comment period has closed.')),
  el('p', {}, 'Return to the ', el('a', {href:'/'}, 'homepage'), ' to find dockets that are open for comment.'));
const sessionEnded = el => sorry(el, 'session', 'Your session has ended', 'The portal no longer knows this browser tab. Nothing was changed.',
  el('h2', {}, 'What can you do?'), el('p', {}, 'Open the access link the Web Host printed when it started, and the pages will work again. Text typed into a comment form is kept in this browser until it is saved.'));
const portalError = (el, e) => sorry(el, 'http', 'The portal answered with an error', 'The portal could not complete your request (status ' + e.http + '). Nothing was changed.',
  el('h2', {}, 'What can you do?'), el('p', {}, el('a', {href:location.pathname + location.search, 'data-reload':'1', onclick:ev => {ev.preventDefault(); location.reload();}}, 'Try again'), ', or return to the ', el('a', {href:'/'}, 'homepage'), '. If it keeps happening, the Host that serves this portal needs a look.'));
const unreachable = el => sorry(el, NETWORK, 'The portal could not be reached', 'Your connection or the portal is down. Nothing was changed.',
  el('h2', {}, 'What can you do?'), el('p', {}, 'Check your connection and ', el('a', {href:location.pathname + location.search, 'data-reload':'1', onclick:ev => {ev.preventDefault(); location.reload();}}, 'try again'), '.'),
  el('p', {}, 'Your drafts and comments are as they were. Text typed into a comment form is kept in this browser until it is saved.'));
const notFound = ({el}) => general(el, 'not_found');
const error = ({el}, e) => e.code === NETWORK ? unreachable(el) : e.code === 'session' ? sessionEnded(el) : e.code === 'http' ? portalError(el, e) : /^\/commenton\//.test(location.pathname) && e.code === 'unknown_docket' ? notAccepting(el, e.code) : general(el, e.code || 'error');

export const PAGES = {home, search, searchDocuments, myComments, docket, docketDocuments, document:documentPage, commentForm, review, comment, guidance, notFound, error};
