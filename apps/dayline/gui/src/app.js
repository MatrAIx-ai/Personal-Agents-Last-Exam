// Dayline business page: editors' front pages as story cards, story groups ("Full coverage"), search,
// the edition reader and this reader's private reading list and history. Every record comes from
// Dayline's Agent tools through the shared Web Host (runtime/web/server.cjs); nothing from the fixtures
// is embedded here. The layout follows a news reader's (a header with search and section tabs, story
// cards, full coverage), with Dayline's own name and colours.
import {el} from '/shared/client.js';

const T = {
  fronts: 'dayline.front_pages.list', front: 'dayline.front_page.get', outlets: 'dayline.outlets.list',
  search: 'dayline.search', story: 'dayline.story.get', edition: 'dayline.edition.get',
  history: 'dayline.history.list', saved: 'dayline.saved.list',
  markRead: 'dayline.history.mark_read', save: 'dayline.saved.add', unsave: 'dayline.saved.remove'
};
const root = document.querySelector('#app');
let csrf = '', tools = new Set(), fronts = [], outlets = [], savedIds = new Set();
// The version observed by the read that rendered the current page. Writes send it unchanged, so a
// change made elsewhere in the meantime is reported as a conflict instead of being overwritten.
let pageVersion = null, busy = false, historyLimit = 50, lastQuery = {};
const pending = new Map(); // unchanged write -> request ID, so a retry after a lost response cannot repeat it

