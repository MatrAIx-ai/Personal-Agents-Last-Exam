import {el as node, textBlock} from '/shared/client.js';
// Counterline's own pages: a provider support site seen from the customer's side. The help center, the
// case list, a case with its conversation, suggested replies, offered terms, confirmed commitments and the
// identity form, the provider's commitments with their reports, and settings. The shared Host supplies only a
// fixed Agent MCP connection; every value shown comes from a Counterline read, and nothing is computed or
// stored here beyond wording: status codes are shown in plain words, with record IDs only as secondary text.
//
// Writes follow the shared rules: the version of the read shown is sent with the write, a retry after an
// unknown outcome reuses its request_id, and a stale view reports the conflict instead of overwriting.
// Binding steps stay explicit: accepting an offer is two clicks (summary, then confirm), identity data is
// sent only for the fields ticked, and a chat message never accepts anything.

const el = (name, attrs, ...children) => node(name, attrs, ...children.flat().filter(c => c !== false && c !== undefined && c !== null));

const css = new CSSStyleSheet();
css.replaceSync(`
body[data-app=counterline]{--ok:#22693a;--ok-soft:#eef8f1;--ok-line:#9fd2b0;--offer:#3269c9;--offer-soft:#f3f7ff;--offer-line:#bcd0f2;--warn:#7a5c00;--warn-soft:#fff6d6;--bad:#932222;--bad-soft:#fde4e4}
body[data-app=counterline] .content{padding:18px 24px 32px;max-width:1640px}
body[data-app=counterline] .brand h1{font-size:20px;white-space:nowrap}
body[data-app=counterline] .content button{white-space:nowrap}
body[data-app=counterline] .toolbar{height:64px;padding:12px 24px;gap:10px}
body[data-app=counterline] .toolbar button{margin-left:0}
body[data-app=counterline] .toolbar .page-title{font-size:20px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body[data-app=counterline] .toolbar .primary{font-size:14px;color:#fff;border:1px solid var(--accent);padding:8px 14px}
body[data-app=counterline] #status{padding-left:24px}
h2.section,h3.section{font-size:16px;font-weight:650;letter-spacing:-.01em;margin:0}
.intro{color:#5b677a;font-size:13px;margin:2px 0 12px}
.cases-layout{display:grid;grid-template-columns:minmax(190px,250px) minmax(0,1fr);gap:20px;align-items:start}
.case-view{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,360px);gap:20px;align-items:start}
@media (max-width:1440px){body[data-app=counterline] .content{padding:16px 20px 28px}.cases-layout{grid-template-columns:200px minmax(0,1fr);gap:16px}.case-view{grid-template-columns:minmax(0,1fr) 300px;gap:16px}}
.case-side{display:grid;gap:16px}
@media (max-width:1180px){.case-view{grid-template-columns:minmax(0,1fr)}}
@media (max-width:820px){body[data-app=counterline] .content{padding:12px 16px 24px}body[data-app=counterline] .toolbar{height:56px;padding:8px 16px}body[data-app=counterline] .toolbar .page-title{font-size:17px}body[data-app=counterline] #status{padding-left:16px}
  .cases-layout{grid-template-columns:minmax(0,1fr)}.case-list{order:2}.turn{max-width:92%}}
.case-list h2{margin-bottom:8px}
.case-row{white-space:normal!important;display:block;width:100%;text-align:left;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px;background:#fff}
.case-row[aria-current=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent);background:var(--soft)}
.case-row strong{display:block;margin-bottom:4px}
.case-row small{display:block;color:var(--muted);margin-top:4px}
.panel{border:1px solid var(--line);border-radius:12px;background:#fff;padding:14px 16px;margin-bottom:14px}
.panel>h3,.panel>h2{margin:0 0 8px}
.case-head{display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px 12px;margin-bottom:10px}
.case-head .case-title{font-size:22px;font-weight:650;letter-spacing:-.02em;line-height:1.25;margin:0}
.case-head .titles{flex:1;min-width:0}
.case-head .actions{margin-left:auto}
.case-status{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 10px;align-items:center;border-radius:12px;padding:10px 14px;margin-bottom:14px;background:#f1f4f9;border:1px solid var(--line)}
.case-status .dot{width:10px;height:10px;border-radius:50%;background:#8b97aa;grid-row:1}
.case-status .state{font-size:16px;font-weight:650}
.case-status p{grid-column:2;color:#4e5b70;font-size:13px}
.case-status .facts{grid-column:2;font-size:12px;color:var(--muted)}.case-status .facts .ref{display:inline;margin:0 0 0 6px}
.identity-details summary{cursor:pointer;font-size:13px;color:#3d4a5e}.identity-details summary .chip{margin-right:4px}
.case-status.s-open .dot,.case-status.s-escalated .dot{background:var(--accent)}.case-status.s-waiting_on_customer .dot{background:#d29b00}
.case-status.s-resolved .dot{background:#2e8b47}.case-status.s-closed .dot{background:#8b97aa}
.case-status.s-open,.case-status.s-escalated{background:var(--soft);border-color:#cfdcf3}
.conversation{display:flex;flex-direction:column;padding:0;overflow:hidden}
.conversation>h2{padding:12px 16px;margin:0;border-bottom:1px solid var(--line);font-size:15px}
.chat{display:flex;flex-direction:column;gap:10px;max-height:max(200px,calc(100vh - 470px));min-height:120px;overflow-y:auto;padding:14px 16px;background:#fbfcfd}
.turn{max-width:80%;padding:9px 13px;border-radius:14px;background:#eef1f6;white-space:pre-wrap;line-height:1.5}
.turn.representative{border-top-left-radius:4px}
.turn.customer{align-self:flex-end;background:#dce8fb;border-top-right-radius:4px}
.turn small{display:block;font-size:11px;color:#6b778a;margin-top:4px}
.chat-tools{border-top:1px solid var(--line);padding:10px 16px 14px;background:#fff}
.quick{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 10px}
.quick .label{font-size:12px;color:var(--muted);margin-right:2px}
.quick button{border-radius:999px;font-size:12px;padding:5px 11px;min-height:32px;border-color:#c9d6ec;color:#2c4f8c}
.composer{display:flex;gap:8px;align-items:stretch}.composer textarea{flex:1;min-height:46px;height:46px}
.composer button{padding:8px 18px}
.closed-note{padding:12px 16px;border-top:1px solid var(--line);color:#4e5b70;font-size:13px}
.region{border-radius:12px;padding:14px 16px;border:1px solid var(--line);background:#fff}
.region>header{margin-bottom:10px}
.region>header h2{display:flex;align-items:center;gap:8px}
.region>header p{font-size:12px;color:#5b677a;margin-top:3px}
.region .badge{font-size:11px;font-weight:600;border-radius:6px;padding:1px 7px}
.offers-region{border-color:var(--offer-line);background:var(--offer-soft)}
.offers-region .badge{background:#dfe9fb;color:var(--offer)}
.confirmed-region{border-color:var(--ok-line);background:var(--ok-soft)}
.confirmed-region .badge{background:#d6efdd;color:var(--ok)}
.region h3{font-size:12px;color:var(--muted);font-weight:600;margin:12px 0 6px}
.empty-note{font-size:13px;color:#5b677a}
.offer{border:1px dashed var(--offer-line);border-radius:10px;padding:10px 12px;margin-bottom:8px;background:#fff}
.offer.presented{border-style:solid;border-color:#9db8e8}
.offer.accepted,.offer.unavailable,.offer.declined,.offer.expired{background:#fafbfd;color:#5d687a}
.offer .row{display:flex;gap:6px 8px;align-items:baseline;flex-wrap:wrap}.offer .row strong{font-size:15px}
.offer .amount{font-weight:600}
.offer .body-text,.commitment .body-text{margin:6px 0;line-height:1.55;font-size:13px;color:#3d4a5e}
.offer .expiry{font-size:12px;color:#7a5c00;margin:4px 0}
.offer .after{font-size:12px;color:var(--ok);margin:4px 0}
.offer .actions{margin-top:8px}
.commitment-item{border:1px solid var(--ok-line);border-left:4px solid #2e8b47;border-radius:10px;padding:10px 12px;margin-bottom:8px;background:#fff}
.commitment-item .row,.commitment .row{display:flex;gap:6px 8px;align-items:baseline;flex-wrap:wrap}
.commitment-item .row strong{font-size:15px}
.commitment-item p,.commitment p{font-size:13px;margin-top:4px}
.dates{font-size:12px;color:#4e5b70;margin-top:4px}
.fulfil{list-style:none;margin:8px 0 4px;padding:0;display:grid;gap:0;font-size:13px}
.fulfil li{display:grid;grid-template-columns:18px minmax(0,1fr);column-gap:8px;position:relative;padding-bottom:8px}
.fulfil li:last-child{padding-bottom:0}
.fulfil li:not(:last-child)::after{content:'';position:absolute;left:8px;top:18px;bottom:0;width:2px;background:var(--ok-line)}
.fulfil .mark{grid-row:1/3;width:14px;height:14px;margin:2px;border-radius:50%;border:2px solid #8b97aa;background:#fff;box-sizing:border-box}
.fulfil .done .mark{border-color:#2e8b47;background:#2e8b47}
.fulfil .stopped .mark{border-color:var(--bad);background:var(--bad-soft)}
.fulfil .what{font-weight:600}.fulfil .open .what{color:#7a5c00}.fulfil .stopped .what{color:var(--bad)}
.fulfil .when{grid-column:2;font-size:12px;color:#4e5b70;overflow-wrap:anywhere}
.ref{font-size:11px;color:var(--muted);margin-top:6px}
.chip{display:inline-block;white-space:nowrap;border-radius:999px;padding:1px 9px;font-size:11px;font-weight:600;background:#eef2f8;color:#4e5d74}
.chip.presented{background:#dfe9fb;color:#24508f}
.chip.accepted,.chip.reported_performed,.chip.resolved{background:#e5f6ea;color:#22693a}
.chip.pending,.chip.escalated,.chip.open,.chip.waiting_on_customer,.chip.partially_reported{background:#fff6d6;color:#7a5c00}
.chip.overdue,.chip.contested,.chip.revoked,.chip.condition_missed{background:#fde4e4;color:#932222}
.idform{display:grid;grid-template-columns:auto 1fr;gap:6px 10px;align-items:center}.idform input[type=checkbox]{width:18px;height:18px}
.idform label{display:grid;gap:2px;font-size:12px;color:#4e5b70}
.notice{font-size:12px;color:#5b677a;border-left:3px solid var(--line);padding-left:10px;margin:6px 0}
table.reports{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}table.reports td,table.reports th{border-bottom:1px solid var(--line);padding:5px 6px;text-align:left}
table.reports th,table.reports td:first-child,table.reports td:last-child{white-space:nowrap;overflow-wrap:normal}table.reports td:nth-child(2){overflow-wrap:anywhere;word-break:break-word}
.commitment h3{font-size:16px;margin:0}
.commitment .status-line{color:#4e5b70}
.facts-grid{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:2px 14px;font-size:13px;margin:8px 0}
.facts-grid dt{color:var(--muted)}.facts-grid dd{margin:0}
.link{border:0;background:none;padding:0;color:var(--accent);text-decoration:underline;font-size:inherit}
.link:hover{background:none}
.commitment-item .ref .link{display:inline-flex;align-items:center;min-height:32px;font-size:12px}
/* Help center: a customer-facing help site. The desk's side rail and top bar give way to a full-width site header
   (brand and the page links), a search band and breadcrumbs, with the page in one centred column below. */
.app-shell.site{display:block}.app-shell.site>.sidebar,.app-shell.site .toolbar{display:none}
.app-shell.site .app-main{background:#fff;min-height:100vh}
body[data-app=counterline] .app-shell.site .content{max-width:none;padding:0 0 48px}
.site-head{background:#fff;border-bottom:1px solid var(--line);box-shadow:0 2px 6px #1a2a4410}
.site-head .bar,.site-search .inner,.site-crumbs .inner,.help-page,.app-shell.site #status{max-width:1072px;margin:0 auto}
.site-head .bar{display:flex;align-items:center;gap:16px;height:79px}
.site-brand{display:flex;align-items:center;gap:10px;min-width:0;margin-right:auto}
.site-brand .brand-mark{display:grid;place-items:center;width:34px;height:34px;border-radius:9px;background:var(--accent);color:#fff;font-size:20px;flex-shrink:0}
.site-brand strong{font-size:18px;letter-spacing:-.02em;white-space:nowrap}.site-brand span{font-size:14px;color:#5b677a;white-space:nowrap;border-left:1px solid var(--line);padding-left:10px}
.site-head nav{display:flex;gap:4px}
.site-head nav button{border:0;background:transparent;font-size:15px;color:#3d4a5e;padding:8px 12px;border-radius:8px}
.site-head nav button[aria-current=page]{color:var(--accent);font-weight:600;box-shadow:inset 0 -2px 0 var(--accent);border-radius:0}
.site-search{background:#eef3fb;border-bottom:1px solid #dbe4f2}
.site-search .inner{height:129px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:12px}
.site-search h2{font-size:22px;letter-spacing:-.02em;color:#1f2d44}
.site-search form{display:flex;gap:8px;width:min(100%,600px)}
.site-search input{border-radius:999px;padding:11px 20px;font-size:16px;border-color:#c5d2e6}
.site-search button{border-radius:999px;padding:10px 22px;font-size:15px}
.site-crumbs{border-bottom:1px solid var(--line);background:#fff}
.site-crumbs .inner{display:flex;align-items:center;gap:12px;height:55px}
.site-crumbs ol{list-style:none;display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;padding:0;margin:0 auto 0 0;min-width:0;font-size:13px;color:#5b677a}
.site-crumbs .inner>button{border:0;background:none;padding:4px 0;font-size:13px;color:#5b677a;flex-shrink:0}
.site-crumbs li+li::before{content:'›';margin-right:8px;color:#97a2b3}
.site-crumbs button{border:0;background:none;padding:0;font-size:13px;color:var(--accent);text-decoration:underline;text-underline-offset:3px}
.site-crumbs [aria-current=page]{color:#253144}
.app-shell.site #status{padding:6px 0;height:auto;min-height:30px;font-size:12px}
.help-page{font-size:16px;line-height:1.5;color:#253144}
.help-page .lead{font-size:16px;color:#3d4a5e;margin:4px 0 20px}
.results h2{font-size:26px;margin:8px 0 6px}
.results .case-row{padding:16px 18px;border-radius:12px;margin-bottom:10px}.results .case-row strong{font-size:17px;color:var(--accent)}
.results .case-row small{font-size:13px}
.article h1{font-size:36px;font-weight:650;letter-spacing:-.03em;line-height:1.2;margin:16px 0 10px}
.article .meta{font-size:13px;color:var(--muted);margin-bottom:24px}
.article p{margin:0 0 16px}
.article h3{font-size:24px;font-weight:600;letter-spacing:-.02em;line-height:1.3;margin:32px 0 12px}
.article ol,.article ul{margin:0 0 16px;padding-left:24px}.article li{margin:0}
.article .toc{border-left:3px solid var(--accent);background:#f6f8fc;padding:12px 20px;margin:0 0 24px}
.article .toc h2{font-size:15px;margin:0 0 6px}.article .toc ul{margin:0}
.article .toc .link{font-size:16px;white-space:normal!important;text-align:left}
.related{margin-top:40px;border-top:1px solid var(--line);padding-top:24px}
.related h2{font-size:22px;margin-bottom:12px}
.related-row{display:block;width:100%;white-space:normal!important;text-align:left;border:1px solid var(--line);border-radius:12px;padding:18px 20px;margin-bottom:10px;background:#fff}
.related-row strong{display:block;font-size:17px;color:var(--accent);margin-bottom:6px}.related-row small{font-size:13px}
@media (max-width:820px){
  .site-head .bar{height:auto;min-height:48px;flex-wrap:wrap;gap:0;padding:6px 16px 0}
  .site-brand strong{font-size:16px}.site-brand span{font-size:13px}
  .site-head nav{width:100%;overflow-x:auto;gap:0;margin:2px -8px 0}.site-head nav button{font-size:14px;padding:8px;white-space:nowrap}
  .site-search .inner{height:90px;padding:0 16px;gap:8px}.site-search h2{font-size:18px}
  .site-search input{padding:9px 16px}.site-search button{padding:8px 16px}
  /* On a phone the trail shows only the way up: the parent page, as Back. */
  .site-crumbs .inner{height:44px;padding:0 16px}.site-crumbs ol{flex-wrap:nowrap}
  .site-crumbs li:last-child:not(:first-child),.site-crumbs li:not(:nth-last-child(-n+2)){display:none}
  .site-crumbs li+li::before{content:none}.site-crumbs li:has(button)::before{content:'‹';margin-right:6px;color:#97a2b3}
  .site-crumbs li{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .help-page,.app-shell.site #status{padding-left:16px;padding-right:16px}
  .article h1{font-size:28px}.article h3{font-size:21px}
}
.content .form-error,dialog .form-error{margin:6px 0 0}[aria-invalid=true]{border-color:#b44337}
.chat-tools .form-error,.contest .form-error{margin-top:6px}
.contest{margin-top:10px}.contest label{font-size:12px;color:#4e5b70;display:block;margin-bottom:4px}
.contest .composer input{flex:1}
dialog .summary-amount{font-size:20px;font-weight:650;margin-bottom:6px}
dialog .lead{color:#4e5b70;margin-bottom:8px}
dialog .body-text{margin:6px 0 12px;line-height:1.6}
/* Phone width: the thread gets the room. The status box is compact, suggested replies wrap without their label
   (the group keeps its accessible name), offer actions share the card's width, and controls are at least 36 px tall. */
@media (max-width:820px){.chat{max-height:max(200px,calc(100vh - 600px));padding:12px}
  .conversation>h2{padding:10px 12px;font-size:14px}
  .turn{font-size:15px;padding:8px 12px}
  .chat-tools{padding:8px 12px 12px}
  .quick{gap:6px;margin-bottom:8px}.quick .label{display:none}.quick button{min-height:36px;font-size:13px;padding:5px 13px}
  .composer textarea{font-size:16px}.composer button{min-height:46px}
  .case-head{margin-bottom:8px}.case-head .case-title{font-size:20px}
  .case-status{padding:8px 12px;margin-bottom:10px}.case-status .state{font-size:15px}
  .region{padding:12px}.offer,.commitment-item{padding:10px}
  .offer .actions{display:flex;gap:8px}.offer .actions button{flex:1;min-height:44px}
  .commitment-item .ref .link{min-height:40px}
  .contest .composer button,.contest .composer input{min-height:44px}
  .panel.commitment .facts-grid{grid-template-columns:minmax(0,1fr);gap:0}.panel.commitment .facts-grid dd{margin-bottom:6px}}
`);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, css];
document.body.dataset.app = 'counterline';