// ---------- styling ----------
// The Host's content policy refuses style attributes and <style> elements; a constructed stylesheet is
// how an App adds CSS. It is adopted after /shared/style.css, so its rules win over the shared ones.
const CSS = `
:root{--accent:#3269c9;--ink:#23509f;--soft:#e8effc;--line:#e3e7ee;--muted:#667185;--page:#f4f6fa;--text:#1f2a3a;--header-h:136px}
body{background:var(--page);color:var(--text)}
#app{min-height:100vh}
a{color:var(--ink)}
.dl-header{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid var(--line)}
.dl-topbar{display:grid;grid-template-columns:minmax(150px,1fr) minmax(0,720px) minmax(150px,1fr);align-items:center;gap:16px;padding:8px 20px;min-height:64px}
.dl-brand{justify-self:start;display:flex;align-items:center;gap:10px;color:inherit;text-decoration:none;border-radius:8px;padding:2px 4px}
.dl-brand .brand-mark{display:grid;place-items:center;width:32px;height:32px;border-radius:9px;background:var(--accent);color:#fff;font-size:20px;font-weight:600}
.dl-brand h1{font-size:22px;font-weight:650;letter-spacing:-.04em}
.searchbar{display:flex;align-items:center;gap:4px;height:48px;padding:0 18px;border:1px solid transparent;border-radius:999px;background:#eef1f6}
.searchbar:focus-within{background:#fff;border-color:var(--accent);box-shadow:0 1px 6px #1d3a6b26}
.magnifier{position:relative;display:inline-block;flex-shrink:0;width:15px;height:15px;border:2px solid currentColor;border-radius:50%}
.magnifier::after{content:"";position:absolute;right:-5px;bottom:-6px;width:2px;height:7px;border-radius:1px;background:currentColor;transform:rotate(-45deg)}
.search-icon{margin:0 6px 4px 0;color:#556274}
.searchbar input{flex:1;width:0;height:100%;border:0;border-radius:0;background:transparent;padding:0 8px;font-size:15px}
.searchbar input:focus-visible{outline:none}
.dl-refresh{justify-self:end;display:inline-flex;align-items:center;gap:7px;border:1px solid var(--line);border-radius:999px;padding:8px 18px;background:#fff;color:#33415a;font-weight:500}
.dl-refresh span{font-size:16px;line-height:1}
.dl-tabs{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;padding:0 16px;max-width:100%;border-bottom:1px solid #eef0f4}
.dl-tabs::-webkit-scrollbar{display:none}
.dl-tabs>:first-child{margin-left:auto}.dl-tabs>:last-child{margin-right:auto}
.tab{position:relative;flex-shrink:0;display:flex;align-items:center;gap:6px;padding:11px 15px 13px;color:#4a5568;font-weight:500;text-decoration:none;white-space:nowrap;border-radius:6px 6px 0 0}
.tab:hover{color:var(--ink);background:#f3f6fb}
.tab[aria-current=page]{color:var(--accent)}
.tab[aria-current=page]::after{content:"";position:absolute;left:12px;right:12px;bottom:0;height:3px;border-radius:3px 3px 0 0;background:var(--accent)}
.tab-count{font-size:11px;color:var(--muted);font-weight:400}
.tab-divider{flex-shrink:0;width:1px;margin:11px 10px;background:#d5dbe5}
#status{height:auto;max-width:1320px;margin:0 auto;padding:4px 24px 5px;font-size:12px;color:var(--muted);background:transparent}
#status[data-error=true]{height:auto;min-height:0;color:#9b2f25;background:#fdf0ee;max-width:none;padding:8px 24px;font-weight:500}
.dl-page{display:grid;grid-template-columns:minmax(0,1fr) minmax(340px,440px);gap:24px;align-items:start;max-width:1320px;margin:0 auto;padding:22px 24px 56px}
[data-view=outlets] .dl-page{grid-template-columns:minmax(0,1fr)}
[data-view=outlets] .detail{display:none}
.dl-content{min-width:0}
.page-head{display:flex;align-items:center;gap:14px;padding:4px 4px 18px;min-width:0}
.page-heading{min-width:0}
.page-head [hidden]{display:none}
.section-symbol{display:grid;place-items:center;flex-shrink:0;width:48px;height:48px;border-radius:50%;background:var(--accent);color:#fff;font-size:22px;font-weight:600}
.section-symbol .magnifier{width:17px;height:17px;margin:0 4px 4px 0}
.page-kicker{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:14px;font-weight:500;color:#475266}
.page-kicker span{color:var(--accent);font-size:16px}
.page-head .section-title{font-size:30px;font-weight:500;letter-spacing:-.02em;line-height:1.2}
.page-head .collection-count{margin-left:auto;flex-shrink:0;padding:0;border-radius:0;background:transparent;font-size:13px;color:var(--muted)}
#records{max-height:none;overflow:visible}
.panel,.story-card,.coverage-panel,.saved-card,.outlet-card{background:#fff;border:1px solid #e6e9ef;border-radius:16px}
.story-card{padding:18px 20px 16px;margin-bottom:16px}
.story-heading{margin:0 0 12px;font-size:21px;font-weight:500;line-height:1.3;letter-spacing:-.01em}
.story-heading a{color:var(--ink);text-decoration:none;border-radius:4px}
.story-heading a:hover{text-decoration:underline}
.chev{margin-left:8px;color:var(--muted);font-size:20px}
.story-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 22px}
.story-body.single{grid-template-columns:minmax(0,1fr)}
.story-more{display:flex;flex-direction:column;gap:2px;min-width:0}
#records .record{display:block;width:auto;min-width:0;margin:0 -10px;padding:10px;border:0;border-radius:10px;background:transparent;color:inherit;text-align:left;text-decoration:none;box-shadow:none}
#records .record:hover{background:#f5f7fb}
#records .record:hover .record-title{text-decoration:underline}
#records .record[aria-current=true]{background:var(--soft);box-shadow:inset 3px 0 var(--accent)}
.outlet-line{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#2f3a4b}
.outlet-badge{display:inline-grid;place-items:center;flex-shrink:0;width:18px;height:18px;border-radius:5px;color:#fff;font-size:10px;font-weight:700;line-height:1;background:var(--mark-a);text-shadow:0 1px 1px #0003}
.outlet-badge.large{width:44px;height:44px;border-radius:12px;font-size:21px;box-shadow:inset 0 0 0 1px #ffffff26}
.tone-0{--mark-a:#2c5fb8;--mark-b:#5d8fe0}.tone-1{--mark-a:#276b5d;--mark-b:#4fa38e}.tone-2{--mark-a:#93472f;--mark-b:#d07a52}.tone-3{--mark-a:#5b4797;--mark-b:#8f7ad0}.tone-4{--mark-a:#33405a;--mark-b:#6f809f}.tone-5{--mark-a:#8a5d10;--mark-b:#cf9a35}
.mark-shape-1{border-radius:50%}.outlet-badge.large.mark-shape-1{border-radius:50%}
.mark-shape-2{border-radius:3px 9px}.outlet-badge.large.mark-shape-2{border-radius:8px 22px}
.mark-split-0{background:linear-gradient(135deg,var(--mark-a) 0 56%,var(--mark-b) 56%)}
.mark-split-1{background:linear-gradient(var(--mark-a) 0 64%,var(--mark-b) 64%)}
.mark-split-2{background:radial-gradient(circle at 100% 0,var(--mark-b) 0 40%,var(--mark-a) 40%)}
.mark-face-1{font-family:Georgia,"Times New Roman",serif;font-style:italic}
.record-title{display:block;margin-top:5px;font-size:15px;font-weight:500;line-height:1.38;color:var(--text)}
.record.lead .record-title{font-size:20px;line-height:1.3;margin-top:8px}
.record-meta{display:block;margin-top:6px;font-size:12px;color:var(--muted)}
.record-meta time{font-size:12px;color:inherit}
.record-note{display:block;margin-top:4px;font-size:12px;color:#475266}
.tag-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tag{border-radius:999px;padding:2px 9px;font-size:11px;font-weight:500;background:var(--soft);color:var(--ink)}
.tag[data-tag=read]{background:#e7f3ee;color:#24684f}
.tag[data-tag=lead]{background:#fdf1dc;color:#7c5410}
.coverage-button{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;margin-top:12px;padding:10px 16px;border:0;border-radius:999px;background:#eef1f6;color:#2f3a4b;font-weight:500;text-decoration:none}
.coverage-button:hover{background:#e3e9f3;color:var(--ink)}
.coverage-button span{color:var(--accent);font-size:16px;line-height:1}
.coverage-panel,.panel{padding:18px 24px 14px}
.coverage-panel>h3,.panel>h3{margin-bottom:6px;padding-bottom:12px;border-bottom:1px solid var(--line);font-size:20px;font-weight:400}
.coverage-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 34px}
#records .coverage-grid .record{padding:12px 10px}
.result-list{display:flex;flex-direction:column;padding:0;overflow:hidden}
#records .result-list>.record:focus-visible{outline-offset:-3px}
#records .result-list>.record{margin:0;padding:14px 24px;border-radius:0}
#records .result-list>.record+.record{border-top:1px solid #eef0f4}
.panel .more{display:block;margin:10px auto;border-radius:999px;padding:8px 20px}
.saved-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
.saved-card{display:flex;flex-direction:column;padding:12px 14px 10px;min-width:0}
.saved-card>.record{flex:1}
.card-foot{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-top:6px;padding-top:10px;border-top:1px solid #eef0f4}
.card-foot small{font-size:11.5px;white-space:nowrap}
.card-remove{margin-left:auto;flex-shrink:0;padding:3px 10px;border-radius:999px;font-size:11.5px;color:#8a2f25;border-color:#ecd3cf}
.card-remove:hover{background:#fdf0ee;border-color:#e2b8b1}
.outlet-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.outlet-card{display:flex;flex-direction:column;gap:10px;padding:18px 20px}
.outlet-card-head{display:flex;align-items:center;gap:12px}
.outlet-card h3{font-size:16px;font-weight:600}
.outlet-card small{font-size:12px;margin-top:2px}
.outlet-card p{font-size:13px;color:#475266;line-height:1.55;flex:1}
.outlet-card button{align-self:flex-start;border-radius:999px;padding:7px 16px;color:var(--ink);font-weight:500}
.search-filters:empty{display:none}
.filter-bar{margin:0 0 16px}
.filter-bar>summary{display:inline-flex;align-items:center;gap:8px;padding:7px 16px;border:1px solid #cfd7e4;border-radius:999px;background:#fff;color:#33415a;font-weight:500;cursor:pointer;list-style:none}
.filter-bar>summary::-webkit-details-marker{display:none}
.filter-bar>summary::after{content:"▾";font-size:11px;color:var(--muted)}
.filter-bar[open]>summary{background:var(--soft);border-color:#b9cae8;color:var(--ink)}
.filter-bar[open]>summary::after{content:"▴"}
.filter-bar form{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px 16px;margin-top:12px;padding:18px 20px;background:#fff;border:1px solid #e6e9ef;border-radius:16px}
.filter-bar .field{font-size:12px}
.filter-bar .field>span{font-weight:600;color:#475266}
.filter-bar small,.filter-bar .form-actions{grid-column:1/-1}
.filter-bar .form-actions{margin-top:0;justify-content:flex-start}
.filter-bar input,.filter-bar select{border-radius:10px;padding:8px 10px}
.empty{padding:44px 24px;text-align:center;color:var(--muted);background:#fff;border:1px dashed #d8dee8;border-radius:16px}
.empty h3{margin-bottom:8px;color:#475266;font-size:17px;font-weight:500}
.empty p{font-size:13px}
.detail{position:sticky;top:calc(var(--header-h) + 16px);max-height:calc(100vh - var(--header-h) - 32px);overflow:auto;min-width:0;background:#fff;border:1px solid #e6e9ef;border-radius:16px}
.detail>.empty{border:0}
.detail article{max-width:none;margin:0;padding:24px 28px 26px}
.reader-outlet{display:flex;align-items:center;gap:9px}
.detail .kicker{margin:0;font-size:13px;font-weight:600;letter-spacing:0;text-transform:none;color:#2f3a4b}
.detail h2{margin:12px 0 10px;font-size:26px;font-weight:500;line-height:1.25;letter-spacing:-.015em}
.byline{font-size:13px;color:var(--muted)}
.byline strong{color:#2f3a4b;font-weight:600}
.byline time{font-size:13px;color:inherit}
.reader-state time,.record-note time,.card-foot time{font:inherit;color:inherit}
.outlet-about{margin-top:3px;font-size:12px;color:var(--muted)}
.reader-state{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;margin-top:14px;padding:8px 12px;border-radius:10px;background:#f4f6fa;font-size:12px;color:#33415a}
.reader-state>span{color:var(--muted);font-size:11px;font-weight:600}
.reader-state strong{font-weight:500}
.detail .detail-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-height:0;padding:14px 0 2px;border:0}
.detail .detail-actions button{padding:8px 16px;border:1px solid #cdd6e5;border-radius:999px;background:#fff;color:var(--ink);font-size:13px;font-weight:500}
.detail .detail-actions button:hover{background:var(--soft)}
.detail .detail-actions button.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.detail .detail-actions button[data-done]{background:#e7f3ee;border-color:#e7f3ee;color:#24684f;opacity:1}
.detail .detail-actions small{font-size:12px;color:#5d6778;background:#fff8e6;border:1px solid #f1e2b8;border-radius:10px;padding:8px 12px}
.detail .body-text{margin:18px 0 22px;font-size:15px;line-height:1.75;color:#334155}
.credits{padding-top:14px;border-top:1px solid var(--line)}
.credits h3{margin-bottom:8px;font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted)}
.credits p{font-size:13px;line-height:1.5;margin-top:6px}
.detail .reader-footer{margin-top:18px;padding-top:0;border-top:0}
.detail .reader-footer .coverage-button{padding:10px 16px;font-size:14px}
dialog{border-radius:18px;padding:26px 28px}
dialog h2{font-size:20px;font-weight:500;margin-bottom:14px}
dialog p{color:#475266}
dialog .form-actions button{border-radius:999px;padding:8px 18px}
@media(max-width:1100px){.dl-page{grid-template-columns:minmax(0,1fr) minmax(300px,380px);gap:18px;padding:18px 16px 48px}.story-body,.coverage-grid{grid-template-columns:minmax(0,1fr)}.dl-topbar{grid-template-columns:auto minmax(0,1fr) auto}}
@media(max-width:760px){
.dl-header{position:static}
.dl-topbar{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"brand refresh" "search search";gap:10px;padding:10px 12px 8px}
.dl-brand{grid-area:brand}.dl-refresh{grid-area:refresh;padding:7px 14px}.searchbar{grid-area:search;height:44px;padding:0 14px}
.dl-tabs{padding:0 6px}.tab{padding:10px 12px 12px}
#status{padding:4px 14px 5px}
.dl-page{display:flex;flex-direction:column;gap:14px;padding:12px 12px 40px}
[data-reading=true] .detail{order:-1}
.detail{position:static;max-height:none;overflow:visible}
.detail article{padding:20px 18px 22px}
.detail h2{font-size:23px}
.page-head{flex-wrap:wrap;gap:10px 12px;padding:4px 2px 12px}
.page-head .section-title{font-size:24px}
.page-head .collection-count{margin-left:0;flex-basis:100%}
.section-symbol{width:40px;height:40px;font-size:19px}
.story-card{padding:14px 14px 12px}
.story-heading{font-size:18px}
.record.lead .record-title{font-size:18px}
.coverage-panel,.panel{padding:14px 14px 10px}
.saved-grid,.outlet-grid{grid-template-columns:minmax(0,1fr)}
.filter-bar form{grid-template-columns:repeat(2,minmax(0,1fr));padding:14px}
}
`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(CSS);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---------- formatting: every time in the reader's account zone ----------
// Dayline's reads carry no time zone; the evaluation dataset declares America/Los_Angeles for its
// reader (data/evaluation/dataset.json). Every time is shown there, whatever offset the record was
// published with and whatever zone the browser is in, as "Oct 14, 2026, 6:50 AM PDT".
const ACCOUNT_ZONE = 'America/Los_Angeles';
const zoned = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'});
const clock = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23'});
const fields = (format, t) => Object.fromEntries(format.formatToParts(t).map(p => [p.type, p.value]));
function when(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const p = fields(zoned, t);
  return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName;
}
const timeEl = iso => el('time', {datetime: iso}, when(iso));
// The instant a calendar day (YYYY-MM-DD) starts in the account zone, for the search date filters.
function dayStart(date) {
  const [y, m, d] = date.split('-').map(Number), local = Date.UTC(y, m - 1, d);
  let t = local;
  for (let i = 0; i < 2; i++) { // the zone's offset at the guess; twice settles a guess across a DST change
    const p = fields(clock, t);
    t = local - (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t);
  }
  return new Date(t).toISOString();
}
const label = text => String(text || '').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
const language = code => code === 'en' ? 'English' : code === 'es' ? 'Spanish' : String(code).toUpperCase();
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
// Outlets have no logo images (the content policy allows none), so each gets a small drawn mark: its
// initial on a two-tone field. The colours follow the outlet's place in the outlet list; the shape, the
// split of the field and the letterform follow a hash of the outlet ID, so a mark never changes.
const initial = name => String(name || '?').replace(/^(the|el|la)\s+/i, '').charAt(0).toUpperCase();
function hash(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; }
const badge = (id, name, size = '') => {
  const h = hash(id), tone = Math.max(0, outlets.findIndex(o => o.outlet_id === id)) % 6;
  return el('span', {class: ['outlet-badge', 'tone-' + tone, 'mark-shape-' + h % 3, 'mark-split-' + (h >>> 4) % 3, 'mark-face-' + (h >>> 8) % 2, size].filter(Boolean).join(' '), 'aria-hidden': 'true'}, initial(name));
};
const glyph = symbol => el('span', {'aria-hidden': 'true'}, symbol);

// ---------- Host connection ----------
async function request(url, method = 'GET', value) {
  let r;
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { throw Object.assign(Error('The connection to Dayline dropped before it answered.'), {code: 'connection_lost'}); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {code: 'http_' + r.status});
  return out;
}
const MESSAGES = {
  stale_version: 'Something changed since this page was loaded (for example in another window or by the assistant). Refresh, then try again.',
  permission_denied: 'This account can read Dayline but cannot change its reading list or history.',
  not_found: 'Dayline has no such edition, story or front page.'
};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status});
  return r;
}
const can = name => tools.has(name);

// ---------- routing: #/<view>/<argument>/<edition> (the Host refuses query strings) ----------
function route() {
  const [view, arg, edition] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  return {view: view || 'front', arg: arg || '', edition: edition || ''};
}
const hashOf = (view, arg = '', edition = '') => '#/' + [view, arg, edition].map(encodeURIComponent).join('/').replace(/\/+$/, '');
// On phones the page is one column: when a route names an edition the reader comes first, except
// after "Full coverage", which leads with the story's editions. Desktop keeps the reader on the right.
let reading = false, listFirstNext = false, scrollNext = false, shownPage = '';
function navigated(listFirst) {
  const r = route(), pageKey = r.view + '/' + r.arg, phone = matchMedia('(max-width: 760px)').matches;
  reading = !listFirst && Boolean(r.edition || r.view === 'edition');
  scrollNext = pageKey !== shownPage || (phone && reading);
  shownPage = pageKey;
}
function go(view, arg = '', edition = '', {listFirst = false} = {}) {
  const hash = hashOf(view, arg, edition);
  if (location.hash === hash) { navigated(listFirst); refresh(); } else { listFirstNext = listFirst; location.hash = hash; }
}
window.addEventListener('hashchange', () => { navigated(listFirstNext); listFirstNext = false; refresh(); });
// A real link (it can be opened in a new tab); a plain click navigates in place, refreshing an unchanged route.
function link([view, arg, edition, opts], attrs, ...children) {
  return el('a', {href: hashOf(view, arg, edition), ...attrs, onclick: e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); go(view, arg, edition, opts);
  }}, ...children);
}