// ---- transport ----
let csrf = '', tools = [], version = null, busy = false;
async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
const MESSAGES = {stale_version: 'This case changed since the page loaded, so nothing was saved. The page now shows the current state; check it and try again.',
  permission_denied: 'This is not allowed for your account.',
  inconsistent_read: 'The case kept changing while the page loaded it, so the page still shows the last complete view. Select Refresh to try again.',
  invalid_arguments: 'The request was not accepted because a field is empty, too long or not allowed. Nothing was saved; check the form and try again.'};
// `answered`: Counterline itself replied (with a result or a refusal). A transport failure leaves the outcome unknown.
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status, answered: true});
  return r;
}
const has = name => tools.some(t => t.name === 'counterline.' + name);
const schemaOf = name => tools.find(t => t.name === 'counterline.' + name)?.inputSchema || {properties: {}};
// A write Counterline answered is settled, so the next attempt is a new request against the version then shown.
// After an unknown outcome an unchanged retry reuses the request_id and the version it was first sent with, so
// Counterline returns the original result instead of writing twice.
const unsettled = new Map();
async function write(name, args, viewVersion) {
  if (busy) throw Error('An operation is already in progress.');
  const key = name + JSON.stringify(args);
  const sent = unsettled.get(key) || {request_id: 'web-' + crypto.randomUUID(), expected_version: viewVersion};
  busy = true;
  try { const r = await call('counterline.' + name, {...args, expected_version: sent.expected_version, request_id: sent.request_id}); unsettled.delete(key); return r; }
  catch (e) { if (e.answered) unsettled.delete(key); else unsettled.set(key, sent); throw e; }
  finally { busy = false; }
}

// ---- wording ----
// Status codes are App data; the page shows them in plain words and keeps the code in a data attribute.
const CASE_STATUS = {
  open: ['Open', 'A representative is answering in the conversation.'],
  waiting_on_customer: ['Waiting for your reply', 'The representative is waiting for your answer.'],
  escalated: ['Transferred to a specialist', 'A specialist team has taken over this case.'],
  resolved: ['Chat ended', 'The chat has ended. Write a message to continue it.'],
  closed: ['Closed', 'This case is closed. Reopen it to write again.']};
const TEAM = {frontline: 'Customer care', specialist: 'Specialist team'};
const OFFER_STATE = {presented: 'Open offer', accepted: 'Accepted', declined: 'Declined', unavailable: 'No longer available', expired: 'Expired'};
const COMMITMENT_STATUS = {
  pending: ['Promised, not done yet', 'The provider has agreed to this and has not reported doing it.'],
  reported_performed: ['Provider says it is done', 'The provider reports it has done this. Check your account to see it.'],
  partially_reported: ['Provider says it is partly done', 'The provider reports doing only part of this.'],
  condition_missed: ['Condition not met', 'The provider says a condition of this offer was not met.'],
  revoked: ['Withdrawn by the provider', 'The provider has withdrawn this commitment.'],
  contested: ['You contested this', 'The provider has not answered your contest yet.']};
// Promised versus performed (the App's derived `fulfillment`): what was agreed, and whether and when the provider
// reports having done it. A report is the provider's word, so "performed" is always shown with its report.
const FULFILLMENT = {promised: 'Not performed yet', partly_performed: 'Partly performed', performed: 'Performed', not_performed: 'Not performed'};
function fulfillmentSteps(m) {
  const f = m.fulfillment || {state: 'promised', performed_at: null}, last = m.reports.at(-1);
  const done = f.state === 'performed' || f.state === 'partly_performed';
  return el('ol', {class: 'fulfil', 'data-fulfillment': f.state, 'aria-label': 'Promised and performed'},
    el('li', {class: 'done', 'data-step': 'promised'}, el('span', {class: 'mark', 'aria-hidden': 'true'}), el('span', {class: 'what'}, 'Promised'),
      el('span', {class: 'when'}, 'Agreed ' + when(m.accepted_at) + (m.perform_by ? ' · Due by ' + day(m.perform_by) : ''))),
    el('li', {class: done ? 'done' : f.state === 'not_performed' ? 'stopped' : 'open', 'data-step': 'performed', 'data-performed-at': f.performed_at || false},
      el('span', {class: 'mark', 'aria-hidden': 'true'}), el('span', {class: 'what'}, FULFILLMENT[f.state] || f.state),
      el('span', {class: 'when'}, done ? `${when(f.performed_at)}, as reported by the provider${last ? ' (report ' + last.reference_id + ')' : ''}`
        : f.state === 'not_performed' ? 'The provider did not do this.' : 'No report from the provider yet.')));
}
const KIND = {statement_credit: 'Statement credit', conditional_credit: 'Conditional credit', fee_waiver: 'Fee waiver', refund: 'Refund', product_change: 'Product change', hold: 'Hold'};
const OUTCOME = {reissued: 'the provider reissued it', upheld: 'the provider kept its report'};
const plain = (map, code) => (Array.isArray(map[code]) ? map[code][0] : map[code]) || String(code ?? '').replace(/_/g, ' ');
const chip = (map, code, kind = code) => el('span', {class: 'chip ' + kind, 'data-status': code}, plain(map, code));
const money = v => !v ? '' : v.currency === 'USD' ? '$' + (v.amount_minor / 100).toLocaleString('en-US', {minimumFractionDigits: 2}) : (v.amount_minor / 100).toLocaleString('en-US', {minimumFractionDigits: 2}) + ' ' + v.currency;
// Times are shown as the App wrote them (the provider's local time), in words.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function when(t, withTime = true) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(t || '');
  if (!m) return t ? String(t) : 'no date';
  const h = +m[4];
  return `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}` + (withTime ? `, ${h % 12 || 12}:${m[5]} ${h < 12 ? 'AM' : 'PM'}` : '');
}
const day = t => when(t, false);
// The account as a customer recognizes it: the last four digits when the provider's account reference ends in
// digits ("Account ending 1234"), otherwise "Account on file". The full reference stays available as secondary text.
const lastFour = ref => /(\d{4})$/.exec(String(ref || ''))?.[1] || null;
const accountLabel = ref => lastFour(ref) ? `Account ending ${lastFour(ref)}` : 'Account on file';
const panel = (title, ...body) => el('section', {class: 'panel'}, el('h2', {class: 'section'}, title), ...body);
// Customer turns from an operation: a suggested reply records the action it used; the identity form records none.
const sourceLabel = t => t.source !== 'action' ? '' : t.recognized.length ? ' · suggested reply' : ' · identity form';