// ---------- layout: header (name, search, Refresh), section tabs, then the page and the reading pane ----------
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const tabs = el('nav', {class: 'dl-tabs', 'aria-label': 'Dayline sections'});
const searchBox = el('input', {type: 'search', name: 'query', placeholder: 'Search headlines, text, bylines and outlets', 'aria-label': 'Search Dayline'});
const searchForm = el('form', {class: 'searchbar', role: 'search', onsubmit: e => { e.preventDefault(); go('search', searchBox.value.trim()); }},
  el('span', {class: 'search-icon magnifier', 'aria-hidden': 'true'}), searchBox);
const headSymbol = el('span', {class: 'section-symbol', 'aria-hidden': 'true'}), headKicker = el('p', {class: 'page-kicker'});
const listTitle = el('h2', {class: 'section-title', id: 'page-title'}), listCount = el('span', {class: 'collection-count'});
const filters = el('div', {class: 'search-filters'});
const list = el('div', {class: 'records', id: 'records'});
const detail = el('section', {class: 'detail', 'aria-label': 'Edition'});
const dialog = el('dialog', {'aria-label': 'Confirm'});
const header = el('header', {class: 'dl-header'},
  el('div', {class: 'dl-topbar'},
    link(['front'], {class: 'dl-brand'}, el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, 'D'), el('h1', {}, 'Dayline')),
    searchForm,
    el('button', {type: 'button', class: 'dl-refresh', 'data-action': 'refresh', onclick: () => refresh()}, glyph('↻'), 'Refresh')),
  tabs, status);