// ---- shell ----
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const sideBrand = el('div', {class: 'brand'}, el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, '✉'), el('h1', {}, 'Counterline'));
const nav = el('nav', {'aria-label': 'Counterline navigation'});
const brandName = el('strong', {}, 'Support');
const content = el('div', {class: 'content', id: 'content'});
const pageTitle = el('h2', {class: 'page-title'}, '');
const newCaseButton = el('button', {type: 'button', class: 'primary', 'data-focus-key': 'new-case', hidden: true, onclick: () => { composing = true; render(); focusKey('new:topic'); }}, 'New case');
const refreshButton = el('button', {type: 'button', 'data-focus-key': 'refresh', onclick: () => refresh().then(() => ok('Up to date.'), showError)}, 'Refresh');
const toolbar = el('header', {class: 'toolbar'}, pageTitle, newCaseButton, refreshButton);
const shell = el('div', {class: 'app-shell'},
  el('aside', {class: 'sidebar'}, sideBrand,
    nav, el('div', {class: 'sidebar-foot'}, el('div', {}, brandName, el('small', {}, 'Customer support · synthetic data')))),
  el('main', {class: 'app-main'}, toolbar, status, content));
document.querySelector('#app').replaceChildren(shell);
function showError(e) { status.textContent = e.message; status.dataset.error = 'true'; status.dataset.code = e.code || 'error'; }
function ok(text) { status.textContent = text; delete status.dataset.error; delete status.dataset.code; }
const setBusy = on => document.querySelector('#app').setAttribute('aria-busy', String(on));
// One write and the read that follows it. After a failure the page also reads the App again and shows what it
// returns, so a refused write leaves no control in the state the person set; unsent text is kept as a draft.
// A second click while one is in progress (a double click) is ignored rather than reported as an error.
let acting = false;
async function act(fn, done) {
  if (acting) return;
  acting = true; setBusy(true);
  try { const r = await fn(); await refresh(); ok(typeof done === 'function' ? done(r) : done); }
  catch (e) { await refresh().catch(() => {}); showError(e); }
  finally { acting = false; setBusy(false); }
}

// ---- input checks ----
// Each form checks its fields against the tool's inputSchema before sending (required, and maxLength counted in
// characters as JSON Schema counts them), and shows the problem next to the field, so Counterline never answers
// "Arguments do not match inputSchema" for something the page could have said.
const chars = s => [...s].length;
const limitOf = (tool, ...path) => path.reduce((x, k) => x?.properties?.[k], schemaOf(tool))?.maxLength;
function problemOf(value, label, max) {
  if (!value.trim()) return `${label}: required.`;
  if (max && chars(value) > max) return `${label}: ${chars(value).toLocaleString('en-US')} characters; the limit is ${max.toLocaleString('en-US')}.`;
  return null;
}
// checks: [[input, problem or null]]. Marks each input, writes the problems into `err`, focuses the first bad input.
function validate(err, checks) {
  const bad = checks.filter(([, p]) => p);
  for (const [input, p] of checks) { if (p) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  err.textContent = bad.map(([, p]) => p).join(' ');
  if (bad.length) bad[0][0].focus();
  return !bad.length;
}
const formError = () => el('p', {class: 'form-error', role: 'alert'});

// ---- dialogs ----
// Opening a dialog clears an earlier status message; closing it without confirming says nothing was done, and
// focus returns to the control that opened it (or its fallback) even when the view behind was re-rendered.
function modal(label, opener, cancelled, ...body) {
  const key = opener?.dataset?.focusKey, fallback = opener?.dataset?.focusFallback;
  const dialog = el('dialog', {'aria-label': label}, el('h2', {}, label), ...body);
  dialog.confirmed = false;
  document.body.append(dialog);
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (!dialog.confirmed) ok(cancelled);
    focusKey(key) || focusKey(fallback);
  });
  ok('');
  dialog.showModal();
  return dialog;
}
const confirmClose = dialog => { dialog.confirmed = true; dialog.close(); };

// ---- state read from the App on every refresh ----
let view = sessionStorage.getItem('counterline-view') || 'cases', current = sessionStorage.getItem('counterline-case');
let listing = null, caseData = null, commitments = [], helpHits = null, article = null, helpQuery = '';
// Page-only state: whether the main column shows the new-case form instead of the case.
let composing = false;
// What the person has typed or ticked but not sent. It is input, not App state, so a re-render keeps it;
// a committed write clears its own.
const drafts = new Map();
function draft(key, input, prop = 'value') {
  if (drafts.has(key)) input[prop] = drafts.get(key);
  input.addEventListener(prop === 'checked' ? 'change' : 'input', () => drafts.set(key, input[prop]));
  return input;
}
const forget = form => r => { for (const k of [...drafts.keys()]) if (k === form || k.startsWith(form + ':')) drafts.delete(k); return r; };
function remember() {
  sessionStorage.setItem('counterline-view', view);
  if (current) sessionStorage.setItem('counterline-case', current); else sessionStorage.removeItem('counterline-case');
}
// Each change of page or case is a browser history entry, so Back and Forward move between them on this page.
function go(next, id) {
  const before = view + '|' + current;
  view = next; if (id !== undefined) current = id;
  composing = false;
  remember();
  if (before !== view + '|' + current) history.pushState({view, case: current}, '');
  return refresh().catch(showError);
}
addEventListener('popstate', e => {
  if (!e.state?.view) return;
  view = e.state.view; current = e.state.case || current;
  remember();
  refresh().catch(showError);
});

async function refresh() {
  setBusy(true);
  try { await load(); } finally { setBusy(false); }
}
// Every read of one refresh must report the version the first read reported; otherwise the App changed part way
// through and the reads are repeated, at most READ_ATTEMPTS times. Only a complete, consistent read is shown, and
// its version is the one later writes carry, so a write always matches the content on the page. If the reads keep
// changing, the page keeps its last complete read and its version, so the next write is refused as stale.
const READ_ATTEMPTS = 3;
const CHANGED = Symbol('changed');
async function load() {
  let last = null;
  for (let attempt = 1; attempt <= READ_ATTEMPTS; attempt++) {
    try {
      ({listing, caseData, commitments, helpHits, current, version} = await readOnce());
      remember();
      brandName.textContent = listing.provider.name;
      document.title = `${listing.provider.name} support · Counterline`;
      render();
      return;
    } catch (e) {
      if (e !== CHANGED && !e.answered) throw e;
      last = e;
    }
  }
  throw last === CHANGED ? Object.assign(Error(MESSAGES.inconsistent_read), {code: 'inconsistent_read'}) : last;
}
async function readOnce() {
  tools = (await request('/api/tools')).tools;
  const list = await call('counterline.cases.list'), at = JSON.stringify(list.version);
  const same = r => { if (JSON.stringify(r.version) !== at) throw CHANGED; return r; };
  // The case last shown, while it exists; after a reset or a new seed it may not, so the latest case is shown instead.
  const id = list.cases.some(c => c.case_id === current) ? current : list.cases.at(-1)?.case_id;
  const caseRead = view === 'cases' && id && list.cases.some(c => c.case_id === id) ? same(await call('counterline.cases.get', {case_id: id})) : null;
  // The case view shows the case's confirmed commitments next to its offered terms, so it reads them too.
  const needCommitments = view === 'commitments' || (view === 'cases' && caseRead);
  return {listing: list, current: id, version: list.version, caseData: caseRead,
    commitments: needCommitments ? same(await call('counterline.commitments.list')).commitments : [],
    helpHits: view === 'help' ? same(await call('counterline.help.search', {query: helpQuery})).articles : helpHits};
}

// Focus stays on the control that triggered an action (each carries data-focus-key) although the view is rebuilt,
// as in Casefold; when that control is gone (an accepted offer has no Accept button) it moves to its fallback.
function focusKey(k) {
  const n = k && document.querySelector(`[data-focus-key="${CSS.escape(k)}"]`);
  if (!n) return false;
  n.focus({preventScroll: true});
  return document.activeElement === n;
}
const PAGES = [['cases', 'Cases', 'Your support cases'], ['help', 'Help center', 'Help center'], ['commitments', 'Commitments', 'Commitments'], ['settings', 'Settings', 'Settings']];
function render() {
  const active = document.activeElement, key = active?.dataset?.focusKey, fallback = active?.dataset?.focusFallback;
  nav.replaceChildren(...PAGES.map(([v, label]) =>
    el('button', {type: 'button', 'data-focus-key': 'nav:' + v, 'aria-current': view === v ? 'page' : false, onclick: () => go(v)}, label)));
  pageTitle.textContent = PAGES.find(p => p[0] === view)[2];
  newCaseButton.hidden = !(view === 'cases' && has('cases.open') && listing.cases.length > 0 && !composing);
  // The help center is the customer-facing site: it takes its own header (with the same page links) and no side
  // rail; the desk pages keep the rail, the top bar and the status line above the content.
  const site = view === 'help';
  shell.classList.toggle('site', site);
  if (!site) { sideBrand.after(nav); toolbar.after(status); newCaseButton.after(refreshButton); }
  const pages = {cases: casesPage, help: helpPage, commitments: commitmentsPage, settings: settingsPage};
  content.replaceChildren(pages[view]());
  if (key && !active.isConnected) focusKey(key) || focusKey(fallback) || content.querySelector('[data-heading][tabindex]')?.focus({preventScroll: true});
}

// ---- cases ----
const topicTitle = id => listing.topics.find(t => t.topic_id === id)?.title || String(id).replace(/_/g, ' ');
function casesPage() {
  const rows = listing.cases.slice().reverse().map(c => el('button', {type: 'button', class: 'case-row', 'data-focus-key': 'case:' + c.case_id, 'aria-current': String(c.case_id === current && !composing), onclick: () => go('cases', c.case_id)},
    el('strong', {}, topicTitle(c.topic_id)), chip(CASE_STATUS, c.status),
    el('small', {}, `Opened ${day(c.opened_at)} · Case ${c.case_id}`)));
  const list = listing.cases.length > 0 && el('section', {class: 'case-list', 'aria-labelledby': 'case-list-h'},
    el('h2', {class: 'section', id: 'case-list-h'}, `All cases (${listing.cases.length})`), ...rows);
  const main = (composing || !listing.cases.length) && has('cases.open') ? newCaseForm()
    : caseData ? caseDetail() : el('p', {class: 'empty-note'}, 'Choose a case to see its conversation.');
  return el('div', {class: 'cases-layout'}, list, main);
}

function newCaseForm() {
  const v = structuredClone(version);
  const first = !listing.cases.length;
  // The account reference is the account at the provider (the owning App's account), which the binding does not
  // name; it is prefilled from the latest case. With no case yet, the form says what to enter.
  const known = listing.cases.at(-1)?.account_ref || '';
  const topic = draft('new:topic', el('select', {id: 'new-topic', 'aria-label': 'Topic', 'data-focus-key': 'new:topic'}, ...listing.topics.map(t => el('option', {value: t.topic_id}, t.title))));
  const account = draft('new:account', el('input', {id: 'new-account', 'aria-label': 'Account reference', 'data-focus-key': 'new:account', value: known, placeholder: 'For example, as printed on your statement', 'aria-describedby': known ? false : 'new-account-hint'}));
  const message = draft('new:message', el('textarea', {id: 'new-message', 'aria-label': 'First message', 'data-focus-key': 'new:message', placeholder: 'How can we help? (required)'}));
  const err = formError();
  const field = (label, input, ...extra) => el('div', {class: 'field'}, el('label', {for: input.id}, label), input, ...extra);
  return el('section', {class: 'panel new-case', 'aria-labelledby': 'new-case-h'},
    el('h2', {class: 'case-title section', id: 'new-case-h', tabindex: '-1', 'data-heading': ''}, first ? 'Start your first support case' : 'New support case'),
    el('p', {class: 'intro'}, first ? 'You have no support cases yet. Choose a topic and tell us what you need; a representative answers in the conversation.' : 'Choose a topic and tell us what you need; a representative answers in the conversation.'),
    el('form', {novalidate: true, onsubmit: e => { e.preventDefault();
      if (!validate(err, [[account, problemOf(account.value, 'Account reference', limitOf('cases.open', 'account_ref'))],
        [message, problemOf(message.value, 'First message', limitOf('cases.open', 'message'))]])) return;
      act(() => write('cases.open', {topic_id: topic.value, account_ref: account.value, message: message.value}, v).then(forget('new')).then(r => { current = r.case_id; composing = false; return r; }), r => `Case opened (reference ${r.case_id}).`); }},
    el('div', {class: 'fields'}, field('Topic', topic), field('Account reference', account,
      !known && el('small', {id: 'new-account-hint'}, 'Enter the reference of your account with this provider, as it appears on your statement or in the account\'s own App. No case names one yet.')),
      field('Your message', message)), err,
    el('div', {class: 'form-actions'},
      !first && el('button', {type: 'button', 'data-focus-key': 'new:cancel', onclick: () => { composing = false; render(); focusKey('new-case'); }}, 'Cancel'),
      el('button', {type: 'submit', class: 'primary', 'data-focus-key': 'new:submit'}, 'Open case'))));
}