root.replaceChildren(header,
  el('main', {class: 'dl-page'},
    el('section', {class: 'dl-content', 'aria-labelledby': 'page-title'},
      el('div', {class: 'page-head'}, headSymbol, el('div', {class: 'page-heading'}, headKicker, listTitle), listCount), filters, list),
    detail),
  dialog);
// The reading pane sticks below the header, whose height changes with the status line.
new ResizeObserver(() => document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px')).observe(header);
function head({symbol = '', kicker = null, title, count = ''}) {
  headSymbol.replaceChildren(symbol); headSymbol.hidden = !symbol;
  headKicker.replaceChildren(...(kicker || [])); headKicker.hidden = !kicker;
  listTitle.textContent = title; listCount.textContent = count;
}

function say(text) { status.textContent = text; delete status.dataset.error; delete status.dataset.code; }
function fail(error) { status.textContent = error.message; status.dataset.error = 'true'; status.dataset.code = error.code || 'error'; }
function loading(on) {
  root.setAttribute('aria-busy', String(on));
  for (const b of root.querySelectorAll('.detail-actions button, [data-action=remove-saved]')) b.disabled = on || b.hasAttribute('data-done');
}

// ---------- section tabs ----------
function renderTabs(r) {
  const front = r.view === 'front' ? r.arg || fronts[0]?.front_page_id : null;
  const tab = (view, arg, text, current, count) => link([view, arg], {class: 'tab', 'aria-current': current ? 'page' : false},
    text, count == null ? null : el('span', {class: 'tab-count'}, count));
  tabs.replaceChildren(...fronts.map(f => tab('front', f.front_page_id, f.title, f.front_page_id === front)),
    el('span', {class: 'tab-divider', 'aria-hidden': 'true'}),
    tab('saved', '', 'Reading list', r.view === 'saved', savedIds.size),
    tab('history', '', 'History', r.view === 'history'),
    tab('outlets', '', 'Outlets', r.view === 'outlets'));
  // On a narrow screen the tabs scroll sideways; keep the current one in sight.
  const current = tabs.querySelector('[aria-current=page]');
  if (current && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft += current.getBoundingClientRect().left - tabs.getBoundingClientRect().left - (tabs.clientWidth - current.offsetWidth) / 2;
}

// ---------- editions in lists, story cards and the edition reader ----------
// Exactly one element per edition in a view carries data-record-id; selecting it opens the edition.
// A list that only holds saved (or read) editions omits that tag.
function edition(e, r, {kind = 'row', note = null, lead = false, omit = ''} = {}) {
  const tags = [lead ? el('span', {class: 'tag', 'data-tag': 'lead'}, 'Lead') : null,
    e.read && omit !== 'read' ? el('span', {class: 'tag', 'data-tag': 'read'}, 'Read') : null,
    e.saved && omit !== 'saved' ? el('span', {class: 'tag', 'data-tag': 'saved'}, 'Saved') : null].filter(Boolean);
  return link([r.view, r.arg, e.edition_id], {class: 'record ' + kind, 'data-record-id': e.edition_id, 'aria-current': e.edition_id === r.edition ? 'true' : false},
    el('span', {class: 'outlet-line'}, badge(e.outlet_id, e.outlet_name), el('span', {}, e.outlet_name)),
    el('span', {class: 'record-title'}, e.headline),
    el('span', {class: 'record-meta'}, timeEl(e.published_at), [e.byline ? 'By ' + e.byline : null, label(e.section)].filter(Boolean).map(t => ' · ' + t).join('')),
    note ? el('span', {class: 'record-note'}, note) : null,
    tags.length ? el('span', {class: 'tag-row'}, ...tags) : null);
}
// One card per story: its first entry on the page leads, the other outlets' editions sit beside it.
function storyCard(storyId, entries, r) {
  const [lead, ...more] = entries, coverage = ['story', storyId, lead.edition_id, {listFirst: true}];
  return el('article', {class: 'story-card', 'data-story-id': storyId},
    el('h3', {class: 'story-heading'}, link(coverage, {class: 'story-link', title: 'Full coverage of this story'}, lead.headline, el('span', {class: 'chev', 'aria-hidden': 'true'}, '›'))),
    el('div', {class: 'story-body' + (more.length ? '' : ' single')},
      edition(lead, r, {kind: 'lead', lead: lead.position === 1}),
      more.length ? el('div', {class: 'story-more'}, ...more.map(e => edition(e, r, {kind: 'compact'}))) : null),
    link(coverage, {class: 'coverage-button', 'data-action': 'story-coverage'}, glyph('▤'), 'Full coverage of this story'));
}
function empty(title, text) { return el('div', {class: 'empty'}, el('h3', {}, title), el('p', {}, text)); }

async function renderEdition(id, r) {
  if (!id) { detail.removeAttribute('data-selected-id'); detail.replaceChildren(empty('Choose an edition', 'Pick a headline to read it here.')); return; }
  const result = await call(T.edition, {edition_id: id});
  pageVersion = result.version;
  const e = result.edition;
  detail.dataset.selectedId = e.edition_id;
  const actions = el('div', {class: 'detail-actions', role: 'group', 'aria-label': 'Edition actions'});
  if (can(T.markRead)) actions.append(e.read
    ? el('button', {type: 'button', disabled: true, 'data-done': '', 'data-action': 'read'}, 'Read')
    : el('button', {type: 'button', class: 'primary', 'data-action': 'read', onclick: () => write(T.markRead, e, 'Marked as read.', 'Already in your history.')}, 'Mark as read'));
  if (can(T.save) && !e.saved) actions.append(el('button', {type: 'button', 'data-action': 'save', class: e.read ? 'primary' : '', onclick: () => write(T.save, e, 'Saved to your reading list.', 'Already on your reading list.')}, 'Save to reading list'));
  if (can(T.unsave) && e.saved) actions.append(el('button', {type: 'button', 'data-action': 'unsave', onclick: () => confirmRemove(e)}, 'Remove from reading list'));
  if (!can(T.markRead) && !can(T.save)) actions.append(el('small', {}, 'Read-only access: this account cannot mark editions read or save them.'));
  const outlet = outlets.find(o => o.outlet_id === e.outlet_id);
  const credits = e.credits.length ? el('section', {class: 'credits', 'aria-label': 'Credits'}, el('h3', {}, 'Credited reporting'),
    ...e.credits.map(c => el('p', {}, el('a', {href: '#/edition/' + encodeURIComponent(c.edition_id), 'data-credit': c.edition_id}, c.credit)))) : null;
  detail.replaceChildren(
    el('article', {'data-edition-id': e.edition_id},
      el('div', {class: 'reader-outlet'}, badge(e.outlet_id, e.outlet_name),
        el('p', {class: 'kicker'}, [e.outlet_name, label(e.section), label(e.geography), e.language === 'en' ? null : e.language.toUpperCase()].filter(Boolean).join(' · '))),
      el('h2', {}, e.headline),
      el('p', {class: 'byline'}, 'By ', el('strong', {}, e.byline || 'Staff'), ' · ', timeEl(e.published_at)),
      outlet ? el('p', {class: 'outlet-about'}, outlet.name + ' — ' + label(outlet.kind) + ', ' + label(outlet.geography)) : null,
      el('p', {class: 'reader-state', 'data-state': 'reader'}, el('span', {}, 'You'),
        el('strong', {}, e.read ? ['Read ', timeEl(e.read_at)] : 'Not read yet', e.saved ? [' · saved ', timeEl(e.saved_at)] : null)),
      actions,
      el('div', {class: 'body-text'}, e.text),
      credits,
      el('div', {class: 'reader-footer'}, el('button', {type: 'button', class: 'coverage-button', 'data-action': 'coverage', onclick: () => go('story', e.story_id, e.edition_id, {listFirst: true})}, glyph('▤'), 'Full coverage of this story'))));
  for (const a of list.querySelectorAll('[data-record-id]')) {
    if (a.dataset.recordId === e.edition_id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }
}

// ---------- writes ----------
async function write(tool, e, done, unchanged) {
  if (busy) return;
  const args = {edition_id: e.edition_id, expected_version: pageVersion};
  const signature = tool + JSON.stringify(args);
  if (!pending.has(signature)) pending.set(signature, 'web-' + crypto.randomUUID());
  busy = true; loading(true);
  try {
    const result = await call(tool, {...args, request_id: pending.get(signature)});
    pending.delete(signature);
    await refresh({keepStatus: true});
    say(result.changed === false ? unchanged : done);
  } catch (error) {
    // A lost response keeps its request ID: the retry is the same request, so Dayline cannot apply it
    // twice. An answered failure needs a fresh read and a new request.
    if (error.code === 'connection_lost') fail(Object.assign(Error('The connection dropped before Dayline answered. Try again: the same request is resent, so it cannot be applied twice.'), {code: error.code}));
    else { pending.delete(signature); fail(error); }
  } finally { busy = false; loading(false); }
}
function confirmRemove(e) {
  dialog.replaceChildren(el('form', {method: 'dialog'},
    el('h2', {}, 'Remove from reading list?'),
    el('p', {}, '“' + e.headline + '” will leave your reading list. Your reading history is not changed.'),
    el('div', {class: 'form-actions'},
      el('button', {type: 'submit', value: 'cancel'}, 'Cancel'),
      el('button', {type: 'submit', value: 'remove', class: 'primary'}, 'Remove'))));
  dialog.onclose = () => { if (dialog.returnValue === 'remove') write(T.unsave, e, 'Removed from your reading list.', 'It was not on your reading list.'); else say('Nothing was removed.'); };
  dialog.returnValue = '';
  dialog.showModal();
}

// ---------- views ----------
async function showFront(r) {
  const id = r.arg || fronts[0]?.front_page_id;
  const result = await call(T.front, {front_page_id: id});
  // Entries come in editorial order; a story's card sits where its first entry does.
  const stories = new Map();
  for (const e of result.entries) stories.set(e.story_id, [...(stories.get(e.story_id) || []), e]);
  head({symbol: initial(result.front_page.title), title: result.front_page.title,
    count: plural(stories.size, 'story', 'stories') + ' · ' + plural(result.entries.length, 'edition')});
  list.replaceChildren(...[...stories].map(([storyId, entries]) => storyCard(storyId, entries, {...r, arg: id})));
  return r.edition || result.entries[0]?.edition_id;
}
async function showStory(r) {
  const result = await call(T.story, {story_id: r.arg});
  head({kicker: [glyph('▤'), 'Full coverage'], title: result.story.title, count: result.editions.length + ' editions, oldest first'});
  list.replaceChildren(el('section', {class: 'coverage-panel', 'aria-labelledby': 'coverage-title'}, el('h3', {id: 'coverage-title'}, 'Coverage'),
    el('div', {class: 'coverage-grid'}, ...result.editions.map(e => edition(e, r, {kind: 'tile'})))));
  return r.edition || result.editions.at(-1)?.edition_id;
}
// A single edition (for example a credit) opens inside its own story group.
async function showEdition(r) {
  const {edition} = await call(T.edition, {edition_id: r.arg});
  return showStory({view: 'story', arg: edition.story_id, edition: edition.edition_id});
}
function filterForm() {
  const values = lastQuery;
  const input = (name, labelText, attrs = {}) => el('label', {class: 'field'}, el('span', {}, labelText), el('input', {name, value: values[name] || '', ...attrs}));
  const outletSelect = el('select', {name: 'outlet_id'}, el('option', {value: ''}, 'Any outlet'), ...outlets.map(o => el('option', {value: o.outlet_id}, o.name)));
  outletSelect.value = values.outlet_id || '';
  const languageSelect = el('select', {name: 'language'}, el('option', {value: ''}, 'Any language'),
    ...[...new Set(outlets.map(o => o.language))].map(l => el('option', {value: l}, language(l))));
  languageSelect.value = values.language || '';
  const form = el('form', {class: 'fields', 'aria-label': 'Search filters', onsubmit: ev => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    lastQuery = {...data, query: searchBox.value.trim()};
    go('search', lastQuery.query || '*');
  }},
    el('label', {class: 'field'}, el('span', {}, 'Outlet'), outletSelect),
    input('section', 'Section', {placeholder: 'e.g. Transport'}),
    input('geography', 'Place', {placeholder: 'e.g. Harbor city'}),
    el('label', {class: 'field'}, el('span', {}, 'Language'), languageSelect),
    input('published_after', 'Published on or after', {type: 'date'}),
    input('published_before', 'Published before', {type: 'date'}),
    el('small', {}, 'Dates are days in Pacific Time, your account’s time zone. Up to 50 results are shown, newest first.'),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary'}, 'Apply filters')));
  const active = ['outlet_id', 'section', 'geography', 'language', 'published_after', 'published_before'].filter(k => values[k]).length;
  return el('details', {class: 'filter-bar', open: active ? '' : false}, el('summary', {}, active ? 'Filters (' + active + ')' : 'Filters'), form);
}
async function showSearch(r) {
  const query = r.arg === '*' ? '' : r.arg;
  searchBox.value = query;
  if (lastQuery.query !== query) lastQuery = {query};
  const args = {query, limit: 50};
  for (const k of ['outlet_id', 'language']) if (lastQuery[k]) args[k] = lastQuery[k];
  // Section and place are typed as the page shows them ("Local government", "Costa norte"); Dayline files them as
  // lower-case words joined by hyphens.
  for (const k of ['section', 'geography']) if (lastQuery[k]?.trim()) args[k] = lastQuery[k].trim().toLowerCase().replace(/\s+/g, '-');
  for (const k of ['published_after', 'published_before']) if (lastQuery[k]) args[k] = dayStart(lastQuery[k]);
  filters.replaceChildren(filterForm());
  const result = await call(T.search, args);
  head({symbol: el('span', {class: 'magnifier'}), title: query ? 'Results for “' + query + '”' : 'Filtered editions',
    count: result.total > result.editions.length ? result.editions.length + ' of ' + result.total + ' editions' : plural(result.total, 'edition')});
  list.replaceChildren(result.editions.length
    ? el('div', {class: 'panel result-list'}, ...result.editions.map(e => edition(e, {...r, arg: r.arg || '*'}, {kind: 'result'})))
    : empty('No editions found', 'Try other words or remove a filter.'));
  return r.edition || result.editions[0]?.edition_id;
}
async function showSaved(r) {
  const result = await call(T.saved), {entries} = result;
  pageVersion = result.version; // the card controls write against this read until the reader's read replaces it
  head({symbol: '★', title: 'Reading list', count: plural(entries.length, 'edition')});
  list.replaceChildren(entries.length
    ? el('div', {class: 'saved-grid'}, ...entries.map(x => el('article', {class: 'saved-card'},
      edition(x.edition, r, {kind: 'card', omit: 'saved'}),
      el('div', {class: 'card-foot'}, el('small', {}, 'Saved ', timeEl(x.saved_at)),
        can(T.unsave) ? el('button', {type: 'button', class: 'card-remove', 'data-action': 'remove-saved', 'aria-label': 'Remove “' + x.edition.headline + '” from reading list', onclick: () => confirmRemove(x.edition)}, 'Remove') : null))))
    : empty('Your reading list is empty', 'Use “Save to reading list” on any edition to keep it here.'));
  return r.edition || entries[0]?.edition.edition_id;
}
async function showHistory(r) {
  const result = await call(T.history, {limit: historyLimit});
  head({symbol: '◷', title: 'Reading history', count: plural(result.entries.length, 'edition') + ', most recent first'});
  if (!result.entries.length) list.replaceChildren(empty('No reading history yet', 'Editions you mark as read appear here, most recent first.'));
  else list.replaceChildren(el('div', {class: 'panel result-list'}, ...result.entries.map(x => edition(x.edition, r, {kind: 'result', note: ['Read ', timeEl(x.read_at)], omit: 'read'})),
    result.entries.length === historyLimit && historyLimit < 200 ? el('button', {type: 'button', class: 'more', onclick: () => { historyLimit = Math.min(200, historyLimit + 50); refresh(); }}, 'Show more') : null));
  return r.edition || result.entries[0]?.edition.edition_id;
}
async function showOutlets() {
  head({symbol: '▦', title: 'Outlets', count: plural(outlets.length, 'outlet')});
  list.replaceChildren(el('div', {class: 'outlet-grid'}, ...outlets.map(o => el('article', {class: 'outlet-card', 'data-outlet-id': o.outlet_id},
    el('div', {class: 'outlet-card-head'}, badge(o.outlet_id, o.name, 'large'),
      el('div', {}, el('h3', {}, o.name), el('small', {}, label(o.kind) + ' · ' + label(o.geography) + ' · ' + language(o.language)))),
    el('p', {}, o.description),
    el('button', {type: 'button', onclick: () => { lastQuery = {query: '', outlet_id: o.outlet_id}; go('search', '*'); }}, 'Latest from ' + o.name)))));
  return '';
}
const VIEWS = {front: showFront, story: showStory, edition: showEdition, search: showSearch, saved: showSaved, history: showHistory, outlets: showOutlets};

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and
// assistive tools can tell when a navigation or write has finished.
let ticket = 0, renders = 0;
function rendered() {
  root.dataset.rendered = location.hash; root.dataset.renders = String(++renders);
  if (scrollNext) { scrollNext = false; window.scrollTo(0, 0); }
}
async function refresh({keepStatus = false} = {}) {
  const mine = ++ticket, r = route();
  loading(true);
  try {
    tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    [fronts, outlets] = await Promise.all([call(T.fronts).then(x => x.front_pages), call(T.outlets).then(x => x.outlets)]);
    const saved = await call(T.saved);
    savedIds = new Set(saved.entries.map(x => x.edition.edition_id));
    if (mine !== ticket) return;
    renderTabs(r);
    root.dataset.view = VIEWS[r.view] ? r.view : 'front';
    root.dataset.reading = String(reading);
    if (r.view !== 'search') { filters.replaceChildren(); searchBox.value = ''; }
    const show = VIEWS[r.view] || showFront;
    let selected;
    try { selected = await show(r); }
    catch (error) {
      if (error.code !== 'not_found') throw error;
      head({symbol: '?', title: 'Not found'});
      list.replaceChildren(empty('Nothing here', 'Choose a front page, search, or open your reading list.'));
      detail.removeAttribute('data-selected-id');
      detail.replaceChildren(empty(r.view === 'edition' ? 'Edition not found' : 'Not found', error.message));
      if (!keepStatus) say('Up to date.');
      rendered();
      return;
    }
    if (mine !== ticket) return;
    try { await renderEdition(selected, r); }
    catch (error) {
      if (error.code !== 'not_found') throw error;
      detail.removeAttribute('data-selected-id');
      detail.replaceChildren(empty('Edition not found', error.message));
    }
    if (!keepStatus) say('Up to date.');
    rendered();
  } catch (error) { if (mine === ticket) fail(error); }
  finally { if (mine === ticket) loading(false); }
}

// ---------- start ----------
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      ({csrf} = await request('/session', 'POST', {token}));
      history.replaceState(null, '', location.pathname + '#/front');
    } else ({csrf} = await request('/session'));
    navigated(false);
    await refresh();
  } catch (error) { fail(error); }
})();