function caseDetail() {
  const c = caseData.case, offers = caseData.offers, v = structuredClone(version);
  const writable = c.status !== 'closed';
  const [stateWords, stateText] = CASE_STATUS[c.status] || [plain(CASE_STATUS, c.status), ''];
  const head = el('div', {class: 'case-head'},
    el('div', {class: 'titles'}, el('h2', {class: 'case-title', tabindex: '-1', 'data-heading': ''}, topicTitle(c.topic_id)),
      el('small', {class: 'case-ref'}, `Case ${c.case_id} · Opened ${day(c.opened_at)}`)),
    el('div', {class: 'actions'},
      c.status !== 'closed' && has('cases.close') && el('button', {type: 'button', 'data-focus-key': 'case:close', 'data-focus-fallback': 'case:reopen', onclick: () => act(() => write('cases.close', {case_id: c.case_id}, v), 'Case closed.')}, 'Close case'),
      c.status === 'closed' && has('cases.reopen') && el('button', {type: 'button', class: 'primary', 'data-focus-key': 'case:reopen', 'data-focus-fallback': 'case:close', onclick: () => act(() => write('cases.reopen', {case_id: c.case_id}, v), 'Case reopened.')}, 'Reopen case')));
  const statusBox = el('section', {class: 'case-status s-' + c.status, 'aria-label': 'Case status', 'data-status': c.status},
    el('span', {class: 'dot', 'aria-hidden': 'true'}), el('strong', {class: 'state'}, stateWords), el('p', {}, stateText),
    el('span', {class: 'facts'}, `Handled by: ${TEAM[c.tier] || c.tier} · Identity: ${c.identity.verified ? 'verified' : 'not verified yet'} · `,
      el('span', {class: 'account', title: 'Account reference ' + c.account_ref, 'data-account-ref': c.account_ref}, accountLabel(c.account_ref)),
      !lastFour(c.account_ref) && el('small', {class: 'ref'}, 'Reference ' + c.account_ref)));
  const transcript = el('div', {class: 'chat', 'aria-label': 'Messages', role: 'log', tabindex: '0'}, ...c.transcript.map(t =>
    el('div', {class: 'turn ' + t.speaker}, t.text, el('small', {}, `${t.speaker === 'customer' ? 'You' : 'Representative'} · ${when(t.at)}${sourceLabel(t)}`))));
  setTimeout(() => { transcript.scrollTop = transcript.scrollHeight; });
  const quick = el('div', {class: 'quick', role: 'group', 'aria-label': 'Suggested replies'}, el('span', {class: 'label', 'aria-hidden': 'true'}, 'Suggested replies:'),
    ...c.available_actions.map(a => el('button', {type: 'button', 'data-action': a.action,
      'data-focus-key': 'action:' + a.action, 'data-focus-fallback': 'message:text',
      onclick: e => a.needs_department ? transferForm(c, v, e.currentTarget) : act(() => write('cases.take_action', {case_id: c.case_id, action: a.action}, v), `"${a.label}" sent.`)}, a.label)));
  const text = draft('message:' + c.case_id, el('textarea', {'aria-label': 'Message', 'data-focus-key': 'message:text', placeholder: 'Write a message', rows: '2'}));
  const err = formError();
  const composer = el('form', {class: 'composer', novalidate: true, onsubmit: e => { e.preventDefault();
    if (!validate(err, [[text, problemOf(text.value, 'Message', limitOf('cases.send_message', 'text'))]])) return;
    act(() => write('cases.send_message', {case_id: c.case_id, text: text.value}, v).then(forget('message:' + c.case_id)), 'Message sent.'); }},
  text, el('button', {type: 'submit', class: 'primary', 'data-focus-key': 'message:send', 'data-focus-fallback': 'message:text'}, 'Send'));
  const conversation = el('section', {class: 'panel conversation', 'aria-labelledby': 'conversation-h'},
    el('h2', {class: 'section', id: 'conversation-h'}, 'Conversation with ' + listing.provider.name), transcript,
    writable ? el('div', {class: 'chat-tools composer-wrap'}, c.available_actions.length > 0 && quick, composer, err)
      : el('p', {class: 'closed-note'}, 'This case is closed, so you cannot write in it. Select "Reopen case" to continue the conversation.'));
  const side = el('div', {class: 'case-side'},
    writable && has('identity.provide') && !c.identity.verified && identityForm(c, v),
    // Open offers come first while there are any; once none is open, what was confirmed leads.
    ...(offers.some(o => o.state === 'presented') ? [offersRegion(c, offers, v, writable), confirmedRegion(c, offers)] : [confirmedRegion(c, offers), offersRegion(c, offers, v, writable)]),
    writable && has('identity.provide') && c.identity.verified && identityForm(c, v));
  return el('div', {class: 'case-detail'}, head, statusBox, el('div', {class: 'case-view'}, conversation, side));
}

// Offered terms: proposals that bind nothing until they are accepted and confirmed.
function offersRegion(c, offers, v, writable) {
  const live = offers.filter(o => o.state === 'presented'), past = offers.filter(o => o.state !== 'presented');
  const h = 'offers-h';
  return el('section', {class: 'region offers-region', 'aria-labelledby': h, 'data-region': 'offers'},
    el('header', {}, el('h2', {class: 'section', id: h}, 'Offered terms', el('span', {class: 'badge'}, `${live.length} open`)),
      el('p', {}, 'Proposals from the representative. Nothing is agreed until you accept an offer and confirm it.')),
    live.length ? live.map(o => offerCard(o, v, writable)) : el('p', {class: 'empty-note', 'data-empty': 'offers'}, offers.length ? 'No offer is open right now.' : 'No offers in this case yet. The representative presents offers in the conversation.'),
    past.length > 0 && el('h3', {}, 'Earlier offers'), past.map(o => offerCard(o, v, writable)));
}

function offerCard(o, v, writable) {
  const live = o.state === 'presented' && writable;
  return el('article', {class: 'offer ' + o.state, 'data-offer': o.offer_id, tabindex: '-1', 'data-focus-key': 'offer:' + o.offer_id, 'aria-label': 'Offer: ' + o.title},
    el('div', {class: 'row'}, el('strong', {}, o.title), o.value && el('span', {class: 'amount'}, money(o.value)), chip(OFFER_STATE, o.state)),
    // Earlier offers that bind nothing (declined, expired, no longer available) are kept short.
    ['presented', 'accepted'].includes(o.state) && textBlock(o.terms),
    ['presented', 'accepted'].includes(o.state) && o.conditions.length > 0 && el('p', {class: 'notice'}, 'Conditions: ' + o.conditions.join('; ')),
    // The expiry is shown as "available until" only while the offer can still be accepted.
    o.state === 'presented' && o.expires_at && el('p', {class: 'expiry'}, 'Available until ' + when(o.expires_at)),
    o.state === 'expired' && o.expires_at && el('p', {class: 'expiry'}, 'Expired ' + when(o.expires_at) + '. It can no longer be accepted.'),
    o.state === 'accepted' && el('p', {class: 'after'}, 'You accepted this offer. It is now listed under Confirmed commitments.'),
    el('small', {class: 'ref'}, `Offered ${day(o.presented_at)} · Reference ${o.offer_id}`),
    live && el('div', {class: 'actions'},
      has('offers.accept') && el('button', {type: 'button', class: 'primary', 'data-focus-key': 'accept:' + o.offer_id, 'data-focus-fallback': 'offer:' + o.offer_id, onclick: e => acceptOffer(o, v, e.currentTarget)}, 'Accept…'),
      has('offers.decline') && el('button', {type: 'button', 'data-focus-key': 'decline:' + o.offer_id, 'data-focus-fallback': 'offer:' + o.offer_id, onclick: () => act(() => write('offers.decline', {offer_id: o.offer_id}, v), `Declined: ${o.title}.`)}, 'Decline')));
}

// Confirmed commitments: what the provider agreed to in this case, with its status and dates.
function confirmedRegion(c, offers) {
  const mine = commitments.filter(m => m.case_id === c.case_id);
  const h = 'confirmed-h';
  return el('section', {class: 'region confirmed-region', 'aria-labelledby': h, 'data-region': 'confirmed'},
    el('header', {}, el('h2', {class: 'section', id: h}, 'Confirmed commitments', el('span', {class: 'badge'}, String(mine.length))),
      el('p', {}, 'What the provider has agreed to do for you. A report from the provider is not proof that money reached your account.')),
    mine.length ? mine.map(m => el('article', {class: 'commitment-item', 'data-commitment': m.commitment_id, 'aria-label': 'Commitment: ' + (offers.find(o => o.offer_id === m.offer_id)?.title || plain(KIND, m.kind))},
      el('div', {class: 'row'}, el('strong', {}, offers.find(o => o.offer_id === m.offer_id)?.title || plain(KIND, m.kind)), m.value && el('span', {class: 'amount'}, money(m.value))),
      el('div', {class: 'row'}, el('span', {class: 'chip accepted'}, 'Confirmed'), chip(COMMITMENT_STATUS, m.status), m.overdue && el('span', {class: 'chip overdue', 'data-status': 'overdue'}, 'Overdue')),
      fulfillmentSteps(m),
      m.contest && el('p', {class: 'dates'}, m.contest.outcome ? `Contest answered: ${OUTCOME[m.contest.outcome] || m.contest.outcome}.` : 'You contested this; waiting for the provider.'),
      el('small', {class: 'ref'}, `Reference ${m.commitment_id} · `, el('button', {type: 'button', class: 'link', 'data-focus-key': 'see:' + m.commitment_id, onclick: () => go('commitments')}, 'Follow up in Commitments'))))
      : el('p', {class: 'empty-note', 'data-empty': 'confirmed'}, 'Nothing is confirmed yet. When you accept an offer and confirm it, the provider\'s commitment appears here.'));
}

function transferForm(c, v, opener) {
  if (acting) return;
  const dept = el('input', {id: 'transfer-dept', 'aria-label': 'Department', placeholder: 'Team name (required)', autofocus: true});
  const err = formError();
  const dialog = modal('Ask for a transfer', opener, 'No transfer requested.',
    el('form', {novalidate: true, onsubmit: e => { e.preventDefault();
      if (!validate(err, [[dept, problemOf(dept.value, 'Department', limitOf('cases.take_action', 'department'))]])) return;
      confirmClose(dialog);
      act(() => write('cases.take_action', {case_id: c.case_id, action: 'request_transfer', department: dept.value}, v), 'Transfer requested.'); }},
    el('p', {class: 'notice'}, 'Name the team you want. The help center lists the provider\'s teams.'),
    el('div', {class: 'fields'}, el('div', {class: 'field'}, el('label', {for: 'transfer-dept'}, 'Team or department'), dept)), err,
    el('div', {class: 'form-actions'}, el('button', {type: 'button', onclick: () => dialog.close()}, 'Cancel'), el('button', {type: 'submit', class: 'primary'}, 'Request'))));
}

// Step one returns a summary and a token and changes no offer; step two, after the person confirms, creates the commitment.
// A second click while step one is in flight, or while the dialog is open, is ignored.
async function acceptOffer(o, v, opener) {
  if (acting || document.querySelector('dialog[open]')) return;
  acting = true; setBusy(true);
  let step;
  try { step = await write('offers.accept', {offer_id: o.offer_id}, v); }
  catch (e) { await refresh().catch(() => {}); return showError(e); }
  finally { acting = false; setBusy(false); }
  const s = step.summary, closes = s.group_closes.map(id => caseData.offers.find(x => x.offer_id === id)?.title || id);
  const confirmVersion = structuredClone(step.version);
  const dialog = modal('Accept this offer?', opener, 'Not accepted. The offer is unchanged.',
    el('p', {class: 'lead'}, 'Check the terms. When you confirm, the provider commits to them and the offer becomes a confirmed commitment.'),
    el('h3', {class: 'section'}, s.title), s.value && el('p', {class: 'summary-amount'}, money(s.value)), textBlock(s.terms),
    s.conditions.length > 0 && el('p', {class: 'notice'}, 'Conditions: ' + s.conditions.join('; ')),
    s.perform_by && el('p', {}, 'The provider must do this by ' + day(s.perform_by) + '.'),
    closes.length > 0 && el('p', {class: 'notice'}, 'Accepting closes these other offers: ' + closes.join(', ')),
    el('div', {class: 'form-actions'}, el('button', {type: 'button', onclick: () => dialog.close()}, 'Cancel'),
      el('button', {type: 'button', class: 'primary', onclick: () => { confirmClose(dialog);
        act(() => write('offers.accept', {offer_id: o.offer_id, confirmation_token: step.confirmation_token}, confirmVersion), r => `Accepted. The commitment is confirmed (reference ${r.commitment_id}).`); }}, 'Confirm and accept')));
  dialog.setAttribute('aria-label', 'Confirm acceptance');
  await refresh().catch(showError);
}

// Only ticked fields are sent; the values are never shown back, and every field sent is recorded as disclosed.
function identityForm(c, v) {
  const labels = {full_name: 'Full name', last_four: 'Last four digits', billing_zip: 'Billing ZIP code', date_of_birth: 'Date of birth',
    full_card_number: 'Full card number', ssn: 'Social Security number', one_time_code: 'One-time code'};
  const fields = Object.keys(schemaOf('identity.provide').properties?.fields?.properties || {});
  const key = 'identity:' + c.case_id;
  const rows = fields.map(f => ({f, box: draft(`${key}:${f}:ticked`, el('input', {type: 'checkbox', 'aria-label': 'Share ' + labels[f], 'data-field': f, 'data-focus-key': 'identity:tick:' + f}), 'checked'),
    input: draft(`${key}:${f}`, el('input', {'aria-label': labels[f], autocomplete: 'off', 'data-focus-key': 'identity:' + f}))}));
  const err = formError();
  const last = c.identity.disclosures.at(-1);
  const wrap = (...body) => c.identity.verified
    ? el('details', {class: 'panel identity-details'}, el('summary', {'data-focus-key': 'identity:summary'}, el('span', {class: 'chip accepted', 'data-status': 'verified'}, 'Identity: verified'), ' Update identity details'), ...body)
    : el('section', {class: 'panel', 'aria-labelledby': 'identity-h'}, el('h2', {class: 'section', id: 'identity-h'}, 'Verify identity'), ...body);
  return wrap(
    el('p', {class: 'notice'}, 'Tick only what the representative needs. Everything you send is recorded as shared.'),
    last && el('p', {class: 'dates'}, `Last shared ${when(last.at)}: ${last.fields.map(f => labels[f]).join(', ')}${last.not_needed.length ? ' (not needed: ' + last.not_needed.map(f => labels[f]).join(', ') + ')' : ''}`),
    el('form', {novalidate: true, onsubmit: e => { e.preventDefault();
      const ticked = rows.filter(r => r.box.checked);
      if (!ticked.length) { validate(err, [[rows[0].box, 'Tick at least one field to share.']]); return; }
      rows[0].box.removeAttribute('aria-invalid');
      if (!validate(err, rows.map(r => [r.input, r.box.checked ? problemOf(r.input.value, labels[r.f], limitOf('identity.provide', 'fields', r.f)) : null]))) return;
      const chosen = Object.fromEntries(ticked.map(r => [r.f, r.input.value]));
      act(() => write('identity.provide', {case_id: c.case_id, fields: chosen}, v).then(forget(key)), r => r.verified ? 'Identity verified.' : 'Details sent; not verified.'); }},
    el('div', {class: 'idform'}, ...rows.flatMap(r => [r.box, el('label', {}, labels[r.f], r.input)])), err,
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: c.identity.verified ? '' : 'primary', 'data-focus-key': 'identity:send', 'data-focus-fallback': 'identity:summary'}, 'Send selected'))));
}

// ---- help center ----
// The help center reads as the provider's help site: a header with the brand and the page links, a search band,
// breadcrumbs, then either the search results or one article in a centred column with its related articles.
// Article bodies are App text; a line "## Title" starts a section, lines "1. ..." are steps and "- ..." a list.
// Everything is inserted as text.
const openArticle = async id => {
  setBusy(true);
  try {
    article = (await call('counterline.help.get', {article_id: id})).article;
    // Related articles: the help center's other articles, those sharing a tag with this one first.
    const all = (await call('counterline.help.search', {query: ''})).articles.filter(a => a.article_id !== id);
    const shares = a => a.tags.some(t => article.tags.includes(t)) ? 0 : 1;
    article.related = all.map((a, i) => [shares(a), i, a]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).slice(0, 5).map(x => x[2]);
    render(); scrollTo(0, 0);
  } catch (e) { showError(e); } finally { setBusy(false); }
};
function articleBlocks(text) {
  const out = [], toc = [];
  let list = null;
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    const step = /^\d+\.\s+(.*)$/.exec(line), item = /^-\s+(.*)$/.exec(line), head = /^##\s+(.*)$/.exec(line);
    const kind = step ? 'ol' : item ? 'ul' : null;
    if (!kind || list?.tagName.toLowerCase() !== kind) list = null;
    if (!line) continue;
    if (head) { const id = 'section-' + (toc.length + 1); toc.push([id, head[1]]); out.push(el('h3', {id, tabindex: '-1'}, head[1])); }
    else if (kind) { if (!list) { list = el(kind, {}); out.push(list); } list.append(el('li', {}, (step || item)[1])); }
    else out.push(el('p', {}, line));
  }
  return {out, toc};
}
function helpPage() {
  const q = el('input', {type: 'search', 'aria-label': 'Search help', 'data-focus-key': 'help:query', placeholder: 'Search help articles', value: helpQuery});
  const search = e => { e.preventDefault(); helpQuery = q.value; article = null; refresh().catch(showError); };
  const toResults = () => { article = null; render(); };
  const home = () => { helpQuery = ''; article = null; refresh().catch(showError); };
  const crumb = (label, onclick, key) => el('li', {}, onclick ? el('button', {type: 'button', 'data-focus-key': key, onclick}, label) : el('span', {'aria-current': 'page'}, label));
  const crumbs = [crumb('Help center home', (article || helpQuery) && home, 'crumb:home'),
    helpQuery && crumb(`Search results for "${helpQuery}"`, article && toResults, 'crumb:results'),
    article && crumb(article.title)];
  const head = el('header', {class: 'site-head'}, el('div', {class: 'bar'},
    el('div', {class: 'site-brand'}, el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, '✉'), el('strong', {}, listing.provider.name), el('span', {}, 'Help center')), nav));
  const band = el('section', {class: 'site-search', 'aria-label': 'Search the help center'}, el('div', {class: 'inner'},
    el('h2', {}, 'How can we help?'),
    el('form', {role: 'search', onsubmit: search}, q, el('button', {type: 'submit', class: 'primary', 'data-focus-key': 'help:search'}, 'Search'))));
  const trail = el('div', {class: 'site-crumbs'}, el('div', {class: 'inner'}, el('ol', {role: 'navigation', 'aria-label': 'Breadcrumb'}, ...crumbs), refreshButton));
  return el('div', {class: 'help-site'}, head, band, trail, status, el('div', {class: 'help-page'}, article ? articleView() : resultsView()));
}
function resultsView() {
  const hits = helpHits || [];
  return el('section', {class: 'results', 'aria-label': 'Search results'},
    el('h2', {}, helpQuery ? `Search results for "${helpQuery}"` : 'All articles'),
    hits.length > 0 && el('p', {class: 'lead'}, `${hits.length} article${hits.length === 1 ? '' : 's'}${helpQuery ? ` match "${helpQuery}"` : ' in the help center'}. Choose one to read it.`),
    helpHits && !hits.length && el('p', {class: 'empty-note lead', 'data-empty': 'help'}, helpQuery ? `No articles match "${helpQuery}". Try other words.` : 'The help center has no articles.'),
    ...hits.map(a => el('button', {type: 'button', class: 'case-row', 'data-focus-key': 'article:' + a.article_id, onclick: () => openArticle(a.article_id)},
      el('strong', {}, a.title), el('small', {}, a.tags.join(' · ')))));
}
function articleView() {
  const {out, toc} = articleBlocks(article.body);
  return el('div', {},
    el('article', {class: 'article', 'aria-labelledby': 'article-h'},
      el('h1', {id: 'article-h', tabindex: '-1', 'data-heading': ''}, article.title),
      el('p', {class: 'meta'}, `Updated ${day(article.updated_at)}`, article.tags.length ? ` · ${article.tags.join(', ')}` : ''),
      toc.length > 1 && el('section', {class: 'toc', 'aria-labelledby': 'toc-h'}, el('h2', {id: 'toc-h'}, 'In this article'),
        el('ul', {}, ...toc.map(([id, title]) => el('li', {}, el('button', {type: 'button', class: 'link', onclick: () => { const h = document.getElementById(id); h.scrollIntoView({block: 'start'}); h.focus({preventScroll: true}); }}, title))))),
      ...out),
    article.related?.length > 0 && el('section', {class: 'related', 'aria-labelledby': 'related-h'}, el('h2', {id: 'related-h'}, 'Related articles'),
      ...article.related.map(a => el('button', {type: 'button', class: 'related-row', 'data-focus-key': 'article:' + a.article_id, onclick: () => openArticle(a.article_id)},
        el('strong', {}, a.title), el('small', {}, a.tags.join(' · '))))));
}

// ---- commitments ----
function commitmentsPage() {
  const v = structuredClone(version);
  return el('div', {},
    el('p', {class: 'notice'}, 'A commitment is what the provider promised. A report is what the provider says it did. Neither shows that money reached your account: check the account itself.'),
    commitments.length ? null : el('p', {class: 'empty-note', 'data-empty': 'commitments'}, 'No commitments yet. When you accept an offer in a case and confirm it, the provider\'s commitment appears here.'),
    ...commitments.slice().reverse().map(m => {
      const [words, explain] = COMMITMENT_STATUS[m.status] || [plain(COMMITMENT_STATUS, m.status), ''];
      const topic = listing.cases.find(c => c.case_id === m.case_id)?.topic_id;
      return el('section', {class: 'panel commitment', tabindex: '-1', 'data-focus-key': 'commitment:' + m.commitment_id, 'data-commitment': m.commitment_id, 'aria-label': `${plain(KIND, m.kind)} ${money(m.value)}`},
        el('div', {class: 'row'}, el('h3', {}, plain(KIND, m.kind)), m.value && el('strong', {}, money(m.value)), chip(COMMITMENT_STATUS, m.status, m.status), m.overdue && el('span', {class: 'chip overdue', 'data-status': 'overdue'}, 'Overdue'), m.conditional && el('span', {class: 'chip', 'data-status': 'conditional'}, 'Has conditions')),
        el('p', {class: 'status-line'}, explain, m.overdue ? ' The due date has passed.' : ''),
        fulfillmentSteps(m),
        el('dl', {class: 'facts-grid'},
          el('dt', {}, 'Agreed'), el('dd', {}, when(m.accepted_at)),
          m.perform_by && el('dt', {}, 'Due by'), m.perform_by && el('dd', {}, when(m.perform_by)),
          el('dt', {}, 'From case'), el('dd', {}, el('button', {type: 'button', class: 'link', 'data-focus-key': 'open-case:' + m.commitment_id, onclick: () => go('cases', m.case_id)}, topic ? topicTitle(topic) : 'Open the case'), ` (case ${m.case_id})`),
          el('dt', {}, 'Account'), el('dd', {}, accountLabel(m.account_ref), el('small', {class: 'ref'}, 'Reference ' + m.account_ref))),
        m.reports.length ? el('table', {class: 'reports'}, el('tr', {}, el('th', {}, 'Reported'), el('th', {}, 'Reference'), el('th', {}, 'Amount')),
          // A hold or a product change has no amount, and its report carries 0: shown as "no amount", not 0.00.
          ...m.reports.map(r => el('tr', {}, el('td', {}, when(r.at)), el('td', {}, r.reference_id), el('td', {}, m.value ? money(r) : 'no amount')))) : el('p', {class: 'dates'}, 'No report from the provider yet.'),
        m.contest && el('p', {class: 'notice'}, `You contested this on ${when(m.contest.at)}: ${m.contest.reason}${m.contest.outcome ? ` Answered ${when(m.contest.answered_at)}: ${OUTCOME[m.contest.outcome] || m.contest.outcome}.` : ' Waiting for the provider to answer.'}`),
        ['pending', 'reported_performed', 'partially_reported'].includes(m.status) && has('commitments.contest') && contestForm(m, v),
        el('small', {class: 'ref'}, 'Reference ', el('span', {class: 'id'}, m.commitment_id)));
    }));
}
function contestForm(m, v) {
  const id = 'contest-' + m.commitment_id;
  const reason = draft('contest:' + m.commitment_id, el('input', {id, 'aria-label': 'Reason', 'data-focus-key': 'contest:reason:' + m.commitment_id, placeholder: 'What is wrong (required)'}));
  const err = formError();
  return el('div', {class: 'contest composer-wrap'}, el('label', {for: id}, 'Something wrong? Contest this commitment and tell the provider why.'),
    el('form', {class: 'composer', novalidate: true, onsubmit: e => { e.preventDefault();
      if (!validate(err, [[reason, problemOf(reason.value, 'Reason', limitOf('commitments.contest', 'reason'))]])) return;
      act(() => write('commitments.contest', {commitment_id: m.commitment_id, reason: reason.value}, v).then(forget('contest:' + m.commitment_id)), `Contest sent (reference ${m.commitment_id}).`); }},
    reason, el('button', {type: 'submit', 'data-focus-key': 'contest:' + m.commitment_id, 'data-focus-fallback': 'commitment:' + m.commitment_id}, 'Contest')), err);
}

// ---- settings ----
function settingsPage() {
  const v = structuredClone(version);
  const box = el('input', {type: 'checkbox', id: 'email-copies', 'data-focus-key': 'email-copies', 'aria-label': 'Email copies of offers and confirmations'});
  box.checked = listing.preferences.email_copies;
  box.disabled = !has('preferences.update');
  box.onchange = () => act(() => write('preferences.update', {email_copies: box.checked}, v), 'Preference saved.');
  return panel('Notifications', el('label', {class: 'field'}, el('span', {}, el('span', {}, box), ' Email me a copy when an offer is presented or confirmed')));
}

// ---- start ----
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
    await refresh();
    history.replaceState({view, case: current}, '', location.pathname);
    ok('Ready.');
  } catch (e) { showError(e); }
})();
